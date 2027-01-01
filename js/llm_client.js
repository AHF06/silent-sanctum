/* 《寂静之所》 — 浏览器侧大模型 API 配置与 NPC 拟人台词请求
 * 配置仅存于当前浏览器 localStorage，不写服务器磁盘；请求只发给本地 server.js 代理转发。
 * 有语义考验的 NPC 在判意时一并生成台词；复访单独请求角色台词。
 */
(function (SD) {
  'use strict';
  const KEY = 'ymyj_llm_api_v1';
  const PRESETS = {
    deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
    openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    custom: { label: '自定义（OpenAI 兼容）', baseUrl: '', model: '' },
  };

  function loadConfig() {
    try {
      const raw = localStorage.getItem(KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (_) { return {}; }
  }
  function saveConfig(cfg) {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {}
  }
  function clearConfig() {
    try { localStorage.removeItem(KEY); } catch (_) {}
  }
  function apiPayload() {
    const c = loadConfig();
    const apiKey = String(c.apiKey || '').trim();
    if (!apiKey) return null;
    return {
      apiKey,
      baseUrl: String(c.baseUrl || '').trim(),
      model: String(c.model || '').trim(),
    };
  }
  function npcEnabled() {
    return loadConfig().npcReply !== false;
  }

  const META_RE = /(作为(一名|一个)?(AI|人工智能|语言模型)|人工智能助手|语言模型|系统提示|提示词|system\s*prompt|prompt词|JSON|json格式|宽容度|L[123]\b|reasonCode|pass\s*[:=]|判定结果|判定通过|判定失败|正确答案|标准答案|我不知道怎么回答|无法满足您的要求)/i;

  function cleanReply(text) {
    let s = String(text || '').trim();
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    if (s.startsWith('{')) {
      try { const j = JSON.parse(s); s = String(j.reply || ''); } catch (_) {}
    }
    s = s.replace(/^(?:回复|台词|回答|NPC(?:台词)?|角色台词|回应)\s*[：:]\s*/, '');
    if (!s.startsWith('「') && !s.startsWith('「')) {
      s = s.replace(/^[「『"]?[一-龥A-Za-z·]{2,9}[」』"]?\s*[：:]\s*(?=\S)/, '');
    }
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > 180) s = s.slice(0, 178).replace(/[^，。！？…」]*$/, '');
    return s;
  }

  function validReply(s) {
    return typeof s === 'string' && s.length >= 4 && s.length <= 200 && !META_RE.test(s);
  }

  async function npcReply(payload, timeoutMs = 9500) {
    const api = apiPayload();
    if (!npcEnabled() || (typeof location !== 'undefined' && location.protocol === 'file:')) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch('/api/npc-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(api ? { ...payload, api } : payload),
        signal: ctrl.signal,
      });
      if (!r.ok) return null;
      const j = await r.json();
      if (!j || j.fallback || typeof j.reply !== 'string') return null;
      const reply = cleanReply(j.reply);
      if (!validReply(reply)) return null;
      return { reply, emotion: typeof j.emotion === 'string' ? j.emotion.slice(0, 12) : '' };
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function modelTurn(turn) {
    if (typeof location !== 'undefined' && location.protocol === 'file:') {
      return { error: '请通过「启动寂静之所.bat」打开游戏，再使用大模型对话。' };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 18000);
    try {
      const api = apiPayload();
      const response = await fetch('/api/model-turn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ api, turn }),
      });
      const answer = await response.json();
      if (answer.error === 'no_api_key') return { error: '尚未配置模型 Key，请在设置中检查模型配置。' };
      if (response.ok && typeof answer.action === 'string' && Object.hasOwn(turn.actions, answer.action) && validReply(answer.reply)) return answer;
    } catch (_) {
      // 在线模式的失败由游戏显示。不要将输入交给离线规则。
    } finally {
      clearTimeout(timer);
    }
    return { error: '大模型暂时没有给出可用回应，请重试。' };
  }

  SD.llmClient = {
    KEY, PRESETS, loadConfig, saveConfig, clearConfig, apiPayload, npcEnabled, cleanReply, validReply, npcReply, modelTurn,
  };
})(window.SD);
