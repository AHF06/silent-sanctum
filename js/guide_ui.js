/* 地图、任务栏与对话窗口共用同一追踪目标。G 只带路，不提交答案。 */
(function(SD) {
  'use strict';
  const g=SD.guide, w=SD.world, $=id=>document.getElementById(id);
  const mode=()=>SD.ui.settings.guidance;
  const visible=()=>mode()!=='quiet' && !SD.autoplay?.running;
  const color={main:'#ffd461',side:'#8cc6d2',give:'#a6d99a',secret:'#dfafc7',lock:'#c6c4bf'};
  const symbols={main:'!',side:'!',give:'?',secret:'✦',lock:'▣'};
  let tracking='', targets=[], active=null, path=[], lastProgress='', lastChange=0, reminded=false, cardKey='';
  let mapPins=[], locks=new Map(), arrived=false;
  g.reset=()=>{
    tracking=''; targets=[]; path=[]; active=null; lastProgress=cardKey=''; mapPins=[];
    locks.clear(); arrived=false; g.walking=false;
  };
  g.cancel=()=>{
    if(!g.walking)return;
    g.walking=false;
    cardKey='';
    if($('guide-go')) $('guide-go').textContent='前往目标  G';
  };
  const near=t=>g.distance(t.point,w.player)<=t.reach;
  // 离开对话后只标记确实缺少的条件，已有的信物可在下次交谈时直接出示。
  function refreshLocks(){
    locks.clear();
    const st=SD.state, f=st.data.flags, held=new Set(Object.keys(st.currentBagMerged()).filter(k=>st.has(k)));
    for(const p of w.map.points){
      const id=p.id, t=SD.TEXTS[id], i=f['rounds_'+id]||0, r=t?.rounds?.[i];
      if(!r || !f['met_'+id] || f['done_'+id])continue;
      if(!SD.ui.checkDialogueGates(t,r,id,i,held))continue;
      const outfit=r.requireOutfit || (id==='m4_crystals'?'hat_wreath':null);
      if(outfit && st.data.outfitUnlocks[outfit] && !Object.values(st.data.equipped).includes(outfit))continue;
      if(['m2_elder','m3_prisoner','m4_pilgrim'].includes(id) && g.giveable(id).length)continue;
      const reason={
        m1_warden:'先找书记员领取木牌',m2_stone:'先找到火源',m2_deer:'先扶正路标',
        m2_elder:f['deliv:d_arrow']?'先拜访孩子或守灯人':'先找回折箭或旧信',
        m3_prisoner:'先找回婚戒或梳子',m3_tablet:'带上照明并读完三柱',m3_guard:'先取得头箍与符文',
        m3_scribe:'先取得狱卒钥匙',m4_pilgrim:'先带来火源',m4_mech:'先取得冰晶碎片',
        m5_core:'先点亮东西两翼',m5_phantom:'先取得圣所徽记'
      }[id] || '还缺少条件，请查看任务提示';
      locks.set(id,reason);
      if(!targets.some(t=>t.id===id))targets.push(g.task(id,reason,reason,'lock'));
    }
  }
  function track(id){
    g.cancel(); tracking=id; g.refresh();
  }
  g.go=()=>{
    if(!active || !visible() || !w.running || SD.ui.isModalOpen() || w.falling)return;
    if(g.walking){g.cancel();return;}
    SD.audio.init();
    w.pendingTarget=null; w.player.path=[]; w.bufDir=null;
    if(w.player.moving){g.walking=true;cardKey='';return;}
    if(near(active)){if(!g.interact() && active.id==='exit')w.handleGoal();return;}
    path=g.route(w,active);
    if(!path){SD.toast('暂时没有安全路线。先检查附近的机关，或切换追踪目标。','warn');return;}
    g.walking=true; g.refresh();
  };
  g.interact=()=>{
    if(!visible() || !active || !near(active) || active.reach!==1)return false;
    const p=active.point;
    w.player.path=[]; w.pendingTarget=null;
    w.triggerTarget(w.map.points.includes(p)?{kind:'point',ref:p}:{kind:'scene',obj:p});
    return true;
  };
  g.advance=()=>{
    if(!visible() || !active || near(active)){g.cancel();return;}
    if(!path?.length || Math.abs(path[0][0]-w.player.x)+Math.abs(path[0][1]-w.player.y)!==1) path=g.route(w,active);
    if(!path?.length){g.cancel(); SD.toast('路线被挡住了，请先调查附近的机关。','warn');return;}
    const [x,y]=path[0];
    if(!w.tryStep(x<w.player.x?'left':x>w.player.x?'right':y<w.player.y?'up':'down'))g.cancel();
  };

  function region(p){
    const x=p.x/(w.map.w-1),y=p.y/(w.map.h-1);
    const dir=(x<.36?'西':x>.64?'东':'')+(y<.36?'北':y>.64?'南':'');
    return dir?dir+'侧':'中央';
  }
  function renderCard(plan,side,complete,progressed){
    const box=$('guide-card'), t=active, quiet=mode()==='quiet', here=t&&near(t);
    const label=here?'互动  E':g.walking?'停止寻路  G':'前往目标  G';
    const st=SD.state.data;
    const stats='交付 '+SD.DELIVERIES.filter(c=>st.flags['deliv:'+c.id]).length+'/'+SD.DELIVERIES.length+'　隐秘 '+st.hiddenClues.length+'/5';
    const key=JSON.stringify([mode(),t?.id,t?.action,t?.hint,tracking,plan.steps.map(s=>s.complete),side.map(s=>s.id+s.action),label,stats]);
    if(key===cardKey)return;
    cardKey=key;
    const total=plan.steps.length;
    const counter=plan.steps.map(s=>'<span class="'+(s.complete?'past':s.target===plan.main?'now':'')+'">'+(s.complete?'✓ ':'')+s.label+'</span>').join('');
    const options=side.map(s=>'<option value="'+(s.key||s.id)+'" '+((s.key||s.id)===tracking?'selected':'')+'>'+ (s.kind==='give'?'交付 · '+s.name:s.label||s.action)+'</option>').join('');
    const intro=mode()==='new' || (w.map.index===1 && !SD.state.data.flags.met_m1_clerk);
    box.innerHTML='<div class="guide-title"><span>◆ '+plan.title+'</span><small>'+complete+' / '+total+'</small></div>'+
      '<div class="guide-steps">'+counter+'</div>'+
      (t?'<div class="guide-focus"><small>'+(tracking?'支线':'主线')+' · '+region(t.point)+' · '+t.name+'</small><b id="side-quest-main">'+t.action+'</b>'+
        '<div id="side-quest-sub">'+t.hint+'</div></div>'+
        (quiet?'':'<button class="guide-nav" id="guide-go">'+label+'</button>')+
        (intro&&!quiet?'<div class="guide-tip">'+(here?'按 E 互动，关闭对话后追踪会自动更新。':'按 G 带路，方向键可中断。抵达后按 E。')+'</div>':''):
        '<div class="guide-focus"><b>本层已通过</b>可在下方追踪支线，或从地图选择下一层。</div>')+
      (options?'<label class="guide-select">追踪<select id="guide-select"><option value="">'+(plan.main?'主线 · '+plan.main.name:'自由探索')+'</option>'+options+'</select></label>':'')+
      '<div class="guide-stats"><span>'+stats+'</span><button id="guide-ledger">账本 J</button></div>';
    $('guide-ledger').onclick=()=>SD.ui.openLedger();
    if(progressed)box.querySelector('.guide-steps').classList.add('advance');
    if($('guide-go'))$('guide-go').onclick=()=>g.go();
    if($('guide-select'))$('guide-select').onchange=e=>{track(e.target.value);e.target.blur();};
  }
  g.refresh=()=>{
    if(!w.running || !w.map || !SD.state.data || w.map.index!==SD.state.data.currentMap)return;
    const plan=g.mainPlan(),side=g.extras(plan.main);
    const prev=active, complete=plan.steps.filter(s=>s.complete).length;
    let selected=side.find(s=>(s.key||s.id)===tracking);
    if(prev?.kind==='give' && prev.id===selected?.id && selected.kind!=='give')selected=null;
    if(!selected)tracking='';
    active=selected||plan.main;
    // 未追踪时标记委托人，避免把未发现的物品位置全部揭开。
    targets=[plan.main,...side.map(s=>s.key && s!==selected && s.kind!=='give'
      ? {...g.task(s.key,s.label,s.hint,'side'),key:s.key} : s)].filter(Boolean);
    refreshLocks();
    const signature=complete+'|'+(active?.id||'')+'|'+(active?.action||'');
    const progressed=!!lastProgress && complete>Number(lastProgress.split('|')[0]);
    if(lastProgress!==signature){lastChange=performance.now();reminded=false;lastProgress=signature;}
    if(prev?.id!==active?.id || !visible())g.cancel();
    if(active && near(active)){
      if(g.walking && active.reach)SD.toast('已抵达「'+active.name+'」，按 E 互动。','good',2100);
      g.cancel();
    }
    arrived=!!active && near(active);
    path=active && (g.walking || mode()==='new') ? g.route(w,active) : [];
    $('hud-main-goal').textContent=active?(tracking?'支线 · ':'主线 · ')+active.action:'本层主线已完成';
    renderCard(plan,side,complete,progressed);
    w.minimap.style.cursor=visible()?'pointer':'default';
    w.minimap.title=visible()?'点击任务标记追踪并前往，按 G 停止':'沉浸模式';
    w.minimap.onclick=e=>{
      if(!visible()||SD.ui.isModalOpen())return;
      const r=w.minimap.getBoundingClientRect();
      const x=(e.clientX-r.left)*w.minimap.width/r.width,y=(e.clientY-r.top)*w.minimap.height/r.height;
      const pin=mapPins.slice().sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      if(pin && Math.hypot(pin.x-x,pin.y-y)<Math.max(9,pin.s*.65)){
        if(locks.has(pin.t.id)){SD.toast(locks.get(pin.t.id),'info');return;}
        track(pin.t.kind==='main'?'':pin.t.key||pin.t.id);
        if(active && !near(active))g.go();
      }
    };
    if(!g.walking && !arrived && active && mode()==='new' && !path)locks.set(active.id,'路线尚未打通');
  };
  g.marked=id=>visible() && (targets.some(t=>t.id===id)||locks.has(id));
  g.minimap=(ctx,ox,oy,s)=>{
    mapPins=[];
    if(!visible())return;
    ctx.save();
    for(const t of targets){
      const x=ox+(t.point.x+.5)*s,y=oy+(t.point.y+.5)*s;
      mapPins.push({x,y,s,t});
      ctx.strokeStyle='#22180f';ctx.lineWidth=2;
      ctx.fillStyle=locks.has(t.id)?color.lock:color[t.kind];
      ctx.beginPath();ctx.arc(x,y,Math.max(3,s*.32),0,Math.PI*2);ctx.stroke();ctx.fill();
      if(t===active){
        ctx.strokeStyle=color[t.kind];ctx.lineWidth=1.8;
        ctx.beginPath();ctx.arc(x,y,s*.62+Math.sin(performance.now()/220),0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.restore();
  };
  g.paintPath=(ctx,now,T)=>{
    if(!visible()||!path?.length||(!g.walking&&mode()!=='new'))return;
    ctx.save();
    path.forEach(([x,y],i)=>{
      const bright=(i-Math.floor(now/135))%5===0;
      const radius=bright?5:3;
      const cx=x*T+T/2,cy=y*T+T/2;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.PI/4);
      ctx.fillStyle=color[active.kind];ctx.strokeStyle='#352214';ctx.lineWidth=1;
      ctx.fillRect(-radius*.65,-radius*.65,radius*1.3,radius*1.3);
      ctx.strokeRect(-radius*.65,-radius*.65,radius*1.3,radius*1.3);
      if(bright){ctx.fillStyle='#fff7cf';ctx.fillRect(-1,-1,2,2);}
      ctx.restore();
    });
    ctx.restore();
  };
  function badge(ctx,x,y,kind,big) {
    ctx.save();ctx.translate(Math.round(x),Math.round(y));
    const r=big?10:7;
    ctx.beginPath(); ctx.arc(0,0,r+1,0,2*Math.PI);
    ctx.fillStyle=color[kind];ctx.fill();
    ctx.lineWidth=1.6;ctx.strokeStyle='#281b12';ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,r-1,.99*Math.PI,1.78*Math.PI);
    ctx.lineWidth=.95;ctx.strokeStyle='#fff5d7cb';ctx.stroke();
    ctx.fillStyle='#302012';
    if(kind==='lock'){
      ctx.fillRect(-4,-1,8,6);ctx.strokeStyle='#302012';ctx.lineWidth=2;ctx.strokeRect(-2,-5,4,5);
    }else if(symbols[kind]==='!'){
      ctx.beginPath();ctx.moveTo(-r*.18,-r*.64);ctx.lineTo(r*.18,-r*.64);
      ctx.lineTo(r*.11,r*.16);ctx.lineTo(-r*.11,r*.16);ctx.fill();
      ctx.beginPath();ctx.arc(0,r*.51,r*.16,0,Math.PI*2);ctx.fill();
    }else{
      ctx.textAlign='center';ctx.font=SD.art.canvasFont(14,'bold');ctx.fillText(symbols[kind],0,5);
    }
    ctx.restore();
  }
  g.paint=(ctx,now,T,bubbles)=>{
    if(!visible())return;
    const bob=Math.sin(now/270);
    ctx.save();
    for(const t of targets){
      const {x,y}=t.point, big=t===active;
      const a=x*T+24,b=y*T;
      if(big){
        ctx.strokeStyle=color[t.kind];ctx.lineWidth=2.5;ctx.shadowColor=color[t.kind];ctx.shadowBlur=7;
        ctx.beginPath();ctx.ellipse(a,b+41,20+2*bob,8+bob,0,0,2*Math.PI);ctx.stroke();
        ctx.shadowBlur=0;
        if(t.point.itemId || t.point.device || t.id==='exit'){
          for(const i of [-1,1]) for(const j of [-1,1]){
            ctx.beginPath();ctx.moveTo(a+13*i,b+23+21*j);ctx.lineTo(a+21*i,b+23+21*j);
            ctx.lineTo(a+21*i,b+23+13*j);ctx.stroke();
          }
          for(let i=0;i<3;i++){ctx.fillStyle=color[t.kind];ctx.fillRect(a+16*i-16,b+34-(now/32+i*13)%37,3,3);}
        }
      }
      const hover=w.hoverTile?.x===x&&w.hoverTile?.y===y;
      const locked=locks.has(t.id);
      const crowded=w.pointAt(x,y-1) || w.sceneAt(x,y-1) || w.map.stoneTiles?.some(p=>p.x===x&&p.y===y-1);
      const offscreen=a<w.camX+8 || a>w.camX+w.map.w*T-8 || b+24<w.camY || b+24>w.camY+w.map.h*T;
      if(offscreen && big){
        const ex=Math.min(w.camX+w.map.w*T-21,Math.max(w.camX+21,a)),ey=Math.min(w.camY+w.map.h*T-23,Math.max(w.camY+22,b+24));
        ctx.save();ctx.translate(ex,ey);ctx.rotate(Math.atan2(b+24-ey,a-ex));
        ctx.fillStyle=color[t.kind];ctx.strokeStyle='#3b2a14';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-8,-10);ctx.lineTo(-4,0);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
      }else if(!offscreen&&!bubbles.includes(t.id)&&!near(t)){
        badge(ctx,crowded?a+23:a,Math.max(w.camY+13,b+(crowded?6:-19)+bob*2),locked?'lock':t.kind,big);
      }
      if(hover&&!bubbles.includes(t.id)){
        const text=locked?locks.get(t.id):t.action;
        ctx.font=SD.art.canvasFont(13,'bold');
        const width=ctx.measureText(text).width+16;
        const left=Math.max(w.camX+3,Math.min(a-width/2,w.camX+w.map.w*T-3-width)),top=b-w.camY<52?b+47:b-51;
        ctx.fillStyle='#21190fee';ctx.fillRect(left,top,width,22);
        ctx.fillStyle=color[t.kind];ctx.fillText(text,left+8,top+16);
      }
    }
    ctx.restore();
    if(mode()==='new' && active && !reminded && !SD.ui.isModalOpen() && !g.walking && now-lastChange>45000){
      reminded=true;SD.toast(arrived?'已在目标旁，按 E 互动。':'找不到「'+active.name+'」？按 G 沿光点前往。','info',4500);
    }
  };

  // 只提示下一项操作。仍由原对话负责验证、交付确认和语义判定。
  g.dialogue=(d,round,isDone)=>{
    if(!visible() || d.busy)return;
    const id=d.pointId,st=SD.state,f=st.data.flags, has=item=>st.has(item);
    const area=document.querySelector('.dlg-goal-mini');
    if(!area)return;
    const tip=document.createElement('div');tip.className='guide-context';
    area.after(tip);
    const outfit=round?.requireOutfit || (id==='m4_crystals'?'hat_wreath':null);
    if(!isDone && outfit && !Object.values(st.data.equipped).includes(outfit)){
      const name=SD.OUTFITS[outfit].name;
      tip.textContent='需要穿戴「'+name+'」';
      if(st.data.outfitUnlocks[outfit]){
        const btn=document.createElement('button');btn.className='guide-equip';btn.textContent='立即穿戴';
        btn.onclick=()=>{
          if(!st.wearOutfit(outfit))return;
          w.heroCache.clear();SD.ui.refreshHUD();SD.ui.refreshDialogueDom();
        };
        tip.append(btn);
      }else locks.set(id,'尚未取得'+name);
      return;
    }
    let show=[...(round?.requireShowAny||[]),...(round?.requireShow||[])];
    if(['m4_mech','m5_east','m5_west'].includes(id))show=['ice_shard'];
    const gifts=g.giveable(id);
    const requiredGift=(id==='m2_elder'&&d.roundIdx===1&&!f['deliv:d_arrow']) ||
      (id==='m3_prisoner'&&d.roundIdx===2&&!f.comb_given&&!f['deliv:d_ring']) ||
      (id==='m4_pilgrim'&&!f.pilgrim_warm);
    if(!isDone && show.length && !show.some(k=>d.shown.has(k))){
      const item=show.find(has);
      if(!item){tip.textContent='缺少'+SD.ITEMS[show[0]].name;locks.set(id,tip.textContent);return;}
      highlight('show',[item],'出示「'+SD.ITEMS[item].name+'」后再回答');
    }else if(gifts.length && (requiredGift || isDone || targets.some(t=>t.kind==='give' && t.id===id) || (id==='m2_elder'&&has('old_letter')))){
      highlight('give',gifts,(requiredGift?'交付':'可交付')+'「'+SD.ITEMS[gifts[0]].name+'」');
    }else if(!isDone && SD.ui.checkDialogueGates(SD.TEXTS[id],round,id,d.roundIdx)){
      const missing={m2_elder:requiredGift?'先找回折箭或带来旧信':'先见见孩子或守灯人',m2_stone:'先找到火源',m3_prisoner:'先找回婚戒或梳子',
        m3_tablet:'先备好照明并读完三柱',m2_deer:'先扶正路标',m5_core:'先点亮东西两翼',m5_phantom:'先取得圣所徽记',m4_pilgrim:'先带来火源'};
      tip.textContent=missing[id]||'还缺少条件，请查看任务提示';
      locks.set(id,tip.textContent);
    }else{
      locks.delete(id);
      if(!isDone && (mode()==='new'|| (id==='m1_clerk'&&!f.done_m1_clerk)))tip.textContent='输入你想说的话，按 Enter 提交。';
      else tip.remove();
    }
    function highlight(which,items,text){
      locks.delete(id);
      tip.textContent=text+(mode()==='new'?(which==='give'?'，选中后确认交付。':'，出示不会消耗物品。'):'');
      $('btn-dlg-'+which)?.classList.add('guide-pulse');
      if(d.drawer===which)for(const el of document.querySelectorAll('[data-ditem]')){
        if(items.includes(el.dataset.ditem))el.classList.add('guide-match');
      }
    }
  };
})(window.SD);
