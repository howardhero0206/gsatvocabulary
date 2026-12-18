/* ==========================================================================
   v8.4.0 端對端測試：學習總覽改版（與 Vocabulary 6000 Lab 相同版面）與手機底部導覽
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-4-0.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-4-0-out
   預期值不使用首頁程式：字庫數字由 lexicon.json＋canonical-senses.json 計算，已學字義由 IndexedDB 紀錄計算，
   待複習字義與「智慧複習」頁的今日概況比對，學習時間由紀錄的 firstStudiedAt／lastStudiedAt 計算。
   D11 會在 repo 根目錄建立暫存資料夾 _old840/lab（OLD_REF，預設 v8.3.4＝8a4de9f），在同一個網域留下學習紀錄後改開新版；
   結束時刪除。ONLY=D01,D02 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-4-0-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '8a4de9f';   // v8.3.4
const OLD = `${origin}/_old840/lab/`;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const SITE_VERSION = (SITE_SRC.match(/version:\s*'([^']+)'/) || [])[1];
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const BUILD = (/const BUILD = '([^']+)'/.exec(SW_SRC) || [])[1];
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const CANON = JSON.parse(fs.readFileSync(path.join(labDir, 'data/canonical-senses.json'), 'utf8'));
const DAY = 86400000;

const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const PHONE = { ...devices['iPhone 13'] };
const fmtN = n => n.toLocaleString('en-US');
const ENTRIES = lex.entries.length;
const UNITS = CANON.counts.canonicalSenses;

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; const loc = m.find(x => /locator\(|waiting for/.test(x)); rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : '')); }
}
function prepareOld() {
  const old = path.join(repo, '_old840');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
const ws = s => String(s || '').replace(/\s+/g, ' ').trim();
/* 測試用語音：不真正發音，避免無頭瀏覽器的語音引擎影響流程 */
function speechInit() {
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }];
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    speak(u) { setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}
const num = s => Number(String(s || '').replace(/[^\d]/g, '') || 0);

/* 讀出本站全部學習紀錄：IndexedDB 每個 store 的全部資料＋本站 localStorage 鍵 */
function dumpAll() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const d = r.result; const names = [...d.objectStoreNames]; const outp = { idb: {}, ls: {} };
      if (!names.length) { d.close(); res(outp); return; }
      const tx = d.transaction(names, 'readonly'); let left = names.length;
      names.forEach(n => {
        const keys = tx.objectStore(n).getAllKeys(); const vals = tx.objectStore(n).getAll();
        vals.onsuccess = () => { outp.idb[n] = vals.result.map((v, i) => [keys.result ? keys.result[i] : i, v]); if (--left === 0) { d.close(); finish(); } };
      });
      function finish() {
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gsatVocabLab.')) outp.ls[k] = localStorage.getItem(k); }
        res(outp);
      }
    };
  });
}
/* 以網站的 store 模組寫入熟悉度（與字庫頁標記相同），回傳寫入的字義 */
async function seed(p, n = 12) {
  return p.evaluate(async n => {
    const S = await import(new URL('js/store.js', location.href).href);
    const D = await import(new URL('js/data.js', location.href).href);
    const d = D.getData();
    const es = d.entries.slice(10, 10 + Math.ceil(n / 2));
    const ops = [];
    es.forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => { if (ops.length < n) ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 3 === 0 }); }));
    S.change(ops, 'v8.4.0 測試資料');
    await S.whenSaved();
    return ops.map(o => o.id);
  }, n);
}
/* 首頁的版面資訊：各區塊的位置（依畫面由上而下）、四格與捷徑的欄數、主按鈕 */
function homeLayout() {
  const q = s => document.querySelector(s);
  const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vis: r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }; };
  const parts = [['eyebrow', '.hero-eyebrow'], ['title', '.home-head .page-title'], ['motto', '.hero-motto'], ['times', '.home-times'], ['lib', '.home-lib'], ['progress', '#h-progress'], ['stats', '.home-stats'],
    ['next', '.home-next'], ['scs', '.home-scs'], ['welcome', '[data-welcome-import]'], ['guide', '.guide-card'], ['backup', '[data-backup-reminder]'], ['fold', '[data-act="home-details"]'], ['details', '#home-details']];
  const pos = Object.fromEntries(parts.map(([k, s]) => [k, box(q(s))]));
  const cols = sel => new Set([...document.querySelectorAll(sel)].map(x => Math.round(x.getBoundingClientRect().left))).size;
  const rows = sel => new Set([...document.querySelectorAll(sel)].map(x => Math.round(x.getBoundingClientRect().top))).size;
  const tiles = [...document.querySelectorAll('.home-stat')].map(x => ({ k: x.dataset.hstat, label: x.querySelector('.home-stat-label').textContent.trim(), value: x.querySelector('.home-stat-value b').textContent.trim(), unit: x.querySelector('.home-stat-value .unit').textContent.trim(), foot: x.querySelector('.home-stat-foot') ? x.querySelector('.home-stat-foot').textContent.replace(/\s+/g, ' ').trim() : '' }));
  const scs = [...document.querySelectorAll('.home-sc')].map(x => ({ k: x.dataset.homeSc, href: x.getAttribute('href'), label: x.querySelector('.home-sc-label').textContent.trim(), clipped: x.querySelector('.home-sc-label').scrollWidth > x.querySelector('.home-sc-label').clientWidth + 1, h: Math.round(x.getBoundingClientRect().height) }));
  const go = q('[data-home-primary]');
  return {
    pos, tiles, scs, tileCols: cols('.home-stat'), tileRows: rows('.home-stat'), scCols: cols('.home-sc'),
    next: { key: q('[data-home-today]') && q('[data-home-today]').dataset.homeToday, text: q('.home-next-text') && q('.home-next-text').textContent.trim(), aria: q('[data-home-today]') && q('[data-home-today]').getAttribute('aria-label'),
      href: go && go.getAttribute('href'), label: go && go.textContent.trim(), h: go ? Math.round(go.getBoundingClientRect().height) : 0, w: go ? Math.round(go.getBoundingClientRect().width) : 0, describedby: go && go.getAttribute('aria-describedby') },
    lib: q('.home-lib') ? { href: q('.home-lib').getAttribute('href'), text: q('.home-lib').textContent.trim(), h: Math.round(q('.home-lib').getBoundingClientRect().height) } : null,
    h1: document.querySelectorAll('h1').length, eyebrow: q('.hero-eyebrow') && q('.hero-eyebrow').textContent.trim(), motto: q('.hero-motto') && q('.hero-motto').textContent.trim(), times: q('.home-times') && q('.home-times').textContent.replace(/\s+/g, ' ').trim(),
    fold: q('[data-act="home-details"]') ? { exp: q('[data-act="home-details"]').getAttribute('aria-expanded'), ctl: q('[data-act="home-details"]').getAttribute('aria-controls'), text: q('[data-act="home-details"]').textContent.trim() } : null,
    detailsHidden: q('#home-details') ? q('#home-details').hidden : null,
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    scNav: q('.home-scs') && q('.home-scs').getAttribute('aria-label'),
  };
}
const order = (pos, keys) => keys.filter(k => pos[k] && pos[k].vis).every((k, i, a) => i === 0 || pos[a[i - 1]].top < pos[k].top);

(async () => {
  const cleanOld = prepareOld();
  const browser = await chromium.launch();
  const errors = [];
  const external = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  async function fresh(opts, tag, { theme = null, site = base } = {}) {
    const c = await browser.newContext({ ...opts, ...(theme ? { colorScheme: theme } : {}) });
    await c.addInitScript(speechInit);
    const p = await c.newPage(); watch(p, tag);
    await boot(p, site);
    return { c, p };
  }
  async function boot(p, site = base) {
    await p.goto(site + '#/');
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
    await p.waitForSelector('.home-stats, .stats');
    for (const u of ['js/srs/engine.js', 'js/quiz/qstore.js']) {
      for (let i = 0; i < 100; i++) { if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), u).catch(() => false)) break; await p.waitForTimeout(100); }
    }
  }
  /* 回到學習總覽；已在總覽時重新整理（同一個網址不會觸發重新繪製） */
  async function home(p) {
    if (await p.evaluate(() => location.hash === '#/' || location.hash === '')) await p.reload(); else await p.goto(base + '#/');
    await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(250);
  }
  const mod = (p, file, fn) => p.evaluate(async ([f, src]) => { const m = await import(new URL(f, location.href).href); return (0, eval)(src)(m); }, [file, fn]);
  async function openDetails(p) { if (await p.getAttribute('[data-act="home-details"]', 'aria-expanded') !== 'true') { await p.click('[data-act="home-details"]'); await p.waitForSelector('#home-details:not([hidden])'); } }
  /* 智慧複習：開始今日一輪，翻面後評價 n 張 */
  async function reviewRate(p, n) {
    await p.goto(base + '#/review'); await p.waitForSelector('.rv-view');
    await p.click('[data-rv="start-today"]');
    const m = await p.waitForSelector('#fc-card, .modal', { timeout: 8000 });
    if (await m.evaluate(el => el.classList.contains('modal'))) { await p.click('.modal-actions .btn.primary'); await p.waitForSelector('#fc-card'); }
    for (let i = 0; i < n; i++) {
      await p.waitForSelector('#fc-card'); await p.waitForTimeout(250);
      if (await p.$('[data-rv="flip"]')) { await p.click('[data-rv="flip"]'); await p.waitForSelector('[data-rate]'); }
      await p.click('[data-rate="good"]'); await p.waitForTimeout(400);
    }
  }
  /* 單字卡：開始一輪（預設設定），翻面後按「會」n 張 */
  async function flashRate(p, n) {
    await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup, .fc-resume');
    if (await p.$('.fc-resume')) { await p.click('[data-fc="restart"]'); await p.click('.modal-actions .btn.primary'); }
    else { await p.click('[data-fc="start"]'); await p.waitForTimeout(200); if (await p.$('.modal')) await p.click('.modal-actions .btn.primary'); }
    await p.waitForSelector('#fc-card'); await p.waitForTimeout(350);
    for (let i = 0; i < n; i++) { await p.click('.fc-rate-btn[data-rate="good"]'); await p.waitForTimeout(450); }
  }
  /* 依目前題目作答（correct=false 時故意答錯） */
  async function answerQ(p, correct = true) {
    const d = await mod(p, 'js/quiz/qstore.js', 'm => m.peekDraft()');
    const q = d.questions[d.cur];
    if (q.type === 'matching') { for (let k = 0; k < 4; k++) { const slot = q.meaningOrder.indexOf(correct ? k : (k + 1) % 4); await p.keyboard.press(String(k + 1)); await p.keyboard.press('abcd'[slot]); } }
    else if (Number.isInteger(q.correctIndex) && q.options && q.options.length === 4) { await p.locator('.qz-card').focus(); await p.keyboard.press('abcd'[correct ? q.correctIndex : (q.correctIndex + 1) % 4]); }
    else await p.fill('#qz-input', correct ? (q.correctAnswer || 'x') : 'zzqx');
    return q;
  }
  /* 自我測驗：預設設定開始練習模式，作答第 1 題後確認、下一題（留下未交卷的測驗） */
  async function quizDraft(p) {
    await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
    await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 20000 });
    await p.waitForTimeout(400);
    await answerQ(p, true);
    await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
    await p.click('[data-qz="next"]'); await p.waitForTimeout(400);
    return mod(p, 'js/quiz/qstore.js', 'm => m.peekDraft()');
  }

  try {
    /* ============================================================ D01 */
    await step('D01', '版面', `手機（iPhone 13）新使用者：與 Vocabulary 6000 Lab 相同的由上而下順序（網站名稱 → 學習總覽 → 標語 → 學習時間 → 瀏覽歷屆學測字庫 → 字庫與學習進度四格 → 接續學習 → 四個捷徑 → 首次匯入 → 新手指南 → 展開詳細學習統計）；四格 2×2、捷徑 2×2；數字 ${fmtN(ENTRIES)}／${fmtN(UNITS)}／0／0`, async () => {
      const { c, p } = await fresh(PHONE, 'D01');
      await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(300);
      const L = await p.evaluate(homeLayout);
      await p.screenshot({ path: path.join(shots, 'mobile-390-new-user.png') });
      await c.close();
      const seq = ['eyebrow', 'title', 'motto', 'times', 'lib', 'progress', 'stats', 'next', 'scs', 'welcome', 'guide', 'fold'];
      const t = Object.fromEntries(L.tiles.map(x => [x.k, x]));
      const ok = order(L.pos, seq) && seq.every(k => L.pos[k] && L.pos[k].vis) && L.h1 === 1 && L.eyebrow === 'GSAT Vocabulary Lab' && L.motto === 'Every word brings you one step closer.'
        && /開始學習後，這裡會顯示首次與最近學習時間/.test(L.times) && L.lib.href === '#/library' && L.lib.text === '瀏覽歷屆學測字庫' && L.lib.h >= 44
        && L.tiles.map(x => x.k).join() === 'entries,senses,learned,due' && L.tiles.map(x => x.label).join() === '字庫收錄,可學字義,已學字義,待複習字義'
        && t.entries.value === fmtN(ENTRIES) && t.entries.unit === '個詞條' && t.senses.value === fmtN(UNITS) && t.senses.unit === '個字義' && t.learned.value === '0' && t.learned.foot === `進度 0／${fmtN(UNITS)}` && t.due.value === '0'
        && L.tileCols === 2 && L.tileRows === 2 && L.scCols === 2 && L.scs.map(x => x.label).join() === '錯題本,我的單字本,學習分析,學習計畫' && L.scs.every(x => !x.clipped && x.h >= 44)
        && L.next.key === 'first-study' && L.next.href === '#/review?start=1' && /開始學習新字義/.test(L.next.label) && L.next.h >= 44 && L.fold.exp === 'false' && L.detailsHidden && L.over <= 0;
      return { ok, detail: `順序 ${seq.filter(k => L.pos[k] && L.pos[k].vis).join('→')}（由上而下 ${order(L.pos, seq)}）；h1 ${L.h1}；四格 ${L.tiles.map(x => `${x.label} ${x.value}${x.unit}${x.foot ? '（' + x.foot + '）' : ''}`).join('、')}（${L.tileCols} 欄 ${L.tileRows} 列）；捷徑 ${L.scs.map(x => x.label).join('、')}（${L.scCols} 欄）；主按鈕 ${L.next.label}→${L.next.href}（高 ${L.next.h}px）；詳細統計 ${L.fold.exp}；水平溢出 ${L.over}` };
    });

    /* ============================================================ D02 */
    await step('D02', '數字', '有學習紀錄時：標語下方首次／最近學習時間與紀錄相同；已學字義與進度＝IndexedDB 熟悉度 > 0 的字義數；4 天後重新開啟，待複習字義＝「智慧複習」今日概況（複習數扣除稍後到期）；沒備份過時備份提醒在新手指南之後', async () => {
      const { c, p } = await fresh(PHONE, 'D02');
      await seed(p, 12);
      await reviewRate(p, 3);
      await p.click('[data-rv="pause"]').catch(() => {}); await p.waitForTimeout(300);
      await mod(p, 'js/srs/session.js', 'm => m.clear()');
      // 4 天後重新開啟：已學過的字義到期；第一次學習已超過 3 天且沒有備份過 → 備份提醒
      await c.clock.setSystemTime(new Date(Date.now() + 4 * DAY));
      await p.goto(base + '#/'); await p.reload(); await boot(p); await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(400);
      const L = await p.evaluate(homeLayout);
      const recs = await mod(p, 'js/store.js', 'm => m.allSenseRecs().map(r => ({ level: r.level, f: r.firstStudiedAt, l: r.lastStudiedAt }))');
      const learned = recs.filter(r => r.level > 0).length;
      const first = Math.min(...recs.filter(r => r.f).map(r => r.f)), last = Math.max(...recs.filter(r => r.l).map(r => r.l));
      const fmt = await p.evaluate(([a, b]) => [a, b].map(ts => { const d = new Date(ts); const z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; }), [first, last]);
      await p.screenshot({ path: path.join(shots, 'mobile-390-with-records.png') });
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(shots, 'mobile-390-with-records-bottom.png') });
      await p.goto(base + '#/review'); await p.waitForSelector('[data-rv-stat="remaining"]');
      const remFoot = ws(await p.textContent('[data-rv-stat="remaining"] .stat-foot'));
      const lrnFoot = ws(await p.textContent('[data-rv-stat="learning"] .stat-foot'));
      const expDue = num((remFoot.match(/複習\s*([\d,]+)/) || [])[1]) - num((lrnFoot.match(/其中\s*([\d,]+)\s*個稍後到期/) || [])[1]);
      await c.close();
      const t = Object.fromEntries(L.tiles.map(x => [x.k, x]));
      const timesOk = L.times.replace(/\s/g, '') === `首次學習${fmt[0]}最近學習${fmt[1]}`.replace(/\s/g, '');
      const ok = timesOk && num(t.learned.value) === learned && learned >= 12 && t.learned.foot === `進度 ${fmtN(learned)}／${fmtN(UNITS)}`
        && num(t.due.value) === expDue && expDue > 0 && order(L.pos, ['scs', 'guide', 'backup', 'fold']) && L.pos.backup && L.pos.backup.vis && !L.pos.welcome;
      return { ok, detail: `學習時間「${L.times}」（紀錄 ${fmt.join('／')}）；已學字義 ${t.learned.value}（紀錄 ${learned}）「${t.learned.foot}」；4 天後待複習 ${t.due.value}（複習頁「${remFoot}」「${lrnFoot}」→ ${expDue}）；備份提醒在新手指南之後 ${order(L.pos, ['scs', 'guide', 'backup', 'fold'])}` };
    });

    /* ============================================================ D03 */
    await step('D03', '接續學習', '主按鈕依序接續：未交卷測驗 → 進行中的智慧複習 → 進行中的單字卡 → 今日複習 → 第一次學習；文字、連結與實際接續的位置正確', async () => {
      const { c, p } = await fresh(DESK, 'D03');
      const L0 = await p.evaluate(homeLayout);
      await reviewRate(p, 2);
      await home(p);
      const L1 = await p.evaluate(homeLayout);
      const rvT = await mod(p, 'js/srs/session.js', 'm => m.tally(m.peek())');
      await flashRate(p, 1);
      await home(p);
      const L2 = await p.evaluate(homeLayout);
      const fcT = await mod(p, 'js/flashcards/session.js', 'm => m.tally(m.peek())');
      const d = await quizDraft(p);
      await home(p);
      const L3 = await p.evaluate(homeLayout);
      await p.screenshot({ path: path.join(shots, 'desktop-1280-quiz-draft.png') });
      await p.click('[data-home-primary]');
      await p.waitForSelector('.qz-card, [data-qa="resume"]', { timeout: 15000 });
      if (await p.$('[data-qa="resume"]')) { await p.click('[data-qa="resume"]'); await p.waitForSelector('.qz-card'); }
      const d2 = await mod(p, 'js/quiz/qstore.js', 'm => m.peekDraft()');
      const qzCount = ws(await p.textContent('.qz-count'));
      await home(p);   // 先離開作答畫面，避免作答畫面關閉時再存一次
      await mod(p, 'js/quiz/qstore.js', 'm => m.clearDraft()');
      await home(p);
      const L4 = await p.evaluate(homeLayout);   // 沒有測驗草稿：回到進行中的智慧複習
      await mod(p, 'js/srs/session.js', 'm => m.clear()');
      await home(p);
      const L5 = await p.evaluate(homeLayout);   // 只剩單字卡
      await p.click('[data-home-primary]');
      try { await p.waitForSelector('#fc-card, .fc-resume', { timeout: 15000 }); }
      catch (e) { await p.screenshot({ path: path.join(shots, 'debug-D03.png') }); throw new Error(`L4 ${L4.next.key} L5 ${L5.next.key}「${L5.next.text}」→ ${await p.evaluate(() => location.hash)}`); }
      const fcHash = await p.evaluate(() => location.hash);
      const fcPos = (await mod(p, 'js/flashcards/session.js', 'm => m.peek()')).pos;
      await home(p);   // 先離開單字卡畫面，避免離開時再存一次
      await mod(p, 'js/flashcards/session.js', 'm => m.clear()');
      await home(p);
      const L6 = await p.evaluate(homeLayout);   // 今日複習
      await c.close();
      const ok = L0.next.key === 'first-study' && L1.next.key === 'review-resume' && rvT.handled === 2 && L1.next.text.startsWith(`上次複習已完成 2／${fmtN(rvT.total)} 張`) && L1.next.href === '#/review?resume=1' && L1.next.label === '繼續上次複習'
        && L2.next.key === 'review-resume'
        && L3.next.key === 'quiz-draft' && L3.next.text === `妳有一份尚未完成的練習模式測驗（${d.questions.length} 題）` && L3.next.href === `#/quiz?run=${encodeURIComponent(d.attemptId)}` && L3.next.label === '繼續作答' && L3.next.aria === '繼續未完成的測驗' && L3.next.describedby === 'home-next-text'
        && d2 && d2.attemptId === d.attemptId && d2.cur === d.cur && new RegExp(`第 ${d.cur + 1} / ${d.questions.length} 題`).test(qzCount)
        && L4.next.key === 'review-resume' && L5.next.key === 'flashcards-resume' && fcT.handled === 1 && L5.next.text.startsWith(`上次單字卡練習已完成 1／${fmtN(fcT.total)} 張`) && L5.next.label === '繼續練習' && fcHash.startsWith('#/flashcards') && fcPos === 1
        && L6.next.key === 'review-today' && /^今天有 [\d,]+ 個/.test(L6.next.text) && L6.next.href === '#/review?start=1' && L6.next.label === '開始今日複習';
      return { ok, detail: `新使用者 ${L0.next.key} → 複習 2 張 ${L1.next.key}「${L1.next.text}」 → 再開單字卡 ${L2.next.key}（複習優先）→ 測驗草稿 ${L3.next.key}「${L3.next.text}」→ 點擊接續 ${qzCount}（同一份 ${d2 && d2.attemptId === d.attemptId}）→ 清除測驗 ${L4.next.key} → 清除複習 ${L5.next.key}「${L5.next.text}」→ 點擊回到第 ${fcPos + 1} 張 → 清除單字卡 ${L6.next.key}「${L6.next.text}」` };
    });

    /* ============================================================ D04 */
    await step('D04', '捷徑', '四個捷徑：錯題本（有錯題時顯示待加強字義數）、我的單字本、學習分析、學習計畫，點擊後開啟對應頁面；捷徑區有讀屏名稱「學習捷徑」', async () => {
      const { c, p } = await fresh(DESK, 'D04');
      const L0 = await p.evaluate(homeLayout);
      // 完成一份練習模式測驗，第 1 題答錯、其餘答對 → 錯題本 1 個字義待加強
      await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
      await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 20000 }); await p.waitForTimeout(300);
      const n = (await mod(p, 'js/quiz/qstore.js', 'm => m.peekDraft()')).questions.length;
      for (let i = 0; i < n; i++) { await answerQ(p, i > 0); await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback'); await p.click('[data-qz="next"]'); await p.waitForTimeout(120); }
      await p.waitForSelector('.qz-score', { timeout: 15000 });
      await home(p);
      const L1 = await p.evaluate(homeLayout);
      const note = ws(await p.textContent('[data-home-sc="errors"] .home-sc-note').catch(() => ''));
      const dest = {};
      for (const [k, sel] of [['errors', '.eb-view'], ['my', '#count-my, .mine-view, .view'], ['analytics', '.an-view'], ['planner', '.pl-view, [data-pl-empty], .view']]) {
        await home(p); await p.click(`[data-home-sc="${k}"]`); await p.waitForFunction(() => !document.querySelector('[data-home-today]'), null, { timeout: 15000 }); await p.waitForSelector(sel, { timeout: 15000 }); await p.waitForTimeout(200);
        dest[k] = { hash: await p.evaluate(() => location.hash), title: ws(await p.textContent('h1').catch(() => '')), tab: ws(await p.textContent('.my-tabs [aria-current="page"]').catch(() => '')) };
        if (k === 'errors') dest[k].active = num(await p.textContent('.eb-summary .stat .stat-value'));
      }
      await c.close();
      const s0 = Object.fromEntries(L0.scs.map(x => [x.k, x]));
      const ok = L0.scNav === '學習捷徑' && s0.errors.href === '#/my?tab=errors' && s0.my.href === '#/my' && s0.analytics.href === '#/analytics' && s0.planner.href === '#/planner'
        && /^[\d,]+ 個字義待加強$/.test(note) && num(note) === dest.errors.active && dest.errors.active >= 1 && L1.scs.length === 4
        && dest.errors.hash === '#/my?tab=errors' && /錯題本/.test(dest.errors.tab) && dest.my.hash === '#/my' && /我的單字本/.test(dest.my.title)
        && dest.analytics.hash === '#/analytics' && /學習分析/.test(dest.analytics.title) && dest.planner.hash === '#/planner' && /學習計畫/.test(dest.planner.title);
      return { ok, detail: `捷徑 ${L0.scs.map(x => `${x.label}→${x.href}`).join('、')}；答錯 1 題後錯題本說明「${note}」；開啟 ${Object.entries(dest).map(([k, v]) => `${k} ${v.hash}「${v.title}${v.tab ? '／' + v.tab : ''}」`).join('、')}；錯題本待加強 ${dest.errors.active}` };
    });

    /* ============================================================ D05 */
    await step('D05', '詳細學習統計', '「展開詳細學習統計」：電腦與手機預設收合；展開後依序為各年度學習進度（5 個年度）、字義熟悉度分布、個人學習紀錄（8 格＋接續上次瀏覽）、熟悉度計算規則、原始年度網站（5 個連結）；查看年度、熟悉度、隨機學習、接續上次瀏覽都可用', async () => {
      const { c, p } = await fresh(DESK, 'D05');
      await seed(p, 8);
      // 在字庫瀏覽，留下「上次瀏覽」位置
      await p.goto(base + '#/library'); await p.waitForSelector('#list-library [data-eid]');
      await p.evaluate(() => window.scrollTo(0, 5200)); await p.waitForTimeout(1300);
      const lv = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.lastView.v1') || 'null'));
      await home(p);
      const L0 = await p.evaluate(homeLayout);
      await openDetails(p);
      const info = await p.evaluate(() => {
        const box = document.getElementById('home-details');
        const heads = [...box.querySelectorAll('h2, h3')].map(h => h.textContent.trim());
        return { heads, years: box.querySelectorAll('.year-table tbody tr').length, yearBtns: [...box.querySelectorAll('[data-year]')].map(b => b.dataset.year), levels: box.querySelectorAll('.dist-item[data-level]').length,
          stats: [...box.querySelectorAll('.stats [data-stat]')].map(x => x.dataset.stat), random: !!box.querySelector('[data-quick="new"]'), origin: [...box.querySelectorAll('.origin-link')].map(a => a.getAttribute('href')),
          resume: box.querySelector('.home-lastview .resume-word') ? box.querySelector('.home-lastview .resume-word').textContent.trim() : null, rules: !!box.querySelector('details.home-rules') };
      });
      await p.evaluate(() => document.querySelector('[data-act="home-details"]').scrollIntoView()); await p.screenshot({ path: path.join(shots, 'desktop-1280-details-open.png') });
      await p.click('[data-act="resume"]'); await p.waitForTimeout(900);
      const focused = await p.evaluate(() => document.activeElement && document.activeElement.dataset.eid);
      await home(p); await p.click('[data-year="113"]'); await p.waitForSelector('#count-library [data-count="entries"]'); await p.waitForTimeout(300);
      const y113 = num(await p.textContent('#count-library [data-count="entries"]'));
      await home(p); await p.click('.dist-item[data-level="4"]'); await p.waitForSelector('#count-library [data-count="entries"]'); await p.waitForTimeout(300);
      const lv4 = await p.getAttribute('.filter-panel button[data-f="levels"][data-v="4"]', 'aria-pressed');
      await home(p); await p.click('[data-quick="new"]'); await p.waitForSelector('#count-library [data-count="entries"]'); await p.waitForTimeout(300);
      const rnd = await p.evaluate(() => location.hash);
      const mob = await browser.newContext(PHONE); const pm = await mob.newPage(); watch(pm, 'D05m'); await boot(pm);
      const mExp = await pm.getAttribute('[data-act="home-details"]', 'aria-expanded');
      await mob.close();
      await c.close();
      const exp113 = lex.entries.filter(e => e.senses.some(s => s.year === 113)).length;
      const ok = L0.fold.exp === 'false' && L0.detailsHidden && mExp === 'false' && /展開詳細學習統計/.test(L0.fold.text)
        && info.heads.join('|') === '各年度學習進度|字義熟悉度分布|個人學習紀錄|接續上次瀏覽|熟悉度計算規則|原始年度網站' && info.years === 5 && info.yearBtns.join() === '111,112,113,114,115' && info.levels === 5
        && info.stats.join() === 'quiz,errors,fav,reviewToday,learnedEntries,masteredSenses,masteredEntries,unlearned' && info.random && info.rules
        && info.origin.join() === ['111', '112', '113', '114', '115'].map(y => `../${y}gsat.html`).join() && lv && info.resume === lv.headword
        && y113 === exp113 && lv4 === 'true' && rnd === '#/library' && focused === lv.entryId;
      return { ok, detail: `預設 電腦 ${L0.fold.exp}／手機 ${mExp}；區塊 ${info.heads.join('、')}；年度 ${info.years} 列；熟悉度 ${info.levels} 級；個人紀錄 ${info.stats.length} 格；原始網站 ${info.origin.length} 個；查看 113 → ${y113}（預期 ${exp113}）；已熟練篩選 ${lv4}；隨機學習 ${rnd}；接續上次瀏覽 ${info.resume} → 聚焦 ${focused}` };
    });

    /* ============================================================ D06 */
    await step('D06', '收合', '展開／收合：Enter 與空白鍵可操作、焦點留在按鈕、文字與 aria-expanded 同步；記住選擇（重新整理、換頁、新分頁）；只有按下時才寫入 settings.v1 的 homeDetails，開啟首頁不寫入任何資料', async () => {
      const { c, p } = await fresh(PHONE, 'D06');
      await p.waitForTimeout(800);
      const before = await p.evaluate(dumpAll);
      await p.goto(base + '#/library'); await p.waitForSelector('#count-library'); await home(p); await p.reload(); await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(800);
      const after = await p.evaluate(dumpAll);
      const strip = o => JSON.stringify({ idb: o.idb, ls: Object.fromEntries(Object.entries(o.ls).filter(([k]) => !/lastView|ui\.v1|pwa|session/.test(k))) });
      const same = strip(before) === strip(after);
      const st = () => p.evaluate(() => { const b = document.querySelector('[data-act="home-details"]'); return { exp: b.getAttribute('aria-expanded'), text: b.textContent.trim(), hidden: document.getElementById('home-details').hidden, focus: document.activeElement && document.activeElement.dataset.act, set: JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1') || '{}').homeDetails }; });
      const s0 = await st();
      await p.focus('[data-act="home-details"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
      const s1 = await st();
      await p.keyboard.press('Space'); await p.waitForTimeout(200);
      const s2 = await st();
      await p.keyboard.press('Enter'); await p.waitForTimeout(200);
      const s3 = await st();
      await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 }); await home(p);
      const s4 = await st();
      await p.reload(); await p.waitForSelector('[data-home-today]');
      const s5 = await st();
      const p2 = await c.newPage(); watch(p2, 'D06b'); await p2.goto(base + '#/'); await p2.waitForSelector('[data-home-today]');
      const s6 = await p2.getAttribute('[data-act="home-details"]', 'aria-expanded');
      await c.close();
      const ok = same && s0.exp === 'false' && s0.set === undefined && s1.exp === 'true' && !s1.hidden && s1.text === '收合詳細學習統計' && s1.focus === 'home-details' && s1.set === 'open'
        && s2.exp === 'false' && s2.hidden && s2.text === '展開詳細學習統計' && s2.focus === 'home-details' && s2.set === 'closed' && s3.exp === 'true' && s4.exp === 'true' && s5.exp === 'true' && s6 === 'true';
      return { ok, detail: `只開啟首頁紀錄不變 ${same}（homeDetails ${s0.set}）；Enter ${s1.exp}「${s1.text}」焦點 ${s1.focus}、設定 ${s1.set} → 空白鍵 ${s2.exp}（${s2.set}）→ Enter ${s3.exp} → 換頁 ${s4.exp} → 重新整理 ${s5.exp} → 新分頁 ${s6}` };
    });

    /* ============================================================ D07 */
    await step('D07', '底部導覽', '手機底部導覽：總覽、字庫、單字卡、複習、測驗、更多；「測驗」直達自我測驗並標示目前頁面；我的單字本在「更多」且在單字本時「更多」標示目前位置；電腦版側邊欄 11 項不變', async () => {
      const { c, p } = await fresh(PHONE, 'D07');
      const tabs = await p.$$eval('#tab-nav .tab', a => a.map(x => x.textContent.trim()));
      await p.click('#tab-nav a[href="#/quiz"]'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
      const qzCur = await p.$$eval('#tab-nav .tab[aria-current="page"]', a => a.map(x => x.textContent.trim()));
      await p.screenshot({ path: path.join(shots, 'mobile-390-quiz-tab.png') });
      await home(p); await p.click('[data-home-sc="my"]'); await p.waitForSelector('.my-tabs'); await p.waitForTimeout(200);
      const myCur = await p.$$eval('#tab-nav .tab[aria-current="page"]', a => a.map(x => x.textContent.trim()));
      await p.click('.tabbar [data-act="more"]'); await p.waitForSelector('#more-sheet.open');
      const more = await p.$$eval('#more-sheet .nav-item', a => a.map(x => x.querySelector('.nav-label') ? x.querySelector('.nav-label').textContent.trim() : x.textContent.trim()));
      await p.click('#more-sheet a[href="#/my"]'); await p.waitForTimeout(300);
      const viaMore = await p.evaluate(() => location.hash);
      await c.close();
      const d = await fresh(DESK, 'D07d');
      const side = await d.p.$$eval('#side-nav .nav-item', a => a.map(x => x.querySelector('.nav-label').textContent.trim()));
      const tabbarHidden = await d.p.isHidden('.tabbar');
      await d.c.close();
      const ok = tabs.join() === '總覽,字庫,單字卡,複習,測驗,更多' && qzCur.join() === '測驗' && myCur.join() === '更多' && more.includes('我的單字本') && more.length === 11 && viaMore === '#/my'
        && side.join() === '學習總覽,歷屆學測字庫,單字卡,智慧複習,自我測驗,學習計畫,我的單字本,學測專區,學習分析,學習工具,個人設定' && tabbarHidden;
      return { ok, detail: `底部 ${tabs.join('／')}；在測驗頁目前位置 ${qzCur.join()}；在單字本頁 ${myCur.join()}；更多選單 ${more.length} 項（含我的單字本 ${more.includes('我的單字本')}）；側邊欄 ${side.join('、')}` };
    });

    /* ============================================================ D08 */
    await step('D08', '各種寬度', '320／375／390／430／768／1024／1280／1440px × 淺色／深色：沒有水平捲動；四格 <900px 為 2×2、≥900px 一列 4 格；捷徑 <768px 為 2×2、≥768px 一列 4 個；主按鈕高 ≥44px（手機全寬）；捷徑名稱完整；深色模式文字對比 ≥4.5', async () => {
      const bad = []; const seen = [];
      for (const theme of ['light', 'dark']) {
        for (const w of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
          const opts = w < 768 ? { ...PHONE, viewport: { width: w, height: 800 } } : { viewport: { width: w, height: 900 }, deviceScaleFactor: 1 };
          const { c, p } = await fresh(opts, `D08-${theme}-${w}`, { theme });
          await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(200);
          const L = await p.evaluate(homeLayout);
          const cr = await p.evaluate(() => {
            const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
            const lum = c => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
            const ratio = (f, b) => { const [x, y] = [lum(rgb(f)), lum(rgb(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
            const bgOf = el => { while (el) { const b = getComputedStyle(el).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; el = el.parentElement; } return 'rgb(255,255,255)'; };
            return Math.min(...['.home-stat-label', '.home-stat-value b', '.home-stat-value .unit', '.home-sc-label', '.home-next-text', '.home-time time', '.home-lib'].map(s => { const el = document.querySelector(s); return el ? ratio(getComputedStyle(el).color, bgOf(el)) : 99; }));
          });
          const expTiles = w < 900 ? 2 : 4, expScs = w < 768 ? 2 : 4;
          const full = w < 768 ? L.next.w >= w - 80 : true;
          const prob = [];
          if (L.over > 0) prob.push(`溢出 ${L.over}`);
          if (L.tileCols !== expTiles) prob.push(`四格 ${L.tileCols} 欄`);
          if (L.scCols !== expScs) prob.push(`捷徑 ${L.scCols} 欄`);
          if (L.next.h < 44 || !full) prob.push(`主按鈕 ${L.next.w}×${L.next.h}`);
          if (L.scs.some(x => x.clipped)) prob.push('捷徑名稱被截斷');
          if (cr < 4.5) prob.push(`對比 ${cr.toFixed(2)}`);
          if (prob.length) bad.push(`${theme}-${w}: ${prob.join('、')}`);
          seen.push(`${theme[0]}${w}`);
          if ([320, 390, 1280].includes(w)) await p.screenshot({ path: path.join(shots, `${w < 768 ? 'mobile' : 'desktop'}-${w}-${theme}.png`), fullPage: w >= 768 });
          await c.close();
        }
      }
      // 字級：320px＋特大、1280px＋特大
      for (const [w, fs_] of [[320, 'xl'], [390, 'lg'], [1280, 'xl']]) {
        const opts = w < 768 ? { ...PHONE, viewport: { width: w, height: 800 } } : { viewport: { width: w, height: 900 }, deviceScaleFactor: 1 };
        const c = await browser.newContext(opts);
        await c.addInitScript(f => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ fontScale: f })); }, fs_);
        const p = await c.newPage(); watch(p, `D08-fs-${w}`); await boot(p); await p.waitForSelector('[data-home-today]');
        const L = await p.evaluate(homeLayout);
        if (L.over > 0 || L.scs.some(x => x.clipped)) bad.push(`字級 ${fs_}-${w}: 溢出 ${L.over}、捷徑截斷 ${L.scs.filter(x => x.clipped).map(x => x.label).join()}`);
        if (w === 320) await p.screenshot({ path: path.join(shots, 'mobile-320-font-xl.png') });
        await c.close();
      }
      return { ok: !bad.length, detail: `檢查 ${seen.length} 種寬度與主題＋3 種字級；問題 ${bad.length ? bad.join('；') : '無'}` };
    });

    /* ============================================================ D09 */
    await step('D09', '設定與指南', '個人設定不再有「首頁學習功能卡片」；恢復預設顯示設定的說明提到詳細學習統計並恢復收合；新手指南第 11 步「查看詳細學習統計」；舊版的 homeTools 設定保留、匯入含 homeTools 的設定照常', async () => {
      const { c, p } = await fresh(DESK, 'D09');
      await p.goto(base + '#/settings?section=appearance'); await p.waitForSelector('#sec-appearance:not([hidden])');
      const ap = ws(await p.textContent('#sec-appearance'));
      const ctl = await p.locator('[data-home-tools]').count();
      await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="reset-display"]');
      const resetDesc = ws(await p.evaluate(() => document.querySelector('[data-act="reset-display"]').closest('.setting').textContent));
      const guide = await mod(p, 'js/guide.js', 'm => m.GUIDE_STEPS.map(s => [s.title, s.href, s.text])');
      // 舊版設定：homeTools 留在 settings.v1，不影響首頁；匯入舊版設定檔（含 homeTools）也照常
      await p.evaluate(() => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'light', homeTools: 'closed', fontScale: 'md' })));
      await p.reload(); await home(p);
      const exp0 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
      const imp = await mod(p, 'js/settings.js', 'm => { m.importSettings({ homeTools: "open", homeDetails: "open", bogus: 1 }); return m.getSettings(); }');
      await home(p);
      const exp1 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
      await c.close();
      const last = guide[guide.length - 1];
      const ok = ctl === 0 && !/首頁學習功能卡片/.test(ap) && /詳細學習統計/.test(resetDesc) && guide.length === 11 && last[0] === '查看詳細學習統計' && last[1] === '#/' && /展開詳細學習統計/.test(last[2])
        && !guide.some(g => /收合學習功能/.test(g[2])) && exp0 === 'false' && imp.homeTools === 'open' && imp.homeDetails === 'open' && !('bogus' in imp) && exp1 === 'true';
      return { ok, detail: `外觀區塊舊控制項 ${ctl}；恢復預設說明「${resetDesc.slice(0, 40)}…」；指南 ${guide.length} 步，最後「${last[0]}」→ ${last[1]}；舊設定 homeTools=closed 時 ${exp0}；匯入設定後 homeTools ${imp.homeTools}／homeDetails ${imp.homeDetails} → ${exp1}` };
    });

    /* ============================================================ D10 */
    await step('D10', '讀屏', '學習總覽只有一個 h1；四格區塊以「字庫與學習進度」標題標示；主按鈕卡片有讀屏名稱、按鈕以 aria-describedby 連到說明文字；捷徑以 nav「學習捷徑」包住；收合按鈕 aria-controls 指向 home-details；Tab 順序與畫面順序相同', async () => {
      const { c, p } = await fresh(DESK, 'D10');
      await p.waitForSelector('[data-home-today]');
      const a = await p.evaluate(() => {
        const q = s => document.querySelector(s);
        return { h1: document.querySelectorAll('h1').length, prog: q('.home-progress').getAttribute('aria-labelledby'), progT: q('#h-progress').textContent.trim(),
          next: q('.home-next').getAttribute('aria-label'), desc: q('[data-home-primary]').getAttribute('aria-describedby'), descEl: !!q('#home-next-text'),
          nav: q('nav.home-scs') && q('nav.home-scs').getAttribute('aria-label'), ctl: q('[data-act="home-details"]').getAttribute('aria-controls'), ctlEl: !!document.getElementById(q('[data-act="home-details"]').getAttribute('aria-controls')) };
      });
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.focus('.home-lib');
      const seq = ['lib'];
      for (let i = 0; i < 12; i++) {
        await p.keyboard.press('Tab');
        const k = await p.evaluate(() => { const e = document.activeElement; if (!e) return ''; if (e.matches('[data-home-primary]')) return 'next'; if (e.matches('[data-home-sc]')) return 'sc:' + e.dataset.homeSc; if (e.matches('[data-act="home-details"]')) return 'fold'; if (e.closest('.guide-card, [data-welcome-import], [data-backup-reminder]')) return 'card'; return e.tagName; });
        if (seq[seq.length - 1] !== k) seq.push(k);
        if (k === 'fold') break;
      }
      await c.close();
      const want = ['lib', 'next', 'sc:errors', 'sc:my', 'sc:analytics', 'sc:planner'];
      const ok = a.h1 === 1 && a.prog === 'h-progress' && a.progT === '字庫與學習進度' && a.next && a.desc === 'home-next-text' && a.descEl && a.nav === '學習捷徑' && a.ctl === 'home-details' && a.ctlEl
        && want.every((k, i) => seq[i] === k) && seq[seq.length - 1] === 'fold';
      return { ok, detail: `h1 ${a.h1}；四格標題「${a.progT}」；主按鈕卡片「${a.next}」；捷徑 nav「${a.nav}」；收合控制 ${a.ctl}；Tab 順序 ${seq.join(' → ')}` };
    });

    /* ============================================================ D11 */
    await step('D11', '升級保留紀錄', `在舊版（v8.3.4）留下熟悉度、收藏、單字卡進度、未交卷測驗與舊版首頁收合設定後改開新版：IndexedDB 與 localStorage 逐筆相同；新版首頁接續同一份測驗、數字一致`, async () => {
      const c = await browser.newContext({ ...PHONE });
      const p = await c.newPage(); watch(p, 'D11');
      await p.goto(OLD + '#/'); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 }); await p.waitForSelector('.stats');
      await seed(p, 10);
      await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('homeTools', 'open'); });
      await p.goto(OLD + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
      await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 20000 }); await p.waitForTimeout(400);
      // 舊版重新開啟一次：讓舊版自己寫入今天的學習分析快照（Phase 7 起每次開啟都會做），升級比對才不會把它算成差異
      await p.goto(OLD + '#/'); await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 }); await p.waitForSelector('.stats'); await p.waitForTimeout(1500);
      const oldNums = await p.evaluate(() => ({ learnedEntries: document.querySelector('[data-stat="learnedEntries"] .stat-value').textContent.trim(), fav: document.querySelector('[data-stat="fav"] .stat-value').textContent.replace(/\s+/g, '') }));
      let before = await p.evaluate(dumpAll);
      const draft = await p.evaluate(async () => { const m = await import(new URL('js/quiz/qstore.js', location.href).href); return m.peekDraft(); });
      await p.goto(base + '#/'); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 }); await p.waitForSelector('[data-home-today]'); await p.waitForTimeout(1500);
      let after = await p.evaluate(dumpAll);
      const L = await p.evaluate(homeLayout);
      const newNums = await p.evaluate(() => ({ learnedEntries: document.querySelector('[data-stat="learnedEntries"] .stat-value').textContent.trim(), fav: document.querySelector('[data-stat="fav"] .stat-value').textContent.replace(/\s+/g, '') }));
      await c.close();
      /* v8.6.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [before, after, stripped] = DC.stripCanonUpgrade(before, after);
      const norm = o => JSON.stringify({ idb: o.idb, ls: Object.fromEntries(Object.entries(o.ls).filter(([k]) => !/lastView|pwa/.test(k)).sort()) });
      const same = norm(before) === norm(after);
      const diff = [];
      Object.keys({ ...before.idb, ...after.idb }).forEach(k => { const A = before.idb[k] || [], B = after.idb[k] || []; const ka = new Map(A.map(([x, v]) => [JSON.stringify(x), JSON.stringify(v)])); B.forEach(([x, v]) => { if (ka.get(JSON.stringify(x)) !== JSON.stringify(v)) diff.push(`idb ${k}:${JSON.stringify(x)}`); }); if (A.length !== B.length) diff.push(`idb ${k} ${A.length}→${B.length}`); });
      Object.keys({ ...before.ls, ...after.ls }).filter(k => !/lastView|pwa/.test(k)).forEach(k => { if (before.ls[k] !== after.ls[k]) diff.push(`ls ${k}`); });
      const counts = Object.fromEntries(Object.entries(before.idb).map(([k, v]) => [k, v.length]));
      const ok = same && counts.senseStates >= 10 && draft && L.next.key === 'quiz-draft' && L.next.href === `#/quiz?run=${encodeURIComponent(draft.attemptId)}` && JSON.parse(after.ls['gsatVocabLab.settings.v1']).homeTools === 'open'
        && L.fold.exp === 'false' && JSON.stringify(oldNums) === JSON.stringify(newNums);
      return { ok, detail: `IndexedDB ${JSON.stringify(counts)}、localStorage ${Object.keys(before.ls).length} 鍵：逐筆相同 ${same}${diff.length ? '（不同：' + diff.join('、') + '）' : ''}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；新版主按鈕 ${L.next.key}（同一份測驗 ${!!draft && L.next.href.includes(encodeURIComponent(draft.attemptId))}）；舊設定 homeTools 保留；已學習詞條／收藏 舊 ${JSON.stringify(oldNums)} 新 ${JSON.stringify(newNums)}` };
    });

    /* ============================================================ D12 */
    await step('D12', '版本與離線', `頁尾 v${SITE_VERSION}、版本更新紀錄最新為 ${SITE_VERSION}（在 8.3.4 之前）；離線快取 gsat-vocab-lab-${SITE_VERSION}-${BUILD} 含新版 home.js；離線時學習總覽正常顯示`, async () => {
      const c = await browser.newContext({ ...PHONE });
      const p = await c.newPage(); watch(p, 'D12');
      await boot(p);
      const foot = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=changelog'); await p.waitForSelector('[data-section="changelog"]'); await p.waitForTimeout(600);
      const cl = ws(await p.textContent('[data-section="changelog"]'));
      await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
      const want = `gsat-vocab-lab-${SITE_VERSION}-${BUILD}`;
      let keys = [];
      for (let i = 0; i < 90; i++) { keys = await p.evaluate(async () => (await caches.keys())); if (keys.includes(want)) break; await p.waitForTimeout(1000); }
      const cached = await p.evaluate(async k => { const ca = await caches.open(k); const r = await ca.match(new URL('js/views/home.js', location.href).href); const t = r ? await r.text() : ''; return { home: /data-home-today/.test(t) && /home-details/.test(t) }; }, want);
      await c.setOffline(true);
      await p.goto(base + '#/'); await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
      await p.waitForSelector('[data-home-today]');
      const offTiles = await p.$$eval('.home-stat', a => a.length);
      await c.setOffline(false);
      await c.close();
      const iNew = cl.indexOf(SITE_VERSION), iPrev = cl.indexOf('8.3.4');
      const ok = foot === `v${SITE_VERSION}` && iNew >= 0 && iNew < iPrev && /學習總覽改版/.test(cl) && keys.includes(want) && cached.home && offTiles === 4;
      return { ok, detail: `頁尾 ${foot}；更新紀錄 ${SITE_VERSION} 在 8.3.4 之前 ${iNew >= 0 && iNew < iPrev}；快取 ${keys.join(',')}（新版 home.js ${cached.home}）；離線首頁四格 ${offTiles}` };
    });

    /* ============================================================ D13 */
    await step('D13', '錯誤', '以上所有頁面沒有 JavaScript 錯誤；網站沒有連到外部網址', async () => {
      return { ok: !errors.length && !external.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部請求 ${external.length}${external.length ? '：' + external.slice(0, 3).join(' | ') : ''}` };
    });
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'e2e-v8-4-0-results.json'), JSON.stringify({ version: SITE_VERSION, build: BUILD, at: new Date().toISOString(), results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
