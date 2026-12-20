/* ==========================================================================
   v8.7.1 端對端測試：列印講義表格（考前重點清單、精簡單字表）的單字欄寬、單字不拆行、年度數與熟悉度欄
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-7-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-7-1-out
   預期值不使用網站程式：年度數由 lexicon.json 的 sources 年度計算；最長單字由 lexicon.json 的詞條（片語拆成單字）計算，
   再在頁面上用與講義單字相同的樣式量寬度。v8.7.0 的版面直接開啟舊版網站（OLD_REF，預設 0f70ed1）比對。
   會在 repo 根目錄建立暫存資料夾 _old871/lab（舊版網站），結束時刪除。ONLY=L01,L02 只跑部分項目。
   截圖輸出到 <out>/shots，A4 PDF 樣張輸出到 <out>/pdf。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-7-1-out';
const shots = path.join(out, 'shots');
const pdfDir = path.join(out, 'pdf');
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(pdfDir, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '0f70ed1';   // v8.7.0
const OLD = `${origin}/_old871/lab/`;
/* v8.8.0 起：學習單位對照（data/canonical-senses.json）與舊版不同時（feature 用法整併），L06 讓新版程式改載入舊版的對照檔，
   確認版面修改沒有改變內容；目前資料只允許人工確認詞條（feature）那一列不同 */
const CANON_NOW = JSON.parse(fs.readFileSync(path.join(labDir, 'data/canonical-senses.json'), 'utf8'));
const CANON_OLD_TXT = execFileSync('git', ['show', `${OLD_REF}:lab/data/canonical-senses.json`], { cwd: repo, maxBuffer: 1 << 30 }).toString();
const CANON_CHANGED = JSON.parse(CANON_OLD_TXT).mapHash !== CANON_NOW.mapHash;
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
const yearsOf = e => [...new Set(e.sources.map(s => s.year))];
const YEARS = new Map(E.map(e => [e.headword, yearsOf(e).length]));
const CURATED_WORDS = new Set(Object.keys(CANON_NOW.curatedEntries || {}).map(id => (E.find(e => e.entryId === id) || {}).headword).filter(Boolean));
/* 全字庫的單字（片語拆開）依字母數排序，取前 12 個作為「最長單字」候選，在頁面上量實際寬度 */
const TOKENS = [...new Set(E.flatMap(e => e.headword.split(/\s+/)).filter(Boolean))].sort((a, b) => (b.length - a.length) || (a < b ? -1 : 1));
const CANDS = TOKENS.slice(0, 12);
const PHRASES = E.filter(e => /\s/.test(e.headword)).length;
const LEVEL_LABELS = ['尚未學習', '不熟悉', '模糊印象', '大致熟悉', '已熟練'];
const A4_CONTENT_PX = Math.round(186 / 25.4 * 96);   // A4 寬 210mm − 左右邊界各 12mm（@page）＝ 186mm

const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const PHONE = { ...devices['iPhone 13'] };
const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; const loc = m.find(x => /locator\(|waiting for/.test(x)); rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : '')); }
}
function prepareOld() {
  const old = path.join(repo, '_old871');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
/* 本站全部學習紀錄：IndexedDB 每個 store 的全部資料＋本站 localStorage 鍵 */
function dumpAll() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const d = r.result; const names = [...d.objectStoreNames]; const outp = { idb: {}, ls: {} };
      const finish = () => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gsatVocabLab.')) outp.ls[k] = localStorage.getItem(k); } res(outp); };
      if (!names.length) { d.close(); finish(); return; }
      const tx = d.transaction(names, 'readonly'); let left = names.length;
      names.forEach(n => {
        const keys = tx.objectStore(n).getAllKeys(); const vals = tx.objectStore(n).getAll();
        vals.onsuccess = () => { outp.idb[n] = vals.result.map((v, i) => [keys.result ? keys.result[i] : i, v]); if (--left === 0) { d.close(); finish(); } };
      });
    };
  });
}
/* 講義表格量測（新舊版共用，不依賴 v8.7.1 新增的 class）：
   - 單字是否被拆開：把每個單字（空格分隔）各自用 Range 量，跨兩行以上就算拆開
   - 年度數、熟悉度：考前重點清單每列倒數第 2、第 1 格 */
function measureSheet(exam) {
  const tops = rects => new Set([...rects].filter(x => x.width > 0.5).map(x => Math.round(x.top))).size;
  const linesOf = el => { const r = document.createRange(); r.selectNodeContents(el); return tops(r.getClientRects()); };
  const sheet = document.querySelector('.pr-sheet');
  const tables = [...sheet.querySelectorAll('.pr-table')];
  const rows = [...sheet.querySelectorAll('.pr-table tbody tr')];
  const split = [];
  let phraseMulti = 0;
  rows.forEach(tr => {
    const td = tr.querySelector('td.pr-w'); if (!td) return;
    const text = td.textContent;
    const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
    const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
    // 以字元位置找出每個單字的起訖（可能跨 span）
    const toks = []; const re = /\S+/g; let m; while ((m = re.exec(text))) toks.push([m.index, m.index + m[0].length, m[0]]);
    const locate = pos => { let acc = 0; for (const t of nodes) { if (pos <= acc + t.length) return [t, pos - acc]; acc += t.length; } const last = nodes[nodes.length - 1]; return [last, last.length]; };
    toks.forEach(([s, e2, w]) => { const r = document.createRange(); const a = locate(s), b = locate(e2); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); if (tops(r.getClientRects()) > 1) split.push(w); });
    if (toks.length > 1 && linesOf(td) > 1) phraseMulti++;
  });
  const headWrap = [...sheet.querySelectorAll('.pr-table thead th')].filter(th => linesOf(th) > 1).map(th => th.textContent.trim());
  const yrs = [], lvls = []; let yrWrap = 0, lvWrap = 0;
  if (exam) rows.forEach(tr => {
    const c = tr.cells; const y = c[c.length - 2], l = c[c.length - 1];
    yrs.push([tr.querySelector('td.pr-w') ? tr.querySelector('td.pr-w').textContent : '', y.textContent.trim()]); lvls.push(l.textContent.trim());
    if (linesOf(y) > 1) yrWrap++; if (linesOf(l) > 1) lvWrap++;
  });
  const sr = sheet.getBoundingClientRect();
  const wCols = tables.map(t => { const th = t.querySelector('thead th:nth-child(2)'); return th ? Math.round(th.getBoundingClientRect().width * 10) / 10 : null; });
  const th = sheet.querySelector('th.pr-c-w');
  return {
    tables: tables.length, heads: tables.filter(t => t.tHead).length, rows: rows.length,
    split: split.length, splitSample: [...new Set(split)].slice(0, 6), phraseMulti,
    headWrap: [...new Set(headWrap)], yrs, lvls, yrWrap, lvWrap,
    wCols: [...new Set(wCols)], dataW: th ? th.dataset.w : null,
    overflow: Math.max(0, ...tables.map(t => Math.round(t.getBoundingClientRect().right - sr.right))),
    rowText: rows.map(tr => tr.textContent.replace(/\s+/g, ' ').trim()),
  };
}
/* 用與講義單字相同的樣式（.pr-w、粗體襯線）量候選單字的寬度，找出最寬的一個 */
function widestIn(cands) {
  const sheet = document.querySelector('.pr-sheet');
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0';
  sheet.appendChild(box);
  const ws = cands.map(w => { const s = document.createElement('span'); s.className = 'pr-w'; s.lang = 'en'; s.textContent = w; box.appendChild(s); const r = s.getBoundingClientRect().width; box.removeChild(s); return [w, r]; });
  box.remove();
  ws.sort((a, b) => b[1] - a[1]);
  return ws[0];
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
  async function fresh(opts, tag, { theme = null, site = base, canonData = null } = {}) {
    const c = await browser.newContext({ ...opts, ...(theme ? { colorScheme: theme } : {}), ...(canonData ? { serviceWorkers: 'block' } : {}) });
    if (canonData) {
      /* 以指定內容取代 data/canonical-senses.json；擋住離線快取時 Playwright 的 register() 會回傳 undefined，改成「註冊失敗」讓網站照既有流程略過 */
      await c.route(/\/data\/canonical-senses\.json(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'application/json', body: canonData }));
      await c.addInitScript(() => { try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('service worker blocked in test')); } catch (e) { /* noop */ } });
    }
    const p = await c.newPage(); watch(p, tag);
    await p.goto(site + '#/');
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
    return { c, p };
  }
  async function printPage(p, site = base) {
    await p.goto(site + '#/tools?tab=print'); await p.waitForSelector('#pr-format'); await p.waitForTimeout(200);
  }
  async function setOpts(p, { src, format, font = 'md', pp = '0', cols = '1' }) {
    await p.selectOption('#pr-src', src); await p.waitForTimeout(250);
    await p.selectOption('#pr-format', format); await p.waitForTimeout(250);
    await p.selectOption('#pr-font', font); await p.waitForTimeout(150);
    await p.selectOption('#pr-pp', pp); await p.waitForTimeout(150);
    await p.selectOption('#pr-cols', cols); await p.waitForTimeout(300);
  }
  /* 切換成列印版面（與按「列印」相同：body.pr-printing＋print 媒體），寬度設為 A4 內容寬度後量測 */
  async function asPrint(p, fn) {
    const vp = p.viewportSize();
    await p.evaluate(() => document.body.classList.add('pr-printing')); await p.emulateMedia({ media: 'print' });
    await p.setViewportSize({ width: A4_CONTENT_PX, height: 1000 }); await p.waitForTimeout(250);
    try { return await fn(); }
    finally { await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('pr-printing')); await p.setViewportSize(vp); await p.waitForTimeout(150); }
  }
  async function pdfPages(p, file) {
    await p.evaluate(() => document.body.classList.add('pr-printing')); await p.emulateMedia({ media: 'print' });
    await p.pdf({ path: file, format: 'A4', preferCSSPageSize: true });
    await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('pr-printing'));
    const raw = fs.readFileSync(file, 'latin1');
    const box = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(raw);
    return { pages: (raw.match(/\/Type\s*\/Page[^s]/g) || []).length, a4: !!box && Math.abs(Number(box[1]) - 595.3) < 3 && Math.abs(Number(box[2]) - 841.9) < 3 };
  }
  const OPT = { src: 'poly', format: 'exam' };

  try {
    /* ============================================================ L01 */
    await step('L01', 'Howard 回報', '重現截圖（多義字・考前重點清單・A4）：v8.7.0 單字被拆成好幾行、年度數／熟悉度直排；v8.7.1 單字都不拆開、標題與年度數／熟悉度都是一行，頁數減少', async () => {
      const o = await fresh(DESK, 'L01-old', { site: OLD }); await printPage(o.p, OLD); await setOpts(o.p, OPT);
      const before = await asPrint(o.p, () => o.p.evaluate(measureSheet, true));
      const pb = await pdfPages(o.p, path.join(pdfDir, 'L01-v8.7.0-poly-exam.pdf'));
      await o.c.close();
      const n = await fresh(DESK, 'L01-new'); await printPage(n.p); await setOpts(n.p, OPT);
      const after = await asPrint(n.p, () => n.p.evaluate(measureSheet, true));
      const pa = await pdfPages(n.p, path.join(pdfDir, 'L01-v8.7.1-poly-exam.pdf'));
      await n.c.close();
      const ok = before.split > 0 && after.split === 0 && after.headWrap.length === 0 && after.yrWrap === 0 && after.lvWrap === 0
        && after.rows === before.rows && pa.a4 && pb.a4 && pa.pages < pb.pages;
      return { ok, detail: `v8.7.0：${before.rows} 列中 ${before.split} 個單字被拆開（例：${before.splitSample.slice(0, 3).join('、')}）、直排標題 ${before.headWrap.join('／') || '無'}、年度數多行 ${before.yrWrap}、熟悉度多行 ${before.lvWrap}、PDF ${pb.pages} 頁｜v8.7.1：拆開 ${after.split}、多行標題 ${after.headWrap.length}、年度數多行 ${after.yrWrap}、熟悉度多行 ${after.lvWrap}、PDF ${pa.pages} 頁` };
    });

    /* ============================================================ L02 */
    await step('L02', '欄寬', '單字欄寬＝全字庫最長的單字：data-w 是量出來最寬的單字，欄寬剛好容納它（含左右內距），不因清單內容改變', async () => {
      const { c, p } = await fresh(DESK, 'L02'); await printPage(p);
      const det = []; let ok = true;
      for (const [src, format] of [['poly', 'exam'], ['highfreq', 'exam'], ['all', 'compact'], ['smart:fav', 'compact']]) {
        await setOpts(p, { src, format });
        const r = await asPrint(p, async () => {
          const m = await p.evaluate(measureSheet, false);
          const [w, px] = await p.evaluate(widestIn, CANDS);
          const col = await p.evaluate(() => { const th = document.querySelector('.pr-sheet th.pr-c-w'); return th ? th.getBoundingClientRect().width : null; });
          return { m, w, px, col };
        });
        const good = r.m.dataW === r.w && r.col != null && r.col >= r.px + 10 - 0.5 && r.col <= r.px + 10 + 1.5 && r.m.wCols.length === 1;
        if (!good) ok = false;
        det.push(`${src}/${format}${r.m.rows ? '' : '（清單為空，只檢查表頭）'}：最長單字 ${r.w}（${r.px.toFixed(1)}px）、data-w ${r.m.dataW}、欄寬 ${r.col && r.col.toFixed(1)}px`);
      }
      await c.close();
      return { ok, detail: `候選 ${CANDS.slice(0, 4).join('、')}…；` + det.join('；') };
    });

    /* ============================================================ L03 */
    await step('L03', '不拆字', `全部字庫 868 詞條（含 ${PHRASES} 個片語）× 考前重點清單／精簡單字表 × 字體小／標準／大：沒有任何單字被拆開，片語只在字與字之間換行，表格不超出紙張`, async () => {
      const { c, p } = await fresh(DESK, 'L03'); await printPage(p);
      const det = []; let ok = true;
      for (const format of ['exam', 'compact']) for (const font of ['sm', 'md', 'lg']) {
        await setOpts(p, { src: 'all', format, font });
        const m = await asPrint(p, () => p.evaluate(measureSheet, format === 'exam'));
        const good = m.rows === E.length && m.split === 0 && m.headWrap.length === 0 && m.overflow <= 0 && m.wCols.length === 1 && (format !== 'exam' || (m.yrWrap === 0 && m.lvWrap === 0));
        if (!good) ok = false;
        det.push(`${format}/${font}：${m.rows} 列、拆開 ${m.split}${m.split ? '（' + m.splitSample.join('、') + '）' : ''}、片語換行 ${m.phraseMulti}、欄寬 ${m.wCols.join('/')}px、超出 ${m.overflow}`);
      }
      await c.close();
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ L04 */
    await step('L04', '年度數', '年度數＝該單字出現在幾個學測年度（由 lexicon.json 的 sources 計算），全部字庫、多義字、高頻字逐列相同；熟悉度文字正確', async () => {
      const { c, p } = await fresh(DESK, 'L04'); await printPage(p);
      const det = []; let ok = true;
      for (const src of ['all', 'poly', 'highfreq']) {
        await setOpts(p, { src, format: 'exam' });
        const m = await p.evaluate(measureSheet, true);
        const bad = m.yrs.filter(([w, y]) => YEARS.get(w) !== Number(y));
        const dist = {}; m.yrs.forEach(([, y]) => { dist[y] = (dist[y] || 0) + 1; });
        const lvOk = m.lvls.every(l => LEVEL_LABELS.includes(l));
        if (bad.length || !lvOk || !m.yrs.length) ok = false;
        det.push(`${src} ${m.yrs.length} 列：不符 ${bad.length}${bad.length ? '（' + bad.slice(0, 3).map(x => x.join('=')).join('、') + '）' : ''}、分布 ${Object.entries(dist).map(([k, v]) => `${k} 個年度 ${v}`).join('／')}、熟悉度文字正確 ${lvOk}`);
      }
      await c.close();
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ L05 */
    await step('L05', '分頁', '每頁數量 20：每一段表格都有表頭、單字欄寬全部相同、分頁數正確；PDF 為 A4', async () => {
      const { c, p } = await fresh(DESK, 'L05'); await printPage(p);
      const det = []; let ok = true;
      for (const format of ['exam', 'compact']) {
        await setOpts(p, { src: 'all', format, pp: '20' });
        const m = await asPrint(p, () => p.evaluate(measureSheet, format === 'exam'));
        const breaks = await p.$$eval('.pr-sheet .pr-break', a => a.length);
        const pdf = await pdfPages(p, path.join(pdfDir, `L05-all-${format}-20.pdf`));
        const want = Math.ceil(E.length / 20);
        const good = m.tables === want && m.heads === want && m.wCols.length === 1 && breaks === want - 1 && m.split === 0 && pdf.a4 && pdf.pages >= want;
        if (!good) ok = false;
        det.push(`${format}：${m.tables} 段表格（預期 ${want}）、有表頭 ${m.heads}、單字欄寬 ${m.wCols.join('/')}px、分頁 ${breaks}、PDF ${pdf.pages} 頁`);
      }
      await c.close();
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ L06 */
    await step('L06', '內容不變', '與 v8.7.0 比對：表格版型每一列的文字完全相同；其他 8 種版型的講義 HTML 完全相同（只改版面，不改內容）（v8.8.0 起：新版程式載入 v8.7.0 的學習單位對照時逐字相同；目前資料只有 feature 那一列不同）', async () => {
      const o = await fresh(DESK, 'L06-old', { site: OLD }); await printPage(o.p, OLD);
      const n = await fresh(DESK, 'L06-new', { canonData: CANON_CHANGED ? CANON_OLD_TXT : null }); await printPage(n.p);
      const cur = CANON_CHANGED ? await fresh(DESK, 'L06-cur') : null; if (cur) await printPage(cur.p);
      const curDiff = [];
      const det = []; let ok = true;
      const fmts = await n.p.$$eval('#pr-format option', a => a.map(x => x.value));
      for (const src of ['poly', 'all', 'highfreq']) for (const format of ['exam', 'compact']) {
        await setOpts(o.p, { src, format }); await setOpts(n.p, { src, format });
        const a = await o.p.evaluate(measureSheet, false), b = await n.p.evaluate(measureSheet, false);
        const same = a.rowText.length === b.rowText.length && a.rowText.every((t, i) => t === b.rowText[i]);
        if (!same || !a.rowText.length) ok = false;
        det.push(`${src}/${format} ${b.rowText.length} 列${same ? '相同' : '不同'}`);
        if (cur) {
          await setOpts(cur.p, { src, format });
          const c2 = await cur.p.evaluate(measureSheet, false);
          const bad = c2.rowText.length !== a.rowText.length ? ['列數'] : a.rowText.map((t, i) => (t === c2.rowText[i] ? null : c2.rowText[i])).filter(Boolean).filter(t => ![...CURATED_WORDS].some(w => new RegExp(`^(□|\\d+)\\s?${w}`).test(t)));
          const nDiff = a.rowText.filter((t, i) => t !== c2.rowText[i]).length;
          if (bad.length) { ok = false; curDiff.push(`${src}/${format} 預期以外 ${bad.length} 列`); } else curDiff.push(`${src}/${format} ${nDiff} 列（feature）`);
        }
      }
      const others = fmts.filter(f => !['exam', 'compact'].includes(f));
      const diff = [];
      for (const format of others) {
        await setOpts(o.p, { src: 'highfreq', format }); await setOpts(n.p, { src: 'highfreq', format });
        const a = await o.p.$eval('.pr-sheet', s => s.outerHTML), b = await n.p.$eval('.pr-sheet', s => s.outerHTML);
        if (a !== b) diff.push(format);
      }
      if (diff.length || others.length !== 8) ok = false;
      await o.c.close(); await n.c.close(); if (cur) await cur.c.close();
      return { ok, detail: `${CANON_CHANGED ? '（新版程式載入 v8.7.0 的對照）' : ''}${det.join('、')}；其他 ${others.length} 種版型 HTML ${diff.length ? '不同：' + diff.join('、') : '全部相同'}${curDiff.length ? `；目前資料與 v8.7.0 不同的列：${curDiff.join('、')}` : ''}` };
    });

    /* ============================================================ L07 */
    await step('L07', '手機預覽', '手機（iPhone 13、320px）預覽：表格完整留在白色紙張內，中文意思欄不會被擠成一字一行，只有預覽區可左右捲動、整頁沒有水平捲動', async () => {
      const det = []; let ok = true;
      for (const [tag, dev] of [['iphone13', PHONE], ['320', { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
        const { c, p } = await fresh(dev, 'L07-' + tag); await printPage(p); await setOpts(p, OPT);
        await p.evaluate(() => document.querySelector('.pr-preview').scrollIntoView());
        await p.waitForTimeout(200);
        await p.screenshot({ path: path.join(shots, `L07-${tag}.png`) });
        const r = await p.evaluate(() => {
          const pv = document.querySelector('.pr-preview'), s = document.querySelector('.pr-sheet'), t = s.querySelector('.pr-table');
          const zh = s.querySelector('th.pr-c-zh');
          return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, pane: pv.clientWidth, paneScroll: pv.scrollWidth,
            inSheet: t.getBoundingClientRect().right <= s.getBoundingClientRect().right - parseFloat(getComputedStyle(s).paddingRight) + 1,
            zh: zh ? Math.round(zh.getBoundingClientRect().width) : 0, fs: parseFloat(getComputedStyle(t).fontSize) };
        });
        const m = await p.evaluate(measureSheet, true);
        const good = r.page <= 0 && r.inSheet && r.zh >= r.fs * 7 && m.split === 0;
        if (!good) ok = false;
        det.push(`${tag}：整頁水平捲動 ${r.page}、預覽區 ${r.pane}→${r.paneScroll}px、表格在紙張內 ${r.inSheet}、中文意思欄 ${r.zh}px、拆開 ${m.split}`);
        await c.close();
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ L08 */
    await step('L08', '版面', '電腦（淺色、深色）與 iPad 預覽：講義維持白底、表格不超出紙張、單字不拆開', async () => {
      const det = []; let ok = true;
      for (const [tag, dev, theme] of [['desktop', DESK, null], ['desktop-dark', DESK, 'dark'], ['ipad', { ...devices['iPad (gen 7)'] }, null]]) {
        const { c, p } = await fresh(dev, 'L08-' + tag, { theme });
        if (theme) await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('theme', 'dark'); });
        await printPage(p); await setOpts(p, OPT);
        await p.evaluate(() => { const s = document.querySelector('.pr-sheet'); s.scrollIntoView(); });
        await p.screenshot({ path: path.join(shots, `L08-${tag}.png`) });
        const m = await p.evaluate(measureSheet, true);
        const bg = await p.$eval('.pr-sheet', s => getComputedStyle(s).backgroundColor);
        const good = m.overflow <= 0 && m.split === 0 && bg === 'rgb(255, 255, 255)';
        if (!good) ok = false;
        det.push(`${tag}：超出 ${m.overflow}、拆開 ${m.split}、底色 ${bg}`);
        await c.close();
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ L09 */
    await step('L09', '學習紀錄', '有學習紀錄時使用列印講義（切換版型、字體、每頁數量、按列印）：IndexedDB 與 localStorage 只有列印選項 gsatVocabLab.tools.v1 改變', async () => {
      const { c, p } = await fresh(DESK, 'L09');
      await p.evaluate(async () => {
        const S = await import(new URL('js/store.js', location.href).href);
        const D = await import(new URL('js/data.js', location.href).href);
        const ops = [];
        D.getData().entries.slice(0, 40).forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 3 === 0 })));
        S.change(ops, 'v8.7.1 測試資料'); await S.whenSaved();
      });
      /* 先讓寫入後的自動備份（progressBackup）與每日快照（analytics、meta）完成，再從列印講義頁重新開啟後取得「之前」 */
      await p.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
      await p.waitForTimeout(1500);
      await printPage(p); await p.reload(); await p.waitForSelector('#pr-format'); await p.waitForTimeout(1500);
      const before = await p.evaluate(dumpAll);
      await setOpts(p, { src: 'all', format: 'exam', font: 'lg', pp: '20' });
      const lv = await p.evaluate(measureSheet, true);
      await p.click('[data-pa="print"]'); await p.waitForTimeout(600);
      await setOpts(p, { src: 'smart:fav', format: 'compact' });
      await p.waitForTimeout(400);
      const printed = await p.evaluate(() => window.__printed || 0);
      await p.waitForTimeout(1500);
      const after = await p.evaluate(dumpAll);
      await c.close();
      const diffs = [];
      for (const k of new Set([...Object.keys(before.ls), ...Object.keys(after.ls)])) if (before.ls[k] !== after.ls[k]) diffs.push('LS ' + k);
      for (const k of new Set([...Object.keys(before.idb), ...Object.keys(after.idb)])) if (JSON.stringify(before.idb[k]) !== JSON.stringify(after.idb[k])) {
        const a = new Map((before.idb[k] || []).map(([key, v]) => [JSON.stringify(key), JSON.stringify(v)])), b = new Map((after.idb[k] || []).map(([key, v]) => [JSON.stringify(key), JSON.stringify(v)]));
        diffs.push('IDB ' + k + '（' + [...new Set([...a.keys(), ...b.keys()])].filter(x => a.get(x) !== b.get(x)).join('、') + '）');
      }
      const levelsShown = new Set(lv.lvls);
      const ok = printed === 1 && diffs.every(d => d === 'LS gsatVocabLab.tools.v1') && levelsShown.size >= 2;
      return { ok, detail: `列印 ${printed} 次；熟悉度欄出現 ${[...levelsShown].join('、')}；改變：${diffs.join('、') || '無'}` };
    });

    /* ============================================================ L10 */
    rec('L10', '穩定性', '整個測試過程沒有 JavaScript 錯誤，也沒有連到外部網址', errors.length === 0 && external.length === 0,
      `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部請求 ${external.length}${external.length ? '：' + external.slice(0, 3).join(' | ') : ''}`);
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, at: new Date().toISOString(), oldRef: OLD_REF, results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})();
