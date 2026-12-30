import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
const page = browser.page;

const KEYS = {
  KeyA: { key: 'a', vk: 65 },
  KeyD: { key: 'd', vk: 68 },
  ArrowLeft: { key: 'ArrowLeft', vk: 37 },
  ArrowRight: { key: 'ArrowRight', vk: 39 },
  ArrowUp: { key: 'ArrowUp', vk: 38 },
  ArrowDown: { key: 'ArrowDown', vk: 40 },
  Space: { key: ' ', vk: 32 },
  KeyF: { key: 'f', vk: 70 }
};

async function keyDown(code) {
  const info = KEYS[code];
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyDown', key: info.key, code,
    windowsVirtualKeyCode: info.vk, nativeVirtualKeyCode: info.vk
  });
}
async function keyUp(code) {
  const info = KEYS[code];
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyUp', key: info.key, code,
    windowsVirtualKeyCode: info.vk, nativeVirtualKeyCode: info.vk
  });
}
async function pressAction(code, settle = 55) {
  await keyDown(code);
  await sleep(35);
  await keyUp(code);
  await sleep(settle);
}
async function snap() { return page.evaluate('window.__soulbound.snapshot()'); }
async function start(index) {
  await page.evaluate(`window.__soulbound.startLevel(${index}, {skipIntro:true})`);
  await sleep(160);
  const s = await snap();
  assert.equal(s.scene, 'game');
  assert.equal(s.modal, null);
  assert.equal(s.levelIndex, index);
  assert.equal(s.roomIndex, 0);
}
async function waitForState(predicate, label, timeout = 5000, interval = 18) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeout) {
    last = await snap();
    if (predicate(last)) return last;
    await sleep(interval);
  }
  throw new Error(`waitForState timeout: ${label}\nlast=${JSON.stringify(last)}`);
}
async function waitUnlocked() {
  return waitForState((s) => !s.locked, 'input unlocked', 6000, 18);
}
async function driveBodyTo(targetX, tolerance = 0.14, timeout = 9000) {
  const roomAtStart = (await snap()).roomIndex;
  const startedAt = Date.now();
  let down = null;
  try {
    while (Date.now() - startedAt < timeout) {
      const s = await snap();
      if (s.completed || s.resetting || s.roomIndex !== roomAtStart || s.modal) break;
      const dx = targetX - s.body.x;
      if (Math.abs(dx) <= tolerance) break;
      const wanted = dx > 0 ? 'KeyD' : 'KeyA';
      if (wanted !== down) {
        if (down) await keyUp(down);
        await keyDown(wanted);
        down = wanted;
      }
      await sleep(10);
    }
  } finally {
    if (down) await keyUp(down);
  }
  await sleep(45);
  return snap();
}
async function walkUntil(code, predicate, label, timeout = 9000) {
  await keyDown(code);
  const startedAt = Date.now();
  let result = null;
  try {
    while (Date.now() - startedAt < timeout) {
      result = await snap();
      if (predicate(result)) break;
      await sleep(10);
    }
  } finally {
    await keyUp(code);
  }
  await sleep(50);
  result = await snap();
  if (!predicate(result)) {
    throw new Error(`walkUntil timeout: ${label}\nlast=${JSON.stringify(result)}`);
  }
  return result;
}
async function driveSoulTo(tx, ty, tolerance = 0.2, maxLoops = 140) {
  for (let i = 0; i < maxLoops; i += 1) {
    const s = await snap();
    if (s.control !== 'soul' || !s.soul) break;
    const dx = tx - s.soul.x;
    const dy = ty - s.soul.y;
    if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) break;
    const keys = [];
    if (dx > tolerance) keys.push('ArrowRight');
    else if (dx < -tolerance) keys.push('ArrowLeft');
    if (dy > tolerance) keys.push('ArrowDown');
    else if (dy < -tolerance) keys.push('ArrowUp');
    if (!keys.length) break;
    try {
      for (const code of keys) await keyDown(code);
      await sleep(24);
    } finally {
      for (const code of keys) await keyUp(code);
    }
    await sleep(5);
  }
  await sleep(55);
  return snap();
}
async function waitCompleteModal() {
  return waitForState((s) => s.modal === 'complete', 'complete modal', 3200, 25);
}
function el(s) { return s.elevators[0]; }
function sw(s, id) { return s.soulSwitches.find((item) => item.id === id); }
function gate(s, id) { return s.gates.find((g) => g.id === id); }
function logCoins(s, label) { console.log(`    · ${label}: coins=${s.coinsCollected}/${s.coinGoal}`); }

async function testLevel7() {
  console.log('\n— Level 07: 三层之间');
  await start(6);
  let s = await snap();
  assert.equal(s.coinGoal, 4);
  assert.equal(el(s).index, 2);
  assert.equal(el(s).y, 11);

  s = await driveBodyTo(19.5, 0.14, 6000);
  assert.ok(s.body.onGround);
  logCoins(s, 'rode the bottom elevator; floor coins');
  assert.ok(s.coinsCollected >= 2);
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitForState((x) => el(x).moving, 'elevator starts up', 700, 15);
  assert.equal(s.locked, true);
  assert.equal(await page.evaluate('window.__soulbound.toggleForm()'), false, 'no switching while elevator moves');
  s = await waitForState((x) => !el(x).moving && el(x).index === 1 && el(x).y === 7, 'elevator mid', 4000, 25);
  assert.ok(Math.abs(s.body.y - 7) < 0.01, `body carried to mid floor, y=${s.body.y}`);
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  s = await driveBodyTo(15.5, 0.14);
  assert.ok(s.coinsCollected >= 3, 'mid floor coin');
  s = await driveBodyTo(6.5, 0.14, 4000);
  assert.ok(s.coinsCollected >= 4, 'far mid-floor coin');
  logCoins(s, 'mid floor cleared');
  s = await driveBodyTo(19.5, 0.14, 5000);
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitForState((x) => el(x).moving, 'elevator starts up again', 700, 15);
  s = await waitForState((x) => !el(x).moving && el(x).index === 0 && el(x).y === 3, 'elevator top', 4000, 25);
  assert.ok(Math.abs(s.body.y - 3) < 0.01, `body carried to top floor, y=${s.body.y}`);
  await waitUnlocked();
  await pressAction('KeyF');

  s = await driveBodyTo(12.5, 0.14, 5000);
  assert.equal(s.coinsCollected, 5, 'top coin');
  s = await driveBodyTo(21.5, 0.25, 5000);
  assert.ok(s.completed, 'level 7 completed');
  await waitCompleteModal();
  console.log('  ✓ three floors, cyclic elevator carrying the body, 5 coins');
}

async function testLevel8() {
  console.log('\n— Level 08: 镜门');
  await start(7);
  let s = await snap();
  assert.equal(s.coinGoal, 3);
  assert.equal(s.warps.length, 4);
  assert.equal(s.body.x, 2.5);

  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && Math.abs(x.body.x - 6.5) < 0.25, 'warp A bottom → top');
  assert.equal(s.body.y, 4);
  assert.ok(s.coinsCollected >= 1, 'coin before portal A');
  assert.equal(s.warpArmed, false);
  await waitUnlocked();

  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 9) < 0.05 && Math.abs(x.body.x - 17.5) < 0.25, 'warp B top → bottom');
  assert.equal(s.body.y, 9);
  await waitUnlocked();
  s = await driveBodyTo(19.5, 0.12, 2000);
  assert.ok(s.coinsCollected >= 2, 'coin at bottom right');
  const beforeSoul = s.coinsCollected;

  await pressAction('KeyF');
  s = await driveSoulTo(21.5, 6.5);
  assert.equal(s.target.id, 'rune-gate');
  await page.evaluate('window.__soulbound.setSoulPosition(20.5, 5.5)'); // just to touch the inside of the S nook; no effect on gate
  await sleep(80);
  s = await snap();
  assert.equal(s.gates.find((g) => g.id === 'gate-top').open, false);
  s = await driveSoulTo(21.5, 6.5);
  await pressAction('Space');
  await waitUnlocked();
  s = await snap();
  assert.equal(gate(s, 'gate-top').open, true, 'soul opens top gate while body is on bottom');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  // B's arrival pad must be exited and re-entered to re-arm it.
  s = await driveBodyTo(18.5, 0.12, 2500);
  assert.ok(s.coinsCollected >= beforeSoul);
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && Math.abs(x.body.x - 8.5) < 0.25, 'warp B bottom → top');
  assert.equal(s.body.y, 4);
  await waitUnlocked();
  s = await driveBodyTo(21.5, 0.25, 6000);
  assert.ok(s.completed, 'level 8 completed');
  assert.ok(s.coinsCollected >= 3);
  logCoins(s, 'both portal pairs + top gate');
  await waitCompleteModal();
  console.log('  ✓ A：下层→上层，B：上层→下层；回体后开启闸门再返回上层');
}

async function testLevel9() {
  console.log('\n— Level 09: 门中门');
  await start(8);
  let s = await snap();
  assert.equal(s.coinGoal, 4);
  assert.equal(s.nestEntrances.length, 1);
  assert.equal(s.roomStackDepth, 0);

  s = await driveBodyTo(4.5, 0.12, 2000);
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 3.5);
  assert.equal(s.target.id, 'rune-entry');
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal(gate(await snap(), 'gate-entry').open, true);

  s = await walkUntil('KeyD', (x) => x.roomIndex === 1, 'enter nested hall');
  assert.equal(s.roomStackDepth, 1);
  assert.equal(s.roomIndex, 1);
  assert.equal(s.control, 'body');
  assert.equal(s.body.x, 8.5);
  logCoins(s, 'entered nested hall (outer coins kept)');
  // R / restartRoom inside a nested room must rebuild only the inner room,
  // leaving the outer room snapshot on the stack.
  await page.evaluate('window.__soulbound.restartRoom()');
  await sleep(180);
  s = await snap();
  assert.equal(s.roomIndex, 1, 'restart in nested room stays in the nested room');
  assert.equal(s.roomStackDepth, 1, 'outer room snapshot remains on the stack');
  assert.equal(s.checkpointRoom, 1);
  assert.equal(s.control, 'body');
  assert.equal(s.body.x, 8.5);
  logCoins(s, 'inner room restart kept the outer snapshot');

  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 2.5);
  assert.equal(s.target.id, 'rune-inner');
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal(gate(await snap(), 'gate-inner').open, true);

  s = await driveBodyTo(20.5, 0.16, 4500);
  assert.ok(s.coinsCollected >= s.coinGoal, 'inner gate passed + enough coins');
  await pressAction('KeyF');
  s = await driveSoulTo(22.5, 2.5);
  assert.equal(s.target.id, 'core');
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');
  assert.equal((await snap()).roomIndex, 1);

  s = await driveBodyTo(2.5, 0.15, 9000);
  assert.equal(s.roomIndex, 0, 'walked into nested return portal and restored outer room');
  assert.equal(s.roomStackDepth, 0);
  assert.equal(gate(s, 'gate-entry').open, true, 'outer switch state preserved');
  assert.equal(gate(s, 'gate-exit').open, true, 'inner core opened outer exit gate');
  assert.ok(s.coinsCollected >= s.coinGoal, 'inner coins survive the return');
  assert.ok(s.body.x > 16.5, 'coming out of the nest lands on the right side of the doorway');
  logCoins(s, 'returned to outer');

  // Re-entering the nested hall must keep its state: coins already picked are
  // still gone and the gates/seals stay as they were left.
  s = await walkUntil('KeyA', (x) => x.roomIndex === 1, 're-enter nested hall from the right');
  assert.equal(s.roomStackDepth, 1);
  assert.equal(s.body.x, 8.5, 're-entry starts at the inner start point');
  assert.equal(s.coins.filter((c) => c.collected).length, 3, 'inner coins stay collected on re-entry');
  assert.equal(s.coinsCollected, 5, 're-entry does not change the coin count');
  assert.equal(gate(s, 'gate-inner').open, true, 'inner gate stays open on re-entry');
  assert.equal(sw(s, 'rune-inner').state, true, 'inner rune stays lit on re-entry');
  assert.equal(sw(s, 'core').state, true, 'core seal stays lit on re-entry');
  logCoins(s, 're-entered nested hall');

  // This time the body walked into the doorway from the right: the return
  // door drops it on the left side. Walking right through the doorway leads
  // through the inner hall and back out on the right side.
  s = await driveBodyTo(2.5, 0.15, 9000);
  assert.equal(s.roomIndex, 0, 'returned to outer a second time');
  assert.ok(s.body.x < 16.5, 'entering from the right exits on the left side');
  await walkUntil('KeyD', (x) => x.roomIndex === 1, 'walk right into the doorway');
  s = await driveBodyTo(2.5, 0.15, 9000);
  assert.equal(s.roomIndex, 0);
  assert.ok(s.body.x > 16.5, 'left-side entry exits on the right side');
  assert.equal(s.coinsCollected, 5, 'coin count survives repeated nesting');
  s = await driveBodyTo(22.5, 0.25, 5500);
  assert.ok(s.completed, 'level 9 completed');
  await waitCompleteModal();
  console.log('  ✓ 外层→嵌套内厅→归门魂印→回到外层右侧→重进金币仍已拾取→通过');
}

async function testLevel10() {
  console.log('\n— Level 10: 三序之间');
  await start(9);
  let s = await snap();
  assert.equal(s.coinGoal, 3);
  assert.deepEqual(s.orderGroups.seq, { gate: 'gate-seq', nodes: ['seq-I', 'seq-II', 'seq-III'], progress: 0, done: false });

  s = await driveBodyTo(8.5, 0.15, 3000);
  assert.equal(s.coinsCollected, 1);
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 10.5);
  assert.equal(s.target.id, 'seq-II');
  await pressAction('Space');
  await sleep(120);
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 0, 'wrong first rune resets sequence');
  assert.equal(sw(s, 'seq-II').state, false);
  assert.equal(gate(s, 'gate-seq').open, false);

  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  // I: the first seal lives on the middle floor, reachable through the floor.
  await pressAction('KeyF');
  s = await driveSoulTo(5.5, 5.5);
  assert.equal(s.target.id, 'seq-I');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.progress === 1, 'sequence I lit', 600, 20);
  assert.equal(sw(s, 'seq-I').state, true);
  await pressAction('KeyF');

  // II: the second seal is on the bottom floor.
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 10.5);
  assert.equal(s.target.id, 'seq-II');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.progress === 2, 'sequence II lit', 600, 20);
  assert.equal(gate(s, 'gate-seq').open, false, 'gate stays closed until all three are lit');
  await pressAction('KeyF');

  // Ride the elevator up: two calls, one floor at a time.
  s = await driveBodyTo(19.5, 0.14, 5500);
  assert.ok(s.coinsCollected >= 2, 'bottom path coin');
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target.id, 'elev-rune');
  await pressAction('Space');
  await waitForState((x) => el(x).moving, 'elevator moving to mid', 700, 15);
  s = await waitForState((x) => !el(x).moving && el(x).index === 1, 'elevator at mid', 4000, 25);
  await waitUnlocked();
  await pressAction('KeyF');
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  await pressAction('Space');
  await waitForState((x) => el(x).moving, 'elevator moving to top', 700, 15);
  s = await waitForState((x) => !el(x).moving && el(x).index === 0, 'elevator at top', 4000, 25);
  assert.ok(Math.abs(s.body.y - 3) < 0.01, 'body at top');
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(10.5, 0.14, 5500);
  assert.equal(s.coinsCollected, 3, 'top coin and enough coins');

  // III: the last seal is on the top floor.
  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 2.5);
  assert.equal(s.target.id, 'seq-III');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.done, 'sequence complete', 800, 20);
  assert.equal(gate(s, 'gate-seq').open, true, 'sequence gate opens');
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(22.5, 0.25, 5000);
  assert.ok(s.completed, 'level 10 completed');
  await waitCompleteModal();
  console.log('  ✓ wrong rune resets; Ⅰ→Ⅱ→Ⅲ lights the gate; elevator trip; finish');
}

async function testLevel11() {
  console.log('\n— Level 11: 回环核心');
  await start(10);
  let s = await snap();
  assert.equal(s.coinGoal, 5);
  assert.equal(s.roomStackDepth, 0);
  assert.equal(s.warps.length, 2);
  assert.equal(s.nestEntrances.length, 1);
  assert.equal(s.orderGroups.seq.progress, 0);

  // Ⅰ — bottom floor, before the mirror door.
  await pressAction('KeyF');
  s = await driveSoulTo(3.5, 9.5);
  assert.equal(s.target.id, 'seq-I');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.progress === 1, 'outer sequence Ⅰ', 600, 20);
  await pressAction('KeyF');

  // Mirror door: bottom left → middle left.
  s = await walkUntil('KeyD', (x) => x.control === 'body' && x.roomIndex === 0 && Math.abs(x.body.y - 7) < 0.05 && x.body.x > 4 && x.body.x < 5.3, 'warp to middle');
  assert.ok(s.warps.length === 2);
  await waitUnlocked();

  // Ⅱ — middle floor, before the nested door.
  await pressAction('KeyF');
  s = await driveSoulTo(7.5, 5.5);
  assert.equal(s.target.id, 'seq-II');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.progress === 2, 'outer sequence Ⅱ', 600, 20);
  assert.equal(gate(s, 'gate-mid').open, false, 'mid gate still shut before entering the core');
  await pressAction('KeyF');

  // Walk right into the nested core room.
  s = await driveBodyTo(10.5, 0.15, 3000);
  assert.equal(s.roomIndex, 1, 'entered nested core room');
  assert.equal(s.roomStackDepth, 1);
  assert.equal(s.orderGroups['inner-seq'].progress, 0, 'inner room has its own two-seal sequence');
  logCoins(s, 'entered core room');

  // Inner sequence Ⅰ → Ⅱ.
  await pressAction('KeyF');
  s = await driveSoulTo(5.5, 5.5);
  assert.equal(s.target.id, 'inner-I');
  await pressAction('Space');
  await waitForState((x) => x.orderGroups['inner-seq'].progress === 1, 'inner sequence Ⅰ', 600, 20);
  await pressAction('KeyF');
  s = await driveBodyTo(7.5, 0.15, 3000);
  assert.ok(s.coinsCollected >= 2, 'inner path coin');
  await pressAction('KeyF');
  s = await driveSoulTo(10.5, 5.5);
  assert.equal(s.target.id, 'inner-II');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups['inner-seq'].done, 'inner sequence complete', 800, 20);
  assert.equal(gate(s, 'gate-core').open, true);
  await waitUnlocked();
  await pressAction('KeyF');

  // Walk through the inner gate and press the core seal at the far end.
  s = await driveBodyTo(17.5, 0.15, 5000);
  assert.equal(s.roomIndex, 1);
  assert.ok(s.coinsCollected >= 4, 'coins along inner corridor');
  await pressAction('KeyF');
  s = await driveSoulTo(20.5, 2.5);
  assert.equal(s.target.id, 'core');
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  // Return through the nested exit at the far left.
  s = await driveBodyTo(1.5, 0.13, 9000);
  assert.equal(s.roomIndex, 0, 'returned to outer room');
  assert.equal(s.roomStackDepth, 0);
  assert.equal(s.orderGroups.seq.progress, 2, 'outer sequence progress survives nesting');
  assert.equal(gate(s, 'gate-mid').open, true, 'inner core seal opened the outer mid gate');
  assert.equal(gate(s, 'gate-seq').open, false);
  assert.ok(s.coinsCollected >= 4, 'coins collected in nested room persist');
  logCoins(s, 'back in outer room');

  // The previously blocked path to the elevator is now open.
  s = await driveBodyTo(15.5, 0.15, 4000);
  assert.ok(s.body.x > 15.2);
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target.id, 'elev-rune');
  await pressAction('Space');
  await waitForState((x) => el(x).moving, 'elevator to mid', 700, 15);
  s = await waitForState((x) => !el(x).moving && el(x).index === 1, 'elevator at mid', 4000, 25);
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(19.5, 0.14, 3000);
  await pressAction('KeyF');
  s = await driveSoulTo(16.5, 5.5);
  await pressAction('Space');
  await waitForState((x) => el(x).moving, 'elevator to top', 700, 15);
  s = await waitForState((x) => !el(x).moving && el(x).index === 0, 'elevator at top', 4000, 25);
  await waitUnlocked();
  await pressAction('KeyF');

  // Top floor: collect a coin near the gate, then go left for seal Ⅲ.
  s = await driveBodyTo(20.5, 0.14, 3000);
  assert.ok(s.coinsCollected >= 5, 'top coin before the gate');
  s = await driveBodyTo(9.5, 0.14, 5000);
  assert.ok(s.coinsCollected >= 6, 'second top coin');
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 2.5);
  assert.equal(s.target.id, 'seq-III');
  await pressAction('Space');
  s = await waitForState((x) => x.orderGroups.seq.done, 'outer sequence complete', 800, 20);
  assert.equal(gate(s, 'gate-seq').open, true);
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(22.5, 0.25, 5000);
  assert.ok(s.completed, 'level 11 completed');
  assert.ok(s.coinsCollected >= 5);
  await waitCompleteModal();
  console.log('  ✓ portal → outer Ⅰ/Ⅱ → nested Ⅰ/Ⅱ + core → outer elevator → Ⅲ → exit');
}

try {
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  await testLevel7();
  await testLevel8();
  await testLevel9();
  await testLevel10();
  await testLevel11();
  console.log('\nexceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
  assert.equal(page.exceptions.length, 0, 'no page exceptions');
  assert.equal(page.console.filter((x) => x.type === 'error').length, 0, 'no console errors');
  console.log('\nALL ACT II TESTS PASSED');
} catch (error) {
  console.error('\nACT II QA FAILED:', error.stack || error);
  try { await page.screenshot(join(root, 'shots', 'qa-act2-failure.png')); } catch (_) {}
  console.error('state:', JSON.stringify(await snap().catch(() => null), null, 2));
  console.error('exceptions:', page.exceptions);
  process.exitCode = 1;
} finally {
  await browser.close();
}
