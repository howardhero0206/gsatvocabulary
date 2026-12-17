/* ==========================================================================
   Phase 8.2 端對端測試：在瀏覽器中實際作答，驗證選項重新排列、正解同步、判分、
   歷史測驗／錯題本保留當時的選項順序、重做與錯題重測、填空提示、共用電腦提醒。
   需求：Node.js 20+ 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase8-2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-2-test-output
   ONLY=X01,X02 只跑部分項目（X01～X04 共用同一份測驗，要一起執行）。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/phase8-2-test-output';
fs.mkdirSync(out, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';
const HOWARD = '建議使用自己的手機、平板或個人電腦累積學習紀錄。學校共用電腦上的同一個瀏覽器設定檔可能會共用學習紀錄，因此建議只用來臨時查詢單字。';

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
/* 沒有語音（不出聽力題） */
function noSpeechInit() { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { /* noop */ } }

(async () => {
  const browser = await chromium.launch();
  const errors = [], external = [];
  const origin = new URL(base).origin;
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  const DESK = { viewport: { width: 1280, height: 900 } };
  const PHONE = { ...devices['iPhone 13'] };
  const QS = 'js/quiz/qstore.js';
  async function quizReady(p) {
    for (let i = 0; i < 80; i++) {
      if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), QS).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('quiz store not ready');
  }
  async function fresh(opts = DESK, tag = 'desk') {
    const c = await browser.newContext({ ...opts });
    await c.addInitScript(noSpeechInit);
    const p = await c.newPage(); watch(p, tag);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await quizReady(p);
    return { c, p };
  }
  const draftOf = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_DRAFT);
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const cfgBtn = (g, v) => `.qz-setup [data-cfg="${g}"][data-v="${v}"]`;
  async function goQuiz(p) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/quiz'); await p.waitForSelector('.qz-setup', { timeout: 15000 });
  }
  /* 自訂題型：預設已選「英翻中」，先加選其他題型，不要英翻中時最後再取消 */
  async function setup(p, { types, size, style }) {
    for (const t of types) if (t !== 'meaning-choice') await p.click(cfgBtn('types', t));
    if (!types.includes('meaning-choice')) await p.click(cfgBtn('types', 'meaning-choice'));
    if (size) await p.click(cfgBtn('size', size));
    if (style) await p.click(cfgBtn('style', style));
  }
  async function start(p) { await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 20000 }); }
  const shownOptions = p => p.$$eval('.qz-card .qz-options .qz-opt .qz-opt-text .t', els => els.map(e => e.textContent));
  const bankCache = {};
  async function bankOrder(p, type, qid) {
    if (!bankCache[type]) bankCache[type] = JSON.parse(fs.readFileSync(path.join(labDir, `data/quiz/auto/${type}.json`), 'utf8')).questions;
    const q = bankCache[type].find(x => x.questionId === qid);
    return q ? q.options.map(o => o.text) : null;
  }
  async function submitExam(p) {
    await p.click('[data-qz="submit"]');
    await p.waitForSelector('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.qz-score', { timeout: 15000 });
  }

  /* ============================== X01～X04：同一份 20 題四選一考試 ============================== */
  let S = null;   // 共用狀態
  await step('X01', '選項排列', '畫面上的選項順序與作答快照相同；正確答案的位置 A～D 都會出現；多數題目與題庫內部順序（正解在 A）不同', async () => {
    const { c, p } = await fresh();
    await goQuiz(p);
    await setup(p, { types: ['cloze-choice', 'meaning-choice', 'word-choice', 'pos-choice'], size: '20', style: 'exam' });
    await start(p);
    const d0 = await draftOf(p);
    const n = d0.questions.length;
    const shown = [], picks = [], pos = [0, 0, 0, 0];
    let same = 0, mismatch = 0, sameAsBank = 0, bankA = 0, choiceN = 0;
    for (let i = 0; i < n; i++) {
      const d = await draftOf(p);
      const q = d.questions[d.cur];
      const texts = await shownOptions(p);
      shown.push(texts);
      if (JSON.stringify(texts) !== JSON.stringify(q.options.map(o => o.text))) mismatch++;
      if (texts.length === 4) {
        choiceN++;
        pos[q.correctIndex]++;
        if (texts[q.correctIndex] === q.correctAnswer) same++;
        const bo = await bankOrder(p, q.type, q.questionId);
        if (bo && bo[0] === q.correctAnswer) bankA++;
        if (bo && JSON.stringify(bo) === JSON.stringify(texts)) sameAsBank++;
        // 奇數題答對、偶數題故意答錯：依「畫面上的文字」點選，不使用內部索引
        const want = i % 2 === 1 ? q.correctAnswer : texts.find(t => t !== q.correctAnswer);
        const idx = texts.indexOf(want);
        await p.locator('.qz-card .qz-opt').nth(idx).click();
        picks.push({ qid: q.questionId, idx, text: want, correct: want === q.correctAnswer, options: texts, correctAnswer: q.correctAnswer });
      }
      if (i < n - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(40); }
    }
    await p.screenshot({ path: path.join(out, 'x01-exam-last-question.png') });
    S = { c, p, attemptId: d0.attemptId, shown, picks };
    const used = pos.filter(x => x > 0).length;
    return {
      ok: n === 20 && choiceN === 20 && !mismatch && same === choiceN && bankA === choiceN && used >= 3 && sameAsBank <= 6,
      detail: `${n} 題：畫面與快照不同 ${mismatch}；畫面上正解文字＝快照正解 ${same}/${choiceN}；題庫內部正解在 A ${bankA}/${choiceN}；作答時正解位置 A～D：${pos.join('/')}；與題庫順序完全相同 ${sameAsBank} 題`,
    };
  });

  await step('X02', '判分', '依畫面文字點選：答對 10 題、答錯 10 題，交卷後成績與每題判定完全相符', async () => {
    const { p, picks } = S;
    await submitExam(p);
    const attempt = (await idbAll(p, 'meta')).find(m => m.key === `quizAttempt:${S.attemptId}`).value;
    const wantCorrect = picks.filter(x => x.correct).length;
    const bad = picks.filter((x, i) => attempt.graded[i].correct !== x.correct || attempt.answers[i].value !== x.idx).length;
    const sub = (await p.textContent('.qz-score')).replace(/\s+/g, ' ');
    await p.screenshot({ path: path.join(out, 'x02-score.png'), fullPage: true });
    S.attempt = attempt;
    return { ok: attempt.score.correct === wantCorrect && wantCorrect === 10 && !bad, detail: `預期答對 ${wantCorrect}、紀錄答對 ${attempt.score.correct}、判定或作答索引不符 ${bad}；成績：${sub.slice(0, 60)}` };
  });

  await step('X03', '紀錄保留', '測驗紀錄、作答結果（quizResults）、成績頁與錯題本都保留作答當時的選項順序；重新整理後相同', async () => {
    const { p, picks, attempt } = S;
    const orderOk = picks.filter((x, i) => JSON.stringify(attempt.questions[i].options.map(o => o.text)) === JSON.stringify(x.options) && attempt.questions[i].options[attempt.questions[i].correctIndex].text === x.correctAnswer).length;
    const rows = (await idbAll(p, 'quizResults')).filter(r => r.attemptId === S.attemptId).sort((a, b) => a.qIndex - b.qIndex);
    const rowsOk = rows.filter(r => r.answer === picks[r.qIndex].text && r.correctAnswer === picks[r.qIndex].correctAnswer).length;
    // 成績頁：「妳的答案：B …　正確答案：C …」
    const L = 'ABCD';
    const lineOf = x => `妳的答案：${L[x.idx]}　${x.text}　正確答案：${L[x.options.indexOf(x.correctAnswer)]}　${x.correctAnswer}`;
    // 成績頁預設只列答錯的題目：切到「全部」，依每題的 data-i 對照
    const check = async () => {
      await p.click('[data-res-filter="all"]'); await p.waitForTimeout(150);
      const items = await p.$$eval('.qz-item', els => els.map(e => ({ i: +e.dataset.i, line: (e.querySelector('.qz-ans-line') || {}).textContent || '' })));
      return picks.filter((x, i) => { const it = items.find(y => y.i === i); return it && it.line.replace(/\s+/g, '') === lineOf(x).replace(/\s+/g, ''); }).length;
    };
    const before = await check();
    await p.reload(); await p.waitForSelector('.qz-score', { timeout: 15000 });
    const after = await check();
    // 錯題本：答錯的題目顯示當時的 4 個選項，正解（ok）與妳選的（bad）位置相同
    await p.goto(base + '#/my?tab=errors'); await p.waitForSelector('.main', { timeout: 15000 });
    await p.waitForTimeout(800);
    // 錯題本的詳細內容要展開才會顯示：逐一展開
    for (let k = 0; k < 40; k++) {
      const more = p.locator('[data-eb="toggle"][aria-expanded="false"]');
      if (!(await more.count())) break;
      await more.first().click(); await p.waitForTimeout(80);
    }
    // 負載高時展開動畫較慢：等到每個答錯的字義都顯示選項（最多 5 秒）再比對
    await p.waitForFunction(n => document.querySelectorAll('.qz-rv-opts').length >= n, picks.filter(x => !x.correct).length, { timeout: 5000 }).catch(() => {});
    const lists = await p.$$eval('.qz-rv-opts', ols => ols.map(ol => [...ol.querySelectorAll('li')].map(li => ({ t: li.textContent.replace(/^[A-D]/, '').trim(), ok: li.classList.contains('ok'), bad: li.classList.contains('bad') }))));
    const wrong = picks.filter(x => !x.correct);
    let ebOk = 0;
    const ebBad = [];
    for (const x of wrong) {
      const l = lists.find(li => JSON.stringify(li.map(o => o.t)) === JSON.stringify(x.options));
      if (l && l.findIndex(o => o.ok) === x.options.indexOf(x.correctAnswer) && l.findIndex(o => o.bad) === x.idx) ebOk++;
      else ebBad.push(`${x.qid}（${l ? '位置不符' : '找不到選項'}：${x.options.join('/')}）`);
    }
    await p.screenshot({ path: path.join(out, 'x03-errorbook.png'), fullPage: false });
    return { ok: orderOk === 20 && rowsOk === 20 && before === 20 && after === 20 && ebOk === wrong.length, detail: `測驗紀錄選項順序相同 ${orderOk}/20；作答結果文字相同 ${rowsOk}/20；成績頁字母與文字相同 ${before}/20（重新整理後 ${after}/20）；錯題本 ${ebOk}/${wrong.length} 題選項順序、正解與妳的答案位置相同${ebBad.length ? '；不符 ' + ebBad.join('；') : ''}` };
  });

  await step('X04', '重做與錯題重測', '重做同份測驗沿用原本的選項順序；錯題重測重新排列，依畫面文字答對全部錯題後得 100 分', async () => {
    const { p, attempt } = S;
    await p.goto(base + `#/quiz?result=${encodeURIComponent(S.attemptId)}`); await p.waitForSelector('.qz-score', { timeout: 15000 });
    await p.click('[data-res="retake"]'); await p.waitForSelector('.qz-card', { timeout: 15000 });
    const r1 = await draftOf(p);
    const keep = r1.questions.filter((q, i) => JSON.stringify(q.options) === JSON.stringify(attempt.questions[i].options) && q.correctIndex === attempt.questions[i].correctIndex).length;
    // 放棄重做，回到成績頁做錯題重測
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(async u => (await import(new URL(u, location.href).href)).clearDraft(), QS);
    await p.goto(base + `#/quiz?result=${encodeURIComponent(S.attemptId)}`); await p.waitForSelector('.qz-score', { timeout: 15000 });
    await p.click('[data-res="retest-wrong"]'); await p.waitForSelector('.qz-card', { timeout: 15000 });
    const r2 = await draftOf(p);
    let moved = 0, sync = 0;
    for (let i = 0; i < r2.questions.length; i++) {
      const d = await draftOf(p);
      const q = d.questions[d.cur];
      const orig = attempt.questions.find(x => x.questionId === q.questionId);
      if (orig && JSON.stringify(orig.options.map(o => o.text)) !== JSON.stringify(q.options.map(o => o.text))) moved++;
      const texts = await shownOptions(p);
      if (texts[q.correctIndex] === q.correctAnswer) sync++;
      await p.locator('.qz-card .qz-opt').nth(texts.indexOf(q.correctAnswer)).click();
      if (d.style === 'practice') { await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback'); }
      if (i < r2.questions.length - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(40); }
    }
    const style = (await draftOf(p)).style;
    if (style === 'practice') { await p.click('[data-qz="next"]'); await p.waitForSelector('.qz-score', { timeout: 15000 }); } else await submitExam(p);
    const id2 = r2.attemptId;
    const a2 = (await idbAll(p, 'meta')).find(m => m.key === `quizAttempt:${id2}`).value;
    await S.c.close();
    return { ok: keep === 20 && r2.questions.length === 10 && sync === 10 && moved >= 5 && a2.score.correct === 10 && a2.score.pct === 100, detail: `重做沿用順序 ${keep}/20；錯題重測 ${r2.questions.length} 題，順序改變 ${moved}，畫面正解同步 ${sync}，成績 ${a2.score.correct}/${a2.score.total}（${a2.score.pct} 分）` };
  });

  /* ============================== X05：填空提示 ============================== */
  await step('X05', '填空提示', '例句填空 100 題逐題查看：提示不再出現「null」；多字答案顯示每個字的首字母與字母數', async () => {
    const { c, p } = await fresh(PHONE, 'phone');
    await goQuiz(p);
    await setup(p, { types: ['cloze-typing'], size: '100', style: 'exam' });
    await start(p);
    const n = (await draftOf(p)).questions.length;
    let nul = 0, multi = 0, okMulti = 0, single = 0, okSingle = 0, shot = false;
    for (let i = 0; i < n; i++) {
      const d = await draftOf(p);
      const q = d.questions[d.cur];
      const h = (await p.textContent('.qz-card .qz-hint').catch(() => '')) || '';
      if (/null|undefined|NaN/.test(h)) nul++;
      const words = q.correctAnswer.split(/\s+/);
      if (words.length > 1) {
        multi++;
        if (h.includes(`共 ${words.length} 個字`) && h.includes(words.map(w => w[0]).join('、')) && h.includes(words.map(w => w.length).join('＋'))) okMulti++;
        if (!shot) { await p.locator('.qz-card').screenshot({ path: path.join(out, 'x05-multiword-hint-phone.png') }); shot = true; }
      } else { single++; if (h.includes(`（${q.correctAnswer.length} 個字母）`)) okSingle++; }
      if (i < n - 1) { await p.click('[data-qz="next"]'); await p.waitForTimeout(30); }
    }
    await c.close();
    return { ok: n === 100 && !nul && multi > 0 && okMulti === multi && okSingle === single, detail: `${n} 題：含 null ${nul}；多字答案 ${multi} 題（提示正確 ${okMulti}）；單字答案 ${single} 題（提示正確 ${okSingle}）` };
  });

  /* ============================== X06：共用電腦提醒 ============================== */
  await step('X06', '使用說明', '「個人設定 → 資料與隱私」顯示 Howard 指定的共用電腦提醒，且不再建議清除共用電腦上的紀錄；7 天備份與不同步說明仍在', async () => {
    const { c, p } = await fresh(PHONE, 'phone');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    const body = await p.evaluate(() => document.querySelector('.main').innerText);
    const has = body.includes(HOWARD);
    const clear = /共用電腦[^\n]{0,40}清除/.test(body);
    const keep = /7 天/.test(body) && /沒有自動跨裝置同步|不會自動同步|自動同步/.test(body);
    const el = p.locator(`text=${HOWARD.slice(0, 20)}`).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await p.screenshot({ path: path.join(out, 'x06-shared-computer-phone.png') });
    await c.close();
    return { ok: has && !clear && keep, detail: `指定文字 ${has}；建議清除 ${clear}；7 天備份與同步說明 ${keep}` };
  });

  /* ============================== X07 ============================== */
  await step('X07', '整體', '整個測試過程沒有 JavaScript 錯誤，也沒有連到外部網站', async () => ({ ok: !errors.length && !external.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部連線 ${external.length}` }));

  await browser.close();
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
