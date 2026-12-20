/* ==========================================================================
   v8.8.0 端對端測試：feature 的用法整併與熟悉度標記（Howard 2026-12-18 的驗收項目）
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不連到正式網址或任何外部服務。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-8-0.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-8-0-out
   會在 repo 根目錄建立暫存資料夾 _old880/lab（OLD_REF，預設 v8.7.0＝0f70ed1），用來模擬「v8.7.0 留下的學習紀錄 → 更新到 v8.8.0」；
   結束時刪除。ONLY=E01,E05 只跑部分項目。截圖輸出到 <out>/shots（給 Howard 看的截圖用 deviceScaleFactor 2）。
     E01 搜尋 feature：同一個詞條下 4 種用法（順序、詞性、句型、中文）；及物義列出 112、114、115 的出處與例句，每句標出來源與角色；
         112 不及物義顯示校訂後的譯文（標「譯文已校訂」，原譯在提示中）；各出處原始寫法可展開
     E02 年度篩選：112＝4、114＝3、115＝4 種用法；只列符合年度的例句與出處（命中的出處標示）
     E03 題型與字義類型篩選：混合題、篇章結構、閱讀測驗、原題義、112＋原題義
     E04 標記：及物義標「不熟」→ 重新整理 → 從 112、114、115 的篩選結果進入都看到同一筆「不熟」；只寫入一筆紀錄；
         其他三種用法各自標記、互不影響
     E05 單字卡：以字庫「feature」搜尋結果開始單字卡，每種用法只有一張卡（及物義一張）
     E06 舊紀錄（v8.7.0 → v8.8.0）：同義舊紀錄依現有規則合併（最近一次操作優先）、複合欄位的原紀錄原樣保留且不轉移熟悉度、
         收藏跟著例句用法、作答紀錄與單字本改用整合後的 ID、整合前備份（canonicalMigrationBackup:2）、設定頁說明
     E07 畫面：名詞「特徵、特色」尚未評定時顯示舊紀錄提示；評定後提示消失；重新整理兩次結果不變（冪等）
     E08 匯入舊備份（含 v8.3.0 以前的舊 ID 與複合欄位）：同義合併、複合欄位不轉移熟悉度
     E09 手機 390／320：沒有水平捲動；例句、來源、熟悉度按鈕可用（點擊即寫入）；各出處原始寫法可展開；截圖
     E10 沒有頁面錯誤
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-8-0-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || '0f70ed1';   // v8.7.0（PR #26 合併）
const OLD = `${origin}/_old880/lab/`;
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const DESK2 = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 };
const PHONE = (w, dsf = 1) => ({ viewport: { width: w, height: w <= 320 ? 568 : 844 }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
const DAY = 86400000;

const FEAT = 'E00329';
const VI = 'R112-0141-O', VT = 'R112-0141-X3', NT = 'R114-0128-X1', NS = 'R112-0141-X2';
const ORDER = [VI, VT, NT, NS];
const TEXTS = ['vi. feature in + 名詞｜在……中是顯眼或重要的一部分', 'vt. feature + 名詞｜以……為特色、主打……、由……演出', 'n. feature｜特徵、特色', 'n. feature｜專題報導'];
const ALIAS = ['R112-0141-X1', 'R114-0128-O', 'R114-0128-X3', 'R115-0182-X1', 'R115-0223-O', 'R115-0182-O', 'R115-0223-X1', 'R114-0128-X2', 'R115-0182-X2', 'R115-0223-X2'];
const isAliasId = id => ALIAS.includes(id);

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function prepareOld() {
  const old = path.join(repo, '_old880');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}

/* ------------------------------ 頁面工具 ------------------------------ */
function watch(p) {
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|404/.test(m.text())) errs.push(m.text()); });
  p.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) errs.push('external: ' + u); });
  return errs;
}
async function boot(p, url) {
  if (p.url() !== 'about:blank') await p.goto('about:blank');
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__gsatBooted === true || window.__gsatBooted === 'error', null, { timeout: 60000 });
  return p.evaluate(() => window.__gsatBooted);
}
const IDB = {
  all: (p, store) => p.evaluate(store => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const d = r.result; const q = d.transaction(store, 'readonly').objectStore(store).getAll(); q.onsuccess = () => { d.close(); res(q.result); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store),
  meta: (p, key) => p.evaluate(key => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const d = r.result; const q = d.transaction('meta', 'readonly').objectStore('meta').get(key); q.onsuccess = () => { d.close(); res(q.result ? q.result.value : null); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), key),
  put: (p, store, recs) => p.evaluate(([store, recs]) => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const d = r.result; const t = d.transaction(store, 'readwrite'); recs.forEach(x => t.objectStore(store).put(x)); t.oncomplete = () => { d.close(); res(recs.length); }; t.onerror = () => rej(t.error); };
    r.onerror = () => rej(r.error);
  }), [store, recs]),
};
async function clearChips(p) {
  for (let i = 0; i < 8; i++) {
    const on = await p.$('button.chip[aria-pressed="true"][data-f="years"], button.chip[aria-pressed="true"][data-f="kinds"], button.chip[aria-pressed="true"][data-f="parts"]');
    if (!on) break;
    await on.click(); await p.waitForTimeout(250);
  }
}
/* 字庫搜尋＋篩選（年度、大題、字義類型）；篩選按鈕在篩選面板中，面板關閉時先打開 */
async function searchLib(p, q, f = {}) {
  if (!/#\/library/.test(p.url())) { await p.goto(p.url().split('#')[0] + '#/library'); }
  await p.waitForSelector('input[type="search"]');
  await clearChips(p);
  await p.fill('input[type="search"]', q);
  await p.waitForTimeout(450);
  for (const [g, vs] of [['years', f.years], ['parts', f.parts], ['kinds', f.kinds]]) {
    for (const v of vs || []) {
      const sel = `button.chip[data-f="${g}"][data-v="${v}"]`;
      if (!(await p.$(sel)) || !(await p.isVisible(sel))) { const opener = await p.$('[data-act="open-filters"]'); if (opener && await opener.isVisible()) { await opener.click(); await p.waitForTimeout(300); } }
      const btn = await p.$(sel);
      if ((await btn.getAttribute('aria-pressed')) !== 'true') { await btn.click(); await p.waitForTimeout(350); }
    }
  }
  await closeDrawers(p);
  await openExamples(p);
}
async function closeDrawers(p) {
  const c = await p.$('.drawer.open [data-drawer-close]');
  if (c && await c.isVisible()) { await c.click(); await p.waitForTimeout(350); }
}
async function openExamples(p) {
  const t = await p.$(`article[data-eid="${FEAT}"] button[data-act="ex"][data-open="0"]`);
  if (t) { await t.click(); await p.waitForTimeout(300); }
}
const rows = p => p.evaluate(eid => {
  const art = document.querySelector(`article[data-eid="${eid}"]`);
  if (!art) return null;
  return [...art.querySelectorAll('.senses > .sense')].map(el => {
    const lv = el.querySelector('.lvseg button[aria-pressed="true"]');
    return {
      sid: el.dataset.sid, def: (el.querySelector('.sense-def') || {}).textContent.trim().replace(/\s+/g, ' '),
      kind: ((el.querySelector('.sense-kind .k') || {}).textContent || '').trim(),
      occ: [...el.querySelectorAll('.occ-chip')].map(x => ({ t: x.textContent.trim().replace(/\s+/g, ' '), hit: x.classList.contains('hit'), cover: x.classList.contains('cover') })),
      ex: [...el.querySelectorAll('.sense-ex')].map(x => ({ src: x.dataset.exSrc, label: (x.querySelector('.ex-src') || {}).textContent || '', en: ((x.querySelector('.ex-en') || {}).textContent || '').trim(), zh: ((x.querySelector('.ex-zh') || {}).textContent || '').trim(), fix: !!x.querySelector('.ex-fix'), fixTitle: (x.querySelector('.ex-fix') || { getAttribute: () => '' }).getAttribute('title') })),
      raw: (el.querySelector('details.sense-raw summary') || {}).textContent || '',
      legacy: (el.querySelector('.sense-legacy') || {}).textContent || '',
      level: lv ? Number(lv.dataset.v) : null,
      fav: el.querySelector('[data-act="sfav"]') ? el.querySelector('[data-act="sfav"]').getAttribute('aria-pressed') === 'true' : null,
    };
  });
}, FEAT);
const shot = (p, name, sel = null) => (sel ? p.locator(sel).first().screenshot({ path: path.join(shots, name + '.png') }) : p.screenshot({ path: path.join(shots, name + '.png'), fullPage: false }));
async function setLevel(p, sid, v) {
  await p.click(`article[data-eid="${FEAT}"] .sense[data-sid="${sid}"] .lvseg button[data-v="${v}"]`);
  await p.waitForTimeout(500);
  await p.evaluate(async () => (await import(new URL('js/store.js', location.href).href)).whenSaved());
}

/* ------------------------------ v8.7.0 的學習紀錄 ------------------------------ */
function oldFixture(T) {
  const S = (id, level, at, fav = false) => ({ id, entryId: FEAT, level, fav, favAt: fav ? at : null, firstStudiedAt: at - DAY, lastStudiedAt: at, updatedAt: at });
  const L = (logId, at, senseId, rating) => ({ logId, v: 1, at, source: 'flashcards', senseId, entryId: FEAT, rating, grade: { again: 1, hard: 2, good: 3, mastered: 4 }[rating], levelBefore: null, levelAfter: null, mode: 'en-zh', cardUnit: 'sense', cardKey: senseId, sessionId: 'SEED860', flipped: true, revisit: false, elapsedMs: 3000 });
  return {
    /* vi 不熟；112 複合欄位「n. 特徵；vt. 以…為特色」熟練＋收藏；及物義的兩個舊學習單位：會（較早）與不確定（較晚）；
       115 混合題複合欄位「n. 特色、特徵、專題報導；vt. 以…為特色」不熟；專題報導（115 舊 ID）大致熟悉 */
    senses: [S(VI, 1, T - 6 * DAY), S('R112-0141-X1', 4, T - 4 * DAY, true), S(VT, 3, T - 5 * DAY), S('R114-0128-O', 2, T - DAY), S('R115-0223-X1', 1, T - 3 * DAY), S('R115-0182-X2', 3, T - 2 * DAY)],
    logs: [L('L860-1', T - 4 * DAY, 'R112-0141-X1', 'mastered'), L('L860-2', T - DAY, 'R114-0128-O', 'hard'), L('L860-3', T - 3 * DAY, 'R115-0223-X1', 'again')],
    lists: [{ id: 'LSEED860', name: 'feature 測試', desc: '', items: [{ k: 's', id: 'R115-0223-X1', at: T - 3 * DAY }, { k: 's', id: 'R114-0128-O', at: T - 2 * DAY }, { k: 's', id: VT, at: T - 2 * DAY }], archived: false, deleted: false, createdAt: T - 3 * DAY, updatedAt: T - 2 * DAY, origin: null }],
  };
}

(async () => {
  const cleanOld = prepareOld();
  const browser = await chromium.launch();
  const T = Date.now();
  const allErrs = [];
  try {
    /* ============================================================ E01～E05：新使用者（電腦版） */
    const C1 = await browser.newContext(DESK2);
    const P1 = await C1.newPage(); const E1 = watch(P1);
    await boot(P1, base + '#/library');

    await step('E01', '字庫', '搜尋 feature：4 種用法；及物義有 112、114、115 的出處與例句（各標來源與角色）；112 譯文已校訂；原始寫法可展開', async () => {
      await searchLib(P1, 'feature');
      const r = await rows(P1);
      await shot(P1, 'desktop-feature-all', `article[data-eid="${FEAT}"]`);
      const vt = r.find(x => x.sid === VT), vi = r.find(x => x.sid === VI), nt = r.find(x => x.sid === NT), ns = r.find(x => x.sid === NS);
      const yrs = x => [...new Set(x.occ.map(o => o.t.slice(0, 3)))].join(',');
      const exYrs = [...new Set(vt.ex.map(x => (x.label.match(/\b(11\d)\b/) || [])[1]))].sort().join(',');
      await P1.click(`article[data-eid="${FEAT}"] .sense[data-sid="${VT}"] details.sense-raw summary`);
      const rawOpen = await P1.evaluate(([e, s]) => { const d = document.querySelector(`article[data-eid="${e}"] .sense[data-sid="${s}"] details.sense-raw`); return d.open ? d.querySelectorAll('li').length : 0; }, [FEAT, VT]);
      const ok = r.length === 4 && r.map(x => x.sid).join() === ORDER.join() && r.every((x, i) => x.def === TEXTS[i])
        && yrs(vt) === '112,114,115' && vt.occ.length === 7 && vt.occ.some(o => o.cover) && vt.ex.length === 6 && exYrs === '112,114,115' && vt.ex.every(x => /原題義|延伸義|補充/.test(x.label))
        && vt.ex.some(x => /store features traditional home accessories/.test(x.en) && /115/.test(x.label) && /混合題/.test(x.label) && /原題義/.test(x.label))
        && vi.ex[0].fix && /圓環都是儀式舞蹈中重要的一部分/.test(vi.ex[0].zh) && /呼拉圈曾出現在/.test(vi.ex[0].fixTitle) && /feature of castles/.test(nt.ex[0].en) && /原題義/.test(nt.ex[0].label)
        && ns.ex.length >= 1 && yrs(ns) === '112,114,115' && rawOpen === 7;
      return { ok, detail: `用法 ${r.map(x => x.def).join('／')}；及物義出處 ${vt.occ.map(o => o.t.split('・')[0]).join('、')}；例句 ${vt.ex.map(x => x.label.replace(/\s+/g, ' ')).join('｜')}；112 譯文「${vi.ex[0].zh}」；原始寫法 ${rawOpen} 筆` };
    });

    await step('E02', '篩選', '年度篩選：112＝4、114＝3、115＝4 種用法；只列符合年度的例句與出處（命中的出處標示）', async () => {
      const got = {};
      for (const y of [112, 114, 115]) {
        await searchLib(P1, 'feature', { years: [y] });
        const r = await rows(P1);
        got[y] = r;
        if (y === 112) await shot(P1, 'desktop-feature-112', `article[data-eid="${FEAT}"]`);
      }
      await clearChips(P1);
      const vt = y => got[y].find(x => x.sid === VT);
      const exOnly = y => vt(y).ex.every(x => new RegExp('\\b' + y + '\\b').test(x.label));
      const hits = y => vt(y).occ.filter(o => o.hit).map(o => o.t.slice(0, 3));
      const ok = got[112].map(x => x.sid).join() === ORDER.join() && got[114].map(x => x.sid).join() === [VT, NT, NS].join() && got[115].map(x => x.sid).join() === ORDER.join()
        && [112, 114, 115].every(y => exOnly(y) && hits(y).length && hits(y).every(h => h === String(y))) && vt(112).ex.length === 2 && vt(114).ex.length === 2 && vt(115).ex.length === 2;
      return { ok, detail: [112, 114, 115].map(y => `${y}：${got[y].map(x => x.def.split('｜')[0]).join('、')}（及物義例句 ${vt(y).ex.map(x => x.label.replace(/\s+/g, ' ')).join('｜')}；命中出處 ${hits(y).length}）`).join('；') };
    });

    await step('E03', '篩選', '大題與字義類型：混合題、篇章結構、閱讀測驗、原題義、112＋原題義都找得到對應用法', async () => {
      const cases = [[{ parts: ['mixed'] }, [VT, NT, NS]], [{ parts: ['structure'] }, [VT, NT, NS]], [{ parts: ['reading'] }, ORDER], [{ kinds: ['original'] }, [VI, VT, NT]], [{ years: [112], kinds: ['original'] }, [VI]], [{ years: [115], parts: ['mixed'], kinds: ['original'] }, [VT]]];
      const bad = [], det = [];
      for (const [f, want] of cases) {
        await searchLib(P1, 'feature', f);
        const r = await rows(P1) || [];
        det.push(`${JSON.stringify(f)}→${r.map(x => x.def.split('｜')[0].split(' ').slice(0, 2).join(' ')).join('、')}`);
        if (r.map(x => x.sid).join() !== want.join()) bad.push(JSON.stringify(f));
      }
      await clearChips(P1);
      return { ok: !bad.length, detail: `不符 ${bad.join('、') || '無'}；${det.join('；')}` };
    });

    await step('E04', '標記', '及物義標「不熟」→ 重新整理 → 從 112、114、115 進入都看到同一筆；其他三種用法各自保留', async () => {
      await searchLib(P1, 'feature', { years: [114] });
      await setLevel(P1, VT, 1);
      await clearChips(P1);
      await searchLib(P1, 'feature', { years: [112] });
      await setLevel(P1, VI, 3);
      await setLevel(P1, NT, 2);
      await searchLib(P1, 'feature', { years: [115] });
      await setLevel(P1, NS, 4);
      await boot(P1, base + '#/library');
      const seen = {};
      for (const y of [112, 114, 115]) { await searchLib(P1, 'feature', { years: [y] }); seen[y] = Object.fromEntries((await rows(P1)).map(x => [x.sid, x.level])); }
      await clearChips(P1);
      await searchLib(P1, 'feature');
      await shot(P1, 'desktop-feature-marked', `article[data-eid="${FEAT}"]`);
      const recs = (await IDB.all(P1, 'senseStates')).filter(r => r.entryId === FEAT);
      const ok = [112, 114, 115].every(y => seen[y][VT] === 1) && seen[112][VI] === 3 && seen[115][VI] === 3 && seen[112][NT] === 2 && seen[114][NT] === 2 && seen[115][NS] === 4 && seen[114][NS] === 4
        && recs.length === 4 && recs.every(r => ORDER.includes(r.id)) && recs.find(r => r.id === VT).level === 1;
      return { ok, detail: `重新整理後 112：${JSON.stringify(seen[112])}；114：${JSON.stringify(seen[114])}；115：${JSON.stringify(seen[115])}；IndexedDB ${recs.map(r => r.id + '=' + r.level).join(', ')}` };
    });

    await step('E05', '單字卡', '以字庫「feature」搜尋結果開始單字卡：每種用法只有一張（及物義一張）', async () => {
      await searchLib(P1, 'feature');
      await P1.click('[data-act="flashcards"]');
      await P1.waitForSelector('[data-fc="start"]');
      await P1.click('[data-fc="start"]');
      await P1.waitForSelector('#fc-card', { timeout: 20000 });
      const sess = await P1.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1')));
      const ids = sess.cards.flatMap(c => c.s);
      const feat = ids.filter(id => ORDER.includes(id) || isAliasId(id));
      const ok = feat.length === 4 && new Set(feat).size === 4 && feat.filter(id => id === VT).length === 1 && ids.length === new Set(ids).size && !ids.some(isAliasId);
      await P1.goto(base + '#/'); await P1.waitForTimeout(300);
      return { ok, detail: `單字卡 ${sess.cards.length} 張；feature ${feat.length} 張（${feat.join('、')}）；及物義 ${feat.filter(id => id === VT).length} 張；重複 ${ids.length - new Set(ids).size}` };
    });
    allErrs.push(...E1);
    await C1.close();

    /* ============================================================ E06～E08：v8.7.0 的學習紀錄 */
    const C2 = await browser.newContext(DESK2);
    const P2 = await C2.newPage(); const E2 = watch(P2);
    let fx = null;
    await step('E06', '舊紀錄', 'v8.7.0 → v8.8.0：同義合併（最近一次操作優先）、複合欄位原紀錄保留且不轉移熟悉度、收藏跟著例句用法、作答紀錄與單字本、整合前備份、設定頁說明', async () => {
      await boot(P2, OLD + '#/');
      fx = oldFixture(T);
      await IDB.put(P2, 'senseStates', fx.senses);
      await IDB.put(P2, 'reviewLogs', fx.logs);
      await IDB.put(P2, 'wordLists', fx.lists);
      await boot(P2, OLD + '#/'); await P2.waitForTimeout(600);
      const v0 = (await P2.textContent('.footer-ver')).trim();
      await boot(P2, base + '#/'); await P2.waitForTimeout(900);
      const senses = (await IDB.all(P2, 'senseStates')).filter(r => r.entryId === FEAT);
      const logs = (await IDB.all(P2, 'reviewLogs')).filter(r => r.entryId === FEAT);
      const list = (await IDB.all(P2, 'wordLists')).find(l => l.id === 'LSEED860');
      const marker = await IDB.meta(P2, 'canonicalMigration');
      const backup = await IDB.meta(P2, 'canonicalMigrationBackup:2');
      const legacy = await IDB.meta(P2, 'canonicalLegacy');
      const S = id => senses.find(r => r.id === id) || {};
      fs.writeFileSync(path.join(out, 'e06-marker.json'), JSON.stringify({ marker, legacy }, null, 2));
      await P2.goto(base + '#/settings?section=privacy'); await P2.waitForSelector('[data-k="canon-migration"]'); await P2.waitForTimeout(600);
      const set = (await P2.textContent('[data-k="canon-migration"]')).trim();
      const checks = {
        noAlias: !senses.some(r => isAliasId(r.id)) && !logs.some(r => isAliasId(r.senseId)),
        levels: S(VI).level === 1 && S(VT).level === 2 && !S(NT).level && S(NS).level === 3,
        fav: S(VT).fav === true && !S(NT).fav,
        legacy: legacy && legacy.items && legacy.items['R112-0141-X1'] && legacy.items['R112-0141-X1'].rec.level === 4 && legacy.items['R112-0141-X1'].rec.fav === true && legacy.items['R115-0223-X1'].rec.level === 1 && Object.keys(legacy.items).length === 2,
        logs: logs.length === 3 && logs.find(l => l.logId === 'L860-1').senseId === VT && logs.find(l => l.logId === 'L860-1').srcSenseId === 'R112-0141-X1' && logs.find(l => l.logId === 'L860-3').senseId === NT,
        list: list && JSON.stringify(list.items.map(i => i.id)) === JSON.stringify([NT, VT]),
        marker: marker && marker.state === 'done' && marker.mapVersion === 2 && marker.report.senses.legacyCount === 2 && marker.report.senses.conflictCount === 1,
        backup: backup && backup.idb && backup.idb.senseStates.some(r => r.id === 'R112-0141-X1' && r.level === 4) && backup.idb.senseStates.some(r => r.id === 'R114-0128-O' && r.level === 2),
        settings: /2 筆複合字義的舊熟悉度已原樣保留/.test(set) && /1 個義項的熟悉度不同/.test(set),
      };
      const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
      return { ok: !bad.length && v0 === 'v8.7.0', detail: `${v0} → v8.8.0；未通過：${bad.join('、') || '無'}；熟悉度 不及物義 ${S(VI).level}、及物義 ${S(VT).level}（收藏 ${S(VT).fav}）、名詞特徵 ${S(NT).level || 0}、專題報導 ${S(NS).level}；原紀錄 ${legacy ? Object.entries(legacy.items).map(([k, v]) => k + '=' + v.rec.level + (v.rec.fav ? '★' : '')).join('、') : '無'}；作答紀錄 ${logs.map(l => l.logId + '→' + l.senseId).join('、')}；單字本 ${list && list.items.map(i => i.id).join(',')}；設定「${set}」` };
    });

    await step('E07', '舊紀錄', '畫面：名詞「特徵、特色」尚未評定時顯示舊紀錄提示（112、115 複合欄位）；評定後提示消失；重新整理兩次結果不變', async () => {
      await P2.goto(base + '#/library');
      await searchLib(P2, 'feature');
      const r0 = await rows(P2);
      await shot(P2, 'desktop-feature-legacy-hint', `article[data-eid="${FEAT}"] .sense[data-sid="${NT}"]`);
      const nt0 = r0.find(x => x.sid === NT), vt0 = r0.find(x => x.sid === VT), ns0 = r0.find(x => x.sid === NS);
      const dump = async () => JSON.stringify({ s: (await IDB.all(P2, 'senseStates')).sort((a, b) => (a.id < b.id ? -1 : 1)), l: await IDB.meta(P2, 'canonicalLegacy'), m: (await IDB.meta(P2, 'canonicalMigration')).at });
      const d0 = await dump();
      await boot(P2, base + '#/'); await P2.waitForTimeout(500);
      await boot(P2, base + '#/'); await P2.waitForTimeout(500);
      const d1 = await dump();
      await P2.goto(base + '#/library');
      await searchLib(P2, 'feature');
      await setLevel(P2, NT, 3);
      const r1 = await rows(P2);
      const nt1 = r1.find(x => x.sid === NT);
      const ok = /舊紀錄已保留/.test(nt0.legacy) && /112/.test(nt0.legacy) && /115/.test(nt0.legacy) && /熟練/.test(nt0.legacy) && /重新評定/.test(nt0.legacy) && nt0.level === 0
        && !vt0.legacy && vt0.level === 2 && vt0.fav === true && !ns0.legacy && d0 === d1 && nt1.level === 3 && !nt1.legacy;
      return { ok, detail: `提示「${nt0.legacy.replace(/\s+/g, ' ').slice(0, 120)}…」；及物義 ${vt0.level}（收藏 ${vt0.fav}、提示 ${vt0.legacy ? '有' : '無'}）；重新整理兩次 ${d0 === d1 ? '不變' : '有變化'}；評定後 ${nt1.level}、提示 ${nt1.legacy ? '仍在' : '消失'}` };
    });

    await step('E08', '舊紀錄', '匯入舊備份（v8.3.0 以前的舊 ID R115-0223-O、複合欄位 R115-0182-X1）：同義合併、複合欄位不轉移熟悉度', async () => {
      const r = await P2.evaluate(async ([T, DAY, FEAT]) => {
        const bk = await import(new URL('js/backup.js', location.href).href);
        const s = await import(new URL('js/store.js', location.href).href);
        const obj = await bk.buildBackup();
        delete obj.integrity;
        const S = (id, level, at, fav = false) => ({ id, entryId: FEAT, level, fav, favAt: fav ? at : null, firstStudiedAt: at - DAY, lastStudiedAt: at, updatedAt: at });
        obj.senses = obj.senses.filter(x => x.entryId !== FEAT).concat([S('R115-0223-O', 4, T + 1000), S('R115-0182-X1', 1, T + 2000, true)]);
        obj.counts.senses = obj.senses.length;
        const p = await bk.parseBackup(obj);
        const res = await bk.applyBackup(p, 'merge');
        const after = await bk.buildBackup();
        return { errors: res.errors, vt: s.getSenseLevel('R112-0141-X3'), nt: s.getSenseLevel('R114-0128-X1'), vi: s.getSenseLevel('R112-0141-O'), legacy: s.legacyAll().map(x => x.id).sort(), alias: after.senses.filter(x => ['R115-0223-O', 'R115-0182-X1'].includes(x.id)).length };
      }, [T, DAY, FEAT]);
      const ok = !r.errors.length && r.vt === 4 && r.nt === 3 && r.vi === 1 && r.legacy.join() === 'R112-0141-X1,R115-0182-X1,R115-0223-X1' && r.alias === 0;
      return { ok, detail: `匯入後 及物義 ${r.vt}（備份中較新的 R115-0223-O＝熟練）、名詞 ${r.nt}（不受複合欄位 R115-0182-X1＝不熟影響）、不及物義 ${r.vi}；原紀錄 ${r.legacy.join('、')}；新備份含舊 ID ${r.alias}；錯誤 ${r.errors.join('、') || '無'}` };
    });
    allErrs.push(...E2);
    await C2.close();

    /* ============================================================ E09：手機 */
    await step('E09', '手機', '手機 390／320：沒有水平捲動；例句、來源、熟悉度按鈕可用（點擊即寫入）；各出處原始寫法可展開', async () => {
      const det = [];
      let ok = true;
      for (const w of [390, 320]) {
        const c = await browser.newContext(PHONE(w, w === 390 ? 2 : 1));
        const p = await c.newPage(); const errs = watch(p);
        await boot(p, base + '#/library');
        await searchLib(p, 'feature');
        await p.locator(`article[data-eid="${FEAT}"]`).scrollIntoViewIfNeeded();
        const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const artOver = await p.evaluate(eid => { const a = document.querySelector(`article[data-eid="${eid}"]`); const r = a.getBoundingClientRect(); return [...a.querySelectorAll('*')].filter(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).length; }, FEAT);
        const btn = p.locator(`article[data-eid="${FEAT}"] .sense[data-sid="${VT}"] .lvseg button[data-v="1"]`);
        const box = await btn.boundingBox();
        /* 熟悉度按鈕的大小與其他詞條相同（沿用既有設計） */
        const other = await p.evaluate(eid => { const b = document.querySelector(`article[data-eid]:not([data-eid="${eid}"]) .sense .lvseg button[data-v="1"]`); if (!b) return null; const r = b.getBoundingClientRect(); return { w: r.width, h: r.height }; }, FEAT);
        await btn.tap();
        await p.waitForTimeout(500);
        await p.evaluate(async () => (await import(new URL('js/store.js', location.href).href)).whenSaved());
        const lv = (await IDB.all(p, 'senseStates')).find(r => r.id === VT);
        await p.locator(`article[data-eid="${FEAT}"] .sense[data-sid="${VT}"] details.sense-raw summary`).tap();
        const rawOpen = await p.evaluate(([e, s]) => document.querySelector(`article[data-eid="${e}"] .sense[data-sid="${s}"] details.sense-raw`).open, [FEAT, VT]);
        const r = await rows(p);
        const vt = r.find(x => x.sid === VT);
        const exVisible = await p.locator(`article[data-eid="${FEAT}"] .sense[data-sid="${VT}"] .sense-ex .ex-src`).first().isVisible();
        if (w === 390) {
          await shot(p, 'mobile-390-feature', `article[data-eid="${FEAT}"]`);
          await p.locator(`article[data-eid="${FEAT}"] .sense[data-sid="${VT}"]`).scrollIntoViewIfNeeded();
          await shot(p, 'mobile-390-feature-vt-viewport');
        }
        const okW = over <= 0 && artOver === 0 && box && other && Math.abs(box.height - other.h) < 1 && box.width >= 24 && lv && lv.level === 1 && rawOpen && vt.ex.length === 6 && exVisible && r.length === 4 && !errs.length;
        if (!okW) ok = false;
        det.push(`${w}px：水平捲動 ${over}、詞條內溢出 ${artOver}、熟悉度按鈕 ${box && Math.round(box.width)}×${box && Math.round(box.height)}px（其他詞條 ${other && Math.round(other.w)}×${other && Math.round(other.h)}px）、點「不熟」後紀錄 ${lv && lv.level}、原始寫法展開 ${rawOpen}、及物義例句 ${vt.ex.length}（來源標示可見 ${exVisible}）、錯誤 ${errs.length}`);
        allErrs.push(...errs);
        await c.close();
      }
      return { ok, detail: det.join('；') };
    });

    await step('E10', '一般', '沒有頁面錯誤，也沒有連到外部網址', async () => ({ ok: !allErrs.length, detail: allErrs.length ? allErrs.slice(0, 3).join(' | ') : '無' }));
  } finally {
    await browser.close();
    cleanOld();
    const fail = results.filter(r => !r.ok);
    fs.writeFileSync(path.join(out, 'results-v8-8-0.json'), JSON.stringify(results, null, 2));
    console.log(`\n${results.length - fail.length}/${results.length} 通過`);
    process.exit(fail.length ? 1 : 0);
  }
})();
