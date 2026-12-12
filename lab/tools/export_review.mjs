#!/usr/bin/env node
/* ==========================================================================
   Phase 8.1：匯出教師審查用資料（只讀取，不修改任何字庫或題庫檔案）
   用法（repo 根目錄）：node lab/tools/export_review.mjs <輸出資料夾> [每種題型樣本數，預設 12]
   產生：
     pending-180.json / pending-180.csv      待審題庫（熟字僻義 140＋學測詞彙模擬 40），含教師修改建議／審查結果空白欄
     auto-samples.json / auto-samples.csv     已開放的自動題型，每種題型固定種子抽樣（預設 12 題）
     lexicon-warnings-16.json / .csv / .md    build_lexicon.py --check 的 16 個「同卡字義重複」warning 與影響分析
   CSV：UTF-8 BOM、RFC 4180 跳脫、公式注入防護（與網站相同的 lab/js/tools/csv.js）。
   XLSX 由 tools/export_review_xlsx.py 從 JSON 轉出（需要 openpyxl）。
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCSV } from '../js/tools/csv.js';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
const PER = Number(process.argv[3] || 12);
if (!out) { console.error('用法：node lab/tools/export_review.mjs <輸出資料夾> [樣本數]'); process.exit(1); }
mkdirSync(out, { recursive: true });
const J = p => JSON.parse(readFileSync(join(LAB, p), 'utf8'));

const lex = J('data/lexicon.json');
const senseById = new Map(), entryById = new Map(), entryOfSense = new Map();
lex.entries.forEach(e => { entryById.set(e.entryId, e); e.senses.forEach(s => { senseById.set(s.senseId, s); entryOfSense.set(s.senseId, e); }); });
const typesSrc = readFileSync(join(LAB, 'js/quiz/types.js'), 'utf8');
const TYPE = {};
for (const m of typesSrc.matchAll(/\{ key: '([\w-]+)', no: \d+, label: '([^']+)'[\s\S]*?prompt: '([^']+)'/g)) TYPE[m[1]] = { label: m[2], prompt: m[3] };
const LETTERS = ['A', 'B', 'C', 'D'];
const optText = o => (o && typeof o === 'object' ? o.text : o);
const SOURCE = { 'lexicon-auto': '字庫自動產生', 'example-auto': '字庫例句自動產生', 'mock-authored': 'AI 草稿（Claude 撰寫，待 Howard 審查）', 'teacher-import': '教師匯入', curated: '審查修訂題（依字庫例句修訂，待教師核准）' };
const STATUS = { auto: '自動題（已開放）', pending: '待審（不會出題）', approved: '已通過', rejected: '不通過' };
function sourceOf(sid) {
  const e = entryOfSense.get(sid), s = senseById.get(sid);
  if (!e || !s) return '';
  const src = e.sources.find(x => x.recordId === s.recordId);
  return src ? `${src.year} 學測｜${src.section.label}｜${src.group || ''}｜${src.src || ''}` : `${s.year} 學測`;
}
function fullText(q) {
  const t = TYPE[q.questionType] || { prompt: '' };
  if (q.questionType === 'rare-sense' || q.questionType === 'polysemy' || q.questionType === 'pos-choice') return `${t.prompt}：${q.highlight ? `【${q.highlight}】` : ''}${q.questionText}`;
  return `${t.prompt}：${q.questionText}`;
}
function row(q, bankLabel) {
  const s = senseById.get(q.senseId) || {}, e = entryById.get(q.entryId) || entryOfSense.get(q.senseId) || {};
  const opts = Array.isArray(q.options) ? q.options.map(optText) : [];
  const ci = opts.findIndex(o => o === q.correctAnswer);
  return {
    questionId: q.questionId, bank: bankLabel, questionType: q.questionType, questionTypeLabel: (TYPE[q.questionType] || {}).label || q.questionType,
    entryId: q.entryId, senseId: q.senseId, word: e.headword || '', sense: s.text || '', pos: q.partOfSpeech || s.posRaw || '',
    question: fullText(q), A: opts[0] || '', B: opts[1] || '', C: opts[2] || '', D: opts[3] || '',
    answer: ci >= 0 ? LETTERS[ci] : '', answerText: q.correctAnswer || '', acceptedAnswers: (q.acceptedAnswers || []).join(' | '),
    meaningZh: s.gloss || s.meaning || '', translation: q.translation || '', explanation: q.explanation || '',
    source: `${SOURCE[q.source] || q.source || ''}；字義出處：${sourceOf(q.senseId)}`, difficulty: q.difficulty || '',
    reviewStatus: STATUS[q.reviewStatus] || q.reviewStatus || '', reviewNote: q.reviewNote || '', validation: q.validationStatus || '',
    teacherSuggestion: '', teacherResult: '',
  };
}
const HEAD = [['questionId', '題目 ID'], ['bank', '題庫'], ['questionTypeLabel', '題型'], ['entryId', 'entryId'], ['senseId', 'senseId'], ['word', '目標單字'], ['sense', '目標字義（字庫原文）'], ['pos', '詞性'],
  ['question', '完整題目'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['answer', '正確答案'], ['answerText', '正確答案內容'], ['acceptedAnswers', '可接受答案'], ['meaningZh', '中文字義'], ['translation', '中文翻譯'], ['explanation', '答案解析'],
  ['source', '題目來源'], ['difficulty', '命題者預估難度'], ['validation', '自動檢查'], ['reviewStatus', '目前審查狀態'], ['reviewNote', '審查備註'], ['teacherSuggestion', '教師修改建議'], ['teacherResult', '教師審查結果（通過／修改後通過／不通過）']];
const csvOf = rows => toCSV(HEAD.map(h => h[1]), rows.map(r => HEAD.map(h => r[h[0]])));

/* 1. 待審 180 題 */
const rare = J('data/quiz/auto/rare-sense.json').questions;
const mock = J('data/quiz/mock-gsat.json').questions;
const pend = [...rare.map(q => row(q, '熟字僻義（待審）')), ...mock.map(q => row(q, '學測詞彙模擬（待審）'))];
const overrides = J('data/quiz/review-overrides.json');
writeFileSync(join(out, 'pending-180.json'), JSON.stringify({
  format: 'gsat-vocabulary-lab/review-export', exportedAt: new Date().toISOString(), note: '只供教師審查；網站不會讀取此檔。審查決定請在網站「自我測驗 → 教師題庫」匯出審查決定，再經 GitHub PR 更新 data/quiz/review-overrides.json。',
  counts: { rareSense: rare.length, mock: mock.length, total: rare.length + mock.length, rarePending: rare.filter(q => q.reviewStatus === 'pending').length, mockPending: mock.filter(q => q.reviewStatus === 'pending').length, publishedDecisions: Object.keys(overrides.decisions || {}).length },
  columns: Object.fromEntries(HEAD), rows: pend, original: { rareSense: rare, mock },
}, null, 2));
writeFileSync(join(out, 'pending-180.csv'), csvOf(pend));

/* 2. 已開放自動題型抽樣（固定種子，可重現） */
function rng(seed) { let h = 2166136261; for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e9) / 1e9; }; }
const autoDir = join(LAB, 'data/quiz/auto');
const samples = [];
const typeCounts = {};
for (const f of readdirSync(autoDir).sort()) {
  const bank = JSON.parse(readFileSync(join(autoDir, f), 'utf8'));
  const usable = bank.questions.filter(q => q.reviewStatus === 'auto' && q.validationStatus !== 'failed');
  typeCounts[bank.questionType] = { total: bank.questions.length, open: usable.length, pending: bank.questions.filter(q => q.reviewStatus === 'pending').length };
  if (!usable.length) continue;
  const r = rng('phase8.1:' + bank.questionType);
  const pool = usable.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  pool.slice(0, PER).forEach(q => {
    const x = row(q, `${(TYPE[q.questionType] || {}).label || q.questionType}（已開放）`);
    if (q.questionType === 'matching' && Array.isArray(q.pairs)) { x.question = `${TYPE.matching.prompt}：${q.pairs.map((p, k) => `${k + 1}. ${p.word || p.en || ''}`).join('　')}`; x.A = q.pairs.map((p, k) => `${k + 1}→${p.gloss || p.zh || p.text || ''}`).join('；'); x.answer = '見 A 欄配對'; }
    samples.push(x);
  });
}
writeFileSync(join(out, 'auto-samples.json'), JSON.stringify({ format: 'gsat-vocabulary-lab/review-samples', exportedAt: new Date().toISOString(), perType: PER, seed: 'phase8.1:<題型>', typeCounts, rows: samples }, null, 2));
writeFileSync(join(out, 'auto-samples.csv'), csvOf(samples));

/* 3. 16 個字庫 warning（同一張詞卡內字義文字重複） */
const rep = J('docs/reports/build-report.json');
const warns = rep.issues.filter(i => i.severity === 'warning');
const banks = {};
for (const f of readdirSync(autoDir)) { const b = JSON.parse(readFileSync(join(autoDir, f), 'utf8')); banks[b.questionType] = b.questions; }
banks['gsat-mock'] = mock;
const W = warns.map((w, k) => {
  const ids = String(w.value || '').split(/\s*／\s*/).filter(Boolean);
  const e = entryOfSense.get(ids[0]) || {};
  const ss = ids.map(id => senseById.get(id));
  const usedIn = ids.map(id => Object.entries(banks).flatMap(([t, qs]) => qs.filter(q => q.senseId === id).map(q => `${(TYPE[t] || {}).label || t}${q.reviewStatus === 'pending' ? '（待審）' : ''}`)));
  const asOpt = ids.map(id => Object.values(banks).flat().filter(q => Array.isArray(q.options) && q.options.some(o => o && o.senseId === id) && q.senseId !== id).length);
  const sameQ = Object.values(banks).flat().filter(q => Array.isArray(q.options) && ids.filter(id => q.options.some(o => o && o.senseId === id)).length > 1).length;
  const src = (e.sources || []).find(x => x.recordId === (ss[0] || {}).recordId);
  return {
    no: k + 1, code: w.code, entryId: e.entryId, word: e.headword, recordId: (ss[0] || {}).recordId, year: w.year,
    source: src ? `${src.year} 學測｜${src.section.label}｜${src.group || ''}｜${src.src || ''}（${src.trace.file} 第 ${src.trace.line} 行）` : '',
    senses: ss.map((s, i) => ({ senseId: ids[i], slot: s.slotLabel, pos: s.posRaw, text: s.text, exampleEn: s.example && s.example.en, exampleZh: s.example && s.example.zh, quizTypes: usedIn[i], asDistractor: asOpt[i] })),
    reason: '原始年度 HTML 同一張詞卡中，兩個欄位（延伸義／補充 1／補充 2）填入相同的中文字義文字，但各附不同的例句；Phase 1 依「字義一律不合併」規則分開保存為兩個字義 ID。',
    affectsQuiz: sameQ ? `有 ${sameQ} 題同時把兩個相同字義放進選項（需檢查）` : '不會產生兩個相同選項：題目自動檢查會排除選項文字重複的題目；兩個字義各自可出題（例句不同）。',
    affectsStats: '會：此詞條多算 1 個字義（全部 2,616 字義中含這 16 組各 1 個重複），學生需分別評價兩個相同文字的字義，詞條要兩個都熟練才算「已熟練詞條」。',
    affectsFrequency: '不會：歷屆出現次數與出現年度數以詞卡出處（sources）計算，同一張詞卡內的字義數不影響。',
    suggestion: '建議保留兩個字義 ID（不刪除、不合併、不重新產生），未來若 Howard 確認，可在顯示層把第二個標示為「同一字義的補充例句」並在統計時視為一組；需經 Howard 同意後另開 PR。',
  };
});
writeFileSync(join(out, 'lexicon-warnings-16.json'), JSON.stringify({ format: 'gsat-vocabulary-lab/lexicon-warnings', exportedAt: new Date().toISOString(), source: 'python3 lab/tools/build_lexicon.py --check（docs/reports/build-report.json）', count: W.length, rows: W }, null, 2));
const WH = ['編號', '詞條', 'entryId', '詞卡', '學測來源', 'senseId', '欄位', '詞性', '中文字義', '英文例句', '例句中文', '出現在哪些題型', '被當成其他題目選項的次數', '重複原因', '是否影響出題', '是否影響學習統計', '是否影響歷屆頻率', '建議修正方式'];
const WR = W.flatMap(w => w.senses.map(s => [w.no, w.word, w.entryId, w.recordId, w.source, s.senseId, s.slot, s.pos, s.text, s.exampleEn, s.exampleZh, s.quizTypes.join('、') || '（無）', s.asDistractor, w.reason, w.affectsQuiz, w.affectsStats, w.affectsFrequency, w.suggestion]));
writeFileSync(join(out, 'lexicon-warnings-16.csv'), toCSV(WH, WR));
const md = ['# 字庫 16 個 warning：同一張詞卡內字義文字重複', '', `來源：\`python3 lab/tools/build_lexicon.py --check\`（error 0、warning ${W.length}）。只列出，**未刪除、合併或重新產生任何字義 ID**。`, '',
  '| # | 詞條 | 詞卡 | 年度 | 字義（相同文字） | senseId | 出題情形 |', '|---|---|---|---|---|---|---|',
  ...W.map(w => `| ${w.no} | ${w.word}（${w.entryId}） | ${w.recordId} | ${w.year} | ${w.senses[0].text} | ${w.senses.map(s => `${s.senseId}（${s.slot}）`).join('<br>')} | ${w.senses.map(s => s.quizTypes.length ? `${s.senseId.slice(-2)}：${[...new Set(s.quizTypes)].join('、')}` : `${s.senseId.slice(-2)}：無`).join('<br>')} |`),
  '', '## 影響分析（16 組相同）', '', `- 出題：${W.every(w => !/需檢查/.test(w.affectsQuiz)) ? '沒有任何題目同時把兩個相同字義放進選項。' : '有題目需檢查，見 CSV。'}題目自動檢查（validate.js）會排除選項文字重複的題目。`,
  `- 學習統計：${W[0] ? W[0].affectsStats : ''}`, `- 歷屆頻率：${W[0] ? W[0].affectsFrequency : ''}`, `- 建議：${W[0] ? W[0].suggestion : ''}`, '',
  '每組的英文例句、例句中文、學測來源（含原始 HTML 行號）見 `lexicon-warnings-16.csv`。', ''].join('\n');
writeFileSync(join(out, 'lexicon-warnings-16.md'), md);

console.log(`待審 ${pend.length} 題（熟字僻義 ${rare.length}、學測模擬 ${mock.length}）；自動題抽樣 ${samples.length} 題（${Object.keys(typeCounts).filter(t => typeCounts[t].open).length} 種題型×${PER}）；字庫 warning ${W.length} 個 → ${out}`);
console.log('題型統計', JSON.stringify(typeCounts));
