/* 替我闯关（代打器）
 * 不直接改通关标记或塞结局，而是调用游戏真实的对话提交、交付抽屉、环境机关与出口判定，
 * 让衣橱、图鉴、成就、隐藏收束与 localStorage 存档全部自然解锁。
 */
(function () {
  const SD = window.SD = window.SD || {};
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const CN = ['一', '二', '三', '四', '五'];
  const speeds = [0.5, 1, 2, 4];
  const stopped = Symbol('代打已停止');

  const A = {
    running: false,
    stopRequested: false,
    pace: 360,
    speed: 1,
    currentLabel: '',

    speedControls() {
      return '<div class="auto-speed" role="group" aria-label="代打速度">' +
        '<span>速度</span>' + speeds.map(speed =>
          '<button class="auto-speed-btn" type="button" data-auto-speed="' + speed +
          '" aria-pressed="' + (speed === this.speed) + '">' + speed + '×</button>'
        ).join('') + '</div>';
    },

    bindSpeedControls(root) {
      root.querySelectorAll('[data-auto-speed]').forEach(button => {
        button.onclick = () => {
          this.speed = Number(button.dataset.autoSpeed);
          document.querySelectorAll('[data-auto-speed]').forEach(control => {
            control.setAttribute('aria-pressed', String(Number(control.dataset.autoSpeed) === this.speed));
          });
        };
      });
    },

    async waitStep(ms = this.pace, scaled = true) {
      let remaining = ms;
      while (!this.stopRequested && remaining > 0) {
        const rate = scaled ? this.speed : 1;
        const start = performance.now();
        await sleep(Math.min(70, remaining / rate));
        remaining -= (performance.now() - start) * rate;
      }
      if (this.stopRequested) throw stopped;
    },

    // ---------------- 入口面板（底部抽屉，不遮挡画面） ----------------
    openMenu() {
      const ui = SD.ui;
      if (ui.screen !== 'play' || !SD.world.running) return;
      if (this.running) {
        SD.toast('旅人正在替你赶路，若想停下手边的操作请点进度条上的「停一下」。', 'info', 3000);
        return;
      }
      const curMi = SD.world.map.index;
      const bc = document.getElementById('banner-container');
      if (bc) bc.innerHTML = ''; // 清掉开菜单前的旧通知，让面板干干净净
      const body = `
        <p class="detail-text" style="margin-bottom:10px;">不想一句一句斟酌对白、跑腿交物了？没关系。我会替你靠近他们，把该说的话好好说完，把该还的东西交到手里。拿到的衣裳、听来的往事都会归进你的衣橱与图鉴，存档也会替你收好。</p>
        ${this.speedControls()}
        <div class="auto-opt-list">
            <button class="auto-opt-card" id="btn-auto-current">
              <b>只替我过这一层</b>
              <span>自动完成「第${CN[curMi - 1]}层 · ${SD.MAPS[curMi - 1].name}」主线并走到出口，过关后停下交给你。</span>
            </button>
            <button class="auto-opt-card gold" id="btn-auto-rest">
              <b>从这里替我走到结局</b>
              <span>从当前第 ${curMi} 层一路代打到第五层终局，自动触发真结局（含隐秘线索收束）。</span>
            </button>
        </div>
        <div class="auto-menu-tip">代打过程中画面下方会有一行小字报告进展，随时可以点「停一下」接回自己玩。</div>`;
      ui.openModal({
        id: 'auto-play-menu',
        title: '替我闯关',
        sub: '你歇一会儿，路我来走',
        dock: true,
        body,
        foot: `<button class="btn" data-close="1">还是我自己走走</button>`,
        onMount: (box) => {
          ui.bindCloseBtns(box);
          this.bindSpeedControls(box);
          const bind = (id, scope, mi) => {
            const el = box.querySelector(id);
            if (el) el.onclick = () => { SD.audio.init(); this.run(scope, mi); };
          };
          bind('#btn-auto-current', 'current', curMi);
          bind('#btn-auto-rest', 'rest', curMi);
        },
      });
    },

    stop() {
      if (!this.running) return;
      this.stopRequested = true;
      this.status('正在收住脚步，把剩下的路交还给你…');
    },

    status(text) {
      this.currentLabel = text || '';
      let bar = document.getElementById('autoplay-bar');
      if (!this.running) {
        if (bar) bar.remove();
        if (SD.ui && SD.ui.updateBannerOffset) SD.ui.updateBannerOffset(document.body.classList.contains('dock-open'));
        return;
      }
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'autoplay-bar';
        bar.className = 'autoplay-bar';
        bar.innerHTML = `<span class="auto-pulse"></span><span class="auto-bar-text"></span>${this.speedControls()}<button id="btn-autoplay-stop" class="auto-stop-btn" type="button">停一下</button>`;
        document.body.appendChild(bar);
        this.bindSpeedControls(bar);
        bar.querySelector('#btn-autoplay-stop').onclick = (e) => { e.stopPropagation(); this.stop(); };
      }
      bar.querySelector('.auto-bar-text').textContent = this.currentLabel || '正在替你赶路…';
      // 让状态条水平居中于舞台画布上方，不挡右侧栏与小地图
      const stage = document.querySelector('.stage-wrap');
      if (stage && SD.ui.screen === 'play') {
        const r = stage.getBoundingClientRect();
        bar.style.left = Math.round(r.left + r.width / 2) + 'px';
      } else {
        bar.style.left = '50%';
      }
      bar.style.bottom = (document.body.classList.contains('dock-open') ? 24 : 16) + 'px';
      if (SD.ui && SD.ui.updateBannerOffset) SD.ui.updateBannerOffset(document.body.classList.contains('dock-open'));
    },

    // ---------------- 主流程 ----------------
    // 若前一次代打正在收尾（例如刚点过「停一下」），自动等它彻底停下后再开始，不报错也不重叠执行
    async run(scope, fromMap) {
      if (this._task) {
        this.stopRequested = true;
        try { await this._task; } catch (_) { /* 忽略上一次收尾异常 */ }
      }
      if (this.running) return { ok: false, reason: 'already running' };
      this._task = this._runMain(scope, fromMap);
      try { return await this._task; } finally { this._task = null; }
    },

    async _runMain(scope, fromMap) {
      if (this.running) return { ok: false, reason: 'already running' };
      if (!SD.state.data) return { ok: false, reason: 'no save' };
      this.running = true;
      this.stopRequested = false;
      const ui = SD.ui, st = SD.state;
      SD.world.closedAutoId = '__auto__';

      let list = [];
      const cur = (ui.screen === 'play' && SD.world.map) ? SD.world.map.index : (fromMap || 1);
      const target = fromMap || cur;
      if (scope === 'current') list = [target];
      else if (scope === 'all') list = [target, target + 1, target + 2, target + 3, target + 4].filter(n => n >= 1 && n <= 5);
      else list = [];
      if (scope === 'rest') { for (let m = target; m <= 5; m++) list.push(m); }

      const result = { ok: false, cleared: [], scope, stopped: false };
      try {
        ui.closeAllModals();
        for (let i = 0; i < list.length; i++) {
          if (this.stopRequested) { result.stopped = true; break; }
          const mi = list[i];
          // 连续代打时若某层早已通关，直接前往下一层，不重复刷已过的门
          if (scope !== 'current' && mi < 5 && st.data.clearedMaps[mi]) {
            this.status(`第${CN[mi - 1]}层已经走过了，直接替你推开下一层的门…`);
            ui.closeAllModals();
            if (ui.screen !== 'play' || st.data.currentMap !== mi + 1 || !SD.world.map || SD.world.map.index !== mi + 1) {
              ui.startMapNow(mi + 1);
              await this.waitStep(300);
            }
            continue;
          }
          this.status(`正在前往第${CN[mi - 1]}层 · ${SD.MAPS[mi - 1].name}…`);
          if (st.data.currentMap !== mi || ui.screen !== 'play' || !SD.world.map || SD.world.map.index !== mi) {
            ui.startMapNow(mi);
            await this.waitStep(360);
          } else {
            ui.closeAllModals();
          }
          const okMap = await this.runMap(mi);
          if (this.stopRequested) { result.stopped = true; break; }
          if (mi < 5) {
            if (!okMap && !st.data.clearedMaps[mi]) {
              this.status(`第${CN[mi - 1]}层还有一处门没打开，先停在这里交给你看看。`);
              break;
            }
            result.cleared.push(mi);
            SD.state.save();
            if (scope === 'current' || i === list.length - 1) {
              // 单层代打：停在过关结算页交还给玩家
              if (ui.currentModalId() !== 'mapclear' && st.data.clearedMaps[mi]) ui.showMapClear(mi);
              result.ok = true;
              break;
            }
            // 连续代打：直接走向下一层（与结算页「前往下一层」等价）
            ui.closeAllModals();
            ui.startMapNow(mi + 1);
            await this.waitStep(420);
          } else {
            // 第五层：终局幻影第三轮后由游戏自身 2s 定时触发真结局
            let w = 0;
            while (ui.screen !== 'ending' && w < 45 && !this.stopRequested) { await this.waitStep(100, false); w++; }
            result.ok = st.data.endingUnlocked === 'true' && ui.screen === 'ending';
            if (result.ok) result.cleared.push(5);
          }
        }
        st.save();
        return result;
      } catch (err) {
        if (err === stopped) {
          result.stopped = true;
          ui.closeAllModals();
          return result;
        }
        console.error('[autoplay]', err);
        SD.toast('替你赶路时绊了一下：' + (err && err.message ? err.message : '未知原因') + '。进度已保存，你可以接着走。', 'warn', 5000);
        return result;
      } finally {
        this.running = false;
        if (SD.world) { SD.world.closedAutoId = null; SD.world.player.path = []; }
        this.status('');
        st.save();
        // 单层代打结束后，在结算抽屉补一个顺手按钮，允许用户继续躺平
        if (!result.stopped && result.ok && SD.ui.currentModalId() === 'mapclear' && SD.world.map && SD.world.map.index < 5) {
          this.injectContinueButton(SD.world.map.index);
        }
      }
    },

    injectContinueButton(curMi) {
      const foot = document.querySelector('#modal-box .modal-foot');
      if (!foot || document.getElementById('mc-auto-next')) return;
      const btn = document.createElement('button');
      btn.className = 'btn btn-auto';
      btn.id = 'mc-auto-next';
      btn.textContent = '继续替我过下一层';
      btn.onclick = () => { this.run('rest', curMi + 1); };
      foot.insertBefore(btn, foot.children[1] || null);
    },

    // ---------------- 基础动作封装 ----------------
    closeStories() {
      const ui = SD.ui;
      let n = 0;
      while (ui.modalStack.length && ui.currentModalId() !== 'dialogue' && n++ < 6) ui.closeModal();
    },

    refText(pid, rIdx) {
      const r = SD.TEXTS[pid].rounds[rIdx];
      if (pid==='m5_phantom' && rIdx===2) return SD.state.data.hiddenClues.length>=5
        ? '初代咏者希望人们彼此倾听，回应彼此的呼唤，让语言回到人们之间。'
        : '保留圣物，它记得珍贵的誓言，我愿守护它，不让它再夺走任何人的声音。';
      const m = r.hints.h6.match(/「([^」]+)」/);
      return SD.fillName(m ? m[1] : r.hints.h6, SD.state.data.playerName).slice(0, 60);
    },

    // 把主角放到目标点附近可站立的一格，镜头跟过去（避免踩滑石/冰面滑落干扰代打）
    placeNear(x, y) {
      const w = SD.world;
      const cand = [[x, y + 1], [x - 1, y], [x + 1, y], [x, y - 1], [x, y]];
      const pos = cand.find(([cx, cy]) => w.canReachFrom(w.player.x, w.player.y, cx, cy));
      if (!pos) return false;
      w.relocatePlayer({ x: pos[0], y: pos[1] });
      return true;
    },

    pick(itemId, index = 0) {
      const w = SD.world, m = w.map;
      const list = (m.pickups || []).filter(p => p.itemId === itemId);
      const pk = list[index] || list[0];
      if (!pk || w.alreadyPicked(pk) || !w.pickupCondMet(pk) ||
          !w.canReachFrom(w.player.x, w.player.y, pk.x, pk.y)) return SD.state.count(itemId);
      w.relocatePlayer(pk);
      w.onEnterTile(pk.x, pk.y, pk.x, pk.y + 1);
      SD.ui.closeAllModals();
      this.status(`替你拾起了${(SD.ITEMS[itemId] || {}).name || '一件旧物'}`);
      return SD.state.count(itemId);
    },

    async say(text) {
      const ui = SD.ui, d = ui.dialog;
      if (!d || this.stopRequested) return false;
      ui.skipTyping();
      d.lastSubmitAt = 0;
      const inp = document.getElementById('dlg-input');
      if (!inp || inp.disabled) return false;
      inp.value = text;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const who = SD.TEXTS[d.pointId].name || '对方';
      this.status(`正在对${who}说：「${text.slice(0, 18)}${text.length > 18 ? '…' : ''}」`);
      await ui.submitDialogueText();
      this.closeStories();
      await this.waitStep();
      return true;
    },

    // 向三名角色逐个问话，拾取和交付证物后再追问老者。
    async investigate(pid, text, flag) {
      const ui = SD.ui, f = SD.state.data.flags;
      if (f[flag] || SD.investigation.complete(f)) return true;
      const pt = SD.world.map.points.find(p => p.id === pid);
      if (!pt || this.stopRequested) return false;
      ui.closeAllModals();
      if (!this.placeNear(pt.x, pt.y)) return false;
      ui.interactPoint(pt);
      await this.waitStep();
      if (ui.dialog?.pointId === pid) await this.say(text);
      ui.closeAllModals();
      return !!f[flag];
    },

    async doOneRound(shownIds = []) {
      const ui = SD.ui, st = SD.state, d = ui.dialog;
      if (!d || !st || this.stopRequested) return false;
      const pid = d.pointId, rIdx = d.roundIdx;
      const beforeRound = st.data.flags['rounds_' + pid] || 0;
      const failsKey = 'cf_' + pid + '_' + rIdx;
      const failsBefore = st.data.flags[failsKey] || 0;

      for (const id of shownIds) {
        d.shown.add(id);
      }
      if (shownIds.length) ui.refreshDialogueDom();

      if (!await this.say(this.refText(pid, rIdx))) return false;

      const afterRound = st.data.flags['rounds_' + pid] || 0;
      const advanced = afterRound > beforeRound || !!st.data.flags['done_' + pid] || (ui.dialog && ui.dialog.roundIdx > rIdx);
      if (advanced) return true;
      // 若是硬前置闸门拦截（不计失败），不要原地空转
      const failsAfter = st.data.flags[failsKey] || 0;
      if (failsAfter <= failsBefore) return false;
      return false;
    },

    async passPoint(pid, shownByRound = {}, label) {
      const ui = SD.ui, st = SD.state, t = SD.TEXTS[pid];
      if (!t) return false;
      if (st.data.flags['done_' + pid]) return true;
      const pt = SD.world.map && SD.world.map.points.find(p => p.id === pid);
      if (!pt) return false;
      this.status(label || `正在走向「${t.name}」…`);
      ui.closeAllModals();
      if (!this.placeNear(pt.x, pt.y)) return false;
      ui.interactPoint(pt);
      await this.waitStep();
      if (this.stopRequested) { ui.closeAllModals(); return false; }
      if (ui.currentModalId() !== 'dialogue' || !ui.dialog) {
        ui.closeAllModals();
        return !!st.data.flags['done_' + pid];
      }
      let guard = 0;
      while (!st.data.flags['done_' + pid] && guard++ < 6) {
        if (this.stopRequested) { ui.closeAllModals(); return false; }
        if (!ui.dialog || ui.currentModalId() !== 'dialogue') {
          ui.closeAllModals(); ui.interactPoint(pt); await this.waitStep();
          if (!ui.dialog || ui.currentModalId() !== 'dialogue') break;
        }
        const rIdx = ui.dialog.roundIdx;
        const list = shownByRound[rIdx] || shownByRound['*'] || [];
        const ok = await this.doOneRound(list);
        if (!ok) {
          await this.waitStep();
          // 再试一次；仍不过说明本层还缺某件信物，留给后续重访或玩家接手
          const rNow = ui.dialog ? ui.dialog.roundIdx : -1;
          if (ui.dialog && ui.currentModalId() === 'dialogue') {
            const retry = await this.doOneRound(shownByRound[rNow] || list || []);
            if (!retry) break;
          } else break;
        }
      }
      const done = !!st.data.flags['done_' + pid];
      // m5_phantom 通过后不急着关窗，2 秒后游戏会自然切入真结局
      if (pid !== 'm5_phantom') ui.closeAllModals();
      await this.waitStep();
      return done;
    },

    async deliver(pid, itemId, keepDialog = false) {
      const ui = SD.ui, st = SD.state;
      if (!st.has(itemId)) return false;
      const pt = SD.world.map && SD.world.map.points.find(p => p.id === pid);
      if (!pt) return false;
      const t = SD.TEXTS[pid];
      this.status(`正把「${(SD.ITEMS[itemId] || {}).name || itemId}」交给${(t && t.name) || '对方'}…`);
      if (!keepDialog) {
        ui.closeAllModals();
        if (!this.placeNear(pt.x, pt.y)) return false;
        ui.interactPoint(pt);
        await this.waitStep();
        if (ui.currentModalId() !== 'dialogue' || !ui.dialog) { ui.closeAllModals(); return false; }
      } else if (!ui.dialog || ui.dialog.pointId !== pid) return false;

      if (!ui.dialog || ui.dialog.drawer !== 'give') {
        const b = document.getElementById('btn-dlg-give');
        if (b) b.click();
        await this.waitStep(50);
      }
      const el = document.querySelector('#dlg-drawer-area [data-ditem="' + itemId + '"]');
      if (!el) {
        if (!keepDialog) ui.closeAllModals();
        return false;
      }
      el.click();
      await this.waitStep(50);
      const yes = document.getElementById('btn-give-yes');
      if (!yes) { if (!keepDialog) ui.closeAllModals(); return false; }
      ui.lastDeliverResult = null;
      yes.click();
      await this.waitStep();
      const ok = !!(ui.lastDeliverResult && ui.lastDeliverResult.ok);
      // 收起交付结果浮层，保持原对话上下文
      let guard = 0;
      while (ui.modalStack.length && ui.currentModalId() !== 'dialogue' && guard++ < 5) ui.closeModal();
      if (!keepDialog) ui.closeAllModals();
      else if (ui.dialog) { ui.dialog.drawer = null; ui.refreshDialogueDom(); }
      await this.waitStep(50);
      return ok;
    },

    async clickPointButton(pid, selector, closeAfter = true) {
      const ui = SD.ui, w = SD.world;
      const pt = w.map.points.find(p => p.id === pid);
      if (!pt) return false;
      ui.closeAllModals();
      if (!this.placeNear(pt.x, pt.y)) return false;
      ui.interactPoint(pt);
      await this.waitStep(60);
      const btn = document.querySelector(selector);
      if (btn) { btn.click(); await this.waitStep(60); }
      if (closeAfter) ui.closeAllModals();
      return !!btn;
    },

    async reachGoal(mi) {
      const w = SD.world, st = SD.state, ui = SD.ui;
      const g = w.map.goal;
      ui.closeAllModals();
      this.status(`正在朝第${CN[mi - 1]}层的出口走去…`);
      w.player.path = []; w.player.moving = false;
      const full = w.findPath(w.player.x, w.player.y, g.x, g.y);
      if (full.length >= 2) {
        const pre = full[full.length - 2], last = full[full.length - 1];
        w.player.x = pre[0]; w.player.y = pre[1]; w.player.px = pre[0]; w.player.py = pre[1];
        if (w.updateCamera) w.updateCamera(true);
        const dir = last[0] > pre[0] ? 'right' : last[0] < pre[0] ? 'left' : last[1] > pre[1] ? 'down' : 'up';
        w.tryStep(dir);
        let n = 0;
        while (w.player.moving && n++ < 30) await this.waitStep(50, false);
      }
      await this.waitStep(180);
      if (!st.data.clearedMaps[mi]) {
        w.player.x = g.x; w.player.y = g.y; w.player.px = g.x; w.player.py = g.y;
        w.player.path = []; w.player.moving = false;
        w.handleGoal();
        await this.waitStep(220);
      }
      return !!st.data.clearedMaps[mi];
    },

    // ---------------- 五层主线与隐秘链脚本 ----------------
    async runMap(mi) {
      const w = SD.world, ui = SD.ui, st = SD.state;
      const P = id => w.map.points.find(p => p.id === id);
      switch (mi) {
        case 1: {
          w.lightCandle('candle_w'); w.lightCandle('candle_e');
          this.pick('thimble'); this.pick('oil_lamp'); this.pick('knife'); this.pick('candle_half');
          await this.clickPointButton('m1_register', '#btn-take-old-letter');
          await this.passPoint('m1_clerk');
          await this.passPoint('m1_traveler');
          await this.deliver('m1_traveler', 'thimble');
          await this.passPoint('m1_groom');
          await this.deliver('m1_groom', 'oil_lamp');
          await this.passPoint('m1_echo');
          // 刻字石板：132 砌基、217 立训、309 封心
          const ptSt = P('m1_stones');
          if (ptSt && !st.data.flags.m1_stones_done) {
            for (const yr of [132, 217, 309]) {
              ui.closeAllModals(); ui.interactPoint(ptSt); await this.waitStep(40);
              const b = document.querySelector('#modal-box [data-yr="' + yr + '"]');
              if (b) b.click(); await this.waitStep(40);
            }
            ui.closeAllModals();
          }
          this.pick('elder_letter2');
          await this.passPoint('m1_merchant', {}, '正从侧门进入西边的窄巷，去拜访沉默的行商…');
          await this.passPoint('m1_warden', { 0: ['visit_tag'] });
          return await this.reachGoal(1);
        }
        case 2: {
          if (!await this.investigate('m2_lampkeeper', '见过凯尔吗？', 'm2_witnessLamp')) return false;
          if (st.count('candle_half')) await this.deliver('m2_lampkeeper', 'candle_half');
          await this.clickPointButton('m2_signpost', '#btn-fix-sign');
          if (!await this.investigate('m2_kid', '凯尔过河了吗？', 'm2_witnessKid')) return false;
          if (!await this.investigate('m2_elder', '凯尔是你的徒弟吗？', 'm2_denial')) return false;
          await this.passPoint('m2_kid');
          this.pick('comb'); this.pick('broken_arrow'); this.pick('wood_knife');
          this.pick('wood_log', 0); this.pick('wood_log', 1); this.pick('wood_log', 2);
          if (!SD.investigation.complete() && !SD.investigation.hasProof()) {
            await this.deliver('m2_elder', st.has('broken_arrow') ? 'broken_arrow' : 'old_letter');
          }
          const challenge = st.data.flags['deliv:d_arrow'] ?
            '你说凯尔没过河，可北岸有他的断箭，孩子还听见呼救，你瞒了什么？' :
            '你说他回了家，可旧信里写他要去北岸，孩子听见了呼救，怎么解释？';
          if (!await this.investigate('m2_elder', challenge, 'm2_caseSolved')) return false;
          await this.passPoint('m2_elder');
          w.fixBridge();
          // 篝火做火把（有干柴时）
          const fire = (w.map.sceneObjects || []).find(o => o.id === 'campfire');
          if (fire) {
            ui.interactSceneObject(fire); await this.waitStep(40);
            const mk = document.getElementById('btn-make-torch');
            if (mk) mk.click();
            ui.closeAllModals();
          }
          await this.passPoint('m2_stone');
          await this.passPoint('m2_deer');
          await this.passPoint('m2_spirit', {}, '循着拾柴孩子指的小径，去寻林间的隐秘小灵…');
          return await this.reachGoal(2);
        }
        case 3: {
          await this.passPoint('m3_skeleton', { 0: ['visit_tag'] });
          await this.passPoint('m3_ambig');
          this.pick('nameplate'); this.pick('wedding_ring');
          await this.passPoint('m3_scribe');
          await this.deliver('m3_scribe', 'nameplate');
          if (st.count('elder_letter2')) await this.deliver('m3_scribe', 'elder_letter2');
          // 囚徒：前两轮 → 对话内交婚戒 → 第三轮（得符文与铁头箍）
          ui.closeAllModals();
          const ptPr = P('m3_prisoner');
          if (ptPr && !st.data.flags.done_m3_prisoner && this.placeNear(ptPr.x, ptPr.y)) {
            this.status('正在陪地牢里的囚徒把话说完…');
            ui.interactPoint(ptPr); await this.waitStep();
            if (ui.dialog) {
              if ((st.data.flags.rounds_m3_prisoner || 0) < 1) await this.doOneRound([]);
              if ((st.data.flags.rounds_m3_prisoner || 0) < 2) await this.doOneRound([]);
              await this.deliver('m3_prisoner', 'wedding_ring', true);
              if ((st.data.flags.rounds_m3_prisoner || 0) < 3) await this.doOneRound([]);
            }
            ui.closeAllModals();
          }
          w.readPillar(1); w.readPillar(2); w.readPillar(3);
          await this.passPoint('m3_tablet');
          if (st.data.outfitUnlocks.hat_iron) st.wearOutfit('hat_iron');
          await this.passPoint('m3_guard', { 0: ['dungeon_rune'] });
          await this.passPoint('m3_wraith', {}, '去地牢深处的暗角，听守墓幽魂讲完白烛的名字…');
          return await this.reachGoal(3);
        }
        case 4: {
          await this.passPoint('m4_gatekeeper');
          let fireOk = false;
          for (const fid of ['torch', 'oiled_lamp', 'lantern']) {
            if (st.count(fid) && await this.deliver('m4_pilgrim', fid)) { fireOk = true; break; }
          }
          await this.passPoint('m4_pilgrim');
          this.pick('unsent_letter'); this.pick('pilgrim_button');
          if (st.count('pilgrim_button')) await this.deliver('m4_iceranger', 'pilgrim_button');
          await this.passPoint('m4_iceranger');
          await this.passPoint('m4_insc');
          await this.passPoint('m4_reflection');
          this.pick('frozen_prayer');
          if (st.data.outfitUnlocks.hat_wreath) {
            st.wearOutfit('hat_wreath');
            await this.passPoint('m4_crystals', {}, '戴上藤编花环，去冰窖东北缝隙见晶灵…');
          }
          await this.clickPointButton('m4_vane', '#btn-fix-vane');
          // 冰柱年份（对话内已自然取得「三百年前」线索，直接填写正确答案）
          const ptEcho = P('m4_pillar_echo');
          if (ptEcho && !st.data.flags.m4_pillar_cracked && this.placeNear(ptEcho.x, ptEcho.y)) {
            this.status('正替你在冰柱上刻下正确的年份…');
            ui.closeAllModals();
            ui.interactPoint(ptEcho); await this.waitStep(50);
            const inp = document.getElementById('ice-year-input');
            if (inp) inp.value = '三百年前';
            const b = document.getElementById('btn-ice-year');
            if (b && !b.disabled) await b.onclick();
            ui.closeAllModals();
          }
          await this.passPoint('m4_mech', { 0: ['ice_shard'] });
          return await this.reachGoal(4);
        }
        case 5: {
          if (this.stopRequested) return false;
          // 老妇交信
          const ow = P('m5_oldwoman');
          if (ow && st.count('unsent_letter') && !st.data.flags['deliv:d_unsent'] && this.placeNear(ow.x, ow.y)) {
            ui.closeAllModals(); ui.interactPoint(ow); await this.waitStep(60);
            const gl = document.getElementById('ow-give-letter');
            if (gl) { gl.click(); await this.waitStep(80); }
            ui.closeAllModals();
          }
          await this.passPoint('m5_scribe');
          if (st.count('frozen_prayer')) await this.deliver('m5_scribe', 'frozen_prayer');
          await this.clickPointButton('m5_stele', '#btn-stele');
          this.pick('order_roster');
          if (st.count('order_roster')) await this.deliver('m5_armored', 'order_roster');
          await this.passPoint('m5_armored');
          await this.passPoint('m5_east', { 0: ['ice_shard'] });
          await this.passPoint('m5_west', { 0: ['ice_shard'] });
          if (st.data.outfitUnlocks.cloak_ice) {
            st.wearOutfit('cloak_ice');
            await this.passPoint('m5_keeper', {}, '披上冰蓝斗篷，去见守在祭坛高处的圣所守护者…');
          }
          await this.passPoint('m5_core');
          if (st.data.flags.done_m5_phantom) {
            // 重访已通过的祭坛时沿用玩家上次的选择。
            w.handleGoal();
            return true;
          }
          this.status('最后一步：替你去把圣所徽记亮给祭坛前的白色人影…');
          await this.passPoint('m5_phantom', { 2: ['sanctuary_seal'] });
          return true;
        }
      }
      return false;
    },
  };

  SD.autoplay = A;
})();
