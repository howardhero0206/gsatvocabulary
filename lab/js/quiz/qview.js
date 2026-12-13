/* ==========================================================================
   Phase 5 自我測驗：題目與字義的顯示工具（測驗、結果、錯題本、教師審查共用）
   ========================================================================== */
import { esc } from '../ui.js';
import { TYPE_BY_KEY, SOURCE_LABEL, REVIEW_LABEL } from './types.js';
import { posLabelOf, sourceText } from './generate.js';
import { BLANK_RE } from './validate.js';
import { senseAny, entryOfSense, isSupplementSense, SUP_KIND_LABEL } from '../data.js';
import { canonId } from '../canon.js';

export const LETTERS = ['A', 'B', 'C', 'D'];
export const POS_GROUP_ZH = { n: '名詞', v: '動詞', adj: '形容詞', adv: '副詞', other: '其他詞性', multi: '多種詞性' };

/* 字義資訊（v8.2.4：也可查詢模擬測驗補充字彙；補充字彙沒有學測出處，kindLabel 為「模擬測驗補充字彙」） */
export function senseInfo(data, sid, opts = {}) {
  /* v8.3.0：預設顯示學習單位（跨年度合併後的義項）；opts.raw：題目解析與選項說明顯示出題那一年的原始字義內容。
     熟悉度與收藏一律由 store 對應到 canonical ID。 */
  const s = (opts.raw && data && data.rawSenseById && data.rawSenseById.get(sid)) || senseAny(data, sid);
  if (!s) return null;
  const e = entryOfSense(data, sid);
  const sup = isSupplementSense(data, sid);
  return {
    s, e, senseId: sid, entryId: e ? e.entryId : null,
    word: (s.form || (e && e.headword) || '').trim(), headword: e ? e.headword : '',
    pos: posLabelOf(s), gloss: s.gloss || s.meaning || '', brief: briefGloss(s), text: s.text || '', kind: s.kind,
    kindLabel: sup ? SUP_KIND_LABEL : s.kind === 'original' ? '原題字義' : '延伸字義',
    supplement: sup,
    source: sup ? '' : sourceText(s), year: sup ? null : (s._ ? s._.year : s.year),
    example: s.example && (s.example.en || s.example.zh) ? s.example : null,
  };
}
/*
  選項下方顯示用的簡短中文（v8.2.4）：字庫字義欄有時附上例句或出處（例：「極少的：minimal light(H，29)」），
  改用字庫的 meaning 欄或去掉冒號後的例句、句末的出處括號；字庫原文不變。
*/
export function briefGloss(s) {
  const g = String((s && (s.gloss || s.meaning)) || '').trim();
  const m = String((s && s.meaning) || '').trim();
  const strip = t => t.replace(/[：:].*$/, '').replace(/\s*[（(][A-Z]，\s*\d+[)）]\s*$/, '').trim();
  return strip(/[A-Za-z：:]/.test(g) && m ? m : g) || g;
}
/* 同一個詞條的其他字義（顯示「相關延伸字義」） */
export function relatedSenses(data, sid) {
  const e = data.byId.get(data.senseToEntry.get(sid));
  if (!e) return [];
  const cid = canonId(sid);
  return (e.senses || []).filter(s => s.senseId !== cid).map(s => senseInfo(data, s.senseId));
}

/* 例句：標示指定位置 spans=[[start,end]] */
export function markSpans(text, spans, cls = 'qz-hl') {
  const t = String(text || '');
  if (!Array.isArray(spans) || !spans.length) return esc(t);
  let out = '', last = 0;
  spans.slice().sort((a, b) => a[0] - b[0]).forEach(([a, b]) => {
    if (a < last || b > t.length) return;
    out += esc(t.slice(last, a)) + `<mark class="${cls}">${esc(t.slice(a, b))}</mark>`;
    last = b;
  });
  return out + esc(t.slice(last));
}
/* 題幹中的空格（___）：作答前顯示底線；fill 給定時填入答案 */
export function blankHTML(text, fill = null, ok = null) {
  return esc(String(text || '')).replace(BLANK_RE, () => fill
    ? `<span class="qz-fill${ok === true ? ' ok' : ok === false ? ' bad' : ''}">${esc(fill)}</span>`
    : '<span class="qz-blank" aria-label="空格">＿＿＿＿</span>');
}
export function typeLabel(t) { return (TYPE_BY_KEY[t] || {}).label || t; }
export function sourceBadge(q) {
  const src = SOURCE_LABEL[q.source] || '自動練習題';
  const rv = q.source === 'mock-authored' || q.source === 'teacher-import' || q.source === 'curated'
    ? (REVIEW_LABEL[q.reviewStatus] || '') + (q.reviewBy === 'local' ? '（本機審查）' : '')
    : '';
  return `<span class="badge outline qz-src" title="${esc(src)}">${esc(src)}</span>${rv ? `<span class="badge ${q.reviewStatus === 'approved' ? 'accent' : ''}">${esc(rv)}</span>` : ''}`;
}

/* 選項的補充說明（結果頁、錯題本）：有字義 ID 時顯示該字詞、詞性與中文 */
export function optionDetail(data, q, opt, sid = opt && opt.senseId) {
  if (sid) {
    const si = senseInfo(data, sid, { raw: true });
    if (si) {
      if (q.type === 'meaning-choice' || q.type === 'listening') return `${si.word}（${si.pos || '—'}）`;
      if (q.type === 'polysemy' || q.type === 'rare-sense') return si.senseId === q.senseId ? '' : `${si.word}`;
      // 學測詞彙模擬題（v8.2.4）：每個選項都顯示這個字在本題語境的詞性與中文；選項是變化形（praised、siblings）時另外標出原形
      if (q.type === 'gsat-mock') {
        const base = si.word && opt && String(opt.text || '').trim().toLowerCase() !== si.word.toLowerCase() ? `（原形 ${si.word}）` : '';
        return `${si.pos ? si.pos + ' ' : ''}${si.brief || si.gloss}${base}`;
      }
      return `${si.pos ? si.pos + ' ' : ''}${si.gloss}`;
    }
  }
  return '';
}
/*
  依拼字查字庫（v8.2.4 起測驗選項不再使用：同一個字可能有多個字義，依拼字顯示不一定是本題的字義；
  學測詞彙模擬題改為每個選項記錄字義 ID）。保留給舊程式呼叫。
*/
export function lexiconGlossOf(data, word, lookups) {
  if (!lookups) return null;
  const gl = lookups.wordGlosses(word);
  return gl && gl.length ? [...new Set(gl)].slice(0, 3).join('；') : null;
}

/* 「介系詞＋關係代名詞」的正式關係詞組（for which、to whom…）：口語常用 why／where 或把介系詞放句尾，提示要說清楚 */
const REL_PHRASE = /^(about|across|after|against|among|at|before|behind|beneath|beside|between|beyond|by|during|for|from|in|into|of|on|over|through|throughout|to|toward|towards|under|upon|with|within|without) (which|whom|whose)$/i;
export function isRelativePhrase(answer) { return REL_PHRASE.test(String(answer || '').trim().replace(/\s+/g, ' ')); }

/* 聽力、拼字題的提示文字 */
export function hintHTML(q) {
  const h = q.hint;
  if (!h) return '';
  if (q.type === 'cloze-typing') {
    // 多字答案：由標準答案算出每個字的首字母與字母數（題庫的 hint.length 只記錄單字答案，舊的作答快照也適用）
    const words = String(q.correctAnswer || '').trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const firsts = words.map(w => `<strong class="qz-letter">${esc(w.charAt(0))}</strong>`).join('、');
      const lens = words.map(w => w.length).join('＋');
      const rel = isRelativePhrase(words.join(' ')) ? '；要填「介系詞＋關係代名詞」的正式關係詞組' : '';
      return `<p class="qz-hint">提示：共 ${words.length} 個字，每個字的第一個字母依序是 ${firsts}（${lens} 個字母${rel}）</p>`;
    }
    const len = h.length || String(q.correctAnswer || '').length;
    return `<p class="qz-hint">提示：第一個字母是 <strong class="qz-letter">${esc(h.first)}</strong>（${len} 個字母）</p>`;
  }
  const slots = Array.from({ length: h.length }, (_, i) => (i === 0 ? esc(h.first) : '_')).join(' ');
  return `<p class="qz-hint">提示：<span class="qz-slots" aria-label="第一個字母 ${esc(h.first)}，共 ${h.length} 個字母">${slots}</span>（${h.length} 個字母）</p>`;
}

export function fmtDuration(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  const m = Math.floor(s / 60), r = s % 60;
  if (m >= 60) return `${Math.floor(m / 60)} 小時 ${m % 60} 分`;
  return m ? `${m} 分 ${String(r).padStart(2, '0')} 秒` : `${r} 秒`;
}
export function fmtClock(ms) {
  const s = Math.max(0, Math.ceil((ms || 0) / 1000));
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
