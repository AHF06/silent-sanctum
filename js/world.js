/* 《寂静之所》 — 地图渲染、格子移动、寻路、机关与碰撞 */
(function () {
  const SD = (window.SD = window.SD || {});
  const T = 48;
  const WALK_MS = 210, SLIDE_MS = 140;
  const PROMPT_FONT = '"Times New Roman", "STXinwei", "华文新魏", "KaiTi", "楷体", "SimSun", serif';
  let VW = 960, VH = 640;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const KEY_DIR = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };
  const OW = { '>': 'E', '<': 'W', '^': 'N', v: 'S' };
  const DIR_CODE = { right: 'E', left: 'W', down: 'S', up: 'N' };
  const DIR_FROM_CODE = { E: 'right', W: 'left', S: 'down', N: 'up' };

  function codeToDir(code) { return DIR_FROM_CODE[code] || 'down'; }
  function dirToCode(d) { return DIR_CODE[d] || 'S'; }
  function dirFromDelta(dx, dy) { return dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'; }

  // 同一根柱子只收一张拓片，保留实际调查顺序。已解谜的早期存档可能只留了总标志。
  function pillarReads(f) {
    const indices = new Set();
    if (Array.isArray(f.m3_pillar_reads)) {
      for (const value of f.m3_pillar_reads) {
        if ([1, 2, 3, '1', '2', '3'].includes(value)) indices.add(Number(value));
      }
    }
    if (f.m3_pillars_read || f['env:m3_insc'] || f.m3_tablet_done) {
      for (const i of [1, 2, 3]) indices.add(i);
    }
    return Array.from(indices);
  }

  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  // 只摘录已经说过且通过的原句。没有记录的旧存档仍能看见光路，不代玩家编造台词。
  function spokenFragment(flags, id) {
    const raw = SD.echoes.remembered(flags, id);
    const parts = raw.split(/[。？！：；，、…「」“”\n,.!?;:]+/u).map(s => s.trim()).filter(Boolean);
    const short = parts.find(s => s.length >= 4 && s.length <= 10);
    const chars = Array.from(short || parts.find(s => s.length >= 3) || parts[0] || '');
    return chars.length > 10 ? chars.slice(0, 9).join('') + '…' : chars.join('');
  }

  function glimmer(ctx, x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = light;
    ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
  }

  class World {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.map = null;
      this.running = false;
      this.raf = 0;
      this.lastTs = 0;
      this.player = { x: 6, y: 8, px: 6, py: 8, dir: 'down', moving: false, t: 0, fromX: 6, fromY: 8, toX: 6, toY: 8, path: [], stepDir: 'down' };
      this.keys = new Set();
      this.bufDir = null;
      this.bufAt = 0;
      this.mouseDown = false;
      this.pendingClick = null;
      this.iceClickRoute = null;
      this.lastIceSlipWarning = -Infinity;
      this.camX = 0; this.camY = 0;
      this.heroCache = new Map();
      this.floats = [];
      this.shakes = 0;
      this.closedAutoId = null;
      this.spikeCd = 0;
      this.boulders = []; // {x, warnUntil, hitAt}
      this.lastBoulderSpawn = 0;
      this.fade = 0;
      this.falling = false;
      this.pendingFall = 0;
      this.torchBounce = 0;
      this.mapCues = {};
      this.setupEvents = false;
    }

    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.minimapCtx = document.getElementById('play-minimap-canvas')?.getContext('2d');
      this.minimapPinLayer = document.getElementById('play-minimap-pins');
      this.minimapPlayer = document.getElementById('play-minimap-player');
      this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.ctx.imageSmoothingEnabled = false;
      if (this.setupEvents) return;
      this.setupEvents = true;

      window.addEventListener('keydown', (e) => {
        // 输入框内不拦截方向键和字母（Enter 除外交给对话面板）
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
          // 输入框为空且未在拼音组词时按 E 也可直接离开对话；正在打字则保留字母 e 输入
          if (e.code === 'KeyE' && !e.isComposing && e.keyCode !== 229 && SD.ui.currentModalId() === 'dialogue' && !String(e.target.value || '').trim()) {
            e.preventDefault(); SD.ui.closeDialogueByEsc();
          }
          if (e.altKey && /^Digit[1-5]$/.test(e.code) && SD.ui.currentModalId() === 'dialogue' && SD.ui.dialog) {
            e.preventDefault(); SD.ui.toggleQuickShow(+e.code.slice(5) - 1);
          }
          return;
        }
        if (SD.ui.currentModalId() === 'dialogue' && SD.ui.dialog) {
          if (/^Digit[1-5]$/.test(e.code)) {
            e.preventDefault(); SD.ui.toggleQuickShow(+e.code.slice(5) - 1);
          } else if (e.code === 'Escape' || e.code === 'KeyE') {
            e.preventDefault(); SD.ui.closeDialogueByEsc();
          }
          return;
        }
        if (e.code === 'KeyJ' && SD.ui.currentModalId() === 'journal') {
          e.preventDefault();
          if (!e.repeat) SD.ui.closeModal();
          return;
        }
        if (!this.running || SD.ui.isModalOpen()) return;
        const d = KEY_DIR[e.code];
        if (d) {
          this.pendingClick = null;
          this.pendingTarget = null; this.player.path = [];
          e.preventDefault();
          SD.audio.init();
          this.keys.add(d);
          if (!this.player.moving) this.requestMove(d);
          else { this.bufDir = d; this.bufAt = performance.now(); }
        }
        if (e.code === 'KeyE') {
          e.preventDefault();
          this.tryManualInteract();
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (!this.player.moving) this.tryManualInteract();
        }
        if (e.code === 'KeyB') { e.preventDefault(); SD.ui.openBag(); }
        if (e.code === 'KeyC') { e.preventDefault(); SD.ui.openWardrobe('play'); }
        if (e.code === 'KeyJ' && !e.repeat) { e.preventDefault(); SD.ui.openLedger(); }
        if (e.code === 'KeyK') { e.preventDefault(); SD.ui.openCodex('play'); }
        if (e.code === 'KeyL') { e.preventDefault(); SD.ui.openAchievements('play'); }
        if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); SD.ui.openPauseMenu(); }
      });
      window.addEventListener('keyup', (e) => {
        const d = KEY_DIR[e.code];
        if (d) this.keys.delete(d);
      });
      window.addEventListener('blur', () => this.keys.clear());

      const toTile = (ev) => {
        const rect = this.canvas.getBoundingClientRect();
        const lx = (ev.clientX - rect.left) * (VW / rect.width);
        const ly = (ev.clientY - rect.top) * (VH / rect.height);
        return { tx: Math.floor((lx + this.camX) / T), ty: Math.floor((ly + this.camY) / T) };
      };
      this.canvas.addEventListener('mousedown', (ev) => {
        if (!this.running || SD.ui.isModalOpen()) return;
        SD.audio.init();
        this.mouseDown = true;
        const { tx, ty } = toTile(ev);
        this.handleTileClick(tx, ty);
      });
      this.canvas.addEventListener('mousemove', (ev) => {
        if (!this.running) return;
        const { tx, ty } = toTile(ev);
        this.hoverTile = { x: tx, y: ty };
        if (this.mouseDown && !SD.ui.isModalOpen()) this.handleTileClick(tx, ty, true);
      });
      window.addEventListener('mouseup', () => { this.mouseDown = false; });
      this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    startMap(mapIdx) {
      this.pendingClick = null;
      this.iceClickRoute = null;
      this.lastIceSlipWarning = -Infinity;
      this.pendingTarget = null; this.sliding = false;
      this.keys.clear(); this.bufDir = null;
      const d = SD.state.data;
      d.currentMap = mapIdx;
      this.map = SD.MAPS[mapIdx - 1];
      this.resetMinimapPins();
      this._bubbleLineCache = {};
      this.interactionTextCache = new Map();
      this.bubbleHeard = {};
      // 整层按原始比例入画，点击换算与绘制共用画布宽高。
      VW = this.map.w * T;
      VH = this.map.h * T;
      // 屏幕绘制用双倍分辨率；移动、寻路和鼠标仍使用地图坐标。
      this.canvas.width = VW * 2;
      this.canvas.height = VH * 2;
      this.ctx.scale(2, 2);
      this.canvas.parentElement.style.setProperty('--map-ratio', VW / VH);
      this.canvas.parentElement.dataset.map = this.map.id;
      SD.mapScenery?.ready(this.map.id);
      SD.state.enterMap(mapIdx, true);
      if (mapIdx === 3) {
        const reads = pillarReads(d.flags);
        if (reads.length || d.flags.m3_pillar_reads) d.flags.m3_pillar_reads = reads;
        if (reads.length === 3) {
          d.flags.m3_pillars_read = true;
          if (!d.flags['env:m3_insc']) this.envSolved('m3_insc');
        }
      }
      this.updateMapCues(0, true);
      SD.journal.sync();
      this.relocatePlayer(this.map.spawn);
      this.player.dir = 'down';
      this.closedAutoId = null;
      this.boulders = [];
      this.knockback = null;
      this.boulderHitCooldownUntil = 0;
      this.knockLandAt = 0;
      this.lastBoulderSpawn = performance.now();
      this.fade = 0; this.falling = false;
      this.fallToken = null;
      this.pausedAt = null;
      this.resume();

      // 初见旁白
      if (!d.flags['lore_seen:' + this.map.id]) {
        d.flags['lore_seen:' + this.map.id] = true;
        SD.toast(this.map.name + ' — ' + (SD.MAP_LORE[this.map.id] || {}).enter, 'lore', 6500);
      }
      SD.ui.refreshHUD();
      SD.state.save();
    }

    resume() {
      if (this.pausedAt != null) {
        // 在选关页停留的时间不计入落石预警，避免返回时立刻被砸回检查点。
        const elapsed = performance.now() - this.pausedAt;
        this.lastBoulderSpawn += elapsed;
        for (const b of this.boulders) {
          b.born += elapsed;
          b.hitAt += elapsed;
        }
        this.pausedAt = null;
      }
      this.heroCache.clear();
      SD.audio.init();
      SD.audio.setBgmTheme(this.map.theme);
      this.updateCamera(true);
      this.running = true;
      this.lastTs = performance.now();
      if (this.raf) cancelAnimationFrame(this.raf);
      const loop = (ts) => {
        if (!this.running) return;
        if (SD.prologue.active) {
          this.lastTs = ts;
          // 云雾散开时已能看见地图，玩家和机关等动画结束后再行动。
          if (SD.prologue.revealing) this.render(ts);
          this.raf = requestAnimationFrame(loop);
          return;
        }
        const dt = Math.min(50, ts - this.lastTs);
        this.lastTs = ts;
        this.update(dt, ts);
        this.render(ts);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    stop() {
      if (this.running) this.pausedAt = performance.now();
      this.keys.clear();
      this.bufDir = null;
      this.mouseDown = false;
      this.running = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      // BGM 不在 stop 时硬切，交由 showScreen('menu') / startEnding('win'|'fail') 做 600ms 交叉淡化
    }

    // ---------- 通行规则 ----------
    charAt(x, y) {
      if (!this.map || x < 0 || y < 0 || x >= this.map.w || y >= this.map.h) return '#';
      return this.map.grid[y][x] || '#';
    }
    hasLight() {
      return ['torch', 'lantern', 'oiled_lamp', 'spare_torch'].some(id => SD.state.has(id));
    }
    doorAt(x, y) {
      return (this.map.doors || []).find(d => d.x === x && d.y === y);
    }
    pointAt(x, y) {
      return (this.map.points || []).find(p => p.x === x && p.y === y);
    }
    sceneAt(x, y) {
      return (this.map.sceneObjects || []).find(o => o.x === x && o.y === y);
    }
    isSolidStatic(x, y, ignorePoint = false) {
      if (x < 0 || y < 0 || x >= this.map.w || y >= this.map.h) return true;
      const ch = this.charAt(x, y);
      if (ch === '#' || ch === 'B' || ch === 'w') return true;
      const pt = this.pointAt(x, y);
      if (pt && pt.id === 'm2_deer' && SD.state.data.flags.done_m2_deer) return false;
      if (pt && pt.id === 'm5_phantom' && SD.state.data.flags.done_m5_phantom) return false;
      if (pt && pt.walkable !== true && !ignorePoint) return true;
      const sc = this.sceneAt(x, y);
      if (sc && (sc.walkable === false || sc.type === 'pillar_extra') && !ignorePoint) return true;
      if (ch === 'f' && !SD.state.data.flags.fakeWallOpen) return true;
      if (ch === 'u' && !SD.state.data.flags.kid_talked) return true;
      if (ch === 'b') {
        if (this.map.id === 'map2' && !SD.state.data.flags.bridge_fixed) return true;
        if (this.map.id === 'map4' && !SD.state.data.flags.m4_ice_bridge_frozen) return true;
      }
      if (ch === 'g' && !(SD.state.data.flags.m5_stairs_done || SD.state.data.flags.m5_mirrors_done || SD.state.data.flags.m5_core_done)) return true;
      if (this.map.logBlockers && this.map.logBlockers.some(l => l.x === x && l.y === y) && !SD.state.data.flags.signpost_done) return true;
      // 非掉落裂隙不可走
      if (ch === 'X' && !(this.map.iceFallTiles && this.map.iceFallTiles.some(([ix, iy]) => ix === x && iy === y))) return true;
      // 门
      const door = this.doorAt(x, y);
      if (door) {
        const st = SD.state;
        if (door.autoKey) return !st.has(door.keyItem);
        if (door.flag && !st.data.flags[door.flag]) return true;
      }
      if (ch === 's' && !SD.state.data.flags.m1_side_open) return true;
      if (ch === 'a' && !SD.state.data.flags.m3_door1_open) return true;
      if (ch === 'q' && !SD.state.data.flags.m4_shortcut_open) return true;
      if (ch === 'D' && !door) {
        // 地图1木门已在 doors 列表；地图3D也在doors
        return true;
      }
      return false;
    }
    canStand(x, y) {
      return !this.isSolidStatic(x, y, false);
    }

    canReachFrom(sx, sy, gx, gy) {
      if (!this.canStand(gx, gy) || this.charAt(gx, gy) === 'X') return false;
      if (sx === gx && sy === gy) return true;
      const path = this.findPath(sx, sy, gx, gy, false, false, { stopOnIce: true, safeOnly: true });
      const end = path[path.length - 1];
      return end?.[0] === gx && end[1] === gy;
    }

    safePoint() {
      const spawn = this.map.spawn;
      const recorded = SD.state.data.flags['cp_' + this.map.id];
      if (recorded && this.map.checkpoints?.some(p => p.x === recorded.x && p.y === recorded.y) &&
          this.canReachFrom(spawn.x, spawn.y, recorded.x, recorded.y)) return recorded;
      return spawn;
    }

    relocatePlayer({ x, y }) {
      Object.assign(this.player, {
        x, y, px: x, py: y, fromX: x, fromY: y, toX: x, toY: y,
        moving: false, path: [], t: 0, iceStep: false, fromKeyboard: false, stride: 0, through: false,
      });
      this.knockback = null;
      this.pendingClick = null;
      this.pendingTarget = null;
      this.iceClickRoute = null;
      this.sliding = false;
      this.onSlideArrive = null;
      this.bufDir = null;
      this.closedAutoId = null;
      SD.state.data.positions[this.map.index] = { x, y };
      this.updateCamera(true);
    }

    // 落石击退落点：优先找走廊外（离开落石行）且抛物线直线不穿过墙体的可站立格
    findKnockbackLanding(b) {
      const p = this.player, cfg = this.map.boulders;
      const sx = Math.round(p.px), sy = Math.round(p.py);
      const clearLine = (tx, ty) => {
        const dist = Math.hypot(tx - p.px, ty - p.py), steps = Math.max(4, Math.ceil(dist * 8));
        for (let i = 1; i < steps; i++) {
          const u = i / steps;
          const rx = Math.round(p.px + (tx - p.px) * u), ry = Math.round(p.py + (ty - p.py) * u);
          if (this.isSolidStatic(rx, ry, false)) return false;
        }
        return true;
      };
      const inLane = (x, y) => y === cfg.y && x >= cfg.xMin && x <= cfg.xMax;
      const queue = [{ x: sx, y: sy, d: 0 }], seen = new Set([sx + ',' + sy]);
      const near = [], far = [];
      for (let head = 0; head < queue.length; head++) {
        const n = queue[head];
        if (n.d > 8) continue;
        if (n.d > 0 && this.canStand(n.x, n.y) && !inLane(n.x, n.y)) {
          const offRow = n.y !== cfg.y;
          if (offRow && clearLine(n.x, n.y)) near.push({ x: n.x, y: n.y, d: n.d });
          else if (offRow) far.push({ x: n.x, y: n.y, d: n.d });
        }
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nx = n.x + dx, ny = n.y + dy, key = nx + ',' + ny;
          if (seen.has(key)) continue;
          if (nx === b.x && ny === cfg.y) continue; // 不迎面穿进刚落下的落石
          if (this.canStep(n.x, n.y, nx, ny, dirFromDelta(dx, dy)).ok) {
            seen.add(key);
            queue.push({ x: nx, y: ny, d: n.d + 1 });
          }
        }
      }
      const score = c => (c.d >= 2 ? c.d : c.d + 2.5);
      near.sort((a, c) => score(a) - score(c));
      if (near.length) return near[0];
      far.sort((a, c) => a.d - c.d);
      if (far.length) return far[0];
      return this.safePoint();
    }

    triggerBoulderKnockback(b, now) {
      const p = this.player, cfg = this.map.boulders;
      const target = this.findKnockbackLanding(b);
      const fromPx = p.px, fromPy = p.py;
      // 先落在走廊外的一侧方向，避免原地翻滚时正面对着镜头漂移
      const dx = target.x - fromPx, dy = target.y - fromPy;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      p.moving = false; p.path = []; p.t = 0; p.iceStep = false;
      p.fromX = Math.round(fromPx); p.fromY = Math.round(fromPy); p.toX = p.x; p.toY = p.y;
      this.pendingClick = null; this.pendingTarget = null; this.bufDir = null; this.sliding = false;
      this.onSlideArrive = null;
      this.boulderHitCooldownUntil = now + 2000;
      this.shakes = 14;
      const dist = Math.hypot(dx, dy);
      this.knockback = {
        fromPx, fromPy, toX: target.x, toY: target.y, dir, t: 0,
        dur: Math.min(880, 460 + dist * 85), spinDir: (b.x <= fromPx ? 1 : -1),
      };
      this.floats.push({ text: '击飞！', x: fromPx * T - 2, y: fromPy * T - 14, life: 1000, color: '#FFB35C' });
      SD.audio.play('knock-fly');
      SD.toast(SD.ENV_TEXTS.boulderHit, 'warn');
      SD.ui.refreshHUD();
    }

    forceSafeSpot() {
      if (!this.running || this.falling) return false;
      this.relocatePlayer(this.safePoint());
      SD.state.save();
      SD.toast('已回到安全位置，途中收集的物品还在。', 'info');
      return true;
    }

    rescueIfIsolated() {
      const { x, y } = this.player;
      const spawn = this.map.spawn;
      return !this.canReachFrom(x, y, spawn.x, spawn.y) &&
        !this.canReachFrom(spawn.x, spawn.y, x, y) && this.forceSafeSpot();
    }

    alreadyPicked(pickup) {
      // 点位移动后，老存档仍使用当时的坐标记录已拾取的道具。
      const flags = SD.state.data.flags;
      const { x, y, previous, itemId } = pickup;
      return !!(flags['picked:' + this.map.id + ':' + x + ':' + y + ':' + itemId] ||
        (previous && flags['picked:' + this.map.id + ':' + previous.join(':') + ':' + itemId]));
    }
    canStep(fromX, fromY, toX, toY, dir) {
      const code = dirToCode(dir);
      const fromCh = this.charAt(fromX, fromY);
      const toCh = this.charAt(toX, toY);
      if (OW[fromCh] && OW[fromCh] !== code) return { ok: false, reason: 'oneway' };
      if (OW[toCh] && OW[toCh] !== code) return { ok: false, reason: 'oneway' };
      if (this.isSolidStatic(toX, toY, false)) return { ok: false, reason: 'wall' };
      // 未穿戴冰爪等不影响
      return { ok: true };
    }

    // BFS 寻路（点地寻路与点击NPC寻路共用；默认优先绕开青苔滑石，无路时才允许踩滑石）
    findPath(sx, sy, gx, gy, allowGoalBlocked = false, allowSlippery = false, { stopOnIce = false, safeOnly = false } = {}) {
      const start = { x: sx, y: sy, parent: null };
      const q = [start];
      const seen = new Set([`${sx},${sy}`]);
      const iceGoal = stopOnIce && this.charAt(gx, gy) === 'i' ? [gx, gy] : null;
      let nearest = start;
      let nearestDistance = Math.abs(sx - gx) + Math.abs(sy - gy);
      let found = null;
      for (let i = 0; i < q.length; i++) {
        const node = q[i];
        const { x, y } = node;
        if (x === gx && y === gy) { found = node; break; }
        if (iceGoal) {
          const distance = Math.abs(x - gx) + Math.abs(y - gy);
          if (distance < nearestDistance) {
            nearest = node;
            nearestDistance = distance;
          }
        }
        for (const d of ['down', 'left', 'right', 'up']) {
          const [dx, dy] = DIRS[d];
          const nx = x + dx, ny = y + dy, ch = this.charAt(nx, ny);
          if (ch === 'X' || (safeOnly && ch === 'k' && !SD.state.data.flags.m2_stone_lit)) continue;
          if (!allowSlippery && (safeOnly || !(nx === gx && ny === gy)) && ch === 'S') {
            const slip = (this.map.slipStones || []).find(s => s.x === nx && s.y === ny);
            if (slip && slip.slippery) continue;
          }
          // 允许终点本身是点（相邻寻路时把NPC格作为终点）
          const targetIsEndpoint = nx === gx && ny === gy && allowGoalBlocked;
          const r = this.canStep(x, y, nx, ny, d);
          if (!r.ok && !(targetIsEndpoint && r.reason === 'wall' && !ch.match(/#wBbfsaqcDeDg/))) continue;
          // 一次移动包含整段滑行，鼠标点的冰格也可以作为该段的终点。
          const cells = [[nx, ny]];
          if (ch === 'i' && r.ok) {
            const trail = this.iceTrail(nx, ny, d, iceGoal);
            if (trail.some(([tx, ty]) => this.charAt(tx, ty) === 'X')) continue;
            cells.push(...trail);
          }
          const [endX, endY] = cells[cells.length - 1];
          const key = `${endX},${endY}`;
          if (seen.has(key)) continue;
          seen.add(key);
          q.push({ x: endX, y: endY, parent: node, cells });
        }
      }
      if (!found && !safeOnly && !allowSlippery && this.map.slipStones?.length) {
        return this.findPath(sx, sy, gx, gy, allowGoalBlocked, true, { stopOnIce });
      }
      const path = [];
      for (let node = found || (iceGoal ? nearest : null); node?.parent; node = node.parent) {
        path.unshift(...node.cells);
      }
      return path;
    }

    findAdjacentPath(gx, gy) {
      // 寻找距离 (gx,gy) 最近的可达相邻格路径
      const cands = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [gx + dx, gy + dy])
        .filter(([x, y]) => !this.isSolidStatic(x, y, false));
      let best = null;
      for (const [x, y] of cands) {
        const p = this.findPath(this.player.x, this.player.y, x, y);
        if (p.length || (this.player.x === x && this.player.y === y)) {
          if (!best || p.length < best.length) best = p;
        }
      }
      return best;
    }

    handleTileClick(tx, ty, isDrag = false) {
      this.pendingTarget = null;
      const m = this.map;
      if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return;
      if (this.falling) return;
      if (this.player.moving) {
        // 当前落脚点要等这一步（含滑行）结束才确定。
        this.pendingClick = { tx, ty, isDrag };
        return;
      }
      this.pendingClick = null;
      // 点到 NPC / 装置 / 场景物件
      const pt = this.pointAt(tx, ty);
      const sc = this.sceneAt(tx, ty);
      if ((pt && (pt.walkable !== true || pt.id==='m3_skeleton')) || (sc && (sc.walkable === false || sc.type === 'pillar_extra' || sc.id==='bridge_fix'))) {
        const txp = pt ? pt.x : tx, typ = pt ? pt.y : ty;
        if (Math.abs(this.player.x - txp) + Math.abs(this.player.y - typ) <= 1) {
          this.player.path = [];
          this.triggerTarget({ kind: 'point', ref: pt || null, obj: !pt ? sc : null });
          return;
        }
        const path = this.findAdjacentPath(txp, typ);
        if (path) {
          this.player.path = path;
          this.pendingTarget = { kind: 'point', ref: pt || null, obj: !pt ? sc : null };
          return;
        } else {
          if (!isDrag && this.rescueIfIsolated()) return;
          SD.toast('过不去那里——也许还有机关或门锁没打开。', 'warn');
          return;
        }
      }
      if (this.isSolidStatic(tx, ty, false)) {
        if (!isDrag) {
          if (this.rescueIfIsolated()) return;
          if (this.charAt(tx, ty) === 'f') this.bumpFakeWall();
          else { SD.audio.play('bump'); }
        }
        return;
      }
      const { x, y } = this.player;
      const ch = this.charAt(tx, ty);
      const path = this.findPath(x, y, tx, ty, false, false, { stopOnIce: true });
      this.player.path = path;
      const [endX, endY] = path.at(-1) || [x, y];
      const reachesTarget = endX === tx && endY === ty;
      this.iceClickRoute = ch === 'i' && reachesTarget && path.length ? { path, target: [tx, ty] } : null;
      if (!isDrag && !reachesTarget) {
        if (!path.length && this.rescueIfIsolated()) return;
        if (ch === 'i') SD.toast('这块冰太滑了，先在附近安全的地方停下。', 'warn', 2400);
        else if (ch === 'X') SD.toast('那里是冰面裂隙，不能落脚。', 'warn', 2200);
      }
    }

    requestMove(d) {
      if (!this.running || SD.ui.isModalOpen() || this.falling || this.knockback) return;
      this.pendingClick = null;
      this.player.path = [];
      this.pendingTarget = null;
      this.tryStep(d, { fromKeyboard: true });
    }

    tryStep(d, { fromKeyboard = false } = {}) {
      const p = this.player;
      if (p.moving || this.falling || this.knockback || SD.ui.isModalOpen()) return false;
      p.dir = d;
      const [dx, dy] = DIRS[d];
      const nx = p.x + dx, ny = p.y + dy;
      const res = this.canStep(p.x, p.y, nx, ny, d);
      if (!res.ok) {
        if (this.rescueIfIsolated()) return false;
        SD.audio.play('bump');
        if (res.reason === 'oneway') {
          SD.state.data.flags.onewayReverseTried = true;
          SD.toast(SD.ENV_TEXTS.onewayBlocked, 'warn');
          this.checkAch23();
          SD.state.save();
        } else if (this.charAt(nx, ny) === 'f') {
          this.bumpFakeWall();
        } else {
          const door = this.doorAt(nx, ny);
          if (door) {
            if (door.autoKey) SD.toast(`门锁着，需要「${(SD.ITEMS[door.keyItem] || {}).name || '钥匙'}」。`, 'warn');
            else SD.toast(`${door.label || '门'}还关着。`, 'warn');
          } else if (this.charAt(nx, ny) === 'u' && !SD.state.data.flags.kid_talked) {
            SD.toast('灌木丛又密又扎，得先找常走这片的孩子问问路。', 'warn');
          } else if (this.charAt(nx, ny) === 'b') {
            SD.toast(this.map.id === 'map4' ? '断桥还没冻住，不能直接踩过去。' : '桥板朽了，岸边还立着几截旧木桩。', 'warn');
          } else if (this.charAt(nx, ny) === 'g') {
            SD.toast('脚下空荡荡的，祭坛深处传来机括咬合的声响。', 'warn');
          }
        }
        this.shakes = 4;
        return false;
      }
      // 一格一步，只有真正迈步才切换支撑腿。
      p.stride = p.stride ? 0 : 4;
      p.fromX = p.x; p.fromY = p.y; p.toX = nx; p.toY = ny;
      p.t = 0; p.moving = true; p.stepDir = d;
      p.fromKeyboard = fromKeyboard;
      // 自动侧牢门（有钥匙时走到即解锁提示音）
      const door = this.doorAt(nx, ny);
      if (door && door.autoKey) {
        const fk = `autoOpen_${door.x}_${door.y}`;
        if (!SD.state.data.flags[fk]) {
          SD.state.data.flags[fk] = true;
          SD.audio.play('door');
          SD.toast(`${door.label}被狱卒钥匙打开了。`, 'good');
        }
      }
      return true;
    }

    bumpFakeWall() {
      const f = SD.state.data.flags;
      if (!f.fakeWallSeen) {
        f.fakeWallSeen = true;
        SD.toast(SD.ENV_TEXTS.fakeWallHint, 'lore');
        SD.audio.play('stone');
      } else {
        f.fakeWallOpen = true;
        SD.audio.play('stone');
        SD.toast(SD.ENV_TEXTS.fakeWallOpen, 'good');
      }
      SD.state.save();
    }

    onEnterTile(x, y, fromX, fromY) {
      const d = SD.state.data;
      const ch = this.charAt(x, y);
      // 记录坐标供读档/重进
      d.positions[this.map.id ? this.map.index : d.currentMap] = { x, y };

      // 检查点
      for (const cp of this.map.checkpoints || []) {
        if (cp.x === x && cp.y === y) {
          const prev = d.flags['cp_' + this.map.id];
          d.flags['cp_' + this.map.id] = { x: cp.x, y: cp.y };
          if (!prev || prev.x !== cp.x || prev.y !== cp.y) SD.toast('检查点已记录（跌入裂隙会回到这里，东西不会丢）', 'info', 2200);
        }
      }

      // 拾取物自动进包
      for (let i = 0; i < (this.map.pickups || []).length; i++) {
        const pk = this.map.pickups[i];
        if (pk.x !== x || pk.y !== y) continue;
        const pkKey = `picked:${this.map.id}:${pk.x}:${pk.y}:${pk.itemId}`;
        if (this.alreadyPicked(pk)) continue;
        if (!this.pickupCondMet(pk)) {
          if (d.flags['lastPkHint:' + pkKey] !== this.map.id || performance.now() - (d.flags['lastPkTime'] || 0) > 4000) {
            SD.toast(pk.hintText || '现在还拿不到。', 'warn');
            d.flags['lastPkHint:' + pkKey] = this.map.id;
            d.flags['lastPkTime'] = performance.now();
          }
          continue;
        }
        d.flags[pkKey] = true;
        SD.state.addItem(pk.itemId, 1);
        SD.journal.sync();
      }

      // 隐藏密室区域判定
      for (const hz of this.map.hiddenZones || []) {
        const r = hz.rect;
        if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) {
          if (!d.hiddenRoomsFound.includes(this.map.index)) {
            d.hiddenRoomsFound.push(this.map.index);
            if (d.hiddenRoomsFound.length === 1) SD.state.grantAch('a20');
            if (d.hiddenRoomsFound.length >= 5) SD.state.grantAch('a21');
            SD.toast('你找到了一间隐藏密室！', 'good');
            this.checkHiddenRoomsDone();
          }
        }
      }

      // 尖刺
      if (ch === 'k' && !d.flags.m2_stone_lit) {
        if (performance.now() < this.spikeCd) return;
        this.spikeCd = performance.now() + 800;
        SD.audio.play('spike');
        this.player.x = fromX; this.player.y = fromY;
        this.player.px = fromX; this.player.py = fromY;
        SD.toast('尖刺猛地弹起。那一点暗光，和远处的藤纹一明一灭。', 'warn');
        this.shakes = 6;
        return;
      }

      // 溪流滑石（地图2）
      if (ch === 'S') {
        const s = (this.map.slipStones || []).find(s => s.x === x && s.y === y);
        if (s && s.slippery) {
          SD.audio.play('crack');
          const ry = Math.min(this.map.h - 2, y + 1);
          if (!this.isSolidStatic(x, ry)) {
            this.player.x = x; this.player.y = ry; this.player.px = x; this.player.py = ry;
            this.player.fromX = x; this.player.fromY = ry;
          }
          this.player.path = [];
          this.pendingTarget = null;
          SD.toast('鞋底一滑，掌心全是湿绿的苔痕。', 'warn', 4200);
          this.shakes = 5;
          return;
        } else {
          SD.toast(SD.ENV_TEXTS.streamCross, 'info', 2000);
        }
      }
      // 溪流过河成功判定
      if (this.map.id === 'map2' && y <= 5 && x >= 3 && x <= 7 && fromY >= 6) {
        if (!d.flags.m2_stream_done) {
          d.flags.m2_stream_done = true;
          this.envSolved('m2_stream');
          SD.toast('你踩着干爽的石块稳稳过了溪！', 'good');
        }
      }

      // 地图1刻字石板（踩上去即触发顺序判定）
      if (this.map.stoneTiles) {
        const st = this.map.stoneTiles.find(s => s.x === x && s.y === y);
        if (st) this.handleStoneYear(st.year, st.label);
      }

      // 地图5升降台阶
      if (this.map.stairsTiles) {
        const st = this.map.stairsTiles.find(s => s.x === x && s.y === y);
        if (st) this.handleStairSigil(st.sigil);
      }

      // 地图5死路
      for (const de of this.map.deadEnds || []) {
        if (de.x === x && de.y === y) {
          const list = d.flags.deadEndsVisited || [];
          if (!list.includes(de.id)) {
            list.push(de.id); d.flags.deadEndsVisited = list;
            SD.toast(SD.ENV_TEXTS.deadEndFound, 'warn');
            this.checkAch23();
          }
        }
      }

      // 冰面滑行
      if (ch === 'i' && !this.falling) {
        this.doIceSlide(x, y, fromX, fromY);
        return;
      }

      // 掉落裂隙
      if (ch === 'X') {
        this.triggerFall();
        return;
      }

      // 终点
      if (x === this.map.goal.x && y === this.map.goal.y) {
        this.handleGoal();
      }

      // 靠近自动交互（点交互未关闭且未完成的点位）
      if (!SD.ui.isModalOpen() && !this.falling) {
        this.checkAutoInteract();
      }
      SD.ui.refreshHUD();
      SD.state.save();
    }

    pickupCondMet(pk) {
      if (!pk.cond) return true;
      const f = SD.state.data.flags;
      switch (pk.cond) {
        case 'candles': return !!(f.candle_w_lit && f.candle_e_lit) || !!f.candles_lit;
        case 'groom_hint': return !!f.groom_hint;
        case 'light': return this.hasLight();
        case 'pilgrim_given': return !!f.pilgrim_given;
        case 'reflection_done': return !!f.reflection_done;
        case 'stele_aligned': return !!f.stele_aligned;
        default: return !!f[pk.cond];
      }
    }

    doIceSlide(x, y, fromX, fromY) {
      const dir = dirFromDelta(x - fromX, y - fromY);
      const p = this.player;
      const clickRoute = this.iceClickRoute;
      const stopAt = clickRoute?.path === p.path ? clickRoute.target : null;
      const slideCells = this.iceTrail(x, y, dir, stopAt);
      // 滑行动画会自行走完这些格子，从鼠标路线中移除重复的步子。
      for (const [tx, ty] of slideCells) {
        if (!p.path.length) break;
        const [nx, ny] = p.path[0];
        if (nx !== tx || ny !== ty) {
          p.path = [];
          this.pendingTarget = null;
          break;
        }
        p.path.shift();
      }
      this.startSlide(p,dir,slideCells);
    }
    iceTrail(x, y, dir, stopAt = null) {
      if (stopAt && x === stopAt[0] && y === stopAt[1]) return [];
      const [dx,dy] = DIRS[dir];
      let cx = x, cy = y;
      const slideCells = [];
      let nx = cx + dx, ny = cy + dy;
      while (this.charAt(nx, ny) === 'i' || (this.charAt(nx, ny) === 'X' && this.map.iceFallTiles && this.map.iceFallTiles.some(([ix, iy]) => ix === nx && iy === ny))) {
        if (this.isSolidStatic(nx, ny, false) && this.charAt(nx, ny) !== 'X') break;
        slideCells.push([nx, ny]);
        nx += dx; ny += dy;
      }
      const claw = SD.state.has('ice_claw') || SD.state.data.flags.ice_claw_equipped;
      if (claw) {
        const half = Math.ceil(slideCells.length / 2);
        slideCells.length = half;
      }
      if (stopAt) {
        const index = slideCells.findIndex(([tx, ty]) => tx === stopAt[0] && ty === stopAt[1]);
        if (index >= 0) slideCells.length = index + 1;
      }
      return slideCells;
    }
    startSlide(p,dir,slideCells) {
      // 逐格滑行：直接顺次走格，onEnter 不再递归触发滑（用 sliding 标记）
      this.sliding = true;
      let warnOnSlip = p.fromKeyboard;
      const stepNext = () => {
        if (!this.running) return;
        const endCh = this.charAt(p.x, p.y);
        // 滑行中改点前方的冰格，抵达新目标时就停下。
        const click = this.pendingClick;
        if (endCh === 'i' && click?.tx === p.x && click.ty === p.y) {
          this.pendingClick = null;
          this.iceClickRoute = null;
          p.path = [];
          slideCells.length = 0;
        }
        if (!slideCells.length) {
          this.sliding = false;
          this.onSlideArrive = null;
          SD.state.data.positions[this.map.index] = { x: p.x, y: p.y };
          if (!p.path.length) this.iceClickRoute = null;
          // 滑出冰面后再检查普通触发（如裂隙/自动交互）
          if (endCh !== 'i') {
            if (endCh === 'X') this.triggerFall();
            else {
              this.checkAutoInteract();
              // 若滑出到了门口/终点等也走一遍非冰格检测
              if (p.x === this.map.goal.x && p.y === this.map.goal.y) this.handleGoal();
            }
          }
          SD.ui.refreshHUD();
          return;
        }
        const [tx, ty] = slideCells.shift();
        // 如果中途被挡住（NPC/机关在冰面上）停止滑行
        if (this.isSolidStatic(tx, ty, false) && this.charAt(tx, ty) !== 'X') {
          this.sliding = false;
          return;
        }
        const fx = p.x, fy = p.y;
        p.dir = dir; p.fromX = fx; p.fromY = fy; p.toX = tx; p.toY = ty; p.t = 0; p.moving = true; p.iceStep = true;
        this.onSlideArrive = () => {
          if (this.charAt(p.x, p.y) === 'X') { this.sliding = false; this.triggerFall(); return; }
          // 松开方向键后仍滑到下一格，才提示玩家这段额外的位移。
          if (warnOnSlip && !this.keys.has(dir) && !this.pendingClick && !SD.ui.isModalOpen()) {
            warnOnSlip = false;
            const now = performance.now();
            if (now - this.lastIceSlipWarning >= 4500) {
              this.lastIceSlipWarning = now;
              SD.toast('冰面太滑了，你不小心滑过了头。', 'warn', 2400);
            }
          }
          stepNext();
        };
      };
      stepNext();
    }

    triggerFall() {
      if (this.falling) return;
      this.falling = true;
      const fallToken = this.fallToken = Symbol();
      this.pendingClick = null;
      this.pendingTarget = null;
      this.player.path = [];
      SD.audio.play('crack');
      SD.toast('脚下的冰面裂开了！你坠了下去……', 'warn');
      this.fade = 0.01;
      setTimeout(() => {
        if (this.fallToken !== fallToken) return;
        this.relocatePlayer(this.safePoint());
        setTimeout(() => {
          if (this.fallToken !== fallToken) return;
          this.fallToken = null;
          this.falling = false;
          this.fade = 0;
          this.closedAutoId = null;
          this.checkAutoInteract();
          SD.state.save();
        }, 500);
      }, 900);
    }

    // ---------- 环境机关逻辑 ----------
    envSolved(envId) {
      const f = SD.state.data.flags;
      if (!f['env:' + envId]) f['env:' + envId] = true;
      const all = SD.ENV_PUZZLES.every(p => f['env:' + p.id]);
      if (all) SD.state.grantAch('a22');
      this.checkAchHiddenSide();
    }
    checkAchHiddenSide() {
      SD.state.checkCodexAndAch();
      SD.state.save();
    }
    checkAch23() {
      const f = SD.state.data.flags;
      if (f.onewayReverseTried && (f.deadEndsVisited || []).length >= 2) SD.state.grantAch('a23');
    }

    handleStoneYear(year, label) {
      const d = SD.state.data;
      const f = d.flags;
      d.flags.obj_stones_seen = true;
      if (f.m1_stones_done) return;
      const seq = f.stoneSeq || [];
      const want = this.map.stoneOrder[seq.length];
      if (year === want) {
        seq.push(year); f.stoneSeq = seq;
        SD.audio.play('stone');
        if (seq.length >= this.map.stoneOrder.length) {
          f.m1_stones_done = true;
          f.m1_side_open = true;
          this.envSolved('m1_stone');
          SD.audio.play('door');
          SD.toast(SD.ENV_TEXTS.stoneAllDone, 'good');
          this.shakes = 8;
        } else {
          SD.toast(SD.ENV_TEXTS.stoneCorrect(year, label) + `（${seq.length}/3）`, 'info', 2600);
        }
      } else {
        f.stoneSeq = [];
        SD.audio.play('fail');
        this.shakes = 4;
        SD.toast(SD.ENV_TEXTS.stoneWrong, 'warn');
      }
      SD.state.save();
    }

    lightCandle(objId) {
      const f = SD.state.data.flags;
      const key = objId + '_lit';
      if (f[key]) { SD.toast('这盏烛台已经亮着了，烛火安安静静的。', 'info'); return; }
      f[key] = true;
      SD.audio.play('door');
      if (f.candle_w_lit && f.candle_e_lit) {
        f.candles_lit = true;
        SD.toast('两盏烛台都亮了！大厅暖了起来，长凳下似乎有金属光一闪——东墙的刻字石板也看清了：132 砌基、217 立训、309 封心。', 'good', 6500);
        SD.state.checkCodexAndAch();
      } else {
        SD.toast(SD.ENV_TEXTS.candleLit, 'info');
      }
      SD.state.save();
    }

    handleStairSigil(sigil) {
      const d = SD.state.data;
      const f = d.flags;
      f.m5_stairs_seen = true;
      if (f.m5_stairs_done) return;
      const seq = d.stairsSeq || [];
      const prog = f.stairsProg || [];
      const labelMap = { sun: '日纹台', moon: '月纹台', star: '星纹台' };
      const want = seq.length ? seq[prog.length] : SD.state.wingSequence()[prog.length];
      if (sigil === want) {
        prog.push(sigil);
        f.stairsProg = prog;
        SD.audio.play('stone');
        if (prog.length >= 3) {
          f.m5_stairs_done = true;
          f.m5_stairs_open = true;
          this.envSolved('m5_stairs');
          SD.audio.play('pass');
          SD.toast('三段石台依次升起、严丝合缝地拼在一起！通往祭坛中路的桥显形了。', 'good');
        } else {
          SD.toast(SD.ENV_TEXTS.stairsStep(labelMap[sigil], true) + `（${prog.length}/3）`, 'info', 2400);
        }
      } else {
        f.stairsProg = [];
        f.stairsErrors = (f.stairsErrors || 0) + 1;
        SD.audio.play('fail');
        this.shakes = 6;
        SD.toast(SD.ENV_TEXTS.stairsStep(labelMap[sigil], false), 'warn');
      }
      SD.state.save();
    }

    readPillar(pillarIndex) {
      if (![1, 2, 3].includes(pillarIndex)) return '';
      const f = SD.state.data.flags;
      const texts = {
        1: '西北角 · 第一柱\n「……唯持敬意……」\n笔画又直又深，槽底积着一层青灰色的石粉。',
        2: '井边 · 第二柱\n表层的字还带着凿口：「……携宝争先者……」\n侧过灯光，下面另有一道积着青灰石粉的旧刻：「……不携一物者……」两行字压在了一起。',
        3: '内环北侧 · 第三柱\n「……可过此门。」\n末笔几乎穿透了石面，凿痕深处也留着青灰色的石粉。',
      };
      const list = pillarReads(f);
      if (!list.includes(pillarIndex)) list.push(pillarIndex);
      f.m3_pillar_reads = list;
      if (list.length === 3 && !f.m3_pillars_read) {
        f.m3_pillars_read = true;
        this.envSolved('m3_insc');
        SD.audio.play('pass');
      }
      const status = f.m3_tablet_done ? '东环的石碑已经听过你的判断。'
        : f.m3_pillars_read ? '三处拓片都记下了。井边那两行，哪一行和另外两根柱子出自同一只手？带上照明，去东环石碑前说说你的判断。'
        : `已记下 ${list.length}/3 处。 ${SD.journal.pillar(list.length)}`;
      SD.journal.sync();
      SD.state.save();
      return texts[pillarIndex] + '\n\n' + status;
    }

    openCache() {
      const f = SD.state.data.flags;
      f.m3_cache_seen = true;
      if (f.m3_cache_open) return { text: '暗格已经空了，只剩一块垫铁盒用的油布。', done: true };
      if (!SD.state.has('jailer_key')) return { text: '砖缝卡得很死，硬抠只会弄伤手。暗格的锁孔和侧牢铁门是同一种锁——需要狱卒的钥匙。' };
      if (!this.hasLight()) return { text: '借着手里的光你能看清锁孔，可暗格深处黑漆漆的。带一件照明（火把、提灯或点亮的灯）再来吧。' };
      f.m3_cache_open = true;
      this.envSolved('m3_cache');
      SD.state.addItem('spare_torch', 1);
      SD.audio.play('pass');
      SD.state.save();
      return { text: SD.ENV_TEXTS.cacheOpen, done: true };
    }

    openLever() {
      const f = SD.state.data.flags;
      f.obj_lever_seen = true;
      if (!SD.state.has('jailer_key')) {
        SD.toast('闸柄锁孔锈死了，需要狱卒钥匙插进去才扳得动。', 'warn');
        return;
      }
      f.boulderPauseUntil = Date.now() + 30000;
      f.boulder_paused_once = true;
      SD.audio.play('stone');
      SD.toast('总闸咔哒一声被拉下！地窟里的落石机关停转三十秒——趁现在跑！', 'good', 4000);
      SD.state.checkCodexAndAch();
      SD.state.save();
    }

    fixBridge() {
      const f = SD.state.data.flags;
      if (f.bridge_fixed) { SD.toast('桥已经修好了，木板踩上去稳稳的。', 'info'); return; }
      if (!SD.state.has('wood_log', 3)) {
        SD.toast(`修这座断桥需要 3 根木料，你手头只有 ${SD.state.count('wood_log')} 根。林地里还有散落的木料。`, 'warn');
        return;
      }
      SD.state.removeItem('wood_log', 3);
      f.bridge_fixed = true;
      SD.audio.play('door');
      SD.toast('你把三根结实的木料架在断桥缺口上，钉牢压实——一条通往东北洞窟的近路桥修好了！', 'good', 4500);
      SD.state.save();
    }

    turnMirror(idx) {
      const f = SD.state.data.flags;
      if (!(f.m5_east_lit && f.m5_west_lit)) {
        SD.toast('铜镜冰凉晦暗——先让东西两翼的符文都亮起来，光路才有光可引。', 'warn');
        return;
      }
      const list = f.mirror_aligned || [];
      if (!list.includes(idx)) list.push(idx);
      f.mirror_aligned = list;
      if (list.length >= 4) {
        f.m5_mirrors_done = true;
        f.m5_stairs_done = true; // 光路捷径也能显形中路
        SD.audio.play('pass');
        SD.toast(SD.ENV_TEXTS.mirrorTurn(4, true), 'good', 5000);
      } else {
        SD.audio.play('click');
        SD.toast(SD.ENV_TEXTS.mirrorTurn(list.length, false), 'info');
      }
      SD.state.save();
    }

    handleGoal() {
      const d = SD.state.data;
      const idx = this.map.index;
      if (idx === 1 && !d.flags.m1_door1_open) {
        SD.toast('北侧木门还关着。', 'warn'); return;
      }
      if (idx === 2 && !SD.state.has('forest_key')) {
        SD.toast('洞口的铁锁生了锈，锁眼旁还挂着半截猎绳。', 'warn', 4200);
        // 退回一格
        this.player.x = this.player.fromX || this.player.x;
        this.player.y = this.player.fromY || (this.player.y + 1);
        return;
      }
      if (idx === 3 && !d.flags.m3_gate_open) { SD.toast('闸口还没开。', 'warn'); return; }
      if (idx === 3 && !d.flags.m3_tablet_done && !d.clearedMaps[3]) {
        SD.toast('冰封的台阶上缺了一方青石。凹痕里回荡着东侧石碑的低鸣。', 'lore', 4100);
        return;
      }
      if (idx === 4 && !d.flags.m4_ice_bridge_frozen) { SD.toast('断桥还没冻结成通路。', 'warn'); return; }
      if (idx === 5) {
        if (d.flags.done_m5_phantom) { SD.ui.startEnding('true'); return; }
        SD.toast('祭坛前的白色人影拦住了你——先把该说的话说完。', 'warn');
        return;
      }
      this.pendingClick = null;
      this.player.path = [];
      SD.state.completeMap(idx);
      SD.ui.showMapClear(idx);
    }

    // 靠近不再自动弹交流窗口，只触发对方头顶冒说话气泡（并轻轻响一声人声）。
    // 真正进入交流统一由玩家按 E 或主动点击触发；再按 E 退出。
    checkAutoInteract() {
      if (!this.running || this.falling) return;
      this.bubbleHeard = this.bubbleHeard || {};
      if (SD.ui.isModalOpen()) return;
      const list = this.getNearbyBubblePoints();
      for (const { pt, text } of list) {
        const sig = text.slice(0, 24);
        if (this.bubbleHeard[pt.id] !== sig) {
          this.bubbleHeard[pt.id] = sig;
          const t = SD.TEXTS[pt.id];
          if (t && t.voice && !SD.state.data.flags['done_' + pt.id]) {
            SD.audio.blip(t.voice, !!t.hidden);
          }
          if (!pt.device && pt.id !== 'm5_oldwoman') {
            SD.state.data.flags['met_' + pt.id] = true;
          }
        }
      }
    }

    getBubbleSpeech(pt) {
      const t = SD.TEXTS[pt.id];
      if (!t) return '';
      const d = SD.state.data, f = d.flags;
      const done = !!f['done_' + pt.id];
      const rIdx = Math.min(t.rounds.length - 1, f['rounds_' + pt.id] || 0);
      if (!done) {
        if (pt.id === 'm1_warden' && !rIdx) return '想从这儿过去，来访木牌先拿出来给我瞧瞧。';
        if (pt.id === 'm2_elder' && !SD.investigation.complete(f)) {
          if (!f.m2_denial) return '也不知道我徒弟，现在在哪儿。';
          if (!SD.investigation.hasProof(f)) return '也不知那一截白布，还在不在老地方。';
          return '东西我认了。你还有什么想问我的？';
        }
        if (pt.id === 'm3_guard') return '旧年的铁环，骨头上的纹。你带来了么？';
        if (pt.id === 'm4_mech') return '凹痕又细又长，只一道，摸上去冷得像冰。';
        if (pt.id === 'm4_pilgrim' && !f.pilgrim_warm) return '冷……冷得钻骨头……';
        if (pt.id === 'm5_core' && !(f.m5_east_lit && f.m5_west_lit)) return '两翼的话还没到齐。';
      }
      this._bubbleLineCache = this._bubbleLineCache || {};
      const ck = `${this.map.id}:${pt.id}:${done ? 1 : 0}:${rIdx}:${d.playerName}`;
      if (this._bubbleLineCache[ck]) return this._bubbleLineCache[ck];
      const src = done ? (t.after || t.rounds[rIdx].hint) : (t.rounds[rIdx] && t.rounds[rIdx].hint);
      const fromFixed = !done && src && !f['over_bubble_fixed_' + pt.id] && t.fixedHint;
      const raw = fromFixed || src || t.fixedHint || '';
      // 有对白的提示保留所有说出口的话，没有对白时显示完整的调查描述。
      const quotes = [...raw.matchAll(/「([^」]+)」/g)].map(m => m[1].trim()).filter(Boolean);
      const out = SD.fillName(quotes.length ? quotes.join(' ') : raw.trim(), d.playerName);
      if (fromFixed) f['over_bubble_fixed_' + pt.id] = true;
      this._bubbleLineCache[ck] = out;
      return out;
    }

    // 返回当前应在头顶冒气泡的附近点位（曼哈顿距离 ≤ 2，最多取最近 2 人，避免一屏气泡叠在一起）
    getNearbyBubblePoints() {
      if (!this.map) return [];
      const px = this.player.x, py = this.player.y;
      const f = SD.state.data.flags;
      const out = [];
      for (const pt of this.map.points || []) {
        if (pt.device || pt.id === 'm5_oldwoman' || pt.walkable === true) continue;
        if (!SD.TEXTS[pt.id]) continue;
        const dist = Math.abs(pt.x - px) + Math.abs(pt.y - py);
        if (dist > 2 || dist < 0) continue;
        if (pt.hidden && !f['secret_seen:' + pt.id] && dist > 1) continue;
        const text = this.getBubbleSpeech(pt);
        if (text) out.push({ pt, text, dist });
      }
      out.sort((a, b) => a.dist - b.dist || a.pt.y - b.pt.y);
      return out.slice(0, 2);
    }

    questStartArrows() {
      if (SD.ui.isModalOpen()) return [];
      const { map } = this;
      const { flags, clearedMaps } = SD.state.data;
      if (clearedMaps[map.index] || flags['done_' + map.questStart]) return [];
      const pt = map.points.find(point => point.id === map.questStart);
      if (!pt) return [];
      return [{
        pt,
        x: pt.x * T + T / 2 - this.camX,
        y: Math.max(30, pt.y * T - this.camY + (SD.mapCast?.headOffset(pt) ?? -8) - 4),
      }];
    }

    drawQuestStartArrows(ctx, now, arrows) {
      if (!arrows.length) return;
      const bob = this.reducedMotion?.matches ? 0 : Math.sin(now / 220) * 4;
      ctx.save();
      ctx.fillStyle = '#ffda71';
      ctx.strokeStyle = '#281a10';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      for (const { x, y } of arrows) {
        const tip = y + bob;
        ctx.beginPath();
        ctx.moveTo(x - 4, tip - 23);
        ctx.lineTo(x + 4, tip - 23);
        ctx.lineTo(x + 4, tip - 10);
        ctx.lineTo(x + 10, tip - 10);
        ctx.lineTo(x, tip);
        ctx.lineTo(x - 10, tip - 10);
        ctx.lineTo(x - 4, tip - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 保持与 E 键原本的优先级一致：脚下优先，同距离先人物/点位，再场景物件。
    nearbyInteractionTargets() {
      const { x, y } = this.player;
      const targets = [];
      for (const pt of this.map.points || []) {
        const distance = Math.abs(pt.x - x) + Math.abs(pt.y - y);
        if (distance <= 1) targets.push({ kind: 'point', ref: pt, distance });
      }
      for (const obj of this.map.sceneObjects || []) {
        const distance = Math.abs(obj.x - x) + Math.abs(obj.y - y);
        if (distance <= 1) targets.push({ kind: 'scene', obj, distance });
      }
      return targets.sort((a, b) => a.distance - b.distance);
    }

    placeInteractionPrompt(pt, width, height, unit, occupied, arrow, placement = 'near') {
      const x = pt.x * T + T / 2 - this.camX;
      const tileTop = pt.y * T - this.camY;
      const head = tileTop + (SD.mapCast?.headOffset(pt) ?? -8);
      const gap = 5 * unit;
      const tail = 5 * unit;
      const clampLeft = x => Math.max(gap, Math.min(VW - width - gap, x));
      const left = clampLeft(x - width / 2);
      const clampTop = y => Math.max(gap, Math.min(VH - height - gap, y));
      const sideTop = clampTop(head + 9 - height / 2);
      const above = (arrow ? arrow.y - 29 : head) - height - tail - gap;
      const below = tileTop + T + tail + gap;
      const candidates = [
        { x: left, y: above, side: 'bottom' },
        { x: x + 16 + tail + gap, y: sideTop, side: 'left' },
        { x: x - 16 - tail - gap - width, y: sideTop, side: 'right' },
        { x: left, y: below, side: 'top' },
      ];
      // 在上、下侧挪半格还能对准对象头顶，也能避开邻近的箭头或玩家。
      const offset = Math.min(width * 0.36, T * 0.6);
      for (const dx of [-offset, offset]) {
        const x = clampLeft(left + dx);
        candidates.push({ x, y: above, side: 'bottom' }, { x, y: below, side: 'top' });
      }
      const fits = b => b.x >= gap && b.y >= gap && b.x + width <= VW - gap && b.y + height <= VH - gap;
      let box = candidates.find(b => fits(b) && occupied.every(o =>
        b.x >= o.x + o.w + gap || b.x + width + gap <= o.x ||
        b.y >= o.y + o.h + gap || b.y + height + gap <= o.y
      ));
      if (!box && placement !== 'near') {
        // 窄屏上完整台词比紧贴角色更重要。用最近的空位，优先避开玩家和任务箭头。
        const xs = [left, gap, VW - width - gap];
        const ys = [clampTop(above), sideTop, clampTop(below), gap, VH - height - gap];
        for (const other of occupied) {
          xs.push(clampLeft(other.x - width - gap), clampLeft(other.x + other.w + gap));
          ys.push(clampTop(other.y - height - gap), clampTop(other.y + other.h + gap));
        }
        let leastCovered = Infinity;
        let closest = Infinity;
        for (const bx of xs) for (const by of ys) {
          const side = by + height <= head ? 'bottom' : by >= head ? 'top' : bx >= x ? 'left' : 'right';
          const candidate = { x: bx, y: by, side };
          if (!fits(candidate)) continue;
          const covered = occupied.reduce((area, o) => area +
            Math.max(0, Math.min(bx + width, o.x + o.w) - Math.max(bx, o.x)) *
            Math.max(0, Math.min(by + height, o.y + o.h) - Math.max(by, o.y)), 0);
          if (covered && placement !== 'any') continue;
          const distance = Math.abs(bx + width / 2 - x) + Math.abs(by + height / 2 - head);
          if (covered < leastCovered || (covered === leastCovered && distance < closest)) {
            leastCovered = covered;
            closest = distance;
            box = candidate;
          }
        }
      }
      if (!box) return null;
      const vertical = box.side === 'left' || box.side === 'right';
      const axis = vertical ? (head + 9 - box.y) / unit : (x - box.x) / unit;
      return {
        ...box, w: width, h: height,
        pointer: Math.max(7, Math.min((vertical ? height : width) / unit - 7, axis)),
      };
    }

    interactionTextLayouts(ctx, text, maxWidth) {
      const cache = this.interactionTextCache;
      const key = maxWidth + ':' + text;
      if (cache.has(key)) return cache.get(key);
      const layouts = [11.5, 10.5, 10, 9.5].map(fontSize => {
        ctx.font = fontSize + 'px ' + PROMPT_FONT;
        const lines = [];
        let line = '';
        for (const glyph of text) {
          if (glyph === '\n') {
            lines.push(line);
            line = '';
            continue;
          }
          if (line && ctx.measureText(line + glyph).width > maxWidth) {
            const chars = Array.from(line);
            const last = chars.pop();
            const stick = chars.length && (/[，。！？、：；」』）…]/.test(glyph) || /[「『（“]/.test(last)) &&
              ctx.measureText(last + glyph).width <= maxWidth;
            lines.push(stick ? chars.join('') : line);
            line = stick ? last : '';
          }
          line += glyph;
        }
        lines.push(line);
        const lineHeight = Math.ceil(fontSize * 1.3);
        const width = Math.max(58, Math.ceil(Math.max(...lines.map(value => ctx.measureText(value).width))) + 16);
        return { lines, fontSize, lineHeight, width, height: 12 + lines.length * lineHeight };
      });
      // 短句用较大的字，长句先缩字号再增加行数。
      const compact = layouts.findIndex(layout => layout.lines.length <= 3);
      const result = layouts.slice(compact < 0 ? 2 : compact);
      cache.set(key, result);
      return result;
    }

    drawFieldPrompt(ctx, box, unit, prompt) {
      const { side } = box;
      const w = box.w / unit;
      const h = box.h / unit - (prompt.action ? 10 : 0);
      const pointer = side === 'left' || side === 'right' ? Math.max(9, Math.min(h - 9, box.pointer))
        : Math.max(10, Math.min(w - 10, box.pointer));
      ctx.save();
      ctx.translate(box.x, box.y);
      ctx.scale(unit, unit);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      if (side === 'top') { ctx.lineTo(pointer - 5, 0); ctx.lineTo(pointer, -6); ctx.lineTo(pointer + 5, 0); }
      ctx.lineTo(w - 4, 0); ctx.lineTo(w, 4);
      if (side === 'right') { ctx.lineTo(w, pointer - 5); ctx.lineTo(w + 6, pointer); ctx.lineTo(w, pointer + 5); }
      ctx.lineTo(w, h - 4); ctx.lineTo(w - 4, h);
      if (side === 'bottom') { ctx.lineTo(pointer + 5, h); ctx.lineTo(pointer, h + 6); ctx.lineTo(pointer - 5, h); }
      ctx.lineTo(4, h); ctx.lineTo(0, h - 4);
      if (side === 'left') { ctx.lineTo(0, pointer + 5); ctx.lineTo(-6, pointer); ctx.lineTo(0, pointer - 5); }
      ctx.lineTo(0, 4); ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.fillStyle = prompt.hidden ? '#f2dfc1e6' : '#fff1d4e0';
      ctx.strokeStyle = '#382417';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#c09251';
      ctx.lineWidth = .6;
      ctx.beginPath();
      ctx.roundRect(2.3, 2.3, w - 4.6, h - 4.6, 2);
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#372317';
      if (prompt.lines) {
        const { lines, fontSize, lineHeight } = prompt;
        ctx.font = fontSize + 'px ' + PROMPT_FONT;
        lines.forEach((line, i) => ctx.fillText(line, w / 2, 6 + (i + .5) * lineHeight));
      }
      if (prompt.action) {
        const kx = side === 'bottom' && pointer > w / 2 ? 5 : w - 43;
        ctx.fillStyle = '#382417';
        ctx.beginPath(); ctx.roundRect(kx, h - 3, 38, 13, 2); ctx.fill();
        ctx.fillStyle = '#f6ce80';
        ctx.beginPath(); ctx.roundRect(kx + 2, h - 1.5, 10, 10, 1); ctx.fill();
        ctx.fillStyle = '#382417';
        ctx.font = 'bold 8px ' + PROMPT_FONT;
        ctx.fillText('E', kx + 7, h + 4);
        ctx.fillStyle = '#ffedc7';
        ctx.font = '9px ' + PROMPT_FONT;
        ctx.fillText(prompt.action, kx + 24.5, h + 4);
      }
      ctx.restore();
    }

    drawInteractionPrompts(ctx, arrows) {
      if (SD.ui.isModalOpen() || this.falling || SD.prologue.active) return;
      const [target] = this.nearbyInteractionTargets();
      const primary = target?.ref || target?.obj;
      const crystalLocked = pt => pt.id === 'm4_crystals' && SD.state.equipped('hat') !== 'hat_wreath';
      const nearby = this.getNearbyBubblePoints().filter(({ pt }) => pt !== primary && !crystalLocked(pt));
      if (!primary && !nearby.length) return;

      const zoom = (this.canvas.clientWidth || VW) / VW;
      const unit = Math.max(.7, Math.min(4, 1.05 / zoom));
      const occupied = arrows.map(({ x, y }) => ({ x: x - 12, y: y - 29, w: 24, h: 35 }));
      occupied.push({
        x: this.player.px * T + 9 - this.camX,
        y: this.player.py * T - 7 - this.camY,
        w: 30, h: T + 7,
      });
      const actors = this.map.points.filter(pt => !pt.device && !crystalLocked(pt)).map(pt => {
        const head = SD.mapCast?.headOffset(pt) ?? -8;
        return { x: pt.x * T + 7 - this.camX, y: pt.y * T + head - this.camY, w: 34, h: T - head };
      });
      const maxWidth = Math.max(45, Math.min(153, Math.floor(VW / unit) - 27));
      ctx.save();
      const draw = (pt, layout, action, placement, scale = unit) => {
        const { width, height } = layout;
        const w = width * scale, h = (height + (action ? 10 : 0)) * scale;
        const arrow = arrows.find(a => a.pt === pt);
        const box = (placement === 'near' && this.placeInteractionPrompt(pt, w, h, scale, [...occupied, ...actors], arrow)) ||
          this.placeInteractionPrompt(pt, w, h, scale, occupied, arrow, placement);
        if (!box) return false;
        this.drawFieldPrompt(ctx, box, scale, { ...layout, action, hidden: pt.hidden });
        occupied.push(box);
        return true;
      };

      if (primary) {
        const isTalk = primary.id === 'm5_oldwoman' || (!primary.device && SD.TEXTS[primary.id] &&
          SD.TEXTS[primary.id].kind !== 'device' && !crystalLocked(primary));
        const action = isTalk ? '交谈' : '调查';
        const text = crystalLocked(primary) ? '冰晶微光' : primary.label || this.getBubbleSpeech(primary) ||
          (primary.id === 'm5_oldwoman' ? '守灯的老妇' : action);
        const layouts = this.interactionTextLayouts(ctx, text, maxWidth);
        const smallest = layouts.at(-1);
        const shown = layouts.some(layout => draw(primary, layout, action, 'near')) ||
          draw(primary, smallest, action, 'around') ||
          [.9, .82, .74].some(ratio => draw(primary, smallest, action, 'around', unit * ratio));
        if (!shown) draw(primary, smallest, action, 'any', unit * .74);
      }

      for (const { pt, text } of nearby.slice(0, primary ? 1 : 2)) {
        const layouts = this.interactionTextLayouts(ctx, text, maxWidth);
        layouts.some(layout => draw(pt, layout, null, 'near'));
      }
      ctx.restore();
    }

    closeDialogueFor(id) {
      this.closedAutoId = id || this.closedAutoId;
    }

    tryManualInteract() {
      const [target] = this.nearbyInteractionTargets();
      if (target) this.triggerTarget(target);
      else SD.toast('走近人物或物件，按 E 交谈或调查。', 'info', 2600);
    }

    triggerTarget(target) {
      if (!target) return;
      this.closedAutoId = target.ref ? target.ref.id : null;
      if (target.kind === 'point' && target.ref) SD.ui.interactPoint(target.ref);
      else if (target.obj) SD.ui.interactSceneObject(target.obj);
    }

    onModalClosed(id) {
      this.closedAutoId = id || null;
      SD.ui.refreshHUD();
      SD.state.save();
    }

    checkHiddenRoomsDone() { SD.state.save(); }

    // ---------- 帧循环 ----------
    update(dt, now) {
      const p = this.player;
      // 行走补间
      p.through = false;
      if (p.moving) {
        const previous = p.t;
        p.t += dt / (p.iceStep ? SLIDE_MS : WALK_MS);
        if (!p.iceStep && previous < .5 && p.t >= .5) SD.audio.play('step', this.map.theme);
        if (p.t >= 1) {
          p.t = 1;
          p.moving = false;
          p.px = p.toX; p.py = p.toY;
          p.x = p.toX; p.y = p.toY;
          const isIce = p.iceStep;
          p.iceStep = false;
          if (!isIce) {
            this.onEnterTile(p.x, p.y, p.fromX, p.fromY);
            p.through = !this.falling && !SD.ui.isModalOpen() &&
              !!(p.path.length || this.keys.size || (this.bufDir && now - this.bufAt < 120));
            p.fromKeyboard = false;
          } else {
            this.onSlideArrive && this.onSlideArrive();
          }
        } else {
          p.px = p.fromX + (p.toX - p.fromX) * p.t;
          p.py = p.fromY + (p.toY - p.fromY) * p.t;
        }
      } else if (!this.knockback && !SD.ui.isModalOpen() && !this.falling) {
        // 输入缓冲（120ms）与持续按键优先，其次寻路
        const buffered = this.bufDir && now - this.bufAt < 120 ? this.bufDir : null;
        if (this.bufDir && now - this.bufAt >= 120) this.bufDir = null;
        const held = ['up', 'down', 'left', 'right'].find(d => this.keys.has(d));
        if (buffered || held) {
          this.tryStep(buffered || held, { fromKeyboard: true });
        } else if (this.pendingClick) {
          const { tx, ty, isDrag } = this.pendingClick;
          this.handleTileClick(tx, ty, isDrag);
        } else if (p.path.length) {
          const [nx, ny] = p.path.shift();
          const dx = nx - p.x, dy = ny - p.y;
          const ok = Math.abs(dx) + Math.abs(dy) === 1 && this.tryStep(dirFromDelta(dx, dy));
          if (!ok) { p.path = []; this.pendingTarget = null; }
        } else if (this.pendingTarget) {
          const t = this.pendingTarget;
          this.pendingTarget = null;
          this.triggerTarget(t);
        }
      }

      // 落石击飞抛物线补间（击退期间锁定输入，落地后一次性落定坐标）
      if (this.knockback) {
        const kb = this.knockback;
        kb.t = Math.min(1, kb.t + dt / kb.dur);
        const u = kb.t < .5 ? 2 * kb.t * kb.t : 1 - Math.pow(-2 * kb.t + 2, 2) / 2;
        p.px = kb.fromPx + (kb.toX - kb.fromPx) * u;
        p.py = kb.fromPy + (kb.toY - kb.fromPy) * u;
        p.x = Math.round(p.px); p.y = Math.round(p.py);
        if (kb.t >= 1) {
          const target = { x: kb.toX, y: kb.toY };
          const dir = kb.dir;
          this.knockback = null;
          this.knockLandAt = now;
          this.relocatePlayer(target);
          if (dir) p.dir = dir;
          SD.audio.play('knock-land');
          this.shakes = Math.max(this.shakes, 7);
          this.floats.push({ text: '击退！', x: p.px * T + 2, y: p.py * T - 8, life: 950, color: '#FFD37A' });
          SD.state.save();
          SD.ui.refreshHUD();
        }
      }

      // 落石（地图3）：命中判定同时看逻辑格与补间中的渲染位置，走动中不再漏判
      if (this.map.boulders && !SD.ui.isModalOpen() && !d_flagsSkip()) {
        const f = SD.state.data.flags;
        const active = !f.m3_tablet_done && Date.now() > (f.boulderPauseUntil || 0);
        if (active) {
          if (now - this.lastBoulderSpawn > this.map.boulders.periodMs) {
            this.lastBoulderSpawn = now;
            const b = this.map.boulders;
            const bx = b.xMin + Math.floor(Math.random() * (b.xMax - b.xMin + 1));
            this.boulders.push({ x: bx, y: b.y, born: now, hitAt: now + 1200, done: false });
          }
          for (const b of this.boulders) {
            if (!b.done && now >= b.hitAt) {
              b.done = true;
              SD.audio.play('boulder');
              const overlapX = Math.abs(p.px - b.x) < 0.62;
              const overlapY = Math.abs(p.py - b.y) < 0.6;
              const canHit = !this.knockback && now >= (this.boulderHitCooldownUntil || 0) && overlapX && overlapY;
              if (canHit) {
                this.triggerBoulderKnockback(b, now);
              } else {
                this.shakes = Math.max(this.shakes, 3);
              }
            }
          }
          this.boulders = this.boulders.filter(b => now - b.born < 2600);
        }
      }

      // 浮动文字衰减
      this.floats = this.floats.filter(fl => { fl.life -= dt; fl.y -= dt * 0.02; return fl.life > 0; });
      if (this.shakes > 0) this.shakes = Math.max(0, this.shakes - dt * 0.02);
      if (this.falling && this.fade < 1) this.fade = Math.min(1, this.fade + dt / 600);
      this.updateMapCues(dt);
      this.updateCamera(false);
    }

    updateCamera(snap) {
      const mapW = this.map.w * T, mapH = this.map.h * T;
      const pcx = this.player.px * T + T / 2, pcy = this.player.py * T + T / 2;
      let targetX = this.camX, targetY = this.camY;
      if (mapW <= VW) targetX = (mapW - VW) / 2;
      else {
        const deadL = this.camX + (VW - 160) / 2, deadR = this.camX + (VW + 160) / 2;
        if (pcx < deadL) targetX = pcx - (VW - 160) / 2;
        else if (pcx > deadR) targetX = pcx - (VW + 160) / 2;
        targetX = Math.max(0, Math.min(mapW - VW, targetX));
      }
      const ovEl = document.getElementById('modal-overlay');
      const dlgOpen = !!(ovEl && ovEl.classList.contains('dock-bottom') && !ovEl.classList.contains('hidden'));
      if (dlgOpen) {
        // 底部对话栏打开时，把角色推到画面上方约 24% 处，避免被底栏挡住
        const desiredY = pcy - VH * 0.24;
        if (mapH <= VH) targetY = Math.max(mapH - VH - 48, Math.min(40, desiredY));
        else targetY = Math.max(0, Math.min(mapH - VH, desiredY));
        this.camX = targetX;
        this.camY = snap ? targetY : this.camY + (targetY - this.camY) * 0.35;
        return;
      }
      if (mapH <= VH) targetY = (mapH - VH) / 2;
      else {
        const deadT = this.camY + (VH - 120) / 2, deadB = this.camY + (VH + 120) / 2;
        if (pcy < deadT) targetY = pcy - (VH - 120) / 2;
        else if (pcy > deadB) targetY = pcy - (VH + 120) / 2;
        targetY = Math.max(0, Math.min(mapH - VH, targetY));
      }
      this.camX = targetX;
      this.camY = targetY;
      void snap;
    }

    walkFrame() {
      const p = this.player;
      if (p.iceStep || this.sliding || this.falling || this.knockback || (!p.moving && !p.through)) return 0;
      return 1 + (((p.stride || 0) + 2 + Math.round(p.t * 4)) % 8);
    }

    getHeroSprite(frame = this.walkFrame()) {
      const eq = SD.state.data.equipped;
      const direction = this.player.dir;
      const version = SD.mapCast?.heroVersion(eq, direction, frame);
      const k = `${eq.cloak}|${eq.hat}|${eq.accessory}|${direction}|${frame}|${version}`;
      if (!this.heroCache.has(k)) {
        const painted = SD.mapCast?.hero(eq, direction, frame);
        this.heroCache.set(k, painted || SD.art.drawHero(eq, direction, frame ? (frame - 1) % 4 : 0, 4));
      }
      return this.heroCache.get(k);
    }

    // 只用本层经过的游戏时间。读档恢复最终状态，弹窗、切地图和标签页隐藏时不消耗演出。
    updateMapCues(dt, entering = false) {
      if (entering) this.mapCues = {};
      else if (SD.ui.isModalOpen() || this.falling || document.hidden || SD.prologue.active) return;
      const f = SD.state.data.flags, cues = this.mapCues;
      const cue = (key, unlocked, ms) => {
        if (!unlocked) return;
        if (cues[key] == null) cues[key] = entering ? 1 : 0;
        else if (cues[key] < 1) cues[key] = Math.min(1, cues[key] + dt / ms);
      };
      switch (this.map.index) {
        case 1:
          cue('ink', f.done_m1_clerk, 3150);
          break;
        case 2: {
          const key = f.m2_elder_done || f['got:forest_key'];
          cue('call', key || f.m2_witnessLamp || f.m2_caseSolved, 2000);
          cue('tracks', key || f.m2_witnessKid || f.m2_caseSolved, 2000);
          cue('creek', key || f.obj_stream_seen || f.m2_stream_done || f.m2_caseSolved, 2200);
          cue('bank', key || f['got:broken_arrow'] || f['deliv:d_arrow'] || f.m2_caseSolved, 2200);
          cue('cave', key, 2750);
          break;
        }
        case 3:
          for (const i of f.m3_pillar_reads || []) cue('rune' + i, true, 2850);
          break;
        case 4:
          cue('frost', f.m4_gate_open && !f['got:ice_shard'], 3100);
          cue('bridge', f.m4_gate_open && f['got:ice_shard'], 3200);
          cue('cross', f.m4_ice_bridge_frozen, 2250);
          break;
        case 5:
          if (entering) {
            this.westWords = spokenFragment(f,'m1_clerk');
            this.eastWords = spokenFragment(f,'m4_gatekeeper');
          }
          cue('west', f.m5_west_lit, 3850);
          cue('east', f.m5_east_lit, 3850);
          cue('seal', f.m5_core_done || f.done_m5_core, 4600);
          break;
      }
    }

    // 关闭动态效果时短暂呈现完整的定帧，文字线索仍可见。
    cueTime(key) {
      const t = this.mapCues?.[key];
      if (!(t < 1) || SD.ui.isModalOpen() || SD.prologue.active || this.falling) return null;
      return this.reducedMotion?.matches ? .64 : t;
    }

    drawForestMist(ctx, now) {
      // 营地、溪口、西北岸和洞口各有自己的雾带。沿线索散开，绝不遮盖拾取物和尖刺。
      const wisps = [
        ['call', 4.3, 8.1, 3.6], ['tracks', 7.8, 9.9, 4.3], ['creek', 5.8, 5.9, 4.1],
        ['bank', 3.9, 2.6, 3.4], ['cave', 12.4, 3.4, 3.9], ['cave', 13.8, 1.8, 2.7],
      ];
      ctx.save();
      for (const [i, [id, x, y, width]] of wisps.entries()) {
        const t = this.mapCues[id] || 0;
        if (t === 1) continue;
        const drift = this.reducedMotion?.matches ? 0 : Math.sin(now * .00045 + i) * 14;
        const retreat = this.reducedMotion?.matches && t > 0 ? 1 : smooth(t);
        ctx.globalAlpha = 1 - retreat;
        for (let j = -1; j <= 1; j++) {
          ctx.save();
          ctx.translate(x*T + drift + j*(26 + retreat*92), y*T + 14*j - retreat*37);
          ctx.rotate((i%2 ? .045 : -.065) + j*.04);
          ctx.scale(1, .21 - .045*j);
          glimmer(ctx, 0, 0, width*T*(j===0 ? 1 : .74), j===0 ? '#e5efe02b' : '#c5ded81e');
          ctx.restore();
        }
      }
      ctx.restore();
    }

    drawLedger(ctx, pt) {
      if (this.mapCues.ink == null) return;
      const t = this.cueTime('ink');
      ctx.save();
      ctx.translate(pt.x*T+24, pt.y*T+14);
      // 留在原来簿页上的朱印，读档后也还在。
      ctx.fillStyle = '#9b3827';
      ctx.fillRect(5, .5, 3.4, 3.4);
      if (t != null) {
        // 书记员的头顶气泡紧挨登记簿，落笔特写投在右侧的空地上。
        ctx.translate(174, 0);
        const name = Array.from(SD.state.data.playerName || '').slice(0, 10).join('');
        ctx.font = SD.art.canvasFont(14, 'bold');
        const w = Math.min(109, Math.max(52, ctx.measureText(name).width + 22));
        const a = smooth(t / .11) * smooth((1-t) / .16);
        ctx.globalAlpha = a;
        ctx.scale(.46+.54*a, .42+.58*a);
        glimmer(ctx, 0, 0, w*.87, '#ffd16b87');
        const paper = ctx.createLinearGradient(0, -14, 0, 14);
        paper.addColorStop(0, '#ddbf88'); paper.addColorStop(.26, '#fff1ca'); paper.addColorStop(1, '#ecd4a1');
        ctx.fillStyle = '#281d18a6';
        ctx.fillRect(-w/2+1, -11, w+2, 28);
        ctx.fillStyle = paper;
        ctx.strokeStyle = '#4d3322'; ctx.lineWidth = 1.4;
        ctx.fillRect(-w/2,-14,w,28); ctx.strokeRect(-w/2,-14,w,28);
        ctx.fillStyle = '#ac7c4c';
        for (const y of [-11, 10]) ctx.fillRect(-w/2+4, y, w-8, .65);
        const span = Math.min(w-16, ctx.measureText(name).width);
        const ink = smooth((t-.12)/.43), nib = (ink-.5)*span;
        ctx.save();
        ctx.beginPath(); ctx.rect(-w/2, -12, w/2+nib+1, 24); ctx.clip();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#39251c'; ctx.fillText(name, 0, .8, w-16);
        ctx.restore();
        // 细长象牙色羽轴和两侧不齐的羽片，笔尖贴着刚落下的字迹。
        const lift = smooth((t-.53)/.14);
        ctx.translate(nib+lift*7, 5-lift*6 + (this.reducedMotion?.matches ? 0 : 1.4*Math.sin(ink*27)));
        ctx.rotate(.54 + .09*Math.sin(ink*12));
        ctx.fillStyle = '#f9eac8'; ctx.strokeStyle = '#463422'; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(-6, -9, -4, -17); ctx.lineTo(-1,-16); ctx.lineTo(-3.6,-19);
        ctx.quadraticCurveTo(-3,-26,5,-30); ctx.quadraticCurveTo(7,-23,4,-17);
        ctx.lineTo(2,-15); ctx.lineTo(4,-15); ctx.quadraticCurveTo(5,-10,0,-4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(-1,-16,3,-25); ctx.stroke();
        ctx.fillStyle = '#ab7029'; ctx.fillRect(-1.4,-6,2.8,3);
      }
      ctx.restore();
    }

    drawPillarInk(ctx, pt) {
      const i = pt.pillarIndex, key = 'rune'+i;
      if (!i || this.mapCues[key] == null) return;
      const t = this.cueTime(key);
      ctx.save();
      ctx.translate(pt.x*T+24, pt.y*T+(i===1?17:21));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 2;
      const words = i===1 ? ['敬','意'] : i===2 ? ['新','旧'] : ['过','门'];
      const colors = [i===2 ? '#ffb085' : '#b9eef5', '#b9eef5'];
      ctx.fillStyle = '#303641'; ctx.fillRect(-8,-13,16,27);
      ctx.font = SD.art.canvasFont(11, 'bold');
      words.forEach((word, j) => {
        ctx.fillStyle = colors[j];
        ctx.fillText(word, 0, j*12-5);
      });
      if (t != null) {
        const a = smooth(t/.12) * smooth((1-t)/.2);
        ctx.globalAlpha = a;
        glimmer(ctx,0,0,33,'#a5ecff64');
        // 将拓片映到相邻的石墙上，井边保留两种不同年代的凿痕。
        const side = i===1 ? 1 : -1;
        const lines = i===2 ? ['携宝争先者', '不携一物者'] : [i===1 ? '唯持敬意' : '可过此门'];
        ctx.font = SD.art.canvasFont(13,'bold');
        for (const [j,line] of lines.entries()) {
          const x = side*52, y = i===2 ? j*17-8 : 0;
          ctx.globalAlpha = a * (j===1 ? smooth((t-.21)/.2) : 1);
          ctx.strokeStyle = '#181a22'; ctx.lineWidth = 3;
          ctx.strokeText(line, x, y);
          ctx.fillStyle = colors[j]; ctx.fillText(line, x, y);
        }
      }
      ctx.restore();
    }

    // 地砖上的光沿折线前进，经过的节点长出细小冰枝。光路在机关、角色与交互提示下方。
    drawInlay(ctx, key, path, color, frost = false) {
      const t = this.cueTime(key);
      if (t == null) return;
      const progress = smooth(t / .64) * (path.length - 1);
      const opacity = smooth(t/.1) * smooth((1-t)/.23);
      ctx.save();
      ctx.lineJoin = ctx.lineCap = 'round';
      let [x,y] = path[0];
      ctx.beginPath();
      ctx.moveTo(x*T,y*T);
      for (let i=1; i<path.length && i-1<progress; i++) {
        const part = Math.min(1,progress-i+1);
        x += (path[i][0]-x)*part;
        y += (path[i][1]-y)*part;
        ctx.lineTo(x*T,y*T);
        if (frost && part===1) {
          for (const side of [-1,1]) {
            ctx.moveTo(x*T,y*T);
            ctx.lineTo(x*T+side*9,y*T-10);
            ctx.lineTo(x*T+side*9,y*T-16);
            ctx.moveTo(x*T+side*9,y*T-10);
            ctx.lineTo(x*T+side*16,y*T-11);
          }
          ctx.moveTo(x*T,y*T);
        }
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = opacity * .3;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.globalAlpha = opacity;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#fffdf3'; ctx.lineWidth = 1;
      ctx.stroke();
      glimmer(ctx,x*T,y*T,30,color+'ce');
      ctx.restore();
    }

    drawIceInlays(ctx, f) {
      if (!f['got:ice_shard']) {
        this.drawInlay(ctx,'frost',[[8.8,14.4],[9.6,13.7],[9.4,12.8],[10.3,12.2],[10.6,11.2],[10.4,10.5],[10.5,9.8]],'#53c6fc',true);
      } else if (!f.m4_ice_bridge_frozen) {
        // 朝圣者与铭文台都能给出碎片，按实际取得的路径指向桥头。
        const path = f.m4_pilgrim_done && !f.m4_insc_lit
          ? [[2.8,4.8],[3.3,5.5],[4.6,5.6],[6.1,5.4],[7.7,5.6],[9.3,5.4],[10.5,4.8]]
          : [[10.5,9.2],[10.7,8.4],[10.3,7.6],[10.6,6.6],[10.4,5.5],[10.5,4.8]];
        this.drawInlay(ctx,'bridge',path,'#53c6fc',true);
      } else {
        this.drawInlay(ctx,'cross',[[10.5,4.2],[10.4,3.4],[10.6,2.6],[10.5,1.6]],'#53c6fc',true);
      }
    }

    drawAltarEchoes(ctx) {
      const moon = '#b2dcff', sun = '#ffcd6f';
      const quote = (key, words, x, y, color) => {
        const t = this.cueTime(key);
        if (t == null || !words) return;
        const text = '「'+words+'」';
        ctx.save();
        ctx.translate(x*T, y*T - 14*smooth(t));
        ctx.globalAlpha = smooth(t/.15) * smooth((1-t)/.2);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = SD.art.canvasFont(15,'bold');
        ctx.strokeStyle = '#211827'; ctx.lineJoin = 'round'; ctx.lineWidth = 4;
        ctx.strokeText(text,0,0,180);
        ctx.fillStyle = color; ctx.fillText(text,0,0,180);
        ctx.restore();
      };
      this.drawInlay(ctx,'west',[[3.5,6.7],[5.5,8.7],[5.5,9.7],[6.3,10.5],[11.5,10.5]],moon);
      this.drawInlay(ctx,'east',[[18.5,6.7],[16.5,8.7],[16.5,9.7],[15.7,10.5],[11.5,10.5]],sun);
      this.drawInlay(ctx,'seal',[[11.5,10.2],[11.5,8.5],[11.5,6.5],[11.5,4.8]],sun);
      quote('west',this.westWords,3.5,8.7,moon);
      quote('east',this.eastWords,18.5,8.7,sun);
      quote('seal',this.westWords,8.3,6.2,moon);
      quote('seal',this.eastWords,14.7,6.2,sun);
    }

    render(now) {
      const ctx = this.ctx;
      const map = this.map;
      const theme = map.theme;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, VW, VH);
      const sx = this.shakes > 0 ? (Math.random() - 0.5) * this.shakes : 0;
      const sy = this.shakes > 0 ? (Math.random() - 0.5) * this.shakes : 0;
      ctx.translate(Math.round(-this.camX + sx), Math.round(-this.camY + sy));

      const x0=0, y0=0, x1=map.w-1, y1=map.h-1;
      const frame = Math.floor(now / 350);
      const flags = SD.state.data.flags;
      const motion = !this.reducedMotion?.matches;
      const sceneryReady = SD.mapScenery?.ready(map.id);
      const woodlandReady = map.id === 'map2' && SD.mapCast?.ready('woodland');
      const key = [map.id, !!flags.fakeWallSeen, !!flags.fakeWallOpen, sceneryReady, woodlandReady].join(':');
      if (key !== this.groundKey) {
        this.ground = SD.art.drawGround(map, flags);
        this.groundKey = key;
      }
      ctx.drawImage(this.ground, 0, 0, VW, VH);
      SD.mapScenery.drawSceneLights(ctx, map, motion ? now : 0);
      if (map.id === 'map2') {
        this.drawForestMist(ctx, now);
        SD.mapCast.forestWildlife(ctx, now, motion);
        if (!flags.signpost_done) SD.mapScenery.drawForestLog(ctx, map);
      }
      // 详细覆盖层（箭头、石板、门、尖刺、碎桥等）
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const ch = this.charAt(x, y);
          this.drawSpecialTile(ctx, ch, x, y, frame, now);
        }
      }

      // 光路线（地图5铜镜）
      if (map.id === 'map4') this.drawIceInlays(ctx, flags);
      if (map.id === 'map5') {
        this.drawLightPaths(ctx, now);
        this.drawAltarEchoes(ctx);
      }

      // 拾取物
      for (const pk of map.pickups || []) {
        if (this.alreadyPicked(pk)) continue;
        const available = this.pickupCondMet(pk);
        ctx.globalAlpha = available ? 1 : 0.35;
        const size = available ? 31 : 27;
        if (!SD.mapCast?.pickup(ctx, pk, size)) {
          const offset = (T - size) / 2;
          ctx.drawImage(SD.art.getItemIcon(pk.itemId), pk.x * T + offset, pk.y * T + offset, size, size);
        }
        ctx.globalAlpha = 1;
      }

      // 场景物件
      for (const sc of map.sceneObjects || []) {
        if (!SD.mapCast?.scene(ctx, sc, flags, frame, motion)) {
          ctx.drawImage(SD.art.drawSceneObject(sc, SD.state.data, frame), sc.x * T, sc.y * T - 4, 48, 52);
        }
        if (sc.pillarIndex) this.drawPillarInk(ctx, sc);
      }

      // 点位（NPC与装置）
      for (const pt of map.points || []) {
        if (pt.hidden && pt.id === 'm4_crystals' && SD.state.equipped('hat') !== 'hat_wreath') {
          // 未见灵物时只画极淡的冰晶闪光
          ctx.fillStyle = 'rgba(220,250,255,0.5)';
          ctx.fillRect(pt.x * T + 22, pt.y * T + 20 + (frame % 4), 4, 4);
          continue;
        }
        ctx.fillStyle = 'rgba(20,14,9,0.22)';
        ctx.beginPath(); ctx.ellipse(pt.x * T + 24, pt.y * T + 42, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
        // 日纹台与台阶共格，保留地面字纹。
        if (pt.id !== 'm5_stairs' && !SD.mapCast?.point(ctx, pt, now, motion)) {
          const style = SD.art.styleForPoint(pt.id);
          ctx.drawImage(SD.art.getNPCSprite(style, frame), pt.x * T, pt.y * T - 8, 48, 56);
        }
        if (pt.id === 'm1_register') this.drawLedger(ctx, pt);
        if (pt.pillarIndex) this.drawPillarInk(ctx, pt);
      }

      // 鼠标悬停格高亮
      if (this.hoverTile && !SD.ui.isModalOpen()) {
        ctx.strokeStyle = 'rgba(255,245,210,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.hoverTile.x * T + 1, this.hoverTile.y * T + 1, T - 2, T - 2);
      }

      // 落石绘制
      for (const b of this.boulders) {
        const prog = Math.min(1, (now - b.born) / (b.hitAt - b.born));
        ctx.fillStyle = `rgba(220,60,50,${0.25 + prog * 0.5})`;
        ctx.fillRect(b.x * T + 4, b.y * T + 4, 40, 40);
        const by = b.y * T + 48 - prog * 48;
        if (!SD.mapCast?.boulder(ctx, b.x * T + 24, by + 36)) {
          ctx.fillStyle = '#6B6560';
          ctx.fillRect(b.x * T + 12, by + 12, 24, 24);
          ctx.fillStyle = '#8C847D';
          ctx.fillRect(b.x * T + 14, by + 14, 14, 10);
        }
      }

      // 主角（击飞时沿抛物线高抛、旋转并带落地投影）
      const hero = this.getHeroSprite();
      if (this.knockback) {
        const kb = this.knockback;
        const u = kb.t, arc = Math.sin(Math.PI * u);
        const airPx = kb.fromPx + (kb.toX - kb.fromPx) * u, airPy = kb.fromPy + (kb.toY - kb.fromPy) * u;
        const z = arc * (42 + 10 * Math.min(6, Math.hypot(kb.toX - kb.fromPx, kb.toY - kb.fromPy)));
        const cx = airPx * T + T / 2, groundY = airPy * T + T - 5, cy = groundY - z;
        ctx.save();
        ctx.fillStyle = `rgba(12,8,5,${0.34 * (1 - arc * 0.55)})`;
        ctx.beginPath(); ctx.ellipse(cx, groundY, 13 * (1 - arc * 0.4), 4.5 * (1 - arc * 0.4), 0, 0, Math.PI * 2); ctx.fill();
        // 飞溅碎石与尘屑跟随击飞轨迹
        for (let i = 0; i < 7; i++) {
          const lag = i * 0.018, uu = Math.max(0, u - lag), aa = Math.sin(Math.PI * uu);
          const rx = (kb.fromPx + (kb.toX - kb.fromPx) * uu) * T + T / 2 + Math.sin(i * 2.7) * 18;
          const ry = (kb.fromPy + (kb.toY - kb.fromPy) * uu) * T + T - 8 - aa * 40 + (i % 3) * 6;
          ctx.fillStyle = i % 2 ? 'rgba(180,162,138,.75)' : 'rgba(110,98,86,.85)';
          ctx.fillRect(rx - 2, ry - 2, 3 + (i % 3), 3 + (i % 2));
        }
        ctx.translate(cx, cy - 16);
        ctx.rotate(kb.spinDir * kb.t * Math.PI * 2.2);
        ctx.drawImage(hero, -17, -26, 34, 51);
        ctx.restore();
      } else {
        ctx.drawImage(hero, Math.round(this.player.px * T + 8), Math.round(this.player.py * T), 32, 48);
      }
      if (this.knockLandAt && now - this.knockLandAt < 520) {
        const q = (now - this.knockLandAt) / 520;
        ctx.save();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const r = 8 + q * 26;
          ctx.fillStyle = `rgba(202,188,164,${(1 - q) * 0.7})`;
          ctx.beginPath();
          ctx.arc(this.player.px * T + 24 + Math.cos(a) * r, this.player.py * T + 42 + Math.sin(a) * r * 0.38, 2.2 + q * 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 浮字
      for (const fl of this.floats) {
        ctx.globalAlpha = Math.min(1, fl.life / 500);
        ctx.font = SD.art.canvasFont(14, 'bold');
        ctx.fillStyle = '#000'; ctx.fillText(fl.text, fl.x + 1, fl.y + 1);
        ctx.fillStyle = fl.color || '#FFE89E'; ctx.fillText(fl.text, fl.x, fl.y);
        ctx.globalAlpha = 1;
      }

      // 冰尘与烛光
      this.drawAtmosphere(ctx, this.reducedMotion?.matches ? 0 : now);

      ctx.restore();

      // 火源与提灯的柔和暖光晕染（在屏幕空间叠加，柔化画面冷硬感）
      this.drawWarmGlows(ctx, now);

      const shade = ctx.createRadialGradient(VW/2, VH/2, VH*.3, VW/2, VH/2, Math.hypot(VW,VH)*.52);
      shade.addColorStop(0,'#180d0800');
      const edgeShade = SD.mapScenery.hasPaintedScene(map.id) ? '#1c112732' :
        theme === 4 ? '#18263055' : '#180d0860';
      shade.addColorStop(1, edgeShade);
      ctx.fillStyle = shade; ctx.fillRect(0,0,VW,VH);
      // 交互提示画在光雾之上，和任务箭头分开摆放。
      const questArrows = this.questStartArrows();
      this.drawInteractionPrompts(ctx, questArrows);
      this.drawQuestStartArrows(ctx, now, questArrows);

      // 掉裂隙黑场
      if (this.fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${this.fade})`;
        ctx.fillRect(0, 0, VW, VH);
      }
      this.renderMinimap();
    }

    resetMinimapPins() {
      if (!this.minimapPinLayer) return;
      const { map } = this;
      this.minimapPins = [];
      for (const point of [...map.points, ...(map.sceneObjects || [])]) {
        const npc = SD.CODEX.find(entry => entry.id === SD.CODEX_PT_REVERSE[point.id]);
        const dialogue = SD.TEXTS[point.id];
        if (!npc && !dialogue && !point.minimapDone && !point.pillarIndex) continue;
        const name = npc?.name || dialogue?.name || point.label;
        const pin = document.createElement('span');
        pin.className = 'play-minimap-pin';
        pin.dataset.point = point.id;
        pin.hidden = Boolean(point.hidden);
        pin.setAttribute('role', 'img');
        pin.style.left = `${(point.x + 0.5) / map.w * 100}%`;
        pin.style.top = `${(point.y + 0.5) / map.h * 100}%`;
        this.minimapPins.push({ point, pin, name });
      }
      this.minimapPinLayer.replaceChildren(...this.minimapPins.map(({ pin }) => pin));
    }

    renderMinimap() {
      const ctx = this.minimapCtx;
      const marker = this.minimapPlayer;
      if (!ctx || !marker) return;
      const { map, player } = this;
      const flags = SD.state.data.flags;
      const doors = map.doors || [];
      const doorStates = doors.map(({ x, y }) => !this.isSolidStatic(x, y, true));
      const doorArtReady = doors.every((_, i) => SD.mapCast.doorReady(map, doorStates[i]));
      const forestArtReady = map.id === 'map2' && SD.mapCast.ready('forest');
      const altarGateOpen = map.id === 'map5' && !!(flags.m5_stairs_done || flags.m5_mirrors_done || flags.m5_core_done);
      const forestRoadClosed = map.id === 'map2' && !flags.signpost_done;
      const forestLogReady = forestRoadClosed && SD.mapScenery.forestLogReady();
      const forestHedgeOpen = map.id === 'map2' && !!flags.kid_talked;
      const key = [this.groundKey, ...doorStates, doorArtReady, forestArtReady, forestRoadClosed, forestLogReady,
        forestHedgeOpen, !!flags.bridge_fixed, !!flags.m4_ice_bridge_frozen, altarGateOpen].join(':');
      if (this.minimapKey !== key) {
        const tile = 24;
        ctx.canvas.width = map.w * tile;
        ctx.canvas.height = map.h * tile;
        ctx.canvas.setAttribute('aria-label', `${map.name}地形`);
        ctx.scale(tile / T, tile / T);
        ctx.drawImage(this.ground, 0, 0, map.w * T, map.h * T);
        map.grid.forEach((row, y) => {
          for (let x = 0; x < map.w; x++) {
            const ch = row[x];
            if (ch === 'X' || ch === 'b' || ch === 'g' || ch === 'S' || ch === 'u') this.drawSpecialTile(ctx, ch, x, y, 0, 0);
          }
        });
        if (forestRoadClosed) SD.mapScenery.drawForestLog(ctx, map);
        doors.forEach(({ x, y }, i) => {
          const kind = this.charAt(x, y);
          if (!SD.mapCast.door(ctx, map, kind, x, y, doorStates[i])) {
            SD.art.drawDoor(ctx, x * T, y * T, map.theme, doorStates[i], kind === 'a');
          }
        });
        this.minimapKey = key;
      }
      // 用与主画面相同的插值位置，让标记在行走和滑行时连续移动。
      const left = `${(player.px + 0.5) / map.w * 100}%`;
      const top = `${(player.py + 0.5) / map.h * 100}%`;
      if (marker.style.left !== left) marker.style.left = left;
      if (marker.style.top !== top) marker.style.top = top;
      for (const { point, pin, name } of this.minimapPins || []) {
        const pillarRead = point.pillarIndex && (flags.m3_pillars_read ||
          flags.m3_pillar_reads?.includes(point.pillarIndex));
        const complete = Boolean(flags['done_' + point.id] || point.minimapDone?.(flags) || pillarRead);
        const hidden = Boolean(point.hidden && !complete &&
          !flags['secret_seen:' + point.id] && !flags['visited_dlg:' + point.id]);
        if (pin.hidden !== hidden) pin.hidden = hidden;
        pin.classList.toggle('completed', complete);
        const title = `${name} · ${complete ? '已完成' : '未完成'}`;
        if (pin.title !== title) {
          pin.title = title;
          pin.setAttribute('aria-label', title);
        }
      }
    }

    drawSpecialTile(ctx, ch, x, y, frame, now) {
      const d = SD.state.data.flags;
      const px = x * T, py = y * T;
      if (OW[ch]) {
        // 单向门：金属门框 + 发光箭头
        ctx.fillStyle = 'rgba(42,46,44,0.62)';
        ctx.fillRect(px + 2, py + 2, 44, 44);
        ctx.strokeStyle = '#221811'; ctx.lineWidth = 2;
        ctx.strokeRect(px + 4, py + 4, 40, 40);
        ctx.strokeStyle='#a99c8066'; ctx.lineWidth=1;ctx.strokeRect(px+7,py+7,34,34);
        ctx.fillStyle='#b59458';
        for(const u of [9,39])for(const v of [9,39]){ctx.beginPath();ctx.arc(px+u,py+v,1.15,0,Math.PI*2);ctx.fill();}
        ctx.fillStyle = (frame % 3 === 0) ? '#D8BC6E' : '#B08E42';
        ctx.beginPath();
        const cx = px + 24, cy = py + 24;
        if (ch === '>') { ctx.moveTo(cx - 8, cy - 9); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx - 8, cy + 9); }
        if (ch === '<') { ctx.moveTo(cx + 8, cy - 9); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx + 8, cy + 9); }
        if (ch === '^') { ctx.moveTo(cx - 9, cy + 7); ctx.lineTo(cx, cy - 10); ctx.lineTo(cx + 9, cy + 7); }
        if (ch === 'v') { ctx.moveTo(cx - 9, cy - 7); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx + 9, cy - 7); }
        ctx.closePath(); ctx.fill();
        return;
      }
      if (ch === 'D' || ch === 's' || ch === 'a' || ch === 'c' || ch === 'e' || ch === 'q') {
        let open = false;
        const door = this.doorAt(x, y);
        if (door) open = door.autoKey ? SD.state.has(door.keyItem) : !!d[door.flag];
        if (ch === 's') open = !!d.m1_side_open;
        if (ch === 'a') open = !!d.m3_door1_open;
        if (ch === 'q') open = !!d.m4_shortcut_open;
        if (SD.mapCast?.door(ctx, this.map, ch, x, y, open)) return;
        SD.art.drawDoor(ctx,px,py,this.map.theme,open,ch==='a');
        return;
      }
      if (ch==='u' || ch==='S') {
        const active = ch==='u' ? d.kid_talked : this.map.slipStones?.find(s=>s.x===x && s.y===y)?.slippery;
        if (SD.mapCast?.forestTile(ctx, ch, x, y, active)) return;
        SD.art.drawCrossing(ctx,ch,x,y,this.map.theme,active);
        return;
      }
      if (ch === 'k') {
        const off = !!d.m2_stone_lit;
        if (SD.mapCast?.forestTile(ctx, ch, x, y, off)) return;
        ctx.fillStyle = '#3B2B22'; ctx.fillRect(px + 2, py + 36, 44, 8);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = off ? '#5B5E60' : '#C8CED6';
          ctx.beginPath();
          if (off) { ctx.moveTo(px + 6 + i * 11, py + 38); ctx.lineTo(px + 11 + i * 11, py + 33); ctx.lineTo(px + 16 + i * 11, py + 38); }
          else { ctx.moveTo(px + 5 + i * 11, py + 38); ctx.lineTo(px + 11 + i * 11, py + 10); ctx.lineTo(px + 17 + i * 11, py + 38); }
          ctx.closePath(); ctx.fill();
          if (!off) { ctx.fillStyle = '#FFF'; ctx.fillRect(px + 10 + i * 11, py + 15, 2, 10); }
        }
        return;
      }
      if (ch==='b' || ch==='X') {
        if (ch === 'X' && SD.mapScenery?.drawChasm(ctx, this.map, x, y)) return;
        const ok = this.map.id==='map4' ? d.m4_ice_bridge_frozen : d.bridge_fixed;
        if (ch === 'b' && SD.mapScenery?.drawIceBridge(ctx, this.map, x, y, ok)) return;
        if (ch === 'b' && this.map.id === 'map2' && SD.mapCast?.forestTile(ctx, ch, x, y, ok)) return;
        SD.art.drawCrossing(ctx,ch,x,y,this.map.theme,ok);
        return;
      }
      if (ch === 'g') {
        const open = d.m5_stairs_done || d.m5_mirrors_done || d.m5_core_done;
        if (SD.mapScenery.drawAltarGate(ctx, this.map, x, y, open)) return;
        ctx.fillStyle = open ? '#4B3F28' : 'rgba(201,162,39,0.14)';
        ctx.fillRect(px + 2, py + 2, 44, 44);
        ctx.strokeStyle = open ? '#E8C65B' : 'rgba(201,162,39,0.35)'; ctx.lineWidth = 2;
        ctx.strokeRect(px + 6, py + 6, 36, 36);
        return;
      }
      // 地图1石板年份数字
      if (this.map.stoneTiles) {
        const st = this.map.stoneTiles.find(s => s.x === x && s.y === y);
        if (st) {
          const seq = d.stoneSeq || [];
          const lit = seq.includes(st.year);
          SD.mapCast.plaque(ctx, px, py, lit, false);
          ctx.font = SD.art.canvasFont(12, 'bold'); ctx.textAlign = 'center';
          ctx.fillStyle = lit ? '#FFE89E' : '#ffe9a4';
          ctx.fillText(String(st.year), px + 24, py + 23);
          ctx.font = SD.art.canvasFont(11);
          ctx.fillText(st.label.split('·')[1] || '', px + 24, py + 37);
          ctx.textAlign = 'left';
        }
      }
      // 地图5台阶字纹
      if (this.map.stairsTiles) {
        const st = this.map.stairsTiles.find(s => s.x === x && s.y === y);
        if (st) {
          const prog = d.stairsProg || [];
          const doneIdx = prog.indexOf(st.sigil);
          SD.mapCast.plaque(ctx, px, py, doneIdx >= 0 || d.m5_stairs_done, true);
          ctx.font = SD.art.canvasFont(20, 'bold'); ctx.textAlign = 'center';
          ctx.fillStyle = '#F4DC87';
          ctx.fillText(st.sigil === 'sun' ? '日' : st.sigil === 'moon' ? '月' : '星', px + 24, py + 32);
          ctx.textAlign = 'left';
        }
      }
      // 出口本身是场景中的石拱和阶梯，不随任务进度闪烁。
      if (x === this.map.goal.x && y === this.map.goal.y && this.map.index !== 5) {
        if (this.map.index > 1 && SD.mapScenery.hasPaintedScene(this.map.id)) return;
        if (SD.mapCast?.exit(ctx, this.map, x, y)) return;
        ctx.save();
        ctx.translate(px + 24, py + 34);
        ctx.fillStyle = '#201c1a';
        ctx.beginPath(); ctx.arc(0, -12, 19, Math.PI, 2 * Math.PI);
        ctx.lineTo(19, 0); ctx.lineTo(-19, 0); ctx.fill();
        ctx.strokeStyle = '#30271e'; ctx.lineWidth = 1.6;
        const ice = this.map.index === 4;
        for (let i = 0; i < 9; i++) {
          ctx.save(); ctx.translate(0, -12); ctx.rotate((i - 4) * Math.PI / 9);
          ctx.fillStyle = (ice ? ['#9abaca','#c0d3d9'] : ['#78664b','#9e8d6d'])[i % 2];
          ctx.fillRect(-3.5, -22, 7, 8); ctx.strokeRect(-3.5, -22, 7, 8); ctx.restore();
        }
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = ice ? '#98b7c6' : '#8c795f';
          ctx.fillRect(-13-i*3, i*4, 26+i*6, 4); ctx.strokeRect(-13-i*3, i*4, 26+i*6, 4);
        }
        ctx.restore();
      }
    }

    drawLightPaths(ctx, now) {
      const f = SD.state.data.flags;
      const aligned = f.mirror_aligned || [];
      const mirrors = [[2, 2], [19, 2], [2, 12], [19, 12]];
      if (!aligned.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,222,120,0.55)';
      ctx.lineWidth = 3;
      for (const i of aligned) {
        const [mx, my] = mirrors[i];
        ctx.beginPath();
        ctx.moveTo(mx * T + 24, my * T + 24);
        ctx.lineTo(11 * T + 24, 10 * T + 24);
        ctx.stroke();
      }
      if (f.m5_mirrors_done) {
        ctx.strokeStyle = `rgba(255,230,140,${0.5 + Math.sin(now / 250) * 0.3})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(10 * T + 16, 3 * T, 32, 7 * T);
      }
      ctx.restore();
    }

    drawWarmGlows(ctx, now) {
      ctx.save();
      const spots = [];
      for (const sc of this.map.sceneObjects || []) {
        if (sc.type === 'candle' && (SD.state.data.flags[sc.id+'_lit'] || SD.state.data.flags.candles_lit)) {
          spots.push({ x: sc.x * T + 24, y: sc.y * T + 6, r: 70, col: '255,193,89', a: .24 });
        }
        if (sc.type === 'campfire') spots.push({ x: sc.x * T + 24, y: sc.y * T + 24, r: 115, col: '255,176,84', a: 0.16 });
      }
      for (const pt of this.map.points || []) {
        if (pt.id === 'm2_lampkeeper' || pt.id === 'm5_oldwoman' || pt.id === 'm2_stone') {
          spots.push({ x: pt.x * T + 24, y: pt.y * T + 20, r: 85, col: '255,196,100', a: this.map.id === 'map2' && pt.id === 'm2_stone' && !SD.state.data.flags.m2_stone_lit ? 0.05 : 0.12 });
        }
      }
      if (this.hasLight()) spots.push({ x: this.player.px * T + 24, y: this.player.py * T + 24, r: 120, col: '255,196,110', a: 0.13 });
      for (const s of spots) {
        const sx = s.x - this.camX, sy = s.y - this.camY;
        if (sx < -s.r || sy < -s.r || sx > VW + s.r || sy > VH + s.r) continue;
        const flick = 1 + Math.sin(now / 210 + s.x) * 0.04;
        const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, s.r * flick);
        g.addColorStop(0, `rgba(${s.col},${s.a})`);
        g.addColorStop(1, `rgba(${s.col},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(sx - s.r * flick, sy - s.r * flick, s.r * 2 * flick, s.r * 2 * flick);
      }
      ctx.restore();
    }

    drawAtmosphere(ctx, now) {
      ctx.save();
      if (this.map.theme === 4) {
        ctx.fillStyle = 'rgba(230,250,255,0.45)';
        for (let i = 0; i < 28; i++) {
          const x = ((i * 137 + now * 0.025) % (this.map.w * T));
          const y = ((i * 89 + now * 0.04) % (this.map.h * T));
          ctx.fillRect(x, y, 2, 2);
        }
      }
      else if (this.map.theme===1 || this.map.theme===5) {
        const temple=this.map.theme===5;
        for(let i=0;i<23;i++){
          const x=VW*(.18+((i*43)%64)/100)+Math.sin(now*.00067+i)*8;
          const y=(VH*2+(i*73)%VH-(now*.008)%VH)%VH;
          const a=(.5+.5*Math.sin(now*.002+i*3))*(temple ? .6 : .35);
          ctx.fillStyle='rgba(255,217,136,'+a+')';
          ctx.beginPath();ctx.arc(x,y,i%3===0?1.32:.75,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }

    isSamePointModal(id) { return this.closedAutoId === id; }
  }
  function d_flagsSkip() { return false; }

  SD.world = new World();
})();
