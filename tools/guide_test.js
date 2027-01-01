// node tools/guide_test.js [截图目录]。使用独立的临时浏览器，不访问玩家的存档。
const {spawn}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'),os=require('node:os');
const {CDPClient}=require('./cdp');
const {createServer}=require('../server');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function test(){
  const server=createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'sanctum-guide-'));
  const browser=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
    '--headless=new','--no-first-run','--disable-gpu','--disable-background-networking','--mute-audio',
    '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
  ],{windowsHide:true,stdio:'ignore'});
  let c;
  try{
    const file=path.join(profile,'DevToolsActivePort');
    for(let i=0;!fs.existsSync(file)&&i<60;i++)await sleep(150);
    const port=Number(fs.readFileSync(file,'utf8').split('\n')[0]);
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json')).json();
    c=new CDPClient(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
    await c.init(); await c.setViewport(1366,768);
    await c.reload('http://127.0.0.1:'+server.address().port+'/');
    const run=fn=>c.eval('('+fn.toString()+')()');
    const dir=process.argv[2]?.startsWith('--')?null:process.argv[2];
    if(dir)fs.mkdirSync(dir,{recursive:true});
    const shot=async name=>{if(dir)await c.shot(path.join(dir,name+'.png'));};
    const clearBanners=()=>run(()=>{document.querySelector('#banner-container').replaceChildren();});
    await require('./prologue_test')({c,run,shot});
    if(process.argv.includes('--films-only')){
      await run(()=>{
        SD.state.newGame('莱拉');
        for(let i=1;i<=5;i++){
          SD.state.enterMap(i);
          if(i<5)SD.state.completeMap(i);
        }
        SD.ui.startEnding('true');
      });
      await require('./prologue_test').endings({c,run,shot});
      if(c.errors.length)throw Error(c.errors.slice(0,3).join('\n'));
      return;
    }
    if(dir){
      const art=await run(require('./art_test'));
      fs.writeFileSync(path.join(dir,'ink-cast.png'),Buffer.from(art.image,'base64'));
      console.log('Art coverage:',art.points,'points,',art.actors,'characters');
      await run(()=>{SD.ui.openNameScreen();});
      await shot('moon-name');
    }
    console.log(await run(()=>{
      SD.state.newGame('莱拉');SD.ui.forceLocal=true;SD.ui.startMapNow(1);
      return document.querySelector('#hud-main-goal').innerText;
    }));
    await sleep(2850);await clearBanners();await shot('guide1');
    if(dir){
      await c.setViewport(1120,640);
      await run(()=>{SD.ui.openWardrobe('play');});
      await shot('moon-wardrobe');
      await run(()=>{SD.ui.closeAllModals();SD.ui.openBag();});
      await shot('moon-bag');
      await run(()=>{SD.ui.closeAllModals();SD.ui.openCodex('play');});
      await sleep(250);await shot('ink-codex');
      await run(()=>{SD.ui.closeAllModals();});
      await shot('moon-compact');
      await c.setViewport(1366,768);
    }
    console.log(await run(async()=>{
      const {ui,world:w,state:st,autoplay:auto}=SD;
      const check=(b,s)=>{if(!b)throw Error(s);};
      const el=id=>document.getElementById(id);
      const key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}));
      const tick=()=>w.update(50,performance.now());
      const flags=st.data.flags;
      const investigate=async(id,text,flag)=>{
        const round=ui.dialog.roundIdx, fails=st.data.mainStats.totalFails;
        ui.skipTyping();ui.dialog.lastSubmitAt=0;el('dlg-input').value=text;
        await ui.submitDialogueText();
        check(flags[flag] && ui.dialog.roundIdx===round && st.data.mainStats.totalFails===fails,'forest '+id);
        check(!el('dlg-input').value,'answered clue still in input '+id);
      };
      // Test-only walking plan. The shipped page has no knowledge of these routes.
      const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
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
      const walk=t=>{
        for(let n=0;n<120;n++){
          if(distance(w.player,t.point)<=t.reach)return;
          const path=route(w,t);
          check(path?.length,'no route to '+t.id+' from '+w.player.x+','+w.player.y);
          const [x,y]=path[0];
          check(w.tryStep(x<w.player.x?'left':x>w.player.x?'right':y<w.player.y?'up':'down'),'step '+t.id);
          for(let i=0;i<100&&w.player.moving;i++)tick();
          if(SD.prologue.active)return;
        }
        throw Error('movement limit '+t.id);
      };
      auto.pace=1;
      check(!SD.guide && !document.querySelector('.side-panel,#guide-card,#minimap'),'old hud');
      check(document.querySelector('#screen-play .hud-actions #btn-hud-auto') && !el('btn-ms-auto'),'autoplay entry');
      key('KeyG');tick();check(!w.player.moving && !w.player.path.length,'G must not navigate');
      key('KeyJ');check(ui.currentModalId()==='journal','J');
      check(!document.querySelector('.journal-book').innerText.includes('凯尔') && document.querySelectorAll('.journal-tabs button:not([data-map="films"])').length===1,'spoiler');
      document.querySelector('.journal-tabs [data-map="films"]').click();
      check(!document.querySelector('[data-film-idx="1"]').disabled && document.querySelector('[data-film-idx="2"]').disabled,'film unlocks');
      key('KeyJ');check(!ui.isModalOpen(),'close journal with J');
      ui.openSettings();check(!el('set-guide'),'guide settings');ui.closeModal();
      const stages=[
        ['m1_clerk','m1_register','m1_warden','m1_warden','exit'],
        ['m2_lampkeeper','m2_elder','m2_kid','broken_arrow','m2_elder','m2_stone','exit'],
        ['m3_skeleton','m3_scribe','m3_insc','pillar2','m3_ambig','pillar3','m3_tablet','m3_prisoner','m3_prisoner','wedding_ring','m3_prisoner','m3_guard','exit'],
        ['m4_gatekeeper','m4_gatekeeper','m4_insc','m4_insc','m4_mech','exit'],
        ['m5_east','m5_west','m5_core','m5_core','m5_phantom','m5_phantom','m5_phantom']
      ];
      let answers=0,interactions=[];
      for(let m=1;m<=5;m++){
        if(m>1){
          el('mc-next').click();
          check(SD.prologue.active && !el('screen-intro').hidden,'chapter entry '+m);
          check(!el('film-time'),'no entry timeline');
          el('btn-intro-go').click();
          for(let j=0;SD.prologue.active && j<120;j++)await new Promise(resolve=>setTimeout(resolve,50));
          check(w.map.index===m&&ui.screen==='play'&&w.running,'next chapter '+m);
        }
        for(const id of stages[m-1]){
          const point=id==='exit'?w.map.goal:[...w.map.points,...(w.map.sceneObjects||[]),...(w.map.pickups||[])].find(x=>x.id===id||x.itemId===id);
          const t={id,point,reach:point.itemId||id==='exit'?0:1};
          if(point.itemId&&st.has(id))continue;
          if(id==='m3_guard'){st.wearOutfit('hat_iron');check(st.equipped('hat')==='hat_iron','wear');}
          interactions.push(id);
          if(!ui.isModalOpen()){
            if(!distance(w.player,t.point)&&id==='exit')w.handleGoal();
            else walk(t);
            if(id==='exit'){
              check(st.data.clearedMaps[m],'exit '+m);
              check(!SD.prologue.active && ui.currentModalId()==='mapclear','mapclear '+m);
              break;
            }
            check(distance(w.player,t.point)<=t.reach,'did not reach '+id+' at '+w.player.x+','+w.player.y);
            if(t.point.itemId){check(st.has(id),'pickup '+id);continue;}
            if (id==='m1_clerk')key('KeyE');
            else w.handleTileClick(point.x,point.y);
          }
          if(t.point.device || t.point.pillarIndex){
            check(ui.isModalOpen()&&!document.querySelector('[data-pil]'),'device '+id);
            if(id==='m3_insc')check(!flags.m3_pillars_read,'remote reading');
            ui.closeModal();continue;
          }
          check(!document.querySelector('.dlg-goal-mini,.tol-pill,.guide-context,.hint-ready-dot'),'dialogue spoiler');
          check(ui.dialog?.pointId===id,'dialog '+id);
          const act=(method,item)=>{
            el('btn-dlg-'+method).click();
            const card=document.querySelector('[data-ditem="'+item+'"]');
            check(card,'drawer '+item);
            check(!document.querySelector('.recommended,.guide-match'),'drawer hint');
            card.click();
            if(method==='give')el('btn-give-yes').click();
          };
          if(id==='m2_lampkeeper')await investigate(id,'见过凯尔吗？','m2_witnessLamp');
          if(id==='m2_elder' && !flags.m2_denial)await investigate(id,'凯尔是你的徒弟吗？','m2_denial');
          if(id==='m2_kid')await investigate(id,'凯尔过河了吗？','m2_witnessKid');
          if(id==='m2_elder' && flags.m2_elder_r1){
            if(!flags['deliv:d_arrow']){
              act('show','broken_arrow');
              check(!flags['deliv:d_arrow'] && st.has('broken_arrow'),'show must keep arrow');
              check(el('dlg-shown-area').textContent.includes('确认'),'no delivery prompt');
              act('give','broken_arrow');
              check(flags['deliv:d_arrow'] && !st.has('broken_arrow'),'arrow not handed over');
              check(el('dlg-root').querySelector('[role="status"]').textContent.includes('已收下断箭'),'missing arrow receipt');
            }
            check(!st.has('forest_key') && ui.dialog.deferred,'arrow alone unlocked elder');
            await investigate(id,'你说凯尔没过河，可北岸有他的断箭，孩子还听见呼救，你瞒了什么？','m2_caseSolved');
            check(!ui.dialog.deferred,'forest question still deferred');
          }
          if(id==='m3_prisoner' && flags.rounds_m3_prisoner===2)act('give','wedding_ring');
          const round=ui.dialog.roundIdx;
          const item={m1_warden:!round&&'visit_tag',m3_skeleton:'visit_tag',m3_guard:'dungeon_rune',m4_mech:'ice_shard',
            m5_east:'ice_shard',m5_west:'ice_shard',m5_phantom:round===2&&'sanctuary_seal'}[id];
          if(id==='m1_warden' && !round)check(!ui.dialog.history.some(h=>h.text.includes('他拿过木牌，粗指头在号数上蹭了蹭')),'tag before show');
          if(item)act('show',item);
          if(id==='m1_warden' && !round)check(ui.dialog.history.some(h=>h.text.includes('他拿过木牌，粗指头在号数上蹭了蹭')),'no reaction to tag');
          check(await auto.doOneRound([]),'reply '+id+' #'+round); answers++;
          if(id==='m1_clerk')check(!st.data.journal.includes('1.read'),'premature note');
          if(id==='m2_elder'&&!round)check(st.data.journal.includes('2.arrow')&&!st.data.journal.includes('2.cave'),'elder handoff');
          if(id==='m2_elder'&&round)check(st.data.journal.includes('2.cave'),'cave handoff');
          if(id==='m5_phantom'&&round===2)break;
          ui.closeAllModals();ui.refreshHUD();
        }
        if(m<5)check(st.data.clearedMaps[m],'unfinished '+m);
      }
      return {answers,interactions};
    }));
    for(let n=0;n<100 && !await run(()=>SD.state.data.clearedMaps[5]);n++)await sleep(50);
    if(!await run(()=>SD.state.data.clearedMaps[5]))throw Error('missing ending');
    await require('./prologue_test').endings({c,run,shot});
    await run(()=>{
      SD.state.newGame('莱拉');SD.ui.startMapNow(1);
      SD.state.passRound('m1_clerk',0,'我来自低语谷');
      SD.state.data.flags.obj_reg_read=true;SD.ui.refreshHUD();
      SD.ui.interactPoint(SD.world.map.points.find(p=>p.id==='m1_warden'));
      document.getElementById('btn-dlg-show').click();
      SD.ui.skipTyping();
    });
    await sleep(300);await clearBanners();
    await run(()=>{document.getElementById('stage-banner').classList.add('hidden')});
    await shot('guide-dialog');
    await run(()=>{
      const {ui,state:s}=SD;
      ui.closeAllModals();
      delete s.data.journal; s.save(); s.load(); // Existing save from before the journal.
      ui.startMapNow(2);ui.openLedger();
      if(!s.data.journal.includes('1.read')||s.data.journal.includes('2.arrow'))throw Error('migration');
      ui.closeAllModals();
    });
    await sleep(2300);await clearBanners();await shot('guide2');
    console.log(await run(async()=>{
      const {ui,state:s,world:w,autoplay:auto}=SD;
      const f=s.data.flags;
      const el=id=>document.getElementById(id);
      const speak=async text=>{
        ui.skipTyping();ui.dialog.lastSubmitAt=0;el('dlg-input').value=text;
        await ui.submitDialogueText();ui.skipTyping();
      };
      ui.openDialogue('m2_lampkeeper');
      await speak('我要怎么才能穿过这片森林？');
      if(!ui.dialog.history.at(-1).text.includes('老猎户') || f.cf_m2_lampkeeper_0 || f.done_m2_lampkeeper)throw Error('question consumed a turn');
      ui.closeAllModals();ui.openDialogue('m2_elder');
      await speak('你是不是在等什么人？');
      if(!s.data.journal.includes('2.arrow')||f.m2_elder_r1||f.cf_m2_elder_0)throw Error('ask elder');
      f.cf_m2_elder_0=2;ui.refreshDialogueDom();
      if(document.querySelector('.hint-panel'))throw Error('auto hint');
      el('btn-dlg-hint').click();
      if(!document.querySelector('.hint-panel'))throw Error('hint not shown');
      ui.closeAllModals();ui.openDialogue('m2_elder');
      if(document.querySelector('.hint-panel'))throw Error('sticky hint');
      s.addItem('old_letter',1);ui.performDeliver('old_letter');
      if(!f['deliv:x_m2_elder_old_letter']||s.has('forest_key')||f.done_m2_elder)throw Error('letter skipped investigation');
      await speak(auto.refText('m2_elder',0));
      if(!f.m2_elder_r1 || !ui.dialog.deferred)throw Error('second question without testimony');
      const guess='你说他回了家，可旧信里写他要去北岸，孩子听见了呼救，怎么解释？';
      const fails=s.data.mainStats.totalFails;
      await speak(guess);
      if(f.m2_caseSolved || el('dlg-input').value || el('dlg-char-count').textContent!=='0/60')throw Error('guess without testimony');
      ui.openDialogue('m2_kid');await speak('凯尔过河了吗？');
      ui.openDialogue('m2_lampkeeper');await speak('见过凯尔吗？');
      ui.openDialogue('m2_elder');
      const wrong='孩子亲眼看见他过了河，旧信也能证明，你为什么瞒着？';
      await speak(wrong);
      if(f.m2_caseSolved || el('dlg-input').value || s.data.mainStats.totalFails!==fails)throw Error('wrong deduction');
      await speak(guess);
      if(!f.m2_caseSolved || ui.dialog.deferred || s.has('forest_key'))throw Error('letter handoff');
      await speak(auto.refText('m2_elder',1));
      if(!s.has('forest_key') || f['deliv:d_arrow'] || !s.data.journal.includes('2.cave'))throw Error('letter alternative');
      ui.closeAllModals();s.addItem('wood_log',3);w.fixBridge();
      if(!f.bridge_fixed)throw Error('bridge');
      s.save();s.load();ui.openLedger();
      if(!['2.lamp','2.cry','2.denial','2.truth','2.letter'].every(id=>s.data.journal.includes(id)))throw Error('testimony lost on reload');
      if(!document.querySelector('.journal-page').innerText.includes('徒弟'))throw Error('persist');
      return 'Old saves, natural questions, manual hints, letter and bridge passed';
    }));
    await clearBanners();await shot('journal');
    await run(()=>{SD.ui.closeAllModals();});
    if(dir){
      await run(()=>{SD.ui.showMapSelect();});
      await sleep(350);await clearBanners();await shot('moon-chapters');
      for(const level of [3,4,5]){
        await c.eval('SD.ui.startMapNow('+level+');void 0');
        await sleep(400);
        await run(()=>{
          document.querySelector('#stage-banner')?.classList.add('hidden');
          document.querySelector('#banner-container')?.replaceChildren();
        });
        await shot('moon-'+level);
      }
      await c.setViewport(1120,640);
      await run(()=>{SD.ui.showScreen('title');});
      await clearBanners();await shot('moon-resume');
    }
    if(c.errors.length)throw Error(c.errors.slice(0,3).join('\n'));
  }finally{
    if(c){console.log('Browser errors:',c.errors.length,c.errors[0]||'');c.close();}
    browser.kill();server.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
