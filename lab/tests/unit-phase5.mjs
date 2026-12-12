/* ==========================================================================
   Phase 5 單元測試：自我測驗與錯題本（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase5.mjs [lab/data/lexicon.json]
   範圍：題庫可重現、16 種模式、全部題目重新驗證、選項品質、答案位置平均、例句未改寫、答案不外洩、
         交叉篩選（預期值由 lexicon.json 原始欄位獨立計算）、個人條件 OR、驗證器規則、拼字判定、計分（含配對部分給分）、
         作答紀錄 ID、交卷防重複、錯題本狀態與字義獨立、弱點清單、備份匯出／匯入合併不重複累加、測驗與 SRS 隔離、
         學測模擬題審查流程、出題器、教師匯入、詞形變化、字庫與原始檔未修改、儲存版本、審查不通過的題目排除。
   需要 git（Q22 比對 main 分支的字庫與原始 HTML）；沒有 git 時該項標示「略過」。
   ========================================================================== */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));

/* 題庫以相對網址讀取：在 Node 中改為讀取 lab/ 內的檔案 */
globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};

const T = await mod('js/quiz/types.js');
const G = await mod('js/quiz/generate.js');
const V = await mod('js/quiz/validate.js');
const A = await mod('js/quiz/answer.js');
const I = await mod('js/quiz/inflect.js');
const S = await mod('js/quiz/scoring.js');
const N = await mod('js/quiz/notebook.js');
const B = await mod('js/quiz/builder.js');
const bank = await mod('js/quiz/bank.js');
const qstore = await mod('js/quiz/qstore.js');
const teacher = await mod('js/quiz/teacher.js');
const EV = await mod('js/srs/evidence.js');
const store = await mod('js/store.js');
const { buildData } = await mod('js/data.js');

const lexRaw = readFileSync(lexPath);
const lex = JSON.parse(lexRaw.toString('utf8'));
const data = buildData(lex, null);
const DAY = 86400000;
await bank.loadBase();
await bank.loadTypes(T.AUTO_TYPES);

const results = [];
async function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}
const autoBank = t => readJSON(`data/quiz/auto/${t}.json`);
const ALL_AUTO = T.AUTO_TYPES.flatMap(t => autoBank(t).questions);
const MOCK = readJSON('data/quiz/mock-gsat.json');
const optText = o => (typeof o === 'string' ? o : o.text);
const senseRaw = new Map();
lex.entries.forEach(e => e.senses.forEach(s => senseRaw.set(s.senseId, { s, e })));
const lookups = V.lexiconLookups(data);

/* ---------------------------------------------------------------- Q01 */
await check('Q01', '題庫可重現：build_quiz_bank.mjs --check 與提交的題庫逐位元組相同', () => {
  const r = spawnSync(process.execPath, [resolve(lab, 'tools/build_quiz_bank.mjs'), '--check'], { cwd: repo, encoding: 'utf8', timeout: 180000 });
  const tail = (r.stdout + r.stderr).trim().split('\n').slice(-2).join(' / ');
  return { ok: r.status === 0, detail: tail };
});

/* ---------------------------------------------------------------- Q02 */
await check('Q02', '16 種測驗模式：13 種題型＋混合題型／錯題重測／弱點測驗，題號 1～16 連續', () => {
  const want = ['meaning-choice', 'word-choice', 'spelling', 'cloze-choice', 'cloze-typing', 'listening', 'listen-spell', 'pos-choice', 'polysemy', 'rare-sense', 'matching', 'preposition', 'gsat-mock'];
  const keys = T.QUIZ_TYPES.map(t => t.key);
  const modes = T.QUIZ_MODES.filter(m => m.no).map(m => m.key);
  const nos = T.QUIZ_TYPES.map(t => t.no).concat(T.QUIZ_MODES.filter(m => m.no).map(m => m.no));
  const seq = nos.every((n, i) => n === i + 1) && nos.length === 16;
  const speech = T.QUIZ_TYPES.filter(t => t.speech).map(t => t.key);
  const ok = JSON.stringify(keys) === JSON.stringify(want) && JSON.stringify(modes) === JSON.stringify(['mixed', 'retest', 'weakness']) && seq
    && JSON.stringify(speech) === JSON.stringify(['listening', 'listen-spell']) && T.REASONS.length === 11 && EV.QUIZ_TYPES.length === 13;
  return { ok, detail: `題型 ${keys.length}、模式 ${modes.join('/')}、題號 ${nos.join(',')}、語音題 ${speech.join('/')}、錯誤原因 ${T.REASONS.length} 類` };
});

/* ---------------------------------------------------------------- Q03 */
await check('Q03', '全部題目重新驗證：欄位齊全、ID 唯一、字義與詞條對應、來源標示正確、沒有驗證失敗的可用題', () => {
  const seenIds = new Set();
  let failed = 0, missing = 0, wrongSource = 0, usableFailed = 0, n = 0;
  const bad = [];
  ALL_AUTO.concat(MOCK.questions).forEach(q => {
    n++;
    const v = V.validateQuestion(q, { data, seenIds });
    if (v.status === 'failed') { failed++; if (bad.length < 3) bad.push(q.questionId + ':' + v.errors[0]); }
    if (V.FIELDS.some(f => !(f in q))) { missing++; if (bad.length < 3) bad.push(q.questionId + ': 缺欄位'); }
    const auto = T.AUTO_TYPES.includes(q.questionType);
    // Phase 8.2.1：熟字僻義（以及教師核准後的多義字辨識）改用審查修訂題，來源標示 curated
    const curatedOk = q.source === 'curated' && ['rare-sense', 'polysemy'].includes(q.questionType);
    if (auto && !['lexicon-auto', 'example-auto'].includes(q.source) && !curatedOk) wrongSource++;
    if (!auto && q.source !== 'mock-authored') wrongSource++;
    if (v.status === 'failed' && q.validationStatus !== 'failed') usableFailed++;
  });
  const sources = new Set(ALL_AUTO.concat(MOCK.questions).map(q => q.source));
  return { ok: !failed && !missing && !wrongSource && !usableFailed && n === seenIds.size,
    detail: `${n} 題（自動 ${ALL_AUTO.length}＋模擬 ${MOCK.questions.length}），驗證失敗 ${failed}，缺欄位 ${missing}，來源錯誤 ${wrongSource}，來源種類：${[...sources].join('、')} ${bad.join('；')}` };
});

/* ---------------------------------------------------------------- Q04 */
await check('Q04', '選項品質：四選一皆 4 個不重複選項、正解唯一、誘答不是同一字義、字長突出的題目 ≤ 2%', () => {
  let n = 0, bad = 0, sameSense = 0, sameGloss = 0, outlier = 0;
  const ex = [];
  ALL_AUTO.concat(MOCK.questions).forEach(q => {
    if (!T.CHOICE_TYPES.has(q.questionType)) return;
    n++;
    const opts = q.options.map(optText);
    const norm = opts.map(o => o.trim().toLowerCase());
    if (opts.length !== 4 || new Set(norm).size !== 4 || norm.filter(o => o === q.correctAnswer.trim().toLowerCase()).length !== 1) { bad++; if (ex.length < 3) ex.push(q.questionId); }
    const others = q.options.filter(o => typeof o === 'object' && o.senseId && optText(o) !== q.correctAnswer);
    if (others.some(o => o.senseId === q.senseId)) sameSense++;
    if (['meaning-choice', 'listening'].includes(q.questionType)) {
      const g = senseRaw.get(q.senseId).s.gloss;
      if (others.some(o => { const r = senseRaw.get(o.senseId); return r && r.s.gloss === g; })) sameGloss++;
    }
    const lens = opts.map(o => o.length), ci = norm.indexOf(q.correctAnswer.trim().toLowerCase());
    const rest = lens.filter((_, i) => i !== ci), c = lens[ci];
    if ((c > Math.max(...rest) && c >= Math.max(...rest) * 1.7 && c - Math.max(...rest) >= 3) || (c < Math.min(...rest) && c * 1.7 <= Math.min(...rest) && Math.min(...rest) - c >= 3)) outlier++;
  });
  return { ok: !bad && !sameSense && !sameGloss && outlier / n <= 0.02,
    detail: `四選一 ${n} 題：選項錯誤 ${bad}、誘答為同一字義 ${sameSense}、誘答字義文字與正解相同 ${sameGloss}、正解字長突出 ${outlier}（${(outlier / n * 100).toFixed(2)}%）${ex.join(',')}` };
});

/* ---------------------------------------------------------------- Q05 */
await check('Q05', '答案位置：balancedPositions 各位置次數相差 ≤1、連續同位置 ≤2；實際出題 A～D 分布平均', () => {
  let fail = 0;
  for (let n = 1; n <= 120; n++) {
    const p = G.balancedPositions(n, G.rngFor('pos:' + n));
    const c = [0, 1, 2, 3].map(k => p.filter(x => x === k).length);
    let run = 1, maxRun = 1;
    for (let i = 1; i < p.length; i++) { run = p[i] === p[i - 1] ? run + 1 : 1; maxRun = Math.max(maxRun, run); }
    if (p.length !== n || Math.max(...c) - Math.min(...c) > 1 || maxRun > 2) fail++;
  }
  // 實際出題：混合題型 50 題 × 20 份
  const scope = B.scopeSenses(data, B.sanitizeConfig({ mode: 'mixed' }), { level: () => 0, senseFav: () => false, entryFav: () => false });
  const avail = B.availability(scope, { speech: true });
  const cnt = [0, 0, 0, 0];
  for (let k = 0; k < 20; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 50 }), scope, avail, seed: 'dist' + k });
    questions.filter(q => Number.isInteger(q.correctIndex) && q.options.length === 4).forEach(q => { cnt[q.correctIndex]++; if (q.options[q.correctIndex].text !== q.correctAnswer) fail++; });
  }
  const tot = cnt.reduce((a, b) => a + b, 0);
  const spread = Math.max(...cnt) - Math.min(...cnt);
  return { ok: !fail && spread <= Math.ceil(tot * 0.02), detail: `n=1～120 失敗 ${fail}；實際出題四選一 ${tot} 題，A～D：${cnt.join('/')}` };
});

/* ---------------------------------------------------------------- Q06 */
await check('Q06', '例句未改寫：克漏字／填空／詞性／多義字／僻義／介系詞題把答案填回後與字庫例句完全相同（Phase 8.2 起，quality-fixes.json 明列的例句修正除外；Phase 8.2.1 審查修訂題與修訂稿相同）；答案不外洩', () => {
  const types = ['cloze-choice', 'cloze-typing', 'pos-choice', 'polysemy', 'rare-sense', 'preposition'];
  let n = 0, diff = 0, leak = 0, blanks = 0, fixed = 0;
  const ex = [];
  const apos = s => s.replace(/[’‘]/g, "'");
  const exFix = existsSync(resolve(lab, 'data/quiz/quality-fixes.json')) ? (readJSON('data/quiz/quality-fixes.json').exampleFixes || {}) : {};
  // Phase 8.2.1：審查修訂題（source＝curated）以 data/quiz/curated/ 修訂稿為準：題幹必須與修訂稿相同，
  // 與字庫例句不同的題目必須在修訂稿標記 stemChanged（字庫原文保留）
  const curPath = resolve(lab, 'data/quiz/curated/rare-sense-revised.json');
  const CUR = new Map((existsSync(curPath) ? readJSON('data/quiz/curated/rare-sense-revised.json').items : []).map(it => [it.questionId, it]));
  let curated = 0, curChanged = 0;
  types.forEach(t => autoBank(t).questions.forEach(q => {
    n++;
    if (q.source === 'curated') {
      const it = CUR.get(q.revisedFrom || q.questionId);
      curated++;
      const lexEn = senseRaw.get(q.senseId).s.example.en;
      if (!it || it.question.questionText !== q.questionText || (apos(q.questionText) !== apos(lexEn)) !== it.stemChanged) { diff++; if (ex.length < 3) ex.push('curated ' + q.questionId); }
      if (it && it.stemChanged) curChanged++;
      return;
    }
    let orig = senseRaw.get(q.senseId).s.example.en;
    if (exFix[q.senseId]) { orig = orig.replace(exFix[q.senseId].from, exFix[q.senseId].to); fixed++; }
    const hasBlank = /_{3,}/.test(q.questionText);
    if (hasBlank && (q.questionText.match(/_{3,}/g) || []).length !== 1) blanks++;
    const filled = hasBlank ? q.questionText.replace(/_{3,}/, q.correctAnswer) : q.questionText;
    if (apos(filled) !== apos(orig)) { diff++; if (ex.length < 3) ex.push(q.questionId); }
    if (hasBlank && t !== 'preposition') {
      const ans = q.correctAnswer.toLowerCase();
      const re = new RegExp(`(^|[^a-z])${ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
      if (re.test(q.questionText.replace(/_{3,}/, ' '))) { leak++; if (ex.length < 3) ex.push('leak ' + q.questionId); }
    }
  }));
  // 介系詞題：介系詞本來就可能在句中其他地方出現（例：at school），改為檢查「片語」本身沒有在句中其他地方出現
  autoBank('preposition').questions.forEach(q => {
    const before = q.questionText.match(/([A-Za-z']+)\s+_{3,}/), after = q.questionText.match(/_{3,}\s+([A-Za-z']+)/);
    if (!before && !after) { leak++; return; }
    const phrase = (before ? `${before[1]} ${q.correctAnswer}` : `${q.correctAnswer} ${after[1]}`).toLowerCase();
    if (q.questionText.replace(/_{3,}/, ' ').toLowerCase().includes(phrase)) { leak++; if (ex.length < 3) ex.push('leak ' + q.questionId); }
  });
  // 拼字題與聽音拼字題：題幹（中文字義）不可出現英文答案
  ['spelling', 'listen-spell'].forEach(t => autoBank(t).questions.forEach(q => {
    n++;
    if (q.questionText.toLowerCase().includes(q.correctAnswer.toLowerCase())) { leak++; if (ex.length < 3) ex.push('leak ' + q.questionId); }
  }));
  return { ok: !diff && !leak && !blanks, detail: `${n} 題：與原例句不同 ${diff}、答案外洩 ${leak}、空格數錯誤 ${blanks}；依 quality-fixes.json 修正例句的題目 ${fixed}；審查修訂題 ${curated}（修訂稿改寫題幹 ${curChanged}） ${ex.join(',')}` };
});

/* ---------------------------------------------------------------- Q07 */
await check('Q07', '交叉篩選：年度×大題×原題字義×單字／多義字／多詞性／高頻，與 lexicon.json 原始欄位獨立計算相同', () => {
  const partOf = new Map();
  lex.entries.forEach(e => e.sources.forEach(src => partOf.set(src.recordId, src.part ? src.part.code : null)));
  const ctx = { level: () => 0, senseFav: () => false, entryFav: () => false };
  const cases = [
    [{ years: [111] }, ({ s }) => s.year === 111],
    [{ years: [112, 115], parts: ['vocab'] }, ({ s }) => [112, 115].includes(s.year) && partOf.get(s.recordId) === 'vocab'],
    [{ kinds: 'original', wordTypes: ['phrase'] }, ({ s, e }) => s.kind === 'original' && e.type === 'phrase'],
    [{ kinds: 'extended', multiSense: true }, ({ s, e }) => s.kind === 'extended' && e.senses.length >= 3],
    [{ highFreq: true, years: [114] }, ({ s, e }) => e.years.length >= 2 && s.year === 114],
    [{ multiPos: true, wordTypes: ['word'] }, ({ e }) => e.type === 'word' && new Set(e.pos.map(p => p.toLowerCase()).filter(p => p !== 'phr' && p !== 'idiom').map(p => (['v', 'vt', 'vi', 'linking-v', 'pp'].includes(p) ? 'v' : p))).size >= 2],
  ];
  const out = [];
  let ok = true;
  cases.forEach(([c, pred]) => {
    const got = B.scopeSenses(data, B.sanitizeConfig(c), ctx).length;
    let want = 0;
    lex.entries.forEach(e => e.senses.forEach(s => { if (pred({ s, e })) want++; }));
    out.push(`${got}/${want}`);
    if (got !== want || !got) ok = false;
  });
  return { ok, detail: out.join('、') };
});

/* ---------------------------------------------------------------- Q08 */
await check('Q08', '個人條件為「任一符合」：收藏∪曾經答錯∪今日到期∪反覆遺忘，並與年度條件交集', () => {
  const all = data.entries.flatMap(e => e.senses);
  const fav = new Set(all.slice(0, 5).map(s => s.senseId));
  const wrong = new Set(all.slice(3, 9).map(s => s.senseId));
  const due = new Set(all.slice(100, 102).map(s => s.senseId));
  const leech = new Set([all[500].senseId]);
  const entryFav = new Set([data.entries[50].entryId]);
  const ctx = { level: () => 0, senseFav: sid => fav.has(sid), entryFav: eid => entryFav.has(eid), wrong, due, leech };
  const got = new Set(B.scopeSenses(data, B.sanitizeConfig({ personal: ['fav', 'wrong', 'due', 'leech'] }), ctx).map(x => x.s.senseId));
  const want = new Set([...fav, ...wrong, ...due, ...leech, ...data.entries[50].senses.map(s => s.senseId)]);
  const same = got.size === want.size && [...want].every(x => got.has(x));
  const y = all[0]._.year;
  const got2 = B.scopeSenses(data, B.sanitizeConfig({ personal: ['fav', 'wrong'], years: [y] }), ctx).map(x => x.s.senseId);
  const want2 = [...new Set([...fav, ...wrong])].filter(sid => data.senseById.get(sid)._.year === y);
  const only = B.scopeSenses(data, B.sanitizeConfig({ personal: ['due'] }), ctx).length;
  return { ok: same && got2.length === want2.length && only === due.size, detail: `四項聯集 ${got.size}/${want.size}；加年度 ${got2.length}/${want2.length}；只選到期 ${only}` };
});

/* ---------------------------------------------------------------- Q09 */
await check('Q09', '驗證器能抓出錯誤題目，且 isUsable 依審查狀態決定能否出題', () => {
  const good = { questionId: 'T-1', entryId: 'E00007', senseId: 'R112-0030-O', questionType: 'gsat-mock',
    questionText: 'The city government plans to ___ the construction of two new subway lines so that residents can enjoy faster transportation soon.',
    options: ['abandon', 'accelerate', 'postpone', 'imitate'], correctAnswer: 'accelerate', explanation: 'x', translation: 'x', difficulty: 'B2', source: 'teacher-import', reviewStatus: 'pending' };
  const v0 = V.validateQuestion(good, { data });
  const cases = [
    ['三個選項', { options: ['abandon', 'accelerate', 'postpone'] }],
    ['重複選項', { options: ['abandon', 'accelerate', 'Abandon', 'imitate'] }],
    ['正解不在選項', { correctAnswer: 'promote' }],
    ['senseId 不存在', { senseId: 'R112-9999-O' }],
    ['senseId 與 entryId 不符', { entryId: 'E00001' }],
    ['兩個空格', { questionText: good.questionText.replace('residents', '___') }],
    ['題幹過短', { questionText: 'Please ___ the car now.' }],
    ['未知題型', { questionType: 'essay' }],
    ['錯誤難度', { difficulty: 'A1' }],
    ['錯誤來源', { source: 'gsat-original' }],
    ['拼字題缺正解', { questionType: 'spelling', options: [], acceptedAnswers: ['speed'] }],
  ];
  const caught = cases.filter(([, p]) => V.validateQuestion({ ...good, ...p }, { data }).status === 'failed').map(([k]) => k);
  const seenIds = new Set(['T-1']);
  const dup = V.validateQuestion(good, { data, seenIds }).status === 'failed';
  const seenContent = new Map();
  V.validateQuestion(good, { data, seenContent });
  const dupContent = V.validateQuestion({ ...good, questionId: 'T-2' }, { data, seenContent }).status === 'failed';
  const outlier = V.validateQuestion({ ...good, options: ['go', 'accelerate', 'see', 'run'] }, { data }).warnings.some(w => w.includes('字長'));
  const use = [
    V.isUsable({ ...good, validationStatus: 'passed', reviewStatus: 'pending' }) === false,
    V.isUsable({ ...good, validationStatus: 'passed', reviewStatus: 'approved' }) === true,
    V.isUsable({ ...good, validationStatus: 'passed', reviewStatus: 'rejected' }) === false,
    V.isUsable({ ...good, validationStatus: 'failed', reviewStatus: 'approved' }) === false,
    V.isUsable({ ...good, questionType: 'gsat-mock', source: 'mock-authored', validationStatus: 'passed', reviewStatus: 'auto' }) === false,
    V.isUsable({ questionType: 'meaning-choice', source: 'lexicon-auto', validationStatus: 'passed', reviewStatus: 'auto' }) === true,
  ];
  return { ok: v0.status !== 'failed' && caught.length === cases.length && dup && dupContent && outlier && use.every(Boolean),
    detail: `正常題 ${v0.status}；抓到 ${caught.length}/${cases.length}；重複 ID ${dup}；重複內容 ${dupContent}；字長提醒 ${outlier}；可用性 ${use.filter(Boolean).length}/6` };
});

/* ---------------------------------------------------------------- Q10 */
await check('Q10', '拼字判定：完全正確、英美拼法、大小寫、詞形、連字號、拼字錯誤、答錯、空白、標點與彎引號', () => {
  const C = (inp, acc, o = {}) => A.checkTyped(inp, acc, o).verdict;
  const cases = [
    [C('accelerate', ['accelerate']), 'correct'],
    [C('  Accelerate. ', ['accelerate']), 'correct'],
    [C('don’t', ["don't"]), 'correct'],
    [C('colour', ['color']), 'variant'],
    [C('colour', ['color'], { allowVariants: false }), 'variant-off'],
    [C('organise', ['organize']), 'variant'],
    [C('advertize', ['advertise']), 'spelling'],   // -ise 字不接受 -ize（不是英美拼法差異）
    [C('Color', ['color'], { caseSensitive: true }), 'case'],
    [C('Color', ['color']), 'correct'],
    [C('abuse', ['abused'], { lemma: 'abuse', group: 'v' }), 'wrong-form'],
    [C('abusing', ['abused'], { lemma: 'abuse', group: 'v' }), 'wrong-form'],
    [C('well known', ['well-known']), 'hyphen'],
    [C('acelerate', ['accelerate']), 'spelling'],
    [C('banana', ['accelerate']), 'wrong'],
    [C('', ['accelerate']), 'empty'],
  ];
  const bad = cases.map(([g, w], i) => (g === w ? null : `#${i}:${g}≠${w}`)).filter(Boolean);
  const correctFlags = A.checkTyped('colour', ['color']).correct === true && A.checkTyped('colour', ['color'], { allowVariants: false }).correct === false;
  return { ok: !bad.length && correctFlags, detail: bad.length ? bad.join(' ') : `${cases.length} 種情況皆正確` };
});

/* ---------------------------------------------------------------- Q11 */
const QC = { type: 'meaning-choice', questionId: 'meaning-choice:R112-0030-O', senseId: 'R112-0030-O', entryId: 'E00007', correctAnswer: '加速', correctIndex: 2,
  options: [{ text: '放棄', senseId: 'R115-0170-O' }, { text: '延後' }, { text: '加速', senseId: 'R112-0030-O' }, { text: '模仿' }] };
const QP = { type: 'polysemy', questionId: 'polysemy:R111-0030-X2', senseId: 'R111-0030-X2', entryId: 'E00004', correctIndex: 0, correctAnswer: 'a', sameWordOptions: ['R111-0030-O'],
  options: [{ text: 'a', senseId: 'R111-0030-X2' }, { text: 'b', senseId: 'R111-0030-O' }, { text: 'c', senseId: 'R113-0039-X1' }, { text: 'd' }] };
const QS = { type: 'spelling', questionId: 'spelling:R112-0030-O', senseId: 'R112-0030-O', entryId: 'E00007', correctAnswer: 'accelerate', acceptedAnswers: ['accelerate'], lemma: 'accelerate', group: 'v', options: [] };
const QD = { type: 'pos-choice', questionId: 'pos-choice:R111-0030-X2', senseId: 'R111-0030-X2', entryId: 'E00004', correctIndex: 1, correctAnswer: 'adj', options: [{ text: 'n' }, { text: 'adj' }, { text: 'v' }, { text: 'adv' }] };
const pairSids = ['R111-0030-O', 'R112-0030-O', 'R115-0170-O', 'R113-0039-X1'];
const QM = { type: 'matching', questionId: 'matching:' + pairSids.join('+'), senseId: pairSids[0], entryId: data.senseToEntry.get(pairSids[0]),
  pairs: pairSids.map(sid => ({ senseId: sid, entryId: data.senseToEntry.get(sid), word: sid, meaning: 'm' + sid })), meaningOrder: [2, 0, 3, 1], options: [] };
await check('Q11', '計分：四選一、拼字、未作答、配對題部分給分（每組 0.25）、自動錯誤原因（詞性、多重字義、拼字、詞形）', () => {
  const qs = [QC, QC, QP, QS, QS, QD, QM, QC];
  const ans = [{ value: 2, elapsedMs: 1000 }, { value: 0, elapsedMs: 2000 }, { value: 1 }, { value: 'acelerate' }, { value: 'accelerated' }, { value: 0 }, { value: [0, 1, 3, 2] }, null];
  const { graded, score } = S.scoreAttempt(qs, ans);
  const checks = [
    graded[0].correct && graded[0].points === 1,
    !graded[1].correct && graded[1].autoReason === null,
    graded[2].autoReason === 'polysemy' && graded[2].chosenSenseId === 'R111-0030-O',
    graded[3].autoReason === 'spelling',
    graded[4].autoReason === 'form' && graded[4].verdict === 'wrong-form',
    graded[5].autoReason === 'pos',
    graded[6].points === 0.5 && graded[6].okCount === 2 && graded[6].outcome === 'wrong',
    graded[7].outcome === 'unanswered',
    score.total === 8 && score.points === 1.5 && score.correct === 1 && score.unanswered === 1 && score.wrong === 6 && score.pct === 18.8 && score.durationMs === 3000,
    S.grade(QM, { value: [0, 1, 2, 3] }).correct === true && S.grade(QM, { value: [null, null, null, null] }).outcome === 'unanswered',
  ];
  return { ok: checks.every(Boolean), detail: `${checks.filter(Boolean).length}/${checks.length}；得分 ${score.points}/${score.total}（${score.pct}%）` };
});

/* ---------------------------------------------------------------- Q12 */
function makeAttempt(id, at, qs, ans, style = 'practice', mode = 'custom') {
  const { graded, score } = S.scoreAttempt(qs, ans);
  const attempt = { attemptId: id, status: 'submitted', submittedAt: at, startedAt: at - 60000, style, config: { mode }, questions: qs, answers: ans, score };
  return { attempt, graded, rs: S.resultsOf(attempt, graded) };
}
await check('Q12', '作答紀錄：每題／每組配對一筆、ID 穩定唯一；重複交卷不會產生第二筆', async () => {
  const T0 = Date.UTC(2026, 11, 1, 2);
  const { attempt, rs } = makeAttempt('QZTEST1', T0, [QC, QM, QS], [{ value: 2 }, { value: [0, 1, 3, 2] }, { value: 'accelerate' }]);
  const ids = rs.map(r => r.resultId);
  const shape = rs.length === 6 && new Set(ids).size === 6 && ids[0] === 'QZTEST1-0' && ids[1] === 'QZTEST1-1-0' && ids[5] === 'QZTEST1-2'
    && rs.slice(1, 5).map(r => r.senseId).join() === pairSids.join() && rs.every(r => qstore.cleanResult(r));
  const before = qstore.counts();
  const r1 = await qstore.submitAttempt(attempt, rs);
  const r2 = await qstore.submitAttempt(attempt, rs);
  const r3 = await qstore.submitAttempt({ ...attempt, submittedAt: T0 + 5 }, rs);
  const after = qstore.counts();
  return { ok: shape && r1.ok && !r2.ok && r2.reason === 'already-submitted' && !r3.ok && after.results - before.results === 6 && after.attempts - before.attempts === 1,
    detail: `${rs.length} 筆：${ids.join(',')}；第二、三次交卷：${r2.reason}/${r3.reason}；紀錄 ${before.results}→${after.results}` };
});

/* ---------------------------------------------------------------- Q13 */
await check('Q13', '錯題本：答錯→待加強、重測答對→重測已答對、標記改善→已改善、再答錯→回到待加強；其他字義不受影響', () => {
  const base = { attemptId: 'QZA', type: 'meaning-choice', entryId: 'E00004' };
  const r = (i, at, sid, outcome) => ({ ...base, resultId: 'QZA-' + i, at, senseId: sid, outcome, correct: outcome === 'correct' });
  const t = Date.UTC(2026, 11, 1);
  const seq = [r(1, t, 'R111-0030-O', 'wrong'), r(2, t + 1, 'R111-0030-X1', 'correct'), r(3, t + DAY, 'R111-0030-O', 'correct')];
  const st1 = N.bySense(seq);
  const items1 = N.notebookItems(st1, {});
  const a = items1.length === 1 && items1[0].senseId === 'R111-0030-O' && items1[0].status === 'retested';
  const st0 = N.bySense(seq.slice(0, 2));
  const b = N.notebookItems(st0, {})[0].status === 'active';
  const notes = { 'R111-0030-O': { improvedAt: t + DAY + 5, reasons: ['meaning'] } };
  const c = N.notebookItems(st1, notes)[0].status === 'improved' && N.activeErrorSet(st1, notes).size === 0;
  const st2 = N.bySense(seq.concat(r(4, t + 3 * DAY, 'R111-0030-O', 'wrong')));
  const it2 = N.notebookItems(st2, notes)[0];
  const d = it2.status === 'active' && it2.wrong === 2 && it2.total === 3 && N.activeErrorSet(st2, notes).has('R111-0030-O');
  const e = !st2.get('R111-0030-X1').wrong && N.notebookItems(st2, notes).every(x => x.senseId !== 'R111-0030-X1');
  const hid = N.notebookItems(st2, { 'R111-0030-O': { hidden: true, hiddenAt: t + 4 * DAY } })[0].hidden === true;
  const unans = N.bySense([{ ...r(9, t, 'R112-0030-O', 'unanswered') }]).get('R112-0030-O');
  const f = unans.wrong === 1 && unans.unanswered === 1;
  return { ok: a && b && c && d && e && hid && f, detail: `${[a, b, c, d, e, hid, f].map(x => (x ? '✓' : '✗')).join('')}` };
});

/* ---------------------------------------------------------------- Q14 */
await check('Q14', '弱點分析 8 個清單依規則計算（最常錯、最近錯、反覆遺忘、熟悉但錯、詞性、多重字義、曾對再錯、高頻未掌握）', () => {
  const now = Date.UTC(2026, 11, 11, 4);
  const mk = (i, sid, at, outcome, extra = {}) => ({ resultId: 'QZW-' + i, attemptId: 'QZW', at, senseId: sid, entryId: data.senseToEntry.get(sid), outcome, correct: outcome === 'correct', type: 'meaning-choice', ...extra });
  const A1 = 'R111-0030-O', A2 = 'R112-0030-O', A3 = 'R115-0170-O', A4 = 'R111-0030-X2', A5 = 'R113-0039-X1';
  const rs = [
    mk(1, A1, now - 20 * DAY, 'wrong'), mk(2, A1, now - 2 * DAY, 'wrong'),
    mk(3, A2, now - 30 * DAY, 'correct'), mk(4, A2, now - 3 * DAY, 'wrong'),
    mk(5, A3, now - 10 * DAY, 'wrong', { type: 'pos-choice', autoReason: 'pos' }),
    mk(6, A4, now - 1 * DAY, 'wrong', { type: 'polysemy', autoReason: 'polysemy' }),
    mk(7, A5, now - 40 * DAY, 'correct'), mk(8, A5, now - 39 * DAY, 'correct'),
  ].sort((a, b) => a.at - b.at);
  const stats = N.bySense(rs);
  const levels = { [A2]: 4, [A5]: 3 };
  const allSenses = data.entries.flatMap(e => e.senses.map(s => ({ s, e })));
  const lists = N.weakLists(stats, {}, { now, level: sid => levels[sid] || 0, leech: sid => sid === A5, allSenses });
  const L = Object.fromEntries(lists.map(l => [l.key, l.senseIds]));
  const hfWant = allSenses.filter(({ s, e }) => e._.years.length >= 2 && ((levels[s.senseId] || 0) === 1 || (levels[s.senseId] || 0) === 2 || (stats.get(s.senseId) && stats.get(s.senseId).lastOutcome !== 'correct'))).length;
  const checks = [
    lists.length === 8,
    JSON.stringify(L.frequent) === JSON.stringify([A1]),
    JSON.stringify(L.recent) === JSON.stringify([A4, A1, A2]),
    JSON.stringify(L.leech) === JSON.stringify([A5]),
    JSON.stringify(L.mismatch) === JSON.stringify([A2]),
    JSON.stringify(L.pos) === JSON.stringify([A3]),
    JSON.stringify(L.polysemy) === JSON.stringify([A4]),
    JSON.stringify(L.relapse) === JSON.stringify([A2]),
    L.highfreq.length === hfWant,
  ];
  const improved = N.weakLists(stats, { [A1]: { improvedAt: now } }, { now, level: () => 0, allSenses: [] });
  const ranking = N.weaknessRanking(lists, stats, now);
  return { ok: checks.every(Boolean) && !improved.find(l => l.key === 'frequent').senseIds.length && ranking.length > 0,
    detail: `${checks.map(x => (x ? '✓' : '✗')).join('')}；高頻未掌握 ${L.highfreq.length}；排序第一 ${ranking[0] && ranking[0].senseId}` };
});

/* ---------------------------------------------------------------- Q15 */
await check('Q15', '備份：匯出→匯入合併兩次不重複累加；加入新測驗才增加；筆記較新者優先；replace 取代；無效紀錄被略過', async () => {
  await qstore.updateNotes({ 'R112-0030-O': { note: '舊筆記', reasons: ['spelling'] } });
  const exp = JSON.parse(JSON.stringify(qstore.exportQuiz(null)));
  const c0 = qstore.counts();
  const p = qstore.parseQuiz(exp);
  const m1 = await qstore.applyQuizImport(p, 'merge');
  const m2 = await qstore.applyQuizImport(qstore.parseQuiz(exp), 'merge');
  const c1 = qstore.counts();
  const { attempt, rs } = makeAttempt('QZTEST2', Date.UTC(2026, 11, 2), [QC], [{ value: 0 }]);
  const exp2 = JSON.parse(JSON.stringify(exp));
  exp2.attempts.push(attempt); exp2.results.push(...rs);
  exp2.results.push({ resultId: 'bad id!', senseId: 'x' });
  exp2.notes['R112-0030-O'] = { note: '新筆記', reasons: ['spelling'], updatedAt: Date.now() + 100000 };
  const p2 = qstore.parseQuiz(exp2);
  const m3 = await qstore.applyQuizImport(p2, 'merge');
  const c2 = qstore.counts();
  const noteOk = qstore.getNote('R112-0030-O').note === '新筆記';
  const m4 = await qstore.applyQuizImport(qstore.parseQuiz(exp), 'replace');
  const c3 = qstore.counts();
  const ok = m1.attempts === 0 && m1.results === 0 && m2.results === 0 && c1.results === c0.results && c1.attempts === c0.attempts
    && p2.invalid === 1 && m3.attempts === 1 && m3.results === 1 && c2.results === c0.results + 1 && noteOk
    && c3.attempts === c0.attempts && c3.results === c0.results && qstore.parseQuiz(undefined).present === false;
  return { ok, detail: `原 ${c0.attempts} 份/${c0.results} 筆 → 合併兩次 ${c1.attempts}/${c1.results} → 加入新測驗 ${c2.attempts}/${c2.results}（無效 ${p2.invalid}）→ 取代 ${c3.attempts}/${c3.results}；筆記 ${noteOk ? '較新者優先' : '錯誤'}` };
});

/* ---------------------------------------------------------------- Q16 */
await check('Q16', '測驗與 SRS 隔離：SCHEDULE_FROM_QUIZ=false；測驗模組不讀寫 reviewStates／reviewLogs，也不呼叫排程；熟悉度只在學生手動按鈕時變更', () => {
  const dir = resolve(lab, 'js/quiz');
  const files = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => resolve(dir, f)).concat([resolve(lab, 'js/views/quiz.js'), resolve(lab, 'js/views/errorbook.js')]);
  const offenders = [];
  let levelWrites = 0;
  files.forEach(f => {
    const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    // 只允許讀取（今日到期、反覆遺忘的篩選）；不得呼叫任何會寫入排程或作答紀錄的函式
    if (/reviewStates|reviewLogs|srs\.(rate|undoRate|rebuildAll|rerunMigration|applySrsImport|clearAll)\(|appendLog|logReview|reviewlog\.js|srs\/session/.test(src)) offenders.push(f.split('/').slice(-2).join('/'));
    const m = src.match(/store\.change\(/g);
    if (m) {
      const lv = src.match(/kind:\s*'sense'[^}]*level\s*:/g);
      if (lv) levelWrites += lv.length;
    }
  });
  const resultsSrc = readFileSync(resolve(lab, 'js/quiz/results.js'), 'utf8');
  const manualOnly = levelWrites <= 2 && /data-adjust|改為模糊印象/.test(resultsSrc);
  return { ok: EV.SCHEDULE_FROM_QUIZ === false && !offenders.length && manualOnly,
    detail: `SCHEDULE_FROM_QUIZ=${EV.SCHEDULE_FROM_QUIZ}；違規檔案 ${offenders.join(',') || '無'}；改熟悉度的程式碼 ${levelWrites} 處（成績頁學生手動按鈕）` };
});

/* ---------------------------------------------------------------- Q17 */
await check('Q17', '學測模擬題：題目檔 40 題皆為「待審」，只有已發布的教師審查決定（Phase 8.2.1 起 Howard 核准）或本機審查才會開放；題幹 20～25 字、一個空格、標示命題者預估難度', async () => {
  const qs = MOCK.questions;
  const words = qs.map(q => V.countWords(q.questionText));
  const shape = qs.length === 40 && qs.every(q => q.reviewStatus === 'pending' && q.source === 'mock-authored' && (q.questionText.match(V.BLANK_RE) || []).length === 1 && ['B1', 'B2', 'C1'].includes(q.difficulty) && q.options.length === 4 && q.explanation && q.translation)
    && words.every(w => w >= 20 && w <= 25);
  const b2 = qs.filter(q => q.difficulty === 'B2').length;
  // 已發布的審查決定（review-overrides.json）：只有註明 Howard 確認的通過決定才算教師核准
  const pub = readJSON('data/quiz/review-overrides.json').decisions || {};
  const pubOk = qs.filter(q => pub[q.questionId] && pub[q.questionId].reviewStatus === 'approved');
  const pubNoted = pubOk.every(q => /Howard Chang/.test(pub[q.questionId].note || ''));
  const P = pubOk.length;
  const before = bank.mockPool('mixed').length;
  const scope = B.scopeSenses(data, B.sanitizeConfig({}), { level: () => 0, senseFav: () => false, entryFav: () => false });
  const av0 = B.availability(scope, {}).byType['gsat-mock'];
  // 本機審查：已開放時本機標記不通過會少 1 題；尚未開放時本機通過會多 1 題
  const q0 = qs[0], wasOpen = P > 0 && pub[q0.questionId] && pub[q0.questionId].reviewStatus === 'approved';
  await qstore.setReview(q0.questionId, { reviewStatus: wasOpen ? 'rejected' : 'approved', note: 'unit test' });
  const after = bank.mockPool('mixed').length;
  const av1 = B.availability(scope, {}).byType['gsat-mock'];
  const diffPool = bank.mockPool(q0.difficulty).length;
  const diffAll = qs.filter(q => q.difficulty === q0.difficulty && (q === q0 ? !wasOpen : (pub[q.questionId] || {}).reviewStatus === 'approved')).length;
  await qstore.setReview(q0.questionId, null);
  const back = bank.mockPool('mixed').length;
  const noWrite = !readFileSync(resolve(lab, 'js/quiz/bank.js'), 'utf8').includes('lexicon.json\'');
  const beforeOk = before === P && (P === 0 ? av0.reason === 'not-reviewed' : av0.questions === P);
  const afterOk = after === (wasOpen ? P - 1 : P + 1) && av1.questions === after && diffPool === diffAll;
  return { ok: shape && b2 >= 20 && pubNoted && beforeOk && afterOk && back === P && noWrite,
    detail: `40 題字數 ${Math.min(...words)}～${Math.max(...words)}、B2 ${b2} 題；已發布教師核准 ${P} 題（註明 Howard 確認 ${pubNoted}）；可出 ${before}（${av0.reason}）→ 本機${wasOpen ? '不通過' : '通過'} 1 題後 ${after} → 撤銷 ${back}` };
});

/* ---------------------------------------------------------------- Q18 */
await check('Q18', '出題器：字義不重複、相鄰題目不同詞條、無語音裝置不出聽力題、特定難度只出模擬題、題數＝min(設定, 可用)', () => {
  const ctx = { level: () => 0, senseFav: () => false, entryFav: () => false };
  const scope = B.scopeSenses(data, B.sanitizeConfig({ mode: 'mixed' }), ctx);
  let dupSense = 0, adjacent = 0, total = 0;
  const typesSeen = new Set();
  for (let k = 0; k < 10; k++) {
    const avail = B.availability(scope, { speech: k % 2 === 0 });
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 100 }), scope, avail, seed: 's' + k });
    total += questions.length;
    const sids = questions.flatMap(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId]));
    if (new Set(sids).size !== sids.length) dupSense++;
    for (let i = 1; i < questions.length; i++) if (questions[i].entryId === questions[i - 1].entryId) adjacent++;
    questions.forEach(q => typesSeen.add(q.type + (k % 2 === 0 ? '' : ':nospeech')));
    if (questions.length !== 100) dupSense += 100;
  }
  const noSpeech = [...typesSeen].filter(t => t.endsWith(':nospeech') && /^(listening|listen-spell)/.test(t)).length;
  // 只有 5 個字義的範圍：題數受可用題數限制
  const small = scope.filter(x => bank.hasAuto(x.s.senseId, 'meaning-choice')).slice(0, 5);
  const cfgSmall = B.sanitizeConfig({ types: ['meaning-choice', 'spelling'], size: 50 });
  const avS = B.availability(small, {});
  const built = B.buildQuiz({ data, cfg: cfgSmall, scope: small, avail: avS, seed: 'small' });
  const capOk = built.questions.length === Math.min(50, B.capacity(cfgSmall, avS, small)) && built.questions.length === 5;
  // 特定難度：自動題沒有 CEFR，不出題
  const avB2 = B.availability(scope, { difficulty: 'B2' });
  const diffOk = Object.entries(avB2.byType).every(([t, x]) => (t === 'gsat-mock' ? true : x.questions === 0 && x.reason === 'no-difficulty'));
  // 重做同份測驗：沿用快照
  const one = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 20 }), scope, avail: B.availability(scope, {}), seed: 'same' });
  const again = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 20 }), scope, avail: B.availability(scope, {}), seed: 'same' });
  const same = JSON.stringify(one.questions) === JSON.stringify(again.questions) && JSON.stringify(B.cloneQuestions(one.questions)) === JSON.stringify(one.questions);
  const resh = B.reshuffle(one.questions, 'x').every(q => !Number.isInteger(q.correctIndex) || q.options[q.correctIndex].text === q.correctAnswer);
  return { ok: !dupSense && !adjacent && !noSpeech && capOk && diffOk && same && resh,
    detail: `10 份 × 100 題（共 ${total}）：字義重複 ${dupSense}、相鄰同詞條 ${adjacent}、無語音時聽力題 ${noSpeech}；小範圍 ${built.questions.length} 題；B2 只出模擬題 ${diffOk}；同種子可重現 ${same}` };
});

/* ---------------------------------------------------------------- Q19 */
await check('Q19', '教師匯入：CSV（BOM、引號內逗號與換行）與 JSON 解析；範本通過驗證；與既有題目 ID／內容重複、錯誤字義會被擋下', () => {
  const csv = '﻿questionId,entryId,senseId,questionType,questionText,optionA,optionB,optionC,optionD,correctAnswer,explanation,translation,difficulty\n'
    + 'TT-1,E00007,R112-0030-O,gsat-mock,"The city government plans to ___ the construction of two new subway lines, so that residents can enjoy faster transportation soon.",abandon,accelerate,postpone,imitate,accelerate,"解析，含逗號","第一行\n第二行",B2\n'
    + 'TT-2,E00007,R112-9999-O,gsat-mock,"Short ___ text.",a,b,c,d,a,,,\n';
  const parsed = teacher.csvToQuestions(csv);
  const q0 = parsed.questions[0];
  const parseOk = parsed.questions.length === 2 && q0.questionId === 'TT-1' && q0.options.length === 4 && q0.explanation === '解析，含逗號' && q0.translation === '第一行\n第二行' && q0.source === 'teacher-import' && q0.reviewStatus === 'pending';
  const existing = MOCK.questions;
  const chk = teacher.checkImport(parsed.questions, data, lookups, existing);
  const chkOk = chk[0].v.status !== 'failed' && chk[1].v.status === 'failed';
  const dupId = teacher.checkImport([{ ...q0, questionId: existing[0].questionId }], data, lookups, existing)[0].v.status === 'failed';
  const dupContent = teacher.checkImport([{ ...existing[0], questionId: 'TT-9', source: 'teacher-import' }], data, lookups, existing)[0].v.status === 'failed';
  const tj = readJSON('data/quiz/templates/question-bank-template.json');
  const j = teacher.jsonToQuestions(tj);
  const tplOk = j.questions.length >= 1 && teacher.checkImport(j.questions, data, lookups, existing).every(x => x.v.status !== 'failed');
  const tcsv = teacher.csvToQuestions(readFileSync(resolve(lab, 'data/quiz/templates/question-bank-template.csv'), 'utf8'));
  const tcsvOk = tcsv.questions.length >= 1 && teacher.checkImport(tcsv.questions, data, lookups, existing).every(x => x.v.status !== 'failed');
  const forced = teacher.jsonToQuestions([{ ...q0, source: 'mock-authored', reviewStatus: 'weird' }]).questions[0];
  const forcedOk = forced.source === 'teacher-import' && forced.reviewStatus === 'pending';
  return { ok: parseOk && chkOk && dupId && dupContent && tplOk && tcsvOk && forcedOk,
    detail: `解析 ${parseOk}、檢查 ${chk.map(x => x.v.status).join('/')}、重複 ID ${dupId}、重複內容 ${dupContent}、JSON 範本 ${tplOk}、CSV 範本 ${tcsvOk}、來源強制為教師匯入 ${forcedOk}` };
});

/* ---------------------------------------------------------------- Q20 */
await check('Q20', '詞形變化：第三人稱、過去式、進行式、複數、不規則動詞與詞形分類', () => {
  const cases = [
    [I.thirdPerson('go'), 'goes'], [I.thirdPerson('study'), 'studies'], [I.thirdPerson('play'), 'plays'],
    [I.pastForm('stop'), 'stopped'], [I.pastForm('carry'), 'carried'], [I.pastForm('begin'), 'began'], [I.ppForm('begin'), 'begun'],
    [I.ingForm('make'), 'making'], [I.ingForm('run'), 'running'], [I.ingForm('visit'), 'visiting'],
    [I.pluralForm('city'), 'cities'], [I.pluralForm('box'), 'boxes'], [I.pluralForm('child'), 'children'],
  ];
  const bad = cases.filter(([g, w]) => g !== w).map(([g, w]) => `${g}≠${w}`);
  const forms = I.allForms('abandon', 'v');
  const fOk = ['abandon', 'abandons', 'abandoned', 'abandoning'].every(f => forms.has(f));
  return { ok: !bad.length && fOk, detail: bad.length ? bad.join(' ') : `${cases.length} 個詞形皆正確` };
});

/* ---------------------------------------------------------------- Q21 */
await check('Q21', '不冒充學測原題與 CEFR：自動題 difficulty 皆為空、搭配詞題型停用、題目與解析不把自動題稱為學測原題（「原題字義」是字庫的字義分類，不算）', () => {
  const diffSet = ALL_AUTO.filter(q => q.difficulty !== null && q.difficulty !== undefined).length;
  const claim = ALL_AUTO.concat(MOCK.questions).filter(q => /學測原題(?!字義)|大考原題|歷屆原題|官方試題/.test(q.questionText + (q.explanation || ''))).length;
  const colloc = lex.entries.some(e => e.senses.some(s => s.collocations)) ? 'has-data' : 'null';
  const prepOnly = autoBank('preposition').questions.every(q => q.options.every(o => /^[A-Za-z]+$/.test(optText(o))));
  const mf = readJSON('data/quiz/manifest.json');
  return { ok: !diffSet && !claim && colloc === 'null' && prepOnly && mf.lexicon && mf.lexicon.sha256,
    detail: `自動題有難度 ${diffSet}、聲稱原題 ${claim}、字庫搭配詞資料 ${colloc}（搭配詞子題型停用，只出介系詞題）` };
});

/* ---------------------------------------------------------------- Q22 */
await check('Q22', '字庫與原始 111～115 HTML 未修改（與 main 分支逐位元組相同）；題庫記錄的字庫雜湊一致', () => {
  const sha = b => createHash('sha256').update(b).digest('hex');
  const mf = readJSON('data/quiz/manifest.json');
  const lexSha = sha(readFileSync(resolve(lab, 'data/lexicon.json')));
  let gitDetail = '';
  let gitOk = true;
  try {
    const ref = (() => { for (const r of ['origin/main', 'main']) { try { execFileSync('git', ['rev-parse', '--verify', r], { cwd: repo, stdio: 'pipe' }); return r; } catch (e) { /* next */ } } return null; })();
    if (!ref) gitDetail = '找不到 main 分支（略過比對）';
    else {
      const files = ['111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html', 'lab/data/lexicon.json', 'lab/data/id-registry.json'];
      const same = files.filter(f => sha(execFileSync('git', ['show', `${ref}:${f}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 })) === sha(readFileSync(resolve(repo, f))));
      gitOk = same.length === files.length;
      gitDetail = `與 ${ref} 相同 ${same.length}/${files.length}`;
    }
  } catch (e) { gitDetail = 'git 無法使用（略過比對）'; }
  return { ok: mf.lexicon.sha256 === lexSha && gitOk, detail: `${gitDetail}；字庫 SHA-256 ${lexSha.slice(0, 12)}…` };
});

/* ---------------------------------------------------------------- Q23 */
await check('Q23', '儲存版本：IndexedDB 仍為 v1（不升級）、匯出格式 v3 以上（Phase 6 起為 v4）、可讀 v1～v3；quizResults 為 Phase 2 預留的資料表', () => {
  const src = readFileSync(resolve(lab, 'js/store.js'), 'utf8');
  const dbv = (src.match(/DB_VERSION\s*=\s*(\d+)/) || [])[1];
  const hasStore = /quizResults/.test(src);
  /* Phase 8：匯入流程移到 js/backup.js（設定頁呼叫） */
  const settings = readFileSync(resolve(lab, 'js/views/settings.js'), 'utf8') + readFileSync(resolve(lab, 'js/backup.js'), 'utf8');
  return { ok: dbv === '1' && store.EXPORT_FORMAT_VERSION >= 3 && [1, 2, 3].every(n => store.parseImport({ format: store.EXPORT_FORMAT, formatVersion: n, entries: [], senses: [] }).ok) && hasStore && /parseQuiz/.test(settings) && qstore.RESULT_STORE === 'quizResults',
    detail: `DB_VERSION=${dbv}、EXPORT_FORMAT_VERSION=${store.EXPORT_FORMAT_VERSION}` };
});

/* ---------------------------------------------------------------- Q24 */
await check('Q24', '題庫索引與實際題目一致：index.json 每個字義的題型位元與 auto 題庫中可用題目（套用已發布的審查決定）相同；熟字僻義題目檔維持待審，待審清單＝沒有教師核准的題目', () => {
  const ix = readJSON('data/quiz/index.json');
  let mismatch = 0, n = 0;
  const want = new Map();
  const pub = readJSON('data/quiz/review-overrides.json').decisions || {};
  const withPub = q => (pub[q.questionId] && pub[q.questionId].reviewStatus ? { ...q, reviewStatus: pub[q.questionId].reviewStatus } : q);
  ix.types.forEach((t, bit) => autoBank(t).questions.forEach(q => { if (V.isUsable(withPub(q))) want.set(q.senseId, (want.get(q.senseId) || 0) | (1 << bit)); }));
  const keys = new Set([...want.keys(), ...Object.keys(ix.senses)]);
  keys.forEach(sid => { n++; if ((want.get(sid) || 0) !== (ix.senses[sid] || 0)) mismatch++; });
  const rare = autoBank('rare-sense').questions;
  const effPending = rare.map(withPub).filter(q => q.reviewStatus === 'pending' && q.validationStatus !== 'failed').map(q => q.senseId).sort();
  const listed = (ix.pending['rare-sense'] || []).slice().sort();
  const rareOk = JSON.stringify(effPending) === JSON.stringify(listed) && rare.every(q => q.reviewStatus === 'pending');
  const usableRare = rare.filter(q => V.isUsable(withPub(q))).length;
  return { ok: !mismatch && rareOk, detail: `${n} 個字義、不一致 ${mismatch}；熟字僻義 ${rare.length} 題（題目檔皆待審）：已發布核准後可用 ${usableRare}、待審清單 ${listed.length}（${listed.join('、') || '無'}）` };
});

/* ---------------------------------------------------------------- Q25 */
await check('Q25', '審查決定「不通過」的自動題不再出題（hasAuto、可用題數、出題器都排除）', async () => {
  const sid = ALL_AUTO.find(q => q.questionType === 'meaning-choice').senseId;
  const qid = `meaning-choice:${sid}`;
  const scope = B.scopeSenses(data, B.sanitizeConfig({}), { level: () => 0, senseFav: () => false, entryFav: () => false }).filter(x => x.s.senseId === sid);
  const before = bank.hasAuto(sid, 'meaning-choice') && B.availability(scope, {}).byType['meaning-choice'].questions === 1;
  await qstore.setReview(qid, { reviewStatus: 'rejected', note: 'unit test' });
  const after = !bank.hasAuto(sid, 'meaning-choice') && B.availability(scope, {}).byType['meaning-choice'].questions === 0;
  const built = B.buildQuiz({ data, cfg: B.sanitizeConfig({ size: 5 }), scope, avail: { byType: { 'meaning-choice': { questions: 1 } } }, seed: 'rej' });
  await qstore.setReview(qid, null);
  const restored = bank.hasAuto(sid, 'meaning-choice');
  return { ok: before && after && built.questions.length === 0 && restored, detail: `${qid}：通過前可出 ${before}、標記不通過後排除 ${after}、出題器 ${built.questions.length} 題、撤回後恢復 ${restored}` };
});

/* ------------------------------------------------------------------- */
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
