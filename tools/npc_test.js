// node tools/npc_test.js [NPC 语言表路径]，独立加载游戏数据，不读写玩家存档。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = process.argv[2] || path.resolve(__dirname, '../../../game3.0_人物台词总表_V1.1_小说化润色版.md');
const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
global.window = global;
for (const name of ['data_items', 'data_maps', 'data_texts', 'data_polish', 'personas', 'systems']) {
  require('../js/' + name + '.js');
}
const SD = global.SD;
SD.UI = class {};
SD.audio = { play() {}, blip() {} };
SD.toast = () => {};
SD.state.save = () => {};
require('../js/world.js');
SD.world.hasLight = () => false;
require('../js/journal.js');
require('../js/ui_dialogue.js');
const ui = new SD.UI();

function reset(id) {
  const data = SD.state.newGame('阿澄');
  data.currentMap = Number(id[1]);
  SD.world.map = SD.MAPS[data.currentMap - 1];
  return data;
}

// 模拟面板挂载与两次发言，核对首句祝福只追加一次。
function lampLines() {
  reset('m5_oldwoman').equipped.accessory = 'acc_rune';
  let modal;
  ui.openModal = opts => { modal = opts; };
  ui.openOldWomanModal();
  const words = [...modal.body.matchAll(/<p [^>]*>(.*?)<\/p>/g)].map(m => m[1]);
  const nodes = { '#ow-leave': {}, '#ow-input': {}, '#ow-speak': {},
    '#ow-log': { appendChild(p) { this.last = p.textContent; } } };
  global.document = { createElement: () => ({ style: {} }) };
  modal.onMount({ querySelector: key => nodes[key] });
  function speak() {
    nodes['#ow-input'].value = '愿你平安。';
    nodes['#ow-speak'].onclick();
    return nodes['#ow-log'].last;
  }
  return [words[0], words[1], speak(), speak(), words[2]];
}
const lamp = lampLines();

function actual(id, title) {
  const t = SD.TEXTS[id];
  if (title.startsWith('初见')) return t.fixedHint;
  if (title.endsWith('再访')) return t.after;
  if (title.endsWith('后可听') || title.includes('「往事」')) return t.story.text;
  const round = title.match(/^第 (\d+) 轮 · (.+)$/);
  if (round) {
    const r = t.rounds[round[1] - 1], part = round[2];
    if (part === '开场/转场') return r.hint;
    if (part === '通过') return r.pass;
    if (part.startsWith('失败备用')) return r.fails[Number(part.split(' ')[1] || 1) - 1];
    return r.hints['h' + part.match(/累计失败 (\d+)/)[1]];
  }
  if (title.startsWith('AI ')) {
    const sample = SD.personas.cards[id].samples[title.match(/示范 (\d+)/)[1] - 1];
    assert.ok(SD.personas.promptCard(id).includes('「' + sample + '」'), id);
    return sample;
  }
  if (title.startsWith('交付')) {
    const name = title.match(/「(.+?)」/)?.[1];
    const key = name ? Object.keys(SD.ITEMS).find(k => SD.ITEMS[k].name === name) : 'torch';
    assert.ok(key, title);
    reset(id);
    SD.state.addItem(key);
    const result = SD.state.deliverItem(id, key);
    assert.ok(result.ok, title);
    return result.text;
  }
  if (id === 'm5_oldwoman') {
    if (title.startsWith('佩戴')) return lamp[4];
    if (title.startsWith('打开')) return lamp[title.includes('（1）') ? 0 : 1];
    return lamp[title.includes('第一次') ? 2 : 3];
  }
  // 第五层两翼各有一条数据备用句和一条实际前置提示。
  if (title.startsWith('数据文件')) return t.cold;
  const d = reset(id);
  const idx = title.startsWith('第三轮') ? 2 : title.startsWith('第二轮') ? 1 : 0;
  if (title.includes('未持有长老')) delete d.persistBag.elder_letter;
  if (title.includes('已交断箭')) d.flags['deliv:d_arrow'] = true;
  if (id === 'm3_tablet' && title.includes('火把')) d.flags.m3_pillars_read = true;
  if (title.includes('未出示地牢符文')) d.equipped.hat = 'hat_iron';
  if (title.includes('未出示圣所徽记')) SD.state.addItem('sanctuary_seal');
  return ui.checkDialogueGates(t, t.rounds[idx], id, idx);
}

// 用表里的条件准备存档，从游戏入口问路。相同标题的角色共享条件。
const wings = { m5_east_lit: true, m5_west_lit: true };
const pillars = { m3_pillars_read: true };
const questions = {
  '问路/追问时': {},
  '尚未完成': {},
  '已完成': { done: true },
  '登记前': {},
  '登记后 · 尚未读登记簿': { done: true },
  '已读过登记簿': { done: true, obj_reg_read: true },
  '两轮问询已完成': { done: true },
  '第一轮已过': { m1_warden_r1: true },
  '第一轮尚未过': {},
  '问的是“你在等谁 / 为什么守在这里”': { ask: '你在等谁？' },
  '问的是过河/过溪': { ask: '怎么过河？' },
  '露营老者已完成 · 问的不是过河': { m2_elder_done: true },
  '其余问路/追问': {},
  '问过河/过溪 · 桥已修好': { ask: '怎么过溪？', bridge_fixed: true },
  '问过河/过溪 · 桥尚未修好': { ask: '怎么过溪？' },
  '已完成 · 问的不是过河': { done: true },
  '已交断箭 · 尚未完成': { 'deliv:d_arrow': true },
  '持有断箭 · 尚未交付': { item: 'broken_arrow' },
  '尚未持有断箭': {},
  '未持有狱卒钥匙': {},
  '未读第一柱': { item: 'jailer_key' },
  '已读完三柱': { item: 'jailer_key', ...pillars },
  '已读 1 柱': { item: 'jailer_key', m3_pillar_reads: [1] },
  '已读 2 柱': { item: 'jailer_key', m3_pillar_reads: [1, 2] },
  '尚未完成 · 已交还婚戒或梳子': { comb_given: true },
  '尚未完成 · 尚未交还旧物': {},
  '三柱尚未读完 · 已接 0 段': {},
  '三柱尚未读完 · 已接 1 段': { m3_pillar_reads: [1] },
  '三柱尚未读完 · 已接 2 段': { m3_pillar_reads: [1, 2] },
  '三柱已读完 · 尚未通过': pillars,
  '已通过 · 囚徒路线已完成': { ...pillars, done: true, done_m3_prisoner: true },
  '已通过 · 囚徒路线尚未完成': { ...pillars, done: true },
  '尚未完成 · 囚徒路线已完成': { done_m3_prisoner: true },
  '尚未完成 · 囚徒路线尚未完成': {},
  '已完成 · 石碑路线已完成': { done: true, m3_tablet_done: true },
  '已完成 · 石碑路线尚未完成': { done: true },
  '两翼都已点亮': { ...wings, done: true },
  '仅本翼已点亮': { done: true },
  '两翼已点亮 · 核心尚未完成': wings,
  '两翼尚未全部点亮': {},
  '持有圣所徽记': { item: 'sanctuary_seal' },
  '尚未持有圣所徽记': {},
  '通用问路兜底': {},
};

function askRoute(id, title) {
  assert.ok(questions[title], '缺少问路条件：' + title);
  const { ask = '请指条路。', done, item, ...flags } = questions[title];
  const d = reset(id);
  Object.assign(d.flags, flags);
  if (done) d.flags['done_' + id] = true;
  if (title === '仅本翼已点亮') d.flags[id + '_lit'] = true;
  if (item) SD.state.addItem(item);
  return SD.journal.ask(id, ask);
}

function bubble(id) {
  const d = reset(id);
  if (id === 'm2_elder') d.flags.rounds_m2_elder = 1;
  return SD.world.getBubbleSpeech({ id });
}

let id, title, section;
const counts = { base: 0, route: 0, bubble: 0, fallback: 0 };
const points = new Set();
for (const [index, line] of lines.entries()) {
  if (line.startsWith('### ')) {
    id = line.split('\x60')[1];
    section = 'base';
  }
  const heading = line.match(/^\*\*([^*]+)\*\*/);
  if (heading) {
    title = heading[1];
    if (title.startsWith('game3.0 新增 · 问路')) section = 'route';
    if (title.startsWith('game3.0 新增 · 靠近')) section = 'bubble';
    if (title.startsWith('AI ')) section = 'base';
    if (title === '通用问路兜底') section = 'fallback';
  }
  if (!line.startsWith('>')) continue;
  const expected = line.replace(/^(>\s*)+/, '').trim();
  let got;
  if (section === 'fallback') got = askRoute('m1_groom', title);
  else if (section === 'route') got = askRoute(id, title);
  else if (section === 'bubble') got = bubble(id);
  else got = actual(id, title);
  if (got !== expected) console.error(file, index + 1, id, title);
  assert.equal(got, expected);
  if (id) points.add(id);
  counts[section]++;
}
assert.equal(points.size, 37);
assert.deepEqual(counts, { base: 489, route: 61, bubble: 6, fallback: 1 });
const count = Object.values(counts).reduce((sum, n) => sum + n, 0);
console.log(points.size + ' 个点位，' + count + ' 条文本核对通过。');
