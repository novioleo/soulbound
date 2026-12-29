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

function updateTitleUI() {
  if (!dom.btnPlayText) return;
  const count = completedCount();
  const next = nextPlayableIndex();
  if (count === 0) {
    setText(dom.btnPlayText, '开始旅程');
    setText(dom.titleProgress, `两幕 · 回环 · ${LEVELS.length} 个房间`);
  } else if (count === LEVELS.length) {
    setText(dom.btnPlayText, '重温回廊');
    setText(dom.titleProgress, '两幕 · 回环 · 全部房间已完成');
  } else {
    setText(dom.btnPlayText, `继续旅程 · 房间 ${pad2(next + 1)}`);
    setText(dom.titleProgress, `两幕 · 回环 · 已完成 ${count} / ${LEVELS.length}`);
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
      <span class="act-tab-main"><span class="act-tab-label">${act.label}</span><span class="act-tab-name">${act.name}</span></span>
      <span class="act-tab-meta">${actDone} / ${indexes.length}${actOpen ? '' : ' · 未解锁'}</span>
    </button>`;
  }).join('');
  const activeAct = getAct(state.selectAct);
  const indexes = indexesOfAct(activeAct.id);
  const actOpen = indexes.some((index) => index <= progress.unlocked);
  dom.actSummary.innerHTML = `<strong>${activeAct.label} · ${activeAct.name}</strong><span>${escapeHtml(activeAct.blurb)}</span>${actOpen ? '' : '<em>完成上一幕的全部房间后，这一幕才会开启。</em>'}`;
  dom.levelGrid.innerHTML = indexes.map((index) => {
    const level = LEVELS[index];
    const unlocked = index <= progress.unlocked;
    const done = progress.completed[index];
    const nextClass = unlocked && !done && index === next ? ' is-next' : '';
    const classes = `level-card${done ? ' is-done' : ''}${nextClass}`;
    const status = done ? '已完成' : unlocked ? '可以进入' : '尚未解锁';
    return `<button class="${classes}" type="button" data-level="${index}" data-number="${level.id}"${unlocked ? '' : ' disabled'}>
      <span class="level-kicker">ROOM ${level.id} · ${done ? 'CLEARED' : unlocked ? 'OPEN' : 'LOCKED'}</span>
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
  state.room = null;
  state.roomStack = [];
  state.warpArmed = true;
  state.nestArmed = true;
  state.completed = false;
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
  state.room = null;
  state.roomStack = [];
  state.warpArmed = true;
  state.nestArmed = true;
  state.selectAct = actOf(LEVELS[nextPlayableIndex()]);
  state.completed = false;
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
  state.levelIndex = targetIndex;
  state.collectedCoins = new Set();
  state.nearBlockedExit = false;
  state.roomStack = [];
  state.warpArmed = true;
  state.nestArmed = true;
  state.checkpointRoom = 0;
  state.completed = false;
  state.resetting = false;
  state.modal = null;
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
  audioMuted = progress.muted;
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

function modalControlRow() {
  return `<div class="control-row" aria-label="键盘操作提示">
    <span><kbd>←</kbd><kbd>→</kbd> 行走</span>
    <span><kbd>↑</kbd><kbd>↓</kbd> 灵魂飞行</span>
    <span><kbd>空格</kbd> 技能</span>
    <span><kbd>F</kbd> 转形</span>
    <span><kbd>R</kbd> 重试</span>
  </div>`;
}

function formsHtml() {
  return `<div class="form-grid">
    <article class="form-card human">
      <canvas class="portrait" data-portrait="human" width="140" height="140" aria-label="人形像素画像"></canvas>
      <div>
        <h3><span class="form-name">人形</span><span class="form-tag">实体 · 有重量</span></h3>
        <p><span class="stat-label">被动</span>有重量和碰撞体积，能压住重量机关。</p>
        <p><span class="stat-label">主动</span>打开 / 关闭实体开关。</p>
      </div>
    </article>
    <article class="form-card soul">
      <canvas class="portrait" data-portrait="soul" width="140" height="140" aria-label="灵魂像素画像"></canvas>
      <div>
        <h3><span class="form-name">灵魂</span><span class="form-tag">虚体 · 可穿墙</span></h3>
        <p><span class="stat-label">被动</span>以肉体为圆心，在 ${RANGE} 格内上下左右穿行，无视地形。</p>
        <p><span class="stat-label">主动</span>触碰只有灵魂能见的魂印，打开 / 关闭灵魂开关。</p>
      </div>
    </article>
  </div>`;
}

function drawPortraits() {
  if (!sprites) return;
  dom.overlay.querySelectorAll('canvas[data-portrait]').forEach((canvas) => {
    const kind = canvas.dataset.portrait;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.62);
    if (kind === 'human') {
      grad.addColorStop(0, 'rgba(255, 180, 94, .26)');
      grad.addColorStop(1, 'rgba(255, 180, 94, 0)');
    } else {
      grad.addColorStop(0, 'rgba(99, 241, 228, .25)');
      grad.addColorStop(1, 'rgba(99, 241, 228, 0)');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255, 255, 255, .035)';
    for (let y = 10; y < h; y += 14) g.fillRect(0, y, w, 1);
    const sprite = kind === 'human' ? sprites.human.idle : sprites.soul[0];
    const scale = kind === 'human' ? 4 : 5;
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    g.drawImage(sprite, Math.round((w - dw) / 2), Math.round((h - dh) / 2 + 2), dw, dh);
  });
}

function showIntroModal() {
  const level = LEVELS[state.levelIndex];
  const act = getAct(actOf(level));
  const ideas = level.ideas.map((idea) => `<span class="pill">${escapeHtml(idea)}</span>`).join('');
  const html = `<div class="modal modal-intro" role="dialog" aria-modal="true" aria-labelledby="introTitle">
    <div class="modal-head">
      <span class="modal-label">${act.label} · ${act.name} · 房间 ${level.id}</span>
      <span class="modal-count">${state.levelIndex + 1} / ${LEVELS.length} · ${escapeHtml(state.room.label)}</span>
    </div>
    <h2 id="introTitle">${escapeHtml(level.name)}</h2>
    <p class="lead">${escapeHtml(level.blurb)}</p>
    <div class="pill-row">${ideas}</div>
    <div class="goal-strip">
      <span class="coin-ico" aria-hidden="true"></span>
      <span>本关需要 <b>${level.coinGoal} 枚金币</b>，并让 <b>人形</b> 走到出口。金币可由人形或灵魂拾取。</span>
    </div>
    ${formsHtml()}
    <div class="intro-tip"><b>提示</b><span>${escapeHtml(level.tip)}</span></div>
    ${modalControlRow()}
    <div class="modal-actions">
      <button class="btn btn-primary" type="button" data-action="intro-start" data-autofocus>进入关卡 <span aria-hidden="true">→</span></button>
      <span class="modal-note">Enter 开始 · 触屏可用下方按钮</span>
    </div>
  </div>`;
  showModal('intro', html);
  drawPortraits();
}

function legendHelpHtml() {
  return `<div class="modal modal-help" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
    <div class="modal-head">
      <span class="modal-label">操作指南</span>
      <span class="modal-count">回廊守则</span>
    </div>
    <h2 id="helpTitle">一半留在原地，<br>一半穿过墙去。</h2>
    <p class="lead">出口只接受合二为一的肉体。灵魂可以离开去办事，但最后要回到身体里。</p>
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
        <p>走进嵌套门会进入内厅。内厅里的归门魂印可以直接打开外层闸门；回到外层时，外层的开关与机关状态都会保留。顺序符阵必须按魂印上方金点的数量从少到多依次触发，碰错一次，全部序印都会熄灭并从头开始。</p>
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
  return `<div class="modal modal-pause" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
    <div class="modal-head">
      <span class="modal-label">暂停</span>
      <span class="modal-count">${escapeHtml(level.name)} · 金币 ${coinsCollectedCount()} / ${coinGoalForLevel()}</span>
    </div>
    <h2 id="pauseTitle">喘口气。</h2>
    <p class="lead">${escapeHtml(level.tip)}</p>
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
      ? '两幕回廊全部点亮。电梯、镜门与内厅都已归于安静——谢谢游玩。'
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
  if (state.frozenLeft > 0 || isMachineMoving()) return '机关运行中 · 所有操作被锁定';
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
      const verb = obj.orderGroup ? '点亮' : obj.elevator ? '上移电梯' : obj.mode === 'oneshot' ? '触发' : '切换';
      return `${label}已触及 · 按技能${verb}`;
    }
    return `${label}就在身旁 · 按技能`;
  }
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
  if (state.modal === null && !state.completed && !state.resetting) {
    if (state.frozenLeft > 0 || isMachineMoving()) {
      banner = '机关运行中 · 全部操作被锁定';
    } else if (form === 'soul' && out) {
      banner = '距离过远 · 只能转形回到肉体';
      warn = true;
    }
  }
  if (banner) {
    if (dom.stageBanner.hidden) dom.stageBanner.hidden = false;
    setText(dom.stageBanner, banner);
    toggleClass(dom.stageBanner, 'is-warn', warn);
  } else if (!dom.stageBanner.hidden) {
    dom.stageBanner.hidden = true;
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
    if (state.modal === null && !state.completed && !state.resetting) {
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
    warpArmed: state.warpArmed,
    nestArmed: state.nestArmed,
    selectAct: state.selectAct,
    control: state.control,
    completed: state.completed,
    resetting: state.resetting,
    nearBlockedExit: state.nearBlockedExit,
    locked: isInputLockedNow(),
    outOfRange: isSoulOutOfRange(),
    body: b ? { x: +b.x.toFixed(3), y: +b.y.toFixed(3), onGround: b.onGround, moving: b.moving } : null,
    soul: s ? { x: +s.x.toFixed(3), y: +s.y.toFixed(3) } : null,
    target: state.target ? { kind: state.target.kind, id: state.target.obj.id } : null,
    stats: { time: +state.stats.time.toFixed(2), switches: state.stats.switches },
    gates: room ? room.gates.map((g) => ({ id: g.id, open: g.open })) : [],
    lifts: room ? room.lifts.map((l) => ({ id: l.id, y: +l.y.toFixed(3), state: l.state, moving: l.moving })) : [],
    elevators: room ? room.elevators.map((e) => ({ id: e.id, y: +e.y.toFixed(3), index: e.index, targetIndex: e.targetIndex, moving: e.moving, stops: e.stops })) : [],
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
    version: 'qa1',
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
    ui: {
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
   Boot
   ------------------------------------------------------------ */

function boot() {
  cacheDom();
  progress = loadProgress();
  audioMuted = progress.muted;
  initArt();
  resizeBackdrop();
  setupInput();
  setupNavigation();
  setupResize();
  updateSoundUI();
  updateTitleUI();
  showScreen('title');
  state.scene = 'title';
  state.lastFrame = performance.now();
  setupDebugApi();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
