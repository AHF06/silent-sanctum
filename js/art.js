/* 《寂静之所》 — 锈湖式手绘插画美术（墨线描边 / 低饱和做旧色 / 纸张颗粒 / 苍白直视镜头的面孔）
   逻辑尺寸：48px 瓦片、32×48 主角（4方向×4帧）、48×56 NPC、48×52 场景物件、32×32 图标。使用不同倍数的离屏画布。 */
(function () {
  const SD = (window.SD = window.SD || {});
  const T = 48;
  const INK = '#211810';
  const SKIN = '#DFC1A3', SKIN_PALE = '#E6D2BC', SKIN_SHADE = '#C5A083';
  const BONE = '#DCD4C0';
  const GOLD = '#B28E42', GOLD_HI = '#D8BC6E', RUST = '#8B3A2B';

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return { c, ctx };
  }
  function px(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }
  function hash(x, y, s = 0) {
    let n = (Math.round(x * 10) * 374761393 + Math.round(y * 10) * 668265263 + s * 1442695041) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) % 1000;
  }
  function styleInk(ctx, lw) {
    ctx.strokeStyle = INK; ctx.lineWidth = lw == null ? 1.7 : lw;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  }
  function poly(ctx, pts, fill, lw) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) { styleInk(ctx, lw); ctx.stroke(); }
  }
  function oval(ctx, cx, cy, rx, ry, fill, lw) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.2, rx), Math.max(0.2, ry), 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) { styleInk(ctx, lw); ctx.stroke(); }
  }
  function rbox(ctx, x, y, w, h, r, fill, lw) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw !== 0) { styleInk(ctx, lw); ctx.stroke(); }
  }
  function box(ctx, x, y, w, h, fill, lw) { return rbox(ctx, x, y, w, h, 0, fill, lw); }
  function line(ctx, pts, col, w) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.strokeStyle = col || INK; ctx.lineWidth = w || 1.2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.stroke();
  }
  function curve(ctx, p0, p1, p2, col, w) {
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
    ctx.strokeStyle = col || INK; ctx.lineWidth = w || 1.2; ctx.stroke();
  }
  // 纸张/石面颗粒（1px 细点，不呈方块感）
  function speckle(ctx, x0, y0, w, h, seed, n, col) {
    ctx.fillStyle = col || 'rgba(30,20,12,0.10)';
    for (let i = 0; i < n; i++) {
      const x = x0 + (hash(i, seed, 3) / 1000) * (w - 1);
      const y = y0 + (hash(i, seed, 7) / 1000) * (h - 1);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  function shadow(ctx, cx, cy, rx, ry) {
    ctx.fillStyle = 'rgba(24,17,11,0.28)';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 五套做旧主题色表（锈湖房间：褪色的赭石、灰绿、灰青、暗褐金）
  const PAL = {
    1: { floor: '#A38258', floorAlt: '#947348', wall: '#5B4230', wallTop: '#7A5E3F', mortar: '#2A1D13', accent: '#B08D42', glow: '#D69246', text: '#2B2117' },
    2: { floor: '#6F7A53', floorAlt: '#647049', wall: '#384E3C', wallTop: '#4E6751', mortar: '#1E2C22', accent: '#A4B08A', glow: '#C7A85B', text: '#1D281E' },
    3: { floor: '#5E605C', floorAlt: '#555752', wall: '#3B3C3A', wallTop: '#50524E', mortar: '#1D1D1B', accent: '#7D959C', glow: '#C68B4A', text: '#171715' },
    4: { floor: '#93AEB5', floorAlt: '#88A3AB', wall: '#3D5861', wallTop: '#54727C', mortar: '#22343B', accent: '#CFE0E0', glow: '#DDECEE', text: '#1C2C33' },
    5: { floor: '#38313E', floorAlt: '#322C38', wall: '#2D2733', wallTop: '#463E4F', mortar: '#17131B', accent: '#B39348', glow: '#C99E4B', text: '#17131B' },
  };

  // ---------- 瓦片（手绘壁纸 + 木护墙板 / 地板木纹 / 水波墨线） ----------
  const tileCache = {};
  function makeTile(theme, type, variant = 0) {
    const { c, ctx } = canvas(T * 2, T * 2);
    ctx.scale(2,2);
    const p = PAL[theme] || PAL[1];
    if (type === 'floor') {
      if (theme === 1) {
        // 旧木地板：三排长条木板，错缝拼接（不对齐成砖格）+ 顺纹木理与钉眼
        const rows = [[0, 16, '#8E6B45'], [16, 32, '#957247'], [32, 48, '#896640']];
        for (const [y0, y1, col] of rows) {
          px(ctx, 0, y0, T, y1 - y0, col);
          // 连续横向木纹长丝（跨瓦片连续贯通，不出现竖向砖缝）
          curve(ctx, [0, y0 + 5], [22, y0 + 2 + hash(y0,variant)%6], [48, y0 + 5], 'rgba(70,46,26,0.34)', 0.9);
          curve(ctx, [0, y0 + 11], [20, y0 + 10 + hash(y0,variant,7)%4], [48, y0 + 11], 'rgba(70,46,26,0.28)', 0.8);
          line(ctx, [[0, y1], [48, y1]], '#4A311D', 1.3);
        }
        speckle(ctx, 0, 0, T, T, 11 + theme, 12, 'rgba(48,32,18,0.10)');
      } else {
        px(ctx, 0, 0, T, T, p.floor);
        if (theme === 2) {
          // 林地泥土与苔藓：柔和色斑（无网格缝）+ 手绘草丛与落叶
          oval(ctx, 11+variant, 11+variant, 11, 7, 'rgba(86,98,62,0.45)', 0);
          oval(ctx, 36-variant, 36, 12, 8, 'rgba(122,132,86,0.32)', 0);
          for (let i=0; i<2+variant%3; i++) {
            const gx=5+hash(variant,i,2)%37, gy=7+hash(i,variant,4)%35;
            curve(ctx, [gx, gy + 4], [gx - 3, gy], [gx - 4, gy - 3], '#3B5732', 1.2);
            curve(ctx, [gx, gy + 4], [gx + 1, gy - 2], [gx + 3, gy - 4], '#4C6B3F', 1.2);
            curve(ctx, [gx, gy + 4], [gx + 4, gy], [gx + 6, gy - 1], '#3B5732', 1.2);
          }
          oval(ctx, 6+hash(3,variant)%36, 6+hash(4,variant)%36, 2, 1.2, '#997549', .75); // 枯叶
          oval(ctx, 6, 31, 1.2, 0.9, '#4A4E3A', 0); oval(ctx, 43, 43, 1.3, 1, '#4A4E3A', 0);
          speckle(ctx, 0, 0, T, T, 19, 22, 'rgba(34,44,24,0.16)');
        } else {
        // 石板地面：不规则石板缝与做旧色差
        box(ctx, 1, 1, 22, 22, shadeColor(p.floor, 5), 0);
        box(ctx, 24, 1, 23, 22, shadeColor(p.floor, -4), 0);
        box(ctx, 1, 25, 14, 22, shadeColor(p.floor, -3), 0);
        box(ctx, 16, 25, 31, 22, shadeColor(p.floor, 3), 0);
        line(ctx, [[0, 24], [48, 23.5]], 'rgba(28,24,20,0.38)', 1.1);
        line(ctx, [[23, 0], [23, 24]], 'rgba(28,24,20,0.34)', 1.1);
        line(ctx, [[15.5, 24], [15.5, 48]], 'rgba(28,24,20,0.32)', 1.1);
        if (theme === 3) {
          if(variant%3===0) line(ctx, [[6, 8], [12, 13], [11, 18]], 'rgba(20,20,18,0.5)', 1);
          speckle(ctx, 0, 0, T, T, 31, 22, 'rgba(20,20,18,0.16)');
        } else if (theme === 4) {
          if(variant%3===0) line(ctx, [[5, 10], [18, 7], [26, 9]], 'rgba(235,246,248,0.65)', 1.2);
          if(variant%2) line(ctx, [[28, 36], [39, 32]], 'rgba(60,88,98,0.4)', 1);
        } else if (theme === 5) {
          // 圣殿暗石上的褪色金线几何纹（极淡）
          line(ctx, [[24, 4], [44, 24], [24, 44], [4, 24], [24, 4]], 'rgba(178,142,66,0.13)', 1);
          oval(ctx, 24, 24, 2.2, 2.2, 'rgba(178,142,66,0.16)', 0);
        }
        speckle(ctx, 0, 0, T, T, 17 + theme, 16, 'rgba(25,20,15,0.11)');
        }
      }
      return c;
    }
    if (type === 'carpet') {
      px(ctx, 0, 0, T, T, '#7A2D23');
      // 褪色的织毯暗纹与中心菱花
      box(ctx, 3, 3, 42, 42, 'rgba(0,0,0,0)', 0);
      poly(ctx, [[24, 11], [35, 24], [24, 37], [13, 24]], '#8C3A2E', 1);
      poly(ctx, [[24, 17], [30, 24], [24, 31], [18, 24]], '#A87445', 0.9);
      line(ctx, [[0, 5], [48, 5]], 'rgba(40,16,12,0.3)', 1);
      speckle(ctx, 0, 0, T, T, 71, 26, 'rgba(30,10,8,0.15)');
      return c;
    }
    if (type === 'wall') {
      // 按五张地图各自的气质画「墙」，统一墨线 + 低饱和做旧
      if (theme === 2) {
        // 林地树篱与密林外墙：深绿墨叶团 + 树干 + 细枝，不像木箱
        px(ctx, 0, 0, T, T, '#243B2B');
        box(ctx, 21, 12, 6, 36, '#4B3624', 1.5);
        line(ctx, [[23, 16], [23, 46]], '#2E1F14', 1);
        for (const [cx, cy, r] of [[10, 14, 11], [26, 10, 12], [41, 15, 11], [8, 32, 10], [38, 33, 10], [24, 34, 9]]) {
          oval(ctx, cx, cy, r, r * 0.78, '#36543D', 1.5);
        }
        for (const [cx, cy, r] of [[13, 12, 5], [29, 8, 5], [39, 13, 4], [11, 29, 4], [34, 31, 4]]) {
          oval(ctx, cx, cy, r, r * 0.8, '#4A6B4E', 0);
        }
        line(ctx, [[21, 26], [14, 22]], INK, 1.5);
        speckle(ctx, 0, 0, T, T, 61, 18, 'rgba(10,22,14,0.22)');
        return c;
      }
      if (theme === 3) {
        // 地下囚室灰石砖墙：大砖块 + 厚墨灰缝 + 冷硬高光
        px(ctx, 0, 0, T, T, '#4B4E4C');
        const rowsB = [[0, 15, 0], [16, 31, 24], [32, 48, 12]];
        for (const [y0, y1, off] of rowsB) {
          for (let bx = -48 + off; bx < 48; bx += 24) {
            if (bx + 23 < 0 || bx >= 48) continue;
            box(ctx, bx + 1.5, y0 + 1.5, 21, y1 - y0 - 2.5, shadeColor('#585B57', (Math.round(bx + y0) % 5) * 2), 1.3);
          }
        }
        if(variant%2) line(ctx, [[14, 18], [17, 23], [15, 28]], 'rgba(20,20,18,0.6)', 1);
        speckle(ctx, 0, 0, T, T, 73, 20, 'rgba(15,15,14,0.2)');
        return c;
      }
      if (theme === 5) {
        // 圣殿黑石方壁与暗金竖缝
        px(ctx, 0, 0, T, T, '#332C3B');
        box(ctx, 3, 4, 42, 40, '#3E3648', 1.8);
        box(ctx, 8, 10, 32, 28, '#332C3B', 1.2);
        line(ctx, [[24, 12], [24, 36]], 'rgba(178,147,72,0.65)', 1.8);
        poly(ctx, [[24, 20], [27, 24], [24, 28], [21, 24]], GOLD, 1);
        line(ctx, [[0, 2], [48, 2]], '#1A1520', 3);
        speckle(ctx, 0, 0, T, T, 91, 14, 'rgba(12,8,16,0.25)');
        return c;
      }
      // 图1 门厅 / 图4 冰廊：锈湖式锦缎壁纸 + 木质/石质护墙板（单块大框，不叠小抽屉）
      const isIce = theme === 4;
      const wp = isIce ? '#6A8A94' : '#846844';
      px(ctx, 0, 0, T, T, wp);
      // 竖向细条纹壁纸 + 菱形锦花
      for (let sx = 4; sx < 48; sx += 8) line(ctx, [[sx, 6], [sx, 24]], 'rgba(35,24,12,0.14)', 1);
      for (const rx of [12, 36]) {
        poly(ctx, [[rx, 12], [rx + 3.5, 16], [rx, 20], [rx - 3.5, 16]], 'rgba(45,28,14,0.26)', 0.9);
        oval(ctx, rx, 16, 1.1, 1.1, 'rgba(230,205,150,0.28)', 0);
      }
      // 顶部檐口压暗
      px(ctx, 0, 0, T, 6, isIce ? '#3B565F' : '#513A25');
      line(ctx, [[0, 6], [48, 6]], INK, 1.8);
      // 护墙板腰线（厚墨线夹铜/木压条）
      box(ctx, 0, 24, 48, 4, isIce ? '#4B6872' : '#6B4D2F', 1.5);
      // 护墙板主体：一整块深木色 + 两侧细竖缝 + 踢脚线，干净连续
      const wc = isIce ? '#3B535C' : '#533924';
      px(ctx, 0, 28, 48, 20, wc);
      line(ctx, [[0, 30], [48, 30]], shadeColor(wc, 24), 1);
      line(ctx, [[0, 44], [48, 44]], shadeColor(wc, -18), 1);
      line(ctx, [[0.8, 28], [0.8, 48]], INK, 1.6);
      if (isIce) {
        poly(ctx, [[6, 28], [13, 28], [9.5, 35+variant%7]], '#C4DEE4', 1.2);
        poly(ctx, [[33, 28], [41, 28], [36.5, 44-variant%6]], '#D5ECF0', 1.2);
      }
      line(ctx, [[0, 47], [48, 47]], INK, 2);
      speckle(ctx, 0, 0, T, T, 51 + theme, 10, 'rgba(20,14,8,0.12)');
      return c;
    }
    if (type === 'fakewall') return makeTile(theme, 'wall');
    if (type === 'fakewall_crack') {
      const base = makeTile(theme, 'wall');
      ctx.drawImage(base, 0, 0, T, T);
      poly(ctx, [[21, 5], [27, 15], [22, 23], [29, 34], [25, 46], [19, 35], [23, 24], [18, 14]], '#14100C', 1.4);
      line(ctx, [[20, 10], [14, 15]], INK, 1.4);
      return c;
    }
    if (type === 'water') {
      px(ctx, 0, 0, T, T, theme === 2 ? '#3C5E63' : '#466E75');
      // 手绘双波线 + 暗流
      for (const wy of [11, 26, 41]) {
        ctx.beginPath();
        for (let x = 2; x <= 46; x += 2) {
          const yy = wy + Math.sin((x + wy) * 0.35) * 1.8;
          if (x === 2) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = '#20383D'; ctx.lineWidth = 1.5; ctx.stroke();
        line(ctx, [[8, wy - 3], [16, wy - 3]], 'rgba(200,225,228,0.55)', 1.1);
      }
      line(ctx, [[0, 1], [48, 1]], INK, 2);
      return c;
    }
    if (type === 'ice') {
      px(ctx, 0, 0, T, T, '#90b4be');
      ctx.translate(24,24);ctx.scale(variant%2?1:-1,1);ctx.translate(-24,-24);
      if(variant%3)
      poly(ctx, [[6, 14], [21, 6], [39, 10], [24, 19]], 'rgba(232,244,246,0.42)', 0);
      if(variant%4!==1) line(ctx, [[7, 38], [19, 29], [27, 33]], 'rgba(62,94,104,0.55)', 1.1);
      if(variant%4!==1) line(ctx, [[19, 29], [22, 21]], 'rgba(62,94,104,0.45)', 1);
      line(ctx, [[30, 40], [42, 36]], 'rgba(232,244,246,0.35)', 1.2);
      speckle(ctx, 0, 0, T, T, 83, 10, 'rgba(255,255,255,0.22)');
      return c;
    }
    if (type === 'void') {
      // 墙外幽暗外廊：深褐暗锦缎壁纸，像隔壁熄了灯的房间
      px(ctx, 0, 0, T, T, '#1F1812');
      for (let sx = 6; sx < 48; sx += 12) line(ctx, [[sx, 0], [sx, 48]], 'rgba(90,68,42,0.10)', 2);
      for (const rx of [12, 36]) poly(ctx, [[rx, 18], [rx + 3, 24], [rx, 30], [rx - 3, 24]], 'rgba(110,84,48,0.08)', 0);
      speckle(ctx, 0, 0, T, T, 97 + theme, 10, 'rgba(0,0,0,0.2)');
      return c;
    }
    return makeTile(theme, 'floor');
  }

  function getTile(theme, type, variant=0) {
    const k = [theme,type,variant].join(':');
    if (!tileCache[k]) {
      const tile = makeTile(theme,type,variant);
      ageTile(tile.getContext('2d'),theme,type,variant);
      tileCache[k] = tile;
    }
    return tileCache[k];
  }

  // 用小面积的冷暖变化、磨损和排线保留平涂色块。
  function ageTile(ctx, theme, type, v) {
    const h = (k,n) => hash(v,k,theme)%n;
    if (type==='floor' && theme===1) {
      for(let row=0;row<3;row++) {
        const y=row*16, knot=8+h(row,32);
        px(ctx,0,y+1,48,1,'#f5cd8944');
        if (h(row+9,4)===0) {
          line(ctx,[[knot,y],[knot,y+16]],'#4b341dc9',.9);
          for(const dx of [-3,3]) oval(ctx,knot+dx,y+7,1,1,'#3b281a',0);
        } else if (h(row+7,3)===1) {
          oval(ctx,knot,y+8,4,1.6,'#734c294d',0);
          curve(ctx,[knot-7,y+8],[knot,y+4],[knot+8,y+8],'#5131168c',.75);
          oval(ctx,knot,y+8,1.7,.8,'#462c18',0);
        }
      }
    }
    if (type==='carpet') {
      for (let y=1;y<48;y+=3) px(ctx,0,y,48,.45,'#f2b26f2d');
      for (const x of [6,42]) poly(ctx,[[x-2,24],[x,21],[x+2,24],[x,27]],'#d3a05288',0);
      for(const y of [8,40]) oval(ctx,24,y,1.3,1.3,'#e0be7e99',0);
    }
    if(type==='wall') {
      if(theme===1) {
        line(ctx,[[3,42],[3,32],[45,32]],'#b991595e',.9);
        for (const x of [12,36]) line(ctx,[[x,9],[x,11]],'#e8c08699',.8);
      } else if(theme===2) {
        for(let j=0;j<15;j++){
          const x=3+h(j,41), y=3+h(32+j,38), s=h(91+j,2)?1:-1;
          curve(ctx,[x,y+2],[x+s,y-1],[x+4*s,y-1],j%2?'#93a55a88':'#172b20aa',1.35);
        }
      } else if(theme===3) {
        for(let j=0;j<3;j++) {
          const x=4+h(j,23),y=j*16+4;
          line(ctx,[[x,y],[x+6,y],[x+9,y+2]],'#e9dfbd44',.8);
          for(let k=0;k<3;k++) line(ctx,[[x+14+k*2,y+5],[x+12+k*2,y+8]],'#23262266',.7);
        }
      } else if(theme===4) {
        for(let j=0;j<5;j++){
          const x=1+h(j,44);
          poly(ctx,[[x,27],[x+3,27],[x+1,29+h(j+5,8)]],'#c5e6e889',0);
        }
      } else {
        for(const x of [6,42]) for(const y of [7,41]) oval(ctx,x,y,1,1,'#b69b60',0);
        line(ctx,[[10,24],[17,24],[24,16],[31,24],[38,24]],'#ba9e565a',.95);
        line(ctx,[[17,24],[24,32],[31,24]],'#ba9e565a',.95);
      }
    }
    if(type==='ice'||(theme===4 && type==='floor')) {
      const x=h(7,15);
      poly(ctx,[[x,34],[x+23,13],[x+30,12],[x+4,34]],'#f3ffff28',0);
      for(let i=0;i<5;i++) oval(ctx,3+h(i,42),3+h(i+22,41),.65,.65,'#efffffbb',0);
    }
    px(ctx,0,0,48,48,v%3===1?'#ffefbd08':v%3===2?'#140e180b':'#0000');
    speckle(ctx,0,0,48,48,v+71,50,'#fff2c717');
  }

  // 地图保留 48 单位的网格。纹理的变化由格子位置决定，移动、读档时不会闪动。
  function drawGround(map, flags) {
    const { w, h, theme } = map;
    const { c, ctx } = canvas(w*T*2, h*T*2);
    ctx.scale(2,2);
    if (SD.mapScenery?.paint(ctx, map, flags)) {
      if (map.id === 'map2' && !SD.mapScenery.hasPaintedScene(map.id)) SD.mapCast?.forestClearing(ctx);
      return c;
    }
    const cell = (x,y) => {
      const ch = map.grid[y]?.[x];
      return ch === 'f' && flags.fakeWallOpen ? '.' : ch;
    };
    const wall = ch => ['#','B','f'].includes(ch);
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const ch = cell(x,y);
      let type = ({r:'carpet',i:'ice',w:'water',S:'water'})[ch] || 'floor';
      if (wall(ch)) type = ch==='f' && flags.fakeWallSeen ? 'fakewall_crack' : 'wall';
      ctx.save();
      ctx.translate(x*T, y*T);
      const seed = hash(x,y,theme);
      ctx.drawImage(getTile(theme,type,seed%12),0,0,T,T);
      if (ch === 'r') {
        for (const [i,dx,dy] of [[0,0,-1],[1,1,0],[2,0,1],[3,-1,0]]) {
          if (cell(x+dx,y+dy) === 'r') continue;
          ctx.save(); ctx.translate(24,24); ctx.rotate(i*Math.PI/2); ctx.translate(-24,-24);
          px(ctx,0,0,T,5,'#AC8542'); px(ctx,0,1,T,.8,'#DEBE77'); px(ctx,0,5,T,1,'#3A1E17');
          for(let n=4;n<T;n+=8) line(ctx,[[n-1,3.5],[n+1,2.5]],'#613926',.8);
          ctx.restore();
        }
      }
      if (theme===2 && ch==='#' && !wall(cell(x,y+1)) && y<h-1) {
        // 林缘的枝叶伸到树干前，稀疏的蕨草软化齐整的林线。
        for(let k=0;k<4;k++){
          const x0=5+hash(k,seed)%38, y0=42+hash(seed,k)%6;
          curve(ctx,[x0,y0],[x0-4,y0-6],[x0-6,y0-6],'#869555',1.15);
          curve(ctx,[x0,y0],[x0+2,y0-5],[x0+6,y0-4],'#91a561',1.15);
        }
      }
      if (!wall(ch)) {
        for(const [dx,dy] of [[0,-1],[-1,0]]) if(wall(cell(x+dx,y+dy))){
          const g = ctx.createLinearGradient(0,0,-dx*7,-dy*14);
          g.addColorStop(0,'#170e0b61');g.addColorStop(1,'#170e0b00');
          px(ctx,0,0,T,T,g);
        }
      }
      ctx.restore();
    }
    if(map.id==='map2') SD.mapCast?.forestClearing(ctx);
    if(theme===3) {
      // 墙上固定的壁灯，光落在走廊上，不标作可拾取火源。
      for(const [gx,gy] of [[4,2],[10,2],[17,4],[5,8],[13,10],[17,11]]) {
        if(cell(gx,gy)!=='#') continue;
        const x=gx*T+24, y=gy*T+18;
        const light=ctx.createRadialGradient(x,y,1,x,y,T*1.95);
        light.addColorStop(0,'#efa34d72');light.addColorStop(.44,'#f2aa572a');light.addColorStop(1,'#e99a4a00');
        px(ctx,x-2*T,y-2*T,4*T,4*T,light);
        box(ctx,x-4,y,8,17,'#42342b',1.2);
        poly(ctx,[[x-7,y+2],[x+7,y+2],[x+4,y+8],[x-4,y+8]],'#76624b',1.3);
        poly(ctx,[[x-4,y+1],[x-3,y-4],[x+2,y-10],[x+4,y-3],[x+3,y+1]],'#e8a453',1);
        oval(ctx,x,y-2,1.7,3,'#fff2ab',0);
      }
    }
    if(theme===5) {
      // 沿祭坛中轴的磨损黄铜镶嵌，避开可交互的日月星台阶。
      const cx=11.5*T,cy=10.5*T;
      for (const radius of [52,58,69,115]){
        oval(ctx,cx,cy,radius,radius*.53,null,0);
        ctx.strokeStyle='#c49e5147';ctx.lineWidth=1;ctx.stroke();
      }
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12;
        line(ctx,[[cx+Math.cos(a)*69,cy+Math.sin(a)*36],[cx+Math.cos(a)*(i%3?75:100),cy+Math.sin(a)*(i%3?39:53)]],'#d8aa514d',1.35);
      }
    }
    // 窗光、林隙、天井、冰壁反光、祭坛烛光。
    const washes = [
      [[.23,.31,.36,'#ffdda13a'],[.72,.74,.28,'#ecba5f1d']],
      [[.27,.26,.31,'#ffea952a'],[.72,.7,.28,'#d7ef9e33']],
      [[.43,.33,.33,'#b6dde628'],[.8,.8,.19,'#f4b57122']],
      [[.57,.3,.43,'#ecffff4a'],[.3,.7,.32,'#477c9734']],
      [[.5,.34,.32,'#e1b37c36'],[.5,.8,.35,'#938ade21']]
    ];
    for (const [u,v,r,color] of washes[theme-1]) {
      const x=u*w*T,y=v*h*T,g=ctx.createRadialGradient(x,y,0,x,y,r*w*T);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      px(ctx,0,0,w*T,h*T,g);
    }
    return c;
  }

  function drawCrossing(ctx, type, x, y, theme, active) {
    ctx.save();
    ctx.translate(x*T,y*T);
    const ice = theme === 4;
    if (type==='S') {
      shadow(ctx,24,32,22,13);
      oval(ctx,24,27,20,15,active?'#485843':'#785436',1.4);
      oval(ctx,24,23,19.5,14,active?'#6d8155':'#b4895e',1.35);
      curve(ctx,[10,20],[19,6],[34,16],active?'#98b063':'#dcbb84',1.35);
      line(ctx,[[13,28],[19,26],[23,29]],'#30281970',.9);
      if(active) for(const [a,b] of [[15,21],[23,16],[29,20],[30,30]]){
        oval(ctx,a,b,4,2.6,'#3e6539',0);
        line(ctx,[[a-2,b+1],[a-3,b-2],[a,b],[a+2,b-2]],'#90a458',.84);
      }
    } else if(type==='b') {
      ctx.drawImage(getTile(theme,'water'),0,0,T,T);
      if(active) {
        for(let i=0;i<5;i++){
          const y0=i*9.6;
          box(ctx,6,y0,36,9.6,ice?'#a8cbd2':i%2?'#8c6847':'#956f46',1.15);
          line(ctx,[[7,y0+1.5],[41,y0+1.5]],'#fbeec780',.78);
          for(const a of [10,38])oval(ctx,a,y0+5,1,1,ice?'#fff':'#53402b',0);
        }
        if(ice)poly(ctx,[[7,40],[35,3],[40,3],[13,40]],'#dffeff88',0);
      }else{
        for(const [a,b,d] of [[7,0,1],[26,0,1],[7,48,-1],[26,48,-1]]){
          const end=b+d*(a===7?16:12);
          poly(ctx,[[a,b],[a+14,b],[a+14,end-d*4],[a+9,end],[a+6,end-d*6],[a+3,end-d],[a,end-d*5]],ice?'#91b1b6':'#87613d',1.35);
          line(ctx,[[a+3,b+d],[a+3,end-d*4]],ice?'#deeff5':'#c59a6a',.93);
        }
      }
    } else if(type==='X') {
      box(ctx,1,1,46,46,ice?'#4e727c':theme===5?'#211d2a':'#2e2e2b',1.65);
      ctx.translate(24,24);
      if ((x+y)%2) ctx.scale(-1,1);
      const edge=ice?'#ccebf4':'#756b68';
      poly(ctx,[[-22,-21],[21,-21],[16,-15],[8,-16],[4,-10],[-8,-15],[-12,-12]],'#eae7d620',0);
      line(ctx,[[-18,-17],[-2,-1],[-3,4],[-10,12],[-9,18]],edge,1.4);
      poly(ctx,[[-20,-17],[-8,-10],[-4,-5],[2,-4],[7,1],[17,3],[22,10],[9,6],[1,4],[-3,12],[-11,19],[-6,8],[-5,0]],ice?'#152f3a':'#100e12',.72);
      line(ctx,[[2,-3],[6,-11],[10,-13],[11,-18]],ice?'#203d4c':'#0c0a0c',1.35);
      for(const [a,b] of [[-12,-5],[6,9],[-5,16],[18,-12]])poly(ctx,[[a,b],[a+2,b+3],[a-3,b+2]],edge,0);
    } else if(type==='u') {
      for(const s of [-1,1])for(let j=0;j<3;j++) {
        const cx=24+s*(active?17:10)+(j%2)*s*2,cy=11+j*13;
        oval(ctx,cx,cy,10,9,'#365039',1.15);
        curve(ctx,[cx-6,cy],[cx-3,cy-7],[cx+3,cy-4],'#738952',1.2);
      }
      if(active) for(const cy of [8,20,32])line(ctx,[[21,cy+3],[24,cy],[27,cy+3]],GOLD_HI,1.36);
    }
    ctx.restore();
  }

  function drawDoor(ctx,x,y,theme,open,paired) {
    ctx.save();ctx.translate(x,y);
    const wood = ['#7d5534','#685339','#555a5c','#86afba','#514052'][theme-1];
    const metal = theme===4 ? '#c4e2df' : '#b69555';
    box(ctx,3,1,42,47,shadeColor(wood,-30),2);
    box(ctx,6,4,36,44,open?'#171310':wood,1.5);
    if (open) {
      const g=ctx.createLinearGradient(0,9,0,48);
      g.addColorStop(0,'#e8bc6800');g.addColorStop(1,'#efcb7f88');
      px(ctx,8,5,32,43,g);
      for (const yy of [36,42,47]) line(ctx,[[8,yy],[40,yy]],metal,.9);
    } else {
      for (const n of [9,25]) {
        box(ctx,n,7,14,35,shadeColor(wood,-12),1);
        line(ctx,[[n+1,41],[n+1,8],[n+12,8]],'#fff2c645',.9);
        line(ctx,[[n+4,39],[n+4,10],[n+10,10],[n+10,39]],'#190e0a42',.8);
      }
      for(const yy of [9,37]) {
        box(ctx,4,yy,9,3,'#574534',.9); oval(ctx,10,yy+1.5,.7,.7,metal,0);
      }
      oval(ctx,34,25,3.3,4.3,metal,1);
      oval(ctx,34,24,1.2,1.3,INK,0);px(ctx,33.4,24,1.2,3,INK);
      if(paired) for(const n of [16,32]) {
        poly(ctx,[[n,9],[n+4,14],[n,19],[n-4,14]],n===16?'#b6d6df':GOLD_HI,1);
      }
    }
    ctx.restore();
  }

  // ---------- 主角（锈湖手绘比例：苍白鹅蛋脸、直视镜头的黑瞳、长黑发、收腰长裙与披风） ----------
  function paintHero(ctx, outfitIds, dir = 'down', frame = 0) {
    // 统一侧身的面部轮廓，镜像时保持鼻尖、下颌与头发的遮挡关系。
    if (dir === 'left') { ctx.translate(32,0); ctx.scale(-1,1); dir='right'; }
    const bob = (frame === 1 || frame === 3) ? -1 : 0;
    const legOff = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const armOff = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const sway = frame === 1 ? 1 : frame === 3 ? -1 : 0;

    const hair = '#2D2128', hairDark = '#1D1419', hairShine = '#4E3844';
    const ribbon = '#A64338', skin = '#EBC4A6', blush = '#E59E8B';
    const blouse = '#E8D7B8', skirt = '#5B4D64', skirtDark = '#473B50';

    shadow(ctx, 16, 45, 10, 2.5);

    // 细长腿袜与圆头短靴（墨线轮廓）
    rbox(ctx, 11.5 + legOff, 35 + bob, 3.4, 7, 1.2, '#3A2E3C', 1.4);
    rbox(ctx, 17 + legOff * -1, 35 - legOff * 0 + bob - (frame === 3 ? 1 : 0), 3.4, 7, 1.2, '#3A2E3C', 1.4);
    oval(ctx, 13 + legOff, 43 + bob, 2.8, 2.1, '#4A3224', 1.4);
    oval(ctx, 19 - legOff, 43 - (frame === 3 ? 1 : 0) + bob, 2.8, 2.1, '#4A3224', 1.4);

    const cl = SD.OUTFITS[outfitIds.cloak] || SD.OUTFITS.cloak_gray;
    const cloakCol = cl.color;
    const cloakShade = shadeColor(cloakCol, -28);

    // 披风后摆（背影主披风，侧影偏后）
    if (dir === 'up') {
      poly(ctx, [[10, 19 + bob], [22, 19 + bob], [24, 34 + bob], [8, 34 + bob]], cloakCol, 1.6);
      line(ctx, [[10, 21 + bob], [9, 32 + bob]], cloakShade, 1.3);
      line(ctx, [[22, 21 + bob], [23, 32 + bob]], cloakShade, 1.3);
    } else if (dir !== 'down') {
      poly(ctx, [[12, 20 + bob], [23, 20 + bob], [24, 34 + bob], [11, 34 + bob]], cloakCol, 1.5);
    }

    // A 字伞摆长裙（内部填色 + 外轮廓）
    poly(ctx, [[11.5, 28 + bob], [20.5, 28 + bob], [24.5, 37 + bob], [7.5, 37 + bob]], skirt, 1.6);
    poly(ctx, [[13, 30 + bob], [15, 30 + bob], [14, 36 + bob], [11, 36 + bob]], skirtDark, 0);
    poly(ctx, [[18, 30 + bob], [20, 30 + bob], [22, 36 + bob], [19, 36 + bob]], skirtDark, 0);
    line(ctx,[[9,35.8+bob],[23,35.8+bob]],'#bf9c88',.38);
    for(const u of [12,16,20]) line(ctx,[[16+(u-16)*.7,31+bob],[u,35+bob]],'#c7b9ce55',.4);
    curve(ctx,[11.8+legOff,42+bob],[13+legOff,41.3+bob],[14+legOff,42+bob],'#b68d66',.48);
    curve(ctx,[18-legOff,42+bob],[19-legOff,41.3+bob],[20-legOff,42+bob],'#b68d66',.48);

    // 收腰短上衣与细手臂
    poly(ctx, [[11, 20.5 + bob], [21, 20.5 + bob], [21, 29 + bob], [11, 29 + bob]], blouse, 1.5);
    if (dir === 'right') {
      rbox(ctx, 19.8 - armOff * 0.3, 21.5 + bob, 3.2, 8.5, 1.4, blouse, 1.4);
      oval(ctx, 21.5 - armOff * 0.3, 30.8 + bob, 1.7, 1.8, skin, 1.2);
    } else {
      rbox(ctx, 7.8, 21.5 + bob + armOff * 0.4, 3.2, 8.5, 1.4, blouse, 1.4);
      rbox(ctx, 21, 21.5 + bob - armOff * 0.4, 3.2, 8.5, 1.4, blouse, 1.4);
      oval(ctx, 9.3, 30.6 + bob + armOff * 0.4, 1.7, 1.8, skin, 1.2);
      oval(ctx, 22.6, 30.6 + bob - armOff * 0.4, 1.7, 1.8, skin, 1.2);
    }
    // 腰带与金扣
    box(ctx, 10.6, 28.2 + bob, 10.8, 1.8, '#5B3C26', 1.2);
    box(ctx, 14.8, 28 + bob, 2.4, 2.2, GOLD_HI, 1);

    // 轻盈披肩（非背影）
    if (dir !== 'up') {
      poly(ctx, [[9.5, 20 + bob], [22.5, 20 + bob], [23.6, 24.5 + bob], [19, 25.6 + bob], [16, 24.6 + bob], [13, 25.6 + bob], [8.4, 24.5 + bob]], cloakCol, 1.4);
      if (cl.isMark) oval(ctx, 16, 21.6 + bob, 1.3, 1.3, GOLD_HI, 0.9);
    }

    // 颈部
    rbox(ctx, 14, 18.5 + bob, 4, 3, 1, SKIN_SHADE, 1.2);

    // 头部与长发
    if (dir === 'up') {
      // 浓密长发垂过肩背
      ctx.beginPath();
      ctx.moveTo(8,19+bob); ctx.bezierCurveTo(7,10+bob,9,5+bob,16,5+bob);
      ctx.bezierCurveTo(23,5+bob,25,10+bob,24,19+bob);
      for(const [x,y] of [[22.5,28],[19.5,26],[16,29],[12,26],[9.5,28]])ctx.lineTo(x+sway*.45,y+bob);
      ctx.closePath();ctx.fillStyle=hair;ctx.fill();styleInk(ctx,1.25);ctx.stroke();
      for (const x of [10,13,16,19,22]) {
        curve(ctx,[x,9+bob],[x+(x-16)*.27,20+bob],[x+sway*.5,25+bob],hairShine,.42);
      }
      curve(ctx, [11.5, 9 + bob], [10.5, 15 + bob], [11.5, 20 + bob], hairShine, 1.2);
      curve(ctx, [20, 9 + bob], [21, 14 + bob], [20, 19 + bob], hairShine, 1.2);
      // 酒红细发绳蝴蝶结
      box(ctx, 10, 19 + bob + sway, 12, 1.6, ribbon, 0.8);
      poly(ctx, [[15, 20 + bob], [12, 23 + bob], [15.5, 22 + bob]], ribbon, 0.8);
      poly(ctx, [[17, 20 + bob], [20, 23 + bob], [16.5, 22 + bob]], ribbon, 0.8);
    } else if (dir === 'down') {
      // 后侧长发：圆润披发轮廓自然垂落过肩，不再是直边方框
      ctx.beginPath();
      ctx.moveTo(16, 5.2 + bob);
      ctx.bezierCurveTo(9.5, 5.2 + bob, 7.6, 10 + bob, 8.1, 17 + bob);
      ctx.quadraticCurveTo(7.6, 23 + bob, 9.6, 24.6 + bob);
      ctx.quadraticCurveTo(12.8, 23.4 + bob, 16, 23.8 + bob);
      ctx.quadraticCurveTo(19.2, 23.4 + bob, 22.4, 24.6 + bob);
      ctx.quadraticCurveTo(24.4, 23 + bob, 23.9, 17 + bob);
      ctx.bezierCurveTo(24.4, 10 + bob, 22.5, 5.2 + bob, 16, 5.2 + bob);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill(); styleInk(ctx, 1.5); ctx.stroke();
      // 长鹅蛋脸
      oval(ctx, 16, 13.6 + bob, 5.2, 6.1, skin, .95);
      // 侧分弧形刘海：发际线沿额头微弧，露出额头与眉眼
      ctx.beginPath();
      ctx.moveTo(10.3, 13.8 + bob);
      ctx.bezierCurveTo(9.2, 7.6 + bob, 12.2, 4.9 + bob, 16.6, 5.1 + bob);
      ctx.bezierCurveTo(21.2, 5.1 + bob, 23.2, 8.2 + bob, 21.8, 13.8 + bob);
      ctx.quadraticCurveTo(21.3, 9.6 + bob, 19.3, 8.9 + bob);
      ctx.quadraticCurveTo(15.2, 10.4 + bob, 10.6, 10.2 + bob);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill(); styleInk(ctx, 1.3); ctx.stroke();
      // 两侧柔顺垂发（内扣发尾包裹下颌）
      ctx.beginPath();
      ctx.moveTo(10.4, 11.4 + bob);
      ctx.bezierCurveTo(8.2, 14 + bob, 8.2, 20 + bob, 8.8, 22.8 + bob);
      ctx.quadraticCurveTo(10.1, 24 + bob, 11.5, 22.6 + bob);
      ctx.quadraticCurveTo(10.9, 16 + bob, 11.6, 12 + bob);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill(); styleInk(ctx, 1.2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(21.6, 11.4 + bob);
      ctx.bezierCurveTo(23.8, 14 + bob, 23.8, 20 + bob, 23.2, 22.8 + bob);
      ctx.quadraticCurveTo(21.9, 24 + bob, 20.5, 22.6 + bob);
      ctx.quadraticCurveTo(21.1, 16 + bob, 20.4, 12 + bob);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill(); styleInk(ctx, 1.2); ctx.stroke();
      curve(ctx, [11.8, 7.4 + bob], [15, 5.8 + bob], [18.8, 6.8 + bob], hairShine, 1.2);
      // 金色细发夹
      line(ctx, [[20.2, 10.5 + bob], [21, 13 + bob]], '#E5BE62', 1.6);
      // 锈湖式沉静直视镜头的眼睛：杏仁白眶 + 大黑瞳 + 细上睑弧线（不压瞳孔）
      oval(ctx, 13.7, 14.4 + bob, 1.52, 1.18, '#F4EFE4', 0.45);
      oval(ctx, 18.3, 14.4 + bob, 1.52, 1.18, '#F4EFE4', 0.45);
      oval(ctx, 13.75, 14.45 + bob, 0.76, 0.87, '#1B1410', 0);
      oval(ctx, 18.35, 14.45 + bob, 0.76, 0.87, '#1B1410', 0);
      curve(ctx, [12.2, 14.1 + bob], [13.7, 13.1 + bob], [15.2, 14.1 + bob], INK, 0.5);
      curve(ctx, [16.8, 14.1 + bob], [18.3, 13.1 + bob], [19.8, 14.1 + bob], INK, 0.5);
      line(ctx, [[12.6, 12.3 + bob], [14.8, 12.2 + bob]], 'rgba(35,24,16,0.6)', 0.65);
      line(ctx, [[17.2, 12.2 + bob], [19.4, 12.3 + bob]], 'rgba(35,24,16,0.6)', 0.65);
      // 细鼻梁与淡唇
      line(ctx, [[16, 15.1 + bob], [15.8, 16.3 + bob]], 'rgba(120,80,58,0.5)', 0.6);
      line(ctx, [[15.1, 17.8 + bob], [16.9, 17.8 + bob]], '#A86458', 0.75);
      // 柔椭圆腮红（精确色值内芯同时兼容断言）
      oval(ctx, 12.6, 16.4 + bob, .93, .52, blush, 0);
      oval(ctx, 19.4, 16.4 + bob, .93, .52, blush, 0);
      // 左侧发尾一枚小巧酒红蝴蝶结
      poly(ctx, [[9.4, 21.6 + bob], [8.1, 20.9 + bob], [8.3, 22.3 + bob]], ribbon, 0.7);
      poly(ctx, [[9.6, 21.6 + bob], [10.9, 20.9 + bob], [10.7, 22.3 + bob]], ribbon, 0.7);
    } else {
      ctx.save();ctx.translate(0,bob);
      poly(ctx,[[10,10],[20,8],[15,25],[9+sway,27],[7,21]],hair,1.2);
      ctx.beginPath();ctx.moveTo(14,10);ctx.quadraticCurveTo(23,6,23,13);
      ctx.lineTo(24.4,15.1);ctx.lineTo(23,15.6);ctx.quadraticCurveTo(22.8,21,17,19);
      ctx.lineTo(14,16);ctx.closePath();ctx.fillStyle=skin;ctx.fill();styleInk(ctx,.95);ctx.stroke();
      ctx.beginPath();ctx.moveTo(8,17);ctx.bezierCurveTo(6,4,20,1,23.5,11);
      ctx.lineTo(19,9.6);ctx.lineTo(15,12);ctx.lineTo(14,23);ctx.lineTo(9,25);ctx.closePath();
      ctx.fillStyle=hair;ctx.fill();ctx.stroke();
      curve(ctx,[10,12],[10,5],[19,7],hairShine,.8);
      curve(ctx,[12,10],[11,17],[11+sway,23],hairShine,.55);
      line(ctx,[[8,20],[13,19.5]],ribbon,1.2);
      oval(ctx,20.5,13.6,1.3,1.25,'#F6F1E7',.52);
      oval(ctx,20.9,13.6,.66,.85,hairDark,0);
      line(ctx,[[19,11.8],[21.6,11.6]],INK,.55);
      line(ctx,[[21.2,17.3],[22.5,17.1]],'#9A5447',.55);
      oval(ctx,18.7,15.7,1.2,.55,blush,0);
      ctx.restore();
    }
    if(dir==='down'){
      ctx.save();ctx.translate(0,bob);
      // 披肩压在胸前，给头发与领口之间留出绣边，换装后能看到披风的颜色。
      poly(ctx,[[10.6,21.4],[16,22.1],[21.4,21.4],[23.1,25],[18.7,25.7],[16,24.3],[13.3,25.7],[8.9,25]],cloakCol,.8);
      for(const side of [-1,1]){
        line(ctx,[[16+side*1.1,23.8],[16+side*2.9,24.8],[16+side*6,24.3]],'#eed0a1',.4);
        curve(ctx,[16+side*4,8],[16+side*7,11],[16+side*6.1,20.7],hairShine,.43);
        oval(ctx,16+side*2.3-.23,14.15,.23,.23,'#fff9de',0);
      }
      oval(ctx,16,23.2,1.1,1.15,cl.isMark?GOLD_HI:'#c49964',.42);
      oval(ctx,15.7,22.9,.32,.33,'#fff4c2',0);
      ctx.restore();
    }

    // 挎包
    if (outfitIds.accessory === 'acc_bag') {
      line(ctx, [[12, 21 + bob], [22, 30 + bob]], '#5E3E26', 2);
      rbox(ctx, 20, 27 + bob, 7, 7.5, 1.5, '#8A5A38', 1.4);
      line(ctx, [[20.5, 29.5 + bob], [26.5, 29.5 + bob]], INK, 1.2);
      oval(ctx, 23.5, 30.5 + bob, 0.9, 0.9, GOLD_HI, 0.6);
    }

    // 头饰
    const hat = outfitIds.hat;
    if (hat === 'hat_wreath') {
      curve(ctx, [8.5, 8.5 + bob], [16, 3.5 + bob], [23.5, 8.5 + bob], '#5A7B45', 3);
      for (const [hx, hy] of [[10, 7], [13.5, 5.5], [18, 5.5], [21.5, 7]]) oval(ctx, hx, hy + bob, 1.6, 1.2, '#8FB36A', 0.9);
      oval(ctx, 15.5, 5.5 + bob, 1.1, 1, '#F2E4C8', 0.7); oval(ctx, 19.5, 6.2 + bob, 1.1, 1, '#D98578', 0.7);
    } else if (hat === 'hat_iron') {
      box(ctx, 8.5, 7.5 + bob, 15, 3, '#7A5840', 1.3);
      line(ctx, [[10.5, 9 + bob], [12, 8.8 + bob]], RUST, 1.6);
      line(ctx, [[18, 8.8 + bob], [21, 9 + bob]], RUST, 1.6);
    } else if (hat === 'hat_crystal') {
      poly(ctx, [[9, 8 + bob], [23, 8 + bob], [22, 6 + bob], [10, 6 + bob]], '#B7DDE6', 1.2);
      poly(ctx, [[11, 6.5 + bob], [12.5, 2.5 + bob], [14, 6.5 + bob]], '#DCF4F8', 1.1);
      poly(ctx, [[14.5, 6.5 + bob], [16, 1.75 + bob], [17.5, 6.5 + bob]], '#C8ECF4', 1.1);
      poly(ctx, [[18.5, 6.5 + bob], [20, 3 + bob], [21.5, 6.5 + bob]], '#DCF4F8', 1.1);
    } else if (hat === 'hat_rune') {
      box(ctx, 8.5, 6.8 + bob, 15, 2.2, GOLD, 1.2);
      poly(ctx, [[11, 6.8 + bob], [12, 3.8 + bob], [13, 6.8 + bob]], GOLD_HI, 1);
      poly(ctx, [[14.8, 6.8 + bob], [16, 2.5 + bob], [17.2, 6.8 + bob]], GOLD_HI, 1);
      poly(ctx, [[19, 6.8 + bob], [20, 3.8 + bob], [21, 6.8 + bob]], GOLD_HI, 1);
    }
    if (outfitIds.accessory === 'acc_icicle') poly(ctx, [[15, 24 + bob], [17, 24 + bob], [16, 28.5 + bob]], '#CBE8EE', 1);
    if (outfitIds.accessory === 'acc_rune') poly(ctx, [[16, 23 + bob], [18, 25 + bob], [16, 27 + bob], [14, 25 + bob]], GOLD, 1);

}

  function drawHero(outfitIds, dir = 'down', frame = 0, scale = 1) {
    // 默认返回 32×48（保持原有测试与预览兼容）；地图绘制传 scale=4 做矢量 4 倍超采样，避免小位图被放大拉糊。
    const { c, ctx } = canvas(32 * scale, 48 * scale);
    if (scale !== 1) ctx.scale(scale, scale);
    paintHero(ctx, outfitIds, dir, frame);
    return c;
  }

  // ---------- 油画厚涂风少女立绘（衣橱/主页头像/地图精灵共用） ----------
  // 在 384×576 空间绘制（对应 32×48 逻辑格的 12 倍），保持透明背景、中心 x=192、脚底线 y≈536。
  function lgrad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [p, c] of stops) g.addColorStop(p, c);
    return g;
  }
  function rgrad(ctx, x0, y0, r0, x1, y1, r1, stops) {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (const [p, c] of stops) g.addColorStop(p, c);
    return g;
  }
  function pshape(ctx, drawFn, fill, stroke, lw = 2) {
    ctx.beginPath();
    drawFn(ctx);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  }

  const CLOAK_OIL = {
    cloak_gray:   { base: '#7C766C', dark: '#4E4942', light: '#AAA295', lining: '#6B4B3B', trim: '#D8B56A', style: 'gray' },
    cloak_green:  { base: '#4F7B52', dark: '#2D5132', light: '#83AE7C', lining: '#C6B283', trim: '#DFC26E', style: 'green' },
    cloak_purple: { base: '#5D4573', dark: '#362349', light: '#9578B4', lining: '#2E223D', trim: '#C9B7E8', style: 'purple' },
    cloak_ice:    { base: '#6FA9C6', dark: '#3B728F', light: '#BFEAF6', lining: '#E3F5FA', trim: '#EAFBFF', style: 'ice' },
    cloak_gold:   { base: '#C99F28', dark: '#825C0F', light: '#F6DC7C', lining: '#8E2E27', trim: '#FFF0AE', style: 'gold' },
  };

  function drawCloakEmbroidery(ctx, style, pathPts, trim) {
    ctx.save();
    ctx.strokeStyle = trim;
    ctx.fillStyle = trim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    pathPts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    if (style === 'green') {
      // 藤蔓叶绣纹
      for (let i = 1; i < pathPts.length - 1; i++) {
        const [x, y] = pathPts[i];
        pshape(ctx, c => { c.moveTo(x, y); c.quadraticCurveTo(x - 11, y - 13, x - 13, y - 3); c.quadraticCurveTo(x - 5, y + 2, x, y); }, '#9DCB8B', null);
        pshape(ctx, c => { c.moveTo(x + 4, y); c.quadraticCurveTo(x + 14, y - 12, x + 15, y - 2); c.quadraticCurveTo(x + 7, y + 2, x + 4, y); }, '#6BA062', null);
      }
    } else if (style === 'purple') {
      for (let i = 1; i < pathPts.length - 1; i++) {
        const [x, y] = pathPts[i];
        ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (style === 'ice') {
      for (let i = 1; i < pathPts.length - 1; i++) {
        const [x, y] = pathPts[i];
        ctx.lineWidth = 1.7;
        for (let k = 0; k < 3; k++) {
          const a = k * Math.PI / 3;
          ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 7, y - Math.sin(a) * 7); ctx.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); ctx.stroke();
        }
        ctx.lineWidth = 2.4;
      }
    } else if (style === 'gold') {
      for (let i = 1; i < pathPts.length - 1; i++) {
        const [x, y] = pathPts[i];
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawCloakBrooch(ctx, style, x, y, r) {
    if (style === 'green') {
      pshape(ctx, c => { c.moveTo(x, y - r * 1.3); c.quadraticCurveTo(x + r * 1.5, y, x, y + r * 1.3); c.quadraticCurveTo(x - r * 1.5, y, x, y - r * 1.3); }, lgrad(ctx, x - r, y - r, x + r, y + r, [[0, '#E8D27A'], [1, '#9C7828']]), '#4D3A12', 1.5);
      return;
    }
    if (style === 'ice') {
      ctx.save();
      ctx.shadowColor = 'rgba(140,230,255,0.75)'; ctx.shadowBlur = 14;
      pshape(ctx, c => { c.moveTo(x, y - r * 1.4); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.4); c.lineTo(x - r, y); c.closePath(); }, lgrad(ctx, x - r, y - r, x + r, y + r, [[0, '#F4FFFF'], [0.5, '#A9E6F7'], [1, '#4FA4C8']]), '#E8FBFF', 1.4);
      ctx.restore();
      return;
    }
    const gem = style === 'purple' ? '#9A62D6' : style === 'gold' ? '#C8322B' : style === 'gray' ? null : '#C8322B';
    const outer = style === 'purple' ? ['#E8ECF4', '#9AA4B8'] : ['#F8E39C', '#B8872A'];
    ctx.save();
    pshape(ctx, c => c.arc(x, y, r, 0, Math.PI * 2), lgrad(ctx, x - r, y - r, x + r, y + r, [[0, outer[0]], [1, outer[1]]]), '#4A3210', 1.8);
    if (gem) {
      pshape(ctx, c => c.arc(x, y, r * 0.62, 0, Math.PI * 2), rgrad(ctx, x - r * 0.3, y - r * 0.3, 1, x, y, r, [[0, '#FFF2E8'], [0.3, gem], [1, '#3A1018']]), '#5A3A14', 1.2);
    } else {
      ctx.strokeStyle = '#8A641C'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r * 0.58, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHatOil(ctx, hat) {
    if (hat === 'hat_wreath') {
      // 藤蔓底座
      ctx.save();
      ctx.strokeStyle = '#4B6432'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(192, 102, 64, 26, -0.04, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#7D9B50'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(192, 101, 64, 26, -0.04, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      // 交叠藤叶
      for (let i = 0; i < 15; i++) {
        const a = Math.PI * (1.06 + i * 0.061);
        const lx = 192 + Math.cos(a) * 64, ly = 102 + Math.sin(a) * 26;
        const ang = a - Math.PI / 2 + (i % 2 ? 0.65 : -0.65);
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(ang);
        pshape(ctx, c => { c.moveTo(0, 0); c.quadraticCurveTo(11, -12, 2, -24); c.quadraticCurveTo(-9, -12, 0, 0); },
          lgrad(ctx, -6, -20, 8, 0, [[0, i % 2 ? '#9CC476' : '#79A85B'], [1, '#3F6A32']]), '#2E4E26', 1.1);
        ctx.strokeStyle = 'rgba(220,245,180,0.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(1, -19); ctx.stroke();
        ctx.restore();
      }
      // 小白花与淡粉花苞
      for (const [fx, fy] of [[148, 92], [178, 76], [214, 76], [238, 90]]) {
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5;
          ctx.fillStyle = '#F7F0DC';
          ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 4.5, fy + Math.sin(a) * 4.5, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#E8B83E'; ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (hat === 'hat_iron') {
      ctx.save();
      ctx.strokeStyle = lgrad(ctx, 126, 86, 258, 114, [[0, '#A3A8AE'], [0.35, '#646970'], [0.7, '#484C52'], [1, '#7C8188']]);
      ctx.lineWidth = 17; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(192, 108, 64, 25, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = '#2F3338'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(192, 112, 64, 25, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      // 铁锈斑
      ctx.fillStyle = 'rgba(164, 78, 40, 0.78)';
      for (const [rx, ry, rr] of [[152, 89, 5], [172, 82, 3.5], [222, 84, 6], [235, 93, 3]]) {
        ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill();
      }
      // 铆钉与额头旧教团徽记
      for (const [rx, ry] of [[146, 94], [166, 85], [218, 85], [238, 94]]) {
        pshape(ctx, c => c.arc(rx, ry, 3.2, 0, Math.PI * 2), rgrad(ctx, rx - 1, ry - 1, 0.5, rx, ry, 3.5, [[0, '#F0D48A'], [1, '#7D5B20']]), '#3A2810', 1);
      }
      pshape(ctx, c => { c.moveTo(192, 74); c.lineTo(203, 85); c.lineTo(192, 97); c.lineTo(181, 85); c.closePath(); }, lgrad(ctx, 184, 76, 200, 96, [[0, '#C8A44E'], [1, '#6E4E18']]), '#2E2010', 1.5);
      ctx.strokeStyle = '#3B2810'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(192, 79); ctx.lineTo(192, 91); ctx.moveTo(187, 85); ctx.lineTo(197, 85); ctx.stroke();
      ctx.restore();
    } else if (hat === 'hat_crystal') {
      ctx.save();
      // 柔光晕
      pshape(ctx, c => c.ellipse(192, 70, 66, 34, 0, 0, Math.PI * 2), rgrad(ctx, 192, 70, 6, 192, 70, 66, [[0, 'rgba(175,240,255,0.42)'], [1, 'rgba(175,240,255,0)']]), null);
      // 银底座
      ctx.strokeStyle = '#D7E8F0'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(192, 102, 61, 23, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.strokeStyle = '#7E9BB0'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(192, 105, 61, 23, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      const spikes = [[142, 96, 138, 72, 148, 90], [158, 88, 160, 48, 172, 84], [177, 82, 192, 22, 207, 82], [212, 84, 224, 48, 226, 88], [236, 90, 246, 72, 242, 96]];
      for (const [x1, y1, tx, ty, x2, y2] of spikes) {
        const mx = (x1 + x2) / 2;
        pshape(ctx, c => { c.moveTo(x1, y1); c.lineTo(tx, ty); c.lineTo(x2, y2); c.closePath(); }, lgrad(ctx, x1, ty, x2, y1, [[0, '#DFF7FF'], [0.55, '#9ADCF2'], [1, '#63B6DA']]), '#F0FCFF', 1.3);
        pshape(ctx, c => { c.moveTo(tx, ty); c.lineTo(x2, y2); c.lineTo(mx, (y1 + y2) / 2); c.closePath(); }, 'rgba(90,175,215,0.48)', null);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x1 + 2, y1); ctx.lineTo(tx, ty); ctx.stroke();
      }
      ctx.restore();
    } else if (hat === 'hat_rune') {
      ctx.save();
      ctx.shadowColor = 'rgba(220, 175, 255, 0.8)'; ctx.shadowBlur = 14;
      // 金冠环与尖顶
      const goldG = lgrad(ctx, 130, 70, 254, 108, [[0, '#FCEAA8'], [0.5, '#D9A938'], [1, '#946814']]);
      pshape(ctx, c => { c.moveTo(132, 100); c.lineTo(145, 74); c.lineTo(160, 92); c.lineTo(176, 60); c.lineTo(192, 84); c.lineTo(208, 60); c.lineTo(224, 92); c.lineTo(239, 74); c.lineTo(252, 100); c.quadraticCurveTo(192, 84, 132, 100); }, goldG, '#5E3E10', 1.8);
      pshape(ctx, c => c.arc(192, 88, 7.5, 0, Math.PI * 2), rgrad(ctx, 189, 85, 1, 192, 88, 8, [[0, '#F5E8FF'], [0.4, '#B07AF0'], [1, '#5B2C96']]), '#5E3E10', 1.3);
      ctx.shadowBlur = 0;
      // 游走金紫符文小刻痕
      ctx.strokeStyle = '#FFF4C4'; ctx.lineWidth = 1.8;
      for (const [rx, ry] of [[152, 95], [168, 92], [214, 92], [230, 95]]) {
        ctx.beginPath(); ctx.moveTo(rx - 3, ry + 3); ctx.lineTo(rx, ry - 3); ctx.lineTo(rx + 3, ry + 3); ctx.stroke();
      }
      // 浮动光点
      for (const [mx, my] of [[124, 64], [154, 42], [228, 38], [262, 62]]) {
        ctx.fillStyle = 'rgba(255,236,168,0.9)';
        ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBraidOil(ctx, startX, startY, endX, endY, sway, scale = 1) {
    // 三股麻花辫：多节交错椭圆团块 + 深缝隙阴影 + 栗色高光弧
    const segs = 8;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      pts.push([startX + (endX - startX) * t + Math.sin(t * Math.PI) * sway, startY + (endY - startY) * t]);
    }
    // 辫底托影
    ctx.save();
    ctx.strokeStyle = '#3B1E10'; ctx.lineWidth = 27 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    for (let i = 0; i < segs; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const r = (15.5 - i * 0.95) * scale;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(mx + side * r * 0.34, my + (side > 0 ? 2.5 : -1.5));
        ctx.rotate(side * 0.45);
        pshape(ctx, c => c.ellipse(0, 0, r * 0.88, r * 1.08, 0, 0, Math.PI * 2),
          rgrad(ctx, -r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.2, [[0, '#B57647'], [0.45, '#7A4224'], [1, '#47220F']]), 'rgba(46,22,10,0.45)', 1.2);
        ctx.strokeStyle = 'rgba(222,164,108,0.55)'; ctx.lineWidth = 1.5 * scale;
        ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.1, r * 0.58, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
        ctx.restore();
      }
    }
    // 辫尾橘红细绳结与小流苏
    const [tx, ty] = pts[segs];
    pshape(ctx, c => c.ellipse(tx, ty - 3, 9 * scale, 5.5 * scale, 0, 0, Math.PI * 2), lgrad(ctx, tx - 8, ty - 6, tx + 8, ty + 4, [[0, '#FF7A45'], [1, '#B93A18']]), '#6E1D09', 1.1);
    pshape(ctx, c => { c.moveTo(tx - 5, ty); c.quadraticCurveTo(tx - 8, ty + 18, tx, ty + 27 * scale); c.quadraticCurveTo(tx + 8, ty + 18, tx + 5, ty); }, lgrad(ctx, tx - 5, ty, tx + 5, ty + 26, [[0, '#7D4526'], [1, '#B97A4A']]), 'rgba(60,30,12,0.5)', 1);
    ctx.restore();
  }

  function drawBowOil(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    const redG = lgrad(ctx, -30, -22, 30, 22, [[0, '#FF8A50'], [0.45, '#E44E24'], [1, '#A42B10']]);
    const dark = '#7A1E08';
    // 两条飘带
    pshape(ctx, c => { c.moveTo(-6, 6); c.quadraticCurveTo(-18, 32, -28, 54); c.lineTo(-18, 50); c.lineTo(-12, 56); c.quadraticCurveTo(-4, 30, 2, 10); }, redG, dark, 1.3);
    pshape(ctx, c => { c.moveTo(6, 6); c.quadraticCurveTo(20, 30, 30, 48); c.lineTo(20, 50); c.lineTo(16, 57); c.quadraticCurveTo(6, 32, -2, 10); }, redG, dark, 1.3);
    // 左右结翼
    pshape(ctx, c => { c.moveTo(0, 0); c.bezierCurveTo(-16, -24, -38, -24, -34, -2); c.bezierCurveTo(-32, 16, -12, 18, 0, 4); }, redG, dark, 1.5);
    pshape(ctx, c => { c.moveTo(0, 0); c.bezierCurveTo(16, -24, 38, -24, 34, -2); c.bezierCurveTo(32, 16, 12, 18, 0, 4); }, redG, dark, 1.5);
    // 结翼内侧折痕暗部
    pshape(ctx, c => { c.moveTo(-4, 1); c.quadraticCurveTo(-20, -6, -30, -2); }, null, 'rgba(120,28,8,0.65)', 2);
    pshape(ctx, c => { c.moveTo(4, 1); c.quadraticCurveTo(20, -6, 30, -2); }, null, 'rgba(120,28,8,0.65)', 2);
    // 中央结扣
    pshape(ctx, c => c.roundRect(-7, -8, 14, 16, 4), lgrad(ctx, -7, -8, 7, 8, [[0, '#FF9860'], [1, '#C43B18']]), dark, 1.3);
    ctx.restore();
  }

  function paintHeroOil(ctx, outfitIds, dir = 'down', frame = 0) {
    const cloakId = outfitIds.cloak || 'cloak_gray';
    const cl = CLOAK_OIL[cloakId] || CLOAK_OIL.cloak_gray;
    const hat = outfitIds.hat || null;
    const acc = outfitIds.accessory || null;
    const up = dir === 'up';
    const gaze = dir === 'right' ? 7 : dir === 'left' ? -7 : 0;
    const bob = frame === 1 || frame === 3 ? -5 : 0;
    const sway = frame === 1 ? 8 : frame === 3 ? -8 : 0;

    ctx.save();
    // 脚底柔影（与地图站位对齐）
    pshape(ctx, c => c.ellipse(192, 536, 74, 12, 0, 0, Math.PI * 2), 'rgba(32,20,10,0.28)', null);

    ctx.translate(0, bob);

    if (up) {
      // ================= 背面立绘 =================
      // 长靴（裙摆下露出）
      for (const bx of [156, 210]) {
        pshape(ctx, c => c.roundRect(bx, 492, 28, 42, 7), lgrad(ctx, bx, 492, bx + 28, 534, [[0, '#6D462C'], [1, '#3F2617']]), '#2A190E', 1.6);
        pshape(ctx, c => c.roundRect(bx - 2, 527, 32, 9, 4), '#2E1C11', null);
      }
      // 大披风背片（带背部刺绣徽记）
      const backCape = lgrad(ctx, 96, 228, 290, 506, [[0, cl.light], [0.35, cl.base], [1, cl.dark]]);
      pshape(ctx, c => { c.moveTo(124, 224); c.quadraticCurveTo(192, 210, 260, 224); c.quadraticCurveTo(288, 348, 306, 496); c.quadraticCurveTo(192, 514, 78, 496); c.quadraticCurveTo(96, 348, 124, 224); }, backCape, 'rgba(38,24,12,0.55)', 2.2);
      for (const fx of [128, 164, 220, 256]) {
        pshape(ctx, c => { c.moveTo(fx, 252); c.quadraticCurveTo(fx + (fx < 192 ? -14 : 14), 380, fx + (fx < 192 ? -20 : 20), 494); }, null, 'rgba(20,12,6,0.24)', 6);
      }
      drawCloakEmbroidery(ctx, cl.style, [[92, 486], [144, 495], [192, 498], [240, 495], [292, 486]], cl.trim);
      // 背部中央徽记
      ctx.save();
      ctx.globalAlpha = 0.85;
      if (cl.style === 'gold') {
        ctx.strokeStyle = '#FFF2B4'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(192, 392); ctx.lineTo(192, 328); ctx.moveTo(192, 352); ctx.lineTo(166, 334); ctx.moveTo(192, 352); ctx.lineTo(218, 334); ctx.moveTo(192, 368); ctx.lineTo(172, 354); ctx.moveTo(192, 368); ctx.lineTo(212, 354); ctx.stroke();
      } else {
        ctx.strokeStyle = cl.trim; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(192, 356, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(192, 332); ctx.lineTo(204, 356); ctx.lineTo(192, 380); ctx.lineTo(180, 356); ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      // 兜帽软褶堆在颈后
      pshape(ctx, c => { c.moveTo(140, 220); c.quadraticCurveTo(192, 248, 244, 220); c.quadraticCurveTo(236, 196, 192, 198); c.quadraticCurveTo(148, 196, 140, 220); }, cl.dark, cl.trim, 2);
      // 浓密栗色长发垂背
      const hairBack = lgrad(ctx, 126, 80, 262, 280, [[0, '#8C4F2C'], [0.4, '#6E3B1E'], [1, '#3F1F0E']]);
      pshape(ctx, c => { c.moveTo(126, 158); c.bezierCurveTo(118, 88, 154, 68, 192, 68); c.bezierCurveTo(230, 68, 266, 88, 258, 158); c.quadraticCurveTo(266, 228, 248, 266); c.quadraticCurveTo(228, 254, 214, 272); c.quadraticCurveTo(192, 258, 170, 272); c.quadraticCurveTo(154, 254, 136, 266); c.quadraticCurveTo(118, 228, 126, 158); }, hairBack, 'rgba(46,22,10,0.5)', 2);
      for (const [hx, hy] of [[146, 108], [166, 96], [196, 94], [222, 102], [240, 116]]) {
        ctx.strokeStyle = 'rgba(206,142,84,0.5)'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx - 3, hy + 70, hx + (hx - 192) * 0.18, hy + 146); ctx.stroke();
      }
      // 橘红缎带发箍弧（从背面看露出头顶一圈）
      ctx.strokeStyle = lgrad(ctx, 130, 84, 254, 110, [[0, '#F36A35'], [1, '#B63715']]); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(192, 104, 61, 32, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

      if (hat) drawHatOil(ctx, hat);

      // 颈后大号橘红蝴蝶结 + 垂背麻花辫（蝴蝶结压住辫根，辫子越过披风中央垂下）
      drawBraidOil(ctx, 192, 226, 192 + sway * 0.8, 418, sway * 0.5, 1.02);
      drawBowOil(ctx, 192, 218, 1.12);

      if (acc === 'acc_bag') {
        // 背影斜挎皮带与侧边皮包露出
        ctx.strokeStyle = '#5C3820'; ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(142, 234); ctx.lineTo(262, 368); ctx.stroke();
        pshape(ctx, c => c.roundRect(254, 350, 56, 60, 11), lgrad(ctx, 254, 350, 310, 410, [[0, '#A36C43'], [1, '#633B1F']]), '#3B2110', 2);
      }

      ctx.restore();
      return;
    }

    // ================= 正面立绘 =================
    const braidShift = dir === 'right' ? -18 : dir === 'left' ? 10 : 0;
    // 披风后片（垂在裙子两侧后方）
    const capeG = lgrad(ctx, 70, 226, 310, 504, [[0, cl.light], [0.32, cl.base], [1, cl.dark]]);
    pshape(ctx, c => { c.moveTo(128, 228); c.quadraticCurveTo(192, 214, 256, 228); c.quadraticCurveTo(292, 348, 314, 494); c.quadraticCurveTo(250, 506, 218, 500); c.lineTo(166, 500); c.quadraticCurveTo(132, 506, 70, 494); c.quadraticCurveTo(92, 348, 128, 228); }, capeG, 'rgba(38,24,12,0.5)', 2.2);
    for (const [x1, x2] of [[106, 86], [128, 116], [278, 298], [256, 268]]) {
      ctx.strokeStyle = 'rgba(22,13,6,0.26)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x1, 270); ctx.quadraticCurveTo((x1 + x2) / 2, 390, x2, 490); ctx.stroke();
    }
    drawCloakEmbroidery(ctx, cl.style, [[82, 484], [112, 491]], cl.trim);
    drawCloakEmbroidery(ctx, cl.style, [[272, 491], [302, 484]], cl.trim);
    // 补丁（旧灰斗篷左侧经典方形补丁）
    if (cloakId === 'cloak_gray') {
      ctx.save(); ctx.translate(102, 418); ctx.rotate(-0.1);
      pshape(ctx, c => c.roundRect(-17, -15, 34, 30, 3), '#8F877A', '#4D463C', 1.4);
      ctx.strokeStyle = '#D8C9A3'; ctx.lineWidth = 1.3;
      for (const sx of [-12, -4, 4, 12]) {
        ctx.beginPath(); ctx.moveTo(sx, -15); ctx.lineTo(sx, -19); ctx.moveTo(sx, 15); ctx.lineTo(sx, 19); ctx.stroke();
      }
      ctx.restore();
    }

    // 后侧长发（垂在肩后两侧）
    pshape(ctx, c => { c.moveTo(126, 146); c.quadraticCurveTo(112, 198, 122, 246); c.quadraticCurveTo(150, 256, 192, 248); c.quadraticCurveTo(236, 256, 262, 246); c.quadraticCurveTo(272, 198, 258, 146); c.closePath(); }, lgrad(ctx, 120, 140, 264, 250, [[0, '#7A4222'], [1, '#3E1E0D']]), null);

    // 细腿袜与圆头系带皮靴
    for (const [lx, lift] of [[156, frame === 1 ? -3 : 0], [200, frame === 3 ? -3 : 0]]) {
      pshape(ctx, c => c.roundRect(lx, 476 + lift, 28, 34, 8), lgrad(ctx, lx, 476, lx + 28, 510, [[0, '#4A3C4E'], [1, '#2F2532']]), null);
      // 皮靴筒
      pshape(ctx, c => { c.moveTo(lx - 2, 498 + lift); c.lineTo(lx + 30, 498 + lift); c.quadraticCurveTo(lx + 34, 522 + lift, lx + 32, 534 + lift); c.lineTo(lx - 6, 534 + lift); c.quadraticCurveTo(lx - 4, 516 + lift, lx - 2, 498 + lift); },
        lgrad(ctx, lx - 4, 498, lx + 32, 534, [[0, '#8B5A38'], [0.5, '#6B4126'], [1, '#432514']]), '#2B170B', 1.8);
      pshape(ctx, c => c.roundRect(lx - 7, 529 + lift, 40, 8, 4), '#2C1A0E', null);
      pshape(ctx, c => c.roundRect(lx - 3, 495 + lift, 34, 8, 3), '#9B6844', '#4A2B16', 1.2);
      // 交叉鞋带与铜孔
      ctx.strokeStyle = '#E8C989'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const yy = 508 + lift + i * 6;
        ctx.beginPath(); ctx.moveTo(lx + 5, yy); ctx.lineTo(lx + 21, yy + 5); ctx.moveTo(lx + 21, yy); ctx.lineTo(lx + 5, yy + 5); ctx.stroke();
      }
    }

    // A 字百褶长裙
    const skirtG = lgrad(ctx, 118, 340, 266, 490, [[0, '#72627E'], [0.5, '#584964'], [1, '#3D3149']]);
    pshape(ctx, c => { c.moveTo(150, 340); c.lineTo(234, 340); c.quadraticCurveTo(256, 418, 272, 482); c.quadraticCurveTo(232, 492, 192, 490); c.quadraticCurveTo(152, 492, 112, 482); c.quadraticCurveTo(128, 418, 150, 340); }, skirtG, 'rgba(28,18,34,0.55)', 2);
    for (const [tx, bx] of [[164, 138], [184, 172], [204, 214], [222, 248]]) {
      pshape(ctx, c => { c.moveTo(tx, 346); c.lineTo(bx - 9, 484); c.lineTo(bx + 9, 485); c.closePath(); }, 'rgba(28,18,36,0.28)', null);
      ctx.strokeStyle = 'rgba(205,186,222,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx + 4, 348); ctx.lineTo(bx + 13, 482); ctx.stroke();
    }
    // 裙摆织金细边
    ctx.strokeStyle = 'rgba(216,181,106,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(116, 478); ctx.quadraticCurveTo(192, 490, 268, 478); ctx.stroke();

    // 米白亚麻衬衣与蓬松袖
    const blouseG = lgrad(ctx, 136, 236, 246, 346, [[0, '#FBF3DF'], [0.5, '#EFE2C5'], [1, '#CBB693']]);
    pshape(ctx, c => { c.moveTo(142, 238); c.quadraticCurveTo(192, 228, 242, 238); c.lineTo(234, 344); c.lineTo(150, 344); c.closePath(); }, blouseG, 'rgba(110,84,48,0.35)', 1.5);
    for (const fx of [166, 180, 204, 218]) {
      ctx.strokeStyle = 'rgba(150,118,76,0.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, 256); ctx.lineTo(fx, 334); ctx.stroke();
    }
    // 手臂与袖口
    for (const s of [-1, 1]) {
      const ax = 192 + s * 58;
      pshape(ctx, c => { c.moveTo(ax - s * 8, 238); c.bezierCurveTo(ax + s * 22, 238, ax + s * 28, 276, ax + s * 18, 304); c.lineTo(ax - s * 2, 304); c.quadraticCurveTo(ax - s * 6, 268, ax - s * 8, 238); },
        lgrad(ctx, ax - 16, 238, ax + 24, 304, [[0, '#FAF1DB'], [1, '#CBB58F']]), 'rgba(110,84,48,0.4)', 1.4);
      pshape(ctx, c => c.roundRect(ax + s * 3 - 11, 296, 22, 11, 4), '#E4D2AE', 'rgba(110,84,48,0.45)', 1.2);
      // 手腕与小手
      pshape(ctx, c => { c.moveTo(ax + s * 3 - 8, 306); c.quadraticCurveTo(ax + s * 3 - 10, 336, ax + s * 2, 344); c.quadraticCurveTo(ax + s * 12, 338, ax + s * 3 + 9, 306); },
        rgrad(ctx, ax, 312, 2, ax, 322, 24, [[0, '#F9DEC7'], [1, '#D9AC8B']]), 'rgba(130,78,50,0.35)', 1.2);
    }

    // 腰带与金扣
    pshape(ctx, c => c.roundRect(148, 336, 88, 20, 5), lgrad(ctx, 148, 336, 148, 356, [[0, '#7D4E2E'], [1, '#4E2D18']]), '#2F1A0C', 1.6);
    pshape(ctx, c => c.roundRect(178, 333, 28, 26, 5), lgrad(ctx, 178, 333, 206, 359, [[0, '#FBE49A'], [0.5, '#D5A63A'], [1, '#8F6518']]), '#4A300C', 1.8);
    pshape(ctx, c => c.roundRect(185, 339, 14, 14, 3), '#5E3A1E', '#3B210E', 1);

    // 颈部与丝巾（橘红细领巾与发饰呼应）
    pshape(ctx, c => c.roundRect(177, 196, 30, 42, 10), lgrad(ctx, 177, 196, 207, 236, [[0, '#D7A688'], [0.45, '#F2CEB1'], [1, '#E5B896']]), null);
    pshape(ctx, c => { c.moveTo(170, 228); c.quadraticCurveTo(192, 242, 214, 228); c.lineTo(208, 242); c.quadraticCurveTo(192, 252, 176, 242); c.closePath(); }, '#E0532B', '#8E260C', 1.2);

    // 披肩斗篷前襟（V 形落在肩胸，露出腰带与裙子）
    const mantleG = lgrad(ctx, 116, 224, 268, 302, [[0, cl.light], [0.45, cl.base], [1, cl.dark]]);
    pshape(ctx, c => {
      c.moveTo(124, 224);
      c.bezierCurveTo(150, 216, 170, 222, 192, 230);
      c.bezierCurveTo(214, 222, 234, 216, 260, 224);
      c.quadraticCurveTo(278, 252, 274, 278);
      c.quadraticCurveTo(232, 290, 196, 304);
      c.quadraticCurveTo(192, 306, 188, 304);
      c.quadraticCurveTo(152, 290, 110, 278);
      c.quadraticCurveTo(106, 252, 124, 224);
    }, mantleG, 'rgba(40,24,12,0.5)', 2);
    // 披肩垂褶与下摆金线绣边
    ctx.strokeStyle = cl.trim; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(112, 274); ctx.quadraticCurveTo(152, 286, 192, 301); ctx.quadraticCurveTo(232, 286, 272, 274); ctx.stroke();
    for (const fx of [136, 160, 224, 248]) {
      ctx.strokeStyle = 'rgba(20,12,6,0.22)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(192 + (fx - 192) * 0.4, 240); ctx.lineTo(fx, 280); ctx.stroke();
    }
    if (cloakId === 'cloak_gold') {
      // 鎏金斗篷胸前织金圣树纹
      ctx.strokeStyle = '#FFF3BE'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(192, 292); ctx.lineTo(192, 260); ctx.moveTo(192, 272); ctx.lineTo(180, 264); ctx.moveTo(192, 272); ctx.lineTo(204, 264); ctx.stroke();
    }
    drawCloakBrooch(ctx, cl.style, 192, 246, 11);

    // 头部：耳朵、脸型、五官（柔和厚涂体积感，无粗黑描边）
    for (const ex of [140, 244]) {
      pshape(ctx, c => c.ellipse(ex, 152, 8, 12, 0, 0, Math.PI * 2), '#EBC3A3', 'rgba(130,78,50,0.3)', 1);
      pshape(ctx, c => c.arc(ex, 161, 3, 0, Math.PI * 2), rgrad(ctx, ex - 1, 160, 0.5, ex, 161, 3.5, [[0, '#FFF3C2'], [1, '#B98A2C']]), null);
    }
    const skinG = rgrad(ctx, 174, 118, 12, 192, 148, 76, [[0, '#FCE7D3'], [0.55, '#F5D2B5'], [1, '#DDA986']]);
    pshape(ctx, c => {
      c.moveTo(192, 86);
      c.bezierCurveTo(232, 86, 240, 114, 237, 146);
      c.bezierCurveTo(235, 178, 214, 205, 192, 207);
      c.bezierCurveTo(170, 205, 149, 178, 147, 146);
      c.bezierCurveTo(144, 114, 152, 86, 192, 86);
    }, skinG, 'rgba(132,78,48,0.32)', 1.6);
    // 刘海下方柔影
    pshape(ctx, c => { c.moveTo(150, 118); c.quadraticCurveTo(192, 132, 234, 114); c.quadraticCurveTo(230, 130, 192, 134); c.quadraticCurveTo(158, 134, 150, 118); }, 'rgba(170,100,64,0.14)', null);
    // 柔腮红
    for (const bx of [163, 221]) {
      pshape(ctx, c => c.ellipse(bx, 168, 14, 8, 0, 0, Math.PI * 2), rgrad(ctx, bx, 168, 1, bx, 168, 14, [[0, 'rgba(232,118,108,0.38)'], [1, 'rgba(232,118,108,0)']]), null);
    }
    // 杏仁眼 + 琥珀瞳 + 高光
    for (const ex of [167, 217]) {
      const exg = ex + gaze;
      pshape(ctx, c => { c.moveTo(exg - 13, 150); c.quadraticCurveTo(exg, 136, exg + 13, 150); c.quadraticCurveTo(exg, 161, exg - 13, 150); }, '#FBF6EF', null);
      pshape(ctx, c => c.ellipse(exg, 149, 7.4, 8.6, 0, 0, Math.PI * 2), rgrad(ctx, exg - 2, 145, 1, exg, 149, 9, [[0, '#C98B44'], [0.45, '#8E5526'], [1, '#3E2110']]), '#3B2010', 1);
      pshape(ctx, c => c.ellipse(exg, 149, 3.4, 4.4, 0, 0, Math.PI * 2), '#221209', null);
      // 下眼睑柔和线 + 上睫毛弧线
      ctx.strokeStyle = 'rgba(130,80,52,0.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(exg - 10, 154); ctx.quadraticCurveTo(exg, 160, exg + 10, 154); ctx.stroke();
      ctx.strokeStyle = '#2C1A11'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(exg - 13.5, 150); ctx.quadraticCurveTo(exg, 135, exg + 13.5, 149); ctx.stroke();
      // 上睑柔影让眼神更温润
      ctx.strokeStyle = 'rgba(70,36,18,0.22)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(exg - 11, 147); ctx.quadraticCurveTo(exg, 140, exg + 11, 147); ctx.stroke();
      // 高光点
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(exg - 2.6, 145.5, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(exg + 3, 152, 1.4, 0, Math.PI * 2); ctx.fill();
      // 眉毛
      ctx.strokeStyle = 'rgba(112,62,34,0.72)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(exg - 11, 130); ctx.quadraticCurveTo(exg, 124, exg + 11, 129); ctx.stroke();
    }
    // 小巧鼻梁与柔唇
    ctx.strokeStyle = 'rgba(168,102,68,0.45)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(192 + gaze * 0.4, 155); ctx.quadraticCurveTo(190 + gaze * 0.6, 163, 193 + gaze * 0.5, 165); ctx.stroke();
    pshape(ctx, c => { c.moveTo(182, 181); c.quadraticCurveTo(192, 176, 202, 181); c.quadraticCurveTo(192, 188, 182, 181); }, '#C96E63', null);
    pshape(ctx, c => c.ellipse(192, 183.5, 4.5, 1.2, 0, 0, Math.PI * 2), 'rgba(255,222,214,0.6)', null);

    // 配饰：项链吊坠（画在披肩前的锁骨处）或斜挎包
    if (acc === 'acc_icicle') {
      ctx.strokeStyle = '#DCEAF2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(170, 232); ctx.quadraticCurveTo(192, 264, 214, 232); ctx.stroke();
      ctx.save(); ctx.shadowColor = 'rgba(140,230,255,0.8)'; ctx.shadowBlur = 12;
      pshape(ctx, c => { c.moveTo(192, 254); c.lineTo(203, 270); c.lineTo(192, 300); c.lineTo(181, 270); c.closePath(); }, lgrad(ctx, 181, 254, 203, 300, [[0, '#FFFFFF'], [0.4, '#BCECFA'], [1, '#62B6DA']]), '#F2FFFF', 1.4);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(192, 256); ctx.lineTo(192, 296); ctx.stroke();
    } else if (acc === 'acc_rune') {
      ctx.strokeStyle = '#C9A227'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(170, 232); ctx.quadraticCurveTo(192, 266, 214, 232); ctx.stroke();
      ctx.save(); ctx.shadowColor = 'rgba(255,210,90,0.7)'; ctx.shadowBlur = 10;
      pshape(ctx, c => { c.moveTo(192, 256); c.lineTo(208, 272); c.lineTo(192, 288); c.lineTo(176, 272); c.closePath(); }, lgrad(ctx, 176, 256, 208, 288, [[0, '#FCE99E'], [0.5, '#D4A334'], [1, '#8E6114']]), '#5A3A0C', 1.6);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#5E3B0C'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(192, 263); ctx.lineTo(192, 281); ctx.moveTo(187, 268); ctx.lineTo(197, 268); ctx.moveTo(187, 276); ctx.lineTo(197, 276); ctx.stroke();
      ctx.restore();
    }

    // 侧分蓬松刘海与橘红发带
    const hairG = lgrad(ctx, 126, 66, 262, 220, [[0, '#9C5B34'], [0.35, '#7A4223'], [1, '#44210E']]);
    pshape(ctx, c => {
      c.moveTo(134, 144);
      c.bezierCurveTo(120, 98, 146, 62, 194, 64);
      c.bezierCurveTo(240, 64, 264, 96, 252, 146);
      c.quadraticCurveTo(246, 122, 232, 112);
      c.quadraticCurveTo(206, 122, 178, 106);
      c.quadraticCurveTo(156, 112, 134, 144);
    }, hairG, 'rgba(48,24,10,0.45)', 1.6);
    // 两侧内扣垂发
    pshape(ctx, c => { c.moveTo(137, 126); c.bezierCurveTo(124, 154, 122, 192, 130, 212); c.quadraticCurveTo(142, 216, 147, 202); c.quadraticCurveTo(141, 166, 147, 134); }, hairG, 'rgba(48,24,10,0.4)', 1.4);
    pshape(ctx, c => { c.moveTo(247, 122); c.bezierCurveTo(260, 152, 262, 190, 254, 210); c.quadraticCurveTo(244, 214, 240, 200); c.quadraticCurveTo(245, 164, 238, 130); }, hairG, 'rgba(48,24,10,0.4)', 1.4);
    // 发丝高光笔触
    ctx.strokeStyle = 'rgba(220,158,102,0.58)'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(158, 82); ctx.quadraticCurveTo(184, 72, 214, 80); ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(150, 96); ctx.quadraticCurveTo(172, 88, 198, 94); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(131, 150); ctx.quadraticCurveTo(128, 180, 133, 200); ctx.stroke();

    // 橘红发带弧（压在发根上方、刘海起点上方）
    ctx.strokeStyle = lgrad(ctx, 132, 82, 252, 112, [[0, '#FF7842'], [0.5, '#E44E24'], [1, '#B83814']]); ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.ellipse(192, 104, 61, 31, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

    // 头饰
    if (hat) drawHatOil(ctx, hat);

    // 橘红发带上的醒目蝴蝶结（右耳上方）
    drawBowOil(ctx, 242, 104, 0.72);

    // 垂在肩前的栗色麻花长辫（叠在披肩与一部分刘海侧发上）
    drawBraidOil(ctx, 252 + braidShift * 0.6, 166, 266 + braidShift, 344, 8 + sway * 0.5, 1.0);

    // 皮质挎包（斜跨皮带压在胸前与辫前，挎包在右腰侧）
    if (acc === 'acc_bag') {
      ctx.save();
      ctx.strokeStyle = '#4E2E18'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(148, 248); ctx.lineTo(266, 360); ctx.stroke();
      ctx.strokeStyle = '#8F5E38'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(148, 248); ctx.lineTo(266, 360); ctx.stroke();
      ctx.setLineDash([3, 4]); ctx.strokeStyle = '#E2C089'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(146, 251); ctx.lineTo(263, 363); ctx.stroke();
      ctx.setLineDash([]);
      // 皮包身与翻盖
      pshape(ctx, c => c.roundRect(246, 352, 62, 58, 10), lgrad(ctx, 246, 352, 308, 410, [[0, '#B07547'], [0.5, '#8C5732'], [1, '#5E361B']]), '#3B2110', 2);
      pshape(ctx, c => { c.moveTo(244, 358); c.quadraticCurveTo(277, 348, 310, 358); c.lineTo(306, 382); c.quadraticCurveTo(277, 394, 248, 382); c.closePath(); }, lgrad(ctx, 244, 352, 308, 388, [[0, '#BA7E50'], [1, '#7A4928']]), '#3B2110', 1.8);
      pshape(ctx, c => c.roundRect(270, 378, 14, 16, 2), lgrad(ctx, 270, 378, 284, 394, [[0, '#FCE69A'], [1, '#B58626']]), '#4E330C', 1.4);
      ctx.restore();
    }

    // 轻微油画布纹与暖光罩染（source-atop 保持透明背景）
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = lgrad(ctx, 60, 40, 340, 540, [[0, 'rgba(255,238,198,0.08)'], [0.5, 'rgba(255,238,198,0)'], [1, 'rgba(36,20,12,0.14)']]);
    ctx.fillRect(0, 0, 384, 576);
    speckle(ctx, 70, 50, 244, 486, 23, 1100, 'rgba(255,240,200,0.07)');
    speckle(ctx, 70, 50, 244, 486, 41, 700, 'rgba(40,22,10,0.06)');
    ctx.globalCompositeOperation = 'source-over';

    ctx.restore();
  }

  // ---------- 剧情原画同款厚涂立绘（assets/hero-portrait/<color>-<down|up>.webp） ----------
  // 立绘源图 512×768：头顶 y≈18、发旋中心 x≈259（背面 x≈258）、发际线 y≈64、下巴 y≈130、领口 V 点 (258,146)、脚底 y≈749。
  const HERO_CLOAK_KEYS = { cloak_gray: 'gray', cloak_green: 'green', cloak_purple: 'purple', cloak_ice: 'ice', cloak_gold: 'gold' };
  const HERO_HAT_KEYS = { hat_wreath: 'wreath', hat_iron: 'iron', hat_crystal: 'crystal', hat_rune: 'rune' };
  const heroPortraitImgs = {};
  const heroHatImgs = {};
  const heroHDCache = new Map();
  let heroPortraitLoadPromise = null;

  function heroPortraitSrc(key) { return 'assets/hero-portrait/' + key + '.webp'; }
  function heroPortraitKey(equipped, view) {
    const cloak = HERO_CLOAK_KEYS[equipped.cloak] || 'gray';
    // 原画包含挎包和肩带，未穿戴时使用同一立绘的无包版本。
    const folder = equipped.accessory === 'acc_bag' ? '' : 'no-bag/';
    return folder + cloak + '-' + view;
  }
  function heroPortraitReady(equipped, dir) {
    const view = dir === 'up' ? 'up' : 'down';
    const image = heroPortraitImgs[heroPortraitKey(equipped, view)];
    const hat = HERO_HAT_KEYS[equipped.hat];
    const overlay = hat ? heroHatImgs[hat + '-' + view] : null;
    return !!(image?.complete && image.naturalWidth && (!hat || overlay?.complete));
  }
  function loadImgOnce(cache, key, src) {
    return new Promise(resolve => {
      if (cache[key] && cache[key].complete && cache[key].naturalWidth) return resolve(true);
      const img = new Image();
      cache[key] = img;
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    });
  }

  function preloadHeroHD() {
    if (heroPortraitLoadPromise) return heroPortraitLoadPromise;
    const jobs = [];
    for (const c of Object.values(HERO_CLOAK_KEYS)) for (const d of ['down', 'up']) {
      for (const folder of ['', 'no-bag/']) {
        const key = folder + c + '-' + d;
        jobs.push(loadImgOnce(heroPortraitImgs, key, heroPortraitSrc(key)));
      }
    }
    // AI 生成的油画风独立头饰立件（正/背各 4 个），已按颅顶偏高、收窄坐标预对齐到 512×768 透明画布。
    for (const h of Object.values(HERO_HAT_KEYS)) for (const d of ['down', 'up']) {
      jobs.push(loadImgOnce(heroHatImgs, h + '-' + d, 'assets/hero-portrait/hats/' + h + '-' + d + '.webp'));
    }
    heroPortraitLoadPromise = Promise.all(jobs).then(() => {
      heroHDCache.clear();
      try { window.dispatchEvent(new CustomEvent('sd-hero-portrait-ready')); } catch (_) {}
      return heroPortraitImgs;
    });
    return heroPortraitLoadPromise;
  }
  // 立即在后台预加载，但不阻塞首屏
  if (typeof window !== 'undefined') setTimeout(() => { preloadHeroHD(); }, 60);

  // 贴合颅顶曲线的二次贝塞尔发箍基准线：P0=(左颞) → P1=(头顶上方控制点) → P2=(右颞)
  function crownBandGeom(ctx, dir) {
    const cx = dir === 'up' ? 258 : 259;
    const p0 = [cx - 64, dir === 'up' ? 82 : 80];
    const p1 = [cx, dir === 'up' ? 28 : 27];
    const p2 = [cx + 64, dir === 'up' ? 82 : 80];
    const at = t => {
      const u = 1 - t;
      const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
      const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
      const dx = 140, dy = -114 * (1 - 2 * t);
      return { x, y, ang: Math.atan2(dy, dx) };
    };
    const strokeCurve = (style, lw, offsetY = 0) => {
      ctx.save();
      ctx.translate(0, offsetY);
      ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke();
      ctx.restore();
    };
    return { cx, p0, p1, p2, at, strokeCurve };
  }
  function withBandLocal(ctx, pt, fn) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.ang);
    fn();
    ctx.restore();
  }

  function drawPortraitHat(ctx, hat, dir) {
    const G = crownBandGeom(ctx, dir);
    const cx = G.cx;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (hat === 'hat_wreath') {
      ctx.shadowColor = 'rgba(20,12,6,0.32)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
      G.strokeCurve('#4B6431', 8);
      G.strokeCurve('#7E9E53', 3.2, -1.5);
      ctx.shadowColor = 'transparent';
      for (let i = 0; i < 21; i++) {
        const t = 0.03 + i * (0.94 / 20);
        const pt = G.at(t);
        withBandLocal(ctx, pt, () => {
          const side = i % 2 ? 1 : -1;
          ctx.save(); ctx.rotate(side * 0.62);
          pshape(ctx, c => { c.moveTo(0, 1); c.quadraticCurveTo(8, -7, 2, -20); c.quadraticCurveTo(-8, -8, 0, 1); },
            lgrad(ctx, -5, -19, 6, 1, [[0, i % 3 ? '#A9CA82' : '#8BB468'], [1, '#3C6530']]), 'rgba(38,64,28,0.65)', 0.9);
          ctx.strokeStyle = 'rgba(230,248,196,0.5)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -15); ctx.stroke();
          ctx.restore();
        });
      }
      for (const [t, col] of [[0.2, '#F4EAD2'], [0.39, '#E8B5A4'], [0.62, '#F4EAD2'], [0.81, '#E8B5A4']]) {
        const pt = G.at(t);
        withBandLocal(ctx, pt, () => {
          for (let p = 0; p < 5; p++) {
            const a = p * Math.PI * 2 / 5 - 0.3;
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.ellipse(Math.cos(a) * 3.8, -5 + Math.sin(a) * 3.8, 3.8, 2.8, a, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#D8A43A'; ctx.beginPath(); ctx.arc(0, -5, 2.1, 0, Math.PI * 2); ctx.fill();
        });
      }
    } else if (hat === 'hat_iron') {
      ctx.shadowColor = 'rgba(16,10,5,0.45)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
      G.strokeCurve(lgrad(ctx, cx - 70, 30, cx + 70, 90, [[0, '#7C8084'], [0.35, '#52565B'], [0.7, '#36393D'], [1, '#5F6368']]), 11);
      ctx.shadowColor = 'transparent';
      G.strokeCurve('rgba(32,26,22,0.65)', 1.2, -5.2);
      G.strokeCurve('rgba(32,26,22,0.65)', 1.2, 5.2);
      // 铁锈斑驳
      for (const [t, col, r] of [[0.18, 'rgba(146,66,32,0.78)', 4], [0.31, 'rgba(166,78,38,0.7)', 2.8], [0.66, 'rgba(146,66,32,0.8)', 4.4], [0.82, 'rgba(166,78,38,0.7)', 3.2]]) {
        const pt = G.at(t);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pt.x, pt.y - 1, r, 0, Math.PI * 2); ctx.fill();
      }
      // 铆钉与中央旧教团铁徽
      for (const t of [0.11, 0.26, 0.74, 0.89]) {
        const pt = G.at(t);
        withBandLocal(ctx, pt, () => {
          pshape(ctx, c => c.arc(0, 0, 2.5, 0, Math.PI * 2), rgrad(ctx, -0.8, -0.8, 0.3, 0, 0, 2.6, [[0, '#E6CF94'], [1, '#6B4D1C']]), 'rgba(36,24,10,0.8)', 0.8);
        });
      }
      const mid = G.at(0.5);
      withBandLocal(ctx, mid, () => {
        poly(ctx, [[0, -9], [7.5, 0], [0, 9], [-7.5, 0]], '#6E5A44', 1.2);
        poly(ctx, [[0, -5], [3.6, 0], [0, 5], [-3.6, 0]], '#A98F5E', 0);
      });
    } else if (hat === 'hat_crystal') {
      ctx.save();
      ctx.shadowColor = 'rgba(120,210,240,0.4)'; ctx.shadowBlur = 6;
      G.strokeCurve(lgrad(ctx, cx - 70, 30, cx + 70, 85, [[0, '#D8F2FC'], [0.5, '#8BC6DE'], [1, '#D8F2FC']]), 5.5);
      ctx.shadowBlur = 4;
      const shards = [[0.21, 23, 11], [0.35, 31, 13], [0.5, 40, 15], [0.65, 31, 13], [0.79, 23, 11]];
      for (const [t, hgt, w] of shards) {
        const pt = G.at(t);
        withBandLocal(ctx, pt, () => {
          pshape(ctx, c => { c.moveTo(-w / 2, 2); c.lineTo(-w * 0.34, -hgt * 0.48); c.lineTo(0, -hgt); c.lineTo(w * 0.34, -hgt * 0.48); c.lineTo(w / 2, 2); c.closePath(); },
            lgrad(ctx, -w / 2, -hgt, w / 2, 2, [[0, '#F4FFFF'], [0.45, '#BCE9F7'], [1, '#62ACCB']]), 'rgba(240,253,255,0.9)', 1);
          pshape(ctx, c => { c.moveTo(0, -hgt); c.lineTo(w * 0.34, -hgt * 0.48); c.lineTo(w / 2, 2); c.lineTo(w * 0.1, 2); c.closePath(); }, 'rgba(70,146,186,0.38)', null);
          line(ctx, [[0, -hgt + 4], [-1, -3]], 'rgba(255,255,255,0.85)', 1.2);
        });
      }
      ctx.restore();
    } else if (hat === 'hat_rune') {
      ctx.save();
      G.strokeCurve(lgrad(ctx, cx - 70, 30, cx + 70, 85, [[0, '#F3DC94'], [0.5, '#BA8C2E'], [1, '#EBCB72']]), 6);
      for (let i = 0; i < 13; i++) {
        const pt = G.at(0.08 + i * 0.07);
        ctx.fillStyle = i % 2 ? '#EED9FF' : '#FFF3C4';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.3, 0, Math.PI * 2); ctx.fill();
      }
      const spires = [[0.29, 20], [0.5, 28], [0.71, 20]];
      for (const [t, hgt] of spires) {
        const pt = G.at(t);
        withBandLocal(ctx, pt, () => {
          ctx.shadowColor = 'rgba(170,120,255,0.45)'; ctx.shadowBlur = 7;
          poly(ctx, [[-6.5, 1], [0, -hgt], [6.5, 1]], lgrad(ctx, -6.5, -hgt, 6.5, 1, [[0, '#FFF0B8'], [1, '#B07E22']]), '#6E4D14', 0.9);
          const oy = -hgt - 4.5;
          ctx.shadowBlur = 6;
          poly(ctx, [[0, oy - 5.5], [4.5, oy], [0, oy + 5.5], [-4.5, oy]], rgrad(ctx, -1.5, oy - 1.5, 0.4, 0, oy, 6, [[0, '#FDF4FF'], [0.45, '#BE95F0'], [1, '#6B43A8']]), '#F8E4A4', 0.9);
          ctx.shadowBlur = 0;
        });
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPortraitAcc(ctx, acc, dir) {
    if (!acc) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (dir !== 'up' && (acc === 'acc_icicle' || acc === 'acc_rune')) {
      // 细链挂在锁骨处、垂于披风前襟上
      ctx.strokeStyle = 'rgba(30,20,10,0.35)'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(228, 135); ctx.quadraticCurveTo(259, 158, 290, 135); ctx.stroke();
      ctx.strokeStyle = acc === 'acc_icicle' ? '#DCEAF0' : '#D8B254'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(228, 134); ctx.quadraticCurveTo(259, 157, 290, 134); ctx.stroke();
      if (acc === 'acc_icicle') {
        ctx.shadowColor = 'rgba(150,230,255,0.6)'; ctx.shadowBlur = 8;
        pshape(ctx, c => { c.moveTo(259, 148); c.lineTo(268, 157); c.lineTo(261, 177); c.lineTo(257, 180); c.lineTo(251, 157); c.closePath(); },
          lgrad(ctx, 251, 150, 268, 178, [[0, '#FFFFFF'], [0.5, '#C2EBF8'], [1, '#63B4D6']]), 'rgba(240,253,255,0.95)', 1.2);
        ctx.shadowBlur = 0;
        line(ctx, [[257, 153], [257.5, 173]], 'rgba(255,255,255,0.85)', 1.2);
      } else {
        ctx.shadowColor = 'rgba(240,196,80,0.55)'; ctx.shadowBlur = 8;
        pshape(ctx, c => { c.moveTo(259, 149); c.lineTo(270, 160); c.lineTo(259, 172); c.lineTo(248, 160); c.closePath(); },
          lgrad(ctx, 248, 149, 270, 172, [[0, '#FBE8A2'], [0.55, '#C99A2E'], [1, '#8A6314']]), '#5C3E10', 1.3);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#FFF3C2'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(256, 157); ctx.lineTo(262, 160); ctx.lineTo(256, 163); ctx.moveTo(259, 154); ctx.lineTo(259, 166); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 高清立绘：剧情原画同一张脸与画风的透明油画立绘 + 头饰/配饰叠加；画布 32*scale × 48*scale
  function drawHeroHD(outfitIds, dir = 'down', frame = 0, scale = 8) {
    outfitIds = outfitIds || {};
    const vdir = (dir === 'up') ? 'up' : 'down';
    const portraitKey = heroPortraitKey(outfitIds, vdir);
    const hat = outfitIds.hat || '';
    const acc = outfitIds.accessory || '';
    const img = heroPortraitImgs[portraitKey];
    const loaded = !!(img?.complete && img.naturalWidth);
    const ck = `${portraitKey}|${hat}|${acc}|${scale}|${loaded}`;
    if (heroHDCache.has(ck)) return heroHDCache.get(ck);

    const { c, ctx } = canvas(32 * scale, 48 * scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (loaded) {
      // 柔和落地投影
      ctx.save();
      ctx.fillStyle = 'rgba(18,12,6,0.18)';
      ctx.beginPath(); ctx.ellipse(c.width * 0.5, c.height * 0.972, c.width * 0.17, c.height * 0.012, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.drawImage(img, 0, 0, c.width, c.height);
      // 头饰使用 AI 生成的厚涂油画立件（与底图同为 512×768 对齐坐标），直接等比叠画，自带发顶接触阴影。
      const hatKey = HERO_HAT_KEYS[hat];
      const hatImg = hatKey ? heroHatImgs[hatKey + '-' + vdir] : null;
      if (hatImg && hatImg.complete && hatImg.naturalWidth > 0) {
        ctx.drawImage(hatImg, 0, 0, c.width, c.height);
      }
      if (acc === 'acc_icicle' || acc === 'acc_rune') {
        ctx.save();
        ctx.scale(c.width / 512, c.height / 768);
        drawPortraitAcc(ctx, acc, vdir);
        ctx.restore();
      }
    } else {
      // 立绘尚未载入完成时的兜底（preloadHeroHD 完成后会清空缓存并触发界面重绘）
      ctx.save();
      ctx.scale(c.width / 384, c.height / 576);
      paintHeroOil(ctx, outfitIds, vdir, 0);
      ctx.restore();
    }
    heroHDCache.set(ck, c);
    return c;
  }

  function shadeColor(hex, amt) {
    if (!hex || hex[0] !== '#' || hex.length < 7) return hex || '#888888';
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, (n >> 16) + amt));
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
    const b = Math.min(255, Math.max(0, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ---------- 锈湖式角色部件：细长身体、椭圆长脸、白眼球小黑瞳直视镜头的眼睛、长鼻、薄唇 ----------
  const npcCache = {};
  const POINT_STYLE = {
    m1_clerk: 'clerk', m1_warden: 'guard', m1_traveler: 'traveler', m1_groom: 'groom', m1_merchant: 'merchant',
    m1_register: 'desk_book', m1_stones: 'stone_plaque', m1_echo: 'wall_echo',
    m2_lampkeeper: 'lampkeeper', m2_elder: 'elder', m2_kid: 'kid', m2_deer: 'deer', m2_spirit: 'wisp_green',
    m2_stone: 'stone_glow', m2_signpost: 'signpost', m2_stream: 'stream_stone', m2_echo: 'echo_stone',
    m3_skeleton: 'skeleton', m3_scribe: 'scribe', m3_prisoner: 'prisoner', m3_guard: 'skel_guard', m3_wraith: 'wraith', m3_cache: 'cache',
    m3_ambig: 'ambig_door', m3_tablet: 'twisted_tablet', m3_insc: 'pillar_1', m3_well: 'well',
    m4_gatekeeper: 'golem', m4_iceranger: 'ranger', m4_pilgrim: 'pilgrim', m4_crystals: 'wisp_ice',
    m4_insc: 'ice_rune_slab', m4_reflection: 'mirror_ice', m4_mech: 'bridge_mech', m4_vane: 'vane', m4_pillar_echo: 'ice_pillar',
    m5_scribe: 'scribe_mute', m5_west: 'light_spirit', m5_east: 'east_stele', m5_armored: 'armored_wraith',
    m5_oldwoman: 'oldwoman', m5_phantom: 'phantom', m5_keeper: 'keeper',
    m5_core: 'core_slab', m5_whisper: 'whisper_pillar', m5_stele: 'broken_stele', m5_stairs: 'stairs_totem',
  };

  // 通用锈湖人物：o = { coat, w, h, hair, bald, skin, eye, mouth, hood, hat, scarf, glasses, beard, wrinkles }
  function rlFigure(ctx, cx, top, o = {}) {
    const coat = o.coat || '#4E4336', w = o.w || 19, h = o.h || 19;
    const skin = o.skin || SKIN;
    // 毛毯裹住坐姿角色的双脚。
    if (h > 6) {
      line(ctx, [[cx - 4, top + h - 1], [cx - 4.5, 48]], INK, 3.4);
      line(ctx, [[cx + 4, top + h - 1], [cx + 4.5, 48]], INK, 3.4);
      oval(ctx, cx - 4.5, 48.2, 2.9, 1.7, '#241B14', 1.1);
      oval(ctx, cx + 4.5, 48.2, 2.9, 1.7, '#241B14', 1.1);
    }
    // 大衣/长袍
    poly(ctx, [[cx - w * 0.42, top], [cx + w * 0.42, top], [cx + w * 0.56, top + h], [cx - w * 0.56, top + h]], coat, 1.7);
    if(h>6) {
      poly(ctx,[[cx+w*.31,top+2],[cx+w*.5,top+h-1],[cx+w*.21,top+h-1]],'#1c0e133b',0);
      line(ctx,[[cx-w*.46,top+h-1.7],[cx+w*.46,top+h-1.7]],'#fff0b56b',.48);
      line(ctx,[[cx-.5,top+5],[cx-.5,top+h-1]],shadeColor(coat,-30),.62);
      for(const side of [-1,1]){
        const edge=cx+side*w*.31;
        line(ctx,[[edge,top+2],[edge-side,top+5],[cx+side*3,top+7],[cx,top+4]],'#dfc79188',.55);
        line(ctx,[[cx+side*4,47],[cx+side*5.7,47]],'#bd9777',.56);
      }
    }
    // 衣领 V 与纽扣
    line(ctx, [[cx - 3, top + 0.5], [cx, top + 4.5], [cx + 3, top + 0.5]], INK, 1.2);
    for (let y=7; y<h-2; y+=4) oval(ctx,cx+1.3,top+y,.73,.73,'#c49f5f',.52);
    // 细手臂
    poly(ctx, [[cx - w * 0.42, top + 1.5], [cx - w * 0.62, top + h * 0.62], [cx - w * 0.44, top + h * 0.66], [cx - w * 0.32, top + 4]], shadeColor(coat, -12), 1.4);
    poly(ctx, [[cx + w * 0.42, top + 1.5], [cx + w * 0.62, top + h * 0.62], [cx + w * 0.44, top + h * 0.66], [cx + w * 0.32, top + 4]], shadeColor(coat, -12), 1.4);
    oval(ctx, cx - w * 0.53, top + h * 0.65, 1.7, 2, skin, 1.2);
    oval(ctx, cx + w * 0.53, top + h * 0.65, 1.7, 2, skin, 1.2);

    const cy = top - 7;
    // 兜帽外层
    if (o.hood) {
      poly(ctx, [[cx - 9.5, cy + 6], [cx - 9.8, cy - 4], [cx - 5, cy - 11], [cx + 5, cy - 11], [cx + 9.8, cy - 4], [cx + 9.5, cy + 6], [cx + 7, top + 3], [cx - 7, top + 3]], o.hood, 1.7);
    }
    // 椭圆长脸
    oval(ctx, cx, cy, 7, 9.2, skin, 1.7);
    if (o.hood) oval(ctx, cx, cy, 5.6, 7.8, o.hoodFace || skin, 0); // 帽檐阴影内衬

    ctx.save(); oval(ctx,cx,cy,6.5,8.6, null,0); ctx.clip();
    const wash=ctx.createLinearGradient(cx-5,cy-3,cx+6,cy);
    wash.addColorStop(0,'#fff2c62e');wash.addColorStop(.6,'#823e3005');wash.addColorStop(1,'#4b211751');
    px(ctx,cx-7,cy-9,14,18,wash);ctx.restore();
    // 发型
    const hairCol = o.hair || '#4A3828';
    if (o.bald) {
      oval(ctx, cx - 6.5, cy - 1, 2, 3.5, hairCol, 1.1);
      oval(ctx, cx + 6.5, cy - 1, 2, 3.5, hairCol, 1.1);
    } else if (o.hair === 'long') {
      poly(ctx, [[cx - 7.5, cy - 4], [cx, cy - 10.5], [cx + 7.5, cy - 4], [cx + 8, cy + 10], [cx + 5, cy + 10], [cx + 5.5, cy - 3], [cx - 5.5, cy - 3], [cx - 5, cy + 10], [cx - 8, cy + 10]], '#2E2420', 1.4);
    } else {
      poly(ctx, [[cx - 7.3, cy + 1], [cx - 7, cy - 5.5], [cx - 3, cy - 10.2], [cx + 4, cy - 10], [cx + 7.4, cy - 5], [cx + 7.3, cy + 0.5], [cx + 3, cy - 4], [cx - 4, cy - 3.5]], hairCol, 1.4);
    }

    // 眼睛
    const ey = cy - 0.5;
    if (o.eyeStyle === 'blackHoles') {
      oval(ctx, cx - 3, ey, 1.7, 2.5, '#14100D', 0);
      oval(ctx, cx + 3, ey, 1.7, 2.5, '#14100D', 0);
    } else if (o.eyeStyle === 'closed') {
      line(ctx, [[cx - 4.5, ey], [cx - 1.6, ey + 0.4]], INK, 1.2);
      line(ctx, [[cx + 1.6, ey + 0.4], [cx + 4.5, ey]], INK, 1.2);
    } else {
      oval(ctx, cx - 3, ey, 2.05, 2.45, '#F6F2E9', 0.95);
      oval(ctx, cx + 3, ey, 2.05, 2.45, '#F6F2E9', 0.95);
      oval(ctx, cx - 3, ey + 0.15, 0.85, 1.05, '#17110C', 0);
      oval(ctx, cx + 3, ey + 0.15, 0.85, 1.05, '#17110C', 0);
    }
    for(const s of [-1,1]){
      const ex=cx+s*3;
      if(!o.bald&&!o.hood) curve(ctx,[ex,cy-8.6],[ex+s*2,cy-7],[ex+s*2.8,cy-4.2],'#fff3df4d',.48);
      if(!o.eyeStyle||o.eyeStyle==='stare'){
        oval(ctx,ex-.24,ey-.25,.24,.25,'#fff6d4',0);
        curve(ctx,[ex-1.6,ey+2.4],[ex,ey+3.5],[ex+1.5,ey+2.4],'#754e415e',.48);
      }
    }
    // 眉毛
    line(ctx, [[cx - 4.8, ey - 3.6], [cx - 1.4, ey - 3.1]], o.greyBrow ? '#CFC8BA' : INK, o.greyBrow ? 1.6 : 1.1);
    line(ctx, [[cx + 1.4, ey - 3.1], [cx + 4.8, ey - 3.6]], o.greyBrow ? '#CFC8BA' : INK, o.greyBrow ? 1.6 : 1.1);
    // 锈湖式长鼻线
    line(ctx, [[cx, ey + 0.8], [cx - 0.9, cy + 3.4], [cx + 0.8, cy + 3.6]], INK, 1.2);

    // 皱纹细节
    if (o.wrinkles) {
      line(ctx, [[cx - 2.2, cy - 5.5], [cx + 2.2, cy - 5.5]], 'rgba(60,40,25,0.45)', 0.8);
      line(ctx, [[cx - 2, cy - 4.5], [cx + 2, cy - 4.5]], 'rgba(60,40,25,0.4)', 0.8);
      line(ctx, [[cx - 5.5, ey + 2.4], [cx - 4, ey + 2.8]], 'rgba(60,40,25,0.4)', 0.8);
      line(ctx, [[cx + 4, ey + 2.8], [cx + 5.5, ey + 2.4]], 'rgba(60,40,25,0.4)', 0.8);
    }
    // 嘴与围巾与胡须
    if (!o.scarf && !o.beard) line(ctx, [[cx - 2.3, cy + 5.6], [cx + 2.3, cy + 5.6]], INK, 1.1);
    if (o.scarf) {
      poly(ctx, [[cx - 7.2, cy + 2.6], [cx + 7.2, cy + 2.6], [cx + 8.4, top + 3.5], [cx - 8.4, top + 3.5]], o.scarf, 1.5);
      line(ctx, [[cx - 5, cy + 5.5], [cx + 5, cy + 5.2]], shadeColor(o.scarf, -30), 1);
    }
    if (o.beard) {
      poly(ctx, [[cx - 5.6, cy + 2.6], [cx + 5.6, cy + 2.6], [cx + 4.5, cy + 8], [cx, cy + (o.longBeard ? 14.5 : 10)], [cx - 4.5, cy + 8]], o.beard, 1.3);
      line(ctx, [[cx - 2, cy + 5], [cx - 0.8, cy + (o.longBeard ? 12 : 8)]], 'rgba(70,60,50,0.45)', 0.9);
      line(ctx, [[cx + 2, cy + 5], [cx + 1, cy + (o.longBeard ? 11 : 7.5)]], 'rgba(70,60,50,0.45)', 0.9);
    }
    if(o.beard){
      for(const dx of [-3.6,0,3.6]) line(ctx,[[cx+dx,cy+4],[cx+dx*.65,cy+8]],'#fff7db99',.63);
    }
    if(o.scarf) {
      curve(ctx,[cx-6,cy+7],[cx-1,cy+9],[cx+6,cy+6],'#ffddae88',.6);
      for(let i=-6;i<7;i+=2)line(ctx,[[cx+i,top+1],[cx+i+.6,top+2]],'#eaae6f',.55);
    }
    // 帽子
    if (o.hat === 'flatcap') {
      poly(ctx, [[cx - 7.5, cy - 5.5], [cx - 5, cy - 10], [cx + 5, cy - 10], [cx + 7.8, cy - 5.2], [cx + 1, cy - 5]], '#3D2D20', 1.4);
    } else if (o.hat === 'brim') {
      oval(ctx, cx, cy - 7, 10, 2.2, '#231C16', 1.4);
      poly(ctx, [[cx - 5.5, cy - 7], [cx - 4.5, cy - 14], [cx + 4.5, cy - 14], [cx + 5.5, cy - 7]], '#2C231C', 1.4);
    } else if (o.hat === 'trap') {
      poly(ctx, [[cx - 7.8, cy - 3], [cx - 7, cy - 10], [cx + 7, cy - 10], [cx + 7.8, cy - 3]], '#7E5D3B', 1.4);
      box(ctx, cx - 8.4, cy - 3.5, 3.5, 7, '#8E6B46', 1.1);
      box(ctx, cx + 4.9, cy - 3.5, 3.5, 7, '#8E6B46', 1.1);
    }
    if (o.glasses) {
      for(const s of [-1,1])line(ctx,[[cx+s*3-1.8,ey-.2],[cx+s*3-.3,ey-1.9]],'#fff8cb',.68);
      oval(ctx, cx - 3, ey, 2.9, 2.9, null, 1);
      oval(ctx, cx + 3, ey, 2.9, 2.9, null, 1);
      line(ctx, [[cx - 0.1, ey], [cx + 0.1, ey]], INK, 1);
    }
    return { cx, cy, top };
  }

  function runeStrokes(ctx, x, y, w, col) {
    line(ctx, [[x, y], [x + w, y]], col || INK, 1.4);
    line(ctx, [[x + 2, y + 4], [x + w - 3, y + 4]], col || INK, 1.4);
    line(ctx, [[x + w / 2, y - 2], [x + w / 2, y + 6]], col || INK, 1.3);
  }

  function drawNPCSprite(style, frame = 0) {
    const { c, ctx } = canvas(48*4, 56*4);
    ctx.scale(4,4);
    const bob = frame % 2 === 1 ? -0.8 : 0;

    switch (style) {
      case 'clerk': {
        shadow(ctx, 24, 49, 21, 4);
        rlFigure(ctx, 24, 21 + bob, { coat: '#5B5042', bald: true, hair: '#C8C1B2', greyBrow: true, beard: '#E4DFD3', longBeard: true, glasses: true, wrinkles: true, h: 15 });
        // 柜台
        box(ctx, 3, 35, 42, 14, '#6C4B30', 1.8);
        box(ctx, 6, 37.5, 15, 9, '#7B5638', 1.1);
        box(ctx, 24, 37.5, 18, 9, '#7B5638', 1.1);
        box(ctx, 1.5, 32.5, 45, 4, '#8E6843', 1.8);
        // 摊开的登记簿与羽毛笔
        poly(ctx, [[14, 31.5], [24, 29.5], [24, 33], [14, 34.5]], '#EFE5CC', 1.1);
        poly(ctx, [[24, 29.5], [34, 31.5], [34, 34.5], [24, 33]], '#E5D8B8', 1.1);
        line(ctx, [[31, 32], [35, 20]], INK, 1.4);
        poly(ctx, [[35, 20], [38, 17], [37, 24], [33, 27]], '#F2ECE0', 1);
        break;
      }
      case 'guard': {
        shadow(ctx, 23, 49, 15, 4);
        rlFigure(ctx, 22, 20 + bob, { coat: '#644A33', skin: SKIN, beard: '#D8D2C4', longBeard: true, hair: '#C8C2B4', greyBrow: true, wrinkles: true, w: 20 });
        // 铁肩甲
        rbox(ctx, 10, 19 + bob, 9, 5, 2, '#8A8D8E', 1.4);
        rbox(ctx, 25, 19 + bob, 9, 5, 2, '#8A8D8E', 1.4);
        // 无头长木杆
        box(ctx, 37, 5, 3.4, 44, '#7A5938', 1.5);
        line(ctx, [[36.5, 13], [41, 13]], INK, 2);
        break;
      }
      case 'traveler': {
        shadow(ctx, 24, 49, 15, 4);
        rlFigure(ctx, 24, 20 + bob, { coat: '#475443', hair: '#3A2E25', scarf: RUST, w: 20, eyeStyle: 'stare' });
        line(ctx, [[18, 11 + bob], [23, 10 + bob]], INK, 1.2); // 压低帽檐感的刘海
        break;
      }
      case 'groom': {
        shadow(ctx, 24, 49, 15, 4);
        rlFigure(ctx, 23, 20 + bob, { coat: '#8B6943', hair: '#5B3E28', hat: 'flatcap', w: 20 });
        // 皮围裙
        poly(ctx, [[18, 24 + bob], [28, 24 + bob], [30, 40], [16, 40]], '#6B482D', 1.5);
        line(ctx, [[19, 24 + bob], [21, 20 + bob]], INK, 1.3);
        line(ctx, [[27, 24 + bob], [25, 20 + bob]], INK, 1.3);
        box(ctx, 33, 12, 3, 37, '#7A5836', 1.3); // 木棍
        break;
      }
      case 'merchant': {
        shadow(ctx, 24, 49, 20, 4);
        rlFigure(ctx, 24, 22 + bob, { coat: '#3B322B', hood: '#2D251F', hoodFace: '#C9A889', eyeStyle: 'stare', w: 19 });
        // 放大白眼球的诡诞感
        oval(ctx, 21, 14.5 + bob, 2.3, 2.7, '#FAF6EC', 1);
        oval(ctx, 27, 14.5 + bob, 2.3, 2.7, '#FAF6EC', 1);
        oval(ctx, 21, 14.7 + bob, 0.8, 0.9, '#110D0A', 0); oval(ctx, 27, 14.7 + bob, 0.8, 0.9, '#110D0A', 0);
        // 摊位木箱
        box(ctx, 4, 38, 40, 11, '#5E422B', 1.8);
        line(ctx, [[4, 43.5], [44, 43.5]], INK, 1.1);
        rbox(ctx, 9, 31, 7, 7, 1.5, '#7E8B72', 1.2); // 瓶罐
        rbox(ctx, 30, 33, 9, 5, 0.8, '#7C3B2E', 1.2);
        break;
      }
      case 'lampkeeper': {
        shadow(ctx, 22, 49, 15, 4);
        rlFigure(ctx, 21, 20 + bob, { coat: '#7C633E', bald: true, hair: '#D5CFC1', greyBrow: true, beard: '#D8D2C4', glasses: true, wrinkles: true });
        // 手提黄铜灯
        box(ctx, 34, 22, 2.2, 18, '#7A5C2A', 1.1);
        curve(ctx, [35, 23], [36, 30], [36, 33], INK, 1.4);
        poly(ctx, [[32, 35], [40, 35], [41, 45], [31, 45]], '#C9A34B', 1.4);
        box(ctx, 33.5, 36.5, 5, 7, '#FFE49A', 1.1);
        poly(ctx, [[34, 37], [38, 37], [38, 43], [34, 43]], 'rgba(255,235,160,0.45)', 0);
        break;
      }
      case 'elder': {
        shadow(ctx, 24, 49, 19, 4);
        // 厚毛毯裹身
        poly(ctx, [[11, 28 + bob], [37, 28 + bob], [40, 48], [8, 48]], '#7E5E3E', 1.8);
        for (let yy = 32; yy < 46; yy += 4) line(ctx, [[10, yy], [38, yy]], 'rgba(40,25,12,0.32)', 1);
        rlFigure(ctx, 24, 23 + bob, { coat: '#7E5E3E', h: 5, w: 16, bald: true, hair: '#BDB5A6', greyBrow: true, beard: '#C4BCAE', wrinkles: true });
        // 断弦短弓
        curve(ctx, [9, 27], [24, 21], [38, 28], '#5A3B22', 2.8);
        line(ctx, [[10, 27], [23, 24]], '#B8A88C', 1);
        break;
      }
      case 'kid': {
        shadow(ctx, 24, 49, 18, 4);
        // 大柴篓
        poly(ctx, [[8, 30 + bob], [40, 30 + bob], [37, 48], [11, 48]], '#9C7443', 1.7);
        for (let yy = 34; yy < 46; yy += 4) line(ctx, [[9.5, yy], [38.5, yy]], '#5E4123', 1);
        for (let xx = 14; xx < 38; xx += 6) line(ctx, [[xx, 31], [xx + 1, 47]], '#5E4123', 1);
        // 几根木柴
        oval(ctx, 15, 30 + bob, 3, 4, '#6B4B2C', 1.2); oval(ctx, 24, 28.5 + bob, 3.2, 4.5, '#7D5836', 1.2); oval(ctx, 33, 30 + bob, 3, 4, '#5B3E24', 1.2);
        // 探出的冻红小脸
        oval(ctx, 24, 24 + bob, 5.5, 6.5, '#E4B092', 1.5);
        poly(ctx, [[18, 22 + bob], [20, 17 + bob], [27, 17 + bob], [30, 22 + bob], [25, 20.5 + bob], [21, 21.5 + bob]], '#523724', 1.3);
        oval(ctx, 22, 24 + bob, 1.5, 1.8, '#FAF5EC', 0.8); oval(ctx, 26.5, 24 + bob, 1.5, 1.8, '#FAF5EC', 0.8);
        oval(ctx, 22, 24 + bob, 0.7, 0.8, '#1A120C', 0); oval(ctx, 26.5, 24 + bob, 0.7, 0.8, '#1A120C', 0);
        oval(ctx, 24.2, 26.8 + bob, 1.6, 1.4, '#D9503C', 0.9);
        poly(ctx, [[18, 29 + bob], [30, 29 + bob], [31, 33 + bob], [17, 33 + bob]], '#647C8C', 1.3);
        break;
      }
      case 'deer': {
        shadow(ctx, 23, 49, 20, 4);
        poly(ctx,[[9,25+bob],[4,21+bob],[5,26+bob],[10,29+bob]],'#cba66c',.9);
        // 躯干与细腿
        for (const lx of [11, 15.5, 27, 31]) {
          poly(ctx, [[lx - 1.2, 32], [lx + 1.2, 32], [lx + 0.6, 48], [lx - 0.6, 48]], '#5E432B', 1.3);
        }
        oval(ctx, 21, 28 + bob, 13.5, 7.5, '#876442', 1.7);
        for (const [x,y] of [[12,27],[15,25],[17,28],[20,24],[22,27],[25,25]])oval(ctx,x,y+bob,.92,.68,'#eed8a9',0);
        curve(ctx,[11,31+bob],[18,36+bob],[29,32+bob],'#c09466',1.25);
        // 颈与头
        poly(ctx, [[27, 26 + bob], [31, 14 + bob], [38, 17 + bob], [37, 29 + bob]], '#876442', 1.6);
        poly(ctx, [[29, 14 + bob], [37, 11 + bob], [45, 19 + bob], [43, 23 + bob], [34, 22 + bob]], '#96704A', 1.6);
        oval(ctx, 43, 20.5 + bob, 1.8, 1.5, '#2B1D14', 1);
        // 大而湿润的黑眼睛
        oval(ctx, 35.5, 16.5 + bob, 2, 2.2, '#14100C', 1);
        oval(ctx, 36, 15.9 + bob, 0.65, 0.65, '#F5EFE4', 0);
        // 耳
        poly(ctx, [[31, 13 + bob], [27, 9 + bob], [32, 10 + bob]], '#876442', 1.2);
        // 分枝鹿角
        ctx.save(); ctx.translate(0,2);
        for(const branch of [
          [[31,12+bob],[28,3+bob],[24,1+bob]],[[28,5+bob],[22,5+bob]],
          [[37,11+bob],[39,2+bob],[43,1+bob]],[[38.5,5+bob],[44,5+bob]]
        ]) line(ctx,branch,INK,3.9);
        line(ctx, [[31, 12 + bob], [28, 3 + bob], [24, 1 + bob]], '#E2D6BC', 3.2);
        line(ctx, [[28, 5 + bob], [22, 5 + bob]], '#E2D6BC', 2.6);
        line(ctx, [[37, 11 + bob], [39, 2 + bob], [43, 1 + bob]], '#E2D6BC', 3.2);
        line(ctx, [[38.5, 5 + bob], [44, 5 + bob]], '#E2D6BC', 2.6);
        ctx.restore();
        // 苔衣
        oval(ctx, 24, 7 + bob, 3, 2, '#667F4B', 1); oval(ctx, 41, 8 + bob, 2.6, 1.8, '#789358', 1);
        line(ctx, [[24, 9 + bob], [23, 13 + bob]], '#4E6838', 1.2);
        break;
      }
      case 'wisp_green':
      case 'wisp_ice': {
        const isG = style === 'wisp_green';
        const body = isG ? '#A9C49A' : '#C2DCE2', aura = isG ? 'rgba(169,196,154,0.20)' : 'rgba(194,220,226,0.22)';
        const rg = ctx.createRadialGradient(24, 26, 4, 24, 26, 22);
        rg.addColorStop(0, aura); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 48, 56);
        // 幽灵般的水滴魂体 + 空心黑眼
        poly(ctx, [[24, 10 + bob], [33, 20 + bob], [32, 32 + bob], [28, 44 + bob], [24, 39 + bob], [20, 44 + bob], [16, 32 + bob], [15, 20 + bob]], body, 1.6);
        oval(ctx, 20.5, 23 + bob, 2.1, 3, '#1E2A22', 0);
        oval(ctx, 27.5, 23 + bob, 2.1, 3, '#1E2A22', 0);
        oval(ctx, 24, 29.5 + bob, 1.4, 1.8, '#1E2A22', 0);
        // 小叶翼
        poly(ctx, [[16, 22 + bob], [9, 17 + bob], [11, 26 + bob]], body, 1.3);
        poly(ctx, [[32, 22 + bob], [39, 17 + bob], [37, 26 + bob]], body, 1.3);
        break;
      }
      case 'skeleton': {
        shadow(ctx, 24, 49, 14, 3.5);
        // 肋骨外侧先铺墨线，浅底图鉴中同样能看清骨架。
        line(ctx,[[24,25+bob],[24,44]],INK,4.4);
        for(let i=0;i<4;i++)for(const s of [-1,1]){
          const y=27+i*3.5+bob;
          curve(ctx,[24,y],[24+s*10,y-1],[24+s*9,y+3],INK,3.55);
        }
        line(ctx, [[24, 25 + bob], [24, 44]], '#CFC7B2', 3);
        for (let i = 0; i < 4; i++) {
          curve(ctx, [24, 27 + i * 3.5 + bob], [14, 26 + i * 3.5 + bob], [15, 30 + i * 3.5 + bob], '#DDD5C2', 2.4);
          curve(ctx, [24, 27 + i * 3.5 + bob], [34, 26 + i * 3.5 + bob], [33, 30 + i * 3.5 + bob], '#DDD5C2', 2.4);
        }
        poly(ctx, [[16, 42], [32, 42], [29, 47], [19, 47]], '#CFC7B2', 1.5);
        line(ctx, [[19, 47], [19, 49]], BONE, 2.5); line(ctx, [[29, 47], [29, 49]], BONE, 2.5);
        // 骷髅头
        oval(ctx, 24, 16 + bob, 8, 8.5, BONE, 1.7);
        box(ctx, 20, 21 + bob, 8, 4, BONE, 1.3);
        oval(ctx, 20.8, 16.5 + bob, 2.4, 2.7, '#191411', 0);
        oval(ctx, 27.2, 16.5 + bob, 2.4, 2.7, '#191411', 0);
        oval(ctx, 20.8, 16.8 + bob, 0.6, 0.6, '#7FA6B0', 0); oval(ctx, 27.2, 16.8 + bob, 0.6, 0.6, '#7FA6B0', 0);
        poly(ctx, [[24, 19 + bob], [22.8, 21.5 + bob], [25.2, 21.5 + bob]], '#191411', 0);
        for (let tx = 21.5; tx <= 26.5; tx += 1.6) line(ctx, [[tx, 22.5 + bob], [tx, 24.5 + bob]], INK, 0.8);
        // 铁链
        for (let cy = 28; cy < 49; cy += 5) oval(ctx, 11, cy, 2, 3, null, 1.3);
        break;
      }
      case 'scribe':
      case 'scribe_mute': {
        shadow(ctx, 24, 49, 15, 4);
        const mute = style === 'scribe_mute';
        rlFigure(ctx, 24, 20 + bob, { coat: mute ? '#6B5C46' : '#373A3E', hair: mute ? '#6B5B47' : '#C9C6BC', skin: SKIN_PALE, greyBrow: true });
        if (mute) {
          poly(ctx, [[15, 19 + bob], [33, 19 + bob], [33, 25 + bob], [15, 25 + bob]], '#C8BBA0', 1.4);
          line(ctx, [[18, 20 + bob], [30, 24 + bob]], 'rgba(60,45,28,0.4)', 0.9);
        } else {
          // 怀中的手稿与笔
          poly(ctx, [[13, 28 + bob], [34, 26 + bob], [35, 40 + bob], [14, 41 + bob]], '#EDE3CA', 1.5);
          for (let yy = 30; yy < 38; yy += 2.5) line(ctx, [[16, yy + bob], [31, yy - 1 + bob]], '#5B4B38', 0.9);
          line(ctx, [[30, 33 + bob], [36, 22 + bob]], INK, 1.5);
        }
        break;
      }
      case 'prisoner': {
        shadow(ctx, 24, 49, 15, 4);
        rlFigure(ctx, 24, 25 + bob, { coat: '#5B5348', hair: '#3F362D', skin: '#CDB196', w: 20, h: 14, eyeStyle: 'stare' });
        // 乱发遮额
        poly(ctx, [[17, 12 + bob], [24, 9 + bob], [31, 12 + bob], [28, 16 + bob], [22, 14 + bob], [19, 17 + bob]], '#3F362D', 1.2);
        // 铁镣铐与锁链
        oval(ctx, 13, 36 + bob, 2.6, 2.4, '#7A7D80', 1.3);
        oval(ctx, 35, 36 + bob, 2.6, 2.4, '#7A7D80', 1.3);
        for (let i = 0; i < 3; i++) oval(ctx, 17 + i * 4, 39 + (i % 2) * 1.5, 2, 1.5, null, 1.1);
        line(ctx, [[36, 38], [37, 49]], '#6B6E72', 2.4);
        break;
      }
      case 'skel_guard': {
        shadow(ctx, 22, 49, 16, 4);
        rlFigure(ctx, 21, 20 + bob, { coat: '#4A5058', eyeStyle: 'blackHoles', skin: '#6A737C' });
        // 铁胸甲与肩甲
        poly(ctx, [[12, 22 + bob], [30, 22 + bob], [31, 37 + bob], [11, 37 + bob]], '#585F68', 1.6);
        line(ctx, [[14, 27 + bob], [28, 27 + bob]], '#363B42', 1.2);
        // 壶形铁盔 + 眼缝寒光
        poly(ctx, [[12, 12 + bob], [14, 5 + bob], [28, 5 + bob], [30, 12 + bob]], '#737B84', 1.6);
        box(ctx, 10, 11 + bob, 22, 4, '#858D96', 1.4);
        box(ctx, 15, 14 + bob, 12, 3, '#16181C', 0);
        oval(ctx, 18, 15.5 + bob, 1, 1, '#A8E6FF', 0); oval(ctx, 24, 15.5 + bob, 1, 1, '#A8E6FF', 0);
        // 长矛杆
        box(ctx, 37, 4, 2.8, 45, '#6E553A', 1.3);
        poly(ctx, [[38.4, 1], [41, 8], [35.8, 8]], '#9AA2AA', 1.3);
        break;
      }
      case 'wraith': {
        const rg = ctx.createRadialGradient(24, 28, 5, 24, 28, 24);
        rg.addColorStop(0, 'rgba(169,200,191,0.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 48, 56);
        // 惨绿苍白寿衣，墨线波浪下摆
        poly(ctx, [[24, 7 + bob], [32, 12 + bob], [34, 26 + bob], [36, 44 + bob], [30, 41 + bob], [26, 47 + bob], [21, 42 + bob], [15, 46 + bob], [14, 26 + bob], [16, 12 + bob]], '#B4CFC5', 1.7);
        oval(ctx, 20.5, 19 + bob, 2.2, 3.2, '#1F3B34', 0);
        oval(ctx, 27.5, 19 + bob, 2.2, 3.2, '#1F3B34', 0);
        oval(ctx, 24, 26 + bob, 1.6, 2.4, '#1F3B34', 0);
        break;
      }
      case 'golem': {
        shadow(ctx, 24, 49, 18, 4);
        // 冰石雕成的厚重人形：斜切多边形 + 凿痕
        poly(ctx, [[11, 22 + bob], [37, 22 + bob], [39, 43], [9, 43]], '#7FA2AE', 1.8);
        poly(ctx, [[7, 21 + bob], [14, 20 + bob], [13, 39], [7, 40]], '#98BCC7', 1.6);
        poly(ctx, [[34, 20 + bob], [41, 21 + bob], [41, 40], [35, 39]], '#98BCC7', 1.6);
        rbox(ctx, 12, 44, 9, 5, 1, '#6A8B96', 1.5); rbox(ctx, 27, 44, 9, 5, 1, '#6A8B96', 1.5);
        poly(ctx, [[15, 7 + bob], [33, 7 + bob], [34, 21 + bob], [14, 21 + bob]], '#A3C6D1', 1.7);
        line(ctx, [[16, 14 + bob], [32, 14 + bob]], INK, 2);
        oval(ctx, 20, 16 + bob, 1.6, 1.5, '#EAF8FC', 0.8); oval(ctx, 28, 16 + bob, 1.6, 1.5, '#EAF8FC', 0.8);
        poly(ctx, [[20, 28 + bob], [28, 28 + bob], [26, 36 + bob], [22, 36 + bob]], '#3D5864', 1.4);
        line(ctx, [[14, 26 + bob], [18, 31 + bob]], '#4E707C', 1.1);
        break;
      }
      case 'ranger': {
        shadow(ctx, 23, 49, 15, 4);
        rlFigure(ctx, 22, 20 + bob, { coat: '#516B6E', hair: '#5A3E29', hat: 'trap' });
        // 毛领
        for (let i = 0; i < 7; i++) line(ctx, [[15 + i * 2.3, 20 + bob], [14 + i * 2.6, 23.5 + bob]], '#C6B596', 2);
        // 绳圈与铁冰钎
        oval(ctx, 35, 29, 5.5, 7, null, 2.2);
        box(ctx, 40, 10, 2.6, 39, '#7D858B', 1.2);
        poly(ctx, [[41.3, 6], [44, 11], [38.6, 11]], '#AEB8BF', 1.2);
        break;
      }
      case 'pilgrim': {
        shadow(ctx, 24, 49, 16, 4);
        rlFigure(ctx, 24, 24 + bob, { coat: '#5B6F76', hood: '#5B6F76', skin: '#D5C3AE', greyBrow: true, eyeStyle: 'closed', beard: '#E9F0F2', w: 20, h: 18 });
        // 掌心微火
        const g = ctx.createRadialGradient(24, 38, 1, 24, 38, 13);
        g.addColorStop(0, 'rgba(255,205,110,0.6)'); g.addColorStop(1, 'rgba(255,180,70,0)');
        ctx.fillStyle = g; ctx.fillRect(8, 24, 32, 30);
        poly(ctx, [[24, 32 + bob], [28, 39 + bob], [24, 42 + bob], [20, 39 + bob]], '#E59B3E', 1.1);
        oval(ctx, 24, 39 + bob, 1.6, 2.4, '#FFF0BE', 0);
        break;
      }
      case 'armored_wraith': {
        shadow(ctx, 23, 49, 18, 4.5);
        // 黑色恶魂背景阴影
        ctx.fillStyle = 'rgba(26,18,22,0.32)';
        ctx.beginPath(); ctx.arc(24, 16, 16, 0, Math.PI * 2); ctx.fill();
        rlFigure(ctx, 22, 21 + bob, { coat: '#38313F', eyeStyle: 'blackHoles', skin: '#453C4D', w: 23, h: 21 });
        // 尖刺肩甲与大铁盔、锈铁角
        poly(ctx, [[7, 22 + bob], [12, 15 + bob], [17, 22 + bob]], '#574D61', 1.5);
        poly(ctx, [[27, 22 + bob], [32, 15 + bob], [37, 22 + bob]], '#574D61', 1.5);
        poly(ctx, [[13, 13 + bob], [15, 3 + bob], [29, 3 + bob], [31, 13 + bob]], '#46404F', 1.7);
        poly(ctx, [[14, 6 + bob], [9, 2 + bob], [11, 9 + bob]], '#6E5138', 1.4);
        poly(ctx, [[30, 6 + bob], [35, 2 + bob], [33, 9 + bob]], '#6E5138', 1.4);
        box(ctx, 16, 11 + bob, 12, 3, '#1B1410', 1);
        line(ctx, [[17, 12.5 + bob], [27, 12.5 + bob]], '#D97836', 1.8);
        // 断剑
        poly(ctx, [[37, 20], [42, 20], [42, 36], [39.5, 33], [37, 38]], '#9AA0A6', 1.4);
        line(ctx, [[34, 21], [45, 21]], INK, 2.4);
        break;
      }
      case 'oldwoman': {
        shadow(ctx, 22, 49, 15, 4);
        // 头巾外轮廓
        poly(ctx, [[14, 15 + bob], [16, 6 + bob], [29, 6 + bob], [31, 15 + bob], [33, 26 + bob], [14, 26 + bob]], '#CFC3AB', 1.6);
        rlFigure(ctx, 22, 24 + bob, { coat: '#7B5A45', hair: '#D8CFBC', skin: '#D9B596', wrinkles: true });
        // 遮住头发的包头巾下沿
        poly(ctx, [[14.5, 15 + bob], [16, 8 + bob], [28, 8 + bob], [29.5, 15 + bob], [22, 12.5 + bob]], '#D8CCB4', 1.4);
        // 玻璃小油灯
        rbox(ctx, 32, 32, 10, 12, 2, '#D9B45A', 1.4);
        box(ctx, 34, 35, 6, 7, '#FFE89E', 1);
        oval(ctx, 37, 39, 1.4, 2.4, '#FF9B2E', 0);
        poly(ctx, [[32, 32], [37, 28], [42, 32]], null, 1.3);
        break;
      }
      case 'phantom': {
        const rg = ctx.createRadialGradient(24, 28, 5, 24, 28, 25);
        rg.addColorStop(0, 'rgba(250,244,225,0.26)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 48, 56);
        // 白衣女人般的修长白纱影，墨线勾边、两个纯黑眼洞
        poly(ctx, [[24, 5 + bob], [31, 9 + bob], [33, 22 + bob], [36, 44 + bob], [29, 48 + bob], [24, 46 + bob], [19, 49 + bob], [12, 44 + bob], [15, 22 + bob], [17, 9 + bob]], '#F2EEE4', 1.6);
        poly(ctx, [[16, 22 + bob], [11, 33 + bob], [14, 35 + bob], [18, 25 + bob]], '#E8E2D4', 1.2);
        poly(ctx, [[32, 22 + bob], [37, 33 + bob], [34, 35 + bob], [30, 25 + bob]], '#E8E2D4', 1.2);
        oval(ctx, 20.5, 17 + bob, 2.2, 3.4, '#14100D', 0);
        oval(ctx, 27.5, 17 + bob, 2.2, 3.4, '#14100D', 0);
        line(ctx, [[20, 30 + bob], [20, 41 + bob]], 'rgba(120,110,95,0.35)', 1);
        line(ctx, [[28, 30 + bob], [28, 41 + bob]], 'rgba(120,110,95,0.35)', 1);
        break;
      }
      case 'keeper': {
        // 锈湖式「黑色恶魂」剪影 + 惨白直视镜头的眼 + 金屑（黑方块与金粉）
        shadow(ctx, 24, 50, 16, 3.5);
        poly(ctx, [[24, 5 + bob], [31, 10 + bob], [31, 20 + bob], [36, 30 + bob], [33, 48], [15, 48], [12, 30 + bob], [17, 20 + bob], [17, 10 + bob]], '#181412', 1.4);
        oval(ctx, 20.8, 14 + bob, 2.3, 2.8, '#F5EFE2', 0);
        oval(ctx, 27.2, 14 + bob, 2.3, 2.8, '#F5EFE2', 0);
        oval(ctx, 20.8, 14.2 + bob, 0.9, 1, '#181412', 0);
        oval(ctx, 27.2, 14.2 + bob, 0.9, 1, '#181412', 0);
        // 悬浮的金色小方块/碎屑（锈湖核心方块意象）
        for (let i = 0; i < 10; i++) {
          const gx = (i%2?4:33)+hash(i,3,1)%9, gy = 6+hash(i,1,2)%36+bob*(i%3+1);
          poly(ctx, [[gx, gy], [gx + 3.5, gy], [gx + 3.5, gy + 3.5], [gx, gy + 3.5]], i % 3 ? GOLD : GOLD_HI, 1);
        }
        box(ctx, 19, 34, 10, 10, '#2A231C', 1.3);
        box(ctx, 21, 36, 6, 6, GOLD, 1);
        break;
      }
      case 'light_spirit': {
        const rg = ctx.createRadialGradient(24, 26, 4, 24, 26, 23);
        rg.addColorStop(0, 'rgba(242,222,166,0.32)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 48, 56);
        poly(ctx, [[24, 8 + bob], [32, 16 + bob], [34, 44 + bob], [24, 48 + bob], [14, 44 + bob], [16, 16 + bob]], '#F0DFAF', 1.5);
        poly(ctx, [[24, 2 + bob], [30, 12 + bob], [18, 12 + bob]], 'rgba(255,236,175,0.85)', 1.2);
        oval(ctx, 21, 19 + bob, 1.6, 2.4, '#5B4524', 0);
        oval(ctx, 27, 19 + bob, 1.6, 2.4, '#5B4524', 0);
        break;
      }
      // ---------- 装置与器物：全部改墨线手绘 + 木纹/石纹/铜绿细节 ----------
      case 'cache': {
        shadow(ctx,24,47,21,4);
        box(ctx,4,22,40,24,'#484846',1.6);
        box(ctx,7,25,34,18,'#211c1a',1);
        poly(ctx,[[10,29],[27,26],[31,35],[13,39]],'#d8c6a4',.9);
        for(const y of [31,33,35])line(ctx,[[14,y],[25,y-2]],INK,.6);
        poly(ctx,[[21,31],[44,26],[44,42],[21,46]],'#74716b',1.5);
        line(ctx,[[24,43],[24,33],[41,29]],'#b7ac95',1);
        oval(ctx,33,37,3,2.5,'#39312c',1);
        break;
      }
      case 'desk_book': {
        box(ctx, 5, 26, 38, 21, '#65452C', 1.8);
        box(ctx, 3, 22, 42, 5, '#84603E', 1.8);
        poly(ctx, [[12, 21], [23, 18], [23, 24], [12, 26]], '#F2E8D2', 1.3);
        poly(ctx, [[23, 18], [34, 21], [34, 26], [23, 24]], '#E7D9B8', 1.3);
        line(ctx, [[15, 22], [21, 21]], INK, 0.9); line(ctx, [[26, 21], [31, 22]], INK, 0.9);
        box(ctx, 35, 15, 4, 7, '#4B3523', 1.1); line(ctx, [[37, 15], [40, 8]], INK, 1.4);
        break;
      }
      case 'stone_plaque': {
        poly(ctx, [[11, 48], [11, 20], [24, 14], [37, 20], [37, 48]], '#8E8779', 1.8);
        poly(ctx, [[14, 44], [14, 22], [24, 18], [34, 22], [34, 44]], '#A39B8B', 1.2);
        runeStrokes(ctx, 18, 26, 12); runeStrokes(ctx, 18, 33, 10);
        break;
      }
      case 'wall_echo': {
        // 木壁板缝里透出的微光与两只窥视的眼睛（锈湖彩蛋质感）
        box(ctx, 10, 8, 28, 40, '#6E5034', 1.8);
        for (let vx = 15; vx < 38; vx += 6) line(ctx, [[vx, 9], [vx, 47]], 'rgba(30,18,10,0.4)', 1);
        poly(ctx, [[22, 10], [25, 21], [22, 28], [26, 46], [20, 32], [21, 24], [19, 16]], '#120E0B', 1.2);
        oval(ctx, 21.2, 25, 1.3, 1.5, '#DCE8D2', 0.6); oval(ctx, 24.6, 26.5, 1.3, 1.5, '#DCE8D2', 0.6);
        break;
      }
      case 'stone_glow': {
        poly(ctx, [[11, 47], [10, 14], [17, 9], [33, 9], [38, 14], [37, 47]], '#7C8F7D', 1.8);
        line(ctx, [[13, 42], [35, 42]], INK, 1.2);
        // 螺旋古纹
        ctx.beginPath(); ctx.arc(24, 23, 7, 0, Math.PI * 1.6); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(24, 23, 3.5, 0, Math.PI * 1.4); ctx.strokeStyle = '#2E4433'; ctx.lineWidth = 1.4; ctx.stroke();
        oval(ctx, 14, 16, 3, 4, '#4E6B45', 1);
        break;
      }
      case 'signpost': {
        box(ctx, 21, 10, 5, 38, '#6E4E32', 1.6);
        poly(ctx, [[9, 12], [37, 12], [41, 16], [37, 20], [9, 20]], '#946C44', 1.5);
        poly(ctx, [[38, 23], [12, 23], [8, 27], [12, 31], [38, 31]], '#87603B', 1.5);
        poly(ctx, [[10, 34], [35, 34], [39, 38], [35, 42], [10, 42]], '#9C744C', 1.5);
        oval(ctx, 13, 16, 1, 1, INK, 0); oval(ctx, 33, 27, 1, 1, INK, 0);
        line(ctx, [[18, 16], [30, 16]], '#3B2718', 1.2); line(ctx, [[20, 27], [31, 27]], '#3B2718', 1.2); line(ctx, [[17, 38], [29, 38]], '#3B2718', 1.2);
        break;
      }
      case 'stream_stone':
      case 'echo_stone': {
        const isE = style === 'echo_stone';
        oval(ctx, 24, 38, 18, 7, isE ? '#5E7B80' : '#7B8688', 1.6);
        oval(ctx, 20, 35, 11, 5, isE ? '#7C989E' : '#96A1A3', 1.2);
        ctx.beginPath(); ctx.ellipse(24, 41, 21, 7, 0, 0.2, Math.PI - 0.2); ctx.strokeStyle = isE ? '#B8DEE2' : '#C7E2E4'; ctx.lineWidth = 1.4; ctx.stroke();
        if (isE) runeStrokes(ctx, 19, 34, 10, '#2E5A66');
        break;
      }
      case 'ambig_door': {
        // 双生门：左冷灰蓝、右铁锈金，旧铜锁孔
        box(ctx, 5, 5, 38, 44, '#4B4640', 2);
        box(ctx, 8, 8, 15, 41, '#778C8E', 1.5);
        box(ctx, 25, 8, 15, 41, '#8F6A3E', 1.5);
        line(ctx, [[24, 8], [24, 49]], INK, 2);
        oval(ctx, 17, 27, 2, 3.2, '#2A2119', 1); oval(ctx, 31, 27, 2, 3.2, '#2A2119', 1);
        line(ctx, [[17, 29], [17, 33]], '#2A2119', 2); line(ctx, [[31, 29], [31, 33]], '#2A2119', 2);
        line(ctx, [[10, 14], [20, 14]], '#C8DCDD', 1.5); line(ctx, [[28, 14], [37, 14]], GOLD_HI, 1.5);
        break;
      }
      case 'twisted_tablet': {
        poly(ctx, [[11, 47], [14, 10], [30, 6], [38, 12], [36, 47]], '#4A5262', 1.8);
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.arc(25 + (i % 2) * 2, 16 + i * 7, 4, 0.4, Math.PI * 1.7); ctx.strokeStyle = '#86C3CF'; ctx.lineWidth = 1.3; ctx.stroke();
        }
        break;
      }
      case 'pillar_1': {
        poly(ctx, [[13, 47], [14, 9], [34, 9], [35, 47]], '#787D80', 1.8);
        box(ctx, 10, 4, 28, 6, '#8D9295', 1.6);
        box(ctx, 10, 44, 28, 4, '#666B6E', 1.5);
        runeStrokes(ctx, 19, 15, 10, '#3B2E1F'); runeStrokes(ctx, 19, 25, 10, '#3B2E1F');
        break;
      }
      case 'well': {
        // 石井圈、黑洞、木辘轳
        poly(ctx, [[6, 26], [42, 26], [44, 48], [4, 48]], '#73787B', 1.8);
        oval(ctx, 24, 26, 18, 6, '#12100E', 1.6);
        box(ctx, 9, 12, 3, 14, '#5E432C', 1.2); box(ctx, 36, 12, 3, 14, '#5E432C', 1.2);
        line(ctx, [[10, 14], [38, 14]], '#7D5B3A', 3); line(ctx, [[10, 14], [38, 14]], INK, 1.1);
        line(ctx, [[24, 14], [24, 28]], '#B9A378', 1.6);
        line(ctx, [[10, 34], [42, 34]], INK, 1); line(ctx, [[18, 27], [18, 34]], INK, 1); line(ctx, [[30, 27], [30, 34]], INK, 1);
        break;
      }
      case 'ice_rune_slab': {
        poly(ctx, [[10, 46], [12, 15], [24, 11], [36, 15], [38, 46]], '#7FB2C4', 1.8);
        line(ctx, [[24, 19], [24, 38]], '#2E4F5C', 2.2);
        line(ctx, [[17, 23], [31, 23]], '#2E4F5C', 2.2);
        line(ctx, [[17, 31], [31, 35]], '#2E4F5C', 2);
        break;
      }
      case 'mirror_ice': {
        // 古典椭圆冰镜（锈湖镜子意象）
        oval(ctx, 24, 22, 14, 18, '#9C7B44', 1.8);
        oval(ctx, 24, 22, 10.5, 14.5, '#9CC8D4', 1.4);
        poly(ctx, [[18, 28], [29, 14], [31, 17], [20, 30]], 'rgba(255,255,255,0.55)', 0);
        poly(ctx, [[6, 39], [42, 39], [38, 47], [10, 47]], '#5B4630', 1.6);
        line(ctx, [[24, 36], [24, 40]], INK, 2.5);
        break;
      }
      case 'bridge_mech': {
        poly(ctx, [[11, 47], [13, 32], [35, 32], [37, 47]], '#5F666B', 1.8);
        // 铜齿轮
        ctx.save(); ctx.translate(24, 24); ctx.rotate(frame % 2 ? 0.15 : 0);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          box(ctx, Math.cos(a) * 8 - 1.5, Math.sin(a) * 8 - 1.5, 3, 3, GOLD, 1);
        }
        oval(ctx, 0, 0, 7.5, 7.5, GOLD, 1.5);
        oval(ctx, 0, 0, 3, 3, '#3E5E68', 1.2);
        ctx.restore();
        break;
      }
      case 'vane': {
        // 乌鸦风向标（锈湖乌鸦符号！）
        box(ctx, 22.5, 14, 3, 34, '#6E7F88', 1.4);
        line(ctx, [[8, 15], [40, 15]], INK, 2);
        poly(ctx, [[40, 15], [34, 11], [34, 19]], '#4C5E66', 1.3);
        // 小乌鸦剪影
        poly(ctx, [[19, 14], [16, 6], [21, 4], [24, 6], [29, 7], [24, 8], [26, 14]], '#1D1916', 1.2);
        line(ctx, [[15, 15], [32, 15]], GOLD, 1.5);
        break;
      }
      case 'ice_pillar': {
        poly(ctx, [[13, 47], [14, 8], [24, 4], [34, 8], [35, 47]], '#9AC4D1', 1.8);
        poly(ctx, [[18, 10], [24, 7], [24, 45], [18, 45]], '#CFE9F2', 0);
        box(ctx, 18, 19, 12, 11, 'rgba(50,85,100,0.35)', 1);
        runeStrokes(ctx, 20, 23, 8, '#2B4956');
        break;
      }
      case 'east_stele': {
        poly(ctx, [[11, 47], [11, 14], [24, 8], [37, 14], [37, 47]], '#6E5B3E', 1.8);
        runeStrokes(ctx, 18, 19, 12, GOLD_HI); runeStrokes(ctx, 18, 29, 12, GOLD_HI);
        line(ctx, [[14, 40], [34, 40]], GOLD, 1.4);
        break;
      }
      case 'core_slab': {
        poly(ctx, [[4, 45], [8, 35], [40, 35], [44, 45]], '#443B4C', 1.8);
        oval(ctx, 24, 25, 15, 15, '#2A2330', 1.6);
        oval(ctx, 24, 25, 11, 11, null, 1.2); // 铜环
        ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(24, 25, 12, 0, Math.PI * 2); ctx.stroke();
        poly(ctx, [[24, 17 + bob], [30, 25 + bob], [24, 33 + bob], [18, 25 + bob]], GOLD, 1.5);
        poly(ctx, [[24, 21 + bob], [27, 25 + bob], [24, 29 + bob], [21, 25 + bob]], GOLD_HI, 0);
        break;
      }
      case 'whisper_pillar': {
        poly(ctx, [[11, 47], [13, 8], [35, 8], [37, 47]], '#4A4056', 1.8);
        line(ctx, [[24, 12], [24, 42]], GOLD, 1.6);
        for (const yy of [17, 25, 33]) line(ctx, [[18, yy], [30, yy]], '#B59CC9', 1.5);
        break;
      }
      case 'broken_stele': {
        poly(ctx, [[7, 46], [8, 27], [16, 24], [23, 28], [22, 46]], '#6B6374', 1.7);
        poly(ctx, [[25, 46], [24, 23], [33, 17], [40, 22], [41, 46]], '#6B6374', 1.7);
        line(ctx, [[12, 33], [19, 33]], GOLD, 1.8); line(ctx, [[28, 29], [36, 29]], GOLD, 1.8);
        break;
      }
      case 'stairs_totem': {
        box(ctx, 5, 39, 38, 9, '#443B50', 1.6);
        box(ctx, 9, 30, 30, 9, '#544A62', 1.6);
        box(ctx, 13, 21, 22, 9, '#685E76', 1.6);
        box(ctx, 19, 13, 10, 8, GOLD, 1.5);
        break;
      }
      default:
        shadow(ctx, 24, 49, 15, 4);
        rlFigure(ctx, 24, 22 + bob, { coat: '#6E5D47' });
    }
    accents(ctx,style,bob);
    return c;
  }

  // 淡彩罩染仅落在已有轮廓上，保留纸面透明区域。
  function washInk(ctx,w,h) {
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    const g=ctx.createLinearGradient(4,10,w-5,h-12);
    g.addColorStop(0,'#ffe0a829');g.addColorStop(.43,'#ffebbe00');g.addColorStop(1,'#210e1b2b');
    px(ctx,0,0,w,h,g);
    speckle(ctx,0,0,w,h,34,96,'#fcf1c21e');
    ctx.restore();
  }

  function accents(ctx,style,bob) {
    const high='#fff2c59c', dark='#30191888';
    switch(style) {
      case 'clerk':
      case 'desk_book': {
        const top=style==='clerk'?37:28;
        line(ctx,[[5,top-3],[43,top-3]],high,.6);
        for(const x of [7,27]){
          if(style==='desk_book')box(ctx,x,top+2,14,12,null,.8);
          line(ctx,[[x+1,top+7],[x+1,top+2.5],[x+10,top+2.5]],high,.56);
          oval(ctx,x+6,top+5,1,.8,GOLD,.52);
        }
        break;
      }
      case 'guard':
        for(const x of [12,27]){
          line(ctx,[[x,20+bob],[x+5,20+bob]],high,.7);
          for(const dx of [0,5])oval(ctx,x+dx,22+bob,.64,.65,GOLD_HI,.5);
        }
        for(const y of [24,26,28,30])line(ctx,[[37,y],[40,y-1]],'#ceab71',1.1);
        break;
      case 'groom':
        box(ctx,20,30+bob,6,5,'#785334',.66);
        line(ctx,[[19,26+bob],[18,38],[28,38]],high,.55);
        break;
      case 'merchant':
        for(const x of [7,41])for(const y of [40,46])oval(ctx,x,y,.86,.86,GOLD,.55);
        line(ctx,[[10.5,36],[10.5,33],[12,32]],high,.9);
        box(ctx,10,29,5,2,'#bf985b',.78);
        break;
      case 'oldwoman':
      case 'lampkeeper': {
        const x=style==='oldwoman'?37:36;
        const g=ctx.createRadialGradient(x,39,1,x,39,10);
        g.addColorStop(0,'#ffef91b0');g.addColorStop(1,'#eeac3b00');
        px(ctx,x-10,29,20,20,g);oval(ctx,x,39+bob,1,2,'#fff9db',0);
        break;
      }
      case 'elder':
        for (const x of [14,18,22,26,30,34])line(ctx,[[x,30],[x-1,46]],high,.46);
        for(const y of [32,42,44])line(ctx,[[11,y],[37,y]],'#d7ab6f',.7);
        break;
      case 'kid':
        for(let i=0;i<3;i++)for(let j=0;j<4;j++){
          const x=12+j*6.1+i%2*2;
          line(ctx,[[x,35+i*4],[x+3,35+i*4]],high,.64);
        }
        break;
      case 'skeleton':
        line(ctx,[[23,8+bob],[25,11+bob],[23,13+bob]],'#796c58',.68);
        for(const s of [-1,1]){
          const arm=[[24+10*s,28+bob],[24+11*s,36+bob],[24+9*s,40]];
          line(ctx,arm,INK,2.65);line(ctx,arm,BONE,1.68);
        }
        break;
      case 'skel_guard':
      case 'armored_wraith': {
        const x=style==='skel_guard'?21:22;
        line(ctx,[[x-6,9+bob],[x-5,6+bob],[x+5,6+bob]],high,.75);
        poly(ctx,[[x-6,29+bob],[x,31+bob],[x+6,29+bob],[x,36+bob]],'#31293a69',.8);
        line(ctx,[[x-4,31+bob],[x,34+bob],[x+4,31+bob]],GOLD,.7);
        for(const s of [-1,1])oval(ctx,x+6*s,25+bob,.92,.92,GOLD,.55);
        break;
      }
      case 'golem':
        for(const x of [8,36])line(ctx,[[x,28],[x+1,22],[x+3,22]],'#e6ffff',.9);
        poly(ctx,[[17,8+bob],[26,8+bob],[22,12+bob],[16,13+bob]],'#e0fbff88',0);
        line(ctx,[[31,25],[28,29],[30,32],[28,36]],'#3e5960',.84);
        line(ctx,[[24,30+bob],[24,34+bob]],'#b9e5ed',1);
        break;
      case 'wisp_green': case 'wisp_ice':
      case 'phantom': case 'light_spirit': case 'wraith': {
        const tiny=style.startsWith('wisp');
        for(const s of [-1,1]){
          curve(ctx,[24+s*2,13+bob],[24+s*6,14+bob],[24+s*6,20+bob],'#ffffe5a0',.64);
          curve(ctx,[24+s*3,28+bob],[24+s*4,34+bob],[24+s*(tiny?3:7),40+bob],'#6a67505c',.75);
          line(ctx,[[24+s*5,32+bob],[24+s*(tiny?5:8),38+bob]],'#fffcec99',.72);
        }
        break;
      }
      case 'keeper':
        for(const s of [-1,1])line(ctx,[[24+s*5,23],[24+s*9,31],[24+s*7,44]],'#be994e',.75);
        break;
      case 'ranger':
        oval(ctx,35,29,5.5,7,null,0);
        ctx.strokeStyle='#c2a374';ctx.lineWidth=.78;ctx.stroke();
        break;
      case 'scribe_mute':
        for(let i=0;i<3;i++) line(ctx,[[17,21+i+bob],[30,22+i+bob]],i===1?high:dark,.42);
        break;
    }
    washInk(ctx,48,56);
  }

  function getNPCSprite(style, frame = 0) {
    const k = style + ':' + (frame % 2);
    if (!npcCache[k]) npcCache[k] = drawNPCSprite(style, frame % 2);
    return npcCache[k];
  }

  // ---------- 场景物件（烛台、篝火、冰壳、铜镜柱、杠杆等） ----------
  const sceneCache = new Map();
  function drawSceneObject(obj, state, frame) {
    const f=state.flags;
    const lit = !!(f[obj.id+'_lit'] || f.candles_lit);
    const cracked = !!f['shell_'+obj.index+'_open'];
    const aligned = !!f.mirror_aligned?.includes(obj.index);
    const key = [obj.type,obj.pillarIndex,lit,cracked,aligned,frame%2].join(':');
    if (sceneCache.has(key)) return sceneCache.get(key);
    const { c, ctx } = canvas(96, 104);
    ctx.scale(2,2);
    const done = obj.type === 'candle' ? (state.flags[obj.id + '_lit'] || state.flags.candles_lit) : false;
    if (obj.type === 'candle') {
      shadow(ctx, 24, 48, 12, 3);
      poly(ctx, [[14, 47], [34, 47], [30, 43], [18, 43]], '#5B4B34', 1.5);
      box(ctx, 22, 26, 4, 18, '#7A6038', 1.4);
      rbox(ctx, 13, 22, 22, 4, 2, '#6E5634', 1.4);
      rbox(ctx, 19.5, 11, 9, 12, 1.5, '#EFE2C4', 1.4);
      curve(ctx, [22, 11], [21, 16], [23, 18], '#D8C8A6', 1.2);
      if (done) {
        const g = ctx.createRadialGradient(24, 8, 1, 24, 8, 22);
        g.addColorStop(0, 'rgba(255,190,85,0.4)'); g.addColorStop(1, 'rgba(255,170,60,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 32);
        const fl = frame % 2 ? 1 : 0;
        poly(ctx, [[24, 2 + fl], [27.5, 9], [24, 11], [20.5, 9]], '#E58A2E', 1);
        oval(ctx, 24, 8.5, 1.5, 2.2, '#FFF2BE', 0);
      } else {
        line(ctx, [[24, 11], [24, 8.5]], INK, 1.3);
      }
    } else if (obj.type === 'campfire') {
      // 石圈与交叉木柴
      for (const [sx, sy] of [[10, 43], [18, 46], [29, 46], [38, 43]]) oval(ctx, sx, sy, 4.5, 3, '#7B7872', 1.3);
      line(ctx, [[12, 45], [36, 39]], '#5E3E24', 5); line(ctx, [[12, 45], [36, 39]], INK, 1.1);
      line(ctx, [[36, 45], [12, 39]], '#6E4B2E', 5); line(ctx, [[36, 45], [12, 39]], INK, 1.1);
      const g = ctx.createRadialGradient(24, 30, 2, 24, 30, 24);
      g.addColorStop(0, 'rgba(255,170,70,0.38)'); g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 52);
      const f = frame % 2 ? 2 : -1;
      poly(ctx, [[24, 17 + f], [35, 35], [31, 41], [17, 41], [13, 35]], '#C9512B', 1.3);
      poly(ctx, [[24, 23 - f * 0.5], [31, 36], [24, 40], [17, 36]], '#EC9238', 1.1);
      oval(ctx, 24, 35, 3.5, 4.5, '#FFF0B0', 0);
    } else if (obj.type === 'bridge_fix') {
      box(ctx, 8, 35, 32, 11, '#6E4E2F', 1.6);
      box(ctx, 12, 25, 4, 23, '#8A643E', 1.4); box(ctx, 32, 25, 4, 23, '#8A643E', 1.4);
      line(ctx, [[14, 25], [34, 25]], INK, 2.5);
    } else if (obj.type === 'lever') {
      poly(ctx, [[10, 47], [12, 30], [36, 30], [38, 47]], '#585E64', 1.8);
      line(ctx, [[24, 32], [31, 14]], '#2B2926', 4);
      oval(ctx, 32, 12, 4.5, 4.5, RUST, 1.5);
    } else if (obj.type === 'ice_shell') {
      const broken = state.flags['shell_' + obj.index + '_open'];
      if (!broken) {
        poly(ctx, [[8, 45], [10, 21], [24, 14], [38, 21], [40, 45]], '#A6D3E2', 1.8);
        poly(ctx, [[15, 41], [17, 25], [24, 21], [31, 25], [33, 41]], 'rgba(235,250,255,0.55)', 1);
        oval(ctx, 24, 31, 3.5, 4.5, '#5B8799', 1.2);
      } else {
        poly(ctx, [[7, 45], [12, 36], [22, 44]], '#9CCFDE', 1.4);
        poly(ctx, [[26, 45], [33, 35], [41, 44]], '#B6E2EE', 1.4);
      }
    } else if (obj.type === 'pillar_mirror') {
      poly(ctx, [[13, 48], [14, 8], [34, 8], [35, 48]], '#4A4056', 1.7);
      const aligned = state.flags.mirror_aligned || [];
      const on = aligned.includes(obj.index);
      oval(ctx, 24, 23, 9.5, 11, '#A8874A', 1.5);
      oval(ctx, 24, 23, 7, 8.5, on ? '#F7E6B4' : '#8FA9B2', 1.1);
      if (on) poly(ctx, [[20, 27], [27, 18], [28, 20], [21, 28]], '#FFF9E2', 0);
    } else if (obj.type === 'pillar_extra') {
      const c2 = obj.pillarIndex === 2 ? '#707078' : '#787D80';
      poly(ctx, [[13, 47], [14, 9], [34, 9], [35, 47]], c2, 1.8);
      box(ctx, 10, 4, 28, 6, shadeColor(c2, 18), 1.6);
      runeStrokes(ctx, 19, 15, 10, obj.pillarIndex === 2 ? '#9A3B2B' : '#3B2E1F');
      runeStrokes(ctx, 19, 25, 10, '#3B2E1F');
    }
    washInk(ctx,48,52);
    sceneCache.set(key,c);
    return c;
  }

  // ---------- 道具图标（墨线手绘小物） ----------
  const iconCache = {};
  function paintItemIcon(ctx, id) {
    const letter = (col = '#EFE5CD') => {
      rbox(ctx, 4, 9, 24, 16, 1, col, 1.5);
      line(ctx, [[4, 10], [16, 19], [28, 10]], INK, 1.2);
      oval(ctx, 16, 18, 3, 3, RUST, 1);
    };
    const key = (col = '#C5A258') => {
      oval(ctx, 10, 15, 6, 6, col, 1.6);
      oval(ctx, 10, 15, 2.5, 2.5, '#FAF2DC', 1.2);
      box(ctx, 15, 13.5, 13, 3.5, col, 1.4);
      line(ctx, [[23, 16.5], [23, 21]], INK, 2.4); line(ctx, [[27, 16.5], [27, 20]], INK, 2.4);
    };
    const lamp = (lit = true) => {
      poly(ctx, [[11, 6], [21, 6], [24, 22], [8, 22]], '#B8933E', 1.5);
      box(ctx, 11, 9, 10, 11, lit ? '#FFE69E' : '#7C776B', 1.2);
      if (lit) oval(ctx, 16, 15, 2, 3, '#FF9B2E', 0);
      poly(ctx, [[11, 6], [16, 2], [21, 6]], null, 1.4);
      box(ctx, 7, 22, 18, 4, '#8F6E28', 1.3);
    };
    switch (id) {
      case 'bag_item': case 'acc_bag':
        curve(ctx,[8,18],[14,-9],[25,16],'#493421',2.4);
        rbox(ctx,5,11,22,17,3,'#8b5c39',1.6);
        poly(ctx,[[6,12],[26,12],[25,18],[16,21],[7,18]],'#af754a',1.35);
        box(ctx,14,17,4,6,GOLD,1.1);break;
      case 'acc_icicle': case 'acc_rune': {
        const frost=id==='acc_icicle';
        line(ctx,[[6,4],[16,15],[26,4]],'#6e5033',1.6);
        poly(ctx,[[16,12],[22,18],[16,29],[10,18]],frost?'#bbe6ed':'#b99952',1.35);
        line(ctx,[[12,18],[16,14],[16,25]],'#f7f3dd',1);
        if(!frost)runeStrokes(ctx,13,17,6,'#564121');
        break;
      }
      case 'hat_wreath':
        oval(ctx,16,16,11,8,null,1.8);
        for(let i=0;i<14;i++){
          const a=i*Math.PI/7;
          oval(ctx,16+Math.cos(a)*11,16+Math.sin(a)*8,2.9,2.3,i%2?'#769450':'#b1be78',.84);
        }
        for(const x of [11,17,22]) oval(ctx,x,22,2,2,x===17?'#c77f73':'#f9ebbc',.7);
        break;
      case 'hat_iron':
        oval(ctx,16,15,12,6,'#644731',1.5);
        oval(ctx,16,15,9,3,'#372f2b',1);
        poly(ctx,[[4,15],[9,18],[22,18],[28,15],[27,22],[21,24],[11,24],[5,22]],'#855f41',1.5);
        for(const x of [9,15,21])oval(ctx,x,21,1,1,'#b78564',.5);
        break;
      case 'elder_letter': case 'elder_letter2': case 'old_letter': letter(); break;
      case 'unsent_letter':
        letter('#E4CFA2'); line(ctx, [[8, 14], [14, 14]], INK, 1); break;
      case 'visit_tag':
        poly(ctx, [[9, 5], [23, 5], [23, 27], [9, 27]], '#C69855', 1.5);
        oval(ctx, 16, 8.5, 1.5, 1.5, '#F4E9D2', 0.9);
        runeStrokes(ctx, 12, 14, 8, '#3A2818'); break;
      case 'nameplate':
        rbox(ctx, 5, 10, 22, 14, 1.5, '#A4ACB2', 1.6);
        rbox(ctx, 7.5, 12.5, 17, 9, 1, '#C6CDD2', 1);
        line(ctx, [[11, 17], [21, 17]], INK, 1.6); break;
      case 'register_book':
        rbox(ctx, 5, 4, 22, 25, 1.5, '#7A3B2C', 1.5);
        box(ctx, 8, 6, 17, 21, '#EFE4C8', 1.1);
        for (let y = 10; y < 24; y += 4) line(ctx, [[11, y], [22, y]], '#6B5840', 1);
        line(ctx, [[16, 6], [16, 27]], RUST, 1.4); break;
      case 'thimble':
        poly(ctx, [[11, 9], [21, 9], [23, 24], [9, 24]], '#C89E4C', 1.5);
        for (const [dx, dy] of [[13, 13], [18, 13], [13, 18], [18, 18]]) oval(ctx, dx, dy, 1, 1, '#6E5220', 0);
        break;
      case 'wedding_ring':
        oval(ctx, 16, 19, 9, 9, null, 4.2); ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(16, 19, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(16, 19, 10, 0, Math.PI * 2); ctx.stroke();
        poly(ctx, [[16, 3], [20, 7], [16, 11], [12, 7]], '#F7F3E8', 1.2); break;
      case 'oil_lamp': lamp(false); break;
      case 'oiled_lamp': case 'lantern': lamp(true); break;
      case 'torch': case 'spare_torch':
        poly(ctx, [[13, 30], [17, 30], [18, 14], [12, 14]], '#6E4A2C', 1.5);
        box(ctx, 11, 11, 10, 5, '#3E2918', 1.3);
        poly(ctx, [[16, 2], [22, 10], [16, 13], [10, 10]], '#E26D2B', 1.3);
        poly(ctx, [[16, 6], [19, 10], [16, 11.5], [13, 10]], '#FFE07A', 0); break;
      case 'dry_wood': case 'wood_log':
        rbox(ctx, 3, 11, 26, 10, 3, '#7D5737', 1.6);
        oval(ctx, 26, 16, 2.5, 4, '#B18A5C', 1);
        line(ctx, [[6, 14], [20, 14]], '#52361E', 1.1);
        if (id === 'wood_log') { rbox(ctx, 5, 20, 22, 7, 2.5, '#66462B', 1.4); } break;
      case 'knife': case 'wood_knife':
        rbox(ctx, 3, 20, 11, 6, 2, '#6E4A2E', 1.4);
        poly(ctx, [[13, 20], [28, 7], [29, 13], [14, 25]], '#C6CDD2', 1.4); break;
      case 'candle_half':
        rbox(ctx, 11, 13, 10, 16, 1.5, '#EFE3C4', 1.5);
        line(ctx, [[16, 13], [16, 10]], INK, 1.5);
        poly(ctx, [[16, 4], [19, 9], [16, 11], [13, 9]], '#EC9634', 1); break;
      case 'forest_key': key('#C8A24E'); break;
      case 'jailer_key': key('#9AA2AC'); break;
      case 'broken_arrow':
        line(ctx, [[5, 26], [14, 19]], '#8B6845', 3);
        line(ctx, [[18, 14], [26, 5]], '#8B6845', 3);
        // 猎户认得的白布顺着断口垂下。
        poly(ctx, [[12, 18], [15, 16], [18, 19], [15, 22], [18, 26], [13, 25], [12, 21], [10, 20]], '#FFF4D6', 1);
        line(ctx, [[12, 21], [15, 19]], '#AC9775', 1);
        poly(ctx, [[26, 5], [27, 10], [23, 8]], '#8C959E', 1.2);
        poly(ctx, [[5, 26], [3, 21], [8, 23]], '#E8E0CC', 1); break;
      case 'guide_stone':
        rbox(ctx, 7, 10, 18, 14, 5, '#A9C0C0', 1.5);
        line(ctx, [[13, 14], [19, 20]], '#3E6E7A', 2); line(ctx, [[19, 14], [13, 20]], '#3E6E7A', 1.5); break;
      case 'dungeon_rune':
        rbox(ctx, 9, 5, 14, 22, 2, '#E7DEC6', 1.5);
        runeStrokes(ctx, 13, 12, 6, '#3E6F94'); break;
      case 'codex_page': case 'prayer_line': case 'frozen_prayer':
        poly(ctx, [[8, 5], [24, 5], [24, 27], [8, 27]], '#F0E6CD', 1.5);
        for (const y of [10, 15, 20]) line(ctx, [[11, y], [21, y]], '#4E3D2B', 1.3);
        if (id === 'frozen_prayer') { rbox(ctx, 8, 5, 16, 22, 1, 'rgba(165,215,230,0.45)', 0.8); } break;
      case 'ancient_slab':
        poly(ctx, [[6, 27], [7, 6], [25, 6], [26, 27]], '#8E9C92', 1.6);
        runeStrokes(ctx, 11, 12, 10, '#6E5422'); break;
      case 'comb':
        poly(ctx, [[5, 10], [27, 10], [27, 15], [5, 15]], '#9C6B3E', 1.4);
        for (let x = 6.5; x < 26; x += 3.2) { if (x > 12 && x < 15) continue; line(ctx, [[x, 15], [x, 25]], INK, 2.2); } break;
      case 'ice_claw':
        poly(ctx, [[5, 11], [27, 11], [27, 16], [5, 16]], '#7A4E2E', 1.4);
        poly(ctx, [[7, 16], [10, 16], [8, 27]], '#C8D4DC', 1.2);
        poly(ctx, [[14, 16], [18, 16], [16, 29]], '#DCE9F0', 1.2);
        poly(ctx, [[22, 16], [25, 16], [23, 27]], '#C8D4DC', 1.2); break;
      case 'ice_shard':
        poly(ctx, [[17, 3], [23, 14], [19, 29], [12, 25], [9, 12]], '#8CCCE8', 1.5);
        poly(ctx, [[17, 5], [18, 24], [14, 23]], '#E8FAFF', 0); break;
      case 'pilgrim_button':
        oval(ctx, 16, 16, 10, 10, '#B88D3E', 1.5);
        oval(ctx, 16, 16, 7, 7, '#D6AC60', 1);
        oval(ctx, 14, 14, 1.1, 1.1, INK, 0); oval(ctx, 18, 14, 1.1, 1.1, INK, 0);
        oval(ctx, 14, 18, 1.1, 1.1, INK, 0); oval(ctx, 18, 18, 1.1, 1.1, INK, 0); break;
      case 'sanctuary_seal':
        oval(ctx, 16, 16, 12, 12, GOLD, 1.6);
        oval(ctx, 16, 16, 8.5, 8.5, GOLD_HI, 1);
        poly(ctx, [[16, 10], [20, 16], [16, 22], [12, 16]], '#7A5B1A', 1.1); break;
      case 'order_roster':
        rbox(ctx, 6, 4, 20, 25, 1.5, '#3A302B', 1.5);
        box(ctx, 9, 7, 14, 19, '#D9C8A4', 1);
        for (let y = 10; y < 22; y += 3) line(ctx, [[11, y], [21, y]], '#3A2C1E', 1);
        box(ctx, 16, 20, 6, 6, '#2B211B', 0); break;
      case 'order_badge':
        oval(ctx, 16, 16, 11, 11, '#9AA2AA', 1.5);
        box(ctx, 14, 7, 4, 18, '#D4DBE0', 1); box(ctx, 7, 14, 18, 4, '#D4DBE0', 1);
        oval(ctx, 16, 16, 2.5, 2.5, RUST, 1); break;
      default: {
        const o = SD.OUTFITS[id];
        if (o) {
          if (o.slot === 'cloak') {
            poly(ctx, [[11, 5], [21, 5], [27, 26], [16, 29], [5, 26]], o.color, 1.5);
            line(ctx, [[11, 5], [21, 5]], GOLD, 1.6);
            for (const s of [-1,1])line(ctx,[[16+s*3,9],[16+s*6,25]],shadeColor(o.color,-25),1.1);
            line(ctx,[[7,24],[16,27],[25,24]],'#fcebb488',.9);
            if (o.isMark) oval(ctx, 16, 9, 2, 2, GOLD_HI, 0.8);
          } else if (o.slot === 'hat') {
            box(ctx, 5, 20, 22, 5, o.color, 1.4);
            poly(ctx, [[8, 20], [11, 10], [15, 14], [17, 7], [21, 14], [23, 10], [24, 20]], o.color, 1.4);
          } else {
            rbox(ctx, 8, 13, 16, 14, 2, o.color, 1.5);
            curve(ctx, [11, 13], [16, 3], [21, 13], '#5E3E26', 2.5);
            box(ctx, 14, 18, 4, 3, GOLD_HI, 1);
          }
        } else {
          poly(ctx, [[16, 4], [27, 16], [16, 28], [5, 16]], GOLD, 1.5);
        }
      }
    }
}

  // 12 件专属服饰精美图标（32×32 逻辑空间，与立绘材质细节一致）
  function paintOutfitIcon(ctx, id) {
    const c = id.replace(/^cloak_/, 'cloak_');
    if (id.startsWith('cloak_')) {
      const cfg = CLOAK_OIL[c] || CLOAK_OIL.cloak_gray;
      // 披风内衬与主体双层
      pshape(ctx, k => { k.moveTo(11, 4); k.lineTo(21, 4); k.lineTo(29, 26); k.quadraticCurveTo(16, 30, 3, 26); k.closePath(); },
        lgrad(ctx, 4, 4, 28, 28, [[0, cfg.lining], [1, cfg.dark]]), '#3A2614', 1.2);
      pshape(ctx, k => { k.moveTo(12, 5); k.lineTo(20, 5); k.quadraticCurveTo(25, 16, 27, 25); k.quadraticCurveTo(20, 27, 16, 26); k.lineTo(16, 9); k.lineTo(16, 26); k.quadraticCurveTo(11, 27, 5, 25); k.quadraticCurveTo(7, 16, 12, 5); },
        lgrad(ctx, 6, 5, 26, 27, [[0, cfg.light], [0.35, cfg.base], [1, cfg.dark]]), 'rgba(35,22,12,0.5)', 1);
      drawCloakEmbroidery(ctx, cfg.style, [[5, 23], [11, 25]], cfg.trim);
      drawCloakEmbroidery(ctx, cfg.style, [[21, 25], [27, 23]], cfg.trim);
      drawCloakBrooch(ctx, cfg.style, 16, 8.5, 3);
      if (cfg.style === 'gray') {
        pshape(ctx, k => k.rect(8, 17, 6, 5), '#948B7E', '#4A4238', 0.7);
      }
      return;
    }
    if (id === 'hat_wreath') {
      ctx.save();
      ctx.strokeStyle = '#4B6432'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.ellipse(16, 17, 11, 8, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI * 2 / 12;
        const lx = 16 + Math.cos(a) * 11, ly = 17 + Math.sin(a) * 8;
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + 1.1);
        pshape(ctx, k => { k.moveTo(0, 0); k.quadraticCurveTo(4, -4, 0.5, -7); k.quadraticCurveTo(-3.5, -4, 0, 0); }, i % 2 ? '#8DBE6A' : '#5E9048', '#2E4E26', 0.6);
        ctx.restore();
      }
      for (const [fx, fy] of [[10, 12], [21, 11], [25, 19], [9, 20]]) {
        ctx.fillStyle = '#FBF3DC';
        for (let p = 0; p < 5; p++) { ctx.beginPath(); ctx.arc(fx + Math.cos(p * 1.26) * 1.7, fy + Math.sin(p * 1.26) * 1.7, 1.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#E8B83E'; ctx.beginPath(); ctx.arc(fx, fy, 1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (id === 'hat_iron') {
      ctx.save();
      ctx.strokeStyle = lgrad(ctx, 4, 10, 28, 20, [[0, '#B5BAC0'], [0.5, '#5C6168'], [1, '#8E949B']]);
      ctx.lineWidth = 5.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(16, 21, 11.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = '#2F3338'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(16, 19, 11.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = 'rgba(170,82,42,0.85)';
      for (const [rx, ry] of [[9, 12], [22, 11]]) { ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, Math.PI * 2); ctx.fill(); }
      pshape(ctx, k => { k.moveTo(16, 7); k.lineTo(20, 11); k.lineTo(16, 15); k.lineTo(12, 11); k.closePath(); }, '#C8A44E', '#2E2010', 0.9);
      ctx.restore();
      return;
    }
    if (id === 'hat_crystal') {
      ctx.save();
      ctx.shadowColor = 'rgba(130,225,255,0.7)'; ctx.shadowBlur = 5;
      ctx.strokeStyle = '#D7E8F0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(16, 24, 11, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      for (const [x1, y1, tx, ty, x2, y2] of [[5, 18, 6, 12, 10, 15], [10, 15, 12, 6, 15, 13], [13, 13, 16, 2, 19, 13], [17, 13, 20, 6, 22, 15], [22, 15, 26, 12, 27, 18]]) {
        pshape(ctx, k => { k.moveTo(x1, y1); k.lineTo(tx, ty); k.lineTo(x2, y2); k.closePath(); }, lgrad(ctx, x1, ty, x2, y1, [[0, '#F0FDFF'], [1, '#6EBFDE']]), '#FFFFFF', 0.7);
      }
      ctx.restore();
      return;
    }
    if (id === 'hat_rune') {
      ctx.save();
      ctx.shadowColor = 'rgba(215,175,255,0.8)'; ctx.shadowBlur = 6;
      pshape(ctx, k => { k.moveTo(4, 21); k.lineTo(7, 12); k.lineTo(11, 18); k.lineTo(16, 7); k.lineTo(21, 18); k.lineTo(25, 12); k.lineTo(28, 21); k.quadraticCurveTo(16, 25, 4, 21); },
        lgrad(ctx, 4, 10, 28, 23, [[0, '#FCEAA8'], [0.5, '#D9A938'], [1, '#946814']]), '#5E3E10', 1);
      pshape(ctx, k => k.arc(16, 19, 2.6, 0, Math.PI * 2), '#9B62DC', '#4A2470', 0.8);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#FFF2B8';
      for (const [mx, my] of [[6, 6], [26, 5], [16, 2]]) { ctx.beginPath(); ctx.arc(mx, my, 1.1, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      return;
    }
    if (id === 'acc_bag') {
      ctx.save();
      ctx.strokeStyle = '#5E3A20'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(16, 17, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      pshape(ctx, k => k.roundRect(7, 14, 18, 15, 3), lgrad(ctx, 7, 14, 25, 29, [[0, '#B97C4D'], [1, '#6B3E20']]), '#3B2110', 1.2);
      pshape(ctx, k => { k.moveTo(7, 16); k.lineTo(25, 16); k.lineTo(24, 22); k.quadraticCurveTo(16, 25, 8, 22); k.closePath(); }, '#A5683D', '#3B2110', 1);
      pshape(ctx, k => k.roundRect(14, 20, 4, 5, 1), '#F4D57A', '#5E3E0C', 0.8);
      ctx.restore();
      return;
    }
    if (id === 'acc_icicle') {
      ctx.save();
      ctx.strokeStyle = '#CFDCE8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(16, 11, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.shadowColor = 'rgba(130,230,255,0.85)'; ctx.shadowBlur = 7;
      pshape(ctx, k => { k.moveTo(16, 15); k.lineTo(22, 21); k.lineTo(16, 30); k.lineTo(10, 21); k.closePath(); }, lgrad(ctx, 10, 15, 22, 30, [[0, '#FFFFFF'], [0.45, '#B6ECFA'], [1, '#5EB6DC']]), '#F2FFFF', 1);
      ctx.restore();
      return;
    }
    if (id === 'acc_rune') {
      ctx.save();
      ctx.strokeStyle = '#C9A227'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(16, 11, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.shadowColor = 'rgba(255,210,90,0.8)'; ctx.shadowBlur = 6;
      pshape(ctx, k => { k.moveTo(16, 14); k.lineTo(24, 21.5); k.lineTo(16, 29); k.lineTo(8, 21.5); k.closePath(); }, lgrad(ctx, 8, 14, 24, 29, [[0, '#FCE99E'], [0.5, '#D4A334'], [1, '#8E6114']]), '#5A3A0C', 1.2);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#5E3B0C'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(16, 25); ctx.moveTo(13, 20); ctx.lineTo(19, 20); ctx.moveTo(13, 23); ctx.lineTo(19, 23); ctx.stroke();
      ctx.restore();
    }
  }

  function drawItemIconHD(id, scale = 3) {
    const { c, ctx } = canvas(32 * scale, 32 * scale);
    ctx.scale(scale, scale);
    if (SD.OUTFITS && SD.OUTFITS[id]) paintOutfitIcon(ctx, id);
    else paintItemIcon(ctx, id);
    washInk(ctx,32,32);
    return c;
  }
  function getItemIcon(id) {
    if (!iconCache[id]) iconCache[id] = drawItemIconHD(id);
    return iconCache[id];
  }

  // 未点亮图鉴剪影：取原精灵涂成灰影
  function getSilhouette(kind, ref, outfitIds) {
    let src;
    if (kind === '人物志') src = getNPCSprite(POINT_STYLE[ref] || 'clerk', 0);
    else if (kind === '器物录') src = getNPCSprite(POINT_STYLE[ref] || 'stone_glow', 0);
    else src = getItemIcon(ref);
    const { c, ctx } = canvas(src.width, src.height);
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#6B6154';
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // Canvas 不继承页面字体。首次绘字时读取根元素的字体栈，供测宽和绘制共用。
  let fontFamily;
  function canvasFont(size, weight = 'normal') {
    fontFamily ??= getComputedStyle(document.documentElement).fontFamily;
    return `${weight} ${size}px ${fontFamily}`;
  }

  SD.art = {
    canvasFont,
    PAL, getTile, drawGround, drawDoor, drawCrossing, drawHero, drawHeroHD, preloadHeroHD, heroPortraitReady, drawItemIconHD, getNPCSprite, POINT_STYLE, drawSceneObject, getItemIcon, getSilhouette, shadeColor,
    styleForPoint(ptId) { return POINT_STYLE[ptId] || 'clerk'; },
  };
})();
