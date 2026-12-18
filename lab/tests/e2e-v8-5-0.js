/* ==========================================================================
   v8.5.0 端對端測試：自我測驗設定頁改版（比照 Vocabulary 6000 Lab）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-5-0.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-5-0-out
   會在 repo 根目錄建立暫存資料夾 _old850/lab（OLD_REF，預設 v8.4.1＝4a5199f），用來比對「控制項沒有少、
   摘要數字與出題範圍沒有改變」與升級保留紀錄；結束時刪除。ONLY=Q01,Q02 只跑部分項目。截圖輸出到 <out>/shots。
     Q01 順序：測驗範圍 → 測驗方式 → 題數、模式與時間（電腦版：作答模式與時間）；學測年度在外、其餘條件收在「更多範圍條件」
     Q02 控制項與 v8.4.1 完全相同（每個 data-cfg／data-v 都還在，只是位置改變）
     Q03 8 組測驗條件的摘要數字、範圍說明、開始按鈕與 v8.4.1 相同
     Q04 更多範圍條件：預設收合、有條件時自動展開並列出已設定項目、手動收合在重繪時保持、重新整理後依條件展開
     Q05 題型三組：7／3／3 種、單行、說明仍在讀屏文字內、狀態標籤（圖示＋文字）；無語音時聽力題「語音不可用」
     Q06 分組全選／清除：只選可用題型、清除後至少留一種、焦點留在按鈕、按鈕不在 summary 內
     Q07 題型說明對話框：13 種題型與說明、Esc 關閉、焦點回到按鈕
     Q08 手機浮動列：內容、位置（導覽列上方）、捲到頁尾看見完整面板時隱藏且不可操作、捲回再出現
     Q09 題數選單：焦點在目前題數、選取即套用並關閉、Esc 不變更、自訂 1～上限、存入上次設定
     Q10 從浮動列開始：題數與面板相同；考試模式顯示「開始考試」
     Q11 電腦版：沒有浮動列；題數只有一組、在「本次測驗」開始按鈕上方；跨越 900px 重繪後仍只有一組
     Q12 版面：320～1280px × 淺色／深色 × 標準／特大字：無水平溢出、浮動列不溢出、主要操作 ≥ 44px
     Q13 升級：v8.4.1 設定的條件與紀錄在新版開啟後逐筆相同，條件正確顯示
     Q14 一般：沒有頁面錯誤，也沒有連到外部網址
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DC = require('./data-changes.cjs');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-5-0-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '4a5199f';   // v8.4.1（PR #23 合併）
const OLD = `${origin}/_old850/lab/`;
const LS_QZ = 'gsatVocabLab.quiz.settings.v1';
const TYPE_LABELS = ['英翻中四選一', '中翻英四選一', '英文拼字', '英文例句克漏字', '英文例句填空', '聽音辨義', '聽音拼字', '詞性辨識', '多義字辨識', '熟字僻義測驗', '英文與中文配對', '搭配詞及介系詞測驗', '學測詞彙模擬'];

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; const loc = m.find(x => /locator\(|waiting for/.test(x)); rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : '')); }
}
function prepareOld() {
  const old = path.join(repo, '_old850');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
function noSpeechInit() { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) { /* noop */ } }
/* 讀出本站全部學習紀錄：IndexedDB 每個 store 的全部資料＋本站 localStorage 鍵 */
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
/* 設定頁目前狀態 */
function setupState() {
  const q = s => document.querySelector(s);
  const txt = s => (q(s) ? q(s).textContent.replace(/\s+/g, ' ').trim() : null);
  const dock = q('[data-qz-dock]');
  const visible = el => !!el && (el.checkVisibility ? el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) : el.getClientRects().length > 0);
  return {
    sections: [...document.querySelectorAll('.qz-setup .fc-setup-main > .fc-sec > .fc-sec-title')].map(h => h.textContent.trim()),
    advOpen: q('details.qz-adv') ? q('details.qz-adv').open : null,
    advNote: txt('.qz-adv-note'),
    yearsVisible: [...document.querySelectorAll('[data-cfg="years"]')].filter(visible).length,
    advVisible: [...document.querySelectorAll('details.qz-adv [data-cfg]')].filter(visible).length,
    sum: { senses: txt('.qz-summary [data-k="senses"]'), available: txt('.qz-summary [data-k="available"]'), n: txt('.qz-summary [data-k="n"]'), est: txt('.qz-summary [data-k="est"]'), time: txt('.qz-summary dd.sm'), desc: txt('.qz-summary .fc-sum-desc'), start: txt('.qz-summary [data-qa="start"]'), startDis: q('.qz-summary [data-qa="start"]').disabled, note: txt('.qz-summary .fc-sum-note') },
    dock: dock ? { n: txt('[data-k="dock-n"]'), est: txt('[data-k="dock-est"]'), info: txt('.qz-dock-info'), size: txt('[data-qa="size-sheet"]'), start: txt('[data-qa="start-dock"]'), startDis: q('[data-qa="start-dock"]').disabled, off: dock.classList.contains('is-off'), inert: dock.inert } : null,
    sizeFields: document.querySelectorAll('.qz-size-field').length,
    sizeInSummary: document.querySelectorAll('.qz-summary .qz-size-field').length,
    size: (q('[data-cfg="size"][aria-pressed="true"]') || {}).dataset ? q('[data-cfg="size"][aria-pressed="true"]').dataset.v : null,
    types: [...document.querySelectorAll('[data-cfg="types"][aria-checked="true"]')].map(b => b.dataset.v),
    cfg: (JSON.parse(localStorage.getItem('gsatVocabLab.quiz.settings.v1') || '{}').lastConfig) || null,
  };
}

(async () => {
  const cleanOld = prepareOld();
  const browser = await chromium.launch();
  const errors = [], external = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag} console ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  const phone = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, ...extra });
  const DESK = { viewport: { width: 1280, height: 900 } };
  async function open(site, ctxOpts, { tag = 'q', fontScale = null, speech = false, lastConfig = null, canonData = null } = {}) {
    /* canonData：以指定內容取代網站載入的 data/canonical-senses.json（v8.6.0 起 Q03 用舊版對照比較新版程式；需擋住離線快取才攔得到） */
    const c = await browser.newContext(canonData ? { ...ctxOpts, serviceWorkers: 'block' } : ctxOpts);
    if (canonData) {
      await c.route(/\/data\/canonical-senses\.json(\?.*)?$/, r => r.fulfill({ status: 200, contentType: 'application/json', body: canonData }));
      /* 擋住離線快取時 Playwright 的 register() 會回傳 undefined（真實瀏覽器不會）；改成「註冊失敗」，網站照既有流程略過離線功能 */
      await c.addInitScript(() => { try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('service worker blocked in test')); } catch (e) { /* noop */ } });
    }
    if (!speech) await c.addInitScript(noSpeechInit);
    const p = await c.newPage(); watch(p, tag);
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats', { timeout: 30000 });
    if (fontScale || lastConfig) {
      await p.evaluate(({ k, cfg }) => {
        if (k) { const key = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(key) || '{}'); s.fontScale = k; localStorage.setItem(key, JSON.stringify(s)); }
        if (cfg) { const key = 'gsatVocabLab.quiz.settings.v1'; const s = JSON.parse(localStorage.getItem(key) || '{}'); s.lastConfig = cfg; localStorage.setItem(key, JSON.stringify(s)); }
      }, { k: fontScale, cfg: lastConfig });
      await p.reload(); await p.waitForSelector('.home-stats, .stats');
    }
    return { c, p };
  }
  async function goQuiz(p, site = base) {
    await p.goto(site + '#/quiz'); await p.waitForSelector('.qz-summary [data-qa="start"]', { timeout: 30000 });
    await p.waitForTimeout(450);
  }
  const state = p => p.evaluate(setupState);
  const cfgBtn = (g, v) => `.qz-setup [data-cfg="${g}"][data-v="${v}"]`;
  async function openAdv(p) { if (!(await p.$eval('details.qz-adv', d => d.open))) await p.click('details.qz-adv > summary'); await p.waitForTimeout(120); }
  async function leaveQuiz(p, site = base) { await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.evaluate(() => localStorage.removeItem('gsatVocabLab.quiz.draft.v1')); }

  try {
    /* ============================================================ Q01 */
    await step('Q01', '順序', '手機 390px 與電腦 1280px：測驗範圍 → 測驗方式 → 題數、模式與時間（電腦版「作答模式與時間」）；學測年度在外，其餘條件收在預設收合的「更多範圍條件」', async () => {
      const det = [], f = [];
      for (const [name, opts] of [['phone', phone(390, 844, { deviceScaleFactor: 2 })], ['desk', { ...DESK, deviceScaleFactor: 2 }]]) {
        for (const scheme of ['light', 'dark']) {
          const { c, p } = await open(base, { ...opts, colorScheme: scheme }, { tag: 'Q01' });
          await goQuiz(p);
          const s = await state(p);
          const want = ['測驗範圍', '測驗方式', name === 'phone' ? '題數、模式與時間' : '作答模式與時間'];
          if (s.sections.join() !== want.join()) f.push(`${name} 順序 ${s.sections.join('→')}`);
          if (s.advOpen !== false || s.advNote !== '大題、字義範圍、字詞類型、熟悉度、個人紀錄') f.push(`${name} 更多範圍條件 ${s.advOpen} ${s.advNote}`);
          if (s.yearsVisible !== 5 || s.advVisible !== 0) f.push(`${name} 年度可見 ${s.yearsVisible}、收合內可見 ${s.advVisible}`);
          const srcs = await p.$$eval('[data-cfg="source"]', els => els.map(e => e.textContent.replace(/\s*\d[\d,]*\s*$/, '').trim()));
          if (srcs.join() !== '歷屆學測字庫（全部）,目前字庫篩選結果,我的收藏,測驗複習清單,我的單字本') f.push(`${name} 出題來源 ${srcs.join('、')}`);
          await p.screenshot({ path: path.join(shots, `Q01-${name}-${scheme}.png`) });
          if (scheme === 'light') { await p.screenshot({ path: path.join(shots, `Q01-${name}-full.png`), fullPage: true }); det.push(`${name}：${s.sections.join(' → ')}`); }
          await c.close();
        }
      }
      return { ok: !f.length, detail: f.join('；') || det.join('；') + '；學測年度 5 個在外、更多範圍條件預設收合' };
    });

    /* ============================================================ Q02 */
    await step('Q02', '控制項', '新舊版的測驗條件控制項（每個 data-cfg／data-v）完全相同：沒有少任何條件，只是改變位置（手機與電腦、自選題型與混合題型）', async () => {
      const f = [], det = [];
      for (const [name, opts] of [['phone', phone(390, 844)], ['desk', DESK]]) {
        for (const mode of ['custom', 'mixed']) {
          const lists = [];
          for (const site of [OLD, base]) {
            const { c, p } = await open(site, opts, { tag: 'Q02', lastConfig: mode === 'mixed' ? { mode: 'mixed' } : null });
            await goQuiz(p, site);
            lists.push(await p.$$eval('.qz-setup [data-cfg], .qz-setup [data-cfg-input]', els => els.map(e => e.dataset.cfgInput ? 'input:' + e.dataset.cfgInput : `${e.dataset.cfg}=${e.dataset.v}`).sort()));
            await c.close();
          }
          if (lists[0].join() !== lists[1].join()) f.push(`${name}/${mode}：舊版 ${lists[0].length}、新版 ${lists[1].length}；少 ${lists[0].filter(x => !lists[1].includes(x)).join(',')}；多 ${lists[1].filter(x => !lists[0].includes(x)).join(',')}`);
          else det.push(`${name}/${mode} ${lists[1].length} 個`);
        }
      }
      return { ok: !f.length, detail: f.join('；') || det.join('、') + ' 完全相同' };
    });

    /* ============================================================ Q03 */
    /* v8.6.0 起：feature 的學習單位由 8 個整併為 4 個（學習單位對照 mapHash 改變），用目前資料時「範圍內字義／可用題數」會依設計少幾個。
       因此 Q03 分兩段：(1) 新版程式改載入 v8.4.1 的對照檔，與 v8.4.1 逐字相同（確認程式本身沒有改變數字）；
       (2) 新版程式＋目前資料：只有這兩個數字可以不同，且差異不超過 feature 舊有的 8 個學習單位，其他文字必須相同。 */
    const CANON_OLD = execFileSync('git', ['show', `${OLD_REF}:lab/data/canonical-senses.json`], { cwd: repo, maxBuffer: 1 << 30 }).toString();
    const CANON_SAME = JSON.parse(CANON_OLD).mapHash === JSON.parse(fs.readFileSync(path.join(labDir, 'data/canonical-senses.json'), 'utf8')).mapHash;
    await step('Q03', '數字不變', '8 組測驗條件（年度、大題、字義範圍、多義字、熟悉度、收藏、題型、難度、題數、時間）下，摘要數字、範圍說明、開始按鈕文字與 v8.4.1 完全相同（v8.6.0 起：新版程式載入 v8.4.1 的學習單位對照時逐字相同；目前資料只有範圍內字義／可用題數因 feature 整併而不同）', async () => {
      const configs = [
        null,
        { years: [113], kinds: 'original' },
        { mode: 'mixed', size: 50 },
        { parts: ['cloze', 'reading'], multiSense: true, size: 100 },
        { levels: [0], personal: ['fav', 'wrong'], size: 'custom', customSize: 37, timing: 'per', perSec: 30 },
        { types: ['spelling', 'cloze-typing', 'pos-choice'], difficulty: 'mixed', style: 'exam', timing: 'whole', wholeMin: 15 },
        { types: ['gsat-mock'], difficulty: 'B2', years: [114, 115] },
        { wordTypes: ['phrase'], multiPos: true, highFreq: true, kinds: 'extended', mode: 'weakness' },
      ];
      const f = [], det = [], now = [];
      const num = v => Number(String(v).replace(/[^\d]/g, ''));
      for (const cfg of configs) {
        const got = [];
        for (const [site, canonData] of [[OLD, null], [base, CANON_SAME ? null : CANON_OLD], ...(CANON_SAME ? [] : [[base, null]])]) {
          const { c, p } = await open(site, DESK, { tag: 'Q03', lastConfig: cfg, canonData });
          await goQuiz(p, site);
          got.push((await state(p)).sum);
          await c.close();
        }
        const a = JSON.stringify(got[0]), b = JSON.stringify(got[1]);
        if (a !== b) f.push(`${JSON.stringify(cfg)}：${a} ≠ ${b}`);
        else det.push(`${got[1].senses}/${got[1].available}/${got[1].n.replace(/\s/g, '')}`);
        if (got[2]) {
          const x = got[1], y = got[2];
          const other = Object.keys({ ...x, ...y }).filter(k => k !== 'senses' && k !== 'available' && JSON.stringify(x[k]) !== JSON.stringify(y[k]));
          const ds = num(y.senses) - num(x.senses), da = num(y.available) - num(x.available);
          if (other.length || Math.abs(ds) > 8 || Math.abs(da) > 8) f.push(`目前資料 ${JSON.stringify(cfg)}：${other.join('、')} 不同或差異過大（字義 ${ds}、題數 ${da}）`);
          now.push(`${y.senses}/${y.available}（${ds >= 0 ? '+' : ''}${ds}/${da >= 0 ? '+' : ''}${da}）`);
        }
      }
      return { ok: !f.length, detail: f.join(' | ') || `${configs.length} 組相同（範圍內字義／可用題數／本次題數：${det.join('、')}）${now.length ? `；目前資料：${now.join('、')}` : ''}` };
    });

    /* ============================================================ Q04 */
    await step('Q04', '更多範圍條件', '預設收合；點選字義範圍等條件後自動展開並列出「已設定：…」；手動收合在重繪時保持；重新整理後依條件自動展開；重設條件後重新整理恢復收合', async () => {
      const { c, p } = await open(base, phone(390, 844, { deviceScaleFactor: 2 }), { tag: 'Q04' });
      await goQuiz(p);
      const f = [];
      const s0 = await state(p);
      await openAdv(p);
      const s1 = await state(p);
      if (!s1.advOpen || s1.advVisible < 20) f.push(`展開後 ${s1.advOpen} 可見 ${s1.advVisible}`);
      await p.click(cfgBtn('kinds', 'original')); await p.waitForTimeout(250);
      await p.click(cfgBtn('parts', 'vocab')); await p.waitForTimeout(250);
      await p.click(cfgBtn('levels', '0')); await p.waitForTimeout(250);
      const s2 = await state(p);
      if (!s2.advOpen || s2.advNote !== '已設定：大題、字義範圍、熟悉度') f.push(`設定後 ${s2.advOpen} ${s2.advNote}`);
      await p.screenshot({ path: path.join(shots, 'Q04-adv-open.png') });
      await p.click('details.qz-adv > summary'); await p.waitForTimeout(150);
      await p.click(cfgBtn('years', '113')); await p.waitForTimeout(250);
      const s3 = await state(p);
      if (s3.advOpen !== false) f.push('手動收合後重繪又展開');
      await p.reload(); await p.waitForSelector('.qz-setup'); await p.waitForTimeout(400);
      const s4 = await state(p);
      if (!s4.advOpen || !/字義範圍/.test(s4.advNote) || s4.cfg.kinds !== 'original' || !s4.cfg.parts.includes('vocab') || !s4.cfg.levels.includes(0)) f.push(`重新整理後 ${s4.advOpen} ${s4.advNote} ${JSON.stringify(s4.cfg && { k: s4.cfg.kinds, p: s4.cfg.parts, l: s4.cfg.levels })}`);
      await p.evaluate(() => document.querySelector('[data-qa="reset"]').click()); await p.waitForTimeout(300);   // 手機版「本次測驗」面板的連結列自 v8.2.2 起隱藏，直接觸發
      await p.reload(); await p.waitForSelector('.qz-setup'); await p.waitForTimeout(400);
      const s5 = await state(p);
      if (s5.advOpen !== false || s5.advNote !== '大題、字義範圍、字詞類型、熟悉度、個人紀錄') f.push(`重設後 ${s5.advOpen} ${s5.advNote}`);
      await c.close();
      return { ok: !f.length && s0.advOpen === false, detail: f.join('；') || `預設收合 → 展開可見 ${s1.advVisible} 個條件 →「${s2.advNote}」→ 手動收合後保持 → 重新整理自動展開 → 重設後收合` };
    });

    /* ============================================================ Q05 */
    await step('Q05', '題型分組', '13 種題型分成 7／3／3 三組；可用題型一行（≤ 56px）、說明文字仍在讀屏文字內、狀態標籤有圖示與文字；無語音時聽音辨義／聽音拼字顯示「語音不可用」；收合分組在重繪時保持', async () => {
      const f = [], det = [];
      for (const speech of [true, false]) {
        const { c, p } = await open(base, phone(390, 844, { deviceScaleFactor: 2 }), { tag: 'Q05', speech });
        await goQuiz(p);
        const g = await p.$$eval('details.qz-tgroup', ds => ds.map(d => ({ key: d.dataset.tgroup, title: d.querySelector('.qz-tgroup-title').textContent, note: d.querySelector('.qz-tgroup-note').textContent, types: [...d.querySelectorAll('[data-cfg="types"]')].map(b => b.dataset.v), open: d.open })));
        if (g.map(x => `${x.title}:${x.types.length}`).join() !== '字義與語境:7,拼寫與詞性:3,聽力與配對:3' || g.some(x => !x.open)) f.push('分組 ' + JSON.stringify(g.map(x => [x.title, x.types.length, x.open])));
        const cards = await p.$$eval('[data-cfg="types"]', (els, labels) => els.map(e => {
          const r = e.getBoundingClientRect(); const tag = e.querySelector('.qz-avail-tag'); const desc = e.querySelector('.qz-type-desc');
          return { v: e.dataset.v, h: Math.round(r.height), avail: e.dataset.avail, label: e.querySelector('.t').textContent, tag: tag ? tag.textContent.replace('：', '') : '', icon: !!(tag && tag.querySelector('svg use')),
            descHidden: desc && desc.getBoundingClientRect().width <= 1, descInText: desc && e.textContent.includes(desc.textContent) && desc.textContent.length > 8, tagVisible: tag && tag.getBoundingClientRect().width > 20 };
        }), TYPE_LABELS);
        if (cards.length !== 13 || TYPE_LABELS.some(l => !cards.some(x => x.label === l))) f.push(`題型 ${cards.length}`);
        cards.forEach(x => {
          if (x.avail === 'ok' && x.h > 56) f.push(`${x.v} 高 ${x.h}`);
          if (!x.icon || !x.tagVisible || !x.descHidden || !x.descInText) f.push(`${x.v} 標籤／說明 ${JSON.stringify(x)}`);
        });
        const listen = cards.filter(x => x.v === 'listening' || x.v === 'listen-spell');
        if (speech && listen.some(x => x.tag !== '可用')) f.push('有語音時聽力題 ' + listen.map(x => x.tag).join());
        if (!speech && listen.some(x => x.tag !== '語音不可用' || x.avail !== 'no-speech')) f.push('無語音時聽力題 ' + listen.map(x => x.tag).join());
        const ln = g.find(x => x.key === 'listen').note;
        if (!speech && !/可用 1／3 種/.test(ln)) f.push('聽力組 ' + ln);
        det.push(`${speech ? '有' : '無'}語音：聽力與配對「${ln}」、可用題型最高 ${Math.max(...cards.filter(x => x.avail === 'ok').map(x => x.h))}px`);
        if (speech) {
          await p.click('details[data-tgroup="form"] > summary'); await p.waitForTimeout(120);
          await p.click(cfgBtn('years', '112')); await p.waitForTimeout(250);
          const open2 = await p.$eval('details[data-tgroup="form"]', d => d.open);
          if (open2) f.push('收合的分組重繪後又展開');
          await p.screenshot({ path: path.join(shots, 'Q05-groups.png') });
        } else await p.screenshot({ path: path.join(shots, 'Q05-groups-nospeech.png') });
        await c.close();
      }
      return { ok: !f.length, detail: f.join('；') || det.join('；') };
    });

    /* ============================================================ Q06 */
    await step('Q06', '分組全選', '「全選」只加入該組可用題型、按鈕改為「清除」、焦點留在按鈕；清除後移除；清到沒有題型時提示並維持；無語音時聽力組全選只選配對；按鈕不在 summary 內', async () => {
      const f = [];
      const { c, p } = await open(base, phone(390, 844), { tag: 'Q06' });
      await goQuiz(p);
      const inSummary = await p.$$eval('[data-qa="tgroup-all"]', els => els.filter(e => e.closest('summary')).length);
      if (inSummary) f.push('全選按鈕在 summary 內');
      await p.click('[data-qa="tgroup-all"][data-g="form"]'); await p.waitForTimeout(250);
      let s = await state(p);
      const fb = await p.evaluate(() => ({ qa: document.activeElement.dataset.qa, g: document.activeElement.dataset.g, t: document.activeElement.textContent.trim() }));
      if (s.types.sort().join() !== ['cloze-typing', 'meaning-choice', 'pos-choice', 'spelling'].join() || fb.qa !== 'tgroup-all' || fb.g !== 'form' || fb.t !== '清除') f.push(`全選 ${s.types} 焦點 ${JSON.stringify(fb)}`);
      if ((s.cfg.types || []).slice().sort().join() !== s.types.join()) f.push('上次設定未更新');
      const note = await p.textContent('details[data-tgroup="form"] .qz-tgroup-note');
      if (!/已選 3/.test(note)) f.push('分組標題 ' + note);
      await p.click('[data-qa="tgroup-all"][data-g="form"]'); await p.waitForTimeout(250);
      s = await state(p);
      if (s.types.join() !== 'meaning-choice') f.push('清除後 ' + s.types);
      await p.click('[data-qa="tgroup-all"][data-g="meaning"]'); await p.waitForTimeout(250);
      await p.click('[data-qa="tgroup-all"][data-g="meaning"]'); await p.waitForTimeout(250);
      s = await state(p);
      const toast = await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
      if (s.types.length !== 7 || !/至少要選一種題型/.test(toast)) f.push(`只剩一組時清除 ${s.types.length} ${toast}`);
      await c.close();
      const { c: c2, p: p2 } = await open(base, phone(390, 844), { tag: 'Q06b' });
      await goQuiz(p2);
      await p2.click('[data-qa="tgroup-all"][data-g="listen"]'); await p2.waitForTimeout(250);
      const s2 = await state(p2);
      if (s2.types.sort().join() !== 'matching,meaning-choice') f.push('無語音聽力組全選 ' + s2.types);
      await c2.close();
      return { ok: !f.length, detail: f.join('；') || '拼寫與詞性全選 3 種→清除；字義與語境 7 種；清到 0 種時提示；無語音時聽力組只選配對' };
    });

    /* ============================================================ Q07 */
    await step('Q07', '題型說明', '「題型說明」對話框列出 13 種題型名稱、說明與目前狀態；Esc 關閉，焦點回到按鈕', async () => {
      const { c, p } = await open(base, phone(390, 844, { deviceScaleFactor: 2 }), { tag: 'Q07' });
      await goQuiz(p);
      await p.click('[data-qa="types-help"]'); await p.waitForSelector('.qz-th');
      const items = await p.$$eval('.qz-th-list > div', ds => ds.map(d => ({ dt: d.querySelector('dt').textContent, st: d.querySelector('.qz-th-st').textContent })));
      const groups = await p.$$eval('.qz-th-group', hs => hs.map(h => h.textContent));
      await p.screenshot({ path: path.join(shots, 'Q07-types-help.png') });
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      const gone = !(await p.$('.qz-th'));
      const focus = await p.evaluate(() => document.activeElement.dataset.qa);
      await c.close();
      const names = items.map(x => x.dt.replace(/^\d+\.\s*/, ''));
      const ok = items.length === 13 && TYPE_LABELS.every(l => names.includes(l)) && groups.join() === '字義與語境,拼寫與詞性,聽力與配對' && items.every(x => /：/.test(x.st)) && gone && focus === 'types-help';
      return { ok, detail: `${items.length} 種（${groups.join('、')}）；例：${items[5] && items[5].dt}「${items[5] && items[5].st}」；Esc 關閉 ${gone}、焦點 ${focus}` };
    });

    /* ============================================================ Q08 */
    await step('Q08', '手機浮動列', '320／390／430px：浮動列顯示題數、預估時間、時間限制與開始練習，在底部導覽列上方；完整面板留在頁尾不浮動；捲到頁尾時浮動列隱藏且不可操作，捲回再出現', async () => {
      const f = [], det = [];
      for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
        const { c, p } = await open(base, phone(w, h, { deviceScaleFactor: 2 }), { tag: 'Q08' });
        await goQuiz(p);
        const s = await state(p);
        const geo = await p.evaluate(() => {
          const d = document.querySelector('[data-qz-dock]').getBoundingClientRect(); const t = document.querySelector('.tabbar').getBoundingClientRect();
          const sum = document.querySelector('.qz-summary');
          return { top: Math.round(d.top), bottom: Math.round(d.bottom), h: Math.round(d.height), tabTop: Math.round(t.top), sumPos: getComputedStyle(sum).position, sumTop: Math.round(sum.getBoundingClientRect().top), vh: innerHeight };
        });
        if (!s.dock || s.dock.off || s.dock.inert || !/^題數\s*10 題$/.test(s.dock.size) || !/^約 \d+ 分/.test(s.dock.info) || !/不限時/.test(s.dock.info) || s.dock.start !== '開始練習') f.push(`${w} 內容 ${JSON.stringify(s.dock)}`);
        if (geo.bottom > geo.tabTop - 6 || geo.h > 62 || geo.sumPos !== 'relative' || geo.sumTop < geo.vh) f.push(`${w} 位置 ${JSON.stringify(geo)}`);
        if (w === 390) await p.screenshot({ path: path.join(shots, 'Q08-dock-390.png') });
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(450);
        const s2 = await state(p);
        const hit = await p.evaluate(() => { const d = document.querySelector('[data-qz-dock]'); const r = d.getBoundingClientRect(); const x = r.left + r.width - 30, y = r.top + r.height / 2; const el = document.elementFromPoint(x, y); return !!(el && d.contains(el)); });
        const panelOk = await p.evaluate(() => { const r = document.querySelector('.qz-summary [data-qa="start"]').getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(el && el.closest('[data-qa="start"]')); });
        if (!s2.dock.off || !s2.dock.inert || hit || !panelOk) f.push(`${w} 頁尾 off=${s2.dock.off} inert=${s2.dock.inert} 可點到浮動列=${hit} 面板按鈕可點=${panelOk}`);
        if (w === 390) await p.screenshot({ path: path.join(shots, 'Q08-bottom-390.png') });
        await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(450);
        const s3 = await state(p);
        if (s3.dock.off || s3.dock.inert) f.push(`${w} 捲回未出現`);
        det.push(`${w}px 浮動列高 ${geo.h}、距導覽列 ${geo.tabTop - geo.bottom}px`);
        await c.close();
      }
      return { ok: !f.length, detail: f.join('；') || det.join('；') };
    });

    /* ============================================================ Q09 */
    await step('Q09', '題數選單', '按浮動列「題數」開啟底部選單：焦點在目前題數、Esc 不變更且焦點回到按鈕；選 20 題立即套用（浮動列、題數按鈕、開始按鈕、上次設定）；自訂 0 題提示且不關閉、自訂 37 題套用', async () => {
      const f = [];
      const { c, p } = await open(base, phone(390, 844, { deviceScaleFactor: 2 }), { tag: 'Q09' });
      await goQuiz(p);
      await p.click('[data-qa="size-sheet"]'); await p.waitForSelector('.qz-sheet .qz-ss-grid'); await p.waitForTimeout(200);
      const g = await p.evaluate(() => { const m = document.querySelector('.qz-sheet .modal').getBoundingClientRect(); return { focus: document.activeElement.textContent.trim(), bottom: Math.round(m.bottom), vh: innerHeight, opts: [...document.querySelectorAll('.qz-ss-opt')].map(b => b.textContent.trim()) }; });
      if (g.focus !== '10 題' || g.bottom !== g.vh || g.opts.join() !== '5 題,10 題,15 題,20 題,30 題,50 題,100 題,自訂') f.push('開啟 ' + JSON.stringify(g));
      await p.screenshot({ path: path.join(shots, 'Q09-size-sheet.png') });
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      let s = await state(p);
      const f1 = await p.evaluate(() => document.activeElement.dataset.qa);
      if (s.dock.n !== '10' || f1 !== 'size-sheet' || await p.$('.qz-sheet')) f.push(`Esc 後 ${s.dock.n} 焦點 ${f1}`);
      await p.click('[data-qa="size-sheet"]'); await p.waitForSelector('.qz-sheet');
      await p.click('.qz-ss-opt[data-ss="20"]'); await p.waitForTimeout(250);
      s = await state(p);
      const f2 = await p.evaluate(() => document.activeElement.dataset.qa);
      if (await p.$('.qz-sheet') || s.dock.n !== '20' || s.size !== '20' || !/（20 題）/.test(s.sum.start) || s.cfg.size !== 20 || f2 !== 'size-sheet') f.push(`20 題 ${JSON.stringify({ n: s.dock.n, size: s.size, start: s.sum.start, cfg: s.cfg.size, f2 })}`);
      await p.click('[data-qa="size-sheet"]'); await p.waitForSelector('.qz-sheet');
      await p.click('[data-ss-more]'); await p.fill('[data-ss-input]', '0'); await p.click('[data-ss="custom"]'); await p.waitForTimeout(250);
      const still = !!(await p.$('.qz-sheet'));
      const toast = await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|'));
      if (!still || !/自訂題數請輸入 1～/.test(toast)) f.push(`自訂 0：${still} ${toast}`);
      await p.fill('[data-ss-input]', '37'); await p.press('[data-ss-input]', 'Enter'); await p.waitForTimeout(300);
      s = await state(p);
      const inp = await p.inputValue('[data-cfg-input="customSize"]');
      if (await p.$('.qz-sheet') || s.dock.n !== '37' || s.size !== 'custom' || inp !== '37' || s.cfg.customSize !== 37) f.push(`自訂 37 ${JSON.stringify({ n: s.dock.n, size: s.size, inp, cfg: s.cfg.customSize })}`);
      await c.close();
      return { ok: !f.length, detail: f.join('；') || '選單在畫面底部、焦點在「10 題」；Esc 不變；20 題、自訂 37 題（Enter）都立即套用；0 題提示' };
    });

    /* ============================================================ Q10 */
    await step('Q10', '開始', '浮動列「開始練習」與面板主按鈕相同：題數一致；考試模式顯示「開始考試」並以考試模式作答', async () => {
      const f = [];
      const { c, p } = await open(base, phone(390, 844), { tag: 'Q10' });
      await goQuiz(p);
      await p.click('[data-qa="size-sheet"]'); await p.waitForSelector('.qz-sheet'); await p.click('.qz-ss-opt[data-ss="15"]'); await p.waitForTimeout(250);
      await p.click('[data-qa="start-dock"]'); await p.waitForSelector('.qz-card', { timeout: 30000 }); await p.waitForTimeout(300);
      const d1 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1') || 'null'));
      if (!d1 || d1.questions.length !== 15 || d1.style !== 'practice') f.push(`練習 ${d1 && d1.questions.length} ${d1 && d1.style}`);
      await leaveQuiz(p);
      await goQuiz(p);
      await p.click(cfgBtn('style', 'exam')); await p.waitForTimeout(250);
      const s = await state(p);
      if (s.dock.start !== '開始考試' || !/^開始考試/.test(s.sum.start)) f.push(`考試按鈕 ${s.dock.start} / ${s.sum.start}`);
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);   // 點「考試模式」時捲到下方、看得見完整面板，浮動列會隱藏
      await p.click('[data-qa="start-dock"]');
      if (await p.$('.modal')) { await p.click('.modal-actions .btn.danger-solid'); }
      await p.waitForSelector('.qz-card', { timeout: 30000 }); await p.waitForTimeout(300);
      const d2 = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1') || 'null'));
      if (!d2 || d2.questions.length !== 15 || d2.style !== 'exam') f.push(`考試 ${d2 && d2.questions.length} ${d2 && d2.style}`);
      await leaveQuiz(p);
      await c.close();
      return { ok: !f.length, detail: f.join('；') || '練習 15 題、考試 15 題（考試模式）' };
    });

    /* ============================================================ Q11 */
    await step('Q11', '電腦版', '960／1280px：沒有浮動列；題數只有一組，在右側「本次測驗」開始按鈕上方；在右側改 50 題即時更新；視窗跨越 900px 時重繪，題數始終只有一組', async () => {
      const f = [], det = [];
      for (const w of [960, 1280]) {
        const { c, p } = await open(base, { viewport: { width: w, height: 900 } }, { tag: 'Q11' });
        await goQuiz(p);
        const s = await state(p);
        const pos = await p.evaluate(() => { const a = document.querySelector('.qz-summary .qz-size-field').getBoundingClientRect(); const b = document.querySelector('.qz-summary [data-qa="start"]').getBoundingClientRect(); return { sizeBottom: Math.round(a.bottom), startTop: Math.round(b.top) }; });
        if (s.dock || s.sizeFields !== 1 || s.sizeInSummary !== 1 || pos.sizeBottom > pos.startTop) f.push(`${w} ${JSON.stringify({ dock: !!s.dock, n: s.sizeFields, inSum: s.sizeInSummary, pos })}`);
        await p.click('.qz-summary [data-cfg="size"][data-v="50"]'); await p.waitForTimeout(250);
        const s2 = await state(p);
        if (!/^50\s*題$/.test(s2.sum.n) || !/（50 題）/.test(s2.sum.start)) f.push(`${w} 50 題 ${s2.sum.n} ${s2.sum.start}`);
        if (w === 1280) {
          await p.screenshot({ path: path.join(shots, 'Q11-desktop-1280.png') });
          await p.setViewportSize({ width: 820, height: 900 }); await p.waitForTimeout(400);
          const s3 = await state(p);
          if (!s3.dock || s3.sizeFields !== 1 || s3.sizeInSummary !== 0 || s3.dock.n !== '50') f.push(`縮到 820 ${JSON.stringify({ dock: !!s3.dock, n: s3.sizeFields, inSum: s3.sizeInSummary })}`);
          await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(400);
          const s4 = await state(p);
          if (s4.dock || s4.sizeFields !== 1 || s4.sizeInSummary !== 1) f.push('放大回 1280 ' + JSON.stringify({ dock: !!s4.dock, n: s4.sizeFields }));
          det.push('1280 → 820 → 1280 重繪後題數各只有一組');
        }
        det.push(`${w}px 題數在開始按鈕上方 ${pos.startTop - pos.sizeBottom}px`);
        await c.close();
      }
      return { ok: !f.length, detail: f.join('；') || det.join('；') };
    });

    /* ============================================================ Q12 */
    await step('Q12', '版面', '320／360／390／430／768／1280px × 淺色／深色 × 標準／特大字：無水平溢出；浮動列在畫面內、按鈕文字不溢出、題數與開始按鈕 ≥ 44px；更多範圍條件與題型分組標題不溢出', async () => {
      const f = [];
      let n = 0;
      for (const w of [320, 360, 390, 430, 768, 1280]) for (const scheme of ['light', 'dark']) for (const fsc of ['md', 'xl']) {
        const mob = w < 768;
        const { c, p } = await open(base, { viewport: { width: w, height: mob ? 740 : 1000 }, isMobile: mob, hasTouch: w < 900, colorScheme: scheme }, { tag: 'Q12', fontScale: fsc === 'md' ? null : fsc });
        await goQuiz(p);
        await openAdv(p);
        const m = await p.evaluate(() => {
          const bad = [];
          const over = el => el && el.scrollWidth > el.clientWidth + 1;
          const d = document.querySelector('[data-qz-dock]');
          if (document.documentElement.scrollWidth > innerWidth) bad.push('水平溢出 ' + document.documentElement.scrollWidth);
          if (d) {
            const r = d.getBoundingClientRect();
            if (r.left < 0 || r.right > innerWidth) bad.push('浮動列超出畫面');
            for (const sel of ['[data-qa="size-sheet"]', '[data-qa="start-dock"]']) { const b = d.querySelector(sel); if (over(b)) bad.push(sel + ' 溢出'); if (b.getBoundingClientRect().height < 44) bad.push(sel + ' 高 ' + b.getBoundingClientRect().height); }
            const t = document.querySelector('.tabbar');
            if (t && getComputedStyle(t).display !== 'none' && r.bottom > t.getBoundingClientRect().top) bad.push('浮動列被導覽列遮住');
          }
          document.querySelectorAll('.qz-tgroup > summary, .qz-adv > summary, .qz-type').forEach(el => { const r = el.getBoundingClientRect(); const pr = el.closest('.fc-sec').getBoundingClientRect(); if (r.right > pr.right + .5) bad.push('超出卡片 ' + el.className); });
          return bad;
        });
        n++;
        if (m.length) f.push(`${w} ${scheme} ${fsc}: ${[...new Set(m)].join('、')}`);
        if ((w === 320 && fsc === 'xl') || (w === 768 && scheme === 'light' && fsc === 'md')) await p.screenshot({ path: path.join(shots, `Q12-${w}-${scheme}-${fsc}.png`) });
        await c.close();
      }
      return { ok: !f.length, detail: f.join(' | ') || `${n} 種組合全部通過` };
    });

    /* ============================================================ Q13 */
    await step('Q13', '升級', '在 v8.4.1 設定測驗條件（113 學測、原題字義、5 題、考試模式）並作答一次後改開新版：IndexedDB 與 localStorage 逐筆相同；新版正確顯示這些條件（更多範圍條件自動展開、浮動列 5 題、開始考試）', async () => {
      const f = [];
      const { c, p } = await open(OLD, phone(390, 844), { tag: 'Q13' });
      await goQuiz(p, OLD);
      await p.click(cfgBtn('years', '113')); await p.waitForTimeout(200);
      await p.click(cfgBtn('kinds', 'original')); await p.waitForTimeout(200);
      await p.click(cfgBtn('size', '5')); await p.waitForTimeout(200);
      await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 30000 });
      for (let i = 0; i < 5; i++) {
        const d = await p.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.quiz.draft.v1')));
        const q = d.questions[d.cur];
        if (q.type === 'matching') break;
        await p.locator('.qz-card').focus();
        if (Number.isInteger(q.correctIndex)) await p.keyboard.press('abcd'[(q.correctIndex + i) % 4]); else await p.fill('#qz-input', q.correctAnswer);
        await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
        await p.click('[data-qz="next"]'); await p.waitForTimeout(80);
      }
      await p.waitForSelector('.qz-score', { timeout: 15000 }); await p.waitForTimeout(800);
      await p.goto(OLD + '#/quiz'); await p.waitForSelector('.qz-setup'); await p.click(cfgBtn('style', 'exam')); await p.waitForTimeout(300);
      /* 交卷後延遲寫入的草稿由舊版自己在開啟測驗頁時清除（qstore.loadDraft，v8.5.0 沒有修改）；比對前先讓舊版再開一次測驗頁 */
      await p.goto(OLD + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(500); await goQuiz(p, OLD);
      await p.goto(OLD + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.reload(); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(500);
      let before = await p.evaluate(dumpAll);
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(300);
      await goQuiz(p);
      const s = await state(p);
      await p.screenshot({ path: path.join(shots, 'Q13-upgraded.png') });
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(500);
      let after = await p.evaluate(dumpAll);
      await c.close();
      /* v8.6.0 起：學習單位對照（mapHash）與舊版不同時，新版依設計寫入的遷移標記與今天的分析快照先移除（tests/data-changes.cjs） */
      let stripped = [];
      if (DC.canonMapChanged(repo, OLD_REF)) [before, after, stripped] = DC.stripCanonUpgrade(before, after);
      const norm = x => JSON.stringify(x, (k, v) => (k === 'analyticsDay' ? undefined : v));
      const idbBefore = Object.fromEntries(Object.entries(before.idb).map(([k, v]) => [k, v.filter(([key]) => !/^analyticsDay/.test(String(key)))]));
      const idbAfter = Object.fromEntries(Object.entries(after.idb).map(([k, v]) => [k, v.filter(([key]) => !/^analyticsDay/.test(String(key)))]));
      const sameIdb = norm(idbBefore) === norm(idbAfter);
      const lsKeys = [...new Set([...Object.keys(before.ls), ...Object.keys(after.ls)])].filter(k => before.ls[k] !== after.ls[k]);
      if (!sameIdb) {
        const diffStores = Object.keys(idbAfter).filter(k => norm(idbBefore[k]) !== norm(idbAfter[k]));
        const keyDiff = diffStores.map(k => { const b = new Map(idbBefore[k].map(([kk, v]) => [String(kk), JSON.stringify(v)])), a = new Map(idbAfter[k].map(([kk, v]) => [String(kk), JSON.stringify(v)])); return `${k}: ${[...new Set([...a.keys(), ...b.keys()])].filter(x => a.get(x) !== b.get(x)).map(x => `${x}（${(b.get(x) || '').slice(0, 80)} → ${(a.get(x) || '').slice(0, 80)}）`).join('、')}`; });
        f.push('IndexedDB 不同：' + keyDiff.join('；'));
      }
      if (lsKeys.length) f.push('localStorage 不同：' + lsKeys.join('、'));
      if (!s.advOpen || s.advNote !== '已設定：字義範圍' || s.dock.n !== '5' || s.dock.start !== '開始考試' || !s.cfg.years.includes(113)) f.push(`新版顯示 ${JSON.stringify({ adv: s.advOpen, note: s.advNote, n: s.dock.n, start: s.dock.start })}`);
      const counts = Object.entries(after.idb).filter(([, v]) => v.length).map(([k, v]) => `${k} ${v.length}`).join('、');
      return { ok: !f.length, detail: f.join('；') || `IDB ${counts}；LS ${Object.keys(after.ls).length} 鍵逐筆相同${stripped.length ? `（學習單位對照更新，比對前排除：${stripped.join('、')}）` : ''}；新版：「${s.advNote}」、浮動列 ${s.dock.n} 題、${s.dock.start}` };
    });

    /* ============================================================ Q14 */
    await step('Q14', '一般', '測試期間沒有頁面錯誤，也沒有連到外部網址', async () => ({ ok: !errors.length && !external.length, detail: [...errors.slice(0, 5), ...external.slice(0, 5)].join(' | ') || '沒有錯誤、沒有外部連線' }));
  } finally {
    await browser.close();
    cleanOld();
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
    const fail = results.filter(r => !r.ok).length;
    console.log(`\n${results.length - fail}/${results.length} passed`);
    process.exit(fail ? 1 : 0);
  }
})();
