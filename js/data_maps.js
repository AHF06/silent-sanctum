/* 《寂静之所》 — 五张地图几何、点位、检查点与机关配置 */
(function () {
  const SD = (window.SD = window.SD || {});

  function makeBuilder(w, h, fill = '#') {
    const g = Array.from({ length: h }, () => Array(w).fill(fill));
    return {
      g, w, h,
      set(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; },
      get(x, y) { return (x >= 0 && y >= 0 && x < w && y < h) ? g[y][x] : '#'; },
      rect(x1, y1, x2, y2, c) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) this.set(x, y, c); },
      border(x1, y1, x2, y2, c) {
        for (let x = x1; x <= x2; x++) { this.set(x, y1, c); this.set(x, y2, c); }
        for (let y = y1; y <= y2; y++) { this.set(x1, y, c); this.set(x2, y, c); }
      },
      row(y, xs, c) { xs.forEach(x => this.set(x, y, c)); },
      build() { return g.map(r => r.join('')); },
    };
  }

  SD.MAPS = [];

  // ================= 地图一 誓门前庭 12×10 =================
  (function () {
    const b = makeBuilder(12, 10, '#');
    b.rect(1, 2, 10, 8, '.');      // 主大厅与窄道空间
    b.set(5, 0, '.');              // 木门后走廊
    b.set(5, 1, 'D');              // 北侧木门
    b.set(2, 5, 's');              // 西侧侧门（石板解开后开）
    [2, 3, 4, 6, 7, 8].forEach(y => b.set(2, y, '#')); // 西窄巷两侧封墙，只留侧门进出
    // 大厅地毯
    b.rect(4, 3, 7, 6, 'r');
    // 刻字石板地面（可踩）
    b.set(8, 1, '1'); // 309 封心
    b.set(9, 1, '2'); // 132 砌基（第1步）
    b.set(10, 1, '3'); // 217 立训（第2步）
    const grid = b.build();

    SD.MAPS.push({
      grid,
      id: 'map1', index: 1, name: '誓门前庭', w: 12, h: 10, theme: 1,
      toleranceRange: 'L1 至 L2', targetTime: '20～25 分钟', stars: 1,
      bgm: 'bgm_map1',
      desc: '圣所外的边境哨站，木质前厅，烛火暖光，地上铺草编地毯。',
      spawn: { x: 6, y: 8 }, goal: { x: 5, y: 0 },
      questStart: 'm1_clerk',
      initialItems: [{ id: 'elder_letter', n: 1 }],
      doors: [
        { x: 5, y: 1, flag: 'm1_door1_open', kind: 'wood', label: '北侧木门' },
        { x: 2, y: 5, flag: 'm1_side_open', kind: 'wood', label: '西侧侧门' },
      ],
      stoneTiles: [
        { x: 9, y: 1, year: 132, label: '132 · 砌基', ch: '2' },
        { x: 10, y: 1, year: 217, label: '217 · 立训', ch: '3' },
        { x: 8, y: 1, year: 309, label: '309 · 封心', ch: '1' },
      ],
      stoneOrder: [132, 217, 309],
      points: [
        { id: 'm1_clerk', x: 3, y: 4 },
        { id: 'm1_register', x: 3, y: 3, device: 'register', label: '登记簿', minimapDone: f => f.obj_reg_read },
        { id: 'm1_warden', x: 4, y: 1 },
        { id: 'm1_stones', x: 9, y: 2, device: 'stones', label: '门厅石板', minimapDone: f => f.m1_stones_done },
        { id: 'm1_traveler', x: 3, y: 7 },
        { id: 'm1_groom', x: 9, y: 7 },
        { id: 'm1_echo', x: 10, y: 4 },
        { id: 'm1_merchant', x: 1, y: 2, hidden: true },
      ],
      sceneObjects: [
        { id: 'candle_w', x: 3, y: 5, type: 'candle', label: '西烛台', group: 'candles', minimapDone: f => f.candle_w_lit || f.candles_lit },
        { id: 'candle_e', x: 10, y: 6, type: 'candle', label: '东烛台', group: 'candles', minimapDone: f => f.candle_e_lit || f.candles_lit },
      ],
      pickups: [
        { itemId: 'thimble', x: 3, y: 8, cond: 'candles', hintText: '长凳下面黑乎乎的，得先把大厅两盏烛台点亮才看得清。' },
        { itemId: 'oil_lamp', x: 10, y: 8, cond: null },
        { itemId: 'elder_letter2', x: 1, y: 4, previous: [1, 2], cond: 'm1_side_open', hintText: '书架上的信被暗格压着——先把门厅刻字石板机关解开、打开西侧侧门再取。' },
        { itemId: 'knife', x: 4, y: 7, previous: [5, 8], cond: null },
        { itemId: 'candle_half', x: 9, y: 6, previous: [10, 7], cond: null },
      ],
      checkpoints: [{ x: 6, y: 8 }, { x: 4, y: 5 }],
      fakeWalls: [],
      hiddenZones: [{ id: 'm1', rect: { x1: 1, y1: 1, x2: 1, y2: 8 } }],
      mainGoalText: '让誓门听见我的来意',
    });
  })();

  // ================= 地图二 雾语林地 16×12 =================
  (function () {
    const b = makeBuilder(16, 12, '#');
    // 南岸营地
    b.rect(1, 7, 14, 10, '.');
    // 溪流 y=6
    for (let x = 1; x <= 14; x++) b.set(x, 6, 'w');
    b.set(4, 6, 'k'); // 滑石（标记为苔藓石，用独立 slipTiles 配置）——改字符 s 表示可踩石
    b.set(4, 6, 'S'); b.set(5, 6, 'S'); b.set(6, 6, 'S');
    // 北岸西区，包含原左侧和上侧林带
    b.rect(1, 1, 8, 5, '.');
    b.row(5, [1, 2, 3], '#'); // 西南角沿溪的三格树冠，接到西侧林带
    // 东侧北路走廊（路标岔路，倒木 x=9,10 at y=3 由路标控制）
    b.set(9, 3, '.'); b.set(10, 3, '.');
    // 东路走廊（尖刺 x=9,y=5）
    b.set(9, 5, 'k'); b.set(10, 5, '.'); b.set(11, 5, '.');
    // 洞窟入口区（东北）
    b.rect(11, 1, 14, 4, '.');
    // 修桥后南岸直通过桥到北岸东侧：桥格 (12,6) 初始 'b'（断桥不可过），两岸连起来
    b.set(12, 6, 'b');
    b.rect(12, 4, 12, 5, '.');
    // 树洞小径连接北端（鹿灵旁）
    b.set(11, 1, '.'); b.set(11, 2, '.');

    // 东南灌木密室
    b.rect(13, 9, 14, 10, '.');
    // 密室与营地之间用灌木墙 B 隔开，只留开口 B0 (12,10)
    b.set(12, 9, 'B'); b.set(12, 10, 'u');
    b.set(13, 8, 'B'); b.set(14, 8, 'B');
    const grid = b.build();

    SD.MAPS.push({
      grid,
      id: 'map2', index: 2, name: '雾语林地', w: 16, h: 12, theme: 2,
      toleranceRange: 'L1 至 L2', targetTime: '30～35 分钟', stars: 2,
      bgm: 'bgm_map2',
      desc: '湿冷的林地，薄雾覆盖，篝火是唯一暖色光源。',
      spawn: { x: 1, y: 9 }, goal: { x: 14, y: 1 },
      questStart: 'm2_lampkeeper',
      doors: [],
      slipStones: [{ x: 4, y: 6, slippery: true }, { x: 5, y: 6, slippery: false }, { x: 6, y: 6, slippery: true }],
      logBlockers: [{ x: 9, y: 3 }, { x: 10, y: 3 }],
      spikeTiles: [{ x: 9, y: 5 }],
      bridgeTiles: [{ x: 12, y: 6 }],
      bushGate: { x: 12, y: 10, flag: 'kid_talked' },
      points: [
        { id: 'm2_lampkeeper', x: 2, y: 8 },
        { id: 'm2_elder', x: 7, y: 9 },
        { id: 'm2_stone', x: 8, y: 4 },
        { id: 'm2_signpost', x: 8, y: 2, device: 'signpost', label: '倒下的路标', minimapDone: f => f.signpost_done },
        { id: 'm2_stream', x: 4, y: 7, device: 'stream', label: '溪流浅滩', minimapDone: f => f.obj_stream_seen || f.m2_stream_done },
        { id: 'm2_kid', x: 3, y: 10 },
        { id: 'm2_deer', x: 11, y: 1 },
        { id: 'm2_echo', x: 6, y: 7 },
        { id: 'm2_spirit', x: 14, y: 9, hidden: true },
      ],
      sceneObjects: [
        { id: 'campfire', x: 5, y: 9, type: 'campfire', label: '篝火', walkable: false },
        { id: 'bridge_fix', x: 12, y: 7, type: 'bridge_fix', label: '断桥', walkable: true, minimapDone: f => f.bridge_fixed },
      ],
      pickups: [
        { itemId: 'broken_arrow', x: 2, y: 1, cond: null },
        { itemId: 'wood_knife', x: 5, y: 10, previous: [6, 10], cond: null },
        { itemId: 'torch', x: 14, y: 7, cond: 'groom_hint', hintText: '老树下似乎只有落叶。（若听过马夫关于火把的话，或许能注意到什么）' },
        { itemId: 'wood_log', x: 1, y: 7, cond: null },
        { itemId: 'wood_log', x: 8, y: 7, cond: null },
        { itemId: 'wood_log', x: 7, y: 10, cond: null },
        { itemId: 'wood_log', x: 4, y: 2, cond: null },
        { itemId: 'comb', x: 8, y: 8, previous: [4, 7], cond: null },
      ],
      checkpoints: [{ x: 1, y: 9 }, { x: 5, y: 8 }, { x: 10, y: 3 }],
      fakeWalls: [],
      hiddenZones: [{ id: 'm2', rect: { x1: 13, y1: 9, x2: 14, y2: 10 } }],
      mainGoalText: '寻找通往圣所深处的道路',
    });
  })();

  // ================= 地图三 缄默地窟 20×14 =================
  (function () {
    const b = makeBuilder(20, 14, '#');
    b.border(1, 1, 18, 12, '.');   // 第一环（外环）
    b.border(4, 3, 15, 10, '.');   // 第二环（中环）
    b.border(7, 5, 12, 9, '.');    // 第三环（内环）
    b.rect(8, 6, 11, 8, '.');      // 核心前厅内室
    // 单向门格字符：> E, v S, < W, ^ N
    b.set(5, 1, '>'); b.set(12, 1, '>');
    b.set(18, 5, 'v'); b.set(18, 8, 'v');
    b.set(5, 12, '<'); b.set(12, 12, '<');
    b.set(1, 7, '^');
    b.set(8, 3, '>'); b.set(12, 3, '>');
    b.set(15, 6, 'v');
    b.set(8, 10, '<');
    b.set(4, 7, '^');
    // 外环→中环西通道
    b.set(2, 5, '>'); b.set(3, 5, '.');
    // 中环→内环西通道 + 歧义石门
    b.set(5, 5, '.'); b.set(6, 5, 'a');
    b.set(5, 4, '.'); // 歧义石门点位壁龛（点位覆盖阻挡）
    // 内环→中环东向单向出口
    b.set(13, 8, '>'); b.set(14, 8, '.');
    // 闸口门（通核心前厅）
    b.set(9, 5, 'D');
    // 侧牢房间与侧牢门
    b.set(2, 10, '.'); b.set(2, 11, 'c'); b.set(3, 11, '.'); // 抄写员 (3,10) 与暗格 (3,11)
    b.set(3, 10, '.');
    // 囚徒牢房
    b.set(16, 5, 'e'); b.set(17, 5, '.'); b.set(16, 6, '.');
    b.set(17, 6, '.');
    // 入口骸骨壁龛
    b.set(2, 9, '.');
    // 落石总闸壁龛 (13,6) 保持墙体属性由点位覆盖
    // 东南假墙死路与幽魂密室
    b.set(17, 11, '.'); b.set(16, 11, '.'); b.set(15, 11, 'f'); b.set(14, 11, '.');
    b.set(13, 11, '.'); // 幽魂点位格（阻挡）
    // 深坑裂隙壁龛
    b.set(6, 11, 'v2'); b.set(6, 11, 'X'); b.set(13, 2, 'X'); b.set(16, 9, 'X');
    // 铭文柱2/柱3壁龛、东侧验放石碑壁龛
    b.set(3, 6, '.'); b.set(11, 4, '.'); b.set(16, 8, '.');
    const grid = b.build();

    SD.MAPS.push({
      grid,
      id: 'map3', index: 3, name: '缄默地窟', w: 20, h: 14, theme: 3,
      toleranceRange: 'L2 至 L3', targetTime: '40～50 分钟', stars: 3,
      bgm: 'bgm_map3',
      desc: '地下石砌地牢，潮湿石壁，符文灯泛蓝光，三层环形走廊绕同一中心。',
      spawn: { x: 1, y: 11 }, goal: { x: 9, y: 7 },
      questStart: 'm3_skeleton',
      doors: [
        { x: 6, y: 5, flag: 'm3_door1_open', kind: 'stone', label: '歧义石门' },
        { x: 9, y: 5, flag: 'm3_gate_open', kind: 'stone', label: '第三环闸口' },
        { x: 2, y: 11, keyItem: 'jailer_key', kind: 'stone', label: '侧牢铁门', autoKey: true },
        { x: 16, y: 5, keyItem: 'jailer_key', kind: 'stone', label: '牢房门', autoKey: true },
      ],
      onewayChars: { '>': 'E', 'v': 'S', '<': 'W', '^': 'N' },
      fakeWalls: [{ x: 15, y: 11 }],
      boulders: { y: 10, xMin: 5, xMax: 14, periodMs: 3000 },
      points: [
        { id: 'm3_skeleton', x: 2, y: 9 },
        { id: 'm3_insc', x: 2, y: 2, device: 'insc', label: '铭文三柱·第一柱', pillarIndex: 1 },
        { id: 'm3_ambig', x: 5, y: 4 },
        { id: 'm3_scribe', x: 3, y: 10 },
        { id: 'm3_cache', x: 2, y: 10, device: 'cache', label: '侧牢暗格', minimapDone: f => f.m3_cache_open },
        { id: 'm3_prisoner', x: 17, y: 5 },
        { id: 'm3_tablet', x: 16, y: 8 },
        { id: 'm3_guard', x: 10, y: 5 },
        { id: 'm3_well', x: 3, y: 8 },
        { id: 'm3_wraith', x: 13, y: 11, hidden: true },
      ],
      sceneObjects: [
        { id: 'pillar2', x: 3, y: 6, type: 'pillar_extra', label: '铭文三柱·第二柱', pillarIndex: 2, deviceKey: 'insc' },
        { id: 'pillar3', x: 11, y: 4, type: 'pillar_extra', label: '铭文三柱·第三柱', pillarIndex: 3, deviceKey: 'insc' },
        { id: 'lever_boulder', x: 13, y: 6, type: 'lever', label: '落石总闸', walkable: false, minimapDone: f => f.boulder_paused_once },
      ],
      pickups: [
        { itemId: 'nameplate', x: 1, y: 9, previous: [1, 10], cond: null },
        { itemId: 'wedding_ring', x: 12, y: 9, cond: 'light', hintText: '墙角太暗了，似乎有金属反光。带点照明（火把或提灯）再来才看得清。' },
      ],
      checkpoints: [{ x: 1, y: 11 }, { x: 6, y: 1 }, { x: 7, y: 7 }],
      hiddenZones: [{ id: 'm3', rect: { x1: 13, y1: 11, x2: 14, y2: 11 } }],
      mainGoalText: '寻回石上被改写的誓言',
    });
  })();

  // ================= 地图四 霜语冰窖 20×16 =================
  (function () {
    const b = makeBuilder(20, 16, '#');
    b.rect(1, 2, 18, 14, '.'); // 洞窟主体（周边 y=1 另作北部结构）
    // 中部冰面
    b.rect(3, 6, 16, 11, 'i');
    // 冰面裂隙
    [[5, 8], [8, 10], [12, 7], [14, 9]].forEach(([x, y]) => b.set(x, y, 'X'));
    // 核心入口平台（北侧断桥尽头独立高台）
    b.rect(9, 1, 11, 1, '.');
    // 断桥桥格
    b.set(10, 3, 'b'); b.set(10, 2, 'b');
    // 断桥两侧隔墙（确保必须过桥）
    b.set(8, 1, '#'); b.set(8, 2, '#'); b.set(8, 3, '#');
    b.set(12, 1, '#'); b.set(12, 2, '#'); b.set(12, 3, '#');
    // 北部其它地面为雪
    b.rect(1, 2, 7, 3, '.');
    b.rect(13, 2, 18, 5, '.');
    // 风向标窄路（y=2 横向走廊 x=5..15 部分区域被门挡）
    // 铭文台周边雪地圈
    b.set(10, 9, '.'); // 铭文台点位
    [[9, 8], [10, 8], [11, 8], [9, 9], [11, 9], [9, 10], [10, 10], [11, 10]].forEach(([x, y]) => b.set(x, y, '.'));
    // 冰中的倒影周边落脚点
    [[14, 12], [13, 12], [15, 12], [14, 13], [13, 11], [15, 11]].forEach(([x, y]) => b.set(x, y, '.'));
    // 冰中的倒影开启的近路桥（东侧直连北部雪岸）
    b.set(17, 6, '.'); b.set(17, 5, '.'); // 近路门设在 (16,6)? 用 flag 门
    b.set(16, 5, 'q'); // 倒影近路门（m4_shortcut_open）
    // 晶灵东北缝隙密室
    b.rect(16, 1, 17, 2, '.'); // 晶灵密室地板（晶灵放 (17,1)）
    b.set(15, 1, '#');
    b.set(16, 3, '#'); // 冰晶柱夹缝视觉
    // 巡冰人与朝圣者周边
    b.set(3, 11, '.'); // 巡冰人
    const grid = b.build();

    SD.MAPS.push({
      grid,
      id: 'map4', index: 4, name: '霜语冰窖', w: 20, h: 16, theme: 4,
      toleranceRange: 'L3', targetTime: '35～45 分钟', stars: 4,
      bgm: 'bgm_map4',
      desc: '巨大的冰晶洞窟，冰柱从顶垂下，湖面结冰，光线在冰里折成淡蓝色。',
      spawn: { x: 10, y: 14 }, goal: { x: 10, y: 1 },
      questStart: 'm4_gatekeeper',
      doors: [
        { x: 16, y: 5, flag: 'm4_shortcut_open', kind: 'ice', label: '冰面近路' },
        { x: 6, y: 2, flag: 'm4_vane_done', kind: 'ice', label: '冰柱后的窄路' },
      ],
      windDoorPos: { x: 6, y: 2 },
      bridgeTiles: [{ x: 10, y: 3 }, { x: 10, y: 2 }], bridgeFlag: 'm4_ice_bridge_frozen',
      iceFallTiles: [[5, 8], [8, 10], [12, 7], [14, 9]],
      points: [
        { id: 'm4_gatekeeper', x: 8, y: 14 },
        { id: 'm4_iceranger', x: 3, y: 11 },
        { id: 'm4_pilgrim', x: 2, y: 4 },
        { id: 'm4_insc', x: 10, y: 9 },
        { id: 'm4_reflection', x: 14, y: 12 },
        { id: 'm4_vane', x: 5, y: 4, device: 'vane', label: '歪掉的风向标', minimapDone: f => f.m4_vane_done },
        { id: 'm4_mech', x: 9, y: 4 },
        { id: 'm4_pillar_echo', x: 13, y: 4, device: 'pillar_echo', label: '冰柱回声', minimapDone: f => f.m4_pillar_cracked },
        { id: 'm4_crystals', x: 17, y: 1, hidden: true, silentWhenLocked: true },
      ],
      sceneObjects: [
        { id: 'shell1', x: 2, y: 12, type: 'ice_shell', label: '冰壳（一）', index: 1, walkable: false, minimapDone: f => f.shell_1_open },
        { id: 'shell2', x: 15, y: 10, type: 'ice_shell', label: '冰壳（二）', index: 2, walkable: false, minimapDone: f => f.shell_2_open },
        { id: 'shell3', x: 6, y: 13, type: 'ice_shell', label: '冰壳（三）', index: 3, walkable: false, minimapDone: f => f.shell_3_open },
      ],
      pickups: [
        { itemId: 'unsent_letter', x: 1, y: 4, cond: 'pilgrim_given' },
        { itemId: 'pilgrim_button', x: 3, y: 4, cond: 'pilgrim_given' },
        { itemId: 'frozen_prayer', x: 15, y: 11, cond: 'reflection_done' },
      ],
      checkpoints: [{ x: 10, y: 14 }, { x: 10, y: 8 }, { x: 10, y: 5 }],
      fakeWalls: [],
      hiddenZones: [{ id: 'm4', rect: { x1: 16, y1: 1, x2: 17, y2: 2 } }],
      mainGoalText: '穿过封冻的圣所',
    });
  })();

  // ================= 地图五 寂声祭坛 22×16 =================
  (function () {
    const b = makeBuilder(22, 16, '#');
    b.rect(1, 2, 20, 14, '.');
    // 石柱分列东西翼（隔行石柱，留足横向通道）
    [3, 5, 7, 9, 11].forEach(y => { b.set(6, y, '#'); b.set(15, y, '#'); });
    // 三条悬浮石板路（y=8 平台，x=9/11/13 三路，x=10 与 12 浮空裂隙）
    b.rect(8, 8, 14, 8, '.');
    for (let y = 3; y <= 7; y++) { b.set(10, y, 'X'); b.set(12, y, 'X'); }
    // 左路死路
    b.rect(9, 3, 9, 7, '.');
    // 右路死路
    b.rect(13, 3, 13, 7, '.');
    // 中路（通往祭坛）
    b.set(11, 7, '.'); b.set(11, 6, 'g'); // g = 核心/台阶通路格（初始未显形，条件满足变实心）
    b.set(11, 5, '.'); b.set(11, 4, '.'); // 祭坛幻影站 (11,4)，玩家站 (11,5)
    b.set(11, 3, '.'); // 祭坛顶
    // 三段升降台阶台（日/月/星）
    b.set(8, 12, 'S1'); b.set(8, 12, 'T'); // 日纹台用对象标识
    b.set(11, 12, 'T'); b.set(14, 12, 'T');
    // 低语石柱 (6,4) 点位覆盖（原 x=6 墙）
    b.set(6, 4, '.');
    // 东北守护者密室（石柱后绕行窄路）
    b.rect(17, 1, 20, 2, '.');
    b.set(17, 2, '.'); b.set(18, 1, '.');
    b.set(18, 3, '#'); b.set(17, 3, '.'); // 绕行窄口在 x=17
    b.set(20, 3, '#');
    // 假通路残碑旁地
    b.set(7, 8, '.');
    const grid = b.build();

    SD.MAPS.push({
      grid,
      id: 'map5', index: 5, name: '寂声祭坛', w: 22, h: 16, theme: 5,
      toleranceRange: 'L3 加顺序依赖', targetTime: '45～55 分钟', stars: 5,
      bgm: 'bgm_map5',
      desc: '黑色抛光岩板大厅，金色符文沿地面流动，祭坛悬在中央。',
      spawn: { x: 11, y: 14 }, goal: { x: 11, y: 3 },
      questStart: 'm5_west',
      doors: [],
      stairsTiles: [{ x: 8, y: 12, sigil: 'sun', label: '日纹台' }, { x: 11, y: 12, sigil: 'moon', label: '月纹台' }, { x: 14, y: 12, sigil: 'star', label: '星纹台' }],
      midPathGate: { x: 11, y: 6 },
      deadEnds: [{ x: 9, y: 3, id: 'left_dead' }, { x: 13, y: 3, id: 'right_dead' }],
      pointMirrors: [{ x: 2, y: 2 }, { x: 19, y: 2 }, { x: 2, y: 12 }, { x: 19, y: 12 }],
      points: [
        { id: 'm5_scribe', x: 6, y: 13 },
        { id: 'm5_east', x: 18, y: 6 },
        { id: 'm5_west', x: 3, y: 6 },
        { id: 'm5_stairs', x: 8, y: 12, device: 'stairs', label: '三段升降台阶', walkable: true, minimapDone: f => f.m5_stairs_done },
        { id: 'm5_whisper', x: 6, y: 4 },
        { id: 'm5_armored', x: 9, y: 2 },
        { id: 'm5_oldwoman', x: 1, y: 10, minimapDone: f => f.oldwoman_spoke || f['deliv:d_unsent'] },
        { id: 'm5_core', x: 11, y: 10 },
        { id: 'm5_phantom', x: 11, y: 4 },
        { id: 'm5_stele', x: 7, y: 8, device: 'stele', label: '假通路残碑', minimapDone: f => f.stele_aligned },
        { id: 'm5_keeper', x: 17, y: 1, hidden: true, silentWhenLocked: true },
      ],
      sceneObjects: [
        { id: 'mir_nw', x: 2, y: 2, type: 'pillar_mirror', label: '西北光路石柱', index: 0, walkable: false },
        { id: 'mir_ne', x: 19, y: 2, type: 'pillar_mirror', label: '东北光路石柱', index: 1, walkable: false },
        { id: 'mir_sw', x: 2, y: 12, type: 'pillar_mirror', label: '西南光路石柱', index: 2, walkable: false },
        { id: 'mir_se', x: 19, y: 12, type: 'pillar_mirror', label: '东南光路石柱', index: 3, walkable: false },
      ],
      pickups: [
        { itemId: 'order_roster', x: 9, y: 3, cond: 'stele_aligned' },
      ],
      checkpoints: [{ x: 11, y: 14 }, { x: 11, y: 9 }, { x: 11, y: 11 }],
      fakeWalls: [],
      hiddenZones: [{ id: 'm5', rect: { x1: 17, y1: 1, x2: 20, y2: 2 } }],
      mainGoalText: '在祭坛前许下最后的誓言',
    });
  })();

  // 地图独立进入时的跨图补给（保障验收“五图可独立进入并通关”）
  SD.ENTRY_KIT = {
    map1: [],
    map2: [],
    map3: [{ id: 'torch', n: 1 }, { id: 'visit_tag', n: 1 }, { id: 'elder_letter', n: 1 }],
    map4: [{ id: 'ancient_slab', n: 1 }, { id: 'torch', n: 1 }],
    map5: [{ id: 'ice_shard', n: 1 }],
  };
})();
