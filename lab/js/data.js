/* ==========================================================================
   字庫載入：讀取 Phase 1 產生的 data/lexicon.json（整合字庫），
   並建立網站需要的查找表、搜尋索引與排序鍵。字庫內容一律原樣使用，不做增刪或改寫。
   ========================================================================== */
import { normalizeForMatch } from './ui.js';
import { setCanonical, canonId, occMatch, occIn, curatedOf, coversOf, exampleFixOf, curatedEntryOf } from './canon.js';
export { occMatch, occIn };

export const DATA_URL = 'data/lexicon.json';
export const MANIFEST_URL = 'data/manifest.json';
/*
  v8.3.0 跨年度重複義項整合：data/canonical-senses.json（tools/build_canonical.mjs 產生）。
  - 載入後 entries[].senses 只列出「學習單位」（canonical sense）：同詞條、同詞性、同語義的字義只出現一次。
  - 原始字義（2,616 個，ID 不變）保留在 rawSenseById 與 e._.groups（依出處分組），供單一年度、原題出處顯示。
  - senseById／senseToEntry 查詢 alias（舊 ID）時自動回傳 canonical 學習單位；逐一列舉時只會列出 canonical（不會重複計算）。
  - 每個學習單位的 _.occ 列出所有出處（年度、大題、題號、原題義／延伸義），_.years 為出現年度，_.examples 為不重複的例句。
  - 讀取失敗時網站照常運作（不整合，等同 v8.2.4），並由 canonmigrate.js 略過遷移。
*/
export const CANONICAL_URL = 'data/canonical-senses.json';
/*
  v8.2.4 模擬測驗補充字彙（data/supplement/mock-vocab.json）：學測詞彙模擬題選項中出現、但 111～115 學測字庫沒有收錄的字詞。
  - 不是歷屆學測字彙：不放進 entries／senseById／counts（868 個詞條、2,616 個字義的統計口徑不變），另存於 data.sup。
  - 只有明確支援補充字彙的功能（測驗選項字義、星號收藏、我的單字本、單字卡）才透過 senseAny()／entryOfSense() 查詢。
  - ID：詞條 SUP0001、字義 SUP0001-1（與字庫的 E00001／R111-0001-O 格式不同，不會混用）。
*/
export const SUPPLEMENT_URL = 'data/supplement/mock-vocab.json';
export const SUPPLEMENT_FORMAT = 'gsat-vocabulary-lab/supplement-vocabulary';
export const SUP_ENTRY_RE = /^SUP\d{4}$/;
export const SUP_SENSE_RE = /^SUP\d{4}-\d{1,2}$/;
export const LEX_SENSE_RE = /^R\d{3}-\d{4}-(O|X\d+)$/;
export const SUP_KIND_LABEL = '模擬測驗補充字彙';
export function isSupSenseId(sid) { return typeof sid === 'string' && SUP_SENSE_RE.test(sid); }

/* 原始網站所用的詞性縮寫與中文名稱；載入後會再併入 lexicon.json 的 posLabels */
export const POS_NAMES = {
  n: '名詞', v: '動詞', vt: '及物動詞', vi: '不及物動詞', adj: '形容詞', adv: '副詞',
  prep: '介系詞', conj: '連接詞', det: '限定詞', pron: '代名詞', phr: '片語', idiom: '慣用語',
  aux: '助動詞', interj: '感嘆詞', pp: '過去分詞', 'linking-v': '連綴動詞',
};
/* 詞性篩選分組：名詞、動詞、形容詞、副詞、其他 */
export const POS_GROUPS = [
  { key: 'n', label: '名詞' },
  { key: 'v', label: '動詞' },
  { key: 'adj', label: '形容詞' },
  { key: 'adv', label: '副詞' },
  { key: 'other', label: '其他' },
];
const VERB_TOKENS = new Set(['v', 'vt', 'vi', 'linking-v', 'pp']);
export function posGroupOf(token) {
  const t = String(token).toLowerCase();
  if (t === 'n') return 'n';
  if (VERB_TOKENS.has(t)) return 'v';
  if (t === 'adj') return 'adj';
  if (t === 'adv') return 'adv';
  return 'other';
}

export const ORIGIN_LABELS = { options: '選項字詞', passage: '題幹及文章重點字詞' };
/* 字詞類型篩選：單字（含連字號、縮寫）＋ Phase 1 的三種片語細類 */
export const TYPE_FILTERS = [
  { key: 'word', label: '單字', test: e => e.type === 'word' },
  { key: 'phrase', label: '片語／詞組', test: e => e.type === 'phrase' && e.subtype === 'phrase' },
  { key: 'idiom', label: '慣用語', test: e => e.type === 'phrase' && e.subtype === 'idiom' },
  { key: 'pattern', label: '句型／文法結構', test: e => e.type === 'phrase' && e.subtype === 'pattern' },
];
export const KIND_LABELS = { original: '原題字義', extended: '延伸字義', supplement: '模擬測驗補充字彙' };

const CJK_RE = /[　-〿㐀-鿿豈-﫿＀-￯]/g;
const LATIN_RE = /[A-Za-z]+/g;

let DATA = null;
export function getData() { return DATA; }

export async function loadData() {
  let res;
  try { res = await fetch(DATA_URL, { cache: 'no-cache' }); }
  catch (err) { const e = new Error('fetch-failed'); e.detail = err && err.message; throw e; }
  if (!res.ok) { const e = new Error('http-' + res.status); e.status = res.status; throw e; }
  const lex = await res.json();
  let manifest = null, sup = null, canon = null;
  const supP = fetch(SUPPLEMENT_URL, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const canonP = fetch(CANONICAL_URL, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  try { const m = await fetch(MANIFEST_URL, { cache: 'no-cache' }); if (m.ok) manifest = await m.json(); }
  catch (e) { /* manifest 為選用 */ }
  // 補充字彙為選用：讀取失敗時網站照常運作（測驗選項改顯示「沒有字義資料」，不會影響學測字庫與學習紀錄）
  try { sup = await supP; } catch (e) { sup = null; }
  try { canon = await canonP; } catch (e) { canon = null; }
  DATA = build(lex, manifest, sup, canon);
  return DATA;
}

function lineOf(src) { return (src && src.trace && Number(src.trace.line)) || 0; }
function firstQuestion(src) {
  const p = src && src.srcParsed;
  if (p) {
    if (Array.isArray(p.questionRange) && p.questionRange.length) return Number(p.questionRange[0]) || 999;
    if (Array.isArray(p.questions) && p.questions.length) return Number(p.questions[0]) || 999;
    if (p.question) return Number(p.question) || 999;
  }
  return 999;
}
function sortKey(w) { return normalizeForMatch(w).replace(/^[^a-z0-9]+/, ''); }
export function cmpAlpha(a, b) {
  return a._.alpha.localeCompare(b._.alpha, 'en', { sensitivity: 'base' }) || (a._.index - b._.index);
}

/* 字義開頭的詞性（顯示用拆分：詞性標籤＋原有空白＋其餘文字；三者相接即為原始字串，不增刪任何字元） */
export function splitPos(s) {
  const text = String(s.text || '');
  if (s.posRaw && text.startsWith(s.posRaw)) {
    const after = text.slice(s.posRaw.length);
    const gap = (after.match(/^\s+/) || [''])[0];
    return { pos: s.posRaw, gap, rest: after.slice(gap.length) };
  }
  return { pos: null, gap: '', rest: text };
}

/*
  查詢 alias（舊字義 ID）時自動對應到 canonical 學習單位；size、keys()、values()、forEach 只含 canonical，避免重複計算。
*/
export class AliasMap extends Map {
  get(k) { const v = super.get(k); if (v !== undefined) return v; const c = canonId(k); return c !== k ? super.get(c) : undefined; }
  has(k) { if (super.has(k)) return true; const c = canonId(k); return c !== k && super.has(c); }
}

/* 原始字義 → 出處描述（年度、大題、題號、原題義／延伸義、字義文字）；cover：v8.6.0 複合欄位也列出這個用法（part＝欄位中對應的文字） */
function occOf(s, cover = null) {
  const x = s._ || {};
  const o = { senseId: s.senseId, recordId: s.recordId, year: x.year, part: x.part, origin: x.origin, kind: s.kind, slot: s.slot, slotLabel: s.slotLabel, source: x.source, text: s.text };
  if (cover) { o.cover = true; o.coverPart = cover.part || ''; }
  return o;
}
function exKey(ex) { return ex ? String(ex.en || '').replace(/\s+/g, ' ').trim().toLowerCase() + '\u0001' + String(ex.zh || '').replace(/\s+/g, ' ').trim() : ''; }
/* 不重複例句（完全相同的英文＋中文只保留最早一筆）；每筆附上來源字義 ID 與年度
   v8.6.0：另記 kind／slotLabel（原題義／延伸義／補充）、alsoFrom（例句完全相同的其他出處）、fixed（中文譯文經人工修正，原譯在 zhBefore） */
function exampleList(raws) {
  const seen = new Map();
  const out = [];
  raws.forEach(r => {
    const ex = r.example;
    if (!ex || !(ex.en || ex.zh)) return;
    const k = exKey(ex);
    if (seen.has(k)) { seen.get(k).alsoFrom.push(r.senseId); return; }
    const item = { en: ex.en || '', zh: ex.zh || '', senseId: r.senseId, year: r._ ? r._.year : r.year, kind: r.kind, slotLabel: r.slotLabel || null, alsoFrom: [] };
    if (r.exampleFix) { item.fixed = true; item.zhBefore = r.exampleFix.zhBefore; }
    seen.set(k, item);
    out.push(item);
  });
  return out;
}
/* 原始字義排序：年度 → 原始詞條序 → 字義位置（與 tools/build_canonical.mjs 相同） */
function rawOrder(id) {
  const m = /^R(\d{3})-(\d{4})-(O|X(\d+))$/.exec(String(id));
  return m ? Number(m[1]) * 1e6 + Number(m[2]) * 10 + (m[3] === 'O' ? 0 : Number(m[4])) : 9e9;
}
/*
  合併的學習單位：以 canonical（最早出現）的原始字義為顯示基準，另外記錄所有出處。
  kind：任一出處是原題義即為 'original'（「原題字義」模式、統計都會納入）；各年度的角色見 _.occ。
*/
function unitOf(canon, g, rawSenseById) {
  const raws = g.members.map(id => rawSenseById.get(id)).filter(Boolean);
  const occ = raws.map(r => occOf(r));
  const cur = curatedOf(canon.senseId);
  if (cur) return curatedUnitOf(canon, g, raws, occ, cur, rawSenseById);
  /* 顯示內容（文字、詞性、類別、出處、例句）取第一個「原題義」出處，沒有就用最早出處；ID 一律是 canonical */
  const base = raws.find(r => r.kind === 'original') || canon;
  const years = [...new Set(occ.map(o => o.year))].sort((a, b) => a - b);
  const texts = [...new Set(raws.map(r => String(r.text || '')))];
  const hay = { en: [], zh: [], ex: [], exzh: [], src: [] };
  raws.forEach(r => { const h = r._.hay; hay.en.push(h.en); hay.zh.push(h.zh); hay.ex.push(h.ex); hay.exzh.push(h.exzh); hay.src.push(h.src); });
  const u = { ...base, senseId: canon.senseId, kind: raws.some(r => r.kind === 'original') ? 'original' : 'extended', displayFrom: base.senseId };
  u._ = {
    ...base._,
    occ,
    years,
    members: g.members.slice(),
    canonical: canon.senseId,
    examples: exampleList([base, ...raws.filter(r => r !== base)]),
    texts,
    merged: true,
    basis: g.basis || null,
    hay: { ...base._.hay, en: hay.en.join(' \u0001 '), zh: hay.zh.join(' \u0001 '), ex: hay.ex.join(' \u0001 '), exzh: hay.exzh.join(' \u0001 '), src: hay.src.join(' \u0001 ') },
  };
  return u;
}

/*
  v8.6.0：人工確認的用法（curated）。顯示內容改用人工確認的詞性、句型與中文（canonical-senses.json 的 curated），
  原始寫法全部保留在 _.texts 與每個出處（_.occ），複合欄位也列出這個用法時另加一筆 cover 出處（沒有例句）。
  例句：原題義出處在前、其他出處在後（各自依年度 → 詞條序 → 字義位置），每句保留自己的來源與角色。
*/
function curatedUnitOf(canon, g, raws, occ, cur, rawSenseById) {
  const covers = coversOf(canon.senseId).map(c => ({ c, r: rawSenseById.get(c.senseId) })).filter(x => x.r);
  const allOcc = occ.concat(covers.map(x => occOf(x.r, x.c))).sort((a, b) => rawOrder(a.senseId) - rawOrder(b.senseId));
  const ordered = raws.slice().sort((a, b) => rawOrder(a.senseId) - rawOrder(b.senseId));
  const exOrder = ordered.filter(r => r.kind === 'original').concat(ordered.filter(r => r.kind !== 'original'));
  const base = exOrder[0] || canon;
  const years = [...new Set(allOcc.map(o => o.year))].sort((a, b) => a - b);
  const texts = [...new Set(ordered.map(r => String(r.text || '')))];
  const posTokens = (cur.pos || []).map(p => String(p).toLowerCase());
  const hay = { en: [normalizeForMatch(cur.pattern || '')], zh: [normalizeForMatch(String(cur.gloss || ''))], ex: [], exzh: [], src: [] };
  raws.forEach(r => { const h = r._.hay; hay.en.push(h.en); hay.zh.push(h.zh); hay.ex.push(h.ex); hay.exzh.push(h.exzh); hay.src.push(h.src); });
  covers.forEach(x => { hay.src.push(x.r._.hay.src); });
  const u = {
    ...base, senseId: canon.senseId, kind: raws.some(r => r.kind === 'original') ? 'original' : 'extended', displayFrom: base.senseId,
    text: cur.text, posRaw: cur.posRaw, pos: cur.pos.slice(), gloss: cur.gloss, meaning: cur.gloss, pattern: cur.pattern || null,
    curated: true,
  };
  u._ = {
    ...base._,
    occ: allOcc,
    years,
    members: g.members.slice(),
    covers: covers.map(x => ({ senseId: x.c.senseId, part: x.c.part })),
    canonical: canon.senseId,
    examples: exampleList(exOrder),
    texts,
    merged: g.members.length > 1,
    basis: g.basis || 'curated',
    curated: { ...cur },
    posGroups: new Set(posTokens.length ? posTokens.map(posGroupOf) : ['other']),
    hay: { en: hay.en.join(' \u0001 '), zh: hay.zh.join(' \u0001 '), ex: hay.ex.join(' \u0001 '), exzh: hay.exzh.join(' \u0001 '), pos: posTokens, src: hay.src.join(' \u0001 ') },
  };
  return u;
}

function build(lex, manifest, supRaw = null, canonRaw = null) {
  if (!lex || !Array.isArray(lex.entries)) throw new Error('invalid-lexicon');
  const canonOk = setCanonical(canonRaw);
  const entries = lex.entries;
  const posNames = { ...POS_NAMES, ...(lex.posLabels && typeof lex.posLabels === 'object' ? lex.posLabels : {}) };
  const originLabels = { ...ORIGIN_LABELS };
  (Array.isArray(lex.origins) ? lex.origins : []).forEach(o => { if (o && o.code && o.label) originLabels[o.code] = o.label; });
  const byId = new Map();
  const senseById = new AliasMap();
  const senseToEntry = new AliasMap();
  const senseIdsByEntry = new Map();
  const rawSenseById = new Map();
  const groupById = new Map();
  if (canonOk && canonRaw && Array.isArray(canonRaw.groups)) canonRaw.groups.forEach(g => { if (g && g.id) groupById.set(g.id, g); });
  let rawTotal = 0, rawExampleTotal = 0;
  const years = Array.isArray(lex.years) ? lex.years.slice() : [];
  const parts = Array.isArray(lex.parts) ? lex.parts.slice().sort((a, b) => (a.no || 0) - (b.no || 0)) : [];
  const yearSet = new Set(years), partSet = new Set(parts.map(p => p.code));
  let senseTotal = 0, exampleTotal = 0;

  entries.forEach((e, i) => {
    byId.set(e.entryId, e);
    const sources = (e.sources || []).slice().sort((a, b) => (a.year - b.year) || (lineOf(a) - lineOf(b)));
    const srcByRecord = new Map(sources.map(s => [s.recordId, s]));
    sources.forEach(src => {
      if (!yearSet.has(src.year)) { yearSet.add(src.year); years.push(src.year); }
      if (src.part && !partSet.has(src.part.code)) { partSet.add(src.part.code); parts.push(src.part); }
    });
    const rawList = e.senses || [];
    rawList.forEach(s => {
      rawSenseById.set(s.senseId, s);
      rawTotal++;
      /* v8.6.0：例句中文譯文修正（只改網站顯示；原譯保留在 exampleFix.zhBefore，字庫檔案不改） */
      const fx = canonOk ? exampleFixOf(s.senseId) : null;
      if (fx && s.example && s.example.zh === fx.zhBefore && !s.exampleFix) { s.exampleFix = fx; s.example = { ...s.example, zh: fx.zh }; }
      if (s.example && (s.example.en || s.example.zh)) rawExampleTotal++;
      const src = srcByRecord.get(s.recordId) || null;
      const text = String(s.text || '');
      const withoutPos = s.posRaw ? text.replace(s.posRaw, ' ') : text;
      const posTokens = (s.pos || []).map(p => String(p).toLowerCase());
      const groups = new Set(posTokens.length ? posTokens.map(posGroupOf) : ['other']);
      s._ = {
        entryId: e.entryId,
        source: src,
        year: s.year != null ? s.year : (src ? src.year : null),
        part: src && src.part ? src.part.code : null,
        origin: src ? src.origin : null,
        posGroups: groups,
        hay: {
          en: normalizeForMatch(withoutPos.replace(CJK_RE, ' ') + ' ' + (s.form || '')),
          zh: normalizeForMatch(text.replace(LATIN_RE, ' ')),
          ex: normalizeForMatch((s.example && s.example.en) || ''),
          exzh: normalizeForMatch((s.example && s.example.zh) || ''),
          pos: posTokens,
          src: src ? normalizeForMatch([src.year, src.year + '學測', src.part ? src.part.label : '', src.src, src.section ? src.section.label : '', src.group || '', originLabels[src.origin] || ''].join(' ')) : '',
        },
      };
      s._.occ = [occOf(s)];
    });

    // 依出處分組的原始字義（顯示用），保持原始順序；防呆：未被引用的字義另列一組，確保不遺漏
    const groups = sources.map(src => ({ source: src, senses: (src.senseIds || []).map(id => rawSenseById.get(id)).filter(Boolean) }));
    const shown = new Set(groups.flatMap(g => g.senses.map(s => s.senseId)));
    const orphan = rawList.filter(s => !shown.has(s.senseId));
    if (orphan.length) groups.push({ source: null, senses: orphan });

    /* v8.3.0：學習單位（canonical sense）。沒有合併的字義直接沿用原始物件；合併的字義建立新的學習單位物件（原始物件不改動）。 */
    const units = [];
    rawList.forEach(s => {
      const cid = canonId(s.senseId);
      if (cid !== s.senseId) return; // alias：併入 canonical 學習單位
      const g = groupById.get(s.senseId);
      const unit = g ? unitOf(s, g, rawSenseById) : s;
      if (!g) { s._.canonical = s.senseId; s._.members = [s.senseId]; s._.years = [s._.year]; s._.examples = exampleList([s]); s._.texts = [s.text]; }
      units.push(unit);
    });
    rawList.forEach(s => { s._.canonical = canonId(s.senseId); });
    /* v8.6.0：人工確認的詞條依確認的用法順序排列 */
    const ce = canonOk ? curatedEntryOf(e.entryId) : null;
    if (ce) { const ord = new Map(ce.units.map((id, i) => [id, i])); units.sort((a, b) => (ord.has(a.senseId) ? ord.get(a.senseId) : 99) - (ord.has(b.senseId) ? ord.get(b.senseId) : 99)); }
    e._raw = rawList;
    e.senses = units;
    const sids = [];
    units.forEach(u => {
      senseById.set(u.senseId, u);
      senseToEntry.set(u.senseId, e.entryId);
      sids.push(u.senseId);
      senseTotal++;
      exampleTotal += u._.examples.length;
    });
    senseIdsByEntry.set(e.entryId, sids);

    const ys = [...new Set(sources.map(s => s.year))];
    const minYear = Math.min(...ys), maxYear = Math.max(...ys);
    const firstOf = y => { const s = sources.find(x => x.year === y); return s ? lineOf(s) : 0; };
    const qSrc = sources.slice().sort((a, b) => (a.year - b.year) || ((a.part ? a.part.no : 9) - (b.part ? b.part.no : 9)) || (firstQuestion(a) - firstQuestion(b)) || (lineOf(a) - lineOf(b)))[0];
    const posForCount = new Set((e.pos || []).map(p => String(p).toLowerCase()).filter(p => p !== 'phr' && p !== 'idiom').map(p => VERB_TOKENS.has(p) ? 'v' : p));
    const alpha = sortKey(e.headword);
    const variants = [e.headword, ...(e.variants || []), ...sources.map(s => s.headwordRaw), ...sources.map(s => s.surfaceForm)].filter(Boolean);

    e._ = {
      index: i,
      groups,
      sources,
      years: ys,
      minYear, maxYear,
      orderOld: minYear * 1e6 + firstOf(minYear),
      orderNew: maxYear * 1e6 + firstOf(maxYear),
      orderQ: qSrc ? [qSrc.year, qSrc.part ? qSrc.part.no : 9, firstQuestion(qSrc), lineOf(qSrc)] : [9999, 9, 999, 0],
      freq: sources.length,
      multiPos: posForCount.size >= 2,
      repeated: ys.length >= 2,
      alpha,
      letter: /^[a-z]/.test(alpha) ? alpha[0] : '#',
      hayWord: normalizeForMatch(variants.join(' \u0001 ')),
      rawSenses: rawList,
      rawCount: rawList.length,
      curated: ce ? { units: ce.units, pending: ce.pending, confirmedBy: ce.confirmedBy } : null,
    };
  });

  years.sort((a, b) => a - b);
  const alphaOrder = entries.slice().sort(cmpAlpha);
  alphaOrder.forEach((e, i) => { e._.alphaRank = i; });
  const letters = new Map();
  entries.forEach(e => letters.set(e._.letter, (letters.get(e._.letter) || 0) + 1));

  return {
    raw: lex,
    manifest,
    posNames,
    originLabels,
    schemaVersion: lex.schemaVersion || null,
    dataVersion: lex.dataVersion || (manifest && manifest.dataVersion) || null,
    entries,
    byId,
    senseById,
    senseToEntry,
    senseIdsByEntry,
    rawSenseById,
    canonical: canonOk ? { ok: true, mapVersion: Number(canonRaw.mapVersion) || 0, mapHash: String(canonRaw.mapHash || ''), groups: [...groupById.values()].filter(g => Array.isArray(g.members) && g.members.length > 1).length, aliases: rawTotal - senseTotal, counts: canonRaw.counts || null, curatedEntries: canonRaw.curatedEntries ? Object.keys(canonRaw.curatedEntries).length : 0 } : { ok: false, mapVersion: 0, mapHash: '', groups: 0, aliases: 0, counts: null, curatedEntries: 0 },
    years,
    parts,
    letters,
    counts: {
      entries: entries.length,
      senses: senseTotal,            // v8.3.0：學習單位（不重複義項）數
      rawSenses: rawTotal,           // 原始字義紀錄數（2,616，全部保留）
      examples: exampleTotal,        // 不重複例句數
      rawExamples: rawExampleTotal,
      records: entries.reduce((n, e) => n + (e.sources || []).length, 0),
      words: entries.filter(e => e.type === 'word').length,
      phrases: entries.filter(e => e.type === 'phrase').length,
      original: entries.reduce((n, e) => n + (e.senses || []).filter(s => s.kind === 'original').length, 0),
      rawOriginal: entries.reduce((n, e) => n + (e._raw || []).filter(s => s.kind === 'original').length, 0),
    },
    datasetInfo: {
      dataset: lex.dataset || 'gsat',
      schemaVersion: lex.schemaVersion || null,
      dataVersion: lex.dataVersion || (manifest && manifest.dataVersion) || null,
      entries: entries.length,
      senses: senseTotal,
      rawSenses: rawTotal,
      canonicalMap: canonOk ? `${Number(canonRaw.mapVersion) || 0}:${String(canonRaw.mapHash || '')}` : null,
    },
    sup: buildSupplement(supRaw, byId, senseById, posNames),
  };
}

/*
  模擬測驗補充字彙：獨立的查找表（不併入字庫的 byId／senseById），ID 與字庫重複或格式不符的資料一律略過。
  每個詞條、字義也建立 _ 欄位（與字庫相同的欄位名稱），讓單字卡、單字本可以用同一套顯示程式；source／year 一律為 null。
*/
export function buildSupplement(raw, lexById = new Map(), lexSenseById = new Map(), posNames = POS_NAMES) {
  const out = { entries: [], byId: new Map(), senseById: new Map(), senseToEntry: new Map(), counts: { entries: 0, senses: 0, examples: 0 }, info: null, invalid: 0 };
  if (!raw || raw.format !== SUPPLEMENT_FORMAT || !Array.isArray(raw.entries)) return out;
  out.info = { title: raw.title || SUP_KIND_LABEL, dataset: raw.dataset || 'mock-supplement', updatedAt: raw.updatedAt || null, formatVersion: raw.formatVersion || null };
  raw.entries.forEach((e, i) => {
    if (!e || !SUP_ENTRY_RE.test(String(e.entryId)) || out.byId.has(e.entryId) || lexById.has(e.entryId) || !e.headword) { out.invalid++; return; }
    const senses = (e.senses || []).filter(s => s && SUP_SENSE_RE.test(String(s.senseId)) && String(s.senseId).startsWith(e.entryId + '-')
      && !out.senseById.has(s.senseId) && !lexSenseById.has(s.senseId) && s.gloss);
    if (!senses.length) { out.invalid++; return; }
    senses.forEach(s => {
      const posTokens = (s.pos || []).map(p => String(p).toLowerCase());
      s.kind = 'supplement';
      s._ = {
        entryId: e.entryId, source: null, year: null, part: null, origin: null, supplement: true,
        posGroups: new Set(posTokens.length ? posTokens.map(posGroupOf) : ['other']),
        hay: { en: normalizeForMatch(e.headword), zh: normalizeForMatch(String(s.text || s.gloss || '').replace(LATIN_RE, ' ')), ex: normalizeForMatch((s.example && s.example.en) || ''), exzh: normalizeForMatch((s.example && s.example.zh) || ''), pos: posTokens, src: '' },
      };
      out.senseById.set(s.senseId, s);
      out.senseToEntry.set(s.senseId, e.entryId);
      out.counts.senses++;
      if (s.example && (s.example.en || s.example.zh)) out.counts.examples++;
    });
    e.senses = senses;
    e.supplement = true;
    const alpha = sortKey(e.headword);
    e._ = {
      index: i, supplement: true, groups: [{ source: null, senses }], sources: [], years: [], minYear: null, maxYear: null,
      orderOld: 0, orderNew: 0, orderQ: [9999, 9, 999, 0], freq: 0, multiPos: false, repeated: false,
      alpha, letter: /^[a-z]/.test(alpha) ? alpha[0] : '#', hayWord: normalizeForMatch(e.headword),
    };
    out.entries.push(e);
    out.byId.set(e.entryId, e);
  });
  out.entries.sort((a, b) => a._.alpha.localeCompare(b._.alpha, 'en', { sensitivity: 'base' }));
  out.entries.forEach((e, i) => { e._.alphaRank = i; });
  out.counts.entries = out.entries.length;
  out.posNames = posNames;
  return out;
}

/* 字義查詢（學測字庫優先，其次為模擬測驗補充字彙）：只給明確支援補充字彙的功能使用 */
export function senseAny(data, sid) {
  if (!data || typeof sid !== 'string') return null;
  return data.senseById.get(sid) || (data.sup ? data.sup.senseById.get(sid) || null : null);
}
export function entryOfSense(data, sid) {
  if (!data || typeof sid !== 'string') return null;
  if (data.senseToEntry.has(sid)) return data.byId.get(data.senseToEntry.get(sid)) || null;
  const eid = data.sup ? data.sup.senseToEntry.get(sid) : null;
  return eid ? data.sup.byId.get(eid) || null : null;
}
export function entryAny(data, eid) {
  if (!data || typeof eid !== 'string') return null;
  return data.byId.get(eid) || (data.sup ? data.sup.byId.get(eid) || null : null);
}
export function isSupplementSense(data, sid) { return !!(data && data.sup && data.sup.senseById.has(sid)); }

/* 測試用（Phase 3）：讓 Node 單元測試以相同規則建立資料，不影響網站載入流程 */
export { build as buildData };
