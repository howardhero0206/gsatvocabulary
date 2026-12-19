/* ==========================================================================
   v8.3.1 端對端測試：個人設定 →「意見回饋」加入 Google 表單連結
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址，也不會真的連到 Google 表單
   （表單網址以 Playwright 攔截，回傳一個本機替代頁面）。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-3-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-3-1-out
   W07 會在 repo 根目錄建立暫存資料夾 _old831/lab（OLD_REF，預設 v8.3.0＝640f588），在同一個網域留下學習紀錄，
   再開啟新版，驗證紀錄完全沒有改變；結束時刪除。ONLY=W01,W04 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-3-1-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '640f588';   // v8.3.0
const OLD = `${origin}/_old831/lab/`;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const SITE_VERSION = (SITE_SRC.match(/version:\s*'([^']+)'/) || [])[1];
const FEEDBACK = (SITE_SRC.match(/feedbackUrl:\s*'([^']*)'/) || [])[1];
const EXPECTED_URL = 'https://forms.gle/LWhMEf1NcKW7ajgT8';   // Howard 於 2026-12-14 提供
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const BUILD = (/const BUILD = '([^']+)'/.exec(SW_SRC) || [])[1];
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const phone = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, ...extra });

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function noSpeechInit() { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { /* noop */ } }
function prepareOld() {
  const old = path.join(repo, '_old831');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
const ws = s => String(s || '').replace(/\s+/g, ' ').trim();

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
/* 在網站內用 store.js 留下一些學習紀錄（熟悉度、收藏、詞條收藏）與設定 */
async function seed(p) {
  return p.evaluate(async () => {
    const S = await import(new URL('js/store.js', location.href).href);
    const D = await import(new URL('js/data.js', location.href).href);
    const d = D.getData();
    const es = d.entries.slice(0, 6);
    const ops = [];
    es.forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 2 === 0 })));
    ops.push({ kind: 'entry', id: es[0].entryId, fav: true });
    const n = S.change(ops, 'v8.3.1 測試資料');
    await S.whenSaved();
    const st = S.getStatus();
    if (st.error || ops.some(o => !o.id)) throw new Error('測試資料寫入失敗：' + (st.error || 'ID 缺漏'));
    return { n, senses: ops.filter(o => o.kind === 'sense').map(o => o.id), levels: ops.filter(o => o.kind === 'sense').map(o => o.level) };
  });
}
/* WCAG 對比度 */
function contrastOf(sel) {
  const el = document.querySelector(sel); if (!el) return null;
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(x => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const L = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  let bg = null, n = el;
  while (n && n.nodeType === 1) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) { bg = c; break; } n = n.parentElement; }
  bg = bg || { r: 255, g: 255, b: 255 };
  const fg = parse(getComputedStyle(el).color);
  const a = L(fg), b = L(bg);
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
}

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
  async function newCtx(opts, tag) {
    const c = await browser.newContext(opts);
    await c.addInitScript(noSpeechInit);
    /* 不連到真正的 Google 表單：攔截表單網址，回傳本機替代頁面 */
    await c.route(/^https:\/\/(forms\.gle|docs\.google\.com)\//, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>form stub</title><p>stub</p>' }));
    const p = await c.newPage(); watch(p, tag);
    return { c, p };
  }
  async function boot(p, url) {
    await p.goto(url);
    await p.waitForFunction(() => window.__gsatBooted === true || window.__gsatBooted === 'error', null, { timeout: 30000 });
    return p.evaluate(() => window.__gsatBooted);
  }
  async function goFeedback(p, site = base) {
    await p.goto(site + '#/'); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
    await p.goto(site + '#/settings?section=feedback'); await p.waitForSelector('[data-section="feedback"]', { timeout: 20000 });
    await p.waitForTimeout(300);
  }
  const SEL = '[data-section="feedback"] a[href^="http"]';

  try {
    /* ============================================================ W01 */
    await step('W01', '意見回饋', 'site.js 的表單網址是 Howard 提供的網址；設定頁「意見回饋」只有一個表單連結（開啟表單），target=_blank、rel 含 noopener noreferrer；不再顯示「尚未開放」；用字為「妳」', async () => {
      const { c, p } = await newCtx(DESK, 'W01');
      await goFeedback(p);
      const links = await p.$$eval(SEL, a => a.map(x => ({ href: x.getAttribute('href'), target: x.target, rel: x.rel, text: x.textContent.trim(), aria: x.getAttribute('aria-label'), vis: !!x.getClientRects().length })));
      const text = ws(await p.textContent('[data-section="feedback"]'));
      await p.locator('[data-section="feedback"]').screenshot({ path: path.join(shots, 'desktop-feedback.png') });
      await c.close();
      const l = links[0] || {};
      const ok = FEEDBACK === EXPECTED_URL && links.length === 1 && l.href === EXPECTED_URL && l.target === '_blank' && /\bnoopener\b/.test(l.rel) && /\bnoreferrer\b/.test(l.rel)
        && l.text === '開啟表單' && /意見回饋表單/.test(l.aria || '') && l.vis && !/尚未開放/.test(text) && /填寫意見回饋/.test(text) && /新分頁開啟/.test(text) && /妳/.test(text) && !/[你您]/.test(text) && /貼到意見回饋表單/.test(text);
      return { ok, detail: `site.js ${FEEDBACK}；連結 ${links.length} 個：${l.href} target=${l.target} rel=${l.rel} 文字「${l.text}」aria「${l.aria}」；說明「${text.slice(0, 80)}…」` };
    });

    /* ============================================================ W02 */
    await step('W02', '意見回饋', '按「開啟表單」：在新分頁開啟表單網址、新分頁拿不到原網頁（window.opener 為 null）、原分頁仍停在設定頁', async () => {
      const { c, p } = await newCtx(DESK, 'W02');
      await goFeedback(p);
      const before = p.url();
      const [pop] = await Promise.all([c.waitForEvent('page', { timeout: 15000 }), p.click(SEL)]);
      await pop.waitForLoadState('domcontentloaded');
      const popUrl = pop.url();
      const opener = await pop.evaluate(() => window.opener === null);
      const pages = c.pages().length;
      await pop.close();
      await p.waitForTimeout(300);
      const after = p.url();
      const still = await p.$('[data-section="feedback"] [data-act="diag"]');
      await c.close();
      const ok = popUrl === EXPECTED_URL && opener && pages === 2 && before === after && /#\/settings\?section=feedback$/.test(after) && !!still;
      return { ok, detail: `新分頁 ${popUrl}；opener 為 null ${opener}；分頁數 ${pages}；原分頁 ${after.replace(origin, '')}` };
    });

    /* ============================================================ W03 */
    await step('W03', '學習紀錄', '開啟表單、產生問題回報資訊、開啟「關於本站」的意見回饋連結前後，IndexedDB 全部資料與 localStorage 本站鍵完全相同（學習紀錄不受影響）', async () => {
      const { c, p } = await newCtx(DESK, 'W03');
      await boot(p, base + '#/');
      const sd = await seed(p);
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true);
      await p.waitForTimeout(800);
      const a = await p.evaluate(dumpAll);
      await goFeedback(p);
      const [pop] = await Promise.all([c.waitForEvent('page'), p.click(SEL)]); await pop.waitForLoadState('domcontentloaded'); await pop.close();
      await p.check('[data-diag="device"]'); await p.check('[data-diag="counts"]');
      await p.click('[data-act="diag"]');
      await p.waitForSelector('.diag-text', { timeout: 10000 });
      const diag = await p.$eval('.diag-text', t => t.value);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.goto(base + '#/settings?section=about'); await p.waitForSelector('[data-section="about"]');
      const aboutLink = await p.$(`[data-section="about"] a[href="${EXPECTED_URL}"]`);
      if (aboutLink) { const [pop2] = await Promise.all([c.waitForEvent('page'), aboutLink.click()]); await pop2.waitForLoadState('domcontentloaded'); await pop2.close(); }
      await p.waitForTimeout(800);
      const b = await p.evaluate(dumpAll);
      await c.close();
      const ja = JSON.stringify(a), jb = JSON.stringify(b);
      const nSense = (a.idb.senseStates || []).length;
      const leak = sd.senses.filter(id => diag.includes(id));
      const ok = sd.n > 0 && nSense >= 10 && ja === jb && !!aboutLink && !leak.length && diag.includes(`v${SITE_VERSION}`); // v8.3.2：版本改讀 site.js
      return { ok, detail: `寫入 ${sd.n} 筆；senseStates ${nSense} 筆；IndexedDB ${Object.keys(a.idb).length} 個 store、localStorage ${Object.keys(a.ls).length} 個鍵；前後相同 ${ja === jb}；關於本站連結 ${!!aboutLink}；問題回報資訊含字義 ID ${leak.length}` };
    });

    /* ============================================================ W04 */
    await step('W04', '手機版', '手機 320／375／430px 與平板 768px × 淺色／深色：按鈕完整顯示、不換行、高度與設定頁其他按鈕相同、文字對比 ≥4.5、頁面沒有水平捲動', async () => {
      const fails = [], info = [];
      for (const scheme of ['light', 'dark']) for (const [w, h] of [[320, 568], [375, 667], [430, 932], [768, 1024]]) {
        const { c, p } = await newCtx(phone(w, h, { colorScheme: scheme, deviceScaleFactor: 2 }), `W04-${w}`);
        await goFeedback(p);
        await p.locator(SEL).scrollIntoViewIfNeeded();
        const m = await p.evaluate(sel => {
          const a = document.querySelector(sel); const r = a.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(a);
          /* v8.3.2：垂直位置相差超過 4px 才算另一行（按鈕位在非整數像素時，圖示與文字的 top 四捨五入可能差 1px） */
          const tops = [...rg.getClientRects()].filter(x => x.width > 0).map(x => x.top).sort((x, y) => x - y);
          const lines = tops.reduce((n, t, i) => n + (i && t - tops[i - 1] > 4 ? 1 : 0), tops.length ? 1 : 0);
          const ref = document.querySelector('[data-section="feedback"] [data-act="diag"]');
          return { l: r.left, r: r.right, h: Math.round(r.height), refH: ref ? Math.round(ref.getBoundingClientRect().height) : null, vw: innerWidth, docW: document.documentElement.scrollWidth, lines, theme: document.documentElement.dataset.theme || getComputedStyle(document.documentElement).colorScheme };
        }, SEL);
        const cr = await p.evaluate(contrastOf, SEL);
        const f = [];
        if (m.l < 0 || m.r > m.vw) f.push(`超出畫面 ${Math.round(m.l)}～${Math.round(m.r)}`);
        if (m.h < 28 || m.h !== m.refH) f.push(`高度 ${m.h}（其他按鈕 ${m.refH}）`);
        if (m.lines > 1) f.push('按鈕文字換行');
        if (m.docW > m.vw) f.push(`水平捲動 ${m.docW}`);
        if (!cr || cr < 4.5) f.push(`對比 ${cr}`);
        if (f.length) fails.push(`${scheme} ${w}: ${f.join('；')}`);
        info.push(`${scheme[0]}${w}:${m.h}px/${cr}`);
        if (w !== 430) await p.locator('[data-section="feedback"]').screenshot({ path: path.join(shots, `${w >= 768 ? 'tablet' : 'phone'}${w}-${scheme}-feedback.png`) });
        await c.close();
      }
      return { ok: !fails.length, detail: fails.length ? fails.join(' | ') : '按鈕高度／對比 ' + info.join('、') };
    });

    /* ============================================================ W05 */
    await step('W05', '意見回饋', '鍵盤操作：Tab 可以移到「開啟表單」，焦點外框可見，按 Enter 在新分頁開啟表單', async () => {
      const { c, p } = await newCtx(DESK, 'W05');
      await goFeedback(p);
      let found = false;
      await p.focus('#h-feedback');
      for (let i = 0; i < 10 && !found; i++) { await p.keyboard.press('Tab'); found = await p.evaluate(u => document.activeElement && document.activeElement.getAttribute('href') === u, EXPECTED_URL); }
      const ring = found ? await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none'; }) : false;
      let popUrl = '';
      if (found) { const [pop] = await Promise.all([c.waitForEvent('page', { timeout: 15000 }), p.keyboard.press('Enter')]); await pop.waitForLoadState('domcontentloaded'); popUrl = pop.url(); await pop.close(); }
      await c.close();
      return { ok: found && ring && popUrl === EXPECTED_URL, detail: `Tab 到達 ${found}；焦點外框 ${ring}；Enter 開啟 ${popUrl}` };
    });

    /* ============================================================ W06 */
    await step('W06', '版本與離線', `頁尾 v${SITE_VERSION}、版本更新紀錄最新為 ${SITE_VERSION}（意見回饋表單）、離線快取 gsat-vocab-lab-${SITE_VERSION}-${BUILD}；離線時設定頁仍正常顯示表單連結`, async () => {
      const { c, p } = await newCtx(DESK, 'W06');
      await boot(p, base + '#/');
      const foot = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=changelog'); await p.waitForSelector('[data-section="changelog"]'); await p.waitForTimeout(600);
      const cl = ws(await p.textContent('[data-section="changelog"]'));
      await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
      let keys = [];
      for (let i = 0; i < 60; i++) { keys = await p.evaluate(async () => (await caches.keys())); if (keys.some(k => k.startsWith('gsat-vocab-lab-') && !/tmp|partial/.test(k))) break; await p.waitForTimeout(1000); }
      const want = `gsat-vocab-lab-${SITE_VERSION}-${BUILD}`;
      const hasCore = await p.evaluate(async k => { const c = await caches.open(k); return !!(await c.match(new URL('js/site.js', location.href).href)) && !!(await c.match(new URL('js/views/settings.js', location.href).href)); }, want);
      await c.setOffline(true);
      await p.goto(base + '#/settings?section=feedback'); await p.reload();
      await p.waitForSelector('[data-section="feedback"]', { timeout: 20000 });
      const offLink = await p.$eval(SEL, a => a.getAttribute('href')).catch(() => '');
      await c.setOffline(false);
      await c.close();
      const i831 = cl.indexOf(SITE_VERSION), i830 = cl.indexOf('8.3.0');
      const ok = foot === `v${SITE_VERSION}` && i831 >= 0 && (i830 < 0 || i831 < i830) && /意見回饋表單/.test(cl) && keys.includes(want) && hasCore && offLink === EXPECTED_URL;
      return { ok, detail: `頁尾 ${foot}；更新紀錄 ${SITE_VERSION} 在 8.3.0 之前 ${i831 >= 0 && i831 < i830}；快取 ${keys.join(',')}（含 site.js、settings.js ${hasCore}）；離線時連結 ${offLink || '無'}` };
    });

    /* ============================================================ W07 */
    await step('W07', '學習紀錄', `從 v8.3.0（${OLD_REF}）更新：同網域舊版留下的熟悉度、收藏、設定在新版開啟後完全相同（IndexedDB 全部資料與 localStorage 本站鍵逐筆比對）`, async () => {
      const { c, p } = await newCtx(DESK, 'W07');
      const b0 = await boot(p, OLD + '#/');
      const v0 = ws(await p.textContent('.footer-ver'));
      const sd = await seed(p);
      await p.evaluate(() => { const k = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.theme = 'dark'; s.fontScale = 'lg'; localStorage.setItem(k, JSON.stringify(s)); });
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true); await p.waitForTimeout(800);
      let a = await p.evaluate(dumpAll);
      const b1 = await boot(p, base + '#/');
      await p.waitForTimeout(1200);
      const v1 = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=feedback'); await p.waitForSelector(SEL);
      await p.waitForTimeout(600);
      let b = await p.evaluate(dumpAll);
      const lv = await p.evaluate(async ids => { const S = await import(new URL('js/store.js', location.href).href); return ids.map(id => S.getSenseLevel(id)); }, sd.senses);
      await c.close();
      /* v8.8.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [a, b, stripped] = DC.stripCanonUpgrade(a, b);
      /* 只有本站畫面狀態類的鍵（最後瀏覽頁面）可能因開啟頁面而更新，其餘必須完全相同 */
      const VOLATILE = ['gsatVocabLab.lastView.v1'];
      const diffs = [];
      for (const n of new Set([...Object.keys(a.idb), ...Object.keys(b.idb)])) if (JSON.stringify(a.idb[n]) !== JSON.stringify(b.idb[n])) diffs.push('IDB ' + n);
      for (const k of new Set([...Object.keys(a.ls), ...Object.keys(b.ls)])) if (!VOLATILE.includes(k) && a.ls[k] !== b.ls[k]) diffs.push('LS ' + k);
      const nSense = (b.idb.senseStates || []).length;
      const ok = b0 === true && b1 === true && v0 === 'v8.3.0' && v1 === `v${SITE_VERSION}` && sd.n > 0 && nSense >= 10 && !diffs.length && JSON.stringify(lv) === JSON.stringify(sd.levels);
      return { ok, detail: `${v0} → ${v1}；寫入 ${sd.n} 筆；senseStates ${nSense} 筆；不同的項目 ${diffs.length ? diffs.join('、') : '無'}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；新版讀到的熟悉度 ${lv.join(',')}（寫入 ${sd.levels.join(',')}）` };
    });

    /* ============================================================ W08 */
    await step('W08', '錯誤', '以上所有頁面沒有 JavaScript 錯誤；網站本身沒有連到外部網址（只有按下按鈕開啟的表單分頁）', async () => {
      const ext = external.filter(u => !u.includes(EXPECTED_URL));
      return { ok: !errors.length && !ext.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；其他外部請求 ${ext.length}${ext.length ? '：' + ext.slice(0, 3).join(' | ') : ''}` };
    });
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'e2e-v8-3-1-results.json'), JSON.stringify({ version: SITE_VERSION, build: BUILD, at: new Date().toISOString(), results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
