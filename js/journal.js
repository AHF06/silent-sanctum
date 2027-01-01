// 旅人手记按事件落笔。只存已经听过或亲眼见过的条目编号，翻页时不计算未来目标。
(function () {
  'use strict';
  const SD = window.SD;
  const notes = {
    '1.clerk': '柜台后的老先生等我报上姓名、来处和来意。他的笔一直悬在纸上。',
    '1.tag': '我领到了三百一十二号木牌。北门的白胡子会认得它。',
    '1.book': '书记员提起柜台上的旧簿子。他似乎很在意前一位来客。',
    '1.read': '我抄下了最后一行。「凯尔·维恩，低语谷以北猎户出身，三月初七入北侧雾语林地，未归。」',
    '1.guard': '守卫问我，上一个走进门的人叫什么，后来去了哪里。那页纸上会有答案吗？',
    '1.open': '北门开了。听到那个名字时，卫兵握紧了手里的木杆。',
    '1.lamp': '守卫说，进了雾，最先能看清的是一盏铜灯。',
    '2.hunter': '守灯人说，沿着篝火的烟走，火堆东边有个从前带人进山的老猎户。',
    '2.elder': '我听见了钥匙相碰的声音。裹着毯子的老人却只问我，为什么独自上路。',
    '2.path': '南岸东边的灌木里藏着一条小径。守灯人说，背柴的孩子知道入口。',
    '2.arrow': '老人说他在等徒弟。提起这孩子时，他下意识地攥紧了膝头的断弓。',
    '2.lamp': '守灯人记得，初七早上凯尔背着弓，问他去北岸怎么走。箭上缠着白布。',
    '2.cry': '拾柴的孩子只听见北岸的呼救和一声「师父」。对岸偏西的乱石间露出了一角白布。他没亲眼看见谁渡溪。',
    '2.denial': '老猎户认了凯尔是他徒弟，却坚称凯尔从没打算往北走，更没过溪。',
    '2.letter': '老人拆开了凯尔的旧信。信里说，北岸有人喊救命，他要过去看看。',
    '2.truth': '老猎户终于承认，凯尔过了溪。北岸的呼救声引着他沿鹿径往东，最后一次有人看见他，是在洞窟口。',
    '2.moss': '拾柴的孩子说，溪石上绿得发亮的地方连鹿都站不稳。',
    '2.water': '在浅滩，水珠从青苔上滚了下去。旁边的石面上留着一串干脚印。',
    '2.found': '我在石缝里拾到半截箭。缠在断口的白布已经磨得起了毛。',
    '2.given': '老人认出了北岸的断箭。白布底下的三点刻痕，只有他和凯尔认得。',
    '2.key': '老猎户把一枚刻着树叶的钥匙留在了我手里。',
    '2.cave': '溪北的鹿径往东通到洞口。老人提到，洞里还有一个在墙上写字的人。',
    '2.stone': '火光照亮藤纹时，我听见远处尖刺收回了泥里。',
    '3.key': '狱卒把铁钥匙推给了我。他说侧牢里还有人在写字。',
    '3.scribe': '抄写员给了我一张残页。第二处的字，被人动过手脚。',
    '3.start': '墙上留下了一笔没有收尾的字。抄写员说，旧誓的开头刻在西北角。',
    '3.first': '第一柱拓片「唯持敬意」。凿痕又深又直，槽底积着青灰石粉。',
    '3.second': '第二柱拓片有两层。表层新刻「携宝争先者」，底下的旧字「不携一物者」积着青灰石粉。',
    '3.door': '两种声音合成了一种，门后吹出潮湿的风。',
    '3.third': '第三柱拓片「可过此门」。末笔刻得极深，里头也有青灰石粉。',
    '3.slab': '旧誓是「唯持敬意、不携一物者，可过此门」。我从石碑里取出一方青石板，捂在掌心还有一点暖。',
    '3.cell': '我在碑下听见了锁链声。东边的牢里还有个活人。',
    '3.ring': '囚徒想再见一次故人的旧物。他记得南边的落石声，还有黑暗里的一点金光。',
    '3.relic': '我把一件旧物还给囚徒。铁栏后面静了很久。',
    '3.rune': '囚徒给了我铁头箍和刻着符文的骨片。他说闸口的守卫还认得这两件旧物。',
    '3.open': '石闸升起来了。门后往下的台阶上结了一层薄霜。',
    '4.guard': '水晶守门人让我过去了。冰面上浮起一条淡蓝色的小路。',
    '4.altar': '守门人说，冰湖中央的铭文台和我的青石板出自同一块岩石。',
    '4.fire': '冰柱下的朝圣者接过了火。他的手指终于能弯了。',
    '4.shard': '我拿到了一片冰晶。透过它看去，断开的冰面像是连在一起的。',
    '4.bridge': '冰晶朝北边的断桥颤动。桥头的符文盘上也有这样一道细纹。',
    '4.open': '冰晶浮回我手里，两截断桥之间已经凝出一条冰道。',
    '4.wings': '桥上的霜花分作两枝。一枝像日光，另一枝像月光，和冰晶里的纹路一样。',
    '5.wings': '大厅的东西两翼各有一道暗纹。抄经人在纸上描下冰晶的形状。',
    '5.east': '我说起一路上交出去的东西，东翼亮起了一片金色。',
    '5.west': '我承认了自己的私心。西翼的光灵向我行了一礼。',
    '5.join': '两道光在大厅中央碰到了一起。我听见脚下有一颗心在跳。',
    '5.seal': '我接住了那枚暗金徽记。长阶另一头，一个白色的人影正等着我。',
    '5.last': '幻影问起圣物是否该存在。走过这么远的路，我终于要回答这个问题了。',
  };

  function record(key) {
    const d = SD.state.data;
    const list = d.journal || (d.journal = []);
    if (notes[key] && !list.includes(key)) list.push(key);
  }

  // 旧存档沿用原有剧情标志。靠近时的 met、选关补给、图鉴解锁均不等同于听过线索。
  function sync() {
    const d = SD.state.data, f = d.flags;
    const seen = {
      '1.clerk': f.greeted_m1_clerk_0, '1.tag': f.done_m1_clerk, '1.read': f.obj_reg_read,
      '1.guard': f.greeted_m1_warden_1, '1.open': f.m1_door1_open,
      '2.elder': f.greeted_m2_elder_0, '2.water': f.obj_stream_seen,
      '2.lamp': f.m2_witnessLamp, '2.cry': f.m2_witnessKid, '2.arrow': f.m2_elder_r1 || f.m2_denial,
      '2.path': f.lampConfided,
      '2.denial': f.m2_denial,
      '2.letter': f['deliv:x_m2_elder_old_letter'], '2.truth': f.m2_caseSolved,
      '2.found': f['got:broken_arrow'], '2.given': f['deliv:d_arrow'],
      '2.key': f.m2_elder_done, '2.stone': f.m2_stone_lit,
      '3.key': f.done_m3_skeleton, '3.scribe': f.done_m3_scribe,
      '3.first': f.m3_pillars_read || f.m3_pillar_reads?.includes(1),
      '3.second': f.m3_pillars_read || f.m3_pillar_reads?.includes(2),
      '3.door': f.m3_door1_open, '3.third': f.m3_pillars_read || f.m3_pillar_reads?.includes(3),
      '3.slab': f.m3_tablet_done, '3.relic': f.comb_given || f['deliv:d_ring'],
      '3.rune': f.done_m3_prisoner, '3.open': f.m3_gate_open,
      '4.guard': f.m4_gate_open, '4.fire': f.pilgrim_warm,
      '4.shard': f.m4_pilgrim_done || f.m4_insc_lit, '4.open': f.m4_ice_bridge_frozen,
      '5.east': f.m5_east_lit, '5.west': f.m5_west_lit,
      '5.join': f.m5_east_lit && f.m5_west_lit, '5.seal': f.done_m5_core,
      '5.last': f.greeted_m5_phantom_2,
    };
    for (const [key, value] of Object.entries(seen)) if (value) record(key);
  }

  function pillar(n, speaker) {
    const reads = SD.state.data.flags.m3_pillar_reads || [];
    n = [1,2,3].findIndex(i => !reads.includes(i));
    if (speaker === 'm3_scribe') return [
      '还缺西北角外墙上那一笔，那里刻着誓词的开头。',
      '一道细线贴着外墙往南爬，走到头，能听见井水一滴一滴落下去的声音。',
      '最后一笔拐向东边，穿过那道刻着两行字的门，在内环深处闪了一闪。',
    ][n] || '';
    if (speaker === 'm3_tablet') return [
      '论年头，最早的凿痕该落在西北角的外墙上。',
      '一根细线贴着外墙往南去，走到底，能听见井水落下去的滴答声。',
      '末了一笔拐向东边，越过那道刻着两行字的门，在内环深处倏地一闪。',
    ][n] || '';
    return ['最早的凿痕，似乎留在西北角的外墙上。','一道细痕沿着外墙向南延伸，尽头传来井水滴落的声音。','最后一笔折向东边，越过刻着两行字的门，在内环深处闪了一下。'][n] || '';
  }

  function clue(key, text) {
    record(key);
    return text;
  }
  // 定向问路只给当前人物知道的事。把承诺、回答留给原来的语义判定。
  function line(id, ask = '') {
    const f = SD.state.data.flags, done = f['done_' + id];
    const river = /过河|过溪|渡河|过水|浅滩|怎么过.*溪/.test(ask);
    switch (id) {
      case 'm1_traveler':
        return ask ? '「柜台后头那位老先生，有些话肯落成墨字，却不肯亲口吐出来。」' : '';
      case 'm1_clerk':
        if (!f.done_m1_clerk) return '「那本簿子摊在柜台上，末尾还空着一行。谁要进这道门，名字都得先落到那一行里。」';
        if (!f.obj_reg_read) return clue('1.book', '老先生把簿子按住一角，指腹压着纸边没松开。「你前头那一位……唉，这一页还是你自己翻吧。我替你念，不如你自己看。」');
        return '「北门那位拄木杆的老家伙。簿上这些来来去去的人，他记性比我强。」';
      case 'm1_warden':
        if (done) return clue('1.lamp', '「门后头就起雾，雾里有一盏铜灯。路走不清了，喊掌灯的一声，别闷头乱闯。」');
        return f.m1_warden_r1 ? '「柜台上那最后一行字，这些年我连碰都不敢碰，更不敢再去读。」' : '「先回柜台，找那支能把人急死的笔。木牌上的号数，得我亲手看过、亲口认过，才做数。」';
      case 'm2_lampkeeper':
        if (!ask && f.lampGuarded && !done) return '老人把提灯往后藏了藏。「上回那声吆喝还在耳朵里。可有一句道歉的话？」';
        if (/等谁|等.*人|为什么.*(这|守|待)/.test(ask)) return '「有人往雾里走，归来时连自己叫什么都忘了。我守着这盏灯，总得叫他还认得怎么走回家。」';
        if (river) return '「背柴篓那孩子，天天从水里蹚过去，鞋底却干爽的。你说怪不怪？」';
        if (f.m2_elder_done) return '「过了溪，顺着鹿蹄踩出来的路朝东走。到了洞口，灯要护住，里头黑得很。」';
        return clue('2.hunter', '他偏过头，耳朵朝风里送了送。「你闻到柴烟没有？火堆东边，那个拿毯子把自己裹严实的老猎户，从前带过不少人进山。如今他守在火边，只等一个人。」');
      case 'm2_kid':
        return clue('2.moss', '孩子低下头，指了指鞋帮上的绿泥。「石头上一块块发亮的绿苔，滑得很，连鹿踩上去都要打跌。我在那儿摔过一回，疼得现在还记得。」');
      case 'm2_elder':
        if (river && f.bridge_fixed) return '「下游那座桥，铺板的木头才换过。雾这么重，还能闻见新木头的清味。」';
        if (river) return '「我这两条腿不中用了，来回都走下游的木板桥。那桥多少年没人修了。倒是那孩子，总爱踩浅滩蹚过来。」';
        if (done) return clue('2.cave', '「过了溪，顺鹿走出来的那道径往东，尽头有处山洞。洞里有个还伏在墙上写字的人……见着了，别吓他。」');
        return SD.investigation.gate(id, 1);
      case 'm2_stone':
        return '石上的藤纹一亮一暗，路旁那些尖刺也跟着一闪一收，两处像被同一口气牵着。';
      case 'm3_skeleton':
        return done ? '「侧牢……听见没有，炭条在墙上刮。那个人还记着柱子上的字。」' : '「铁栏要钥匙，我这儿要凭据。从地上下来的人，总得有谁替他开口作保。」';
      case 'm3_scribe':
        if (!SD.state.has('jailer_key')) return '「铁栏外头，那副狱卒的骨头还坐在那儿吧？他攥着钥匙，到如今都不肯松手。」';
        if (!f.m3_pillar_reads?.length && !f.m3_pillars_read) return clue('3.start', '「去西北角找，最早的那一笔还留在那儿。到了柱子跟前，别光盯着最高处那层，字是一层压着一层的。」');
        return f.m3_pillars_read ? '「东边那块拧歪了的碑，等了这么久，就等有人把旧话再念一遍给它听。」' : pillar(f.m3_pillar_reads.length, id);
      case 'm3_ambig':
        return done ? '门缝里漏出两道嗓音。近处石面有刻刀一下一下刮着，东边远处，铁链拖过地面，碰出一声脆响。' : '那两道嗓音都还没走，一冷一热，等你把话说定。';
      case 'm3_tablet':
        if (!f.m3_pillars_read) return pillar(f.m3_pillar_reads?.length || 0, id);
        if (!done) return '石碑的动静和石柱上的刻痕，正一下一下对上了拍子。';
        return f.done_m3_prisoner ? '青石板上那些细纹，看着竟跟闸口守卫那身盔甲一个纹路。' : clue('3.cell', '石碑底下的墙里传来一声轻响。东边牢房中，有人拖着锁链，慢慢站了起来。');
      case 'm3_prisoner':
        if (done) return '「铁环套在头上。闸口那身铁甲，认这枚环子，也认骨片上那道纹。」';
        if (f.comb_given || f['deliv:d_ring']) return '「她的东西，我一眼就认得。你呢？能给我一句守得住、不半路改口的话么？」';
        return clue('3.ring', '「我记着有一回，南边滚下一块石头，我的戒指就在那附近丢的。那地方黑得厉害，没有光，眼睛派不上用场。要是还能再摸一回她使过的东西……」');
      case 'm3_guard':
        if (!done && f.done_m3_prisoner) return '「头上的铁环是旧制，手上那块骨头，也该带纹路才对。」';
        if (!done) return '「铁环要戴在头上，骨纹要见在骨片上。东牢里那个囚徒，明白这里的规矩。」';
        return f.m3_tablet_done ? '「路在脚下，往下走。到了冰道口，那个披水晶甲的会认出你身上的青石板。」' : '「东环的石碑还在低鸣。冰道上的守门人，认得它腹里那块青石板。」';
      case 'm4_gatekeeper':
        return clue('4.altar', '「冰湖中央那座铭文台，原本和你手里那块青石是一体。守桥的符文盘，已经很久没见过那里的冰晶了。」');
      case 'm4_iceranger':
        return '「西边的冰柱底下还坐着一个人。天冷成这样，他身旁连星火都没有。」';
      case 'm4_insc':
      case 'm4_pilgrim':
        if (!done) return id === 'm4_pilgrim' ? '「冷……能有一星火就好了……」' : '凹槽的边沿透出底下青石的颜色。';
        return clue('4.bridge', id === 'm4_pilgrim'
          ? '冰晶朝北轻轻一颤。断桥边那只圆盘上，好像也有一道一模一样的细纹。'
          : '冰晶向北微微一抖。断桥旁的圆盘表面，像是也浮着同样一道细纹。');
      case 'm4_mech':
        return done ? clue('4.wings', '冰道上的霜花，日月两枝各自蔓开。风里送过来一句很轻的话：「把冰晶带到两翼，让它们都看上一眼。」') : '桥头的小槽已经叫霜填满了。远处那座铭文台映在霜面上，透出一片蓝光。';
      case 'm5_scribe':
        return clue('5.wings', '他蘸了一点水，在纸上画出大厅的两翼，又在两端各画了一片和你手里那片一模一样的冰晶。');
      case 'm5_east':
      case 'm5_west':
        if (!done) return '光落在你掌心，慢慢结出一朵和桥头同样的霜花。';
        if (f.m5_east_lit && f.m5_west_lit) return '两道光在大厅中央合拢，地底传来一声沉沉的心跳。';
        return id === 'm5_east' ? '「秤的另一半在西殿。那边的守殿灵，还在等你。」' : '「东面那块石碑还在等。记得把霜花也带过去。」';
      case 'm5_core':
        if (done) return '长阶尽头，一道白影朝你伸出手。它等的就是你手里的徽记。';
        if (f.m5_east_lit && f.m5_west_lit) return '「日月都开了口。轮到你说想要什么了。」';
        return '「两翼的话都到齐了，我才听得见你说什么。」';
      case 'm5_phantom':
        return SD.state.has('sanctuary_seal') ? '「你怀里的徽记还烫吗？最后，我想亲眼见一见它。」' : '「大厅中央那颗心，还没把印记交到你手里。」';
      default: return '';
    }
  }

  function ask(id, text, directedOnly = false) {
    const done = SD.state.data.flags['done_' + id];
    const question = /(?:下一步|接下来.*(?:呢|[?？]|该|要|怎么)|然后呢|往哪|去哪|该去|找谁|问谁|找什么|在哪|何处|如何(?:走|过|去|进|找|到|离开|穿过)|怎么(?:才能|才|能)?(?:走|去|过|穿过|到|找|进|离开|渡|办|做)|(?:过河|渡河|过溪).*(?:吗|呢|[？?])|(?:能|请|可以).{0,6}带路|问路|指条路|有什么线索|在等(?:谁|什么|人吗)|等谁|为什么.*(?:这里|这儿|守灯|待在)|谁有钥匙)/;
    if ((directedOnly || !done) && (!question.test(text) || /我(?:愿|保证|承诺|来自|叫|是来自|来这里是|决定)|为了|因为|绝不|不求/.test(text))) return '';
    return line(id, text) || '对方朝你来的方向望了一眼，没再往下说。';
  }

  // 只有当场说出的台词才写入手记。复访按当前进度回应，允许先拾物再遇人。
  function meet(id, round, done) {
    sync();
    if (done) return line(id);
    if (id === 'm2_elder' && !SD.investigation.complete()) return SD.investigation.gate(id, 1);
    if (id === 'm3_prisoner' && round === 2 && !SD.state.data.flags['deliv:d_ring'] && !SD.state.data.flags.comb_given) return line(id);
    if (['m2_kid','m2_lampkeeper','m5_scribe'].includes(id)) return line(id);
    return '';
  }

  function open(ui) {
    const d = SD.state.data;
    if (!d) return;
    sync();
    const pages = SD.MAPS.filter(m => m.index === d.currentMap || d.visitedMaps.includes(m.index));
    ui.openModal({
      id: 'journal', title: '旅人手记', cls: 'journal-book',
      body: '<nav class="journal-tabs" aria-label="翻阅手记"></nav><article class="journal-page"></article>',
      foot: '<button class="btn btn-gold" data-close="1">合上手记</button>',
      onMount(box) {
        ui.bindCloseBtns(box);
        const nav = box.querySelector('.journal-tabs'), page = box.querySelector('.journal-page');
        function read(map) {
          for (const tab of nav.children) tab.setAttribute('aria-pressed', String(tab.dataset.map == map.index));
          const keys = (d.journal || []).filter(k => notes[k] && k.startsWith(map.index + '.'));
          page.innerHTML = '<h3>' + map.name + '</h3>' + (keys.length
            ? keys.map(k => '<p>' + SD.esc(notes[k]) + '</p>').join('')
            : '<p>刚到这里，墨还没研开。等听到些值得记下的话，再落笔吧。</p>');
          page.scrollTop = 0;
        }
        for (const map of pages) {
          const tab = document.createElement('button');
          tab.dataset.map = map.index;
          tab.textContent = map.name;
          tab.onclick = () => read(map);
          nav.appendChild(tab);
        }
        const filmsTab = document.createElement('button');
        filmsTab.dataset.map = 'films';
        filmsTab.textContent = '剧情回顾';
        filmsTab.onclick = () => {
          for (const tab of nav.children) tab.setAttribute('aria-pressed', String(tab === filmsTab));
          const title = document.createElement('h3');
          title.textContent = '剧情回顾';
          const list = document.createElement('div');
          list.className = 'journal-film-list';
          SD.comics.forEach((film, i) => {
            const item = document.createElement('button');
            const open = SD.prologue.canReplay(i);
            item.type = 'button';
            item.className = 'btn journal-film-item';
            item.dataset.filmIdx = i;
            item.disabled = !open;
            item.textContent = open ? film.chapter + ' · ' + film.title :
              (i <= 5 ? '第' + i + '层入场故事 · 抵达后开启' : '未经历的结局');
            item.onclick = () => {
              ui.closeModal('journal');
              SD.prologue.play(i);
            };
            list.appendChild(item);
          });
          page.replaceChildren(title, list);
          page.scrollTop = 0;
        };
        nav.appendChild(filmsTab);
        read(SD.MAPS[d.currentMap - 1]);
      },
    });
  }
  SD.journal = { sync, meet, ask, pillar, open };
})();
