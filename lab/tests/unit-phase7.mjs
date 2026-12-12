/* ==========================================================================
   Phase 7 單元測試：學習分析（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase7.mjs [lab/data/lexicon.json] [比對的 git 版本，預設 origin/main]
   範圍：統計公式及分母、詞條與字義去重、各年度及大題、熟悉度分布、日期範圍及交叉篩選、測驗正確率及錯題改善率、
         智慧複習統計、熱力圖、跨日及時區、有效學習時間去重、弱點診斷規則、計畫範圍、建議規則、報告與匯出、
         無資料、舊版紀錄、每日熟悉度快照與備份解析、圖表輸出、趨勢、效能、待審題庫、備份格式、人稱用字、
         不新增追蹤工具、字庫與原始 HTML 未修改。
   預期值盡量由 lexicon.json 原始欄位或手動建立的紀錄獨立計算，不重用被測函式。
   ========================================================================== */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const BASE_REF = process.argv[3] || 'origin/main';
const mod = p => import(pathToFileURL(resolve(lab, p)).href);

const R = await mod('js/analytics/range.js');
const FX = await mod('js/analytics/facts.js');
const M = await mod('js/analytics/metrics.js');
const D = await mod('js/analytics/diagnose.js');
const ADV = await mod('js/analytics/advice.js');
const REP = await mod('js/analytics/report.js');
const C = await mod('js/analytics/charts.js');
const AS = await mod('js/analytics/astore.js');
const T = await mod('js/srs/time.js');
const SM = await mod('js/srs/model.js');
const store = await mod('js/store.js');
const { buildData } = await mod('js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
const dims = FX.buildDims(data);
const DAY = 86400000, MIN = 60000;
/* 固定的「現在」：2026-12-14（星期一）09:00 臺灣時間 */
const NOW = Date.UTC(2026, 11, 14, 1, 0);
const TODAY = T.dayIndex(NOW);
const ALL = FX.scopeOf(dims, {});
const tw = (y, m, d, hh = 0, mm = 0) => Date.UTC(y, m - 1, d, hh - 8, mm); // 臺灣時間 → UTC 毫秒

const results = [];
async function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}

/* ------------------------------ 測試資料 ------------------------------ */
let seq = 0;
const fcLog = (sid, at, o = {}) => ({ logId: o.id || `UFC-${++seq}`, senseId: sid, entryId: '', at, source: 'flashcards', rating: o.rating || 'good', flipped: true, mode: 'sense', elapsedMs: o.ms ?? 10000, levelBefore: o.lb ?? 0, levelAfter: o.la ?? 3 });
const srsLog = (sid, at, o = {}) => ({ logId: o.id || `USR-${++seq}`, senseId: sid, entryId: '', at, source: 'srs', rating: o.rating || 'good', practice: !!o.practice, queue: o.queue || 'review', s: o.s ?? null, elapsedMs: o.ms ?? 8000, levelBefore: o.lb ?? 2, levelAfter: o.la ?? 3 });
const qRes = (sid, at, o = {}) => ({ resultId: o.id || `UQ-${++seq}`, attemptId: o.att || 'UA1', qIndex: o.q ?? 0, pair: o.pair ?? null, senseId: sid, entryId: '', at, outcome: o.outcome || 'correct', type: o.type || 'meaning-choice', elapsedMs: o.ms ?? 6000, quizMode: o.mode || 'custom', autoReason: o.reason || null });
const levelOf = map => sid => map.get(sid) || 0;

/* 由原始字庫獨立建立的索引 */
const rawSenses = [];
lex.entries.forEach(e => {
  const recPart = new Map((e.sources || []).map(s => [s.recordId, s.part ? s.part.code : null]));
  const recYear = new Map((e.sources || []).map(s => [s.recordId, s.year]));
  (e.senses || []).forEach(s => rawSenses.push({ sid: s.senseId, eid: e.entryId, year: s.year != null ? s.year : recYear.get(s.recordId), part: recPart.get(s.recordId) || null, kind: s.kind, nSenses: e.senses.length, years: new Set((e.sources || []).map(x => x.year)).size, pos: s.pos || [], type: e.type }));
});
const rawById = new Map(rawSenses.map(s => [s.sid, s]));
const multiEntry = lex.entries.find(e => e.senses.length >= 4 && e.senses.some(s => s.kind === 'original') && new Set(e.sources.map(x => x.year)).size >= 2);
const hfEntries = lex.entries.filter(e => new Set(e.sources.map(x => x.year)).size >= 2);

/* ================================================================ U01 */
await check('U01', '統計公式及分母：已學習／已熟練字義與詞條、掌握率＝已熟練 ÷ 範圍內字義', () => {
  const lv = new Map();
  rawSenses.slice(0, 120).forEach((s, k) => lv.set(s.sid, 1 + (k % 4)));
  // 讓前 5 個詞條的所有字義都已熟練
  lex.entries.slice(0, 5).forEach(e => e.senses.forEach(s => lv.set(s.senseId, 4)));
  const S = M.stateSummary(dims, levelOf(lv), ALL);
  const learned = [...lv.values()].filter(v => v > 0).length, mastered = [...lv.values()].filter(v => v === 4).length;
  const eLearned = lex.entries.filter(e => e.senses.some(s => (lv.get(s.senseId) || 0) > 0)).length;
  const eMastered = lex.entries.filter(e => e.senses.every(s => lv.get(s.senseId) === 4)).length;
  const origN = rawSenses.filter(s => s.kind === 'original').length;
  const origM = rawSenses.filter(s => s.kind === 'original' && lv.get(s.sid) === 4).length;
  const ok = S.senses === rawSenses.length && S.entries === lex.entries.length && S.learnedSenses === learned && S.masteredSenses === mastered
    && S.learnedEntries === eLearned && S.masteredEntries === eMastered && Math.abs(S.masteryRate - mastered / rawSenses.length) < 1e-12
    && S.kind.original.n === origN && Math.abs(S.originalRate - origM / origN) < 1e-12 && S.dist.reduce((a, b) => a + b, 0) === S.senses
    && M.pct(1, 0) === null;
  return { ok, detail: `字義 ${S.senses}、詞條 ${S.entries}；已學習 ${S.learnedSenses}（預期 ${learned}）、已熟練 ${S.masteredSenses}（${mastered}）；詞條已學習 ${S.learnedEntries}（${eLearned}）、全部熟練 ${S.masteredEntries}（${eMastered}）；掌握率 ${(S.masteryRate * 100).toFixed(2)}%；原題 ${S.kind.original.n}；分母為 0 時回傳 null` };
});

/* ================================================================ U02 */
await check('U02', '詞條與字義去重：各年度詞條加總大於唯一詞條、全站只算一次；重複匯入的紀錄不重複計算', () => {
  const years = [111, 112, 113, 114, 115];
  const G = M.groupState(dims, () => 0, ALL, d => d.year, years);
  const sumE = G.reduce((a, r) => a + r.entries, 0), sumS = G.reduce((a, r) => a + r.senses, 0);
  const expE = years.reduce((a, y) => a + new Set(rawSenses.filter(s => s.year === y).map(s => s.eid)).size, 0);
  const S = M.stateSummary(dims, () => 0, ALL);
  const sids = rawSenses.slice(0, 6).map(s => s.sid);
  const logs = sids.map((sid, k) => fcLog(sid, NOW - (k + 1) * 3600000));
  const res = sids.map((sid, k) => qRes(sid, NOW - (k + 1) * 1800000, { q: k }));
  const f1 = FX.buildFacts({ logs, results: res });
  const f2 = FX.buildFacts({ logs: logs.concat(logs.map(x => ({ ...x }))), results: res.concat(res.map(x => ({ ...x }))) });
  const r = R.resolveRange({ key: '7d' }, NOW);
  const a1 = M.activitySummary(f1, r, ALL), a2 = M.activitySummary(f2, r, ALL);
  const ok = sumS === rawSenses.length && sumE === expE && sumE > lex.entries.length && S.entries === lex.entries.length
    && f2.counts.logs === 6 && f2.counts.results === 6 && a1.events === a2.events && a1.timeMs === a2.timeMs && a2.fc.events === 6 && a2.quiz.results === 6;
  return { ok, detail: `各年度詞條加總 ${sumE}（預期 ${expE}）＞ 唯一詞條 ${S.entries}；各年度字義加總 ${sumS}＝${rawSenses.length}；重複匯入後紀錄 ${f2.counts.logs}／${f2.counts.results}、事件 ${a2.events}＝${a1.events}、時間 ${a2.timeMs / 1000} 秒相同` };
});

/* ================================================================ U03 */
await check('U03', '各年度及大題：字義數、詞條數、掌握率與原始字庫欄位獨立計算的結果相同', () => {
  const lv = new Map(); rawSenses.forEach((s, k) => { if (k % 7 === 0) lv.set(s.sid, 4); else if (k % 5 === 0) lv.set(s.sid, 2); });
  const years = [111, 112, 113, 114, 115], parts = ['vocab', 'cloze', 'wordbank', 'structure', 'reading', 'mixed'];
  const GY = M.groupState(dims, levelOf(lv), ALL, d => d.year, years);
  const GP = M.groupState(dims, levelOf(lv), ALL, d => d.part, parts);
  const bad = [];
  GY.forEach(r => {
    const xs = rawSenses.filter(s => s.year === r.key);
    const m = xs.filter(s => lv.get(s.sid) === 4).length;
    if (r.senses !== xs.length || r.entries !== new Set(xs.map(s => s.eid)).size || r.mastered !== m || Math.abs(r.masteryRate - m / xs.length) > 1e-12) bad.push('年度' + r.key);
  });
  GP.forEach(r => {
    const xs = rawSenses.filter(s => s.part === r.key);
    if (r.senses !== xs.length || r.entries !== new Set(xs.map(s => s.eid)).size || r.notYet !== xs.filter(s => (lv.get(s.sid) || 0) <= 2).length) bad.push('大題' + r.key);
  });
  return { ok: !bad.length && GP.reduce((a, r) => a + r.senses, 0) === rawSenses.filter(s => parts.includes(s.part)).length,
    detail: `年度 ${GY.map(r => `${r.key}:${r.entries}詞/${r.senses}義`).join('、')}；大題 ${GP.map(r => `${r.key}:${r.senses}`).join('、')}${bad.length ? '；不符 ' + bad.join('、') : ''}` };
});

/* ================================================================ U04 */
await check('U04', '熟悉度分布：五級加總等於範圍內字義；原題／延伸各自分布；字義篩選後詞條只看符合條件的字義', () => {
  const lv = new Map(); rawSenses.forEach((s, k) => lv.set(s.sid, k % 5));
  const S = M.stateSummary(dims, levelOf(lv), ALL);
  const exp = [0, 1, 2, 3, 4].map(v => rawSenses.filter(s => lv.get(s.sid) === v).length);
  const sc = FX.scopeOf(dims, { kinds: ['original'] });
  const So = M.stateSummary(dims, levelOf(lv), sc);
  const origEnt = new Set(rawSenses.filter(s => s.kind === 'original').map(s => s.eid)).size;
  const ok = S.dist.join() === exp.join() && S.kind.original.dist.reduce((a, b) => a + b, 0) === S.kind.original.n
    && S.kind.extended.dist.reduce((a, b) => a + b, 0) === S.kind.extended.n && So.senses === S.kind.original.n && So.entries === origEnt && So.kind.extended.n === 0;
  return { ok, detail: `分布 ${S.dist.join('/')}（預期 ${exp.join('/')}）；只看原題字義：${So.senses} 個字義、${So.entries} 個詞條` };
});

/* ================================================================ U05 */
await check('U05', '日期範圍（今天／7／14／30／90 天／本週／本月／全部／自訂）與交叉篩選（各類「且」、同類「任一」）', () => {
  const r = k => R.resolveRange({ key: k }, NOW, TODAY - 100);
  const K = i => T.dayKeyOfIndex(i);
  const c1 = R.resolveRange({ key: 'custom', from: '2026-12-20', to: '2026-12-01' }, NOW);
  const c2 = R.resolveRange({ key: 'custom', from: '2026-02-30', to: 'x' }, NOW);
  const sun = R.resolveRange({ key: 'week' }, tw(2026, 12, 13, 23, 59));
  const rangeOk = r('today').days === 1 && r('7d').from === TODAY - 6 && r('14d').days === 14 && r('30d').days === 30 && r('90d').from === TODAY - 89
    && K(r('week').from) === '2026-12-14' && K(r('month').from) === '2026-12-01' && r('all').from === TODAY - 100 && R.resolveRange({ key: 'all' }, NOW, null).days === 1
    && c1.fromKey === '2026-12-01' && c1.toKey === '2026-12-14' && c2.days === 30 && K(sun.from) === '2026-12-07' && sun.toKey === '2026-12-13'
    && r('7d').startTs === T.dayStartOfIndex(TODAY - 6) && r('7d').endTs === T.dayStartOfIndex(TODAY + 1) - 1 && R.resolveRange({ key: 'zzz' }, NOW).key === R.DEFAULT_RANGE;
  const f = { years: [113, 114], parts: ['cloze'], kinds: ['original'], pos: ['n', 'v'] };
  const sc = FX.scopeOf(dims, f);
  const exp = dims.list.filter(d => [113, 114].includes(d.year) && d.part === 'cloze' && d.kind === 'original' && ['n', 'v'].includes(d.pos)).length;
  const expRaw = rawSenses.filter(s => [113, 114].includes(s.year) && s.part === 'cloze' && s.kind === 'original').length;
  const sc2 = FX.scopeOf(dims, { years: [113, 114], parts: ['cloze'], kinds: ['original'] });
  const plan = new Set(rawSenses.slice(0, 40).map(s => s.sid));
  const sc3 = FX.scopeOf(dims, { kinds: ['original'] }, plan);
  const ok = rangeOk && sc.n === exp && sc2.n === expRaw && sc.n < sc2.n && !sc.all && ALL.all && sc3.n === rawSenses.slice(0, 40).filter(s => s.kind === 'original').length && !sc3.all;
  return { ok, detail: `本週 ${K(r('week').from)} 起（星期一）、本月 ${K(r('month').from)} 起；週日 23:59 的本週 ${K(sun.from)}～${sun.toKey}；自訂（起訖顛倒、超過今天）→ ${c1.fromKey}～${c1.toKey}；無效日期 → 最近 ${c2.days} 天；交叉篩選 ${sc.n}（獨立計算 ${exp}），不含詞性 ${sc2.n}（字庫原始欄位 ${expRaw}）；計畫範圍＋原題 ${sc3.n}` };
});

/* ================================================================ U06 */
await check('U06', '測驗正確率（未作答計入分母、配對題每組一筆、題數去重）與錯題改善率（重測答對或標記已改善）', () => {
  const [s1, s2, s3, a, b, c, d] = rawSenses.slice(10, 17).map(s => s.sid);
  const t1 = NOW - 2 * DAY, t2 = NOW - DAY;
  const res = [
    qRes(s1, t1, { q: 0 }), qRes(s2, t1, { q: 1, outcome: 'wrong' }), qRes(s3, t1, { q: 2, outcome: 'unanswered' }),
    qRes(a, t1, { q: 3, pair: 0, type: 'matching' }), qRes(b, t1, { q: 3, pair: 1, type: 'matching' }), qRes(c, t1, { q: 3, pair: 2, type: 'matching' }), qRes(d, t1, { q: 3, pair: 3, type: 'matching', outcome: 'wrong' }),
    qRes(s2, t2, { att: 'UA2', q: 0, mode: 'retest' }), qRes(s3, t2, { att: 'UA2', q: 1, mode: 'retest', outcome: 'wrong' }),
  ];
  const f = FX.buildFacts({ results: res, attempts: [{ attemptId: 'UA1', submittedAt: t1 }, { attemptId: 'UA2', submittedAt: t2 }] });
  const r1 = R.resolveRange({ key: 'custom', from: T.dayKey(t1), to: T.dayKey(t1) }, NOW);
  const q1 = M.quizAnalysis(f, dims, r1, ALL, {});
  const notes = { [d]: { improvedAt: t2 } };
  const all = M.quizAnalysis(f, dims, R.resolveRange({ key: '7d' }, NOW), ALL, { notes });
  const imp = all.retest;
  const ok = q1.all.n === 7 && q1.all.correct === 4 && q1.all.unanswered === 1 && q1.all.wrong === 2 && Math.abs(q1.all.accuracy - 4 / 7) < 1e-12 && q1.questions === 4
    && Math.abs(q1.unansweredRate - 1 / 7) < 1e-12 && q1.by.type.get('matching').n === 4 && !q1.all.enough
    && imp.total === 3 && imp.retested === 1 && imp.improved === 1 && imp.active === 1 && Math.abs(imp.rate - 2 / 3) < 1e-12
    && all.retestInRange.n === 2 && all.retestInRange.correct === 1 && all.topWrong[0].wrong >= 1;
  return { ok, detail: `第一份：${q1.all.correct}/${q1.all.n}（未作答 ${q1.all.unanswered}、答錯 ${q1.all.wrong}）＝${(q1.all.accuracy * 100).toFixed(1)}%，${q1.questions} 題；樣本少於 ${M.MIN_SAMPLE} 筆標示不足；錯題 ${imp.total} 個：重測答對 ${imp.retested}、標記改善 ${imp.improved}、待加強 ${imp.active} → 改善率 ${(imp.rate * 100).toFixed(1)}%` };
});

/* ================================================================ U07 */
await check('U07', '智慧複習統計：到期／逾期、未來 7／14／30 天、評價分布（不含加練）、回想成功率、反覆遺忘', () => {
  const sids = rawSenses.slice(30, 36).map(s => s.sid);
  const proto = SM.applyReview(SM.applyReview(null, sids[0], '', 'good', NOW - 12 * DAY, 2).state, sids[0], '', 'good', NOW - 6 * DAY, 3).state;
  // 以同一份真實的 FSRS 記憶狀態，設定不同的下次複習時間：逾期、今天、3 天後、10 天後、20 天後
  const dues = [NOW - 2 * DAY, NOW + 3600000, NOW + 3 * DAY, NOW + 10 * DAY, NOW + 20 * DAY];
  const states = dues.map((due, k) => ({ ...proto, senseId: sids[k], due, status: 'review', mem: { ...proto.mem } }));
  const exp = { overdue: 1, today: 1, d7: 1, d14: 2, d30: 3 };
  const logs = [
    srsLog(sids[0], NOW - 2 * DAY, { rating: 'good' }), srsLog(sids[1], NOW - 2 * DAY, { rating: 'again' }), srsLog(sids[2], NOW - DAY, { rating: 'hard' }), srsLog(sids[3], NOW - DAY, { rating: 'easy' }),
    srsLog(sids[0], NOW - DAY, { rating: 'again', practice: true }),
    // 反覆遺忘：3 個不同日子忘記（同一天兩次只算一次）；都在 7 天範圍之前，不影響期間評價分布
    fcLog(sids[4], NOW - 20 * DAY, { rating: 'again' }), srsLog(sids[4], NOW - 12 * DAY, { rating: 'again' }), srsLog(sids[4], NOW - 10 * DAY, { rating: 'again' }), srsLog(sids[4], NOW - 10 * DAY + MIN, { rating: 'again' }),
    srsLog(sids[5], NOW - 10 * DAY, { rating: 'again' }), srsLog(sids[5], NOW - 10 * DAY + MIN, { rating: 'again' }),
  ];
  const f = FX.buildFacts({ logs });
  const A = M.srsAnalysis(states, f, R.resolveRange({ key: '7d' }, NOW), ALL, NOW, { logs });
  const ok = A.scheduled === 5 && A.overdue === exp.overdue && A.dueToday === exp.today && A.next.d7 === exp.d7 && A.next.d14 === exp.d14 && A.next.d30 === exp.d30
    && A.ratings.again === 1 && A.ratings.hard === 1 && A.ratings.good === 1 && A.ratings.easy === 1 && A.practice.again === 1 && A.n === 4 && A.recall === 0.75 && !A.recallEnough
    && A.leeches.length === 1 && A.leeches[0].sid === sids[4] && A.leeches[0].total === 3 && A.rN >= 1 && A.meanR > 0 && A.meanR <= 1;
  return { ok, detail: `排程 ${A.scheduled}、逾期 ${A.overdue}、今天 ${A.dueToday}、7/14/30 天 ${A.next.d7}/${A.next.d14}/${A.next.d30}（預期 ${exp.d7}/${exp.d14}/${exp.d30}）；評價 A/H/G/E ${A.ratings.again}/${A.ratings.hard}/${A.ratings.good}/${A.ratings.easy}、加練另計 ${A.practice.again}；回想成功率 ${A.recall}；反覆遺忘 ${A.leeches.length}（同日兩次只算一天，另一字義同日兩次不列入）；平均預估保持率 ${(A.meanR * 100).toFixed(1)}%（${A.rN} 個）` };
});

/* ================================================================ U08 */
await check('U08', '熱力圖：五種指標的每日數值、0～4 級距、沒有紀錄的日子為 0（休息日不算缺失）', () => {
  const [a, b] = rawSenses.slice(40, 42).map(s => s.sid);
  const d1 = tw(2026, 12, 10, 20), d2 = tw(2026, 12, 12, 21);
  const logs = [fcLog(a, d1, { ms: 60000 }), fcLog(b, d1 + 2 * MIN, { ms: 30000 }), srsLog(a, d2, { ms: 20000 }), srsLog(b, d2 + MIN, { practice: true, ms: 10000 })];
  const res = [qRes(a, d2 + 5 * MIN, { q: 0 }), qRes(b, d2 + 5 * MIN, { q: 1, outcome: 'wrong' })];
  const f = FX.buildFacts({ logs, results: res, attempts: [{ attemptId: 'UA1', submittedAt: d2 + 5 * MIN }] });
  const from = TODAY - 29, to = TODAY;
  const v = k => M.dailyValues(f, from, to, k, ALL);
  const D1 = T.dayIndex(d1), D2 = T.dayIndex(d2);
  const time = v('time'), ev = v('events'), nw = v('new'), sr = v('srs'), qz = v('quiz');
  const ok = Math.abs(time.get(D1) - 1.5) < 1e-9 && ev.get(D1) === 2 && ev.get(D2) === 4 && nw.get(D1) === 2 && !nw.get(D2) && sr.get(D2) === 1 && qz.get(D2) === 2 && !time.has(D1 + 1)
    && M.heatLevel(0, 10) === 0 && M.heatLevel(1, 10) === 1 && M.heatLevel(3, 10) === 2 && M.heatLevel(6, 10) === 3 && M.heatLevel(10, 10) === 4 && M.HEAT_SPANS.map(x => x.key).join() === '30,90,182,365';
  const det = M.dayDetail(f, D2, ALL);
  return { ok: ok && det.srs.events === 1 && det.srs.practice === 1 && det.quiz.questions.size === 2 && det.quiz.correct === 1,
    detail: `12/10：時間 ${time.get(D1)} 分、事件 ${ev.get(D1)}、新字義 ${nw.get(D1)}；12/12：事件 ${ev.get(D2)}、複習 ${sr.get(D2)}（加練不算）、測驗 ${qz.get(D2)} 題；沒有紀錄的日子沒有數值；級距 0/1/2/3/4 正確；單日明細正確` };
});

/* ================================================================ U09 */
await check('U09', '跨日及時區：依臺北午夜分日；跨午夜的學習時間分到兩天；UTC 換日不影響', () => {
  const [a, b] = rawSenses.slice(50, 52).map(s => s.sid);
  const late = tw(2026, 12, 12, 23, 59, 30), early = tw(2026, 12, 13, 0, 0, 30);
  // UTC 16:00 是臺北午夜；UTC 換日（臺北 08:00）不是分界
  const utcNoon = Date.UTC(2026, 11, 13, 0, 30); // 臺北 08:30
  const logs = [fcLog(a, tw(2026, 12, 13, 0, 0) + 30000, { ms: 90000 }), fcLog(b, utcNoon, { ms: 10000 }), fcLog(b, Date.UTC(2026, 11, 12, 23, 59), { ms: 10000 })];
  const f = FX.buildFacts({ logs });
  const u = FX.unionByDay(f.intervals);
  const D12 = T.indexOfDayKey('2026-12-12'), D13 = T.indexOfDayKey('2026-12-13');
  const ok = T.dayKey(late) === '2026-12-12' && T.dayKey(early) === '2026-12-13' && T.dayKey(utcNoon) === '2026-12-13' && T.dayKey(Date.UTC(2026, 11, 12, 23, 59)) === '2026-12-13'
    && u.byDay.get(D12) === 60000 && u.byDay.get(D13) === 30000 + 20000 && u.total === 110000 && R.weekdayOf(TODAY) === 1;
  return { ok, detail: `00:00:30 結束、作答 90 秒 → 12/12 計 ${u.byDay.get(D12) / 1000} 秒、12/13 計 ${(u.byDay.get(D13) - 20000) / 1000} 秒；UTC 23:59（臺北 07:59）與 UTC 00:30（臺北 08:30）都算 12/13；今天星期 ${R.WEEKDAY[R.weekdayOf(TODAY)]}` };
});

/* ================================================================ U10 */
await check('U10', '有效學習時間去重：單筆最多 2 分鐘、重疊區段只算一次、各來源分開計算、測驗依題號往前排', () => {
  const [a, b, c] = rawSenses.slice(60, 63).map(s => s.sid);
  const t = tw(2026, 12, 13, 15, 0);
  const logs = [
    fcLog(a, t, { ms: 60000 }),                 // [t-60s, t]
    srsLog(b, t + 30000, { ms: 60000 }),        // [t-30s, t+30s] 與上一筆重疊 30 秒（兩個分頁同時練習）
    fcLog(c, t + 10 * MIN, { ms: 600000 }),     // 10 分鐘 → 最多 2 分鐘
    fcLog(c, t + 20 * MIN, { ms: -5 }),         // 不合理的時間 → 0
  ];
  const res = [qRes(a, t + 30 * MIN, { q: 0, ms: 20000 }), qRes(b, t + 30 * MIN, { q: 1, ms: 15000 })];
  const f = FX.buildFacts({ logs, results: res, attempts: [{ attemptId: 'UA1', submittedAt: t + 30 * MIN }] });
  const u = FX.unionByDay(f.intervals);
  const qIv = f.intervals.filter(x => x.src === 'quiz').sort((x, y) => x.s - y.s);
  const ok = FX.TIME_CAP_MS === 120000 && u.total === 90000 + 120000 + 35000 && u.bySrc.fc === 60000 + 120000 && u.bySrc.srs === 60000 && u.bySrc.quiz === 35000
    && qIv.length === 2 && qIv[1].e === t + 30 * MIN && qIv[0].e === qIv[1].s && FX.capMs(NaN) === 0;
  const keepA = FX.unionByDay(f.intervals, { keep: iv => iv.sid === a });
  return { ok: ok && keepA.total === 60000 + 20000, detail: `合計 ${u.total / 1000} 秒（重疊 30 秒只算一次、10 分鐘截為 2 分鐘）；單字卡 ${u.bySrc.fc / 1000}、複習 ${u.bySrc.srs / 1000}、測驗 ${u.bySrc.quiz / 1000} 秒；只算字義 a：${keepA.total / 1000} 秒` };
});

/* ================================================================ U11 */
await check('U11', '弱點診斷規則：反覆答錯、熟悉度與測驗不一致、再次遺忘、高頻、多義字弱勢、題型樣本不足、長時間未複習', () => {
  const e = multiEntry;
  const ss = e.senses.map(s => s.senseId);
  const [w1, w2, w3, mm, rl, st, fut] = rawSenses.filter(s => s.eid !== e.entryId).slice(100, 107).map(s => s.sid);
  const lv = new Map([[ss[0], 4], [ss[1], 1], [ss[2], 0], [mm, 4], [rl, 2], [st, 3], [fut, 3]]);
  const res = [
    qRes(w1, NOW - 5 * DAY, { att: 'D1', q: 0, outcome: 'wrong' }), qRes(w1, NOW - 2 * DAY, { att: 'D2', q: 0, outcome: 'unanswered' }),  // D1 符合
    qRes(w2, NOW - 5 * DAY, { att: 'D1', q: 1, outcome: 'wrong' }), qRes(w2, NOW - 3 * DAY, { att: 'D2', q: 1, outcome: 'wrong' }), qRes(w2, NOW - DAY, { att: 'D3', q: 0 }), // 重測答對 → 不列
    qRes(w3, NOW - 5 * DAY, { att: 'D1', q: 2, outcome: 'wrong' }), qRes(w3, NOW - 4 * DAY, { att: 'D2', q: 2, outcome: 'wrong' }), // 已標記改善 → 不列
    qRes(w1, NOW - 40 * DAY, { att: 'D0', q: 0, outcome: 'wrong' }),
    qRes(mm, NOW - 3 * DAY, { att: 'D2', q: 3, outcome: 'wrong' }),            // D2：熟練但最近一次答錯
  ];
  const logs = [
    fcLog(rl, NOW - 3 * DAY, { rating: 'again', lb: 4, la: 2 }),             // D3：評價前已熟練
    fcLog(st, NOW - 45 * DAY), fcLog(fut, NOW - 45 * DAY),                    // D7：45 天沒有紀錄
  ];
  const f = FX.buildFacts({ logs, results: res, senseRecs: [] });
  const state = sid => (sid === fut ? { mem: { s: 60 }, due: NOW + 10 * DAY, status: 'review' } : null);
  const notes = { [w3]: { improvedAt: NOW - DAY } };
  const run = (lvMap, scope = ALL) => Object.fromEntries(D.diagnose({ dims, level: levelOf(lvMap), facts: f, scope, now: NOW, notes, state, typeLabel: k => k }).map(d => [d.key, d]));
  const out = run(lv);
  // 已學習 20 個以上才判斷「歷屆高頻」
  const lv2 = new Map(lv); rawSenses.slice(0, 25).forEach(s => lv2.set(s.sid, 3));
  const out2 = run(lv2);
  const hfExp = rawSenses.filter(s => s.years >= 2 && (lv2.get(s.sid) || 0) <= 2).length;
  const has = (k, sid, o = out) => o[k].sids.includes(sid);
  const ok = has('recentWrong', w1) && !has('recentWrong', w2) && !has('recentWrong', w3) && out.recentWrong.count === 1
    && has('mismatch', mm) && has('relapse', rl) && out.relapse.count === 1
    && has('polyWeak', ss[1]) && !has('polyWeak', ss[2]) && !has('polyWeak', ss[0])
    && out.group.insufficient && out.group.groups.length === 0
    && has('stale', st) && !has('stale', fut)
    && out.highfreq.count === 0 && out.highfreq.insufficient && !out2.highfreq.insufficient && out2.highfreq.count === hfExp
    && D.DIAG.every(d => d.rule && d.title && !/[你您]/.test(d.rule + d.title));
  return { ok, detail: `反覆答錯 ${out.recentWrong.count}（重測答對、標記改善不列入）；不一致 ${out.mismatch.count}；再次遺忘 ${out.relapse.count}；多義字弱勢含不熟悉字義、不含尚未學習；題型分析樣本 ${out.group.sampleN} 筆 → 不判斷；未複習 ${out.stale.count}（已排定未來複習的不列）；高頻：已學習 ${out.highfreq.learnedN} 個時不判斷，${out2.highfreq.learnedN} 個時列出 ${out2.highfreq.count}（預期 ${hfExp}）` };
});

/* ================================================================ U12 */
await check('U12', '第 6 項題型／詞性弱項：樣本足夠時，正確率比整體低 10 個百分點以上才列出', () => {
  const sids = rawSenses.filter(s => s.kind === 'original').slice(0, 60).map(s => s.sid);
  const res = [];
  sids.slice(0, 30).forEach((sid, k) => res.push(qRes(sid, NOW - 2 * DAY, { att: 'G1', q: k, type: 'meaning-choice', outcome: k < 27 ? 'correct' : 'wrong' })));
  sids.slice(30, 55).forEach((sid, k) => res.push(qRes(sid, NOW - 2 * DAY, { att: 'G2', q: k, type: 'cloze-choice', outcome: k < 12 ? 'correct' : 'wrong' })));
  const f = FX.buildFacts({ results: res });
  const out = Object.fromEntries(D.diagnose({ dims, level: () => 0, facts: f, scope: ALL, now: NOW, notes: {}, typeLabel: k => k }).map(d => [d.key, d]));
  const g = out.group;
  const overall = (27 + 12) / 55;
  const cl = g.groups.find(x => x.key === 'type:cloze-choice');
  const ok = !g.insufficient && Math.abs(g.overall - overall) < 1e-12 && !!cl && cl.n === 25 && Math.abs(cl.accuracy - 12 / 25) < 1e-12 && !g.groups.find(x => x.key === 'type:meaning-choice') && cl.sids.length === 13;
  return { ok, detail: `整體 ${(overall * 100).toFixed(1)}%（55 筆）；克漏字 ${cl ? (cl.accuracy * 100).toFixed(0) : '—'}%（25 筆）列出、答錯字義 ${cl ? cl.sids.length : 0} 個；字義選擇 90% 不列出` };
});

/* ================================================================ U13 */
await check('U13', '個人化建議：每條規則達門檻才出現、最多 4 條、語氣溫和（無「失敗／落後／不及格」）、用「妳」', () => {
  const base = { events: 100, learnedSenses: 100, dueToday: 0, overdue: 0, daysSinceLast: 0, studiedToday: true, polyWrongRecent: 0, leech: 0, mismatch: 0, kind: null, plan: null, highfreqUnlearned: 0 };
  const keys = x => ADV.advise({ ...base, ...x }).map(a => a.key).join(',');
  const cases = [
    [{}, ''], [{ dueToday: 3 }, 'due'], [{ plan: { name: 'P', warnings: [{ key: 'behind' }] } }, 'plan'], [{ daysSinceLast: 7, studiedToday: false }, 'return'], [{ daysSinceLast: 6, studiedToday: false }, ''],
    [{ polyWrongRecent: 3 }, 'polysemy'], [{ polyWrongRecent: 2 }, ''], [{ leech: 3 }, 'leech'], [{ leech: 2 }, ''], [{ mismatch: 3 }, 'mismatch'],
    [{ kind: { original: { learned: 40, mastered: 30 }, extended: { learned: 40, mastered: 20 } } }, 'kindGap'], [{ kind: { original: { learned: 40, mastered: 30 }, extended: { learned: 29, mastered: 0 } } }, ''],
    [{ highfreqUnlearned: 5 }, 'highfreq'], [{ highfreqUnlearned: 5, learnedSenses: 19 }, ''], [{ events: 0, learnedSenses: 0 }, 'start'],
  ];
  const bad = cases.filter(([x, k]) => keys(x) !== k).map(([x, k]) => `${JSON.stringify(x)}→${keys(x)}≠${k}`);
  const many = ADV.advise({ ...base, dueToday: 3, overdue: 2, polyWrongRecent: 4, leech: 5, mismatch: 6, highfreqUnlearned: 9, daysSinceLast: 9, studiedToday: false });
  const texts = cases.flatMap(([x]) => ADV.advise({ ...base, ...x }).map(a => a.text)).concat(many.map(a => a.text), ADV.advise({ ...base, plan: { name: 'P', warnings: [{ key: 'overload' }] } })[0].text, ADV.advise({ ...base, plan: { name: 'P', warnings: [{ key: 'no-days' }] } })[0].text);
  const harsh = texts.filter(t => /失敗|落後|不及格|太差|偷懶|[你您]/.test(t));
  const ok = !bad.length && many.length === ADV.MAX_SHOWN && many[0].key === 'due' && !harsh.length && texts.every(t => t.length > 10);
  return { ok, detail: `${cases.length} 種情境${bad.length ? '；不符 ' + bad.join('；') : '皆正確'}；條件全部符合時只顯示 ${many.length} 條（${many.map(a => a.key).join('、')}）；用字檢查 ${harsh.length ? harsh.join('｜') : '通過'}` };
});

/* ================================================================ U14 */
await check('U14', '學習報告：指標附分母、CSV（BOM、CRLF、跳脫）、JSON 不含姓名班級、HTML 跳脫標題', () => {
  const lv = new Map(rawSenses.slice(0, 30).map((s, k) => [s.sid, 1 + (k % 4)]));
  const S = M.stateSummary(dims, levelOf(lv), ALL);
  const f = FX.buildFacts({ logs: rawSenses.slice(0, 5).map((s, k) => fcLog(s.sid, NOW - k * 3600000)) });
  const r = R.resolveRange({ key: '7d' }, NOW);
  const A = M.activitySummary(f, r, ALL);
  const rep = REP.buildReport({ title: '期末, "複習" <報告>', generatedAt: NOW, rangeText: R.rangeText(r), scopeText: '全部字庫', site: { name: 'GSAT Vocabulary Lab', version: '7.0.0' },
    sections: REP.SECTIONS.map(s => s.key), act: A, state: S, years: [], parts: [], quiz: null, srs: null, errors: null, plans: [], words: [{ word: 'take, "on"', pos: 'v.', gloss: '承擔', kind: '延伸字義', year: 113, reason: '最近反覆答錯' }] });
  const csv = REP.reportCSV(rep);
  const html = REP.reportHTML(rep);
  const json = JSON.stringify(rep);
  const masteredRow = rep.metrics.find(m => m.metric === '已熟練字義');
  const ok = csv.charCodeAt(0) === 0xFEFF && csv.includes('\r\n') && csv.includes('"take, ""on"""') && masteredRow.denominator === S.senses && masteredRow.value === S.masteredSenses
    && rep.format === REP.REPORT_FORMAT && !/"(name|className|class|seat|seatNo|studentId|email|school)"/.test(JSON.stringify({ ...rep, site: null })) && Object.keys(rep.site).join() === 'name,version' && /不會自動傳送/.test(rep.privacy)
    && html.includes('&lt;報告&gt;') && !html.includes('<報告>') && /\d+ 分鐘/.test(rep.metrics[0].display) && !/[你您]/.test(html.replace(/take|on/g, ''));
  return { ok, detail: `${rep.metrics.length} 項指標（已熟練字義 ${masteredRow.value}/${masteredRow.denominator}）；CSV ${csv.split('\r\n').length} 行含 BOM；JSON 欄位 ${Object.keys(rep).join(',')}；標題已跳脫` };
});

/* ================================================================ U15 */
await check('U15', '新使用者／沒有資料：所有指標為 0 或「—」（null），不產生假數據、不產生弱點結論', () => {
  const f = FX.buildFacts({});
  const r = R.resolveRange({ key: 'all' }, NOW, f.firstDay);
  const S = M.stateSummary(dims, () => 0, ALL);
  const A = M.activitySummary(f, r, ALL);
  const Q = M.quizAnalysis(f, dims, r, ALL, {});
  const SR = M.srsAnalysis([], f, r, ALL, NOW, { logs: [] });
  const P = M.polysemy(dims, () => 0, f, ALL, { rare: { pending: new Set(), approved: new Set() } });
  const tr = M.trend(f, R.resolveRange({ key: '30d' }, NOW), 'day', ALL);
  const dg = D.diagnose({ dims, level: () => 0, facts: f, scope: ALL, now: NOW, notes: {} });
  const adv = ADV.advise({ events: 0, learnedSenses: 0, daysSinceLast: null });
  const ok = S.learnedSenses === 0 && S.masteryRate === 0 && A.timeMs === 0 && A.studyDays === 0 && A.events === 0 && A.newSenses === 0 && Q.all.accuracy === null && Q.avgMs === null
    && SR.recall === null && SR.meanR === null && SR.scheduled === 0 && P.practice.length === 0 && tr.length === 30 && tr.every(x => x.accuracy === null && x.timeMs === 0 && x.levels === null)
    && dg.every(d => d.count === 0) && adv.length === 1 && adv[0].key === 'start' && f.firstDay === null && r.days === 1;
  return { ok, detail: `時間 ${A.timeMs}、學習天數 ${A.studyDays}、正確率 ${Q.all.accuracy}、回想成功率 ${SR.recall}；30 天趨勢皆為 0／null；弱點 ${dg.map(d => d.count).join('/')}；建議只有「開始」` };
});

/* ================================================================ U16 */
await check('U16', '舊版紀錄相容：沒有作答時間、題號、第一次學習時間的舊紀錄可計算，不會被當成新的學習時間', () => {
  const [a, b, c] = rawSenses.slice(70, 73).map(s => s.sid);
  const oldLog = { logId: 'OLD-1', senseId: a, at: NOW - 3 * DAY, source: 'flashcards', rating: 'good' };            // Phase 3：沒有 elapsedMs
  const oldRes = { resultId: 'OLDQ-1', attemptId: 'OLDA', senseId: b, at: NOW - 2 * DAY, outcome: 'wrong' };          // 沒有 qIndex／type／elapsedMs
  const oldRec = { id: c, level: 3 };                                                                                    // 沒有 firstStudiedAt
  const f = FX.buildFacts({ logs: [oldLog, { bad: true }, null], results: [oldRes, { senseId: 'x' }], senseRecs: [oldRec, { id: 'y', level: 0 }] });
  const r = R.resolveRange({ key: '7d' }, NOW);
  const A = M.activitySummary(f, r, ALL);
  const lv = new Map([[c, 3], [a, 3]]);
  const S = M.stateSummary(dims, levelOf(lv), ALL);
  const ok = f.fc.length === 1 && f.quiz.length === 1 && f.quiz[0].q === 0 && f.quiz[0].type === null && A.timeMs === 0 && A.fc.events === 1 && A.quiz.questions === 1
    && f.first.get(c).at === null && f.first.get(c).src === 'mark' && A.newSenses === 1 && S.learnedSenses === 2;
  return { ok, detail: `舊單字卡紀錄計入 ${A.fc.events} 次但時間 ${A.timeMs}；舊測驗紀錄 ${A.quiz.questions} 題；只有熟悉度、沒有時間的字義算已學習但不算期間新學（新學 ${A.newSenses}）；不完整的紀錄略過` };
});

/* ================================================================ U17 */
await check('U17', '每日熟悉度快照：依固定字義順序還原分布；字庫找不到的字義略過；格式錯誤的備份資料被拒絕', () => {
  const ids = dims.order;
  const levels = ids.map((sid, k) => String(k % 5)).join('');
  const snap = { day: '2026-12-13', order: dims.orderHash, levels, ids };
  const dist = M.snapshotDist(snap, dims, ALL, new Map());
  const exp = [0, 1, 2, 3, 4].map(v => ids.filter((_, k) => k % 5 === v).length);
  const ghost = { ...snap, ids: ['NOPE-1', ...ids.slice(1)], order: 'ffffffff-' + ids.length };
  const d2 = M.snapshotDist(ghost, dims, ALL, new Map());
  const good = AS.sanitizeSnap({ day: '2026-12-13', order: dims.orderHash, levels: '01234', createdAt: 5 });
  const bads = [{ day: '2026/12/13', order: dims.orderHash, levels: '0' }, { day: '2026-12-13', order: 'x', levels: '0' }, { day: '2026-12-13', order: dims.orderHash, levels: '015' }, null, 'str'].map(AS.sanitizeSnap);
  const p = AS.parseAnalytics({ version: 1, orders: { [dims.orderHash]: ids, 'deadbeef-3': ['a', 'b'] }, days: [{ day: '2026-12-13', order: dims.orderHash, levels }, { day: '2026-12-12', order: 'deadbeef-3', levels: '012' }, { day: 'bad' }] });
  const none = AS.parseAnalytics(undefined);
  const ok = dist.join() === exp.join() && d2.reduce((a, b) => a + b, 0) === ids.length - 1 && good && good.counts.join() === '1,1,1,1,1' && bads.every(x => x === null)
    && p.present && p.days.length === 1 && p.orders.length === 1 && p.invalid === 3 && !none.present && /^[0-9a-f]{8}-\d+$/.test(dims.orderHash);
  return { ok, detail: `快照分布 ${dist.join('/')}；字庫沒有的字義略過（${d2.reduce((a, b) => a + b, 0)}）；不合格的快照 ${bads.length} 筆全部拒絕；備份解析：有效 ${p.days.length} 天、無效 ${p.invalid} 筆；順序雜湊 ${dims.orderHash}` };
});

/* ================================================================ U18 */
await check('U18', '圖表輸出：刻度為整齊數字、每個圖都有文字替代（aria-label／表格）、沒有資料時顯示說明、文字跳脫', () => {
  const sc = [1, 3, 7, 37.5, 120, 2616, 5000].map(v => C.niceScale(v));
  const intTicks = sc.every((s, k) => { const step = s.max / s.n; return s.max >= [1, 3, 7, 37.5, 120, 2616, 5000][k] && (step >= 1 ? Number.isInteger(step) || Number.isInteger(step * 2) : true); });
  const donut = C.donut({ segs: [{ key: 0, label: '<x>', value: 3, cls: 'an-l0' }, { key: 1, label: 'b', value: 1, cls: 'an-l1' }], center: { value: '25%', label: 'c' }, title: '熟悉度' });
  const cols = C.columns({ buckets: [{ label: '12/1', values: [1] }, { label: '12/2', values: [0] }], series: [{ key: 'a', label: 'A', cls: 'an-s1' }], title: 'T' });
  const heat = C.heatmap({ days: Array.from({ length: 30 }, (_, k) => ({ day: TODAY - 29 + k, key: 'k', level: k % 5, tip: 't', aria: 'a' })), weekdayOf: i => (R.weekdayOf(i) + 6) % 7, monthLabel: () => '12月', title: '熱力圖' });
  const fig = C.figure({ title: 'F', chart: cols, tableHTML: C.table(['a', 'b'], [['1', '2']]) });
  const emp = C.empty('目前沒有資料');
  const ok = intTicks && sc[5].max >= 2616 && sc[5].max <= 4000 && /role="img"|aria-label/.test(donut) && donut.includes('&lt;x&gt;') && !donut.includes('<x>')
    && /aria-label/.test(cols) && (heat.match(/class="an-cell/g) || []).length === 30 && fig.includes('以表格檢視數值') && fig.includes('<table') && emp.includes('目前沒有資料') && C.pctText(null) === '—';
  return { ok, detail: `刻度 ${sc.map(s => `${s.max}/${s.n}`).join('、')}；環形圖、長條圖、熱力圖（30 格）皆有 aria-label，圖表下方可展開表格；標籤已跳脫` };
});

/* ================================================================ U19 */
await check('U19', '學習趨勢：日／週（星期一起）／月分組、作答少於 5 筆不畫正確率、熟悉度升降與錯題改善', () => {
  const [a, b, c] = rawSenses.slice(80, 83).map(s => s.sid);
  const logs = [fcLog(a, tw(2026, 12, 1, 10), { lb: 0, la: 3 }), srsLog(a, tw(2026, 12, 8, 10), { lb: 3, la: 1, rating: 'again' }), fcLog(b, tw(2026, 12, 9, 10), { lb: 0, la: 2 })];
  const res = [];
  for (let k = 0; k < 6; k++) res.push(qRes(c, tw(2026, 12, 10, 10), { att: 'TR1', q: k, outcome: k < 3 ? 'correct' : 'wrong' }));
  res.push(qRes(c, tw(2026, 12, 12, 10), { att: 'TR2', q: 0 }));
  const f = FX.buildFacts({ logs, results: res, attempts: [{ attemptId: 'TR1', submittedAt: tw(2026, 12, 10, 10) }, { attemptId: 'TR2', submittedAt: tw(2026, 12, 12, 10) }] });
  const r = R.resolveRange({ key: 'custom', from: '2026-11-25', to: '2026-12-14' }, NOW);
  const wk = M.trend(f, r, 'week', ALL);
  const dy = M.trend(f, r, 'day', ALL);
  const mo = M.trend(f, R.resolveRange({ key: 'custom', from: '2026-10-15', to: '2026-12-14' }, NOW), 'month', ALL);
  const K = i => T.dayKeyOfIndex(i);
  const d10 = dy.find(x => K(x.from) === '2026-12-10'), d12 = dy.find(x => K(x.from) === '2026-12-12');
  const w2 = wk.find(x => K(x.from) === '2026-12-07');
  const ok = wk.length === 4 && K(wk[1].from) === '2026-11-30' && wk.every((x, k) => k === 0 || R.weekdayOf(x.from) === 1) && K(wk[0].from) === '2026-11-25'
    && d10.accuracy === 0.5 && d10.quizQ === 6 && d12.accuracy === null && d12.improved === 1 && w2.up === 1 && w2.down === 1 && w2.newSenses === 1 && w2.wrongNew === 1
    && mo.length === 3 && K(mo[1].from) === '2026-11-01' && dy.length === 20;
  return { ok, detail: `週：${wk.map(x => K(x.from)).join('、')}（第一段從範圍起點）；12/10 正確率 ${d10.accuracy}（6 筆）、12/12 只有 1 筆不畫；12/7 週：升 ${w2.up}、降 ${w2.down}、新學 ${w2.newSenses}、新錯 ${w2.wrongNew}；12/12 改善 ${d12.improved}；月 ${mo.map(x => K(x.from)).join('、')}` };
});

/* ================================================================ U20 */
await check('U20', '多義字與熟字僻義：只採用已通過審查的熟字僻義、待審字義只顯示數量；練習清單去重', () => {
  const e = multiEntry; const ss = e.senses.map(s => s.senseId);
  const lv = new Map([[ss[0], 4], [ss[1], 2], [ss[2], 1]]);
  const res = [qRes(ss[3], NOW - DAY, { type: 'polysemy', outcome: 'wrong' }), qRes(ss[1], NOW - DAY, { q: 1, type: 'polysemy', outcome: 'wrong' })];
  const f = FX.buildFacts({ results: res });
  const pend = new Set(rawSenses.slice(200, 210).map(s => s.sid)), appr = new Set([rawSenses[200].sid]);
  const P = M.polysemy(dims, levelOf(lv), f, ALL, { rare: { pending: pend, approved: appr } });
  const mixed = P.mixed.find(x => x.eid === e.entryId);
  const ok = !!mixed && mixed.weak.includes(ss[1]) && mixed.weak.includes(ss[2]) && P.polyWrong.length === 2 && new Set(P.practice).size === P.practice.length && P.practice.includes(ss[3])
    && P.rare.approved.length === 1 && P.rare.pending === 9 && P.rare.stats.senses === 1 && P.groups.multi.entries === lex.entries.filter(x => x.senses.length >= FX.MULTI_SENSE_MIN).length;
  return { ok, detail: `「${e.headword}」部分字義熟悉、其他仍弱；多義字題答錯 ${P.polyWrong.length}；練習清單 ${P.practice.length} 個（無重複）；熟字僻義只算已通過 ${P.rare.approved.length} 個、待審 ${P.rare.pending} 個只顯示數量；多義字詞條 ${P.groups.multi.entries}` };
});

/* ================================================================ U21 */
await check('U21', '效能：5 萬筆作答紀錄＋2 萬筆測驗紀錄，建立索引與主要統計在合理時間內完成', () => {
  const N = 50000, Q = 20000;
  const sids = rawSenses.map(s => s.sid);
  const logs = new Array(N), res = new Array(Q);
  for (let k = 0; k < N; k++) logs[k] = (k % 3 ? fcLog : srsLog)(sids[k % sids.length], NOW - (k % 365) * DAY - (k % 50) * MIN, { id: 'P' + k, ms: 5000 + (k % 20) * 1000, rating: ['again', 'hard', 'good'][k % 3] });
  for (let k = 0; k < Q; k++) res[k] = qRes(sids[(k * 7) % sids.length], NOW - (k % 300) * DAY, { id: 'PQ' + k, att: 'PA' + Math.floor(k / 20), q: k % 20, outcome: k % 4 ? 'correct' : 'wrong' });
  const t0 = performance.now();
  const f = FX.buildFacts({ logs, results: res });
  const t1 = performance.now();
  const r = R.resolveRange({ key: '90d' }, NOW);
  M.activitySummary(f, r, ALL); M.quizAnalysis(f, dims, r, ALL, {}); M.trend(f, r, 'week', ALL);
  M.dailyValues(f, TODAY - 364, TODAY, 'time', ALL);
  D.diagnose({ dims, level: () => 2, facts: f, scope: ALL, now: NOW, notes: {} });
  const t2 = performance.now();
  const ok = f.counts.logs === N && f.counts.results === Q && t2 - t0 < 8000;
  return { ok, detail: `建立索引 ${Math.round(t1 - t0)} ms；期間統計、測驗分析、週趨勢、一年熱力圖、弱點診斷共 ${Math.round(t2 - t1)} ms（上限 8 秒；分析頁另以版本號快取，只在紀錄改變時重算）` };
});

/* ================================================================ U22 */
await check('U22', '備份格式 v5 以上（Phase 7 起含 analytics 區塊；Phase 8 為 v6）；可匯入 1～5 版，拒絕未知的新版；IndexedDB 版本仍為 1', () => {
  const ex = store.exportData(data.datasetInfo, {});
  const v = n => store.parseImport({ format: store.EXPORT_FORMAT, formatVersion: n, entries: [], senses: [] }).ok;
  /* Phase 8 更新：匯出 v6（app.phase 8），仍可匯入 v1～v5，拒絕 v7 以上 */
  const ok = store.EXPORT_FORMAT_VERSION >= 5 && ex.formatVersion === store.EXPORT_FORMAT_VERSION && ex.app.phase >= 7 && [1, 2, 3, 4, 5].every(v) && !v(store.EXPORT_FORMAT_VERSION + 1) && store.DB_VERSION === 1 && store.DB_NAME === 'gsat-vocabulary-lab'
    && AS.DAY_PREFIX === 'analyticsDay:' && AS.LS_ANALYTICS.startsWith('gsatVocabLab.') && AS.LS_UI.startsWith('gsatVocabLab.');
  return { ok, detail: `formatVersion=${ex.formatVersion}、phase=${ex.app.phase}；v1～v5 可匯入、v${store.EXPORT_FORMAT_VERSION + 1} 拒絕；IndexedDB「${store.DB_NAME}」v${store.DB_VERSION}（沒有新增資料表，每日熟悉度存在 meta 的 ${AS.DAY_PREFIX}*）` };
});

/* ================================================================ U23 */
await check('U23', '不新增第三方追蹤或外部連線：分析模組沒有網路傳送、沒有 CDN、沒有追蹤程式碼', () => {
  const files = [...readdirSync(join(lab, 'js/analytics')).map(f => join(lab, 'js/analytics', f)), join(lab, 'js/views/analytics.js'), join(lab, 'css/analytics.css'), join(lab, 'index.html')];
  const bad = [];
  files.forEach(p => {
    const s = readFileSync(p, 'utf8');
    if (/sendBeacon|XMLHttpRequest|google-analytics|googletagmanager|gtag\(|fbq\(|hotjar|mixpanel|segment\.io|clarity\.ms/.test(s)) bad.push(p + ':tracker');
    if (/\bfetch\(/.test(s) && !/index\.html$/.test(p)) bad.push(p + ':fetch');
    if (/<script[^>]+src="https?:|<link[^>]+href="https?:/.test(s)) bad.push(p + ':cdn');
  });
  return { ok: !bad.length && files.length >= 12, detail: `檢查 ${files.length} 個檔案；${bad.length ? bad.join('、') : '沒有網路傳送、追蹤或 CDN'}` };
});

/* ================================================================ U24 */
await check('U24', '介面用字：分析模組、診斷規則、建議與報告的文字使用「妳」，沒有「你」「您」', () => {
  const files = [...readdirSync(join(lab, 'js/analytics')).map(f => join(lab, 'js/analytics', f)), join(lab, 'js/views/analytics.js')];
  const bad = [];
  files.forEach(p => readFileSync(p, 'utf8').split('\n').forEach((line, k) => { if (/[你您]/.test(line)) bad.push(`${p.split('/').pop()}:${k + 1}`); }));
  const she = files.reduce((n, p) => n + (readFileSync(p, 'utf8').match(/妳/g) || []).length, 0);
  return { ok: !bad.length && she >= 15, detail: `${files.length} 個檔案；「妳」出現 ${she} 次；「你／您」${bad.length ? bad.join('、') : '0 次'}` };
});

/* ================================================================ U25 */
await check('U25', '待審題庫維持待審：熟字僻義 140 題與學測模擬 40 題的 ID 與 main 相同；沒有教師確認的題目一律待審（Phase 8.2.1 起題目內容可依審查修訂稿更新）', () => {
  const idx = JSON.parse(readFileSync(join(lab, 'data/quiz/index.json'), 'utf8'));
  const ov = JSON.parse(readFileSync(join(lab, 'data/quiz/review-overrides.json'), 'utf8'));
  const dec = ov.decisions || {};
  const decisions = Object.values(dec);
  // 通過的審查決定必須是 Howard 確認的（備註寫明），不可由 AI 審查結果直接核准
  const approved = Object.entries(dec).filter(([, v]) => v && v.reviewStatus === 'approved');
  const unconfirmed = approved.filter(([, v]) => !/Howard/.test(v.note || '')).map(([k]) => k);
  const rare = JSON.parse(readFileSync(join(lab, 'data/quiz/auto/rare-sense.json'), 'utf8')).questions;
  const mock = JSON.parse(readFileSync(join(lab, 'data/quiz/mock-gsat.json'), 'utf8')).questions;
  const st = q => (dec[q.questionId] && dec[q.questionId].reviewStatus) || q.reviewStatus;
  const rarePending = rare.filter(q => st(q) === 'pending').length;
  const rareOpen = rare.filter(q => st(q) === 'approved').length;
  const mockOpen = mock.filter(q => st(q) === 'approved').length;
  const pending = (idx.pending && idx.pending['rare-sense'] || []).length;
  const ids = qs => qs.map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).sort().join(',');
  let idsSame = null;
  const g1 = spawnSync('git', ['show', `${BASE_REF}:lab/data/quiz/auto/rare-sense.json`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
  const g2 = spawnSync('git', ['show', `${BASE_REF}:lab/data/quiz/mock-gsat.json`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
  if (g1.status === 0 && g2.status === 0) idsSame = ids(JSON.parse(g1.stdout).questions) === ids(rare) && ids(JSON.parse(g2.stdout).questions) === ids(mock);
  return { ok: rare.length === 140 && mock.length === 40 && !unconfirmed.length && pending === rarePending && rarePending + rareOpen + rare.filter(q => st(q) === 'rejected').length === 140 && idsSame !== false,
    detail: `熟字僻義待審 ${rarePending}、已開放 ${rareOpen}；學測模擬已開放 ${mockOpen}；通過的決定 ${approved.length}（未註明 Howard 確認 ${unconfirmed.length}；全部決定 ${decisions.length}）；題目 ID 與 ${BASE_REF} 相同：${idsSame === null ? '略過（沒有 git）' : idsSame}` };
});

/* ================================================================ U26 */
await check('U26', '字庫與原始五份年度 HTML 未修改：SHA-256 與 main 分支相同', () => {
  const files = ['lab/data/lexicon.json', ...[111, 112, 113, 114, 115].map(y => `${y}gsat.html`)];
  const sha = b => createHash('sha256').update(b).digest('hex');
  const det = []; let ok = true, skipped = false;
  files.forEach(f => {
    let local; try { local = readFileSync(join(repo, f)); } catch (e) { ok = false; det.push(`${f} 不存在`); return; }
    const g = spawnSync('git', ['show', `${BASE_REF}:${f}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
    if (g.status !== 0) { skipped = true; det.push(`${f} ${sha(local).slice(0, 12)}（無法比對）`); return; }
    const same = sha(local) === sha(g.stdout);
    if (!same) ok = false;
    det.push(`${f} ${sha(local).slice(0, 12)}${same ? '' : '≠'}`);
  });
  return { ok: ok && !skipped && lex.entries.length === 868 && rawSenses.length === 2616, detail: `${det.join('、')}；868 詞條、${rawSenses.length} 字義` };
});

/* ------------------------------------------------------------------- */
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
