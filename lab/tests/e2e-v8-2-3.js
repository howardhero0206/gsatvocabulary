/* ==========================================================================
   v8.2.3 端對端測試：測驗選項與個別字義星星收藏（Quiz Experience & Sense-level Bookmark Enhancement）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-2-3.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-2-3-out
   測試會在 repo 根目錄建立兩個暫存資料夾（結束時刪除，請加入 .git/info/exclude）：
     _old823/lab   origin/main（v8.2.2）的網站：升級保留收藏、選項卡片高度與 v8.2.2 比較
     _site6000/    模擬同網域的另一個網站（Vocabulary 6000 Lab 的替身，只用假資料；不讀取、不修改真正的 highschoolvocab6000）
   手機測試是 Playwright Chromium 的模擬（視窗大小、觸控、isMobile），不是 iPhone Safari／Android 實機驗收。
   ONLY=A01,B04 只跑部分項目；截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-2-3-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD = `${origin}/_old823/lab/`;
const SIB = `${origin}/_site6000/`;
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';
const LS_BACKUP = 'gsatVocabLab.progressBackup.v1';
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const TABLET = (w, h) => ({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const PHONE = w => ({ viewport: { width: w, height: w <= 320 ? 568 : w <= 375 ? 667 : w >= 430 ? 932 : 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });

/* 題目（字義 ID 來自字庫；學生回報的兩個例子） */
const SEE = 'R112-0171-O';          // see the point（英翻中四選一）
const PUP_O = 'R111-0011-O';        // puppet 木偶（原題字義）
const PUP_X = 'R111-0011-X1';       // puppet 傀儡（延伸字義）

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
/* 語音：記錄 speak() 呼叫（確認星星不會播放發音），不實際發聲 */
function speechSpy() {
  window.__spoken = [];
  try {
    if (window.speechSynthesis) {
      window.speechSynthesis.speak = u => { window.__spoken.push(u && u.text); setTimeout(() => { try { u.onend && u.onend(); } catch (e) { /* noop */ } }, 5); };
    }
  } catch (e) { /* noop */ }
}

function prepareOld() {
  const old = path.join(repo, '_old823');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', 'origin/main', 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
/* 同網域另一個網站的替身：自己的 Service Worker（scope /_site6000/）、快取、IndexedDB 與 localStorage */
function prepareSibling() {
  const dir = path.join(repo, '_site6000');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Sibling site (test double)</title><p>sibling</p>');
  fs.writeFileSync(path.join(dir, 'sw.js'), `self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open('vocab6000-lab-test-v1').then(c => c.put('/_site6000/probe.txt', new Response('six-thousand')))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});`);
  return () => fs.rmSync(dir, { recursive: true, force: true });
}

(async () => {
  const cleanOld = prepareOld();
  const cleanSib = prepareSibling();
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p, tag) => {
    p.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR_INTERNET_DISCONNECTED|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
  };
  const U = (site, rel) => new URL(rel, site).href;
  async function ready(p, site = base) {
    for (let i = 0; i < 150; i++) {
      const ok = await p.evaluate(async u => (await import(u)).isReady(), U(site, 'js/quiz/qstore.js')).catch(() => false);
      if (ok) return;
      await p.waitForTimeout(100);
    }
    throw new Error('quiz store not ready');
  }
  async function fresh(opts = {}) {
    const { site = base, ctxOpts = DESK, dark = false, ctx = null } = opts;
    const c = ctx || await browser.newContext({ ...ctxOpts, colorScheme: dark ? 'dark' : 'light' });
    if (!ctx) await c.addInitScript(speechSpy);
    const p = await c.newPage(); watch(p, opts.tag || 'p');
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats', { timeout: 30000 });
    await ready(p, site);
    if (dark) await setTheme(p, 'dark', site);
    return { c, p };
  }
  async function setTheme(p, t, site = base) {
    await p.evaluate(async ([u, t]) => { const s = await import(u); s.setSetting('theme', t); s.applyTheme && s.applyTheme(); }, [U(site, 'js/settings.js'), t]);
    await p.waitForFunction(t => document.documentElement.getAttribute('data-theme') === t, t);
  }
  /* 建立指定題目的作答草稿並開始作答：specs = [[題型, senseId, 正解位置], ...]；配對題 ['matching', [4 個 senseId]] */
  async function inject(p, specs, { style = 'practice', timing = { kind: 'none' }, site = base } = {}) {
    const id = await p.evaluate(async ([site, specs, style, timing]) => {
      const B = await import(site + 'js/quiz/builder.js'); const bank = await import(site + 'js/quiz/bank.js');
      const R = await import(site + 'js/quiz/runner.js'); const qs = await import(site + 'js/quiz/qstore.js');
      const G = await import(site + 'js/quiz/generate.js'); const D = await import(site + 'js/data.js');
      for (let i = 0; i < 150 && !qs.isReady(); i++) await new Promise(r => setTimeout(r, 100));
      let sd = 20261213; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; }; // 固定順序：同樣的題目每次選項排列相同
      const types = [...new Set(specs.map(s => s[0]).filter(t => t !== 'gsat-mock'))];
      await bank.loadBase(); await bank.loadTypes(types);
      const questions = specs.map(([t, sid, pos]) => {
        if (t === 'matching') {
          const m = G.composeMatching(G.buildIndex(D.getData()), sid.map(s => bank.autoQuestion('matching', s)), rnd, 4);
          return { questionId: 'matching:' + m.pairs.map(x => x.senseId).join('+'), type: 'matching', questionType: 'matching', senseId: m.pairs[0].senseId, entryId: m.pairs[0].entryId, source: 'lexicon-auto', reviewStatus: 'auto', validationStatus: 'passed', questionText: '配對英文字詞與中文字義', options: [], pairs: m.pairs, meaningOrder: m.meaningOrder, difficulty: null };
        }
        const q = t === 'gsat-mock' ? bank.mockAll().find(x => x.senseId === sid) : bank.autoQuestion(t, sid);
        if (!q) throw new Error('沒有題目 ' + t + ' ' + sid);
        return B.placeAnswer(B.snapshot(q), pos, rnd);
      });
      const d = R.newDraft({ questions, config: B.sanitizeConfig({ ...B.defaultConfig(), mode: 'custom', types }), style, timing, label: 'v8.2.3 測試', generator: 'test', seed: 'v823' });
      qs.saveDraft(d, { force: true });
      return d.attemptId;
    }, [site, specs, style, timing]);
    await p.goto(site + '#/quiz?run=' + encodeURIComponent(id));
    await p.waitForSelector('.qz-card', { timeout: 30000 });
    return id;
  }
  const draftOf = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_DRAFT);
  const curQ = async p => { const d = await draftOf(p); return d.questions[d.cur]; };
  async function answer(p, idx) {
    await p.locator('.qz-card').focus();
    await p.keyboard.press('abcd'[idx]);
    const btn = await p.$('[data-qz="check"]:not([disabled])');
    if (btn) await btn.click();
    await p.waitForSelector('.qz-feedback');
  }
  async function typeAnswer(p, text) { await p.fill('#qz-input', text); await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback'); }
  const favOf = (p, sid, site = base) => p.evaluate(async ([u, sid]) => (await import(u)).isSenseFav(sid), [U(site, 'js/store.js'), sid]);
  const favList = (p, site = base) => p.evaluate(async u => (await import(u)).allSenseRecs().filter(r => r.fav).map(r => r.id).sort(), U(site, 'js/store.js'));
  const senseRecs = (p, site = base) => p.evaluate(async u => JSON.stringify((await import(u)).allSenseRecs().map(r => [r.id, r.level, r.fav, r.firstStudiedAt, r.lastStudiedAt]).sort()), U(site, 'js/store.js'));
  const idbAll = (p, st) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), st);
  const lsSnapshot = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_BACKUP);
  const starState = (p, sel) => p.$eval(sel, b => b.getAttribute('aria-pressed'));
  const toastTexts = p => p.$$eval('.toast-stack .toast span', els => els.map(e => e.textContent));
  async function clickStar(p, sel, expect) {
    await p.click(sel);
    await p.waitForFunction(([s, e]) => { const b = document.querySelector(s); return b && b.getAttribute('aria-pressed') === e && !b.hasAttribute('aria-busy'); }, [sel, String(expect)], { timeout: 5000 });
  }
  const optStar = i => `.qz-card .qz-opt-wrap:nth-child(${i + 1}) .fav-star`;
  const relStar = sid => `.qz-related .fav-star[data-fav-sid="${sid}"]`;
  /* 截圖時暫時隱藏提示訊息（toast 會蓋住內容；提示文字另由各測試檢查），並把滑鼠移開，避免殘留的 hover 樣式 */
  async function shot(p, name, opts = {}) {
    try { await p.mouse.move(1, 1); } catch (e) { /* noop */ }
    await p.evaluate(() => document.querySelectorAll('.toast-stack').forEach(e => { e.style.visibility = 'hidden'; }));
    await p.screenshot({ path: path.join(shots, name), ...opts });
    await p.evaluate(() => document.querySelectorAll('.toast-stack').forEach(e => { e.style.visibility = ''; }));
  }

  /* ============================================================ A. 收藏功能 */
  await step('A01', '收藏功能', '收藏本題正確答案的字義（see the point）：星星變實心、顯示「已加入單字本」、紀錄為該 senseId', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3);
    const q = await curQ(p);
    await clickStar(p, optStar(3), true);
    const t = await toastTexts(p);
    const fav = await favOf(p, SEE);
    await p.waitForTimeout(400);
    const idb = (await idbAll(p, 'senseStates')).filter(r => r.id === SEE);
    await c.close();
    return { ok: q.options[3].senseId === SEE && fav && t.includes('已加入單字本') && idb.length === 1 && idb[0].fav === true, detail: `D 選項 ${q.options[3].text}（${q.options[3].senseId}）收藏 ${fav}；提示 ${t.join('／')}；IndexedDB ${idb.length} 筆 fav=${idb[0] && idb[0].fav}` };
  });

  await step('A02', '收藏功能', '收藏錯誤選項（自己選錯的答案）與 A03 未選擇的誘答選項：各自收藏對應字義，與正確答案無關', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 1);   // 故意選錯 B
    const q = await curQ(p);
    await clickStar(p, optStar(1), true);   // 選錯的答案
    await clickStar(p, optStar(0), true);   // 沒選的誘答
    const favs = await favList(p);
    const wrongMark = await p.$('.qz-opt-wrap:nth-child(2) .qz-opt.wrong .qz-mark.bad');
    await c.close();
    const ok = favs.includes(q.options[1].senseId) && favs.includes(q.options[0].senseId) && !favs.includes(SEE) && favs.length === 2 && !!wrongMark;
    return { ok, detail: `收藏 ${favs.join('、')}（B ${q.options[1].text}、A ${q.options[0].text}）；正確答案未被收藏 ${!favs.includes(SEE)}` };
  });
  // A03 與 A02 同一個流程（未選擇的誘答 = A 選項）
  if (!ONLY || ONLY.includes('A03')) rec('A03', '收藏功能', '收藏未選擇的誘答選項（見 A02 的 A 選項）', (results.find(r => r.id === 'A02') || {}).ok, '與 A02 同一個流程');

  await step('A04', '收藏功能', '答案解析「查看同一詞條的其他字義」：只收藏 puppet 的延伸字義「傀儡」，原題字義「木偶」不受影響；不需離開測驗頁或重新整理', async () => {
    const { c, p } = await fresh();
    await inject(p, [['cloze-choice', PUP_O, 0]]);
    await answer(p, 0);
    await p.click('.qz-related summary');
    const url0 = p.url();
    await clickStar(p, relStar(PUP_X), true);
    const open = await p.$eval('.qz-related', d => d.open);
    const main = await p.$eval('[data-qz="fav"]', b => b.textContent.trim());
    const r = { x: await favOf(p, PUP_X), o: await favOf(p, PUP_O) };
    await c.close();
    return { ok: r.x && !r.o && open && /收藏這個字義/.test(main) && url0 === p.url(), detail: `傀儡 ${r.x}、木偶 ${r.o}；展開區仍開著 ${open}；主要按鈕「${main}」` };
  });

  await step('A05', '收藏功能', '同一單字兩個字義分別收藏（木偶用主要按鈕、傀儡用星星），再取消其中一個（A06），另一個不受影響', async () => {
    const { c, p } = await fresh();
    await inject(p, [['cloze-choice', PUP_O, 0]]);
    await answer(p, 0);
    await p.click('.qz-related summary');
    await p.click('[data-qz="fav"]');
    await p.waitForSelector('[data-qz="fav"][aria-pressed="true"]');
    await clickStar(p, relStar(PUP_X), true);
    const both = [await favOf(p, PUP_O), await favOf(p, PUP_X)];
    await clickStar(p, relStar(PUP_X), false);
    const t = await toastTexts(p);
    const after = [await favOf(p, PUP_O), await favOf(p, PUP_X)];
    await p.waitForTimeout(400);
    const idb = (await idbAll(p, 'senseStates')).filter(r => r.entryId === 'E00596').map(r => `${r.id}:${r.fav}`).sort();
    await c.close();
    rec('A06', '收藏功能', '取消其中一個字義的收藏，其他收藏不受影響', after[0] === true && after[1] === false && t.includes('已取消收藏'), `取消傀儡後：木偶 ${after[0]}、傀儡 ${after[1]}；提示 ${t.join('／')}`);
    return { ok: both[0] && both[1] && idb.length === 2, detail: `木偶 ${both[0]}、傀儡 ${both[1]}；IndexedDB ${idb.join('、')}` };
  });

  await step('A07', '收藏功能', '主要「收藏這個字義」按鈕與正確答案選項的星星（同一個 senseId）即時同步，雙向', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 2]]);
    await answer(p, 2);
    await p.click('[data-qz="fav"]');
    await p.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', optStar(2));
    const a = { star: await starState(p, optStar(2)), main: (await p.textContent('[data-qz="fav"]')).trim() };
    await clickStar(p, optStar(2), false);
    const b = { main: (await p.textContent('[data-qz="fav"]')).trim(), pressed: await p.getAttribute('[data-qz="fav"]', 'aria-pressed') };
    await c.close();
    return { ok: a.star === 'true' && a.main === '已收藏' && b.main === '收藏這個字義' && b.pressed === 'false', detail: `按主要按鈕 → 星星 ${a.star}、按鈕「${a.main}」；按星星取消 → 按鈕「${b.main}」(${b.pressed})` };
  });

  await step('A08', '收藏功能', '重複點擊（含快速連點）不產生重複紀錄：每個字義只有一筆 senseStates、單字本不重複', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3);
    for (let i = 0; i < 5; i++) await clickStar(p, optStar(0), i % 2 === 0);   // 收藏、取消…共 5 次 → 收藏
    await p.click(optStar(1)); await p.click(optStar(1)); await p.click(optStar(1)); // 快速連點
    await p.waitForTimeout(800);
    const q = await curQ(p);
    const idb = await idbAll(p, 'senseStates');
    const ids = idb.map(r => r.id);
    const dup = ids.length - new Set(ids).size;
    const snap = await lsSnapshot(p);
    const s1 = await favOf(p, q.options[1].senseId);
    const star1 = await starState(p, optStar(1));
    const smart = await p.evaluate(async u => { const m = await import(u); return m.resolve('smart:fav').ids; }, U(base, 'js/mine/smart.js'));
    await c.close();
    const ok = dup === 0 && (await Promise.resolve(true)) && smart.length === new Set(smart).size && String(s1) === star1 && smart.includes(q.options[0].senseId) && Object.keys(snap.s).length === ids.length;
    return { ok, detail: `IndexedDB ${ids.length} 筆、重複 ${dup}；快速連點後紀錄 ${s1}＝星星 ${star1}；我的收藏 ${smart.length} 個字義（不重複）` };
  });

  await step('A09', '收藏功能', '沒有有效 senseId 的選項不顯示星星：詞性辨識、學測模擬題、熟字僻義與介系詞自行撰寫的誘答、字庫不存在的 ID', async () => {
    const { c, p } = await fresh();
    const pick = await p.evaluate(async site => {
      const bank = await import(site + 'js/quiz/bank.js'); await bank.loadBase(); await bank.loadTypes(['pos-choice', 'rare-sense', 'preposition']);
      const first = t => bank.autoQuestionsOf(t).find(q => bank.usable(q)) || bank.autoQuestionsOf(t)[0];
      const mock = bank.mockAll().find(q => bank.usable(q));
      return { pos: first('pos-choice').senseId, rare: first('rare-sense').senseId, prep: first('preposition').senseId, mock: mock ? mock.senseId : null };
    }, base);
    const specs = [['pos-choice', pick.pos, 0], ['rare-sense', pick.rare, 1], ['preposition', pick.prep, 2]];
    if (pick.mock) specs.push(['gsat-mock', pick.mock, 3]);
    await inject(p, specs);
    const counts = [];
    for (let i = 0; i < specs.length; i++) {
      await answer(p, (specs[i][2] + 1) % 4);
      const q = await curQ(p);
      const stars = await p.$$eval('.qz-card .qz-options .fav-star', b => b.map(x => x.dataset.favSid));
      counts.push(`${q.type} ${stars.length}`);
      const want = q.options.filter(o => o.senseId).map(o => o.senseId);
      if (JSON.stringify(stars) !== JSON.stringify(want)) { await c.close(); return { ok: false, detail: `${q.type} 星星 ${stars.join(',')} ≠ ${want.join(',')}` }; }
      if (i < specs.length - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(80); }
    }
    // 字庫不存在的 senseId：改寫草稿中一個誘答選項
    await c.close();
    const { c: c2, p: p2 } = await fresh();
    const id = await inject(p2, [['meaning-choice', SEE, 3]]);
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats'); await p2.waitForTimeout(400);
    await p2.evaluate(([k, id]) => { const d = JSON.parse(localStorage.getItem(k)); d.questions[0].options[0].senseId = 'R999-9999-O'; delete d.questions[0].options[1].senseId; d.rev += 50; d.ownerAt = 0; localStorage.setItem(k, JSON.stringify(d)); }, [LS_DRAFT, id]);
    await p2.goto(base + '#/quiz?run=' + id); await p2.waitForSelector('.qz-card');
    await answer(p2, 3);
    const s2 = await p2.$$eval('.qz-card .qz-opt-wrap', ws => ws.map(w => (w.querySelector('.fav-star') ? w.querySelector('.fav-star').dataset.favSid : '-')));
    await c2.close();
    const ok = s2[0] === '-' && s2[1] === '-' && s2[2] !== '-' && s2[3] === SEE;
    return { ok, detail: `${counts.join('、')}（只有字庫字義的選項有星星${pick.mock ? '' : '；學測模擬題未開放，略過'}）；假 ID／無 ID：${s2.join(' | ')}` };
  });

  await step('A10', '收藏功能', '收藏寫入失敗（模擬 IndexedDB 與 localStorage 都無法寫入）：不顯示成功，星星與紀錄還原，顯示簡短錯誤提示', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3);
    await p.evaluate(k => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...a) { if (window.__failFav && this.name === 'senseStates') throw new DOMException('模擬儲存空間不足', 'QuotaExceededError'); return put.apply(this, a); };
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, v) { if (window.__failFav && key === k) throw new DOMException('模擬儲存空間不足', 'QuotaExceededError'); return set.call(this, key, v); };
      window.__failFav = true;
    }, LS_BACKUP);
    const q = await curQ(p);
    const sid = q.options[0].senseId;
    await p.click(optStar(0));
    await p.waitForFunction(s => { const b = document.querySelector(s); return b && !b.hasAttribute('aria-busy'); }, optStar(0));
    await p.waitForTimeout(200);
    const t = await toastTexts(p);
    const st = { star: await starState(p, optStar(0)), fav: await favOf(p, sid) };
    await p.evaluate(() => { window.__failFav = false; });
    await p.reload(); await p.waitForSelector('.qz-card'); await ready(p);
    const afterReload = await favOf(p, sid);
    // 恢復正常後可以成功收藏
    await answer(p, 3).catch(() => {});
    await clickStar(p, optStar(0), true);
    const okNow = await favOf(p, sid);
    await c.close();
    const ok = st.star === 'false' && st.fav === false && t.some(x => /沒有儲存成功/.test(x)) && !t.includes('已加入單字本') && afterReload === false && okNow;
    return { ok, detail: `失敗後星星 ${st.star}、紀錄 ${st.fav}；提示 ${t.join('／')}；重新整理後 ${afterReload}；恢復後收藏 ${okNow}` };
  });

  /* ============================================================ B. 測驗流程 */
  await step('B01', '測驗流程', '點擊星星不觸發選項、作答、下一題、發音或展開：外層元素收不到點擊事件，作答內容與題號不變（B02 不提交答案）', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 1]]);
    await answer(p, 1);
    const before = await draftOf(p);
    await p.evaluate(() => {
      window.__outer = { opt: 0, body: 0, card: 0 };
      document.querySelectorAll('.qz-opt').forEach(o => o.addEventListener('click', () => window.__outer.opt++));
      document.querySelector('.qz-body').addEventListener('click', () => window.__outer.body++);
      document.querySelector('.qz-card').addEventListener('click', () => window.__outer.card++);
      window.__spoken = [];
    });
    for (let i = 0; i < 4; i++) await clickStar(p, optStar(i), true);
    await p.click('.qz-related summary').catch(() => {});
    const outer = await p.evaluate(() => ({ ...window.__outer }));
    const after = await draftOf(p);
    const spoken = await p.evaluate(() => window.__spoken.length);
    const core = d => JSON.stringify(d.answers.map(a => [a.value, !!a.checked, !!a.locked, a.result || null, a.at || null]));
    const same = core(before) === core(after) && before.cur === after.cur;
    const onResult = /result=/.test(p.url());
    await c.close();
    // 點 summary 會讓 body／card 收到 1 次點擊（對照組），星星的 4 次都不會
    const ok = outer.opt === 0 && outer.body <= 1 && outer.card <= 1 && same && spoken === 0 && !onResult && after.favAdded.length === 4;
    rec('B02', '測驗流程', '點擊星星不提交答案、不進入下一題、不交卷', same && !onResult && after.cur === 0, `題號 ${before.cur + 1} → ${after.cur + 1}；作答內容相同 ${same}；在結果頁 ${onResult}`);
    return { ok, detail: `外層收到點擊：選項 ${outer.opt}、作答區 ${outer.body}、題目卡 ${outer.card}（只有對照的 summary 點擊）；發音 ${spoken} 次；本次新增收藏 ${after.favAdded.length}` };
  });

  await step('B03', '測驗流程', '收藏不改變計分與答題紀錄：交卷後成績、quizResults、錯題本與未收藏時相同', async () => {
    const run = async withStars => {
      const { c, p } = await fresh();
      await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 1], ['word-choice', 'R113-0174-O', 2]]);
      const picks = [3, 0, 2];
      for (let i = 0; i < 3; i++) {
        await answer(p, picks[i]);
        if (withStars) { await clickStar(p, optStar(0), true); await clickStar(p, optStar(1), true); if (i === 1) { await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true); } }
        await p.click('[data-qz="next"]');
        await p.waitForTimeout(80);
      }
      await p.waitForSelector('.qz-score', { timeout: 20000 });
      const r = await idbAll(p, 'quizResults');
      const meta = await idbAll(p, 'meta');
      const att = meta.find(m => /^quizAttempt:/.test(m.key)).value;
      await c.close();
      return { score: JSON.stringify({ ...att.score, durationMs: 0, avgMs: 0 }), graded: JSON.stringify(att.graded), results: JSON.stringify(r.map(x => [x.senseId, x.type, x.outcome, x.points, x.correct]).sort()), fav: att.favAdded };
    };
    const a = await run(false), b = await run(true);
    const ok = a.score === b.score && a.graded === b.graded && a.results === b.results && b.fav.length >= 4 && a.fav.length === 0;
    return { ok, detail: `成績相同 ${a.score === b.score}（${JSON.parse(b.score).correct}/3）；判分相同 ${a.graded === b.graded}；quizResults 相同 ${a.results === b.results}；有收藏的那次「新增收藏」${b.fav.length} 個` };
  });

  await step('B04', '測驗流程', '收藏不影響計時：整份限時倒數持續、不會暫停；焦點在星星上按空白鍵只切換收藏、不暫停測驗', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 1]], { timing: { kind: 'whole', wholeSec: 300 } });
    await answer(p, 3);
    const clock = () => p.$eval('[data-clock]', e => e.textContent.trim());
    const sec = s => { const [m, x] = s.split(':').map(Number); return m * 60 + x; };
    const t0 = Date.now(); const c0 = await clock();
    for (let i = 0; i < 4; i++) await clickStar(p, optStar(i), true);
    await p.focus(optStar(0));
    await p.keyboard.press(' ');
    await p.waitForFunction(s => { const b = document.querySelector(s); return b.getAttribute('aria-pressed') === 'false' && !b.hasAttribute('aria-busy'); }, optStar(0));
    await p.keyboard.press('Enter');
    await p.waitForFunction(s => { const b = document.querySelector(s); return b.getAttribute('aria-pressed') === 'true' && !b.hasAttribute('aria-busy'); }, optStar(0));
    await p.waitForTimeout(2200);
    const c1 = await clock(); const wall = (Date.now() - t0) / 1000;
    const paused = !!(await p.$('.qz-paused'));
    const d = await draftOf(p);
    await c.close();
    const dropped = sec(c0) - sec(c1);
    const ok = !paused && !d.paused && dropped >= Math.floor(wall) - 1 && dropped <= Math.ceil(wall) + 1;
    return { ok, detail: `倒數 ${c0} → ${c1}（減少 ${dropped} 秒、實際經過 ${wall.toFixed(1)} 秒）；暫停 ${paused || d.paused}` };
  });

  await step('B05', '測驗流程', '收藏後上一題、下一題、題號導覽照常；回到前一題時星星狀態正確', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 1], ['word-choice', 'R113-0174-O', 0]]);
    await answer(p, 3); await clickStar(p, optStar(0), true);
    await p.click('[data-qz="next"]'); await p.waitForTimeout(80);
    await answer(p, 1); await clickStar(p, optStar(1), true);
    await p.click('[data-qz="prev"]'); await p.waitForTimeout(80);
    const back = { cur: (await draftOf(p)).cur, s0: await starState(p, optStar(0)), s3: await starState(p, optStar(3)) };
    await p.click('[data-qz="nav"]'); await p.click('[data-go="2"]'); await p.waitForTimeout(80);
    const jump = (await draftOf(p)).cur;
    const runStars = await p.$$eval('.qz-card [data-fav-sid]', b => b.length);
    await c.close();
    const ok = back.cur === 0 && back.s0 === 'true' && back.s3 === 'false' && jump === 2 && runStars === 0;
    return { ok, detail: `上一題回到第 ${back.cur + 1} 題，A 星星 ${back.s0}、D 星星 ${back.s3}；題號導覽到第 ${jump + 1} 題（尚未作答，星星 ${runStars} 個）` };
  });

  /* 混合測驗（由網站實際的設定頁開始）：B06、B09、B10 */
  let mixedAttempt = null, mixedCtx = null;
  await step('B06', '測驗流程', '混合題型測驗（網站實際出題）：每題作答前沒有星星，作答後只有字庫字義的選項有星星；收藏後照常完成測驗', async () => {
    const { c, p } = await fresh();
    await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 20000 });
    await p.click('.qz-setup [data-cfg="mode"][data-v="mixed"]');
    await p.click('.qz-setup [data-cfg="size"][data-v="custom"]');
    await p.fill('[data-cfg-input="customSize"]', '24'); await p.waitForTimeout(700);
    await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 30000 });
    const d0 = await draftOf(p);
    const types = new Set(); let leak = 0, mismatch = 0, starred = 0; const per = {};
    for (let i = 0; i < d0.questions.length; i++) {
      const q = (await draftOf(p)).questions[i];
      types.add(q.type);
      leak += await p.$$eval('.qz-card [data-fav-sid], .qz-card .fav-star', b => b.length);
      if (q.type === 'matching') {
        const val = await p.$$eval('.qz-mm', ms => ms.length);
        for (let k = 0; k < 4; k++) { await p.click(`[data-mw="${k}"]`); await p.click(`[data-mm="${(k + 1) % val}"]`); }
        await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
        const s = await p.$$eval('.qz-match-key .fav-star', b => b.map(x => x.dataset.favSid));
        if (JSON.stringify(s) !== JSON.stringify(q.pairs.map(x => x.senseId))) mismatch++;
        per.matching = (per.matching || 0) + s.length;
        if (s.length) { await clickStar(p, `.qz-match-key .fav-star[data-fav-sid="${s[0]}"]`, true); starred++; }
      } else if (q.options && q.options.length === 4) {
        await answer(p, i % 4);
        const s = await p.$$eval('.qz-card .qz-opt-wrap', ws => ws.map(w => (w.querySelector('.fav-star') ? w.querySelector('.fav-star').dataset.favSid : null)));
        const want = q.options.map(o => o.senseId || null);
        const got = s.length ? s : [null, null, null, null];
        if (JSON.stringify(got) !== JSON.stringify(want)) mismatch++;
        per[q.type] = (per[q.type] || 0) + got.filter(Boolean).length;
        const k = got.findIndex((x, j) => x && j !== q.correctIndex);
        if (k >= 0) { await clickStar(p, optStar(k), true); starred++; }
      } else {
        await typeAnswer(p, i % 2 ? q.correctAnswer : 'zzqx');
      }
      await p.click('[data-qz="next"]'); await p.waitForTimeout(60);
    }
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    mixedAttempt = (new URL(p.url())).hash.match(/result=([^&]+)/)[1];
    const meta = await idbAll(p, 'meta');
    const att = meta.find(m => m.key === 'quizAttempt:' + decodeURIComponent(mixedAttempt)).value;
    mixedCtx = c;   // B07 在同一個瀏覽器環境接著做錯題重測
    rec('B09', '測驗流程', '作答前不洩漏答案或隱藏字義：混合測驗每一題作答前都沒有星星、字義說明或收藏狀態', leak === 0, `${d0.questions.length} 題作答前星星／收藏元素共 ${leak} 個`);
    rec('B10', '測驗流程', '選項隨機排列後仍收藏正確字義：每個星星的 senseId 與同一個選項（作答快照）的 senseId 相同', mismatch === 0, `${d0.questions.length} 題逐一比對，不一致 ${mismatch}；各題型星星數 ${Object.entries(per).map(([k, v]) => `${k} ${v}`).join('、')}`);
    const ok = types.size >= 5 && mismatch === 0 && leak === 0 && att.questions.length === d0.questions.length && att.favAdded.length === starred;
    return { ok, detail: `${d0.questions.length} 題、${types.size} 種題型（${[...types].join('、')}）；作答後收藏 ${starred} 個，全部記入「新增收藏」${att.favAdded.length}` };
  });

  await step('B07', '測驗流程', '錯題重測：從結果頁開始錯題重測，作答後可收藏選項，完成後結果正常', async () => {
    if (!mixedAttempt || !mixedCtx) return { ok: false, detail: '需要 B06' };
    const c = mixedCtx;
    const p = await c.newPage(); watch(p, 'b07');
    await p.goto(base + '#/quiz?result=' + mixedAttempt); await p.waitForSelector('.qz-score', { timeout: 20000 }); await ready(p);
    const n = Number(((await p.textContent('[data-res="retest-wrong"]')).match(/（(\d+)）/) || [])[1] || 0);
    await p.click('[data-res="retest-wrong"]');
    await p.waitForSelector('.qz-card', { timeout: 30000 });
    const d = await draftOf(p);
    let stars = 0, leak = 0;
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i];
      leak += await p.$$eval('.qz-card [data-fav-sid]', b => b.length);
      if (q.type === 'matching') { for (let k = 0; k < 4; k++) { await p.click(`[data-mw="${k}"]`); await p.click(`[data-mm="${k}"]`); } await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback'); }
      else if (q.options && q.options.length === 4) { await answer(p, q.correctIndex); const s = await p.$$('.qz-card .qz-opt-wrap .fav-star'); stars += s.length; if (s.length) await s[0].click(); }
      else await typeAnswer(p, q.correctAnswer);
      await p.waitForTimeout(150);
      await p.click('[data-qz="next"]'); await p.waitForTimeout(60);
    }
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    const score = await p.textContent('.qz-score-sub');
    await c.close();
    return { ok: n > 0 && d.questions.length > 0 && leak === 0 && stars > 0 && d.retakeOf !== undefined, detail: `錯題 ${n} 題 → 重測 ${d.questions.length} 題；作答前星星 ${leak}；作答後選項星星 ${stars} 個；${score.trim()}` };
  });

  await step('B08', '測驗流程', '測驗結果回顧（考試模式交卷後）：作答期間完全沒有星星；結果頁與完整試卷的選項、同詞條字義、配對都可收藏，主要按鈕同步', async () => {
    const { c, p } = await fresh();
    const pairsIds = await p.evaluate(async site => { const bank = await import(site + 'js/quiz/bank.js'); await bank.loadTypes(['matching']); return bank.autoQuestionsOf('matching').filter(q => bank.usable(q)).slice(200, 230).map(q => q.senseId); }, base);
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 1], ['matching', pairsIds, 0]], { style: 'exam' });
    let leak = 0;
    await p.locator('.qz-card').focus(); await p.keyboard.press('a'); leak += await p.$$eval('[data-fav-sid]', b => b.length);
    await p.click('[data-qz="next"]'); await p.locator('.qz-card').focus(); await p.keyboard.press('c'); leak += await p.$$eval('[data-fav-sid]', b => b.length);
    await p.click('[data-qz="next"]'); for (let k = 0; k < 4; k++) { await p.click(`[data-mw="${k}"]`); await p.click(`[data-mm="${k}"]`); } leak += await p.$$eval('[data-fav-sid]', b => b.length);
    await p.click('[data-qz="submit"]'); await p.click('.modal button:has-text("確定交卷")');
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    await p.click('[data-res-filter="all"]');
    const item = i => `.qz-item[data-i="${i}"]`;
    for (let i = 0; i < 3; i++) await p.$eval(item(i), d => { d.open = true; });
    const s0 = await p.$$eval(`${item(0)} .qz-opt-wrap .fav-star`, b => b.map(x => x.dataset.favSid));
    await clickStar(p, `${item(0)} .qz-opt-wrap:nth-child(4) .fav-star`, true);   // 正確答案 D（see the point）
    const main0 = (await p.textContent(`${item(0)} [data-res="fav"]`)).trim();
    await p.click(`${item(1)} .qz-related summary`);
    await clickStar(p, `${item(1)} ${relStar(PUP_X)}`, true);
    const m = await p.$$eval(`${item(2)} .qz-match-key .fav-star`, b => b.map(x => x.dataset.favSid));
    await clickStar(p, `${item(2)} .qz-match-key .fav-star[data-fav-sid="${m[1]}"]`, true);
    await p.click(`${item(0)} [data-res="fav"]`);
    await p.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'false', `${item(0)} .qz-opt-wrap:nth-child(4) .fav-star`);
    const favs = await favList(p);
    await p.click('[data-res="paper"]'); await p.waitForSelector('.qz-paper');
    const paperStars = await p.$$eval('.qz-paper .fav-star', b => b.length);
    const paperOn = await p.$$eval('.qz-paper .fav-star[aria-pressed="true"]', b => b.map(x => x.dataset.favSid));
    await c.close();
    const ok = leak === 0 && s0.length === 4 && main0 === '已收藏' && favs.includes(PUP_X) && favs.includes(m[1]) && !favs.includes(SEE) && paperStars >= 8 && paperOn.includes(m[1]);
    return { ok, detail: `作答期間星星 ${leak}；結果頁選項星星 ${s0.length}、按星星後主要按鈕「${main0}」、按主要按鈕後星星取消；收藏 ${favs.join('、')}；完整試卷星星 ${paperStars} 個（已收藏 ${paperOn.length}）` };
  });

  /* ============================================================ C. 單字本及資料保存 */
  await step('C01', '單字本', '新收藏出現在單字本：「收藏單字」顯示各字義的詞性、中文與熟悉度，只有收藏的字義是實心星號；智慧單字本「我的收藏」只含收藏的字義', async () => {
    const { c, p } = await fresh({ ctxOpts: { ...PHONE(390), deviceScaleFactor: 2 } });
    await inject(p, [['cloze-choice', PUP_O, 0], ['meaning-choice', SEE, 3]]);
    await answer(p, 0); await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    await p.click('[data-qz="next"]'); await answer(p, 1);
    const q = await curQ(p);
    await clickStar(p, optStar(1), true); await clickStar(p, optStar(3), true);
    await p.goto(base + '#/my'); await p.waitForSelector('.entry-card, .entry, [data-eid]', { timeout: 15000 }); await p.waitForTimeout(600);
    const card = await p.evaluate(() => [...document.querySelectorAll('[data-sid]')].filter(b => b.matches('[data-act="sfav"]')).map(b => [b.dataset.sid, b.getAttribute('aria-pressed')]));
    const on = card.filter(x => x[1] === 'true').map(x => x[0]).sort();
    await p.evaluate(() => { const el = [...document.querySelectorAll('h3, .entry-word, .ew, b, strong')].find(e => /^puppet$/.test(e.textContent.trim())); if (el) el.scrollIntoView({ block: 'start' }); });
    await p.waitForTimeout(300);
    await shot(p, 'mobile-light-07-wordbook.png');
    await p.goto(base + '#/my?tab=list&id=smart%3Afav'); await p.waitForTimeout(1200);
    const smart = await p.evaluate(async u => (await import(u)).resolve('smart:fav').ids.sort(), U(base, 'js/mine/smart.js'));
    await shot(p, 'mobile-light-08-wordbook-smart-fav.png');
    await setTheme(p, 'dark');
    await p.goto(base + '#/my'); await p.waitForTimeout(900);
    await p.evaluate(() => { const el = [...document.querySelectorAll('h3, .entry-word, .ew, b, strong')].find(e => /^puppet$/.test(e.textContent.trim())); if (el) el.scrollIntoView({ block: 'start' }); });
    await p.waitForTimeout(300);
    await shot(p, 'mobile-dark-07-wordbook.png');
    await c.close();
    const want = [PUP_X, q.options[1].senseId, SEE].sort();
    return { ok: JSON.stringify(on) === JSON.stringify(want) && JSON.stringify(smart) === JSON.stringify(want) && card.some(x => x[0] === PUP_O && x[1] === 'false'), detail: `收藏單字頁實心星號 ${on.join('、')}；木偶仍是空心 ${card.some(x => x[0] === PUP_O && x[1] === 'false')}；我的收藏 ${smart.length} 個字義` };
  });

  await step('C02', '單字本', '收藏的字義可用既有單字卡複習：從「我的收藏」開始單字卡，牌組就是收藏的字義', async () => {
    const { c, p } = await fresh();
    await inject(p, [['cloze-choice', PUP_O, 0]]);
    await answer(p, 0); await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    await p.goto(base + '#/my?tab=list&id=smart%3Afav'); await p.waitForTimeout(1200);
    await p.evaluate(async u => { const m = await import(u); m.launchList('smart:fav', 'flashcards'); }, U(base, 'js/mine/launch.js'));
    await p.waitForSelector('.modal'); await p.click('.modal button:has-text("英翻中")');
    await p.waitForFunction(() => /flashcards/.test(location.hash), null, { timeout: 15000 });
    await p.waitForSelector('.fc-card, .fc-stage, .fc-study', { timeout: 20000 });
    await p.waitForTimeout(600);
    const sess = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1') || 'null'));
    const ids = sess ? (sess.cards || sess.deck || []).map(x => x.k || x.senseId || x.id) : [];
    const front = (await p.textContent('.fc-card, .fc-stage')).replace(/\s+/g, ' ').slice(0, 60);
    await c.close();
    return { ok: ids.length === 1 && ids[0] === PUP_X && /puppet/.test(front), detail: `單字卡牌組 ${ids.join('、')}；第一張「${front.trim()}」` };
  });

  await step('C03', '資料保存', '重新整理頁面後收藏保留（記憶體、IndexedDB、localStorage 備援快照三處一致）；C04 關閉並重新開啟已安裝的 App（Service Worker 控制）後保留', async () => {
    const { c, p } = await fresh();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3); await clickStar(p, optStar(0), true); await clickStar(p, optStar(3), true);
    const q = await curQ(p);
    const want = [q.options[0].senseId, SEE].sort();
    await p.reload(); await p.waitForSelector('.qz-card'); await ready(p);
    const a = await favList(p);
    const idb = (await idbAll(p, 'senseStates')).filter(r => r.fav).map(r => r.id).sort();
    const ls = Object.entries((await lsSnapshot(p)).s).filter(([, v]) => v[1] === 1).map(([k]) => k).sort();
    const starsNow = await p.$$eval('.qz-opt-wrap .fav-star[aria-pressed="true"]', b => b.map(x => x.dataset.favSid).sort());
    await p.close();
    const p2 = await c.newPage(); watch(p2, 'c04');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats'); await ready(p2);
    const ctl = await p2.evaluate(() => !!navigator.serviceWorker.controller);
    const b = await favList(p2);
    await c.close();
    const ok1 = JSON.stringify(a) === JSON.stringify(want) && JSON.stringify(idb) === JSON.stringify(want) && JSON.stringify(ls) === JSON.stringify(want) && JSON.stringify(starsNow) === JSON.stringify(want);
    rec('C04', '資料保存', '關閉並重新開啟（Service Worker 控制的頁面，模擬已安裝 App）後收藏保留', ctl && JSON.stringify(b) === JSON.stringify(want), `重新開啟由 Service Worker 控制 ${ctl}；收藏 ${b.join('、')}`);
    return { ok: ok1, detail: `重新整理後：記憶體 ${a.join('、')}；IndexedDB ${idb.length}；localStorage ${ls.length}；星星實心 ${starsNow.length}` };
  });

  await step('C05', '資料保存', '離線（飛航模式）：繼續已開始的測驗、收藏與取消收藏都正常；關閉後離線重開、恢復連線後都保留', async () => {
    const { c, p } = await fresh();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    const id = await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 0]]);
    await c.setOffline(true);
    await p.goto(base + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 }); await ready(p);
    await p.goto(base + '#/quiz?run=' + encodeURIComponent(id)); await p.waitForSelector('.qz-card');
    const online = await p.evaluate(() => navigator.onLine);
    await answer(p, 3);
    const q = await curQ(p);
    await clickStar(p, optStar(0), true); await clickStar(p, optStar(3), true); await clickStar(p, optStar(3), false);
    await p.click('[data-qz="next"]'); await answer(p, 0);
    await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    const want = [q.options[0].senseId, PUP_X].sort();
    const a = await favList(p);
    await p.close();
    const p2 = await c.newPage(); watch(p2, 'c05');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats', { timeout: 20000 }); await ready(p2);
    const b = await favList(p2);
    await c.setOffline(false);
    await p2.reload(); await p2.waitForSelector('.home-stats, .stats'); await ready(p2);
    const d = await favList(p2);
    await c.close();
    const ok = !online && [a, b, d].every(x => JSON.stringify(x) === JSON.stringify(want));
    return { ok, detail: `離線中 navigator.onLine=${online}；收藏 ${a.join('、')}；離線重開 ${b.length} 個；恢復連線 ${d.length} 個` };
  });

  await step('C06', '資料保存', 'JSON 備份匯出與還原：備份（格式 v6）含個別字義收藏；在另一個環境匯入後收藏完全相同、熟悉度不變', async () => {
    const { c, p } = await fresh();
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'R111-0011-O', entryId: 'E00596', level: 3 }], 't'); }, U(base, 'js/store.js'));
    await inject(p, [['cloze-choice', PUP_O, 0], ['meaning-choice', SEE, 3]]);
    await answer(p, 0); await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    await p.click('[data-qz="next"]'); await answer(p, 2); await clickStar(p, optStar(1), true);
    const want = await senseRecs(p);
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.setting-actions [data-act="export"]')]);
    const fp = path.join(out, 'c06-backup.json'); await dl.saveAs(fp);
    const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
    await c.close();
    const inFile = j.senses.filter(s => s.fav).map(s => s.id).sort();
    const { c: c2, p: p2 } = await fresh();
    await p2.goto(base + '#/settings?section=privacy'); await p2.waitForSelector('#import-file', { state: 'attached' });
    await p2.setInputFiles('#import-file', fp);
    for (let i = 0; i < 60; i++) {
      await p2.waitForTimeout(200);
      const m = await p2.$('.modal'); if (!m) { if (i > 10) break; continue; }
      const title = ((await p2.textContent('.modal h2, .modal .modal-title').catch(() => '')) || '').trim();
      if (/匯入學習紀錄/.test(title)) { await p2.check('.modal input[name="imode"][value="merge"]').catch(() => {}); await p2.click('.modal button:text-is("匯入")'); }
      else await p2.click('.modal .modal-actions button:last-child, .modal button.primary').catch(() => {});
    }
    await p2.waitForTimeout(1500);
    const got = await senseRecs(p2);
    await c2.close();
    return { ok: j.formatVersion === 6 && inFile.length === 2 && inFile.includes(PUP_X) && got === want, detail: `備份 v${j.formatVersion}，收藏字義 ${inFile.join('、')}；匯入後字義紀錄（熟悉度、收藏、學習時間）完全相同 ${got === want}` };
  });

  await step('C07', '資料保存', '舊版（v8.2.2）升級：舊版的詞條收藏、字義收藏、熟悉度完整保留，新版星星與單字本顯示相同狀態，不需要重新收藏', async () => {
    const { c, p } = await fresh({ site: OLD });
    await p.evaluate(async u => {
      const s = await import(u);
      s.change([{ kind: 'sense', id: 'R111-0011-X1', entryId: 'E00596', fav: true }, { kind: 'sense', id: 'R112-0171-O', entryId: 'E00685', fav: true, level: 2 }, { kind: 'sense', id: 'R113-0174-O', entryId: 'E00456', level: 4 }, { kind: 'entry', id: 'E00671', fav: true }], '舊版紀錄');
    }, U(OLD, 'js/store.js'));
    await p.waitForTimeout(800);
    const oldRecs = await senseRecs(p, OLD);
    const oldEntry = await p.evaluate(async u => JSON.stringify((await import(u)).allEntryRecs().map(r => [r.id, r.fav]).sort()), U(OLD, 'js/store.js'));
    const oldIdb = JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.fav, r.level, r.favAt, r.updatedAt]).sort());
    await p.close();
    const p2 = await c.newPage(); watch(p2, 'c07');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats'); await ready(p2);
    const newRecs = await senseRecs(p2);
    const newEntry = await p2.evaluate(async u => JSON.stringify((await import(u)).allEntryRecs().map(r => [r.id, r.fav]).sort()), U(base, 'js/store.js'));
    const newIdb = JSON.stringify((await idbAll(p2, 'senseStates')).map(r => [r.id, r.fav, r.level, r.favAt, r.updatedAt]).sort());
    await inject(p2, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 0]]);
    await answer(p2, 3);
    const s3 = await starState(p2, optStar(3));
    await p2.click('[data-qz="next"]'); await answer(p2, 0); await p2.click('.qz-related summary');
    const sx = await starState(p2, relStar(PUP_X));
    const main = (await p2.textContent('[data-qz="fav"]')).trim();
    await c.close();
    const ok = oldRecs === newRecs && oldEntry === newEntry && oldIdb === newIdb && s3 === 'true' && sx === 'true' && main === '收藏這個字義';
    return { ok, detail: `字義紀錄相同 ${oldRecs === newRecs}、詞條收藏相同 ${oldEntry === newEntry}、IndexedDB 逐筆相同（含 favAt／updatedAt）${oldIdb === newIdb}；新版星星：see the point ${s3}、傀儡 ${sx}；木偶主要按鈕「${main}」` };
  });

  await step('C08', '資料保存', '多分頁一致：分頁 A 在結果回顧收藏或取消，分頁 B（同一份結果）的星星與主要按鈕不需重新整理就更新', async () => {
    const { c, p } = await fresh();
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3); await p.click('[data-qz="next"]');
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    const url = p.url();
    const p2 = await c.newPage(); watch(p2, 'c08b');
    await p2.goto(url); await p2.waitForSelector('.qz-score'); await ready(p2);
    for (const pg of [p, p2]) { await pg.click('[data-res-filter="all"]'); await pg.$eval('.qz-item[data-i="0"]', d => { d.open = true; }); }
    const sel = '.qz-item[data-i="0"] .qz-opt-wrap:nth-child(2) .fav-star';
    await clickStar(p, sel, true);
    await p2.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', sel, { timeout: 5000 });
    await p.click('.qz-item[data-i="0"] [data-res="fav"]');
    await p2.waitForFunction(() => /已收藏/.test(document.querySelector('.qz-item[data-i="0"] [data-res="fav"]').textContent), null, { timeout: 5000 });
    await clickStar(p2, '.qz-item[data-i="0"] .qz-opt-wrap:nth-child(4) .fav-star', false);
    await p.waitForFunction(() => /收藏這個字義/.test(document.querySelector('.qz-item[data-i="0"] [data-res="fav"]').textContent), null, { timeout: 5000 });
    const a = await favList(p), b = await favList(p2);
    await c.close();
    return { ok: JSON.stringify(a) === JSON.stringify(b) && a.length === 1, detail: `兩個分頁的收藏 ${a.join('、')}｜${b.join('、')}（A 收藏 → B 更新；A 主要按鈕 → B 更新；B 取消 → A 更新）` };
  });

  await step('C09', '資料保存', '收藏不改變學習紀錄：熟悉度、首次／最近學習時間、FSRS 排程、複習紀錄、作答紀錄、每日學習統計都不變', async () => {
    const { c, p } = await fresh();
    // 先有真實學習紀錄：字庫標記熟悉度＋智慧複習評價一次
    await p.evaluate(async ([su, eu]) => {
      const s = await import(su); s.change([{ kind: 'sense', id: 'R111-0011-O', entryId: 'E00596', level: 2 }, { kind: 'sense', id: 'R112-0171-O', entryId: 'E00685', level: 3 }], 't');
      const srs = await import(eu);
      for (let i = 0; i < 100 && !srs.isReady(); i++) await new Promise(r => setTimeout(r, 100));
      await srs.rate({ sid: 'R112-0171-O', eid: 'E00685', rating: 'good', now: Date.now(), logId: 'T823-1', sessionId: 'T823', elapsedMs: 4000, flipped: true });
    }, [U(base, 'js/store.js'), U(base, 'js/srs/engine.js')]);
    await p.waitForTimeout(500);
    const grab = async () => ({
      senses: (await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.firstStudiedAt, r.lastStudiedAt]),
      ls: await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.') && !/progressBackup|quiz\.draft|\.ui\.|lastView|backupMeta/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))),
      review: JSON.stringify(await idbAll(p, 'reviewStates')), logs: JSON.stringify(await idbAll(p, 'reviewLogs')),
      quiz: JSON.stringify((await idbAll(p, 'quizResults')).length),
      daily: await p.evaluate(async u => { try { const a = await import(u); return JSON.stringify(a.todaySummary ? a.todaySummary() : null); } catch (e) { return 'n/a'; } }, U(base, 'js/analytics/engine.js')),
    });
    await inject(p, [['cloze-choice', PUP_O, 0]]);
    await answer(p, 0);
    const before = await grab();
    await p.click('.qz-related summary');
    await clickStar(p, relStar(PUP_X), true); await clickStar(p, optStar(0), true); await clickStar(p, optStar(2), true); await clickStar(p, optStar(2), false);
    await p.click('[data-qz="fav"]'); await p.waitForTimeout(600);
    const after = await grab();
    const lv = await p.evaluate(async u => { const s = await import(u); return [s.getSenseLevel('R111-0011-O'), s.getSenseLevel('R111-0011-X1'), s.getSenseRec('R111-0011-X1').firstStudiedAt]; }, U(base, 'js/store.js'));
    await c.close();
    // 收藏會為之前沒有紀錄的字義新增一筆（level 0、學習時間 null）：以「沒有紀錄＝0／null」比較每個字義
    const norm = list => { const m = new Map(list.map(r => [r[0], r.slice(1)])); return m; };
    const bm = norm(before.senses), am = norm(after.senses);
    const ids = new Set([...bm.keys(), ...am.keys()]);
    const sensesSame = [...ids].every(id => JSON.stringify(bm.get(id) || [0, null, null]) === JSON.stringify(am.get(id) || [0, null, null]));
    const same = k => before[k] === after[k];
    const hasSrs = JSON.parse(before.review).length > 0 && JSON.parse(before.logs).length > 0;
    const ok = sensesSame && ['review', 'logs', 'quiz', 'daily', 'ls'].every(same) && hasSrs && lv[0] === 2 && lv[1] === 0 && lv[2] === null;
    return { ok, detail: `熟悉度與學習時間 ${sensesSame}（${ids.size} 個字義）、FSRS 排程 ${same('review')}（${JSON.parse(before.review).length} 筆）、複習紀錄 ${same('logs')}、作答紀錄 ${same('quiz')}、每日統計 ${same('daily')}、其他本機紀錄（學習計畫、分析、設定）${same('ls')}；木偶仍為 ${lv[0]}、傀儡仍未學習（${lv[1]}、首次學習 ${lv[2]}）` };
  });

  await step('C10', '兩站隔離', '同網域另一個網站（替身）的 Service Worker、快取、IndexedDB、localStorage 完全不受收藏、離線與匯入影響；本站紀錄也不寫到對方', async () => {
    const c = await browser.newContext({ ...DESK });
    await c.addInitScript(speechSpy);
    const s = await c.newPage(); watch(s, 'sib');
    await s.goto(SIB + 'index.html');
    await s.evaluate(async () => {
      await navigator.serviceWorker.register('sw.js', { scope: './' }); await navigator.serviceWorker.ready;
      localStorage.setItem('vocab6000Lab.progress.v1', JSON.stringify({ fav: ['W0001-S1'], level: { 'W0001-S1': 3 } }));
      localStorage.setItem('vocab6000Lab.settings.v1', '{"theme":"dark"}');
      await new Promise((res, rej) => { const r = indexedDB.open('vocabulary-6000-lab', 1); r.onupgradeneeded = () => r.result.createObjectStore('senseStates', { keyPath: 'id' }); r.onsuccess = () => { const db = r.result; const t = db.transaction('senseStates', 'readwrite'); t.objectStore('senseStates').put({ id: 'W0001-S1', fav: true, level: 3 }); t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error); }; r.onerror = () => rej(r.error); });
    });
    const sibState = async pg => pg.evaluate(async () => {
      const ls = Object.keys(localStorage).filter(k => k.startsWith('vocab6000Lab.')).sort().map(k => [k, localStorage.getItem(k)]);
      const idb = await new Promise(res => { const r = indexedDB.open('vocabulary-6000-lab'); r.onsuccess = () => { const db = r.result; const q = db.transaction('senseStates', 'readonly').objectStore('senseStates').getAll(); q.onsuccess = () => { res(q.result); db.close(); }; }; });
      const cache = await caches.has('vocab6000-lab-test-v1');
      const regs = (await navigator.serviceWorker.getRegistrations()).map(r => r.scope).sort();
      return JSON.stringify({ ls, idb, cache, regs: regs.filter(x => /_site6000/.test(x)) });
    });
    const sib0 = await sibState(s);
    const p = await c.newPage(); watch(p, 'gsat');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await ready(p);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 0]]);
    await answer(p, 3); await clickStar(p, optStar(0), true);
    await c.setOffline(true);
    await p.click('[data-qz="next"]'); await answer(p, 0); await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    await c.setOffline(false);
    // 用「覆蓋」方式匯入一份本站備份（最大範圍的清除＋寫入）
    const bk = await p.evaluate(async u => JSON.parse(JSON.stringify(await (await import(u)).buildBackup())), U(base, 'js/backup.js'));
    await p.evaluate(async ([u, bk]) => { const b = await import(u); const parsed = await b.parseBackup(bk); await b.applyBackup(parsed, 'replace', { skipSafety: true }); }, [U(base, 'js/backup.js'), bk]).catch(() => {});
    await p.waitForTimeout(800);
    const gsatKeys = await p.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('gsatVocabLab.') && !k.startsWith('vocab6000Lab.')));
    const gsatRegs = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope));
    const sib1 = await sibState(s);
    const gsatFavs = await favList(p);
    const leak = /R111-0011|R112-0171/.test(sib1);
    await c.close();
    const ok = sib0 === sib1 && !leak && gsatKeys.length === 0 && gsatFavs.includes(PUP_X) && gsatRegs.some(x => /\/lab\/$/.test(x)) && gsatRegs.some(x => /_site6000/.test(x));
    return { ok, detail: `對方網站的 localStorage、IndexedDB、快取、Service Worker 前後相同 ${sib0 === sib1}；本站收藏未寫入對方 ${!leak}；本站沒有寫入其他前綴的 localStorage 鍵 ${gsatKeys.length === 0}；兩個 Service Worker 各自存在（${gsatRegs.length} 個）` };
  });

  /* ============================================================ D. 介面（Playwright Chromium 模擬，非實機） */
  /* 量測：星星在卡片內、不遮住標記／代號／文字、點擊範圍、水平溢出 */
  function measure() {
    const R = el => el.getBoundingClientRect();
    const inter = (a, b) => a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
    const bad = [];
    document.querySelectorAll('.qz-opt-wrap').forEach((w, i) => {
      const star = w.querySelector('.fav-star'); const opt = w.querySelector('.qz-opt');
      if (!star) return;
      const s = R(star), o = R(opt);
      if (s.width < 44 || s.height < 44) bad.push(`選項${i}點擊範圍 ${s.width}×${s.height}`);
      if (s.left < o.left - .5 || s.right > o.right + .5 || s.top < o.top - .5 || s.bottom > o.bottom + .5) bad.push(`選項${i}星星超出卡片`);
      opt.querySelectorAll('.qz-mark, .qz-letter-badge, .qz-opt-text').forEach(m => { if (inter(R(m), s)) bad.push(`選項${i}星星遮住 ${m.className.baseVal || m.className}`); });
      const mk = opt.querySelector('.qz-mark');
      if (mk) {
        // 先把選項捲到畫面中央（避開上方固定標題列與下方按鈕列），再確認標記中心點到的是標記本身而不是星星
        const y = window.scrollY; w.scrollIntoView({ block: 'center' });
        const r = R(mk); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || (!mk.contains(hit) && hit !== mk)) bad.push(`選項${i}標記中心是 ${hit ? (hit.className.baseVal !== undefined ? hit.className.baseVal : hit.className) : 'null'}`);
        window.scrollTo(0, y);
      }
      const ic = R(star.querySelector('.icon')); if (ic.width < 18 || ic.width > 22) bad.push(`圖示 ${ic.width}px`);
    });
    document.querySelectorAll('.qz-star-row').forEach((r, i) => {
      const star = r.querySelector('.fav-star'); const t = r.querySelector('.qz-star-text');
      const box = r.closest('.qz-feedback, .qz-card, .qz-item');
      const s = R(star), b = box ? R(box) : null;
      if (s.width < 44 || s.height < 44) bad.push(`列${i}點擊範圍`);
      if (inter(R(t), s)) bad.push(`列${i}星星遮住文字`);
      if (b && (s.right > b.right + .5 || s.left < b.left - .5)) bad.push(`列${i}星星超出區塊`);
      if (t.scrollWidth > t.clientWidth + 1) bad.push(`列${i}文字溢出`);
    });
    const overflowX = document.documentElement.scrollWidth - window.innerWidth;
    if (overflowX > 0) bad.push(`水平溢出 ${overflowX}px`);
    const opts = [...document.querySelectorAll('.qz-card .qz-opt')].map(o => Math.round(R(o).height));
    return { bad, opts };
  }
  async function screenSet(width, dark, tag, { dsf = 1, save = false, oldCompare = false, ctx = null } = {}) {
    const ctxOpts = ctx ? { ...ctx, deviceScaleFactor: dsf } : width >= 900 ? { ...DESK, deviceScaleFactor: dsf } : { ...PHONE(width), deviceScaleFactor: dsf };
    const { c, p } = await fresh({ ctxOpts, dark });
    const res = { bad: [], heights: [] };
    // 1) see the point：選錯 B → B 有 ✗、D 有 ✓；收藏 A 與 D（實心），B、C 空心
    await inject(p, [['meaning-choice', SEE, 3], ['cloze-choice', PUP_O, 0]]);
    await answer(p, 1);
    await clickStar(p, optStar(0), true); await clickStar(p, optStar(3), true);
    await p.waitForTimeout(2800); // 等提示消失再截圖
    await p.evaluate(() => { const card = document.querySelector('.qz-card'); const top = document.querySelector('.qz-top'); const h = top && getComputedStyle(top).position === 'sticky' ? top.getBoundingClientRect().height : 0; window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - h - 8); });
    let m = await p.evaluate(measure); res.bad.push(...m.bad.map(x => 'see:' + x)); res.heights.push(['see', m.opts]);
    if (save) await shot(p, `${tag}-01-options.png`);
    // 2) puppet：展開同詞條其他字義，收藏「傀儡」，木偶不收藏
    await p.click('[data-qz="next"]'); await answer(p, 0);
    await p.click('.qz-related summary'); await clickStar(p, relStar(PUP_X), true);
    await p.waitForTimeout(2800);
    await p.evaluate(() => { const f = document.querySelector('.qz-explain .qz-exp-sec:last-of-type') || document.querySelector('.qz-feedback'); const sec = [...document.querySelectorAll('.qz-exp-h')].find(x => /字庫字義/.test(x.textContent)) || f; const top = document.querySelector('.qz-top'); const h = top ? top.getBoundingClientRect().height : 0; window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY - h - (window.innerWidth < 700 ? 180 : 260)); });
    m = await p.evaluate(measure); res.bad.push(...m.bad.map(x => 'puppet:' + x)); res.heights.push(['puppet', m.opts]);
    if (save) await shot(p, `${tag}-02-related.png`);
    await c.close();
    return res;
  }

  const SHOTS = [];
  await step('D01', '介面', '手機淺色（390px，Chromium 模擬）：空心／實心星星與正確 ✓、錯誤 ✗ 標記同時存在，不重疊、不超出卡片；延伸字義列對齊', async () => {
    const r = await screenSet(390, false, 'mobile-light', { dsf: 2, save: true }); SHOTS.push('mobile-light');
    return { ok: !r.bad.length, detail: r.bad.length ? r.bad.slice(0, 5).join('；') : `選項高度 ${r.heights.map(([k, h]) => `${k} ${h.join('/')}`).join('；')}` };
  });
  await step('D02', '介面', '手機深色（390px，Chromium 模擬）', async () => {
    const r = await screenSet(390, true, 'mobile-dark', { dsf: 2, save: true });
    return { ok: !r.bad.length, detail: r.bad.length ? r.bad.slice(0, 5).join('；') : '無遮擋、無溢出' };
  });
  await step('D03', '介面', '桌機淺色（1280px）', async () => {
    const r = await screenSet(1280, false, 'desktop-light', { dsf: 1, save: true });
    return { ok: !r.bad.length, detail: r.bad.length ? r.bad.slice(0, 5).join('；') : '無遮擋、無溢出' };
  });
  await step('D04', '介面', '桌機深色（1280px）', async () => {
    const r = await screenSet(1280, true, 'desktop-dark', { dsf: 1, save: true });
    return { ok: !r.bad.length, detail: r.bad.length ? r.bad.slice(0, 5).join('；') : '無遮擋、無溢出' };
  });

  /* 長字串題目：英翻中選項最長的一題、中翻英選項最長片語的一題 */
  async function longestSpecs(p, site0 = base) {
    return p.evaluate(async site => {
      const bank = await import(site + 'js/quiz/bank.js'); await bank.loadTypes(['meaning-choice', 'word-choice', 'polysemy']);
      const best = t => bank.autoQuestionsOf(t).filter(q => bank.usable(q)).map(q => [Math.max(...q.options.map(o => o.text.length)), q.senseId]).sort((a, b) => b[0] - a[0])[0];
      return [['meaning-choice', best('meaning-choice')[1], 0], ['word-choice', best('word-choice')[1], 1], ['polysemy', best('polysemy')[1], 2]];
    }, site0);
  }
  await step('D05', '介面', '手機寬度 320／375／390／430px（淺色）：星星不超出卡片、不遮住內容、無水平溢出；選項卡片高度與 v8.2.2 比較', async () => {
    const lines = []; let bad = [];
    for (const w of [320, 375, 390, 430]) {
      const r = await screenSet(w, false, `w${w}`, { dsf: 1, save: w === 320 });
      bad = bad.concat(r.bad.map(x => `${w}:${x}`));
      // 同一題在 v8.2.2 的高度（作答後、同樣選 B）
      const { c, p } = await fresh({ site: OLD, ctxOpts: PHONE(w) });
      await inject(p, [['meaning-choice', SEE, 3]], { site: OLD });
      await answer(p, 1);
      const old = await p.$$eval('.qz-card .qz-opt', os => os.map(o => Math.round(o.getBoundingClientRect().height)));
      const now = r.heights[0][1];
      await c.close();
      lines.push(`${w}px see the point 選項高度 v8.2.2 ${old.join('/')} → ${now.join('/')}`);
      // 375px 以上不可變高；320px 最多多一行（文字區少 36px，有 ✓／✗ 標記的選項可能換行）
      if (now.some((h, i) => (w >= 375 ? h > old[i] : h - old[i] > 24))) bad.push(`${w}: 選項變高超過容許值`);
    }
    return { ok: !bad.length, detail: (bad.length ? bad.slice(0, 6).join('；') + '｜' : '') + lines.join('；') };
  });

  await step('D06', '介面', '長英文片語與長中文字義（各題型最長的選項，320px 與 1280px）：文字自然換行，星星不被擠出卡片、不遮住文字或標記', async () => {
    const all = []; const notes = [];
    for (const [w, ctxOpts] of [[320, PHONE(320)], [1280, DESK]]) {
      // 同樣的題目、同樣的選項順序與作答在 v8.2.2 的選項高度（對照）
      const oldH = [];
      { const { c, p } = await fresh({ site: OLD, ctxOpts }); const specs = await longestSpecs(p, OLD); await inject(p, specs, { site: OLD });
        for (let i = 0; i < specs.length; i++) { await answer(p, (specs[i][2] + 1) % 4); oldH.push(await p.$$eval('.qz-card .qz-opt', os => os.map(o => Math.round(o.getBoundingClientRect().height)))); if (i < specs.length - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(60); } }
        await c.close(); }
      const { c, p } = await fresh({ ctxOpts: { ...ctxOpts, deviceScaleFactor: w === 320 ? 2 : 1 } });
      const specs = await longestSpecs(p);
      await inject(p, specs);
      for (let i = 0; i < specs.length; i++) {
        await answer(p, (specs[i][2] + 1) % 4);
        const q = await curQ(p);
        await clickStar(p, optStar(q.options.findIndex(o => o.senseId)), true);
        const m = await p.evaluate(measure);
        all.push(...m.bad.map(x => `${w}/${q.type}:${x}`));
        const longest = q.options.reduce((a, o) => (o.text.length > a.length ? o.text : a), '');
        notes.push(`${w}px ${q.type}「${longest.slice(0, 18)}${longest.length > 18 ? '…' : ''}」高度 ${m.opts.join('/')}（v8.2.2 ${(oldH[i] || []).join('/')}）`);
        if (w === 320 && i === 0) { await p.waitForTimeout(2800); await p.locator('.qz-options').scrollIntoViewIfNeeded(); await shot(p, 'mobile-light-09-long-text-320.png'); }
        if (i < specs.length - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(60); }
      }
      await c.close();
    }
    return { ok: !all.length, detail: (all.length ? all.slice(0, 5).join('；') + '｜' : '') + notes.join('；') };
  });

  await step('D10', '介面', '選項卡片高度統計（7 種四選一題型各取 1/7、最多 120 題，與 v8.2.2 同題同作答比較）：390px 與 1280px 變高的選項 ≤2% 且最多多一行；320px ≤10% 且最多多兩行', async () => {
    const lines = []; let ok = true;
    for (const w of [320, 390, 1280]) {
      const H = {};
      for (const [k, site] of [['old', OLD], ['now', base]]) {
        const { c, p } = await fresh({ site, ctxOpts: w >= 900 ? DESK : PHONE(w) });
        H[k] = await p.evaluate(async site => {
          const B = await import(site + 'js/quiz/builder.js'); const bank = await import(site + 'js/quiz/bank.js');
          const R = await import(site + 'js/quiz/render.js'); const D = await import(site + 'js/data.js'); const V = await import(site + 'js/quiz/validate.js');
          const types = ['meaning-choice', 'word-choice', 'cloze-choice', 'listening', 'polysemy', 'rare-sense', 'preposition'];
          await bank.loadTypes(types);
          const data = D.getData(); const lookups = V.lexiconLookups(data);
          let sd = 99; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
          location.hash = '#/quiz'; await new Promise(r => setTimeout(r, 600));
          const body = document.querySelector('.view') || document.querySelector('main');
          const host = document.createElement('div'); host.className = 'qz-run'; body.prepend(host);
          const outH = [];
          for (const t of types) {
            for (const q0 of bank.autoQuestionsOf(t).filter((q, i) => i % 7 === 0).slice(0, 120)) {
              const q = B.placeAnswer(B.snapshot(q0), Math.floor(rnd() * 4), rnd);
              const a = { value: (q.correctIndex + 1) % 4, checked: true, result: { correct: false } };
              host.innerHTML = `<div class="qz-body"><article class="card qz-card fs-md" data-type="${q.type}">${R.optionsHTML(q, a, 'feedback', { data, lookups, favStars: true })}</article></div>`;
              outH.push([...host.querySelectorAll('.qz-opt')].map(o => Math.round(o.getBoundingClientRect().height)));
            }
          }
          host.remove();
          return outH;
        }, site);
        await c.close();
      }
      let n = 0, up = 0, maxD = 0;
      H.now.forEach((hs, i) => hs.forEach((h, j) => { n++; const d = h - H.old[i][j]; if (d > 0) { up++; maxD = Math.max(maxD, d); } }));
      const pct = up / n * 100;
      if (pct > (w === 320 ? 10 : 2) || maxD > (w === 320 ? 50 : 26)) ok = false;
      lines.push(`${w}px 變高 ${up}/${n}（${pct.toFixed(1)}%，最多 +${maxD}px）`);
    }
    return { ok, detail: lines.join('；') };
  });

  await step('D07', '介面', '正確答案 ✓ 與錯誤答案 ✗ 標記、A～D 代號不被星星遮住（四種寬度與桌機皆在 D01～D06 以 elementFromPoint 與矩形重疊檢查）', async () => {
    const prev = results.filter(r => /^D0[1-6]$/.test(r.id));
    const ok = prev.length === 6 && prev.every(r => r.ok);
    return { ok, detail: `D01～D06：${prev.map(r => `${r.id} ${r.ok ? '通過' : '未通過'}`).join('、')}` };
  });

  await step('D08', '介面', '配對題「正確配對」與結果回顧（手機 320px／深色）：每列星星在右側、項目符號（對錯顏色）保留、無溢出', async () => {
    const { c, p } = await fresh({ ctxOpts: { ...PHONE(320), deviceScaleFactor: 2 }, dark: true });
    const ids = await p.evaluate(async site => { const bank = await import(site + 'js/quiz/bank.js'); await bank.loadTypes(['matching']); return bank.autoQuestionsOf('matching').filter(q => bank.usable(q)).slice(40, 70).map(q => q.senseId); }, base);
    await inject(p, [['matching', ids, 0]]);
    for (let k = 0; k < 4; k++) { await p.click(`[data-mw="${k}"]`); await p.click(`[data-mm="${(k + 1) % 4}"]`); }
    await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-match-key');
    const sids = await p.$$eval('.qz-match-key .fav-star', b => b.map(x => x.dataset.favSid));
    await clickStar(p, `.qz-match-key .fav-star[data-fav-sid="${sids[0]}"]`, true);
    await p.waitForTimeout(2800);
    await p.locator('.qz-match-key').scrollIntoViewIfNeeded();
    const m = await p.evaluate(measure);
    const marker = await p.$eval('.qz-match-key li', li => getComputedStyle(li).display);
    await shot(p, 'mobile-dark-10-matching-320.png');
    await c.close();
    return { ok: sids.length === 4 && !m.bad.length && marker === 'list-item', detail: `${sids.length} 組各一顆星星；li display=${marker}；${m.bad.length ? m.bad.join('；') : '無溢出、無遮擋'}` };
  });

  await step('D11', '介面', '平板寬度 768×1024／820×1180／1024×768（淺色與深色，Chromium 模擬觸控平板）：星星與 ✓／✗、A～D 代號不重疊、不超出卡片、無水平溢出；see the point 選項高度與 v8.2.2 相同', async () => {
    const lines = []; let bad = [];
    for (const [w, h] of [[768, 1024], [820, 1180], [1024, 768]]) {
      for (const dark of [false, true]) {
        const r = await screenSet(w, dark, `tablet-${dark ? 'dark' : 'light'}-${w}`, { dsf: 1, save: w === 820, ctx: TABLET(w, h) });
        bad = bad.concat(r.bad.map(x => `${w}${dark ? '深色' : '淺色'}:${x}`));
        if (dark) continue;
        const { c, p } = await fresh({ site: OLD, ctxOpts: TABLET(w, h) });
        await inject(p, [['meaning-choice', SEE, 3]], { site: OLD });
        await answer(p, 1);
        const old = await p.$$eval('.qz-card .qz-opt', os => os.map(o => Math.round(o.getBoundingClientRect().height)));
        await c.close();
        const now = r.heights[0][1];
        lines.push(`${w}px see the point 選項高度 v8.2.2 ${old.join('/')} → ${now.join('/')}`);
        if (now.some((x, i) => x > old[i])) bad.push(`${w}: 選項變高`);
      }
    }
    return { ok: !bad.length, detail: (bad.length ? bad.slice(0, 6).join('；') + '｜' : '淺色與深色皆無遮擋、無溢出；') + lines.join('；') };
  });

  await step('D09', '介面', '觸控與鍵盤：手機點一下（tap）切換；Tab 可移到星星、Enter／空白鍵切換、有焦點外框；aria-pressed 與 aria-label 正確', async () => {
    const { c, p } = await fresh({ ctxOpts: PHONE(390) });
    await inject(p, [['meaning-choice', SEE, 3]]);
    await answer(p, 3);
    await p.tap(optStar(1));
    await p.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', optStar(1));
    await c.close();
    const { c: c2, p: p2 } = await fresh();
    await inject(p2, [['meaning-choice', SEE, 3]]);
    await answer(p2, 3);
    await p2.focus('.qz-opt-wrap:nth-child(1) .qz-opt');
    let reached = false, steps = 0;
    for (; steps < 6; steps++) { await p2.keyboard.press('Tab'); if (await p2.evaluate(() => document.activeElement && document.activeElement.matches('.fav-star'))) { reached = true; break; } }
    const focusInfo = await p2.evaluate(() => { const b = document.activeElement; const cs = getComputedStyle(b); return { label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, focusVisible: b.matches(':focus-visible') }; });
    await p2.keyboard.press('Enter');
    await p2.waitForFunction(() => document.activeElement.getAttribute('aria-pressed') === 'true' && !document.activeElement.hasAttribute('aria-busy'));
    await p2.keyboard.press(' ');
    await p2.waitForFunction(() => document.activeElement.getAttribute('aria-pressed') === 'false' && !document.activeElement.hasAttribute('aria-busy'));
    const paused = !!(await p2.$('.qz-paused'));
    const cur = (await draftOf(p2)).cur;
    const labels = await p2.$$eval('.fav-star', b => b.map(x => x.getAttribute('aria-label')));
    await c2.close();
    const ok = reached && focusInfo.outline && focusInfo.focusVisible && /^收藏字義：/.test(focusInfo.label) && !paused && cur === 0 && labels.every(l => /^收藏字義：.+（.+）.+/.test(l));
    return { ok, detail: `tap 切換成功；Tab ${steps + 1} 次到星星，焦點外框 ${focusInfo.outline}；Enter 收藏、空白鍵取消，測驗未暫停 ${!paused}、題號不變；aria-label 例「${focusInfo.label}」` };
  });

  /* ------------------------------ 結果 ------------------------------ */
  await browser.close();
  cleanOld(); cleanSib();
  const errs = errors.filter(e => !/ERR_INTERNET_DISCONNECTED|net::ERR|Failed to fetch|NetworkError|offline/i.test(e));
  rec('Z01', '其他', '整個測試過程沒有頁面錯誤（JavaScript 例外、console error）', errs.length === 0, errs.slice(0, 5).join(' | '));
  const fail = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`\n${results.length - fail.length}/${results.length} 通過`);
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
