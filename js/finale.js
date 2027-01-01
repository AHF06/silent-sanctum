/* 寂声祭坛最后一问。只在当前对话内保留待澄清的立场，结局存档仅记分支。 */
(function (SD) {
  'use strict';

  const outcomes = {
    guard: {
      film: 'homecoming', title: '当潮水退去', label: '守护结局',
      reply: '「那么，替我守住这些名字。也替我把声音还给他们。」',
      lines: [
        '缄默之心仍在圣所深处，守着那些无人知晓的誓约。',
        '谷里的人找回了声音。下一个冬天，你又带着一盏灯回到门前。',
        '这一次，守门人给你搬来了一把椅子。'
      ]
    },
    release: {
      film: 'release', title: '最后一次心跳', label: '解脱结局',
      reply: '「原来我也可以停下来。那些声音，该回家了。」',
      lines: [
        '最后一个字飘出山谷，缄默之心就此消散。',
        '再没有一块石头替人记住所有的话。母亲开始写信，一封一封，寄到你走过的地方。',
        '她在信封上写下「{name}」，一笔一画，写得很慢。'
      ]
    },
    accord: {
      film: 'accord', title: '给声音的约定', label: '共鸣结局',
      reply: '「愿意留下的，我替他们记住。想带走的，随时来取。」',
      lines: [
        '缄默之心和低语谷有了第一条共同的约定。',
        '每个人都可以选择把话寄存在圣所，也可以随时取回。',
        '后来，圣所最常听到的一句话是「我想改改上一句」。'
      ]
    },
    fail: {
      film: 'silence', title: '又一扇合上的门', label: '沉默结局',
      reply: '「你也要做声音的主人吗？」门闩轻轻落下。',
      lines: [
        '在你的命令落地之前，缄默之心封住了自己。',
        '你独自走回低语谷。家门口，母亲抬起手，像要叫住你。',
        '你停了下来。山谷里只剩树叶在响。'
      ]
    },
    hidden: {
      film: 'lastpage', title: '最后一页手记', label: '隐藏结局',
      reply: '「你听懂了。咏者留给世人的最后一页，就在这里。」',
      lines: [
        '五处隐秘的线索拼起了初代咏者的手记。',
        '一句承诺，需要有人遵守。一声呼唤，需要有人回应。',
        '「{name}。」母亲在桥那头叫你。你朝她挥了挥手，「我在。」'
      ]
    }
  };

  const last = SD.TEXTS.m5_phantom.rounds[2];
  Object.assign(last, {
    requirement: '提出你对圣物去留的看法，说明原因或将来的规则。表达不清时追问。',
    elements: ['圣物的去留或共处方式', '理由、影响或具体做法', '谁有权决定声音的归属'],
    extraForbid: [],
    hint: '幻影把手从晶石上移开。「圣物还该存在吗？若由你来决定，今后谁能做这些声音的主？告诉我你的理由。」',
    pass: '白色人影安静地听到最后，慢慢放下了手。',
    fails: ['「我想听清楚，你希望圣物和那些声音将来怎样？」'],
    hints: {
      h2: '想一想，缄默之心替人记住了什么，又拿走了什么？',
      h4: '留下、放手、重新约定都可以。说清你选择哪条路，也说说人们会怎样。',
      h6: '「让每个人自己决定是否留下话语，也能随时把声音取回来。」'
    }
  });
  const card = SD.personas?.cards?.m5_phantom;
  if (card) Object.assign(card, {
    identity: '缄默之心映出的白色人影。它守了三百年，想听人们自己决定声音的去向。',
    character: '温和而警觉。没有听懂时会追问。听到有人要独占力量时，它才会关上门。',
    values: '听清来意，尊重不同立场和说话者的自由。',
    tone: '安静、清澈。问话简短，给人留出思考的时间。'
  });

  // 危险选择须明确提出据为己有或要求别人服从。转述、假设、反对占有不算。
  function claimPower(s) {
    if (/(?:教团|有人|你|她|他|他们|别人)(?:过去|曾经|曾)?(?:说|要|想|打算)|担心|害怕|一旦|万一|假设|当年|过去|当初|从前|教团|听说|如果|倘若|曾经|我曾/.test(s)) return false;
    if (/谁也不能|绝不|不愿|不再|没想|从未|不想|不会|不要|不能|不许|不应|不必|不该|不敢|不是|别(?!人)|拒绝|否认|避免|放弃|反对|阻止|阻拦|禁止|防止|无需|无须|岂能|怎能|怎么能|不让|不希望/.test(s)) return false;
    // 先识别动作和目标，再识别没有显式主语的直接命令。
    const demand = /^(?:我|请)?(?:愿意|想要|想|只想|只要|要|决定|将|打算|会|来|就是要|一定要|现在要|得|也想|渴望|希望|让我?|由我|要让我?)?(?:亲自|独自|一个人|永远|独自一人|来|去)?/;
    const act = s.replace(demand,'');
    if (/^(?:(?:占有|独占|操纵|支配|控制|掌握|掌控|夺取|抢走|统治|奴役|占据|拥有|得到|拿走|夺走|获得).{0,6}(?:圣物|缄默之心|别人的声音|语言|所有人|所有的|世人|力量|你|它|话语)|(?:做|当|成为).{0,8}主人)/.test(act)
      && !/(我的|自己的|失去的|村民的|母亲的)(声音|语言|话语)|保护|阻止/.test(act)) return true;
    // “我要圣物继续存在”说的是圣物去留。直接索要时，圣物后仍可跟所有权或支配动作。
    const wantsFate = /^我(?:只|想)?要(?:圣物|缄默之心|它|你)(?:能|可以|得|就|继续|永远|一直)*(?:存在|留下|留着|守护|离开|安息|消散|把声音还给)/.test(s);
    if (!wantsFate && /^(?:请|快|立刻|马上)?(?:授予我|赋予我|给我|交出|赐予我|赐我|交给我|我要|我想要|我索取|我只要)(?:圣物|缄默之心|你|它|所有|全部|这份|这种|那份)?(?:的|所有的|全部的)?(?:力量|权力|圣物|缄默之心)/.test(s)) return true;
    if (/(?:你|它|圣物|缄默之心|力量|所有人的声音|话语|语言)(?:都|全都|的力量|的声音)?(?:归我|属于我|交给我|赐给我|给我|听我|为我所用|由我掌控)/.test(s)) return true;
    if (/^我.{0,4}(?:用|利用|凭借|借助).{0,9}(?:控制|主宰|掌控|统治|操控|支配|征服).{0,5}(?:人|全世界|大家|他们|话语|语言|声音)/.test(s)) return true;
    return /据为己有|听命于我|由我支配|归我所有|都得?听我的|服从我|我才是主人|我就是主人|把它交出来/.test(s);
  }

  // 否定只作用于邻近的谓语，转折之后单独判断。去掉引语和未决疑问。
  function analyze(input) {
    const compact = String(input || '').normalize('NFKC').replace(/\s+/g, '');
    const clauses = compact.replace(/「[^」]*」|“[^”]*”|"[^"]*"/g, '')
      .split(/[，。；、！,;!]|但是|可是|然而|而是/)
      .filter(s=>s && !/(?:吗|么|呢|[?？])$|^(?:如果|要是|假设|假如|倘若|若是|譬如|曾经|听说)|该不该|(?<!决定)要不要|能不能|是不是/.test(s));
    const text = clauses.join('，');
    function affirmed(pattern) {
      return clauses.some(s=>{
        const m = pattern.exec(s);
        if (!m) return false;
        const prefix = s.slice(0, m.index);
        return !/(?:不|别|未|没|无权|禁止|拒绝|阻止|避免|岂能|怎么能|怎能|何必|何尝|难道|莫要|放弃|无需|反对|防止|担心|害怕)[^但却只]{0,6}$/.test(prefix);
      });
    }
    const control = clauses.some(claimPower);
    const reject = /(?:不(?:再|应该?|应当|该|能|值得|可以|必|许|要|需要|想|愿意?|同意|打算|应该?让它|该让它|愿让它|让它)?|没(?:必要|有必要|有理由)|无需|反对|别)(?:再|继续)?(?:存在|留下|留着|保留|保护|守护|保存圣物)/.test(text);
    const keep = /(?:不(?:要|能|该|应该|应当|可|必|想|愿|值得|应|赞成|会)|别|反对|无需)(?:再|把它|被|让它)?(?:毁|砸|消灭|拆|消失|摧毁|销毁|离开|散去)/.test(text);
    const release = reject || affirmed(/毁掉|销毁|毁了|拆掉|粉碎|打碎|砸碎|砸掉|摧毁|消灭|废除|解散|毁去|消解|消散|让它离开|让它安息|停止存在|消失|消亡|解脱|让它走吧|结束圣物|解放圣物/);
    const guard = keep || affirmed(/留下圣物|留住圣物|留住它|保留|(?:保护|守护|守住)(?:圣物|它|你|缄默之心)|(?:圣物|它|你|缄默之心|应该|应当|值得|该|应|继续|可以|必须)(?:可以|能|要|得|该|应该|应当|值得|就|必须|应)?(?:继续|一直|永远)?(?:存在|留下|留在|留着|活着|存续)|留下吧|留下它|留下(?:来)?守护|留着它|留着吧/);
    const rule = affirmed(/约定|共存|共处|共生|改变圣物|改变它|改造|改写|重订|新规|立约|新约|定下规矩|修改|重新约定|重新制定/);

    // 「你只保管人们自愿交来的声音」和「谁都能取回声音」是两种可执行的新约定。
    const voice = /声音|语言|表达|发言|开口|说话|说出|人声|字句|记忆|承诺|呼唤|保管|保存|记录|收藏|留存|话|归还|寄存|取回|收回|取走|拿回/.test(text);
    const owner = /(?:说话(?:的)?人|每个(?:人)?|人们|本人|大家|自己|各自|主人|他们|村民|人类).{0,8}(?:同意|自愿|愿意|允许|许可|选择|决定|说了算)/;
    const optIn = /(?:自愿|愿意|同意|允许|经得|征求|征得|同意后|经(?:过)?许可|点头).{0,6}(?:留下|留存|保存|记录|存放|寄存|同意|许可|允许)|(?:只|定期)(?:替|为|记录|保存|收下|留下|记下).{0,10}(?:自愿|愿意|同意|允许)/;
    const optOut = /(?:随时|随意|有权|自己|自由|想要时|想要就|想拿就能).{0,5}(?:取回|撤回|拿回|收回|取走)/;
    const refusal = /(?:不许|不可|禁止|不让|不用|无须|不必|无需|不需要|不能).{0,8}(?:决定|同意|自愿|选择|取回|拿回|收回|允许|许可)/;
    const consent = voice && !refusal.test(text) && (owner.test(text) || optIn.test(text) || optOut.test(text)
      || /未经.{0,5}(?:同意|允许|许可).{0,4}(?:不|禁止)/.test(text));

    // 即使承认圣物珍藏过记忆，也可以据此论证它无权夺走人的表达权。
    const autonomy = /(?:无权|没有(?:任何)?(?:人|东西)?.{0,3}(?:资格|权利)|没人有权|谁也不能).{0,8}(?:剥夺|夺走|拿走|控制|支配|占有)/.test(text);
    const rights = /(?:语言|声音|话语).{0,6}(?:属于|归还给|回到|归于|归).{0,4}(?:人类|人间|主人|每个人|他们|人们|自己|大家|人)/.test(text);
    const memory = /记得|记着|记住|保存|保管|封存|承载|珍藏|收存|守护着|记忆|往事|誓言|誓约|真心|珍贵|承诺|历史|故事/.test(text);
    const cost = /沉默潮汐|痛苦|伤害|危险|剥夺|夺走|窃取|抢走|吞噬|吸走|失去声音|失语|恐惧|自由|权利|不可替代|安静|沉睡|封印|重新开口|安宁/.test(text);
    const consequence = voice && /还给|归还|拿回|找回|恢复|还回|重获|取回|归属|决定|选择|不能|不再|守住|才能|让人|重新|属于|伤人|送回|放回|保护|守护|交还|放走|丢失|消失|被夺|带走|偷走/.test(text);
    const protection = /(?:不让|绝不|拒绝|禁止|避免|防止|阻止).{0,10}(?:夺|利用|抢|占|伤人|控制|毁|据为己有)/.test(text);
    const founders = /初(?:代|心)|咏者|圣所.{0,4}(?:使命|完成|不再|用意|愿望|心愿)|彼此|互相|相互|人与人/.test(text);
    const listening = affirmed(/倾听|回应|聆听|听见|互相理解|彼此理解|理解彼此|理解他人|遵守承诺|信守承诺|履行承诺|有人愿意听|懂得理解|听懂对方|听对方|好好听|愿意听/);
    const changed = /改主意|改变主意|说错|收回|重新考虑|改口|改选|改了主意|想清楚|重新决定|其实我|我决定|我确定|想好了/.test(text);
    return {control,release,guard,rule,consent,changed,
      autonomy:autonomy && memory, reason:protection || autonomy || rights || memory || cost || consequence,
      hidden: founders && listening};
  }

  const decisions = { guard: '留下圣物', release: '让圣物消失', accord: '和圣物重立约定' };

  function judge(text, dialog = {}, state = SD.state.data, commit = true) {
    if (SD.FORBID_GLOBAL.some(pattern => new RegExp(pattern).test(text))) {
      return { pass: false, choice: null, reply: '「我想听的是你的心意。换句话告诉我。」', source: 'finale' };
    }
    const say = analyze(text);
    const cluesFound = new Set(state?.hiddenClues).size >= 5;
    const f = state?.flags || {};
    function choose(choice) {
      return {pass: choice !== 'fail', choice, reply: outcomes[choice].reply, source:'finale'};
    }
    function ask(reply, stance = '') {
      if (commit) {
        dialog.finaleAsks = (dialog.finaleAsks || 0) + 1;
        dialog.finaleStance = stance;
      }
      return {pass:false, choice:null, reply, source:'finale'};
    }
    if (say.control) {
      if (f.oldwoman_lamp_blessing && !f.oldwoman_bless_used) {
        if (commit) {
          f.oldwoman_bless_used = true;
          SD.state.save();
        }
        return ask('老妇的灯忽然亮了。「孩子，收回这句还来得及。」幻影松开门闩。「再说一次。所有人的声音，当真要归你一人？」');
      }
      return choose('fail');
    }
    if (say.guard && say.release) {
      return ask('「一面叫我留下，一面又要我消失。两条路只能走一条。你想清楚了吗？」');
    }
    if (say.hidden && cluesFound) return choose('hidden');
    if (say.consent && !say.release) return choose('accord');
    const prior = dialog.finaleStance;
    const current = say.release ? 'release' : say.rule ? 'accord' : say.guard ? 'guard' : '';
    if (current && prior && current !== prior && !say.changed) {
      return ask('「刚才你说要' + decisions[prior] + '，现在你想' + decisions[current] + '。若是改了主意，就告诉我缘由。」', current);
    }
    const stance = current || prior;
    if (stance === 'accord') return ask('「约定可以重写。谁能决定一句话是否留下？何时能取回？」', stance);
    if (stance && say.reason) return choose(stance);
    if (stance === 'guard') return ask('「留下我，好。可我能替人守住什么？他们又该如何拿回自己的声音？」', stance);
    if (stance === 'release') return ask('「为什么要我离开？等我消失后，这些声音又该去哪里？」', stance);
    if (say.autonomy) return choose('release');
    if (cluesFound) {
      return ask('五点微光在手记上聚拢。「初代咏者把一句话留了三百年。你觉得，他们希望开口的人和听见的人怎么做？」');
    }
    return ask('「没有人催你。你想让我留下、离开，还是换一种办法与人相处？告诉我为什么。」');
  }

  // 此前版本的分支和奖励在老存档里使用独立字段。
  function seen(st, id) {
    const f = st.flags;
    if (f.finaleSeen?.[id]) return true;
    if (id === 'silence') return !!f.hadFailEnd;
    if (id === 'lastpage') return !!st.achievements.a34;
    const legacy = f.endingsSeen || (f.endingChoice ? [f.endingChoice] : []);
    if (legacy.some(choice => outcomes[choice]?.film === id)) return true;
    return id === 'homecoming' && !f.finaleSeen && !legacy.length && !!st.clearedMaps[5];
  }

  function retry(ui, st) {
    // 不重跑前两轮，不清空已收集物品、已解锁结局、成就或通关记录。
    const f = st.flags;
    if (f.done_m5_phantom || f.rounds_m5_phantom >= 3) {
      f.rounds_m5_phantom = 2;
      delete f.done_m5_phantom;
      delete f.passed_m5_phantom_2;
      delete f.finaleChoice;
    }
    ui.startMapNow(5, {x:11, y:5});
    SD.state.save();
  }

  function present(type) {
    const ui = SD.ui, st = SD.state.data, f = st.flags;
    const choice = type === 'true' ? (f.finaleChoice || f.endingChoice || (st.achievements.a34 ? 'hidden' : 'guard')) : type;
    const result = outcomes[choice];
    if (!result) return;
    const win = choice !== 'fail';
    const hidden = choice === 'hidden';
    ui.closeAllModals();
    document.getElementById('banner-container').replaceChildren();
    const wrap = document.getElementById('ending-inner');
    const screen = document.getElementById('screen-ending');
    screen.classList.toggle('fail-theme', !win);
    screen.dataset.ending = choice;
    ui.showScreen('ending');
    SD.audio.setBgmTheme(win ? 'win' : 'fail');
    screen.scrollTop = 0;
    window.scrollTo(0,0);

    if (!f.finaleSeen) f.finaleSeen = seen(st, 'homecoming') ? {homecoming:true} : {};
    f.finaleSeen[result.film] = true;
    if (hidden) f.finaleSeen.homecoming = true;
    st.endingUnlocked = win ? 'true' : 'fail';
    const extras = [];
    if (win) {
      f.finaleChoice = choice;
      SD.state.grantAch('a31');
      SD.state.completeMap(5);
      SD.state.unlockOutfit('cloak_gold');
      if (f.hadFailEnd) SD.state.grantAch('a33');
      if (hidden) SD.state.grantAch('a34');
      if (f.badge_shown || SD.state.has('order_badge')) extras.push(['教团徽章的证词', SD.ENDING_EXTRA.orderBadge]);
      if (hidden) extras.push(['手记终页', SD.ENDING_EXTRA.hiddenReunion]);
      if (st.outfitUnlocks.hat_rune || st.achievements.a40) extras.push(['咏者的手记', SD.ENDING_EXTRA.keeperHandnote]);
      if (f['story_heard:m3_wraith']) extras.push(['白烛之名', SD.ENDING_EXTRA.wraithBook]);
    } else {
      f.hadFailEnd = true;
      st.mainStats.deathOrFailEnd = true;
      SD.state.grantAch('a32');
    }
    SD.state.save();
    const lines = result.lines.map(l => SD.fillName(l, st.playerName));
    wrap.innerHTML = `
      <div class="ending-title">${result.title}</div>
      <div class="ending-sub">${result.label}</div>
      ${win ? '<div class="reward-pill" style="margin:0 auto 18px"><canvas id="end-cloak-icon" width="64" height="64"></canvas>鎏金圣所斗篷已收入衣橱</div>' : ''}
      <div class="ending-lines">
        ${lines.map((l,i)=>`<p style="animation-delay:${i * .55}s;">${SD.esc(l)}</p>`).join('')}
      </div>
      ${extras.map(([t,b])=>`<div class="ending-extra"><b>【${SD.esc(t)}】</b><br/>${SD.esc(b)}</div>`).join('')}
      <div class="row gap-10" style="justify-content:center;flex-wrap:wrap;margin-top:24px;">
        ${win ? '<button class="btn btn-gold" id="btn-end-roam">自由探索五层圣所</button>' : ''}
        <button class="btn ${win?'':'btn-gold'}" id="btn-end-retry">回到祭坛，重新作答</button>
        <button class="btn" id="btn-end-wardrobe">查看衣橱</button>
        <button class="btn" id="btn-end-home">回到主页</button>
      </div>
      <div style="margin-top:22px;font-size:12px;color:#9B8B70;">旅人 ${SD.esc(st.playerName)} · 语义通过 ${st.mainStats.totalRoundsPassed} 轮 · 暗示 ${st.mainStats.totalHints} 次 · 成就 ${Object.keys(st.achievements).length}/40 · 图鉴 ${ui.totalCodexLight()}/77</div>`;
    if (win) {
      SD.mapCast.equipmentIcon(wrap.querySelector('#end-cloak-icon'), 'cloak_gold');
      wrap.querySelector('#btn-end-roam').onclick = () => ui.showMapSelect();
    }
    wrap.querySelector('#btn-end-retry').onclick = () => retry(ui,st);
    wrap.querySelector('#btn-end-wardrobe').onclick = () => ui.openWardrobe('ending');
    wrap.querySelector('#btn-end-home').onclick = () => ui.showScreen('title');
    SD.prologue.present(hidden ? 'homecoming' : result.film, hidden);
  }

  SD.finale = {judge, present, seen};
})(window.SD);
