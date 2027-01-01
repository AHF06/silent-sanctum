/* 原话仍由 GameState.passRound 记录。读旧档时，缺少的经历不会被虚构。 */
(function (SD) {
  'use strict';
  function remembered(flags, id, round = 0) {
    const row = flags['texts:' + id + '|' + round];
    return Array.isArray(row) ? String(row.at(-1) || '').trim().slice(0,60) : '';
  }

  function question(id, round, f, fallback) {
    const clerk = remembered(f, 'm1_clerk');
    if (id === 'm4_gatekeeper' && !round && clerk) {
      return '冰上浮出你留在前庭的话。「' + clerk + '」守门人问道：「写下这句话时，你心里有没有一件最怕发生的事？」';
    }
    return fallback;
  }

  // 只对主动索取支配权的陈述发出警告。转述、拒绝、反问和讨论归还话语不等于索取。
  function demandsPower(input) {
    const clauses = input.replace(/[「“][^」”]*[」”]/g,'').split(/[，。；！,;!]|但是|可是|不过|而是/);
    return clauses.some(s=>{
      if (/谁说|难道|岂能|怎么能|[?？]|不想|不要|不愿|无意|不[会该能求]|不应|不是|不必|不许|拒绝|绝不|不能|不需|无需|无权|不配|别把|请别|不索取|教团|他们想/.test(s)) return false;
      if (/(?:我要|让我|由我|我来|我想|我将|我会|我必须).{0,8}(?:支配|统治|控制|独占|占有|操纵|奴役|夺取|掌控)|听我命令|服从我|我是你的主人/.test(s)) return true;
      // “我要圣物留下”“我要守护圣物”说的是去留，不能靠“我要…圣物”推断占有。
      if (/(?:归还|还给|送还|放走|交还).{0,8}(?:村民|大家|每个人|主人|家人|人们)|(?:圣物|你|它)(?:能|能够|继续|永远|一直|可以|先)*(?:存在|留|守护|保护|安息|消失|离开|归还|归于|还给|记住)/.test(s)) return false;
      return /(?:把|将).{0,10}(?:力量|圣物|晶石|权力|缄默之心|所有人的声音).{0,6}(?:交给我|给我$|归我)|(?:交给我|给我|赐我|赐予我|我得[到]?|我索要|归我).{0,5}(?:力量|圣物|权力|缄默之心|统治权)|(?:我想要|我要|我想|我来|我会|我将)(?:把|拿到|带走|夺走|抢走|拿走|得到|夺得|拥有|获得|取走|索取|这份|你的|你的全部|全部的|所有的|这件){0,3}(?:力量|圣物|权力|缄默之心|统治权)|(?:圣物|力量|晶石|声音).{0,6}(?:归我|只属于我|听我号令)/.test(s);
    });
  }

  // 角色的态度会带到下一次来访。追问和道歉不代替原任务的完成条件。
  function reaction(id,text,f) {
    if (id==='m2_lampkeeper' && /等|盼|守/.test(text) && /再也回不来|回不来|不会回来|不会再回|回不了家|没能回来|没回来|等不到/.test(text)) {
      if (f.lampGuarded) return {reply:'「等了这么多年，我还是怕那样的口气。」老人攥着灯柄，像在等一句道歉。',retry:true,emotion:'戒备'};
      f.lampConfided=true;
      return {reply:'老人的手停了。「你是第一个问我等不等得到的人。南岸东边的灌木里藏着一条小径。拾柴的孩子知道入口，问他之前，先替他分一分肩上的柴吧。」',emotion:'动容'};
    }
    if (id==='m2_lampkeeper' && !f.done_m2_lampkeeper) {
      const apology = /对不起|抱歉|失礼|冒犯|唐突|原谅|不好意思|我错了|赔个不是|太[急凶]|语气.{0,3}(重|不好)/.test(text);
      if (f.lampGuarded && apology) {
        f.lampGuarded=false;
        f.lampReconciled=true;
        return {reply:'老人把灯放回石头上。「我收下这声道歉。过溪挑中间那块干石头，青苔会滑。再说说，你想拿这灯照什么？」',emotion:'释然'};
      }
      if (f.lampGuarded && /借|提灯|照明|照路|给我/.test(text)) {
        return {reply:'「你刚才那句话，跟夺灯的人一个口气。先把刚才的事说开，再来借吧。」',retry:true,emotion:'戒备'};
      }
    }
    if (id==='m4_pilgrim' && f.pilgrim_warm && !f.done_m4_pilgrim &&
        /抖|发颤|冻|嘴硬|逞强|冷|孤单|害怕|取暖|难受|孤独/.test(text) &&
        /陪|别怕|慢慢|歇|烤|暖|不急|放心|别撑|不用还|不要回报|不换|喝/.test(text) &&
        !/给我|交换|除非|活该|别装|不许|快交|去死/.test(text)) {
      return {comfort:true};
    }
    return null;
  }
  SD.echoes={remembered,question,reaction,demandsPower};
})(window.SD);
