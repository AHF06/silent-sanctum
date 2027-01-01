/* 第二层的证词、物证和追问。正式问答仍由原有判定处理。 */
(function (SD) {
  'use strict';
  const elder = SD.TEXTS.m2_elder;
  const letterKey = 'deliv:x_m2_elder_old_letter';
  const arrowKey = 'deliv:d_arrow';
  const forest = ['m2_elder', 'm2_lampkeeper', 'm2_kid'];
  const card = SD.personas.cards;
  const codex = (id, text) => { SD.CODEX.find(c => c.id === id).deepBody = text; };

  // 旧信和断箭分别对应「从没想过往北走」和「从没过溪」两句可质疑的证词。
  SD.TEXTS.m2_lampkeeper.fixedHint = '守灯人擦着灯罩，忽然朝溪那头望了一眼。「三月初七，也起过这么大的雾。你若是来打听那猎人的，尽管问。」';
  SD.TEXTS.m2_kid.fixedHint = '柴篓里的树枝一声脆响。孩子回头望向溪水，压低了嗓子。「刚才……你也听见有人喊了么？」';
  elder.rounds[0].pass = '老人攥紧了膝头的断弓。「我有个徒弟，出门那天也说要救人。火我添了又添，一直等到今天。」';
  elder.rounds[1].hint = '老者抬起头，终于把钥匙从衣襟里摸了出来。「最后问一句。你进洞以后，一路走到最深处，打算做什么？身上带的这些，够不够用？」';
  elder.coldR2 = '「要我信你说的，得有样能拿在手上、让我认得出来的东西。」';
  elder.deliverText = {...elder.deliverText, old_letter: '老人拆开信，拇指按住末尾的名字。「师父，北岸有人喊救命，我想过去看看。雾散就回。——凯尔」他把信折了回去。你看见他的手在抖。'};
  Object.assign(SD.DELIVERY_TEXTS.broken_arrow, {
    text: '他拆下白布，露出三点细小的刻痕。「这记号，只有我和凯尔知道。」他垂着眼，一圈圈缠回去，绕错了两回。',
    doneToast: '老猎户认出了箭上的记号。',
  });
  card.m2_elder.identity = '篝火旁的老咏者，失踪猎人凯尔的师父。他不愿再有人追着求救声进雾。来客需自行搜集证词、交付证物并追问，平时只谈来意和准备，不主动说出真相。';
  codex('NPC-07', '守门人把林间钥匙托给了他。凯尔跟了他七年，从辨认脚印学到听风。徒弟失踪后，老人每晚坐守篝火，怕那孩子回来时认不出路。');
  codex('ITM-09', '箭上的白布缠了三圈，底下是三个针尖大小的点。凯尔学做箭时总分不清自己的和师父的。后来，老人教他在箭杆上刻下这三个点。');

  function complete(f = SD.state.data.flags) {
    return !!(f.m2_caseSolved || f.done_m2_elder || f.m2_elder_done || SD.state.has('forest_key') || SD.state.data.clearedMaps[2]);
  }

  function hasProof(f = SD.state.data.flags) {
    return !!(f[arrowKey] || f[letterKey]);
  }

  function gate(id, round) {
    const f = SD.state.data.flags;
    if (id === 'm2_elder' && round === 1 && !complete(f)) {
      if (!f.m2_denial) return '老人的手按在断弓上。「我在等我徒弟。你也想打听他的下落？」';
      if (!f.m2_witnessLamp) return '「我只知道他走时的事。天还没亮，林子里有个人就已经在擦灯了。」';
      if (!f.m2_witnessKid) return '老人听着远处的断枝声。「总在溪边拾柴的那孩子，耳朵比我灵得多。」';
      if (!f[arrowKey] && !f[letterKey]) {
        if (SD.state.has('old_letter') || SD.state.has('broken_arrow')) return '「藏在行囊里，我怎么认得出来？交给我看看吧。」';
        return elder.coldR2;
      }
      return '「东西我认了。」老人低低叹气。「我刚才说的，究竟哪儿让你起了疑？」';
    }
    return '';
  }

  const direct = /[?？]|吗|么|呢|哪里|哪儿|是否|何处|为何|有没|可曾|见过|听见过|见没见|还记得|你知道|你可知|你看见|打听|想问|请问|我想知道|查问|想查|调查|告诉我|说说|谈谈|谁|几时|何时|哪天|怎么|怎样|如何/;
  const person = /凯尔|维恩|凯儿|失踪|徒弟|徒儿|猎人|小猎户|年轻的猎户|年轻猎户|前一位|上一个旅人|背弓|那个人|那个年轻人/;
  const location = /北岸|北边|北面|河对岸|溪对岸|对岸|另一边|(?:渡|过|越过)[了没过]?(?:这|那)?[条道]?[河溪]|过了水/;
  const rescue = /救命|呼救|呼喊|叫喊|求救|喊声|哭声|喊了|喊什么/;
  const evidenceArrow = /箭|白布|布条|箭杆/;
  const evidenceLetter = /旧信|这封|那封|书信|字迹|信(上|中|里|件|封|纸|写|为|呢|明|都|却|可|说|提|作)|亲笔|封信/;
  const dispute = /说谎|撒谎|骗|瞒|隐情|不对|矛盾|不符|对不上|说不通|不一致|解释|怎么会|为何|为什么|难道|明明|这又|却|可是|可[我箭他凯您你旧信北对断这那]|但|说明|所以|因此|到底|怎么说|并非|还说|还敢|偏偏|证据|作证|证明|分明|实话|若[他凯]|如果|既然|那.{0,4}呢/;
  function askHunter(id, q, f) {
    const arrow = evidenceArrow.test(q), letter = evidenceLetter.test(q);
    const place = location.test(q), cry = rescue.test(q), disputing = dispute.test(q);
    // 不截走借灯、搬柴或解释出发原因的正常回答。
    if (id === 'm2_lampkeeper' && /借.{0,8}灯|灯.{0,8}借|把灯给我/.test(q)) return '';
    if (id === 'm2_kid' && /帮你|替你|一起.{0,3}[拾搬捡背]柴/.test(q)) return '';
    const about = person.test(q) || cry || arrow || letter || /三月初七|他.{0,5}(去哪|去向|往哪|过[了没]?[河溪]|在[哪何])|看到过谁|见过谁|(?:看到|听见|听到|发现|发生)了?什么|北岸.{0,3}谁|出过什么事/.test(q);
    if (id === 'm2_elder') {
      const report = /你说|你不是|你刚|您说|不可能|一定|北岸.{0,9}(?:捡|找|发现)|我在/.test(q);
      const pressing = (disputing || report) && (arrow || letter || place || cry || /撒谎|说谎|瞒|骗我/.test(q));
      const waiting = /在等谁|等的谁|等.{0,3}(什么人|哪个人|谁)/.test(q);
      if (!(pressing || waiting || (about && direct.test(q)))) return '';
      if (f.m2_caseSolved) return '「沿北岸那道鹿径往东，我追到洞口，只捡到一片断了的弓弦。再往里……我没敢走。」';
      if (complete(f)) return '「钥匙已经交给你了。我还得在这儿等我的徒弟。」';
      if (!f.m2_denial) {
        f.m2_denial = true;
        return '「凯尔·维恩？是我徒弟。」他攥紧膝头的弓。「他从没打算往北走，更没过那条溪。那天，他沿着南岸回家了。」';
      }
      if (!f.m2_witnessLamp || !f.m2_witnessKid) return gate(id, 1);
      const claim = q.replace(/没(?:有)?(?:亲眼)?(?:看见|看到|目睹)/g, '');
      if (/(?:孩子|小孩|小童|守灯人|掌灯人).{0,8}(?:亲眼|看见|看到|目睹).{0,10}(?:[过渡]了?[河溪]|[去上到]了?北岸)/.test(claim)) {
        return '「你再想想。谁亲眼看他过了溪？一声呼喊和亲眼看见，可差得远。」';
      }
      if (!f[arrowKey] && !f[letterKey]) return gate(id, 1);
      if (arrow && !f[arrowKey] && !letter) return '「哪来的箭？空口说，我认不得。把你说的那样东西交给我。」';
      if (letter && !f[letterKey] && !arrow) return '「你说有信？那就交给我，让我看看他的笔迹。」';
      const matching = (arrow && f[arrowKey]) || (letter && f[letterKey]);
      if (!matching) return '「隔着雾，听来的话也会走样。你交给我的那样东西，又能说明什么？」';
      if (/(?:箭|白布).{0,6}(?:捡在|发现于|在|来自|找到于)南岸|南岸.{0,6}(?:捡到|找到|发现).{0,6}箭|北岸.{0,6}(?:捡到|找到|发现).{0,4}旧信|(?:信中|信里|信上|信写|信说|信提到).{0,6}(?:(?:没想|不去|不要去|不想去)北|(?:要去|打算去|去了)南岸)|(?:箭|白布).{0,3}不在北岸|(?:不能|无法|不足以|没法)证明|(?:证明|说明).{0,4}(?:没过|没去|没有过|没有去|不去)/.test(q)) {
        return '「你说的跟这物件的来处对不上。先看清它，再来问我。」';
      }
      if (!place && !cry && !/北去|往北|向北|去了北|南岸回家/.test(q)) return '「认得是他的东西，又能说明什么？你说它跟我讲的那条回家路，哪里对不上？」';
      if (!pressing) return gate(id, 1);
      f.m2_caseSolved = true;
      return '他把断弓扣在膝上。「……是。我撒了谎。北岸有人喊救命，他渡了溪，沿鹿径往东追。我赶到洞口时，只看见他的背影。」炭火塌了下去。「怕你也跟着去。我已经没能把他带回来了。」'
        + (f.m2_elder_r1 ? '' : '他看着你。「你呢？又为什么一个人来？」');
    }
    if (!about || !direct.test(q)) return '';
    if (id === 'm2_lampkeeper') {
      if (f.m2_witnessLamp && (cry || /亲眼|确定|过河|过溪/.test(q))) return '「他问过路。我只送他到灯光照得见的地方，后来怎样，得问那天在水边拾柴的孩子。」';
      f.m2_witnessLamp = true;
      return '「三月初七，刚擦亮。凯尔背着弓，箭尾缠了白布。他问我，北岸的鹿径怎么走。」老人拨了拨灯芯。「我叫他小心雾里喊他名字的声音。」';
    }
    if (f.m2_witnessKid && (arrow || /白色|白的|石头|石缝/.test(q))) return '「往西看，北岸乱石中间。风一吹，那角白布就扑棱扑棱的，像只飞不走的小鸟。」';
    f.m2_witnessKid = true;
    return '「我没看见凯尔哥哥过溪。先听到北岸有人喊救命，后来又听见一声『师父』。」孩子朝水面努努嘴。「对岸往西，乱石缝里还挂着一角白布呢。」';
  }

  function ask(id, text) {
    if (!forest.includes(id)) return '';
    return askHunter(id, text.replace(/\s+/g, ''), SD.state.data.flags);
  }

  SD.investigation = { ask, gate, complete, hasProof };
})(window.SD);
