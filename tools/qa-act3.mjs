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
  KeyF: { key: 'f', vk: 70 },
  KeyR: { key: 'r', vk: 82 },
  Enter: { key: 'Enter', vk: 13 }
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
  assert.equal(s.progress.muted, true, 'Act III QA session has game audio muted');
  return s;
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
async function waitUnlocked(timeout = 6000) {
  return waitForState((s) => !s.locked, 'input unlocked', timeout, 16);
}
async function driveBodyTo(targetX, tolerance = 0.14, timeout = 8000) {
  const roomAtStart = (await snap()).roomIndex;
  const startedAt = Date.now();
  let down = null;
  try {
    while (Date.now() - startedAt < timeout) {
      const s = await snap();
      if (s.failed || s.completed || s.resetting || s.roomIndex !== roomAtStart || s.modal) break;
      if (s.locked) {
        await sleep(12);
        continue;
      }
      const dx = targetX - s.body.x;
      if (Math.abs(dx) <= tolerance) break;
      const wanted = dx > 0 ? 'KeyD' : 'KeyA';
      if (wanted !== down) {
        if (down) await keyUp(down);
        await keyDown(wanted);
        down = wanted;
      }
      await sleep(9);
    }
  } finally {
    if (down) await keyUp(down);
  }
  await sleep(35);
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
      if (result.modal === 'failed' || result.modal === 'complete') break;
      await sleep(10);
    }
  } finally {
    await keyUp(code);
  }
  await sleep(45);
  result = await snap();
  if (!predicate(result)) {
    throw new Error(`walkUntil timeout: ${label}\nlast=${JSON.stringify(result)}`);
  }
  return result;
}
async function driveSoulTo(tx, ty, tolerance = 0.2, maxLoops = 140) {
  for (let i = 0; i < maxLoops; i += 1) {
    const s = await snap();
    if (s.control !== 'soul' || !s.soul || s.failed || s.locked) break;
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
      await sleep(22);
    } finally {
      for (const code of keys) await keyUp(code);
    }
    await sleep(4);
  }
  await sleep(45);
  return snap();
}
async function waitCompleteModal() {
  return waitForState((s) => s.modal === 'complete', 'complete modal', 3200, 25);
}
function gate(s, id) { return s.gates.find((g) => g.id === id); }
function monster(s, id) { return s.monsters.find((m) => m.id === id); }
function logCoins(s, label) { console.log(`    · ${label}: coins=${s.coinsCollected}/${s.coinGoal}`); }

async function testLevel12() {
  console.log('\n— Level 12: 先别过去（巡逻边界 / 接触失败 / 灵魂穿透 / 时机折返）');
  let s = await start(11);
  assert.equal(s.coinGoal, 3);
  assert.equal(s.monsters.length, 1);
  assert.equal(s.portalGuard, 3.5);
  assert.equal(s.monsters[0].patrolMin, 14.5);
  assert.equal(s.monsters[0].patrolMax, 23.5);
  assert.equal(s.monsters[0].speed, 1.65);

  // The first gate has a soul lock; its rune is in the small room above it.
  s = await driveBodyTo(9.68, 0.07, 3000);
  assert.ok(s.body.x < 10, 'body stops at the closed soul gate');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'soul');
  s = await driveSoulTo(12.5, 3.5);
  assert.equal(s.target && s.target.id, 'rune-gate', 'rune is reachable behind the gate');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-soul').open, true, 'soul rune opens the gate');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  s = await driveBodyTo(13.0, 0.08, 3000);
  assert.ok(s.coinsCollected >= 2, 'two floor coins before the patrol');
  assert.equal(s.failed, false);

  // Walking right into the patrol must fail the level and require a full restart.
  const failed = await walkUntil('KeyD', (x) => x.failed, 'body hits patrol', 5000);
  assert.equal(failed.failBy, 'patrol-1', 'body contact records the patrol as the cause');
  assert.equal(failed.failures, 1);
  assert.equal(failed.completed, false);
  assert.equal(failed.progress.completed[11], false, 'a failed level is never marked complete');
  s = await waitForState((x) => x.modal === 'failed', 'failure modal', 1800, 20);
  const failText = await page.evaluate(`document.querySelector('.modal-fail')?.innerText || ''`);
  assert.ok(failText.includes('本关立即失败'), 'failure modal explains the rule');
  assert.ok(failText.includes('重试本关'), 'failure modal offers a level restart');
  await sleep(260);
  await page.screenshot(join(root, 'shots', 'act3-l12-fail.png'));

  // R from the failure modal restarts the whole level, not just the last room.
  await pressAction('KeyR');
  s = await waitForState((x) => !x.failed && x.modal === null && !x.locked, 'fresh level after R', 2500, 18);
  assert.equal(s.levelIndex, 11);
  assert.equal(s.coinGoal, 3);
  assert.equal(s.coinsCollected, 0, 'restart wipes collected coins');
  assert.equal(s.coins.every((c) => !c.collected), true);
  assert.equal(s.body.x, 6.5);
  assert.equal(s.body.y, 9);
  assert.equal(s.control, 'body');
  assert.equal(gate(s, 'gate-exit').open, false);
  assert.equal(gate(s, 'gate-soul').open, false);
  assert.equal(s.stats.monsterRides, 0);
  assert.equal(s.failures, 0, 'fresh attempt resets the failure tally');
  assert.equal(s.monsters[0].y, 9);
  console.log('  ✓ 人形接触失败 → 整关重开，金币、闸门、巡逻者全部复位');

  // Solve it with real keys: open the rune gate, then use the soul as a scout.
  s = await driveBodyTo(9.68, 0.07, 3000);
  await pressAction('KeyF');
  await driveSoulTo(12.5, 3.5);
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(13.0, 0.08, 3000);
  await pressAction('KeyF');
  await driveSoulTo(15.5, 6.5);
  await sleep(80);
  s = await snap();
  assert.equal(s.control, 'soul');
  assert.ok(s.coinsCollected >= 3, 'soul collects the floating coin inside the patrol');
  assert.equal(s.failed, false, 'a soul passing through the patrol is harmless');
  assert.ok(s.soul.y < 7.5, 'soul really crossed the patrol lane');

  // Fly straight into the warden while it is near its left turn.
  s = await waitForState((x) => x.monsters[0].x <= 16.7, 'warden near left boundary', 12000, 14);
  s = await driveSoulTo(s.monsters[0].x, s.monsters[0].y - 0.44, 0.28, 50);
  assert.equal(s.control, 'soul');
  assert.equal(s.failed, false, 'soul touching the warden never fails the level');
  assert.ok(s.soul.x > 13.8, 'soul is physically inside the patrol corridor');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');
  logCoins(await snap(), 'gate opened + floating coin via soul');

  // Wait for the warden to pass the lever moving right, then slip in and retreat.
  s = await waitForState(
    (x) => x.monsters[0].dir === 1 && x.monsters[0].x >= 19.5,
    'timing window opens', 12000, 12
  );
  s = await driveBodyTo(18.02, 0.1, 1700);
  assert.equal(s.failed, false, 'body gets to the lever before the warden returns');
  assert.equal(s.target && s.target.id, 'lever-exit', 'body reaches the entity lever');
  await pressAction('Space', 20);
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true, 'entity lever opens the starting gate');
  s = await driveBodyTo(13.0, 0.12, 2200);
  assert.equal(s.failed, false, 'body retreats before the warden comes back');
  console.log('  ✓ 趁巡逻者右行时拉杆，再在它折返前退回安全区');

  s = await driveBodyTo(2.5, 0.18, 6500);
  assert.ok(s.completed, 'level 12 completed after returning to the exit');
  assert.equal(s.failed, false);
  assert.ok(s.coinsCollected >= 3);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 11);
  await page.screenshot(join(root, 'shots', 'act3-l12-complete.png'));
  console.log('  ✓ 第三幕第 1 关通关');
}

async function testLevel13() {
  console.log('\n— Level 13: 错峰换乘（电梯运走巡逻者 / 回到起点出口）');
  let s = await start(12);
  assert.equal(s.coinGoal, 3);
  assert.equal(s.monsters[0].patrolMin, 11.5);
  assert.equal(s.monsters[0].patrolMax, 21.4);
  assert.equal(s.elevators[0].index, 1);
  assert.equal(s.elevators[0].y, 10);
  assert.equal(s.monsters[0].y, 10);

  s = await driveBodyTo(7.2, 0.12, 2500);
  await pressAction('KeyF');
  s = await driveSoulTo(11.5, 6.5);
  assert.equal(s.target && s.target.id, 'elev-rune', 'soul rune is reachable from the safe left side');
  s = await waitForState((x) => {
    const e = x.elevators[0];
    const m = x.monsters[0];
    return e.index === 1 && !e.moving && m.y === 10 && m.x >= 20.0 && m.x <= 21.2;
  }, 'warden steps onto the bottom car', 9000, 12);
  await pressAction('Space', 20);
  s = await waitForState((x) => x.elevators[0].moving, 'elevator starts with a rider', 800, 12);
  assert.deepEqual(s.elevators[0].riders, ['patrol-1'], 'monster is attached as an elevator rider');
  assert.equal(s.locked, true);
  assert.equal(await page.evaluate('window.__soulbound.toggleForm()'), false, 'no switching while the elevator moves');
  s = await waitForState((x) => {
    const e = x.elevators[0];
    return !e.moving && e.index === 0;
  }, 'elevator reaches the top with the warden', 4500, 20);
  assert.equal(s.monsters[0].y, 4, 'warden is carried to the top floor');
  assert.equal(s.monsters[0].riding, null);
  assert.deepEqual(s.elevators[0].lastRiders, ['patrol-1']);
  assert.equal(s.stats.monsterRides, 1, 'monster transport is recorded');
  assert.ok(s.monsters[0].patrolMin >= 11.5 && s.monsters[0].patrolMax <= 21.4);
  assert.equal(s.failed, false);
  await page.screenshot(join(root, 'shots', 'act3-l13-warden-carried.png'));
  await waitUnlocked();
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  s = await driveBodyTo(22.48, 0.12, 8500);
  assert.equal(s.failed, false, 'bottom corridor is safe after transporting the warden');
  assert.equal(gate(s, 'gate-exit').open, false, 'starting gate is still closed');
  assert.equal(s.target && s.target.id, 'lever-exit', 'lever is beyond the old patrol range');
  assert.ok(s.coinsCollected >= 3, 'all three bottom coins collected on the way');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true);
  assert.equal(s.failed, false);

  s = await driveBodyTo(2.5, 0.18, 9000);
  assert.ok(s.completed, 'level 13 completed by walking back to the start-side exit');
  assert.equal(s.failed, false);
  assert.equal(s.stats.monsterRides, 1);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 12);
  await page.screenshot(join(root, 'shots', 'act3-l13-complete.png'));
  console.log('  ✓ 巡逻者随电梯上行；清空底层后拉下远端拉杆，原路返回出口');
}

async function testLevel14() {
  console.log('\n— Level 14: 镜前折返（镜门折返线 / 怪物不入门 / 往返路线）');
  let s = await start(13);
  assert.equal(s.coinGoal, 4);
  assert.equal(s.warps.length, 4);
  assert.equal(s.monsters.length, 1);
  assert.equal(s.monsters[0].patrolMin, 13, 'guard boundary is exactly 3.5 tiles right of portal B at x=9.5');
  assert.equal(s.monsters[0].patrolMax, 22.5);
  assert.equal(+(s.monsters[0].patrolMin - 9.5).toFixed(3), s.portalGuard);
  assert.ok(s.monsters[0].guardedPortals.some((g) => g.pair === 'B' && g.x === 9 && g.y === 3));

  // Force the warden onto the portal cell: it must not be teleported and is
  // pushed back to the guarded side of the portal instead.
  await page.evaluate(`window.__soulbound.setMonsterPosition('patrol-1', 9.5, 4)`);
  await sleep(160);
  s = await snap();
  assert.equal(s.roomIndex, 0, 'monster is not carried into another room');
  assert.equal(s.warps.some((w) => w.pair === 'B' && w.x === 18 && Math.abs(w.y - 4) < 0.01), false);
  assert.equal(s.monsters[0].y, 4, 'monster cannot warp to the lower floor');
  assert.ok(s.monsters[0].x >= 12.9, 'guard places warden back on the safe side of the portal');
  assert.equal(s.body.x, 6.5, 'body is not teleported by the monster test');
  assert.equal(s.warpArmed, true);
  console.log('  ✓ 巡逻者踏入镜门格也不会被传送，折返线把巡逻范围切在安全区外');

  // A (bottom-left -> top-left), collect the safe floating coin with the soul.
  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 4.0 && x.body.x < 5.6, 'warp A up', 4500);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.control, 'body');
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false);
  assert.ok(s.coinsCollected >= 1, 'bottom-left coin collected before warp A');
  await pressAction('KeyF');
  s = await driveSoulTo(6.5, 2.5);
  await sleep(80);
  s = await snap();
  assert.ok(s.coinsCollected >= 2, 'top-left floating coin collected by soul');
  await pressAction('KeyF');
  s = await snap();
  assert.equal(s.control, 'body');
  assert.ok(s.body.x < 5, 'body waited outside the guarded corridor');

  // Walk across the safe left zone into portal B: arrival is 3.5 tiles clear.
  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 9) < 0.05 && x.body.x > 17.5 && x.body.x < 19.4, 'warp B down', 4500);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false, 'portal arrival is protected by the 3.5 tile guard');
  assert.ok(s.monsters[0].x >= 13.0, 'warden never enters the portal safe zone');

  // Lever on the lower-right island opens the starting gate.
  s = await driveBodyTo(20.6, 0.14, 3200);
  assert.equal(s.target && s.target.id, 'lever-exit');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true);
  s = await driveBodyTo(21.3, 0.1, 1400);
  await sleep(60);
  s = await snap();
  assert.ok(s.coinsCollected >= 4, 'two lower-right coins collected around the lever');
  logCoins(s, 'A → B → lever');

  // B back up, then A back down to the opened exit on the left.
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 8.5 && x.body.x < 10.6, 'warp B back up', 5000);
  await waitUnlocked();
  assert.equal((await snap()).warpArmed, false);
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 9) < 0.05 && x.body.x > 7.5 && x.body.x < 9.4, 'warp A back down', 5000);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.ok(s.monsters[0].x >= 13.0 && s.monsters[0].x <= 22.5, 'warden stays inside its portal-guarded interval');
  s = await driveBodyTo(2.5, 0.18, 6000);
  assert.ok(s.completed, 'level 14 completed by returning through both mirror pairs');
  assert.equal(s.failed, false);
  assert.ok(s.coinsCollected >= 4);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 13);
  await page.screenshot(join(root, 'shots', 'act3-l14-complete.png'));
  console.log('  ✓ 3.5 格折返保护门环；A→B→拉杆→B→A 返回出口通关');
}

async function testLevel15() {
  console.log('\n— Level 15: 窗下无魂（方窗日光 / 两格高箱子遮光 / 怪物遇箱折返）');
  let s = await start(14);
  assert.equal(s.coinGoal, 3);
  assert.equal(s.boxes.length, 1);
  assert.equal(s.boxes[0].h, 2, 'box is two height units tall');
  assert.equal(s.light.lit, true, 'the unblocked square window lights the whole layer');
  assert.equal(s.light.soulBanned, true);
  assert.equal(s.light.windows.length, 1);
  assert.equal(s.light.windows[0].blocked, false);
  assert.equal(s.monsters[0].patrolMin, 8);
  assert.equal(s.monsters[0].patrolMax, 24);
  assert.equal(await page.evaluate('window.__soulbound.toggleForm()'), false, 'soul form is forbidden while the layer is sunlit');
  s = await snap();
  assert.equal(s.control, 'body');
  assert.equal(s.soul, null);

  // Push the two-tile-tall crate right until it stands in front of the window.
  s = await driveBodyTo(9.68, 0.08, 4500);
  assert.equal(s.failed, false);
  assert.equal(s.boxes[0].falling, false);
  assert.ok(s.boxes[0].x >= 10.15 && s.boxes[0].x <= 10.86, `crate stands under window: ${s.boxes[0].x}`);
  assert.equal(s.light.windows[0].blocked, true, 'crate covers the square window');
  assert.equal(s.light.lit, false, 'the layer goes dark once the window is covered');
  assert.equal(s.light.soulBanned, false);
  assert.ok(s.monsters[0].blockedByBoxes.includes('crate-1'), 'warden bounds are cut by the crate');
  assert.equal(s.monsters[0].patrolMin, +(s.boxes[0].x + s.boxes[0].w / 2 + 0.42 + 0.06).toFixed(3), 'warden turns before the crate');
  console.log('  ✓ 阳光照亮整层时禁止转形；两格高箱子挡住方窗后，本层恢复黑暗');

  s = await waitForState((x) => {
    const m = x.monsters[0];
    return m.dir === 1 && m.x <= m.patrolMin + 0.04;
  }, 'warden turns at the crate', 8500, 14);
  assert.equal(s.failed, false);
  assert.ok(s.monsters[0].x >= s.boxes[0].x + 0.8, 'warden never crosses the crate');
  await page.screenshot(join(root, 'shots', 'act3-l15-shade.png'));
  console.log('  ✓ 巡逻者遇到箱子折返，人形在箱后安全');

  await pressAction('KeyF');
  s = await snap();
  assert.equal(s.control, 'soul', 'shade allows soul form');
  s = await driveSoulTo(13.5, 4.5);
  await sleep(90);
  s = await snap();
  assert.ok(s.coinsCollected >= 3, 'soul collects the floating coin behind the crate');
  assert.equal(s.failed, false, 'soul passes the warden without harm');
  s = await driveSoulTo(14.5, 4.5);
  assert.equal(s.target && s.target.id, 'rune-gate');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true, 'soul rune opens the start-side gate');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');
  s = await driveBodyTo(1.6, 0.18, 6000);
  s = await waitForState((x) => x.completed, 'level 15 completes', 1500, 14);
  assert.equal(s.failed, false);
  assert.ok(s.coinsCollected >= 3);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 14);
  console.log('  ✓ 借箱影转形，灵魂取币开闸，人形退回起点出口通关');
}

async function testLevel16() {
  console.log('\n— Level 16: 落箱成桥（推入两格深坑 / 箱顶与地面齐平 / 折返拉杆）');
  let s = await start(15);
  assert.equal(s.coinGoal, 3);
  assert.equal(s.boxes.length, 1);
  assert.equal(s.boxes[0].h, 2);
  assert.equal(s.boxes[0].y, 5);
  assert.equal(s.boxes[0].x, 7.5);
  assert.equal(s.monsters[0].patrolMin, 16);
  assert.equal(s.monsters[0].patrolMax, 24);

  // Push the crate up to (but not over) the lip of the deep pit.
  s = await driveBodyTo(11.2, 0.1, 5000);
  assert.equal(s.boxes[0].falling, false, 'crate is still resting on the floor at the lip');
  assert.equal(s.failed, false);
  // Keep D held while the crate tips and falls: the push-release guard must
  // stop the body at the lip instead of letting it follow the crate down.
  await keyDown('KeyD');
  try {
    const tipStart = Date.now();
    let tipped = false;
    while (Date.now() - tipStart < 1800) {
      s = await snap();
      if (s.boxes[0].falling) {
        tipped = true;
        break;
      }
      await sleep(10);
    }
    assert.equal(tipped, true, 'crate tips over the pit edge');
    assert.equal(s.boxes[0].x, 12.5, 'crate snaps to the centre of the one-tile pit');
    await sleep(360);
    s = await snap();
    assert.equal(s.failed, false);
    assert.equal(s.resetting, false, 'holding the same direction cannot walk the body off the edge');
    assert.ok(s.body.x < 11.5, 'body is held at the lip while the crate falls');
  } finally {
    await keyUp('KeyD');
  }
  await sleep(40);
  s = await waitForState((x) => !x.boxes[0].falling && Math.abs(x.boxes[0].y - 7) < 0.02, 'crate lands two tiles down', 2500, 16);
  assert.equal(s.boxes[0].supported, true, 'landed crate rests on the pit floor');
  assert.ok(Math.abs((s.boxes[0].y - s.boxes[0].h) - 5) < 0.02, 'two-tile-tall crate top is flush with the floor at y=5');
  assert.equal(s.failed, false);
  assert.ok(s.body.x < 11.8, 'body stayed safely on the lip while the crate fell');
  await page.screenshot(join(root, 'shots', 'act3-l16-bridge.png'));
  console.log('  ✓ 两格高箱子被推进两格深坑后落稳，箱顶与路面齐平');

  // Walk across the crate bridge; the floor gap below is deadly without it.
  s = await driveBodyTo(15.0, 0.12, 3500);
  assert.equal(s.failed, false);
  assert.equal(s.resetting, false);
  assert.ok(s.body.x > 14.85, 'body crosses the pit on the crate top');
  assert.equal(s.coinsCollected, 3, 'floor coins before and after the bridge');

  s = await waitForState(
    (x) => x.monsters[0].dir === 1 && x.monsters[0].x >= 21.5,
    'bridge patrol clears the lever', 9000, 12
  );
  s = await driveBodyTo(18.85, 0.12, 1800);
  assert.equal(s.failed, false, 'body reaches the lever before the warden returns');
  assert.equal(s.target && s.target.id, 'lever-exit');
  await pressAction('Space', 20);
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true, 'far-side lever opens the start-side gate');
  s = await driveBodyTo(15.0, 0.12, 2200);
  assert.equal(s.failed, false, 'body retreats to the bridge side before the warden comes back');
  console.log('  ✓ 过桥后等巡逻者右行，拉杆开闸并退回桥边');

  s = await driveBodyTo(1.6, 0.18, 9000);
  s = await waitForState((x) => x.completed, 'level 16 completes', 1600, 14);
  assert.equal(s.failed, false);
  assert.equal(s.resetting, false);
  assert.ok(s.coinsCollected >= 3);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 15);
  await page.screenshot(join(root, 'shots', 'act3-l16-complete.png'));
  console.log('  ✓ 原路踏过箱桥，回到起点出口通关');
}

async function testLevel17() {
  console.log('\n— Level 17: 末班归途（双巡逻者 / 电梯轿厢 / 三对镜门 / 六段原路返回）');
  let s = await start(16);
  assert.equal(s.coinGoal, 4);
  assert.equal(s.warps.length, 6, 'three mirror pairs: A, B and C');
  assert.equal(s.monsters.length, 2);
  let low = monster(s, 'patrol-lower');
  let up = monster(s, 'patrol-upper');
  assert.equal(low.patrolMin, 21, 'lower warden turns 3.5 tiles from bottom portal B');
  assert.equal(low.patrolMax, 27.5);
  assert.equal(up.patrolMin, 9, 'upper warden turns 3.5 tiles from the left portals');
  assert.equal(up.patrolMax, 14, 'upper warden turns at the right-side safe zone');
  assert.equal(up.guardedPortals.length, 4, 'all four same-floor warps carve the upper patrol span');
  assert.equal(+(up.patrolMin - 5.5).toFixed(3), s.portalGuard, 'left guard = C-left center 5.5 + 3.5');
  assert.equal(17.5 - up.patrolMax, s.portalGuard, 'right guard = B-top center 17.5 - 3.5');

  // Starting coin, then mirror door A to the upper-left safe zone.
  s = await driveBodyTo(4.35, 0.1, 2200);
  assert.ok(s.coinsCollected >= 1, 'starting coin');
  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 2.5 && x.body.x < 4.5, 'finale: A bottom → top', 4500);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.control, 'body');
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false);

  // From the upper-left safe zone: soul collects a safe coin, then times the
  // elevator so the lower warden is standing on the car when it departs.
  await pressAction('KeyF');
  s = await driveSoulTo(7.5, 2.5);
  await sleep(80);
  s = await snap();
  assert.equal(s.control, 'soul');
  assert.ok(s.coinsCollected >= 2, 'upper floating coin collected safely');
  s = await driveSoulTo(8.5, 6.5);
  assert.equal(s.target && s.target.id, 'elev-rune', 'upper-left elevator rune is reachable');
  s = await waitForState((x) => {
    const e = x.elevators[0];
    const m = monster(x, 'patrol-lower');
    return e.index === 1 && !e.moving && m.y === 11 && m.x >= 25.2 && m.x <= 27.35;
  }, 'lower warden steps onto elevator car', 10000, 12);
  await pressAction('Space', 20);
  s = await waitForState((x) => x.elevators[0].moving, 'finale elevator moving', 800, 12);
  assert.ok(s.elevators[0].riders.includes('patrol-lower'));
  assert.equal(s.locked, true);
  s = await waitForState((x) => {
    const e = x.elevators[0];
    return !e.moving && e.index === 0;
  }, 'finale elevator top with lower warden', 4500, 20);
  low = monster(s, 'patrol-lower');
  up = monster(s, 'patrol-upper');
  assert.equal(low.y, 4, 'lower warden carried to the upper floor');
  assert.ok(low.patrolMin >= 25.4 && low.patrolMax <= 27.6, `lower warden confined to sealed shaft (${low.patrolMin}-${low.patrolMax})`);
  assert.equal(up.y, 4);
  assert.ok(up.patrolMin >= 8.99 && up.patrolMax <= 14.01, 'upper warden remains bounded');
  assert.deepEqual(s.elevators[0].lastRiders, ['patrol-lower']);
  assert.equal(s.stats.monsterRides, 1);
  assert.equal(s.failed, false);
  await page.screenshot(join(root, 'shots', 'act3-l17-warden-in-shaft.png'));
  await waitUnlocked();
  await pressAction('KeyF');
  s = await snap();
  assert.equal(s.control, 'body');
  assert.ok(Math.abs(s.body.y - 4) < 0.05);

  // C-left -> C-right bypasses the upper warden; B leads down to the lever.
  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 19.6 && x.body.x < 21.4, 'finale: C left → right', 4500);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false, 'C arrival lands outside the upper warden guard');
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 11) < 0.05 && x.body.x > 16.5 && x.body.x < 19.0, 'finale: B top → bottom', 5000);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false, 'B arrival lands outside the lower warden guard');

  s = await driveBodyTo(28.48, 0.12, 7000);
  assert.equal(s.failed, false, 'transported warden no longer blocks the lower corridor');
  assert.equal(s.target && s.target.id, 'lever-exit');
  assert.ok(s.coinsCollected >= 4, 'four coins collected by the time the lever is reached');
  await pressAction('Space');
  s = await waitUnlocked();
  assert.equal(gate(s, 'gate-exit').open, true);
  assert.equal(s.failed, false);
  await page.screenshot(join(root, 'shots', 'act3-l17-lever.png'));

  // The whole way back: B up, C back left, A down, then the opened exit.
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 16.6 && x.body.x < 18.5, 'finale: B bottom → top', 8000);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  s = await walkUntil('KeyD', (x) => x.body && Math.abs(x.body.y - 4) < 0.05 && x.body.x > 4.6 && x.body.x < 6.4, 'finale: C right → left', 5000);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false);
  s = await walkUntil('KeyA', (x) => x.body && Math.abs(x.body.y - 11) < 0.05 && x.body.x > 5.5 && x.body.x < 7.6, 'finale: A top → bottom', 5000);
  await waitUnlocked();
  s = await snap();
  assert.equal(s.warpArmed, false);
  assert.equal(s.failed, false);
  assert.equal(gate(s, 'gate-exit').open, true);
  s = await driveBodyTo(1.5, 0.18, 6000);
  s = await waitForState((x) => x.completed, 'finale completes', 1600, 14);
  assert.equal(s.failed, false);
  assert.ok(s.coinsCollected >= 4);
  assert.equal(s.coinsCollected, 4, 'exactly the four safe coins are needed; patrol coin is optional');
  assert.equal(s.stats.monsterRides, 1);
  assert.equal(s.roomIndex, 0);
  assert.equal(gate(s, 'gate-exit').open, true);
  const modal = await waitCompleteModal();
  assert.equal(modal.levelIndex, 16);
  await page.screenshot(join(root, 'shots', 'act3-l17-complete.png'));
  console.log('  ✓ A→C→B→拉杆→B→C→A，六段镜门折返；双巡逻者与电梯运输全部成立');
}

try {
  await page.setViewport(1440, 900);
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.navigate(url);
  await sleep(500);
  await page.evaluate('window.__soulbound.ui.unlockAll()');
  await testLevel12();
  await testLevel13();
  await testLevel14();
  await testLevel15();
  await testLevel16();
  await testLevel17();
  console.log('\nexceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
  assert.equal(page.exceptions.length, 0, 'no page exceptions');
  assert.equal(page.console.filter((x) => x.type === 'error').length, 0, 'no console errors');
  console.log('\nALL ACT III TESTS PASSED');
} catch (error) {
  console.error('\nACT III QA FAILED:', error.stack || error);
  try { await page.screenshot(join(root, 'shots', 'qa-act3-failure.png')); } catch (_) {}
  console.error('state:', JSON.stringify(await snap().catch(() => null), null, 2));
  console.error('exceptions:', page.exceptions);
  process.exitCode = 1;
} finally {
  await browser.close();
}
