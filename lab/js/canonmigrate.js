/* ==========================================================================
   v8.3.0：跨年度重複義項整合 — 舊學習紀錄遷移（只在本機執行，不會傳送任何資料）
   流程（app.js 啟動時）：
     runEarly()：載入字庫之後、建立複習排程之前
       1. 讀取遷移標記（meta canonicalMigration／localStorage 備援）；同一個對照版本（mapHash）已完成就只做「零星整理」。
       2. 第一次遷移：先把整個 IndexedDB 與本站 localStorage 原樣備份（meta canonicalMigrationBackup:<mapVersion>）；
          已有同版本的備份時沿用最早那一份（中途中斷後重新執行不會覆蓋真正的原始資料）。
       3. 熟悉度／收藏：store.absorbAliases()（最近一次有效操作優先；無法判斷先後取較保守的熟悉度；收藏任一筆有就保留）。
       4. 作答紀錄：reviewlog.canonicalizeStored()（舊 ID 保留在 srcSenseId；logId 不變，不會重複計算）。
     （之後 srs.init 由作答紀錄重建排程：同一義項各年度的作答合併成一條排程）
     runLate()：所有模組初始化之後
       5. 測驗結果與錯題筆記、學習計畫、單字本／筆記／標籤：載入時已換成 canonical ID，這裡寫回儲存空間。
       6. 寫入遷移標記與報告（每個步驟的筆數、熟悉度衝突與採用的規則）。
   - 冪等：每一步都只處理仍是舊 ID 的紀錄，重複執行不會改變結果；標記記錄對照版本，對照更新（mapVersion 增加）時才重新遷移。
   - 回復：restoreBackup() 把備份原樣寫回（之後重新整理網頁會依目前的對照重新整合）；downloadBackup() 可下載備份檔。
   ========================================================================== */
import { getDB, getStatus, lsGet, lsSet, LS_PREFIX } from './store.js';
import * as store from './store.js';
import * as reviewlog from './reviewlog.js';
import { canonicalInfo, isCanonicalReady, canonId, isAlias } from './canon.js';
import { SITE } from './site.js';

export const MIGRATION_VERSION = 1;
export const META_MARKER = 'canonicalMigration';
export const META_BACKUP_PREFIX = 'canonicalMigrationBackup:';
export const LS_MARKER = LS_PREFIX + 'canonical.migration.v1';
export const LS_BACKUP = LS_PREFIX + 'canonical.backup.v1';
const SKIP_META = new Set(['safetyBackup']);
const CONFLICT_MAX = 200;

let early = null;      // runEarly 的結果（runLate 使用）
let lastMarker = null;

function req2p(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function txDone(t) { return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('aborted')); }); }

/* ------------------------------ 標記 ------------------------------ */
export async function readMarker() {
  const d = getDB();
  let m = null;
  if (d) { try { const r = await req2p(d.transaction('meta', 'readonly').objectStore('meta').get(META_MARKER)); m = r ? r.value : null; } catch (e) { m = null; } }
  if (!m) m = lsGet(LS_MARKER, null);
  lastMarker = m && typeof m === 'object' ? m : null;
  return lastMarker;
}
async function writeMarker(m) {
  lastMarker = m;
  const d = getDB();
  if (d) { try { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: META_MARKER, value: m, updatedAt: Date.now() }); await txDone(t); } catch (e) { console.error('[canon] marker', e); } }
  /* localStorage 只存精簡版（不含衝突明細），避免占用空間 */
  if (getStatus().ls) lsSet(LS_MARKER, { ...m, report: m.report ? { ...m.report, senses: m.report.senses ? { ...m.report.senses, conflicts: undefined } : undefined } : undefined });
}
export function getMarker() { return lastMarker ? JSON.parse(JSON.stringify(lastMarker)) : null; }

/* ------------------------------ 原始資料讀取與統計 ------------------------------ */
async function rawSnapshot() {
  const d = getDB();
  const idb = {};
  if (d) {
    const names = [...d.objectStoreNames];
    const t = d.transaction(names, 'readonly');
    for (const n of names) {
      const list = await req2p(t.objectStore(n).getAll());
      idb[n] = n === 'meta' ? list.filter(r => r && typeof r.key === 'string' && !SKIP_META.has(r.key) && !r.key.startsWith(META_BACKUP_PREFIX) && r.key !== META_MARKER) : list;
    }
  }
  const ls = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX) && k !== LS_BACKUP && k !== LS_MARKER) ls[k] = localStorage.getItem(k);
    }
  } catch (e) { /* 無法使用 localStorage */ }
  return { idb, ls };
}
const isA = id => typeof id === 'string' && isAlias(id);
const parseJSON = s => { try { return JSON.parse(s); } catch (e) { return null; } };
/* 舊 ID 的紀錄筆數（遷移報告用；只計算，不修改） */
function countAliases(snap) {
  const c = { senseStates: 0, reviewStates: 0, reviewLogs: 0, quizResults: 0, quizNotes: 0, quizLists: 0, studyPlans: 0, wordListItems: 0, notes: 0, tagLinks: 0 };
  const I = snap.idb, L = snap.ls;
  const lsArr = k => { const v = parseJSON(L[LS_PREFIX + k]); return v; };
  const senseIds = new Set();
  (I.senseStates || []).forEach(r => { if (isA(r.id)) senseIds.add(r.id); });
  const lsBackup = lsArr('progressBackup.v1');
  if (lsBackup && lsBackup.s && typeof lsBackup.s === 'object') Object.keys(lsBackup.s).forEach(id => { if (isA(id)) senseIds.add(id); });
  c.senseStates = senseIds.size;
  c.reviewStates = (I.reviewStates || []).filter(r => isA(r.senseId)).length;
  const logIds = new Set();
  (I.reviewLogs || []).forEach(r => { if (r && isA(r.senseId)) logIds.add(r.logId); });
  const lsLogs = lsArr('reviewLogs.v1');
  if (Array.isArray(lsLogs)) lsLogs.forEach(r => { if (r && isA(r.senseId)) logIds.add(r.logId); });
  c.reviewLogs = logIds.size;
  c.quizResults = (I.quizResults || []).filter(r => r && isA(r.senseId)).length;
  (I.meta || []).forEach(r => {
    const v = r.value;
    if (r.key === 'quizNotes' && v && typeof v === 'object') c.quizNotes += Object.keys(v).filter(isA).length;
    if (r.key === 'quizLists' && Array.isArray(v)) v.forEach(l => { if (l && Array.isArray(l.senseIds) && l.senseIds.some(isA)) c.quizLists++; });
    if (r.key === 'mineNotes' && v && typeof v === 'object') c.notes += Object.keys(v).filter(k => k.startsWith('s:') && isA(k.slice(2))).length;
    if (r.key === 'mineTags' && v && v.links && typeof v.links === 'object') c.tagLinks += Object.keys(v.links).filter(k => k.startsWith('s:') && isA(k.slice(2))).length;
  });
  c.studyPlans = (I.studyPlans || []).filter(p => p && Array.isArray(p.senseIds) && p.senseIds.some(isA)).length;
  (I.wordLists || []).forEach(l => { (l && Array.isArray(l.items) ? l.items : []).forEach(it => { if (it && it.k === 's' && isA(it.id)) c.wordListItems++; }); });
  return c;
}

/* ------------------------------ 備份與回復 ------------------------------ */
async function readBackup(mapVersion) {
  const d = getDB();
  if (d) {
    try { const r = await req2p(d.transaction('meta', 'readonly').objectStore('meta').get(META_BACKUP_PREFIX + mapVersion)); if (r && r.value) return r.value; } catch (e) { /* noop */ }
  }
  const v = lsGet(LS_BACKUP, null);
  return v && v.mapVersion === mapVersion ? v : null;
}
async function saveBackup(snap, info) {
  const value = { format: 'gsat-vocabulary-lab/canonical-migration-backup', v: 1, at: Date.now(), siteVersion: SITE.version, mapVersion: info.mapVersion, mapHash: info.mapHash, idb: snap.idb, ls: snap.ls };
  const d = getDB();
  if (d) {
    try { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: META_BACKUP_PREFIX + info.mapVersion, value, updatedAt: value.at }); await txDone(t); return { where: 'idb', at: value.at }; }
    catch (e) { console.error('[canon] backup idb', e); }
  }
  if (getStatus().ls && lsSet(LS_BACKUP, value)) return { where: 'ls', at: value.at };
  return { where: 'failed', at: null };
}
export async function backupInfo() {
  const m = lastMarker || await readMarker();
  const v = m && m.mapVersion ? m.mapVersion : (canonicalInfo() || {}).mapVersion;
  if (!v) return null;
  const b = await readBackup(v);
  if (!b) return null;
  const n = Object.values(b.idb || {}).reduce((s, l) => s + l.length, 0);
  return { at: b.at, siteVersion: b.siteVersion, mapVersion: b.mapVersion, records: n, lsKeys: Object.keys(b.ls || {}).length };
}
/* 下載整合前的原始資料（JSON；與一般備份檔不同，是儲存空間的原樣複本，供回復與查核） */
export async function backupBlob() {
  const m = lastMarker || await readMarker();
  const v = m && m.mapVersion ? m.mapVersion : (canonicalInfo() || {}).mapVersion;
  const b = v ? await readBackup(v) : null;
  return b ? JSON.stringify(b) : null;
}
/*
  回復：把備份中的 IndexedDB 資料表與 localStorage 原樣寫回，並清除遷移標記。
  之後請重新整理網頁：網站會依目前的對照重新整合（可用於對照版本更新後重新遷移，或遷移中斷時重來）。
*/
export async function restoreBackup() {
  const m = lastMarker || await readMarker();
  const v = m && m.mapVersion ? m.mapVersion : (canonicalInfo() || {}).mapVersion;
  const b = v ? await readBackup(v) : null;
  if (!b) return { ok: false, error: '沒有整合前的備份。' };
  const d = getDB();
  if (d && b.idb) {
    const names = Object.keys(b.idb).filter(n => d.objectStoreNames.contains(n));
    const t = d.transaction(names, 'readwrite');
    names.forEach(n => {
      const st = t.objectStore(n);
      if (n === 'meta') {
        /* meta 只寫回備份中的鍵，並移除遷移標記；匯入前安全備份與整合前備份本身保留 */
        b.idb.meta.forEach(r => st.put(r));
        st.delete(META_MARKER);
      } else {
        st.clear();
        b.idb[n].forEach(r => st.put(r));
      }
    });
    await txDone(t);
  }
  try {
    Object.keys(b.ls || {}).forEach(k => localStorage.setItem(k, b.ls[k]));
    localStorage.removeItem(LS_MARKER);
  } catch (e) { return { ok: false, error: 'localStorage 寫入失敗。' }; }
  lastMarker = null;
  return { ok: true, at: b.at };
}
export async function clearBackups() {
  const d = getDB();
  if (d) {
    try {
      const t = d.transaction('meta', 'readwrite');
      const st = t.objectStore('meta');
      const keys = await req2p(st.getAllKeys());
      keys.filter(k => typeof k === 'string' && (k.startsWith(META_BACKUP_PREFIX) || k === META_MARKER)).forEach(k => st.delete(k));
      await txDone(t);
    } catch (e) { /* noop */ }
  }
  try { localStorage.removeItem(LS_BACKUP); localStorage.removeItem(LS_MARKER); } catch (e) { /* noop */ }
  lastMarker = null;
}

/* ------------------------------ 遷移 ------------------------------ */
/* 每個原始字義最後一次作答（單字卡／智慧複習）的時間：判斷「最近一次有效操作」用 */
function lastActByRaw(logs) {
  const m = new Map();
  (logs || []).forEach(r => {
    if (!r || typeof r !== 'object') return;
    const id = typeof r.srcSenseId === 'string' ? r.srcSenseId : r.senseId;
    const at = Number(r.at);
    if (typeof id !== 'string' || !Number.isFinite(at)) return;
    if (!m.has(id) || at > m.get(id)) m.set(id, at);
  });
  return m;
}
function summarizeAbsorb(r) {
  const rules = {};
  r.conflicts.forEach(c => { rules[c.rule] = (rules[c.rule] || 0) + 1; });
  /* v8.8.0：複合欄位的舊紀錄（熟悉度不併入任何用法，原紀錄另外保留） */
  const legacy = (r.legacy || []).map(x => ({ id: x.id, level: x.level, fav: x.fav, unit: x.unit, covers: x.covers }));
  return { aliasRecords: r.aliases, units: r.groups, conflicts: r.conflicts.slice(0, CONFLICT_MAX), conflictCount: r.conflicts.length, rules, legacy, legacyCount: legacy.length };
}

export async function runEarly() {
  early = null;
  const info = canonicalInfo();
  if (!isCanonicalReady() || !info) return { skipped: 'no-map' };
  const t0 = Date.now();
  const marker = await readMarker();
  const full = !marker || marker.state !== 'done' || marker.mapHash !== info.mapHash || (marker.version || 0) < MIGRATION_VERSION;
  const rawLogs = await reviewlog.rawAll();
  const actAt = lastActByRaw(rawLogs);
  if (!full) {
    /* 零星整理：舊版分頁或匯入舊備份留下的舊 ID（沒有就不寫入） */
    const strayLogs = rawLogs.some(r => r && isA(r.senseId));
    const ab = await store.absorbAliases(actAt);
    const lg = strayLogs ? await reviewlog.canonicalizeStored() : 0;
    early = { full: false, info, t0, sweep: { senses: ab.aliases, logs: lg, conflicts: ab.conflicts.length, legacy: (ab.legacy || []).length } };
    return early;
  }
  const snap = await rawSnapshot();
  const before = countAliases(snap);
  const prev = await readBackup(info.mapVersion);
  /* 沒有任何舊 ID 紀錄（新使用者、或學過的義項都不是重複義項）時資料不會改變，不需要備份 */
  const total = Object.values(before).reduce((a, n) => a + (Number(n) || 0), 0);
  const backup = prev ? { where: 'kept', at: prev.at } : total ? await saveBackup(snap, info) : { where: 'none', at: null };
  const ab = await store.absorbAliases(actAt);
  let logs = 0, logError = null;
  try { logs = await reviewlog.canonicalizeStored(); } catch (e) { logError = String(e && e.message || e); }
  early = { full: true, info, t0, before, backup, senses: summarizeAbsorb(ab), logs, logError, prevMarker: marker || null };
  return early;
}

/* modules：{ qstore, planner, mine, srs }（各模組的 persistCanonical／狀態查詢；未就緒的模組略過） */
export async function runLate(modules = {}) {
  const e = early;
  if (!e) return null;
  if (!e.full) {
    if (e.sweep && (e.sweep.senses || e.sweep.logs) && lastMarker) {
      const m = { ...lastMarker, sweeps: (lastMarker.sweeps || 0) + 1, lastSweepAt: Date.now(), lastSweep: e.sweep };
      await writeMarker(m);
    }
    return lastMarker;
  }
  const step = async (name, fn) => { try { return await fn(); } catch (err) { console.error('[canon]', name, err); return { error: String(err && err.message || err) }; } };
  const { qstore, planner, mine, srs } = modules;
  const B = e.before;
  /* 只有該模組確實有舊 ID 紀錄時才寫回（各模組載入時已在記憶體中改用 canonical ID）；新使用者不會因此多出任何儲存鍵 */
  const quiz = !(B.quizResults || B.quizNotes || B.quizLists) ? { none: true }
    : qstore && qstore.isReady && qstore.isReady() ? await step('quiz', async () => { await qstore.persistCanonical(); return { results: B.quizResults, notes: B.quizNotes, lists: B.quizLists }; }) : { skipped: true };
  const plans = !B.studyPlans ? { none: true }
    : planner && planner.persistCanonical && (!planner.isReady || planner.isReady()) ? await step('plans', async () => { await planner.persistCanonical(); return { plans: B.studyPlans }; }) : { skipped: true };
  const mineR = !(B.wordListItems || B.notes || B.tagLinks) ? { none: true }
    : mine && mine.isReady && mine.isReady() ? await step('mine', async () => { await mine.persistCanonical(); return { wordListItems: B.wordListItems, notes: B.notes, tagLinks: B.tagLinks }; }) : { skipped: true };
  const srsR = srs && srs.isReady && srs.isReady() ? { aliasStates: e.before.reviewStates, states: srs.allStates ? srs.allStates().length : null } : { skipped: true };
  const report = {
    before: e.before,
    senses: e.senses,
    reviewLogs: { alias: e.before.reviewLogs, rewritten: e.logs, error: e.logError },
    srs: srsR, quiz, plans, mine: mineR,
    backup: e.backup,
    durationMs: Date.now() - e.t0,
  };
  const marker = {
    version: MIGRATION_VERSION, state: 'done', at: Date.now(), siteVersion: SITE.version,
    mapVersion: e.info.mapVersion, mapHash: e.info.mapHash,
    previous: e.prevMarker ? { mapVersion: e.prevMarker.mapVersion, mapHash: e.prevMarker.mapHash, at: e.prevMarker.at } : null,
    report,
  };
  await writeMarker(marker);
  early = { ...e, done: true };
  return marker;
}

/* 設定頁顯示用的摘要文字 */
export function summaryText() {
  const m = lastMarker;
  const info = canonicalInfo();
  if (!info) return '尚未載入義項對照';
  if (!m || m.state !== 'done') return '尚未整合';
  const r = m.report || {};
  const s = r.senses || {};
  const n = (r.before && r.before.senseStates) || 0;
  const parts = [`已完成（對照第 ${m.mapVersion} 版）`];
  if (n || s.aliasRecords) parts.push(`合併 ${s.aliasRecords || n} 筆舊字義紀錄`);
  else parts.push('沒有需要合併的紀錄');
  if (s.conflictCount) parts.push(`${s.conflictCount} 個義項的熟悉度不同，已依規則取用`);
  if (s.legacyCount) parts.push(`${s.legacyCount} 筆複合字義的舊熟悉度已原樣保留（拆出來的用法請重新評定）`);
  if (r.reviewLogs && r.reviewLogs.rewritten) parts.push(`作答紀錄 ${r.reviewLogs.rewritten} 筆改用整合後的 ID`);
  return parts.join('，');
}
export { canonId };
