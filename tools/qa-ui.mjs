import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
const page = browser.page;

const KEYS = {
  KeyD: { key: 'd', vk: 68 },
  Space: { key: ' ', vk: 32 },
  KeyF: { key: 'f', vk: 70 },
  KeyR: { key: 'r', vk: 82 },
  Escape: { key: 'Escape', vk: 27 },
  ArrowUp: { key: 'ArrowUp', vk: 38 }
};
async function key(code, hold = 35) {
  const k = KEYS[code];
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k.key, code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
  await sleep(hold);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k.key, code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
  await sleep(40);
}
async function snap() { return page.evaluate('window.__soulbound.snapshot()'); }
async function clickSel(sel) {
  const ok = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
  assert.equal(ok, true, `element exists: ${sel}`);
  await sleep(160);
}
async function waitFor(fn, label, timeout = 3000) {
  const t = Date.now();
  let s = null;
  while (Date.now() - t < timeout) {
    s = await snap();
    if (fn(s)) return s;
    await sleep(25);
  }
  throw new Error(`wait timeout: ${label} ${JSON.stringify(s)}`);
}

try {
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  assert.equal((await snap()).scene, 'title');
  await clickSel('#btnSelect');
  assert.equal((await snap()).scene, 'select');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 6);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 1);
  await page.screenshot(join(root, 'shots', '02-select.png'));
  await clickSel('.level-card[data-level="0"]');
  assert.equal((await snap()).modal, 'intro');
  await clickSel('[data-action="intro-start"]');
  let s = await snap();
  assert.equal(s.scene, 'game');
  assert.equal(s.modal, null);
  await sleep(150);
  assert.equal((await snap()).body.x, 2.5);

  // A real keyboard movement: right, then switch and float up.
  await key('KeyD', 850);
  await sleep(100);
  s = await snap();
  assert.ok(s.body.x > 2.6, `body moved with D, x=${s.body.x}`);
  await key('KeyF');
  s = await snap();
  assert.equal(s.control, 'soul');
  const beforeUpY = s.soul.y;
  await key('ArrowUp', 650);
  await sleep(100);
  s = await snap();
  assert.ok(s.soul.y < beforeUpY - 0.15, `soul moved upward, y=${s.soul.y}`);
  await page.screenshot(join(root, 'shots', '05-level1-soul.png'));

  await key('Escape');
  s = await snap();
  assert.equal(s.modal, 'pause');
  await page.screenshot(join(root, 'shots', '06-pause.png'));
  await key('Escape');
  s = await snap();
  assert.equal(s.modal, null);
  assert.equal(s.control, 'soul', 'resuming does not change the current form');

  await key('Escape');
  await clickSel('[data-action="open-help"]');
  assert.equal((await snap()).modal, 'help');
  await page.screenshot(join(root, 'shots', '07-help.png'));
  await key('Escape');
  assert.equal((await snap()).modal, 'pause', 'help returns to pause');
  await key('Escape');
  assert.equal((await snap()).modal, null);

  // R resets the current room.
  await key('KeyR');
  await sleep(80);
  s = await snap();
  assert.equal(s.control, 'body');
  assert.equal(s.body.x, 2.5);
  assert.equal(s.modal, null);

  // Shortcut-solve L1 for the completion and next-level UI. Coins are picked
  // up through the same proximity rules as normal play.
  await page.evaluate('window.__soulbound.useSkill()');
  await sleep(450);
  await page.evaluate('window.__soulbound.setBodyPosition(5.5, 8)');
  await sleep(110);
  await page.evaluate('window.__soulbound.setBodyPosition(16.5, 8)');
  await sleep(60);
  await page.evaluate('window.__soulbound.toggleForm()');
  await sleep(50);
  await page.evaluate('window.__soulbound.setSoulPosition(12.5, 6.5)');
  await sleep(110);
  await page.evaluate('window.__soulbound.setSoulPosition(20.5, 3.5)');
  await sleep(50);
  await page.evaluate('window.__soulbound.useSkill()');
  await sleep(500);
  await page.evaluate('window.__soulbound.toggleForm()');
  await sleep(60);
  await page.evaluate('window.__soulbound.setBodyPosition(28.5, 8)');
  await sleep(110);
  await page.evaluate('window.__soulbound.setBodyPosition(31.5, 8)');
  s = await waitFor((x) => x.completed, 'level 1 complete');
  s = await waitFor((x) => x.modal === 'complete', 'complete modal', 2500);
  await sleep(180);
  await page.screenshot(join(root, 'shots', '08-complete.png'));
  assert.equal(s.progress.completed[0], true);
  await clickSel('[data-action="next-level"]');
  s = await snap();
  assert.equal(s.levelIndex, 1);
  assert.equal(s.modal, 'intro');
  assert.equal(s.roomIndex, 0);
  await page.screenshot(join(root, 'shots', '09-intro-l2.png'));

  // Reload to prove save persistence.
  await page.reload();
  await sleep(500);
  s = await snap();
  assert.equal(s.scene, 'title');
  assert.equal(s.progress.completed[0], true);
  assert.ok(s.progress.unlocked >= 1);
  const btnText = await page.evaluate(`document.querySelector('#btnPlayText').textContent`);
  assert.ok(btnText.includes('继续旅程'), `title CTA shows continue: ${btnText}`);
  await clickSel('#btnSelect');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 2);

  // The act tabs let a locked second act be previewed, but not entered.
  assert.equal(await page.evaluate(`document.querySelectorAll('.act-tab').length`), 2);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="2"]').classList.contains('is-locked')`), true);
  await clickSel('.act-tab[data-act="2"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 5);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.querySelector('#actSummary').textContent.includes('完成上一幕')`));

  // Migration: a pre-Act-II save that cleared all six rooms unlocks room 07.
  await page.evaluate(`localStorage.setItem('soulbound.save.v1', JSON.stringify({
    unlocked: 5,
    completed: [true, true, true, true, true, true],
    muted: false
  }))`);
  await page.reload();
  await sleep(500);
  s = await snap();
  assert.equal(s.scene, 'title');
  assert.equal(s.progress.unlocked, 6, 'old completed Act I save unlocks the first Act II room');
  assert.equal(s.progress.completed.length, 11);
  assert.equal(s.progress.completed.filter(Boolean).length, 6);
  const act2Btn = await page.evaluate(`document.querySelector('#btnPlayText').textContent`);
  assert.equal(act2Btn, '继续旅程 · 房间 07');
  await clickSel('#btnSelect');
  assert.equal((await snap()).selectAct, 2);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="2"]').classList.contains('is-active')`), true);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 5);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 1);
  await page.screenshot(join(root, 'shots', '10-select-act2.png'));
  await clickSel('.level-card[data-level="6"]');
  s = await snap();
  assert.equal(s.levelIndex, 6);
  assert.equal(s.modal, 'intro');
  const act2IntroLabel = await page.evaluate(`document.querySelector('.modal-label').textContent`);
  assert.equal(act2IntroLabel, '第二幕 · 层间 · 房间 07');
  await page.screenshot(join(root, 'shots', '11-intro-l7.png'));
  await clickSel('[data-action="intro-start"]');
  s = await snap();
  assert.equal(s.scene, 'game');
  assert.equal(s.modal, null);
  assert.ok((await page.evaluate(`document.querySelector('#hudTitle').textContent`)).includes('三层之间'));
  console.log('UI flow OK; button text after reload:', btnText);
  console.log('Act II migration OK; button text after old save reload:', act2Btn);
  console.log('exceptions:', page.exceptions);
  assert.equal(page.exceptions.length, 0);
} catch (error) {
  console.error('UI QA FAILED:', error.stack || error);
  console.error(JSON.stringify(await snap().catch(() => null), null, 2));
  try { await page.screenshot(join(root, 'shots', 'ui-failure.png')); } catch (_) {}
  console.error('exceptions:', page.exceptions);
  process.exitCode = 1;
} finally {
  await browser.close();
}
