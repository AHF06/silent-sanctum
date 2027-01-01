/* 《寂静之所》 — 启动与全局事件绑定 */
(function () {
  const SD = window.SD;

  function boot() {
    SD.ui = new SD.UI();
    const ui = SD.ui;
    const st = SD.state;
    st.load();

    // 主页按钮
    document.getElementById('btn-continue').onclick = () => {
      SD.audio.init(); SD.audio.play('click');
      if (st.load()) {
        const m = st.data.currentMap || 1;
        ui.playMap(m);
      }
    };
    document.getElementById('btn-start').onclick = () => {
      SD.audio.init(); SD.audio.play('click');
      if (st.data || st.load()) {
        ui.showMapSelect();
        return;
      }
      SD.prologue.play(0, () => {
        if (!st.data) st.newGame('莱拉');
        ui.showMapSelect();
      });
    };
    document.getElementById('btn-new-journey').onclick = () => {
      SD.audio.init();
      SD.prologue.play(0, () => ui.openNameScreen());
    };
    document.getElementById('btn-title-more').onclick = () => {
      SD.audio.init();
      SD.audio.play('click');
      ui.openTitleMore();
    };
    document.getElementById('btn-title-bgm').onclick = () => {
      SD.audio.init();
      const a = SD.audio, ch = a.channels.get('menu');
      const playing = ch && !ch.stopping && !ch.disposed && ch.audio && !ch.audio.paused && !a.bgmPaused && !a.bgmMuted && !a.muted && ch.audio.volume > 0.01;
      if (playing) a.setBgmMuted(true);
      else {
        a.setVolumes(a.bgmVolume, a.sfxVolume, false);
        a.bgmMuted = false; a.bgmPaused = false;
        a.setBgmTheme('menu', true);
        a.setBgmMuted(false);
        a.resumeBgmNow();
      }
      ui.updateTitleBgmBtn();
    };
    setInterval(() => { if (ui.screen === 'title' && !SD.prologue.active) ui.updateTitleBgmBtn(); }, 600);

    // 角色主页
    document.getElementById('btn-home-tab-map').onclick = () => ui.showMapSelect();
    document.getElementById('btn-home-play').onclick = () => {
      if (ui.canResumePlay) ui.resumePlay();
      else ui.showMapSelect();
    };
    document.getElementById('btn-home-back').onclick = () => { st.save(); ui.showScreen('title'); };
    document.getElementById('btn-title-wardrobe').onclick = () => { SD.audio.init(); ui.openWardrobe(); };
    document.getElementById('btn-title-codex').onclick = () => { SD.audio.init(); ui.openCodex('home'); };
    document.getElementById('btn-title-ach').onclick = () => { SD.audio.init(); ui.openAchievements('home'); };
    document.getElementById('btn-home-bag').onclick = () => { SD.audio.init(); ui.openBag(); };
    document.getElementById('btn-home-ledger').onclick = () => { SD.audio.init(); ui.openLedger(); };
    document.getElementById('btn-title-help').onclick = () => { SD.audio.init(); ui.openHelp(); };
    document.getElementById('btn-title-settings').onclick = () => { SD.audio.init(); ui.openSettings(); };
    document.getElementById('btn-title-film').onclick = () => {
      SD.audio.init();
      SD.prologue.play();
    };

    // 起名页
    document.getElementById('btn-name-cancel').onclick = () => {
      if (st.hasSave()) ui.showMapSelect();
      else ui.showScreen('title');
    };
    document.getElementById('btn-name-confirm').onclick = () => { SD.audio.init(); ui.confirmName(); };
    document.getElementById('input-player-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ui.confirmName(); }
    });

    // 地图选择页
    const playerName = document.getElementById('ms-player-name');
    playerName.onchange = () => {
      const name = playerName.value.trim().slice(0, 10);
      if (name && name !== st.data.playerName) {
        st.data.playerName = name;
        st.save();
      }
      playerName.value = st.data.playerName;
    };
    playerName.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        playerName.blur();
      }
    };
    document.getElementById('btn-ms-back').onclick = () => ui.resumePlay();
    document.getElementById('btn-ms-tab-role').onclick = () => ui.openCharacterHome();
    document.getElementById('btn-ms-films').onclick = () => SD.prologue.gallery();
    document.getElementById('btn-ms-wardrobe').onclick = () => ui.openWardrobe('mapselect');
    document.getElementById('btn-ms-codex').onclick = () => ui.openCodex('mapselect');
    document.getElementById('btn-ms-ach').onclick = () => ui.openAchievements('mapselect');
    document.getElementById('btn-ms-home').onclick = () => { st.save(); ui.showScreen('title'); };

    // HUD 按钮
    document.getElementById('btn-hud-bag').onclick = () => ui.openBag();
    document.getElementById('btn-hud-wardrobe').onclick = () => ui.openWardrobe('play');
    document.getElementById('btn-hud-ledger').onclick = () => ui.openLedger();
    document.getElementById('btn-hud-codex').onclick = () => ui.openCodex('play');
    document.getElementById('btn-hud-ach').onclick = () => ui.openAchievements('play');
    document.getElementById('btn-hud-auto').onclick = () => {
      SD.audio.init();
      SD.autoplay.openMenu();
    };
    document.getElementById('btn-hud-map').onclick = () => ui.showMapSelect();
    document.getElementById('btn-hud-settings').onclick = () => ui.openSettings();
    document.getElementById('hud-player-name').onclick = () => ui.openSettings();

    // 世界画布与初始化
    SD.world.init(document.getElementById('game-canvas'));

    // 遮罩点击关闭
    const overlay = document.getElementById('modal-overlay');
    overlay.addEventListener('mousedown', (e) => {
      if (e.target !== overlay) return;
      if (ui.closeDialogueByEsc()) return;
      ui.closeModal();
    });

    // 全局键盘
    window.addEventListener('keydown', (e) => {
      if (SD.prologue.active) return;
      const tag = (e.target && e.target.tagName) || '';
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        if (ui.isModalOpen()) {
          e.preventDefault();
          if (ui.closeDialogueByEsc()) return;
          ui.closeModal();
        } else if (ui.screen === 'home' && !e.repeat && !e.isComposing) {
          e.preventDefault();
          ui.showMapSelect();
        } else if (ui.canResumePlay && !e.repeat && !e.isComposing && e.keyCode !== 229) {
          e.preventDefault();
          ui.resumePlay();
        }
        return;
      }
      if (!inField && !e.repeat && !e.isComposing && !ui.isModalOpen()) {
        if (e.code === 'KeyH' && ['play', 'mapselect', 'home'].includes(ui.screen)) {
          e.preventDefault();
          if (ui.screen === 'home') ui.showMapSelect();
          else ui.openCharacterHome();
          return;
        }
        if (ui.screen === 'home') {
          const buttons = {
            KeyB: 'btn-home-bag', KeyC: 'btn-title-wardrobe', KeyJ: 'btn-home-ledger',
            KeyK: 'btn-title-codex', KeyL: 'btn-title-ach',
          };
          if (buttons[e.code]) {
            e.preventDefault();
            document.getElementById(buttons[e.code]).click();
          }
        }
      }
      if (!inField && e.code === 'Space' && ui.dialog && ui.currentModalId() === 'dialogue') {
        e.preventDefault();
        ui.skipTyping();
      }
      // 数字键快捷位
      if (!inField && !ui.isModalOpen() && ui.screen === 'play' && /^Digit[1-5]$/.test(e.code)) {
        const idx = +e.code.slice(5) - 1;
        const limit = st.data && st.data.equipped.accessory === 'acc_bag' ? 5 : 3;
        if (idx < limit && st.data.quickSlots[idx]) {
          const id = st.data.quickSlots[idx];
          if (st.count(id) > 0) ui.useQuickItem(id);
          else SD.toast('这个快捷位上的东西已经不在身上了。', 'info', 1800);
        }
      }
    });

    // 定时记录游戏时长与自动保存
    setInterval(() => {
      if (st.data && SD.world.running && !document.hidden) {
        st.data.playTimeMs = (st.data.playTimeMs || 0) + 5000;
        st.save();
      }
    }, 5000);
    window.addEventListener('beforeunload', () => { if (st.data) st.save(); });

    ui.showScreen('title');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
