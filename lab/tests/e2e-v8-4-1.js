/* ==========================================================================
   v8.4.1 端對端測試：字庫搜尋依符合程度排列（完全相同的單字排最前）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-4-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-4-1-out
   預期值不使用網站的搜尋程式：英文單字由 lexicon.json 的詞條、變化形、原始寫法與題目字形計算；
   v8.4.0 的順序直接開啟舊版網站（OLD_REF，預設 b24d114）比對。
   會在 repo 根目錄建立暫存資料夾 _old841/lab（舊版網站），結束時刪除。ONLY=G01,G02 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-4-1-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || 'b24d114';   // v8.4.0
const OLD = `${origin}/_old841/lab/`;
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const byId = new Map(lex.entries.map(e => [e.entryId, e]));
const norm = s => String(s || '').replace(/[‘’ʼ＇]/g, "'").replace(/[“”＂]/g, '"').replace(/[–—]/g, '-').replace(/　/g, ' ').toLowerCase().trim();
const formsOf = e => new Set([e.headword, ...(e.variants || []), ...e.sources.map(s => s.headwordRaw), ...e.sources.map(s => s.surfaceForm)].filter(Boolean).map(norm));
const SECURE = lex.entries.find(e => e.headword === 'secure');
const MECH = lex.entries.find(e => e.headword === 'mechanism');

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
  const old = path.join(repo, '_old841');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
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
/* 字庫頁目前的結果：卡片順序（entryId）、筆數、提示文字 */
function libState(mode) {
  const ids = [...document.querySelectorAll(`#list-${mode} [data-eid]`)].map(x => x.dataset.eid);
  const c = document.getElementById('count-' + mode);
  const n = s => Number(((c.querySelector(`[data-count="${s}"]`) || {}).textContent || '').replace(/[^\d]/g, '') || 0);
  const hint = c.querySelector('[data-count="rank"]');
  return { ids, entries: n('entries'), senses: n('senses'), hint: hint ? hint.textContent.trim() : null,
    hintBox: hint ? (() => { const r = hint.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), h: Math.round(r.height) }; })() : null,
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth, vw: document.documentElement.clientWidth,
    marks: document.querySelectorAll(`#list-${mode} [data-eid]:first-child mark`).length };
}
const word = id => (byId.get(id) || {}).headword;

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
  async function boot(p, site = base) {
    await p.goto(site + '#/');
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
    await p.waitForSelector('.home-stats, .stats');
  }
  async function fresh(opts, tag, { theme = null, site = base } = {}) {
    const c = await browser.newContext({ ...opts, ...(theme ? { colorScheme: theme } : {}) });
    const p = await c.newPage(); watch(p, tag);
    await boot(p, site);
    return { c, p };
  }
  async function lib(p, site = base, mode = 'library') {
    await p.goto(site + '#/' + mode); await p.waitForSelector(`#count-${mode} [data-count="entries"]`); await p.waitForTimeout(200);
  }
  async function search(p, q, mode = 'library') { await p.fill('#q-' + mode, q); await p.waitForTimeout(450); return p.evaluate(libState, mode); }
  async function filterUnlearned(p, mobile) {
    if (mobile) { await p.click('[data-act="open-filters"]'); await p.waitForSelector('#fdrawer-library.open'); }
    await p.click(`${mobile ? '#fdrawer-library ' : '.filter-panel '}button[data-f="levels"][data-v="0"]`); await p.waitForTimeout(250);
    if (mobile) { await p.click('#fdrawer-library [data-act="close-drawer"]'); await p.waitForTimeout(350); }
  }
  async function favorite(p, ids) {
    await p.evaluate(async ids => {
      const S = await import(new URL('js/store.js', location.href).href);
      S.change(ids.map(id => ({ kind: 'entry', id, fav: true })), 'v8.4.1 測試收藏');
      await S.whenSaved();
    }, ids);
  }
  async function seedLevels(p) {
    return p.evaluate(async () => {
      const S = await import(new URL('js/store.js', location.href).href);
      const D = await import(new URL('js/data.js', location.href).href);
      const d = D.getData();
      const ops = [];
      d.entries.slice(20, 30).forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 3 === 0 })));
      S.change(ops, 'v8.4.1 測試資料');
      await S.whenSaved();
      return ops.length;
    });
  }

  try {
    /* ============================================================ G01 */
    await step('G01', 'Howard 回報', '手機（iPhone 13）重現截圖：篩選「字義：尚未學習」＋搜尋 secure → v8.4.0 是 mechanism 第 1，v8.4.1 改為 secure 第 1、mechanism 第 2；仍是 2 個詞條、5 個字義', async () => {
      const det = [];
      const o = await fresh(PHONE, 'G01-old', { site: OLD });
      await lib(o.p, OLD); await filterUnlearned(o.p, true);
      const before = await search(o.p, 'secure');
      await o.p.evaluate(() => window.scrollTo(0, 0));
      await o.p.screenshot({ path: path.join(shots, 'G01-phone-before-v8.4.0.png') });
      await o.c.close();
      const { c, p } = await fresh(PHONE, 'G01');
      await lib(p); await filterUnlearned(p, true);
      const after = await search(p, 'secure');
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.screenshot({ path: path.join(shots, 'G01-phone-after-v8.4.1.png') });
      const chip = await p.textContent('#active-library');
      await c.close();
      det.push(`v8.4.0：${before.ids.map(word).join('、')}（${before.entries}/${before.senses}）`, `v8.4.1：${after.ids.map(word).join('、')}（${after.entries}/${after.senses}）`, `提示「${after.hint}」`, `篩選 ${chip.replace(/\s+/g, ' ').trim()}`);
      const ok = word(before.ids[0]) === 'mechanism' && word(after.ids[0]) === 'secure' && word(after.ids[1]) === 'mechanism' && after.entries === 2 && after.senses === 5
        && before.entries === after.entries && before.senses === after.senses && after.hint === '依符合程度排列，同程度再依「字母 A → Z」' && /尚未學習/.test(chip) && after.over <= 0;
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ G02 */
    await step('G02', '完全相同排最前', '電腦版：80 個詞條（含 take、match、stress、secure）逐一輸入搜尋框，第 1 張卡片的英文單字都與搜尋字完全相同，並有醒目標示', async () => {
      const { c, p } = await fresh(DESK, 'G02');
      await lib(p);
      const pick = lex.entries.filter((e, i) => i % 11 === 0).slice(0, 76).concat(['take', 'match', 'stress', 'secure'].map(h => lex.entries.find(e => e.headword === h)));
      const bad = [];
      let multi = 0;
      for (const e of pick) {
        const s = await search(p, e.headword);
        const nq = norm(e.headword);
        const exactAll = s.ids.filter(id => formsOf(byId.get(id)).has(nq));
        if (s.ids.length > 1) multi++;
        if (!s.ids.length || !formsOf(byId.get(s.ids[0])).has(nq) || s.ids.slice(0, exactAll.length).some(id => !formsOf(byId.get(id)).has(nq)) || !s.marks) bad.push(`${e.headword} → ${s.ids.slice(0, 3).map(word).join('、')}`);
      }
      await c.close();
      return { ok: !bad.length && pick.length === 80, detail: `${pick.length} 個搜尋字（其中 ${multi} 個有 2 個以上結果）；不符合 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}` };
    });

    /* ============================================================ G03 */
    await step('G03', '排序方式', '切換排序（字母 Z → A、熟悉度 低 → 高、年度 新 → 舊、隨機、出現頻率）與三種檢視模式：secure 都在第 1，提示文字跟著排序名稱改變', async () => {
      const { c, p } = await fresh(DESK, 'G03');
      await lib(p);
      await search(p, 'secure');
      const det = []; let ok = true;
      for (const [key, label] of [['alphaDesc', '字母 Z → A'], ['levelAsc', '熟悉度 低 → 高'], ['yearNew', '年度 新 → 舊'], ['random', '隨機排序'], ['freq', '出現頻率 高 → 低'], ['alpha', '字母 A → Z']]) {
        await p.selectOption('#sort-library', key);
        await p.waitForTimeout(350);
        const s = await p.evaluate(libState, 'library');
        const good = word(s.ids[0]) === 'secure' && s.hint === `依符合程度排列，同程度再依「${label}」`;
        if (!good) ok = false;
        det.push(`${label}：${s.ids.map(word).join('、')}${good ? '' : '（不符合：' + s.hint + '）'}`);
      }
      for (const v of ['list', 'compact', 'card']) {
        await p.click(`[data-view="${v}"]`); await p.waitForTimeout(350);
        const s = await p.evaluate(libState, 'library');
        if (word(s.ids[0]) !== 'secure') ok = false;
        det.push(`${v} 模式第 1 個 ${word(s.ids[0])}`);
      }
      await c.close();
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ G04 */
    await step('G04', '沒有搜尋字', '清除搜尋後不顯示提示，首批繪製的卡片順序與 v8.4.0 完全相同（字母 A → Z、熟悉度 低 → 高、年度 新 → 舊）', async () => {
      const det = []; let ok = true;
      for (const key of ['alpha', 'levelAsc', 'yearNew']) {
        const o = await fresh(DESK, 'G04-old', { site: OLD });
        await lib(o.p, OLD);
        await o.p.selectOption('#sort-library', key); await o.p.waitForTimeout(350);
        const a = await o.p.evaluate(libState, 'library');
        await o.c.close();
        const { c, p } = await fresh(DESK, 'G04');
        await lib(p);
        await search(p, 'secure');
        await p.click('[data-act="clear-q"]'); await p.waitForTimeout(400);
        await p.selectOption('#sort-library', key); await p.waitForTimeout(350);
        const b = await p.evaluate(libState, 'library');
        await c.close();
        const same = a.ids.join() === b.ids.join() && a.ids.length >= 20 && b.hint === null && b.entries === 868;
        if (!same) ok = false;
        det.push(`${key}：v8.4.0 前 3 個 ${a.ids.slice(0, 3).map(word).join('、')}，v8.4.1 ${b.ids.slice(0, 3).map(word).join('、')}（比對 ${a.ids.length} 張${same ? '相同' : '不同'}）`);
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ G05 */
    await step('G05', '中文與單一結果', '中文搜尋「確保」→ secure 第 1；absolutely → absolute（字義列出的詞形）；只有 1 個結果時不顯示提示', async () => {
      const { c, p } = await fresh(DESK, 'G05');
      await lib(p);
      const z = await search(p, '確保');
      const a = await search(p, 'absolutely');
      const t = await search(p, 'take');
      await p.screenshot({ path: path.join(shots, 'G05-desktop-take.png') });
      await c.close();
      const ok = word(z.ids[0]) === 'secure' && z.hint && word(a.ids[0]) === 'absolute' && a.entries === 1 && a.hint === null && word(t.ids[0]) === 'take';
      return { ok, detail: `確保：${z.ids.slice(0, 4).map(word).join('、')}…（${z.entries}）；absolutely：${a.ids.map(word).join('、')}，提示 ${a.hint === null ? '不顯示' : a.hint}；take：${t.ids.slice(0, 5).map(word).join('、')}…（${t.entries}）` };
    });

    /* ============================================================ G06 */
    await step('G06', '我的單字本', '收藏 mechanism 與 secure 後，在「我的單字本」搜尋 secure → secure 第 1', async () => {
      const { c, p } = await fresh(DESK, 'G06');
      await favorite(p, [MECH.entryId, SECURE.entryId]);
      await lib(p, base, 'my');
      const s = await search(p, 'secure', 'my');
      await c.close();
      return { ok: word(s.ids[0]) === 'secure' && word(s.ids[1]) === 'mechanism' && s.entries === 2 && !!s.hint, detail: `${s.ids.map(word).join('、')}；提示「${s.hint}」` };
    });

    /* ============================================================ G07 */
    await step('G07', '保留搜尋', '重新整理後保留搜尋字與篩選，secure 仍在第 1；單字卡「字庫目前的結果」範圍與字庫相同（2 個詞條）', async () => {
      const { c, p } = await fresh(DESK, 'G07');
      await lib(p); await filterUnlearned(p, false);
      const a = await search(p, 'secure');
      await p.reload(); await p.waitForSelector('#count-library [data-count="entries"]'); await p.waitForTimeout(500);
      const b = await p.evaluate(libState, 'library');
      const q = await p.inputValue('#q-library');
      await p.click('[data-act="flashcards"]'); await p.waitForSelector('.fc-setup');
      await p.waitForTimeout(400);
      const src = await p.getAttribute('[data-cfg="source"][data-v="library"]', 'aria-pressed');
      const fcN = Number(((await p.textContent('.fc-sum-kv [data-k="entries"]')) || '').replace(/[^\d]/g, '') || 0);
      const fcS = Number(((await p.textContent('.fc-sum-kv [data-k="senses"]')) || '').replace(/[^\d]/g, '') || 0);
      await c.close();
      const ok = q === 'secure' && b.ids.join() === a.ids.join() && word(b.ids[0]) === 'secure' && src === 'true' && fcN === a.entries && fcS === a.senses && fcN === 2;
      return { ok, detail: `重新整理後搜尋框「${q}」、順序 ${b.ids.map(word).join('、')}；字庫 ${a.entries}/${a.senses} → 單字卡範圍 ${fcN} 個詞條／${fcS} 個字義` };
    });

    /* ============================================================ G08 */
    await step('G08', '升級保留紀錄', '在 v8.4.0 留下熟悉度、收藏、字庫搜尋與篩選後改開新版：IndexedDB 與 localStorage 逐筆相同；新版字庫直接顯示 secure 在第 1', async () => {
      const c = await browser.newContext({ ...PHONE });
      const p = await c.newPage(); watch(p, 'G08');
      await boot(p, OLD);
      const n = await seedLevels(p);
      await favorite(p, [SECURE.entryId]);
      await lib(p, OLD); await filterUnlearned(p, true);
      const old = await search(p, 'secure');
      await p.goto(OLD + '#/'); await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 }); await p.waitForTimeout(1500);
      let before = await p.evaluate(dumpAll);
      await boot(p, base); await p.waitForTimeout(1500);
      let mid = await p.evaluate(dumpAll);
      /* v8.6.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [before, mid, stripped] = DC.stripCanonUpgrade(before, mid);
      await lib(p);
      const now = await p.evaluate(libState, 'library');
      await c.close();
      const diffs = [];
      for (const k of new Set([...Object.keys(before.ls), ...Object.keys(mid.ls)])) if (before.ls[k] !== mid.ls[k]) diffs.push('LS ' + k);
      for (const k of new Set([...Object.keys(before.idb), ...Object.keys(mid.idb)])) if (JSON.stringify(before.idb[k]) !== JSON.stringify(mid.idb[k])) diffs.push('IDB ' + k);
      const ok = !diffs.length && n >= 10 && word(old.ids[0]) === 'mechanism' && word(now.ids[0]) === 'secure' && now.entries === old.entries && now.senses === old.senses;
      return { ok, detail: `舊版 ${n} 筆熟悉度、1 筆收藏；IndexedDB ${Object.keys(mid.idb).length} 個表、localStorage ${Object.keys(mid.ls).length} 個鍵，差異：${diffs.join('、') || '無'}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；舊版 ${old.ids.map(word).join('、')} → 新版 ${now.ids.map(word).join('、')}` };
    });

    /* ============================================================ G09 */
    await step('G09', '版面', '320px、iPhone 13、iPad、電腦（淺色與深色）：提示文字在筆數下方、不超出畫面，頁面沒有水平捲動', async () => {
      const det = []; let ok = true;
      const sizes = [['320', { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, null],
        ['iphone13', PHONE, null], ['iphone13-dark', PHONE, 'dark'], ['ipad', { ...devices['iPad (gen 7)'] }, null], ['desktop', DESK, null], ['desktop-dark', DESK, 'dark']];
      for (const [tag, dev, theme] of sizes) {
        const { c, p } = await fresh(dev, 'G09-' + tag, { theme });
        if (theme) await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('theme', 'dark'); });
        await lib(p);
        const s = await search(p, 'secure');
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.screenshot({ path: path.join(shots, `G09-${tag}.png`) });
        await c.close();
        const good = word(s.ids[0]) === 'secure' && s.hint && s.hintBox && s.hintBox.right <= s.vw && s.over <= 0;
        if (!good) ok = false;
        det.push(`${tag} ${s.vw}px：提示 ${s.hintBox ? s.hintBox.w + '×' + s.hintBox.h : '無'}、水平捲動 ${s.over}`);
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ G10 */
    rec('G10', '穩定性', '整個測試過程沒有 JavaScript 錯誤，也沒有連到外部網址', errors.length === 0 && external.length === 0,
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
