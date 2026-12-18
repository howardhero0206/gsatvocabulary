/* ==========================================================================
   Phase 2 網站端對端測試（開發用，網站本身不需要）
   需求：Node.js 18+ 與 Playwright（Chromium）
   用法：
     1. 在 repo 根目錄啟動靜態伺服器：python3 -m http.server 8000
     2. node lab/tests/e2e-phase2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase2-test-output
   結果：在輸出資料夾產生 results.json 與各裝置截圖（shots/）。
   預期值一律直接由 lexicon.json 獨立計算，不使用網站程式碼。
   測試在全新的瀏覽器設定檔中執行，不會影響平常使用的瀏覽器。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4];
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
/* v8.3.0：字庫以「學習單位」顯示與計數（跨年度相同義項合併；tests/canon-model.js 由對照檔獨立計算） */
const CM = require('./canon-model.js');
const U = CM.buildUnits(lex, CM.loadCanon(path.dirname(lexPath)));
const unitsOf = e => U.unitsOf(e);

const results = [];
function rec(id, area, name, ok, detail) {
  results.push({ id, area, name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : '');
}
/* v8.4.0：學習總覽的詳細統計（各年度、熟悉度分布、個人學習紀錄、接續上次瀏覽）預設收合，需要時先展開（網站會記住展開狀態） */
async function openDetails(pg) {
  await pg.waitForSelector('[data-act="home-details"]');
  if (await pg.getAttribute('[data-act="home-details"]', 'aria-expanded') !== 'true') { await pg.click('[data-act="home-details"]'); await pg.waitForSelector('#home-details:not([hidden])'); }
}
async function step(id, area, name, fn) {
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { rec(id, area, name, false, 'exception: ' + (e && e.message ? e.message.split('\n')[0] : e)); }
}

/* ---------------------------- 由原始 JSON 獨立計算預期值 ---------------------------- */
const norm = s => String(s == null ? '' : s).replace(/[‘’ʼ＇]/g, "'").replace(/[“”＂]/g, '"').replace(/[–—]/g, '-').replace(/　/g, ' ').toLowerCase();
const senseSrc = (e, s) => e.sources.find(x => x.recordId === s.recordId) || null;
const posGroup = t => { t = String(t).toLowerCase(); return t === 'n' ? 'n' : ['v', 'vt', 'vi', 'linking-v', 'pp'].includes(t) ? 'v' : t === 'adj' ? 'adj' : t === 'adv' ? 'adv' : 'other'; };
const sGroups = s => (s.pos && s.pos.length ? s.pos.map(posGroup) : ['other']);
/* 學習單位的任一出處（原始字義）符合條件即納入 */
/* v8.6.0：只看出處（年度、大題、原題／延伸）的條件，人工確認用法的 covers（複合欄位也列出這個用法）也算符合（withCovers） */
function expectSenses(pred, withCovers = false) {
  let entries = 0, senses = 0;
  E.forEach(e => { const n = unitsOf(e).filter(u => u.members.some(s => pred(e, s)) || (withCovers && (u.coverSenses || []).some(s => pred(e, s)))).length; if (n) { entries++; senses += n; } });
  return { entries, senses };
}
const rawSenses = E.reduce((n, e) => n + e.senses.length, 0);
const totalSenses = U.total;
const hwHay = e => norm([e.headword, ...(e.variants || []), ...e.sources.map(s => s.headwordRaw), ...e.sources.map(s => s.surfaceForm)].filter(Boolean).join(' \u0001 '));
function expectEnSearch(q) {
  const nq = norm(q);
  let entries = 0, senses = 0;
  E.forEach(e => {
    if (hwHay(e).includes(nq)) { entries++; senses += unitsOf(e).length; return; }
    const n = unitsOf(e).filter(u => u.members.some(s => norm(String(s.text || '') + ' ' + (s.form || '')).includes(nq))).length;
    if (n) { entries++; senses += n; }
  });
  return { entries, senses };
}
const yearsOf = e => [...new Set(e.sources.map(s => s.year))];

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
  }
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  watch(page, 'desktop');

  const go = async (hash, sel) => { await page.goto(base + hash); await page.waitForSelector(sel || '.view', { timeout: 20000 }); };
  const goLib = async (mode = 'library') => { await go(`#/${mode}`, `#count-${mode} [data-count="entries"]`); };
  const num = async sel => Number(((await page.textContent(sel)) || '').replace(/[^\d]/g, ''));
  const counts = async (mode = 'library') => ({ entries: await num(`#count-${mode} [data-count="entries"]`), senses: await num(`#count-${mode} [data-count="senses"]`) });
  const chip = (g, v) => `.filter-panel button[data-f="${g}"][data-v="${v}"]`;
  const clearAll = async () => { const b = await page.$('.filter-panel [data-act="clear-all"]:not([disabled])'); if (b) { await b.click(); await page.waitForTimeout(150); } };
  const setQ = async q => { await page.fill('#q-library', q); await page.waitForTimeout(400); };
  const setScopes = async keys => {
    for (const k of ['en', 'zh', 'pos', 'ex', 'src']) {
      const pressed = (await page.getAttribute(`[data-scope="${k}"]`, 'aria-pressed')) === 'true';
      if (keys.includes(k) !== pressed) {
        if (!keys.includes(k)) { await page.click(`[data-scope="${k}"]`); }
        else await page.click(`[data-scope="${k}"]`);
        await page.waitForTimeout(80);
      }
    }
    // 若取消順序造成「至少保留一個」限制，再補一次
    for (const k of keys) if ((await page.getAttribute(`[data-scope="${k}"]`, 'aria-pressed')) !== 'true') await page.click(`[data-scope="${k}"]`);
    for (const k of ['en', 'zh', 'pos', 'ex', 'src']) if (!keys.includes(k) && (await page.getAttribute(`[data-scope="${k}"]`, 'aria-pressed')) === 'true') await page.click(`[data-scope="${k}"]`);
    await page.waitForTimeout(300);
  };

  /* ============================ 1. 載入 868 詞條、2,616 字義 ============================ */
  let t0 = Date.now();
  await go('#/', '.home-stats, .stats');
  const bootMs = Date.now() - t0;
  await step('T01', '資料載入', '學習總覽載入並顯示網站名稱、副標題', async () => {
    const brand = await page.textContent('.brand-en'), sub = await page.textContent('.brand-zh');   // Phase 8.2.1：中文在上（.brand-zh）、英文在下（.brand-en）
    return { ok: brand.includes('GSAT Vocabulary Lab') && sub.trim() === '學測英文字彙學習平台', detail: `首頁可互動 ${bootMs} ms` };
  });
  await step('T02', '資料載入', `字庫頁顯示 ${E.length} 個詞條、${totalSenses} 個字義`, async () => {
    t0 = Date.now();
    await goLib();
    const c = await counts();
    const domEntries = await page.$$eval('#list-library [data-eid]', a => a.length);
    return { ok: c.entries === E.length && c.senses === totalSenses && E.length === 868 && rawSenses === 2616 && totalSenses === (U.unitById.size), detail: `頁面顯示 ${c.entries} / ${c.senses}；首批繪製 ${domEntries} 個詞條（分批載入），${Date.now() - t0} ms` };
  });
  await step('T03', '資料載入', '逐一比對全部詞條、字義原文、詞性、例句（中英文）與來源', async () => {
    await page.evaluate(async () => {
      const s = await import(new URL('js/settings.js', location.href).href);
      s.setSetting('expandAll', true);
    });
    await page.waitForTimeout(300);
    t0 = Date.now();
    for (let i = 0; i < 600; i++) {
      const done = await page.evaluate(() => document.getElementById('more-library').hidden);
      if (done) break;
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(40);
    }
    const ms = Date.now() - t0;
    const dom = await page.$$eval('#list-library article[data-eid]', arts => arts.map(a => ({
      id: a.dataset.eid,
      word: a.querySelector('.entry-word').textContent.trim(),
      src: [...a.querySelectorAll('.entry-meta .src-badge')].map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      senses: [...a.querySelectorAll('.sense')].map(s => {
        const txt = el => { const c = el.cloneNode(true); c.querySelectorAll('.ex-year').forEach(y => y.remove()); return c.textContent; };
        return { id: s.dataset.sid, def: s.querySelector('.sense-def').textContent.replace(/\s+/g, ' ').trim(), ens: [...s.querySelectorAll('.ex-en')].map(txt), zhs: [...s.querySelectorAll('.ex-zh')].map(txt) };
      }),
    })));
    const byId = new Map(dom.map(d => [d.id, d]));
    let missE = 0, missS = 0, badDef = 0, badEx = 0, badSrc = 0, badWord = 0, seen = 0;
    const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
    E.forEach(e => {
      const d = byId.get(e.entryId);
      if (!d) { missE++; return; }
      if (d.word !== e.headword) badWord++;
      if (d.src.length !== e.sources.length) badSrc++;
      const sm = new Map(d.senses.map(s => [s.id, s]));
      if (d.senses.length !== unitsOf(e).length) missS++;
      unitsOf(e).forEach(u => {
        const x = sm.get(u.senseId);
        if (!x) { missS++; return; }
        seen++;
        if (x.def !== ws(u.text)) badDef++;
        /* 學習單位的全部不重複例句（各年度），依顯示出處在前的順序 */
        const wantEn = u.examples.filter(z => z.en).map(z => ws(z.en)), wantZh = u.examples.filter(z => z.zh).map(z => ws(z.zh));
        if (JSON.stringify(x.ens.map(ws)) !== JSON.stringify(wantEn) || JSON.stringify(x.zhs.map(ws)) !== JSON.stringify(wantZh)) badEx++;
      });
    });
    await page.evaluate(async () => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting('expandAll', false); });
    return { ok: dom.length === E.length && !missE && !missS && !badDef && !badEx && !badSrc && !badWord && seen === totalSenses,
      detail: `畫面詞條 ${dom.length}、字義 ${seen}；缺詞條 ${missE}、缺字義 ${missS}、字義不符 ${badDef}、例句不符 ${badEx}、來源數不符 ${badSrc}、單字不符 ${badWord}；全部載入 ${ms} ms` };
  });

  /* ============================ 2. 年度、大題篩選 ============================ */
  await goLib();
  await step('T04', '篩選', '111～115 各年度篩選：詞條數與字義數', async () => {
    const det = [];
    let ok = true;
    for (const y of lex.years) {
      await page.click(chip('years', y)); await page.waitForTimeout(150);
      const c = await counts();
      const ex = expectSenses((e, s) => s.year === y, true);
      if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
      det.push(`${y}:${c.entries}/${c.senses}${c.entries === ex.entries && c.senses === ex.senses ? '' : `≠${ex.entries}/${ex.senses}`}`);
      await page.click(chip('years', y)); await page.waitForTimeout(100);
    }
    return { ok, detail: det.join('，') };
  });
  await step('T05', '篩選', '六大題篩選：詞條數與字義數', async () => {
    const det = [];
    let ok = true;
    for (const p of lex.parts) {
      await page.click(chip('parts', p.code)); await page.waitForTimeout(150);
      const c = await counts();
      const ex = expectSenses((e, s) => { const src = senseSrc(e, s); return src && src.part && src.part.code === p.code; }, true);
      if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
      det.push(`${p.label}:${c.entries}/${c.senses}${c.entries === ex.entries && c.senses === ex.senses ? '' : `≠${ex.entries}/${ex.senses}`}`);
      await page.click(chip('parts', p.code)); await page.waitForTimeout(100);
    }
    return { ok, detail: det.join('，') };
  });
  await step('T06', '篩選', '多年度＋多大題複選（112、114 × 綜合測驗、閱讀測驗）', async () => {
    for (const s of [chip('years', 112), chip('years', 114), chip('parts', 'cloze'), chip('parts', 'reading')]) { await page.click(s); await page.waitForTimeout(100); }
    const c = await counts();
    const ex = expectSenses((e, s) => { const src = senseSrc(e, s); return [112, 114].includes(s.year) && src && ['cloze', 'reading'].includes(src.part.code); }, true);
    await clearAll();
    return { ok: c.entries === ex.entries && c.senses === ex.senses, detail: `${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}）` };
  });

  /* ============================ 3. 交叉篩選 ============================ */
  await step('T07', '篩選', '交叉篩選：113＋綜合測驗＋延伸字義＋名詞', async () => {
    for (const s of [chip('years', 113), chip('parts', 'cloze'), chip('kinds', 'extended'), chip('posGroups', 'n')]) { await page.click(s); await page.waitForTimeout(100); }
    const c = await counts();
    const ex = expectSenses((e, s) => { const src = senseSrc(e, s); return s.year === 113 && src && src.part.code === 'cloze' && s.kind === 'extended' && sGroups(s).includes('n'); });
    const chips = await page.$$eval('#active-library .chip', a => a.length);
    await clearAll();
    return { ok: c.entries === ex.entries && c.senses === ex.senses && chips === 4, detail: `${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}），已套用條件 ${chips} 個` };
  });
  await step('T08', '篩選', '詞條層條件：片語、4 個以上字義、多詞性、歷屆重複、字母 C', async () => {
    const det = [];
    let ok = true;
    const cases = [
      [[chip('types', 'phrase')], e => e.type === 'phrase' && e.subtype === 'phrase', '片語／詞組'],
      [[chip('types', 'word')], e => e.type === 'word', '單字'],
      [[chip('minSenses', 4)], e => unitsOf(e).length >= 4, '4 個以上字義'],
      [[chip('repeated', true)], e => yearsOf(e).length >= 2, '歷屆重複'],
      [[chip('multiPos', true)], e => new Set((e.pos || []).map(p => p.toLowerCase()).filter(p => p !== 'phr' && p !== 'idiom').map(p => ['v', 'vt', 'vi', 'linking-v', 'pp'].includes(p) ? 'v' : p)).size >= 2, '多詞性'],
      [[chip('repeated', true), chip('minSenses', 3)], e => yearsOf(e).length >= 2 && unitsOf(e).length >= 3, '重複＋3 個以上字義'],
    ];
    for (const [sels, pred, label] of cases) {
      for (const s of sels) { await page.click(s); await page.waitForTimeout(100); }
      const c = await counts();
      const exE = E.filter(pred);
      const exS = exE.reduce((n, e) => n + unitsOf(e).length, 0);
      if (c.entries !== exE.length || c.senses !== exS) ok = false;
      det.push(`${label} ${c.entries}/${c.senses}${c.entries === exE.length && c.senses === exS ? '' : `≠${exE.length}/${exS}`}`);
      await clearAll();
    }
    await page.click('#letters-library [data-letter="c"]'); await page.waitForTimeout(150);
    const c = await counts();
    const words = await page.$$eval('#list-library .entry-word', a => a.map(x => x.textContent.trim().toLowerCase()));
    const exC = E.filter(e => norm(e.headword).replace(/^[^a-z0-9]+/, '')[0] === 'c').length;
    if (c.entries !== exC || !words.every(w => w.replace(/^[^a-z0-9]+/, '').startsWith('c'))) ok = false;
    det.push(`字母 C ${c.entries}（預期 ${exC}）`);
    await page.click('#letters-library [data-letter=""]'); await page.waitForTimeout(150);
    return { ok, detail: det.join('，') };
  });
  await step('T09', '篩選', '一鍵清除所有篩選條件', async () => {
    for (const s of [chip('years', 111), chip('parts', 'vocab'), chip('kinds', 'original')]) { await page.click(s); await page.waitForTimeout(80); }
    const before = await counts();
    await page.click('#active-library [data-act="clear-all"]'); await page.waitForTimeout(200);
    const after = await counts();
    const active = await page.isHidden('#active-library');
    return { ok: before.entries < E.length && after.entries === E.length && after.senses === totalSenses && active, detail: `${before.entries} → ${after.entries}` };
  });

  /* ============================ 4. 英文、中文搜尋 ============================ */
  await step('T10', '搜尋', '英文搜尋（只搜英文單字）：abandon、take', async () => {
    await setScopes(['en']);
    const det = []; let ok = true;
    for (const q of ['abandon', 'take']) {
      await setQ(q);
      const c = await counts();
      const ex = expectEnSearch(q);
      if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
      det.push(`${q}：${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}）`);
    }
    const marks = await page.$$eval('#list-library mark', a => a.length);
    if (!marks) ok = false;
    return { ok, detail: det.join('，') + `；醒目標示 ${marks} 處` };
  });
  await step('T11', '搜尋', '中文搜尋（只搜中文意思）：放棄、經濟', async () => {
    await setScopes(['zh']);
    const det = []; let ok = true;
    for (const q of ['放棄', '經濟']) {
      await setQ(q);
      const c = await counts();
      const ex = expectSenses((e, s) => String(s.text).includes(q));
      if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
      det.push(`${q}：${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}）`);
    }
    return { ok, detail: det.join('，') };
  });
  await step('T12', '搜尋', '例句、詞性、學測來源搜尋與清除搜尋', async () => {
    let ok = true; const det = [];
    await setScopes(['ex']); await setQ('environment');
    let c = await counts();
    let ex = expectSenses((e, s) => s.example && (norm(s.example.en).includes('environment') || norm(s.example.zh).includes('environment')));
    if (c.entries !== ex.entries) ok = false;
    const exOpen = await page.$$eval('#list-library .sense-ex', a => a.length);
    det.push(`例句 environment ${c.entries}（預期 ${ex.entries}），自動展開例句 ${exOpen} 則`);
    await setScopes(['pos']); await setQ('adv.');
    c = await counts();
    ex = expectSenses((e, s) => (s.pos || []).some(p => p.toLowerCase().startsWith('adv')));
    if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
    det.push(`詞性 adv. ${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}）`);
    await setScopes(['src']); await setQ('113學測');
    c = await counts();
    ex = expectSenses((e, s) => s.year === 113, true);
    if (c.entries !== ex.entries || c.senses !== ex.senses) ok = false;
    det.push(`來源 113學測 ${c.entries}/${c.senses}（預期 ${ex.entries}/${ex.senses}）`);
    await page.click('[data-act="clear-q"]'); await page.waitForTimeout(300);
    await setScopes(['en', 'zh', 'pos', 'ex', 'src']);
    c = await counts();
    if (c.entries !== E.length) ok = false;
    det.push(`清除後 ${c.entries}`);
    return { ok, detail: det.join('，') };
  });
  await step('T13', '安全', '搜尋輸入不會被當成 HTML 執行', async () => {
    await page.evaluate(() => { window.__xss = 0; });
    await setQ('<img src=x onerror="window.__xss=1">');
    const img = await page.$$eval('#main img', a => a.length);
    const x = await page.evaluate(() => window.__xss);
    await setQ('');
    return { ok: img === 0 && x === 0, detail: `img 元素 ${img}、執行 ${x}` };
  });

  /* ============================ 5. 個別字義熟悉度 ============================ */
  const multi = E.find(e => e.senses.length === 3 && e.type === 'word');
  const multiSel = `#list-library [data-eid="${multi.entryId}"]`;
  async function showEntry(e) {
    await setScopes(['en', 'zh', 'pos', 'ex', 'src']);
    await page.fill('#q-library', e.headword); await page.waitForTimeout(400);
    await page.waitForSelector(`#list-library [data-eid="${e.entryId}"]`);
  }
  await step('T14', '熟悉度', '每個字義獨立標記；詞條熟悉度依「最低字義」計算', async () => {
    await showEntry(multi);
    const [s1, s2, s3] = multi.senses.map(s => s.senseId);
    await page.click(`${multiSel} [data-act="slv"][data-sid="${s1}"][data-v="4"]`); await page.waitForTimeout(150);
    const lv1 = await page.textContent(`${multiSel} .lv-now`);
    await page.click(`${multiSel} [data-act="slv"][data-sid="${s2}"][data-v="2"]`); await page.waitForTimeout(150);
    await page.click(`${multiSel} [data-act="slv"][data-sid="${s3}"][data-v="3"]`); await page.waitForTimeout(150);
    const lv2 = await page.textContent(`${multiSel} .lv-now`);
    const levels = await page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); return ids.map(id => st.getSenseLevel(id)); }, [s1, s2, s3]);
    const pressed = await page.getAttribute(`${multiSel} [data-act="slv"][data-sid="${s1}"][data-v="4"]`, 'aria-pressed');
    const count = await page.textContent(`${multiSel} .lv-count`);
    return { ok: lv1.includes('尚未學習') && lv2.includes('模糊印象') && levels.join() === '4,2,3' && pressed === 'true' && count.includes('3/3'),
      detail: `「${multi.headword}」字義 = ${levels.join('、')}；只標 1 個時詞條=${lv1.trim()}，全部標記後=${lv2.trim()}` };
  });
  await step('T15', '熟悉度', '整個單字批次標記、取消標記（再按一次）、復原按鈕與 Ctrl＋Z', async () => {
    const ids = multi.senses.map(s => s.senseId);
    const get = () => page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); return ids.map(id => st.getSenseLevel(id)).join(','); }, ids);
    await page.click(`${multiSel} .lv-actions [data-act="lv"][data-v="1"]`); await page.waitForTimeout(150);
    const a = await get();
    await page.click('[data-act="undo"]'); await page.waitForTimeout(150);
    const b = await get();
    await page.click(`${multiSel} [data-act="slv"][data-sid="${ids[0]}"][data-v="4"]`); await page.waitForTimeout(150); // 再按一次＝取消
    const c = await get();
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
    const d = await get();
    await page.click(`${multiSel} [data-act="clear"]`); await page.waitForTimeout(150);
    const e = await get();
    const rec0 = await page.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); return st.getSenseRec(id); }, ids[0]);
    await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
    const f = await get();
    return { ok: a === '1,1,1' && b === '4,2,3' && c === '0,2,3' && d === '4,2,3' && e === '0,0,0' && f === '4,2,3' && rec0.firstStudiedAt === null,
      detail: `全部不熟悉 ${a} → 復原 ${b} → 再按取消 ${c} → Ctrl+Z ${d} → 取消標記 ${e} → 復原 ${f}` };
  });
  await step('T16', '熟悉度', '批次選取多個詞條標記熟悉度與復原', async () => {
    await page.fill('#q-library', ''); await page.waitForTimeout(300);
    await page.click('[data-act="select-mode"]');
    const ids = await page.$$eval('#list-library article[data-eid]', a => a.slice(0, 3).map(x => x.dataset.eid));
    const before = await page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); const d = (await import(new URL('js/data.js', location.href).href)).getData(); return ids.map(id => d.byId.get(id).senses.map(s => st.getSenseLevel(s.senseId)).join('')); }, ids);
    for (const id of ids) await page.click(`#list-library [data-eid="${id}"] .entry-check`);
    const selText = await page.textContent('#selbar-library .sel-count');
    await page.click('#selbar-library [data-sel="level"][data-v="2"]'); await page.waitForTimeout(200);
    const levels = await page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); const d = (await import(new URL('js/data.js', location.href).href)).getData(); return ids.map(id => d.byId.get(id).senses.map(s => st.getSenseLevel(s.senseId)).join('')); }, ids);
    await page.click('[data-act="undo"]'); await page.waitForTimeout(200);
    const after = await page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); const d = (await import(new URL('js/data.js', location.href).href)).getData(); return ids.map(id => d.byId.get(id).senses.map(s => st.getSenseLevel(s.senseId)).join('')); }, ids);
    await page.click('#selbar-library [data-sel="done"]');
    return { ok: selText.includes('3') && levels.every(x => /^2+$/.test(x)) && after.join() === before.join(), detail: `${selText.trim()}；標記前 ${before.join(' / ')} → 全部模糊印象 ${levels.join(' / ')} → 復原 ${after.join(' / ')}` };
  });
  await step('T17', '熟悉度', '只標記符合篩選的字義（批次＋篩選）', async () => {
    await page.click(chip('kinds', 'original')); await page.waitForTimeout(150);
    await page.fill('#q-library', multi.headword); await page.waitForTimeout(400);
    await page.click('[data-act="select-mode"]');
    await page.click('#selbar-library [data-sel="all"]');
    const only = await page.isChecked('#selbar-library [data-sel="only"]');
    await page.click('#selbar-library [data-sel="level"][data-v="1"]'); await page.waitForTimeout(200);
    const lv = await page.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); return ids.map(id => st.getSenseLevel(id)); }, multi.senses.map(s => s.senseId));
    const exp = multi.senses.map(s => s.kind === 'original' ? 1 : null);
    await page.click('[data-act="undo"]'); await page.waitForTimeout(150);
    await page.click('#selbar-library [data-sel="done"]');
    await clearAll(); await page.fill('#q-library', ''); await page.waitForTimeout(300);
    const ok = only && lv.every((v, i) => exp[i] === null ? v !== 1 : v === 1);
    return { ok, detail: `原題字義設為不熟悉，延伸字義不變：${lv.join(',')}` };
  });

  /* ============================ 6. 收藏同步 ============================ */
  const favE = E.find(e => e.senses.length === 2 && e.entryId !== multi.entryId);
  const favSenseE = E.find(e => e.senses.length >= 4 && e.entryId !== multi.entryId);
  await step('T18', '收藏', '詞條收藏與字義收藏各自獨立，並即時同步到導覽、我的單字本與總覽', async () => {
    await showEntry(favE);
    await page.click(`#list-library [data-eid="${favE.entryId}"] .entry-head [data-act="fav"]`); await page.waitForTimeout(150);
    await showEntry(favSenseE);
    const sid = favSenseE.senses[1].senseId;
    await page.click(`#list-library [data-eid="${favSenseE.entryId}"] [data-act="sfav"][data-sid="${sid}"]`); await page.waitForTimeout(150);
    const navCount = (await page.textContent('#side-nav a[href="#/my"] .count')).trim();
    const lvl = await page.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); return st.getSenseLevel(id); }, sid);
    await goLib('my');
    const c = await counts('my');
    const ids = await page.$$eval('#list-my [data-eid]', a => a.map(x => x.dataset.eid));
    await go('#/', '.home-stats, .stats');
    const favTile = (await page.textContent('[data-stat="fav"] .stat-value')).replace(/\D/g, '');
    return { ok: navCount === '2' && c.entries === 2 && ids.includes(favE.entryId) && ids.includes(favSenseE.entryId) && favTile === '2' && lvl === 0,
      detail: `導覽計數 ${navCount}；我的單字本 ${c.entries} 個詞條（${ids.join('、')}）；總覽收藏 ${favTile}；收藏不改變熟悉度（${lvl}）` };
  });
  await step('T19', '收藏', '跨分頁同步：另一個分頁收藏後，本頁自動更新', async () => {
    const p2 = await ctx.newPage(); watch(p2, 'tab2');
    await p2.goto(base + '#/library'); await p2.waitForSelector('#count-library [data-count="entries"]');
    const target = E.find(e => ![favE.entryId, favSenseE.entryId, multi.entryId].includes(e.entryId) && e.senses.length === 2);
    await p2.fill('#q-library', target.headword); await p2.waitForTimeout(400);
    await p2.click(`#list-library [data-eid="${target.entryId}"] .entry-head [data-act="fav"]`); await p2.waitForTimeout(600);
    const nav = (await page.textContent('#side-nav a[href="#/my"] .count')).trim();
    const fav = await page.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); return st.isEntryFav(id); }, target.entryId);
    await p2.click(`#list-library [data-eid="${target.entryId}"] .entry-head [data-act="fav"]`); await p2.waitForTimeout(600);
    const nav2 = (await page.textContent('#side-nav a[href="#/my"] .count')).trim();
    await p2.close();
    return { ok: nav === '3' && fav && nav2 === '2', detail: `另一分頁收藏 → 本頁計數 ${nav}；取消 → ${nav2}` };
  });
  await step('T20', '收藏', '我的單字本：搜尋、篩選與批次取消收藏（含字義收藏）', async () => {
    await goLib('my');
    await page.fill('#q-my', favE.headword); await page.waitForTimeout(400);
    const c1 = await counts('my');
    await page.fill('#q-my', ''); await page.waitForTimeout(300);
    await page.click('[data-act="select-mode"]');
    await page.click('#selbar-my [data-sel="all"]');
    await page.click('#selbar-my [data-sel="unfav"]'); await page.waitForTimeout(200);
    const left = await page.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allEntryRecs().filter(r => r.fav).length + st.allSenseRecs().filter(r => r.fav).length; });
    await page.click('[data-act="undo"]'); await page.waitForTimeout(200);
    const back = await page.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allEntryRecs().filter(r => r.fav).length + st.allSenseRecs().filter(r => r.fav).length; });
    await page.click('#selbar-my [data-sel="done"]');
    return { ok: c1.entries === 1 && left === 0 && back === 2, detail: `搜尋 ${c1.entries} 筆；批次取消後剩 ${left}；復原後 ${back}` };
  });

  /* ============================ 7. 重新整理後保留 ============================ */
  const snapshot = async () => page.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return JSON.stringify({ e: st.allEntryRecs().filter(r => r.fav).map(r => r.id).sort(), s: st.allSenseRecs().filter(r => r.level || r.fav).map(r => [r.id, r.level, r.fav, !!r.firstStudiedAt, !!r.lastStudiedAt]).sort() }); });
  await step('T21', '保存', '重新整理、關閉後重新開啟：熟悉度、收藏、學習時間皆保留', async () => {
    const before = await snapshot();
    await page.reload(); await page.waitForSelector('.view');
    await page.waitForTimeout(300);
    const after = await snapshot();
    const p3 = await ctx.newPage(); watch(p3, 'reopen');
    await page.close();
    await p3.goto(base + '#/'); await p3.waitForSelector('.home-stats, .stats');
    const reopened = await p3.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return JSON.stringify({ e: st.allEntryRecs().filter(r => r.fav).map(r => r.id).sort(), s: st.allSenseRecs().filter(r => r.level || r.fav).map(r => [r.id, r.level, r.fav, !!r.firstStudiedAt, !!r.lastStudiedAt]).sort() }); });
    global.page2 = p3;
    return { ok: before === after && before === reopened && before.length > 20, detail: `紀錄 ${JSON.parse(before).s.length} 筆字義、${JSON.parse(before).e.length} 筆詞條收藏` };
  });
  let P = global.page2;
  async function snap2() { return P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return JSON.stringify({ e: st.allEntryRecs().filter(r => r.fav).map(r => r.id).sort(), s: st.allSenseRecs().filter(r => r.level || r.fav).map(r => [r.id, r.level, r.fav]).sort() }); }); }
  await step('T22', '保存', 'IndexedDB 被清除時由 localStorage 備份還原；反之亦然', async () => {
    const before = await snap2();
    await P.evaluate(() => new Promise(r => { const req = indexedDB.deleteDatabase('gsat-vocabulary-lab'); req.onsuccess = req.onerror = req.onblocked = () => r(); }));
    await P.reload(); await P.waitForSelector('.home-stats, .stats'); await P.waitForTimeout(500);
    const a = await snap2();
    await P.evaluate(() => localStorage.removeItem('gsatVocabLab.progressBackup.v1'));
    await P.reload(); await P.waitForSelector('.home-stats, .stats'); await P.waitForTimeout(500);
    const b = await snap2();
    const lsBack = await P.evaluate(() => !!localStorage.getItem('gsatVocabLab.progressBackup.v1'));
    return { ok: a === before && b === before && lsBack, detail: '刪除 IndexedDB → 由備份還原；刪除 localStorage 備份 → 由 IndexedDB 還原並重建備份' };
  });
  await step('T23', '保存', '專屬儲存名稱、預留資料表；單純瀏覽不會被視為已學習', async () => {
    const info = await P.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('gsat-vocabulary-lab'); r.onsuccess = () => res(r.result); r.onerror = rej; });
      const stores = [...db.objectStoreNames]; db.close();
      const keys = Object.keys(localStorage);
      return { stores, keys, bad: keys.filter(k => !k.startsWith('gsatVocabLab.')) };
    });
    const need = ['entryStates', 'senseStates', 'reviewStates', 'reviewLogs', 'quizResults', 'studyPlans', 'wordLists', 'meta'];
    // 瀏覽：開啟字庫、捲動、開啟詳細內容，不應增加已學習字義
    const learned0 = await P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allSenseRecs().filter(r => r.level > 0).length; });
    await P.goto(base + '#/library'); await P.waitForSelector('#list-library [data-eid]');
    await P.evaluate(() => window.scrollTo(0, 3000)); await P.waitForTimeout(900);
    await P.click('[data-view="compact"]'); await P.click('#list-library .tile .tile-main'); await P.waitForTimeout(300); await P.keyboard.press('Escape');
    await P.click('[data-view="card"]');
    const learned1 = await P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allSenseRecs().filter(r => r.level > 0).length; });
    return { ok: need.every(n => info.stores.includes(n)) && !info.bad.length && learned0 === learned1,
      detail: `IndexedDB「gsat-vocabulary-lab」：${info.stores.join('、')}；localStorage：${info.keys.join('、')}；瀏覽前後已學習字義 ${learned0} → ${learned1}` };
  });

  /* ============================ 8. 備份與還原 ============================ */
  let exported = null;
  await step('T24', '備份', '匯出 JSON：含格式版本、字庫版本與穩定 ID', async () => {
    await P.goto(base + '#/settings?section=privacy'); await P.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([P.waitForEvent('download'), P.click('[data-act="export"]')]);
    const file = path.join(out, 'export.json');
    await dl.saveAs(file);
    exported = JSON.parse(fs.readFileSync(file, 'utf8'));
    const idsOk = exported.senses.every(s => /^R\d{3}-\d{4}-(O|X\d+)$/.test(s.id) && /^E\d+$/.test(s.entryId)) && exported.entries.every(r => /^E\d+$/.test(r.id));
    return { ok: exported.format === 'gsat-vocabulary-lab/progress' && exported.formatVersion >= 6 && exported.dataset && exported.dataset.dataVersion && idsOk && exported.senses.length > 0,
      detail: `檔名 ${dl.suggestedFilename()}；format=${exported.format} v${exported.formatVersion}；字庫 ${exported.dataset.dataVersion}；字義紀錄 ${exported.senses.length}、詞條紀錄 ${exported.entries.length}` };
  });
  await step('T25', '備份', '清除紀錄需二次確認（輸入「清除」），清除後歸零', async () => {
    await P.click('[data-act="clear"]');
    await P.click('.modal-actions .btn.danger-solid'); // 繼續
    await P.waitForSelector('#confirm-clear');
    await P.fill('#confirm-clear', '錯字');
    await P.click('.modal-actions .btn.danger-solid');
    const errShown = await P.isVisible('#confirm-err');
    await P.fill('#confirm-clear', '清除');
    await P.click('.modal-actions .btn.danger-solid'); await P.waitForTimeout(400);
    const n = await P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allEntryRecs().length + st.allSenseRecs().length; });
    await P.goto(base + '#/'); await P.waitForSelector('.home-stats, .stats');
    const learned = (await P.textContent('[data-stat="learnedEntries"] .stat-value')).trim();
    const fav = (await P.textContent('[data-stat="fav"] .stat-value')).replace(/\D/g, '');
    return { ok: errShown && n === 0 && learned === '0' && fav === '0', detail: `輸入錯誤時擋下；清除後紀錄 ${n} 筆、總覽已學習 ${learned}、收藏 ${fav}` };
  });
  async function importFile(file, mode, opts = {}) {
    await P.goto(base + '#/settings?section=privacy'); await P.waitForSelector('#import-file', { state: 'attached' });
    await P.setInputFiles('#import-file', file);
    await P.waitForSelector('.modal');
    const title = await P.textContent('.modal h2');
    if (title.includes('無法匯入')) { const msg = await P.textContent('.modal-body'); await P.click('.modal-actions .btn'); return { rejected: true, msg }; }
    await P.check(`input[name="imode"][value="${mode}"]`);
    await P.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await P.waitForSelector('.modal h2:text("確定要覆蓋目前紀錄？")'); await P.click('.modal-actions .btn.danger-solid'); }
    await P.waitForTimeout(500);
    return { rejected: false };
  }
  await step('T26', '備份', '匯入（合併）後完整還原', async () => {
    await importFile(path.join(out, 'export.json'), 'merge');
    const s = await snap2();
    const o = JSON.parse(s);
    const exp = { e: exported.entries.filter(r => r.fav).map(r => r.id).sort(), s: exported.senses.filter(r => r.level || r.fav).map(r => [r.id, r.level, r.fav]).sort() };
    return { ok: JSON.stringify(o) === JSON.stringify(exp), detail: `還原 ${o.s.length} 筆字義、${o.e.length} 筆詞條收藏` };
  });
  await step('T27', '備份', '合併以較新紀錄為準；覆蓋會先清除再匯入', async () => {
    const sid = multi.senses[0].senseId;
    // 本機把字義改成「不熟悉」（較新），再合併舊備份 → 應保留本機
    await P.evaluate(async ([sid, eid]) => { const st = await import(new URL('js/store.js', location.href).href); st.change([{ kind: 'sense', id: sid, entryId: eid, level: 1 }], 't'); }, [sid, multi.entryId]);
    const extraE = E.find(e => ![favE.entryId, favSenseE.entryId, multi.entryId].includes(e.entryId));
    await P.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); st.change([{ kind: 'entry', id, fav: true }], 't'); }, extraE.entryId);
    await P.waitForTimeout(400);
    await importFile(path.join(out, 'export.json'), 'merge');
    const merged = await P.evaluate(async ([sid, id]) => { const st = await import(new URL('js/store.js', location.href).href); return [st.getSenseLevel(sid), st.isEntryFav(id)]; }, [sid, extraE.entryId]);
    await importFile(path.join(out, 'export.json'), 'replace');
    const replaced = await P.evaluate(async ([sid, id]) => { const st = await import(new URL('js/store.js', location.href).href); return [st.getSenseLevel(sid), st.isEntryFav(id)]; }, [sid, extraE.entryId]);
    return { ok: merged[0] === 1 && merged[1] === true && replaced[0] === 4 && replaced[1] === false, detail: `合併後保留本機較新紀錄 ${JSON.stringify(merged)}；覆蓋後回到備份內容 ${JSON.stringify(replaced)}` };
  });
  await step('T28', '備份', '格式驗證：拒絕非本網站檔案、版本過新、損毀 JSON', async () => {
    const bad1 = path.join(out, 'bad-format.json'); fs.writeFileSync(bad1, JSON.stringify({ format: 'other', entries: [], senses: [] }));
    const bad2 = path.join(out, 'bad-version.json'); fs.writeFileSync(bad2, JSON.stringify({ ...exported, formatVersion: 99 }));
    const bad3 = path.join(out, 'bad-json.json'); fs.writeFileSync(bad3, '{ not json');
    const before = await snap2();
    const r1 = await importFile(bad1, 'merge'), r2 = await importFile(bad2, 'merge'), r3 = await importFile(bad3, 'merge');
    const after = await snap2();
    return { ok: r1.rejected && r2.rejected && r3.rejected && before === after, detail: [r1, r2, r3].map(r => (r.msg || '').trim().slice(0, 28)).join('｜') };
  });

  /* ============================ 9. 學習總覽數字正確 ============================ */
  await step('T29', '總覽', '學習總覽各項數字與獨立計算一致', async () => {
    // 再加幾筆紀錄，涵蓋已熟練詞條
    const mastered = E.find(e => e.senses.length === 2 && ![favE.entryId, favSenseE.entryId, multi.entryId].includes(e.entryId));
    await P.evaluate(async e => { const st = await import(new URL('js/store.js', location.href).href); st.change(e.senses.map(s => ({ kind: 'sense', id: s.senseId, entryId: e.entryId, level: 4 })), 't'); }, { entryId: mastered.entryId, senses: mastered.senses.map(s => ({ senseId: s.senseId })) });
    await P.waitForTimeout(300);
    await P.goto(base + '#/'); await P.waitForSelector('.home-stats, .stats'); await openDetails(P);
    const recs = await P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return { s: st.allSenseRecs(), e: st.allEntryRecs() }; });
    const L = new Map(recs.s.map(r => [r.id, r.level])); const SF = new Set(recs.s.filter(r => r.fav).map(r => r.id)); const EF = new Set(recs.e.filter(r => r.fav).map(r => r.id));
    const lv = s => L.get(s.senseId) || 0;
    const exp = {
      entries: E.length, senses: totalSenses,
      learnedEntries: E.filter(e => unitsOf(e).some(s => lv(s) > 0)).length,
      masteredEntries: E.filter(e => unitsOf(e).every(s => lv(s) === 4)).length,
      masteredSenses: E.reduce((n, e) => n + unitsOf(e).filter(s => lv(s) === 4).length, 0),
      unlearned: E.filter(e => !unitsOf(e).some(s => lv(s) > 0)).length,
      fav: E.filter(e => EF.has(e.entryId) || unitsOf(e).some(s => SF.has(s.senseId))).length,
    };
    exp.mastery = (() => { const n = exp.masteredSenses, d = totalSenses; if (!n) return '0%'; const v = n / d * 100; return v < 1 ? '<1%' : Math.floor(v) + '%'; })();
    const got = {};
    /* v8.4.0：全部詞條／字義在「字庫與學習進度」四格（data-hstat），字義掌握率在「已熟練字義」的說明行 */
    for (const k of ['entries', 'senses']) got[k] = Number((await P.textContent(`[data-hstat="${k}"] .home-stat-value b`)).replace(/[^\d]/g, ''));
    for (const k of ['learnedEntries', 'masteredEntries', 'masteredSenses', 'unlearned', 'fav']) got[k] = Number((await P.textContent(`[data-stat="${k}"] .stat-value`)).replace(/[^\d]/g, ''));
    got.mastery = (await P.textContent('[data-stat="masteredSenses"] .stat-foot')).replace(/^\s*字義掌握率\s*/, '').trim();
    const ok = Object.keys(exp).every(k => String(exp[k]) === String(got[k]));
    // 各年度
    const yrows = await P.$$eval('.year-table tbody tr', rows => rows.map(r => [...r.querySelectorAll('td')].slice(0, 4).map(td => td.textContent.replace(/[^\d%<]/g, ''))));
    let yearOk = true;
    lex.years.forEach((y, i) => {
      /* 各年度：該年度出現的學習單位（跨年度的同一義項在每個出現年度各算一次） */
      const ss = E.flatMap(e => unitsOf(e).filter(u => u.years.includes(y)));
      const ents = E.filter(e => unitsOf(e).some(u => u.years.includes(y))).length;
      const exRow = [String(ents), String(ss.length), String(ss.filter(s => lv(s) > 0).length)];
      if (!yrows[i] || yrows[i][0] !== exRow[0] || yrows[i][1] !== exRow[1] || yrows[i][2] !== exRow[2]) yearOk = false;
    });
    await P.screenshot({ path: path.join(shots, 'desktop-dashboard-with-records.png'), fullPage: true });
    return { ok: ok && yearOk, detail: `頁面 ${JSON.stringify(got)}；預期 ${JSON.stringify(exp)}；各年度表 ${yearOk ? '一致' : '不一致'}` };
  });
  await step('T30', '總覽', '接續上次瀏覽：回到字庫並定位到同一個詞條', async () => {
    await P.goto(base + '#/library'); await P.waitForSelector('#list-library [data-eid]');
    await P.fill('#q-library', ''); await P.waitForTimeout(300);
    const clr = await P.$('.filter-panel [data-act="clear-all"]:not([disabled])'); if (clr) { await clr.click(); await P.waitForTimeout(200); }
    const scrollInfo = await P.evaluate(() => { window.scrollTo(0, 5200); return { y: scrollY, h: document.body.scrollHeight, n: document.querySelectorAll('#list-library [data-eid]').length }; });
    await P.waitForTimeout(1200);
    const lv = await P.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.lastView.v1') || 'null'));
    await P.goto(base + '#/'); await openDetails(P); await P.waitForSelector('.resume');
    if (!(await P.$('.resume-word'))) return { ok: false, detail: `沒有上次瀏覽：${JSON.stringify(scrollInfo)} lv=${JSON.stringify(lv)} ${await P.textContent('.resume')}` };
    const shown = await P.textContent('.resume-word');
    await P.click('[data-act="resume"]'); await P.waitForTimeout(800);
    const focused = await P.evaluate(() => document.activeElement && document.activeElement.dataset.eid);
    const inView = await P.evaluate(id => { const el = document.querySelector(`#list-library [data-eid="${id}"]`); if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, lv && lv.entryId);
    return { ok: !!lv && shown === lv.headword && focused === lv.entryId && inView, detail: `上次瀏覽 ${lv && lv.headword}（${lv && lv.entryId}）→ 點「繼續」後定位並聚焦` };
  });
  await step('T31', '總覽', '快速進入不熟悉單字清單（v8.4.0：詳細學習統計 › 字義熟悉度分布「不熟悉」）', async () => {
    const weakE = E.filter(e => e.senses.length >= 3)[5];
    await P.evaluate(async e => { const st = await import(new URL('js/store.js', location.href).href); st.change([{ kind: 'sense', id: e.senses[1].senseId, entryId: e.entryId, level: 1 }], 't'); }, { entryId: weakE.entryId, senses: weakE.senses.map(s => ({ senseId: s.senseId })) });
    await P.goto(base + '#/'); await openDetails(P); await P.waitForSelector('.dist-item[data-level="1"]');
    await P.click('.dist-item[data-level="1"]'); await P.waitForSelector('#count-library [data-count="entries"]'); await P.waitForTimeout(200);
    const c = { entries: Number((await P.textContent('#count-library [data-count="entries"]')).replace(/\D/g, '')), senses: Number((await P.textContent('#count-library [data-count="senses"]')).replace(/\D/g, '')) };
    const recs = await P.evaluate(async () => { const st = await import(new URL('js/store.js', location.href).href); return st.allSenseRecs().filter(r => r.level === 1).map(r => r.id); });
    const set = new Set(recs);
    const ex = expectSenses((e, s) => set.has(s.senseId));
    const pressed = await P.getAttribute('.filter-panel button[data-f="levels"][data-v="1"]', 'aria-pressed');
    await P.click('.filter-panel [data-act="clear-all"]');
    return { ok: c.entries >= 1 && c.entries === ex.entries && c.senses === ex.senses && pressed === 'true', detail: `${c.entries} 個詞條、${c.senses} 個字義（預期 ${ex.entries}/${ex.senses}）` };
  });
  await step('T32', '保存', '上次使用的篩選條件與排序在重新整理後保留', async () => {
    await P.goto(base + '#/library'); await P.waitForSelector('#count-library [data-count="entries"]');
    await P.click('.filter-panel button[data-f="years"][data-v="115"]'); await P.click('.filter-panel button[data-f="kinds"][data-v="original"]');
    await P.selectOption('#sort-library', 'freq'); await P.waitForTimeout(400);
    const a = await P.textContent('#count-library');
    await P.reload(); await P.waitForSelector('#count-library [data-count="entries"]');
    const b = await P.textContent('#count-library');
    const sort = await P.inputValue('#sort-library');
    const first = await P.$eval('#list-library [data-eid]', el => el.dataset.eid);
    const exFirst = E.filter(e => e.senses.some(s => s.year === 115 && s.kind === 'original')).sort((x, y) => (y.sources.length - x.sources.length) || (yearsOf(y).length - yearsOf(x).length))[0];
    const firstFreq = E.find(e => e.entryId === first).sources.length;
    await P.click('#active-library [data-act="clear-all"]'); await P.selectOption('#sort-library', 'alpha'); await P.waitForTimeout(300);
    return { ok: a === b && sort === 'freq' && firstFreq === exFirst.sources.length, detail: `重新整理前後：${a.trim()}；排序 ${sort}（第一個詞條出現 ${firstFreq} 次）` };
  });
  await step('T33', '排序', 'A–Z、Z–A、年度、題號、熟悉度、出現頻率、隨機排序', async () => {
    const det = []; let ok = true;
    const firstWord = async () => P.$eval('#list-library [data-eid]', el => el.dataset.eid);
    await P.selectOption('#sort-library', 'alphaDesc'); await P.waitForTimeout(250);
    const z = await firstWord();
    const zHw = E.find(e => e.entryId === z).headword;
    const lastAlpha = E.slice().sort((a, b) => norm(a.headword).replace(/^[^a-z0-9]+/, '').localeCompare(norm(b.headword).replace(/^[^a-z0-9]+/, ''), 'en', { sensitivity: 'base' })).pop();
    if (zHw !== lastAlpha.headword) ok = false;
    det.push(`Z→A 第一個 ${zHw}`);
    await P.selectOption('#sort-library', 'yearNew'); await P.waitForTimeout(250);
    const ynId = await firstWord(); const yn = E.find(e => e.entryId === ynId);
    if (Math.max(...yearsOf(yn)) !== 115) ok = false;
    det.push(`年度新→舊 第一個 ${yn.headword}（${yearsOf(yn).join('/')}）`);
    await P.selectOption('#sort-library', 'question'); await P.waitForTimeout(250);
    const qId = await firstWord(); const q = E.find(e => e.entryId === qId);
    if (Math.min(...yearsOf(q)) !== 111) ok = false;
    det.push(`題號 第一個 ${q.headword}（${q.sources[0].year} ${q.sources[0].part.label} ${q.sources[0].src}）`);
    await P.selectOption('#sort-library', 'levelDesc'); await P.waitForTimeout(250);
    const ldId = await firstWord(); const ld = E.find(e => e.entryId === ldId);
    const lvAll = await P.evaluate(async ids => { const st = await import(new URL('js/store.js', location.href).href); return ids.map(id => st.getSenseLevel(id)); }, ld.senses.map(s => s.senseId));
    if (!lvAll.every(v => v === 4)) ok = false;
    det.push(`熟悉度高→低 第一個 ${ld.headword}（${lvAll.join(',')}）`);
    await P.selectOption('#sort-library', 'random'); await P.waitForTimeout(250);
    const r1 = await P.$$eval('#list-library [data-eid]', a => a.slice(0, 10).map(x => x.dataset.eid).join());
    await P.click('[data-act="reshuffle"]'); await P.waitForTimeout(250);
    const r2 = await P.$$eval('#list-library [data-eid]', a => a.slice(0, 10).map(x => x.dataset.eid).join());
    if (r1 === r2) ok = false;
    det.push('隨機＋重新洗牌順序改變');
    await P.selectOption('#sort-library', 'alpha'); await P.waitForTimeout(250);
    return { ok, detail: det.join('；') };
  });

  /* ============================ 10. 檢視模式、顯示選項、鍵盤 ============================ */
  await step('T34', '顯示', '卡片／清單／精簡三種模式與詳細內容面板', async () => {
    await P.click('[data-view="list"]'); await P.waitForSelector('#list-library .row');
    const rows = await P.$$eval('#list-library .row', a => a.length);
    await P.click('#list-library .row .row-main'); await P.waitForTimeout(200);
    const open = await P.$$eval('#list-library .row.open .sense', a => a.length);
    await P.screenshot({ path: path.join(shots, 'desktop-library-list.png') });
    await P.click('[data-view="compact"]'); await P.waitForSelector('#list-library .tile');
    const tiles = await P.$$eval('#list-library .tile', a => a.length);
    await P.screenshot({ path: path.join(shots, 'desktop-library-compact.png') });
    await P.click('#list-library .tile .tile-main'); await P.waitForSelector('.drawer.open .entry.in-sheet');
    const sheetSenses = await P.$$eval('.drawer.open .sense', a => a.length);
    await P.click('.drawer.open [data-act="sheet-next"]'); await P.waitForTimeout(200);
    const pos = await P.textContent('.drawer.open .sheet-pos');
    await P.screenshot({ path: path.join(shots, 'desktop-library-compact-detail.png') });
    await P.keyboard.press('Escape'); await P.waitForTimeout(300);
    await P.click('[data-view="card"]'); await P.waitForSelector('#list-library .entry');
    return { ok: rows >= 30 && open > 0 && tiles >= 30 && sheetSenses > 0 && pos.trim().startsWith('2 /'), detail: `清單 ${rows} 列（展開 ${open} 個字義）；精簡 ${tiles} 格；面板 ${sheetSenses} 個字義，下一個 → ${pos.trim()}` };
  });
  await step('T35', '顯示', '顯示／隱藏 7 種內容、展開全部；隱藏答案可個別點擊顯示', async () => {
    const setS = (k, v) => P.evaluate(async ([k, v]) => { const s = await import(new URL('js/settings.js', location.href).href); s.setSetting(k, v); }, [k, v]);
    const det = []; let ok = true;
    await setS('showMeaning', false); await P.waitForTimeout(200);
    const masks = await P.$$eval('#list-library .masked.mask-def', a => a.length);
    await P.click('#list-library .masked.mask-def'); await P.waitForTimeout(100);
    const masks2 = await P.$$eval('#list-library .masked.mask-def', a => a.length);
    if (!(masks > 0 && masks2 === masks - 1)) ok = false;
    det.push(`中文意思遮罩 ${masks} → 點一個後 ${masks2}`);
    await setS('showMeaning', true);
    await setS('showWord', false); await P.waitForTimeout(150);
    const w = await P.$$eval('#list-library .masked.mask-word', a => a.length);
    await P.focus('#list-library .masked.mask-word'); await P.keyboard.press('Enter'); await P.waitForTimeout(100);
    const w2 = await P.$$eval('#list-library .masked.mask-word', a => a.length);
    if (!(w > 0 && w2 === w - 1)) ok = false;
    det.push(`英文遮罩 ${w}（鍵盤 Enter 顯示 → ${w2}）`);
    await setS('showWord', true);
    await setS('showPos', false); await P.waitForTimeout(150);
    const p = await P.$$eval('#list-library .masked.mask-pos', a => a.length);
    await setS('showPos', true);
    if (!p) ok = false;
    await setS('expandAll', true); await P.waitForTimeout(150);
    const exAll = await P.$$eval('#list-library .sense-ex', a => a.length);
    /* v8.3.0：學習單位列出全部不重複例句（跨年度可能多於一句） */
    const shownSids = await P.$$eval('#list-library .sense', a => a.map(x => x.dataset.sid));
    const expectedEx = shownSids.reduce((n, sid) => n + (U.unitById.get(sid) ? U.unitById.get(sid).examples.length : 1), 0);
    await setS('showExEn', false); await setS('showExZh', false); await P.waitForTimeout(150);
    const exMasks = await P.$$eval('#list-library .sense-ex .masked', a => a.length);
    await setS('showExEn', true); await setS('showExZh', true);
    await setS('expandAll', false); await P.waitForTimeout(150);
    const exNone = await P.$$eval('#list-library .sense-ex', a => a.length);
    if (!(exAll === expectedEx && exMasks === exAll * 2 && exNone === 0)) ok = false;
    det.push(`詞性遮罩 ${p}；展開全部 ${exAll}/${expectedEx} 則例句、例句英中遮罩 ${exMasks}、收合全部後 ${exNone}`);
    await setS('showExtended', false); await P.waitForTimeout(150);
    const ext = await P.$$eval('#list-library .sense', a => a.length);
    const orig = await P.$$eval('#list-library .sense.orig', a => a.length);
    await P.click('#list-library [data-act="ext"]'); await P.waitForTimeout(100);
    const ext2 = await P.$$eval('#list-library .sense', a => a.length);
    await setS('showExtended', true);
    await setS('showSource', false); await P.waitForTimeout(150);
    const src = await P.$$eval('#list-library .src-badge', a => a.length);
    await setS('showSource', true); await P.waitForTimeout(150);
    const src2 = await P.$$eval('#list-library .src-badge', a => a.length);
    if (!(ext === orig && ext2 > ext && src === 0 && src2 > 0)) ok = false;
    det.push(`隱藏延伸字義：只剩原題 ${ext} 個，個別展開後 ${ext2}；學測來源 ${src} → ${src2}`);
    return { ok, detail: det.join('；') };
  });
  await step('T36', '無障礙', '鍵盤操作：/ 搜尋、數字鍵標記、F 收藏、方向鍵移動；跳到主要內容', async () => {
    await P.goto(base + '#/library'); await P.waitForSelector('#list-library .entry');
    await P.keyboard.press('/');
    const searchFocused = await P.evaluate(() => document.activeElement.id);
    const first = await P.$eval('#list-library .entry', el => el.dataset.eid);
    const fav0 = await P.evaluate(async id => (await import(new URL('js/store.js', location.href).href)).isEntryFav(id), first);
    await P.focus(`#list-library [data-eid="${first}"]`);
    await P.keyboard.press('3'); await P.waitForTimeout(150);
    const lv = await P.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); const d = (await import(new URL('js/data.js', location.href).href)).getData(); return d.byId.get(id).senses.map(s => st.getSenseLevel(s.senseId)); }, first);
    const stillFocused = await P.evaluate(id => document.activeElement.dataset.eid === id, first);
    await P.keyboard.press('f'); await P.waitForTimeout(150);
    const fav = await P.evaluate(async id => (await import(new URL('js/store.js', location.href).href)).isEntryFav(id), first);
    await P.keyboard.press('ArrowDown');
    const moved = await P.evaluate(id => document.activeElement.dataset.eid && document.activeElement.dataset.eid !== id, first);
    await P.keyboard.press('Control+z'); await P.keyboard.press('Control+z'); await P.waitForTimeout(150);
    const undone = await P.evaluate(async id => { const st = await import(new URL('js/store.js', location.href).href); const d = (await import(new URL('js/data.js', location.href).href)).getData(); return [st.isEntryFav(id), ...d.byId.get(id).senses.map(s => st.getSenseLevel(s.senseId))]; }, first);
    await P.goto(base + '#/'); await P.reload(); await P.waitForSelector('.home-stats, .stats');
    await P.keyboard.press('Tab');
    const skip = await P.evaluate(() => document.activeElement.className);
    const aria = await P.$$eval('.lvseg[role="group"]', a => a.every(g => g.getAttribute('aria-label')));
    return { ok: searchFocused === 'q-library' && lv.every(v => v === 3) && stillFocused && fav === !fav0 && moved && undone.join() === [fav0, ...lv.map(() => 0)].join() && skip.includes('skip-link') && aria,
      detail: `/ → ${searchFocused}；按 3 → ${lv.join(',')}（焦點保留）；F 收藏 ${fav0}→${fav}；↓ 移動 ${moved}；Ctrl+Z×2 → ${undone.join(',')}；第一個 Tab：${skip.includes('skip-link') ? '跳到主要內容' : skip}；分段按鈕皆有標籤 ${aria}` };
  });
  await step('T37', '導覽', '主要區塊導覽（Phase 8 新增學測專區、學習工具）；全部區塊皆已完成，不再有「開發中」頁面', async () => {
    const items = await P.$$eval('#side-nav .nav-item', a => a.map(x => ({ t: x.querySelector('.nav-label').textContent, soon: !!x.querySelector('.soon') })));
    const ready = items.filter(i => !i.soon).map(i => i.t), soon = items.filter(i => i.soon).map(i => i.t);
    // Phase 3 單字卡、Phase 4 智慧複習、Phase 5 自我測驗、Phase 6 學習計畫、Phase 7 學習分析已完成
    await P.goto(base + '#/analytics'); await P.waitForSelector('.an-view');
    const phOk = !(await P.$('.placeholder')) && !(await P.$('.soon-badge'));
    await P.goto(base + '#/favorites'); await P.waitForSelector('#count-my');
    const alias = await P.textContent('.page-title');
    return { ok: items.length === 11 && ready.join() === '學習總覽,歷屆學測字庫,單字卡,智慧複習,自我測驗,學習計畫,我的單字本,學測專區,學習分析,學習工具,個人設定' && soon.length === 0 && phOk && alias.includes('我的單字本'),
      detail: `可用：${ready.join('、')}；開發中：${soon.length ? soon.join('、') : '無'}；學習分析頁已啟用；舊網址 #/favorites 轉到我的單字本` };
  });

  /* ============================ 11. 深色模式與字體大小 ============================ */
  await step('T38', '外觀', '深色模式、跟隨系統與字體大小，重新整理後保留', async () => {
    await P.goto(base + '#/settings'); await P.waitForSelector('[data-font]');
    await P.click('.view [data-theme-set="dark"]'); await P.waitForTimeout(150);
    await P.click('.view [data-font="xl"]'); await P.waitForTimeout(150);
    const fs1 = await P.evaluate(() => getComputedStyle(document.querySelector('.page-title')).fontSize);
    await P.reload(); await P.waitForSelector('[data-font]');
    const theme = await P.evaluate(() => document.documentElement.dataset.theme);
    const fsVar = await P.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim());
    const bg = await P.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await P.goto(base + '#/library'); await P.waitForSelector('#list-library .entry');
    await P.screenshot({ path: path.join(shots, 'desktop-library-dark-xl.png') });
    await P.goto(base + '#/settings'); await P.waitForSelector('[data-font]');
    await P.click('.view [data-font="md"]'); await P.waitForTimeout(100);
    const fs2 = await P.evaluate(() => getComputedStyle(document.querySelector('.page-title')).fontSize);
    // 跟隨系統
    await P.click('.view [data-theme-set="system"]');
    await P.emulateMedia({ colorScheme: 'dark' }); await P.waitForTimeout(150);
    const sysDark = await P.evaluate(() => document.documentElement.dataset.theme);
    await P.emulateMedia({ colorScheme: 'light' }); await P.waitForTimeout(150);
    const sysLight = await P.evaluate(() => document.documentElement.dataset.theme);
    await P.click('.view [data-theme-set="light"]');
    return { ok: theme === 'dark' && fsVar === '1.26' && bg === 'rgb(23, 25, 26)' && parseFloat(fs1) > parseFloat(fs2) && sysDark === 'dark' && sysLight === 'light',
      detail: `深色保留（背景 ${bg}）；字體特大 ${fs1} → 標準 ${fs2}（--fs=${fsVar}）；跟隨系統：${sysDark}/${sysLight}` };
  });

  /* ============================ 12. 原始網站連結 ============================ */
  await step('T39', '相容', '原始 111～115 網站連結（../{年}gsat.html）可開啟', async () => {
    const hrefs = await P.$$eval('#side-years a', a => a.map(x => x.href));
    const st = [];
    for (const h of hrefs) { const r = await P.request.get(h); st.push(r.status()); }
    return { ok: hrefs.length === 5 && st.every(s => s === 200), detail: hrefs.map((h, i) => `${h.split('/').pop()}:${st[i]}`).join('，') };
  });

  /* ============================ 13. 手機版與平板 ============================ */
  const shotsDesk = async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await c.newPage(); watch(p, 'shots');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.screenshot({ path: path.join(shots, 'desktop-dashboard.png') });
    await p.goto(base + '#/library'); await p.waitForSelector('#list-library .entry');
    await p.screenshot({ path: path.join(shots, 'desktop-library-card.png') });
    await p.goto(base + '#/settings'); await p.waitForSelector('.settings-group');
    await p.screenshot({ path: path.join(shots, 'desktop-settings.png') });
    await p.goto(base + '#/analytics'); await p.waitForSelector('.an-view'); // Phase 7 起學習分析已完成，不再有開發中頁面
    await p.screenshot({ path: path.join(shots, 'desktop-analytics.png') });
    await c.close();
  };
  await step('T40', '手機', 'iPhone 13：底部導覽、更多選單、篩選抽屜、批次列、無水平捲動', async () => {
    const c = await browser.newContext({ ...devices['iPhone 13'] });
    const p = await c.newPage(); watch(p, 'mobile');
    const over = [];
    for (const h of ['#/', '#/library', '#/my', '#/settings', '#/review']) {
      await p.goto(base + h); await p.waitForSelector('.view'); await p.waitForTimeout(300);
      const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (o > 0) over.push(`${h}:${o}`);
    }
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.screenshot({ path: path.join(shots, 'mobile-dashboard.png') });
    const tabs = await p.$$eval('#tab-nav .tab', a => a.map(x => x.textContent.trim()));
    const sidebarHidden = await p.isHidden('.sidebar');
    await p.goto(base + '#/library'); await p.waitForSelector('#list-library .entry');
    await p.screenshot({ path: path.join(shots, 'mobile-library.png') });
    await p.click('[data-act="open-filters"]'); await p.waitForSelector('#fdrawer-library.open');
    await p.click('#fdrawer-library button[data-f="years"][data-v="111"]'); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(shots, 'mobile-filters.png') });
    const btn = await p.textContent('#fdrawer-library [data-act="close-drawer"]');
    await p.click('#fdrawer-library [data-act="close-drawer"]'); await p.waitForTimeout(300);
    const c111 = Number((await p.textContent('#count-library [data-count="entries"]')).replace(/\D/g, ''));
    await p.click('#active-library [data-act="clear-all"]'); await p.waitForTimeout(200);
    await p.click('[data-act="select-mode"]');
    await p.click('#list-library .entry .entry-check');
    const barVisible = await p.isVisible('#selbar-library');
    const barBox = await p.$eval('#selbar-library', el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    await p.screenshot({ path: path.join(shots, 'mobile-batch.png') });
    await p.click('#selbar-library [data-sel="done"]');
    await p.click('.tabbar [data-act="more"]'); await p.waitForSelector('#more-sheet.open');
    const more = await p.$$eval('#more-sheet .nav-item', a => a.length);
    await p.screenshot({ path: path.join(shots, 'mobile-more-menu.png') });
    await p.click('#more-sheet a[href="#/settings"]'); await p.waitForSelector('.settings-group');
    await p.click('.view [data-theme-set="dark"]'); await p.waitForTimeout(200);
    await p.goto(base + '#/library'); await p.waitForSelector('#list-library .entry');
    await p.screenshot({ path: path.join(shots, 'mobile-library-dark.png') });
    await p.click('[data-view="compact"]'); await p.click('#list-library .tile .tile-main'); await p.waitForSelector('.drawer.open .entry');
    await p.screenshot({ path: path.join(shots, 'mobile-compact-detail-dark.png') });
    const exp111 = E.filter(e => e.senses.some(s => s.year === 111)).length;
    await c.close();
    return { ok: !over.length && tabs.join() === '總覽,字庫,單字卡,複習,測驗,更多' && sidebarHidden && c111 === exp111 && btn.includes(String(exp111)) && barVisible && barBox.bottom <= 844 && more === 11,
      detail: `水平溢出 ${over.length ? over.join(' ') : '無'}；底部導覽 ${tabs.join('／')}；篩選抽屜套用 111 → ${c111}；批次列可見；更多選單 ${more} 項` };
  });
  await step('T41', '平板', 'iPad（820×1180）：側邊圖示列、篩選抽屜、無水平捲動', async () => {
    const c = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true });
    const p = await c.newPage(); watch(p, 'tablet');
    await p.goto(base + '#/library'); await p.waitForSelector('#list-library .entry');
    const w = await p.$eval('.sidebar', el => el.getBoundingClientRect().width);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const filterBtn = await p.isVisible('[data-act="open-filters"]');
    await p.screenshot({ path: path.join(shots, 'tablet-library.png') });
    await c.close();
    return { ok: w > 60 && w < 100 && o === 0 && filterBtn, detail: `側邊列寬 ${w}px；水平溢出 ${o}` };
  });
  await shotsDesk();

  await step('T42', '效能', '分批繪製：首屏只繪製少量詞條，篩選切換即時', async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await c.newPage(); watch(p, 'perf');
    const t = Date.now();
    await p.goto(base + '#/library'); await p.waitForSelector('#list-library .entry');
    const first = Date.now() - t;
    const n = await p.$$eval('#list-library [data-eid]', a => a.length);
    const sensesInDom = await p.$$eval('#list-library .sense', a => a.length);
    const t2 = await p.evaluate(async () => { const t = performance.now(); document.querySelector('.filter-panel button[data-f="years"][data-v="113"]').click(); return performance.now() - t; });
    const t3 = await p.evaluate(async () => { const inp = document.getElementById('q-library'); const t = performance.now(); inp.value = 'tion'; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); return performance.now() - t; });
    await c.close();
    return { ok: n <= 40 && sensesInDom < 200 && t2 < 400 && t3 < 400, detail: `首屏 ${first} ms、繪製 ${n} 個詞條／${sensesInDom} 個字義；篩選 ${t2.toFixed(0)} ms；搜尋 ${t3.toFixed(0)} ms` };
  });

  rec('T43', '穩定性', '整個測試過程沒有 JavaScript 錯誤或 HTTP 錯誤', errors.length === 0, errors.length ? errors.slice(0, 5).join(' | ') : '0 個錯誤');

  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, at: new Date().toISOString(), browser: browser.version(), results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
