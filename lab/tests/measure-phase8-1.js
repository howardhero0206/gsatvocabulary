/* ==========================================================================
   Phase 8.1：網站容量、網路傳輸量與載入時間量測（模擬 GitHub Pages）
   - 不會連到正式網址，也不會對 GitHub Pages 發出任何請求。
   - 在本機啟動「模擬 GitHub Pages」的靜態伺服器：文字檔 gzip 壓縮、ETag／If-None-Match（304）、
     Cache-Control: max-age=600、Last-Modified，並在伺服器端逐筆記錄實際送出的位元組（標頭＋內容）。
   - 以 Playwright Chromium 執行各情境；手機情境只是「CPU 降速＋網路限速」的模擬，不等於 iPhone／Android 實機。
   用法（repo 根目錄）：
     node lab/tests/measure-phase8-1.js <lab 資料夾> <輸出資料夾> [標籤]
     例：node lab/tests/measure-phase8-1.js lab /tmp/p81/measure after
   輸出：<輸出資料夾>/transfer-<標籤>.json（每個情境的位元組、請求清單與時間）
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const labDir = path.resolve(process.argv[2] || 'lab');
const outDir = path.resolve(process.argv[3] || '/tmp/p81/measure');
const label = process.argv[4] || 'run';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const TEXT = new Set(['.html', '.js', '.mjs', '.json', '.css', '.svg', '.webmanifest', '.csv', '.md', '.txt']);

/* ------------------------------ 模擬 GitHub Pages 的伺服器 ------------------------------ */
function startPages(root) {
  const cache = new Map();   // file → { buf, gz, etag, mtime }
  const fileInfo = file => {
    if (cache.has(file)) return cache.get(file);
    const buf = fs.readFileSync(file);
    const ext = path.extname(file);
    const info = { buf, gz: TEXT.has(ext) ? zlib.gzipSync(buf, { level: 6 }) : null, etag: '"' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + '"', mtime: fs.statSync(file).mtime.toUTCString() };
    cache.set(file, info);
    return info;
  };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
    const entry = { t: Date.now(), path: p, status: 0, bytes: 0, body: 0, enc: '', inm: !!req.headers['if-none-match'], cc: req.headers['cache-control'] || '', sw: req.headers['service-worker'] || '', dest: req.headers['sec-fetch-dest'] || '' };
    srv.log.push(entry);
    const send = (status, headers, body) => {
      res.writeHead(status, headers);
      if (body) res.end(body); else res.end();
      entry.status = status;
      entry.body = body ? body.length : 0;
      entry.bytes = (res._header ? Buffer.byteLength(res._header) : 0) + entry.body;
    };
    if (!p.startsWith('/lab/')) { send(404, { 'Content-Type': 'text/plain' }, Buffer.from('not found')); return; }
    let rel = p.slice(5) || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(srv.root, rel);
    if (!file.startsWith(srv.root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { send(404, { 'Content-Type': 'text/html' }, Buffer.from('<h1>404</h1>')); return; }
    const info = fileInfo(file);
    const base = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', 'ETag': info.etag, 'Last-Modified': info.mtime, 'Vary': 'Accept-Encoding', 'Access-Control-Allow-Origin': '*' };
    if (req.headers['if-none-match'] === info.etag) { send(304, base, null); return; }
    const gz = info.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) { entry.enc = 'gzip'; send(200, { ...base, 'Content-Encoding': 'gzip', 'Content-Length': info.gz.length }, info.gz); }
    else send(200, { ...base, 'Content-Length': info.buf.length }, info.buf);
  });
  srv.root = root; srv.log = [];
  srv.swap = r => { srv.root = r; cache.clear(); };
  return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.base = `http://127.0.0.1:${srv.address().port}/lab/`; r(srv); }));
}
const sum = (log, from = 0) => log.slice(from).reduce((n, e) => n + e.bytes, 0);
const reqs = (log, from = 0) => log.slice(from).length;
const KB = n => Math.round(n / 1024 * 10) / 10;

/* ------------------------------ 靜態容量 ------------------------------ */
function walk(dir) { const out = []; for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) out.push(...walk(p)); else out.push(p); } return out; }
function staticSizes() {
  const files = walk(labDir).map(f => ({ rel: path.relative(labDir, f).split(path.sep).join('/'), n: fs.statSync(f).size }));
  const sw = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
  const list = name => JSON.parse(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\]);`).exec(sw)[1].replace(/,\s*\]$/, ']'));
  const CORE = list('CORE');
  const EXTRA = list('EXTRA');
  const gzOf = rel => { const b = fs.readFileSync(path.join(labDir, rel)); return TEXT.has(path.extname(rel)) ? zlib.gzipSync(b, { level: 6 }).length : b.length; };
  const group = (pred) => { const fl = files.filter(pred); return { files: fl.length, raw: fl.reduce((n, f) => n + f.n, 0), gzip: fl.reduce((n, f) => n + gzOf(f.rel), 0) }; };
  const coreSet = new Set(CORE.map(x => x[0])), extraSet = new Set(EXTRA.map(x => x[0]));
  return {
    lab: group(() => true),
    data: group(f => f.rel.startsWith('data/')),
    lexicon: group(f => f.rel === 'data/lexicon.json'),
    devData: group(f => /^data\/(id-registry|index)\.json$|^data\/years\//.test(f.rel)),
    quizAuto: group(f => f.rel.startsWith('data/quiz/auto/')),
    js: group(f => f.rel.startsWith('js/') || f.rel === 'sw.js'),
    jsSite: group(f => f.rel.startsWith('js/')),
    css: group(f => f.rel.startsWith('css/')),
    vendor: group(f => f.rel.startsWith('vendor/')),
    assets: group(f => f.rel.startsWith('assets/')),
    docs: group(f => f.rel.startsWith('docs/') || /\.md$/.test(f.rel)),
    tests: group(f => f.rel.startsWith('tests/')),
    tools: group(f => f.rel.startsWith('tools/')),
    core: { ...group(f => coreSet.has(f.rel)), listed: CORE.length, listedBytes: CORE.reduce((n, x) => n + x[2], 0) },
    extra: { ...group(f => extraSet.has(f.rel)), listed: EXTRA.length, listedBytes: EXTRA.reduce((n, x) => n + x[2], 0) },
    notCached: files.filter(f => !coreSet.has(f.rel) && !extraSet.has(f.rel) && f.rel !== 'sw.js').map(f => f.rel).filter(r => !/^(tests|tools|docs)\//.test(r)),
  };
}

/* ------------------------------ 情境 ------------------------------ */
async function swReady(page, timeout = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const st = await page.evaluate(async () => {
      if (!navigator.serviceWorker || !navigator.serviceWorker.controller) {
        const r = await navigator.serviceWorker.getRegistration('./');
        return { ctl: false, active: !!(r && r.active) };
      }
      const r = await navigator.serviceWorker.getRegistration('./');
      if (!r || !r.active) return { ctl: true, active: false };
      const s = await new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); r.active.postMessage({ type: 'STATUS' }, [ch.port2]); setTimeout(() => res(null), 3000); });
      return { ctl: true, active: true, ready: s && s.ready };
    }).catch(() => null);
    if (st && st.active && (st.ready || !st.ctl)) {
      // 首次安裝後尚未接管：直接問 active
      const ready = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); const s = await new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); r.active.postMessage({ type: 'STATUS' }, [ch.port2]); setTimeout(() => res(null), 3000); }); return s && s.ready; }).catch(() => false);
      if (ready) return Date.now() - t0;
    }
    await page.waitForTimeout(250);
  }
  throw new Error('sw not ready');
}
async function idle(srv, ms = 1500, max = 60000) {
  const t0 = Date.now(); let last = srv.log.length, since = Date.now();
  while (Date.now() - t0 < max) { await new Promise(r => setTimeout(r, 200)); if (srv.log.length !== last) { last = srv.log.length; since = Date.now(); } else if (Date.now() - since > ms) return; }
}
function makeVariant(version, touch = []) {
  const dir = path.join(outDir, 'variants-' + label, version, 'lab');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  fs.cpSync(labDir, dir, { recursive: true, filter: src => !/[\\/](tests|docs)([\\/]|$)/.test(path.relative(labDir, src)) });
  const site = path.join(dir, 'js/site.js');
  fs.writeFileSync(site, fs.readFileSync(site, 'utf8').replace(/version: '\d+\.\d+\.\d+'/, `version: '${version}'`));
  const cl = path.join(dir, 'data/changelog.json');
  const log = JSON.parse(fs.readFileSync(cl, 'utf8'));
  log.versions.unshift({ version, date: '2026-12-20', title: `量測用版本 ${version}`, items: ['（量測自動產生）'] });
  fs.writeFileSync(cl, JSON.stringify(log, null, 2) + '\n');
  touch.forEach(rel => fs.appendFileSync(path.join(dir, rel), rel.endsWith('.css') ? '\n/* measure */\n' : '\n/* measure */\n'));
  const r = spawnSync(process.execPath, [path.join(dir, 'tools/build_offline.mjs')], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('build_offline failed: ' + r.stderr);
  return dir;
}

(async () => {
  const result = { label, labDir, measuredAt: new Date().toISOString(), method: '本機模擬 GitHub Pages（gzip level 6、ETag、max-age=600）＋ Playwright Chromium；非正式網址實測', static: staticSizes(), scenarios: {} };
  const srv = await startPages(labDir);
  const browser = await chromium.launch();
  const S = (k, v) => { result.scenarios[k] = v; console.log(k, JSON.stringify({ ...v, list: undefined, requests: v.requests })); };
  const run = k => !ONLY || ONLY.includes(k);

  /* 1. 第一次開啟（有 Service Worker）：首頁顯示＋背景完成離線下載 */
  let ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  let page = await ctx.newPage();
  let m0 = srv.log.length; let t0 = Date.now();
  await page.goto(srv.base + '#/'); await page.waitForSelector('.home-stats, .stats');
  const tHome = Date.now() - t0;
  await swReady(page);
  await idle(srv, 1500);
  const firstList = srv.log.slice(m0).map(e => ({ p: e.path.replace('/lab/', ''), s: e.status, b: e.bytes, inm: e.inm, sw: e.sw }));
  const dupPaths = (() => { const c = new Map(); srv.log.slice(m0).filter(e => e.status === 200).forEach(e => c.set(e.path, (c.get(e.path) || 0) + 1)); return [...c].filter(([, n]) => n > 1).map(([p, n]) => ({ p: p.replace('/lab/', ''), n })); })();
  S('first-visit', { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0), status200: srv.log.slice(m0).filter(e => e.status === 200).length, status304: srv.log.slice(m0).filter(e => e.status === 304).length, msHome: tHome, dupDownloads: dupPaths.length, dupList: dupPaths, list: firstList });

  /* 2. 再次開啟（同一裝置，已有離線快取）：關閉分頁後重新開啟 */
  await page.close();
  m0 = srv.log.length; page = await ctx.newPage(); t0 = Date.now();
  await page.goto(srv.base + '#/'); await page.waitForSelector('.home-stats, .stats');
  const tHome2 = Date.now() - t0;
  await idle(srv, 1500);
  S('repeat-visit', { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0), msHome: tHome2, list: srv.log.slice(m0).map(e => ({ p: e.path.replace('/lab/', ''), s: e.status, b: e.bytes })) });

  /* 3. 日常使用約 30 分鐘的操作路徑（字庫搜尋、單字卡、智慧複習、測驗、錯題、計畫、分析、單字本）；以操作路徑模擬，不是真的等 30 分鐘 */
  m0 = srv.log.length;
  const visit = async h => { await page.goto(srv.base + h); await page.waitForTimeout(900); };
  await visit('#/library'); await page.fill('input[type="search"]', 'abandon').catch(() => {}); await page.waitForTimeout(500);
  await visit('#/flashcards'); await visit('#/review'); await visit('#/quiz');
  // 實際開始一份「英翻中選擇題」測驗（會下載該題型題庫一次）
  const started = await page.evaluate(async () => {
    const bank = await import(new URL('js/quiz/bank.js', location.href).href);
    await bank.loadTypes(['meaning-choice', 'cloze-choice']);
    return bank.typeLoaded('meaning-choice');
  }).catch(() => false);
  await visit('#/my?tab=errors'); await visit('#/planner'); await visit('#/analytics'); await visit('#/my?tab=lists'); await visit('#/gsat'); await visit('#/settings');
  await visit('#/library'); await visit('#/');
  await idle(srv, 1500);
  S('daily-30min', { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0), quizTypesLoaded: started, list: srv.log.slice(m0).map(e => ({ p: e.path.replace('/lab/', ''), s: e.status, b: e.bytes })) });

  /* 3b. 同一天再次開啟測驗（題型已快取） */
  m0 = srv.log.length;
  await page.reload(); await page.waitForSelector('.home-stats, .stats');
  await page.evaluate(async () => { const bank = await import(new URL('js/quiz/bank.js', location.href).href); await bank.loadTypes(['meaning-choice']); });
  await idle(srv, 1200);
  S('quiz-again', { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0) });

  /* 4. 下載全部測驗題庫（選用，設定頁一次下載） */
  if (run('extras')) {
    m0 = srv.log.length;
    const ok = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); return new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); r.active.postMessage({ type: 'CACHE_EXTRA', only: null }, [ch.port2]); setTimeout(() => res(null), 120000); }); });
    await idle(srv, 1200);
    S('all-quiz-banks', { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0), ok: ok && ok.ok });
  }

  /* 5. 網站版本更新：(a) 只改版本號；(b) 一般程式更新（15 個 JS／CSS 檔有變更） */
  const updateOnce = async (version, touch) => {
    const dir = makeVariant(version, touch);
    srv.swap(dir);
    const mm = srv.log.length;
    const t = Date.now();
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); await r.update(); });
    for (let i = 0; i < 400; i++) { const w = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); return !!r.waiting; }); if (w) break; await page.waitForTimeout(250); }
    await idle(srv, 1200);
    const bytes = sum(srv.log, mm), n = reqs(srv.log, mm), ms = Date.now() - t;
    // 套用更新
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' }); });
    await page.waitForTimeout(1500);
    await page.goto(srv.base + '#/'); await page.reload(); await page.waitForSelector('.home-stats, .stats');
    const ver = await page.evaluate(async () => (await import(new URL('js/site.js', location.href).href)).SITE.version);
    return { bytes, requests: n, ms, after: ver, list: srv.log.slice(mm).map(e => ({ p: e.path.replace('/lab/', ''), s: e.status, b: e.bytes })) };
  };
  if (run('update')) {
    S('update-version-only', await updateOnce('9.9.1', []));
    const touch = ['js/app.js', 'js/ui.js', 'js/views/home.js', 'js/views/library.js', 'js/views/settings.js', 'js/views/quiz.js', 'js/views/review.js', 'js/backup.js', 'js/pwa.js', 'js/store.js', 'js/quiz/builder.js', 'js/planner/calc.js', 'js/analytics/metrics.js', 'css/app.css', 'css/quiz.css'];
    S('update-15-files', await updateOnce('9.9.2', touch));
    srv.swap(labDir);
  }
  await ctx.close();

  /* 6. 不支援／封鎖 Service Worker 的瀏覽器（例如部分私密模式）：第一次、10 分鐘內再開、超過快取期限後再開 */
  if (run('nosw')) {
    ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    page = await ctx.newPage();
    m0 = srv.log.length; t0 = Date.now();
    await page.goto(srv.base + '#/'); await page.waitForSelector('.home-stats, .stats'); await idle(srv, 1200);
    const a = { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0), msHome: Date.now() - t0 };
    m0 = srv.log.length;
    await page.reload(); await page.waitForSelector('.home-stats, .stats'); await idle(srv, 1200);
    const b = { bytes: sum(srv.log, m0), requests: reqs(srv.log, m0) };
    S('no-sw', { first: a, reload: b, note: 'reload 時 lexicon.json 以 no-cache 重新驗證（304），其他檔案在 10 分鐘內直接使用瀏覽器快取' });
    await ctx.close();
  }

  /* 7. 載入時間（模擬）：桌機不限速；手機＝CPU 4 倍降速＋4G（9 Mbps／RTT 60 ms）；舊手機＝CPU 6 倍降速＋慢速 3G（1.6 Mbps／RTT 300 ms） */
  if (run('timing')) {
    const profiles = [
      { k: 'desktop', cpu: 1, net: null, vp: { width: 1440, height: 900 } },
      { k: 'phone-4g', cpu: 4, net: { latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 }, vp: { width: 390, height: 844 } },
      { k: 'old-phone-3g', cpu: 6, net: { latency: 300, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 }, vp: { width: 360, height: 740 } },
    ];
    const timing = {};
    for (const pr of profiles) {
      const c = await browser.newContext({ viewport: pr.vp });
      const pg = await c.newPage();
      const cdp = await c.newCDPSession(pg);
      if (pr.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: pr.cpu });
      if (pr.net) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, ...pr.net }); }
      let t = Date.now();
      await pg.goto(srv.base + '#/'); await pg.waitForSelector('.home-stats, .stats', { timeout: 180000 });
      const first = Date.now() - t;
      let ready = null; try { ready = await swReady(pg, 240000) + first; } catch (e) { ready = null; }
      await pg.close();
      const pg2 = await c.newPage();
      const cdp2 = await c.newCDPSession(pg2);
      if (pr.cpu > 1) await cdp2.send('Emulation.setCPUThrottlingRate', { rate: pr.cpu });
      if (pr.net) { await cdp2.send('Network.enable'); await cdp2.send('Network.emulateNetworkConditions', { offline: false, ...pr.net }); }
      t = Date.now();
      await pg2.goto(srv.base + '#/'); await pg2.waitForSelector('.home-stats, .stats', { timeout: 180000 });
      const second = Date.now() - t;
      // 字庫搜尋與篩選回應時間
      t = Date.now();
      await pg2.goto(srv.base + '#/library'); await pg2.waitForSelector('.entry-word', { timeout: 120000 });
      const libOpen = Date.now() - t;
      const before = await pg2.textContent('.result-count');
      t = Date.now();
      await pg2.fill('input[type="search"]', 'take');
      await pg2.waitForFunction(b => { const el = document.querySelector('.result-count'); return el && el.textContent !== b; }, before, { timeout: 60000 });
      const search = Date.now() - t;
      timing[pr.k] = { firstHomeMs: first, offlineReadyMs: ready, repeatHomeMs: second, libraryOpenMs: libOpen, searchMs: search, cpu: pr.cpu, net: pr.net ? `${Math.round(pr.net.downloadThroughput * 8 / 1e5) / 10} Mbps／RTT ${pr.net.latency} ms` : '不限速' };
      console.log('timing', pr.k, JSON.stringify(timing[pr.k]));
      await c.close();
    }
    result.scenarios.timing = timing;
  }

  await browser.close();
  srv.close();
  const f = path.join(outDir, `transfer-${label}.json`);
  fs.writeFileSync(f, JSON.stringify(result, null, 2));
  console.log('static', JSON.stringify(Object.fromEntries(Object.entries(result.static).filter(([k]) => k !== 'notCached').map(([k, v]) => [k, { files: v.files, rawKB: KB(v.raw), gzipKB: KB(v.gzip) }]))));
  console.log('not cached (site files outside SW list):', result.static.notCached.join(', '));
  console.log('wrote', f);
})().catch(e => { console.error(e); process.exit(1); });
