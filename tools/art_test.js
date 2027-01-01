// 浏览器内绘制图版，核对点位映射、精灵尺寸与透明边距。
module.exports = function artTest() {
  const {art,MAPS,NPC_PT,CODEX,OUTFITS,ITEMS}=SD;
  const sheet=document.createElement('canvas');
  sheet.width=1432;sheet.height=1116;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#2c2117';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.strokeStyle='#b4955e';ctx.strokeRect(10,10,1412,1096);
  ctx.textAlign='center';
  ctx.font='bold 28px SimSun,serif';ctx.fillStyle='#f2deaf';
  ctx.fillText('寂 静 之 所   ·   人 物 志',716,56);
  const count = new Set();
  for (const m of MAPS) for(const p of m.points) {
    if (!art.POINT_STYLE[p.id]) throw Error('缺少点位图像 '+p.id);
    const style=art.styleForPoint(p.id);
    for(const frame of [0,1]){
      const sp=art.getNPCSprite(style,frame);
      if(!sp.getContext('2d').getImageData(0,0,sp.width,sp.height).data.some(x=>x)) throw Error('空图 '+p.id);
    }
    count.add(p.id);
  }
  function portrait(sp,label,n){
    const x=38+n%10*136,y=82+Math.floor(n/10)*252;
    ctx.fillStyle='#e9d9b9';ctx.fillRect(x,y,132,244);
    const g=ctx.createLinearGradient(x,y,x,y+195);
    g.addColorStop(0,'#c5b18f');g.addColorStop(1,'#e8d9b9');
    ctx.fillStyle=g;ctx.fillRect(x+5,y+5,122,193);
    ctx.strokeStyle='#755635';ctx.strokeRect(x+5,y+5,122,193);
    const h=Math.min(179,131*sp.height/sp.width),w=h*sp.width/sp.height;
    ctx.drawImage(sp,x+66-w/2,y+98-h/2,w,h);
    ctx.fillStyle='#302014';ctx.font='bold 16px SimSun,serif';
    ctx.fillText(label,x+66,y+226,124);
  }
  const looks=[
    ['gray',null,null],['green','wreath','bag'],['purple','iron',null],
    ['ice','crystal','icicle'],['gold','rune','rune']
  ];
  looks.forEach(([cloak,hat,acc],i)=>{
    const outfit={cloak:'cloak_'+cloak,hat:hat&&'hat_'+hat,accessory:acc&&'acc_'+acc};
    portrait(art.drawHeroHD(outfit,'down',0,6),OUTFITS[outfit.cloak].name,i);
    for(const dir of ['up','left','down','right']) for(let j=0;j<4;j++)art.drawHero(outfit,dir,j);
  });
  Object.entries(NPC_PT).forEach(([id,pid],i)=>{
    portrait(art.getNPCSprite(art.styleForPoint(pid)),CODEX.find(e=>e.id===id).name,5+i);
  });
  const extra=['desk_book','wall_echo','signpost','well','cache','bridge_mech','mirror_ice','vane','core_slab','broken_stele'];
  extra.forEach((s,i)=>portrait(art.getNPCSprite(s),['登记簿','墙上回声','路标','古井','侧牢暗格','冰桥机关','冰镜','风向标','核心符文台','断碑'][i],30+i));
  for(const key of [...Object.keys(ITEMS),...Object.keys(OUTFITS)])art.getItemIcon(key);
  return {image:sheet.toDataURL().split(',')[1],points:count.size,actors:Object.keys(NPC_PT).length};
};
