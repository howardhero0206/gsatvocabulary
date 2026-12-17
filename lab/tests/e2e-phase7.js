/* ==========================================================================
   Phase 7 端對端測試：個人學習分析（Learning Analytics）
   需求：Node.js 20+ 與 Playwright（Chromium）
   用法（在 repo 根目錄）：
     1. python3 -m http.server 8000
     2. node lab/tests/e2e-phase7.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase7-test-output [Phase 6 舊版網址]
        第 5 個參數（選填）給「同網域」的 Phase 6 舊版網址（例：git archive f93148f lab 解壓到 _old-main/），
        會加跑 A22b：在舊版留下紀錄後開啟新版，驗證實際升級時學習紀錄全部保留，且分析頁可正確計算。
   ONLY=A01,A05 只跑部分項目；ONLY=shots 只產生截圖。
   時間：以 Playwright clock 把裝置時間設在 2026-12-14（一）09:00（臺灣時間），結果不受實際執行日期影響。
   預期值由測試用紀錄（tests/fixtures-phase7.js，固定亂數種子）與 lexicon.json 在 Node 中獨立計算；每個項目使用全新的瀏覽器設定檔。
   ========================================================================== */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { makeFixture } = require('./fixtures-phase7.js');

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
const E = lex.entries;
const SENSE = new Map();
E.forEach(e => { const rec = new Map(e.sources.map(s => [s.recordId, s])); e.senses.forEach(s => { const src = rec.get(s.recordId); SENSE.set(s.senseId, { e, s, year: s.year != null ? s.year : src.year, part: src && src.part ? src.part.code : null }); }); });
const entryOf = sid => SENSE.get(sid).e.entryId;
const ALL_SIDS = [...SENSE.keys()];
/* v8.3.0：學習分析以「學習單位」計算（跨年度相同義項合併；tests/canon-model.js 由對照檔獨立計算）。
   年度、大題：學習單位在每個出現的年度／大題各算一次；年度＋原題／延伸篩選：任一出處同時符合。 */
const CM = require('./canon-model.js');
const U = CM.buildUnits(lex, CM.loadCanon(dataDir));
const UNIT_SIDS = [...U.unitById.keys()];
const UY = sid => U.unitById.get(sid).years;
const UP = sid => [...new Set(U.unitById.get(sid).occ.map(o => o.part).filter(Boolean))];
const UK = sid => U.unitById.get(sid).kind;
const ALIAS = new Set([...SENSE.keys()].filter(id => U.cid(id) !== id));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const num = s => Number(String(s || '').replace(/[^\d.]/g, ''));
const ws = x => String(x || '').replace(/\s+/g, ' ').trim();
const MIN = 60000, DAY = 86400000, TZ = 8 * 3600000;

/* 固定的裝置時間：2026-12-14（一）09:00 臺灣時間 */
const T0 = Date.UTC(2026, 11, 14, 1, 0);
const dIdx = ts => Math.floor((ts + TZ) / DAY);
const TD = dIdx(T0);
const dayStart = i => i * DAY - TZ;
const keyOfIdx = i => new Date(i * DAY).toISOString().slice(0, 10);
const inLast = (ts, n) => dIdx(ts) >= TD - n + 1 && dIdx(ts) <= TD;
const minutesOf = t => { const s = ws(t); const h = s.match(/(\d+)\s*小時/); const m = s.match(/(\d+)\s*分/); return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0); };

/* ------------------------------ 測試資料與獨立計算 ------------------------------ */
const FX = makeFixture(lex, { T0, skip: ALIAS });   // 測試紀錄只使用 canonical 學習單位（舊 ID 的合併另由 e2e-v8-3-0 驗證）
const fxBackup = () => JSON.parse(JSON.stringify(FX.backup));
const ex = {
  learned: FX.senses.filter(s => s.level > 0).length,
  mastered: FX.senses.filter(s => s.level === 4).length,
  learnedEntries: new Set(FX.senses.filter(s => s.level > 0).map(s => s.entryId)).size,
};
function expTime(fromDay, toDay, logs = FX.logs, results = FX.results, attempts = FX.attempts) {
  const iv = [];
  const cap = ms => (Number.isFinite(ms) && ms > 0 ? Math.min(ms, 120000) : 0);
  logs.forEach(l => { const ms = cap(l.elapsedMs); if (ms) iv.push([l.at - ms, l.at]); });
  const sub = new Map(attempts.map(a => [a.attemptId, a.submittedAt]));
  const by = new Map(); results.forEach(r => { if (!by.has(r.attemptId)) by.set(r.attemptId, []); by.get(r.attemptId).push(r); });
  by.forEach((list, aid) => {
    list.sort((a, b) => (a.qIndex - b.qIndex) || ((a.pair || 0) - (b.pair || 0)));
    let end = sub.get(aid) || Math.max(...list.map(r => r.at));
    for (let k = list.length - 1; k >= 0; k--) { const ms = cap(list[k].elapsedMs); if (!ms) continue; iv.push([end - ms, end]); end -= ms; }
  });
  const a = dayStart(fromDay), b = dayStart(toDay + 1);
  const cl = iv.map(([s, e]) => [Math.max(s, a), Math.min(e, b)]).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  let total = 0, cs = null, ce = null;
  cl.forEach(([s, e]) => { if (cs == null) { cs = s; ce = e; } else if (s <= ce) ce = Math.max(ce, e); else { total += ce - cs; cs = s; ce = e; } });
  if (cs != null) total += ce - cs;
  return total;
}
function expErrors(results = FX.results, notes = FX.notes) {
  const by = new Map(); [...results].sort((a, b) => a.at - b.at).forEach(r => { if (!by.has(r.senseId)) by.set(r.senseId, []); by.get(r.senseId).push(r); });
  let total = 0, good = 0;
  by.forEach((list, sid) => {
    const wrong = list.filter(r => r.outcome !== 'correct'); if (!wrong.length) return;
    total++;
    const lw = Math.max(...wrong.map(r => r.at));
    const after = list.filter(r => r.at > lw);
    const n = notes[sid] || {};
    if ((n.improvedAt && n.improvedAt >= lw) || (after.length && after[after.length - 1].outcome === 'correct')) good++;
  });
  return { total, good };
}
function expRecentWrong(results = FX.results, notes = FX.notes, now = T0) {
  const by = new Map(); [...results].sort((a, b) => a.at - b.at).forEach(r => { if (!by.has(r.senseId)) by.set(r.senseId, []); by.get(r.senseId).push(r); });
  const out = [];
  by.forEach((list, sid) => {
    const w = list.filter(r => r.outcome !== 'correct');
    const recent = w.filter(r => r.at >= now - 14 * DAY).length;
    if (recent < 2) return;
    const lw = Math.max(...w.map(r => r.at)); const last = list[list.length - 1];
    if ((notes[sid] || {}).improvedAt >= lw) return;
    if (last.outcome === 'correct' && last.at > lw) return;
    out.push(sid);
  });
  return out;
}

const results = [];
function rec(id, area, name, ok, detail) {
  results.push({ id, area, name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL'), id, name, detail ? '— ' + detail : '');
}
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function step(id, area, name, fn) {
  if (ONLY && !ONLY.includes(id)) return;
  try { const r = await fn(); rec(id, area, name, r === undefined ? true : r.ok, r && r.detail); }
  catch (e) {
    const m = e && e.message ? e.message.split('\n') : [String(e)];
    const loc = m.find(x => /locator\(|waiting for/.test(x));
    rec(id, area, name, false, 'exception: ' + m[0] + (loc ? ' ' + loc.trim() : ''));
  }
}
function speechInit() {
  const voices = [{ name: 'Test US', lang: 'en-US', voiceURI: 'us-a', localService: true, default: true }];
  const fake = { speaking: false, pending: false, paused: false, getVoices: () => voices, speak(u) { setTimeout(() => u.onend && u.onend(), 20); }, cancel() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  window.__printed = 0; window.print = () => { window.__printed++; };
}
const fcLog = (id, sid, rating, at, extra = {}) => ({ logId: id, source: 'flashcards', senseId: sid, entryId: entryOf(sid), rating, at, levelBefore: 0, levelAfter: rating === 'good' ? 3 : 1, mode: 'en-zh', cardUnit: 'sense', cardKey: sid, sessionId: 'E7FC', flipped: true, ...extra });
const senseRec = (sid, level, t) => ({ id: sid, entryId: entryOf(sid), level, fav: false, favAt: null, firstStudiedAt: t, lastStudiedAt: t, updatedAt: t });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const external = [];
  const origin = new URL(base).origin;
  function watch(page, tag) {
    page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) errors.push(`${tag} http ${r.status()} ${r.url()}`); });
    page.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:')) external.push(`${tag} ${u}`); if (/\/tests\//.test(u)) external.push(`${tag} tests: ${u}`); });
  }
  const DESK = { viewport: { width: 1440, height: 900 } };
  const PHONE = { ...devices['iPhone 13'] };
  const TABLET = { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
  async function fresh(opts = DESK, { tag = 'desk', clock = T0, theme = null, site = base } = {}) {
    const c = await browser.newContext({ ...opts, acceptDownloads: true });
    await c.addInitScript(speechInit);
    if (theme === 'dark') await c.addInitScript(() => { if (!localStorage.getItem('gsatVocabLab.settings.v1')) localStorage.setItem('gsatVocabLab.settings.v1', JSON.stringify({ theme: 'dark' })); });
    if (clock) await c.clock.install({ time: new Date(clock) });
    const p = await c.newPage(); watch(p, tag);
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    if (site === base) await anReady(p);
    return { c, p };
  }
  const AN = 'js/analytics/engine.js';
  async function anReady(p) {
    for (let i = 0; i < 100; i++) {
      if (await p.evaluate(async u => (await import(new URL(u, location.href).href)).isReady(), AN).catch(() => false)) return;
      await p.waitForTimeout(100);
    }
    throw new Error('analytics engine not ready');
  }
  const idbAll = (p, store) => p.evaluate(st => new Promise((res, rej) => {
    const r = indexedDB.open('gsat-vocabulary-lab');
    r.onsuccess = () => { const db = r.result; const q = db.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => rej(q.error); };
    r.onerror = () => rej(r.error);
  }), store);
  const metaKeys = async p => (await idbAll(p, 'meta')).map(m => m.key);
  async function importBackup(p, obj, mode = 'merge', site = base) {
    await p.goto(site + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(site + '#/settings?section=privacy'); await p.waitForSelector('[data-act="import"]');
    await p.setInputFiles('#import-file', { name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await p.waitForSelector('.modal input[name="imode"]');
    const text = ws(await p.textContent('.modal'));
    if (mode === 'replace') await p.check('.modal input[value="replace"]');
    await p.click('.modal-actions .btn.primary');
    if (mode === 'replace') { await p.waitForSelector('.modal-actions .btn.danger-solid'); await p.click('.modal-actions .btn.danger-solid'); }
    await p.waitForFunction(() => !document.querySelector('.modal-wrap'), null, { timeout: 60000 });
    await p.waitForTimeout(700);
    return text;
  }
  async function exportBackup(p, name) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="export"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
    const file = path.join(out, name); await dl.saveAs(file);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  async function clearAll(p) {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + '#/settings?section=privacy'); await p.waitForSelector('[data-act="clear"]');
    await p.click('[data-act="clear"]'); await p.click('.modal-actions .btn.danger-solid');
    await p.fill('#confirm-clear', '清除'); await p.click('.modal-actions .btn.danger-solid'); await p.waitForTimeout(900);
  }
  async function goAn(p, tab = 'overview', q = '') {
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
    await p.goto(base + `#/analytics?tab=${tab}${q}`);
    await p.waitForSelector('.an-view .an-body');
    await p.waitForFunction(() => { const b = document.querySelector('.an-body'); return b && b.children.length > 0; });
    await p.waitForTimeout(250);
  }
  async function setRange(p, key) { await p.click(`[data-an-range="${key}"]`); await p.waitForTimeout(250); }
  const kpiVal = async (p, k) => ws(await p.textContent(`[data-an-kpi="${k}"] .stat-value`));
  const kpiFoot = async (p, k) => ws(await p.textContent(`[data-an-kpi="${k}"] .stat-foot`));
  const kpis = p => p.$$eval('.an-body .an-kpi', a => Object.fromEntries(a.map(x => [x.querySelector('.stat-label').textContent.trim(), { v: x.querySelector('.stat-value').textContent.replace(/\s+/g, ' ').trim(), f: (x.querySelector('.stat-foot') || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim() }])));
  const firstTable = (p, sel = '.an-body .an-table') => p.$eval(sel, t => [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())));
  async function withFixture(opts = DESK, o = {}) { const { c, p } = await fresh(opts, o); await importBackup(p, fxBackup()); return { c, p }; }
  async function noOverflow(p) { return p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); }
  async function uiText(p) {
    return p.evaluate(() => {
      const root = document.querySelector('.app') || document.body;
      const clone = root.cloneNode(true);
      clone.querySelectorAll('[lang="en"], .an-gloss, .an-why, .an-word, script, style').forEach(n => n.remove());
      return clone.textContent + ' ' + [...document.querySelectorAll('[title],[aria-label],[placeholder]')].map(x => [x.getAttribute('title'), x.getAttribute('aria-label'), x.getAttribute('placeholder')].filter(Boolean).join(' ')).join(' ')
        + ' ' + [...document.querySelectorAll('[data-tip]')].map(x => x.getAttribute('data-tip')).join(' ');
    });
  }
  const TABS = ['overview', 'levels', 'years', 'poly', 'trends', 'quiz', 'review', 'diag', 'plans', 'report'];

  /* ============================================================ A01 */
  await step('A01', '公式', '統計公式及分母：已學習／已熟練字義與詞條、掌握率、錯題改善率與獨立計算相同', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'overview');
    const sen = await kpiVal(p, 'senses'), ent = await kpiVal(p, 'entries'), mas = await kpiVal(p, 'mastery'), err = await kpiFoot(p, 'errors'), senF = await kpiFoot(p, 'senses');
    await c.close();
    const e = expErrors();
    const m = sen.match(/([\d,]+)\s*\/\s*([\d,]+)/), n = ent.match(/([\d,]+)\s*\/\s*([\d,]+)/), em = err.match(/([\d,]+)\s*\/\s*([\d,]+)/);
    const ok = num(m[1]) === ex.learned && num(m[2]) === UNIT_SIDS.length && num(n[1]) === ex.learnedEntries && num(n[2]) === E.length
      && mas === `${(ex.mastered / UNIT_SIDS.length * 100).toFixed(1)}%` && senF.includes(`已熟練 ${ex.mastered}`) && num(em[1]) === e.good && num(em[2]) === e.total;
    return { ok, detail: `字義 ${sen}（預期 ${ex.learned}/${UNIT_SIDS.length}）、詞條 ${ent}（${ex.learnedEntries}/${E.length}）、掌握率 ${mas}（${ex.mastered} ÷ ${UNIT_SIDS.length}）、錯題改善 ${err}（預期 ${e.good}/${e.total}）` };
  });

  /* ============================================================ A02 */
  await step('A02', '去重', '詞條與字義去重：各年度詞條加總 930＞唯一詞條 868；各年度字義加總＝各年度出現的學習單位加總（跨年度義項每個年度各算一次）；重複匯入同一份備份不重複計算', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'years');
    const rows = await firstTable(p);
    const note = ws(await p.textContent('.an-body .an-sec .an-note'));
    await goAn(p, 'overview'); await setRange(p, 'all');
    const before = { fc: await kpiVal(p, 'fc'), ev: await kpiVal(p, 'events'), t: await kpiVal(p, 'time') };
    await importBackup(p, fxBackup());
    await goAn(p, 'overview'); await setRange(p, 'all');
    const after = { fc: await kpiVal(p, 'fc'), ev: await kpiVal(p, 'events'), t: await kpiVal(p, 'time') };
    const logsN = (await idbAll(p, 'reviewLogs')).length, resN = (await idbAll(p, 'quizResults')).length;
    await c.close();
    const sumE = rows.reduce((a, r) => a + num(r[1]), 0), sumS = rows.reduce((a, r) => a + num(r[2]), 0);
    const ok = rows.length === 5 && sumE === 930 && sumS === UNIT_SIDS.reduce((n, s) => n + UY(s).length, 0) && note.includes('930') && note.includes('868') && JSON.stringify(before) === JSON.stringify(after) && logsN === FX.logs.length && resN === FX.results.length;
    return { ok, detail: `年度表 ${rows.map(r => `${r[0]} ${r[1]} 詞/${r[2]} 義`).join('、')}；加總 ${sumE} 詞條／${sumS} 字義，說明含唯一 868；重複匯入後 單字卡 ${after.fc}、事件 ${after.ev}、時間 ${after.t} 與之前相同；紀錄 ${logsN}／${resN} 筆` };
  });

  /* ============================================================ A03 */
  await step('A03', '年度大題', '各年度及六大題：字義數、已學習、已熟練與字庫欄位＋測試紀錄獨立計算相同', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'years');
    const yr = await firstTable(p);
    const pt = await p.$$eval('.an-body .an-sec', ss => { const t = ss[1].querySelector('.an-table'); return [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(x => x.textContent.replace(/\s+/g, ' ').trim())); });
    await c.close();
    const lv = new Map(FX.senses.map(s => [s.id, s.level]));
    const bad = [];
    yr.forEach(r => {
      const y = num(r[0]); const sids = UNIT_SIDS.filter(s => UY(s).includes(y));
      const L = sids.filter(s => (lv.get(s) || 0) > 0).length, Mn = sids.filter(s => lv.get(s) === 4).length;
      if (num(r[2]) !== sids.length || num(r[3]) !== L || num(r[4]) !== Mn || num(r[1]) !== new Set(sids.map(entryOf)).size) bad.push(r[0]);
    });
    const PL = { vocab: '詞彙題', cloze: '綜合測驗', wordbank: '文意選填', structure: '篇章結構', reading: '閱讀測驗', mixed: '混合題' };
    pt.forEach(r => {
      const code = Object.keys(PL).find(k => PL[k] === r[0]); const sids = UNIT_SIDS.filter(s => UP(s).includes(code));
      if (!code || num(r[2]) !== sids.length || num(r[3]) !== sids.filter(s => (lv.get(s) || 0) > 0).length) bad.push(r[0]);
    });
    return { ok: !bad.length && yr.length === 5 && pt.length === 6, detail: `年度：${yr.map(r => `${r[0]} 已學習 ${r[3]}／已熟練 ${r[4]}`).join('、')}；大題：${pt.map(r => `${r[0]} ${r[2]}`).join('、')}${bad.length ? '；不符 ' + bad.join('、') : ''}` };
  });

  /* ============================================================ A04 */
  await step('A04', '熟悉度', '熟悉度分布：圖例五級數量與比例、原題／延伸分布、詞條以最低字義計', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'levels');
    const leg = await p.$$eval('.an-body .an-donut-wrap .an-legend li', a => a.map(li => [li.children[1].textContent.trim(), li.querySelector('b').textContent.trim()]));
    const kind = await p.$$eval('.an-body .an-fig', fs => { const f = fs.find(x => x.querySelector('.an-fig-title').textContent.includes('原題字義與延伸字義')); return [...f.querySelectorAll('table tbody tr')].map(tr => [...tr.children].map(x => x.textContent.trim())); });
    await c.close();
    const lv = new Map(FX.senses.map(s => [s.id, s.level]));
    const dist = [0, 1, 2, 3, 4].map(v => UNIT_SIDS.filter(s => (lv.get(s) || 0) === v).length);
    const origDist = [0, 1, 2, 3, 4].map(v => UNIT_SIDS.filter(s => UK(s) === 'original' && (lv.get(s) || 0) === v).length);
    const nOrig = UNIT_SIDS.filter(s => UK(s) === 'original').length;
    const ok = leg.length === 5 && leg.every((x, i) => num(x[1]) === dist[i]) && kind[0].slice(1, 6).map(num).join() === origDist.join() && num(kind[0][6]) === nOrig && num(kind[1][6]) === UNIT_SIDS.length - nOrig;
    return { ok, detail: `圖例 ${leg.map(x => `${x[0]} ${x[1]}`).join('、')}（預期 ${dist.join('/')}）；原題 ${kind[0].slice(1, 6).join('/')}（預期 ${origDist.join('/')}）` };
  });

  /* ============================================================ A05 */
  await step('A05', '期間篩選', '日期範圍（今天／7／14／30／90 天／本週／本月／全部／自訂）與交叉篩選（年度×字義類型）', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'overview');
    const got = {}, exp = {};
    const fcIn = n => FX.logs.filter(l => l.source === 'flashcards' && inLast(l.at, n)).length;
    for (const [k, n] of [['today', 1], ['7d', 7], ['14d', 14], ['30d', 30], ['90d', 90], ['week', 1], ['month', 14], ['all', 9999]]) {
      await setRange(p, k); got[k] = num(await kpiVal(p, 'fc')); exp[k] = fcIn(n);
    }
    // 自訂日期：起訖顛倒時自動對調
    await setRange(p, 'custom');
    await p.$eval('[data-an-from]', el => { el.value = '2026-12-10'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(250);
    await p.$eval('[data-an-to]', el => { el.value = '2026-11-20'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(250);
    got.custom = num(await kpiVal(p, 'fc'));
    exp.custom = FX.logs.filter(l => l.source === 'flashcards' && dIdx(l.at) >= TD - 24 && dIdx(l.at) <= TD - 4).length;
    const tag = ws(await p.textContent('.an-tag.is-period'));
    // 篩選：113 學測＋原題字義
    await setRange(p, '30d');
    await p.click('[data-an-open="filters"]'); await p.waitForSelector('#an-filters [data-an-f="years"][data-v="113"]');
    await p.click('#an-filters [data-an-f="years"][data-v="113"]'); await p.waitForTimeout(200);
    await p.click('#an-filters [data-an-f="kinds"][data-v="original"]'); await p.waitForTimeout(200);
    await p.click('#an-filters [data-an-fdone]'); await p.waitForTimeout(300);
    const sen = await kpiVal(p, 'senses');
    const chips = await p.$$eval('.an-fchip', a => a.map(x => x.textContent.trim()));
    const fc113 = num(await kpiVal(p, 'fc'));
    const scope = UNIT_SIDS.filter(s => U.unitById.get(s).occ.some(o => o.year === 113 && o.kind === 'original'));
    const lv = new Map(FX.senses.map(s => [s.id, s.level]));
    const scopeSet = new Set(scope);
    const expFc113 = FX.logs.filter(l => l.source === 'flashcards' && inLast(l.at, 30) && scopeSet.has(l.senseId)).length;
    // 移除篩選
    await p.click('.an-fchip'); await p.waitForTimeout(250);
    const after1 = await kpiVal(p, 'senses');
    await c.close();
    const m = sen.match(/([\d,]+)\s*\/\s*([\d,]+)/);
    const ok = Object.keys(exp).every(k => got[k] === exp[k]) && /2026\/11\/20～2026\/12\/10（21 天）/.test(tag) && num(m[1]) === scope.filter(s => (lv.get(s) || 0) > 0).length && num(m[2]) === scope.length
      && fc113 === expFc113 && chips.length === 2 && !after1.includes(`/ ${scope.length}`);
    return { ok, detail: `單字卡評價：${Object.keys(exp).map(k => `${k} ${got[k]}${got[k] === exp[k] ? '' : '≠' + exp[k]}`).join('、')}；自訂期間「${tag}」；113＋原題：${sen}、單字卡 ${fc113}（預期 ${expFc113}）；移除一個篩選後 ${after1}` };
  });

  /* ============================================================ A06 */
  await step('A06', '測驗', '測驗正確率（未作答計入分母）、答錯／未作答比例、錯題改善率、樣本數標示', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'quiz'); await setRange(p, '30d');
    const k = await kpis(p);
    await setRange(p, '7d');
    const k7 = await kpis(p);
    await c.close();
    const inR = FX.results.filter(r => inLast(r.at, 30));
    const cor = inR.filter(r => r.outcome === 'correct').length, un = inR.filter(r => r.outcome === 'unanswered').length;
    const qs = new Set(inR.map(r => r.attemptId + '#' + r.qIndex)).size;
    const e = expErrors();
    const r7 = FX.results.filter(r => inLast(r.at, 7));
    const ok = k['測驗正確率'].v === `${(cor / inR.length * 100).toFixed(1)}%` && k['測驗正確率'].f.includes(String(inR.length)) && num(k['作答'].v) === qs
      && k['未作答比例'].v === `${(un / inR.length * 100).toFixed(1)}%` && k['答錯比例'].v === `${((inR.length - cor - un) / inR.length * 100).toFixed(1)}%`
      && k['錯題改善率'].f.startsWith(`${e.good} / ${e.total}`) && (r7.length >= 10 || /樣本|僅供參考/.test(k7['測驗正確率'].f));
    return { ok, detail: `30 天：正確率 ${k['測驗正確率'].v}（${cor}/${inR.length}，${k['測驗正確率'].f}）、${qs} 題、未作答 ${k['未作答比例'].v}、答錯 ${k['答錯比例'].v}；錯題改善 ${k['錯題改善率'].f}；7 天 ${r7.length} 筆：${k7['測驗正確率'].f}` };
  });

  /* ============================================================ A07 */
  await step('A07', '智慧複習', '智慧複習統計：已排程、今天到期、已逾期、未來 7 天與 IndexedDB 排程一致；評價分布不含加練；不與測驗正確率混用', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'review'); await setRange(p, 'all');
    const k = await kpis(p);
    const states = (await idbAll(p, 'reviewStates')).filter(s => s.mem);
    const bars = ws(await p.textContent('.an-body'));
    await c.close();
    const st = { overdue: 0, today: 0, d7: 0 };
    states.forEach(s => { const di = dIdx(s.due) - TD; if (di < 0) st.overdue++; else if (di === 0) st.today++; else if (di <= 7) st.d7++; });
    const srsN = FX.logs.filter(l => l.source === 'srs' && !l.practice).length;
    const ok = num(k['已排程字義'].v) === states.length && num(k['今天到期'].v) === st.today && num(k['已逾期'].v) === st.overdue && num(k['未來 7 天'].v) === st.d7
      && /不是保證/.test(bars) && /與測驗正確率不同/.test(bars) && bars.includes(`Hard＋Good＋Easy ÷ 正式評價`) && srsN > 0;
    return { ok, detail: `已排程 ${k['已排程字義'].v}（IDB ${states.length}）、今天 ${k['今天到期'].v}（${st.today}）、逾期 ${k['已逾期'].v}（${st.overdue}）、7 天 ${k['未來 7 天'].v}（${st.d7}）、保持率 ${k['預估記憶保持率'].v}（標示「不是保證」）；正式評價 ${srsN} 筆` };
  });

  /* ============================================================ A08 */
  await step('A08', '熱力圖', '熱力圖：30／90／半年／一年、指標切換、有紀錄的日子數、點選日期顯示當天紀錄、休息日不視為缺失', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'trends');
    await p.selectOption('[data-an-heat="metric"]', 'events'); await p.waitForTimeout(250);
    const counts = {};
    for (const s of [30, 90, 182, 365]) { await p.click(`[data-an-heat-span="${s}"]`); await p.waitForTimeout(250); counts[s] = await p.$$eval('.an-heat .an-cell', a => [a.length, a.filter(x => !x.classList.contains('an-h0')).length]); }
    await p.click('[data-an-heat-span="30"]'); await p.waitForTimeout(250);
    const evDays = new Set([...FX.logs.map(l => dIdx(l.at)), ...FX.results.map(r => dIdx(r.at))].filter(d => d > TD - 30 && d <= TD));
    const target = [...evDays].sort((a, b) => b - a)[0];
    await p.click(`.an-heat .an-cell[data-an-day="${target}"]`); await p.waitForSelector('#an-day');
    const det = ws(await p.textContent('#an-day'));
    const restDay = [...Array(30).keys()].map(k => TD - k).find(d => !evDays.has(d) && !FX.senses.some(s => dIdx(s.firstStudiedAt) === d));
    let rest = '';
    if (restDay != null) { await p.click(`.an-heat .an-cell[data-an-day="${restDay}"]`); await p.waitForTimeout(250); rest = ws(await p.textContent('#an-day')); }
    const tip = await p.getAttribute(`.an-heat .an-cell[data-an-day="${restDay != null ? restDay : TD}"]`, 'data-tip');
    await c.close();
    const fcT = FX.logs.filter(l => l.source === 'flashcards' && dIdx(l.at) === target).length;
    const ok = counts[30][0] === 30 && counts[90][0] === 90 && counts[182][0] === 182 && counts[365][0] === 365 && counts[30][1] === evDays.size
      && (fcT ? det.includes(`${fcT} 次`) : true) && det.includes(keyOfIdx(target).replace(/-0?/g, '/').replace(/^(\d+)\//, '$1/'))
      && (restDay == null || (/休息日/.test(rest) && !/失敗|缺席|落後/.test(rest))) && (restDay == null || /休息日/.test(tip));
    return { ok, detail: `格數 ${Object.entries(counts).map(([k, v]) => `${k}天:${v[0]}（有紀錄 ${v[1]}）`).join('、')}；30 天內有紀錄 ${evDays.size} 天；點 ${keyOfIdx(target)}：「${det.slice(0, 70)}…」；休息日「${rest.slice(0, 30)}」` };
  });

  /* ============================================================ A09 */
  await step('A09', '跨日時區', '跨日及時區：臺北 23:50 與 00:05 的紀錄分屬兩天；時間跨過午夜後「今天」重新計算，並記錄新一天的熟悉度快照', async () => {
    const t = Date.UTC(2026, 11, 14, 15, 58); // 臺北 12/14 23:58
    const { c, p } = await fresh(DESK, { clock: t });
    const [a, b2] = ALL_SIDS.slice(5, 7);
    const bk = { format: 'gsat-vocabulary-lab/progress', formatVersion: 4, app: { name: 'GSAT Vocabulary Lab', phase: 6 }, exportedAt: new Date(t).toISOString(), entries: [],
      senses: [senseRec(a, 3, t - 8 * MIN), senseRec(b2, 3, t - 23 * 3600000)],
      reviewLogs: [fcLog('X9-1', a, 'good', Date.UTC(2026, 11, 14, 15, 50), { elapsedMs: 30000 }), fcLog('X9-2', b2, 'good', Date.UTC(2026, 11, 13, 16, 5), { elapsedMs: 30000 }), fcLog('X9-3', b2, 'good', Date.UTC(2026, 11, 13, 15, 55), { elapsedMs: 30000 })] };
    await importBackup(p, bk);
    await goAn(p, 'overview'); await setRange(p, 'today');
    const today1 = num(await kpiVal(p, 'fc'));
    await p.waitForTimeout(3000);
    const keys1 = (await metaKeys(p)).filter(k => k.startsWith('analyticsDay:'));
    await p.clock.fastForward('05:00'); // → 12/15 00:03
    await p.waitForTimeout(3500);
    await goAn(p, 'overview'); await setRange(p, 'today');
    const today2 = num(await kpiVal(p, 'fc'));
    await setRange(p, '7d');
    const week = num(await kpiVal(p, 'fc'));
    await p.waitForTimeout(3000);
    const keys2 = (await metaKeys(p)).filter(k => k.startsWith('analyticsDay:'));
    await c.close();
    const ok = today1 === 2 && today2 === 0 && week === 3 && keys1.includes('analyticsDay:2026-12-14') && keys2.includes('analyticsDay:2026-12-15');
    return { ok, detail: `12/14 23:58「今天」單字卡 ${today1}（00:05 與 23:50；前一天 23:55 不算）；跨午夜後「今天」${today2}、最近 7 天 ${week}；每日熟悉度 ${keys1.join(',')} → ${keys2.join(',')}` };
  });

  /* ============================================================ A10 */
  await step('A10', '學習時間', '有效學習時間：與獨立計算的區段聯集相同（單筆上限 2 分鐘、重疊只算一次）；重複匯入不增加', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'overview');
    const got = {};
    for (const [k, n] of [['7d', 7], ['30d', 30], ['all', 400]]) { await setRange(p, k); got[k] = minutesOf(await kpiVal(p, 'time')); }
    // 加入兩筆與既有紀錄完全重疊的紀錄（例如兩個分頁同時練習）
    const l0 = FX.logs.filter(l => inLast(l.at, 7))[0];
    const dup = { ...fxBackup(), reviewLogs: [{ ...l0, logId: 'X10-dup', senseId: ALL_SIDS[0], entryId: entryOf(ALL_SIDS[0]) }], quiz: undefined, senses: [] };
    delete dup.quiz;
    await importBackup(p, dup);
    await goAn(p, 'overview'); await setRange(p, '7d');
    const after = minutesOf(await kpiVal(p, 'time'));
    await c.close();
    const exp = { '7d': Math.round(expTime(TD - 6, TD) / MIN), '30d': Math.round(expTime(TD - 29, TD) / MIN), all: Math.round(expTime(TD - 400, TD) / MIN) };
    const ok = Object.keys(exp).every(k => got[k] === exp[k]) && after === got['7d'];
    return { ok, detail: `7 天 ${got['7d']} 分（預期 ${exp['7d']}）、30 天 ${got['30d']}（${exp['30d']}）、全部 ${got.all}（${exp.all}）；加入完全重疊的紀錄後 7 天仍為 ${after} 分` };
  });

  /* ============================================================ A11 */
  await step('A11', '弱點', '弱點診斷：最近反覆答錯的字義與獨立計算相同；每項列出判斷規則；按鈕直接開始弱點測驗；資料不足時不判斷', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'diag');
    const badge = num(await p.textContent('[data-diag="recentWrong"] .badge'));
    const rules = await p.$$eval('.an-diag .an-rule', a => a.length);
    const grp = ws(await p.textContent('[data-diag="group"]'));
    const relapse = num(await p.textContent('[data-diag="relapse"] .badge'));
    await p.click('[data-diag="recentWrong"] [data-an-go="quiz"]');
    await p.waitForFunction(() => /#\/quiz/.test(location.hash), null, { timeout: 8000 });
    await p.waitForSelector('.qz-run, .qz-q, [data-qz-q], .qz-question, .modal', { timeout: 15000 });
    const hash = await p.evaluate(() => location.hash);
    await c.close();
    const exp = expRecentWrong();
    const expRel = FX.logs.filter(l => l.rating === 'again' && l.levelBefore === 4 && l.at >= T0 - 30 * DAY).map(l => l.senseId);
    const recent90 = FX.results.filter(r => r.at >= T0 - 90 * DAY).length;
    const ok = badge === exp.length && rules === 7 && relapse === new Set(expRel).size && (recent90 >= 20 ? !/樣本不足，暫不判斷/.test(grp) : /樣本不足，暫不判斷/.test(grp)) && /#\/quiz/.test(hash);
    return { ok, detail: `最近反覆答錯 ${badge}（預期 ${exp.length}）、再次遺忘 ${relapse}（預期 ${new Set(expRel).size}）；7 項都有規則；題型分析（90 天 ${recent90} 筆）；「弱點測驗」→ ${hash}` };
  });

  /* ============================================================ A12 */
  await step('A12', '計畫', '學習計畫分析：第一輪完成數與學習計畫頁相同；以計畫篩選時只計算計畫範圍內的字義；計畫調整紀錄保留', async () => {
    const { c, p } = await withFixture();
    await p.goto(base + '#/planner?new=1&goal=gsat'); await p.waitForSelector('[data-wz-act="quick"]', { timeout: 15000 });
    await p.click('[data-wz-act="quick"]'); await p.waitForSelector('[data-preview]'); await p.click('[data-wz-act="save"]');
    await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
    const id = await p.getAttribute('[data-pl-detail]', 'data-pl-detail');
    const pl = await p.evaluate(async ([u1, u2, id]) => { const Eg = await import(new URL(u1, location.href).href); const Ps = await import(new URL(u2, location.href).href); const plan = Ps.getPlan(id); const st = Eg.statusOf(plan); return { n: plan.senseIds.length, counts: st.counts, hist: (plan.history || []).length }; }, ['js/planner/engine.js', 'js/planner/pstore.js', id]);
    await goAn(p, 'plans');
    const k = await kpis(p);
    await goAn(p, 'overview');
    await p.click('[data-an-open="filters"]'); await p.waitForSelector('#an-filters [data-an-fplan]');
    await p.selectOption('#an-filters [data-an-fplan]', id); await p.waitForTimeout(300);
    await p.click('#an-filters [data-an-fdone]'); await p.waitForTimeout(300);
    const sen = await kpiVal(p, 'senses');
    const plans = await idbAll(p, 'studyPlans');
    await c.close();
    const m = sen.match(/([\d,]+)\s*\/\s*([\d,]+)/);
    const ok = k['第一輪完成率'].f.startsWith(`${pl.counts.roundDone} / ${pl.counts.total}`) && num(m[2]) === pl.n && plans.length === 1 && pl.hist >= 1 && (plans[0].history || []).length === pl.hist;
    return { ok, detail: `計畫 ${pl.n} 個字義；分析頁第一輪 ${k['第一輪完成率'].f}（計畫頁 ${pl.counts.roundDone}/${pl.counts.total}）、真正已熟練 ${k['真正已熟練'].f}；以計畫篩選後字義 ${sen}；調整紀錄 ${pl.hist} 筆保留` };
  });

  /* ============================================================ A13 */
  await step('A13', '更新', '評價、復原、匯入、清除後統計立即更新（快取失效）', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'overview'); await setRange(p, 'today');
    const s0 = num(await kpiVal(p, 'srs')), l0 = (await kpiVal(p, 'senses'));
    await p.goto(base + '#/review'); await p.waitForSelector('[data-rv="start-today"]');
    await p.click('[data-rv="start-today"]');
    const m = await p.waitForSelector('#fc-card, .modal', { timeout: 5000 });
    if (await m.evaluate(el => el.classList.contains('modal'))) { await p.click('.modal-actions .btn.primary'); await p.waitForSelector('#fc-card'); }
    const rate = async r => { await p.waitForSelector('#fc-card'); if (await p.$('[data-rv="flip"]')) { await p.click('[data-rv="flip"]'); await p.waitForSelector('[data-rate]'); } await p.click(`[data-rate="${r}"]`); await p.waitForTimeout(400); };
    await rate('good');
    await rate('good');
    await p.click('[data-rv="undo"]'); await p.waitForTimeout(500);
    await goAn(p, 'overview'); await setRange(p, 'today');
    const s1 = num(await kpiVal(p, 'srs'));
    // 匯入：今天新增一筆單字卡紀錄
    const sid = ALL_SIDS.find(s => !FX.senses.some(x => x.id === s));
    await importBackup(p, { format: 'gsat-vocabulary-lab/progress', formatVersion: 5, app: { name: 'GSAT Vocabulary Lab', phase: 7 }, exportedAt: new Date(T0).toISOString(), entries: [], senses: [senseRec(sid, 2, T0 - MIN)], reviewLogs: [fcLog('X13-1', sid, 'hard', T0 - MIN, { elapsedMs: 9000 })] });
    await goAn(p, 'overview'); await setRange(p, 'today');
    const f2 = num(await kpiVal(p, 'fc')), l2 = await kpiVal(p, 'senses');
    await clearAll(p);
    await goAn(p, 'overview');
    const start = !!(await p.$('.an-start'));
    /* v8.4.0：學習總覽沒有「學習分析」摘要卡片（改為捷徑），字義掌握率在「詳細學習統計 › 個人學習紀錄」的已熟練字義 */
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="analytics"]');
    const home = ws(await p.textContent('[data-stat="masteredSenses"]'));
    await c.close();
    const ok = s0 === 0 && s1 === 1 && f2 === 1 && num(l2.split('/')[0]) === num(l0.split('/')[0]) + 1 && start && /0%|0\.0%/.test(home);
    return { ok, detail: `今天智慧複習 ${s0} → 評價兩次再復原一次 → ${s1}；匯入一筆今天的紀錄後單字卡 ${f2}、已學習字義 ${l0} → ${l2}；清除後分析頁回到起始狀態 ${start}、首頁「${home.slice(0, 40)}…」` };
  });

  /* ============================================================ A14 */
  await step('A14', '連動', '圖表與字庫篩選連動：點熟悉度分類 → 在字庫查看，字庫顯示相同的字義與詞條數；點年度表格數字也可開啟', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'levels');
    await p.click('.an-donut-wrap .an-legend-btn[aria-label="查看大致熟悉"]'); await p.waitForSelector('.modal');
    const mt = ws(await p.textContent('.modal'));
    const mm = mt.match(/([\d,]+) 個字義（([\d,]+) 個詞條）/);
    await p.click('.modal-actions button:has-text("在字庫查看")');
    await p.waitForSelector('#count-library [data-count="entries"]', { timeout: 10000 }); await p.waitForTimeout(400);
    const libE = num(await p.textContent('#count-library [data-count="entries"]')), libS = num(await p.textContent('#count-library [data-count="senses"]'));
    await goAn(p, 'years');
    await p.click('.an-body .an-table tbody tr:nth-child(3) td:nth-child(4) [data-an-cat]'); await p.waitForSelector('.modal');
    const yt = ws(await p.textContent('.modal'));
    await p.click('.modal-actions button:has-text("在字庫查看")');
    await p.waitForSelector('#count-library [data-count="entries"]', { timeout: 10000 }); await p.waitForTimeout(400);
    const libE2 = num(await p.textContent('#count-library [data-count="entries"]')), libS2 = num(await p.textContent('#count-library [data-count="senses"]'));
    await c.close();
    const lv3 = FX.senses.filter(s => s.level === 3);
    const y113 = FX.senses.filter(s => s.level > 0 && UY(s.id).includes(113));
    const ym = yt.match(/([\d,]+) 個字義（([\d,]+) 個詞條）/);
    const ok = num(mm[1]) === lv3.length && num(mm[2]) === new Set(lv3.map(s => s.entryId)).size && libE === num(mm[2]) && libS === num(mm[1]) && num(ym[1]) === y113.length && libE2 === num(ym[2]) && libS2 === num(ym[1]);
    return { ok, detail: `大致熟悉：分析 ${mm[1]} 字義／${mm[2]} 詞條 → 字庫 ${libS}／${libE}；113 已學習：分析 ${ym[1]}／${ym[2]} → 字庫 ${libS2}／${libE2}` };
  });

  /* ============================================================ A15 */
  await step('A15', '報告', '學習報告：選擇期間與內容、A4 列印（另存 PDF）、CSV（BOM）、JSON；不需姓名班級；由學生主動下載、不自動傳送', async () => {
    const { c, p } = await withFixture();
    await goAn(p, 'overview'); await setRange(p, '30d');
    await goAn(p, 'report');
    const form = ws(await p.textContent('.an-body'));
    const inputs = await p.$$eval('.an-body input, .an-body select, .an-body textarea', a => a.map(x => x.getAttribute('placeholder') || x.getAttribute('data-an-rtitle') !== null ? 'title' : x.name || x.type));
    await p.fill('[data-an-rtitle]', '寒假字彙複習成果'); await p.waitForTimeout(400);
    await p.click('[data-an-rsec="plans"]'); await p.waitForTimeout(250);
    const [d1] = await Promise.all([p.waitForEvent('download'), p.click('[data-an-report="csv"]')]);
    const csvPath = path.join(out, 'report.csv'); await d1.saveAs(csvPath);
    const [d2] = await Promise.all([p.waitForEvent('download'), p.click('[data-an-report="json"]')]);
    const jsonPath = path.join(out, 'report.json'); await d2.saveAs(jsonPath);
    await p.click('[data-an-report="print"]'); await p.waitForTimeout(200);
    const printed = await p.evaluate(() => [window.__printed, document.body.classList.contains('an-printing')]);
    await p.emulateMedia({ media: 'print' }); await p.evaluate(() => document.body.classList.add('an-printing'));
    const vis = await p.evaluate(() => ({ side: getComputedStyle(document.querySelector('.sidebar')).display, rep: getComputedStyle(document.querySelector('.an-report')).display, tabs: getComputedStyle(document.querySelector('.an-tabs')).display }));
    await p.pdf({ path: path.join(out, 'report.pdf'), format: 'A4', printBackground: true });
    await c.close();
    const csv = fs.readFileSync(csvPath, 'utf8'); const js = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const inR = FX.results.filter(r => inLast(r.at, 30)); const cor = inR.filter(r => r.outcome === 'correct').length;
    const accRow = js.metrics.find(m => m.metric === '測驗正確率');
    const ok = csv.charCodeAt(0) === 0xFEFF && /\r\n/.test(csv) && js.format === 'gsat-vocabulary-lab/analytics-report' && js.title === '寒假字彙複習成果' && !js.sections.includes('plans')
      && accRow && accRow.denominator === inR.length && Math.abs(accRow.value - cor / inR.length) < 1e-9 && /2026\/11\/15～2026\/12\/14/.test(js.range)
      && !/姓名|班級|座號/.test(form.replace(/不需要填寫姓名、班級[^。]*。|姓名、班級等個人資料|不會包含姓名、班級/g, '')) && /不會自動傳送/.test(js.privacy)
      && printed[0] === 1 && vis.side === 'none' && vis.tabs === 'none' && vis.rep !== 'none' && fs.statSync(path.join(out, 'report.pdf')).size > 20000;
    return { ok, detail: `CSV ${csv.split('\r\n').length} 行含 BOM；JSON 標題「${js.title}」、${js.metrics.length} 項、測驗正確率分母 ${accRow && accRow.denominator}；列印呼叫 ${printed[0]} 次，列印時側欄/分頁隱藏、只輸出報告；PDF ${fs.statSync(path.join(out, 'report.pdf')).size} bytes；輸入欄位：${inputs.join(',')}` };
  });

  /* ============================================================ A16 */
  await step('A16', '無資料', '沒有資料或資料不足：每個分頁都有說明，沒有 NaN、undefined、Infinity 或假數據', async () => {
    const { c, p } = await fresh();
    const bad = [], msgs = {};
    for (const t of TABS) {
      await goAn(p, t);
      const txt = ws(await p.textContent('.an-body'));
      if (/NaN|undefined|Infinity|null/.test(txt)) bad.push(t);
      msgs[t] = txt.slice(0, 26);
    }
    await goAn(p, 'overview');
    const start = ws(await p.textContent('.an-start'));
    await c.close();
    return { ok: !bad.length && /還沒有學習紀錄/.test(start), detail: `${TABS.length} 個分頁皆有說明${bad.length ? '；異常 ' + bad.join('、') : ''}；總覽「${start.slice(0, 40)}…」` };
  });

  /* ============================================================ A17 */
  await step('A17', '效能', '大量紀錄：3 萬筆作答＋1 萬筆測驗紀錄，分析頁開啟與切換分頁在合理時間內完成', async () => {
    const { c, p } = await fresh();
    const N = 30000, Q = 10000;
    const logs = [], res = [], atts = [];
    for (let k = 0; k < N; k++) { const sid = ALL_SIDS[k % ALL_SIDS.length]; logs.push(k % 3 ? fcLog(`B-${k}`, sid, ['again', 'hard', 'good'][k % 3], T0 - (k % 365) * DAY - (k % 40) * MIN, { elapsedMs: 5000 + (k % 20) * 1000 }) : { ...fcLog(`B-${k}`, sid, 'good', T0 - (k % 365) * DAY - (k % 40) * MIN, { elapsedMs: 6000 }), source: 'srs', queue: 'review', practice: false, mode: 'srs' }); }
    for (let k = 0; k < Q; k++) { const sid = ALL_SIDS[(k * 7) % ALL_SIDS.length]; const aid = `BA${Math.floor(k / 20)}`; res.push({ resultId: `${aid}-${k % 20}`, attemptId: aid, qIndex: k % 20, senseId: sid, entryId: entryOf(sid), outcome: k % 4 ? 'correct' : 'wrong', correct: !!(k % 4), at: T0 - (Math.floor(k / 20) % 300) * DAY, type: 'meaning-choice', mode: 'practice', quizMode: 'custom', elapsedMs: 7000 }); }
    const senses = ALL_SIDS.map((sid, k) => senseRec(sid, k % 5, T0 - (k % 300) * DAY));
    const t0 = Date.now();
    await importBackup(p, { format: 'gsat-vocabulary-lab/progress', formatVersion: 5, app: { name: 'GSAT Vocabulary Lab', phase: 7 }, exportedAt: new Date(T0).toISOString(), entries: [], senses, reviewLogs: logs, quiz: { version: 1, attempts: atts, results: res, notes: {} } });
    const tImport = Date.now() - t0;
    const times = {};
    let s = Date.now();
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); times.home = Date.now() - s;
    s = Date.now(); await p.goto(base + '#/analytics?tab=overview'); await p.waitForSelector('[data-an-kpi="time"]', { timeout: 30000 }); times.overview = Date.now() - s;
    for (const t of TABS.slice(1)) { s = Date.now(); await p.click(`[data-an-tab="${t}"]`); await p.waitForFunction(k => document.querySelector(`[data-an-tab="${k}"]`).getAttribute('aria-selected') === 'true' && document.querySelector('.an-body').children.length > 0, t, { timeout: 30000 }); times[t] = Date.now() - s; }
    s = Date.now(); await p.click('[data-an-tab="overview"]'); await p.waitForSelector('[data-an-kpi="time"]'); times.back = Date.now() - s;
    const fc = num(await kpiVal(p, 'fc'));
    await c.close();
    const worst = Math.max(...Object.values(times));
    return { ok: times.overview < 8000 && worst < 8000 && fc > 0, detail: `匯入 ${Math.round(tImport / 1000)} 秒；首頁 ${times.home} ms、分析總覽 ${times.overview} ms；分頁 ${TABS.slice(1).map(t => `${t} ${times[t]}`).join('、')} ms；切回總覽（快取）${times.back} ms` };
  });

  /* ============================================================ A18 */
  await step('A18', '響應式', '手機（iPhone 13）、平板、電腦：10 個分頁沒有水平捲動；分頁列可捲動；篩選以抽屜開啟', async () => {
    const det = []; let ok = true;
    for (const [opts, tag] of [[PHONE, 'phone'], [TABLET, 'tablet'], [DESK, 'desk']]) {
      const { c, p } = await withFixture(opts, { tag });
      const over = [];
      for (const t of TABS) { await goAn(p, t); const o = await noOverflow(p); if (o > 0) over.push(`${t}:${o}`); }
      await goAn(p, 'overview');
      await p.click('[data-an-open="filters"]'); await p.waitForSelector('#an-filters', { state: 'visible' });
      const drawer = await p.isVisible('#an-filters');
      const tabsScroll = await p.$eval('.an-tabs', el => getComputedStyle(el).overflowX);
      await c.close();
      if (over.length || !drawer) ok = false;
      det.push(`${tag}：水平捲動 ${over.length ? over.join(',') : '無'}、分頁列 overflow-x ${tabsScroll}、篩選抽屜 ${drawer}`);
    }
    return { ok, detail: det.join('；') };
  });

  /* ============================================================ A19 */
  await step('A19', '深色無障礙', '深色模式使用驗證過的深色色盤；圖表有 aria-label 與表格替代；分頁可用方向鍵切換；熱力圖可用日期選擇器檢視', async () => {
    const res = {};
    for (const theme of ['light', 'dark']) {
      const { c, p } = await withFixture(DESK, { theme: theme === 'dark' ? 'dark' : null });
      await goAn(p, 'levels');
      res[theme] = await p.evaluate(() => getComputedStyle(document.querySelector('.an-legend .an-key.an-l4')).backgroundColor);
      if (theme === 'dark') {
        const svgs = await p.$$eval('.an-body svg', a => a.filter(s => !s.closest('.icon') && !s.classList.contains('icon')).map(s => !!(s.getAttribute('aria-label') || s.getAttribute('role') === 'img' || s.querySelector('title'))));
        const figs = await p.$$eval('.an-body .an-fig', fs => fs.map(f => !f.querySelector('.an-chart svg') || !!f.querySelector('details table')));
        await p.focus('[data-an-tab="levels"]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
        const sel = await p.evaluate(() => [document.activeElement.dataset.anTab, location.hash]);
        await goAn(p, 'trends');
        await p.$eval('[data-an-pick-day]', (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, keyOfIdx(TD - 1)); await p.waitForSelector('#an-day');
        const dayH = ws(await p.textContent('#an-day-h'));
        const contrast = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.an-body .an-note')).color; const b = getComputedStyle(document.body).backgroundColor; return [c, b]; });
        res.a11y = { svgs, figs, sel, dayH, contrast };
      }
      await c.close();
    }
    const A = res.a11y;
    const ok = res.light === 'rgb(51, 112, 107)' && res.dark === 'rgb(100, 171, 157)' && A.svgs.length >= 2 && A.svgs.every(Boolean) && A.figs.every(Boolean) && A.sel[0] === 'years' && /tab=years/.test(A.sel[1]) && A.dayH.includes('2026/12/13');
    return { ok, detail: `已熟練色：淺色 ${res.light}、深色 ${res.dark}；${A.svgs.length} 個圖表都有文字標籤、${A.figs.length} 個圖都有表格；方向鍵 → ${A.sel.join(' ')}；日期選擇器開啟「${A.dayH}」` };
  });

  /* ============================================================ A20 */
  await step('A20', '隔離', '不同使用者（不同瀏覽器設定檔）資料隔離；只使用本專案的儲存名稱', async () => {
    const A = await withFixture(DESK, { tag: 'userA' });
    const B = await fresh(DESK, { tag: 'userB' });
    await goAn(A.p, 'overview'); await goAn(B.p, 'overview');
    const a = await kpiVal(A.p, 'senses'); const bStart = !!(await B.p.$('.an-start'));
    const lsA = await A.p.evaluate(() => Object.keys(localStorage));
    const dbs = await A.p.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : ['?']));
    const ssA = await A.p.evaluate(() => Object.keys(sessionStorage));
    await A.c.close(); await B.c.close();
    const ok = num(a.split('/')[0]) === ex.learned && bStart && lsA.every(k => k.startsWith('gsatVocabLab.')) && dbs.join() === 'gsat-vocabulary-lab' && ssA.every(k => k.startsWith('gsatVocabLab.'));
    return { ok, detail: `使用者 A 已學習 ${a}；使用者 B 為空白 ${bStart}；localStorage 鍵 ${lsA.length} 個全部以 gsatVocabLab. 開頭；IndexedDB：${dbs.join(',')}` };
  });

  /* ============================================================ A21 */
  await step('A21', '新使用者', '新使用者：從零開始，不建立空白快照；首頁分析卡片顯示 0；第一次評價後才記錄當天熟悉度；匯出含 analytics 區塊', async () => {
    const { c, p } = await fresh();
    const home = ws(await p.textContent('[data-stat="masteredSenses"]'));   // v8.4.0：首頁分析卡片改為捷徑，字義掌握率在詳細學習統計
    await p.waitForTimeout(3200);
    const k0 = (await metaKeys(p)).filter(k => /^analytics(Day|Order):/.test(k));
    const ex0 = await exportBackup(p, 'a21-empty.json');
    await p.goto(base + '#/flashcards'); await p.waitForSelector('[data-fc="start"]'); await p.click('[data-fc="start"]'); await p.waitForSelector('#fc-card');
    await p.focus('#fc-card').catch(() => {}); await p.keyboard.press('Space'); await p.waitForTimeout(250); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(3500);
    const k1 = (await metaKeys(p)).filter(k => /^analytics(Day|Order):/.test(k));
    const ex1 = await exportBackup(p, 'a21-one.json');
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="analytics"]'); await p.waitForTimeout(600);
    const home1 = ws(await p.textContent('[data-stat="masteredSenses"]'));
    await c.close();
    const d = ex1.analytics && ex1.analytics.days[0];
    const ok = /0%/.test(home) && k0.length === 0 && ex0.formatVersion >= 6 && ex0.analytics && ex0.analytics.days.length === 0
      && k1.includes('analyticsDay:2026-12-14') && k1.some(k => k.startsWith('analyticsOrder:')) && d && d.counts[0] === UNIT_SIDS.length - 1 && d.counts.slice(1).reduce((a, b) => a + b, 0) === 1;
    return { ok, detail: `首頁「${home.slice(0, 50)}…」；空白時快照 ${k0.length} 筆、匯出 days ${ex0.analytics && ex0.analytics.days.length}；評價 1 張後 ${k1.join(',')}，快照分布 ${d && d.counts.join('/')}；首頁「${home1.slice(0, 40)}…」` };
  });

  /* ============================================================ A22 */
  await step('A22', '舊版相容', '舊版備份（v1～v4）匯入後分析可計算：沒有作答時間的舊紀錄不算學習時間、沒有每日熟悉度時標示資料不足', async () => {
    const { c, p } = await fresh();
    const [a, b2, c3] = ALL_SIDS.slice(20, 23);
    const v1 = { format: 'gsat-vocabulary-lab/progress', formatVersion: 1, exportedAt: new Date(T0).toISOString(), entries: [], senses: [{ id: a, entryId: entryOf(a), level: 3, fav: true, updatedAt: T0 - 5 * DAY }] };
    const v2 = { ...v1, formatVersion: 2, senses: [senseRec(b2, 2, T0 - 3 * DAY)], reviewLogs: [{ logId: 'OLD-1', source: 'flashcards', senseId: b2, entryId: entryOf(b2), rating: 'hard', at: T0 - 3 * DAY, mode: 'en-zh', flipped: true }] };
    const v3 = { ...v1, formatVersion: 3, senses: [], reviewLogs: [], quiz: { version: 1, attempts: [], results: [{ resultId: 'OLDQ-0', attemptId: 'OLDQ', senseId: c3, entryId: entryOf(c3), outcome: 'wrong', at: T0 - 2 * DAY, type: 'meaning-choice' }] } };
    const t1 = await importBackup(p, v1); const t2 = await importBackup(p, v2); const t3 = await importBackup(p, v3);
    await goAn(p, 'overview'); await setRange(p, '7d');
    const sen = await kpiVal(p, 'senses'), time = await kpiVal(p, 'time'), fc = num(await kpiVal(p, 'fc')), q = num(await kpiVal(p, 'quiz'));
    await goAn(p, 'levels'); await setRange(p, '30d');
    const hist = ws(await p.textContent('.an-body'));
    const txt = ws(await p.textContent('.an-body'));
    await c.close();
    const ok = num(sen.split('/')[0]) === 2 && minutesOf(time) === 0 && fc === 1 && q === 1 && /2026\/12\/14 開始記錄|資料不足/.test(hist) && !/NaN|undefined/.test(txt) && [t1, t2, t3].every(t => /每日熟悉度/.test(t));
    return { ok, detail: `v1～v3 匯入後：已學習 ${sen}、7 天學習時間 ${time}（舊紀錄沒有作答時間不計）、單字卡 ${fc}、測驗 ${q} 題；熟悉度變化標示從今天開始記錄；匯入對話框說明每日熟悉度` };
  });

  /* ============================================================ A22b（第 5 個參數給同網域的 Phase 6 舊版網址時才執行） */
  if (oldBase) await step('A22b', '實際升級', '實際升級：在同網域的 Phase 6 舊版網站留下紀錄後開啟 Phase 7，熟悉度、作答、排程、測驗、計畫全部保留；分析頁可計算；匯出 v5', async () => {
    const { c, p } = await fresh(DESK, { site: oldBase });
    await importBackup(p, fxBackup(), 'merge', oldBase);
    await p.goto(oldBase + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const oldVer = ws(await p.textContent('[data-k="site-version"]'));
    await p.goto(oldBase + '#/planner?new=1&goal=gsat'); await p.waitForSelector('[data-wz-act="quick"]', { timeout: 15000 });
    await p.click('[data-wz-act="quick"]'); await p.waitForSelector('[data-preview]'); await p.click('[data-wz-act="save"]'); await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
    const snap = async () => JSON.stringify({ ss: (await idbAll(p, 'senseStates')).map(r => [r.id, r.level, r.fav, r.firstStudiedAt]).sort(), logs: (await idbAll(p, 'reviewLogs')).map(l => l.logId).sort(), rs: (await idbAll(p, 'reviewStates')).map(r => [r.senseId, r.due]).sort(), qr: (await idbAll(p, 'quizResults')).map(r => r.resultId).sort(), pl: (await idbAll(p, 'studyPlans')).map(x => [x.id, x.rev]) });
    const before = await snap();
    const lsBefore = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('gsatVocabLab.')).sort()));
    await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats'); await anReady(p); await p.waitForTimeout(3200);
    await goAn(p, 'overview');
    const sen = await kpiVal(p, 'senses');
    const after = await snap();
    const keys = (await metaKeys(p)).filter(k => k.startsWith('analyticsDay:'));
    const exv = await exportBackup(p, 'upgrade-export.json');
    await c.close();
    const ok = /v6\.0\.0/.test(oldVer) && before === after && num(sen.split('/')[0]) === ex.learned && keys.includes('analyticsDay:2026-12-14') && exv.formatVersion >= 6 && exv.analytics.days.length === 1 && exv.planner.plans.length === 1 && lsBefore.length > 2;
    return { ok, detail: `舊版「${oldVer}」→ 新版：熟悉度、作答 ${FX.logs.length} 筆、排程、測驗、計畫完全相同 ${before === after}；分析頁已學習 ${sen}；建立今天的熟悉度快照；匯出 v${exv.formatVersion}（analytics ${exv.analytics.days.length} 天、計畫 ${exv.planner.plans.length}）` };
  });

  /* ============================================================ A23 */
  await step('A23', '回歸', 'Phase 1～6 及 2.1 主要頁面仍可開啟；版本 v7.0.0 以上（Phase 8 起 v8.x）；導覽全部啟用（Phase 8 起 11 項）', async () => {
    const { c, p } = await withFixture();
    const seen = [];
    for (const [h, sel] of [['#/library', '#count-library'], ['#/flashcards', '[data-fc="start"]'], ['#/review', '.rv-view'], ['#/quiz', '.qz-setup'], ['#/planner', '.pl-view'], ['#/my', '#count-my'], ['#/my?tab=errors', '.eb-view'], ['#/settings?section=privacy', '[data-act="export"]'], ['#/analytics', '.an-view']]) {
      await p.goto(base + '#/'); await p.waitForSelector('.home-stats, .stats');
      await p.goto(base + h); await p.waitForSelector(sel, { timeout: 15000 }); seen.push(h);
    }
    await p.goto(base + '#/settings?section=about'); await p.waitForSelector('.about-card');
    const ver = ws(await p.textContent('[data-k="site-version"]'));
    const nav = await p.$$eval('#side-nav .nav-item', a => a.map(x => [x.querySelector('.nav-label').textContent, !!x.querySelector('.soon')]));
    await c.close();
    return { ok: seen.length === 9 && /v(7|8)\.\d+\.\d+/.test(ver) && nav.length === 11 && nav.every(x => !x[1]), detail: `開啟 ${seen.length} 個頁面；關於本站「${ver}」；導覽 ${nav.map(x => x[0]).join('、')}` };
  });

  /* ============================================================ A24 */
  await step('A24', '資料完整', '原始五份年度 HTML 與字庫（經網站伺服器取得）SHA-256 與 main 分支相同；868 詞條、2,616 字義', async () => {
    const { c, p } = await fresh();
    const files = ['111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html', 'lab/data/lexicon.json'];
    const det = []; let ok = true;
    for (const f of files) {
      const url = new URL('../' + f, base).href;
      const buf = Buffer.from(await p.evaluate(async u => { const r = await fetch(u, { cache: 'no-store' }); return Array.from(new Uint8Array(await r.arrayBuffer())); }, url));
      const g = spawnSync('git', ['show', `origin/main:${f}`], { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024 });
      const same = g.status === 0 && sha(buf) === sha(g.stdout);
      if (!same) ok = false;
      det.push(`${f} ${sha(buf).slice(0, 10)}${same ? '' : '≠'}`);
    }
    await c.close();
    return { ok: ok && E.length === 868 && ALL_SIDS.length === 2616, detail: det.join('、') };
  });

  /* ============================================================ A25 */
  await step('A25', '用字署名', '學習分析各分頁、對話框、提示文字使用「妳」，沒有「你」「您」；署名只在頁尾／側欄出現一次', async () => {
    const { c, p } = await withFixture();
    const bad = []; const she = {};
    for (const t of TABS) { await goAn(p, t); const txt = await uiText(p); she[t] = (txt.match(/妳/g) || []).length; if (/[你您]/.test(txt)) bad.push(t); }
    await goAn(p, 'levels'); await p.click('.an-donut-wrap .an-legend-btn'); await p.waitForSelector('.modal'); if (/[你您]/.test(await uiText(p))) bad.push('分類對話框'); await p.click('.modal-actions .btn.ghost');
    await goAn(p, 'diag'); await p.click('[data-diag="recentWrong"] [data-an-go="plan"]'); await p.waitForSelector('.modal'); if (/[你您]/.test(await uiText(p))) bad.push('計畫對話框'); await p.click('.modal-actions .btn.ghost');
    await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="analytics"]'); if (/[你您]/.test(await uiText(p))) bad.push('首頁');
    await goAn(p, 'overview');
    const credit = await p.evaluate(() => { const t = document.body.innerText; return [(t.match(/Designed & Developed by/g) || []).length, (t.match(/Howard Chang/g) || []).length, (document.querySelector('.an-view').innerText.match(/Howard Chang/g) || []).length]; });
    await c.close();
    const ok = !bad.length && Object.values(she).filter(Boolean).length >= 5 && credit[0] === 1 && credit[1] === 1 && credit[2] === 0;
    return { ok, detail: `「妳」出現：${Object.entries(she).map(([k, v]) => `${k} ${v}`).join('、')}；「你／您」${bad.length ? bad.join('、') : '0'}；署名 ${credit[0]} 次（分析頁內 ${credit[2]} 次）` };
  });

  /* ============================================================ A26 */
  await step('A26', '待審題庫', '熟字僻義只採用教師核准的題目：分析頁顯示已核准字義的統計（Phase 8.2.1 起 75 個）與待審數量，不把延伸字義當熟字僻義；題庫不出待審題', async () => {
    const PUBD = JSON.parse(fs.readFileSync(path.join(dataDir, 'quiz/review-overrides.json'), 'utf8')).decisions || {};
    /* v8.3.0：已核准題目的字義依學習單位計算（同一義項在不同年度的題目只算一個字義） */
    const nOk = new Set(Object.keys(PUBD).filter(k => k.startsWith('rare-sense:') && PUBD[k].reviewStatus === 'approved').map(k => U.cid(k.slice('rare-sense:'.length)))).size;
    const { c, p } = await withFixture();
    await goAn(p, 'poly'); await p.waitForTimeout(1500); await goAn(p, 'poly'); await p.waitForTimeout(800);
    const txt = ws(await p.textContent('.an-body'));
    const bank = await p.evaluate(async () => { const B = await import(new URL('js/quiz/bank.js', location.href).href); await B.loadBase(); const pend = B.pendingAuto(); return { n: pend.length, open: pend.filter(x => B.hasAuto(x.senseId, x.type)).length }; });
    await c.close();
    const shown = nOk
      ? new RegExp(`已通過教師審查的熟字僻義：${nOk} 個字義`).test(txt) && new RegExp(`另有 ${bank.n} 題待審查`).test(txt)
      : new RegExp(`${bank.n} 題尚待教師審查`).test(txt) && /延伸字義不等於熟字僻義/.test(txt);
    return { ok: shown && bank.n + nOk <= 140 && bank.open === 0, detail: `已發布核准 ${nOk}；分析頁：「${(txt.match(/已通過教師審查的熟字僻義[^。]*。[^。]*。|熟字僻義題庫目前有[^。]*。/) || [''])[0]}」；題庫待審 ${bank.n} 題、可出題 ${bank.open}` };
  });

  /* ============================================================ A28 */
  await step('A28', '弱點計畫', '弱點診斷 →「建立學習計畫」：先存成複習清單，再開啟精靈；按下建立後計畫範圍＝診斷的字義；學習紀錄不變', async () => {
    const { c, p } = await withFixture();
    const before = JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level]).sort());
    await goAn(p, 'diag');
    const badge = num(await p.textContent('[data-diag="recentWrong"] .badge'));
    await p.click('[data-diag="recentWrong"] [data-an-go="plan"]'); await p.waitForSelector('.modal');
    await p.click('.modal-actions .btn.primary');
    await p.waitForSelector('.pl-wizard', { timeout: 15000 });
    const hash = await p.evaluate(() => location.hash);
    await p.click('[data-wz-act="quick"]').catch(() => {});
    await p.waitForSelector('[data-preview]', { timeout: 15000 });
    await p.click('[data-wz-act="save"]'); await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
    const plans = await idbAll(p, 'studyPlans');
    const lists = (await idbAll(p, 'meta')).filter(m => m.key === 'quizLists').map(m => m.value)[0] || [];
    const after = JSON.stringify((await idbAll(p, 'senseStates')).map(r => [r.id, r.level]).sort());
    await c.close();
    const exp = new Set(expRecentWrong());
    const pl = plans[0] || { senseIds: [] };
    const list = (Array.isArray(lists) ? lists : Object.values(lists || {})).find(l => l && l.origin === 'analytics');
    const ok = /goal=weak&list=/.test(hash) && plans.length === 1 && pl.senseIds.length === badge && pl.senseIds.every(x => exp.has(x)) && !!list && before === after;
    return { ok, detail: `診斷 ${badge} 個字義 → 精靈「${hash}」→ 計畫「${pl.name}」範圍 ${pl.senseIds.length} 個字義；複習清單已建立 ${!!list}；熟悉度紀錄不變 ${before === after}` };
  });

  /* ============================================================ A27 */
  await step('A27', '品質', '所有測試過程沒有 JavaScript 錯誤、主控台錯誤、404，也沒有連到外部網站或載入 tests/ 檔案', async () => {
    return { ok: !errors.length && !external.length, detail: errors.length || external.length ? errors.concat(external).slice(0, 6).join(' | ') : '沒有錯誤；所有請求都在本站' };
  });

  /* ============================================================ 截圖 */
  if (!ONLY || ONLY.includes('shots')) {
    // 截圖前移除匯入備份、建立計畫時留下的提示訊息，避免遮住畫面
    const shot = async (p, name) => { await p.evaluate(() => document.querySelectorAll('.toast').forEach(e => e.remove())); return p.screenshot({ path: path.join(shots, name + '.png'), fullPage: false }); };
    async function flow(opts, tag, theme) {
      const { c, p } = await withFixture({ ...opts, deviceScaleFactor: 2 }, { theme: theme === 'dark' ? 'dark' : null, tag: 'shots' });
      await p.goto(base + '#/planner?new=1&goal=gsat'); await p.waitForSelector('[data-wz-act="quick"]', { timeout: 15000 });
      await p.click('[data-wz-act="quick"]'); await p.waitForSelector('[data-preview]'); await p.click('[data-wz-act="save"]'); await p.waitForSelector('[data-pl-detail]', { timeout: 15000 });
      await p.goto(base + '#/'); await p.waitForSelector('[data-home-sc="analytics"]'); await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-home-sc="analytics"]').scrollIntoView({ block: 'center' })); await shot(p, `${tag}-00-home-card`);
      let i = 1;
      for (const t of TABS) {
        await goAn(p, t); if (t === 'poly') { await p.waitForTimeout(1200); }
        await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, `${tag}-${String(i).padStart(2, '0')}-${t}`);
        if (t === 'trends') { await p.evaluate(() => document.querySelector('.an-heat-card').scrollIntoView({ block: 'center' })); await shot(p, `${tag}-${String(i).padStart(2, '0')}b-heatmap`); }
        if (t === 'overview' && tag.startsWith('mobile')) { await p.evaluate(() => window.scrollTo(0, 900)); await shot(p, `${tag}-${String(i).padStart(2, '0')}b-overview-more`); }
        i++;
      }
      await goAn(p, 'levels'); await p.click('.an-donut-wrap .an-legend-btn'); await p.waitForSelector('.modal'); await p.waitForTimeout(250); await shot(p, `${tag}-11-category-modal`); await p.click('.modal-actions .btn.ghost');
      await goAn(p, 'overview'); await p.click('[data-an-open="filters"]'); await p.waitForSelector('#an-filters', { state: 'visible' }); await p.waitForTimeout(350); await shot(p, `${tag}-12-filters`);
      if (tag === 'desktop-light') {
        // 學習報告範例（全部內容，含剛建立的學習計畫）：測試資料產生，不是學生紀錄
        await p.keyboard.press('Escape').catch(() => {});
        await goAn(p, 'report');
        await p.fill('[data-an-rtitle]', '學習成果報告（範例）'); await p.waitForTimeout(300);
        for (const k of await p.$$eval('[data-an-rsec]', a => a.filter(b => b.getAttribute('aria-pressed') !== 'true').map(b => b.dataset.anRsec))) { await p.click(`[data-an-rsec="${k}"]`); await p.waitForTimeout(150); }
        const sample = path.join(out, 'sample-report'); fs.mkdirSync(sample, { recursive: true });
        const [d1] = await Promise.all([p.waitForEvent('download'), p.click('[data-an-report="csv"]')]); await d1.saveAs(path.join(sample, 'sample-report.csv'));
        const [d2] = await Promise.all([p.waitForEvent('download'), p.click('[data-an-report="json"]')]); await d2.saveAs(path.join(sample, 'sample-report.json'));
        await p.emulateMedia({ media: 'print' }); await p.evaluate(() => document.body.classList.add('an-printing'));
        await p.pdf({ path: path.join(sample, 'sample-report.pdf'), format: 'A4', printBackground: true });
        await p.evaluate(() => document.body.classList.remove('an-printing')); await p.emulateMedia({ media: 'screen' });
      }
      await c.close();
    }
    try {
      await flow(DESK, 'desktop-light', 'light');
      await flow(DESK, 'desktop-dark', 'dark');
      await flow(PHONE, 'mobile-light', 'light');
      await flow(PHONE, 'mobile-dark', 'dark');
      console.log('shots: OK', fs.readdirSync(shots).length);
    } catch (e) { console.log('shots: FAIL', e.message.split('\n')[0]); }
  }

  await browser.close();
  const pass = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(out, 'e2e-phase7-results.json'), JSON.stringify({ base, at: new Date().toISOString(), pass, total: results.length, results, errors, external }, null, 2));
  console.log(`\n${pass}/${results.length} passed`);
  process.exit(pass === results.length ? 0 : 1);
})();
