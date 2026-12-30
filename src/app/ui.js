/* ============================================================
   SOULBOUND · APP
   Screens, modals, save data, input mapping and boot. This is the
   only layer that knows about the DOM chrome and the level list;
   it drives the engine through its public API and events.
   ============================================================ */
(function (Soulbound) {
'use strict';

// Injected by build.mjs into <script id="soulbound-content">: { acts, levels }.
const content = Soulbound.content;
const ACTS = content.acts;
const LEVELS = content.levels;
const SAVE_KEY = 'soulbound.save.v1';

const engine = Soulbound.engine;
const view = Soulbound.view;
const audio = Soulbound.audio;
const {
  state, T, RANGE, EXIT_RADIUS, PORTAL_GUARD, BOX_W, BOX_H,
  clamp, pad2, formatTime, distance, escapeHtml,
  KEY_TO_DIR, input, DIRECTIONS, isDirDown, clearInputs,
  findIn, getElevator, refreshMonsterBounds, refreshAllMonsterBounds,
  monsterOnElevatorAt, nearestMonsterDistance, boxSupportedAt, floorLightInfo,
  isCurrentFloorLit, bodyCenter, refreshBridges, coinGoalForLevel, coinsCollectedCount,
  isSoulOutOfRange, isMachineMoving, isInputLockedNow, isSoulSwitchDead,
  findLeverNear, findSoulSwitchNear, loadRoom, toggleForm, useSkill,
  updateGame, updateVisualsOnly, setLevel
} = engine;
const {
  initArt, resizeGameCanvas, resizeBackdrop, drawBackdrop, renderGame, drawHero
} = view;
const { unlockAudio, Sound, setAudioMuted } = audio;

// App-owned DOM cache (the renderer keeps its own canvas references).
const dom = {};

// Presentation-only fields live on the shared runtime snapshot so the debug
// API keeps its existing shape. The engine never reads them: it only follows
// the `active` gate, which the helpers below keep in sync with scene/modal.
Object.assign(state, {
  scene: 'title',
  modal: null,
  selectAct: 1,
  camera: { active: false, ratio: 1, displayW: 0, clipW: 0 },
  clock: 0,
  lastFrame: 0,
  helpReturn: null
});

function syncEngineGate() {
  state.active = state.scene === 'game' && state.modal === null;
}

/* ============================================================
   UI, SCREENS, MODALS, INPUT & BOOT
   ============================================================ */

let progress = {
  unlocked: 0,
  completed: Array(LEVELS.length).fill(false),
  muted: false
};
let toastTimer = 0;
let fitRequest = 0;

/* ------------------------------------------------------------
   DOM helpers
   ------------------------------------------------------------ */

function cacheDom() {
  const ids = [
    'bgCanvas', 'heroCanvas', 'titleScreen', 'btnPlay', 'btnPlayText', 'btnSelect',
    'btnHelpTitle', 'titleProgress', 'selectScreen', 'btnSelectBack', 'selectProgress',
    'actTabs', 'actSummary', 'levelGrid', 'gameScreen', 'hudTitle', 'hintLine', 'btnSound', 'btnRestart',
    'btnPause', 'coinPill', 'coinCount', 'playArea', 'stageWrap', 'gameCanvas', 'stageBanner', 'toast',
    'controlDock', 'btnSwitch', 'btnSkill', 'skillCaption', 'overlay'
  ];
  for (const id of ids) dom[id] = document.getElementById(id);
  dom.pads = {};
  document.querySelectorAll('.pad').forEach((button) => {
    dom.pads[button.dataset.dir] = button;
  });
}

function setText(element, text) {
  if (element && element.textContent !== text) element.textContent = text;
}

function toggleClass(element, className, active) {
  if (element && element.classList.contains(className) !== !!active) {
    element.classList.toggle(className, !!active);
  }
}

/* ------------------------------------------------------------
   Save progress
   ------------------------------------------------------------ */

function loadProgress() {
  const base = { unlocked: 0, completed: Array(LEVELS.length).fill(false), muted: false };
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      base.unlocked = clamp(Number(parsed.unlocked) || 0, 0, LEVELS.length - 1);
      base.completed = Array.from({ length: LEVELS.length }, (_, i) => Boolean(parsed.completed && parsed.completed[i]));
      base.muted = Boolean(parsed.muted);
    }
  } catch (_) {
    /* file:// origins can disable storage; the game still works without saving. */
  }
  // Opening a later act should not require replaying a cleared previous act.
  for (let i = 0; i < LEVELS.length - 1; i += 1) {
    if (base.completed[i]) base.unlocked = Math.max(base.unlocked, i + 1);
  }
  return base;
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch (_) {
    /* Ignore quota / disabled storage. */
  }
}

function completedCount() {
  return progress.completed.filter(Boolean).length;
}

function nextPlayableIndex() {
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (i <= progress.unlocked && !progress.completed[i]) return i;
  }
  return Math.min(progress.unlocked, LEVELS.length - 1);
}

function actOf(level) {
  return level.act || 1;
}

function getAct(actId) {
  return ACTS.find((act) => act.id === actId) || ACTS[0];
}

function isTutorialLevel(level) {
  return !!(level && getAct(actOf(level)).tutorial);
}

function tutorialLevelsTotal() {
  return LEVELS.filter(isTutorialLevel).length;
}

function indexesOfAct(actId) {
  return LEVELS.map((level, index) => index).filter((index) => actOf(LEVELS[index]) === actId);
}

function markLevelCompleted(index) {
  if (!progress.completed[index]) progress.completed[index] = true;
  if (index + 1 < LEVELS.length) {
    progress.unlocked = Math.max(progress.unlocked, index + 1);
  } else {
    progress.unlocked = LEVELS.length - 1;
  }
  saveProgress();
  updateTitleUI();
}

function actCountLabel() {
  const numerals = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  return ACTS.length >= 2 && ACTS.length <= 10 ? `${numerals[ACTS.length]}幕` : `${ACTS.length} 幕`;
}

function updateTitleUI() {
  if (!dom.btnPlayText) return;
  const count = completedCount();
  const next = nextPlayableIndex();
  const actsLabel = actCountLabel();
  if (count === 0) {
    setText(dom.btnPlayText, '开始旅程');
    setText(dom.titleProgress, `${actsLabel} · 回环 · ${LEVELS.length} 个关卡`);
  } else if (count === LEVELS.length) {
    setText(dom.btnPlayText, '重温回廊');
    setText(dom.titleProgress, `${actsLabel} · 回环 · 全部关卡已完成`);
  } else {
    setText(dom.btnPlayText, `继续旅程 · 关卡 ${pad2(next + 1)}`);
    setText(dom.titleProgress, `${actsLabel} · 回环 · 已完成 ${count} / ${LEVELS.length}`);
  }
}

function renderLevelSelect() {
  const count = completedCount();
  setText(dom.selectProgress, `${pad2(count)} / ${pad2(LEVELS.length)} 已完成`);
  const next = nextPlayableIndex();
  if (!ACTS.some((act) => act.id === state.selectAct)) state.selectAct = actOf(LEVELS[next]);
  dom.actTabs.innerHTML = ACTS.map((act) => {
    const indexes = indexesOfAct(act.id);
    const actDone = indexes.filter((index) => progress.completed[index]).length;
    const actOpen = indexes.some((index) => index <= progress.unlocked);
    const active = act.id === state.selectAct;
    return `<button class="act-tab${active ? ' is-active' : ''}${actOpen ? '' : ' is-locked'}" type="button" data-act="${act.id}" aria-pressed="${active}">
      <span class="act-tab-main"><span class="act-tab-label">${act.label}</span><span class="act-tab-name">${act.name}</span><span class="act-tab-kind">${act.tutorial ? '教学' : '综合'}</span></span>
      <span class="act-tab-meta">${actDone} / ${indexes.length}${actOpen ? '' : ' · 未解锁'}</span>
    </button>`;
  }).join('');
  const activeAct = getAct(state.selectAct);
  const indexes = indexesOfAct(activeAct.id);
  const actOpen = indexes.some((index) => index <= progress.unlocked);
  dom.actSummary.innerHTML = `<strong>${activeAct.label} · ${activeAct.name}</strong><span class="act-mode">${escapeHtml(activeAct.lesson || (activeAct.tutorial ? '教学' : '综合'))}</span><span>${escapeHtml(activeAct.blurb)}</span>${actOpen ? '' : '<em>完成上一幕的全部关卡后，这一幕才会开启。</em>'}`;
  dom.levelGrid.innerHTML = indexes.map((index) => {
    const level = LEVELS[index];
    const unlocked = index <= progress.unlocked;
    const done = progress.completed[index];
    const nextClass = unlocked && !done && index === next ? ' is-next' : '';
    const classes = `level-card${isTutorialLevel(level) ? '' : ' is-challenge'}${done ? ' is-done' : ''}${nextClass}`;
    const status = done ? '已完成' : unlocked ? '可以进入' : '尚未解锁';
    const kind = isTutorialLevel(level) ? '教学' : '综合';
    return `<button class="${classes}" type="button" data-level="${index}" data-number="${level.id}"${unlocked ? '' : ' disabled'}>
      <span class="level-kicker">${kind}关 ${level.id} · ${done ? 'CLEARED' : unlocked ? 'OPEN' : 'LOCKED'}</span>
      <h3>${escapeHtml(level.name)}</h3>
      <p>${escapeHtml(level.blurb)}</p>
      <span class="level-status">${status}</span>
    </button>`;
  }).join('');
}

/* ------------------------------------------------------------
   Screen switching & toast
   ------------------------------------------------------------ */

function showScreen(name) {
  dom.titleScreen.hidden = name !== 'title';
  dom.selectScreen.hidden = name !== 'select';
  dom.gameScreen.hidden = name !== 'game';
}

function showToast(text) {
  if (!dom.toast) return;
  dom.toast.textContent = text;
  dom.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (dom.toast) dom.toast.hidden = true;
  }, 2200);
}

function goTitle() {
  hideModal();
  clearInputs();
  state.scene = 'title';
  syncEngineGate();
  state.room = null;
  state.roomStack = [];
  state.nestedRooms = {};
  state.warpArmed = true;
  state.nestArmed = true;
  state.completed = false;
  state.failed = false;
  state.failBy = null;
  state.failPulse = 0;
  state.resetting = false;
  state.runId += 1;
  dom.stageBanner.hidden = true;
  dom.toast.hidden = true;
  showScreen('title');
  updateTitleUI();
  window.scrollTo(0, 0);
}

function goSelect() {
  hideModal();
  clearInputs();
  state.scene = 'select';
  syncEngineGate();
  state.room = null;
  state.roomStack = [];
  state.nestedRooms = {};
  state.warpArmed = true;
  state.nestArmed = true;
  state.selectAct = actOf(LEVELS[nextPlayableIndex()]);
  state.completed = false;
  state.failed = false;
  state.failBy = null;
  state.failPulse = 0;
  state.resetting = false;
  state.runId += 1;
  dom.stageBanner.hidden = true;
  dom.toast.hidden = true;
  showScreen('select');
  renderLevelSelect();
  window.scrollTo(0, 0);
}

/* ------------------------------------------------------------
   Level / room lifecycle
   ------------------------------------------------------------ */

function startLevel(index, options = {}) {
  const targetIndex = clamp(Number(index) || 0, 0, LEVELS.length - 1);
  hideModal();
  state.scene = 'game';
  setLevel(LEVELS[targetIndex], targetIndex);
  state.collectedCoins = new Set();
  state.nearBlockedExit = false;
  state.roomStack = [];
  state.nestedRooms = {};
  state.warpArmed = true;
  state.nestArmed = true;
  state.checkpointRoom = 0;
  state.completed = false;
  state.failed = false;
  state.failBy = null;
  state.failures = 0;
  state.failPulse = 0;
  state.resetting = false;
  state.modal = null;
  syncEngineGate();
  dom.stageBanner.hidden = true;
  dom.toast.hidden = true;
  showScreen('game');
  loadRoom(0);
  clearInputs();
  if (options.skipIntro) {
    state.modal = null;
    Sound.start();
  } else {
    showIntroModal();
  }
  requestAnimationFrame(fitStage);
  syncUI(true);
}

function restartRoom(showMessage = false) {
  if (state.scene !== 'game' || !state.room) return;
  if (state.modal) hideModal();
  clearInputs();
  loadRoom(state.checkpointRoom);
  syncUI(true);
  if (showMessage) showToast('已重试本房间');
  requestAnimationFrame(fitStage);
}

function restartLevel() {
  if (state.scene !== 'game') return;
  startLevel(state.levelIndex, { skipIntro: true });
}

function toggleMute() {
  progress.muted = !progress.muted;
  setAudioMuted(progress.muted);
  saveProgress();
  updateSoundUI();
  if (!progress.muted) {
    unlockAudio();
    Sound.click();
  }
}

function updateSoundUI() {
  if (!dom.btnSound) return;
  toggleClass(dom.btnSound, 'is-off', progress.muted);
  dom.btnSound.setAttribute('aria-pressed', String(!progress.muted));
  dom.btnSound.setAttribute('aria-label', progress.muted ? '音效：关' : '音效：开');
  dom.btnSound.title = progress.muted ? '音效：关' : '音效：开';
}

/* ------------------------------------------------------------
   Modal plumbing
   ------------------------------------------------------------ */

function showModal(kind, html) {
  state.modal = kind;
  syncEngineGate();
  dom.overlay.innerHTML = html;
  dom.overlay.hidden = false;
  clearInputs();
  syncUI(true);
  const first = dom.overlay.querySelector('[data-autofocus]');
  if (first) {
    setTimeout(() => {
      if (state.modal === kind) first.focus({ preventScroll: true });
    }, 20);
  }
}

function hideModal() {
  state.modal = null;
  syncEngineGate();
  if (dom.overlay) {
    dom.overlay.hidden = true;
    dom.overlay.innerHTML = '';
  }
}

function handleOverlayAction(action) {
  switch (action) {
    case 'intro-start': {
      if (state.modal !== 'intro') return;
      hideModal();
      clearInputs();
      Sound.start();
      requestAnimationFrame(fitStage);
      break;
    }
    case 'resume': {
      hideModal();
      clearInputs();
      break;
    }
    case 'retry-room': {
      hideModal();
      restartRoom(false);
      break;
    }
    case 'restart-level': {
      hideModal();
      restartLevel();
      break;
    }
    case 'open-help': {
      openHelp('pause');
      break;
    }
    case 'help-back': {
      if (state.helpReturn === 'pause' && state.scene === 'game') openPause();
      else hideModal();
      break;
    }
    case 'level-select': {
      goSelect();
      break;
    }
    case 'next-level': {
      hideModal();
      startLevel(state.levelIndex + 1);
      break;
    }
    case 'fail-retry': {
      hideModal();
      restartLevel();
      break;
    }
    case 'replay-level': {
      hideModal();
      startLevel(state.levelIndex);
      break;
    }
    case 'open-help-title': {
      openHelp(null);
      break;
    }
    default:
      break;
  }
}

function levelHasPatrol(level) {
  return !!level && (level.rooms || []).some((room) => Array.isArray(room.monsters) && room.monsters.length > 0);
}

function patrolThreatHtml(level) {
  if (!levelHasPatrol(level)) return '';
  return `<div class="threat-strip" role="note" aria-label="巡逻者规则">
    <span class="threat-sigil" aria-hidden="true">巡</span>
    <div class="threat-copy">
      <strong>巡逻者已入场</strong>
      <span><b>人形碰到巡逻者 → 本关立即失败，从头重来。</b>灵魂可以安全穿过。巡逻者会在边界折返，能乘电梯，不能进入镜门；遇到同层镜门时，会在门前的折返线处回头。</span>
    </div>
  </div>`;
}

function levelHasWindows(level) {
  return !!level && (level.rooms || []).some((room) => Array.isArray(room.windows) && room.windows.length > 0);
}

function levelHasBoxes(level) {
  return !!level && (level.rooms || []).some((room) => Array.isArray(room.boxes) && room.boxes.length > 0);
}

function lightAndBoxThreatHtml(level) {
  const hasWindows = levelHasWindows(level);
  const hasBoxes = levelHasBoxes(level);
  if (!hasWindows && !hasBoxes) return '';
  const bits = [];
  if (hasWindows) {
    bits.push('<b>当层被阳光照亮时，无法转形为灵魂。</b>把两格高的箱子推到方形窗前遮住阳光，这一层才会重新暗下来。');
  }
  if (hasBoxes) {
    bits.push('箱子是<b>两格高的长方体</b>，只能被推动；推离地面会落下，落进坑里会变成桥。巡逻者遇到箱子会折返。');
  }
  return `<div class="threat-strip sun-strip" role="note" aria-label="阳光与箱子规则">
    <span class="threat-sigil" aria-hidden="true">${hasWindows ? '光' : '箱'}</span>
    <div class="threat-copy">
      <strong>${hasWindows ? '日光之下，灵魂退场' : '箱落成路'}</strong>
      <span>${bits.join(' ')}</span>
    </div>
  </div>`;
}

function tutorialOpsHtml(level) {
  const ops = Array.isArray(level.ops) ? level.ops : [];
  return `<ul class="op-grid" aria-label="本课操作">${ops.map((op) => {
    const keys = (op.keys || []).map((key) => `<kbd>${escapeHtml(key)}</kbd>`).join('');
    return `<li><span class="op-keys">${keys}</span><span class="op-text">${escapeHtml(op.text)}</span></li>`;
  }).join('')}</ul>`;
}

function tutorialGoalStrip(level) {
  return `<div class="goal-strip">
    <span class="coin-ico" aria-hidden="true"></span>
    <span><b>通关条件</b> · 收集 <b>${level.coinGoal} 枚金币</b>，再由 <b>人形</b> 抵达出口。金币可由人形或灵魂拾取。</span>
  </div>`;
}

function challengeGoalStrip(level) {
  return `<div class="goal-strip challenge-goal">
    <span class="goal-tag">通关条件</span>
    <span>收集 <b>${level.coinGoal} 枚金币</b>，并由 <b>人形</b> 抵达出口。</span>
  </div>`;
}

function showIntroModal() {
  const level = LEVELS[state.levelIndex];
  const act = getAct(actOf(level));
  const isTutorial = isTutorialLevel(level);
  let html;

  if (!isTutorial) {
    // Act IV onward: one sentence, the entry buttons and the clear condition.
    // Do not add rule cards, tips, control rows or other introduction here.
    html = `<div class="modal modal-intro modal-brief" data-intro-kind="brief" role="dialog" aria-modal="true" aria-labelledby="introTitle">
      <div class="modal-head">
        <span class="modal-label">${act.label} · ${act.name} · 第 ${level.id} 关</span>
        <span class="modal-count">${state.levelIndex + 1} / ${LEVELS.length}</span>
      </div>
      <h2 id="introTitle">${escapeHtml(level.name)}</h2>
      <p class="lead">${escapeHtml(level.blurb)}</p>
      ${challengeGoalStrip(level)}
      <div class="modal-actions">
        <button class="btn btn-primary" type="button" data-action="intro-start" data-autofocus>进入关卡 <span aria-hidden="true">→</span></button>
        <button class="btn" type="button" data-action="level-select">返回选关</button>
      </div>
    </div>`;
  } else {
    const ideas = (level.ideas || []).map((idea) => `<span class="pill">${escapeHtml(idea)}</span>`).join('');
    const lessonNo = LEVELS.slice(0, state.levelIndex + 1).filter(isTutorialLevel).length;
    const lessonTotal = tutorialLevelsTotal();
    html = `<div class="modal modal-intro modal-tutorial" data-intro-kind="tutorial" role="dialog" aria-modal="true" aria-labelledby="introTitle">
      <div class="modal-head">
        <span class="modal-label">教学关卡 · ${act.label} · ${act.name} · 房间 ${level.id}</span>
        <span class="modal-count">教学课 ${pad2(lessonNo)} / ${pad2(lessonTotal)} · ${state.levelIndex + 1} / ${LEVELS.length}</span>
      </div>
      <h2 id="introTitle">${escapeHtml(level.name)}</h2>
      <p class="lead">${escapeHtml(level.blurb)}</p>
      <div class="lesson-head">
        <span class="lesson-title">本课操作</span>
        <span class="lesson-act">${escapeHtml(act.lesson || '教学')} · 先看按键，再进入关卡</span>
      </div>
      ${tutorialOpsHtml(level)}
      <div class="pill-row">${ideas}</div>
      ${tutorialGoalStrip(level)}
      ${patrolThreatHtml(level)}
      ${lightAndBoxThreatHtml(level)}
      <div class="intro-tip"><b>本课练习</b><span>${escapeHtml(level.tip)}</span></div>
      <div class="modal-actions">
        <button class="btn btn-primary" type="button" data-action="intro-start" data-autofocus>进入关卡 <span aria-hidden="true">→</span></button>
        <button class="btn" type="button" data-action="level-select">返回选关</button>
        <span class="modal-note">Enter 开始 · 触屏可用下方按钮</span>
      </div>
    </div>`;
  }
  showModal('intro', html);
}

function legendHelpHtml() {
  return `<div class="modal modal-help" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
    <div class="modal-head">
      <span class="modal-label">操作指南</span>
      <span class="modal-count">回廊守则</span>
    </div>
    <h2 id="helpTitle">一半留在原地，<br>一半穿过墙去。</h2>
    <p class="lead">教学关卡的开场会列出本课操作、机关与练习；综合关只显示一句描述、进入按钮和通关条件。出口只接受合二为一的肉体，灵魂最后要回到身体里。</p>
    <div class="help-sections">
      <div class="help-block gold">
        <h3>金币与出口</h3>
        <p>金币散落在回廊的指定位置，人形和灵魂都能拾取。凑够本关需要的金币，再由人形走到出口，门才会打开。灵魂单独碰到出口不算数。</p>
      </div>
      <div class="help-block gold">
        <h3>人形 · 实体</h3>
        <p>有重量、有碰撞体积。可以踩住压板、操作实体开关；不能穿墙，也不能跳。上下平台只能依靠升降台等机关。只有灵魂回体后，人形才能行动。</p>
      </div>
      <div class="help-block cyan">
        <h3>灵魂 · 虚体</h3>
        <p>以肉体为圆心，在 ${RANGE} 格半径内上下左右穿行，完全无视地形。它可以看见并触碰魂印，但没有重量，不能操作实体开关或重量压板。</p>
      </div>
      <div class="help-block">
        <h3>转形与机关</h3>
        <p>按 <kbd>F</kbd> 转形：肉体 → 灵魂会在身旁生成；灵魂 → 肉体直接回体。机关一旦启动就会运行到停稳，期间没有任何操作。若肉体把灵魂带出了范围，等机关停稳后仍可回体。</p>
      </div>
      <div class="help-block">
        <h3>三种开关</h3>
        <p>重量压板是保持型：松开就复位。切换型开关每次触发都会反转，并保持到下一次。一次性开关只会生效一次。魂印只属于灵魂；实体拉杆只属于肉体。</p>
      </div>
      <div class="help-block">
        <h3>多层电梯与镜门</h3>
        <p>电梯魂印会让多层电梯上升一层，到顶后会回到底层。镜门只运送人形：踏入成对的门环会立刻到达同色另一端，离开门环后才能再次使用；灵魂不能启动镜门。</p>
      </div>
      <div class="help-block">
        <h3>嵌套与顺序符阵</h3>
        <p>走进嵌套门会进入内厅。内厅里的归门魂印可以直接打开外层闸门；回到外层时，外层的开关与机关状态都会保留，人形会从嵌套门的另一侧出来。重进内厅时，内厅的机关与已拾取的金币也保持原样。顺序符阵必须按魂印上方金点的数量从少到多依次触发，碰错一次，全部序印都会熄灭并从头开始。</p>
      </div>
      <div class="help-block danger">
        <h3>巡逻者与返回路线</h3>
        <p>巡逻者只在标出的红线边界内往返。人形与它接触会立即失败，必须从本关起点重来；灵魂可以安全穿过。巡逻者会随脚下的电梯上下，却不能进入镜门：同层镜门会截断它的巡逻范围，让它停在门前的折返线处。后续房间需要原路折回，先想好怎样回来。</p>
      </div>
      <div class="help-block sun">
        <h3>方窗、阳光与箱子</h3>
        <p>箱子是一个高两格、宽一格的长方体，只能被人形推动，不能被拉动；被推离地面会落下，落进两格深的坑后箱顶与地面齐平，可以当桥走。正方形的窗在一层地板上方两格处：只要该层有一扇窗没被挡住，整层都会被阳光照亮，此时无法转形为灵魂（灵魂若已在外面，会被光逼回肉体）。把箱子推到窗前遮住方形窗，这一层才会暗下来。巡逻者遇到箱子也会折返。</p>
      </div>
    </div>
    <div class="help-keys">
      <div><kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd> 行走</div>
      <div><kbd>↑</kbd><kbd>↓</kbd> / <kbd>W</kbd><kbd>S</kbd> 灵魂飞行</div>
      <div><kbd>空格</kbd> / <kbd>J</kbd> 使用当前形态的技能</div>
      <div><kbd>F</kbd> / <kbd>E</kbd> 在肉体与灵魂之间转形</div>
      <div><kbd>R</kbd> 重试本房间</div>
      <div><kbd>Esc</kbd> 暂停 / 关闭菜单</div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-primary" type="button" data-action="help-back" data-autofocus>返回</button>
    </div>
  </div>`;
}

function openHelp(returnTo) {
  state.helpReturn = returnTo || null;
  showModal('help', legendHelpHtml());
}

function pauseModalHtml() {
  const level = LEVELS[state.levelIndex];
  const hasRoute = state.checkpointRoom > 0;
  const lead = isTutorialLevel(level) ? level.tip : level.blurb;
  return `<div class="modal modal-pause" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
    <div class="modal-head">
      <span class="modal-label">暂停</span>
      <span class="modal-count">${escapeHtml(level.name)} · 金币 ${coinsCollectedCount()} / ${coinGoalForLevel()}</span>
    </div>
    <h2 id="pauseTitle">喘口气。</h2>
    <p class="lead">${escapeHtml(lead)}</p>
    <div class="pause-actions">
      <button class="btn btn-primary" type="button" data-action="resume" data-autofocus>继续游戏 <kbd>Esc</kbd></button>
      <button class="btn" type="button" data-action="retry-room">重试本房间 <kbd>R</kbd></button>
      <button class="btn" type="button" data-action="open-help">操作指南</button>
      <button class="btn" type="button" data-action="level-select">关卡选择</button>
      ${hasRoute ? '<button class="btn btn-wide" type="button" data-action="restart-level">从头开始本关（重新选路）</button>' : ''}
    </div>
    <p class="pause-section-title">重试会重置本房间的开关与机关。</p>
  </div>`;
}

function openPause() {
  if (state.scene !== 'game' || state.completed) return;
  clearInputs();
  showModal('pause', pauseModalHtml());
}

function showCompleteModal() {
  const index = state.levelIndex;
  const level = LEVELS[index];
  const act = getAct(actOf(level));
  const hasNext = index + 1 < LEVELS.length;
  const nextLevel = hasNext ? LEVELS[index + 1] : null;
  const allDone = progress.completed.every(Boolean);
  const time = formatTime(state.stats.time);
  const switches = state.stats.switches;
  const coins = Math.min(coinsCollectedCount(), coinGoalForLevel());
  const goal = coinGoalForLevel();
  const label = hasNext ? '门开了' : `${act.label} · 终`;
  const title = hasNext ? '关卡完成' : (allDone ? '回廊尽头' : '这扇门已通过');
  let lead = `回廊又亮起一盏灯。${escapeHtml(level.name)}，已经通过。`;
  if (!hasNext) {
    lead = allDone
      ? '整座回廊全部点亮。教学、镜门、内厅、暗窗与巡逻者的脚步声都已归于安静——谢谢游玩。'
      : '这扇门已经通过。可以回到关卡选择，重新走一条别的路。';
  } else if (nextLevel && actOf(nextLevel) !== actOf(level)) {
    const nextAct = getAct(actOf(nextLevel));
    lead += ` ${nextAct.label} · ${nextAct.name} 的大门随之开启。`;
  }
  const primary = hasNext
    ? '<button class="btn btn-primary" type="button" data-action="next-level" data-autofocus>下一关 <span aria-hidden="true">→</span></button>'
    : '<button class="btn btn-primary" type="button" data-action="level-select" data-autofocus>回到关卡选择</button>';
  const html = `<div class="modal complete-modal" role="dialog" aria-modal="true" aria-labelledby="completeTitle">
    <div class="complete-crest" aria-hidden="true"><span>✦</span></div>
    <span class="modal-label">${label}</span>
    <h2 id="completeTitle">${title}</h2>
    <p class="lead">${lead}</p>
    <div class="complete-stats">
      <div class="stat-card"><span class="stat-num">${coins} / ${goal}</span><span class="stat-cap">金币</span></div>
      <div class="stat-card"><span class="stat-num">${escapeHtml(time)}</span><span class="stat-cap">本房间用时</span></div>
      <div class="stat-card"><span class="stat-num">${switches}</span><span class="stat-cap">转形次数</span></div>
    </div>
    <div class="modal-actions">
      ${primary}
      <button class="btn" type="button" data-action="replay-level">再走一遍</button>
      ${hasNext ? '<button class="btn" type="button" data-action="level-select">关卡选择</button>' : ''}
    </div>
    <span class="modal-note">按 Enter 继续</span>
  </div>`;
  showModal('complete', html);
}

function showFailModal() {
  if (!state.failed || !state.room) return;
  const monster = state.room.monsters.find((item) => item.id === state.failBy);
  const label = monster && monster.label ? monster.label : '巡逻者';
  const act = getAct(actOf(LEVELS[state.levelIndex]));
  const html = `<div class="modal modal-fail" role="dialog" aria-modal="true" aria-labelledby="failTitle">
    <div class="fail-crest" aria-hidden="true"><span>!</span></div>
    <span class="modal-label">${act.label} · ${act.name} · 巡逻者接触</span>
    <h2 id="failTitle">被${escapeHtml(label)}碰到了。</h2>
    <p class="lead">实体与巡逻者接触，本关立即失败。灵魂可以安全穿过巡逻者；看清它的折返方向和电梯时机，再走一次。</p>
    <div class="fail-rule"><b>重来规则</b><span>本关金币、闸门、电梯与巡逻者都会回到起点。失败不会解锁下一关。</span></div>
    <div class="modal-actions">
      <button class="btn btn-primary" type="button" data-action="fail-retry" data-autofocus>重试本关 <kbd>R</kbd></button>
      <button class="btn" type="button" data-action="level-select">关卡选择</button>
    </div>
    <span class="modal-note">按 R 或 Enter 从本关起点重来</span>
  </div>`;
  showModal('failed', html);
}

/* ------------------------------------------------------------
   Synchronisation of game HUD and control states
   ------------------------------------------------------------ */

function updateHudTitle() {
  const level = LEVELS[state.levelIndex];
  const key = `${state.levelIndex}|${state.roomIndex}`;
  if (dom.hudTitle.dataset.key === key) return;
  dom.hudTitle.dataset.key = key;
  const room = state.room;
  const roomSuffix = state.roomIndex > 0 && room ? ` · ${escapeHtml(room.label)}` : '';
  dom.hudTitle.innerHTML = `<span class="hud-num">第 ${pad2(state.levelIndex + 1)} 关</span>${escapeHtml(level.name)}${roomSuffix}`;
}

function computeHintText() {
  if (state.modal !== null) return '';
  if (state.completed) return '已抵达终点';
  if (state.failed) return '实体碰到了巡逻者 · 本关失败，需要从头重来';
  // Only the first three tutorial acts keep an always-on coaching line.
  // Act IV onward explains itself through the room, its single-sentence
  // opener and the HUD goal counter; contextual stage banners still warn.
  if (!isTutorialLevel(LEVELS[state.levelIndex])) return '';
  if (state.frozenLeft > 0 || isMachineMoving()) return '机关运行中 · 所有操作被锁定';
  if (isCurrentFloorLit()) {
    return state.room.boxes.length
      ? '阳光直照 · 推箱遮住窗子，本层才能使用灵魂'
      : '阳光直照 · 本层无法使用灵魂';
  }
  if (state.control === 'soul' && isSoulOutOfRange()) return '距离过远 · 按转形回到肉体';
  if (state.control === 'body' && state.room) {
    const center = bodyCenter();
    const goal = coinGoalForLevel();
    const have = coinsCollectedCount();
    if (have < goal && state.room.exits.some((exit) => (
      distance(center.x, center.y, exit.x + 0.5, exit.y + 0.5) < EXIT_RADIUS + 0.18
    ))) {
      return `金币不足 · 还差 ${goal - have} 枚`;
    }
  }
  if (state.target) {
    const obj = state.target.obj;
    const label = escapeHtml(obj.label || (state.target.kind === 'lever' ? '实体开关' : '魂印'));
    if (state.control === 'soul') {
      if (obj.elevator) {
        const elevator = getElevator(obj.elevator);
        const hasRider = elevator
          && !elevator.moving
          && state.room.monsters.some((monster) => monsterOnElevatorAt(monster, elevator));
        if (hasRider) return `${label}已触及 · 巡逻者已踏上轿厢，按技能运走`;
        return `${label}已触及 · 看准巡逻者踏上轿厢再触发`;
      }
      const verb = obj.orderGroup ? '点亮' : obj.elevator ? '上移电梯' : obj.mode === 'oneshot' ? '触发' : '切换';
      return `${label}已触及 · 按技能${verb}`;
    }
    return `${label}就在身旁 · 按技能`;
  }
  if (state.pushHoldDir) return '箱子正在落下 · 松开方向键，等它落稳';
  const hasPatrol = !!(state.room && state.room.monsters.length);
  if (state.control === 'soul' && hasPatrol) return '灵魂：可安全穿过巡逻者 · 观察折返与电梯时机';
  if (state.control === 'body' && hasPatrol) return '人形：等巡逻者折返再走 · 实体接触即失败';
  if (state.control === 'soul') return '灵魂：在范围内穿行，寻找发光的魂印';
  if (state.room && state.room.levers.length) return '人形：← → 行走 · 靠近实体开关后按技能';
  return '人形：← → 行走 · 用重量和碰撞解决机关';
}

function syncUI() {
  if (state.scene !== 'game' || !state.room) return;
  updateHudTitle();
  const form = state.control;
  if (dom.gameScreen.dataset.form !== form) dom.gameScreen.dataset.form = form;

  const coinsHave = coinsCollectedCount();
  const coinsGoal = coinGoalForLevel();
  setText(dom.coinCount, `${Math.min(coinsHave, coinsGoal)} / ${coinsGoal}`);
  toggleClass(dom.coinPill, 'is-ready', coinsHave >= coinsGoal);
  dom.coinPill.setAttribute('aria-label', `金币 ${coinsHave} 枚，目标 ${coinsGoal} 枚`);

  const locked = isInputLockedNow();
  const out = form === 'soul' && isSoulOutOfRange();
  let target = null;
  if (!locked) {
    if (form === 'body') {
      const lever = findLeverNear();
      target = lever ? { kind: 'lever', obj: lever } : null;
    } else {
      const sw = findSoulSwitchNear();
      target = sw ? { kind: 'soul', obj: sw } : null;
    }
  }
  state.target = target;

  const movementDisabled = locked || out;
  const verticalDisabled = movementDisabled || form !== 'soul';
  for (const dir of DIRECTIONS) {
    const button = dom.pads[dir];
    if (!button) continue;
    const disabled = dir === 'up' || dir === 'down' ? verticalDisabled : movementDisabled;
    if (button.disabled !== disabled) button.disabled = disabled;
    toggleClass(button, 'is-down', !disabled && isDirDown(dir));
  }
  if (dom.btnSwitch.disabled !== locked) dom.btnSwitch.disabled = locked;
  const skillDisabled = locked || out;
  if (dom.btnSkill.disabled !== skillDisabled) dom.btnSkill.disabled = skillDisabled;
  toggleClass(dom.btnSkill, 'ready', !!target && !skillDisabled);

  setText(dom.skillCaption, form === 'body' ? '实体开关' : '灵魂开关');
  dom.btnSwitch.setAttribute('aria-label', form === 'body' ? '转形：变成灵魂' : '转形：回到肉体');

  const hint = computeHintText();
  setText(dom.hintLine, hint);
  toggleClass(dom.hintLine, 'is-ready', !!target);
  toggleClass(dom.hintLine, 'is-warn', out && !locked);
  toggleClass(dom.hintLine, 'is-lock', !!(locked && state.modal === null && !state.completed && !state.resetting));

  let banner = '';
  let warn = false;
  let sun = false;
  if (state.modal === null && !state.completed && !state.resetting && !state.failed) {
    if (state.frozenLeft > 0 || isMachineMoving()) {
      banner = '机关运行中 · 全部操作被锁定';
    } else if (form === 'body' && isCurrentFloorLit()) {
      banner = '阳光直照 · 本层无法使用灵魂';
      sun = true;
    } else if (form === 'soul' && out) {
      banner = '距离过远 · 只能转形回到肉体';
      warn = true;
    } else if (
      state.room
      && state.room.monsters.length
      && nearestMonsterDistance() < 1.15
    ) {
      banner = '巡逻者逼近 · 实体接触即失败';
      warn = true;
    }
  }
  if (banner) {
    if (dom.stageBanner.hidden) dom.stageBanner.hidden = false;
    setText(dom.stageBanner, banner);
    toggleClass(dom.stageBanner, 'is-warn', warn);
    toggleClass(dom.stageBanner, 'is-sun', sun);
  } else if (!dom.stageBanner.hidden) {
    dom.stageBanner.hidden = true;
    toggleClass(dom.stageBanner, 'is-sun', false);
  }
  updateCamera();
}

/* ------------------------------------------------------------
   Layout fitting
   ------------------------------------------------------------ */

function fitStage() {
  if (state.scene !== 'game' || !state.room || !dom.gameCanvas) return;
  const rect = dom.playArea.getBoundingClientRect();
  const availW = Math.max(20, Math.min(rect.width - 16, 1280));
  const availH = Math.max(20, rect.height - 20);
  const iw = dom.gameCanvas.width;
  const ih = dom.gameCanvas.height;
  if (!iw || !ih) return;
  const fullRatio = Math.min(availW / iw, availH / ih);
  const fullTile = fullRatio * T;

  // Small / portrait screens: keep the tiles legible by following the body
  // with a clipped camera instead of shrinking a whole 34-tile room to nothing.
  const useCamera = fullTile < 19.5 && state.room.w > 16;
  if (useCamera) {
    const viewW = Math.min(16, state.room.w);
    const ratio = Math.min(availW / (viewW * T), availH / (state.room.h * T));
    const displayW = Math.ceil(iw * ratio);
    const displayH = Math.ceil(ih * ratio);
    const clipW = Math.min(displayW, Math.floor(availW));
    state.camera = { active: true, ratio, displayW, clipW };
    dom.gameScreen.classList.add('camera-mode');
    dom.stageWrap.style.width = `${clipW}px`;
    dom.stageWrap.style.height = `${displayH}px`;
    dom.gameCanvas.style.width = `${displayW}px`;
    dom.gameCanvas.style.height = `${displayH}px`;
    updateCamera();
    return;
  }

  const ratio = fullRatio;
  const stageW = Math.max(100, Math.floor(iw * ratio));
  const stageH = Math.max(50, Math.floor(ih * ratio));
  state.camera = { active: false, ratio, displayW: stageW, clipW: stageW };
  dom.gameScreen.classList.remove('camera-mode');
  dom.gameCanvas.style.width = '';
  dom.gameCanvas.style.height = '';
  dom.gameCanvas.style.transform = '';
  dom.stageWrap.style.width = `${stageW}px`;
  dom.stageWrap.style.height = `${stageH}px`;
}

function updateCamera() {
  if (!state.room || !state.camera || !state.camera.active) return;
  const camera = state.camera;
  const canvas = dom.gameCanvas;
  if (!canvas || camera.displayW <= camera.clipW + 1) {
    if (canvas) canvas.style.transform = 'translateX(0px)';
    return;
  }
  const tilePx = camera.ratio * T;
  const viewW = camera.clipW / tilePx;
  const centerX = state.body ? state.body.x : state.room.w / 2;
  const left = clamp(centerX - viewW / 2, 0, Math.max(0, state.room.w - viewW));
  canvas.style.transform = `translateX(${-Math.round(left * tilePx)}px)`;
}

function requestStageFit() {
  if (fitRequest) return;
  fitRequest = requestAnimationFrame(() => {
    fitRequest = 0;
    fitStage();
  });
}

/* ------------------------------------------------------------
   Event wiring
   ------------------------------------------------------------ */

function isModalOpen() {
  return state.modal !== null;
}

function onKeyDown(event) {
  const code = event.code;
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (state.scene === 'game') {
    if (state.failed) {
      if (!event.repeat && (code === 'KeyR' || (state.modal === 'failed' && code === 'Enter'))) {
        event.preventDefault();
        handleOverlayAction('fail-retry');
      }
      return;
    }
    if (state.modal === 'intro') {
      if (code === 'Enter' || code === 'Space') {
        event.preventDefault();
        if (!event.repeat) handleOverlayAction('intro-start');
      } else if (code === 'Escape') {
        event.preventDefault();
      }
      return;
    }
    if (state.modal === 'pause') {
      if (code === 'Escape' || code === 'KeyP') {
        event.preventDefault();
        if (!event.repeat) handleOverlayAction('resume');
      }
      return;
    }
    if (state.modal === 'help') {
      if (code === 'Escape') {
        event.preventDefault();
        if (!event.repeat) handleOverlayAction('help-back');
      }
      return;
    }
    if (state.modal === 'complete') {
      return;
    }
    if (isModalOpen()) return;

    if (KEY_TO_DIR[code]) {
      event.preventDefault();
      input.keys.add(code);
      return;
    }
    if (code === 'Space' || code === 'KeyJ') {
      event.preventDefault();
      if (!event.repeat) {
        unlockAudio();
        useSkill();
        syncUI();
      }
      return;
    }
    if (code === 'KeyF' || code === 'KeyE') {
      event.preventDefault();
      if (!event.repeat) {
        unlockAudio();
        toggleForm();
        syncUI();
      }
      return;
    }
    if (code === 'KeyR') {
      if (!event.repeat) {
        event.preventDefault();
        restartRoom(true);
      }
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) openPause();
    }
    return;
  }

  if (state.scene === 'select') {
    if (code === 'Escape') {
      event.preventDefault();
      goTitle();
    }
    return;
  }

  if (state.scene === 'title') {
    if (state.modal === 'help' && code === 'Escape') {
      event.preventDefault();
      hideModal();
    }
  }
}

function onKeyUp(event) {
  input.keys.delete(event.code);
}

function setupInput() {
  document.querySelectorAll('.pad').forEach((button) => {
    const dir = button.dataset.dir;
    button.addEventListener('pointerdown', (event) => {
      if (button.disabled) return;
      event.preventDefault();
      unlockAudio();
      try {
        button.setPointerCapture(event.pointerId);
      } catch (_) {
        /* Pointer capture is optional. */
      }
      input.touches.set(event.pointerId, dir);
      syncUI();
    });
    const release = (event) => {
      if (input.touches.get(event.pointerId) === dir) {
        input.touches.delete(event.pointerId);
        syncUI();
      }
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  });

  dom.btnSwitch.addEventListener('click', (event) => {
    unlockAudio();
    toggleForm();
    event.currentTarget.blur();
    syncUI();
  });
  dom.btnSkill.addEventListener('click', (event) => {
    unlockAudio();
    useSkill();
    event.currentTarget.blur();
    syncUI();
  });
  dom.btnRestart.addEventListener('click', () => {
    unlockAudio();
    restartRoom(true);
  });
  dom.btnPause.addEventListener('click', () => {
    unlockAudio();
    openPause();
  });
  dom.btnSound.addEventListener('click', () => {
    toggleMute();
    dom.btnSound.blur();
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    clearInputs();
    if (state.scene === 'game') syncUI();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio);
}

function setupNavigation() {
  dom.btnPlay.addEventListener('click', () => {
    unlockAudio();
    Sound.click();
    startLevel(nextPlayableIndex());
  });
  dom.btnSelect.addEventListener('click', () => {
    unlockAudio();
    Sound.click();
    goSelect();
  });
  dom.btnHelpTitle.addEventListener('click', () => {
    unlockAudio();
    Sound.click();
    openHelp(null);
  });
  dom.btnSelectBack.addEventListener('click', () => {
    Sound.click();
    goTitle();
  });
  dom.levelGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-level]');
    if (!card || card.disabled) return;
    unlockAudio();
    Sound.click();
    startLevel(Number(card.dataset.level));
  });
  dom.actTabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-act]');
    if (!tab) return;
    Sound.unlock();
    Sound.click();
    state.selectAct = Number(tab.dataset.act);
    renderLevelSelect();
  });
  dom.overlay.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    unlockAudio();
    if (button.dataset.action !== 'intro-start') Sound.click();
    handleOverlayAction(button.dataset.action);
  });
}

function setupResize() {
  const onResize = () => {
    resizeBackdrop();
    requestStageFit();
  };
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => {
      if (state.scene === 'game') requestStageFit();
    });
    observer.observe(dom.playArea);
  }
}

/* ------------------------------------------------------------
   Main loop
   ------------------------------------------------------------ */

function frame(now) {
  requestAnimationFrame(frame);
  const last = state.lastFrame || now;
  const dt = Math.min(0.045, Math.max(0, (now - last) / 1000));
  state.lastFrame = now;
  state.clock += dt;

  drawBackdrop(state.clock);

  if (state.scene === 'title') {
    if (state.modal === null) drawHero(state.clock);
    return;
  }

  if (state.scene === 'game' && state.room) {
    if (state.modal === null && !state.completed && !state.resetting && !state.failed) {
      updateGame(dt);
    } else {
      updateVisualsOnly(dt);
    }
    syncUI();
    renderGame();
  }
}

/* ------------------------------------------------------------
   Debug / QA snapshot API (read-mostly; also used by automated tests)
   ------------------------------------------------------------ */

function debugSnapshot() {
  const room = state.room;
  const b = state.body;
  const s = state.soul;
  return {
    scene: state.scene,
    modal: state.modal,
    levelIndex: state.levelIndex,
    roomIndex: state.roomIndex,
    checkpointRoom: state.checkpointRoom,
    roomStackDepth: state.roomStack.length,
    nestedRooms: Object.keys(state.nestedRooms).map(Number),
    warpArmed: state.warpArmed,
    nestArmed: state.nestArmed,
    selectAct: state.selectAct,
    control: state.control,
    completed: state.completed,
    failed: state.failed,
    failBy: state.failBy,
    failures: state.failures,
    resetting: state.resetting,
    portalGuard: PORTAL_GUARD,
    pushHoldDir: state.pushHoldDir,
    nearBlockedExit: state.nearBlockedExit,
    locked: isInputLockedNow(),
    outOfRange: isSoulOutOfRange(),
    body: b ? { x: +b.x.toFixed(3), y: +b.y.toFixed(3), onGround: b.onGround, moving: b.moving } : null,
    soul: s ? { x: +s.x.toFixed(3), y: +s.y.toFixed(3) } : null,
    target: state.target ? { kind: state.target.kind, id: state.target.obj.id } : null,
    stats: {
      time: +state.stats.time.toFixed(2),
      switches: state.stats.switches,
      monsterRides: state.stats.monsterRides || 0
    },
    gates: room ? room.gates.map((g) => ({ id: g.id, open: g.open })) : [],
    lifts: room ? room.lifts.map((l) => ({ id: l.id, y: +l.y.toFixed(3), state: l.state, moving: l.moving })) : [],
    elevators: room ? room.elevators.map((e) => ({
      id: e.id,
      y: +e.y.toFixed(3),
      index: e.index,
      targetIndex: e.targetIndex,
      moving: e.moving,
      stops: e.stops,
      riders: [...(e.monsterRiders || [])],
      lastRiders: [...(e.lastMonsterRiders || [])]
    })) : [],
    monsters: room && room.monsters ? room.monsters.map((m) => ({
      id: m.id,
      label: m.label || '巡逻者',
      x: +m.x.toFixed(3),
      y: +m.y.toFixed(3),
      dir: m.dir,
      speed: m.speed,
      minX: m.minX,
      maxX: m.maxX,
      patrolMin: +m.patrolMin.toFixed(3),
      patrolMax: +m.patrolMax.toFixed(3),
      riding: m.riding,
      guardedPortals: (m.guardedPortals || []).map((g) => ({ pair: g.pair, x: g.x, y: g.y, minX: g.minX, maxX: g.maxX })),
      blockedByBoxes: [...(m.blockedByBoxes || [])]
    })) : [],
    boxes: room && room.boxes ? room.boxes.map((box) => ({
      id: box.id,
      x: +box.x.toFixed(3),
      y: +box.y.toFixed(3),
      w: BOX_W,
      h: BOX_H,
      falling: box.falling,
      gone: box.gone,
      supported: boxSupportedAt(box, box.x, box.y, room),
      pushed: +(box.pushed || 0).toFixed(2)
    })) : [],
    light: room && b ? (() => {
      const info = floorLightInfo(room, Math.round(b.y));
      return { floorY: info.floorY, lit: info.lit, soulBanned: isCurrentFloorLit(), windows: info.windows };
    })() : { floorY: null, lit: false, soulBanned: false, windows: [] },
    bridges: room ? room.bridges.map((br) => ({ id: br.id, pressed: br.pressed, latch: br.latch, extended: br.extended })) : [],
    levers: room ? room.levers.map((l) => ({ id: l.id, state: l.state })) : [],
    soulSwitches: room ? room.soulSwitches.map((sw) => ({ id: sw.id, state: sw.state, dead: isSoulSwitchDead(sw), orderGroup: sw.orderGroup || null, order: sw.order || null })) : [],
    groups: room ? JSON.parse(JSON.stringify(room.groups)) : {},
    orderGroups: room ? JSON.parse(JSON.stringify(room.orderGroups)) : {},
    warps: room ? room.warps.map((w) => ({ pair: w.pair, x: w.x, y: w.y })) : [],
    nestEntrances: room ? room.nestEntrances.map((n) => ({ x: n.x, y: n.y, to: n.to })) : [],
    nestExits: room ? room.nestExits.map((n) => ({ x: n.x, y: n.y })) : [],
    coins: room ? room.coins.map((c) => ({ uid: c.uid, x: c.x, y: c.y, collected: !!c.collected })) : [],
    coinsCollected: coinsCollectedCount(),
    coinGoal: coinGoalForLevel(),
    exits: room ? JSON.parse(JSON.stringify(room.exits)) : [],
    portals: room ? JSON.parse(JSON.stringify(room.portals)) : [],
    progress: JSON.parse(JSON.stringify(progress))
  };
}

function setupDebugApi() {
  window.__soulbound = {
    version: 'qa3',
    snapshot: debugSnapshot,
    startLevel: (index, options = {}) => startLevel(index, options),
    skipIntro: () => { if (state.modal === 'intro') handleOverlayAction('intro-start'); },
    toggleForm,
    useSkill,
    restartRoom,
    restartLevel,
    goSelect,
    goTitle,
    openPause,
    setBodyPosition(x, y) {
      if (!state.body) return false;
      state.body.x = x;
      state.body.y = y;
      state.body.vy = 0;
      state.body.onGround = true;
      refreshBridges();
      syncUI();
      return true;
    },
    setSoulPosition(x, y) {
      if (state.control !== 'soul' || !state.soul) return false;
      state.soul.x = x;
      state.soul.y = y;
      syncUI();
      return true;
    },
    setMonsterPosition(id, x, y) {
      const monster = state.room ? findIn(state.room.monsters, id) : null;
      if (!monster) return false;
      monster.riding = null;
      monster.x = x;
      if (Number.isFinite(y)) monster.y = y;
      refreshMonsterBounds(monster, state.room);
      syncUI();
      return true;
    },
    setMonsterDirection(id, dir) {
      const monster = state.room ? findIn(state.room.monsters, id) : null;
      if (!monster) return false;
      monster.dir = dir < 0 ? -1 : 1;
      syncUI();
      return true;
    },
    setBoxPosition(id, x, y) {
      const box = state.room ? findIn(state.room.boxes, id) : null;
      if (!box) return false;
      box.x = x;
      if (Number.isFinite(y)) box.y = y;
      box.vy = 0;
      box.falling = !boxSupportedAt(box, box.x, box.y, state.room);
      refreshAllMonsterBounds(state.room);
      syncUI();
      return true;
    },
    ui: {
      setMuted(value) {
        progress.muted = !!value;
        setAudioMuted(progress.muted);
        saveProgress();
        updateSoundUI();
        return progress.muted;
      },
      unlockAll() {
        progress.unlocked = LEVELS.length - 1;
        saveProgress();
        updateTitleUI();
        renderLevelSelect();
      },
      resetProgress() {
        progress = { unlocked: 0, completed: Array(LEVELS.length).fill(false), muted: progress.muted };
        saveProgress();
        updateTitleUI();
        renderLevelSelect();
      }
    }
  };
}


/* ------------------------------------------------------------
   Engine → app event bridge
   The engine knows nothing about toasts, sound, layout or modals;
   this is the single place where its events become UI behaviour.
   ------------------------------------------------------------ */

function setupEngineEvents() {
  engine.on('notice', (text) => showToast(text));
  engine.on('sfx', ({ name, args }) => {
    const play = Sound[name];
    if (typeof play === 'function') play.apply(Sound, args);
  });
  engine.on('layout', ({ immediate } = {}) => {
    resizeGameCanvas();
    if (immediate) fitStage();
    else requestAnimationFrame(fitStage);
  });
  engine.on('level-complete', ({ index }) => markLevelCompleted(index));
  engine.on('complete-modal', () => showCompleteModal());
  engine.on('fail-modal', () => showFailModal());
}

/* ------------------------------------------------------------
   Boot
   ------------------------------------------------------------ */

function boot() {
  cacheDom();
  setupEngineEvents();
  progress = loadProgress();
  setAudioMuted(progress.muted);
  initArt();
  resizeBackdrop();
  setupInput();
  setupNavigation();
  setupResize();
  updateSoundUI();
  updateTitleUI();
  showScreen('title');
  state.scene = 'title';
  syncEngineGate();
  state.lastFrame = performance.now();
  setupDebugApi();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
})(window.Soulbound = window.Soulbound || {});
