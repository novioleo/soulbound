/* ============================================================
   LEVEL DATA
   Coordinates are zero-based tile cells. In the ASCII maps:
   # solid   . air   H start   E exit   P pressure plate
   S soul switch   L lift   D / G gates   V lever   (other letters
   are stripped to air at load time). Gameplay links live in the
   objects below; the ASCII is kept readable for design/review.
   ============================================================ */

const GAME_TITLE = '双生回廊';
const SAVE_KEY = 'soulbound.save.v1';
const T = 24;              // internal pixels per tile
const RANGE = 6;           // soul tether radius, in tiles
const BW = 0.56;           // body width
const BH = 0.82;           // body height
const BODY_SPEED = 3.8;
const SOUL_SPEED = 5.0;
const GRAVITY = 26;
const SOUL_INTERACT = 0.86;
const BODY_INTERACT = 1.05;
const COIN_RADIUS = 0.68;
const GATE_LOCK = 0.34;
const EXIT_RADIUS = 0.62;
const PORTAL_RADIUS = 0.6;
const WARP_RADIUS = 0.58;
const NEST_RADIUS = 0.58;
const MONSTER_W = 0.84;
const MONSTER_H = 0.92;
const PORTAL_GUARD = 3.5;  // Patrols turn back this far from a warp on their floor.
const BOX_W = 0.92;        // Pushable crate is one tile wide and two units tall.
const BOX_H = 2;
const BOX_GRAVITY = 24;
const BOX_MAX_FALL = 14;
const WINDOW_BLOCK_COVERAGE = 0.65; // A crate must cover this much of the square window.

const ACTS = [
  {
    id: 1,
    label: '第一幕',
    name: '觉醒',
    tutorial: true,
    lesson: '教学 1 / 3',
    blurb: '教学第一课：行走、转形、实体拉杆与灵魂魂印。'
  },
  {
    id: 2,
    label: '第二幕',
    name: '层间',
    tutorial: true,
    lesson: '教学 2 / 3',
    blurb: '教学第二课：压板、升降台、电梯、镜门、嵌套内厅与顺序符阵。'
  },
  {
    id: 3,
    label: '第三幕',
    name: '巡夜',
    tutorial: true,
    lesson: '教学 3 / 3',
    blurb: '教学第三课：巡逻者、折返线、电梯运怪、推箱、日光与落箱成桥。'
  },
  {
    id: 4,
    label: '第四幕',
    name: '合流',
    tutorial: false,
    lesson: '综合 10 关',
    blurb: '十间综合回廊：前十七课学过的形态、机关与危险在此重新编排。'
  }
];

const MAPS = {
  doors: [
    '##################################',
    '#................................#',
    '#..................###...........#',
    '#..................#S#...........#',
    '#................................#',
    '#................................#',
    '#................................#',
    '#.HV.....G................D....E.#',
    '##################################'
  ],

  weight: [
    '########################',
    '#......................#',
    '#......###.............#',
    '#......#S#.............#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#.H.................E..#',
    '#####P####....##########'
  ],

  upDown: [
    '########################',
    '#......................#',
    '#......................#',
    '#...................E..#',
    '#.......######LLL#######',
    '#.......###S##...#######',
    '#......................#',
    '#......................#',
    '#.H....................#',
    '##############...#######'
  ],

  downstairs: [
    '########################',
    '#................#S#...#',
    '#................###...#',
    '#.H....................#',
    '##################LLL###',
    '#......................#',
    '#......................#',
    '#......................#',
    '#.....................E#',
    '##################...###'
  ],

  fork: [
    '##################################',
    '#..............#####.............#',
    '#..............#S#S#.............#',
    '#................................#',
    '#................................#',
    '#................................#',
    '#................................#',
    '#.E......D......H......D.......E.#',
    '##################################'
  ],

  liftUp: [
    '########################',
    '#......................#',
    '#......................#',
    '#...................E..#',
    '#.......######...#######',
    '#.......###S##...#######',
    '#......................#',
    '#......................#',
    '#.H....................#',
    '##############LLL#######'
  ],

  threeFloors: [
    '########################',
    '#......................#',
    '#...........C........E.#',
    '##################...###',
    '#..............###.....#',
    '#..............#S#.....#',
    '#.....C........C.......#',
    '##################...###',
    '#......................#',
    '#......................#',
    '#.H..C.........C.......#',
    '##################LLL###'
  ],

  mirror: [
    '########################',
    '#......................#',
    '#......................#',
    '#.....A.B...C..G....CE.#',
    '########################',
    '#...................####',
    '#...................#S##',
    '#......................#',
    '#.HCA............B.C...#',
    '########################'
  ],

  nestOuter: [
    '########################',
    '#......................#',
    '#......###.............#',
    '#......#S#.............#',
    '#......................#',
    '#......................#',
    '#.H.C.......G.C.N...GCE#',
    '########################'
  ],

  nestInner: [
    '########################',
    '#..........###.......###',
    '#..........#S#.......#S#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#.X..C..H......C.G..C..#',
    '########################'
  ],

  orderFloors: [
    '########################',
    '#......................#',
    '#.........C.O........GE#',
    '##################...###',
    '#..............###.....#',
    '#....O.........#S#.....#',
    '#.......C..............#',
    '##################...###',
    '#......................#',
    '#......................#',
    '#.H.C...O.....C........#',
    '##################LLL###'
  ],

  coreOuter: [
    '########################',
    '#......................#',
    '#.......O...C.......CGE#',
    '##################...###',
    '#..............###.....#',
    '#......O.......#S#.....#',
    '#...W....CN..D.........#',
    '##################...###',
    '#......................#',
    '#..O...................#',
    '#CH.W..................#',
    '############......LLL###'
  ],

  coreInner: [
    '########################',
    '#..................###.#',
    '#..................#S#.#',
    '#......................#',
    '#......................#',
    '#....O....O............#',
    '#XH....C....C.G..C.....#',
    '########################'
  ],

  patrolBoundary: [
    '##############################',
    '#............................#',
    '#..........###...............#',
    '#..........#S#...............#',
    '#............................#',
    '#............................#',
    '#............................#',
    '#............................#',
    '#.E.D.H.C.G.C....VC..........#',
    '##############################'
  ],

  twoStop: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '###################...##',
    '#......................#',
    '#..........S...........#',
    '#......................#',
    '#......................#',
    '#.E.D.H.C.....C.......V#',
    '########################',
    '########################'
  ],

  gateThreeHalf: [
    '########################',
    '#......................#',
    '#......................#',
    '#...A....B.............#',
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#.E.D.HCA........CB.V..#',
    '#########........#######'
  ],

  homecoming: [
    '##############################',
    '#.......................######',
    '#.......................######',
    '#..A.C...........B..C...#...##',
    '#########################...##',
    '#............................#',
    '#.......S....................#',
    '#............................#',
    '#............................#',
    '#............................#',
    '#E.DC.A..........BC.......C.V#',
    '########........##############'
  ],

  boxShade: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '##########################'
  ],

  bridgePit: [
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '############.#############',
    '############.#############',
    '##########################'
  ],

  /* Act IV: ten challenge rooms. Only '#' is solid; decorative letters
     mirror the coordinates in the level objects below. */
  warmWell: [
    '##############################',
    '#............................#',
    '#............................#',
    '#............................#',
    '#.........###..#########...###',
    '#.........#S#......#S#.......#',
    '#..................###.......#',
    '#............................#',
    '#............................#',
    '##########....##########...###'
  ],

  lampOrderFloors: [
    '########################',
    '#......................#',
    '#.........C.O........GE#',
    '##################...###',
    '#..............###.....#',
    '#......O...W...#S#.....#',
    '#.......C..............#',
    '##################...###',
    '#......................#',
    '#......................#',
    '#.H.C...O.....C........#',
    '##################...###'
  ],

  mirrorWindow: [
    '##########################',
    '#........................#',
    '#.............W..........#',
    '#....A..O.........O......#',
    '##########################',
    '#........................#',
    '#........................#',
    '#........................#',
    '#.H..A.DE................#',
    '##########################'
  ],

  shadowBridge: [
    '##############################',
    '#............................#',
    '#............................#',
    '#............................#',
    '#.............S..............#',
    '#.........W..................#',
    '#EDH............D...V........#',
    '############.#################',
    '#............................#',
    '##############################'
  ],

  mirrorOrder: [
    '############################',
    '#..........................#',
    '#..........................#',
    '#.A.......O..........O.B...#',
    '############################',
    '#..........................#',
    '#..........................#',
    '#..........................#',
    '#..........................#',
    '#.AH..O.............B..DE..#',
    '############################',
    '############################'
  ],

  darkNestOuter: [
    '############################',
    '#..........................#',
    '#..........................#',
    '#..........................#',
    '#..........................#',
    '#.H.....V.D.......N.....DE.#',
    '############################',
    '############################'
  ],

  darkNestInner: [
    '####################',
    '#..................#',
    '#..................#',
    '#.S....O...........#',
    '#..................#',
    '#.....O..W.........#',
    '#X.DH..............#',
    '####################',
    '####################'
  ],

  nightShift: [
    '##############################',
    '#............................#',
    '#............................#',
    '#A.H.DE......................#',
    '####################...#######',
    '#...S........................#',
    '#............................#',
    '#............................#',
    '#............................#',
    '#A.........................V.#',
    '####################...#######',
    '##############################'
  ],

  bridgeSchedule: [
    '##############################',
    '#............................#',
    '#............................#',
    '#................A..O......DE#',
    '########################...###',
    '#.........S..................#',
    '#....................S.......#',
    '#............................#',
    '#.H.O............A.........OA#',
    '######P###....##########...###'
  ],

  nestOuterThree: [
    '##############################',
    '#............................#',
    '#..........................DE#',
    '#######################...####',
    '#............................#',
    '#............................#',
    '#....................S.......#',
    '#######################...####',
    '#............................#',
    '#............................#',
    '#.H..V...D.......N...........#',
    '#######################...####'
  ],

  nestedBridgeInner: [
    '############################',
    '#..........................#',
    '#..........................#',
    '#..........................#',
    '#........S..............S..#',
    '#.................O........#',
    '#..........................#',
    '#.H...........O......D....X#',
    '#####P##....################',
    '############################'
  ],

  finalOuter: [
    '########################',
    '#......................#',
    '#...........O..C....CGE#',
    '##################...###',
    '#..............###.....#',
    '#......O.......#S#.....#',
    '#...W....CN..D.........#',
    '##################...###',
    '#......................#',
    '#..O...................#',
    '#CH.W..................#',
    '############......LLL###'
  ],

  finalInner: [
    '########################',
    '#......................#',
    '#..................#S#.#',
    '#..............O.......#',
    '#......................#',
    '#.........W.O..........#',
    '#................HDC.CX#',
    '########################'
  ]
};

function weightRoomDef() {
  return {
    label: '断桥前',
    map: MAPS.weight,
    start: { x: 2, y: 8 },
    exits: [{ x: 20, y: 8 }],
    plates: [{ id: 'plate', x: 5, y: 9 }],
    bridges: [
      { id: 'bridge', x: 10, y: 9, w: 4, plate: 'plate', lock: 'rune' }
    ],
    coins: [
      { x: 4, y: 8 },
      { x: 12, y: 4 },
      { x: 16, y: 8 }
    ],
    soulSwitches: [
      { id: 'rune', x: 8, y: 3, mode: 'toggle', state: false, bridge: 'bridge', label: '桥锁魂印' }
    ]
  };
}

function liftUpRoomDef(label) {
  return {
    label: label || '升降井',
    map: MAPS.liftUp,
    start: { x: 2, y: 8 },
    exits: [{ x: 20, y: 3 }],
    lifts: [
      { id: 'lift', x: 14, w: 3, upY: 4, downY: 9, state: false }
    ],
    coins: [
      { x: 6, y: 8 },
      { x: 12, y: 5 },
      { x: 10, y: 3 },
      { x: 18, y: 3 }
    ],
    soulSwitches: [
      { id: 'rune', x: 11, y: 5, mode: 'toggle', state: false, lift: 'lift', label: '升降魂印' }
    ]
  };
}

function forkLobbyDef() {
  return {
    label: '岔路厅',
    map: MAPS.fork,
    start: { x: 16, y: 7 },
    exits: [],
    portals: [
      { x: 2, y: 7, to: 1, label: '左路' },
      { x: 31, y: 7, to: 2, label: '右路' }
    ],
    gates: [
      { id: 'gate-L', x: 9, y: 7, open: false, kind: 'soul' },
      { id: 'gate-R', x: 23, y: 7, open: false, kind: 'soul' }
    ],
    coins: [
      { x: 14, y: 4 },
      { x: 20, y: 4 }
    ],
    soulSwitches: [
      { id: 'sw-L', x: 16, y: 2, mode: 'oneshot', state: false, group: 'fork', gate: 'gate-L', label: '左岔魂印' },
      { id: 'sw-R', x: 18, y: 2, mode: 'oneshot', state: false, group: 'fork', gate: 'gate-R', label: '右岔魂印' }
    ],
    groups: { fork: { resolved: null } }
  };
}

const LEVELS = [
  {
    id: '01',
    name: '各管各的门',
    coinGoal: 3,
    blurb: '回廊的第一道门有两把锁：一把听肉体的，一把听灵魂的。',
    ideas: ['实体拉杆只有肉体能使用', '魂印只在灵魂形态显现'],
    tip: '先拉动实体拉杆。穿过第一扇门后，往高处找发光的魂印。',
    rooms: [
      {
        label: '回廊入口',
        map: MAPS.doors,
        start: { x: 2, y: 7 },
        exits: [{ x: 31, y: 7 }],
        gates: [
          { id: 'gate-body', x: 9, y: 7, open: false, kind: 'body' },
          { id: 'gate-soul', x: 26, y: 7, open: false, kind: 'soul' }
        ],
        levers: [
          { id: 'lever', x: 3, y: 7, mode: 'toggle', state: false, gate: 'gate-body', label: '实体拉杆' }
        ],
        coins: [
          { x: 5, y: 7 },
          { x: 12, y: 6 },
          { x: 20, y: 4 },
          { x: 28, y: 7 }
        ],
        soulSwitches: [
          { id: 'rune', x: 20, y: 3, mode: 'toggle', state: false, gate: 'gate-soul', label: '开门魂印' }
        ]
      }
    ]
  },

  {
    id: '02',
    name: '压住，再锁上',
    coinGoal: 3,
    blurb: '压板能撑起吊桥，可你一起身，桥就会缩回去。得把“现在”留下来。',
    ideas: ['保持型：压板只在受压时生效', '切换型：魂印能把伸出的桥锁住'],
    tip: '站上压板让桥伸出，再切到灵魂。发光的魂印能把桥卡住；断桥上方还藏着一枚金币。',
    rooms: [weightRoomDef()]
  },

  {
    id: '03',
    name: '向上',
    coinGoal: 3,
    blurb: '升降台能带你上下，魂印却在它够不着的高处。先让它下来，再把自己送上去。',
    ideas: ['切换型开关：每触发一次，翻转升降台的目的地', '机关能托着留在原地的肉体移动'],
    tip: '先让灵魂触发魂印，把升降台叫下来。站上去后再触发一次；金币也藏在墙里和高处平台上。',
    rooms: [
      {
        label: '升降井',
        map: MAPS.upDown,
        start: { x: 2, y: 8 },
        exits: [{ x: 20, y: 3 }],
        lifts: [
          { id: 'lift', x: 14, w: 3, upY: 4, downY: 9, state: true }
        ],
        coins: [
          { x: 6, y: 8 },
          { x: 12, y: 5 },
          { x: 10, y: 3 },
          { x: 18, y: 3 }
        ],
        soulSwitches: [
          { id: 'rune', x: 11, y: 5, mode: 'toggle', state: true, lift: 'lift', label: '升降魂印' }
        ]
      }
    ]
  },

  {
    id: '04',
    name: '下楼',
    coinGoal: 3,
    blurb: '这一次，灵魂留在高处，肉体独自下楼。机关没停稳前，谁也不能动。',
    ideas: ['机关运行期间，所有输入都被锁定', '身体被带出范围后，等机关停稳仍可回体'],
    tip: '站上升降台，让灵魂去触发高处魂印。下楼就回不来了——先把金币拿够。',
    rooms: [
      {
        label: '高层',
        map: MAPS.downstairs,
        start: { x: 2, y: 3 },
        exits: [{ x: 22, y: 8 }],
        lifts: [
          { id: 'lift', x: 18, w: 3, upY: 4, downY: 9, state: true }
        ],
        coins: [
          { x: 5, y: 3 },
          { x: 14, y: 3 },
          { x: 18, y: 2 },
          { x: 21, y: 8 }
        ],
        soulSwitches: [
          { id: 'rune', x: 18, y: 1, mode: 'toggle', state: true, lift: 'lift', label: '高处魂印' }
        ]
      }
    ]
  },

  {
    id: '05',
    name: '岔路器',
    coinGoal: 3,
    blurb: '两枚一次性魂印共用一次选择机会。先碰哪一枚，就只能走哪一边。',
    ideas: ['一次性开关：触发后不会恢复', '岔路器：两枚开关只能选一枚'],
    tip: '先收好大厅里的金币，再选左或右。每条支路都备着够用的那一枚。',
    rooms: [
      {
        label: '岔路器',
        map: MAPS.fork,
        start: { x: 16, y: 7 },
        exits: [{ x: 2, y: 7 }, { x: 31, y: 7 }],
        gates: [
          { id: 'gate-L', x: 9, y: 7, open: false, kind: 'soul' },
          { id: 'gate-R', x: 23, y: 7, open: false, kind: 'soul' }
        ],
        coins: [
          { x: 14, y: 4 },
          { x: 20, y: 4 },
          { x: 4, y: 7 },
          { x: 29, y: 7 }
        ],
        soulSwitches: [
          { id: 'sw-L', x: 16, y: 2, mode: 'oneshot', state: false, group: 'fork', gate: 'gate-L', label: '左岔魂印' },
          { id: 'sw-R', x: 18, y: 2, mode: 'oneshot', state: false, group: 'fork', gate: 'gate-R', label: '右岔魂印' }
        ],
        groups: { fork: { resolved: null } }
      }
    ]
  },

  {
    id: '06',
    name: '双路线综合',
    coinGoal: 5,
    blurb: '选一条支线，用两套已经学会的办法完成它。两条路都通向终点，但只能选一条。',
    ideas: ['左路复习：压板 + 桥锁', '右路复习：升降台 + 魂印'],
    tip: '先收好大厅里的两枚金币，再触发岔路器。金币会跟你进入支线。',
    rooms: [
      forkLobbyDef(),
      weightRoomDef(),
      liftUpRoomDef('右路 · 向上')
    ]
  },

  {
    id: '07',
    act: 2,
    name: '三层之间',
    coinGoal: 4,
    blurb: '上、中、下三层被一部电梯串在一起。站上去，再让灵魂按动电梯魂印。',
    ideas: [
      '多层天井：三层地面只能靠电梯往返',
      '电梯魂印：每触发一次，电梯向上移动一层；到顶后回到最底层'
    ],
    tip: '先站上电梯，再切到灵魂触发墙里的电梯魂印。每到一层，记得下来收金币。',
    rooms: [
      {
        label: '三层天井',
        map: MAPS.threeFloors,
        start: { x: 2, y: 10 },
        exits: [{ x: 21, y: 2 }],
        elevators: [
          { id: 'elev', x: 18, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 16, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' }
        ],
        coins: [
          { x: 5, y: 10 },
          { x: 15, y: 10 },
          { x: 6, y: 6 },
          { x: 15, y: 6 },
          { x: 12, y: 2 }
        ]
      }
    ]
  },

  {
    id: '08',
    act: 2,
    name: '镜门',
    coinGoal: 3,
    blurb: '两层回廊由两对镜门相连。传送门只听身体的声音，闸门的魂印却藏在下层墙角。',
    ideas: [
      '实体传送门：人形踏入成对的门环，立刻抵达同色的另一端',
      '灵魂不能使用传送门；传送后要先离开门环，才能再次触发'
    ],
    tip: '从下层镜门到上层，再找另一对镜门去下层右边。让灵魂打开上层闸门后，回上层走到出口。',
    rooms: [
      {
        label: '双镜回廊',
        map: MAPS.mirror,
        start: { x: 2, y: 8 },
        exits: [{ x: 21, y: 3 }],
        warps: [
          { pair: 'A', x: 4, y: 8 },
          { pair: 'A', x: 6, y: 3 },
          { pair: 'B', x: 8, y: 3 },
          { pair: 'B', x: 17, y: 8 }
        ],
        gates: [
          { id: 'gate-top', x: 15, y: 3, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'rune-gate', x: 21, y: 6, mode: 'toggle', state: false, gate: 'gate-top', label: '上层闸魂印' }
        ],
        coins: [
          { x: 3, y: 8 },
          { x: 19, y: 8 },
          { x: 12, y: 3 },
          { x: 20, y: 3 }
        ]
      }
    ]
  },

  {
    id: '09',
    act: 2,
    name: '门中门',
    coinGoal: 4,
    blurb: '外层回廊的出口被闸门封着；而外层里面，还藏着一间只有实体能走进去的内厅。',
    ideas: [
      '嵌套门：人形走进门框会进入内厅；从内厅返回时从门框另一侧出来，外层机关状态全部保留',
      '内厅的归门魂印会直接打开外层的出口闸门'
    ],
    tip: '先打开外层入口闸。进入内厅后，让身体越过内厅的门，再用灵魂靠近最里面的归门魂印。',
    rooms: [
      {
        label: '外层回廊',
        map: MAPS.nestOuter,
        start: { x: 2, y: 6 },
        exits: [{ x: 22, y: 6 }],
        gates: [
          { id: 'gate-entry', x: 12, y: 6, open: false, kind: 'soul' },
          { id: 'gate-exit', x: 20, y: 6, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'rune-entry', x: 8, y: 3, mode: 'toggle', state: false, gate: 'gate-entry', label: '入口魂印' }
        ],
        nestEntrances: [
          { x: 16, y: 6, to: 1, label: '嵌套内厅' }
        ],
        coins: [
          { x: 4, y: 6 },
          { x: 14, y: 6 },
          { x: 21, y: 6 }
        ]
      },
      {
        label: '嵌套内厅',
        nested: true,
        map: MAPS.nestInner,
        start: { x: 8, y: 6 },
        nestExits: [{ x: 2, y: 6 }],
        gates: [
          { id: 'gate-inner', x: 17, y: 6, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'rune-inner', x: 12, y: 2, mode: 'toggle', state: false, gate: 'gate-inner', label: '内厅魂印' },
          { id: 'core', x: 22, y: 2, mode: 'oneshot', state: false, parentGate: 'gate-exit', label: '归门魂印' }
        ],
        coins: [
          { x: 5, y: 6 },
          { x: 15, y: 6 },
          { x: 20, y: 6 }
        ]
      }
    ]
  },

  {
    id: '10',
    act: 2,
    name: '三序之间',
    coinGoal: 3,
    blurb: '三层天井里藏着三枚顺序魂印。必须按 Ⅰ → Ⅱ → Ⅲ 依次点亮；碰错一枚，全部符印都会熄灭。',
    ideas: [
      '顺序符阵：按 Ⅰ → Ⅱ → Ⅲ 依次触发顺序魂印',
      '顺序错误会让全部序印熄灭，重新从 Ⅰ 开始；出口的符阵门只认完整顺序'
    ],
    tip: '看准魂印上面的金点：Ⅰ 在中层，Ⅱ 在底层，Ⅲ 在顶层。电梯每触发一次上行一层，到顶后回到最底层；点亮三枚后，顶层符阵门才会打开。',
    rooms: [
      {
        label: '三序天井',
        map: MAPS.orderFloors,
        start: { x: 2, y: 10 },
        exits: [{ x: 22, y: 2 }],
        elevators: [
          { id: 'elev', x: 18, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        gates: [
          { id: 'gate-seq', x: 21, y: 2, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 16, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' },
          { id: 'seq-I', x: 5, y: 5, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 8, y: 10, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 12, y: 2, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-seq', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        coins: [
          { x: 4, y: 10 },
          { x: 14, y: 10 },
          { x: 8, y: 6 },
          { x: 10, y: 2 }
        ]
      }
    ]
  },

  {
    id: '11',
    act: 2,
    name: '回环核心',
    coinGoal: 5,
    blurb: '镜门绕过了断掉的下层，电梯通往顶层；而核心内室里的二序符阵藏着打开外层闸门的最后一步。',
    ideas: [
      '外层三序符阵 + 内厅二序符阵，两层都必须按正确顺序解开',
      '镜门、三层电梯、嵌套门和归门魂印全部派上用场'
    ],
    tip: '顺序是：底层的 Ⅰ → 镜门到中层 → 中层的 Ⅱ → 进入内厅解二序 → 用核心魂印打开外层闸门 → 坐电梯上顶层 → 顶层的 Ⅲ → 出口。',
    rooms: [
      {
        label: '核心外层',
        map: MAPS.coreOuter,
        start: { x: 2, y: 10 },
        exits: [{ x: 22, y: 2 }],
        elevators: [
          { id: 'elev', x: 18, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        warps: [
          { pair: 'A', x: 4, y: 10 },
          { pair: 'A', x: 4, y: 6 }
        ],
        nestEntrances: [
          { x: 10, y: 6, to: 1, label: '核心内室' }
        ],
        gates: [
          { id: 'gate-mid', x: 13, y: 6, open: false, kind: 'body' },
          { id: 'gate-seq', x: 21, y: 2, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 16, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' },
          { id: 'seq-I', x: 3, y: 9, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 7, y: 5, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 8, y: 2, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-seq', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        coins: [
          { x: 1, y: 10 },
          { x: 9, y: 6 },
          { x: 12, y: 2 },
          { x: 20, y: 2 }
        ]
      },
      {
        label: '核心内室',
        nested: true,
        map: MAPS.coreInner,
        start: { x: 2, y: 6 },
        nestExits: [{ x: 1, y: 6 }],
        gates: [
          { id: 'gate-core', x: 14, y: 6, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'inner-I', x: 5, y: 5, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 1, label: '内厅·Ⅰ序魂印' },
          { id: 'inner-II', x: 10, y: 5, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 2, label: '内厅·Ⅱ序魂印' },
          { id: 'core', x: 20, y: 2, mode: 'oneshot', state: false, parentGate: 'gate-mid', label: '核心魂印' }
        ],
        orderGroups: {
          'inner-seq': { gate: 'gate-core', nodes: ['inner-I', 'inner-II'] }
        },
        coins: [
          { x: 7, y: 6 },
          { x: 12, y: 6 },
          { x: 17, y: 6 }
        ]
      }
    ]
  },

  {
    id: '12',
    act: 3,
    name: '先别过去',
    coinGoal: 3,
    blurb: '回廊里多了一道脚步声。它守着自己的边界来回巡逻，而出口就在你身后。',
    ideas: [
      '巡逻者只在红线边界内往返；人形碰到它，本关立即失败并从头重试',
      '灵魂可以自由穿过巡逻者；它只对实体感兴趣'
    ],
    tip: '先到闸门前，用灵魂碰触上方小室里的魂印，打开巡逻区前的闸门。等巡逻者从拉杆前走过、继续向右时，人形冲进去拉下拉杆，赶在它折回前退到左侧安全处，再回出口。',
    rooms: [
      {
        label: '初巡回廊',
        map: MAPS.patrolBoundary,
        start: { x: 6, y: 8 },
        exits: [{ x: 2, y: 8 }],
        gates: [
          { id: 'gate-exit', x: 4, y: 8, open: false, kind: 'body' },
          { id: 'gate-soul', x: 10, y: 8, open: false, kind: 'soul' }
        ],
        levers: [
          { id: 'lever-exit', x: 17, y: 8, mode: 'toggle', state: false, gate: 'gate-exit', label: '归途拉杆' }
        ],
        soulSwitches: [
          { id: 'rune-gate', x: 12, y: 3, mode: 'toggle', state: false, gate: 'gate-soul', label: '巡逻前闸魂印' }
        ],
        monsters: [
          { id: 'patrol-1', x: 19.5, y: 9, dir: -1, speed: 1.65, minX: 14.5, maxX: 23.5, label: '初巡者' }
        ],
        coins: [
          { x: 8, y: 8 },
          { x: 12, y: 8 },
          { x: 15, y: 6 },
          { x: 18, y: 8 }
        ]
      }
    ]
  },

  {
    id: '13',
    act: 3,
    name: '错峰换乘',
    coinGoal: 3,
    blurb: '这部电梯不只载人。等巡逻者踏上轿厢，把它送往顶层，再把回头路留给自己。',
    ideas: [
      '巡逻者会跟随电梯上下层；只有它站在轿厢上时才会被运走',
      '拉杆在巡逻者尽头的右侧，闸门却在来时的左边：先把它运走，才能拿到拉杆并原路返回'
    ],
    tip: '人形站在左侧安全区，用灵魂碰触电梯魂印。看准巡逻者走到右侧轿厢上时再触发；它被送到顶层后，走廊就空了。拉下最右侧的拉杆，再走回左边出口。',
    rooms: [
      {
        label: '双站夜班',
        map: MAPS.twoStop,
        start: { x: 6, y: 9 },
        exits: [{ x: 2, y: 9 }],
        elevators: [
          { id: 'elev', x: 19, w: 3, stops: [4, 10], index: 1 }
        ],
        gates: [
          { id: 'gate-exit', x: 4, y: 9, open: false, kind: 'body' }
        ],
        levers: [
          { id: 'lever-exit', x: 22, y: 9, mode: 'toggle', state: false, gate: 'gate-exit', label: '归途拉杆' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 11, y: 6, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' }
        ],
        monsters: [
          { id: 'patrol-1', x: 15.5, y: 10, dir: -1, speed: 1.75, minX: 11.5, maxX: 21.4, label: '换乘者' }
        ],
        coins: [
          { x: 8, y: 9 },
          { x: 14, y: 9 },
          { x: 18, y: 9 }
        ]
      }
    ]
  },

  {
    id: '14',
    act: 3,
    name: '镜前折返',
    coinGoal: 4,
    blurb: '巡逻路线穿过了镜门，可巡逻者走到门前的折返线就会回头。它不会踏入门环，人形却要借门环往返。',
    ideas: [
      '巡逻者不能使用镜门；门前的折返线会切断它的巡逻范围',
      '折返线让门环两侧始终留出安全距离；出口仍在起点那侧，闸门要靠对岸拉杆打开'
    ],
    tip: '从下方镜门 A 到上层，进入左侧安全区的 B 镜门，到下层右侧拉下实体拉杆。再踩回 B 返回上层，经 A 回到左边出口。巡逻者被 B 门前的折返线挡在右侧，不会袭击从门环出来的你；想要它巡逻范围内的金币，就让灵魂去取。',
    rooms: [
      {
        label: '镜前折返廊',
        map: MAPS.gateThreeHalf,
        start: { x: 6, y: 8 },
        exits: [{ x: 2, y: 8 }],
        warps: [
          { pair: 'A', x: 4, y: 3 },
          { pair: 'A', x: 8, y: 8 },
          { pair: 'B', x: 9, y: 3 },
          { pair: 'B', x: 18, y: 8 }
        ],
        gates: [
          { id: 'gate-exit', x: 4, y: 8, open: false, kind: 'body' }
        ],
        levers: [
          { id: 'lever-exit', x: 20, y: 8, mode: 'toggle', state: false, gate: 'gate-exit', label: '归途拉杆' }
        ],
        monsters: [
          { id: 'patrol-1', x: 16.5, y: 4, dir: -1, speed: 1.8, minX: 8.5, maxX: 22.5, label: '守门人' }
        ],
        coins: [
          { x: 7, y: 8 },
          { x: 20, y: 8 },
          { x: 21, y: 8 },
          { x: 6, y: 2 },
          { x: 14, y: 3 }
        ]
      }
    ]
  },

  {
    id: '15',
    act: 3,
    name: '窗下无魂',
    coinGoal: 3,
    blurb: '一扇方窗把整层回廊照得透亮。阳光里转不出灵魂，先把两格高的箱子推到窗前，借一片箱影留下它。',
    ideas: [
      '阳光透过方窗照亮整层；被照亮的楼层无法转形为灵魂',
      '箱子高两格、只能被推动；巡逻者遇到箱子会折返。箱影遮住窗子后，灵魂才能离开身体'
    ],
    tip: '把箱子一路推到窗前遮住阳光，再转形成灵魂。灵魂不怕巡逻者，可以穿过箱子去碰右上方的魂印；回体时，左侧出口闸已经打开。',
    rooms: [
      {
        label: '明窗回廊',
        map: MAPS.boxShade,
        start: { x: 3, y: 6 },
        exits: [{ x: 1, y: 6 }],
        gates: [
          { id: 'gate-exit', x: 2, y: 6, open: false, kind: 'body' }
        ],
        soulSwitches: [
          { id: 'rune-gate', x: 14, y: 4, mode: 'toggle', state: false, gate: 'gate-exit', label: '窗后魂印' }
        ],
        monsters: [
          { id: 'patrol-1', x: 17.5, y: 7, dir: -1, speed: 1.6, minX: 8, maxX: 24, label: '巡窗者' }
        ],
        boxes: [
          { id: 'crate-1', x: 5.5, y: 7 }
        ],
        windows: [
          { id: 'window-1', x: 10, y: 5 }
        ],
        coins: [
          { x: 4, y: 6 },
          { x: 8, y: 6 },
          { x: 13, y: 4 }
        ]
      }
    ]
  },

  {
    id: '16',
    act: 3,
    name: '落箱成桥',
    coinGoal: 3,
    blurb: '断口有两格深。把两格高的箱子推下去，它恰好与地面齐平；拉杆在巡逻者身后，桥的那头还得再走回来。',
    ideas: [
      '箱子只能推动；被推离地面会落下。落进两格深的坑，箱顶正好与路面齐平，变成可通行的桥',
      '先填坑过桥，再等巡逻者走过拉杆朝右远去时拉下它，赶在它折回前退回桥边，最后原路返回出口'
    ],
    tip: '把箱子一路推到断口上，松手等它落稳，再踏过箱顶。过桥后等巡逻者从拉杆前走过、继续朝右时，冲进去拉下拉杆，赶在它折回前退回桥边，再原路回到左侧出口。',
    rooms: [
      {
        label: '落箱断桥',
        map: MAPS.bridgePit,
        start: { x: 3, y: 4 },
        exits: [{ x: 1, y: 4 }],
        gates: [
          { id: 'gate-exit', x: 2, y: 4, open: false, kind: 'body' }
        ],
        levers: [
          { id: 'lever-exit', x: 19, y: 4, mode: 'toggle', state: false, gate: 'gate-exit', label: '对岸拉杆' }
        ],
        monsters: [
          { id: 'patrol-1', x: 20.5, y: 5, dir: -1, speed: 1.7, minX: 16, maxX: 24, label: '守桥者' }
        ],
        boxes: [
          { id: 'crate-1', x: 7.5, y: 5 }
        ],
        coins: [
          { x: 4, y: 4 },
          { x: 8, y: 4 },
          { x: 14, y: 4 },
          { x: 19, y: 4 }
        ]
      }
    ]
  },

  {
    id: '17',
    act: 3,
    name: '末班归途',
    coinGoal: 4,
    blurb: '两名巡逻者、一部两站电梯、三对镜门。把底层走廊清空，再沿着来路一步步走回去。',
    ideas: [
      '把底层巡逻者送上电梯，关进顶层封闭轿厢；只有清空走廊，才够得到最右侧的拉杆',
      'C 镜门绕过上层巡逻者，B 镜门前的折返线护住两端门环；路线是 A → C → B → B → C → A'
    ],
    tip: '先经 A 上顶层，在左侧安全处用灵魂反复触发电梯魂印：等底层巡逻者踏上右侧轿厢时，把它送往顶层。再进 C 镜门到右上，从 B 下到底层；拉尽头的拉杆后，原路穿过 B、C 与 A 回到起点出口。',
    rooms: [
      {
        label: '末班归途',
        map: MAPS.homecoming,
        start: { x: 5, y: 10 },
        exits: [{ x: 1, y: 10 }],
        elevators: [
          { id: 'elev', x: 25, w: 3, stops: [4, 11], index: 1 }
        ],
        warps: [
          { pair: 'A', x: 3, y: 3 },
          { pair: 'A', x: 6, y: 10 },
          { pair: 'B', x: 17, y: 3 },
          { pair: 'B', x: 17, y: 10 },
          { pair: 'C', x: 5, y: 3 },
          { pair: 'C', x: 20, y: 3 }
        ],
        gates: [
          { id: 'gate-exit', x: 3, y: 10, open: false, kind: 'body' }
        ],
        levers: [
          { id: 'lever-exit', x: 28, y: 10, mode: 'toggle', state: false, gate: 'gate-exit', label: '归途拉杆' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 8, y: 6, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' }
        ],
        monsters: [
          { id: 'patrol-lower', x: 24.5, y: 11, dir: -1, speed: 1.8, minX: 20, maxX: 27.5, label: '下层巡逻者' },
          { id: 'patrol-upper', x: 11.5, y: 4, dir: 1, speed: 1.7, minX: 4, maxX: 22.5, label: '上层巡逻者' }
        ],
        coins: [
          { x: 4, y: 10 },
          { x: 7, y: 2 },
          { x: 12, y: 3 },
          { x: 18, y: 10 },
          { x: 26, y: 10 }
        ]
      }
    ]
  },

  /* ==========================================================
     ACT IV · 合流（综合关）
     From here on a level opens with only one sentence, its entry
     buttons and its clear condition. There are no tips or rule
     cards on this act's opening screen.
     ========================================================== */

  {
    id: '18',
    act: 4,
    name: '余温',
    coinGoal: 4,
    blurb: '压板锁住旧桥，升降井把这一课送往高处。',
    rooms: [
      {
        label: '余温升降井',
        map: MAPS.warmWell,
        start: { x: 2, y: 8 },
        exits: [{ x: 28, y: 3 }],
        plates: [{ id: 'plate', x: 6, y: 9 }],
        bridges: [
          { id: 'bridge', x: 10, y: 9, w: 4, plate: 'plate', lock: 'rune-bridge' }
        ],
        lifts: [
          { id: 'lift', x: 24, w: 3, upY: 4, downY: 9, state: false }
        ],
        soulSwitches: [
          { id: 'rune-bridge', x: 11, y: 5, mode: 'toggle', state: false, bridge: 'bridge', label: '桥锁魂印' },
          { id: 'lift-rune', x: 20, y: 5, mode: 'toggle', state: false, lift: 'lift', label: '升降魂印' }
        ],
        coins: [
          { x: 3, y: 8 },
          { x: 8, y: 5 },
          { x: 15, y: 8 },
          { x: 22, y: 3 },
          { x: 27, y: 8 }
        ]
      }
    ]
  },

  {
    id: '19',
    act: 4,
    name: '熄灯的顺序',
    coinGoal: 3,
    blurb: '电梯往返三层，先把中层的窗光熄掉，再按顺序点亮三枚魂印。',
    rooms: [
      {
        label: '暗序天井',
        map: MAPS.lampOrderFloors,
        start: { x: 2, y: 10 },
        exits: [{ x: 22, y: 2 }],
        elevators: [
          { id: 'elev', x: 18, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        gates: [
          { id: 'gate-seq', x: 21, y: 2, open: false, kind: 'soul' }
        ],
        boxes: [
          { id: 'crate-1', x: 14.5, y: 7 }
        ],
        windows: [
          { id: 'window-1', x: 11, y: 5 }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 16, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' },
          { id: 'seq-I', x: 7, y: 5, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 8, y: 10, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 12, y: 2, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-seq', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        coins: [
          { x: 4, y: 10 },
          { x: 14, y: 10 },
          { x: 8, y: 6 },
          { x: 10, y: 2 }
        ]
      }
    ]
  },

  {
    id: '20',
    act: 4,
    name: '镜窗双印',
    coinGoal: 4,
    blurb: '镜门背后的亮窗与两枚魂印，要借箱影和次序解开。',
    rooms: [
      {
        label: '镜窗回廊',
        map: MAPS.mirrorWindow,
        start: { x: 2, y: 8 },
        exits: [{ x: 8, y: 8 }],
        warps: [
          { pair: 'A', x: 5, y: 8 },
          { pair: 'A', x: 5, y: 3 }
        ],
        gates: [
          { id: 'gate-exit', x: 7, y: 8, open: false, kind: 'soul' }
        ],
        boxes: [
          { id: 'crate-1', x: 10.5, y: 4 }
        ],
        windows: [
          { id: 'window-1', x: 14, y: 2 }
        ],
        soulSwitches: [
          { id: 'seq-I', x: 8, y: 3, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 18, y: 3, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-exit', nodes: ['seq-I', 'seq-II'] }
        },
        coins: [
          { x: 2, y: 8 },
          { x: 3, y: 8 },
          { x: 6, y: 3 },
          { x: 12, y: 3 },
          { x: 17, y: 3 }
        ]
      }
    ]
  },

  {
    id: '21',
    act: 4,
    name: '借影成桥',
    coinGoal: 4,
    blurb: '同一只箱子，先遮住日光，再落进深坑成为桥。',
    rooms: [
      {
        label: '借影回廊',
        map: MAPS.shadowBridge,
        start: { x: 3, y: 6 },
        exits: [{ x: 1, y: 6 }],
        gates: [
          { id: 'gate-exit', x: 2, y: 6, open: false, kind: 'body' },
          { id: 'gate-soul', x: 16, y: 6, open: false, kind: 'soul' }
        ],
        levers: [
          { id: 'lever-exit', x: 20, y: 6, mode: 'toggle', state: false, gate: 'gate-exit', label: '对岸拉杆' }
        ],
        boxes: [
          { id: 'crate-1', x: 7.5, y: 7 }
        ],
        windows: [
          { id: 'window-1', x: 10, y: 5 }
        ],
        soulSwitches: [
          { id: 'rune-gate', x: 14, y: 4, mode: 'toggle', state: false, gate: 'gate-soul', label: '前路魂印' }
        ],
        monsters: [
          { id: 'patrol-1', x: 22.5, y: 7, dir: -1, speed: 1.55, minX: 17.5, maxX: 25.5, label: '守桥者' }
        ],
        coins: [
          { x: 4, y: 6 },
          { x: 8, y: 5 },
          { x: 14, y: 6 },
          { x: 15, y: 6 },
          { x: 24, y: 6 }
        ]
      }
    ]
  },

  {
    id: '22',
    act: 4,
    name: '镜间三序',
    coinGoal: 4,
    blurb: '巡逻者夹在镜门之间，三枚顺序魂印只能靠灵魂穿过去点亮。',
    rooms: [
      {
        label: '两界镜廊',
        map: MAPS.mirrorOrder,
        start: { x: 3, y: 9 },
        exits: [{ x: 24, y: 9 }],
        warps: [
          { pair: 'A', x: 2, y: 9 },
          { pair: 'A', x: 2, y: 3 },
          { pair: 'B', x: 20, y: 9 },
          { pair: 'B', x: 23, y: 3 }
        ],
        gates: [
          { id: 'gate-exit', x: 23, y: 9, open: false, kind: 'soul' }
        ],
        monsters: [
          { id: 'patrol-1', x: 15, y: 4, dir: -1, speed: 1.6, minX: 1, maxX: 26, label: '守序者' }
        ],
        soulSwitches: [
          { id: 'seq-I', x: 6, y: 9, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 10, y: 3, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 21, y: 3, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-exit', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        coins: [
          { x: 4, y: 9 },
          { x: 14, y: 9 },
          { x: 18, y: 9 },
          { x: 4, y: 3 },
          { x: 25, y: 3 }
        ]
      }
    ]
  },

  {
    id: '23',
    act: 4,
    name: '门内暗窗',
    coinGoal: 4,
    blurb: '嵌套内厅先要熄窗、排双序，才能借归门魂印打开外层出口。',
    rooms: [
      {
        label: '暗窗外厅',
        map: MAPS.darkNestOuter,
        start: { x: 2, y: 5 },
        exits: [{ x: 25, y: 5 }],
        gates: [
          { id: 'gate-entry', x: 10, y: 5, open: false, kind: 'body' },
          { id: 'gate-exit', x: 24, y: 5, open: false, kind: 'soul' }
        ],
        levers: [
          { id: 'lever-entry', x: 8, y: 5, mode: 'toggle', state: false, gate: 'gate-entry', label: '内厅闸拉杆' }
        ],
        nestEntrances: [
          { x: 18, y: 5, to: 1, label: '暗窗内厅' }
        ],
        coins: [
          { x: 4, y: 5 },
          { x: 14, y: 5 },
          { x: 21, y: 5 }
        ]
      },
      {
        label: '暗窗内厅',
        nested: true,
        map: MAPS.darkNestInner,
        start: { x: 4, y: 6 },
        nestExits: [{ x: 1, y: 6 }],
        gates: [
          { id: 'gate-inner', x: 3, y: 6, open: false, kind: 'soul' }
        ],
        boxes: [
          { id: 'crate-1', x: 6.5, y: 7 }
        ],
        windows: [
          { id: 'window-1', x: 9, y: 5 }
        ],
        soulSwitches: [
          { id: 'inner-I', x: 6, y: 5, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 1, label: '内厅·Ⅰ序魂印' },
          { id: 'inner-II', x: 7, y: 3, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 2, label: '内厅·Ⅱ序魂印' },
          { id: 'core', x: 2, y: 3, mode: 'oneshot', state: false, parentGate: 'gate-exit', label: '归门魂印' }
        ],
        orderGroups: {
          'inner-seq': { gate: 'gate-inner', nodes: ['inner-I', 'inner-II'] }
        },
        coins: [
          { x: 5, y: 6 },
          { x: 13, y: 6 }
        ]
      }
    ]
  },

  {
    id: '24',
    act: 4,
    name: '夜班调离',
    coinGoal: 4,
    blurb: '把巡逻者送上顶层，再把空轿厢叫回底层，才够得到拉杆。',
    rooms: [
      {
        label: '夜班换乘站',
        map: MAPS.nightShift,
        start: { x: 3, y: 3 },
        exits: [{ x: 6, y: 3 }],
        warps: [
          { pair: 'A', x: 1, y: 3 },
          { pair: 'A', x: 1, y: 9 }
        ],
        elevators: [
          { id: 'elev', x: 20, w: 3, stops: [4, 10], index: 1 }
        ],
        gates: [
          { id: 'gate-exit', x: 5, y: 3, open: false, kind: 'body' }
        ],
        levers: [
          { id: 'lever-exit', x: 27, y: 9, mode: 'toggle', state: false, gate: 'gate-exit', label: '归途拉杆' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 4, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' }
        ],
        monsters: [
          {
            id: 'patrol-1', x: 26.5, y: 10, dir: 1, speed: 1.55, minX: 8, maxX: 28, label: '夜班巡逻者',
            bounds: [
              { y: 4, minX: 12, maxX: 28 },
              { y: 10, minX: 8, maxX: 28 }
            ]
          }
        ],
        coins: [
          { x: 2, y: 3 },
          { x: 4, y: 3 },
          { x: 5, y: 9 },
          { x: 15, y: 9 },
          { x: 26, y: 9 }
        ]
      }
    ]
  },

  {
    id: '25',
    act: 4,
    name: '升降之序',
    coinGoal: 4,
    blurb: '压板锁桥、升降井与镜门接力，只为把三枚魂印按序点亮。',
    rooms: [
      {
        label: '课表升降井',
        map: MAPS.bridgeSchedule,
        start: { x: 2, y: 8 },
        exits: [{ x: 28, y: 3 }],
        plates: [{ id: 'plate', x: 6, y: 9 }],
        bridges: [
          { id: 'bridge', x: 10, y: 9, w: 4, plate: 'plate', lock: 'rune-bridge' }
        ],
        lifts: [
          { id: 'lift', x: 24, w: 3, upY: 4, downY: 9, state: false }
        ],
        warps: [
          { pair: 'A', x: 17, y: 3 },
          { pair: 'A', x: 28, y: 8 }
        ],
        gates: [
          { id: 'gate-exit', x: 27, y: 3, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'rune-bridge', x: 10, y: 5, mode: 'toggle', state: false, bridge: 'bridge', label: '桥锁魂印' },
          { id: 'lift-rune', x: 21, y: 6, mode: 'toggle', state: false, lift: 'lift', label: '升降魂印' },
          { id: 'seq-I', x: 4, y: 8, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 20, y: 3, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 27, y: 8, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-exit', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        coins: [
          { x: 3, y: 8 },
          { x: 8, y: 8 },
          { x: 15, y: 8 },
          { x: 22, y: 3 },
          { x: 26, y: 8 }
        ]
      }
    ]
  },

  {
    id: '26',
    act: 4,
    name: '井中内厅',
    coinGoal: 4,
    blurb: '外层靠拉杆与电梯，内层靠压板吊桥、双序与归门魂印。',
    rooms: [
      {
        label: '三层外厅',
        map: MAPS.nestOuterThree,
        start: { x: 2, y: 10 },
        exits: [{ x: 28, y: 2 }],
        elevators: [
          { id: 'elev', x: 23, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        gates: [
          { id: 'gate-entry', x: 9, y: 10, open: false, kind: 'body' },
          { id: 'gate-exit', x: 27, y: 2, open: false, kind: 'soul' }
        ],
        levers: [
          { id: 'lever-entry', x: 5, y: 10, mode: 'toggle', state: false, gate: 'gate-entry', label: '内厅闸拉杆' }
        ],
        nestEntrances: [
          { x: 17, y: 10, to: 1, label: '压桥内厅' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 21, y: 6, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' }
        ],
        coins: [
          { x: 3, y: 10 },
          { x: 13, y: 10 },
          { x: 28, y: 6 }
        ]
      },
      {
        label: '压桥内厅',
        nested: true,
        map: MAPS.nestedBridgeInner,
        start: { x: 2, y: 7 },
        nestExits: [{ x: 26, y: 7 }],
        plates: [{ id: 'plate', x: 5, y: 8 }],
        bridges: [
          { id: 'bridge', x: 8, y: 8, w: 4, plate: 'plate', lock: 'rune-bridge' }
        ],
        gates: [
          { id: 'gate-inner', x: 21, y: 7, open: false, kind: 'soul' }
        ],
        soulSwitches: [
          { id: 'rune-bridge', x: 9, y: 4, mode: 'toggle', state: false, bridge: 'bridge', label: '桥锁魂印' },
          { id: 'inner-I', x: 14, y: 7, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 1, label: '内厅·Ⅰ序魂印' },
          { id: 'inner-II', x: 18, y: 5, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 2, label: '内厅·Ⅱ序魂印' },
          { id: 'core', x: 24, y: 4, mode: 'oneshot', state: false, parentGate: 'gate-exit', label: '归门魂印' }
        ],
        orderGroups: {
          'inner-seq': { gate: 'gate-inner', nodes: ['inner-I', 'inner-II'] }
        },
        coins: [
          { x: 4, y: 7 },
          { x: 13, y: 7 }
        ]
      }
    ]
  },

  {
    id: '27',
    act: 4,
    name: '万象归门',
    coinGoal: 5,
    blurb: '让镜门、电梯、巡逻者、暗窗与两套符阵，在最后一间回廊里合流。',
    rooms: [
      {
        label: '万象外层',
        map: MAPS.finalOuter,
        start: { x: 2, y: 10 },
        exits: [{ x: 22, y: 2 }],
        elevators: [
          { id: 'elev', x: 18, w: 3, stops: [3, 7, 11], index: 2 }
        ],
        warps: [
          { pair: 'A', x: 4, y: 10 },
          { pair: 'A', x: 4, y: 6 }
        ],
        gates: [
          { id: 'gate-mid', x: 13, y: 6, open: false, kind: 'body' },
          { id: 'gate-seq', x: 21, y: 2, open: false, kind: 'soul' }
        ],
        nestEntrances: [
          { x: 10, y: 6, to: 1, label: '微光内室' }
        ],
        soulSwitches: [
          { id: 'elev-rune', x: 16, y: 5, mode: 'toggle', state: false, elevator: 'elev', step: -1, wrap: true, label: '电梯魂印' },
          { id: 'seq-I', x: 3, y: 9, mode: 'toggle', state: false, orderGroup: 'seq', order: 1, label: 'Ⅰ序魂印' },
          { id: 'seq-II', x: 7, y: 5, mode: 'toggle', state: false, orderGroup: 'seq', order: 2, label: 'Ⅱ序魂印' },
          { id: 'seq-III', x: 12, y: 2, mode: 'toggle', state: false, orderGroup: 'seq', order: 3, label: 'Ⅲ序魂印' }
        ],
        orderGroups: {
          seq: { gate: 'gate-seq', nodes: ['seq-I', 'seq-II', 'seq-III'] }
        },
        monsters: [
          { id: 'patrol-top', x: 10, y: 3, dir: 1, speed: 1.45, minX: 4, maxX: 15, label: '终巡者' }
        ],
        coins: [
          { x: 1, y: 10 },
          { x: 9, y: 6 },
          { x: 15, y: 2 },
          { x: 20, y: 2 }
        ]
      },
      {
        label: '微光内室',
        nested: true,
        map: MAPS.finalInner,
        start: { x: 17, y: 6 },
        nestExits: [{ x: 22, y: 6 }],
        gates: [
          { id: 'gate-core', x: 18, y: 6, open: false, kind: 'soul' }
        ],
        boxes: [
          { id: 'crate-1', x: 15.5, y: 7 }
        ],
        windows: [
          { id: 'window-1', x: 10, y: 5 }
        ],
        soulSwitches: [
          { id: 'inner-I', x: 12, y: 5, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 1, label: '内厅·Ⅰ序魂印' },
          { id: 'inner-II', x: 15, y: 3, mode: 'toggle', state: false, orderGroup: 'inner-seq', order: 2, label: '内厅·Ⅱ序魂印' },
          { id: 'core', x: 20, y: 2, mode: 'oneshot', state: false, parentGate: 'gate-mid', label: '归门魂印' }
        ],
        orderGroups: {
          'inner-seq': { gate: 'gate-core', nodes: ['inner-I', 'inner-II'] }
        },
        coins: [
          { x: 19, y: 6 },
          { x: 21, y: 6 }
        ]
      }
    ]
  }
];

LEVELS[5].rooms[1].label = '左路 · 桥与锁';
LEVELS[5].rooms[1].exits = [{ x: 20, y: 8 }];
LEVELS[5].rooms[2].exits = [{ x: 20, y: 3 }];
for (let actOneIndex = 0; actOneIndex < 6; actOneIndex += 1) LEVELS[actOneIndex].act = 1;

/* The first three acts are lessons. Each tutorial level lists the actual
   controls and their local purpose; Act IV and later acts do not use these. */
const LESSON_OPS = {
  '01': [
    { keys: ['←', '→'], text: '人形行走（贴地、不会跳）' },
    { keys: ['F'], text: '转形：人形 ⇄ 灵魂' },
    { keys: ['空格'], text: '靠近后使用技能：拉杆 / 魂印' },
    { keys: ['↑', '↓'], text: '灵魂四向穿行，可穿墙（6 格内）' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '02': [
    { keys: ['←', '→'], text: '走上压板，让断桥伸出' },
    { keys: ['F'], text: '让肉体留在压板上，灵魂离体' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂飞向桥锁魂印' },
    { keys: ['空格'], text: '触发魂印，锁住吊桥' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '03': [
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['↑', '↓', '←', '→'], text: '飞向升降魂印' },
    { keys: ['空格'], text: '触发魂印：升降台换向' },
    { keys: ['←', '→'], text: '人形走上或走下平台' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '04': [
    { keys: ['←', '→'], text: '站上高层升降台' },
    { keys: ['F'], text: '离体去找高处魂印' },
    { keys: ['空格'], text: '触发魂印；机关运行期间所有输入锁定' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '05': [
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['↑', '↓', '←', '→'], text: '四向穿行' },
    { keys: ['空格'], text: '二选一：两枚一次性魂印共用一次机会' },
    { keys: ['←', '→'], text: '选左路或右路；由你决定' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '06': [
    { keys: ['F'], text: '转形' },
    { keys: ['←', '→'], text: '行走 / 走入支线' },
    { keys: ['空格'], text: '使用机关：拉杆 / 魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂穿行' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '07': [
    { keys: ['←', '→'], text: '踏上电梯轿厢，往左可下轿' },
    { keys: ['F'], text: '站定后离体去碰电梯魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂飞向墙中的魂印' },
    { keys: ['空格'], text: '触发电梯魂印：上行一层，到顶回底层' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '08': [
    { keys: ['←', '→'], text: '人形走入镜门，同色门环互相传送' },
    { keys: ['F'], text: '转形成灵魂（灵魂不能使用镜门）' },
    { keys: ['空格'], text: '触发上层闸门魂印' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '09': [
    { keys: ['←', '→'], text: '人形走入嵌套门' },
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['空格'], text: '触碰内厅魂印或归门魂印' },
    { keys: ['←', '→'], text: '走回返回门，回到外层' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '10': [
    { keys: ['←', '→'], text: '踏上电梯，按需走离或留在轿厢上' },
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['空格'], text: '触发电梯魂印或顺序魂印（从 Ⅰ 开始）' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂四向穿行' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '11': [
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['←', '→'], text: '走入镜门与嵌套门' },
    { keys: ['空格'], text: '触发魂印、电梯与归门魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂四向穿行' },
    { keys: ['R'], text: '重试本房间' }
  ],
  '12': [
    { keys: ['←', '→'], text: '人形行走；接触巡逻者会立刻失败' },
    { keys: ['F'], text: '转形成灵魂（灵魂可安全穿过巡逻者）' },
    { keys: ['空格'], text: '使用实体拉杆或魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂穿行到巡逻区内侧' },
    { keys: ['R'], text: '失败后从本关起点重来' }
  ],
  '13': [
    { keys: ['←', '→'], text: '停在安全区，观察巡逻者踏上轿厢' },
    { keys: ['F'], text: '转形成灵魂' },
    { keys: ['空格'], text: '等它站上轿厢后，触发电梯魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂四向穿行' },
    { keys: ['R'], text: '重试本关' }
  ],
  '14': [
    { keys: ['←', '→'], text: '人形走入同色镜门往返' },
    { keys: ['F'], text: '转形成灵魂；灵魂不会触发镜门' },
    { keys: ['空格'], text: '拉下拉杆或触发魂印' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂四向穿行' },
    { keys: ['R'], text: '重试本关' }
  ],
  '15': [
    { keys: ['←', '→'], text: '持续按住方向键，推动两格高的箱子' },
    { keys: ['F'], text: '熄光后才能转形成灵魂' },
    { keys: ['空格'], text: '触发魂印或拉杆；实体开关只认人形' },
    { keys: ['R'], text: '推错箱子时重试本关' }
  ],
  '16': [
    { keys: ['←', '→'], text: '把箱子推入断口，松手等它落稳成桥' },
    { keys: ['F'], text: '转形成灵魂，观察巡逻者' },
    { keys: ['空格'], text: '当它向右走时拉下拉杆' },
    { keys: ['R'], text: '重试本关' }
  ],
  '17': [
    { keys: ['←', '→'], text: '踏入门环；传送后先离开，才能再次使用' },
    { keys: ['F'], text: '转形成灵魂，可安全穿过巡逻者' },
    { keys: ['空格'], text: '触发电梯魂印或使用拉杆' },
    { keys: ['↑', '↓', '←', '→'], text: '灵魂四向穿行' },
    { keys: ['R'], text: '失败或推错时重试本关' }
  ]
};

for (const tutorialLevel of LEVELS) {
  if ((tutorialLevel.act || 1) <= 3) tutorialLevel.ops = LESSON_OPS[tutorialLevel.id] || [];
}
