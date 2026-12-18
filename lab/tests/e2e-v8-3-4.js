/* ==========================================================================
   v8.3.4 端對端測試：iPhone／iPad 自我測驗聽力題（聽音辨義）按「重播發音」沒有聲音
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-3-4.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-3-4-out
   無頭瀏覽器沒有真正的語音輸出：與 e2e-v8-3-2.js 相同，以模擬的 speechSynthesis 記錄「哪些朗讀真的送進語音引擎」，
   另外模擬 navigator.audioSession 與 <audio>.play()，檢查本版不再改變音訊類型、不再播放無聲音訊。
   - strict：iOS 嚴格模型（語音尚未啟用前，只接受點擊／按鍵事件中同步呼叫的 speak()）。
   - stuck：語音引擎一開始就卡著一段不會結束的朗讀（speaking＝true），只有 cancel() 能清除；window.__stick() 可在任何時候讓引擎卡住。
   - ipad：iPad 以電腦版網站模式開啟（UA 為 Macintosh、maxTouchPoints 5）；standalone：從主畫面圖示開啟。
   Z01、Z05、Z07 會在 repo 根目錄建立暫存資料夾 _old834/lab（OLD_REF，預設 v8.3.3＝605b9df），用同一個模型比較修正前後；
   結束時刪除。ONLY=Z01,Z02 只跑部分項目。截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-3-4-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '605b9df';   // v8.3.3
const OLD = `${origin}/_old834/lab/`;
const SITE_SRC = fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8');
const SITE_VERSION = (SITE_SRC.match(/version:\s*'([^']+)'/) || [])[1];
const SW_SRC = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
const BUILD = (/const BUILD = '([^']+)'/.exec(SW_SRC) || [])[1];
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const IPHONE = { ...devices['iPhone 13'] };
const ANDROID = { ...devices['Pixel 7'] };
/* iPadOS 的 Safari 預設以電腦版網站模式開啟：UA 與 Mac 相同，只能從多點觸控分辨 */
const IPAD = {
  viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true, isMobile: false,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15',
};

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function prepareOld() {
  const old = path.join(repo, '_old834');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
const ws = s => String(s || '').replace(/\s+/g, ' ').trim();

/* 模擬語音引擎（在頁面中執行；與 e2e-v8-3-2.js 相同，另加 stuck、ipad、standalone） */
function engineInit(cfg) {
  const C = cfg || {};
  window.__spoken = []; window.__dropped = []; window.__cancels = 0; window.__resumes = 0; window.__plays = [];
  window.__unlocked = !C.strict; window.__inEvt = false;
  if (C.ipad) {
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5, configurable: true });
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel', configurable: true });
  }
  if (C.standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
  ['click', 'keydown', 'touchend'].forEach(t => window.addEventListener(t, () => { window.__inEvt = true; setTimeout(() => { window.__inEvt = false; }, 0); }, true));
  const voices = C.voices || [
    { name: 'Albert', lang: 'en-US', voiceURI: 'com.apple.speech.synthesis.voice.Albert', localService: true, default: true },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'com.apple.voice.compact.en-US.Samantha', localService: true, default: true },
    { name: 'Daniel', lang: 'en-GB', voiceURI: 'com.apple.voice.compact.en-GB.Daniel', localService: true, default: true },
    { name: 'Meijia', lang: 'zh-TW', voiceURI: 'com.apple.voice.compact.zh-TW.Meijia', localService: true, default: true },
  ];
  const queue = [];
  let cur = C.stuck ? { text: '(stale)' } : null;
  const fake = {
    speaking: !!C.stuck, pending: false, paused: !!C.paused, getVoices: () => voices,
    speak(u) {
      const inG = window.__inEvt;
      if (!window.__unlocked) { if (inG) window.__unlocked = true; else { window.__dropped.push(u.text); return; } }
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
    window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice ? u.voice.voiceURI : null, inG: it.inG, rate: u.rate, volume: u.volume, at: Date.now() });
    setTimeout(() => { if (cur === u && u.onstart) u.onstart(); }, 5);
    setTimeout(() => { if (cur !== u) return; cur = null; fake.speaking = false; if (u.onend) u.onend(); next(); }, C.dur || 40);
  }
  window.__stick = () => { cur = { text: '(stale)' }; fake.speaking = true; };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  if (C.audioSession) Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
  HTMLMediaElement.prototype.play = function () { window.__plays.push({ src: String(this.src || '').slice(0, 22), inG: window.__inEvt }); return Promise.resolve(); };
}
const spokenTexts = p => p.evaluate(() => window.__spoken.filter(x => x.text).map(x => x.text));
const resetLog = p => p.evaluate(() => { window.__spoken = []; window.__dropped = []; window.__cancels = 0; window.__plays = []; });
const snap = p => p.evaluate(() => ({ spoken: window.__spoken.filter(x => x.text), dropped: window.__dropped.filter(Boolean), cancels: window.__cancels, plays: window.__plays.slice(), type: navigator.audioSession ? navigator.audioSession.type : null }));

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
    const n = S.change(ops, 'v8.3.4 測試資料');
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
  const act = async (p, sel, touch) => { if (touch) await p.tap(sel, { timeout: 8000 }); else await p.click(sel, { timeout: 8000 }); };
  /* 自我測驗：只選指定題型的練習（預設題型是「選出中文意思」，先加入 type 再取消預設） */
  async function qzStart(p, site, touch, type = 'listening') {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/quiz'); await p.waitForSelector('.qz-setup');
    // 只留下指定的題型（題型設定會記住上一次的選擇，所以依 aria-checked 逐一調整）
    await act(p, `.qz-setup [data-cfg="types"][data-v="${type}"]`, touch);
    for (let i = 0; i < 20; i++) {
      const extra = await p.$$eval('.qz-setup [data-cfg="types"][aria-checked="true"]', (els, t) => els.map(e => e.dataset.v).filter(v => v !== t), type);
      const want = await p.$eval(`.qz-setup [data-cfg="types"][data-v="${type}"]`, e => e.getAttribute('aria-checked'));
      if (want !== 'true') { await act(p, `.qz-setup [data-cfg="types"][data-v="${type}"]`, touch); continue; }
      if (!extra.length) break;
      await act(p, `.qz-setup [data-cfg="types"][data-v="${extra[0]}"]`, touch);
    }
    await resetLog(p);
    await act(p, '.qz-summary [data-qa="start"]', touch);
    await p.waitForSelector('.qz-card', { timeout: 20000 }); await p.waitForTimeout(900);
  }
  /* 練習模式：作答第 1 題 → 確認答案 → 下一題（第 2 題自動播放）→ 按「重播發音」兩次；回傳每個階段送進引擎的朗讀 */
  async function listenFlow(p, touch) {
    const r = {};
    r.q1 = await snap(p);
    r.q1Label = ws(await p.textContent('.qz-stem [data-qz="play"]'));
    await resetLog(p);
    await act(p, '.qz-opt >> nth=0', touch);
    if (await p.$('[data-qz="check"]:not([disabled])')) await act(p, '[data-qz="check"]', touch);
    await p.waitForSelector('[data-qz="next"]');
    await act(p, '[data-qz="next"]', touch); await p.waitForTimeout(700);
    r.q2 = await snap(p);
    r.q2Label = ws(await p.textContent('.qz-stem [data-qz="play"]'));
    await resetLog(p);
    await act(p, '.qz-stem [data-qz="play"]', touch); await p.waitForTimeout(300);
    r.replay1 = await snap(p);
    await resetLog(p);
    await act(p, '.qz-stem [data-qz="play"]', touch); await p.waitForTimeout(300);
    r.replay2 = await snap(p);
    r.hint = ws(await p.textContent('[data-k="speech-hint"]').catch(() => ''));
    return r;
  }
  /* 測驗設定在模組載入時讀取：改完 localStorage 後重新載入 */
  async function setQuizPref(p, obj) {
    await p.evaluate(o => { const k = 'gsatVocabLab.quiz.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...s, ...o })); }, obj);
    await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
  }
  const fmtFlow = r => ['q1', 'q2', 'replay1', 'replay2'].map(k => `${k}:送出${r[k].spoken.length}／丟棄${r[k].dropped.length}／audioSession ${r[k].type}／無聲音訊${r[k].plays.length}`).join('；');

  try {
    /* ============================================================ Z01 */
    await step('Z01', 'iPad', `iPad（電腦版網站模式、從主畫面圖示開啟、iOS 嚴格模型）聽音辨義：第 1 題、第 2 題自動播放與連按兩次「重播發音」都送進語音引擎；不再把音訊類型改為 playback、不再播放無聲音訊（修正前 v8.3.3 ${OLD_REF} 會）`, async () => {
      const res = {};
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(IPAD, 'Z01-' + tag, { strict: true, audioSession: true, ipad: true, standalone: true });
        await boot(p, site);
        await qzStart(p, site, true);
        res[tag] = await listenFlow(p, true);
        if (tag === 'new') {
          await p.screenshot({ path: path.join(shots, 'ipad-1180-listening-replay.png') });
          await p.locator('.qz-audio').scrollIntoViewIfNeeded();
          const box = await p.evaluate(() => { const a = document.querySelector('.qz-audio').getBoundingClientRect(); const h = document.querySelector('[data-k="speech-hint"]').getBoundingClientRect(); return { gap: Math.round(h.top - a.bottom), left: Math.round(h.left - a.left) }; });
          res.box = box;
        }
        await c.close();
      }
      const n = res.new, o = res.old;
      const all = k => n[k].spoken.length >= 1 && !n[k].dropped.length;
      const ok = all('q1') && all('q2') && all('replay1') && all('replay2') && n.replay1.spoken[0].inG && n.replay2.spoken[0].inG
        && ['q1', 'q2', 'replay1', 'replay2'].every(k => n[k].type === 'auto' && n[k].plays.length === 0)
        && n.q2Label === '重播發音' && /iPhone／iPad/.test(n.hint) && /靜音/.test(n.hint)
        && ['q1', 'q2', 'replay1', 'replay2'].some(k => o[k].type === 'playback') && ['q1', 'q2', 'replay1', 'replay2'].some(k => o[k].plays.some(x => /^data:audio\/wav/.test(x.src)));
      return { ok, detail: `修正後 ${fmtFlow(n)}；按鈕「${n.q2Label}」；提示「${n.hint}」（在按鈕下方 ${res.box && res.box.gap}px）｜修正前（同一模型）${fmtFlow(o)}` };
    });

    /* ============================================================ Z02 */
    let tour = null;
    await step('Z02', '全部頁面', 'iPhone（iOS 嚴格模型）逐頁發音仍全部送進語音引擎：單字卡喇叭、聽音辨義自動播放、智慧複習、自我測驗聽音辨義（自動播放、下一題自動播放、重播兩次）、聽音拼字、設定試聽；整個過程音訊類型維持 auto、沒有播放任何 <audio>', async () => {
      let { c, p } = await newCtx(IPHONE, 'Z02', { strict: true, audioSession: true });
      await boot(p);
      const r = {};
      const run = async (key, fn, wait = 350) => { await resetLog(p); try { await fn(); } catch (e) { r[key] = { err: e.message.split('\n')[0] }; return; } await p.waitForTimeout(wait); r[key] = await snap(p); };
      const mark = s => { if (process.env.DEBUG) console.log('  Z02', s); }; // DEBUG=1 時印出目前步驟
      // 單字卡
      mark('fc');
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await act(p, '[data-fc="start"]', true); await p.waitForTimeout(200);
      if (await p.$('.modal')) await act(p, '.modal-actions .btn.primary', true);
      await p.waitForSelector('#fc-card'); await p.waitForTimeout(400);
      await run('fc-speak', () => act(p, '[data-fc="speak"]', true));
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await act(p, '.fc-setup [data-cfg="mode"][data-v="listen-meaning"]', true);
      await resetLog(p);
      await act(p, '[data-fc="start"]', true); await p.waitForTimeout(200);
      if (await p.$('.modal')) await act(p, '.modal-actions .btn.primary', true);
      await p.waitForSelector('#fc-card'); await p.waitForTimeout(700);
      r['fc-listen-auto'] = await snap(p);
      // 智慧複習
      mark('review');
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(base + '#/review'); await p.waitForSelector('[data-rv="start-today"]');
      await act(p, '[data-rv="start-today"]', true);
      const m = await p.waitForSelector('#fc-card, .modal', { timeout: 8000 });
      if (await m.evaluate(el => el.classList.contains('modal'))) { await act(p, '.modal-actions .btn.primary', true); await p.waitForSelector('#fc-card'); }
      await p.waitForTimeout(300);
      await run('rv-speak', () => act(p, '[data-rv="speak"]', true));
      // 自我測驗：聽音辨義
      mark('quiz-listening');
      await qzStart(p, base, true, 'listening');
      const f = await listenFlow(p, true);
      Object.assign(r, { 'qz-q1': f.q1, 'qz-q2': f.q2, 'qz-replay1': f.replay1, 'qz-replay2': f.replay2 });
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      // 自我測驗：聽音拼字（上一份聽音辨義還沒交卷，改用新的分頁環境開始，同樣是 iOS 嚴格模型）
      mark('quiz-spell');
      await c.close();
      ({ c, p } = await newCtx(IPHONE, 'Z02b', { strict: true, audioSession: true }));
      await boot(p);
      await qzStart(p, base, true, 'listen-spell');
      r['qz-spell-auto'] = await snap(p);
      const spellHint = ws(await p.textContent('[data-k="speech-hint"]').catch(() => ''));
      await run('qz-spell-play', () => act(p, '.qz-stem [data-qz="play"]', true));
      // 設定試聽
      mark('settings');
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
      await run('settings-test', () => act(p, '[data-act="voice-test"]', true));
      await c.close();
      tour = r;
      const okItem = x => x && !x.err && x.spoken.length >= 1 && !x.dropped.length && x.type === 'auto' && x.plays.length === 0;
      const keys = Object.keys(r);
      const ok = keys.length === 10 && keys.every(k => okItem(r[k])) && /靜音/.test(spellHint);
      return { ok, detail: keys.map(k => `${k}:${r[k].err ? '錯誤 ' + r[k].err : `✓${r[k].spoken.length}${r[k].dropped.length ? `✗${r[k].dropped.length}` : ''}${r[k].type !== 'auto' ? ' ' + r[k].type : ''}${r[k].plays.length ? ' audio' + r[k].plays.length : ''}`}`).join(' ') + `；聽音拼字提示 ${/靜音/.test(spellHint)}` };
    });

    /* ============================================================ Z03 */
    await step('Z03', '提示', '聽力題下方的提示依裝置顯示：iPhone／iPad 提醒關閉靜音模式、Android 提醒調高媒體音量、電腦版不顯示；交卷後的結果頁不顯示；手機 320／375px 淺色／深色沒有水平捲動，提示不遮住按鈕與選項', async () => {
      const got = {};
      for (const [tag, opts, cfg] of [['iphone', IPHONE, {}], ['android', ANDROID, {}], ['desk', DESK, {}]]) {
        const touch = tag !== 'desk';
        const { c, p } = await newCtx(opts, 'Z03-' + tag, cfg);
        await boot(p);
        await qzStart(p, base, touch);
        got[tag] = ws(await p.textContent('[data-k="speech-hint"]').catch(() => ''));
        if (tag === 'iphone') {
          // 作答完全部題目並交卷：結果頁（解析中的聽力題）不顯示提示
          for (let i = 0; i < 12; i++) {
            if (await p.$('.qz-result, [data-qr], .qz-results')) break;
            const opt = await p.$('.qz-opt:not([aria-disabled])');
            if (opt) await act(p, '.qz-opt:not([aria-disabled]) >> nth=0', true);
            if (await p.$('[data-qz="check"]:not([disabled])')) await act(p, '[data-qz="check"]', true);
            const nx = await p.$('[data-qz="next"]');
            if (nx) await act(p, '[data-qz="next"]', true);
            await p.waitForTimeout(250);
          }
          await p.waitForTimeout(800);
          got.result = { url: p.url().replace(origin, ''), hints: await p.$$eval('[data-k="speech-hint"]', x => x.length) };
        }
        await c.close();
      }
      const fails = [];
      for (const scheme of ['light', 'dark']) for (const [w, h] of [[320, 568], [375, 667]]) {
        const { c, p } = await newCtx({ ...IPHONE, viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 2 }, `Z03-${w}${scheme}`, {});
        await boot(p);
        await qzStart(p, base, true);
        const m = await p.evaluate(() => {
          const r = s => document.querySelector(s).getBoundingClientRect();
          const hint = r('[data-k="speech-hint"]'), btn = r('.qz-stem [data-qz="play"]'), opt = r('.qz-opt');
          return { vw: innerWidth, docW: document.documentElement.scrollWidth, right: hint.right, overBtn: hint.top < btn.bottom, overOpt: hint.bottom > opt.top };
        });
        if (m.docW > m.vw || m.right > m.vw || m.overBtn || m.overOpt) fails.push(`${scheme}${w}：${JSON.stringify(m)}`);
        await p.screenshot({ path: path.join(shots, `phone${w}-${scheme}-listening.png`) });
        await c.close();
      }
      const ok = /iPhone／iPad/.test(got.iphone) && /靜音/.test(got.iphone) && /媒體/.test(got.android) && !/靜音/.test(got.android) && got.desk === ''
        && got.result && /result=/.test(got.result.url) && got.result.hints === 0 && !fails.length && !/[你您]/.test(got.iphone + got.android);
      return { ok, detail: `iPhone「${got.iphone}」；Android「${got.android}」；電腦版「${got.desk}」；結果頁 ${got.result && got.result.url} 提示 ${got.result && got.result.hints} 個；版面 ${fails.length ? fails.join('、') : '320／375 淺色深色都正常'}` };
    });

    /* ============================================================ Z04 */
    await step('Z04', '停止語音', '聽力題播放中再按「重播發音」：先停止上一段（cancel）再播放，第二次仍送進語音引擎；播放中換題會停止語音；換到下一題後按「播放發音」照常播放', async () => {
      const { c, p } = await newCtx(DESK, 'Z04', { dur: 2000 });
      await boot(p);
      await setQuizPref(p, { autoPlay: false });
      await qzStart(p, base, false);
      await resetLog(p);
      await p.click('.qz-stem [data-qz="play"]'); await p.waitForTimeout(150);
      const first = await p.evaluate(() => ({ n: window.__spoken.filter(x => x.text).length, speaking: speechSynthesis.speaking }));
      await p.click('.qz-stem [data-qz="play"]'); await p.waitForTimeout(250);
      const again = await p.evaluate(() => ({ n: window.__spoken.filter(x => x.text).length, cancels: window.__cancels, speaking: speechSynthesis.speaking }));
      await resetLog(p);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
      const moved = await p.evaluate(() => ({ cancels: window.__cancels, speaking: speechSynthesis.speaking, label: document.querySelector('.qz-stem [data-qz="play"]').textContent.trim() }));
      await resetLog(p);
      await p.click('.qz-stem [data-qz="play"]'); await p.waitForTimeout(200);
      const next = await p.evaluate(() => window.__spoken.filter(x => x.text).length);
      await c.close();
      const ok = first.n === 1 && first.speaking && again.n === 2 && again.cancels >= 1 && again.speaking && moved.cancels >= 1 && !moved.speaking && /播放發音/.test(moved.label) && next === 1;
      return { ok, detail: `第一次播放 ${first.n}；播放中再按 → 停止 ${again.cancels} 次、共送出 ${again.n}；換題 → 停止 ${moved.cancels} 次、之後播放中 ${moved.speaking}、按鈕「${moved.label}」；下一題按播放送出 ${next}` };
    });

    /* ============================================================ Z05 */
    await step('Z05', '卡住復原', '語音引擎卡著一段不會結束的朗讀時：從背景回到前景會清除（cancel 一次），之後按發音在點擊當下直接送出；引擎沒有卡住時回到前景不呼叫 cancel()；修正前（v8.3.3）回到前景不會清除', async () => {
      const flip = p => p.evaluate(async () => {
        const set = v => Object.defineProperty(document, 'visibilityState', { get: () => v, configurable: true });
        set('hidden'); document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 50));
        set('visible'); document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 50));
        delete document.visibilityState;
      });
      const res = {};
      for (const [tag, site] of [['old', OLD], ['new', base]]) {
        const { c, p } = await newCtx(IPHONE, 'Z05-' + tag, {});
        await boot(p, site);
        await p.goto(site + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
        await p.tap('.page-title'); await p.waitForTimeout(200); // 第一次點擊（iPhone 啟用語音）
        await p.evaluate(() => window.__stick());
        await resetLog(p);
        await flip(p);
        const after = await p.evaluate(() => ({ speaking: speechSynthesis.speaking, cancels: window.__cancels }));
        let tap = [], idle = null;
        if (tag === 'new') {
          await p.waitForTimeout(200); // 學生回到畫面後才會按發音
          await resetLog(p);
          await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(10);
          tap = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => ({ t: x.text, inG: x.inG })));
          await p.waitForTimeout(300);
          await resetLog(p);
          await flip(p);
          idle = await p.evaluate(() => window.__cancels);
        }
        res[tag] = { after, tap, idle };
        await c.close();
      }
      const n = res.new;
      const ok = n.after.cancels === 1 && n.after.speaking === false && n.tap.length === 1 && n.tap[0].inG === true && n.idle === 0 && res.old.after.cancels === 0 && res.old.after.speaking === true;
      return { ok, detail: `修正後：回到前景 cancel ${n.after.cancels} 次、之後播放中 ${n.after.speaking}；按試聽 10ms 內送出 ${n.tap.length}（在點擊中 ${n.tap[0] && n.tap[0].inG}）；沒有卡住時回到前景 cancel ${n.idle} 次｜修正前：回到前景 cancel ${res.old.after.cancels} 次、仍卡住 ${res.old.after.speaking}` };
    });

    /* ============================================================ Z06 */
    await step('Z06', '說明與診斷', '個人設定「聽不到發音？」iPhone／iPad 步驟改為：靜音模式下網頁發音不會出聲、iPad 從控制中心關閉靜音、主畫面 App 沒聲音改用 Safari；不再寫「本站會盡量讓手機在靜音模式下也能發音」；問題回報資訊勾選「加入瀏覽器與裝置類型」時，語音狀態含開啟方式與最近朗讀結果', async () => {
      const { c, p } = await newCtx(IPAD, 'Z06', { strict: true, audioSession: true, ipad: true, standalone: true });
      await boot(p);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-k="voice-help"]');
      const open = await p.$eval('[data-k="voice-help"] details[open] summary', s => s.textContent.trim()).catch(() => '');
      const iosHelp = ws(await p.$eval('[data-k="voice-help"] details', d => d.textContent));
      await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(400);
      await p.goto(base + '#/settings?section=feedback'); await p.waitForSelector('[data-act="diag"]');
      await p.check('[data-diag="device"]');
      await p.click('[data-act="diag"]'); await p.waitForSelector('.diag-text', { timeout: 10000 });
      const diag = await p.$eval('.diag-text', t => t.value);
      await c.close();
      const line = (diag.split('\n').find(l => l.startsWith('語音：')) || '');
      const ok = open === 'iPhone／iPad' && /靜音模式時，網頁發音不會出聲/.test(iosHelp) && /控制中心/.test(iosHelp) && /鈴鐺/.test(iosHelp) && /Safari/.test(iosHelp) && !/盡量讓手機在靜音模式下也能發音/.test(iosHelp) && !/[你您]/.test(iosHelp)
        && /iPhone／iPad：語音已啟用/.test(line) && /開啟方式 主畫面 App/.test(line) && /引擎狀態 /.test(line) && /最近 1 次朗讀：開始/.test(line) && !/音訊類型/.test(line);
      return { ok, detail: `iPad 自動展開「${open}」；說明「${iosHelp.slice(0, 80)}…」；${line}` };
    });

    /* ============================================================ Z07 */
    await step('Z07', '學習紀錄', `只操作發音（單字卡、聽音辨義重播、設定試聽）不會改變任何學習紀錄；從 v8.3.3（${OLD_REF}）更新後，熟悉度、收藏與測驗發音設定（英式、稍慢）完全相同並套用到聽力題`, async () => {
      const { c, p } = await newCtx(IPHONE, 'Z07a', { strict: true, audioSession: true });
      await boot(p);
      await seed(p);
      await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true); await p.waitForTimeout(2500);
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await act(p, '[data-fc="start"]', true); await p.waitForTimeout(200);
      if (await p.$('.modal')) await act(p, '.modal-actions .btn.primary', true);
      await p.waitForSelector('#fc-card'); await p.waitForTimeout(2500);
      const a = await p.evaluate(dumpAll);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(200);
      await p.goto(base + '#/settings?section=voice'); await p.waitForSelector('[data-act="voice-test"]');
      await p.tap('[data-act="voice-test"]'); await p.waitForTimeout(400);
      const b = await p.evaluate(dumpAll);
      await c.close();
      const VOL = ['gsatVocabLab.lastView.v1', 'gsatVocabLab.flashcards.session.v1'];
      const strip = d => ({ idb: Object.fromEntries(Object.entries(d.idb).map(([k, v]) => [k, k === 'meta' ? v.filter(([key]) => key !== 'flashcardSession') : v])), ls: Object.fromEntries(Object.entries(d.ls).filter(([k]) => !VOL.includes(k))) });
      const diff = (A, B) => { const d = []; for (const n of new Set([...Object.keys(A.idb), ...Object.keys(B.idb)])) if (JSON.stringify(A.idb[n]) !== JSON.stringify(B.idb[n])) d.push('IDB ' + n); for (const k of new Set([...Object.keys(A.ls), ...Object.keys(B.ls)])) if (A.ls[k] !== B.ls[k]) d.push('LS ' + k); return d; };
      const d1 = diff(strip(a), strip(b));
      const nSense = (a.idb.senseStates || []).length;
      // 聽音辨義：作答中只按重播，比對作答草稿以外的紀錄
      const { c: c3, p: p3 } = await newCtx(IPHONE, 'Z07c', { strict: true, audioSession: true });
      await boot(p3);
      await seed(p3);
      await p3.reload(); await p3.waitForFunction(() => window.__gsatBooted === true); await p3.waitForTimeout(2500);
      await qzStart(p3, base, true);
      await p3.waitForTimeout(1500);
      const qa = await p3.evaluate(dumpAll);
      await resetLog(p3);
      await p3.tap('.qz-stem [data-qz="play"]'); await p3.waitForTimeout(250);
      await p3.tap('.qz-stem [data-qz="play"]'); await p3.waitForTimeout(250);
      const plays = await p3.evaluate(() => window.__spoken.filter(x => x.text).length);
      await p3.waitForTimeout(3500);
      const qb = await p3.evaluate(dumpAll);
      await c3.close();
      const QVOL = ['gsatVocabLab.lastView.v1', 'gsatVocabLab.quiz.draft.v1'];
      const qstrip = d => ({ idb: Object.fromEntries(Object.entries(d.idb).map(([k, v]) => [k, k === 'meta' ? v.filter(([key]) => !/^quizDraft/.test(String(key))) : v])), ls: Object.fromEntries(Object.entries(d.ls).filter(([k]) => !QVOL.includes(k))) });
      const d3 = diff(qstrip(qa), qstrip(qb));
      // 從 v8.3.3 更新
      const { c: c2, p: p2 } = await newCtx(DESK, 'Z07b', {});
      await boot(p2, OLD);
      const v0 = ws(await p2.textContent('.footer-ver'));
      const sd = await seed(p2);
      await p2.evaluate(() => { const k = 'gsatVocabLab.quiz.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.accent = 'uk'; s.rate = 0.85; localStorage.setItem(k, JSON.stringify(s)); });
      await p2.reload(); await p2.waitForFunction(() => window.__gsatBooted === true); await p2.waitForTimeout(800);
      const a2 = await p2.evaluate(dumpAll);
      await boot(p2, base); await p2.waitForTimeout(1200);
      const v1 = ws(await p2.textContent('.footer-ver'));
      const b2 = await p2.evaluate(dumpAll);
      await qzStart(p2, base, false);
      await resetLog(p2);
      await p2.click('.qz-stem [data-qz="play"]'); await p2.waitForTimeout(300);
      const sp = await p2.evaluate(() => window.__spoken.filter(x => x.text)[0]);
      const lv = await p2.evaluate(async ids => { const S = await import(new URL('js/store.js', location.href).href); return ids.map(id => S.getSenseLevel(id)); }, sd.senses);
      await c2.close();
      /* v8.6.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let A2 = a2, B2 = b2, stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [A2, B2, stripped] = DC.stripCanonUpgrade(a2, b2);
      const d2 = diff(A2, B2).filter(x => x !== 'LS gsatVocabLab.lastView.v1');
      const ok = !d1.length && nSense >= 10 && !d3.length && plays === 2 && v0 === 'v8.3.3' && v1 === `v${SITE_VERSION}` && !d2.length && JSON.stringify(lv) === JSON.stringify(sd.levels)
        && sp && sp.lang === 'en-GB' && sp.rate === 0.85;
      return { ok, detail: `發音前後學習紀錄相同 ${!d1.length}${d1.length ? '（' + d1.join('、') + '）' : ''}（senseStates ${nSense} 筆）；聽音辨義重播 ${plays} 次，作答草稿以外相同 ${!d3.length}${d3.length ? '（' + d3.join('、') + '）' : ''}；${v0} → ${v1}：不同 ${d2.length ? d2.join('、') : '無'}${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；熟悉度 ${lv.join(',')}；更新後聽力題 ${sp && sp.lang}／速度 ${sp && sp.rate}` };
    });

    /* ============================================================ Z08 */
    await step('Z08', '版本與離線', `頁尾 v${SITE_VERSION}、版本更新紀錄最新為 ${SITE_VERSION}；離線快取 gsat-vocab-lab-${SITE_VERSION}-${BUILD} 含新版 speech.js（有 installRecovery、沒有無聲音訊）；離線時單字卡發音正常`, async () => {
      const c = await browser.newContext({ ...IPHONE });
      await c.addInitScript(engineInit, { strict: true, audioSession: true });
      const p = await c.newPage(); watch(p, 'Z08');
      await boot(p);
      const foot = ws(await p.textContent('.footer-ver'));
      await p.goto(base + '#/settings?section=changelog'); await p.waitForSelector('[data-section="changelog"]'); await p.waitForTimeout(600);
      const cl = ws(await p.textContent('[data-section="changelog"]'));
      await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {});
      const want = `gsat-vocab-lab-${SITE_VERSION}-${BUILD}`;
      let keys = [];
      for (let i = 0; i < 90; i++) { keys = await p.evaluate(async () => (await caches.keys())); if (keys.includes(want)) break; await p.waitForTimeout(1000); }
      const cached = await p.evaluate(async k => { const ca = await caches.open(k); const g = async f => { const r = await ca.match(new URL(f, location.href).href); return r ? r.text() : ''; }; const s = await g('js/flashcards/speech.js'); const rd = await g('js/quiz/render.js'); return { rec: /installRecovery/.test(s), silent: /silentWavURI|audioSession\.type\s*=/.test(s), hint: /speech-hint/.test(rd) }; }, want);
      await c.setOffline(true);
      await p.goto(base + '#/'); await p.reload(); await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 30000 });
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await p.tap('[data-fc="start"]'); await p.waitForTimeout(200);
      if (await p.$('.modal')) await p.tap('.modal-actions .btn.primary');
      await p.waitForSelector('#fc-card'); await p.waitForTimeout(400);
      await resetLog(p);
      await p.tap('[data-fc="speak"]'); await p.waitForTimeout(400);
      const offSpoken = await spokenTexts(p);
      await c.setOffline(false);
      await c.close();
      const iNew = cl.indexOf(SITE_VERSION), iPrev = cl.indexOf('8.3.3');
      const ok = foot === `v${SITE_VERSION}` && iNew >= 0 && iNew < iPrev && /聽力題/.test(cl) && keys.includes(want) && cached.rec && !cached.silent && cached.hint && offSpoken.length === 1;
      return { ok, detail: `頁尾 ${foot}；更新紀錄 ${SITE_VERSION} 在 8.3.3 之前 ${iNew >= 0 && iNew < iPrev}；快取 ${keys.join(',')}（installRecovery ${cached.rec}、無聲音訊 ${cached.silent}、聽力題提示 ${cached.hint}）；離線時發音 ${offSpoken.length} 次` };
    });

    /* ============================================================ Z09 */
    await step('Z09', '錯誤', '以上所有頁面沒有 JavaScript 錯誤；網站沒有連到外部網址（語音只用瀏覽器內建功能）', async () => {
      return { ok: !errors.length && !external.length, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join(' | ') : ''}；外部請求 ${external.length}${external.length ? '：' + external.slice(0, 3).join(' | ') : ''}` };
    });
  } finally {
    await browser.close();
    cleanOld();
  }
  fs.writeFileSync(path.join(out, 'e2e-v8-3-4-results.json'), JSON.stringify({ version: SITE_VERSION, build: BUILD, at: new Date().toISOString(), results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
