/* ============================================================
   CORE RULES & SIMULATION
   ============================================================ */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const pad2 = (n) => String(n).padStart(2, '0');
const formatTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
};
const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));
const hash2 = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ------------------------------------------------------------
   Tiny synthesised audio. No external files.
   ------------------------------------------------------------ */

let audioMuted = false;
let audioCtx = null;
let audioMaster = null;

function unlockAudio() {
  if (audioMuted) return;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      audioMaster = audioCtx.createGain();
      audioMaster.gain.value = 0.6;
      audioMaster.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch (_) {
    /* Audio is nice-to-have; silence is acceptable. */
  }
}

function audioTone(freq, options = {}) {
  const {
    to = freq, dur = 0.1, type = 'triangle', vol = 0.03, delay = 0
  } = options;
  if (audioMuted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(audioMaster);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  } catch (_) {
    /* Ignore audio failures. */
  }
}

const Sound = {
  unlock: unlockAudio,
  click() {
    audioTone(330, { to: 392, dur: 0.055, type: 'triangle', vol: 0.024 });
  },
  start() {
    audioTone(392, { to: 523, dur: 0.14, type: 'triangle', vol: 0.032 });
  },
  switchOut() {
    audioTone(300, { to: 680, dur: 0.17, type: 'triangle', vol: 0.042 });
    audioTone(900, { to: 1260, dur: 0.14, type: 'sine', vol: 0.018, delay: 0.06 });
  },
  switchIn() {
    audioTone(720, { to: 330, dur: 0.19, type: 'triangle', vol: 0.04 });
    audioTone(1120, { to: 640, dur: 0.11, type: 'sine', vol: 0.014, delay: 0.02 });
  },
  lever(on) {
    audioTone(on ? 210 : 170, { to: on ? 330 : 140, dur: 0.14, type: 'square', vol: 0.026 });
    audioTone(86, { dur: 0.05, type: 'sine', vol: 0.045 });
  },
  rune(on) {
    audioTone(on ? 520 : 420, { to: on ? 980 : 640, dur: 0.19, type: 'triangle', vol: 0.042 });
    audioTone(1320, { to: 1760, dur: 0.14, type: 'sine', vol: 0.016, delay: 0.075 });
  },
  gate() {
    audioTone(170, { to: 280, dur: 0.2, type: 'square', vol: 0.022 });
  },
  lift(duration, up) {
    const base = up ? 180 : 240;
    [0, 0.25, 0.5, 0.76].forEach((at, index) => {
      audioTone(
        base * (up ? 1 + index * 0.11 : 1 - index * 0.08),
        { dur: Math.min(0.32, duration * 0.28), type: 'triangle', vol: 0.02, delay: at * duration }
      );
    });
  },
  liftStop() {
    audioTone(130, { to: 82, dur: 0.14, type: 'square', vol: 0.036 });
  },
  portal() {
    audioTone(500, { to: 900, dur: 0.18, type: 'sine', vol: 0.032 });
    audioTone(760, { to: 1180, dur: 0.2, type: 'triangle', vol: 0.022, delay: 0.06 });
  },
  fall() {
    audioTone(420, { to: 80, dur: 0.34, type: 'sawtooth', vol: 0.03 });
  },
  fail() {
    audioTone(196, { to: 72, dur: 0.42, type: 'sawtooth', vol: 0.038 });
    audioTone(148, { to: 58, dur: 0.52, type: 'square', vol: 0.022, delay: 0.08 });
    audioTone(392, { to: 110, dur: 0.24, type: 'triangle', vol: 0.024, delay: 0.03 });
  },
  deny() {
    audioTone(150, { to: 120, dur: 0.09, type: 'square', vol: 0.022 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      audioTone(f, { dur: 0.26, type: 'triangle', vol: 0.032, delay: i * 0.1 });
    });
  },
  coin() {
    audioTone(880, { dur: 0.07, type: 'triangle', vol: 0.03 });
    audioTone(1320, { dur: 0.11, type: 'triangle', vol: 0.022, delay: 0.055 });
  }
};

/* ------------------------------------------------------------
   Input state (shared by keyboard + touch controls)
   ------------------------------------------------------------ */

const KEY_TO_DIR = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down'
};
const input = {
  keys: new Set(),
  touches: new Map() // pointerId -> direction
};
const DIRECTIONS = ['left', 'right', 'up', 'down'];

function isDirDown(dir) {
  for (const code of input.keys) {
    if (KEY_TO_DIR[code] === dir) return true;
  }
  for (const value of input.touches.values()) {
    if (value === dir) return true;
  }
  return false;
}

function clearInputs() {
  input.keys.clear();
  input.touches.clear();
}

function releaseMovementInputs() {
  for (const code of [...input.keys]) {
    if (KEY_TO_DIR[code]) input.keys.delete(code);
  }
  input.touches.clear();
}

/* ------------------------------------------------------------
   Global state
   ------------------------------------------------------------ */

const state = {
  scene: 'title',
  modal: null,
  levelIndex: 0,
  roomIndex: 0,
  checkpointRoom: 0,
  room: null,
  control: 'body',
  body: null,
  soul: null,
  frozenLeft: 0,
  completed: false,
  failed: false,
  failBy: null,
  failures: 0,
  failPulse: 0,
  pushHoldDir: null,
  resetting: false,
  stats: { time: 0, switches: 0, monsterRides: 0 },
  target: null,
  particles: [],
  dust: [],
  trailTimer: 0,
  collectedCoins: new Set(),
  nearBlockedExit: false,
  roomStack: [],
  nestedRooms: {},
  warpArmed: true,
  nestArmed: true,
  selectAct: 1,
  camera: { active: false, ratio: 1, displayW: 0, clipW: 0 },
  clock: 0,
  runId: 0,
  lastFrame: 0,
  helpReturn: null
};

/* ------------------------------------------------------------
   Room construction / helpers
   ------------------------------------------------------------ */

function buildRoom(def) {
  const room = JSON.parse(JSON.stringify(def));
  const rawRows = room.map;
  const width = rawRows[0].length;
  rawRows.forEach((row, index) => {
    if (row.length !== width) {
      throw new Error(`地图行宽不一致：第 ${index + 1} 行，期望 ${width}，实际 ${row.length}`);
    }
  });
  const terrain = rawRows.map((row) => row.split('').map((ch) => (ch === '#' ? '#' : '.')).join('').split(''));
  // A pressure plate is also the floor that holds it up.
  for (const plate of room.plates || []) terrain[plate.y][plate.x] = '#';
  room.rows = terrain.map((row) => row.join(''));
  room.w = width;
  room.h = rawRows.length;

  room.gates = room.gates || [];
  room.lifts = room.lifts || [];
  room.levers = room.levers || [];
  room.soulSwitches = room.soulSwitches || [];
  room.plates = room.plates || [];
  room.bridges = room.bridges || [];
  room.coins = room.coins || [];
  room.exits = room.exits || [];
  room.portals = room.portals || [];
  room.groups = room.groups || {};
  room.elevators = room.elevators || [];
  room.warps = room.warps || [];
  room.nestEntrances = room.nestEntrances || [];
  room.nestExits = room.nestExits || [];
  room.orderGroups = room.orderGroups || {};
  room.monsters = room.monsters || [];
  room.boxes = room.boxes || [];
  room.windows = room.windows || [];

  for (const gate of room.gates) gate.anim = gate.open ? 1 : 0;
  for (const lift of room.lifts) {
    lift.y = lift.state ? lift.upY : lift.downY;
    lift.fromY = lift.y;
    lift.toY = lift.y;
    lift.moving = false;
    lift.elapsed = 0;
    lift.duration = 0;
    lift.rider = false;
    lift.sparkAcc = 0;
  }
  for (const bridge of room.bridges) {
    bridge.latch = false;
    bridge.extended = false;
    bridge.vis = 0;
    bridge.pressed = false;
  }
  for (const elevator of room.elevators) {
    if (!Array.isArray(elevator.stops) || elevator.stops.length < 2) {
      throw new Error('电梯需要至少两个停靠层');
    }
    elevator.index = clamp(Number(elevator.index) || 0, 0, elevator.stops.length - 1);
    elevator.y = elevator.stops[elevator.index];
    elevator.fromY = elevator.y;
    elevator.toY = elevator.y;
    elevator.moving = false;
    elevator.elapsed = 0;
    elevator.duration = 0;
    elevator.targetIndex = elevator.index;
    elevator.rider = false;
    elevator.monsterRiders = [];
    elevator.lastMonsterRiders = [];
    elevator.sparkAcc = 0;
  }
  for (const group of Object.values(room.orderGroups)) {
    group.progress = 0;
    group.done = false;
  }
  for (const monster of room.monsters) {
    monster.x = Number.isFinite(monster.x) ? monster.x : room.start.x + 2.5;
    monster.y = Number.isFinite(monster.y) ? monster.y : room.start.y + 1;
    monster.dir = monster.dir < 0 ? -1 : 1;
    monster.speed = Math.max(0.2, Number(monster.speed) || 1.7);
    monster.riding = null;
    monster.moving = true;
    monster.turnPulse = 0;
    monster.patrolMin = monster.x;
    monster.patrolMax = monster.x;
    monster.guardedPortals = [];
    monster.blockedByBoxes = [];
  }
  for (const box of room.boxes) {
    box.x = Number.isFinite(box.x) ? box.x : room.start.x + 4.5;
    box.y = Number.isFinite(box.y) ? box.y : room.start.y + 1;
    box.vy = 0;
    box.falling = !boxSupportedAt(box, box.x, box.y, room);
    box.gone = false;
    box.pushed = 0;
  }
  refreshAllMonsterBounds(room);
  return room;
}

function findIn(list, id) {
  if (!list) return null;
  for (const item of list) if (item.id === id) return item;
  return null;
}

function getGate(id) { return findIn(state.room.gates, id); }
function getLift(id) { return findIn(state.room.lifts, id); }
function getLever(id) { return findIn(state.room.levers, id); }
function getSoulSwitch(id) { return findIn(state.room.soulSwitches, id); }
function getBridge(id) { return findIn(state.room.bridges, id); }
function getPlate(id) { return findIn(state.room.plates, id); }
function getElevator(id) { return findIn(state.room.elevators, id); }

/* ------------------------------------------------------------
   Patrol monsters: timing, boundaries, elevators and portal rules
   ------------------------------------------------------------ */

function monsterStandableAt(tx, y, room) {
  if (tx < 1 || tx >= room.w - 1) return false;
  const floorY = Math.round(y);
  const floorRow = room.rows[floorY];
  const wallRow = room.rows[floorY - 1];
  if (!floorRow || !wallRow || wallRow[tx] === '#') return false;
  let supported = floorRow[tx] === '#';
  if (!supported) {
    for (const elevator of room.elevators) {
      if (Math.abs(elevator.y - y) < 0.12 && tx >= elevator.x && tx < elevator.x + elevator.w) {
        supported = true;
        break;
      }
    }
  }
  if (!supported) {
    for (const lift of room.lifts) {
      if (Math.abs(lift.y - y) < 0.12 && tx >= lift.x && tx < lift.x + lift.w) {
        supported = true;
        break;
      }
    }
  }
  if (!supported) {
    for (const box of room.boxes || []) {
      if (box.gone || box.falling) continue;
      if (Math.abs(box.y - BOX_H - y) > 0.12) continue;
      if (tx + 0.5 > box.x - BOX_W / 2 && tx + 0.5 < box.x + BOX_W / 2) {
        supported = true;
        break;
      }
    }
  }
  return supported;
}

function monsterWalkSpan(monster, room, y) {
  const floorY = Math.round(y);
  let startTile = clamp(Math.floor(monster.x), 1, room.w - 2);
  if (!monsterStandableAt(startTile, y, room)) {
    let nearest = null;
    let nearestDist = Infinity;
    for (let d = 1; d <= 4; d += 1) {
      for (const tx of [startTile - d, startTile + d]) {
        if (tx < 1 || tx >= room.w - 1 || !monsterStandableAt(tx, y, room)) continue;
        const dist = Math.abs(tx + 0.5 - monster.x);
        if (dist < nearestDist) {
          nearest = tx;
          nearestDist = dist;
        }
      }
      if (nearest !== null) break;
    }
    if (nearest === null) return { minX: monster.x, maxX: monster.x };
    startTile = nearest;
  }
  let left = startTile;
  let right = startTile;
  while (monsterStandableAt(left - 1, floorY, room)) left -= 1;
  while (monsterStandableAt(right + 1, floorY, room)) right += 1;
  return {
    minX: left + MONSTER_W / 2,
    maxX: right + 1 - MONSTER_W / 2
  };
}

// The effective patrol interval is the authored boundary, narrowed to the
// floor the monster is standing on and carved by a PORTAL_GUARD radius around
// every warp on that floor. If a warp lies in the patrol line, the monster
// turns back before the warp instead of walking into the portal or camping
// its arrival pad. The split keeps whichever side the monster is already on.
function patrolBoundsFor(monster, room, y) {
  const span = monsterWalkSpan(monster, room, y);
  const authored = Array.isArray(monster.bounds)
    ? monster.bounds.find((item) => Math.abs(Number(item.y) - y) < 0.05)
    : null;
  let lo = authored && Number.isFinite(authored.minX) ? authored.minX : Number(monster.minX);
  let hi = authored && Number.isFinite(authored.maxX) ? authored.maxX : Number(monster.maxX);
  if (!Number.isFinite(lo)) lo = span.minX;
  if (!Number.isFinite(hi)) hi = span.maxX;
  lo = Math.max(lo, span.minX);
  hi = Math.min(hi, span.maxX);
  if (hi < lo) {
    const held = clamp(monster.x, span.minX, span.maxX);
    lo = held;
    hi = held;
  }

  let intervals = [[lo, hi]];
  const guardedPortals = [];
  for (const warp of room.warps) {
    if (Math.abs(warp.y + 1 - y) > 0.05) continue;
    const px = warp.x + 0.5;
    const exMin = px - PORTAL_GUARD;
    const exMax = px + PORTAL_GUARD;
    let touched = false;
    const next = [];
    for (const [a, b] of intervals) {
      if (exMax <= a + 0.001 || exMin >= b - 0.001) {
        next.push([a, b]);
        continue;
      }
      touched = true;
      if (exMin > a + 0.001) next.push([a, Math.min(b, exMin)]);
      if (exMax < b - 0.001) next.push([Math.max(a, exMax), b]);
    }
    if (touched) {
      guardedPortals.push({ pair: warp.pair, x: warp.x, y: warp.y, minX: exMin, maxX: exMax });
    }
    intervals = next;
  }

  // A crate resting on this floor is a wall for patrols too: the warden turns
  // before touching it, exactly as it does at its authored boundary.
  const blockedByBoxes = [];
  for (const box of room.boxes || []) {
    if (box.gone || box.falling || Math.abs(box.y - y) > 0.08) continue;
    const exMin = box.x - BOX_W / 2 - MONSTER_W / 2 - 0.06;
    const exMax = box.x + BOX_W / 2 + MONSTER_W / 2 + 0.06;
    let touched = false;
    const next = [];
    for (const [a, b] of intervals) {
      if (exMax <= a + 0.001 || exMin >= b - 0.001) {
        next.push([a, b]);
        continue;
      }
      touched = true;
      if (exMin > a + 0.001) next.push([a, Math.min(b, exMin)]);
      if (exMax < b - 0.001) next.push([Math.max(a, exMax), b]);
    }
    if (touched) blockedByBoxes.push(box.id);
    intervals = next;
  }

  let chosen = null;
  if (intervals.length) {
    chosen = intervals.find(([a, b]) => monster.x >= a - 0.02 && monster.x <= b + 0.02) || null;
    if (!chosen) {
      let bestDistance = Infinity;
      for (const [a, b] of intervals) {
        const d = monster.x < a ? a - monster.x : monster.x > b ? monster.x - b : 0;
        if (d < bestDistance) {
          chosen = [a, b];
          bestDistance = d;
        }
      }
    }
  }
  return {
    minX: chosen ? chosen[0] : monster.x,
    maxX: chosen ? chosen[1] : monster.x,
    guardedPortals,
    blockedByBoxes
  };
}

function refreshMonsterBounds(monster, room) {
  const bounds = patrolBoundsFor(monster, room, monster.y);
  monster.patrolMin = bounds.minX;
  monster.patrolMax = bounds.maxX;
  monster.guardedPortals = bounds.guardedPortals;
  monster.blockedByBoxes = bounds.blockedByBoxes || [];
  if (monster.x < bounds.minX) monster.x = Math.min(bounds.minX, bounds.maxX);
  else if (monster.x > bounds.maxX) monster.x = Math.max(bounds.minX, bounds.maxX);
}

function refreshAllMonsterBounds(room) {
  if (!room) return;
  for (const monster of room.monsters) refreshMonsterBounds(monster, room);
}

function monsterRectAt(monster) {
  return {
    x0: monster.x - MONSTER_W / 2,
    x1: monster.x + MONSTER_W / 2,
    y0: monster.y - MONSTER_H,
    y1: monster.y
  };
}

function monsterOnElevatorAt(monster, elevator) {
  if (!monster || !elevator) return false;
  const overlapsX = monster.x + MONSTER_W / 2 > elevator.x + 0.2
    && monster.x - MONSTER_W / 2 < elevator.x + elevator.w - 0.2;
  return overlapsX && Math.abs(monster.y - elevator.y) < 0.16;
}

function nearestMonsterDistance() {
  if (!state.room || !state.body || !state.room.monsters.length) return Infinity;
  const center = bodyCenter();
  let nearest = Infinity;
  for (const monster of state.room.monsters) {
    const nearestX = clamp(center.x, monster.x - MONSTER_W / 2, monster.x + MONSTER_W / 2);
    const nearestY = clamp(center.y, monster.y - MONSTER_H, monster.y);
    const dist = distance(center.x, center.y, nearestX, nearestY);
    if (dist < nearest) nearest = dist;
  }
  return nearest;
}

/* ------------------------------------------------------------
   Crates, pits and square windows
   Boxes are 1 tile wide and exactly 2 tiles tall. A square window sits two
   tiles above its floor; a crate standing on that floor covers its square and
   blocks the sunlight for the whole layer.
   ------------------------------------------------------------ */

function boxRectAt(box, x = box.x, y = box.y) {
  return {
    x0: x - BOX_W / 2,
    x1: x + BOX_W / 2,
    y0: y - BOX_H,
    y1: y
  };
}

function boxSupportedAt(box, x, y, room) {
  const tx = Math.floor(x);
  if (tx < 0 || tx >= room.w) return false;
  const ty = Math.round(y);
  if (room.rows[ty] && room.rows[ty][tx] === '#') return true;
  for (const other of room.boxes) {
    if (other === box || other.gone) continue;
    if (Math.abs(other.y - BOX_H - y) > 0.12) continue;
    if (Math.abs(other.x - x) < BOX_W - 0.08) return true;
  }
  for (const elevator of room.elevators) {
    if (Math.abs(elevator.y - y) < 0.12 && x >= elevator.x && x < elevator.x + elevator.w) return true;
  }
  for (const lift of room.lifts) {
    if (Math.abs(lift.y - y) < 0.12 && x >= lift.x && x < lift.x + lift.w) return true;
  }
  const bridge = room.bridges.find((item) => item.extended && x >= item.x && x < item.x + item.w && Math.abs(item.y - y) < 0.12);
  return !!bridge;
}

function windowFloorOf(window) {
  return window.y + 2;
}

function windowBlocker(window, room) {
  const floorY = windowFloorOf(window);
  for (const box of room.boxes) {
    if (!box || box.gone) continue;
    if (Math.abs(box.y - floorY) > 0.2) continue;
    const overlap = Math.min(box.x + BOX_W / 2, window.x + 1) - Math.max(box.x - BOX_W / 2, window.x);
    if (overlap >= WINDOW_BLOCK_COVERAGE) return box;
  }
  return null;
}

function floorLightInfo(room, floorY) {
  const windows = room.windows
    .filter((window) => Math.abs(windowFloorOf(window) - floorY) < 0.2)
    .map((window) => {
      const blocker = windowBlocker(window, room);
      return {
        id: window.id,
        x: window.x,
        y: window.y,
        floorY: windowFloorOf(window),
        blocked: !!blocker,
        blockerId: blocker ? blocker.id : null
      };
    });
  return {
    floorY,
    lit: windows.some((window) => !window.blocked),
    windows
  };
}

function isCurrentFloorLit() {
  if (!state.room || !state.room.windows || !state.room.windows.length || !state.body) return false;
  return floorLightInfo(state.room, Math.round(state.body.y)).lit;
}

function boxHorizontalBlockedAt(box, x, y, room) {
  const rect = boxRectAt(box, x, y);
  const x0 = Math.floor(rect.x0 + 1e-5);
  const x1 = Math.floor(rect.x1 - 1e-5);
  const y0 = Math.floor(rect.y0 + 1e-5);
  const y1 = Math.floor(rect.y1 - 1e-5);
  for (let ty = y0; ty <= y1; ty += 1) {
    if (ty < 0 || ty >= room.h) continue;
    for (let tx = x0; tx <= x1; tx += 1) {
      if (tx >= 0 && tx < room.w && room.rows[ty][tx] === '#') return true;
    }
  }
  for (const gate of room.gates) {
    if (gate.open) continue;
    const hit = { x0: gate.x + 0.06, y0: gate.y + 0.02, x1: gate.x + 0.94, y1: gate.y + 1 };
    if (rectsOverlap(rect, hit)) return true;
  }
  for (const other of room.boxes) {
    if (other === box || other.gone) continue;
    if (rectsOverlap(rect, boxRectAt(other))) return true;
  }
  return false;
}

function boxLandingSolidsAt(box, x, y, room) {
  const rect = boxRectAt(box, x, y);
  const hits = [];
  const x0 = Math.floor(rect.x0 + 1e-5);
  const x1 = Math.floor(rect.x1 - 1e-5);
  const y0 = Math.floor(rect.y0 + 1e-5);
  const y1 = Math.floor(rect.y1 - 1e-5);
  for (let ty = y0; ty <= y1; ty += 1) {
    if (ty < 0 || ty >= room.h) continue;
    for (let tx = x0; tx <= x1; tx += 1) {
      if (tx >= 0 && tx < room.w && room.rows[ty][tx] === '#') {
        hits.push({ x0: tx, y0: ty, x1: tx + 1, y1: ty + 1 });
      }
    }
  }
  for (const gate of room.gates) {
    if (gate.open) continue;
    const hit = { x0: gate.x + 0.06, y0: gate.y + 0.02, x1: gate.x + 0.94, y1: gate.y + 1 };
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  for (const other of room.boxes) {
    if (other === box || other.gone) continue;
    const hit = boxRectAt(other);
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  for (const elevator of room.elevators) {
    const hit = { x0: elevator.x, y0: elevator.y, x1: elevator.x + elevator.w, y1: elevator.y + 1 };
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  for (const lift of room.lifts) {
    const hit = { x0: lift.x, y0: lift.y, x1: lift.x + lift.w, y1: lift.y + 1 };
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  return hits;
}

function stepBoxFall(box, dy, room) {
  let remaining = dy;
  while (remaining > 1e-5 && !box.gone) {
    const step = Math.min(remaining, 0.08);
    const nextY = box.y + step;
    const hits = boxLandingSolidsAt(box, box.x, nextY, room);
    if (hits.length) {
      const landY = Math.min(...hits.map((hit) => hit.y0));
      box.y = Math.max(box.y, Math.min(nextY, landY));
      box.vy = 0;
      box.falling = false;
      const tx = Math.round(box.x * T);
      const ty = Math.round(box.y * T);
      spawnBurst(tx / T, ty / T - 0.15, '#f2c987', 8, 0.7, { gravity: -0.15 });
      Sound.liftStop();
      if (typeof showToast === 'function') showToast('箱子落稳了');
      return true;
    }
    box.y = nextY;
    remaining -= step;
  }
  if (box.y > room.h + BOX_H) {
    box.gone = true;
    box.falling = false;
    box.vy = 0;
  }
  return false;
}

function updateBoxes(dt) {
  if (!state.room) return;
  for (const box of state.room.boxes) {
    if (box.gone || !box.falling) continue;
    box.vy = Math.min(BOX_MAX_FALL, box.vy + BOX_GRAVITY * dt);
    stepBoxFall(box, box.vy * dt, state.room);
  }
}

function bodyCenterAt(x, y) {
  return { x, y: y - BH * 0.5 };
}

function bodyCenter() {
  return bodyCenterAt(state.body.x, state.body.y);
}

function soulPixelCenter() {
  return { x: state.soul.x, y: state.soul.y };
}

function bodyRectAt(x, y) {
  return { x0: x - BW / 2, x1: x + BW / 2, y0: y - BH, y1: y };
}

function rectsOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function collidingSolidsAt(x, y) {
  const room = state.room;
  if (!room) return [];
  const rect = bodyRectAt(x, y);
  const hits = [];
  const x0 = Math.floor(rect.x0 + 1e-6);
  const x1 = Math.floor(rect.x1 - 1e-6);
  const y0 = Math.floor(rect.y0 + 1e-6);
  const y1 = Math.floor(rect.y1 - 1e-6);
  for (let ty = y0; ty <= y1; ty += 1) {
    if (ty < 0 || ty >= room.h) continue;
    const row = room.rows[ty];
    for (let tx = x0; tx <= x1; tx += 1) {
      if (tx >= 0 && tx < room.w && row[tx] === '#') {
        hits.push({ x0: tx, y0: ty, x1: tx + 1, y1: ty + 1 });
      }
    }
  }
  for (const gate of room.gates) {
    if (!gate.open) {
      const hit = { x0: gate.x + 0.08, y0: gate.y + 0.03, x1: gate.x + 0.92, y1: gate.y + 1 };
      if (rectsOverlap(rect, hit)) hits.push(hit);
    }
  }
  for (const bridge of room.bridges) {
    if (bridge.extended) {
      const hit = { x0: bridge.x, y0: bridge.y, x1: bridge.x + bridge.w, y1: bridge.y + 1 };
      if (rectsOverlap(rect, hit)) hits.push(hit);
    }
  }
  for (const lift of room.lifts) {
    const hit = { x0: lift.x, y0: lift.y, x1: lift.x + lift.w, y1: lift.y + 1 };
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  for (const elevator of room.elevators) {
    const hit = { x0: elevator.x, y0: elevator.y, x1: elevator.x + elevator.w, y1: elevator.y + 1 };
    if (rectsOverlap(rect, hit)) hits.push(hit);
  }
  for (const box of room.boxes || []) {
    if (box.gone) continue;
    const hit = boxRectAt(box);
    if (rectsOverlap(rect, hit)) hits.push({ ...hit, box });
  }
  return hits;
}

function bodyOnPlate(plate) {
  const body = state.body;
  if (!body) return false;
  if (Math.abs(body.y - plate.y) > 0.12) return false;
  return body.x + BW / 2 > plate.x && body.x - BW / 2 < plate.x + 1;
}

function refreshBridges() {
  const room = state.room;
  if (!room) return;
  for (const bridge of room.bridges) {
    const plate = getPlate(bridge.plate);
    const lock = getSoulSwitch(bridge.lock);
    const pressed = plate ? bodyOnPlate(plate) : false;
    if (lock) {
      if (!lock.state) bridge.latch = false;
      else if (pressed) bridge.latch = true;
    }
    bridge.pressed = pressed;
    bridge.extended = pressed || !!bridge.latch;
  }
}

function coinGoalForLevel() {
  return LEVELS[state.levelIndex] ? LEVELS[state.levelIndex].coinGoal || 0 : 0;
}

function coinsCollectedCount() {
  return state.collectedCoins ? state.collectedCoins.size : 0;
}

function collectCoins() {
  const room = state.room;
  if (!room || !room.coins || !room.coins.length) return;
  const center = bodyCenter();
  for (const coin of room.coins) {
    if (coin.collected) continue;
    const cx = coin.x + 0.5;
    const cy = coin.y + 0.5;
    const byBody = distance(center.x, center.y, cx, cy) <= COIN_RADIUS;
    const bySoul = state.control === 'soul' && state.soul
      && distance(state.soul.x, state.soul.y, cx, cy) <= COIN_RADIUS;
    if (!byBody && !bySoul) continue;
    coin.collected = true;
    state.collectedCoins.add(coin.uid);
    Sound.coin();
    spawnBurst(cx, cy, '#ffe486', 12, 1.25, { gravity: -0.25 });
    spawnBurst(cx, cy, '#ffb45e', 5, 0.7, { gravity: 0.1 });
  }
}

function isSoulOutOfRange() {
  if (state.control !== 'soul' || !state.soul) return false;
  const center = bodyCenter();
  return distance(state.soul.x, state.soul.y, center.x, center.y) > RANGE + 1e-4;
}

function isLiftMoving() {
  return !!state.room && state.room.lifts.some((lift) => lift.moving);
}

function isElevatorMoving() {
  return !!state.room && state.room.elevators.some((elevator) => elevator.moving);
}

function isMachineMoving() {
  return isLiftMoving() || isElevatorMoving();
}

function isInputLockedNow() {
  return state.scene !== 'game'
    || !state.room
    || state.modal !== null
    || state.completed
    || state.failed
    || state.resetting
    || state.frozenLeft > 0
    || isMachineMoving()
    || state.body == null;
}

function getLiftOffset(lift) {
  return { x: lift.x + lift.w / 2, y: lift.y + 0.5 };
}

function switchTargetPoint(kind, obj) {
  if (kind === 'lever') {
    if (!obj.gate) return null;
    const gate = getGate(obj.gate);
    return gate ? { x: gate.x + 0.5, y: gate.y + 0.5 } : null;
  }
  if (obj.gate) {
    const gate = getGate(obj.gate);
    if (gate) return { x: gate.x + 0.5, y: gate.y + 0.5 };
  }
  if (obj.lift) {
    const lift = getLift(obj.lift);
    if (lift) return getLiftOffset(lift);
  }
  if (obj.elevator) {
    const elevator = getElevator(obj.elevator);
    if (elevator) return { x: elevator.x + elevator.w / 2, y: elevator.y + 0.5 };
  }
  if (obj.orderGroup) {
    const group = state.room.orderGroups[obj.orderGroup];
    if (group) {
      const gate = getGate(group.gate);
      if (gate) return { x: gate.x + 0.5, y: gate.y + 0.5 };
    }
  }
  if (obj.parentGate) {
    const parent = state.roomStack[state.roomStack.length - 1]?.room;
    const gate = parent?.gates?.find((item) => item.id === obj.parentGate);
    if (gate) return { x: gate.x + 0.5, y: gate.y + 0.5 };
  }
  if (obj.bridge) {
    const bridge = getBridge(obj.bridge);
    if (bridge) return { x: bridge.x + bridge.w / 2, y: bridge.y + 0.5 };
  }
  return null;
}

function isSoulSwitchDead(sw) {
  if (sw.orderGroup) {
    const group = state.room.orderGroups[sw.orderGroup];
    if (!group) return true;
    return group.done || sw.state;
  }
  if (sw.mode === 'oneshot' && sw.state) return true;
  if (sw.group) {
    const group = state.room.groups[sw.group];
    if (group && group.resolved && group.resolved !== sw.id) return true;
  }
  return false;
}

function findLeverNear() {
  const room = state.room;
  if (!room || state.control !== 'body') return null;
  const center = bodyCenter();
  let best = null;
  let bestDistance = BODY_INTERACT;
  for (const lever of room.levers) {
    if (lever.mode === 'oneshot' && lever.state) continue;
    const d = distance(center.x, center.y, lever.x + 0.5, lever.y + 0.5);
    if (d <= bestDistance) {
      best = lever;
      bestDistance = d;
    }
  }
  return best;
}

function findSoulSwitchNear() {
  const room = state.room;
  if (!room || state.control !== 'soul' || !state.soul || isSoulOutOfRange()) return null;
  const center = state.soul;
  let best = null;
  let bestDistance = SOUL_INTERACT;
  for (const sw of room.soulSwitches) {
    if (isSoulSwitchDead(sw)) continue;
    const d = distance(center.x, center.y, sw.x + 0.5, sw.y + 0.5);
    if (d <= bestDistance) {
      best = sw;
      bestDistance = d;
    }
  }
  return best;
}

function computeInteractTarget() {
  if (isInputLockedNow()) return null;
  if (state.control === 'body') {
    const lever = findLeverNear();
    return lever ? { kind: 'lever', obj: lever } : null;
  }
  const sw = findSoulSwitchNear();
  return sw ? { kind: 'soul', obj: sw } : null;
}

/* ------------------------------------------------------------
   Particles
   ------------------------------------------------------------ */

function spawnParticle(x, y, options = {}) {
  const {
    vx = 0, vy = 0, life = 0.4, size = 1, color = '#63f1e4',
    gravity = 0, alpha = 1, shrink = true, drag = 0
  } = options;
  state.particles.push({
    x, y, vx, vy, life, maxLife: life, size, color, gravity, alpha, shrink, drag
  });
}

function spawnBurst(x, y, color, count = 10, speed = 1.0, options = {}) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * TAU;
    const velocity = (0.25 + Math.random() * 0.85) * speed;
    spawnParticle(x, y, {
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0.32 + Math.random() * 0.42,
      size: 1 + Math.floor(Math.random() * 2),
      color,
      gravity: options.gravity ?? 0.5,
      alpha: options.alpha ?? 1,
      drag: options.drag ?? 0.6
    });
  }
}

function updateParticles(dt) {
  if (!state.particles.length) return;
  for (const p of state.particles) {
    p.life -= dt;
    if (p.life <= 0) continue;
    p.vy += p.gravity * dt;
    if (p.drag) {
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

/* ------------------------------------------------------------
   Room loading
   ------------------------------------------------------------ */

// A loaded room is a fresh attempt: its own coins and every nested room that
// belongs to it go back to their starting state.
function clearNestedRoomMemory() {
  for (const index of Object.keys(state.nestedRooms)) {
    const coinPrefix = `${index}:`;
    for (const key of [...state.collectedCoins]) {
      if (key.startsWith(coinPrefix)) state.collectedCoins.delete(key);
    }
  }
  state.nestedRooms = {};
}

function bodyAtRoomStart(room) {
  return {
    x: room.start.x + 0.5,
    y: room.start.y + 1,
    vy: 0,
    onGround: true,
    facing: 1,
    walkClock: 0,
    moving: false
  };
}

function placeRoomState(room, index) {
  state.roomIndex = index;
  state.room = room;
  state.control = 'body';
  state.body = bodyAtRoomStart(room);
  state.soul = null;
  state.frozenLeft = 0;
  state.completed = false;
  state.failed = false;
  state.failBy = null;
  state.failPulse = 0;
  state.pushHoldDir = null;
  state.resetting = false;
  state.stats = { time: 0, switches: 0, monsterRides: 0 };
  state.target = null;
  state.trailTimer = 0;
  state.nearBlockedExit = false;
  state.warpArmed = true;
  state.nestArmed = true;
  state.particles = [];
  state.frozenHintUntil = 0;
  state.runId += 1;
  refreshBridges();
  refreshAllMonsterBounds(room);
}

function loadRoom(index) {
  clearNestedRoomMemory();
  const level = LEVELS[state.levelIndex];
  const room = buildRoom(level.rooms[index]);
  const coinPrefix = `${index}:`;
  for (const key of [...state.collectedCoins]) {
    if (key.startsWith(coinPrefix)) state.collectedCoins.delete(key);
  }
  room.coins.forEach((coin, coinIndex) => {
    coin.uid = `${coinPrefix}${coinIndex}`;
    coin.collected = state.collectedCoins.has(coin.uid);
  });
  placeRoomState(room, index);

  const rng = mulberry32(0x51f15 + state.levelIndex * 97 + index * 41);
  state.dust = [];
  for (let i = 0; i < 22; i += 1) {
    state.dust.push({
      x: rng() * room.w,
      y: rng() * room.h,
      phase: rng() * TAU,
      drift: 0.15 + rng() * 0.5,
      rise: 0.08 + rng() * 0.25,
      size: rng() > 0.78 ? 2 : 1,
      color: rng() > 0.7 ? '#ffd58c' : '#7eecdf'
    });
  }

  clearInputs();
  resizeGameCanvas();
  requestAnimationFrame(fitStage);
}

// Re-entering a nested room restores the room exactly as it was left: opened
// gates, lit seals and collected coins stay that way (only the body re-enters
// at the room's start point, as on the first visit).
function restoreNestedRoom(index, room) {
  placeRoomState(room, index);
  clearInputs();
  resizeGameCanvas();
  requestAnimationFrame(fitStage);
}

/* ------------------------------------------------------------
   Switching forms and using skills
   ------------------------------------------------------------ */

function toggleForm() {
  if (isInputLockedNow()) return false;
  if (state.control === 'body') {
    if (!state.body.onGround) {
      Sound.deny();
      return false;
    }
    if (isCurrentFloorLit()) {
      Sound.deny();
      showToast('阳光直照 · 本层无法使用灵魂，先把箱子推到窗前');
      return false;
    }
    const body = state.body;
    state.control = 'soul';
    state.soul = {
      x: body.x + body.facing * 0.5,
      y: body.y - BH * 0.78
    };
    state.trailTimer = 0;
    state.stats.switches += 1;
    spawnBurst(body.x, body.y - BH * 0.5, '#9bfff6', 11, 1.0, { gravity: -0.1 });
    Sound.switchOut();
  } else {
    const soul = state.soul;
    if (soul) spawnBurst(soul.x, soul.y, '#b7fffa', 12, 1.1, { gravity: -0.2 });
    state.control = 'body';
    state.stats.switches += 1;
    spawnBurst(state.body.x, state.body.y - BH * 0.5, '#ffe0a0', 8, 0.8, { gravity: -0.1 });
    Sound.switchIn();
    state.soul = null;
  }
  refreshBridges();
  return true;
}

function startGateFreeze(time = GATE_LOCK) {
  state.frozenLeft = Math.max(state.frozenLeft, time);
  releaseMovementInputs();
}

function beginLift(lift, targetUp) {
  if (!lift || lift.moving) return false;
  const toY = targetUp ? lift.upY : lift.downY;
  if (Math.abs(lift.y - toY) < 1e-4) {
    lift.state = targetUp;
    return false;
  }
  const body = state.body;
  const overlapsX = body.x + BW / 2 > lift.x + 0.02 && body.x - BW / 2 < lift.x + lift.w - 0.02;
  const rider = overlapsX && Math.abs(body.y - lift.y) < 0.16;
  const dist = Math.abs(toY - lift.y);
  lift.moving = true;
  lift.fromY = lift.y;
  lift.toY = toY;
  lift.targetUp = targetUp;
  lift.elapsed = 0;
  lift.duration = 0.7 + dist * 0.12;
  lift.rider = rider;
  lift.sparkAcc = 0;
  releaseMovementInputs();
  Sound.lift(lift.duration, targetUp);
  return true;
}

function beginElevator(elevator, targetIndex) {
  if (!elevator || elevator.moving) return false;
  const count = elevator.stops.length;
  if (targetIndex < 0 || targetIndex >= count) return false;
  if (targetIndex === elevator.index) return false;
  const toY = elevator.stops[targetIndex];
  const body = state.body;
  const overlapsX = body.x + BW / 2 > elevator.x + 0.02 && body.x - BW / 2 < elevator.x + elevator.w - 0.02;
  const rider = overlapsX && Math.abs(body.y - elevator.y) < 0.16;
  const monsterRiders = [];
  for (const monster of state.room.monsters) {
    if (monster.riding) continue;
    if (!monsterOnElevatorAt(monster, elevator)) continue;
    monster.riding = elevator.id;
    monsterRiders.push(monster.id);
  }
  const energy = Math.abs(toY - elevator.y);
  elevator.moving = true;
  elevator.fromY = elevator.y;
  elevator.toY = toY;
  elevator.elapsed = 0;
  elevator.duration = 0.7 + energy * 0.12;
  elevator.targetIndex = targetIndex;
  elevator.rider = rider;
  elevator.monsterRiders = monsterRiders;
  elevator.sparkAcc = 0;
  releaseMovementInputs();
  Sound.lift(elevator.duration, toY < elevator.fromY);
  return true;
}

function activateLever(lever) {
  if (!lever) return false;
  if (lever.mode === 'oneshot') {
    if (lever.state) return false;
    lever.state = true;
  } else {
    lever.state = !lever.state;
  }
  const gate = lever.gate ? getGate(lever.gate) : null;
  if (gate) {
    gate.open = lever.mode === 'oneshot' ? true : lever.state;
    startGateFreeze(GATE_LOCK);
    Sound.gate();
  }
  Sound.lever(lever.state);
  spawnBurst(lever.x + 0.5, lever.y + 0.5, '#ffd695', 9, 0.9, { gravity: 0.15 });
  return true;
}

function activateOrderSwitch(sw) {
  const group = state.room.orderGroups[sw.orderGroup];
  if (!group || group.done || sw.state) return false;
  if (sw.order === group.progress + 1) {
    sw.state = true;
    group.progress = sw.order;
    spawnBurst(sw.x + 0.5, sw.y + 0.5, '#d1fff8', 14, 1.15, { gravity: -0.3 });
    Sound.rune(true);
    if (group.progress >= group.nodes.length) {
      group.done = true;
      const gate = getGate(group.gate);
      if (gate) {
        gate.open = true;
        startGateFreeze(GATE_LOCK);
        Sound.gate();
      }
      showToast('符阵齐鸣 · 门开了');
    } else {
      showToast(`符阵已亮 ${group.progress} / ${group.nodes.length}`);
    }
    return true;
  }

  for (const nodeId of group.nodes) {
    const node = getSoulSwitch(nodeId);
    if (node) node.state = false;
  }
  group.progress = 0;
  Sound.deny();
  spawnBurst(sw.x + 0.5, sw.y + 0.5, '#c3a5ff', 12, 1.1, { gravity: -0.1 });
  showToast('顺序错乱 · 符阵熄灭');
  return true;
}

function activateSoulSwitch(sw) {
  if (!sw || isSoulSwitchDead(sw)) return false;
  if (sw.orderGroup) return activateOrderSwitch(sw);
  if (sw.mode === 'oneshot') {
    sw.state = true;
    if (sw.group) {
      if (!state.room.groups[sw.group]) state.room.groups[sw.group] = { resolved: null };
      if (state.room.groups[sw.group].resolved) return false;
      state.room.groups[sw.group].resolved = sw.id;
    }
  } else {
    sw.state = !sw.state;
  }

  let gated = false;
  if (sw.gate) {
    const gate = getGate(sw.gate);
    if (gate) {
      gate.open = sw.mode === 'oneshot' ? true : sw.state;
      gated = true;
    }
  }
  if (gated) {
    startGateFreeze(GATE_LOCK);
    Sound.gate();
  }
  if (sw.lift) {
    const lift = getLift(sw.lift);
    if (lift) beginLift(lift, sw.state);
  }
  if (sw.elevator) {
    const elevator = getElevator(sw.elevator);
    if (elevator) {
      const count = elevator.stops.length;
      let nextIndex = elevator.index + (Number(sw.step) || -1);
      if (sw.wrap) nextIndex = ((nextIndex % count) + count) % count;
      if (nextIndex >= 0 && nextIndex < count) beginElevator(elevator, nextIndex);
    }
  }
  if (sw.parentGate && state.roomStack.length) {
    const parent = state.roomStack[state.roomStack.length - 1].room;
    const gate = parent && parent.gates ? parent.gates.find((item) => item.id === sw.parentGate) : null;
    if (gate) {
      gate.open = sw.mode === 'oneshot' ? true : sw.state;
      startGateFreeze(GATE_LOCK);
      Sound.gate();
    }
  }

  refreshBridges();
  Sound.rune(sw.state);
  spawnBurst(sw.x + 0.5, sw.y + 0.5, '#bafff9', 13, 1.15, { gravity: -0.25 });
  return true;
}

function useSkill() {
  if (isInputLockedNow()) return false;
  if (state.control === 'body') {
    const lever = findLeverNear();
    if (!lever) {
      Sound.deny();
      return false;
    }
    return activateLever(lever);
  }
  if (isCurrentFloorLit()) {
    Sound.deny();
    showToast('阳光直照 · 本层无法使用灵魂');
    return false;
  }
  if (isSoulOutOfRange()) {
    Sound.deny();
    showToast('距离过远：只能转形回到肉体');
    return false;
  }
  const sw = findSoulSwitchNear();
  if (!sw) {
    Sound.deny();
    return false;
  }
  return activateSoulSwitch(sw);
}

/* ------------------------------------------------------------
   Per-frame movement / collisions
   ------------------------------------------------------------ */

function pushBoxBy(box, dx) {
  const room = state.room;
  const nextX = box.x + dx;
  if (boxHorizontalBlockedAt(box, nextX, box.y, room)) return false;
  box.x = nextX;
  box.pushed = (box.pushed || 0) + Math.abs(dx);
  if (!boxSupportedAt(box, box.x, box.y, room)) {
    // A crate tipped over a ledge drops straight into the tile it entered.
    // For a single-tile, two-tile-deep pit that lands its 2-high top flush
    // with the old floor, turning it into a bridge.
    box.x = clamp(Math.floor(box.x), 1, room.w - 2) + 0.5;
    box.vy = 0;
    box.falling = true;
    state.pushHoldDir = dx > 0 ? 'right' : 'left';
    showToast('箱子滑进坑里 · 松手后等它落稳');
  }
  refreshAllMonsterBounds(room);
  return true;
}

function moveBodyX(dx) {
  if (!dx) return;
  const body = state.body;
  const oldX = body.x;
  const nextX = oldX + dx;
  let hits = collidingSolidsAt(nextX, body.y);
  if (!hits.length) {
    body.x = nextX;
    return;
  }
  const boxHit = hits.find((hit) => hit.box && (dx > 0 ? hit.box.x > oldX : hit.box.x < oldX));
  if (boxHit && pushBoxBy(boxHit.box, dx)) {
    hits = collidingSolidsAt(nextX, body.y);
    if (!hits.length) {
      body.x = nextX;
      return;
    }
  }
  if (dx > 0) {
    const limit = Math.min(...hits.map((h) => h.x0)) - BW / 2 - 0.0005;
    body.x = Math.max(oldX, Math.min(nextX, limit));
  } else {
    const limit = Math.max(...hits.map((h) => h.x1)) + BW / 2 + 0.0005;
    body.x = Math.min(oldX, Math.max(nextX, limit));
  }
}

function moveBodyY(dy) {
  if (!dy) return;
  const body = state.body;
  const oldY = body.y;
  const nextY = oldY + dy;
  const hits = collidingSolidsAt(body.x, nextY);
  if (!hits.length) {
    body.y = nextY;
    body.onGround = false;
    return;
  }
  if (dy > 0) {
    const top = Math.min(...hits.map((h) => h.y0));
    if (top >= oldY - BH * 0.5) {
      body.y = Math.min(oldY, top);
      body.vy = 0;
      body.onGround = true;
    }
  } else {
    const bottom = Math.max(...hits.map((h) => h.y1));
    body.y = bottom + BH + 0.0001;
    body.vy = 0;
    body.onGround = false;
  }
}

function updateBodyControl(dt) {
  const body = state.body;
  if (state.pushHoldDir && !isDirDown(state.pushHoldDir)) state.pushHoldDir = null;
  let dx = 0;
  if (isDirDown('left')) dx -= 1;
  if (isDirDown('right')) dx += 1;
  if ((state.pushHoldDir === 'left' && dx < 0) || (state.pushHoldDir === 'right' && dx > 0)) dx = 0;
  body.moving = dx !== 0;
  if (dx !== 0) {
    body.facing = dx;
    body.walkClock += dt * 9;
    moveBodyX(dx * BODY_SPEED * dt);
  } else {
    body.walkClock = 0;
  }
  body.vy = Math.min(body.vy + GRAVITY * dt, 18);
  moveBodyY(body.vy * dt);
  if (body.y > state.room.h + 0.9) {
    triggerFall();
  }
}

function updateSoulControl(dt) {
  const soul = state.soul;
  if (!soul || isSoulOutOfRange()) return;
  let dx = 0;
  let dy = 0;
  if (isDirDown('left')) dx -= 1;
  if (isDirDown('right')) dx += 1;
  if (isDirDown('up')) dy -= 1;
  if (isDirDown('down')) dy += 1;
  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    const center = bodyCenter();
    let nx = soul.x + dx * SOUL_SPEED * dt;
    let ny = soul.y + dy * SOUL_SPEED * dt;
    const d = distance(nx, ny, center.x, center.y);
    if (d > RANGE) {
      const ratio = RANGE / d;
      nx = center.x + (nx - center.x) * ratio;
      ny = center.y + (ny - center.y) * ratio;
    }
    soul.x = nx;
    soul.y = ny;
    state.trailTimer -= dt;
    if (state.trailTimer <= 0) {
      state.trailTimer = 0.04;
      spawnParticle(soul.x + (Math.random() - 0.5) * 0.24, soul.y + 0.25, {
        vx: (Math.random() - 0.5) * 0.2,
        vy: 0.2 + Math.random() * 0.3,
        life: 0.34,
        size: 1,
        color: '#89fff3',
        alpha: 0.7,
        gravity: -0.25
      });
    }
  }
}

function updateLift(lift, dt) {
  lift.elapsed += dt;
  const progress = clamp(lift.elapsed / lift.duration, 0, 1);
  lift.y = lerp(lift.fromY, lift.toY, easeInOut(progress));
  if (lift.rider) {
    const body = state.body;
    body.y = lift.y;
    body.vy = 0;
    body.onGround = true;
  }
  lift.sparkAcc += dt;
  if (lift.sparkAcc > 0.075) {
    lift.sparkAcc = 0;
    for (const side of [lift.x, lift.x + lift.w]) {
      spawnParticle(side + (Math.random() - 0.5) * 0.25, lift.y + 0.15 + Math.random() * 0.7, {
        vx: (Math.random() - 0.5) * 0.5,
        vy: lift.targetUp ? 0.35 + Math.random() * 0.6 : -0.35 - Math.random() * 0.6,
        life: 0.3 + Math.random() * 0.25,
        size: Math.random() > 0.5 ? 2 : 1,
        color: Math.random() > 0.4 ? '#a8b9dc' : '#ffce83',
        gravity: 0.15,
        alpha: 0.95
      });
    }
  }
  if (progress >= 1) {
    lift.y = lift.toY;
    lift.state = lift.targetUp;
    lift.moving = false;
    lift.elapsed = 0;
    if (lift.rider) {
      state.body.y = lift.y;
      state.body.vy = 0;
      state.body.onGround = true;
    }
    Sound.liftStop();
    spawnBurst(lift.x + lift.w / 2, lift.y + 0.45, '#ffce83', 8, 0.8, { gravity: 0.2 });
  }
}

function updateElevator(elevator, dt) {
  elevator.elapsed += dt;
  const progress = clamp(elevator.elapsed / elevator.duration, 0, 1);
  elevator.y = lerp(elevator.fromY, elevator.toY, easeInOut(progress));
  if (elevator.rider) {
    const body = state.body;
    body.y = elevator.y;
    body.vy = 0;
    body.onGround = true;
  }
  for (const monster of state.room.monsters) {
    if (monster.riding !== elevator.id) continue;
    monster.y = elevator.y;
  }
  elevator.sparkAcc += dt;
  if (elevator.sparkAcc > 0.07) {
    elevator.sparkAcc = 0;
    const goingUp = elevator.toY < elevator.fromY;
    for (const side of [elevator.x, elevator.x + elevator.w]) {
      spawnParticle(side + (Math.random() - 0.5) * 0.25, elevator.y + 0.15 + Math.random() * 0.7, {
        vx: (Math.random() - 0.5) * 0.55,
        vy: goingUp ? 0.3 + Math.random() * 0.6 : -0.3 - Math.random() * 0.6,
        life: 0.3 + Math.random() * 0.25,
        size: Math.random() > 0.5 ? 2 : 1,
        color: Math.random() > 0.35 ? '#a8b9dc' : '#7cf4e9',
        gravity: 0.15,
        alpha: 0.95
      });
    }
  }
  if (progress >= 1) {
    elevator.y = elevator.toY;
    elevator.index = elevator.targetIndex;
    elevator.moving = false;
    elevator.elapsed = 0;
    if (elevator.rider) {
      state.body.y = elevator.y;
      state.body.vy = 0;
      state.body.onGround = true;
    }
    const carriedMonsters = [];
    for (const monster of state.room.monsters) {
      if (monster.riding !== elevator.id) continue;
      monster.riding = null;
      monster.y = elevator.y;
      carriedMonsters.push(monster.id);
    }
    if (carriedMonsters.length) {
      state.stats.monsterRides += 1;
      elevator.lastMonsterRiders = carriedMonsters;
      refreshAllMonsterBounds(state.room);
    }
    elevator.monsterRiders = [];
    Sound.liftStop();
    spawnBurst(elevator.x + elevator.w / 2, elevator.y + 0.45, '#7cf4e9', 10, 0.85, { gravity: 0.2 });
  }
}

function updateGateVisuals(dt) {
  const room = state.room;
  if (!room) return;
  for (const gate of room.gates) {
    const target = gate.open ? 1 : 0;
    if (gate.anim < target) gate.anim = Math.min(target, gate.anim + dt / 0.26);
    else if (gate.anim > target) gate.anim = Math.max(target, gate.anim - dt / 0.26);
  }
  for (const bridge of room.bridges) {
    const target = bridge.extended ? 1 : 0;
    bridge.vis += (target - bridge.vis) * Math.min(1, dt * 15);
    if (Math.abs(bridge.vis - target) < 0.01) bridge.vis = target;
  }
}

function checkRoomExit() {
  const room = state.room;
  if (!room || state.control !== 'body') return false;
  const center = bodyCenter();
  const goal = coinGoalForLevel();
  const have = coinsCollectedCount();
  let lockedExitNear = false;
  for (const exit of room.exits) {
    if (distance(center.x, center.y, exit.x + 0.5, exit.y + 0.5) < EXIT_RADIUS) {
      if (have >= goal) {
        completeLevel();
        return true;
      }
      lockedExitNear = true;
    }
  }
  for (const portal of room.portals) {
    if (distance(center.x, center.y, portal.x + 0.5, portal.y + 0.5) < PORTAL_RADIUS) {
      enterPortal(portal);
      return true;
    }
  }
  if (lockedExitNear) {
    if (!state.nearBlockedExit) {
      state.nearBlockedExit = true;
      Sound.deny();
      showToast(`门还没有回应 · 还需要 ${Math.max(0, goal - have)} 枚金币`);
    }
  } else {
    state.nearBlockedExit = false;
  }
  return false;
}

function warpAtBody() {
  if (!state.room || !state.room.warps.length) return null;
  const center = bodyCenter();
  for (const warp of state.room.warps) {
    if (distance(center.x, center.y, warp.x + 0.5, warp.y + 0.5) <= WARP_RADIUS) return warp;
  }
  return null;
}

function nestEntranceAtBody() {
  if (!state.room || !state.room.nestEntrances.length) return null;
  const center = bodyCenter();
  for (const entrance of state.room.nestEntrances) {
    if (distance(center.x, center.y, entrance.x + 0.5, entrance.y + 0.5) <= NEST_RADIUS) return entrance;
  }
  return null;
}

function nestExitAtBody() {
  if (!state.room || !state.room.nestExits.length) return null;
  const center = bodyCenter();
  for (const exit of state.room.nestExits) {
    if (distance(center.x, center.y, exit.x + 0.5, exit.y + 0.5) <= NEST_RADIUS) return exit;
  }
  return null;
}

function triggerWarp(warp) {
  const partner = state.room.warps.find((item) => item !== warp && item.pair === warp.pair);
  if (!partner) return false;
  const from = bodyCenter();
  const target = { x: partner.x + 0.5, y: partner.y + 0.5 };
  state.body.x = target.x;
  state.body.y = partner.y + 1;
  state.body.vy = 0;
  state.body.onGround = true;
  state.body.moving = false;
  state.body.walkClock = 0;
  state.warpArmed = false;
  state.nearBlockedExit = false;
  state.frozenLeft = Math.max(state.frozenLeft, 0.24);
  releaseMovementInputs();
  Sound.portal();
  spawnBurst(from.x, from.y, '#c6b6ff', 14, 1.25, { gravity: -0.22 });
  spawnBurst(target.x, target.y, '#a6fff7', 14, 1.25, { gravity: -0.22 });
  return true;
}

function enterNest(entrance) {
  if (!entrance || state.resetting || state.completed || state.failed) return false;
  state.roomStack.push({
    roomIndex: state.roomIndex,
    room: state.room,
    body: { ...state.body },
    soul: state.soul ? { ...state.soul } : null,
    control: state.control,
    stats: { ...state.stats },
    checkpointRoom: state.checkpointRoom,
    warpArmed: state.warpArmed,
    nestArmed: state.nestArmed,
    nearBlockedExit: state.nearBlockedExit,
    trailTimer: state.trailTimer,
    dust: state.dust,
    entrance: { x: entrance.x, y: entrance.y }
  });
  state.checkpointRoom = entrance.to;
  const savedRoom = state.nestedRooms[entrance.to];
  if (savedRoom) {
    // Re-entering a nested room keeps everything that happened inside it:
    // collected coins stay gone, opened gates and lit seals stay that way.
    delete state.nestedRooms[entrance.to];
    restoreNestedRoom(entrance.to, savedRoom);
  } else {
    loadRoom(entrance.to);
  }
  Sound.portal();
  spawnBurst(state.body.x, state.body.y - BH * 0.5, '#d1bcff', 18, 1.35, { gravity: -0.2 });
  showToast(`进入嵌套 · ${entrance.label || '内厅'}`);
  return true;
}

// Coming out of a nested room leaves the body on the far side of the nest
// door (the side it was walking towards when it went in) instead of inside
// the doorway trigger on the side it entered from.
function nestExitBody(snapshot) {
  const entrance = snapshot.entrance;
  const saved = snapshot.body;
  if (!entrance) return { body: saved, armed: false };
  const centerX = entrance.x + 0.5;
  const offset = saved.x - centerX;
  // Which side did the body enter from? Use the doorway-relative position,
  // and fall back to the facing direction if it crossed dead centre.
  const dir = Math.abs(offset) > 0.05 ? (offset < 0 ? 1 : -1) : (saved.facing < 0 ? -1 : 1);
  const body = { ...saved, x: centerX + dir * (NEST_RADIUS + 0.32), vy: 0, onGround: true };
  const center = bodyCenterAt(body.x, body.y);
  const blocked = body.x - BW / 2 < 0.5
    || body.x + BW / 2 > state.room.w - 0.5
    || collidingSolidsAt(body.x, body.y).length > 0
    || state.room.nestEntrances.some((n) => distance(center.x, center.y, n.x + 0.5, n.y + 0.5) <= NEST_RADIUS)
    || state.room.warps.some((w) => distance(center.x, center.y, w.x + 0.5, w.y + 0.5) <= WARP_RADIUS);
  if (blocked) return { body: saved, armed: false };
  return { body, armed: true };
}

function exitNest() {
  if (!state.roomStack.length || state.resetting || state.completed) return false;
  const innerStats = { ...state.stats };
  const nestedIndex = state.roomIndex;
  const nestedRoom = state.room;
  const snapshot = state.roomStack.pop();
  state.nestedRooms[nestedIndex] = nestedRoom;
  state.room = snapshot.room;
  state.roomIndex = snapshot.roomIndex;
  state.control = snapshot.control || 'body';
  const exitBody = nestExitBody(snapshot);
  state.body = exitBody.body;
  state.soul = snapshot.soul;
  state.checkpointRoom = snapshot.checkpointRoom;
  state.stats = {
    time: snapshot.stats.time + innerStats.time,
    switches: snapshot.stats.switches + innerStats.switches,
    monsterRides: (snapshot.stats.monsterRides || 0) + (innerStats.monsterRides || 0)
  };
  state.warpArmed = snapshot.warpArmed;
  state.nestArmed = exitBody.armed;
  state.nearBlockedExit = false;
  state.frozenLeft = 0;
  state.completed = false;
  state.failed = false;
  state.failBy = null;
  state.resetting = false;
  state.target = null;
  state.trailTimer = snapshot.trailTimer || 0;
  state.dust = snapshot.dust || state.dust;
  state.particles = [];
  state.runId += 1;
  clearInputs();
  resizeGameCanvas();
  fitStage();
  Sound.portal();
  spawnBurst(state.body.x, state.body.y - BH * 0.5, '#d1bcff', 16, 1.2, { gravity: -0.2 });
  showToast('回到外层');
  return true;
}

function updateSpatialTransitions() {
  if (state.control !== 'body' || state.completed || state.resetting || state.failed) return false;
  const overWarp = warpAtBody();
  const overNest = nestEntranceAtBody();
  if (!state.warpArmed && !overWarp) state.warpArmed = true;
  if (!state.nestArmed && !overNest) state.nestArmed = true;
  if (state.warpArmed && overWarp) return triggerWarp(overWarp);
  if (state.nestArmed && overNest) return enterNest(overNest);
  if (nestExitAtBody()) return exitNest();
  return false;
}

function enterPortal(portal) {
  if (state.resetting || state.completed || state.failed) return;
  Sound.portal();
  spawnBurst(portal.x + 0.5, portal.y + 0.5, '#c2a7ff', 20, 1.7, { gravity: -0.2 });
  state.checkpointRoom = portal.to;
  state.roomStack = [];
  loadRoom(portal.to);
  showToast(`进入 ${portal.label}`);
}

function updateMonsters(dt) {
  if (!state.room) return;
  for (const monster of state.room.monsters) {
    if (monster.riding) continue;
    refreshMonsterBounds(monster, state.room);
    const step = monster.speed * dt;
    let nextX = monster.x + monster.dir * step;
    let turned = false;
    if (nextX >= monster.patrolMax) {
      nextX = monster.patrolMax;
      monster.dir = -1;
      turned = true;
    } else if (nextX <= monster.patrolMin) {
      nextX = monster.patrolMin;
      monster.dir = 1;
      turned = true;
    }
    monster.x = nextX;
    monster.moving = true;
    if (turned) {
      monster.turnPulse = 1;
      spawnBurst(monster.x, monster.y - MONSTER_H * 0.82, '#ff8f96', 3, 0.42, { gravity: -0.16 });
    } else {
      monster.turnPulse = Math.max(0, monster.turnPulse - dt * 3.5);
    }
  }
}

function checkMonsterContact() {
  if (!state.room || !state.body || state.failed) return false;
  const bodyRect = bodyRectAt(state.body.x, state.body.y);
  for (const monster of state.room.monsters) {
    if (!rectsOverlap(bodyRect, monsterRectAt(monster))) continue;
    triggerMonsterFail(monster);
    return true;
  }
  return false;
}

// Contact with the physical body is fatal. The soul has no hitbox and never
// calls this check, so it can pass straight through a patrol unharmed.
function triggerMonsterFail(monster) {
  if (!monster || state.failed || state.completed || state.resetting || state.scene !== 'game') return false;
  state.failed = true;
  state.failBy = monster.id;
  state.failures += 1;
  state.failPulse = 1;
  state.target = null;
  releaseMovementInputs();
  clearInputs();
  Sound.fail();
  spawnBurst(monster.x, monster.y - MONSTER_H * 0.58, '#ff788d', 22, 1.45, { gravity: -0.22 });
  showToast(`被${monster.label || '巡逻者'}碰到 · 本关失败，需要重来`);
  const runId = state.runId;
  const failCount = state.failures;
  setTimeout(() => {
    if (
      state.runId === runId
      && state.failed
      && state.failures === failCount
      && state.scene === 'game'
      && state.modal === null
    ) {
      showFailModal();
    }
  }, 420);
  return true;
}

function banishSoulBySun() {
  if (state.control !== 'soul' || !state.soul) return;
  spawnBurst(state.soul.x, state.soul.y, '#ffe3a6', 16, 1.15, { gravity: -0.25 });
  state.control = 'body';
  state.soul = null;
  releaseMovementInputs();
  Sound.switchIn();
  showToast('阳光照进回廊 · 灵魂被迫回体');
  refreshBridges();
}

function updateGame(dt) {
  const room = state.room;
  if (!room || state.failed) return;
  state.stats.time += dt;

  updateGateVisuals(dt);

  if (state.frozenLeft > 0) {
    state.frozenLeft = Math.max(0, state.frozenLeft - dt);
    updateParticles(dt);
    return;
  }

  updateBoxes(dt);
  if (state.control === 'soul' && state.soul && isCurrentFloorLit()) {
    banishSoulBySun();
    updateParticles(dt);
    return;
  }

  if (isMachineMoving()) {
    for (const lift of room.lifts) {
      if (lift.moving) updateLift(lift, dt);
    }
    for (const elevator of room.elevators) {
      if (elevator.moving) updateElevator(elevator, dt);
    }
    collectCoins();
    checkMonsterContact();
    updateParticles(dt);
    return;
  }

  if (state.control === 'body') updateBodyControl(dt);
  else updateSoulControl(dt);
  if (state.completed || state.resetting) {
    updateParticles(dt);
    return;
  }

  updateMonsters(dt);
  refreshBridges();
  collectCoins();
  if (state.completed || state.resetting) {
    updateParticles(dt);
    return;
  }
  if (checkMonsterContact()) {
    updateParticles(dt);
    return;
  }
  if (updateSpatialTransitions()) {
    updateParticles(dt);
    return;
  }
  checkRoomExit();
  updateParticles(dt);
}

function updateVisualsOnly(dt) {
  if (!state.room) return;
  updateGateVisuals(dt);
  if (state.failed && state.failPulse > 0) state.failPulse = Math.max(0, state.failPulse - dt * 2.4);
  updateParticles(dt);
  if (state.control === 'soul' && state.soul && state.frozenLeft === 0 && !isMachineMoving() && !isSoulOutOfRange()) {
    state.trailTimer -= dt;
    if (state.trailTimer <= 0) {
      state.trailTimer = 0.07;
      spawnParticle(state.soul.x, state.soul.y + 0.2, {
        vx: (Math.random() - 0.5) * 0.2, vy: 0.2,
        life: 0.35, size: 1, color: '#89fff3', alpha: 0.6, gravity: -0.2
      });
    }
  }
}

function triggerFall() {
  if (state.resetting || state.completed || state.failed) return;
  state.resetting = true;
  releaseMovementInputs();
  Sound.fall();
  showToast('坠入回廊深处 · 重试本房间');
  const runId = state.runId;
  const checkpoint = state.checkpointRoom;
  setTimeout(() => {
    if (state.runId === runId && state.resetting && state.scene === 'game') {
      loadRoom(checkpoint);
      syncUI(true);
      showToast('已回到房间起点');
    }
  }, 520);
}

function completeLevel() {
  if (state.completed || state.failed) return;
  state.completed = true;
  releaseMovementInputs();
  state.particles = [];
  for (let i = 0; i < 26; i += 1) {
    const angle = Math.random() * TAU;
    const velocity = 0.5 + Math.random() * 1.7;
    spawnParticle(state.body.x, state.body.y - BH * 0.5, {
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.3,
      life: 0.7 + Math.random() * 0.6,
      size: 1 + Math.floor(Math.random() * 3),
      color: Math.random() > 0.45 ? '#ffe19a' : '#8bfcf0',
      gravity: -0.55,
      alpha: 0.95,
      drag: 0.6
    });
  }
  Sound.win();
  if (typeof markLevelCompleted === 'function') markLevelCompleted(state.levelIndex);
  const runId = state.runId;
  setTimeout(() => {
    if (state.runId === runId && state.completed && state.scene === 'game') {
      showCompleteModal();
    }
  }, 640);
}
