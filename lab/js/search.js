/* ==========================================================================
   篩選、搜尋、排序（純計算，不操作畫面）
   兩層比對：
   - 詞條層條件：字詞類型、多義字、多詞性、歷屆重複、收藏、學習狀態、字母、單字搜尋
   - 字義層條件：年度、大題、出處類型、字義類型（原題／延伸）、詞性、熟悉度、中文／詞性／例句／來源搜尋
   詞條至少有一個字義通過全部字義層條件才會列出；結果同時回報「唯一詞條數」與「符合字義數」。
   ========================================================================== */
import { normalizeForMatch } from './ui.js';
import { cmpAlpha, getData, TYPE_FILTERS, POS_NAMES } from './data.js';
import { occMatch } from './canon.js';
import * as store from './store.js';
import { entryLevel, meanLevel, isLearned, isFavAny } from './progress.js';
import * as mine from './mine/mstore.js';

export const SCOPES = [
  { key: 'en',  label: '英文單字' },
  { key: 'zh',  label: '中文意思' },
  { key: 'pos', label: '詞性' },
  { key: 'ex',  label: '例句' },
  { key: 'src', label: '學測來源' },
];

export const SORTS = [
  { key: 'alpha',     label: '字母 A → Z' },
  { key: 'alphaDesc', label: '字母 Z → A' },
  { key: 'yearNew',   label: '年度 新 → 舊' },
  { key: 'yearOld',   label: '年度 舊 → 新' },
  { key: 'question',  label: '題號（依年度、大題）' },
  { key: 'levelAsc',  label: '熟悉度 低 → 高' },
  { key: 'levelDesc', label: '熟悉度 高 → 低' },
  { key: 'freq',      label: '出現頻率 高 → 低' },
  { key: 'random',    label: '隨機排序' },
];

export const SENSE_THRESHOLDS = [0, 3, 4, 5];

export function defaultState() {
  return {
    q: '',
    scopes: SCOPES.map(s => s.key),
    years: [], parts: [], origins: [], kinds: [], posGroups: [], types: [], levels: [],
    minSenses: 0, multiPos: false, repeated: false,
    fav: '',       // '' | 'fav' | 'unfav'
    learned: '',   // '' | 'learned' | 'unlearned'
    letter: '',
    sort: 'alpha',
    seed: 1,
    tags: [],      // Phase 8：個人標籤（字義層條件；詞條的標籤套用到全部字義）
    tagMode: 'any',// any＝任一標籤、all＝同時具有全部標籤
  };
}

export function sanitizeState(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return d;
  const arr = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(ok))] : [];
  const str = x => typeof x === 'string';
  const scopes = arr(s.scopes, x => SCOPES.some(sc => sc.key === x));
  return {
    q: str(s.q) ? s.q.slice(0, 200) : '',
    scopes: scopes.length ? scopes : d.scopes,
    years: arr(s.years, x => Number.isInteger(x)),
    parts: arr(s.parts, str),
    origins: arr(s.origins, x => x === 'options' || x === 'passage'),
    kinds: arr(s.kinds, x => x === 'original' || x === 'extended'),
    posGroups: arr(s.posGroups, x => ['n', 'v', 'adj', 'adv', 'other'].includes(x)),
    types: arr(s.types, x => TYPE_FILTERS.some(t => t.key === x)),
    levels: arr(s.levels, x => Number.isInteger(x) && x >= 0 && x <= 4),
    minSenses: SENSE_THRESHOLDS.includes(s.minSenses) ? s.minSenses : 0,
    multiPos: !!s.multiPos,
    repeated: !!s.repeated,
    fav: s.fav === 'fav' || s.fav === 'unfav' ? s.fav : '',
    learned: s.learned === 'learned' || s.learned === 'unlearned' ? s.learned : '',
    letter: str(s.letter) && /^([a-z]|#)$/.test(s.letter) ? s.letter : '',
    sort: SORTS.some(x => x.key === s.sort) ? s.sort : 'alpha',
    seed: Number.isInteger(s.seed) && s.seed > 0 ? s.seed : 1,
    tags: arr(s.tags, x => typeof x === 'string' && /^T(-[a-z]{2,12}|[A-Z0-9]{6,24})$/.test(x)),
    tagMode: s.tagMode === 'all' ? 'all' : 'any',
  };
}

export function activeFilterCount(s, ignoreFav) {
  return s.years.length + s.parts.length + s.origins.length + s.kinds.length + s.posGroups.length
    + s.types.length + s.levels.length + (s.minSenses ? 1 : 0) + (s.multiPos ? 1 : 0) + (s.repeated ? 1 : 0)
    + (s.fav && !ignoreFav ? 1 : 0) + (s.learned ? 1 : 0) + (s.letter ? 1 : 0) + ((s.tags || []).length ? 1 : 0);
}
export function hasSenseFilters(s) {
  return !!(s.years.length || s.parts.length || s.origins.length || s.kinds.length || s.posGroups.length || s.levels.length || (s.tags || []).length);
}

/* 詞性搜尋：支援 adj / adj. / 形容詞 / 動詞 等寫法 */
function posQuery(q) {
  const t = q.replace(/[.\s]+$/g, '').replace(/^\s+/, '');
  if (!t) return null;
  const names = (getData() && getData().posNames) || POS_NAMES;
  const hits = new Set();
  Object.keys(names).forEach(k => {
    if (names[k] === t || (t === '動詞' && /動詞$/.test(names[k]) && k !== 'aux')) hits.add(k);
  });
  return { raw: t, names: hits, latin: /^[a-z-]+$/.test(t) };
}
function matchPos(tokens, pq) {
  if (!pq) return false;
  for (const p of tokens) {
    if (p === pq.raw || pq.names.has(p)) return true;
    if (pq.latin && p.startsWith(pq.raw)) return true;
  }
  return false;
}
function senseMatchesQuery(s, nq, sc, pq) {
  const h = s._.hay;
  if (sc.en && h.en.indexOf(nq) !== -1) return true;
  if (sc.zh && h.zh.indexOf(nq) !== -1) return true;
  if (sc.pos && matchPos(h.pos, pq)) return true;
  if (sc.ex && (h.ex.indexOf(nq) !== -1 || h.exzh.indexOf(nq) !== -1)) return true;
  if (sc.src && h.src.indexOf(nq) !== -1) return true;
  return false;
}

/* --------------------------------------------------------------------------
   v8.4.1：搜尋結果依符合程度排列
   有搜尋字時，先依符合程度分成 7 級，同一級內再依使用者選的排序方式（字母、年度、熟悉度…）。
   原則：詞條本身符合 → 字義內容符合 → 只有例句符合；同一層裡「完全相同」優先於「開頭相同」與「包含」。
   只看目前勾選的搜尋範圍，也只看通過其他篩選條件的字義；沒有搜尋字時排序與 v8.4.0 完全相同。
     0 英文單字完全相同（詞條本身，含原始寫法與變化形，例如 matches → match）
     1 字義列出的英文詞形完全相同（例如 absolutely → absolute 的字義），或某一項中文意思完全相同（「獲得、確保」的「確保」）
     2 英文單字以搜尋字開頭，含片語中的某個字（例如 secur → secure、take → take on）
     3 英文單字在其他位置包含搜尋字（例如 secure → insecure）
     4 字義中的英文（衍生字、搭配詞，例如 take the initiative）包含搜尋字
     5 中文意思、詞性或學測來源符合
     6 只有例句符合
   -------------------------------------------------------------------------- */
export const MATCH_RANKS = [
  '英文單字完全相同',
  '字義詞形或中文意思完全相同',
  '英文單字開頭相同',
  '英文單字包含搜尋字',
  '字義中的英文包含搜尋字',
  '中文意思、詞性或學測來源符合',
  '只有例句符合',
];
const ZH_SEP = /[\s\u0001、，,；;／/。．.：:（）()「」『』［］\[\]〔〕【】<>＜＞《》…~～=＝+＋|｜!！?？]+/;
const formCache = new WeakMap();
const zhCache = new WeakMap();
function wordForms(e) {
  let f = formCache.get(e);
  if (!f) { f = [...new Set(String(e._.hayWord || '').split('\u0001').map(x => x.trim()).filter(Boolean))]; formCache.set(e, f); }
  return f;
}
/* 字義列出的英文詞形（跨年度合併的學習單位：每個原始字義的詞形都算） */
function senseForms(s) {
  let f = formCache.get(s);
  if (!f) {
    const d = getData();
    const raw = d && d.rawSenseById;
    const out = new Set();
    const add = v => { const t = normalizeForMatch(String(v || '')).trim(); if (t) out.add(t); };
    add(s.form);
    ((s._ && s._.members) || []).forEach(id => { const r = raw && raw.get(id); if (r) add(r.form); });
    f = [...out];
    formCache.set(s, f);
  }
  return f;
}
function zhItems(s) {
  let z = zhCache.get(s);
  if (!z) { z = new Set(String(s._.hay.zh || '').split(ZH_SEP).filter(Boolean)); zhCache.set(s, z); }
  return z;
}
/* 搜尋字出現在某個英文字的開頭（整串開頭，或前一個字元不是英文字母、數字、撇號） */
function startsWord(str, q) {
  let i = str.indexOf(q);
  while (i !== -1) {
    if (i === 0 || !/[a-z0-9']/.test(str[i - 1])) return true;
    i = str.indexOf(q, i + 1);
  }
  return false;
}
export function matchRank(e, matched, nq, sc, pq) {
  let best = 6;
  if (sc.en) {
    for (const f of wordForms(e)) {
      if (f === nq) return 0;
      if (best > 2 && startsWord(f, nq)) best = 2;
      else if (best > 3 && f.indexOf(nq) !== -1) best = 3;
    }
  }
  for (const s of e.senses || []) {
    if (best <= 1) break;
    if (matched && !matched.has(s.senseId)) continue;
    const h = s._.hay;
    /* 搜尋詞性（adv.、形容詞…）時，字義文字裡的詞性標記不算「字義中的英文」 */
    const posHit = !!(sc.pos && matchPos(h.pos, pq));
    if (sc.en) {
      if (senseForms(s).includes(nq)) { best = 1; break; }
      if (best > 4 && !posHit && h.en.indexOf(nq) !== -1) best = 4;
    }
    if (sc.zh && h.zh.indexOf(nq) !== -1) { if (zhItems(s).has(nq)) { best = 1; break; } if (best > 5) best = 5; }
    if (best > 5 && (posHit || (sc.src && h.src.indexOf(nq) !== -1))) best = 5;
  }
  return best;
}

/*
  回傳 { items: [{ e, matched: Set<senseId>|null, rank? }], entryCount, senseCount, ranked }
  matched 為 null 表示全部字義都符合（沒有字義層條件時）。
  ranked：有搜尋字時為 true，items 先依符合程度（rank 0～6，見 MATCH_RANKS）再依 state.sort 排列。
  opts.forceFav：「我的單字本」頁固定只列出收藏。
  opts.base：Phase 8 單字本（Map<entryId, Set<senseId>>）；只列出單字本中的詞條與字義。
*/
export function filterAndSort(data, state, opts = {}) {
  const nq = normalizeForMatch(state.q.trim());
  const pq = nq ? posQuery(nq) : null;
  const sc = Object.fromEntries(state.scopes.map(k => [k, true]));
  const Y = state.years.length ? new Set(state.years) : null;
  const P = state.parts.length ? new Set(state.parts) : null;
  const O = state.origins.length ? new Set(state.origins) : null;
  const K = state.kinds.length ? new Set(state.kinds) : null;
  const G = state.posGroups.length ? state.posGroups : null;
  const L = state.levels.length ? new Set(state.levels) : null;
  const T = state.types.length ? TYPE_FILTERS.filter(t => state.types.includes(t.key)) : null;
  const tagIds = (state.tags || []).length && mine.isReady() ? state.tags : null;
  const TG = tagIds ? new Set(mine.senseIdsForTags(tagIds, state.tagMode)) : null;
  const B = opts.base || null;
  const senseFilter = !!(Y || P || O || K || G || L || TG || B);
  const OCC = !!(Y || P || O || K);
  const fav = opts.forceFav ? 'fav' : state.fav;

  const items = [];
  let senseCount = 0;
  for (const e of data.entries) {
    const bset = B ? B.get(e.entryId) : null;
    if (B && !bset) continue;
    if (T && !T.some(t => t.test(e))) continue;
    if (state.minSenses && (e.senses || []).length < state.minSenses) continue;
    if (state.multiPos && !e._.multiPos) continue;
    if (state.repeated && !e._.repeated) continue;
    if (state.letter && e._.letter !== state.letter) continue;
    if (fav === 'fav' && !isFavAny(e)) continue;
    if (fav === 'unfav' && isFavAny(e)) continue;
    if (state.learned === 'learned' && !isLearned(e)) continue;
    if (state.learned === 'unlearned' && isLearned(e)) continue;

    const wordHit = nq && sc.en && e._.hayWord.indexOf(nq) !== -1;
    let matched = null;
    if (senseFilter || (nq && !wordHit)) {
      matched = new Set();
      for (const s of e.senses || []) {
        const x = s._;
        if (bset && !bset.has(s.senseId)) continue;
        if (TG && !TG.has(s.senseId)) continue;
        /* v8.3.0：跨年度合併的義項有多個出處；任一出處同時符合年度／大題／來源／類別即可 */
        if (OCC && !occMatch(s, Y, P, K, O)) continue;
        if (G && !G.some(g => x.posGroups.has(g))) continue;
        if (L && !L.has(store.getSenseLevel(s.senseId))) continue;
        if (nq && !wordHit && !senseMatchesQuery(s, nq, sc, pq)) continue;
        matched.add(s.senseId);
      }
      if (!matched.size) continue;
    }
    senseCount += matched ? matched.size : (e.senses || []).length;
    items.push(nq ? { e, matched, rank: matchRank(e, matched, nq, sc, pq) } : { e, matched });
  }
  let sorted = sortItems(items, state.sort, state.seed);
  if (nq) {
    /* v8.4.1：完全相同的單字排最前；同一級內保留 sortItems 的順序（含隨機排序） */
    const buckets = MATCH_RANKS.map(() => []);
    sorted.forEach(it => buckets[it.rank].push(it));
    sorted = buckets.flat();
  }
  return { items: sorted, entryCount: items.length, senseCount, ranked: !!nq };
}

export function sortItems(list, sort, seed) {
  const a = list.slice();
  const cache = new Map();
  const lv = it => { let v = cache.get(it.e.entryId); if (v === undefined) { v = entryLevel(it.e) * 10 + meanLevel(it.e); cache.set(it.e.entryId, v); } return v; };
  const rank = it => it.e._.alphaRank;
  switch (sort) {
    case 'alphaDesc': a.sort((x, y) => rank(y) - rank(x)); break;
    case 'yearNew': a.sort((x, y) => (y.e._.maxYear - x.e._.maxYear) || (x.e._.orderNew - y.e._.orderNew) || cmpAlpha(x.e, y.e)); break;
    case 'yearOld': a.sort((x, y) => (x.e._.orderOld - y.e._.orderOld) || cmpAlpha(x.e, y.e)); break;
    case 'question': a.sort((x, y) => {
      const p = x.e._.orderQ, q = y.e._.orderQ;
      return (p[0] - q[0]) || (p[1] - q[1]) || (p[2] - q[2]) || (p[3] - q[3]) || cmpAlpha(x.e, y.e);
    }); break;
    case 'levelAsc': a.sort((x, y) => (lv(x) - lv(y)) || (rank(x) - rank(y))); break;
    case 'levelDesc': a.sort((x, y) => (lv(y) - lv(x)) || (rank(x) - rank(y))); break;
    case 'freq': a.sort((x, y) => (y.e._.freq - x.e._.freq) || (y.e._.years.length - x.e._.years.length) || (rank(x) - rank(y))); break;
    case 'random': {
      const rnd = mulberry32(seed || 1);
      a.sort((x, y) => rank(x) - rank(y));
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      break;
    }
    default: a.sort((x, y) => rank(x) - rank(y));
  }
  return a;
}

function mulberry32(s) {
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
