# 关卡文件

这个目录里**每个 `NN.json` 就是一个关卡**，build 会自动扫描、校验并全部嵌入最终 HTML。
不需要改 `build.mjs`、引擎或 UI，也不需要在别处登记关卡。

## 三步新增一关

1. 复制一个最接近的关卡文件，改文件名和 `"id"`，两者必须一致（例如 `28.json` ↔ `"id": "28"`）。
2. 把 `"act"` 设成 `src/acts.json` 里某一幕的 `id`。新幕直接往 `acts.json` 追加对象，
   不需要改代码；标题、选关标签、关卡计数、存档长度都由数据驱动。
3. 运行校验并构建：

   ```powershell
   node tools/validate-content.mjs
   node build.mjs
   ```

游戏内顺序是「`acts.json` 中幕的顺序 → `id` 的数字大小」。也可以只改现有文件来调整关卡。
文件名不必补零，但 `id` 必须是数字字符串；`act` 必须是整数。

## 一个可运行的最小综合关

```json
{
  "id": "28",
  "act": 4,
  "name": "新回廊",
  "coinGoal": 2,
  "blurb": "一句话描述这一关。",
  "rooms": [
    {
      "label": "回廊",
      "map": [
        "################",
        "#..............#",
        "#..............#",
        "#..H........E..#",
        "################"
      ],
      "start": { "x": 3, "y": 3 },
      "exits": [{ "x": 12, "y": 3 }],
      "coins": [{ "x": 7, "y": 3 }, { "x": 10, "y": 3 }]
    }
  ]
}
```

- `map` 只把 `#` 当作实心地形；`H`、`E`、`S` 等字母在载入时都变成空气，只是给设计者看的标注。
  真正决定出生点、出口、金币和机关位置的是结构化字段。
- `start` 是身体所在格（脚下一格应为 `#`）；`exits`、`coins` 都用 0 起始的格子坐标。
- 每行地图必须等宽；格式错误、坐标越界、id 重复、机关引用不存在的目标都会被 `content.mjs`
  报出来并阻止构建。

## 字段速查

| 字段 | 说明 |
| --- | --- |
| `id` / `act` / `name` / `blurb` / `coinGoal` / `rooms` | 必填。`coinGoal` 不能超过全关金币总数。 |
| `ops` / `ideas` / `tip` | **教学幕**（`acts.json` 中 `tutorial: true`）必填；`ops` 是 `{ "keys": ["←"], "text": "..." }` 数组。综合幕不需要。 |
| `rooms[i].label` / `map` / `start` / `exits` | 房间必填。一个关卡可以有多个房间。 |
| `gates` / `levers` / `soulSwitches` | 闸门 / 实体拉杆 / 灵魂魂印，各自带唯一 `id`。 |
| `plates` / `bridges` | 压板与吊桥；桥的 `plate`、`lock` 分别引用压板、魂印 id。 |
| `lifts` / `elevators` | 升降台与多层电梯；`elevator.stops` 至少两个停靠层。 |
| `warps` / `portals` | 成对镜门（同一 `pair` 恰好两个）/ 通往其他房间的传送门（`to` 是房间下标）。 |
| `nestEntrances` / `nestExits` | 嵌套门入口与返回门；内厅房间写 `"nested": true`，入口的 `to` 是内厅下标。 |
| `orderGroups` / `groups` | 顺序符阵（按 `order` 递增的 `nodes`）与一次性互斥组。 |
| `monsters` / `boxes` / `windows` | 巡逻者、两格高箱子、方窗；可选 `monsters[].bounds` 指定逐层巡逻边界。 |

机关与魂印的目标引用：`levers[].gate`、`soulSwitches[].gate/lift/elevator/bridge/group/orderGroup`、
`orderGroups.<name>.gate/nodes`、`bridges[].plate/lock`；嵌套内厅的 `parentGate` 可以引用同关
其他房间的闸门。完整校验逻辑在 `tools/content.mjs`，报错会带文件名与字段路径。

## 注意

- 当前存档按关卡在排序结果中的位置记录。把新关追加到末尾或新幕不会影响老存档；插入已有幕
  中间会让后面的关卡下标后移，旧存档可能错位。
- 引擎规则常量（`RANGE`、`BOX_H`、`WINDOW_BLOCK_COVERAGE` 等）在 `src/engine/core.js` 顶部，
  和关卡数据无关。机制说明见根目录 `README.md`。
