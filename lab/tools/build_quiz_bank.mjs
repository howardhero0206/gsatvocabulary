/* ==========================================================================
   Phase 5：建立自動練習題庫（Node.js 20+，不需安裝套件）
   用法（在 repo 根目錄）：node lab/tools/build_quiz_bank.mjs [--check]
     - 讀取 lab/data/lexicon.json（不修改），以 js/quiz/generate.js 的規則產生 12 種自動題型，
       逐題以 js/quiz/validate.js 檢查後寫入 lab/data/quiz/auto/<題型>.json 與 lab/data/quiz/manifest.json，
       並產生報告 lab/docs/reports/quiz-bank-report.md。
     - --check：只重新產生並比對現有檔案（內容相同才通過），不寫入任何檔案；用來確認題庫與字庫一致。
   產生規則以字義 ID 為隨機種子，同一份字庫每次產生的結果完全相同，questionId 永久穩定。
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const { buildData } = await mod('js/data.js');
const G = await mod('js/quiz/generate.js');
const V = await mod('js/quiz/validate.js');
const T = await mod('js/quiz/types.js');
const L = await mod('js/quiz/lang.js');

const CHECK = process.argv.includes('--check');
const lexPath = resolve(lab, 'data/lexicon.json');
const lexRaw = readFileSync(lexPath);
const lexSha = createHash('sha256').update(lexRaw).digest('hex');
const lex = JSON.parse(lexRaw.toString('utf8'));
const data = buildData(lex, null);
const ix = G.buildIndex(data);
const outDir = resolve(lab, 'data/quiz/auto');
const sha = s => createHash('sha256').update(s).digest('hex');

const REASON_ZH = {
  'gloss-not-clean': '中文字義含英文、說明文字或過長，不適合單獨當作選項',
  'target-not-clean': '英文目標含代稱（sb／sth／A／B）或符號',
  'pos-ambiguous': '字義標示多種詞性或沒有詞性，無法確定題目要求的詞性',
  'no-distractors': '找不到三個可靠的誘答選項',
  'not-single-word': '不是單一單字（片語不適用此題型）',
  'ambiguous-hint': '同首字母、同字母數的其他字庫單字字義重疊，提示不足以確定唯一答案',
  'length': '字長不適合拼字題',
  'no-example': '沒有例句',
  'cloze-not-found': '例句中找不到目標字詞',
  'cloze-compound': '目標只出現在連字號複合字中',
  'cloze-placeholder': '片語含代稱，無法可靠挖空',
  'multiple-blanks': '目標在例句中出現多次',
  'multiple-occurrences': '目標在例句中出現多次',
  'form-unknown': '無法可靠判斷例句中的詞形（或為比較級、最高級）',
  'leak': '同詞族的字出現在例句其他位置，會洩漏答案',
  'sentence-too-short': '例句太短，線索不足',
  'participle-ambiguous': '分詞位置可能被理解為形容詞或名詞用法',
  'context-ambiguous': '上下文可能讓詞性判斷有爭議',
  'too-few-senses': '同一個字沒有其他詞性不同、字義不重疊的字義',
  'not-extended': '熟字僻義只以延伸字義出題',
  'no-distinct-original': '找不到與延伸字義明顯不同的原題字義',
  'duplicate-options': '選項文字重複',
  'too-long': '片語過長',
  'too-long-for-listening': '片語過長，不適合聽音題',
  'not-phrase': '不是片語',
  'no-prep': '片語中沒有介系詞或副詞小品詞',
  'multiple-preps': '片語中有兩個以上介系詞，無法確定要考哪一個',
  'prep-not-located': '例句中找不到片語裡的介系詞位置',
  'surface-not-clean': '例句中的字形含特殊符號',
};

/* 已發布的人工審查決定（教師審查後經 GitHub PR 更新）：只影響「是否可用」，不改寫題庫內容 */
const overridesPath = resolve(lab, 'data/quiz/review-overrides.json');
const overrides = existsSync(overridesPath) ? (JSON.parse(readFileSync(overridesPath, 'utf8')).decisions || {}) : {};
const withReview = q => (overrides[q.questionId] && ['approved', 'rejected', 'pending'].includes(overrides[q.questionId].reviewStatus) ? { ...q, reviewStatus: overrides[q.questionId].reviewStatus } : q);

/*
  Phase 8.2：題目品質修正（data/quiz/quality-fixes.json，經 GitHub PR 更新）。只在這裡套用，不修改字庫：
    excludeDistractors：{ questionId: { words:[…] } } 這一題不使用指定的誘答（其他題目不受影響）
    acceptAnswers：{ questionId: { answers:[…] } } 拼字題另外接受的同義字
    explanationNotes：{ questionId: { note } } 附加在解析後的說明
    exampleFixes：{ senseId: { from, to } } 題庫題目使用修正後的例句（字庫原文保留）；from 必須出現在字庫例句中
    matchingConflicts：[{ words:[a, b] }] 字義相近的字詞不放在同一組配對（寫入配對資料的 avoidWith）
*/
const fixesPath = resolve(lab, 'data/quiz/quality-fixes.json');
const fixes = existsSync(fixesPath) ? JSON.parse(readFileSync(fixesPath, 'utf8')) : {};
const FX = { exclude: fixes.excludeDistractors || {}, accept: fixes.acceptAnswers || {}, notes: fixes.explanationNotes || {}, examples: fixes.exampleFixes || {} };
const fixUsed = { exclude: new Set(), accept: new Set(), notes: new Set(), examples: new Set(), conflicts: new Set() };
const AVOID = new Map();   // 正規化英文 → Set(不可同組的正規化英文)
(fixes.matchingConflicts || []).forEach(({ words }) => {
  const [a, b] = words.map(L.normEn);
  if (!AVOID.has(a)) AVOID.set(a, new Set()); if (!AVOID.has(b)) AVOID.set(b, new Set());
  AVOID.get(a).add(b); AVOID.get(b).add(a);
});
const fixedInfo = new Map();
function infoFor(info) {
  const f = FX.examples[info.senseId];
  if (!f) return info;
  if (fixedInfo.has(info.senseId)) return fixedInfo.get(info.senseId);
  const en = info.s.example && info.s.example.en;
  if (!en || !en.includes(f.from)) throw new Error(`quality-fixes.json exampleFixes.${info.senseId}：字庫例句中找不到「${f.from}」`);
  const fixed = { ...info, s: { ...info.s, example: { ...info.s.example, en: en.replace(f.from, f.to) } } };
  fixedInfo.set(info.senseId, fixed);
  return fixed;
}
function applyFixes(q, type) {
  const id = q.questionId, kinds = [];
  if (FX.exclude[id]) {
    const bad = new Set(FX.exclude[id].words.map(L.normEn));
    const hit = (q.options || []).slice(1).filter(o => bad.has(L.normEn(o.text)) || (o.senseId && bad.has(L.normEn(ix.byId.get(o.senseId)?.target || ''))));
    if (hit.length) throw new Error(`${id}：誘答仍含被排除的字 ${hit.map(o => o.text).join(', ')}`);
    fixUsed.exclude.add(id); kinds.push('distractors');
  }
  if (FX.accept[id]) {
    q.acceptedAnswers = [...new Set(q.acceptedAnswers.concat(FX.accept[id].answers))];
    q.explanation += `同義字 ${FX.accept[id].answers.join('、')} 也算正確。`;
    fixUsed.accept.add(id); kinds.push('accepted');
  }
  if (FX.notes[id]) { q.explanation += FX.notes[id].note; fixUsed.notes.add(id); kinds.push('note'); }
  if (type === 'matching') {
    const t = L.normEn(q.questionText);
    if (AVOID.has(t)) { q.avoidWith = [...AVOID.get(t)].sort(); fixUsed.conflicts.add(t); kinds.push('matching-conflict'); }
  }
  if (FX.examples[q.senseId] && (q.source === 'example-auto' || q.context)) { fixUsed.examples.add(q.senseId); kinds.push('example'); }
  if (kinds.length) q.qualityFix = kinds;
  return q;
}

const files = {};
const index = { format: 'gsat-vocabulary-lab/question-bank-index', version: 1, generator: G.GENERATOR_VERSION, lexiconSha256: lexSha, types: T.AUTO_TYPES.slice(), senses: {}, pending: {} };
const manifest = {
  format: 'gsat-vocabulary-lab/question-bank-manifest', version: 1, generator: G.GENERATOR_VERSION,
  lexicon: { file: 'data/lexicon.json', sha256: lexSha, dataVersion: lex.dataVersion, entries: data.counts.entries, senses: data.counts.senses },
  types: {}, mock: null,
};
const report = [];
const seenIds = new Set();
for (const type of T.AUTO_TYPES) {
  const def = T.TYPE_BY_KEY[type];
  const gen = G.GENERATORS[type];
  const questions = [];
  const reasons = {};
  const vstat = { passed: 0, warning: 0, failed: 0 };
  for (const info0 of ix.infos) {
    const info = infoFor(info0);
    const fx = FX.exclude[`${type}:${info.senseId}`];
    const r = gen(ix, info, fx ? { exclude: new Set(fx.words.map(L.normEn)) } : {});
    if (!r.ok) { reasons[r.reason] = (reasons[r.reason] || 0) + 1; continue; }
    const q = applyFixes(r.q, type);
    const v = V.validateQuestion(q, { data, seenIds });
    if (q.validationStatus !== 'warning' || v.status === 'failed') q.validationStatus = v.status;
    if (v.errors.length || v.warnings.length) q.validation = { errors: v.errors, warnings: v.warnings };
    vstat[q.validationStatus]++;
    questions.push(q);
  }
  const ti = T.AUTO_TYPES.indexOf(type);
  questions.forEach(q => {
    const r = withReview(q);
    if (V.isUsable(r)) index.senses[q.senseId] = (index.senses[q.senseId] || 0) | (1 << ti);
    else if (r.reviewStatus === 'pending' && r.validationStatus !== 'failed') (index.pending[type] = index.pending[type] || []).push(q.senseId);
  });
  const usable = questions.map(withReview).filter(V.isUsable).length;
  const pending = questions.map(withReview).filter(q => q.reviewStatus === 'pending').length;
  const body = { format: V.BANK_FORMAT, formatVersion: V.BANK_FORMAT_VERSION, generator: G.GENERATOR_VERSION, lexiconSha256: lexSha, questionType: type, count: questions.length, questions };
  const text = JSON.stringify(body);
  files[`${type}.json`] = text;
  manifest.types[type] = {
    label: def.label, file: `data/quiz/auto/${type}.json`, total: questions.length, usable, pending,
    validation: vstat, skipped: reasons, senses: new Set(questions.map(q => q.senseId)).size, sha256: sha(text), bytes: Buffer.byteLength(text),
  };
  report.push({ type, def, questions, reasons, usable, pending, vstat });
}

/* 學測模擬題（另行撰寫）：只檢查，不改寫內容 */
const mockPath = resolve(lab, 'data/quiz/mock-gsat.json');
let mockInfo = null;
if (existsSync(mockPath)) {
  const mock = JSON.parse(readFileSync(mockPath, 'utf8'));
  const lk = V.lexiconLookups(data);
  const seen = new Set(), seenContent = new Map();
  const res = (mock.questions || []).map(q => ({ q, v: V.validateQuestion(q, { data, seenIds: seen, seenContent, ...lk }) }));
  mockInfo = {
    total: res.length,
    approved: res.filter(x => withReview(x.q).reviewStatus === 'approved').length,
    pending: res.filter(x => withReview(x.q).reviewStatus === 'pending').length,
    rejected: res.filter(x => withReview(x.q).reviewStatus === 'rejected').length,
    failed: res.filter(x => x.v.status === 'failed').length,
    warning: res.filter(x => x.v.status === 'warning').length,
    usable: res.filter(x => x.v.status !== 'failed' && V.isUsable({ ...withReview(x.q), validationStatus: x.v.status })).length,
    res,
  };
  manifest.mock = { file: 'data/quiz/mock-gsat.json', total: mockInfo.total, approved: mockInfo.approved, pending: mockInfo.pending, rejected: mockInfo.rejected, failed: mockInfo.failed, usable: mockInfo.usable };
}

manifest.index = { file: 'data/quiz/index.json' };
manifest.reviewOverrides = { file: 'data/quiz/review-overrides.json', decisions: Object.keys(overrides).length };
// 每一筆修正都必須套用到題目上；找不到（題目已不存在或拼錯 ID）就停止，避免修正悄悄失效
for (const k of ['exclude', 'accept', 'notes', 'examples']) {
  const miss = Object.keys(FX[k]).filter(id => !fixUsed[k].has(id));
  if (miss.length) { console.error(`quality-fixes.json 有 ${miss.length} 筆 ${k} 沒有套用：${miss.join(', ')}`); process.exit(1); }
}
{
  const miss = [...AVOID.keys()].filter(t => !fixUsed.conflicts.has(t));
  if (miss.length) { console.error(`quality-fixes.json matchingConflicts 有 ${miss.length} 個字不在配對題庫中：${miss.join(', ')}`); process.exit(1); }
}
if (Object.keys(fixes).length) manifest.qualityFixes = {
  file: 'data/quiz/quality-fixes.json', excludeDistractors: fixUsed.exclude.size, acceptAnswers: fixUsed.accept.size,
  explanationNotes: fixUsed.notes.size, exampleFixes: fixUsed.examples.size, matchingConflicts: (fixes.matchingConflicts || []).length,
};
const manifestText = JSON.stringify(manifest, null, 2) + '\n';
const indexText = JSON.stringify(index) + '\n';

/* 報告 */
const lines = [];
lines.push('# 自動練習題庫建置報告（Phase 5）', '');
lines.push(`- 產生器：\`${G.GENERATOR_VERSION}\``, `- 字庫：\`lab/data/lexicon.json\`（SHA-256 \`${lexSha}\`；${data.counts.entries} 詞條、${data.counts.senses} 字義；未修改）`);
lines.push(`- 重建指令：\`node lab/tools/build_quiz_bank.mjs\`；一致性檢查：\`node lab/tools/build_quiz_bank.mjs --check\``, '');
lines.push('| 題型 | 題目數 | 學生可用 | 待教師審查 | 涵蓋字義 | 自動檢查（通過／提醒／未通過） | 檔案大小 |', '|---|---:|---:|---:|---:|---|---:|');
report.forEach(r => {
  const m = manifest.types[r.type];
  lines.push(`| ${r.def.no}. ${r.def.label}（\`${r.type}\`） | ${r.questions.length} | ${r.usable} | ${r.pending} | ${m.senses} | ${r.vstat.passed}／${r.vstat.warning}／${r.vstat.failed} | ${(m.bytes / 1024).toFixed(0)} KB |`);
});
if (mockInfo) lines.push(`| 13. 學測詞彙模擬（\`gsat-mock\`） | ${mockInfo.total} | ${mockInfo.usable} | ${mockInfo.pending} | — | 未通過 ${mockInfo.failed}、提醒 ${mockInfo.warning} | — |`);
if (manifest.qualityFixes) {
  const qf = manifest.qualityFixes;
  lines.push('', `題目品質修正（\`data/quiz/quality-fixes.json\`，Phase 8.2 起）：更換誘答 ${qf.excludeDistractors} 題、拼字題另外接受同義字 ${qf.acceptAnswers} 題、解析補充 ${qf.explanationNotes} 題、題庫使用修正後例句 ${qf.exampleFixes} 個字義（字庫原文保留）、配對題不同組的相近字 ${qf.matchingConflicts} 對。已發布審查決定 ${Object.keys(overrides).length} 筆（\`review-overrides.json\`）。`);
}
lines.push('', '學生可用＝自動檢查未失敗，且為自動練習題（reviewStatus＝auto）或已通過人工審查（approved）。熟字僻義與學測模擬題需教師審查通過後才會出現在學生測驗中。', '');
lines.push('## 略過原因（每個字義、每種題型各計一次）', '');
report.forEach(r => {
  const ks = Object.keys(r.reasons).sort((a, b) => r.reasons[b] - r.reasons[a]);
  lines.push(`### ${r.def.no}. ${r.def.label}`, '');
  if (!ks.length) { lines.push('無。', ''); return; }
  lines.push('| 原因 | 字義數 |', '|---|---:|');
  ks.forEach(k => lines.push(`| ${REASON_ZH[k] || k}（\`${k}\`） | ${r.reasons[k]} |`));
  lines.push('');
});
if (mockInfo) {
  lines.push('## 學測模擬題自動檢查結果', '');
  lines.push('| questionId | 審查狀態 | 自動檢查 | 錯誤／提醒 |', '|---|---|---|---|');
  mockInfo.res.forEach(({ q, v }) => lines.push(`| \`${q.questionId}\` | ${q.reviewStatus} | ${v.status} | ${[...v.errors, ...v.warnings].join('；') || '—'} |`));
  lines.push('');
}
const reportText = lines.join('\n') + '\n';

if (CHECK) {
  let bad = 0;
  for (const [f, text] of Object.entries(files)) {
    const p = resolve(outDir, f);
    const cur = existsSync(p) ? readFileSync(p, 'utf8') : null;
    if (cur !== text) { bad++; console.log('DIFF', f); }
  }
  const curM = existsSync(resolve(lab, 'data/quiz/manifest.json')) ? readFileSync(resolve(lab, 'data/quiz/manifest.json'), 'utf8') : null;
  if (curM !== manifestText) { bad++; console.log('DIFF manifest.json'); }
  const curI = existsSync(resolve(lab, 'data/quiz/index.json')) ? readFileSync(resolve(lab, 'data/quiz/index.json'), 'utf8') : null;
  if (curI !== indexText) { bad++; console.log('DIFF index.json'); }
  console.log(bad ? `CHECK FAILED (${bad})` : 'CHECK OK：題庫檔案與目前字庫重新產生的結果完全相同');
  process.exit(bad ? 1 : 0);
}
mkdirSync(outDir, { recursive: true });
for (const [f, text] of Object.entries(files)) writeFileSync(resolve(outDir, f), text);
writeFileSync(resolve(lab, 'data/quiz/manifest.json'), manifestText);
writeFileSync(resolve(lab, 'data/quiz/index.json'), indexText);
mkdirSync(resolve(lab, 'docs/reports'), { recursive: true });
writeFileSync(resolve(lab, 'docs/reports/quiz-bank-report.md'), reportText);
report.forEach(r => console.log(`${r.type.padEnd(15)} ${String(r.questions.length).padStart(5)} 題，可用 ${r.usable}，待審 ${r.pending}，${(manifest.types[r.type].bytes / 1024).toFixed(0)} KB`));
if (mockInfo) console.log(`gsat-mock       ${mockInfo.total} 題，已審查 ${mockInfo.approved}，待審 ${mockInfo.pending}，未通過檢查 ${mockInfo.failed}`);
