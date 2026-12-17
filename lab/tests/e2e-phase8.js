/* ==========================================================================
   Phase 8 端對端測試：我的單字本／筆記／標籤、學測專區、學習工具、備份 v6、資料與隱私、PWA（離線、更新、修復）
   需求：Node.js 20+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase8.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-test-output [Phase 7 舊版資料夾]
        第 5 個參數（選填）給 Phase 7 舊版網站的「資料夾路徑」（例：git archive db7effe lab 解壓後的 _old-main/lab），
        會加跑 V32：在同一個網址先使用 v7.0.0（沒有 Service Worker）留下紀錄，再換成目前版本，驗證實際升級時紀錄全部保留。
   PWA 更新測試（V30～V32）會在 127.0.0.1 的另一個連接埠啟動測試專用的小型靜態伺服器，可以在同一個網址切換網站版本：
     目前版本（lab/，例如 v8.1.0）→ 下一個修訂版（例如 v8.1.1，複製後只改版本號並重建 sw.js）→ 再下一版（例如 v8.1.2，故意讓一個檔案和清單的雜湊不符，模擬下載失敗）。
   ONLY=V01,V05 只跑部分項目；ONLY=shots 只產生截圖；ONLY=pdf 只產生 A4 列印樣張。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { makeFixture } = require('./fixtures-phase7.js');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4];
const oldDir = process.argv[5] || null;
const shots = path.join(out, 'shots');
const pdfDir = path.join(out, 'print-samples');
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(pdfDir, { recursive: true });

const dataDir = path.dirname(lexPath);
const labDir = path.resolve(path.dirname(dataDir));
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
const byId = new Map(E.map(e => [e.entryId, e]));
const SENSES = E.flatMap(e => e.senses.map(s => ({ e, s })));
/* v8.3.0：不同年度相同的義項合併為一個學習單位（tests/canon-model.js 獨立計算）。網站的字義數、單字本、智慧單字本都以學習單位計算 */
const CM = require('./canon-model.js');
const UM = CM.buildUnits(lex, CM.loadCanon(dataDir));
const ALIAS = new Set([...UM.raw.keys()].filter(id => UM.cid(id) !== id));
const USENSES = E.flatMap(e => UM.unitsOf(e).map(s => ({ e, s })));
const unitIdsOf = e => UM.unitsOf(e).map(u => u.senseId);
const yearsOf = e => [...new Set(e.sources.map(s => s.year))];
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
const num = s => Number(String(s || '').replace(/[^\d.]/g, ''));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const BOM = '﻿';
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const CORE = JSON.parse(/const CORE = (\[[\s\S]*?\]);/.exec(SW_SRC)[1].replace(/,\s*\]$/, ']'));
const BUILD = /const BUILD = '([^']+)'/.exec(SW_SRC)[1];
const VERSION = /const VERSION = '([^']+)'/.exec(SW_SRC)[1];
/* Phase 8.1：更新測試的版本號由目前版本推算（8.1.0 → 8.1.1、8.1.2），不再寫死 8.0.x */
const bump = (v, n) => v.replace(/\.(\d+)$/, (m, d) => '.' + (Number(d) + n));
const NEXT1 = bump(VERSION, 1), NEXT2 = bump(VERSION, 2);
const reV = v => new RegExp(v.replace(/\./g, '\\.'));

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
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }, { name: 'Test UK', lang: 'en-GB', voiceURI: 'uk-a', localService: true, default: false }, { name: 'Test TW', lang: 'zh-TW', voiceURI: 'tw-a', localService: true, default: false }];
  window.__spoken = []; window.__cancels = 0;
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    speak(u) { window.__spoken.push({ text: u.text, lang: u.lang || (u.voice && u.voice.lang) || '', rate: u.rate, pitch: u.pitch, volume: u.volume, at: Date.now() }); setTimeout(() => u.onend && u.onend(), 30); },
    cancel() { window.__cancels++; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  window.__printed = 0; window.print = () => { window.__printed++; };
}

/* ------------------------------ 測試專用的可切換靜態伺服器（PWA 更新） ------------------------------ */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
function startServer(root) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
    srv.hits.push(p);
    if (!p.startsWith('/lab/')) { res.writeHead(404); res.end(); return; }
    let rel = p.slice(5) || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(srv.root, rel);
    if (!file.startsWith(srv.root + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  });
  srv.root = root; srv.hits = [];
  return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.base = `http://127.0.0.1:${srv.address().port}/lab/`; r(srv); }));
}
/* 複製 lab/ 並改成指定版本（只改 site.js 與 changelog，重建 sw.js）；breakFile 會在重建後修改一個核心檔案，讓雜湊不符 */
function makeVariant(version, { breakFile = null } = {}) {
  const dir = path.join(out, 'variants', version, 'lab');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  fs.cpSync(labDir, dir, { recursive: true, filter: src => !/[\\/]tests([\\/]|$)/.test(path.relative(labDir, src)) || path.relative(labDir, src) === '' });
  const site = path.join(dir, 'js/site.js');
  fs.writeFileSync(site, fs.readFileSync(site, 'utf8').replace(/version: '\d+\.\d+\.\d+'/, `version: '${version}'`));
  const cl = path.join(dir, 'data/changelog.json');
  const log = JSON.parse(fs.readFileSync(cl, 'utf8'));
  log.versions.unshift({ version, date: '2026-12-20', title: `測試用版本 ${version}`, items: ['（端對端測試自動產生：只改版本號，用來驗證更新流程）'] });
  fs.writeFileSync(cl, JSON.stringify(log, null, 2) + '\n');
  const r = spawnSync(process.execPath, [path.join(dir, 'tools/build_offline.mjs')], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('build_offline failed: ' + r.stderr);
  if (breakFile) fs.appendFileSync(path.join(dir, breakFile), '\n/* 測試：重建後修改，雜湊不符 */\n');
  return dir;
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const external = [];
  const allowedErr = [];   // 預期中的錯誤（例如故意中斷的請求），不算失敗
  const origin = new URL(base).origin;
  function watch(page, tag, extraOrigins = []) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') { const t = m.text(); if (allowedErr.some(re => re.test(t))) return; errors.push(`${tag} console: ${t}`); } });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
    page.on('request', r => { const u = r.url(); if (![origin, ...extraOrigins].some(o => u.startsWith(o)) && !u.startsWith('blob:') && !u.startsWith('data:')) external.push(`${tag} ${u}`); if (/\/tests\//.test(u)) external.push(`${tag} tests: ${u}`); });
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  const PHONE = { ...devices['iPhone 13'] };
  async function fresh(opts = DESK, { tag = 'desk', site = base, wait = '.home-stats, .stats', extraOrigins = [] } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speechInit);
    const p = await c.newPage(); watch(p, tag, extraOrigins);
    await p.goto(site + '#/'); if (wait) await p.waitForSelector(wait);
    await mineReady(p, site);
    return { c, p };
  }
  const imp = (p, u, site = base) => `new URL('${u}', '${site}').href`;
  async function mineReady(p, site = base) {
    for (let i = 0; i < 100; i++) {
      const ok = await p.evaluate(async u => { try { return (await import(u)).isReady(); } catch (e) { return 'old'; } }, new URL('js/mine/mstore.js', site).href).catch(() => false);
      if (ok) return;
      await p.waitForTimeout(100);
    }
  }
  const storeDo = (p, fn, arg) => p.evaluate(async ([src, a]) => { const st = await import(new URL('js/store.js', location.href).href); const f = new Function('st', 'a', `return (${src})(st, a);`); return f(st, a); }, [fn.toString(), arg]);
  const mineDo = (p, fn, arg) => p.evaluate(async ([src, a]) => { const m = await import(new URL('js/mine/mstore.js', location.href).href); const f = new Function('m', 'a', `return (${src})(m, a);`); const r = await f(m, a); await m.flush(); return r; }, [fn.toString(), arg]);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; if (![...db.objectStoreNames].includes(st)) { res([]); db.close(); return; } const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const snapRecords = async p => JSON.stringify({ ss: (await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav]).sort(), es: (await idbAll(p, 'entryStates')).map(r => [r.id, r.fav]).sort() });
  const lsKeys = p => p.evaluate(() => Object.keys(localStorage).sort());
  /* 完整傾印：IndexedDB 每個物件倉庫的每一筆（含 key）＋本專案全部 localStorage */
  const dumpAll = p => p.evaluate(() => new Promise((res, rej) => {
    const lsDump = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gsatVocabLab.')) o[k] = localStorage.getItem(k); } return o; };
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => {
      const db = r.result, names = [...db.objectStoreNames], out = {}, ver = db.version;
      if (!names.length) { db.close(); res({ idb: out, ls: lsDump(), ver }); return; }
      const t = db.transaction(names, 'readonly'); let left = names.length;
      names.forEach(n => { const st = t.objectStore(n), kq = st.getAllKeys(), vq = st.getAll(); vq.onsuccess = () => { out[n] = kq.result.map((k, i) => [JSON.stringify(k), vq.result[i]]); if (--left === 0) { db.close(); res({ idb: out, ls: lsDump(), ver }); } }; });
    };
    r.onerror = () => rej(r.error);
  }));
  /* v8.3.0：學習計畫的字義範圍改用 canonical 學習單位 ID（舊 ID 對應並去除重複、順序不變），基準熟悉度依同一順序重新排列；其他欄位必須完全保留 */
  const keptPlan = (a, b) => {
    if (!a || !b) return false;
    const exp = Array.isArray(a.senseIds) ? [...new Set(a.senseIds.map(UM.cid))] : a.senseIds;
    const { senseIds: s1, baseline: b1, ...ra } = a, { senseIds: s2, baseline: b2, ...rb } = b;
    const baseOk = !b1 || (!!b2 && b2.at === b1.at && typeof b2.levels === 'string' && b2.levels.length === (exp || []).length);
    return kept(ra, rb) && JSON.stringify(s2) === JSON.stringify(exp) && baseOk;
  };
  /* a 的內容在 b 中完全保留（物件可以多出新欄位；陣列與數值必須相同） */
  const kept = (a, b) => { if (a === b) return true; if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => kept(x, b[i])); if (a && typeof a === 'object') return !!b && typeof b === 'object' && !Array.isArray(b) && Object.keys(a).every(k => kept(a[k], b[k])); return false; };
  /* 「今天」的每日快照（學習分析 analyticsDay、學習計畫 planDay）在 v7 與 v8 每次開啟網站時都會依目前紀錄重新計算，
     所以只確認仍然存在；過去的日子、所有學習紀錄與設定必須逐筆完全相同 */
  function diffDumps(A, B) {
    const diffs = [], per = {}, recomputed = []; let n = 0;
    const today = (A.idb.meta || []).map(([k]) => (JSON.parse(k).match(/^analyticsDay:(\d{4}-\d{2}-\d{2})$/) || [])[1]).filter(Boolean).sort().pop() || '';
    const isTodaySnap = k => today && (k === `analyticsDay:${today}` || (k.startsWith('planDay:') && k.endsWith(':' + today)));
    for (const [st, rows] of Object.entries(A.idb)) {
      const m = new Map(B.idb[st] || []); per[st] = rows.length;
      for (const [k, v] of rows) {
        n++;
        if (!m.has(k)) { diffs.push(`${st} ${k} 遺失`); continue; }
        if (st === 'meta' && isTodaySnap(JSON.parse(k))) { recomputed.push(JSON.parse(k)); continue; }
        if (st === 'studyPlans' ? !keptPlan(v, m.get(k)) : !kept(v, m.get(k))) diffs.push(`${st} ${k} 改變`);
      }
    }
    const MIRROR = ['gsatVocabLab.analytics.v1', 'gsatVocabLab.planner.v1'];   // IndexedDB 的備援複本（含今天的快照與儲存時間）
    /* v8.3.0：每日快照的字義順序表（orders）跟著快照走；今天的快照依 2,454 個學習單位重新計算，順序表因此不同 */
    const strip = o => { if (!o || typeof o !== 'object') return o; const c = { ...o }; delete c.savedAt; if (Array.isArray(c.days)) { c.days = c.days.filter(d => !d || d.day !== today); if (!c.days.length) delete c.orders; } if (Array.isArray(c.plans)) c.plans = c.plans.map(x => ({ ...x, senseIds: x && Array.isArray(x.senseIds) ? [...new Set(x.senseIds.map(UM.cid))] : x && x.senseIds, baseline: undefined })); return c; };
    for (const [k, v] of Object.entries(A.ls)) {
      n++; per.localStorage = (per.localStorage || 0) + 1;
      if (!(k in B.ls)) { diffs.push(`${k} 遺失`); continue; }
      let a = v, b = B.ls[k]; try { a = JSON.parse(v); b = JSON.parse(B.ls[k]); } catch (e) { /* 純文字 */ }
      if (MIRROR.includes(k)) { a = strip(a); b = strip(b); }
      if (!kept(a, b)) diffs.push(`${k} 改變`);
    }
    return { n, diffs, per, recomputed, today };
  }
  /* 從單字本開始單字卡：選擇練習方式；若有進行中的練習，選「放棄並開始新的一輪」 */
  async function startFc(p, label = '英翻中') {
    await p.click('[data-wl="flashcards"]'); await p.waitForSelector('.modal-actions .btn');
    await p.click(`.modal-actions .btn:text("${label}")`);
    await p.waitForSelector('#fc-card, .modal h2:text("要放棄目前的練習嗎？")', { timeout: 15000 });
    if (await p.$('.modal h2:text("要放棄目前的練習嗎？")')) await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('#fc-card', { timeout: 15000 });
  }
  async function closeModals(p) { for (let i = 0; i < 3 && await p.$('.modal-wrap'); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); } }
  async function go(p, hash, sel) { await closeModals(p); await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.goto(base + hash); if (sel) await p.waitForSelector(sel, { state: 'attached' }); await p.waitForTimeout(150); }
  async function download(p, click) {
    const [dl] = await Promise.all([p.waitForEvent('download'), typeof click === 'string' ? p.click(click) : click()]);
    const file = path.join(out, 'dl-' + Date.now() + '-' + dl.suggestedFilename());
    await dl.saveAs(file);
    return { name: dl.suggestedFilename(), text: fs.readFileSync(file, 'utf8'), file };
  }
  async function modalPrimary(p) { await p.click('.modal-actions .btn.primary'); await p.waitForTimeout(200); }
  const toastsOff = p => p.evaluate(() => document.querySelectorAll('.toast').forEach(e => e.remove()));
  const shot = async (p, name, full = false) => { await toastsOff(p); await p.screenshot({ path: path.join(shots, name + '.png'), fullPage: full }); };
  const setRecs = (p, changes) => storeDo(p, (st, a) => { st.change(a, 't'); return true; }, changes);
  async function exportBackup(p, name) {
    await go(p, '#/settings?section=privacy', '[data-act="export"]');
    const d = await download(p, '[data-act="export"]');
    fs.renameSync(d.file, path.join(out, name));
    return JSON.parse(d.text);
  }
  async function importBackup(p, obj, mode = 'merge', { raw = null, site = base } = {}) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/settings?section=privacy'); await p.waitForSelector('#import-file', { state: 'attached' });
    await p.setInputFiles('#import-file', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(raw != null ? raw : JSON.stringify(obj)) });
    await p.waitForSelector('.modal');
    const title = ws(await p.textContent('.modal h2'));
    const text = ws(await p.textContent('.modal'));
    if (title.includes('無法匯入')) { await p.click('.modal-actions .btn'); await p.waitForTimeout(200); return { rejected: true, text }; }
    if (mode === 'cancel') { await p.click('.modal-actions .btn.ghost'); await p.waitForTimeout(200); return { rejected: false, cancelled: true, text }; }
    if (mode === 'replace') await p.check('.modal input[name="imode"][value="replace"]');
    await p.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await p.waitForSelector('.modal h2:text("確定要覆蓋目前紀錄？")'); await p.click('.modal-actions .btn.danger-solid'); }
    await p.waitForFunction(() => !document.querySelector('.modal-wrap'), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    return { rejected: false, text };
  }

  /* 測試用的固定詞條 */
  const multi = E.filter(e => e.senses.length >= 4);
  const A = multi[2], B = multi[5], C = E.filter(e => e.senses.length === 2)[10], D = E.filter(e => e.senses.length === 3)[20];
  const hi = E.filter(e => yearsOf(e).length >= 2);

  /* ============================================================ V01～V02 首頁收合
     v8.4.0：學習總覽改版，Phase 8 的「展開／收合學習功能」卡片群組改為「展開詳細學習統計」（與 Vocabulary 6000 Lab 相同）。
     判斷改為新的收合區塊：預設收合、文字與 aria、鍵盤操作、記憶狀態（settings.v1 homeDetails）、恢復預設。 */
  await step('V01', '首頁收合', '手機新使用者：詳細學習統計預設收合（四格進度、主按鈕、捷徑一直顯示），展開／收合文字、aria-expanded、鍵盤操作與記憶狀態', async () => {
    const { c, p } = await fresh(PHONE, { tag: 'phone' });
    const st = async () => p.evaluate(() => {
      const b = document.querySelector('[data-act="home-details"]'), box = document.getElementById('home-details');
      const vis = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      return { exp: b.getAttribute('aria-expanded'), ctl: b.getAttribute('aria-controls'), text: b.textContent.trim(), hidden: box.hidden, h: box.getBoundingClientRect().height,
        inside: ['.year-table', '.progress-card', '[data-stat="masteredSenses"]', '.home-lastview', '.home-rules', '.origin-grid'].filter(s => box.querySelector(s)).length,
        order: [...box.children].map(x => (x.querySelector('h2,h3') ? x.querySelector('h2,h3').textContent.trim().slice(0, 8) : x.className.split(' ')[0])).join('|'),
        always: { motto: vis('.hero-motto'), stats: vis('.home-stats, .stats'), next: vis('.home-next'), scs: vis('.home-scs') } };
    });
    const s0 = await st();
    await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'mobile-home-1-collapsed');
    await p.click('[data-act="home-details"]'); await p.waitForTimeout(300);
    const s1 = await st();
    await p.evaluate(() => document.querySelector('[data-act="home-details"]').scrollIntoView()); await shot(p, 'mobile-home-2-expanded');
    await p.reload(); await p.waitForSelector('.home-stats, .stats');
    const s2 = await st();
    await p.focus('[data-act="home-details"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const s3 = await st();
    const focused = await p.evaluate(() => document.activeElement && document.activeElement.dataset.act);
    await p.keyboard.press('Space'); await p.waitForTimeout(300);
    const s4 = await st();
    await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'mobile-home-3-reexpanded');
    const setting = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1') || '{}').homeDetails);
    // 切換頁面再回首頁、關閉分頁後重新開啟網站：狀態與區塊順序不變
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library'); await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const s5 = await st();
    await p.close(); const p2 = await c.newPage(); watch(p2, 'phone'); await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats');
    const s6 = await p2.evaluate(() => document.querySelector('[data-act="home-details"]').getAttribute('aria-expanded'));
    await c.close();
    const allAlways = o => Object.values(o).every(Boolean);
    const ok = s0.exp === 'false' && s0.hidden && s0.h === 0 && /展開詳細學習統計/.test(s0.text) && s0.ctl === 'home-details' && allAlways(s0.always) && s0.inside === 6
      && s1.exp === 'true' && !s1.hidden && s1.h > 600 && /收合詳細學習統計/.test(s1.text) && allAlways(s1.always)
      && s2.exp === 'true' && s3.exp === 'false' && s3.hidden && focused === 'home-details' && s4.exp === 'true' && setting === 'open'
      && s5.exp === 'true' && s5.order === s1.order && s6 === 'true';
    return { ok, detail: `預設 ${s0.exp}／隱藏 ${s0.hidden}（區塊內 ${s0.inside} 類內容）→ 點擊展開 ${s1.exp}（高 ${Math.round(s1.h)}px）→ 重新整理仍展開 ${s2.exp} → Enter 收合 ${s3.exp}（焦點 ${focused}）→ Space 展開 ${s4.exp} → 切換頁面回來 ${s5.exp}（順序 ${s5.order === s1.order ? '不變' : '改變'}）→ 新分頁 ${s6}；設定 homeDetails=${setting}` };
  });
  await step('V02', '首頁收合', '電腦新使用者也預設收合；舊版的 homeTools 設定保留但不影響新版首頁；「恢復預設顯示設定」恢復收合；設定頁不再有「首頁學習功能卡片」', async () => {
    const { c, p } = await fresh(DESK);
    const d0 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
    // 舊版使用者：settings.v1 有 homeTools（Phase 8～v8.3.4 的欄位）
    await p.evaluate(() => { const k = 'gsatVocabLab.settings.v1'; const o = JSON.parse(localStorage.getItem(k) || '{}'); o.homeTools = 'open'; localStorage.setItem(k, JSON.stringify(o)); });
    await p.reload(); await p.waitForSelector('.home-stats, .stats');
    const d1 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
    await p.click('[data-act="home-details"]'); await p.waitForTimeout(200);
    const d2 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1') || '{}'));
    await go(p, '#/settings?section=appearance', '[data-motion-set="full"]');
    const oldCtl = await p.locator('[data-home-tools]').count();
    const apText = await p.textContent('#sec-appearance').catch(() => '');
    await go(p, '#/settings?section=privacy', '[data-act="reset-display"]');
    await p.click('[data-act="reset-display"]'); await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.primary'); await p.waitForTimeout(200);
    await go(p, '#/', '[data-act="home-details"]');
    const d3 = await p.getAttribute('[data-act="home-details"]', 'aria-expanded');
    await c.close();
    return { ok: d0 === 'false' && d1 === 'false' && d2 === 'true' && kept.homeTools === 'open' && kept.homeDetails === 'open' && oldCtl === 0 && !/首頁學習功能卡片/.test(apText) && d3 === 'false',
      detail: `電腦預設 ${d0}；舊設定 homeTools=open 時仍 ${d1}；展開後 ${d2}（homeTools ${kept.homeTools}、homeDetails ${kept.homeDetails}）；設定頁舊控制項 ${oldCtl}；恢復預設後 ${d3}` };
  });

  /* ============================================================ V03～V08 我的單字本 */
  const shared = await fresh(DESK, { tag: 'main' });
  const P = shared.p;
  // 基本紀錄：A 詞條收藏、B 第 2 個字義收藏、熟悉度若干
  await setRecs(P, [
    { kind: 'entry', id: A.entryId, fav: true },
    { kind: 'sense', id: B.senses[1].senseId, entryId: B.entryId, fav: true },
    { kind: 'sense', id: B.senses[0].senseId, entryId: B.entryId, level: 1 },
    { kind: 'sense', id: C.senses[0].senseId, entryId: C.entryId, level: 2 },
    { kind: 'sense', id: C.senses[1].senseId, entryId: C.entryId, level: 4 },
    { kind: 'sense', id: D.senses[0].senseId, entryId: D.entryId, level: 3 },
  ]);
  await P.waitForTimeout(400);
  let listId = null;
  await step('V03', '單字本', '建立、重新命名、複製、封存、刪除自訂單字本；刪除單字本不影響任何學習紀錄', async () => {
    const before = await snapRecords(P);
    await go(P, '#/my?tab=lists', '[data-mv="new"]');
    await P.click('[data-mv="new"]'); await P.waitForSelector('#wl-name');
    await P.fill('#wl-name', 'V8 測試單字本'); await P.fill('#wl-desc', '端對端測試'); await modalPrimary(P);
    await P.waitForSelector('.wl-item');
    listId = await P.getAttribute('.wl-item', 'data-list');
    await P.click(`[data-mv="edit"][data-id="${listId}"]`); await P.waitForSelector('#wl-name');
    await P.fill('#wl-name', 'V8 測試單字本（改名）'); await modalPrimary(P);
    const renamed = ws(await P.textContent(`[data-list="${listId}"] .wl-item-title`));
    await P.click(`[data-mv="copy"][data-id="${listId}"]`); await P.waitForTimeout(300);
    const n2 = await P.$$eval('.wl-item', a => a.length);
    const copyId = await P.$$eval('.wl-item', (a, id) => a.map(x => x.dataset.list).find(x => x !== id), listId);
    await P.click(`[data-mv="archive"][data-id="${copyId}"]`); await P.waitForTimeout(300);
    const visibleAfterArchive = await P.$$eval('.wl-item', a => a.length);
    await P.check('[data-mv="arch"]'); await P.waitForTimeout(200);
    const withArch = await P.$$eval('.wl-item', a => a.length);
    await P.click(`[data-mv="delete"][data-id="${copyId}"]`); await P.waitForSelector('.modal-actions .btn.danger-solid'); await P.click('.modal-actions .btn.danger-solid'); await P.waitForTimeout(300);
    const after = await snapRecords(P);
    const lists = (await idbAll(P, 'wordLists')).filter(l => !l.deleted);
    const tomb = (await idbAll(P, 'wordLists')).filter(l => l.deleted).length;
    return { ok: !!listId && renamed === 'V8 測試單字本（改名）' && n2 === 2 && visibleAfterArchive === 1 && withArch === 2 && lists.length === 1 && tomb === 1 && before === after,
      detail: `建立 ${listId}；改名「${renamed}」；複製後 ${n2} 本；封存後顯示 ${visibleAfterArchive}／含封存 ${withArch}；刪除後 ${lists.length} 本（刪除紀錄 ${tomb}）；熟悉度與收藏不變 ${before === after}` };
  });
  let listSenses = [];
  await step('V04', '單字本', '從字庫加入：「整理」視窗勾選單字本；批次選取多個詞條加入；同一個字義不重複計算', async () => {
    await go(P, '#/library', '#list-library [data-eid]');
    await P.fill('#q-library', A.headword); await P.waitForTimeout(500);
    await P.click(`#list-library [data-eid="${A.entryId}"] [data-act="org"]`); await P.waitForSelector('.my-org-modal');
    await P.check(`.my-org-modal [data-org-list="${listId}"]`); await P.waitForTimeout(250);
    await shot(P, 'desktop-organize-modal');
    await P.click('.modal-actions .btn.primary'); await P.waitForTimeout(200);
    await P.fill('#q-library', ''); await P.waitForTimeout(400);
    // 批次：在同一個結果列表中勾選前 3 個詞條（字庫的批次選取只保留目前結果中的詞條）
    await P.click('[data-act="select-mode"]'); await P.waitForTimeout(200);
    const firstThree = await P.$$eval('#list-library [data-eid]', a => a.slice(0, 3).map(x => x.dataset.eid));
    for (const id of firstThree) await P.check(`#list-library [data-eid="${id}"] .entry-check`);
    await P.click('[data-sel="addlist"]'); await P.waitForSelector('input[name="blist"]');
    await P.check(`input[name="blist"][value="${listId}"]`); await modalPrimary(P);
    await P.click('[data-sel="done"]').catch(() => {});
    const ids = await mineDo(P, (m, id) => m.senseIdsOf(id), listId);
    const exp = new Set([A, ...firstThree.map(id => byId.get(id))].flatMap(unitIdsOf));
    // 後續測試使用：再加入 A（整個詞條，應不重複）、B、C
    const again = await mineDo(P, (m, a) => m.addToList(a.id, [{ k: 'e', id: a.a }]), { id: listId, a: A.entryId });
    await mineDo(P, (m, a) => m.addToList(a.id, a.items), { id: listId, items: [B, C].map(e => ({ k: 'e', id: e.entryId })) });
    listSenses = await mineDo(P, (m, id) => m.senseIdsOf(id), listId);
    await go(P, `#/my?tab=list&id=${listId}`, '#count-list [data-count="senses"]');
    const shown = num(await P.textContent('#count-list [data-count="senses"]'));
    const exp2 = new Set([...exp, ...[B, C].flatMap(unitIdsOf)]);
    return { ok: ids.length === exp.size && ids.every(x => exp.has(x)) && again === 0 && listSenses.length === exp2.size && shown === exp2.size,
      detail: `「整理」加入 ${A.headword}，再批次加入 ${firstThree.map(id => byId.get(id).headword).join('、')} → ${ids.length} 個字義（預期 ${exp.size}）；再加入 ${A.headword} 新增 ${again} 項（不重複）；加入 ${B.headword}、${C.headword} 後單字本頁顯示 ${shown}（預期 ${exp2.size}）` };
  });
  await step('V05', '單字本', '把字庫的搜尋／篩選結果存成單字本（只加入符合條件的字義）', async () => {
    await go(P, '#/library', '#count-library [data-count="entries"]');
    const clr = await P.$('.filter-panel [data-act="clear-all"]:not([disabled])'); if (clr) { await clr.click(); await P.waitForTimeout(200); }
    await P.click('.filter-panel button[data-f="years"][data-v="113"]'); await P.click('.filter-panel button[data-f="kinds"][data-v="original"]'); await P.waitForTimeout(300);
    const shownSenses = num(await P.textContent('#count-library [data-count="senses"]'));
    await P.click('[data-act="save-list"]'); await P.waitForSelector('#sl-name');
    await P.fill('#sl-name', '113 原題字義'); await modalPrimary(P); await P.waitForTimeout(300);
    const lists = await mineDo(P, m => m.allLists().map(l => ({ id: l.id, name: l.name, n: m.senseIdsOf(l.id).length })));
    const l = lists.find(x => x.name === '113 原題字義');
    const exp = USENSES.filter(({ s }) => s.occ.some(o => o.kind === 'original' && o.year === 113)).length;
    await P.click('.filter-panel [data-act="clear-all"]'); await P.waitForTimeout(200);
    return { ok: !!l && l.n === shownSenses && l.n === exp, detail: `篩選 113＋原題：畫面 ${shownSenses} 個字義 → 單字本 ${l ? l.n : '—'}（獨立計算 ${exp}）` };
  });
  await step('V06', '單字本', '在單字本頁批次「從此單字本移除」一個詞條，只移除該詞條的字義', async () => {
    await go(P, `#/my?tab=list&id=${listId}`, '#list-list [data-eid]');
    const before = num(await P.textContent('#count-list [data-count="senses"]'));
    await P.click('[data-act="select-mode"]'); await P.waitForTimeout(200);
    await P.check(`#list-list [data-eid="${C.entryId}"] .entry-check`);
    await P.click('[data-sel="rmlist"]'); await P.waitForTimeout(300);
    const conf = await P.$('.modal-actions .btn.danger-solid'); if (conf) { await conf.click(); await P.waitForTimeout(300); }
    const ids = await mineDo(P, (m, id) => m.senseIdsOf(id), listId);
    // 放回 C，後續測試使用
    await mineDo(P, (m, a) => m.addToList(a.id, [{ k: 'e', id: a.eid }]), { id: listId, eid: C.entryId });
    const cU = unitIdsOf(C);
    return { ok: before === listSenses.length && ids.length === before - cU.length && !ids.some(x => cU.includes(x)), detail: `移除前 ${before}、移除 ${C.headword}（${cU.length} 個字義）後 ${ids.length}` };
  });
  await step('V07', '單字本', '10 個智慧單字本的數量與學習紀錄獨立計算一致（收藏、不熟悉、模糊、已熟練、高頻、多義字加強、考前必背、錯題、反覆遺忘）', async () => {
    await go(P, '#/my?tab=lists', '[data-wl-smart="fav"]');
    const got = await P.$$eval('[data-wl-smart]', a => Object.fromEntries(a.map(x => [x.dataset.wlSmart, Number(x.querySelector('.wl-card-n b').textContent.replace(/\D/g, ''))])));
    const recs = JSON.parse(await snapRecords(P));
    const L = new Map(recs.ss.map(([id, lv]) => [id, lv || 0]));
    const SF = new Set(recs.ss.filter(r => r[2]).map(r => r[0])), EF = new Set(recs.es.filter(r => r[1]).map(r => r[0]));
    const lv = sid => L.get(sid) || 0;
    const high = e => yearsOf(e).length >= 2;
    const exp = {
      fav: USENSES.filter(({ e, s }) => SF.has(s.senseId) || EF.has(e.entryId)).length,
      weak: USENSES.filter(({ s }) => lv(s.senseId) === 1).length,
      vague: USENSES.filter(({ s }) => lv(s.senseId) === 2).length,
      mastered: USENSES.filter(({ s }) => lv(s.senseId) === 4).length,
      highfreq: USENSES.filter(({ e }) => high(e)).length,
      poly: USENSES.filter(({ e, s }) => UM.unitsOf(e).length >= 3 && UM.unitsOf(e).some(x => lv(x.senseId) > 0) && lv(s.senseId) < 4).length,
      exam: USENSES.filter(({ e, s }) => s.kind === 'original' && lv(s.senseId) < 4 && high(e)).length,
      errors: 0, leech: 0,
    };
    const bad = Object.keys(exp).filter(k => got[k] !== exp[k]);
    await shot(P, 'desktop-my-lists');
    return { ok: Object.keys(got).length === 10 && !bad.length, detail: Object.keys(exp).map(k => `${k} ${got[k]}${got[k] === exp[k] ? '' : `≠${exp[k]}`}`).join('、') + `、due ${got.due}` };
  });
  await step('V08', '單字本', '單字本可直接用於單字卡、智慧複習、自我測驗、學習計畫、列印、朗讀、CSV 與 JSON', async () => {
    const det = []; let ok = true;
    const ids = await mineDo(P, (m, id) => m.senseIdsOf(id), listId);
    const set = new Set(ids);
    // 單字卡（英翻中、字義單位）
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="flashcards"]');
    await startFc(P);
    const sess = await P.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1') || 'null'));
    const fcOk = sess && sess.cards.length === ids.length;
    if (!fcOk) ok = false; det.push(`單字卡 ${sess ? sess.cards.length : 0} 張`);
    // 智慧複習
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="review"]');
    await P.click('[data-wl="review"]'); await P.waitForFunction(() => /#\/review/.test(location.hash)); await P.waitForTimeout(800);
    const rv = await P.evaluate(() => !!document.querySelector('.rv-view, .rv-run, #fc-card, .rv-empty'));
    if (!rv) ok = false; det.push(`智慧複習 ${rv ? '已開啟' : '未開啟'}`);
    // 測驗
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="quiz"]');
    await P.click('[data-wl="quiz"]'); await P.waitForFunction(() => !!localStorage.getItem('gsatVocabLab.quiz.draft.v1'), null, { timeout: 15000 });
    const draft = await P.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1')));
    /* 題目快照保留出題的原始字義 ID（v8.3.0），比較時換成 canonical 學習單位 ID */
    const qs = draft.questions.flatMap(q => q.type === 'matching' ? q.pairs.map(x => x.senseId) : [q.senseId]).map(UM.cid);
    const noNote = !(await P.$('.qz-view .my-note'));
    const qOk = qs.length > 0 && qs.every(x => set.has(x));
    if (!qOk || !noNote) ok = false; det.push(`測驗 ${draft.questions.length} 題（全部在單字本內 ${qOk}；作答前不顯示筆記 ${noNote}）`);
    await P.evaluate(() => localStorage.removeItem('gsatVocabLab.quiz.draft.v1'));
    // 學習計畫
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="plan"]');
    await P.click('[data-wl="plan"]'); await P.waitForFunction(() => /planner\?new=1&wlist=/.test(location.hash)); await P.waitForTimeout(500);
    const plOk = await P.evaluate(id => /wlist=/.test(location.hash) && location.hash.includes(encodeURIComponent(id)), listId);
    if (!plOk) ok = false; det.push(`學習計畫精靈 ${plOk ? '已帶入單字本' : '未帶入'}`);
    // 列印
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="print"]');
    await P.click('[data-wl="print"]'); await P.waitForSelector('.pr-sheet');
    const src = await P.inputValue('#pr-src');
    const hasWord = await P.evaluate(w => document.querySelector('.pr-sheet').textContent.includes(w), A.headword);
    if (src !== listId || !hasWord) ok = false; det.push(`列印範圍 ${src === listId ? '已帶入' : src}`);
    // 朗讀
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="listen"]');
    await P.click('[data-wl="listen"]'); await P.waitForSelector('#ls-src');
    const lsrc = await P.inputValue('#ls-src');
    if (lsrc !== listId) ok = false; det.push(`朗讀清單 ${lsrc === listId ? '已帶入' : lsrc}`);
    // CSV／JSON
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="csv"]');
    const csv = await download(P, '[data-wl="csv"]');
    const rows = csv.text.slice(1).split('\r\n').filter(Boolean);
    const json = await download(P, '[data-wl="json"]');
    const jo = JSON.parse(json.text);
    const jIds = (jo.items || []).map(x => x.senseId);
    const csvOk = csv.text.startsWith(BOM) && rows.length === ids.length + 1 && /^﻿?詞條ID,字義ID/.test(csv.text);
    const jsonOk = jIds.length === ids.length;
    if (!csvOk || !jsonOk) ok = false; det.push(`CSV ${rows.length - 1} 列（UTF-8 BOM ${csv.text.startsWith(BOM)}）、JSON ${jIds.length} 個字義`);
    return { ok, detail: det.join('；') };
  });

  /* ============================================================ V09～V10 筆記、標籤 */
  await step('V09', '筆記', '新增筆記（筆記、口訣、自訂例句）；在字庫、單字卡背面顯示；可設定隱藏；不寫入字庫；作答前不顯示', async () => {
    const before = await snapRecords(P);
    await go(P, '#/library', '#list-library [data-eid]');
    await P.fill('#q-library', A.headword); await P.waitForTimeout(500);
    await P.click(`#list-library [data-eid="${A.entryId}"] [data-act="org"]`); await P.waitForSelector('[data-org-note]');
    await P.click('[data-org-note]'); await P.waitForSelector('[data-nf="note"]');
    await P.fill('[data-nf="note"]', 'V8 筆記：和同義字一起記'); await P.fill('[data-nf="mnemonic"]', '口訣測試');
    await P.fill('[data-exk="en"]', 'This is my own example.'); await P.fill('[data-exk="zh"]', '這是我自己的例句。');
    await shot(P, 'desktop-note-editor');
    await modalPrimary(P); await P.waitForTimeout(300);
    const notes = await idbAll(P, 'meta').then(m => (m.find(x => x.key === 'mineNotes') || {}).value || {});
    const stored = notes['e:' + A.entryId];
    // 字庫詳細內容
    await P.click(`#list-library [data-eid="${A.entryId}"] .tile-main, #list-library [data-eid="${A.entryId}"] [data-act="open"]`).catch(() => {});
    await P.waitForTimeout(400);
    const inLib = await P.evaluate(() => [...document.querySelectorAll('.my-note')].some(n => n.textContent.includes('V8 筆記')));
    await P.keyboard.press('Escape');
    // 單字卡背面（多重字義、詞條單位）
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="flashcards"]');
    await startFc(P, '多重字義');
    let onBack = false;
    for (let i = 0; i < 4 && !onBack; i++) {
      const word = await P.evaluate(() => (document.querySelector('.fc-front-word, .fc-word') || {}).textContent || '');
      await P.focus('#fc-card'); await P.keyboard.press('Space'); await P.waitForTimeout(350);
      onBack = await P.evaluate(() => [...document.querySelectorAll('#fc-card .my-note')].some(n => n.textContent.includes('V8 筆記')));
      if (!onBack) { await P.keyboard.press('ArrowRight').catch(() => {}); await P.evaluate(() => { const b = document.querySelector('[data-fc="next"], [data-act="next"]'); if (b) b.click(); }); await P.waitForTimeout(300); }
      void word;
    }
    // 關閉顯示
    await go(P, '#/my?tab=notes', '[data-mv="shownotes"]');
    await shot(P, 'desktop-my-notes');
    await P.$eval('[data-mv="shownotes"]', el => { if (el.checked) el.click(); }); await P.waitForTimeout(200);
    await go(P, '#/library', '#list-library [data-eid]');
    await P.fill('#q-library', A.headword); await P.waitForTimeout(500);
    await P.click(`#list-library [data-eid="${A.entryId}"] .tile-main, #list-library [data-eid="${A.entryId}"] [data-act="open"]`).catch(() => {});
    await P.waitForTimeout(400);
    const hidden = !(await P.evaluate(() => [...document.querySelectorAll('.my-note')].some(n => n.textContent.includes('V8 筆記'))));
    await P.keyboard.press('Escape');
    await go(P, '#/my?tab=notes', '[data-mv="shownotes"]'); await P.$eval('[data-mv="shownotes"]', el => { if (!el.checked) el.click(); }); await P.waitForTimeout(150);
    const lexSame = sha(fs.readFileSync(lexPath)) === sha(Buffer.from(await P.evaluate(async () => (await fetch('data/lexicon.json', { cache: 'no-store' })).text())));
    const after = await snapRecords(P);
    const ok = stored && stored.f.note === 'V8 筆記：和同義字一起記' && stored.f.mnemonic === '口訣測試' && stored.ex[0].en === 'This is my own example.' && inLib && onBack && hidden && lexSame && before === after;
    return { ok, detail: `IndexedDB 筆記 ${!!stored}；字庫顯示 ${inLib}；單字卡背面 ${onBack}；關閉後隱藏 ${hidden}；字庫檔未改 ${lexSame}；學習紀錄不變 ${before === after}` };
  });
  await step('V10', '標籤', '預設標籤與自訂標籤（顏色）；批次加上；字庫交叉篩選；刪除標籤只移除標籤、不影響紀錄；考前必背智慧單字本會納入', async () => {
    const before = await snapRecords(P);
    await go(P, '#/library', '#list-library [data-eid]');
    await P.fill('#q-library', A.headword); await P.waitForTimeout(500);
    await P.click(`#list-library [data-eid="${A.entryId}"] [data-act="org"]`); await P.waitForSelector('[data-org-tag="T-exam"]');
    await P.click('[data-org-tag="T-exam"]'); await P.waitForTimeout(200);
    await P.click('.modal-actions .btn.primary'); await P.waitForTimeout(200);
    await P.fill('#q-library', ''); await P.waitForTimeout(300);
    await P.click('[data-act="select-mode"]'); await P.waitForTimeout(200);
    const firstTwo = await P.$$eval('#list-library [data-eid]', a => a.slice(3, 5).map(x => x.dataset.eid));
    for (const id of firstTwo) await P.check(`#list-library [data-eid="${id}"] .entry-check`);
    await P.click('[data-sel="tag-on"]'); await P.waitForSelector('input[name="btag"]');
    await P.check('input[name="btag"][value="T-exam"]'); await modalPrimary(P);
    await P.click('[data-sel="done"]').catch(() => {});
    await P.fill('#q-library', ''); await P.waitForTimeout(300);
    const clr = await P.$('.filter-panel [data-act="clear-all"]:not([disabled])'); if (clr) { await clr.click(); await P.waitForTimeout(200); }
    await P.click('.filter-panel button[data-f="tags"][data-v="T-exam"]'); await P.waitForTimeout(300);
    const nE = num(await P.textContent('#count-library [data-count="entries"]'));
    await P.click('.filter-panel [data-act="clear-all"]'); await P.waitForTimeout(200);
    // 自訂標籤（名稱以 = 開頭，順便驗證 CSV 防公式注入）
    await go(P, '#/my?tab=tags', '[data-mv="tag-new"]');
    await P.click('[data-mv="tag-new"]'); await P.waitForSelector('#tg-name');
    await P.fill('#tg-name', '=HYPERLINK("x")'); await P.check('.modal input[name="tg-color"] >> nth=2'); await modalPrimary(P); await P.waitForTimeout(250);
    const custom = await mineDo(P, m => m.allTags().find(t => !t.preset));
    await mineDo(P, (m, a) => m.applyTag(['e:' + a.e], a.t, true), { e: D.entryId, t: custom.id });
    await go(P, '#/my?tab=lists', '[data-wl-smart="exam"]');
    const exam = num(await P.textContent('[data-wl-smart="exam"] .wl-card-n b'));
    await go(P, '#/my?tab=tags', '[data-mv="tag-new"]');
    await shot(P, 'desktop-my-tags');
    // CSV（單字本含 D）
    await mineDo(P, (m, a) => m.addToList(a.id, [{ k: 'e', id: a.e }]), { id: listId, e: D.entryId });
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="csv"]');
    const csv = await download(P, '[data-wl="csv"]');
    const guarded = csv.text.includes(`'=HYPERLINK(""x"")`) || csv.text.includes(`"'=HYPERLINK(""x"")`);
    const raw = /(^|,)=HYPERLINK/m.test(csv.text);
    // 刪除預設標籤 T-exam
    await go(P, '#/my?tab=tags', '[data-mv="tag-del"]');
    await P.click('[data-mv="tag-del"][data-id="T-exam"]'); await P.waitForSelector('.modal-actions .btn.danger-solid'); await P.click('.modal-actions .btn.danger-solid'); await P.waitForTimeout(300);
    const usage = await mineDo(P, m => [...m.tagUsage().entries()]);
    const after = await snapRecords(P);
    const exp = new Set([A, ...firstTwo.map(id => byId.get(id))].flatMap(unitIdsOf));
    const nExp = new Set([A.entryId, ...firstTwo]).size;
    const ok = nE === nExp && custom && /^#[0-9a-f]{6}$/i.test(custom.color) && exam >= exp.size && guarded && !raw && !usage.some(([k]) => k === 'T-exam') && before === after;
    return { ok, detail: `T-exam 篩選 ${nE} 個詞條（預期 ${nExp}）；自訂標籤顏色 ${custom && custom.color}；考前必背 ${exam} 個字義（至少含標籤的 ${exp.size}）；CSV 以單引號防公式 ${guarded}；刪除 T-exam 後無殘留連結 ${!usage.some(([k]) => k === 'T-exam')}；學習紀錄不變 ${before === after}` };
  });

  /* ============================================================ V11～V13 學測專區 */
  await step('V11', '學測專區', '高頻字：出現年度數分布與篩選數字與字庫一致；清楚區分出現次數與出現年度數，並註明只統計 111～115', async () => {
    await go(P, '#/gsat?tab=freq', '.gs-dist');
    const dist = await P.$$eval('.gs-dist-cell b', a => a.map(x => Number(x.textContent.replace(/\D/g, ''))));
    const exp = [1, 2, 3, 4, 5].map(n => E.filter(e => yearsOf(e).length === n).length);
    const cnt = num(await P.textContent('.gs-count strong'));
    const text = ws(await P.textContent('.view'));
    await shot(P, 'desktop-gsat-freq');
    const ok = JSON.stringify(dist) === JSON.stringify(exp) && cnt === hi.length && /111～115/.test(text) && /出現次數/.test(text) && /年度/.test(text) && /不代表/.test(text);
    return { ok, detail: `分布 ${dist.join('/')}（預期 ${exp.join('/')}）；≥2 個年度 ${cnt} 個詞條（預期 ${hi.length}）` };
  });
  await step('V12', '學測專區', '多義字／多詞性專區數字一致；熟字僻義已審查／待審與題庫清單（manifest）一致、模擬題 40（Phase 8.2.1 起由教師核准開放）', async () => {
    await go(P, '#/gsat?tab=poly', '.gs-count');
    const cnt = num(await P.textContent('.gs-count strong'));
    const exp = E.filter(e => UM.unitsOf(e).length >= 3).length;
    await shot(P, 'desktop-gsat-poly');
    await go(P, '#/gsat?tab=rare', '[data-k="approved"]');
    await P.waitForTimeout(500);
    const r = { approved: ws(await P.textContent('[data-k="approved"]')), pending: ws(await P.textContent('[data-k="pending"]')), mock: ws(await P.textContent('[data-k="mock"]')) };
    await shot(P, 'desktop-gsat-rare');
    const man = JSON.parse(fs.readFileSync(path.join(labDir, 'data/quiz/manifest.json'), 'utf8'));
    const rs = man.types['rare-sense'];
    const ok = cnt === exp && new RegExp(`^${rs.usable} 題`).test(r.approved) && new RegExp(`^${rs.pending} 題`).test(r.pending) && /40/.test(r.mock);
    return { ok, detail: `3 個以上字義 ${cnt}（預期 ${exp}）；熟字僻義 已審查「${r.approved}」、待審「${r.pending}」、模擬「${r.mock}」` };
  });
  await step('V13', '學測專區', 'CEEC 級數比對：匯入字彙表 CSV 只做預覽比對，不寫入任何紀錄，不猜測級數', async () => {
    await go(P, '#/gsat?tab=levels', '#gs-level-file');
    const k0 = await lsKeys(P); const m0 = (await idbAll(P, 'meta')).map(x => x.key).sort().join();
    const csv = `word,level\n${A.headword},3\n${B.headword},5\nnotawordzz,2\n`;
    await P.setInputFiles('#gs-level-file', { name: 'levels.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await P.waitForTimeout(600);
    const text = ws(await P.textContent('.view'));
    await shot(P, 'desktop-gsat-levels');
    const k1 = await lsKeys(P); const m1 = (await idbAll(P, 'meta')).map(x => x.key).sort().join();
    const ok = /2/.test(text) && /notawordzz|未對應|找不到/.test(text) && JSON.stringify(k0) === JSON.stringify(k1) && m0 === m1;
    return { ok, detail: `預覽後 localStorage 鍵 ${k0.length}→${k1.length}、IndexedDB meta 不變 ${m0 === m1}` };
  });

  /* ============================================================ V14～V16 列印、朗讀、語音 */
  await step('V14', '列印', '10 種列印版型都能產生 A4 預覽；練習版型的解答另起一頁；列印按鈕呼叫瀏覽器列印', async () => {
    await go(P, '#/tools?tab=print', '#pr-format');
    await P.selectOption('#pr-src', listId); await P.waitForTimeout(400);
    const fmts = await P.$$eval('#pr-format option', a => a.map(o => o.value));
    const det = []; let ok = fmts.length === 10;
    for (const f of fmts) {
      await P.selectOption('#pr-format', f); await P.waitForTimeout(350);
      const r = await P.evaluate(() => { const s = document.querySelector('.pr-sheet'); const k = s && s.querySelector('.pr-key'); return { has: !!s, items: s ? s.querySelectorAll('li, tr, .pr-item').length : 0, key: !!k, keyPage: k ? getComputedStyle(k).breakBefore : '' }; });
      // 錯題整理：沒有測驗紀錄時沒有項目（顯示空白說明），其餘版型都要有內容
      if (!r.has || (r.items === 0 && f !== 'errors')) ok = false;
      det.push(`${f}:${r.items}${r.key ? '（解答另起一頁）' : ''}`);
      // 練習版型的解答必須另起一頁，不能和題目印在同一頁
      if (r.key && r.keyPage !== 'page') { ok = false; det.push(`${f} 解答未分頁`); }
    }
    await P.selectOption('#pr-format', 'full'); await P.waitForTimeout(300);
    await shot(P, 'desktop-tools-print');
    await P.click('[data-pa="print"]'); await P.waitForTimeout(500);
    const printed = await P.evaluate(() => window.__printed);
    return { ok: ok && printed === 1, detail: `版型 ${fmts.length} 種：${det.join('、')}；列印 ${printed} 次` };
  });
  await step('V15', '朗讀', '自動朗讀：依序朗讀英文與中文（zh-TW）、可停止；離開頁面時停止朗讀', async () => {
    await go(P, `#/tools?tab=listen&list=${encodeURIComponent(listId)}`, '.ls-play');
    // 開啟「朗讀中文意思」（預設關閉），並縮短思考與間隔時間
    await P.$eval('input[data-lv="readZh"]', el => { if (!el.checked) el.click(); }).catch(() => {});
    await P.waitForTimeout(200);
    await P.evaluate(() => { window.__spoken = []; });
    await P.click('.ls-play'); await P.waitForTimeout(9000);
    const sp = await P.evaluate(() => window.__spoken.slice());
    await shot(P, 'desktop-tools-listen');
    await P.click('[data-ls="stop"]'); await P.waitForTimeout(200);
    await P.click('.ls-play'); await P.waitForTimeout(600);
    const c0 = await P.evaluate(() => window.__cancels);
    await P.evaluate(() => { location.hash = '#/'; }); await P.waitForSelector('.home-stats, .stats'); await P.waitForTimeout(300);
    const n1 = await P.evaluate(() => window.__spoken.length);
    await P.waitForTimeout(3000);
    const n2 = await P.evaluate(() => window.__spoken.length);
    const c1 = await P.evaluate(() => window.__cancels);
    const en = sp.filter(x => /^en/.test(x.lang)).length, zh = sp.filter(x => /^zh/.test(x.lang)).length;
    return { ok: en >= 1 && zh >= 1 && n1 === n2 && c1 > c0, detail: `9 秒內朗讀 英文 ${en} 次、中文 ${zh} 次（第一句「${sp[0] ? sp[0].text : ''}」）；離開頁面後 3 秒內新增 ${n2 - n1} 次、呼叫停止 ${c1 - c0} 次` };
  });
  await step('V16', '語音', '語音設定（口音、速度、音高、音量、重複次數）會儲存並套用到朗讀', async () => {
    await go(P, '#/settings?section=voice', '[data-voice]');
    await P.click('[data-voice] [data-fcv="accent"][data-v="uk"]').catch(() => {});
    await P.click('[data-voice] [data-vv="pitch"]:not([aria-pressed="true"]) >> nth=0').catch(() => {});
    await P.click('[data-voice] [data-vv="volume"]:not([aria-pressed="true"]) >> nth=0').catch(() => {});
    await P.waitForTimeout(200);
    const v = await P.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.voice.v1') || '{}'));
    const fc = await P.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.v1') || '{}'));
    await P.evaluate(() => { window.__spoken = []; });
    await P.click('[data-act="voice-test"]'); await P.waitForTimeout(500);
    const sp = await P.evaluate(() => window.__spoken[0] || null);
    const ok = v && v.pitch != null && v.volume != null && fc.accent === 'uk' && sp && Math.abs(sp.pitch - v.pitch) < 1e-6 && Math.abs(sp.volume - v.volume) < 1e-6;
    return { ok, detail: `voice.v1 ${JSON.stringify(v)}；口音 ${fc.accent}；試聽 pitch ${sp && sp.pitch}、volume ${sp && sp.volume}` };
  });

  /* ============================================================ V17～V22 匯出、備份 */
  await step('V17', '匯出', '學習工具的 CSV 資料集都有 UTF-8 BOM、正確欄位與跳脫；只在按下按鈕時下載', async () => {
    await go(P, '#/tools?tab=export', '[data-exd]');
    const keys = await P.$$eval('[data-exd]:not([disabled])', a => a.map(b => b.dataset.exd));
    const det = []; let ok = keys.length >= 3;
    for (const k of keys) {
      const d = await download(P, `[data-exd="${k}"]`);
      const lines = d.text.slice(1).split('\r\n');
      const good = d.text.startsWith(BOM) && lines[0].includes(',') && /\.csv$/.test(d.name);
      if (!good) ok = false;
      det.push(`${k} ${lines.filter(Boolean).length - 1} 列${good ? '' : `✗（${d.name}、BOM ${d.text.startsWith(BOM)}、標題「${lines[0].slice(0, 30)}」）`}`);
    }
    await shot(P, 'desktop-tools-export');
    return { ok, detail: det.join('、') };
  });
  let backupA = null;
  await step('V18', '備份', '完整備份 v6：含單字本、筆記、標籤、未完成的單字卡、語音與顯示偏好、首頁收合狀態，並有 SHA-256 檢查碼', async () => {
    /* v8.4.0：首頁收合狀態改為「詳細學習統計」（settings.v1 homeDetails），在首頁展開 */
    await go(P, '#/', '[data-act="home-details"]');
    if (await P.getAttribute('[data-act="home-details"]', 'aria-expanded') !== 'true') await P.click('[data-act="home-details"]');
    await go(P, `#/my?tab=list&id=${listId}`, '[data-wl="flashcards"]');
    await startFc(P);
    await P.focus('#fc-card'); await P.keyboard.press('Space'); await P.waitForTimeout(300);
    await P.click('[data-rate="3"], [data-r="good"], .fc-rate-good').catch(() => {});
    await P.waitForTimeout(300);
    backupA = await exportBackup(P, 'backup-v6.json');
    const copy = { ...backupA }; delete copy.integrity;
    const h = sha(Buffer.from(JSON.stringify(copy)));
    const m = backupA.mine || {};
    const ok = backupA.formatVersion === 6 && backupA.app && backupA.app.version === VERSION && (m.lists || []).filter(l => !l.deleted).length >= 2 && (m.notes || []).length >= 1 && (m.tagDefs || []).length >= 1
      && backupA.flashcardSession && backupA.flashcardSession.status === 'active' && backupA.prefs && backupA.prefs.voice && backupA.settings && backupA.settings.homeDetails === 'open'
      && backupA.integrity && backupA.integrity.sha256 === h;
    return { ok, detail: `formatVersion ${backupA.formatVersion}、網站 v${backupA.app && backupA.app.version}；單字本 ${(m.lists || []).length}、筆記 ${(m.notes || []).length}、自訂標籤 ${(m.tagDefs || []).length}；未完成單字卡 ${!!backupA.flashcardSession}；首頁詳細學習統計 ${backupA.settings && backupA.settings.homeDetails}；檢查碼 ${backupA.integrity && backupA.integrity.sha256 === h ? '相符' : '不符'}` };
  });
  await step('V19', '備份', '在另一個獨立的瀏覽器設定檔匯入（合併）：全部還原；再匯入一次不重複累加', async () => {
    const { c, p } = await fresh(DESK, { tag: 'B' });
    const r1 = await importBackup(p, backupA, 'merge');
    const cnt = async () => ({ lists: (await idbAll(p, 'wordLists')).filter(l => !l.deleted).length, logs: (await idbAll(p, 'reviewLogs')).length, ss: (await idbAll(p, 'senseStates')).length,
      notes: Object.keys(((await idbAll(p, 'meta')).find(x => x.key === 'mineNotes') || {}).value || {}).length, fc: await p.evaluate(() => !!localStorage.getItem('gsatVocabLab.flashcards.session.v1')) });
    const a = await cnt();
    await importBackup(p, backupA, 'merge');
    const b = await cnt();
    const ids = await p.evaluate(async id => (await import(new URL('js/mine/mstore.js', location.href).href)).senseIdsOf(id), listId);
    await c.close();
    const expLogs = (backupA.reviewLogs || []).length;
    const ok = !r1.rejected && /檢查碼相符/.test(r1.text) && a.lists === backupA.mine.lists.filter(l => !l.deleted).length && a.notes === backupA.mine.notes.length && a.logs === expLogs && a.fc && JSON.stringify(a) === JSON.stringify(b) && ids.length > 0;
    return { ok, detail: `預覽「檢查碼相符」${/檢查碼相符/.test(r1.text)}；匯入後 單字本 ${a.lists}、筆記 ${a.notes}、作答紀錄 ${a.logs}（備份 ${expLogs}）、字義紀錄 ${a.ss}、單字卡進度 ${a.fc}；再匯入一次 ${JSON.stringify(a) === JSON.stringify(b) ? '完全相同' : JSON.stringify(b)}` };
  });
  await step('V20', '備份', '錯誤的檔案：版本過新、不是本網站、損毀 JSON 都拒絕且紀錄不變；被修改的檔案顯示「檢查碼不符」；取消不會變更', async () => {
    const before = await snapRecords(P) + JSON.stringify(await lsKeys(P));
    const r1 = await importBackup(P, { ...backupA, formatVersion: 7 });
    const r2 = await importBackup(P, { format: 'other', entries: [] });
    const r3 = await importBackup(P, null, 'merge', { raw: JSON.stringify(backupA).slice(0, 5000) });
    const tampered = JSON.parse(JSON.stringify(backupA)); tampered.senses[0].level = tampered.senses[0].level === 1 ? 2 : 1;
    const r4 = await importBackup(P, tampered, 'cancel');
    const after = await snapRecords(P) + JSON.stringify(await lsKeys(P));
    const ok = r1.rejected && r2.rejected && r3.rejected && !r4.rejected && /檢查碼不符/.test(r4.text) && before === after;
    return { ok, detail: `v7 ${r1.rejected ? '拒絕' : '接受'}、非本站 ${r2.rejected ? '拒絕' : '接受'}、截斷 ${r3.rejected ? '拒絕' : '接受'}、修改過 ${/檢查碼不符/.test(r4.text) ? '提示檢查碼不符' : '未提示'}（取消）；紀錄不變 ${before === after}` };
  });
  await step('V21', '備份', '可匯入 Phase 2～7 的舊備份（v1～v5）；完整覆蓋前自動保存安全備份，可一鍵還原', async () => {
    const { c, p } = await fresh(DESK, { tag: 'old' });
    const fx = makeFixture(lex, { T0: Date.UTC(2026, 11, 14, 1, 0), skip: ALIAS });
    const v5 = JSON.parse(JSON.stringify(fx.backup));
    const pick = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => keys.includes(k)));
    const core = ['format', 'formatVersion', 'exportedAt', 'dataset', 'settings', 'counts', 'entries', 'senses'];
    const v1 = { ...pick(v5, core), formatVersion: 1 };
    const v2 = { ...pick(v5, [...core, 'reviewLogs', 'flashcardSettings', 'srs']), formatVersion: 2 };
    const v3 = { ...pick(v5, [...core, 'reviewLogs', 'flashcardSettings', 'srs', 'quiz', 'quizSettings']), formatVersion: 3 };
    const v4 = { ...pick(v5, [...core, 'reviewLogs', 'flashcardSettings', 'srs', 'quiz', 'quizSettings', 'planner']), formatVersion: 4 };
    const det = []; let ok = true;
    for (const [n, b] of [['v1', v1], ['v2', v2], ['v3', v3], ['v4', v4], ['v5', v5]]) {
      const r = await importBackup(p, b, 'merge');
      if (r.rejected) ok = false;
      det.push(`${n} ${r.rejected ? '拒絕' : '可匯入'}`);
    }
    const learned = (await idbAll(p, 'senseStates')).filter(r => r.level > 0).length;
    const expLearned = fx.senses.filter(s => s.level > 0).length;
    if (learned !== expLearned) ok = false;
    // 完整覆蓋：先有一個單字本，覆蓋後（v5 沒有單字本）保留；再用安全備份還原
    await p.evaluate(async () => { const m = await import(new URL('js/mine/mstore.js', location.href).href); m.createList({ name: '覆蓋前的單字本' }); await m.flush(); });
    const pre = await snapRecords(p);
    await importBackup(p, backupA, 'replace');
    const mid = await snapRecords(p);
    await go(p, '#/settings?section=privacy', '[data-act="safety-restore"]');
    await p.click('[data-act="safety-restore"]'); await p.waitForSelector('.modal-actions .btn.primary, .modal-actions .btn.danger-solid');
    await p.click('.modal-actions .btn.danger-solid, .modal-actions .btn.primary'); await p.waitForTimeout(1200);
    const post = await snapRecords(p);
    const kept = (await idbAll(p, 'wordLists')).filter(l => !l.deleted).map(l => l.name);
    await c.close();
    const restored = pre === post && mid !== pre;
    if (!restored || !kept.includes('覆蓋前的單字本')) ok = false;
    return { ok, detail: `${det.join('、')}；已學習字義 ${learned}（預期 ${expLearned}）；完整覆蓋後改變 ${mid !== pre}，用安全備份還原後與覆蓋前相同 ${pre === post}；單字本 ${kept.join('、')}` };
  });
  await step('V22', '資料與隱私', '資料與隱私：說明（Phase 8 為 10 點，8.1 起 12 點）、本機資料概況；清除紀錄需兩次確認並一併清除單字本／筆記／標籤；重設顯示設定不影響紀錄', async () => {
    const { c, p } = await fresh(DESK, { tag: 'priv' });
    await importBackup(p, backupA, 'merge');
    await go(p, '#/settings?section=privacy', '.privacy-list');
    await p.waitForTimeout(500);
    const points = await p.$$eval('.privacy-list li', a => a.length);
    await shot(p, 'desktop-settings-privacy');
    await go(p, '#/settings?section=appearance', '[data-theme-set="dark"]'); await p.click('[data-theme-set="dark"]');
    const recs0 = await snapRecords(p);
    await go(p, '#/settings?section=privacy', '[data-act="reset-display"]'); await p.click('[data-act="reset-display"]');
    const conf = await p.$('.modal-actions .btn.primary'); if (conf) { await conf.click(); }
    await p.waitForTimeout(300);
    const theme = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1') || '{}').theme);
    const recs1 = await snapRecords(p);
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(1200);
    const left = { ss: (await idbAll(p, 'senseStates')).length, lists: (await idbAll(p, 'wordLists')).filter(l => !l.deleted).length, notes: Object.keys(((await idbAll(p, 'meta')).find(x => x.key === 'mineNotes') || {}).value || {}).length };
    await c.close();
    /* Phase 8.1：說明條數改為與 settings.js 的 PRIVACY_POINTS 相同（8.1 新增共用電腦、Safari 7 天規則） */
    const expectPts = (/const PRIVACY_POINTS = \[([\s\S]*?)\];/.exec(fs.readFileSync(path.join(labDir, 'js/views/settings.js'), 'utf8'))[1].match(/^\s*'/gm) || []).length;
    const ok = points >= 10 && points === expectPts && theme !== 'dark' && recs0 === recs1 && left.ss === 0 && left.lists === 0 && left.notes === 0;
    return { ok, detail: `說明 ${points} 點；重設顯示後主題 ${theme || 'system'}、紀錄不變 ${recs0 === recs1}；清除後 字義紀錄 ${left.ss}、單字本 ${left.lists}、筆記 ${left.notes}` };
  });

  /* ============================================================ V23～V26 新手指南、意見回饋、關於 */
  await step('V23', '新手指南', '新使用者看到新手指南（11 個主題），可跳過、重新整理後不再出現，可在設定重新開啟', async () => {
    const { c, p } = await fresh(DESK, { tag: 'guide' });
    const shown = !!(await p.$('.guide-card'));
    let pos = ws(await p.textContent('.guide-pos'));
    for (let i = 0; i < 10; i++) { await p.click('[data-guide="next"]'); await p.waitForTimeout(80); }
    const last = ws(await p.textContent('.guide-pos'));
    await p.click('[data-guide="skip"]'); await p.waitForTimeout(200);
    const gone = !(await p.$('.guide-card'));
    await p.reload(); await p.waitForSelector('.home-stats, .stats');
    const stillGone = !(await p.$('.guide-card'));
    await go(p, '#/settings?section=guide', '[data-act="guide-reset"]'); await p.click('[data-act="guide-reset"]'); await p.waitForTimeout(200);
    await go(p, '#/', '.home-stats, .stats');
    const back = !!(await p.$('.guide-card'));
    await c.close();
    return { ok: shown && pos === '1 / 11' && last === '11 / 11' && gone && stillGone && back, detail: `顯示 ${shown}（${pos} → ${last}）；跳過後消失 ${gone}、重新整理仍不出現 ${stillGone}；設定重新開啟 ${back}` };
  });
  await step('V24', '意見回饋', '只顯示 site.js 設定的 Google 表單連結（v8.3.1 起已設定；新分頁＋noopener），沒有其他外部連結；診斷資訊需自行按下才產生，且不含學習內容或個人資料', async () => {
    await go(P, '#/settings?section=feedback', '[data-section="feedback"]');
    const links = await P.$$eval('[data-section="feedback"] a[href^="http"]', a => a.map(x => ({ href: x.getAttribute('href'), target: x.target, rel: x.rel })));
    const text0 = ws(await P.textContent('[data-section="feedback"]'));
    await P.click('[data-act="diag"]'); await P.waitForTimeout(400);
    const diag = await P.evaluate(() => { const t = document.querySelector('[data-section="feedback"] textarea, .diag-text'); return t ? (t.value || t.textContent) : ''; });
    const leak = [A.headword, 'V8 筆記', 'V8 測試單字本', 'HYPERLINK'].filter(w => diag.includes(w));
    /* v8.3.1：site.js 已設定表單網址 → 只允許這一個連結；未設定（空字串）時仍要求不顯示連結並顯示「尚未開放」 */
    const fbUrl = (/feedbackUrl: '([^']*)'/.exec(fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8')) || [])[1] || '';
    const linkOk = fbUrl ? links.length === 1 && links[0].href === fbUrl && links[0].target === '_blank' && /noopener/.test(links[0].rel) && !/尚未開放/.test(text0)
      : !links.length && /尚未開放/.test(text0);
    return { ok: linkOk && diag.length > 20 && !leak.length, detail: `外部連結 ${links.length}${links.length ? '（' + links.map(l => `${l.href} ${l.target} ${l.rel}`).join('；') + '）' : ''}；診斷資訊 ${diag.length} 字，含個人內容 ${leak.length ? leak.join('、') : '無'}` };
  });
  await step('V25', '關於本站', '版本單一來源：頁尾、關於本站、離線與 App、sw.js、更新紀錄皆為目前版本（site.js）；Beta 標示；署名', async () => {
    await go(P, '#/settings?section=about', '[data-k="site-version"]');
    const v = { about: ws(await P.textContent('[data-k="site-version"]')), foot: ws(await P.textContent('.footer-ver')), beta: !!(await P.$('.about-card .beta-tag')) };
    await go(P, '#/settings?section=offline', '[data-section="offline"]'); await P.waitForTimeout(800);
    const off = ws(await P.textContent('[data-section="offline"]'));
    await go(P, '#/settings?section=changelog', '[data-section="changelog"]'); await P.waitForTimeout(600);
    const cl = ws(await P.textContent('[data-section="changelog"]'));
    const credit = ws(await P.textContent('.site-footer'));
    const ok = v.about.startsWith(`v${VERSION}`) && v.foot === `v${VERSION}` && v.beta && off.includes(`v${VERSION}`) && off.includes(BUILD) && cl.indexOf(VERSION) >= 0 && cl.indexOf(VERSION) < cl.indexOf('7.0.0') && /Howard Chang/.test(credit) && /Kaohsiung Girls' Senior High School/.test(credit);
    return { ok, detail: `關於 ${v.about}、頁尾 ${v.foot}、Beta ${v.beta}；離線頁含 build ${BUILD} ${off.includes(BUILD)}；更新紀錄最新為 ${VERSION}` };
  });

  /* ============================================================ V26～V29 PWA */
  await step('V26', 'PWA', 'manifest（名稱、短名稱、standalone、圖示 192／512／maskable）與 apple-touch-icon 可正常載入；安裝說明分 iOS／Android／電腦；沒有假的安裝按鈕', async () => {
    const m = await P.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); const r = await fetch(l.href); return { ok: r.ok, ct: r.headers.get('content-type'), j: await r.json(), href: l.href }; });
    const icons = await P.evaluate(async list => Promise.all(list.map(async i => { const r = await fetch(new URL(i.src, document.querySelector('link[rel="manifest"]').href)); const b = await r.blob(); const bmp = await createImageBitmap(b); return `${i.sizes}:${bmp.width}x${bmp.height}:${i.purpose || 'any'}`; })), m.j.icons);
    const apple = await P.evaluate(async () => { const l = document.querySelector('link[rel="apple-touch-icon"]'); return l ? (await fetch(l.href)).ok : false; });
    await go(P, '#/settings?section=offline', '.install-guide'); await P.waitForTimeout(400);
    const guide = ws(await P.textContent('.install-guide'));
    const installBtn = await P.$('[data-act="install"]:not([disabled])');
    await shot(P, 'desktop-settings-offline');
    const ok = m.ok && m.j.name === 'GSAT Vocabulary Lab' && m.j.short_name === 'GSAT Lab' && m.j.display === 'standalone' && m.j.scope === './' && icons.every(s => { const [a, b] = s.split(':'); return a === b; }) && icons.some(s => /maskable/.test(s)) && apple
      && /iPhone|iPad|Safari/.test(guide) && /Android/.test(guide) && /電腦|Chrome|Edge/.test(guide) && !installBtn;
    return { ok, detail: `manifest ${m.j.name}／${m.j.short_name}／${m.j.display}；圖示 ${icons.join('、')}；apple-touch-icon ${apple}；沒有 beforeinstallprompt 時不顯示安裝按鈕 ${!installBtn}` };
  });
  await step('V27', 'PWA', 'Service Worker 範圍限 lab/、第一次安裝後直接接管（不重新載入）；快取只有本專案名稱、核心檔案全部離線可用、選用題庫不自動下載；不動 IndexedDB／localStorage', async () => {
    const { c, p } = await fresh(DESK, { tag: 'sw' });
    let navs = 0; p.on('load', () => { navs++; });
    const r = await p.evaluate(async () => { const reg = await navigator.serviceWorker.ready; return { scope: reg.scope, active: !!reg.active }; });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    const k0 = await lsKeys(p);
    const caches1 = await p.evaluate(async () => { const out = {}; for (const k of await caches.keys()) { const c = await caches.open(k); out[k] = (await c.keys()).map(r => new URL(r.url).pathname); } return out; });
    const names = Object.keys(caches1);
    const files = names.length ? caches1[names[0]] : [];
    const coreOk = CORE.every(([f]) => files.some(u => u.endsWith('/lab/' + f)));
    const extras = files.filter(u => /data\/quiz\/auto\//.test(u)).length;
    const k1 = await lsKeys(p);
    await c.close();
    const ok = r.scope === base && names.length === 1 && names[0] === `gsat-vocab-lab-${VERSION}-${BUILD}` && coreOk && extras === 0 && navs === 0 && JSON.stringify(k0) === JSON.stringify(k1);
    return { ok, detail: `scope ${r.scope}；快取 ${names.join('、')}（${files.length} 個檔案，核心 ${CORE.length} 個全部在內 ${coreOk}，選用題庫 ${extras}）；接管時重新載入 ${navs} 次` };
  });
  await step('V28', 'PWA', '離線：重新開啟網站可使用字庫、單字卡、我的單字本與設定；顯示離線狀態；線上下載選用題庫後離線也能測驗；紀錄照常儲存', async () => {
    const { c, p } = await fresh(DESK, { tag: 'off' });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await setRecs(p, [{ kind: 'sense', id: A.senses[0].senseId, entryId: A.entryId, level: 3 }]); await p.waitForTimeout(300);
    await c.setOffline(true);
    await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 });
    const pill = await p.evaluate(() => { const x = document.querySelector('.net-pill'); return x && !x.hidden ? ws(x.textContent) : ''; function ws(s) { return s.replace(/\s+/g, ' ').trim(); } });
    await shot(p, 'desktop-offline-home');
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library [data-count="entries"]');
    const n = num(await p.textContent('#count-library [data-count="entries"]'));
    await p.goto(base + '#/flashcards'); await p.waitForSelector('.view h1');
    await p.goto(base + '#/my?tab=lists'); await p.waitForSelector('[data-wl-smart]');
    await setRecs(p, [{ kind: 'sense', id: A.senses[1].senseId, entryId: A.entryId, level: 2 }]); await p.waitForTimeout(300);
    const saved = (await idbAll(p, 'senseStates')).find(r => r.id === A.senses[1].senseId);
    await c.setOffline(false); await p.waitForTimeout(300);
    await go(p, '#/settings?section=offline', '[data-act="dl-extra"]');
    await p.click('[data-act="dl-extra"]');
    await p.waitForFunction(() => /已下載 12 \/ 12/.test((document.querySelector('[data-k="offline-extra"]') || {}).textContent || ''), null, { timeout: 60000 });
    await c.setOffline(true);
    await p.goto(base + '#/quiz'); await p.waitForSelector('.view h1');
    const bank = await p.evaluate(async () => { const r = await fetch('data/quiz/auto/cloze-choice.json').catch(() => null); return r ? r.ok : false; });
    await c.setOffline(false);
    await c.close();
    const ok = /離線/.test(pill) && n === 868 && saved && saved.level === 2 && bank;
    return { ok, detail: `離線提示「${pill}」；離線字庫 ${n} 個詞條；離線標記已儲存 ${!!saved}；下載題庫後離線讀取題庫 ${bank}` };
  });

  await step('V28b', 'PWA', '完全離線時實際學習：搜尋與篩選字庫、單字卡評價、智慧複習評價、自我測驗作答並交卷；恢復連線、重新整理後紀錄全部保留', async () => {
    const { c, p } = await fresh(DESK, { tag: 'off2' });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await go(p, '#/settings?section=offline', '[data-act="dl-extra"]');
    await p.click('[data-act="dl-extra"]');
    await p.waitForFunction(() => /已下載 12 \/ 12/.test((document.querySelector('[data-k="offline-extra"]') || {}).textContent || ''), null, { timeout: 60000 });
    await c.setOffline(true);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 });
    const det = [];
    // 搜尋＋篩選
    await go(p, '#/library', '#count-library [data-count="entries"]');
    await p.fill('#q-library', A.headword); await p.waitForTimeout(500);
    const nSearch = num(await p.textContent('#count-library [data-count="entries"]'));
    await p.fill('#q-library', ''); await p.waitForTimeout(400);
    await p.click('.filter-panel button[data-f="years"][data-v="113"]'); await p.click('.filter-panel button[data-f="kinds"][data-v="original"]'); await p.waitForTimeout(300);
    const nFilter = num(await p.textContent('#count-library [data-count="senses"]'));
    await p.click('.filter-panel [data-act="clear-all"]'); await p.waitForTimeout(200);
    det.push(`搜尋「${A.headword}」${nSearch} 個詞條、篩選 113＋原題 ${nFilter} 個字義`);
    // 單字卡（智慧單字本：歷屆高頻）
    await go(p, '#/my?tab=list&id=smart:highfreq', '[data-wl="flashcards"]');
    await startFc(p);
    await p.click('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(300);
    await p.click('.fc-rate-btn[data-rate="good"]'); await p.waitForTimeout(600);
    // 智慧複習（同一個單字本）
    await go(p, '#/my?tab=list&id=smart:highfreq', '[data-wl="review"]');
    await p.click('[data-wl="review"]'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    const rvSid = await p.getAttribute('#fc-card', 'data-sid');
    if (await p.$('[data-rv="flip"]')) { await p.click('[data-rv="flip"]'); await p.waitForSelector('[data-rate]'); }
    await p.click('[data-rate="good"]'); await p.waitForTimeout(600);
    // 自我測驗：作答全部題目並交卷
    await go(p, '#/my?tab=list&id=smart:highfreq', '[data-wl="quiz"]');
    await p.click('[data-wl="quiz"]'); await p.waitForFunction(() => !!localStorage.getItem('gsatVocabLab.quiz.draft.v1'), null, { timeout: 15000 });
    await p.waitForSelector('.qz-card', { timeout: 15000 });
    const total = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1')).questions.length);
    for (let i = 0; i < total; i++) {
      const q = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1')); return d.questions[d.cur]; });
      if (q.type === 'matching') { for (let k = 0; k < 4; k++) { const slot = q.meaningOrder.indexOf(k); await p.keyboard.press(String(k + 1)); await p.keyboard.press('abcd'[slot]); } }
      else if (Number.isInteger(q.correctIndex) && q.options && q.options.length === 4) { await p.locator('.qz-card').focus(); await p.keyboard.press('abcd'[q.correctIndex]); }
      else await p.fill('#qz-input', q.correctAnswer);
      await p.waitForTimeout(80);
      if (await p.$('[data-qz="check"]')) { await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback'); await p.click('[data-qz="next"]'); }
      else if (i < total - 1) await p.click('[data-qz="next"]');
      else { await p.click('[data-qz="submit"]'); await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.primary'); }
      await p.waitForTimeout(60);
    }
    await p.waitForSelector('.qz-score', { timeout: 15000 });
    await p.waitForTimeout(600);
    const offRes = (await idbAll(p, 'quizResults')).length;
    const offLogs = await idbAll(p, 'reviewLogs');
    const offStates = await idbAll(p, 'senseStates');
    // 恢復連線並重新整理
    await c.setOffline(false); await p.waitForTimeout(300);
    await p.goto(base + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats');
    const onRes = (await idbAll(p, 'quizResults')).length;
    const onLogs = await idbAll(p, 'reviewLogs');
    const onStates = await idbAll(p, 'senseStates');
    await c.close();
    const fcLog = offLogs.some(l => l.source === 'flashcards');
    const rvLog = offLogs.some(l => l.senseId === rvSid && l.source === 'srs');
    det.push(`離線單字卡評價 ${fcLog}、智慧複習評價 ${rvLog}、測驗 ${total} 題交卷後 ${offRes} 筆作答`);
    det.push(`恢復連線並重新整理：作答 ${onRes}、複習紀錄 ${onLogs.length}／${offLogs.length}、熟悉度 ${onStates.length}／${offStates.length}`);
    const ok = nSearch >= 1 && nFilter === 177 && fcLog && rvLog && total > 0 && offRes >= total && onRes === offRes && onLogs.length === offLogs.length && onStates.length === offStates.length && offStates.length > 0;
    return { ok, detail: det.join('；') };
  });

  /* ============================================================ V29～V32 更新流程（測試專用伺服器） */
  const runUpd = !ONLY || ['V29', 'V30', 'V31', 'V32'].some(x => ONLY.includes(x));
  let srv = null, v801 = null, v802 = null;
  if (runUpd) {
    srv = await startServer(oldDir ? path.resolve(oldDir) : labDir);
    v801 = makeVariant(NEXT1);
    // 只能破壞「這一版有變更」的檔案：沒變更的檔案會直接沿用舊快取中雜湊相同的副本，不會重新下載
    v802 = makeVariant(NEXT2, { breakFile: 'js/site.js' });
  }
  let U = null;   // 升級測試共用的瀏覽器
  if (runUpd) await step('V29', '升級', oldDir ? '從 v7.0.0（沒有 Service Worker）升級到目前版本：舊版留下熟悉度、收藏、單字卡與複習紀錄、FSRS 排程、測驗、錯題筆記、學習計畫、未完成的單字卡；升級後 IndexedDB 每一筆與 localStorage 逐筆比對完全保留；Service Worker 安裝後直接接管' : '（未提供 Phase 7 舊版資料夾：只驗證新使用者安裝 v8.0.0）', async () => {
    const c = await browser.newContext({ ...DESK, acceptDownloads: true });
    await c.addInitScript(speechInit);
    const p = await c.newPage(); watch(p, 'upd', [new URL(srv.base).origin]);
    U = { c, p };
    let oldVer = null, dumpBefore = null;
    if (oldDir) {
      srv.root = path.resolve(oldDir);
      await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
      oldVer = ws(await p.textContent('.footer-ver'));
      const fx = makeFixture(lex, { T0: Date.now() - 86400000, skip: ALIAS });
      fx.backup.entries = [{ id: B.entryId, fav: true, favAt: Date.now() - 86400000, updatedAt: Date.now() - 86400000 }];
      await importBackup(p, fx.backup, 'merge', { site: srv.base });
      // 舊版：建立學習計畫（快速建立）
      await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(srv.base + '#/planner?new=1&goal=gsat'); await p.waitForSelector('[data-wz-act="quick"]', { timeout: 15000 });
      await p.click('[data-wz-act="quick"]'); await p.waitForSelector('[data-preview]');
      await p.click('[data-wz-act="save"]'); await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
      // 舊版：開始單字卡練習並評價一張（留下未完成的練習）
      await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(srv.base + '#/flashcards'); await p.waitForSelector('[data-fc="start"]');
      await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card', { timeout: 15000 });
      await p.click('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(300);
      await p.click('.fc-rate-btn[data-rate="good"]'); await p.waitForTimeout(600);
      await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(800);
      dumpBefore = await dumpAll(p);
      const regs = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
      if (regs) throw new Error('v7 should have no service worker');
    }
    srv.root = labDir;
    let navs = 0; p.on('load', () => { navs++; });
    // 同一個網址只改 # 不會重新載入頁面，所以先回首頁再重新整理（等於學生下一次開啟網站）
    await p.goto(srv.base + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats');
    navs = 0;
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    const ver = ws(await p.textContent('.footer-ver'));
    let cmp = null, dumpAfter = null;
    if (oldDir) { dumpAfter = await dumpAll(p); cmp = diffDumps(dumpBefore, dumpAfter); fs.writeFileSync(path.join(out, 'v29-dump-before.json'), JSON.stringify(dumpBefore)); fs.writeFileSync(path.join(out, 'v29-dump-after.json'), JSON.stringify(dumpAfter)); }
    const kinds = cmp ? Object.entries(cmp.per).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join('、') : '';
    const fcKept = cmp ? !!dumpAfter.ls['gsatVocabLab.flashcards.session.v1'] && /"status":"active"/.test(dumpAfter.ls['gsatVocabLab.flashcards.session.v1']) : true;
    const ok = ver === `v${VERSION}` && navs === 0 && (!oldDir || (oldVer === 'v7.0.0' && cmp.diffs.length === 0 && cmp.n > 100 && dumpAfter.ver === dumpBefore.ver && fcKept));
    return { ok, detail: `${oldDir ? `舊版 ${oldVer} → ` : ''}新版 ${ver}；接管時重新載入 ${navs} 次${oldDir ? `；逐筆比對 ${cmp.n} 筆（${kinds}）：遺失或改變 ${cmp.diffs.length} 筆${cmp.diffs.length ? '（' + cmp.diffs.slice(0, 8).join('；') + '）' : ''}（今天 ${cmp.today} 的每日快照 ${cmp.recomputed.length} 筆依目前紀錄重新計算，與 v7 相同）；IndexedDB 版本 ${dumpBefore.ver} → ${dumpAfter.ver}；未完成的單字卡 ${fcKept ? '保留' : '遺失'}` : ''}` };
  });
  if (runUpd) await step('V30', '更新', '目前版本 → 下一個修訂版：背景下載完成後顯示「新版網站已準備完成，妳可以在完成目前的學習後更新。」；練習中縮成小標籤、不強制重新載入；稍後更新／立即更新；更新前儲存進度；只重新載入一次', async () => {
    const { p } = U;
    // 進行中的單字卡
    await p.goto(srv.base + '#/flashcards'); await p.waitForSelector('.view h1');
    await p.goto(srv.base + `#/my?tab=list&id=smart:highfreq`); await p.waitForSelector('[data-wl="flashcards"]');
    await startFc(p);
    await p.focus('#fc-card'); await p.keyboard.press('Space'); await p.waitForTimeout(250);
    const sess0 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1')));
    await p.evaluate(() => { window.__mark = 'still-here'; });
    let navs = 0; p.on('load', () => { navs++; });
    srv.root = v801;
    await p.evaluate(async () => (await import(new URL('js/pwa.js', location.href).href)).checkUpdate());
    await p.waitForSelector('#pwa-update:not([hidden])', { timeout: 60000 });
    const mini = await p.evaluate(() => document.getElementById('pwa-update').classList.contains('is-mini'));
    await p.waitForTimeout(1500);
    const mark = await p.evaluate(() => window.__mark);
    await shot(p, 'desktop-update-mini');
    await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.waitForSelector('#pwa-update:not([hidden]) .pwa-update-text');
    const text = ws(await p.textContent('#pwa-update .pwa-update-text'));
    const verLine = ws(await p.textContent('#pwa-update .pwa-update-ver'));
    await shot(p, 'desktop-update-banner');
    await p.click('#pwa-update [data-pwa="notes"]'); await p.waitForSelector('.modal');
    const notes = ws(await p.textContent('.modal'));
    await p.click('.modal-actions .btn'); await p.waitForTimeout(200);
    await p.click('#pwa-update [data-pwa="later"]'); await p.waitForTimeout(200);
    const hiddenLater = await p.evaluate(() => document.getElementById('pwa-update').hidden);
    navs = 0;
    await p.goto(srv.base + '#/settings?section=offline'); await p.waitForSelector('[data-act="apply-update"]', { timeout: 15000 });
    navs = 0;
    await p.click('[data-act="apply-update"]');
    await p.waitForSelector('.modal h2:text("現在更新嗎？")');
    await p.click('.modal-actions .btn.primary');
    await p.waitForFunction(v => (document.querySelector('.footer-ver') || {}).textContent === v, `v${NEXT1}`, { timeout: 30000 });
    await p.waitForSelector('.home-stats, .stats, .settings-group', { timeout: 15000 });
    await p.waitForTimeout(3000);
    const sess1 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1')));
    const cachesNow = await p.evaluate(async () => caches.keys());
    const ok = mini && mark === 'still-here' && text === '新版網站已準備完成，妳可以在完成目前的學習後更新。' && reV('v' + VERSION).test(verLine) && reV('v' + NEXT1).test(verLine) && reV(NEXT1).test(notes)
      && hiddenLater && navs === 1 && sess1 && sess0 && sess1.id === sess0.id && sess1.status === 'active' && cachesNow.length === 1 && reV(NEXT1).test(cachesNow[0]);
    return { ok, detail: `練習中小標籤 ${mini}、未強制重新載入 ${mark === 'still-here'}；提示「${text}」；${verLine}；更新內容含 ${NEXT1}；稍後更新後隱藏 ${hiddenLater}；立即更新 → 確認 → 重新載入 ${navs} 次；單字卡進度保留 ${!!(sess1 && sess0 && sess1.id === sess0.id)}；快取 ${cachesNow.join('、')}` };
  });
  if (runUpd) await step('V31', '更新', '更新失敗（新版檔案雜湊不符）：不顯示更新提示、不產生殘留快取；目前版本照常使用，重新整理不白畫面、不循環', async () => {
    const { p } = U;
    allowedErr.push(/hash mismatch|雜湊|install|Failed to fetch|ServiceWorker/i);
    srv.root = v802;
    const r = await p.evaluate(async () => (await import(new URL('js/pwa.js', location.href).href)).checkUpdate());
    await p.waitForTimeout(6000);
    const st = await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); return { waiting: !!(reg && reg.waiting), installing: !!(reg && reg.installing), caches: await caches.keys(), bar: !!document.querySelector('#pwa-update:not([hidden]) .pwa-update-text'), meta: JSON.parse(localStorage.getItem('gsatVocabLab.pwa.v1') || '{}') }; });
    await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
    let navs = 0; p.on('load', () => { navs++; });
    await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 });
    await p.waitForTimeout(2500);
    const ver = ws(await p.textContent('.footer-ver'));
    const boot = await p.evaluate(() => window.__gsatBooted === true && !document.getElementById('boot-rescue'));
    const ok = !st.waiting && !st.bar && st.caches.length === 1 && reV(NEXT1).test(st.caches[0]) && !!st.meta.lastInstallError && ver === `v${NEXT1}` && boot && navs === 1;
    return { ok, detail: `checkUpdate=${r}；待更新 ${st.waiting}、提示 ${st.bar}、快取 ${st.caches.join('、')}、記錄失敗時間 ${!!st.meta.lastInstallError}；重新整理後 ${ver}、正常啟動 ${boot}、載入 ${navs} 次` };
  });
  if (runUpd) await step('V32', '修復', '「修復離線檔案」只刪除本專案的快取與 Service Worker：同網域其他網站的快取、localStorage 與學習紀錄都保留；修復後重新安裝並接管', async () => {
    const { c, p } = U;
    srv.root = labDir;
    await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const recs0 = await snapRecords(p);
    await p.evaluate(async () => { const cc = await caches.open('other-site-cache-v1'); await cc.put('/other-site/x.txt', new Response('x')); localStorage.setItem('otherSite.key', '1'); });
    const before = await p.evaluate(async () => caches.keys());
    let loads = 0; p.on('load', () => { loads++; });
    await p.evaluate(() => window.__gsatRepair());
    await p.waitForSelector('.home-stats, .stats', { timeout: 30000 });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await p.waitForTimeout(2000);
    const st = await p.evaluate(async () => ({ caches: await caches.keys(), other: localStorage.getItem('otherSite.key'), ver: document.querySelector('.footer-ver').textContent }));
    const recs1 = await snapRecords(p);
    await c.close();
    const ok = st.caches.includes('other-site-cache-v1') && st.other === '1' && recs0 === recs1 && st.caches.filter(k => k.startsWith('gsat-vocab-lab-')).length === 1 && reV(VERSION).test(st.caches.find(k => k.startsWith('gsat-vocab-lab-')) || '') && st.ver === `v${VERSION}` && loads <= 2;
    return { ok, detail: `修復前快取 ${before.join('、')} → 修復後 ${st.caches.join('、')}；其他網站快取與 localStorage 保留 ${st.caches.includes('other-site-cache-v1') && st.other === '1'}；學習紀錄保留 ${recs0 === recs1}；目前 ${st.ver}` };
  });
  if (srv) srv.close();
  await step('V38', '修復', '啟動失敗（程式無法載入）時 15 秒後顯示救援提示，提供重新整理與修復；不會無限重新載入', async () => {
    const c = await browser.newContext({ ...DESK, serviceWorkers: 'block' });
    const p = await c.newPage();
    let loads = 0; p.on('load', () => { loads++; });
    await p.route('**/js/app.js', r => r.abort());
    await p.goto(base + '#/');
    await p.waitForSelector('#boot-rescue', { timeout: 25000 });
    const txt = ws(await p.textContent('#boot-rescue'));
    const btns = await p.$$eval('#boot-rescue button', a => a.map(b => b.textContent.trim()));
    await shot(p, 'desktop-boot-rescue');
    await p.waitForTimeout(3000);
    const l1 = loads;
    await p.unroute('**/js/app.js');
    await p.click('#boot-rescue button[data-r="repair"]');
    await p.waitForSelector('.home-stats, .stats', { timeout: 30000 });
    await c.close();
    return { ok: /比平常久/.test(txt) && /學習紀錄/.test(txt) && btns.length >= 2 && l1 === 1, detail: `「${txt.slice(0, 50)}…」按鈕 ${btns.join('／')}；等待期間載入 ${l1} 次；修復後正常啟動` };
  });

  /* ============================================================ V33～V35 資料安全、手機、無障礙 */
  await step('V33', '資料安全', '兩個獨立使用者：A 的紀錄、單字本、筆記不會出現在 B；新使用者從空白開始（沒有開發者紀錄）', async () => {
    const { c, p } = await fresh(DESK, { tag: 'new' });
    const s = { ss: (await idbAll(p, 'senseStates')).length, es: (await idbAll(p, 'entryStates')).length, lists: (await idbAll(p, 'wordLists')).length, logs: (await idbAll(p, 'reviewLogs')).length, qr: (await idbAll(p, 'quizResults')).length, plans: (await idbAll(p, 'studyPlans')).length };
    await go(p, '#/my?tab=lists', '[data-wl-smart]');
    const smart = await p.$$eval('[data-wl-smart]', a => Object.fromEntries(a.map(x => [x.dataset.wlSmart, Number(x.querySelector('.wl-card-n b').textContent.replace(/\D/g, ''))])));
    const home = await p.evaluate(() => document.querySelector('.page-desc') ? 1 : 0);
    const keys = await lsKeys(p);
    await c.close();
    const zero = Object.values(s).every(v => v === 0);
    // 新使用者：只有「歷屆高頻」與「考前必背」（尚未熟練的高頻原題字義）由字庫決定、不是 0，其餘都必須是 0
    const expExam = USENSES.filter(({ e, s: x }) => x.kind === 'original' && yearsOf(e).length >= 2).length;
    const smartZero = Object.entries(smart).filter(([k]) => !['highfreq', 'exam'].includes(k)).every(([, v]) => v === 0) && smart.exam === expExam && smart.highfreq === USENSES.filter(({ e }) => yearsOf(e).length >= 2).length;
    return { ok: zero && smartZero && home === 1 && !keys.some(k => /mine|backupMeta/.test(k)), detail: `新使用者 ${JSON.stringify(s)}；智慧單字本 ${JSON.stringify(smart)}（除高頻 ${smart.highfreq}、考前必背 ${smart.exam}＝預期 ${expExam} 外皆 0：${smartZero}）；localStorage ${keys.join('、') || '（無）'}` };
  });
  await step('V34', '手機', '360／390 寬度：主要新頁面沒有水平捲動，底部導覽不遮住內容', async () => {
    const routes = ['#/', '#/my?tab=lists', `#/my?tab=list&id=smart:highfreq`, '#/my?tab=notes', '#/my?tab=tags', '#/gsat?tab=freq', '#/gsat?tab=poly', '#/gsat?tab=rare', '#/gsat?tab=relations', '#/gsat?tab=levels', '#/tools?tab=print', '#/tools?tab=listen', '#/tools?tab=export', '#/settings?section=privacy', '#/settings?section=offline', '#/settings?section=about'];
    const bad = [];
    for (const w of [360, 390]) {
      const { c, p } = await fresh({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, { tag: 'm' + w });
      for (const h of routes) {
        await p.goto(base + h); await p.waitForTimeout(500);
        const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, wide: [...document.querySelectorAll('.view *')].filter(el => {
          const r = el.getBoundingClientRect();
          if (!(r.width > 0 && r.right > innerWidth + 1) || getComputedStyle(el).position === 'fixed') return false;
          // 位在可水平捲動（或裁切）的容器內的元素不會造成整頁水平捲動
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return false; }
          return true;
        }).slice(0, 2).map(el => el.className || el.tagName) }));
        if (o.sw > o.iw || o.wide.length) bad.push(`${w} ${h} ${o.sw}>${o.iw} ${o.wide.join(',')}`);
      }
      await c.close();
    }
    return { ok: !bad.length, detail: bad.length ? bad.slice(0, 6).join('｜') : `${routes.length} 個頁面 × 2 種寬度皆無水平溢出` };
  });
  await step('V35', '無障礙', '新頁面的按鈕都有可讀名稱、表單欄位有標籤、分頁使用 tab 角色、首頁收合按鈕有 aria-controls', async () => {
    const routes = ['#/', '#/my?tab=lists', `#/my?tab=list&id=${listId}`, '#/my?tab=notes', '#/my?tab=tags', '#/gsat?tab=freq', '#/gsat?tab=levels', '#/tools?tab=print', '#/tools?tab=listen', '#/tools?tab=export', '#/settings?section=privacy', '#/settings?section=offline'];
    const bad = [];
    for (const h of routes) {
      await go(P, h); await P.waitForTimeout(300);
      const r = await P.evaluate(() => {
        const name = el => (el.getAttribute('aria-label') || el.getAttribute('title') || (el.getAttribute('aria-labelledby') ? (document.getElementById(el.getAttribute('aria-labelledby')) || {}).textContent : '') || el.textContent || '').trim();
        const btn = [...document.querySelectorAll('.view button, .view a[href]')].filter(b => b.offsetParent && !name(b)).map(b => b.outerHTML.slice(0, 60));
        const fields = [...document.querySelectorAll('.view input:not([type="hidden"]), .view select, .view textarea')].filter(f => {
          if (!f.offsetParent && !f.classList.contains('sr-only')) return false;
          if (f.type === 'file') return false;
          return !(f.getAttribute('aria-label') || f.getAttribute('aria-labelledby') || (f.id && document.querySelector(`label[for="${f.id}"]`)) || f.closest('label'));
        }).map(f => f.outerHTML.slice(0, 60));
        return { btn, fields };
      });
      if (r.btn.length || r.fields.length) bad.push(`${h}：${[...r.btn, ...r.fields].slice(0, 2).join(' ')}`);
    }
    return { ok: !bad.length, detail: bad.length ? bad.slice(0, 4).join('｜') : `${routes.length} 個頁面沒有缺少名稱的按鈕或欄位` };
  });

  /* ============================================================ A4 列印樣張（PDF） */
  if (!ONLY || ONLY.includes('pdf') || ONLY.includes('V36')) await step('V36', '列印', 'A4 列印樣張（PDF）：10 種版型以 A4 尺寸輸出，文字清楚、不超出頁面', async () => {
    await go(P, '#/tools?tab=print', '#pr-format');
    await P.selectOption('#pr-src', 'smart:highfreq'); await P.waitForTimeout(300);
    const fmts = await P.$$eval('#pr-format option', a => a.map(o => o.value));
    const det = []; let ok = true;
    for (const f of fmts) {
      await P.selectOption('#pr-format', f); await P.waitForTimeout(300);
      if (await P.$('#pr-pp')) { await P.selectOption('#pr-pp', '20'); await P.waitForTimeout(200); }
      await P.fill('#pr-title', `A4 樣張：${await P.$eval('#pr-format', s => s.selectedOptions[0].textContent)}（歷屆高頻字彙）`); await P.waitForTimeout(350);
      await P.evaluate(() => document.body.classList.add('pr-printing')); await P.emulateMedia({ media: 'print' });
      const file = path.join(pdfDir, `print-${String(fmts.indexOf(f) + 1).padStart(2, '0')}-${f}.pdf`);
      await P.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true, pageRanges: '1-2' });
      await P.emulateMedia({ media: 'screen' }); await P.evaluate(() => document.body.classList.remove('pr-printing'));
      const pdf = fs.readFileSync(file, 'latin1');
      const box = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(pdf);
      const a4 = box && Math.abs(Number(box[1]) - 595.3) < 3 && Math.abs(Number(box[2]) - 841.9) < 3;
      if (!a4) ok = false;
      det.push(`${f}${a4 ? '' : '✗'}`);
    }
    return { ok, detail: `A4（595×842 pt）：${det.join('、')}` };
  });

  /* ============================================================ V37 */
  await step('V37', '品質', '整個測試過程沒有 JavaScript 錯誤、404 或外部連線（包含 Service Worker 與更新流程）', async () => {
    const real = errors.filter(e => !allowedErr.some(re => re.test(e)) && !/(upd|sw|off) http 404 .*favicon/.test(e));
    return { ok: !real.length && !external.length, detail: real.length || external.length ? real.concat(external).slice(0, 6).join(' | ') : '沒有錯誤；所有請求都在本站' };
  });

  /* ============================================================ 截圖 */
  if (!ONLY || ONLY.includes('shots')) {
    const flow = async (opts, tag, theme) => {
      const c = await browser.newContext({ ...opts, deviceScaleFactor: 2 });
      await c.addInitScript(speechInit);
      if (theme === 'dark') await c.addInitScript(() => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })); });
      const p = await c.newPage(); watch(p, 'shots');
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await mineReady(p);
      if (backupA) await importBackup(p, backupA, 'merge');
      const pages = [['home', '#/'], ['my-lists', '#/my?tab=lists'], ['my-list', `#/my?tab=list&id=${listId}`], ['my-notes', '#/my?tab=notes'], ['my-tags', '#/my?tab=tags'],
        ['gsat-freq', '#/gsat?tab=freq'], ['gsat-poly', '#/gsat?tab=poly'], ['gsat-rare', '#/gsat?tab=rare'], ['gsat-relations', '#/gsat?tab=relations'], ['gsat-levels', '#/gsat?tab=levels'],
        ['tools-print', '#/tools?tab=print'], ['tools-listen', '#/tools?tab=listen'], ['tools-export', '#/tools?tab=export'],
        ['settings-privacy', '#/settings?section=privacy'], ['settings-offline', '#/settings?section=offline'], ['settings-guide', '#/settings?section=guide'], ['settings-about', '#/settings?section=about'], ['settings-changelog', '#/settings?section=changelog']];
      let i = 1;
      for (const [n, h] of pages) {
        await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
        await p.goto(base + h); await p.waitForTimeout(900);
        await shot(p, `${tag}-${String(i++).padStart(2, '0')}-${n}`);
      }
      await c.close();
    };
    try {
      await flow(DESK, 'desktop-light', 'light');
      await flow(DESK, 'desktop-dark', 'dark');
      await flow(PHONE, 'mobile-light', 'light');
      await flow(PHONE, 'mobile-dark', 'dark');
      console.log('shots: OK', fs.readdirSync(shots).length);
    } catch (e) { console.log('shots: FAIL', e.message.split('\n')[0]); }
  }

  await shared.c.close();
  await browser.close();
  const pass = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(out, 'e2e-phase8-results.json'), JSON.stringify({ base, at: new Date().toISOString(), version: VERSION, build: BUILD, pass, total: results.length, results, errors, external }, null, 2));
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
