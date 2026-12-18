/* ==========================================================================
   v8.6.0 端對端測試：學習總覽「資料與版本」更新按鈕（與 Vocabulary 6000 Lab 方案 C 相同）
   需求：Node.js 20+ 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-6-0.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-6-0-out
   H07／H09 會在 127.0.0.1 的另一個連接埠啟動測試專用的小型靜態伺服器，在同一個網址把網站換成「下一個修訂版」
   （複製 lab/ 到 <out>/variants，只改版本號與 changelog 並重建 sw.js），驗證真正的背景下載與切換。
   AXE=<axe.min.js 路徑> 可加跑 axe-core（critical／serious 0）；沒有提供時略過。ONLY=H01,H07 只跑部分項目。截圖輸出到 <out>/shots。
     H01 膠囊在「學習總覽」標題同一列右側、垂直置中，顯示目前版本（SITE.version）；讀屏名稱包含畫面文字
     H02 版面：320／360／390／768／1280px × 淺色／深色 × 標準／特大字級：無水平溢位、不壓到網站名稱與標題、
         不增加標題區高度（首屏主按鈕位置不變）、膠囊高度 ≥ 32px
     H03 面板：手機為底部面板、電腦為置中對話框；目前版本、字庫資料（與四格同一份計算）、離線檔案、上次檢查、動作按鈕
     H04 檢查更新（沒有新版）：狀態「已是最新版本」、上次檢查為剛剛、按鈕恢復可用且焦點留在按鈕
     H05 Esc 關閉、焦點回到膠囊；「版本更新紀錄」「離線與 App 設定」關閉面板並前往設定頁；換頁時面板關閉
     H06 離線：膠囊改為離線圖示、檢查更新停用並說明；恢復連線後可用
     H07 有新版：檢查後面板顯示新版已下載完成、更新內容、稍後／立即更新；膠囊變成「有新版本」；
         原本的右下角更新提示照常出現；按「立即更新」後只重新載入一次，膠囊顯示新版本號
     H08 （選用）axe-core：首頁與面板（手機淺色／深色、電腦）critical／serious 0
     H09 進行中的單字卡＋學習紀錄：從膠囊更新時先詢問「現在更新嗎？」，儲存進度並更新後，
         IndexedDB 每一筆與 localStorage 逐筆相同（只有 pwa.v1 的上次檢查時間不同）、單字卡可接續
     H10 一般：沒有頁面錯誤、沒有連到外部網址；首頁其他區塊（四格、接續學習、捷徑、詳細統計）照常
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-6-0-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const origin = new URL(base).origin;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const CUR = /version: '([^']+)'/.exec(SITE_SRC)[1];
const NEXT = CUR.replace(/\.(\d+)$/, (m, d) => '.' + (Number(d) + 1));
const AXE = process.env.AXE ? fs.readFileSync(process.env.AXE, 'utf8') : null;

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; const loc = m.find(x => /locator\(|waiting for/.test(x)); rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : '')); }
}
function speechInit() {
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }];
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices,
    speak(u) { setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}

/* ------------------------------ 測試專用的可切換靜態伺服器（與 e2e-phase8 相同） ------------------------------ */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
function startServer(root) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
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
  srv.root = root;
  return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.base = `http://127.0.0.1:${srv.address().port}/lab/`; r(srv); }));
}
/* 複製 lab/ 並改成指定版本（只改 site.js 與 changelog，重建 sw.js） */
function makeVariant(version) {
  const dir = path.join(out, 'variants', version, 'lab');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  fs.cpSync(labDir, dir, { recursive: true, filter: src => !/^tests([\\/]|$)/.test(path.relative(labDir, src)) });
  const site = path.join(dir, 'js/site.js');
  fs.writeFileSync(site, fs.readFileSync(site, 'utf8').replace(/version: '\d+\.\d+\.\d+'/, `version: '${version}'`));
  const cl = path.join(dir, 'data/changelog.json');
  const log = JSON.parse(fs.readFileSync(cl, 'utf8'));
  log.versions.unshift({ version, date: '2026-12-31', title: `測試用版本 ${version}`, items: ['端對端測試用的更新項目（只改版本號，用來驗證更新流程）'] });
  fs.writeFileSync(cl, JSON.stringify(log, null, 2) + '\n');
  const r = spawnSync(process.execPath, [path.join(dir, 'tools/build_offline.mjs')], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('build_offline failed: ' + r.stderr);
  return dir;
}

/* ------------------------------ 頁面讀取 ------------------------------ */
const ev = (p, fn, a) => p.evaluate(fn, a);
const pill = p => ev(p, () => { const b = document.querySelector('.home-head [data-act="ver"]'); return b ? { text: b.innerText.trim(), label: b.getAttribute('aria-label'), isNew: b.classList.contains('is-new'), icon: (b.querySelector('use') || { getAttribute: () => null }).getAttribute('href'), haspopup: b.getAttribute('aria-haspopup') } : null; });
const panel = p => ev(p, () => {
  const w = document.querySelector('.modal-wrap.ver-sheet');
  if (!w) return null;
  const m = w.querySelector('.modal'), r = m.getBoundingClientRect();
  const k = n => { const e = w.querySelector(`[data-k="${n}"]`); return e ? e.textContent.trim() : null; };
  return { title: w.querySelector('#modal-title').textContent, ver: k('ver'), status: k('status'), last: k('last'), data: k('data'), offline: k('offline'), netHidden: w.querySelector('[data-k="net"]').hidden,
    news: k('news'), acts: [...w.querySelectorAll('.modal-actions .btn')].map(b => ({ t: b.innerText.trim(), dis: b.disabled, h: Math.round(b.getBoundingClientRect().height) })),
    focus: document.activeElement && (document.activeElement.dataset.ver || document.activeElement.dataset.act || document.activeElement.tagName),
    top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), width: Math.round(r.width), vh: innerHeight, vw: innerWidth };
});
const openPanel = async p => { await p.click('.home-head [data-act="ver"]'); await p.waitForSelector('.modal-wrap.ver-sheet .modal-actions .btn', { timeout: 10000 }); await p.waitForTimeout(150); };
const waitStatus = (p, re, timeout = 15000) => p.waitForFunction(src => { const e = document.querySelector('.ver-sheet [data-k="status"]'); return e && new RegExp(src).test(e.textContent); }, re.source, { timeout });
const tiles = p => ev(p, () => { const n = x => document.querySelector(`[data-hstat="${x}"] b`).textContent.trim(); return `${n('entries')} 個詞條・${n('senses')} 個字義`; });
/* axe-core：整頁執行，依節點位置分成「本次新增」（膠囊與資料與版本面板）與「其他既有區塊」；只有本次新增的部分計入通過與否 */
async function axeRun(p) {
  if (!AXE) return null;
  if (!(await ev(p, () => !!window.axe))) await p.addScriptTag({ content: AXE });
  return ev(p, async () => {
    const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] });
    const mine = [], other = [];
    const isMine = sel => { try { const el = document.querySelector(sel); return !!(el && el.closest('[data-act="ver"], .ver-sheet .modal')); } catch (e) { return false; } };
    r.violations.filter(v => ['critical', 'serious'].includes(v.impact)).forEach(v => {
      const m = v.nodes.filter(n => isMine(n.target.join(' '))), o = v.nodes.filter(n => !isMine(n.target.join(' ')));
      if (m.length) mine.push(`${v.id}(${m.length}) ${m.slice(0, 2).map(n => n.target.join(' ')).join(' / ')}`);
      if (o.length) other.push(`${v.id}(${o.length}) ${o.slice(0, 2).map(n => n.target.join(' ')).join(' / ')}`);
    });
    return { mine, other };
  });
}
/* 完整傾印：IndexedDB 每個物件倉庫的每一筆（含 key）＋本專案全部 localStorage */
const dumpAll = p => p.evaluate(() => new Promise((res, rej) => {
  const lsDump = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gsatVocabLab.')) o[k] = localStorage.getItem(k); } return o; };
  const r = indexedDB.open('gsat-vocabulary-lab');
  r.onsuccess = () => {
    const db = r.result, names = [...db.objectStoreNames], o = {};
    if (!names.length) { db.close(); res({ idb: o, ls: lsDump() }); return; }
    const t = db.transaction(names, 'readonly'); let left = names.length;
    names.forEach(n => { const st = t.objectStore(n), kq = st.getAllKeys(), vq = st.getAll(); vq.onsuccess = () => { o[n] = kq.result.map((k, i) => [JSON.stringify(k), vq.result[i]]); if (--left === 0) { db.close(); res({ idb: o, ls: lsDump() }); } }; });
  };
  r.onerror = () => rej(r.error);
}));
/* 比對：IndexedDB 每一筆與本站 localStorage 每個鍵。ignoreLs：只有時間戳記的鍵（pwa.v1 的上次檢查時間）；
   gsatVocabLab.mine.v1 是單字本／筆記的 localStorage 備援複本，更新前儲存（Phase 8 起 saveEverything → mine.flush）時會寫入或更新 savedAt，
   所以比較時去掉 savedAt，且必須與 IndexedDB 的單字本數相同 */
function compareDumps(a, b, ignoreLs = []) {
  const diffs = []; let n = 0;
  const stores = new Set([...Object.keys(a.idb), ...Object.keys(b.idb)]);
  for (const s of stores) {
    const A = new Map((a.idb[s] || []).map(([k, v]) => [k, JSON.stringify(v)])), B = new Map((b.idb[s] || []).map(([k, v]) => [k, JSON.stringify(v)]));
    for (const [k, v] of A) { n++; if (!B.has(k)) diffs.push(`${s} ${k} 遺失`); else if (B.get(k) !== v) diffs.push(`${s} ${k} 改變`); }
    for (const k of B.keys()) if (!A.has(k)) diffs.push(`${s} ${k} 新增`);
  }
  const keys = new Set([...Object.keys(a.ls), ...Object.keys(b.ls)]);
  const notes = [];
  for (const k of keys) {
    if (ignoreLs.includes(k)) continue;
    n++;
    if (k === 'gsatVocabLab.mine.v1' && k in b.ls) {
      const strip = x => { if (x == null) return null; const o = JSON.parse(x); delete o.savedAt; return JSON.stringify(o); };
      const B = JSON.parse(b.ls[k]), lists = (b.idb.wordLists || []).length;
      if (!(k in a.ls)) { notes.push(`mine.v1 備援複本由更新前儲存寫入（單字本 ${B.lists.length}＝IndexedDB ${lists}）`); if (B.lists.length !== lists) diffs.push('LS mine.v1 與 IndexedDB 不一致'); continue; }
      if (strip(a.ls[k]) !== strip(b.ls[k])) diffs.push(`LS ${k} 改變`);
      continue;
    }
    if (a.ls[k] !== b.ls[k]) diffs.push(`LS ${k} ${k in b.ls ? (k in a.ls ? '改變' : '新增') : '遺失'}`);
  }
  return { n, diffs, notes };
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const external = [];
  function watch(page, tag, extra = []) {
    page.on('pageerror', e => errors.push(`${tag} pageerror ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (![origin, ...extra].some(o => u.startsWith(o)) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  const PHONE = { ...devices['iPhone 13'] };
  const DESK = { viewport: { width: 1280, height: 800 } };
  async function fresh(opts, tag, { theme = null, site = base, font = null, extra = [] } = {}) {
    const c = await browser.newContext({ ...opts, ...(theme ? { colorScheme: theme } : {}) });
    await c.addInitScript(speechInit);
    const p = await c.newPage(); watch(p, tag, extra);
    await p.goto(site + '#/');
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 90000 });
    if (font) await ev(p, async f => (await import(new URL('js/settings.js', location.href).href)).setSetting('fontScale', f), font);
    await p.waitForSelector('.home-head [data-act="ver"]', { timeout: 30000 });
    return { c, p };
  }
  const shot = async (p, name) => { await p.waitForTimeout(250); await p.screenshot({ path: path.join(shots, name + '.png') }); };

  /* ---------------- H01／H03／H04／H05：手機（iPhone 13） ---------------- */
  {
    const run = !ONLY || ['H01', 'H03', 'H04', 'H05'].some(x => ONLY.includes(x));
    const { c, p } = run ? await fresh(PHONE, 'phone') : { c: null, p: null };
    await step('H01', '膠囊', '標題同一列右側、垂直置中，顯示目前版本；讀屏名稱包含畫面文字', async () => {
      const pi = await pill(p);
      const geo = await ev(p, () => {
        const b = document.querySelector('[data-act="ver"]').getBoundingClientRect(), h = document.querySelector('.home-head .page-title').getBoundingClientRect();
        return { bc: (b.top + b.bottom) / 2, hc: (h.top + h.bottom) / 2, right: Math.round(innerWidth - b.right), titleRight: Math.round(h.right), pillLeft: Math.round(b.left), bh: Math.round(b.height) };
      });
      await shot(p, 'phone-home');
      const ok = pi && pi.text === `v${CUR}` && !pi.isNew && pi.icon === '#i-check' && pi.label.includes(pi.text) && pi.haspopup === 'dialog'
        && Math.abs(geo.bc - geo.hc) <= 4 && geo.right >= 12 && geo.right <= 24 && geo.pillLeft > geo.titleRight;
      return { ok, detail: `膠囊「${pi && pi.text}」讀屏「${pi && pi.label}」；中心差 ${Math.abs(geo.bc - geo.hc).toFixed(1)}px、距右 ${geo.right}px、高 ${geo.bh}px` };
    });
    await step('H03', '面板', '手機底部面板：目前版本、字庫資料與四格一致、離線檔案、上次檢查、動作 ≥ 44px', async () => {
      await openPanel(p);
      await p.waitForFunction(() => { const e = document.querySelector('.ver-sheet [data-k="offline"]'); return e && e.textContent !== '讀取中…'; }, null, { timeout: 60000 }).catch(() => {});
      const s = await panel(p);
      const want = await tiles(p);
      await shot(p, 'phone-panel');
      const ok = s.title === '資料與版本' && s.bottom === s.vh && s.width === s.vw && s.ver === `v${CUR}` && s.data === want && s.offline && s.offline !== '讀取中…'
        && s.last === '尚未檢查' && s.acts.map(a => a.t).join('|') === '版本更新紀錄|檢查更新' && s.acts.every(a => a.h >= 44) && s.focus === 'check';
      return { ok, detail: `面板 ${s.top}～${s.bottom}／${s.vh}、寬 ${s.width}；版本 ${s.ver}；字庫 ${s.data}（四格 ${want}）；離線 ${s.offline}；上次檢查 ${s.last}；動作 ${s.acts.map(a => `${a.t}(${a.h}px)`).join('、')}；焦點 ${s.focus}` };
    });
    await step('H04', '檢查更新', '沒有新版：「已是最新版本」、上次檢查為剛剛、按鈕恢復可用、焦點留在檢查更新', async () => {
      if (!(await panel(p))) await openPanel(p);
      await p.click('.ver-sheet [data-ver="check"]');
      await waitStatus(p, /已是最新版本/);
      const s = await panel(p);
      await shot(p, 'phone-panel-latest');
      const ok = /^剛剛（\d{4}\/\d\d\/\d\d \d\d:\d\d）$/.test(s.last) && s.acts[1] && s.acts[1].t === '檢查更新' && !s.acts[1].dis && s.focus === 'check';
      return { ok, detail: `${s.status}｜上次檢查 ${s.last}｜按鈕 ${JSON.stringify(s.acts[1])}｜焦點 ${s.focus}` };
    });
    await step('H05', '關閉與連結', 'Esc 關閉且焦點回到膠囊；版本更新紀錄／離線與 App 設定前往設定頁；換頁時面板關閉', async () => {
      if (!(await panel(p))) await openPanel(p);
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      const esc = !(await panel(p)) && (await ev(p, () => document.activeElement && document.activeElement.dataset.act)) === 'ver';
      await openPanel(p);
      await p.click('.ver-sheet [data-ver="log"]');
      await p.waitForFunction(() => /section=changelog/.test(location.hash), null, { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(300);
      const log = !(await panel(p)) && /#\/settings\?section=changelog/.test(await ev(p, () => location.hash));
      const logOpen = await ev(p, () => { const d = document.querySelector('[data-sec="changelog"], #sec-changelog, details#changelog'); return d ? (d.open !== undefined ? d.open : true) : null; });
      await p.goto(base + '#/'); await p.waitForSelector('[data-act="ver"]');
      await openPanel(p);
      await p.click('.ver-sheet [data-ver="settings"]');
      await p.waitForFunction(() => /section=offline/.test(location.hash), null, { timeout: 5000 }).catch(() => {});
      const set = !(await panel(p)) && /#\/settings\?section=offline/.test(await ev(p, () => location.hash));
      await p.goto(base + '#/'); await p.waitForSelector('[data-act="ver"]');
      await openPanel(p);
      await ev(p, () => { location.hash = '#/library'; });
      await p.waitForTimeout(600);
      const route = !(await panel(p));
      return { ok: esc && log && set && route, detail: `Esc ${esc}；版本更新紀錄 ${log}（區塊展開 ${logOpen}）；離線與 App 設定 ${set}；換頁關閉 ${route}` };
    });
    if (c) await c.close();
  }

  /* ---------------- H06 離線 ---------------- */
  await step('H06', '離線', '離線：膠囊改為離線圖示、檢查更新停用並說明；恢復連線後可用', async () => {
    const { c, p } = await fresh(PHONE, 'offline');
    await p.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 60000 }).catch(() => {});
    await c.setOffline(true);
    await p.waitForTimeout(500);
    const pi = await pill(p);
    await openPanel(p);
    const s = await panel(p);
    await shot(p, 'phone-panel-offline');
    await c.setOffline(false);
    await p.waitForTimeout(500);
    const s2 = await panel(p);
    const pi2 = await pill(p);
    await c.close();
    const ok = pi.icon === '#i-wifi-off' && pi.text === `v${CUR}` && s.acts[1] && s.acts[1].dis && !s.netHidden && s2 && s2.acts[1] && !s2.acts[1].dis && s2.netHidden && pi2.icon === '#i-check';
    return { ok, detail: `離線膠囊 ${pi.icon} ${pi.text}；檢查更新停用 ${s.acts[1] && s.acts[1].dis}、說明 ${!s.netHidden}；恢復連線後可用 ${s2 && !s2.acts[1].dis}、膠囊 ${pi2.icon}` };
  });

  /* ---------------- H02 版面矩陣 ---------------- */
  await step('H02', '版面', '5 寬度 × 淺色／深色 × 標準／特大字級：無溢位、不壓字、不增加標題區高度、膠囊高度 ≥ 32px', async () => {
    const bad = []; let n = 0;
    for (const theme of ['light', 'dark']) {
      for (const font of ['md', 'xl']) {
        for (const w of [320, 360, 390, 768, 1280]) {
          const mobile = w < 900;
          const { c, p } = await fresh({ viewport: { width: w, height: mobile ? 700 : 800 }, isMobile: mobile, hasTouch: mobile }, `w${w}`, { theme, font: font === 'md' ? null : font });
          await p.waitForTimeout(150);
          const r = await ev(p, () => {
            const head = document.querySelector('.home-head'), b = head.querySelector('[data-act="ver"]');
            const txt = el => { const rg = document.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
            const br = b.getBoundingClientRect(), eb = txt(head.querySelector('.hero-eyebrow')), h1 = txt(head.querySelector('.page-title'));
            const hit = (a, c2) => a.left < c2.right && c2.left < a.right && a.top < c2.bottom && c2.top < a.bottom;
            const h0 = head.getBoundingClientRect().height;
            const go = document.querySelector('[data-home-primary]'); const g0 = go ? go.getBoundingClientRect().top : 0;
            b.style.display = 'none'; const hN = head.getBoundingClientRect().height; const g1 = go ? go.getBoundingClientRect().top : 0; b.style.display = '';
            return { over: document.scrollingElement.scrollWidth - innerWidth, inView: br.left >= 0 && br.right <= innerWidth, hitEb: hit(br, eb), hitH1: hit(br, h1), dh: Math.round(h0 - hN), dgo: Math.round(g0 - g1), bh: Math.round(br.height) };
          });
          n++;
          const tag = `${w}px ${theme === 'dark' ? '深' : '淺'} ${font}`;
          if (r.over > 0) bad.push(`${tag} 水平溢位 ${r.over}`);
          if (!r.inView) bad.push(`${tag} 膠囊超出畫面`);
          if (r.hitEb || r.hitH1) bad.push(`${tag} 壓到${r.hitEb ? '網站名稱' : '標題'}`);
          if (r.dh !== 0 || r.dgo !== 0) bad.push(`${tag} 標題區高度增加 ${r.dh}px／主按鈕下移 ${r.dgo}px`);
          if (r.bh < 32) bad.push(`${tag} 膠囊高度 ${r.bh}px`);
          if (w === 320 && font === 'xl') await shot(p, `w320-xl-${theme}`);
          await c.close();
        }
      }
    }
    return { ok: !bad.length, detail: `${n} 組${bad.length ? '；' + bad.slice(0, 8).join(' | ') : '：全部符合'}` };
  });

  /* ---------------- H03 電腦版、深色 ---------------- */
  await step('H03b', '面板', '電腦版：置中對話框（不貼齊底部、寬 ≤ 480px）；手機深色底部面板', async () => {
    const { c, p } = await fresh(DESK, 'desk');
    await shot(p, 'desktop-home');
    await openPanel(p);
    const s = await panel(p);
    await shot(p, 'desktop-panel');
    await c.close();
    const d = await fresh(PHONE, 'phone-dark', { theme: 'dark' });
    await shot(d.p, 'phone-home-dark');
    await openPanel(d.p);
    const s2 = await panel(d.p);
    await shot(d.p, 'phone-panel-dark');
    await d.c.close();
    const ok = s && s.bottom < s.vh - 40 && s.width <= 480 && Math.abs((s.left + s.width / 2) - s.vw / 2) <= 2 && s2 && s2.bottom === s2.vh && s2.width === s2.vw;
    return { ok, detail: `電腦 ${s.top}～${s.bottom}／${s.vh}、寬 ${s.width}；手機深色 ${s2.top}～${s2.bottom}／${s2.vh}` };
  });

  /* ---------------- H08 axe（選用） ---------------- */
  await step('H08', '無障礙', 'axe-core：膠囊與資料與版本面板（手機淺色／深色、電腦）critical／serious 0（其他既有區塊另列）', async () => {
    if (!AXE) return { ok: true, detail: '未提供 AXE=axe.min.js，略過' };
    const det = []; let bad = 0;
    for (const [opts, theme, tag] of [[PHONE, 'light', '手機淺色'], [PHONE, 'dark', '手機深色'], [DESK, 'light', '電腦']]) {
      const { c, p } = await fresh(opts, 'axe', { theme });
      const h = await axeRun(p);
      await openPanel(p);
      const v = await axeRun(p);
      bad += h.mine.length + v.mine.length;
      const pre = [...new Set([...h.other, ...v.other])];
      det.push(`${tag} 膠囊 ${h.mine.length}${h.mine.length ? '（' + h.mine.join('；') + '）' : ''}、面板 ${v.mine.length}${v.mine.length ? '（' + v.mine.join('；') + '）' : ''}${pre.length ? `；其他既有區塊（本次未修改）：${pre.join('；')}` : ''}`);
      await c.close();
    }
    return { ok: bad === 0, detail: det.join('；') };
  });

  /* ---------------- H07／H09 有新版（測試專用伺服器） ---------------- */
  const runUpd = !ONLY || ['H07', 'H09'].some(x => ONLY.includes(x));
  let srv = null, nextDir = null;
  if (runUpd) { srv = await startServer(labDir); nextDir = makeVariant(NEXT); }
  const srvOrigin = srv ? new URL(srv.base).origin : '';
  await step('H07', '有新版', `檢查 → 新版 v${NEXT} 已下載完成、更新內容、稍後／立即更新；膠囊「有新版本」；右下角提示照常；立即更新 → 只重新載入一次為新版`, async () => {
    srv.root = labDir;
    const { c, p } = await fresh(PHONE, 'upd', { site: srv.base, extra: [srvOrigin] });
    await p.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 90000 });
    srv.root = nextDir;
    await openPanel(p);
    await p.click('.ver-sheet [data-ver="check"]');
    await waitStatus(p, /已下載完成/, 120000).catch(() => {});
    await p.waitForFunction(() => !!document.querySelector('.ver-sheet .ver-news'), null, { timeout: 15000 }).catch(() => {});
    const s = await panel(p);
    const pi = await pill(p);
    const bar = await ev(p, () => { const b = document.getElementById('pwa-update'); return b && !b.hidden ? b.textContent.replace(/\s+/g, ' ').trim() : null; });
    await ev(p, () => { const d = document.querySelector('.ver-news'); if (d) d.open = true; });
    await shot(p, 'phone-panel-update');
    await p.keyboard.press('Escape');
    await shot(p, 'phone-home-update');
    await openPanel(p);
    let loads = 0; p.on('load', () => { loads++; });
    await Promise.all([p.waitForEvent('load', { timeout: 60000 }).catch(() => null), p.click('.ver-sheet [data-ver="apply"]')]);
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 90000 });
    await p.waitForSelector('[data-act="ver"]', { timeout: 30000 });
    await p.waitForTimeout(2500);
    const pi2 = await pill(p);
    const site = await ev(p, async () => (await import(new URL('js/site.js', location.href).href)).SITE.version);
    const bar2 = await ev(p, () => { const b = document.getElementById('pwa-update'); return !!(b && !b.hidden); });
    await c.close();
    const ok = s && s.status === `新版 v${NEXT} 已下載完成，可以更新` && s.acts.map(a => a.t).join('|') === '稍後|立即更新' && s.focus === 'apply' && /端對端測試用的更新項目/.test(s.news || '')
      && pi && pi.isNew && pi.text === '有新版本' && pi.label.includes('有新版本') && bar && /新版網站已準備完成/.test(bar)
      && site === NEXT && pi2 && pi2.text === `v${NEXT}` && !pi2.isNew && loads === 1 && !bar2;
    return { ok, detail: `狀態「${s && s.status}」；動作 ${s && s.acts.map(a => a.t).join('／')}、焦點 ${s && s.focus}；更新內容 ${/端對端測試用的更新項目/.test((s && s.news) || '')}；膠囊「${pi && pi.text}」；右下角提示 ${!!bar}；更新後 v${site}、膠囊「${pi2 && pi2.text}」、重新載入 ${loads} 次、提示已消失 ${!bar2}` };
  });
  await step('H09', '紀錄保留', '進行中的單字卡＋熟悉度／收藏：從膠囊更新先詢問，儲存進度並更新後所有紀錄逐筆相同、單字卡可接續', async () => {
    srv.root = labDir;
    const { c, p } = await fresh(DESK, 'upd-rec', { site: srv.base, extra: [srvOrigin] });
    await p.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 90000 });
    // 熟悉度與收藏（與字庫頁標記相同的 store 模組）
    await ev(p, async () => {
      const S = await import(new URL('js/store.js', location.href).href);
      const D = await import(new URL('js/data.js', location.href).href);
      const ops = [];
      D.getData().entries.slice(20, 26).forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 3 === 0 })));
      S.change(ops, 'v8.6.0 測試資料');
      await S.whenSaved();
    });
    // 進行中的單字卡：評價一張後回首頁
    await p.goto(srv.base + '#/flashcards'); await p.waitForSelector('[data-fc="start"]');
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card', { timeout: 15000 });
    await p.click('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(300);
    await p.click('.fc-rate-btn[data-rate="good"]'); await p.waitForTimeout(600);
    await p.goto(srv.base + '#/'); await p.waitForSelector('[data-act="ver"]'); await p.waitForTimeout(800);
    await p.reload(); await p.waitForSelector('[data-act="ver"]'); await p.waitForTimeout(800);
    const sess0 = await ev(p, async () => (await import(new URL('js/flashcards/session.js', location.href).href)).peek());
    srv.root = nextDir;
    await openPanel(p);
    await p.click('.ver-sheet [data-ver="check"]');
    await waitStatus(p, /已下載完成/, 120000);
    const before = await dumpAll(p);
    let loads = 0; p.on('load', () => { loads++; });
    await p.click('.ver-sheet [data-ver="apply"]');
    await p.waitForSelector('.modal-wrap:not(.ver-sheet) #modal-title', { timeout: 10000 });
    const ask = await ev(p, () => { const w = document.querySelector('.modal-wrap:not(.ver-sheet)'); return { title: w.querySelector('#modal-title').textContent, body: w.querySelector('.modal-body').textContent.replace(/\s+/g, ' ').trim(), acts: [...w.querySelectorAll('.modal-actions .btn')].map(b => b.textContent.trim()) }; });
    await shot(p, 'desktop-update-confirm');
    await Promise.all([p.waitForEvent('load', { timeout: 60000 }).catch(() => null), p.click('.modal-wrap:not(.ver-sheet) .modal-actions .btn.primary')]);
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 90000 });
    await p.waitForSelector('[data-act="ver"]', { timeout: 30000 });
    await p.waitForTimeout(1500);
    const site = await ev(p, async () => (await import(new URL('js/site.js', location.href).href)).SITE.version);
    const after = await dumpAll(p);
    const sess1 = await ev(p, async () => (await import(new URL('js/flashcards/session.js', location.href).href)).peek());
    const cmp = compareDumps(before, after, ['gsatVocabLab.pwa.v1']);
    const nRec = Object.values(before.idb).reduce((a, x) => a + x.length, 0);
    await p.goto(srv.base + '#/flashcards'); await p.waitForTimeout(1200);
    const resumable = await ev(p, () => !!document.querySelector('#fc-card, [data-fc="resume"], [data-fc-resume], .fc-resume'));
    await c.close();
    const ok = ask.title === '現在更新嗎？' && /單字卡/.test(ask.body) && ask.acts.join('|') === '稍後更新|儲存進度並更新' && site === NEXT && loads === 1
      && !cmp.diffs.length && nRec > 0 && sess0 && sess1 && sess0.id === sess1.id && sess1.status === 'active' && resumable;
    return { ok, detail: `詢問「${ask.title}」${ask.acts.join('／')}；更新後 v${site}、重新載入 ${loads} 次；逐筆比對 ${cmp.n} 筆（IndexedDB ${nRec} 筆）差異 ${cmp.diffs.length}${cmp.diffs.length ? '（' + cmp.diffs.slice(0, 6).join('；') + '）' : ''}${cmp.notes.length ? '（' + cmp.notes.join('；') + '）' : ''}；單字卡 ${sess0 && sess0.id === (sess1 && sess1.id) ? '同一回合' : '不同'}、可接續 ${resumable}` };
  });
  if (srv) srv.close();
  if (nextDir) fs.rmSync(path.join(out, 'variants'), { recursive: true, force: true });

  /* ---------------- H10 一般 ---------------- */
  await step('H10', '一般', '首頁其他區塊照常；沒有頁面錯誤、沒有連到外部網址', async () => {
    const { c, p } = await fresh(PHONE, 'general');
    const h = await ev(p, () => ({ stats: document.querySelectorAll('.home-stat').length, next: !!document.querySelector('[data-home-primary]'), scs: document.querySelectorAll('.home-sc').length, fold: !!document.querySelector('[data-act="home-details"]'), h1: document.querySelectorAll('h1').length, order: (() => { const k = ['.hero-eyebrow', '.home-head .page-title', '.hero-motto', '.home-lib']; const t = k.map(s => document.querySelector(s).getBoundingClientRect().top); return t.every((x, i) => !i || t[i - 1] < x); })() }));
    await p.click('[data-act="home-details"]'); await p.waitForTimeout(200);
    const det = await ev(p, () => !document.querySelector('#home-details').hidden);
    await c.close();
    const ok = h.stats === 4 && h.next && h.scs === 4 && h.fold && h.h1 === 1 && h.order && det && !errors.length && !external.length;
    return { ok, detail: `四格 ${h.stats}、接續學習 ${h.next}、捷徑 ${h.scs}、詳細統計可展開 ${det}、h1 ${h.h1}、順序 ${h.order}；錯誤 ${errors.length}${errors.length ? '（' + errors.slice(0, 4).join('；') + '）' : ''}；外部連線 ${external.length}${external.length ? '（' + external.slice(0, 4).join('；') + '）' : ''}` };
  });

  await browser.close();
  const failed = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(out, 'v8-6-0-e2e-results.json'), JSON.stringify({ version: CUR, next: NEXT, total: results.length, passed: results.length - failed.length, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} 通過`);
  process.exit(failed.length ? 1 : 0);
})();
