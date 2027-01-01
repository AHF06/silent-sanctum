/* 《寂静之所》 — WebAudio 全合成音频引擎
 * 严格对齐项目书：
 *  - 五图 BGM 风格与 BPM（表 32/35/38/41/44、表 49、正文 BGM 段）：切图 600ms 交叉淡化
 *  - 表 50 角色 blip 语音：基频、音节形态、滤波器、混响/延迟/金属泛音/反向残响
 *  - 语音音量取 SFX 的 60%；关闭「角色语音」后保留极轻打字机音；判定结果音前先静音 blip
 */
(function () {
  const SD = (window.SD = window.SD || {});

  const BGM_META = {
    menu: { bpm: 80, desc: '主页：温暖怀念的咏者圣所主题' },
    map1: { bpm: 112, desc: '温暖安静的乡村小调，木吉他加风铃，112 BPM' },
    map2: { bpm: 96, desc: '低频铺底加风声鸟鸣，无明确节拍，96 BPM' },
    map3: { bpm: 72, desc: '低频回响加偶发水滴声，无旋律，72 BPM' },
    map4: { bpm: 68, desc: '极简钢琴单音加长混响，空旷，68 BPM' },
    map5: { bpm: 60, desc: '管风琴长音加远处钟声，庄重，60 BPM' },
    win: { bpm: 56, desc: '潮退之时：释然温暖的和声收束' },
    fail: { bpm: 40, desc: '圣所闭合：低沉下行的闭合低音' },
  };

  class SoundSystem {
    constructor() {
      this.ctx = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.voiceGain = null;
      this.bgmVolume = 50;
      this.sfxVolume = 70;
      this.muted = false;
      this.bgmMuted = false;           // 独立 BGM 静音开关（小喇叭图标切换，不影响音效）
      this.voiceEnabled = true;
      this.currentTheme = 'menu';       // 当前应播放的主题键
      this.channels = new Map();        // 正在运行/淡出的主题通道
      this.reverb = {};                 // 各档混响与反向残响总线
      this.noiseBuf = null;
      this.bgmThemeInfo = BGM_META;
      this.lastBlipAt = 0;
      this.recordedTracks = {};       // 外置实录音轨（剧情与主页主题），由 story_bgm.js 注册
      this.bgmPaused = false;         // 剧情暂停时冻结 BGM（不推进播放位置）
      this.recordedRegistry = new Set(); // 所有存活过的实录 <audio> 通道总登记表（防孤儿循环音轨失控）
      this.bgmStopped = false;         // stopAllBgm 后置位：防止下一次点击被 init() 自动拉起旧曲
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        // 首次用户手势后启动待机 BGM
        if (!this.channels.size && !this.bgmStopped && this.currentTheme) this.setBgmTheme(this.currentTheme, true);
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);

      // 角色语音取 SFX 音量的 60%（表 9.1 节混音规则）
      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = 0.6;
      this.voiceGain.connect(this.sfxGain);

      // 复用的白噪声缓冲（2 秒）
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr * 2, sr);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

      // 各档混响（程序卷积 IR）
      this.reverb.short = this._makeReverb(0.16, 2.2, this.sfxGain);   // 孩子 0.15s 短混响
      this.reverb.mid = this._makeReverb(0.45, 2.8, this.sfxGain);     // 灵物 0.45s 混响
      this.reverb.wraith = this._makeReverb(0.85, 3.2, this.sfxGain);  // 亡魂 0.8s 混响
      this.reverb.reverse = this._makeReverseReverb(0.38, this.sfxGain); // 反向渐强残响
      this.reverb.bgmHall = this._makeReverb(3.8, 2.4, this.bgmGain);  // 长混响给钢琴/管风琴/水滴/钟声
      this.reverb.sfxHall = this._makeReverb(1.2, 2.6, this.sfxGain);  // 机关与水滴用回声

      this.applyVolumes();
      this._startSchedulerLoop();
      // 若调用 init 前已有目标主题（如首次交互），立即开始播放
      if (this.currentTheme && !this.channels.size && !this.bgmStopped) this.setBgmTheme(this.currentTheme, true);
    }

    _makeReverb(seconds, decay, destBus) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.9;
      conv.connect(wet);
      wet.connect(destBus);
      return conv;
    }

    _makeReverseReverb(seconds, destBus) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          // 反向包络：由无到有迅速渐强，在末端形成「吸进去再吐出」的残响
          const env = Math.pow(t, 3.2);
          d[i] = (Math.random() * 2 - 1) * env * 0.7;
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.75;
      conv.connect(wet);
      wet.connect(destBus);
      return conv;
    }

    applyVolumes() {
      if (this.ctx) {
        this.master.gain.value = this.muted ? 0 : 1;
        this.bgmGain.gain.value = this.bgmMuted ? 0 : this.bgmVolume / 100 * 0.32;
        this.sfxGain.gain.value = this.sfxVolume / 100 * 0.7;
      }
      this._syncAllRecordedVolumes();
    }

    setBgmMuted(flag) {
      this.bgmMuted = !!flag;
      this.applyVolumes();
      if (this.bgmMuted) {
        // 硬静音：把总登记表里所有实录 BGM 直接暂停并清零音量，孤儿/旧实例也一个不留。
        for (const ch of this.recordedRegistry) {
          if (ch.disposed || !ch.audio) continue;
          try { ch.audio.pause(); ch.audio.volume = 0; } catch (e) {}
        }
      } else if (!this.bgmPaused && !this.muted && !this.bgmStopped && this.currentTheme) {
        let ch = this.channels.get(this.currentTheme);
        if (!ch || ch.stopping || ch.disposed) ch = this.setBgmTheme(this.currentTheme, true);
        if (ch && ch.isRecorded) this._playRecordedChannel(ch);
      }
    }

    setVolumes(bgm, sfx, muted) {
      if (bgm !== undefined) this.bgmVolume = bgm;
      if (sfx !== undefined) this.sfxVolume = sfx;
      if (muted !== undefined) this.muted = muted;
      this.applyVolumes();
    }

    // 通用合成音（支持精确调度时间 opts.at、保持段 opts.hold、高通 opts.hpf、混响发送 opts.rev）
    tone(freq, dur = 0.15, type = 'sine', vol = 0.3, opts = {}) {
      if (!this.ctx || this.muted) return null;
      const ctx = this.ctx;
      const t = opts.at !== undefined ? opts.at : (ctx.currentTime + (opts.delay || 0));
      const end = t + Math.max(0.015, dur);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(15, freq), t);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(15, opts.freqEnd), opts.sweepEnd ? (t + opts.sweepEnd) : end);
      }
      if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
      const atk = opts.attack !== undefined ? opts.attack : 0.008;
      const peakT = t + Math.min(atk, dur * 0.8);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, peakT);
      if (opts.hold && opts.hold > atk) {
        g.gain.linearRampToValueAtTime(vol * (opts.sustainRatio || 0.8), t + Math.min(opts.hold, dur * 0.92));
      }
      g.gain.exponentialRampToValueAtTime(0.0001, end);

      let node = osc;
      if (opts.hpf) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = opts.hpf;
        node.connect(hp); node = hp;
      }
      if (opts.filter) {
        const f = ctx.createBiquadFilter();
        f.type = opts.filterType || 'lowpass';
        f.frequency.setValueAtTime(opts.filter, t);
        if (opts.filterEnd) f.frequency.linearRampToValueAtTime(opts.filterEnd, end);
        f.Q.value = opts.q || 0.7;
        node.connect(f); node = f;
      }
      node.connect(g);
      const bus = opts.bus || this.sfxGain;
      g.connect(bus);
      if (opts.rev) {
        // rev 可为 [convolverNode, sendLevel] 或数组
        const sends = Array.isArray(opts.rev[0]) ? opts.rev : [opts.rev];
        for (const [rv, lvl] of sends) {
          const sg = ctx.createGain();
          sg.gain.value = lvl;
          g.connect(sg); sg.connect(rv);
        }
      }
      if (opts.extraOut) opts.extraOut(g);
      osc.start(t);
      osc.stop(end + 0.08);
      return { osc, g, start: t, end };
    }

    noise(dur = 0.15, vol = 0.2, filterFreq = 800, delay = 0, opts = {}) {
      if (!this.ctx || this.muted) return null;
      const ctx = this.ctx;
      const t = opts.at !== undefined ? opts.at : (ctx.currentTime + delay);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = opts.type || 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t);
      if (opts.filterEnd) f.frequency.linearRampToValueAtTime(opts.filterEnd, t + dur);
      f.Q.value = opts.q || 0.7;
      const g = ctx.createGain();
      const atk = opts.attack !== undefined ? opts.attack : 0.006;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g);
      const bus = opts.bus || this.sfxGain;
      g.connect(bus);
      if (opts.rev) {
        const sends = Array.isArray(opts.rev[0]) ? opts.rev : [opts.rev];
        for (const [rv, lvl] of sends) {
          const sg = ctx.createGain();
          sg.gain.value = lvl;
          g.connect(sg); sg.connect(rv);
        }
      }
      src.start(t, Math.random() * 1.2, dur + 0.05);
      src.stop(t + dur + 0.06);
      return { src, g, start: t, end: t + dur };
    }

    play(name, extra) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      switch (name) {
        case 'step':
          this.noise(0.045, 0.12, extra === 4 ? 2400 : extra === 3 ? 600 : 1100);
          break;
        case 'bump':
          this.tone(85, 0.09, 'triangle', 0.3, { freqEnd: 55 });
          break;
        case 'click':
          this.tone(620, 0.05, 'triangle', 0.16);
          break;
        case 'page':
          this.noise(0.12, 0.1, 2200);
          this.tone(880, 0.06, 'sine', 0.06, { delay: 0.02 });
          break;
        case 'key': // 玩家输入键盘音（不出人声）
          this.tone(1150 + Math.random() * 350, 0.018, 'triangle', 0.035, { filter: 2600 });
          break;
        case 'pickup':
          this.tone(660, 0.08, 'triangle', 0.22);
          this.tone(990, 0.16, 'triangle', 0.22, { delay: 0.07 });
          break;
        case 'submit': // sfx_submit：提交判定
          this.tone(740, 0.06, 'triangle', 0.16, { freqEnd: 520 });
          this.noise(0.06, 0.06, 3200, 0.03);
          break;
        case 'pass':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.2, { delay: i * 0.075, rev: [this.reverb.mid, 0.35] }));
          break;
        case 'fail':
          this.tone(220, 0.22, 'triangle', 0.2, { freqEnd: 165, filter: 1200 });
          this.tone(164, 0.25, 'sine', 0.16, { delay: 0.09 });
          break;
        case 'door':
          this.noise(0.55, 0.26, 450);
          this.tone(70, 0.5, 'sawtooth', 0.12, { freqEnd: 50, filter: 300 });
          this.tone(330, 0.2, 'triangle', 0.16, { delay: 0.45 });
          break;
        case 'stone':
          this.noise(0.35, 0.3, 380);
          this.tone(60, 0.4, 'triangle', 0.26, { filter: 250 });
          break;
        case 'spike': case 'trap':
          this.tone(900, 0.12, 'square', 0.12, { freqEnd: 400 });
          this.noise(0.1, 0.2, 3000);
          break;
        case 'crack':
          this.noise(0.35, 0.32, 3500);
          this.tone(180, 0.4, 'sawtooth', 0.12, { freqEnd: 45, filter: 600 });
          break;
        case 'boulder':
          this.noise(0.5, 0.38, 300);
          this.tone(50, 0.45, 'sine', 0.32);
          break;
        case 'acheive': case 'achieve':
          [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.18, { delay: i * 0.1, rev: [this.reverb.bgmHall, 0.25] }));
          break;
        case 'secret': // sfx_secret：隐藏 NPC 触发，明显不同于普通提示音
          [1174.66, 1567.98, 1318.51, 2093.0].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.11, { delay: i * 0.09, rev: [this.reverb.bgmHall, 0.55] }));
          this.tone(146.83, 1.4, 'triangle', 0.12, { attack: 0.35, rev: [this.reverb.bgmHall, 0.5] });
          break;
        case 'unlock': // sfx_unlock：解锁装扮
          [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, { delay: i * 0.08, rev: [this.reverb.mid, 0.4] }));
          break;
        case 'hint':
          this.tone(784, 0.2, 'sine', 0.14, { rev: [this.reverb.mid, 0.4] });
          this.tone(1046, 0.3, 'sine', 0.11, { delay: 0.12, rev: [this.reverb.mid, 0.4] });
          break;
        case 'title':
          [261.63, 329.63, 392, 493.88].forEach((f, i) => this.tone(f, 1.2, 'triangle', 0.14, { delay: i * 0.22, filter: 1800, rev: [this.reverb.bgmHall, 0.4] }));
          break;
        case 'cloud-cover': // 云雾自四周聚拢：低沉气流收口 + 一声轻铜磬
          this.noise(0.68, 0.24, 1150, 0, { filterEnd: 220, type: 'bandpass', q: 1.1, attack: 0.12, rev: [this.reverb.sfxHall, 0.25] });
          this.tone(196, 0.85, 'sine', 0.12, { attack: 0.14, rev: [this.reverb.sfxHall, 0.35] });
          break;
        case 'cloud-part': { // 拨开云雾：风从中央吹散云雾 + 清亮上扬的五声泛音揭示主题
          this.noise(1.35, 0.3, 320, 0, { filterEnd: 2600, type: 'bandpass', q: 0.9, attack: 0.07, rev: [this.reverb.sfxHall, 0.3] });
          this.noise(1.1, 0.12, 1800, 0.1, { filterEnd: 900, type: 'lowpass', attack: 0.18, rev: [this.reverb.sfxHall, 0.35] });
          [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) =>
            this.tone(f, 1.05, i % 2 ? 'triangle' : 'sine', 0.085, { delay: 0.1 + i * 0.095, attack: 0.025, filter: 2600, rev: [this.reverb.sfxHall, 0.5] }));
          this.tone(293.66, 1.9, 'sine', 0.11, { delay: 0.08, attack: 0.3, rev: [this.reverb.sfxHall, 0.45] });
          break;
        }
        case 'knock-fly': // 落石气浪把人掀飞：重击闷响 + 破空风声
          this.tone(92, 0.26, 'triangle', 0.36, { freqEnd: 40, filter: 420 });
          this.noise(0.22, 0.38, 520, 0, { filterEnd: 180, attack: 0.004 });
          this.noise(0.52, 0.22, 520, 0.06, { filterEnd: 2100, type: 'bandpass', q: 1.4, attack: 0.04 });
          break;
        case 'knock-land': // 摔在走廊外石地上：闷响落地 + 几粒碎石弹跳
          this.tone(84, 0.3, 'triangle', 0.34, { freqEnd: 42, filter: 300 });
          this.noise(0.24, 0.3, 360);
          [0.14, 0.21, 0.27].forEach((d, i) => this.noise(0.045, 0.11 - i * 0.025, 2400, d, { type: 'bandpass', q: 2.2 }));
          break;
      }
      void now;
    }

    /* ================= 表 50 角色语音 blip =================
     * voiceKind 为基础类别形态：old / guard / young / child / spirit / wraith / device
     * isHidden 为 true 时沿用所属类别的形态，并叠 20% 金属泛音与一层反向残响
     */
    blip(voiceKind = 'young', isHidden = false) {
      if (!this.ctx || this.muted) return;
      // 关闭「角色语音」时不再出角色人声，但保留极轻的打字机嗒声
      if (!this.voiceEnabled) {
        this.tone(1320 + Math.random() * 220, 0.016, 'triangle', 0.045, { filter: 2400 });
        return;
      }
      const rand = (a, b) => a + Math.random() * (b - a);
      const V = this.voiceGain;
      const baseFreqRef = { f: 160 }; // 记录本次主音高用于叠金属泛音

      switch (voiceKind) {
        case 'old': {
          // 92～110 Hz 低哑男声；单音节略拖带气声；低通 3 kHz，30ms 慢起音
          const f = rand(94, 108); baseFreqRef.f = f;
          this.tone(f, rand(0.14, 0.18), 'sawtooth', 0.2, {
            bus: V, attack: 0.03, filter: 3000, freqEnd: f * 0.93,
          });
          this.tone(f * 2, 0.13, 'triangle', 0.06, { bus: V, attack: 0.03, filter: 3000 });
          // 气声（低通 3kHz 带通噪声）
          this.noise(0.13, 0.045, 900, 0, { bus: V, type: 'bandpass', q: 1.2, attack: 0.03 });
          break;
        }
        case 'guard': {
          // 守卫：年长人类低哑 + 更硬实的胸腔共鸣
          const f = rand(92, 106); baseFreqRef.f = f;
          this.tone(f, 0.14, 'square', 0.13, { bus: V, attack: 0.03, filter: 3000, freqEnd: f * 0.94 });
          this.tone(f, 0.15, 'sawtooth', 0.14, { bus: V, attack: 0.03, filter: 2200 });
          this.noise(0.09, 0.035, 1200, 0, { bus: V, type: 'bandpass', q: 2, attack: 0.025 });
          break;
        }
        case 'child': {
          // 260～300 Hz 明亮上滑短音带弹跳；高通 200 Hz，0.15s 短混响
          const f = rand(264, 296); baseFreqRef.f = f;
          const second = Math.random() < 0.45;
          // 第一跳：上滑后轻弹回
          this.tone(f, 0.075, 'triangle', 0.3, { bus: V, freqEnd: f * 1.28, sweepEnd: 0.05, hpf: 200, rev: [this.reverb.short, 0.6] });
          if (second) {
            this.tone(f * 1.15, 0.065, 'triangle', 0.26, { bus: V, delay: 0.075, freqEnd: f * 1.38, hpf: 200, rev: [this.reverb.short, 0.6] });
          }
          break;
        }
        case 'spirit': {
          // 400～600 Hz 玻璃泛音；铃状尾音；0.45s 混响，延迟 80ms 叠一层
          const f = rand(410, 590); baseFreqRef.f = f;
          for (const [ratio, amp] of [[1, 0.22], [2, 0.09], [3.02, 0.05]]) {
            this.tone(f * ratio, 0.26, 'sine', amp, { bus: V, attack: 0.008, rev: [this.reverb.mid, 0.75] });
            // 80ms 延迟叠一层（泛音铃状回声）
            this.tone(f * ratio * 1.006, 0.28, 'sine', amp * 0.5, { bus: V, delay: 0.08, attack: 0.01, rev: [this.reverb.mid, 0.7] });
          }
          // 铃状尾音（后段泛音上扬余韵）
          this.tone(f * 2.5, 0.3, 'sine', 0.04, { bus: V, delay: 0.13, rev: [this.reverb.mid, 0.8] });
          break;
        }
        case 'wraith': {
          // 120 Hz 压低、气声重；断续、尾音下坠；0.8s 混响，叠 15% 反向残响
          const f = rand(114, 126); baseFreqRef.f = f;
          // 断续两截音节
          this.tone(f, 0.075, 'sawtooth', 0.14, { bus: V, filter: 620, attack: 0.012 });
          this.tone(f * 0.92, 0.16, 'sawtooth', 0.13, { bus: V, delay: 0.095, filter: 580, freqEnd: f * 0.62, rev: [this.reverb.wraith, 0.9] });
          // 气声重
          this.noise(0.22, 0.085, 720, 0, { bus: V, type: 'bandpass', q: 1.4, attack: 0.02, rev: [this.reverb.wraith, 0.7] });
          // 15% 反向残响（渐强吸声垫在 blip 前/下）
          this.noise(0.24, 0.03, 650, 0, { bus: V, type: 'bandpass', q: 2, attack: 0.22, rev: [this.reverb.reverse, 0.8] });
          break;
        }
        case 'device': {
          // 非人声，200 Hz 方波脉冲，无音节单次脉冲，0.3s 金属尾音
          baseFreqRef.f = 200;
          this.tone(200, 0.1, 'square', 0.15, { bus: V, filter: 1800, attack: 0.004 });
          this.tone(200 * 2.756, 0.3, 'sine', 0.06, { bus: V, delay: 0.01, rev: [this.reverb.sfxHall, 0.35] });
          this.tone(200 * 4.13, 0.24, 'sine', 0.035, { bus: V, delay: 0.012 });
          break;
        }
        case 'hidden':
          // 兼容单独传 'hidden' 类别：以灵物形态打底
          this.blip('spirit', true);
          return;
        default: {
          // 旅人与马夫（青壮人类）：150～180 Hz 中性，双音节短促，无混响、轻齿音
          const f1 = rand(152, 176), f2 = f1 * rand(0.94, 1.08);
          baseFreqRef.f = f1;
          this.tone(f1, 0.05, 'triangle', 0.3, { bus: V, attack: 0.004 });
          this.tone(f1 * 1.5, 0.04, 'sine', 0.05, { bus: V, attack: 0.004 }); // 轻共鸣
          this.tone(f2, 0.055, 'triangle', 0.28, { bus: V, delay: 0.075, attack: 0.004 });
          // 轻齿音（高频极短摩擦，不进混响）
          this.noise(0.018, 0.04, 5200, 0, { bus: V, type: 'highpass' });
          break;
        }
      }

      // 隐藏角色：基础形态之上叠 20% 金属泛音 + 一层反向残响
      if (isHidden) {
        const mf = baseFreqRef.f;
        this.tone(mf * 2.756, 0.24, 'sine', 0.06, { bus: V, rev: [this.reverb.mid, 0.5] }); // 0.06 约为基音 0.22~0.3 的 20% 量级
        this.tone(mf * 5.404, 0.18, 'sine', 0.025, { bus: V });
        this.noise(0.22, 0.03, 1400, 0, { bus: V, type: 'bandpass', q: 3, attack: 0.2, rev: [this.reverb.reverse, 0.9] });
      }
    }

    /* ================= BGM：实录音轨注册 + 多风格合成主题与交叉淡化 ================= */
    registerTracks(map) {
      if (!map || typeof map !== 'object') return;
      Object.assign(this.recordedTracks, map);
      for (const [key, meta] of Object.entries(map)) {
        if (meta && meta.file) BGM_META[key] = { bpm: 60, desc: meta.mood || meta.title || key, ...(BGM_META[key] || {}), ...meta, recorded: true };
      }
    }

    normalizeTheme(theme) {
      if (theme === 0 || theme === null || theme === undefined) return null;
      if (typeof theme === 'number') return 'map' + theme;
      const s = String(theme);
      if (/^map[1-5]$/.test(s)) return s;
      if (BGM_META[s]) return s;
      return 'menu';
    }

    /* 严格互斥切曲：先同步销毁所有旧通道（含孤儿登记表里的实录 <audio> 与混响尾音），再只创建一个新通道。
     * 任意时刻最多只有一条 BGM 通道存活，旧曲不会与新曲重叠，也不会被残留定时器复活。 */
    setBgmTheme(theme, immediate = false) {
      const key = this.normalizeTheme(theme);
      if (!key) { this.stopAllBgm(immediate); return; }
      this.bgmStopped = false;
      this.currentTheme = key;
      const cur = this.channels.get(key);
      if (cur && !cur.stopping && !cur.disposed) {
        for (const other of [...this.channels.values()]) if (other !== cur) this._disposeChannel(other);
        return cur;
      }
      for (const old of [...this.channels.values()]) this._disposeChannel(old);
      for (const oldRec of [...this.recordedRegistry]) if (!oldRec.disposed) this._disposeChannel(oldRec);
      this.channels.clear();
      const meta = BGM_META[key] || BGM_META.menu;
      if (!this.ctx && !meta.file) return null; // 合成主题需等 AudioContext 创建后再启动
      return this._createBgmChannel(key, immediate);
    }

    stopAllBgm() {
      this.bgmStopped = true;
      this.currentTheme = null;
      for (const ch of [...this.channels.values()]) this._disposeChannel(ch);
      for (const ch of [...this.recordedRegistry]) this._disposeChannel(ch);
      this.channels.clear();
    }

    _disposeChannel(ch) {
      if (!ch || ch.disposed) return;
      ch.stopping = true;
      ch.disposed = true;
      clearInterval(ch.timer);
      clearInterval(ch.fadeTimer);
      ch.timer = null;
      ch.fadeTimer = null;
      try {
        if (ch.isRecorded) {
          if (ch.audio) { try { ch.audio.pause(); ch.audio.volume = 0; } catch (e) {} }
        } else if (ch.persistent) {
          ch.persistent.forEach(n => { try { if (n.stop) n.stop(); n.disconnect && n.disconnect(); } catch (e) {} });
        }
        if (ch.gain) ch.gain.disconnect();
        if (ch.wet) ch.wet.disconnect();
        if (ch.conv) ch.conv.disconnect();
      } catch (e) {}
      this.recordedRegistry.delete(ch);
      for (const [k, v] of this.channels) if (v === ch) this.channels.delete(k);
    }

    // 外置实录音轨直接由 HTMLAudioElement 输出到扬声器（不经 MediaElementSource / AudioContext）：
    // 这样双击 index.html（file:// 协议）时不会被浏览器跨源静默，AudioContext 挂起也不影响 BGM。
    // 音量、静音由 ch.vol + _syncRecordedVolume 控制，并统一登记在 recordedRegistry 中受硬静音约束。
    _createRecordedChannel(key, meta, immediate = false) {
      const audio = new Audio(meta.file);
      audio.loop = true;
      audio.preload = 'auto';
      const ch = {
        key, recorded: true, isRecorded: true, gain: null, audio, meta,
        vol: immediate ? 1 : 0.0001, fadeTimer: null, autoplayBlocked: false,
        stopping: false, disposed: false, persistent: [], timer: null,
      };
      this.channels.set(key, ch);
      this.recordedRegistry.add(ch);
      this._syncRecordedVolume(ch);
      audio.addEventListener('playing', () => { ch.autoplayBlocked = false; });
      audio.addEventListener('error', () => {
        if (ch.disposed || ch.stopping) return;
        const fb = meta.fallback;
        this._disposeChannel(ch);
        if (this.currentTheme === key && !this.bgmStopped) {
          if (fb && BGM_META[fb] && !BGM_META[fb].file) this.setBgmTheme(fb);
          else if (fb && BGM_META[fb]) this.setBgmTheme(fb, true);
          else this.stopAllBgm();
        }
      });
      this._fadeRecordedVolume(ch, 1, immediate ? 0.08 : (meta.fade || 0.5));
      if (!this.bgmPaused && !this.bgmMuted && !this.muted) this._playRecordedChannel(ch);
      return ch;
    }

    _recordedBaseVolume() {
      return Math.min(1, (this.bgmVolume / 100) * 1.65);
    }

    _syncRecordedVolume(ch) {
      if (!ch || ch.disposed || !ch.audio) return;
      const v = (this.muted || this.bgmMuted || this.bgmPaused) ? 0 : Math.max(0, Math.min(1, (ch.vol || 0) * this._recordedBaseVolume()));
      try { ch.audio.volume = v; } catch (e) {}
    }

    _syncAllRecordedVolumes() {
      for (const ch of this.recordedRegistry) this._syncRecordedVolume(ch);
    }

    _fadeRecordedVolume(ch, targetVol, durSec) {
      if (!ch || ch.disposed) return;
      clearInterval(ch.fadeTimer);
      const from = ch.vol == null ? 0 : ch.vol;
      const ms = Math.max(20, durSec * 1000);
      const t0 = performance.now();
      ch.fadeTimer = setInterval(() => {
        if (ch.disposed) { clearInterval(ch.fadeTimer); return; }
        const p = Math.min(1, (performance.now() - t0) / ms);
        ch.vol = from + (targetVol - from) * p;
        this._syncRecordedVolume(ch);
        if (p >= 1) { clearInterval(ch.fadeTimer); ch.fadeTimer = null; }
      }, 40);
      this._syncRecordedVolume(ch);
    }

    _playRecordedChannel(ch) {
      // 只允许当前 channels 里在册的唯一主题通道播放，未在册的旧引用一律拒绝复活
      if (!ch || !ch.audio || ch.disposed || ch.stopping || this.bgmPaused || this.bgmMuted || this.muted || this.bgmStopped) return;
      if (this.channels.get(ch.key) !== ch) return;
      this._syncRecordedVolume(ch);
      const p = ch.audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => { ch.autoplayBlocked = true; });
    }

    // 立即解锁并重放当前主题应有的配乐（供小喇叭开启声音时调用）
    resumeBgmNow() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.bgmPaused || this.bgmMuted || this.muted || this.bgmStopped || !this.currentTheme) return;
      let cur = this.channels.get(this.currentTheme);
      if (!cur || cur.stopping || cur.disposed) cur = this.setBgmTheme(this.currentTheme, true);
      if (cur && cur.isRecorded) this._playRecordedChannel(cur);
    }

    setBgmPaused(flag) {
      this.bgmPaused = !!flag;
      if (this.bgmPaused) {
        for (const ch of this.recordedRegistry) {
          if (!ch.disposed && ch.audio) { try { ch.audio.pause(); ch.audio.volume = 0; } catch (e) {} }
        }
        for (const [, ch] of this.channels) {
          if (!ch.isRecorded && ch.gain && this.ctx) { try { ch.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05); } catch (e) {} }
        }
      } else {
        for (const [, ch] of this.channels) {
          if (!ch.isRecorded && ch.gain && this.ctx) { try { ch.gain.gain.cancelScheduledValues(this.ctx.currentTime); ch.gain.gain.setValueAtTime(1, this.ctx.currentTime); } catch (e) {} }
        }
        const cur = this.currentTheme ? this.channels.get(this.currentTheme) : null;
        if (cur && cur.isRecorded) this._playRecordedChannel(cur);
      }
    }

    getActiveRecordedTrack() {
      for (const [k, ch] of this.channels) if (ch.isRecorded && !ch.stopping && !ch.disposed) return k;
      return null;
    }

    _createBgmChannel(key, immediate = false) {
      const ctx = this.ctx;
      const meta = BGM_META[key] || BGM_META.menu;
      if (meta.file) return this._createRecordedChannel(key, meta, immediate);
      const gain = ctx.createGain();
      gain.connect(this.bgmGain);
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(immediate ? 0.9 : 0.0001, now);
      if (!immediate) gain.gain.linearRampToValueAtTime(1, now + 0.6);

      let conv = null, wet = null;
      if (this.reverb.bgmHall && this.reverb.bgmHall.buffer) {
        conv = ctx.createConvolver();
        conv.buffer = this.reverb.bgmHall.buffer;
        wet = ctx.createGain(); wet.gain.value = 0.9;
        conv.connect(wet); wet.connect(this.bgmGain);
      }
      const ch = {
        key, bpm: meta.bpm, gain, conv, wet, hall: conv ? [conv, 0.7] : [this.reverb.bgmHall, 0.7],
        stopping: false, disposed: false,
        step: 0, nextStepTime: now + 0.06,
        nextAmbientTime: now + 1.4,
        persistent: [],
      };
      this.channels.set(key, ch);

      // 持续型底色（低频铺底、风声、洞穴回响）：挂在 ch.gain 上，随交叉淡化自然淡入淡出
      if (key === 'map2' || key === 'map3' || key === 'fail') this._startAmbientBase(ch, key);

      const tick = () => {
        if (ch.disposed || ch.stopping || !this.ctx || this.bgmPaused) return;
        const tNow = ctx.currentTime;
        // 防止页面长时间切后台后积压音符一次性爆发
        if (ch.nextStepTime < tNow - 0.4) ch.nextStepTime = tNow + 0.05;
        if (ch.nextAmbientTime < tNow) ch.nextAmbientTime = tNow + 0.2;
        while (ch.nextStepTime < tNow + 0.24) {
          this._scheduleBgmStep(ch, ch.nextStepTime, ch.step);
          ch.step++;
          const beat = 60 / ch.bpm;
          // 八分音符网格（map5 管风琴用四分/更长步长，map4 用八分稀疏网格）
          ch.nextStepTime += key === 'map5' ? beat : (beat / 2);
        }
        // 不规则自然声部（鸟鸣、水滴）：无明确节拍，避开网格随机触发
        if (ch.nextAmbientTime < tNow + 0.3) {
          const at = Math.max(tNow + 0.05, ch.nextAmbientTime);
          if (key === 'map2') this._playBirdCall(ch, at);
          if (key === 'map3') this._playCaveDrip(ch, at);
          ch.nextAmbientTime = at + (key === 'map2' ? 3.2 + Math.random() * 6.5 : 1.6 + Math.random() * 4.8);
        }
      };
      ch.timer = setInterval(tick, 55);
      tick();
      return ch;
    }

    _startSchedulerLoop() { /* 通道自带精确调度定时器 */ }

    _stopChannelTimers(ch) { if (ch.timer) { clearInterval(ch.timer); ch.timer = null; } }

    // 持续底色：低频铺底、风声、地窟压力
    _startAmbientBase(ch, key) {
      const ctx = this.ctx;
      const out = ch.gain;
      if (key === 'map2') {
        // 低频铺底（74Hz/110Hz 温暖低鸣）
        for (const [f, g] of [[73.42, 0.07], [110, 0.045]]) {
          const o = ctx.createOscillator(), og = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f; og.gain.value = g;
          o.connect(og); og.connect(out); o.start();
          ch.persistent.push(o, og);
        }
        // 风声：循环噪声经带通滤波，慢 LFO 摆动频率与音量模拟穿林风
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.4;
        const wg = ctx.createGain(); wg.gain.value = 0.06;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
        lfo.connect(lfoGain); lfoGain.connect(bp.frequency);
        const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.13;
        const lfo2Gain = ctx.createGain(); lfo2Gain.gain.value = 0.03;
        lfo2.connect(lfo2Gain); lfo2Gain.connect(wg.gain);
        src.connect(bp); bp.connect(wg); wg.connect(out);
        src.start(); lfo.start(); lfo2.start();
        ch.persistent.push(src, bp, wg, lfo, lfoGain, lfo2, lfo2Gain);
      } else if (key === 'map3') {
        // 地窟低频回响（41Hz / 55Hz 深沉洞鸣 + 低通噪声呼吸），无旋律
        for (const [f, g] of [[41.2, 0.11], [55, 0.08], [61.74, 0.035]]) {
          const o = ctx.createOscillator(), og = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f; og.gain.value = g;
          o.connect(og); og.connect(out); o.start();
          ch.persistent.push(o, og);
        }
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130;
        const ng = ctx.createGain(); ng.gain.value = 0.05;
        src.connect(lp); lp.connect(ng); ng.connect(out); src.start();
        ch.persistent.push(src, lp, ng);
      } else if (key === 'fail') {
        for (const [f, g] of [[36.71, 0.14], [73.42, 0.08], [77.78, 0.05]]) {
          const o = ctx.createOscillator(), og = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f; og.gain.value = g;
          o.connect(og); og.connect(out); o.start();
          ch.persistent.push(o, og);
        }
      }
    }

    // 鸟鸣（不规则 2~4 声短促滑音）
    _playBirdCall(ch, at) {
      const base = 2200 + Math.random() * 1100;
      const n = 2 + Math.floor(Math.random() * 3);
      const pattern = Math.random() < 0.5 ? [0, 0.14, 0.29] : [0, 0.11, 0.25, 0.38];
      for (let i = 0; i < n; i++) {
        const f0 = base * (1 + (Math.random() * 0.08 - 0.04));
        const up = i % 2 === 0;
        this.tone(f0 * (up ? 0.88 : 1.12), 0.085, 'sine', 0.045, {
          at: at + pattern[i], freqEnd: f0 * (up ? 1.24 : 0.84), attack: 0.012,
          bus: ch.gain, rev: [this.reverb.mid, 0.4],
        });
      }
    }

    // 洞穴水滴：短促上滑共振 + 石廊多段回声，无旋律
    _playCaveDrip(ch, at) {
      const count = Math.random() < 0.35 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const f0 = 620 + Math.random() * 520;
        const t0 = at + i * (0.24 + Math.random() * 0.18);
        this.tone(f0, 0.065, 'sine', 0.11, {
          at: t0, freqEnd: f0 * 2.15, sweepEnd: 0.05, attack: 0.003,
          bus: ch.gain, rev: [(ch.conv || this.reverb.bgmHall), 0.85],
        });
        // 石廊反射滴答回声
        this.tone(f0 * 1.6, 0.05, 'sine', 0.03, { at: t0 + 0.31, bus: ch.gain, rev: [(ch.conv || this.reverb.bgmHall), 0.6] });
        this.tone(f0 * 1.5, 0.04, 'sine', 0.015, { at: t0 + 0.64, bus: ch.gain });
      }
    }

    // 各主题按网格步进作曲
    _scheduleBgmStep(ch, t, step) {
      const key = ch.key;
      const bus = ch.gain;
      const hall = (ch.hall || [(ch.conv || this.reverb.bgmHall), 0.7]);

      if (key === 'map1') {
        // 木吉他加风铃，112 BPM 乡村小调（G 大调 I–vi–IV–V 指弹分解 + 风铃点缀）
        const chords = [
          [98.0, 196.0, 246.94, 293.66, 392.0, 493.88],   // G
          [82.41, 164.81, 196.0, 246.94, 329.63, 392.0],  // Em
          [65.41, 130.81, 196.0, 261.63, 329.63, 392.0],  // C
          [73.42, 146.83, 220.0, 293.66, 369.99, 440.0],  // D
        ];
        const bar = Math.floor(step / 8) % 4;      // 8 个八分音符 = 1 小节
        const beatInBar = step % 8;
        const ch = chords[bar];
        // 乡村吉他指弹型：根音/五音交替低音 + 分解和弦
        const pickPattern = [0, 2, 4, 3, 1, 3, 4, 2];
        const gi = pickPattern[beatInBar];
        const freq = gi === 1 ? ch[1] : ch[gi];
        const isBass = beatInBar === 0 || beatInBar === 4;
        // 木吉他拨弦：三角波 + 二次泛音快速衰减 + 木腔低通
        this.tone(freq, isBass ? 0.65 : 0.42, 'triangle', isBass ? 0.15 : 0.095, { at: t, bus, attack: 0.004, filter: isBass ? 1100 : 2200, filterEnd: 700 });
        if (!isBass) this.tone(freq * 2, 0.14, 'sine', 0.035, { at: t, bus, attack: 0.002 });
        // 每 4 小节间出现风铃（稀疏、不规则高低错落）
        if (step % 32 === 12 || step % 32 === 27 || (bar === 3 && beatInBar === 6)) {
          const bellNotes = [1567.98, 1760, 1975.53, 2349.32, 2637.02];
          const picks = [bellNotes[Math.floor(Math.random() * bellNotes.length)], bellNotes[Math.floor(Math.random() * bellNotes.length)]];
          this.tone(picks[0], 1.5, 'sine', 0.04, { at: t, bus, attack: 0.004, rev: [(ch.conv || this.reverb.bgmHall), 0.85] });
          this.tone(picks[1], 1.6, 'sine', 0.03, { at: t + 0.16, bus, attack: 0.004, rev: [(ch.conv || this.reverb.bgmHall), 0.9] });
        }
        return;
      }

      if (key === 'map2') {
        // 无明确旋律节拍：极稀疏的高远长音雾感泛音（低频铺底与风声鸟鸣由持续声部和环境声部负责）
        if (step % 32 === 0) {
          this.tone(293.66, 7.5, 'sine', 0.022, { at: t, bus, attack: 2.8, hold: 5.0, rev: [(ch.conv || this.reverb.bgmHall), 0.8] });
        }
        return;
      }

      if (key === 'map3') {
        // 无旋律：网格仅驱动低频洞穴压力的微弱呼吸脉冲（不弹音阶）
        if (step % 16 === 0) {
          this.tone(49.0, 5.5, 'sine', 0.06, { at: t, bus, attack: 2.2, hold: 4.0, rev: [(ch.conv || this.reverb.bgmHall), 0.5] });
        }
        return;
      }

      if (key === 'map4') {
        // 极简钢琴单音加长混响（68 BPM）：大量留白，只弹稀疏单音
        const phrase = [0, -1, -1, -1, -1, 3, -1, -1, 5, -1, -1, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, 7, -1, -1, 6, -1, -1, -1];
        const idx = phrase[step % phrase.length];
        if (idx >= 0) {
          const notes = [146.83, 220.0, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
          const f = notes[idx % notes.length];
          this._pianoNote(f, t, 4.8, 0.13, bus, ch.conv);
        }
        return;
      }

      if (key === 'map5') {
        // 管风琴长音加远处钟声（60 BPM，每步为四分音符 1 秒）
        const chords = [
          [73.42, 146.83, 220.0, 349.23],   // Dm
          [58.27, 116.54, 174.61, 293.66],  // Bb
          [49.0, 98.0, 146.83, 233.08],     // Gm
          [73.42, 146.83, 174.61, 220.0],   // Dm7 色彩低三音
        ];
        if (step % 8 === 0) {
          const ch = chords[Math.floor(step / 8) % chords.length];
          // 管风琴音栓叠加：16' 低音脚踏 + 8' + 4' + 12' + 2⅔' 泛音列
          const stops = [[0.5, 0.22], [1, 0.3], [2, 0.18], [3, 0.07], [4, 0.08]];
          for (let i = 0; i < ch.length; i++) {
            const f = ch[i];
            for (const [ratio, amp] of stops) {
              // 低音音栓只给最低根音加，避免浑浊
              if (ratio === 0.5 && i !== 0) continue;
              this.tone(f * ratio, 9.4, 'sine', amp * 0.22, { at: t, bus, attack: 1.3, hold: 7.6, sustainRatio: 0.9, rev: [(ch.conv || this.reverb.bgmHall), 0.65] });
            }
          }
        }
        // 远处钟声：每 16 拍一下，非谐铜钟泛音、低通压暗显远
        if (step % 16 === 0) {
          const bellF = step % 32 === 0 ? 73.42 : 110.0;
          for (const [ratio, amp, dec] of [[1, 0.12, 7.5], [2.0, 0.05, 5.5], [2.76, 0.04, 4.2], [4.07, 0.02, 2.8]]) {
            this.tone(bellF * ratio, dec, 'sine', amp, { at: t + 0.02, bus, attack: 0.012, filter: 1100, rev: [(ch.conv || this.reverb.bgmHall), 1.0] });
          }
        }
        return;
      }

      if (key === 'menu' || key === 'win') {
        // 主页 / 胜利：温暖柔和的木琴/竖琴分解和弦与长音铺底
        const chords = key === 'win'
          ? [[130.81, 196, 261.63, 329.63], [98, 146.83, 246.94, 392], [110, 164.81, 261.63, 329.63], [87.31, 130.81, 174.61, 349.23]]
          : [[146.83, 220, 293.66, 369.99], [110, 164.81, 220, 277.18], [98, 146.83, 196, 293.66], [110, 164.81, 220, 329.63]];
        const ch = chords[Math.floor(step / 8) % chords.length];
        if (step % 8 === 0) {
          for (const f of ch) this.tone(f, 5.2, 'triangle', 0.045, { at: t, bus, attack: 1.2, hold: 4.0, filter: 1200, rev: [(ch.conv || this.reverb.bgmHall), 0.6] });
        }
        const arpIdx = [0, 1, 2, 3, 2, 1, 3, 2][step % 8];
        if (step % 2 === 0) {
          this.tone(ch[arpIdx] * 2, 1.4, 'triangle', 0.05, { at: t, bus, attack: 0.006, filter: 2400, rev: [(ch.conv || this.reverb.bgmHall), 0.5] });
        }
        return;
      }

      if (key === 'fail') {
        // 圣所闭合：每 8 拍一次极沉的管风琴低音半音下沉与远钟闷响
        if (step % 8 === 0) {
          const k = Math.floor(step / 8) % 4;
          const root = 73.42 * Math.pow(0.943874, k); // D2 每次下滑半音
          this.tone(root, 7.5, 'sawtooth', 0.07, { at: t, bus, attack: 1.5, hold: 6.0, filter: 240, freqEnd: root * 0.985, rev: [(ch.conv || this.reverb.bgmHall), 0.8] });
          this.tone(root * 0.5, 7.5, 'sine', 0.12, { at: t, bus, attack: 1.5, hold: 6.0 });
        }
        if (step % 24 === 0) {
          this.tone(55, 5.5, 'sine', 0.12, { at: t, bus, attack: 0.02, filter: 300, rev: [(ch.conv || this.reverb.bgmHall), 0.9] });
        }
      }
    }

    _pianoNote(freq, t, dur, vol, bus, conv) {
      const sends = [[conv || this.reverb.bgmHall, 0.95]];
      this.tone(freq, dur, 'sine', vol, { at: t, bus, attack: 0.006, rev: sends });
      this.tone(freq * 2, dur * 0.55, 'sine', vol * 0.36, { at: t, bus, attack: 0.005, rev: sends });
      this.tone(freq * 3, dur * 0.28, 'sine', vol * 0.13, { at: t, bus, attack: 0.004 });
      this.noise(0.02, vol * 0.18, 2800, 0, { at: t, bus, type: 'lowpass' });
    }
  }

  SD.audio = new SoundSystem();
  // 浏览器自动播放限制：首次任何点击/按键即初始化 AudioContext 并尝试恢复当前应有的唯一实录主题。
  // 点击小喇叭图标时不抢跑，交由小喇叭自己的开关逻辑处理，避免第一下点击反变成静音。
  const unlockAudio = (e) => {
    if (e && e.target && e.target.closest && e.target.closest('#btn-title-bgm, #film-bgm')) return;
    const a = SD.audio;
    a.init();
    if (a.ctx && a.ctx.state === 'suspended') a.ctx.resume().catch(() => {});
    if (a.bgmPaused || a.bgmMuted || a.muted || a.bgmStopped) return;
    for (const rc of [...a.recordedRegistry]) if (!rc.disposed && (rc.stopping || a.channels.get(rc.key) !== rc)) a._disposeChannel(rc);
    const cur = a.currentTheme ? a.channels.get(a.currentTheme) : null;
    if (cur && cur.isRecorded && cur.audio.paused) a._playRecordedChannel(cur);
  };
  window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { capture: true, passive: true });
  window.addEventListener('click', unlockAudio, { capture: true, passive: true });

  // 当通道被销毁时同时清理其定时器（包装 _disposeChannel 确保无泄漏）
  const origDispose = SoundSystem.prototype._disposeChannel;
  SoundSystem.prototype._disposeChannel = function (ch) {
    this._stopChannelTimers(ch);
    origDispose.call(this, ch);
  };
})();
