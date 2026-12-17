/* ==========================================================================
   Phase 8.2.1 端對端測試：在瀏覽器中實際作答，驗證題庫品質修正與 180 題審查修訂稿整合。
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase8-2-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-2-1-out
   測試會在 repo 根目錄建立暫存資料夾 _old821/lab（origin/main 的網站，用來驗證舊紀錄升級；結束時刪除，
   已列在 .git/info/exclude 時不會被提交）。同一個網域下 IndexedDB／localStorage 共用，所以舊版留下的紀錄可以直接用新版讀取。
   Phase 8.2.1 第二階段起，分支已寫入 Howard Chang 的正式核准（review-overrides.json），Y01～Y10 全部直接測試分支上的網站
   （第一階段的「模擬核准」暫存副本 _sim821 已不需要）。ONLY=Y03,Y04 只跑部分項目（Y04 需要 Y03）。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/phase8-2-1-out';
fs.mkdirSync(out, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const SIM = base, OLD = `${origin}/_old821/lab/`;   // SIM：正式核准後的網站（分支本身）
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';
const CUR = JSON.parse(fs.readFileSync(path.join(labDir, 'data/quiz/curated/rare-sense-revised.json'), 'utf8'));
const HOLD = new Set(CUR.items.filter(it => it.category === 'hold').map(it => it.questionId));
const CAT = new Map(CUR.items.map(it => [it.senseId, it]));
/* v8.3.0：同一義項在不同年度的題目屬於同一個學習單位（tests/canon-model.js），測驗預覽與出題以學習單位計算 */
const CM = require('./canon-model.js');
const UM = CM.buildUnits(JSON.parse(fs.readFileSync(lexPath, 'utf8')), CM.loadCanon(path.dirname(lexPath)));
const PUBD = JSON.parse(fs.readFileSync(path.join(labDir, 'data/quiz/review-overrides.json'), 'utf8')).decisions || {};
const RARE_UNITS = new Set(Object.keys(PUBD).filter(k => k.startsWith('rare-sense:') && PUBD[k].reviewStatus === 'approved').map(k => UM.cid(k.slice('rare-sense:'.length)))).size;
const CANON_META = k => k === 'canonicalMigration' || k.startsWith('canonicalMigrationBackup:');

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function noSpeechInit() { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { /* noop */ } }

/* ---------------- 暫存網站：舊版（origin/main） ---------------- */
function prepareSites() {
  const old = path.join(repo, '_old821');
  fs.rmSync(path.join(repo, '_sim821'), { recursive: true, force: true }); fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', 'origin/main', 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => { fs.rmSync(old, { recursive: true, force: true }); };
}

(async () => {
  const cleanup = prepareSites();
  const browser = await chromium.launch();
  const errors = [], external = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  const DESK = { viewport: { width: 1280, height: 900 } };
  async function quizReady(p, site) {
    for (let i = 0; i < 100; i++) {
      if (await p.evaluate(async u => (await import(u)).isReady(), new URL('js/quiz/qstore.js', site).href).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('quiz store not ready');
  }
  async function fresh(site = base, { tag = 'desk', ctx = null } = {}) {
    const c = ctx || await browser.newContext({ ...DESK });   // 不用 serviceWorkers:'block'：該模式的 register() 會回傳 undefined，與真實瀏覽器不同
    if (!ctx) await c.addInitScript(noSpeechInit);
    const p = await c.newPage(); watch(p, tag);
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await quizReady(p, site);
    return { c, p };
  }
  const draftOf = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_DRAFT);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const cfgBtn = (g, v) => `.qz-setup [data-cfg="${g}"][data-v="${v}"]`;
  async function goQuiz(p, site) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
  }
  async function setTypes(p, types) {
    for (const t of types) if (t !== 'meaning-choice') await p.click(cfgBtn('types', t));
    if (!types.includes('meaning-choice')) await p.click(cfgBtn('types', 'meaning-choice'));
  }
  async function customSize(p, n) {
    await p.click(cfgBtn('size', 'custom'));
    await p.fill('[data-cfg-input="customSize"]', String(n));
    await p.waitForTimeout(700);
  }
  async function start(p) { await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 30000 }); }
  const shownOptions = p => p.$$eval('.qz-card .qz-options .qz-opt .qz-opt-text .t', els => els.map(e => e.textContent));
  /* 練習模式作答一題（correct=false 時故意答錯），回傳題目快照與回饋文字 */
  async function practiceOne(p, correct) {
    const d = await draftOf(p);
    const q = d.questions[d.cur];
    const texts = await shownOptions(p);
    if (Number.isInteger(q.correctIndex) && q.options && q.options.length === 4) {
      await p.locator('.qz-card').focus();
      await p.keyboard.press('abcd'[correct ? q.correctIndex : (q.correctIndex + 1) % 4]);
    } else await p.fill('#qz-input', correct ? q.correctAnswer : 'zzqx');
    await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
    const fb = (await p.textContent('.qz-feedback')).replace(/\s+/g, ' ');
    return { q, texts, fb };
  }
  async function finishPractice(p, pattern) {
    const log = [];
    for (let i = 0; i < pattern.length; i++) {
      log.push(await practiceOne(p, pattern[i]));
      await p.click('[data-qz="next"]'); await p.waitForTimeout(50);
    }
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    return log;
  }
  const stemKeyOf = q => (CAT.get(q.senseId) || {}).dedupeGroup || null;   // 作答快照不存 dedupeGroup，依修訂稿檔案對照

  /* ============================================================ Y01 */
  await step('Y01', '正式核准', '分支網站：熟字僻義與學測模擬題已開放（Howard Chang 核准）；多義字辨識照常可用；學測專區顯示熟字僻義通過 75、待審 2、模擬題通過 40、改列多義字辨識 63', async () => {
    const { c, p } = await fresh(base);
    await goQuiz(p, base);
    const rareDis = await p.locator(cfgBtn('types', 'rare-sense')).getAttribute('aria-disabled');
    const mockDis = await p.locator(cfgBtn('types', 'gsat-mock')).getAttribute('aria-disabled');
    const polyDis = await p.locator(cfgBtn('types', 'polysemy')).getAttribute('aria-disabled');
    const rareText = (await p.textContent(cfgBtn('types', 'rare-sense'))).replace(/\s+/g, ' ');
    await p.goto(base + '#/gsat?tab=rare'); await p.waitForSelector('[data-k="approved"]'); await p.waitForTimeout(600);
    const g = { a: await p.textContent('[data-k="approved"]'), pd: await p.textContent('[data-k="pending"]'), m: await p.textContent('[data-k="mock"]'), poly: await p.textContent('[data-k="poly"]') };
    await p.screenshot({ path: path.join(out, 'y01-gsat-rare.png') });
    await c.close();
    return { ok: rareDis !== 'true' && mockDis !== 'true' && polyDis !== 'true' && !/需教師審查|暫不開放|尚未通過/.test(rareText) && /^75 題/.test(g.a) && /^2 題/.test(g.pd) && /40 題經教師審查通過/.test(g.m) && /63 題/.test(g.poly),
      detail: `熟字僻義可選 ${rareDis !== 'true'}（${rareText.slice(0, 30)}）、模擬題可選 ${mockDis !== 'true'}、多義字可用 ${polyDis !== 'true'}；學測專區：${g.a}／${g.pd}／${g.m}／${g.poly}` };
  });

  /* ============================================================ Y02 */
  await step('Y02', '正式核准', '瀏覽器中的判定與顯示：聽音拼字寫 stationary 顯示「同音異義字」說明；寫 draught 判為正確；spectacle 單數顯示「不適當詞形」；for that 選項不含教學註記', async () => {
    const { c, p } = await fresh(base);
    const r = await p.evaluate(async site => {
      const S = await import(new URL('js/quiz/scoring.js', site).href);
      const R = await import(new URL('js/quiz/render.js', site).href);
      const bank = await import(new URL('js/quiz/bank.js', site).href);
      await bank.loadBase(); await bank.loadTypes(['listen-spell', 'spelling', 'meaning-choice']);
      const snap = (t, sid) => { const q = bank.autoQuestion(t, sid); return { ...q, type: t }; };
      const st = snap('listen-spell', 'R114-0109-X1'), dr = snap('listen-spell', 'R114-0019-X3'), sp = snap('spelling', 'R114-0143-X2'), ft = snap('meaning-choice', 'R113-0047-O');
      const g1 = S.grade(st, { value: 'stationary' }), g2 = S.grade(dr, { value: 'draught' }), g3 = S.grade(sp, { value: 'spectacle' });
      const h1 = R.optionsHTML(st, { value: 'stationary', result: g1 }, 'review', {});
      const h3 = R.optionsHTML(sp, { value: 'spectacle', result: g3 }, 'review', {});
      return { v1: g1.verdict, c1: g1.correct, label: /同音異義字/.test(h1) && /發音相同/.test(h1), v2: g2.correct, v3: g3.verdict, l3: /不適當詞形/.test(h3), ft: ft.options.map(o => o.text) };
    }, base);
    await c.close();
    return { ok: r.v1 === 'homophone' && !r.c1 && r.label && r.v2 && r.v3 === 'wrong-form' && r.l3 && r.ft.includes('為了那件事') && !r.ft.some(t => /非此題/.test(t)),
      detail: `stationary → ${r.v1}（顯示說明 ${r.label}）；draught 正確 ${r.v2}；spectacle → ${r.v3}；for that 選項：${r.ft.join(' / ')}` };
  });

  /* ============================================================ Y03 */
  let RARE = null;
  await step('Y03', '正式核准', '熟字僻義測驗：自訂 100 題時預覽自動調整為可用題數（75 題、v8.3.0 起依學習單位 62 個）；同字義不重複後實際出題數較少並以提示說明；只出熟字僻義分類、沒有 spring up；作答 10 題後成績正確', async () => {
    const { c, p } = await fresh(SIM, { tag: 'sim' });
    await goQuiz(p, SIM);
    await setTypes(p, ['rare-sense']);
    await customSize(p, 100);
    const avail = (await p.textContent('.qz-summary [data-k="available"]')).trim();
    const nShown = (await p.textContent('.qz-summary [data-k="n"]')).replace(/\s+/g, '');
    await p.click('.qz-summary [data-qa="start"]');
    const toast = await p.waitForSelector('.toast', { timeout: 20000 }).then(e => e.textContent()).catch(() => '');
    await p.waitForSelector('.qz-card', { timeout: 30000 });
    const d = await draftOf(p);
    const qs = d.questions;
    const groups = qs.map(stemKeyOf).filter(Boolean);
    if (groups.length !== qs.length) throw new Error('有題目找不到修訂稿 dedupeGroup');
    const okType = qs.every(q => q.type === 'rare-sense' && CAT.get(q.senseId) && CAT.get(q.senseId).category === 'rare-sense' && !HOLD.has(q.questionId));
    const prompt = (await p.textContent('.qz-card')).includes('這個字在例句中不是最常見的意思');
    await p.screenshot({ path: path.join(out, 'y03-rare-question.png') });
    // 作答前 10 題（7 對 3 錯），其餘略過後交卷
    const pattern = [true, false, true, true, false, true, true, true, false, true];
    const log = [];
    for (let i = 0; i < pattern.length; i++) { log.push(await practiceOne(p, pattern[i])); await p.click('[data-qz="next"]'); await p.waitForTimeout(40); }
    const fbOk = log.every((x, i) => (pattern[i] ? /答對了/.test(x.fb) : !/答對了/.test(x.fb)));
    const srcLine = log.some(x => /依字庫例句修訂、經教師審查的練習題，不是學測原題/.test(x.fb));
    await p.screenshot({ path: path.join(out, 'y03-rare-feedback.png') });
    // 提早結束並查看結果
    await p.click('[data-qz="submit-early"]');
    await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    const attempt = (await idbAll(p, 'meta')).find(m => m.key === `quizAttempt:${d.attemptId}`).value;
    const correct = attempt.graded.filter(g => g.correct).length;
    const results = (await idbAll(p, 'quizResults')).filter(r => r.attemptId === d.attemptId);
    RARE = { c, p, attemptId: d.attemptId, wrong: log.filter((x, i) => !pattern[i]).map(x => x.q.senseId) };
    return { ok: avail === String(RARE_UNITS) && new RegExp(`^${RARE_UNITS}題`).test(nShown) && /本次實際出 \d+ 題/.test(toast) && qs.length < RARE_UNITS && qs.length >= 55 && groups.length === new Set(groups).size && okType && prompt && fbOk && srcLine && correct === 7 && results.length >= 10,
      detail: `預覽可用 ${avail}（學習單位 ${RARE_UNITS}）、本次 ${nShown}；提示「${toast.trim().slice(0, 40)}…」；實際 ${qs.length} 題、同字義重複 ${groups.length - new Set(groups).size}、全部熟字僻義分類 ${okType}；回饋與來源說明 ${fbOk}/${srcLine}；成績答對 ${correct}、作答紀錄 ${results.length}` };
  });

  /* ============================================================ Y04 */
  await step('Y04', '正式核准', '錯題本、錯題重測、弱點加強、測驗歷史與學習分析：答錯的熟字僻義字義進入錯題本並可重測；歷史保留當時選項；分析頁沒有錯誤', async () => {
    if (!RARE) return { ok: false, detail: '需要 Y03' };
    const { c, p, wrong, attemptId } = RARE;
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(SIM + '#/my?tab=errors'); await p.waitForSelector('.eb-item', { timeout: 15000 }); await p.waitForTimeout(300);
    const ebText = (await p.$$eval('.eb-item .eb-word', els => els.map(e => e.textContent))).join('|');
    const words = wrong.map(sid => CAT.get(sid).word);
    const inBook = words.filter(w => ebText.includes(w)).length;
    // 錯題重測（交由網站排程：與成績頁的「重測錯題」相同）
    await p.goto(SIM + '#/quiz?result=' + encodeURIComponent(attemptId)); await p.waitForSelector('.qz-score', { timeout: 15000 });
    const retestBtn = await p.$('[data-res="retest-wrong"]:not([disabled])');
    let retest = null;
    if (retestBtn) {
      await retestBtn.click();
      await p.waitForSelector('.qz-card', { timeout: 20000 });
      retest = await draftOf(p);
    }
    const retestOk = retest && retest.questions.length > 0 && retest.questions.every(q => !HOLD.has(q.questionId));
    /* 題目快照保留出題的原始字義 ID；同一學習單位可能改出另一年度的題目，比較時用 canonical ID */
    const hasWrong = retest ? wrong.every(sid => retest.questions.some(q => UM.cid(q.senseId) === UM.cid(sid))) : false;
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(async u => (await import(u)).clearDraft(), new URL('js/quiz/qstore.js', SIM).href);
    await p.goto(SIM + '#/quiz?tab=history'); await p.waitForSelector('.view h1'); await p.waitForTimeout(400);
    const hist = (await p.textContent('.main')).includes('熟字僻義');
    // 弱點加強：可以開始，出題不含待審或改列的題目（未作答的 50 題也算待加強，答錯的 3 個字義不一定被抽到）
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(SIM + '#/quiz?tab=weak'); await p.waitForSelector('[data-qa="weak-start"]');
    await p.click('[data-qa="weak-start"]'); await p.waitForSelector('.qz-card', { timeout: 20000 });
    const weak = await draftOf(p);
    const weakOk = weak.questions.length > 0 && weak.config.mode === 'weakness' && weak.questions.every(q => !HOLD.has(q.questionId) && (q.type !== 'rare-sense' || (CAT.get(q.senseId) || {}).category === 'rare-sense'));
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(async u => (await import(u)).clearDraft(), new URL('js/quiz/qstore.js', SIM).href);
    const before = errors.length;
    await p.goto(SIM + '#/analytics'); await p.waitForSelector('.view h1', { timeout: 15000 }); await p.waitForTimeout(1200);
    const anaText = await p.textContent('.main');
    await p.screenshot({ path: path.join(out, 'y04-analytics.png') });
    await c.close();
    return { ok: inBook === words.length && retestOk && hasWrong && hist && weakOk && errors.length === before && /測驗/.test(anaText),
      detail: `錯題本含答錯字詞 ${inBook}/${words.length}；錯題重測 ${retest ? retest.questions.length : 0} 題（含答錯字義 ${hasWrong}、沒有待審題 ${retestOk}）；歷史列出熟字僻義 ${hist}；弱點加強 ${weak.questions.length} 題（沒有待審題 ${weakOk}）；學習分析錯誤 ${errors.length - before}` };
  });

  /* ============================================================ Y05 */
  await step('Y05', '正式核准', '學測模擬 40 題：畫面選項與快照一致、正解位置打散、全部作答後成績與判定相符；解析標示「另行撰寫的學測詞彙模擬題，不是學測原題」', async () => {
    const { c, p } = await fresh(SIM, { tag: 'mock' });
    await goQuiz(p, SIM);
    await setTypes(p, ['gsat-mock']);
    await customSize(p, 40);
    await start(p);
    const d = await draftOf(p);
    const pos = [0, 0, 0, 0];
    d.questions.forEach(q => pos[q.correctIndex]++);
    const pattern = d.questions.map((_, i) => i % 4 !== 0);
    let mismatch = 0, srcOk = 0;
    const log = [];
    for (let i = 0; i < pattern.length; i++) {
      const dd = await draftOf(p);
      const q = dd.questions[dd.cur];
      const texts = await shownOptions(p);
      if (JSON.stringify(texts) !== JSON.stringify(q.options.map(o => o.text))) mismatch++;
      const r = await practiceOne(p, pattern[i]);
      if (/另行撰寫的學測詞彙模擬題，不是學測原題/.test(r.fb)) srcOk++;
      log.push(r);
      await p.click('[data-qz="next"]'); await p.waitForTimeout(40);
    }
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    const attempt = (await idbAll(p, 'meta')).find(m => m.key === `quizAttempt:${d.attemptId}`).value;
    const bad = attempt.graded.filter((g, i) => g.correct !== pattern[i]).length;
    await c.close();
    return { ok: d.questions.length === 40 && new Set(d.questions.map(q => q.questionId)).size === 40 && !mismatch && Math.min(...pos) >= 5 && !bad && srcOk === 40,
      detail: `${d.questions.length} 題（不重複 ${new Set(d.questions.map(q => q.questionId)).size}）；正解位置 A～D ${pos.join('/')}；畫面與快照不同 ${mismatch}；判定不符 ${bad}；來源說明 ${srcOk}/40` };
  });

  /* ============================================================ Y06 */
  await step('Y06', '正式核准', '多義字辨識：改列的 63 題使用修訂稿題幹與選項、提示為「依例句判斷…」；同一份測驗同字義不重複', async () => {
    const { c, p } = await fresh(SIM, { tag: 'poly' });
    await goQuiz(p, SIM);
    await setTypes(p, ['polysemy']);
    await customSize(p, 200);
    await start(p);
    const d = await draftOf(p);
    const cur = d.questions.filter(q => q.source === 'curated');
    const contentOk = cur.every(q => { const it = CAT.get(q.senseId); return it && it.category === 'polysemy' && q.questionText === it.question.questionText && q.correctAnswer === it.question.correctAnswer; });
    const groups = cur.map(stemKeyOf).filter(Boolean);
    const sids = d.questions.map(q => UM.cid(q.senseId));
    const promptOk = (await p.textContent('.qz-card')).includes('依例句判斷標示字詞在這裡的意思');
    await c.close();
    return { ok: cur.length >= 20 && groups.length === cur.length && contentOk && groups.length === new Set(groups).size && sids.length === new Set(sids).size && promptOk,
      detail: `${d.questions.length} 題中修訂稿 ${cur.length} 題（內容一致 ${contentOk}）；同字義重複 ${groups.length - new Set(groups).size}；字義重複 ${sids.length - new Set(sids).size}；提示正確 ${promptOk}` };
  });

  /* ============================================================ Y07 */
  await step('Y07', '正式核准', '混合測驗 100 題（考試模式）× 3 份：沒有待審、停用或 spring up「彈簧」字義的題目（任何題型）；選項正解位置一致；交卷後每題判定與作答相符', async () => {
    const { c, p } = await fresh(SIM, { tag: 'mixed' });
    const pub = JSON.parse(fs.readFileSync(path.join(labDir, 'data/quiz/review-overrides.json'), 'utf8')).decisions;
    const blocked = new Set(Object.keys(pub).filter(k => pub[k].reviewStatus === 'rejected').concat([...HOLD]));
    const holdSids = new Set(CUR.items.filter(it => it.category === 'hold').map(it => it.senseId));   // spring up「彈簧」字義：所有題型都不出題
    let leak = 0, n = 0, mismatch = 0, gradeBad = 0;
    for (let k = 0; k < 3; k++) {
      await goQuiz(p, SIM);
      await p.click('[data-qa="reset"]');
      await p.click(cfgBtn('mode', 'mixed'));
      await p.click(cfgBtn('size', '100')).catch(async () => { await customSize(p, 100); });
      await p.click(cfgBtn('style', 'exam'));
      await start(p);
      const d = await draftOf(p);
      n += d.questions.length;
      leak += d.questions.filter(q => blocked.has(q.questionId) || (q.type === 'matching' && q.pairs ? q.pairs.map(x => x.senseId) : [q.senseId]).some(sid => holdSids.has(sid))).length;
      mismatch += d.questions.filter(q => q.options && q.options.length === 4 && q.options[q.correctIndex].text !== q.correctAnswer).length;
      await p.click('[data-qz="submit"]'); await p.waitForSelector('.modal'); await p.click('.modal-actions .btn.primary');
      await p.waitForSelector('.qz-score', { timeout: 20000 });
      const attempt = (await idbAll(p, 'meta')).find(m => m.key === `quizAttempt:${d.attemptId}`).value;
      gradeBad += attempt.graded.filter(g => g.correct || g.outcome !== 'unanswered').length;
    }
    await c.close();
    return { ok: n === 300 && !leak && !mismatch && !gradeBad, detail: `3 份 ${n} 題；待審／停用題 ${leak}；正解位置不符 ${mismatch}；未作答交卷判定錯誤 ${gradeBad}` };
  });

  /* ============================================================ Y08 */
  await step('Y08', '正式核准', '離線：安裝後下載選用題庫，完全離線時可出熟字僻義與學測模擬題並交卷；恢復連線後紀錄保留；快取名稱只有一個版本（不混用新舊題庫）', async () => {
    const c = await browser.newContext({ ...DESK });
    await c.addInitScript(noSpeechInit);
    const { p } = await fresh(SIM, { tag: 'off', ctx: c });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 40000 });
    await p.goto(SIM + '#/settings?section=offline'); await p.waitForSelector('[data-act="dl-extra"]');
    await p.click('[data-act="dl-extra"]');
    await p.waitForFunction(() => /已下載 12 \/ 12/.test((document.querySelector('[data-k="offline-extra"]') || {}).textContent || ''), null, { timeout: 90000 });
    await c.setOffline(true);
    await p.goto(SIM + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 });
    await quizReady(p, SIM);
    await goQuiz(p, SIM);
    await setTypes(p, ['rare-sense', 'gsat-mock']);
    await customSize(p, 10);
    await start(p);
    const d = await draftOf(p);
    await finishPractice(p, d.questions.map(() => true));
    const offRes = (await idbAll(p, 'quizResults')).filter(r => r.attemptId === d.attemptId).length;
    const cacheNames = await p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('gsat-vocab-lab-')));
    await c.setOffline(false); await p.waitForTimeout(300);
    await p.goto(SIM + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats');
    const onRes = (await idbAll(p, 'quizResults')).filter(r => r.attemptId === d.attemptId).length;
    await c.close();
    const types = new Set(d.questions.map(q => q.type));
    return { ok: d.questions.length === 10 && types.size >= 1 && [...types].every(t => ['rare-sense', 'gsat-mock'].includes(t)) && offRes === 10 && onRes === 10 && cacheNames.length === 1,
      detail: `離線出題 ${d.questions.length} 題（${[...types].join('、')}）；離線紀錄 ${offRes}、恢復連線後 ${onRes}；快取 ${cacheNames.join('、')}` };
  });

  /* ============================================================ Y09 */
  await step('Y09', '升級', '舊紀錄升級：在 v8.2.0（main）作答與評分的紀錄，換成新版題庫後全部保留；舊測驗的歷史快照與錯題本仍可開啟', async () => {
    const c = await browser.newContext({ ...DESK });
    await c.addInitScript(noSpeechInit);
    const { p } = await fresh(OLD, { tag: 'old', ctx: c });
    await goQuiz(p, OLD);
    await setTypes(p, ['meaning-choice', 'polysemy', 'cloze-choice']);
    await customSize(p, 8);
    await start(p);
    const d = await draftOf(p);
    await finishPractice(p, d.questions.map((_, i) => i % 2 === 0));
    /* v8.3.0 新增的整合標記與整合前備份（只在需要時建立）不算在比較內 */
    const snap = async () => ({ res: (await idbAll(p, 'quizResults')).length, meta: (await idbAll(p, 'meta')).map(m => m.key).filter(k => !CANON_META(k)).sort().join(','), ss: (await idbAll(p, 'senseStates')).length,
      ls: await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab')).sort().join(',')) });
    const before = await snap();
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats'); await quizReady(p, SIM);
    const after = await snap();
    await p.goto(SIM + '#/quiz?result=' + encodeURIComponent(d.attemptId)); await p.waitForSelector('.qz-score', { timeout: 15000 });
    const resultOk = (await p.textContent('.main')).length > 100;
    await p.goto(SIM + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(SIM + '#/my?tab=errors'); await p.waitForSelector('.eb-item', { timeout: 15000 });
    const ebOld = await p.locator('.eb-item').count();
    await c.close();
    return { ok: before.res === 8 && after.res === before.res && after.meta === before.meta && after.ss === before.ss && resultOk && ebOld >= 1,
      detail: `舊版作答紀錄 ${before.res}、新版 ${after.res}；meta 鍵相同 ${after.meta === before.meta}；字義紀錄 ${before.ss}→${after.ss}；舊成績頁可開啟 ${resultOk}；錯題本 ${ebOld} 個字義` };
  });

  /* ============================================================ Y10 */
  await step('Y10', '整體', '沒有頁面錯誤、沒有連到外部網址；學測專區顯示熟字僻義通過 75、待審 2、模擬題通過 40、改列多義字辨識 63', async () => {
    const { c, p } = await fresh(SIM, { tag: 'gsat' });
    await p.goto(SIM + '#/gsat?tab=rare'); await p.waitForSelector('[data-k="approved"]'); await p.waitForTimeout(800);
    const g = { a: await p.textContent('[data-k="approved"]'), pd: await p.textContent('[data-k="pending"]'), m: await p.textContent('[data-k="mock"]'), poly: await p.textContent('[data-k="poly"]') };
    await p.screenshot({ path: path.join(out, 'y10-gsat-rare-after.png') });
    await c.close();
    return { ok: /^75 題/.test(g.a) && /^2 題/.test(g.pd) && /40 題經教師審查通過/.test(g.m) && /63 題/.test(g.poly) && !errors.length && !external.length,
      detail: `學測專區：${g.a}／${g.pd}／${g.m}／${g.poly}；頁面錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 2).join('；') : ''}；外部連線 ${external.length}` };
  });

  await browser.close();
  cleanup();
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
