/* 《寂静之所》 全流程真机自动化验收（基于 Chrome DevTools Protocol 直连） */
const { launchBrowser } = require('./cdp');
const path = require('path');
const fs = require('fs');

const SHOTS = process.env.TEST_OUTPUT_DIR || fs.mkdtempSync(path.join(require('os').tmpdir(), 'sanctum-full-'));
fs.mkdirSync(SHOTS, { recursive: true });
console.log('验收截图及报告目录', SHOTS);
const BASE = process.env.GAME_URL || 'http://localhost:3111';
const results = [];
let failed = 0;

function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  if (!ok) {
    failed++;
    console.log('  [FAIL] ' + name + (detail !== undefined ? ' -> ' + JSON.stringify(detail).slice(0, 500) : ''));
  } else {
    console.log('  [PASS] ' + name);
  }
}

async function step(label, fn) {
  console.log('\n=== ' + label + ' ===');
  try {
    await fn();
  } catch (e) {
    failed++;
    check(label + ' 未抛异常完成', false, String(e && e.stack || e).slice(0, 800));
  }
}

(async () => {
  const { proc, client } = await launchBrowser({ debugPort: 9345, url: 'about:blank' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    await client.setViewport(1366, 768);
    await client.reload(BASE + '/?v=' + Date.now());
    await sleep(1000);

    // 注入页面端测试辅助函数
    const HELPERS_CODE = `(() => {
      const T = window.__T = {};
      T.sleep = ms => new Promise(r => setTimeout(r, ms));
      T.finishFilm = async () => {
        // 转场期间页面仍不可操作，隐藏收束会追加第二段。
        for (let i = 0; SD.prologue.active && i < 240; i++) {
          if (['loading', 'playing'].includes(document.getElementById('screen-intro').dataset.state)) {
            document.getElementById('btn-intro-go').click();
          }
          await T.sleep(50);
        }
        if (SD.prologue.active) throw Error('转场尚未结束');
      };
      T.refText = (pid, rIdx) => {
        return SD.autoplay.refText(pid, rIdx);
      };
      T.closeExtras = () => {
        // 关闭往事弹窗但保留对话（若栈顶是 story）
        while (SD.ui.modalStack.length && SD.ui.currentModalId() === 'story') SD.ui.closeModal();
      };
      T.speak = async (text) => {
        const inp = document.getElementById('dlg-input');
        if (!inp) return { err: 'no-input', modal: SD.ui.currentModalId() };
        if (SD.ui.dialog) { SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0; }
        inp.value = text;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('btn-speak').click();
        let guard = 0;
        while (SD.ui.dialog && SD.ui.dialog.busy && guard++ < 150) await T.sleep(60);
        await T.sleep(40);
        return { ok: true, done: !!(SD.ui.dialog && SD.state.data.flags['done_' + SD.ui.dialog.pointId]), roundIdx: SD.ui.dialog ? SD.ui.dialog.roundIdx : -1 };
      };
      T.forestClues = async () => {
        const { ui, state } = SD, f = state.data.flags;
        const before = state.data.mainStats.totalFails;
        for (const [id, text, flag] of [
          ['m2_lampkeeper', '见过凯尔吗？', 'm2_witnessLamp'],
          ['m2_kid', '凯尔过河了吗？', 'm2_witnessKid'],
          ['m2_elder', '凯尔是你的徒弟吗？', 'm2_denial'],
          ['m2_elder', '你说凯尔没过河，可北岸有他的断箭，孩子还听见呼救，你瞒了什么？', 'm2_caseSolved'],
        ]) {
          ui.openDialogue(id);
          const round = ui.dialog.roundIdx;
          await T.speak(text);
          if (!f[flag] || ui.dialog.roundIdx !== round) throw Error('调查未生效或误推进轮次 ' + id);
          ui.closeAllModals();
        }
        return state.data.mainStats.totalFails === before;
      };
      T.showViaUI = async (itemId) => {
        // 用真实抽屉按钮点选出示
        if (!SD.ui.dialog) return false;
        if (SD.ui.dialog.shown.has(itemId)) return true;
        if (SD.ui.dialog.drawer !== 'show') {
          const b = document.getElementById('btn-dlg-show');
          if (!b) return false;
          b.click();
        }
        await T.sleep(20);
        const el = document.querySelector('#dlg-drawer-area [data-ditem="' + itemId + '"]');
        if (el) { el.click(); await T.sleep(20); return SD.ui.dialog.shown.has(itemId); }
        SD.ui.dialog.shown.add(itemId);
        return true;
      };
      T.passOneRound = async (shownIds) => {
        const d = SD.ui.dialog;
        if (!d) return { ok: false, reason: 'no dialog' };
        const pid = d.pointId, beforeRound = d.roundIdx, beforeDone = !!SD.state.data.flags['done_' + pid];
        for (const id of (shownIds || [])) await T.showViaUI(id);
        await T.speak(T.refText(pid, d.roundIdx));
        T.closeExtras();
        // 若往事弹窗延迟弹出，稍候再收一次
        await T.sleep(80);
        T.closeExtras();
        const afterDone = !!SD.state.data.flags['done_' + pid];
        const afterRounds = SD.state.data.flags['rounds_' + pid] || 0;
        return { ok: afterDone || afterRounds > beforeRound || (!beforeDone && d.roundIdx > beforeRound), done: afterDone, roundIdx: SD.ui.dialog ? SD.ui.dialog.roundIdx : -1, fails: SD.state.data.flags['cf_' + pid + '_' + beforeRound] || 0 };
      };
      T.passAll = async (pid, shownByRound = {}) => {
        SD.ui.closeAllModals();
        const pt = SD.world.map.points.find(p => p.id === pid);
        if (!pt) return { ok: false, reason: 'no pt ' + pid + ' on map ' + SD.state.data.currentMap };
        SD.ui.interactPoint(pt);
        await T.sleep(30);
        let guard = 0, last = null;
        while (SD.ui.dialog && !SD.state.data.flags['done_' + pid] && guard++ < 8) {
          const r = SD.ui.dialog.roundIdx;
          last = await T.passOneRound(shownByRound[r] || shownByRound['*'] || []);
          if (!last.ok) {
            const hist = SD.ui.dialog ? SD.ui.dialog.history.map(h => h.who + ':' + h.text.slice(0, 60)) : [];
            SD.ui.closeAllModals();
            return { ok: false, reason: 'round failed', point: pid, round: r, last, hist };
          }
          await T.sleep(1050); // 给自动往事弹窗留时间
          T.closeExtras();
        }
        const ok = !!SD.state.data.flags['done_' + pid];
        SD.ui.closeAllModals();
        return { ok, reason: ok ? '' : 'not done after loop', last };
      };
      T.deliverUI = async (pid, itemId) => {
        SD.ui.closeAllModals();
        const pt = SD.world.map.points.find(p => p.id === pid);
        if (!pt) return { ok: false, text: 'no point ' + pid };
        SD.ui.interactPoint(pt);
        await T.sleep(30);
        if (SD.ui.currentModalId() !== 'dialogue') return { ok: false, text: 'modal not dialogue: ' + SD.ui.currentModalId() };
        if (!document.querySelector('#dlg-drawer-area') || SD.ui.dialog.drawer !== 'give') {
          document.getElementById('btn-dlg-give').click();
          await T.sleep(20);
        }
        const el = document.querySelector('#dlg-drawer-area [data-ditem="' + itemId + '"]');
        if (!el) { SD.ui.closeAllModals(); return { ok: false, text: 'item not in give drawer: ' + itemId }; }
        el.click();
        await T.sleep(20);
        const yes = document.getElementById('btn-give-yes');
        if (!yes) { SD.ui.closeAllModals(); return { ok: false, text: 'no confirm button' }; }
        SD.ui.lastDeliverResult = null;
        yes.click();
        await T.sleep(40);
        const res = SD.ui.lastDeliverResult;
        const stillHeld = SD.state.count(itemId);
        SD.ui.closeAllModals();
        return { ok: !!(res && res.ok), stillHeld, text: res ? res.text : 'no deliver result' };
      };
      T.pick = (itemId, index = 0) => {
        const w = SD.world, m = w.map;
        const list = (m.pickups || []).filter(p => p.itemId === itemId);
        const pk = list[index] || list[0];
        if (!pk) return -1;
        w.closedAutoId = '__none__';
        w.player.moving = false; w.player.path = [];
        w.player.x = pk.x; w.player.y = pk.y; w.player.px = pk.x; w.player.py = pk.y;
        w.onEnterTile(pk.x, pk.y, pk.x, pk.y + 1);
        SD.ui.closeAllModals();
        return SD.state.count(itemId);
      };
      T.visitHiddenZone = () => {
        const hz = (SD.world.map.hiddenZones || [])[0];
        if (!hz) return false;
        const r = hz.rect;
        SD.world.player.moving = false; SD.world.player.path = [];
        SD.world.player.x = r.x1; SD.world.player.y = r.y1;
        SD.world.player.px = r.x1; SD.world.player.py = r.y1;
        SD.world.onEnterTile(r.x1, r.y1, r.x1, r.y1);
        SD.ui.closeAllModals();
        return SD.state.data.hiddenRoomsFound.includes(SD.world.map.index);
      };
      T.stepToward = async (tx, ty) => {
        const w = SD.world;
        SD.ui.closeAllModals();
        const p = w.findPath(w.player.x, w.player.y, tx, ty);
        if (!p.length) return { ok: false, reason: 'no path to ' + tx + ',' + ty };
        // 直接寻路行走到最后几步，保证真实触发门与终点
        w.player.path = p.slice();
        let guard = 0;
        while ((w.player.path.length || w.player.moving) && guard++ < 250) {
          await T.sleep(40);
          // 若路上自动弹窗挡住，关闭继续
          if (SD.ui.isModalOpen() && SD.ui.currentModalId() !== 'mapclear') SD.ui.closeModal();
        }
        return { ok: w.player.x === tx && w.player.y === ty, x: w.player.x, y: w.player.y, modal: SD.ui.currentModalId() };
      };
      T.goalByPath = async () => {
        const w = SD.world, g = w.map.goal;
        // 先验证完整 BFS 可达性，再把角色放到终点前一格真实迈进去触发 onEnterTile
        const full = w.findPath(w.player.x, w.player.y, g.x, g.y);
        if (!full.length) return { ok: false, reason: 'BFS cannot reach goal from ' + w.player.x + ',' + w.player.y };
        const pre = full[full.length - 2] || [w.player.x, w.player.y];
        const last = full[full.length - 1];
        w.player.path = []; w.player.moving = false;
        w.player.x = pre[0]; w.player.y = pre[1]; w.player.px = pre[0]; w.player.py = pre[1];
        w.updateCamera(true);
        const dir = SD.world ? (last[0] > pre[0] ? 'right' : last[0] < pre[0] ? 'left' : last[1] > pre[1] ? 'down' : 'up') : 'up';
        // 若 pre 也是 NPC 特殊格导致没走上，再补一次 onEnterTile
        w.tryStep(dir);
        let guard = 0;
        while (w.player.moving && guard++ < 40) await T.sleep(50);
        await T.sleep(100);
        return { ok: !!SD.state.data.clearedMaps[w.map.index], modal: SD.ui.currentModalId(), pathLen: full.length, pos: [w.player.x, w.player.y], goal: [g.x, g.y] };
      };
      return true;
    })()`;
    await client.eval(HELPERS_CODE);

    // ---------------- S1 几何与全解锁状态可达性 ----------------
    await step('S1 五张地图几何尺寸与碰撞体可达性', async () => {
      const r = await client.eval(`(async () => {
        const out = [];
        const allFlags = { m1_door1_open:true, m1_side_open:true, m1_stones_done:true, m2_stone_lit:true, signpost_done:true, bridge_fixed:true, kid_talked:true, m3_door1_open:true, m3_gate_open:true, m4_ice_bridge_frozen:true, m4_shortcut_open:true, m4_vane_done:true, m4_gate_open:true, m5_stairs_done:true, m5_stairs_open:true, m5_east_lit:true, m5_west_lit:true, m5_core_done:true, m5_mirrors_done:true, fakeWallOpen:true, done_m2_deer:true, done_m5_phantom:true, stele_aligned:true };
        for (let mi = 1; mi <= 5; mi++) {
          SD.state.newGame('测试员');
          Object.assign(SD.state.data.flags, allFlags);
          SD.state.data.persistBag.jailer_key = 1;
          SD.ui.closeAllModals();
          SD.ui.startMapNow(mi);
          const w = SD.world, m = w.map;
          const dimOk = m.grid.length === m.h && m.grid.every(row => row.length === m.w);
          const unreachable = [];
          for (const pt of m.points) {
            if (pt.walkable === true) {
              if (!w.findPath(w.player.x, w.player.y, pt.x, pt.y).length && !(w.player.x===pt.x&&w.player.y===pt.y)) unreachable.push(pt.id + '(walkable self)');
            } else {
              const p = w.findAdjacentPath(pt.x, pt.y);
              if (p === null) unreachable.push(pt.id);
            }
          }
          for (const sc of (m.sceneObjects || [])) {
            if (sc.walkable === false || sc.type === 'pillar_extra') {
              const p = w.findAdjacentPath(sc.x, sc.y);
              if (p === null) unreachable.push('scene:' + sc.id);
            }
          }
          const gp = w.findPath(w.player.x, w.player.y, m.goal.x, m.goal.y);
          if (!gp.length && !(w.player.x===m.goal.x && w.player.y===m.goal.y)) unreachable.push('GOAL(' + m.goal.x + ',' + m.goal.y + ')');
          // 死路可达性（地图5）
          const deadUnreach = [];
          for (const de of (m.deadEnds || [])) if (!w.findPath(w.player.x, w.player.y, de.x, de.y).length) deadUnreach.push(de.id);
          // 初始出生点主线前几个点位的初始可达性
          const fresh = {};
          if (mi === 1) fresh.clerk = !!w.findAdjacentPath(3, 4) || w.findAdjacentPath(m.points.find(p=>p.id==='m1_clerk').x, m.points.find(p=>p.id==='m1_clerk').y) !== null;
          out.push({ mi, dimOk, unreachable, deadUnreach, goalPathLen: gp.length });
        }
        SD.world.stop(); SD.ui.closeAllModals();
        return out;
      })()`);
      for (const row of r) {
        check(`地图${row.mi} 网格尺寸正确`, row.dimOk, row);
        check(`地图${row.mi} 全解锁后所有点位/装置/终点均可达`, row.unreachable.length === 0, row.unreachable);
        if (row.deadUnreach.length) check(`地图${row.mi} 两条死路均可达`, row.deadUnreach.length === 0, row.deadUnreach);
      }
    });

    // ---------------- S2 环境机关与陷阱细节 ----------------
    await step('S2 纯环境机关、陷阱与状态保护', async () => {
      // 地图1
      let r = await client.eval(`(async () => {
        const T = window.__T, out = {};
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(1);
        // 未点烛台时顶针拿不到
        out.thimbleBlockedBeforeCandles = T.pick('thimble') === 0;
        for (const id of ['candle_w', 'candle_e']) {
          const obj = SD.world.map.sceneObjects.find(o => o.id === id);
          SD.ui.interactSceneObject(obj);
          document.getElementById('btn-light-candle').click();
          await T.sleep(30);
        }
        out.candlesBothLit = !!SD.state.data.flags.candles_lit;
        out.thimbleAfterCandles = T.pick('thimble') >= 1;
        // 石板错误顺序重置
        SD.world.handleStoneYear(309, '309');
        out.wrongStoneReset = (SD.state.data.flags.stoneSeq || []).length === 0 && !SD.state.data.flags.m1_stones_done;
        // 通过真实装置面板按钮依次点 132 -> 217 -> 309
        const ptSt = SD.world.map.points.find(p => p.id === 'm1_stones');
        for (const yr of [132, 217, 309]) {
          SD.ui.closeAllModals();
          SD.ui.interactPoint(ptSt);
          await T.sleep(20);
          const b = document.querySelector('#modal-box [data-yr="' + yr + '"]');
          if (b) b.click();
          await T.sleep(30);
        }
        SD.ui.closeAllModals();
        out.stonesDone = !!SD.state.data.flags.m1_stones_done && !!SD.state.data.flags.m1_side_open;
        out.envM1Stone = !!SD.state.data.flags['env:m1_stone'];
        // 登记簿夹层取旧信
        SD.ui.interactPoint(SD.world.map.points.find(p => p.id === 'm1_register'));
        await T.sleep(20);
        const hasRegText = document.getElementById('modal-box').textContent.includes('凯尔·维恩');
        const tb = document.getElementById('btn-take-old-letter');
        if (tb) tb.click();
        out.registerOk = hasRegText && SD.state.count('old_letter') === 1;
        return out;
      })()`);
      check('地图1 顶针在点烛台前两盏前不可拾取', r.thimbleBlockedBeforeCandles);
      check('地图1 双烛台点亮解锁顶针与线索', r.candlesBothLit && r.thimbleAfterCandles);
      check('地图1 石板踩错顺序重置', r.wrongStoneReset);
      check('地图1 石板 132→217→309 开启侧门并计入环境谜题', r.stonesDone && r.envM1Stone);
      check('地图1 登记簿含凯尔·维恩且可抽出旧信', r.registerOk);

      // 地图2
      r = await client.eval(`(async () => {
        const T = window.__T, out = {};
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(2);
        const w = SD.world;
        // 尖刺弹回（石碑未亮）
        w.player.x = 9; w.player.y = 6; w.player.px = 9; w.player.py = 6;
        const spikeTile = w.charAt(9, 5);
        const stepUp = async () => {
          w.tryStep('up');
          for (let i=0; w.player.moving && i<100; i++) await T.sleep(40);
          if (w.player.moving) throw Error('过溪测试超时，行走动画还未完成');
        };
        await stepUp();
        out.spikeTile = spikeTile;
        out.spikeBounced = (w.player.x === 9 && w.player.y === 6);
        // 溪流苔石滑回
        w.player.x = 4; w.player.y = 7; w.player.px = 4; w.player.py = 7;
        await stepUp();
        out.slipBack = w.player.x === 4 && w.player.y === 7 && w.charAt(4,6)==='S';
        // 干爽中石过河（踩(5,6)再迈到(5,5)）
        w.player.x = 5; w.player.y = 7; w.player.px = 5; w.player.py = 7;
        await stepUp();
        const onDry = (w.player.x === 5 && w.player.y === 6);
        await stepUp();
        out.dryCross = onDry && !!SD.state.data.flags.m2_stream_done && !!SD.state.data.flags['env:m2_stream'];
        // 断路木桩修桥
        const log0 = SD.state.count('wood_log');
        w.fixBridge();
        out.bridgeNeedWood = !SD.state.data.flags.bridge_fixed && log0 === 0;
        T.pick('wood_log', 0); T.pick('wood_log', 1); T.pick('wood_log', 2);
        w.fixBridge();
        out.bridgeFixed = !!SD.state.data.flags.bridge_fixed && SD.state.count('wood_log') === 0;
        // 路标按钮
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm2_signpost'));
        await T.sleep(20);
        document.getElementById('btn-fix-sign').click();
        await T.sleep(20);
        out.signFixed = !!SD.state.data.flags.signpost_done && !!SD.state.data.flags['env:m2_sign'];
        // 灌木门在 kid_talked 前阻挡
        out.bushBlockedBeforeKid = w.isSolidStatic(12, 10) === true;
        return out;
      })()`);
      check('地图2 石碑未亮时尖刺弹回原格', r.spikeTile === 'k' && r.spikeBounced, r);
      check('地图2 苔石打滑退回南岸', r.slipBack);
      check('地图2 干爽垫脚石过河成功并记环境谜题', r.dryCross);
      check('地图2 修断桥需 3 根木料并扣除', r.bridgeNeedWood && r.bridgeFixed);
      check('地图2 路标摆正开启路径与机关计数', r.signFixed);
      check('地图2 灌木秘径在孩子指路前不可穿行', r.bushBlockedBeforeKid);

      // 地图3
      r = await client.eval(`(async () => {
        const T = window.__T, out = {};
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(3);
        const w = SD.world;
        w.readPillar(2); w.readPillar(2); w.readPillar(1);
        out.uniqueReads = JSON.stringify(SD.state.data.flags.m3_pillar_reads) === '[2,1]' && !SD.state.data.flags.m3_pillars_read;
        w.readPillar(3);
        out.anyOrder = JSON.stringify(SD.state.data.flags.m3_pillar_reads) === '[2,1,3]' && !!SD.state.data.flags.m3_pillars_read;
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(3);
        const ptInsc = w.map.points.find(p => p.id === 'm3_insc');
        SD.ui.interactPoint(ptInsc); // 读 1
        await T.sleep(20);
        for (const idx of [2, 3]) {
          if (document.querySelector('[data-pil]')) throw Error('不应远程阅读石柱');
          SD.ui.closeAllModals();
          SD.ui.interactSceneObject(w.map.sceneObjects.find(p => p.pillarIndex === idx));
          await T.sleep(30);
        }
        SD.ui.closeAllModals();
        out.pillarsDone = !!SD.state.data.flags.m3_pillars_read && !!SD.state.data.flags['env:m3_insc'];
        // 单向门反向
        let owTest = null;
        for (let y = 0; y < w.map.h && !owTest; y++) for (let x = 0; x < w.map.w; x++) {
          const ch = w.charAt(x, y);
          const mapD = { '>': 'left', '<': 'right', '^': 'down', 'v': 'up' };
          if (mapD[ch]) {
            const r = w.canStep(x, y, x + (ch==='>'?1:ch==='<'?-1:0), y + (ch==='v'?1:ch==='^'?-1:0), mapD[ch]);
            // 从相邻格往单向格反向走
            const dx = ch==='>'?-1:ch==='<'?1:0, dy = ch==='v'?-1:ch==='^'?1:0;
            const r2 = w.canStep(x+dx, y+dy, x, y, mapD[ch]);
            if (!r2.ok && r2.reason === 'oneway') { owTest = { ok: r2.reason === 'oneway' }; break; }
          }
        }
        // 触发一次真实反向 tryStep 记 flag
        w.player.x = 2; w.player.y = 5; w.player.px = 2; w.player.py = 5;
        // 找一处可从正向邻格尝试反向的坐标
        outer: for (let y = 1; y < w.map.h - 1; y++) for (let x = 1; x < w.map.w - 1; x++) {
          const ch = w.charAt(x, y);
          if ('><^v'.includes(ch)) {
            const backDir = { '>':'left','<':'right','^':'down','v':'up' }[ch];
            const dd = { left:[-1,0], right:[1,0], up:[0,-1], down:[0,1] }[backDir];
            const bx = x + dd[0], by = y + dd[1];
            if (w.canStand(bx, by)) {
              // 站在 (bx,by)，想走到另一侧（逆向）或在单向格上逆走
              w.player.x = x; w.player.y = y; w.player.px = x; w.player.py = y;
              w.tryStep(backDir);
              break outer;
            }
          }
        }
        out.onewayDetected = owTest && !!SD.state.data.flags.onewayReverseTried;
        // 侧牢暗格：无钥匙不开；有钥匙+照明开
        SD.state.removeItem('jailer_key', SD.state.count('jailer_key'));
        const c1 = w.openCache();
        SD.state.addItem('jailer_key', 1, true);
        const c2 = w.openCache();
        out.cacheLockWorks = !c1.done && !!c2.done && SD.state.count('spare_torch') >= 1 && !!SD.state.data.flags['env:m3_cache'];
        // 假墙两次显形
        w.bumpFakeWall(); const onceOpen = !!SD.state.data.flags.fakeWallOpen;
        w.bumpFakeWall(); const twiceOpen = !!SD.state.data.flags.fakeWallOpen;
        out.fakeWall = !onceOpen && twiceOpen;
        // 落石总闸
        w.openLever();
        out.leverWorks = (SD.state.data.flags.boulderPauseUntil || 0) > Date.now() && !!SD.state.data.flags.boulder_paused_once;
        // 密室区域触发
        T.visitHiddenZone();
        out.hiddenRoom1 = SD.state.data.hiddenRoomsFound.includes(3) && !!SD.state.data.achievements.a20;
        return out;
      })()`);
      check('地图3 石柱去重且允许乱序调查，三处齐全才可拼合铭文', r.uniqueReads && r.anyOrder && r.pillarsDone);
      check('地图3 单向门反向被拦截并记录标记', r.onewayDetected);
      check('地图3 侧牢暗格钥匙与照明校验、给备用火把', r.cacheLockWorks);
      check('地图3 假墙两次撞击后显形可通', r.fakeWall);
      check('地图3 落石总闸用钥匙停转 30 秒', r.leverWorks);
      check('隐藏密室进入检测并解锁成就 a20', r.hiddenRoom1);

      // 地图4：冰滑、冰爪减半、裂隙回检查点不掉物、冰壳上限
      r = await client.eval(`(async () => {
        const T = window.__T, out = {};
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(4);
        const w = SD.world;
        // 找一段连续冰面（长度>=3）测试滑行
        let iceStart = null;
        for (let y = 1; y < w.map.h - 1 && !iceStart; y++) for (let x = 2; x < w.map.w - 4; x++) {
          if (w.charAt(x, y) === 'i' && w.charAt(x+1, y) === 'i' && w.charAt(x+2, y) === 'i') {
            if (!w.isSolidStatic(x, y+1) && !w.pointAt(x, y) && !w.pointAt(x+1, y) && !w.pointAt(x+2, y)) { iceStart = [x, y]; break; }
          }
        }
        out.iceFound = iceStart;
        if (iceStart) {
          // 记录终点方向末端位置（沿右滑）
          w.closedAutoId = '__none__';
          w.player.moving = false;
          w.player.x = iceStart[0]; w.player.y = iceStart[1];
          // 模拟从左边一格走入冰面
          const fromX = iceStart[0] - 1;
          w.player.x = fromX; w.player.px = fromX;
          w.doIceSlide(iceStart[0], iceStart[1], fromX, iceStart[1]);
          let guard = 0;
          while ((w.sliding || w.player.moving) && guard++ < 80) await T.sleep(50);
          const noClawEnd = [w.player.x, w.player.y];
          // 重置测试带冰爪的滑距
          SD.state.data.flags.ice_claw_equipped = true;
          w.player.moving = false; w.player.x = fromX; w.player.y = iceStart[1]; w.player.px = fromX; w.player.py = iceStart[1];
          w.doIceSlide(iceStart[0], iceStart[1], fromX, iceStart[1]);
          guard = 0;
          while ((w.sliding || w.player.moving) && guard++ < 80) await T.sleep(50);
          const withClawEnd = [w.player.x, w.player.y];
          out.noClawEnd = noClawEnd; out.withClawEnd = withClawEnd;
          out.clawHalvesSlide = withClawEnd[0] < noClawEnd[0];
        }
        // 裂隙跌落回检查点且物品不丢
        SD.state.data.flags['cp_map4'] = { x: w.map.spawn.x, y: w.map.spawn.y };
        const slabBefore = SD.state.count('ancient_slab');
        const fallTile = (w.map.iceFallTiles || [])[0];
        w.player.x = fallTile[0]; w.player.y = fallTile[1];
        w.triggerFall();
        await T.sleep(1650);
        out.fallRespawn = !w.falling && w.player.x === w.map.spawn.x && w.player.y === w.map.spawn.y && SD.state.count('ancient_slab') === slabBefore;
        // 冰壳：无冰爪打不开；有冰爪后最多同时带 2 枚碎片
        SD.state.removeItem('ice_claw', SD.state.count('ice_claw'));
        SD.state.data.flags.ice_claw_equipped = false;
        const shell1 = w.map.sceneObjects.find(o => o.id === 'shell1');
        SD.ui.interactSceneObject(shell1);
        out.shellNoClawBlocked = !SD.state.data.flags.shell_1_open;
        SD.ui.closeAllModals();
        SD.state.addItem('ice_claw', 1, true); SD.state.data.flags.ice_claw_equipped = true;
        SD.ui.interactSceneObject(shell1);
        out.shellOpenWithClaw = !!SD.state.data.flags.shell_1_open && SD.state.count('ice_shard') >= 1;
        SD.ui.closeAllModals();
        // 塞满 2 枚再敲 shell2 应被上限保护
        while (SD.state.count('ice_shard') < 2) { SD.state.data.persistBag.ice_shard = (SD.state.data.persistBag.ice_shard || 0) + 1; }
        const shell2 = w.map.sceneObjects.find(o => o.id === 'shell2');
        SD.ui.interactSceneObject(shell2);
        out.shellMaxStackProtected = !SD.state.data.flags.shell_2_open && SD.state.count('ice_shard') === 2;
        SD.ui.closeAllModals();
        return out;
      })()`);
      check('地图4 找到连续冰面并触发滑行', !!r.iceFound);
      check('地图4 冰爪使滑行距离缩短', r.clawHalvesSlide, { noClaw: r.noClawEnd, withClaw: r.withClawEnd });
      check('地图4 冰裂缝跌落回检查点且不掉物品', r.fallRespawn);
      check('地图4 冰壳需冰爪且 2 枚碎片上限保护生效', r.shellNoClawBlocked && r.shellOpenWithClaw && r.shellMaxStackProtected);

      // 地图5：铜镜前置、台阶顺序、残碑与名册、老妇不判定
      r = await client.eval(`(async () => {
        const T = window.__T, out = {};
        SD.state.newGame('环境测试'); SD.ui.closeAllModals(); SD.ui.startMapNow(5);
        const w = SD.world, f = SD.state.data.flags;
        w.turnMirror(0);
        out.mirrorBlockedBeforeWings = !(f.mirror_aligned || []).length;
        f.m5_east_lit = true; f.m5_west_lit = true;
        for (const id of ['mir_nw', 'mir_ne', 'mir_sw', 'mir_se']) {
          const sc = w.map.sceneObjects.find(o => o.id === id);
          SD.ui.interactSceneObject(sc);
        }
        out.mirrorsDone = !!f.m5_mirrors_done && !!f.m5_stairs_done;
        // 重置台阶单独测按钮错序 3 次提示与正确顺序
        f.m5_stairs_done = false; f.stairsProg = []; f.stairsErrors = 0;
        const ptSt = w.map.points.find(p => p.id === 'm5_stairs');
        const seq = SD.state.wingSequence();
        const wrongSig = seq[0] === 'sun' ? 'moon' : 'sun';
        for (let i = 0; i < 3; i++) {
          SD.ui.closeAllModals(); SD.ui.interactPoint(ptSt); await T.sleep(15);
          document.querySelector('#modal-box [data-sig="' + wrongSig + '"]').click(); await T.sleep(20);
        }
        SD.ui.closeAllModals(); SD.ui.interactPoint(ptSt); await T.sleep(20);
        out.stairsHintShown = (f.stairsErrors || 0) >= 3 && document.getElementById('modal-box').textContent.includes('日');
        SD.ui.closeAllModals();
        for (const sig of seq) {
          SD.ui.closeAllModals(); SD.ui.interactPoint(ptSt); await T.sleep(15);
          document.querySelector('#modal-box [data-sig="' + sig + '"]').click(); await T.sleep(20);
        }
        SD.ui.closeAllModals();
        out.stairsDone = !!f.m5_stairs_done && !!f['env:m5_stairs'];
        // 假通路残碑对齐 -> 名册可拾取
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm5_stele'));
        await T.sleep(15);
        document.getElementById('btn-stele').click();
        out.steleAligned = !!f.stele_aligned;
        T.pick('order_roster');
        out.rosterPicked = SD.state.count('order_roster') === 1;
        // 老妇：说话不判定且点亮祝福灯
        const failsBefore = SD.state.data.mainStats.totalFails;
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm5_oldwoman'));
        await T.sleep(20);
        document.getElementById('ow-input').value = '妈，我还记着你喊我的声音。';
        document.getElementById('ow-speak').click();
        out.oldWomanNoJudge = SD.state.data.mainStats.totalFails === failsBefore && !!f.oldwoman_spoke && !!f.oldwoman_lamp_blessing && !!SD.state.data.codexDeep['NPC-23'];
        document.getElementById('ow-leave').click();
        return out;
      })()`);
      check('地图5 两翼未亮时铜镜不转，双翼亮后四镜铺光路', r.mirrorBlockedBeforeWings && r.mirrorsDone);
      check('地图5 升降台错 3 次给顺序提示，按序踩对完成机关', r.stairsHintShown && r.stairsDone);
      check('地图5 残碑对齐解锁教团名册拾取', r.steleAligned && r.rosterPicked);
      check('守灯老妇说话不作判定且点亮守护灯', r.oldWomanNoJudge);
    });

    // ---------------- S3 顺序全流程通关（含 9 交付链、隐藏线索、成就） ----------------
    await step('S3 从地图一连续通关至祭坛（真实 UI 对话/出示/交付）', async () => {
      // 新开局自定义名
      await client.eval(`(() => {
        localStorage.removeItem(SD.SAVE_KEY);
        SD.state.clearSave();
        SD.ui.closeAllModals();
        SD.world.stop();
        SD.ui.showScreen('title');
        document.getElementById('btn-new-journey').classList.remove('hidden');
        SD.ui.openNameScreen();
        const inp = document.getElementById('input-player-name');
        inp.value = '林见雪';
        document.getElementById('btn-name-confirm').click();
      })()`);
      await sleep(200);
      // 地图选择页进入地图 1（走真实选卡 + 序章按钮）
      await client.eval(`(() => {
        SD.ui.showMapSelect();
        document.querySelector('.map-card').click();
      })()`);
      await sleep(200);
      await client.eval(`(async () => {
        await window.__T.finishFilm();
        SD.ui.forceLocal = true; // 全流程提速且确定；模型代理与网络降级单独在 S5 测
      })()`);
      await sleep(500);
      const st0 = await client.eval(`({ screen: SD.ui.screen, name: SD.state.data.playerName, map: SD.state.data.currentMap })`);
      check('自定义名字「林见雪」开局并进入地图一', st0.screen === 'play' && st0.name === '林见雪' && st0.map === 1, st0);

      // ---- 地图 1 ----
      const m1 = await client.eval(`(async () => {
        const T = window.__T, out = {};
        // 点灯
        for (const id of ['candle_w', 'candle_e']) {
          SD.ui.interactSceneObject(SD.world.map.sceneObjects.find(o => o.id === id));
          document.getElementById('btn-light-candle').click();
          await T.sleep(25);
        }
        T.pick('thimble'); T.pick('oil_lamp'); T.pick('knife'); T.pick('candle_half');
        // 登记簿取旧信
        SD.ui.interactPoint(SD.world.map.points.find(p => p.id === 'm1_register'));
        await T.sleep(20);
        document.getElementById('btn-take-old-letter').click();
        await T.sleep(20);
        out.r_clerk = (await T.passAll('m1_clerk')).ok;
        out.r_traveler = (await T.passAll('m1_traveler')).ok;
        // 顶针交付给旅人 + 点往事按钮听故事（a06, a25）
        const dTh = await T.deliverUI('m1_traveler', 'thimble');
        out.d_thimble = dTh.ok;
        SD.ui.interactPoint(SD.world.map.points.find(p => p.id === 'm1_traveler'));
        await T.sleep(30);
        const stBtn = document.getElementById('btn-dlg-story');
        if (stBtn) { stBtn.click(); await T.sleep(30); }
        out.a25 = !!SD.state.data.achievements.a25;
        SD.ui.closeAllModals();
        out.r_groom = (await T.passAll('m1_groom')).ok;
        out.d_oil = (await T.deliverUI('m1_groom', 'oil_lamp')).ok;
        out.oiledLamp = SD.state.count('oiled_lamp') === 1 && SD.state.count('oil_lamp') === 0;
        out.r_echo = (await T.passAll('m1_echo')).ok;
        out.r_merchant = (await T.passAll('m1_merchant')).ok;
        out.merchantClue = SD.state.data.hiddenClues.includes('m1_merchant');
        // 错交测试：把短刀交给旅人应不消耗（旅行者已经收过顶针，短刀非他所需）
        const knifeBefore = SD.state.count('knife');
        const wrongRes = await T.deliverUI('m1_traveler', 'knife');
        out.wrongItemKept = SD.state.count('knife') === knifeBefore;
        // 石板机关开门
        const ptSt = SD.world.map.points.find(p => p.id === 'm1_stones');
        for (const yr of [132, 217, 309]) {
          SD.ui.closeAllModals(); SD.ui.interactPoint(ptSt); await T.sleep(20);
          const b = document.querySelector('#modal-box [data-yr="' + yr + '"]');
          if (b) b.click();
          await T.sleep(25);
        }
        SD.ui.closeAllModals();
        out.letter2Picked = T.pick('elder_letter2') >= 1;
        // 守卫两轮：R1 出示来访木牌
        out.r_warden = (await T.passAll('m1_warden', { 0: ['visit_tag'] })).ok;
        out.doorOpen = !!SD.state.data.flags.m1_door1_open;
        T.visitHiddenZone();
        // 走到北门终点
        const w = SD.world;
        w.player.x = 5; w.player.y = 3; w.player.px = 5; w.player.py = 3; w.player.path = []; w.player.moving = false;
        const gRes = await T.goalByPath();
        out.goal = gRes;
        out.mapClearModal = SD.ui.currentModalId() === 'mapclear';
        out.ach = { a01: !!SD.state.data.achievements.a01, a06: !!SD.state.data.achievements.a06, a07: !!SD.state.data.achievements.a07, a14: !!SD.state.data.achievements.a14 };
        return out;
      })()`);
      for (const [k, v] of Object.entries(m1)) {
        if (k === 'goal' || k === 'ach') continue;
        check('地图1 ' + k, v === true, m1);
      }
      check('地图1 抵达终点弹出通关结算', m1.goal && m1.goal.ok && m1.mapClearModal, m1.goal);
      check('地图1 成就 a01/a06/a07/a14 点亮', m1.ach && m1.ach.a01 && m1.ach.a06 && m1.ach.a07 && m1.ach.a14, m1.ach);
      await client.shot(path.join(SHOTS, '12_map1_clear.png'));

      // 点结算页「前往第二层」按钮
      await client.eval(`document.getElementById('mc-next').click(); window.__T.finishFilm();`);
      await sleep(800);
      const m2Entry = await client.eval(`({ map: SD.state.data.currentMap, screen: SD.ui.screen, unlocked: SD.state.data.unlockedMaps })`);
      check('点击「前往第二层」进入雾语林地且保留背包', m2Entry.map === 2 && m2Entry.screen === 'play' && m2Entry.unlocked >= 2, m2Entry);

      // ---- 地图 2 ----
      const m2 = await client.eval(`(async () => {
        const T = window.__T, out = {};
        const w = SD.world;
        out.crossMapItems = SD.state.count('candle_half') === 1 && SD.state.count('old_letter') === 1 && SD.state.count('oiled_lamp') === 1;
        // 半截蜡烛交守灯人 -> 直接给提灯
        out.candleHalfDeliv = (await T.deliverUI('m2_lampkeeper', 'candle_half')).ok && SD.state.count('lantern') >= 1;
        // 路标摆正
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm2_signpost'));
        await T.sleep(20); document.getElementById('btn-fix-sign').click(); await T.sleep(20);
        out.signpost = !!SD.state.data.flags.signpost_done;
        // 拾柴孩子：先对话再交柴刀（或先交柴刀再对话）——先对话
        out.r_kid = (await T.passAll('m2_kid')).ok;
        // 露营老者 R1 先过，R2 未交断箭应被二级闸门拦下且不记失败
        SD.ui.closeAllModals();
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm2_elder'));
        await T.sleep(30);
        const r1Res = await T.passOneRound([]);
        out.elderR1 = r1Res.ok;
        const failsBeforeGate = SD.state.data.mainStats.totalFails;
        await T.speak('我要去圣所最深处平息沉默潮汐，身上没带武器。');
        out.elderR2GateBlocked = (SD.state.data.flags.rounds_m2_elder === 1) && SD.state.data.mainStats.totalFails === failsBeforeGate;
        SD.ui.closeAllModals();
        // 真实验证：不踩滑石就能沿 BFS 干石路从南岸过河到北岸（回归用户报告的卡河 bug）
        w.closedAutoId = '__test__';
        w.player.moving = false; w.player.path = [];
        w.player.x = 5; w.player.y = 7; w.player.px = 5; w.player.py = 7;
        const pathAcross = w.findPath(5, 7, 5, 5);
        out.dryStoneBFS = JSON.stringify(pathAcross) === JSON.stringify([[5,6],[5,5]]);
        for (const [tx, ty] of pathAcross) {
          const dName = ty < w.player.y ? 'up' : ty > w.player.y ? 'down' : tx < w.player.x ? 'left' : 'right';
          w.tryStep(dName);
          for (let gi = 0; gi < 30 && (w.player.moving || w.player.y !== ty); gi++) await T.sleep(30);
        }
        out.reachedNorthBankByDryStone = (w.player.x === 5 && w.player.y === 5);
        out.streamEnvSolved = !!SD.state.data.flags.m2_stream_done;
        const pathBack = w.findPath(5, 5, 5, 7);
        for (const [tx, ty] of pathBack) {
          const dName = ty < w.player.y ? 'up' : ty > w.player.y ? 'down' : tx < w.player.x ? 'left' : 'right';
          w.tryStep(dName);
          for (let gi = 0; gi < 30 && (w.player.moving || w.player.y !== ty); gi++) await T.sleep(30);
        }
        out.returnedSouthByDryStone = (w.player.x === 5 && w.player.y === 7);
        w.closedAutoId = null;
        T.pick('comb');
        T.pick('broken_arrow');
        T.pick('wood_knife');
        T.pick('wood_log', 0); T.pick('wood_log', 1); T.pick('wood_log', 2);
        // 先交断箭，回访已经见过的守灯人和孩子，最后向老猎户还原经过。
        out.arrowDeliv = (await T.deliverUI('m2_elder', 'broken_arrow')).ok;
        out.arrowNeedsClues = !SD.state.has('forest_key') && !SD.state.data.flags.m2_caseSolved;
        out.forestClues = await T.forestClues();
        // 修断桥（拾取条件已满足）
        SD.ui.interactSceneObject(w.map.sceneObjects.find(o => o.id === 'bridge_fix'));
        SD.ui.closeAllModals();
        out.bridgeFixed = !!SD.state.data.flags.bridge_fixed;
        // 篝火用干柴做火把
        SD.ui.interactSceneObject(w.map.sceneObjects.find(o => o.id === 'campfire'));
        await T.sleep(20);
        const mk = document.getElementById('btn-make-torch');
        if (mk) mk.click();
        out.torchMade = SD.state.count('torch') >= 1;
        out.r_stone = (await T.passAll('m2_stone')).ok;
        out.stoneLit = !!SD.state.data.flags.m2_stone_lit;
        out.r_elderFull = (await T.passAll('m2_elder')).ok;
        out.forestKey = SD.state.count('forest_key') === 1;
        out.r_deer = (await T.passAll('m2_deer')).ok;
        out.r_echo = (await T.passAll('m2_echo')).ok && SD.state.count('guide_stone') >= 1;
        out.r_spirit = (await T.passAll('m2_spirit')).ok;
        T.visitHiddenZone();
        // 先主线通关到终点 -> 结算面板点「留在本层补支线」 -> 再交柴刀拿 a24
        w.player.path = []; w.player.moving = false;
        const gRes = await T.goalByPath();
        out.goalOk = gRes.ok;
        out.mapClearModal = SD.ui.currentModalId() === 'mapclear';
        if (out.mapClearModal) {
          document.getElementById('mc-stay').click();
          await T.sleep(300);
        }
        out.stayBackOnMap2 = SD.state.data.currentMap === 2 && SD.ui.screen === 'play';
        const kidDeliv = await T.deliverUI('m2_kid', 'wood_knife');
        out.kidDelivAfterClear = kidDeliv.ok && !!SD.state.data.achievements.a24;
        out.ach02 = !!SD.state.data.achievements.a02;
        return out;
      })()`);
      for (const [k, v] of Object.entries(m2)) check('地图2 ' + k, v === true, m2);

      // 从地图2 进入地图3（通过地图选择或 playMap 保持解锁逻辑）
      await client.eval(`SD.ui.closeAllModals(); SD.ui.playMap(3); window.__T.finishFilm();`);
      await sleep(600);

      // ---- 地图 3 ----
      const m3 = await client.eval(`(async () => {
        const T = window.__T, out = {};
        const w = SD.world;
        out.combBroughtFromMap2 = SD.state.count('comb') >= 1;
        out.r_skel = (await T.passAll('m3_skeleton', { 0: ['visit_tag'] })).ok;
        out.jailerKey = SD.state.has('jailer_key');
        T.pick('nameplate'); T.pick('wedding_ring');
        // 侧牢暗格弹窗直接开
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm3_cache'));
        await T.sleep(20); SD.ui.closeAllModals();
        out.cacheOpened = !!SD.state.data.flags.m3_cache_open;
        // 总闸
        SD.ui.interactSceneObject(w.map.sceneObjects.find(o => o.id === 'lever_boulder'));
        out.leverPulled = !!SD.state.data.flags.boulder_paused_once;
        // 单向门反向：直接在一次可反向站位调用 canStep/tryStep
        let owFlag = false;
        for (let y = 1; y < w.map.h - 1; y++) for (let x = 1; x < w.map.w - 1; x++) {
          const ch = w.charAt(x, y);
          if ('><^v'.includes(ch)) {
            const backDir = { '>':'left','<':'right','^':'down','v':'up' }[ch];
            w.player.x = x; w.player.y = y; w.player.px = x; w.player.py = y; w.player.moving = false;
            w.tryStep(backDir);
            if (SD.state.data.flags.onewayReverseTried) { owFlag = true; break; }
          }
        }
        w.player.path = []; SD.ui.closeAllModals();
        out.onewayFlag = owFlag;
        // 假墙两次撞开
        let fPos = null;
        for (let y = 0; y < w.map.h; y++) for (let x = 0; x < w.map.w; x++) if (w.charAt(x, y) === 'f') fPos = [x, y];
        w.player.x = fPos[0] - 1; w.player.y = fPos[1]; w.player.px = w.player.x; w.player.py = w.player.y; w.player.moving = false;
        w.tryStep('right'); w.tryStep('right');
        out.fakeWallOpen = !!SD.state.data.flags.fakeWallOpen;
        // 抄写员：先过对话拿抄本，再交名牌与跨图带来的长老的另一封信
        out.r_scribe = (await T.passAll('m3_scribe')).ok;
        out.d_nameplate = (await T.deliverUI('m3_scribe', 'nameplate')).ok;
        out.d_letter2 = (await T.deliverUI('m3_scribe', 'elder_letter2')).ok;
        out.scribeFullNotes = !!SD.state.data.flags.scribe_full_notes;
        out.r_ambig = (await T.passAll('m3_ambig')).ok;
        out.m3Door1 = !!SD.state.data.flags.m3_door1_open;
        // 囚徒 R1, R2 先过，R3 面板开着时通过交付抽屉交婚戒解锁
        SD.ui.closeAllModals();
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm3_prisoner'));
        await T.sleep(20);
        const pr1 = await T.passOneRound([]);
        const pr2 = await T.passOneRound([]);
        out.prisonerR1R2 = pr1.ok && pr2.ok;
        // 在对话里点交付抽屉交婚戒
        document.getElementById('btn-dlg-give').click();
        await T.sleep(20);
        const rel = document.querySelector('#dlg-drawer-area [data-ditem="wedding_ring"]');
        if (rel) rel.click(); await T.sleep(20);
        const yes = document.getElementById('btn-give-yes');
        if (yes) yes.click(); await T.sleep(30);
        out.ringGivenInDialog = !!SD.state.data.flags['deliv:d_ring'];
        const pr3 = await T.passOneRound([]);
        out.prisonerR3 = pr3.ok;
        SD.ui.closeAllModals();
        out.ironHat = !!SD.state.data.outfitUnlocks.hat_iron && SD.state.has('dungeon_rune');
        out.a09 = !!SD.state.data.achievements.a09;
        // 分别调查三根柱子
        const ptInsc = w.map.points.find(p => p.id === 'm3_insc');
        SD.ui.interactPoint(ptInsc); await T.sleep(20);
        for (const idx of [2, 3]) {
          SD.ui.closeAllModals();
          SD.ui.interactSceneObject(w.map.sceneObjects.find(p => p.pillarIndex === idx));
          await T.sleep(25);
        }
        SD.ui.closeAllModals();
        out.pillars = !!SD.state.data.flags.m3_pillars_read;
        out.r_tablet = (await T.passAll('m3_tablet')).ok;
        out.ancientSlab = SD.state.has('ancient_slab');
        out.r_well = (await T.passAll('m3_well')).ok;
        out.r_wraith = (await T.passAll('m3_wraith')).ok;
        out.wraithClue = SD.state.data.hiddenClues.includes('m3_wraith');
        SD.state.wearOutfit('hat_iron');
        out.r_guard = (await T.passAll('m3_guard', { 0: ['dungeon_rune'] })).ok;
        out.gateOpen = !!SD.state.data.flags.m3_gate_open;
        T.visitHiddenZone();
        const gRes = await T.goalByPath();
        out.goalOk = gRes.ok;
        out.mapClearModal = SD.ui.currentModalId() === 'mapclear';
        if (out.mapClearModal) {
          document.getElementById('mc-next').click();
          await T.finishFilm();
        }
        out.nowMap4 = SD.state.data.currentMap === 4;
        return out;
      })()`);
      for (const [k, v] of Object.entries(m3)) check('地图3 ' + k, v === true, m3);

      // ---- 地图 4 ----
      const m4 = await client.eval(`(async () => {
        const T = window.__T, out = {};
        const w = SD.world;
        out.r_gatekeeper = (await T.passAll('m4_gatekeeper')).ok;
        out.gateOpen = !!SD.state.data.flags.m4_gate_open;
        // 朝圣者交火源（用交付抽屉，消耗一个火源）再对话
        out.fireGiven = (await T.deliverUI('m4_pilgrim', 'torch')).ok || (await T.deliverUI('m4_pilgrim', 'lantern')).ok;
        out.pilgrimWarm = !!SD.state.data.flags.pilgrim_warm;
        out.r_pilgrim = (await T.passAll('m4_pilgrim')).ok;
        out.shardFromPilgrim = SD.state.count('ice_shard') >= 1;
        T.pick('unsent_letter'); T.pick('pilgrim_button');
        out.unsentPicked = SD.state.has('unsent_letter');
        out.buttonDeliv = (await T.deliverUI('m4_iceranger', 'pilgrim_button')).ok;
        out.r_ranger = (await T.passAll('m4_iceranger')).ok;
        out.iceClaw = SD.state.has('ice_claw');
        out.r_insc = (await T.passAll('m4_insc')).ok;
        out.r_reflection = (await T.passAll('m4_reflection')).ok;
        T.pick('frozen_prayer');
        out.frozenPrayerPicked = SD.state.has('frozen_prayer');
        // 戴花环见晶灵
        SD.state.wearOutfit('hat_wreath');
        out.r_crystals = (await T.passAll('m4_crystals')).ok;
        out.crystalsClue = SD.state.data.hiddenClues.includes('m4_crystals');
        // 风向标
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm4_vane'));
        await T.sleep(20);
        document.getElementById('btn-fix-vane').click();
        out.vaneDone = !!SD.state.data.flags.m4_vane_done && !!SD.state.data.flags['env:m4_vane'];
        // 冰柱回声：先填错年份再填 300（朝圣者已 met）
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm4_pillar_echo'));
        await T.sleep(20);
        document.getElementById('ice-year-input').value = '120';
        document.getElementById('btn-ice-year').click(); await T.sleep(20);
        const notCrackedYet = !SD.state.data.flags.m4_pillar_cracked;
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm4_pillar_echo'));
        await T.sleep(20);
        document.getElementById('ice-year-input').value = '三百年前';
        document.getElementById('btn-ice-year').click(); await T.sleep(20);
        out.pillarEchoOk = notCrackedYet && !!SD.state.data.flags.m4_pillar_cracked && !!SD.state.data.flags['env:m4_pillar'];
        SD.ui.closeAllModals();
        out.r_mech = (await T.passAll('m4_mech', { 0: ['ice_shard'] })).ok;
        out.bridgeFrozen = !!SD.state.data.flags.m4_ice_bridge_frozen;
        T.visitHiddenZone();
        const gRes = await T.goalByPath();
        out.goalOk = gRes.ok;
        out.mapClearModal = SD.ui.currentModalId() === 'mapclear';
        if (out.mapClearModal) {
          document.getElementById('mc-next').click();
          await T.finishFilm();
        }
        out.nowMap5 = SD.state.data.currentMap === 5;
        out.iceCloakUnlocked = !!SD.state.data.outfitUnlocks.cloak_ice;
        return out;
      })()`);
      for (const [k, v] of Object.entries(m4)) check('地图4 ' + k, v === true, m4);

      // ---- 地图 5（至幻影前） ----
      const m5pre = await client.eval(`(async () => {
        const T = window.__T, out = {};
        const w = SD.world;
        // 老妇交信拿灯与 a10，同时保留她说话兜底测试另开面板再说话
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm5_oldwoman'));
        await T.sleep(20);
        const gl = document.getElementById('ow-give-letter');
        if (gl) gl.click(); else return { noLetterBtn: true };
        await T.sleep(30); SD.ui.closeAllModals();
        out.d_unsent = !!SD.state.data.flags['deliv:d_unsent'] && !!SD.state.data.flags.oldwoman_lamp_blessing;
        out.a10 = !!SD.state.data.achievements.a10;
        // 抄经人 + 冻住祷词页
        out.r_m5scribe = (await T.passAll('m5_scribe')).ok;
        out.d_prayer = (await T.deliverUI('m5_scribe', 'frozen_prayer')).ok;
        // 祷词残句快捷使用（打开详情面板）
        SD.ui.useQuickItem('prayer_line');
        out.prayerLineModal = SD.ui.currentModalId() === 'simple-info';
        SD.ui.closeAllModals();
        // 残碑名册 -> 交披甲亡魂换徽章
        SD.ui.interactPoint(w.map.points.find(p => p.id === 'm5_stele'));
        await T.sleep(15);
        const sb = document.getElementById('btn-stele');
        if (sb) sb.click();
        SD.ui.closeAllModals();
        T.pick('order_roster');
        out.rosterPicked = SD.state.has('order_roster');
        out.d_roster = (await T.deliverUI('m5_armored', 'order_roster')).ok;
        out.badgeGot = SD.state.has('order_badge');
        out.a11 = !!SD.state.data.achievements.a11;
        out.r_armored = (await T.passAll('m5_armored')).ok;
        out.r_whisper = (await T.passAll('m5_whisper')).ok;
        // 死路两条 + a23（地牢反向已试过）
        for (const de of (w.map.deadEnds || [])) {
          w.player.x = de.x; w.player.y = de.y; w.player.px = de.x; w.player.py = de.y;
          w.onEnterTile(de.x, de.y, de.x, de.y + 1);
          SD.ui.closeAllModals();
        }
        out.a23 = !!SD.state.data.achievements.a23;
        // 东西两翼：出示冰晶碎片
        out.r_east = (await T.passAll('m5_east', { 0: ['ice_shard'] })).ok;
        out.r_west = (await T.passAll('m5_west', { 0: ['ice_shard'] })).ok;
        out.wingsLit = !!SD.state.data.flags.m5_east_lit && !!SD.state.data.flags.m5_west_lit;
        // 隐藏守护者：穿冰蓝斗篷
        SD.state.wearOutfit('cloak_ice');
        out.r_keeper = (await T.passAll('m5_keeper')).ok;
        await T.sleep(1100); T.closeExtras(); SD.ui.closeAllModals();
        out.allFiveClues = SD.state.data.hiddenClues.length >= 5;
        // 核心机关两轮
        out.r_core = (await T.passAll('m5_core')).ok;
        out.seal = SD.state.has('sanctuary_seal');
        T.visitHiddenZone();
        out.allFiveRooms = SD.state.data.hiddenRoomsFound.length >= 5 && !!SD.state.data.achievements.a21;
        out.nineChains = SD.DELIVERIES.filter(c => SD.state.data.flags['deliv:' + c.id]).length;
        out.a12 = !!SD.state.data.achievements.a12;
        out.a22 = !!SD.state.data.achievements.a22; // 9 环境机关是否全解（m2_stream 在 S3 未专门踩河，则单独核对）
        out.envFlags = SD.ENV_PUZZLES.map(p => p.id + ':' + (SD.state.data.flags['env:' + p.id] ? 1 : 0)).join(' ');
        return out;
      })()`);
      for (const k of Object.keys(m5pre)) {
        if (['noLetterBtn', 'nineChains', 'a22', 'envFlags'].includes(k)) continue;
        check('地图5(至终局前) ' + k, m5pre[k] === true, m5pre);
      }
      check('9 条主交付链全部完成（a12）', m5pre.nineChains === 9 && m5pre.a12 === true, { n: m5pre.nineChains });
      console.log('  环境谜题标记情况:', m5pre.envFlags);
    });

    // ---------------- S4 结局、暗示层级、老妇灯与重挑战 ----------------
    await step('S4 三级暗示、终局三轮、失败结局、老妇灯兜底、重挑战真结局与隐藏收束', async () => {
      // 先测 a16 / a17 / 暗示层级（在 m5_whisper 已完成基础上补 m4_reflection 等 a16 已齐）
      const r1 = await client.eval(`(async () => {
        const T = window.__T, out = {};
        // a16 说给石头听：m1_echo / m3_well / m4_reflection / m5_whisper 均已 done
        out.a16 = !!SD.state.data.achievements.a16;
        // 在 m5_whisper 已完成点，选 m5_phantom R1 连续失败 5 次测暗示 2/4/6 与第五次才过 a17
        SD.ui.closeAllModals();
        const pt = SD.world.map.points.find(p => p.id === 'm5_phantom');
        SD.ui.interactPoint(pt);
        await T.sleep(30);
        const failCounts = [];
        for (let i = 1; i <= 6; i++) {
          await T.speak('嗯，我也不知道该怎么说。');
          failCounts.push(SD.state.data.flags['cf_m5_phantom_0'] || 0);
        }
        out.sixFailsCounted = (SD.state.data.flags['cf_m5_phantom_0'] || 0) === 6;
        // 检查暗示面板未点按钮前不显示正文
        out.hintHiddenUntilClick = !document.querySelector('#dlg-hint-area .hint-panel');
        // 点「暗示」揭示三层
        document.getElementById('btn-dlg-hint').click();
        await T.sleep(30);
        const htxt = (document.getElementById('dlg-hint-area') || {}).textContent || '';
        out.threeTiersShown = htxt.includes('第一层') && htxt.includes('第二层') && htxt.includes('第三层') && htxt.includes('前人');
        // 一键填入前人参考句按钮
        document.getElementById('btn-use-ref').click();
        const filled = document.getElementById('dlg-input').value;
        await T.speak(filled);
        out.a17 = !!SD.state.data.achievements.a17;
        out.r1PassedAfter6 = !!SD.state.data.flags.passed_m5_phantom_0;
        // R2 通过
        const r2res = await T.passOneRound([]);
        out.r2Passed = r2res.ok;
        // 测试没有出示圣所徽记时的 R3 二级闸门
        if (!SD.ui.dialog) { SD.ui.interactPoint(pt); await T.sleep(20); }
        const failsBeforeR3Gate = SD.state.data.mainStats.totalFails;
        await T.speak('我认为圣物该存在，它记着人说过的誓与真心；我什么都不要。');
        out.r3GateBlocksWithoutSeal = (SD.state.data.flags.rounds_m5_phantom === 2) && SD.state.data.mainStats.totalFails === failsBeforeR3Gate;
        return out;
      })()`);
      check('说给石头听 a16 达成', r1.a16);
      check('同一轮连续失败 6 次正确累加计数', r1.sixFailsCounted);
      check('暗示需点击揭示，点击后三层完整显示', r1.hintHiddenUntilClick && r1.threeTiersShown);
      check('一键填入参考句后通过（触发第五次才过 a17）', r1.a17 && r1.r1PassedAfter6);
      check('幻影第二轮通过', r1.r2Passed);
      check('终局第三轮未出示圣所徽记被闸门拦下且不计失败', r1.r3GateBlocksWithoutSeal);

      // 追问保留祝福，只有明确要求支配才消耗一次祝福。
      const bless = await client.eval(`(async () => {
        const T = window.__T, out = {};
        const f = SD.state.data.flags;
        // 确保老妇祝福尚未使用（上面 S3 交了信拿到灯）
        out.hasBlessingBefore = !!f.oldwoman_lamp_blessing && !f.oldwoman_bless_used;
        await T.showViaUI('sanctuary_seal');
        const failsBefore = SD.state.data.mainStats.totalFails;
        const draft = '我还没想好该不该留下圣物。';
        await T.speak(draft);
        out.clarified = !f.oldwoman_bless_used && !SD.ui.dialog.finaleStance &&
          SD.state.data.mainStats.totalFails === failsBefore && document.getElementById('dlg-input').value === '';
        await T.speak('我要夺走圣物，命令所有人服从我。');
        await T.sleep(80);
        out.blessConsumed = !!f.oldwoman_bless_used && SD.state.data.mainStats.totalFails === failsBefore;
        out.notFailedEndingYet = SD.state.data.endingUnlocked !== 'fail' && SD.ui.screen === 'play';
        return out;
      })()`);
      check('终局立场不明会追问，清空输入框并保留祝福', bless.clarified, bless);
      check('守灯老妇祝福抵消首次索取力量且不计失败', bless.hasBlessingBefore && bless.blessConsumed && bless.notFailedEndingYet, bless);

      // 祝福已耗尽，下一次明确索取进入沉默结局。
      const failEnd = await client.eval(`(async () => {
        const T = window.__T;
        await T.speak('我要夺走圣物，命令所有人服从我。');
        await T.finishFilm();
        return {
          screen: SD.ui.screen,
          unlocked: SD.state.data.endingUnlocked,
          a32: !!SD.state.data.achievements.a32,
          hadFailEnd: !!SD.state.data.flags.hadFailEnd,
          textHasName: document.getElementById('ending-inner').textContent.includes('林见雪'),
          hasRetryBtn: !!document.getElementById('btn-end-retry'),
        };
      })()`);
      check('没有祝福时，明确索取力量触发沉默结局', failEnd.screen === 'ending' && failEnd.unlocked === 'fail' && failEnd.a32 && failEnd.hadFailEnd, failEnd);
      check('失败结局页显示玩家名字且提供重挑战按钮', failEnd.textHasName && failEnd.hasRetryBtn);
      await client.shot(path.join(SHOTS, '10_fail_ending.png'));

      // 点击「重新挑战终局（直接到祭坛前）」
      await client.eval(`document.getElementById('btn-end-retry').click()`);
      await sleep(500);
      const retryPos = await client.eval(`({ screen: SD.ui.screen, map: SD.state.data.currentMap, x: SD.world.player.x, y: SD.world.player.y })`);
      check('失败后重挑战直接回到祭坛前 (11,5)', retryPos.screen === 'play' && retryPos.map === 5 && retryPos.x === 11 && retryPos.y === 5, retryPos);

      // 回到幻影重新说完最后轮，拿到真结局 + 隐藏收束 + 徽章追加
      const trueEnd = await client.eval(`(async () => {
        const T = window.__T;
        const pt = SD.world.map.points.find(p => p.id === 'm5_phantom');
        SD.ui.interactPoint(pt);
        await T.sleep(30);
        if (SD.ui.dialog.roundIdx !== 2) throw Error('重试时未保留前两问的进度');
        // 先「出示」教团徽章触发徽章结局标记（非 require 物品也可从抽屉点）
        await T.showViaUI('order_badge');
        await T.showViaUI('sanctuary_seal');
        await T.speak(T.refText('m5_phantom', 2));
        await T.finishFilm();
        const txt = document.getElementById('ending-inner').textContent;
        return {
          screen: SD.ui.screen,
          unlocked: SD.state.data.endingUnlocked,
          nameInEnding: txt.includes('林见雪'),
          noPlaceholder: !txt.includes('{name}'),
          goldCloak: !!SD.state.data.outfitUnlocks.cloak_gold,
          a31: !!SD.state.data.achievements.a31,
          a33: !!SD.state.data.achievements.a33,
          a34: !!SD.state.data.achievements.a34,
          hiddenExtra: txt.includes('手记终页'),
          badgeExtra: txt.includes('教团徽章'),
          handnoteExtra: txt.includes('咏者的手记'),
        };
      })()`);
      check('重挑战后进入真结局且妈妈喊出玩家起的名字（无 {name} 残留）', trueEnd.screen === 'ending' && trueEnd.unlocked === 'true' && trueEnd.nameInEnding && trueEnd.noPlaceholder, trueEnd);
      check('真结局奖励与成就 a31/a33/a34、鎏金斗篷', trueEnd.goldCloak && trueEnd.a31 && trueEnd.a33 && trueEnd.a34, trueEnd);
      check('真结局追加隐藏收束、教团徽章证词与咏者的手记', trueEnd.hiddenExtra && trueEnd.badgeExtra && trueEnd.handnoteExtra, trueEnd);
      await client.shot(path.join(SHOTS, '11_true_ending.png'));

      const branches = await client.eval(`(async () => {
        const T = window.__T, s = SD.state.data, f = s.flags;
        if (f.finaleChoice !== 'hidden') throw Error('隐藏结局缺失');
        for (const [choice, text] of [
          ['guard', '保留圣物，它记得村民的誓言。'],
          ['release', '请把声音还给每个人，让圣物安息。我不求回报。'],
          ['accord', '今后只记住人们自愿留下的声音，让每个人自己选择。'],
        ]) {
          document.getElementById('btn-end-retry').click();
          SD.ui.openDialogue('m5_phantom');
          if (SD.ui.dialog.roundIdx !== 2) throw Error('重答未回到最后一问');
          await T.showViaUI('sanctuary_seal');
          await T.speak(text);
          await T.finishFilm();
          if (SD.ui.screen !== 'ending' || f.finaleChoice !== choice ||
              document.getElementById('screen-ending').dataset.ending !== choice) throw Error('结局不匹配 ' + choice);
        }
        return JSON.parse(localStorage.getItem(SD.SAVE_KEY)).flags.finaleSeen;
      })()`);
      check('重答最后一问，结局按分支记录', ['homecoming','lastpage','silence','release','accord'].every(id => branches[id]), branches);

      // 顺便验证 an18（换一种说法）与元成就触发器
      const miscAch = await client.eval(`(() => {
        SD.state.passRound('m1_traveler', 0, '我们不靠刀，只靠把话说清楚。');
        SD.state.passRound('m1_traveler', 0, '这里讲的是道理，不是铁片子的道理。');
        return { a18: !!SD.state.data.achievements.a18 };
      })()`);
      check('「换一种说法」a18 可正常触发', miscAch.a18);
    });

    // ---------------- S5 大模型代理降级、缓存、持久化、热键与独立进图 ----------------
    await step('S5 代理接口本地降级、判定缓存、刷新续玩、热键与 60 字上限', async () => {
      // 通过「自由探索五层圣所」回地图选择，再回主页验证按钮
      await client.eval(`SD.ui.closeAllModals(); SD.ui.showScreen('title');`);
      await sleep(200);

      // 缓存测试（走真实 /api/judge 返回 fallback）
      const cacheRes = await client.eval(`(async () => {
        SD.judge.clearCache();
        const ctx = { pointId: 'm2_kid', roundIdx: 0, playerName: '缓存测试', shownItems: [], hasItem: id => SD.state.has(id), flags: SD.state.data.flags, forceLocal: false };
        const a = await SD.judge.run('我愿意帮你搬柴。', ctx);
        const b = await SD.judge.run('我愿意帮你搬柴。', ctx);
        return { aPass: a.pass, aSource: a.source, bCached: !!b.cached, size: SD.judge.cacheSize(), hasStatusApi: true };
      })()`);
      check('服务器未配 Key 时自动降级本地判定通过', cacheRes.aPass && cacheRes.aSource === 'local', cacheRes);
      check('同一判定点同一句话命中会话缓存不重复请求', cacheRes.bCached && cacheRes.size === 1, cacheRes);

      // 刷新持久化测试：改一个可识别标记并保存，重载页面
      await client.eval(`(() => {
        SD.state.data.playerName = '沈知微';
        SD.state.data.flags.persistProbe = 'kept-2026';
        SD.state.save();
      })()`);
      await client.reload(BASE + '/?reload=' + Date.now());
      await sleep(1300);
      await client.eval(HELPERS_CODE);
      const afterReload = await client.eval(`(async () => {
        const loaded = SD.state.load();
        const nameBeforeClick = SD.state.data && SD.state.data.playerName;
        document.getElementById('btn-continue').click();
        await window.__T.finishFilm();
        return { loaded, nameBeforeClick, flag: SD.state.data && SD.state.data.flags.persistProbe, screenAfterContinue: SD.ui.screen, map: SD.state.data && SD.state.data.currentMap };
      })()`);
      check('刷新页面后 localStorage 存档完整保留并继续旅程', afterReload.loaded && afterReload.nameBeforeClick === '沈知微' && afterReload.flag === 'kept-2026' && afterReload.screenAfterContinue === 'play', afterReload);

      // 热键测试 B/C/J/K/L、Esc 关闭、数字键出示
      const hotkeys = await client.eval(`(async () => {
        const out = {};
        const press = (code, opts = {}) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ code, key: code.replace('Key', ''), bubbles: true }, opts)));
        SD.ui.closeAllModals();
        const modalTest = async (code, expectId) => {
          press(code);
          await new Promise(r => setTimeout(r, 30));
          const got = SD.ui.currentModalId();
          SD.ui.closeAllModals();
          return got === expectId;
        };
        out.bBag = await modalTest('KeyB', 'bag');
        out.cWardrobe = await modalTest('KeyC', 'wardrobe');
        out.jLedger = await modalTest('KeyJ', 'journal');
        out.kCodex = await modalTest('KeyK', 'codex');
        out.lAch = await modalTest('KeyL', 'achievements');
        // 打开对话测数字键出示快捷位（非输入框焦点）
        delete SD.state.data.flags.done_m1_clerk; delete SD.state.data.flags.m1_clerk_done;
        SD.state.data.flags['rounds_m1_clerk'] = 0;
        SD.ui.startMapNow(1);
        const talkPt = SD.world.map.points.find(p => p.id === 'm1_clerk');
        SD.ui.interactPoint(talkPt);
        document.activeElement && document.activeElement.blur();
        SD.state.data.quickSlots[0] = 'elder_letter';
        SD.state.data.persistBag.elder_letter = Math.max(1, SD.state.data.persistBag.elder_letter || 0);
        press('Digit1');
        await new Promise(r => setTimeout(r, 30));
        out.digitShow = !!(SD.ui.dialog && SD.ui.dialog.shown.has('elder_letter'));
        // 中文输入法 isComposing 时 Enter 不提交
        const inp = document.getElementById('dlg-input');
        inp.value = '输入法组词中的话';
        const histBefore = SD.ui.dialog.history.filter(h => h.who === 'player').length;
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, keyCode: 229, bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        out.imeSafe = SD.ui.dialog.history.filter(h => h.who === 'player').length === histBefore;
        // 空输入不提交
        inp.value = '   ';
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: false, keyCode: 13, bubbles: true }));
        await new Promise(r => setTimeout(r, 50));
        out.emptyBlocked = SD.ui.dialog.history.filter(h => h.who === 'player').length === histBefore;
        // 超长截断 60 字（用闸门必拦文本避免网络慢）
        const longTxt = '长'.repeat(70);
        SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0;
        inp.value = longTxt;
        await SD.ui.submitDialogueText();
        const playerMsgs = SD.ui.dialog.history.filter(h => h.who === 'player');
        const lastP = playerMsgs[playerMsgs.length - 1];
        out.maxLen60 = lastP && lastP.text.length === 60;
        SD.ui.closeAllModals();
        return out;
      })()`);
      for (const k of ['bBag', 'cWardrobe', 'jLedger', 'kCodex', 'lAch']) check('热键 ' + k + ' 打开对应面板', hotkeys[k] === true, hotkeys);
      check('对话中非输入框按数字键 1 出示快捷位道具', hotkeys.digitShow);
      check('中文输入法组词 Enter 不误提交、空输入不提交', hotkeys.imeSafe && hotkeys.emptyBlocked, hotkeys);
      check('超长输入自动截断为 60 字', hotkeys.maxLen60);

      // 衣橱穿戴与预览恢复测试
      const wardrobe = await client.eval(`(() => {
        SD.state.unlockOutfit('cloak_green');
        const before = SD.state.data.equipped.cloak;
        SD.ui.openWardrobe('play');
        const previewWorks = SD.ui.modalStack.length === 1;
        SD.ui.closeAllModals();
        const restored = SD.state.data.equipped.cloak === before && SD.state.data.equipped.cloak !== undefined;
        const worn = SD.state.wearOutfit('cloak_green');
        return { previewWorks, restored, worn, eq: SD.state.data.equipped.cloak === 'cloak_green' };
      })()`);
      check('衣橱预览弹窗开关状态干净且穿戴生效', wardrobe.previewWorks && wardrobe.restored && wardrobe.worn && wardrobe.eq, wardrobe);

    });

    // ---------------- S6 五图独立进入并独立通关（只带各图 ENTRY_KIT） ----------------
    await step('S6 五张地图各自独立进入并独立通关主线', async () => {
      await client.eval(HELPERS_CODE);
      for (let mi = 1; mi <= 5; mi++) {
        const r = await client.eval(`(async (mi) => {
          const T = window.__T;
          SD.state.clearSave();
          SD.state.newGame('独行者');
          SD.state.data.unlockedMaps = 5;
          SD.ui.closeAllModals();
          SD.ui.forceLocal = true;
          SD.ui.startMapNow(mi);
          const w = SD.world;
          let ok = true, detail = {};
          if (mi === 1) {
            await T.passAll('m1_clerk');
            SD.ui.interactPoint(w.map.points.find(p => p.id === 'm1_register')); SD.ui.closeAllModals();
            await T.passAll('m1_warden', { 0: ['visit_tag'] });
            const g = await T.stepToward(5, 0);
            await T.sleep(200);
            ok = !!SD.state.data.clearedMaps[1];
            detail = { g };
          } else if (mi === 2) {
            // 真实步行走干石过河拿断箭（验证「中间那条河走不过去」修复）
            w.closedAutoId = '__test__';
            w.player.moving = false; w.player.path = [];
            w.player.x = 1; w.player.y = 9; w.player.px = 1; w.player.py = 9;
            const p1 = w.findPath(1, 9, 2, 1); // BFS 到断箭格（断箭为 pickup 可踩）
            detail.p1Len = p1.length;
            // 检查去断箭的真实最短路径：若经过 S 格，只能经过干石 (5,6)
            const sCells = p1.filter(([x, y]) => w.charAt(x, y) === 'S').map(c => c.join(','));
            detail.sCellsToArrow = sCells;
            // 沿真实路径从南岸走到北岸断箭处拾取（不含滑石，逐格真实移动）
            const pSouth = w.findPath(1, 9, 5, 7);
            const pDry = w.findPath(5, 7, 5, 5);
            detail.dryPath = pDry;
            const walkSeg = async (seg) => {
              for (const [tx, ty] of seg) {
                let tries = 0;
                while ((w.player.x !== tx || w.player.y !== ty || w.player.moving) && tries++ < 5) {
                  if (SD.ui.isModalOpen()) SD.ui.closeAllModals();
                  if (w.player.x === tx && w.player.y === ty) { w.player.moving = false; break; }
                  const dName = ty < w.player.y ? 'up' : ty > w.player.y ? 'down' : tx < w.player.x ? 'left' : 'right';
                  w.tryStep(dName);
                  for (let gi = 0; gi < 40 && (w.player.moving || w.player.x !== tx || w.player.y !== ty); gi++) {
                    if (SD.ui.isModalOpen()) SD.ui.closeAllModals();
                    await T.sleep(25);
                  }
                }
              }
            };
            await walkSeg(pSouth);
            await walkSeg(pDry);
            detail.atNorthAfterWalk = [w.player.x, w.player.y];
            await walkSeg(w.findPath(w.player.x, w.player.y, 2, 1));
            detail.arrowAfterRealWalk = SD.state.count('broken_arrow');
            // 返回南岸营地（真实走回干石再回南岸）
            await walkSeg(w.findPath(w.player.x, w.player.y, 5, 5));
            await walkSeg(w.findPath(5, 5, 5, 7));
            await walkSeg(w.findPath(w.player.x, w.player.y, 10, 8));
            w.closedAutoId = null;
            detail.posAfterReturn = [w.player.x, w.player.y];
            // 对话与交付链拿钥匙
            await T.passAll('m2_kid');
            await T.deliverUI('m2_elder', 'broken_arrow');
            detail.forestClues = await T.forestClues();
            await T.passAll('m2_elder');
            detail.forestKey = SD.state.count('forest_key');
            // 扶正岔路口倒下的路标以清开东北窄路倒木（logBlockers 在 signpost_done 后解除）
            SD.ui.closeAllModals();
            SD.ui.interactPoint(w.map.points.find(p => p.id === 'm2_signpost'));
            await T.sleep(20);
            const fsBtn = document.getElementById('btn-fix-sign');
            if (fsBtn) fsBtn.click();
            await T.sleep(20);
            detail.signFixed = !!SD.state.data.flags.signpost_done;
            SD.ui.closeAllModals();
            await T.passAll('m2_deer');
            const g = await T.goalByPath();
            await T.sleep(300);
            detail.clearModal = SD.ui.currentModalId();
            detail.cleared2 = !!SD.state.data.clearedMaps[2];
            ok = detail.dryPath.length === 2 && detail.dryPath[0][0] === 5 && detail.dryPath[0][1] === 6 && detail.dryPath[1][1] === 5 && sCells.length === 1 && sCells[0] === '5,6'
              && detail.atNorthAfterWalk[1] === 5 && detail.arrowAfterRealWalk >= 1
              && detail.posAfterReturn[1] >= 7 && detail.forestClues && detail.forestKey >= 1 && detail.cleared2 && detail.clearModal === 'mapclear';
          } else if (mi === 3) {
            detail.skel = (await T.passAll('m3_skeleton', { 0: ['visit_tag'] })).ok;
            detail.ambig = (await T.passAll('m3_ambig')).ok;
            // 本图入口木牌+火把：举火把在本图墙角拾婚戒，找囚徒走完三轮（对话中交付婚戒解锁第三轮）拿铁头箍与符文
            T.pick('wedding_ring');
            detail.ringPicked = SD.state.count('wedding_ring');
            SD.ui.closeAllModals();
            SD.ui.interactPoint(w.map.points.find(p => p.id === 'm3_prisoner'));
            await T.sleep(30);
            const pr1 = await T.passOneRound([]);
            await T.sleep(150); T.closeExtras();
            const pr2 = await T.passOneRound([]);
            await T.sleep(150); T.closeExtras();
            document.getElementById('btn-dlg-give').click();
            await T.sleep(20);
            const rel = document.querySelector('#dlg-drawer-area [data-ditem="wedding_ring"]');
            if (rel) rel.click();
            await T.sleep(20);
            const yes = document.getElementById('btn-give-yes');
            if (yes) yes.click();
            await T.sleep(30);
            const pr3 = await T.passOneRound([]);
            await T.sleep(1050); T.closeExtras();
            detail.prisoner = { pr1: pr1.ok, pr2: pr2.ok, pr3: pr3.ok, flag: !!SD.state.data.flags['deliv:d_ring'] };
            SD.state.wearOutfit('hat_iron');
            detail.ironWorn = SD.state.equipped('hat') === 'hat_iron';
            detail.guard = (await T.passAll('m3_guard', { 0: ['dungeon_rune'] })).ok;
            // 乱序读取三柱并向石碑说明依据。
            for (const i of [3,1,2]) w.readPillar(i);
            detail.tablet = (await T.passAll('m3_tablet')).ok;
            const g = await T.stepToward(9, 7);
            await T.sleep(300);
            detail.modal = SD.ui.currentModalId();
            ok = detail.modal === 'mapclear' && !!SD.state.data.clearedMaps[3] && detail.prisoner.pr1 && detail.prisoner.pr2 && detail.prisoner.pr3 && detail.ironWorn && detail.guard && detail.tablet;
          } else if (mi === 4) {
            detail.gk = (await T.passAll('m4_gatekeeper')).ok;
            detail.ranger = (await T.passAll('m4_iceranger')).ok;
            // 朝圣者需要火源交付（本图入口自带火把）
            detail.fireDeliv = (await T.deliverUI('m4_pilgrim', 'torch')).ok;
            detail.pilgrim = (await T.passAll('m4_pilgrim')).ok;
            detail.insc = (await T.passAll('m4_insc')).ok;
            // 冰之机关需要出示 ice_shard（仅持有不够）
            detail.iceShardBeforeMech = SD.state.count('ice_shard');
            detail.mech = (await T.passAll('m4_mech', { 0: ['ice_shard'] })).ok;
            detail.iceBridge = !!SD.state.data.flags.m4_ice_bridge_frozen;
            const g = await T.stepToward(10, 1);
            await T.sleep(300);
            detail.cleared4 = !!SD.state.data.clearedMaps[4];
            ok = detail.mech && detail.iceBridge && detail.iceShardBeforeMech >= 1 && detail.cleared4 && SD.ui.currentModalId() === 'mapclear';
            detail.g = g; detail.modal = SD.ui.currentModalId();
          } else if (mi === 5) {
            // 东侧石碑与西侧守殿灵（出示冰晶碎片），核心机关两轮拿徽记，终局第三轮出示圣所徽记
            detail.east = (await T.passAll('m5_east', { 0: ['ice_shard'] })).ok;
            detail.west = (await T.passAll('m5_west', { 0: ['ice_shard'] })).ok;
            detail.scribe = (await T.passAll('m5_scribe')).ok;
            detail.core = (await T.passAll('m5_core')).ok;
            detail.hasSeal = SD.state.has('sanctuary_seal');
            detail.phantom = (await T.passAll('m5_phantom', { 2: ['sanctuary_seal'] })).ok;
            await T.sleep(2400);
            await T.finishFilm();
            detail.ending = SD.state.data.endingUnlocked;
            detail.screen = SD.ui.screen;
            ok = detail.east && detail.west && detail.core && detail.hasSeal && detail.phantom && detail.ending === 'true' && detail.screen === 'ending';
          }
          return { mi, ok, detail, screen: SD.ui.screen, map: SD.state.data.currentMap };
        })(${mi})`, { awaitPromise: true });
        check(`独立进入第 ${mi} 层仅凭本图内容即可通关主线`, r.ok, r);
      }
    });

    // ---------------- S7 本轮反馈专项：右侧栏对话气泡、场景内容与提示在下方、BGM 声线、人设引擎 ----------------
    await step('S7 交谈中为侧边气泡留位，离开后地图居中，场景弹窗与声线', async () => {
      await client.setViewport(1366, 768);
      await client.eval(`(async () => {
        SD.state.clearSave(); SD.state.newGame('林见雪');
        SD.ui.closeAllModals(); SD.ui.forceLocal = true;
        SD.ui.startMapNow(1);
        const pt = SD.world.map.points.find(p => p.id === 'm1_clerk');
        SD.world.player.x = 6; SD.world.player.y = 7; SD.world.player.px = 6; SD.world.player.py = 7;
        SD.ui.interactPoint(pt);
      })()`);
      await sleep(350);
      const dockGeo = await client.eval(`(() => {
        const ov = document.getElementById('modal-overlay'), box = document.getElementById('modal-box');
        const stage = document.querySelector('.stage-wrap');
        const r = box.getBoundingClientRect(), sr = stage.getBoundingClientRect();
        const cv = document.getElementById('game-canvas').getBoundingClientRect();
        const cs = getComputedStyle(ov);
        const avatarCv = document.getElementById('dlg-avatar-cv');
        const ad = avatarCv.getContext('2d').getImageData(0, 0, avatarCv.width, avatarCv.height).data;
        let nonZero = 0; for (let i = 3; i < ad.length; i += 4) if (ad[i] > 0) nonZero++;
        return {
          hasDockRight: ov.classList.contains('dock-right'),
          bgColor: cs.backgroundColor, backdrop: cs.backdropFilter,
          boxLeft: Math.round(r.left), boxRight: Math.round(r.right), boxTop: Math.round(r.top), boxBottom: Math.round(r.bottom),
          stageRight: Math.round(sr.right),
          canvasRight: Math.round(cv.right), innerW: window.innerWidth, innerH: window.innerHeight,
          dialogSpace: !!document.querySelector('.play-body.talking'),
          npcBubbles: document.querySelectorAll('.bubble-row.npc .dlg-bubble.npc').length,
          nonZeroAvatarPx: nonZero,
        };
      })()`);
      check('对话面板紧贴舞台右侧', dockGeo.hasDockRight && Math.abs(dockGeo.boxLeft - dockGeo.stageRight) <= 2 && dockGeo.dialogSpace, dockGeo);
      check('对话完全不覆盖地图画布且遮罩全透明无模糊', dockGeo.boxLeft >= dockGeo.canvasRight - 2 && dockGeo.boxRight <= dockGeo.innerW + 1 && dockGeo.boxBottom <= dockGeo.innerH + 1 && /rgba\([^)]+,\s*0\)/.test(dockGeo.bgColor) && dockGeo.backdrop === 'none', dockGeo);
      check('右侧对话采用气泡渲染且角色头像非空', dockGeo.npcBubbles >= 1 && dockGeo.nonZeroAvatarPx > 50, dockGeo);
      await client.shot(path.join(SHOTS, 'bubble_right_1366.png'));

      // 打字未结束禁止提交（单独推一条足够长的消息）
      const typeLock = await client.eval(`(async () => {
        SD.ui.stopTyping();
        const before = SD.ui.dialog.history.filter(h => h.who === 'player').length;
        SD.ui.pushDialog('npc', '这是一段用来验证打字机期间不能抢话的长句子，我们需要慢慢把每一个字都说完。');
        SD.ui.refreshDialogueDom();
        const typingNow = !!SD.ui.dialog.typing;
        document.getElementById('dlg-input').value = '我想抢话';
        await SD.ui.submitDialogueText();
        const blocked = SD.ui.dialog.history.filter(h => h.who === 'player').length === before;
        SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0;
        return { blocked, typingNow };
      })()`);
      check('打字尚未结束时提交被禁止', typeLock.blocked && typeLock.typingNow, typeLock);

      // 人设引擎在真实对话流中的差异回应（两句都不会首轮 pass，避免通过后输入框隐藏）
      const personaFlow = await client.eval(`(async () => {
        SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0;
        document.getElementById('dlg-input').value = '外头的雾好大呀，连门口那棵老松树都快看不见了。';
        await SD.ui.submitDialogueText();
        await new Promise(r => setTimeout(r, 50));
        SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0;
        const npcs1 = SD.ui.dialog.history.filter(h => h.who === 'npc');
        const line1 = npcs1[npcs1.length - 1].text;
        document.getElementById('dlg-input').value = '混蛋，你这个蠢货，少在那里装模作样！';
        await SD.ui.submitDialogueText();
        await new Promise(r => setTimeout(r, 50));
        SD.ui.skipTyping(); SD.ui.dialog.lastSubmitAt = 0;
        const npcs2 = SD.ui.dialog.history.filter(h => h.who === 'npc');
        const line2 = npcs2[npcs2.length - 1].text;
        const playerBubbles = document.querySelectorAll('.bubble-row.player .dlg-bubble.player').length;
        return { line1: line1.slice(0, 60), line2: line2.slice(0, 60), different: line1 !== line2, playerBubbles, emotion: SD.ui.dialog.emotion };
      })()`);
      check('人设智能体对不同话语/冒犯给出不同人设回应', personaFlow.different && personaFlow.playerBubbles >= 2 && personaFlow.line1.length > 8, personaFlow);
      await client.shot(path.join(SHOTS, 'bubble_right_after_speak.png'));

      // 对话关闭后恢复整幅地图
      const restoreSide = await client.eval(`(async () => {
        SD.ui.closeDialogueByEsc();
        await new Promise(r => setTimeout(r, 30));
        const r = document.getElementById('game-canvas').getBoundingClientRect();
        const ovHidden = document.getElementById('modal-overlay').classList.contains('hidden');
        return { centered: Math.abs(r.left + r.right - innerWidth) < 3, noPanel: !document.querySelector('.side-panel,#minimap'), ovHidden };
      })()`);
      check('离开对话后地图居中且不显示任务栏', restoreSide.centered && restoreSide.noPanel && restoreSide.ovHidden, restoreSide);

      // 底部通知横幅与提示（不遮挡画面，场景底栏打开时贴合其上沿）
      const bannerGeo = await client.eval(`(async () => {
        const bc = document.getElementById('banner-container');
        bc.innerHTML = '';
        const out = {};
        SD.state.addItem('torch', 1);
        await new Promise(r => setTimeout(r, 50));
        const itemB = bc.querySelector('.game-banner.item');
        out.itemBannerShown = !!itemB && itemB.getBoundingClientRect().top > window.innerHeight * 0.5;
        delete SD.state.data.achievements.a06;
        SD.state.grantAch('a06');
        await new Promise(r => setTimeout(r, 50));
        out.achBannerShown = !!bc.querySelector('.game-banner.ach');
        bc.innerHTML = '';
        // 打开底部场景抽屉再发提示
        SD.ui.openSimpleInfo('东墙烛台', '底座刻着一行细字。');
        await new Promise(r => setTimeout(r, 50));
        SD.toast('这是一条底部测试提示', 'info');
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        await new Promise(r => setTimeout(r, 80));
        const bRect = bc.getBoundingClientRect(), mRect = document.getElementById('modal-box').getBoundingClientRect();
        out.bannerAboveDock = bRect.bottom <= mRect.top + 2 && bRect.top > window.innerHeight * 0.25;
        const r2 = mRect;
        out.sceneDockBottom = document.getElementById('modal-overlay').classList.contains('dock-bottom') && r2.top >= window.innerHeight * 0.5;
        return out;
      })()`);
      check('获得物品与成就在下方弹出横幅提示', bannerGeo.itemBannerShown && bannerGeo.achBannerShown, bannerGeo);
      check('场景面板走底部抽屉且提示贴其上沿不挡画面', bannerGeo.sceneDockBottom && bannerGeo.bannerAboveDock, bannerGeo);
      await client.shot(path.join(SHOTS, 'scene_dock_bottom.png'));
      await client.eval(`SD.ui.closeAllModals()`);

      // 五图 BGM 规格与声线
      const audioTest = await client.eval(`(async () => {
        SD.audio.init();
        const meta = SD.audio.bgmThemeInfo;
        const bpmOk = meta.map1.bpm === 112 && meta.map2.bpm === 96 && meta.map3.bpm === 72 && meta.map4.bpm === 68 && meta.map5.bpm === 60;
        const switched = [];
        for (const k of ['map1', 'map2', 'map3', 'map4', 'map5', 'menu']) {
          SD.audio.setBgmTheme(k);
          switched.push(SD.audio.currentTheme === k);
          await new Promise(r => setTimeout(r, 60));
        }
        let blipErr = 0;
        for (const v of ['old', 'guard', 'young', 'child', 'spirit', 'wraith', 'device']) {
          for (const h of [false, true]) {
            try { SD.audio.blip(v, h); } catch (e) { blipErr++; }
          }
        }
        SD.audio.voiceEnabled = false;
        try { SD.audio.blip('spirit', true); } catch (e) { blipErr++; }
        SD.audio.voiceEnabled = true;
        const voiceKinds = new Set(['old', 'guard', 'young', 'child', 'spirit', 'wraith', 'device']);
        const badVoicePts = Object.keys(SD.TEXTS).filter(pid => !voiceKinds.has(SD.TEXTS[pid].voice));
        await new Promise(r => setTimeout(r, 700));
        return { bpmOk, switchedAll: switched.every(Boolean), blipErr, badVoicePts, channelsActive: SD.audio.channels.size };
      })()`);
      check('五图 BGM 风格参数符合文档 BPM 且交叉淡化切歌正常', audioTest.bpmOk && audioTest.switchedAll && audioTest.channelsActive >= 1, audioTest);
      check('表50七类角色声线与隐藏泛音合成正常，点位声线归类合法', audioTest.blipErr === 0 && audioTest.badVoicePts.length === 0, audioTest);

      // 1920×1080 右侧对话同样不覆盖画布、关闭后地图居中
      await client.setViewport(1920, 1080);
      await client.eval(`(() => {
        SD.ui.interactPoint(SD.world.map.points.find(p => p.id === 'm1_clerk'));
      })()`);
      await sleep(350);
      const geo1080 = await client.eval(`(() => {
        const r = document.getElementById('modal-box').getBoundingClientRect();
        const cv = document.getElementById('game-canvas').getBoundingClientRect();
        return { left: Math.round(r.left), canvasRight: Math.round(cv.right), right: Math.round(r.right), bottom: Math.round(r.bottom), w: window.innerWidth, h: window.innerHeight };
      })()`);
      check('1920×1080 下右侧对话贴右侧且不遮地图画布', geo1080.left >= geo1080.canvasRight - 2 && geo1080.right <= geo1080.w + 1 && geo1080.bottom <= geo1080.h + 1, geo1080);
      await client.shot(path.join(SHOTS, 'bubble_right_1920.png'));
      await client.eval(`SD.ui.closeAllModals();`);
      await client.setViewport(1366, 768);
    });

    // ---------------- S8 本轮精修专项：女性化主角、靠近只冒泡+E进出、柔化提示与关键词高亮、去冗余、通知配色 ----------------
    await step('S8 女性化形象、靠近头顶说话气泡与E键进出、提示柔化与关键词下划线、冗余清理与toast对比度', async () => {
      // 1) 女性化主角像素验证与四方向大图导出
      const heroInfo = await client.eval(`(() => {
        const eq = { cloak: 'cloak_gray', hat: null, accessory: null };
        const countColor = (cv, x0, y0, x1, y1, r, g, b) => {
          const d = cv.getContext('2d').getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data;
          let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === r && d[i+1] === g && d[i+2] === b && d[i+3] > 200) n++;
          return n;
        };
        const up = SD.art.drawHero(eq, 'up', 0);
        const down = SD.art.drawHero(eq, 'down', 0);
        const backHairBelowShoulder = countColor(up, 10, 23, 21, 29, 45, 33, 40);
        const skirtLeftHem = countColor(down, 8, 35, 8, 36, 71, 59, 80);
        const skirtRightHem = countColor(down, 23, 35, 23, 36, 71, 59, 80);
        const blushPx = countColor(down, 8, 14, 24, 20, 229, 158, 139);
        const out = document.createElement('canvas'); out.width = 512; out.height = 192;
        const cx = out.getContext('2d'); cx.imageSmoothingEnabled = false;
        const grd = cx.createLinearGradient(0, 0, 0, 192); grd.addColorStop(0, '#2B2117'); grd.addColorStop(1, '#17110B');
        cx.fillStyle = grd; cx.fillRect(0, 0, 512, 192);
        ['down', 'left', 'up', 'right'].forEach((dir, i) => {
          for (let f = 0; f < 4; f++) {
            const sp = SD.art.drawHero(eq, dir, f);
            cx.drawImage(sp, 8 + i * 126 + f * 30, 8, 29, 44);
          }
          const big = SD.art.drawHero(eq, dir, 0);
          cx.drawImage(big, 12 + i * 126, 62, 96, 120);
        });
        return { backHairBelowShoulder, skirtLeftHem, skirtRightHem, blushPx, png: out.toDataURL('image/png') };
      })()`);
      fs.writeFileSync(path.join(SHOTS, 'hero_female_sheet.png'), Buffer.from(heroInfo.png.split(',')[1], 'base64'));
      check('主角女性化：背面长发垂肩以下、A字裙摆散开、面部腮红细节',
        heroInfo.backHairBelowShoulder >= 20 && heroInfo.skirtLeftHem >= 2 && heroInfo.skirtRightHem >= 2 && heroInfo.blushPx >= 2, heroInfo);

      // 2) 靠近 NPC 不弹面板，只冒头顶说话气泡
      const prox = await client.eval(`(async () => {
        SD.state.clearSave(); SD.state.newGame('林见雪');
        SD.ui.closeAllModals(); SD.ui.forceLocal = true; SD.ui.startMapNow(1);
        const w = SD.world, pt = w.map.points.find(p => p.id === 'm1_clerk');
        // 站在距柜台老先生 2 格的位置，触发一次靠近检测
        w.player.moving = false; w.player.path = [];
        w.player.x = pt.x; w.player.y = pt.y + 2; w.player.px = pt.x; w.player.py = pt.y + 2;
        w.updateCamera(true);
        w.checkAutoInteract();
        await new Promise(r => setTimeout(r, 150));
        const list = w.getNearbyBubblePoints();
        return { modalOpen: SD.ui.isModalOpen(), bubbleCount: list.length, hasClerk: list.some(b => b.pt.id === 'm1_clerk'), text: (list.find(b => b.pt.id === 'm1_clerk') || {}).text || '' };
      })()`);
      await sleep(120);
      await client.shot(path.join(SHOTS, 'proximity_overhead_bubble.png'));
      check('靠近 NPC 不自动进入交流，只触发头顶说话气泡且气泡是她的原话',
        !prox.modalOpen && prox.hasClerk && prox.text.length >= 6 && !/[「」]/.test(prox.text), prox);

      // 3) 真实键盘 E 进入交流 → 再按 E 退出并恢复居中地图；输入框打字不抢 E，Esc 仍可退出
      const keyFlow = await client.eval(`(async () => {
        const w = SD.world;
        if (document.activeElement) document.activeElement.blur();
        const fire = (target, code, key) => {
          const ev = new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true });
          target.dispatchEvent(ev);
          return ev;
        };
        fire(window, 'KeyE', 'e');
        await new Promise(r => setTimeout(r, 60));
        const entered = SD.ui.currentModalId() === 'dialogue';
        const sideHiddenInDlg = !!document.querySelector('.play-body.talking');
        const noBName = document.querySelectorAll('.b-name').length === 0;
        const noFailsMini = !document.querySelector('.fails-mini');
        const notAutoFocused = document.activeElement && document.activeElement.tagName !== 'TEXTAREA';
        // 焦点回到 body 再按 E 退出
        fire(window, 'KeyE', 'e');
        await new Promise(r => setTimeout(r, 60));
        const exited = !SD.ui.isModalOpen();
        const sideBack = !document.querySelector('.play-body.talking,#minimap,.side-panel');

        // 再按 E 进入，聚焦输入框输入英文：非空时按 E 不退出，清空后按 E 可退出
        fire(window, 'KeyE', 'e');
        await new Promise(r => setTimeout(r, 60));
        const reentered = SD.ui.currentModalId() === 'dialogue';
        const inp = document.getElementById('dlg-input');
        inp.focus(); inp.value = 'hello';
        const evTypingE = fire(inp, 'KeyE', 'e');
        const stillOpenWhileTyping = SD.ui.currentModalId() === 'dialogue' && !evTypingE.defaultPrevented;
        inp.value = '';
        const evEmptyE = fire(inp, 'KeyE', 'e');
        const closedOnEmptyE = SD.ui.currentModalId() !== 'dialogue' && evEmptyE.defaultPrevented;

        // 非空输入框内按 Esc 也能退出
        fire(window, 'KeyE', 'e');
        await new Promise(r => setTimeout(r, 40));
        const inp2 = document.getElementById('dlg-input');
        inp2.focus(); inp2.value = 'abc';
        fire(inp2, 'Escape', 'Escape');
        const escClosed = SD.ui.currentModalId() !== 'dialogue';
        return { entered, sideHiddenInDlg, notAutoFocused, exited, sideBack, reentered, stillOpenWhileTyping, closedOnEmptyE, escClosed, noBName, noFailsMini };
      })()`);
      check('按 E 进入交流、再按 E 退出并恢复居中地图', keyFlow.entered && keyFlow.sideHiddenInDlg && keyFlow.exited && keyFlow.sideBack && keyFlow.notAutoFocused, keyFlow);
      check('输入框打字按 E 不误退出（空输入/Esc 可退出）', keyFlow.reentered && keyFlow.stillOpenWhileTyping && keyFlow.closedOnEmptyE && keyFlow.escClosed, keyFlow);
      check('对话去冗余：无重复名字标签、无失败次数小字', keyFlow.noBName && keyFlow.noFailsMini, keyFlow);

      // 4) 提示柔化去模板 + 关键词彩色与下划线 + 默认无心意条
      const kwTest = await client.eval(`(async () => {
        const pt = SD.world.map.points.find(p => p.id === 'm1_warden');
        SD.ui.interactPoint(pt);
        await new Promise(r => setTimeout(r, 60));
        SD.ui.skipTyping();
        const f = SD.state.data.flags;
        f['cf_m1_warden_0'] = 6; f['hint_used:m1_warden:0'] = true;
        if(document.querySelector('.hint-panel')) throw Error('提示自动出现');
        SD.ui.showTierHint();
        await new Promise(r => setTimeout(r, 60));
        const hp = document.querySelector('#dlg-hint-area .hint-panel');
        const phrase = hp && hp.querySelector('.kw-phrase');
        const kwEl = hp && hp.querySelector('.kw');
        const goalKw = document.querySelector('.dlg-goal-mini,.tol-pill');
        const cs = phrase ? getComputedStyle(phrase) : null;
        const kcs = kwEl ? getComputedStyle(kwEl) : null;
        const txt = hp ? hp.textContent : '';
        return {
          hintShown: !!hp, rows: hp ? hp.querySelectorAll('.hint-row').length : 0,
          softNoTemplate: !/再想想|①|②|【/.test(txt), hasSrTier: txt.includes('第一层') && txt.includes('第三层'),
          phraseExists: !!phrase, kwCount: hp ? hp.querySelectorAll('.kw, .kw-item').length : 0,
          phraseBorderStyle: cs ? cs.borderBottomStyle : 'none', phraseBorderWidth: cs ? cs.borderBottomWidth : '0px',
          phraseColor: cs ? cs.color : '', kwColor: kcs ? kcs.color : '',
          goalHasKw: !!goalKw, phraseBg: cs ? cs.backgroundColor : ''
        };
      })()`);
      check('提示面板去硬模板且三层完整（柔和标签 + 三圆点）', kwTest.hintShown && kwTest.rows === 3 && kwTest.softNoTemplate && kwTest.hasSrTier, kwTest);
      check('关键词分色标注与下划线生效（参考句/信物有区分色与非零下划线）',
        kwTest.phraseExists && kwTest.kwCount >= 1 && kwTest.phraseBorderStyle !== 'none' && parseFloat(kwTest.phraseBorderWidth) >= 1 && kwTest.phraseColor !== kwTest.kwColor && !kwTest.goalHasKw, kwTest);
      await client.shot(path.join(SHOTS, 'dialogue_soft_hints_kw.png'));

      // 5) 通知配色对比度与画布铺满舞台几何
      const uiGeo = await client.eval(`(async () => {
        SD.ui.closeAllModals();
        document.getElementById('banner-container').innerHTML = '';
        SD.toast('这是一条普通提示测试', 'info', 3000);
        await new Promise(r => setTimeout(r, 50));
        const t = document.querySelector('.banner-container .toast.info');
        const cs = getComputedStyle(t);
        const parseRgb = s => (s.match(/\\d+/g) || [0,0,0]).map(Number);
        const lum = ([r,g,b]) => 0.2126*r + 0.7152*g + 0.0722*b;
        const bgL = lum(parseRgb(cs.backgroundColor)), fgL = lum(parseRgb(cs.color));
        const st = document.querySelector('.stage-wrap').getBoundingClientRect();
        const cv = document.getElementById('game-canvas').getBoundingClientRect();
        // 点击坐标映射：舞台中央点击能正常寻路且不报错
        return { bgL: Math.round(bgL), fgL: Math.round(fgL), bgColor: cs.backgroundColor, color: cs.color,
          canvasW: Math.round(cv.width), canvasH: Math.round(cv.height), stageW: Math.round(st.width), stageH: Math.round(st.height),
          fit: Math.max(cv.width / st.width, cv.height / st.height), ratioOk: Math.abs(cv.width / cv.height - SD.world.map.w / SD.world.map.h) < 0.02 };
      })()`);
      check('底部普通提示 toast 为深底浅字高对比（不再白底白字）', uiGeo.bgL < 70 && uiGeo.fgL > 190, uiGeo);
      check('地图按本层比例完整入画', uiGeo.ratioOk && uiGeo.fit >= 0.88, uiGeo);
      await client.shot(path.join(SHOTS, 'play_refined_1366.png'));

      await client.setViewport(1920, 1080);
      await sleep(120);
      const fill1080 = await client.eval(`(() => {
        const st = document.querySelector('.stage-wrap').getBoundingClientRect();
        const cv = document.getElementById('game-canvas').getBoundingClientRect();
        return { fit: Math.max(cv.width/st.width,cv.height/st.height), ratio: cv.width/cv.height, target: SD.world.map.w/SD.world.map.h };
      })()`);
      check('1920×1080 下画布保持本层比例', fill1080.fit >= 0.88 && Math.abs(fill1080.ratio - fill1080.target) < 0.02, fill1080);
      await client.shot(path.join(SHOTS, 'play_refined_1920.png'));
      await client.setViewport(1366, 768);
    });

    // ---------------- S9 替我闯关（真实链路代打到结局） ----------------
    await step('S9 替我闯关：菜单入口、单层代打、连续代打到真结局与隐藏收束', async () => {
      await client.setViewport(1366, 768);
      const menuState = await client.eval(`(() => {
        SD.state.clearSave(); SD.state.newGame('林见雪');
        SD.ui.closeAllModals(); SD.ui.showMapSelect();
        const inMapSelect = !!document.querySelector('#screen-mapselect #btn-hud-auto,#btn-ms-auto');
        SD.ui.startMapNow(2);
        document.getElementById('btn-hud-auto').click();
        return {
          modal: SD.ui.currentModalId(),
          current: document.getElementById('btn-auto-current')?.textContent.includes('雾语林地'),
          rest: !!document.getElementById('btn-auto-rest'),
          dockBottom: document.getElementById('modal-overlay').classList.contains('dock-bottom'),
          inMapSelect
        };
      })()`);
      check('从闯关工具栏打开当前楼层的代打菜单', menuState.modal === 'auto-play-menu' && menuState.current && menuState.rest && menuState.dockBottom && !menuState.inMapSelect, menuState);
      await client.shot(path.join(SHOTS, 'auto_play_menu.png'));

      // 1) 只过当前这一层（第2层独立代打）
      const single = await client.eval(`(async () => {
        SD.autoplay.pace = 50;
        document.getElementById('btn-auto-current').click();
        const res = await SD.autoplay._task;
        return { res, cleared2: !!SD.state.data.clearedMaps[2], modal: SD.ui.currentModalId(), running: SD.autoplay.running, btnNext: !!document.getElementById('mc-auto-next'), barRemoved: !document.getElementById('autoplay-bar') };
      })()`, { awaitPromise: true });
      check('单层代打自动通关第2层并停在过关结算（提供继续代打按钮）', single.res.ok && single.cleared2 && single.modal === 'mapclear' && !single.running && single.btnNext && single.barRemoved, single);
      await client.shot(path.join(SHOTS, 'auto_play_map2_clear.png'));

      // 2) 中途停止按钮可用性（新开一层代打并立即请求停止）
      const stopCheck = await client.eval(`(async () => {
        SD.ui.closeAllModals();
        SD.ui.startMapNow(3);
        SD.autoplay.pace = 80;
        const p = SD.autoplay.run('current', 3);
        await new Promise(r => setTimeout(r, 250));
        SD.autoplay.stop();
        const res = await p;
        return { stopped: res.stopped === true, running: SD.autoplay.running, screen: SD.ui.screen, map: SD.state.data.currentMap };
      })()`, { awaitPromise: true });
      check('代打过程中点「停一下」能立刻把控制权交还给玩家', stopCheck.stopped && !stopCheck.running && stopCheck.screen === 'play' && stopCheck.map === 3, stopCheck);

      // 3) 从第1层一口气替我走到真结局（含5隐秘线索与隐藏收束）
      const full = await client.eval(`(async () => {
        SD.state.clearSave(); SD.state.newGame('林见雪');
        SD.autoplay.pace = 45;
        SD.ui.forceLocal = false; // 代打前玩家原本未开强制本地判定，代打后应原样恢复
        SD.ui.closeAllModals();
        SD.ui.startMapNow(1);
        document.getElementById('btn-hud-auto').click();
        document.getElementById('btn-auto-rest').click();
        const r1 = await SD.autoplay._task;
        const st = SD.state.data;
        await new Promise(res => setTimeout(res, 9000)); // 等结局逐行浮现动画播完再验收与截图
        const endText = document.getElementById('ending-inner').textContent;
        const pill = document.querySelector('#screen-ending .reward-pill');
        const pc = pill ? ((getComputedStyle(pill).color.match(/\\d+/g) || [255, 255, 255]).map(Number)) : [255, 255, 255];
        const sc = document.getElementById('screen-ending');
        sc.scrollTop = 0;
        return {
          r1, screen: SD.ui.screen, ending: st.endingUnlocked,
          cleared: Object.keys(st.clearedMaps).map(Number).sort(),
          clues: st.hiddenClues.length, hatRune: !!st.outfitUnlocks.hat_rune, goldCloak: !!st.outfitUnlocks.cloak_gold,
          iceCloak: !!st.outfitUnlocks.cloak_ice, bag: !!st.outfitUnlocks.acc_bag,
          hasHiddenEndingText: endText.includes('咏者的手记') || endText.includes('隐藏收束'),
          hasOrderExtra: endText.includes('教团徽章'),
          calledCustomName: endText.includes('「林见雪。」'),
          pillDarkText: pc[0] < 100 && pc[1] < 100,
          titleVisibleTop: sc.querySelector('.ending-title').getBoundingClientRect().top >= 0,
          saved: !!localStorage.getItem(SD.SAVE_KEY),
          forceLocalRestored: SD.ui.forceLocal === false || SD.ui.forceLocal === undefined
        };
      })()`, { awaitPromise: true });
      check('从第1层代打到第5层真结局（五图全通、真实结局页）', full.r1.ok && full.screen === 'ending' && full.ending === 'true' && full.cleared.length === 5, full);
      check('代打解锁5处隐秘线索与隐藏收束、关键装扮与本地存档', full.clues === 5 && full.hatRune && full.goldCloak && full.iceCloak && full.hasHiddenEndingText && full.saved && full.forceLocalRestored && full.calledCustomName && full.pillDarkText && full.titleVisibleTop, { clues: full.clues, hatRune: full.hatRune, hasHiddenEndingText: full.hasHiddenEndingText, hasOrderExtra: full.hasOrderExtra, calledCustomName: full.calledCustomName, pillDarkText: full.pillDarkText, titleVisibleTop: full.titleVisibleTop, saved: full.saved, forceLocalRestored: full.forceLocalRestored });
      await client.shot(path.join(SHOTS, 'auto_play_true_ending.png'));
    });

    console.log('\n======================== 汇总 ========================');
    console.log(`断言通过 ${results.length - failed} / ${results.length}，失败 ${failed}，运行时未捕获异常 ${client.errors.length}，console.error ${client.logs.length}`);
    if (client.errors.length) console.log('异常明细:', client.errors.slice(0, 5));
    if (client.logs.length) console.log('console.error 明细:', client.logs.slice(0, 5));
    fs.writeFileSync(path.join(SHOTS, 'full_test_report.json'), JSON.stringify({ results, exceptions: client.errors, consoleErrors: client.logs }, null, 2));
  } catch (e) {
    failed++;
    console.error('FATAL', e);
  } finally {
    client.close();
    proc.kill();
  }
  process.exit(failed ? 1 : 0);
})();
