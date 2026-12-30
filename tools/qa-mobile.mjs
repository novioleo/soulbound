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

  // The act tabs must fit a portrait phone, even before later acts are unlocked.
  await tap('#btnSelect');
  assert.equal((await snap()).scene, 'select');
  assert.equal(await page.evaluate(`document.querySelectorAll('.act-tab').length`), 4);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'no horizontal overflow on mobile select');
  await page.screenshot(join(root, 'shots', 'mobile-select-act1.png'));
  await tap('.act-tab[data-act="2"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 5);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  await page.screenshot(join(root, 'shots', 'mobile-select-act2-locked.png'));
  await tap('.act-tab[data-act="3"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 6);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'four act tabs fit a portrait phone');
  await page.screenshot(join(root, 'shots', 'mobile-select-act3-locked.png'));
  await tap('.act-tab[data-act="4"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 10);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'four-act select screen has no mobile overflow');
  await page.screenshot(join(root, 'shots', 'mobile-select-act4-locked.png'));
  await tap('#btnSelectBack');
  assert.equal((await snap()).scene, 'title');

  await tap('#btnPlay');
  let s = await snap();
  assert.equal(s.modal, 'intro', 'tap opens intro');
  await sleep(220);
  await page.screenshot(join(root, 'shots', 'mobile-02-intro.png'));
  console.log('intro modal:', await page.evaluate(`(() => { const m=document.querySelector('.modal'); const r=m.getBoundingClientRect(); const b=document.querySelector('[data-action="intro-start"]').getBoundingClientRect(); return { top:r.top, bottom:r.bottom, height:r.height, scrollHeight:m.scrollHeight, clientHeight:m.clientHeight, startTop:b.top, startBottom:b.bottom, innerHeight }; })()`));
  assert.equal(await page.evaluate(`document.querySelector('.modal-intro').classList.contains('modal-tutorial')`), true);
  assert.ok(await page.evaluate(`document.querySelectorAll('.op-grid li').length >= 4`), 'mobile tutorial lists operations');
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'tutorial operation list does not overflow sideways');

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

  // Act III's 26-tile corridor, sunlight, crate and deep pit use the follow camera.
  await page.evaluate(`window.__soulbound.startLevel(14, {skipIntro:true})`);
  await sleep(350);
  s = await snap();
  assert.equal(s.levelIndex, 14);
  assert.equal(s.light.lit, true, 'mobile Sunlit room reports lit layer');
  const act3Layout = await page.evaluate(`(() => { const st=document.querySelector('#stageWrap').getBoundingClientRect(); const dock=document.querySelector('#controlDock').getBoundingClientRect(); return {vw:innerWidth,vh:innerHeight,docW:document.documentElement.scrollWidth,stage:{top:st.top,bottom:st.bottom,h:st.height},dock:{top:dock.top,bottom:dock.bottom},camera:document.querySelector('#gameScreen').classList.contains('camera-mode')}; })()`);
  console.log('act III mobile layout:', act3Layout);
  assert.equal(act3Layout.camera, true, 'wide Act III room uses the follow camera on portrait');
  assert.ok(act3Layout.docW <= 391, 'Act III mobile has no horizontal overflow');
  assert.ok(act3Layout.stage.h > 150, 'Act III mobile stage is tall enough to read');
  await page.screenshot(join(root, 'shots', 'mobile-act3-sun-window.png'));
  const act3Before = s;
  await touchHold('.pad-right', 720);
  s = await snap();
  assert.ok(s.body.x > act3Before.body.x + 0.3, 'touch controls push the crate in Act III');
  assert.ok(s.boxes[0].x > act3Before.boxes[0].x + 0.15, 'touching right actually pushes the crate');
  await page.screenshot(join(root, 'shots', 'mobile-act3-crate-push.png'));

  await page.evaluate(`window.__soulbound.startLevel(15, {skipIntro:true})`);
  await sleep(350);
  s = await snap();
  assert.equal(s.levelIndex, 15);
  assert.equal(await page.evaluate(`document.querySelector('#gameScreen').classList.contains('camera-mode')`), true);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'pit level has no horizontal overflow on mobile');
  await page.screenshot(join(root, 'shots', 'mobile-act3-pit.png'));

  // Act IV's brief opener stays minimal on a phone too.
  await page.evaluate(`window.__soulbound.ui.unlockAll(); window.__soulbound.startLevel(17)`);
  await sleep(250);
  s = await snap();
  assert.equal(s.modal, 'intro');
  assert.equal(await page.evaluate(`document.querySelector('.modal-intro').classList.contains('modal-brief')`), true);
  assert.equal(await page.evaluate(`document.querySelectorAll('.modal-intro .op-grid, .modal-intro .pill-row, .modal-intro .intro-tip, .modal-intro .form-grid').length`), 0);
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'Act IV brief does not overflow on a phone');
  const briefFit = await page.evaluate(`(() => { const m=document.querySelector('.modal-brief'); const b=m.querySelector('[data-action="intro-start"]').getBoundingClientRect(); const r=m.getBoundingClientRect(); return {clientHeight:m.clientHeight, scrollHeight:m.scrollHeight, r:{top:r.top,bottom:r.bottom}, b:{top:b.top,bottom:b.bottom}, innerHeight}; })()`);
  console.log('Act IV brief mobile:', briefFit);
  assert.ok(briefFit.r.top >= 0 && briefFit.r.bottom <= briefFit.innerHeight + 1, 'Act IV brief fits inside the phone viewport');
  assert.ok(briefFit.b.bottom <= briefFit.innerHeight + 1, 'Act IV enter button is visible without scrolling');
  await page.screenshot(join(root, 'shots', 'mobile-act4-brief.png'));
  await page.evaluate(`document.querySelector('[data-action="intro-start"]').click()`);
  await sleep(250);
  s = await snap();
  assert.equal(s.modal, null);
  assert.equal(await page.evaluate(`document.querySelector('#gameScreen').classList.contains('camera-mode')`), true, 'wide Act IV room uses the follow camera on a phone');
  assert.ok(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`), 'Act IV game has no horizontal overflow on a phone');
  assert.equal(await page.evaluate(`document.querySelector('#hintLine').textContent`), '', 'Act IV HUD does not show a standing tutorial hint');
  await page.screenshot(join(root, 'shots', 'mobile-act4-game.png'));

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
