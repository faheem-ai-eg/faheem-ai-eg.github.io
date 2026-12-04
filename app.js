/* فهيم AI - static PWA. No server of our own. Only network call: Google Gemini API (user's own key). */
'use strict';

/* gemini-2.5-flash was retired on 2026-12-01 (Google routes it to gemini-3.5-flash-lite). We call the replacement directly. */
const MODELS = [['gemini-3.5-flash-lite', 'الأسرع والأخف (الافتراضي)'], ['gemini-3.6-flash', 'أذكى شوية'], ['gemini-3.8-flash', 'الأذكى وأبطأ']];
const getModel = () => { try { const m = localStorage.getItem('faheem.model'); return MODELS.some(x => x[0] === m) ? m : MODELS[0][0]; } catch { return MODELS[0][0]; } };
const apiUrl = () => `https://generativelanguage.googleapis.com/v1beta/models/${getModel()}:generateContent`;
const KEY_STORE = 'faheem.key';
const THEME_STORE = 'faheem.theme';
const CHUNK_CHARS = 16000;
const MAX_CHUNKS = 15;
const ALL_IN_CONTEXT_CHARS = 100000;

/* ---------------- utils ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const LATIN = /[A-Za-z][A-Za-z0-9'’()\/+\-½±%.,:;= ]*[A-Za-z0-9)%½]|[A-Za-z]/g;
function latin(raw) {
  let out = '', last = 0, m;
  LATIN.lastIndex = 0;
  while ((m = LATIN.exec(raw))) {
    out += esc(raw.slice(last, m.index)) + '<span class="en">' + esc(m[0]) + '</span>';
    last = LATIN.lastIndex;
  }
  return out + esc(raw.slice(last));
}
/* plain text (from AI) -> safe HTML. Fixes number ranges that flip in RTL, isolates English terms. */
function rich(s) {
  s = String(s ?? '');
  s = s.replace(/(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)(?=\s*[\u0600-\u06FF])/g, '$1 لـ $2');
  return latin(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}
const R = (lec, s) => (lec && lec.html ? String(s ?? '') : rich(s));
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  cards: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="14" rx="2.5"/><path d="M8 3h10a3 3 0 0 1 3 3v10"/></svg>',
  quiz: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'
};

/* ---------------- storage (IndexedDB) ---------------- */
let dbp;
function db() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('faheem', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('lectures', { keyPath: 'id' }); d.createObjectStore('meta'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
function tx(store, mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode); let out;
    out = fn(t.objectStore(store));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}
const dbAll = () => tx('lectures', 'readonly', s => s.getAll());
const dbPut = l => tx('lectures', 'readwrite', s => s.put(l));
const dbDel = id => tx('lectures', 'readwrite', s => s.delete(id));
const metaGet = k => tx('meta', 'readonly', s => s.get(k));
const metaSet = (k, v) => tx('meta', 'readwrite', s => s.put(v, k));

/* ---------------- settings ---------------- */
const getKey = () => { try { return (localStorage.getItem(KEY_STORE) || '').trim(); } catch { return ''; } };
/* Pull a clean key out of whatever was pasted (a bare key, or the whole curl quickstart from Google's dialog). */
function extractKey(raw) {
  let t = String(raw || '').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
  const pats = [/x-goog-api-key\s*:\s*["'`]?([A-Za-z0-9._\-]{20,})/i, /[?&]key=([A-Za-z0-9._\-]{20,})/, /(AIza[0-9A-Za-z_\-]{35})/, /(AQ\.[0-9A-Za-z_\-.]{20,})/];
  for (const p of pats) { const m = t.match(p); if (m) return m[1]; }
  t = t.replace(/\bcurl\b/gi, ' ').replace(/https?:\/\/\S+/gi, ' ').replace(/x-goog-api-key\s*:?/gi, ' ').replace(/\bkey=/gi, ' ').replace(/["'`\s\\]+/g, '');
  return /^[A-Za-z0-9._\-]{20,200}$/.test(t) ? t : '';
}
const maskKey = k => (k.length > 12 ? k.slice(0, 6) + '...' + k.slice(-4) : k.slice(0, 3) + '...') + ' (' + k.length + ' حرف)';
const setKey = k => localStorage.setItem(KEY_STORE, k);
const clearKey = () => localStorage.removeItem(KEY_STORE);
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'light' ? '#f1f8f7' : '#071413';
}
const theme = () => { try { return localStorage.getItem(THEME_STORE) || 'dark'; } catch { return 'dark'; } };

/* ---------------- Gemini ---------------- */
class AppErr extends Error { constructor(kind, extra = {}) { super(kind); this.kind = kind; Object.assign(this, extra); } }
const ERR_MSG = {
  nokey: 'مفيش مفتاح Gemini. ادخل على الإعدادات والصق المفتاح الأول.',
  badkey: 'المفتاح مش مقبول من Google. اتأكد إنك نسخته كله من aistudio.google.com/apikey من غير مسافات، أو اعمل مفتاح جديد.',
  forbidden: 'Google رفضت الطلب (صلاحية أو بلد مش مدعوم). جرّب مفتاح جديد من حساب Google تاني.',
  region: 'خدمة Gemini المجانية مش متاحة في المكان اللي انت فيه حاليًا. جرّب من شبكة تانية.',
  model: 'الموديل ده مش متاح للمفتاح ده دلوقتي. غيّره من الإعدادات.',
  daily: 'خلصت الحصة المجانية اليومية من Google. الحصة بتتجدد كل يوم (حوالي الساعة 10 الصبح بتوقيت القاهرة). المحاضرات اللي اتحفظت لسه موجودة، وتقدر تكمل بكرة.',
  rate: 'بعت طلبات كتير في دقيقة واحدة وGoogle طلبت منك تستنى شوية. دوس "حاول تاني" بعد ثواني.',
  busy: 'سيرفر Google مشغول دلوقتي. دوس "حاول تاني" بعد شوية.',
  network: 'مفيش اتصال بالنت. الإنترنت مطلوب لحظة التوليد والمدرس بس، والمحاضرات المحفوظة بتفتح من غير نت.',
  timeout: 'الطلب أخد وقت طويل وقفل. دوس "حاول تاني".',
  blocked: 'Google منعت الرد على المحتوى ده (فلتر الأمان). جرّب جزء تاني أو سؤال تاني.',
  bad: 'الـ AI رجّع نتيجة ناقصة أو مش مظبوطة. دوس "حاول تاني".',
  badreq: 'Google رفضت الطلب (ممكن الجزء كبير زيادة). دوس "حاول تاني".',
  empty: 'مقدرتش أطلع مادة كفاية من الملف ده. اتأكد إن الـ PDF فيه نص مكتوب.',
  noText: 'الـ PDF ده شكله صور (scan) ومفيهوش نص يتقرأ. محتاج ملف نصه يتحدد ويتنسخ.',
  password: 'الـ PDF ده عليه باسورد. شيل الباسورد وجرّب تاني.',
  badpdf: 'مقدرتش أفتح الملف ده. اتأكد إنه PDF سليم.',
  toolong: 'المحاضرة طويلة جدًا. قسّمها لملفين أو أكتر وارفعهم واحد واحد.',
  quota: 'اتخطيت حد الاستخدام.'
};
const errDiag = e => (e && e.diag) ? e.diag : '';
function errHtml(e) { const d = errDiag(e); return esc(errText(e)) + (d ? `<div class="mono">${esc(d)}</div>` : ''); }
const errText = e => (e && ERR_MSG[e.kind]) || 'حصل خطأ غير متوقع: ' + (e && e.message ? String(e.message).slice(0, 140) : '') ;
function mapError(status, data) {
  const msg = (data && data.error && data.error.message) || '';
  const details = (data && data.error && data.error.details) || [];
  const reason = (details.find(d => d.reason) || {}).reason || '';
  const m = mapError0(status, data, msg, details);
  m.diag = `HTTP ${status} | ${(data && data.error && data.error.status) || '-'}${reason ? ' | ' + reason : ''} | ${msg.slice(0, 300) || '(بدون رسالة)'} | model: ${getModel()}`;
  return m;
}
function mapError0(status, data, msg, details) {
  if (status === 400) return new AppErr(details.some(d => d.reason === 'API_KEY_INVALID') || /API key not valid/i.test(msg) ? 'badkey' : 'badreq', { status });
  if (status === 401) return new AppErr('badkey', { status });
  if (status === 403) return new AppErr(/location/i.test(msg) ? 'region' : 'forbidden', { status });
  if (status === 404) return new AppErr('model', { status });
  if (status === 429) {
    let secs = 0;
    for (const d of details) if (d.retryDelay) secs = Math.max(secs, parseFloat(d.retryDelay) || 0);
    const m2 = msg.match(/retry in ([\d.]+)s/i); if (m2) secs = Math.max(secs, parseFloat(m2[1]));
    const daily = /PerDay/i.test(JSON.stringify(details)) || /per day|daily/i.test(msg);
    return new AppErr(daily ? 'daily' : 'rate', { status, retryAfter: Math.ceil(secs) });
  }
  if (status >= 500) return new AppErr('busy', { status });
  return new AppErr('badreq', { status });
}
async function geminiCall(body, timeoutMs = 150000, mode) {
  const key = extractKey(getKey());
  if (!key) throw new AppErr('nokey');
  mode = mode || (localStorage.getItem('faheem.keymode') === 'query' ? 'query' : 'header');
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), timeoutMs);
  let res;
  try {
    const url = mode === 'query' ? apiUrl() + '?key=' + encodeURIComponent(key) : apiUrl();
    const headers = { 'content-type': 'application/json' }; if (mode !== 'query') headers['x-goog-api-key'] = key;
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
  } catch (e) {
    throw new AppErr(e && e.name === 'AbortError' ? 'timeout' : 'network', { diag: 'fetch: ' + (e && (e.name + ': ' + e.message)) });
  } finally { clearTimeout(to); }
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok && res.status === 400 && body.generationConfig && body.generationConfig.thinkingConfig && /think/i.test(JSON.stringify(data))) {
    const b2 = JSON.parse(JSON.stringify(body)); delete b2.generationConfig.thinkingConfig; return geminiCall(b2, timeoutMs, mode);
  }
  if (!res.ok) {
    const err = mapError(res.status, data);
    if (err.kind === 'badkey' && mode === 'header') { // retry once with the key in the URL, in case the header form is the problem
      try { const r = await geminiCall(body, timeoutMs, 'query'); localStorage.setItem('faheem.keymode', 'query'); return r; }
      catch (e2) { if (e2.kind !== 'badkey') throw e2; err.diag += ' | (جرّبت المفتاح في الهيدر وفي الرابط، الاتنين اترفضوا)'; }
    }
    throw err;
  }
  if (data && data.promptFeedback && data.promptFeedback.blockReason) throw new AppErr('blocked', { diag: 'blockReason: ' + data.promptFeedback.blockReason });
  const cand = data && data.candidates && data.candidates[0];
  const text = cand && cand.content && cand.content.parts ? cand.content.parts.map(p => p.text || '').join('') : '';
  if (!text.trim()) throw new AppErr(cand && cand.finishReason === 'SAFETY' ? 'blocked' : 'bad', { diag: 'finishReason: ' + (cand && cand.finishReason) + ' | ' + JSON.stringify(data).slice(0, 200) });
  return { text, finish: cand.finishReason };
}
function parseJSON(t) {
  t = t.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { throw new AppErr('bad', { diag: 'JSON parse failed: ' + t.slice(0, 160) }); }
}

/* ---------------- PDF -> text ---------------- */
function cleanText(s) {
  return s.replace(/[\uFB50-\uFDFF\uFE70-\uFEFF]+/g, m => m.normalize('NFKC'))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
async function extractPdf(file, onPage) {
  let pdfjs;
  try {
    pdfjs = await import('./lib/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.mjs', import.meta.url).href;
  } catch { throw new AppErr('badpdf'); }
  let doc;
  try {
    const buf = await file.arrayBuffer();
    doc = await pdfjs.getDocument({ data: buf, isEvalSupported: false, useSystemFonts: true }).promise;
  } catch (e) {
    throw new AppErr(e && e.name === 'PasswordException' ? 'password' : 'badpdf');
  }
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let s = '';
    for (const it of tc.items) { if (typeof it.str === 'string') s += it.str + (it.hasEOL ? '\n' : ' '); }
    pages.push(cleanText(s));
    page.cleanup();
    onPage(p, doc.numPages);
    if (p % 4 === 0) await sleep(0);
  }
  try { await doc.destroy(); } catch { /* ignore */ }
  return pages;
}
function makeChunks(pages) {
  const total = pages.reduce((a, p) => a + p.length, 0);
  const size = Math.max(CHUNK_CHARS, Math.ceil(total / MAX_CHUNKS));
  if (size > 45000) throw new AppErr('toolong');
  const chunks = []; let cur = null;
  pages.forEach((txt, i) => {
    if (txt.length < 15) return;
    const block = `[Page ${i + 1}]\n${txt}\n\n`;
    if (cur && cur.text.length + block.length > size) { chunks.push(cur); cur = null; }
    if (!cur) cur = { text: '', first: i + 1, last: i + 1 };
    cur.text += block; cur.last = i + 1;
  });
  if (cur) chunks.push(cur);
  return chunks;
}

/* ---------------- generation ---------------- */
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' }, subtitle: { type: 'STRING' },
    sections: { type: 'ARRAY', items: { type: 'OBJECT', properties: { h: { type: 'STRING' }, items: { type: 'ARRAY', items: { type: 'STRING' } }, pages: { type: 'ARRAY', items: { type: 'INTEGER' } } }, required: ['h', 'items'] } },
    cards: { type: 'ARRAY', items: { type: 'OBJECT', properties: { q: { type: 'STRING' }, a: { type: 'STRING' }, page: { type: 'INTEGER' } }, required: ['q', 'a'] } },
    questions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { q: { type: 'STRING' }, o: { type: 'ARRAY', items: { type: 'STRING' } }, c: { type: 'INTEGER' }, e: { type: 'STRING' }, page: { type: 'INTEGER' } }, required: ['q', 'o', 'c', 'e'] } }
  },
  required: ['title', 'sections', 'cards', 'questions']
};
function buildPrompt(chunk, n) {
  const r = chunk.text.length / CHUNK_CHARS;
  const nSec = clamp(Math.round(1 + r * 4), 2, 6), nCards = clamp(Math.round(r * 8), 4, 12), nQ = clamp(Math.round(r * 5), 3, 7);
  return `You are a study assistant for a pharmacy/medical university student. Build study material ONLY from the lecture text below.

HARD RULES:
- Use ONLY information that is written in the lecture text. Never add outside facts, numbers, drug names or examples. If a point is unclear, skip it.
- Write explanations in Egyptian Arabic colloquial (عامية مصرية بسيطة). Keep every scientific, drug, anatomy and technical term in English exactly as the lecture writes it.
- NEVER write a numeric range with a hyphen or dash (it breaks in right-to-left text). Write "من 4 لـ 5" or "4 لـ 5" instead.
- Every bullet and answer is short and self-contained: one or two sentences.
- "page" / "pages" = the number from the [Page N] marker where the information appears.
- Do not use markdown except **bold** for key terms.

PRODUCE (JSON only):
- title: the lecture's own title in English. subtitle: a short Arabic description.
- sections: about ${nSec} summary sections. Each has h (short heading), items (3 to 7 bullets), pages (page numbers).
- cards: about ${nCards} flashcards. q = a clear question or term, a = the answer from the lecture, page.
- questions: about ${nQ} multiple-choice questions. Exactly 4 options in o, exactly one correct, c = index 0 to 3 of the correct option, plausible wrong options built from other concepts in the lecture, e = explanation of why, based on what the lecture says, page.

This is part ${n.i} of ${n.total} of the lecture (pages ${chunk.first} to ${chunk.last}).

LECTURE TEXT:
${chunk.text}`;
}
function cleanStr(s, max = 2000) { return typeof s === 'string' ? s.trim().slice(0, max) : ''; }
function cleanResult(r, maxPage) {
  const pg = p => (Number.isInteger(p) && p >= 1 && p <= maxPage ? p : undefined);
  const out = { title: cleanStr(r.title, 200), subtitle: cleanStr(r.subtitle, 300), sections: [], cards: [], quiz: [] };
  for (const s of Array.isArray(r.sections) ? r.sections : []) {
    const h = cleanStr(s && s.h, 200); const items = (Array.isArray(s && s.items) ? s.items : []).map(x => cleanStr(x)).filter(Boolean);
    if (!h || !items.length) continue;
    const pages = (Array.isArray(s.pages) ? s.pages : []).map(pg).filter(Boolean);
    out.sections.push({ h, items, pages: pages.length ? [Math.min(...pages), Math.max(...pages)] : undefined });
  }
  for (const c of Array.isArray(r.cards) ? r.cards : []) {
    const q = cleanStr(c && c.q), a = cleanStr(c && c.a);
    if (q && a) out.cards.push({ q, a, page: pg(c.page) });
  }
  for (const q of Array.isArray(r.questions) ? r.questions : []) {
    const text = cleanStr(q && q.q); const o = (Array.isArray(q && q.o) ? q.o : []).map(x => cleanStr(x, 500));
    const e = cleanStr(q && q.e);
    if (!text || o.length !== 4 || o.some(x => !x) || new Set(o).size !== 4 || !Number.isInteger(q.c) || q.c < 0 || q.c > 3 || !e) continue;
    // shuffle options so the right answer is not always in the same slot
    const idx = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    out.quiz.push({ q: text, o: idx.map(i => o[i]), c: idx.indexOf(q.c), e, page: pg(q.page) });
  }
  return out;
}
async function genChunk(chunk, n, maxPage) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: buildPrompt(chunk, n) }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, maxOutputTokens: 16384, thinkingConfig: { thinkingLevel: 'low' } }
  };
  const { text } = await geminiCall(body);
  const r = cleanResult(parseJSON(text), maxPage);
  if (r.sections.length + r.cards.length + r.quiz.length < 3) throw new AppErr('bad');
  return r;
}

/* ---------------- add-lecture job ---------------- */
let JOB = null;
const route = () => location.hash.replace(/^#\/?/, '').split('/');
function drawAdd() { const r = route(); if (r[0] === 'add') view(); }
async function startJob(file, name) {
  JOB = { status: 'reading', file: file.name, name, page: 0, pages: 0, total: 0, results: [], chunks: [], err: null, retries: 0, wait: 0, t0: 0, pageTexts: null, cancelled: false };
  view();
  try {
    const pages = await extractPdf(file, (p, n) => { JOB.page = p; JOB.pages = n; if (p % 3 === 0 || p === n) drawAdd(); });
    if (JOB.cancelled) return;
    if (pages.reduce((a, p) => a + p.length, 0) < 200) throw new AppErr('noText');
    JOB.pageTexts = pages; JOB.chunks = makeChunks(pages); JOB.total = JOB.chunks.length;
    if (!JOB.total) throw new AppErr('noText');
  } catch (e) { JOB.status = 'fatal'; JOB.err = e instanceof AppErr ? e : new AppErr('badpdf'); drawAdd(); return; }
  runJob();
}
async function runJob() {
  if (!JOB || JOB.status === 'running') return;
  JOB.status = 'running'; JOB.err = null; drawAdd();
  const tick = setInterval(() => { if (JOB && JOB.status === 'running') drawAdd(); }, 1000);
  try {
    while (JOB.results.length < JOB.total) {
      if (JOB.cancelled) return;
      const i = JOB.results.length; JOB.t0 = Date.now(); drawAdd();
      try {
        JOB.results.push(await genChunk(JOB.chunks[i], { i: i + 1, total: JOB.total }, JOB.pageTexts.length));
        JOB.retries = 0;
      } catch (e) {
        const err = e instanceof AppErr ? e : new AppErr('bad');
        const auto = (err.kind === 'rate' && (err.retryAfter || 30) <= 70) || err.kind === 'busy' || err.kind === 'bad' || err.kind === 'timeout';
        if (auto && JOB.retries < 3 && !JOB.cancelled) {
          JOB.retries++;
          const secs = err.kind === 'rate' ? (err.retryAfter || 30) + 2 : err.kind === 'busy' ? 10 : 3;
          for (let s = secs; s > 0 && !JOB.cancelled; s--) { JOB.wait = s; JOB.waitKind = err.kind; drawAdd(); await sleep(1000); }
          JOB.wait = 0; continue;
        }
        JOB.status = 'error'; JOB.err = err; JOB.wait = 0; drawAdd(); return;
      }
    }
    await finishJob();
  } finally { clearInterval(tick); }
}
async function finishJob() {
  const secs = [], cards = [], quiz = []; const seen = new Set();
  let title = '', subtitle = '';
  for (const r of JOB.results) {
    title = title || r.title; subtitle = subtitle || r.subtitle;
    secs.push(...r.sections);
    for (const c of r.cards) { const k = c.q.toLowerCase(); if (!seen.has(k)) { seen.add(k); cards.push(c); } }
    quiz.push(...r.quiz);
  }
  if (secs.length < 1 || cards.length < 3 || quiz.length < 3) { JOB.status = 'error'; JOB.err = new AppErr('empty'); drawAdd(); return; }
  const lec = {
    id: uid(), title: JOB.name || title || JOB.file, subtitle: subtitle || title, source: JOB.file, createdAt: Date.now(), html: false, pageLabel: 'صفحة',
    minutes: Math.max(3, Math.ceil(quiz.length * 0.5)), summary: secs, cards, quiz, pages: JOB.pageTexts, best: null
  };
  try { await dbPut(lec); } catch (e) { JOB.status = 'error'; JOB.err = new AppErr('storage'); ERR_MSG.storage = 'مقدرتش أحفظ المحاضرة على الجهاز (المساحة ممتلية أو المتصفح مانع التخزين). امسح محاضرات قديمة وجرّب تاني.'; drawAdd(); return; }
  S.lectures = await dbAll(); S.last = lec.id;
  JOB.status = 'done'; JOB.lecId = lec.id; JOB.counts = { s: secs.length, c: cards.length, q: quiz.length };
  drawAdd();
}

/* ---------------- state ---------------- */
const S = { lectures: [], last: null, deferred: null };
const FC = {}; const QZ = {};
let timerId = null;
let CHAT = [];
let chatBusy = false;
let chatScope = 'all';
const byId = id => S.lectures.find(l => l.id === id);
const curLec = () => byId(S.last) || [...S.lectures].sort((a, b) => b.createdAt - a.createdAt)[0];
const fmtDate = t => new Date(t).toLocaleDateString('en-GB');
function pgChip(lec, p) {
  if (!p) return '';
  const lab = lec.pageLabel || 'صفحة';
  return `<span class="src">${lab} ${Array.isArray(p) ? (p[0] === p[1] ? p[0] : p[0] + ' لـ ' + p[1]) : p}</span>`;
}

/* ---------------- views ---------------- */
function shell(title, sub, inner, tab, extra = '') {
  const lightNow = document.documentElement.dataset.theme === 'light';
  const t = (id, label, ic, on) => `<button class="tab ${on ? 'on' : ''}" data-go="${id}" aria-label="${label}">${ic}<span>${label}</span></button>`;
  return `<header class="top">
    <div class="brand"><div class="logo">ف</div><div style="min-width:0"><h1>${title}</h1><small>${sub}</small></div></div>
    <button class="ib" id="themeBtn" aria-label="تبديل الوضع">${lightNow ? ICON.moon : ICON.sun}</button>
    <button class="ib" data-go="settings" aria-label="الإعدادات">${ICON.gear}</button>
  </header>
  <main class="view">${inner}</main>${extra}
  <nav class="tabs"><div class="tabs-in">
    ${t('library', 'المكتبة', ICON.home, tab === 'library')}
    ${t('summary', 'ملخص', ICON.list, tab === 'summary')}
    ${t('cards', 'فلاش كاردز', ICON.cards, tab === 'cards')}
    ${t('quiz', 'امتحان', ICON.quiz, tab === 'quiz')}
    ${t('tutor', 'المدرس', ICON.chat, tab === 'tutor')}
  </div></nav>`;
}
function keyBanner() {
  if (getKey()) return '';
  return `<div class="note warn"><b>مفيش مفتاح Gemini لسه.</b> المفتاح ده هو اللي بيخلي الـ AI يلخّص ويطلع الكروت والامتحان ويرد عليك في المدرس. من غيره تقدر تفتح المحاضرات المحفوظة وتذاكر منها عادي، بس مش هتقدر تضيف محاضرة جديدة ولا تسأل المدرس. المفتاح مجاني ومش محتاج كارت. <a href="#/settings" style="color:var(--accent);font-weight:700">حطه من هنا</a></div>`;
}
function installBanner() {
  if (localStorage.getItem('faheem.noinstall')) return '';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (S.deferred) return `<div class="card install"><p>ثبّت فهيم AI على موبايلك وافتحه زي أي أبلكيشن، حتى من غير نت.</p><button class="btn primary" id="installBtn">تثبيت</button><button class="ib" id="noInstall" aria-label="إخفاء">×</button></div>`;
  if (ios) return `<div class="card install"><p>عشان تثبّته: اضغط زر المشاركة <span class="kbd">Share</span> في Safari، وبعدين <span class="kbd">Add to Home Screen</span>.</p><button class="ib" id="noInstall" aria-label="إخفاء">×</button></div>`;
  return '';
}
function viewLibrary() {
  const ls = [...S.lectures].sort((a, b) => b.createdAt - a.createdAt);
  const list = ls.length ? ls.map(l => `<article class="card lib" data-open="${l.id}" role="button" tabindex="0">
      <div class="libhead"><div style="min-width:0"><p class="t">${esc(l.title)}</p><p class="s">${l.html ? esc(l.subtitle || '') : esc(l.subtitle || '')}</p></div>
      <button class="x" data-del="${l.id}" aria-label="مسح المحاضرة">${ICON.trash}</button></div>
      <div class="meta"><span class="chip">${l.summary.length} قسم ملخص</span><span class="chip">${l.cards.length} فلاش كارد</span><span class="chip">${l.quiz.length} سؤال</span>${l.best != null ? `<span class="chip">أحسن نتيجة: ${l.best} من ${l.quiz.length}</span>` : ''}<span class="chip">${fmtDate(l.createdAt)}</span></div></article>`).join('')
    : `<div class="empty">مفيش محاضرات. دوس "إضافة محاضرة" وابدأ.</div>`;
  return `<div class="hero"><h2>ذاكر بذكاء، ودرجاتك في السليم</h2><p>ارفع PDF المحاضرة والـ AI يطلع لك الملخص والفلاش كاردز والامتحان، وتسأل المدرس عن أي حاجة فيها.</p></div>
  ${installBanner()}${keyBanner()}
  <div class="row"><button class="btn primary" data-go="add">${ICON.plus} إضافة محاضرة</button></div>
  <div style="margin-top:8px">${list}</div>`;
}
function viewAdd() {
  const J = JOB;
  if (!J || J.status === 'idle') {
    if (!getKey()) return `<div class="hero"><h2>إضافة محاضرة</h2></div>${keyBanner()}<div class="row"><button class="btn primary" data-go="settings">حط المفتاح الأول</button></div>`;
    return `<div class="hero"><h2>إضافة محاضرة</h2><p>اختار ملف PDF من الموبايل. الاستخراج بيحصل على جهازك، والنص بس بيتبعت لـ Google عشان الـ AI يلخّصه.</p></div>
    <label class="file" id="pick"><input type="file" id="pdf" accept="application/pdf,.pdf"><b>اختار ملف PDF</b><span class="muted small">محاضرة واحدة في المرة</span></label>
    <label class="f" for="nm">اسم المحاضرة (اختياري)</label><input class="in" id="nm" placeholder="مثلًا: Pharmacology Lecture 3">
    <div class="note">المحاضرة الطويلة بتتقسم لأجزاء، وكل جزء بياخد حوالي نص دقيقة. الحصة المجانية من Google محدودة في اليوم.</div>`;
  }
  const steps = (r, g, f) => `<ul class="steps"><li class="${r}"><span class="dot">${r === 'done' ? '✓' : ''}</span>قراءة الـ PDF واستخراج النص${J.pages ? ` (${J.page} من ${J.pages})` : ''}</li>
    <li class="${g}"><span class="dot">${g === 'done' ? '✓' : ''}</span>الـ AI بيكتب الملخص والكروت والامتحان${J.total ? ` (جزء ${Math.min(J.results.length + 1, J.total)} من ${J.total})` : ''}</li>
    <li class="${f}"><span class="dot">${f === 'done' ? '✓' : ''}</span>حفظ المحاضرة على جهازك</li></ul>`;
  const name = `<h3>${esc(J.name || J.file)}</h3>`;
  if (J.status === 'reading') {
    const pct = J.pages ? Math.round(J.page / J.pages * 12) : 2;
    return `<div class="card">${name}<div class="bar"><i style="width:${pct}%"></i></div>${steps('on', '', '')}</div>`;
  }
  if (J.status === 'running') {
    const pct = 12 + Math.round(J.results.length / J.total * 84);
    const el = J.t0 ? Math.round((Date.now() - J.t0) / 1000) : 0;
    const line = J.wait ? `Google طلبت استنى. هحاول تاني بعد ${J.wait} ثانية (محاولة ${J.retries} من 3)` : `بيشتغل على الجزء ${J.results.length + 1} من ${J.total}... ${el} ثانية`;
    return `<div class="card">${name}<div class="bar"><i style="width:${pct}%"></i></div><p class="muted small" style="margin:0">${line}</p>${steps('done', 'on', '')}</div>
      <div class="note">سيب الشاشة مفتوحة لحد ما يخلص. لو خرجت من الصفحة دي التوليد بيكمل طول ما التطبيق مفتوح.</div>
      <div class="row"><button class="btn ghost" id="cancelJob">إلغاء</button></div>`;
  }
  if (J.status === 'error' || J.status === 'fatal') {
    const fatal = J.status === 'fatal';
    const needKey = J.err && ['nokey', 'badkey'].includes(J.err.kind);
    return `<div class="card">${name}<div class="bar"><i style="width:${12 + Math.round(J.results.length / Math.max(J.total, 1) * 84)}%"></i></div>
      <div class="note bad"><b>مكملش.</b> ${errHtml(J.err)}</div>
      ${J.results.length ? `<p class="muted small">الأجزاء اللي خلصت (${J.results.length} من ${J.total}) محفوظة مؤقتًا ومش هتتعاد.</p>` : ''}</div>
      <div class="row">${needKey ? `<button class="btn primary" data-go="settings">افتح الإعدادات</button>` : fatal ? '' : `<button class="btn primary" id="retryJob">حاول تاني</button>`}<button class="btn" id="cancelJob">${fatal ? 'رجوع' : 'إلغاء'}</button></div>`;
  }
  if (J.status === 'done') {
    return `<div class="card">${name}<div class="bar"><i style="width:100%"></i></div>${steps('done', 'done', 'done')}
      <div class="note ok"><b>خلصت وإتحفظت.</b> ${J.counts.s} قسم ملخص، ${J.counts.c} فلاش كارد، ${J.counts.q} سؤال.</div></div>
      <div class="row"><button class="btn primary" data-go="lec/${J.lecId}/summary">افتح المحاضرة</button><button class="btn" id="cancelJob">محاضرة تانية</button></div>`;
  }
  return '';
}
function lecHeader(lec) { return `<div class="hero"><h2>${esc(lec.title)}</h2><p>${esc(lec.subtitle || '')}</p></div>`; }
function viewSummary(lec) {
  const secs = lec.summary.map((s, i) => `<section class="card"><h2><span class="num">${i + 1}</span><span>${R(lec, s.h)}</span></h2>
    <ul>${s.items.map(x => `<li>${R(lec, x)}</li>`).join('')}</ul>${s.eq ? `<div class="eq">${esc(s.eq)}</div>` : ''}${pgChip(lec, s.pages)}</section>`).join('');
  return `${lecHeader(lec)}<div><span class="chip">المصدر: ${esc(lec.source || '')}</span></div>${secs}`;
}
function fcState(lec) { return FC[lec.id] || (FC[lec.id] = { i: 0, order: lec.cards.map((_, i) => i) }); }
function viewCards(lec) {
  const st = fcState(lec); const n = lec.cards.length; const c = lec.cards[st.order[st.i]];
  return `${lecHeader(lec)}<div class="fc-meta"><span>كارت ${st.i + 1} من ${n}</span><span>اضغط على الكارت عشان تقلبه</span></div>
  <div class="bar"><i style="width:${(st.i + 1) / n * 100}%"></i></div>
  <div class="fc-wrap"><div class="fc" id="fc"><div class="face front"><span class="wm">${st.i + 1}</span><span class="tag">اسأل نفسك</span><div class="q">${R(lec, c.q)}</div></div>
  <div class="face back"><span class="tag">الإجابة</span><div class="a">${R(lec, c.a)}</div>${pgChip(lec, c.page)}</div></div></div>
  <div class="row"><button class="btn sq" id="prevC" aria-label="السابق">${ICON.prev}</button><button class="btn primary" id="flipC">اقلب الكارت</button><button class="btn sq" id="nextC" aria-label="التالي">${ICON.next}</button></div>
  <div class="row"><button class="btn ghost" id="shufC">${ICON.shuffle} اخلط الكروت</button></div>`;
}
const LET = ['أ', 'ب', 'ج', 'د'];
function viewQuiz(lec) {
  const q = QZ[lec.id];
  const n = lec.quiz.length;
  if (!q) {
    return `${lecHeader(lec)}<div class="card center"><h2 style="justify-content:center">امتحان بوقت</h2><p class="muted">${n} سؤال في ${lec.minutes} دقايق. بعد كل سؤال بتشوف الإجابة الصح مع الشرح، وفي الآخر النتيجة.</p>
    ${lec.best != null ? `<p class="muted small">أحسن نتيجة قبل كده: ${lec.best} من ${n}</p>` : ''}<button class="btn primary" id="startQ">ابدأ الامتحان</button></div>`;
  }
  if (q.done) {
    const sc = lec.quiz.reduce((a, x, i) => a + (q.ans[i] === x.c ? 1 : 0), 0);
    const p = Math.round(sc / n * 100);
    const used = Math.min(lec.minutes * 60, Math.round((q.finishedAt - q.startedAt) / 1000));
    const msg = p >= 85 ? 'ممتاز، المادة متظبطة معاك.' : p >= 65 ? 'كويس، راجع الأسئلة الغلط تحت.' : 'محتاج مراجعة تانية. ارجع للملخص والكروت وجرّب تاني.';
    const rv = lec.quiz.map((x, i) => { const ok = q.ans[i] === x.c; return `<div class="rv"><div class="qq">${ok ? '✓' : '✗'} ${i + 1}. ${R(lec, x.q)}</div>
      <div class="aa">الإجابة الصح: <b>${R(lec, x.o[x.c])}</b></div>${!ok ? `<div class="aa mine">${q.ans[i] == null ? 'مجاوبتش' : 'إجابتك: ' + R(lec, x.o[q.ans[i]])}</div>` : ''}<div class="aa">${R(lec, x.e)} ${pgChip(lec, x.page)}</div></div>`; }).join('');
    return `<div class="card center"><div class="ring" style="--p:${p}%"><span>${sc}/${n}</span></div><h2 style="justify-content:center">${msg}</h2>
      <p class="muted small">الوقت المستخدم: ${Math.floor(used / 60)}:${String(used % 60).padStart(2, '0')} من ${lec.minutes}:00</p>
      <div class="row"><button class="btn primary" id="startQ">إعادة الامتحان</button></div></div><div class="card">${rv}</div>`;
  }
  const x = lec.quiz[q.i];
  const opts = x.o.map((o, j) => {
    const cls = q.sel == null ? '' : j === x.c ? 'correct' : j === q.sel ? 'wrong' : '';
    return `<button class="opt ${cls}" data-opt="${j}" ${q.sel != null ? 'disabled' : ''}><span class="k">${LET[j]}</span><span>${R(lec, o)}</span></button>`;
  }).join('');
  return `<div class="qhead"><span class="chip" style="margin:0">سؤال ${q.i + 1} من ${n}</span><span style="flex:1"></span><span class="timer" id="timer">0:00</span></div>
  <div class="bar"><i style="width:${(q.i + (q.sel != null ? 1 : 0)) / n * 100}%"></i></div>
  <div class="qtext">${R(lec, x.q)}</div><div class="opts">${opts}</div>
  ${q.sel != null ? `<div class="explain"><b>${q.sel === x.c ? 'صح ✓' : 'غلط ✗'}</b> ${R(lec, x.e)} ${pgChip(lec, x.page)}</div><div class="row"><button class="btn primary" id="nextQ">${q.i + 1 === n ? 'شوف النتيجة' : 'السؤال اللي بعده'}</button></div>` : ''}`;
}
function fmtT(s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function bindTimer(lec) {
  const q = QZ[lec.id]; if (!q || q.done) return;
  const el = $('#timer'); if (!el) return;
  const upd = () => {
    const left = Math.round((q.endsAt - Date.now()) / 1000);
    el.textContent = fmtT(left); el.classList.toggle('low', left <= 60);
    if (left <= 0) { finishQuiz(lec, true); }
  };
  upd(); timerId = setInterval(upd, 1000);
}
async function finishQuiz(lec, timeUp) {
  const q = QZ[lec.id]; if (!q || q.done) return;
  q.done = true; q.finishedAt = Date.now();
  const sc = lec.quiz.reduce((a, x, i) => a + (q.ans[i] === x.c ? 1 : 0), 0);
  if (lec.best == null || sc > lec.best) { lec.best = sc; try { await dbPut(lec); } catch { /* ignore */ } }
  if (timeUp) toast('الوقت خلص');
  view();
}
function viewSettings() {
  const k = getKey();
  return `<div class="hero"><h2>الإعدادات</h2></div>
  <div class="card"><h3>مفتاح Gemini</h3>
    <p class="muted small" style="margin-top:0">المفتاح ده هو اللي بيشغّل الـ AI: بيكتب الملخص والكروت والامتحان من PDF بتاعك، وبيرد عليك في المدرس. بيتحفظ على جهازك بس، وبيتبعت لـ Google وبس، ومبنشوفوش ولا بنبعته لأي حد تاني.</p>
    <label class="f" for="key">المفتاح</label><input class="in ltr-in" id="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="AIza..." value="${esc(k)}">
    <div class="row"><button class="btn primary" id="saveKey">حفظ</button><button class="btn" id="testKey">اختبار المفتاح</button></div>
    <div class="row"><button class="btn ghost" id="showKey">إظهار / إخفاء</button>${k ? '<button class="btn ghost danger" id="rmKey">مسح المفتاح</button>' : ''}</div>
    <div id="keyMsg"></div>
    <div class="note ok">المفتاح من aistudio.google.com/apikey مجاني ومش محتاج كارت. الحصة المجانية ليها حد يومي. لو خلصت، المحاضرات المحفوظة لسه شغالة وتكمل بكرة.</div>
    <a class="btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">افتح صفحة المفاتيح عند Google</a></div>
  <div class="card"><h3>الموديل</h3><p class="muted small" style="margin-top:0">كلهم مجانيين على الحصة المجانية من Google. الافتراضي هو الأخف والأسرع. لو عايز جودة أعلى جرّب التاني، وكل موديل ليه حصة يومية منفصلة عند Google.</p><select class="in" id="modelSel">${MODELS.map(m => `<option value="${m[0]}" ${m[0] === getModel() ? 'selected' : ''}>${m[0]}</option>`).join('')}</select></div>
  <div class="card"><h3>بياناتك</h3><p class="muted small" style="margin:0">المحاضرات والنتايج والشات متخزنة على الجهاز ده بس. لو مسحت بيانات المتصفح أو فك التطبيق هتتمسح.</p></div>
  <div class="card"><h3>المظهر</h3><div class="row" style="margin-top:0"><button class="btn" id="themeBtn2">تبديل بين الليلي والنهاري</button></div></div>`;
}
/* ---- tutor ---- */
const NOT_FOUND = 'الإجابة دي مش موجودة في المحاضرات اللي رفعتها.';
function chatHtml() {
  if (!CHAT.length) return `<div class="note">اسأل عن أي حاجة في المحاضرات اللي رفعتها. هرد من المحاضرات بس وأقولك رقم الصفحة، ولو الإجابة مش فيها هقولك كده بدل ما أألف.</div>`;
  return CHAT.map(m => {
    if (m.r === 'u') return `<div class="msg u">${rich(m.t)}</div>`;
    const parts = m.t.split(/(\(المصدر:[^)]*\))/g).map(p => /^\(المصدر:/.test(p) ? `<span class="cite">${rich(p.slice(1, -1))}</span>` : rich(p)).join('');
    return `<div class="msg a ${m.err ? 'err' : ''}">${parts}${m.d ? `<div class="mono">${esc(m.d)}</div>` : ''}</div>`;
  }).join('') + (chatBusy ? `<div class="typing">المدرس بيدوّر في المحاضرات...</div>` : '');
}
function viewTutor() {
  const opts = [`<option value="all">كل المحاضرات</option>`].concat(S.lectures.map(l => `<option value="${l.id}" ${chatScope === l.id ? 'selected' : ''}>${esc(l.title)}</option>`)).join('');
  const body = !S.lectures.length ? `<div class="empty">ضيف محاضرة الأول عشان المدرس يرد منها.</div>` :
    `${keyBanner()}<div class="scope"><span class="muted small">يرد من:</span><select id="scope">${opts}</select></div><div class="chat" id="chatlog">${chatHtml()}</div>`;
  return `<div class="hero"><h2>المدرس</h2><p>بيرد من محاضراتك بس.</p></div>${body}`;
}
function tutorComposer() {
  if (!S.lectures.length) return '';
  return `<div class="composer"><div class="composer-in"><textarea id="chatIn" rows="1" placeholder="اسأل المدرس..."></textarea><button class="send" id="chatSend" aria-label="إرسال">${ICON.send}</button></div></div>`;
}
const tokenize = s => (String(s).toLowerCase().normalize('NFKC').replace(/[\u064B-\u0652\u0640]/g, '').match(/[\p{L}\p{N}]{2,}/gu) || []).map(t => t.replace(/^ال/, ''));
function retrieve(question, lecs, extra) {
  const q = new Set(tokenize(question + ' ' + (extra || '')));
  const docs = [];
  for (const l of lecs) l.pages.forEach((p, i) => { if (p && p.length > 15) docs.push({ l, p: i + 1, t: p, tk: tokenize(p) }); });
  const df = {}; docs.forEach(d => new Set(d.tk).forEach(t => { df[t] = (df[t] || 0) + 1; }));
  docs.forEach(d => {
    const tf = {}; d.tk.forEach(t => { tf[t] = (tf[t] || 0) + 1; });
    d.s = 0; q.forEach(t => { if (tf[t]) d.s += (1 + Math.log(tf[t])) * Math.log(1 + docs.length / df[t]); });
  });
  return docs.filter(d => d.s > 0).sort((a, b) => b.s - a.s).slice(0, 12);
}
async function askTutor(question) {
  const lecs = chatScope === 'all' ? S.lectures : S.lectures.filter(l => l.id === chatScope);
  let excerpts = '', total = 0;
  lecs.forEach(l => l.pages.forEach(p => { total += (p || '').length; }));
  let docs;
  if (total <= ALL_IN_CONTEXT_CHARS) {
    docs = lecs.flatMap(l => l.pages.map((p, i) => ({ l, p: i + 1, t: p })).filter(d => d.t && d.t.length > 15));
  } else {
    let extra = '';
    try {
      const kw = await geminiCall({ contents: [{ role: 'user', parts: [{ text: `A student asks: "${question}"\nLecture titles: ${lecs.map(l => l.title).join(' | ')}\nReturn JSON {"keywords":[...]} with 8 to 15 search keywords (English and Arabic) likely to appear in lecture pages that answer it.` }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 300, thinkingConfig: { thinkingLevel: 'low' } } }, 40000);
      extra = (parseJSON(kw.text).keywords || []).join(' ');
    } catch (e) { if (['nokey', 'badkey', 'daily', 'rate', 'network'].includes(e.kind)) throw e; }
    docs = retrieve(question, lecs, extra);
  }
  if (!docs.length) return NOT_FOUND + ' (مفيش صفحة في المحاضرات قريبة من سؤالك).';
  let lastL = null;
  for (const d of docs) { if (d.l !== lastL) { excerpts += `\n=== LECTURE: ${d.l.title} (page label: ${d.l.pageLabel || 'صفحة'}) ===\n`; lastL = d.l; } excerpts += `[Page ${d.p}]\n${d.t}\n\n`; }
  const sys = `You are فهيم, a study tutor inside a student app. Answer ONLY from the lecture excerpts provided. 
Rules:
- Reply in Egyptian Arabic colloquial. Keep scientific and drug terms in English.
- If the excerpts do not contain the answer, reply exactly: "${NOT_FOUND}" and optionally add one short sentence about what is missing. Never use outside knowledge. Never guess.
- After each claim that comes from the lectures add a citation in this exact form: (المصدر: <lecture title> - <page label> <number>). Use only page numbers from the [Page N] markers. Never invent a page.
- Do not write numeric ranges with a hyphen; write "من X لـ Y".
- Keep answers short and clear. Use **bold** for key terms. No headings.`;
  const hist = CHAT.filter(m => !m.err).slice(-8, -1).map(m => ({ role: m.r === 'u' ? 'user' : 'model', parts: [{ text: m.t }] }));
  const contents = [...hist, { role: 'user', parts: [{ text: `LECTURE EXCERPTS:\n${excerpts}\n\nSTUDENT QUESTION: ${question}` }] }];
  const { text } = await geminiCall({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: 'low' } } }, 90000);
  return text.trim();
}
function updateChat() { const l = $('#chatlog'); if (l) { l.innerHTML = chatHtml(); window.scrollTo(0, document.body.scrollHeight); } }
async function sendChat() {
  const ta = $('#chatIn'); const q = ta.value.trim();
  if (!q || chatBusy) return;
  if (!getKey()) { toast('حط مفتاح Gemini الأول من الإعدادات'); return; }
  ta.value = ''; ta.style.height = 'auto';
  CHAT.push({ r: 'u', t: q }); chatBusy = true; updateChat();
  try { const a = await askTutor(q); CHAT.push({ r: 'a', t: a }); }
  catch (e) { CHAT.push({ r: 'a', t: errText(e), d: errDiag(e), err: true }); }
  chatBusy = false; updateChat();
  metaSet('chat', CHAT.filter(m => !m.err).slice(-40)).catch(() => { });
}

/* ---------------- router / render ---------------- */
function view() {
  clearInterval(timerId);
  const r = route(); const page = r[0] || 'library';
  let lec = null, tab = 'library', title = 'فهيم AI', sub = 'ذاكر بذكاء، ودرجاتك في السليم', inner = '', extra = '';
  if (page === 'lec') { lec = byId(r[1]); tab = r[2] || 'summary'; if (!lec) { location.hash = '#/library'; return; } S.last = lec.id; }
  else if (['summary', 'cards', 'quiz'].includes(page)) { lec = curLec(); if (!lec) { toast('ضيف محاضرة الأول'); location.hash = '#/add'; return; } location.hash = `#/lec/${lec.id}/${page}`; return; }
  document.body.dataset.route = page === 'lec' ? tab : page;
  if (page === 'lec') inner = tab === 'cards' ? viewCards(lec) : tab === 'quiz' ? viewQuiz(lec) : viewSummary(lec);
  else if (page === 'add') { inner = viewAdd(); }
  else if (page === 'settings') { inner = viewSettings(); tab = ''; }
  else if (page === 'tutor') { inner = viewTutor(); tab = 'tutor'; extra = tutorComposer(); }
  else inner = viewLibrary();
  const y = window.scrollY;
  $('#app').innerHTML = shell(title, sub, inner, page === 'add' ? 'library' : tab, extra);
  if (page === 'add' && JOB && JOB.status === 'running') window.scrollTo(0, y); else if (page !== 'tutor') window.scrollTo(0, 0);
  bind(page, lec, tab);
}
function bind(page, lec, tab) {
  $$('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go;
    if (['summary', 'cards', 'quiz'].includes(g)) { const l = lec || curLec(); if (!l) { toast('ضيف محاضرة الأول'); location.hash = '#/add'; return; } location.hash = `#/lec/${l.id}/${g}`; }
    else location.hash = '#/' + g;
  });
  const tb = () => { const t = theme() === 'light' ? 'dark' : 'light'; localStorage.setItem(THEME_STORE, t); applyTheme(t); view(); };
  $('#themeBtn').onclick = tb; if ($('#themeBtn2')) $('#themeBtn2').onclick = tb;
  if (page === 'library' || page === '') {
    $$('[data-open]').forEach(a => { a.onclick = e => { if (e.target.closest('[data-del]')) return; location.hash = `#/lec/${a.dataset.open}/summary`; }; });
    $$('[data-del]').forEach(b => b.onclick = async e => {
      e.stopPropagation(); const l = byId(b.dataset.del);
      if (!confirm(`تمسح "${l.title}" من الجهاز؟ مش هتقدر ترجعها.`)) return;
      await dbDel(l.id); S.lectures = await dbAll(); delete QZ[l.id]; delete FC[l.id]; if (S.last === l.id) S.last = null; view();
    });
    if ($('#installBtn')) $('#installBtn').onclick = async () => { S.deferred.prompt(); try { await S.deferred.userChoice; } catch { /* */ } S.deferred = null; view(); };
    if ($('#noInstall')) $('#noInstall').onclick = () => { localStorage.setItem('faheem.noinstall', '1'); view(); };
  }
  if (page === 'add') {
    const pdf = $('#pdf');
    if (pdf) pdf.onchange = () => { const f = pdf.files[0]; if (!f) return; if (!/pdf$/i.test(f.name) && f.type !== 'application/pdf') { toast('ده مش ملف PDF'); return; } startJob(f, ($('#nm').value || '').trim() || f.name.replace(/\.pdf(\.pdf)?$/i, '')); };
    if ($('#retryJob')) $('#retryJob').onclick = () => { JOB.retries = 0; JOB.status = 'error'; runJob(); };
    if ($('#cancelJob')) $('#cancelJob').onclick = () => { if (JOB) JOB.cancelled = true; JOB = null; view(); };
  }
  if (page === 'settings') {
    const msg = (t, c) => { $('#keyMsg').innerHTML = `<div class="note ${c}">${t}</div>`; };
    const take = () => {
      const raw = $('#key').value.trim(); if (!raw) { msg('الصق المفتاح الأول.', 'bad'); return null; }
      const k = extractKey(raw);
      if (!k) { msg('اللي لزقته مش مفتاح. المفتاح بيبدأ بـ <span class="kbd">AIza</span> أو <span class="kbd">AQ.</span>. انسخ المفتاح نفسه بس من صفحة Google، مش الأمر كله.', 'bad'); return null; }
      setKey(k); $('#key').value = k; localStorage.removeItem('faheem.keymode');
      return { k, changed: k !== raw };
    };
    $('#saveKey').onclick = () => { const r = take(); if (!r) return; toast('اتحفظ'); msg((r.changed ? 'اللي لزقته كان فيه كلام زيادة، فاستخرجت المفتاح منه: ' : 'المفتاح اتحفظ: ') + `<span class="kbd">${esc(maskKey(r.k))}</span>. دوس "اختبار المفتاح" تتأكد إنه شغال.`, 'ok'); };
    $('#modelSel').onchange = e => { localStorage.setItem('faheem.model', e.target.value); toast('اتغير الموديل'); };
    $('#showKey').onclick = () => { const i = $('#key'); i.type = i.type === 'password' ? 'text' : 'password'; };
    if ($('#rmKey')) $('#rmKey').onclick = () => { clearKey(); toast('اتمسح'); view(); };
    $('#testKey').onclick = async () => {
      const r = take(); if (!r) return;
      msg(`بختبر المفتاح <span class="kbd">${esc(maskKey(r.k))}</span>${r.changed ? ' (استخرجته من اللي لزقته)' : ''}...`, '');
      try { await geminiCall({ contents: [{ role: 'user', parts: [{ text: 'Reply with the single word OK.' }] }], generationConfig: { maxOutputTokens: 20, thinkingConfig: { thinkingLevel: 'low' } } }, 30000); msg(`المفتاح شغال ✓ <span class="kbd">${esc(maskKey(r.k))}</span>`, 'ok'); }
      catch (e) { msg(errHtml(e) + `<div class="mono">المفتاح المستخدم: ${esc(maskKey(r.k))}</div>`, 'bad'); }
    };
  }
  if (page === 'lec' && tab === 'cards') {
    const st = fcState(lec), n = lec.cards.length;
    const fc = $('#fc'); const flip = () => fc.classList.toggle('flipped');
    fc.onclick = flip; $('#flipC').onclick = flip;
    $('#nextC').onclick = () => { st.i = (st.i + 1) % n; view(); };
    $('#prevC').onclick = () => { st.i = (st.i - 1 + n) % n; view(); };
    $('#shufC').onclick = () => { st.order.sort(() => Math.random() - 0.5); st.i = 0; view(); toast('اتخلطت'); };
  }
  if (page === 'lec' && tab === 'quiz') {
    const q = QZ[lec.id];
    if ($('#startQ')) $('#startQ').onclick = () => { QZ[lec.id] = { i: 0, ans: [], sel: null, startedAt: Date.now(), endsAt: Date.now() + lec.minutes * 60000, done: false }; view(); };
    $$('[data-opt]').forEach(b => b.onclick = () => { if (q.sel != null) return; q.sel = +b.dataset.opt; q.ans[q.i] = q.sel; view(); });
    if ($('#nextQ')) $('#nextQ').onclick = () => { if (q.i + 1 >= lec.quiz.length) finishQuiz(lec); else { q.i++; q.sel = null; view(); } };
    bindTimer(lec);
  }
  if (page === 'tutor') {
    if ($('#scope')) $('#scope').onchange = e => { chatScope = e.target.value; };
    const ta = $('#chatIn');
    if (ta) {
      ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; };
      ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); sendChat(); } };
      $('#chatSend').onclick = sendChat;
      if (CHAT.length) window.scrollTo(0, document.body.scrollHeight);
    }
  }
}

/* ---------------- init ---------------- */
async function init() {
  applyTheme(theme());
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.deferred = e; if (!route()[0] || route()[0] === 'library') view(); });
  window.addEventListener('hashchange', view);
  try {
    S.lectures = await dbAll();
    if (!S.lectures.length && !localStorage.getItem('faheem.seeded')) {
      const seed = await (await fetch('data/lecture1.json')).json();
      seed.createdAt = Date.now(); seed.best = null; await dbPut(seed); localStorage.setItem('faheem.seeded', '1');
      S.lectures = await dbAll();
    }
    CHAT = (await metaGet('chat')) || [];
  } catch (e) {
    $('#app').innerHTML = `<div class="card" style="margin-top:40px"><div class="note bad">المتصفح مانع التخزين على الجهاز، فالمحاضرات مش هتتحفظ. افتح التطبيق من متصفح عادي مش وضع التخفي.</div></div>`;
    return;
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* */ }
  if (!location.hash) location.hash = '#/library'; else view();
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded && !(JOB && JOB.status === 'running')) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
init();
