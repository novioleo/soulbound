// Nested-room state regression checks (levels 09 / 11).
//  - exiting the inner hall through the return door lands on the far side of
//    the nest door (opposite the side the body entered from)
//  - re-entering the inner hall keeps collected coins, opened gates and lit seals
//  - retrying the outer room clears the saved inner-hall state (fresh attempt)
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
const page = browser.page;

const snap = () => page.evaluate('window.__soulbound.snapshot()');
async function waitFor(predicate, label, timeout = 4000) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeout) {
    last = await snap();
    if (predicate(last)) return last;
    await sleep(15);
  }
  throw new Error(`timeout: ${label}\nlast=${JSON.stringify(last)}`);
}
async function waitUnlocked() {
  return waitFor((s) => !s.locked, 'input unlocked', 4000);
}
async function place(x, y) {
  await page.evaluate(`window.__soulbound.setBodyPosition(${x}, ${y})`);
  await sleep(70);
  return snap();
}
async function toggleForm() {
  const ok = await page.evaluate('window.__soulbound.toggleForm()');
  await sleep(30);
  return ok;
}
async function useSoulSwitchAt(tx, ty) {
  await page.evaluate(`window.__soulbound.setSoulPosition(${tx}, ${ty})`);
  const fired = await page.evaluate('window.__soulbound.useSkill()');
  assert.equal(fired, true, `soul switch at ${tx},${ty} fires`);
  await sleep(40);
  await waitUnlocked();
}
function gate(s, id) { return s.gates.find((g) => g.id === id); }
function sw(s, id) { return s.soulSwitches.find((x) => x.id === id); }

async function testLevel9() {
  console.log('\n— Level 09: 嵌套内厅状态');
  await page.evaluate('window.__soulbound.startLevel(8, {skipIntro:true})');
  await sleep(180);
  let s = await snap();
  assert.equal(s.roomIndex, 0);

  // Stand in the nest doorway to enter the inner hall.
  s = await place(16.5, 7);
  s = await waitFor((x) => x.roomIndex === 1, 'entered nested hall');
  assert.equal(s.roomStackDepth, 1);
  assert.equal(s.body.x, 8.5);

  // Pick up all three inner coins.
  await place(5.5, 7);
  await waitFor((x) => x.coinsCollected === 1, 'inner coin 1');
  await place(15.5, 7);
  await waitFor((x) => x.coinsCollected === 2, 'inner coin 2');
  await place(20.5, 7);
  s = await waitFor((x) => x.coinsCollected === 3, 'inner coin 3');
  assert.equal(s.coinsCollected, 3, 'inner coins collected');

  // Light the inner rune (opens gate-inner) and the core seal (opens outer gate-exit).
  await place(12.5, 7);
  await toggleForm();
  await useSoulSwitchAt(12.5, 2.5);
  await toggleForm();
  s = await snap();
  assert.equal(s.control, 'body');
  assert.equal(gate(s, 'gate-inner').open, true);
  assert.equal(sw(s, 'rune-inner').state, true);

  await place(20.5, 7);
  await toggleForm();
  await useSoulSwitchAt(22.5, 2.5);
  await toggleForm();
  s = await snap();
  assert.equal(sw(s, 'core').state, true);
  assert.equal(s.control, 'body');

  // Walk into the return door: we entered from the left, so we come out on
  // the right side of the nest doorway.
  s = await place(2.5, 7);
  s = await waitFor((x) => x.roomIndex === 0, 'returned to outer');
  assert.ok(s.body.x > 16.5, `exit lands right of the nest door (x=${s.body.x})`);
  assert.equal(s.roomStackDepth, 0);
  assert.equal(gate(s, 'gate-exit').open, true, 'outer gate opened by the core seal');
  assert.equal(s.coinsCollected, 3);
  assert.deepEqual(s.nestedRooms, [1], 'exited inner hall is remembered');

  // Re-enter from the left: inner hall state must be exactly as left.
  s = await place(16.2, 7);
  s = await waitFor((x) => x.roomIndex === 1, 're-entered nested hall');
  assert.equal(s.body.x, 8.5, 're-entry starts at the inner start point');
  assert.equal(s.coinsCollected, 3, 'coin count unchanged after re-entry');
  assert.equal(s.coins.filter((c) => c.collected).length, 3, 'inner coins stay collected');
  assert.equal(gate(s, 'gate-inner').open, true, 'inner gate stays open');
  assert.equal(sw(s, 'rune-inner').state, true, 'inner rune stays lit');
  assert.equal(sw(s, 'core').state, true, 'core seal stays lit');
  console.log('    · re-entry kept coins, gate-inner, rune-inner and core');

  // Entered from the left again: still exits right.
  s = await place(2.5, 7);
  s = await waitFor((x) => x.roomIndex === 0, 'returned to outer again');
  assert.ok(s.body.x > 16.5);

  // Now step into the doorway from the right: exit on the left side.
  s = await place(16.8, 7);
  s = await waitFor((x) => x.roomIndex === 1, 'entered nested hall from the right');
  assert.ok(s.body.x === 8.5);
  s = await place(2.5, 7);
  s = await waitFor((x) => x.roomIndex === 0, 'returned after entering from the right');
  assert.ok(s.body.x < 16.5, `entering from the right exits on the left (x=${s.body.x})`);
  assert.equal(s.coinsCollected, 3);

  // R on the outer room is a fresh room attempt: the saved inner hall is reset.
  await page.evaluate('window.__soulbound.restartRoom(false)');
  await sleep(200);
  s = await snap();
  assert.equal(s.roomIndex, 0);
  assert.equal(s.coinsCollected, 0, 'outer retry clears every coin of the room and its inner hall');
  assert.deepEqual(s.nestedRooms, [], 'outer retry clears saved nested state');
  assert.equal(gate(s, 'gate-entry').open, false);
  assert.equal(gate(s, 'gate-exit').open, false);

  s = await place(16.5, 7);
  s = await waitFor((x) => x.roomIndex === 1, 'entered nested hall after retry');
  assert.equal(s.coins.filter((c) => c.collected).length, 0, 'retry makes the inner coins fresh again');
  assert.equal(gate(s, 'gate-inner').open, false);
  assert.equal(sw(s, 'rune-inner').state, false);
  console.log('  ✓ 回到外侧落点、重进保留金币/机关、外层重试清零内厅');
}

async function testLevel11() {
  console.log('\n— Level 11: 核心内室状态');
  await page.evaluate('window.__soulbound.startLevel(10, {skipIntro:true})');
  await sleep(180);
  let s = await snap();
  assert.equal(s.roomIndex, 0);

  // Mid floor (y=7) nest doorway of the outer core room.
  s = await place(10.5, 7);
  s = await waitFor((x) => x.roomIndex === 1, 'entered core inner room');
  assert.equal(s.roomIndex, 1);

  await place(7.5, 7);
  await waitFor((x) => x.coinsCollected === 1, 'core coin 1');
  await place(12.5, 7);
  await waitFor((x) => x.coinsCollected === 2, 'core coin 2');
  await place(17.5, 7);
  s = await waitFor((x) => x.coinsCollected === 3, 'core coin 3');
  assert.equal(s.coinsCollected, 3, 'three core-room coins');
  assert.equal(gate(s, 'gate-core').open, false);

  // Entered from the left: came out on the right of the core doorway.
  s = await place(2.0, 7);
  s = await waitFor((x) => x.roomIndex === 0, 'returned to outer core room');
  assert.ok(s.body.x > 10.5, `exit lands right of the core doorway (x=${s.body.x})`);
  assert.equal(s.coinsCollected, 3);

  // Re-enter from the right (walk left across the doorway) and check persistence.
  s = await place(10.8, 7);
  s = await waitFor((x) => x.roomIndex === 1, 're-entered core inner room');
  assert.equal(s.coinsCollected, 3);
  assert.equal(s.coins.filter((c) => c.collected).length, 3, 'core-room coins stay collected');
  assert.equal(s.body.x, 2.5);

  s = await place(2.0, 7);
  s = await waitFor((x) => x.roomIndex === 0, 'returned after right-side entry');
  assert.ok(s.body.x < 10.5, `entering from the right exits on the left (x=${s.body.x})`);
  console.log('  ✓ 核心内室同样：右侧落点 + 重进金币仍已拾取');
}

try {
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  // Headless tabs can stall requestAnimationFrame while unfocused.
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await testLevel9();
  await testLevel11();
  assert.equal(page.exceptions.length, 0, 'no page exceptions');
  assert.equal(page.console.filter((x) => x.type === 'error').length, 0, 'no console errors');
  console.log('\nNESTED STATE TESTS PASSED');
} catch (error) {
  console.error('\nNESTED STATE QA FAILED:', error.stack || error);
  console.error('state:', JSON.stringify(await snap().catch(() => null), null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
