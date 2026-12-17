/* ==========================================================================
   Phase 6 端對端測試：個人化學習計畫（Personal Study Planner）
   需求：Node.js 20+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase6.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase6-test-output [Phase 5 舊版網址]
        第 5 個參數（選填）給「同網域」的 Phase 5 舊版網址（例：git archive 5b78bcc lab 解壓到 _old-main/），
        會加跑 S28：在舊版留下紀錄後開啟新版，驗證實際升級時學習紀錄全部保留。
   ONLY=S03,S05 只跑部分項目；ONLY=shots 只產生截圖。
   時間：每個項目都以 Playwright clock 把裝置時間設在 2026-12-14（一）09:00（臺灣時間），結果不受實際執行日期影響；
         跨日、跨年、閏年、考前總複習以 setSystemTime／fastForward 控制。
   預期值由 lexicon.json、測試自己建立的紀錄與規則獨立計算；每個項目使用全新的瀏覽器設定檔。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4];
const oldBase = process.argv[5] || null;
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });

const dataDir = path.dirname(lexPath);
const labDir = path.dirname(dataDir);
const repoRoot = path.dirname(labDir);
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
const senseById = new Map(E.flatMap(e => e.senses.map(s => [s.senseId, { e, s }])));
const entryOf = sid => senseById.get(sid).e.entryId;
const qindex = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/index.json'), 'utf8'));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const num = s => Number(String(s || '').replace(/[^\d.]/g, ''));
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
const MIN = 60000, DAY = 86400000, TZ = 8 * 3600000;
const bit = t => 1 << qindex.types.indexOf(t);
const ORIG = E.flatMap(e => e.senses.filter(s => s.kind === 'original').map(s => s.senseId));
const ORIG_SET = new Set(ORIG);
/* v8.3.0：不同年度相同的義項合併為一個學習單位（ID＝canonical ID；tests/canon-model.js 獨立計算）。
   計畫範圍以學習單位計算；題目快照保留原始字義 ID，比較時換成 canonical ID。 */
const CM = require('./canon-model.js');
const UM = CM.buildUnits(lex, CM.loadCanon(dataDir));
const cid = UM.cid;
const UNITS = [...UM.unitById.values()];
const ORIG_U = UNITS.filter(u => u.kind === 'original').map(u => u.senseId);
/* 有英翻中四選一題目、且為原題字義的字義（建立測試紀錄用） */
const MC = Object.entries(qindex.senses).filter(([sid, m]) => (m & bit('meaning-choice')) && ORIG_SET.has(sid)).map(([sid]) => sid);

/* 固定的裝置時間：2026-12-14（一）09:00 臺灣時間 */
const T0 = Date.UTC(2026, 11, 14, 1, 0);
const keyOf = ms => new Date(ms + TZ).toISOString().slice(0, 10);
const idxOfKey = k => Math.round(Date.parse(k + 'T00:00:00Z') / DAY);
const keyOfIdx = i => new Date(i * DAY).toISOString().slice(0, 10);
const wdOfKey = k => new Date(k + 'T00:00:00Z').getUTCDay();
const EXAM = '2027-01-22';

const results = [];
function rec(id, area, name, ok, detail) {
  results.push({ id, area, name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : '');
}
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) {
    const m = e && e.message ? e.message.split('\n') : [String(e)];
    const loc = m.find(x => /locator\(|waiting for/.test(x));
    rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : ''));
  }
}
function speechInit() {
  window.__spoken = [];
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }];
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    speak(u) { window.__spoken.push({ text: u.text }); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}

/* ------------------------------ 測試紀錄（備份檔格式） ------------------------------ */
function backup({ senses = [], entries = [], logs = [], formatVersion = 3, quiz, planner } = {}) {
  const b = { format: 'gsat-vocabulary-lab/progress', formatVersion, app: { name: 'GSAT Vocabulary Lab', phase: { 1: 2, 2: 4, 3: 5, 4: 6 }[formatVersion] || 5 }, exportedAt: new Date(T0).toISOString(), entries, senses };
  if (formatVersion >= 2) b.reviewLogs = logs;
  if (quiz) b.quiz = quiz;
  if (planner) b.planner = planner;
  return b;
}
const senseRec = (sid, level, t, fav = false) => ({ id: sid, entryId: entryOf(sid), level, fav, favAt: fav ? t : null, firstStudiedAt: level ? t : null, lastStudiedAt: level ? t : null, updatedAt: t });
const srsLog = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'srs', senseId: sid, entryId: entryOf(sid), rating, at, levelBefore: 0, levelAfter: 3, mode: 'srs', cardUnit: 'sense', cardKey: sid, sessionId: 'FIX', flipped: true, queue: 'review', practice: false, ...extra });
const fcLog = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'flashcards', senseId: sid, entryId: entryOf(sid), rating, at, levelBefore: 0, levelAfter: rating === 'good' ? 3 : 1, mode: 'en-zh', cardUnit: 'sense', cardKey: sid, sessionId: 'FIXFC', flipped: true, ...extra });
const qRes = (id, sid, outcome, at) => ({ resultId: id, attemptId: id.split('-')[0], qIndex: 0, senseId: sid, entryId: entryOf(sid), outcome, correct: outcome === 'correct', at, type: 'meaning-choice', mode: 'practice', quizMode: 'custom', elapsedMs: 8000 });
/* n 個「到期」字義：3 天前在智慧複習第一次評 Good（學習步驟 10 分鐘後到期，現在已到期） */
const dueLogs = (sids, at = T0 - 3 * DAY) => sids.map((sid, i) => srsLog(`FXD-${i}`, sid, 'good', at + i * 1000, { queue: 'new' }));
/* 穩定（近期不會到期）的字義：Easy → Easy */
const stableLogs = (sids, at) => sids.flatMap((sid, i) => [srsLog(`FXS-${i}-1`, sid, 'easy', at - 12 * DAY + i * 1000, { queue: 'new' }), srsLog(`FXS-${i}-2`, sid, 'easy', at - 4 * DAY + i * 1000)]);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  const PHONE = { ...devices['iPhone 13'] };
  const TABLET = { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
  async function fresh(opts = DESK, { tag = 'desk', clock = T0, theme = null, site = base } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speechInit);
    if (theme === 'dark') await c.addInitScript(() => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })); });
    if (clock) await c.clock.install({ time: new Date(clock) });
    const p = await c.newPage(); watch(p, tag);
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    if (site === base) await plReady(p);
    return { c, p };
  }
  const ENG = 'js/planner/engine.js', PST = 'js/planner/pstore.js', SRS = 'js/srs/engine.js';
  async function plReady(p) {
    for (let i = 0; i < 100; i++) {
      if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), ENG).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('planner engine not ready');
  }
  /* 在頁面中以網站本身的模組執行（同一個模組實例） */
  const plEval = (p, fn, arg) => p.evaluate(async ([u1, u2, u3, src, arg]) => {
    const Eg = await import(new URL(u1, location.href).href); const Ps = await import(new URL(u2, location.href).href); const Sr = await import(new URL(u3, location.href).href);
    return (0, eval)(src)(Eg, Ps, Sr, arg);
  }, [ENG, PST, SRS, fn.toString(), arg]);
  const statusOf = (p, id) => plEval(p, (Eg, Ps, Sr, id) => {
    const plan = Ps.getPlan(id); if (!plan) return null;
    const st = Eg.statusOf(plan);
    return { type: st.type, today: st.today, tasks: st.tasks.map(t => ({ key: t.key, target: t.target, done: t.done, remaining: t.remaining })), counts: st.counts, dates: st.dates,
      pace: { pace: st.pace.pace, required: st.pace.required, newTarget: st.pace.newTarget, learnDaysLeft: st.pace.learnDaysLeft, cap: st.pace.cap }, warnings: st.warnings.map(w => w.key), ms: st.done.ms, remaining0: st.remaining0 };
  }, id);
  const getPlan = (p, id) => plEval(p, (Eg, Ps, Sr, id) => Ps.getPlan(id), id);
  const allPlans = p => plEval(p, (Eg, Ps) => Ps.allPlans());
  const getDay = (p, id, k) => plEval(p, (Eg, Ps, Sr, [id, k]) => Ps.getDay(id, k), [id, k]);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const metaKeys = async p => (await idbAll(p, 'meta')).map(m => m.key);
  const draftOf = p => p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1') || 'null'));
  /* 學習紀錄快照（計畫操作前後比較用） */
  async function records(p) {
    return {
      ss: JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav, r.firstStudiedAt]).sort()),
      es: JSON.stringify((await idbAll(p, 'entryStates')).map(r => [r.id, r.fav]).sort()),
      logs: JSON.stringify((await idbAll(p, 'reviewLogs')).map(l => [l.logId, l.rating, l.at]).sort()),
      rs: JSON.stringify((await idbAll(p, 'reviewStates')).map(r => [r.senseId, r.due, r.reps, r.lapses, JSON.stringify(r.mem || null)]).sort()),
      qr: JSON.stringify((await idbAll(p, 'quizResults')).map(r => [r.resultId, r.outcome]).sort()),
    };
  }
  async function importBackup(p, obj, mode = 'merge', site = base) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    await p.setInputFiles('#import-file', { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector('.modal input[name="imode"]');
    const text = ws(await p.textContent('.modal'));
    if (mode === 'replace') await p.check('.modal input[value="replace"]');
    await p.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await p.waitForSelector('.modal-actions .btn.danger-solid'); await p.click('.modal-actions .btn.danger-solid'); }
    await p.waitForFunction(() => !document.querySelector('.modal-wrap'));
    await p.waitForTimeout(700);
    return text;
  }
  async function exportBackup(p, name) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, name); await dl.saveAs(file);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  async function clearAll(p) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="clear"]');
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(900);
  }
  /* v8.4.0：學習總覽不再顯示「妳的學習計畫」摘要卡片，改由「學習計畫」捷徑進入計畫頁；
     學測倒數、今日完成與「繼續今日學習」都在計畫頁上方的計畫卡片（data-pl-hero） */
  async function homePlan(p, id) {
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="planner"]');
    await p.click('[data-home-sc="planner"]');
    await p.waitForSelector(`[data-pl-hero="${id}"]`);
    return ws(await p.textContent(`[data-pl-hero="${id}"]`));
  }
  async function goPlanner(p, q = '') {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/planner' + q);
    await p.waitForSelector('.pl-view', { timeout: 15000 });
    await p.waitForTimeout(200);
  }
  async function quickPlan(p, goal = 'gsat') {
    await goPlanner(p, `?new=1&goal=${goal}`);
    await p.click('[data-wz-act="quick"]');
    await p.waitForSelector('[data-preview]');
    await p.click('[data-wz-act="save"]');
    await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
    return p.getAttribute('[data-pl-detail]', 'data-pl-detail');
  }
  const wzStep = (p, n) => p.waitForSelector(`.pl-wizard[data-wz-step="${n}"]`);
  async function wzNext(p) { const n = Number(await p.getAttribute('.pl-wizard', 'data-wz-step')); await p.click('[data-wz-act="next"]'); await wzStep(p, n + 1); }
  async function wzSave(p) { await p.click('[data-wz-act="save"]'); await p.waitForSelector('[data-pl-detail]', { timeout: 15000 }); return p.getAttribute('[data-pl-detail]', 'data-pl-detail'); }
  const pv = async (p, k) => ws(await p.textContent(`[data-preview] [data-pv="${k}"] b`));
  async function taskCount(p, key) {
    const t = ws(await p.textContent(`[data-pl-tasks] [data-task-row="${key}"] [data-task-count]`));
    let m = t.match(/([\d,]+)\s*\/\s*([\d,]+)/);
    if (m) return { done: num(m[1]), target: num(m[2]), text: t };
    m = t.match(/已練習\s*([\d,]+)/);
    return { done: m ? num(m[1]) : 0, target: 0, text: t };
  }
  async function startTask(p, key) {
    await p.click(`[data-pl-tasks] [data-task-row="${key}"] [data-pl-task]`);
  }
  /* 單字卡：翻面（Space）後按 →「會」 */
  async function fcRate(p, n, key = 'ArrowRight') {
    const sids = [];
    for (let i = 0; i < n; i++) {
      await p.waitForSelector('#fc-card');
      await p.focus('#fc-card').catch(() => {});
      await p.keyboard.press('Space'); await p.waitForTimeout(220);
      await p.keyboard.press(key); await p.waitForTimeout(420);
    }
    return sids;
  }
  async function rvFlip(p) { if (await p.$('[data-rv="flip"]')) { await p.click('[data-rv="flip"]'); await p.waitForSelector('[data-rate]'); } }
  async function rvRate(p, r = 'good') {
    await p.waitForSelector('#fc-card');
    const sid = await p.getAttribute('#fc-card', 'data-sid');
    await rvFlip(p);
    await p.click(`[data-rate="${r}"]`);
    await p.waitForTimeout(400);
    return sid;
  }
  /* 測驗（練習模式）：依目前題目作答，correct=false 時故意答錯 */
  async function answer(p, correct = true) {
    const d = await draftOf(p);
    const q = d.questions[d.cur];
    if (q.type === 'matching') {
      for (let k = 0; k < 4; k++) { const slot = q.meaningOrder.indexOf(correct ? k : (k + 1) % 4); await p.keyboard.press(String(k + 1)); await p.keyboard.press('abcd'[slot]); }
    } else if (Number.isInteger(q.correctIndex) && q.options && q.options.length === 4) {
      await p.locator('.qz-card').focus();
      await p.keyboard.press('abcd'[correct ? q.correctIndex : (q.correctIndex + 1) % 4]);
    } else {
      await p.fill('#qz-input', correct ? q.correctAnswer : 'zzqx');
    }
    return q;
  }
  async function finishQuiz(p, pattern = () => true) {
    const qs = [];
    for (let i = 0; i < 80; i++) {
      await p.waitForSelector('.qz-card, .qz-score', { timeout: 15000 });
      if (await p.$('.qz-score')) break;
      qs.push(await answer(p, pattern(i)));
      await p.click('[data-qz="check"]');
      await p.waitForSelector('.qz-feedback');
      await p.click('[data-qz="next"]'); await p.waitForTimeout(80);
    }
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    return qs;
  }
  const mainText = p => p.evaluate(() => (document.querySelector('.main') || document.body).innerText);
  const noHScroll = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  /* ============================================================ S01 */
  await step('S01', '建立與編輯', '以精靈 5 個步驟建立計畫（目標→範圍→日期→每日量→預覽確認），再編輯名稱與每日時間；修改紀錄保留', async () => {
    const { c, p } = await fresh();
    await goPlanner(p, '?new=1');
    await p.click('[data-wz="goal"][data-v="year"]');
    await p.fill('[data-wz-input="name"]', 'E2E 115 年度'); await p.press('[data-wz-input="name"]', 'Tab');
    await wzNext(p);
    const senses = num(await p.textContent('[data-scope-count] [data-n="senses"]'));
    await wzNext(p);
    await p.click('[data-wz="endQuick"]:has-text("30 天")');
    await wzNext(p);
    await p.click('[data-wz="mode"][data-v="light"]');
    await p.click('[data-wz="minutes"][data-v="20"]');
    await wzNext(p);
    const scopeTxt = await pv(p, 'scope');
    const id = await wzSave(p);
    const a = await getPlan(p, id);
    await goPlanner(p, `?edit=${id}`);
    const editStart = Number(await p.getAttribute('.pl-wizard', 'data-wz-step'));
    await p.click('.pl-steps [data-wz-step="1"]'); await wzStep(p, 1);
    await p.fill('[data-wz-input="name"]', 'E2E 已編輯'); await p.press('[data-wz-input="name"]', 'Tab');
    await p.click('.pl-steps [data-wz-step="4"]'); await wzStep(p, 4);
    await p.click('[data-wz="minutes"][data-v="45"]');
    await p.click('.pl-steps [data-wz-step="5"]'); await wzStep(p, 5);
    await wzSave(p);
    const b = await getPlan(p, id);
    const histTxt = ws(await p.textContent('.pl-detail'));
    await c.close();
    const y115 = UNITS.filter(u => u.years.includes(115)).length;
    const ok = a && a.goal === 'year' && a.name === 'E2E 115 年度' && a.mode === 'light' && a.load.minutes === 20 && a.dates.start === '2026-12-14' && a.dates.end === '2027-01-12'
      && a.senseIds.length === y115 && senses === y115 && scopeTxt.includes(`${y115} 字義`) && a.history.length === 1
      && b.name === 'E2E 已編輯' && b.load.minutes === 45 && b.rev > a.rev && b.history.length === 2 && /名稱/.test(b.history[1].note) && /每日學習量/.test(b.history[1].note)
      && /計畫修改紀錄（2）/.test(histTxt) && b.senseIds.length === a.senseIds.length && editStart === 5;
    return { ok, detail: `建立「${a && a.name}」：115 年度 ${a && a.senseIds.length} 字義（獨立計算 ${y115}）、${a && a.dates.start}～${a && a.dates.end}、輕量 20 分鐘；編輯後「${b && b.name}」45 分鐘，修改紀錄：${b && b.history.map(h => h.note).join('｜')}` };
  });

  /* ============================================================ S02 */
  await step('S02', '範圍篩選', '範圍篩選：年度＋原題＋單字的唯一詞條與字義數＝獨立計算；排除已熟練；個人清單（收藏、錯題）為「任一」', async () => {
    const t = T0 - 2 * DAY;
    /* 學習單位的任一出處同時符合年度與原題 */
    const pick = UNITS.filter(u => senseById.get(u.senseId).e.type === 'word' && u.occ.some(o => [114, 115].includes(o.year) && o.kind === 'original')).map(u => u.senseId);
    const mastered = pick.slice(0, 5);
    const fav = MC.slice(300, 303), wrong = [MC[302], MC[303]];
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: mastered.map(sid => senseRec(sid, 4, t)).concat(fav.map(sid => senseRec(sid, 0, t, true))),
      quiz: { version: 1, attempts: [], results: wrong.map((sid, i) => qRes(`QW${i}-0`, sid, 'wrong', t + i)) } }));
    await goPlanner(p, '?new=1&goal=custom');
    await wzNext(p);
    for (const yy of [114, 115]) await p.click(`[data-wz="years"][data-v="${yy}"]`);
    await p.click('[data-wz="kinds"][data-v="original"]');
    await p.click('[data-wz="wordTypes"][data-v="word"]');
    const n1 = { e: num(await p.textContent('[data-n="entries"]')), s: num(await p.textContent('[data-n="senses"]')) };
    await p.$eval('[data-wz-check="excludeMastered"]', el => el.click()); await p.waitForTimeout(150);
    const n2 = { e: num(await p.textContent('[data-n="entries"]')), s: num(await p.textContent('[data-n="senses"]')) };
    // 個人清單：收藏 ∪ 錯題（清除其他條件）
    await goPlanner(p, '?new=1&goal=custom');
    await wzNext(p);
    await p.click('[data-wz="personal"][data-v="fav"]');
    await p.click('[data-wz="personal"][data-v="wrong"]');
    const n3 = num(await p.textContent('[data-n="senses"]'));
    await c.close();
    const ents = ids => new Set(ids.map(entryOf)).size;
    const keep = pick.filter(sid => !mastered.includes(sid));
    const union = new Set(fav.concat(wrong).map(cid)).size;
    const ok = n1.s === keep.length && n1.e === ents(keep) && n2.s === pick.length && n2.e === ents(pick) && n3 === union;
    return { ok, detail: `114＋115 原題單字（排除已熟練）：${n1.e} 詞條／${n1.s} 字義（獨立計算 ${ents(keep)}／${keep.length}）；不排除：${n2.e}／${n2.s}（${ents(pick)}／${pick.length}）；收藏∪錯題 ${n3}（${union}）` };
  });

  /* ============================================================ S03 */
  await step('S03', '剩餘學習量', '剩餘學習量：已學過的字義（字庫標記、單字卡、智慧複習）不必重學，已熟練排除；預覽的範圍與剩餘數＝獨立計算', async () => {
    const t = T0 - 5 * DAY;
    const marked = MC.slice(0, 10), fc = MC.slice(10, 14), srs = MC.slice(14, 22), mast = MC.slice(22, 25);
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: marked.map(sid => senseRec(sid, 2, t)).concat(mast.map(sid => senseRec(sid, 4, t))),
      logs: fc.map((sid, i) => fcLog(`FXF-${i}`, sid, 'good', t + i)).concat(dueLogs(srs, t)) }));
    await goPlanner(p, '?new=1&goal=gsat');
    await p.click('[data-wz-act="quick"]'); await p.waitForSelector('[data-preview]');
    const scope = await pv(p, 'scope'), rem = num(await pv(p, 'remaining'));
    await c.close();
    const mastU = new Set(mast.map(cid));
    const scopeIds = ORIG_U.filter(sid => !mastU.has(sid));
    const studied = new Set(marked.concat(fc, srs).map(cid));
    const expRem = scopeIds.filter(sid => !studied.has(sid)).length;
    const expEnt = new Set(scopeIds.map(entryOf)).size;
    const ok = scope === `${expEnt.toLocaleString('en-US')} 詞條・${scopeIds.length.toLocaleString('en-US')} 字義` && rem === expRem;
    return { ok, detail: `範圍「${scope}」（獨立計算 ${expEnt} 詞條・${scopeIds.length} 字義）；剩餘 ${rem}（獨立計算 ${expRem}＝範圍 − 已學過 ${studied.size}）` };
  });

  /* ============================================================ S04 */
  await step('S04', '有效學習日', '有效學習日：每週學習日（週一～五）、自訂休息日、暫停期間都扣除；預覽天數＝獨立計算', async () => {
    const { c, p } = await fresh();
    await goPlanner(p, '?new=1&goal=custom');
    await wzNext(p); await wzNext(p);
    await p.click('[data-wz="endQuick"]:has-text("30 天")');
    await p.click('[data-wz="finalDays"][data-v="0"]');
    await wzNext(p);
    await p.click('[data-wz="weekdays"][data-v="6"]'); await p.click('[data-wz="weekdays"][data-v="0"]');
    await p.fill('[data-wz-new="rest"]', '2026-12-25'); await p.click('[data-wz-act="add-rest"]');
    await p.fill('[data-wz-new="pause-from"]', '2026-12-29'); await p.fill('[data-wz-new="pause-to"]', '2026-12-31'); await p.click('[data-wz-act="add-pause"]');
    await wzNext(p);
    const days = num(await pv(p, 'days'));
    const id = await wzSave(p);
    const plan = await getPlan(p, id);
    await c.close();
    let n = 0;
    for (let i = idxOfKey('2026-12-14'); i <= idxOfKey('2027-01-12'); i++) {
      const k = keyOfIdx(i), wd = wdOfKey(k);
      if (wd === 0 || wd === 6 || k === '2026-12-25' || (k >= '2026-12-29' && k <= '2026-12-31')) continue;
      n++;
    }
    const ok = days === n && plan.load.weekdays.join() === '1,2,3,4,5' && plan.load.restDays.join() === '2026-12-25' && plan.load.pauses.length === 1 && plan.load.pauses[0].from === '2026-12-29';
    return { ok, detail: `預覽有效學習日 ${days} 天（獨立計算 ${n} 天：12/14～1/12 的週一～五，扣除 12/25 與 12/29～12/31）` };
  });

  /* ============================================================ S05 */
  await step('S05', '休息日與總複習', '日曆可把未來的日子設為休息日（再取消）；考前總複習 7 天（1/15～1/21）不排新字義、安排重點；總複習加練不改長期 FSRS 排程', async () => {
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p, '?tab=calendar');
    await p.click('[data-pl-calmode="month"]'); await p.waitForTimeout(150);
    await p.click('[data-pl-day="2026-12-20"]'); await p.waitForSelector('[data-pl-daydetail="2026-12-20"]');
    await p.click('[data-pl-daydetail] [data-pl-act="rest-day"]'); await p.waitForTimeout(600);
    const restCls = await p.getAttribute('[data-pl-day="2026-12-20"]', 'class');
    const p1 = await getPlan(p, id);
    await p.click('[data-pl-daydetail] [data-pl-act="unrest-day"]'); await p.waitForTimeout(600);
    const p2 = await getPlan(p, id);
    const todayEditable = await (async () => { await p.click('[data-pl-day="2026-12-14"]'); await p.waitForSelector('[data-pl-daydetail="2026-12-14"]'); return !!(await p.$('[data-pl-daydetail] [data-pl-act="rest-day"]')); })();
    await p.click('[data-pl-calnav="1"]'); await p.waitForTimeout(150);
    const finalCells = await p.$$eval('.pl-cal-day.t-final', els => els.map(e => e.dataset.plDay));
    // 跳到 2027-01-16（考前總複習第 2 天），匯入穩定（未到期）的複習紀錄
    const FIN = Date.UTC(2027, 0, 16, 2, 0);
    await c.clock.setSystemTime(new Date(FIN));
    const stable = MC.slice(40, 52);
    await importBackup(p, backup({ logs: stableLogs(stable, FIN) }));
    await goPlanner(p);
    const st = await statusOf(p, id);
    const remind = ws(await p.textContent('[data-pl-remind]').catch(() => ''));
    const fin = st.tasks.find(t => t.key === 'final'), nw = st.tasks.find(t => t.key === 'new');
    const before = await plEval(p, (Eg, Ps, Sr, ids) => ids.map(sid => { const s = Sr.getState(sid); return s && [sid, s.due, s.reps, JSON.stringify(s.mem)]; }), stable);
    await startTask(p, 'final');
    await p.waitForSelector('#fc-card', { timeout: 15000 });
    const rated = [];
    for (let i = 0; i < fin.target; i++) rated.push(await rvRate(p, 'good'));
    const after = await plEval(p, (Eg, Ps, Sr, ids) => ids.map(sid => { const s = Sr.getState(sid); return s && [sid, s.due, s.reps, JSON.stringify(s.mem)]; }), stable);
    const logs = (await idbAll(p, 'reviewLogs')).filter(l => l.at >= FIN && l.source === 'srs');
    await c.close();
    const expFinal = []; for (let i = idxOfKey('2027-01-15'); i <= idxOfKey('2027-01-21'); i++) expFinal.push(keyOfIdx(i));
    const ok = /t-rest/.test(restCls) && p1.load.restDays.includes('2026-12-20') && !p2.load.restDays.includes('2026-12-20') && !todayEditable
      && JSON.stringify(finalCells) === JSON.stringify(expFinal) && st.type === 'final' && nw.target === 0 && fin && fin.target > 0
      && /距離 116 學測 還有 6 天/.test(remind) && rated.every(sid => stable.includes(sid)) && JSON.stringify(before) === JSON.stringify(after)
      && logs.length === fin.target && logs.every(l => l.practice === true);
    return { ok, detail: `休息日設定／取消 ${p1.load.restDays.join()}→${p2.load.restDays.join() || '無'}；總複習格 ${finalCells.join('、')}；1/16 類型 ${st.type}、新字義 ${nw.target}、重點 ${fin && fin.target}；倒數「${(remind.match(/距離[^。]*。/) || [''])[0]}」；加練 ${logs.length} 次（practice=${logs.map(l => l.practice).join()}），FSRS 排程不變 ${JSON.stringify(before) === JSON.stringify(after)}` };
  });

  /* ============================================================ S06 */
  await step('S06', '任務生成', '每日任務：複習＝範圍內到期數；新字義＝⌈剩餘÷有效學習日⌉ 但不超過上限；錯題沒有時「今天沒有安排」；首頁顯示計畫區塊', async () => {
    const due = MC.slice(60, 72);
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: dueLogs(due) }));
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    const rv = await taskCount(p, 'review'), nw = await taskCount(p, 'new'), qz = await taskCount(p, 'quiz'), er = await taskCount(p, 'errors');
    const cont = await p.getAttribute('[data-pl-continue]', 'data-pl-task');
    const states = await idbAll(p, 'reviewStates');
    const dueNow = states.filter(s => s.due <= T0 + 10 * MIN).length;
    const home = await homePlan(p, id);
    await c.close();
    const learnDays = idxOfKey('2027-01-14') - idxOfKey('2026-12-14') + 1;
    const expNew = Math.min(20, Math.ceil((ORIG_U.length - due.length) / learnDays));
    const ok = rv.target === due.length && dueNow === due.length && nw.target === expNew && nw.done === 0 && qz.target === 10 && er.target === 0 && /今天沒有安排/.test(er.text)
      && cont === 'review' && /學測倒數\s*39 天/.test(home) && /繼續今日學習/.test(home);
    return { ok, detail: `複習 ${rv.text}（到期 ${dueNow}）；新字義 ${nw.text}（⌈${ORIG_U.length - due.length}÷${learnDays}⌉＝${Math.ceil((ORIG_U.length - due.length) / learnDays)}，上限 20）；測驗 ${qz.text}；錯題「${er.text}」；繼續→${cont}；首頁「${home.slice(0, 80)}…」` };
  });

  /* ============================================================ S07 */
  await step('S07', '單字卡同步', '單字卡同步：從計畫開始新字義；只翻面不評價不算完成；評價 3 張後完成 3；只用計畫範圍內的字義；首頁同步更新', async () => {
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    await startTask(p, 'new');
    await p.waitForSelector('#fc-card', { timeout: 15000 });
    const label = ws(await p.textContent('.main'));
    await p.focus('#fc-card').catch(() => {}); await p.keyboard.press('Space'); await p.waitForTimeout(300);
    await goPlanner(p);
    const a = await taskCount(p, 'new');
    await startTask(p, 'new');
    await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 3);
    await goPlanner(p);
    const b = await taskCount(p, 'new');
    const plan = await getPlan(p, id);
    const logs = (await idbAll(p, 'reviewLogs')).filter(l => l.source === 'flashcards');
    await homePlan(p, id);
    const home = `新字義 ${(await taskCount(p, 'new')).text}`;
    await c.close();
    const inScope = logs.every(l => plan.senseIds.includes(l.senseId));
    const ok = /準備學測・新字義/.test(label) && a.done === 0 && b.done === 3 && logs.length === 3 && new Set(logs.map(l => l.senseId)).size === 3 && inScope && /新字義\s*3\s*\/\s*20/.test(home);
    return { ok, detail: `單字卡標題含「準備學測・新字義」；只翻面後 ${a.text}；評價 3 張後 ${b.text}；單字卡紀錄 ${logs.length} 筆皆在範圍內 ${inScope}；首頁「${(home.match(/新字義[^預]*/) || [''])[0].trim()}」` };
  });

  /* ============================================================ S08 */
  await step('S08', '智慧複習同步', '智慧複習同步：從計畫開始到期複習（計畫專用一輪）；評分 2 張後複習完成 2；排程照常更新', async () => {
    const due = MC.slice(80, 92);
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: dueLogs(due) }));
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    await startTask(p, 'review');
    await p.waitForSelector('#fc-card', { timeout: 15000 });
    const sess = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.srs.session.v1') || 'null'));
    const r1 = await rvRate(p, 'good'), r2 = await rvRate(p, 'good');
    await goPlanner(p);
    const rv = await taskCount(p, 'review');
    const logs = (await idbAll(p, 'reviewLogs')).filter(l => l.source === 'srs' && l.at >= T0);
    await c.close();
    const ok = sess && sess.kind === 'plan' && sess.planId === id && due.includes(r1) && due.includes(r2) && rv.done === 2 && rv.target === 12 && logs.length === 2 && logs.every(l => !l.practice);
    return { ok, detail: `複習一輪 kind=${sess && sess.kind}、planId 相符 ${sess && sess.planId === id}；評分 ${r1}、${r2}；計畫顯示 ${rv.text}；新增智慧複習紀錄 ${logs.length} 筆（正式評分）` };
  });

  /* ============================================================ S09 */
  await step('S09', '測驗與錯題同步', '測驗與錯題同步：錯題任務以重新測驗出題、完成量＝重新作答的錯題字義；自我測驗任務只出計畫範圍內學過的字義；測驗不改 FSRS', async () => {
    const learned = MC.slice(100, 130), wrong = MC.slice(130, 133);
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: dueLogs(learned, T0 - 4 * DAY), quiz: { version: 1, attempts: [], results: wrong.map((sid, i) => qRes(`QE${i}-0`, sid, 'wrong', T0 - DAY + i)) } }));
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    const er0 = await taskCount(p, 'errors');
    const rs0 = (await records(p)).rs;
    await startTask(p, 'errors');
    await p.waitForSelector('.qz-card', { timeout: 20000 });
    const eq = await finishQuiz(p, i => i !== 1);
    await goPlanner(p);
    const er1 = await taskCount(p, 'errors');
    await startTask(p, 'quiz');
    await p.waitForSelector('.qz-card', { timeout: 20000 });
    const qq = await finishQuiz(p, () => true);
    await goPlanner(p);
    const qz1 = await taskCount(p, 'quiz');
    const plan = await getPlan(p, id);
    const res = (await idbAll(p, 'quizResults')).filter(r => r.at >= T0 && r.outcome !== 'unanswered');
    const rs1 = (await records(p)).rs;
    await c.close();
    const wrongU = wrong.map(cid);
    const errSenses = new Set(res.filter(r => wrongU.includes(cid(r.senseId))).map(r => cid(r.senseId)));
    const quizN = res.filter(r => plan.senseIds.includes(cid(r.senseId)) && !wrongU.includes(cid(r.senseId))).length;
    const quizSids = new Set(qq.flatMap(q => (q.pairs ? q.pairs.map(x => x.senseId) : [q.senseId])).filter(Boolean).map(cid));
    const learnedSet = new Set(learned.concat(wrong).map(cid));
    const ok = er0.target === 3 && eq.length >= 1 && er1.done === errSenses.size && errSenses.size === 3 && qz1.done === Math.min(qz1.target, quizN) && quizN > 0
      && [...quizSids].every(sid => plan.senseIds.includes(sid) && learnedSet.has(sid)) && rs0 === rs1;
    return { ok, detail: `錯題任務 ${er0.text} → ${er1.text}（重新作答的錯題字義 ${errSenses.size}）；自我測驗 ${qq.length} 題 → ${qz1.text}（範圍內非錯題作答 ${quizN}）；測驗字義都在範圍內且學過；FSRS 排程不變 ${rs0 === rs1}` };
  });

  /* ============================================================ S10 */
  await step('S10', '重新分配', '自動重新分配：115 年度原題字義、30 天：第 1 天目標 ⌈234÷30⌉＝8 只完成 2、隔一天沒開網站，第 3 天目標依剩餘量重算為 ⌈232÷28⌉＝9；過去的目標與完成量不被改寫、沒開網站的日子不補紀錄；FSRS 排程不變', async () => {
    const { c, p } = await fresh();
    await goPlanner(p, '?new=1&goal=year');
    await wzNext(p);
    await p.click('[data-wz="kinds"][data-v="original"]');
    await wzNext(p);
    await p.click('[data-wz="endQuick"]:has-text("30 天")');
    await wzNext(p); await wzNext(p);
    const id = await wzSave(p);
    await goPlanner(p);
    const d1 = await taskCount(p, 'new');
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 2);
    await goPlanner(p);
    const d1b = await taskCount(p, 'new');
    const before = await records(p);
    await c.clock.setSystemTime(new Date(T0 + 2 * DAY));
    await p.reload(); await p.waitForSelector('.home-stats, .stats, .pl-view'); await plReady(p);
    await goPlanner(p);
    const d3 = await taskCount(p, 'new');
    const snap1 = await getDay(p, id, '2026-12-14'), snap2 = await getDay(p, id, '2026-12-15');
    const after = await records(p);
    await goPlanner(p, '?tab=calendar&day=2026-12-14');
    const past = ws(await p.textContent('[data-pl-daydetail]'));
    const pastBtn = await p.$('[data-pl-daydetail] [data-pl-act]');
    await goPlanner(p, '?tab=calendar&day=2026-12-15');
    const missed = ws(await p.textContent('[data-pl-daydetail]'));
    await c.close();
    const y115 = ORIG.filter(sid => { const { s } = senseById.get(sid); return (s.source && s.source.year || s.year) === 115; }).length;
    const exp1 = Math.ceil(y115 / 30), exp3 = Math.ceil((y115 - 2) / 28);
    const s1 = snap1 && snap1.tasks.find(t => t.key === 'new');
    const ok = d1.target === exp1 && d1b.done === 2 && d3.target === exp3 && d3.done === 0 && s1 && s1.target === exp1 && s1.done === 2 && !snap2
      && before.rs === after.rs && before.logs === after.logs && /過去的紀錄不能修改/.test(past) && !pastBtn && /沒有開啟網站/.test(missed);
    return { ok, detail: `第 1 天 ${d1.text}→${d1b.text}（⌈${y115}÷30⌉＝${exp1}）；第 3 天 ${d3.text}（⌈${y115 - 2}÷28⌉＝${exp3}）；12/14 快照 目標 ${s1 && s1.target}／完成 ${s1 && s1.done}；12/15 快照 ${snap2 ? '有' : '無'}；排程與作答紀錄不變 ${before.rs === after.rs && before.logs === after.logs}` };
  });

  /* ============================================================ S11 */
  await step('S11', '過重處理', '過重處理：時間不夠時明確提示並提供選項（套用後才儲存）；到期複習過多時新字義先調降並說明、超過上限的留到之後；範圍不縮小、不標記熟練', async () => {
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    const w = ws(await p.textContent('[data-warn="behind"]'));
    const fixVal = await p.getAttribute('[data-warn="behind"] [data-pl-fix="set-cap"]', 'data-value');
    await p.click('[data-warn="behind"] [data-pl-fix="set-cap"]');
    await wzStep(p, 5);
    const pace = num(await pv(p, 'pace'));
    const unchanged = (await getPlan(p, id)).load.newPerDay;
    await wzSave(p);
    const after = await getPlan(p, id);
    const st = await statusOf(p, id);
    const ss = (await idbAll(p, 'senseStates')).length;
    await c.close();
    // 到期複習很多：150 個到期，每日 30 分鐘、複習上限 120
    const due = MC.slice(0, 150);
    const x = await fresh();
    await importBackup(x.p, backup({ logs: dueLogs(due) }));
    const id2 = await quickPlan(x.p, 'gsat');
    await goPlanner(x.p);
    const rv = await taskCount(x.p, 'review'), nw = await taskCount(x.p, 'new');
    const budget = ws(await x.p.textContent('[data-warn="budget"]').catch(() => ''));
    const backlog = await x.p.$('[data-warn="backlog"]');
    const plan2 = await getPlan(x.p, id2);
    await x.c.close();
    const learnDays = 32;
    const expFix = Math.ceil(ORIG_U.length / learnDays);
    const expNew = Math.floor((30 * 60 - 120 * 10 - 10 * 15) / 30);
    const ok = /可能無法如期完成/.test(w) && Number(fixVal) === expFix && unchanged === 20 && pace === expFix && after.load.newPerDay === expFix && after.senseIds.length === ORIG_U.length
      && !st.warnings.includes('behind') && ss === 0
      && rv.target === 120 && nw.target === expNew && /目標沒有縮小/.test(budget) && !!backlog && plan2.senseIds.length === ORIG_U.length;
    return { ok, detail: `落後提示＋選項「上限改為 ${fixVal}」（⌈${ORIG_U.length}÷${learnDays}⌉＝${expFix}），按下前計畫仍為 ${unchanged}；儲存後 ${after.load.newPerDay}、落後提示消失 ${!st.warnings.includes('behind')}、熟悉度紀錄 ${ss} 筆；複習過多：複習 ${rv.text}、新字義 ${nw.text}（時間預算 ⌊(1800−1200−150)÷30⌋＝${expNew}），範圍仍 ${plan2.senseIds.length}` };
  });

  /* ============================================================ S12 */
  await step('S12', '暫停與恢復', '暫停：不安排任務也不算缺席；暫停 3 天後恢復，暫停期間記錄為 12/14～12/16，剩餘學習日依實際重算；紀錄保留', async () => {
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p, '?tab=plans');
    await p.click(`[data-plan-card="${id}"] [data-pl-act="pause"]`); await p.waitForTimeout(600);
    const grp = ws(await p.textContent('#pl-g-paused').catch(() => ''));
    await goPlanner(p);
    const st1 = await statusOf(p, id);
    const hero = ws(await p.textContent('[data-pl-hero]'));
    await c.clock.setSystemTime(new Date(T0 + 3 * DAY));
    await p.reload(); await plReady(p);
    await goPlanner(p);
    await p.click('[data-pl-hero] [data-pl-act="resume"]'); await p.waitForTimeout(700);
    const plan = await getPlan(p, id);
    const st2 = await statusOf(p, id);
    await c.close();
    const expDays = idxOfKey('2027-01-14') - idxOfKey('2026-12-17') + 1;
    const ok = /暫停中/.test(grp) && st1.type === 'paused' && st1.tasks.every(t => t.target === 0) && /恢復計畫/.test(hero)
      && plan.status === 'active' && plan.load.pauses.length === 1 && plan.load.pauses[0].from === '2026-12-14' && plan.load.pauses[0].to === '2026-12-16'
      && st2.type === 'study' && st2.pace.learnDaysLeft === expDays && plan.history.map(h => h.type).join() === 'create,pause,resume';
    return { ok, detail: `暫停中任務目標 ${st1.tasks.map(t => t.target).join('+')}；恢復後暫停期間 ${plan.load.pauses.map(x => `${x.from}～${x.to}`).join()}；剩餘學習日 ${st2.pace.learnDaysLeft}（獨立計算 ${expDays}）；修改紀錄 ${plan.history.map(h => h.type).join('→')}` };
  });

  /* ============================================================ S13 */
  await step('S13', '多重計畫', '多重計畫：同一字義在兩個計畫都算完成、全站統計不重複；設定主要計畫；複製、封存、取消封存', async () => {
    const { c, p } = await fresh();
    const a = await quickPlan(p, 'gsat');
    const b = await quickPlan(p, 'all');
    await goPlanner(p);
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 2);
    await goPlanner(p);
    const sa = await statusOf(p, a), sb = await statusOf(p, b);
    const glob = ws(await p.textContent('[data-global-today]'));
    const sel = await p.$$eval('[data-pl-sel]', els => els.length);
    await goPlanner(p, '?tab=plans');
    await p.click(`[data-plan-card="${b}"] [data-pl-act="primary"]`); await p.waitForTimeout(300);
    await homePlan(p, b);
    await goPlanner(p, '?tab=plans');
    await p.click(`[data-plan-card="${a}"] [data-pl-act="duplicate"]`);
    await p.waitForSelector('[data-pl-detail]'); const copy = await p.getAttribute('[data-pl-detail]', 'data-pl-detail');
    await goPlanner(p, '?tab=plans');
    await p.click(`[data-plan-card="${copy}"] [data-pl-act="archive"]`); await p.waitForTimeout(500);
    const archived = ws(await p.textContent('#pl-g-archived').catch(() => ''));
    await p.click(`[data-plan-card="${copy}"] [data-pl-act="unarchive"]`); await p.waitForTimeout(500);
    const plans = await allPlans(p);
    const prim = await plEval(p, (Eg, Ps) => Ps.getSettings().primaryId);
    await c.close();
    const na = sa.tasks.find(t => t.key === 'new').done, nb = sb.tasks.find(t => t.key === 'new').done;
    const cp = plans.find(x => x.id === copy);
    const ok = na === 2 && nb === 2 && /全站共學習 2 個字義/.test(glob) && sel === 2 && prim === b && /已封存/.test(archived) && cp && cp.status === 'active' && /（副本）/.test(cp.name) && plans.length === 3
      && cp.senseIds.length === ORIG_U.length;
    return { ok, detail: `兩個計畫的新字義完成各 ${na}、${nb}；「${(glob.match(/今天全站共學習[^（]*/) || [''])[0]}」；主要計畫改為第 2 個 ${prim === b}；複製「${cp && cp.name}」、封存後取消封存 ${cp && cp.status}；共 ${plans.length} 個計畫` };
  });

  /* ============================================================ S14 */
  await step('S14', '去重', '去重：同一字義同一天多次評價只算一次、只歸入一個任務；重複匯入同一份備份不會重複計算紀錄或計畫', async () => {
    const X = MC[200], Y = MC[201];
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: [srsLog('FXY-0', Y, 'good', T0 - 5 * DAY, { queue: 'new' })] }));
    const id = await quickPlan(p, 'gsat');
    const fx = backup({ logs: [fcLog('FXX-1', X, 'again', T0 - 30 * MIN), fcLog('FXX-2', X, 'good', T0 - 20 * MIN), srsLog('FXX-3', X, 'good', T0 - 10 * MIN, { queue: 'new' }), srsLog('FXY-1', Y, 'good', T0 - 5 * MIN)] });
    await importBackup(p, fx);
    await importBackup(p, fx);
    await goPlanner(p);
    const nw = await taskCount(p, 'new'), rv = await taskCount(p, 'review');
    const ex = await exportBackup(p, 'dedupe-export.json');
    await importBackup(p, ex); await importBackup(p, ex);
    const plans = await allPlans(p);
    const days = (await metaKeys(p)).filter(k => k.startsWith('planDay:'));
    const logs = await idbAll(p, 'reviewLogs');
    await goPlanner(p);
    const nw2 = await taskCount(p, 'new');
    await c.close();
    const ok = nw.done === 1 && rv.done === 1 && logs.length === 5 && plans.length === 1 && plans[0].id === id && days.length === ex.planner.days.length && nw2.done === 1;
    return { ok, detail: `同一字義 3 筆紀錄 → 新字義 ${nw.text}、複習 ${rv.text}；匯入兩次後作答紀錄 ${logs.length} 筆；備份再匯入兩次後計畫 ${plans.length} 個、每日紀錄 ${days.length} 筆（備份內 ${ex.planner.days.length}）` };
  });

  /* ============================================================ S15 */
  await step('S15', '刪除保留紀錄', '刪除計畫只刪計畫與它的每日任務紀錄；熟悉度、收藏、作答紀錄、FSRS 排程、測驗結果全部保留', async () => {
    const t = T0 - 3 * DAY;
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: MC.slice(0, 6).map((sid, i) => senseRec(sid, 1 + (i % 4), t, i % 2 === 0)), entries: [{ id: entryOf(MC[0]), fav: true, favAt: t, updatedAt: t }],
      logs: dueLogs(MC.slice(10, 22)), quiz: { version: 1, attempts: [], results: [qRes('QD0-0', MC[30], 'wrong', t), qRes('QD1-0', MC[31], 'correct', t)] } }));
    const keep = await quickPlan(p, 'all');
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    await p.click(`[data-pl-sel="${id}"]`);
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 2);
    await goPlanner(p);
    const before = await records(p);
    const daysBefore = (await metaKeys(p)).filter(k => k.startsWith('planDay:'));
    await goPlanner(p, `?plan=${id}`);
    await p.click('.pl-detail-acts [data-pl-act="delete"]');
    const modalTxt = ws(await p.textContent('.modal'));
    await p.click('.modal-actions .btn.danger-solid');
    await p.waitForSelector('[data-plan-card]'); await p.waitForTimeout(500);
    const after = await records(p);
    const daysAfter = (await metaKeys(p)).filter(k => k.startsWith('planDay:'));
    const plans = await allPlans(p);
    await c.close();
    const same = ['ss', 'es', 'logs', 'rs', 'qr'].filter(k => before[k] === after[k]);
    const ok = same.length === 5 && plans.length === 1 && plans[0].id === keep && daysBefore.some(k => k.includes(id)) && !daysAfter.some(k => k.includes(id)) && daysAfter.some(k => k.includes(keep))
      && /完整保留/.test(modalTxt) && JSON.parse(before.logs).length === 14;
    return { ok, detail: `刪除前後相同：${same.join('、')}（熟悉度、收藏、作答紀錄 ${JSON.parse(before.logs).length} 筆、排程、測驗）；剩下的計畫 ${plans.length} 個；被刪計畫的每日紀錄 ${daysBefore.filter(k => k.includes(id)).length}→${daysAfter.filter(k => k.includes(id)).length}，另一個計畫保留 ${daysAfter.filter(k => k.includes(keep)).length}` };
  });

  /* ============================================================ S16 */
  await step('S16', '日期邊界', '日期邊界：臺北午夜換日（23:59 評價算前一天）；閏年 2/29；計畫結束與學測已過時不顯示負數倒數，沒有公告日期時不自行推測', async () => {
    // 1) 午夜換日
    const NIGHT = Date.UTC(2026, 11, 14, 15, 58, 30);
    const { c, p } = await fresh(DESK, { clock: NIGHT });
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 1);
    const t1 = await p.evaluate(() => Date.now());
    await c.clock.fastForward(Math.max(0, Date.UTC(2026, 11, 14, 16, 0, 5) - t1));
    await p.waitForTimeout(400);
    await goPlanner(p);
    const st = await statusOf(p, id);
    const snap = await getDay(p, id, '2026-12-14');
    const nw = await taskCount(p, 'new');
    // 2) 計畫結束、學測已過
    await c.clock.setSystemTime(new Date(Date.UTC(2027, 0, 25, 2, 0)));
    await p.reload(); await plReady(p);
    await goPlanner(p);
    const txt = await mainText(p);
    const daysLeft = ws(await p.textContent('[data-days-left]'));
    const examLeft = await p.$('[data-exam-left]');
    const ended = await p.$('[data-warn="ended"]');
    await goPlanner(p, '?new=1&goal=gsat');
    await wzNext(p); await wzNext(p);
    const step3 = ws(await p.textContent('.pl-wizard'));
    const officialRadio = await p.$('[data-wz-exam="gsat-116"]');
    await c.close();
    // 3) 閏年
    const LEAP = Date.UTC(2028, 1, 28, 2, 0);
    const y = await fresh(DESK, { clock: LEAP });
    const id2 = await quickPlan(y.p, 'year');
    const plan2 = await getPlan(y.p, id2);
    await goPlanner(y.p, '?tab=calendar');
    await y.p.click('[data-pl-calmode="month"]'); await y.p.waitForTimeout(150);
    const leapCell = await y.p.$('[data-pl-day="2028-02-29"]');
    const feb = await y.p.$$eval('.pl-cal-day:not(.dim)', els => els.length);
    await y.c.close();
    const expEnd = keyOfIdx(idxOfKey('2028-02-28') + 59);
    const ok = st.today === idxOfKey('2026-12-15') && snap && snap.tasks.find(t => t.key === 'new').done === 1 && nw.done === 0
      && !/-\s?\d+\s*天/.test(txt) && /已結束/.test(daysLeft) && !examLeft && !!ended
      && !officialRadio && /本站不會自行推測考試日期/.test(step3)
      && plan2.dates.end === expEnd && !!leapCell && feb === 29;
    return { ok, detail: `23:59 評價 → 12/14 完成 ${snap && snap.tasks.find(t => t.key === 'new').done}、午夜後今天＝${keyOfIdx(st.today)}、新字義 ${nw.text}；1/25：完成日「${daysLeft}」、學測倒數 ${examLeft ? '顯示' : '不顯示'}、沒有負數；精靈沒有已過的官方日期；閏年：結束日 ${plan2.dates.end}（獨立計算 ${expEnd}）、2 月 ${feb} 格含 2/29` };
  });

  /* ============================================================ S17 */
  await step('S17', '時間統計', '時間統計：離開 10 分鐘後才評價只計 2 分鐘；新使用者顯示「初始估算值」並說明只是估計', async () => {
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    const note = ws(await p.textContent('.pl-chart-card .pl-note'));
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await p.focus('#fc-card').catch(() => {}); await p.keyboard.press('Space'); await p.waitForTimeout(200);
    await c.clock.fastForward(10 * MIN);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
    await fcRate(p, 1);
    const logs = (await idbAll(p, 'reviewLogs')).filter(l => l.source === 'flashcards');
    await goPlanner(p);
    const st = await statusOf(p, id);
    await c.close();
    const raw = logs.map(l => l.elapsedMs || 0);
    const capped = raw.reduce((n, v) => n + Math.min(v, 120000), 0);
    const ok = /初始估算值/.test(note) && /不是確定的時間/.test(note) && logs.length === 2 && st.ms <= 2 * 120000 && st.ms === capped;
    return { ok, detail: `作答紀錄的時間 ${raw.map(v => Math.round(v / 1000) + ' 秒').join('、')} → 計畫有效時間 ${Math.round(st.ms / 1000)} 秒（每次最多 120 秒）；說明「${note.slice(0, 30)}…」` };
  });

  /* ============================================================ S18 */
  await step('S18', 'JSON 備份還原', '備份 v4 含學習計畫與每日紀錄；清除全部紀錄後以備份還原，計畫、主要計畫、休息日、暫停、完成量完全相同；重複匯入不重複', async () => {
    const { c, p } = await fresh();
    const a = await quickPlan(p, 'gsat');
    const b = await quickPlan(p, 'year');
    await goPlanner(p, '?tab=plans');
    await p.click(`[data-plan-card="${b}"] [data-pl-act="pause"]`); await p.waitForTimeout(500);
    await goPlanner(p, '?tab=calendar&day=2026-12-24');
    await p.click('[data-pl-daydetail] [data-pl-act="rest-day"]'); await p.waitForTimeout(500);
    await goPlanner(p);
    await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await fcRate(p, 2);
    await goPlanner(p);
    const ex = await exportBackup(p, 'planner-export.json');
    const plansBefore = JSON.stringify(await allPlans(p));
    const dayCore = () => plEval(p, (Eg, Ps) => JSON.stringify(Ps.allDays().map(d => [d.key, d.type, d.tasks.map(t => [t.key, t.target, t.done])]).sort()));
    const daysBefore = await dayCore();
    await clearAll(p);
    await goPlanner(p);
    const emptyAfterClear = !!(await p.$('[data-pl-empty]'));
    const txt = await importBackup(p, ex);
    await importBackup(p, ex, 'replace');
    const plansAfter = JSON.stringify(await allPlans(p));
    const daysAfter = await dayCore();
    const prim = await plEval(p, (Eg, Ps) => Ps.getSettings().primaryId);
    await goPlanner(p);
    const nw = await taskCount(p, 'new');
    await c.close();
    const ok = ex.formatVersion >= 4 && ex.app.phase >= 6 && ex.planner && ex.planner.plans.length === 2 && ex.planner.days.length >= 1 && emptyAfterClear && /學習計畫/.test(txt)
      && plansBefore === plansAfter && daysBefore === daysAfter && prim === a && nw.done === 2;
    return { ok, detail: `匯出 v${ex.formatVersion}：計畫 ${ex.planner && ex.planner.plans.length}、每日紀錄 ${ex.planner && ex.planner.days.length}；清除後空白 ${emptyAfterClear}；還原（合併＋取代）後計畫相同 ${plansBefore === plansAfter}、每日紀錄相同 ${daysBefore === daysAfter}、主要計畫 ${prim === a}、新字義 ${nw.text}` };
  });

  /* ============================================================ S19 */
  await step('S19', '舊版相容', '舊版備份（v1～v3，沒有學習計畫）可匯入且不影響目前的計畫；更新版本（v5）的備份拒絕匯入', async () => {
    const t = T0 - 3 * DAY;
    const { c, p } = await fresh();
    const id = await quickPlan(p, 'gsat');
    const txt3 = await importBackup(p, backup({ formatVersion: 3, senses: [senseRec(MC[5], 2, t)], logs: dueLogs(MC.slice(6, 9)), quiz: { version: 1, attempts: [], results: [qRes('QO0-0', MC[10], 'wrong', t)] } }));
    const txt2 = await importBackup(p, backup({ formatVersion: 2, senses: [senseRec(MC[11], 3, t)], logs: [] }));
    const txt1 = await importBackup(p, backup({ formatVersion: 1, senses: [senseRec(MC[12], 1, t)] }), 'replace');
    const plans = await allPlans(p);
    const ss = await idbAll(p, 'senseStates');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    await p.setInputFiles('#import-file', { name: 'future.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup({ formatVersion: 99 }))) }); // Phase 7 起 v5 為正式格式，改用更新的未知版本
    await p.waitForTimeout(600);
    const rejected = !(await p.$('.modal input[name="imode"]'));
    const toastTxt = ws(await p.evaluate(() => [...document.querySelectorAll('.toast, .modal')].map(e => e.textContent).join(' ')));
    await c.close();
    const keepTxt = s => /舊版備份沒有學習計畫，目前的計畫會保留/.test(s);
    const ok = keepTxt(txt3) && keepTxt(txt2) && keepTxt(txt1) && plans.length === 1 && plans[0].id === id && ss.length === 1 && ss[0].id === MC[12] && rejected;
    return { ok, detail: `v3／v2／v1 匯入對話框都說明「目前的計畫會保留」；v1 以取代模式匯入後計畫 ${plans.length} 個、字義紀錄 ${ss.length} 筆；未知新版（v99）拒絕 ${rejected}（${toastTxt.slice(0, 40)}）` };
  });

  /* ============================================================ S20 */
  await step('S20', '資料隔離', '兩個獨立的瀏覽器環境：各自的計畫與紀錄互不影響', async () => {
    const A = await fresh(DESK, { tag: 'A' }), B = await fresh(DESK, { tag: 'B' });
    const ida = await quickPlan(A.p, 'gsat');
    await goPlanner(A.p); await startTask(A.p, 'new'); await A.p.waitForSelector('#fc-card', { timeout: 15000 }); await fcRate(A.p, 2);
    await goPlanner(B.p);
    const bEmpty = !!(await B.p.$('[data-pl-empty]'));
    const idb = await quickPlan(B.p, 'year');
    const pa = (await allPlans(A.p)).map(x => x.id), pb = (await allPlans(B.p)).map(x => x.id);
    const la = (await idbAll(A.p, 'reviewLogs')).length, lb = (await idbAll(B.p, 'reviewLogs')).length;
    await A.c.close(); await B.c.close();
    const ok = bEmpty && pa.join() === ida && pb.join() === idb && la === 2 && lb === 0;
    return { ok, detail: `A：計畫 ${pa.length} 個、作答紀錄 ${la}；B：開啟時空白 ${bEmpty}，之後只有自己的計畫 ${pb.length} 個、作答紀錄 ${lb}` };
  });

  /* ============================================================ S21 */
  await step('S21', '新使用者', '新使用者從零開始：首頁只有建立入口（沒有假數據）、計畫頁空白狀態、弱點頁說明紀錄不足、不會自動建立計畫或寫入紀錄', async () => {
    const { c, p } = await fresh();
    const home = ws(await p.textContent('[data-home-sc="planner"]'));
    await goPlanner(p);
    const empty = !!(await p.$('[data-pl-empty]'));
    await goPlanner(p, '?tab=weak');
    const weakEmpty = !!(await p.$('[data-weak-empty]'));
    const weakPersonal = await p.$$eval('[data-weak]', els => els.map(e => e.dataset.weak));
    await goPlanner(p, '?tab=calendar');
    const calEmpty = !!(await p.$('[data-pl-empty]'));
    const plans = await idbAll(p, 'studyPlans');
    const mk = await metaKeys(p);
    const keys = mk.filter(k => /^planDay:|^plannerSettings$/.test(k));
    const mig = mk.includes('plannerMigration');
    const ss = await idbAll(p, 'senseStates');
    await c.close();
    const ok = /^學習計畫$/.test(home) && !/\d+\s*%|\d+\s*天/.test(home) && empty && weakEmpty && weakPersonal.every(k => k === 'highfreq') && calEmpty && plans.length === 0 && keys.length === 0 && ss.length === 0;
    return { ok, detail: `首頁「${home.slice(0, 50)}…」；計畫頁空白 ${empty}、日曆空白 ${calEmpty}、弱點頁說明紀錄不足 ${weakEmpty}（只顯示依字庫判斷的高頻清單）；資料庫計畫 ${plans.length}、每日紀錄與計畫設定 ${keys.length}、熟悉度 ${ss.length}（只寫入版本標記 plannerMigration：${mig}）` };
  });

  /* ============================================================ S22 */
  await step('S22', '手機與電腦介面', '手機（iPhone 13）、平板（820px）、電腦：今日任務、精靈各步驟、日曆、計畫列表沒有水平捲動；精靈底部按鈕不被導覽列遮住；導覽列有「學習計畫」', async () => {
    const out1 = [];
    for (const [tag, opts] of [['phone', PHONE], ['tablet', TABLET], ['desk', DESK]]) {
      const { c, p } = await fresh(opts, { tag });
      await importBackup(p, backup({ logs: dueLogs(MC.slice(0, 20)) }));
      await goPlanner(p, '?new=1&goal=gsat');
      const bad = [];
      for (let s = 1; s <= 5; s++) {
        if (!(await noHScroll(p))) bad.push('wizard' + s);
        if (s === 5) {
          const btn = await p.$('[data-wz-act="save"]'); const bb = await btn.boundingBox();
          const hit = await p.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return !!(el && el.closest('[data-wz-act="save"]')); }, [bb.x + bb.width / 2, bb.y + bb.height / 2]);
          if (!hit) bad.push('save-covered');
          await btn.click(); await p.waitForSelector('[data-pl-detail]');
        } else await wzNext(p);
      }
      if (!(await noHScroll(p))) bad.push('detail');
      for (const tb of ['today', 'plans', 'calendar', 'weak']) { await goPlanner(p, tb === 'today' ? '' : '?tab=' + tb); if (!(await noHScroll(p))) bad.push(tb); }
      await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="planner"]');
      if (!(await noHScroll(p))) bad.push('home');
      const navOk = await p.evaluate(() => [...document.querySelectorAll('a[href="#/planner"]')].some(a => /學習計畫/.test(a.textContent) && !/開發中/.test(a.textContent)));
      out1.push({ tag, bad, navOk });
      await c.close();
    }
    const ok = out1.every(x => !x.bad.length && x.navOk);
    return { ok, detail: out1.map(x => `${x.tag}：${x.bad.length ? '問題 ' + x.bad.join(',') : '無水平捲動'}、導覽 ${x.navOk}`).join('；') };
  });

  /* ============================================================ S23 */
  await step('S23', '深色模式', '深色模式：計畫頁、精靈、日曆、首頁區塊使用深色配色（文字與背景對比足夠）；圖表使用深色專用色', async () => {
    const lum = rgb => { const m = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const probe = async p => p.evaluate(() => {
      const g = (sel, prop) => { const el = document.querySelector(sel); return el ? getComputedStyle(el)[prop] : null; };
      return { theme: document.documentElement.getAttribute('data-theme'), heroBg: g('.pl-hero', 'backgroundColor'), heroFg: g('.pl-hero-name', 'color'), taskFg: g('.pl-task-name', 'color'), seg: g('.pl-col .seg.rv', 'backgroundColor') };
    });
    const L = await fresh(DESK, { tag: 'light' });
    await quickPlan(L.p, 'gsat'); await goPlanner(L.p);
    const light = await probe(L.p); await L.c.close();
    const D = await fresh(DESK, { tag: 'dark', theme: 'dark' });
    await quickPlan(D.p, 'gsat'); await goPlanner(D.p);
    const dark = await probe(D.p);
    await goPlanner(D.p, '?tab=calendar'); const calBg = await D.p.evaluate(() => getComputedStyle(document.querySelector('.pl-cal-day.today')).backgroundColor);
    await D.p.goto(base + '#/'); await D.p.waitForSelector('[data-home-sc="planner"]');
    const homeBg = await D.p.evaluate(() => getComputedStyle(document.querySelector('[data-home-sc="planner"]')).backgroundColor);
    await D.c.close();
    const ok = dark.theme === 'dark' && lum(dark.heroBg) < 0.1 && cr(dark.heroFg, dark.heroBg) >= 7 && cr(dark.taskFg, dark.heroBg) >= 4.5 && lum(homeBg) < 0.1 && lum(calBg) < 0.2 && dark.seg && light.seg && dark.seg !== light.seg;
    return { ok, detail: `深色：卡片背景 ${dark.heroBg}、標題對比 ${cr(dark.heroFg, dark.heroBg).toFixed(1)}:1、任務文字對比 ${cr(dark.taskFg, dark.heroBg).toFixed(1)}:1；圖表複習色 淺色 ${light.seg} → 深色 ${dark.seg}；首頁區塊 ${homeBg}` };
  });

  /* ============================================================ S24 */
  await step('S24', 'Phase 1～5 回歸', '既有功能仍正常：字庫、單字卡、智慧複習、自我測驗、錯題本、我的單字本、設定都能開啟；版本 v6.0.0 以上；學習分析可開啟（Phase 7 起已完成）', async () => {
    const { c, p } = await fresh();
    const seen = [];
    for (const [h, sel] of [['#/library', '.lib-results, .library, .entry-list, .results'], ['#/flashcards', '[data-fc="start"]'], ['#/review', '.rv-view'], ['#/quiz', '.qz-setup'], ['#/my', '.view'], ['#/my?tab=errors', '.eb-view'], ['#/settings?section=privacy', '[data-act="export"]'], ['#/analytics', '.an-view']]) {
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(base + h); await p.waitForSelector(sel, { timeout: 15000 }); seen.push(h);
    }
    await p.goto(base + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const ver = ws(await p.textContent('[data-k="site-version"]'));
    await c.close();
    const ok = seen.length === 8 && /v[6-9]\.\d+\.\d+/.test(ver);
    return { ok, detail: `開啟 ${seen.join('、')}；關於本站「${ver}」（Phase 1～5 與 2.1 的完整回歸測試另行執行，見測試報告）` };
  });

  /* ============================================================ S25 */
  // Phase 8.2 起：已開放題型可經 PR 修正或停用。Phase 8.2.1 起：待審題庫（學測模擬、熟字僻義）改用審查修訂稿，內容可變，
  // 但 questionId／entryId／senseId 不可變；通過審查的決定必須註明 Howard 確認（不可把 AI 審查結果當成教師核准）
  await step('S25', '原始檔案', '原始 111～115 HTML 與字庫與 main 分支逐位元組相同；待審題庫（學測模擬、熟字僻義）的題目 ID 不變，通過審查的決定都註明 Howard 確認', async () => {
    const files = ['111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html', 'lab/data/lexicon.json'];
    const git = spawnSync('git', ['-C', repoRoot, 'rev-parse', '--verify', 'origin/main'], { encoding: 'utf8' });
    if (git.status !== 0) return { ok: false, detail: '沒有 origin/main 可比對' };
    const show = f => spawnSync('git', ['-C', repoRoot, 'show', `origin/main:${f}`], { maxBuffer: 1 << 28 }).stdout;
    const diff = [], hashes = [];
    for (const f of files) {
      const cur = fs.readFileSync(path.join(repoRoot, f));
      if (sha(show(f)) !== sha(cur)) diff.push(f);
      hashes.push(`${path.basename(f)} ${sha(cur).slice(0, 10)}`);
    }
    const ids = buf => JSON.parse(buf).questions.map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).join(',');
    for (const f of ['lab/data/quiz/mock-gsat.json', 'lab/data/quiz/auto/rare-sense.json']) if (ids(show(f)) !== ids(fs.readFileSync(path.join(repoRoot, f)))) diff.push(f + '（題目 ID）');
    const dec = JSON.parse(fs.readFileSync(path.join(repoRoot, 'lab/data/quiz/review-overrides.json'))).decisions;
    const badApproved = Object.entries(dec).filter(([, d]) => d.reviewStatus === 'approved' && !/Howard/.test(d.note || '')).map(([k]) => k);
    const approved = Object.values(dec).filter(d => d.reviewStatus === 'approved').length;
    return { ok: !diff.length && !badApproved.length, detail: diff.length || badApproved.length ? `不同：${diff.join('、')}；未註明 Howard 的通過決定 ${badApproved.length}` : `${files.length} 個檔案相同（${hashes.slice(0, 6).join('；')}）；待審題庫 ID 相同；通過審查 ${approved} 題（都註明 Howard 確認）` };
  });

  /* ============================================================ S26 */
  await step('S26', '用字與署名', '學習計畫的所有畫面（精靈 5 步、今日、計畫列表、詳情與報告、日曆、弱點、首頁區塊、對話框）沒有「你／您」；頁尾署名三行逐字正確', async () => {
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: dueLogs(MC.slice(0, 15)), quiz: { version: 1, attempts: [], results: [qRes('QT0-0', MC[3], 'wrong', T0 - DAY)] } }));
    const texts = [];
    await goPlanner(p); texts.push(await mainText(p));
    await goPlanner(p, '?new=1&goal=gsat');
    for (let s = 1; s <= 5; s++) { texts.push(await mainText(p)); if (s < 5) await wzNext(p); }
    const id = await wzSave(p); texts.push(await mainText(p));
    await p.click('[data-pl-act="show-report"]'); await p.waitForSelector('[data-pl-report]'); texts.push(await mainText(p));
    await p.click('.pl-detail-acts [data-pl-act="complete"]'); await p.waitForSelector('.modal'); texts.push(await p.textContent('.modal')); await p.click('.modal-actions .btn.ghost');
    await p.click('.pl-detail-acts [data-pl-act="delete"]'); await p.waitForSelector('.modal'); texts.push(await p.textContent('.modal')); await p.click('.modal-actions .btn.ghost');
    for (const tb of ['', '?tab=plans', '?tab=calendar&day=2026-12-20', '?tab=weak']) { await goPlanner(p, tb); texts.push(await mainText(p)); }
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="planner"]'); texts.push(await mainText(p));
    const footer = await p.textContent('#site-footer');
    await c.close();
    const bad = texts.map((t, i) => (/[你您]/.test(t.replace(/[^一-鿿]/g, '')) ? i : -1)).filter(i => i >= 0);
    const credit = ['Designed & Developed by Howard Chang', "Kaohsiung Girls' Senior High School", 'Every word brings you one step closer.'].every(s => footer.includes(s));
    const she = texts.filter(t => /妳/.test(t)).length;
    return { ok: !bad.length && credit && she >= 8, detail: `檢查 ${texts.length} 個畫面：含「你／您」${bad.length ? bad.join(',') : '無'}、使用「妳」的畫面 ${she}；署名三行 ${credit}` };
  });

  /* ============================================================ S27 */
  await step('S27', 'Phase 5 待審題', '熟字僻義與學測模擬題只依已發布的教師審查決定開放（Phase 8.2.1 起 Howard 核准 75＋40 題；沒有核准時停用）；計畫的測驗任務不會出未核准或停用的題目，也不會產生任何審查決定', async () => {
    const PUBD = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/review-overrides.json'), 'utf8')).decisions || {};
    const approvedIds = new Set(Object.keys(PUBD).filter(k => PUBD[k].reviewStatus === 'approved'));
    const rareOpen = [...approvedIds].some(k => k.startsWith('rare-sense:')), mockOpen = [...approvedIds].some(k => k.startsWith('MOCK-'));
    const { c, p } = await fresh();
    await importBackup(p, backup({ logs: dueLogs(MC.slice(0, 40)) }));
    await quickPlan(p, 'gsat');
    await goPlanner(p);
    await startTask(p, 'quiz'); await p.waitForSelector('.qz-card', { timeout: 20000 });
    const d = await draftOf(p);
    const types = [...new Set(d.questions.map(q => q.type))];
    // 熟字僻義與學測模擬題：只能出已核准的題目；任何題型都不能出已發布為不通過的題目
    const notApproved = d.questions.filter(q => (q.type === 'rare-sense' || q.type === 'gsat-mock') && !approvedIds.has(q.questionId)).length;
    const rejected = d.questions.filter(q => PUBD[q.questionId] && PUBD[q.questionId].reviewStatus === 'rejected').length;
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(async () => { const m = await import(new URL('js/quiz/qstore.js', location.href).href); await m.clearDraft(); });
    await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup');
    await p.click('[data-qa="reset"]').catch(() => {});
    const rare = await p.getAttribute('.qz-setup [data-cfg="types"][data-v="rare-sense"]', 'aria-disabled');
    const mock = await p.getAttribute('.qz-setup [data-cfg="types"][data-v="gsat-mock"]', 'aria-disabled');
    const reviews = (await idbAll(p, 'meta')).find(m => m.key === 'quizReviews');
    await c.close();
    const stateOk = (rareOpen ? rare !== 'true' : rare === 'true' && !types.includes('rare-sense')) && (mockOpen ? mock !== 'true' : mock === 'true' && !types.includes('gsat-mock'));
    const ok = stateOk && !notApproved && !rejected && (!reviews || !reviews.value || !Object.keys(reviews.value).length);
    return { ok, detail: `熟字僻義${rareOpen ? '已核准開放' : '停用'}（aria-disabled ${rare}）、學測模擬題${mockOpen ? '已核准開放' : '停用'}（${mock}）；計畫測驗題型：${types.join('、')}；未核准 ${notApproved}、停用題 ${rejected}；本機審查決定 ${reviews && reviews.value ? Object.keys(reviews.value).length : 0} 筆` };
  });

  /* ============================================================ S28（第 5 個參數給同網域的 Phase 5 舊版網址時才執行） */
  if (oldBase) await step('S28', '實際升級', '實際升級：在同網域的 Phase 5 舊版網站留下紀錄（熟悉度、收藏、作答、排程、測驗、深色）後開啟 Phase 6，全部保留；可建立計畫並匯出 v4', async () => {
    const c = await browser.newContext({ ...DESK, acceptDownloads: true });
    await c.addInitScript(speechInit);
    await c.clock.install({ time: new Date(T0) });
    const p = await c.newPage(); watch(p, 'upgrade');
    const t = T0 - 6 * DAY;
    /* v8.3.0：升級前後紀錄逐筆相同的比較只用 canonical ID 本身的字義（別名字義升級時會整合到 canonical ID，另由 e2e-v8-3-0 驗證） */
    const sids = MC.filter(sid => cid(sid) === sid).slice(500, 512);
    const logs = sids.flatMap((sid, i) => [srsLog(`U-${i}-1`, sid, 'good', t, { queue: 'new' }), srsLog(`U-${i}-2`, sid, i % 3 ? 'good' : 'again', t + DAY, { queue: 'review' })]);
    await importBackup(p, backup({ senses: sids.map((sid, i) => senseRec(sid, 1 + (i % 4), t, i % 2 === 0)), entries: [{ id: entryOf(sids[1]), fav: true, favAt: t, updatedAt: t }], logs,
      quiz: { version: 1, attempts: [], results: [qRes('QU0-0', sids[0], 'wrong', t), qRes('QU1-0', sids[2], 'correct', t)] } }), 'merge', oldBase);
    await p.goto(oldBase + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const oldVer = ws(await p.textContent('[data-k="site-version"]'));
    await p.goto(oldBase + '#/review'); await p.waitForSelector('.rv-view'); await p.waitForTimeout(800);
    await p.evaluate(() => { const k = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.theme = 'dark'; localStorage.setItem(k, JSON.stringify(s)); });
    const before = await records(p);
    const lsBefore = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.') && !/quiz\.draft|srs\.session|planner/.test(k)).sort()));
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await plReady(p);
    const afterOpen = await records(p);
    const id = await quickPlan(p, 'gsat');
    await goPlanner(p);
    const st = await statusOf(p, id);
    const afterPlan = await records(p);
    const lsAfter = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.') && !/quiz\.draft|srs\.session|planner/.test(k)).sort()));
    const theme = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
    const ex = await exportBackup(p, 'upgrade-export.json');
    await c.close();
    const keys = ['ss', 'es', 'logs', 'rs', 'qr'];
    const same = keys.filter(k => before[k] === afterOpen[k] && before[k] === afterPlan[k]);
    /* 舊版的設定鍵全部保留（Phase 7 起新增 analytics.v1、v8.3.0 起新增 canonical.migration.v1 等版本標記，不算改變） */
    const lsKept = JSON.parse(lsBefore).every(k => JSON.parse(lsAfter).includes(k));
    const ok = /v5\.0\.0/.test(oldVer) && same.length === keys.length && JSON.parse(before.logs).length === 24 && JSON.parse(before.rs).length === 12 && lsKept && theme === 'dark'
      && st.counts.roundDone === sids.filter((_, i) => 1 + (i % 4) !== 4).length && st.counts.total === ORIG_U.length - sids.filter((_, i) => 1 + (i % 4) === 4).length && ex.formatVersion >= 4 && ex.planner.plans.length === 1 && ex.reviewLogs.length === 24 && ex.quiz.results.length === 2;
    return { ok, detail: `舊版「${oldVer}」→ 新版：保留 ${same.join('、')}（作答 ${JSON.parse(before.logs).length}、排程 ${JSON.parse(before.rs).length}、測驗 ${JSON.parse(before.qr).length}）、設定鍵保留 ${lsKept}（新版新增 ${JSON.parse(lsAfter).filter(k => !JSON.parse(lsBefore).includes(k)).join('、') || '無'}）、深色 ${theme}；計畫自動認得已學過 ${st.counts.roundDone} 個（已熟練 3 個依預設排除在範圍外）；匯出 v${ex.formatVersion}（計畫 ${ex.planner.plans.length}）` };
  });

  /* ============================================================ S29 */
  await step('S29', '品質', '所有測試過程沒有 JavaScript 錯誤、主控台錯誤或 404', async () => {
    const ok = !errors.length;
    return { ok, detail: ok ? '0 個錯誤' : errors.slice(0, 6).join(' | ') };
  });

  /* ============================================================ 截圖 */
  if ((ONLY && ONLY.includes('shots')) || !ONLY) {
    const shot = async (p, name, full = false) => { await p.waitForTimeout(250); await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await p.screenshot({ path: path.join(shots, name + '.png'), fullPage: full }); };
    async function flow(opts, tag, theme) {
      const c = await browser.newContext({ ...opts, deviceScaleFactor: opts.isMobile ? opts.deviceScaleFactor : 2, acceptDownloads: true });
      await c.addInitScript(speechInit);
      if (theme === 'dark') await c.addInitScript(() => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })); });
      await c.clock.install({ time: new Date(T0) });
      const p = await c.newPage(); watch(p, 'shots-' + tag);
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await plReady(p);
      // 示範用的測試紀錄（只在測試的瀏覽器設定檔中）：過去幾天的學習與測驗
      const sids = MC.slice(0, 60);
      const logs = sids.map((sid, i) => fcLog(`SH-${i}`, sid, i % 5 ? 'good' : 'again', T0 - (5 - (i % 5)) * DAY + i * 20000, { elapsedMs: 6000 + (i % 7) * 900 }))
        .concat(sids.slice(0, 25).map((sid, i) => srsLog(`SHR-${i}`, sid, 'good', T0 - 2 * DAY + i * 15000, { queue: 'new', elapsedMs: 5000 + (i % 5) * 700 })));
      await importBackup(p, backup({ senses: sids.map((sid, i) => senseRec(sid, i % 5 ? 3 : 1, T0 - 5 * DAY, i % 9 === 0)), logs,
        quiz: { version: 1, attempts: [], results: sids.slice(30, 42).map((sid, i) => qRes(`SQ${i}-0`, sid, i % 3 ? 'correct' : 'wrong', T0 - DAY + i * 1000)) } }));
      await goPlanner(p);
      await shot(p, `${tag}-01-empty`);
      await goPlanner(p, '?new=1&goal=gsat');
      await shot(p, `${tag}-02-wizard-goal`);
      await wzNext(p); await shot(p, `${tag}-03-wizard-scope`);
      await wzNext(p); await shot(p, `${tag}-04-wizard-dates`);
      await wzNext(p); await shot(p, `${tag}-05-wizard-load`);
      await wzNext(p); await shot(p, `${tag}-06-wizard-preview`);
      const id = await wzSave(p);
      await quickPlan(p, 'year');
      await goPlanner(p, '?tab=plans');
      await p.click(`[data-plan-card="${id}"] [data-pl-act="primary"]`).catch(() => {});
      await goPlanner(p);
      await startTask(p, 'new'); await p.waitForSelector('#fc-card', { timeout: 15000 });
      await fcRate(p, 4);
      await goPlanner(p);
      await shot(p, `${tag}-07-today`);
      await goPlanner(p, '?tab=plans'); await shot(p, `${tag}-08-plans`);
      await goPlanner(p, '?tab=calendar'); await p.click('[data-pl-calmode="month"]'); await p.click('[data-pl-day="2026-12-14"]'); await p.waitForTimeout(200); await shot(p, `${tag}-09-calendar`);
      await goPlanner(p, '?tab=weak'); await shot(p, `${tag}-10-weak`);
      await goPlanner(p, `?plan=${id}`); await p.click('[data-pl-act="show-report"]'); await p.waitForSelector('[data-pl-report]');
      await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, `${tag}-11-detail`);
      await p.evaluate(() => document.querySelector('[data-pl-report]').scrollIntoView()); await shot(p, `${tag}-12-report`);
      await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="planner"]');
      await shot(p, `${tag}-13-home`);
      await c.close();
    }
    try {
      await flow(DESK, 'desktop-light', 'light');
      await flow(DESK, 'desktop-dark', 'dark');
      await flow(PHONE, 'mobile-light', 'light');
      await flow(PHONE, 'mobile-dark', 'dark');
      console.log('shots: OK', fs.readdirSync(shots).length);
    } catch (e) { const m = e.message.split('\n'); console.log('shots: FAIL', m[0], (m.find(x => /locator\(|waiting for/.test(x)) || '').trim()); }
  }

  await browser.close();
  const pass = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(out, 'e2e-phase6-results.json'), JSON.stringify({ base, at: new Date().toISOString(), pass, total: results.length, results, errors }, null, 2));
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
