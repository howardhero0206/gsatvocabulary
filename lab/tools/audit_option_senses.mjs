/* ==========================================================================
   v8.2.4 題庫選項字義稽核（Node.js 20+，不需安裝套件）
   用法（在 repo 根目錄）：
     node lab/tools/audit_option_senses.mjs [--lab <lab 資料夾>] [--label <報告中的名稱>] [--out <報告資料夾>] [--name <報告檔名前綴>] [--strict]
   - 掃描全部題庫：data/quiz/auto/<12 種題型>.json、data/quiz/mock-gsat.json，以及建置輸入 data/quiz/curated/*.json。
   - 逐題、逐個選項（含誘答、配對組）以 js/quiz/optsense.js 分類並檢查字義 ID：
       字彙選項必須對應到學測字庫或模擬測驗補充字彙中確實存在、而且與選項文字一致的字義；
       非字彙選項（詞性標籤、介系詞誘答、審查修訂題的中文語境誘答）另外統計。
   - 缺少字義的選項會再判斷原因：字庫有此字（對應缺漏）、字庫只有衍生字形（如 optional 收在 option 詞條）、
     只是詞形變化（praised → praise）、詞性不同，或字庫確實沒有這個字。
   - --out：寫入 <name>.json 與 <name>.md；--strict：有任何字彙選項未對應字義時結束代碼為 1（自動驗證用）。
   - --lab 可指向其他版本的 lab 資料夾（例如修復前的 v8.2.3），用同一套規則比較修復前後。
   ========================================================================== */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const LAB = resolve(arg('--lab', resolve(here, '..')));   // 被稽核的資料
const LABEL = arg('--label', relative(process.cwd(), LAB) || '.');   // 報告中顯示的資料名稱（不寫入本機絕對路徑）
const CODE = resolve(here, '..');                         // 稽核規則（一律使用目前版本的程式）
const OUT = arg('--out');
const NAME = arg('--name', 'option-sense-audit');
const STRICT = process.argv.includes('--strict');
const mod = p => import(pathToFileURL(resolve(CODE, p)).href);
const { buildData } = await mod('js/data.js');
const OS = await mod('js/quiz/optsense.js');
const { normEn } = await mod('js/quiz/lang.js');
const { baseOfIrregular } = await mod('js/quiz/inflect.js');

const readJSON = p => JSON.parse(readFileSync(p, 'utf8'));
const lex = readJSON(join(LAB, 'data/lexicon.json'));
const supPath = join(LAB, 'data/supplement/mock-vocab.json');
const sup = existsSync(supPath) ? readJSON(supPath) : null;
const data = buildData(lex, null, sup);
const fxPath = join(LAB, 'data/quiz/quality-fixes.json');
const qfix = existsSync(fxPath) ? readJSON(fxPath) : {};
const FIXES = { glossFixes: qfix.glossFixes || {}, targetFixes: qfix.targetFixes || {} };
const ovPath = join(LAB, 'data/quiz/review-overrides.json');
const overrides = existsSync(ovPath) ? (readJSON(ovPath).decisions || {}) : {};

/* 已發布審查決定後的狀態與「學生是否會看到」 */
function reviewStatus(q) { const d = overrides[q.questionId]; return d && d.reviewStatus ? d.reviewStatus : (q.reviewStatus || 'pending'); }
function isActive(q) {
  const st = reviewStatus(q);
  if (q.validationStatus === 'failed' || st === 'rejected' || st === 'pending') return false;
  if (q.questionType === 'gsat-mock' || ['mock-authored', 'teacher-import', 'curated'].includes(q.source)) return st === 'approved';
  return st === 'auto' || st === 'approved';
}

/* ---------------- 題庫 ---------------- */
const banks = [];
const autoDir = join(LAB, 'data/quiz/auto');
readdirSync(autoDir).filter(f => f.endsWith('.json')).sort().forEach(f => {
  const j = readJSON(join(autoDir, f));
  banks.push({ file: `data/quiz/auto/${f}`, type: j.questionType, questions: j.questions || [], role: 'served' });
});
const mockPath = join(LAB, 'data/quiz/mock-gsat.json');
if (existsSync(mockPath)) banks.push({ file: 'data/quiz/mock-gsat.json', type: 'gsat-mock', questions: readJSON(mockPath).questions || [], role: 'served' });
const curDir = join(LAB, 'data/quiz/curated');
if (existsSync(curDir)) readdirSync(curDir).filter(f => f.endsWith('.json')).sort().forEach(f => {
  const j = readJSON(join(curDir, f));
  const qs = (j.items || []).map(it => ({ ...it, ...(it.question || {}), questionId: it.questionId, questionType: (it.question && it.question.questionType) || (it.category === 'polysemy' ? 'polysemy' : 'rare-sense'), source: 'curated' }))
    .filter(q => Array.isArray(q.options));
  banks.push({ file: `data/quiz/curated/${f}`, type: 'curated', questions: qs, role: 'build-input' });
});

/* ---------------- 字庫索引（診斷缺漏原因用） ---------------- */
const headIx = new Map(), formIx = new Map();
const push = (m, k, v) => { if (!k) return; const a = m.get(k) || []; a.push(v); m.set(k, a); };
lex.entries.forEach(e => {
  [e.headword, ...(e.variants || [])].forEach(w => (e.senses || []).filter(s => !s.form).forEach(s => push(headIx, normEn(w), s.senseId)));
  (e.senses || []).forEach(s => { if (s.form) push(formIx, normEn(s.form), s.senseId); });
});
const SUFFIX = [[/ies$/, 'y'], [/ied$/, 'y'], [/es$/, ''], [/s$/, ''], [/ed$/, ''], [/ed$/, 'e'], [/d$/, ''], [/ing$/, ''], [/ing$/, 'e'], [/([a-z])\1ed$/, '$1'], [/([a-z])\1ing$/, '$1'], [/ier$/, 'y'], [/er$/, ''], [/iest$/, 'y'], [/est$/, '']];
function lemmas(w) {
  const out = new Set();
  const ir = baseOfIrregular(w); if (ir) out.add(ir);
  SUFFIX.forEach(([re, rep]) => { const y = w.replace(re, rep); if (y !== w && y.length > 2) out.add(y); });
  return [...out];
}
const groupOfPos = p => { const t = String(p || '').toLowerCase().replace(/\./g, '').split(/[/ ]/)[0]; return t === 'n' ? 'n' : ['v', 'vt', 'vi'].includes(t) ? 'v' : t === 'adj' ? 'adj' : t === 'adv' ? 'adv' : null; };
function diagnose(text, qPos) {
  const w = normEn(text);
  const sidsFor = arr => (arr || []).map(sid => OS.senseBrief(data, sid)).filter(Boolean);
  let cause = 'not-in-lexicon', cands = [];
  if (headIx.has(w)) { cause = 'lexicon-headword'; cands = sidsFor(headIx.get(w)); }
  else if (formIx.has(w)) { cause = 'lexicon-derivative'; cands = sidsFor(formIx.get(w)); }
  else {
    for (const l of lemmas(w)) {
      if (headIx.has(l)) { cause = 'lexicon-inflection'; cands = sidsFor(headIx.get(l)); break; }
      if (formIx.has(l)) { cause = 'lexicon-inflection'; cands = sidsFor(formIx.get(l)); break; }
    }
  }
  const g = groupOfPos(qPos);
  const posDiffers = cands.length && g && !cands.some(c => c.group === g || c.group === null);
  return { cause, posDiffers: !!posDiffers, candidates: cands.map(c => ({ senseId: c.senseId, word: c.word, pos: c.pos, gloss: c.gloss })) };
}
export const CAUSE_LABEL = {
  'lexicon-headword': '字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏）',
  'lexicon-derivative': '字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID',
  'lexicon-inflection': '選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID',
  'not-in-lexicon': '111～115 學測字庫沒有收錄這個字',
};

/* ---------------- 稽核 ---------------- */
const rows = [];        // 每個選項一筆
const perType = new Map();
const T = k => { if (!perType.has(k)) perType.set(k, { type: k, questions: 0, activeQuestions: 0, options: 0, lexical: 0, ok: 0, okSup: 0, missing: 0, invalid: 0, mismatch: 0, nonLexical: {}, affected: new Set(), affectedActive: new Set(), activeLexical: 0, activeOk: 0, activeProblems: 0, typed: 0 }); return perType.get(k); };
banks.forEach(b => b.questions.forEach(q => {
  const type = b.role === 'build-input' ? `curated:${q.questionType}` : (q.questionType || b.type);
  const t = T(type);
  const active = b.role === 'served' && isActive(q);
  t.questions++; if (active) t.activeQuestions++;
  const res = OS.checkOptions(q, data, FIXES);
  if (!res.length) t.typed++;
  // 題目本身的目標字義（每一題都要存在）
  const target = OS.senseBrief(data, q.senseId);
  if (!target) rows.push({ file: b.file, type, questionId: q.questionId, active, index: -1, text: q.correctAnswer, kind: 'target', senseId: q.senseId, status: 'invalid', note: '題目字義 ID 不存在' });
  res.forEach(r => {
    t.options++;
    if (OS.NON_LEXICAL_KINDS.has(r.kind)) {
      t.nonLexical[r.kind] = (t.nonLexical[r.kind] || 0) + 1;
      if (r.status === 'na') return;
    } else {
      t.lexical++;
      if (active) t.activeLexical++;
    }
    if (r.status === 'ok') { t.ok++; if (r.sense && r.sense.supplement) t.okSup++; if (active) t.activeOk++; return; }
    t[r.status]++;
    t.affected.add(q.questionId); if (active) { t.affectedActive.add(q.questionId); t.activeProblems++; }
    const d = r.status === 'missing' && r.kind === 'lexical-word' ? diagnose(r.text, q.partOfSpeech) : null;
    rows.push({ file: b.file, type, questionId: q.questionId, active, index: r.index, letter: String.fromCharCode(65 + r.index), text: r.text, correct: r.correct, kind: r.kind, senseId: r.senseId, status: r.status, note: r.note, questionPos: q.partOfSpeech || null, diagnosis: d });
  });
}));

const types = [...perType.values()];
const sum = k => types.reduce((n, t) => n + (typeof t[k] === 'number' ? t[k] : t[k].size), 0);
const problems = rows.filter(r => r.status !== 'ok' && r.status !== 'na');
const lexicalProblems = problems.filter(r => r.kind !== 'target');
const uniqueWords = new Set(problems.filter(r => r.kind === 'lexical-word').map(r => normEn(r.text)));
const byCause = {};
problems.filter(r => r.diagnosis).forEach(r => { byCause[r.diagnosis.cause] = (byCause[r.diagnosis.cause] || 0) + 1; });
const nonLexTotal = {};
types.forEach(t => Object.entries(t.nonLexical).forEach(([k, n]) => { nonLexTotal[k] = (nonLexTotal[k] || 0) + n; }));
const summary = {
  lab: LABEL, generatedAt: new Date().toISOString(),
  lexicon: { entries: data.counts.entries, senses: data.counts.senses },
  supplement: { entries: data.sup.counts.entries, senses: data.sup.counts.senses, invalid: data.sup.invalid },
  questions: sum('questions'), activeQuestions: sum('activeQuestions'), options: sum('options'),
  lexicalOptions: sum('lexical'), lexicalOk: sum('ok'), lexicalOkSupplement: sum('okSup'),
  missing: sum('missing'), invalid: sum('invalid'), mismatch: sum('mismatch'),
  coverage: sum('lexical') ? sum('ok') / sum('lexical') : 1,
  activeLexicalOptions: sum('activeLexical'), activeLexicalOk: sum('activeOk'), activeProblems: sum('activeProblems'),
  activeCoverage: sum('activeLexical') ? sum('activeOk') / sum('activeLexical') : 1,
  affectedQuestions: sum('affected'), affectedActiveQuestions: sum('affectedActive'),
  missingUniqueWords: uniqueWords.size, missingByCause: byCause, nonLexical: nonLexTotal,
  targetProblems: problems.filter(r => r.kind === 'target').length,
};
const json = {
  summary,
  types: types.map(t => ({ ...t, affected: t.affected.size, affectedActive: t.affectedActive.size })),
  problems: lexicalProblems.concat(problems.filter(r => r.kind === 'target')),
};

/* ---------------- 輸出 ---------------- */
const pct = x => `${(x * 100).toFixed(2)}%`;
const n = x => Number(x).toLocaleString('en-US');
const TYPE_ZH = { 'meaning-choice': '英翻中', 'word-choice': '中翻英', spelling: '拼字', 'cloze-choice': '克漏字選擇', 'cloze-typing': '例句填空', listening: '聽音辨義', 'listen-spell': '聽音拼字', 'pos-choice': '詞性辨識', polysemy: '多義字', 'rare-sense': '熟字僻義', matching: '配對', preposition: '介系詞', 'gsat-mock': '學測詞彙模擬' };
const tz = t => (t.startsWith('curated:') ? `修訂稿（建置輸入）・${TYPE_ZH[t.slice(8)] || t.slice(8)}` : (TYPE_ZH[t] || t));
function md() {
  const L = [];
  L.push(`# 題庫選項字義稽核（${NAME}）`, '');
  L.push(`- 稽核資料：\`${LABEL}\``, `- 產生時間：${summary.generatedAt}`, `- 學測字庫：${n(summary.lexicon.entries)} 個詞條、${n(summary.lexicon.senses)} 個字義；模擬測驗補充字彙：${n(summary.supplement.entries)} 個詞條、${n(summary.supplement.senses)} 個字義（另外統計）`, '');
  L.push('## 總覽', '');
  L.push('| 項目 | 全部題目 | 學生可作答的題目 |', '|---|---:|---:|');
  L.push(`| 題目數 | ${n(summary.questions)} | ${n(summary.activeQuestions)} |`);
  L.push(`| 字彙選項（需對應字義） | ${n(summary.lexicalOptions)} | ${n(summary.activeLexicalOptions)} |`);
  L.push(`| 已對應字義 | ${n(summary.lexicalOk)}（其中補充字彙 ${n(summary.lexicalOkSupplement)}） | ${n(summary.activeLexicalOk)} |`);
  L.push(`| 字義覆蓋率 | ${pct(summary.coverage)} | ${pct(summary.activeCoverage)} |`);
  L.push(`| 未對應的選項（缺少／不存在／不符） | ${n(summary.missing + summary.invalid + summary.mismatch)}（${n(summary.missing)}／${n(summary.invalid)}／${n(summary.mismatch)}） | ${n(summary.activeProblems)} |`);
  L.push(`| 受影響題數 | ${n(summary.affectedQuestions)} | ${n(summary.affectedActiveQuestions)} |`);
  L.push(`| 未對應的不重複英文字 | ${n(summary.missingUniqueWords)} | |`, '');
  if (Object.keys(byCause).length) {
    L.push('### 未對應英文選項的原因', '', '| 原因 | 選項數 |', '|---|---:|');
    Object.entries(byCause).forEach(([k, v]) => L.push(`| ${CAUSE_LABEL[k] || k} | ${n(v)} |`));
    L.push('');
  }
  L.push('### 非字彙選項（依設計不對應字義 ID，另外統計）', '', '| 類別 | 選項數 | 說明 |', '|---|---:|---|');
  const NL = { 'pos-label': '詞性辨識題的「名詞／動詞／形容詞／副詞」是文法類別，不是字詞', 'function-word': '介系詞題的誘答介系詞放進該片語不成立，沒有可對應的字義', 'context-gloss': '審查修訂題自寫的中文誘答是「這個字在本句的錯誤解讀」，不是任何英文字的字義；選項本身就是中文' };
  Object.entries(nonLexTotal).forEach(([k, v]) => L.push(`| ${OS.OPTION_KINDS[k]} | ${n(v)} | ${NL[k] || ''} |`));
  L.push('');
  L.push('## 各題型', '', '| 題型 | 題目 | 可作答 | 選項 | 字彙選項 | 已對應 | 補充字彙 | 缺少 | 不存在 | 不符 | 受影響題（可作答） | 覆蓋率 | 非字彙選項 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|');
  types.forEach(t => {
    const nl = Object.entries(t.nonLexical).map(([k, v]) => `${OS.OPTION_KINDS[k]} ${n(v)}`).join('；') || '—';
    L.push(`| ${tz(t.type)} | ${n(t.questions)} | ${n(t.activeQuestions)} | ${n(t.options)} | ${n(t.lexical)} | ${n(t.ok)} | ${n(t.okSup)} | ${n(t.missing)} | ${n(t.invalid)} | ${n(t.mismatch)} | ${n(t.affected.size)}（${n(t.affectedActive.size)}） | ${t.lexical ? pct(t.ok / t.lexical) : '—（輸入題，沒有選項）'} | ${nl} |`);
  });
  L.push('');
  L.push('## 未對應字義的選項清單', '');
  if (!json.problems.length) L.push('（無）全部字彙選項都已對應到字庫或補充字彙中存在、而且與選項文字一致的字義。', '');
  else {
    L.push('| 題目 | 學生可作答 | 選項 | 正解 | 類別 | 狀態 | 原因 | 字庫中可能相關的字義（僅供人工判斷，不自動採用） |', '|---|---|---|---|---|---|---|---|');
    json.problems.forEach(r => {
      const d = r.diagnosis;
      const cands = d && d.candidates.length ? d.candidates.slice(0, 4).map(c => `${c.senseId} ${c.word}（${c.pos}）${c.gloss}`).join('<br>') : '';
      L.push(`| ${r.questionId} | ${r.active ? '是' : '否'} | ${r.letter || '—'} ${r.text} | ${r.correct ? '✓' : ''} | ${OS.OPTION_KINDS[r.kind] || r.kind} | ${OS.STATUS_LABEL[r.status]} | ${d ? CAUSE_LABEL[d.cause] + (d.posDiffers ? '；字庫的詞性與題目不同' : '') : (r.note || '')} | ${cands} |`);
    });
    L.push('');
  }
  return L.join('\n');
}

if (OUT) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${NAME}.json`), JSON.stringify(json, null, 1) + '\n');
  writeFileSync(join(OUT, `${NAME}.md`), md() + '\n');
}
console.log(`題目 ${summary.questions}（可作答 ${summary.activeQuestions}）、選項 ${summary.options}；字彙選項 ${summary.lexicalOptions}，已對應 ${summary.lexicalOk}（補充字彙 ${summary.lexicalOkSupplement}），覆蓋率 ${pct(summary.coverage)}；`
  + `未對應 ${summary.missing + summary.invalid + summary.mismatch}（缺少 ${summary.missing}、不存在 ${summary.invalid}、不符 ${summary.mismatch}），受影響題 ${summary.affectedQuestions}（可作答 ${summary.affectedActiveQuestions}），不重複單字 ${summary.missingUniqueWords}；`
  + `非字彙選項 ${JSON.stringify(nonLexTotal)}；題目字義錯誤 ${summary.targetProblems}`);
if (STRICT && (json.problems.length)) { console.error(`稽核未通過：${json.problems.length} 個選項或題目沒有有效的字義對應`); process.exit(1); }
