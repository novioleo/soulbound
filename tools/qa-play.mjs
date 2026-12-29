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
async function pressAction(code, settle = 45) {
  await keyDown(code);
  await sleep(35);
  await keyUp(code);
  await sleep(settle);
}
async function snap() { return page.evaluate('window.__soulbound.snapshot()'); }
async function start(index) {
  await page.evaluate(`window.__soulbound.startLevel(${index}, {skipIntro:true})`);
  await sleep(140);
  const s = await snap();
  assert.equal(s.scene, 'game');
  assert.equal(s.modal, null);
  assert.equal(s.levelIndex, index);
  assert.equal(s.roomIndex, 0);
}
async function waitForState(predicate, label, timeout = 4500, interval = 16) {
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
  await waitForState((s) => !s.locked, 'input unlocked', 5000, 20);
}
async function driveBodyTo(targetX, tolerance = 0.14, timeout = 8000) {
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
  return waitForState((s) => s.modal === 'complete', 'complete modal', 3000, 25);
}
function gate(s, id) { return s.gates.find((g) => g.id === id); }
function assertCoins(s, count, label = '') {
  assert.equal(s.coinsCollected, count, `${label} coins=${s.coinsCollected}, expected ${count}`);
}

async function testLevel1() {
  console.log('\n— Level 1: 各管各的门');
  await start(0);
  let s = await snap();
  assert.equal(s.coinGoal, 3);
  assert.equal(s.coins.length, 4);
  assertCoins(s, 0);
  assert.equal(s.target.id, 'lever');
  await pressAction('Space');
  await sleep(420);
  s = await snap();
  assert.equal(gate(s, 'gate-body').open, true);
  s = await driveBodyTo(16.5);
  assert.ok(s.body.x > 16.2 && s.body.x < 16.8, `body at anchor, x=${s.body.x}`);
  assertCoins(s, 1, 'floor coin on the way to the rune');

  // Reach the rune without collecting the optional high coin, so we can
  // test the "not enough coins at the door" path deliberately.
  await pressAction('KeyF');
  await page.evaluate('window.__soulbound.setSoulPosition(20.5, 3.5)');
  await sleep(90);
  s = await snap();
  assert.deepEqual(s.target, { kind: 'soul', id: 'rune' });
  await pressAction('Space');
  await sleep(420);
  assert.equal(gate(await snap(), 'gate-soul').open, true);
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  // Walk to the exit with only 2 coins. The door must not let us through.
  s = await driveBodyTo(31.5, 0.2, 6000);
  await sleep(80);
  s = await snap();
  assertCoins(s, 2, 'floor coin before the exit');
  assert.equal(s.completed, false, 'door stays shut with insufficient coins');
  assert.equal(s.modal, null);
  assert.equal(s.nearBlockedExit, true);
  const toast = await page.evaluate(`({ hidden: document.querySelector('#toast').hidden, text: document.querySelector('#toast').textContent, hint: document.querySelector('#hintLine').textContent })`);
  assert.equal(toast.hidden, false);
  assert.match(toast.text, /金币/);
  assert.match(toast.hint, /金币不足/);

  // Go back, use soul to grab a coin floating above the floor.
  s = await driveBodyTo(16.5, 0.14, 7000);
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'soul');
  s = await driveSoulTo(12.5, 6.5);
  assertCoins(s, 3, 'soul collected the floating coin');
  await pressAction('KeyF');
  assert.equal((await snap()).control, 'body');

  // Enough coins, but the soul alone at the exit must not count.
  s = await driveBodyTo(27.4, 0.15, 5000);
  assert.equal(s.body.onGround, true);
  await pressAction('KeyF');
  s = await driveSoulTo(31.5, 7.5, 0.25);
  assert.equal(s.control, 'soul');
  assert.equal(s.completed, false, 'soul at the exit does not complete the level');
  await pressAction('KeyF');
  s = await snap();
  assert.equal(s.control, 'body');
  await driveBodyTo(31.5, 0.2, 2000);
  s = await snap();
  assert.equal(s.completed, true, 'body at the exit with enough coins completes the level');
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[0], true);
  assert.ok(s.stats.switches >= 4, 'switch counter advanced during the run');
  console.log('  ✓ coin quota, locked door, body-only exit, floating coin, completion');
}

async function testLevel2() {
  console.log('\n— Level 2: 压住，再锁上');
  await start(1);
  assert.equal((await snap()).coinGoal, 3);
  let s = await driveBodyTo(5.5, 0.1);
  assertCoins(s, 1, 'coin before the plate');
  assert.equal(s.bridges[0].pressed, true);
  assert.equal(s.bridges[0].extended, true);
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 3.5);
  assert.deepEqual(s.target, { kind: 'soul', id: 'rune' });
  await pressAction('Space');
  await sleep(80);
  s = await snap();
  assert.equal(s.bridges[0].latch, true);
  await pressAction('KeyF');
  s = await driveBodyTo(8.8, 0.12);
  assert.equal(s.bridges[0].pressed, false);
  assert.equal(s.bridges[0].extended, true, 'latched bridge holds');
  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 4.5);
  assertCoins(s, 2, 'floating coin above the gap');
  await pressAction('KeyF');
  s = await driveBodyTo(20.5, 0.25, 5000);
  assert.ok(s.completed, 'level 2 completed after picking up all 3 coins');
  await waitCompleteModal();
  console.log('  ✓ latched bridge + soul-only floating coin + finish coin');
}

async function testLevel3() {
  console.log('\n— Level 3: 向上');
  await start(2);
  assert.equal((await snap()).coinGoal, 3);
  let s = await snap();
  assert.equal(s.lifts[0].y, 4);
  s = await driveBodyTo(13.1, 0.1);
  assertCoins(s, 1, 'floor coin');
  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 5.5);
  assertCoins(s, 2, 'coin hidden in the block');
  s = await driveSoulTo(11.5, 5.5);
  assert.deepEqual(s.target, { kind: 'soul', id: 'rune' });
  await pressAction('Space');
  s = await waitForState((x) => x.lifts[0].moving, 'lift descending', 700, 15);
  assert.equal(s.locked, true);
  assert.equal(await page.evaluate('window.__soulbound.toggleForm()'), false);
  s = await waitForState((x) => !x.lifts[0].moving && x.lifts[0].y === 9, 'lift bottom', 3500, 30);
  await pressAction('KeyF');
  s = await driveBodyTo(15.35, 0.14);
  await pressAction('KeyF');
  s = await driveSoulTo(11.5, 5.5);
  await pressAction('Space');
  s = await waitForState((x) => x.lifts[0].moving, 'lift ascending', 700, 15);
  s = await waitForState((x) => !x.lifts[0].moving && x.lifts[0].y === 4, 'lift top', 3500, 30);
  assert.ok(Math.abs(s.body.y - 4) < 0.01);
  await pressAction('KeyF');
  s = await driveBodyTo(20.5, 0.25, 5000);
  assert.ok(s.completed, 'level 3 completed');
  assert.ok(s.coinsCollected >= s.coinGoal);
  await waitCompleteModal();
  console.log('  ✓ lift down/up + block coin + top-platform coin');
}

async function testLevel4() {
  console.log('\n— Level 4: 下楼');
  await start(3);
  assert.equal((await snap()).coinGoal, 3);
  let s = await driveBodyTo(20.2, 0.15, 8000);
  assertCoins(s, 2, 'two coins on the top corridor');
  await pressAction('KeyF');
  s = await driveSoulTo(18.5, 2.5);
  assertCoins(s, 3, 'coin inside the hanging block');
  await page.evaluate('window.__soulbound.setSoulPosition(18.5, 1.5)');
  await sleep(80);
  s = await snap();
  assert.deepEqual(s.target, { kind: 'soul', id: 'rune' });
  await pressAction('Space');
  s = await waitForState((x) => x.lifts[0].moving, 'lift descending', 700, 15);
  assert.equal(s.locked, true);
  s = await waitForState((x) => !x.lifts[0].moving && x.lifts[0].y === 9, 'lift bottom', 4000, 30);
  assert.equal(s.outOfRange, true);
  await pressAction('KeyF');
  s = await snap();
  assert.equal(s.control, 'body');
  s = await driveBodyTo(22.5, 0.25, 3000);
  assert.ok(s.completed, 'level 4 completed');
  assert.equal(s.coinsCollected, 4, 'bottom coin adds to the total');
  await waitCompleteModal();
  console.log('  ✓ top coins including block coin, out-of-range lock, bottom coin');
}

async function testLevel5() {
  console.log('\n— Level 5: 岔路器');
  await start(4);
  let s = await snap();
  assert.equal(s.coinGoal, 3);
  await pressAction('KeyF');
  s = await driveSoulTo(14.5, 4.5);
  assertCoins(s, 1, 'left hub coin');
  s = await driveSoulTo(20.5, 4.5);
  assertCoins(s, 2, 'right hub coin');
  s = await driveSoulTo(18.5, 2.5);
  assert.equal(s.target.id, 'sw-R');
  await pressAction('Space');
  s = await snap();
  assert.equal(s.groups.fork.resolved, 'sw-R');
  assert.equal(gate(s, 'gate-R').open, true);
  assert.equal(gate(s, 'gate-L').open, false);
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(31.5, 0.25, 7000);
  assert.equal(s.completed, true, 'right branch completes with 3 available coins');
  await waitCompleteModal();

  // Replay: collect the same two hub coins, then take the left branch.
  await start(4);
  await pressAction('KeyF');
  await driveSoulTo(14.5, 4.5);
  await driveSoulTo(20.5, 4.5);
  s = await driveSoulTo(16.5, 2.5);
  assert.equal(s.target.id, 'sw-L');
  await pressAction('Space');
  s = await snap();
  assert.equal(gate(s, 'gate-L').open, true);
  assert.equal(gate(s, 'gate-R').open, false);
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(2.5, 0.25, 8000);
  assert.equal(s.completed, true, 'left branch completes with 3 available coins');
  await waitCompleteModal();
  console.log('  ✓ hub coins persist; each side supplies the remaining coin');
}

async function testLevel6() {
  console.log('\n— Level 6: 双路线综合');
  // Right branch first.
  await start(5);
  let s = await snap();
  assert.equal(s.coinGoal, 5);
  await pressAction('KeyF');
  await driveSoulTo(14.5, 4.5);
  await driveSoulTo(20.5, 4.5);
  s = await snap();
  assertCoins(s, 2, 'lobby coins before choosing');
  await driveSoulTo(18.5, 2.5);
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(31.5, 0.15, 7000);
  assert.equal(s.roomIndex, 2, 'right portal enters lift branch');
  assert.equal(s.checkpointRoom, 2);
  assertCoins(s, 2, 'lobby coins carried into the branch');
  await sleep(130);
  s = await driveBodyTo(15.35, 0.16, 7000);
  assertCoins(s, 3, 'branch floor coin');
  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 5.5);
  assertCoins(s, 4, 'branch block coin');
  s = await driveSoulTo(11.5, 5.5);
  assert.equal(s.target.id, 'rune');
  await pressAction('Space');
  s = await waitForState((x) => x.lifts[0].moving, 'branch lift moving', 800, 15);
  s = await waitForState((x) => !x.lifts[0].moving && x.lifts[0].y === 4, 'branch lift top', 3500, 30);
  assert.ok(Math.abs(s.body.y - 4) < 0.01);
  await pressAction('KeyF');
  s = await driveBodyTo(20.5, 0.25, 4000);
  assert.ok(s.completed, 'level 6 right branch completed');
  assert.equal(s.coinsCollected, 5);
  s = await waitCompleteModal();
  assert.equal(s.progress.completed[5], true);
  assert.equal(s.progress.completed.filter(Boolean).length, 6);

  // Left branch from a fresh attempt.
  await start(5);
  await pressAction('KeyF');
  await driveSoulTo(14.5, 4.5);
  await driveSoulTo(20.5, 4.5);
  await driveSoulTo(16.5, 2.5);
  await pressAction('Space');
  await waitUnlocked();
  await pressAction('KeyF');
  s = await driveBodyTo(2.5, 0.12, 8000);
  assert.equal(s.roomIndex, 1, 'left portal enters bridge branch');
  assertCoins(s, 2, 'lobby coins carried left');
  await sleep(130);
  s = await driveBodyTo(5.5, 0.1, 5000);
  assertCoins(s, 3, 'branch coin before plate');
  await pressAction('KeyF');
  s = await driveSoulTo(8.5, 3.5);
  await pressAction('Space');
  await sleep(80);
  await pressAction('KeyF');
  s = await driveBodyTo(8.8, 0.12);
  await pressAction('KeyF');
  s = await driveSoulTo(12.5, 4.5);
  assertCoins(s, 4, 'branch floating coin');
  await pressAction('KeyF');
  s = await driveBodyTo(20.5, 0.25, 7000);
  assert.ok(s.completed, 'level 6 left branch completed');
  assert.equal(s.coinsCollected, 5);
  await waitCompleteModal();
  console.log('  ✓ shared lobby coins + both 5-coin branch routes completed');
}

try {
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  await testLevel1();
  await testLevel2();
  await testLevel3();
  await testLevel4();
  await testLevel5();
  await testLevel6();
  const final = await snap();
  console.log('\nprogress:', final.progress);
  console.log('exceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
  assert.equal(page.exceptions.length, 0, 'no page exceptions');
  assert.equal(page.console.filter((x) => x.type === 'error').length, 0, 'no console errors');
  console.log('\nALL LEVEL + COIN TESTS PASSED');
} catch (error) {
  console.error('\nQA FAILED:', error.stack || error);
  try { await page.screenshot(join(root, 'shots', 'qa-failure.png')); } catch (_) {}
  console.error('state:', JSON.stringify(await snap().catch(() => null), null, 2));
  console.error('exceptions:', page.exceptions);
  process.exitCode = 1;
} finally {
  await browser.close();
}
