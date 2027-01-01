/* 《寂静之所》固定机位分镜。底画保持静止，局部动画使用播放器的镜头时钟。 */
(function (SD) {
  'use strict';
  const {sin, cos, PI, abs, min, max} = Math;
  const clamp = v => min(1, max(0, v));
  const smooth = v => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const frac = x => x - Math.floor(x);
  const random = n => frac(sin(n * 37.293 + 0.54) * 43758.54);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Map();

  function readImageUrl(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  function readImage(name) {
    return readImageUrl('assets/comic/' + name + '.png');
  }

  async function loadChapter(id) {
    // 正式剧情底图：与主页一致的奇幻厚涂油画独立镜头（1920×1080 JPG）。
    const oil = await Promise.all(Array.from({ length: 6 }, (_, i) => readImageUrl(`assets/comic/oil/${id}-${i + 1}.jpg`)));
    if (oil.every(Boolean)) return [null, null, false, oil];
    // 新底图缺失时整章回退旧图集，避免同章内新旧画风跳变。
    const ink = await readImage('ink/' + id);
    if (ink) return [ink, null, true, null];
    console.warn('分镜使用原版图集', id);
    const legacy = await Promise.all([readImage(id), id === 'intro' ? readImage('departure') : null]);
    return [legacy[0], legacy[1], false, null];
  }

  function load(id) {
    if (!images.has(id)) images.set(id, loadChapter(id));
    return images.get(id);
  }

  // 坐标为各格内部的百分比。主光源、第二光源或呼气位置均跟随画中实物。
  const originalShots = {
    intro: [
      ['sun foliage',77,42], ['lamp',22,48], ['dust'],
      ['lamp breath',8.6,39,51,25], ['sun',53,12], ['foliage']
    ],
    gate: [
      ['foliage'], ['sun',18,13], ['dust'],
      ['lamp',12,44], ['lamp',49,39], ['lamp',9,9]
    ],
    forest: [
      ['lamp mist',8.5,45], ['sun',23,10], ['foliage sun',81,16],
      ['mist spirit',78,32], ['dust'], ['lamp water',59,68,27,77]
    ],
    crypt: [
      ['mist foliage'], ['sun',35,14], ['gather',53,31],
      ['glint',67,22], ['mist water',0,0,48,78], ['lamp embers',61,14]
    ],
    ice: [
      ['glint',76,31], ['impact',74.5,43], ['tide mist'],
      ['snow lamp',85,67], ['frost'], ['snow glint',56,9]
    ],
    altar: [
      ['snow bridge'], ['breath',47,45], ['glint',56,31],
      ['sun',56,10], ['dim',51,47], ['spirit mist',61,40]
    ],
    homecoming: [
      ['spirit',77,36], ['release',50,52], ['return'],
      ['sun',80,56], ['sun',68,8], ['sun foliage',44,12]
    ],
    silence: [
      ['dim',83,44], ['impact',63,41], ['mist dim',36,39],
      ['snow',23,53], ['mist autumn'], ['autumn']
    ],
    lastpage: [
      ['stars'], ['sun',65,19], ['glint',80,28],
      ['lamp',81,31], ['sun',79,13], ['sun foliage',49,26]
    ]
  };

  // 两层可平铺的分形噪声。原画内的流雾和全屏云幕共用同一块纹理。
  let texture;
  function cloudTexture() {
    if (texture) return texture;
    const n = 512;
    texture = new Float32Array(n * n);
    for (let size = 128; size >= 2; size /= 2) {
      const side = n / size, mask = side - 1;
      const grid = Float32Array.from({length:side * side}, (_, i) => random(i + size * 97) - .5);
      const weight = .54 * (size / 128) ** .62;
      const fade = Float32Array.from({length:size}, (_, i) => smooth(i / size));
      for (let y = 0; y < n; y++) {
        const iy = Math.floor(y / size), a = iy * side, b = ((iy + 1) & mask) * side;
        const v = fade[y % size];
        for (let x = 0; x < n; x++) {
          const ix = Math.floor(x / size), j = (ix + 1) & mask, u = fade[x % size];
          const top = grid[a+ix] * (1-u) + grid[a+j] * u;
          const bottom = grid[b+ix] * (1-u) + grid[b+j] * u;
          texture[y*n+x] += weight * (top + (bottom-top) * v);
        }
      }
    }
    return texture;
  }

  // cover 从外缘聚拢，到完全遮住场景才切屏。reveal 把左右两片云从中央吹向边缘。
  function clouds(canvas) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const frame = ctx.createImageData(w, h), pixels = frame.data, noise = cloudTexture();
    const at = (x,y) => noise[((y & 511) << 9) | (x & 511)];
    return (opening, p) => {
      const amount = opening ? 1 - p : p;
      const travel = (opening ? 1 : -1) * (1 - amount);
      const shift = (still.matches ? 0 : travel * 123);
      const radius = 1.82 * (1 - amount) - .41;
      let i = 0;
      for (let y = 0; y < h; y++) {
        const v = (y/h - .49) * 1.45;
        for (let x = 0; x < w; x++) {
          const u = (x/w - .5) * 2;
          const drift = shift * max(-1, min(1, u * 3));
          const a = at(x - drift + 102, y * 1.6 + shift * .32);
          const b = at(2.15*x - drift*1.3 + a*68, y*2.6 + 147 - shift*.43);
          const c = at(4*x + b*64 - drift*2, y*4.3 + 80 + a*41);
          const density = .68*a + .56*b + .21*c;
          const d = Math.sqrt(u*u + v*v) + density * .72;
          const alpha = smooth((d - radius + .2) / .39);
          const light = 190 + 120*density - 26*v - 11*abs(u) + 18*(1-alpha);
          pixels[i++] = light + 13;
          pixels[i++] = light + 9;
          pixels[i++] = light + 2;
          pixels[i++] = 255 * (still.matches ? amount : clamp(alpha * 1.08 + smooth((amount-.72)/.28)));
        }
      }
      ctx.putImageData(frame,0,0);
    };
  }

  function glow(g, x, y, r, color, power) {
    const grad = g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);
    grad.addColorStop(1,'transparent');
    g.save();
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = clamp(power);
    g.fillStyle = grad;
    g.fillRect(x-r,y-r,2*r,2*r);
    g.restore();
  }

  let haze;
  function mist(g,t) {
    if (!haze) {
      haze = document.createElement('canvas');
      haze.width = haze.height = 512;
      const ctx = haze.getContext('2d'), img = ctx.createImageData(512,512);
      cloudTexture().forEach((value,i) => {
        const opacity = clamp(value * 2.6 + .4) * sin(PI * (i >> 9) / 512) ** 2;
        img.data.set([218,222,209,Math.round(124*opacity)],i*4);
      });
      ctx.putImageData(img,0,0);
    }
    for (let j = 0; j < 2; j++) {
      const x = (t * (5 + 6*j) + j*437) % 1100;
      g.globalAlpha = .31 - j*.08;
      for (const left of [x-1100,x]) g.drawImage(haze,left,80+j*120,1100,420-j*110);
    }
    g.globalAlpha = 1;
  }

  // 光尘、雪与树叶都只在画面内部缓慢运动，不改动人物和背景。
  function air(g,t,fx) {
    const snow = fx.includes('snow'), autumn = fx.includes('autumn');
    const leaves = autumn || fx.includes('foliage');
    const frost = fx==='frost';
    for (let i = 1; i <= (snow ? 45 : 14); i++) {
      const z = random(i)*.8+.2, speed = t*z;
      const x = frac(random(i+90) + speed*(snow ? .023 : .004))*1020-10 + 3*sin(t+i);
      const y = frac(random(i+200) + speed*(snow ? .075 : -.017))*574-6;
      g.fillStyle = snow || frost ? '#ecfbff' : '#fff1b7';
      g.globalAlpha = (.3+.19*sin(t*1.2+i))*z;
      g.beginPath(); g.arc(x,y,.45+z*(snow ? 1.85 : 1.05),0,PI*2); g.fill();
    }
    if (leaves) for (let i = 0; i < 5; i++) {
      const z = random(i+41), phase = t*(.56+z*.5)+i*17;
      // 让落叶掠过画面两边，避开中间的表情和字幕。
      const age = frac(random(i+12)+(.048+.026*z)*t);
      const edge = 40+random(i+7)*180+24*sin(phase)+42*age;
      g.save();
      g.translate(i%2 && !autumn ? 1000-edge : edge, age*523-26+10*sin(phase*1.34));
      g.rotate(.72*sin(phase)-.24);
      g.scale(.35+z*.7,(.35+z*.7)*cos(phase*1.4));
      g.globalAlpha = sin(PI*age)*.8;
      g.fillStyle = autumn ? '#ad6935' : (i%2 ? '#d6de4c' : '#a9c739');
      g.beginPath();g.moveTo(-10,1);g.quadraticCurveTo(-3,-6,10,-2);
      g.quadraticCurveTo(1,5,-10,1);g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // 呼出的薄雾先聚后散。每次间隔四秒左右，轨迹从嘴边向上弯曲。
  function wisp(g,x,y,t) {
    const cycle = frac(t/4.3);
    for (let i = 0; i < 18; i++) {
      const p = (cycle-i*.009)/.72;
      if (p<0 || p>1) continue;
      const u = x+104*p+9*p*sin(6*p+i*.15);
      const v = y-64*p*p+4*p*cos(6*p+i);
      glow(g,u,v,3+22*p,'#f2fbff',sin(PI*p)*.057);
    }
  }

  // 一小簇火星，飞散后即熄灭。
  function sparks(g,x,y,t,impact) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 19; i++) {
      const age = impact ? (t-.5-random(i)*.13)/.96 : frac(t*.46+random(i));
      if (age<0 || age>1) continue;
      const speed = 52+124*random(i+13), angle = random(i+7)*2*PI;
      const vx = impact ? speed*cos(angle) : 13*cos(angle+t);
      const vy = impact ? speed*sin(angle) : -speed*.55;
      const px = x+age*vx, py = y+age*vy+(impact?62*age*age:0);
      g.globalAlpha = (1-age)*.69;g.strokeStyle = '#ffad59'; g.lineWidth = .8+random(i);
      g.beginPath();g.moveTo(px,py);g.lineTo(px+vx*.037,py+(vy+(impact?124*age:0))*.037);g.stroke();
    }
    g.restore();
    if (impact) glow(g,x,y,94,'#ffcc69',.45*Math.exp(-abs(t-.56)*7));
  }

  // 回响在封存、倒流、释放三个阶段有不同的轨迹。
  function voices(g,fx,t) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let j = 1; j <= 29; j++) {
      const p = frac(random(j)+t*(.09+random(j+1)*.08));
      const r = random(j+15)-.5, side = j%2 ? -1 : 1;
      let x,y;
      if (fx.includes('tide')) {
        x = 128+p*743; y = 417-p*274+15*sin(p*14+t)+r*34;
      } else if (fx === 'return') {
        x = 72+p*778; y = 93+p*209+65*sin(p*PI)+r*38+9*sin(t+p*8);
      } else if (fx === 'gather') {
        x = 530+side*460*(1-p); y = 180+(1-p)*(60+340*r)+24*sin(p*8+t);
      } else {
        x = 500+side*p*(520+160*r); y = 285-p*(230+330*r)+33*sin(7*p+j);
      }
      g.globalAlpha = sin(p*PI)*.42;
      g.fillStyle = fx.includes('tide') ? '#9abad2' : '#ffb953';
      if (j%6===0 && fx==='release') {
        g.font = '16px "Times New Roman", SimSun, "宋体", serif';
        g.fillText('誓约祈祷思念告别故乡'[j/6%10],x,y);
      } else {
        g.beginPath();g.ellipse(x,y,1.1,3.6+r*4,side*.9,0,2*PI);g.fill();
      }
    }
    g.restore();
  }

  function effects(g,shot,t,p) {
    const [fx,ax,ay,bx,by] = shot;
    const x = ax*10, y = ay*5.625, pulse = .5+.5*sin(t*1.61);
    if (fx.includes('mist')) mist(g,t);
    if (fx.includes('breath')) wisp(g,(bx||ax)*10,(by||ay)*5.625,t);
    if (fx.includes('lamp')) {
      const fire = .41+.07*sin(t*4.2)+.05*sin(t*7.5)+.06*pulse;
      glow(g,x,y,126,'#ffae4b',fire*.58);
      glow(g,x+sin(t*4),y,31,'#ffe382',fire);
    }
    if (fx.includes('sun')) glow(g,x,y,210,'#ffd183',.06+.09*pulse);
    if (fx.includes('water')) {
      g.save();g.strokeStyle = '#f8fbff';
      for(let i=0;i<16;i++){
        const u = bx*10+random(i)*110-55+sin(t+i)*6, v = by*5.625+random(i+60)*51-25;
        g.globalAlpha = .16+.16*sin(2*t+i);g.lineWidth = .8+random(i+5);
        g.beginPath();g.moveTo(u,v);g.lineTo(u+12+5*sin(t*2+i),v-1);g.stroke();
      }
      g.restore();
    }
    if (fx.includes('dim')) {
      glow(g,x,y,147,'#a4eeff',.34*(1-p));
      g.fillStyle = 'rgba(12,23,46,' + (.18*smooth(p)) + ')';
      g.fillRect(0,0,1000,563);
    }
    if (fx.includes('glint') || fx.includes('spirit')) {
      glow(g,x,y,fx.includes('spirit') ? 180 : 61,'#b6ebff',.08+.23*pulse);
    }
    if (fx.includes('impact') || fx.includes('embers')) sparks(g,x,y,t,fx==='impact');
    if (/gather|release|tide|return/.test(fx)) voices(g,fx,t);
    if (fx==='release') glow(g,x,y,196,'#ffcf6e',.16+.11*pulse);
    if (fx==='stars') {
      // 四颗画中的星与最后一粒从书页上亮起的回响。
      for (const [u,v] of [[226,91],[271,150],[327,207],[402,253]]) {
        glow(g,u,v,36,'#ffcd68',.35+.2*sin(t*2+u));
      }
      const q = smooth(t/1.8);
      g.save();
      g.translate(477,288);
      g.globalAlpha = q;
      glow(g,0,0,27,'#ffd663',q*(.52+.3*pulse));
      g.fillStyle = '#fff0ad';g.beginPath();
      for (let i=0;i<10;i++) {
        const a=i*PI/5-PI/2, r=i%2 ? 4 : 10;
        g.lineTo(r*cos(a),r*sin(a));
      }
      g.fill();g.restore();
    }
    if (fx.includes('bridge')) {
      for(let j=0;j<19;j++){
        const q = j/18, bright = max(0,1-abs(p*1.37-q)*6);
        glow(g,275+605*q,374-234*q+19*sin(PI*q),50,'#aff6ff',bright*.48);
      }
    }
    air(g,t,fx);
  }

  // 新版局部动画以各格左上角为原点，单位为原画像素，与底画共用同一个裁切变换。
  const gold = '#ffd17e', ice = '#a3e6ff';

  // 一束侧光由几道明暗不同的窄光组成，浮尘与光柱分别运动。
  function sun(g,t,x,y,dx,amount=1) {
    const a = amount*(.83+.17*sin(t*1.27));
    glow(g,x,y,134,gold,.23*a);
    g.save();
    g.globalCompositeOperation = 'screen';
    const light = g.createLinearGradient(x,y,x+dx,y+295);
    light.addColorStop(0,'#fff3ba');
    light.addColorStop(1,'transparent');
    g.fillStyle = light;
    for (let j=0;j<4;j++) {
      const u = x + (j-2)*13 + sin(t*.4+j)*3;
      const v = u + dx + 24*(j-1);
      g.globalAlpha = a*(.051+.045*sin(j+1.2));
      g.beginPath();g.moveTo(u-6,y);g.lineTo(u+6,y);
      g.lineTo(v+20,y+317);g.lineTo(v-14,y+317);g.fill();
    }
    g.restore();
  }

  // 烛芯不移，火舌随风偏折。油灯、壁烛、营火、地窟火把共用不同尺寸及风向。
  function flame(g,t,x,y,h,wind=0) {
    const f = t+x, bend = wind+.12*sin(4*f)+.07*cos(8*f);
    const b = h*(1+.11*sin(5.4*f)+.09*cos(8.1*f));
    glow(g,x,y-b*.36,h*3.1,'#ff9b32',.24+.12*sin(f*4)+.06*sin(f*7));
    g.save();
    g.translate(x,y);g.scale(h,b);
    g.globalCompositeOperation = 'screen';
    for (const color of ['#ff9422','#fff5ac']) {
      g.fillStyle=color;g.globalAlpha=.72;
      g.beginPath();g.moveTo(-.12,0);
      g.bezierCurveTo(-.36,-.41,bend+.11,-.62,bend,-1);
      g.bezierCurveTo(bend+.09,-.64,.29,-.32,.11,0);g.fill();
      g.scale(.65,.69);
    }
    g.restore();
  }

  function gleam(g,t,x,y,r=8,color=gold) {
    const a = max(0,cos(1.57*t+.12*x))**8;
    if (a<.01) return;
    glow(g,x,y,r*2.6,color,.48*a);
    g.save();
    g.translate(x,y); g.rotate(.14*sin(2*t));g.scale(r*a,r*a*1.45);
    g.globalAlpha=.87*a;g.fillStyle='#fffbe0';g.beginPath();
    g.moveTo(1,0);
    for (let j=0;j<4;j++) {g.quadraticCurveTo(.06,.06,0,1);g.rotate(PI/2);}
    g.fill();g.restore();
  }

  function ripples(g,t,x,y,size,color) {
    g.save();
    g.strokeStyle=color;
    for(let i=0;i<3;i++){
      const q=frac(t*.41+i/3), r=size*(.1+q*.9);
      g.globalAlpha=.36*sin(PI*q)*(1-q);
      g.lineWidth=1.3-q;
      g.beginPath();g.ellipse(x,y,r,.15*r,0,0,PI*2);g.stroke();
    }
    g.restore();
  }

  // 沿画中的弯曲光带移动，尾迹沿曲线逐渐变淡。也用于逐段点亮冰桥和石碑。
  function echo(g,points,phase,color,strength=1) {
    if (phase<=0 || phase>=1 || strength<=0) return;
    const at = u => {
      const d = clamp(u)*(points.length-1);
      const i = min(points.length-2,Math.floor(d)), w=d-i;
      const [x,y]=points[i], [xx,yy]=points[i+1];
      return [x+(xx-x)*w,y+(yy-y)*w];
    };
    const a=strength*sin(PI*phase)**.55;
    const [x,y]=at(phase);
    glow(g,x,y,24,color,.51*a);
    g.save();g.globalCompositeOperation='screen';g.lineCap='round';
    g.strokeStyle=color;
    let [u,v]=[x,y];
    for(let i=1;i<=14;i++) {
      const [s,h]=at(phase-.012*i);
      g.globalAlpha=a*(1-i/15);g.lineWidth=2-i/9;
      g.beginPath();g.moveTo(u,v);g.lineTo(s,h);g.stroke();
      u=s;v=h;
    }
    g.globalAlpha=a;g.fillStyle='#fff9e8';
    g.beginPath();g.arc(x,y,1.7,0,2*PI);g.fill();g.restore();
  }

  function camp(g,t) {
    flame(g,t,380,291,55,.16);
    flame(g,t,367,294,30,-.18);
    sparks(g,380,274,t,false);
    for(let i=0;i<12;i++) {
      const q=frac(t*.22+i/12);
      glow(g,382+q*(33+16*sin(7*q-t)),272-121*q,6+20*q,'#d2dadd',.11*sin(PI*q));
    }
    for(const x of [242,325,405]) ripples(g,t+x,x,188,36,ice);
    glow(g,504,282,59,'#ffb735',.34+.10*sin(4*t));
    flame(g,t,504,300,28);
  }

  function iceBridge(g,t,p) {
    // 第一行旁白响起时，从脚边沿每块碎冰逐一亮到门口。
    const tiles = [[211,249],[260,224],[314,197],[364,187],[419,169],
      [463,154],[488,145],[533,134],[570,125],[582,112],[608,100]];
    const q = smooth(p*1.9);
    echo(g,tiles,q,ice);
    tiles.forEach(([x,y],i)=>{
      const a = max(0,1-abs(q*11-i)*.62);
      glow(g,x,y,43-i*2,ice,a*.72);
      if (a>.2) gleam(g,t,x,y,7,ice);
    });
    glow(g,610,90,63,gold,.32*q);
  }

  function awaken(g,t,p) {
    const q = smooth((p-.08)*2.7);
    glow(g,410,168,170,'#fff6cc',.22*q);
    ripples(g,t,409,298,104,gold);
    for(const x of [96,636]) {
      echo(g,[[x,172],[x,125],[x,85],[x,45]],frac(t*.29),gold,.86);
      glow(g,x,110,58,gold,.12+.12*sin(2*t));
    }
    for(let i=0;i<20;i++) {
      const u=frac(random(i)+.18*t);
      const x=410+(i%2?1:-1)*(106-55*u+22*sin(t+i));
      glow(g,x,305-249*u,2+random(i+13)*3,'#ffedba',q*.74*sin(PI*u));
    }
  }

  function journal(g,t,p) {
    const q=smooth((p-.08)*1.36);
    // 四道来自拱廊的星光，加上书脊旁的第五道，落点都是封面的树徽。
    const stars=[[151,58],[180,98],[225,134],[280,167],[347,207]];
    stars.forEach(([x,y],i)=>{
      glow(g,x,y,24,gold,.32+.16*sin(t*2+i));
      const u=smooth(q*1.5-i*.122);
      echo(g,[[x,y],[x-43,y+8],[x-52,y+32],[x-25,173+i*9],[304,198],[368,214],[395,239]],u,gold);
    });
    glow(g,395,239,82,gold,.57*smooth((p-.54)*3.8));
  }

  // 每个镜头的空气层和实物光效。t 为本镜秒数，p 为本镜的相对时间。
  // 回响有明确来路和去向：收进晶石、从村庄被抽走、向山谷释放。
  const inkShots = {
    intro: [
      ['foliage', (g,t)=>{sun(g,t,493,137,-115);gleam(g,t,143,245);} ],
      ['dust', (g,t)=>{
        flame(g,t,159,187,23);flame(g,t,276,210,15);flame(g,t,366,235,11);
        gleam(g,t,558,116);
      }],
      ['dust', (g,t,p)=>glow(g,354,193,73,gold,.36*(1-smooth(p*1.8)))],
      ['dust', (g,t)=>{flame(g,t,70,169,31);wisp(g,363,93,t);sun(g,t,598,20,-192,.66);} ],
      ['dust', (g,t)=>{sun(g,t,377,0,-96);gleam(g,t,349,248,5);} ],
      ['foliage', (g,t)=>{sun(g,t,618,75,-112);gleam(g,t,569,263,6,ice);} ]
    ],
    gate: [
      ['foliage', (g,t)=>{sun(g,t,186,10,155);gleam(g,t,529,74);} ],
      ['dust', (g,t)=>gleam(g,t,508,67,9)],
      ['dust', (g,t)=>{flame(g,t,43,44,19);flame(g,t,656,45,16);gleam(g,t,598,143,5);} ],
      ['dust', (g,t)=>{flame(g,t,51,179,50);flame(g,t,610,58,13);flame(g,t,95,58,12);} ],
      ['dust', (g,t)=>{
        glow(g,107,28,153,gold,.22+.11*sin(t*3.4));
        gleam(g,t,590,285,6);
      }],
      ['dust', (g,t)=>{flame(g,t,653,154,40);flame(g,t,269,47,16);gleam(g,t,503,92,4);} ]
    ],
    forest: [
      ['mist foliage', (g,t)=>{flame(g,t,81,176,30);sun(g,t,419,0,-110,.66);} ],
      ['dust', (g,t)=>{
        flame(g,t,210,14,16);
        // 视线落在最后一行没有归期的记录上。
        const q=smooth((t-.35)/2.6);
        glow(g,110+151*q,321-36*q,47,gold,.36*sin(PI*q));
      }],
      ['foliage', (g,t)=>{
        sun(g,t,587,18,-117);
        echo(g,[[260,139],[227,114],[217,91],[238,65],[260,52],[268,29],[254,16],[237,27]],frac(t*.21),gold);
      }],
      ['mist', (g,t)=>{
        glow(g,517,99,96,ice,.16+.12*sin(t*1.4));
        echo(g,[[330,255],[372,209],[416,187],[458,174],[489,145],[525,96],[550,65]],frac(t*.18),ice,.75);
      }],
      ['dust', (g,t)=>{gleam(g,t,377,259,9);glow(g,396,278,59,gold,.1+.08*sin(t*2));} ],
      ['mist',camp]
    ],
    crypt: [
      ['mist foliage', (g,t)=>{
        gleam(g,t,375,112);
        echo(g,[[616,126],[573,171],[541,184],[511,177],[460,165],[416,185]],frac(t*.26),gold);
      }],
      ['dust', (g,t)=>{sun(g,t,269,51,32);gleam(g,t,297,291,5);} ],
      ['dust', (g,t)=>{
        flame(g,t,34,162,24);flame(g,t,654,159,21);
        echo(g,[[42,221],[118,159],[163,145],[246,157],[277,146],[335,105],[365,95]],frac(t*.32),gold);
        echo(g,[[646,169],[564,174],[535,137],[476,135],[421,121],[365,95]],frac(.58+t*.32),gold);
        glow(g,365,95,95,ice,.21+.13*sin(t*2));
      }],
      ['dust', (g,t)=>gleam(g,t,458,77,7,ice)],
      ['mist', (g,t)=>{
        // 水滴从铁栅上沿落下，到达积水时泛起涟漪。
        const q=frac(t*.54);
        if (q<.42) {
          const y=24+293*(q/.42)**2;
          g.fillStyle='rgba(189,224,255,.6)';g.fillRect(337,y,1.2,2+q*13);
        } else ripples(g,(q-.42)/.58/.41,337,317,46,ice);
        gleam(g,t,420,166,6);
      }],
      ['dust', (g,t)=>{
        flame(g,t,426,77,59,-.66);sparks(g,407,43,t,false);
        glow(g,557,156,124,gold,.15+.06*sin(t*5));
      }]
    ],
    ice: [
      ['dust', (g,t)=>{glow(g,499,135,104,ice,.21+.08*sin(t*3));gleam(g,t,284,109,9,ice);} ],
      ['frost', (g,t)=>{
        sparks(g,533,172,t,true);
        echo(g,[[533,172],[550,152],[569,120],[583,100],[580,79],[594,44],[593,4]],(t-.56)*.8,ice);
        echo(g,[[533,172],[514,212],[513,243],[493,262],[471,312]],t-.56,ice);
      }],
      ['mist', (g,t)=>{
        echo(g,[[81,271],[93,249],[130,237],[171,207],[202,190],[237,195],[361,142],[411,139],[497,122],[580,95]],frac(t*.14),ice);
        echo(g,[[205,262],[250,230],[305,225],[349,214],[403,181],[453,188],[526,162],[580,95]],frac(.33+t*.14),ice,.8);
      }],
      ['snow', (g,t)=>{gleam(g,t,390,272,8,ice);gleam(g,t,474,193,6,ice);} ],
      ['frost', (g,t,p)=>{
        glow(g,473,165,123,ice,.19*smooth((p-.38)*3));
        gleam(g,t,552,251,6,ice);
      }],
      ['snow', (g,t,p)=>{
        for (const x of [364,384]) glow(g,x,34,15,'#ffad32',.17+.57*smooth(p*2));
        gleam(g,t,381,166,9,ice);gleam(g,t,467,89,6,ice);
      }]
    ],
    altar: [
      ['snow',iceBridge],
      ['frost', (g,t)=>{wisp(g,318,150,t);gleam(g,t,281,135,4,ice);} ],
      ['dust', (g,t)=>{
        glow(g,382,98,88,ice,.21+.11*sin(t*1.7));
        for (const x of [120,619]) glow(g,x,148,55,gold,.15+.12*sin(t*2));
        gleam(g,t,510,327);
      }],
      ['dust', (g,t)=>sun(g,t,385,32,-89,1.5)],
      ['frost', (g,t,p)=>{
        glow(g,315,207,130,ice,.33*(1-p));
        g.fillStyle='rgba(15,7,32,'+.34*smooth(p)+')';g.fillRect(0,0,687,382);
      }],
      ['mist',awaken]
    ],
    homecoming: [
      ['dust', (g,t)=>{glow(g,503,124,166,gold,.15+.1*sin(t*1.8));gleam(g,t,262,119,4);} ],
      ['dust', (g,t,p)=>{
        glow(g,346,195,155,gold,.13+.35*smooth(p));
        if(p>.32) {
          g.save();g.scale(.687,.674);voices(g,'release',t);g.restore();
        }
      }],
      ['dust', (g,t)=>{
        const path=[[1,72],[56,104],[147,126],[220,164],[336,183],[474,182],[578,209],[545,229],[458,244],[430,262]];
        for(let i=0;i<4;i++) echo(g,path,frac(t*.19+i/4),gold);
      }],
      ['foliage', (g,t)=>{sun(g,t,562,182,-86);gleam(g,t,165,103);glow(g,142,172,86,gold,.28*max(0,sin(3*t)));} ],
      ['dust', (g,t)=>{sun(g,t,383,0,127);gleam(g,t,369,126,5);} ],
      ['foliage', (g,t,p)=>{
        sun(g,t,318,14,72,.68+.85*smooth(p));
        gleam(g,t,501,127,4);
      }]
    ],
    silence: [
      ['frost', (g,t,p)=>glow(g,575,145,122,ice,.46*(1-smooth(p)))],
      ['dust', (g,t)=>sparks(g,429,165,t,true)],
      ['mist', (g,t,p)=>{
        glow(g,294,159,170,ice,.25*(1-p));
        g.fillStyle='rgba(10,9,28,'+.39*smooth(p)+')';g.fillRect(0,0,687,382);
      }],
      ['snow', (g,t,p)=>glow(g,157,200,62,gold,.7*(1-smooth(1.7*p)))],
      ['mist autumn'],['autumn']
    ],
    lastpage: [
      ['dust',journal],
      ['dust', (g,t,p)=>{
        sun(g,t,476,18,-56);
        const q=smooth(p*1.3);
        glow(g,310+129*q,71+190*q,89,gold,.43*sin(PI*q));
        gleam(g,t,502,145);
      }],
      ['dust', (g,t)=>{glow(g,546,106,85,ice,.17+.1*sin(t*2));gleam(g,t,544,95);} ],
      ['dust', (g,t)=>flame(g,t,566,136,43)],
      ['dust', (g,t)=>{sun(g,t,537,50,-214,1.35);gleam(g,t,609,302);} ],
      ['foliage', (g,t,p)=>sun(g,t,325,91,95,.8+1.2*smooth(p*1.2))]
    ]
  };

  // 避开各张图集的分隔线。适配不同屏幕时只按画布大小取景，
  // 同一个镜头的底图位置、比例与裁切范围永远不取决于时间。
  const rowEdges = {
    crypt: [0,371,743,1145],
    homecoming: [0,371,744,1145],
    altar: [0,380,763,1145]
  };
  const inkEdges = {
    crypt: [0,373,744,1145],
    homecoming: [0,381,740,1145],
    ice: [0,382,763,1145],
    altar: [0,382,763,1145],
    silence: [0,382,763,1145]
  };
  function draw(canvas,images,id,index,elapsed,duration) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const [sheet,departure,ink,oil] = images;
    if (oil && oil[index]) {
      const img = oil[index], iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const fit = max(w/iw,h/ih), dw = iw*fit, dh = ih*fit;
      g.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
      if (still.matches) return;
      // 油画底图只叠加轻量的空气尘埃、薄雾或落雪，不叠加旧水彩图集的位置光效坐标。
      const weather = inkShots[id]?.[index]?.[0] || 'dust';
      g.save();
      g.scale(w/1000,h/562.5);
      if (weather.includes('mist')) { g.globalAlpha = .45; mist(g,elapsed); g.globalAlpha = 1; }
      air(g,elapsed,weather === 'dust' ? 'dust' : weather);
      g.restore();
      return;
    }
    if (id==='intro' && index===5 && departure) {
      g.drawImage(departure,0,0,w,h);
    } else if (sheet) {
      const edges = (ink ? inkEdges : rowEdges)[id] || [0,381,763,1145];
      const row = index>>1, y = edges[row]+4, x = (index%2)*687+4;
      const sw = 679, sh = edges[row+1]-4-y;
      const fit = max(w/sw,h/sh);
      const dw = sw*fit, dh = sh*fit;
      g.drawImage(sheet,x,y,sw,sh,(w-dw)/2,(h-dh)/2,dw,dh);
      if (ink) {
        if (still.matches) return;
        const [weather,detail] = inkShots[id][index];
        g.save();
        g.translate((w-dw)/2,(h-dh)/2);
        g.scale(fit,fit);g.translate(-4,-4);
        detail?.(g,elapsed,clamp(elapsed/duration));
        g.scale(687/1000,(sh+8)/562.5);
        if (weather.includes('mist')) mist(g,elapsed);
        air(g,elapsed,weather);
        g.restore();
        return;
      }
    } else {
      g.fillStyle='#101c2b'; g.fillRect(0,0,w,h);
      return;
    }
    if (still.matches) return;
    g.save();
    g.scale(w/1000,h/562.5);
    effects(g,originalShots[id][index],elapsed,clamp(elapsed/duration));
    g.restore();
  }

  // 自动换镜仅淡化上一镜。暂停、手动切换和减少动态效果时直接显示定帧。
  function painter(canvas) {
    const previous = document.createElement('canvas');
    let last = -1;
    return (images,id,index,t,duration,cut=false) => {
      const dpr = min(1.5,window.devicePixelRatio || 1);
      const w = min(1920, Math.round(canvas.clientWidth*dpr)), h = Math.round(w*9/16);
      if (!w || !h) return;
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w; canvas.height=h; last=-1;
      }
      if (last!==index) {
        if (last>=0 && !cut && !still.matches) {
          previous.width=w; previous.height=h;
          previous.getContext('2d').drawImage(canvas,0,0);
        }
        last=index;
      }
      if (cut || t>=.45 || still.matches) {
        if (previous.width) previous.width=0;
      }
      draw(canvas,images,id,index,t,duration);
      if (previous.width) {
        const g=canvas.getContext('2d');
        g.save();
        g.globalAlpha=1-smooth(t/.45);
        g.drawImage(previous,0,0);
        g.restore();
      }
    };
  }
  SD.comicArt = {load, draw, painter, clouds};
})(window.SD);
