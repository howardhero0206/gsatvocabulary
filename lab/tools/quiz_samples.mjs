#!/usr/bin/env node
/* ==========================================================================
   Phase 5：產生「各題型測驗樣本」供教師審查
   用法（在 repo 根目錄）：
     node lab/tools/quiz_samples.mjs [每題型題數，預設 8] [抽樣種子，預設 phase5]
   讀取已提交的題庫檔（lab/data/quiz/），不重新產生題目；
   輸出 lab/docs/reports/phase5-question-samples.md。
   抽樣固定種子，同一份題庫重跑結果相同；選項順序依種子重排（與網站出題時一樣不固定在 A）。
   ========================================================================== */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const lab = path.resolve(here, '..');
const N = Math.max(1, Math.min(40, parseInt(process.argv[2], 10) || 8));
const SEED = process.argv[3] || 'phase5';
const OUT = path.join(lab, 'docs/reports/phase5-question-samples.md');

const readJSON = p => JSON.parse(readFileSync(path.join(lab, p), 'utf8'));
const lex = readJSON('data/lexicon.json');
const manifest = readJSON('data/quiz/manifest.json');
const mock = readJSON('data/quiz/mock-gsat.json');

/* 字義查詢：senseId → { word, text, slot, year } */
const senses = new Map();
lex.entries.forEach(e => (e.senses || []).forEach(s => senses.set(s.senseId, { word: s.form || e.headword, headword: e.headword, text: s.text, slot: s.slotLabel, year: s.year })));

/* 固定種子亂數 */
function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pick(arr, n, r) { return shuffle(arr, r).slice(0, n); }

const md = s => String(s == null ? '' : s).replace(/\|/g, '｜').replace(/\n/g, ' ');
const words = s => (String(s || '').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;
const L = 'ABCD';

function senseLine(q) {
  const s = senses.get(q.senseId);
  if (!s) return `- 測驗字義：\`${q.senseId}\``;
  return `- 測驗字義：**${md(s.word)}**　${md(s.text)}　（${s.year} 學測・${md(s.slot)}，\`${q.senseId}\`）`;
}
function optionsBlock(q, r) {
  if (!q.options || !q.options.length) return [];
  const opts = shuffle(q.options.map(o => o.text), r);
  return opts.map((t, i) => `  - ${L[i]}. ${md(t)}${t === q.correctAnswer ? '　✔' : ''}`);
}
function questionBlock(q, i, r, label) {
  const out = [`**${label} ${i + 1}**　\`${q.questionId}\`${q.reviewStatus && q.reviewStatus !== 'auto' ? `　審查狀態：${q.reviewStatus}` : ''}`, ''];
  out.push(senseLine(q));
  if (q.audio) out.push(`- 播放發音：${md(q.audio)}（作答時看不到文字）`);
  if (q.questionType === 'meaning-choice' && q.context && q.context.sentence) out.push(`- 題幹：**${md(q.questionText)}**　（提示例句：${md(q.context.sentence)}）`);
  else if (q.questionType !== 'listening') out.push(`- 題幹：${md(q.questionText)}`);
  if (q.highlight) out.push(`- 標示的字：${md(q.highlight)}`);
  if (q.questionType === 'gsat-mock') out.push(`- 題幹字數：${words(q.questionText)}　預估難度：${md(q.difficulty || '未標示')}`);
  if (q.hint) out.push(`- 提示：${q.hint.first ? `首字母 ${md(q.hint.first)}` : ''}${q.hint.length ? `、${q.hint.length} 個字母` : ''}${q.hint.words > 1 ? `、${q.hint.words} 個字` : ''}`);
  const opts = optionsBlock(q, r);
  if (opts.length) { out.push('- 選項：'); out.push(...opts); }
  else out.push(`- 正確答案：${md(q.correctAnswer)}${q.acceptedAnswers && q.acceptedAnswers.length > 1 ? `（也接受：${q.acceptedAnswers.filter(a => a !== q.correctAnswer).map(md).join('、')}）` : ''}`);
  if (q.explanation) out.push(`- 解析：${md(q.explanation)}`);
  if (q.translation) out.push(`- 翻譯：${md(q.translation)}`);
  out.push('');
  return out;
}

const TYPE_NOTES = {
  'meaning-choice': '看英文字詞選中文字義。誘答取自同詞性、字義不重疊的其他字詞；同一個字的其他字義不會當誘答。',
  'word-choice': '看中文字義選英文字詞。誘答同詞性，並優先選字形相近的字。',
  spelling: '看中文字義與詞性拼出英文（顯示首字母與字母數）。只接受字庫拼法與經確認的英美拼法。',
  'cloze-choice': '字庫例句挖空，四個選項是同詞性、同詞形變化的字。例句原文不改寫。',
  'cloze-typing': '字庫例句挖空後輸入答案（顯示首字母與字母數）；需要時態、單複數等詞形正確。',
  listening: '聽英文發音選中文字義（需要裝置有英文語音）。',
  'listen-spell': '聽英文發音拼出單字（顯示中文字義與詞性作為提示）。',
  'pos-choice': '判斷例句中標示字詞的詞性。只出字庫標示單一詞性、且該字在例句中用法明確的題目。',
  polysemy: '多義字：依例句判斷這個字在句中的字義；選項含同一個字的其他字義。',
  'rare-sense': '熟字僻義：考學測原題字的延伸字義。全部待教師審查，通過前不會出題。',
  matching: '英中配對：網站每組隨機取 5 題配對；以下為單題的配對內容（英文 ↔ 正確中文字義）。',
  preposition: '介系詞：字庫中帶介系詞的片語，例句挖空介系詞。搭配詞資料（collocations）字庫目前沒有，所以只出介系詞題。',
};

const out = [];
out.push('# Phase 5 各題型測驗樣本（供教師審查）', '');
out.push(`產生方式：\`node lab/tools/quiz_samples.mjs ${N} ${SEED}\`（讀取已提交的題庫檔，固定種子抽樣，可重現）。`);
out.push(`題庫產生器：${manifest.generator}；字庫 SHA-256：\`${manifest.lexicon.sha256.slice(0, 16)}…\`（${manifest.lexicon.entries} 詞條、${manifest.lexicon.senses} 字義）。`, '');
out.push('說明：', '');
out.push('- ✔ 標示正確答案。選項順序在網站上每次出題都會重新隨機排列，這裡依抽樣種子排列。');
out.push('- 自動產生題（`reviewStatus: auto`）立即可用；教師若發現問題，可在「教師題庫 → 審查」標記不通過，或把題號回報給開發者調整規則。');
out.push('- 熟字僻義與學測模擬題目前全部 **待審（pending）**，通過審查前不會出現在學生測驗中。');
out.push('- 所有題目都是練習題，不是學測原題；「學測模擬題」是另行撰寫的 AI 草稿，需要 Howard 逐題審查。', '');

out.push('## 題型與題數', '', '| 題型 | key | 題數 | 可用 | 待審 |', '|---|---|---:|---:|---:|');
Object.entries(manifest.types).forEach(([k, t]) => out.push(`| ${t.label} | \`${k}\` | ${t.total} | ${t.usable} | ${t.pending} |`));
out.push(`| 學測詞彙模擬 | \`gsat-mock\` | ${mock.questions.length} | ${mock.questions.filter(q => q.reviewStatus === 'approved').length} | ${mock.questions.filter(q => q.reviewStatus === 'pending').length} |`, '');

Object.entries(manifest.types).forEach(([k, t]) => {
  const bankFile = readJSON(t.file.replace(/^data\//, 'data/'));
  const r = rng(`${SEED}:${k}`);
  const n = k === 'rare-sense' ? Math.max(N, 10) : N;
  const sample = pick(bankFile.questions, n, r);
  out.push(`## ${t.label}（\`${k}\`，${t.total} 題，樣本 ${sample.length} 題）`, '');
  if (TYPE_NOTES[k]) out.push(TYPE_NOTES[k], '');
  sample.forEach((q, i) => out.push(...questionBlock(q, i, r, '樣本')));
});

out.push(`## 學測詞彙模擬（\`gsat-mock\`，${mock.questions.length} 題，全部列出）`, '');
out.push('另行撰寫的獨立題庫（`lab/data/quiz/mock-gsat.json`），不寫入字庫。原則上每題 20～25 字、以 B2 為主；難度為命題者預估，不是官方 CEFR 分級。全部待 Howard 審查。', '');
const rm = rng(`${SEED}:mock`);
mock.questions.forEach((q, i) => out.push(...questionBlock(q, i, rm, '模擬題')));

out.push('## 審查回饋方式', '');
out.push('1. 在網站「自我測驗 → 教師題庫 → 審查」逐題標記「通過／不通過」並寫備註（只存在這台裝置）。');
out.push('2. 「匯出 → 匯出審查決定」得到 `review-overrides.json`，以 Pull Request 更新 `lab/data/quiz/review-overrides.json` 後，所有學生生效。');
out.push('3. 或直接回覆題號（例如 `cloze-choice:R115-0079-X1`）與問題，由開發者調整產生規則後重新產生題庫。');
out.push('');

writeFileSync(OUT, out.join('\n'));
console.log(`已輸出 ${path.relative(process.cwd(), OUT)}（${out.length} 行）`);
