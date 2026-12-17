/* ==========================================================================
   Phase 4 端對端測試：智慧間隔複習（Smart Review）
   需求：Node.js 20+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase4.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase4-test-output [舊版網址]
   「舊版網址」為選用：同一個網域下的 Phase 3 網站（例如 http://localhost:8100/old/lab/，新版為 http://localhost:8100/new/lab/），
   用來驗證「Phase 3 留下的單字卡紀錄、熟悉度與收藏」在升級後由遷移程序轉換為排程且全部保留。
   時間：以 Playwright clock 控制裝置時間（跨午夜、跨日、逾期、裝置時間倒退），不需要真的等待。
   預期值由 lexicon.json、測試自己建立的紀錄與規則獨立計算；網站內部模組只用來讀取狀態（被測對象）。
   每個項目使用全新的瀏覽器設定檔，不會影響平常使用的瀏覽器。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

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
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'));
const E = lex.entries;
const senseById = new Map(E.flatMap(e => e.senses.map(s => [s.senseId, { e, s }])));
const entryOf = sid => senseById.get(sid).e.entryId;
const wordOf = sid => { const x = senseById.get(sid); return x.s.form || x.e.headword; };
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
const num = s => Number(String(s || '').replace(/[^\d]/g, ''));
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const tw = (y, m, d, hh = 0, mm = 0) => Date.UTC(y, m - 1, d, hh - 8, mm);
/* v8.3.0：跨年度相同義項合併為學習單位（tests/canon-model.js）；測試用的原題字義只取本身就是 canonical ID 的字義 */
const CM = require('./canon-model.js');
const U = CM.buildUnits(lex, CM.loadCanon(dataDir));
const ORIG = E.flatMap(e => e.senses).filter(s => s.kind === 'original' && U.cid(s.senseId) === s.senseId).map(s => s.senseId);
const multiOrig = E.filter(e => e.senses.length >= 3).map(e => e.senses.find(s => s.kind === 'original')).filter(Boolean).map(s => s.senseId);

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

/* 測試用備份檔（formatVersion 2）：自訂熟悉度與智慧複習紀錄，用來建立「已在複習中／已逾期」的字義 */
function backup({ senses = [], logs = [], formatVersion = 2 } = {}) {
  return { format: 'gsat-vocabulary-lab/progress', formatVersion, app: { name: 'GSAT Vocabulary Lab', phase: 4 }, exportedAt: new Date().toISOString(), entries: [], senses, reviewLogs: logs };
}
const senseRec = (sid, level, t, fav = false) => ({ id: sid, entryId: entryOf(sid), level, fav, favAt: fav ? t : null, firstStudiedAt: t, lastStudiedAt: t, updatedAt: t });
const srsLog = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'srs', senseId: sid, entryId: entryOf(sid), rating, at, levelBefore: 3, levelAfter: 3, mode: 'srs', cardUnit: 'sense', cardKey: sid, sessionId: 'FIX', flipped: true, queue: 'review', practice: false, ...extra });
/* 讓字義進入長期複習：t 時 Good、10 分鐘後 Good（約 2～3 天後到期） */
const learned = (sid, t, tag) => [srsLog(`${tag}-${sid}-1`, sid, 'good', t, { queue: 'new' }), srsLog(`${tag}-${sid}-2`, sid, 'good', t + 10 * MIN, { queue: 'learning' })];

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
  async function fresh(opts = DESK, { tag = 'desk', clock = null, url = base } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speechInit);
    if (clock) await c.clock.install({ time: new Date(clock) });
    const p = await c.newPage(); watch(p, tag);
    await p.goto(url + '#/'); await p.waitForSelector('.home-stats, .stats');
    await srsReady(p);
    return { c, p };
  }
  const ENG = 'js/srs/engine.js';
  async function srsReady(p) {
    for (let i = 0; i < 80; i++) {
      if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), ENG).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('srs engine not ready');
  }
  const getState = (p, sid) => p.evaluate(async ([u, sid]) => (await import(new URL(u, location.href).href)).getState(sid), [ENG, sid]);
  const allStates = p => p.evaluate(async u => (await import(new URL(u, location.href).href)).allStates(), ENG);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const srsLogs = async p => (await idbAll(p, 'reviewLogs')).filter(l => l.source === 'srs');
  const levels = async p => Object.fromEntries((await idbAll(p, 'senseStates')).map(r => [r.id, r.level]));
  const rvSession = p => p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.srs.session.v1') || 'null'));
  const strip = s => { if (!s) return s; const { updatedAt, basis, ...rest } = s; return rest; };
  /* 排程的核心內容（不同來源建立的紀錄比較用）：下次複習、次數、狀態與 FSRS 記憶狀態 */
  const core = s => s && JSON.stringify(['due', 'status', 'reviews', 'successes', 'failures', 'lapses', 'streak', 'lastRating', 'firstReviewAt', 'lastReviewAt', 'seeded', 'relapsed'].map(k => s[k]).concat([s.mem]));
  async function goReview(p, q = '') {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/review' + q); await p.waitForSelector('.rv-view, .fc-study');
  }
  async function startToday(p) {
    await p.click('[data-rv="start-today"]');
    const m = await p.waitForSelector('#fc-card, .modal', { timeout: 5000 });
    if (await m.evaluate(el => el.classList.contains('modal'))) { await p.click('.modal-actions .btn.primary'); await p.waitForSelector('#fc-card'); }
    await p.waitForTimeout(250);
  }
  const curSid = p => p.getAttribute('#fc-card', 'data-sid');
  async function flip(p) { if (await p.$('[data-rv="flip"]')) { await p.click('[data-rv="flip"]'); await p.waitForSelector('[data-rate]'); } }
  async function rateCard(p, r) {
    await p.waitForSelector('#fc-card');
    const sid = await curSid(p);
    await flip(p);
    await p.click(`[data-rate="${r}"]`);
    await p.waitForTimeout(380);
    return sid;
  }
  async function importBackup(p, obj, mode = 'merge') {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    await p.setInputFiles('#import-file', { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector('.modal input[name="imode"]');
    if (mode === 'replace') await p.check('.modal input[value="replace"]');
    await p.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await p.waitForSelector('.modal-actions .btn.danger-solid'); await p.click('.modal-actions .btn.danger-solid'); }
    await p.waitForFunction(() => !document.querySelector('.modal-wrap'));
    await p.waitForTimeout(700);
  }
  const statVal = async (p, k) => num(await p.textContent(`[data-rv-stat="${k}"] .stat-value`));
  const pageText = p => p.evaluate(() => document.body.innerText);

  /* ============================ 1. 啟用與新使用者 ============================ */
  await step('R01', '導覽', '智慧複習已啟用：側邊欄、手機底部「複習」、首頁卡片；新使用者看到引導且沒有假數據', async () => {
    const { c, p } = await fresh();
    const nav = await p.$$eval('#side-nav .nav-item', a => a.map(x => ({ t: x.querySelector('.nav-label').textContent, soon: !!x.querySelector('.soon') })));
    const rv = nav.find(x => x.t === '智慧複習');
    /* v8.4.0：學習總覽的「接續學習」主按鈕；新使用者是「開始學習新字義」（智慧複習會先介紹幾個新字義），連到 #/review?start=1 */
    const homeKey = await p.getAttribute('[data-home-today]', 'data-home-today');
    const homeHref = await p.getAttribute('[data-home-primary]', 'href');
    const homeCard = ws(await p.textContent('[data-home-today]'));
    await goReview(p);
    const empty = ws(await p.textContent('.rv-empty'));
    const startN = await p.$eval('[data-rv="start-today"]', b => !b.disabled);
    await p.click('[data-tab="lists"]');
    const counts = Object.fromEntries(await p.$$eval('[data-list-card]', a => a.filter(x => x.querySelector('[data-k="senses"]')).map(x => [x.dataset.listCard, Number(x.querySelector('[data-k="senses"]').textContent.replace(/[^\d]/g, ''))])));
    const zeroLists = ['due-today', 'overdue', 'learning', 'weak', 'vague', 'leech', 'stale', 'relapsed', 'fav'].every(k => counts[k] === 0);
    const pc = await browser.newContext(PHONE); const pp = await pc.newPage(); watch(pp, 'phone');
    await pp.goto(base + '#/'); await pp.waitForSelector('.home-stats, .stats');
    const tabs = await pp.$$eval('#tab-nav .tab', a => a.map(x => x.textContent.trim()));
    await pc.close(); await c.close();
    const ok = rv && !rv.soon && homeKey === 'first-study' && homeHref === '#/review?start=1' && /智慧複習/.test(homeCard) && /開始學習新字義/.test(homeCard) && /開始妳的第一次智慧複習/.test(empty) && /15/.test(empty) && startN
      && counts.new === U.total && counts.original === [...U.unitById.values()].filter(u => u.kind === 'original').length
      && counts.highfreq === E.filter(e => new Set(e.sources.map(x => x.year)).size >= 2).reduce((n, e) => n + U.unitsOf(e).length, 0) && zeroLists && tabs.join() === '總覽,字庫,單字卡,複習,測驗,更多';
    return { ok, detail: `側邊欄「智慧複習」開發中=${rv && rv.soon}；首頁「${homeCard.slice(0, 40)}…」；空狀態提示每日 15 個新字義；清單：尚未學習 ${counts.new}、原題 ${counts.original}、高頻 ${counts.highfreq}、其他個人清單皆 0；手機底部：${tabs.join('、')}` };
  });

  /* ============================ 2. 四級評價與先翻卡 ============================ */
  await step('R02', '評價', '先翻卡才能評價；四個按鈕顯示實際計算的下次複習時間（與排程引擎一致）；評價後時間與預覽相同', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    const sid = await curSid(p);
    const before = await p.$$('[data-rate]');
    await p.focus('#fc-card'); await p.keyboard.press('3'); await p.waitForTimeout(300);
    const logs0 = (await srsLogs(p)).length;
    await flip(p);
    const shown = await p.$$eval('.rv-rate-btn', a => a.map(b => ({ k: b.dataset.rate, ivl: b.querySelector('.rv-rate-ivl').textContent.trim() })));
    const expect = await p.evaluate(async ([u, sid]) => {
      const s = await import(new URL(u, location.href).href); const T = await import(new URL('js/srs/time.js', location.href).href);
      const pv = s.previewFor(sid, Date.now()); return Object.fromEntries(Object.keys(pv).map(k => [k, T.fmtInterval(pv[k].ivl)]));
    }, [ENG, sid]);
    const t0 = Date.now();
    await p.click('[data-rate="good"]'); await p.waitForTimeout(400);
    const st = await getState(p, sid);
    const log = (await srsLogs(p)).find(l => l.senseId === sid);
    await c.close();
    const match = shown.length === 4 && shown.every(x => x.ivl === expect[x.k]);
    const ok = before.length === 0 && logs0 === 0 && match && st && st.status === 'learning' && Math.abs(st.due - (log.at + 10 * MIN)) < 2000 && log.ivl === 10 * MIN && Math.abs(log.at - t0) < 5000;
    return { ok, detail: `翻面前沒有評價按鈕、按 3 不會評價（紀錄 ${logs0} 筆）；按鈕：${shown.map(x => `${x.k} ${x.ivl}`).join('、')}（引擎：${Object.values(expect).join('、')}）；Good 後 ${st && st.status}、下次 ${log && log.ivl / MIN} 分鐘後` };
  });

  /* ============================ 3. 熟悉度連動、已熟練規範、字義獨立 ============================ */
  const OLD = tw(2026, 11, 20, 10);
  const A = multiOrig[3], B = multiOrig[7], C = multiOrig[11];
  await step('R03', '熟悉度', '已熟練＋Again → 不熟悉；已熟練＋Good → 維持已熟練；大致熟悉＋一次 Good 不升為已熟練；同詞條其他字義與延伸字義不受影響', async () => {
    const { c, p } = await fresh();
    // C：曾忘記一次（good → again → good），目前連續成功 1 次；再一次 Good 只到 2 次，不足以升為已熟練
    const cLogs = [srsLog('F-C-1', C, 'good', OLD, { queue: 'new' }), srsLog('F-C-2', C, 'again', OLD + MIN, { queue: 'learning' }), srsLog('F-C-3', C, 'good', OLD + 11 * MIN, { queue: 'learning' })];
    await importBackup(p, backup({ senses: [senseRec(A, 4, OLD), senseRec(B, 4, OLD), senseRec(C, 3, OLD)], logs: [...learned(A, OLD, 'F'), ...learned(B, OLD, 'F'), ...cLogs] }));
    const lv0 = await levels(p);
    const siblings = senseById.get(A).e.senses.filter(s => s.senseId !== A).map(s => s.senseId);
    const sibBefore = await Promise.all(siblings.map(s => getState(p, s)));
    const stA0 = await getState(p, A);
    await goReview(p); await startToday(p);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      const sid = await curSid(p); seen.push(sid);
      await rateCard(p, sid === A ? 'again' : 'good');
    }
    const lv = await levels(p);
    const stA = await getState(p, A);
    const stC = await getState(p, C);
    const sibAfter = await Promise.all(siblings.map(s => getState(p, s)));
    await c.close();
    const sibOk = siblings.every((s, i) => JSON.stringify(sibBefore[i]) === JSON.stringify(sibAfter[i]) && (lv[s] || 0) === (lv0[s] || 0));
    const ok = stA0.status === 'review' && seen.slice().sort().join() === [A, B, C].sort().join() && lv[A] === 1 && lv[B] === 4 && lv[C] === 3
      && stA.status === 'relearning' && stA.relapsed && stC.streak < 3 && sibOk;
    return { ok, detail: `前 3 張＝3 個逾期字義；${wordOf(A)}（已熟練→Again）＝${lv[A]}、${wordOf(B)}（已熟練→Good）＝${lv[B]}、${wordOf(C)}（大致熟悉→Good，連續成功 ${stC.streak} 次）＝${lv[C]}；同詞條其他 ${siblings.length} 個字義排程與熟悉度不變 ${sibOk}` };
  });

  await step('R04', '熟悉度', 'Hard 與 Again 分開：新字義 Hard → 模糊印象、Again → 不熟悉、Easy → 大致熟悉；同步到字庫與總覽；學生仍可在字庫手動調整熟悉度（排程不受影響）', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    const r = {};
    for (const k of ['hard', 'again', 'easy']) r[k] = await rateCard(p, k);
    const lv = await levels(p);
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const learnedTile = ws(await p.textContent('[data-stat="learnedEntries"] .stat-value'));
    await p.goto(base + '#/library'); await p.waitForSelector('#q-library');
    await p.fill('#q-library', wordOf(r.easy)); await p.waitForTimeout(600);
    const chip = await p.$$eval('.sense-srs', a => a.map(x => x.textContent.trim()));
    // 手動調整：在字庫把剛評為 Easy 的字義標記為「已熟練」→ 熟悉度改變、排程完全不變
    const before = core(await getState(p, r.easy));
    await p.click(`[data-act="slv"][data-sid="${r.easy}"][data-v="4"]`); await p.waitForTimeout(400);
    const manual = (await levels(p))[r.easy];
    const after = core(await getState(p, r.easy));
    await c.close();
    const ok = lv[r.hard] === 2 && lv[r.again] === 1 && lv[r.easy] === 3 && num(learnedTile) >= 3 && chip.length >= 1 && manual === 4 && before === after;
    return { ok, detail: `Hard＝${lv[r.hard]}、Again＝${lv[r.again]}、Easy＝${lv[r.easy]}；總覽已學習詞條 ${learnedTile}；字庫顯示排程標籤「${chip[0] || '無'}」；字庫手動標記已熟練＝${manual}、排程不變 ${before === after}` };
  });

  /* ============================ 4. 學習中重練、復原、防重複 ============================ */
  await step('R05', '學習中', '新字義 Good（10 分鐘後到期）會在本輪稍後再出現一次；Again 也會重練，且最多 2 次', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    const s1 = await rateCard(p, 'good');
    const sess = await rvSession(p);
    const re = sess.cards.filter(x => x.sid === s1);
    await c.close();
    const ok = sess.cards.length === 16 && re.length === 2 && re[1].rep === 1 && sess.cards.indexOf(re[1]) === 5;
    return { ok, detail: `本輪 ${sess.cards.length} 張（15＋重練 1）；重練卡排在第 ${sess.cards.indexOf(re[1]) + 1} 張` };
  });

  await step('R06', '復原', '復原上一個評價：作答紀錄、排程（FSRS 記憶狀態）、熟悉度、遺忘次數、本輪進度與統計全部還原', async () => {
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: [senseRec(A, 3, OLD)], logs: learned(A, OLD, 'U') }));
    await goReview(p); await startToday(p);
    const n0 = (await rvSession(p)).cards.length;
    const before = await getState(p, A);
    const logs0 = (await srsLogs(p)).length;
    const sid = await rateCard(p, 'again');
    const mid = await getState(p, A); const lvMid = (await levels(p))[A];
    const sessMid = await rvSession(p);
    await p.keyboard.press('u'); await p.waitForTimeout(500);
    const after = await getState(p, A); const lvAfter = (await levels(p))[A];
    const logs1 = (await srsLogs(p)).length;
    const sess = await rvSession(p);
    const pos = ws(await p.textContent('#rv-pos'));
    const shown = await curSid(p);
    const flipped = await p.getAttribute('#fc-card', 'data-flipped');
    // 新字義：Good 後復原 → 回到「尚未學習」
    const s2 = await rateCard(p, 'again'); await p.keyboard.press('u'); await p.waitForTimeout(400);
    await p.click('[data-rv="skip"]'); await p.waitForTimeout(400);
    const n = await curSid(p); const s3 = await rateCard(p, 'good');
    const stNew = await getState(p, s3); await p.click('[data-rv="undo"]'); await p.waitForTimeout(450);
    const stNew2 = await getState(p, s3); const lvNew = (await levels(p))[s3];
    await c.close();
    const ok = sid === A && mid.status === 'relearning' && mid.lapses === before.lapses + 1 && lvMid === 1 && sessMid.cards.length === n0 + 1
      && JSON.stringify(strip(after)) === JSON.stringify(strip(before)) && lvAfter === 3 && logs1 === logs0 && sess.pos === 0 && sess.cards.length === n0
      && !Object.keys(sess.results).length && /第 1/.test(pos) && shown === A && flipped === 'false' && s2 === A && n === s3 && stNew && stNew2 === null && (lvNew || 0) === 0;
    return { ok, detail: `Again 後 ${mid.status}（lapses ${mid.lapses}、熟悉度 ${lvMid}、本輪 ${sessMid.cards.length} 張）→ 復原後排程與評價前完全相同、熟悉度 ${lvAfter}、紀錄 ${logs1} 筆、回到「${pos}」；新字義評價後復原＝尚未學習 ${stNew2 === null}` };
  });

  await step('R07', '防重複', '快速連按數字鍵、連點按鈕、滑動與按鍵同時發生：每張卡只記錄一次', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    await flip(p); await p.focus('#fc-card');
    for (let i = 0; i < 5; i++) p.keyboard.press('3');
    await p.waitForTimeout(700);
    const l1 = (await srsLogs(p)).length; const s1 = await rvSession(p);
    await flip(p); await p.dblclick('[data-rate="easy"]'); await p.waitForTimeout(700);
    const l2 = (await srsLogs(p)).length;
    await flip(p);
    await Promise.all([p.click('[data-rate="hard"]'), p.keyboard.press('2'), p.keyboard.press('4')]);
    await p.waitForTimeout(700);
    const l3 = (await srsLogs(p)).length; const s3 = await rvSession(p);
    const ids = (await srsLogs(p)).map(l => l.logId);
    await c.close();
    const ok = l1 === 1 && s1.pos === 1 && l2 === 2 && l3 === 3 && s3.pos === 3 && new Set(ids).size === ids.length;
    return { ok, detail: `連按 5 次 3 → ${l1} 筆；連點兩下 → 累計 ${l2} 筆；按鈕＋按鍵同時 → 累計 ${l3} 筆；位置 ${s3.pos}` };
  });

  /* ============================ 5. 多分頁 ============================ */
  await step('R08', '多分頁', '兩個分頁同時評價同一字義只會記錄一次並自動同步；另一分頁接手本輪時原分頁停止操作', async () => {
    const { c, p } = await fresh();
    const q = await c.newPage(); watch(q, 'tab2');
    await q.goto(base + '#/'); await q.waitForSelector('.home-stats, .stats'); await srsReady(q);
    const X = ORIG[500];
    const rate = (pg, id) => pg.evaluate(async ([u, sid, eid, id]) => {
      const s = await import(new URL(u, location.href).href);
      const r = await s.rate({ sid, eid, rating: 'good', now: Date.now(), logId: id, sessionId: 'MT', elapsedMs: 1000, flipped: true, scope: 'today' });
      return { ok: !!r.ok, conflict: !!r.conflict, duplicate: !!r.duplicate };
    }, [ENG, X, entryOf(X), id]);
    const [ra, rb] = await Promise.all([rate(p, 'MT-A'), rate(q, 'MT-B')]);
    await p.waitForTimeout(400);
    const logsX = (await srsLogs(p)).filter(l => l.senseId === X);
    const sa = await getState(p, X), sb = await getState(q, X);
    const dup = await rate(p, logsX[0].logId);
    // 介面：A 開始本輪，B 以「繼續上次複習」接手
    await goReview(p); await startToday(p); await rateCard(p, 'good');
    await q.goto(base + '#/review?resume=1'); await q.waitForSelector('#fc-card');
    await p.waitForSelector('.rv-view', { timeout: 9000 });
    const aStopped = !(await p.$('#fc-card'));
    await rateCard(q, 'good');
    const sess = await rvSession(q);
    await c.close();
    const handled = Object.keys(sess.results).length;
    const ok = logsX.length === Math.max(1, (ra.ok ? 1 : 0) + (rb.ok ? 1 : 0)) && (ra.ok !== rb.ok ? logsX.length === 1 : true) && sa.reviews === logsX.length && sb.reviews === logsX.length
      && core(sa) === core(sb) && dup.duplicate && aStopped && handled === 2;
    return { ok, detail: `同時評價：A ${ra.ok ? '成功' : ra.conflict ? '衝突略過' : '?'}、B ${rb.ok ? '成功' : rb.conflict ? '衝突略過' : '?'} → 紀錄 ${logsX.length} 筆、兩分頁排程相同；同一 logId 再送一次＝重複拒絕 ${dup.duplicate}；B 接手後 A 停止操作 ${aStopped}；本輪已完成 ${handled} 張` };
  });

  /* ============================ 6. 進度保存 ============================ */
  await step('R09', '進度', '離開或重新整理後可繼續：範圍、順序、位置、已完成與剩餘、各卡評價、開始時間都保留', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    const order = (await rvSession(p)).cards.map(x => x.sid);
    const rated = [await rateCard(p, 'good'), await rateCard(p, 'hard'), await rateCard(p, 'again')];
    const s0 = await rvSession(p);
    await p.reload(); await p.waitForSelector('.home-stats, .stats, .rv-view'); await srsReady(p);
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-today="review-resume"]');
    const homeTxt = ws(await p.textContent('[data-home-today]')) + ' ' + await p.getAttribute('[data-home-today]', 'aria-label');
    await goReview(p);
    const resumeTxt = ws(await p.textContent('[data-rv-resume]'));
    await p.click('[data-rv-resume] [data-rv="resume"]'); await p.waitForSelector('#fc-card');
    const now = await curSid(p);
    const s1 = await rvSession(p);
    await c.close();
    const ok = /繼續智慧複習/.test(homeTxt) && /3/.test(resumeTxt) && now === s0.cards[3].sid && s1.pos === 3 && s1.startedAt === s0.startedAt
      && JSON.stringify(s1.results) === JSON.stringify(s0.results) && s1.cards.map(x => x.sid).slice(0, 3).join() === rated.join() && order[0] === rated[0];
    return { ok, detail: `重新整理後首頁「${homeTxt.slice(0, 30)}…」；繼續後位於第 ${s1.pos + 1} 張（${wordOf(now)}），3 筆評價與開始時間保留` };
  });

  await step('R10', '進度', '暫停、結束本輪：已完成的評價保留、未完成的字義仍在今日任務中不會消失', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    await rateCard(p, 'good'); await rateCard(p, 'easy');
    await p.click('[data-rv="finish"]'); await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.rv-report');
    const rep = ws(await p.textContent('.rv-report'));
    await p.click('.rv-report [data-rv="start-today"]'); await p.waitForSelector('#fc-card');
    const s = await rvSession(p);
    await c.close();
    const ok = /完成字義\s*2/.test(rep) && s.cards.length >= 13 && s.pos === 0;
    return { ok, detail: `結束後報告「完成字義 2」；繼續今日剩餘＝${s.cards.length} 張（未完成的新字義與 10 分鐘內到期的學習中字義）` };
  });

  /* ============================ 7. 時間：午夜、跨日、逾期、時間倒退 ============================ */
  await step('R11', '時間', '可控制時間：23:50 學習 → 午夜後統計換日、學習中字義到期、未完成本輪保留；4 天後成為逾期；裝置時間倒退仍可評價', async () => {
    const T1 = tw(2026, 12, 11, 23, 50);
    const { c, p } = await fresh(DESK, { clock: T1 });
    await goReview(p); await startToday(p);
    const sGood = await rateCard(p, 'good'), sEasy = await rateCard(p, 'easy');
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    const done0 = await statVal(p, 'done');
    const stG = await getState(p, sGood);
    await p.clock.setSystemTime(new Date(tw(2026, 12, 12, 0, 5)));
    await goReview(p);
    const done1 = await statVal(p, 'done');
    const resume1 = !!(await p.$('[data-rv-resume]'));
    const availG = await p.evaluate(async ([sid]) => { const s = await import(new URL('js/srs/engine.js', location.href).href); const M = await import(new URL('js/srs/model.js', location.href).href); return M.isAvailable(s.getState(sid), Date.now()); }, [sGood]);
    await p.clock.setSystemTime(new Date(tw(2026, 12, 16, 10, 0)));
    await goReview(p);
    const overdue = await statVal(p, 'overdue');
    const resume2 = !!(await p.$('[data-rv-resume]'));
    const bucket = await p.evaluate(async ([sid]) => { const s = await import(new URL('js/srs/engine.js', location.href).href); const M = await import(new URL('js/srs/model.js', location.href).href); return M.dueBucket(s.getState(sid), Date.now()); }, [sGood]);
    await p.clock.setSystemTime(new Date(tw(2026, 12, 9, 10, 0)));
    await goReview(p);
    const skewTxt = ws(await p.textContent('.rv-notices').catch(() => ''));
    const r = await p.evaluate(async ([u, sid, eid]) => { const s = await import(new URL(u, location.href).href); const x = await s.rate({ sid, eid, rating: 'good', now: Date.now(), logId: 'SKEW-1', sessionId: 'SK', elapsedMs: 1, flipped: true }); return { ok: x.ok, skew: x.log.skew, at: x.log.at, deviceAt: x.log.deviceAt, due: x.state.due }; }, [ENG, sEasy, entryOf(sEasy)]);
    const stE = await getState(p, sEasy);
    await c.close();
    const ok = done0 === 2 && stG.due === tw(2026, 12, 12, 0, 0) + (stG.due - tw(2026, 12, 12, 0, 0)) && stG.due <= tw(2026, 12, 12, 0, 1) && done1 === 0 && resume1 && availG
      && overdue >= 1 && bucket === 'overdue' && resume2 && /裝置時間/.test(skewTxt) && r.ok && r.skew && r.at > r.deviceAt && r.due > r.at && stE.reviews === 2;
    return { ok, detail: `23:50 完成 ${done0}（${wordOf(sGood)} 於 ${new Date(stG.due + 8 * HOUR).toISOString().slice(5, 16)} 到期）；00:05 今日完成歸零 ${done1}、學習中可複習 ${availG}、本輪保留 ${resume1}；4 天後逾期 ${overdue}（${bucket}）、本輪仍保留 ${resume2}；時間倒退：顯示提醒、評價以上次複習時間計算（skew=${r.skew}）` };
  });

  /* ============================ 8. 每日上限與設定 ============================ */
  await step('R12', '設定', '學習設定自動儲存：預設模式、每日新字義（含自訂）、複習上限；超過上限的保留並可「今天再多複習 20 個」', async () => {
    const { c, p } = await fresh();
    const many = ORIG.slice(100, 125);
    await importBackup(p, backup({ senses: many.map(s => senseRec(s, 3, OLD)), logs: many.flatMap(s => learned(s, OLD, 'L')) }));
    await goReview(p, '?tab=settings');
    await p.click('[data-preset="light"]'); await p.waitForTimeout(200);
    const s1 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.srs.settings.v1')));
    await p.fill('input[data-set-num="newPerDay"]', '7'); await p.press('input[data-set-num="newPerDay"]', 'Tab'); await p.waitForTimeout(200);
    const s2 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.srs.settings.v1')));
    await p.click('button[data-set="reviewsPerDay"][data-v="20"]'); await p.waitForTimeout(200);
    await p.click('[data-tab="today"]'); await p.waitForTimeout(300);
    const note = ws(await p.textContent('.rv-notices'));
    const remain1 = await statVal(p, 'remaining');
    await p.click('[data-rv="extra-reviews"]'); await p.waitForTimeout(300);
    const remain2 = await statVal(p, 'remaining');
    await p.reload(); await p.waitForSelector('.rv-view'); await srsReady(p);
    await goReview(p, '?tab=settings');
    const pressed = await p.$eval('button[data-set="reviewsPerDay"][aria-pressed="true"]', b => b.dataset.v);
    await c.close();
    const ok = s1.preset === 'light' && s1.newPerDay === 5 && s1.reviewsPerDay === 30 && s2.newPerDay === 7 && s2.preset === 'custom'
      && /5 個到期字義超過今天的複習上限/.test(note) && remain1 === 20 + 7 && remain2 === 25 + 7 && pressed === '20';
    return { ok, detail: `輕量模式＝${s1.newPerDay}/${s1.reviewsPerDay}；自訂新字義 7 → 模式「${s2.preset}」；上限 20：今日剩餘 ${remain1}（另有 5 個保留到明天）→ 多複習 20 個後 ${remain2}；重新整理後設定仍在` };
  });

  /* ============================ 9. 預測 ============================ */
  await step('R13', '預測', '7／14／30 天預測：長條數、表格與排程一致；逾期只在今天；滑過顯示數值；標示為預測', async () => {
    const { c, p } = await fresh();
    const some = ORIG.slice(200, 230);
    const logs = some.flatMap((s, i) => learned(s, Date.now() - (i % 6) * DAY - HOUR, 'P'));
    await importBackup(p, backup({ senses: some.map(s => senseRec(s, 3, OLD)), logs }));
    const states = await allStates(p);
    await goReview(p, '?tab=forecast');
    const n7 = (await p.$$('.rv-col')).length;
    await p.click('[data-fdays="days"][data-v="14"]'); await p.waitForTimeout(200); const n14 = (await p.$$('.rv-col')).length;
    await p.click('[data-fdays="days"][data-v="30"]'); await p.waitForTimeout(200); const n30 = (await p.$$('.rv-col')).length;
    await p.hover('.rv-col[data-i="2"] .rv-hit'); await p.waitForTimeout(150);
    const tip = ws(await p.textContent('#rv-tip'));
    await p.click('[data-rv="toggle-table"]'); await p.waitForSelector('.rv-table');
    const rows = await p.$$eval('.rv-table tbody tr', tr => tr.map(r => [...r.querySelectorAll('td')].map(td => Number(td.textContent.replace(/[^\d]/g, '')))));
    const today = await p.evaluate(async () => (await import(new URL('js/srs/time.js', location.href).href)).dayIndex(Date.now()));
    const dayIdx = t => Math.floor((t + 8 * HOUR) / DAY);
    const exp = Array.from({ length: 30 }, (_, d) => states.filter(s => dayIdx(s.due) === today + d && s.due > Date.now() - 0 || (d === 0 && dayIdx(s.due) === today)).length);
    const expOver = states.filter(s => dayIdx(s.due) < today).length;
    const schedOk = rows.every((r, d) => r[0] === exp[d]) && rows[0][1] === expOver && rows.slice(1).every(r => r[1] === 0);
    const sums = rows.every(r => r[4] === r[0] + r[1] + r[2] + r[3]);
    const txt = ws(await p.textContent('.rv-fc'));
    await c.close();
    const ok = n7 === 7 && n14 === 14 && n30 === 30 && rows.length === 30 && schedOk && sums && /預測不是確定的數字/.test(txt) && /已排定/.test(tip) && /合計/.test(tip);
    return { ok, detail: `長條 ${n7}／${n14}／${n30}；表格已排定與排程一致 ${schedOk}（逾期 ${expOver} 只在今天）；合計＝各項相加 ${sums}；提示「${tip.slice(0, 40)}…」` };
  });

  /* ============================ 10. 智慧清單 ============================ */
  await step('R14', '清單', '14 個智慧清單即時更新；從清單開始的複習是正式評價；自訂範圍篩選正確', async () => {
    const { c, p } = await fresh();
    await goReview(p, '?tab=lists');
    const cards = (await p.$$('[data-list-card]')).length;
    await p.click('[data-list="original"]'); await p.waitForSelector('#fc-card');
    const sess = await rvSession(p);
    const allOrig = sess.cards.every(x => U.unitById.get(x.sid) && U.unitById.get(x.sid).kind === 'original');
    await rateCard(p, 'again'); await rateCard(p, 'good');
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    await p.click('[data-tab="lists"]'); await p.waitForTimeout(200);
    const cnt = async k => num(await p.textContent(`[data-list-card="${k}"] [data-k="senses"]`));
    const newN = await cnt('new'), weak = await cnt('weak'), learning = await cnt('learning');
    await p.click('[data-cus="years"][data-v="114"]'); await p.click('[data-cus="parts"][data-v="vocab"]'); await p.click('[data-cus="kinds"][data-v="extended"]'); await p.waitForTimeout(200);
    const custom = num(await p.textContent('[data-k="custom-count"]'));
    const expCustom = [...U.unitById.values()].filter(u => u.occ.some(o => o.year === 114 && o.part === 'vocab' && o.kind === 'extended')).length;
    const logs = await srsLogs(p);
    await c.close();
    const ok = cards === 14 && sess.kind === 'list' && allOrig && newN === U.total - 2 && weak === 1 && learning === 2 && custom === expCustom && logs.length === 2 && logs.every(l => l.scope === 'list:original');
    return { ok, detail: `清單卡片 ${cards} 個（含自訂）；原題清單本輪全為原題義 ${allOrig}；評價 2 張後：尚未學習 ${newN}、不熟悉 ${weak}、學習中 ${learning}；自訂（114・詞彙題・延伸）${custom}＝預期 ${expCustom}` };
  });

  /* ============================ 11. 考前衝刺 ============================ */
  await step('R15', '衝刺', '考前衝刺不清除、不覆蓋長期排程：未到期字義 Good＝考前加練（排程不變）、Again＝正式評價；結束計畫後排程保留', async () => {
    const { c, p } = await fresh();
    const pool = ORIG.filter(s => senseById.get(s).s.year === 113).slice(0, 6);
    const recent = Date.now() - 2 * HOUR;
    await importBackup(p, backup({ senses: pool.map(s => senseRec(s, 1, recent)), logs: pool.flatMap(s => learned(s, recent, 'S')) }));
    const before = Object.fromEntries(await Promise.all(pool.map(async s => [s, await getState(p, s)])));
    await goReview(p, '?tab=sprint');
    await p.click('[data-spr="years"][data-v="113"]'); await p.click('[data-spr="days"][data-v="7"]'); await p.waitForTimeout(150);
    await p.click('[data-rv="sprint-create"]'); await p.waitForSelector('[data-rv="sprint-start"]');
    const plan = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.srs.sprint.v1')));
    await p.click('[data-rv="sprint-start"]'); await p.waitForSelector('#fc-card');
    const sess = await rvSession(p);
    let practiced = null, formal = null;
    for (let i = 0; i < sess.cards.length && (!practiced || !formal); i++) {
      const sid = await curSid(p);
      if (pool.includes(sid) && !practiced) { await rateCard(p, 'good'); practiced = sid; }
      else if (pool.includes(sid) && !formal) { await rateCard(p, 'again'); formal = sid; }
      else await rateCard(p, 'good');
    }
    const logs = await srsLogs(p);
    const lp = logs.find(l => l.senseId === practiced), lf = logs.find(l => l.senseId === formal);
    const stP = await getState(p, practiced), stF = await getState(p, formal);
    const lv = await levels(p);
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    await p.click('[data-tab="sprint"]'); await p.click('[data-rv="sprint-end"]'); await p.click('.modal-actions .btn.primary'); await p.waitForTimeout(300);
    const after = await allStates(p);
    const untouched = pool.filter(s => s !== formal).every(s => JSON.stringify(strip(before[s])) === JSON.stringify(strip(after.find(x => x.senseId === s))));
    await c.close();
    const ok = plan && plan.config.years.join() === '113' && plan.config.days === 7 && sess.kind === 'sprint' && sess.cards.length > 0
      && lp && lp.practice && lp.scope === 'sprint:' + plan.id && lp.dueAfter === before[practiced].due && JSON.stringify(strip(stP)) === JSON.stringify(strip(before[practiced])) && lv[practiced] === 3
      && lf && !lf.practice && stF.status === 'relearning' && untouched && after.length >= pool.length;
    return { ok, detail: `衝刺計畫 113・原題・7 天；${wordOf(practiced)} 未到期選 Good＝考前加練（排程不變、熟悉度 1→${lv[practiced]}）；${wordOf(formal)} 選 Again＝正式評價（${stF.status}）；結束計畫後其他排程不變 ${untouched}` };
  });

  /* ============================ 12. 遷移與升級 ============================ */
  await step('R16', '遷移', 'Phase 3 單字卡紀錄升級：只轉換可靠的紀錄（不確定、未翻面不轉換）、熟悉度與收藏全部保留、可重複執行且結果相同', async () => {
    const T = Date.now() - 3 * DAY;
    const [x1, x2, x3, x4] = [ORIG[300], ORIG[301], ORIG[302], ORIG[303]];
    const fc = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'flashcards', senseId: sid, entryId: entryOf(sid), rating, at, flipped: true, sessionId: 'P3S', mode: 'en-zh', cardUnit: 'sense', levelBefore: 0, levelAfter: 3, ...extra });
    const p3logs = [fc('P3S-1', x1, 'again', T), fc('P3S-2', x1, 'good', T + MIN), fc('P3S-3', x2, 'hard', T + 2 * MIN), fc('P3S-4', x3, 'good', T + 3 * MIN, { flipped: false }), fc('P3S-5', x4, 'good', T + 4 * MIN)];
    const p3senses = [senseRec(x1, 3, T, true), senseRec(x2, 2, T), senseRec(x3, 3, T), senseRec(x4, 4, T)];
    let mode, c, p, before;
    if (oldBase) {
      mode = '舊版網站（Phase 3）實際寫入 → 新版開啟';
      c = await browser.newContext(DESK); p = await c.newPage(); watch(p, 'old');
      await p.goto(oldBase + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.evaluate(async ([logs, senses]) => {
        const rl = await import(new URL('js/reviewlog.js', location.href).href);
        const st = await import(new URL('js/store.js', location.href).href);
        await rl.add(logs);
        st.change(senses.map(s => ({ kind: 'sense', id: s.id, entryId: s.entryId, level: s.level, fav: s.fav })), 'fixture');
        await new Promise(r => setTimeout(r, 800));
      }, [p3logs, p3senses]);
      before = { lv: await levels(p), logs: (await idbAll(p, 'reviewLogs')).length, senses: (await idbAll(p, 'senseStates')).length, rs: (await idbAll(p, 'reviewStates')).length };
      const newBase = oldBase.replace('/old/lab/', '/new/lab/');
      await p.goto(newBase + '#/'); await p.waitForSelector('.home-stats, .stats'); await srsReady(p);
    } else {
      mode = '匯入 Phase 3 格式備份（formatVersion 1）';
      ({ c, p } = await fresh());
      await importBackup(p, backup({ senses: p3senses, logs: p3logs, formatVersion: 1 }));
      before = { lv: Object.fromEntries(p3senses.map(s => [s.id, s.level])), logs: p3logs.length, senses: 4, rs: 0 };
    }
    const mig = await p.evaluate(async u => (await import(new URL(u, location.href).href)).getMigration(), ENG);
    const st = Object.fromEntries(await Promise.all([x1, x2, x3, x4].map(async s => [s, await getState(p, s)])));
    const lv = await levels(p);
    const logsAfter = (await idbAll(p, 'reviewLogs')).length;
    const favs = (await idbAll(p, 'senseStates')).filter(r => r.fav).map(r => r.id);
    const again = await p.evaluate(async u => { const s = await import(new URL(u, location.href).href); const a = JSON.stringify(s.allStates().map(x => [x.senseId, x.due, x.reviews])); await s.rerunMigration(); const r = await s.rebuildAll(); return { same: a === JSON.stringify(s.allStates().map(x => [x.senseId, x.due, x.reviews])), changed: r.changed }; }, ENG);
    await c.close();
    const ok = (!oldBase || mig && mig.status === 'done') && st[x1] && st[x1].seeded === 1 && st[x1].lastRating === 'good' && st[x2] === null && st[x3] === null && st[x4] && st[x4].seeded === 1
      && [x1, x2, x3, x4].every(s => lv[s] === before.lv[s]) && logsAfter === before.logs && favs.includes(x1) && again.same && again.changed === 0;
    return { ok, detail: `${mode}：遷移 ${mig ? `v${mig.version} ${mig.status}（轉換 ${mig.seed ? mig.seed.converted : '?'} 筆）` : '—'}；不會→會（同一輪取最後一次）＝${st[x1] && st[x1].status}；不確定＝未轉換；未翻面＝未轉換；熟悉度 ${[x1, x2, x3, x4].map(s => lv[s]).join('/')} 保留、收藏保留、原始紀錄 ${logsAfter} 筆未修改；重新執行結果相同 ${again.same}` };
  });

  /* ============================ 13. 備份 ============================ */
  await step('R17', '備份', '匯出 JSON 含演算法版本、每個字義排程、完整紀錄、設定與未完成本輪；清除後匯入可完整還原；重複匯入不會重複累加', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    for (const r of ['good', 'again', 'easy', 'hard']) await rateCard(p, r);
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    const before = (await allStates(p)).map(strip).sort((a, b) => a.senseId < b.senseId ? -1 : 1);
    const lv0 = await levels(p);
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, 'export-phase4.json'); await dl.saveAs(file);
    const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(600);
    const cleared = { states: (await allStates(p)).length, logs: (await idbAll(p, 'reviewLogs')).length, rs: (await idbAll(p, 'reviewStates')).length, sess: await rvSession(p) };
    await importBackup(p, obj);
    const after = (await allStates(p)).map(strip).sort((a, b) => a.senseId < b.senseId ? -1 : 1);
    const sess = await rvSession(p);
    await importBackup(p, obj);
    const again = (await allStates(p)).map(strip).sort((a, b) => a.senseId < b.senseId ? -1 : 1);
    const logs2 = (await idbAll(p, 'reviewLogs')).length;
    const lv = await levels(p);
    const idbStates = (await idbAll(p, 'reviewStates')).length;
    await c.close();
    const srs = obj.srs || {};
    const fileOk = obj.formatVersion >= 2 && obj.app.phase >= 4 && // Phase 5 起備份為 v3（新增測驗區塊），智慧複習欄位不變
      srs.algorithm && srs.algorithm.libraryVersion === '5.4.2' && srs.algorithm.paramsId && srs.states.length === before.length
      && srs.settings && srs.session && srs.session.status === 'active' && obj.reviewLogs.filter(l => l.source === 'srs').length === 4 && obj.counts.srsStates === before.length;
    const ok = fileOk && cleared.states === 0 && cleared.logs === 0 && cleared.rs === 0 && !cleared.sess && JSON.stringify(after) === JSON.stringify(before) && sess && sess.id === srs.session.id
      && JSON.stringify(again) === JSON.stringify(before) && logs2 === 4 && Object.keys(lv0).every(k => lv[k] === lv0[k]) && idbStates === before.length;
    return { ok, detail: `匯出 v${obj.formatVersion}：${srs.states && srs.states.length} 個排程、${obj.reviewLogs.length} 筆紀錄、演算法 ${srs.algorithm && srs.algorithm.library} ${srs.algorithm && srs.algorithm.libraryVersion}、含設定與未完成本輪；清除後全部歸零；匯入後排程完全相同、本輪可繼續；再匯入一次紀錄仍 ${logs2} 筆、排程不變` };
  });

  /* ============================ 14. 單字卡（Phase 3）相容 ============================ */
  await step('R18', '單字卡', '一般單字卡是自由練習：字義開始智慧複習後不影響排程；尚未排程的字義依轉換規則建立起始排程；兩者紀錄分開', async () => {
    const { c, p } = await fresh();
    await goReview(p); await startToday(p);
    const s1 = await rateCard(p, 'easy');
    const st1 = await getState(p, s1);
    const y = ORIG[700];
    await p.evaluate(async ([s1, y, e1, ey]) => {
      const rl = await import(new URL('js/reviewlog.js', location.href).href);
      await rl.add([{ logId: 'FC-free-1', source: 'flashcards', senseId: s1, entryId: e1, rating: 'again', at: Date.now(), flipped: true, sessionId: 'FCX', mode: 'en-zh' },
        { logId: 'FC-seed-1', source: 'flashcards', senseId: y, entryId: ey, rating: 'good', at: Date.now(), flipped: true, sessionId: 'FCX', mode: 'en-zh' }]);
    }, [s1, y, entryOf(s1), entryOf(y)]);
    await p.waitForTimeout(500);
    const st1b = await getState(p, s1), sy = await getState(p, y);
    await p.click('[data-rv="pause"]'); await p.waitForSelector('.rv-view');
    await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
    const fcOk = !!(await p.$('[data-fc="start"]'));
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await p.keyboard.press('Space'); await p.waitForTimeout(400); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
    const fcLogs = (await idbAll(p, 'reviewLogs')).filter(l => l.source === 'flashcards').length;
    await c.close();
    const ok = JSON.stringify(strip(st1)) === JSON.stringify(strip(st1b)) && sy && sy.seeded === 1 && sy.status === 'learning' && fcOk && fcLogs === 3;
    return { ok, detail: `已排程字義做單字卡「不會」後排程不變 ${JSON.stringify(strip(st1)) === JSON.stringify(strip(st1b))}；未排程字義單字卡「會」→ 起始排程 ${sy && sy.status}；單字卡頁正常、紀錄 ${fcLogs} 筆（另計）` };
  });

  /* ============================ 15. 鍵盤、手機、深色 ============================ */
  await step('R19', '鍵盤', '鍵盤：Space 翻面、1～4 評價、U 復原、N 跳過（排程不變）、S 收藏、P 發音、? 說明、方向鍵切換分頁', async () => {
    const { c, p } = await fresh();
    await goReview(p);
    await p.focus('[data-tab="today"]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
    const tabNow = await p.$eval('[role="tab"][aria-selected="true"]', b => b.dataset.tab);
    await p.click('[data-tab="today"]'); await startToday(p);
    const sid = await curSid(p);
    await p.keyboard.press('p'); await p.waitForTimeout(100);
    const spoken = await p.evaluate(() => window.__spoken.map(x => x.text));
    await p.keyboard.press('s'); await p.waitForTimeout(250);
    const fav = (await idbAll(p, 'senseStates')).find(r => r.id === sid);
    await p.keyboard.press('Space'); await p.waitForTimeout(200);
    const flipped = await p.getAttribute('#fc-card', 'data-flipped');
    await p.keyboard.press('4'); await p.waitForTimeout(450);
    await p.keyboard.press('n'); await p.waitForTimeout(450);
    const sess = await rvSession(p);
    const skipped = sess.cards[1].sid;
    const stSkip = await getState(p, skipped);
    await p.keyboard.press('u'); await p.waitForTimeout(450);
    const posU = (await rvSession(p)).pos;
    await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal');
    const modalTxt = ws(await p.textContent('.modal'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    const logs = await srsLogs(p);
    await c.close();
    const ok = tabNow === 'lists' && spoken.includes(wordOf(sid)) && fav && fav.fav && flipped === 'true' && logs.length === 1 && logs[0].rating === 'easy'
      && stSkip === null && sess.results[sess.cards[1].u].r === 'skip' && posU === 1 && /Again｜忘記了/.test(modalTxt) && /U/.test(modalTxt);
    return { ok, detail: `→ 切到「${tabNow}」；P 朗讀「${spoken[0]}」；S 收藏 ${fav && fav.fav}；Space 翻面；4＝Easy；N 跳過（排程仍為空 ${stSkip === null}）；U 復原跳過 → 位置 ${posU + 1}；? 顯示評價說明` };
  });

  await step('R20', '手機', '手機：評價按鈕在底部導覽上方、點一下翻面、翻面前滑動不評價、翻面後右滑＝Good、左滑＝Again', async () => {
    const { c, p } = await fresh(PHONE, { tag: 'phone' });
    await goReview(p); await startToday(p);
    const swipe = async dx => {
      const b = await p.$eval('#fc-wrap', el => el.getBoundingClientRect().toJSON());
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
      for (let i = 1; i <= 8; i++) await p.mouse.move(b.x + b.width / 2 + (dx * i) / 8, b.y + b.height / 2 + i);
      await p.mouse.up(); await p.waitForTimeout(450);
    };
    await swipe(160);
    const l0 = (await srsLogs(p)).length;
    const f0 = await p.getAttribute('#fc-card', 'data-flipped');
    await p.tap('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(500);
    const fits = await p.evaluate(() => { const r = document.querySelector('.rv-rate').getBoundingClientRect(); const t = document.querySelector('.tabbar').getBoundingClientRect(); return r.bottom <= t.top + 1 && r.height > 40; });
    await swipe(170);
    await p.tap('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(500);
    await swipe(-170);
    const logs = await srsLogs(p);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await goReview(p, '?tab=forecast');
    const chartW = await p.$eval('.rv-svg', s => s.getBoundingClientRect().width);
    const fontPx = await p.$eval('.rv-axis', t => t.getBoundingClientRect().height);
    await c.close();
    const ok = l0 === 0 && f0 === 'false' && fits && logs.length === 2 && logs[0].rating === 'good' && logs[1].rating === 'again' && !overflow && chartW <= 390 && fontPx >= 9;
    return { ok, detail: `翻面前滑動 → ${l0} 筆；按鈕在導覽列上方 ${fits}；右滑 ${logs[0] && logs[0].rating}、左滑 ${logs[1] && logs[1].rating}；無水平捲動；預測圖寬 ${Math.round(chartW)}px、座標文字 ${fontPx.toFixed(1)}px` };
  });

  await step('R21', '深色模式', '深色模式：圖表使用深色專用配色、評價按鈕與文字可讀', async () => {
    const c = await browser.newContext(DESK); await c.addInitScript(() => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })));
    const p = await c.newPage(); watch(p, 'dark');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await srsReady(p);
    await goReview(p, '?tab=forecast');
    const sw = await p.$$eval('.rv-legend .sw', a => a.slice(0, 4).map(x => getComputedStyle(x).backgroundColor));
    await p.click('[data-tab="today"]'); await startToday(p); await flip(p);
    const btn = await p.$eval('.rv-rate-btn.good', b => ({ c: getComputedStyle(b).color, bg: getComputedStyle(b).backgroundColor }));
    const theme = await p.getAttribute('html', 'data-theme');
    await c.close();
    const lum = s => { const [r, g, b] = s.match(/\d+/g).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const ok = theme === 'dark' && sw.join() === 'rgb(228, 111, 69),rgb(19, 160, 143),rgb(122, 144, 238),rgb(194, 144, 28)' && cr(btn.c, btn.bg) >= 4.5;
    return { ok, detail: `圖例顏色 ${sw.join(' ')}；Good 按鈕對比 ${cr(btn.c, btn.bg).toFixed(1)}:1` };
  });

  /* ============================ 16. 完成報告 ============================ */
  await step('R22', '報告', '完成報告：字義數、詞條數、新字義、各評價次數、跳過、有效時間、熟悉度變化、自評回想率（與測驗正確率分開）、下一次複習；重新練習忘記的字義', async () => {
    const { c, p } = await fresh();
    await p.evaluate(() => localStorage.setItem('gsatVocabLab.srs.settings.v1', JSON.stringify({ preset: 'light', newPerDay: 5, reviewsPerDay: 30, roundSize: 10, dailyMinutes: 10 })));
    await p.reload(); await p.waitForSelector('.home-stats, .stats'); await srsReady(p);
    await goReview(p); await startToday(p);
    const plan = ['again', 'good', 'hard', 'easy'];
    let i = 0;
    while (await p.$('#fc-card') && i < 30) {
      if (i === 4) { await p.click('[data-rv="skip"]'); await p.waitForTimeout(400); }
      else await rateCard(p, plan[i % 4]);
      i++;
    }
    await p.waitForSelector('.rv-report');
    const txt = ws(await p.textContent('.rv-report'));
    const sess = await rvSession(p);
    const res = Object.values(sess.results);
    const cnt = k => res.filter(r => r.r === k).length;
    const nAgain = num(await p.textContent('[data-k="n-again"]'));
    await p.click('[data-rv="retry"]'); await p.waitForSelector('#fc-card');
    const retry = await rvSession(p);
    await c.close();
    const againSids = new Set(sess.cards.filter(x => sess.results[x.u] && sess.results[x.u].r === 'again').map(x => x.sid));
    const ok = sess.cards.length >= 5 && /完成字義\s*4/.test(txt) && /新學字義\s*4/.test(txt) && /跳過\s*1/.test(txt) && nAgain === cnt('again') && /自評回想成功率/.test(txt) && /不是測驗正確率/.test(txt)
      && /熟悉度提升/.test(txt) && /下一次複習/.test(txt) && retry.kind === 'retry' && retry.cards.length === againSids.size;
    return { ok, detail: `本輪 ${sess.cards.length} 張：Again ${cnt('again')}、Hard ${cnt('hard')}、Good ${cnt('good')}、Easy ${cnt('easy')}、跳過 ${cnt('skip')}；重新練習忘記的字義 ${retry.cards.length} 張` };
  });

  /* ============================ 17. 用字、署名、原始檔 ============================ */
  await step('R23', '用字與署名', '智慧複習所有畫面使用「妳」（無「你」「您」）；署名三行與版本（v4.0.0 起）；原始五個 HTML 與字庫未修改', async () => {
    const { c, p } = await fresh();
    const texts = [];
    for (const t of ['today', 'lists', 'forecast', 'sprint', 'settings', 'history']) { await goReview(p, '?tab=' + t); texts.push(await pageText(p)); }
    await p.click('[data-tab="today"]'); await startToday(p); texts.push(await pageText(p));
    await flip(p); texts.push(await pageText(p));
    await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal'); texts.push(await pageText(p)); await p.keyboard.press('Escape');
    await p.click('[data-rv="display"]'); await p.waitForSelector('#rv-display.open'); texts.push(await pageText(p)); await p.keyboard.press('Escape');
    await rateCard(p, 'good');
    await p.click('[data-rv="finish"]'); await p.waitForSelector('.modal'); texts.push(await pageText(p)); await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.rv-report'); texts.push(await pageText(p));
    const attrs = await p.evaluate(() => [...document.querySelectorAll('[aria-label],[title],[placeholder]')].map(e => (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || '') + (e.getAttribute('placeholder') || '')).join(' '));
    await goReview(p); const home = await pageText(p);
    const footer = ws(await p.textContent('#site-footer'));
    await p.goto(base + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const ver = ws(await p.textContent('[data-k="site-version"]'));
    await c.close();
    const all = texts.join('\n') + attrs + home;
    const bad = (all.match(/[你您]/g) || []).length;
    const she = (all.match(/妳/g) || []).length;
    const orig = manifest.sources.map(s => sha(path.join(repoRoot, s.file)) === s.sha256);
    let lexSame = null;
    try { lexSame = execSync('git show origin/main:lab/data/lexicon.json', { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024 }).equals(fs.readFileSync(lexPath)); } catch (e) { lexSame = null; }
    const ok = bad === 0 && she >= 10 && /Designed & Developed by Howard Chang/.test(footer) && /Kaohsiung Girls' Senior High School/.test(footer)
      && /v[4-9]\.\d+\.\d+（Phase [4-9](\.\d+)*）/.test(ver) && orig.every(Boolean) && lexSame !== false;
    return { ok, detail: `檢查 ${texts.length} 個畫面＋屬性：「你／您」${bad} 次、「妳」${she} 次；頁尾署名正確；版本「${ver}」；原始 HTML ${orig.filter(Boolean).length}/5 雜湊相符；字庫與 main 相同 ${lexSame}` };
  });

  /* ============================ 18. 截圖 ============================ */
  async function shotsFlow(opts, prefix, fn, theme) {
    const c = await browser.newContext({ ...opts, deviceScaleFactor: opts.isMobile ? opts.deviceScaleFactor : 2, acceptDownloads: true });
    await c.addInitScript(speechInit);
    if (theme) await c.addInitScript(t => { const s = JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1') || '{}'); s.theme = t; localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify(s)); }, theme);
    const p = await c.newPage(); watch(p, 'shot-' + prefix);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await srsReady(p);
    await fn(p, async (name, full) => { await p.waitForTimeout(400); await p.screenshot({ path: path.join(shots, `${prefix}-${name}.png`), fullPage: !!full }); });
    await c.close();
  }
  async function seed(p) {
    const some = ORIG.slice(40, 70);
    const logs = some.flatMap((s, i) => learned(s, Date.now() - (2 + (i % 7)) * DAY - HOUR, 'SH'));
    await importBackup(p, backup({ senses: some.map((s, i) => senseRec(s, [1, 2, 3, 3, 4][i % 5], OLD)), logs }));
    await p.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 15000 }).catch(() => {}); // 截圖前等匯入提示消失
  }
  if (!ONLY || ONLY.includes('shots')) {
    await shotsFlow(DESK, 'desktop', async (p, snap) => {
      await goReview(p); await snap('01-empty');
      await seed(p);
      await goReview(p); await snap('02-today', true);
      await startToday(p); await snap('03-study-front'); await flip(p); await snap('04-study-back');
      await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal'); await snap('05-rating-guide'); await p.keyboard.press('Escape');
      for (const r of ['again', 'good', 'hard', 'easy', 'good', 'good']) await rateCard(p, r);
      await p.click('[data-rv="finish"]'); await p.click('.modal-actions .btn.primary'); await p.waitForSelector('.rv-report'); await snap('06-report', true);
      for (const [t, n] of [['lists', '07-lists'], ['forecast', '08-forecast'], ['sprint', '09-sprint'], ['settings', '10-settings'], ['history', '11-history']]) { await goReview(p, '?tab=' + t); await snap(n, true); }
      await p.click('[data-rv="toggle-table"]').catch(() => {}); await goReview(p, '?tab=forecast'); await p.click('[data-fdays="days"][data-v="30"]'); await snap('12-forecast-30', true);
      await p.goto(base + '#/'); await p.waitForSelector('[data-home-today]'); await snap('13-home');
    });
    // 手機：整頁截圖（fullPage）之後 Chromium 會失去觸控裝置的 (hover: none) 模擬，所以整頁截圖放在最後
    await shotsFlow(PHONE, 'mobile', async (p, snap) => {
      await seed(p);
      await goReview(p); await snap('01-today');
      await startToday(p); await snap('03-study-front'); await flip(p); await snap('04-study-back');
      await goReview(p, '?tab=lists'); await snap('06-lists');
      await goReview(p); await snap('02-today-full', true);
      await goReview(p, '?tab=forecast'); await snap('05-forecast', true);
    });
    await shotsFlow(PHONE, 'mobile-dark', async (p, snap) => {
      await seed(p);
      await goReview(p); await snap('01-today');
      await startToday(p); await flip(p); await snap('02-study-back');
      await goReview(p, '?tab=forecast'); await snap('03-forecast', true);
    }, 'dark');
    await shotsFlow(DESK, 'desktop-dark', async (p, snap) => {
      await seed(p);
      await goReview(p); await snap('01-today');
      await startToday(p); await flip(p); await snap('02-study-back');
      await goReview(p, '?tab=forecast'); await snap('03-forecast');
    }, 'dark');
  }

  rec('R24', '穩定性', '整個測試過程沒有 JavaScript 錯誤或 HTTP 錯誤', errors.length === 0, errors.length ? errors.slice(0, 5).join(' | ') : '0 個錯誤');

  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, oldBase, at: new Date().toISOString(), browser: browser.version(), results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
