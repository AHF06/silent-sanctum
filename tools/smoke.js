const { launchBrowser } = require('./cdp');
const path = require('path');
const SHOTS = 'D:/MyWork/Uni_Works/Y3_sem1/nlp/game/shots';

(async () => {
  const { proc, client } = await launchBrowser({ debugPort: 9333, url: 'http://localhost:3111' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    await client.setViewport(1366, 768);
    await client.reload('http://localhost:3111');
    await sleep(600);
    await client.shot(path.join(SHOTS, '01_title_1366.png'));

    // 点开始进入起名页
    await client.eval(`document.getElementById('btn-start').click()`);
    await sleep(300);
    await client.shot(path.join(SHOTS, '02_name_1366.png'));
    await client.eval(`document.getElementById('input-player-name').value = '林见雪'; document.getElementById('btn-name-confirm').click();`);
    await sleep(500);
    await client.shot(path.join(SHOTS, '03_mapselect_1366.png'));

    // 进入地图1
    await client.eval(`document.querySelector('.map-card').click()`);
    await sleep(300);
    await client.eval(`document.getElementById('btn-intro-go') && document.getElementById('btn-intro-go').click()`);
    await sleep(800);
    await client.shot(path.join(SHOTS, '04_play_map1_1366.png'));

    const state1 = await client.eval(`({ screen: SD.ui.screen, name: SD.state.data.playerName, px: SD.world.player.x, py: SD.world.player.y, running: SD.world.running })`);
    console.log('State after entering map1:', JSON.stringify(state1));

    // 鼠标点击寻路测试（真实 DOM mouse 事件）
    await client.eval(`(() => {
      const cv = document.getElementById('game-canvas');
      const r = cv.getBoundingClientRect();
      const t = 48;
      // 点玩家下方/右侧可达格：向右一格
      const wx = (SD.world.player.x + 2) * t + t/2 - SD.world.camX;
      const wy = (SD.world.player.y) * t + t/2 - SD.world.camY;
      const cx = r.left + wx * (r.width / 960), cy = r.top + wy * (r.height / 640);
      cv.dispatchEvent(new MouseEvent('mousedown', { clientX: cx, clientY: cy, bubbles: true }));
    })()`);
    await sleep(1000);
    const posAfterClick = await client.eval(`({x: SD.world.player.x, y: SD.world.player.y, pathLen: SD.world.player.path.length})`);
    console.log('Position after mouse click move:', JSON.stringify(posAfterClick));

    // 打开书记员对话面板并测试判定
    await client.eval(`SD.ui.interactPoint(SD.world.map.points.find(p=>p.id==='m1_clerk'))`);
    await sleep(500);
    await client.shot(path.join(SHOTS, '05_dialogue_1366.png'));
    await client.eval(`(() => {
      const i = document.getElementById('dlg-input');
      i.value = '我叫林见雪，从低语谷来，想去圣所救回村民说话的声音。';
      i.dispatchEvent(new Event('input', {bubbles:true}));
      document.getElementById('btn-speak').click();
    })()`);
    await sleep(1200);
    const afterClerk = await client.eval(`({ tag: SD.state.count('visit_tag'), done: !!SD.state.data.flags.done_m1_clerk, hist: document.querySelectorAll('.dlg-msg').length })`);
    console.log('After clerk pass:', JSON.stringify(afterClerk));
    await client.shot(path.join(SHOTS, '06_dialogue_pass.png'));
    await client.eval(`document.getElementById('btn-dlg-close') && document.getElementById('btn-dlg-close').click()`);
    await sleep(200);

    // 衣橱弹窗
    await client.eval(`SD.ui.openWardrobe('play')`);
    await sleep(400);
    await client.shot(path.join(SHOTS, '07_wardrobe_1366.png'));
    // 检查弹窗是否超出屏幕
    const modalBox = await client.eval(`(() => { const r = document.getElementById('modal-box').getBoundingClientRect(); return {top:r.top, bottom:r.bottom, left:r.left, right:r.right, h:innerHeight, w:innerWidth}; })()`);
    console.log('Wardrobe modal rect:', JSON.stringify(modalBox));
    await client.eval(`SD.ui.closeAllModals(); SD.ui.openCodex('play');`);
    await sleep(300);
    await client.shot(path.join(SHOTS, '08_codex_1366.png'));
    await client.eval(`SD.ui.closeAllModals()`);

    // 1920x1080 排版与防重叠检查
    await client.setViewport(1920, 1080);
    await sleep(400);
    await client.shot(path.join(SHOTS, '09_play_1920.png'));
    const layout = await client.eval(`(() => {
      const a = document.getElementById('game-canvas').getBoundingClientRect();
      const b = document.querySelector('.quick-dock').getBoundingClientRect();
      const h = document.querySelector('.hud-top').getBoundingClientRect();
      return { canvas: {left:a.left, right:a.right, top:a.top, bottom:a.bottom, w:a.width, h:a.height}, quickDock: {left:b.left, top:b.top}, hudBottom: h.bottom };
    })()`);
    console.log('1920 layout:', JSON.stringify(layout));

    console.log('JS exceptions:', client.errors.length, client.errors);
    console.log('Console errors:', client.logs.slice(0, 10));
  } catch (e) {
    console.error('SMOKE FAILED:', e);
  } finally {
    client.close();
    proc.kill();
  }
})();
