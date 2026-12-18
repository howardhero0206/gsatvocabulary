/* ==========================================================================
   Phase 2.1 端對端測試：介面文字（妳）、開發者署名、關於本站、Metadata、升級保留學習紀錄
   需求：Node.js 18+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase2-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase2-1-test-output [舊版網址]
   「舊版網址」為選用：同一個網域下的 Phase 2 網站（例如 http://localhost:8000/old/lab/），
   用來驗證從 Phase 2 升級後學習紀錄完整保留；沒有提供時略過該項並在結果中註明。
   預期值一律由 lexicon.json、manifest.json 與 lab/js/site.js 原始檔獨立讀取，不使用網站程式碼。
   測試在全新的瀏覽器設定檔中執行，不會影響平常使用的瀏覽器。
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
/* v8.3.0：跨年度相同義項合併為學習單位（data/canonical-senses.json）；字義與例句的顯示數字依學習單位計算，原始字義仍全部保留 */
const canonPath = path.join(dataDir, 'canonical-senses.json');
const CANON = fs.existsSync(canonPath) ? JSON.parse(fs.readFileSync(canonPath, 'utf8')) : null;
const siteSrc = fs.readFileSync(path.join(labDir, 'js', 'site.js'), 'utf8');
const field = k => { const m = siteSrc.match(new RegExp(`${k}:\\s*(['"])(.*?)\\1`)); return m ? m[2] : null; };
const CREDIT = { lead: 'Designed & Developed by', author: 'Howard Chang', school: "Kaohsiung Girls' Senior High School", motto: 'Every word brings you one step closer.' };
const VERSION = field('version');

const results = [];
function rec(id, area, name, ok, detail) {
  results.push({ id, area, name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : '');
}
async function step(id, area, name, fn) {
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { rec(id, area, name, false, 'exception: ' + (e && e.message ? e.message.split('\n')[0] : e)); }
}
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/* 在頁面中計算可見文字出現次數（排除指定容器） */
async function visibleCounts(page, excludeSel) {
  return page.evaluate(([C, ex]) => {
    const targets = { lead: C.lead, author: C.author, school: C.school, motto: C.motto };
    const res = { lead: 0, author: 0, school: 0, motto: 0 };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const el = n.parentElement;
      if (!el || (ex && el.closest(ex))) continue;
      if (el.closest('script,style,noscript,template')) continue;
      const vis = el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !!el.offsetParent;
      if (!vis) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      for (const k of Object.keys(targets)) if (n.nodeValue.includes(targets[k])) res[k]++;
    }
    return res;
  }, [CREDIT, excludeSel || null]);
}

/* 介面文字（排除字庫內容：詞條、字義、例句都在 [data-eid] 內；上次瀏覽的英文單字另外排除） */
async function uiText(page) {
  return page.evaluate(() => {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('[data-eid], .resume-word, script, style, svg').forEach(x => x.remove());
    return clone.textContent + ' ' + [...document.querySelectorAll('[title],[aria-label],[placeholder]')]
      .filter(x => !x.closest('[data-eid]'))
      .map(x => [x.getAttribute('title'), x.getAttribute('aria-label'), x.getAttribute('placeholder')].filter(Boolean).join(' ')).join(' ')
      + ' ' + document.title;
  });
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
  }
  async function open(ctxOpts, hash, sel, theme) {
    const c = await browser.newContext(ctxOpts);
    if (theme) await c.addInitScript(t => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: t })); }, theme);
    const p = await c.newPage(); watch(p, JSON.stringify(ctxOpts.viewport || 'device') + hash);
    await p.goto(base + hash); await p.waitForSelector(sel || '.view', { timeout: 20000 }); await p.waitForTimeout(250);
    return { c, p };
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  const TAB = { viewport: { width: 820, height: 1180 }, hasTouch: true };
  const PHONE = { ...devices['iPhone 13'] };

  /* ============================ 1. 介面文字：妳 ============================ */
  await step('P01', '用字', '介面原始碼（index.html、js、css）沒有「你」「您」', async () => {
    const files = [path.join(labDir, 'index.html')];
    const walk = d => fs.readdirSync(d).forEach(n => { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(js|css)$/.test(n)) files.push(p); });
    walk(path.join(labDir, 'js')); walk(path.join(labDir, 'css'));
    const bad = [];
    files.forEach(f => fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/[你您]/.test(l)) bad.push(`${path.relative(repoRoot, f)}:${i + 1}`); }));
    return { ok: !bad.length && files.length >= 15, detail: `掃描 ${files.length} 個檔案；${bad.length ? '違規 ' + bad.join('、') : '0 處違規'}` };
  });
  await step('P02', '用字', '各頁面、選單、對話框實際顯示的介面文字沒有「你」「您」，改用「妳」', async () => {
    const { c, p } = await open(DESK, '#/');
    const seen = {}; const bad = [];
    const check = async label => { const t = await uiText(p); seen[label] = (t.match(/妳/g) || []).length; if (/[你您]/.test(t)) bad.push(label); };
    await check('學習總覽');
    for (const [h, l, sel] of [['#/library', '歷屆學測字庫', '#count-library'], ['#/my', '我的單字本', '#count-my'], ['#/settings?section=about', '個人設定', '.about-card'],
      ['#/flashcards', '單字卡', '.fc-setup'], ['#/review', '智慧複習', '.rv-view'], ['#/quiz', '自我測驗', '.qz-setup'], ['#/planner', '學習計畫', '.pl-view'], ['#/analytics', '學習分析', '.an-view']]) {
      await p.goto(base + h); await p.waitForSelector(sel); await p.waitForTimeout(150); await check(l);
    }
    // 對話框：清除紀錄（兩段）、匯入錯誤
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="clear"]');
    await p.click('[data-act="clear"]'); await p.waitForSelector('.modal'); await check('清除確認');
    await p.click('.modal-actions .btn.danger-solid'); await p.waitForSelector('#confirm-clear'); await check('再次確認');
    await p.click('.modal-actions .btn.ghost'); await p.waitForTimeout(200);
    const badFile = path.join(out, 'not-json.json'); fs.writeFileSync(badFile, '{ broken');
    await p.setInputFiles('#import-file', badFile); await p.waitForSelector('.modal'); await check('匯入錯誤'); await p.click('.modal-actions .btn');
    await c.close();
    const need = ['學習總覽', '我的單字本', '單字卡', '個人設定'].filter(k => !seen[k]);
    return { ok: !bad.length && !need.length, detail: `檢查 ${Object.keys(seen).length} 個畫面；出現「你／您」：${bad.length ? bad.join('、') : '無'}；「妳」出現次數 ${Object.entries(seen).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join('、')}` };
  });
  await step('P03', '用字', '四處動態訊息改為「妳」：總覽主按鈕說明（v8.4.0 取代總覽歡迎）、接續上次瀏覽、我的單字本說明、學習分析起始說明', async () => {
    const { c, p } = await open(DESK, '#/');
    const a = await p.textContent('.home-next-text');   // v8.4.0：新使用者的主按鈕說明「…依妳記得的程度自動安排複習時間」
    const b = await p.textContent('.resume-desc');
    await p.goto(base + '#/my'); await p.waitForSelector('.lib-desc');
    const d = await p.textContent('.lib-desc');
    await p.goto(base + '#/analytics'); await p.waitForSelector('.an-start'); // Phase 7 起已無開發中頁面，改用學習分析的「還沒有學習紀錄」說明
    const e = await p.textContent('.an-start p');
    await c.close();
    const ok = a.includes('依妳記得的程度') && b.includes('記住妳看到的位置') && d.includes('妳收藏的詞條') && e.includes('妳的學習分析');
    return { ok, detail: [a, b, d, e].map(x => '「' + x.trim().slice(0, 30) + '…」').join(' ') };
  });
  await step('P04', '用字', '字庫、例句、翻譯完全未修改（字庫檔雜湊與 manifest 相符，畫面例句中的「你」原樣顯示）', async () => {
    const bad = manifest.files.filter(f => sha(path.join(dataDir, f.path)) !== f.sha256).map(f => f.path);
    const srcBad = manifest.sources.filter(s => sha(path.join(repoRoot, s.file)) !== s.sha256).map(s => s.file);
    const target = E.find(e => e.senses.some(s => s.example && /你/.test(s.example.zh || '')));
    const sense = target.senses.find(s => s.example && /你/.test(s.example.zh || ''));
    const { c, p } = await open(DESK, '#/library', '#count-library');
    await p.fill('#q-library', target.headword); await p.waitForTimeout(400);
    await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', true); });
    await p.waitForTimeout(300);
    const zh = await p.textContent(`#list-library [data-sid="${sense.senseId}"] .ex-zh`);
    await p.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', false); });
    await c.close();
    const youCount = (fs.readFileSync(lexPath, 'utf8').match(/你/g) || []).length;
    const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
    return { ok: !bad.length && !srcBad.length && ws(zh) === ws(sense.example.zh) && /你/.test(zh),
      detail: `字庫檔 ${manifest.files.length} 個雜湊相符；原始 HTML ${manifest.sources.length} 個雜湊相符；lexicon.json 中「你」共 ${youCount} 處保留；${target.headword} 例句：「${ws(zh).slice(0, 24)}…」` };
  });

  /* ============================ 2. Metadata ============================ */
  await step('P05', 'Metadata', 'Author 為 Howard Chang；網站名稱、Open Graph 與標題正確', async () => {
    const { c, p } = await open(DESK, '#/');
    const m = await p.evaluate(() => {
      const g = sel => (document.querySelector(sel) || {}).content || null;
      return { author: g('meta[name="author"]'), app: g('meta[name="application-name"]'), ogSite: g('meta[property="og:site_name"]'), ogTitle: g('meta[property="og:title"]'), ogDesc: g('meta[property="og:description"]'), desc: g('meta[name="description"]'), title: document.title, lang: document.documentElement.lang };
    });
    await c.close();
    const ok = m.author === 'Howard Chang' && m.app === 'GSAT Vocabulary Lab' && m.ogSite === 'GSAT Vocabulary Lab' && m.ogDesc.includes('Howard Chang') && m.title === 'GSAT Vocabulary Lab｜學測英文字彙學習平台' && m.lang === 'zh-Hant-TW' && !!m.desc;
    return { ok, detail: `author=${m.author}；application-name=${m.app}；og:title=${m.ogTitle}；title=${m.title}` };
  });

  /* ============================ 3. 開發者署名 ============================ */
  await step('P06', '署名', '署名文字與規格逐字相符，且由 site.js 統一提供', async () => {
    const ok = Object.entries(CREDIT).every(([k, v]) => field(k) === v);
    const { c, p } = await open(DESK, '#/');
    const side = (await p.textContent('.sidebar .side-credit')).replace(/\s+/g, ' ').trim();
    await c.close();
    return { ok: ok && side === `${CREDIT.lead} ${CREDIT.author} ${CREDIT.school}`, detail: `側邊導覽列：「${side}」；標語：「${field('motto')}」` };
  });

  const pages = [['#/', 'home', '.home-stats, .stats'], ['#/library', 'library', '#count-library'], ['#/my', 'my', '#count-my'], ['#/analytics', 'analytics', '.an-view'], ['#/settings?section=about', 'settings', '.about-card']];
  async function placementCheck(opts, label, narrow) {
    const det = []; let ok = true;
    for (const [h, key, sel] of pages) {
      const { c, p } = await open(opts, h, sel);
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(150);
      const out = await visibleCounts(p, '[data-section="about"]');
      const about = key === 'settings' ? await visibleCounts(p, '.sidebar, .site-footer, .main > .view > :not([data-section="about"])') : null;
      await c.close();
      // 預期：每一行在同一個畫面最多出現一次；個人設定在平板／手機由「關於本站」呈現開發者與學校
      const exp = { lead: 1, author: 1, school: 1, motto: 1 };
      if (key === 'settings' && narrow) { exp.lead = 0; exp.author = 0; exp.school = 0; }
      const good = Object.keys(exp).every(k => out[k] === exp[k]) && (!about || (about.author === 1 && about.school === 1));
      if (!good) ok = false;
      det.push(`${key} ${out.lead}/${out.author}/${out.school}/${out.motto}${about ? `（關於本站 ${about.author}/${about.school}）` : ''}${good ? '' : '✗'}`);
    }
    return { ok, detail: `${label}［署名/姓名/學校/標語］` + det.join('，') };
  }
  await step('P07', '署名', '電腦版：側邊導覽列底部署名、首頁標語、頁尾標語；同一畫面每行只出現一次', () => placementCheck(DESK, '電腦 1440', false));
  await step('P08', '署名', '平板：側邊圖示列不顯示署名，由頁尾完整呈現；同一畫面每行只出現一次', () => placementCheck(TAB, '平板 820', true));
  await step('P09', '署名', '手機：頁尾完整呈現、「更多」選單底部署名；同一畫面每行只出現一次', async () => {
    const r = await placementCheck(PHONE, 'iPhone 13', true);
    const { c, p } = await open(PHONE, '#/library', '#count-library');
    await p.click('.tabbar [data-act="more"]'); await p.waitForSelector('#more-sheet.open'); await p.waitForTimeout(300);
    const sheet = (await p.textContent('#more-sheet .side-credit')).replace(/\s+/g, ' ').trim();
    const navCount = await p.$$eval('#more-sheet .nav-item', a => a.length);
    await p.click('#more-sheet .side-credit'); await p.waitForSelector('.about-card'); await p.waitForTimeout(400);
    const closed = !(await p.isVisible('#more-sheet.open'));
    const hash = await p.evaluate(() => location.hash);
    await c.close();
    const ok = r.ok && sheet === `${CREDIT.lead} ${CREDIT.author} ${CREDIT.school}` && navCount === 11 && closed && hash === '#/settings?section=about';
    return { ok, detail: `${r.detail}；更多選單署名「${sheet}」、導覽 ${navCount} 項；點署名 → ${hash}、選單自動關閉 ${closed}` };
  });
  await step('P10', '署名', '頁尾位置：短頁面貼齊視窗底部；長頁面在內容最後；手機不被底部導覽列遮住', async () => {
    const det = []; let ok = true;
    { // 電腦短頁面
      const { c, p } = await open(DESK, '#/analytics', '.an-start'); // 新使用者的學習分析頁內容短，用來檢查短頁面
      const r = await p.evaluate(() => { const f = document.getElementById('site-footer').getBoundingClientRect(); return { bottom: Math.round(f.bottom), top: Math.round(f.top), vh: innerHeight, sh: document.documentElement.scrollHeight }; });
      const v = await p.evaluate(() => { const m = document.querySelector('.an-view').getBoundingClientRect(); return Math.round(m.bottom); });
      if (!(r.sh <= r.vh + 1 && Math.abs(r.bottom - r.vh) <= 1 && r.top > v)) ok = false;
      det.push(`電腦短頁面：頁尾底 ${r.bottom}／視窗 ${r.vh}`);
      await c.close();
    }
    { // 電腦長頁面（學習總覽）
      const { c, p } = await open(DESK, '#/', '.home-stats, .stats');
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(150);
      const r = await p.evaluate(() => { const f = document.getElementById('site-footer').getBoundingClientRect(); const last = document.querySelector('.origin-grid').getBoundingClientRect(); return { gap: Math.round(f.top - last.bottom), bottom: Math.round(f.bottom), vh: innerHeight }; });
      if (!(r.gap >= 0 && Math.abs(r.bottom - r.vh) <= 1)) ok = false;
      det.push(`電腦長頁面：頁尾在最後一個區塊下方 ${r.gap}px`);
      await c.close();
    }
    { // 手機：捲到底時頁尾最後一行在底部導覽列上方
      const { c, p } = await open(PHONE, '#/', '.home-stats, .stats');
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(200);
      const r = await p.evaluate(() => { const m = document.querySelector('.footer-meta').getBoundingClientRect(); const t = document.querySelector('.tabbar').getBoundingClientRect(); return { meta: Math.round(m.bottom), tab: Math.round(t.top) }; });
      if (!(r.meta <= r.tab - 8)) ok = false;
      det.push(`手機：頁尾最後一行底 ${r.meta}px、底部導覽列頂 ${r.tab}px`);
      await c.close();
    }
    return { ok, detail: det.join('；') };
  });
  await step('P11', '署名', '低調不干擾：署名不出現在字庫列表、工具列、詞條中；字級小於內文', async () => {
    const { c, p } = await open(DESK, '#/library', '#count-library');
    const inLib = await p.evaluate(C => [...document.querySelectorAll('.lib, .toolbar, [data-eid]')].some(x => x.textContent.includes(C.author) || x.textContent.includes(C.motto)), CREDIT);
    const sizes = await p.evaluate(() => {
      const fs = sel => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize);
      return { body: fs('body'), side: fs('.side-credit .sc-school'), meta: fs('.footer-meta'), motto: fs('.footer-motto') };
    });
    await c.close();
    const ok = !inLib && sizes.side < sizes.body && sizes.meta < sizes.body && sizes.motto <= sizes.body;
    return { ok, detail: `字庫區塊內出現署名：${inLib}；字級 內文 ${sizes.body}px、側邊署名 ${sizes.side}px、頁尾 ${sizes.meta}px、標語 ${sizes.motto}px` };
  });

  /* ============================ 4. 關於本站 ============================ */
  await step('P12', '關於本站', '顯示開發者、學校、網站簡介、目前版本與字庫資訊（數字與 lexicon.json 一致）', async () => {
    const { c, p } = await open(DESK, '#/settings?section=about', '.about-card');
    const t = await p.evaluate(() => {
      const card = document.querySelector('[data-section="about"]');
      const kv = {};
      card.querySelectorAll('dl.kv dt').forEach(dt => { kv[dt.textContent.trim()] = dt.nextElementSibling.textContent.trim(); });
      return { title: card.querySelector('h2').textContent.trim(), name: card.querySelector('.about-name').textContent.trim(), intro: card.querySelector('.about-intro').textContent.trim(), kv, links: card.querySelectorAll('a[href$="gsat.html"]').length };
    });
    const footerVer = await p.textContent('.footer-ver');
    await c.close();
    const words = E.filter(e => e.type === 'word').length, phrases = E.filter(e => e.type === 'phrase').length;
    const rawSenses = E.reduce((n, e) => n + e.senses.length, 0);
    const senses = CANON ? CANON.counts.canonicalSenses : rawSenses;
    const examples = CANON ? CANON.counts.examplesUnique : E.reduce((n, e) => n + e.senses.filter(s => s.example && (s.example.en || s.example.zh)).length, 0);
    const records = E.reduce((n, e) => n + e.sources.length, 0);
    const f = n => n.toLocaleString('zh-TW');
    const kv = t.kv;
    const ok = t.title === '關於本站' && t.name === 'GSAT Vocabulary Lab' && t.intro.length > 40 && !/[你您]/.test(t.intro)
      && kv['開發者'] === CREDIT.author && kv['學校'] === CREDIT.school && kv['目前版本'].startsWith(`v${VERSION}`) && footerVer.trim() === `v${VERSION}`
      && kv['整合詞條'] === `${f(E.length)}（單字 ${f(words)}、片語 ${f(phrases)}）` && kv['原始詞卡（出處）'] === f(records)
      && kv['字義／例句'] === `${f(senses)}／${f(examples)}` && kv['收錄年度'] === lex.years.join('、')
      && (!CANON || (kv['跨年度相同義項'] || '').startsWith(`原始字義 ${f(rawSenses)} 個；`) && (kv['跨年度相同義項'] || '').includes(`${f(CANON.counts.mergedGroups)} 組`))
      && kv['字庫資料版本'] === `${manifest.dataVersion}（資料結構 ${manifest.schemaVersion}）` && t.links === 5;
    return { ok, detail: `開發者 ${kv['開發者']}；學校 ${kv['學校']}；版本 ${kv['目前版本']}（頁尾 ${footerVer.trim()}）；整合詞條 ${kv['整合詞條']}；字義／例句 ${kv['字義／例句']}${CANON ? `（${kv['跨年度相同義項']}）` : ''}；字庫 ${kv['字庫資料版本']}；原始網站連結 ${t.links}` };
  });
  await step('P13', '關於本站', '側邊署名、頁尾「關於本站」連結可直接開啟並定位；重複點擊仍會定位', async () => {
    const { c, p } = await open(DESK, '#/library', '#count-library');
    await p.click('.sidebar .side-credit'); await p.waitForSelector('.about-card'); await p.waitForTimeout(300);
    const pos = async () => p.evaluate(() => { const r = document.querySelector('[data-section="about"]').getBoundingClientRect(); return { top: Math.round(r.top), vis: r.top < innerHeight && r.bottom > 0, focus: document.activeElement && document.activeElement.id }; });
    const a = await pos();
    const nav = await p.getAttribute('#side-nav a[href="#/settings"]', 'aria-current');
    // 已在「關於本站」網址時再點頁尾連結：應重新載入該區塊並再次定位（以標記確認畫面重新繪製）
    await p.evaluate(() => { document.activeElement.blur(); document.querySelector('.view').dataset.marker = 'old'; });
    await p.click('.site-footer a[href="#/settings?section=about"]'); await p.waitForTimeout(300);
    const b = await pos();
    const remounted = await p.evaluate(() => !document.querySelector('.view').dataset.marker);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await p.click('.site-footer a[href="#/settings?section=about"]'); await p.waitForSelector('.about-card'); await p.waitForTimeout(300);
    const d = await pos();
    await c.close();
    const ok = a.vis && a.focus === 'h-about' && nav === 'page' && b.vis && remounted && b.focus === 'h-about' && d.vis && d.focus === 'h-about';
    return { ok, detail: `側邊署名 → 關於本站可見、焦點 ${a.focus}、導覽標示個人設定；同頁再點頁尾連結 → 重新定位 ${remounted && b.vis}；首頁頁尾連結 → ${d.vis}` };
  });

  /* ============================ 5. 深色模式、字體大小、版面 ============================ */
  await step('P14', '外觀', '淺色與深色模式：署名、頁尾、關於本站文字對比皆達 WCAG AA（4.5:1）', async () => {
    const det = []; let ok = true;
    for (const theme of ['light', 'dark']) {
      const { c, p } = await open(DESK, '#/settings?section=about', '.about-card', theme);
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(150);
      const info = await p.evaluate(() => {
        const rgb = s => { const n = s.match(/[\d.]+/g).slice(0, 3).map(Number); return /^color\(srgb/.test(s) ? n.map(v => v * 255) : n; };
        const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const bgOf = el => { while (el) { const c = getComputedStyle(el).backgroundColor; if (c && !/rgba\(.*,\s*0\)$/.test(c) && c !== 'transparent') return rgb(c); el = el.parentElement; } return [255, 255, 255]; };
        const m = sel => { const el = document.querySelector(sel); return +ratio(rgb(getComputedStyle(el).color), bgOf(el)).toFixed(2); };
        return { theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, name: m('.side-credit .sc-name'), school: m('.side-credit .sc-school'), motto: m('.footer-motto'), meta: m('.footer-meta'), link: m('.footer-meta a'), about: m('.about-kv dd') };
      });
      if (theme === 'dark') await p.screenshot({ path: path.join(shots, 'check-desktop-settings-dark.png') });
      await c.close();
      const bgOk = theme === 'dark' ? info.bg === 'rgb(23, 25, 26)' : info.bg === 'rgb(246, 244, 239)';
      const good = info.theme === theme && bgOk && ['name', 'school', 'motto', 'meta', 'link', 'about'].every(k => info[k] >= 4.5);
      if (!good) ok = false;
      det.push(`${theme === 'dark' ? '深色' : '淺色'}：姓名 ${info.name}、學校 ${info.school}、標語 ${info.motto}、頁尾 ${info.meta}、連結 ${info.link}、關於本站 ${info.about}`);
    }
    return { ok, detail: det.join('；') };
  });
  await step('P15', '外觀', '字體最大（特大）與三種寬度：無水平捲動，側邊署名不超出側邊欄', async () => {
    const det = []; let ok = true;
    for (const [opts, label] of [[DESK, '電腦'], [TAB, '平板'], [PHONE, '手機']]) {
      const c = await browser.newContext(opts);
      await c.addInitScript(() => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ fontScale: 'xl' })));
      const p = await c.newPage(); watch(p, 'xl-' + label);
      for (const h of ['#/', '#/settings']) {
        await p.goto(base + h); await p.waitForSelector('.view'); await p.waitForTimeout(200);
        // 側邊欄：計算超出側邊欄右緣的元素數（scrollWidth 會把 1px 右框線算進去，故改以元素位置判斷）
        const r = await p.evaluate(() => {
          const s = document.querySelector('.sidebar'); const sr = s.getBoundingClientRect();
          const side = sr.width ? [...s.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > sr.right + 0.5; }).length : 0;
          return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, side };
        });
        if (r.over > 0 || r.side > 0) ok = false;
        det.push(`${label}${h} 溢出 ${r.over}/${r.side}`);
      }
      await c.close();
    }
    return { ok, detail: det.join('，') };
  });

  /* ============================ 6. 既有學習紀錄 ============================ */
  // Phase 4 起：智慧複習在啟動時會寫入遷移紀錄與排程備援（gsatVocabLab.srs.*，見 docs/STORAGE.md 第 6 節），
  // 因此本項改為檢查「只使用文件列出的本專案專屬名稱」，Phase 2 原有的名稱仍不變。
  await step('P16', '相容', '只使用本專案專屬的儲存空間名稱（文件列出的 gsatVocabLab.* 鍵）；Phase 2 的 IndexedDB 與 localStorage 名稱不變', async () => {
    const { c, p } = await open(DESK, '#/', '.home-stats, .stats');
    await p.goto(base + '#/settings?section=about'); await p.waitForSelector('.about-card');
    await p.goto(base + '#/library'); await p.waitForSelector('#count-library');
    const info = await p.evaluate(async () => {
      const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : ['(unsupported)'];
      return { dbs, keys: Object.keys(localStorage) };
    });
    await c.close();
    const allowed = ['gsatVocabLab.progressBackup.v1', 'gsatVocabLab.settings.v1', 'gsatVocabLab.ui.v1', 'gsatVocabLab.lastView.v1',
      'gsatVocabLab.flashcards.v1', 'gsatVocabLab.flashcards.session.v1', 'gsatVocabLab.reviewLogs.v1',
      'gsatVocabLab.srs.settings.v1', 'gsatVocabLab.srs.session.v1', 'gsatVocabLab.srs.sprint.v1', 'gsatVocabLab.srs.states.v1', 'gsatVocabLab.srs.migration.v1',
      // Phase 8 新增（docs/STORAGE.md 第 10 節）
      'gsatVocabLab.mine.v1', 'gsatVocabLab.voice.v1', 'gsatVocabLab.guide.v1', 'gsatVocabLab.backupMeta.v1', 'gsatVocabLab.tools.v1', 'gsatVocabLab.pwa.v1',
      // v8.3.0 新增：跨年度義項整合的完成標記與整合前備份（docs/STORAGE.md 第 11 節）
      'gsatVocabLab.canonical.migration.v1', 'gsatVocabLab.canonical.backup.v1'];
    const ok = info.dbs.length === 1 && info.dbs[0] === 'gsat-vocabulary-lab' && info.keys.every(k => allowed.includes(k));
    return { ok, detail: `IndexedDB：${info.dbs.join('、')}；localStorage：${info.keys.join('、') || '（無）'}` };
  });
  if (oldBase) {
    await step('P17', '相容', '從 Phase 2 升級：既有熟悉度、收藏、學習時間、顯示設定、最近瀏覽位置完整保留', async () => {
      const c = await browser.newContext(DESK);
      const p = await c.newPage(); watch(p, 'upgrade');
      // 1) 在 Phase 2 舊版標記學習紀錄
      await p.goto(oldBase + '#/library'); await p.waitForSelector('#count-library [data-count="entries"]');
      const picks = [E[3], E[40], E.find(e => e.senses.length >= 4)];
      await p.evaluate(async picks => {
        const st = await import(new URL('js/store.js', location.href).href);
        const set = await import(new URL('js/settings.js', location.href).href);
        st.change(picks[0].senses.map(s => ({ kind: 'sense', id: s.senseId, entryId: picks[0].entryId, level: 4 })), 't1');
        st.change([{ kind: 'sense', id: picks[1].senses[0].senseId, entryId: picks[1].entryId, level: 2, fav: true }], 't2');
        st.change([{ kind: 'entry', id: picks[2].entryId, fav: true }, { kind: 'sense', id: picks[2].senses[2].senseId, entryId: picks[2].entryId, level: 1 }], 't3');
        set.setSetting('fontScale', 'lg'); set.setSetting('viewMode', 'list');
        set.saveLastView({ entryId: picks[1].entryId, headword: picks[1].headword, view: 'library' });
      }, picks.map(e => ({ entryId: e.entryId, headword: e.headword, senses: e.senses.map(s => ({ senseId: s.senseId })) })));
      await p.waitForTimeout(800);
      const snap = () => p.evaluate(async () => {
        const st = await import(new URL('js/store.js', location.href).href);
        const set = await import(new URL('js/settings.js', location.href).href);
        const strip = r => JSON.stringify(Object.keys(r).sort().reduce((o, k) => (o[k] = r[k], o), {}));
        return { s: st.allSenseRecs().map(strip).sort(), e: st.allEntryRecs().map(strip).sort(), settings: set.getSettings(), last: set.getLastView() };
      });
      const before = await snap();
      /* 總覽數字依項目比對（v8.4.0 學習總覽改版：全部詞條／字義移到「字庫與學習進度」四格，字義掌握率在「已熟練字義」說明行；舊版沒有 data-hstat 時讀舊位置） */
      const homeStats = () => p.evaluate(() => {
        const t = sel => { const el = document.querySelector(sel); return el ? el.textContent.trim() : null; };
        const o = {};
        ['learnedEntries', 'masteredEntries', 'masteredSenses', 'unlearned', 'fav'].forEach(k => { o[k] = t(`[data-stat="${k}"] .stat-value`); });
        o.entries = t('[data-hstat="entries"] .home-stat-value b') || t('[data-stat="entries"] .stat-value');
        o.senses = t('[data-hstat="senses"] .home-stat-value b') || t('[data-stat="senses"] .stat-value');
        o.mastery = document.querySelector('[data-hstat]') ? (t('[data-stat="masteredSenses"] .stat-foot') || '').replace(/^字義掌握率\s*/, '') : t('[data-stat="mastery"] .stat-value');
        return ['entries', 'senses', 'learnedEntries', 'masteredEntries', 'masteredSenses', 'unlearned', 'fav', 'mastery'].map(k => (o[k] || '').replace(/\s+/g, ''));
      });
      const oldStats = await (async () => { await p.goto(oldBase + '#/'); await p.waitForSelector('.home-stats, .stats'); return homeStats(); })();
      /* v8.6.0 起：舊版若已有學習單位對照（v8.3.0 以後），讀出舊版自己的學習單位數（對照更新時新舊版的「全部字義」依設計不同） */
      const oldCanonUnits = await p.evaluate(u => fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(j => (j && j.counts ? j.counts.canonicalSenses : null)).catch(() => null), oldBase + 'data/canonical-senses.json');
      // 2) 開啟 Phase 2.1 新版（同一個網域）
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await p.waitForTimeout(500);
      const newStats = await homeStats();
      const after = await snap();
      const resume = await p.textContent('.resume-word').catch(() => '');
      // 3) 新版匯出與舊版格式相同
      await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
      const file = path.join(out, 'upgrade-export.json'); await dl.saveAs(file);
      const ex = JSON.parse(fs.readFileSync(file, 'utf8'));
      await c.close();
      /* 顯示設定：舊版有的欄位必須完全相同；新版才有的選填欄位（例如 v8.4.0 的 homeDetails）只能是預設值 null */
      const sameSettings = (a, b) => Object.keys(a).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k])) && Object.keys(b).filter(k => !(k in a)).every(k => b[k] === null);
      const same = JSON.stringify(before.s) === JSON.stringify(after.s) && JSON.stringify(before.e) === JSON.stringify(after.e)
        && sameSettings(before.settings, after.settings) && before.last && after.last && before.last.entryId === after.last.entryId;
      const expectS = picks[0].senses.length + 2;
      /* v8.3.0：舊版（v8.3.0 以前）的「全部字義」是原始字義數 2,616，新版是學習單位數 2,454；其他數字必須相同 */
      const fN = n => n.toLocaleString('zh-TW');
      /* v8.6.0：舊版的學習單位數（例：v8.5.0 的 2,454）與目前對照檔不同時，新版必須是目前的學習單位數（2,450）；其他數字必須相同 */
      const expStats = oldStats.map((v, i) => (i === 1 && CANON && (v === fN(CANON.counts.rawSenses) || (oldCanonUnits && v === fN(oldCanonUnits))) ? fN(CANON.counts.canonicalSenses) : v));
      const ok = same && before.s.length === expectS && JSON.stringify(expStats) === JSON.stringify(newStats) && resume === picks[1].headword
        && ex.format === 'gsat-vocabulary-lab/progress' && ex.formatVersion >= 6 && ex.senses.length === before.s.length;
      return { ok, detail: `接續上次瀏覽 預期 ${picks[1].headword}／實際 ${resume}；字義紀錄 ${before.s.length}（預期 ${expectS}）→ ${after.s.length}、詞條紀錄 ${before.e.length} → ${after.e.length}（逐欄相同 ${same}）；總覽數字 ${oldStats.join('/')} → ${newStats.join('/')}；匯出格式 v${ex.formatVersion}` };
    });
  } else {
    rec('P17', '相容', '從 Phase 2 升級保留學習紀錄', true, '略過：未提供同網域的 Phase 2 舊版網址（Phase 2 測試 T21～T28 仍涵蓋紀錄保存）');
  }

  /* ============================ 7. 介面預覽截圖（deviceScaleFactor 2） ============================ */
  async function shot(opts, hash, sel, name, fn, theme) {
    const c = await browser.newContext({ ...opts, deviceScaleFactor: opts.isMobile ? opts.deviceScaleFactor : 2 });
    if (theme) await c.addInitScript(t => localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: t })), theme);
    const p = await c.newPage(); watch(p, 'shot-' + name);
    await p.goto(base + hash); await p.waitForSelector(sel); await p.waitForTimeout(300);
    if (fn) await fn(p);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(shots, name + '.png') });
    await c.close();
  }
  const bottom = p => p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await shot(DESK, '#/', '.home-stats, .stats', '01-desktop-home');
  await shot(DESK, '#/', '.home-stats, .stats', '02-desktop-home-footer', bottom);
  await shot(DESK, '#/library', '#list-library .entry', '03-desktop-library');
  await shot(DESK, '#/settings?section=about', '.about-card', '04-desktop-settings-about');
  await shot(DESK, '#/', '.home-stats, .stats', '05-desktop-home-dark', null, 'dark');
  await shot(DESK, '#/settings?section=about', '.about-card', '06-desktop-settings-about-dark', null, 'dark');
  await shot(TAB, '#/analytics', '.an-start', '07-tablet-footer');
  await shot(PHONE, '#/', '.home-stats, .stats', '08-mobile-home');
  await shot(PHONE, '#/', '.home-stats, .stats', '09-mobile-home-footer', bottom);
  await shot(PHONE, '#/library', '#list-library .entry', '10-mobile-more-menu', async p => { await p.click('.tabbar [data-act="more"]'); await p.waitForSelector('#more-sheet.open'); await p.waitForTimeout(350); await p.evaluate(() => { document.querySelector('#more-sheet .drawer-body').scrollTop = 1e6; }); });
  await shot(PHONE, '#/settings?section=about', '.about-card', '11-mobile-settings-about');
  await shot(PHONE, '#/', '.home-stats, .stats', '12-mobile-home-dark', null, 'dark');
  await shot(PHONE, '#/library', '#list-library .entry', '13-mobile-library-footer-dark', async p => { for (let i = 0; i < 80; i++) { const done = await p.evaluate(() => document.getElementById('more-library').hidden); if (done) break; await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(40); } await bottom(p); }, 'dark');
  await shot(PHONE, '#/settings?section=about', '.about-card', '14-mobile-settings-about-dark', null, 'dark');

  rec('P18', '穩定性', '整個測試過程沒有 JavaScript 錯誤或 HTTP 錯誤', errors.length === 0, errors.length ? errors.slice(0, 5).join(' | ') : '0 個錯誤');

  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, oldBase, at: new Date().toISOString(), browser: browser.version(), results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
