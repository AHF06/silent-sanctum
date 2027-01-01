/* 《寂静之所》 — 存档、背包、衣橱、图鉴、成就、交付与点位奖励 */
(function () {
  const SD = (window.SD = window.SD || {});

  // NPC 图鉴 ID -> 点位 ID 显式映射（防止编号串位）
  const NPC_PT = {
    'NPC-01': 'm1_clerk', 'NPC-02': 'm1_warden', 'NPC-03': 'm1_traveler', 'NPC-04': 'm1_groom', 'NPC-05': 'm1_merchant',
    'NPC-06': 'm2_lampkeeper', 'NPC-07': 'm2_elder', 'NPC-08': 'm2_kid', 'NPC-09': 'm2_deer', 'NPC-10': 'm2_spirit',
    'NPC-11': 'm3_skeleton', 'NPC-12': 'm3_scribe', 'NPC-13': 'm3_prisoner', 'NPC-14': 'm3_guard', 'NPC-15': 'm3_wraith',
    'NPC-16': 'm4_gatekeeper', 'NPC-17': 'm4_iceranger', 'NPC-18': 'm4_pilgrim', 'NPC-19': 'm4_crystals', 'NPC-20': 'm5_scribe',
    'NPC-21': 'm5_west', 'NPC-22': 'm5_armored', 'NPC-23': 'm5_oldwoman', 'NPC-24': 'm5_phantom', 'NPC-25': 'm5_keeper',
  };
  const CODEX_PT_REVERSE = {};
  Object.entries(NPC_PT).forEach(([k, v]) => (CODEX_PT_REVERSE[v] = k));

  // 器物图鉴 ID -> 点位/场景 ID
  const OBJ_REF = {
    'OBJ-01': 'obj_reg', 'OBJ-02': 'obj_candles', 'OBJ-03': 'obj_stones', 'OBJ-04': 'm1_echo',
    'OBJ-05': 'm2_stone', 'OBJ-06': 'm2_signpost', 'OBJ-07': 'm2_stream', 'OBJ-08': 'm2_echo',
    'OBJ-09': 'm3_insc', 'OBJ-10': 'm3_tablet', 'OBJ-11': 'm3_ambig', 'OBJ-12': 'm3_well',
    'OBJ-13': 'm3_cache', 'OBJ-14': 'obj_lever', 'OBJ-15': 'm4_vane', 'OBJ-16': 'm4_reflection',
    'OBJ-17': 'm4_pillar_echo', 'OBJ-18': 'obj_shells', 'OBJ-19': 'm5_stairs', 'OBJ-20': 'm5_whisper',
    'OBJ-21': 'm5_stele', 'OBJ-22': 'obj_mirrors',
  };
  const OBJ_LIGHT = {
    'OBJ-01': g => !!g.flags.obj_reg_read,
    'OBJ-02': g => !!(g.flags.candle_w_lit || g.flags.candle_e_lit),
    'OBJ-03': g => !!g.flags.obj_stones_seen,
    'OBJ-04': g => !!g.flags.met_m1_echo,
    'OBJ-05': g => !!g.flags.met_m2_stone,
    'OBJ-06': g => !!g.flags.obj_sign_seen,
    'OBJ-07': g => !!g.flags.obj_stream_seen,
    'OBJ-08': g => !!g.flags.met_m2_echo,
    'OBJ-09': g => !!g.flags.m3_pillar_reads && g.flags.m3_pillar_reads.length > 0,
    'OBJ-10': g => !!g.flags.met_m3_tablet,
    'OBJ-11': g => !!g.flags.met_m3_ambig,
    'OBJ-12': g => !!g.flags.met_m3_well,
    'OBJ-13': g => !!g.flags.m3_cache_seen,
    'OBJ-14': g => !!g.flags.obj_lever_seen,
    'OBJ-15': g => !!g.flags.m4_vane_seen,
    'OBJ-16': g => !!g.flags.met_m4_reflection,
    'OBJ-17': g => !!g.flags.m4_pillar_seen,
    'OBJ-18': g => !!(g.flags.shell_1_open || g.flags.shell_2_open || g.flags.shell_3_open),
    'OBJ-19': g => !!g.flags.m5_stairs_seen,
    'OBJ-20': g => !!g.flags.met_m5_whisper,
    'OBJ-21': g => !!g.flags.m5_stele_seen,
    'OBJ-22': g => !!(g.flags.mirror_aligned && g.flags.mirror_aligned.length > 0),
  };
  const OBJ_DEEP = {
    'OBJ-01': g => !!g.flags.m1_warden_done || (g.flags.obj_reg_reads || 0) >= 2,
    'OBJ-02': g => !!(g.flags.candle_w_lit && g.flags.candle_e_lit),
    'OBJ-03': g => !!g.flags.m1_stones_done,
    'OBJ-04': g => !!g.flags.m1_echo_done,
    'OBJ-05': g => !!g.flags.m2_stone_lit,
    'OBJ-06': g => !!g.flags.signpost_done,
    'OBJ-07': g => !!g.flags.m2_stream_done,
    'OBJ-08': g => !!g.flags.m2_echo_done,
    'OBJ-09': g => !!g.flags.m3_pillars_read,
    'OBJ-10': g => !!g.flags.m3_tablet_done,
    'OBJ-11': g => !!g.flags.m3_door1_open,
    'OBJ-12': g => !!g.flags.m3_well_done,
    'OBJ-13': g => !!g.flags.m3_cache_open,
    'OBJ-14': g => !!g.flags.boulder_paused_once,
    'OBJ-15': g => !!g.flags.m4_vane_done,
    'OBJ-16': g => !!g.flags.reflection_done,
    'OBJ-17': g => !!g.flags.m4_pillar_cracked,
    'OBJ-18': g => !!(g.flags.shell_1_open && g.flags.shell_2_open && g.flags.shell_3_open),
    'OBJ-19': g => !!g.flags.m5_stairs_done,
    'OBJ-20': g => !!g.flags.m5_whisper_done,
    'OBJ-21': g => !!g.flags.stele_aligned,
    'OBJ-22': g => !!g.flags.m5_mirrors_done,
  };
  // 点位通过后深档条件（完成该点位最终轮 / 听往事 / 交付）
  function pointDeepDone(g, pid) {
    const t = SD.TEXTS[pid];
    if (g.flags['done_' + pid]) return true;
    if (g.flags['story_heard:' + pid]) return true;
    if (t && t.rounds && (g.flags['rounds_' + pid] || 0) >= t.rounds.length) return true;
    return false;
  }

  function createInitialState(name) {
    return {
      saveVer: 1,
      playerName: (name || '莱拉').trim().slice(0, 10) || '莱拉',
      startedAt: Date.now(),
      playTimeMs: 0,
      currentMap: 1,
      visitedMaps: [1],
      mapIntrosSeen: {},
      clearedMaps: {},       // mapIndex -> true（曾经通关）
      unlockedMaps: 1,       // 已解锁最高地图
      flags: {},             // 全局与点位标记
      persistBag: { elder_letter: 1 },
      mapBags: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} },
      outfitUnlocks: { cloak_gray: true },
      equipped: { cloak: 'cloak_gray', hat: null, accessory: null },
      quickSlots: ['oiled_lamp', 'lantern', 'torch', null, null],
      achievements: {},      // achId -> {time, map}
      codexDeep: {},         // codexId -> true（深档已解锁）
      hiddenClues: [],       // 已完成隐藏NPC id
      hiddenRoomsFound: [],  // 已进隐藏密室 map index
      mapStats: {},          // mapIndex -> {hintsUsed, fails, deliveriesDone, startTime, sideAfterClear}
      mainStats: { totalHints: 0, totalFails: 0, totalRoundsPassed: 0, deathOrFailEnd: false },
      endingUnlocked: null,  // 'true' | 'fail'
      endedAfterFail: false,
      positions: {},         // 各地图离开时的坐标，重进回到入口 spawn
    };
  }

  class GameState {
    constructor() {
      this.data = null;
    }
    newGame(name) {
      this.data = createInitialState(name);
      // 应用地图1初始物品
      (SD.ENTRY_KIT.map1 || []).forEach(e => this.addItem(e.id, e.n || 1));
      this.save();
      return this.data;
    }
    load() {
      try {
        const raw = localStorage.getItem(SD.SAVE_KEY);
        if (!raw) return false;
        const d = JSON.parse(raw);
        if (!d || d.saveVer !== 1) return false;
        // 旧存档按实际进图或通关记录补齐。新建存档里预置的第一层不算已观看。
        if (!d.mapIntrosSeen) {
          d.mapIntrosSeen = {};
          for (const map of SD.MAPS) {
            if (d.positions?.[map.index] || d.clearedMaps?.[map.index]) d.mapIntrosSeen[map.index] = true;
          }
        }
        this.data = d;
        return true;
      } catch (e) { return false; }
    }
    save() {
      if (!this.data) return;
      try {
        // 剔除临时运行字段
        localStorage.setItem(SD.SAVE_KEY, JSON.stringify(this.data));
      } catch (e) { console.warn('Save failed', e); }
      SD.questPanel?.scheduleRefresh();
    }
    clearSave() {
      localStorage.removeItem(SD.SAVE_KEY);
      this.data = null;
      SD.judge.clearCache();
    }
    hasSave() {
      try { const r = localStorage.getItem(SD.SAVE_KEY); return !!r && JSON.parse(r).saveVer === 1; } catch (e) { return false; }
    }

    // ---- 背包 ----
    bag(mapIdx) {
      const m = mapIdx || (this.data && this.data.currentMap) || 1;
      if (!this.data.mapBags[m]) this.data.mapBags[m] = {};
      return this.data.mapBags[m];
    }
    count(id) {
      if (!this.data) return 0;
      const p = this.data.persistBag[id] || 0;
      const curLocal = this.bag()[id] || 0;
      return SD.ITEMS[id] && SD.ITEMS[id].persist ? p + (this.data.mapBags[this.data.currentMap][id] || 0) : (p + curLocal);
    }
    // 在任意地图状态下都算可用的持有数
    has(id, n = 1) { return this.count(id) >= n; }
    currentBagMerged() {
      const out = {};
      for (const [k, v] of Object.entries(this.data.persistBag)) if (v > 0) out[k] = (out[k] || 0) + v;
      const mb = this.bag();
      for (const [k, v] of Object.entries(mb)) if (v > 0) out[k] = (out[k] || 0) + v;
      return out;
    }
    addItem(id, n = 1, silent = false) {
      const item = SD.ITEMS[id];
      if (!item) return;
      if (item.maxStack && this.count(id) >= item.maxStack) {
        if (!silent) SD.toast(`「${item.name}」最多只能带 ${item.maxStack} 个，装不下了。`, 'warn');
        return false;
      }
      const m = this.data.currentMap;
      if (item.persist) this.data.persistBag[id] = (this.data.persistBag[id] || 0) + n;
      else this.bag(m)[id] = (this.bag(m)[id] || 0) + n;
      this.data.flags['got:' + id] = true;
      // 自动放进空快捷位（非 hold 也放，方便查看）
      const qs = this.data.quickSlots;
      const limit = this.equipped('accessory') === 'acc_bag' ? 5 : 3;
      if (!qs.slice(0, limit).includes(id)) {
        for (let i = 0; i < limit; i++) {
          if (!qs[i]) { qs[i] = id; break; }
        }
      }
      if (!silent) {
        if (SD.banner) SD.banner({ kind: 'item', title: `${item.name}${n > 1 ? ' ×' + n : ''}`, sub: '获得物品', iconId: id, desc: item.cat });
        else SD.toast(`获得「${item.name}」×${n}`, 'good');
        SD.audio.play('pickup');
      }
      this.checkCodexAndAch();
      this.save();
      return true;
    }
    removeItem(id, n = 1) {
      if (this.count(id) < n) return false;
      let left = n;
      const m = this.data.currentMap;
      const mb = this.bag(m);
      if (mb[id]) { const take = Math.min(mb[id], left); mb[id] -= take; left -= take; if (mb[id] <= 0) delete mb[id]; }
      if (left > 0 && this.data.persistBag[id]) {
        const take = Math.min(this.data.persistBag[id], left);
        this.data.persistBag[id] -= take; left -= take;
        if (this.data.persistBag[id] <= 0) delete this.data.persistBag[id];
      }
      this.save();
      return true;
    }

    // ---- 衣橱 ----
    unlockOutfit(id) {
      if (!SD.OUTFITS[id] || this.data.outfitUnlocks[id]) return;
      this.data.outfitUnlocks[id] = true;
      SD.toast(`衣橱解锁新行装：「${SD.OUTFITS[id].name}」`, 'good');
      SD.audio.play('unlock');
      this.checkCodexAndAch();
      this.save();
    }
    equipped(slot) { return this.data ? this.data.equipped[slot] : null; }
    wearOutfit(id) {
      const o = SD.OUTFITS[id];
      if (!o || !this.data.outfitUnlocks[id]) return false;
      this.data.equipped[o.slot] = id;
      this.data.flags['wore:' + id] = true;
      this.data.flags['deepOutfit:' + id] = true;
      // 冰爪自动装备逻辑（冰爪是道具，穿上即携带即可）
      this.save();
      this.checkCodexAndAch();
      return true;
    }

    // ---- 统计与点位进度 ----
    mStats(m = this.data.currentMap) {
      if (!this.data.mapStats[m]) this.data.mapStats[m] = { hintsUsed: 0, fails: 0, deliveriesDone: 0, startTime: Date.now(), sideAfterClear: 0, deliveriesEver: 0 };
      return this.data.mapStats[m];
    }
    passRound(pointId, roundIdx, text) {
      const d = this.data;
      d.flags[`passed_${pointId}_${roundIdx}`] = true;
      const rKey = 'rounds_' + pointId;
      d.flags[rKey] = Math.max(d.flags[rKey] || 0, roundIdx + 1);
      const tk = `${pointId}|${roundIdx}`;
      if (!d.flags['texts:' + tk]) d.flags['texts:' + tk] = [];
      if (!d.flags['texts:' + tk].includes(text)) d.flags['texts:' + tk].push(text);

      // 通用 onDone flag
      const t = SD.TEXTS[pointId];
      const round = t.rounds[roundIdx];
      if (t.onDone && t.onDone.flag && roundIdx === t.rounds.length - 1) d.flags[t.onDone.flag] = true;

      // 各点位具体奖励与剧情效果
      const give = (id, n = 1) => this.addItem(id, n);
      switch (pointId) {
        case 'm1_clerk': give('visit_tag'); break;
        case 'm1_warden':
          if (roundIdx === 0) d.flags.m1_warden_r1 = true;
          else { d.flags.m1_door1_open = true; d.flags.m1_warden_done = true; SD.audio.play('door'); }
          break;
        case 'm1_traveler': break;
        case 'm1_groom': d.flags.groom_hint = true; break;
        case 'm1_merchant': this.unlockOutfit('acc_bag'); break;
        case 'm2_lampkeeper': give('lantern'); break;
        case 'm2_elder':
          if (roundIdx === 0) d.flags.m2_elder_r1 = true;
          else { give('forest_key'); d.flags.m2_elder_done = true; }
          break;
        case 'm2_stone': d.flags.m2_stone_lit = true; break;
        case 'm2_kid': d.flags.kid_talked = true; give('dry_wood', 2); break;
        case 'm2_echo': give('guide_stone'); break;
        case 'm2_spirit': this.unlockOutfit('hat_wreath'); break;
        case 'm3_skeleton': give('jailer_key'); break;
        case 'm3_ambig': d.flags.m3_door1_open = true; SD.audio.play('door'); break;
        case 'm3_scribe':
          if (!this.has('codex_page')) give('codex_page');
          d.flags.scribe_codex = true;
          break;
        case 'm3_prisoner':
          if (roundIdx === 2) {
            give('dungeon_rune');
            this.unlockOutfit('hat_iron');
          }
          break;
        case 'm3_tablet': give('ancient_slab'); d.flags.m3_tablet_done = true; break;
        case 'm3_guard': d.flags.m3_gate_open = true; SD.audio.play('door'); break;
        case 'm4_gatekeeper': if (roundIdx === 1) d.flags.m4_gate_open = true; break;
        case 'm4_iceranger': give('ice_claw'); d.flags.ice_claw_equipped = true; d.flags.used_ice_claw = true; break;
        case 'm4_pilgrim': give('ice_shard'); d.flags.pilgrim_given = true; d.flags.m4_pilgrim_done = true; break;
        case 'm4_insc': if (roundIdx === 1) { give('ice_shard'); d.flags.m4_insc_lit = true; } break;
        case 'm4_reflection': d.flags.reflection_done = true; d.flags.m4_shortcut_open = true; SD.audio.play('crack'); break;
        case 'm4_mech': d.flags.m4_ice_bridge_frozen = true; break;
        case 'm4_crystals': this.unlockOutfit('hat_crystal'); this.unlockOutfit('acc_icicle'); break;
        case 'm5_scribe': give('prayer_line'); break;
        case 'm5_east': d.flags.m5_east_lit = true; this.recordWingFirst('east'); break;
        case 'm5_west': d.flags.m5_west_lit = true; this.recordWingFirst('west'); break;
        case 'm5_armored': give('order_badge'); break;
        case 'm5_core': if (roundIdx === 1) give('sanctuary_seal'); break;
        case 'm5_keeper': this.unlockOutfit('hat_rune'); this.unlockOutfit('acc_rune'); d.flags.m5_keeper_done = true; break;
        default: break;
      }

      // 特殊宽容标记
      if (pointId === 'm3_scribe' && d.flags['got:elder_letter2']) d.flags.scribe_full_notes = true;

      // 最后轮完成标记
      if (roundIdx === t.rounds.length - 1) {
        d.flags['done_' + pointId] = true;
        // 隐藏 NPC 线索
        if (t.hidden && !d.hiddenClues.includes(pointId)) {
          d.hiddenClues.push(pointId);
          SD.toast(`隐秘线索（${d.hiddenClues.length}/5）：「${t.name}」的认可`, 'good');
        }
        // 隐藏 NPC 往事自动弹出标记（由 UI 读取 story 并展示）
        if (t.story && !t.storyAfterItem) this.markStoryHeard(pointId, true);
        // 若已完成本图所有主判定，刷新任务
        this.checkCodexAndAch();
      } else {
        // 中间轮通过后快速刷新图鉴
        this.checkCodexAndAch();
      }

      // 成就判定：一次说准 / 不辩解 / 换一种说法 / 第五次才过
      const failsKey = `cf_${pointId}_${roundIdx}`;
      const failsBefore = d.flags[failsKey] || 0;
      if (round.tolerance === 'L3' && failsBefore === 0) this.grantAch('a13');
      if (pointId === 'm3_prisoner' && roundIdx === 2 && failsBefore === 0) this.grantAch('a19');
      if (failsBefore >= 5) this.grantAch('a17');
      // 同一位 NPC 的不同轮次或重说中用两段不同的话判定通过，即解锁「换一种说法」
      const ptPassKey = 'pass_texts:' + pointId;
      if (!Array.isArray(d.flags[ptPassKey])) d.flags[ptPassKey] = [];
      if (!d.flags[ptPassKey].includes(text)) d.flags[ptPassKey].push(text);
      if (d.flags[ptPassKey].length >= 2) this.grantAch('a18');
      // 空手进门：本图未发生任何交付便通过出口关键判定
      const exitPoints = ['m1_warden', 'm2_elder', 'm3_guard', 'm4_mech', 'm5_core'];
      if (exitPoints.includes(pointId) && this.mStats().deliveriesDone === 0) this.grantAch('a15');
      // 说给石头听：四处都说过
      if (['m1_echo', 'm3_well', 'm5_whisper', 'm4_reflection'].every(id => d.flags['done_' + id])) this.grantAch('a16');

      d.mainStats.totalRoundsPassed++;
      // 重置连续失败计数（但保留总失败用于统计）
      d.flags[failsKey] = 0;
      this.checkCodexAndAch();
      this.save();
    }

    recordWingFirst(w) {
      if (!this.data.flags.wingFirst) this.data.flags.wingFirst = w;
    }
    wingSequence() {
      return this.data.flags.wingFirst === 'west' ? ['moon', 'sun', 'star'] : ['sun', 'moon', 'star'];
    }

    failRound(pointId, roundIdx) {
      const d = this.data;
      const fk = `cf_${pointId}_${roundIdx}`;
      d.flags[fk] = (d.flags[fk] || 0) + 1;
      d.flags[`tf_${pointId}_${roundIdx}`] = (d.flags[`tf_${pointId}_${roundIdx}`] || 0) + 1;
      this.mStats().fails++;
      d.mainStats.totalFails++;
      this.save();
      return d.flags[fk];
    }

    markStoryHeard(pointId, silent = false) {
      const t = SD.TEXTS[pointId];
      if (!t || !t.story) return;
      this.data.flags['story_heard:' + pointId] = true;
      if (t.story.achievementId) this.grantAch(t.story.achievementId, silent);
      if (t.story.deepKey) {
        // 人物深档立即解锁
        const cid = CODEX_PT_REVERSE[pointId];
        if (cid) this.data.codexDeep[cid] = true;
      }
      this.checkCodexAndAch();
      this.save();
    }

    // ---- 交付 ----
    canDeliverItemTo(itemId, pointId) {
      // 特殊：断齿梳子可交给囚徒（软化第三轮为 L2）
      if (itemId === 'comb' && pointId === 'm3_prisoner') {
        return !this.data.flags.comb_given ? { kind: 'comb', text: '囚徒把那把断了齿的木梳接到手里，指腹顺着梳背抹过去，松木的气味还在，跟许多年前一样。他眼圈一下就红了。「……是她托人捎进来的。」他把梳子按在心口上，「第三问，我不拿狠话压你了。你慢慢讲。」', flag: 'comb_given' } : null;
      }
      // 冰窖朝圣者收火源
      if (pointId === 'm4_pilgrim' && ['torch', 'lantern', 'oiled_lamp', 'spare_torch', 'dry_wood'].includes(itemId)) {
        if (this.data.flags.pilgrim_warm || this.data.flags.pilgrim_given) return null;
        return { kind: 'fire', text: '老人抖着手，把那点火拢进掌心，僵硬的指节这才松开了一点。「暖的……真的是暖的。」他仰起头看你，眼里又有了活气。', fire: true };
      }
      // 额外的人情交付（不占 9 条主交付链名额，但同样记图鉴深档与往事）
      const extraDeliv = this.extraDeliveryInfo(itemId, pointId);
      if (extraDeliv) return extraDeliv;
      for (const d of SD.DELIVERIES) {
        if (d.itemId === itemId && d.targetPoint === pointId) {
          if (this.data.flags['deliv:' + d.id]) return null;
          return { kind: 'chain', chain: d };
        }
      }
      // 长老的另一封信也可以在抄写员处交付（ELDER_LETTER2）
      return null;
    }
    deliverItem(pointId, itemId) {
      const info = this.canDeliverItemTo(itemId, pointId);
      if (!info) return { ok: false, text: this.wrongItemText(pointId, itemId) };
      const d = this.data;
      const DT = (SD.DELIVERY_TEXTS && SD.DELIVERY_TEXTS[itemId]) || null;
      if (info.kind === 'comb') {
        this.removeItem('comb', 1);
        d.flags.comb_given = true;
        SD.audio.play('pass');
        this.checkCodexAndAch(); this.save();
        return { ok: true, text: info.text };
      }
      if (info.kind === 'fire') {
        this.removeItem(itemId, 1);
        d.flags.pilgrim_warm = true;
        SD.audio.play('pass');
        this.checkCodexAndAch(); this.save();
        return { ok: true, text: info.text, afterFire: true };
      }
      if (info.kind === 'extra') {
        this.removeItem(itemId, 1);
        d.flags[info.flag] = true;
        if (info.deepCodex) d.codexDeep[info.deepCodex] = true;
        if (info.give) this.addItem(info.give.id, info.give.n || 1);
        // 半截蜡烛给守灯人：直接换到提灯
        if (itemId === 'candle_half' && pointId === 'm2_lampkeeper' && !this.has('lantern')) this.addItem('lantern', 1);
        SD.audio.play('pass');
        this.checkCodexAndAch(); this.save();
        return { ok: true, text: info.text };
      }
      const chain = info.chain;
      this.removeItem(itemId, 1);
      d.flags['deliv:' + chain.id] = true;
      const ms = this.mStats(chain.targetMap || d.currentMap);
      ms.deliveriesDone++;
      ms.deliveriesEver++;
      // 当前所在图若与交付目标图不同也计入跨图统计
      if (chain.targetMap !== d.currentMap) this.mStats(d.currentMap).deliveriesDone += 0;

      if (DT && DT.transform) {
        const [fromId, toId] = DT.transform;
        this.removeItem(toId, this.count(toId)); // 先清旧的（如果有）
        this.addItem(toId, 1);
      }
      if (DT && DT.flag) d.flags[DT.flag] = true;
      if (itemId === 'elder_letter2') {
        d.flags.scribe_full_notes = true;
        if (!this.has('codex_page')) this.addItem('codex_page', 1);
      }
      if (DT && DT.extraGive) this.addItem(DT.extraGive.id, DT.extraGive.n);
      if (DT && DT.specialFlag === 'roster_delivered') {
        if (!this.has('order_badge')) this.addItem('order_badge', 1);
      }
      // 交付后解锁对方人物志深档（若该点位在人物志中）
      const codexPidMap = { m1_traveler: 'NPC-03', m1_groom: 'NPC-04', m3_scribe: 'NPC-12', m2_elder: 'NPC-07', m2_kid: 'NPC-08', m3_prisoner: 'NPC-13', m5_armored: 'NPC-22', m5_oldwoman: 'NPC-23' };
      if (codexPidMap[pointId]) d.codexDeep[codexPidMap[pointId]] = true;
      // 抄写员名牌交付也给一点批注（降低碑文提示）
      if (itemId === 'nameplate') {
        d.flags.nameplate_given = true;
        if (!this.has('codex_page')) this.addItem('codex_page', 1);
        if (d.flags['deliv:d_letter2']) d.flags.scribe_full_notes = true;
      }
      if (itemId === 'wood_knife') d.flags.kid_talked = true;

      // 成就
      if (itemId === 'thimble') this.grantAch('a06');
      if (itemId === 'oil_lamp') this.grantAch('a07');
      if (itemId === 'broken_arrow') this.grantAch('a08');
      if (itemId === 'wedding_ring') this.grantAch('a09');
      if (itemId === 'unsent_letter') this.grantAch('a10');
      if (itemId === 'order_badge' || itemId === 'order_roster') this.grantAch('a11');
      const chainDone = SD.DELIVERIES.filter(c => d.flags['deliv:' + c.id]).length;
      if (chainDone >= SD.DELIVERIES.length) this.grantAch('a12');

      this.checkCodexAndAch();
      this.save();
      return { ok: true, text: DT ? DT.text : (info.text || '对方收下了东西。'), flag: d.flags };
    }
    extraDeliveryInfo(itemId, pointId) {
      const key = 'deliv:x_' + pointId + '_' + itemId;
      if (this.data.flags[key]) return null;
      const polish = SD.TEXTS[pointId] && SD.TEXTS[pointId].deliverText;
      if (polish && polish[itemId]) {
        return { kind: 'extra', flag: key, deepCodex: CODEX_PT_REVERSE[pointId], text: polish[itemId] };
      }
      if (itemId === 'pilgrim_button' && pointId === 'm4_iceranger') {
        return { kind: 'extra', flag: key, deepCodex: 'NPC-17', text: '巡冰人把那枚刻着风向纹的小铜扣捏起来，在指间翻了个面，忽然笑出一声：「这是我们当年巡冰队的扣子……三百年过去，还有人替我把这东西捡回来。」他把铜扣重新别回护肩，声音压低了些，「你要去给东边那架歪掉的风向标排叶片，就记牢：三片冰棱叶，从长到短，顺着气流的方向排。排对了，风自己会把雪堆吹开。长短别乱插，越调只会越歪。」' };
      }
      if (itemId === 'frozen_prayer' && pointId === 'm5_scribe') {
        return { kind: 'extra', flag: key, deepCodex: 'NPC-20', give: this.has('prayer_line') ? null : { id: 'prayer_line', n: 1 }, text: '沉默的抄经人把冰封的祷词页贴在掌心，等那层薄冰一点点化开。他提笔补全冻断的半句，字迹很轻，却再没有改过的痕迹：「原来这一页，是替没来得及回家的人写的。」他把祷词页收进怀里的经匣，又将一截抄好的残句推到你面前：「带着它。到了祭坛前，它会替你想起该说的顺序。」' };
      }
      if (itemId === 'old_letter' && pointId === 'm2_elder') {
        return { kind: 'extra', flag: key, deepCodex: 'NPC-07', text: '老者接过登记簿里夹着的旧信，指腹抚过落款。「凯尔·维恩……这歪歪扭扭的字，错不了。有他的亲笔信作证，就不用再找那支箭了。」' };
      }
      return null;
    }
    wrongItemText(pointId, itemId) {
      const name = (SD.ITEMS[itemId] && SD.ITEMS[itemId].name) || '这样东西';
      if (SD.TEXTS[pointId] && SD.TEXTS[pointId].kind === 'device') return `装置上的纹路毫无变化。${name}在这里派不上用场。`;
      return `对方看了看${name}，轻轻摇了摇头：「这不是我要等的东西。」`;
    }

    // ---- 图鉴 ----
    codexStatus(entry) {
      const g = this.data;
      let light = false, deep = false;
      const id = entry.id;
      if (NPC_PT[id]) {
        const pid = NPC_PT[id];
        light = !!g.flags['met_' + pid];
        deep = pointDeepDone(g, pid) || !!g.codexDeep[id];
      } else if (OBJ_LIGHT[id]) {
        light = !!OBJ_LIGHT[id](g);
        deep = !!OBJ_DEEP[id](g);
      } else if (entry.itemId) {
        light = !!g.flags['got:' + entry.itemId] || this.count(entry.itemId) > 0;
        deep = !!g.flags['deep:' + entry.itemId] || !!g.flags['used:' + entry.itemId] || !!g.flags['wore:' + entry.itemId] || (!!g.flags['deliv:']) || SD.DELIVERIES.some(dl => dl.itemId === entry.itemId && g.flags['deliv:' + dl.id]);
      } else if (entry.outfitId) {
        light = !!g.outfitUnlocks[entry.outfitId];
        deep = !!g.data?.flags?.['wore:' + entry.outfitId] || !!g.flags['wore:' + entry.outfitId] || (entry.outfitId === 'cloak_gray' && !!g.flags['deep:cloak_gray']);
      }
      return { light, deep: light && deep };
    }
    // 端详道具加深档
    inspectItemDeep(id) {
      if (!this.data) return;
      this.data.flags['deep:' + id] = true;
      this.checkCodexAndAch();
      this.save();
    }

    // ---- 成就 ----
    grantAch(id, silent = false) {
      const d = this.data;
      if (!d || d.achievements[id]) return false;
      const a = SD.ACHIEVEMENTS.find(x => x.id === id);
      if (!a) return false;
      d.achievements[id] = { time: Date.now(), map: d.currentMap };
      if (!silent) SD.audio.play('acheive');
      if (SD.banner) SD.banner({ kind: 'ach', title: a.name, sub: '成就达成', desc: a.desc || a.hint || '' });
      else if (!silent) SD.toast(`成就解锁 ·「${a.name}」`, 'ach');
      // 元成就「咏者的手记」：其余39项达成26项
      if (id !== 'a40') {
        const others = SD.ACHIEVEMENTS.filter(x => x.id !== 'a40' && d.achievements[x.id]).length;
        if (others >= 26 && !d.achievements['a40']) setTimeout(() => this.grantAch('a40'), 350);
      }
      this.save();
      return true;
    }

    checkCodexAndAch() {
      const d = this.data;
      if (!d) return;
      // 收藏类
      const counts = { 人物志: 0, 器物录: 0, 行装录: 0 };
      SD.CODEX.forEach(e => {
        const st = this.codexStatus(e);
        if (st.light) counts[e.cat]++;
      });
      if (counts['器物录'] >= 22) this.grantAch('a35', true);
      if (counts['行装录'] >= 30) this.grantAch('a36', true);
      if (counts['人物志'] >= 25) this.grantAch('a37', true);
    }

    // 进入新地图（处理跨图补给）
    enterMap(mapIndex, fromEntry = true) {
      const d = this.data;
      const m = SD.MAPS[mapIndex - 1];
      d.currentMap = mapIndex;
      if (!d.visitedMaps.includes(mapIndex)) d.visitedMaps.push(mapIndex);
      // 地图独立进入时的补给（只在背包中完全缺少该关键道具时补给一次）
      if (fromEntry) {
        const kit = SD.ENTRY_KIT[m.id] || [];
        kit.forEach(e => {
          if (!this.has(e.id)) {
            // 直接给进当前图包或常驻包（不写 got 之外多余提示）
            const it = SD.ITEMS[e.id];
            if (it.persist) d.persistBag[e.id] = (d.persistBag[e.id] || 0) + e.n;
            else this.bag(mapIndex)[e.id] = (this.bag(mapIndex)[e.id] || 0) + e.n;
            d.flags['got:' + e.id] = true;
          }
        });
        // 独立进入时若缺少前置地图解锁的印记行装，补一份行装副本，保证隐藏/印记点位也可独立体验
        const entryOutfits = { 4: ['hat_wreath'], 5: ['hat_wreath', 'cloak_ice'] }[mapIndex] || [];
        entryOutfits.forEach(oid => { if (!d.outfitUnlocks[oid]) this.unlockOutfit(oid); });
        // 重进已通关地图记一下，用于成就「回头看一眼」
        if (d.clearedMaps[mapIndex]) d.flags['reentered:' + mapIndex] = true;
      }
      d.positions[mapIndex] = { x: m.spawn.x, y: m.spawn.y };
      this.mStats(mapIndex);
      this.save();
    }

    completeMap(mapIndex) {
      const d = this.data;
      const first = !d.clearedMaps[mapIndex];
      d.clearedMaps[mapIndex] = true;
      if (mapIndex < 5) d.unlockedMaps = Math.max(d.unlockedMaps, mapIndex + 1);
      // 地图徽章与装扮
      if (mapIndex === 1) { this.grantAch('a01'); }
      if (mapIndex === 2) { this.grantAch('a02'); this.unlockOutfit('cloak_green'); }
      if (mapIndex === 3) { this.grantAch('a03'); this.unlockOutfit('cloak_purple'); }
      if (mapIndex === 4) { this.grantAch('a04'); this.unlockOutfit('cloak_ice'); }
      if (mapIndex === 5) { this.grantAch('a05'); }
      // 不点暗示（本图0暗示）
      if (this.mStats(mapIndex).hintsUsed === 0) this.grantAch('a14');
      if (d.mainStats.totalHints === 0 && d.mainStats.totalFails === 0) this.grantAch('a38');
      const elapsedMs = Date.now() - d.startedAt + (d.playTimeMs || 0);
      if (mapIndex === 5 && elapsedMs < 3 * 3600 * 1000) this.grantAch('a39');
      this.checkCodexAndAch();
      this.save();
      return first;
    }

    unlockAllCodexTypesSummary() {
      const c = { 人物志: { light: 0, deep: 0, total: 0 }, 器物录: { light: 0, deep: 0, total: 0 }, 行装录: { light: 0, deep: 0, total: 0 } };
      SD.CODEX.forEach(e => {
        const st = this.codexStatus(e);
        const o = c[e.cat];
        o.total++;
        if (st.light) o.light++;
        if (st.deep) o.deep++;
      });
      return c;
    }
  }

  SD.state = new GameState();
  SD.NPC_PT = NPC_PT;
  SD.CODEX_PT_REVERSE = CODEX_PT_REVERSE;
})();
