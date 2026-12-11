/* ==========================================================================
   Phase 4 單元測試：智慧間隔複習（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase4.mjs [lab/data/lexicon.json]
   範圍：FSRS 套件與參數、四級評價、新字義／重新學習、字義獨立、原題／延伸隔離、熟悉度轉換表、
         曾熟練再遺忘、每日上限、逾期、分鐘級與跨日、臺灣時區（與 Intl 逐日比對，含閏年與跨年）、
         7／30 天預測、遷移（單字卡紀錄轉換規則）、匯入合併去重、復原＝重建、裝置時間倒退、
         優先順序、14 個智慧清單、考前衝刺不改長期排程、進度資料驗證、作答紀錄驗證、設定與預設模式、Phase 5 預留介面。
   所有時間都以參數傳入（可控制的時間），不需要等待；預期值由 lexicon.json 與規則獨立計算。
   ========================================================================== */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);

const F = await mod('js/srs/fsrs.js');
const M = await mod('js/srs/model.js');
const T = await mod('js/srs/time.js');
const SS = await mod('js/srs/session.js');
const SET = await mod('js/srs/settings.js');
const EV = await mod('js/srs/evidence.js');
const { cleanLog } = await mod('js/reviewlog.js');
const { buildData } = await mod('js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
const MIN = 60000, HOUR = 3600000, DAY = 86400000;

const results = [];
function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}

/* 共用：臺灣時間 2026-12-11 09:00 */
const tw = (y, m, d, hh = 0, mm = 0) => Date.UTC(y, m - 1, d, hh - 8, mm);
const T0 = tw(2026, 12, 11, 9, 0);
const ORIG = data.entries.flatMap(e => e.senses).filter(s => s.kind === 'original');
const SID = ORIG[0].senseId;
const ev = (at, rating, i = 0, extra = {}) => ({ at, rating, logId: `L${at}-${i}`, seed: false, levelBefore: null, ...extra });
/* 讓一個字義進入長期複習：新字義 Good → 10 分鐘後 Good */
function reviewState(sid, at = T0) {
  return M.replay(sid, data.senseToEntry.get(sid), [ev(at, 'good', 1), ev(at + 10 * MIN, 'good', 2)]);
}
function makeCtx(now, states, opts = {}) {
  const forget = M.forgetStats(opts.logs || [], now);
  return {
    data, now,
    state: sid => states.get(sid) || null,
    level: sid => (opts.levels && opts.levels.get(sid)) || 0,
    fav: () => false,
    forget: sid => forget.get(sid) || null,
    lastActivity: sid => { const s = states.get(sid); return s ? s.lastReviewAt : null; },
    entryOf: sid => data.senseToEntry.get(sid),
    inScope: opts.inScope || (() => true),
  };
}
const SETTINGS = { ...SET.DEFAULTS };

/* ---------------------------- 1. 套件與參數 ---------------------------- */
check('S01', '演算法：ts-fsrs 5.4.2 本地檔案、MIT 授權、雜湊值相符、無外部載入；參數固定', () => {
  const dir = resolve(lab, 'vendor/ts-fsrs-5.4.2');
  const sha = f => createHash('sha256').update(readFileSync(resolve(dir, f))).digest('hex');
  const want = {
    'index.mjs': 'ad4a4b3b7e259fcbf02764454c8f9db4ea3bf5aae2f473198129ecb7728f1a19',
    LICENSE: '8b83a73dd2894ff553d6de6113064b3ad9dfad3f839837b61f3b183881131d01',
    'package.json': '69a263f71ac532649957480fbd125b4eb4a9ed80716ccf1d567abfa0c605c651',
  };
  const bad = Object.keys(want).filter(f => sha(f) !== want[f]);
  const pkg = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'));
  const lic = readFileSync(resolve(dir, 'LICENSE'), 'utf8');
  const src = readFileSync(resolve(dir, 'index.mjs'), 'utf8');
  const imports = (src.match(/^\s*import\s/mg) || []).length + (src.match(/import\(\s*['"]https?:/g) || []).length;
  const info = F.libraryInfo();
  const p = F.PARAMS;
  const ok = !bad.length && pkg.version === '5.4.2' && pkg.license === 'MIT' && /MIT License/.test(lic) && imports === 0
    && info.libraryVersion === '5.4.2' && p.request_retention === 0.9 && p.maximum_interval === 365 && p.enable_fuzz === true
    && p.enable_short_term === true && p.learning_steps.join() === '1m,10m' && p.relearning_steps.join() === '10m' && Object.isFrozen(p)
    && F.ALGO_ID === 'fsrs@ts-fsrs-5.4.2';
  return { ok, detail: `雜湊 ${bad.length ? '不符：' + bad.join(',') : '3 檔相符'}；package ${pkg.version}／${pkg.license}；外部 import ${imports}；${info.fsrsVersion}；保留率 ${p.request_retention}、最長 ${p.maximum_interval} 天、學習步驟 ${p.learning_steps}、重新學習 ${p.relearning_steps}` };
});

/* ---------------------------- 2. 四級評價 ---------------------------- */
check('S02', '四級評價：間隔 Again < Hard < Good < Easy；預覽時間＝實際評價結果（新字義與複習中各驗證）', () => {
  const out = [];
  let ok = true;
  const st = reviewState(SID);
  for (const [label, mem, now] of [['新字義', null, T0], ['複習中', st.mem, st.due + 2 * HOUR]]) {
    const pv = F.preview(mem, SID, now);
    const iv = M.RATINGS.map(r => pv[r].ivl);
    if (!(iv[0] < iv[1] && iv[1] < iv[2] && iv[2] < iv[3])) ok = false;
    M.RATINGS.forEach(r => { const rv = F.review(mem, SID, r, now); if (rv.mem.due !== pv[r].mem.due || rv.ivl !== pv[r].ivl) ok = false; });
    out.push(`${label}：${M.RATINGS.map((r, i) => `${r} ${T.fmtInterval(iv[i])}`).join('、')}`);
  }
  return { ok, detail: out.join('；') };
});

check('S03', '新字義第一次學習：Again 1 分鐘、Hard 6 分鐘、Good 10 分鐘（學習中）、Easy 直接進入長期複習', () => {
  const r = k => F.review(null, SID, k, T0);
  const a = r('again'), h = r('hard'), g = r('good'), e = r('easy');
  const ok = a.ivl === MIN && h.ivl === 6 * MIN && g.ivl === 10 * MIN && a.mem.st === F.STATE.LEARNING && g.mem.st === F.STATE.LEARNING
    && e.mem.st === F.STATE.REVIEW && e.ivl >= DAY;
  const s2 = M.replay(SID, 'E', [ev(T0, 'good'), ev(T0 + 10 * MIN, 'good', 2)]);
  return { ok: ok && s2.status === 'review' && s2.intervalDays >= 1,
    detail: `Again ${a.ivl / MIN} 分、Hard ${h.ivl / MIN} 分、Good ${g.ivl / MIN} 分、Easy ${T.fmtInterval(e.ivl)}；Good→10 分鐘後 Good＝${s2.status}，間隔 ${s2.intervalDays} 天` };
});

check('S04', '重新學習：複習中忘記 → 重新學習（10 分鐘）、遺忘次數＋1，之後 Good 回到長期複習', () => {
  const st = reviewState(SID);
  const t1 = st.due + HOUR;
  const a = M.applyReview(st, SID, 'E', 'again', t1, 3).state;
  const b = M.applyReview(a, SID, 'E', 'good', t1 + 10 * MIN, 1).state;
  const ok = a.status === 'relearning' && a.lapses === st.lapses + 1 && a.due - t1 === 10 * MIN && a.failures === 1 && a.streak === 0
    && b.status === 'review' && b.streak === 1 && b.mem.s < st.mem.s * 3;
  return { ok, detail: `忘記後 ${a.status}（${(a.due - t1) / MIN} 分鐘、lapses ${a.lapses}）→ Good 後 ${b.status}（下次 ${T.fmtInterval(b.due - (t1 + 10 * MIN))}）` };
});

/* ---------------------------- 3. 每個字義獨立 ---------------------------- */
check('S05', '每個字義獨立排程：同一詞條的字義互不影響；重播結果可重現；欄位齊全', () => {
  const e = data.entries.find(x => x.senses.length >= 3);
  const [a, b] = e.senses;
  const sa = M.replay(a.senseId, e.entryId, [ev(T0, 'good'), ev(T0 + 10 * MIN, 'good', 2), ev(T0 + 5 * DAY, 'again', 3)]);
  const sb = M.replay(b.senseId, e.entryId, [ev(T0, 'easy')]);
  const sa2 = M.replay(a.senseId, e.entryId, [ev(T0, 'good'), ev(T0 + 10 * MIN, 'good', 2), ev(T0 + 5 * DAY, 'again', 3)]);
  const fields = ['senseId', 'entryId', 'firstReviewAt', 'lastReviewAt', 'due', 'intervalDays', 'reviews', 'successes', 'failures', 'lapses', 'streak', 'lastRating', 'status', 'algo', 'paramsId', 'mem'];
  const memF = ['s', 'd', 'due', 'reps', 'lapses', 'st', 'lr'];
  const missing = fields.filter(k => !(k in sa)).concat(memF.filter(k => !(k in sa.mem)).map(k => 'mem.' + k));
  const ok = sa.senseId !== sb.senseId && sa.status === 'relearning' && sb.status === 'review' && M.sameState(sa, sa2) && !missing.length
    && sa.reviews === 3 && sb.reviews === 1;
  return { ok, detail: `${e.headword}：${a.senseId}＝${sa.status}（${sa.reviews} 次）、${b.senseId}＝${sb.status}（${sb.reviews} 次）；缺少欄位 ${missing.length ? missing.join(',') : '無'}` };
});

check('S06', '原題／延伸隔離：「學測原題字義」清單只含原題義；不納入延伸字義時每日任務只排原題義', () => {
  const ctx = makeCtx(T0, new Map(), { inScope: s => s.kind === 'original' });
  const orig = M.listMembers('original', makeCtx(T0, new Map()));
  const plan = M.buildToday(ctx, { ...SETTINGS, newPerDay: 200 }, { newDone: 0, reviewDone: 0 });
  const extInPlan = plan.order.filter(sid => data.senseById.get(sid).kind !== 'original').length;
  const ok = orig.length === 941 && orig.every(sid => data.senseById.get(sid).kind === 'original') && extInPlan === 0 && plan.order.length === 200;
  return { ok, detail: `原題清單 ${orig.length} 個字義；只排原題時今日 ${plan.order.length} 張中延伸字義 ${extInPlan} 張` };
});

/* ---------------------------- 4. 熟悉度轉換 ---------------------------- */
check('S07', '熟悉度轉換表（4 種評價 × 5 級）＋已熟練規範＋自動升級條件', () => {
  const want = {
    again: [1, 1, 1, 1, 1],
    hard: [2, 2, 2, 3, 3],
    good: [3, 3, 3, 3, 4],
    easy: [3, 3, 3, 3, 4],
  };
  const bad = [];
  Object.keys(want).forEach(r => want[r].forEach((w, lv) => { const g = M.levelAfter(r, lv, { streak: 1, stability: 5, status: 'review' }); if (g !== w) bad.push(`${r}@${lv}=${g}≠${w}`); }));
  const promote = M.levelAfter('good', 3, { streak: 3, stability: 21, status: 'review' });
  const noPromote = [M.levelAfter('good', 3, { streak: 2, stability: 30, status: 'review' }), M.levelAfter('easy', 3, { streak: 5, stability: 20, status: 'review' }), M.levelAfter('good', 3, { streak: 5, stability: 30, status: 'relearning' })];
  const once = M.levelAfter('easy', 0, { streak: 1, stability: 400, status: 'review' });
  const ok = !bad.length && promote === 4 && noPromote.every(x => x === 3) && once === 3;
  return { ok, detail: `表格 ${bad.length ? '錯誤 ' + bad.join(' ') : '20 格正確'}；升級（連續 3 次、穩定度 21 天、複習中）＝${promote}；條件不足＝${noPromote.join('/')}；第一次 Easy 不直接升為已熟練＝${once}` };
});

check('S08', '曾熟練再遺忘：記憶穩定度達 21 天或熟悉度已熟練時忘記 → 標記並出現在「曾經熟練但再次遺忘」清單', () => {
  let st = reviewState(SID);
  let t = st.due;
  for (let i = 0; i < 6 && st.mem.s < 21; i++) { st = M.applyReview(st, SID, 'E', 'good', t, 3).state; t = st.due; }
  const peak = st.mem.s;
  const forgot = M.applyReview(st, SID, 'E', 'again', t, 3).state;
  const sid2 = ORIG[1].senseId;
  const st2 = M.applyReview(reviewState(sid2), sid2, 'E', 'again', T0 + 3 * DAY, 4).state;
  const states = new Map([[SID, forgot], [sid2, st2]]);
  const list = M.listMembers('relapsed', makeCtx(t, states));
  const fs = M.forgetStats([{ senseId: 'R111-0001-O', rating: 'again', at: T0, levelBefore: 4 }], T0);
  const ok = peak >= 21 && forgot.relapsed && st2.relapsed && list.includes(SID) && list.includes(sid2) && fs.get('R111-0001-O').relapsed;
  return { ok, detail: `穩定度 ${peak.toFixed(1)} 天後忘記：relapsed=${forgot.relapsed}；熟悉度 4 時忘記：${st2.relapsed}；清單 ${list.length} 個` };
});

/* ---------------------------- 5. 每日上限與逾期 ---------------------------- */
function bulkReview(n, dueAt) {
  const states = new Map();
  ORIG.slice(0, n).forEach((s, i) => {
    const st = reviewState(s.senseId, dueAt - 20 * DAY - i * MIN);
    st.due = dueAt; st.mem = { ...st.mem, due: dueAt };
    states.set(s.senseId, st);
  });
  return states;
}
check('S09', '每日上限：複習上限、新字義上限（扣除今天已學）、暫停新字義、關閉自動加入、超過上限的保留到明天', () => {
  const states = bulkReview(60, T0 - HOUR);
  const c = makeCtx(T0, states);
  const p1 = M.buildToday(c, { ...SETTINGS, reviewsPerDay: 20, newPerDay: 15 }, { newDone: 5, reviewDone: 0 });
  const p2 = M.buildToday(c, { ...SETTINGS, reviewsPerDay: 20, newPerDay: 15 }, { newDone: 0, reviewDone: 15 });
  const p3 = M.buildToday(c, { ...SETTINGS, reviewsPerDay: 0, pauseNewDay: T.dayIndex(T0) }, { newDone: 0, reviewDone: 0 });
  const p4 = M.buildToday(c, { ...SETTINGS, autoNew: false }, { newDone: 0, reviewDone: 0 });
  const tomorrow = M.buildToday(makeCtx(T0 + DAY, states), { ...SETTINGS, reviewsPerDay: 20 }, { newDone: 0, reviewDone: 0 });
  const ok = p1.counts.review === 20 && p1.counts.overLimit === 40 && p1.counts.fresh === 10 && p2.counts.review === 5 && p2.counts.fresh === 15
    && p3.counts.review === 60 && p3.counts.fresh === 0 && p3.counts.newPaused && p4.counts.fresh === 0 && tomorrow.counts.review === 20 && tomorrow.counts.overLimit === 40;
  return { ok, detail: `上限 20：今天 ${p1.counts.review}＋保留 ${p1.counts.overLimit}；新字義 15－已學 5＝${p1.counts.fresh}；已複習 15 後剩 ${p2.counts.review}；不限＝${p3.counts.review}、暫停新字義＝${p3.counts.fresh}；明天仍有 ${tomorrow.counts.review}＋${tomorrow.counts.overLimit}` };
});

check('S10', '逾期：3 天前到期的字義標為逾期、排在最前面；跨日、長時間未使用都不會消失', () => {
  const states = bulkReview(10, T0 + 2 * DAY);
  const od = ORIG[3].senseId;
  const s = states.get(od); s.due = T0 - 3 * DAY; s.mem = { ...s.mem, due: s.due };
  const c = makeCtx(T0, states);
  const plan = M.buildToday(c, SETTINGS, { newDone: 0, reviewDone: 0 });
  const later = M.buildToday(makeCtx(T0 + 200 * DAY, states), SETTINGS, { newDone: 0, reviewDone: 0 });
  const ok = M.dueBucket(s, T0) === 'overdue' && M.isAvailable(s, T0) && plan.order[0] === od && plan.counts.review === 1
    && later.order.slice(0, 10).includes(od) && later.counts.review === 10 && T.fmtDue(s.due, T0) === '已逾期 3 天';
  return { ok, detail: `逾期字義排第 ${plan.order.indexOf(od) + 1}；顯示「${T.fmtDue(s.due, T0)}」；200 天後仍在今日任務（複習 ${later.counts.review}）` };
});

check('S11', '分鐘級間隔與跨日：23:55 學習 → 00:05 到期屬於隔天；學習中可提前 20 分鐘出現；午夜前後的統計歸屬', () => {
  const late = tw(2026, 12, 31, 23, 55);
  const r = F.review(null, SID, 'good', late);
  const nextDay = T.dayIndex(r.mem.due) === T.dayIndex(late) + 1;
  const st = M.replay(SID, 'E', [ev(late, 'good')]);
  const avail = M.isAvailable(st, late) && M.isAvailable(st, late + 5 * MIN);
  const notYet = !M.isAvailable(M.replay(SID, 'E', [ev(late - DAY, 'good'), ev(late - DAY + 10 * MIN, 'good', 2)]), late - DAY + 11 * MIN);
  const b1 = T.dayIndex(tw(2027, 1, 1, 0, 0) - 1), b2 = T.dayIndex(tw(2027, 1, 1, 0, 0));
  const logs = [{ source: 'srs', senseId: SID, rating: 'good', at: tw(2027, 1, 1, 0, 0) - 1000, queue: 'new' }, { source: 'srs', senseId: ORIG[1].senseId, rating: 'good', at: tw(2027, 1, 1, 0, 0) + 1000, queue: 'new' }];
  const ts1 = M.todayStats(logs, tw(2026, 12, 31, 23, 59)), ts2 = M.todayStats(logs, tw(2027, 1, 1, 8, 0));
  const ok = nextDay && r.ivl === 10 * MIN && avail && notYet && b2 === b1 + 1 && ts1.reviewed === 1 && ts2.reviewed === 1 && T.fmtDue(r.mem.due, late) === '明天 00:05';
  return { ok, detail: `12/31 23:55 Good → ${T.fmtDue(r.mem.due, late)}；學習中提前出現 ${avail}；長期複習不提前 ${notYet}；跨年統計 ${ts1.reviewed}／${ts2.reviewed}` };
});

check('S12', '臺灣時區：與 Intl（Asia/Taipei）逐小時比對 2024～2030（含 2024、2028 閏年 2/29、跨月、跨年）', () => {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let n = 0, bad = 0;
  const first = [];
  for (let t = Date.UTC(2023, 11, 31, 0, 30); t < Date.UTC(2031, 0, 2); t += HOUR + 7 * MIN) {
    const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map(x => [x.type, x.value]));
    const key = `${p.year}-${p.month}-${p.day}`;
    const q = T.parts(t);
    if (T.dayKey(t) !== key || q.hh !== Number(p.hour) || q.mm !== Number(p.minute)) { bad++; if (first.length < 3) first.push(`${t}:${T.dayKey(t)}≠${key}`); }
    n++;
  }
  const leap = [T.dayKey(tw(2028, 2, 29, 12)), T.dayKey(tw(2028, 2, 29, 23, 59) + MIN), T.dayKey(tw(2027, 2, 28, 23, 59) + MIN)];
  const idx = T.indexOfDayKey('2028-02-29') === T.dayIndex(tw(2028, 2, 29, 12)) && T.dayKeyOfIndex(T.dayIndex(tw(2030, 12, 31, 23, 59))) === '2030-12-31';
  const ok = !bad && leap.join() === '2028-02-29,2028-03-01,2027-03-01' && idx;
  return { ok, detail: `比對 ${n} 個時間點，不符 ${bad}${first.length ? '：' + first.join(' ') : ''}；閏年 ${leap.join('、')}` };
});

/* ---------------------------- 6. 預測 ---------------------------- */
check('S13', '7／30 天預測：已排定數量與實際到期日一致、逾期只算在今天、假設的數量另外列出、可重現', () => {
  const states = new Map();
  ORIG.slice(0, 40).forEach((s, i) => {
    const st = reviewState(s.senseId, T0 - 30 * DAY);
    const due = T0 + (i - 5) * DAY + HOUR; // 5 個逾期、其餘每天 1 個
    st.due = due; st.mem = { ...st.mem, due };
    states.set(s.senseId, st);
  });
  const list = [...states.values()];
  const f7 = M.forecast(list, T0, 7, { newPerDay: 10, newToday: 10, newAvailable: 500 });
  const f30 = M.forecast(list, T0, 30, { newPerDay: 0, newToday: 0, newAvailable: 0 });
  const expect = d => list.filter(s => T.dayIndex(s.due) === T.dayIndex(T0) + d).length;
  const sched7 = f7.every((r, d) => r.scheduled === expect(d));
  const od = f7[0].overdue === 5 && f7.slice(1).every(r => r.overdue === 0);
  const sched30 = f30.every((r, d) => r.scheduled === expect(d)) && f30.every(r => r.projectedNew === 0);
  const totals = f7.every(r => r.total === r.scheduled + r.overdue + r.projectedReviews + r.projectedNew) && f7.slice(1).every(r => r.projectedNew === 10);
  const again = M.forecast(list, T0, 7, { newPerDay: 10, newToday: 10, newAvailable: 500 });
  const same = JSON.stringify(again) === JSON.stringify(f7);
  const empty = M.forecast([], T0, 7, { newPerDay: 0 }).every(r => r.total === 0);
  return { ok: f7.length === 7 && f30.length === 30 && sched7 && od && sched30 && totals && same && empty,
    detail: `7 天：${f7.map(r => `${r.scheduled}+${r.overdue}+${r.projectedReviews}+${r.projectedNew}`).join(' ')}；30 天合計 ${f30.reduce((n, r) => n + r.total, 0)}；沒有排程＝0` };
});

/* ---------------------------- 7. 遷移規則 ---------------------------- */
check('S14', '遷移：只轉換可靠的單字卡紀錄（看過答案、不會→Again、會→Good；不確定與已熟練不轉換；拼錯不轉換；同一輪只取最後一次）', () => {
  const L = (i, rating, extra = {}) => ({ logId: `F-${i}`, source: 'flashcards', senseId: SID, rating, at: T0 + i * MIN, flipped: true, sessionId: 'S1', ...extra });
  const cases = [
    [L(1, 'again'), 'again'], [L(2, 'good'), 'good'], [L(3, 'hard'), null], [L(4, 'mastered'), null],
    [L(5, 'good', { flipped: false }), null], [L(6, 'good', { mode: 'listen-spell', correct: false }), null], [L(7, 'good', { mode: 'listen-spell', correct: true }), 'good'],
  ];
  const badMap = cases.filter(([l, w]) => M.seedRatingOf(l) !== w).map(([l]) => l.logId);
  const logs = [L(1, 'again'), L(2, 'good'), { ...L(3, 'again'), sessionId: 'S2' }, L(4, 'hard', { sessionId: 'S3' }), L(5, 'good', { flipped: false, sessionId: 'S4' })];
  const evs = M.scheduleEvents(logs);
  const srsFirst = { logId: 'X-1', source: 'srs', senseId: SID, rating: 'good', at: T0 + 2.5 * MIN, practice: false };
  const evs2 = M.scheduleEvents([...logs, srsFirst]);
  const practice = M.scheduleEvents([...logs, srsFirst, { logId: 'X-2', source: 'srs', senseId: SID, rating: 'again', at: T0 + 9 * MIN, practice: true }]);
  const st = M.replay(SID, 'E', evs);
  const ok = !badMap.length && evs.length === 2 && evs[0].rating === 'good' && evs[1].rating === 'again' && evs.every(e => e.seed)
    && evs2.length === 2 && evs2[0].logId === 'F-2' && evs2[1].logId === 'X-1' && practice.length === 2 && st.seeded === 2 && st.reviews === 2;
  return { ok, detail: `對應錯誤 ${badMap.length ? badMap.join(',') : '無'}；S1（不會→會）只取最後一次＋S2 不會＝${evs.map(e => e.rating).join('→')}；第一次智慧複習之後的單字卡不轉換（${evs2.length} 個事件）；衝刺加練不改排程（${practice.length} 個事件）` };
});

/* ---------------------------- 8. 合併、復原、時間倒退 ---------------------------- */
check('S15', '匯入合併：以 logId 去除重複、由合併後的事件重建，不會重複累加次數；順序無關', () => {
  const mk = (i, r, t) => ({ logId: `R-${i}`, source: 'srs', senseId: SID, rating: r, at: t, practice: false });
  const a = [mk(1, 'good', T0), mk(2, 'good', T0 + 10 * MIN), mk(3, 'good', T0 + 4 * DAY)];
  const b = [mk(1, 'good', T0), mk(2, 'good', T0 + 10 * MIN), mk(4, 'again', T0 + 6 * DAY)];
  const merge = (x, y) => { const m = new Map(); x.concat(y).forEach(l => m.set(l.logId, l)); return [...m.values()]; };
  const s1 = M.replay(SID, 'E', M.scheduleEvents(merge(a, b)));
  const s2 = M.replay(SID, 'E', M.scheduleEvents(merge(b, a).reverse()));
  const naive = M.replay(SID, 'E', M.scheduleEvents(a)).reviews + M.replay(SID, 'E', M.scheduleEvents(b)).reviews;
  const ok = s1.reviews === 4 && M.sameState(s1, s2) && naive === 6 && s1.lastRating === 'again' && s1.failures === 1;
  return { ok, detail: `裝置 A 3 筆、裝置 B 3 筆（2 筆相同）→ 合併 ${s1.reviews} 次（單純相加會是 ${naive}）；兩種合併順序結果相同 ${M.sameState(s1, s2)}` };
});

check('S16', '復原＝刪除該筆紀錄後重建：狀態、次數、下次複習時間、FSRS 記憶狀態完全回到評價前', () => {
  const base = [ev(T0, 'good', 1), ev(T0 + 10 * MIN, 'good', 2), ev(T0 + 3 * DAY, 'hard', 3)];
  const before = M.replay(SID, 'E', base);
  const after = M.applyReview(before, SID, 'E', 'again', T0 + 9 * DAY, 3).state;
  const undone = M.replay(SID, 'E', base);
  const incr = M.applyReview(M.applyReview(M.applyReview(null, SID, 'E', 'good', T0).state, SID, 'E', 'good', T0 + 10 * MIN).state, SID, 'E', 'hard', T0 + 3 * DAY).state;
  const ok = !M.sameState(before, after) && M.sameState(before, undone) && M.sameState(before, incr);
  return { ok, detail: `評價後 ${after.status}／${after.reviews} 次 → 復原後 ${undone.status}／${undone.reviews} 次；逐次計算與重播一致 ${M.sameState(before, incr)}` };
});

check('S17', '裝置時間倒退或異常：以上次複習時間計算，不會出現負間隔；標記 skew', () => {
  const st = reviewState(SID);
  const back = st.lastReviewAt - 5 * HOUR;
  const r = F.review(st.mem, SID, 'good', back);
  const pv = F.preview(st.mem, SID, back);
  const ok = r.skew && r.at === st.lastReviewAt && r.ivl > 0 && r.mem.due > st.lastReviewAt && M.RATINGS.every(k => pv[k].ivl > 0);
  return { ok, detail: `時間倒退 5 小時：以 ${T.fmtDateTime(r.at)} 計算，下次 ${T.fmtInterval(r.ivl)} 後；skew=${r.skew}` };
});

/* ---------------------------- 9. 優先順序與清單 ---------------------------- */
check('S18', '優先順序：逾期／到期 → 重新學習 → 學習中 → 新字義；逾期越久越前面；避免同一詞條字義連續出現', () => {
  const states = new Map();
  const R = ORIG.slice(10, 14).map(s => s.senseId);
  R.forEach((sid, i) => { const st = reviewState(sid, T0 - 30 * DAY); st.due = T0 - (i + 1) * DAY; st.mem = { ...st.mem, due: st.due }; states.set(sid, st); });
  const rl = ORIG[20].senseId; const sr = M.applyReview(reviewState(rl, T0 - 9 * DAY), rl, 'E', 'again', T0 - 15 * MIN, 3).state; states.set(rl, sr);
  const ln = ORIG[21].senseId; states.set(ln, M.replay(ln, 'E', [ev(T0 - 12 * MIN, 'good')]));
  const plan = M.buildToday(makeCtx(T0, states), { ...SETTINGS, newPerDay: 5 }, { newDone: 0, reviewDone: 0 });
  const o = plan.order;
  const tierOk = o.slice(0, 4).every(s => R.includes(s)) && o[4] === rl && o[5] === ln && o.slice(6).every(s => !states.has(s));
  const odOk = o[0] === R[3];
  const multi = data.entries.filter(e => e.senses.length >= 4).slice(0, 6).flatMap(e => e.senses.slice(0, 3).map(s => s.senseId));
  const spread = M.spreadByEntry(multi, sid => data.senseToEntry.get(sid));
  let adj = 0; for (let i = 1; i < spread.length; i++) if (data.senseToEntry.get(spread[i]) === data.senseToEntry.get(spread[i - 1])) adj++;
  return { ok: tierOk && odOk && adj === 0 && spread.length === multi.length && new Set(spread).size === multi.length,
    detail: `順序：${o.map(s => states.has(s) ? states.get(s).status : 'new').join('、')}；逾期最久排第一 ${odOk}；同詞條相鄰 ${adj} 次（${multi.length} 張）` };
});

check('S19', '14 個智慧清單：定義齊全、即時計算；高頻＝出現於 2 個以上年度（56 詞條／371 字義）；反覆忘記以不同日數計算', () => {
  const keys = M.LISTS.map(l => l.key);
  const c = makeCtx(T0, new Map());
  const hf = M.listMembers('highfreq', c);
  const hfEntries = new Set(hf.map(s => data.senseToEntry.get(s))).size;
  const indepHF = lex.entries.filter(e => new Set((e.sources || []).map(s => s.year)).size >= 2);
  const multi = M.listMembers('polysemy', c).length;
  const fresh = M.listMembers('new', c).length;
  const sid = ORIG[5].senseId;
  const sameDay = [0, 1, 2].map(i => ({ senseId: sid, rating: 'again', at: T0 + i * MIN }));
  const twoDays = sameDay.concat([{ senseId: sid, rating: 'again', at: T0 + DAY }]);
  const l1 = M.isLeech(M.forgetStats(sameDay, T0 + DAY).get(sid)), l2 = M.isLeech(M.forgetStats(twoDays, T0 + DAY).get(sid));
  const st = new Map([[sid, reviewState(sid, T0 - 40 * DAY)]]);
  const stale = M.listMembers('stale', makeCtx(T0, st)).includes(sid) && !M.listMembers('stale', makeCtx(T0 - 35 * DAY, st)).includes(sid);
  const ok = keys.length === 14 && new Set(keys).size === 14 && M.LISTS.every(l => l.title && l.rule && l.icon)
    && hf.length === indepHF.reduce((n, e) => n + e.senses.length, 0) && hfEntries === indepHF.length && hfEntries === 56 && hf.length === 371
    && fresh === 2616 && !l1 && l2 && stale && multi > 0;
  return { ok, detail: `清單 ${keys.length} 個；高頻 ${hfEntries} 詞條／${hf.length} 字義；多義多詞性 ${multi}；同一天忘 3 次＝反覆忘記 ${l1}、兩天各忘＝${l2}；久未複習 ${stale}` };
});

check('S20', '考前衝刺：產生重點清單不修改任何排程；原題範圍只含原題義；每日目標依時間與天數計算', () => {
  const states = bulkReview(30, T0 + 3 * DAY);
  const snap = JSON.stringify([...states.entries()]);
  const c = makeCtx(T0, states, { levels: new Map([[ORIG[2].senseId, 1]]) });
  const t1 = M.sprintTargets(c, { days: 14, years: [113], parts: [], minutes: 30, kinds: 'original', prioHighFreq: true, prioWeak: true });
  const t2 = M.sprintTargets(c, { days: 14, years: [], parts: ['vocab'], minutes: 30, kinds: 'all', prioHighFreq: false, prioWeak: false });
  const q = M.sprintQuota(t1.length, { days: 10, minutes: 20 }, 10);
  const unchanged = JSON.stringify([...states.entries()]) === snap;
  const ok = unchanged && t1.length > 0 && t1.every(t => data.senseById.get(t.sid).kind === 'original' && data.senseById.get(t.sid)._.year === 113)
    && t2.every(t => data.senseById.get(t.sid)._.part === 'vocab') && q.byTime === 120 && q.perDay === Math.min(120, Math.max(Math.ceil(t1.length / 10), 5));
  return { ok, detail: `113 原題 ${t1.length} 個、詞彙題全部字義 ${t2.length} 個；每日 20 分鐘／每張 10 秒＝${q.byTime} 張、10 天涵蓋＝${q.byCover}、今日目標 ${q.perDay}；排程未被修改 ${unchanged}` };
});

/* ---------------------------- 10. 資料驗證 ---------------------------- */
check('S21', '複習進度資料：驗證格式、拒絕無效資料、統計正確（含再練一次的卡片）', () => {
  const s = SS.create('today', [{ sid: SID, eid: 'E00001', q: 'new' }, { sid: ORIG[1].senseId, eid: 'E00002', q: 'review' }], { label: 'x' });
  s.results.c1 = { r: 'good', at: T0 }; s.cards.push({ u: 'c3', sid: SID, eid: 'E00001', q: 'learning', rep: 1 }); s.results.c3 = { r: 'again', at: T0 };
  const ok1 = !!SS.sanitizeSession(JSON.parse(JSON.stringify(s)));
  const bad = [null, { ...s, v: 9 }, { ...s, kind: 'x' }, { ...s, cards: [{ u: 'c1', sid: 'BAD', eid: 'E', q: 'new' }] }].map(x => SS.sanitizeSession(x));
  const t = SS.tally(s);
  const sp = SS.sanitizeSprint({ v: 1, id: 'P1', createdAt: T0, config: { days: 999, years: [113, 'x'], parts: ['vocab'], minutes: 3, kinds: 'original' } });
  const ok = ok1 && bad.every(x => x === null) && t.total === 3 && t.good === 1 && t.again === 1 && t.remaining === 1 && sp.config.days === 14 && sp.config.minutes === 30 && sp.config.years.join() === '113';
  return { ok, detail: `有效進度通過、4 種無效資料全部拒絕；統計 共 ${t.total}／Good ${t.good}／Again ${t.again}／剩 ${t.remaining}；衝刺設定超出範圍改用預設` };
});

check('S22', '作答紀錄：智慧複習紀錄（v2）欄位驗證；單字卡紀錄（v1）格式不變', () => {
  const srs = cleanLog({ logId: 'R1-c1', source: 'srs', senseId: SID, entryId: 'E00001', rating: 'easy', at: T0, levelBefore: 0, levelAfter: 3, queue: 'new', practice: false, sprint: false, scope: 'today', dueBefore: null, dueAfter: T0 + 8 * DAY, ivl: 8 * DAY, s: 8.2, d: 3.1, algo: F.PARAMS_ID, elapsedMs: 5000, flipped: true });
  const badRating = cleanLog({ logId: 'R1-c2', source: 'srs', senseId: SID, rating: 'mastered', at: T0 });
  const fcEasy = cleanLog({ logId: 'F1-1', source: 'flashcards', senseId: SID, rating: 'easy', at: T0 });
  const fc = cleanLog({ logId: 'F1-2', senseId: SID, rating: 'good', at: T0, flipped: true });
  const ok = srs && srs.v === 2 && srs.grade === 4 && srs.queue === 'new' && srs.dueAfter === T0 + 8 * DAY && srs.algo === F.PARAMS_ID
    && badRating === null && fcEasy === null && fc && fc.v === 1 && fc.source === 'flashcards' && !('queue' in fc);
  return { ok, detail: `智慧複習紀錄 v${srs && srs.v}（grade ${srs && srs.grade}）；不合法評價拒絕；單字卡紀錄 v${fc && fc.v} 無新增欄位` };
});

check('S23', '學習設定：預設模式數值（輕量 5/30、一般 15/50、加強 30/100、衝刺）、輸入驗證、上限計算', () => {
  const P = Object.fromEntries(SET.PRESETS.map(p => [p.key, p.values]));
  const s = SET.sanitize({ newPerDay: 999, reviewsPerDay: -1, roundSize: 20, years: [113, 'x', 113], parts: ['vocab'], preset: 'zzz', swipe: 'yes' });
  const lim = SET.effectiveReviewLimit({ reviewsPerDay: 50, extraReviewDay: 7, extraReviews: 20 }, 7);
  const lim2 = SET.effectiveReviewLimit({ reviewsPerDay: 50, extraReviewDay: 6, extraReviews: 20 }, 7);
  const lim0 = SET.effectiveReviewLimit({ reviewsPerDay: 0, extraReviewDay: 7, extraReviews: 20 }, 7);
  const ok = P.light.newPerDay === 5 && P.light.reviewsPerDay === 30 && P.normal.newPerDay === 15 && P.normal.reviewsPerDay === 50
    && P.intense.newPerDay === 30 && P.intense.reviewsPerDay === 100 && P.sprint.prioOriginal && P.sprint.prioWeak
    && !('newPerDay' in s) && !('reviewsPerDay' in s) && s.roundSize === 20 && s.years.join() === '113' && !('preset' in s) && !('swipe' in s)
    && SET.NEW_OPTIONS.join() === '5,10,15,20,30,50' && SET.REVIEW_OPTIONS.join() === '20,30,50,100,200,0' && lim === 70 && lim2 === 50 && lim0 === 0;
  return { ok, detail: `輕量 ${P.light.newPerDay}/${P.light.reviewsPerDay}、一般 ${P.normal.newPerDay}/${P.normal.reviewsPerDay}、加強 ${P.intense.newPerDay}/${P.intense.reviewsPerDay}；無效輸入略過；今天多複習 20 個＝${lim}、隔天恢復 ${lim2}、不限＝${lim0}` };
});

check('S24', 'Phase 5 預留：測驗結果格式驗證；測驗結果不影響排程；正確率與自評回想分開計算；升為已熟練的連續成功只算自評回想', () => {
  const good = EV.cleanQuizResult({ at: 1765000000000, type: 'meaning-choice', senseId: 'R113-0007-O', entryId: 'E00012', correct: true, elapsedMs: 4200, choices: ['a', 'b'] });
  const bad = [
    EV.cleanQuizResult({ at: 1, type: 'essay', senseId: 'R113-0007-O', correct: true }),
    EV.cleanQuizResult({ at: 1, type: 'spelling', senseId: 'X', correct: true }),
    EV.cleanQuizResult({ at: 1, type: 'spelling', senseId: 'R113-0007-O', correct: 'yes' }),
    EV.cleanQuizResult({ at: -5, type: 'spelling', senseId: 'R113-0007-O', correct: false }),
  ];
  const ev = EV.quizToEvent(good);
  const acc = EV.accuracy([good, { ...good, correct: false }, { ...good, correct: false }, { bad: 1 }]);
  const evs = M.scheduleEvents([{ ...good, source: 'quiz', rating: 'good', logId: 'q-1' }]);
  // 自評回想與正式測驗分開：自動升為已熟練所需的「連續成功回想」只計算自評（智慧複習／單字卡），測驗答對不計入
  const sid = 'R113-0007-O', t0 = 1765000000000;
  const mixed = [
    { source: 'srs', rating: 'good', at: t0, logId: 'S-1', senseId: sid },
    { source: 'srs', rating: 'good', at: t0 + 3 * DAY, logId: 'S-2', senseId: sid },
    { source: 'quiz', rating: 'good', correct: true, at: t0 + 5 * DAY, logId: 'Q-1', senseId: sid },
    { source: 'quiz', rating: 'good', correct: true, at: t0 + 6 * DAY, logId: 'Q-2', senseId: sid },
  ];
  const st = M.replay(sid, 'E00012', M.scheduleEvents(mixed));
  const ok = good && good.v === 1 && good.entryId === 'E00012' && bad.every(b => b === null) && EV.SCHEDULE_FROM_QUIZ === false && ev === null
    && Math.abs(acc - 1 / 3) < 1e-9 && evs.length === 0 && EV.QUIZ_TYPES.length === 13 /* Phase 5 擴充為 13 種題型 */ && st.streak === 2 && st.reviews === 2;
  return { ok, detail: `合格 1 筆、不合格 ${bad.filter(b => b === null).length}/4 拒絕；SCHEDULE_FROM_QUIZ=${EV.SCHEDULE_FROM_QUIZ}、轉換結果 ${ev}；正確率 ${acc.toFixed(3)}；測驗紀錄排程事件 ${evs.length}；自評 2 次＋測驗答對 2 次 → 連續成功回想 ${st.streak}（測驗不計入）` };
});

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
if (process.env.REPORT) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.REPORT, JSON.stringify({ suite: 'unit-phase4', at: new Date().toISOString(), pass, total: results.length, results }, null, 2));
}
process.exit(pass === results.length ? 0 : 1);
