import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
const page = browser.page;

async function rectOf(selector) {
  return page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
  })()`);
}
async function snap() { return page.evaluate('window.__soulbound.snapshot()'); }
async function tap(selector) {
  const r = await rectOf(selector);
  assert.ok(r, `exists: ${selector}`);
  await page.tap(r.x, r.y);
  await sleep(180);
}
async function touchHold(selector, ms) {
  const r = await rectOf(selector);
  assert.ok(r, `exists: ${selector}`);
  await page.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: r.x, y: r.y, id: 1, radiusX: 2, radiusY: 2, force: 1 }]
  });
  await sleep(ms);
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(130);
}

try {
  await page.setViewport(390, 844, { mobile: true, deviceScaleFactor: 1 });
  await page.navigate(url);
  await sleep(500);
  console.log('mobile home:', await page.evaluate(`({ w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight })`));
  await page.screenshot(join(root, 'shots', 'mobile-01-title.png'));

  // The act tabs must fit a portrait phone, even before Act II is unlocked.
  await tap('#btnSelect');
  assert.equal((await snap()).scene, 'select');
  assert.equal(await page.evaluate(`document.querySelectorAll('.act-tab').length`), 2);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'no horizontal overflow on mobile select');
  await page.screenshot(join(root, 'shots', 'mobile-select-act1.png'));
  await tap('.act-tab[data-act="2"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 5);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  await page.screenshot(join(root, 'shots', 'mobile-select-act2-locked.png'));
  await tap('#btnSelectBack');
  assert.equal((await snap()).scene, 'title');

  await tap('#btnPlay');
  let s = await snap();
  assert.equal(s.modal, 'intro', 'tap opens intro');
  await sleep(220);
  await page.screenshot(join(root, 'shots', 'mobile-02-intro.png'));
  console.log('intro modal:', await page.evaluate(`(() => { const m=document.querySelector('.modal'); const r=m.getBoundingClientRect(); const b=document.querySelector('[data-action="intro-start"]').getBoundingClientRect(); return { top:r.top, bottom:r.bottom, height:r.height, scrollHeight:m.scrollHeight, clientHeight:m.clientHeight, startTop:b.top, startBottom:b.bottom, innerHeight }; })()`));

  await page.evaluate(`document.querySelector('[data-action="intro-start"]').click()`);
  await sleep(300);
  s = await snap();
  assert.equal(s.modal, null);
  assert.equal(s.scene, 'game');
  console.log('game layout:', await page.evaluate(`(() => { const q=s=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height)}}; return {vw:innerWidth,vh:innerHeight,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,stage:q('#stageWrap'),dock:q('#controlDock'),hud:q('.game-topbar')}; })()`));
  await page.screenshot(join(root, 'shots', 'mobile-03-game-body.png'));

  const before = await snap();
  await touchHold('.pad-right', 500);
  s = await snap();
  console.log('touch right:', before.body.x, '->', s.body.x);
  assert.ok(s.body.x > before.body.x + 0.5, 'holding on-screen right moves the body');

  await tap('#btnSwitch');
  s = await snap();
  assert.equal(s.control, 'soul', 'tap on rotate button switches form');
  await touchHold('.pad-up', 350);
  s = await snap();
  assert.ok(s.soul && s.soul.y < 7.0, `touch up moves soul: ${JSON.stringify(s.soul)}`);
  await page.screenshot(join(root, 'shots', 'mobile-04-game-soul.png'));

  // Check that nothing overflows horizontally and control dock stays on screen.
  const overflow = await page.evaluate(`({ docW: document.documentElement.scrollWidth, vw: innerWidth, dockBottom: document.querySelector('#controlDock').getBoundingClientRect().bottom })`);
  assert.ok(overflow.docW <= overflow.vw + 1, 'no horizontal overflow');
  assert.ok(overflow.dockBottom <= 844, 'controls visible within viewport');

  // Act II's taller 24 × 12 rooms also fit the portrait camera layout.
  await page.evaluate(`window.__soulbound.startLevel(6, {skipIntro:true})`);
  await sleep(350);
  s = await snap();
  assert.equal(s.levelIndex, 6);
  assert.equal(s.roomIndex, 0);
  const act2Layout = await page.evaluate(`(() => { const q=s=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height)}}; return {vw:innerWidth,vh:innerHeight,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,stage:q('#stageWrap'),dock:q('#controlDock'),camera:document.querySelector('#gameScreen').classList.contains('camera-mode')}; })()`);
  console.log('act II mobile layout:', act2Layout);
  assert.equal(act2Layout.camera, true, 'tall Act II room uses the follow camera');
  assert.ok(act2Layout.docW <= 390 + 1, 'Act II mobile has no horizontal overflow');
  assert.ok(act2Layout.stage.h > 150, 'Act II mobile stage is tall enough to read');
  await page.screenshot(join(root, 'shots', 'mobile-act2-elevator.png'));
  const act2Before = s.body.x;
  await touchHold('.pad-right', 320);
  s = await snap();
  assert.ok(s.body.x > act2Before + 0.2, 'touch controls work in Act II');

  // Landscape phone layout.
  await page.setViewport(844, 390, { mobile: true, deviceScaleFactor: 1 });
  await page.reload();
  await sleep(450);
  await page.evaluate(`window.__soulbound.startLevel(0, {skipIntro:true})`);
  await sleep(300);
  await page.screenshot(join(root, 'shots', 'mobile-05-landscape.png'));
  const land = await page.evaluate(`(() => { const st=document.querySelector('#stageWrap').getBoundingClientRect(); const dock=document.querySelector('#controlDock').getBoundingClientRect(); return {vw:innerWidth,vh:innerHeight,stage:{top:st.top,bottom:st.bottom},dock:{top:dock.top,bottom:dock.bottom}, docH:document.documentElement.scrollHeight}; })()`);
  console.log('landscape:', land);
  assert.ok(land.dock.bottom <= 390, 'landscape controls fit viewport');
  assert.ok(land.stage.bottom - land.stage.top > 60, 'landscape stage has useful height');

  console.log('exceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
  assert.equal(page.exceptions.length, 0);
  console.log('MOBILE TESTS PASSED');
} catch (error) {
  console.error('MOBILE QA FAILED:', error.stack || error);
  console.error(JSON.stringify(await snap().catch(() => null), null, 2));
  try { await page.screenshot(join(root, 'shots', 'mobile-failure.png')); } catch (_) {}
  process.exitCode = 1;
} finally {
  await browser.close();
}
