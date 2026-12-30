// Content loading + validation for Soulbound.
//
// Every level is one standalone JSON file in src/levels/. The build discovers
// those files automatically (there is no central level list to maintain) and
// validates them here so a typo in a level fails the build with a clear message
// instead of producing a broken game.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export class ContentError extends Error {
  constructor(errors) {
    super(`关卡内容校验失败（${errors.length} 项）：\n  - ${errors.join('\n  - ')}`);
    this.name = 'ContentError';
    this.errors = errors;
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isInt(value) {
  return Number.isInteger(value);
}

function isNum(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Read src/acts.json and every src/levels/*.json file.
 * Returns the content object that build.mjs embeds into the final HTML.
 */
export async function loadContent(root) {
  const actsPath = join(root, 'src', 'acts.json');
  const levelsDir = join(root, 'src', 'levels');
  const errors = [];

  let acts;
  try {
    acts = JSON.parse(await readFile(actsPath, 'utf8'));
  } catch (error) {
    throw new ContentError([`无法读取 src/acts.json：${error.message}`]);
  }

  let entries;
  try {
    entries = (await readdir(levelsDir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    throw new ContentError([`无法读取 src/levels/：${error.message}`]);
  }
  if (entries.length === 0) throw new ContentError(['src/levels/ 中没有任何关卡 JSON 文件']);

  const levels = [];
  const sources = new Map();
  for (const name of entries) {
    const where = `src/levels/${name}`;
    let level;
    try {
      level = JSON.parse(await readFile(join(levelsDir, name), 'utf8'));
    } catch (error) {
      errors.push(`${where}: JSON 无法解析（${error.message}）`);
      continue;
    }
    if (!isObject(level)) {
      errors.push(`${where}: 顶层必须是一个对象`);
      continue;
    }
    const stem = name.slice(0, -'.json'.length);
    if (typeof level.id === 'string' && level.id !== stem) {
      errors.push(`${where}: id "${level.id}" 与文件名 "${stem}" 不一致`);
    }
    if (typeof level.id === 'string' && /^\d+$/.test(level.id)
      && levels.some((item) => typeof item.id === 'string' && /^\d+$/.test(item.id)
        && Number(item.id) === Number(level.id))) {
      errors.push(`${where}: 关卡 id "${level.id}" 重复`);
      continue;
    }
    levels.push(level);
    sources.set(level, where);
  }

  errors.push(...validateContent({ acts, levels }, sources));
  if (errors.length) throw new ContentError(errors);

  const actOrder = new Map(acts.map((act, index) => [act.id, index]));
  levels.sort((a, b) => (
    (actOrder.get(a.act) - actOrder.get(b.act)) || (Number(a.id) - Number(b.id))
  ));

  return { acts, levels };
}

/**
 * Validate a content object ({ acts, levels }). Returns an array of human
 * readable error strings (empty when the content is valid).
 * `sources` optionally maps level objects to their source file for messages.
 */
export function validateContent(content, sources = new Map()) {
  const errors = [];
  const { acts, levels } = content || {};

  const fail = (level, message) => {
    const where = level ? (sources.get(level) || `关卡 ${level.id ?? '(无 id)'}`) : 'src/acts.json';
    errors.push(`${where}: ${message}`);
  };

  if (!Array.isArray(acts) || acts.length === 0) {
    errors.push('src/acts.json: 必须是非空数组');
    return errors;
  }
  if (!Array.isArray(levels) || levels.length === 0) {
    errors.push('src/levels/: 至少需要一个关卡');
    return errors;
  }

  const actIds = new Set();
  const actById = new Map();
  acts.forEach((act, index) => {
    const at = `src/acts.json[${index}]`;
    if (!isObject(act)) {
      errors.push(`${at}: 必须是对象`);
      return;
    }
    if (!isInt(act.id) || act.id < 1) errors.push(`${at}: id 必须是正整数`);
    else if (actIds.has(act.id)) errors.push(`${at}: 幕 id ${act.id} 重复`);
    else {
      actIds.add(act.id);
      actById.set(act.id, act);
    }
    for (const field of ['label', 'name', 'blurb']) {
      if (!nonEmptyString(act[field])) errors.push(`${at}: 缺少字符串字段 ${field}`);
    }
    if (typeof act.tutorial !== 'boolean') errors.push(`${at}: tutorial 必须是 true / false`);
  });

  const levelIds = new Set();
  const levelsPerAct = new Map([...actIds].map((id) => [id, 0]));

  for (const level of levels) {
    if (!isObject(level)) {
      errors.push('src/levels/: 每个关卡文件顶层必须是对象');
      continue;
    }
    if (typeof level.id !== 'string' || !/^\d+$/.test(level.id)) {
      fail(level, 'id 必须是数字字符串，例如 "01"（同时用作文件名）');
    } else if (levelIds.has(String(Number(level.id)))) {
      fail(level, `id "${level.id}" 重复`);
    } else {
      levelIds.add(String(Number(level.id)));
    }
    if (!isInt(level.act)) {
      fail(level, 'act 必须是整数（对应 acts.json 中的幕 id）');
    } else if (!actById.has(level.act)) {
      fail(level, `act ${level.act} 在 src/acts.json 中不存在`);
    } else {
      levelsPerAct.set(level.act, (levelsPerAct.get(level.act) || 0) + 1);
    }
    if (!nonEmptyString(level.name)) fail(level, 'name 不能为空');
    if (!nonEmptyString(level.blurb)) fail(level, 'blurb 不能为空');
    if (!isInt(level.coinGoal) || level.coinGoal < 0) fail(level, 'coinGoal 必须是非负整数');

    const act = actById.get(level.act);
    if (act && act.tutorial) {
      if (!Array.isArray(level.ops) || level.ops.length === 0) {
        fail(level, '教学幕的关卡必须在自己的文件里提供非空 ops 操作表');
      } else {
        level.ops.forEach((op, index) => {
          if (!isObject(op) || !Array.isArray(op.keys) || op.keys.length === 0
            || !op.keys.every((key) => typeof key === 'string') || !nonEmptyString(op.text)) {
            fail(level, `ops[${index}] 需要非空 keys 字符串数组与 text`);
          }
        });
      }
      if (!Array.isArray(level.ideas) || !level.ideas.every((idea) => nonEmptyString(idea))) {
        fail(level, '教学幕的关卡必须提供 ideas 字符串数组');
      }
      if (!nonEmptyString(level.tip)) fail(level, '教学幕的关卡必须提供 tip');
    }

    if (!Array.isArray(level.rooms) || level.rooms.length === 0) {
      fail(level, 'rooms 必须是非空数组');
      continue;
    }
    validateRooms(level, fail);

    if (isInt(level.coinGoal)) {
      const totalCoins = level.rooms.reduce(
        (sum, room) => sum + (Array.isArray(room?.coins) ? room.coins.length : 0), 0
      );
      if (level.coinGoal > totalCoins) {
        fail(level, `coinGoal ${level.coinGoal} 大于全部房间的金币总数 ${totalCoins}`);
      }
    }

  }

  for (const [id, count] of levelsPerAct) {
    if (count === 0) errors.push(`src/acts.json: 幕 ${id} 还没有任何关卡`);
  }

  return errors;
}

function validateRooms(level, fail) {
  const rooms = level.rooms;
  const roomIndexes = new Set(rooms.map((_, index) => index));
  const roomWhere = (index) => `rooms[${index}]「${rooms[index]?.label || ''}」`;

  rooms.forEach((room, index) => {
    const at = roomWhere(index);
    if (!isObject(room)) {
      fail(level, `${at}: 必须是对象`);
      return;
    }
    if (!Array.isArray(room.map) || room.map.length === 0
      || !room.map.every((row) => typeof row === 'string' && row.length > 0)) {
      fail(level, `${at}: map 必须是 ASCII 字符串数组`);
      return;
    }
    const width = room.map[0].length;
    const height = room.map.length;
    room.map.forEach((row, rowIndex) => {
      if (row.length !== width) {
        fail(level, `${at}: 地图第 ${rowIndex + 1} 行宽度 ${row.length}，应为 ${width}`);
      }
    });
    if (width < 3 || height < 3) fail(level, `${at}: 地图至少需要 3×3`);

    const inMap = (x, y) => isInt(x) && isInt(y) && x >= 0 && y >= 0 && x < width && y < height;
    const inMapFloat = (x, y) => isNum(x) && isNum(y) && x >= 0 && y >= 0 && x <= width && y <= height;

    const checkPoint = (where, point, { floating = false } = {}) => {
      if (!isObject(point)) {
        fail(level, `${at}: ${where} 必须是 {x,y}`);
        return false;
      }
      const ok = floating ? inMapFloat(point.x, point.y) : inMap(point.x, point.y);
      if (!ok) fail(level, `${at}: ${where} 坐标 (${point.x}, ${point.y}) 超出 ${width}×${height} 地图`);
      return ok;
    };
    const checkPointList = (field, { floating = false } = {}) => {
      const list = room[field];
      if (list === undefined) return [];
      if (!Array.isArray(list)) {
        fail(level, `${at}: ${field} 必须是数组`);
        return [];
      }
      list.forEach((point, i) => checkPoint(`${field}[${i}]`, point, { floating }));
      return list;
    };

    if (!isObject(room.start) || !inMap(room.start.x, room.start.y)) {
      fail(level, `${at}: start 必须是地图内的整数坐标`);
    }
    checkPointList('exits');
    checkPointList('coins');
    checkPointList('portals');
    checkPointList('nestExits');
    checkPointList('plates');
    checkPointList('gates');
    checkPointList('levers');
    checkPointList('soulSwitches');
    checkPointList('bridges');
    checkPointList('warps');
    checkPointList('nestEntrances');
    checkPointList('windows');
    checkPointList('monsters', { floating: true });
    checkPointList('boxes', { floating: true });

    const ids = (field) => {
      const list = Array.isArray(room[field]) ? room[field] : [];
      const seen = new Set();
      const out = new Set();
      list.forEach((item, i) => {
        if (!isObject(item)) return;
        if (typeof item.id !== 'string' || item.id.length === 0) {
          fail(level, `${at}: ${field}[${i}] 缺少字符串 id`);
          return;
        }
        if (seen.has(item.id)) fail(level, `${at}: ${field} 内 id "${item.id}" 重复`);
        seen.add(item.id);
        out.add(item.id);
      });
      return out;
    };
    const gateIds = ids('gates');
    const liftIds = ids('lifts');
    ids('levers');
    const switchIds = ids('soulSwitches');
    const bridgeIds = ids('bridges');
    const plateIds = ids('plates');
    const elevatorIds = ids('elevators');
    ids('monsters');
    ids('boxes');
    ids('windows');
    const has = (field) => Array.isArray(room[field]) ? room[field] : [];
    const need = (targetSet, id, where, what) => {
      if (id === undefined || id === null) return;
      if (typeof id !== 'string' || !targetSet.has(id)) {
        fail(level, `${at}: ${where} 引用了不存在的 ${what} "${id}"`);
      }
    };

    has('portals').forEach((portal, i) => {
      if (!roomIndexes.has(portal.to)) fail(level, `${at}: portals[${i}].to ${portal.to} 不是有效房间下标`);
    });
    has('nestEntrances').forEach((entrance, i) => {
      if (!roomIndexes.has(entrance.to)) fail(level, `${at}: nestEntrances[${i}].to ${entrance.to} 不是有效房间下标`);
    });

    has('lifts').forEach((lift, i) => {
      if (!isInt(lift.w) || lift.w < 1 || !isInt(lift.upY) || !isInt(lift.downY)) {
        fail(level, `${at}: lifts[${i}] 需要整数 w / upY / downY`);
      } else if (!inMap(lift.x, lift.upY) || !inMap(lift.x, lift.downY)
        || lift.x + lift.w > width || lift.x < 0) {
        fail(level, `${at}: lifts[${i}] 的轿厢或停靠层超出地图`);
      }
    });
    has('elevators').forEach((elevator, i) => {
      if (!isInt(elevator.w) || elevator.w < 1 || !Array.isArray(elevator.stops)
        || elevator.stops.length < 2 || !elevator.stops.every((y) => inMap(elevator.x, y))) {
        fail(level, `${at}: elevators[${i}] 需要至少两个地图内的整数停靠层`);
      } else if (elevator.x + elevator.w > width || elevator.x < 0) {
        fail(level, `${at}: elevators[${i}] 的轿厢超出地图宽度`);
      } else if (!isInt(elevator.index) || elevator.index < 0 || elevator.index >= elevator.stops.length) {
        fail(level, `${at}: elevators[${i}].index 必须是有效停靠层下标`);
      }
    });
    has('bridges').forEach((bridge, i) => {
      if (!isInt(bridge.w) || bridge.w < 1 || bridge.x + bridge.w > width || !inMap(bridge.x, bridge.y)) {
        fail(level, `${at}: bridges[${i}] 超出地图宽度`);
      }
      need(plateIds, bridge.plate, `bridges[${i}].plate`, '压板');
      need(switchIds, bridge.lock, `bridges[${i}].lock`, '魂印');
    });
    has('levers').forEach((lever, i) => {
      need(gateIds, lever.gate, `levers[${i}].gate`, '闸门');
      if (lever.mode !== undefined && lever.mode !== 'toggle' && lever.mode !== 'oneshot') {
        fail(level, `${at}: levers[${i}].mode 只能是 toggle 或 oneshot`);
      }
    });
    has('soulSwitches').forEach((sw, i) => {
      const w = `soulSwitches[${i}]`;
      need(gateIds, sw.gate, `${w}.gate`, '闸门');
      need(liftIds, sw.lift, `${w}.lift`, '升降台');
      need(elevatorIds, sw.elevator, `${w}.elevator`, '电梯');
      need(bridgeIds, sw.bridge, `${w}.bridge`, '吊桥');
      if (sw.parentGate !== undefined) {
        if (!rooms.some((other) => (other?.gates || []).some((gate) => gate.id === sw.parentGate))) {
          fail(level, `${at}: ${w}.parentGate "${sw.parentGate}" 在本关房间中不存在`);
        }
      }
      if (sw.orderGroup !== undefined && !(room.orderGroups && room.orderGroups[sw.orderGroup])) {
        fail(level, `${at}: ${w}.orderGroup "${sw.orderGroup}" 没有对应的 orderGroups 定义`);
      }
      if (sw.orderGroup !== undefined) {
        const group = room.orderGroups?.[sw.orderGroup];
        if (group && Array.isArray(group.nodes) && !group.nodes.includes(sw.id)) {
          fail(level, `${at}: ${w} 属于顺序组 "${sw.orderGroup}"，但不在它的 nodes 中`);
        }
      }
      if (sw.order !== undefined && (!isInt(sw.order) || sw.order < 1)) {
        fail(level, `${at}: ${w}.order 必须是正整数`);
      }
      if (sw.mode !== undefined && sw.mode !== 'toggle' && sw.mode !== 'oneshot') {
        fail(level, `${at}: ${w}.mode 只能是 toggle 或 oneshot`);
      }
    });
    for (const [name, group] of Object.entries(room.orderGroups || {})) {
      if (!isObject(group)) {
        fail(level, `${at}: orderGroups.${name} 必须是对象`);
        continue;
      }
      need(gateIds, group.gate, `orderGroups.${name}.gate`, '闸门');
      if (!Array.isArray(group.nodes) || group.nodes.length === 0) {
        fail(level, `${at}: orderGroups.${name}.nodes 必须是非空数组`);
        continue;
      }
      const ordered = group.nodes.map((nodeId) => (room.soulSwitches || []).find((sw) => sw.id === nodeId));
      group.nodes.forEach((nodeId, i) => {
        const sw = ordered[i];
        if (!sw) {
          fail(level, `${at}: orderGroups.${name}.nodes[${i}] 引用了不存在的魂印 "${nodeId}"`);
        } else if (sw.order !== i + 1) {
          fail(level, `${at}: orderGroups.${name} 的节点顺序与魂印 order 不一致（${nodeId} 的 order 应为 ${i + 1}）`);
        }
      });
    }
    for (const [name, group] of Object.entries(room.groups || {})) {
      if (!isObject(group)) fail(level, `${at}: groups.${name} 必须是对象`);
    }
    has('soulSwitches').forEach((sw, i) => {
      need(new Set(Object.keys(room.groups || {})), sw.group, `soulSwitches[${i}].group`, '互斥组');
    });

    // Warp rings always come in pairs sharing a colour.
    const pairs = new Map();
    has('warps').forEach((warp) => {
      if (typeof warp.pair !== 'string' || !warp.pair) {
        fail(level, `${at}: warps 中的每一项都需要字符串 pair`);
        return;
      }
      pairs.set(warp.pair, (pairs.get(warp.pair) || 0) + 1);
    });
    for (const [pair, count] of pairs) {
      if (count !== 2) fail(level, `${at}: 镜门 / 传送门 pair "${pair}" 应恰好有 2 个门环，当前 ${count} 个`);
    }
  });
}
