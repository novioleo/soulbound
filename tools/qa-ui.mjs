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
  assert.equal((await snap()).progress.muted, true, 'desktop UI QA starts with game sound muted');
  assert.equal((await snap()).scene, 'title');
  await clickSel('#btnSelect');
  assert.equal((await snap()).scene, 'select');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 6);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 1);
  await page.screenshot(join(root, 'shots', '02-select.png'));
  await clickSel('.level-card[data-level="0"]');
  assert.equal((await snap()).modal, 'intro');
  assert.equal(await page.evaluate(`document.querySelector('.modal-intro').classList.contains('modal-tutorial')`), true);
  assert.equal(await page.evaluate(`document.querySelectorAll('.op-grid li').length`), 5, 'tutorial opens with its operation list');
  assert.ok((await page.evaluate(`document.querySelector('.modal-intro').innerText`)).includes('本课操作'));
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

  // The act tabs let locked later acts be previewed, but not entered.
  assert.equal(await page.evaluate(`document.querySelectorAll('.act-tab').length`), 4);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="2"]').classList.contains('is-locked')`), true);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="3"]').classList.contains('is-locked')`), true);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="4"]').classList.contains('is-locked')`), true);
  await clickSel('.act-tab[data-act="2"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 5);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.querySelector('#actSummary').textContent.includes('完成上一幕')`));
  await clickSel('.act-tab[data-act="3"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 6);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.querySelector('#actSummary').textContent.includes('完成上一幕')`));
  await clickSel('.act-tab[data-act="4"]');
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 10);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 0);
  assert.ok(await page.evaluate(`document.querySelector('#actSummary').textContent.includes('综合 10 关')`));

  // Migration: a pre-Act-II save that cleared all six rooms unlocks room 07.
  await page.evaluate(`localStorage.setItem('soulbound.save.v1', JSON.stringify({
    unlocked: 5,
    completed: [true, true, true, true, true, true],
    muted: true
  }))`);
  await page.reload();
  await sleep(500);
  s = await snap();
  assert.equal(s.scene, 'title');
  assert.equal(s.progress.unlocked, 6, 'old completed Act I save unlocks the first Act II room');
  assert.equal(s.progress.completed.length, 27);
  assert.equal(s.progress.completed.filter(Boolean).length, 6);
  const act2Btn = await page.evaluate(`document.querySelector('#btnPlayText').textContent`);
  assert.equal(act2Btn, '继续旅程 · 关卡 07');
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
  assert.equal(act2IntroLabel, '教学关卡 · 第二幕 · 层间 · 房间 07');
  assert.equal(await page.evaluate(`document.querySelectorAll('.op-grid li').length`), 5);
  await page.screenshot(join(root, 'shots', '11-intro-l7.png'));
  await clickSel('[data-action="intro-start"]');
  s = await snap();
  assert.equal(s.scene, 'game');
  assert.equal(s.modal, null);
  assert.ok((await page.evaluate(`document.querySelector('#hudTitle').textContent`)).includes('三层之间'));

  // A save that has cleared both first acts opens the first room of Act III.
  const act12Done = Array.from({ length: 17 }, (_, index) => index < 11);
  await page.evaluate(`localStorage.setItem('soulbound.save.v1', JSON.stringify({
    unlocked: 11,
    completed: ${JSON.stringify(act12Done)},
    muted: true
  }))`);
  await page.reload();
  await sleep(500);
  s = await snap();
  assert.equal(s.scene, 'title');
  assert.equal(s.progress.unlocked, 11, 'cleared Act II save unlocks room 12');
  assert.equal(s.progress.completed.length, 27);
  const act3Btn = await page.evaluate(`document.querySelector('#btnPlayText').textContent`);
  assert.equal(act3Btn, '继续旅程 · 关卡 12');
  await clickSel('#btnSelect');
  assert.equal((await snap()).selectAct, 3);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="3"]').classList.contains('is-active')`), true);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 6);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 1);
  await page.screenshot(join(root, 'shots', '12-select-act3.png'));
  await clickSel('.level-card[data-level="11"]');
  s = await snap();
  assert.equal(s.levelIndex, 11);
  assert.equal(s.modal, 'intro');
  const act3IntroLabel = await page.evaluate(`document.querySelector('.modal-label').textContent`);
  assert.equal(act3IntroLabel, '教学关卡 · 第三幕 · 巡夜 · 房间 12');
  assert.ok((await page.evaluate(`document.querySelector('.modal-intro').innerText`)).includes('巡逻者已入场'));
  await page.screenshot(join(root, 'shots', '13-intro-l12.png'));

  // A save that cleared all three tutorial acts opens the first brief act IV challenge.
  const act17Done = Array.from({ length: 27 }, (_, index) => index < 17);
  await page.evaluate(`localStorage.setItem('soulbound.save.v1', JSON.stringify({
    unlocked: 16,
    completed: ${JSON.stringify(act17Done)},
    muted: true
  }))`);
  await page.reload();
  await sleep(500);
  s = await snap();
  assert.equal(s.scene, 'title');
  assert.equal(s.progress.unlocked, 17, 'cleared Act III unlocks the first Act IV room');
  assert.equal(s.progress.completed.length, 27);
  assert.equal(s.progress.completed.filter(Boolean).length, 17);
  const act4Btn = await page.evaluate(`document.querySelector('#btnPlayText').textContent`);
  assert.equal(act4Btn, '继续旅程 · 关卡 18');
  await clickSel('#btnSelect');
  assert.equal((await snap()).selectAct, 4);
  assert.equal(await page.evaluate(`document.querySelector('.act-tab[data-act="4"]').classList.contains('is-active')`), true);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card').length`), 10);
  assert.equal(await page.evaluate(`document.querySelectorAll('.level-card:not(:disabled)').length`), 1);
  await page.screenshot(join(root, 'shots', '13b-select-act4.png'));
  await clickSel('.level-card[data-level="17"]');
  s = await snap();
  assert.equal(s.levelIndex, 17);
  assert.equal(s.modal, 'intro');
  const brief = await page.evaluate(`(() => {
    const m = document.querySelector('.modal-intro');
    return {
      brief: m.classList.contains('modal-brief'),
      kind: m.dataset.introKind,
      label: m.querySelector('.modal-label').textContent,
      lead: m.querySelector('.lead').textContent,
      goal: m.querySelector('.goal-strip').textContent,
      actions: [...m.querySelectorAll('.modal-actions [data-action]')].map((el) => el.dataset.action),
      extras: m.querySelectorAll('.op-grid, .pill-row, .intro-tip, .threat-strip, .form-grid, .control-row, .lesson-head').length,
      text: m.innerText
    };
  })()`);
  assert.equal(brief.brief, true, 'Act IV intro is the brief variant');
  assert.equal(brief.kind, 'brief');
  assert.equal(brief.label, '第四幕 · 合流 · 第 18 关');
  assert.equal(brief.lead, '压板锁住旧桥，升降井把这一课送往高处。');
  assert.ok(brief.goal.includes('通关条件') && brief.goal.includes('4 枚金币') && brief.goal.includes('人形'));
  assert.deepEqual(brief.actions, ['intro-start', 'level-select']);
  assert.equal(brief.extras, 0, 'brief intro has no tips, rule cards, operation list or form cards');
  assert.ok(!brief.text.includes('本课操作') && !brief.text.includes('提示'));
  await page.screenshot(join(root, 'shots', '14-brief-l18.png'));

  // Every Act IV level uses the same brief opener: sentence + condition + two buttons.
  const briefAudit = await page.evaluate(`(() => {
    const rows = [];
    for (let i = 17; i < 27; i += 1) {
      window.__soulbound.startLevel(i);
      const m = document.querySelector('.modal-intro');
      rows.push({
        i,
        brief: !!m && m.classList.contains('modal-brief'),
        leads: m ? m.querySelectorAll('.lead').length : 0,
        goals: m ? m.querySelectorAll('.goal-strip').length : 0,
        actions: m ? [...m.querySelectorAll('.modal-actions [data-action]')].map((el) => el.dataset.action) : [],
        extras: m ? m.querySelectorAll('.op-grid, .pill-row, .intro-tip, .threat-strip, .form-grid, .control-row, .lesson-head').length : -1,
        hint: document.querySelector('#hintLine').textContent,
        text: m ? m.innerText : ''
      });
    }
    return rows;
  })()`);
  assert.equal(briefAudit.length, 10);
  for (const row of briefAudit) {
    assert.equal(row.brief, true, `level ${row.i + 1} is brief`);
    assert.equal(row.leads, 1, `level ${row.i + 1} has exactly one sentence paragraph`);
    assert.equal(row.goals, 1, `level ${row.i + 1} shows the clear condition`);
    assert.deepEqual(row.actions, ['intro-start', 'level-select'], `level ${row.i + 1} has only entry-related buttons`);
    assert.equal(row.extras, 0, `level ${row.i + 1} has no tutorial extras`);
    assert.ok(row.text.includes('通关条件') && !row.text.includes('本课操作') && !row.text.includes('提示'), `level ${row.i + 1} brief text`);
    assert.equal(row.hint, '', `level ${row.i + 1} HUD has no standing tutorial hint while the opener is up`);
  }

  // And all seventeen tutorial lessons still list controls for the learner.
  const tutorialAudit = await page.evaluate(`(() => {
    const rows = [];
    for (let i = 0; i < 17; i += 1) {
      window.__soulbound.startLevel(i);
      const m = document.querySelector('.modal-intro');
      rows.push({
        i,
        tutorial: !!m && m.classList.contains('modal-tutorial'),
        ops: m ? m.querySelectorAll('.op-grid li').length : 0,
        label: m ? m.querySelector('.modal-label').textContent : '',
        text: m ? m.querySelector('.lesson-head').innerText : ''
      });
    }
    return rows;
  })()`);
  assert.equal(tutorialAudit.length, 17);
  for (const row of tutorialAudit) {
    assert.equal(row.tutorial, true, `level ${row.i + 1} is a tutorial lesson`);
    assert.ok(row.ops >= 4, `level ${row.i + 1} lists usable operations`);
    assert.ok(row.label.startsWith('教学关卡 · '), `level ${row.i + 1} is labelled as a tutorial`);
    assert.ok(row.text.includes('本课操作'));
  }
  await clickSel('[data-action="level-select"]');
  assert.equal((await snap()).scene, 'select');
  await clickSel('#btnSelectBack');
  assert.equal((await snap()).scene, 'title');
  console.log('UI flow OK; button text after reload:', btnText);
  console.log('Act II migration OK; button text after old save reload:', act2Btn);
  console.log('Act III unlock OK; button text after Act II save reload:', act3Btn);
  console.log('Act IV unlock OK; brief opener locked to sentence + condition + buttons:', act4Btn);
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
