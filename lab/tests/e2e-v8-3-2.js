/* ==========================================================================
   v8.3.2 端對端測試：手機發音沒有聲音的修正（Web Speech API）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-3-2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-3-2-out
   無頭瀏覽器沒有真正的語音輸出：測試以模擬的 speechSynthesis 重現各種手機行為，記錄「哪些朗讀真的送進語音引擎」。
   - iOS 嚴格模型（iosStrict）：語音尚未啟用前，只有在點擊／按鍵事件處理中「同步」呼叫的 speak() 會被接受並啟用語音，
     其他時候（計時器、非同步之後）的 speak() 直接丟棄、不觸發任何事件（WebKit 在 iOS 的 RequireUserGestureForSpeechStart 規則，
     這裡採最嚴格的版本，不考慮 WebKit 把點擊延續到 1 秒內計時器的例外）。另外模擬 navigator.audioSession 與 <audio>.play()。
   - 其他模型：引擎卡在暫停、指定語音失敗、完全不開始、Android 式語言代碼（en_US）、Apple 特效語音。
   X01、X11 會在 repo 根目錄建立暫存資料夾 _old832/lab（OLD_REF，預設 v8.3.1＝aa24d11），用同一個模型比較修正前後；
   結束時刪除。ONLY=X01,X02 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-3-2-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || 'aa24d11';   // v8.3.1
const OLD = `${origin}/_old832/lab/`;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const SITE_VERSION = (SITE_SRC.match(/version:\s*'([^']+)'/) || [])[1];
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const BUILD = (/const BUILD = '([^']+)'/.exec(SW_SRC) || [])[1];
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const IPHONE = { ...devices['iPhone 13'] };
const ANDROID = { ...devices['Pixel 7'] };
const LINE_UA = devices['iPhone 13'].userAgent + ' Line/14.19.1';

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function prepareOld() {
  const old = path.join(repo, '_old832');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
const ws = s => String(s || '').replace(/\s+/g, ' ').trim();

/* --------------------------------------------------------------------------
   模擬語音引擎（在頁面中執行）。cfg：
   strict：iOS 嚴格模型；paused：一開始卡在暫停；failVoice：指定 voice 時回報 synthesis-failed；
   never：完全不開始（不觸發任何事件）；voices：語音清單（預設 iPhone 常見清單，前面是特效語音）；
   audioSession：模擬 navigator.audioSession
   -------------------------------------------------------------------------- */
function engineInit(cfg) {
  const C = cfg || {};
  window.__spoken = []; window.__dropped = []; window.__cancels = 0; window.__resumes = 0; window.__plays = [];
  window.__unlocked = !C.strict; window.__inEvt = false;
  ['click', 'keydown', 'touchend'].forEach(t => window.addEventListener(t, () => { window.__inEvt = true; setTimeout(() => { window.__inEvt = false; }, 0); }, true));
  const voices = C.voices || [
    { name: 'Albert', lang: 'en-US', voiceURI: 'com.apple.speech.synthesis.voice.Albert', localService: true, default: true },
    { name: 'Bad News', lang: 'en-US', voiceURI: 'com.apple.speech.synthesis.voice.BadNews', localService: true, default: true },
    { name: 'Eddy (English (US))', lang: 'en-US', voiceURI: 'com.apple.eloquence.en-US.Eddy', localService: true, default: true },
    { name: 'Whisper', lang: 'en-US', voiceURI: 'com.apple.speech.synthesis.voice.Whisper', localService: true, default: true },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'com.apple.voice.compact.en-US.Samantha', localService: true, default: true },
    { name: 'Daniel', lang: 'en-GB', voiceURI: 'com.apple.voice.compact.en-GB.Daniel', localService: true, default: true },
    { name: 'Meijia', lang: 'zh-TW', voiceURI: 'com.apple.voice.compact.zh-TW.Meijia', localService: true, default: true },
  ];
  const queue = [];
  let cur = null;
  const fake = {
    speaking: false, pending: false, paused: !!C.paused, getVoices: () => voices,
    speak(u) {
      const inG = window.__inEvt;
      if (!window.__unlocked) { if (inG) window.__unlocked = true; else { window.__dropped.push(u.text); return; } }
      if (C.never) { window.__spoken.push({ text: u.text, never: true }); return; }
      queue.push({ u, inG }); this.pending = queue.length > 0 && !!cur;
      if (!cur) next();
    },
    cancel() {
      window.__cancels++;
      queue.length = 0; this.pending = false;
      if (cur) { const u = cur; cur = null; this.speaking = false; setTimeout(() => u.onerror && u.onerror({ error: 'interrupted' }), 0); }
    },
    pause() { this.paused = true; },
    resume() { window.__resumes++; this.paused = false; if (!cur) next(); },
    addEventListener() {}, removeEventListener() {},
  };
  function next() {
    if (fake.paused || cur) return;
    const it = queue.shift(); fake.pending = queue.length > 0;
    if (!it) { fake.speaking = false; return; }
    const u = it.u; cur = u; fake.speaking = true;
    if (C.failVoice && u.voice) {
      setTimeout(() => { if (cur !== u) return; cur = null; fake.speaking = false; window.__spoken.push({ text: u.text, failed: true, voice: u.voice.voiceURI }); u.onerror && u.onerror({ error: 'synthesis-failed' }); next(); }, 10);
      return;
    }
    window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice ? u.voice.voiceURI : null, inG: it.inG, rate: u.rate, volume: u.volume, at: Date.now() });
    setTimeout(() => { if (cur === u && u.onstart) u.onstart(); }, 5);
    setTimeout(() => { if (cur !== u) return; cur = null; fake.speaking = false; if (u.onend) u.onend(); next(); }, C.dur || 40);
  }
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  if (C.audioSession) Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
  HTMLMediaElement.prototype.play = function () { window.__plays.push({ src: String(this.src || '').slice(0, 22), inG: window.__inEvt }); return Promise.resolve(); };
}
const spokenTexts = p => p.evaluate(() => window.__spoken.filter(x => x.text && !x.failed && !x.never).map(x => x.text));
const resetLog = p => p.evaluate(() => { window.__spoken = []; window.__dropped = []; });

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
async function seed(p) {
  return p.evaluate(async () => {
    const S = await import(new URL('js/store.js', location.href).href);
    const D = await import(new URL('js/data.js', location.href).href);
    const d = D.getData();
    const es = d.entries.slice(0, 6);
    const ops = [];
    es.forEach((e, i) => e.senses.slice(0, 2).forEach((s, j) => ops.push({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: ((i + j) % 4) + 1, fav: (i + j) % 2 === 0 })));
    ops.push({ kind: 'entry', id: es[0].entryId, fav: true });
    const n = S.change(ops, 'v8.3.2 測試資料');
    await S.whenSaved();
    if (S.getStatus().error) throw new Error('測試資料寫入失敗');
    return { n, senses: ops.filter(o => o.kind === 'sense').map(o => o.id), levels: ops.filter(o => o.kind === 'sense').map(o => o.level) };
  });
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
  async function newCtx(opts, tag, cfg = {}) {
    const c = await browser.newContext({ ...opts });
    await c.addInitScript(engineInit, cfg);
    const p = await c.newPage(); watch(p, tag);
    return { c, p };
  }
  async function boot(p, site = base) {
    await p.goto(site + '#/');
    await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
  }
  const act = async (p, sel, mobile) => { if (mobile) await p.tap(sel); else await p.click(sel); };
  /* 單字卡：開始一輪（mode 例：'listen-meaning'） */
  async function fcStart(p, site, mobile, mode) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/flashcards'); await p.waitForSelector('.fc-setup');
    if (mode) await act(p, `.fc-setup [data-cfg="mode"][data-v="${mode}"]`, mobile);
    await act(p, '[data-fc="start"]', mobile); await p.waitForTimeout(200);
    if (await p.$('.modal')) await act(p, '.modal-actions .btn.primary', mobile);
    await p.waitForSelector('#fc-card'); await p.waitForTimeout(600);
  }
  /* 依頁面逐一操作發音，回傳每個項目是否真的送進語音引擎 */
  async function speechTour(p, site, mobile) {
    const r = {};
    const run = async (key, fn, wait = 350) => {
      await resetLog(p);
      try { await fn(); } catch (e) { r[key] = { err: e.message.split('\n')[0] }; return; }
      await p.waitForTimeout(wait);
      r[key] = { spoken: await spokenTexts(p), dropped: await p.evaluate(() => window.__dropped.filter(Boolean)) };
    };
    // 單字卡：一般模式（開始後第一個操作就是按喇叭）
    await fcStart(p, site, mobile);
    await run('fc-speak', () => act(p, '[data-fc="speak"]', mobile));
    await run('fc-speak-ex', async () => { await act(p, '#fc-card', mobile); await p.waitForSelector('.fc-back [data-fc="speak-ex"]'); await act(p, '.fc-back [data-fc="speak-ex"]', mobile); });
    // 單字卡：聽音辨義（第一張卡開始後自動播放）
    await resetLog(p);
    await fcStart(p, site, mobile, 'listen-meaning');
    r['fc-listen-auto'] = { spoken: await spokenTexts(p), dropped: await p.evaluate(() => window.__dropped.filter(Boolean)) };
    // 智慧複習
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/review'); await p.waitForSelector('[data-rv="start-today"]');
    await act(p, '[data-rv="start-today"]', mobile);
    const m = await p.waitForSelector('#fc-card, .modal', { timeout: 8000 });
    if (await m.evaluate(el => el.classList.contains('modal'))) { await act(p, '.modal-actions .btn.primary', mobile); await p.waitForSelector('#fc-card'); }
    await p.waitForTimeout(300);
    await run('rv-speak', () => act(p, '[data-rv="speak"]', mobile));
    // 自我測驗：聽力題（開始後自動播放一次）＋按「發音」
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/quiz'); await p.waitForSelector('.qz-setup');
    await act(p, '.qz-setup [data-cfg="types"][data-v="listening"]', mobile);
    await act(p, '.qz-setup [data-cfg="types"][data-v="meaning-choice"]', mobile);
    await resetLog(p);
    await act(p, '.qz-summary [data-qa="start"]', mobile);
    await p.waitForSelector('.qz-card', { timeout: 20000 }); await p.waitForTimeout(900);
    r['qz-listen-auto'] = { spoken: await spokenTexts(p), dropped: await p.evaluate(() => window.__dropped.filter(Boolean)) };
    await run('qz-play', () => act(p, '.qz-stem [data-qz="play"]', mobile));
    await run('qz-play-ex', async () => {
      await act(p, '.qz-opt >> nth=0', mobile);
      if (await p.$('[data-qz="check"]:not([disabled])')) await act(p, '[data-qz="check"]', mobile);
      await p.waitForSelector('.qz-feedback [data-qz="play-ex"]');
      await act(p, '.qz-feedback [data-qz="play-ex"]', mobile);
    });
    // 學習工具：自動朗讀（第一句由點擊送出，之後的句子由計時器送出）
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/tools?tab=listen&list=highfreq'); await p.waitForSelector('.ls-play');
    await run('tools-autoread', () => act(p, '.ls-play', mobile), 7000);
    if (await p.$('[data-ls="stop"]')) await act(p, '[data-ls="stop"]', mobile);
    // 個人設定：試聽
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
    await run('settings-test', () => act(p, '[data-act="voice-test"]', mobile));
    return r;
  }
  const okItem = (x, n = 1) => x && !x.err && x.spoken && x.spoken.length >= n;
  const fmtTour = r => Object.entries(r).map(([k, v]) => `${k}:${v.err ? '錯誤' : v.spoken.length ? `✓${v.spoken.length}` : `✗(丟棄${v.dropped.length})`}`).join(' ');

  try {
    /* ============================================================ X01 */
    await step('X01', 'iPhone', `iOS 嚴格模型下，修正前（v8.3.1 ${OLD_REF}）單字卡按喇叭的發音被丟棄；修正後按下就送出（在點擊事件中同步呼叫）`, async () => {
      const res = {};
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(IPHONE, 'X01-' + tag, { strict: true, audioSession: true });
        await boot(p, site);
        await fcStart(p, site, true);
        await resetLog(p);
        await p.tap('[data-fc="speak"]'); await p.waitForTimeout(400);
        res[tag] = await p.evaluate(() => ({ spoken: window.__spoken.filter(x => x.text), dropped: window.__dropped.filter(Boolean), unlocked: window.__unlocked }));
        await c.close();
      }
      const ok = res.old.spoken.length === 0 && res.old.dropped.length >= 1 && res.new.spoken.length === 1 && res.new.spoken[0].inG === true && res.new.dropped.length === 0;
      return { ok, detail: `修正前：送出 ${res.old.spoken.length}、丟棄 ${res.old.dropped.length}（「${res.old.dropped[0] || ''}」）；修正後：送出 ${res.new.spoken.length}（「${res.new.spoken[0] && res.new.spoken[0].text}」、在點擊中 ${res.new.spoken[0] && res.new.spoken[0].inG}）、丟棄 ${res.new.dropped.length}` };
    });

    /* ============================================================ X02 */
    let tourNew = null, tourOld = null;
    await step('X02', '全部頁面', 'iPhone（iOS 嚴格模型）逐頁發音：單字卡喇叭／例句／聽音辨義自動播放、智慧複習、自我測驗聽力題自動播放／發音／例句、自動朗讀連續播放、設定試聽，全部真的送進語音引擎', async () => {
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(IPHONE, 'X02-' + tag, { strict: true, audioSession: true });
        await boot(p, site);
        const r = await speechTour(p, site, true);
        if (tag === 'new') { tourNew = r; await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-k="voice-help"]'); await p.locator('[data-voice]').screenshot({ path: path.join(shots, 'iphone-settings-voice-help.png') }); }
        else tourOld = r;
        await c.close();
      }
      const r = tourNew;
      const ok = ['fc-speak', 'fc-speak-ex', 'fc-listen-auto', 'rv-speak', 'qz-listen-auto', 'qz-play', 'qz-play-ex', 'settings-test'].every(k => okItem(r[k])) && okItem(r['tools-autoread'], 2)
        && Object.values(r).every(v => !v.err && !v.dropped.length);
      return { ok, detail: `修正後 ${fmtTour(r)}｜修正前（同一模型）${fmtTour(tourOld)}` };
    });

    /* ============================================================ X03 */
    /* v8.3.4 起移除「audioSession 設為 playback＋無聲音訊」（無法讓網頁語音在靜音模式出聲，見 docs/v8.3.4-notes.md）：
       本項改為檢查 v8.3.4 的行為——按發音時不改 audioSession、不播放任何音訊；第一次點擊啟用語音的部分不變 */
    await step('X03', 'iPhone', 'iPhone 啟用語音：第一次在發音頁面點擊（非發音按鈕）時送出一次空白朗讀啟用語音，且只有一次；按發音時不改 navigator.audioSession、不播放無聲音訊（v8.3.4 起）', async () => {
      const { c, p } = await newCtx(IPHONE, 'X03', { strict: true, audioSession: true });
      await boot(p);
      const t0 = await p.evaluate(() => navigator.audioSession.type);
      // 在總覽頁點擊：不是發音頁面，不啟用
      await p.evaluate(() => document.querySelector('.main, main, body').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await p.waitForTimeout(100);
      const home = await p.evaluate(() => ({ n: window.__spoken.length, unlocked: window.__unlocked }));
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await p.tap('.fc-setup [data-cfg="mode"][data-v="zh-en"]', { timeout: 8000 }); await p.waitForTimeout(100);
      await p.tap('.fc-setup [data-cfg="mode"][data-v="en-zh"]', { timeout: 8000 }); await p.waitForTimeout(100);
      const primeRec = await p.evaluate(() => window.__spoken.slice());
      const afterPrime = await p.evaluate(() => ({ unlocked: window.__unlocked, type: navigator.audioSession.type, plays: window.__plays.length }));
      await fcStart(p, base, true);
      await resetLog(p);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(300);
      const s = await p.evaluate(() => ({ type: navigator.audioSession.type, plays: window.__plays.slice(), spoken: window.__spoken.filter(x => x.text) }));
      await p.tap('[data-fc="speak"]', { timeout: 8000 }); await p.waitForTimeout(300);
      const plays2 = await p.evaluate(() => window.__plays.length);
      await c.close();
      const blanks = primeRec.filter(x => x.text === '');
      const ok = t0 === 'auto' && home.n === 0 && !home.unlocked && blanks.length === 1 && blanks[0].volume === 0 && afterPrime.unlocked && afterPrime.type === 'auto' && afterPrime.plays === 0
        && s.type === 'auto' && s.plays.length === 0 && s.spoken.length === 1 && s.spoken[0].inG && plays2 === 0;
      return { ok, detail: `初始 ${t0}；總覽點擊後啟用 ${home.unlocked}；單字卡頁兩次點擊 → 空白朗讀 ${blanks.length} 次（音量 ${blanks[0] && blanks[0].volume}）、音訊類型 ${afterPrime.type}；按發音後音訊類型 ${s.type}、無聲音訊 ${s.plays.length} 次、在點擊中送出 ${s.spoken.length}；再按一次後無聲音訊共 ${plays2} 次` };
    });

    /* ============================================================ X04 */
    await step('X04', '語音選擇', '自動選擇語音時排除 Apple 特效／復古語音（Albert、Bad News、Eddy、Whisper），選 Samantha；設定頁語音清單也不列出特效語音；英式選 Daniel', async () => {
      const res = {};
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(IPHONE, 'X04-' + tag, {});
        await boot(p, site);
        await p.goto(site + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
        const opts = await p.$$eval('[data-fcv-sel="voiceURI"] option', os => os.map(o => o.textContent.trim()));
        await resetLog(p);
        await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(300);
        const us = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => x.voice)[0]);
        await p.tap('[data-voice] [data-fcv="accent"][data-v="uk"]'); await p.waitForTimeout(200);
        await resetLog(p);
        await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(300);
        const uk = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => ({ v: x.voice, l: x.lang }))[0]);
        res[tag] = { opts, us, uk };
        await c.close();
      }
      const n = res.new;
      const ok = /Samantha/.test(n.us || '') && n.opts.length === 2 && n.opts.some(o => /Samantha/.test(o)) && !n.opts.some(o => /Albert|Bad News|Eddy|Whisper/.test(o)) && /Daniel/.test(n.uk.v || '') && n.uk.l === 'en-GB';
      return { ok, detail: `修正後：美式自動選 ${n.us}、清單 ${n.opts.join('／')}、英式 ${n.uk.v}（${n.uk.l}）｜修正前：美式自動選 ${res.old.us}、清單 ${res.old.opts.length - 1} 種` };
    });

    /* ============================================================ X05 */
    await step('X05', 'Android', 'Android 式語言代碼（en_us、en_GB）：語音能被辨識為美式／英式，送出的語言代碼統一為 en-US／en-GB；設定頁顯示美式 1、英式 1', async () => {
      const voices = [{ name: 'English United States', lang: 'en_us', voiceURI: 'en-us-x-sfg-local', localService: true, default: false }, { name: 'English United Kingdom', lang: 'en_GB', voiceURI: 'en-gb-x-gba-local', localService: true, default: false }];
      const { c, p } = await newCtx(ANDROID, 'X05', { voices });
      await boot(p);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
      const desc = ws(await p.textContent('[data-voice]'));
      await resetLog(p);
      await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(300);
      const a = await p.evaluate(() => window.__spoken.filter(x => x.text)[0]);
      await p.tap('[data-voice] [data-fcv="accent"][data-v="uk"]'); await p.waitForTimeout(200);
      await resetLog(p);
      await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(300);
      const b = await p.evaluate(() => window.__spoken.filter(x => x.text)[0]);
      const androidOpen = await p.$eval('[data-k="voice-help"] details[open] summary', s => s.textContent.trim()).catch(() => '');
      await c.close();
      const ok = a && a.lang === 'en-US' && a.voice === 'en-us-x-sfg-local' && b && b.lang === 'en-GB' && b.voice === 'en-gb-x-gba-local' && /美式英文語音 1 種/.test(desc) && androidOpen === 'Android';
      return { ok, detail: `美式 ${a && a.voice}（${a && a.lang}）；英式 ${b && b.voice}（${b && b.lang}）；說明自動展開「${androidOpen}」` };
    });

    /* ============================================================ X06 */
    await step('X06', '引擎狀態', '語音引擎卡在「暫停」時：按發音會先恢復再播放（修正前一直沒有聲音）', async () => {
      const res = {};
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(DESK, 'X06-' + tag, { paused: true });
        await boot(p, site);
        await p.goto(site + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
        await p.click('[data-act="voice-test"]'); await p.waitForTimeout(500);
        res[tag] = await p.evaluate(() => ({ spoken: window.__spoken.filter(x => x.text).length, resumes: window.__resumes }));
        await c.close();
      }
      return { ok: res.old.spoken === 0 && res.new.spoken === 1 && res.new.resumes >= 1, detail: `修正前播放 ${res.old.spoken} 次；修正後播放 ${res.new.spoken} 次（呼叫 resume ${res.new.resumes} 次）` };
    });

    /* ============================================================ X07 */
    await step('X07', '重試', '指定的語音回報失敗（synthesis-failed）時，自動改用裝置預設語音（只設語言、不指定 voice）重試一次並播放成功，不顯示錯誤提示', async () => {
      const { c, p } = await newCtx(DESK, 'X07', { failVoice: true });
      await boot(p);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
      await p.click('[data-act="voice-test"]'); await p.waitForTimeout(800);
      const sp = await p.evaluate(() => window.__spoken.slice());
      const toastTxt = await p.$eval('.toast-stack', t => t.textContent).catch(() => '');
      await c.close();
      const failed = sp.filter(x => x.failed), okd = sp.filter(x => x.text && !x.failed);
      const ok = failed.length === 1 && okd.length === 1 && okd[0].voice === null && okd[0].lang === 'en-US' && !/沒有播放出發音/.test(toastTxt);
      return { ok, detail: `失敗 ${failed.length} 次（${failed[0] && failed[0].voice}）→ 重試播放 ${okd.length} 次（voice ${okd[0] && okd[0].voice}、${okd[0] && okd[0].lang}）；錯誤提示 ${/沒有播放出發音/.test(toastTxt)}` };
    });

    /* ============================================================ X08 */
    await step('X08', '提示', '語音引擎完全沒有開始（也沒有錯誤）：3 秒後自動重試，仍失敗時顯示「沒有播放出發音」提示（只一次），「查看說明」開啟個人設定「語音」的「聽不到發音？」', async () => {
      const { c, p } = await newCtx(IPHONE, 'X08', { never: true });
      await boot(p);
      await fcStart(p, base, true);
      await resetLog(p);
      await p.tap('[data-fc="speak"]');
      await p.waitForTimeout(1500);
      const early = await p.$$eval('.toast', ts => ts.map(t => t.textContent).join('|'));
      await p.waitForSelector('.toast button', { timeout: 12000 });
      const tries = await p.evaluate(() => window.__spoken.filter(x => x.never && x.text).length);
      const txt = await p.$$eval('.toast', ts => ts.map(t => t.textContent).join('|'));
      const nToast = (txt.match(/沒有播放出發音/g) || []).length;
      await p.tap('.toast button');
      await p.waitForSelector('[data-k="voice-help"]', { timeout: 8000 });
      await p.waitForTimeout(300);
      const url = p.url();
      const help = ws(await p.textContent('[data-k="voice-help"]'));
      const open = await p.$eval('[data-k="voice-help"] details[open] summary', s => s.textContent.trim()).catch(() => '');
      await c.close();
      const ok = !/沒有播放出發音/.test(early) && tries === 2 && nToast === 1 && /#\/settings\?section=voice/.test(url) && /聽不到發音/.test(help) && /靜音/.test(help) && /LINE/.test(help) && open === 'iPhone／iPad' && !/[你您]/.test(help);
      return { ok, detail: `1.5 秒內提示 ${/沒有播放出發音/.test(early)}；嘗試 ${tries} 次後提示「${txt.slice(0, 40)}」${nToast} 則；查看說明 → ${url.replace(origin, '')}，自動展開「${open}」` };
    });

    /* ============================================================ X09 */
    await step('X09', '說明與診斷', 'LINE 內建瀏覽器顯示「改用 Safari 或 Chrome 開啟」提醒；問題回報資訊勾選「加入瀏覽器與裝置類型」時才加入語音狀態（語音數、自動選用語音、iPhone 啟用狀態、內建瀏覽器），預設不加入；手機 320／375px 淺色／深色沒有水平捲動', async () => {
      const { c, p } = await newCtx({ ...IPHONE, userAgent: LINE_UA }, 'X09', { audioSession: true });
      await boot(p);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-k="voice-help"]');
      const notice = ws(await p.textContent('[data-k="voice-inapp"]').catch(() => ''));
      await p.goto(base + '#/settings?section=feedback'); await p.waitForSelector('[data-act="diag"]');
      await p.click('[data-act="diag"]'); await p.waitForSelector('.diag-text', { timeout: 10000 });
      const diag0 = await p.$eval('.diag-text', t => t.value);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.check('[data-diag="device"]');
      await p.click('[data-act="diag"]'); await p.waitForSelector('.diag-text', { timeout: 10000 });
      const diag = await p.$eval('.diag-text', t => t.value);
      await c.close();
      const fails = [];
      for (const scheme of ['light', 'dark']) for (const [w, h] of [[320, 568], [375, 667]]) {
        const { c: c2, p: p2 } = await newCtx({ ...IPHONE, viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 2 }, `X09-${w}`, {});
        await boot(p2);
        await p2.goto(base + '#/settings?section=voice'); await p2.waitForSelector('[data-k="voice-help"]');
        await p2.locator('[data-k="voice-help"]').scrollIntoViewIfNeeded();
        const m = await p2.evaluate(() => ({ vw: innerWidth, docW: document.documentElement.scrollWidth, r: document.querySelector('[data-k="voice-help"]').getBoundingClientRect().right }));
        if (m.docW > m.vw || m.r > m.vw) fails.push(`${scheme}${w}：${m.docW}/${Math.round(m.r)}`);
        await p2.locator('[data-k="voice-help"]').screenshot({ path: path.join(shots, `phone${w}-${scheme}-voice-help.png`) });
        await c2.close();
      }
      const line = (diag.split('\n').find(l => l.startsWith('語音：')) || '');
      const ok = !/語音：/.test(diag0) && /LINE/.test(notice) && /Safari 或 Chrome/.test(notice) && /妳/.test(notice) && /英文語音 美式 1、英式 1/.test(line) && /Samantha/.test(line) && /iPhone／iPad/.test(line) && /LINE 內建瀏覽器/.test(line) && !fails.length;
      return { ok, detail: `提醒「${notice.slice(0, 50)}…」；未勾選時含語音狀態 ${/語音：/.test(diag0)}；勾選後 ${line}；版面 ${fails.length ? fails.join('、') : '320／375 淺色深色都沒有水平捲動'}` };
    });

    /* ============================================================ X10 */
    await step('X10', '電腦版', '電腦版不受 iPhone 專用處理影響：不送空白朗讀、不改 audioSession、不播放無聲音訊；連續按發音時先停止上一段（cancel）再播放，換卡時停止', async () => {
      const { c, p } = await newCtx(DESK, 'X10', { audioSession: true, dur: 1500 });
      await boot(p);
      await fcStart(p, base, false);
      await resetLog(p);
      await p.click('[data-fc="speak"]'); await p.waitForTimeout(10);
      const c0 = await p.evaluate(() => window.__cancels);
      await p.click('[data-fc="speak"]'); await p.waitForTimeout(300);
      const c1 = await p.evaluate(() => window.__cancels);
      const s = await p.evaluate(() => ({ spoken: window.__spoken.slice(), type: navigator.audioSession.type, plays: window.__plays.length }));
      await p.focus('#fc-card'); await p.keyboard.press('Space'); await p.waitForTimeout(450);
      const c15 = await p.evaluate(() => window.__cancels);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450);
      const c2 = await p.evaluate(() => window.__cancels);
      await c.close();
      const blanks = s.spoken.filter(x => x.text === '').length;
      const words = s.spoken.filter(x => x.text);
      const ok = blanks === 0 && s.type === 'auto' && s.plays === 0 && words.length >= 1 && c1 > c0 && c2 > c15;
      return { ok, detail: `空白朗讀 ${blanks}；audioSession ${s.type}；無聲音訊 ${s.plays}；播放 ${words.length} 次；連按時停止上一段 ${c1 > c0}；換卡時停止 ${c2 > c15}` };
    });

    /* ============================================================ X11 */
    await step('X11', '學習紀錄', `只操作發音不會改變任何學習紀錄；從 v8.3.1（${OLD_REF}）更新後，熟悉度、收藏與語音設定（口音、速度、音量）完全相同並套用到發音`, async () => {
      // (a) 發音前後
      const { c, p } = await newCtx(IPHONE, 'X11a', { strict: true, audioSession: true });
      await boot(p);
      await seed(p);
      // 先重新載入並等待學習分析的每日快照寫完，之後只操作發音
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true); await p.waitForTimeout(2500);
      await fcStart(p, base, true);
      await p.waitForTimeout(2500);
      const a = await p.evaluate(dumpAll);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(200);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(200);
      await p.tap('#fc-card'); await p.waitForSelector('.fc-back [data-fc="speak-ex"]');
      await p.tap('.fc-back [data-fc="speak-ex"]'); await p.waitForTimeout(300);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
      await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(600);
      const b = await p.evaluate(dumpAll);
      await c.close();
      /* 翻面只改單字卡的畫面狀態（進度備份），不是學習紀錄：比對時排除單字卡進度與最後瀏覽頁面 */
      const VOL = ['gsatVocabLab.lastView.v1', 'gsatVocabLab.flashcards.session.v1'];
      const strip = d => ({ idb: Object.fromEntries(Object.entries(d.idb).map(([k, v]) => [k, k === 'meta' ? v.filter(([key]) => key !== 'flashcardSession') : v])), ls: Object.fromEntries(Object.entries(d.ls).filter(([k]) => !VOL.includes(k))) });
      const same1 = JSON.stringify(strip(a)) === JSON.stringify(strip(b));
      const d1 = []; { const A = strip(a), B = strip(b); for (const n of new Set([...Object.keys(A.idb), ...Object.keys(B.idb)])) if (JSON.stringify(A.idb[n]) !== JSON.stringify(B.idb[n])) d1.push('IDB ' + n); for (const k of new Set([...Object.keys(A.ls), ...Object.keys(B.ls)])) if (A.ls[k] !== B.ls[k]) d1.push('LS ' + k); }
      const nSense = (a.idb.senseStates || []).length;
      // (b) 從 v8.3.1 更新
      const { c: c2, p: p2 } = await newCtx(DESK, 'X11b', {});
      await boot(p2, OLD);
      const v0 = ws(await p2.textContent('.footer-ver'));
      const sd = await seed(p2);
      await p2.evaluate(() => {
        localStorage.setItem('gsatVocabLab.flashcards.v1', JSON.stringify({ ...(JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.v1') || '{}')), accent: 'uk', rate: 0.85 }));
        localStorage.setItem('gsatVocabLab.voice.v1', JSON.stringify({ ...(JSON.parse(localStorage.getItem('gsatVocabLab.voice.v1') || '{}')), volume: 0.7 }));
      });
      await p2.reload(); await p2.waitForFunction(() => window.__gsatBooted === true); await p2.waitForTimeout(800);
      let a2 = await p2.evaluate(dumpAll);
      await boot(p2, base); await p2.waitForTimeout(1200);
      const v1 = ws(await p2.textContent('.footer-ver'));
      let b2 = await p2.evaluate(dumpAll);
      await p2.goto(base + '#/settings?section=voice'); await p2.waitForSelector('[data-act="voice-test"]');
      await resetLog(p2);
      await p2.click('[data-act="voice-test"]'); await p2.waitForTimeout(400);
      const sp = await p2.evaluate(() => window.__spoken.filter(x => x.text)[0]);
      const lv = await p2.evaluate(async ids => { const S = await import(new URL('js/store.js', location.href).href); return ids.map(id => S.getSenseLevel(id)); }, sd.senses);
      await c2.close();
      /* v8.8.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [a2, b2, stripped] = DC.stripCanonUpgrade(a2, b2);
      const diffs = [];
      for (const n of new Set([...Object.keys(a2.idb), ...Object.keys(b2.idb)])) if (JSON.stringify(a2.idb[n]) !== JSON.stringify(b2.idb[n])) diffs.push('IDB ' + n);
      for (const k of new Set([...Object.keys(a2.ls), ...Object.keys(b2.ls)])) if (k !== 'gsatVocabLab.lastView.v1' && a2.ls[k] !== b2.ls[k]) diffs.push('LS ' + k);
      const ok = same1 && nSense >= 10 && v0 === 'v8.3.1' && v1 === `v${SITE_VERSION}` && !diffs.length && JSON.stringify(lv) === JSON.stringify(sd.levels)
        && sp && sp.lang === 'en-GB' && sp.rate === 0.85 && sp.volume === 0.7;
      return { ok, detail: `發音前後學習紀錄相同 ${same1}${d1.length ? '（不同：' + d1.join('、') + '）' : ''}（senseStates ${nSense} 筆）；${v0} → ${v1}：不同的項目 ${diffs.length ? diffs.join('、') : '無'}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；熟悉度 ${lv.join(',')}；更新後試聽 ${sp && sp.lang}／速度 ${sp && sp.rate}／音量 ${sp && sp.volume}` };
    });

    /* ============================================================ X12 */
    await step('X12', '版本與離線', `頁尾 v${SITE_VERSION}、版本更新紀錄最新為 ${SITE_VERSION}；離線快取 gsat-vocab-lab-${SITE_VERSION}-${BUILD} 含新版 speech.js；離線時單字卡發音正常`, async () => {
      const c = await browser.newContext({ ...IPHONE });
      await c.addInitScript(engineInit, { strict: true, audioSession: true });
      const p = await c.newPage(); watch(p, 'X12');
      await boot(p);
      const foot = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=changelog'); await p.waitForSelector('[data-section="changelog"]'); await p.waitForTimeout(600);
      const cl = ws(await p.textContent('[data-section="changelog"]'));
      await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
      const want = `gsat-vocab-lab-${SITE_VERSION}-${BUILD}`;
      let keys = [];
      for (let i = 0; i < 90; i++) { keys = await p.evaluate(async () => (await caches.keys())); if (keys.includes(want)) break; await p.waitForTimeout(1000); }
      const hasSpeech = await p.evaluate(async k => { const ca = await caches.open(k); const r = await ca.match(new URL('js/flashcards/speech.js', location.href).href); return r ? /autoUnlock/.test(await r.text()) : false; }, want);
      await c.setOffline(true);
      await p.goto(base + '#/'); await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
      await fcStart(p, base, true);
      await resetLog(p);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(400);
      const offSpoken = await spokenTexts(p);
      await c.setOffline(false);
      await c.close();
      const i832 = cl.indexOf(SITE_VERSION), i831 = cl.indexOf('8.3.1');
      const ok = foot === `v${SITE_VERSION}` && i832 >= 0 && i832 < i831 && /發音/.test(cl) && keys.includes(want) && hasSpeech && offSpoken.length === 1;
      return { ok, detail: `頁尾 ${foot}；更新紀錄 ${SITE_VERSION} 在 8.3.1 之前 ${i832 >= 0 && i832 < i831}；快取 ${keys.join(',')}（新版 speech.js ${hasSpeech}）；離線時發音 ${offSpoken.length} 次` };
    });

    /* ============================================================ X13 */
    await step('X13', '錯誤', '以上所有頁面沒有 JavaScript 錯誤；網站沒有連到外部網址（語音只用瀏覽器內建功能）', async () => {
      return { ok: !errors.length && !external.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部請求 ${external.length}${external.length ? '：' + external.slice(0, 3).join(' | ') : ''}` };
    });
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'e2e-v8-3-2-results.json'), JSON.stringify({ version: SITE_VERSION, build: BUILD, at: new Date().toISOString(), results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
