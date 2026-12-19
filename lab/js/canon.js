/* ==========================================================================
   v8.3.0：跨年度重複義項整合（canonical sense）— 全站共用的 ID 對照
   - 字庫原始資料不變：每張原始詞卡的字義仍保留自己的 senseId（例：R113-0041-O）。
   - 語義相同的字義（同詞條、同詞性、同語義）整合為一個「學習單位」，以 canonical sense ID 識別；
     canonical ID 沿用該義項最早出現的原始字義 ID（例：call for 的「需要」＝R111-0087-O），永久不變。
   - 其他原始字義 ID 稱為 alias，永久對照到 canonical ID（data/canonical-senses.json，由 tools/build_canonical.mjs 產生）。
   - 熟悉度、收藏、作答紀錄、複習排程、測驗結果、單字本、筆記一律以 canonical ID 儲存；
     舊版紀錄由 canonmigrate.js 遷移，之後任何地方讀到 alias（匯入舊備份、舊版分頁）都會即時換成 canonical ID。
   - 本檔不依賴其他模組（store.js、data.js 都可以匯入），載入字庫前 canonId() 原樣回傳。
   ========================================================================== */
export const CANONICAL_FORMAT = 'gsat-vocabulary-lab/canonical-senses';

const alias = new Map();     // alias senseId → canonical senseId
const members = new Map();   // canonical senseId → [canonical, alias…]（依年度排序）
let meta = null;             // { mapVersion, mapHash, aliasCount, groupCount }
/*
  v8.8.0：人工確認的詞條（curated，例：feature）
  - curated：canonical ID → { key, order, posRaw, pos, pattern, gloss, text }（網站顯示的用法）
  - covers：canonical ID → [{ senseId, part }]（複合欄位也列出這個用法，但例句與舊熟悉度屬於別的用法）
  - compound：複合欄位的原始字義 ID（一個欄位寫了兩個以上詞性或用法）→ { unit：例句所屬的用法, covers：也列出的其他用法 }
    舊版以複合欄位記錄的熟悉度只有一個狀態，無法明確歸屬到拆出來的用法，所以不併入任何用法（store.js 另外保留原紀錄）。
  - exampleFixes：原始字義 ID → { zh, zhBefore, reason }（網站顯示修正後的中文譯文，字庫原文保留）
*/
const curated = new Map();
const coverMap = new Map();
const compound = new Map();
const exFixes = new Map();
const curatedEntries = new Map();

/* 由 canonical-senses.json 建立對照；格式不符時不建立（網站照常運作，只是不整合） */
export function setCanonical(raw) {
  alias.clear(); members.clear(); meta = null;
  curated.clear(); coverMap.clear(); compound.clear(); exFixes.clear(); curatedEntries.clear();
  if (!raw || raw.format !== CANONICAL_FORMAT || !Array.isArray(raw.groups)) return false;
  raw.groups.forEach(g => {
    if (!g || typeof g.id !== 'string' || !Array.isArray(g.members) || g.members[0] !== g.id) return;
    members.set(g.id, g.members.slice());
    g.members.slice(1).forEach(m => { if (typeof m === 'string' && m !== g.id && !alias.has(m)) alias.set(m, g.id); });
    if (g.curated && typeof g.curated.text === 'string') {
      curated.set(g.id, { ...g.curated, pos: Array.isArray(g.curated.pos) ? g.curated.pos.slice() : [] });
      const cv = Array.isArray(g.covers) ? g.covers.filter(c => c && typeof c.senseId === 'string') : [];
      coverMap.set(g.id, cv.map(c => ({ senseId: c.senseId, part: String(c.part || '') })));
      (Array.isArray(g.compound) ? g.compound : []).forEach(id => { if (typeof id === 'string') compound.set(id, { unit: g.id, covers: [] }); });
    }
  });
  coverMap.forEach((cv, cid) => cv.forEach(c => {
    if (!compound.has(c.senseId)) compound.set(c.senseId, { unit: alias.get(c.senseId) || c.senseId, covers: [] });
    compound.get(c.senseId).covers.push(cid);
  }));
  if (raw.exampleFixes && typeof raw.exampleFixes === 'object') Object.entries(raw.exampleFixes).forEach(([id, f]) => { if (f && typeof f.zh === 'string') exFixes.set(id, { zh: f.zh, zhBefore: f.zhBefore || '', reason: f.reason || '' }); });
  if (raw.curatedEntries && typeof raw.curatedEntries === 'object') Object.entries(raw.curatedEntries).forEach(([eid, x]) => { if (x && Array.isArray(x.units)) curatedEntries.set(eid, { units: x.units.slice(), pending: Array.isArray(x.pending) ? x.pending.slice() : [], confirmedBy: x.confirmedBy || '' }); });
  meta = { mapVersion: Number(raw.mapVersion) || 0, mapHash: String(raw.mapHash || ''), aliasCount: alias.size, groupCount: members.size };
  return true;
}
/* v8.8.0：人工確認的用法（不是時回傳 null） */
export function curatedOf(id) { const c = curated.get(canonId(id)); return c ? { ...c } : null; }
export function coversOf(id) { return (coverMap.get(canonId(id)) || []).map(c => ({ ...c })); }
/* 複合欄位的原始字義 ID（不是時回傳 null）：{ unit, covers:[…] } */
export function compoundInfo(id) { const c = compound.get(id); return c ? { unit: c.unit, covers: c.covers.slice() } : null; }
export function isCompoundSource(id) { return typeof id === 'string' && compound.has(id); }
export function compoundIds() { return [...compound.keys()]; }
export function exampleFixOf(id) { const f = exFixes.get(id); return f ? { ...f } : null; }
export function curatedEntryOf(eid) { const x = curatedEntries.get(eid); return x ? { units: x.units.slice(), pending: x.pending.slice(), confirmedBy: x.confirmedBy } : null; }
export function canonicalInfo() { return meta ? { ...meta } : null; }
export function isCanonicalReady() { return !!meta; }

/* 任何字義 ID → canonical ID（不是 alias 時原樣回傳；補充字彙 SUP… 也原樣回傳） */
export function canonId(id) {
  if (typeof id !== 'string') return id;
  const c = alias.get(id);
  return c || id;
}
export function isAlias(id) { return typeof id === 'string' && alias.has(id); }
/* 學習單位包含的所有原始字義 ID（canonical 在最前面）；沒有合併時回傳 [id] */
export function membersOf(id) {
  const c = canonId(id);
  return members.get(c) ? members.get(c).slice() : [c];
}
export function aliasEntries() { return [...alias.entries()]; }
/* 一串字義 ID → canonical ID，保留第一次出現的順序並去除重複 */
export function canonList(ids) {
  const out = [];
  const seen = new Set();
  (ids || []).forEach(id => { const c = canonId(id); if (typeof c === 'string' && !seen.has(c)) { seen.add(c); out.push(c); } });
  return out;
}

/*
  熟悉度合併規則（Howard 2026-12-13）：
  - 以「最近一次有效的使用者操作」為準：比較各原始字義最後一次評價／標記的時間（lastStudiedAt 與作答紀錄時間取較晚者）。
  - 無法判斷先後（時間相同或有缺漏）時，採較保守（較低）的熟悉度，避免高估學習程度。
  - 尚未學習（0）不是有效的學習操作：只要有一方學習過，就以學習過的紀錄為準，不會把學過的字義歸零。
  levels：[{ level, at }]（at＝最後有效操作時間，未知為 null）→ 回傳最後採用的 { level, at, rule }
*/
export function pickLevel(list) {
  const studied = (list || []).filter(x => x && Number.isInteger(x.level) && x.level > 0);
  if (!studied.length) return { level: 0, at: null, rule: 'none' };
  if (studied.length === 1) return { level: studied[0].level, at: studied[0].at || null, rule: 'only' };
  const known = studied.every(x => Number.isFinite(x.at) && x.at > 0);
  if (known) {
    const max = Math.max(...studied.map(x => x.at));
    const top = studied.filter(x => x.at === max);
    if (top.length === 1) return { level: top[0].level, at: max, rule: 'latest' };
    const lv = Math.min(...top.map(x => x.level));
    return { level: lv, at: max, rule: 'tie-conservative' };
  }
  const lv = Math.min(...studied.map(x => x.level));
  const at = Math.max(0, ...studied.map(x => (Number.isFinite(x.at) ? x.at : 0))) || null;
  return { level: lv, at, rule: 'unknown-conservative' };
}
/* 歷史快照（沒有時間資訊）合併兩個熟悉度：學過的優先；都學過取較低者 */
export function combineLevelNoTime(a, b) {
  if (!(a > 0)) return b > 0 ? b : (a || 0);
  if (!(b > 0)) return a;
  return Math.min(a, b);
}

/* 學習單位的出處是否符合條件（任一出處同時符合全部條件即可）。Y／P／O：Set 或 null；K：Set、'original'／'extended' 或 null */
export function occMatch(s, Y, P, K, O) {
  if (!Y && !P && !K && !O) return true;
  const occ = s && s._ && s._.occ;
  const kOk = k => !K || (typeof K === 'string' ? (K === 'all' || k === K) : K.has(k));
  if (!occ) {
    const x = (s && s._) || {};
    return (!Y || Y.has(x.year)) && (!P || P.has(x.part)) && (!O || O.has(x.origin)) && kOk(s && s.kind);
  }
  return occ.some(o => (!Y || Y.has(o.year)) && (!P || P.has(o.part)) && (!O || O.has(o.origin)) && kOk(o.kind));
}
/* 學習單位在指定年度（Set 或 null）中的出處；null＝全部 */
export function occIn(s, Y) {
  const occ = (s && s._ && s._.occ) || [];
  return Y ? occ.filter(o => Y.has(o.year)) : occ.slice();
}
/* 學習單位出現的年度（陣列）；舊物件沒有 _.years 時退回 _.year */
export function yearsOf(s) {
  const x = s && s._;
  if (!x) return s && s.year != null ? [s.year] : [];
  if (Array.isArray(x.years)) return x.years;
  return x.year != null ? [x.year] : [];
}
/* 學習單位出現的大題代碼（陣列） */
export function partsOf(s) {
  const occ = s && s._ && s._.occ;
  if (occ) return [...new Set(occ.map(o => o.part).filter(Boolean))];
  return s && s._ && s._.part ? [s._.part] : [];
}
/* 全部年度模式顯示合併義項的位置：第一個「原題義」出處，沒有就用最早的出處（回傳原始字義 ID） */
export function homeOf(s) {
  const occ = (s && s._ && s._.occ) || [];
  const o = occ.find(x => x.kind === 'original' && !x.cover) || occ.find(x => !x.cover) || occ[0];
  return o ? o.senseId : (s ? s.senseId : null);
}
/* 出處文字：「113 第二部分 · 第 3 題」 */
export function occSourceLabel(o) {
  const src = o && o.source;
  if (!src) return o && o.year ? String(o.year) : '';
  return `${src.year} ${src.part ? src.part.label : ''} · ${src.src || ''}${src.origin === 'passage' ? ' · 題幹／文章' : ''}`.replace(/\s+/g, ' ').trim();
}
/* 出處的義項類別文字：原題義／延伸義 1／補充…（沿用原始資料的 slotLabel） */
export function occKindLabel(o) {
  const k = (o && o.slotLabel) || (o && o.kind === 'original' ? '原題義' : '延伸義');
  return o && o.cover ? k + '・複合欄位' : k;   // v8.8.0：複合欄位也列出這個用法（例句屬於其他用法）
}
