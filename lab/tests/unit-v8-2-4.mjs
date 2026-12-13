/* ==========================================================================
   v8.2.4 單元測試：題庫選項字義一致性與「模擬測驗補充字彙」（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-v8-2-4.mjs [lab/data/lexicon.json]
   範圍：
     S01 歷屆學測字庫完全沒有改動：lexicon.json 與 v8.2.3 相同，仍為 868 個詞條、2,616 個字義；補充字彙不在 data.entries／senseById／counts
     S02 全部題庫（自動題 12 種、學測模擬題、教師修訂稿）每一個字彙選項都有有效的字義 ID 且與選項文字相符（覆蓋率 100%）
     S03 學測模擬題只新增 options[].senseId：題幹、選項文字與順序、正解、解析、翻譯都和 v8.2.3 相同
     S04 回報的四個字（negligible、remarkable、imperceptible、illusory）與 MOCK-029 每個選項都有正確中文字義
     S05 補充字彙檔通過完整檢查（格式、永久 ID、registry、usedIn、必要欄位、不標示為學測字彙）
     S06 補充字彙的分類與來源：沒有年度／學測來源、kind 為 supplement、字庫已有同字時記錄 lexiconEntryId 且字義不重複
     S07 檢查會擋下錯誤：缺少 senseId、ID 不存在、字義與選項不符、補充字彙缺欄位／ID 重複／標示學測年度／registry 遺失
     S08 作答中（mode 'run'）的 HTML 與 v8.2.3 逐字相同（不洩漏答案）；自動題型作答後的 HTML 也與 v8.2.3 相同
     S09 學測模擬題作答後：每個選項都有中文字義、補充字彙有「補充字彙」標示、每個選項都有星星，不再出現「字庫未收錄這個選項的字義」
     S10 v8.2.3 的作答快照（選項沒有 senseId）也能顯示中文字義：依 questionId＋選項文字對照已發布題庫，不依拼字猜測
     S11 詞形變化的選項顯示原形（praised → praise）；補充字彙的「妳選的選項」說明
     S12 紀錄相容：qstore 接受補充字彙的 chosenSenseId；store 匯入接受 SUP 字義 ID（備份格式仍為 6、IndexedDB 仍為 1）
     S13 教師匯入：CSV optionASenseId～optionDSenseId、JSON options[].senseId 會保留；缺少字義時檢查列出提醒
     S14 建置關卡：build_quiz_bank --check 通過，manifest 記錄選項字義覆蓋率 100% 與補充字彙統計；稽核工具 --strict 通過
     S15 學習分析與學習計畫只統計學測字庫字義（補充字彙不列入 2,616 口徑）；單字卡、交接可以帶入補充字彙
     S16 版本與離線清單：site.js 8.2.4、changelog 一致、sw.js 含補充字彙檔、build_offline --check 通過、介面用字檢查通過
   需要 git（S01、S03、S08 比對 v8.2.3＝1b7de36）。ONLY=S01,S03 只跑指定項目。
   ========================================================================== */
import { readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
const OLD_REF = process.env.OLD_REF || '1b7de36';   // v8.2.3（PR #15 合併）

globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));

const T = await mod('js/quiz/types.js');
const B = await mod('js/quiz/builder.js');
const R = await mod('js/quiz/render.js');
const QV = await mod('js/quiz/qview.js');
const V = await mod('js/quiz/validate.js');
const OS = await mod('js/quiz/optsense.js');
const L = await mod('js/quiz/lang.js');
const TE = await mod('js/quiz/teacher.js');
const qstore = await mod('js/quiz/qstore.js');
const bank = await mod('js/quiz/bank.js');
const store = await mod('js/store.js');
const H = await mod('js/planner/handoff.js');
const D = await mod('js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const SUP = readJSON('data/supplement/mock-vocab.json');
const REG = readJSON('data/supplement/id-registry.json');
const MOCK = readJSON('data/quiz/mock-gsat.json');
const FIXES = (() => { const f = readJSON('data/quiz/quality-fixes.json'); return { glossFixes: f.glossFixes || {}, targetFixes: f.targetFixes || {} }; })();
const data = D.buildData(lex, null, clone(SUP));
const dataNoSup = D.buildData(lex, null);
await bank.loadBase();
await bank.loadTypes(T.AUTO_TYPES);
const lookups = V.lexiconLookups(data);

/* v8.2.3 的程式與資料：解開到暫存資料夾後載入，比對 HTML 與題目內容 */
let OLD = null, oldDir = null;
try {
  oldDir = mkdtempSync(join(tmpdir(), 'v824-old-'));
  const tar = git('archive', OLD_REF, 'lab/js', 'lab/data/quiz/mock-gsat.json', 'lab/data/lexicon.json');
  execFileSync('tar', ['-x', '-C', oldDir], { input: tar });
  OLD = await import(pathToFileURL(join(oldDir, 'lab/js/quiz/render.js')).href);
} catch (e) { console.log(`（無法取得 ${OLD_REF}，S01／S03／S08 的 v8.2.3 比對會失敗）`, e.message); }

const results = [];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
async function check(id, name, fn) {
  if (ONLY && !ONLY.has(id)) return;
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}

/* 全部題目：自動題 12 種（含教師修訂稿套用後的多義字／熟字僻義）＋學測模擬題 */
const AUTO = T.AUTO_TYPES.flatMap(t => bank.autoQuestionsOf(t));
const MOCKQ = MOCK.questions;
let seed = 11;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const snap = q => B.placeAnswer(B.snapshot(q), Math.floor(rnd() * 4), rnd);
const ctxNew = (extra = {}) => ({ data, lookups, speechOK: false, playLimit: 0, favStars: true, optionSense: bank.optionSenseOf, ...extra });
const ansPick = (q, pick) => ({ value: pick, checked: true, result: { correct: pick === q.correctIndex, outcome: pick === q.correctIndex ? 'correct' : 'wrong', chosenSenseId: (q.options[pick] || {}).senseId || null } });
const starsIn = html => [...html.matchAll(/data-fav-sid="([^"]+)"/g)].map(m => m[1]);
const NOT_FOUND = '字庫未收錄這個選項的字義';

await check('S01', '歷屆學測字庫沒有改動：lexicon.json 與 v8.2.3 相同、868 詞條／2,616 字義；補充字彙不進入字庫統計', async () => {
  const cur = createHash('sha256').update(readFileSync(lexPath)).digest('hex');
  const old = createHash('sha256').update(readFileSync(join(oldDir, 'lab/data/lexicon.json'))).digest('hex');
  const supInLex = data.entries.some(e => /^SUP/.test(e.entryId)) || [...data.senseById.keys()].some(k => /^SUP/.test(k));
  const same = data.counts.entries === dataNoSup.counts.entries && data.counts.senses === dataNoSup.counts.senses && data.entries.length === dataNoSup.entries.length;
  const ok = cur === old && data.counts.entries === 868 && data.counts.senses === 2616 && !supInLex && same
    && data.sup.counts.entries === SUP.counts.entries && data.sup.counts.senses === SUP.counts.senses && data.sup.invalid === 0
    && D.senseAny(data, 'SUP0053-1') && !data.senseById.has('SUP0053-1');
  return { ok, detail: `lexicon SHA-256 ${cur.slice(0, 12)}（v8.2.3 ${old.slice(0, 12)}）；字庫 ${data.counts.entries} 詞條、${data.counts.senses} 字義；補充字彙 ${data.sup.counts.entries} 詞條、${data.sup.counts.senses} 字義（另外統計，載入失敗 ${data.sup.invalid}）` };
});

await check('S02', '全部題庫每一個字彙選項都有有效字義 ID 且與選項文字相符（覆蓋率 100%）；非字彙選項另外統計', async () => {
  const CUR = readJSON('data/quiz/curated/rare-sense-revised.json');
  const curQs = (CUR.items || []).map(it => ({ ...it, ...(it.question || {}), questionId: it.questionId, questionType: it.question && it.question.questionType || it.questionType || (it.category === 'polysemy' ? 'polysemy' : 'rare-sense'), source: 'curated' }));
  const all = AUTO.concat(MOCKQ, curQs);
  const st = { q: 0, opt: 0, lexical: 0, ok: 0, sup: 0, na: {} };
  const bad = [];
  for (const q of all) {
    st.q++;
    for (const r of OS.checkOptions(q, data, FIXES)) {
      st.opt++;
      if (r.status === 'na') { st.na[r.kind] = (st.na[r.kind] || 0) + 1; continue; }
      st.lexical++;
      if (r.status === 'ok') { st.ok++; if (r.sense && r.sense.supplement) st.sup++; } else bad.push(`${q.questionId} ${r.text} ${r.status}`);
    }
  }
  const ok = !bad.length && st.lexical === st.ok && st.lexical > 30000 && st.sup === SUP.counts.options;
  return { ok, detail: `${st.q} 題、${st.opt} 個選項；字彙選項 ${st.lexical}，已對應 ${st.ok}（補充字彙 ${st.sup}）；非字彙 ${JSON.stringify(st.na)}；問題 ${bad.length}${bad.length ? '：' + bad.slice(0, 3).join('｜') : ''}` };
});

await check('S03', '學測模擬題只新增 options[].senseId：題幹、選項文字與順序、正解、解析、翻譯都與 v8.2.3 相同', async () => {
  const old = JSON.parse(readFileSync(join(oldDir, 'lab/data/quiz/mock-gsat.json'), 'utf8'));
  const strip = q => ({ ...q, options: q.options.map(o => (typeof o === 'string' ? o : o.text)) });
  const diff = [];
  if (old.questions.length !== MOCKQ.length) diff.push('題數不同');
  MOCKQ.forEach((q, i) => {
    const o = old.questions[i];
    if (JSON.stringify(strip(q)) !== JSON.stringify(strip(o))) diff.push(q.questionId);
    if (!q.options.every(x => typeof x === 'object' && x.senseId)) diff.push(q.questionId + ' 選項缺 senseId');
    const ci = q.options.findIndex(x => x.text === q.correctAnswer);
    if (ci < 0 || q.options[ci].senseId !== q.senseId) diff.push(q.questionId + ' 正解 senseId 不是題目字義');
  });
  const otherKeys = Object.keys(MOCK).filter(k => !['questions', 'description', 'updatedAt'].includes(k)).filter(k => JSON.stringify(MOCK[k]) !== JSON.stringify(old[k]));
  return { ok: !diff.length && !otherKeys.length, detail: `${MOCKQ.length} 題比對 v8.2.3：內容差異 ${diff.length}${diff.length ? '：' + diff.slice(0, 4).join('、') : ''}；其他欄位差異 ${otherKeys.join('、') || '無'}（只更新 description、updatedAt）` };
});

await check('S04', '回報案例 MOCK-029：remarkable（字庫）、negligible／imperceptible／illusory（補充字彙）都有正確中文字義', async () => {
  const q = MOCKQ.find(x => x.questionId === 'MOCK-029');
  const rows = q.options.map(o => ({ t: o.text, sid: o.senseId, d: QV.optionDetail(data, { ...q, type: 'gsat-mock' }, o, o.senseId) }));
  const want = { remarkable: /非凡|卓越|值得注意/, negligible: /微不足道|可忽略/, imperceptible: /察覺不到|感覺不到|難以察覺/, illusory: /虛幻|錯覺|不真實/ };
  const ok = rows.every(r => r.d && want[r.t] && want[r.t].test(r.d)) && rows.find(r => r.t === 'remarkable').sid === 'R111-0028-O'
    && ['negligible', 'imperceptible', 'illusory'].every(w => /^SUP\d{4}-1$/.test(rows.find(r => r.t === w).sid));
  return { ok, detail: rows.map(r => `${r.t}（${r.sid}）→ ${r.d}`).join('；') };
});

await check('S05', '補充字彙檔通過完整檢查：格式、永久 ID、registry、usedIn 與題目一致、例句與翻譯齊全、isGsatSource=false', async () => {
  const r = OS.validateSupplement(clone(SUP), data, { registry: REG, questions: MOCKQ, zhOverlap: L.zhOverlap });
  const regOk = Object.keys(REG.entries).length === SUP.counts.entries && Object.keys(REG.senses).length === SUP.counts.senses;
  const ok = !r.errors.length && SUP.isGsatSource === false && SUP.category !== 'gsat' && regOk;
  return { ok, detail: `錯誤 ${r.errors.length}、提醒 ${r.warnings.length}${r.errors.length ? '：' + r.errors.slice(0, 3).join('｜') : ''}；${SUP.counts.entries} 詞條、${SUP.counts.senses} 字義、${SUP.counts.examples} 例句、${SUP.counts.options} 個選項；registry ${Object.keys(REG.senses).length} 個字義 ID` };
});

await check('S06', '補充字彙不標示為學測字彙：沒有年度與學測來源、kind=supplement；字庫已有同字時記錄 lexiconEntryId 且字義不重複', async () => {
  const bad = [];
  let lexLinked = 0;
  data.sup.entries.forEach(e => {
    if (e._.years.length || e._.sources.length || !e.supplement) bad.push(e.headword + ' 有學測來源');
    e.senses.forEach(s => {
      if (s.kind !== 'supplement' || s._.source || s._.year || s.year || s.source || s.recordId) bad.push(s.senseId + ' 標示學測來源');
      if (!(s.example && s.example.en && s.example.zh && s.gloss && s.posRaw)) bad.push(s.senseId + ' 缺欄位');
      if (/[A-Za-z]/.test(s.gloss)) bad.push(s.senseId + ' 中文字義含英文');
    });
    if (e.lexiconEntryId) {
      lexLinked++;
      const le = data.byId.get(e.lexiconEntryId);
      if (!le || L.normEn(le.headword) !== L.normEn(e.headword)) bad.push(e.headword + ' lexiconEntryId 錯誤');
    }
  });
  const kindLabel = QV.senseInfo(data, 'SUP0053-1');
  const ok = !bad.length && kindLabel && kindLabel.supplement && kindLabel.kindLabel === '模擬測驗補充字彙' && !kindLabel.year && !kindLabel.source;
  return { ok, detail: `檢查 ${data.sup.entries.length} 詞條：問題 ${bad.length}${bad.length ? '：' + bad.slice(0, 3).join('、') : ''}；與字庫同字（另有新字義）${lexLinked} 個；字義類型「${kindLabel && kindLabel.kindLabel}」` };
});

await check('S07', '檢查會擋下錯誤：缺 senseId／ID 不存在／字義與選項不符；補充字彙缺欄位、ID 重複、標示學測年度、registry 遺失', async () => {
  const q0 = clone(MOCKQ.find(x => x.questionId === 'MOCK-029'));
  const cases = [];
  const probe = (name, mut) => { const q = clone(q0); mut(q); const p = OS.optionProblems(q, data, FIXES); const v = V.validateQuestion(q, { data, optionSenses: 'error', ...lookups }); cases.push([name, p.length > 0 && v.status === 'failed']); };
  probe('缺少 senseId', q => { delete q.options[1].senseId; });
  probe('ID 不存在', q => { q.options[1].senseId = 'SUP9999-1'; });
  probe('ID 格式錯誤', q => { q.options[1].senseId = 'negligible'; });
  probe('字義與選項不符', q => { q.options[1].senseId = q.options[2].senseId; });
  probe('正解字義錯誤', q => { q.options[0].senseId = 'R111-0001-O'; });
  const good = OS.optionProblems(q0, data, FIXES).length === 0 && V.validateQuestion(q0, { data, optionSenses: 'error', ...lookups }).status !== 'failed';
  const sv = (name, mut, opts = {}) => { const s = clone(SUP); const reg = clone(REG); mut(s, reg); const r = OS.validateSupplement(s, data, { registry: reg, questions: MOCKQ, zhOverlap: L.zhOverlap, ...opts }); cases.push([name, r.errors.length > 0]); };
  sv('缺例句翻譯', s => { delete s.entries[0].senses[0].example.zh; });
  sv('senseId 重複', s => { s.entries[1].senses[0].senseId = s.entries[0].senses[0].senseId; });
  sv('標示學測年度', s => { s.entries[0].senses[0].year = 113; });
  sv('isGsatSource=true', s => { s.isGsatSource = true; });
  sv('中文字義含英文', s => { s.entries[0].senses[0].gloss = 'absent 缺席的'; });
  sv('registry 遺失舊 ID', s => { s.entries.splice(0, 1); s.counts.entries--; s.counts.senses--; });
  sv('新 ID 未登記', (s, reg) => { delete reg.senses[s.entries[0].senses[0].senseId]; });
  sv('usedIn 與題目不符', s => { s.entries[0].senses[0].usedIn = [{ questionId: 'MOCK-001', option: 'zzz' }]; });
  sv('與字庫 ID 衝突', s => { s.entries[0].entryId = 'E00001'; });
  const fail = cases.filter(c => !c[1]).map(c => c[0]);
  return { ok: good && !fail.length, detail: `正確題目沒有問題 ${good}；${cases.length} 種錯誤全部擋下 ${!fail.length}${fail.length ? '（沒擋下：' + fail.join('、') + '）' : ''}` };
});

await check('S08', '作答中 HTML 與 v8.2.3 逐字相同（全部題目）；自動題型作答後的選項與解析 HTML 也與 v8.2.3 相同', async () => {
  if (!OLD) return { ok: false, detail: '無法載入 v8.2.3 render.js' };
  let n = 0, diffRun = [], diffRev = [];
  const ctxO = () => ({ data, lookups, speechOK: false, playLimit: 0, favStars: true });
  const pick = q => (q.correctIndex + 1) % 4;
  const list = AUTO.filter(q => q.questionType !== 'matching').map(snap).concat(MOCKQ.map(snap));
  for (const q of list) {
    n++;
    const a = R.optionsHTML(q, { value: null }, 'run', ctxNew()), b = OLD.optionsHTML(q, { value: null }, 'run', ctxO());
    if (a !== b) diffRun.push(q.questionId);
    if (q.type === 'gsat-mock' || (T.TYPE_BY_KEY[q.type] || {}).input === 'typed') continue;
    const ans = ansPick(q, pick(q));
    const ra = R.optionsHTML(q, ans, 'feedback', ctxNew()) + R.explainHTML(q, ans, ctxNew());
    const rb = OLD.optionsHTML(q, ans, 'feedback', ctxO()) + OLD.explainHTML(q, ans, ctxO());
    if (ra !== rb) diffRev.push(q.questionId);
  }
  return { ok: !diffRun.length && !diffRev.length, detail: `${n} 題：作答中不同 ${diffRun.length}${diffRun.length ? '（' + diffRun.slice(0, 3).join('、') + '）' : ''}；自動題型作答後不同 ${diffRev.length}${diffRev.length ? '（' + diffRev.slice(0, 3).join('、') + '）' : ''}` };
});

await check('S09', '學測模擬題作答後：每個選項都有中文字義與星星、補充字彙有標示；不再出現「字庫未收錄這個選項的字義」', async () => {
  let opts = 0, withDetail = 0, stars = 0, badges = 0, supOpts = 0;
  const bad = [];
  for (const q0 of MOCKQ) {
    const q = snap(q0);
    for (const mode of ['feedback', 'review']) {
      const ans = ansPick(q, (q.correctIndex + 1) % 4);
      const html = R.optionsHTML(q, ans, mode, ctxNew()) + R.explainHTML(q, ans, ctxNew());
      if (html.includes(NOT_FOUND) || html.includes('暫時無法載入')) bad.push(q.questionId + ' ' + mode);
      if (mode !== 'feedback') continue;
      const ds = [...html.matchAll(/<span class="d">([^<]+)/g)].map(m => m[1].trim());
      opts += q.options.length; withDetail += ds.filter(Boolean).length;
      const st = starsIn(R.optionsHTML(q, ans, mode, ctxNew()));
      stars += st.length;
      if (JSON.stringify(st) !== JSON.stringify(q.options.map(o => o.senseId))) bad.push(q.questionId + ' 星星順序');
      badges += (R.optionsHTML(q, ans, mode, ctxNew()).match(/qz-sup-badge/g) || []).length;
      supOpts += q.options.filter(o => /^SUP/.test(o.senseId)).length;
    }
  }
  const ok = !bad.length && withDetail === opts && stars === opts && badges === supOpts && opts === 160;
  return { ok, detail: `${MOCKQ.length} 題 ${opts} 個選項：有中文字義 ${withDetail}、星星 ${stars}、補充字彙標示 ${badges}／${supOpts}；出現「字庫未收錄」或「無法載入」${bad.length}${bad.length ? '：' + bad.slice(0, 3).join('、') : ''}` };
});

await check('S10', 'v8.2.3 的作答快照（選項沒有 senseId）也能顯示中文字義：依 questionId＋選項文字對照已發布題庫，不依拼字猜測', async () => {
  let opts = 0, mapped = 0;
  const bad = [];
  for (const q0 of MOCKQ) {
    const q = snap(q0);
    q.options = q.options.map(o => ({ text: o.text }));          // v8.2.3 快照：沒有選項 senseId
    q.options.forEach(o => { opts++; const sid = bank.optionSenseOf(q, o); if (sid && sid === q0.options.find(x => x.text === o.text).senseId) mapped++; });
    const html = R.optionsHTML(q, { value: 0, checked: true, result: { correct: q.correctIndex === 0, outcome: 'wrong' } }, 'review', ctxNew());
    if (html.includes(NOT_FOUND) || (html.match(/<span class="d">/g) || []).length !== 4) bad.push(q.questionId);
  }
  // 不猜測：文字不同（例如大小寫、多一個空白）或不是學測模擬題就沒有字義
  const q = { ...snap(MOCKQ[0]) };
  const noGuess = bank.optionSenseOf(q, { text: q.options[0].text.toUpperCase() }) === null
    && bank.optionSenseOf({ ...q, questionId: 'MOCK-999' }, { text: q.options[0].text }) === null
    && bank.optionSenseOf({ ...q, type: 'gsat-mock', source: 'teacher-import', questionId: 'T-1' }, { text: q.options[0].text }) === null;
  return { ok: !bad.length && mapped === opts && noGuess, detail: `${opts} 個選項依題庫對照到字義 ${mapped}；畫面缺字義 ${bad.length}；文字不符／其他題目不猜測 ${noGuess}` };
});

await check('S11', '詞形變化的選項顯示原形；補充字彙在「妳選的選項」中有中文字義與標示', async () => {
  const find = t => MOCKQ.find(q => q.options.some(o => o.text === t));
  const show = t => { const q = find(t); const o = q.options.find(x => x.text === t); return QV.optionDetail(data, { ...q, type: 'gsat-mock' }, o, o.senseId); };
  const praised = show('praised'), concealed = show('concealed');
  const q = snap(find('negligible'));
  const i = q.options.findIndex(o => o.text === 'negligible');
  const ex = R.explainHTML(q, ansPick(q, i), ctxNew());
  const ok = /原形 praise/.test(praised) && /原形 conceal/.test(concealed) && /妳選的選項/.test(ex) && /negligible/.test(ex) && /qz-sup-badge/.test(ex) && /微不足道|可忽略/.test(ex);
  return { ok, detail: `praised → ${praised}；concealed → ${concealed}；選 negligible 的說明含字義與「補充字彙」${ok}` };
});

await check('S12', '紀錄相容：測驗結果接受補充字彙 chosenSenseId；備份匯入接受 SUP 字義 ID（備份 v6、IndexedDB v1 不變）', async () => {
  const base = { resultId: 'QR1', senseId: 'R111-0028-O', attemptId: 'QA1', at: Date.now(), outcome: 'wrong' };
  const a = qstore.cleanResult({ ...base, chosenSenseId: 'SUP0053-1' });
  const b = qstore.cleanResult({ ...base, chosenSenseId: 'R111-0001-O' });
  const c = qstore.cleanResult({ ...base, chosenSenseId: 'SUPX' });
  const d = qstore.cleanResult({ ...base, senseId: 'SUP0053-1' });            // 題目字義仍必須是學測字庫字義
  const imp = store.parseImport({ format: 'gsat-vocabulary-lab/progress', formatVersion: 6, entries: [], senses: [{ id: 'SUP0053-1', entryId: 'SUP0053', level: 0, fav: true, favAt: 1 }, { id: 'R111-0028-O', entryId: 'E00001', level: 2 }, { id: 'SUP53', fav: true }] });
  const fmtOk = imp.ok || /format/.test(imp.error || '');
  let imp2 = imp;
  if (!imp.ok) { const fmt = (readFileSync(resolve(lab, 'js/store.js'), 'utf8').match(/EXPORT_FORMAT = '([^']+)'/) || [])[1]; imp2 = store.parseImport({ format: fmt, formatVersion: 6, entries: [], senses: [{ id: 'SUP0053-1', entryId: 'SUP0053', level: 0, fav: true, favAt: 1 }, { id: 'R111-0028-O', entryId: 'E00001', level: 2 }, { id: 'SUP53', fav: true }] }); }
  const ok = a && a.chosenSenseId === 'SUP0053-1' && b.chosenSenseId === 'R111-0001-O' && c.chosenSenseId === null && d === null && fmtOk
    && imp2.ok && imp2.senses.length === 2 && imp2.invalid === 1 && imp2.senses[0].id === 'SUP0053-1' && imp2.senses[0].fav
    && store.EXPORT_FORMAT_VERSION === 6 && store.DB_VERSION === 1;
  return { ok, detail: `chosenSenseId SUP ${a && a.chosenSenseId}／錯誤格式 ${c && c.chosenSenseId}／題目字義 SUP 被拒 ${d === null}；匯入 ${imp2.ok ? imp2.senses.map(s => s.id).join('、') : imp2.error}（無效 ${imp2.invalid}）；備份 v${store.EXPORT_FORMAT_VERSION}、IndexedDB v${store.DB_VERSION}` };
});

await check('S13', '教師匯入：CSV optionASenseId～optionDSenseId 與 JSON options[].senseId 會保留；缺少字義時檢查列出提醒', async () => {
  const q = MOCKQ.find(x => x.questionId === 'MOCK-029');
  const head = 'questionId,questionType,senseId,entryId,questionText,optionA,optionB,optionC,optionD,optionASenseId,optionBSenseId,optionCSenseId,optionDSenseId,correctAnswer,explanation';
  const cell = s => `"${String(s).replace(/"/g, '""')}"`;
  const row = ['T-001', 'gsat-mock', q.senseId, q.entryId, q.questionText, ...q.options.map(o => o.text), ...q.options.map(o => o.senseId), q.correctAnswer, q.explanation].map(cell).join(',');
  const csv = TE.csvToQuestions(head + '\n' + row);
  const cq = csv.questions[0];
  const keep = cq.options.every((o, i) => o.senseId === q.options[i].senseId);
  const js = TE.jsonToQuestions({ questions: [{ ...clone(q), questionId: 'T-002' }, { ...clone(q), questionId: 'T-003', options: q.options.map(o => o.text) }] });
  const keepJ = js.questions[0].options.every((o, i) => o.senseId === q.options[i].senseId);
  const chk = [TE.checkImport([js.questions[0]], data, lookups, [])[0], TE.checkImport([js.questions[1]], data, lookups, [])[0]];   // 分開檢查（兩題內容相同會被判為重複）
  const warnFull = chk[0].v.warnings.filter(w => /選項/.test(w) && /字義/.test(w)).length;
  const warnNone = chk[1].v.warnings.filter(w => /選項/.test(w) && /字義/.test(w)).length;
  const doc = TE.FIELD_DOCS.some(r => r[0] === 'options[].senseId');
  const ok = !csv.error && keep && keepJ && warnFull === 0 && warnNone === 4 && chk[1].v.status !== 'failed' && doc;
  return { ok, detail: `CSV 保留 senseId ${keep}；JSON 保留 ${keepJ}；有字義的題目提醒 ${warnFull}、沒有字義的題目提醒 ${warnNone}（只提醒、不拒絕：${chk[1].v.status}${chk[1].v.errors.length ? '，' + chk[1].v.errors.join('｜') : ''}）；欄位說明 ${doc}` };
});

await check('S14', '建置關卡：build_quiz_bank --check 通過、manifest 記錄覆蓋率 100% 與補充字彙；稽核工具 --strict 通過', async () => {
  const b = spawnSync(process.execPath, [resolve(lab, 'tools/build_quiz_bank.mjs'), '--check'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const m = readJSON('data/quiz/manifest.json');
  const out = mkdtempSync(join(tmpdir(), 'v824-audit-'));
  const a = spawnSync(process.execPath, [resolve(lab, 'tools/audit_option_senses.mjs'), '--out', out, '--name', 'unit', '--strict'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const rep = existsSync(join(out, 'unit.json')) ? JSON.parse(readFileSync(join(out, 'unit.json'), 'utf8')) : null;
  rmSync(out, { recursive: true, force: true });
  const os = m.optionSenses || {};
  const ok = b.status === 0 && a.status === 0 && os.coverage === 100 && os.lexical === os.mapped && m.supplement && m.supplement.isGsatSource === false
    && m.supplement.senses === SUP.counts.senses && m.lexicon.entries === 868 && m.lexicon.senses === 2616;
  return { ok, detail: `--check ${b.status === 0 ? '通過' : '失敗：' + (b.stdout + b.stderr).trim().slice(-160)}；manifest 字彙選項 ${os.lexical}、已對應 ${os.mapped}（${os.coverage}%）、補充字彙 ${m.supplement && m.supplement.senses} 字義；稽核 --strict ${a.status === 0 ? '通過' : '失敗'}${rep && rep.summary ? '（' + JSON.stringify(rep.summary).slice(0, 120) + '）' : ''}` };
});

await check('S15', '學習分析與學習計畫只統計學測字庫字義；單字卡交接可以帶入補充字彙，智慧複習略過', async () => {
  const src = p => readFileSync(resolve(lab, p), 'utf8');
  const an = src('js/analytics/engine.js'), pl = src('js/planner/engine.js'), rv = src('js/views/review.js');
  const lexOnly = /senseRecs: lexSenseRecs\(\)/.test(an) && /senseRecs: lexSenseRecs\(\)/.test(pl) && !/senseRecs: store\.allSenseRecs\(\)/.test(an + pl);
  const re = D.LEX_SENSE_RE;
  const filt = ['R111-0028-O', 'SUP0053-1', 'R112-0001-X2'].filter(id => re.test(id));
  // 交接：sessionStorage 替身
  const mem = new Map();
  globalThis.sessionStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  H.put('flashcards', { ids: ['SUP0053-1', 'R111-0028-O', 'bad-id'], label: 't' });
  const got = H.take('flashcards');
  const reviewSkips = /h\.ids\.filter\(sid => data\.senseById\.has\(sid\)\)/.test(rv);
  // 單字卡卡面：補充字彙可以建立卡片
  const FR = await mod('js/flashcards/render.js');
  const model = FR.cardModel({ k: 'SUP0053-1', u: 's', e: 'SUP0053', s: ['SUP0053-1'], m: 'en-zh' }, data);
  const ok = lexOnly && filt.join() === 'R111-0028-O,R112-0001-X2' && got && got.ids.join() === 'SUP0053-1,R111-0028-O' && reviewSkips
    && model && model.e.headword === 'negligible' && FR.srcText(model.senses[0]).includes('非歷屆學測');
  return { ok, detail: `分析／計畫只用學測字義 ${lexOnly}；交接 ${got && got.ids.join('、')}；智慧複習略過補充字彙 ${reviewSkips}；單字卡 ${model && model.e.headword}（${model && FR.srcText(model.senses[0])}）` };
});

await check('S16', '版本與離線清單：site.js 8.2.4 以上、changelog 一致、sw.js 含補充字彙檔、build_offline --check 與介面用字檢查通過', async () => {
  const site = readFileSync(resolve(lab, 'js/site.js'), 'utf8');
  const ver = (site.match(/version:\s*'([^']+)'/) || [])[1];
  const phase = (site.match(/phase:\s*'([^']+)'/) || [])[1];
  const cl = readJSON('data/changelog.json').versions[0];
  const sw = readFileSync(resolve(lab, 'sw.js'), 'utf8');
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const ui = spawnSync(process.execPath, [resolve(lab, 'tests/check-ui-text.mjs')], { cwd: repo, encoding: 'utf8' });
  const noName = !/Howard|張/.test(JSON.stringify(cl));
  /* v8.3.0：之後的版本只要求版本號 ≥ 8.2.4 且 SITE.phase 為「Phase <版本>」短格式 */
  const geq = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; };
  const ok = geq(ver, '8.2.4') && phase === `Phase ${ver}` && cl.version === ver && /"data\/supplement\/mock-vocab\.json"/.test(sw) && !/id-registry/.test(sw) && chk.status === 0 && ui.status === 0 && noName;
  return { ok, detail: `site ${ver}（${phase}）、changelog ${cl.version}（不含開發者姓名 ${noName}）；sw 含補充字彙 ${/mock-vocab/.test(sw)}、不含 registry ${!/id-registry/.test(sw)}；build_offline --check ${chk.status === 0 ? '通過' : '失敗'}；介面用字 ${ui.status === 0 ? '通過' : '失敗：' + ui.stdout.slice(-200)}` };
});

if (oldDir) rmSync(oldDir, { recursive: true, force: true });
const fail = results.filter(r => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} 通過`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
process.exit(fail.length ? 1 : 0);
