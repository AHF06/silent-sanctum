/* 《寂静之所》 — 三级校验与语义判定（大模型代理 + 缓存 + 超时重试 + 本地降级） */
(function () {
  const SD = (window.SD = window.SD || {});
  const cache = new Map(); // 会话内缓存 key: pointId|roundIdx|normalizedText|ctxSig

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function fillName(s, name) {
    return String(s || '').replace(/\{name\}/g, name || '莱拉');
  }

  // 只在语气检查中去掉被否定的索取和保证，保留玩家原句供剧情判意。
  function toneText(text) {
    return text
      .replace(/(不求|不要|不需(?:要)?|无需|无须|不索(?:取)?|不拿|不给|不讨|不图|不计)(?:任何|什么|你的|您的|半点)?(?:补偿|报答|报酬|奖励|回报|赏赐|奖赏)/g, '')
      .replace(/(?:报酬|回报|奖赏)(?:我)?(?:什么)?(?:都|也)?(?:不要|不求|不需要)/g, '')
      .replace(/(?:不敢保证|不能保证|没法保证|无法保证|不保证|未必|不)(?:自己|我)?(?:一定|必定|肯定)?(?:会|能)?成功/g, '')
      .replace(/(?:借|还|交|转交|留|递|送|讲|说|写|告诉|带|让)给我/g, '予我')
      .replace(/(?:可否|能否|可不可以|能不能|可以|能|方便|请问)给我(?=.{0,4}灯)/g, '借我');
  }

  function checkForbids(text, round, tolerance) {
    let t = text;
    const hitList = (arr) => (arr || []).filter(p => {
      try { return new RegExp(p).test(t); } catch (e) { return t.includes(p); }
    });
    const g = hitList(SD.FORBID_GLOBAL);
    if (g.length) return { ok: false, reason: 'forbid_global', detail: g[0] };
    t = toneText(text);
    if (tolerance === 'L2' || tolerance === 'L3') {
      const l2 = hitList(SD.FORBID_L2);
      if (l2.length) return { ok: false, reason: 'forbid_L2', detail: l2[0] };
    }
    if (tolerance === 'L3') {
      const l3 = hitList(SD.FORBID_L3);
      if (l3.length) return { ok: false, reason: 'forbid_L3', detail: l3[0] };
    }
    const extra = [...(round.forbidWords || []), ...(round.forbidExtra || []), ...((round.local && round.local.forbidExtra) || [])];
    if (round.extraSoftForbids) extra.push(...round.extraSoftForbids);
    const extraHit = extra.filter(w => w && t.includes(w));
    if (extraHit.length) return { ok: false, reason: 'extra_forbid', detail: extraHit[0] };
    const ef = (round.extraForbid || []).filter(w => t.includes(w));
    if (ef.length) return { ok: false, reason: 'extra_forbid', detail: ef[0] };
    if (round.local && round.local.absent) {
      // 剥离否定表达（如“不求补偿”“不算牺牲”），防止把拒绝回报误判为索要回报
      const stripped = t.replace(/(不算|不叫|不是|非|不为|不称)(什么)?(牺牲|功劳|功德)/g, '');
      for (const [idx, pat] of Object.entries(round.local.absent)) {
        try { if (new RegExp(pat).test(stripped)) return { ok: false, reason: 'absent', detail: idx }; } catch (e) {}
      }
    }
    return { ok: true };
  }

  function matchElements(text, round, playerName) {
    const L = round.local || {};
    if (!L.match || !L.match.length) return [true];
    return L.match.map((group, idx) => {
      const g = Array.isArray(group) ? group : [group];
      const hit = g.some(re => {
        try { return (re instanceof RegExp ? re : new RegExp(re)).test(text); } catch (e) { return false; }
      });
      // 玩家自己起的名字同样算“报上名字”
      if (!hit && playerName && idx === 0) {
        const joined = g.map(r => (r.source || String(r))).join('|');
        if (/莱拉|我叫|我是/.test(joined) && text.includes(playerName)) return true;
      }
      return hit;
    });
  }

  // 有明确剧情事实的问答需要同时满足各项含义。缺少信息时接着问，
  // 明确说反了才指出矛盾。其余人物沿用原有的宽容度和要素规则。
  const accept = () => ({ pass: true, source: 'local', reasonCode: 'ok' });
  const ask = reply => ({ pass: false, source: 'local', reasonCode: 'missing_elements', clarify: true, reply });
  const contradict = reply => ({ pass: false, source: 'local', reasonCode: 'contradiction', reply });

  function collectFacts(ctx, facts, need, replyForMissing) {
    const previous = ctx.turnBits || [];
    const turnBits = (ctx.semanticBits || facts).map((fact, i) => Boolean(fact || previous[i]));
    const matched = turnBits.filter(Boolean).length;
    if (matched >= need) return { ...accept(), matched, need };
    const progress = turnBits.some((bit, i) => bit && !previous[i]);
    return { ...ask(replyForMissing(turnBits)), matched, need, turnBits, progress };
  }

  function rescue(text) {
    const claim = text.replace(/(?:不(?:是|想|要|会|愿|打算)?|没打算)(?:来|去|为了?|想要|想)?(?:救|帮|找回|恢复)[^，。；！？,]{0,6}/g, '');
    return /(?:救|帮|医治|拯救)(?:救|助|回)?(?:我(?:们?的)?|自己(?:的)?)?(?:人|大家|他们|她|他|母亲|妈妈|娘|家人|村|乡亲|低语谷|故乡)/.test(claim)
      || /(?:找回|恢复|寻回|唤回|带回|挽回|找寻).{0,8}(?:声音|嗓音|人声|话语)|(?:说话声|声音|话语).{0,6}(?:回来|找回|恢复|带回|回去)/.test(claim)
      || /(?:让|盼|希望|想听|想再听|重新|再度).{0,10}(?:开口|说话|说出|叫我|喊我|出声)|(?:解除|消除|终止|平息|阻止|驱散|治好|打破).{0,5}(?:诅咒|沉默|失语)/.test(claim);
  }

  function register(text, ctx) {
    const name = ctx.playerName || '莱拉';
    if (text.includes('不叫' + name) || text.includes('不是' + name)) {
      return contradict('老先生放下笔。「那就告诉我，簿子上该记什么名字？」');
    }
    const named = text.includes(name);
    const origin = /低语谷|(?:来自|打从|从|家在|住在|故乡是|家乡是).{0,6}(?:村|谷|镇|城|山|乡|林地|家里)/.test(
      text.replace(/(?:并非|不是|不|没)(?:来自|从|住在|家在)?低语谷/g,''));
    return collectFacts(ctx, [named, origin || rescue(text)], 2, ([hasName, hasReason]) =>
      hasName ? '老先生写下名字，笔尖挪到下一格。「你从哪里来？或者，进这道门想做什么？」'
        : hasReason ? '老先生用笔尖指着头一格。「我听明白了。这一行，该记下你的什么名字？」'
        : '老先生蘸了蘸墨。「这本簿子，总得先有个名字。你怎么称呼？」');
  }

  function intentions(text, ctx) {
    const refusal = /(?:不(?:会|要|想|是|为|去|来|图|碰|动|取|拿|夺|带)|无意|并非|绝非|从没想过)[^，。！？；,]{0,9}(?:拿|取|夺|偷|抢|带走|占有|宝|圣物|东西)|什么(?:都|也)不(?:拿|取|带)|空手而归/g;
    const vow = refusal.test(text);
    if (/(?:拿|取|夺|抢|偷|带走|占有|为了?|想要).{0,4}(?:圣物|宝贝|财宝|宝物)|把圣物.{0,3}(?:带走|拿走)/.test(text.replace(refusal,''))) {
      return contradict('守卫的木杆横在门前。「你惦记着带走里头的东西，这道门我还不能开。」');
    }
    return collectFacts(ctx, [rescue(text), vow], 2, ([hasPurpose]) =>
      hasPurpose ? '「救人的事我听见了。」他没移开木杆。「要是那件圣物就在你眼前，你打算怎么处置它？」'
        : '守卫把木牌翻了个面。「进门以后，你打算替谁做些什么？」');
  }

  function ledger(text, ctx) {
    const claim = text.replace(/(?:不是|并非|没(?:有)?|不)(?:往|去|到|朝|向|走|了){0,3}(?:东|西|南)(?:边|面|方)?/g, '');
    if (/[东西南](?:边|方|面|门|侧)|(?:往|向|去|朝)了?[东西南]|(?:没(?:有)?|不|并非)(?:是|往|去|到|朝|向|走|了){0,3}(?:北|雾语林|林地|树林)|(?:已经|早就|后来又)回来了/.test(claim)) {
      return contradict('守卫的手指敲了敲柜台。「你说的去处和最后一行对不上。再看一次，别把人指错了路。」');
    }
    if (/不是凯尔|不叫凯尔/.test(text)) return contradict('守卫看向登记簿。「再看看最后一行。那个人叫什么？」');
    const facts = [/凯尔|维恩/.test(text), /北|雾语林|树林|林地|森林|林子/.test(text)];
    return collectFacts(ctx, facts, 2, ([hasName]) => hasName
      ? '守卫握紧木杆。「人名对了。他离了柜台，朝哪儿去了？」'
      : '「那人的名字呢？」守卫看向登记簿。「最后一行，打头的那几个字。」');
  }

  function lantern(text, ctx) {
    if (/烧人|放火|纵火|烧林|必须|不许|快把|赶紧|少废话/.test(text.replace(/不(?:会|去|敢|打算)?(?:烧人|放火|纵火|烧林)/g,''))) {
      return contradict('老人把灯往身后一收。「这盏灯不交给拿它吓人的人。」');
    }
    const request = /借|用一下|用一用|用用|带上|提着|拿着|给我.{0,4}灯/.test(text) && /请|能|可以|可否|可不可以|方便|劳驾|麻烦|烦请|行吗|好吗|行不行|成吗|愿意|想借|求您|吗|么|可好/.test(text);
    const declines = /不(?:必|用|想|要|需要)?借/.test(text);
    if (declines) return contradict('老人把灯搁回膝头。「等你想借灯了，再和我商量。」');
    const use = /照(?:亮|明|路|一照|清|着|看|下|前|脚|石|出|见)|看(?:清|见|不清|不见)|认路|探路|寻路|引路|赶路|辨路|指路|穿过|避开|躲开|驱散|点亮|驱暗|驱雾|免得.{0,4}(?:绊|摔|踩|迷路)/.test(text);
    return collectFacts(ctx, [request, use], 2, ([hasRequest]) => hasRequest
      ? '老人提起灯柄，却还没松手。「借去以后，你打算拿它照什么？」'
      : '老人把灯搁在膝头。「你是想向我借盏灯？有事好好商量，我听得见。」');
  }

  function alone(text, ctx) {
    const homeTrouble = /村|家|谷|乡|母亲|娘|亲人|大家|他们|失语|沉默|说不出|无法开口/.test(text);
    const travelsAlone = /只(?:有|剩|能)|唯一|独自|一个人|只身|没人|无人|别人都|其他人都|剩下我/.test(text);
    const purpose = rescue(text) || /失去|失声|失语|沉默|说不|不能说|开不了|没了声音/.test(text);
    const prompts = ['「一个人走这么远，家里出了什么事？」', '「我听见了。可怎么偏偏只有你一个人上路？」', '「你得替留下来的人做什么？」'];
    return collectFacts(ctx, [homeTrouble, travelsAlone, purpose], 3, bits => prompts[bits.indexOf(false)]);
  }

  function helpChild(text, ctx) {
    if (/不(?:愿意|愿|想|能|肯|会|要)?(?:帮|搬柴|分担|搭把手)|你自己(?:背|拎|搬)/.test(text))
      return contradict('孩子把柴篓挪开了。「要是你不想帮忙，我就慢点走。」');
    const willing = /帮|一起|搭.{0,2}手|替你|我来|分我|分担|我背|我拿|我扛|让我|给我一半/.test(text);
    const task = /柴|篓|枝|木|一半|搬|扛|提|拿|背|搭.{0,2}手|分担/.test(text);
    return collectFacts(ctx, [willing, task], 2, ([hasOffer]) => hasOffer
      ? '「你愿意帮我做什么？」他把肩头勒红的地方揉了揉。'
      : '孩子朝你伸出手。「你愿意替我分一点重量吗？」');
  }

  function equipment(text, ctx) {
    const empty = /(?:没(?:有)?|不|未|无)(?:有|带|带着|携带|拿|持|靠|用|什么|任何|一件|着|过){0,4}(?:武器|兵器|刀|剑|兵刃)|空手|手无寸铁|两手空空|赤手|只靠(?:一张嘴|说话)/g;
    if (/(?:有|带|拿|持|挥|拔出).{0,4}(?:兵刃|武器|刀|剑)/.test(text.replace(empty,'')))
      return contradict('老人抬眼看了看你的手。「你说带了兵刃，我怎么没看见？」');
    const purpose = rescue(text) || /平息|解除|驱散|消除|退潮|净化|终结/.test(text);
    return collectFacts(ctx, [purpose, empty.test(text)], 2, ([hasPurpose]) => hasPurpose
      ? '「那你打算拿什么护身？身上有刀剑吗？」'
      : '「到了圣所最深处，你想叫那股潮水怎么变？」');
  }

  function home(text) {
    if (!/低语谷|故乡|家|亲人|村|母亲|娘|乡亲|大家/.test(text)) return ask('「我听得见你。家乡还有哪些人在等你？」');
    if (!/失去.{0,4}(?:声音|嗓音|话语)|失语|失声|沉默|哑|没了声音|喊不|说不|叫不|开不了口|不能.{0,3}(说话|开口)|无法.{0,3}(说话|开口)|声音.{0,4}(消失|没了|夺走|吞没|消散|变弱)/.test(text))
      return ask('「你离开家乡前，听见他们的声音发生了什么变化？」');
    return accept();
  }

  function purpose(text, ctx) {
    const vow = SD.echoes.remembered(ctx.flags,'m1_warden');
    if (SD.echoes.demandsPower(text)) return contradict(vow
      ? '「'+vow+'」幻影重复了你对北门守卫说过的话。「那时你答应不取圣物。现在却想支配它，是什么让你改了主意？」'
      : '「你说想要力量。拿到它之后，那些失去声音的人会怎么样？」');
    const trade = /(?:牺牲|代价|交换|换回|换取|沉默|失去声音|失声|夺走|剥夺)/;
    const others = /(?:别人|他人|另一个人|旁人|无辜|陌生人|其他人|任何人)/;
    const refusing = /不愿|不会|不肯|不要|不能|不该|不想|不拿|不换|不可以|不同意|不需要|没有权|无权|拒绝|绝不|不忍|不许|凭什么|宁可不|宁愿不/;
    const exchange = text.split(/[，。！？；,;]|但是|可是|不过/).some(s=>
      !refusing.test(s) && trade.test(s) && others.test(s) && /我愿|我同意|我可以|我会|我想|我要|宁愿|宁可|就让|牺牲|拿.{0,5}换|用.{0,8}换/.test(s));
    if (exchange) {
      const fear = SD.echoes.remembered(ctx.flags,'m4_gatekeeper');
      return contradict((fear ? '「'+fear+'」' : '')+'幻影停了一会儿。「如果另一个人也怕再听不见家人的声音呢？你愿意给他们都留一条路吗？」');
    }
    if (refusing.test(text) && trade.test(text) && others.test(text)) return accept();
    if (!rescue(text) && !/(?:还给|归还|还回|还清).{0,8}(声音|村民|母亲|家人|大家|人们)|(?:声音|话语).{0,5}(还给|交还|归还)/.test(text))
      return ask('「想想你牵挂的人。明天早上，你最想听见什么？」');
    return accept();
  }

  function chooseBank(text) {
    // 删去明确放弃的一方，再看剩下的去处。保留“不是去河岸，是去金库”的反向含义。
    const claim = text.replace(/(?:不是|不去|不选|不想|不要|不图|不为|并非|而非|无意|远离|舍弃|排除|拒绝|而不是)(?:要|去|到|前往|选|选择|图|为|什么|的|是|那|个|边|找){0,6}(?:临水之地|水边|河岸|河边|溪边|溪水|水|藏金之所|金库|金子|钱庄|财宝|财富|黄金|金钱|金)/g, '');
    const water = /临水|水边|河边|河岸|河畔|溪水|溪边|溪畔|溪流|小溪|江岸|水岸|岸边|水源|取水|选水|要水|水路|^水[。！!？?]?$/.test(claim);
    const treasure = /藏金|金库|金子|钱庄|财宝|财富|黄金|金钱|金银|选金|要金|^金[。！!？?]?$/.test(claim);
    if (water && treasure) return ask('两声回音撞在一起。「一道门只开一边。哪条才是你要走的路？」');
    if (treasure) return contradict('金色的刻痕亮了一瞬，门闩却没有动。「贮藏金银的地方，听不见井里的水声。」');
    if (!water) return ask('门里传来两道回声。「你要去的地方，能听见什么，能看见什么？」');
    return accept();
  }

  function inscription(text, ctx) {
    if (/不(?:必|用|需|要|须|需要)?(?:有|怀|持|心怀|抱有)?敬|(?:无|没|没有|毫无)敬|(?:携宝|带宝|拿钱|献宝).{0,4}(?:才|就能|可通)/.test(text)) {
      return contradict('碑上的新字在发亮，底下的旧字却暗了。「上层那行，是谁后来添上去的？」');
    }
    const prompts = ['石碑上的第一笔泛起蓝光。「空着手的人，该怀着怎样的心？」', '「我听见了那个『敬』字。」第二道刻痕轻轻震动。「走过此门的人，手里又该带些什么？」', '「两行字都说自己是真的。」碑上的光游回第二道凿痕。「你凭什么认定，这才是原文？」'];
    return collectFacts(ctx, [
      /敬意|敬畏|敬重|恭敬|尊重|尊敬|虔诚|心怀敬|心存敬|持敬/.test(text),
      /不(?:需|用|必|可|能|许|得|该|准|要|会|去)?(?:要|再|去|来)?(?:携|带|取|拿|贪|索|求|图)|空着?手|两手空空|身无一物|不为(?:钱|金|财|宝)|无所求|没带|什么也不拿/.test(text),
      /石粉|青灰色|灰粉|粉末|积灰|槽底/.test(text) || /(?:底下|底层|下层|下面|下方|最底|被盖|被压|深层|底部).{0,9}(?:字|痕|刻|笔|纹|携)|(?:旧字|旧刻|旧痕|凿痕|刻痕|旧笔画|原刻|旧铭文)|(?:抄写员|抄手|抄本|残页|批注|新字|新刻|表层|上层|后刻|第二[根道座]?柱|二柱).{0,12}(?:说|写|记|证|改|加|添|伪|假|原|旧|盖|压|覆|下|携|篡|凿|刻|新|深|浅)|(?:问过|听|据|照|根据|看过|比对|对照|查过).{0,4}(?:抄写员|抄手|残页|抄本|批注)|篡改|后来.{0,5}(?:刻|改|凿|添)|被.{0,5}改写/.test(text),
    ], 3, bits => prompts[bits.indexOf(false)]);
  }

  function fear(text, ctx) {
    const claim = text.replace(/不是不(?:害)?怕|怎(?:么)?(?:可能|会)?不(?:害)?怕/g, '害怕')
      .replace(/(?:不是|并非|没(?:有)?|不|无)(?:怎么|觉得|感到|再|太|会|曾|必|用|想|该)?(?:害怕|怕|恐惧|惧|担心|发怵|紧张)|无所畏惧|毫无畏惧|哪怕|即便|恐怕|可怕/g,'');
    const afraid = /害怕|怕|恐惧|胆怯|畏惧|发怵|害怕|担心|惶恐|不安|忧心|心慌|慌了|紧张|不敢想|发抖|颤抖|打颤|打战|发颤|哆嗦|腿软|发软|手心.{0,4}汗|心里.{0,4}(?:慌|没底|发紧)|心.{0,3}(?:发紧|揪|直跳)/.test(claim);
    if (!afraid && claim !== text) return contradict('冰面响了一声。「你说自己无惧。想想这一路，真没有哪一刻让你想停下脚吗？」');
    const worry = /忘|失去|名字|母亲|妈妈|娘|家人|父亲|亲人|低语谷|家乡|村|喊|叫不|认不|听不|说不|说错|开口|失语|沉默|声音|失败|白走|徒劳|走不|回不|来不及|救不|做不到|辜负|被困|死|冰|摔|滑|落水|孤单|孤独|没人|再也/.test(text);
    return collectFacts(ctx, [afraid, worry], 2, ([hasFeeling]) => hasFeeling
      ? '冰棱上的裂纹微微合拢。「这份怕，我听见了。你最怕哪件事发生？」'
      : '守门人指向你脚下的倒影。「看着它的时候，你心里是什么滋味？」');
  }

  function resolve(text, ctx) {
    if (/不(?:想|会|愿|打算|准备|要)?(?:再|继续)?(?:前进|往前|向前|进去|去了)|决定(?:放弃|回头)/.test(text)) return contradict('「那我便守着这道门，等你决定走下去的那天。」');
    const prompts = ['「我没问你想赢多少。」守门人俯下头来。「进了这道门，哪件事你还拿不准？」', '「既然没把握，你脚下这一步，是往前，还是往回？」', '「你还肯走，我看见了。叫你走下去的，究竟是谁，或是哪句话？」'];
    return collectFacts(ctx, [
      /没(?:有)?.{0,6}把握|说不准|拿不准|不确定|不一定|不敢保证|无法保证|不能保证|不保证|不知|成败难料|难说|未必|也许|可能|心里没底|没有胜算|无法预料/.test(text),
      /进去|向前|前行|前进|往前|走下去|走到底|坚持|继续|试一试|试试|也要去|还是要去|不.{0,3}(?:回头|退缩|放弃)|再走|仍要去|继续走/.test(text),
      /救|村|等|声音|说话|开口|家|母亲|妈妈|娘|低语谷|沉默|把话|心愿|承诺|约定|誓言|亲人|初心|故乡/.test(text),
    ], 3, bits => prompts[bits.indexOf(false)]);
  }

  const intentRules = {
    m1_clerk: [[register, '核对旅客姓名并登记来处或来意。', [
      '确认自己名叫「{name}」。称呼 NPC 或提到别人的名字不算。',
      '交代自己的来处，或说明此行是为了救人、解除沉默或让人重新开口。',
    ]]],
    m1_warden: [
      [intentions, '核查来者为何进门以及打算怎样对待圣物，请求开门不能代替其中任何一项。', [
        '为救人而来。救自己母亲或其他亲人、让失声者重新开口、解除沉默困境，都表达了救人的来意。',
        '表达无意取得、占有或带走圣物或宝物。接着问怎么处置圣物时，「殿里的东西都原样留着」「就让它待在那儿」已表达不会取走，直接接受其意思，不要求再说否定句。不提圣物、只说想救人或只说不为钱，仍缺这一项。',
      ]],
      [ledger, '核对登记簿里上一位访客的姓名和去处，仅说未归不能代替方向。', [
        '上一位访客是凯尔·维恩。用他的名字或姓氏也算，称作「上一位」不算说出姓名。',
        '他去了北边或雾语林地。否定别的方向不算给出了正确去处。',
      ]],
    ],
    m2_lampkeeper: [[lantern, '决定是否把灯借给来者。礼貌的借用请求不算命令；明确不借灯或打算持灯威胁、伤人、纵火，属于矛盾。', [
      '有商量借用眼前这盏灯的意思。允许用「它」「那点光」指代灯。',
      '说出照明用途，例如看清脚下、找路、避免看不清而摔倒、照亮标记。',
    ]]],
    m2_kid: [[helpChild, '判断来者愿不愿分担柴篓的重量。', [
      '主动表示愿意搭把手或替孩子分担。',
      '把意愿落实到柴篓、柴枝或搬运上。可以用当前对话中有明确指向的「它」「分我一半」。',
    ]]],
    m2_elder: [
      [alone, '追问为什么由玩家独自上路。', [
        '提到自己的家乡、家人或家乡的失语困境。',
        '说明独自出发，只能自己来，或其他人不能同行。',
        '表达救人、寻回声音的目的，或说明家乡的人正失去声音。',
      ]],
      [equipment, '核查进洞的目的和是否携带武器。', [
        '进洞是为了平息沉默、让声音回来或救人。',
        '说明身上没有携带兵刃或武器。没有提到武器不能等同于没有带。',
      ]],
    ],
    m3_ambig: [[chooseBank, '明确选水边即可；明确排除金库不算选择金库。只求开门或两边都选须追问。']],
    m3_tablet: [[inscription, '同时说明敬意、不携一物的原意，并引用一条依据，例如底层凿痕、残页、抄写员证言或后人改刻。仅复述原文须追问依据。']],
    m4_gatekeeper: [
      [fear, '让来者辨认面对冰面时的真实恐惧。', [
        '承认自己的恐惧或用发抖、心里没底等反应表达害怕。否认害怕不算。',
        '提到一件具体害怕发生的事。笼统地说「我很害怕」不算说出缘由。',
      ]],
      [resolve, '了解来者面对未知时的决定和理由，不敢保证成功属于坦诚。', [
        '承认没有十足把握或结果难以预料。',
        '仍然决定往前走。仅说想想看、还没决定不算。',
        '说明继续走下去的理由，例如有人在等自己，或要恢复大家的声音。',
      ]],
    ],
    m5_phantom: [
      [home, '说清家乡或家人失去声音的困境。'],
      [purpose, '要把声音还给失声的人，不能说要支配别人或占有圣物。']
    ],
  };

  // 通用语义轮次的每一句追问与同序号的任务要素对应。
  const npcFollowups = {
    m1_traveler: [['没有刀，你打算靠什么护住自己？', '要是碰上拦路的，你打算怎么跟他说？', '你觉得提着刀进圣所，会管用吗？']],
    m1_groom: [['你从前怎么照看牲口？', '它要是受了惊，你会怎么下手？', '它又不会开口，你怎么知道它好受不好受？']],
    m1_merchant: [['东西真摆在你面前，你会带走吗？', '那你忙这一趟，为的是谁？', '你先说来意，我听着。']],
    m2_deer: [['你来这一趟，想要我替你做什么？']],
    m2_spirit: [['在你眼里，这片林子是什么？', '你走过去以后，树和小东西们会怎样？', '别催，慢慢说，我听得见。']],
    m3_skeleton: [['你从什么地方下来？', '往里走，是为了做什么？', '好好说话，骨头也听得明白。']],
    m3_scribe: [['要是把字带出去，你会不会改它？', '别人的原话，你打算怎么记？', '先说你自己怎么想，别背现成的话。']],
    m3_prisoner: [
      ['说说你是谁。', '再说说，是从哪儿来的？'],
      ['你既然到了我面前，究竟有没有所求？', '你求的东西，是要给谁？', '那地窟里的宝物，跟你的来意有关系么？'],
      ['走出牢门时，你手里会带着什么？', '真碰见值钱东西，你拿它怎么办？', '留下一切之后，你还要往前走做什么？', '在你之前来到这里的人，你怎么看他们？'],
    ],
    m3_guard: [['你到深处去，要把什么平息下来？', '如果见到圣物，你准备怎么处置？', '把话说清，这道闸经不起催。']],
    m3_wraith: [['若有人拦你，你会拔刀么？', '这墓里还有东西，你会动它吗？', '你要经过这墓地，为的是什么？']],
    m4_iceranger: [['你脚下的冰，走过以后会怎么样？', '要从这里走过去，你打算怎么下脚？', '我只问脚下的事，慢慢说。']],
    m4_pilgrim: [['你把火交给我，是想让我怎么样？', '那块冰晶到了你手里，你打算拿它去做什么？']],
    m4_crystals: [['先说说你刚刚留意到的一处小地方。', '那是你亲眼瞧见的吗？', '你同我说这些，想换来什么吗？']],
    m5_scribe: [['这一路你有没有放下过什么？', '说一件就好，哪一件最让你记得？']],
    m5_west: [['如果圣物就在手边，你会把它留下还是带走？', '至于它握着的力量，你又怎么想？', '说到最后，你自己最想听见谁的声音？']],
    m5_armored: [['还记得我们来这里想拿走什么吗？', '我们最后得手了么？', '那些进了门的人，后来是什么下场？']],
    m5_keeper: [['若把圣物交给你，你会毁掉它吗？', '你打算让人怎样看待它，要把它供起来么？', '若准它留下来，你觉得它应该以怎样的方式存在？']],
  };

  function finalVerdict(text, ctx) {
    return SD.finale.judge(text, {}, { flags: ctx.flags, hiddenClues: ctx.hiddenClues || SD.state?.data?.hiddenClues }, false);
  }

  function effectiveTolerance(round, ctx) {
    if (round.dynTolerance) return ctx.hasItem('codex_page') || ctx.flags.scribe_full_notes ? 'L2' : 'L3';
    if (ctx.pointId === 'm3_prisoner' && ctx.roundIdx === 2 && ctx.flags.comb_given) return 'L2';
    return round.tolerance || 'L1';
  }

  function requiredFacts(tolerance, count) {
    return tolerance === 'L1' ? Math.min(1, count) : tolerance === 'L2' ? Math.min(2, count) : count;
  }

  // 其他点位沿用宽容度：L1 至少一项，L2 至少两项，L3 全部。
  function judgeLocal(pointId, roundIdx, input, ctx) {
    const t = SD.TEXTS[pointId];
    const round = t.rounds[roundIdx];
    const text = fillName(round.local && round.local.textTemplate, ctx.playerName) || input.trim();
    if (pointId === 'm5_phantom' && roundIdx === 2) return finalVerdict(text,ctx);
    const tol = effectiveTolerance(round, { ...ctx, pointId, roundIdx });

    // 硬禁词（与宽容度绑定的命令/奉承禁则，加上点位专属禁词）
    const fb = checkForbids(text, round, tol);
    if (!fb.ok) return { pass: false, source: 'local', reasonCode: fb.reason, detail: fb.detail };
    const rule = intentRules[pointId]?.[roundIdx];
    if (rule) return rule[0](text, ctx);

    // 反请求判定（鹿灵）
    if (round.antiRequest) {
      const posMatch = matchElements(text, round, ctx.playerName);
      // 去除否定句里的请求字：明确说“不需要你做什么”即可通过；若同时提出“请帮我/给我”则失败
      const stripped = text.replace(/不需要|不用|无须|不劳|不想求|不求|不请/g, '');
      const hasRequest = /(请|求|帮我|给我|让开|带我|借我|赐予|帮我让)/.test(stripped);
      const ok = posMatch[0] && !hasRequest;
      return { pass: ok, source: 'local', reasonCode: ok ? 'ok' : 'antiRequest', matched: posMatch[0] || hasRequest ? 1 : 0 };
    }

    const bits = matchElements(text, round, ctx.playerName);
    const need = requiredFacts(tol, bits.length);
    const out = collectFacts(ctx, bits, need, () => '「这一点我记下了。你还想补充些什么？」');
    return out.progress ? out : { pass: out.pass, source: out.source, reasonCode: out.reasonCode, matched: out.matched, need };
  }

  function semanticCriteria(pointId, round, rule) {
    if (rule?.[2]) return rule[2];
    if (round.antiRequest) return ['明确表示不用鹿灵帮忙、让路或提供任何东西，且没有以请求、命令、条件或交易向它索取。只说会自己走、未表达不必帮忙，尚未答全。'];
    if (pointId === 'm4_pilgrim') return round.elements.slice(0, 2);
    return round.elements;
  }

  function applySemanticVerdict(verdict, rule, round, text, ctx, tolerance) {
    if (verdict.conflict) return { ...contradict(round.fails[0]), source: 'llm', related: true };
    const bits = verdict.evidence.map(Boolean);
    const related = verdict.related || bits.some(Boolean);
    if (!related) return { pass: false, source: 'llm', reasonCode: 'missing_elements', related: false };
    const followups = npcFollowups[ctx.pointId]?.[ctx.roundIdx];
    const result = rule?.[2]
      ? rule[0](text, { ...ctx, semanticBits: bits })
      : collectFacts(ctx, bits, requiredFacts(tolerance, bits.length), facts => {
        const question = followups?.[facts.indexOf(false)];
        return question ? `「${question}」` : round.fails[0];
      });
    return { ...result, source: 'llm', related: true };
  }

  async function fetchOnce(payload, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch('/api/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (res.status === 501) {
        const j = await res.json().catch(() => ({}));
        return { fallback: true, mode: j.mode || 'local' };
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (j.fallback) return { fallback: true, reason: j.reason };
      if (payload.criteria) {
        if (typeof j.related !== 'boolean' || !Array.isArray(j.evidence) || j.evidence.length !== payload.criteria.length) {
          return { fallback: true, reason: 'invalid_verdict' };
        }
        const quote = value => typeof value === 'string' && /[\p{L}\p{N}]/u.test(value) && payload.turnInput.includes(value) ? value : null;
        return { related: j.related, evidence: j.evidence.map(quote), conflict: quote(j.conflict), dialogue: j.dialogue };
      }
      if (typeof j.pass !== 'boolean') throw new Error('Bad payload');
      return {
        pass: j.pass,
        related: typeof j.related === 'boolean' ? j.related : null,
        reasonCode: j.reasonCode || (j.pass ? 'ok' : 'missing_elements'),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // 主入口：返回 { pass, source, timeout?, error?, retries? }
  async function judge(input, ctx) {
    const { pointId, roundIdx, playerName } = ctx;
    const t = SD.TEXTS[pointId];
    const round = t.rounds[roundIdx];
    const text = input.trim();
    if (pointId === 'm5_phantom' && roundIdx === 2) return finalVerdict(text,ctx);
    const rule = intentRules[pointId]?.[roundIdx];
    const ordinaryNpc = pointId !== 'm5_phantom' && (t.kind === 'npc' || t.kind === 'hidden');
    const criteria = ordinaryNpc && semanticCriteria(pointId, round, rule)?.map(element => fillName(element, playerName));
    const tolerance = effectiveTolerance(round, ctx);
    const shownSig = (ctx.shownItems || []).slice().sort().join(',');
    const cacheKey = `${pointId}|${roundIdx}|${text}|${shownSig}|${ctx.flags.comb_given ? 1 : 0}|${ctx.flags.scribe_full_notes ? 1 : 0}|${ctx.hasItem('codex_page') ? 1 : 0}|${playerName}`;

    const turnSig = JSON.stringify([ctx.turnBits || [], ctx.answerParts || [], ctx.question || '']);
    const userApi = SD.llmClient ? SD.llmClient.apiPayload() : null;
    const apiSig = userApi ? `${userApi.baseUrl}|${userApi.model}` : 'server';
    const key = (ctx.forceLocal ? 'offline:' : 'online:') + apiSig + '|' + cacheKey + '|' + turnSig;
    const local = judgeLocal(pointId, roundIdx, text, ctx);
    if (!ctx.forceLocal && typeof location !== 'undefined' && location.protocol === 'file:') {
      return { ...local, fallbackReason: 'file_protocol' };
    }
    const generateReply = Boolean(criteria && SD.llmClient?.npcEnabled());
    // NPC 台词会随这一轮的对话变化。只有纯判定结果走旧缓存。
    if (!generateReply && cache.has(key)) return Object.assign({ cached: true }, cache.get(key));
    const continuing = ctx.turnBits?.some(Boolean);
    const hardRejection = !local.pass && local.reasonCode !== 'missing_elements' && local.reasonCode !== 'antiRequest';
    const localFastPath = !criteria && (local.progress || (rule && !local.clarify) || (continuing && local.pass));
    if (ctx.forceLocal || (hardRejection && (!criteria || local.reasonCode === 'forbid_global')) || localFastPath) {
      cache.set(key, local);
      return Object.assign({}, local);
    }

    const payload = {
      pointId, roundIdx,
      requirement: rule ? fillName(rule[1],playerName) : fillName(round.requirement, playerName),
      elements: rule ? [fillName(rule[1],playerName)] : (round.elements || []).map(e => fillName(e, playerName)),
      tolerance,
      npcRole: t.role || t.name,
      playerInput: [...(ctx.answerParts || []), text].join(' '),
      turnInput: text,
      extraRule: rule ? fillName(rule[1],playerName) : round.antiRequest ? '玩家必须明确表达“不需要对方做什么”。提出请求、命令或交易就判 no。'
        : (round.extraSoftForbids ? '若出现“' + round.extraSoftForbids.join('、') + '”等自夸或违规字样，判 no。' : ''),
      npcName: t.name,
      persona: SD.personas ? SD.personas.promptCard(pointId) : '',
      history: (criteria || !rule) && Array.isArray(ctx.history) ? ctx.history.slice(-6) : [],
      shownText: (ctx.shownItems || []).map(id => (SD.ITEMS[id] || {}).name || id).join('、'),
    };
    if (criteria) {
      payload.criteria = criteria;
      payload.question = ctx.question || fillName(round.hint, playerName);
      payload.accepted = ctx.turnBits || [];
      payload.answerParts = ctx.answerParts || [];
      payload.required = rule?.[2] ? criteria.length : requiredFacts(tolerance, criteria.length);
      payload.moreQuestions = roundIdx + 1 < t.rounds.length;
      payload.generateReply = generateReply;
      const toneIssues = {
        forbid_L2: '这句话触及本轮禁止命令、索取或威胁的限制。',
        forbid_L3: '这句话触及本轮禁止奉承、夸张或交换承诺的限制。',
        extra_forbid: '这句话含有这位人物忌讳的表达，请根据当前任务引导他换种说法。',
        absent: '这句说法触及本轮明确要求避免的表达，请根据当前任务引导他换种说法。',
      };
      payload.toneIssue = toneIssues[local.reasonCode] || '';
    }
    if (userApi) payload.api = userApi;

    // NPC 语义请求给云端一次完整响应的时间，超时立即交还本地判定。
    const maxAttempts = criteria ? 1 : 3;
    const timeoutMs = criteria ? 18000 : 8000;
    let timedOut = false;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt > 0) await sleep(attempt * 1000);
      try {
        const r = await fetchOnce(payload, timeoutMs);
        if (r.fallback) {
          return { ...local, fallbackReason: r.reason || 'no_api_key' };
        }
        if (criteria) {
          const onTopic = r.related || r.conflict || r.evidence.some(Boolean);
          const out = payload.toneIssue && onTopic ? { ...local, related: true }
            : applySemanticVerdict(r, rule, round, text, ctx, tolerance);
          const kind = out.pass ? 'pass' : out.related === false ? 'offTopic'
            : out.reasonCode === 'contradiction' ? 'conflict' : payload.toneIssue ? 'reject' : 'clarify';
          if (generateReply && r.dialogue?.kind === kind && SD.llmClient.validReply(r.dialogue.reply)) {
            out.npcReply = r.dialogue.reply;
          }
          if (!generateReply) cache.set(key, out);
          return out;
        }
        // 本地反请求硬约束兜底：模型偶尔会把反请求判反
        if (round.antiRequest && r.pass) {
          const l = judgeLocal(pointId, roundIdx, text, ctx);
          r.pass = l.pass;
        }
        const out = !r.pass && rule ? { ...local, related: r.related } : {
          pass: r.pass, source: 'llm', related: r.related, matched: local.matched, need: local.need,
          reasonCode: r.reasonCode || (r.pass ? 'ok' : 'missing_elements'),
        };
        cache.set(key, out);
        return out;
      } catch (e) {
        if (e && e.name === 'AbortError') timedOut = true;
      }
    }

    // 网络或模型服务异常：降级到本地语义判定，保证课程演示断网也能玩；同时保留重试提示信息
    if (ctx.allowOfflineFallback !== false) {
      const out = judgeLocal(pointId, roundIdx, text, ctx);
      out.fallbackReason = timedOut ? 'timeout' : 'network';
      out.degraded = true;
      return out; // 降级结果不缓存，网络恢复后重试同一句话可走真模型
    }
    return { pass: false, source: 'error', error: true, timeout: timedOut, message: '判定服务暂时没有回应，请稍后再试。' };
  }

  SD.judge = {
    run: judge,
    local: judgeLocal,
    clearCache: () => cache.clear(),
    cacheSize: () => cache.size,
    fillName,
    modelSpec(pointId, roundIdx, ctx) {
      const round = SD.TEXTS[pointId].rounds[roundIdx];
      const rule = intentRules[pointId]?.[roundIdx];
      const tolerance = effectiveTolerance(round, { ...ctx, pointId, roundIdx });
      const criteria = (semanticCriteria(pointId, round, rule) || []).map(s => fillName(s, ctx.playerName));
      return {
        require: fillName(rule?.[1] || round.requirement, ctx.playerName),
        criteria,
        required: rule ? criteria.length : requiredFacts(tolerance, criteria.length),
        tone: { L1: '可用口语，语义清楚即可。', L2: '不能用命令、威胁或强行索取，礼貌请求可以。',
          L3: '不得命令、威胁、强取、奉承、夸张保证或提出交换。' }[tolerance],
        avoid: [...(round.forbidWords || []), ...(round.forbidExtra || []), ...(round.extraForbid || []),
          ...(round.extraSoftForbids || []), ...(round.local?.forbidExtra || [])],
      };
    },
  };
})();
