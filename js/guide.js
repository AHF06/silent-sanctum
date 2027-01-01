/* 任务只读取游戏状态。路线与对话提示共用目标，不写入任何通关标记。 */
(function (SD) {
  'use strict';
  const names = ['', '通过北门', '穿过雾语林地', '开启第三环闸口', '跨过冰桥', '回应祭坛幻影'];
  const has = id => SD.state.has(id);
  const done = id => !!SD.state.data.flags['done_' + id];
  const title = p => SD.TEXTS[p.id]?.name || p.label || SD.ITEMS[p.itemId]?.name;
  const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const giveable = id => Object.keys(SD.state.currentBagMerged()).filter(k => has(k) && SD.state.canDeliverItemTo(k,id));
  const get = id => SD.world.map.points.find(p=>p.id===id) || SD.world.map.sceneObjects.find(p=>p.id===id)
    || SD.world.map.pickups.find(p=>p.itemId===id);
  function task(id, action, hint, kind='main') {
    const m = SD.world.map;
    const point = id==='exit' ? {...m.goal,label:['','北侧木门','东北洞窟','核心前厅','核心入口','祭坛'][m.index]} : get(id);
    if (!point) return null;
    return {id, point, name:title(point), action, hint, kind, reach:point.itemId || id==='exit' ? 0 : 1};
  }

  // 每层用固定里程碑计数，支路或已完成的前置不重复要求。
  function mainPlan() {
    const w = SD.world, f = SD.state.data.flags, m = w.map.index;
    const steps = [];
    const add = (label,complete,target) => steps.push({label,complete:!!complete,target});
    const exit = (action,hint) => add('抵达出口',SD.state.data.clearedMaps[m],task('exit',action,hint));
    if (m===1) {
      add('登记',has('visit_tag'),task('m1_clerk','向书记员登记','到左侧柜台说明身份与来意，领取来访木牌。'));
      add('查阅',f.obj_reg_read || f.m1_door1_open,task('m1_register','翻看登记簿','柜台上方有本旧簿。留意末行的姓名和去向。'));
      add('通行',f.m1_door1_open,task('m1_warden',f.m1_warden_r1?'回答守卫的追问':'向守卫出示木牌',
        f.m1_warden_r1?'回想登记簿末行，告诉守卫你读到了什么。':'交谈时点「出示」，选来访木牌，再说明来意。'));
      exit('穿过北侧木门','门已打开，走到木门北边的出口。');
    }
    if (m===2) {
      const key=has('forest_key'), open=f.bridge_fixed || f.m2_stone_lit || f.signpost_done;
      const old=has('old_letter');
      const elder = old ? task('m2_elder','把旧信交给老者','可用登记簿里的旧信换钥匙，或继续寻找折箭。')
        : !f.met_m2_kid && !f.met_m2_lampkeeper ? task('m2_lampkeeper','拜访守灯人','先与守灯人或拾柴的孩子说说话。')
        : !has('broken_arrow') && !f['deliv:d_arrow'] ? task('broken_arrow','找回折断的箭','从浅滩过溪，在西北岸的石缝中寻找。')
        : task('m2_elder','向老者借林间钥匙',f['deliv:d_arrow']?'继续交谈，说明来意和随身行装。':'点「交付」归还折箭，再向老者说明来意。');
      add('取钥匙',key,elder);
      const route = SD.state.has('wood_log',3) ? task('bridge_fix','修复断桥','在木桩旁按 E，架起三根木料。也可走北侧岔路。')
        : w.hasLight() ? task('m2_stone','唤醒发光石碑','带着光源与石碑交谈。也可修桥或扶正路标。')
        : task('m2_signpost','扶正北侧的路标','从浅滩过溪。也可收集三根木料修桥，或携火唤醒石碑。');
      add('辟路',open || SD.state.data.clearedMaps[2],route);
      exit('进入东北洞窟','带上林间钥匙，从东北角离开。');
    }
    if (m===3) {
      add('侧牢',has('jailer_key') || done('m3_prisoner'),task('m3_skeleton','向骸骨索取钥匙','出示来访木牌或长老的介绍信，再说明身份。'));
      add('石门',f.m3_door1_open || f.m3_gate_open,task('m3_ambig','解开歧义石门','读门上的两种解释，说清自己要去的地方。'));
      const read = f.m3_pillar_reads || [], i = read.length%3;
      add('铭文',f.m3_tablet_done || f.m3_gate_open, f.m3_pillars_read ?
        task('m3_tablet','还原铭文的本意','带上照明，到东侧石碑前说出铭文原意。') :
        task(['m3_insc','pillar2','pillar3'][i],'查阅铭文三柱 · '+(i+1)+'/3','按柱号依次默记。可以在柱旁的面板中继续。'));
      const given = f['deliv:d_ring'] || f.comb_given;
      const need = f.rounds_m3_prisoner===2 && !given;
      add('符文',done('m3_prisoner') || f.m3_gate_open,need && !has('comb') && !has('wedding_ring') ?
        task('wedding_ring','寻找囚徒的婚戒','找一件囚徒的旧物。林地的断齿梳子也可以。') :
        task('m3_prisoner',need?'归还囚徒的旧物':'听囚徒说话',need?'点「交付」送还婚戒或断齿梳子。':'听完囚徒的问话，取得铁头箍和地牢符文。'));
      add('闸口',f.m3_gate_open,task('m3_guard','说服骷髅守卫','戴上锈蚀铁头箍，出示地牢符文，再说明来意。'));
      exit('穿过第三环闸口','走进中央的核心前厅。');
    }
    if (m===4) {
      const frozen=f.m4_ice_bridge_frozen;
      add('问询',f.m4_gate_open || frozen,task('m4_gatekeeper','回应水晶守门人','带上古老石板，认真回答守门人的两次问询。'));
      add('冰晶',has('ice_shard') || frozen,task('m4_insc','取得冰晶碎片','在铭文台前回答两问。也可以给朝圣者送火，或用冰爪敲冰壳。'));
      add('断桥',frozen,task('m4_mech','让断桥重新连接','出示冰晶碎片，再告诉机关你准备怎么过河。'));
      exit('走过冰桥','冰面已凝结，向北走到核心入口。');
    }
    if (m===5) {
      add('东翼',f.m5_east_lit,task('m5_east','点亮东翼石碑','出示冰晶碎片，回应石碑。东西两翼可以任选先后。'));
      add('西翼',f.m5_west_lit,task('m5_west','拜访西侧守殿灵','出示冰晶碎片，回答守殿灵。碎片可以重复出示。'));
      add('核心',has('sanctuary_seal'),task('m5_core','走近中央核心机关','完成两轮问询，领取圣所徽记。台阶和铜镜也能铺路。'));
      add('祭坛',done('m5_phantom'),task('m5_phantom','回应祭坛幻影 · '+Math.min(3,(f.rounds_m5_phantom||0)+1)+'/3',
        f.rounds_m5_phantom===2?'最后一问前先出示圣所徽记。':'把心里的话说给它听。可用祷词残句查看提示。'));
    }
    if(SD.state.data.clearedMaps[m]) steps.forEach(s=>s.complete=true);
    return {title:names[m],steps,main:steps.find(s=>!s.complete)?.target || null};
  }

  const optional = [
    [],['m1_traveler','m1_groom','m1_echo','m1_stones'],
    ['m2_lampkeeper','m2_kid','m2_echo','m2_deer','m2_signpost','m2_stone'],
    ['m3_scribe','m3_well','m3_cache'],['m4_iceranger','m4_pilgrim','m4_reflection','m4_vane','m4_pillar_echo'],
    ['m5_scribe','m5_whisper','m5_armored','m5_stele','m5_stairs']
  ];
  function extras(main) {
    const m=SD.world.map, f=SD.state.data.flags, list=[];
    const devices={m1_stones:f.m1_stones_done,m2_signpost:f.signpost_done,m3_cache:f.m3_cache_open,
      m4_vane:f.m4_vane_done,m4_pillar_echo:f.m4_pillar_cracked,m5_stele:f.stele_aligned,m5_stairs:f.m5_stairs_done};
    for(const p of m.points){
      const id=p.id;
      if(id===main?.id || (p.hidden && !f['met_'+id])) continue;
      if(id==='m3_scribe' && !has('jailer_key')) continue;
      const items=giveable(id);
      if(items.length && !(['m2_elder','m3_prisoner'].includes(id) && done(id))){
        list.push(task(id,'交付'+SD.ITEMS[items[0]].name,'与'+title(p)+'交谈，点「交付」并确认。','give'));
      }else if(!done(id) && !devices[id] && (optional[m.index].includes(id)||p.hidden)){
        if((id==='m2_deer'&&!f.signpost_done)||(id==='m2_stone'&&!SD.world.hasLight())||
           (id==='m3_cache'&&!has('jailer_key'))||(id==='m5_stairs'&&!(f.m5_east_lit&&f.m5_west_lit))) continue;
        list.push(task(id,title(p),p.device?'靠近后按 E 调查机关。':'走近交谈，听听对方的故事。',p.hidden?'secret':'side'));
      }
    }
    // 委托的追踪键保持不变，点灯、拾取、交还可在同一条支线内连续进行。
    if(m.index===1){
      const errand=(key,label,target)=>{
        const i=list.findIndex(t=>t.id===key);
        if(i>=0)list.splice(i,1);
        list.push({...target,key,label});
      };
      if(!f['deliv:d_oillamp']){
        errand('m1_groom','请马夫添油',has('oil_lamp')
          ? task('m1_groom','交给马夫添油','点「交付」送出旧油灯，换一盏能用的灯。','give')
          : task('oil_lamp','找到旧油灯','走到右下角的旧油灯上拾取，再带给马夫。','side'));
      }
      if(!f['deliv:d_thimble']){
        const candle=!f.candle_w_lit?'candle_w':!f.candle_e_lit?'candle_e':null;
        errand('m1_traveler','旅人与顶针',has('thimble')
          ? task('m1_traveler','归还顶针','点「交付」把顶针交给覆面的旅人。','give')
          : candle?task(candle,'照亮前庭 · '+[f.candle_w_lit,f.candle_e_lit].filter(Boolean).length+'/2','按 E 调查烛台，点亮东西两盏灯。','side')
          : task('thimble','拾取母亲的顶针','到长凳旁拾取反光的小物件。','side'));
      }
      if(f.m1_side_open && !f['got:elder_letter2'])list.push(task('elder_letter2','调查西侧书架','侧门开了，去取书架上的另一封信。','side'));
    }
    return list.sort((a,b)=>Number(b.kind==='give')-Number(a.kind==='give'));
  }

  // 边表示一次按键；冰面边包含整段滑行，不能在半路转弯。
  function route(w,t) {
    const {x,y}=w.player, f=SD.state.data.flags;
    const q=[{x,y}], seen=new Set([y*w.map.w+x]);
    for(let i=0;i<q.length;i++){
      const at=q[i];
      if(distance(at,t.point)<=t.reach){
        const path=[];
        for(let n=at;n.parent;n=n.parent) path.unshift(...n.cells);
        return path;
      }
      for(const [dir,dx,dy] of [['up',0,-1],['right',1,0],['down',0,1],['left',-1,0]]){
        const nx=at.x+dx,ny=at.y+dy,ch=w.charAt(nx,ny);
        if(!w.canStep(at.x,at.y,nx,ny,dir).ok || ch==='X' || (ch==='k'&&!f.m2_stone_lit)) continue;
        if(ch==='S' && w.map.slipStones.some(s=>s.x===nx&&s.y===ny&&s.slippery)) continue;
        if(t.id!=='exit' && distance({x:nx,y:ny},w.map.goal)===0) continue;
        const cells=[[nx,ny]];
        if(ch==='i') cells.push(...w.iceTrail(nx,ny,dir));
        if(cells.some(([a,b])=>w.charAt(a,b)==='X'))continue;
        const [a,b]=cells.at(-1),key=b*w.map.w+a;
        if(seen.has(key))continue;
        seen.add(key);
        q.push({x:a,y:b,parent:at,cells});
      }
    }
    return null;
  }
  SD.guide={mainPlan,extras,route,giveable,distance,title,task};
})(window.SD);
