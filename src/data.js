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
  }
];

LEVELS[5].rooms[1].label = '左路 · 桥与锁';
LEVELS[5].rooms[1].exits = [{ x: 20, y: 8 }];
LEVELS[5].rooms[2].exits = [{ x: 20, y: 3 }];
