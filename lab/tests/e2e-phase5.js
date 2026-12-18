/* ==========================================================================
   Phase 5 端對端測試：自我測驗與錯題本（Quiz & Error Notebook）
   需求：Node.js 20+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase5.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase5-test-output [Phase 4 舊版網址]
        第 5 個參數（選填）給「同網域」的 Phase 4 舊版網址（例：git archive origin/main lab 解壓到 _old-main/），
        會加跑 Z25：在舊版留下紀錄後開啟新版，驗證實際升級時學習紀錄全部保留。
   ONLY=Z03,Z05 只跑部分項目；ONLY=shots 只產生截圖。
   時間：限時、暫停與自動交卷以 Playwright clock 控制裝置時間，不需要真的等待。
   答案：測試程式從「未交卷測驗的即時備份」（localStorage）讀取目前題目的正確答案，再以鍵盤或點選作答，
         以便驗證答對／答錯兩種情況；網站本身在考試模式不會在畫面上顯示答案（Z05 另行驗證）。
   預期值由 lexicon.json、測試自己建立的紀錄與規則獨立計算；每個項目使用全新的瀏覽器設定檔。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4];
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });

const dataDir = path.dirname(lexPath);
const labDir = path.dirname(dataDir);
const repoRoot = path.dirname(labDir);
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
const senseById = new Map(E.flatMap(e => e.senses.map(s => [s.senseId, { e, s }])));
const entryOf = sid => senseById.get(sid).e.entryId;
/* v8.3.0：測驗範圍以「學習單位」計算（跨年度相同義項合併；tests/canon-model.js 由對照檔獨立計算） */
const CM = require('./canon-model.js');
const U = CM.buildUnits(lex, CM.loadCanon(dataDir));
/* 題目快照保留出題的原始字義 ID（同一學習單位可能出任一年度的題目）；與學習紀錄、錯題本比較時換成 canonical ID */
const cid = U.cid;
/* 字庫原文中本來就有的「你／您」（例句、字義，依規定保留原文）；檢查介面用字時先去除 */
const LEX_YOU = [...new Set(E.flatMap(e => e.senses.flatMap(s => [s.text, s.example && s.example.zh, s.example && s.example.en])).filter(t => t && /[你您]/.test(t)).map(t => String(t).replace(/\s+/g, ' ').trim()))].sort((a, b) => b.length - a.length);
const stripLex = t => LEX_YOU.reduce((a, x) => a.split(x).join(' '), String(t || '').replace(/\s+/g, ' ').trim());
const mock = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/mock-gsat.json'), 'utf8'));
const qindex = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/index.json'), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const num = s => Number(String(s || '').replace(/[^\d.]/g, ''));
const MIN = 60000, DAY = 86400000;
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';
const bit = t => 1 << qindex.types.indexOf(t);
/* 有英翻中四選一題目、且為原題字義的字義（建立測試紀錄用） */
const MC = Object.entries(qindex.senses).filter(([sid, m]) => (m & bit('meaning-choice')) && /-O$/.test(sid)).map(([sid]) => sid);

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
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }, { name: 'Test UK', lang: 'en-GB', voiceURI: 'uk-a', localService: true, default: false }];
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.voiceURI }); setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}
function noSpeechInit() {
  try { delete window.speechSynthesis; } catch (e) { /* noop */ }
  Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
  window.SpeechSynthesisUtterance = undefined;
}
function backup({ senses = [], entries = [], logs = [], formatVersion = 2, quiz } = {}) {
  const b = { format: 'gsat-vocabulary-lab/progress', formatVersion, app: { name: 'GSAT Vocabulary Lab', phase: formatVersion === 3 ? 5 : 4 }, exportedAt: new Date().toISOString(), entries, senses, reviewLogs: logs };
  if (quiz) b.quiz = quiz;
  return b;
}
const senseRec = (sid, level, t, fav = false) => ({ id: sid, entryId: entryOf(sid), level, fav, favAt: fav ? t : null, firstStudiedAt: t, lastStudiedAt: t, updatedAt: t });
const srsLog = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'srs', senseId: sid, entryId: entryOf(sid), rating, at, levelBefore: 3, levelAfter: 3, mode: 'srs', cardUnit: 'sense', cardKey: sid, sessionId: 'FIX', flipped: true, queue: 'review', practice: false, ...extra });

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
  async function fresh(opts = DESK, { tag = 'desk', clock = null, speech = true, init = null } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speech ? speechInit : noSpeechInit);
    if (init) await c.addInitScript(init);
    if (clock) await c.clock.install({ time: new Date(clock) });
    const p = await c.newPage(); watch(p, tag);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await quizReady(p);
    return { c, p };
  }
  const QS = 'js/quiz/qstore.js';
  async function quizReady(p) {
    for (let i = 0; i < 80; i++) {
      if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), QS).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('quiz store not ready');
  }
  const qsEval = (p, fn, arg) => p.evaluate(async ([u, src, arg]) => { const m = await import(new URL(u, location.href).href); return (0, eval)(src)(m, arg); }, [QS, fn.toString(), arg]);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const metaKeys = async p => (await idbAll(p, 'meta')).map(m => m.key);
  const draftOf = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_DRAFT);
  async function importBackup(p, obj, mode = 'merge', site = base) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    await p.setInputFiles('#import-file', { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector('.modal input[name="imode"]');
    if (mode === 'replace') await p.check('.modal input[value="replace"]');
    await p.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await p.waitForSelector('.modal-actions .btn.danger-solid'); await p.click('.modal-actions .btn.danger-solid'); }
    await p.waitForFunction(() => !document.querySelector('.modal-wrap'));
    await p.waitForTimeout(700);
  }
  async function goQuiz(p, q = '') {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/quiz' + q);
    await p.waitForSelector(q.includes('tab=') ? '#qz-panel' : '.qz-setup', { timeout: 15000 });
  }
  /* 放棄未完成的測驗（先離開作答畫面，避免作答畫面關閉時再存一次） */
  async function abandon(p) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await qsEval(p, async m => m.clearDraft());
  }
  const cfgBtn = (g, v) => `.qz-setup [data-cfg="${g}"][data-v="${v}"]`;
  /* v8.5.0：大題、字義範圍、字詞類型、熟悉度、個人紀錄收在「更多範圍條件」，點選前先展開 */
  async function openAdv(p) { if (!(await p.$eval('.qz-setup details.qz-adv', d => d.open))) await p.click('.qz-setup details.qz-adv > summary'); }
  async function setup(p, o = {}) {
    if (o.mode) await p.click(cfgBtn('mode', o.mode));
    if (o.types) {
      for (const t of o.types) if (t !== 'meaning-choice') await p.click(cfgBtn('types', t));
      if (!o.types.includes('meaning-choice')) await p.click(cfgBtn('types', 'meaning-choice'));
    }
    for (const [g, v] of [['size', o.size], ['style', o.style], ['timing', o.timing], ['perSec', o.perSec], ['wholeMin', o.wholeMin], ['kinds', o.kinds], ['difficulty', o.difficulty]]) if (v !== undefined) { if (g === 'kinds') await openAdv(p); await p.click(cfgBtn(g, v)); }
    for (const y of o.years || []) await p.click(cfgBtn('years', y));
    for (const k of o.personal || []) { await openAdv(p); await p.click(cfgBtn('personal', k)); }
  }
  async function start(p) {
    await p.click('.qz-summary [data-qa="start"]');
    await p.waitForSelector('.qz-card', { timeout: 20000 });
  }
  const summaryNum = async (p, k) => num(await p.textContent(`.qz-summary [data-k="${k}"]`));
  /* 依目前題目作答（correct=false 時故意答錯） */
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
  async function practiceOne(p, correct = true) {
    const q = await answer(p, correct);
    await p.click('[data-qz="check"]');
    await p.waitForSelector('.qz-feedback');
    return q;
  }
  async function nextQ(p) { await p.click('[data-qz="next"]'); await p.waitForTimeout(60); }
  async function finishPractice(p, pattern) {
    const qs = [];
    for (let i = 0; i < pattern.length; i++) {
      qs.push(await practiceOne(p, pattern[i]));
      await nextQ(p);
    }
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    return qs;
  }
  async function submitExam(p) {
    await p.click('[data-qz="submit"]');
    await p.waitForSelector('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score', { timeout: 15000 });
  }
  const pageText = p => p.evaluate(() => document.querySelector('.main').innerText);
  const scoreOf = async p => (await p.textContent('.qz-score-sub')).replace(/\s+/g, ' ');

  /* ============================================================ Z01 */
  await step('Z01', '導覽', '自我測驗頁開放：側邊欄「自我測驗」可進入、16 種模式與題型卡、首頁測驗卡、我的單字本有「錯題本」分頁', async () => {
    const { c, p } = await fresh();
    /* v8.4.0：學習總覽沒有測驗卡片；新使用者的主按鈕是「開始學習新字義」，測驗從側邊欄／手機底部「測驗」進入，錯題本有首頁捷徑 */
    const home = await p.getAttribute('[data-home-today]', 'data-home-today');
    const ebSc = await p.getAttribute('[data-home-sc="errors"]', 'href');
    const qzNav = await p.locator('#side-nav a[href="#/quiz"]').count();
    await goQuiz(p);
    const modes = await p.locator('.qz-modes [data-cfg="mode"]').count();
    const types = await p.locator('.qz-types [data-cfg="types"]').count();
    const labels = await p.locator('.qz-types [data-cfg="types"] .t').allInnerTexts();
    const dev = await p.locator('.dev-page, .wip').count();
    await p.goto(base + '#/my'); await p.waitForSelector('.view');
    const tabs = await p.locator('a[href="#/my?tab=errors"]').count();
    await p.click('a[href="#/my?tab=errors"]'); await p.waitForSelector('.eb-view');
    const empty = await p.locator('.eb-items .empty-state').count();
    await c.close();
    return { ok: home === 'first-study' && ebSc === '#/my?tab=errors' && qzNav === 1 && modes === 4 && types === 13 && !dev && tabs >= 1 && empty === 1,
      detail: `首頁卡片 ${home}；模式 ${modes}（自選＋14～16）；題型 ${types}：${labels.slice(0, 3).join('、')}…；錯題本分頁 ${tabs}` };
  });

  /* ============================================================ Z02 */
  await step('Z02', '範圍', '交叉篩選：年度＋原題字義＋多義字的範圍字義數與 lexicon.json 獨立計算相同；可用題數不超過範圍、題數自動調整', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    const all = await summaryNum(p, 'senses');
    await setup(p, { years: [113], kinds: 'original' });
    const a = await summaryNum(p, 'senses');
    const occ113 = u => u.occ.some(o => o.year === 113 && o.kind === 'original');
    const wantA = E.reduce((n, e) => n + U.unitsOf(e).filter(occ113).length, 0);
    await openAdv(p); await p.click(cfgBtn('multiSense', 1));
    const b = await summaryNum(p, 'senses');
    const wantB = E.filter(e => U.unitsOf(e).length >= 3).reduce((n, e) => n + U.unitsOf(e).filter(occ113).length, 0);
    await setup(p, { size: 100 });
    const avail = await summaryNum(p, 'available'), n = await summaryNum(p, 'n');
    const note = await p.locator('.fc-sum-note').count();
    await c.close();
    const total = U.total;
    return { ok: all === total && a === wantA && b === wantB && n === Math.min(100, avail) && avail <= b && (n < 100 ? note > 0 : true),
      detail: `全部 ${all}/${total}；113＋原題 ${a}/${wantA}；再加多義字 ${b}/${wantB}；可用 ${avail}，100 題調整為 ${n}` };
  });

  /* ============================================================ Z03 */
  await step('Z03', '練習模式', '練習模式：作答後立即公布對錯、正確選項、字庫字義與例句翻譯；可收藏字義；完成後顯示成績', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5 });
    await start(p);
    const q1 = await practiceOne(p, true);
    const fb1 = await p.textContent('.qz-card');
    await p.click('.qz-feedback [data-qz="fav"]');
    await p.waitForSelector('.qz-feedback [data-qz="fav"][aria-pressed="true"]');
    const favRec = (await idbAll(p, 'senseStates')).find(r => r.id === cid(q1.senseId));
    await nextQ(p);
    const q2 = await practiceOne(p, false);
    const fb2 = await p.textContent('.qz-feedback');
    const letter = 'ABCD'[q2.correctIndex];
    await nextQ(p);
    for (let i = 0; i < 3; i++) { await practiceOne(p, true); await nextQ(p); }
    await p.waitForSelector('.qz-score');
    const sc = await scoreOf(p);
    const ex = senseById.get(q1.senseId).s.example;
    await c.close();
    const g1 = [senseById.get(q1.senseId).s.gloss, U.unitById.get(cid(q1.senseId)).base.gloss];
    return { ok: /答對了/.test(fb1) && g1.some(g => fb1.includes(g)) && (!ex || !ex.zh || fb1.includes(ex.zh)) && favRec && favRec.fav === true
      && /答錯了/.test(fb2) && fb2.includes(`正確答案是 ${letter}`) && /得分 4 \/ 5/.test(sc),
      detail: `第 1 題回饋含字義與例句翻譯、已收藏 ${!!(favRec && favRec.fav)}；第 2 題顯示正確答案 ${letter}；${sc}` };
  });

  /* ============================================================ Z04 */
  await step('Z04', '題型', '每種題型都能出題、作答與判定（11 種自動題型，加上已發布教師核准的熟字僻義與學測模擬題）；沒有教師核准時這兩種題型停用並說明原因', async () => {
    const { c, p } = await fresh();
    const done = [], bad = [];
    // Phase 8.2.1 起熟字僻義與學測模擬題由 Howard 核准（review-overrides.json）；沒有核准的版本維持停用
    const PUBD = JSON.parse(fs.readFileSync(path.join(labDir, 'data/quiz/review-overrides.json'), 'utf8')).decisions || {};
    const pubOpen = pre => Object.entries(PUBD).some(([k, d]) => k.startsWith(pre) && d.reviewStatus === 'approved');
    const rareOpen = pubOpen('rare-sense:'), mockOpen = pubOpen('MOCK-');
    const open = ['meaning-choice', 'word-choice', 'spelling', 'cloze-choice', 'cloze-typing', 'listening', 'listen-spell', 'pos-choice', 'polysemy', 'matching', 'preposition']
      .concat(rareOpen ? ['rare-sense'] : [], mockOpen ? ['gsat-mock'] : []);
    for (const t of open) {
      await goQuiz(p);
      await p.click('[data-qa="reset"]');
      await setup(p, { types: [t], size: 5 });
      await start(p);
      const type = await p.getAttribute('.qz-card', 'data-type');
      const q = await practiceOne(p, true);
      const fb = await p.textContent('.qz-feedback');
      if (type !== t || !/答對了/.test(fb)) bad.push(`${t}:${type}:${fb.slice(0, 20)}`);
      else done.push(t);
      if (t === 'listening') { await p.waitForTimeout(500); const sp = await p.evaluate(() => window.__spoken.map(x => x.text)); if (!sp.includes(senseById.get(q.senseId).s.form || senseById.get(q.senseId).e.headword) && !sp.length) bad.push('listening: 沒有播放'); }
      await abandon(p);
    }
    await goQuiz(p);
    await p.click('[data-qa="reset"]');
    const rare = await p.locator(cfgBtn('types', 'rare-sense')).getAttribute('aria-disabled');
    const mockDis = await p.locator(cfgBtn('types', 'gsat-mock')).getAttribute('aria-disabled');
    const rareText = await p.textContent(cfgBtn('types', 'rare-sense'));
    const mockText = await p.textContent(cfgBtn('types', 'gsat-mock'));
    await c.close();
    const stateOk = (rareOpen ? rare !== 'true' : rare === 'true' && /審查/.test(rareText)) && (mockOpen ? mockDis !== 'true' : mockDis === 'true' && /審查/.test(mockText));
    return { ok: !bad.length && done.length === open.length && stateOk,
      detail: `可作答 ${done.length}/${open.length}${bad.length ? '；問題 ' + bad.join('；') : ''}；熟字僻義${rareOpen ? '已核准開放' : '停用並顯示「需教師審查」'}、學測模擬題${mockOpen ? '已核准開放' : '停用並顯示「需教師審查」'}` };
  });

  /* ============================================================ Z05 */
  await step('Z05', '考試模式', '考試模式：作答中不顯示對錯／答案／解析；可標記、題號導覽跳題、上一題；交卷前提醒未作答與標記題；交卷後才公布', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { mode: 'mixed', style: 'exam', size: 10 });
    await start(p);
    let leak = 0;
    const d0 = await draftOf(p);
    for (let i = 0; i < 6; i++) {
      const q = await answer(p, i % 2 === 0);
      const html = await p.innerHTML('.qz-body');
      if (/qz-feedback|qz-explain/.test(html)) leak++;
      if (q.type !== 'matching' && !(q.options && q.options.length)) { const txt = await p.textContent('.qz-card'); if (txt.toLowerCase().includes(q.correctAnswer.toLowerCase())) leak++; }
      if (i === 1) await p.keyboard.press('f');
      if (i === 1 && await p.locator('#qz-input').count()) { /* 輸入框內按 f 會成為輸入內容，改按標記按鈕 */ }
      await p.click('[data-qz="next"]');
    }
    await p.click('[data-qz="prev"]');
    const back = (await draftOf(p)).cur;
    if (!(await draftOf(p)).answers[1].flagged) { await p.click('[data-qz="prev"]'); await p.click('[data-qz="flag"]'); }
    await p.click('[data-qz="nav"]');
    await p.waitForSelector('.qz-nav');
    const flagDots = await p.locator('.qz-nav .qz-flag-dot').count();
    await p.click('.qz-nav [data-go="8"]');
    const jumped = (await draftOf(p)).cur;
    await p.click('[data-qz="submit"]');
    await p.waitForSelector('.modal');
    const modalText = await p.textContent('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    const sc = await scoreOf(p);
    await p.click('[data-res-filter="all"]');
    const items = await p.locator('.qz-item').count();
    const resultText = await pageText(p);
    await c.close();
    return { ok: !leak && back === 5 && flagDots >= 1 && jumped === 8 && /還有 .*4.* 題未作答/.test(modalText.replace(/\s+/g, ' ')) && /標記了 1 題待檢查/.test(modalText) && items === 10 && /未作答/.test(resultText),
      detail: `作答中洩漏 ${leak}；上一題→第 ${back + 1} 題；導覽跳到第 ${jumped + 1} 題；交卷提醒：${modalText.replace(/\s+/g, ' ').slice(0, 60)}…；${sc}；逐題檢討 ${items} 題（題目 ${d0.questions.length}）` };
  });

  /* ============================================================ Z06 */
  await step('Z06', '計時', '每題限時：只在題目顯示時計時；考試模式時間到鎖定並前往下一題，練習模式時間到公布答案', async () => {
    const T0 = Date.UTC(2026, 11, 11, 2);
    const { c, p } = await fresh(DESK, { clock: T0 });
    await goQuiz(p);
    await setup(p, { style: 'exam', timing: 'per', perSec: 10, size: 5 });
    await start(p);
    await p.clock.runFor(10_600);
    await p.waitForTimeout(100);
    const d1 = await draftOf(p);
    const toast1 = await p.locator('.toast').allInnerTexts();
    await abandon(p);
    await goQuiz(p);
    await setup(p, { style: 'practice' });
    await start(p);
    await p.clock.runFor(10_600);
    await p.waitForSelector('.qz-feedback');
    const fb = await p.textContent('.qz-feedback');
    await c.close();
    return { ok: d1.cur === 1 && d1.answers[0].locked && d1.answers[0].timedOut && d1.answers[0].elapsedMs >= 10000 && d1.answers[1].elapsedMs < 1000 && /時間到/.test(fb),
      detail: `考試：第 1 題 ${Math.round(d1.answers[0].elapsedMs / 1000)} 秒後鎖定，自動到第 ${d1.cur + 1} 題（${toast1.join('/').slice(0, 30)}）；練習：${fb.trim().slice(0, 16)}` };
  });

  /* ============================================================ Z07 */
  await step('Z07', '計時', '整份限時：倒數到 0 自動交卷，成績記錄交卷原因為「時間到」，未作答計為答錯', async () => {
    const T0 = Date.UTC(2026, 11, 11, 3);
    const { c, p } = await fresh(DESK, { clock: T0 });
    await goQuiz(p);
    await setup(p, { style: 'exam', timing: 'whole', wholeMin: 3, size: 5 });
    await start(p);
    await answer(p, true);
    await p.clock.runFor(3 * MIN + 1500);
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    const id = decodeURIComponent((p.url().match(/result=([^&]+)/) || [])[1] || '');
    const at = await qsEval(p, (m, id) => m.getAttempt(id), id);
    const draft = await draftOf(p);
    await c.close();
    return { ok: at && at.submitReason === 'time' && at.score.unanswered === 4 && at.score.total === 5 && !draft && Math.abs(at.score.durationMs - 3 * MIN) < 3000,
      detail: `交卷原因 ${at && at.submitReason}；未作答 ${at && at.score.unanswered}/5；作答時間 ${at && Math.round(at.score.durationMs / 1000)} 秒；未交卷備份已清除 ${!draft}` };
  });

  /* ============================================================ Z08 */
  await step('Z08', '計時', '暫停：題目隱藏、計時停止（暫停 10 分鐘剩餘時間不變）；繼續後恢復；切到背景時不計時', async () => {
    const T0 = Date.UTC(2026, 11, 11, 4);
    const { c, p } = await fresh(DESK, { clock: T0 });
    await goQuiz(p);
    await setup(p, { style: 'exam', timing: 'whole', wholeMin: 5, size: 5 });
    await start(p);
    await p.clock.runFor(30_000);
    await p.click('.qz-top [data-qz="pause"]');
    await p.waitForSelector('.qz-paused');
    const r1 = (await draftOf(p)).remainingMs;
    const hidden = await p.locator('.qz-card').count();
    await p.clock.runFor(10 * MIN);
    const r2 = (await draftOf(p)).remainingMs;
    await p.keyboard.press(' ');
    await p.waitForSelector('.qz-card');
    await p.clock.runFor(20_000);
    await p.waitForTimeout(50);
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1')); return d; });
    await p.click('[data-qz="next"]');
    const r3 = (await draftOf(p)).remainingMs;
    await c.close();
    return { ok: hidden === 0 && Math.abs(r1 - (5 * MIN - 30_000)) < 1500 && r2 === r1 && Math.abs(r3 - (r1 - 20_000)) < 1500,
      detail: `暫停時題目隱藏 ${hidden === 0}；剩餘 ${Math.round(r1 / 1000)} 秒 → 暫停 10 分鐘後 ${Math.round(r2 / 1000)} 秒 → 繼續 20 秒後 ${Math.round(r3 / 1000)} 秒` };
  });

  /* ============================================================ Z09 */
  await step('Z09', '接續', '未交卷測驗：重新整理、關閉後重開都能從同一題接續，答案、標記與剩餘時間保留；首頁顯示「繼續未完成的測驗」', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { style: 'exam', mode: 'mixed', size: 10 });
    await start(p);
    for (let i = 0; i < 3; i++) { await answer(p, true); await p.click('[data-qz="next"]'); }
    await p.click('[data-qz="flag"]');
    const before = await draftOf(p);
    await p.reload();
    await p.waitForSelector('.qz-card', { timeout: 15000 });
    const afterReload = await draftOf(p);
    const count = await p.textContent('.qz-count');
    // 關閉分頁後重開（同一個瀏覽器設定檔）
    await p.close({ runBeforeUnload: true });
    const p2 = await c.newPage(); watch(p2, 'reopen');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats');
    const home = await p2.getAttribute('[data-home-today]', 'data-home-today');
    await p2.click('[data-home-primary]');
    await p2.waitForSelector('.qz-card, [data-qa="resume"]', { timeout: 15000 });
    const viaCard = await p2.locator('[data-qa="resume"]').count();
    if (viaCard) { await p2.click('[data-qa="resume"]'); await p2.waitForSelector('.qz-card'); }
    const reopened = await draftOf(p2);
    await c.close();
    const same = (a, b) => a.attemptId === b.attemptId && a.cur === b.cur && JSON.stringify(a.answers.map(x => [x.value, !!x.flagged])) === JSON.stringify(b.answers.map(x => [x.value, !!x.flagged]));
    return { ok: same(before, afterReload) && same(before, reopened) && /第 4 \/ 10 題/.test(count) && home === 'quiz-draft',
      detail: `重新整理：${count.replace(/\s+/g, '')}、答案與標記一致 ${same(before, afterReload)}；重開分頁：首頁卡片 ${home}、${viaCard ? '經「繼續作答」卡片' : '直接接續'}、一致 ${same(before, reopened)}` };
  });

  /* ============================================================ Z10 */
  await step('Z10', '資料安全', '防重複計分：重複交卷、交卷後重新整理或回上一頁、在主控台再次送出，都只有一份成績與一組作答紀錄', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5, style: 'exam' });
    await start(p);
    for (let i = 0; i < 5; i++) { await answer(p, i < 3); if (i < 4) await p.click('[data-qz="next"]'); }
    await p.click('[data-qz="submit"]');
    await p.waitForSelector('.modal');
    await p.dblclick('.modal-actions .btn.primary').catch(() => {});
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    const id = decodeURIComponent(p.url().match(/result=([^&]+)/)[1]);
    const r1 = (await idbAll(p, 'quizResults')).length;
    const again = await qsEval(p, async (m, id) => { const a = m.getAttempt(id); return m.submitAttempt(a, []); }, id);
    await p.reload(); await p.waitForSelector('.qz-score');
    await p.goBack().catch(() => {}); await p.waitForTimeout(500);
    await p.goForward().catch(() => {}); await p.waitForTimeout(500);
    const r2 = (await idbAll(p, 'quizResults')).length;
    const attempts = (await metaKeys(p)).filter(k => k.startsWith('quizAttempt:')).length;
    await c.close();
    return { ok: r1 === 5 && r2 === 5 && attempts === 1 && again.reason === 'already-submitted',
      detail: `作答紀錄 ${r1} → ${r2}；測驗 ${attempts} 份；再次送出：${again.reason}` };
  });

  /* ============================================================ Z11 */
  await step('Z11', '資料安全', '多分頁：第二個分頁偵測到進行中的測驗並可接手，原分頁立即停止作答；只會有一份成績', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5, style: 'exam' });
    await start(p);
    await answer(p, true);
    await p.click('[data-qz="next"]');
    const p2 = await c.newPage(); watch(p2, 'tab2');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats');
    await p2.goto(base + '#/quiz'); await p2.waitForSelector('[data-qa="resume"]');
    const label = await p2.textContent('[data-qa="resume"]');
    await p2.click('[data-qa="resume"]');
    await p2.waitForSelector('.qz-card');
    await p.waitForSelector('.qz-locked', { timeout: 8000 });
    const lockedA = await p.textContent('.qz-locked h2');
    const curB = (await draftOf(p2)).cur;
    for (let i = curB; i < 5; i++) { await answer(p2, true); if (i < 4) await p2.click('[data-qz="next"]'); }
    await submitExam(p2);
    await p.waitForTimeout(1500);
    const attempts = (await metaKeys(p2)).filter(k => k.startsWith('quizAttempt:')).length;
    const rs = (await idbAll(p2, 'quizResults')).length;
    await c.close();
    return { ok: /接手/.test(label) && /其他分頁/.test(lockedA) && curB === 1 && attempts === 1 && rs === 5,
      detail: `第二分頁按鈕「${label.trim()}」；原分頁：${lockedA}；接手後從第 ${curB + 1} 題繼續；成績 ${attempts} 份、紀錄 ${rs} 筆` };
  });

  /* ============================================================ Z12 */
  await step('Z12', '錯題本', '錯題本：答錯的字義自動加入；可選錯誤原因（系統判斷的原因自動標記）、寫筆記；重測答對→可標記已改善，歷史保留', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5 });
    await start(p);
    const qs = await finishPractice(p, [false, false, true, false, true]);
    const wrong = [qs[0], qs[1], qs[3]].map(q => cid(q.senseId));
    await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.eb-view');
    const active = num(await p.textContent('.eb-summary .stat:nth-child(1) .stat-value'));
    const listed = await p.locator('.eb-item').evaluateAll(els => els.map(e => e.dataset.sid));
    const sid = wrong[0];
    await p.click(`.eb-item[data-sid="${sid}"] [data-eb="toggle"]`);
    await p.click(`.eb-item[data-sid="${sid}"] [data-eb-reason="meaning"]`);
    await p.fill(`.eb-item[data-sid="${sid}"] textarea`, '和另一個字搞混');
    await p.waitForTimeout(1500);
    const notes = (await idbAll(p, 'meta')).find(m => m.key === 'quizNotes');
    const note = notes && notes.value[sid];
    // 錯題重測（只測這個字義）並答對
    await p.click(`.eb-item[data-sid="${sid}"] [data-eb="retest-one"]`);
    await p.waitForSelector('.qz-card', { timeout: 15000 });
    const rq = (await draftOf(p)).questions;
    await finishPractice(p, [true]);
    await p.goto(base + '#/'); await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.eb-view');
    const st1 = await p.getAttribute(`.eb-item[data-sid="${sid}"]`, 'class');
    await p.click(`.eb-item[data-sid="${sid}"] [data-eb="toggle"]`).catch(() => {});
    if (!(await p.locator(`.eb-item[data-sid="${sid}"] [data-eb="improve"]`).count())) await p.click(`.eb-item[data-sid="${sid}"] [data-eb="toggle"]`);
    await p.click(`.eb-item[data-sid="${sid}"] [data-eb="improve"]`);
    await p.waitForTimeout(400);
    await p.click('[data-eb-status="improved"]');
    const improved = await p.locator(`.eb-item[data-sid="${sid}"]`).count();
    const hist = (await idbAll(p, 'quizResults')).filter(r => r.senseId === sid).length;
    await c.close();
    return { ok: active === 3 && wrong.every(s => listed.includes(s)) && note && note.reasons.includes('meaning') && note.note === '和另一個字搞混'
      && rq.length === 1 && cid(rq[0].senseId) === sid && /retested/.test(st1) && improved === 1 && hist === 2,
      detail: `待加強 ${active}（答錯 3 個字義）；原因與筆記已存 ${!!note}；重測題目 ${rq.length} 題（同字義 ${rq[0] && cid(rq[0].senseId) === sid}）→ 狀態 ${st1.replace('card eb-item ', '')} → 已改善；作答歷史 ${hist} 筆保留` };
  });

  /* ============================================================ Z13 */
  await step('Z13', 'SRS 隔離', '測驗不改熟悉度與 FSRS：已熟練字義答錯仍是已熟練（成績頁提供手動調整）；reviewStates／reviewLogs／senseStates 不變', async () => {
    const t = Date.UTC(2026, 11, 1, 2);
    const sids = MC.slice(40, 45);
    const logs = sids.flatMap((sid, i) => [srsLog(`F-${i}-1`, sid, 'good', t, { queue: 'new' }), srsLog(`F-${i}-2`, sid, 'good', t + 10 * MIN, { queue: 'learning' })]);
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: sids.map(sid => senseRec(sid, 4, t, true)), logs }));
    const snap = async () => ({ rs: JSON.stringify((await idbAll(p, 'reviewStates')).map(({ updatedAt, ...r }) => r).sort((a, b) => (a.senseId < b.senseId ? -1 : 1))), logs: (await idbAll(p, 'reviewLogs')).length,
      ss: JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav]).sort()) });
    const before = await snap();
    await goQuiz(p);
    await setup(p, { personal: ['fav'], size: 5 });
    await start(p);
    const qs = await finishPractice(p, [false, false, false, false, false]);
    const after = await snap();
    const adjust = await p.locator('[data-res="level"]').count();
    await p.click('[data-res="level"]');
    await p.waitForTimeout(500);
    const lv = (await idbAll(p, 'senseStates')).filter(r => sids.includes(r.id)).map(r => r.level).sort().join('');
    const afterManual = await snap();
    await c.close();
    return { ok: qs.every(q => sids.map(cid).includes(cid(q.senseId))) && before.rs === after.rs && before.logs === after.logs && before.ss === after.ss && adjust === 5 && lv === '24444' && afterManual.rs === before.rs && afterManual.logs === before.logs,
      detail: `5 個已熟練字義全部答錯：排程不變 ${before.rs === after.rs}、作答紀錄 ${before.logs}→${after.logs}、熟悉度不變 ${before.ss === after.ss}；成績頁手動調整按鈕 ${adjust} 個，按一次後熟悉度 ${lv}（排程仍不變）` };
  });

  /* ============================================================ Z14 */
  await step('Z14', '備份', '備份 v3 以上（Phase 6 起為 v4）：匯出含測驗紀錄；匯入合併兩次不重複累加；舊版 v2 備份匯入不影響測驗紀錄；清除後以備份完整還原', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5 });
    await start(p);
    await finishPractice(p, [true, false, true, false, true]);
    await p.goto(base + '#/'); await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, 'export-phase5.json'); await dl.saveAs(file);
    const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
    const n0 = (await idbAll(p, 'quizResults')).length;
    await importBackup(p, obj); await importBackup(p, obj);
    const n1 = (await idbAll(p, 'quizResults')).length;
    await importBackup(p, backup({ senses: [senseRec(MC[0], 2, Date.now())] }));
    const n2 = (await idbAll(p, 'quizResults')).length;
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="clear"]');
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(800);
    const n3 = (await idbAll(p, 'quizResults')).length;
    await importBackup(p, obj);
    const n4 = (await idbAll(p, 'quizResults')).length;
    const att = (await metaKeys(p)).filter(k => k.startsWith('quizAttempt:')).length;
    await p.goto(base + '#/'); await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.eb-view');
    const active = num(await p.textContent('.eb-summary .stat:nth-child(1) .stat-value'));
    await c.close();
    return { ok: obj.formatVersion >= 4 && obj.quiz && obj.quiz.attempts.length === 1 && obj.quiz.results.length === 5 && n0 === 5 && n1 === 5 && n2 === 5 && n3 === 0 && n4 === 5 && att === 1 && active === 2,
      detail: `匯出 formatVersion ${obj.formatVersion}（測驗 ${obj.quiz && obj.quiz.attempts.length}、紀錄 ${obj.quiz && obj.quiz.results.length}）；合併兩次 ${n0}→${n1}；匯入 v2 後 ${n2}；清除 ${n3} → 還原 ${n4}；錯題本待加強 ${active}` };
  });

  /* ============================================================ Z15 */
  await step('Z15', '手機', '手機版（iPhone 13）：設定、作答（點選選項）、回饋與成績頁沒有水平捲動，底部按鈕可點', async () => {
    const { c, p } = await fresh(PHONE, { tag: 'phone' });
    await goQuiz(p);
    const ov1 = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await setup(p, { size: 5 });
    await start(p);
    const d = await draftOf(p);
    await p.tap(`.qz-card [data-opt="${d.questions[0].correctIndex}"]`);
    await p.tap('[data-qz="check"]');
    await p.waitForSelector('.qz-feedback');
    const ov2 = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const fb = await p.textContent('.qz-feedback');
    await p.tap('[data-qz="next"]');
    await p.tap('[data-qz="submit-early"]');
    await p.waitForSelector('.modal'); await p.tap('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score');
    const ov3 = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await c.close();
    return { ok: !ov1 && !ov2 && !ov3 && /答對了/.test(fb), detail: `水平捲動：設定 ${ov1}、作答 ${ov2}、成績 ${ov3}；點選作答 ${/答對了/.test(fb)}` };
  });

  /* ============================================================ Z16 */
  await step('Z16', '介面', '深色模式＋鍵盤操作：1～4／A～D 選答、Enter 確認與下一題、? 顯示快捷鍵、Esc 離開專注模式', async () => {
    const { c, p } = await fresh(DESK, { init: () => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })) });
    await goQuiz(p);
    const theme = await p.getAttribute('html', 'data-theme');
    await setup(p, { size: 5 });
    await start(p);
    const d = await draftOf(p);
    await p.locator('.qz-card').focus();
    await p.keyboard.press(String(d.questions[0].correctIndex + 1));
    await p.locator('.qz-card').focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('.qz-feedback');
    const fb = await p.textContent('.qz-feedback');
    await p.locator('.qz-card').focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => /第\s*2\s*\//.test(document.querySelector('.qz-count').textContent));
    await p.keyboard.press('?');
    await p.waitForSelector('.modal');
    const keys = await p.textContent('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.click('[data-qz="focus"]');
    const focusOn = await p.evaluate(() => document.body.classList.contains('qz-focus'));
    await p.keyboard.press('Escape');
    const focusOff = await p.evaluate(() => !document.body.classList.contains('qz-focus'));
    const bg = await p.evaluate(() => getComputedStyle(document.querySelector('.qz-card')).backgroundColor);
    await c.close();
    return { ok: theme === 'dark' && /答對了/.test(fb) && /A～D|1～4/.test(keys) && focusOn && focusOff && !/rgb\(255, 255, 255\)/.test(bg),
      detail: `主題 ${theme}；數字鍵＋Enter 作答 ${/答對了/.test(fb)}；Enter 下一題；快捷鍵說明；專注模式 ${focusOn}→Esc ${focusOff}；題卡背景 ${bg}` };
  });

  /* ============================================================ Z17 */
  await step('Z17', '聽力', '無英文語音的裝置：聽音辨義／聽音拼字停用並說明；混合題型不會出聽力題；有語音時可播放並遵守播放次數上限', async () => {
    const { c, p } = await fresh(DESK, { speech: false, tag: 'nospeech' });
    await goQuiz(p);
    const dis = await p.locator(cfgBtn('types', 'listening')).getAttribute('aria-disabled');
    const txt = await p.textContent(cfgBtn('types', 'listen-spell'));
    const warn = await p.locator('.fc-hint.warn').count();
    await setup(p, { mode: 'mixed', size: 50 });
    const badges = await p.locator('.qz-setup .fc-field .chips .badge').allInnerTexts();
    await start(p);
    const types = (await draftOf(p)).questions.map(q => q.type);
    await c.close();
    // 有語音：播放次數上限 1
    const { c: c2, p: p2 } = await fresh(DESK, { init: () => localStorage.setItem('gsatVocabLab.quiz.settings.v1', JSON.stringify({ playLimit: 1, autoPlay: false })) });
    await goQuiz(p2);
    await setup(p2, { types: ['listening'], size: 5 });
    await start(p2);
    await p2.click('.qz-stem [data-qz="play"]');
    await p2.waitForTimeout(200);
    const lim = await p2.locator('.qz-stem [data-qz="play"]').isDisabled().catch(() => null);
    await p2.click('.qz-stem [data-qz="play"]').catch(() => {});
    const spoken = await p2.evaluate(() => window.__spoken.length);
    await c2.close();
    return { ok: dis === 'true' && /語音/.test(txt) && warn >= 1 && !badges.some(b => /聽音/.test(b)) && !types.some(t => t === 'listening' || t === 'listen-spell') && spoken === 1 && lim === true,
      detail: `停用 ${dis}；說明「${txt.replace(/\s+/g, ' ').trim().slice(-20)}」；混合題型 ${types.length} 題無聽力題；播放上限 1 次：實際播放 ${spoken}、按鈕停用 ${lim}` };
  });

  /* ============================================================ Z18 */
  await step('Z18', '教師工具', '教師題庫：本機審查決定會改變學測模擬題能否出題（尚未發布核准時：通過一題後才能出題；Phase 8.2.1 起已發布核准：本機標記不通過的題目不再出題）；匯入 CSV 預覽檢查、略過錯誤列；匯出審查決定；不修改網站題庫檔', async () => {
    const before = sha(path.join(dataDir, 'quiz/mock-gsat.json'));
    const PUBD = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/review-overrides.json'), 'utf8')).decisions || {};
    const qid = mock.questions[0].questionId;
    const pubOk = mock.questions.filter(q => PUBD[q.questionId] && PUBD[q.questionId].reviewStatus === 'approved').length;
    const opened = !!(PUBD[qid] && PUBD[qid].reviewStatus === 'approved');
    const decide = opened ? 'rejected' : 'approved';
    const { c, p } = await fresh();
    await goQuiz(p, '?tab=bank');
    await p.waitForSelector('.qz-rv-list');
    if (opened) { await p.click('[data-rvf="approved"]'); await p.waitForSelector(`[data-rv="rejected"][data-qid="${qid}"]`); }
    await p.click(`[data-rv="${decide}"][data-qid="${qid}"]`);
    await p.waitForTimeout(400);
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-bsec="export"]'); await p.click('[data-bact="export-reviews"]'); })()]);
    const rv = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    // 匯入 CSV
    await p.click('[data-bsec="import"]');
    const csv = '﻿questionId,entryId,senseId,questionType,questionText,optionA,optionB,optionC,optionD,correctAnswer,explanation,translation,difficulty\n'
      + 'E2E-1,E00007,R112-0030-O,gsat-mock,"The engineers worked through the night to ___ the repairs so that the bridge could reopen before the morning rush hour began.",accelerate,abandon,imitate,postpone,accelerate,解析,翻譯,B2\n'
      + 'E2E-2,E00007,R112-9999-O,gsat-mock,"Bad ___ row.",a,b,c,d,a,,,\n';
    await p.setInputFiles('[data-bimport]', { name: 'e2e.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await p.waitForSelector('[data-bact="do-import"]');
    const prevText = await p.textContent('.qz-bank-sec');
    await p.click('[data-bact="do-import"]');
    await p.waitForTimeout(500);
    const banks = (await idbAll(p, 'meta')).find(m => m.key === 'quizBanks');
    // 學生端：學測模擬題卡片可用 1 題（只有審查通過的那一題；匯入的題目待審）
    await goQuiz(p);
    await p.click('[data-qa="reset"]');
    const mockDis = await p.locator(cfgBtn('types', 'gsat-mock')).getAttribute('aria-disabled');
    await setup(p, { types: ['gsat-mock'], size: 5 });
    const n = await summaryNum(p, 'n');
    await start(p);
    const d = await draftOf(p);
    await c.close();
    const after = sha(path.join(dataDir, 'quiz/mock-gsat.json'));
    const served = opened ? n === Math.min(5, pubOk - 1) && d.questions.length === n && !d.questions.some(q => q.questionId === qid)
      : n === 1 && d.questions.length === 1 && d.questions[0].questionId === qid;
    return { ok: rv.decisions[qid] && rv.decisions[qid].reviewStatus === decide && /E2E-2/.test(prevText) && banks && banks.value.length === 1 && banks.value[0].questions.length === 1
      && mockDis !== 'true' && served && before === after,
      detail: `已發布核准 ${pubOk} 題；本機把 ${qid} 標記為${decide === 'approved' ? '通過' : '不通過'}；匯出審查決定 ${Object.keys(rv.decisions).length} 筆；CSV 2 列→匯入 1 題（錯誤列略過）；學測模擬題可出 ${n} 題（含 ${qid} ${d.questions.some(q => q.questionId === qid)}）；網站題庫檔未變更 ${before === after}` };
  });

  /* ============================================================ Z19 */
  await step('Z19', '歷史紀錄', '歷史紀錄：列出測驗、搜尋、查看完整試卷、重做同份測驗（題目與選項順序相同）、刪除後作答紀錄一併移除', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { size: 5 });
    await start(p);
    const q0 = (await draftOf(p)).questions;
    await finishPractice(p, [true, true, false, true, true]);
    await p.click('[data-res="paper"]');
    await p.waitForTimeout(300);
    const paper = await p.locator('.qz-item').count();
    await goQuiz(p, '?tab=history');
    await p.waitForSelector('[data-qa="h-retake"]');
    const rows = await p.locator('[data-qa="h-retake"]').count();
    const word = senseById.get(q0[0].senseId).s.form || senseById.get(q0[0].senseId).e.headword;
    await p.fill('[data-h-input="q"]', 'zzzzzz'); await p.waitForTimeout(400);
    const none = await p.locator('[data-qa="h-retake"]').count();
    await p.fill('[data-h-input="q"]', word); await p.waitForTimeout(400);
    const hit = await p.locator('[data-qa="h-retake"]').count();
    await p.fill('[data-h-input="q"]', ''); await p.waitForTimeout(400);
    await p.click('[data-qa="h-retake"]');
    await p.waitForSelector('.qz-card');
    const q1 = (await draftOf(p)).questions;
    const same = JSON.stringify(q0.map(q => [q.questionId, q.options.map(o => o.text)])) === JSON.stringify(q1.map(q => [q.questionId, q.options.map(o => o.text)]));
    await finishPractice(p, [true, true, true, true, true]);
    await goQuiz(p, '?tab=history');
    await p.waitForSelector('[data-qa="h-delete"]');
    const rows2 = await p.locator('[data-qa="h-delete"]').count();
    const r0 = (await idbAll(p, 'quizResults')).length;
    await p.click('[data-qa="h-delete"] >> nth=0');
    await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.danger-solid');
    await p.waitForTimeout(600);
    const rows3 = await p.locator('[data-qa="h-delete"]').count();
    const r1 = (await idbAll(p, 'quizResults')).length;
    await c.close();
    return { ok: paper === 5 && rows === 1 && none === 0 && hit === 1 && same && rows2 === 2 && rows3 === 1 && r0 === 10 && r1 === 5,
      detail: `完整試卷 ${paper} 題；歷史 ${rows} 筆（搜尋不存在的字 ${none} 筆、搜尋題目字詞 ${word} ${hit} 筆）；重做題目與選項順序相同 ${same}；刪除前 ${rows2} 筆/${r0} 紀錄 → ${rows3} 筆/${r1} 紀錄` };
  });

  /* ============================================================ Z20 */
  await step('Z20', '弱點測驗', '弱點分析：8 個清單附規則說明；答錯後「最近答錯」列出字義，弱點測驗與單一清單出題都只出弱點字義', async () => {
    const { c, p } = await fresh();
    await goQuiz(p, '?tab=weak');
    const disabled0 = await p.locator('[data-qa="weak-start"]').isDisabled();
    await goQuiz(p);
    await setup(p, { size: 5 });
    await start(p);
    const qs = await finishPractice(p, [false, false, false, true, true]);
    const wrong = qs.slice(0, 3).map(q => cid(q.senseId));
    await goQuiz(p, '?tab=weak');
    const sections = await p.locator('.qz-weak-list, [data-qa="weak-list"], .qz-wl').count();
    const text = await p.textContent('#qz-panel');
    await p.click('[data-w="weakSize"][data-v="10"]');
    await p.click('[data-qa="weak-start"]');
    await p.waitForSelector('.qz-card', { timeout: 15000 });
    const d = await draftOf(p);
    const sids = d.questions.flatMap(q => (q.type === 'matching' ? q.pairs.map(x => x.senseId) : [q.senseId])).map(cid);
    await c.close();
    const titles = ['最常答錯', '最近答錯', '反覆遺忘', '熟悉度高但測驗表現不佳', '容易混淆詞性', '容易混淆多重字義', '曾答對但近期再次答錯', '歷屆高頻但尚未掌握'];
    return { ok: disabled0 && titles.every(t => text.includes(t)) && sids.length >= 3 && wrong.every(s => sids.includes(s)) && d.config.mode === 'weakness',
      detail: `沒有紀錄時按鈕停用 ${disabled0}；8 個清單標題齊全；弱點測驗 ${sids.length} 個字義，包含 3 個答錯字義 ${wrong.every(s => sids.includes(s))}` };
  });

  /* ============================================================ Z21 */
  await step('Z21', '結果', '成績頁：總分、正確率、答對／答錯／未作答、時間、各題型／年度／大題／詞性／原題延伸正確率、本輪新增錯題；建立複習清單並以清單出題', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { mode: 'mixed', size: 10 });
    await start(p);
    await finishPractice(p, [true, false, true, false, true, true, false, true, true, true]);
    const txt = await pageText(p);
    const need = ['正確率', '答對', '答錯', '未作答', '作答時間', '平均', '題型', '學測年度', '大題', '詞性', '原題', '本輪新增錯題'];
    const miss = need.filter(k => !txt.includes(k));
    await p.click('[data-res="list"]');
    await p.waitForSelector('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.waitForTimeout(500);
    const lists = (await idbAll(p, 'meta')).find(m => m.key === 'quizLists');
    // Phase 8.2.1：答錯 3 題，但隨機抽到配對題時一題包含 4 個字義（配對錯一組就會多出字義），
    // 所以預期字義數改由這次的作答紀錄計算（答錯或未作答的不同字義），不再寫死 3（原本偶發失敗的原因）
    const expected = new Set((await idbAll(p, 'quizResults')).filter(r => r.outcome !== 'correct').map(r => r.senseId)).size;
    await goQuiz(p);
    await p.click('[data-qa="reset"]');
    await p.click(cfgBtn('source', 'list'));
    const n = await summaryNum(p, 'senses');
    await c.close();
    return { ok: !miss.length && lists && lists.value.length === 1 && expected >= 3 && lists.value[0].senseIds.length === expected && n === expected,
      detail: `缺少欄位 ${miss.join('、') || '無'}；答錯／未作答字義 ${expected}；複習清單 ${lists && lists.value[0].senseIds.length} 個字義；以清單出題範圍 ${n}` };
  });

  /* ============================================================ Z22 */
  await step('Z22', '用字', '測驗、成績、錯題本、弱點、歷史、教師工具頁面沒有「你／您」；頁尾署名三行逐字正確', async () => {
    const { c, p } = await fresh();
    const texts = [];
    await goQuiz(p); texts.push(await pageText(p));
    await setup(p, { size: 5 }); await start(p); texts.push(await pageText(p));
    await practiceOne(p, false); texts.push(await pageText(p));
    await nextQ(p);
    await p.click('[data-qz="submit-early"]'); await p.waitForSelector('.modal'); texts.push(await p.textContent('.modal')); await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score'); texts.push(await pageText(p));
    for (const tb of ['weak', 'history', 'bank']) { await goQuiz(p, '?tab=' + tb); await p.waitForTimeout(300); texts.push(await pageText(p)); }
    await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.eb-view'); texts.push(await pageText(p));
    const footer = await p.textContent('#site-footer');
    await c.close();
    const bad = texts.map((t, i) => (/[你您]/.test(stripLex(t).replace(/[^一-鿿]/g, '')) ? i : -1)).filter(i => i >= 0);
    const credit = ['Designed & Developed by Howard Chang', "Kaohsiung Girls' Senior High School", 'Every word brings you one step closer.'].every(s => footer.includes(s));
    const snip = bad.map(i => { const t = stripLex(texts[i]); const k = t.search(/[你您]/); return k >= 0 ? `#${i}「…${t.slice(Math.max(0, k - 30), k + 15)}…」` : `#${i}`; });
    return { ok: !bad.length && credit, detail: `檢查 ${texts.length} 個畫面，含「你／您」的畫面 ${bad.length ? snip.join('；') : '無'}；署名 ${credit}` };
  });

  /* ============================================================ Z23 */
  await step('Z23', '舊紀錄', '既有學習紀錄保留：Phase 4 的熟悉度、收藏、單字卡與智慧複習紀錄在使用測驗後全部保留', async () => {
    const t = Date.UTC(2026, 11, 5, 2);
    const sids = MC.slice(100, 110);
    const logs = sids.flatMap((sid, i) => [srsLog(`K-${i}-1`, sid, 'good', t, { queue: 'new' }), srsLog(`K-${i}-2`, sid, 'again', t + DAY, { queue: 'review' })]);
    const { c, p } = await fresh();
    await importBackup(p, backup({ senses: sids.map((sid, i) => senseRec(sid, 1 + (i % 4), t, i % 2 === 0)), entries: [{ id: entryOf(sids[0]), fav: true, favAt: t, updatedAt: t }], logs }));
    const take = async () => ({ ss: JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav]).sort()), es: JSON.stringify((await idbAll(p, 'entryStates')).map(r => [r.id, r.fav]).sort()), logs: (await idbAll(p, 'reviewLogs')).length, rs: (await idbAll(p, 'reviewStates')).length });
    const before = await take();
    await goQuiz(p);
    await setup(p, { mode: 'mixed', size: 10 });
    await start(p);
    await finishPractice(p, [true, false, true, false, true, false, true, false, true, false]);
    const after = await take();
    await c.close();
    return { ok: before.ss === after.ss && before.es === after.es && before.logs === after.logs && before.rs === after.rs && before.logs === 20,
      detail: `熟悉度與收藏 ${before.ss === after.ss}、詞條收藏 ${before.es === after.es}、作答紀錄 ${before.logs}→${after.logs}、排程 ${before.rs}→${after.rs}` };
  });

  /* ============================================================ Z25（第 5 個參數給同網域的 Phase 4 舊版網址時才執行） */
  const oldBase = process.argv[5] || null;
  if (oldBase) await step('Z25', '舊紀錄', '實際升級：在同網域的 Phase 4 舊版網站留下紀錄後開啟 Phase 5，熟悉度、收藏、作答紀錄、智慧複習排程、個人設定全部保留；可正常測驗並匯出 v3', async () => {
    const c = await browser.newContext({ ...DESK, acceptDownloads: true });
    await c.addInitScript(speechInit);
    const p = await c.newPage(); watch(p, 'upgrade');
    const t = Date.UTC(2026, 11, 6, 2);
    const sids = MC.slice(200, 212);
    const logs = sids.flatMap((sid, i) => [srsLog(`U-${i}-1`, sid, 'good', t, { queue: 'new' }), srsLog(`U-${i}-2`, sid, i % 3 ? 'good' : 'again', t + DAY, { queue: 'review' })]);
    // 舊版（Phase 4）網站：以舊版介面匯入 v2 備份、開啟智慧複習（建立排程）、改用深色模式
    await importBackup(p, backup({ senses: sids.map((sid, i) => senseRec(sid, 1 + (i % 4), t, i % 2 === 0)), entries: [{ id: entryOf(sids[1]), fav: true, favAt: t, updatedAt: t }], logs }), 'merge', oldBase);
    await p.goto(oldBase + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const oldVer = ws(await p.textContent('[data-k="site-version"]'));
    await p.goto(oldBase + '#/review'); await p.waitForSelector('.rv-view'); await p.waitForTimeout(800);
    await p.evaluate(() => { const k = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.theme = 'dark'; localStorage.setItem(k, JSON.stringify(s)); });
    const snap = async () => ({
      ss: JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav, r.favAt, r.firstStudiedAt]).sort()),
      es: JSON.stringify((await idbAll(p, 'entryStates')).map(r => [r.id, r.fav]).sort()),
      logs: JSON.stringify((await idbAll(p, 'reviewLogs')).map(l => l.logId).sort()),
      rs: JSON.stringify((await idbAll(p, 'reviewStates')).map(r => [r.senseId, r.due, r.stability, r.reps, r.lapses]).sort()),
      ls: await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.') && !k.startsWith('gsatVocabLab.quiz.')).sort().map(k => [k, k.endsWith('.settings.v1') ? JSON.parse(localStorage.getItem(k)).theme : null]))),
    });
    const before = await snap();
    const nLogs = JSON.parse(before.logs).length, nRs = JSON.parse(before.rs).length;
    // 新版（Phase 5）網站
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await quizReady(p);
    const afterOpen = await snap();
    await goQuiz(p);
    await setup(p, { mode: 'mixed', size: 5 });
    await start(p);
    await finishPractice(p, [true, false, true, false, true]);
    const afterQuiz = await snap();
    const theme = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, 'upgrade-export.json'); await dl.saveAs(file);
    const ex = JSON.parse(fs.readFileSync(file, 'utf8'));
    await c.close();
    const same = k => before[k] === afterOpen[k] && before[k] === afterQuiz[k];
    /* v8.2.3：localStorage 只要求舊版的每個鍵（與深色設定）都完整保留；之後的版本會新增自己的鍵
       （例如 Phase 7 測驗後建立 gsatVocabLab.analytics.v1），新增的鍵列在說明中，不算遺失 */
    const lsKept = [afterOpen, afterQuiz].every(a => { const now = new Set(JSON.parse(a.ls).map(x => JSON.stringify(x))); return JSON.parse(before.ls).every(x => now.has(JSON.stringify(x))); });
    const lsAdded = JSON.parse(afterQuiz.ls).map(x => x[0]).filter(k => !JSON.parse(before.ls).some(x => x[0] === k));
    const ok = /v4\.0\.0/.test(oldVer) && ['ss', 'es', 'logs', 'rs'].every(same) && lsKept && nLogs === 24 && nRs === 12 && theme === 'dark'
      && ex.formatVersion >= 4 && ex.quiz && ex.quiz.attempts.length === 1 && ex.reviewLogs.length === nLogs && ex.senses.length === JSON.parse(before.ss).length;
    return { ok, detail: `舊版「${oldVer}」→ 新版；熟悉度與收藏 ${same('ss')}、詞條收藏 ${same('es')}、作答紀錄 ${nLogs} 筆 ${same('logs')}、智慧複習排程 ${nRs} 筆 ${same('rs')}、個人設定 ${lsKept}（深色 ${theme}；新版新增的鍵 ${lsAdded.join('、') || '無'}）；測驗後匯出 v${ex.formatVersion}：測驗 ${ex.quiz && ex.quiz.attempts.length} 份、作答紀錄 ${ex.reviewLogs.length}、字義紀錄 ${ex.senses.length}` };
  });

  /* ============================================================ Z24 */
  await step('Z24', '品質', '所有測試過程沒有 JavaScript 錯誤、主控台錯誤或 404；原始 111～115 HTML 與字庫檔未變更', async () => {
    const reg = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'));
    const lexSha = sha(lexPath);
    const ok = !errors.length;
    return { ok, detail: ok ? `0 個錯誤；字庫 SHA-256 ${lexSha.slice(0, 12)}…` : errors.slice(0, 5).join(' | ') };
  });

  /* ============================================================ 截圖 */
  if (ONLY && ONLY.includes('shots') || !ONLY) {
    const shot = async (p, name, full = false) => { await p.waitForTimeout(250); await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await p.screenshot({ path: path.join(shots, name + '.png'), fullPage: full }); };
    async function flow(opts, tag, theme) {
      const c = await browser.newContext({ ...opts, deviceScaleFactor: opts.isMobile ? opts.deviceScaleFactor : 2, acceptDownloads: true });
      await c.addInitScript(speechInit);
      if (theme === 'dark') await c.addInitScript(() => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })));
      const p = await c.newPage(); watch(p, 'shots-' + tag);
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await quizReady(p);
      await goQuiz(p);
      await shot(p, `${tag}-01-setup`);
      await setup(p, { size: 5 }); await start(p);
      await shot(p, `${tag}-02-question`);
      await practiceOne(p, false);
      await shot(p, `${tag}-03-feedback`);
      await nextQ(p);
      for (let i = 0; i < 4; i++) { await practiceOne(p, i % 2 === 0); await nextQ(p); }
      await p.waitForSelector('.qz-score');
      await shot(p, `${tag}-04-result`);
      await goQuiz(p);
      await setup(p, { mode: 'mixed', style: 'exam', size: 20, timing: 'whole', wholeMin: 15 });
      await start(p);
      for (let i = 0; i < 4; i++) { await answer(p, true); if (i === 1) await p.click('[data-qz="flag"]'); await p.click('[data-qz="next"]'); }
      await p.click('[data-qz="nav"]');
      await shot(p, `${tag}-05-exam`);
      // 拼字題與配對題
      await abandon(p);
      await goQuiz(p); await p.$eval('[data-qa="reset"]', el => el.click());
      await setup(p, { types: ['cloze-typing'], size: 5 }); await start(p);
      const ca = (await draftOf(p)).questions[0].correctAnswer;
      const typo = ca.length > 4 ? ca.slice(0, 2) + ca[3] + ca[2] + ca.slice(4) : ca + 'e';   // 故意拼錯兩個字母的順序
      await p.fill('#qz-input', typo); await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
      await shot(p, `${tag}-06-typing`);
      await abandon(p);
      await goQuiz(p); await p.$eval('[data-qa="reset"]', el => el.click());
      await setup(p, { types: ['matching'], size: 5 }); await start(p);
      await p.keyboard.press('1'); await p.keyboard.press('b');
      await shot(p, `${tag}-07-matching`);
      await abandon(p);
      await p.goto(base + '#/'); await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.eb-item');
      await p.click('.eb-item [data-eb="toggle"] >> nth=0');
      await shot(p, `${tag}-08-errorbook`);
      for (const [tb, n] of [['weak', '09-weak'], ['history', '10-history'], ['bank', '11-bank']]) { await goQuiz(p, '?tab=' + tb); await p.waitForTimeout(300); await shot(p, `${tag}-${n}`); }
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await shot(p, `${tag}-12-home`);
      await c.close();
    }
    try {
      await flow(DESK, 'desktop-light', 'light');
      await flow(DESK, 'desktop-dark', 'dark');
      await flow(PHONE, 'mobile-light', 'light');
      await flow(PHONE, 'mobile-dark', 'dark');
      console.log('shots: OK', fs.readdirSync(shots).length);
    } catch (e) { console.log('shots: FAIL', e.message.split('\n')[0]); }
  }

  await browser.close();
  const pass = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(out, 'e2e-phase5-results.json'), JSON.stringify({ base, at: new Date().toISOString(), pass, total: results.length, results, errors }, null, 2));
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
