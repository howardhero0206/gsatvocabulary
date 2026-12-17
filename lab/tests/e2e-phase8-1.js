/* ==========================================================================
   Phase 8.1 端對端測試：發布前品質審查（資料安全、XSS／CSV、待審題庫隔離、首次使用匯入、備份提醒、
   資料隔離、Service Worker 傳輸與中斷、長時間使用）
   需求：Node.js 20+ 與 Playwright（Chromium）。只在本機執行，不會連到正式網址。
   用法（repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase8-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-1-test-output
   W14／W15 會在 127.0.0.1 另一個連接埠啟動「模擬 GitHub Pages」的伺服器（gzip、ETag／304、max-age=600）。
   ONLY=W01,W07 只跑部分項目。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { makeFixture } = require('./fixtures-phase7.js');

const base = process.argv[2];
const lexPath = process.argv[3];
const out = process.argv[4] || '/tmp/phase8-1-test-output';
fs.mkdirSync(out, { recursive: true });
const labDir = path.resolve(path.dirname(path.dirname(lexPath)));
const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
const E = lex.entries;
/* v8.3.0：不同年度相同的義項以 canonical ID 為學習單位；別名字義寫入時會整合到 canonical ID，
   這裡的逐筆比較只用 canonical ID 本身的字義（別名的整合由 e2e-v8-3-0 驗證） */
const CM = require('./canon-model.js');
const CANON = CM.buildUnits(lex, CM.loadCanon(path.dirname(lexPath)));
const ALIAS = new Set([...CANON.raw.keys()].filter(id => CANON.cid(id) !== id));
const SENSES = E.flatMap(e => e.senses.filter(s => !ALIAS.has(s.senseId)).map(s => ({ e, s })));
const BOM = '﻿';
const SITE_VERSION = /version: '(\d+\.\d+\.\d+)'/.exec(fs.readFileSync(path.join(labDir, 'js/site.js'), 'utf8'))[1];

const results = [];
function rec(id, area, name, ok, detail) { results.push({ id, area, name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : ''); }
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) { const m = e && e.message ? e.message.split('\n') : [String(e)]; rec(id, area, name, false, 'exception: ' + m[0]); }
}

/* 在頁面載入前安裝：可依條件讓 IndexedDB 寫入失敗（模擬儲存空間不足：交易中止，所有變更回復） */
function faultInit() {
  window.__xss = 0;
  window.__fail = null;   // { store, key? }
  const orig = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value, key) {
    const f = window.__fail;
    const req = orig.call(this, value, key);
    if (f && this.name === f.store && (!f.key || (value && value.key === f.key))) {
      window.__failHits = (window.__failHits || 0) + 1;
      try { this.transaction.abort(); } catch (e) { /* noop */ }
    }
    return req;
  };
}

(async () => {
  const browser = await chromium.launch();
  const errors = [], external = [];
  const allowed = [/Failed to load resource/, /AbortError/, /\[backup\]/, /transaction/i, /aborted/i, /IndexedDB/];
  const origin = new URL(base).origin;
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !allowed.some(re => re.test(m.text()))) errors.push(`${tag} console: ${m.text()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !/^(blob|data):/.test(u) && !/127\.0\.0\.1/.test(u)) external.push(`${tag} ${u}`); });
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  async function fresh(opts = DESK, tag = 'desk', init = faultInit) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    if (init) await c.addInitScript(init);
    const p = await c.newPage(); watch(p, tag);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await ready(p);
    return { c, p };
  }
  const U = (p, rel) => new URL(rel, base).href;
  async function ready(p) {
    for (let i = 0; i < 100; i++) {
      const ok = await p.evaluate(async u => { try { const m = await import(u); return m.isReady(); } catch (e) { return false; } }, U(p, 'js/mine/mstore.js')).catch(() => false);
      if (ok) return; await p.waitForTimeout(100);
    }
  }
  /* 頁面內呼叫網站模組（與網站共用同一個模組實例） */
  const mod = (p, rel, fnSrc, arg) => p.evaluate(async ([u, src, a]) => { const m = await import(u); return (0, eval)(src)(m, a); }, [U(p, rel), fnSrc, arg]);
  async function snapshot(p) {
    return p.evaluate(async u => { const s = await import(u); return JSON.stringify(s.allSenseRecs().map(r => [r.id, r.level, r.fav, r.updatedAt]).sort()); }, U(p, 'js/store.js'));
  }
  async function idbSenses(p) {
    return p.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open('gsat-vocabulary-lab'); r.onsuccess = () => { const db = r.result; const q = db.transaction('senseStates', 'readonly').objectStore('senseStates').getAll(); q.onsuccess = () => { res(JSON.stringify(q.result.map(x => [x.id, x.level, x.fav, x.updatedAt]).sort())); db.close(); }; q.onerror = () => rej(q.error); }; r.onerror = () => rej(r.error); }));
  }
  async function mark(p, n, level, offset = 0) {
    return p.evaluate(async ([u, list, lv]) => { const s = await import(u); return s.change(list.map(([id, e]) => ({ kind: 'sense', id, entryId: e, level: lv })), '測試標記'); }, [U(p, 'js/store.js'), SENSES.slice(offset, offset + n).map(x => [x.s.senseId, x.e.entryId]), level]);
  }
  async function exportObj(p) { return mod(p, 'js/backup.js', 'async m => JSON.parse(JSON.stringify(await m.buildBackup()))'); }
  /* 透過網站實際的匯入流程（檔案選擇 → 預覽 → 選擇方式 → 確認），回傳過程中出現的對話框標題 */
  async function importViaUI(p, obj, mode = 'merge', { confirm = true, cancelReplace = false, wait = 2500 } = {}) {
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('#import-file', { state: 'attached' });
    const f = path.join(out, `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
    fs.writeFileSync(f, typeof obj === 'string' ? obj : JSON.stringify(obj));
    await p.setInputFiles('#import-file', f);
    const titles = [];
    let quiet = 0;
    for (let i = 0; i < 80; i++) {
      await p.waitForTimeout(150);
      const m = await p.$('.modal');
      if (!m) { quiet++; if (titles.length && quiet > 8) break; continue; }
      quiet = 0;
      const title = ((await p.textContent('.modal h2, .modal .modal-title').catch(() => '')) || '').trim();
      if (!titles.length || titles[titles.length - 1] !== title) titles.push(title);
      if (/匯入學習紀錄/.test(title)) {
        await p.check(`.modal input[name="imode"][value="${mode}"]`);
        if (!confirm) { await p.click('.modal button:has-text("取消匯入")'); break; }
        await p.click('.modal button:text-is("匯入")');
      } else if (/確定要覆蓋/.test(title)) { titles.push('compare:' + ((await p.textContent('.modal [data-k="compare"]').catch(() => '')) || '').trim()); await p.click(confirm && !cancelReplace ? '.modal button:has-text("確定覆蓋")' : '.modal button:text-is("取消")'); }
      else if (/部分資料沒有成功匯入/.test(title)) { await p.click('.modal button:has-text("還原到匯入前")'); }
      else { await p.click('.modal .modal-actions button:last-child, .modal button.primary').catch(() => {}); }
    }
    await p.waitForTimeout(wait);
    return titles;
  }

  /* ------------------------------ AUD-01：匯入與儲存失敗 ------------------------------ */
  await step('W01', '資料安全', '匯入前安全備份無法保存（模擬儲存空間不足）：取消匯入、目前紀錄不變、不會沿用更早的舊安全備份', async () => {
    const { c, p } = await fresh();
    await mark(p, 25, 3);
    await p.waitForTimeout(400);
    // 先建立一份「舊的」安全備份（模擬前一次匯入），再讓下一次安全備份寫入失敗
    const old = await mod(p, 'js/backup.js', 'async m => { await m.saveSafety("舊的測試安全備份"); return (await m.safetyInfo()).at; }');
    const before = await snapshot(p);
    const src = await exportObj(p);
    src.senses = src.senses.map(s => ({ ...s, level: 1, updatedAt: s.updatedAt + 60000 }));   // 匯入檔會把 25 個字義改成 1
    await p.evaluate(() => { window.__fail = { store: 'meta', key: 'safetyBackup' }; });
    const titles = await importViaUI(p, src, 'merge');
    await p.evaluate(() => { window.__fail = null; });
    const after = await snapshot(p);
    const info = await mod(p, 'js/backup.js', 'async m => (await m.safetyInfo())');
    await p.goto(base + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats'); await ready(p);
    const reloaded = await snapshot(p);
    await c.close();
    const ok = titles.some(t => /已取消匯入/.test(t)) && before === after && before === reloaded && info && info.at === old;
    return { ok, detail: `對話框：${titles.join(' → ')}；紀錄不變 ${before === after}（重新整理後 ${before === reloaded}）；安全備份仍是原本那份 ${info && info.at === old}` };
  });

  await step('W02', '資料安全', '匯入時熟悉度寫入 IndexedDB 失敗：提示「部分資料沒有成功匯入」、目前紀錄不變（記憶體與資料庫一致）、可還原到匯入前', async () => {
    const { c, p } = await fresh();
    await mark(p, 30, 2);
    await p.waitForTimeout(500);
    const before = await snapshot(p), dbBefore = await idbSenses(p);
    const src = await exportObj(p);
    src.senses = src.senses.map(s => ({ ...s, level: 4, updatedAt: s.updatedAt + 60000 }));
    await p.evaluate(() => { window.__fail = { store: 'senseStates' }; });
    const titles = await importViaUI(p, src, 'replace');
    await p.evaluate(() => { window.__fail = null; });
    await p.waitForTimeout(800);
    const mem = await snapshot(p), db = await idbSenses(p);
    await p.goto(base + '#/'); await p.reload(); await p.waitForSelector('.home-stats, .stats'); await ready(p);
    const reloaded = await snapshot(p);
    await c.close();
    const ok = titles.some(t => /部分資料沒有成功匯入/.test(t)) && mem === before && db === dbBefore && reloaded === before;
    return { ok, detail: `對話框：${titles.join(' → ')}；記憶體不變 ${mem === before}、資料庫不變 ${db === dbBefore}、重新整理後不變 ${reloaded === before}` };
  });

  await step('W03', '資料安全', '空白備份檔不能「完整覆蓋」既有紀錄；合併空白檔不改變任何紀錄；覆蓋時顯示目前與檔案的已學習字義數比較', async () => {
    const { c: c0, p: p0 } = await fresh(DESK, 'empty');
    const empty = await exportObj(p0);   // 全新裝置（例如剛安裝的主畫面 App）匯出的檔案
    await c0.close();
    const { c, p } = await fresh();
    await mark(p, 29, 3);
    await p.waitForTimeout(400);
    const before = await snapshot(p);
    const t1 = await importViaUI(p, empty, 'replace');
    const a1 = await snapshot(p);
    const t2 = await importViaUI(p, empty, 'merge');
    const a2 = await snapshot(p);
    // 檔案比目前少：覆蓋前要顯示比較與警告（這次按取消）
    const fewer = await exportObj(p);
    fewer.senses = fewer.senses.slice(0, 5);
    const t3 = await importViaUI(p, fewer, 'replace', { cancelReplace: true });
    const a3 = await snapshot(p);
    await c.close();
    const cmp = t3.find(t => t.startsWith('compare:')) || '';
    const ok = t1.some(t => /已取消覆蓋/.test(t)) && a1 === before && a2 === before && /29/.test(cmp) && /5/.test(cmp) && /建議改用「合併」/.test(cmp) && a3 === before;
    return { ok, detail: `空白檔覆蓋：${t1.join(' → ')}；合併空白不變 ${a2 === before}；比較「${cmp.slice(8, 90)}…」；取消後不變 ${a3 === before}` };
  });

  await step('W04', '資料安全', '舊版 v1 備份、缺少必要欄位、無效資料類型、未知字義 ID、重複匯入：拒絕或略過，不破壞現有紀錄、不重複累加', async () => {
    const { c, p } = await fresh();
    await mark(p, 10, 2);
    await p.waitForTimeout(300);
    const before = await snapshot(p);
    const tMissing = await importViaUI(p, { format: 'gsat-vocabulary-lab/progress', formatVersion: 6, senses: [] });
    const tType = await importViaUI(p, { format: 'gsat-vocabulary-lab/progress', formatVersion: '6', entries: [], senses: [] });
    const tArr = await importViaUI(p, [1, 2, 3]);
    const aBad = await snapshot(p);
    const sid = SENSES[200].s.senseId, eid = SENSES[200].e.entryId;
    const v1 = { format: 'gsat-vocabulary-lab/progress', formatVersion: 1, exportedAt: '2026-12-10T00:00:00Z', entries: [{ id: eid, fav: true, favAt: 1765300000000, updatedAt: 1765300000000 }],
      senses: [{ id: sid, entryId: eid, level: 3, fav: false, updatedAt: 1765300000000, firstStudiedAt: 1765300000000, lastStudiedAt: 1765300000000 },
        { id: 'R999-9999-O', entryId: 'E99999', level: 4, updatedAt: 1765300000000 }, { id: 'bad id', level: 2 }, { id: SENSES[201].s.senseId, level: 'x' }, null] };
    const t1 = await importViaUI(p, v1, 'merge');
    const s1 = await snapshot(p);
    const home1 = await (async () => { await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); return p.textContent('[data-stat="masteredSenses"] .stat-value'); })();
    const t2 = await importViaUI(p, v1, 'merge');
    const s2 = await snapshot(p);
    const n = JSON.parse(s1).length, ids = JSON.parse(s1).map(x => x[0]);
    await c.close();
    const ok = [tMissing, tType, tArr].every(t => t.some(x => /無法匯入/.test(x))) && aBad === before && t1.some(t => /匯入學習紀錄/.test(t)) && ids.includes(sid) && ids.includes('R999-9999-O') && !ids.includes('bad id') && s1 === s2 && n === JSON.parse(before).length + 2 && home1.trim() === '0';
    return { ok, detail: `格式錯誤 3 種都拒絕且不變 ${aBad === before}；v1 匯入新增 ${n - JSON.parse(before).length} 筆（含未知 ID R999-9999-O 保留、不計入統計：已熟練字義 ${home1.trim()}）；略過無效 3 筆；重複匯入不變 ${s1 === s2}` };
  });

  await step('W05', '資料安全', '一般學習時 IndexedDB 寫入失敗（模擬儲存空間不足）：狀態列顯示、出現一次明確提示；重新整理後由 localStorage 備援還原，不遺失', async () => {
    const { c, p } = await fresh({ viewport: { width: 1440, height: 900 } });
    await p.evaluate(() => { window.__fail = { store: 'senseStates' }; });
    await mark(p, 12, 3, 300);
    await p.waitForTimeout(800);
    const state = await p.getAttribute('#save-status', 'data-state');
    const toastTxt = await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent).join('｜'));
    await mark(p, 3, 2, 320);
    await p.waitForTimeout(500);
    const toasts2 = await p.evaluate(() => [...document.querySelectorAll('.toast')].filter(t => /儲存空間不足/.test(t.textContent)).length);
    const mem = await snapshot(p);
    await p.evaluate(() => { window.__fail = null; });
    await p.reload(); await p.waitForSelector('.home-stats, .stats'); await ready(p);
    const after = await snapshot(p);
    const db = await idbSenses(p);
    await c.close();
    const ok = state === 'error' && /儲存空間不足/.test(toastTxt) && toasts2 === 1 && mem === after && JSON.parse(db).length === JSON.parse(after).length && JSON.parse(after).length === 15;
    return { ok, detail: `狀態 ${state}；提示「${toastTxt.slice(0, 40)}…」只出現 ${toasts2} 次；重新整理後 ${JSON.parse(after).length} 筆（與失敗前記憶體相同 ${mem === after}），已補寫回 IndexedDB ${JSON.parse(db).length} 筆` };
  });

  await step('W06', '資料安全', '多分頁同時操作：兩個分頁交錯標記、其中一個分頁合併匯入時另一分頁同時標記，所有變更都保留', async () => {
    const c = await browser.newContext(DESK);
    await c.addInitScript(faultInit);
    const a = await c.newPage(), b = await c.newPage(); watch(a, 'tabA'); watch(b, 'tabB');
    await a.goto(base + '#/'); await a.waitForSelector('.home-stats, .stats'); await ready(a);
    await b.goto(base + '#/library'); await b.waitForSelector('.entry-word'); await ready(b);
    await mark(a, 5, 3, 0); await mark(b, 5, 2, 10); await mark(a, 5, 1, 20); await mark(b, 5, 4, 30);
    await a.waitForTimeout(800);
    const fx = { format: 'gsat-vocabulary-lab/progress', formatVersion: 6, exportedAt: new Date().toISOString(), entries: [], senses: SENSES.slice(40, 60).map(x => ({ id: x.s.senseId, entryId: x.e.entryId, level: 3, fav: false, updatedAt: Date.now(), firstStudiedAt: Date.now(), lastStudiedAt: Date.now() })) };
    await Promise.all([
      mod(a, 'js/backup.js', 'async (m, o) => { const p = await m.parseBackup(o); return (await m.applyBackup(p, "merge", {})).errors.length; }', fx),
      (async () => { for (let i = 0; i < 5; i++) { await mark(b, 1, 2, 70 + i); await b.waitForTimeout(30); } })(),
    ]);
    await a.waitForTimeout(1200);
    const sa = JSON.parse(await snapshot(a)), sb = JSON.parse(await snapshot(b));
    await a.reload(); await a.waitForSelector('.home-stats, .stats'); await ready(a);
    const sr = JSON.parse(await snapshot(a));
    await c.close();
    const has = (s, i, lv) => s.some(x => x[0] === SENSES[i].s.senseId && x[1] === lv);
    const okAll = s => has(s, 0, 3) && has(s, 10, 2) && has(s, 20, 1) && has(s, 30, 4) && has(s, 45, 3) && has(s, 74, 2);
    const ok = sr.length === 45 && okAll(sr) && okAll(sa) && okAll(sb);
    return { ok, detail: `重新整理後 ${sr.length} 筆（預期 45：兩分頁各 10、匯入 20、同時標記 5）；分頁 A ${sa.length}、分頁 B ${sb.length}` };
  });

  /* ------------------------------ AUD-02：XSS 與 CSV ------------------------------ */
  const X = '<img src=x onerror=__xss++>';
  const X2 = '"><svg onload=__xss++>';
  await step('W07', '資料安全', 'XSS：單字本名稱與說明、7 個筆記欄位與自訂例句、標籤名稱、學習計畫名稱、錯題筆記、教師題庫題目（含經備份匯入）在所有頁面都不會被執行', async () => {
    const { c, p } = await fresh();
    const sid = SENSES[5].s.senseId, eid = SENSES[5].e.entryId;
    await mod(p, 'js/mine/mstore.js', `(m, a) => { const l = m.createList({ name: a.x, desc: a.x2, items: [{ k: 's', id: a.sid }, { k: 'e', id: a.eid }] });
      const t = m.createTag(a.x.slice(0, 24), '#c0392b'); const ok1 = t.ok && m.setTags('s:' + a.sid, [t.tag.id]);
      const f = {}; ['note','mnemonic','meaning','teacher','confusable','collocation','reflection'].forEach(k => f[k] = a.x + ' ' + a.x2);
      const n1 = m.saveNote('s:' + a.sid, { f, ex: [{ en: a.x, zh: a.x2 }] }), n2 = m.saveNote('e:' + a.eid, { f, ex: [] });
      if (!l || !l.ok || !ok1 || !n1.ok || !n2.ok) throw new Error('setup failed ' + JSON.stringify([!!(l && l.ok), ok1, n1.ok, n2.ok]));
      return m.flush(); }`, { x: X, x2: X2, sid, eid });
    const ids = SENSES.slice(0, 40).map(x => x.s.senseId);
    await mod(p, 'js/planner/model.js', `async (M, a) => { const P = await import(new URL('js/planner/pstore.js', location.href).href);
      const now = Date.now(); const plan = M.sanitizePlan({ id: M.newPlanId(now), name: a.x, goal: 'custom', mode: 'custom', dates: { start: '2026-12-01', end: '2027-01-20' }, senseIds: a.ids, status: 'active', createdAt: now, updatedAt: now, history: [] });
      const r = await P.savePlan(plan, { isNew: true }); P.setSetting('primaryId', r.plan.id); return r.ok; }`, { x: X, ids });
    await mod(p, 'js/quiz/qstore.js', `async (Q, a) => { await Q.saveBank({ bankId: 'B-xss', title: a.x, questions: [{ questionId: 'XSS-1', entryId: a.eid, senseId: a.sid, questionType: 'gsat-mock', questionText: a.x + ' ___ ' + a.x2, options: [{ text: a.x }, { text: 'b' }, { text: 'c' }, { text: 'd' }], correctAnswer: a.x, acceptedAnswers: [a.x], explanation: a.x2, translation: a.x, partOfSpeech: 'n.', source: 'teacher-import', validationStatus: 'passed', reviewStatus: 'pending' }] }); return true; }`, { x: X, x2: X2, sid, eid });
    // 錯題筆記與測驗紀錄：經由備份匯入（同時驗證匯入路徑）
    const fx = makeFixture(lex, { T0: Date.now(), nSenses: 60, skip: ALIAS });
    Object.values(fx.backup.quiz.notes).forEach(n => { n.note = X + X2; });
    fx.backup.mine = undefined;
    await mod(p, 'js/backup.js', 'async (m, o) => { const p = await m.parseBackup(o); return (await m.applyBackup(p, "merge", {})).errors.length; }', fx.backup);
    // 再把整份資料匯出後，從另一個全新的瀏覽器設定檔匯入（XSS 內容經過備份檔）
    const bak = await exportObj(p);
    await c.close();
    const { c: c2, p: p2 } = await fresh(DESK, 'xss2');
    await importViaUI(p2, bak, 'merge');
    const imported = await mod(p2, 'js/mine/mstore.js', 'm => ({ lists: m.allLists().map(l => l.id), notes: m.noteCount() })');
    const plans = await mod(p2, 'js/planner/pstore.js', 'm => m.allPlans().length');
    const routes = ['#/', '#/library', '#/my', '#/my?tab=lists', '#/my?tab=notes', '#/my?tab=tags', '#/my?tab=errors',
      '#/flashcards', '#/review', '#/quiz', '#/planner', '#/analytics', '#/analytics?tab=plans', '#/analytics?tab=report', '#/analytics?tab=diag', '#/gsat', '#/tools', '#/settings', '#/settings?section=privacy'];
    imported.lists.forEach(id => routes.push(`#/my?tab=list&id=${id}`));
    let injected = 0;
    for (const h of routes) {
      await p2.goto(base + h); await p2.waitForTimeout(700);
      injected += await p2.evaluate(() => document.querySelectorAll('img[src="x"], svg[onload], [onerror]').length);
    }
    // 互動：開啟筆記編輯、教師題庫、字庫顯示筆記、單字卡背面
    await p2.goto(base + '#/my?tab=notes'); await p2.waitForTimeout(500);
    await p2.click('[data-act="note-edit"], [data-note-edit], .note-card button').catch(() => {});
    await p2.waitForTimeout(500);
    injected += await p2.evaluate(() => document.querySelectorAll('img[src="x"], svg[onload], [onerror]').length);
    await p2.keyboard.press('Escape').catch(() => {});
    await p2.goto(base + '#/quiz'); await p2.waitForTimeout(600);
    await p2.click('[data-act="teacher"], button:has-text("教師題庫")').catch(() => {});
    await p2.waitForTimeout(800);
    injected += await p2.evaluate(() => document.querySelectorAll('img[src="x"], svg[onload], [onerror]').length);
    const text = await p2.evaluate(() => document.body.innerText.includes('<img src=x onerror=__xss++>'));
    const xss = await p2.evaluate(() => window.__xss);
    const notesShown = await (async () => { await p2.goto(base + '#/my?tab=notes'); await p2.waitForTimeout(600); return p2.evaluate(() => document.body.innerText.includes('onerror=__xss++')); })();
    await c2.close();
    const ok = xss === 0 && injected === 0 && notesShown && imported.lists.length >= 1 && imported.notes >= 2 && plans >= 1;
    return { ok, detail: `經備份匯入到新瀏覽器：${imported.lists.length} 個單字本、${imported.notes} 則筆記、${plans} 個計畫；${routes.length} 個頁面＋筆記編輯＋教師題庫：腳本執行 ${xss} 次、注入元素 ${injected} 個；惡意字串以純文字顯示 ${notesShown}${text ? '（教師題庫也顯示為文字）' : ''}` };
  });

  await step('W08', '資料安全', 'CSV 公式注入：學習工具各資料集、學習報告 CSV（計畫名稱以 = 開頭）都有 BOM，且 = + - @ 開頭的學生輸入一律加上單引號', async () => {
    const { c, p } = await fresh();
    await mark(p, 20, 3);
    const sid = SENSES[2].s.senseId;
    await mod(p, 'js/mine/mstore.js', `(m, a) => { const t = m.createTag('=HYPERLINK("x")', '#c0392b'); const a1 = t.ok && m.setTags('s:' + a.sid, [t.tag.id]); const a2 = m.saveNote('s:' + a.sid, { f: { note: '+SUM(1,2)', mnemonic: '@cmd', meaning: '-2+3' }, ex: [{ en: '=1+1', zh: '@x' }] }).ok; const a3 = m.createList({ name: '=cmd|calc', items: [{ k: 's', id: a.sid }] }); if (!a1 || !a2 || !(a3 && a3.ok)) throw new Error('setup failed'); return m.flush(); }`, { sid });
    await mod(p, 'js/planner/model.js', `async (M, a) => { const P = await import(new URL('js/planner/pstore.js', location.href).href); const now = Date.now(); const plan = M.sanitizePlan({ id: M.newPlanId(now), name: '=HYPERLINK("http://x")', goal: 'custom', mode: 'custom', dates: { start: '2026-12-01', end: '2027-01-20' }, senseIds: a.ids, status: 'active', createdAt: now, updatedAt: now, history: [] }); const r = await P.savePlan(plan, { isNew: true }); P.setSetting('primaryId', r.plan.id); return r.ok; }`, { ids: SENSES.slice(0, 20).map(x => x.s.senseId) });
    await p.waitForTimeout(400);
    const csvs = await mod(p, 'js/tools/export.js', `async (X) => { const out = {}; const all = (await import(new URL('js/data.js', location.href).href)).getData().entries.flatMap(e => e.senses.map(s => s.senseId)).slice(0, 60); for (const d of X.DATASETS) { try { out[d.key] = X.datasetCSV(d.key, all); } catch (e) { out[d.key] = 'ERR ' + e.message; } } return out; }`);
    const exp = await p.evaluate(async () => Object.keys(await import(new URL('js/tools/export.js', location.href).href)));
    // 學習報告 CSV：用網站的 report 模組直接產生（與「學習分析 → 學習報告 → 下載 CSV」相同函式）
    const rep = await p.evaluate(async () => { const R = await import(new URL('js/analytics/report.js', location.href).href); const rep = R.buildReport({ title: 't', generatedAt: Date.now(), rangeText: 'x', scopeText: 'y', site: { name: 'GSAT Vocabulary Lab', version: 'x' }, sections: ['plans'], act: null, state: null, years: [], parts: [], quiz: null, srs: null, errors: null, plans: [{ name: '=HYPERLINK("http://x")', roundDone: 1, total: 20, mastered: 0, taskRate: 0.5, taskTarget: 10 }], words: [] }); return R.reportCSV(rep); }).catch(e => 'ERR ' + e.message);
    await c.close();
    Object.entries(csvs).forEach(([k, v]) => { if (typeof v === 'string') fs.writeFileSync(path.join(out, `w08-${k}.csv`), v); });
    fs.writeFileSync(path.join(out, 'w08-report.csv'), rep);
    const all = Object.values(csvs).filter(x => typeof x === 'string' && !x.startsWith('ERR')).concat([rep]);
    /* RFC 4180 解析每一格：以 = + - @ Tab CR 開頭（且不是數字）的格子就是沒有防護 */
    const cells = text => { const res = []; let i = text.charCodeAt(0) === 0xFEFF ? 1 : 0, cur = '', q = false; for (; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { res.push(cur); cur = ''; } else if (ch === '\r' || ch === '\n') { if (ch === '\r' && text[i + 1] === '\n') i++; res.push(cur); cur = ''; } else cur += ch; } if (cur) res.push(cur); return res; };
    const unguarded = all.flatMap(t => cells(t)).filter(c => /^[=+@\t\r]/.test(c) || (/^-/.test(c) && !/^-\d+(\.\d+)?$/.test(c)));
    const bad = unguarded.length > 0;
    const guarded = /'=HYPERLINK/.test(rep) && /'\+SUM/.test(csvs.notes || '') && /'@cmd/.test(csvs.notes || '') && /'-2\+3/.test(csvs.notes || '') && /'=HYPERLINK/.test(csvs.senses || '');
    const ok = all.length >= 6 && all.every(x => x.charCodeAt(0) === 0xFEFF) && guarded && !bad;
    const errs = Object.entries(csvs).filter(([, v]) => typeof v !== 'string' || v.startsWith('ERR')).map(([k, v]) => `${k}:${v}`).concat(/^ERR/.test(rep) ? ['report:' + rep] : []);
    return { ok: ok && !errs.length, detail: `檢查 ${all.length} 份 CSV（${Object.keys(csvs).join('、')}、學習報告）${errs.length ? '；錯誤 ' + errs.join('｜') : ''}；學習報告計畫名稱 '=HYPERLINK ${/'=HYPERLINK/.test(rep)}；筆記 '+SUM／'@cmd／'-2+3 ${/'\+SUM/.test(csvs.notes || '')}；字義清單標籤 '=HYPERLINK ${/'=HYPERLINK/.test(csvs.senses || '')}；未防護的格子 ${unguarded.length}${bad ? '：' + unguarded.slice(0, 3).join('｜') : ''}` };
  });

  /* ------------------------------ AUD-05：待審題庫隔離 ------------------------------ */
  await step('W09', '測驗', '待審與停用題不會出題（Phase 8.2.1 起熟字僻義 75、學測模擬 40 由教師核准開放）：所有題型 × 自訂／混合／錯題重測／弱點／學習計畫（並刻意把待審字義排在最優先）組卷，待審 0、停用 0、未核准的模擬題 0；待審熟字僻義 hasAuto 全為 false', async () => {
    const { c, p } = await fresh();
    const r = await p.evaluate(async () => {
      const u = x => new URL(x, location.href).href;
      const bank = await import(u('js/quiz/bank.js')); const B = await import(u('js/quiz/builder.js')); const T = await import(u('js/quiz/types.js')); const D = await import(u('js/data.js'));
      const C = await import(u('js/canon.js')).catch(() => null);
      const cidOf = id => (C && C.canonId ? C.canonId(id) : id);
      const data = D.getData();
      await bank.loadBase(); await bank.loadTypes(T.AUTO_TYPES);
      const pend = bank.pendingAuto(); const pendIds = new Set(pend.map(x => x.senseId));
      const rareAll = bank.autoQuestionsOf('rare-sense');
      const rareOk = new Set(rareAll.filter(q => bank.hasAuto(q.senseId, 'rare-sense')).map(q => q.senseId));
      const mockOk = new Set(bank.mockPool('mixed').map(q => q.questionId));
      const scope = data.entries.flatMap(e => e.senses.map(s => ({ s, e })));
      const avail = B.availability(scope, { speech: true });
      const order = [...pendIds].concat(rareAll.filter(q => !rareOk.has(q.senseId) && !pendIds.has(q.senseId)).map(q => q.senseId));
      let total = 0, badRare = 0, badMock = 0, rejected = 0, rareN = 0, mockN = 0, runs = 0;
      const check = qs => { qs.forEach(q => {
        total++;
        if (q.type === 'rare-sense') { rareN++; if (!rareOk.has(q.senseId) || pendIds.has(q.senseId)) badRare++; }
        if (q.type === 'gsat-mock') { mockN++; if (!mockOk.has(q.questionId)) badMock++; }
        if (q.type !== 'matching' && bank.reviewOf({ questionId: q.questionId, reviewStatus: 'auto' }).status === 'rejected') rejected++;
      }); };
      /* plan＝學習計畫／學習分析開啟的測驗：views/quiz.js 以 mixed（或指定題型）＋指定字義順序組卷 */
      for (const kind of ['custom', 'mixed', 'retest', 'weakness', 'plan']) {
        const mode = kind === 'plan' ? 'mixed' : kind;
        const typeSets = mode === 'custom' ? T.QUIZ_TYPES.map(t => [t.key]) : [T.QUIZ_TYPES.map(t => t.key)];
        for (const types of typeSets) for (const seed of ['a', 'b']) {
          const cfg = B.sanitizeConfig({ mode, types, size: 'custom', customSize: 200 });
          const plan = { data, cfg, scope, avail, seed: kind + types.join() + seed };
          if (kind === 'retest' || kind === 'weakness' || kind === 'plan') { plan.senseOrder = order; }
          check(B.buildQuiz(plan).questions); runs++;
        }
      }
      const rareAvail = avail.byType['rare-sense'], mockAvail = avail.byType['gsat-mock'];
      /* v8.3.0：可用題數以學習單位計算（同一義項不同年度的熟字僻義題屬於同一個學習單位，一次只出其中一題） */
      const rareOkU = new Set([...rareOk].map(cidOf)).size;
      return { total, badRare, badMock, rejected, rareN, mockN, runs, pend: pend.length, rare: rareAll.length, rareOk: rareOk.size, rareOkU, mock: bank.mockAll().length, mockPool: mockOk.size,
        hasAutoPend: pend.filter(x => bank.hasAuto(x.senseId, x.type)).length, rareAvail, mockAvail };
    });
    await c.close();
    const ok = r.total > 2000 && r.badRare === 0 && r.badMock === 0 && r.rejected === 0 && r.rare === 140 && r.pend + r.rareOk <= 140 && r.mock === 40 && r.hasAutoPend === 0
      && r.rareAvail.questions === r.rareOkU && r.mockAvail.questions === r.mockPool;
    return { ok, detail: `${r.runs} 次組卷、共 ${r.total} 題（熟字僻義 ${r.rareN}、學測模擬 ${r.mockN}）：待審或未核准的熟字僻義 ${r.badRare}、未核准的模擬題 ${r.badMock}、停用題 ${r.rejected}；熟字僻義 140 題中核准 ${r.rareOk}（學習單位 ${r.rareOkU}，可用 ${r.rareAvail.questions}）、待審 ${r.pend}（可出題 ${r.hasAutoPend}）；模擬題池 ${r.mockPool}／${r.mock}` };
  });

  /* ------------------------------ 六、首次使用匯入、備份提醒 ------------------------------ */
  await step('W10', 'PWA 資料轉移', '首次使用匯入入口：空白裝置顯示指定提示文字；主畫面 App 模式說明 iPhone 儲存空間獨立；匯入後卡片消失；「我是第一次使用」後不再出現', async () => {
    const { c: c0, p: p0 } = await fresh();
    await mark(p0, 25, 3); await p0.waitForTimeout(300);
    const bak = await exportObj(p0);
    const showOnUsed = !!(await p0.$('[data-welcome-import]'));
    await c0.close();
    // 模擬從主畫面開啟（navigator.standalone＝true；只是模擬，不等於 iOS 實機）
    const c = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
    await c.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true, configurable: true }); });
    await c.addInitScript(faultInit);
    const p = await c.newPage(); watch(p, 'app');
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await ready(p);
    const card = await p.textContent('[data-welcome-import]').catch(() => '');
    const f = path.join(out, 'welcome-import.json'); fs.writeFileSync(f, JSON.stringify(bak));
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-welcome="import"]')]);
    await chooser.setFiles(f);
    for (let i = 0; i < 20; i++) { await p.waitForTimeout(200); if (await p.$('.modal')) break; }
    await p.click('.modal button:text-is("匯入")');
    await p.waitForTimeout(2000);
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const after = !!(await p.$('[data-welcome-import]'));
    const learned = (await p.textContent('[data-hstat="learned"] .home-stat-value')).replace(/\s+/g, ' ').trim();   // v8.4.0：已學字義在首頁四格
    await p.screenshot({ path: path.join(out, 'w10-app-after-import.png') });
    await c.close();
    const { c: c3, p: p3 } = await fresh(DESK, 'dismiss');
    await p3.click('[data-welcome="dismiss"]'); await p3.reload(); await p3.waitForSelector('.home-stats, .stats');
    const after3 = !!(await p3.$('[data-welcome-import]'));
    await c3.close();
    const ok = !showOnUsed && /如果妳之前已經使用過 GSAT Vocabulary Lab，可以匯入原本的學習紀錄，繼續先前的學習進度。/.test(card) && /主畫面 App 通常和 Safari 網頁版使用不同的儲存空間/.test(card) && /沒有自動跨裝置同步/.test(card) && !after && /25/.test(learned) && !after3;
    return { ok, detail: `有紀錄時不顯示 ${!showOnUsed}；App 模式文字正確；匯入後 ${learned}、卡片消失 ${!after}；按「我是第一次使用」後不再出現 ${!after3}` };
  });

  await step('W11', '備份', '定期備份提醒：預設 7 天（第 6 天不提醒、第 8 天提醒）、可改 14／30 天或關閉；首頁「立即備份」會下載完整 JSON 並更新最近備份時間；提醒只占一行', async () => {
    const { c, p } = await fresh();
    await mark(p, 5, 3);
    const DAY = 86400000;
    const due = async (days, remind) => p.evaluate(async ([u, d, r, D]) => { const b = await import(u); const m = JSON.parse(localStorage.getItem(b.LS_BACKUP_META) || '{}'); m.lastExportAt = Date.now() - d * D; m.snoozeUntil = null; if (r !== undefined) m.remindDays = r; localStorage.setItem(b.LS_BACKUP_META, JSON.stringify(m)); return !!b.reminderDue(); }, [U(p, 'js/backup.js'), days, remind, DAY]);
    const d6 = await due(6), d8 = await due(8), d8x14 = await due(8, 14), d15x14 = await due(15, 14), off = await due(60, 0), d31 = await due(31, 30);
    await due(8, 7);
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('#remind-days');
    const opts = await p.$$eval('#remind-days option', o => o.map(x => x.textContent));
    await p.goto(base + '#/'); await p.waitForSelector('[data-backup-reminder]');
    const h = await p.$eval('[data-backup-reminder]', e => e.getBoundingClientRect().height);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-backup-export]')]);
    const fp = path.join(out, 'w11-backup.json'); await dl.saveAs(fp);
    const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
    await p.waitForTimeout(500);
    const gone = !(await p.$('[data-backup-reminder]'));
    await c.close();
    const ok = !d6 && d8 && !d8x14 && d15x14 && !off && d31 && opts.join('/') === '每 7 天（預設）/每 14 天/每 30 天/不提醒' && j.formatVersion === 6 && j.senses.length === 5 && gone && h < 140;
    return { ok, detail: `7 天：第 6 天 ${d6}、第 8 天 ${d8}；14 天：第 8 天 ${d8x14}、第 15 天 ${d15x14}；關閉 ${off}；選項 ${opts.join('/')}；立即備份 v${j.formatVersion}（${j.senses.length} 筆）後提醒消失 ${gone}；提醒高度 ${Math.round(h)}px` };
  });

  await step('W12', '資料隔離', '安裝前備份提醒（離線與 App）、共用電腦提醒與「沒有自動跨裝置同步」說明（資料與隱私）、建議固定使用同一學習環境', async () => {
    const { c, p } = await fresh(devices['iPhone 13'], 'phone');
    await p.goto(base + '#/settings?section=offline'); await p.waitForSelector('[data-install-backup]');
    const inst = await p.textContent('[data-install-backup]');
    const hasBtn = !!(await p.$('[data-install-backup] [data-act="export"]'));
    await p.goto(base + '#/settings?section=privacy'); await p.waitForTimeout(600);
    const body = await p.evaluate(() => document.body.innerText);
    await p.screenshot({ path: path.join(out, 'w12-phone-privacy.png'), fullPage: false });
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await c.close();
    const ok = /安裝前請先備份/.test(inst) && /沒有自動跨裝置同步/.test(inst) && hasBtn && /共用電腦/.test(body) && /同一個瀏覽器/.test(body) && /固定使用同一個學習環境/.test(body) && overflow <= 0;
    return { ok, detail: `安裝提醒含匯出按鈕 ${hasBtn}；共用電腦提醒 ${/共用電腦/.test(body)}；固定環境建議 ${/固定使用同一個學習環境/.test(body)}；水平溢出 ${overflow}px` };
  });

  /* ------------------------------ 十一、獨立瀏覽器環境 ------------------------------ */
  await step('W13', '資料隔離', '兩個完全獨立的瀏覽器環境（不同使用者設定檔、不同瀏覽器程序）：A 學習後 B 仍從零開始、沒有首次學習時間；分享 A 的網址給 B 不帶任何紀錄', async () => {
    const dA = fs.mkdtempSync(path.join(os.tmpdir(), 'p81-A-')), dB = fs.mkdtempSync(path.join(os.tmpdir(), 'p81-B-'));
    const A = await chromium.launchPersistentContext(dA, DESK); const B = await chromium.launchPersistentContext(dB, devices['iPhone 13']);
    const pa = A.pages()[0] || await A.newPage(); const pb = B.pages()[0] || await B.newPage();
    watch(pa, 'profileA'); watch(pb, 'profileB');
    await pa.goto(base + '#/'); await pa.waitForSelector('.home-stats, .stats'); await ready(pa);
    await mark(pa, 40, 3);
    await mod(pa, 'js/mine/mstore.js', 'm => { m.createList({ name: "A 的單字本" }); return m.flush(); }');
    await pa.waitForTimeout(500);
    const shareUrl = base + '#/library?q=take';
    /* v8.4.0：已學字義在「字庫與學習進度」四格（data-hstat="learned"）；新使用者在學習時間的位置顯示「開始學習後…」 */
    const aLearned = (await (async () => { await pa.goto(base + '#/'); await pa.waitForSelector('.home-stats, .stats'); return pa.textContent('[data-hstat="learned"]'); })()).replace(/\s+/g, ' ').trim();
    await pb.goto(shareUrl); await pb.waitForTimeout(1500); await ready(pb);
    await pb.goto(base + '#/'); await pb.waitForSelector('.home-stats, .stats');
    const bLearned = (await pb.textContent('[data-hstat="learned"]')).replace(/\s+/g, ' ').trim();
    const bDesc = (await pb.textContent('.home-times')).trim();
    const bLists = await mod(pb, 'js/mine/mstore.js', 'm => m.allLists().length');
    const bHas = await pb.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.')).join(','));
    await A.close(); await B.close();
    const ok = /已學字義\s*40\s*個字義/.test(aLearned) && /已學字義\s*0\s*個字義/.test(bLearned) && /開始學習後/.test(bDesc) && !/首次學習/.test(bDesc) && bLists === 0 && !/#.*(senses|level|E\d{5})/.test(shareUrl);
    return { ok, detail: `A：${aLearned}；B：${bLearned}、「${bDesc.slice(0, 24)}…」、單字本 ${bLists}；B 的本機鍵 ${bHas || '（無）'}` };
  });

  /* ------------------------------ AUD-04：Service Worker 傳輸與中斷（模擬 GitHub Pages） ------------------------------ */
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv; charset=utf-8' };
  function pagesServer(root) {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const e = { p, s: 0, b: 0 }; srv.log.push(e);
      if (srv.dropAfter != null && srv.log.length > srv.dropAfter && /\.(js|json|css)$/.test(p)) { e.s = -1; req.socket.destroy(); return; }
      let rel = p.slice(5) || 'index.html'; if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(srv.root, rel);
      if (!p.startsWith('/lab/') || !file.startsWith(srv.root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); e.s = 404; return; }
      const buf = fs.readFileSync(file);
      const etag = '"' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + '"';
      const h = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag, Vary: 'Accept-Encoding' };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); res.end(); e.s = 304; return; }
      const gz = /gzip/.test(req.headers['accept-encoding'] || '') && /\.(html|m?js|json|css|svg|webmanifest|csv)$/.test(file) ? zlib.gzipSync(buf) : null;
      res.writeHead(200, gz ? { ...h, 'Content-Encoding': 'gzip' } : h); res.end(gz || buf); e.s = 200; e.b = (gz || buf).length;
    });
    srv.root = root; srv.log = [];
    return new Promise(r => srv.listen(0, '127.0.0.1', () => { srv.base = `http://127.0.0.1:${srv.address().port}/lab/`; r(srv); }));
  }
  function variant(version, touch = []) {
    const dir = path.join(out, 'variants', version, 'lab');
    fs.rmSync(path.dirname(dir), { recursive: true, force: true }); fs.mkdirSync(path.dirname(dir), { recursive: true });
    fs.cpSync(labDir, dir, { recursive: true, filter: s => !/[\\/](tests|docs)([\\/]|$)/.test(path.relative(labDir, s)) });
    const site = path.join(dir, 'js/site.js'); fs.writeFileSync(site, fs.readFileSync(site, 'utf8').replace(/version: '\d+\.\d+\.\d+'/, `version: '${version}'`));
    const cl = path.join(dir, 'data/changelog.json'); const log = JSON.parse(fs.readFileSync(cl, 'utf8')); log.versions.unshift({ version, date: '2026-12-20', title: '測試', items: ['測試'] }); fs.writeFileSync(cl, JSON.stringify(log, null, 2));
    touch.forEach(rel => fs.appendFileSync(path.join(dir, rel), '\n/* test */\n'));
    const r = spawnSync(process.execPath, [path.join(dir, 'tools/build_offline.mjs')], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr);
    return dir;
  }
  const swWait = async (p, pred, max = 240) => { for (let i = 0; i < max; i++) { if (await p.evaluate(pred).catch(() => false)) return true; await p.waitForTimeout(250); } return false; };
  const swReady = p => swWait(p, async () => { const r = await navigator.serviceWorker.getRegistration('./'); if (!r || !r.active) return false; const s = await new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); r.active.postMessage({ type: 'STATUS' }, [ch.port2]); setTimeout(() => res(null), 2000); }); return !!(s && s.ready); });

  await step('W14', 'PWA', '第一次開啟時離線檔案不重複下載（Service Worker 先用 ETag 確認，沒變更的檔案回 304）；更新時只下載有變更的檔案；學習紀錄不受影響', async () => {
    const srv = await pagesServer(labDir);
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage(); watch(p, 'pages');
    await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats');
    const ok1 = await swReady(p);
    await p.waitForTimeout(800);
    const cnt = new Map(); srv.log.filter(e => e.s === 200).forEach(e => cnt.set(e.p, (cnt.get(e.p) || 0) + 1));
    const dups = [...cnt].filter(([, n]) => n > 1);
    const n304 = srv.log.filter(e => e.s === 304).length;
    const bytes1 = srv.log.reduce((n, e) => n + e.b, 0);
    await p.evaluate(async u => { const s = await import(u); s.change([{ kind: 'sense', id: 'R111-0001-O', entryId: 'E00001', level: 3 }], 't'); }, new URL('js/store.js', srv.base).href);
    await p.waitForTimeout(400);
    // 更新：只改 3 個 JS 檔與版本號
    const touched = ['js/views/home.js', 'js/ui.js', 'js/backup.js'];
    srv.root = variant('9.8.1', touched);
    const m0 = srv.log.length;
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); await r.update(); });
    const waiting = await swWait(p, async () => !!(await navigator.serviceWorker.getRegistration('./')).waiting);
    await p.waitForTimeout(800);
    const got = srv.log.slice(m0).filter(e => e.s === 200).map(e => e.p.replace('/lab/', '')).sort();
    const level = await p.evaluate(async u => (await import(u)).getSenseLevel('R111-0001-O'), new URL('js/store.js', srv.base).href);
    await c.close(); srv.close();
    const expect = ['data/changelog.json', 'js/site.js', 'sw.js', ...touched].sort();
    const ok = ok1 && dups.length === 0 && n304 > 50 && waiting && JSON.stringify(got) === JSON.stringify(expect) && level === 3;
    return { ok, detail: `首次開啟 ${Math.round(bytes1 / 1024)} KB（gzip）、重複下載 ${dups.length} 個、304 ${n304} 個；更新只下載：${got.join('、')}；紀錄保留 ${level === 3}` };
  });

  await step('W15', 'PWA', '更新途中斷網：新版安裝失敗、不產生殘留快取、舊版照常使用且不無限重新整理；恢復網路後再次檢查即可完成更新', async () => {
    const srv = await pagesServer(labDir);
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage(); watch(p, 'cut');
    allowed.push(/net::ERR/, /install-failed/, /Failed to fetch/, /ServiceWorker/);
    await p.goto(srv.base + '#/'); await p.waitForSelector('.home-stats, .stats'); await swReady(p);
    const cachesBefore = await p.evaluate(() => caches.keys());
    srv.root = variant('9.8.2', ['js/views/home.js', 'js/ui.js', 'js/app.js', 'css/app.css', 'js/quiz/builder.js']);
    srv.dropAfter = srv.log.length + 3;   // 下載 sw.js 後再下載 2 個檔案就斷線
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); try { await r.update(); } catch (e) { /* noop */ } });
    await p.waitForTimeout(4000);
    const st1 = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); return { waiting: !!r.waiting, installing: !!r.installing, caches: await caches.keys() }; });
    let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
    await p.reload(); await p.waitForSelector('.home-stats, .stats');
    await p.waitForTimeout(2500);
    const ver1 = await p.evaluate(async () => (await import(new URL('js/site.js', location.href).href)).SITE.version);
    srv.dropAfter = null;
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); await r.update(); });
    const waiting = await swWait(p, async () => !!(await navigator.serviceWorker.getRegistration('./')).waiting);
    await c.close(); srv.close();
    const ok = !st1.waiting && JSON.stringify(st1.caches) === JSON.stringify(cachesBefore) && ver1 === SITE_VERSION && navs <= 1 && waiting;
    return { ok, detail: `斷線後：等待中的新版 ${st1.waiting}、快取 ${st1.caches.join(',')}（與更新前相同 ${JSON.stringify(st1.caches) === JSON.stringify(cachesBefore)}）；重新整理仍是 v${ver1}、額外重新載入 ${Math.max(0, navs - 1)} 次；恢復網路後新版準備完成 ${waiting}` };
  });

  /* ------------------------------ 九、長時間使用 ------------------------------ */
  await step('W16', '效能', '長時間使用：各頁面來回切換 5 輪（共 70 次）後 window／document／#main 的事件監聽器數量不增加，JS 記憶體與 DOM 節點數沒有持續成長', async () => {
    const { c, p } = await fresh();
    const cdp = await c.newCDPSession(p);
    await cdp.send('Performance.enable');
    const routes = ['#/', '#/library', '#/flashcards', '#/review', '#/quiz', '#/my?tab=errors', '#/planner', '#/analytics', '#/my?tab=lists', '#/my?tab=notes', '#/gsat', '#/tools', '#/settings', '#/my'];
    const measure = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify([window, document, document.getElementById("main")].map(t => Object.values(getEventListeners(t)).reduce((n, a) => n + a.length, 0)))', includeCommandLineAPI: true, returnByValue: true });
      const m = await cdp.send('Performance.getMetrics');
      const g = k => (m.metrics.find(x => x.name === k) || {}).value;
      return { l: JSON.parse(result.value), heap: g('JSHeapUsedSize'), nodes: g('Nodes') };
    };
    const go = async () => { for (const h of routes) { await p.goto(base + h); await p.waitForTimeout(250); } await p.goto(base + '#/'); await p.waitForFunction(() => !!document.querySelector('.home-stats, .stats')); await p.waitForTimeout(600); };
    /* 不用 waitForSelector：它回傳的元素控制代碼會讓舊畫面的 DOM 一直留在記憶體，造成假的節點成長 */
    await go();
    const m1 = await measure();
    for (let i = 0; i < 4; i++) await go();
    const m2 = await measure();
    await c.close();
    const grow = (m2.heap - m1.heap) / m1.heap;
    const ok = m2.l.every((n, i) => n <= m1.l[i]) && grow < 0.15 && m2.nodes <= m1.nodes * 1.1;
    return { ok, detail: `監聽器 window/document/#main：第 1 輪後 ${m1.l.join('/')}、第 5 輪後 ${m2.l.join('/')}；JS heap ${Math.round(m1.heap / 1048576)} → ${Math.round(m2.heap / 1048576)} MB（${(grow * 100).toFixed(1)}%）；DOM 節點 ${m1.nodes} → ${m2.nodes}` };
  });

  await step('W17', '品質', `版本 v${SITE_VERSION} 一致（頁尾、關於本站、sw.js、更新紀錄）；署名三行逐字正確`, async () => {
    const { c, p } = await fresh();
    await p.goto(base + '#/settings?section=about'); await p.waitForTimeout(800);
    const body = await p.evaluate(() => document.body.innerText);
    const sw = fs.readFileSync(path.join(labDir, 'sw.js'), 'utf8');
    const cl = JSON.parse(fs.readFileSync(path.join(labDir, 'data/changelog.json'), 'utf8'));
    await c.close();
    const ok = /^\d+\.\d+\.\d+$/.test(SITE_VERSION) && body.includes(`v${SITE_VERSION}`) && sw.includes(`const VERSION = '${SITE_VERSION}'`) && cl.versions[0].version === SITE_VERSION
      && body.includes('Designed & Developed by') && body.includes('Howard Chang') && body.includes("Kaohsiung Girls' Senior High School") && body.includes('Every word brings you one step closer.');
    return { ok, detail: `site.js ${SITE_VERSION}、sw.js、changelog ${cl.versions[0].version}、關於本站含版本與署名` };
  });

  await step('W18', '品質', '整個測試過程沒有非預期的 JavaScript 錯誤、沒有外部連線', async () => {
    const ok = !errors.length && !external.length;
    return { ok, detail: `錯誤 ${errors.length}${errors.length ? '：' + errors.slice(0, 3).join('｜') : ''}；外部連線 ${external.length}${external.length ? '：' + external.slice(0, 3).join('｜') : ''}` };
  });

  await browser.close();
  fs.writeFileSync(path.join(out, 'phase8-1-e2e-results.json'), JSON.stringify({ at: new Date().toISOString(), base, results }, null, 2));
  const fail = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
