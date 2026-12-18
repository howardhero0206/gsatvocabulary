/* ==========================================================================
   v8.3.0 端對端測試：跨年度重複義項整合（canonical sense）與舊學習紀錄遷移
   需求：Node.js 20+、git 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-v8-3-0.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/v8-3-0-out
   測試會在 repo 根目錄建立暫存資料夾 _old830/lab（v8.2.4＝d48a48d 的網站，結束時刪除；請加入 .git/info/exclude），
   用來模擬「v8.2.4 留下以舊字義 ID 記錄的學習資料 → 更新到 v8.3.0」。H17 另外啟動測試用伺服器，驗證已安裝 PWA 的實際更新流程。
   手機測試是 Playwright Chromium 的模擬（視窗大小、觸控、isMobile），不是 iPhone Safari／Android 實機驗收。
   ONLY=H01,H07 只跑部分項目；截圖輸出到 <out>/shots。
   ========================================================================== */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/v8-3-0-out';
const shots = path.join(out, 'shots');
fs.mkdirSync(shots, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const repo = path.dirname(labDir);
/* v8.3.1：H17 更新後的版本改讀 site.js（v8.3.0 以後的版本也要能從 v8.2.4 更新並完成整合） */
const SITE_VERSION = (fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8').match(/version:\s*'([^']+)'/) || [])[1];
const origin = new URL(base).origin;
const OLD_REF = process.env.OLD_REF || 'd48a48d';   // v8.2.4
const OLD = `${origin}/_old830/lab/`;
const DESK = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const PHONE = w => ({ viewport: { width: w, height: w <= 320 ? 568 : w <= 375 ? 667 : 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const DAY = 86400000;

/* 測試用的跨年度義項（data/canonical-senses.json） */
const CALL = 'R111-0087-O', CALL113 = 'R113-0041-O';          // call for「需要」111 原題義＋113 原題義
const EDGE = 'R111-0102-X1', EDGE113 = 'R113-0103-O';         // edge「優勢」111 延伸義＋113 原題義
const FEAT = 'R114-0128-O', FEAT115 = 'R115-0223-O';          // feature 同義（只有 115 的舊紀錄）
/* v8.6.0：數量與 ID 改由目前的對照檔讀取（feature 由 Howard 確認整併為 4 種用法：2,454 → 2,450、mapVersion 2；
   R114-0128-O 整併到及物義 R112-0141-X3，舊 ID 仍對照到同一個學習單位） */
const CANON_NOW = JSON.parse(fs.readFileSync(path.join(labDir, 'data/canonical-senses.json'), 'utf8'));
const UNITS = CANON_NOW.counts.canonicalSenses, UNITS_TXT = UNITS.toLocaleString('en-US'), MAPV = CANON_NOW.mapVersion;
const FEAT_C = (CANON_NOW.groups.find(g => g.members.includes(FEAT)) || { id: FEAT }).id;
const ARISE = 'R113-0169-O', ARISE115 = 'R115-0198-O';        // arise（匯入舊備份測試）

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}
function prepareOld() {
  const old = path.join(repo, '_old830');
  fs.rmSync(old, { recursive: true, force: true });
  fs.mkdirSync(old, { recursive: true });
  const tar = execFileSync('git', ['archive', OLD_REF, 'lab'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', old], { input: tar });
  return () => fs.rmSync(old, { recursive: true, force: true });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
function startServer(root) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const p = decodeURIComponent(u.pathname);
    if (!p.startsWith('/lab/')) { res.writeHead(404); res.end(); return; }
    let rel = p.slice(5) || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(srv.root, rel);
    if (!file.startsWith(srv.root + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(buf);
    });
  });
  srv.root = root;
  return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.base = `http://127.0.0.1:${srv.address().port}/lab/`; r(srv); }));
}

/* ------------------------------ 頁面工具 ------------------------------ */
const errorsOf = new WeakMap();
function watch(p) {
  const errs = [];
  errorsOf.set(p, errs);
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|404/.test(m.text())) errs.push(m.text()); });
  return errs;
}
/* 一定重新載入頁面（同一網址只改 # 時 goto 不會重新載入，所以先離開到 about:blank） */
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
const imp = (p, rel) => `await import(new URL('${rel}', location.href).href)`;
async function searchLib(p, q, year = null, kind = null) {
  await p.goto(p.url().split('#')[0] + '#/library');
  await p.waitForSelector('input[type="search"]');
  await p.fill('input[type="search"]', q);
  await p.waitForTimeout(400);
  for (const [g, v] of [['years', year], ['kinds', kind]]) {
    if (v == null) continue;
    const sel = `button.chip[data-f="${g}"][data-v="${v}"]`;
    const btn = await p.$(sel);
    if (!btn) throw new Error('找不到篩選 ' + sel);
    if ((await btn.getAttribute('aria-pressed')) !== 'true') { await btn.click(); await p.waitForTimeout(400); }
  }
}
async function clearChips(p) {
  for (let i = 0; i < 6; i++) {
    const on = await p.$('button.chip[aria-pressed="true"][data-f="years"], button.chip[aria-pressed="true"][data-f="kinds"]');
    if (!on) break;
    await on.click(); await p.waitForTimeout(250);
  }
}
/* 詞條卡片中每個字義列：{ sid, kind, def, occ:[...], also, alt, level, fav } */
const senseRows = (p, eid) => p.evaluate(eid => {
  const art = document.querySelector(`article[data-eid="${eid}"]`);
  if (!art) return null;
  const groups = [];
  let cur = null;
  art.querySelectorAll('.senses > .src-group, .senses > .sense').forEach(el => {
    if (el.classList.contains('src-group')) { cur = el.textContent.trim(); return; }
    const lv = el.querySelector('.lvseg button[aria-pressed="true"]');
    groups.push({
      group: cur, sid: el.dataset.sid, kind: (el.querySelector('.sense-kind .k') || {}).textContent,
      def: (el.querySelector('.sense-def') || {}).textContent.trim(),
      occ: [...el.querySelectorAll('.occ-chip')].map(x => x.textContent.trim()),
      occLabel: (el.querySelector('.sense-occ-lbl') || {}).textContent || '',
      alt: (el.querySelector('.sense-alt') || {}).textContent || '',
      level: lv ? Number(lv.dataset.v) : null,
      fav: (el.querySelector('[data-act="sfav"]') || {}).getAttribute ? el.querySelector('[data-act="sfav"]').getAttribute('aria-pressed') === 'true' : null,
    });
  });
  return groups;
}, eid);
const shot = (p, name) => p.screenshot({ path: path.join(shots, name + '.png'), fullPage: false });

/* ------------------------------ v8.2.4 舊資料（舊字義 ID） ------------------------------ */
function legacyFixture(T) {
  const S = (id, entryId, level, last, fav = false, favAt = null) => ({ id, entryId, level, fav, favAt, firstStudiedAt: last ? last - DAY : null, lastStudiedAt: last, updatedAt: Math.max(last || 0, favAt || 0) || T - 20 * DAY });
  const L = (logId, at, senseId, entryId, src, rating, extra = {}) => ({ logId, v: src === 'srs' ? 2 : 1, at, source: src, senseId, entryId, rating, grade: { again: 1, hard: 2, good: 3, mastered: 4, easy: 4 }[rating], levelBefore: null, levelAfter: null, mode: src === 'srs' ? 'srs' : 'en-zh', cardUnit: 'sense', cardKey: senseId, sessionId: 'SEED', flipped: true, revisit: false, elapsedMs: 4000, ...(src === 'srs' ? { queue: 'new', practice: false, sprint: false, scope: 'today', dueBefore: null, dueAfter: null, ivl: null, s: null, d: null, skew: false, deviceAt: at, algo: null } : {}), ...extra });
  return {
    senses: [
      S(CALL, 'E00119', 4, T - 9 * DAY),                         // 111：已熟練（較早）
      S(CALL113, 'E00119', 2, T - 2 * DAY, true, T - 2 * DAY),   // 113：模糊印象（較晚）＋收藏
      S(EDGE, 'E00282', 1, T - 4 * DAY),                         // 111 延伸義：不熟悉
      S(EDGE113, 'E00282', 3, T - 4 * DAY),                      // 113 原題義：大致熟悉（同一時間 → 取較保守）
      S(FEAT115, 'E00329', 3, T - 3 * DAY),                      // 只有 115 的舊紀錄
    ],
    logs: [
      L('LSEED-1', T - 9 * DAY, CALL, 'E00119', 'flashcards', 'mastered'),
      L('LSEED-2', T - 8 * DAY, CALL, 'E00119', 'srs', 'good'),
      L('LSEED-3', T - 3 * DAY, CALL113, 'E00119', 'srs', 'good'),
      L('LSEED-4', T - 2 * DAY, CALL113, 'E00119', 'srs', 'hard', { queue: 'learning' }),
    ],
    results: [
      { resultId: 'QSEED1-0', attemptId: 'QSEED1', at: T - 5 * DAY, senseId: CALL113, entryId: 'E00119', type: 'meaning-choice', outcome: 'wrong', verdict: 'wrong', questionId: 'meaning-choice:' + CALL113, source: 'lexicon-auto', qIndex: 0 },
      { resultId: 'QSEED1-1', attemptId: 'QSEED1', at: T - 5 * DAY, senseId: CALL, entryId: 'E00119', type: 'zh-en-choice', outcome: 'correct', verdict: 'correct', questionId: 'zh-en-choice:' + CALL, source: 'lexicon-auto', qIndex: 1 },
    ],
    meta: [
      { key: 'quizNotes', value: { [CALL113]: { reasons: ['meaning'], note: '113 錯題筆記', improvedAt: null, hidden: false, hiddenAt: null, updatedAt: T - 4 * DAY }, [CALL]: { reasons: ['spelling'], note: '111 錯題筆記', improvedAt: null, hidden: false, hiddenAt: null, updatedAt: T - 6 * DAY } }, updatedAt: T - 4 * DAY },
      { key: 'mineNotes', value: { ['s:' + CALL113]: { t: 's:' + CALL113, f: { note: '113 我的筆記' }, ex: [], createdAt: T - 5 * DAY, updatedAt: T - 5 * DAY, deleted: false }, ['s:' + CALL]: { t: 's:' + CALL, f: { note: '111 我的筆記', mnemonic: 'call 叫 for 為了' }, ex: [{ en: 'The job calls for patience.', zh: '這份工作需要耐心。' }], createdAt: T - 8 * DAY, updatedAt: T - 8 * DAY, deleted: false } }, updatedAt: T - 5 * DAY },
      { key: 'mineTags', value: { v: 1, defs: {}, links: { ['s:' + CALL113]: { t: ['T-exam'], u: T - 5 * DAY }, ['s:' + CALL]: { t: ['T-again'], u: T - 7 * DAY } } }, updatedAt: T - 5 * DAY },
    ],
    lists: [{ id: 'LSEEDLIST01', name: '跨年度測試', desc: '', items: [{ k: 's', id: CALL, at: T - 7 * DAY }, { k: 's', id: CALL113, at: T - 6 * DAY }, { k: 's', id: FEAT, at: T - 6 * DAY }, { k: 's', id: FEAT115, at: T - 6 * DAY }], archived: false, deleted: false, createdAt: T - 7 * DAY, updatedAt: T - 6 * DAY, origin: null }],
    plans: [{ id: 'PSEEDPLAN01', v: 1, rev: 1, name: '跨年度測試計畫', goal: 'custom', mode: 'custom', criteria: {}, senseIds: [CALL, EDGE, CALL113, EDGE113], baseline: { at: T - 10 * DAY, levels: '3214', counts: { levels: [0, 1, 1, 1, 1], senses: 4 } }, dates: { start: new Date(T - 10 * DAY).toISOString().slice(0, 10), end: new Date(T + 30 * DAY).toISOString().slice(0, 10), examDate: null, examId: null, finalDays: 0 }, status: 'active', createdAt: T - 10 * DAY, updatedAt: T - 10 * DAY, history: [] }],
  };
}
async function seedLegacy(p, T) {
  const fx = legacyFixture(T);
  await IDB.put(p, 'senseStates', fx.senses);
  await IDB.put(p, 'reviewLogs', fx.logs);
  await IDB.put(p, 'quizResults', fx.results);
  await IDB.put(p, 'meta', fx.meta);
  await IDB.put(p, 'wordLists', fx.lists);
  await IDB.put(p, 'studyPlans', fx.plans);
  return fx;
}
const isAliasId = id => [CALL113, EDGE113, FEAT115, ARISE115].concat(FEAT_C !== FEAT ? [FEAT] : []).includes(id);

(async () => {
  const cleanOld = prepareOld();
  const browser = await chromium.launch();
  const T = Date.now();
  let M = null;   // 遷移測試共用的瀏覽器內容
  try {
    /* ============================================================ H01 */
    await step('H01', '資料', `新使用者：868 個詞條、${UNITS_TXT} 個字義（原始 2,616 個字義全部保留）；遷移標記完成；沒有錯誤`, async () => {
      const c = await browser.newContext(DESK);
      const p = await c.newPage(); const errs = watch(p);
      const b = await boot(p, base + '#/library');
      await p.waitForSelector('.page-sub, .page-head');
      const head = (await p.textContent('.page-head')).replace(/\s+/g, ' ');
      const info = await p.evaluate(async () => { const D = await import(new URL('js/data.js', location.href).href); const d = D.getData(); return { entries: d.counts.entries, senses: d.counts.senses, raw: d.counts.rawSenses, rawMap: d.rawSenseById.size, canon: d.canonical }; });
      const marker = await IDB.meta(p, 'canonicalMigration');
      await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-k="canon-migration"]');
      const txt = (await p.textContent('[data-k="canon-migration"]')).trim();
      await c.close();
      const ok = b === true && new RegExp(`868 個詞條、${UNITS_TXT} 個字義`).test(head) && info.entries === 868 && info.senses === UNITS && info.raw === 2616 && info.rawMap === 2616 && info.canon.ok && info.canon.mapVersion === MAPV
        && marker && marker.state === 'done' && marker.mapHash === info.canon.mapHash && /已完成/.test(txt) && !errs.length;
      return { ok, detail: `標題「${head.slice(0, 60)}」；資料 ${info.entries} 詞條、${info.senses} 學習單位、原始 ${info.raw}；對照 v${info.canon.mapVersion}／${info.canon.mapHash}；標記 ${marker && marker.state}；設定頁「${txt}」；錯誤 ${errs.length}${errs.length ? '：' + errs[0] : ''}` };
    });

    /* ============================================================ H02～H06：字庫顯示與同步（新使用者） */
    const C1 = await browser.newContext(DESK);
    const P1 = await C1.newPage(); const E1 = watch(P1);
    await boot(P1, base + '#/library');

    await step('H02', '字庫', '全部年度：call for 4 個義項各只出現一次，列出 111 與 113 的出處；同義不同寫法列在「其他年度寫法」', async () => {
      await searchLib(P1, 'call for');
      const rows = await senseRows(P1, 'E00119');
      await shot(P1, 'desktop-callfor-all-years');
      const need = rows && rows.find(r => r.sid === CALL);
      const ok = rows && rows.length === 4 && new Set(rows.map(r => r.sid)).size === 4 && rows.every(r => r.occ.length === 2 && /111/.test(r.occ[0]) && /113/.test(r.occ[1]))
        && need && /需要、要求/.test(need.def) && /需要、呼籲/.test(need.alt) && !rows.some(r => isAliasId(r.sid));
      return { ok, detail: rows ? rows.map(r => `${r.kind}「${r.def}」出處 ${r.occ.length}`).join('；') + `；其他寫法「${need && need.alt}」` : '找不到詞條' };
    });

    await step('H03', '字庫', '單一年度：篩選 113 顯示 113 的原始字義與「也出現在 111」；篩選 111 顯示 111 的字義', async () => {
      await searchLib(P1, 'call for', 113);
      const r113 = await senseRows(P1, 'E00119');
      await shot(P1, 'desktop-callfor-113');
      await clearChips(P1);
      await searchLib(P1, 'call for', 111);
      const r111 = await senseRows(P1, 'E00119');
      await clearChips(P1);
      const a = r113 && r113.find(r => r.sid === CALL), b = r111 && r111.find(r => r.sid === CALL);
      const ok = a && b && /需要、呼籲/.test(a.def) && /也出現在/.test(a.occLabel) && a.occ.length === 1 && /111/.test(a.occ[0]) && /113/.test(a.group || '')
        && /需要、要求/.test(b.def) && /111/.test(b.group || '') && r113.length === 4 && r111.length === 4;
      return { ok, detail: `113：「${a && a.def}」（${a && a.group}；${a && a.occLabel} ${a && a.occ.join('、')}）；111：「${b && b.def}」（${b && b.group}）` };
    });

    await step('H04', '字庫', 'edge：111 延伸義＋113 原題義的「優勢」放在 113 出處、標示原題義；「111＋原題義」篩選只顯示「邊緣」', async () => {
      await searchLib(P1, 'edge');
      const rows = await senseRows(P1, 'E00282');
      await clearChips(P1);
      await searchLib(P1, 'edge', 111, 'original');
      const r111 = await senseRows(P1, 'E00282');
      await clearChips(P1);
      const adv = rows && rows.find(r => r.sid === EDGE);
      const ok = rows && rows.length === 3 && adv && /113/.test(adv.group || '') && adv.kind === '原題義' && /優勢/.test(adv.def) && adv.occ.length === 2
        && r111 && r111.length === 1 && /邊緣/.test(r111[0].def);
      return { ok, detail: `全部年度 ${rows && rows.map(r => `${r.group && r.group.slice(0, 3)} ${r.kind}「${r.def}」`).join('；')}；111＋原題義：${r111 && r111.map(r => r.def).join('、')}` };
    });

    await step('H05', '同步', '熟悉度跨年度同步：全部年度標記「大致熟悉」→ 篩選 111、113 都顯示同一個熟悉度；只寫入一筆紀錄、詞條統計不重複', async () => {
      await searchLib(P1, 'call for');
      await P1.click(`article[data-eid="E00119"] .sense[data-sid="${CALL}"] .lvseg button[data-v="3"]`);
      await P1.waitForTimeout(600);
      const marked = (await P1.textContent('article[data-eid="E00119"] .lv-count')).trim();
      await searchLib(P1, 'call for', 113);
      const a = (await senseRows(P1, 'E00119')).find(r => r.sid === CALL);
      await clearChips(P1);
      await searchLib(P1, 'call for', 111);
      const b = (await senseRows(P1, 'E00119')).find(r => r.sid === CALL);
      await clearChips(P1);
      await P1.waitForTimeout(500);
      const recs = (await IDB.all(P1, 'senseStates')).filter(r => r.entryId === 'E00119' && r.level > 0);
      const ok = a.level === 3 && b.level === 3 && recs.length === 1 && recs[0].id === CALL && /1\/4/.test(marked);
      return { ok, detail: `113 顯示 ${a.level}、111 顯示 ${b.level}；IndexedDB 紀錄 ${recs.map(r => r.id + '=' + r.level).join(',')}；${marked}` };
    });

    await step('H06', '同步', '收藏跨年度同步：在 113 篩選收藏 → 111 篩選已收藏；在 111 取消 → 113 也取消', async () => {
      await searchLib(P1, 'call for', 113);
      await P1.click(`article[data-eid="E00119"] .sense[data-sid="${CALL}"] [data-act="sfav"]`); await P1.waitForTimeout(500);
      await clearChips(P1);
      await searchLib(P1, 'call for', 111);
      const on111 = (await senseRows(P1, 'E00119')).find(r => r.sid === CALL).fav;
      await P1.click(`article[data-eid="E00119"] .sense[data-sid="${CALL}"] [data-act="sfav"]`); await P1.waitForTimeout(500);
      await clearChips(P1);
      await searchLib(P1, 'call for', 113);
      const off113 = (await senseRows(P1, 'E00119')).find(r => r.sid === CALL).fav;
      await clearChips(P1);
      const recs = (await IDB.all(P1, 'senseStates')).filter(r => r.entryId === 'E00119');
      const ok = on111 === true && off113 === false && recs.every(r => !isAliasId(r.id)) && recs.length === 1 && recs[0].fav === false;
      return { ok, detail: `113 收藏後 111 顯示 ${on111}；111 取消後 113 顯示 ${off113}；紀錄 ${recs.map(r => `${r.id} fav=${r.fav}`).join(',')}` };
    });

    await step('H11', '去重', '單字卡：111＋113 範圍的卡片沒有重複義項（張數＝兩年度不重複的學習單位數）；實際開始的單字卡進度也沒有重複', async () => {
      const r = await P1.evaluate(async () => {
        const D = await import(new URL('js/data.js', location.href).href);
        const K = await import(new URL('js/flashcards/deck.js', location.href).href);
        const C = await import(new URL('js/canon.js', location.href).href);
        const data = D.getData();
        const cfg = { ...K.defaultConfig(), years: [111, 113], size: 'all' };
        const ctx = { level: () => 0, entryFav: () => false, senseFav: () => false, base: null };
        const sc = K.selectScope(data, cfg, ctx);
        const ids = sc.items.flatMap(it => it.senses.map(s => s.senseId));
        const want = new Set([...data.rawSenseById.values()].filter(s => s._.year === 111 || s._.year === 113).map(s => C.canonId(s.senseId))).size;
        const deck = K.buildDeck(data, { ...cfg, size: 9999 }, sc, ctx);
        const cardIds = (deck.cards || deck).flatMap(c => c.s);
        return { n: ids.length, uniq: new Set(ids).size, want, cards: cardIds.length, cardsUniq: new Set(cardIds).size, raw111113: [...data.rawSenseById.values()].filter(s => s._.year === 111 || s._.year === 113).length };
      });
      /* 實際開始一輪（全部年度、20 張） */
      await P1.goto(base + '#/flashcards'); await P1.waitForSelector('[data-fc="start"]');
      await P1.click('[data-fc="start"]'); await P1.waitForSelector('#fc-card', { timeout: 20000 });
      const sess = await P1.evaluate(() => JSON.parse(localStorage.getItem('gsatVocabLab.flashcards.session.v1')));
      const sids = sess.cards.flatMap(c => c.s);
      await P1.goto(base + '#/'); await P1.waitForTimeout(300);
      const ok = r.n === r.want && r.uniq === r.n && r.cardsUniq === r.cards && r.want < r.raw111113 && sids.length === new Set(sids).size && sids.every(s => !isAliasId(s));
      return { ok, detail: `111＋113：${r.n} 個學習單位（不重複 ${r.uniq}，應為 ${r.want}；原始字義 ${r.raw111113}）；牌組 ${r.cards} 張、不重複 ${r.cardsUniq}；實際開始 ${sess.cards.length} 張、義項重複 ${sids.length - new Set(sids).size}` };
    });

    await step('H13', '統計', `學習統計：學習總覽、字庫、學習分析的字義總數都是 ${UNITS_TXT}；各年度字義數＝不重複學習單位數`, async () => {
      await P1.goto(base + '#/'); await P1.waitForSelector('.home-stats, .stats');
      const home = (await P1.textContent('[data-hstat="senses"]')).replace(/\s+/g, ' ');   // v8.4.0：可學字義在首頁四格
      const st = await P1.evaluate(async () => {
        const D = await import(new URL('js/data.js', location.href).href);
        const PR = await import(new URL('js/progress.js', location.href).href);
        const s = PR.computeStats(D.getData());
        return { senses: s.senses, years: Array.isArray(s.byYear) ? Object.fromEntries(s.byYear.map(v => [v.year, v.senses])) : null };
      });
      await P1.goto(base + '#/analytics'); await P1.waitForTimeout(2500);
      const an = (await P1.textContent('main')).replace(/\s+/g, ' ');
      const want = Object.fromEntries(Object.entries(CANON_NOW.counts.byYear).map(([y, v]) => [y, v.canonicalSenses]));   // v8.3.0：477／489／493／504／618
      const yearsOk = !st.years || Object.keys(want).every(y => st.years[y] === want[y]);
      const ok = st.senses === UNITS && new RegExp(UNITS_TXT).test(home) && yearsOk && !/2,616/.test(an);
      return { ok, detail: `總覽「${home.slice(0, 50)}」；computeStats ${st.senses}；各年度 ${st.years ? JSON.stringify(st.years) : '（無年度統計）'}；學習分析頁含 2,616 ${/2,616/.test(an)}` };
    });

    await step('H14', '去重', '自我測驗：混合題型 50 題，同一個學習單位不會出現兩題（題目仍記錄出題的原始字義）', async () => {
      const r = await P1.evaluate(async () => {
        const D = await import(new URL('js/data.js', location.href).href);
        const B = await import(new URL('js/quiz/builder.js', location.href).href);
        const T = await import(new URL('js/quiz/types.js', location.href).href);
        const bank = await import(new URL('js/quiz/bank.js', location.href).href);
        const C = await import(new URL('js/canon.js', location.href).href);
        await bank.loadBase(); await bank.loadTypes(T.AUTO_TYPES);
        const data = D.getData();
        const scope = data.entries.filter(e => e.senses.some(s => (s._.members || []).length > 1)).flatMap(e => e.senses.map(s => ({ s, e })));
        const cfg = { ...B.defaultConfig(), mode: 'mixed', size: 50 };
        const avail = B.availability(scope, { speech: false });
        let dup = 0, n = 0;
        for (let i = 0; i < 5; i++) {
          const q = B.buildQuiz({ data, cfg, scope, avail, seed: 'h14-' + i }).questions;
          const ids = q.flatMap(x => (x.type === 'matching' ? x.pairs.map(p => p.senseId) : [x.senseId])).map(C.canonId);
          dup += ids.length - new Set(ids).size; n += q.length;
        }
        return { dup, n, scope: scope.length };
      });
      return { ok: r.dup === 0 && r.n > 0, detail: `只含合併詞條的範圍（${r.scope} 個學習單位）出 5 份測驗共 ${r.n} 題；同一學習單位重複 ${r.dup}` };
    });

    await step('H16', '版面', '手機 375／320 與電腦：跨年度出處不造成水平捲動；截圖', async () => {
      const outs = [];
      for (const w of [375, 320]) {
        const c = await browser.newContext(PHONE(w));
        const p = await c.newPage();
        await boot(p, base + '#/library');
        await searchLib(p, 'call for');
        await p.waitForSelector('article[data-eid="E00119"]');
        await p.evaluate(() => document.querySelector('article[data-eid="E00119"]').scrollIntoView());
        await p.waitForTimeout(300);
        const sw = await p.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, iw: window.innerWidth, chips: [...document.querySelectorAll('article[data-eid="E00119"] .occ-chip')].every(el => el.getBoundingClientRect().right <= window.innerWidth + 1) }));
        await shot(p, `phone${w}-callfor`);
        outs.push({ w, ...sw });
        await c.close();
      }
      await searchLib(P1, 'edge'); await P1.waitForTimeout(300);
      await P1.evaluate(() => document.querySelector('article[data-eid="E00282"]').scrollIntoView());
      await shot(P1, 'desktop-edge');
      const ok = outs.every(o => o.sw <= o.iw && o.chips);
      return { ok, detail: outs.map(o => `${o.w}px：頁寬 ${o.sw}／視窗 ${o.iw}、出處標籤在畫面內 ${o.chips}`).join('；') };
    });
    await C1.close();
    if (E1.length) rec('H00', '錯誤', '新使用者頁面沒有 JavaScript 錯誤', false, E1.slice(0, 3).join(' | '));

    /* ============================================================ H07～H10：從 v8.2.4 升級 */
    const C2 = await browser.newContext(DESK);
    const P2 = await C2.newPage(); const E2 = watch(P2);
    M = { C2, P2 };
    let fx = null, dumpOld = null;
    await step('H07', '遷移', 'v8.2.4 → v8.3.0：熟悉度（最近操作優先／同時取保守）、收藏、作答紀錄、複習排程、測驗結果、錯題筆記、單字本、筆記、標籤、學習計畫全部併入 canonical ID，沒有遺失', async () => {
      await boot(P2, OLD + '#/');
      fx = await seedLegacy(P2, T);
      await boot(P2, OLD + '#/');          // 讓 v8.2.4 依作答紀錄建立排程、寫入 localStorage 備援（與學生實際使用相同）
      await P2.waitForTimeout(800);
      dumpOld = { senses: await IDB.all(P2, 'senseStates'), states: await IDB.all(P2, 'reviewStates'), logs: await IDB.all(P2, 'reviewLogs') };
      const oldAliasStates = dumpOld.states.filter(s => isAliasId(s.senseId)).map(s => s.senseId);
      /* 更新到 v8.3.0 */
      await boot(P2, base + '#/');
      await P2.waitForTimeout(800);
      const senses = await IDB.all(P2, 'senseStates');
      const logs = await IDB.all(P2, 'reviewLogs');
      const states = await IDB.all(P2, 'reviewStates');
      const results = await IDB.all(P2, 'quizResults');
      const lists = await IDB.all(P2, 'wordLists');
      const plans = await IDB.all(P2, 'studyPlans');
      const qn = await IDB.meta(P2, 'quizNotes');
      const mn = await IDB.meta(P2, 'mineNotes');
      const mt = await IDB.meta(P2, 'mineTags');
      const marker = await IDB.meta(P2, 'canonicalMigration');
      const backupRec = await IDB.meta(P2, 'canonicalMigrationBackup:' + MAPV);
      const S = id => senses.find(r => r.id === id) || {};
      const call = S(CALL), edge = S(EDGE), feat = S(FEAT_C);
      const callState = states.find(s => s.senseId === CALL);
      const list = lists.find(l => l.id === 'LSEEDLIST01');
      const plan = plans.find(p => p.id === 'PSEEDPLAN01');
      const note = mn && mn['s:' + CALL];
      const noteTxt = JSON.stringify(note || {});
      const checks = {
        noAlias: !senses.some(r => isAliasId(r.id)) && !logs.some(r => isAliasId(r.senseId)) && !states.some(s => isAliasId(s.senseId)) && !results.some(r => isAliasId(r.senseId)),
        call: call.level === 2 && call.fav === true && call.firstStudiedAt === T - 10 * DAY && call.lastStudiedAt === T - 2 * DAY,
        edge: edge.level === 1, feat: feat.level === 3,
        logs: logs.length === fx.logs.length && logs.filter(r => r.srcSenseId === CALL113).length === 2 && logs.every(r => r.senseId === CALL),
        srs: !!callState && callState.reviews >= 3 && oldAliasStates.includes(CALL113),
        results: results.length === 2 && results.every(r => r.senseId === CALL) && results.find(r => r.resultId === 'QSEED1-0').srcSenseId === CALL113,
        quizNotes: qn && Object.keys(qn).length === 1 && /113 錯題筆記/.test(qn[CALL].note) && /111 錯題筆記/.test(qn[CALL].note),
        list: list && JSON.stringify(list.items.map(i => i.id)) === JSON.stringify([CALL, FEAT_C]),
        notes: note && /111 我的筆記/.test(noteTxt) && /113 我的筆記/.test(noteTxt) && /call 叫 for 為了/.test(noteTxt) && !mn['s:' + CALL113],
        tags: mt && mt.links['s:' + CALL] && mt.links['s:' + CALL].t.sort().join() === 'T-again,T-exam' && !mt.links['s:' + CALL113],
        plan: plan && JSON.stringify(plan.senseIds) === JSON.stringify([CALL, EDGE]) && plan.baseline.levels === '12',
        marker: marker && marker.state === 'done' && marker.report.before.senseStates === 3 && marker.report.senses.conflictCount === 2 && marker.report.reviewLogs.rewritten === 2,
        backup: backupRec && backupRec.idb && backupRec.idb.senseStates.some(r => r.id === CALL113 && r.level === 2) && backupRec.idb.reviewLogs.some(r => r.senseId === CALL113),
      };
      fs.writeFileSync(path.join(out, 'h07-marker.json'), JSON.stringify(marker, null, 2));
      const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
      return { ok: !bad.length, detail: `未通過：${bad.join('、') || '無'}；call for 熟悉度 ${call.level}、收藏 ${call.fav}；edge ${edge.level}；feature ${feat.level}；作答紀錄 ${logs.length} 筆（改寫 ${marker && marker.report.reviewLogs.rewritten}）；排程 call for 複習 ${callState && callState.reviews} 次（v8.2.4 的舊 ID 排程 ${oldAliasStates.join(',')}）；衝突 ${marker && marker.report.senses.conflictCount}（${marker && JSON.stringify(marker.report.senses.rules)}）；單字本 ${list && list.items.map(i => i.id).join(',')}；計畫 ${plan && plan.senseIds.join(',')}／${plan && plan.baseline.levels}` };
    });

    await step('H08', '遷移', '畫面：字庫、錯題本、單字本、設定頁都顯示合併後的結果', async () => {
      await searchLib(P2, 'call for');
      const r = (await senseRows(P2, 'E00119')).find(x => x.sid === CALL);
      await P2.goto(base + '#/my?tab=lists'); await P2.waitForSelector('[data-list="LSEEDLIST01"]', { timeout: 15000 });
      const listTxt = (await P2.textContent('[data-list="LSEEDLIST01"] .wl-item-meta')).replace(/\s+/g, ' ');
      await P2.goto(base + '#/settings?section=privacy'); await P2.waitForSelector('[data-k="canon-migration"]'); await P2.waitForTimeout(800);
      const set = (await P2.textContent('[data-k="canon-migration"]')).trim();
      const canonBox = (await P2.textContent('[data-async="canon"]')).replace(/\s+/g, ' ');
      await shot(P2, 'desktop-settings-migration');
      const ok = r && r.level === 2 && r.fav === true && /^2 個字義/.test(listTxt) && /合併 3 筆舊字義紀錄/.test(set) && /2 個義項的熟悉度不同/.test(set) && /整合前的原始資料/.test(canonBox) && /下載整合前資料/.test(canonBox);
      return { ok, detail: `字庫 call for「需要」熟悉度 ${r && r.level}、收藏 ${r && r.fav}；單字本「${listTxt}」；設定「${set}」` };
    });

    await step('H09', '冪等', '重新整理兩次：不再遷移（標記時間不變）、資料完全相同、備份保留第一份', async () => {
      const dump = async () => JSON.stringify({ s: (await IDB.all(P2, 'senseStates')).sort((a, b) => (a.id < b.id ? -1 : 1)), l: (await IDB.all(P2, 'reviewLogs')).sort((a, b) => (a.logId < b.logId ? -1 : 1)), r: await IDB.all(P2, 'quizResults'), w: await IDB.all(P2, 'wordLists'), p: (await IDB.all(P2, 'studyPlans')).map(x => ({ ...x, updatedAt: 0 })), qn: await IDB.meta(P2, 'quizNotes'), mn: await IDB.meta(P2, 'mineNotes'), mt: await IDB.meta(P2, 'mineTags') });
      const m0 = await IDB.meta(P2, 'canonicalMigration');
      const b0 = await IDB.meta(P2, 'canonicalMigrationBackup:' + MAPV);
      const d0 = await dump();
      await boot(P2, base + '#/'); await P2.waitForTimeout(600);
      await boot(P2, base + '#/'); await P2.waitForTimeout(600);
      const m1 = await IDB.meta(P2, 'canonicalMigration');
      const b1 = await IDB.meta(P2, 'canonicalMigrationBackup:' + MAPV);
      const d1 = await dump();
      const ok = m0.at === m1.at && b0.at === b1.at && d0 === d1;
      return { ok, detail: `標記時間 ${m0.at === m1.at ? '不變' : '改變'}；備份時間 ${b0.at === b1.at ? '不變' : '改變'}；資料 ${d0 === d1 ? '完全相同' : '有差異'}（${d0.length} 字元）` };
    });

    await step('H10', '相容', '尚未更新的舊版分頁寫入舊 ID：新版分頁立即併入（最近操作優先），儲存中不留舊 ID', async () => {
      const P3 = await C2.newPage();
      await boot(P3, OLD + '#/');
      await P2.goto(base + '#/library'); await P2.waitForTimeout(400);
      await P3.evaluate(async id => { const s = await import(new URL('js/store.js', location.href).href); s.change([{ kind: 'sense', id, entryId: 'E00119', level: 4 }], '舊版分頁標記'); await s.whenSaved(); }, CALL113);
      await P2.waitForTimeout(1500);
      const lv = await P2.evaluate(async id => (await import(new URL('js/store.js', location.href).href)).getSenseLevel(id), CALL);
      const senses = await IDB.all(P2, 'senseStates');
      await P3.close();
      const ok = lv === 4 && !senses.some(r => isAliasId(r.id)) && senses.find(r => r.id === CALL).level === 4;
      return { ok, detail: `新版分頁 call for 熟悉度 ${lv}；儲存中的舊 ID ${senses.filter(r => isAliasId(r.id)).map(r => r.id).join(',') || '無'}` };
    });

    await step('H12', '相容', '匯入 v8.2.4 格式的舊備份（含舊 ID 的熟悉度與作答紀錄）：合併到 canonical ID；匯出的新備份不含舊 ID', async () => {
      const r = await P2.evaluate(async ([A, C, T, DAY]) => {
        const bk = await import(new URL('js/backup.js', location.href).href);
        const obj = await bk.buildBackup();
        delete obj.integrity;
        obj.senses = obj.senses.concat([{ id: A, entryId: 'E00060', level: 3, fav: true, favAt: T - DAY, firstStudiedAt: T - 2 * DAY, lastStudiedAt: T - DAY, updatedAt: T - DAY }]);
        obj.reviewLogs = obj.reviewLogs.concat([{ logId: 'LIMPORT-1', v: 1, at: T - DAY, source: 'flashcards', senseId: A, entryId: 'E00060', rating: 'good', grade: 3, levelBefore: 2, levelAfter: 3, mode: 'en-zh', cardUnit: 'sense', cardKey: A, sessionId: 'SI', flipped: true, revisit: false, elapsedMs: 1000 }]);
        obj.counts.senses = obj.senses.length; obj.counts.reviewLogs = obj.reviewLogs.length;
        const p = await bk.parseBackup(obj);
        const res = await bk.applyBackup(p, 'merge');
        const s = await import(new URL('js/store.js', location.href).href);
        const after = await bk.buildBackup();
        return { errors: res.errors, level: s.getSenseLevel(C), fav: s.isSenseFav(C), aliasInExport: after.senses.some(x => x.id === A) || after.reviewLogs.some(x => x.senseId === A), logSrc: after.reviewLogs.filter(x => x.srcSenseId === A).length };
      }, [ARISE115, ARISE, T, DAY]);
      const senses = await IDB.all(P2, 'senseStates');
      const ok = !r.errors.length && r.level === 3 && r.fav === true && !r.aliasInExport && r.logSrc === 1 && !senses.some(x => x.id === ARISE115);
      return { ok, detail: `匯入後 arise 熟悉度 ${r.level}、收藏 ${r.fav}；新備份含舊 ID ${r.aliasInExport}；作答紀錄保留原始 ID（srcSenseId）${r.logSrc} 筆；錯誤 ${r.errors.join('、') || '無'}` };
    });

    await step('H15', '回復', '還原整合前資料：原始紀錄（含舊 ID）原樣寫回、標記清除；重新整理後再次整合，結果與第一次相同', async () => {
      const r = await P2.evaluate(async () => (await import(new URL('js/canonmigrate.js', location.href).href)).restoreBackup());
      const restored = await IDB.all(P2, 'senseStates');
      const markerGone = !(await IDB.meta(P2, 'canonicalMigration'));
      const hadAlias = restored.some(x => x.id === CALL113 && x.level === 2);
      await boot(P2, base + '#/'); await P2.waitForTimeout(800);
      const again = await IDB.all(P2, 'senseStates');
      const m = await IDB.meta(P2, 'canonicalMigration');
      const call = again.find(x => x.id === CALL);
      const ok = r.ok && hadAlias && markerGone && m && m.state === 'done' && !again.some(x => isAliasId(x.id)) && call && call.level === 2 && call.fav === true;
      return { ok, detail: `還原 ${r.ok}；寫回的舊紀錄含 113 call for ${hadAlias}；標記清除 ${markerGone}；重新整合後 call for 熟悉度 ${call && call.level}、收藏 ${call && call.fav}；標記 ${m && m.state}` };
    });
    if (E2.length) rec('H00b', '錯誤', '升級測試頁面沒有 JavaScript 錯誤', false, E2.slice(0, 3).join(' | '));
    await C2.close();

    /* ============================================================ H17：已安裝 PWA 的實際更新 */
    await step('H17', 'PWA', '已安裝的 v8.2.4（Service Worker 控制中）→ 背景下載目前版本（v8.3.0 以上）→「立即更新」：版本為 site.js 版本、離線快取含對照檔、舊 ID 紀錄完成整合', async () => {
      const srv = await startServer(path.join(repo, '_old830', 'lab'));
      const c = await browser.newContext(DESK);
      const p = await c.newPage(); const errs = watch(p);
      try {
        await boot(p, srv.base + '#/');
        await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 });
        const v0 = (await p.textContent('.footer-ver')).trim();
        await seedLegacy(p, T);
        await boot(p, srv.base + '#/'); await p.waitForTimeout(800);
        srv.root = labDir;
        await p.evaluate(async () => (await import(new URL('js/pwa.js', location.href).href)).checkUpdate());
        await p.waitForSelector('#pwa-update:not([hidden]) [data-pwa="apply"]', { timeout: 90000 });
        await shot(p, 'desktop-pwa-update-banner');
        await p.click('#pwa-update [data-pwa="apply"]');
        await p.waitForFunction(v => (document.querySelector('.footer-ver') || {}).textContent === 'v' + v, SITE_VERSION, { timeout: 60000 });
        await p.waitForFunction(() => window.__gsatBooted === true, null, { timeout: 60000 });
        await p.waitForTimeout(1200);
        const v1 = (await p.textContent('.footer-ver')).trim();
        const cached = await p.evaluate(async () => { const ks = await caches.keys(); for (const k of ks) { const c = await caches.open(k); if (await c.match(new URL('data/canonical-senses.json', location.href).href)) return k; } return null; });
        const senses = await IDB.all(p, 'senseStates');
        const m = await IDB.meta(p, 'canonicalMigration');
        const call = senses.find(x => x.id === CALL);
        const ok = v0 === 'v8.2.4' && v1 === `v${SITE_VERSION}` && !!cached && m && m.state === 'done' && !senses.some(x => isAliasId(x.id)) && call && call.level === 2 && call.fav && !errs.length;
        return { ok, detail: `${v0} → ${v1}；離線快取 ${cached || '沒有對照檔'}；整合 ${m && m.state}；call for 熟悉度 ${call && call.level}、收藏 ${call && call.fav}；錯誤 ${errs.length}${errs.length ? '：' + errs[0] : ''}` };
      } finally { await c.close(); srv.close(); }
    });
  } finally {
    await browser.close();
    cleanOld();
    const fail = results.filter(r => !r.ok);
    fs.writeFileSync(path.join(out, 'results-v8-3-0.json'), JSON.stringify(results, null, 2));
    console.log(`\n${results.length - fail.length}/${results.length} 通過`);
    process.exit(fail.length ? 1 : 0);
  }
})();
