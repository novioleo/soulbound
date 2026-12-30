// Tiny dependency-free Chrome DevTools Protocol helper used for local QA.
// Usage: import { launchBrowser } from './cdp.mjs'
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const DEFAULT_EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launchBrowser(options = {}) {
  const executablePath = options.executablePath || process.env.EDGE_PATH || DEFAULT_EDGE;
  const port = await getFreePort();
  const userDataDir = await mkdtemp(join(tmpdir(), 'jelly-cdp-'));
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    '--disable-features=Translate,MediaRouter,OptimizationHints',
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--allow-file-access-from-files',
    'about:blank',
  ];
  const proc = spawn(executablePath, args, { stdio: 'ignore' });
  let version = null;
  for (let i = 0; i < 120; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) {
        version = await response.json();
        break;
      }
    } catch {
      // Browser is still starting.
    }
    await sleep(100);
  }
  if (!version) {
    proc.kill();
    throw new Error('Edge did not expose a DevTools endpoint');
  }
  const listResponse = await fetch(`http://127.0.0.1:${port}/json/list`);
  let targets = await listResponse.json();
  let target = targets.find((entry) => entry.type === 'page');
  if (!target) {
    const createResponse = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    target = await createResponse.json();
  }
  const page = new CdpPage(target.webSocketDebuggerUrl, port);
  await page.connect();
  const browser = {
    port,
    proc,
    version,
    page,
    async newPage(url = 'about:blank') {
      const createResponse = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
      const info = await createResponse.json();
      const next = new CdpPage(info.webSocketDebuggerUrl, port);
      await next.connect();
      return next;
    },
    async close() {
      try {
        await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
      } catch {
        // Ignore teardown races.
      }
      page.close();
      await sleep(100);
      try {
        proc.kill();
      } catch {
        // Ignore teardown races.
      }
      await sleep(300);
      try {
        await rm(userDataDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
      } catch {
        // A temp profile that Edge still holds is harmless for local QA.
      }
    },
  };
  return browser;
}

class CdpPage {
  constructor(wsUrl, port) {
    this.wsUrl = wsUrl;
    this.port = port;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.console = [];
    this.exceptions = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result ?? {});
        return;
      }
      if (message.method === 'Runtime.consoleAPICalled') {
        const text = (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ');
        this.console.push({ type: message.params.type, text });
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails;
        this.exceptions.push(details.exception?.description || details.text);
      }
      const callbacks = this.listeners.get(message.method);
      if (callbacks) {
        for (const callback of [...callbacks]) callback(message.params);
      }
    });
    await Promise.all([this.send('Page.enable'), this.send('Runtime.enable'), this.send('Log.enable')]);
  }

  on(method, callback) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(callback);
    return () => this.listeners.get(method)?.delete(callback);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async setViewport(width, height, options = {}) {
    const scale = options.deviceScaleFactor ?? 1;
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: Boolean(options.mobile),
      screenWidth: width,
      screenHeight: height,
    });
    if (options.mobile) {
      await this.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await this.send('Emulation.setEmitTouchEventsForMouse', { enabled: false });
    } else {
      await this.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
    if (options.userAgent) {
      await this.send('Emulation.setUserAgentOverride', { userAgent: options.userAgent });
    }
  }

  async navigate(url) {
    const loaded = new Promise((resolve) => {
      const off = this.on('Page.loadEventFired', () => {
        off();
        resolve();
      });
    });
    await this.send('Page.navigate', { url });
    await Promise.race([loaded, sleep(12000)]);
    await sleep(120);
    await this.muteGame();
    await sleep(35);
  }

  async reload() {
    const loaded = new Promise((resolve) => {
      const off = this.on('Page.loadEventFired', () => {
        off();
        resolve();
      });
    });
    await this.send('Page.reload', { ignoreCache: true });
    await Promise.race([loaded, sleep(12000)]);
    await sleep(150);
    await this.muteGame();
    await sleep(35);
  }

  // QA and test sessions never make a sound: the browser is launched with
  // --mute-audio, and this flips the game's own mute save setting right after
  // every load/reload (including migrations that restore a fixture save).
  async muteGame() {
    try {
      return await this.evaluate(`(() => {
        const game = window.__soulbound;
        if (!game || !game.ui || typeof game.ui.setMuted !== 'function') return false;
        game.ui.setMuted(true);
        return game.snapshot().progress.muted === true;
      })()`);
    } catch (_) {
      return false;
    }
  }

  async evaluate(expression, options = {}) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: options.awaitPromise ?? true,
      returnByValue: options.returnByValue ?? true,
      userGesture: options.userGesture ?? true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result?.value;
  }

  async waitFor(expression, timeout = 5000, interval = 60) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      const value = await this.evaluate(expression);
      if (value) return value;
      await sleep(interval);
    }
    throw new Error(`waitFor timed out: ${expression}`);
  }

  async screenshot(path, options = {}) {
    const params = { format: 'png', fromSurface: true, captureBeyondViewport: false };
    if (options.clip) params.clip = { ...options.clip, scale: options.clip.scale ?? 1 };
    const result = await this.send('Page.captureScreenshot', params);
    await writeFile(path, Buffer.from(result.data, 'base64'));
    return path;
  }

  async click(x, y, options = {}) {
    const button = options.button ?? 'left';
    const clickCount = options.clickCount ?? 1;
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button,
      buttons: button === 'left' ? 1 : 2,
      clickCount,
    });
    await sleep(options.holdMs ?? 35);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button,
      buttons: 0,
      clickCount,
    });
    await sleep(options.settleMs ?? 80);
  }

  async tap(x, y) {
    await this.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 }],
    });
    await sleep(45);
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(80);
  }

  async pressKey(key, code = key, options = {}) {
    const keyCode = key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0;
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode: options.keyCode ?? keyCode,
      nativeVirtualKeyCode: options.keyCode ?? keyCode,
      modifiers: options.modifiers ?? 0,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: options.keyCode ?? keyCode,
      nativeVirtualKeyCode: options.keyCode ?? keyCode,
      modifiers: options.modifiers ?? 0,
    });
    await sleep(60);
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // Ignore.
    }
  }
}
