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
const OS = await mod('js/quiz/optsense.js');

const CHECK = process.argv.includes('--check');
const lexPath = resolve(lab, 'data/lexicon.json');
const lexRaw = readFileSync(lexPath);
const lexSha = createHash('sha256').update(lexRaw).digest('hex');
const lex = JSON.parse(lexRaw.toString('utf8'));
// v8.2.4：模擬測驗補充字彙（data.sup）只用來檢查選項字義；自動題庫仍只由 868 個詞條、2,616 個字義產生
const supPath = resolve(lab, 'data/supplement/mock-vocab.json');
const supRaw = existsSync(supPath) ? readFileSync(supPath, 'utf8') : null;
const supJson = supRaw ? JSON.parse(supRaw) : null;
const data = buildData(lex, null, supJson);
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
    exampleFixes：{ senseId: { from, to, zh? } } 題庫題目使用修正後的例句（字庫原文保留）；from 必須出現在字庫例句中；
                  zh（Phase 8.2.1）：例句意思改變時同步使用的中文翻譯
                  v8.8.0：只修正中文譯文時寫 { zhBefore, zh }（不寫 from／to），須與 data/canonical/decisions.json 的 curated.exampleFixes 相同
    matchingConflicts：[{ words:[a, b] }] 字義相近的字詞不放在同一組配對（寫入配對資料的 avoidWith）
  Phase 8.2.1 新增（同樣只改題庫顯示，不改字庫）：
    acceptAnswers 可加 note：自訂解析補充（例：英式拼法），未提供時沿用「同義字…也算正確」
    glossFixes：{ senseId: { from, to } } 字庫中文含教學註記（例：為了那件事(非此題關係詞)）時，題目與選項改顯示 to
    targetFixes：{ senseId: { from, to, types:[…], note } } 題目要求的英文字形（例：spectacle 作「眼鏡」時必須用複數 spectacles）
    noteOnlySenses：{ senseId: { reason } } 中文只是文法教學註記的字義：只做檢查（任何可用題目都不得把它當作選項；
                    本身只能出不顯示中文字義的例句題型），不影響題目產生
*/
const fixesPath = resolve(lab, 'data/quiz/quality-fixes.json');
const fixes = existsSync(fixesPath) ? JSON.parse(readFileSync(fixesPath, 'utf8')) : {};
const FX = { exclude: fixes.excludeDistractors || {}, accept: fixes.acceptAnswers || {}, notes: fixes.explanationNotes || {}, examples: fixes.exampleFixes || {},
  glosses: fixes.glossFixes || {}, targets: fixes.targetFixes || {} };
const fixUsed = { exclude: new Set(), accept: new Set(), notes: new Set(), examples: new Set(), conflicts: new Set(), glosses: new Set(), targets: new Set() };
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
  /* v8.8.0：只修正中文譯文時不寫 from／to（zhBefore 必須與字庫目前的中文相同） */
  const zhOnly = f.from == null && f.to == null;
  if (zhOnly) {
    if (!f.zh || (info.s.example && info.s.example.zh) !== f.zhBefore) throw new Error(`quality-fixes.json exampleFixes.${info.senseId}：只修正譯文時需要 zh，且 zhBefore 必須與字庫中文相同`);
  } else if (!en || !en.includes(f.from)) throw new Error(`quality-fixes.json exampleFixes.${info.senseId}：字庫例句中找不到「${f.from}」`);
  const fixed = { ...info, s: { ...info.s, example: { ...info.s.example, en: zhOnly ? en : en.replace(f.from, f.to), ...(f.zh ? { zh: f.zh } : {}) } } };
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
    q.explanation += FX.accept[id].note || `同義字 ${FX.accept[id].answers.join('、')} 也算正確。`;
    fixUsed.accept.add(id); kinds.push('accepted');
  }
  if (FX.notes[id]) { q.explanation += FX.notes[id].note; fixUsed.notes.add(id); kinds.push('note'); }
  if (type === 'matching') {
    const t = L.normEn(q.questionText);
    if (AVOID.has(t)) { q.avoidWith = [...AVOID.get(t)].sort(); fixUsed.conflicts.add(t); kinds.push('matching-conflict'); }
  }
  if (FX.examples[q.senseId] && (q.source === 'example-auto' || q.context)) { fixUsed.examples.add(q.senseId); kinds.push('example'); }
  // glossFixes：所有題目中，這個字義的中文（題幹、選項、正解、解析）改顯示修正後的文字
  for (const [sid, f] of Object.entries(FX.glosses)) {
    let hit = false;
    const fix = t => { if (typeof t === 'string' && t.includes(f.from)) { hit = true; return t.split(f.from).join(f.to); } return t; };
    (q.options || []).forEach(o => { if (o.senseId === sid) o.text = fix(o.text); });
    if (q.senseId === sid) { q.questionText = fix(q.questionText); q.correctAnswer = fix(q.correctAnswer); q.acceptedAnswers = q.acceptedAnswers.map(fix); }
    q.explanation = fix(q.explanation);
    if (hit) { fixUsed.glosses.add(sid); if (!kinds.includes('gloss')) kinds.push('gloss'); }
  }
  // targetFixes：這個字義自己的題目要求的英文字形（例：spectacles）
  const tf = FX.targets[q.senseId];
  if (tf && (tf.types || []).includes(type)) {
    const from = tf.from, to = tf.to;
    const word = new RegExp(`(^|[^A-Za-z])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'g');
    if (q.questionText === from) q.questionText = to;
    if (q.audio === from) q.audio = to;
    if (q.correctAnswer === from) q.correctAnswer = to;
    q.acceptedAnswers = q.acceptedAnswers.map(a => (a === from ? to : a));
    (q.options || []).forEach(o => { if (o.senseId === q.senseId && o.text === from) o.text = to; });
    if (q.hint && q.hint.length === from.length) q.hint = { ...q.hint, length: to.length };
    q.explanation = q.explanation.replace(`${from}（${from.length} 個字母）`, `${to}（${to.length} 個字母）`).replace(word, `$1${to}`) + (tf.note || '');
    const left = [q.questionText, q.audio, q.correctAnswer, ...q.acceptedAnswers].filter(x => x === from);
    if (left.length) throw new Error(`${id}：targetFixes 沒有套用完整`);
    fixUsed.targets.add(id); kinds.push('target');
  }
  if (kinds.length) q.qualityFix = kinds;
  return q;
}

/*
  Phase 8.2.1：教師審查用修訂題（data/quiz/curated/rare-sense-revised.json，經 GitHub PR 更新；網站不載入）。
  原本 140 題熟字僻義（自動產生的候選題）逐題改用修訂稿：保留 questionId、entryId、senseId；
  新撰誘答是純文字（不虛構 senseId），正確選項連結目標 senseId。
    category：rare-sense（熟字僻義）｜polysemy（一般多義字辨識）｜hold（資料關聯待確認，維持停用）
    dedupeGroup：同一詞條、同一字義的題目共用，同一次測驗只出一題
  熟字僻義題：rare-sense.json 直接使用修訂稿（審查狀態仍依 review-overrides.json；未核准＝待審，不會出題）。
  一般多義字辨識：只有 review-overrides.json 中 polysemy:<senseId> 為 approved 時，多義字辨識題才改用修訂稿；
  否則維持原本的自動題（避免教師核准前減少已開放的題目）。
*/
const curatedPath = resolve(lab, 'data/quiz/curated/rare-sense-revised.json');
const curated = existsSync(curatedPath) ? JSON.parse(readFileSync(curatedPath, 'utf8')) : { items: [] };
const CUR = new Map((curated.items || []).map(it => [it.questionId, it]));
const curUsed = new Set(), curPoly = new Set();
const CATEGORIES = ['rare-sense', 'polysemy', 'hold'];
function curatedQuestion(auto, it, questionId, extra = {}) {
  const c = it.question;
  const fail = m => { throw new Error(`curated ${it.questionId}：${m}`); };
  if (!CATEGORIES.includes(it.category)) fail(`category 只能是 ${CATEGORIES.join('／')}`);
  if (c.entryId !== auto.entryId || c.senseId !== auto.senseId) fail('entryId／senseId 與原題不同');
  if (!Array.isArray(c.options) || c.options.length !== 4) fail('需要 4 個選項');
  const right = c.options.filter(o => o.text === c.correctAnswer);
  if (right.length !== 1 || right[0].senseId !== auto.senseId) fail('正確選項必須唯一，且連結目標 senseId');
  if (JSON.stringify(c.acceptedAnswers) !== JSON.stringify([c.correctAnswer])) fail('acceptedAnswers 必須與 correctAnswer 一致');
  c.options.forEach(o => { if (o.senseId && o.senseId !== auto.senseId && !data.senseById.has(o.senseId)) fail(`誘答 senseId 不在字庫：${o.senseId}`); });
  if (!Array.isArray(c.spans) || !c.spans.length) fail('缺少 spans');
  c.spans.forEach(([a, b]) => { if (c.questionText.slice(a, b) !== c.highlight) fail(`spans ${a}-${b} 不是標示字詞「${c.highlight}」`); });
  if (!it.dedupeGroup) fail('缺少 dedupeGroup');
  return {
    questionId, entryId: auto.entryId, senseId: auto.senseId, questionType: auto.questionType,
    questionText: c.questionText, options: c.options.map(o => ({ ...o })), correctAnswer: c.correctAnswer, acceptedAnswers: c.acceptedAnswers.slice(),
    explanation: c.explanation, translation: c.translation, partOfSpeech: auto.partOfSpeech, difficulty: null,
    source: 'curated', validationStatus: 'passed', reviewStatus: 'pending', reviewNote: it.reviewNote || '',
    spans: c.spans.map(x => x.slice()), highlight: c.highlight, sameWordOptions: [],
    category: it.category, dedupeGroup: it.dedupeGroup, ...extra,
  };
}
function applyCurated(q, type) {
  if (type === 'rare-sense') {
    const it = CUR.get(q.questionId);
    if (!it) return q;
    curUsed.add(q.questionId);
    return curatedQuestion(q, it, q.questionId);
  }
  if (type === 'polysemy') {
    const it = CUR.get(`rare-sense:${q.senseId}`);
    if (!it || it.category !== 'polysemy') return q;
    const ov = overrides[q.questionId];
    if (!ov || ov.reviewStatus !== 'approved') return q;
    curPoly.add(q.questionId);
    return curatedQuestion(q, it, q.questionId, { revisedFrom: it.questionId });
  }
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
    const q = applyCurated(applyFixes(r.q, type), type);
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

/* v8.2.4 選項字義關卡：每一題的每一個字彙選項都必須有有效的字義 ID（學測字庫或模擬測驗補充字彙），且字義與選項文字相符。
   非字彙選項（詞性名稱、介系詞誘答、多義字／熟字僻義教師自寫的中文誘答）依設計不需要字義，另外統計。任何一題不符就停止建置。 */
const OPT_FIXES = { glossFixes: fixes.glossFixes || {}, targetFixes: fixes.targetFixes || {} };
const optStat = { questions: 0, options: 0, lexical: 0, mapped: 0, supplement: 0, nonLexical: {}, problems: [] };
function gateOptions(q) {
  optStat.questions++;
  const rows = OS.checkOptions(q, data, OPT_FIXES);
  rows.forEach(r => {
    optStat.options++;
    if (r.status === 'na') { optStat.nonLexical[r.kind] = (optStat.nonLexical[r.kind] || 0) + 1; return; }
    optStat.lexical++;
    if (r.status === 'ok') { optStat.mapped++; if (r.sense && r.sense.supplement) optStat.supplement++; }
  });
  OS.optionProblems(q, data, OPT_FIXES).forEach(m => optStat.problems.push(`${q.questionId}：${m}`));
}
report.forEach(({ questions }) => questions.forEach(gateOptions));
if (mockInfo) mockInfo.res.forEach(x => gateOptions(x.q));
if (optStat.problems.length) {
  console.error(`選項字義檢查未通過：${optStat.problems.length} 個問題（所有字彙選項都必須有有效的 senseId；詳見 node lab/tools/audit_option_senses.mjs）`);
  optStat.problems.slice(0, 40).forEach(m => console.error('  ' + m));
  process.exit(1);
}
let supCheck = null;
if (supJson) {
  const regPath = resolve(lab, 'data/supplement/id-registry.json');
  const registry = existsSync(regPath) ? JSON.parse(readFileSync(regPath, 'utf8')) : null;
  supCheck = OS.validateSupplement(supJson, data, { registry, questions: mockInfo ? mockInfo.res.map(x => x.q) : [], zhOverlap: L.zhOverlap });
  if (supCheck.errors.length) {
    console.error(`data/supplement/mock-vocab.json 檢查未通過（${supCheck.errors.length} 個錯誤）：`);
    supCheck.errors.slice(0, 40).forEach(m => console.error('  ' + m));
    process.exit(1);
  }
  if (data.sup.invalid) { console.error(`data/supplement/mock-vocab.json 有 ${data.sup.invalid} 個詞條無法載入`); process.exit(1); }
  manifest.supplement = {
    file: 'data/supplement/mock-vocab.json', title: supJson.title, isGsatSource: false, sha256: sha(supRaw),
    entries: data.sup.counts.entries, senses: data.sup.counts.senses, examples: data.sup.counts.examples, reviewStatus: supJson.reviewStatus || null,
  };
}
manifest.optionSenses = {
  rule: '所有字彙選項都必須有有效的 senseId（學測字庫或模擬測驗補充字彙）', questions: optStat.questions, options: optStat.options,
  lexical: optStat.lexical, mapped: optStat.mapped, supplement: optStat.supplement, coverage: optStat.lexical ? +(optStat.mapped / optStat.lexical * 100).toFixed(2) : 100,
  nonLexical: Object.fromEntries(Object.entries(optStat.nonLexical).sort()),
};

manifest.index = { file: 'data/quiz/index.json' };
manifest.reviewOverrides = { file: 'data/quiz/review-overrides.json', decisions: Object.keys(overrides).length };
// 每一筆修正都必須套用到題目上；找不到（題目已不存在或拼錯 ID）就停止，避免修正悄悄失效
for (const k of ['exclude', 'accept', 'notes', 'examples', 'glosses']) {
  const miss = Object.keys(FX[k]).filter(id => !fixUsed[k].has(id));
  if (miss.length) { console.error(`quality-fixes.json 有 ${miss.length} 筆 ${k} 沒有套用：${miss.join(', ')}`); process.exit(1); }
}
{
  // targetFixes：每個字義指定的題型都必須套用到
  const miss = Object.entries(FX.targets).flatMap(([sid, f]) => (f.types || []).map(t => `${t}:${sid}`)).filter(id => !fixUsed.targets.has(id));
  if (miss.length) { console.error(`quality-fixes.json targetFixes 有 ${miss.length} 題沒有套用：${miss.join(', ')}`); process.exit(1); }
}
{
  const miss = [...CUR.keys()].filter(id => !curUsed.has(id));
  if (miss.length) { console.error(`curated/rare-sense-revised.json 有 ${miss.length} 題找不到原題：${miss.join(', ')}`); process.exit(1); }
}
{
  // noteOnlySenses：文法教學註記的字義不得出現在任何可用題目的選項中（本身的題目必須已停用）
  const NOTE = new Set(Object.keys(fixes.noteOnlySenses || {}));
  const bad = [];
  for (const { questions } of report) for (const q of questions) {
    if (!V.isUsable(withReview(q))) continue;
    // 本身的題目：只允許不顯示中文字義的例句題型（填空拼字、詞性判斷、介系詞）
    const own = NOTE.has(q.senseId) && !['cloze-typing', 'pos-choice', 'preposition'].includes(q.questionType);
    if (own || (q.options || []).some(o => o.senseId !== q.senseId && NOTE.has(o.senseId))) bad.push(q.questionId);
  }
  if (bad.length) { console.error(`quality-fixes.json noteOnlySenses：${bad.length} 題可用題目仍以文法教學註記當選項：${bad.join(', ')}`); process.exit(1); }
}
{
  const miss = [...AVOID.keys()].filter(t => !fixUsed.conflicts.has(t));
  if (miss.length) { console.error(`quality-fixes.json matchingConflicts 有 ${miss.length} 個字不在配對題庫中：${miss.join(', ')}`); process.exit(1); }
}
if (Object.keys(fixes).length) manifest.qualityFixes = {
  file: 'data/quiz/quality-fixes.json', excludeDistractors: fixUsed.exclude.size, acceptAnswers: fixUsed.accept.size,
  explanationNotes: fixUsed.notes.size, exampleFixes: fixUsed.examples.size, matchingConflicts: (fixes.matchingConflicts || []).length,
  glossFixes: fixUsed.glosses.size, targetFixes: fixUsed.targets.size,
};
if (CUR.size) {
  const cat = k => [...CUR.values()].filter(it => it.category === k).length;
  manifest.curated = {
    file: 'data/quiz/curated/rare-sense-revised.json', total: CUR.size,
    categories: { 'rare-sense': cat('rare-sense'), polysemy: cat('polysemy'), hold: cat('hold') },
    polysemyApplied: curPoly.size,
  };
}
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
  lines.push('', `題目品質修正（\`data/quiz/quality-fixes.json\`，Phase 8.2 起）：更換誘答 ${qf.excludeDistractors} 題、拼字題另外接受的答案 ${qf.acceptAnswers} 題、解析補充 ${qf.explanationNotes} 題、題庫使用修正後例句 ${qf.exampleFixes} 個字義（字庫原文保留）、配對題不同組的相近字 ${qf.matchingConflicts} 對、中文教學註記改顯示 ${qf.glossFixes} 個字義、英文字形修正 ${qf.targetFixes} 題（Phase 8.2.1）。已發布審查決定 ${Object.keys(overrides).length} 筆（\`review-overrides.json\`）。`);
}
if (manifest.curated) {
  const cu = manifest.curated;
  lines.push('', `教師審查用修訂題（\`data/quiz/curated/rare-sense-revised.json\`，Phase 8.2.1）：原熟字僻義 ${cu.total} 題改用修訂稿，分類為熟字僻義 ${cu.categories['rare-sense']}、一般多義字辨識 ${cu.categories.polysemy}、資料關聯待確認 ${cu.categories.hold}；教師已核准、改用修訂稿的多義字辨識題 ${cu.polysemyApplied} 題。`);
}
{
  const os = manifest.optionSenses;
  const nl = Object.entries(os.nonLexical).map(([k, n]) => `${k} ${n}`).join('、');
  lines.push('', `選項字義檢查（v8.2.4）：${os.questions} 題、${os.options} 個選項；字彙選項 ${os.lexical} 個，已對應字義 ${os.mapped} 個（${os.coverage}%，其中模擬測驗補充字彙 ${os.supplement} 個）；非字彙選項依設計不需字義：${nl || '無'}。`);
  if (manifest.supplement) lines.push('', `模擬測驗補充字彙（\`${manifest.supplement.file}\`）：${manifest.supplement.entries} 個詞條、${manifest.supplement.senses} 個字義，不是歷屆學測字彙，不列入上方 ${data.counts.entries} 詞條、${data.counts.senses} 字義的統計。`);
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
  lines.push('| questionId | 審查狀態（含已發布審查決定） | 自動檢查 | 錯誤／提醒 |', '|---|---|---|---|');
  mockInfo.res.forEach(({ q, v }) => lines.push(`| \`${q.questionId}\` | ${withReview(q).reviewStatus} | ${v.status} | ${[...v.errors, ...v.warnings].join('；') || '—'} |`));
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
