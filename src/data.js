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

const ACTS = [
  {
    id: 1,
    label: '第一幕',
    name: '觉醒',
    blurb: '两扇门，两种形态，一条被分开的回廊。'
  },
  {
    id: 2,
    label: '第二幕',
    name: '层间',
    blurb: '多层天井、嵌套内厅、镜门与三序符阵，把「先做什么」变成谜题。'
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
      '嵌套门：人形走进门框会进入内厅；回到外层时，外层的机关状态全部保留',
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
  }
];

LEVELS[5].rooms[1].label = '左路 · 桥与锁';
LEVELS[5].rooms[1].exits = [{ x: 20, y: 8 }];
LEVELS[5].rooms[2].exits = [{ x: 20, y: 3 }];
for (let actOneIndex = 0; actOneIndex < 6; actOneIndex += 1) LEVELS[actOneIndex].act = 1;
