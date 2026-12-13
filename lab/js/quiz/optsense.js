/* ==========================================================================
   v8.2.4 測驗選項字義對應檢查（建置工具、稽核工具、單元測試、教師題庫匯入共用；純計算，可在 Node.js 執行）

   每一個選項依「它代表什麼」分類，再檢查字義 ID：
     字彙選項（必須對應到一個字義，字義覆蓋率要 100%）
       lexical-word   英文字詞選項：中翻英、克漏字選擇、學測詞彙模擬（含變化後的字形，如 praised、siblings）
       lexical-phrase 介系詞題的正確答案（對應字庫的片語字義）
       sense-gloss    中文字義選項：英翻中、聽音辨義，以及多義字／熟字僻義中來自字庫的選項
       match-pair     配對題的英文與中文（每組一個字義）
     非字彙選項（本身不是任何字詞的字義，依設計不對應字義 ID，另外統計）
       context-gloss  審查修訂題（curated）自寫的中文語境誘答：是「這個字在本句的錯誤解讀」，不是任何英文字的字義
       function-word  介系詞題的誘答：介系詞或副詞小品詞放進這個片語不成立，沒有可對應的字義
       pos-label      詞性辨識題的選項：名詞、動詞、形容詞、副詞（文法類別）
   字義 ID 只能來自題目資料中明確記錄的 senseId（學測字庫 R111-0001-O 或模擬測驗補充字彙 SUP0001-1），
   不依拼字或中文推測；檢查只確認記錄的字義存在、而且與選項文字一致（英文字形、中文字義）。
   ========================================================================== */
import { senseAny, entryOfSense, isSupplementSense, LEX_SENSE_RE, SUP_SENSE_RE } from '../data.js';
import { normEn } from './lang.js';
import { allForms, baseOfIrregular } from './inflect.js';

export const OPTION_KINDS = Object.freeze({
  'lexical-word': '英文字詞選項',
  'lexical-phrase': '片語正解（介系詞題）',
  'sense-gloss': '中文字義選項',
  'match-pair': '配對組',
  'context-gloss': '語境誘答（審查修訂題自寫的中文，非字義）',
  'function-word': '搭配詞誘答（介系詞／副詞小品詞）',
  'pos-label': '詞性標籤',
});
export const LEXICAL_KINDS = new Set(['lexical-word', 'lexical-phrase', 'sense-gloss', 'match-pair']);
export const NON_LEXICAL_KINDS = new Set(['context-gloss', 'function-word', 'pos-label']);
export const STATUS_LABEL = { ok: '已對應字義', missing: '缺少字義 ID', invalid: '字義 ID 不存在', mismatch: '字義與選項文字不符', na: '非字彙選項（不需字義）' };

/* 詞性辨識題的四個選項（與 generate.js POS_OPTIONS 相同） */
export const POS_LABEL_TEXTS = new Set(['名詞（n.）', '動詞（v.）', '形容詞（adj.）', '副詞（adv.）']);
/* 介系詞題可能出現的介系詞與副詞小品詞（與 generate.js PREPS 相同，另含 PREP_CONFUSE 中的 before、below、between 等） */
export const FUNCTION_WORDS = new Set(['about', 'above', 'across', 'after', 'against', 'along', 'among', 'around', 'at', 'away', 'back', 'before', 'below',
  'beneath', 'between', 'beyond', 'by', 'down', 'except', 'for', 'from', 'in', 'inside', 'into', 'of', 'off', 'on', 'onto', 'out', 'over', 'round',
  'through', 'to', 'toward', 'towards', 'under', 'up', 'upon', 'with', 'within', 'without']);

const optText = o => (o && typeof o === 'object' ? String(o.text == null ? '' : o.text) : String(o == null ? '' : o));
const isZh = t => /[㐀-鿿豈-﫿]/.test(t);
export function senseIdFormatOk(sid) { return typeof sid === 'string' && (LEX_SENSE_RE.test(sid) || SUP_SENSE_RE.test(sid)); }

/* 字義的顯示資料（字庫或補充字彙） */
export function senseBrief(data, sid) {
  const s = senseAny(data, sid);
  if (!s) return null;
  const e = entryOfSense(data, sid);
  const pos = s.posRaw ? String(s.posRaw).trim() : (s.pos && s.pos.length ? s.pos.map(p => p + '.').join('/') : '');
  return {
    senseId: sid, entryId: e ? e.entryId : null, word: String(s.form || (e && e.headword) || '').trim(), headword: e ? e.headword : '',
    pos, gloss: String(s.gloss || s.meaning || '').trim(), supplement: isSupplementSense(data, sid), group: posGroup(s.pos),
  };
}
function posGroup(pos) {
  const g = new Set((pos || []).map(p => String(p).toLowerCase()).map(p => (p === 'n' ? 'n' : ['v', 'vt', 'vi', 'linking-v', 'pp'].includes(p) ? 'v' : p === 'adj' ? 'adj' : p === 'adv' ? 'adv' : 'other')));
  return g.size === 1 ? [...g][0] : null;
}

/* 英文選項是否為該字義目標字的原形或常見變化（praised／siblings／shattered；克漏字句首大寫） */
export function formMatches(text, word, group) {
  const t = normEn(text), w = normEn(word);
  if (!t || !w) return false;
  if (t === w) return true;
  if (/\s/.test(w)) return false; // 片語只接受完全相同
  const forms = new Set([...allForms(w, group || null), ...allForms(w, null)]);
  // 重複字尾子音（transferred、admitted）：inflect.js 不確定時不產生，這裡只用來比對已記錄的字形
  const last = w[w.length - 1];
  if (/[bdgklmnprt]/.test(last)) { forms.add(w + last + 'ed'); forms.add(w + last + 'ing'); }
  if (forms.has(t)) return true;
  if (baseOfIrregular(t) === w) return true;
  return false;
}
const glossLabel = b => `${b.pos ? b.pos + ' ' : ''}${b.gloss}`;

/*
  題目每個選項的分類與檢查結果：
  [{ index, text, kind, senseId, status:'ok'|'missing'|'invalid'|'mismatch'|'na', note, sense(senseBrief|null), correct }]
  配對題（題庫中的單一字義項目）回傳一筆 match-pair；輸入題回傳空陣列（沒有選項）。
*/
/*
  fixes（選用）：已發布的題庫品質修正（data/quiz/quality-fixes.json），讓檢查與題庫實際顯示的文字一致
    glossFixes：{ senseId: { from, to } } 中文教學註記改顯示 to；targetFixes：{ senseId: { from, to } } 英文字形修正
*/
export function checkOptions(q, data, fixes = null) {
  const type = q && q.questionType;
  if (!q || !type) return [];
  const fx = fixes || {};
  if (type === 'matching') {
    if (Array.isArray(q.pairs)) return q.pairs.map((p, i) => checkPair(data, p, i, fx));
    return [checkPair(data, { senseId: q.senseId, word: q.questionText, meaning: q.correctAnswer }, 0, fx)];
  }
  const opts = Array.isArray(q.options) ? q.options : [];
  if (!opts.length) return [];
  const correctIdx = Number.isInteger(q.correctIndex) ? q.correctIndex : opts.findIndex(o => normEn(optText(o)) === normEn(q.correctAnswer));
  const curated = q.source === 'curated' || q.source === 'mock-authored' || q.source === 'teacher-import';
  return opts.map((o, i) => {
    const text = optText(o).trim();
    const sid = o && typeof o === 'object' && o.senseId ? String(o.senseId) : null;
    const correct = i === correctIdx;
    const r = { index: i, text, kind: null, senseId: sid, status: 'ok', note: '', sense: null, correct };
    let kind;
    switch (type) {
      case 'word-choice': case 'cloze-choice': case 'gsat-mock': kind = 'lexical-word'; break;
      case 'meaning-choice': case 'listening': kind = 'sense-gloss'; break;
      case 'polysemy': case 'rare-sense': kind = sid || !curated || correct ? 'sense-gloss' : 'context-gloss'; break;
      case 'preposition': kind = correct ? 'lexical-phrase' : (sid ? 'lexical-phrase' : 'function-word'); break;
      case 'pos-choice': kind = 'pos-label'; break;
      default: kind = sid ? 'sense-gloss' : 'lexical-word';
    }
    r.kind = kind;
    if (NON_LEXICAL_KINDS.has(kind)) {
      r.status = 'na';
      if (kind === 'pos-label' && !POS_LABEL_TEXTS.has(text)) { r.status = 'mismatch'; r.note = '詞性題選項不是四種詞性標籤之一'; }
      if (kind === 'function-word' && !FUNCTION_WORDS.has(normEn(text))) { r.status = 'mismatch'; r.note = '介系詞題誘答不是介系詞或副詞小品詞'; }
      if (kind === 'context-gloss' && !isZh(text)) { r.status = 'mismatch'; r.note = '語境誘答應為中文'; }
      return r;
    }
    if (!sid) { r.status = 'missing'; r.note = '選項沒有記錄字義 ID'; return r; }
    if (!senseIdFormatOk(sid)) { r.status = 'invalid'; r.note = `字義 ID 格式不正確：${sid}`; return r; }
    const b = shown(senseBrief(data, sid), fx, type);
    if (!b) { r.status = 'invalid'; r.note = `字義 ID 不在字庫或補充字彙中：${sid}`; return r; }
    r.sense = b;
    if (correct && q.senseId && sid !== q.senseId) { r.status = 'mismatch'; r.note = `正確答案的字義 ID（${sid}）與題目字義（${q.senseId}）不同`; return r; }
    if (kind === 'lexical-word') {
      if (!formMatches(text, b.word, b.group) && !(b.altWord && formMatches(text, b.altWord, b.group))) { r.status = 'mismatch'; r.note = `選項「${text}」不是字義目標字「${b.word}」或其變化形`; }
    } else if (kind === 'lexical-phrase') {
      if (!normEn(b.word).split(/\s+/).includes(normEn(text))) { r.status = 'mismatch'; r.note = `片語「${b.word}」不含選項「${text}」`; }
    } else if (kind === 'sense-gloss') {
      const ok = text === b.gloss || text === glossLabel(b);
      // 審查修訂題的正確答案文字由教師改寫（字義 ID 仍是題目字義）：只要求與題目字義相同
      if (!ok && !(curated && correct)) { r.status = 'mismatch'; r.note = `選項「${text}」與字義「${glossLabel(b)}」不符`; }
    }
    return r;
  });
}
/* 套用已發布的品質修正後，題目實際顯示的英文與中文 */
function shown(b, fx, type) {
  if (!b) return b;
  const g = fx.glossFixes && fx.glossFixes[b.senseId];
  const t0 = fx.targetFixes && fx.targetFixes[b.senseId];
  const t = t0 && (!Array.isArray(t0.types) || t0.types.includes(type)) ? t0 : null;
  if (!g && !t) return b;
  return { ...b, gloss: g && b.gloss.includes(g.from) ? b.gloss.split(g.from).join(g.to) : b.gloss, word: t && normEn(b.word) === normEn(t.from) ? t.to : b.word, altWord: t ? b.word : null };
}
function checkPair(data, p, i, fx) {
  const sid = p && p.senseId ? String(p.senseId) : null;
  const r = { index: i, text: `${p && p.word || ''}＝${p && p.meaning || ''}`, kind: 'match-pair', senseId: sid, status: 'ok', note: '', sense: null, correct: true };
  if (!sid) { r.status = 'missing'; r.note = '配對組沒有字義 ID'; return r; }
  const b = shown(senseBrief(data, sid), fx, 'matching');
  if (!b) { r.status = 'invalid'; r.note = `字義 ID 不存在：${sid}`; return r; }
  r.sense = b;
  if (normEn(p.word) !== normEn(b.word)) { r.status = 'mismatch'; r.note = `配對英文「${p.word}」與字義目標字「${b.word}」不符`; }
  else if (String(p.meaning || '').trim() !== b.gloss) { r.status = 'mismatch'; r.note = `配對中文「${p.meaning}」與字義「${b.gloss}」不符`; }
  return r;
}

/* 一題是否所有字彙選項都已對應字義（非字彙選項不計） */
export function questionCovered(q, data, fixes = null) {
  return checkOptions(q, data, fixes).every(r => r.status === 'ok' || r.status === 'na');
}
/* 錯誤訊息（validate.js、建置工具使用） */
export function optionProblems(q, data, fixes = null) {
  return checkOptions(q, data, fixes).filter(r => r.status !== 'ok' && r.status !== 'na')
    .map(r => `選項 ${String.fromCharCode(65 + r.index)}「${r.text}」${STATUS_LABEL[r.status]}${r.note ? `：${r.note}` : ''}`);
}

/*
  模擬測驗補充字彙檔（data/supplement/mock-vocab.json）的完整檢查（建置工具、稽核工具、單元測試使用）：
  - 格式、ID 格式與唯一性（不可與字庫 ID 重複）、必要欄位（英文、詞性、中文字義、英文例句、例句翻譯、使用的題目）；
  - 不可標示為學測字彙（isGsatSource 必須為 false，字義不可有 year／source／recordId）；
  - registry：永久 ID 對照（data/supplement/id-registry.json），已發布的 ID 不可消失或改指其他字詞；
  - questions：使用補充字彙的題目（學測模擬題）。每個補充字義都必須被某個選項使用，usedIn 必須與題目的選項一致；
  - 字庫已收錄同一個字時必須寫 lexiconEntryId，而且補充的字義不可與字庫同詞性的字義重疊（應改為對應字庫字義）。
  回傳 { errors:[], warnings:[], stats:{ entries, senses } }
*/
export function validateSupplement(raw, data, { registry = null, questions = [], zhOverlap = null } = {}) {
  const errors = [], warnings = [];
  const err = m => errors.push(m);
  if (!raw || raw.format !== 'gsat-vocabulary-lab/supplement-vocabulary') { err('format 必須是 gsat-vocabulary-lab/supplement-vocabulary'); return { errors, warnings, stats: null }; }
  if (raw.isGsatSource !== false) err('isGsatSource 必須為 false（補充字彙不是歷屆學測字彙）');
  if (!Array.isArray(raw.entries)) { err('缺少 entries'); return { errors, warnings, stats: null }; }
  const eids = new Set(), sids = new Set(), heads = new Map();
  let senses = 0;
  const lexHead = new Map();
  (data && data.entries ? data.entries : []).forEach(e => { lexHead.set(normEn(e.headword), e); (e.variants || []).forEach(v => lexHead.set(normEn(v), e)); });
  raw.entries.forEach((e, i) => {
    const at = `entries[${i}]（${e && e.headword}）`;
    if (!e || !/^SUP\d{4}$/.test(String(e.entryId))) { err(`${at}：entryId 格式必須是 SUP0001`); return; }
    if (eids.has(e.entryId)) err(`${at}：entryId 重複 ${e.entryId}`);
    if (data && data.byId && data.byId.has(e.entryId)) err(`${at}：entryId 與字庫重複`);
    eids.add(e.entryId);
    if (typeof e.headword !== 'string' || !/^[A-Za-z][A-Za-z' -]*$/.test(e.headword)) err(`${at}：headword 必須是英文`);
    const hk = normEn(e.headword);
    if (heads.has(hk)) err(`${at}：與 ${heads.get(hk)} 是同一個英文字，請把字義放在同一個詞條`);
    heads.set(hk, e.entryId);
    if (e.category !== 'mock-supplement') err(`${at}：category 必須是 mock-supplement`);
    const lexE = lexHead.get(hk);
    if (lexE && e.lexiconEntryId !== lexE.entryId) err(`${at}：字庫已收錄 ${e.headword}（${lexE.entryId}），必須記錄 lexiconEntryId 並確認字庫沒有這個字義`);
    if (e.lexiconEntryId && !(data && data.byId && data.byId.has(e.lexiconEntryId))) err(`${at}：lexiconEntryId ${e.lexiconEntryId} 不在字庫中`);
    if (!Array.isArray(e.senses) || !e.senses.length) { err(`${at}：沒有字義`); return; }
    e.senses.forEach((s, j) => {
      const sat = `${at} senses[${j}]`;
      senses++;
      if (!s || !new RegExp(`^${e.entryId}-\\d{1,2}$`).test(String(s.senseId))) { err(`${sat}：senseId 必須是 ${e.entryId}-1 格式`); return; }
      if (sids.has(s.senseId)) err(`${sat}：senseId 重複 ${s.senseId}`);
      if (data && data.senseById && data.senseById.has(s.senseId)) err(`${sat}：senseId 與字庫重複`);
      sids.add(s.senseId);
      if (!Array.isArray(s.pos) || !s.pos.length || !s.posRaw) err(`${sat}：缺少詞性（pos、posRaw）`);
      if (!s.gloss || !/[㐀-鿿]/.test(s.gloss) || /[A-Za-z]/.test(s.gloss)) err(`${sat}：gloss 必須是繁體中文字義`);
      if (s.text !== `${s.posRaw} ${s.gloss}`) err(`${sat}：text 必須是「詞性＋空格＋字義」`);
      if (!s.example || !s.example.en || !s.example.zh) err(`${sat}：缺少英文例句或例句中文翻譯`);
      else if (!new RegExp(`\\b${e.headword.slice(0, Math.max(3, e.headword.length - 3)).replace(/[^A-Za-z]/g, '')}`, 'i').test(s.example.en)) warnings.push(`${sat}：例句中找不到 ${e.headword}`);
      if (s.year != null || s.source != null || s.recordId != null) err(`${sat}：補充字彙不可有學測年度、出處或原始詞卡（year／source／recordId）`);
      if (!Array.isArray(s.usedIn) || !s.usedIn.length) err(`${sat}：usedIn 必須列出使用這個字義的題目選項`);
      if (lexE && zhOverlap) (lexE.senses || []).forEach(ls => {
        const lg = String(ls.gloss || ls.meaning || '');
        const sameGroup = posGroup(ls.pos) === posGroup(s.pos);
        if (!ls.form && sameGroup && zhOverlap(lg, s.gloss)) err(`${sat}：字庫 ${ls.senseId}「${lg}」已有相近字義，應改為對應字庫字義`);
      });
    });
  });
  // 永久 ID：已發布的 ID 不可消失或改指其他字詞；新的 ID 必須加入 registry
  if (registry) {
    Object.entries(registry.entries || {}).forEach(([id, head]) => {
      const e = raw.entries.find(x => x && x.entryId === id);
      if (!e) err(`id-registry：已發布的詞條 ${id}（${head}）不見了（ID 不可刪除）`);
      else if (normEn(e.headword) !== normEn(head)) err(`id-registry：${id} 原本是 ${head}，現在是 ${e.headword}（ID 不可改指其他字詞）`);
    });
    Object.entries(registry.senses || {}).forEach(([id, detail]) => {
      const e = raw.entries.find(x => x && String(id).startsWith(x.entryId + '-'));
      const s = e && (e.senses || []).find(x => x.senseId === id);
      if (!s) err(`id-registry：已發布的字義 ${id}（${detail}）不見了（ID 不可刪除）`);
      else if (`${e.headword}|${s.posRaw}` !== detail) err(`id-registry：${id} 原本是 ${detail}，現在是 ${e.headword}|${s.posRaw}`);
    });
    raw.entries.forEach(e => { if (e && !(registry.entries || {})[e.entryId]) err(`id-registry：新詞條 ${e.entryId} 尚未登記`); (e && e.senses || []).forEach(s => { if (!(registry.senses || {})[s.senseId]) err(`id-registry：新字義 ${s.senseId} 尚未登記`); }); });
  }
  // usedIn 與題目選項一致；每個補充字義都要被使用
  if (questions && questions.length) {
    const actual = new Map();
    questions.forEach(q => (q.options || []).forEach(o => { if (o && SUP_SENSE_RE.test(String(o.senseId || ''))) { const a = actual.get(o.senseId) || []; a.push(`${q.questionId}|${o.text}`); actual.set(o.senseId, a); } }));
    raw.entries.forEach(e => (e && e.senses || []).forEach(s => {
      const want = (s.usedIn || []).map(u => `${u.questionId}|${u.option}`).sort().join(', ');
      const got = (actual.get(s.senseId) || []).sort().join(', ');
      if (!got) err(`${s.senseId}（${e.headword}）沒有任何題目選項使用`);
      else if (want !== got) err(`${s.senseId}（${e.headword}）usedIn（${want}）與題目選項（${got}）不一致`);
    }));
  }
  if (raw.counts && (raw.counts.entries !== eids.size || raw.counts.senses !== senses)) err(`counts 與實際數量不符（詞條 ${eids.size}、字義 ${senses}）`);
  return { errors, warnings, stats: { entries: eids.size, senses } };
}
