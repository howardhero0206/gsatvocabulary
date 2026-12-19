/* ==========================================================================
   Phase 3 端對端測試：互動單字卡（學習範圍、8 種模式、翻卡與手勢、快捷鍵、發音、
   熟悉度連動、收藏同步、復原、快速操作防護、進度保存、完成報告、作答紀錄、
   顯示設定、深色模式、手機版面、舊紀錄相容）
   需求：Node.js 18+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase3.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase3-test-output [舊版網址]
   「舊版網址」為選用：同一個網域下的 Phase 2.1 網站（例如 http://localhost:8000/old/lab/），
   用來驗證舊版留下的學習紀錄可直接用於單字卡；沒有提供時以匯入 Phase 2 格式備份檔驗證。
   預期值一律由 lexicon.json 獨立計算，不使用網站程式碼。
   語音：無頭瀏覽器沒有實際的語音輸出，測試以模擬的 speechSynthesis 記錄「要求朗讀的文字、口音、速度、次數」，
   實際聲音是否正確播放需在真實裝置上確認（測試報告中另行標示）。
   每個項目使用全新的瀏覽器設定檔，不會影響平常使用的瀏覽器。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4];
const oldBase = process.argv[5] || null;
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });

const dataDir = path.dirname(lexPath);
const labDir = path.dirname(dataDir);
const repoRoot = path.dirname(labDir);
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'));
const E = lex.entries;
const byId = new Map(E.map(e => [e.entryId, e]));
const senseById = new Map(E.flatMap(e => e.senses.map(s => [s.senseId, { e, s }])));
const totalSenses = E.reduce((n, e) => n + e.senses.length, 0);
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const senseSrc = (e, s) => e.sources.find(x => x.recordId === s.recordId) || null;
const yearsOf = e => [...new Set(e.sources.map(s => s.year))];
const VERB = new Set(['v', 'vt', 'vi', 'linking-v', 'pp']);
const multiPos = e => new Set((e.pos || []).map(p => String(p).toLowerCase()).filter(p => p !== 'phr' && p !== 'idiom').map(p => (VERB.has(p) ? 'v' : p))).size >= 2;
/* v8.3.0：跨年度相同的義項合併為一個學習單位（data/canonical-senses.json），單字卡以學習單位製卡（與網站 data.js 相同）。
   學習單位的任一出處同時符合年度、大題、原題／延伸條件即納入；學習單位含原題義出處時為原題義。 */
const canonPath = path.join(dataDir, 'canonical-senses.json');
const CANON = fs.existsSync(canonPath) ? JSON.parse(fs.readFileSync(canonPath, 'utf8')) : null;
const canonOf = new Map();
/* v8.8.0：人工確認的用法整併（curated）另有 covers＝複合欄位也列出這個用法的出處；篩選也會找到（與網站 data.js、tests/canon-model.js 相同） */
const coversOf = new Map();
if (CANON) CANON.groups.forEach(g => { g.members.forEach(m => canonOf.set(m, g.id)); if (g.covers && g.covers.length) coversOf.set(g.id, g.covers.map(c => c.senseId)); });
const cid = id => canonOf.get(id) || id;
function unitsOf(e) {
  const m = new Map();
  const occOf = s => { const src = senseSrc(e, s); return { year: s.year, part: src && src.part ? src.part.code : null, kind: s.kind }; };
  e.senses.forEach(s => {
    const k = cid(s.senseId);
    if (!m.has(k)) m.set(k, { id: k, occ: [] });
    m.get(k).occ.push(occOf(s));
  });
  m.forEach(u => (coversOf.get(u.id) || []).forEach(sid => { const x = senseById.get(sid); if (x) u.occ.push({ ...occOf(x.s), cover: true }); }));
  /* 原題義與否只看成員（複合欄位的出處不改變學習單位的種類） */
  return [...m.values()].map(u => ({ ...u, original: u.occ.some(o => !o.cover && o.kind === 'original') }));
}
const unitById = new Map(E.flatMap(e => unitsOf(e).map(u => [u.id, u])));
function expectScope(f) {
  let entries = 0, senses = 0;
  for (const e of E) {
    const units = unitsOf(e);
    if (f.multiSense && units.length < 3) continue;
    if (f.multiPos && !multiPos(e)) continue;
    if (f.repeated && yearsOf(e).length < 2) continue;
    const n = units.filter(u => u.occ.some(o => (!f.years || f.years.includes(o.year)) && (!f.parts || (o.part && f.parts.includes(o.part))) && (!f.kinds || o.kind === f.kinds))).length;
    if (n) { entries++; senses += n; }
  }
  return { entries, senses };
}
const targetOf = sid => { const x = senseById.get(sid); return (x.s.form || x.e.headword); };
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();

const results = [];
function rec(id, area, name, ok, detail) {
  results.push({ id, area, name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : '');
}
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null; // 開發用：只執行指定項目，例如 ONLY=F07,F21
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) {
    const m = e && e.message ? e.message.split('\n') : [String(e)];
    const loc = m.find(x => /locator\(|waiting for/.test(x));
    rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : ''));
  }
}

/* 模擬語音：記錄每次朗讀的內容；speech:false 時模擬不支援語音的瀏覽器 */
function speechInit(on) {
  if (!on) { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { /* noop */ } window.SpeechSynthesisUtterance = undefined; return; }
  window.__spoken = [];
  const voices = [
    { name: 'Test US A', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true },
    { name: 'Test US B', lang: 'en-US', voiceURI: 'us-b', localService: false },
    { name: 'Test UK', lang: 'en-GB', voiceURI: 'uk-1', localService: true },
  ];
  const fake = {
    speaking: false, pending: false, paused: false,
    getVoices: () => voices,
    speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice && u.voice.voiceURI }); setTimeout(() => u.onend && u.onend(), 30); },
    cancel() { window.__spoken.push({ cancel: true }); }, addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  const PHONE = { ...devices['iPhone 13'] };

  async function fresh(opts = DESK, { speech = true, tag = 'desk', init } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speechInit, speech);
    if (init) await c.addInitScript(init);
    const p = await c.newPage(); watch(p, tag);
    return { c, p };
  }
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const levels = async p => Object.fromEntries((await idbAll(p, 'senseStates')).map(r => [r.id, r.level]));
  const session = p => p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1') || 'null'));
  const card = p => p.$eval('#fc-card', el => ({ eid: el.dataset.eid, key: el.dataset.card, mode: el.dataset.mode, flipped: el.dataset.flipped === 'true' }));
  const posText = p => p.textContent('#fc-pos');
  const settle = p => p.waitForTimeout(420);
  const num = s => Number(String(s || '').replace(/[^\d]/g, ''));
  const sum = async p => ({
    entries: num(await p.textContent('.fc-sum-kv [data-k="entries"]')),
    senses: num(await p.textContent('.fc-sum-kv [data-k="senses"]')),
    available: num(await p.textContent('.fc-sum-kv [data-k="available"]')),
    cards: num(await p.textContent('.fc-sum-kv [data-k="cards"]')),
  });
  async function setup(p, hash = '#/flashcards') {
    // 已在單字卡頁時，同一個網址不會觸發重新繪製：先回總覽再進入
    if (/#\/flashcards/.test(p.url())) { await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); }
    await p.goto(base + hash); await p.waitForSelector('.fc-setup');
  }
  /* 設定面板的開關（核取方塊外觀被自訂，直接點擊原生 input） */
  const setSwitch = (p, key, on) => p.$eval(`#fc-settings input[data-fcset="${key}"]`, (el, v) => { if (el.checked !== v) el.click(); }, on);
  const cfg = (p, g, v) => p.click(`.fc-setup [data-cfg="${g}"][data-v="${v}"]`);
  async function start(p, clicks = []) {
    await setup(p);
    for (const [g, v] of clicks) { await cfg(p, g, v); await p.waitForTimeout(60); }
    await p.click('[data-fc="start"]');
    await p.waitForTimeout(150);
    if (await p.$('.modal')) await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('#fc-card');
    await p.waitForTimeout(350);
  }
  const press = async (p, key) => { await p.keyboard.press(key); await settle(p); };

  /* ============================ 1. 字庫與原始檔 ============================ */
  await step('F01', '字庫', `Phase 1 字庫完整：${E.length} 詞條／${totalSenses} 字義、字庫檔與原始 111～115 HTML 雜湊不變`, async () => {
    const bad = manifest.files.filter(f => sha(path.join(dataDir, f.path)) !== f.sha256).map(f => f.path);
    const srcBad = manifest.sources.filter(s => sha(path.join(repoRoot, s.file)) !== s.sha256).map(s => s.file);
    const ids = new Set(E.map(e => e.entryId)).size === E.length && new Set([...senseById.keys()]).size === totalSenses;
    return { ok: !bad.length && !srcBad.length && E.length === 868 && totalSenses === 2616 && ids, detail: `字庫檔 ${manifest.files.length} 個雜湊相符；原始 HTML ${manifest.sources.length} 個雜湊相符；詞條／字義 ID 皆唯一` };
  });

  /* ============================ 2. 導覽與入口 ============================ */
  await step('F02', '導覽', '單字卡已啟用（不再是開發中），可從導覽、總覽、歷屆字庫、我的單字本進入', async () => {
    const { c, p } = await fresh();
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const nav = await p.$$eval('#side-nav .nav-item', a => a.map(x => ({ t: x.querySelector('.nav-label').textContent, soon: !!x.querySelector('.soon') })));
    const fcNav = nav.find(x => x.t === '單字卡');
    /* v8.4.0：學習總覽不再有單字卡卡片；沒有進行中的練習時主按鈕是「開始學習新字義」，單字卡從側邊欄／手機底部導覽進入 */
    const home = await p.getAttribute('[data-home-today]', 'data-home-today');
    await p.click('#side-nav a[href="#/flashcards"]'); await p.waitForSelector('.fc-setup');
    const fromHome = await p.evaluate(() => location.hash);
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library [data-count="entries"]');
    await p.fill('#q-library', 'take'); await p.waitForTimeout(450);
    const libN = num(await p.textContent('#count-library [data-count="entries"]'));
    await p.click('[data-act="flashcards"]'); await p.waitForSelector('.fc-setup');
    const src = await p.getAttribute('[data-cfg="source"][data-v="library"]', 'aria-pressed');
    const s1 = await sum(p);
    await p.goto(base + '#/my'); await p.waitForSelector('#count-my');
    const myBtn = !!(await p.$('[data-act="flashcards"]'));
    await c.close();
    return { ok: fcNav && !fcNav.soon && home === 'first-study' && fromHome.startsWith('#/flashcards') && src === 'true' && s1.entries === libN && myBtn,
      detail: `導覽「單字卡」開發中=${fcNav && fcNav.soon}；總覽卡片狀態 ${home}；字庫搜尋 take（${libN} 詞條）→ 單字卡範圍 ${s1.entries} 詞條／${s1.senses} 字義；我的單字本有入口 ${myBtn}` };
  });

  /* ============================ 3. 學習範圍 ============================ */
  await step('F03', '範圍', '年度、大題、原題／延伸、多義字、多詞性、歷屆重複：詞條數與字義數與 lexicon.json 相符', async () => {
    const { c, p } = await fresh();
    await setup(p);
    const cases = [
      [[], {}],
      [[['years', 111]], { years: [111] }],
      [[['years', 112], ['years', 115]], { years: [112, 115] }],
      [[['parts', 'vocab']], { parts: ['vocab'] }],
      [[['parts', 'cloze'], ['parts', 'reading']], { parts: ['cloze', 'reading'] }],
      [[['kinds', 'original']], { kinds: 'original' }],
      [[['kinds', 'extended']], { kinds: 'extended' }],
      [[['multiSense', 1]], { multiSense: true }],
      [[['multiPos', 1]], { multiPos: true }],
      [[['repeated', 1]], { repeated: true }],
      [[['years', 114], ['parts', 'cloze'], ['kinds', 'extended']], { years: [114], parts: ['cloze'], kinds: 'extended' }],
    ];
    const det = [], bad = [];
    for (const [clicks, f] of cases) {
      await p.click('[data-fc="reset-config"]'); await p.waitForTimeout(100);
      for (const [g, v] of clicks) { await cfg(p, g, v); await p.waitForTimeout(60); }
      const s = await sum(p);
      const ex = expectScope(f);
      const tag = clicks.map(x => x[1]).join('+') || '全部';
      det.push(`${tag} ${s.entries}/${s.senses}`);
      if (s.entries !== ex.entries || s.senses !== ex.senses || s.available !== ex.senses) bad.push(`${tag} ${s.entries}/${s.senses}≠${ex.entries}/${ex.senses}`);
    }
    // 全部詞條單位：可製成卡片＝詞條數
    await p.click('[data-fc="reset-config"]'); await cfg(p, 'unit', 'entry'); await p.waitForTimeout(80);
    const se = await sum(p);
    if (se.available !== E.length) bad.push(`詞條單位可製成 ${se.available}`);
    await c.close();
    return { ok: !bad.length, detail: bad.length ? bad.join('；') : det.join('，') + `；全部詞條單位 ${se.available} 張` };
  });

  await step('F04', '範圍', '每輪 10／20／30／50／100／全部張；開始前顯示詞條、字義與實際卡片數', async () => {
    const { c, p } = await fresh();
    await setup(p);
    await cfg(p, 'years', 113); await p.waitForTimeout(80);
    const ex = expectScope({ years: [113] });
    const got = [];
    for (const n of [10, 20, 30, 50, 100, 0]) { await cfg(p, 'size', n); await p.waitForTimeout(60); got.push((await sum(p)).cards); }
    const want = [10, 20, 30, 50, 100, ex.senses];
    await cfg(p, 'size', 0);
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card');
    const s = await session(p);
    await c.close();
    return { ok: JSON.stringify(got) === JSON.stringify(want) && s.cards.length === ex.senses, detail: `113 學測 ${ex.entries} 詞條／${ex.senses} 字義；各選項卡片數 ${got.join('、')}（預期 ${want.join('、')}）；實際開始 ${s.cards.length} 張` };
  });

  /* ============================ 4. 八種模式 ============================ */
  await step('F05', '模式', '英翻中、中翻英、原題字義、多重字義：正反面內容正確，中翻英題目遮住答案', async () => {
    const { c, p } = await fresh();
    const det = [], bad = [];
    // 英翻中
    await start(p, [['order', 'original'], ['size', 10]]);
    let k = await card(p); let t = targetOf(k.key);
    const w = ws(await p.textContent('.fc-front .fc-word'));
    await p.click('#fc-card .fc-front .fc-face-body'); await settle(p);
    const backTxt = ws(await p.textContent('.fc-back'));
    const s0 = senseById.get(k.key).s;
    if (w !== t || !backTxt.includes(ws(s0.example.en)) || !(await card(p)).flipped) bad.push('英翻中');
    det.push(`英翻中 正面「${w}」`);
    // 中翻英（詞條單位）：正面不能出現答案
    await start(p, [['mode', 'zh-en'], ['unit', 'entry'], ['size', 50]]);
    const ss = await session(p);
    let leak = 0;
    for (let i = 0; i < 12; i++) {
      k = await card(p); const e = byId.get(k.eid);
      const front = (await p.textContent('.fc-front .fc-face-body')).toLowerCase();
      const words = [e.headword, ...e.senses.map(s => s.form).filter(Boolean)].flatMap(x => x.toLowerCase().split(/\s+/)).filter(x => x.length >= 3);
      if (words.some(x => new RegExp(`(^|[^a-z])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(front))) leak++;
      await press(p, 'ArrowRight');
    }
    if (leak || ss.cards[0].m !== 'zh-en') bad.push(`中翻英洩漏 ${leak}`);
    det.push(`中翻英 12 張正面皆未出現答案（洩漏 ${leak}）`);
    // 原題字義
    await start(p, [['mode', 'original'], ['unit', 'entry'], ['size', 10]]);
    k = await card(p);
    const flag = await p.isVisible('.fc-front .fc-flag');
    await press(p, 'Space');
    const shownSids = await p.$$eval('.fc-back .fc-sense[data-sid], .fc-back [data-sid].fc-sense-item, .fc-back li[data-sid]', a => a.map(x => x.dataset.sid));
    const origIds = byId.get(k.eid).senses.filter(s => s.kind === 'original').map(s => s.senseId);
    if (!flag || !shownSids.length || !shownSids.every(id => origIds.includes(id))) bad.push(`原題字義 顯示 ${shownSids.join(',')}`);
    det.push(`原題字義 旗標 ${flag}、背面字義 ${shownSids.length}（皆為原題義）`);
    // 多重字義
    await start(p, [['mode', 'multi'], ['size', 10]]);
    k = await card(p);
    const sv = await session(p);
    await press(p, 'Space');
    const per = await p.$$eval('.fc-back [data-srate]', a => new Set(a.map(x => x.dataset.sid)).size);
    if (sv.cards[0].u !== 'e' || (byId.get(k.eid).senses.length > 1 && per < 2)) bad.push('多重字義');
    det.push(`多重字義 詞條卡、可分別評價 ${per} 個字義`);
    await c.close();
    return { ok: !bad.length, detail: (bad.length ? '失敗：' + bad.join('；') + '｜' : '') + det.join('；') };
  });

  await step('F06', '模式', '例句挖空：題目只挖掉目標字（含詞形變化），背面補回後與原例句逐字相同；無法可靠挖空的卡片被略過', async () => {
    const { c, p } = await fresh();
    await setup(p); await cfg(p, 'mode', 'cloze'); await p.waitForTimeout(80);
    const s = await sum(p);
    const note = await p.textContent('.fc-summary');
    await cfg(p, 'size', 30); await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await settle(p);
    const sv = await session(p);
    const bad = [];
    for (let i = 0; i < 15; i++) {
      const cd = sv.cards[i];
      const sid = cd.x;
      const ex = senseById.get(sid).s.example.en;
      const blanks = await p.$$eval('.fc-front .fc-cloze .fc-blank', a => a.length);
      const frontEn = ws(await p.$eval('.fc-front .fc-cloze', el => { const x = el.cloneNode(true); x.querySelectorAll('.fc-blank').forEach(b => b.replaceWith('#')); return x.textContent; }));
      await press(p, 'Space');
      const filled = ws(await p.$eval('.fc-back .fc-cloze.filled', el => el.textContent));
      const ans = await p.$$eval('.fc-back .fc-cloze.filled .fc-answer', a => a.map(x => x.textContent));
      // 把答案放回題目的空格，應與原句相同
      let k2 = 0; const rebuilt = frontEn.replace(/#/g, () => ans[k2++] || '#');
      if (!blanks || filled !== ws(ex) || rebuilt !== ws(ex)) bad.push(`${cd.k}`);
      await press(p, 'ArrowRight');
    }
    await c.close();
    return { ok: !bad.length && s.available < s.senses && /略過/.test(note), detail: `可製成 ${s.available}／${s.senses} 張（${ws(note).match(/\d[\d,]* 張因[^。；]*/) || ''}）；抽查 15 張挖空與原句逐字相同${bad.length ? '；不符：' + bad.join(',') : ''}` };
  });

  await step('F07', '模式', '聽音辨義、聽音拼字：自動朗讀、拼寫檢查（正確／錯誤）、輸入時快捷鍵不誤觸', async () => {
    const { c, p } = await fresh();
    await start(p, [['mode', 'listen-meaning'], ['size', 10]]);
    let k = await card(p);
    await p.waitForTimeout(400);
    const spoken1 = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => x.text));
    const k1key = k.key, front1 = ws(await p.textContent('.fc-front'));
    const ok1 = spoken1.includes(targetOf(k.key)) && !front1.includes(targetOf(k.key));
    await start(p, [['mode', 'listen-spell'], ['size', 10]]);
    k = await card(p);
    const ans = targetOf(k.key);
    await p.click('#fc-spell-input');
    await p.keyboard.type('sxu'); // 含 S、U：不應收藏或復原
    await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Space');
    await p.waitForTimeout(200);
    const s1 = await session(p);
    const typed = await p.inputValue('#fc-spell-input');
    const favNow = await p.getAttribute('.fc-front [data-fc="fav"]', 'aria-pressed');
    await p.fill('#fc-spell-input', ans.toUpperCase()); await p.press('#fc-spell-input', 'Enter'); await settle(p);
    const okRes = await p.textContent('.fc-back .fc-result');
    const suggest = await p.getAttribute('.fc-rate-btn.suggest', 'data-rate');
    await press(p, 'ArrowRight');
    k = await card(p);
    await p.fill('#fc-spell-input', 'zzzz'); await p.press('#fc-spell-input', 'Enter'); await settle(p);
    const badRes = ws(await p.textContent('.fc-back .fc-result'));
    await press(p, 'ArrowLeft');
    const logs = await idbAll(p, 'reviewLogs');
    await c.close();
    const typedLog = logs.find(l => l.typed === 'zzzz');
    const ok = ok1 && s1.pos === 0 && s1.results.every(r => !r) && typed === 'sx u' && favNow === 'false' && /正確/.test(okRes) && suggest === 'good'
      && badRes.includes(targetOf(k.key)) && badRes.includes('zzzz') && typedLog && typedLog.correct === false;
    if (!ok) console.log('F07 debug', JSON.stringify({ ok1, key1: k1key, spoken1, front1, pos: s1.pos, results: s1.results, typed, favNow, okRes: ws(okRes), suggest, target2: targetOf(k.key), badRes, typedLog: typedLog || null }));
    return { ok, detail: `聽音辨義朗讀「${spoken1[spoken1.length - 1]}」且正面不顯示答案；拼字框輸入 sxu＋←＋Space 未觸發評價／收藏；大寫輸入判定「${ws(okRes)}」、建議按鈕 ${suggest}；錯誤時顯示「${badRes.slice(0, 40)}」；作答紀錄保存輸入與正誤` };
  });

  await step('F08', '模式', '混合模式依設定平均分配；裝置不支援語音時聽力模式停用並清楚提示', async () => {
    const { c, p } = await fresh();
    await setup(p); await cfg(p, 'mode', 'mixed'); await p.waitForTimeout(80);
    await cfg(p, 'mixModes', 'listen-meaning'); await cfg(p, 'size', 30); await p.waitForTimeout(80);
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card');
    const sv = await session(p);
    const cnt = {}; sv.cards.forEach(x => { cnt[x.m] = (cnt[x.m] || 0) + 1; });
    const spread = Math.max(...Object.values(cnt)) - Math.min(...Object.values(cnt));
    await c.close();
    const n = await fresh(DESK, { speech: false, tag: 'nospeech' });
    await setup(n.p);
    const dis = await n.p.$$eval('.fc-mode[disabled]', a => a.map(x => x.dataset.v));
    const warn = await n.p.textContent('.fc-hint.warn');
    await start(n.p, [['size', 10]]);
    await n.p.keyboard.press('p'); await n.p.waitForTimeout(200);
    const toast = await n.p.textContent('.toast-stack').catch(() => '');
    await n.p.click('[data-fc="open-settings"]'); await n.p.waitForSelector('#fc-settings.open');
    const dw = await n.p.textContent('#fc-settings');
    await n.c.close();
    return { ok: Object.keys(cnt).length === 4 && spread <= 1 && dis.join() === 'listen-meaning,listen-spell' && /不支援語音/.test(warn) && /不支援語音/.test(toast) && /不支援語音/.test(dw),
      detail: `混合 ${Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join('、')}；無語音裝置停用 ${dis.join('、')}，提示「${ws(warn).slice(0, 30)}…」，按 P 顯示「${ws(toast).slice(0, 20)}」` };
  });

  /* ============================ 5. 翻卡、手勢、快捷鍵 ============================ */
  await step('F09', '互動', '點擊翻面；點擊卡片上的按鈕不會翻面；Space 翻面；按鈕評價後換下一張', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    await p.click('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(300);
    const a = (await card(p)).flipped;
    await p.click('#fc-card .fc-back [data-fc="fav"]'); await p.waitForTimeout(200);
    const b = (await card(p)).flipped;
    await p.keyboard.press('Space'); await p.waitForTimeout(250);
    const d = (await card(p)).flipped;
    await p.click('.fc-rate-btn[data-rate="good"]'); await settle(p);
    const pos = await posText(p);
    await c.close();
    return { ok: a && b && !d && /第\s*2\s*\/\s*10/.test(pos), detail: `點擊後翻面 ${a}；點收藏後仍為背面 ${b}；Space 翻回正面 ${!d}；按「會」後 ${ws(pos)}` };
  });

  await step('F10', '互動', '滑鼠拖曳：右＝會、左＝不會、上＝不確定；拖曳時顯示提示；距離不足時彈回', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    const drag = async (dx, dy, mid) => {
      const b = await p.$eval('#fc-wrap', el => el.getBoundingClientRect().toJSON());
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await p.mouse.move(x, y); await p.mouse.down();
      for (let i = 1; i <= 8; i++) await p.mouse.move(x + dx * i / 8, y + dy * i / 8);
      const st = mid ? await p.$eval('#fc-wrap', el => ({ dir: el.dataset.dir, tr: el.style.transform })) : null;
      await p.mouse.up(); await settle(p);
      return st;
    };
    const mid = await drag(320, 0, true);
    await drag(-320, 0); await drag(0, -260);
    await drag(40, 0); // 不足：彈回
    const sv = await session(p);
    const tr = await p.$eval('#fc-wrap', el => el.style.transform);
    await c.close();
    const r = sv.results.slice(0, 3).map(x => x && x.r);
    return { ok: r.join() === 'good,again,hard' && sv.pos === 3 && mid.dir === 'right' && /translate/.test(mid.tr) && !tr, detail: `三次拖曳結果 ${r.join('、')}；拖曳中提示方向 ${mid.dir}；短拖曳彈回並停在第 ${sv.pos + 1} 張` };
  });

  await step('F11', '互動', '手機觸控滑動（iPhone 13）：右／左／上滑評價；卡片外可正常上下捲動頁面', async () => {
    const { c, p } = await fresh(PHONE, { tag: 'phone' });
    await setup(p);
    // 設定頁：觸控上下捲動
    const cdp = await c.newCDPSession(p);
    const sY0 = await p.evaluate(() => scrollY);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 500 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 500 - i * 30 }] }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(400);
    const sY1 = await p.evaluate(() => scrollY);
    await cfg(p, 'size', 10); await cfg(p, 'order', 'original');
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await settle(p);
    const swipe = async (dx, dy) => {
      const b = await p.$eval('#fc-wrap', el => el.getBoundingClientRect().toJSON());
      const x = b.x + b.width / 2, y = b.y + b.height * 0.55;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 10, y: y + dy * i / 10 }] }); await p.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(p);
    };
    await swipe(220, 4); await swipe(-220, 4); await swipe(3, -230);
    const sv = await session(p);
    const ta = await p.$eval('#fc-wrap', el => getComputedStyle(el).touchAction);
    const tb = await p.$eval('#fc-card .fc-front .fc-face-body', el => getComputedStyle(el).touchAction);
    // 點一下翻面
    await p.tap('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(400);
    const flipped = (await card(p)).flipped;
    await c.close();
    const r = sv.results.slice(0, 3).map(x => x && x.r);
    return { ok: sY1 > sY0 + 50 && r.join() === 'good,again,hard' && ta === 'none' && tb === 'none' && flipped, detail: `設定頁觸控捲動 ${sY0}→${sY1}px；三次滑動結果 ${r.join('、')}；卡片 touch-action ${ta}／${tb}；點一下翻面 ${flipped}` };
  });

  await step('F12', '快捷鍵', 'Space、←、→、↑、U、S、P、Esc、? 皆可用；焦點在側邊導覽或設定面板時不觸發', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 20], ['order', 'original']]);
    const k0 = await card(p);
    await p.keyboard.press('Space'); await p.waitForTimeout(250);
    const flipped = (await card(p)).flipped;
    await press(p, 'ArrowLeft'); await press(p, 'ArrowUp'); await press(p, 'ArrowRight');
    const s1 = await session(p);
    await p.keyboard.press('u'); await p.waitForTimeout(300);
    const s2 = await session(p);
    await p.keyboard.press('s'); await p.waitForTimeout(250);
    const fav = await p.getAttribute('.fc-front [data-fc="fav"]', 'aria-pressed');
    await p.keyboard.press('p'); await p.waitForTimeout(250);
    const spoken = await p.evaluate(() => window.__spoken.filter(x => x.text).pop());
    const k3 = await card(p);
    await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal');
    const help = await p.textContent('.modal');
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); // 對話框開啟時不評價
    const s3 = await session(p);
    await p.click('.modal-actions .btn'); await p.waitForTimeout(250);
    await p.click('[data-fc="focus"]'); await p.waitForTimeout(150);
    const inFocus = await p.evaluate(() => document.querySelector('.app').classList.contains('fc-focus'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    const outFocus = !(await p.evaluate(() => document.querySelector('.app').classList.contains('fc-focus')));
    // 焦點在側邊導覽：不觸發
    await p.focus('#side-nav .nav-item'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
    const s4 = await session(p);
    // 設定面板開啟時：不觸發
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open');
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(250);
    const s5 = await session(p);
    await c.close();
    const ok = flipped && s1.pos === 3 && s1.results.slice(0, 3).map(r => r.r).join() === 'again,hard,good' && s2.pos === 2 && !s2.results[2]
      && fav === 'true' && spoken && spoken.text === targetOf(k3.key) && /Space/.test(help) && /Esc/.test(help) && s3.pos === 2 && inFocus && outFocus && s4.pos === 2 && s5.pos === 2;
    return { ok, detail: `Space 翻面 ${flipped}；← ↑ → 依序 ${s1.results.slice(0, 3).map(r => r.r).join('、')}；U 復原→第 ${s2.pos + 1} 張；S 收藏 ${fav}；P 朗讀「${spoken && spoken.text}」；? 開啟說明；Esc 離開專注模式 ${outFocus}；焦點在導覽／對話框／設定面板時不評價 ${s3.pos === 2 && s4.pos === 2 && s5.pos === 2}；首張 ${k0.key}` };
  });

  /* ============================ 6. 熟悉度連動 ============================ */
  await step('F13', '熟悉度', '不會→不熟悉、不確定→模糊印象、會→大致熟悉；一次「會」不會變已熟練；已熟練答「會」維持；只更新該字義', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    const sv = await session(p);
    const ids = sv.cards.slice(0, 4).map(x => x.k);
    await press(p, 'ArrowLeft'); await press(p, 'ArrowUp'); await press(p, 'ArrowRight');
    await p.click('[data-fc="master"]'); await settle(p);
    let lv = await levels(p);
    const step1 = ids.map(id => lv[id]);
    // 同詞條的其他字義不受影響
    const sib = byId.get(senseById.get(ids[0]).e.entryId).senses.map(s => s.senseId).filter(id => !ids.includes(id));
    const sibOk = sib.every(id => !lv[id]);
    // 已熟練（第 4 張）再答「會」→ 維持 4；答「不會」→ 1（重新練習）
    await p.click('[data-fc="restart"]'); await p.click('.modal-actions .btn.primary'); await p.waitForSelector('#fc-card'); await settle(p);
    await press(p, 'ArrowRight'); await press(p, 'ArrowRight'); await press(p, 'ArrowRight'); await press(p, 'ArrowRight');
    lv = await levels(p);
    const step2 = ids.map(id => lv[id]);
    // 總覽與字庫即時同步
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
    await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', true); });
    const e0 = senseById.get(ids[3]).e;
    await p.fill('#q-library', e0.headword); await p.waitForTimeout(450);
    const libLv = await p.$eval(`#list-library [data-act="slv"][data-sid="${ids[3]}"][aria-pressed="true"]`, el => el.dataset.v).catch(() => null);
    await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', false); });
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const studied = await p.textContent('.stats').then(ws);
    await c.close();
    return { ok: step1.join() === '1,2,3,4' && step2.join() === '3,3,3,4' && sibOk && libLv === '4',
      detail: `第一輪 不會／不確定／會／標記已熟練 → ${step1.join('、')}；第二輪全部「會」→ ${step2.join('、')}（已熟練維持 4、會只到 3）；同詞條其他 ${sib.length} 個字義未變動；字庫頁同步顯示等級 ${libLv}；總覽「${studied.slice(0, 40)}…」` };
  });

  await step('F14', '熟悉度', '多重字義卡分別評價每個字義；整張卡以最低評價計入統計；復原一次還原全部字義', async () => {
    const { c, p } = await fresh();
    await start(p, [['mode', 'multi'], ['multiSense', 1], ['size', 10], ['order', 'original']]);
    const k = await card(p);
    const e = byId.get(k.eid);
    await press(p, 'Space');
    const sids = await p.$$eval('.fc-back [data-srate]', a => [...new Set(a.map(x => x.dataset.sid))]);
    await p.click(`.fc-back [data-srate="again"][data-sid="${sids[0]}"]`);
    await p.click(`.fc-back [data-srate="mastered"][data-sid="${sids[1]}"]`);
    await p.click('.fc-rate-btn[data-rate="good"]'); await settle(p);
    const lv = await levels(p);
    const got = sids.map(id => lv[id]);
    const sv = await session(p);
    const logs = await idbAll(p, 'reviewLogs');
    await p.keyboard.press('u'); await p.waitForTimeout(400);
    const lv2 = await levels(p);
    const logs2 = await idbAll(p, 'reviewLogs');
    const sv2 = await session(p);
    await c.close();
    const want = sids.map((id, i) => (i === 0 ? 1 : i === 1 ? 4 : 3));
    return { ok: JSON.stringify(got) === JSON.stringify(want) && sv.results[0].r === 'again' && logs.length === sids.length && sids.every(id => !lv2[id]) && logs2.length === 0 && sv2.pos === 0 && !sv2.results[0],
      detail: `${e.headword}（${sids.length} 個字義）：等級 ${got.join('、')}（預期 ${want.join('、')}）；整張卡結果 ${sv.results[0].r}；作答紀錄 ${logs.length} 筆；復原後等級歸零、紀錄 ${logs2.length} 筆、回到第 ${sv2.pos + 1} 張` };
  });

  await step('F30', '熟悉度', '原題字義模式只評價原題字義：展開的其他字義僅供查看，評價與「標記已熟練」都不改變其他字義', async () => {
    const { c, p } = await fresh();
    // 個別字義：只收原題字義
    await setup(p); await cfg(p, 'mode', 'original'); await cfg(p, 'size', 0); await p.waitForTimeout(100);
    const sSense = await sum(p);
    const note = ws(await p.textContent('.fc-summary'));
    const origN = E.reduce((n, e) => n + unitsOf(e).filter(u => u.original).length, 0);
    // 詞條卡：多字義詞條
    await start(p, [['mode', 'original'], ['unit', 'entry'], ['multiSense', 1], ['size', 10], ['order', 'original']]);
    const sv = await session(p);
    const e1 = byId.get(sv.cards[0].e), e2 = byId.get(sv.cards[1].e);
    await p.focus('#fc-card'); await press(p, 'Space');
    await p.click('.fc-back [data-fc="ext"]'); await p.waitForTimeout(250);
    const viewIds = await p.$$eval('.fc-back .fc-view-only [data-sid]', a => [...new Set(a.map(x => x.dataset.sid))]);
    const viewRateBtns = await p.$$eval('.fc-back .fc-view-only [data-srate]', a => a.length);
    const ratedIds = await p.$$eval('.fc-back > .fc-face-body > .fc-senses > .fc-sense, .fc-back .fc-senses:not(.view) > .fc-sense', a => [...new Set(a.map(x => x.dataset.sid))]);
    await p.click('.fc-rate-btn[data-rate="good"]'); await settle(p);
    await p.click('[data-fc="master"]'); await settle(p);
    const lv = await levels(p);
    const logs = await idbAll(p, 'reviewLogs');
    await c.close();
    const o1 = unitsOf(e1).filter(u => u.original).map(u => u.id), x1 = unitsOf(e1).filter(u => !u.original).map(u => u.id);
    const o2 = unitsOf(e2).filter(u => u.original).map(u => u.id), x2 = unitsOf(e2).filter(u => !u.original).map(u => u.id);
    const ok = sSense.available === origN && /延伸字義不製成卡片/.test(note)
      && viewIds.length === x1.length && viewIds.every(id => x1.includes(id)) && viewRateBtns === 0 && ratedIds.every(id => o1.includes(id))
      && o1.every(id => lv[id] === 3) && x1.every(id => !lv[id]) && o2.every(id => lv[id] === 4) && x2.every(id => !lv[id])
      && logs.length === o1.length + o2.length && logs.every(l => unitById.get(l.senseId) && unitById.get(l.senseId).original);
    return { ok, detail: `個別字義單位可製成 ${sSense.available} 張（原題字義 ${origN}）；${e1.headword} 展開後 ${viewIds.length} 個字義僅供查看（評價按鈕 ${viewRateBtns} 個），按「會」→ 原題義 ${o1.map(id => lv[id]).join('、')}、其他字義未變動；${e2.headword} 標記已熟練 → 原題義 ${o2.map(id => lv[id]).join('、')}、其他字義未變動；作答紀錄 ${logs.length} 筆皆為原題義` };
  });

  await step('F31', '熟悉度', '已熟練再評價：不會→不熟悉、不確定→模糊印象（適度降級）、會→維持已熟練；尚未熟練按一次「會」只到大致熟悉', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    const sv = await session(p);
    const ids = sv.cards.slice(0, 4).map(x => x.k);
    for (let i = 0; i < 3; i++) { await p.click('[data-fc="master"]'); await settle(p); }
    await press(p, 'ArrowRight'); // 第 4 張：尚未熟練 → 會
    const lv0 = await levels(p);
    await p.click('[data-fc="restart"]'); await p.click('.modal-actions .btn.primary'); await p.waitForSelector('#fc-card'); await settle(p);
    await press(p, 'ArrowLeft'); await press(p, 'ArrowUp'); await press(p, 'ArrowRight');
    const lv1 = await levels(p);
    await c.close();
    const a = ids.map(id => lv0[id]), b = ids.slice(0, 3).map(id => lv1[id]);
    return { ok: a.join() === '4,4,4,3' && b.join() === '1,2,4', detail: `標記已熟練×3＋尚未熟練按會 → ${a.join('、')}；再評價 不會／不確定／會 → ${b.join('、')}` };
  });

  /* ============================ 7. 收藏、復原、快速操作 ============================ */
  await step('F15', '收藏', '單字卡收藏與字庫、我的單字本、總覽同步；字庫收藏的詞條在卡片上顯示已收藏', async () => {
    const { c, p } = await fresh();
    await start(p, [['unit', 'entry'], ['size', 10], ['order', 'original']]);
    const k = await card(p);
    await p.keyboard.press('s'); await p.waitForTimeout(300);
    const ent = (await idbAll(p, 'entryStates')).find(r => r.id === k.eid);
    await p.goto(base + '#/my'); await p.waitForSelector('#count-my');
    const myN = num(await p.textContent('#count-my [data-count="entries"]'));
    const inMy = !!(await p.$(`#list-my [data-eid="${k.eid}"]`));
    // 反向：在字庫收藏第 2 張卡的詞條
    const sv = await session(p);
    const e2 = sv.cards[1].e;
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
    await p.fill('#q-library', byId.get(e2).headword); await p.waitForTimeout(450);
    await p.click(`#list-library [data-eid="${e2}"] [data-act="fav"]`); await p.waitForTimeout(250);
    await p.goto(base + '#/flashcards?resume=1'); await p.waitForSelector('#fc-card'); await settle(p);
    await press(p, 'ArrowRight');
    const fav2 = await p.getAttribute('.fc-front [data-fc="fav"]', 'aria-pressed');
    // 來源「我的收藏」
    await p.click('[data-fc="exit"]'); await p.waitForSelector('.fc-setup');
    await cfg(p, 'source', 'my'); await p.waitForTimeout(100);
    const s = await sum(p);
    await c.close();
    return { ok: ent && ent.fav && myN === 1 && inMy && fav2 === 'true' && s.entries === 2, detail: `按 S 收藏 ${byId.get(k.eid).headword} → 詞條紀錄 fav=${ent && ent.fav}、我的單字本 ${myN} 個詞條；字庫收藏 ${byId.get(e2).headword} 後卡片星號 ${fav2}；「我的收藏」範圍 ${s.entries} 詞條／${s.senses} 字義` };
  });

  await step('F16', '復原', '復原評價、跳過、收藏與「標記已熟練」：熟悉度、收藏與作答紀錄一併還原；Ctrl＋Z 同樣可用', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    const sv = await session(p);
    const id0 = sv.cards[0].k, id1 = sv.cards[1].k;
    await press(p, 'ArrowRight');
    await p.click('[data-fc="skip"]'); await settle(p);
    await p.keyboard.press('s'); await p.waitForTimeout(250);
    await p.click('[data-fc="master"]'); await settle(p);
    const before = { lv: await levels(p), logs: (await idbAll(p, 'reviewLogs')).length, s: await session(p) };
    await p.click('[data-fc="undo"]'); await p.waitForTimeout(400); // 復原標記已熟練
    const a1 = await levels(p);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(400); // 復原收藏
    const favRec = (await idbAll(p, 'senseStates')).find(r => r.id === sv.cards[2].k);
    await p.keyboard.press('u'); await p.waitForTimeout(400); // 復原跳過
    const a3 = await session(p);
    await p.keyboard.press('u'); await p.waitForTimeout(400); // 復原第一張評價
    const a4 = { lv: await levels(p), logs: (await idbAll(p, 'reviewLogs')).length, s: await session(p) };
    await p.keyboard.press('u'); await p.waitForTimeout(300);
    const toast = await p.textContent('.toast-stack');
    await c.close();
    const ok = before.lv[id0] === 3 && before.lv[sv.cards[2].k] === 4 && before.logs === 2 && before.s.favAdded.length === 1
      && a1[sv.cards[2].k] === 0 && (!favRec || !favRec.fav) && a3.pos === 1 && !a3.results[1] && a4.lv[id0] === 0 && a4.logs === 0 && a4.s.pos === 0 && !a4.s.results[0] && /沒有可復原/.test(toast) && !before.lv[id1];
    return { ok, detail: `操作後：第 1 張等級 ${before.lv[id0]}、第 3 張等級 ${before.lv[sv.cards[2].k]}、紀錄 ${before.logs} 筆、本輪新增收藏 ${before.s.favAdded.length}；逐步復原後等級 ${a4.lv[id0]}、紀錄 ${a4.logs} 筆、回到第 ${a4.s.pos + 1} 張；再按顯示「${ws(toast).slice(-12)}」` };
  });

  await step('F17', '防護', '快速連按、連點按鈕、重複按住方向鍵：每張卡只計算一次', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    for (let i = 0; i < 5; i++) p.keyboard.press('ArrowRight');
    await p.waitForTimeout(700);
    const s1 = await session(p);
    await p.dblclick('.fc-rate-btn[data-rate="again"]'); await p.waitForTimeout(700);
    const s2 = await session(p);
    await p.keyboard.down('ArrowUp'); await p.waitForTimeout(600); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(500);
    const s3 = await session(p);
    const logs = await idbAll(p, 'reviewLogs');
    await c.close();
    const handled = s3.results.filter(Boolean).length;
    return { ok: s1.pos === 1 && s2.pos === 2 && s3.pos === 3 && handled === 3 && logs.length === 3, detail: `連按 → 5 次：前進 ${s1.pos} 張；連點「不會」：前進到第 ${s2.pos + 1} 張；按住 ↑：前進到第 ${s3.pos + 1} 張；作答紀錄 ${logs.length} 筆` };
  });

  /* ============================ 8. 進度保存與恢復 ============================ */
  await step('F18', '進度', '重新整理或關閉後可繼續（範圍、順序、位置、各卡評價、時間）；IndexedDB 備份；重新開始；放棄本輪', async () => {
    const { c, p } = await fresh();
    await start(p, [['years', 112], ['size', 20], ['order', 'random']]);
    await press(p, 'ArrowRight'); await press(p, 'ArrowLeft'); await p.click('[data-fc="skip"]'); await settle(p);
    const s0 = await session(p);
    await p.reload(); await p.waitForSelector('.fc-resume');
    const panel = ws(await p.textContent('.fc-resume'));
    await p.click('[data-fc="resume"]'); await p.waitForSelector('#fc-card'); await settle(p);
    const k = await card(p);
    const s1 = await session(p);
    const tally = ws(await p.textContent('#fc-tally'));
    // 只剩 IndexedDB 備份（localStorage 被清掉）也能繼續
    await p.evaluate(() => localStorage.removeItem('gsatVocabLab.flashcards.session.v1'));
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.reload(); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-resume');
    const fromIdb = ws(await p.textContent('.fc-resume'));
    // 首頁顯示繼續
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-today]');
    const home = await p.getAttribute('[data-home-today]', 'data-home-today');
    // 關閉瀏覽器分頁後重新開啟（同一設定檔）
    await p.close();
    const p2 = await c.newPage(); watch(p2, 'reopen');
    await p2.goto(base + '#/flashcards'); await p2.waitForSelector('.fc-resume');
    await p2.click('[data-fc="restart"]'); await p2.click('.modal-actions .btn.primary'); await p2.waitForSelector('#fc-card'); await settle(p2);
    const s2 = await session(p2);
    const lvKept = (await levels(p2))[s0.cards[0].k];
    await p2.click('[data-fc="exit"]'); await p2.waitForSelector('.fc-resume');
    await p2.click('[data-fc="abandon"]'); await p2.click('.modal-actions .btn.danger-solid'); await p2.waitForTimeout(300);
    const gone = !(await p2.$('.fc-resume')) && !(await session(p2));
    await c.close();
    const ok = s0.pos === 3 && /已完成 3 \/ 20/.test(panel) && s1.pos === 3 && k.key === s0.cards[3].k && /不會 1/.test(tally) && /會 1/.test(tally)
      && JSON.stringify(s1.cards) === JSON.stringify(s0.cards) && s1.config.years.join() === '112' && /已完成 3/.test(fromIdb) && home === 'flashcards-resume'
      && s2.pos === 0 && s2.results.every(r => !r) && lvKept === 3 && gone;
    return { ok, detail: `重新整理後顯示「${panel.slice(0, 40)}…」，繼續到第 ${s1.pos + 1} 張（順序與範圍相同）；只剩 IndexedDB 備份仍可繼續；總覽顯示 ${home}；重新開始→第 1 張且熟悉度保留（${lvKept}）；放棄本輪後進度清除 ${gone}` };
  });

  /* ============================ 9. 完成報告 ============================ */
  await step('F19', '報告', '完成報告：卡片數、會／不確定／不會／跳過、學習時間、熟悉度變化、新增收藏；後續練習選項與完整清單', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    const seq = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'skip', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'fav', 'ArrowRight', 'ArrowRight', 'master'];
    for (const s of seq) {
      if (s === 'skip') { await p.click('[data-fc="skip"]'); await settle(p); }
      else if (s === 'fav') { await p.keyboard.press('s'); await p.waitForTimeout(200); }
      else if (s === 'master') { await p.click('[data-fc="master"]'); await settle(p); }
      else await press(p, s);
    }
    await p.waitForSelector('.fc-report');
    const stat = async k => ws(await p.textContent(`[data-stat="${k}"] .stat-value`));
    const t = { total: await stat('total'), rated: await stat('rated'), good: await stat('good'), hard: await stat('hard'), again: await stat('again'), skip: await stat('skip'), time: await stat('time'), fav: await stat('fav') };
    const up = ws(await p.textContent('[data-k="up"]'));
    await p.click('[data-fc="toggle-list"]'); await p.waitForSelector('#fc-list tr[data-row-i]');
    const rows = await p.$$eval('#fc-list tr[data-row-i]', a => a.length);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(shots, 'desktop-14-report.png') });
    await p.evaluate(() => document.getElementById('fc-list').scrollIntoView({ block: 'start' })); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(shots, 'desktop-15-report-list.png') });
    await p.click('[data-fc="again-weak"]'); await p.waitForSelector('#fc-card');
    const sw = await session(p);
    await c.close();
    const ok = t.total === '10' && t.rated === '9' && t.good === '5' && t.hard === '2' && t.again === '2' && t.skip === '1' && /秒|分/.test(t.time) && t.fav === '1' && up === '9' && rows === 10 && sw.cards.length === 4;
    return { ok, detail: `卡片 ${t.total}、完成 ${t.rated}、會 ${t.good}、不確定 ${t.hard}、不會 ${t.again}、跳過 ${t.skip}、時間 ${t.time}、新增收藏 ${t.fav}；熟悉度提升 ${up} 個字義；清單 ${rows} 列；「混合練習不會及不確定」開始 ${sw.cards.length} 張` };
  });

  /* ============================ 10. 作答紀錄（Phase 4 預留） ============================ */
  await step('F20', '紀錄', '作答紀錄獨立保存（詞條 ID、字義 ID、模式、評價、前後等級、時間）；翻卡、跳過、上一張不寫入；匯出／匯入／清除', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    await p.keyboard.press('Space'); await p.waitForTimeout(200); await p.keyboard.press('Space'); await p.waitForTimeout(200);
    await p.click('[data-fc="skip"]'); await settle(p);
    await p.click('[data-fc="prev"]'); await settle(p);
    const l0 = (await idbAll(p, 'reviewLogs')).length;
    await press(p, 'ArrowRight'); await press(p, 'ArrowUp');
    const logs = await idbAll(p, 'reviewLogs');
    const L = logs[0];
    const fieldsOk = L && /^E\d{5}$/.test(L.entryId) && /^R\d{3}-\d{4}-(O|X\d)$/.test(L.senseId) && L.mode === 'en-zh' && L.rating === 'good' && L.grade === 3 && L.levelBefore === 0 && L.levelAfter === 3 && L.at > 0 && L.sessionId && L.v === 1;
    await p.waitForTimeout(300);
    const reviewStates = (await idbAll(p, 'reviewStates')).length;
    // Phase 4 起：看過答案的「會／不會」依轉換規則建立智慧複習起始排程；「不確定」不轉換
    const expectRS = new Set(logs.filter(l => l.flipped && (l.rating === 'good' || l.rating === 'again')).map(l => l.senseId)).size;
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    await p.waitForTimeout(300);
    const cnt = ws(await p.textContent('[data-k="logs"]'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, 'phase3-export.json'); await dl.saveAs(file);
    const ex = JSON.parse(fs.readFileSync(file, 'utf8'));
    // 清除
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForSelector('#confirm-clear');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(500);
    const afterClear = (await idbAll(p, 'reviewLogs')).length;
    const sessGone = !(await session(p));
    // 匯入
    await p.setInputFiles('#import-file', file); await p.waitForSelector('.modal');
    const preview = ws(await p.textContent('.modal'));
    await p.check('input[name="imode"][value="merge"]'); await p.click('.modal-actions .btn.primary'); await p.waitForTimeout(600);
    const back = await idbAll(p, 'reviewLogs');
    const lv = await levels(p);
    await c.close();
    const ok = l0 === 0 && logs.length === 2 && fieldsOk && reviewStates === expectRS && /2/.test(cnt) && ex.formatVersion >= 2 && ex.reviewLogs.length === 2 && ex.counts.reviewLogs === 2
      && afterClear === 0 && sessGone && /作答紀錄/.test(preview) && back.length === 2 && lv[logs[0].senseId] === 3;
    return { ok, detail: `翻卡兩次、跳過、上一張後紀錄 ${l0} 筆；評價兩張後 ${logs.length} 筆（欄位 ${Object.keys(L || {}).join(',')}）；智慧複習起始排程 ${reviewStates} 筆（依轉換規則預期 ${expectRS}）；設定頁顯示「${cnt}」；匯出 v${ex.formatVersion} 含 ${ex.reviewLogs.length} 筆；清除後 ${afterClear} 筆且練習進度清除；匯入後 ${back.length} 筆、熟悉度還原` };
  });

  /* ============================ 11. 發音 ============================ */
  await step('F21', '發音', '單字與例句發音、美式／英式語音、速度、重複次數、自動朗讀、切換卡片時停止', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open');
    await p.click('#fc-settings button[data-fcset="accent"][data-v="uk"]');
    await p.click('#fc-settings button[data-fcset="rate"][data-v="0.85"]');
    await p.click('#fc-settings button[data-fcset="repeat"][data-v="2"]');
    await p.click('#fc-settings [data-fcset-act="close"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { window.__spoken = []; });
    const k = await card(p);
    await p.keyboard.press('p'); await p.waitForTimeout(800);
    const sp = await p.evaluate(() => window.__spoken.filter(x => x.text));
    await p.focus('#fc-card'); await press(p, 'Space'); // 關閉面板後焦點回到「設定」按鈕，先把焦點移回卡片
    await p.evaluate(() => { window.__spoken = []; });
    await p.click('.fc-back [data-fc="speak-ex"]'); await p.waitForTimeout(300);
    const exSp = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => x.text));
    await p.evaluate(() => { window.__spoken = []; });
    await press(p, 'ArrowRight');
    const cancelled = await p.evaluate(() => window.__spoken.some(x => x.cancel));
    // 自動朗讀
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open');
    await setSwitch(p, 'autoSpeak', true);
    await p.click('#fc-settings button[data-fcset="repeat"][data-v="1"]');
    await p.click('#fc-settings [data-fcset-act="close"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { window.__spoken = []; });
    await press(p, 'ArrowRight'); await p.waitForTimeout(500);
    const k2 = await card(p);
    const auto = await p.evaluate(() => window.__spoken.filter(x => x.text).map(x => x.text));
    await p.reload(); await p.waitForSelector('.fc-setup, .fc-resume');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.v1')));
    await c.close();
    const ex = senseById.get(k.key).s.example.en;
    const ok = sp.length === 2 && sp.every(x => x.text === targetOf(k.key) && x.lang === 'en-GB' && x.voice === 'uk-1' && x.rate === 0.85) && exSp.length === 1 && ws(exSp[0]) === ws(ex) && cancelled
      && auto.includes(targetOf(k2.key)) && saved.accent === 'uk' && saved.rate === 0.85 && saved.autoSpeak === true;
    return { ok, detail: `P 朗讀「${sp[0] && sp[0].text}」${sp.length} 次（${sp[0] && sp[0].lang}、${sp[0] && sp[0].voice}、速度 ${sp[0] && sp[0].rate}）；例句朗讀 1 次；換卡時停止 ${cancelled}；自動朗讀下一張「${auto[0]}」；設定重新整理後保留` };
  });

  /* ============================ 12. 顯示設定 ============================ */
  await step('F22', '設定', '顯示設定自動儲存：詞性、英文例句、中文翻譯、學測來源、正面內容、字體、自動翻卡與間隔、降低動態效果', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10], ['order', 'original']]);
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open');
    for (const k of ['showExEn', 'showExZh', 'showSource', 'frontPos']) await setSwitch(p, k, false);
    await p.click('#fc-settings button[data-fcset="cardFont"][data-v="xl"]');
    await setSwitch(p, 'reduceMotion', true);
    await p.click('#fc-settings [data-fcset-act="close"]'); await p.waitForTimeout(300);
    const frontPos = await p.$('.fc-front .fc-pos');
    await p.focus('#fc-card'); await press(p, 'Space');
    const back = { en: await p.$('.fc-back .fc-ex-en'), zh: await p.$('.fc-back .fc-ex-zh'), src: await p.$('.fc-back .fc-src') };
    const reduce = await p.evaluate(() => !!document.querySelector('.fc-reduce'));
    const fsz = await p.$eval('.fc-back .fc-back-word', el => parseFloat(getComputedStyle(el).fontSize));
    // 自動翻卡 3 秒
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open');
    await setSwitch(p, 'autoFlip', true);
    await p.click('#fc-settings button[data-fcset="autoFlipSec"][data-v="3"]');
    await p.click('#fc-settings [data-fcset-act="close"]'); await p.waitForTimeout(200);
    await press(p, 'ArrowRight');
    const f0 = (await card(p)).flipped;
    await p.waitForTimeout(3400);
    const f1 = (await card(p)).flipped;
    const s = await session(p);
    await p.reload(); await p.waitForSelector('.fc-resume, .fc-setup');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.v1')));
    await c.close();
    const ok = !frontPos && !back.en && !back.zh && !back.src && reduce && fsz >= 30 && !f0 && f1 && s.pos === 1
      && saved.showExEn === false && saved.cardFont === 'xl' && saved.autoFlip === true && saved.autoFlipSec === 3 && saved.reduceMotion === true;
    return { ok, detail: `關閉後：正面詞性 ${!!frontPos}、英文例句 ${!!back.en}、中文翻譯 ${!!back.zh}、來源 ${!!back.src}；特大字體背面單字 ${fsz}px；降低動態效果 ${reduce}；自動翻卡 3 秒後翻面 ${f1} 且未自動評價（仍在第 ${s.pos + 1} 張）；重新整理後設定保留` };
  });

  await step('F23', '外觀', '深色模式與系統「減少動態效果」：卡片配色可讀（對比 ≥ 4.5）、自動停用動畫', async () => {
    const { c, p } = await fresh(DESK, { init: () => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })) });
    await c.close();
    const c2 = await browser.newContext({ ...DESK, reducedMotion: 'reduce' });
    await c2.addInitScript(speechInit, true);
    await c2.addInitScript(() => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })));
    const p2 = await c2.newPage(); watch(p2, 'dark');
    await start(p2, [['size', 10], ['order', 'original']]);
    await press(p2, 'Space');
    const r = await p2.evaluate(() => {
      const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const face = getComputedStyle(document.querySelector('.fc-back')).backgroundColor;
      const word = getComputedStyle(document.querySelector('.fc-back .fc-back-word')).color;
      const ex = document.querySelector('.fc-back .fc-ex-en');
      const exC = ex ? getComputedStyle(ex).color : word;
      const btn = document.querySelector('.fc-rate-btn[data-rate="good"]');
      const reduce = getComputedStyle(document.querySelector('.fc-card')).transitionDuration;
      return { theme: document.documentElement.dataset.theme, face, w: ratio(word, face), e: ratio(exC, face), b: ratio(getComputedStyle(btn).color, getComputedStyle(btn).backgroundColor), reduce };
    });
    await p2.screenshot({ path: path.join(shots, 'desktop-16-study-dark.png') });
    await c2.close();
    return { ok: r.theme === 'dark' && r.w >= 4.5 && r.e >= 4.5 && r.b >= 4.5 && /^0s/.test(r.reduce), detail: `深色卡面 ${r.face}；單字對比 ${r.w.toFixed(2)}、例句 ${r.e.toFixed(2)}、「會」按鈕 ${r.b.toFixed(2)}；系統減少動態效果時翻卡動畫 ${r.reduce}` };
  });

  /* ============================ 13. 手機、專注模式、用字 ============================ */
  await step('F24', '手機', 'iPhone 13：設定、練習、報告皆無水平捲動；評價按鈕 ≥ 44px；五個工具按鈕都可用；底部導覽 6 項', async () => {
    const { c, p } = await fresh(PHONE, { tag: 'phone2' });
    const over = [];
    const ov = async tag => { const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) over.push(`${tag}:${o}`); };
    await setup(p); await ov('setup');
    const sticky = await p.isVisible('.fc-summary [data-fc="start"]');
    const tabs = await p.$$eval('#tab-nav .tab', a => a.map(x => x.textContent.trim()));
    await cfg(p, 'size', 10);
    await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await settle(p); await ov('study');
    const btnH = await p.$$eval('.fc-rate-btn', a => Math.min(...a.map(x => x.getBoundingClientRect().height)));
    const tools = await p.$$eval('.fc-tools .btn', a => a.filter(x => x.getBoundingClientRect().width > 0).map(x => x.dataset.fc));
    const fits = await p.evaluate(() => { const r = document.querySelector('.fc-rate').getBoundingClientRect(); const t = document.querySelector('.tabbar').getBoundingClientRect(); return r.bottom <= t.top + 1; });
    for (let i = 0; i < 10; i++) await press(p, 'ArrowRight');
    await p.waitForSelector('.fc-report'); await ov('report');
    await c.close();
    return { ok: !over.length && sticky && tabs.join() === '總覽,字庫,單字卡,複習,測驗,更多' && btnH >= 44 && tools.join() === 'prev,undo,skip,master,restart' && fits,
      detail: `水平溢出 ${over.length ? over.join(' ') : '無'}；開始按鈕固定在下方 ${sticky}；底部導覽 ${tabs.join('／')}；評價按鈕高 ${Math.round(btnH)}px；工具 ${tools.join('、')}；評價按鈕未被導覽列遮住 ${fits}` };
  });

  await step('F25', '專注', '專注模式隱藏導覽與頁尾署名；一般模式保留 Howard Chang 署名；全螢幕不支援時改用專注模式', async () => {
    const { c, p } = await fresh();
    await start(p, [['size', 10]]);
    const credit = async () => p.evaluate(() => [...document.querySelectorAll('.site-footer, .sidebar')].some(el => el.offsetParent !== null && /Howard Chang/.test(el.textContent)));
    const normal = await credit();
    await p.click('[data-fc="focus"]'); await p.waitForTimeout(200);
    const focused = await credit();
    const side = await p.isVisible('.sidebar');
    await p.click('[data-fc="focus"]'); await p.waitForTimeout(200);
    await p.click('[data-fc="fullscreen"]'); await p.waitForTimeout(400);
    const fsOrFocus = await p.evaluate(() => !!document.fullscreenElement || document.querySelector('.app').classList.contains('fc-focus'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await c.close();
    return { ok: normal && !focused && !side && fsOrFocus, detail: `一般模式署名可見 ${normal}；專注模式署名可見 ${focused}、側邊欄可見 ${side}；全螢幕按鈕進入全螢幕或專注模式 ${fsOrFocus}` };
  });

  await step('F26', '用字', '單字卡所有畫面（設定、練習、報告、設定面板、快捷鍵說明、對話框）沒有「你」「您」', async () => {
    const { c, p } = await fresh();
    const bad = [];
    const txt = () => p.evaluate(() => {
      const clone = document.body.cloneNode(true);
      clone.querySelectorAll('[data-eid], script, style, svg').forEach(x => x.remove());
      return clone.textContent + ' ' + [...document.querySelectorAll('[title],[aria-label],[placeholder]')].filter(x => !x.closest('[data-eid]')).map(x => [x.getAttribute('title'), x.getAttribute('aria-label'), x.getAttribute('placeholder')].join(' ')).join(' ');
    });
    const chk = async l => { if (/[你您]/.test(await txt())) bad.push(l); };
    await setup(p); await chk('設定');
    await cfg(p, 'mode', 'mixed'); await chk('混合');
    await start(p, [['size', 10]]); await chk('練習');
    await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal'); await chk('快捷鍵'); await p.click('.modal-actions .btn');
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open'); await chk('設定面板'); await p.click('#fc-settings [data-fcset-act="close"]');
    await p.click('[data-fc="restart"]'); await p.waitForSelector('.modal'); await chk('重新開始對話框'); await p.click('.modal-actions .btn.ghost');
    for (let i = 0; i < 10; i++) await press(p, 'ArrowRight');
    await p.waitForSelector('.fc-report'); await p.click('[data-fc="toggle-list"]'); await chk('報告');
    await c.close();
    return { ok: !bad.length, detail: bad.length ? '出現於：' + bad.join('、') : '7 個畫面皆無「你」「您」' };
  });

  /* ============================ 14. 舊紀錄相容 ============================ */
  if (oldBase) {
    await step('F27', '相容', '從 Phase 2.1 升級：舊版的熟悉度與收藏直接用於單字卡範圍篩選，單字卡評價後舊紀錄欄位完整', async () => {
      const c = await browser.newContext(DESK);
      await c.addInitScript(speechInit, true);
      const p = await c.newPage(); watch(p, 'old');
      await p.goto(oldBase + '#/library'); await p.waitForSelector('#count-library');
      await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', true); });
      const e = E.find(x => x.senses.length >= 3);
      await p.fill('#q-library', e.headword); await p.waitForTimeout(450);
      await p.click(`#list-library [data-act="slv"][data-sid="${e.senses[0].senseId}"][data-v="4"]`); await p.waitForTimeout(150);
      await p.click(`#list-library [data-act="slv"][data-sid="${e.senses[1].senseId}"][data-v="1"]`); await p.waitForTimeout(150);
      await p.click(`#list-library [data-eid="${e.entryId}"] [data-act="fav"]`); await p.waitForTimeout(300);
      await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', false); });
      const before = await idbAll(p, 'senseStates');
      await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
      await cfg(p, 'levels', 4); await p.waitForTimeout(100);
      const s4 = await sum(p);
      await cfg(p, 'levels', 4); await cfg(p, 'fav', 1); await p.waitForTimeout(100);
      const sf = await sum(p);
      await cfg(p, 'fav', 1); await cfg(p, 'levels', 1); await p.waitForTimeout(100);
      await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await settle(p);
      await press(p, 'ArrowRight');
      const after = await idbAll(p, 'senseStates');
      const r1 = after.find(r => r.id === e.senses[1].senseId);
      const r0b = before.find(r => r.id === e.senses[0].senseId), r0a = after.find(r => r.id === e.senses[0].senseId);
      await c.close();
      const ok = s4.entries === 1 && s4.senses === 1 && sf.entries === 1 && sf.senses === e.senses.length && r1.level === 3 && JSON.stringify(r0b) === JSON.stringify(r0a) && r1.firstStudiedAt && r1.entryId === e.entryId;
      return { ok, detail: `舊版標記 ${e.headword}：已熟練 1、不熟悉 1、收藏詞條；新版範圍「已熟練」${s4.entries}/${s4.senses}、「收藏」${sf.entries}/${sf.senses}；單字卡練習「不熟悉」後該字義 1→${r1.level}，其他字義紀錄逐欄不變` };
    });
  }
  await step('F28', '相容', '匯入 Phase 2 格式的備份檔（沒有作答紀錄欄位）仍可正常還原；匯出格式版本維持 1', async () => {
    const { c, p } = await fresh();
    const e = E[5];
    const now = Date.now();
    const phase2 = {
      format: 'gsat-vocabulary-lab/progress', formatVersion: 1, exportedAt: new Date(now).toISOString(),
      app: { name: 'GSAT Vocabulary Lab', phase: 2 }, dataset: { schemaVersion: lex.schemaVersion, dataVersion: lex.dataVersion },
      counts: { entries: 1, senses: 2 },
      entries: [{ id: e.entryId, fav: true, favAt: now, updatedAt: now }],
      senses: e.senses.slice(0, 2).map((s, i) => ({ id: s.senseId, entryId: e.entryId, level: i ? 2 : 4, fav: false, favAt: null, firstStudiedAt: now, lastStudiedAt: now, updatedAt: now })),
    };
    const file = path.join(out, 'phase2-format.json'); fs.writeFileSync(file, JSON.stringify(phase2));
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('#import-file', { state: 'attached' });
    await p.setInputFiles('#import-file', file); await p.waitForSelector('.modal');
    const title = await p.textContent('.modal h2');
    await p.check('input[name="imode"][value="merge"]'); await p.click('.modal-actions .btn.primary'); await p.waitForTimeout(600);
    const lv = await levels(p);
    const logs = await idbAll(p, 'reviewLogs');
    await p.goto(base + '#/flashcards'); await p.waitForSelector('.fc-setup');
    await cfg(p, 'source', 'my'); await p.waitForTimeout(100);
    const s = await sum(p);
    await c.close();
    return { ok: !/無法匯入/.test(title) && lv[e.senses[0].senseId] === 4 && lv[e.senses[1].senseId] === 2 && logs.length === 0 && s.entries === 1 && s.senses === e.senses.length,
      detail: `Phase 2 備份匯入：等級 ${lv[e.senses[0].senseId]}／${lv[e.senses[1].senseId]}、作答紀錄 ${logs.length} 筆（舊檔沒有，不影響）；單字卡「我的收藏」${s.entries} 詞條／${s.senses} 字義` };
  });

  /* ============================ 15. 截圖（電腦 deviceScaleFactor 2、手機依裝置） ============================ */
  async function shotsFlow(opts, prefix, fn, theme) {
    const c = await browser.newContext({ ...opts, deviceScaleFactor: opts.isMobile ? opts.deviceScaleFactor : 2 });
    await c.addInitScript(speechInit, true);
    if (theme) await c.addInitScript(t => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: t })), theme);
    const p = await c.newPage(); watch(p, 'shot-' + prefix);
    await fn(p, async name => { await p.waitForTimeout(350); await p.screenshot({ path: path.join(shots, `${prefix}-${name}.png`) }); }, c);
    await c.close();
  }
  if (!ONLY || ONLY.includes('shots')) await shotsFlow(DESK, 'desktop', async (p, snap) => {
    await setup(p); await snap('01-setup');
    await start(p, [['size', 20], ['order', 'original']]); await snap('02-study-front');
    await press(p, 'Space'); await snap('03-study-back');
    await p.click('[data-fc="open-settings"]'); await p.waitForSelector('#fc-settings.open'); await snap('04-settings-drawer');
    await p.click('#fc-settings [data-fcset-act="close"]');
    await p.keyboard.press('Shift+?'); await p.waitForSelector('.modal'); await snap('05-shortcuts'); await p.click('.modal-actions .btn');
    await start(p, [['mode', 'multi'], ['multiSense', 1], ['size', 10], ['order', 'original']]); await press(p, 'Space'); await snap('06-multi-back');
    await start(p, [['mode', 'cloze'], ['size', 10], ['order', 'original']]); await snap('07-cloze-front'); await press(p, 'Space'); await snap('08-cloze-back');
    await start(p, [['mode', 'listen-spell'], ['size', 10], ['order', 'original']]); await snap('09-listen-spell');
    await start(p, [['mode', 'zh-en'], ['size', 10], ['order', 'original']]); await snap('10-zh-en-front');
    await start(p, [['size', 10], ['order', 'original']]);
    const b = await p.$eval('#fc-wrap', el => el.getBoundingClientRect().toJSON());
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
    for (let i = 1; i <= 6; i++) await p.mouse.move(b.x + b.width / 2 + i * 30, b.y + b.height / 2 + i * 2);
    await snap('11-swipe-right'); await p.mouse.up(); await settle(p);
    await p.click('[data-fc="focus"]'); await snap('12-focus-mode'); await p.click('[data-fc="focus"]');
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-today]'); await p.evaluate(() => document.querySelector('[data-home-today]').scrollIntoView({ block: 'center' })); await snap('13-home-resume');
    await start(p, [['mode', 'original'], ['unit', 'entry'], ['multiSense', 1], ['size', 10], ['order', 'original']]); await snap('17-original-front');
    await p.focus('#fc-card'); await press(p, 'Space'); await p.click('.fc-back [data-fc="ext"]'); await p.waitForTimeout(250);
    await p.evaluate(() => { const b = document.querySelector('.fc-back .fc-face-body'); b.scrollTop = b.scrollHeight; }); await snap('18-original-view-only');
  });
  if (!ONLY || ONLY.includes('shots')) await shotsFlow(PHONE, 'mobile', async (p, snap) => {
    await setup(p); await snap('01-setup');
    await cfg(p, 'size', 10); await cfg(p, 'order', 'original'); await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card'); await settle(p); await snap('02-study-front');
    await p.tap('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(500); await snap('03-study-back');
    await p.click('[data-fc="focus"]'); await snap('04-focus-mode'); await p.click('[data-fc="focus"]');
    for (let i = 0; i < 10; i++) await press(p, i % 3 ? 'ArrowRight' : 'ArrowLeft');
    await p.waitForSelector('.fc-report'); await snap('05-report');
  });
  if (!ONLY || ONLY.includes('shots')) await shotsFlow(PHONE, 'mobile-dark', async (p, snap) => {
    await start(p, [['mode', 'multi'], ['size', 10], ['order', 'original']]); await snap('01-study-front');
    await p.tap('#fc-card .fc-front .fc-face-body'); await p.waitForTimeout(500); await snap('02-study-back');
  }, 'dark');

  rec('F29', '穩定性', '整個測試過程沒有 JavaScript 錯誤或 HTTP 錯誤', errors.length === 0, errors.length ? errors.slice(0, 5).join(' | ') : '0 個錯誤');

  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, oldBase, at: new Date().toISOString(), browser: browser.version(), results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
