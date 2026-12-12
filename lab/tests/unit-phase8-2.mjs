/* ==========================================================================
   Phase 8.2 單元測試：正式發布前的題目品質修正（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase8-2.mjs [lab/data/lexicon.json]
   範圍：品質修正確實套用且 ID 不變、停用題目不再出題、填空提示、同題幹不重複、選項重新排列與判分、
         拼字同義字、共用電腦提醒文字、字庫與原始 HTML 未修改。
   需要 git（K01、K10 比對 origin/main）；沒有 git 時該項標示失敗並說明原因。
   ========================================================================== */
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};

const T = await mod('js/quiz/types.js');
const B = await mod('js/quiz/builder.js');
const S = await mod('js/quiz/scoring.js');
const A = await mod('js/quiz/answer.js');
const QV = await mod('js/quiz/qview.js');
const L = await mod('js/quiz/lang.js');
const bank = await mod('js/quiz/bank.js');
const qstore = await mod('js/quiz/qstore.js');
const { buildData } = await mod('js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
await bank.loadBase();
await bank.loadTypes(T.AUTO_TYPES);

const results = [];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;   // 例：ONLY=K07,K09 只跑指定項目
async function check(id, name, fn) {
  if (ONLY && !ONLY.has(id)) return;
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}
const autoBank = t => readJSON(`data/quiz/auto/${t}.json`).questions;
const FIX = readJSON('data/quiz/quality-fixes.json');
const PUB = readJSON('data/quiz/review-overrides.json').decisions;
const byId = new Map(T.AUTO_TYPES.flatMap(t => autoBank(t)).map(q => [q.questionId, q]));
const senseWord = sid => { const s = data.senseById.get(sid); const e = s && data.entries.find(x => x.entryId === data.senseToEntry.get(sid)); return s ? (s.form || (e && e.headword) || '') : ''; };
const fullScope = () => B.scopeSenses(data, B.sanitizeConfig({ mode: 'mixed' }), { level: () => 0, senseFav: () => false, entryFav: () => false });

/* ---------------------------------------------------------------- K01 */
await check('K01', '題目 ID 不變：12 種自動題型的 questionId／entryId／senseId 與 origin/main 完全相同（不新增、不刪除）', () => {
  let same = 0, diff = 0, n = 0;
  for (const t of T.AUTO_TYPES) {
    const old = JSON.parse(git('show', `origin/main:lab/data/quiz/auto/${t}.json`)).questions.map(q => `${q.questionId}|${q.entryId}|${q.senseId}`);
    const cur = autoBank(t).map(q => `${q.questionId}|${q.entryId}|${q.senseId}`);
    n += cur.length;
    if (JSON.stringify(old) === JSON.stringify(cur)) same++; else diff++;
  }
  return { ok: !diff && n === 16023, detail: `${same}/${T.AUTO_TYPES.length} 種題型 ID 清單相同，共 ${n} 題` };
});

/* ---------------------------------------------------------------- K02 */
await check('K02', '更換誘答：quality-fixes.json 列出的每一題，選項都不再含被排除的字（比對選項文字與選項所屬字義的原形）', () => {
  let n = 0, bad = 0, missing = 0;
  const ex = [];
  for (const [id, f] of Object.entries(FIX.excludeDistractors)) {
    const q = byId.get(id);
    if (!q) { missing++; continue; }
    n++;
    const ban = new Set(f.words.map(L.normEn));
    const hit = q.options.slice(1).filter(o => ban.has(L.normEn(o.text)) || (o.senseId && ban.has(L.normEn(senseWord(o.senseId)))));
    if (hit.length || q.options.length !== 4 || q.options[0].text !== q.correctAnswer) { bad++; if (ex.length < 3) ex.push(id); }
  }
  const howard = ['cloze-choice:R111-0135-X2', 'cloze-choice:R113-0144-X2'].map(id => `${id}：${byId.get(id).options.map(o => o.text).join(' / ')}`);
  return { ok: !bad && !missing && n >= 90, detail: `${n} 題、仍含排除字 ${bad}、找不到 ${missing} ${ex.join(',')}；${howard.join('；')}` };
});

/* ---------------------------------------------------------------- K03 */
await check('K03', '停用不自然例句與「字義」只是文法說明的題目：current、sling、redistributed 等 33 題標記為不通過，不再出題；同一字義其他題型照常可用', () => {
  const rejected = Object.entries(PUB).filter(([, d]) => d.reviewStatus === 'rejected').map(([id]) => id);
  const stillUsable = rejected.filter(id => { const [t, sid] = id.split(':'); return bank.hasAuto(sid, t); });
  const others = ['word-choice:R113-0157-O', 'spelling:R113-0157-O', 'listening:R112-0138-O', 'matching:R112-0138-O', 'cloze-typing:R112-0070-O', 'pos-choice:R112-0071-O', 'preposition:R113-0047-X1', 'cloze-typing:R111-0057-X1'].filter(id => { const [t, sid] = id.split(':'); return bank.hasAuto(sid, t); });
  const scope = fullScope().filter(x => ['R113-0157-O', 'R112-0138-O', 'R113-0171-O', 'R113-0053-X1', 'R115-0076-X1', 'R113-0047-X1', 'R111-0057-X1', 'R112-0070-O', 'R112-0071-O'].includes(x.s.senseId));
  const avail = B.availability(scope, { speech: true });
  let leaked = 0;
  for (let k = 0; k < 30; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 20 }), scope, avail, seed: 'rej' + k });
    leaked += questions.filter(q => rejected.includes(q.questionId)).length;
  }
  const howard = ['meaning-choice', 'cloze-choice', 'cloze-typing', 'pos-choice'].every(t => rejected.includes(`${t}:R113-0157-O`))
    && ['meaning-choice', 'cloze-choice', 'cloze-typing', 'pos-choice', 'polysemy'].every(t => rejected.includes(`${t}:R112-0138-O`))
    && ['meaning-choice', 'word-choice', 'listening', 'matching', 'spelling'].every(t => rejected.includes(`${t}:R112-0070-O`));
  // Phase 8.2 的 33 題（Phase 8.2.1 起另有新增的停用決定，個別在 unit-phase8-2-1 檢查）
  const r82 = rejected.filter(id => /^Phase 8\.2[ （]/.test(PUB[id].note || '')).length;
  return { ok: r82 === 33 && !stillUsable.length && others.length === 8 && !leaked && howard, detail: `Phase 8.2 不通過 ${r82} 題（全部不通過 ${rejected.length}）、仍可出題 ${stillUsable.length}、同字義其他題型可用 ${others.length}/8、30 份測驗出現停用題 ${leaked}` };
});

/* ---------------------------------------------------------------- K04 */
await check('K04', 'opt for 例句：題庫題目使用修正後的 reflects／is，字庫原文保留不改', () => {
  const ct = byId.get('cloze-typing:R111-0138-O'), pr = byId.get('preposition:R111-0138-O');
  const orig = data.senseById.get('R111-0138-O').example.en;
  const ok = /cloth that reflects their personal style and is suitable/.test(ct.questionText) && /cloth that reflects their personal style and is suitable/.test(pr.questionText)
    && /cloth that reflect their personal style and are suitable/.test(orig);
  return { ok, detail: `題目：${ct.questionText.slice(0, 90)}…；字庫：${orig.slice(0, 60)}…` };
});

/* ---------------------------------------------------------------- K05 */
await check('K05', '填空題提示：2,445 題都沒有「null」；多字答案顯示每個字的首字母與字母數；介系詞＋關係代名詞另有說明', () => {
  const qs = autoBank('cloze-typing');
  let nul = 0, multi = 0, wrongCount = 0, rel = 0;
  const strip = h => h.replace(/<[^>]+>/g, '');
  for (const q of qs) {
    const h = strip(QV.hintHTML({ ...q, type: 'cloze-typing' }));
    if (/null|undefined|NaN/.test(h)) nul++;
    const words = q.correctAnswer.split(/\s+/);
    if (words.length > 1) {
      multi++;
      const want = `共 ${words.length} 個字，每個字的第一個字母依序是 ${words.map(w => w[0]).join('、')}（${words.map(w => w.length).join('＋')} 個字母`;
      if (!h.includes(want)) wrongCount++;
      if (h.includes('介系詞＋關係代名詞')) rel++;
    } else if (!h.includes(`第一個字母是 ${q.hint.first}（${q.correctAnswer.length} 個字母）`)) wrongCount++;
  }
  const forWhich = strip(QV.hintHTML({ ...byId.get('cloze-typing:R113-0047-X1'), type: 'cloze-typing' }));
  const expl = byId.get('cloze-typing:R113-0047-X1').explanation;
  return { ok: !nul && multi === 290 && !wrongCount && rel === 5 && /the reason why/.test(expl), detail: `null ${nul}、多字答案 ${multi}、提示不符 ${wrongCount}、關係詞組 ${rel}；for which：${forWhich}` };
});

/* ---------------------------------------------------------------- K06 */
await check('K06', '同一次測驗不出現相同題幹：全範圍 100 題 × 60 份＋同例句字義小範圍 × 200 份，顯示例句的題目例句不重複', () => {
  const scope = fullScope();
  const avail = B.availability(scope, { speech: true });
  let dup = 0, total = 0;
  const stems = qs => qs.map(q => B.stemKey(q, data)).filter(Boolean);
  for (let k = 0; k < 60; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 100 }), scope, avail, seed: 'stem' + k });
    const s = stems(questions); total += questions.length; dup += s.length - new Set(s).size;
  }
  // 共用例句的 3 組字義（retain 三個年度、call for／calls for 等），只在這幾個字義內出題，最容易重複
  const groups = new Map();
  scope.forEach(x => { const en = x.s.example && x.s.example.en; if (en) { const k = en.toLowerCase(); groups.set(k, (groups.get(k) || []).concat(x)); } });
  const shared = [...groups.values()].filter(g => g.length > 1);
  const small = shared.flat();
  const avS = B.availability(small, { speech: true });
  let dupS = 0, totS = 0;
  for (let k = 0; k < 200; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 30 }), scope: small, avail: avS, seed: 'sh' + k });
    const s = stems(questions); totS += questions.length; dupS += s.length - new Set(s).size;
  }
  return { ok: !dup && !dupS && shared.length >= 60, detail: `全範圍 ${total} 題重複 ${dup}；共用例句 ${shared.length} 組（${small.length} 個字義）出題 ${totS} 題重複 ${dupS}` };
});

/* ---------------------------------------------------------------- K07 */
await check('K07', '熟字僻義審查通過後組卷：同題幹、同字義（Phase 8.2.1 dedupeGroup）不重複；已發布為不通過（改列多義字）的題目不會因本機核准而出題；測試後撤回，回到已發布的審查狀態', async () => {
  const all = autoBank('rare-sense');
  const ixq = JSON.parse(readFileSync(resolve(lab, 'data/quiz/index.json'), 'utf8'));
  const bit = 1 << ixq.types.indexOf('rare-sense');
  const pend = new Set(ixq.pending['rare-sense'] || []);
  // 可以出題的熟字僻義：已發布核准（索引位元）或仍待審（本機審查可開放）；已發布不通過的 63 題不算
  const rare = all.filter(q => ((ixq.senses[q.senseId] || 0) & bit) || pend.has(q.senseId));
  const pubApproved = new Set(all.filter(q => (ixq.senses[q.senseId] || 0) & bit).map(q => q.senseId));
  // 去重單位：共用任何比對鍵（字庫例句、修訂題幹、dedupeGroup）的題目算同一組，同一次測驗最多一題
  const keysOf = q => B.stemKeys({ ...q, type: 'rare-sense' }, data);
  const parent = rare.map((_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const firstOf = new Map();
  rare.forEach((q, i) => keysOf(q).forEach(k => { if (firstOf.has(k)) parent[find(i)] = find(firstOf.get(k)); else firstOf.set(k, i); }));
  const units = new Set(rare.map((_, i) => find(i))).size;
  for (const q of all) await qstore.setReview(q.questionId, { reviewStatus: 'approved', note: 'unit test' });
  const sids = new Set(all.map(q => q.senseId));
  const scope = fullScope().filter(x => sids.has(x.s.senseId));
  const cfg = B.sanitizeConfig({ mode: 'custom', types: ['rare-sense'], size: 'custom', customSize: Math.min(B.CUSTOM_SIZE_MAX || 100, 140) });
  const avail = B.availability(scope, { speech: true });
  let dup = 0, maxN = 0, other = 0;
  for (let k = 0; k < 20; k++) {
    const { questions } = B.buildQuiz({ data, cfg, scope, avail, seed: 'rare' + k });
    const s = questions.flatMap(q => keysOf(bank.autoQuestion('rare-sense', q.senseId) || q));
    dup += s.length - new Set(s).size; maxN = Math.max(maxN, questions.length);
    other += questions.filter(q => q.type !== 'rare-sense').length;
  }
  const servedIds = new Set();
  for (let k = 0; k < 5; k++) B.buildQuiz({ data, cfg, scope, avail, seed: 'rare-ids' + k }).questions.forEach(q => servedIds.add(q.senseId));
  const leaked = [...servedIds].filter(sid => !rare.some(q => q.senseId === sid)).length;
  for (const q of all) await qstore.setReview(q.questionId, null);
  const back = all.every(q => bank.hasAuto(q.senseId, 'rare-sense') === pubApproved.has(q.senseId));
  return { ok: !dup && !other && !leaked && maxN <= units && maxN >= Math.min(cfg.customSize, units) - 2 && back, detail: `可出題 ${rare.length}／140（已發布核准 ${pubApproved.size}、待審 ${pend.size}）、去重單位 ${units}、設定 ${cfg.customSize} 題時一次最多出 ${maxN} 題、重複 ${dup}、非熟字僻義題 ${other}、已發布不通過卻出題 ${leaked}、撤回後回到已發布狀態 ${back}` };
});

/* ---------------------------------------------------------------- K08 */
await check('K08', '選項重新排列：題庫內部正解在第一個（A），出題時打散；正解與選項同步、判分正確、重做沿用順序、立即重練重新排列', () => {
  const scope = fullScope();
  const avail = B.availability(scope, { speech: true });
  const pos = [0, 0, 0, 0];
  let n = 0, mismatch = 0, gradeBad = 0, setBad = 0, sameAsBank = 0, cloneBad = 0, reshBad = 0, reshMoved = 0, reshN = 0;
  for (let k = 0; k < 40; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig({ mode: 'mixed', size: 50 }), scope, avail, seed: 'shuf' + k });
    const choice = questions.filter(q => (T.TYPE_BY_KEY[q.type] || {}).input === 'choice' && q.options && q.options.length === 4);
    for (const q of choice) {
      n++; pos[q.correctIndex]++;
      if (q.options[q.correctIndex].text !== q.correctAnswer) mismatch++;
      const src = bank.autoQuestion(q.type, q.senseId) || {};
      const a = (src.options || []).map(o => o.text).sort().join('|'), b = q.options.map(o => o.text).sort().join('|');
      if (src.options && a !== b) setBad++;
      if (src.options && src.options.map(o => o.text).join('|') === q.options.map(o => o.text).join('|')) sameAsBank++;
      for (let i = 0; i < 4; i++) { const g = S.grade(q, { value: i }); if (g.correct !== (i === q.correctIndex)) gradeBad++; }
    }
    const clone = B.cloneQuestions(questions);
    clone.forEach((c, i) => { if (JSON.stringify(c.options) !== JSON.stringify(questions[i].options) || c.correctIndex !== questions[i].correctIndex) cloneBad++; });
    const re = B.reshuffle(questions, 'r' + k);
    re.filter(q => (T.TYPE_BY_KEY[q.type] || {}).input === 'choice' && q.options && q.options.length === 4).forEach(q => {
      reshN++;
      if (q.options[q.correctIndex].text !== q.correctAnswer) reshBad++;
      const orig = questions.find(x => x.questionId === q.questionId);
      if (orig && orig.options.map(o => o.text).join('|') !== q.options.map(o => o.text).join('|')) reshMoved++;
    });
  }
  const spread = Math.max(...pos) - Math.min(...pos);
  const bankA = T.AUTO_TYPES.filter(t => (T.TYPE_BY_KEY[t] || {}).input === 'choice').every(t => autoBank(t).every(q => !q.options.length || q.options[0].text === q.correctAnswer));
  return {
    ok: !mismatch && !gradeBad && !setBad && !cloneBad && !reshBad && spread <= Math.ceil(n * 0.02) && sameAsBank < n * 0.4 && reshMoved > reshN * 0.6 && bankA,
    detail: `題庫內部正解皆在第一個 ${bankA}；出題 ${n} 題 A～D：${pos.join('/')}；正解文字不符 ${mismatch}、選項組合改變 ${setBad}、判分錯誤 ${gradeBad}；與題庫順序完全相同 ${sameAsBank}（${(sameAsBank / n * 100).toFixed(1)}%，理論 1/24≈4.2%）；重做順序不同 ${cloneBad}；立即重練 ${reshN} 題中順序改變 ${reshMoved}、正解不符 ${reshBad}`,
  };
});

/* ---------------------------------------------------------------- K09 */
await check('K09', '拼字題同義字：deceased、hamper、steamy／sultry、overrule／override、bond（Phase 8.2.1 加聽音拼字英式拼法 draught、enquiry）判為正確；原本答案仍正確', () => {
  const cases = Object.entries(FIX.acceptAnswers).flatMap(([id, f]) => f.answers.map(w => [id, w]));
  const bad = cases.filter(([id, w]) => !A.checkTyped(w, byId.get(id).acceptedAnswers).correct);
  const orig = Object.keys(FIX.acceptAnswers).filter(id => !A.checkTyped(byId.get(id).correctAnswer, byId.get(id).acceptedAnswers).correct);
  const stillWrong = !A.checkTyped('why', byId.get('cloze-typing:R113-0047-X1').acceptedAnswers).correct;
  return { ok: !bad.length && !orig.length && cases.length === 9 && stillWrong, detail: `${cases.length} 個同義字、判錯 ${bad.length}、原答案判錯 ${orig.length}；for which 題填 why 仍判錯 ${stillWrong}` };
});

/* ---------------------------------------------------------------- K10 */
await check('K10', '字庫、原始 111～115 HTML 與 lexicon 數量未變（868 詞條、2,616 字義）', () => {
  const files = ['lab/data/lexicon.json', '111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html'];
  const same = files.filter(f => git('diff', '--quiet', 'origin/main', '--', f) === '').length;
  return { ok: same === files.length && data.counts.entries === 868 && data.counts.senses === 2616, detail: `與 origin/main 相同 ${same}/${files.length}；${data.counts.entries} 詞條、${data.counts.senses} 字義` };
});

/* ---------------------------------------------------------------- K11 */
await check('K11', '共用電腦提醒：設定頁隱私說明、學生指南與 LINE 版使用 Howard 指定文字，不再建議清除共用電腦上的紀錄', () => {
  const want = '建議使用自己的手機、平板或個人電腦累積學習紀錄。學校共用電腦上的同一個瀏覽器設定檔可能會共用學習紀錄，因此建議只用來臨時查詢單字。';
  const settings = readFileSync(resolve(lab, 'js/views/settings.js'), 'utf8');
  const guide = readFileSync(resolve(lab, 'docs/STUDENT-GUIDE.md'), 'utf8');
  const line = readFileSync(resolve(lab, 'docs/STUDENT-GUIDE-LINE.md'), 'utf8');
  const has = [settings, guide, line].map(t => t.includes(want));
  const clearAdvice = [settings, guide, line].filter(t => /共用電腦[^\n]{0,40}清除/.test(t)).length;
  const keep = /7 天/.test(guide) && /主畫面/.test(guide) && /自動同步|跨裝置同步|不會自動/.test(guide);
  return { ok: has.every(Boolean) && !clearAdvice && keep, detail: `設定頁 ${has[0]}、學生指南 ${has[1]}、LINE 版 ${has[2]}；建議清除 ${clearAdvice}；保留 7 天備份／App 獨立／不自動同步說明 ${keep}` };
});

/* ---------------------------------------------------------------- K12 */
await check('K12', '配對題：字義相近的 35 組字詞不會出現在同一組（全部字庫 300 份配對測驗、每份 50 組）', () => {
  const pairs = FIX.matchingConflicts.map(c => c.words.map(L.normEn));
  const cfg = B.sanitizeConfig({ mode: 'custom', types: ['matching'], size: 'custom', customSize: 50 });
  const scope = fullScope();
  const avail = B.availability(scope, {});
  let sets = 0, clash = 0, both = 0; const ex = [];
  const marked = [...byId.values()].filter(q => q.questionType === 'matching' && q.avoidWith && q.avoidWith.length).length;
  for (let k = 0; k < 300; k++) {
    const { questions } = B.buildQuiz({ data, cfg, scope, avail, seed: 'k12-' + k });
    for (const q of questions) {
      sets++;
      const words = new Set(q.pairs.map(p => L.normEn(p.word)));
      for (const [a, b] of pairs) if (words.has(a) && words.has(b)) { clash++; if (ex.length < 3) ex.push(`${a}/${b}`); }
      // 至少要真的抽到「相近字其中一個」的組，否則測驗沒有意義
      if (pairs.some(([a, b]) => words.has(a) || words.has(b))) both++;
    }
  }
  return { ok: pairs.length === 35 && sets >= 10000 && !clash && both > 100 && marked > 0, detail: `${pairs.length} 組相近字、標記 avoidWith 的配對題 ${marked} 題；${sets} 組配對，含相近字其中一個 ${both} 組，同組出現 ${clash} ${ex.join(',')}` };
});

/* ------------------------------------------------------------------- */
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
