/* ==========================================================================
   v8.2.2 端對端測試：手機版自我測驗「本次測驗」摘要面板（三層緊湊排版）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-2-2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-2-2-out
   測試會在 repo 根目錄建立暫存資料夾 _old822/lab（origin/main 的網站：比對電腦版與單字卡頁面是否完全沒變、
   驗證舊版紀錄升級後保留；結束時刪除，已列在 .git/info/exclude 時不會被提交）。
   ONLY=N01,N05 只跑部分項目。截圖輸出到 <out>/shots。
   v8.5.0（測驗設定頁比照 Vocabulary 6000 Lab）：手機與平板的完整面板改為留在頁尾、不再浮動，浮動的只剩精簡列 .qz-dock。
   N01 改為捲到頁尾後量測（面板樣式與 v8.2.2 相同、不被導覽列遮住）；N04 的鍵盤 focus 改為檢查不在浮動列後方；
   N05、N06 的「距離導覽列／畫面下方」改量浮動列；N07 不再比較電腦版自我測驗（刻意改版，由 e2e-v8-5-0.js 檢查）；
   N09 的「反覆遺忘」在「更多範圍條件」裡，先展開。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-2-2-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD = `${origin}/_old822/lab/`;
const SITE_VERSION = (fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8').match(/version:\s*'([^']+)'/) || [])[1];

const PHONES = [[320, 568], [375, 667], [390, 844], [414, 896], [430, 932]];
const HEIGHT_MAX = 230;   // Howard 指定：約 200～230 CSS px（不含底部導覽列與安全區域）
const LS_DRAFT = 'gsatVocabLab.quiz.draft.v1';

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
  const old = path.join(repo, '_old822');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', 'origin/main', 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => { fs.rmSync(old, { recursive: true, force: true }); };
}

/* 在頁面內量測摘要面板：高度、2×2 格、按鈕、錯題本列、換行／溢出 */
function measurePanel() {
  const s = document.querySelector('.qz-summary');
  const R = el => el.getBoundingClientRect();
  const pr = R(s);
  const visible = el => el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
  const lines = el => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size; };
  const bad = [];
  const cells = [...s.querySelectorAll('.fc-sum-kv > div')].filter(visible);
  const cr = cells.map(c => R(c));
  s.querySelectorAll('.fc-sum-kv dt, .fc-sum-kv dd, .qi-title, .qi-desc, .fc-start-n').forEach(el => {
    if (!visible(el)) return;
    if (lines(el) > 1) bad.push('換行:' + el.textContent.trim());
    if (el.scrollWidth > el.clientWidth + 1) bad.push('溢出:' + el.textContent.trim());
  });
  const btn = s.querySelector('.fc-start');
  if (btn.scrollWidth > btn.clientWidth + 1) bad.push('按鈕溢出');
  const eb = s.querySelector('.qz-side-links .quick-item');
  if (eb.scrollWidth > eb.clientWidth + 1) bad.push('錯題本列溢出');
  s.querySelectorAll('*').forEach(el => { if (!visible(el)) return; const x = R(el); if (x.width && (x.right > pr.right + .5 || x.left < pr.left - .5)) bad.push('超出面板:' + (el.className.baseVal !== undefined ? el.className.baseVal : el.className)); });
  const tab = document.querySelector('.tabbar');
  const tr = tab && visible(tab) ? R(tab) : null;
  const cs = getComputedStyle(s);
  const ebT = eb.querySelector('.qi-title'), ebD = eb.querySelector('.qi-desc');
  return {
    height: Math.round(pr.height), top: Math.round(pr.top), bottom: Math.round(pr.bottom), left: pr.left, right: pr.right,
    padTop: cs.paddingTop, padLeft: cs.paddingLeft, position: cs.position,
    cellLabels: cells.map(c => c.querySelector('dt').textContent), cellValues: cells.map(c => c.querySelector('dd').textContent),
    cellW: cr.map(x => Math.round(x.width)), cellH: cr.map(x => Math.round(x.height)),
    cellCols: [...new Set(cr.map(x => Math.round(x.left)))].length, cellRows: [...new Set(cr.map(x => Math.round(x.top)))].length,
    gapX: cr.length > 1 ? Math.round(cr[1].left - cr[0].right) : null, gapY: cr.length > 2 ? Math.round(cr[2].top - cr[0].bottom) : null,
    dtFont: parseFloat(getComputedStyle(cells[0].querySelector('dt')).fontSize), ddFont: parseFloat(getComputedStyle(cells[0].querySelector('dd')).fontSize),
    ddWeight: Number(getComputedStyle(cells[0].querySelector('dd')).fontWeight),
    cellBorder: getComputedStyle(cells[0]).borderTopWidth, cellShadow: getComputedStyle(cells[0]).boxShadow, cellBg: getComputedStyle(cells[0]).backgroundColor, panelBg: cs.backgroundColor,
    btnH: Math.round(R(btn).height), btnW: Math.round(R(btn).width), innerW: Math.round(pr.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth)),
    btnText: btn.textContent.trim(), btnIcon: !!btn.querySelector('svg use[href="#i-target"]'), btnBg: getComputedStyle(btn).backgroundColor,
    ebH: Math.round(R(eb).height), ebLines: lines(ebT) + lines(ebD), ebSameRow: Math.abs((R(ebT).top + R(ebT).bottom) / 2 - (R(ebD).top + R(ebD).bottom) / 2) < 3,
    ebTitleLeft: R(ebT).left < R(ebD).left, ebIcon: !!eb.querySelector('.qi-icon svg use[href="#i-book"]'), ebChev: visible(eb.querySelector('.qz-eb-chev')),
    ebText: ebD.textContent, ebHref: eb.getAttribute('href'), oldCard: getComputedStyle(eb).borderTopWidth !== '0px',
    tabTop: tr ? Math.round(tr.top) : null, vh: innerHeight, docW: document.documentElement.scrollWidth, vw: innerWidth, bad: [...new Set(bad)],
  };
}

(async () => {
  const cleanup = prepareOld();
  const browser = await chromium.launch();
  const errors = [], external = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u)) external.push(`${tag} ${u}`); });
  }
  const phone = (w, h, extra = {}) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, ...extra });
  async function open(site, ctxOpts, { tag = 'm', fontScale = null, safeBottom = 0 } = {}) {
    const c = await browser.newContext(ctxOpts);
    await c.addInitScript(noSpeechInit);
    const p = await c.newPage(); watch(p, tag);
    if (safeBottom) { const s = await c.newCDPSession(p); await s.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: safeBottom, left: 0, right: 0 } }); }
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats', { timeout: 20000 });
    if (fontScale) {
      await p.evaluate(k => { const key = 'gsatVocabLab.settings.v1'; const s = JSON.parse(localStorage.getItem(key) || '{}'); s.fontScale = k; localStorage.setItem(key, JSON.stringify(s)); }, fontScale);
      await p.reload(); await p.waitForSelector('.home-stats, .stats');
    }
    return { c, p };
  }
  async function goQuiz(p, site = base) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/quiz'); await p.waitForSelector('.qz-summary [data-qa="start"]', { timeout: 20000 });
    await p.waitForTimeout(400);
  }
  const cfgBtn = (g, v) => `.qz-setup [data-cfg="${g}"][data-v="${v}"]`;
  const val = (p, k) => p.textContent(`.qz-summary [data-k="${k}"]`);
  /* v8.5.0：完整面板在頁尾，量測前先捲到最下方；浮動列的位置另外量測 */
  async function toPanel(p) { await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(350); }
  const dockBox = p => p.evaluate(() => { const d = document.querySelector('[data-qz-dock]'); if (!d) return null; const r = d.getBoundingClientRect(); const t = document.querySelector('.tabbar'); const tr = t && getComputedStyle(t).display !== 'none' ? t.getBoundingClientRect() : null; return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), pos: getComputedStyle(d).position, tabTop: tr ? Math.round(tr.top) : null, vh: innerHeight }; });
  async function openAdv(p) { if (!(await p.$eval('.qz-setup details.qz-adv', d => d.open))) await p.click('.qz-setup details.qz-adv > summary'); }
  const heights = [];

  /* ============================================================ N01 */
  await step('N01', '手機版排版', '320／375／390／414／430px × 淺色／深色：面板 ≤230px、2×2 等寬等高資訊格、44px 全寬主按鈕、單行錯題本入口；v8.5.0 起面板留在頁尾（捲到底時在導覽列上方，不被遮住）、浮動精簡列固定在導覽列上方；無換行／截斷／溢出', async () => {
    const fails = [];
    for (const scheme of ['light', 'dark']) for (const [w, h] of PHONES) {
      const { c, p } = await open(base, phone(w, h, { colorScheme: scheme, deviceScaleFactor: 2 }), { tag: `N01-${w}` });
      await goQuiz(p);
      const dk = await dockBox(p);
      await toPanel(p);
      const m = await p.evaluate(measurePanel);
      heights.push({ scheme, w, h, height: m.height });
      const f = [];
      if (m.height > HEIGHT_MAX) f.push(`高度 ${m.height}`);
      if (m.position !== 'relative') f.push('面板位置 ' + m.position);
      if (!dk || dk.pos !== 'fixed' || dk.tabTop === null || dk.bottom > dk.tabTop) f.push('浮動列 ' + JSON.stringify(dk));
      if (m.cellLabels.join() !== '範圍內字義,可用題數,預估時間,時間限制') f.push('資訊格 ' + m.cellLabels.join());
      if (m.cellCols !== 2 || m.cellRows !== 2) f.push(`格線 ${m.cellCols}×${m.cellRows}`);
      if (new Set(m.cellW).size !== 1 || new Set(m.cellH).size !== 1) f.push(`格子不等大 ${m.cellW}/${m.cellH}`);
      if (m.gapX < 6 || m.gapX > 8 || m.gapY < 6 || m.gapY > 8) f.push(`間距 ${m.gapX}/${m.gapY}`);
      if (m.dtFont < 11 || m.dtFont > 12) f.push(`標題字 ${m.dtFont}`);
      if (m.ddFont < 16 || m.ddFont > 18 || m.ddWeight < 600) f.push(`數值字 ${m.ddFont}/${m.ddWeight}`);
      if (m.cellBorder !== '0px' || m.cellShadow !== 'none' || m.cellBg === m.panelBg) f.push('資訊格外觀');
      if (m.padTop !== '12px' || m.padLeft !== '12px') f.push(`padding ${m.padTop}/${m.padLeft}`);
      if (m.btnH !== 44 || Math.abs(m.btnW - m.innerW) > 1) f.push(`按鈕 ${m.btnW}×${m.btnH}（內寬 ${m.innerW}）`);
      if (!/^開始練習（10 題）$/.test(m.btnText) || !m.btnIcon) f.push('按鈕文字 ' + m.btnText);
      if (m.ebH < 40 || m.ebH > 44 || m.ebLines !== 2 || !m.ebSameRow || !m.ebTitleLeft || !m.ebIcon || !m.ebChev || m.oldCard) f.push(`錯題本列 h${m.ebH} 行${m.ebLines}`);
      if (m.ebHref !== '#/my?tab=errors') f.push('錯題本連結');
      if (m.tabTop === null || m.bottom > m.tabTop) f.push(`被導覽列遮住 ${m.bottom}/${m.tabTop}`);
      if (m.docW > m.vw) f.push('水平溢出');
      if (m.bad.length) f.push(m.bad.join('、'));
      if (f.length) fails.push(`${scheme} ${w}: ${f.join('；')}`);
      await p.screenshot({ path: path.join(shots, `after-${scheme}-${w}.png`) });
      await c.close();
    }
    return { ok: !fails.length, detail: fails.length ? fails.join(' | ') : '面板高度 ' + [...new Set(heights.map(x => x.height))].join('／') + 'px' };
  });

  /* ============================================================ N02 */
  await step('N02', '手機版排版', '字體大小（小／標準／大／特大）× 320／360／375／430px，填入最長的實際字串（15,934 題、約 100 分、整份 60 分鐘、待加強 2,616 個字義、200 題）：不換行、不截斷、不溢出', async () => {
    const fails = [], hs = {};
    for (const fs_ of ['sm', 'md', 'lg', 'xl']) for (const w of [320, 360, 375, 430]) {
      const { c, p } = await open(base, phone(w, 740), { tag: `N02-${w}`, fontScale: fs_ });
      await goQuiz(p);
      await p.evaluate(() => {
        const s = document.querySelector('.qz-summary'); const set = (sel, t) => { const el = s.querySelector(sel); if (el) el.textContent = t; };
        set('[data-k="senses"]', '2,616'); set('[data-k="available"]', '15,934'); set('[data-k="est"]', '約 100 分'); set('dd.sm', '整份 60 分鐘');
        set('.qz-side-links .qi-desc', '待加強 2,616 個字義'); set('.fc-start-n', '（200 題）');
      });
      const m = await p.evaluate(measurePanel);
      hs[fs_] = Math.max(hs[fs_] || 0, m.height);
      if (m.bad.length || m.docW > m.vw) fails.push(`${fs_} ${w}: ${m.bad.join('、')}`);
      if (fs_ === 'xl' && w === 320) await p.screenshot({ path: path.join(shots, 'stress-xl-320.png') });
      await c.close();
    }
    return { ok: !fails.length, detail: (fails.join(' | ') || '全部通過') + '；最高面板高度 ' + Object.entries(hs).map(([k, v]) => `${k} ${v}px`).join('、') };
  });

  /* ============================================================ N03 */
  await step('N03', '即時更新', '數值與按鈕文字依測驗設定即時更新（題數、自訂題數、時間限制、作答模式、年度範圍），不是寫死', async () => {
    const { c, p } = await open(base, phone(390, 844), { tag: 'N03' });
    await goQuiz(p);
    const f = [];
    const s0 = await val(p, 'senses'), a0 = await val(p, 'available');
    await p.click(cfgBtn('size', '20')); await p.waitForTimeout(250);
    if (!/（20 題）/.test(await p.textContent('.qz-summary [data-qa="start"]'))) f.push('題數 20 未更新');
    const e20 = await val(p, 'est');
    await p.click(cfgBtn('size', 'custom')); await p.fill('[data-cfg-input="customSize"]', '37'); await p.waitForTimeout(800);
    if (!/（37 題）/.test(await p.textContent('.qz-summary [data-qa="start"]'))) f.push('自訂題數未更新按鈕');
    if ((await val(p, 'est')) === e20) f.push('預估時間未更新');
    await p.click(cfgBtn('timing', 'per')); await p.waitForTimeout(250);
    const t1 = await p.textContent('.qz-summary dd.sm');
    if (!/^每題 \d+ 秒$/.test(t1)) f.push('時間限制 ' + t1);
    await p.click(cfgBtn('timing', 'whole')); await p.waitForTimeout(250);
    const t2 = await p.textContent('.qz-summary dd.sm');
    if (!/^整份 \d+ 分鐘$/.test(t2)) f.push('時間限制 ' + t2);
    await p.click(cfgBtn('style', 'exam')); await p.waitForTimeout(250);
    if (!/^開始考試/.test((await p.textContent('.qz-summary [data-qa="start"]')).trim())) f.push('考試模式按鈕文字');
    const yb = await p.$$eval('.qz-setup [data-cfg="years"]', els => els.map(e => e.dataset.v));
    await p.click(cfgBtn('years', yb[0])); await p.waitForTimeout(400);
    const s1 = await val(p, 'senses'), a1 = await val(p, 'available');
    if (s1 === s0 || a1 === a0) f.push(`年度範圍未更新 ${s0}→${s1}、${a0}→${a1}`);
    const m = await p.evaluate(measurePanel);
    if (m.bad.length) f.push(m.bad.join('、'));
    await p.screenshot({ path: path.join(shots, 'dynamic-390.png') });
    await c.close();
    return { ok: !f.length, detail: f.join('；') || `範圍內字義 ${s0}→${s1}；可用題數 ${a0}→${a1}；時間限制 ${t1}／${t2}` };
  });

  /* ============================================================ N04 */
  await step('N04', '捲動與操作', '捲到底時最後的設定完整顯示在面板上方；13 種題型逐一捲到可見處都沒有被面板遮住，點選可切換；鍵盤 focus 會停在面板上方', async () => {
    const fails = [];
    for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) {
      const { c, p } = await open(base, phone(w, h), { tag: `N04-${w}`, safeBottom: 34 });
      await goQuiz(p);
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300);
      const end = await p.evaluate(() => {
        const main = document.querySelector('.qz-setup .fc-setup-main'); const secs = main.querySelectorAll('.fc-sec');
        const last = secs[secs.length - 1]; const lr = last.getBoundingClientRect(); const pr = document.querySelector('.qz-summary').getBoundingClientRect();
        return { lastBottom: Math.round(lr.bottom), panelTop: Math.round(pr.top) };
      });
      if (end.lastBottom > end.panelTop) fails.push(`${w}: 捲到底最後一區被遮 ${end.lastBottom}>${end.panelTop}`);
      if (w === 390) await p.screenshot({ path: path.join(shots, 'scroll-bottom-390.png') });
      const types = await p.$$eval('.qz-setup [data-cfg="types"]', els => els.map(e => e.dataset.v));
      if (types.length !== 13) fails.push(`${w}: 題型數 ${types.length}`);
      for (const t of types) {
        const el = p.locator(cfgBtn('types', t));
        if ((await el.getAttribute('aria-disabled')) === 'true') continue;
        // 只往下捲到剛好出現在畫面底部（最容易被面板擋住的位置）
        await el.evaluate(e => e.scrollIntoView({ block: 'end' }));
        await p.waitForTimeout(60);
        const covered = await el.evaluate(e => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 14); const hit = document.elementFromPoint(x, y); return !(hit && e.contains(hit)); });
        if (covered) fails.push(`${w}: ${t} 被面板遮住`);
        const before = await el.getAttribute('aria-checked');
        await el.click(); await p.waitForTimeout(120);
        const after = await p.locator(cfgBtn('types', t)).getAttribute('aria-checked');
        if (before === 'false' && after !== 'true') fails.push(`${w}: ${t} 點選無效`);   // 已選取的題型再點會取消（只剩一種時維持選取）
      }
      // 鍵盤 focus：Tab 到最後一個題型後，元素不應在面板後方
      await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });   // 上面點過的題型仍是焦點，先移開
      const lastType = types[types.length - 1];
      await p.locator(cfgBtn('types', lastType)).focus();
      await p.waitForTimeout(150);
      const fr = await p.locator(cfgBtn('types', lastType)).evaluate(e => { const r = e.getBoundingClientRect(); const d = document.querySelector('[data-qz-dock]'); return { b: Math.round(r.bottom), t: Math.round(r.top), p: Math.round((d || document.querySelector('.qz-summary')).getBoundingClientRect().top) }; });
      if (fr.b > fr.p) fails.push(`${w}: focus 後題型在浮動列後方 ${fr.b}>${fr.p}`);   // v8.5.0：浮動的是精簡列
      await c.close();
    }
    return { ok: !fails.length, detail: fails.join(' | ') || '320／390／430px（含 34px 底部安全區域）全部通過' };
  });

  /* ============================================================ N05 */
  await step('N05', '安全區域與 PWA', '模擬 iPhone 底部安全區域 34px（主畫面 App／Safari）：浮動精簡列在導覽列上方約 8px（v8.5.0 起浮動的是精簡列；與修改前面板的距離相同），捲到底時完整面板不被導覽列遮住，導覽列含安全區域；網站沒有 display-mode 專屬排版，PWA 與瀏覽器版排版相同', async () => {
    const f = [];
    for (const [w, h] of [[375, 667], [390, 844], [430, 932]]) {
      const { c, p } = await open(base, phone(w, h, { deviceScaleFactor: 2 }), { tag: `N05-${w}`, safeBottom: 34 });
      await goQuiz(p);
      const dk = await dockBox(p);
      await toPanel(p);
      const m = await p.evaluate(measurePanel);
      const tb = await p.evaluate(() => { const t = document.querySelector('.tabbar'); const r = t.getBoundingClientRect(); return { h: Math.round(r.height), bottom: Math.round(r.bottom), pb: getComputedStyle(t).paddingBottom }; });
      if (tb.pb !== '34px' || tb.bottom !== h) f.push(`${w}: 導覽列 ${JSON.stringify(tb)}`);
      if (!dk || dk.tabTop - dk.bottom < 6 || dk.tabTop - dk.bottom > 8) f.push(`${w}: 浮動列與導覽列距離 ${dk && dk.tabTop - dk.bottom}`);   // 與修改前面板相同：導覽列上緣 1px 框線＋8px
      if (m.bottom > m.tabTop) f.push(`${w}: 捲到底時面板被導覽列遮住 ${m.bottom}>${m.tabTop}`);
      if (m.height > HEIGHT_MAX || m.bad.length) f.push(`${w}: ${m.height} ${m.bad.join('、')}`);
      if (w === 390) await p.screenshot({ path: path.join(shots, 'safe-area-390.png') });
      await c.close();
    }
    const css = fs.readdirSync(path.join(labDir, 'css')).map(x => fs.readFileSync(path.join(labDir, 'css', x), 'utf8')).join('\n');
    if (/display-mode/.test(css)) f.push('CSS 有 display-mode 規則，需另外檢查');
    return { ok: !f.length, detail: f.join('；') || '375／390／430px 通過' };
  });

  /* ============================================================ N06 */
  await step('N06', '平板', '平板直向（768／820px，沒有底部導覽列）也使用三層排版、無溢出；v8.5.0 起面板留在頁尾，浮動精簡列固定在畫面下方 12px、在側邊圖示列右側', async () => {
    const f = [];
    for (const [w, h] of [[768, 1024], [820, 1180]]) {
      const { c, p } = await open(base, { viewport: { width: w, height: h }, hasTouch: true }, { tag: `N06-${w}` });
      await goQuiz(p);
      const dk = await dockBox(p);
      const rail = await p.evaluate(() => Math.round(document.querySelector('.sidebar').getBoundingClientRect().right));
      await toPanel(p);
      const m = await p.evaluate(measurePanel);
      if (m.cellCols !== 2 || m.cellRows !== 2 || m.btnH !== 44 || m.height > HEIGHT_MAX || m.bad.length || m.docW > m.vw) f.push(`${w}: ${JSON.stringify({ h: m.height, cols: m.cellCols, bad: m.bad })}`);
      if (m.position !== 'relative' || m.bottom > m.vh) f.push(`${w}: 面板 ${m.position} ${m.bottom}/${m.vh}`);
      if (!dk || dk.vh - dk.bottom !== 12 || dk.left < rail || dk.right > w) f.push(`${w}: 浮動列 ${JSON.stringify(dk)}（側邊欄右緣 ${rail}）`);
      if (w === 820) await p.screenshot({ path: path.join(shots, 'tablet-820.png') });
      await c.close();
    }
    return { ok: !f.length, detail: f.join('；') || '768／820px 通過' };
  });

  /* ============================================================ N07 */
  await step('N07', '不受影響', '單字卡設定頁（手機／電腦）和 origin/main 逐像素相同（頁尾版本號除外；v8.3.0 起數字一律換成 0 後比較；v8.4.0 起不比較手機底部導覽的圖示與文字；v8.5.0 起電腦版自我測驗刻意改版，不再比較，改由 e2e-v8-5-0.js 檢查）', async () => {
    const cases = [
      ['flashcards-375', '#/flashcards', '.fc-summary [data-fc="start"]', { width: 375, height: 667 }, 'light'],
      ['flashcards-320-dark', '#/flashcards', '.fc-summary [data-fc="start"]', { width: 320, height: 568 }, 'dark'],
      ['flashcards-1280', '#/flashcards', '.fc-summary [data-fc="start"]', { width: 1280, height: 900 }, 'light'],
    ];
    const diff = [];
    for (const [name, hash, sel, vp, scheme] of cases) {
      const bufs = [];
      for (const site of [OLD, base]) {
        const mob = vp.width < 768;
        const { c, p } = await open(site, { viewport: vp, isMobile: mob, hasTouch: mob, colorScheme: scheme }, { tag: 'N07' });
        await p.goto(site + hash); await p.waitForSelector(sel, { timeout: 20000 }); await p.waitForTimeout(800);
        await p.evaluate(() => document.querySelectorAll('#site-footer, .net-pill, .pwa-update, .toast-stack').forEach(e => e.remove()));
        /* v8.4.0：手機底部導覽第 5 格由「單字本」改為「測驗」（刻意的修改，由 e2e-v8-4-0.js D07 檢查）；比較時隱藏底部導覽的圖示與文字，位置與高度照常比較 */
        await p.evaluate(() => { const t = document.getElementById('tab-nav'); if (t) t.style.visibility = 'hidden'; });
        /* v8.3.0：跨年度相同義項合併後字義數、可用題數等數字會改變；比較版面時兩個版本的數字都換成 0（只比較排版，數字另有測試） */
        await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (/\d/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/\d[\d,]*/g, '0'); });
        bufs.push(await p.screenshot({ fullPage: true }));
        await c.close();
      }
      if (!bufs[0].equals(bufs[1])) { diff.push(name); fs.writeFileSync(path.join(shots, `diff-${name}-old.png`), bufs[0]); fs.writeFileSync(path.join(shots, `diff-${name}-new.png`), bufs[1]); }
    }
    return { ok: !diff.length, detail: diff.length ? '不同：' + diff.join('、') : `${cases.length} 個畫面完全相同` };
  });

  /* ============================================================ N08 */
  await step('N08', '升級保留紀錄', '在舊版（origin/main）手機版作答 10 題（全部故意答錯），同一網域改開新版：IndexedDB 筆數與 localStorage 鍵完整保留；錯題本列「待加強 N 個字義」與錯題本頁一致，點擊正確導覽到錯題本', async () => {
    const c = await browser.newContext(phone(390, 844, { deviceScaleFactor: 2 }));
    await c.addInitScript(noSpeechInit);
    const p = await c.newPage(); watch(p, 'N08');
    // 同一個 context 先在舊版寫入，再開新版（不同 context 不共用儲存）
    await p.goto(OLD + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(OLD + '#/quiz'); await p.waitForSelector('.qz-summary [data-qa="start"]');
    await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 30000 });
    for (let i = 0; i < 10; i++) {
      const d = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), LS_DRAFT);
      const q = d.questions[d.cur];
      if (Number.isInteger(q.correctIndex) && q.options && q.options.length === 4) { await p.locator('.qz-card').focus(); await p.keyboard.press('abcd'[(q.correctIndex + 1) % 4]); }
      else await p.fill('#qz-input', 'zzqx');
      await p.click('[data-qz="check"]'); await p.waitForSelector('.qz-feedback');
      await p.click('[data-qz="next"]'); await p.waitForTimeout(60);
    }
    await p.waitForSelector('.qz-score', { timeout: 20000 });
    const snap = () => p.evaluate(() => new Promise((res, rej) => {
      const r = indexedDB.open('gsat-vocabulary-lab');
      r.onsuccess = () => {
        const db = r.result; const names = [...db.objectStoreNames]; const counts = {}; let left = names.length;
        /* v8.3.0：跨年度義項整合的完成標記與整合前備份（meta 鍵 canonicalMigration*）是新版新增的版本標記，不算在筆數比較內 */
        names.forEach(n => { const q = n === 'meta' ? db.transaction(n, 'readonly').objectStore(n).getAllKeys() : db.transaction(n, 'readonly').objectStore(n).count(); q.onsuccess = () => { counts[n] = n === 'meta' ? q.result.filter(k => !/^canonicalMigration/.test(String(k))).length : q.result; if (!--left) { db.close(); res({ counts, ls: Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.')).sort(), version: db.version }); } }; });
      };
      r.onerror = () => rej(r.error);
    }));
    const before = await snap();
    await goQuiz(p, base);
    const after = await snap();
    const f = [];
    for (const [k, n] of Object.entries(before.counts)) if (after.counts[k] !== n) f.push(`${k} ${n}→${after.counts[k]}`);
    for (const k of before.ls) if (!after.ls.includes(k)) f.push('LS 遺失 ' + k);
    if (after.version !== before.version) f.push(`IDB 版本 ${before.version}→${after.version}`);
    const m = await p.evaluate(measurePanel);
    const nb = Number((m.ebText.match(/待加強 ([\d,]+) 個字義/) || [])[1].replace(/,/g, ''));
    await p.screenshot({ path: path.join(shots, 'errors-after-upgrade-390.png') });
    await p.click('.qz-summary .qz-side-links .quick-item');
    await p.waitForFunction(() => location.hash.startsWith('#/my') && document.querySelector('[data-eb-status="open"] .n'), null, { timeout: 15000 });
    const open_ = Number((await p.textContent('[data-eb-status="open"] .n')).replace(/,/g, ''));
    if (!(nb > 0) || nb !== open_) f.push(`錯題本數量 ${nb} vs 錯題本頁 ${open_}`);
    await c.close();
    return { ok: !f.length, detail: f.join('；') || `IDB ${Object.entries(after.counts).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join('、')}；LS ${after.ls.length} 鍵；待加強 ${nb} = 錯題本頁 ${open_}` };
  });

  /* ============================================================ N09 */
  await step('N09', '開始與空狀態', '手機版按「開始練習」可進入作答；沒有符合條件的題目時按鈕停用、提示文字完整顯示且不溢出', async () => {
    const { c, p } = await open(base, phone(375, 667, { deviceScaleFactor: 2 }), { tag: 'N09' });
    await goQuiz(p);
    const f = [];
    await openAdv(p);   // v8.5.0：個人紀錄在「更多範圍條件」裡
    await p.click(cfgBtn('personal', 'leech')); await p.waitForTimeout(400);   // 新使用者沒有反覆遺忘的字義 → 0 題
    const dis = await p.locator('.qz-summary [data-qa="start"]').isDisabled();
    const note = await p.locator('.qz-summary .fc-sum-note').last().isVisible();
    const m = await p.evaluate(measurePanel);
    if (!dis || !note) f.push(`空狀態 disabled=${dis} note=${note}`);
    if (m.bad.length || m.docW > m.vw) f.push(m.bad.join('、'));
    await p.screenshot({ path: path.join(shots, 'empty-375.png') });
    await p.click(cfgBtn('personal', 'leech')); await p.waitForTimeout(400);
    await p.click('.qz-summary [data-qa="start"]'); await p.waitForSelector('.qz-card', { timeout: 30000 });
    await c.close();
    return { ok: !f.length, detail: f.join('；') || `空狀態面板 ${m.height}px；開始練習正常` };
  });

  /* ============================================================ N10 */
  await step('N10', 'Service Worker', `Service Worker 快取名稱含 ${SITE_VERSION}、離線清單通過驗證，安裝後可離線重新開啟自我測驗頁`, async () => {
    const c = await browser.newContext(phone(390, 844));
    const p = await c.newPage(); watch(p, 'N10');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(() => navigator.serviceWorker.ready);
    let keys = [];
    for (let i = 0; i < 120; i++) {
      keys = await p.evaluate(() => caches.keys());
      const ok = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && r.active.state === 'activated'); });
      if (ok && keys.some(k => k.startsWith('gsat-vocab-lab-'))) break;
      await p.waitForTimeout(500);
    }
    const name = keys.find(k => k.startsWith('gsat-vocab-lab-')) || '';
    await p.waitForTimeout(1500);
    await c.setOffline(true);
    await p.goto(base + '#/quiz'); await p.reload();
    const ok2 = await p.waitForSelector('.qz-summary [data-qa="start"]', { timeout: 20000 }).then(() => true).catch(() => false);
    const m = ok2 ? await p.evaluate(measurePanel) : null;
    await c.close();
    const okName = name.startsWith(`gsat-vocab-lab-${SITE_VERSION}-`);
    return { ok: okName && ok2 && m && m.height <= HEIGHT_MAX, detail: `快取 ${name}；離線開啟 ${ok2 ? '成功' : '失敗'}${m ? `，面板 ${m.height}px` : ''}` };
  });

  /* ------------------------------------------------------------ */
  await step('N11', '一般', '測試期間沒有頁面錯誤，也沒有連到外部網址', async () => {
    return { ok: !errors.length && !external.length, detail: [...errors, ...external].slice(0, 5).join(' | ') || '無' };
  });

  await browser.close();
  cleanup();
  fs.writeFileSync(path.join(out, 'v8-2-2-e2e-results.json'), JSON.stringify({ version: SITE_VERSION, heights, results }, null, 2));
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
