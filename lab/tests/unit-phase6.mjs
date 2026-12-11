/* ==========================================================================
   Phase 6 單元測試：個人化學習計畫（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase6.mjs [lab/data/lexicon.json]
   範圍：目標預設值與官方學測日期、範圍篩選（預期值由 lexicon.json 原始欄位獨立計算）、有效學習日、休息日／暫停／考前總複習、
         閏年與跨年、每日新學量（不是單純相除）、複習負擔、平滑化、固定量、加強型目標、完成量去重、進度階梯、
         預估完成日、落後提示與選項、時間估算、每日快照合併、備份解析、完成報告、弱點清單、備份格式版本、
         FSRS 排程不被修改、日界（臺北午夜）、字庫與原始 HTML 未修改。
   需要 git（U25 比對 main 分支的字庫與原始 HTML）；沒有 git 時該項標示「略過」。
   ========================================================================== */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);

const PM = await mod('js/planner/model.js');
const PC = await mod('js/planner/calc.js');
const A = await mod('js/planner/activity.js');
const INS = await mod('js/planner/insights.js');
const EX = await mod('js/planner/exam.js');
const PS = await mod('js/planner/pstore.js');
const T = await mod('js/srs/time.js');
const M = await mod('js/srs/model.js');
const store = await mod('js/store.js');
const { buildData } = await mod('js/data.js');

const lexRaw = readFileSync(lexPath);
const lex = JSON.parse(lexRaw.toString('utf8'));
const data = buildData(lex, null);
const DAY = 86400000;
/* 固定的「現在」：2026-12-11 10:00（臺灣時間） */
const NOW = Date.UTC(2026, 11, 11, 2, 0);
const TODAY = T.dayIndex(NOW);
const K = i => T.dayKeyOfIndex(i);

const results = [];
async function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}

/* 共用：建立計畫與計算環境 */
const emptyCtx = { level: () => 0, senseFav: () => false, entryFav: () => false };
function mkPlan(over = {}, goal = 'gsat') {
  const d = PM.goalDefaults(goal, TODAY, EX.nextOfficialExam(TODAY));
  const criteria = { ...d.criteria, ...(over.criteria || {}) };
  const sc = PM.computeScope(data, criteria, over.scopeCtx || emptyCtx);
  const base = { ...d, ...over, criteria, dates: { ...d.dates, ...(over.dates || {}) }, load: { ...d.load, ...(over.load || {}) }, tasks: { ...d.tasks, ...(over.tasks || {}) } };
  return PM.sanitizePlan({ id: 'PTEST' + Math.random().toString(36).slice(2, 7).toUpperCase(), ...base, senseIds: over.senseIds || sc.senseIds, createdAt: NOW, updatedAt: NOW });
}
function mkCtx({ logs = [], results: rs = [], recs = [], now = NOW, states = new Map(), level = null, leech = new Set(), activeErrors = new Set(), prevTarget = null } = {}) {
  const act = A.buildActivity({ logs, results: rs, senseRecs: recs });
  const lv = new Map(recs.map(r => [r.id, r.level]));
  return { data, act, now, getState: sid => states.get(sid) || null, level: level || (sid => lv.get(sid) || 0), fav: () => false,
    leech, activeErrors, confusion: new Set(), times: PC.estimateTimes(act), prevTarget };
}
const fcLog = (sid, at, extra = {}) => ({ logId: `S${at}-${sid}`, senseId: sid, entryId: data.senseToEntry.get(sid), source: 'flashcards', rating: 'good', at, elapsedMs: 8000, ...extra });
const srsLog = (sid, at, extra = {}) => ({ logId: `V${at}-${sid}`, senseId: sid, entryId: data.senseToEntry.get(sid), source: 'srs', rating: 'good', at, elapsedMs: 6000, queue: 'review', ...extra });
const qRes = (sid, at, outcome, extra = {}) => ({ resultId: `A${at}-${sid}`, senseId: sid, entryId: data.senseToEntry.get(sid), outcome, at, elapsedMs: 9000, quizMode: 'custom', ...extra });

/* ---------------------------------------------------------------- U01 */
await check('U01', '「準備學測」預設值：使用大考中心公告的 116 學測日期（保留來源與查核日期），完成日＝考前一天，考前總複習 7 天；考試結束後不再使用', async () => {
  const x = EX.nextOfficialExam(TODAY);
  const d = PM.goalDefaults('gsat', TODAY, x);
  const after = EX.nextOfficialExam(T.indexOfDayKey('2027-01-25'));
  const ok = x && x.start === '2027-01-22' && x.end === '2027-01-24' && /大考中心/.test(x.source) && /^https:\/\/www\.ceec\.edu\.tw\//.test(x.sourceUrl) && x.verifiedAt && x.publishedAt
    && d.dates.examDate === '2027-01-22' && d.dates.end === '2027-01-21' && d.dates.finalDays === 7 && d.criteria.kinds === 'original' && after === null
    && EX.nextOfficialExam(T.indexOfDayKey('2027-01-24')) !== null;
  return { ok, detail: `exam=${x && x.start}～${x && x.end}，end=${d.dates.end}，final=${d.dates.finalDays}，1/25 之後=${after}` };
});

/* ---------------------------------------------------------------- U02 */
await check('U02', '範圍篩選：各類條件為「而且」、同類為「任一」，唯一詞條數與字義數與獨立計算一致', async () => {
  const crit = { years: [114, 115], kinds: 'original', parts: [], wordTypes: ['word'], levels: [], personal: [], excludeMastered: false };
  const got = PM.computeScope(data, crit, emptyCtx);
  // 獨立計算：直接讀 lexicon.json 原始欄位
  let senses = 0; const ents = new Set();
  lex.entries.forEach(e => {
    if (e.type !== 'word') return;
    (e.senses || []).forEach(s => {
      const y = (s.source && s.source.year) || s.year;
      if ((y === 114 || y === 115) && s.kind === 'original') { senses++; ents.add(e.entryId); }
    });
  });
  const all = PM.computeScope(data, PM.defaultCriteria(), emptyCtx);
  const allSenses = lex.entries.reduce((n, e) => n + (e.senses || []).length, 0);
  return { ok: got.senses === senses && got.entries === ents.size && all.senses === allSenses && all.entries === lex.entries.length,
    detail: `114/115 原題單字：${got.entries} 詞條／${got.senses} 字義（獨立計算 ${ents.size}／${senses}）；全部 ${all.entries}／${all.senses}` };
});

/* ---------------------------------------------------------------- U03 */
await check('U03', '範圍篩選：個人清單為「任一」；排除已熟練會計數且不列入；熟悉度條件正確', async () => {
  const ids = data.entries.slice(0, 6).flatMap(e => e.senses.map(s => s.senseId));
  const fav = new Set([ids[0], ids[1]]), wrong = new Set([ids[1], ids[2]]);
  const lv = new Map([[ids[0], 4], [ids[2], 2]]);
  const ctx = { level: sid => lv.get(sid) || 0, senseFav: sid => fav.has(sid), entryFav: () => false, wrong, leech: new Set() };
  const a = PM.computeScope(data, { personal: ['fav', 'wrong'], excludeMastered: true }, ctx);
  const b = PM.computeScope(data, { personal: ['fav', 'wrong'], excludeMastered: false }, ctx);
  const c = PM.computeScope(data, { levels: [2], excludeMastered: true }, ctx);
  return { ok: a.senses === 2 && a.excludedMastered === 1 && !a.senseIds.includes(ids[0]) && b.senses === 3 && c.senseIds.length === 1 && c.senseIds[0] === ids[2],
    detail: `收藏∪錯題（排除熟練）=${a.senses}（排除 ${a.excludedMastered}）；不排除=${b.senses}；模糊印象=${c.senseIds.join(',')}` };
});

/* ---------------------------------------------------------------- U04 */
await check('U04', '有效學習日：扣除每週休息日、自訂休息日、暫停期間與考前總複習期', async () => {
  const p = mkPlan({ dates: { start: '2026-12-14', end: '2027-01-10', finalDays: 5 }, load: { weekdays: [1, 2, 3, 4, 5], restDays: ['2026-12-25'], pauses: [{ from: '2026-12-28', to: '2026-12-30' }] } });
  const span = PM.planSpan(p);
  const study = PM.countDays(p, span.s, span.e, ['study']);
  // 獨立計算：12/14～1/5 學習期（1/6～1/10 為考前），只算週一～五，扣除 12/25 與 12/28～12/30
  let n = 0;
  for (let i = T.indexOfDayKey('2026-12-14'); i <= T.indexOfDayKey('2027-01-05'); i++) {
    const wd = new Date(T.dayStartOfIndex(i) + 8 * 3600000).getUTCDay();
    const k = K(i);
    if (wd === 0 || wd === 6 || k === '2026-12-25' || (k >= '2026-12-28' && k <= '2026-12-30')) continue;
    n++;
  }
  const types = ['2026-12-19', '2026-12-25', '2026-12-29', '2027-01-07', '2027-01-09', '2026-12-15', '2026-12-13', '2027-01-11'].map(k => PM.dayType(p, T.indexOfDayKey(k)));
  return { ok: study === n && span.finalStart === T.indexOfDayKey('2027-01-06') && types.join() === 'rest,rest,paused,final,rest,study,before,after',
    detail: `學習日 ${study}（獨立計算 ${n}）；類型：${types.join('、')}` };
});

/* ---------------------------------------------------------------- U05 */
await check('U05', '日期邊界：閏年、跨月、跨年、不存在的日期、星期計算（臺灣時間）', async () => {
  const ok = PM.validKey('2028-02-29') && !PM.validKey('2027-02-29') && !PM.validKey('2026-13-01') && !PM.validKey('2026-11-31')
    && PM.addDays('2027-12-31', 1) === '2028-01-01' && PM.addDays('2028-02-28', 1) === '2028-02-29' && PM.addDays('2028-03-01', -1) === '2028-02-29'
    && PM.addDays('2027-01-31', 1) === '2027-02-01' && PM.weekdayOf(T.indexOfDayKey('2027-01-22')) === 5 && PM.weekdayOf(T.indexOfDayKey('2026-12-11')) === 5
    && PM.weekdayOf(T.indexOfDayKey('2028-02-29')) === 2;
  const p = mkPlan({ dates: { start: '2028-02-27', end: '2028-03-02', finalDays: 0, examDate: null, examId: null } });
  const span = PM.planSpan(p);
  return { ok: ok && span.total === 5, detail: `2028-02-27～03-02 共 ${span.total} 天（含 2/29）` };
});

/* ---------------------------------------------------------------- U06 */
await check('U06', '每日新學量＝今天開始時剩餘 ÷ 剩餘有效學習日（進位），受上限限制；沒有剩餘學習日時不會出現無限大或除以零', async () => {
  const p = mkPlan({ dates: { start: K(TODAY), end: K(TODAY + 29), finalDays: 0, examDate: null }, load: { newPerDay: 200, minutes: 240, reviewCap: 0 }, criteria: { years: [115] } });
  const st = PC.computeStatus(p, mkCtx());
  const exp = Math.ceil(p.senseIds.length / 30);
  const p2 = mkPlan({ dates: { start: K(TODAY - 10), end: K(TODAY - 1), finalDays: 0, examDate: null } });
  const st2 = PC.computeStatus(p2, mkCtx());
  const p3 = mkPlan({ dates: { start: K(TODAY), end: K(TODAY + 3), finalDays: 3 } });
  const st3 = PC.computeStatus(p3, mkCtx());
  const finite = o => JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? 'BAD' : v)).includes('BAD') === false;
  const ok = st.pace.newTarget === exp && st.pace.required === exp
    && st2.dates.daysToEnd === 0 && st2.dates.ended && st2.pace.learnDaysLeft === 0 && st2.warnings.some(w => w.key === 'ended')
    && st3.pace.learnDaysLeft === 1 && finite({ a: st.pace, b: st2.pace, c: st3.pace, d: st2.dates, e: st3.dates })
    && Object.values(st2.dates).every(v => typeof v !== 'number' || v >= 0 || v === st2.dates.examIdx);
  return { ok, detail: `115 年度 ${p.senseIds.length} 字義／30 天 → 每日 ${st.pace.newTarget}（預期 ${exp}）；已結束計畫 daysToEnd=${st2.dates.daysToEnd}；剩 1 個學習日 required=${st3.pace.required}` };
});

/* ---------------------------------------------------------------- U07 */
await check('U07', '不是單純相除：到期複習很多時，先保留複習時間，新字義依每日時間調降並提示（目標未縮小）', async () => {
  const p = mkPlan({ dates: { start: K(TODAY), end: K(TODAY + 59), finalDays: 0, examDate: null }, load: { newPerDay: 30, minutes: 15, reviewCap: 500 }, criteria: { kinds: 'all' } });
  const states = new Map();
  p.senseIds.slice(0, 150).forEach(sid => states.set(sid, M.replay(sid, data.senseToEntry.get(sid), [{ rating: 'good', at: NOW - 40 * DAY, logId: 'x' + sid }])));
  const logs = p.senseIds.slice(0, 150).map(sid => srsLog(sid, NOW - 40 * DAY));
  const st = PC.computeStatus(p, mkCtx({ states, logs }));
  const plain = Math.ceil(st.remaining0 / st.pace.learnDaysLeft);
  const note = st.pace.notes.find(n => n.key === 'budget');
  return { ok: st.review.availNow === 150 && note && st.pace.newTarget < plain && st.warnings.some(w => w.key === 'budget') && st.counts.total === p.senseIds.length,
    detail: `到期 ${st.review.availNow}；單純相除 ${plain} → 今天 ${st.pace.newTarget}（${note ? `${note.from}→${note.to}` : '無調整'}）；範圍仍為 ${st.counts.total}` };
});

/* ---------------------------------------------------------------- U08 */
await check('U08', '避免暴增：前一個學習日目標很低時，今天最多約 1.25 倍＋3；「維持原計畫」固定為上限', async () => {
  const p = mkPlan({ dates: { start: K(TODAY - 20), end: K(TODAY + 4), finalDays: 0, examDate: null }, load: { newPerDay: 60, minutes: 240 }, criteria: { years: [115] } });
  const st = PC.computeStatus(p, mkCtx({ prevTarget: 8 }));
  const lim = Math.ceil(8 * 1.25) + 3;
  const pf = PM.sanitizePlan({ ...p, rebalance: 'fixed', load: { ...p.load, newPerDay: 12 } });
  const stf = PC.computeStatus(pf, mkCtx({ prevTarget: 8 }));
  return { ok: st.pace.newTarget === lim && st.pace.notes.some(n => n.key === 'smooth') && st.warnings.some(w => w.key === 'smooth') && stf.pace.newTarget === 12,
    detail: `需要 ${st.pace.required}／天，平滑後 ${st.pace.newTarget}（上限 ${lim}）；固定量 ${stf.pace.newTarget}` };
});

/* ---------------------------------------------------------------- U09 */
await check('U09', '完成量去重：同一字義同一天只算一次、只歸入一個任務；重複紀錄 ID 不重複計算；未作答不算測驗', async () => {
  const p = mkPlan({ dates: { start: K(TODAY - 3), end: K(TODAY + 30), finalDays: 0, examDate: null }, criteria: { years: [115] }, tasks: { review: true, new: true, quiz: true, errors: true } });
  const [a, b, c, d] = p.senseIds;
  const t = NOW - 3600000;
  const logs = [fcLog(a, t), fcLog(a, t + 1000, { logId: 'dup-a' }), fcLog(a, t + 1000, { logId: 'dup-a' }), srsLog(a, t + 2000),
    srsLog(b, NOW - 5 * DAY), srsLog(b, t)];
  const rs = [qRes(c, NOW - 10 * DAY, 'wrong'), qRes(c, t, 'correct'), qRes(d, t, 'correct'), qRes(d, t + 5, 'unanswered', { resultId: 'u1' }), qRes(b, t + 9, 'correct')];
  const ctx = mkCtx({ logs, results: rs, now: NOW });
  const sc = PC.scopeCtx(p, ctx);
  const dd = PC.dayDone(p, sc, TODAY);
  const act = ctx.act;
  return { ok: dd.new.size === 1 && dd.new.has(a) && !dd.review.has(a) && dd.review.size === 1 && dd.review.has(b) && dd.errors.size === 1 && dd.errors.has(c)
      && dd.quiz === 2 && dd.quizAll === 3 && act.days.get(TODAY).fc.length === 2,
    detail: `新 ${[...dd.new]}；複習 ${[...dd.review]}；錯題 ${[...dd.errors]}；測驗 ${dd.quiz}（已作答 ${dd.quizAll}）；單字卡紀錄 ${act.days.get(TODAY).fc.length}（重複 ID 只算一次）` };
});

/* ---------------------------------------------------------------- U10 */
await check('U10', '休息日：不安排任務、不算缺席；到期複習順延到下一個學習日', async () => {
  const wd = PM.weekdayOf(TODAY);
  const p = mkPlan({ dates: { start: K(TODAY - 7), end: K(TODAY + 30), finalDays: 0, examDate: null }, load: { weekdays: [0, 1, 2, 3, 4, 5, 6].filter(x => x !== wd) }, criteria: { years: [115] } });
  const states = new Map();
  p.senseIds.slice(0, 10).forEach(sid => states.set(sid, M.replay(sid, data.senseToEntry.get(sid), [{ rating: 'good', at: NOW - 30 * DAY, logId: 'r' + sid }])));
  const st = PC.computeStatus(p, mkCtx({ states }));
  const tomorrow = st.projection.days[1];
  return { ok: st.type === 'rest' && st.totals.target === 0 && st.tasks.every(t => t.target === 0) && st.projection.days[0].backlog >= 10 && tomorrow.reviews >= 10,
    detail: `今天 ${st.type}，任務目標合計 ${st.totals.target}；順延 ${st.projection.days[0].backlog} 個複習到明天（明天 ${tomorrow.reviews}）` };
});

/* ---------------------------------------------------------------- U11 */
await check('U11', '暫停：暫停中不安排任務；暫停期間從有效學習日扣除，恢復後依剩餘學習日重算', async () => {
  const base = mkPlan({ dates: { start: K(TODAY), end: K(TODAY + 19), finalDays: 0, examDate: null }, load: { newPerDay: 200, minutes: 240 }, criteria: { years: [115] } });
  const paused = PM.sanitizePlan({ ...base, status: 'paused', load: { ...base.load, pauses: [{ from: K(TODAY), to: null, auto: true }] } });
  const sp = PC.computeStatus(paused, mkCtx());
  const resumed = PM.sanitizePlan({ ...base, load: { ...base.load, pauses: [{ from: K(TODAY + 1), to: K(TODAY + 4), auto: false }] } });
  const sr = PC.computeStatus(resumed, mkCtx());
  const s0 = PC.computeStatus(base, mkCtx());
  return { ok: sp.type === 'paused' && sp.totals.target === 0 && sp.warnings.some(w => w.key === 'paused') && sr.pace.learnDaysLeft === s0.pace.learnDaysLeft - 4 && sr.pace.newTarget >= s0.pace.newTarget,
    detail: `暫停中目標 ${sp.totals.target}；原本 ${s0.pace.learnDaysLeft} 個學習日／每日 ${s0.pace.newTarget}，加入 4 天暫停後 ${sr.pace.learnDaysLeft} 日／每日 ${sr.pace.newTarget}` };
});

/* ---------------------------------------------------------------- U12 */
await check('U12', '考前總複習：預設不加新字義，安排重點清單（原題、曾答錯、反覆遺忘…）；已熟練且無其他原因不列入', async () => {
  const p = mkPlan({ dates: { start: K(TODAY - 20), end: K(TODAY + 2), finalDays: 5, examDate: null } });
  const learned = p.senseIds.slice(0, 40);
  const logs = learned.map((sid, i) => fcLog(sid, NOW - 15 * DAY + i));
  const recs = learned.map((sid, i) => ({ id: sid, level: i < 5 ? 4 : 2, firstStudiedAt: NOW - 15 * DAY, lastStudiedAt: NOW - 15 * DAY }));
  const rs = [qRes(learned[6], NOW - 9 * DAY, 'wrong')];
  const ctx = mkCtx({ logs, recs, results: rs, leech: new Set([learned[7]]) });
  const st = PC.computeStatus(p, ctx);
  const fin = st.tasks.find(t => t.key === 'final');
  const cands = PC.finalCandidates(p, st.sc, ctx);
  const c6 = cands.find(c => c.sid === learned[6]);
  const p2 = PM.sanitizePlan({ ...p, finalAllowNew: true });
  const st2 = PC.computeStatus(p2, ctx);
  return { ok: st.type === 'final' && st.tasks.find(t => t.key === 'new').target === 0 && fin && fin.target > 0 && c6 && c6.why.includes('曾答錯')
      && cands.find(c => c.sid === learned[7]).why.includes('反覆遺忘') && st2.tasks.find(t => t.key === 'new').target > 0,
    detail: `今天 ${st.type}；新字義 ${st.tasks.find(t => t.key === 'new').target}；重點 ${fin && fin.target}／候選 ${cands.length}；允許新字義後 ${st2.tasks.find(t => t.key === 'new').target}` };
});

/* ---------------------------------------------------------------- U13 */
await check('U13', '加強型目標：計畫開始前學過的字義，要在計畫期間重新練習才算完成本計畫的一輪', async () => {
  const ids = data.entries.slice(10, 16).flatMap(e => e.senses.map(s => s.senseId)).slice(0, 6);
  const p = PM.sanitizePlan({ ...PM.goalDefaults('weak', TODAY, null), id: 'PWEAKTEST1', senseIds: ids, dates: { start: K(TODAY - 2), end: K(TODAY + 10), finalDays: 0 }, createdAt: NOW, updatedAt: NOW });
  const logs = ids.map(sid => fcLog(sid, NOW - 20 * DAY)).concat([fcLog(ids[0], NOW - DAY), srsLog(ids[1], NOW - 1800000, { practice: true })]);
  const recs = ids.map(sid => ({ id: sid, level: 1, firstStudiedAt: NOW - 20 * DAY, lastStudiedAt: NOW - 20 * DAY }));
  const st = PC.computeStatus(p, mkCtx({ logs, recs }));
  return { ok: p.basis === 'plan' && st.counts.roundDone === 2 && st.counts.remaining === 4 && st.done.new.size === 1,
    detail: `basis=${p.basis}；本計畫已練習 ${st.counts.roundDone}／${st.counts.total}；今天 ${st.done.new.size}` };
});

/* ---------------------------------------------------------------- U14 */
await check('U14', '進度階梯互斥且加總等於範圍字義數；完成第一輪不等於熟練', async () => {
  const p = mkPlan({ criteria: { years: [115] } });
  const ids = p.senseIds;
  const logs = ids.slice(0, 30).map(sid => fcLog(sid, NOW - 3 * DAY));
  const recs = ids.slice(0, 30).map((sid, i) => ({ id: sid, level: i < 5 ? 4 : i < 12 ? 3 : 1, firstStudiedAt: NOW - 3 * DAY, lastStudiedAt: NOW - 3 * DAY }));
  const rs = [qRes(ids[40], NOW - DAY, 'correct')];
  const st = PC.computeStatus(p, mkCtx({ logs, recs, results: rs }));
  const c = st.counts;
  const sum = c.mastered + c.familiar + c.round + c.touched + c.untouched;
  return { ok: sum === c.total && c.mastered === 5 && c.familiar === 7 && c.round === 18 && c.touched === 1 && c.roundDone === 30,
    detail: `熟練 ${c.mastered}＋大致 ${c.familiar}＋一輪 ${c.round}＋接觸 ${c.touched}＋未開始 ${c.untouched}＝${sum}／${c.total}` };
});

/* ---------------------------------------------------------------- U15 */
await check('U15', '計畫紀錄正規化：拒絕不合格的 ID／日期，數值限制在範圍內，考前天數小於計畫天數', async () => {
  const good = mkPlan();
  const bad1 = PM.sanitizePlan({ ...good, id: 'bad id' });
  const bad2 = PM.sanitizePlan({ ...good, dates: { ...good.dates, end: '2026-01-01' } });
  const bad3 = PM.sanitizePlan({ ...good, dates: { ...good.dates, start: '2026-02-30' } });
  const c = PM.sanitizePlan({ ...good, load: { ...good.load, newPerDay: 99999, minutes: -5, weekdays: [] }, dates: { start: '2027-01-01', end: '2027-01-03', finalDays: 30 }, senseIds: good.senseIds.concat(['<script>', 'R999-9999-Z']) });
  return { ok: !bad1 && !bad2 && !bad3 && c.load.newPerDay === 200 && c.load.minutes === 5 && c.load.weekdays.length === 7 && c.dates.finalDays === 2 && c.senseIds.length === good.senseIds.length,
    detail: `newPerDay=${c.load.newPerDay}，minutes=${c.load.minutes}，finalDays=${c.dates.finalDays}，senseIds=${c.senseIds.length}` };
});

/* ---------------------------------------------------------------- U16 */
await check('U16', '預估：時間足夠時如期完成；不足時標示可能無法如期完成並提供選項，不建議超過學測日期的完成日；不會自行縮小範圍', async () => {
  const ok1 = mkPlan({ dates: { start: K(TODAY), end: K(TODAY + 89), finalDays: 0, examDate: null }, load: { newPerDay: 30, minutes: 120 } });
  const s1 = PC.computeStatus(ok1, mkCtx());
  const tight = mkPlan({ load: { newPerDay: 10, minutes: 15 } });
  const s2 = PC.computeStatus(tight, mkCtx());
  const w = s2.warnings.find(x => x.key === 'behind');
  const acts = w ? w.actions.map(a => a.act) : [];
  const setEnd = w && w.actions.find(a => a.act === 'set-end');
  return { ok: s1.projection.onTrack && !s1.warnings.some(x => x.key === 'behind') && w && /可能無法如期完成/.test(w.text) && acts.includes('set-cap') && acts.includes('set-final')
      && (!setEnd || setEnd.value < '2027-01-22') && s2.counts.total === tight.senseIds.length,
    detail: `寬鬆計畫預計 ${K(s1.projection.projectedFinish)}；緊湊計畫預計 ${K(s2.projection.projectedFinish)}，選項：${w ? w.actions.map(a => a.label).join('／') : '—'}` };
});

/* ---------------------------------------------------------------- U17 */
await check('U17', '預估模擬沒有負數或 NaN；每天時間、複習量、新字義皆為有限的非負數', async () => {
  const plans = [mkPlan(), mkPlan({ dates: { start: K(TODAY), end: K(TODAY), finalDays: 0, examDate: null } }), mkPlan({ load: { weekdays: [6] } }), mkPlan({ dates: { start: K(TODAY + 30), end: K(TODAY + 40), finalDays: 2, examDate: null } })];
  let bad = 0, rows = 0;
  plans.forEach(p => {
    const st = PC.computeStatus(p, mkCtx());
    st.projection.days.forEach(r => { rows++; ['new', 'reviews', 'backlog', 'minutes', 'quiz', 'final'].forEach(k => { if (!Number.isFinite(r[k]) || r[k] < 0) bad++; }); });
    st.tasks.forEach(t => { if (!Number.isFinite(t.target) || t.target < 0 || !Number.isFinite(t.estMin)) bad++; });
    if (st.dates.daysToEnd < 0 || st.dates.daysToStart < 0) bad++;
  });
  return { ok: bad === 0 && rows > 0, detail: `檢查 ${rows} 天的預估，異常 ${bad}` };
});

/* ---------------------------------------------------------------- U18 */
await check('U18', '時間估算：紀錄不足用初始估算值；累積後依實際速度逐步調整；單次超過 2 分鐘以 2 分鐘計（排除離開時間）', async () => {
  const t0 = PC.estimateTimes(A.buildActivity({}));
  const ids = data.entries.slice(0, 60).map(e => e.senses[0].senseId);
  const logs = ids.map((sid, i) => fcLog(sid, NOW - DAY + i * 1000, { elapsedMs: i === 0 ? 30 * 60000 : 4000 }));
  const act = A.buildActivity({ logs });
  const t1 = PC.estimateTimes(act);
  const maxMs = Math.max(...act.days.get(TODAY - 1).fc.map(v => v.ms));
  return { ok: !t0.new.personal && t0.new.sec === PC.DEFAULT_SEC.new && t1.new.personal && t1.new.sec < PC.DEFAULT_SEC.new && maxMs === A.TIME_CAP_MS,
    detail: `初始 ${t0.new.sec} 秒；60 筆（每筆 4 秒）後 ${t1.new.sec} 秒；30 分鐘的紀錄以 ${maxMs / 1000} 秒計` };
});

/* ---------------------------------------------------------------- U19 */
await check('U19', '每日快照合併：過去的目標以最早定下的為準、完成量取較大值（不累加）；今天以較新的為準；格式不符的拒絕', async () => {
  const mk = (day, target, done, at, extra = {}) => PS.sanitizeDay({ key: `planDay:PABCDEF1:${day}`, planId: 'PABCDEF1', day, tasks: [{ key: 'new', target, done }], createdAt: at, updatedAt: at, ...extra });
  const a = mk('2026-12-10', 20, 5, 100), b = mk('2026-12-10', 25, 12, 200);
  const m = PS.mergeDay(a, b);
  const m2 = PS.mergeDay(m, b);
  const t = PS.mergeDay(mk('2026-12-11', 20, 3, 100), mk('2026-12-11', 18, 4, 300), { isToday: true });
  const bad = PS.sanitizeDay({ key: 'planDay:PABCDEF1:2026-12-10', planId: 'POTHER12', day: '2026-12-10' });
  const neg = mk('2026-12-09', -5, -2, 1);
  return { ok: m.tasks[0].target === 20 && m.tasks[0].done === 12 && m2.tasks[0].done === 12 && t.tasks[0].target === 18 && bad === null && neg.tasks[0].target === 0 && neg.tasks[0].id === 'PABCDEF1:2026-12-09:new',
    detail: `過去：目標 ${m.tasks[0].target}、完成 ${m.tasks[0].done}（再合併 ${m2.tasks[0].done}）；今天目標 ${t.tasks[0].target}` };
});

/* ---------------------------------------------------------------- U20 */
await check('U20', '備份解析：沒有 planner 欄位視為舊版（保留目前計畫）；不合格的計畫與快照會略過並計數', async () => {
  const none = PS.parsePlanner(undefined);
  const good = mkPlan();
  const p = PS.parsePlanner({ version: 1, plans: [good, { id: 'x' }, { ...good, id: 'PZZZZZZ9', dates: { start: 'bad' } }], days: [{ key: 'nope' }], settings: { primaryId: good.id, reminders: false } });
  return { ok: none.present === false && p.present && p.plans.length === 1 && p.invalid === 3 && p.settings.primaryId === good.id && p.settings.reminders === false,
    detail: `舊版：present=${none.present}；有效計畫 ${p.plans.length}、略過 ${p.invalid}` };
});

/* ---------------------------------------------------------------- U21 */
await check('U21', '完成報告：熟悉度變化與基準比較；測驗正確率分「計畫前／計畫期間」，與自評分開', async () => {
  const p0 = mkPlan({ dates: { start: K(TODAY - 10), end: K(TODAY + 10), finalDays: 0, examDate: null }, criteria: { years: [115] } });
  const ids = p0.senseIds;
  const p = PM.sanitizePlan({ ...p0, baseline: PM.baselineOf(ids, sid => (sid === ids[0] ? 1 : sid === ids[1] ? 3 : 0), NOW - 10 * DAY) });
  const recs = [{ id: ids[0], level: 3, firstStudiedAt: NOW - 5 * DAY, lastStudiedAt: NOW - 5 * DAY }, { id: ids[1], level: 2, firstStudiedAt: NOW - 30 * DAY, lastStudiedAt: NOW - 2 * DAY }];
  const rs = [qRes(ids[2], NOW - 20 * DAY, 'wrong'), qRes(ids[3], NOW - 20 * DAY, 'correct'), qRes(ids[2], NOW - 2 * DAY, 'correct'), qRes(ids[4], NOW - DAY, 'correct')];
  const ctx = mkCtx({ recs, results: rs });
  const st = PC.computeStatus(p, ctx);
  const r = INS.planReport(p, st, { ...ctx, results: rs, logs: [], activeErrors: new Set() });
  const md = INS.reportMarkdown(r, sid => sid);
  return { ok: r.levels.up === 1 && r.levels.down === 1 && r.quiz.before === 0.5 && r.quiz.during === 1 && r.errors.before === 1 && r.errors.improved === 1 && /測驗答對不代表已熟練/.test(md),
    detail: `進步 ${r.levels.up}、退步 ${r.levels.down}；正確率 ${r.quiz.before} → ${r.quiz.during}；錯題改善 ${r.errors.improved}/${r.errors.before}` };
});

/* ---------------------------------------------------------------- U22 */
await check('U22', '弱點清單：依真實紀錄與規則；熟悉度與測驗不一致需自評 3 以上；已熟練但近期下降', async () => {
  const ids = data.entries.slice(0, 5).map(e => e.senses[0].senseId);
  const lv = new Map([[ids[0], 4], [ids[1], 3], [ids[2], 1]]);
  const rs = [qRes(ids[1], NOW - 2 * DAY, 'wrong'), qRes(ids[1], NOW - 3 * DAY, 'wrong', { resultId: 'w2' }), qRes(ids[2], NOW - 20 * DAY, 'wrong')];
  const logs = [srsLog(ids[0], NOW - 3 * DAY, { rating: 'again' })];
  const L = Object.fromEntries(INS.weakLists({ data, now: NOW, logs, results: rs, level: sid => lv.get(sid) || 0, leech: new Set([ids[3]]), improved: () => false }).map(l => [l.key, l.senseIds]));
  return { ok: L['recent-wrong'].includes(ids[1]) && !L['recent-wrong'].includes(ids[2]) && L['frequent-wrong'].includes(ids[1]) && L.mismatch.includes(ids[1]) && !L.mismatch.includes(ids[2])
      && L.decline.includes(ids[0]) && L.leech.includes(ids[3]) && INS.WEAK_LISTS.every(l => l.rule && l.title),
    detail: `最近答錯 ${L['recent-wrong'].length}、最常答錯 ${L['frequent-wrong'].length}、不一致 ${L.mismatch.length}、下降 ${L.decline.length}、反覆遺忘 ${L.leech.length}` };
});

/* ---------------------------------------------------------------- U23 */
await check('U23', '備份格式 v4 以上（Phase 7 起 v5、app.phase 7）；可匯入 1～4 版，拒絕未知的更新版本', async () => {
  const ex = store.exportData(data.datasetInfo, {});
  const v = n => store.parseImport({ format: store.EXPORT_FORMAT, formatVersion: n, entries: [], senses: [] }).ok;
  return { ok: store.EXPORT_FORMAT_VERSION >= 4 && ex.formatVersion === store.EXPORT_FORMAT_VERSION && ex.app.phase >= 6 && v(1) && v(2) && v(3) && v(4) && !v(store.EXPORT_FORMAT_VERSION + 1),
    detail: `formatVersion=${ex.formatVersion}，phase=${ex.app.phase}；v1～v4 可匯入，v${store.EXPORT_FORMAT_VERSION + 1} 拒絕` };
});

/* ---------------------------------------------------------------- U24 */
await check('U24', '計算不會修改 FSRS 排程：模擬複習負擔前後，每個字義的排程完全相同', async () => {
  const p = mkPlan();
  const states = new Map();
  p.senseIds.slice(0, 80).forEach((sid, i) => states.set(sid, M.replay(sid, data.senseToEntry.get(sid), [{ rating: i % 3 ? 'good' : 'hard', at: NOW - (i % 20 + 1) * DAY, logId: 'z' + sid }])));
  const before = JSON.stringify([...states.entries()]);
  PC.computeStatus(p, mkCtx({ states }));
  PC.scheduledLoad(p.senseIds, sid => states.get(sid) || null, NOW, TODAY + 400);
  const after = JSON.stringify([...states.entries()]);
  return { ok: before === after, detail: `${states.size} 個字義的排程在計算前後${before === after ? '相同' : '不同'}` };
});

/* ---------------------------------------------------------------- U25 */
await check('U25', '日界為臺北午夜；字庫與原始 111～115 HTML 與 main 分支逐位元組相同', async () => {
  const tz = T.dayKey(Date.UTC(2026, 11, 31, 15, 59)) === '2026-12-31' && T.dayKey(Date.UTC(2026, 11, 31, 16, 0)) === '2027-01-01';
  const sha = buf => createHash('sha256').update(buf).digest('hex');
  const git = spawnSync('git', ['-C', repo, 'rev-parse', '--verify', 'origin/main'], { encoding: 'utf8' });
  if (git.status !== 0) return { ok: tz, detail: '略過 git 比對（沒有 origin/main）' };
  const files = ['111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html', 'lab/data/lexicon.json'];
  const diff = files.filter(f => {
    const mainBuf = spawnSync('git', ['-C', repo, 'show', `origin/main:${f}`], { maxBuffer: 1 << 28 }).stdout;
    const cur = readFileSync(resolve(repo, f));
    return sha(mainBuf) !== sha(cur);
  });
  return { ok: tz && diff.length === 0 && existsSync(lexPath), detail: `臺北午夜換日：${tz}；與 main 不同的檔案：${diff.length ? diff.join('、') : '無'}；lexicon sha256 ${sha(lexRaw).slice(0, 12)}…` };
});

/* ---------------------------------------------------------------- U26 */
await check('U26', '目標日期已過、提前完成、計畫尚未開始：倒數不為負、提示正確、不安排任務', async () => {
  const future = mkPlan({ dates: { start: K(TODAY + 5), end: K(TODAY + 20), finalDays: 0, examDate: null } });
  const sf = PC.computeStatus(future, mkCtx());
  const ids = data.entries.slice(0, 3).map(e => e.senses[0].senseId);
  const done = PM.sanitizePlan({ ...mkPlan({ dates: { start: K(TODAY - 5), end: K(TODAY + 20), finalDays: 0, examDate: null } }), senseIds: ids });
  const sd = PC.computeStatus(done, mkCtx({ logs: ids.map(sid => fcLog(sid, NOW - 2 * DAY)) }));
  const past = mkPlan({ dates: { start: K(TODAY - 30), end: K(TODAY - 3), finalDays: 0, examDate: '2026-12-01' } });
  const sp = PC.computeStatus(past, mkCtx());
  return { ok: sf.type === 'before' && sf.totals.target === 0 && sf.dates.daysToStart === 5 && sf.warnings.some(w => w.key === 'not-started')
      && sd.counts.remaining === 0 && sd.warnings.some(w => w.key === 'round-done') && sd.tasks.find(t => t.key === 'new').target === 0
      && sp.dates.daysToEnd === 0 && sp.dates.daysToExam === null && sp.dates.examPassed,
    detail: `未開始：${sf.type}，${sf.dates.daysToStart} 天後；提前完成：剩 ${sd.counts.remaining}；已過期：daysToEnd=${sp.dates.daysToEnd}、考試倒數=${sp.dates.daysToExam}` };
});

/* ---------------------------------------------------------------- U27 */
await check('U27', '新使用者：沒有任何紀錄時從零開始，進度、完成量、時間都是 0，不產生假數據', async () => {
  const p = mkPlan();
  const st = PC.computeStatus(p, mkCtx());
  const r = INS.planReport(p, st, { ...mkCtx(), results: [], logs: [], activeErrors: new Set() });
  const L = INS.weakLists({ data, now: NOW, logs: [], results: [], level: () => 0, leech: new Set(), improved: () => false });
  return { ok: st.counts.roundDone === 0 && st.done.ms === 0 && st.totals.done === 0 && r.studyDays === 0 && r.activeMinutes === 0 && r.quiz.before === null
      && L.filter(l => l.key !== 'highfreq').every(l => l.senseIds.length === 0),
    detail: `完成一輪 ${st.counts.roundDone}、今日完成 ${st.totals.done}、學習天數 ${r.studyDays}；弱點清單（高頻未掌握除外）皆為 0` };
});

/* ------------------------------------------------------------------- */
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
