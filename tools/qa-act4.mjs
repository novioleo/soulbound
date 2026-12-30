import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
const page = browser.page;

const KEYS = {
  KeyA: { key: 'a', vk: 65 }, KeyD: { key: 'd', vk: 68 },
  ArrowLeft: { key: 'ArrowLeft', vk: 37 }, ArrowRight: { key: 'ArrowRight', vk: 39 },
  ArrowUp: { key: 'ArrowUp', vk: 38 }, ArrowDown: { key: 'ArrowDown', vk: 40 },
  Space: { key: ' ', vk: 32 }, KeyF: { key: 'f', vk: 70 }, KeyR: { key: 'r', vk: 82 },
  Enter: { key: 'Enter', vk: 13 }, Escape: { key: 'Escape', vk: 27 }
};
async function keyDown(code) {
  const k = KEYS[code];
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k.key, code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
}
async function keyUp(code) {
  const k = KEYS[code];
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k.key, code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
}
async function pressAction(code, settle = 65) {
  await keyDown(code); await sleep(35); await keyUp(code); await sleep(settle);
}
async function snap() { return page.evaluate('window.__soulbound.snapshot()'); }
async function start(index) {
  await page.evaluate(`window.__soulbound.startLevel(${index}, {skipIntro:true})`);
  await sleep(180);
  const s = await snap();
  assert.equal(s.scene, 'game'); assert.equal(s.modal, null); assert.equal(s.levelIndex, index);
  assert.equal(s.progress.muted, true, 'QA session keeps game audio muted');
  return s;
}
async function waitForState(predicate, label, timeout = 6000, interval = 18) {
  const t = Date.now(); let last = null;
  while (Date.now() - t < timeout) {
    last = await snap();
    if (predicate(last)) return last;
    await sleep(interval);
  }
  throw new Error(`waitForState timeout: ${label}\nlast=${JSON.stringify(last)}`);
}
async function waitUnlocked(timeout = 7000) {
  return waitForState((s) => !s.locked, 'input unlocked', timeout, 16);
}
async function driveBodyTo(targetX, tolerance = 0.12, timeout = 9000) {
  const s0 = await snap(); const roomAtStart = s0.roomIndex;
  const started = Date.now(); let down = null;
  try {
    while (Date.now() - started < timeout) {
      const s = await snap();
      if (s.failed || s.completed || s.resetting || s.roomIndex !== roomAtStart || s.modal) break;
      if (s.locked) { await sleep(12); continue; }
      const dx = targetX - s.body.x;
      if (Math.abs(dx) <= tolerance) break;
      const wanted = dx > 0 ? 'KeyD' : 'KeyA';
      if (wanted !== down) { if (down) await keyUp(down); await keyDown(wanted); down = wanted; }
      await sleep(8);
    }
  } finally { if (down) await keyUp(down); }
  await sleep(45);
  const s = await snap();
  if (s.roomIndex === roomAtStart && Math.abs(targetX - s.body.x) > Math.max(tolerance * 4, 0.6) && !s.failed && !s.completed) {
    console.warn(`driveBodyTo(${targetX}) ended at ${s.body.x}, room ${s.roomIndex}, target room ${roomAtStart}`);
  }
  return s;
}
async function walkUntil(code, predicate, label, timeout = 9000) {
  await keyDown(code); const started = Date.now(); let result = null;
  try {
    while (Date.now() - started < timeout) {
      result = await snap();
      if (predicate(result)) break;
      if (result.modal === 'failed' || result.modal === 'complete') break;
      await sleep(10);
    }
  } finally { await keyUp(code); }
  await sleep(50); result = await snap();
  if (!predicate(result)) throw new Error(`walkUntil timeout: ${label}\nlast=${JSON.stringify(result)}`);
  return result;
}
async function driveSoulTo(tx, ty, tolerance = 0.18, maxLoops = 260) {
  for (let i = 0; i < maxLoops; i += 1) {
    const s = await snap();
    if (s.control !== 'soul' || !s.soul || s.failed || s.locked) break;
    const dx = tx - s.soul.x; const dy = ty - s.soul.y;
    if (Math.abs(dx) <= tolerance && Math.abs(dy) <= tolerance) break;
    const keys = [];
    if (dx > tolerance) keys.push('ArrowRight'); else if (dx < -tolerance) keys.push('ArrowLeft');
    if (dy > tolerance) keys.push('ArrowDown'); else if (dy < -tolerance) keys.push('ArrowUp');
    if (!keys.length) break;
    try { for (const code of keys) await keyDown(code); await sleep(18); }
    finally { for (const code of keys) await keyUp(code); }
    await sleep(3);
  }
  await sleep(55);
  return snap();
}
async function waitCompleteModal(timeout = 3500) {
  return waitForState((s) => s.modal === 'complete', 'complete modal', timeout, 25);
}
async function toggleForm() {
  const before = await snap();
  await pressAction('KeyF');
  const after = await snap();
  assert.notEqual(after.control, before.control, 'F switches form');
  return after;
}
async function hitSwitch(x, y, id) {
  let s = await driveSoulTo(x, y, 0.12);
  if (id) assert.equal(s.target && s.target.id, id, `switch ${id} is target at (${x},${y}); got ${JSON.stringify(s.target)}`);
  await pressAction('Space');
  await sleep(35);
  return waitUnlocked();
}
function switchById(s, id) { return s.soulSwitches.find((sw) => sw.id === id); }
function gate(s, id) { return s.gates.find((g) => g.id === id); }
function logCoins(s, label) { console.log(`    · ${label}: coins=${s.coinsCollected}/${s.coinGoal}`); }

async function testLevel18() {
  console.log('\n— 第 18 关 · 余温：压板 + 桥锁 + 升降台');
  let s = await start(17);
  assert.equal(s.coinGoal, 4);
  assert.equal(s.roomIndex, 0);
  await driveBodyTo(6.25, 0.08);
  assert.equal((await snap()).control, 'body');
  await toggleForm();
  s = await driveSoulTo(8.5, 5.5);
  s = await driveSoulTo(11.5, 5.5);
  assert.equal(s.target && s.target.id, 'rune-bridge');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.bridges[0].extended, true, 'bridge latches while the body keeps the plate down');
  await toggleForm();
  s = await driveBodyTo(25.35, 0.1);
  assert.ok(s.body.y > 8.9, 'body stands on the lift at floor level');
  assert.equal(s.bridges[0].extended, true, 'bridge stays latched after leaving the plate');
  await toggleForm();
  s = await driveSoulTo(20.5, 5.5);
  assert.equal(s.target && s.target.id, 'lift-rune');
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.lifts[0].state, true);
  assert.ok(Math.abs(s.body.y - 4) < 0.05, 'lift carried the body up');
  s = await toggleForm();
  s = await driveBodyTo(22.3, 0.12);
  s = await driveBodyTo(28.35, 0.1);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[17], true);
  logCoins(s, '通关');
  console.log('  ✓ 断桥锁住、升降台托举人形、4 枚金币后由人形抵达出口');
}

async function testLevel19() {
  console.log('\n— 第 19 关 · 熄灯的顺序：三层电梯 + 窗光推箱 + 三序符阵');
  let s = await start(18);
  assert.equal(s.gates.find((g) => g.id === 'gate-seq').open, false);
  assert.equal(s.elevators[0].index, 2);
  await driveBodyTo(19.5, 0.1);
  await toggleForm();
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.elevators[0].index, 1, 'elevator reaches the window floor');
  assert.ok(Math.abs(s.body.y - 7) < 0.05, 'body rode the elevator to the middle floor');
  assert.equal(s.control, 'body', 'sunlight banishes the soul back into the body on arrival');
  s = await driveBodyTo(16.5, 0.16);
  s = await walkUntil('KeyA', (x) => x.boxes[0].x <= 11.56, 'push crate under mid-floor window', 4500);
  assert.equal(s.light.lit, false, 'crate at the window darkens the middle floor');
  assert.ok(s.boxes[0].x >= 11.22 && s.boxes[0].x <= 11.78, `crate aligns with window: ${s.boxes[0].x}`);
  await toggleForm();
  s = await driveSoulTo(7.5, 5.5);
  assert.equal(s.target && s.target.id, 'seq-I');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 1);
  await toggleForm();
  await driveBodyTo(19.5, 0.1);
  await toggleForm();
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.elevators[0].index, 0, 'elevator reaches the top floor');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.elevators[0].index, 2, 'elevator wraps from top back to bottom');
  assert.ok(Math.abs(s.body.y - 11) < 0.05);
  await toggleForm();
  await driveBodyTo(8.5, 0.1);
  await toggleForm();
  s = await driveSoulTo(8.5, 10.5);
  assert.equal(s.target && s.target.id, 'seq-II');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 2);
  await toggleForm();
  await driveBodyTo(19.5, 0.1);
  await toggleForm();
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.elevators[0].index, 0);
  assert.ok(Math.abs(s.body.y - 3) < 0.05, 'body is back on the top floor');
  await toggleForm();
  s = await driveBodyTo(10.5, 0.12);
  await toggleForm();
  s = await driveSoulTo(12.5, 2.5);
  assert.equal(s.target && s.target.id, 'seq-III');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups.seq.done, true, 'ordered seals complete');
  assert.equal(gate(s, 'gate-seq').open, true, 'ordered gate opens on the final seal');
  await toggleForm();
  await driveBodyTo(22.4, 0.1);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[18], true);
  logCoins(s, '通关');
  console.log('  ✓ 电梯循环三层、中窗箱影熄光、Ⅰ→Ⅱ→Ⅲ 点亮后由顶层出口通关');
}

async function testLevel20() {
  console.log('\n— 第 20 关 · 镜窗双印：镜门 + 推箱眩光 + 双序符阵');
  let s = await start(19);
  assert.equal(s.warps.length, 2);
  s = await walkUntil('KeyD', (x) => x.body.y < 5, 'enter mirror A to top floor', 3500);
  assert.equal(s.body.y, 4);
  assert.equal(s.roomIndex, 0);
  assert.equal(s.control, 'body');
  s = await walkUntil('KeyD', (x) => x.boxes[0].x >= 14.48, 'push crate under upper window', 4500);
  assert.equal(s.light.lit, false, 'upper floor darkens once crate covers the window');
  assert.ok(s.boxes[0].x >= 14.22 && s.boxes[0].x <= 14.78, `crate aligns with window: ${s.boxes[0].x}`);
  assert.equal(gate(s, 'gate-exit').open, false);
  await toggleForm();
  s = await driveSoulTo(8.5, 3.5);
  assert.equal(s.target && s.target.id, 'seq-I');
  await pressAction('Space');
  s = await driveSoulTo(18.5, 3.5);
  assert.equal(s.target && s.target.id, 'seq-II');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups.seq.done, true);
  assert.equal(gate(s, 'gate-exit').open, true);
  await toggleForm();
  s = await walkUntil('KeyA', (x) => x.body.y > 8, 'warp A carries body back down', 4000);
  assert.ok(Math.abs(s.body.x - 5.5) < 0.1, 'warp A lands beside the opened exit gate');
  await driveBodyTo(8.5, 0.1);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[19], true);
  logCoins(s, '通关');
  console.log('  ✓ 镜门到上层、箱影熄光、灵魂双序开闸、镜门送回开启的出口');
}

async function testLevel21() {
  console.log('\n— 第 21 关 · 借影成桥：一箱两用（窗影 + 落坑桥）+ 巡逻时机 + 拉杆');
  let s = await start(20);
  s = await walkUntil('KeyD', (x) => x.boxes[0].x >= 10.46, 'push crate under the lit window', 3500);
  assert.equal(s.light.lit, false, 'crate blocks the window');
  assert.ok(s.boxes[0].x <= 10.78, `crate stops inside the window opening: ${s.boxes[0].x}`);
  await toggleForm();
  s = await driveSoulTo(8.5, 5.5);
  assert.equal(s.coins[1].collected, true, 'soul takes the floating coin above the crate');
  s = await driveSoulTo(14.5, 4.5);
  assert.equal(s.target && s.target.id, 'rune-gate', 'the shade lets the soul reach the gate rune');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-soul').open, true);
  await toggleForm();
  s = await walkUntil('KeyD', (x) => x.boxes[0].falling, 'push the same crate over the pit edge', 2500);
  s = await waitForState((x) => !x.boxes[0].falling && x.boxes[0].y >= 8.95 && !x.boxes[0].gone, 'crate lands in the deep pit', 2500);
  assert.ok(Math.abs(s.boxes[0].y - 9) < 0.05, 'two-high crate rests at the pit bottom');
  assert.equal(s.boxes[0].x, 12.5, 'falling crate centers in the one-tile pit');
  s = await driveBodyTo(15.2, 0.1);
  assert.ok(Math.abs(s.body.y - 7) < 0.08, 'body walks on the crate-top bridge without falling');
  assert.ok(s.coinGoal === 4 && s.coinsCollected >= 4, 'four coins collected before the patrol gate');
  assert.equal(s.light.lit, true, 'pushing the crate off the window restores daylight');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body', 'sunlight refuses a new soul after the crate leaves the window');

  // Let the warden pass the lever toward the far right, then step in behind it.
  await waitForState((x) => x.control === 'body' && !x.locked && x.monsters[0].dir === 1 && x.monsters[0].x >= 22.0, 'patrol moves right past the lever', 14000, 16);
  s = await driveBodyTo(20.05, 0.08, 2500);
  assert.equal(s.failed, false, 'the timed approach is safe');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.levers[0].state, true);
  assert.equal(gate(s, 'gate-exit').open, true, 'lever opens the return gate');
  s = await driveBodyTo(15.2, 0.12, 2500);
  assert.equal(s.failed, false, 'body gets back behind the patrol boundary');
  await driveBodyTo(1.55, 0.12, 5000);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[20], true);
  logCoins(s, '通关');
  console.log('  ✓ 箱影熄光、同一箱落坑成桥、卡时机拉杆后原路返回');
}

async function testLevel22() {
  console.log('\n— 第 22 关 · 镜间三序：镜门 + 巡逻折返线 + 三序符阵');
  let s = await start(21);
  assert.equal(s.monsters.length, 1);
  assert.equal(s.monsters[0].patrolMin, 6, 'patrol turns 3.5 tiles from warp A top');
  assert.equal(s.monsters[0].patrolMax, 20, 'patrol turns 3.5 tiles from warp B top');
  assert.equal(s.warps.length, 4);
  await driveBodyTo(6.5, 0.08);
  await toggleForm();
  s = await driveSoulTo(6.5, 9.5);
  assert.equal(s.target && s.target.id, 'seq-I');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 1);
  await toggleForm();
  s = await walkUntil('KeyA', (x) => x.body.y < 5, 'warp A reaches top-left', 3000);
  assert.ok(Math.abs(s.body.x - 2.5) < 0.12);
  assert.equal(s.control, 'body');
  s = await driveBodyTo(4.55, 0.08, 2500);
  assert.equal(s.failed, false, 'body waits outside the first portal-guard boundary');
  await toggleForm();
  s = await driveSoulTo(10.5, 3.5);
  assert.equal(s.target && s.target.id, 'seq-II', 'soul reaches the seal inside the patrol zone');
  assert.ok(s.failed === false && s.control === 'soul', 'soul can overlap the patrol without failing');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 2);
  assert.equal(s.failed, false, 'soul safely crossed the patrol corridor');
  await toggleForm();
  s = await walkUntil('KeyA', (x) => x.body.y > 9, 'warp A returns to the bottom-left', 3000);
  assert.ok(Math.abs(s.body.x - 2.5) < 0.12);
  s = await walkUntil('KeyD', (x) => x.body.y < 5, 'cross bottom floor and warp B to top-right', 7000);
  assert.ok(Math.abs(s.body.x - 23.5) < 0.12);
  assert.equal(s.failed, false);
  s = await driveBodyTo(21.3, 0.08, 2500);
  assert.equal(s.failed, false, 'warp B arrival pad is outside the second portal-guard boundary');
  await toggleForm();
  s = await driveSoulTo(21.5, 3.5);
  assert.equal(s.target && s.target.id, 'seq-III');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups.seq.done, true);
  assert.equal(gate(s, 'gate-exit').open, true);
  assert.equal(s.failed, false);
  await toggleForm();
  s = await walkUntil('KeyD', (x) => x.body.y > 9, 'warp B returns to the bottom-right', 3000);
  assert.ok(Math.abs(s.body.x - 20.5) < 0.12);
  await driveBodyTo(24.5, 0.08, 2500);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[21], true);
  logCoins(s, '通关');
  console.log('  ✓ 两枚折返线保护镜门两端、灵魂在巡逻区点亮 Ⅱ、Ⅲ 后经镜门 B 回到出口');
}

async function testLevel23() {
  console.log('\n— 第 23 关 · 门内暗窗：嵌套内厅 + 箱影熄光 + 双序 + 归门魂印');
  let s = await start(22);
  assert.equal(s.roomIndex, 0);
  assert.equal(gate(s, 'gate-entry').open, false);
  assert.equal(gate(s, 'gate-exit').open, false);
  await driveBodyTo(8.0, 0.08, 3000);
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.levers[0].state, true);
  assert.equal(gate(s, 'gate-entry').open, true, 'outer lever opens the nest gate');
  s = await walkUntil('KeyD', (x) => x.roomIndex === 1, 'walk through gate and nest entrance', 4500);
  assert.equal(s.roomIndex, 1);
  assert.equal(s.light.lit, true, 'inner hall starts in sunlight');
  assert.equal(gate(s, 'gate-inner').open, false);
  assert.equal(s.control, 'body');
  s = await walkUntil('KeyD', (x) => x.boxes[0].x >= 9.46, 'push inner crate under its window', 3000);
  assert.equal(s.light.lit, false, 'inner crate blocks the window');
  assert.ok(s.boxes[0].x >= 9.22 && s.boxes[0].x <= 9.78, `inner crate aligns with window: ${s.boxes[0].x}`);
  assert.ok(s.coinsCollected >= 1, 'inner start coin collected while pushing');
  await toggleForm();
  s = await driveSoulTo(6.5, 5.5);
  assert.equal(s.target && s.target.id, 'inner-I');
  await pressAction('Space');
  s = await driveSoulTo(7.5, 3.5);
  assert.equal(s.target && s.target.id, 'inner-II');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups['inner-seq'].done, true);
  assert.equal(gate(s, 'gate-inner').open, true, 'inner ordered seals open the inner gate');
  await toggleForm();
  await driveBodyTo(3.3, 0.08, 3500);
  await toggleForm();
  s = await driveSoulTo(2.5, 3.5);
  assert.equal(s.target && s.target.id, 'core', 'core rune is reachable inside the opened inner gate');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(switchById(s, 'core').state, true);
  await toggleForm();
  await driveBodyTo(1.5, 0.08, 2500);
  s = await waitForState((x) => x.roomIndex === 0, 'walk back through the inner return door', 2500);
  assert.equal(gate(s, 'gate-exit').open, true, 'inner core rune opened the outer exit gate');
  assert.ok(Math.abs(s.body.x - 19.4) < 0.15, 'nested return places body on far side of the door');
  await driveBodyTo(25.5, 0.1, 3000);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[22], true);
  logCoins(s, '通关');
  console.log('  ✓ 外层拉杆开闸、进入内厅、熄窗排双序、归门魂印开外层出口并返回');
}

async function testLevel24() {
  console.log('\n— 第 24 关 · 夜班调离：电梯运怪 + 空厢召回 + 镜门折返 + 拉杆');
  let s = await start(23);
  assert.equal(s.elevators[0].index, 1, 'elevator starts at the bottom');
  assert.equal(s.monsters[0].y, 10);
  assert.equal(s.monsters[0].patrolMin, 8);
  assert.equal(s.monsters[0].patrolMax, 28);
  await driveBodyTo(4.35, 0.06, 2000);
  await toggleForm();
  s = await driveSoulTo(4.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  assert.equal(s.control, 'soul');
  // The body waits in the top-left safe pocket while the soul waits at the rune.
  await waitForState((x) => x.monsters[0].y === 10 && !x.monsters[0].riding
    && x.monsters[0].x >= 20.0 && x.monsters[0].x <= 22.9,
  'bottom warden walks onto the elevator cabin', 12000, 12);
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 0, 'elevator climbs to the top with the warden');
  assert.equal(s.monsters[0].y, 4, 'warden is carried to the top floor');
  assert.equal(s.stats.monsterRides, 1);
  assert.deepEqual(s.elevators[0].lastRiders, ['patrol-1']);
  assert.equal(s.control, 'soul');
  assert.equal(s.failed, false);
  assert.equal(s.body.y, 4, 'body stayed safely at the top');

  // Wait until it walks off the cabin, then recall the empty car.
  await waitForState((x) => x.control === 'soul' && x.monsters[0].y === 4 && !x.monsters[0].riding
    && (x.monsters[0].x < 19.65 || x.monsters[0].x > 23.35), 'warden steps off the top cabin', 9000, 14);
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 1, 'empty elevator recalled to the bottom');
  assert.equal(s.monsters[0].y, 4, 'warden remains on the top floor');
  assert.equal(s.stats.monsterRides, 1, 'recall does not transport the warden again');
  assert.equal(s.failed, false);
  assert.ok(s.monsters[0].patrolMin >= 12, 'warden stays inside its authored top-floor bounds');
  await toggleForm();
  s = await walkUntil('KeyA', (x) => x.body.y > 9, 'warp A takes body to the cleared bottom floor', 3000);
  assert.ok(Math.abs(s.body.x - 1.5) < 0.12);
  assert.equal(s.failed, false);
  await driveBodyTo(26.9, 0.08, 9000);
  assert.equal(s.failed, false, 'bottom floor is safe after the warden is removed');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.levers[0].state, true);
  assert.equal(gate(s, 'gate-exit').open, true, 'bottom lever opens the top exit gate');
  await driveBodyTo(1.5, 0.08, 9000);
  s = await waitForState((x) => x.body.y < 5, 'warp A returns body to the top-left', 2500);
  assert.equal(s.failed, false);
  await driveBodyTo(6.5, 0.08, 2500);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[23], true);
  logCoins(s, '通关');
  console.log('  ✓ 电梯运走巡逻者、空轿厢回到下层、镜门与拉杆组成往返路线');
}

async function testLevel25() {
  console.log('\n— 第 25 关 · 升降之序：压板锁桥 + 升降台 + 镜门往返 + 三序符阵');
  let s = await start(24);
  assert.equal(s.bridges[0].extended, false);
  assert.equal(s.lifts[0].state, false);
  await driveBodyTo(6.25, 0.06, 2500);
  await toggleForm();
  s = await driveSoulTo(10.5, 5.5);
  assert.equal(s.target && s.target.id, 'rune-bridge');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.bridges[0].extended, true, 'plate-held bridge is latched by the rune');
  await toggleForm();
  await toggleForm();
  s = await driveSoulTo(4.5, 8.5);
  assert.equal(s.target && s.target.id, 'seq-I');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 1);
  await toggleForm();

  await driveBodyTo(25.3, 0.08, 7000);
  s = await snap();
  assert.ok(Math.abs(s.body.y - 9) < 0.06, 'body reaches the lowered lift');
  await toggleForm();
  s = await driveSoulTo(21.5, 6.5);
  assert.equal(s.target && s.target.id, 'lift-rune');
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.lifts[0].state, true);
  assert.ok(Math.abs(s.body.y - 4) < 0.05, 'lift carries the body to the high floor');
  await toggleForm();
  await driveBodyTo(22.2, 0.08, 2500);
  await driveBodyTo(20.5, 0.06, 2000);
  await toggleForm();
  s = await driveSoulTo(20.5, 3.5);
  assert.equal(s.target && s.target.id, 'seq-II');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 2);
  await toggleForm();
  s = await walkUntil('KeyA', (x) => x.body.y > 8, 'warp A drops body at the far-right bottom pocket', 4000);
  assert.ok(Math.abs(s.body.x - 28.5) < 0.12);
  assert.equal(s.control, 'body');
  assert.ok(s.coinsCollected >= 4, 'four coins collected before final seal');
  s = await driveBodyTo(27.3, 0.06, 1800);
  await toggleForm();
  s = await driveSoulTo(27.5, 8.5);
  assert.equal(s.target && s.target.id, 'seq-III');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups.seq.done, true);
  assert.equal(gate(s, 'gate-exit').open, true, 'sequence opens the top exit gate');
  await toggleForm();
  s = await walkUntil('KeyD', (x) => x.body.y < 5, 'warp A returns body to the high floor', 3000);
  assert.ok(Math.abs(s.body.x - 17.5) < 0.12);
  await driveBodyTo(28.5, 0.08, 5000);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[24], true);
  logCoins(s, '通关');
  console.log('  ✓ 压板锁桥、升降台、镜门把最后一序送回井底，再回井顶走向出口');
}

async function testLevel26() {
  console.log('\n— 第 26 关 · 井中内厅：拉杆 + 三层电梯 + 内厅压板桥 / 双序 / 归门');
  let s = await start(25);
  assert.equal(s.roomIndex, 0);
  assert.equal(s.elevators[0].index, 2);
  assert.equal(gate(s, 'gate-entry').open, false);
  assert.equal(gate(s, 'gate-exit').open, false);
  await driveBodyTo(5.0, 0.06, 2500);
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-entry').open, true);
  s = await walkUntil('KeyD', (x) => x.roomIndex === 1, 'walk to the nest hall', 5000);
  assert.equal(s.roomIndex, 1);
  assert.equal(s.control, 'body');
  await driveBodyTo(5.25, 0.06, 2000);
  await toggleForm();
  s = await driveSoulTo(9.5, 4.5);
  assert.equal(s.target && s.target.id, 'rune-bridge');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.bridges[0].extended, true, 'inner plate bridge latches');
  await toggleForm();
  await driveBodyTo(14.25, 0.08, 4000);
  await toggleForm();
  s = await driveSoulTo(14.5, 7.5);
  assert.equal(s.target && s.target.id, 'inner-I');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups['inner-seq'].progress, 1);
  await toggleForm();
  await toggleForm();
  s = await driveSoulTo(18.5, 5.5);
  assert.equal(s.target && s.target.id, 'inner-II');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups['inner-seq'].done, true);
  assert.equal(gate(s, 'gate-inner').open, true);
  await toggleForm();
  await driveBodyTo(23.4, 0.06, 3500);
  await toggleForm();
  s = await driveSoulTo(24.5, 4.5);
  assert.equal(s.target && s.target.id, 'core');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(switchById(s, 'core').state, true);
  await toggleForm();
  await driveBodyTo(26.5, 0.08, 2500);
  s = await waitForState((x) => x.roomIndex === 0, 'inner return door takes body to the outer layer', 2500);
  assert.equal(gate(s, 'gate-exit').open, true, 'inner core opens the outer exit gate');
  assert.ok(Math.abs(s.body.x - 18.4) < 0.16);
  await driveBodyTo(24.3, 0.08, 3500);
  await toggleForm();
  s = await driveSoulTo(21.5, 6.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 1);
  assert.ok(Math.abs(s.body.y - 7) < 0.05);
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 0);
  assert.ok(Math.abs(s.body.y - 3) < 0.05, 'body carried from the inner return to the top floor');
  await toggleForm();
  await driveBodyTo(28.5, 0.08, 3500);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[25], true);
  logCoins(s, '通关');
  console.log('  ✓ 外层拉杆开内厅、内厅压板锁桥与双序、归门魂印开外层出口、三层电梯到顶');
}

async function testLevel27() {
  console.log('\n— 第 27 关 · 万象归门：三序外层 + 镜门 + 电梯 + 暗窗箱影 + 内厅双序 + 巡逻者');
  let s = await start(26);
  assert.equal(s.roomIndex, 0);
  assert.equal(s.monsters.length, 1);
  assert.equal(s.monsters[0].y, 3, 'top patrol stands on the top floor (not in midair)');
  assert.equal(s.monsters[0].patrolMin, 4);
  assert.equal(s.monsters[0].patrolMax, 15);
  assert.equal(gate(s, 'gate-mid').open, false);
  assert.equal(gate(s, 'gate-seq').open, false);
  await toggleForm();
  s = await driveSoulTo(3.5, 9.5);
  assert.equal(s.target && s.target.id, 'seq-I');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 1);
  await toggleForm();
  s = await walkUntil('KeyD', (x) => x.body.y < 9, 'warp A enters the middle floor', 3000);
  assert.ok(Math.abs(s.body.x - 4.5) < 0.12 && Math.abs(s.body.y - 7) < 0.05);
  await waitUnlocked();
  await toggleForm();
  s = await driveSoulTo(7.5, 5.5);
  assert.equal(s.target && s.target.id, 'seq-II');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.orderGroups.seq.progress, 2);
  await toggleForm();
  s = await walkUntil('KeyD', (x) => x.roomIndex === 1, 'nest door enters the lightless inner room', 3500);
  assert.equal(s.roomIndex, 1);
  assert.equal(s.light.lit, true, 'inner room starts sunlit');
  assert.equal(gate(s, 'gate-core').open, false);
  assert.equal(s.control, 'body');
  s = await walkUntil('KeyA', (x) => x.boxes[0].x <= 10.56, 'push inner crate left under the window', 3500);
  assert.equal(s.light.lit, false, 'inner window is shaded');
  assert.ok(s.boxes[0].x >= 10.21 && s.boxes[0].x <= 10.79, `final inner crate aligns with window: ${s.boxes[0].x}`);
  await toggleForm();
  s = await driveSoulTo(12.5, 5.5);
  assert.equal(s.target && s.target.id, 'inner-I');
  await pressAction('Space');
  s = await driveSoulTo(15.5, 3.5);
  assert.equal(s.target && s.target.id, 'inner-II');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups['inner-seq'].done, true);
  assert.equal(gate(s, 'gate-core').open, true);
  await toggleForm();
  await driveBodyTo(19.4, 0.08, 3500);
  await toggleForm();
  s = await driveSoulTo(20.5, 2.5);
  assert.equal(s.target && s.target.id, 'core');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(switchById(s, 'core').state, true);
  await toggleForm();
  await driveBodyTo(22.5, 0.08, 2500);
  s = await waitForState((x) => x.roomIndex === 0, 'inner return door reaches the outer layer', 2500);
  assert.equal(gate(s, 'gate-mid').open, true, 'inner core rune opened the middle outer gate');
  assert.ok(s.coinsCollected >= 3, 'inner coins and earlier coins are counted globally');
  await driveBodyTo(16.2, 0.08, 3500);
  await toggleForm();
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 1, 'elevator is called to the middle floor empty');
  assert.ok(Math.abs(s.body.y - 7) < 0.05);
  await toggleForm();
  await driveBodyTo(19.4, 0.08, 1800);
  await toggleForm();
  s = await driveSoulTo(16.5, 5.5);
  assert.equal(s.target && s.target.id, 'elev-rune');
  await pressAction('Space');
  s = await waitUnlocked(9000);
  assert.equal(s.elevators[0].index, 0, 'elevator carries the body to the top floor');
  assert.ok(Math.abs(s.body.y - 3) < 0.05);
  await toggleForm();
  s = await driveBodyTo(16.1, 0.05, 2500);
  assert.equal(s.failed, false, 'body parks just outside the top patrol boundary');
  assert.ok(s.coinsCollected >= 4, 'body collects the top coin near the guard line');
  await toggleForm();
  s = await driveSoulTo(12.5, 2.5);
  assert.equal(s.target && s.target.id, 'seq-III', 'soul crosses the top patrol to light the third seal');
  assert.equal(s.failed, false);
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(s.orderGroups.seq.done, true);
  assert.equal(gate(s, 'gate-seq').open, true);
  await toggleForm();
  await driveBodyTo(22.5, 0.08, 4500);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[26], true);
  assert.equal(s.progress.completed.slice(17).every(Boolean), true, 'all ten new Act IV levels were cleared in this run');
  logCoins(s, '通关');
  console.log('  ✓ 三序外层、镜门穿层、暗窗内厅双序、归门开闸、电梯登顶、越过巡逻魂印后通关');
}

try {
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  await testLevel18();
  await testLevel19();
  await testLevel20();
  await testLevel21();
  await testLevel22();
  await testLevel23();
  await testLevel24();
  await testLevel25();
  await testLevel26();
  await testLevel27();
  assert.equal(page.exceptions.length, 0, `page exceptions: ${page.exceptions.join('\n')}`);
  console.log('\nACT IV TEST PASSED');
} catch (error) {
  console.error('ACT IV QA FAILED:', error.stack || error);
  try { console.error(JSON.stringify(await snap(), null, 2)); } catch (_) {}
  try { await page.screenshot(join(root, 'shots', 'act4-failure.png')); } catch (_) {}
  console.error('exceptions:', page.exceptions);
  process.exitCode = 1;
} finally {
  await browser.close();
}
