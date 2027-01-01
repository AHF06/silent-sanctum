// guide_test.js 的独立浏览器。验证分镜、切镜和各结局，不使用玩家存档。
const assert = require('node:assert/strict');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 在独立画布上检查底图的取景。烟雾、飘叶等后续绘制可以动，不比较整幅像素。
async function sampleFraming(id) {
  const film = SD.comics.find(f => f.id === id);
  const frames = await Promise.all(film.shots.map(async (_, i) => {
    const [source, shot] = film.frames?.[i] || [id, i];
    return { source, shot, image: await SD.comicArt.load(source) };
  }));
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 432;
  const ctx = cv.getContext('2d');
  const drawImage = ctx.drawImage.bind(ctx);
  let frame;
  ctx.drawImage = (source, ...coords) => {
    if (!frame) {
      const {a,b,c,d,e,f} = ctx.getTransform();
      frame = [source.src, ...coords, a,b,c,d,e,f];
    }
    drawImage(source, ...coords);
  };
  return frames.map(({ source, shot, image }) => [0,4,7.99].map(t => {
    frame = null;
    SD.comicArt.draw(cv, image, source, shot, t, 8);
    return frame;
  }));
}

function controls({c,shot}) {
  const click = id => c.eval('document.getElementById('+JSON.stringify(id)+').click()');
  const wait = async (test, timeout=6000) => {
    const start = Date.now();
    while (!await c.eval(test)) {
      if (Date.now()-start>timeout) throw Error('Timeout: '+test+' '+JSON.stringify(c.errors));
      await sleep(45);
    }
  };
  const playing = name => wait('document.getElementById("screen-intro").dataset.state==="playing" && document.getElementById("screen-intro").dataset.film==="'+name+'"');
  const stopped = () => wait('!SD.prologue.active');
  const inspect = async (name,skip=true,cut='full') => {
    await playing(name);
    await click('film-pause');
    const film = await c.eval('SD.comics.find(f=>f.id==="'+name+'")');
    const lines = cut==='brief' ? film.brief : film.shots.map(s=>s[0]);
    assert.equal(lines.length,6);
    const samples = await c.eval('('+sampleFraming.toString()+')('+JSON.stringify(name)+')');
    for (let i=0;i<6;i++) {
      const [start,middle,end] = samples[i];
      assert.ok(start,'Missing artwork '+name+' '+(i+1));
      assert.deepEqual(middle,start,'Camera moved mid-shot '+name+' '+(i+1));
      assert.deepEqual(end,start,'Camera moved by the end of '+name+' '+(i+1));
      if (i) await click('film-next');
      assert.equal(await c.eval('document.getElementById("film-text").textContent'),lines[i]);
      assert.equal(await c.eval('document.getElementById("screen-intro").dataset.shot'),String(i+1));
      assert.ok(await c.eval(`(()=>{
        const cv=document.getElementById('film-art');
        const data=cv.getContext('2d').getImageData(0,cv.height>>1,cv.width,1).data;
        return new Set(data.filter((_,i)=>i%4===0)).size>14;
      })()`),'Missing panel '+name+' '+i);
      if (i===0 || i===5 || (name==='intro' && i===3)) await shot('comic-'+name+'-'+(i+1));
    }
    await click('film-prev');
    assert.equal(await c.eval('document.getElementById("film-text").textContent'),lines[4]);
    await click('film-next');
    await click(skip?'btn-intro-go':'film-next');
  };
  return {click,wait,playing,stopped,inspect};
}

module.exports = async function(context) {
  const {c,run,shot} = context;
  const {click,wait,playing,stopped,inspect} = controls(context);
  const url = await c.eval('location.href');
  const readSave = () => c.eval('localStorage.getItem(SD.SAVE_KEY)');
  const atTitle = async () => {
    assert.equal(await c.eval('SD.ui.screen==="title" && !SD.prologue.active && !SD.world.running'),true);
  };
  const atSelection = async name => {
    await stopped();
    assert.equal(await c.eval('SD.ui.screen==="mapselect" && !SD.world.running'),true);
    assert.equal(await c.eval('document.getElementById("ms-player-name").value'),name);
    assert.equal(await c.eval('SD.state.data.playerName'),name);
    assert.equal(JSON.parse(await readSave()).playerName,name);
  };

  // 新玩家打开即首页。点开始、播完序章后留在选关页，直到玩家亲自选第一层。
  await atTitle();
  assert.equal(await c.eval('SD.state.hasSave()'),false);
  await shot('moon-title');
  await click('btn-start');
  await playing('intro');
  assert.equal(await c.eval('document.getElementById("film-title").textContent'),'当世界失去声音');
  assert.equal(await c.eval('document.getElementById("screen-intro").dataset.shot'),'1');
  assert.equal(await c.eval('!!document.querySelector("#film-time")'),false);
  await shot('comic-first');
  await c.setViewport(390,844);
  await sleep(200);
  await shot('comic-portrait');
  await c.setViewport(1366,768);
  await inspect('intro',false,'brief');
  await atSelection('莱拉');
  assert.equal(await c.eval('localStorage.getItem("silent_sanctum_comic_intro_seen_v2")'),null);
  await shot('comic-selection');
  await run(()=>{
    const input = document.getElementById('ms-player-name');
    input.focus();
    input.value = '林见雪';
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await atSelection('林见雪');
  await run(()=>{document.querySelector('.map-card').click();});
  await inspect('gate',true,'brief');
  await wait('SD.prologue.revealing && SD.world.running');
  await sleep(670);
  await shot('comic-cloud');
  await stopped();
  await shot('comic-arrived');
  assert.equal(await c.eval('SD.ui.screen==="play" && SD.world.map.index===1'),true);
  assert.equal(JSON.parse(await readSave()).mapIntrosSeen[1],true);

  // 从右上角地图选回当前层，恢复原场景和角色位置。
  const position = await run(()=>{
    const {world,ui}=SD, {x,y}=world.map.spawn;
    const tile=[{x:x-1,y},{x:x+1,y},{x,y:y-1}].find(p=>world.canStand(p.x,p.y));
    Object.assign(world.player,{...tile,px:tile.x,py:tile.y,dir:'left'});
    ui.openDialogue('m1_clerk');
    return [tile.x,tile.y,world.player.dir];
  });
  await click('btn-hud-map');
  assert.equal(await c.eval('!SD.ui.isModalOpen() && !SD.world.running'),true);
  assert.equal(await c.eval('document.querySelector(".map-card button").textContent'), '继续闯关');
  await click('btn-ms-tab-role');
  assert.equal(await c.eval('SD.ui.screen==="home" && SD.ui.canResumePlay'), true);
  await click('btn-home-tab-map');
  await run(()=>document.querySelector('.map-card').click());
  assert.equal(await c.eval('!SD.prologue.active && SD.world.running && SD.ui.screen==="play"'),true);
  assert.deepEqual(await c.eval('[SD.world.player.x,SD.world.player.y,SD.world.player.dir]'),position);

  // 已有旧档时，「踏入圣所」直接打开地图，仍可从主页设置重看序章。
  await run(()=>{
    SD.world.stop();
    SD.state.completeMap(1);
    SD.state.enterMap(2);
    delete SD.state.data.mapIntrosSeen;
    SD.state.save();
    localStorage.setItem('silent_sanctum_comic_intro_seen_v1','1');
    localStorage.setItem('silent_sanctum_comic_intro_seen_v2','1');
  });
  await c.reload(url);
  await atTitle();
  const saved = await readSave();
  await click('btn-start');
  await atSelection('林见雪');
  assert.equal(await readSave(),saved);
  assert.equal(await c.eval('SD.state.data.currentMap===2 && SD.state.data.clearedMaps[1]'),true);
  await click('btn-ms-home');

  // 重播只返回首页。重新开局要等玩家确认名字才允许覆盖旧档。
  await click('btn-title-more');
  assert.equal(await c.eval("document.querySelectorAll('[data-title-action]').length"), 3);
  await run(()=>document.querySelector('[data-title-action=film]').click());
  await playing('intro');
  assert.equal(await c.eval('document.getElementById("film-text").textContent'),await c.eval('SD.comics[0].shots[0][0]'));
  if (process.argv.includes('--full-film')) {
    const seen = new Set();
    for (let step=0; step<110 && await c.eval('SD.prologue.active'); step++) {
      seen.add(await c.eval('document.getElementById("screen-intro").dataset.shot'));
      await sleep(1000);
    }
    assert.deepEqual([...seen], ['1','2','3','4','5','6']);
  } else await run(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));});
  await stopped();
  await atTitle();
  assert.equal(await readSave(),saved);
  await click('btn-new-journey');
  await playing('intro');
  await click('btn-intro-go');
  await stopped();
  assert.equal(await c.eval('SD.ui.screen'), 'name');
  assert.equal(await readSave(),saved);
  await click('btn-name-cancel');
  await click('btn-ms-home');

  // 旧档已进入的楼层可直接继续，首次进入另一层仍有片头。
  await click('btn-continue');
  assert.equal(await c.eval('!SD.prologue.active && SD.ui.screen==="play" && SD.world.map.index===2'),true);
  await run(()=>{SD.state.completeMap(2); SD.ui.showMapSelect(); document.querySelectorAll('.map-card')[2].click()});
  await playing('crypt');
  await click('btn-intro-go');
  await stopped();
  assert.equal(JSON.parse(await readSave()).mapIntrosSeen[3],true);
  await run(()=>{SD.ui.showMapSelect(); document.querySelectorAll('.map-card')[0].click()});
  assert.equal(await c.eval('!SD.prologue.active && SD.ui.screen==="play" && SD.world.map.index===1'),true);
  await run(()=>SD.ui.showScreen('title'));
  console.log('Title, start, selection, rename, manual entry, replay, restart and continue passed.');
};

module.exports.endings = async function(context) {
  const {c,run,shot} = context;
  const {click,stopped,inspect} = controls(context);
  await inspect('homecoming');
  await stopped();
  await click('btn-end-roam');
  await click('btn-ms-films');
  assert.equal(await c.eval("document.querySelectorAll('[data-film]:enabled').length"),7);
  const saved = await c.eval('localStorage.getItem(SD.SAVE_KEY)');
  for(const name of ['intro','gate','forest','crypt','ice','altar','homecoming']) {
    await c.eval('document.querySelector(\'[data-film="'+name+'"]\').click()');
    await inspect(name);
    await stopped();
  }
  assert.equal(await c.eval('localStorage.getItem(SD.SAVE_KEY)'),saved);
  await run(()=>{SD.ui.closeAllModals();SD.ui.startEnding('fail');});
  await inspect('silence');
  await stopped();
  await click('btn-end-retry');
  assert.equal(await c.eval("SD.ui.screen==='play' && SD.world.map.index===5"),true);
  await run(()=>{SD.state.data.hiddenClues=['a','b','c','d','e'];SD.ui.startEnding('hidden');});
  await inspect('homecoming',false);
  await inspect('lastpage',false);
  await stopped();
  assert.equal(await c.eval('SD.ui.screen'), 'ending');
  for (const choice of ['release', 'accord']) {
    await run(()=>{SD.ui.closeAllModals();});
    await c.eval('SD.ui.startEnding('+JSON.stringify(choice)+')');
    await inspect(choice);
    await stopped();
  }
  await run(()=>{SD.ui.showMapSelect();SD.prologue.gallery();});
  assert.equal(await c.eval("document.querySelectorAll('[data-film]:enabled').length"),11);
  await sleep(250);await shot('comic-gallery');
  await run(()=>{SD.ui.closeAllModals();});
  console.log('All 66 panels, fixed framing, branching, retry, hidden sequence, gallery and save checks passed.');
};
