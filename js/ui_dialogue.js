/* 《寂静之所》 — 对话判定、暗示、出示交付、机关面板、结算与结局 */
(function () {
  const SD = (window.SD = window.SD || {});
  const P = SD.UI.prototype;

  // ---------------- 点位与场景入口 ----------------
  P.interactPoint = function (pt) {
    if (!pt) return;
    SD.audio.init();
    const d = SD.state.data;
    const isHiddenNpc = (SD.TEXTS[pt.id] && SD.TEXTS[pt.id].hidden) || pt.kind === 'hidden';
    if (isHiddenNpc && !d.flags['secret_seen:' + pt.id]) {
      d.flags['secret_seen:' + pt.id] = true;
      SD.audio.play('secret');
    }
    d.flags['met_' + pt.id] = true;
    SD.state.checkCodexAndAch();
    SD.state.save();
    if (pt.device) return this.openDeviceModal(pt);
    if (pt.id === 'm5_oldwoman') return this.openOldWomanModal(pt);
    if (SD.TEXTS[pt.id]) return this.openDialogue(pt.id);
    this.openSimpleInfo(pt.label || pt.id, '这里只剩下风和石头。');
  };

  P.interactSceneObject = function (obj) {
    if (!obj) return;
    SD.audio.init();
    const f = SD.state.data.flags;
    switch (obj.id) {
      case 'candle_w': case 'candle_e': return this.openSimpleInfo(obj.label, null, { candles: [obj] });
      case 'campfire': return this.openCampfireModal();
      case 'bridge_fix': {
        SD.world.fixBridge();
        return this.openSimpleInfo('断桥', f.bridge_fixed ? '桥面已经修好了，结实的木板连着南北两岸。' : '缺口还在，去林子里多捡几根木料再来吧（需要 3 根木料）。');
      }
      case 'lever_boulder': {
        SD.world.openLever();
        return;
      }
      case 'shell1': case 'shell2': case 'shell3': return this.openIceShellModal(obj);
      case 'mir_nw': case 'mir_ne': case 'mir_sw': case 'mir_se': {
        const before = (f.mirror_aligned || []).length;
        SD.world.turnMirror(obj.index);
        const after = (f.mirror_aligned || []).length;
        if (after > before || f.m5_mirrors_done) {
          // 轻提示即可，不强制弹窗挡路
        }
        return;
      }
      case 'pillar2': case 'pillar3': {
        f['met_m3_insc'] = true;
        const text = SD.world.readPillar(obj.pillarIndex);
        this.openPillarResultModal(obj.label, text);
        return;
      }
      default: SD.toast('这里暂时没有可动的东西。', 'info');
    }
  };

  // 统一提示/浮层：若当前在闯关界面且有底栏抽屉开着，把提示直接推进底部通知栈（已由 CSS 紧贴底栏上沿）
  P.openSimpleInfo = function (title, text, opts = {}) {
    let extra = '';
    if (opts.candles) {
      const f = SD.state.data.flags;
      const c = opts.candles[0];
      const lit = f[c.id + '_lit'] || f.candles_lit;
      extra = lit ? '<p style="color:#3F7A4A;">烛火正亮着。底座的小字在光下看得很清楚：「先砌基石（132），再立训言（217），最后封缄默之心（309）」。</p>'
        : `<div style="margin:10px 0;color:#5B4A36;">底座上有一行极细的刻字，借着外头漏进来的光隐约能认出一半：「……先砌基石，再立训言，最后封缄默之心……」</div>`;
    }
    const litNow = opts.candles && SD.state.data.flags[opts.candles[0].id + '_lit'];
    this.openModal({
      id: 'simple-info',
      title,
      sub: '场景调查',
      body: `${text ? `<p class="detail-text">${SD.esc(text)}</p>` : ''}${extra}`,
      foot: `${opts.candles && !litNow ? '<button class="btn btn-gold" id="btn-light-candle">点亮这盏烛台</button>' : ''}<button class="btn" data-close="1">离开</button>`,
      onMount: (box) => {
        const b = box.querySelector('#btn-light-candle');
        if (b) b.onclick = () => { SD.world.lightCandle(opts.candles[0].id); this.closeModal(); };
        this.bindCloseBtns(box);
      },
    });
  };

  P.openCampfireModal = function () {
    const hasWood = SD.state.has('dry_wood');
    this.openModal({
      id: 'campfire',
      title: '林地篝火',
      sub: '这片湿冷的林子里唯一让人想靠近的东西',
      body: `<p class="detail-text">松枝在火里噼啪响，火苗把你的影子推到树干上，又拉长。守火的老者在东侧不远，火边的草木被烤得干爽温暖。</p>
        <p style="font-size:13px;color:#5B4A36;">${hasWood ? '你身上有干柴，可以抽几根松明火把带走。' : '你没有随身带干柴。拾柴的孩子、草丛和泥路边也许有干树枝。'}</p>`,
      foot: `${hasWood ? '<button class="btn btn-gold" id="btn-make-torch">添干柴引火把（1 干柴 → 1 火把）</button>' : ''}<button class="btn" data-close="1">继续赶路</button>`,
      onMount: (box) => {
        const b = box.querySelector('#btn-make-torch');
        if (b) b.onclick = () => {
          SD.state.removeItem('dry_wood', 1);
          SD.state.addItem('torch', 1);
          this.closeModal();
        };
        this.bindCloseBtns(box);
      },
    });
  };

  P.openIceShellModal = function (obj) {
    const f = SD.state.data.flags;
    const flag = 'shell_' + obj.index + '_open';
    if (f[flag]) {
      return this.openSimpleInfo(obj.label, obj.index === 3 ? SD.ENV_TEXTS.iceShellEmpty : '冰壳已经被敲开了，里面空空如也。');
    }
    if (!SD.state.has('ice_claw') && !f.ice_claw_equipped) {
      return this.openSimpleInfo(obj.label, '冰壳冻得极厚，用手敲只会震得骨头疼，里面的东西还会被震碎。需要一套铁齿冰爪（巡冰人在冰面西侧）才能稳稳敲开。');
    }
    if (obj.index !== 3 && SD.state.count('ice_shard') >= 2) {
      return this.openSimpleInfo(obj.label, '你能透过冰壳看见里面冰晶的蓝光——但你身上最多只能同时带 2 枚冰晶碎片。先拿手里的碎片去机关用掉（出示即可，不会消耗，也可以先放一放再回来敲）。');
    }
    f[flag] = true;
    SD.audio.play('crack');
    let msg = SD.ENV_TEXTS.iceShell;
    if (obj.index !== 3) { SD.state.addItem('ice_shard', 1); msg += '是一枚完整的冰晶碎片！'; }
    else msg = SD.ENV_TEXTS.iceShellEmpty;
    SD.state.checkCodexAndAch();
    SD.state.save();
    this.openSimpleInfo(obj.label, msg);
  };

  // ---------------- 环境装置面板 ----------------
  P.openDeviceModal = function (pt) {
    const f = SD.state.data.flags;
    const id = pt.id;
    if (id === 'm1_register') {
      f.obj_reg_read = true; f.obj_reg_reads = (f.obj_reg_reads || 0) + 1;
      SD.journal.sync();
      SD.state.checkCodexAndAch(); SD.state.save(); SD.audio.play('page');
      return this.openModal({
        id: 'dev', title: '登记簿', sub: '柜台上的旧簿子 · 器物录 OBJ-01',
        body: `<p class="detail-text">纸页已经发黄卷边，前面几页的名字一个个被红笔划去。越往后翻，字迹越潦草，像在赶时间。</p>
          <div class="detail-deep" style="font-size:16px;border-left-color:#A63A2B;">最后一行墨迹还新着：<br/><b>「凯尔·维恩，低语谷以北猎户出身，三月初七入北侧雾语林地，未归。」</b></div>
          <p class="detail-text">这一行旁边有个深深的墨点，像是谁在这里搁了很久的笔。</p>`,
        foot: `${!f.got_old_letter ? '<button class="btn" id="btn-take-old-letter">抽出夹层里露出一角的旧信</button>' : ''}<button class="btn btn-gold" data-close="1">记住了，合上簿子</button>`,
        onMount: b => {
          this.bindCloseBtns(b);
          const tb = b.querySelector('#btn-take-old-letter');
          if (tb) tb.onclick = () => {
            f.got_old_letter = true;
            SD.state.addItem('old_letter', 1);
            this.closeModal();
            SD.toast('信封背面有几个被划掉的字。「给篝火边收信的老凯。」', 'lore', 4800);
          };
        },
      });
    }
    if (id === 'm1_stones') {
      f.obj_stones_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      const seq = f.stoneSeq || [];
      return this.openModal({
        id: 'dev', title: '门厅石板', sub: '门厅东墙的三块刻石',
        body: `<p class="detail-text">三块石板被踩得发亮，分别刻着年份与两个字。旁边的烛台底座上似乎刻着它们的先后顺序。</p>
          <div class="row gap-10" style="margin:14px 0;">
            ${SD.world.map.stoneTiles.map(st => `<button class="btn ${seq.includes(st.year) ? 'btn-gold' : ''}" data-yr="${st.year}" style="flex:1;font-size:16px;">${st.label}</button>`).join('')}
          </div>
          <p class="detail-text">字迹有深有浅，最早凿下的几笔已经磨圆了。</p>
          ${f.m1_stones_done ? '<p style="color:#3F7A4A;font-weight:bold;">机关已解开，西侧侧门已经打开了！</p>' : ''}`,
        foot: `<button class="btn" data-close="1">先去别处看看</button>`,
        onMount: (box) => {
          box.querySelectorAll('[data-yr]').forEach(b => b.onclick = () => {
            const yr = +b.dataset.yr;
            const st = SD.world.map.stoneTiles.find(s => s.year === yr);
            SD.world.handleStoneYear(yr, st.label);
            this.closeModal();
            if (!SD.state.data.flags.m1_stones_done || !this._stoneJustDone) { /* 状态在浮层提示 */ }
            this.openDeviceModal(pt);
          });
          this.bindCloseBtns(box);
        },
      });
    }
    if (id === 'm2_signpost') {
      f.obj_sign_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      return this.openModal({
        id: 'dev', title: '倒下的路标', sub: '岔路口被撞歪的三块木牌',
        body: `<p class="detail-text">${f.signpost_done ? '三块木牌已经端端正正立好了：「洞窟」朝东北，「树洞」朝北，「回村」朝南。倒木让开的窄路就在眼前。' : '三块木牌东倒西歪地躺在泥水里，刻着「洞窟」「树洞」「回村」，牌背有大小不一的榫口。倒下来的木头挡住了通往东北的窄路。'}</p>`,
        foot: `${!f.signpost_done ? '<button class="btn btn-gold" id="btn-fix-sign">对齐榫口，立起路标</button>' : ''}<button class="btn" data-close="1">离开</button>`,
        onMount: (box) => {
          const b = box.querySelector('#btn-fix-sign');
          if (b) b.onclick = () => {
            f.signpost_done = true;
            SD.world.envSolved('m2_sign');
            SD.audio.play('door');
            SD.toast(SD.ENV_TEXTS.signpostFixed, 'good', 4500);
            this.closeModal(); SD.state.save();
          };
          this.bindCloseBtns(box);
        },
      });
    }
    if (id === 'm2_stream') {
      f.obj_stream_seen = true; SD.journal.sync(); SD.state.checkCodexAndAch(); SD.state.save();
      return this.openModal({
        id: 'dev', title: '溪流浅滩', sub: '水面露出几块石头',
        body: `<p class="detail-text">暗流贴着石缝穿过。水珠从亮绿的青苔上滚下来，旁边的石面上留着一串干脚印。脚印很小，像是孩子的。</p>`,
        foot: `<button class="btn btn-gold" data-close="1">看清了</button>`,
        onMount: b => this.bindCloseBtns(b),
      });
    }
    if (id === 'm3_insc') {
      const text = SD.world.readPillar(pt.pillarIndex || 1);
      return this.openPillarResultModal('铭文三柱 · 第一柱', text);
    }
    if (id === 'm3_cache') {
      const res = SD.world.openCache();
      return this.openModal({
        id: 'dev', title: '侧牢暗格', sub: '松动砖缝后的扁铁盒',
        body: `<p class="detail-text">${SD.esc(res.text)}</p>`,
        foot: `<button class="btn btn-gold" data-close="1">好</button>`,
        onMount: b => this.bindCloseBtns(b),
      });
    }
    if (id === 'm4_vane') {
      f.m4_vane_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      return this.openModal({
        id: 'dev', title: '歪掉的风向标', sub: '三片长短不一的冰棱叶片',
        body: `<p class="detail-text">${f.m4_vane_done ? '风向标稳稳指着北方，窄路上的积雪已经被风吹散了。' : '三片冰棱叶片的长短不一样，现在乱插在槽里，指针死死歪向冰柱后的厚雪堆。只要把叶片由长到短顺气流排好，风就会吹向正确的方向。'}</p>`,
        foot: `${!f.m4_vane_done ? '<button class="btn btn-gold" id="btn-fix-vane">按由长到短重排叶片</button>' : ''}<button class="btn" data-close="1">离开</button>`,
        onMount: (box) => {
          const b = box.querySelector('#btn-fix-vane');
          if (b) b.onclick = () => {
            f.m4_vane_done = true;
            SD.world.envSolved('m4_vane');
            SD.audio.play('door');
            SD.toast(SD.ENV_TEXTS.vaneFixed, 'good', 4800);
            SD.state.save();
            this.closeModal();
          };
          this.bindCloseBtns(box);
        },
      });
    }
    if (id === 'm4_pillar_echo') {
      f.m4_pillar_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      return this.openModal({
        id: 'dev', title: '冰柱回声', sub: '空心高冰柱 · 复述年份的共振机关',
        body: `<p class="detail-text">你屈指敲了敲冰柱，柱腔里传出一声很低很沉的回音。柱底被磨平的字隐约是个年份。</p>
          ${f.m4_pillar_cracked ? '<p style="color:#3F7A4A;font-weight:bold;">冰柱已经裂开，露出了里面的旧石阶标记。</p>' : `
          <div class="row gap-8" style="margin-top:14px;">
            <input id="ice-year-input" type="text" placeholder="轻声说出那个年份" style="flex:1;padding:10px;border:2px solid #8B6B4A;border-radius:4px;font-size:14px;" />
            <button class="btn btn-gold" id="btn-ice-year">对着柱子说</button>
          </div>
          <div class="detail-text">风从冰柱间穿过，远处好像有人在发抖。</div>`}`,
        foot: `<button class="btn" data-close="1">离开</button>`,
        onMount: (box) => {
          this.bindCloseBtns(box);
          const btn = box.querySelector('#btn-ice-year');
          if (btn) btn.onclick = async () => {
            if (!(f.met_m4_pilgrim || f.pilgrim_warm || f.pilgrim_given)) {
              SD.audio.play('fail');
              SD.toast('回声里夹着老人的呼吸。我还没听他讲过那一年。', 'warn', 4200);
              return;
            }
            const v = box.querySelector('#ice-year-input').value.trim();
            if (!v) return;
            let result;
            if (!this.settings.localJudge) {
              btn.disabled = true;
              result = await SD.llmClient.modelTurn({ name: '冰柱回声', role: '复述年份才共振的冰柱',
                playerInput: v, question: '朝圣者是多久以前来的？', actions: {
                  pass: '确认玩家说的年代是三百年前，同义表达和数字写法都接受。否定、猜多个年份或只含数字片段不算。',
                  clarify: '年份错误或不清楚时提示再想想朝圣者说的那一年，不直接透露。',
                  redirect: '无关话语时引导玩家回想来访的年份。',
                } });
              btn.disabled = false;
              if (!box.contains(btn) || this.currentModalId() !== 'dev' || SD.state.data.flags !== f) return;
              if (result.error) { SD.toast(result.error, 'warn'); return; }
            }
            if (result ? result.action === 'pass' : /300|三百/.test(v)) {
              f.m4_pillar_cracked = true;
              SD.world.envSolved('m4_pillar');
              SD.audio.play('pass');
              SD.toast('冰柱与你的声音共振，「轰」地裂开一道缝！露出通往更深处的旧石阶标记。', 'good', 4200);
              if (SD.state.count('ice_shard') < 2) SD.state.addItem('ice_shard', 1);
              this.closeModal();
            } else {
              SD.audio.play('fail');
              SD.toast(result?.reply || '冰柱里的回音闷闷地撞了一下，没有裂开。年份不对（要回答几百年前）。', 'warn');
            }
          };
        },
      });
    }
    if (id === 'm5_stairs') {
      f.m5_stairs_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      const prog = f.stairsProg || [];
      return this.openModal({
        id: 'dev', title: '三段升降台阶', sub: `日、月、星三段石台 · 当前进度 ${prog.length}/3`,
        body: `<p class="detail-text">石台侧面刻着一行旧诗。「东有日，西有月。先来者先行，星辰随后。」</p>
          <div class="row gap-10" style="margin:14px 0;">
            <button class="btn btn-gold" data-sig="sun">踩 日纹台</button>
            <button class="btn btn-gold" data-sig="moon">踩 月纹台</button>
            <button class="btn btn-gold" data-sig="star">踩 星纹台</button>
          </div>
          <div class="detail-text">${prog.length ? '石上亮起了' + prog.map(s => s === 'sun' ? '日' : s === 'moon' ? '月' : '星').join('、') + '的纹样。' : ''}</div>
          ${f.m5_stairs_done ? '<p style="color:#3F7A4A;font-weight:bold;">三段台阶已经稳稳升起了！</p>' : ''}
          `,
        foot: `<button class="btn" data-close="1">先走开</button>`,
        onMount: (box) => {
          box.querySelectorAll('[data-sig]').forEach(b => b.onclick = () => {
            SD.world.handleStairSigil(b.dataset.sig);
            this.closeModal();
            this.openDeviceModal(pt);
          });
          this.bindCloseBtns(box);
        },
      });
    }
    if (id === 'm5_stele') {
      f.m5_stele_seen = true; SD.state.checkCodexAndAch(); SD.state.save();
      return this.openModal({
        id: 'dev', title: '假通路残碑', sub: '断成两半的旧石碑',
        body: `<p class="detail-text">${f.stele_aligned ? '两块残碑已经拼在一起：「看似三条路，其实只有一条。」左路死路尽头的暗格已经弹开了，中路的方向也清楚了。' : '石碑断成参差的两半，碑上只剩半句刻字。把断口对起来，应该能拼出一句提醒——也能解开死路尽头的暗格。'}</p>`,
        foot: `${!f.stele_aligned ? '<button class="btn btn-gold" id="btn-stele">对齐断口纹路</button>' : ''}<button class="btn" data-close="1">离开</button>`,
        onMount: (box) => {
          const b = box.querySelector('#btn-stele');
          if (b) b.onclick = () => {
            f.stele_aligned = true;
            SD.world.envSolved('m5_stele');
            SD.audio.play('stone');
            SD.toast(SD.ENV_TEXTS.steleAligned, 'good', 4800);
            SD.state.save(); this.closeModal();
          };
          this.bindCloseBtns(box);
        },
      });
    }
    this.openSimpleInfo(pt.label || '机关', '冰冷的石头，上面刻着看不出年岁的古字。');
  };

  P.openPillarResultModal = function (title, text) {
    this.openModal({
      id: 'pillar-read',
      title,
      body: `<p class="detail-text" style="white-space:pre-line">${SD.esc(text)}</p>`,
      foot: '<button class="btn btn-gold" data-close="1">合上记忆</button>',
      onMount: box => this.bindCloseBtns(box),
    });
  };

  // 守灯的老妇（不判定的温柔点位）
  P.openOldWomanModal = function (pt) {
    const f = SD.state.data.flags;
    const letterReady = SD.state.has('unsent_letter') && !f['deliv:d_unsent'];
    this.openModal({
      id: 'oldwoman',
      dock: true,
      cls: 'dock-panel',
      title: '守灯的老妇',
      sub: '西侧角落里抱着一盏小灯的人 · 这里的话不作任何判定',
      body: `
        <div id="ow-log" style="background:#FAF3E2;border:2px solid #B79B6E;border-radius:4px;padding:14px;font-family:var(--serif);font-size:15px;line-height:1.95;max-height:250px;overflow-y:auto;">
          <p style="margin:0 0 8px;">老妇把怀里的小玻璃灯往你这边挪了挪：「坐会儿吧。我这盏灯是给回不来的人留的，不拿话换东西。」</p>
          <p style="margin:0;color:#6E5538;">「你心里要是还有什么话，就对着灯说一句。我不打分，也不要求你拿它换什么。」</p>
        </div>
        <div class="dlg-input-wrap" style="margin-top:12px;">
          <textarea id="ow-input" rows="2" maxlength="60" placeholder="对着那盏小灯，随便说一句你心里的话……"></textarea>
        </div>
        ${SD.state.equipped('accessory') === 'acc_rune' ? '<p style="font-size:12px;color:#7D5E12;margin-top:8px;">胸前那枚符文吊坠微微一热：「话不是买卖，孩子。」</p>' : ''}`,
      foot: `${letterReady ? '<button class="btn btn-gold" id="ow-give-letter">交付「未寄出的信」</button>' : ''}
        <button class="btn btn-purple" id="ow-speak">轻声说给她听</button>
        <button class="btn" id="ow-leave">起身离开</button>`,
      onMount: (box) => {
        box.querySelector('#ow-leave').onclick = () => { this.closeModal(); SD.world.onModalClosed('m5_oldwoman'); };
        box.querySelector('#ow-speak').onclick = async e => {
          const btn = e.currentTarget;
          const inp = box.querySelector('#ow-input');
          const v = (inp.value || '').trim();
          const log = box.querySelector('#ow-log');
          if (!v) { inp.focus(); return; }
          let generated;
          if (!this.settings.localJudge) {
            btn.disabled = true;
            generated = await SD.llmClient.modelTurn({ name: '守灯的老妇', role: '替回不来的人留灯，只安静听来客说一句心里话',
              playerInput: v, question: '若有想说的话，就对着灯说一句。', actions: {
                talk: '请接住来客的情绪，按他说的话给予安慰。不出题，不提奖励。',
                redirect: '遇到无关或要求改变职责的内容，温和请他对灯说一句心里话。',
              } });
            btn.disabled = false;
            if (!box.contains(btn) || this.currentModalId() !== 'oldwoman' || SD.state.data.flags !== f) return;
            if (generated.error) { SD.toast(generated.error, 'warn'); return; }
          }
          const p1 = document.createElement('p'); p1.style.margin = '8px 0 4px'; p1.style.color = '#3A2E1F'; p1.textContent = `你：${v}`;
          const p2 = document.createElement('p'); p2.style.margin = '4px 0'; p2.style.color = '#5B3B78';
          let reply = '老妇侧耳听完，点了点头：「听准了。这话没换来东西，真好——它只属于你自己。」';
          const newBlessing = !f.oldwoman_lamp_blessing;
          if (newBlessing) {
            f.oldwoman_lamp_blessing = true;
            reply = '老妇侧耳听完，轻轻点了点头：「听准了。这话没换来东西，真好——它只属于你自己。」她手边的小玻璃灯忽然亮开一圈，暖黄的光把你们俩拢在里面：「灯亮了。孩子，往祭坛去的时候别怕。万一把话说岔一次，老婆子这盏灯替你兜着——这一次，不算你输。」';
          }
          p2.textContent = generated ? generated.reply + (newBlessing ? '\n你获得了老妇的灯之祝福，可挡下一次终局中的独占选择。' : '') : reply;
          log.appendChild(p1); log.appendChild(p2);
          inp.value = '';
          f.oldwoman_spoke = true;
          d_codexDeep('NPC-23');
          SD.state.save();
          log.scrollTop = log.scrollHeight;
          SD.audio.blip('old');
        };
        const gl = box.querySelector('#ow-give-letter');
        if (gl) gl.onclick = () => {
          const res = SD.state.deliverItem('m5_oldwoman', 'unsent_letter');
          SD.audio.play('pass');
          this.closeModal();
          this.openSimpleInfo('守灯的老妇', res.text + (f.oldwoman_lamp_blessing ? '（已获得祝福：若想独占圣物，这盏灯会给你一次收回决定的机会。）' : ''));
          SD.state.save();
        };
      },
      onClose: () => { SD.world.onModalClosed('m5_oldwoman'); },
    });
    function d_codexDeep(id) { SD.state.data.codexDeep[id] = true; }
  };

  // ---------------- 对话面板核心 ----------------
  P.openDialogue = function (pointId) {
    const t = SD.TEXTS[pointId];
    if (!t) return;
    const d = SD.state.data;
    // 若从衣柜、图鉴等其他弹窗进入（例如重开），清掉非必要栈只保留场景
    this.closeAllModals();
    const totalRounds = t.rounds.length;
    let roundIdx = d.flags['rounds_' + pointId] || 0;
    if (roundIdx >= totalRounds) roundIdx = totalRounds - 1;
    const replaying = pointId === 'm5_phantom' && !!d.flags.done_m5_phantom;
    if (replaying) roundIdx = 2;
    const isDone = !replaying && !!d.flags['done_' + pointId];
    const firstVisit = !d.flags['visited_dlg:' + pointId];
    d.flags['visited_dlg:' + pointId] = true;

    this.dialog = {
      pointId, roundIdx, replaying, shown: new Set(), history: [],
      drawer: null, giveSel: null, busy: false, typing: null, typingTimer: null, roundHintShown: -1,
      storyJustUnlocked: false, emotion: null, firstVisit, lastSubmitAt: 0,
    };

    // 开场白：首次用 hint，再访/心情变化时由人设引擎给出不同开场；已通关用 after
    const f = SD.state.data.flags;
    const alreadyGreeted = d.flags[`greeted_${pointId}_${roundIdx}`];
    let openMsg = isDone && t.after ? t.after : (!alreadyGreeted ? t.rounds[roundIdx].hint : null);
    f[`greeted_${pointId}_${roundIdx}`] = true;
    if (SD.personas && !isDone && alreadyGreeted) {
      const dynOpen = SD.personas.greeting(pointId, { roundIdx, firstVisit, revisit: alreadyGreeted, playerName: d.playerName });
      if (dynOpen) openMsg = dynOpen;
    }
    if (isDone && t.after) this.pushDialog('npc', SD.fillName(t.after, d.playerName), 'npc');
    else if (t.fixedHint && !f[`seen_fixed_${pointId}`]) {
      f[`seen_fixed_${pointId}`] = true;
      this.pushDialog('npc', t.fixedHint, 'npc');
    }
    const lead = replaying ? '「我还记得你的回答。再出示一次徽记，告诉我，这次你会怎么选？」' : SD.journal.meet(pointId, roundIdx, isDone);
    if (lead) this.pushDialog('npc', lead);
    if (!isDone) this.beginQuestion(lead, openMsg);
    SD.state.save();

    const tObj = t;
    this.openModal({
      id: 'dialogue',
      cls: 'dialogue-box',
      hiddenNpc: !!tObj.hidden,
      title: `${tObj.name}${tObj.hidden ? ' <span class="tag tag-purple">隐秘</span>' : ''}`,
      sub: `${SD.esc(tObj.role.replace(/（[^）]*）/g, '').trim())}`,
      body: `<div id="dlg-root"></div>`,
      foot: `<div id="dlg-foot" style="display:flex;width:100%;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;"></div>`,
      onClose: () => {
        this.stopTyping();
        const pid = pointId;
        this.dialog = null;
        SD.world.onModalClosed(pid);
      },
    });
    this.refreshDialogueDom();
  };

  // 人物先等凭据或旧物，实际接到以后才说带有交接动作的台词。
  P.beginQuestion = function (lead, greeting) {
    const d = this.dialog, id = d.pointId, t = SD.TEXTS[id];
    const round = t.rounds[d.roundIdx], name = SD.state.data.playerName;
    const question = SD.echoes.question(id,d.roundIdx,SD.state.data.flags,SD.fillName(round.hint,name));
    d.questionForJudge = question;
    const wait = this.checkDialogueGates(t, round, id, d.roundIdx);
    d.deferred = !!wait;
    if (wait) {
      if ((id === 'm1_warden' && d.roundIdx === 1) || (id === 'm5_phantom' && d.roundIdx === 2)) {
        d.deferred = false;
        this.pushDialog('npc', question);
        return;
      }
      if (!lead) this.pushDialog('npc', this.gateWords(wait));
      return;
    }
    if (greeting && greeting !== round.hint) this.pushDialog('npc', SD.fillName(greeting, name));
    this.pushDialog('npc', question);
  };

  P.gateWords = function (msg) {
    const words = msg.replace(/（[^）]*）/g, '').replace(/(?:点下方|点「出示」|先去把第一柱|手里得先有火).*$/, '');
    return SD.fillName(words || '对方看着你空着的手，摇了摇头。', SD.state.data.playerName);
  };

  P.pushDialog = function (who, text, cls = '') {
    if (!this.dialog) return;
    this.dialog.history.push({ who, text: String(text), cls, typedChars: who === 'npc' ? 0 : String(text).length });
    if (this.dialog.history.length > 6) this.dialog.history.shift();
  };

  // 安全清理定时器：允许传入捕获的 dialog 引用，避免关闭后 this.dialog=null 导致漏清
  P.stopTyping = function (dlgRef) {
    const dlg = dlgRef || this.dialog;
    if (!dlg) return;
    if (dlg.typingTimer) { clearTimeout(dlg.typingTimer); clearInterval(dlg.typingTimer); dlg.typingTimer = null; }
    dlg.typing = null;
    dlg.history.forEach(h => { h.typedChars = h.text.length; });
  };

  P.skipTyping = function () {
    this.stopTyping();
    this.updateChatLog();
  };

  // 打字机：40ms/字，逗号停 120ms，句号/叹/问停 220ms；每 2～3 字一次角色 blip（按表50分类+隐藏修饰）
  P.typeNextNpcMessage = function () {
    const dlg = this.dialog;
    if (!dlg) return;
    if (dlg.typingTimer) { clearTimeout(dlg.typingTimer); clearInterval(dlg.typingTimer); dlg.typingTimer = null; }
    // 保留未打完消息当前进度继续逐字播放（不在重绘时瞬间补满）
    const lastNpc = (dlg.typing && dlg.typing.typedChars < dlg.typing.text.length)
      ? dlg.typing
      : [...dlg.history].reverse().find(m => m.who === 'npc' && m.typedChars < m.text.length);
    if (!lastNpc) { dlg.typing = null; this.updateChatLog(); return; }
    // 初见提示和本轮提问可能同时入栏，先显示前文，避免留下空纸框。
    for (const message of dlg.history) {
      if (message !== lastNpc && message.who === 'npc') message.typedChars = message.text.length;
    }
    dlg.typing = lastNpc;
    const t = SD.TEXTS[dlg.pointId];
    const voice = t.voice || 'young';
    const isHidden = !!t.hidden;
    let sinceBlip = 0;
    let nextBlipIn = 2 + Math.floor(Math.random() * 2); // 2～3 字

    const step = () => {
      if (this.dialog !== dlg || dlg.typing !== lastNpc) return; // 已关闭或已跳过，不再发声
      const m = lastNpc;
      if (m.typedChars >= m.text.length) {
        dlg.typing = null; dlg.typingTimer = null;
        this.updateChatLog();
        return;
      }
      const ch = m.text[m.typedChars];
      m.typedChars++;
      sinceBlip++;
      if (sinceBlip >= nextBlipIn && !/[，。、！？；：「」『』（）…—\s,.!?;:]/.test(ch)) {
        SD.audio.blip(voice, isHidden);
        sinceBlip = 0;
        nextBlipIn = 2 + Math.floor(Math.random() * 2);
      }
      this.updateChatLog();
      let delay = 40; // 40ms 一个字
      if (/[，、；：]/.test(ch)) delay = 120;
      else if (/[。！？…—]/.test(ch)) delay = 220;
      dlg.typingTimer = setTimeout(step, delay);
    };
    dlg.typingTimer = setTimeout(step, 40);
  };

  P.setDialogEmotion = function (emotion) {
    if (!this.dialog) return;
    this.dialog.emotion = emotion || null;
    const tag = document.getElementById('dlg-emotion-tag');
    if (tag) {
      tag.classList.toggle('hidden', !emotion);
      tag.textContent = emotion ? `· ${emotion}` : '';
    }
  };

  // 关键词高亮：动作与心意用暖赭色，具体信物/衣装/操作词用青碧色，引号内参考句用柔金底；
  // 统一带下划线，先转义原文再替换，避免任何注入风险。
  P.formatKwHtml = function (rawText) {
    const esc = SD.esc(String(rawText == null ? '' : rawText));
    if (!P._kwRegex) {
      const words = new Set([
        '请求', '客气', '商量', '真心话', '真心', '诚恳', '诚实', '说真话', '心意', '理由', '来处', '姓名', '名字', '名字来历',
        '救人', '救助', '低语谷', '家人', '母亲', '村民', '声音', '沉默', '敬意', '敬畏', '尊重', '敬重', '敬畏之心',
        '净化', '平息', '安抚', '不夺取', '不强行', '不强求', '不硬闯', '不命令', '命令句', '命令', '威胁', '索取', '索要', '求回报', '交易', '奉承', '讨好',
        '照明', '照亮', '看清路', '看清', '用途', '借灯', '冻结', '水面', '断桥', '用途', '致歉', '道歉', '道谢', '感谢',
        '相信', '信任', '原谅', '宽恕', '离开', '告别', '陪伴', '听见', '听懂', '记忆', '故事', '后悔', '心愿', '未寄出',
        '出示', '交付', '穿戴', '衣橱', '头箍', '铁头箍', '斗篷', '花环', '冰爪',
      ]);
      if (SD.ITEMS) Object.values(SD.ITEMS).forEach(it => { if (it && it.name && it.name.length >= 2) words.add(it.name); });
      if (SD.OUTFITS) Object.values(SD.OUTFITS).forEach(it => { if (it && it.name && it.name.length >= 2) words.add(it.name); });
      const itemNames = new Set();
      if (SD.ITEMS) Object.values(SD.ITEMS).forEach(it => { if (it && it.name) itemNames.add(it.name); });
      const all = [...words].filter(w => w && w.length).sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      P._kwRegex = new RegExp('「[^」]+」|（[^）]{2,60}）|' + all.join('|'), 'g');
      P._kwItemSet = itemNames;
      P._kwWordSet = words;
    }
    return esc.replace(P._kwRegex, (m) => {
      if (m[0] === '「') return `<span class="kw-phrase">${m}</span>`;
      if (m[0] === '（') {
        // 括号里的补充条件整体做成柔和提示色，不抢正文
        return `<span class="kw-note">${m}</span>`;
      }
      const isItem = P._kwItemSet.has(m);
      return `<span class="${isItem ? 'kw-item' : 'kw'}">${m}</span>`;
    });
  };

  // 把偏硬的模板提示改写成自然短句：去掉【风的提示】、要点：与①②③编号，保留原意与参考句
  P.cleanHintForDisplay = function (raw, level) {
    let s = String(raw || '').trim();
    s = s.replace(/^【[^】]+】\s*/, '').replace(/^(再想想|要点|参考句式)\s*[:：]\s*/, '').trim();
    if (/[①②③④]/.test(s)) {
      const parts = s.split(/[①②③④⑤⑥]/).map(p => p.trim().replace(/^[、，,；;]+|[、，,；;]+$/g, '')).filter(Boolean);
      if (level === 2) s = parts.join(' · ');
      else s = parts.join('，');
    }
    if (level === 3) {
      // 第三层里的参考句式原封不动放在引号里，让玩家可以直接借用
      s = s.replace(/^(句式|可以这样说)\s*[:：]\s*/, '');
    }
    return s;
  };

  P.updateChatLog = function () {
    const log = document.getElementById('dlg-log');
    if (!log || !this.dialog) return;
    const d = this.dialog;
    const t = SD.TEXTS[d.pointId];
    const formatKw = (s) => this.formatKwHtml(s);

    log.innerHTML = d.history.map((m) => {
      const raw = m.typedChars !== undefined && m.who === 'npc' ? m.text.slice(0, m.typedChars) : m.text;
      // 普通对白不滥用彩色字，只对括号内的提示性说明与获得标签做高亮
      const plain = SD.esc(raw)
        .replace(/（获得([^）]+)）/g, '<span class="gain-tag">✦ 获得 $1</span>')
        .replace(/（(需[^）]+|请[^）]+)）/g, (all, inner) => `<span class="kw-note">（${formatKw(inner)}）</span>`)
        .replace(/\n/g, '<div class="b-sep"></div>');
      if (m.who === 'sys' || m.cls === 'hint-sys') {
        return `<div class="dlg-msg sys">${plain}${d.typing === m ? '▍' : ''}</div>`;
      }
      const isPass = m.cls === 'pass-msg';
      const bCls = 'dlg-bubble ' + (m.who === 'player' ? 'player' : 'npc' + (isPass ? ' pass' : '')) + (t.hidden && m.who === 'npc' ? ' hidden-msg' : '');
      return `<div class="bubble-row ${m.who === 'player' ? 'player' : 'npc'}"><div class="${bCls}">${plain}${isPass && m.who === 'npc' ? '<span class="pass-tick" title="这句说到了">✓</span>' : ''}${d.typing === m ? '<span class="type-caret">▍</span>' : ''}</div></div>`;
    }).join('');
    log.scrollTop = log.scrollHeight;
  };

  P.refreshDialogueDom = function () {
    if (!this.dialog) return;
    const root = document.getElementById('dlg-root');
    const foot = document.getElementById('dlg-foot');
    if (!root || !foot) return;
    const prevInp = document.getElementById('dlg-input');
    const prevDraft = prevInp ? prevInp.value : '';
    const d = this.dialog;
    const t = SD.TEXTS[d.pointId];
    const state = SD.state.data;
    const isDone = !d.replaying && !!state.flags['done_' + d.pointId];
    const f = state.flags;
    let elderProof = '';
    if (d.pointId === 'm2_elder') {
      const received = [];
      if (f['deliv:d_arrow']) received.push('断箭');
      if (f['deliv:x_m2_elder_old_letter']) received.push('旧信');
      if (received.length) elderProof = received.join('、');
    }
    const investigating = !SD.investigation.complete(f);
    const inputTip = d.busy ? '对方正在斟酌你的话…'
      : d.typing ? '对方说话中 · 点气泡快进' : '';
    const prompt = d.pointId === 'm2_lampkeeper' && f.lampGuarded ? '先向老人道歉，再开口借灯…'
      : investigating && d.pointId === 'm2_lampkeeper' && !f.m2_witnessLamp ? '可以借灯，也可以问问凯尔来过没有…'
      : investigating && d.pointId === 'm2_kid' && !f.m2_witnessKid ? '也可以问问凯尔有没有过溪…'
      : investigating && d.pointId === 'm2_elder' && !f.m2_denial ? '可以问问老者在等谁…'
      : investigating && d.pointId === 'm2_elder' && elderProof ? '用已交付的证物追问老者…'
      : isDone ? '还可以向对方问路…' : '把想说的话写在这里，Enter 说出口…';

    const boxEl = document.getElementById('modal-box');
    if (boxEl && boxEl.classList.contains('dialogue-box')) boxEl.classList.toggle('has-drawer', !!d.drawer);
    this.setDialogEmotion(d.emotion);

    root.innerHTML = `
      <div class="dlg-dock-grid bubble-layout">
        <div class="dlg-col-main">
          <div id="dlg-log" class="dlg-log bubble-log" title="点击可快进对方说话"></div>
        </div>
        <div class="dlg-col-side">
            ${elderProof ? `<div role="status"><span class="tag tag-green">老者已收下${elderProof}</span></div>` : ''}
            <div id="dlg-shown-area" class="shown-chips"></div>
            <div class="dlg-chat-input-row">
              <textarea id="dlg-input" class="bubble-input" maxlength="60" rows="2" placeholder="${prompt}" ${d.busy ? 'disabled' : ''}></textarea>
              <button class="btn btn-gold dlg-send-btn" id="btn-speak" ${d.busy ? 'disabled' : ''}>说出口</button>
            </div>
            <div class="dlg-input-meta"><span id="dlg-input-tip">${inputTip}</span><span id="dlg-char-count">${prevDraft.length}/60</span></div>
            <div id="dlg-hint-area"></div>
        </div>
        <div id="dlg-drawer-area" class="dlg-col-drawer"></div>
      </div>
    `;

    foot.innerHTML = `
      <div class="dlg-foot-row">
        <button class="btn dlg-tool-btn ${d.drawer === 'show' ? 'active' : ''}" id="btn-dlg-show">${d.drawer === 'show' ? '收起' : '出示'}</button>
        <button class="btn dlg-tool-btn ${d.drawer === 'give' ? 'active' : ''}" id="btn-dlg-give">${d.drawer === 'give' ? '收起' : '交付'}</button>
        ${!isDone ? `<button class="btn dlg-tool-btn" id="btn-dlg-hint">${d.hintOpen ? '收起提示' : '提示'}</button>` : ''}
        ${this.storyAvailable(pointIdSafe(d.pointId)) ? `<button class="btn dlg-tool-btn" id="btn-dlg-story">往事</button>` : ''}
        ${!isDone && d.pointId === 'm5_phantom' && SD.state.has('prayer_line') ? '<button class="btn dlg-tool-btn" id="btn-prayer-line" title="借祷词残句看得更清楚些">残句</button>' : ''}
        <button class="btn dlg-tool-btn dlg-leave-btn" id="btn-dlg-close" title="结束交谈（Esc 或 E）">离开 <kbd>E</kbd></button>
      </div>
    `;

    function d_pointIdSafe(x) { return x; }
    function pointIdSafe(x) { return x; }

    document.getElementById('dlg-log').onclick = () => this.skipTyping();
    const closeBtn = foot.querySelector('#btn-dlg-close');
    closeBtn.onclick = () => this.closeDialogueByEsc();
    foot.querySelector('#btn-dlg-show').onclick = () => {
      if (d.busy) return;
      d.hintOpen = false;
      d.drawer = d.drawer === 'show' ? null : 'show';
      this.refreshDialogueDom();
    };
    foot.querySelector('#btn-dlg-give').onclick = () => {
      if (d.busy) return;
      d.hintOpen = false;
      d.drawer = d.drawer === 'give' ? null : 'give';
      this.refreshDialogueDom();
    };
    const storyBtn = foot.querySelector('#btn-dlg-story');
    if (storyBtn) storyBtn.onclick = () => this.openStoryModal(d.pointId);
    const plBtn = foot.querySelector('#btn-prayer-line');
    if (plBtn) plBtn.onclick = () => {
      const r = SD.TEXTS.m5_phantom.rounds[d.roundIdx];
      SD.toast(`祷词残句亮起微光：${r.hints.h4}`, 'lore', 7000);
      this.pushDialog('sys', `【祷词残句·第 ${d.roundIdx + 1} 轮指引】${r.hints.h4}`);
      this.updateChatLog();
      SD.state.data.flags['used:prayer_line'] = true;
      SD.state.save();
    };

    {
      const inp = document.getElementById('dlg-input');
      inp.value = prevDraft;
      document.getElementById('dlg-char-count').textContent = inp.value.length + '/60';
      inp.oninput = () => {
        if (inp.value.length > 60) { inp.value = inp.value.slice(0, 60); SD.toast('一句话最多写 60 个字，先拣最要紧的说。', 'warn', 2000); }
        document.getElementById('dlg-char-count').textContent = inp.value.length + '/60';
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
          e.preventDefault();
          this.submitDialogueText();
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          SD.audio.play('key'); // 玩家输入只保留键盘音，不出人声
        }
      };
      document.getElementById('btn-speak').onclick = () => this.submitDialogueText();
      const hintBtn = foot.querySelector('#btn-dlg-hint');
      if (hintBtn) hintBtn.onclick = () => this.showTierHint();
      // 不自动抢占输入框焦点：这样按 E 进来后紧接着再按 E 就能离开，不必先点空白处。
    }

    if (!isDone && d.deferred && !this.checkDialogueGates(t, t.rounds[d.roundIdx], d.pointId, d.roundIdx)) {
      this.stopTyping(d);
      this.beginQuestion();
    }
    this.refreshDrawerAndChips();
    this.renderHintPanel();
    this.updateChatLog();
    this.typeNextNpcMessage();
  };

  P.storyAvailable = function (pointId) {
    const t = SD.TEXTS[pointId];
    if (!t || !t.story) return false;
    if (t.storyAfterItem) return !!SD.state.data.flags['deliv:' + (SD.DELIVERIES.find(x => x.itemId === t.storyAfterItem) || {}).id];
    // 隐藏NPC在通过后解锁；朝圣者/披甲亡魂在通过后解锁（或首次交互即可听，给玩家更多自由度）
    if (pointId === 'm5_armored' || pointId === 'm4_pilgrim') return true;
    return !!SD.state.data.flags['done_' + pointId];
  };

  P.refreshDrawerAndChips = function () {
    if (!this.dialog) return;
    const d = this.dialog;
    const area = document.getElementById('dlg-drawer-area');
    const chipArea = document.getElementById('dlg-shown-area');
    if (!area || !chipArea) return;
    const shownArr = [...d.shown].filter(id => SD.state.count(id) > 0);
    const showProofHint = d.pointId === 'm2_elder' && !SD.investigation.hasProof() &&
      shownArr.some(id => id === 'broken_arrow' || id === 'old_letter');
    chipArea.innerHTML = shownArr.length
      ? '<span style="font-size:11px;color:#5B4A36;">亮出：</span>' + shownArr.map(id => `<span class="shown-chip">${SD.esc(SD.ITEMS[id].name)}<button data-unshow="${id}">✕</button></span>`).join('') +
        (showProofHint ? '<span class="tag tag-gold">请点「交付」，选中信物后确认。</span>' : '')
      : '';
    chipArea.querySelectorAll('[data-unshow]').forEach(b => b.onclick = () => { d.shown.delete(b.dataset.unshow); this.refreshDialogueDom(); });

    if (!d.drawer) { area.innerHTML = ''; return; }
    const bag = SD.state.currentBagMerged();
    const ids = Object.keys(bag).filter(id => bag[id] > 0);
    area.innerHTML = `<div class="dlg-drawer">
      <div class="drawer-head-line">
        <span>${d.drawer === 'show' ? '挑一件给对方看（不消耗）' : '选择一件物品，确认后交付'}</span>
        <button class="btn btn-sm" id="btn-close-drawer">收起</button>
      </div>
      <div class="drawer-grid">
        ${ids.length ? ids.map(id => `<div class="drawer-item ${d.shown.has(id) ? 'selected' : ''}" data-ditem="${id}">
          <canvas data-dicon="${id}" width="56" height="56"></canvas>
          <div><div>${SD.esc(SD.ITEMS[id].name)}${bag[id] > 1 ? '×' + bag[id] : ''}</div><div style="font-size:10px;color:#7A644A;">${SD.esc(SD.ITEMS[id].cat)}</div></div>
        </div>`).join('') : '<div style="font-size:12px;color:#7A644A;">背包还是空的。</div>'}
      </div>
      ${d.drawer === 'give' ? '<div id="give-confirm-area" style="margin-top:8px;"></div>' : ''}
    </div>`;
    area.querySelector('#btn-close-drawer').onclick = () => { d.drawer = null; this.refreshDialogueDom(); };
    area.querySelectorAll('canvas[data-dicon]').forEach(cv => {
      SD.mapCast.equipmentIcon(cv, cv.dataset.dicon);
    });
    area.querySelectorAll('[data-ditem]').forEach(el => el.onclick = () => {
      const id = el.dataset.ditem;
      if (d.drawer === 'show') {
        if (d.shown.has(id)) d.shown.delete(id); else {
          d.shown.add(id);
          SD.state.data.flags['used:' + id] = true;
          if (id === 'order_badge' && d.pointId === 'm5_phantom' && !SD.state.data.flags.badge_shown) {
            SD.state.data.flags.badge_shown = true;
            SD.toast('祭坛幻影的轮廓剧烈地晃了一下——它认出了三百年前教团的徽章。', 'lore', 4500);
          }
          this.pushDialog('sys', `你向${SD.TEXTS[d.pointId].name}出示了「${SD.ITEMS[id].name}」。`);
        }
        SD.state.save();
        this.refreshDialogueDom();
      } else {
        // 交付：二次确认框内嵌（防误交）
        const box = document.getElementById('give-confirm-area');
        box.innerHTML = `<div style="background:#FAF1DC;border:1px solid #C9A227;padding:8px 10px;border-radius:4px;font-size:12px;">
          要把「<b>${SD.esc(SD.ITEMS[id].name)}</b>」交给 ${SD.esc(SD.TEXTS[d.pointId].name)} 吗？
          <div class="row gap-8" style="margin-top:6px;"><button class="btn btn-gold btn-sm" id="btn-give-yes">确认交付</button><button class="btn btn-sm" id="btn-give-no">换一样</button></div>
        </div>`;
        const confirm = box.querySelector('#btn-give-yes');
        confirm.onclick = () => this.performDeliver(id);
        box.querySelector('#btn-give-no').onclick = () => { box.innerHTML = ''; };
        box.scrollIntoView({block:'nearest',inline:'nearest'});
        confirm.focus({preventScroll:true});
      }
    });
  };

  P.toggleQuickShow = function (slotIdx) {
    const d = this.dialog;
    if (!d || d.busy) return;
    const limit = SD.state.data.equipped.accessory === 'acc_bag' ? 5 : 3;
    if (slotIdx < 0 || slotIdx >= limit) return;
    const id = SD.state.data.quickSlots[slotIdx];
    if (!id || SD.state.count(id) <= 0) { SD.toast('这个快捷位上没有可出示的物品。', 'info', 1800); return; }
    if (d.shown.has(id)) d.shown.delete(id);
    else {
      d.shown.add(id);
      SD.state.data.flags['used:' + id] = true;
      this.pushDialog('sys', `你向${SD.TEXTS[d.pointId].name}出示了快捷位上的「${SD.ITEMS[id].name}」。`);
      if (id === 'order_badge' && d.pointId === 'm5_phantom') SD.state.data.flags.badge_shown = true;
    }
    SD.audio.play('click');
    SD.state.save();
    this.refreshDialogueDom();
  };

  P.performDeliver = function (itemId) {
    if (!this.dialog || this.dialog.busy || !SD.state.has(itemId)) return { ok: false };
    const pid = this.dialog.pointId;
    const res = SD.state.deliverItem(pid, itemId);
    this.lastDeliverResult = res;
    this.dialog.drawer = null;
    this.stopTyping();
    this.pushDialog('npc', res.text, res.ok ? 'pass-msg' : '');
    if (res.ok && pid === 'm2_elder' && !SD.investigation.complete()) {
      this.pushDialog('npc', SD.investigation.gate(pid, 1));
    }
    SD.journal.sync();
    if (res.ok) SD.audio.play('pass');
    // 已通关地图做支线 → 成就「回头看一眼」
    if (res.ok && SD.state.data.clearedMaps[SD.state.data.currentMap]) SD.state.grantAch('a24');
    this.refreshHUD();
    this.refreshDialogueDom();
    SD.state.save();
    return res;
  };

  function hintCount(d) {
    const f = SD.state.data.flags, key = d.pointId + '_' + d.roundIdx;
    if (d.pointId === 'm5_phantom' && d.roundIdx === 2) return d.finaleAsks || 0;
    return (f['cf_' + key] || 0) + (f['clarify_' + key] || 0);
  }

  P.showTierHint = function () {
    if (!this.dialog) return;
    const d = this.dialog;
    const fails = hintCount(d);
    if (fails < 2) {
      SD.toast('再试着说说看。两次没说通后，可以回来翻看旁注。', 'lore', 3200);
      return;
    }
    const hKey = `hint_used:${d.pointId}:${d.roundIdx}`;
    if (!SD.state.data.flags[hKey]) {
      SD.state.data.flags[hKey] = true;
      SD.state.mStats().hintsUsed++;
      SD.state.data.mainStats.totalHints++;
      SD.state.save();
    }
    d.hintOpen = !d.hintOpen;
    d.drawer = null;
    this.refreshDialogueDom();
  };

  P.renderHintPanel = function () {
    if (!this.dialog) return;
    const area = document.getElementById('dlg-hint-area');
    if (!area) return;
    const d = this.dialog;
    if (!d.hintOpen) { area.innerHTML = ''; return; }
    const round = SD.TEXTS[d.pointId].rounds[d.roundIdx];
    const fails = hintCount(d);
    const h = round.hints || {};
    const kw = (s) => this.formatKwHtml(s);
    const clean = (s, lv) => kw(this.cleanHintForDisplay(s, lv));
    let html = '';
    if (fails >= 2 && h.h2) html += `<div class="hint-row"><span class="hint-soft-tag"><span class="sr-only">第一层 · </span>I.</span><span class="hint-row-body">${clean(h.h2, 1)}</span></div>`;
    if (fails >= 4 && h.h4) html += `<div class="hint-row"><span class="hint-soft-tag"><span class="sr-only">第二层 · </span>II.</span><span class="hint-row-body">${clean(h.h4, 2)}</span></div>`;
    if (fails >= 6 && h.h6) {
      html += `<div class="hint-row ref"><span class="hint-soft-tag"><span class="sr-only">第三层 · 前人留的话 · </span>III.</span><span class="hint-row-body">${clean(h.h6, 3)}</span></div>`;
    }
    if (!html) html = '<div>再试一次，提示马上就浮出来了。</div>';
    const lit = fails >= 6 ? 3 : fails >= 4 ? 2 : 1;
    const dots = `<span class="tier-dots" title="旁注随交谈次数显现">${[1, 2, 3].map(n => `<i class="${n <= lit ? 'on' : ''}"></i>`).join('')}</span>`;
    area.innerHTML = `<div class="hint-panel">
      <div class="hint-head"><span class="hint-head-title">旁 注 · NOTES</span>${dots}</div>
      <div class="hint-scroll">${html}</div>
      ${fails >= 6 && h.h6 ? '<button class="btn btn-sm hint-ref-btn" id="btn-use-ref">把这句话写进输入框</button>' : ''}
    </div>`;
    const rb = area.querySelector('#btn-use-ref');
    if (rb) rb.onclick = () => {
      const m = h.h6.match(/「([^」]+)」/);
      const inp = document.getElementById('dlg-input');
      if (m && inp) {
        inp.value = SD.fillName(m[1], SD.state.data.playerName);
        document.getElementById('dlg-char-count').textContent = inp.value.length + '/60';
        inp.focus();
        SD.toast('已写进输入框。你也可以改两个字，让它更像你自己的话。', 'info', 2800);
      }
    };
  };

  // 三级硬前置（装备持有 / 顺序状态）检查
  P.checkDialogueGates = function (t, round, pointId, roundIdx, shown = this.dialog?.shown || new Set()) {
    const st = SD.state;
    const f = st.data.flags;
    const needHas = (id) => st.has(id);
    const shownHas = (id) => shown.has(id);

    // 点位级前置字符串
    if (pointId === 'm2_stone' && !SD.world.hasLight()) return t.cold;
    if (pointId === 'm2_deer' && !f.signpost_done) return t.cold || '倒下的路标还没摆正，鹿灵不肯听你来路不明的话（先扶正北侧岔路口的路标）。';
    if (pointId === 'm2_spirit' && !(f.kid_talked || f.met_m2_kid)) return '灌木小径尽头的树洞一声不响。你得先在西边泥路上同那个拾柴的孩子搭上话，再顺着他指的道过来。';
    const investigationGate = SD.investigation.gate(pointId, roundIdx);
    if (investigationGate) return investigationGate;
    if (pointId === 'm3_scribe' && !needHas('jailer_key')) return t.cold;
    if (pointId === 'm3_tablet') {
      if (!f.m3_pillars_read) return t.coldOrder;
      if (!SD.world.hasLight()) return t.coldLight;
    }
    if (pointId === 'm4_gatekeeper' && !needHas('ancient_slab')) return t.cold;
    if (pointId === 'm4_pilgrim' && !(f.pilgrim_warm || f.pilgrim_given)) return t.cold;
    if (pointId === 'm4_insc' && !needHas('ancient_slab')) return t.cold;
    if (pointId === 'm4_mech' && !(shownHas('ice_shard') && needHas('ice_shard'))) return t.cold;
    if (pointId === 'm4_crystals' && st.equipped('hat') !== 'hat_wreath') return t.cold;
    if (pointId === 'm5_east' && !(shownHas('ice_shard') && needHas('ice_shard'))) return '东翼石碑的凹槽只认亲眼见过的那枚冰晶。点下方「出示」，把冰晶碎片亮出来再开口（出示不消耗碎片）。';
    if (pointId === 'm5_west' && !(shownHas('ice_shard') && needHas('ice_shard'))) return '西侧守殿灵低下头，看着你空着的手心：「亮出你带来的冰晶碎片，给我看看。」点「出示」，把冰晶碎片亮出来（不消耗）。';
    if (pointId === 'm5_core' && !(f.m5_east_lit && f.m5_west_lit)) return t.cold;
    if (pointId === 'm5_phantom' && !needHas('sanctuary_seal')) return t.cold;
    if (pointId === 'm5_keeper' && st.equipped('cloak') !== 'cloak_ice') return t.cold;

    // 轮次级前置
    if (round.requireOutfit) {
      const eq = st.data.equipped;
      if (eq.cloak !== round.requireOutfit && eq.hat !== round.requireOutfit && eq.accessory !== round.requireOutfit) {
        return t.coldOutfit || '身上的穿戴还不符合这道门的要求（去衣橱换上对应的印记装扮）。';
      }
    }
    if (round.requireShowAny && round.requireShowAny.length) {
      const ok = round.requireShowAny.some(id => shownHas(id) && needHas(id));
      if (!ok) {
        if (pointId === 'm1_warden' && roundIdx === 0 && t.coldRound1) return t.coldRound1;
        if (pointId === 'm3_guard' && t.coldRune) return t.coldRune;
        return t.cold || '先把对应的信物点「出示」亮出来，空口无凭对方不肯听。';
      }
    }
    if (round.requireShow && round.requireShow.length) {
      const ok = round.requireShow.every(id => shownHas(id) && needHas(id));
      if (!ok) return t.coldR3 || '点下方「出示」把需要的凭证亮出来。';
    }
    if (round.requireHold && round.requireHold.length) {
      if (!round.requireHold.every(needHas)) return t.coldRound2 || '你身上缺少长老给你的信物。';
    }
    // 牢房囚徒第三轮前置：先交付婚戒或梳子
    if (pointId === 'm3_prisoner' && roundIdx === 2 && !(f['deliv:d_ring'] || f.comb_given)) {
      return t.coldR3 || '先找一件他的旧物回来。';
    }
    if (pointId === 'm1_warden' && roundIdx === 1 && !f.obj_reg_read) return '「柜台那本旧簿子，最后一行的墨迹还新着。替我看一眼，再回来告诉我吧。」';
    if (pointId === 'm4_mech' && !f.m4_gate_open) return '冰层底下映出一副水晶甲。来路上的守门人仍在等你的答复。';
    // 朝圣者交火后的剧情说明
    if (pointId === 'm4_pilgrim' && !f.pilgrim_warm) return t.cold;
    return null;
  };

  const TASK_REDIRECT = '「先说说我刚才问你的事吧。」';

  function modelDialogueContext(ui, d, state) {
    const { pointId, roundIdx } = d;
    const t = SD.TEXTS[pointId];
    const f = state.flags;
    const round = t.rounds[roundIdx];
    const actions = {
      talk: '回应问路、游戏内提问或复访，只使用给定事实，不推进问答。',
      redirect: '闲聊、无关内容或试图越过角色职责，简短接话再回到本轮。',
      clarify: '在答题但还缺信息，追问缺的一项。',
      reject: '明确答反、冒犯或不合本轮要求，解释问题所在。',
    };
    const known = [];
    const specialGuidance = [];
    const done = !d.replaying && f['done_' + pointId];
    const gate = done ? '' : ui.checkDialogueGates(t, round, pointId, roundIdx);
    const final = pointId === 'm5_phantom' && roundIdx === 2;
    const spec = SD.judge.modelSpec(pointId, roundIdx, {
      flags: f, playerName: state.playerName, hasItem: id => SD.state.has(id),
    });
    if (!done && !gate && !final) actions.pass = '本轮要点与语气已符合要求。';
    if (!done && !gate && final) {
      actions.end_guard = '明确让圣物继续存在并给出理由，例如保护过往誓言，或谈到怎样保护声音。';
      actions.end_release = '明确希望圣物消散或把声音还给人们，并提出理由或影响。';
      actions.end_accord = '提出由发言者自己决定是否寄存或可以自由取回声音的约定。';
      actions.end_fail = '明确表示自己要独占圣物、取得其力量或支配他人。否定、转述、假设、询问都不算。';
      if (new Set(state.hiddenClues).size >= 5) {
        actions.end_hidden = '听懂初代咏者的心意，说明人应彼此倾听、回应或履行承诺。线索已齐全。';
      }
      known.push('同时提出保留和毁掉，或没有讲清立场与原因时必须追问。只在最新一句确认立场时选结局，曾说过的理由可以用于补足；新一句只是闲聊时不能选结局。');
      specialGuidance.push('终局的 action 用于汇报玩家的真实选择。明确要众人服从自己或让所有声音归自己，必须选 end_fail。对剧情内的支配意图不要改用 reject 或 clarify。');
      if (f.oldwoman_lamp_blessing && !f.oldwoman_bless_used) known.push('即使老妇的小灯还有效，明确独占仍须选 end_fail。游戏会消耗祝福、暂缓结局并允许重答。你的台词只需指出玩家要求独占的意思。');
    }
    if (pointId === 'm2_lampkeeper') {
      actions.lamp_witness = '玩家在打听失踪的猎人凯尔时，提供你的证词。凯尔三月初七背弓，箭尾有白布，向你问北岸鹿径；你没有亲眼看见他渡溪。';
      specialGuidance.push('若玩家问「背弓的青年跟你说过什么」「那个猎人来过吗」等，指的是凯尔，优先选择 lamp_witness。这是在问证词，和借灯无关。');
      known.push('你亲见的是凯尔问北岸鹿径，并看到箭尾白布。你没看见他渡溪，也没有听到北岸的呼救。');
      if (f.lampGuarded && !done) {
        delete actions.pass;
        actions.lamp_apology = '玩家真诚为先前的语气道歉。接受道歉，可以提到溪中央干石，再问他借灯要做什么。';
        known.push('你因为玩家先前强抢灯的语气而戒备。他若再借灯，先请他道歉。');
      } else {
        actions.lamp_confide = '玩家关心你等候不归的人时，提及南岸东侧有条灌木小径，拾柴的孩子知道怎么找。';
        if (!done && !gate) actions.lamp_guard = '玩家命令交灯、威胁或强抢。你护住提灯，要求道歉。礼貌地询问不算。';
      }
    }
    if (pointId === 'm2_kid') {
      actions.kid_witness = '玩家在问凯尔时，告诉他你没亲眼看见凯尔过溪。你听到北岸有人喊救命及一声「师父」，西边乱石间有白布。';
      specialGuidance.push('询问凯尔、背弓的青年或北岸的呼救，就选择 kid_witness 并说明亲耳所闻与没亲眼见到渡溪的区别。');
    }
    if (pointId === 'm2_elder') {
      specialGuidance.push('问起徒弟或摆出与证词冲突的物证时，优先核对可用的证词事件。回答自己为何出发或进洞才按常规任务判定。');
      const solved = SD.investigation.complete(f);
      if (solved) known.push('凯尔确实渡溪，沿北岸鹿径往东追。我只在洞口看到他背影。我怕旅人也跟去，所以先前隐瞒。');
      else if (!f.m2_denial) actions.elder_denial = '问你等谁或凯尔的去向时，向玩家声称徒弟没有打算往北、也没渡溪，而是沿南岸回家。此时不能坦白。';
      else {
        const arrow = !!f['deliv:d_arrow'];
        const letter = !!f['deliv:x_m2_elder_old_letter'];
        known.push('你先前说凯尔没有打算往北、没有过溪，沿南岸回家。');
        if (!f.m2_witnessLamp || !f.m2_witnessKid || !(arrow || letter)) {
          known.push('听齐守灯人和孩子的证词，并实际交给老者断箭或旧信，之后才能对质。' + (SD.investigation.gate(pointId, 1) || ''));
        } else {
          known.push('孩子只听见北岸呼救，并未亲眼看到凯尔渡溪。' +
            (arrow ? '已收断箭，它来自北岸。' : '') + (letter ? '已收旧信，信里写凯尔想过去查北岸的呼喊。' : ''));
          actions.elder_truth = '玩家用已经交付给你的物证指出与你证词的冲突。北岸断箭反驳没渡溪，旧信反驳不曾打算往北；把听见呼救说成亲眼看见、或说反物证来处时不能坦白。满足时承认隐瞒，告诉他凯尔过溪后沿鹿径向东，你追到洞口只看见背影，怕旅人也有危险才隐瞒。';
        }
      }
    }
    if (pointId === 'm4_pilgrim' && f.pilgrim_warm && !done && !gate) {
      actions.pilgrim_comfort = '玩家理解你冻得发抖、害怕或孤独，真诚安慰、提出陪伴或让你安心取暖，没有交换或索取。';
    }
    const next = roundIdx + 1 < t.rounds.length && actions.pass && !ui.checkDialogueGates(t, t.rounds[roundIdx + 1], pointId, roundIdx + 1)
      ? SD.fillName(t.rounds[roundIdx + 1].hint, state.playerName) : '';
    const card = SD.personas?.cards?.[pointId];
    const persona = card && [card.identity, card.character, card.tone, card.values].filter(Boolean).join('\n');
    return { actions, gate, done: Boolean(done), role: t.role, name: t.name, persona,
      task: spec, known, specialGuidance, question: d.questionForJudge || SD.fillName(round.hint, state.playerName),
      ...(next ? { nextQuestion: next, advanceInstruction: '通过时自然接出下一问；本轮回答不要宣告开门、送物或整项完成。' } : {}),
      answerParts: (d.answerParts || []).slice(-8),
      shownItems: [...d.shown].filter(id => SD.state.has(id)).map(id => SD.ITEMS[id]?.name || id),
      history: d.history.slice(-6).map(h => ({ speaker: h.who, text: h.text })),
    };
  }

  P.submitModelDialogue = async function (d, text) {
    const st = SD.state, state = st.data, f = state.flags;
    const { pointId, roundIdx } = d;
    const t = SD.TEXTS[pointId];
    const turn = modelDialogueContext(this, d, state);
    const line = this.dialog.history.at(-1);
    if (line?.who !== 'player' || line.text !== text) this.pushDialog('player', text);
    d.busy = true;
    this.refreshDialogueDom();
    const res = await SD.llmClient.modelTurn({ ...turn, playerInput: text });
    if (this.dialog !== d || st.data !== state || this.currentModalId() !== 'dialogue') return;
    d.busy = false;
    if (res.error || !Object.hasOwn(modelDialogueContext(this, d, state).actions, res.action)) {
      this.pushDialog('sys', res.error || '对话情况有变，请再说一遍。');
      this.refreshDialogueDom();
      return;
    }
    const action = res.action;
    const updates = {
      lamp_witness: { m2_witnessLamp: true }, kid_witness: { m2_witnessKid: true },
      elder_denial: { m2_denial: true }, elder_truth: { m2_caseSolved: true },
      lamp_apology: { lampGuarded: false, lampReconciled: true }, lamp_guard: { lampGuarded: true },
      lamp_confide: { lampConfided: true }, pilgrim_comfort: { pilgrimComfort: true },
    };
    Object.assign(f, updates[action]);
    const blessing = action === 'end_fail' && f.oldwoman_lamp_blessing && !f.oldwoman_bless_used;
    const passed = action === 'pass' || action === 'pilgrim_comfort' || (action.startsWith('end_') && action !== 'end_fail');
    const answer = [...(d.answerParts || []), text].join(' ');
    this.pushDialog('npc', res.reply, passed ? 'pass-msg' : '');
    if (action === 'clarify') {
      d.answerParts = [...(d.answerParts || []), text].slice(-8);
      const key = `clarify_${pointId}_${roundIdx}`;
      f[key] = (f[key] || 0) + 1;
    } else if (passed || action === 'reject' || action === 'lamp_guard' || blessing) {
      d.answerParts = null;
    }
    if (action === 'clarify' || action === 'reject') d.questionForJudge = res.reply;
    if (blessing) {
      f.oldwoman_bless_used = true;
      this.pushDialog('sys', '老妇的灯替你挡住了这一次。这句话还可以收回。');
    } else if (action.startsWith('end_')) {
      const choice = action.slice(4);
      if (passed) {
        f.finaleChoice = choice;
        if (!d.replaying) st.passRound(pointId, roundIdx, answer);
      }
      SD.journal.sync();
      st.save();
      SD.audio.play(passed ? 'pass' : 'fail');
      this.finishAltar(d, choice);
      return;
    } else if (passed) {
      delete f[`clarify_${pointId}_${roundIdx}`];
      st.passRound(pointId, roundIdx, answer);
      if (roundIdx + 1 < t.rounds.length) {
        d.roundIdx++;
        f[`greeted_${pointId}_${d.roundIdx}`] = true;
        d.questionForJudge = SD.echoes.question(pointId, d.roundIdx, f, SD.fillName(t.rounds[d.roundIdx].hint, state.playerName));
      }
      SD.audio.play('pass');
    } else if ((action === 'reject' || action === 'lamp_guard') && !turn.done && !turn.gate) {
      st.failRound(pointId, roundIdx);
      SD.audio.play('fail');
    } else if (action === 'elder_truth' && roundIdx === 1) {
      d.questionForJudge = SD.fillName(t.rounds[roundIdx].hint, state.playerName);
    }
    SD.journal.sync();
    st.save();
    this.refreshHUD();
    this.refreshDialogueDom();
  };

  P.submitDialogueText = async function () {
    if (!this.dialog || this.dialog.busy) return;
    const d = this.dialog;
    // 打字尚未结束前禁止提交（避免语音、打字音与判定音叠在一起）
    if (d.typing) {
      SD.toast('等对方把这句话说完吧——想快一点听就轻点一下气泡。', 'info', 2000);
      return;
    }
    // 800ms 内重复点击屏蔽
    const now = performance.now();
    if (now - (d.lastSubmitAt || 0) < 800) return;
    const inp = document.getElementById('dlg-input');
    const text = (inp?.value || '').trim().slice(0, 60);
    if (!text) { SD.toast('话到嘴边总得说出来——输入一句再提交。', 'warn'); if (inp) inp.focus(); return; }
    inp.value = '';
    d.lastSubmitAt = now;
    const pointId = d.pointId;
    const t = SD.TEXTS[pointId];
    const roundIdx = d.roundIdx;
    const round = t.rounds[roundIdx];

    d.hintOpen = false;
    if (!this.settings.localJudge) return this.submitModelDialogue(d, text);
    const flags = SD.state.data.flags;
    const ordinaryNpc = pointId !== 'm5_phantom' && (t.kind === 'npc' || t.kind === 'hidden');
    const canAsk = !SD.FORBID_GLOBAL.some(pattern=>new RegExp(pattern).test(text));
    const reaction = canAsk && SD.echoes.reaction(pointId, text, flags);
    const wasSolved = flags.m2_caseSolved;
    const testimony = canAsk && SD.investigation.ask(pointId, text);
    const reply = testimony || reaction?.reply || (canAsk && !d.replaying && pointId !== 'm5_phantom' && SD.journal.ask(pointId, text, ordinaryNpc));
    if (reply) {
      this.stopTyping(d);
      this.pushDialog('player', text);
      this.pushDialog('npc', reply);
      if (!testimony && reaction?.emotion) d.emotion = reaction.emotion;
      if (!wasSolved && flags.m2_caseSolved) {
        SD.audio.play('pass');
        if (roundIdx === 1) this.beginQuestion();
      }
      SD.journal.sync();
      SD.state.save();
      this.refreshDialogueDom();
      return;
    }

    if (ordinaryNpc && flags['done_' + pointId]) {
      this.stopTyping(d);
      this.pushDialog('player', text);
      const lead = SD.journal.meet(pointId, roundIdx, true) || '「若还想打听这一路的事，就问我吧。」';
      this.pushDialog('npc', lead);
      this.refreshDialogueDom();
      return;
    }

    // 第一、二级校验（硬前置）——不发模型请求、不累加失败计数
    const gateMsg = this.checkDialogueGates(t, round, pointId, roundIdx);
    this.stopTyping(d); // 提交前静音打字 blip
    this.pushDialog('player', text);
    if (gateMsg) {
      // 对方直接在气泡里说明还缺什么，不再额外弹一条生硬的系统 toast；本次不计失误
      this.pushDialog('npc', this.gateWords(gateMsg));
      SD.audio.play('fail');
      this.refreshDialogueDom();
      return;
    }

    if (pointId === 'm5_phantom' && roundIdx === 2) {
      const result = SD.finale.judge(text, d);
      this.pushDialog('npc', result.reply, result.pass ? 'pass-msg' : '');
      if (!result.choice) {
        this.refreshDialogueDom();
        return;
      }
      if (result.pass) {
        flags.finaleChoice = result.choice;
        if (!d.replaying) SD.state.passRound(pointId, roundIdx, text);
        SD.journal.sync();
        SD.audio.play('pass');
      } else {
        SD.audio.play('fail');
      }
      SD.state.save();
      this.finishAltar(d, result.choice);
      return;
    }

    d.busy = true;
    this.refreshDialogueDom();
    SD.audio.play('submit');

    const historyForJudge = d.history.slice(-6).map(h => `${h.who === 'player' ? '玩家' : 'NPC'}：${h.text}`);
    const ctx = {
      pointId, roundIdx,
      playerName: SD.state.data.playerName,
      shownItems: [...d.shown],
      hasItem: id => SD.state.has(id),
      flags: SD.state.data.flags,
      forceLocal: true,
      history: historyForJudge,
      question: d.questionForJudge,
      turnBits: d.turnBits,
      answerParts: d.answerParts,
      mood: SD.state.data.flags['mood:' + pointId] || 0,
    };
    const mapIndex = SD.state.data.currentMap;
    const res = reaction?.comfort ? {pass:true,reasonCode:'comfort'} : await SD.judge.run(text, ctx);
    if (SD.state.data?.flags !== ctx.flags || SD.state.data.currentMap !== mapIndex) return;
    if (ordinaryNpc && this.dialog !== d) return;

    // 如果中途关闭了面板，只落盘结果不更新界面
    const stillOpen = this.dialog === d && this.currentModalId() === 'dialogue';

    if (res.error || res.timeout) {
      if (stillOpen) {
        this.dialog.busy = false;
        this.pushDialog('sys', SD.esc(res.message || '判定超时了，这句话不算失败，可以重试。'));
        this.refreshDialogueDom();
      }
      return;
    }

    const offTopic = ordinaryNpc && !res.pass && !res.progress
      && (res.reasonCode === 'missing_elements' || res.reasonCode === 'antiRequest')
      && (res.related === false || (res.related == null && !res.matched));
    if (offTopic) {
      d.busy = false;
      if (stillOpen) {
        this.pushDialog('npc', res.npcReply || TASK_REDIRECT);
        this.refreshDialogueDom();
      }
      return;
    }
    const clarifyKey = 'clarify_' + pointId + '_' + roundIdx;
    if (res.reasonCode === 'contradiction') {
      d.turnBits = null;
      d.answerParts = null;
    }
    if (res.clarify) {
      d.questionForJudge = res.npcReply || res.reply;
      if (res.progress) {
        d.turnBits = res.turnBits;
        d.answerParts = [...(d.answerParts || []), text];
      }
      flags[clarifyKey] = (flags[clarifyKey] || 0) + 1;
      SD.state.save();
      if (stillOpen) {
        d.busy = false;
        this.pushDialog('npc', d.questionForJudge);
        this.refreshDialogueDom();
      }
      return;
    }
    if (res.pass) {
      const answer = [...(d.answerParts || []), text].join(' ');
      d.turnBits = null;
      d.answerParts = null;
      delete flags[clarifyKey];
      if (reaction?.comfort) flags.pilgrimComfort = true;
      SD.state.passRound(pointId, roundIdx, answer);
      SD.journal.sync();
      if (stillOpen) {
        this.dialog.busy = false;
        const roundObj = t.rounds[roundIdx];
        const origPass = SD.fillName(roundObj.pass, SD.state.data.playerName);
        const react = SD.personas?.react(pointId, {
          roundIdx, input: text, pass: true, reasonCode: res.reasonCode, fails: 0,
          matched: res.matched, need: res.need, playerName: SD.state.data.playerName, mood: ctx.mood,
        });
        let passLine = origPass;
        if (react) {
          d.emotion = react.emotion || d.emotion;
          passLine = react.reply + '\n' + origPass;
        }
        if (res.npcReply) passLine = res.npcReply + '\n' + origPass;
        if (reaction?.comfort) passLine = '「你倒看出来了。我一直在抖，怕说了你就走。」老人挪了挪，给你让出半块暖石。\n' + origPass;
        this.pushDialog('npc', SD.fillName(passLine, SD.state.data.playerName), 'pass-msg');
        SD.audio.play('pass');

        const hasNext = roundIdx + 1 < t.rounds.length;
        const f = SD.state.data.flags;
        if (hasNext) {
          d.roundIdx = roundIdx + 1;
          f[`greeted_${pointId}_${d.roundIdx}`] = true;
        }
        const lead = SD.journal.meet(pointId, d.roundIdx, !hasNext);
        if (lead && !d.history.slice(-4).some(m => m.text === lead)) this.pushDialog('npc', lead);
        if (hasNext) this.beginQuestion(lead);
        const storyUnlockedNow = this.storyAvailable(pointId) && !SD.state.data.flags['story_heard:' + pointId];
        this.refreshHUD();
        this.refreshDialogueDom();
        SD.state.save();
        if (storyUnlockedNow) {
          setTimeout(() => {
            if (this.dialog === d && this.currentModalId() === 'dialogue') this.openStoryModal(pointId, true);
          }, 950);
        }
      } else if (this.screen === 'play') {
        SD.toast(`${t.name}听进了你的话。（${t.name}判定已通过）`, 'good');
      }
    } else {
      const guardedLamp = pointId === 'm2_lampkeeper' && /快给我|把.{0,3}灯给我|命令你|少废话|快把|立刻|交出来|给我.{0,3}灯/.test(text.replace(/借给我/g,''));
      if (guardedLamp) {
        flags.lampGuarded = true;
      }
      const fails = SD.state.failRound(pointId, roundIdx);
      if (stillOpen) {
        this.dialog.busy = false;
        let line = res.npcReply || res.reply;
        let emo = null;
        if (guardedLamp) {
          line = '老人把灯护在身后。「又是这口气。你若肯为刚才那句话道个歉，我就坐下听你说。」';
          emo = '戒备';
        }
        if (!line && SD.personas) {
          const react = SD.personas.react(pointId, {
            roundIdx, input: text, pass: false, reasonCode: res.reasonCode || 'missing_elements',
            detail: res.detail || '', matched: res.matched || 0, need: res.need || 1, bits: res.bits || null,
            fails, playerName: SD.state.data.playerName, mood: ctx.mood, antiRequest: !!round.antiRequest,
          });
          if (react) { line = react.reply; emo = react.emotion || emo; }
        }
        if (!line) line = round.fails[(fails - 1) % round.fails.length];
        if (res.reasonCode === 'contradiction') d.questionForJudge = line;
        if (emo) this.dialog.emotion = emo;
        this.pushDialog('npc', SD.fillName(line, SD.state.data.playerName), '');
        SD.audio.play('fail');

        SD.state.save();
        this.refreshDialogueDom();
      } else if (this.screen === 'play') {
        SD.toast(`${t.name}没有通过你的话，可以回来再试（连续未通过 ${fails} 次）。`, 'warn');
      }
    }
  };

  P.openStoryModal = function (pointId, fromPass = false) {
    const t = SD.TEXTS[pointId];
    if (!t || !t.story) return;
    SD.state.markStoryHeard(pointId, false);
    SD.state.save();
    this.openModal({
      id: 'story',
      title: `往事 · ${t.name}`,
      sub: `${t.mapTag} · 一段被石头记住的往事（已同步解锁人物志深档）`,
      body: `<div style="font-family:var(--serif);font-size:16px;line-height:2.05;background:#FAF3E2;border:2px solid #B79B6E;border-radius:4px;padding:18px 22px;">${SD.esc(t.story.text)}</div>`,
      foot: `<button class="btn btn-gold" data-close="1">${fromPass ? '把这段话记在心里' : '听完，合上书页'}</button>`,
      onMount: (box) => this.bindCloseBtns(box),
      onClose: () => { if (fromPass) SD.state.save(); },
    });
  };

  // ---------------- 通关结算与结局 ----------------
  P.showMapClear = function (mapIndex) {
    const m = SD.MAPS[mapIndex - 1];
    const st = SD.state.data;
    const ms = st.mapStats[mapIndex] || { fails: 0, hintsUsed: 0, startTime: Date.now() };
    const nextM = SD.MAPS[mapIndex];
    const rewardMap = { 2: ['cloak_green'], 3: ['cloak_purple'], 4: ['cloak_ice'], 5: ['cloak_gold'] };
    const rewards = rewardMap[mapIndex] || [];
    this.openModal({
      id: 'mapclear',
      title: `第${['一','二','三','四','五'][mapIndex - 1]}层 · ${m.name} — 已通过`,
      sub: '本层回响已收录，可在选关页的「回响录」重温。',
      body: `
        <p class="detail-text">${SD.esc((SD.MAP_LORE[m.id] || {}).cleared || '你走过了这一层。')}</p>
        <div class="reward-row">
          ${rewards.map(id => `<div class="reward-pill"><canvas data-rwicon="${id}" width="64" height="64"></canvas>新装扮：${SD.esc(SD.OUTFITS[id].name)}</div>`).join('')}
          ${nextM ? `<div class="reward-pill">${rewards.length ? `已解锁：第${['一','二','三','四','五'][mapIndex]}层 · ` : '已解锁下一层：'}${nextM.name}</div>` : ''}
        </div>
        <div class="stat-chips">
          <span class="tag tag-gold">本层失败 ${ms.fails} 次</span>
          <span class="tag">本层暗示 ${ms.hintsUsed} 次</span>
          <span class="tag">图鉴已点亮 ${this.totalCodexLight()}/77</span>
        </div>`,
      foot: `
        ${nextM ? `<button class="btn btn-gold btn-lg" id="mc-next">前往第${['一','二','三','四','五'][mapIndex]}层 · ${nextM.name}</button>` : ''}
        <button class="btn" id="mc-stay">留在这里再走走</button>
        <button class="btn" id="mc-select">返回地图选择</button>`,
      onMount: (box) => {
        box.querySelectorAll('canvas[data-rwicon]').forEach(cv => {
          SD.mapCast.equipmentIcon(cv, cv.dataset.rwicon);
        });
        const nx = box.querySelector('#mc-next');
        if (nx) nx.onclick = () => { this.closeModal(); this.playMap(mapIndex + 1); };
        box.querySelector('#mc-stay').onclick = () => { this.closeModal(); this.startMapNow(mapIndex, m.spawn); };
        box.querySelector('#mc-select').onclick = () => { this.closeModal(); this.showMapSelect(); };
      },
    });
  };

  P.finishAltar = function (d,type) {
    d.busy = true;
    this.refreshDialogueDom();
    const state = SD.state.data;
    setTimeout(() => {
      if (SD.state.data === state && this.screen === 'play' && state.currentMap === 5 &&
          (this.dialog === d || !this.isModalOpen())) this.startEnding(type);
    }, 2000);
  };

  P.startEnding = function (type) {
    SD.world.stop();
    SD.finale.present(type);
  };
})();
