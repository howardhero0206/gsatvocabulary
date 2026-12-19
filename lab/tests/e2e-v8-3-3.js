/* ==========================================================================
   v8.3.3 端對端測試：個人設定改為可收合區塊
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址或 Google 表單。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-3-3.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-3-3-out
   Y11、Y12 會在 repo 根目錄建立暫存資料夾 _old833/lab（OLD_REF，預設 v8.3.2＝40d82b5）：
   Y11 比對每個區塊展開後的內容與按鈕和修改前完全相同；Y12 在同一個網域留下學習紀錄，再開啟新版，驗證紀錄沒有改變。
   結束時刪除暫存資料夾。ONLY=Y01,Y04 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-3-3-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '40d82b5';   // v8.3.2
/* v8.8.0 起：學習單位對照（data/canonical-senses.json）新舊版不同時，Y11／Y12 依設計排除對照造成的差異（見 tests/data-changes.cjs） */
const DC = require('./data-changes.cjs');
const CANON_NOW = JSON.parse(fs.readFileSync(path.join(labDir, 'data/canonical-senses.json'), 'utf8'));
const CANON_OLD = JSON.parse(execFileSync('git', ['show', `${OLD_REF}:lab/data/canonical-senses.json`], { cwd: repo, maxBuffer: 1 << 30 }));
const CANON_CHANGED = CANON_NOW.mapHash !== CANON_OLD.mapHash;
const fmt = n => Number(n).toLocaleString('en-US');
const OLD = `${origin}/_old833/lab/`;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const SITE_VERSION = (SITE_SRC.match(/version:\s*'([^']+)'/) || [])[1];
const AUTHOR = (SITE_SRC.match(/author:\s*'([^']+)'/) || [])[1];
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const BUILD = (/const BUILD = '([^']+)'/.exec(SW_SRC) || [])[1];
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const phone = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, ...extra });
const PHONE = phone(390, 844);

/* 11 個區塊（順序、標題、heading id）：與 v8.3.2 相同 */
const SECS = [
  ['appearance', '外觀', 'h-appearance'], ['display', '字庫顯示', 'h-display'], ['voice', '語音', 'h-voice'], ['privacy', '資料與隱私', 'h-privacy'],
  ['offline', '離線與 App', 'h-offline'], ['guide', '使用指南', 'h-guide-set'], ['feedback', '意見回饋', 'h-feedback'], ['keys', '鍵盤操作', 'h-keys'],
  ['rules', '熟悉度計算規則', 'h-rules'], ['about', '關於本站', 'h-about'], ['changelog', '版本更新紀錄', 'h-changelog'],
];
const KEYS = SECS.map(s => s[0]);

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
  const old = path.join(repo, '_old833');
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
      if (!names.length) { d.close(); finish(); return; }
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
/* 在網站內用 store.js 留下一些學習紀錄（熟悉度、收藏、詞條收藏） */
async function seed(p) {
  return p.evaluate(async () => {
    const S = await import(new URL('js/store.js', location.href).href);
    const D = await import(new URL('js/data.js', location.href).href);
    const d = D.getData();
    const es = d.entries.slice(0, 6);
    const ops = [];
    es.forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 2 === 0 })));
    ops.push({ kind: 'entry', id: es[0].entryId, fav: true });
    const n = S.change(ops, 'v8.3.3 測試資料');
    await S.whenSaved();
    const st = S.getStatus();
    if (st.error || ops.some(o => !o.id)) throw new Error('測試資料寫入失敗：' + (st.error || 'ID 缺漏'));
    return { n, senses: ops.filter(o => o.kind === 'sense').map(o => o.id), levels: ops.filter(o => o.kind === 'sense').map(o => o.level) };
  });
}
/* 每個區塊的狀態：按鈕 aria-expanded、內容是否顯示、is-open */
function secState() {
  return [...document.querySelectorAll('.set-sec')].map(s => {
    const b = s.querySelector('button[data-fold]'); const body = s.querySelector('.set-sec-body');
    return { k: s.dataset.section, exp: b && b.getAttribute('aria-expanded'), ctl: b && b.getAttribute('aria-controls'), bodyId: body && body.id,
      shown: !!(body && body.getClientRects().length), cls: s.classList.contains('is-open'), title: b && b.textContent.trim(), hid: s.querySelector('h2') && s.querySelector('h2').id };
  });
}
const openKeys = st => st.filter(x => x.exp === 'true' && x.shown && x.cls).map(x => x.k);
const consistent = st => st.every(x => (x.exp === 'true') === x.shown && x.shown === x.cls && x.ctl === x.bodyId);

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
    await c.route(/^https:\/\/(forms\.gle|docs\.google\.com)\//, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>form stub</title><p>stub</p>' }));
    const p = await c.newPage(); watch(p, tag);
    return { c, p };
  }
  async function boot(p, url) {
    await p.goto(url);
    await p.waitForFunction(() => window.__gsatBooted === true || window.__gsatBooted === 'error', null, { timeout: 30000 });
    return p.evaluate(() => window.__gsatBooted);
  }
  async function goSettings(p, hash = '#/settings', site = base) {
    await boot(p, site + '#/');
    await p.goto(site + hash); await p.waitForSelector('.settings-view', { timeout: 20000 });
    await p.waitForTimeout(400);
  }
  const uiSettings = p => p.evaluate(() => { try { const o = JSON.parse(localStorage.getItem('gsatVocabLab.ui.v1') || 'null'); return o && o.settings ? o.settings : null; } catch (e) { return 'bad'; } });

  try {
    /* ============================================================ Y01 */
    await step('Y01', '預設狀態', '新使用者：11 個區塊的標題、順序與 heading id 和 v8.3.2 相同，每個標題都是收合按鈕（aria-expanded、aria-controls 指向內容）；第一次只展開「外觀」；上方「全部展開」取代原本的膠囊目錄；只開啟頁面不寫入任何儲存資料', async () => {
      const det = []; let ok = true;
      for (const [opts, label] of [[DESK, '電腦'], [PHONE, '手機']]) {
        const { c, p } = await newCtx(opts, 'Y01-' + label);
        await goSettings(p);
        const st = await p.evaluate(secState);
        const toc = await p.$('.set-toc');
        const fa = await p.$eval('[data-fold-all]', b => ({ t: b.textContent.trim(), exp: b.getAttribute('aria-expanded'), ctl: b.getAttribute('aria-controls') }));
        const roleNames = [];
        for (const [, t] of SECS) roleNames.push(await p.getByRole('button', { name: t, exact: true }).count());
        const regions = await p.evaluate(() => [...document.querySelectorAll('.set-sec')].map(s => { const h = document.getElementById(s.getAttribute('aria-labelledby')); return h ? h.textContent.trim() : null; }));
        const ui = await uiSettings(p);
        await c.close();
        const good = st.length === 11 && st.every((x, i) => x.k === SECS[i][0] && x.title === SECS[i][1] && x.hid === SECS[i][2]) && consistent(st)
          && JSON.stringify(openKeys(st)) === '["appearance"]' && !toc && fa.t === '全部展開' && fa.exp === 'false' && fa.ctl.split(' ').length === 11
          && roleNames.every(n => n === 1) && regions.every((r, i) => r === SECS[i][1]) && ui === null;
        if (!good) ok = false;
        det.push(`${label}：區塊 ${st.length}、展開 ${openKeys(st).join(',')}、按鈕「${fa.t}」、膠囊目錄 ${toc ? '有' : '無'}、可依名稱找到的按鈕 ${roleNames.filter(n => n === 1).length}/11、ui.v1 settings ${JSON.stringify(ui)}`);
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ Y02 */
    await step('Y02', '展開收合', '點標題列（按鈕本身、說明文字）可以展開與收合；箭頭旋轉；點展開後的內容不會收合；手機用觸控點按也可以', async () => {
      const { c, p } = await newCtx(PHONE, 'Y02');
      await goSettings(p);
      const det = [];
      await p.tap('[data-fold="privacy"]'); await p.waitForTimeout(250);
      const a = await p.evaluate(secState);
      const rot = await p.$eval('[data-fold="privacy"] .set-fold-icon', i => getComputedStyle(i).transform);
      await p.tap('[data-section="privacy"] .privacy-list li'); await p.waitForTimeout(200);
      const b = await p.evaluate(secState);
      // 點說明文字（整列可點：按鈕的 ::after 蓋住整個標題列，所以點說明文字的位置，實際點到的是收合按鈕）
      await p.locator('[data-section="display"] .set-sec-note').scrollIntoViewIfNeeded();
      const pt = await p.$eval('[data-section="display"] .set-sec-note', n => { const r = n.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, hit: hit && hit.closest('[data-fold]') ? hit.closest('[data-fold]').dataset.fold : (hit ? hit.className : '') }; });
      await p.touchscreen.tap(pt.x, pt.y); await p.waitForTimeout(250);
      const cc = await p.evaluate(secState);
      await p.tap('[data-fold="privacy"]'); await p.waitForTimeout(200);
      await p.click('[data-fold="display"]'); await p.waitForTimeout(200);
      const d = await p.evaluate(secState);
      const rot0 = await p.$eval('[data-fold="privacy"] .set-fold-icon', i => getComputedStyle(i).transform);
      await c.close();
      det.push(`點資料與隱私 → 展開 ${openKeys(a).join(',')}`, `箭頭 ${rot}→${rot0}`, `點內容後 ${openKeys(b).join(',')}`, `點字庫顯示說明文字（點到 ${pt.hit}）→ ${openKeys(cc).join(',')}`, `再點兩個標題 → ${openKeys(d).join(',')}`);
      const ok = [a, b, cc, d].every(consistent) && JSON.stringify(openKeys(a)) === '["appearance","privacy"]' && JSON.stringify(openKeys(b)) === '["appearance","privacy"]'
        && JSON.stringify(openKeys(cc)) === '["appearance","display","privacy"]' && pt.hit === 'display' && JSON.stringify(openKeys(d)) === '["appearance"]' && rot !== 'none' && rot0 === 'none';
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ Y03 */
    await step('Y03', '鍵盤', '鍵盤：Tab 會跳過收合區塊的內容；Enter／空白鍵切換展開；焦點留在標題按鈕上並顯示焦點外框', async () => {
      const { c, p } = await newCtx(DESK, 'Y03');
      await goSettings(p);
      await p.focus('[data-fold="display"]');
      await p.keyboard.press('Tab');
      const next = await p.evaluate(() => document.activeElement.dataset.fold || document.activeElement.outerHTML.slice(0, 60));
      await p.focus('[data-fold="voice"]');
      await p.keyboard.press('Enter'); await p.waitForTimeout(250);
      const a = await p.evaluate(secState);
      const focusA = await p.evaluate(() => document.activeElement.dataset.fold);
      const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement, '::after'); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; });
      await p.keyboard.press('Tab');
      const intoBody = await p.evaluate(() => !!document.activeElement.closest('#sec-voice'));
      await p.focus('[data-fold="voice"]');
      await p.keyboard.press(' '); await p.waitForTimeout(250);
      const b = await p.evaluate(secState);
      const focusB = await p.evaluate(() => document.activeElement.dataset.fold);
      await c.close();
      const ok = next === 'voice' && openKeys(a).includes('voice') && focusA === 'voice' && ring && intoBody && !openKeys(b).includes('voice') && focusB === 'voice' && consistent(a) && consistent(b);
      return { ok, detail: `收合的字庫顯示按 Tab → ${next}；Enter 展開語音 ${openKeys(a).includes('voice')}、焦點 ${focusA}、外框 ${ring}；再按 Tab 進入語音內容 ${intoBody}；空白鍵收合 ${!openKeys(b).includes('voice')}、焦點 ${focusB}` };
    });

    /* ============================================================ Y04 */
    await step('Y04', '全部展開', '「全部展開」展開 11 個區塊並改為「全部收合」；「全部收合」收合全部；逐一展開到全部時按鈕也自動改為「全部收合」', async () => {
      const { c, p } = await newCtx(PHONE, 'Y04');
      await goSettings(p);
      await p.click('[data-fold-all]'); await p.waitForTimeout(250);
      const a = await p.evaluate(secState); const ta = await p.$eval('[data-fold-all]', b => [b.textContent.trim(), b.getAttribute('aria-expanded'), document.activeElement === b]);
      await p.screenshot({ path: path.join(shots, 'phone390-all-expanded.png'), fullPage: true });
      await p.click('[data-fold-all]'); await p.waitForTimeout(250);
      const b = await p.evaluate(secState); const tb = await p.$eval('[data-fold-all]', x => [x.textContent.trim(), x.getAttribute('aria-expanded')]);
      for (const k of KEYS) { await p.click(`[data-fold="${k}"]`); await p.waitForTimeout(60); }
      const d = await p.evaluate(secState); const td = await p.$eval('[data-fold-all]', x => x.textContent.trim());
      await p.click('[data-fold="rules"]'); await p.waitForTimeout(100);
      const te = await p.$eval('[data-fold-all]', x => x.textContent.trim());
      await c.close();
      const ok = openKeys(a).length === 11 && ta[0] === '全部收合' && ta[1] === 'true' && ta[2] && openKeys(b).length === 0 && tb[0] === '全部展開' && tb[1] === 'false'
        && openKeys(d).length === 11 && td === '全部收合' && te === '全部展開' && [a, b, d].every(consistent);
      return { ok, detail: `全部展開 → ${openKeys(a).length} 個、按鈕「${ta[0]}」焦點保留 ${ta[2]}；全部收合 → ${openKeys(b).length} 個、按鈕「${tb[0]}」；逐一展開 → ${openKeys(d).length} 個、按鈕「${td}」；收合一個 → 「${te}」` };
    });

    /* ============================================================ Y05 */
    await step('Y05', '記住狀態', '按展開／收合後記在 gsatVocabLab.ui.v1 的 settings.open：重新整理、換頁再回來都保留；全部收合也會記住；ui.v1 其他頁面的篩選狀態不變；IndexedDB 與其他 localStorage 鍵完全不變', async () => {
      const { c, p } = await newCtx(DESK, 'Y05');
      await boot(p, base + '#/');
      const lib = { q: 'abandon', years: [111], sort: 'alpha' };
      await p.evaluate(l => localStorage.setItem('gsatVocabLab.ui.v1', JSON.stringify({ library: l })), lib);
      await seed(p);
      /* 先開過各頁，讓學習分析的每日快照等背景寫入完成，再記錄比較基準 */
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true); await p.waitForTimeout(800);
      await p.goto(base + '#/library'); await p.waitForSelector('#count-library'); await p.waitForTimeout(400);
      await p.goto(base + '#/settings'); await p.waitForSelector('.settings-view'); await p.waitForTimeout(800);
      const a = await p.evaluate(dumpAll);
      await p.click('[data-fold="appearance"]'); await p.click('[data-fold="privacy"]'); await p.click('[data-fold="about"]'); await p.waitForTimeout(200);
      const s1 = await uiSettings(p);
      await p.reload(); await p.waitForSelector('.settings-view'); await p.waitForTimeout(400);
      const r1 = openKeys(await p.evaluate(secState));
      await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
      await p.goto(base + '#/settings'); await p.waitForSelector('.settings-view'); await p.waitForTimeout(300);
      const r2 = openKeys(await p.evaluate(secState));
      await p.waitForTimeout(500);
      const b = await p.evaluate(dumpAll);
      await p.click('[data-fold-all]'); await p.click('[data-fold-all]'); await p.waitForTimeout(150);   // 全部展開 → 全部收合
      await p.reload(); await p.waitForSelector('.settings-view'); await p.waitForTimeout(300);
      const r3 = openKeys(await p.evaluate(secState));
      const ui = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.ui.v1')));
      await c.close();
      /* 字庫頁開啟時會把篩選狀態補成完整格式；比較基準用開啟過字庫頁之後的內容 */
      const libA = (JSON.parse(a.ls['gsatVocabLab.ui.v1'] || '{}') || {}).library;
      const VOLATILE = ['gsatVocabLab.lastView.v1', 'gsatVocabLab.ui.v1'];
      const diffs = [];
      for (const n of new Set([...Object.keys(a.idb), ...Object.keys(b.idb)])) if (JSON.stringify(a.idb[n]) !== JSON.stringify(b.idb[n])) diffs.push('IDB ' + n);
      for (const k of new Set([...Object.keys(a.ls), ...Object.keys(b.ls)])) if (!VOLATILE.includes(k) && a.ls[k] !== b.ls[k]) diffs.push('LS ' + k);
      const ok = JSON.stringify(s1 && s1.open) === '["privacy","about"]' && JSON.stringify(r1) === '["privacy","about"]' && JSON.stringify(r2) === '["privacy","about"]'
        && r3.length === 0 && JSON.stringify(ui.settings) === '{"open":[]}' && libA && libA.q === lib.q && JSON.stringify(ui.library) === JSON.stringify(libA) && !diffs.length && (a.idb.senseStates || []).length >= 10;
      return { ok, detail: `記錄 ${JSON.stringify(s1)}；重新整理 ${r1.join(',')}；換頁回來 ${r2.join(',')}；全部收合後重新整理 ${r3.length} 個展開；ui.v1 ${JSON.stringify(ui)}；其他資料不同 ${diffs.length ? diffs.join('、') : '無'}` };
    });

    /* ============================================================ Y06 */
    await step('Y06', '網址定位', '#/settings?section=… 11 個區塊都會自動展開、捲到畫面中並把焦點放在標題；即使之前全部收合也一樣；只開啟網址不寫入儲存資料；頁尾與側邊署名「關於本站」、關於本站的相關說明連結、使用指南步驟連結、同網址再點一次都會展開', async () => {
      const det = []; let ok = true;
      { // 11 個區塊
        const { c, p } = await newCtx(DESK, 'Y06a');
        await boot(p, base + '#/');
        await p.evaluate(() => localStorage.setItem('gsatVocabLab.ui.v1', JSON.stringify({ settings: { open: [] } })));
        const bad = [];
        for (const [k, , hid] of SECS) {
          await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
          await p.goto(base + `#/settings?section=${k}`); await p.waitForSelector('.settings-view'); await p.waitForTimeout(250);
          const r = await p.evaluate(([key]) => { const s = document.querySelector(`[data-section="${key}"]`).getBoundingClientRect(); const h = document.querySelector(`[data-section="${key}"] .set-sec-head`).getBoundingClientRect(); return { top: Math.round(s.top), hTop: Math.round(h.top), hBot: Math.round(h.bottom), vh: innerHeight, focus: document.activeElement && document.activeElement.id }; }, [k]);
          const st = await p.evaluate(secState);
          if (!(JSON.stringify(openKeys(st)) === JSON.stringify([k]) && r.hTop >= -1 && r.hBot <= r.vh && r.focus === hid)) bad.push(`${k}(${openKeys(st).join(',')}；標題 ${r.hTop}～${r.hBot}；焦點 ${r.focus})`);
        }
        const ui = await uiSettings(p);
        await c.close();
        if (bad.length || JSON.stringify(ui) !== '{"open":[]}') ok = false;
        det.push(`11 個網址：${bad.length ? '錯誤 ' + bad.join('、') : '全部只展開該區塊、標題在畫面中、焦點正確'}；之後 ui.v1 仍是 ${JSON.stringify(ui)}`);
      }
      { // 頁面上的連結
        const { c, p } = await newCtx(DESK, 'Y06b');
        await boot(p, base + '#/');
        await p.evaluate(() => localStorage.setItem('gsatVocabLab.ui.v1', JSON.stringify({ settings: { open: [] } })));
        await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await p.click('.site-footer a[href="#/settings?section=about"]'); await p.waitForSelector('.about-card'); await p.waitForTimeout(300);
        const f1 = openKeys(await p.evaluate(secState));
        const vis1 = await p.isVisible('[data-section="about"] [data-k="site-version"]');
        // 收合「關於本站」後再點同一個網址的頁尾連結：重新展開並定位
        await p.click('[data-fold="about"]'); await p.waitForTimeout(150);
        await p.click('.site-footer a[href="#/settings?section=about"]'); await p.waitForTimeout(400);
        const f2 = openKeys(await p.evaluate(secState)); const foc2 = await p.evaluate(() => document.activeElement.id);
        // 關於本站內的相關說明連結
        const rel = [];
        for (const k of ['guide', 'privacy', 'changelog']) {
          await p.goto(base + '#/settings?section=about'); await p.waitForSelector('.about-card'); await p.waitForTimeout(200);
          await p.click(`[data-section="about"] a[href="#/settings?section=${k}"]`); await p.waitForTimeout(400);
          const st = openKeys(await p.evaluate(secState)); const vis = await p.evaluate(key => { const r = document.querySelector(`[data-section="${key}"] .set-sec-head`).getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight; }, k);
          rel.push(`${k}:${st.includes(k) && vis ? '✓' : '✗(' + st.join(',') + ')'}`);
        }
        // 使用指南的步驟連結（離線與 App）
        await p.goto(base + '#/settings?section=guide'); await p.waitForSelector('.settings-view'); await p.waitForTimeout(200);
        await p.click('[data-section="guide"] a[href="#/settings?section=offline"]'); await p.waitForTimeout(400);
        const g = openKeys(await p.evaluate(secState));
        // 側邊署名
        await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
        await p.click('.sidebar .side-credit'); await p.waitForSelector('.about-card'); await p.waitForTimeout(300);
        const sc = openKeys(await p.evaluate(secState)); const foc3 = await p.evaluate(() => document.activeElement.id);
        await c.close();
        const good = JSON.stringify(f1) === '["about"]' && vis1 && JSON.stringify(f2) === '["about"]' && foc2 === 'h-about' && rel.every(x => x.endsWith('✓')) && g.includes('offline') && sc.includes('about') && foc3 === 'h-about';
        if (!good) ok = false;
        det.push(`頁尾「關於本站」→ ${f1.join(',')}（版本可見 ${vis1}）；收合後同網址再點 → ${f2.join(',')}、焦點 ${foc2}；相關說明 ${rel.join(' ')}；使用指南步驟 → ${g.join(',')}；側邊署名 → ${sc.join(',')}、焦點 ${foc3}`);
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ Y07 */
    await step('Y07', '功能', '收合後設定功能照常：字庫顯示開關、主題、字體、口音、備份提醒天數、匯出備份、問題回報資訊；設定改變使整頁重新繪製後，展開狀態與焦點都保留', async () => {
      const { c, p } = await newCtx(DESK, 'Y07');
      await goSettings(p);
      await p.click('[data-fold="display"]'); await p.click('[data-fold="voice"]'); await p.click('[data-fold="privacy"]'); await p.click('[data-fold="feedback"]'); await p.waitForTimeout(150);
      const before = openKeys(await p.evaluate(secState));
      await p.focus('[data-disp="showPos"]'); await p.keyboard.press('Space'); await p.waitForTimeout(250);
      const afterSw = openKeys(await p.evaluate(secState));
      const focusSw = await p.evaluate(() => document.activeElement && document.activeElement.dataset.disp);
      const showPos = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.settings.v1')).showPos);
      await p.click('.view [data-theme-set="dark"]'); await p.click('.view [data-font="lg"]'); await p.waitForTimeout(200);
      const th = await p.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.fontscale]);
      await p.click('[data-fcv="accent"][data-v="uk"]'); await p.waitForTimeout(200);
      const accent = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.settings.v1') || '{}').accent; } catch (e) { return null; } });
      const accentPressed = await p.getAttribute('[data-fcv="accent"][data-v="uk"]', 'aria-pressed');
      await p.selectOption('#remind-days', '14'); await p.waitForTimeout(200);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('[data-section="privacy"] [data-act="export"]')]);
      const fname = dl.suggestedFilename();
      await p.waitForTimeout(300);
      await p.click('[data-act="diag"]'); await p.waitForSelector('.diag-text', { timeout: 10000 });
      const diag = await p.$eval('.diag-text', t => t.value);
      await p.keyboard.press('Escape'); await p.waitForTimeout(250);
      const after = openKeys(await p.evaluate(secState));
      await p.click('.view [data-theme-set="light"]'); await p.click('.view [data-font="md"]');
      await c.close();
      const ok = JSON.stringify(before) === JSON.stringify(after) && JSON.stringify(before) === JSON.stringify(afterSw) && before.length === 5 && focusSw === 'showPos' && showPos === false
        && th[0] === 'dark' && th[1] === 'lg' && accentPressed === 'true' && /^gsat-vocab-lab-backup-\d{8}-\d{4}\.json$/.test(fname) && diag.includes(`v${SITE_VERSION}`);
      return { ok, detail: `展開 ${before.join(',')}；切換「顯示詞性」後展開 ${afterSw.join(',')}、焦點 ${focusSw}、showPos ${showPos}；主題／字體 ${th.join('/')}；英式口音 ${accentPressed}（${accent || '—'}）；匯出 ${fname}；問題回報資訊含 v${SITE_VERSION} ${diag.includes(`v${SITE_VERSION}`)}；最後仍展開 ${after.join(',')}` };
    });

    /* ============================================================ Y08 */
    await step('Y08', '署名', '「關於本站」收合時，手機與平板由頁尾顯示開發者與學校；展開時改由「關於本站」顯示、頁尾不重複；電腦版一直由側邊欄顯示（展開時「關於本站」另外列出，和 v8.3.2 相同）', async () => {
      const det = []; let ok = true;
      const count = () => {
        const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const sel = ['.sidebar .side-credit .sc-name', '.footer-credit strong', '[data-section="about"] [data-k="author"]'];
        const names = ['側邊', '頁尾', '關於本站'];
        const r = {}; let n = 0;
        sel.forEach((s, i) => { const v = [...document.querySelectorAll(s)].filter(vis).length; if (v) r[names[i]] = v; n += v; });
        const school = [...document.querySelectorAll('.footer-credit, .sidebar .side-credit .sc-school, [data-section="about"] [data-k="school"]')].filter(vis).length;
        return { n, r, school };
      };
      for (const [opts, label] of [[phone(390, 844), '手機'], [{ viewport: { width: 820, height: 1180 } }, '平板'], [{ viewport: { width: 1280, height: 900 } }, '電腦']]) {
        const { c, p } = await newCtx(opts, 'Y08-' + label);
        await goSettings(p);
        await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(150);
        const a = await p.evaluate(count);
        await p.click('[data-fold="about"]'); await p.waitForTimeout(250);
        await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(150);
        const b = await p.evaluate(count);
        if (label === '手機') await p.screenshot({ path: path.join(shots, 'phone390-footer-credit-about-collapsed.png') });
        await c.close();
        /* 電腦版：側邊欄一直顯示署名；「關於本站」展開時另外列出開發者與學校（和 v8.3.2 相同）。手機／平板：頁尾與「關於本站」擇一 */
        const expA = label === '電腦' ? { 側邊: 1 } : { 頁尾: 1 }, expB = label === '電腦' ? { 側邊: 1, 關於本站: 1 } : { 關於本站: 1 };
        const good = JSON.stringify(a.r) === JSON.stringify(expA) && a.school === a.n && JSON.stringify(b.r) === JSON.stringify(expB) && b.school === b.n;
        if (!good) ok = false;
        det.push(`${label}：收合 ${JSON.stringify(a.r)}／學校 ${a.school}，展開 ${JSON.stringify(b.r)}／學校 ${b.school}`);
      }
      return { ok, detail: det.join('；') + `（開發者 ${AUTHOR}）` };
    });

    /* ============================================================ Y09 */
    await step('Y09', '動態效果', '動態效果「一般」：展開時有 0.15 秒淡入；「減少」與裝置設定減少動態效果：沒有動畫與箭頭轉場', async () => {
      const det = []; let ok = true;
      for (const [motion, media, label] of [['full', 'no-preference', '一般'], ['reduce', 'no-preference', '減少'], ['system', 'reduce', '跟隨系統（裝置減少）']]) {
        const { c, p } = await newCtx({ ...DESK, reducedMotion: media }, 'Y09');
        await boot(p, base + '#/');
        await p.evaluate(m => { const k = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.motion = m; localStorage.setItem(k, JSON.stringify(s)); }, motion);
        await p.goto(base + '#/settings'); await p.waitForSelector('.settings-view'); await p.reload(); await p.waitForSelector('.settings-view');
        await p.click('[data-fold="voice"]');
        const r = await p.evaluate(() => { const b = document.querySelector('#sec-voice'); const i = document.querySelector('[data-fold="voice"] .set-fold-icon'); return { anim: getComputedStyle(b).animationName, dur: getComputedStyle(b).animationDuration, tr: getComputedStyle(i).transitionDuration }; });
        await c.close();
        const good = motion === 'full' ? r.anim === 'homeToolsIn' && r.dur === '0.15s' && r.tr !== '0s' : r.anim === 'none' && r.tr === '0s';
        if (!good) ok = false;
        det.push(`${label}：動畫 ${r.anim} ${r.dur}、箭頭轉場 ${r.tr}`);
      }
      return { ok, detail: det.join('；') };
    });

    /* ============================================================ Y10 */
    await step('Y10', '版面', '手機 320／375／390／430、平板 768／820、電腦 1280／1440 × 淺色／深色，以及 320px 特大字：沒有水平捲動；收合標題列至少 44px 高、箭頭在卡片內、標題不被截斷；「全部展開」至少 40px 高；標題文字對比 ≥ 4.5', async () => {
      const fails = [], info = [];
      const sizes = [[320, 568, 'p'], [375, 667, 'p'], [390, 844, 'p'], [430, 932, 'p'], [768, 1024, 't'], [820, 1180, 't'], [1280, 900, 'd'], [1440, 900, 'd']];
      const combos = [];
      for (const scheme of ['light', 'dark']) for (const s of sizes) combos.push([scheme, ...s, 'md']);
      combos.push(['light', 320, 568, 'p', 'xl'], ['dark', 320, 568, 'p', 'xl']);
      for (const [scheme, w, h, kind, font] of combos) {
        const opts = kind === 'p' ? phone(w, h, { colorScheme: scheme }) : { viewport: { width: w, height: h }, colorScheme: scheme };
        const { c, p } = await newCtx(opts, `Y10-${w}`);
        await boot(p, base + '#/');
        if (font !== 'md') await p.evaluate(f => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ fontScale: f })), font);
        await p.goto(base + '#/settings'); await p.waitForSelector('.settings-view'); if (font !== 'md') { await p.reload(); await p.waitForSelector('.settings-view'); }
        await p.waitForTimeout(300);
        const m = await p.evaluate(() => {
          const L = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
          const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const heads = [...document.querySelectorAll('.set-sec:not(.is-open) > .set-sec-head')].map(hd => {
            const r = hd.getBoundingClientRect(); const ic = hd.querySelector('.set-fold-icon').getBoundingClientRect(); const t = hd.querySelector('.set-fold-title');
            const fg = rgb(getComputedStyle(t).color), bg = rgb(getComputedStyle(hd).backgroundColor); const a = L(fg), b = L(bg);
            return { h: r.height, inIcon: ic.right <= r.right - 6 && ic.left >= r.left, trunc: t.scrollWidth > t.clientWidth + 1, cr: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
          });
          const fa = document.querySelector('[data-fold-all]').getBoundingClientRect();
          return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, heads, fa: fa.height, theme: document.documentElement.dataset.theme };
        });
        const f = [];
        if (m.over > 0) f.push(`水平捲動 ${m.over}`);
        if (m.heads.length !== 10) f.push(`收合標題 ${m.heads.length}`);
        const minH = Math.min(...m.heads.map(x => x.h)), minCr = Math.min(...m.heads.map(x => x.cr));
        if (minH < 44) f.push(`標題列高度 ${minH}`);
        if (m.heads.some(x => !x.inIcon)) f.push('箭頭超出卡片');
        if (m.heads.some(x => x.trunc)) f.push('標題被截斷');
        if (m.fa < 40) f.push(`全部展開高度 ${m.fa}`);
        if (minCr < 4.5) f.push(`對比 ${minCr.toFixed(2)}`);
        if (m.theme !== scheme) f.push(`主題 ${m.theme}`);
        if (f.length) fails.push(`${scheme} ${w}${font !== 'md' ? ' ' + font : ''}: ${f.join('；')}`);
        info.push(`${scheme[0]}${w}${font !== 'md' ? font : ''}:${Math.round(minH)}px/${minCr.toFixed(1)}`);
        const name = `${kind === 'p' ? 'phone' : kind === 't' ? 'tablet' : 'desktop'}${w}-${scheme}${font !== 'md' ? '-' + font : ''}`;
        if ([320, 390, 820, 1280].includes(w)) await p.screenshot({ path: path.join(shots, `${name}-settings.png`), fullPage: w !== 1280 || true });
        if (w === 390 && font === 'md') {
          await p.click('[data-fold="appearance"]'); await p.click('[data-fold="privacy"]'); await p.waitForTimeout(250);
          await p.evaluate(() => document.querySelector('[data-section="privacy"]').scrollIntoView());
          await p.screenshot({ path: path.join(shots, `${name}-privacy-open.png`) });
        }
        await c.close();
      }
      return { ok: !fails.length, detail: fails.length ? fails.join(' | ') : '最小標題列高度／標題對比 ' + info.join('、') };
    });

    /* ============================================================ Y11 */
    await step('Y11', '內容不變', `每個區塊展開後的文字、按鈕與輸入元件和 v8.3.2（${OLD_REF}）完全相同（只差版本號、新增的更新紀錄與 v8.3.4 改寫的 iPhone／iPad 發音說明、v8.4.0 移除的首頁卡片選項與改寫的新手指南第 11 步）`, async () => {
      const snap = async (site, tag) => {
        const { c, p } = await newCtx(DESK, tag);
        await goSettings(p, '#/settings', site);
        if (await p.$('[data-fold-all]')) { await p.click('[data-fold-all]'); }
        await p.waitForTimeout(1500);
        const r = await p.evaluate(keys => {
          const o = {};
          const norm = s => s.replace(/\s+/g, ' ').trim();
          keys.forEach(k => {
            const sec = document.querySelector(`[data-section="${k}"]`);
            const body = sec.querySelector('.set-sec-body') || (() => { const cl = sec.cloneNode(true); const h = cl.querySelector('.section-head'); if (h) h.remove(); return cl; })();
            const ctrls = [...body.querySelectorAll('button, a[href], input, select, textarea, details > summary')].map(e => {
              const at = [...e.attributes].filter(a => /^(data-|type$|href$|id$|name$|value$|aria-pressed$|aria-label$)/.test(a.name) && a.name !== 'data-marker').map(a => `${a.name}=${a.value}`).sort().join(' ');
              return `${e.tagName.toLowerCase()}[${at}]${norm(e.textContent).slice(0, 40)}`;
            });
            o[k] = { text: norm(body.textContent), ctrls, visible: body.getClientRects().length > 0 };
          });
          return o;
        }, KEYS);
        await c.close();
        return r;
      };
      const oldS = await snap(OLD, 'Y11-old');
      const newS = await snap(base, 'Y11-new');
      const diffs = []; let nCtrl = 0;
      for (const k of KEYS) {
        let a = oldS[k].text, b = newS[k].text;
        if (k === 'about') { a = a.replace(/v8\.3\.2（Phase 8\.3\.2）/, 'VER').replace(/2026-12-14/, 'DATE'); b = b.replace(new RegExp(`v${SITE_VERSION.replace(/\./g, '\\.')}（Phase ${SITE_VERSION.replace(/\./g, '\\.')}）`), 'VER').replace(/更新日期\s*20\d\d-\d\d-\d\d/, '更新日期DATE'); }
        if (k === 'changelog') { const i = b.indexOf('v8.3.2・'); b = i >= 0 ? b.slice(i) : b; a = a.slice(a.indexOf('v8.3.2・')); }
        /* v8.3.4 改寫了「聽不到發音？」的 iPhone／iPad 步驟（刻意的內容修改），比對時略過這一段 */
        if (k === 'voice') { const cut = t => t.replace(/(聽不到發音？)\s*iPhone／iPad[\s\S]*?(Android)/, '$1 IOS-HELP $2'); a = cut(a); b = cut(b); }
        if (k === 'offline') { a = a.replace(/v8\.3\.2（build [0-9a-f]+）|v8\.3\.2/g, 'VER').replace(/已完成：VER，核心檔案[^需]*/, ''); b = b.replace(new RegExp(`v${SITE_VERSION.replace(/\./g, '\\.')}（build [0-9a-f]+）|v${SITE_VERSION.replace(/\./g, '\\.')}`, 'g'), 'VER').replace(/已完成：VER，核心檔案[^需]*/, ''); }
        /* v8.4.0 學習總覽改版（刻意的內容修改）：移除「外觀」的「首頁學習功能卡片」選項、改寫「恢復預設顯示設定」說明與新手指南第 11 步，比對時略過這三處 */
        let oc = oldS[k].ctrls, nc = newS[k].ctrls;
        if (k === 'appearance') { a = a.replace(/\s*首頁學習功能卡片學習總覽上[\s\S]*?依裝置展開收合/, ''); oc = oc.filter(x => !/data-home-tools/.test(x)); }
        if (k === 'privacy') { a = a.replace('動態效果與首頁卡片收合恢復預設', 'HOME-RESET'); b = b.replace('動態效果與首頁「詳細學習統計」收合恢復預設', 'HOME-RESET'); }
        /* v8.8.0 起：「瀏覽器儲存空間」是瀏覽器估計的實際用量（含離線檔案），新版離線檔案變大時四捨五入後可能不同（例：4.9 MB → 5.0 MB），比對時只確認格式 */
        if (k === 'privacy') { const use = /本站約使用 [\d.,]+ (?:KB|MB|GB)/; if (!use.test(a) || !use.test(b)) diffs.push('privacy 儲存空間格式'); a = a.replace(use, '本站約使用 USAGE'); b = b.replace(use, '本站約使用 USAGE'); }
        if (k === 'guide') { a = a.replace(/收合首頁功能卡片學習總覽右上方[\s\S]*?網站會記住妳的選擇。/, 'GUIDE-11'); b = b.replace(/查看詳細學習統計學習總覽下方[\s\S]*?網站會記住妳展開或收合的選擇。/, 'GUIDE-11'); oc = oc.map(x => x.replace('收合首頁功能卡片', 'GUIDE-11')); nc = nc.map(x => x.replace('查看詳細學習統計', 'GUIDE-11')); }
        /* v8.8.0 起：學習單位對照更新（feature 整併，mapHash 改變）時，字庫資訊的學習單位數、合併組數與「對照第 N 版」依設計改變；
           新版必須顯示目前對照檔的數字，舊版必須顯示舊對照檔的數字，其餘文字逐字比對 */
        if (CANON_CHANGED && (k === 'about' || k === 'privacy')) {
          const canonNums = (t, c, tag) => {
            const want = k === 'about' ? [`字義／例句${fmt(c.counts.canonicalSenses)}／`, `合併為一個學習單位（${fmt(c.counts.mergedGroups)} 組）`] : [`對照第 ${c.mapVersion} 版`];
            want.forEach(w => { if (!t.includes(w)) diffs.push(`${k} ${tag}沒有「${w}」`); });
            return t.replace(/字義／例句[\d,]+／/, '字義／例句UNITS／').replace(/合併為一個學習單位（[\d,]+ 組）/, '合併為一個學習單位（N 組）').replace(/對照第 \d+ 版/, '對照第 N 版');
          };
          a = canonNums(a, CANON_OLD, '舊版'); b = canonNums(b, CANON_NOW, '新版');
        }
        if (a !== b) diffs.push(`${k} 文字`);
        if (JSON.stringify(oc) !== JSON.stringify(nc)) diffs.push(`${k} 按鈕（舊 ${oldS[k].ctrls.length}／新 ${newS[k].ctrls.length}）`);
        if (!newS[k].visible) diffs.push(`${k} 未顯示`);
        nCtrl += newS[k].ctrls.length;
      }
      fs.writeFileSync(path.join(out, 'y11-sections.json'), JSON.stringify({ old: oldS, new: newS }, null, 1));
      return { ok: !diffs.length && nCtrl > 60, detail: `比對 11 個區塊、${nCtrl} 個按鈕／連結／輸入元件；不同 ${diffs.length ? diffs.join('、') : '無'}` };
    });

    /* ============================================================ Y12 */
    await step('Y12', '學習紀錄', `從 v8.3.2（${OLD_REF}）更新：同網域舊版留下的熟悉度、收藏、設定與篩選狀態，在新版開啟各頁與個人設定後完全相同；第一次開啟只展開「外觀」`, async () => {
      const { c, p } = await newCtx(DESK, 'Y12');
      const b0 = await boot(p, OLD + '#/');
      const v0 = ws(await p.textContent('.footer-ver'));
      const sd = await seed(p);
      await p.evaluate(() => { const k = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.theme = 'dark'; s.fontScale = 'lg'; localStorage.setItem(k, JSON.stringify(s)); });
      await p.goto(OLD + '#/library'); await p.waitForSelector('#count-library'); await p.fill('#search-library, .lib-search input, input[type="search"]', 'abandon').catch(() => {}); await p.waitForTimeout(600);
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true); await p.waitForTimeout(800);
      let a = await p.evaluate(dumpAll);
      const b1 = await boot(p, base + '#/');
      await p.waitForTimeout(1200);
      const v1 = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings'); await p.waitForSelector('.settings-view'); await p.waitForTimeout(400);
      const first = openKeys(await p.evaluate(secState));
      await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]'); await p.waitForTimeout(800);
      let b = await p.evaluate(dumpAll);
      const lv = await p.evaluate(async ids => { const S = await import(new URL('js/store.js', location.href).href); return ids.map(id => S.getSenseLevel(id)); }, sd.senses);
      await c.close();
      /* v8.8.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (CANON_CHANGED) [a, b, stripped] = DC.stripCanonUpgrade(a, b);
      const VOLATILE = ['gsatVocabLab.lastView.v1'];
      const diffs = [];
      for (const n of new Set([...Object.keys(a.idb), ...Object.keys(b.idb)])) if (JSON.stringify(a.idb[n]) !== JSON.stringify(b.idb[n])) diffs.push('IDB ' + n);
      for (const k of new Set([...Object.keys(a.ls), ...Object.keys(b.ls)])) if (!VOLATILE.includes(k) && a.ls[k] !== b.ls[k]) diffs.push('LS ' + k);
      const nSense = (b.idb.senseStates || []).length;
      const ok = b0 === true && b1 === true && v0 === 'v8.3.2' && v1 === `v${SITE_VERSION}` && sd.n > 0 && nSense >= 10 && !diffs.length
        && JSON.stringify(lv) === JSON.stringify(sd.levels) && JSON.stringify(first) === '["appearance"]';
      return { ok, detail: `${v0} → ${v1}；寫入 ${sd.n} 筆；senseStates ${nSense} 筆；localStorage ${Object.keys(a.ls).length} 個鍵；不同的項目 ${diffs.length ? diffs.join('、') : '無'}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；熟悉度 ${lv.join(',')}；新版第一次開啟設定展開 ${first.join(',')}` };
    });

    /* ============================================================ Y13 */
    await step('Y13', '版本與離線', `頁尾 v${SITE_VERSION}、版本更新紀錄最新為 ${SITE_VERSION}；離線快取 gsat-vocab-lab-${SITE_VERSION}-${BUILD} 含新版 settings.js 與 mine.css；離線時設定頁可以展開收合`, async () => {
      const { c, p } = await newCtx(DESK, 'Y13');
      await boot(p, base + '#/');
      const foot = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=changelog'); await p.waitForSelector('[data-section="changelog"] .changelog', { timeout: 15000 });
      const first = ws(await p.textContent('[data-section="changelog"] .changelog > li:first-child h3'));
      // v8.3.4 起最新一筆不再是 8.3.3：另外確認 8.3.3 的「可收合」紀錄仍在
      const h833 = ws((await p.$$eval('[data-section="changelog"] .changelog > li h3', hs => hs.map(h => h.textContent))).find(t => /v8\.3\.3・/.test(t)) || '');
      await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
      const want = `gsat-vocab-lab-${SITE_VERSION}-${BUILD}`;
      let keys = [];
      for (let i = 0; i < 60; i++) { keys = await p.evaluate(async () => (await caches.keys())); if (keys.includes(want)) break; await p.waitForTimeout(1000); }
      const hasCore = await p.evaluate(async k => { const c = await caches.open(k); const t = async f => { const r = await c.match(new URL(f, location.href).href); return r ? r.text() : ''; }; return (await t('js/views/settings.js')).includes('data-fold-all') && (await t('css/mine.css')).includes('.set-sec-head'); }, want);
      await c.setOffline(true);
      await p.goto(base + '#/settings'); await p.reload();
      await p.waitForSelector('.settings-view', { timeout: 20000 });
      await p.click('[data-fold="keys"]'); await p.waitForTimeout(200);
      const offOpen = openKeys(await p.evaluate(secState));
      await c.setOffline(false);
      await c.close();
      const ok = foot === `v${SITE_VERSION}` && first.startsWith(`v${SITE_VERSION}・`) && /可收合/.test(h833) && keys.includes(want) && hasCore && offOpen.includes('keys');
      return { ok, detail: `頁尾 ${foot}；最新更新紀錄「${first}」；8.3.3 紀錄「${h833}」；快取 ${keys.join(',')}（含新版檔案 ${hasCore}）；離線展開 ${offOpen.join(',')}` };
    });

    /* ============================================================ Y14 */
    await step('Y14', '錯誤', '以上所有頁面沒有 JavaScript 錯誤；網站沒有連到外部網址', async () => {
      return { ok: !errors.length && !external.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部請求 ${external.length}${external.length ? '：' + external.slice(0, 3).join(' | ') : ''}` };
    });
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'e2e-v8-3-3-results.json'), JSON.stringify({ version: SITE_VERSION, build: BUILD, at: new Date().toISOString(), results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
