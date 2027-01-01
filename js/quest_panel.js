/* 根据游戏已记录的事件更新两条任务线，不另存一套进度。 */
(function (SD) {
  'use strict';

  function step(label, complete, clue, route, progress = '') {
    return { label, complete: Boolean(complete), clue, route, progress };
  }

  function investigation(f, has, complete) {
    const label = '查清凯尔的去向';
    if (complete || f.m2_caseSolved) return step(label, true);
    const witness = !f.m2_witnessLamp ? '守灯人' : !f.m2_witnessKid ? '拾柴的孩子' : !f.m2_denial ? '露营老者' : '';
    if (witness) return step(label, false, '各人看到的、听到的未必相同。', '问问守灯人、拾柴的孩子或露营老者。还缺' + witness + '的证词。');
    if (f['deliv:d_arrow'] || f['deliv:x_m2_elder_old_letter']) {
      return step(label, false, '对照手记，看看哪句话与物证对不上。', '提起你刚交付的断箭或旧信，指出它与老者说法的矛盾，追问缘由。');
    }
    return step(label, false, '需要一件能和证词互相印证的实物。', has('old_letter') || has('broken_arrow') ?
      '通过「交付」把断箭或旧信递给露营老者。' : '从浅滩过溪，在西北岸乱石之间找那截缠着白布的断箭。');
  }

  function forestRoute(f) {
    const label = '打通洞窟路线';
    if (f.bridge_fixed || f.m2_stone_lit || f.signpost_done) return step(label, true);
    if (SD.state.has('wood_log', 3)) {
      return step(label, false, '手里的木料够搭一条路了。', '到溪流东边的木桩旁调查，用三根木料修好断桥。');
    }
    if (SD.world.hasLight()) {
      return step(label, false, '石碑上的字在火光下格外清楚。', '带着光源去南岸与石碑交谈。也可扶正北岸路标或修桥。');
    }
    return step(label, false, '桥断了，溪上还有别的落脚处。', '从浅滩过溪去扶正北岸路标，或收集三根木料修桥。');
  }

  function dungeonInscription(f, has) {
    const label = '还原地窟铭文';
    if (has('ancient_slab') || f.m3_tablet_done) return step(label, true);
    const missing = [1, 2, 3].filter(i => !f.m3_pillar_reads?.includes(i));
    if (f.m3_pillars_read || !missing.length) {
      return step(label, false, '对照三张拓片，哪一行的刻痕和前后两段相合？',
        '带上照明，去东环石碑前说出誓言的本意和你判断的依据。');
    }
    const places = ['查看西北角第一根石柱。', '查看井边的第二根石柱。', '查看内环北侧的第三根石柱。'];
    return step(label, false, '三根石柱各有一段铭文，可以从任意一根开始拓印。',
      places[missing[0] - 1], `拓片 ${3 - missing.length}/3`);
  }

  function dungeonRune(f, has) {
    const label = '取得地牢符文';
    if (has('dungeon_rune') || f.done_m3_prisoner || f.m3_gate_open) return step(label, true);
    if ((f.rounds_m3_prisoner || 0) < 2 || f['deliv:d_ring'] || f.comb_given) {
      return step(label, false, '牢房里有人还记得守卫的规矩。', '用侧牢钥匙打开东牢，听完囚徒的问话。');
    }
    if (has('comb') || has('wedding_ring')) {
      return step(label, false, '你身上有他惦记的旧物。', '把断齿梳子或婚戒交给东牢的囚徒。');
    }
    return step(label, false, '一枚戒指掉在了暗处。', '带上照明，查看内环南侧落石附近的墙角。');
  }

  const mainLines = {
    1(f, has) {
      return [
        step('向书记员登记', has('visit_tag') || f.done_m1_clerk || f.m1_door1_open,
          '守卫要先看你进门的凭据。', '到左边柜台与书记员交谈，说明姓名、来处和来意，领取来访木牌。'),
        step('翻看登记簿', f.obj_reg_read || f.m1_door1_open,
          '有人比你先一步进了那扇门。', '查看书记员身后的登记簿，留意最后一行的姓名和去向。'),
        step('说服北门守卫', f.m1_door1_open,
          f.m1_warden_r1 ? '他关心的是上一位来访者。' : '把书记员给的凭据备好。',
          f.m1_warden_r1 ? '告诉守卫你从登记簿末行读到了什么。' : '与北门守卫交谈，点「出示」选择来访木牌，再说明来意。'),
        step('穿过北侧木门', false, '守卫已让开了路。', '沿着地毯向上走，穿过木门到达出口。'),
      ];
    },
    2(f, has) {
      const key = has('forest_key') || f.m2_elder_done || f.done_m2_elder;
      return [
        investigation(f, has, key),
        step('取得林间钥匙', key, '露营老者还有顾虑。', '回到篝火东边，和老者谈谈你为何独自上路，以及进洞想做什么、带了什么。'),
        forestRoute(f),
        step('离开林地', false, '钥匙能打开洞口。', '沿打通的路线，走到东北的洞窟入口。'),
      ];
    },
    3(f, has) {
      return [
        step('取得侧牢钥匙', has('jailer_key') || f.done_m3_prisoner || f.m3_gate_open,
          '狱卒至今还按旧规矩办事。', '去外环南侧找狱卒骸骨，出示来访木牌或长老介绍信。'),
        step('解开歧义石门', f.m3_door1_open || f.m3_gate_open,
          '同一个词可能指向两个地方。', '到中环西侧查看门上的两种解释，结合周围的环境说明去向。'),
        dungeonInscription(f, has),
        dungeonRune(f, has),
        step('打开第三环闸口', f.m3_gate_open, '囚徒留下的两件东西都派得上用场。', '戴上锈蚀铁头箍，向骷髅守卫出示地牢符文。'),
        step('走进核心前厅', false, '最后一扇闸门已经升起。', '穿过第三环闸口，前往中央入口。'),
      ];
    },
    4(f, has) {
      return [
        step('回应水晶守门人', f.m4_gate_open || f.m4_ice_bridge_frozen,
          '水晶会映出藏在心里的事。', '带着古老石板，回答南入口守门人的问询。'),
        step('取得冰晶碎片', has('ice_shard') || f.m4_ice_bridge_frozen,
          '冰湖中央有一圈不打滑的雪地。', '去冰湖中央的铭文台。也可给朝圣者送火，或用冰爪打开冰壳。'),
        step('让北侧断桥重新连接', f.m4_ice_bridge_frozen, '桥头机关与冰晶泛着相似的光。', '把冰晶碎片出示给桥头的断桥机关。'),
        step('走过北侧冰桥', false, '新凝出的冰已经能承住脚步。', '从桥头向北跨过冰桥，走到核心入口。'),
      ];
    },
    5(f, has) {
      const round = Math.min((f.rounds_m5_phantom || 0) + 1, 3);
      return [
        step('点亮西翼', f.m5_west_lit, '守殿灵在等从冰窖带来的光。', '向西侧守殿灵出示冰晶碎片并回应它。'),
        step('点亮东翼', f.m5_east_lit, '同一束光可以照亮两翼。', '把冰晶碎片出示给东翼石碑，再回答它的问题。'),
        step('取得圣所徽记', has('sanctuary_seal') || f.done_m5_phantom,
          '留意两翼之间的机关。', '到大厅中央回应核心机关的问询。'),
        step('作出最后的选择', f.done_m5_phantom,
          round === 3 ? '幻影想知道圣物该何去何从。' : '让它听清你的来意。',
          round === 3 ? '出示圣所徽记，说明你对圣物去留的立场。幻影会接着问你的理由。' : '沿中央通道走向白色人影，与它交谈。',
          `第 ${round}/3 问`),
      ];
    },
  };

  // 每层隐藏任务分为取得线索、发现角色、获得认可。
  const hiddenLeads = {
    m1_merchant(d) {
      return [
        step('寻找侧门的机关', d.flags.m1_side_open,
          '墙上的旧年号记着前庭的往事。', '查看大厅北侧的刻字石板机关，比较三件事的先后。'),
        '西边传来一阵布包摩擦声。',
        '沿着西侧门后的窄巷走进去看看。',
      ];
    },
    m2_spirit(d) {
      return [
        step('打听林间小路', d.flags.kid_talked,
          '常在林子里捡柴的人，也许知道近路。', '去南岸找背柴篓的孩子，听听他需要什么帮助。'),
        '孩子说过，灌木中有一条踩出来的小路。',
        '去南岸东侧探索灌木间的小径。',
      ];
    },
    m3_wraith(d) {
      return [
        step('寻找隐蔽的入口', d.flags.fakeWallOpen, '有一段墙的回声听起来很空。', d.flags.fakeWallSeen
          ? '再查看一次那块刚裂开的墙砖。' : '留意地窟东南走廊的墙面。'),
        '裂开的墙砖后还有空间。',
        '从东南角打开的墙洞进去看看。',
      ];
    },
    m4_crystals(d) {
      return [
        step('寻找林间的信物', d.equipped.hat === 'hat_wreath', '林间曾有人把客人的标记编进藤蔓。', d.outfitUnlocks?.hat_wreath
          ? '打开衣橱戴上藤编花环。' : '先完成雾语林地的隐藏任务，再到衣橱戴上藤编花环。'),
        '戴着花环时，冰壁里有光在回应。',
        '佩戴花环靠近东北的水晶簇，留意冰壁缝隙里的微光。',
      ];
    },
    m5_keeper(d) {
      return [
        step('寻找冰窖的印记', d.equipped.cloak === 'cloak_ice', '有一件衣服还带着冰窖的霜纹。', d.outfitUnlocks?.cloak_ice
          ? '打开衣橱穿上冰蓝晶斗篷。' : '先完成霜语冰窖的主线，再到衣橱穿上冰蓝晶斗篷。'),
        '有几根石柱遮住了通往殿后的窄路。',
        '穿着冰蓝晶斗篷，沿东北石柱旁的窄路往里走。',
      ];
    },
  };

  function hiddenLine(map, data) {
    const point = map.points.find(p => p.hidden);
    if (!point || !hiddenLeads[point.id]) return [];
    const { id } = point;
    const flags = data.flags;
    const complete = Boolean(flags['done_' + id] || data.hiddenClues?.includes(id));
    const found = complete || Boolean(flags['secret_seen:' + id] || flags['visited_dlg:' + id]);
    const name = found ? SD.TEXTS[id]?.name || '隐藏角色' : '隐藏角色';
    const [lead, clue, location] = hiddenLeads[id](data);
    return [
      { ...lead, complete: lead.complete || found },
      step(`发现${name}`, found, clue, location),
      step(found ? `获得${name}的认可` : '完成隐藏对话', complete,
        lead.complete ? '仔细听对方在意什么，再用自己的话回应。' : lead.clue,
        lead.complete ? location + '与' + name + '交谈。' : lead.route),
    ];
  }

  const labels = { done: '已完成', current: '进行中', pending: '未完成' };
  const tracks = ['main', 'hidden'].map(key => ({
    key,
    tab: document.getElementById(`play-quest-${key}-tab`),
    panel: document.getElementById(`play-quest-${key}`),
    signature: '',
  }));

  function selectTrack(selected) {
    for (const track of tracks) {
      const active = track === selected;
      track.tab.setAttribute('aria-selected', String(active));
      track.tab.tabIndex = active ? 0 : -1;
      track.panel.hidden = !active;
    }
  }

  for (const [index, track] of tracks.entries()) {
    track.tab.addEventListener('click', () => selectTrack(track));
    track.tab.addEventListener('keydown', e => {
      if (e.key === ' ') {
        e.stopPropagation();
        return;
      }
      const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      selectTrack(tracks[next]);
      tracks[next].tab.focus();
    });
    track.panel.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) e.stopPropagation();
    });
  }

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function disclosure(title, text, expanded) {
    const box = element('details', 'play-quest-help');
    box.open = Boolean(expanded);
    box.append(element('summary', 'play-quest-toggle', title), element('p', 'play-quest-hint', text));
    return box;
  }

  function renderTrack(track, steps, mapChanged) {
    const signature = JSON.stringify(steps);
    const { panel } = track;
    if (track.signature === signature && !mapChanged) return;
    track.signature = signature;
    const previousScroll = mapChanged ? 0 : panel.scrollTop;
    const completed = steps.filter(item => item.complete).length;
    const total = element('p', 'play-quest-total', `已完成 ${completed} / ${steps.length}`);
    total.setAttribute('role', 'status');
    const meter = element('progress', 'play-quest-meter');
    meter.max = steps.length || 1;
    meter.value = completed;
    meter.setAttribute('aria-label', `${track.tab.textContent}进度`);
    const list = element('ol', 'play-quest-steps');
    const current = steps.findIndex(item => !item.complete);
    // 捡到物品或得到新证词时保留同一目标的展开层级，进入下一目标时重新收起。
    const open = !mapChanged && track.current === current
      ? Array.from(panel.querySelectorAll('details'), box => box.open) : [];
    track.current = current;
    for (const [index, item] of steps.entries()) {
      const isCurrent = index === current;
      const state = item.complete ? 'done' : isCurrent ? 'current' : 'pending';
      const row = element('li', 'play-quest-step');
      row.dataset.state = state;
      if (isCurrent) row.setAttribute('aria-current', 'step');
      const title = isCurrent && item.progress ? item.label + ' · ' + item.progress : item.label;
      row.append(element('span', 'play-quest-action', title),
        element('span', 'play-quest-status', labels[state]));
      if (isCurrent && item.clue) {
        const clue = disclosure('查看线索', item.clue, open[0]);
        clue.append(disclosure('具体路线', item.route, open[1]));
        row.append(clue);
      }
      list.append(row);
    }
    panel.replaceChildren(total, meter, list);
    panel.scrollTop = previousScroll;
  }

  let refreshPending = false;
  let currentMap = null;

  function refresh() {
    const data = SD.state.data;
    const map = SD.world.map;
    if (!data || !map || map.index !== data.currentMap || SD.ui?.screen !== 'play') return;
    const mapChanged = currentMap !== map;
    currentMap = map;
    const main = mainLines[map.index](data.flags, id => SD.state.has(id));
    if (data.clearedMaps?.[map.index]) main.forEach(item => { item.complete = true; });
    renderTrack(tracks[0], main, mapChanged);
    renderTrack(tracks[1], hiddenLine(map, data), mapChanged);
  }

  function scheduleRefresh() {
    if (refreshPending) return;
    refreshPending = true;
    queueMicrotask(() => {
      refreshPending = false;
      refresh();
    });
  }

  SD.questPanel = { scheduleRefresh };
})(window.SD);
