global.window = global;
require('../js/data_items.js');
require('../js/data_maps.js');
const SD = global.SD;

const DIRS = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
const OW = { '>': 'E', '<': 'W', '^': 'N', v: 'S' };
const OW2 = { '>': 'E', '<': 'W', '^': 'N' };

function passableFor(map, x, y, nx, ny, opts = {}) {
  const w = map.w, h = map.h;
  if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false;
  const ch = map.grid[y][x], nch = map.grid[ny][nx];
  const dx = nx - x, dy = ny - y;
  const dir = dx > 0 ? 'E' : dx < 0 ? 'W' : dy > 0 ? 'S' : 'N';
  // 当前格若是单向门，只能顺方向离开
  if (OW[ch] && OW[ch] !== dir) return false;
  // 目标格若是单向门，只能顺方向进入
  if (OW[nch] && OW[nch] !== dir) return false;
  if (nch === '#' || nch === 'w' || nch === 'B') return false;
  const blockPt = map.points.find(pt => pt.x === nx && pt.y === ny && pt.walkable !== true);
  if (blockPt) return false;
  const sc = (map.sceneObjects || []).find(o => o.x === nx && o.y === ny && o.walkable === false);
  if (sc) return false;
  if (nch === 'u') { if (!opts.bushOpen) return false; }
  // 门
  const door = (map.doors || []).find(d => d.x === nx && d.y === ny);
  if (door) {
    if (door.autoKey) return opts.keysOpen !== false;
    if (!opts.flagsOpen) return false;
  }
  if (nch === 's') { if (!opts.flagsOpen) return false; } // map1 侧门
  if (nch === 'D' || nch === 'a' || nch === 'c' || nch === 'e') { if (!opts.flagsOpen) return false; }
  if (nch === 'q') { if (!opts.extraOpen) return false; }
  if (nch === 'b') { if (!opts.bridgeOpen) return false; }
  if (nch === 'g') { if (!opts.midOpen) return false; }
  return true;
}

function bfs(map, start, opts) {
  const seen = new Set();
  const key = (x, y) => x + ',' + y;
  const q = [[start.x, start.y]];
  seen.add(key(start.x, start.y));
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!seen.has(key(nx, ny)) && passableFor(map, x, y, nx, ny, opts)) {
        seen.add(key(nx, ny));
        q.push([nx, ny]);
      }
    }
  }
  return seen;
}

let errors = 0;
for (const m of SD.MAPS) {
  console.log(`\n=== ${m.id} ${m.name} ${m.w}x${m.h} ===`);
  const allOpen = { flagsOpen: true, keysOpen: true, bridgeOpen: true, bushOpen: true, midOpen: true, extraOpen: true };
  // 初始门关闭、仅钥匙门可用
  const noDoorOpts = { flagsOpen: false, keysOpen: false, bridgeOpen: false, bushOpen: false, midOpen: false, extraOpen: false };

  const s1 = bfs(m, m.spawn, noDoorOpts);
  console.log('初始(全关门/未解谜)可达格数:', s1.size);
  for (const pt of m.points) {
    const pKey = pt.x + ',' + pt.y;
    let ok;
    if (pt.walkable) ok = s1.has(pKey);
    else ok = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => s1.has((pt.x+dx)+','+(pt.y+dy)));
    if (!ok) {
      // 再看看全开状态下能否到达（用于确认是否是后置剧情点）
      const sAll = bfs(m, m.spawn, allOpen);
      const okAll = pt.walkable ? sAll.has(pKey) : [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => sAll.has((pt.x+dx)+','+(pt.y+dy)));
      if (!okAll) { console.log('  [ERROR] 点位永不可达:', pt.id, pt.x, pt.y); errors++; }
      else console.log('  [GATED] 需解谜/开门后可达:', pt.id, '('+pt.x+','+pt.y+')');
    }
  }
  // 点位重叠检查
  const posSeen = new Set();
  for (const pt of m.points) {
    const k = pt.x+','+pt.y;
    if (posSeen.has(k)) { console.log('  [ERROR] 点位坐标重叠:', pt.id, k); errors++; }
    posSeen.add(k);
  }
  // 全开状态下拾取物与终点、检查点
  const sAll = bfs(m, m.spawn, allOpen);
  for (const pk of m.pickups || []) {
    if (!sAll.has(pk.x + ',' + pk.y)) { console.log('  [ERROR] 拾取物格不可踩达:', pk.itemId, pk.x, pk.y); errors++; }
  }
  if (!sAll.has(m.goal.x + ',' + m.goal.y)) { console.log('  [ERROR] 终点格全开仍不可达:', m.goal); errors++; }
  for (const cp of m.checkpoints || []) {
    if (!sAll.has(cp.x + ',' + cp.y)) { console.log('  [ERROR] 检查点不可达:', cp); errors++; }
  }
  console.log('点位数:', m.points.length, '检查点:', m.checkpoints.length);
  // 从初始可走到第一位主 NPC 的可达性
}
console.log('\nTOTAL ERRORS:', errors);
