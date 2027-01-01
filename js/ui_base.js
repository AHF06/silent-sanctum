/* 《寂静之所》 — UI 基础层：页面切换、弹窗栈、背包/衣橱/图鉴/成就/旅人手记/设置/说明 */
(function () {
  const SD = (window.SD = window.SD || {});
  SD.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  SD.fillName = (s, name) => String(s || '').replace(/\{name\}/g, name || '莱拉');
  const chapterCovers = ['gate-4', 'forest-1', 'crypt-5', 'ice-4', 'altar-3'];

  SD.toast = function (msg, type = 'info', ms = 3800) {
    const box = document.getElementById('banner-container') || document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => { if (el.parentNode) el.remove(); }, 320); }, ms);
  };

  // 一般游戏式顶部横幅：kind='item'（获得物品，传 iconId）或 'ach'（成就达成）
  SD.banner = function ({ kind = 'item', title = '', sub = '', iconId = null, desc = '' } = {}) {
    const box = document.getElementById('banner-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'game-banner ' + (kind === 'ach' ? 'ach' : 'item');
    el.innerHTML = `<div class="gb-icon"><canvas width="32" height="32"></canvas></div>
      <div style="min-width:0;">
        <div class="gb-sub">${SD.esc(sub || (kind === 'ach' ? '成就达成 · ACHIEVEMENT' : '获得物品 · ITEM ACQUIRED'))}</div>
        <div class="gb-title">${SD.esc(title)}</div>
        ${desc ? `<div class="gb-desc">${SD.esc(desc)}</div>` : ''}
      </div>`;
    box.appendChild(el);
    const cv = el.querySelector('canvas');
    const cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = true;
    try {
      if (kind === 'ach') {
        // 金色星章图标
        cx.fillStyle = '#C9A227';
        cx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 15;
          cx[i ? 'lineTo' : 'moveTo'](16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
        }
        cx.closePath(); cx.fill();
        cx.fillStyle = '#FFF3B0'; cx.fillRect(13, 12, 6, 6);
      } else if (iconId && SD.mapCast) {
        cv.width = cv.height = 64;
        SD.mapCast.equipmentIcon(cv, iconId);
      }
    } catch (e) {}
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 4250);
  };

  const RANDOM_NAMES = ['莱拉', '伊莲', '艾拉', '希娅', '薇拉', '凯拉', '洛拉', '芙恩', '宁芙', '梅露', '缇娜', '艾琳', '阿禾', '瑟琳'];
  const PRESET_NAMES = ['莱拉', '伊莲', '希娅', '薇拉', '艾拉', '洛拉'];

  class UI {
    constructor() {
      this.screen = 'title';
      this.modalStack = [];
      this.dialog = null;
      this.codexTab = '人物志';
      this.codexFilter = 'all';
      this.codexSelected = null;
      this.achTab = '全部';
      this.wardrobeTab = 'cloak';
      this.bagSelected = null;
      this.forceLocal = false;
      this.settings = { bgm: 50, sfx: 70, muted: false, voice: true, localJudge: false };
      this.loadSettings();
      window.addEventListener('resize', () => this.repositionDockBox());
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem('ymyj_settings');
        if (raw) Object.assign(this.settings, JSON.parse(raw));
      } catch (e) {}
      this.forceLocal = !!this.settings.localJudge;
      if (SD.audio) {
        SD.audio.setVolumes(this.settings.bgm, this.settings.sfx, this.settings.muted);
        SD.audio.voiceEnabled = this.settings.voice !== false;
      }
    }
    saveSettings() {
      try { localStorage.setItem('ymyj_settings', JSON.stringify(this.settings)); } catch (e) {}
      SD.audio.setVolumes(this.settings.bgm, this.settings.sfx, this.settings.muted);
      SD.audio.voiceEnabled = this.settings.voice !== false;
      this.forceLocal = !!this.settings.localJudge;
    }

    showScreen(name) {
      const isMenu = name === 'mapselect' || name === 'home';
      const fromMenu = this.screen === 'mapselect' || this.screen === 'home';
      const leavingPlay = isMenu && this.screen === 'play' && SD.world.running;
      this.canResumePlay = isMenu && (leavingPlay || (fromMenu && this.canResumePlay));
      if (leavingPlay) {
        // 对话与调查浮层在各页面之外，离开场景时必须执行它们的关闭回调。
        this.closeAllModals();
        SD.state.save();
        document.getElementById('banner-container').replaceChildren();
      }
      document.getElementById('btn-ms-back').classList.toggle('hidden', !this.canResumePlay);
      this.screen = name;
      document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
      const el = document.getElementById('screen-' + name);
      if (el) el.classList.add('active');
      if (name !== 'play') SD.world.stop();
      if (name === 'title') this.renderTitle();
      if (name === 'home') this.renderHome();
      // 恢弘主题曲只放在最开始的进入封面（title）；五地图选关页与角色主页不播放此曲。
      if (name === 'title') SD.audio.setBgmTheme('menu');
      else if (isMenu || name === 'name') SD.audio.stopAllBgm();
      else if (name === 'ending') {
        const isFail = document.getElementById('screen-ending').classList.contains('fail-theme');
        SD.audio.setBgmTheme(isFail ? 'fail' : 'win');
      }
      this.updateTitleBgmBtn();
    }

    updateTitleBgmBtn() {
      const btn = document.getElementById('btn-title-bgm');
      if (!btn) return;
      const a = SD.audio;
      const silent = a.muted || a.bgmMuted || a.bgmPaused || a.currentTheme !== 'menu' || !a.channels.get('menu') || a.channels.get('menu').stopping || a.channels.get('menu').audio.paused;
      btn.classList.toggle('is-muted', silent);
      btn.setAttribute('aria-pressed', (!silent).toString());
      btn.setAttribute('aria-label', silent ? '开启音乐' : '音乐静音');
      btn.title = silent ? '音乐未开启（点击开启恢弘配乐）' : '音乐开启中（点击静音）';
    }

    renderTitle() {
      const hasSave = SD.state.hasSave() && SD.state.load();
      document.getElementById('btn-continue').classList.toggle('hidden', !hasSave);
      document.getElementById('btn-new-journey').classList.toggle('hidden', !hasSave);
      const badge = document.getElementById('title-hero-badge');
      badge.classList.toggle('hidden', !hasSave);
      if (hasSave) {
        const { currentMap, playerName } = SD.state.data;
        const mapName = SD.MAPS[currentMap - 1]?.name || '誓门前庭';
        badge.textContent = playerName + ' · ' + mapName;
      } else {
        badge.textContent = '';
      }
      this.updateTitleBgmBtn();
    }

    openTitleMore() {
      const actions = {
        settings: () => this.openSettings(),
        help: () => this.openHelp(),
        film: () => SD.prologue.play(),
      };
      this.openModal({
        id: 'title-more',
        title: '主页设置',
        body: '<div class="title-more-grid">' +
          '<button type="button" class="btn" data-title-action="settings">系统设置</button>' +
          '<button type="button" class="btn" data-title-action="help">玩法说明</button>' +
          '<button type="button" class="btn" data-title-action="film">观看序章</button></div>',
        foot: '<button type="button" class="btn btn-gold" data-close="1">返回</button>',
        onMount: box => {
          this.bindCloseBtns(box);
          box.querySelectorAll('[data-title-action]').forEach(button => {
            button.onclick = () => {
              this.closeModal('title-more');
              actions[button.dataset.titleAction]();
            };
          });
        },
      });
    }

    openCharacterHome() {
      if (SD.prologue.active || this.screen === 'home' || !SD.state.data) return;
      if (SD.autoplay.running) SD.autoplay.stop();
      this.closeAllModals();
      this.showScreen('home');
    }

    renderHome() {
      const d = SD.state.data;
      if (!d) return;
      const byId = id => document.getElementById(id);
      const map = SD.MAPS[d.currentMap - 1] || SD.MAPS[0];
      const cleared = SD.MAPS.filter(m => d.clearedMaps[m.index]).length;
      const codex = this.totalCodexLight();
      byId('home-hero-name').textContent = d.playerName;
      byId('home-hero-sub').textContent = '第 ' + map.index + ' 层 · ' + map.name;
      byId('home-stat-clear').textContent = cleared + ' / ' + SD.MAPS.length;
      byId('home-stat-codex').textContent = codex + ' / ' + SD.CODEX.length;
      byId('home-bar-clear').style.width = (100 * cleared / SD.MAPS.length) + '%';
      byId('home-bar-codex').style.width = (100 * codex / SD.CODEX.length) + '%';
      byId('btn-home-play').textContent = this.canResumePlay ? '继续闯关' : '前往地图';
      const avatar = byId('title-role-avatar');
      const ctx = avatar.getContext('2d');
      const drawAvatar = () => {
        const hero = SD.art.drawHeroHD(SD.state.data.equipped, 'down', 0, 8);
        ctx.clearRect(0, 0, avatar.width, avatar.height);
        ctx.drawImage(hero, 0, 0, avatar.width, avatar.height);
      };
      drawAvatar();
      if (SD.art.preloadHeroHD) SD.art.preloadHeroHD().then(() => { if (avatar.isConnected) drawAvatar(); });
      const frame = avatar.closest('.home-avatar-frame');
      if (frame) {
        frame.onclick = () => this.openHeroZoom();
        frame.onkeydown = (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.openHeroZoom(); }
        };
      }
    }

    openHeroZoom() {
      const d = SD.state.data;
      if (!d || !SD.art.drawHeroHD) return;
      if (SD.audio.init) SD.audio.init();
      SD.audio.play('page');
      let dir = 'down';
      this.openModal({
        id: 'hero-zoom',
        cls: 'hero-zoom-modal',
        title: (d.playerName || '旅人') + ' · 当前装扮',
        sub: '剧情同款立绘放大预览',
        body: '<div class="hero-zoom-stage"><canvas id="hero-zoom-cv" width="384" height="576" aria-label="放大的旅人立绘"></canvas></div>',
        foot: '<button type="button" class="btn" id="btn-hero-zoom-dir">切换背影</button><button type="button" class="btn btn-gold" data-close="1">关闭</button>',
        onMount: box => {
          this.bindCloseBtns(box);
          const cv = box.querySelector('#hero-zoom-cv');
          const btn = box.querySelector('#btn-hero-zoom-dir');
          const paint = () => {
            if (!cv.isConnected) return;
            const hc = SD.art.drawHeroHD(d.equipped, dir, 0, 12);
            const cx = cv.getContext('2d');
            cx.clearRect(0, 0, cv.width, cv.height);
            cx.drawImage(hc, 0, 0, cv.width, cv.height);
          };
          btn.onclick = () => {
            dir = dir === 'down' ? 'up' : 'down';
            btn.textContent = dir === 'down' ? '切换背影' : '切换正面';
            SD.audio.play('click');
            paint();
          };
          paint();
          if (SD.art.preloadHeroHD) SD.art.preloadHeroHD().then(paint);
        },
      });
    }

    totalCodexLight() {
      if (!SD.state.data) return 0;
      return SD.CODEX.filter(c => SD.state.codexStatus(c).light).length;
    }

    // ---------- 起名页 ----------
    openNameScreen() {
      this.showScreen('name');
      const presets = document.getElementById('preset-names');
      presets.innerHTML = PRESET_NAMES.map(n => `<span class="preset-chip" data-name="${n}">${n}</span>`).join('');
      presets.querySelectorAll('.preset-chip').forEach(ch => ch.addEventListener('click', () => {
        document.getElementById('input-player-name').value = ch.dataset.name;
        presets.querySelectorAll('.preset-chip').forEach(x => x.classList.remove('active'));
        ch.classList.add('active');
      }));
      document.getElementById('btn-random-name').onclick = () => {
        const n = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
        document.getElementById('input-player-name').value = n;
      };
      // 绘制书记员预览
      const c = document.getElementById('clerk-preview');
      c.width = 192; c.height = 224;
      SD.mapCast.pointPreview(c, 'm1_clerk');
      const input = document.getElementById('input-player-name');
      input.value = '莱拉';
      setTimeout(() => { input.focus(); input.select(); }, 80);
    }

    confirmName() {
      const v = (document.getElementById('input-player-name').value || '').trim().slice(0, 10);
      const err = document.getElementById('name-err');
      if (!v) { err.textContent = '簿子上总得留下一个字吧——请输入你的名字。'; return; }
      err.textContent = '';
      const doStart = () => {
        SD.state.newGame(v);
        this.showMapSelect();
        SD.toast(`簿子上写下了「${v}」。点「第一层 · 誓门前庭」出发。`, 'good', 4200);
      };
      if (SD.state.hasSave() && this.isModalOpen() === false) {
        // 已有旧档，确认覆盖
        const go = confirm('开启新旅程会覆盖已有的存档进度（衣橱与图鉴也会重新记录）。确定要重新出发吗？');
        if (!go) return;
      }
      doStart();
    }

    // ---------- 地图选择 ----------
    resumePlay() {
      if (!this.canResumePlay || this.isModalOpen() || SD.prologue.active) return;
      // Esc 返回时也提交选关页内正在编辑的旅人姓名。
      document.getElementById('ms-player-name').blur();
      this.showScreen('play');
      if (SD.world.map) SD.audio.setBgmTheme(SD.world.map.theme);
      // 直接恢复暂停的场景，避免重新入场时刷新补给、坐标与关卡状态。
      SD.world.resume();
      this.refreshHUD();
      SD.questPanel.scheduleRefresh();
      this.updateBannerOffset(false);
    }

    showMapSelect() {
      if (!SD.state.data) {
        if (!SD.state.load()) { this.openNameScreen(); return; }
      }
      this.showScreen('mapselect');
      this.renderMapSelect();
    }

    renderMapSelect() {
      const d = SD.state.data;
      document.getElementById('ms-player-name').value = d.playerName;
      const clearedCount = Object.keys(d.clearedMaps).length;
      document.getElementById('ms-progress-bar').style.width = (clearedCount / 5 * 100) + '%';
      document.getElementById('ms-progress-text').textContent = `${clearedCount} / 5 层已通关`;
      const box = document.getElementById('map-cards');
      box.innerHTML = '';
      SD.MAPS.forEach(m => {
        const unlocked = m.index <= d.unlockedMaps;
        const cleared = !!d.clearedMaps[m.index];
        const resume = this.canResumePlay && SD.world.map?.index === m.index;
        const card = document.createElement('div');
        card.className = 'map-card' + (unlocked ? '' : ' locked');
        card.innerHTML = `
          <div class="map-card-preview">
            <img class="map-card-cover" src="assets/comic/oil/${chapterCovers[m.index - 1]}.jpg" alt="" width="1920" height="1080" decoding="sync">
            <span class="map-stars">${'★'.repeat(m.stars)}${'☆'.repeat(5 - m.stars)}</span>
            <span class="map-lock-badge">${cleared ? '✓ 已通关' : unlocked ? '可进入' : '🔒 未解锁'}</span>
          </div>
          <div class="map-card-body">
            <div class="map-card-title"><span>第${['一','二','三','四','五'][m.index - 1]}层 · ${m.name}</span></div>
            <div class="map-card-meta">
              <span class="tag">${m.toleranceRange}</span>
              <span class="tag">${m.targetTime}</span>
              ${cleared ? '<span class="tag tag-green">主线已过</span>' : ''}
            </div>
            <div class="map-card-desc">${m.desc}</div>
            <div class="row-end" style="margin-top:auto;">
              <button class="btn ${unlocked ? 'btn-gold' : ''} btn-sm" ${unlocked ? '' : 'disabled'}>${resume ? '继续闯关' : cleared ? '再次进入' : '进入本层'}</button>
            </div>
          </div>`;
        card.onclick = () => {
          if (!unlocked) { SD.toast('先通关上一层，通往这里的门才会为你打开。', 'warn'); return; }
          this.playMap(m.index);
        };
        box.appendChild(card);
      });
    }

    playMap(mapIndex, customPos) {
      const save = SD.state.data;
      if (!save || SD.prologue.active) return;
      if (!customPos && this.canResumePlay && SD.world.map?.index === mapIndex) {
        this.resumePlay();
        return;
      }
      if (save.mapIntrosSeen[mapIndex]) {
        this.startMapNow(mapIndex, customPos);
        return;
      }
      SD.prologue.enter(mapIndex, () => {
        save.mapIntrosSeen[mapIndex] = true;
        this.startMapNow(mapIndex, customPos);
      });
    }

    startMapNow(mapIndex, customPos) {
      this.closeAllModals();
      this.showScreen('play');
      SD.world.startMap(mapIndex);
      const { x, y } = SD.world.map.spawn;
      if (customPos && SD.world.canReachFrom(x, y, customPos.x, customPos.y)) {
        SD.world.relocatePlayer(customPos);
      }
      const banner = document.getElementById('stage-banner');
      banner.textContent = `第${['一','二','三','四','五'][mapIndex - 1]}层 · ${SD.MAPS[mapIndex - 1].name}`;
      banner.classList.remove('hidden');
      setTimeout(() => banner.classList.add('hidden'), 2600);
      this.refreshHUD();
    }

    // ---------- HUD ----------
    refreshHUD() {
      if (!SD.state.data) return;
      const d = SD.state.data;
      const m = SD.MAPS[d.currentMap - 1];
      document.getElementById('hud-map-badge').textContent = `第${['一','二','三','四','五'][d.currentMap - 1]}层`;
      document.getElementById('hud-map-name').textContent = m.name;
      document.getElementById('hud-player-name').textContent = `旅人：${d.playerName}`;
      document.getElementById('hud-main-goal').textContent = m.mainGoalText;

      // 快捷位
      const limit = d.equipped.accessory === 'acc_bag' ? 5 : 3;
      const qs = d.quickSlots.slice(0, limit);
      const box = document.getElementById('quick-slots');
      box.innerHTML = '';
      qs.forEach((id, i) => {
        const el = document.createElement('div');
        box.appendChild(el);
        if (id && SD.state.count(id) > 0) {
          el.className = 'quick-slot';
          el.title = SD.ITEMS[id].name + '（点击使用/查看）';
          el.innerHTML = `<span class="qk-key">${i + 1}</span><span class="qk-n">${SD.state.count(id)}</span>`;
          const cv = document.createElement('canvas'); cv.width = 68; cv.height = 68;
          el.appendChild(cv);
          SD.mapCast.equipmentIcon(cv, id);
          el.onclick = () => this.useQuickItem(id);
        } else {
          el.className = 'quick-slot empty';
          el.innerHTML = `<span class="qk-key">${i + 1}</span>`;
          el.title = '空快捷位（在背包里把常用物品放进来）';
          el.onclick = () => { if (SD.state.data) this.openBag(); };
        }
      });

    }

    useQuickItem(id) {
      const item = SD.ITEMS[id];
      if (!item) return;
      SD.audio.play('click');
      if (id === 'guide_stone') { SD.toast('引路石在掌心微微颤动。北岸吹来的风里，混着石碑的低鸣。', 'info'); return; }
      if (id === 'prayer_line') {
        const tip = '碎羊皮上有一行残字。「回想出发那天，谁没能向你道别……」字迹到这里断了。';
        this.openSimpleInfo('祷词残句 · 纸上的微光', tip);
        return;
      }
      if (id === 'ice_claw' || id === 'oiled_lamp' || id === 'lantern' || id === 'torch' || id === 'spare_torch') {
        SD.toast(`随身带着「${item.name}」，微光把四周照亮了些。`, 'info', 2200);
        return;
      }
      this.inspectItemModal(id);
    }

    inspectItemModal(id) {
      const it = SD.ITEMS[id];
      if (!it) return;
      SD.state.inspectItemDeep(id);
      const codex = SD.CODEX.find(c => c.itemId === id);
      this.openModal({
        id: 'inspect-item',
        title: it.name,
        sub: `${it.cat} · ${this.usageLabel(it.usage)}`,
        body: `
          <div class="row gap-12" style="align-items:flex-start;">
            <canvas id="ii-cv" width="128" height="128" style="width:64px;height:64px;image-rendering:auto;background:#FAF3E2;border:2px solid #B79B6E;"></canvas>
            <div style="flex:1">
              <p class="detail-text" style="margin-top:0;">${SD.esc(it.desc)}</p>
              ${codex ? `<div class="detail-deep">${SD.esc(codex.deepBody)}</div>` : ''}
            </div>
          </div>
          <p style="font-size:12px;color:#7A644A;margin-top:14px;">提示：非消耗品的「出示」不会用掉物品；只有在对话面板点「交付」并确认后才会交出。</p>`,
        foot: `<button class="btn btn-gold" data-close="1">合上书页</button>`,
        onMount: (box) => {
          SD.mapCast.equipmentIcon(box.querySelector('#ii-cv'), id);
          this.bindCloseBtns(box);
        },
      });
    }

    usageLabel(u) {
      return { hold: '随身持有 / 信物', give: '可交付给对应的人', show: '出示查看（不消耗）', read: '可翻阅阅读', wear: '行装工具' }[u] || u;
    }

    // ---------- 通用弹窗栈 ----------
    isModalOpen() { return this.modalStack.length > 0; }
    currentModalId() { return this.modalStack.length ? this.modalStack[this.modalStack.length - 1].id : null; }

    openModal(cfg) {
      // cfg: {id, cls, title, sub, body, foot, onMount, onClose, bare}
      this.modalStack.push(cfg);
      this.renderTopModal();
    }
    popTopSilent() { this.modalStack.pop(); this.renderTopModal(); }
    replaceModal(cfg) {
      if (!this.modalStack.length) this.modalStack.push(cfg);
      else this.modalStack[this.modalStack.length - 1] = cfg;
      this.renderTopModal();
    }
    closeModal(id) {
      if (!this.modalStack.length) return;
      // 若指定 id 则弹到该 id 为止，否则只弹栈顶
      if (id) {
        while (this.modalStack.length) {
          const top = this.modalStack.pop();
          if (top.onClose) top.onClose();
          if (top.id === id) break;
        }
      } else {
        const top = this.modalStack.pop();
        if (top.onClose) top.onClose();
      }
      this.renderTopModal();
      if (!this.isModalOpen() && SD.world.running) this.refreshHUD();
      if (!this.isModalOpen() && this.screen === 'home') this.renderHome();
    }
    closeAllModals() {
      while (this.modalStack.length) {
        const top = this.modalStack.pop();
        if (top.onClose) { try { top.onClose(); } catch (e) {} }
      }
      this.renderTopModal();
    }
    closeDialogueByEsc() {
      if (this.currentModalId() === 'dialogue') {
        this.closeModal(); // onClose 内负责 stopTyping 与清空 this.dialog，并回调 onModalClosed
        return true;
      }
      return false;
    }

    isSceneDockModal(cfg) {
      if (!cfg || cfg.id === 'dialogue') return false;
      if (cfg.dock === false) return false;
      if (cfg.dock === true) return true;
      if (this.screen !== 'play') return false;
      // 闯关界面里场景调查/机关/往事等弹窗走底部抽屉，对话则走右侧栏
      return ['oldwoman', 'simple-info', 'dev', 'campfire', 'pillar-read', 'story', 'mapclear'].includes(cfg.id) || !!cfg.sceneDock;
    }

    updateBannerOffset(isBottomDock) {
      const bc = document.getElementById('banner-container');
      if (!bc) return;
      const stage = document.querySelector('.stage-wrap');
      if (stage && this.screen === 'play') {
        const r = stage.getBoundingClientRect();
        bc.style.left = Math.round(r.left + r.width / 2) + 'px';
        bc.style.width = Math.min(540, Math.max(280, Math.round(r.width - 40))) + 'px';
      } else {
        bc.style.left = '50%';
        bc.style.width = '';
      }
      if (isBottomDock) {
        const box = document.getElementById('modal-box');
        const h = box ? box.offsetHeight : 240;
        const top = box ? box.getBoundingClientRect().top : window.innerHeight - h - 10;
        bc.style.bottom = Math.max(14, Math.round(window.innerHeight - top + 8)) + 'px';
      } else {
        const ab = document.getElementById('autoplay-bar');
        if (ab && this.screen === 'play') {
          const ar = ab.getBoundingClientRect();
          bc.style.bottom = Math.max(14, Math.round(window.innerHeight - ar.top + 8)) + 'px';
        } else {
          bc.style.bottom = '';
        }
      }
    }

    repositionDockBox() {
      const box = document.getElementById('modal-box');
      const stage = document.querySelector('.play-body');
      if (box && box.classList.contains('dock-right-box') && stage) {
        const r = stage.getBoundingClientRect();
        const width = Math.min(r.width, Math.max(332, Math.min(415, r.width * 0.29)));
        stage.style.setProperty('--talk-width', width + 'px');
        box.style.left = (r.right - width) + 'px';
        box.style.top = r.top + 'px';
        box.style.width = width + 'px';
        box.style.height = r.height + 'px';
        return;
      }
      const overlay = document.getElementById('modal-overlay');
      if (box && box.classList.contains('scene-dock') && overlay && overlay.classList.contains('dock-bottom')) {
        const stage = document.querySelector('.stage-wrap');
        const sr = (stage && this.screen === 'play') ? stage.getBoundingClientRect() : { left: 0, width: window.innerWidth };
        const w = Math.round(Math.min(840, Math.max(320, sr.width - 32), window.innerWidth - 32));
        box.style.position = 'fixed';
        box.style.width = w + 'px';
        box.style.maxHeight = '40vh';
        box.style.left = Math.round(sr.left + (sr.width - w) / 2) + 'px';
        box.style.bottom = '10px';
        box.style.top = 'auto';
        box.style.margin = '0';
        if (this.modalStack.length) this.updateBannerOffset(true);
      }
    }

    renderTopModal() {
      const overlay = document.getElementById('modal-overlay');
      const box = document.getElementById('modal-box');
      const stage = document.querySelector('.play-body');
      if (!this.modalStack.length) {
        overlay.classList.add('hidden');
        overlay.classList.remove('dock-bottom', 'dock-right');
        if (stage) stage.classList.remove('talking');
        document.body.classList.remove('dock-open');
        this.updateBannerOffset(false);
        box.style.cssText = '';
        box.innerHTML = '';
        box.className = 'modal-box';
        return;
      }
      const cfg = this.modalStack[this.modalStack.length - 1];
      const isRight = cfg.id === 'dialogue';
      const isDock = this.isSceneDockModal(cfg);
      overlay.classList.remove('hidden');
      overlay.classList.toggle('dock-right', isRight);
      overlay.classList.toggle('dock-bottom', !isRight && isDock);
      if (stage) stage.classList.toggle('talking', isRight);
      document.body.classList.toggle('dock-open', !isRight && isDock);
      box.style.cssText = '';
      box.className = 'modal-box ' + (cfg.cls || '') + (isRight ? ' dock-right-box' : '') + (isDock ? ' scene-dock' : '') + (cfg.hiddenNpc ? ' hidden-npc' : '');
      if (cfg.bare) box.innerHTML = cfg.body;
      else {
        const headLeft = cfg.id === 'dialogue' && this.dialog
          ? `<div class="dlg-head-left">
               <div class="dlg-avatar-wrap"><canvas id="dlg-avatar-cv" width="144" height="144" aria-hidden="true"></canvas></div>
               <div><h3>${cfg.title || ''}<span class="dlg-emotion-tag hidden" id="dlg-emotion-tag"></span></h3>${cfg.sub ? `<div class="sub">${cfg.sub}</div>` : ''}</div>
             </div>`
          : `<div><h3>${cfg.title || ''}</h3>${cfg.sub ? `<div class="sub">${cfg.sub}</div>` : ''}</div>`;
        box.innerHTML = `
          <div class="modal-head">
            ${headLeft}
            <button class="modal-close" title="关闭 (Esc)">✕</button>
          </div>
          <div class="modal-body">${cfg.body || ''}</div>
          ${cfg.foot ? `<div class="modal-foot">${cfg.foot}</div>` : ''}`;
        box.querySelector('.modal-close').onclick = () => this.closeDialogueByEsc() || this.closeModal();
        if (cfg.id === 'dialogue' && this.dialog) {
          const cv = box.querySelector('#dlg-avatar-cv');
          if (cv) SD.mapCast.portrait(cv, this.dialog.pointId);
        }
      }
      if (isRight) this.repositionDockBox();
      if (cfg.onMount) cfg.onMount(box);
      if (isRight) this.repositionDockBox();
      if (!isRight && isDock) {
        this.repositionDockBox();
        requestAnimationFrame(() => {
          if (overlay.classList.contains('dock-bottom')) { this.repositionDockBox(); this.updateBannerOffset(true); }
        });
      }
    }

    bindCloseBtns(box) {
      box.querySelectorAll('[data-close]').forEach(b => b.onclick = () => this.closeModal());
    }

    // ---------- 背包 ----------
    openBag() {
      if (!SD.state.data) return;
      const bag = SD.state.currentBagMerged();
      const ids = Object.keys(bag).filter(id => bag[id] > 0);
      if (!ids.includes(this.bagSelected)) this.bagSelected = ids[0] || null;
      const cards = ids.length ? ids.map(id => {
        const it = SD.ITEMS[id];
        return `<div class="bag-card ${this.bagSelected === id ? 'selected' : ''}" data-id="${id}">
          <canvas data-item="${id}" width="76" height="76"></canvas>
          <b>${SD.esc(it.name)}</b>
          <span style="font-size:11px;color:#7A644A;">${SD.esc(it.cat)} ${bag[id] > 1 ? '×' + bag[id] : ''}</span>
        </div>`;
      }).join('') : '<div style="color:#7A644A;padding:20px;font-size:13px;">背包空空如也。在地图上踩到散落的小物件会自动拾取。</div>';

      let detail = '';
      if (this.bagSelected) {
        const it = SD.ITEMS[this.bagSelected];
        const cd = SD.CODEX.find(c => c.itemId === this.bagSelected);
        const st = cd ? SD.state.codexStatus(cd) : { deep: false };
        detail = `<div class="item-desc-box">
          <b style="font-size:15px;">${SD.esc(it.name)}</b>
          <div class="item-usage-tags"><span class="tag">${SD.esc(it.cat)}</span><span class="tag tag-gold">${this.usageLabel(it.usage)}</span><span class="tag">${it.persist ? '跨图保留' : '仅当前地图保留'}</span></div>
          <p style="font-size:13px;line-height:1.7;margin:6px 0;">${SD.esc(it.desc)}</p>
          ${st.deep && cd ? `<div class="detail-deep" style="margin-top:6px;">${SD.esc(cd.deepBody)}</div>` : `<div style="margin-top:8px;font-size:12px;color:#7A644A;">点「仔细端详」可以记下它的来历（同时解锁器物录深档）。</div>`}
          <div class="row gap-8" style="margin-top:10px;flex-wrap:wrap;">
            <button class="btn btn-sm" id="btn-inspect-deep">仔细端详</button>
            <button class="btn btn-sm" id="btn-to-quick">放进快捷位</button>
          </div>
        </div>`;
      }
      this.openModal({
        id: 'bag',
        cls: 'modal-lg',
        title: `随身背包 · ${SD.esc(SD.state.data.playerName)}`,
        sub: '走上去自动拾取。出示不消耗物品，交付才会交出去。',
        body: `<div class="bag-grid">${cards}</div>${detail}`,
        foot: `<button class="btn" data-close="1">返回</button>`,
        onMount: (box) => {
          box.querySelectorAll('canvas[data-item]').forEach(cv => {
            SD.mapCast.equipmentIcon(cv, cv.dataset.item);
          });
          box.querySelectorAll('.bag-card').forEach(c => c.onclick = () => { this.bagSelected = c.dataset.id; this.popTopSilent(); this.openBag(); });
          this.bindCloseBtns(box);
          const b1 = box.querySelector('#btn-inspect-deep');
          if (b1) b1.onclick = () => { SD.state.inspectItemDeep(this.bagSelected); SD.audio.play('page'); this.popTopSilent(); this.openBag(); };
          const b2 = box.querySelector('#btn-to-quick');
          if (b2) b2.onclick = () => {
            const qs = SD.state.data.quickSlots;
            const idx = qs.indexOf(null);
            if (idx >= 0 && idx < 5) qs[idx] = this.bagSelected; else qs[0] = this.bagSelected;
            SD.state.save(); this.refreshHUD();
            SD.toast('已放入快捷位。', 'good');
          };
        },
      });
    }

    // ---------- 衣橱 ----------
    openWardrobe() {
      // 主页没有存档时仅预览，不把临时穿搭写进游戏状态。
      const previewOnly = !SD.state.data;
      const d = SD.state.data || { outfitUnlocks: { cloak_gray: true }, equipped: { cloak: 'cloak_gray' } };
      const slots = [['cloak', '斗篷'], ['hat', '头饰'], ['accessory', '配饰']];
      const subtitle = () => previewOnly ? '预览模式（开始游戏后可解锁更多装扮）'
        : `当前穿着：${SD.OUTFITS[d.equipped.cloak].name} · 印记类装扮会影响点位判定`;
      const cards = () => Object.entries(SD.OUTFITS).filter(([, o]) => o.slot === this.wardrobeTab).map(([id, o]) => {
        const unlocked = !!d.outfitUnlocks[id];
        return `<div class="outfit-card ${unlocked ? '' : 'locked'}" data-oid="${id}">
          <canvas data-outfit="${id}" width="96" height="96"></canvas>
          <div class="outfit-card-body">
            <div class="outfit-card-title">
              <span>${SD.esc(o.name)}</span>
              ${o.isMark ? '<span class="tag tag-purple">印记类</span>' : '<span class="tag">装饰类</span>'}
              <span class="tag tag-green hidden">穿戴中</span>
            </div>
            <div style="color:#3A2E1F;margin:3px 0;">${SD.esc(o.affects)}</div>
            <div>获得：${SD.esc(o.unlock)}</div>
            ${!unlocked ? '<div style="color:#A63A2B;margin-top:2px;">🔒 尚未解锁</div>' : ''}
          </div>
        </div>`;
      }).join('');

      this.openModal({
        id: 'wardrobe',
        cls: 'modal-lg wardrobe-box',
        title: '角色衣橱',
        sub: SD.esc(subtitle()),
        body: `<div class="tabs">
            ${slots.map(([k, n]) => `<button class="tab-btn ${this.wardrobeTab === k ? 'active' : ''}" data-wtab="${k}">${n}（${Object.keys(SD.OUTFITS).filter(id => SD.OUTFITS[id].slot === k && d.outfitUnlocks[id]).length}/${Object.values(SD.OUTFITS).filter(o => o.slot === k).length}）</button>`).join('')}
          </div>
          <div class="wardrobe-layout">
            <div class="wardrobe-preview">
              <canvas id="wd-hero" width="384" height="576"></canvas>
              <div class="wardrobe-name">${SD.esc(d.playerName)}</div>
              <div class="wardrobe-actions row gap-8">
                <button class="btn btn-sm" id="btn-wd-dir" title="切换正面与背影立绘">背影</button>
                <button class="btn btn-sm" id="btn-uneq-hat" data-unequip="hat">不戴头饰</button>
                <button class="btn btn-sm" id="btn-uneq-acc" data-unequip="accessory">摘下配饰</button>
              </div>
            </div>
            <div class="wardrobe-list" role="region" aria-label="服饰列表" tabindex="0"></div>
          </div>`,
        foot: `<button class="btn btn-gold" data-close="1">返回</button>`,
        onMount: (box) => {
          const list = box.querySelector('.wardrobe-list');
          const updateWorn = () => {
            list.querySelectorAll('[data-oid]').forEach(card => {
              const worn = card.dataset.oid === d.equipped[this.wardrobeTab];
              card.classList.toggle('worn', worn);
              card.querySelector('.tag-green').classList.toggle('hidden', !worn);
            });
          };
          let previewDir = 'down';
          const dirBtn = box.querySelector('#btn-wd-dir');
          if (dirBtn) dirBtn.onclick = () => {
            previewDir = previewDir === 'down' ? 'up' : 'down';
            dirBtn.textContent = previewDir === 'down' ? '背影' : '正面';
            drawHero();
          };
          const drawHero = () => {
            box.querySelector('.modal-head .sub').textContent = subtitle();
            box.querySelectorAll('[data-unequip]').forEach(btn => {
              btn.classList.toggle('hidden', !d.equipped[btn.dataset.unequip]);
            });
            const cv = box.querySelector('#wd-hero');
            const cx = cv.getContext('2d');
            cx.imageSmoothingEnabled = true;
            cx.imageSmoothingQuality = 'high';
            cx.clearRect(0, 0, 384, 576);
            // 高分辨率油画立绘按预览区的可用高度等比缩放。
            const hd = SD.art.drawHeroHD(d.equipped, previewDir, 0, 12);
            cx.drawImage(hd, 0, 0);
          };
          if (SD.art.preloadHeroHD) SD.art.preloadHeroHD().then(() => { if (box.isConnected && box.querySelector('#wd-hero')) drawHero(); });
          const showCategory = () => {
            box.querySelectorAll('[data-wtab]').forEach(btn => btn.classList.toggle('active', btn.dataset.wtab === this.wardrobeTab));
            list.innerHTML = cards();
            list.scrollTop = 0;
            list.querySelectorAll('canvas[data-outfit]').forEach(cv => {
              SD.mapCast.equipmentIcon(cv, cv.dataset.outfit);
            });
            updateWorn();
          };
          // 换装只更新立绘和穿戴标记，右栏保留当前滚动位置。
          const refreshOutfit = () => {
            drawHero();
            updateWorn();
            SD.world.heroCache.clear();
            this.refreshHUD();
          };
          box.querySelectorAll('[data-wtab]').forEach(btn => {
            btn.onclick = () => {
              if (this.wardrobeTab === btn.dataset.wtab) return;
              this.wardrobeTab = btn.dataset.wtab;
              showCategory();
            };
          });
          list.onclick = e => {
            const id = e.target.closest('[data-oid]')?.dataset.oid;
            if (previewOnly || !id) return;
            if (!SD.state.wearOutfit(id)) { SD.toast('这件行装还未解锁。解锁条件写在卡片上。', 'warn'); return; }
            SD.audio.play('click');
            refreshOutfit();
          };
          box.querySelectorAll('[data-unequip]').forEach(btn => {
            btn.onclick = () => {
              if (previewOnly) return;
              d.equipped[btn.dataset.unequip] = null;
              SD.state.save();
              refreshOutfit();
            };
          });
          drawHero();
          showCategory();
          this.bindCloseBtns(box);
        },
      });
    }

    // ---------- 图鉴 ----------
    openCodex(from = 'title') {
      if (!SD.state.data) {
        // 未开局也允许看图鉴，只是全部灰影
        SD.state.load();
      }
      if (!SD.state.data) {
        // 构造临时空状态供只读图鉴展示
        SD.state.data = this.emptyCodexState();
        this.renderCodexModal(from, true);
        return;
      }
      this.renderCodexModal(from, false);
    }
    emptyCodexState() {
      return { currentMap: 1, persistBag: {}, mapBags: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} }, flags: {}, outfitUnlocks: { cloak_gray: true }, equipped: {}, achievements: {}, codexDeep: {}, hiddenClues: [], hiddenRoomsFound: [], mapStats: {}, mainStats: {} };
    }

    drawCodexCanvas(cv, entry, lit) {
      cv.width = 144; cv.height = 144;
      if (entry.cat === '人物志') {
        SD.mapCast.portrait(cv, SD.NPC_PT[entry.id], { silhouette: !lit });
      } else {
        SD.mapCast.codexIcon(cv, entry, !lit, SD.state.data.flags);
      }
    }

    codexListHTML(list) {
      return list.map(e => {
        const st = SD.state.codexStatus(e);
        return `<div class="list-item ${st.light ? '' : 'locked'}" data-cid="${e.id}">
          <canvas data-cid-icon="${e.id}" data-lit="${st.light ? 1 : 0}"></canvas>
          <div style="flex:1">
            <div>${st.light ? SD.esc(e.name) : '？？？'}</div>
            <div style="font-size:10px;color:#8B7355;">${SD.esc(e.mapTag)} · ${st.deep ? '深档已开' : st.light ? '浅档' : '未点亮'}</div>
          </div>
          ${st.deep ? '<span style="color:#C9A227;font-weight:bold;">◆</span>' : ''}
        </div>`;
      }).join('');
    }

    codexDetailHTML(sel) {
      if (!sel) return '<div class="detail-text">当前分类在这张地图中没有条目，请切换分类或地图。</div>';
      const st = SD.state.codexStatus(sel);
      const relatedHTML = (sel.related || []).map(rid => {
        const re = SD.CODEX.find(x => x.id === rid);
        if (!re) return '';
        const rst = SD.state.codexStatus(re);
        return `<button class="btn btn-sm" data-jump="${rid}">${rst.light ? SD.esc(re.name) : '？？？'}</button>`;
      }).join('');
      return `
        <div class="row gap-12" style="align-items:flex-start;">
          <canvas id="cd-big-icon" width="64" height="64" style="width:64px;height:64px;background:#F3E8CF;border:2px solid #8B6B4A;border-radius:4px;"></canvas>
          <div>
            <h3>${st.light ? SD.esc(sel.name) : '？？？'}</h3>
            <div class="detail-sub">编号 ${sel.id} · ${SD.esc(sel.mapTag)} · ${st.deep ? '◆ 深档已解锁' : st.light ? '浅档（初见记录）' : '尚未点亮'}</div>
          </div>
        </div>
        ${st.light ? `
          <div style="font-style:italic;color:#6E5538;margin:8px 0;">「${SD.esc(sel.summary)}」</div>
          <p class="detail-text">${SD.esc(sel.body)}</p>
          ${st.deep ? `<div class="detail-deep"><b>深档 · 来历与动机</b><br/>${SD.esc(sel.deepBody)}</div>` : `
            <div class="deep-locked">
              <b>深档 · 尚未解锁</b><br/>
              ${sel.cat === '行装录' ? '满足「出示、交付、穿戴或仔细端详」等条件后解锁深档；点背包里的「仔细端详」也可以。' : sel.cat === '器物录' ? '多与这件装置互动，解开它背后的机关后解锁深档。' : '继续与TA对话、完成TA的考验、交付TA牵挂的东西或听完TA的往事，即可解锁深档。'}
            </div>`}
        ` : `
          <p class="detail-text" style="color:#7D6A50;">尚未收录。${sel.hidden ? '这是一条隐秘的人物/线索，藏在地图不显眼的地方……' : '前往「' + SD.esc(sel.mapTag) + '」探索、与它交谈或拾取它，即可点亮。'}</p>
        `}
        ${relatedHTML ? `<div style="margin-top:16px;"><div style="font-size:12px;color:#7A644A;margin-bottom:6px;">关联条目（点击跳转）</div><div class="row gap-8" style="flex-wrap:wrap;">${relatedHTML}</div></div>` : ''}
      `;
    }

    renderCodexModal(from, tempState = false) {
      const sum = SD.state.unlockAllCodexTypesSummary();
      const catTabs = [['人物志', `人物志 ${sum['人物志'].light}/25`], ['器物录', `器物录 ${sum['器物录'].light}/22`], ['行装录', `行装录 ${sum['行装录'].light}/30`]];
      this.openModal({
        id: 'codex',
        cls: 'modal-lg codex-box',
        title: '圣所图鉴',
        sub: `浅档点亮 ${sum['人物志'].light + sum['器物录'].light + sum['行装录'].light}/77 · 人物志 25 · 器物录 22 · 行装录 30（K 键打开）`,
        body: `
          <div class="tabs">${catTabs.map(([k, label]) => `<button class="tab-btn ${this.codexTab === k ? 'active' : ''}" data-ctab="${k}">${label}</button>`).join('')}</div>
          <div class="filter-row">筛选地图：<select id="codex-filter">
            ${['all', '低语谷', '誓门前庭', '雾语林地', '缄默地窟', '霜语冰窖', '寂声祭坛'].map(m => `<option value="${m}" ${this.codexFilter === m ? 'selected' : ''}>${m === 'all' ? '全部' : m}</option>`).join('')}
          </select><span id="codex-count" style="color:#7A644A;"></span></div>
          <div class="split-layout">
            <div class="list-pane" role="region" aria-label="图鉴条目" tabindex="0"></div>
            <div class="detail-pane" role="region" aria-label="条目详情" tabindex="0"></div>
          </div>`,
        foot: `<button class="btn btn-gold" data-close="1">返回</button>`,
        onMount: (box) => {
          const left = box.querySelector('.list-pane');
          const right = box.querySelector('.detail-pane');
          const tabs = box.querySelectorAll('[data-ctab]');
          const filter = box.querySelector('#codex-filter');

          // 切换条目只更新右栏，避免重建弹窗让左栏跳回开头。
          const selectEntry = (entry) => {
            this.codexSelected = entry?.id ?? null;
            left.querySelectorAll('[data-cid]').forEach(row => row.classList.toggle('active', row.dataset.cid === this.codexSelected));
            right.innerHTML = this.codexDetailHTML(entry);
            right.scrollTop = 0;
            if (entry) this.drawCodexCanvas(right.querySelector('#cd-big-icon'), entry, SD.state.codexStatus(entry).light);
          };
          const showList = (selectedId) => {
            const list = SD.CODEX.filter(e => e.cat === this.codexTab && (this.codexFilter === 'all' || e.mapTag === this.codexFilter));
            tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.ctab === this.codexTab));
            filter.value = this.codexFilter;
            box.querySelector('#codex-count').textContent = `共 ${list.length} 条`;
            left.innerHTML = this.codexListHTML(list);
            left.scrollTop = 0;
            left.querySelectorAll('canvas[data-cid-icon]').forEach((cv, i) => {
              this.drawCodexCanvas(cv, list[i], cv.dataset.lit === '1');
            });
            selectEntry(list.find(e => e.id === selectedId) || list[0]);
            if (selectedId) left.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
          };
          left.onclick = ev => {
            const id = ev.target.closest('[data-cid]')?.dataset.cid;
            if (id && id !== this.codexSelected) selectEntry(SD.CODEX.find(e => e.id === id));
          };
          right.onclick = ev => {
            const id = ev.target.closest('[data-jump]')?.dataset.jump;
            if (!id) return;
            const entry = SD.CODEX.find(e => e.id === id);
            if (!entry) return;
            this.codexTab = entry.cat;
            this.codexFilter = 'all';
            showList(id);
          };
          tabs.forEach(tab => tab.onclick = () => {
            if (this.codexTab === tab.dataset.ctab) return;
            this.codexTab = tab.dataset.ctab;
            showList();
          });
          filter.onchange = () => { this.codexFilter = filter.value; showList(); };
          showList(this.codexSelected);
          this.bindCloseBtns(box);
        },
        onClose: () => { if (tempState) { SD.state.data = null; } },
      });
    }

    openLedger() {
      SD.journal.open(this);
    }


    // ---------- 成就 ----------
    openAchievements(from = 'title') {
      if (!SD.state.data) SD.state.load();
      if (!SD.state.data) { SD.toast('还没有建立存档，先开始旅程解锁成就吧。', 'warn'); return; }
      const cats = ['全部', '进程', '交付', '表达', '探索', '剧情', '结局', '收藏', '元'];
      const list = SD.ACHIEVEMENTS.filter(a => this.achTab === '全部' || a.cat === this.achTab);
      const body = (this.achTab === '全部' ? cats.slice(1) : [this.achTab]).map(cat => {
        const items = SD.ACHIEVEMENTS.filter(a => a.cat === cat);
        const got = items.filter(a => SD.state.data.achievements[a.id]).length;
        return `<div class="ach-cat">
          <div class="ach-cat-head"><span>${cat}（${got}/${items.length}）</span><div class="bar-track" style="width:140px;flex:none;"><div class="bar-fill" style="width:${got / items.length * 100}%"></div></div></div>
          <div class="ach-grid">${items.map(a => {
            const u = SD.state.data.achievements[a.id];
            const cls = u ? 'unlocked' : a.hidden ? 'locked-hidden' : '';
            return `<div class="ach-card ${cls}">
              <div class="ach-title"><span>${u ? SD.esc(a.name) : a.hidden ? '？？？' : SD.esc(a.name)}</span><span>${u ? '🏅' : '🔒'}</span></div>
              <div>${!u && a.hidden ? '隐藏成就——继续探索，条件达成时自会揭晓。' : SD.esc(a.desc)}</div>
              ${u ? `<div class="ach-time">达成于 ${new Date(u.time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${(SD.MAPS[u.map - 1] || {}).name || ''}</div>` : ''}
            </div>`;
          }).join('')}</div>
        </div>`;
      }).join('');

      this.openModal({
        id: 'achievements',
        cls: 'modal-lg',
        title: `成就录 · ${Object.keys(SD.state.data.achievements).length} / 40`,
        sub: 'L 键打开 · 八个类别，18 条隐藏成就',
        body: `<div class="tabs">${cats.map(c => `<button class="tab-btn ${this.achTab === c ? 'active' : ''}" data-atab="${c}">${c}</button>`).join('')}</div>${body}`,
        foot: `<button class="btn btn-gold" data-close="1">返回</button>`,
        onMount: (box) => {
          box.querySelectorAll('[data-atab]').forEach(b => b.onclick = () => { this.achTab = b.dataset.atab; this.popTopSilent(); this.openAchievements(from); });
          this.bindCloseBtns(box);
        },
      });
    }

    // ---------- 设置与说明 ----------
    openSettings() {
      this.openModal({
        id: 'settings',
        title: '设置',
        sub: '音量与判定选项会自动保存',
        body: `
          <div class="settings-row"><span>背景音乐音量</span><input type="range" id="set-bgm" min="0" max="100" value="${this.settings.bgm}"><b id="set-bgm-val">${this.settings.bgm}</b></div>
          <div class="settings-row"><span>音效音量</span><input type="range" id="set-sfx" min="0" max="100" value="${this.settings.sfx}"><b id="set-sfx-val">${this.settings.sfx}</b></div>
          <div class="settings-row"><span>全部静音</span><input type="checkbox" id="set-mute" ${this.settings.muted ? 'checked' : ''}></div>
          <div class="settings-row"><span>角色说话声线（关闭后仍保留打字机音）</span><input type="checkbox" id="set-voice" ${this.settings.voice !== false ? 'checked' : ''}></div>
          <div class="settings-row"><span>判定方式<br/><small style="color:#705438;">未配置 API Key 时自动走内置语义规则，断网也能通关</small></span>
            <select id="set-judge-mode" style="padding:6px;border:1px solid #8B6B4A;border-radius:3px;">
              <option value="auto" ${!this.settings.localJudge ? 'selected' : ''}>仅使用大模型</option>
              <option value="local" ${this.settings.localJudge ? 'selected' : ''}>手动切换到离线规则</option>
            </select>
          </div>
          ${SD.state.data ? `
          <div class="settings-row"><span>旅人的名字（当前：${SD.esc(SD.state.data.playerName)}）</span>
            <div class="row gap-8"><input type="text" id="set-pname" maxlength="10" value="${SD.esc(SD.state.data.playerName)}" style="width:130px;padding:6px;border:1px solid #8B6B4A;border-radius:3px;" /><button class="btn btn-sm" id="btn-rename">改名</button></div>
          </div>` : ''}
          <div class="settings-row"><span>模型服务状态</span><span id="api-status-text" style="font-size:12px;color:#7A644A;">检测中…</span></div>
          <div class="api-panel">
            <div class="api-panel-head">
              <b>接入你自己的大模型 API（可选）</b>
              <span class="api-badge" id="api-local-badge"></span>
            </div>
            <p class="api-hint">大模型负责联网模式下的回答、追问和语义判定。服务不可用时等待重试。浏览器填写的 Key 只在本浏览器保存，留空时使用代理配置。</p>
            <div class="api-grid">
              <label class="api-label">服务商预设</label>
              <select id="set-api-preset" class="api-input">
                <option value="deepseek">DeepSeek</option>
                <option value="openai">OpenAI</option>
                <option value="custom">自定义（OpenAI 兼容接口）</option>
              </select>
              <label class="api-label" for="set-api-url">接口地址 Base URL</label>
              <input id="set-api-url" class="api-input" type="text" placeholder="https://api.deepseek.com" autocomplete="off" spellcheck="false" />
              <label class="api-label" for="set-api-key">API Key</label>
              <div class="api-key-row">
                <input id="set-api-key" class="api-input" type="password" placeholder="sk-..." autocomplete="off" spellcheck="false" />
                <button class="btn btn-sm" type="button" id="btn-toggle-key">显示</button>
              </div>
              <label class="api-label" for="set-api-model">模型名称</label>
              <input id="set-api-model" class="api-input" type="text" placeholder="deepseek-chat" autocomplete="off" spellcheck="false" />
            </div>
            <div class="api-btn-row">
              <button class="btn btn-gold btn-sm" type="button" id="btn-save-api">保存配置</button>
              <button class="btn btn-sm" type="button" id="btn-test-api">测试连接</button>
              <button class="btn btn-sm" type="button" id="btn-clear-api">清除已存 Key</button>
            </div>
            <div class="api-test-result" id="api-test-result"></div>
          </div>
          <details class="bgm-credits-box">
            <summary>配乐版权与修改说明（CC BY 4.0 · Kevin MacLeod）</summary>
            <div class="bgm-credits-body">
              <p style="margin:4px 0 8px;">剧情与主页配乐均选自 Kevin MacLeod（incompetech.com）的作品，依 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">知识共享署名 4.0 国际许可协议（CC BY 4.0）</a> 使用。<strong>修改说明：</strong>各曲均从原曲中节选氛围契合的段落（主页《Long Road Ahead》取其 97 秒起的凯旋合唱与铜管高潮段），并做了 4 秒无缝循环交叉淡化与统一响度母带（-15.5 LUFS、真峰值 -1.5 dBTP）处理；不同镜头之间以约 1 秒音量淡入淡出切换。</p>
              ${Object.entries((SD.STORY_BGM && SD.STORY_BGM.tracks) || {}).map(([, tr]) => `<div class="bgm-credit-item"><a href="${tr.url}" target="_blank" rel="noopener">《${SD.esc(tr.title)}》</a> · Kevin MacLeod · <span style="color:#5B4A36;">${SD.esc(tr.mood || '')}</span></div>`).join('')}
            </div>
          </details>
          <div class="settings-row" style="border-bottom:none;"><span>清除存档与图鉴</span><button class="btn btn-danger btn-sm" id="btn-clear-save">清除本地存档</button></div>
          <div style="margin-top:14px;font-size:11px;color:#7D6A50;">寂静之所 Silent Sanctum · v${SD.VERSION} · 存档键 ${SD.SAVE_KEY}（schema v1）</div>`,
        foot: `<button class="btn btn-gold" data-close="1">保存并返回</button>`,
        onMount: (box) => {
          const LC = SD.llmClient;
          if (LC) {
            const presetEl = box.querySelector('#set-api-preset');
            const urlEl = box.querySelector('#set-api-url');
            const keyEl = box.querySelector('#set-api-key');
            const modelEl = box.querySelector('#set-api-model');
            const badge = box.querySelector('#api-local-badge');
            const resEl = box.querySelector('#api-test-result');
            const saved = LC.loadConfig();
            const detectPreset = () => {
              if (presetEl.dataset.touched === '1') return presetEl.value;
              const url = String(saved.baseUrl || '').trim();
              if (!url) return 'deepseek';
              if (url.includes('deepseek')) return 'deepseek';
              if (url.includes('openai.com')) return 'openai';
              return 'custom';
            };
            const initialPreset = detectPreset();
            presetEl.value = initialPreset;
            urlEl.value = saved.baseUrl || LC.PRESETS[initialPreset].baseUrl || LC.PRESETS.deepseek.baseUrl;
            modelEl.value = saved.model || LC.PRESETS[initialPreset].model || LC.PRESETS.deepseek.model;
            keyEl.value = saved.apiKey || '';
            const refreshBadge = () => {
              const c = LC.loadConfig();
              badge.textContent = c.apiKey ? `浏览器已存 Key（模型：${c.model || '默认'}）` : '当前未在浏览器填写 Key';
            };
            refreshBadge();
            presetEl.onchange = () => {
              presetEl.dataset.touched = '1';
              const p = LC.PRESETS[presetEl.value] || LC.PRESETS.custom;
              if (presetEl.value !== 'custom') {
                urlEl.value = p.baseUrl;
                modelEl.value = p.model;
              }
            };
            box.querySelector('#btn-toggle-key').onclick = (e) => {
              const show = keyEl.type === 'password';
              keyEl.type = show ? 'text' : 'password';
              e.target.textContent = show ? '隐藏' : '显示';
            };
            box.querySelector('#btn-save-api').onclick = () => {
              LC.saveConfig({
                preset: presetEl.value,
                baseUrl: urlEl.value.trim() || LC.PRESETS.deepseek.baseUrl,
                apiKey: keyEl.value.trim(),
                model: modelEl.value.trim() || LC.PRESETS.deepseek.model,
              });
              refreshBadge();
              resEl.className = 'api-test-result ok';
              resEl.textContent = keyEl.value.trim() ? '已保存到本浏览器，大模型模式将使用这套配置。' : '已保存。大模型模式将使用代理配置。';
              SD.toast('大模型配置已保存。', 'good');
            };
            box.querySelector('#btn-clear-api').onclick = () => {
              LC.clearConfig();
              keyEl.value = ''; urlEl.value = LC.PRESETS.deepseek.baseUrl; modelEl.value = LC.PRESETS.deepseek.model;
              presetEl.value = 'deepseek'; presetEl.dataset.touched = '';
              refreshBadge();
              resEl.className = 'api-test-result';
              resEl.textContent = '已清除浏览器的 API 配置。大模型模式将使用代理配置。';
            };
            box.querySelector('#btn-test-api').onclick = async (e) => {
              const btn = e.currentTarget;
              if (btn.disabled) return;
              btn.disabled = true; btn.textContent = '正在连接…';
              resEl.className = 'api-test-result';
              resEl.textContent = '正在向模型服务发送一条测试请求，请稍候…';
              const ctrl = new AbortController();
              const timer = setTimeout(() => ctrl.abort(), 14000);
              try {
                const r = await fetch('/api/llm-test', {
                  method: 'POST', headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(keyEl.value.trim() ? { api: { apiKey: keyEl.value.trim(), baseUrl: urlEl.value.trim(), model: modelEl.value.trim() } } : {}),
                  signal: ctrl.signal,
                });
                const j = await r.json();
                if (j.ok) {
                  resEl.className = 'api-test-result ok';
                  resEl.textContent = `连接成功！模型 ${j.model || modelEl.value}，耗时 ${j.latencyMs} ms。`;
                } else {
                  resEl.className = 'api-test-result err';
                  resEl.textContent = `连接失败：${j.error || '未知错误'}。请检查地址、模型名、Key 及网络代理服务。`;
                }
              } catch (err) {
                resEl.className = 'api-test-result err';
                resEl.textContent = err.name === 'AbortError' ? '连接超时（14 秒无响应）。请确认地址与网络可达。' : '无法连接本地代理服务 server.js。请用 node server.js 启动游戏后再测试。';
              } finally {
                clearTimeout(timer);
                btn.disabled = false; btn.textContent = '测试连接';
              }
            };
          }
          box.querySelector('#set-bgm').oninput = e => { this.settings.bgm = +e.target.value; box.querySelector('#set-bgm-val').textContent = e.target.value; this.saveSettings(); };
          box.querySelector('#set-sfx').oninput = e => { this.settings.sfx = +e.target.value; box.querySelector('#set-sfx-val').textContent = e.target.value; this.saveSettings(); SD.audio.play('click'); };
          box.querySelector('#set-mute').onchange = e => { this.settings.muted = e.target.checked; this.saveSettings(); };
          box.querySelector('#set-voice').onchange = e => { this.settings.voice = e.target.checked; this.saveSettings(); SD.audio.blip('spirit'); };
          box.querySelector('#set-judge-mode').onchange = e => { this.settings.localJudge = e.target.value === 'local'; this.saveSettings(); };
          const rn = box.querySelector('#btn-rename');
          if (rn) rn.onclick = () => {
            const v = (box.querySelector('#set-pname').value || '').trim().slice(0, 10);
            if (!v) return;
            SD.state.data.playerName = v; SD.state.save(); this.refreshHUD();
            if (this.screen === 'title') this.renderTitle();
            SD.toast(`从现在起，簿子上写的是「${v}」。`, 'good');
            this.closeModal(); this.openSettings();
          };
          const cs = box.querySelector('#btn-clear-save');
          cs.onclick = () => {
            if (!cs.dataset.confirm) {
              cs.dataset.confirm = '1'; cs.textContent = '再点一次确认清空（不可恢复）';
              setTimeout(() => { cs.dataset.confirm = ''; cs.textContent = '清除本地存档'; }, 4000);
              return;
            }
            SD.state.clearSave();
            this.settings; // 保留音量设置
            SD.toast('存档已清空。低语谷的故事回到了第一页。', 'info');
            this.closeModal();
            this.showScreen('title');
          };
          this.bindCloseBtns(box);
          fetch('/api/status').then(r => r.json()).then(j => {
            const el = box.querySelector('#api-status-text');
              if (el) el.textContent = SD.llmClient?.apiPayload() ? '使用已保存的浏览器配置 · 可测试连接'
                : j.llmConfigured ? `已读取代理配置（${j.model || '默认模型'}）` : '代理未配置 API Key';
          }).catch(() => {
            const el = box.querySelector('#api-status-text');
            if (el) el.textContent = '未连接模型代理服务';
          });
        },
      });
    }

    openHelp() {
      this.openModal({
        id: 'help',
        cls: 'modal-lg',
        title: '玩法说明 · 门听的是理由',
        sub: '这游戏没有剑与血条，你唯一的武器是把话说清楚',
        body: `
          <div class="help-section">
            <h4>走近了，听一听</h4>
            <div>用 <kbd>WASD</kbd> 或方向键移动，也可以点击地面。靠近人或物，按 <kbd>E</kbd> 交谈、调查，再按一次离开。也可以直接点击人或物。</div>
            <div>留意对方提到的人、地标和旧物。忘记听过的话，按 <kbd>J</kbd> 翻开旅人手记，或回去问问当事人。</div>
          </div>
          <div class="help-section">
            <h4>用自己的话回应</h4>
            <div>输入想说的话，按 Enter 送出。可以向人问路，也可以说出你的来意和理由。连续受挫时，可以自己决定是否打开「提示」。</div>
            <div>「出示」让对方看清信物，东西仍在背包里。「交付」会请你确认，只有对方收下才会消耗。</div>
          </div>
          <div class="help-section">
            <h4>旅途中的物件</h4>
            <div><kbd>B</kbd> 背包　<kbd>C</kbd> 衣橱　<kbd>K</kbd> 图鉴　<kbd>L</kbd> 成就</div>
            <div>在背包里设置快捷位，按对应数字键使用。交谈时数字键可以出示物品。旅程自动保存在当前浏览器中。</div>
          </div>`,
        foot: `<button class="btn btn-gold" data-close="1">明白了，出发吧</button>`,
        onMount: (box) => this.bindCloseBtns(box),
      });
    }

    openPauseMenu() {
      if (!SD.world.running) return;
      this.openModal({
        id: 'pause',
        title: '稍事停顿',
        sub: '深呼吸。想清楚再说，门不会催你。',
        body: `<div class="row" style="flex-direction:column;gap:10px;align-items:stretch;">
          <button class="btn" data-pact="resume">继续旅程</button>
          <button class="btn" data-pact="unstuck">回到安全位置</button>
          <div class="row gap-8"><button class="btn" style="flex:1" data-pact="bag">背包 (B)</button><button class="btn" style="flex:1" data-pact="wardrobe">衣橱 (C)</button></div>
          <div class="row gap-8"><button class="btn" style="flex:1" data-pact="codex">图鉴 (K)</button><button class="btn" style="flex:1" data-pact="ach">成就 (L)</button></div>
          <button class="btn" data-pact="help">玩法说明</button>
          <button class="btn" data-pact="settings">设置</button>
          <button class="btn" data-pact="mapselect">返回地图选择</button>
          <button class="btn" data-pact="title">保存并回到主页</button>
        </div>`,
        onMount: (box) => {
          box.querySelectorAll('[data-pact]').forEach(b => b.onclick = () => {
            const a = b.dataset.pact;
            if (a === 'resume') { this.closeModal(); return; }
            if (a === 'unstuck') { this.closeAllModals(); SD.world.forceSafeSpot(); return; }
            if (a === 'bag') { this.openBag(); return; }
            if (a === 'wardrobe') { this.openWardrobe('play'); return; }
            if (a === 'codex') { this.openCodex('play'); return; }
            if (a === 'ach') { this.openAchievements('play'); return; }
            if (a === 'help') { this.openHelp(); return; }
            if (a === 'settings') { this.openSettings(); return; }
            if (a === 'mapselect') { this.showMapSelect(); return; }
            if (a === 'title') { SD.state.save(); this.closeAllModals(); this.showScreen('title'); return; }
          });
        },
      });
    }
  }

  SD.UI = UI;
})();
