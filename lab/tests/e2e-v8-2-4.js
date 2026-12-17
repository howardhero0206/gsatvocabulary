/* ==========================================================================
   v8.2.4 端對端測試：測驗選項字義 100% 與「模擬測驗補充字彙」
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-2-4.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-2-4-out
   測試會在 repo 根目錄建立暫存資料夾 _old824/lab（v8.2.3＝1b7de36 的網站，結束時刪除；請加入 .git/info/exclude），
   用來驗證從 v8.2.3 升級後，收藏、熟悉度、測驗紀錄都保留，舊的學測模擬題作答紀錄也能顯示每個選項的中文字義。
   手機測試是 Playwright Chromium 的模擬（視窗大小、觸控、isMobile），不是 iPhone Safari／Android 實機驗收。
   ONLY=F01,F05 只跑部分項目；截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-2-4-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '1b7de36';   // v8.2.3
const OLD = `${origin}/_old824/lab/`;
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const PHONE = w => ({ viewport: { width: w, height: w <= 320 ? 568 : w <= 375 ? 667 : w >= 430 ? 932 : 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const NOT_FOUND = '字庫未收錄這個選項的字義';

/* 學生回報的題目：MOCK-029 remarkable（字庫）＋ negligible／illusory／imperceptible（補充字彙） */
const Q29 = 'MOCK-029';
const NEG = 'SUP0053-1';           // negligible 微不足道的
const REM = 'R111-0028-O';         // remarkable

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function speechSpy() {
  window.__spoken = [];
  try { if (window.speechSynthesis) window.speechSynthesis.speak = u => { window.__spoken.push(u && u.text); setTimeout(() => { try { u.onend && u.onend(); } catch (e) { /* noop */ } }, 5); }; } catch (e) { /* noop */ }
}
function prepareOld() {
  const old = path.join(repo, '_old824');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}

(async () => {
  const cleanOld = prepareOld();
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p, tag) => {
    p.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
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
    const { site = base, ctxOpts = DESK, dark = false } = opts;
    const c = await browser.newContext({ ...ctxOpts, colorScheme: dark ? 'dark' : 'light' });
    await c.addInitScript(speechSpy);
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
  /* 建立作答草稿：specs = [[題型, senseId 或學測模擬題 questionId, 正解位置], ...]；strip=true 模擬 v8.2.3 的快照（選項沒有 senseId） */
  async function inject(p, specs, { style = 'practice', site = base, strip = false } = {}) {
    const id = await p.evaluate(async ([site, specs, style, strip]) => {
      const B = await import(site + 'js/quiz/builder.js'); const bank = await import(site + 'js/quiz/bank.js');
      const R = await import(site + 'js/quiz/runner.js'); const qs = await import(site + 'js/quiz/qstore.js');
      for (let i = 0; i < 150 && !qs.isReady(); i++) await new Promise(r => setTimeout(r, 100));
      let sd = 20261213; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
      const types = [...new Set(specs.map(s => s[0]).filter(t => t !== 'gsat-mock'))];
      await bank.loadBase(); if (types.length) await bank.loadTypes(types);
      const questions = specs.map(([t, key, pos]) => {
        const q = t === 'gsat-mock' ? bank.mockAll().find(x => x.questionId === key || x.senseId === key) : bank.autoQuestion(t, key);
        if (!q) throw new Error('沒有題目 ' + t + ' ' + key);
        const s = B.placeAnswer(B.snapshot(q), pos, rnd);
        if (strip) s.options = s.options.map(o => ({ text: o.text }));
        return s;
      });
      const d = R.newDraft({ questions, config: B.sanitizeConfig({ ...B.defaultConfig(), mode: 'custom', types: types.length ? types : ['gsat-mock'] }), style, timing: { kind: 'none' }, label: 'v8.2.4 測試', generator: 'test', seed: 'v824' });
      qs.saveDraft(d, { force: true });
      return d.attemptId;
    }, [site, specs, style, strip]);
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
  const optRows = (p, scope = '.qz-card') => p.$$eval(`${scope} .qz-opt`, bs => bs.map(b => ({
    t: (b.querySelector('.qz-opt-text .t') || {}).textContent || '',
    d: ((b.querySelector('.qz-opt-text .d') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    sup: !!b.querySelector('.qz-sup-badge'),
    star: (b.parentElement.querySelector('.fav-star') || { dataset: {} }).dataset.favSid || null,
  })));
  const favOf = (p, sid, site = base) => p.evaluate(async ([u, sid]) => (await import(u)).isSenseFav(sid), [U(site, 'js/store.js'), sid]);
  const levelOf = (p, sid, site = base) => p.evaluate(async ([u, sid]) => (await import(u)).getSenseLevel(sid), [U(site, 'js/store.js'), sid]);
  const senseRecs = (p, site = base) => p.evaluate(async u => JSON.stringify((await import(u)).allSenseRecs().map(r => [r.id, r.level, r.fav, r.firstStudiedAt, r.lastStudiedAt]).sort()), U(site, 'js/store.js'));
  const idbAll = (p, st) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), st);
  const toastTexts = p => p.$$eval('.toast-stack .toast span', els => els.map(e => e.textContent));
  async function clickStar(p, sel, expect) {
    await p.click(sel);
    await p.waitForFunction(([s, e]) => { const b = document.querySelector(s); return b && b.getAttribute('aria-pressed') === e && !b.hasAttribute('aria-busy'); }, [sel, String(expect)], { timeout: 5000 });
  }
  const starSel = sid => `.qz-card .fav-star[data-fav-sid="${sid}"]`;
  async function shot(p, name, opts = {}) {
    try { await p.mouse.move(1, 1); } catch (e) { /* noop */ }
    await p.evaluate(() => document.querySelectorAll('.toast-stack').forEach(e => { e.style.visibility = 'hidden'; }));
    await p.screenshot({ path: path.join(shots, name), ...opts });
    await p.evaluate(() => document.querySelectorAll('.toast-stack').forEach(e => { e.style.visibility = ''; }));
  }
  const mockIds = async p => p.evaluate(async site => { const bank = await import(site + 'js/quiz/bank.js'); await bank.loadBase(); return bank.mockAll().filter(q => bank.usable(q)).map(q => q.questionId); }, base);

  /* ============================================================ A. 測驗選項字義 */
  await step('F01', '選項字義', '回報案例（MOCK-029）：作答後四個選項都顯示中文字義；negligible、illusory、imperceptible 標示「補充字彙」，不再出現「字庫未收錄」', async () => {
    const { c, p } = await fresh({ ctxOpts: { ...DESK, deviceScaleFactor: 2 } });
    await inject(p, [['gsat-mock', Q29, 0]]);
    const before = await p.$$eval('.qz-card .qz-opt .d, .qz-card .fav-star, .qz-card .qz-sup-badge', e => e.length);   // 作答前不洩漏
    await answer(p, 1);
    const rows = await optRows(p);
    const txt = await p.textContent('.qz-card');
    await p.evaluate(() => document.querySelector('.qz-options').scrollIntoView({ block: 'center' }));
    await shot(p, 'desktop-01-mock029-feedback.png');
    await c.close();
    const sup = rows.filter(r => r.sup).map(r => r.t).sort();
    const ok = before === 0 && rows.length === 4 && rows.every(r => r.d && /[一-鿿]/.test(r.d)) && !txt.includes(NOT_FOUND)
      && JSON.stringify(sup) === JSON.stringify(['illusory', 'imperceptible', 'negligible']) && rows.find(r => r.t === 'remarkable').star === REM;
    return { ok, detail: `作答前字義／星星 ${before}；${rows.map(r => `${r.t}：${r.d}${r.sup ? '' : ''}`).join('；')}；補充字彙標示 ${sup.join('、')}` };
  });

  await step('F02', '選項字義', '全部 40 題學測模擬題（160 個選項）作答後都有中文字義與星星，沒有「字庫未收錄」或「無法載入」', async () => {
    const { c, p } = await fresh();
    const ids = await mockIds(p);
    await inject(p, ids.map((id, i) => ['gsat-mock', id, i % 4]));
    let opts = 0, withD = 0, stars = 0, bad = [];
    for (let i = 0; i < ids.length; i++) {
      await answer(p, (i + 1) % 4);
      const rows = await optRows(p);
      const txt = await p.textContent('.qz-card');
      const q = await curQ(p);
      opts += rows.length; withD += rows.filter(r => r.d && /[一-鿿]/.test(r.d)).length; stars += rows.filter(r => r.star).length;
      if (txt.includes(NOT_FOUND) || txt.includes('暫時無法載入') || rows.some((r, k) => r.star !== q.options[k].senseId)) bad.push(q.questionId);
      if (i < ids.length - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(40); }
    }
    await c.close();
    return { ok: ids.length === 40 && opts === 160 && withD === 160 && stars === 160 && !bad.length, detail: `${ids.length} 題 ${opts} 個選項：中文字義 ${withD}、星星 ${stars}；問題 ${bad.length}${bad.length ? '：' + bad.slice(0, 4).join('、') : ''}` };
  });

  await step('F03', '選項字義', '考試模式：作答中沒有字義與星星；交卷後結果回顧每個選項都有中文字義，「妳選的選項」顯示補充字彙的字義', async () => {
    const { c, p } = await fresh();
    await inject(p, [['gsat-mock', Q29, 0], ['gsat-mock', 'MOCK-004', 1], ['gsat-mock', 'MOCK-038', 2]], { style: 'exam' });
    let leak = 0;
    for (let i = 0; i < 3; i++) {
      await p.locator('.qz-card').focus(); await p.keyboard.press('abcd'[(i + 1) % 4]);
      leak += await p.$$eval('.qz-card .qz-opt .d, .qz-card .fav-star', b => b.length);
      if (i < 2) await p.click('[data-qz="next"]');
    }
    const negIdx = (await curQ(p)) && (await draftOf(p)).questions[0].options.findIndex(o => o.text === 'negligible');
    await p.click('[data-qz="submit"]'); await p.click('.modal button:has-text("確定交卷")');
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    await p.click('[data-res-filter="all"]');
    for (let i = 0; i < 3; i++) await p.$eval(`.qz-item[data-i="${i}"]`, d => { d.open = true; });
    let rows = [];
    for (let i = 0; i < 3; i++) rows = rows.concat(await optRows(p, `.qz-item[data-i="${i}"]`));
    const txt = await p.textContent('.qz-results, main');
    const chosen = await p.$eval('.qz-item[data-i="0"]', d => { const h = [...d.querySelectorAll('.qz-exp-sec')].find(s => /妳選的選項/.test(s.textContent)); return h ? h.textContent.replace(/\s+/g, ' ').trim() : ''; });
    await p.$eval('.qz-item[data-i="0"]', d => d.scrollIntoView({ block: 'start' }));
    await shot(p, 'desktop-02-exam-review.png');
    await c.close();
    const ok = leak === 0 && rows.length === 12 && rows.every(r => r.d && r.star) && !txt.includes(NOT_FOUND) && negIdx === 1 && /negligible/.test(chosen) && /微不足道|可忽略/.test(chosen);
    return { ok, detail: `作答中字義／星星 ${leak}；結果回顧 ${rows.length} 個選項都有字義與星星 ${rows.every(r => r.d && r.star)}；妳選的選項「${chosen.slice(0, 50)}」` };
  });

  await step('F04', '選項字義', 'v8.2.3 留下的進行中作答（快照的選項沒有 senseId）：作答後仍顯示每個選項的中文字義與星星（依 questionId＋選項文字對照已發布題庫）', async () => {
    const { c, p } = await fresh();
    await inject(p, [['gsat-mock', Q29, 2]], { strip: true });
    const q0 = await curQ(p);
    await answer(p, 0);
    const rows = await optRows(p);
    await c.close();
    const ok = q0.options.every(o => !o.senseId) && rows.every(r => r.d && r.star) && rows.find(r => r.t === 'negligible').star === NEG;
    return { ok, detail: `快照沒有 senseId ${q0.options.every(o => !o.senseId)}；顯示 ${rows.map(r => `${r.t}→${r.d}（${r.star}）`).join('；')}` };
  });

  /* ============================================================ B. 收藏與單字本 */
  await step('F05', '收藏', '收藏補充字彙（negligible）：星星變實心、提示「已加入單字本」、IndexedDB 記錄 SUP0053-1；熟悉度不變；重新整理後保留', async () => {
    const { c, p } = await fresh();
    await inject(p, [['gsat-mock', Q29, 0]]);
    await answer(p, 1);
    await clickStar(p, starSel(NEG), true);
    const t = await toastTexts(p);
    await p.waitForTimeout(500);
    const idb = (await idbAll(p, 'senseStates')).filter(r => r.id === NEG);
    const lv = await levelOf(p, NEG);
    await p.reload(); await p.waitForSelector('.qz-card'); await ready(p);
    const fav = await favOf(p, NEG);
    const star = await p.$eval(starSel(NEG), b => b.getAttribute('aria-pressed'));
    await c.close();
    const ok = t.includes('已加入單字本') && idb.length === 1 && idb[0].fav === true && idb[0].entryId === 'SUP0053' && lv === 0 && fav && star === 'true';
    return { ok, detail: `提示 ${t.join('／')}；IndexedDB ${idb.length} 筆（entryId ${idb[0] && idb[0].entryId}、fav ${idb[0] && idb[0].fav}）；熟悉度 ${lv}；重新整理後收藏 ${fav}、星星 ${star}` };
  });

  await step('F06', '單字本', '「我的單字本 › 收藏單字」上方列出收藏的補充字彙（英文、詞性、中文、例句與翻譯、星星）；學測字庫的收藏與統計不受影響；取消收藏後留在畫面上可再按回來', async () => {
    const { c, p } = await fresh({ ctxOpts: { ...PHONE(390), deviceScaleFactor: 2 } });
    await inject(p, [['gsat-mock', Q29, 0]]);
    await answer(p, 1);
    await clickStar(p, starSel(NEG), true); await clickStar(p, starSel(REM), true);
    await p.goto(base + '#/my'); await p.waitForSelector('#supfav-my:not([hidden])', { timeout: 15000 });
    const sec = await p.$eval('#supfav-my', el => ({ open: el.querySelector('details').open, count: el.querySelector('[data-sup-count]').textContent, items: [...el.querySelectorAll('.sup-fav-item')].map(li => ({ sid: li.dataset.supSid, w: li.querySelector('.sup-fav-word').textContent, g: li.querySelector('.sup-fav-gloss').textContent, ex: (li.querySelector('.sup-fav-ex') || {}).textContent || '', zh: (li.querySelector('.sup-fav-exzh') || {}).textContent || '' })) }));
    const lexCards = await p.$$eval('[data-act="sfav"][aria-pressed="true"]', b => b.map(x => x.dataset.sid));
    const count = (await p.textContent('#count-my')).replace(/\s+/g, ' ');
    await shot(p, 'mobile-01-my-favorites-supplement.png');
    await clickStar(p, `#supfav-my .fav-star[data-fav-sid="${NEG}"]`, false);
    await p.waitForTimeout(300);
    const still = await p.$$eval('#supfav-my .sup-fav-item', li => li.length);
    const cnt0 = await p.textContent('#supfav-my [data-sup-count]');
    await clickStar(p, `#supfav-my .fav-star[data-fav-sid="${NEG}"]`, true);
    const fav = await favOf(p, NEG);
    await p.goto(base + '#/my?tab=list&id=smart%3Afav'); await p.waitForSelector('#supfav-list:not([hidden])', { timeout: 15000 });
    const listSec = await p.$$eval('#supfav-list .sup-fav-item', li => li.map(x => x.dataset.supSid));
    const smart = await p.evaluate(async u => (await import(u)).resolve('smart:fav').ids, U(base, 'js/mine/smart.js'));
    await c.close();
    const it = sec.items[0] || {};
    const ok = sec.items.length === 1 && it.sid === NEG && it.w === 'negligible' && /微不足道/.test(it.g) && it.ex && /[一-鿿]/.test(it.zh)
      && lexCards.includes(REM) && !lexCards.includes(NEG) && /1 個詞條/.test(count) && still === 1 && /0 個字義/.test(cnt0) && fav
      && JSON.stringify(listSec) === JSON.stringify([NEG]) && JSON.stringify(smart) === JSON.stringify([REM]);
    return { ok, detail: `補充字彙區 ${sec.items.length} 個（${it.w}：${it.g}；例句「${(it.ex || '').slice(0, 40)}」）；字庫收藏 ${lexCards.join('、')}；計數「${count.slice(0, 40)}」；取消後仍列出 ${still}、計數「${cnt0}」；再按回來 ${fav}；智慧單字本頁 ${listSec.join('、')}、智慧單字本字義仍只有學測字庫 ${smart.join('、')}` };
  });

  await step('F07', '單字本', '用單字卡複習補充字彙：從「收藏單字」開始，卡片是 negligible、標示「模擬測驗補充字彙」；評價後熟悉度更新，但不寫入複習紀錄、不排入智慧複習', async () => {
    const { c, p } = await fresh();
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'SUP0053-1', entryId: 'SUP0053', fav: true }, { kind: 'sense', id: 'SUP0037-1', entryId: 'SUP0037', fav: true }], 't'); }, U(base, 'js/store.js'));
    await p.goto(base + '#/my'); await p.waitForSelector('#supfav-my:not([hidden])', { timeout: 15000 });
    await p.click('#supfav-my [data-sup-act="flashcards"]');
    await p.waitForFunction(() => /flashcards/.test(location.hash), null, { timeout: 15000 });
    await p.waitForSelector('#fc-card', { timeout: 20000 });
    await p.waitForTimeout(500);
    const sess = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1') || 'null'));
    const ids = sess ? sess.cards.map(x => x.k) : [];
    const front = (await p.textContent('#fc-card')).replace(/\s+/g, ' ');
    await p.locator('#fc-card').focus(); await p.keyboard.press(' ');
    await p.waitForSelector('#fc-card[data-flipped="true"]');
    const back = (await p.textContent('#fc-card')).replace(/\s+/g, ' ');
    await p.waitForTimeout(900);   // 等翻面動畫結束再截圖
    await shot(p, 'desktop-03-flashcard-supplement.png');
    const logsBefore = await p.evaluate(async u => (await (await import(u)).all()).length, U(base, 'js/reviewlog.js')).catch(() => -1);
    await p.click('.fc-rate-btn[data-rate="good"]');
    await p.waitForTimeout(800);
    const firstSid = ids[0];
    const lv = await levelOf(p, firstSid);
    const logsAfter = await p.evaluate(async u => (await (await import(u)).all()).length, U(base, 'js/reviewlog.js')).catch(() => -1);
    const due = await p.evaluate(async u => { const m = await import(u); return m.resolve('smart:due').ids.filter(x => /^SUP/.test(x)).length; }, U(base, 'js/mine/smart.js'));
    await c.close();
    const ok = ids.length === 2 && ids.every(x => /^SUP/.test(x)) && /模擬測驗補充字彙/.test(front + back) && /(negligible|illusory)/.test(front) && /(微不足道|虛幻|不真實)/.test(back) && lv > 0 && logsAfter === logsBefore && due === 0;
    return { ok, detail: `牌組 ${ids.join('、')}；正面「${front.slice(0, 50)}」；背面含字義 ${/(微不足道|虛幻|不真實)/.test(back)}；評「會」後熟悉度 ${lv}；複習紀錄 ${logsBefore}→${logsAfter}；智慧複習待複習中的補充字彙 ${due}` };
  });

  await step('F08', '統計口徑', '統計口徑不變：字庫頁 868 詞條、學習單位數（v8.3.0 起跨年度相同義項合併：2,454）；設定頁另列補充字彙 94 詞條、95 字義；學習分析與學習計畫不計入補充字彙', async () => {
    const { c, p } = await fresh();
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'SUP0053-1', entryId: 'SUP0053', fav: true, level: 3 }], 't'); }, U(base, 'js/store.js'));
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
    const lib = (await p.textContent('.lib-desc')) + (await p.textContent('#count-library'));
    await p.goto(base + '#/settings?section=about'); await p.waitForSelector('[data-k="site-version"]');
    const ver = await p.textContent('[data-k="site-version"]');
    const supRow = await p.textContent('[data-k="sup-counts"]').catch(() => '');
    const an = await p.evaluate(async ([a, pl]) => {
      const A = await import(a); const P = await import(pl);
      const f = A.facts(); const act = P.activity();
      const keys = m => (m && typeof m.keys === 'function' ? [...m.keys()] : Object.keys(m || {}));
      return { facts: JSON.stringify(Object.keys(f)), supFacts: JSON.stringify(f).includes('SUP0053'), supAct: keys(act.sense).some(k => /^SUP/.test(k)) };
    }, [U(base, 'js/analytics/engine.js'), U(base, 'js/planner/engine.js')]).catch(e => ({ err: e.message }));
    await c.close();
    /* v8.3.0：字義數＝學習單位數（tests/canon-model.js 由對照檔獨立計算）；版本號不低於 8.2.4 */
    const CM = require('./canon-model.js');
    const nUnits = CM.buildUnits(JSON.parse(fs.readFileSync(lexPath, 'utf8')), CM.loadCanon(path.dirname(lexPath))).total;
    const vm = String(ver).match(/v(\d+)\.(\d+)\.(\d+)（Phase (\d+\.\d+\.\d+)）/);
    const verOk = !!vm && `${vm[1]}.${vm[2]}.${vm[3]}` === vm[4] && (Number(vm[1]) * 1e6 + Number(vm[2]) * 1e3 + Number(vm[3])) >= 8002004;
    const ok = new RegExp(`868 個詞條、${nUnits.toLocaleString('en-US')} 個字義`).test(lib) && verOk && /94 個詞條、95 個字義/.test(supRow) && an && !an.err && !an.supFacts && !an.supAct;
    return { ok, detail: `字庫「${lib.replace(/\s+/g, ' ').slice(0, 60)}」；版本 ${ver}；補充字彙「${supRow}」；學習分析含補充字彙 ${an && an.supFacts}、學習計畫含補充字彙 ${an && an.supAct}${an && an.err ? '；' + an.err : ''}` };
  });

  /* ============================================================ C. 相容性與資料保存 */
  await step('F09', '相容性', '從 v8.2.3 升級：舊版的收藏、熟悉度、測驗紀錄全部保留；舊版做過的學測模擬題結果回顧現在每個選項都有中文字義', async () => {
    const { c, p } = await fresh({ site: OLD });
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'R111-0011-X1', entryId: 'E00596', fav: true }, { kind: 'sense', id: 'R113-0174-O', entryId: 'E00456', level: 4 }, { kind: 'entry', id: 'E00671', fav: true }], '舊版紀錄'); }, U(OLD, 'js/store.js'));
    await inject(p, [['gsat-mock', Q29, 0]], { site: OLD });
    await answer(p, 1);
    const oldTxt = await p.textContent('.qz-card');
    await p.click('[data-qz="next"]'); await p.waitForSelector('.qz-score', { timeout: 20000 });
    const url = p.url().replace(OLD, base);
    await p.waitForTimeout(600);
    const oldRecs = await senseRecs(p, OLD);
    const oldIdb = JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.fav, r.level, r.favAt, r.updatedAt]).sort());
    const oldRes = JSON.stringify((await idbAll(p, 'quizResults')).map(r => [r.resultId, r.senseId, r.outcome, r.chosenSenseId]).sort());
    await p.close();
    const p2 = await c.newPage(); watch(p2, 'f09');
    await p2.goto(base + '#/'); await p2.waitForSelector('.home-stats, .stats'); await ready(p2);
    const newRecs = await senseRecs(p2);
    const newIdb = JSON.stringify((await idbAll(p2, 'senseStates')).map(r => [r.id, r.fav, r.level, r.favAt, r.updatedAt]).sort());
    const newRes = JSON.stringify((await idbAll(p2, 'quizResults')).map(r => [r.resultId, r.senseId, r.outcome, r.chosenSenseId]).sort());
    await p2.goto(url); await p2.waitForSelector('.qz-score', { timeout: 20000 });
    await p2.click('[data-res-filter="all"]'); await p2.$eval('.qz-item[data-i="0"]', d => { d.open = true; });
    const rows = await optRows(p2, '.qz-item[data-i="0"]');
    const txt = await p2.textContent('.qz-item[data-i="0"]');
    await c.close();
    const ok = oldTxt.includes(NOT_FOUND) && oldRecs === newRecs && oldIdb === newIdb && oldRes === newRes && rows.length === 4 && rows.every(r => r.d && r.star) && !txt.includes(NOT_FOUND);
    return { ok, detail: `v8.2.3 畫面原本有「字庫未收錄」${oldTxt.includes(NOT_FOUND)}；升級後字義紀錄相同 ${oldRecs === newRecs}、IndexedDB 逐筆相同 ${oldIdb === newIdb}、測驗結果相同 ${oldRes === newRes}；舊結果回顧 ${rows.map(r => r.t + '→' + r.d).join('；')}` };
  });

  await step('F10', '相容性', 'JSON 備份（格式 v6）匯出含補充字彙收藏；在另一個環境匯入後收藏、熟悉度完全相同，沒有無效紀錄', async () => {
    const { c, p } = await fresh();
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'SUP0053-1', entryId: 'SUP0053', fav: true, level: 2 }, { kind: 'sense', id: 'R111-0028-O', entryId: 'E00721', fav: true }], 't'); }, U(base, 'js/store.js'));
    await p.waitForTimeout(500);
    const want = await senseRecs(p);
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.setting-actions [data-act="export"]')]);
    const fp = path.join(out, 'f10-backup.json'); await dl.saveAs(fp);
    const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
    await c.close();
    const { c: c2, p: p2 } = await fresh();
    const parsed = await p2.evaluate(async ([u, j]) => { const b = await import(u); const r = await b.parseBackup(j); return { ok: r.ok !== false, invalid: r.invalid || (r.base && r.base.invalid) || 0 }; }, [U(base, 'js/backup.js'), j]).catch(e => ({ err: e.message }));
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
    const inFile = j.senses.filter(s => /^SUP/.test(s.id));
    return { ok: j.formatVersion === 6 && inFile.length === 1 && inFile[0].fav && got === want && parsed && !parsed.err && !parsed.invalid, detail: `備份 v${j.formatVersion}，補充字彙紀錄 ${inFile.map(s => s.id + (s.fav ? '★' : '') + ' Lv' + s.level).join('、')}；匯入檢查無效 ${parsed && (parsed.invalid || parsed.err || 0)}；匯入後字義紀錄完全相同 ${got === want}` };
  });

  await step('F11', '離線', '離線（PWA、Service Worker 控制）：補充字彙檔已預先快取；離線開始學測模擬題，作答後每個選項仍有中文字義', async () => {
    const { c, p } = await fresh();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
    const cached = await p.evaluate(async () => { for (const k of await caches.keys()) { const cc = await caches.open(k); if (await cc.match(new URL('data/supplement/mock-vocab.json', location.href).href, { ignoreSearch: true })) return k; } return null; });
    await c.setOffline(true);
    await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 }); await ready(p);
    await inject(p, [['gsat-mock', Q29, 3]]);
    await answer(p, 0);
    const rows = await optRows(p);
    const online = await p.evaluate(() => navigator.onLine);
    await c.setOffline(false);
    await c.close();
    return { ok: !!cached && !online && rows.every(r => r.d && r.star), detail: `快取 ${cached}；離線 navigator.onLine=${online}；${rows.map(r => r.t + '→' + r.d).join('；')}` };
  });

  /* ============================================================ D. 版面 */
  await step('F12', '版面', '手機 320／375／430 與桌機 1280：選項字義與「補充字彙」標示不溢出、不被星星遮住；深色模式可讀', async () => {
    const bad = [], lines = [];
    for (const [name, ctxOpts, dark] of [['320', PHONE(320), false], ['375', PHONE(375), true], ['430', PHONE(430), false], ['desk', DESK, true]]) {
      const { c, p } = await fresh({ ctxOpts: { ...ctxOpts, deviceScaleFactor: 2 }, dark });
      await inject(p, [['gsat-mock', Q29, 0]]);
      await answer(p, 1);
      const m = await p.evaluate(() => {
        const doc = document.documentElement;
        const over = doc.scrollWidth > doc.clientWidth + 1;
        const hits = [...document.querySelectorAll('.qz-card .qz-opt-wrap')].map(w => {
          const d = w.querySelector('.qz-opt-text .d'), s = w.querySelector('.fav-star');
          if (!d || !s) return 'missing';
          const a = d.getBoundingClientRect(), b = s.getBoundingClientRect();
          return a.right <= b.left + 1 ? 'ok' : 'overlap';
        });
        const badge = document.querySelector('.qz-sup-badge');
        const cs = badge ? getComputedStyle(badge) : null;
        return { over, hits, badgeColor: cs && cs.color, h: document.querySelector('.qz-options').getBoundingClientRect().height };
      });
      if (m.over) bad.push(name + ' 水平溢出');
      if (m.hits.some(x => x !== 'ok')) bad.push(name + ' ' + m.hits.join(','));
      lines.push(`${name}${dark ? '（深色）' : ''} 選項區高 ${Math.round(m.h)}px`);
      await p.evaluate(() => document.querySelector('.qz-options').scrollIntoView({ block: 'center' }));
      await shot(p, `${name === 'desk' ? 'desktop' : 'mobile-' + name}${dark ? '-dark' : ''}-04-mock-options.png`);
      await c.close();
    }
    return { ok: !bad.length, detail: (bad.length ? bad.join('；') + '｜' : '無溢出、字義不被星星遮住；') + lines.join('；') };
  });

  await step('F13', '版面', '「收藏單字」補充字彙區：手機 320 與桌機都不溢出，標題列可展開收合（鍵盤 Enter 可操作）', async () => {
    const bad = [];
    for (const [name, ctxOpts] of [['320', PHONE(320)], ['desk', DESK]]) {
      const { c, p } = await fresh({ ctxOpts: { ...ctxOpts, deviceScaleFactor: 2 } });
      await p.evaluate(async u => { const s = await import(u); s.change(['SUP0053-1', 'SUP0037-1', 'SUP0038-1'].map(id => ({ kind: 'sense', id, entryId: id.slice(0, 7), fav: true })), 't'); }, U(base, 'js/store.js'));
      await p.goto(base + '#/my'); await p.waitForSelector('#supfav-my:not([hidden])', { timeout: 15000 });
      const over = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      const open1 = await p.$eval('#supfav-my details', d => d.open);
      await p.focus('#supfav-my summary'); await p.keyboard.press('Enter');
      const open2 = await p.$eval('#supfav-my details', d => d.open);
      await p.keyboard.press('Enter');
      await shot(p, `${name === 'desk' ? 'desktop' : 'mobile-320'}-05-my-supplement.png`);
      if (over) bad.push(name + ' 溢出');
      if (open1 === open2) bad.push(name + ' Enter 無法收合');
      await c.close();
    }
    return { ok: !bad.length, detail: bad.length ? bad.join('；') : '手機與桌機無溢出；Enter 可展開收合' };
  });

  /* ------------------------------ 結果 ------------------------------ */
  await browser.close();
  cleanOld();
  const errs = errors.filter(e => !/ERR_INTERNET_DISCONNECTED|net::ERR|Failed to fetch|NetworkError|offline/i.test(e));
  rec('Z01', '其他', '整個測試過程沒有頁面錯誤（JavaScript 例外、console error）', errs.length === 0, errs.slice(0, 5).join(' | '));
  const fail = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`\n${results.length - fail.length}/${results.length} 通過`);
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
