/* ==========================================================================
   學習紀錄儲存層
   - 主要儲存：IndexedDB（資料庫 gsat-vocabulary-lab）
   - 備援儲存：localStorage（gsatVocabLab.progressBackup.v1，精簡快照）
   - 兩邊皆以 updatedAt（毫秒）判斷新舊；啟動時自動對齊，任一邊遺失都可從另一邊還原。
   - 熟悉度與收藏以「字義」為單位記錄；詞條另有自己的收藏狀態。詞條熟悉度一律由字義計算（見 progress.js）。
   - 單純瀏覽不會寫入任何熟悉度；只有學生主動標記才會改變紀錄。
   - 所有名稱皆加上本專案前綴，避免與同網域其他網站衝突。
   ========================================================================== */
import { isValidLevel } from './levels.js';
import { canonId, isAlias, pickLevel, isCanonicalReady, isCompoundSource, compoundInfo } from './canon.js';

export const DB_NAME = 'gsat-vocabulary-lab';
export const DB_VERSION = 1;
export const STORE_ENTRY = 'entryStates';
export const STORE_SENSE = 'senseStates';
/* 預留給後續階段（Phase 2 只建立、不寫入）：間隔複習、單字卡／複習紀錄、測驗、學習計畫、自訂單字本 */
export const RESERVED_STORES = [
  { name: 'reviewStates', options: { keyPath: 'senseId' }, indexes: [['due', 'due']] },
  { name: 'reviewLogs', options: { keyPath: 'logId', autoIncrement: true }, indexes: [['senseId', 'senseId'], ['at', 'at']] },
  { name: 'quizResults', options: { keyPath: 'resultId', autoIncrement: true }, indexes: [['at', 'at']] },
  { name: 'studyPlans', options: { keyPath: 'id' }, indexes: [] },
  { name: 'wordLists', options: { keyPath: 'id' }, indexes: [] },
  { name: 'meta', options: { keyPath: 'key' }, indexes: [] },
];
export const LS_PREFIX = 'gsatVocabLab.';
export const LS_BACKUP = LS_PREFIX + 'progressBackup.v1';
/* v8.6.0：舊版複合欄位（例：feature 的「n. 特徵；vt. 以…為特色」）的原紀錄。只在確實有這類紀錄時才寫入；
   IndexedDB meta canonicalLegacy 為主，無法使用 IndexedDB 時才寫 localStorage。 */
export const META_LEGACY = 'canonicalLegacy';
export const LS_LEGACY = LS_PREFIX + 'canonical.legacy.v1';
export const LS_SETTINGS = LS_PREFIX + 'settings.v1';
export const LS_UI = LS_PREFIX + 'ui.v1';
export const LS_LASTVIEW = LS_PREFIX + 'lastView.v1';
export const EXPORT_FORMAT = 'gsat-vocabulary-lab/progress';
export const EXPORT_FORMAT_VERSION = 6; // Phase 8：新增 mine（自訂單字本、筆記、標籤）、prefs（語音偏好）、integrity（SHA-256 檢查碼）；Phase 4：新增 srs（智慧複習排程）欄位；Phase 5：新增 quiz（自我測驗、錯題本）欄位；Phase 6：新增 planner（學習計畫）欄位；Phase 7：新增 analytics（每日熟悉度紀錄）欄位；可匯入 1～6 版
const SENSE_ID_RE = /^R\d{3}-\d{4}-(O|X\d+)$/; // Phase 1 字義 ID，例：R111-0001-O、R111-0001-X2
// v8.2.4：「模擬測驗補充字彙」字義 ID（SUP0001-1）也可收藏、標記熟悉度並隨備份匯出匯入（備份格式 v6 不變）
const SUP_SENSE_ID_RE = /^SUP\d{4}-\d{1,2}$/;
const SNAPSHOT_VERSION = 2;
const CHANNEL = 'gsat-vocabulary-lab';

const entries = new Map(); // entryId -> { id, fav, favAt, updatedAt }
const senses = new Map();  // senseId -> { id, entryId, level, fav, favAt, firstStudiedAt, lastStudiedAt, updatedAt }
const listeners = new Set();
const undoStack = [];
const UNDO_MAX = 50;

let db = null;
let channel = null;
const status = {
  idb: false, ls: false, saving: false, error: null, lastSavedAt: null, restoredFromBackup: 0,
};

/* ---------------------------- localStorage 工具 ---------------------------- */
function lsAvailable() {
  try { const k = LS_PREFIX + '__test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; }
  catch (e) { return false; }
}
export function lsGet(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); }
  catch (e) { return fallback; }
}
export function lsSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { return false; }
}

/* ------------------------------ IndexedDB 工具 ----------------------------- */
function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('indexedDB not supported')); return; }
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      // 只新增、不刪除：日後版本升級也必須保留既有 store 與學生紀錄
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE_ENTRY)) d.createObjectStore(STORE_ENTRY, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(STORE_SENSE)) {
        const s = d.createObjectStore(STORE_SENSE, { keyPath: 'id' });
        s.createIndex('entryId', 'entryId', { unique: false });
      }
      RESERVED_STORES.forEach(def => {
        if (d.objectStoreNames.contains(def.name)) return;
        const st = d.createObjectStore(def.name, def.options);
        def.indexes.forEach(([n, k]) => st.createIndex(n, k, { unique: false }));
      });
    };
    req.onsuccess = () => {
      const d = req.result;
      d.onversionchange = () => { d.close(); db = null; status.idb = false; };
      resolve(d);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('indexedDB blocked'));
  });
}
function idbGetAll(storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
function idbWrite(entryRecs, senseRecs, clearFirst, senseDels = []) {
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction([STORE_ENTRY, STORE_SENSE], 'readwrite'); } catch (e) { reject(e); return; }
    try {
      const es = tx.objectStore(STORE_ENTRY);
      const ss = tx.objectStore(STORE_SENSE);
      if (clearFirst) { es.clear(); ss.clear(); }
      entryRecs.forEach(r => es.put(r));
      senseRecs.forEach(r => ss.put(r));
      senseDels.forEach(id => ss.delete(id)); // v8.3.0：已併入 canonical 學習單位的舊字義紀錄
    } catch (e) {
      /* Phase 8.1：同步錯誤（例如資料無法複製）時中止整筆交易，避免「已清除、未寫入」只完成一半 */
      try { tx.abort(); } catch (e2) { /* noop */ }
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
  });
}

/* --------------------------------- 正規化 --------------------------------- */
const num = v => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
function cleanEntry(r) {
  if (!r || typeof r.id !== 'string' || !r.id) return null;
  return { id: r.id, fav: !!r.fav, favAt: num(r.favAt), updatedAt: num(r.updatedAt) || 0 };
}
function cleanSense(r) {
  if (!r || typeof r.id !== 'string' || !r.id) return null;
  const level = isValidLevel(r.level) ? r.level : 0;
  return {
    id: r.id,
    entryId: typeof r.entryId === 'string' ? r.entryId : '',
    level,
    fav: !!r.fav,
    favAt: num(r.favAt),
    firstStudiedAt: level > 0 ? num(r.firstStudiedAt) : null,
    lastStudiedAt: level > 0 ? num(r.lastStudiedAt) : null,
    updatedAt: num(r.updatedAt) || 0,
  };
}
const defaultEntry = id => ({ id, fav: false, favAt: null, updatedAt: 0 });
const defaultSense = (id, entryId) => ({ id, entryId: entryId || '', level: 0, fav: false, favAt: null, firstStudiedAt: null, lastStudiedAt: null, updatedAt: 0 });

/* ------------------------------ localStorage 快照 -------------------------- */
function snapshot() {
  const e = {}, s = {};
  entries.forEach(r => { e[r.id] = [r.fav ? 1 : 0, r.favAt, r.updatedAt]; });
  senses.forEach(r => { s[r.id] = [r.level, r.fav ? 1 : 0, r.firstStudiedAt, r.lastStudiedAt, r.updatedAt, r.entryId, r.favAt]; });
  return { v: SNAPSHOT_VERSION, savedAt: Date.now(), e, s };
}
function readSnapshot() {
  const snap = lsGet(LS_BACKUP, null);
  const out = { entries: [], senses: [] };
  if (!snap || typeof snap !== 'object') return out;
  if (snap.v === SNAPSHOT_VERSION) {
    Object.keys(snap.e || {}).forEach(id => {
      const a = snap.e[id];
      const r = cleanEntry({ id, fav: a[0] === 1, favAt: a[1], updatedAt: a[2] });
      if (r) out.entries.push(r);
    });
    Object.keys(snap.s || {}).forEach(id => {
      const a = snap.s[id];
      const r = cleanSense({ id, level: a[0], fav: a[1] === 1, firstStudiedAt: a[2], lastStudiedAt: a[3], updatedAt: a[4], entryId: a[5], favAt: a[6] });
      if (r) out.senses.push(r);
    });
  } else if (snap.v === 1) {
    // 相容早期開發版快照：e = [level, fav, updatedAt]、s = [level, updatedAt, entryId]
    Object.keys(snap.e || {}).forEach(id => {
      const a = snap.e[id];
      const r = cleanEntry({ id, fav: a[1] === 1, updatedAt: a[2] });
      if (r) out.entries.push(r);
    });
    Object.keys(snap.s || {}).forEach(id => {
      const a = snap.s[id];
      const r = cleanSense({ id, level: a[0], updatedAt: a[1], entryId: a[2], firstStudiedAt: a[1], lastStudiedAt: a[1] });
      if (r) out.senses.push(r);
    });
  }
  return out;
}
let lsTimer = null;
function scheduleSnapshot() {
  if (!status.ls) return;
  clearTimeout(lsTimer);
  lsTimer = setTimeout(writeSnapshotNow, 250);
}
function writeSnapshotNow() {
  clearTimeout(lsTimer);
  lsTimer = null;
  if (!status.ls) return true;
  const ok = lsSet(LS_BACKUP, snapshot());
  if (!ok) status.error = 'localStorage 空間不足，備援快照未更新。';
  else if (!status.idb) { status.lastSavedAt = Date.now(); notify({ type: 'saved' }); broadcast(); }
  return ok;
}

/* --------------------------------- 寫入佇列 -------------------------------- */
const pendingE = new Map();
const pendingS = new Map();
let flushScheduled = false;
let saveWaiters = []; // v8.2.3：whenSaved() 的等待者，由下一次 flushIDB() 完成時通知
function queue(eRecs, sRecs) {
  eRecs.forEach(r => pendingE.set(r.id, r));
  sRecs.forEach(r => pendingS.set(r.id, r));
  scheduleSnapshot();
  if (!status.idb || flushScheduled) return;
  flushScheduled = true;
  status.saving = true;
  setTimeout(flushIDB, 0);
}
async function flushIDB() {
  flushScheduled = false;
  /* v8.2.3：這一批寫入完成（或失敗）時通知 whenSaved() 的等待者 */
  const waiters = saveWaiters;
  saveWaiters = [];
  const done = ok => waiters.forEach(fn => { try { fn(ok); } catch (e) { /* noop */ } });
  if (!db) { status.saving = false; done(writeSnapshotNow()); return; }
  const es = [...pendingE.values()];
  const ss = [...pendingS.values()];
  pendingE.clear(); pendingS.clear();
  if (!es.length && !ss.length) { status.saving = false; done(true); return; }
  try {
    await idbWrite(es, ss, false);
    status.saving = false;
    status.error = null;
    status.lastSavedAt = Date.now();
    notify({ type: 'saved' });
    broadcast();
    done(true);
  } catch (err) {
    status.saving = false;
    status.error = 'IndexedDB 寫入失敗，已改由 localStorage 備援保存。';
    const lsOk = writeSnapshotNow();
    notify({ type: 'error', error: err });
    done(!!(lsOk && status.ls));
  }
}

/*
  v8.2.3：等待目前已排入佇列的修改寫入完成。
  回傳 Promise<boolean>：true＝已寫入 IndexedDB（或 IndexedDB 失敗但 localStorage 備援快照成功）；false＝兩邊都沒有寫入。
  只等待呼叫之前已排入的修改；不會改變寫入流程本身。
*/
export function whenSaved() {
  return new Promise(resolve => {
    if (!status.idb) { resolve(status.ls ? writeSnapshotNow() : false); return; }
    if (!flushScheduled && !pendingE.size && !pendingS.size) { resolve(true); return; }
    saveWaiters.push(resolve);
    if (!flushScheduled) { flushScheduled = true; status.saving = true; setTimeout(flushIDB, 0); }
  });
}

/* ------------------------------ 跨分頁同步 ------------------------------ */
const tabId = Math.random().toString(36).slice(2);
function broadcast() {
  try { if (channel) channel.postMessage({ type: 'changed', from: tabId }); } catch (e) { /* noop */ }
}
async function reloadAll() {
  const fresh = await loadSources();
  entries.clear(); senses.clear();
  mergeInto(fresh.idb, fresh.ls);
  /* v8.3.0：其他分頁（例如尚未更新的舊版）寫入的舊字義 ID，立即併入 canonical 學習單位 */
  if (isCanonicalReady()) { try { await absorbAliases(); } catch (e) { /* 下次啟動再整理 */ } }
  notify({ type: 'external' });
}

/* ---------------------------------- 初始化 --------------------------------- */
async function loadSources() {
  const ls = status.ls ? readSnapshot() : { entries: [], senses: [] };
  const idb = { entries: [], senses: [] };
  if (db) {
    try {
      idb.entries = (await idbGetAll(STORE_ENTRY)).map(cleanEntry).filter(Boolean);
      idb.senses = (await idbGetAll(STORE_SENSE)).map(cleanSense).filter(Boolean);
    } catch (e) { /* 讀取失敗時僅用快照 */ }
  }
  return { idb, ls };
}
function mergeInto(fromIDB, fromLS) {
  fromIDB.entries.forEach(r => entries.set(r.id, r));
  fromIDB.senses.forEach(r => senses.set(r.id, r));
  const toE = [], toS = [];
  fromLS.entries.forEach(r => { const c = entries.get(r.id); if (!c || r.updatedAt > c.updatedAt) { entries.set(r.id, r); toE.push(r); } });
  fromLS.senses.forEach(r => { const c = senses.get(r.id); if (!c || r.updatedAt > c.updatedAt) { senses.set(r.id, r); toS.push(r); } });
  return { toE, toS, lsStale: fromIDB.entries.length + fromIDB.senses.length !== fromLS.entries.length + fromLS.senses.length };
}

export async function init() {
  status.ls = lsAvailable();
  try { db = await openDB(); status.idb = true; } catch (err) { db = null; status.idb = false; }
  const src = await loadSources();
  const { toE, toS, lsStale } = mergeInto(src.idb, src.ls);
  if (status.idb && (toE.length || toS.length)) {
    status.restoredFromBackup = toE.length + toS.length;
    try { await idbWrite(toE, toS, false); } catch (e) { /* 仍保留在記憶體與 localStorage */ }
  }
  if (lsStale || toE.length || toS.length) writeSnapshotNow();

  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* noop */ }
  const flushNow = () => { if (lsTimer) writeSnapshotNow(); };
  window.addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = ev => { if (ev.data && ev.data.from !== tabId) reloadAll(); };
    }
  } catch (e) { channel = null; }
  window.addEventListener('storage', ev => { if (ev.key === LS_BACKUP && !channel) reloadAll(); });

  if (entries.size || senses.size) status.lastSavedAt = status.lastSavedAt || Date.now();
  try { await loadLegacy(); } catch (e) { legacy = new Map(); }
  return getStatus();
}

/* ------------------------- v8.6.0：複合欄位的原紀錄 ------------------------- */
let legacy = new Map(); // 原始字義 ID → { rec（原樣的字義紀錄）, savedAt, unit, covers }
function metaReq(mode, fn) {
  return new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction('meta', mode); } catch (e) { reject(e); return; }
    const r = fn(t.objectStore('meta'));
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
  });
}
async function loadLegacy() {
  let v = null;
  if (db) { try { const r = await metaReq('readonly', st => st.get(META_LEGACY)); v = r ? r.value : null; } catch (e) { v = null; } }
  if (!v && status.ls) v = lsGet(LS_LEGACY, null);
  legacy = new Map();
  if (v && v.items && typeof v.items === 'object') {
    Object.keys(v.items).forEach(id => { const x = v.items[id]; const rec = cleanSense(x && x.rec); if (rec) legacy.set(id, { rec, savedAt: num(x.savedAt), unit: x.unit || null, covers: Array.isArray(x.covers) ? x.covers.slice() : [] }); });
  }
}
async function saveLegacy() {
  const value = { v: 1, note: '舊版複合欄位的字義紀錄（原樣保留；熟悉度無法明確歸屬到拆出來的用法，不併入任何用法）', items: Object.fromEntries(legacy) };
  if (db) {
    try { await metaReq('readwrite', st => st.put({ key: META_LEGACY, value, updatedAt: Date.now() })); return true; }
    catch (e) { /* 改存 localStorage */ }
  }
  return status.ls ? lsSet(LS_LEGACY, value) : false;
}
/* 複合欄位的原紀錄（沒有時回傳 null） */
export function legacyRecs(id) { const x = legacy.get(id); return x ? { ...x.rec } : null; }
export function legacyAll() { return [...legacy.entries()].map(([id, x]) => ({ id, rec: { ...x.rec }, savedAt: x.savedAt, unit: x.unit, covers: x.covers.slice() })); }

export function getStatus() { return { ...status }; }
/* Phase 3：供作答紀錄（reviewLogs）與單字卡進度（meta）共用同一個 IndexedDB 連線；無法使用時回傳 null */
export function getDB() { return db; }
export async function listStores() {
  return db ? [...db.objectStoreNames] : [];
}

/* ---------------------------------- 讀取 ---------------------------------- */
export function getEntryRec(id) { return entries.get(id) || defaultEntry(id); }
export function isEntryFav(id) { const r = entries.get(id); return r ? r.fav : false; }
/* v8.3.0：字義紀錄一律以 canonical ID 讀寫；傳入舊字義 ID（alias）時自動對應到同一個學習單位 */
export function getSenseRec(id) { const c = canonId(id); return senses.get(c) || defaultSense(c); }
export function getSenseLevel(id) { const r = senses.get(canonId(id)); return r ? r.level : 0; }
export function isSenseFav(id) { const r = senses.get(canonId(id)); return r ? r.fav : false; }
export function allEntryRecs() { return [...entries.values()]; }
export function allSenseRecs() { return [...senses.values()].filter(r => !isAlias(r.id)); }

/*
  v8.3.0：合併同一個學習單位的多筆字義紀錄（遷移、匯入舊備份、其他分頁的舊版紀錄都用這個規則）。
  - 熟悉度：最近一次有效的使用者操作優先（lastStudiedAt 與作答紀錄時間 actAt 取較晚者）；無法判斷先後時取較低者（canon.js pickLevel）。
  - 收藏：任一筆有收藏就保留收藏（favAt 取最早），不會因合併而失去收藏。
  - 第一次學習取最早、最近學習取最晚；updatedAt 取最晚（之後的匯入、跨分頁同步仍以新紀錄為準）。
  回傳 { rec, rule }。
*/
export function mergeSenseRecs(cid, recs, actAt = null) {
  const list = recs.filter(Boolean).map(cleanSense).filter(Boolean);
  const at = r => {
    const a = r.level > 0 && Number.isFinite(r.lastStudiedAt) ? r.lastStudiedAt : 0;
    const b = actAt && Number.isFinite(actAt.get(r.id)) ? actAt.get(r.id) : 0;
    return Math.max(a, b) || null;
  };
  const lv = pickLevel(list.map(r => ({ level: r.level, at: at(r) })));
  const favs = list.filter(r => r.fav);
  const favAts = favs.map(r => r.favAt).filter(Number.isFinite);
  const firsts = list.filter(r => r.level > 0).map(r => r.firstStudiedAt).filter(Number.isFinite);
  const lasts = list.filter(r => r.level > 0).map(r => r.lastStudiedAt).filter(Number.isFinite);
  const rec = {
    id: cid,
    entryId: (list.find(r => r.id === cid && r.entryId) || list.find(r => r.entryId) || {}).entryId || '',
    level: lv.level,
    fav: favs.length > 0,
    favAt: favs.length ? (favAts.length ? Math.min(...favAts) : null) : null,
    firstStudiedAt: lv.level > 0 ? (firsts.length ? Math.min(...firsts) : (lv.at || null)) : null,
    lastStudiedAt: lv.level > 0 ? (lasts.length ? Math.max(...lasts) : (lv.at || null)) : null,
    updatedAt: Math.max(0, ...list.map(r => r.updatedAt || 0)),
  };
  return { rec, rule: lv.rule };
}

/*
  v8.3.0：把記憶體中的舊字義紀錄（alias）併入 canonical 學習單位，並寫回 IndexedDB（刪除舊紀錄）與 localStorage 快照。
  actAt：Map<senseId, 最後一次作答紀錄時間>（遷移時由作答紀錄計算，用來判斷「最近一次有效操作」）。
  回傳 { aliases, groups, conflicts:[{ id, members, levels, level, rule }], puts, dels }；重複執行沒有 alias 時不做任何事（冪等）。
*/
/*
  v8.6.0：舊版的複合欄位（一個欄位寫了兩個以上詞性或用法，例：feature「n. 特徵；vt. 以…為特色」）
  - 熟悉度只有一個狀態，無法明確歸屬到拆出來的用法 → 不併入任何用法（拆出來的用法沒有其他明確紀錄時維持「尚未學習」），
    原紀錄原樣保留在 legacy（IndexedDB meta canonicalLegacy），字庫畫面在尚未評定的相關用法提示學生重新評定。
  - 收藏是書籤：沿用既有規則（任一筆有收藏就保留），跟著原本的 ID 對照到例句所屬的用法。
*/
/* v8.6.0：把複合欄位的原紀錄原樣存進 legacy（同一個 ID 只保留較新的一筆）；回傳 [{ id, level, fav, unit, covers, kept }] */
async function stashCompound(rows) {
  try { await loadLegacy(); } catch (e) { /* 沿用記憶體中的紀錄 */ }
  let changed = false;
  const out = [];
  rows.forEach(r => {
    if (!(r.level > 0 || r.fav || r.firstStudiedAt)) return;
    const info = compoundInfo(r.id) || { unit: canonId(r.id), covers: [] };
    const prev = legacy.get(r.id);
    if (!prev || (r.updatedAt || 0) > (prev.rec.updatedAt || 0)) { legacy.set(r.id, { rec: { ...r }, savedAt: Date.now(), unit: info.unit, covers: info.covers }); changed = true; }
    out.push({ id: r.id, level: r.level, fav: r.fav, unit: info.unit, covers: info.covers, kept: true });
  });
  if (changed) { try { await saveLegacy(); } catch (e) { /* 原紀錄仍在整合前備份或匯入檔中 */ } }
  return out;
}
export async function absorbAliases(actAt = null) {
  const byCanon = new Map();
  const compoundRows = [];
  senses.forEach(r => {
    if (!isAlias(r.id)) return;
    if (isCompoundSource(r.id)) { compoundRows.push(r); return; }
    const c = canonId(r.id); if (!byCanon.has(c)) byCanon.set(c, []); byCanon.get(c).push(r);
  });
  const out = { aliases: 0, groups: byCanon.size, conflicts: [], puts: [], dels: [], legacy: [] };
  if (!byCanon.size && !compoundRows.length) return out;
  byCanon.forEach((als, cid) => {
    const cur = senses.get(cid) || null;
    const recs = cur ? [cur, ...als] : als;
    const { rec, rule } = mergeSenseRecs(cid, recs, actAt);
    const studied = recs.filter(r => r.level > 0);
    if (studied.length > 1 && new Set(studied.map(r => r.level)).size > 1) {
      out.conflicts.push({ id: cid, members: recs.map(r => r.id), levels: recs.map(r => r.level), level: rec.level, rule });
    }
    als.forEach(r => { senses.delete(r.id); out.dels.push(r.id); out.aliases++; });
    senses.set(cid, rec);
    out.puts.push(rec);
  });
  if (compoundRows.length) {
    out.legacy = await stashCompound(compoundRows);
    compoundRows.forEach(r => {
      if (r.fav) {
        const tid = canonId(r.id);
        const cur = senses.get(tid);
        const rec = cur ? { ...cur } : defaultSense(tid, r.entryId);
        rec.fav = true;
        rec.favAt = Number.isFinite(rec.favAt) && rec.favAt ? (Number.isFinite(r.favAt) ? Math.min(rec.favAt, r.favAt) : rec.favAt) : (Number.isFinite(r.favAt) ? r.favAt : null);
        rec.updatedAt = Math.max(rec.updatedAt || 0, r.updatedAt || 0);
        if (!cur || !cur.fav) { senses.set(tid, rec); const i = out.puts.findIndex(x => x.id === tid); if (i >= 0) out.puts[i] = rec; else out.puts.push(rec); }
      }
      senses.delete(r.id); out.dels.push(r.id); out.aliases++;
    });
  }
  if (db) {
    try { await idbWrite([], out.puts, false, out.dels); }
    catch (e) { status.error = 'IndexedDB 寫入失敗，已改由 localStorage 備援保存。'; }
  }
  writeSnapshotNow();
  broadcast();
  return out;
}

/* ---------------------------------- 寫入 ---------------------------------- */
function stamp() {
  const now = Date.now();
  stamp.last = now > (stamp.last || 0) ? now : stamp.last + 1;
  return stamp.last;
}

/*
  所有修改都經過 change()：
  ops = [{ kind:'sense', id, entryId, level?, fav? }, { kind:'entry', id, fav? }]
  會記錄修改前狀態供「復原」，並自動寫入 IndexedDB 與 localStorage。
*/
function applyOps(ops) {
  const t = stamp();
  const before = [];
  const eOut = [], sOut = [];
  const touchedEntries = new Set();
  ops.forEach(op => {
    if (op.kind === 'entry') {
      const cur = entries.get(op.id);
      const base = cur || defaultEntry(op.id);
      if (op.fav === undefined || base.fav === !!op.fav) return;
      before.push({ kind: 'entry', rec: { ...base } });
      const rec = { ...base, fav: !!op.fav, favAt: op.fav ? t : null, updatedAt: t };
      entries.set(op.id, rec); eOut.push(rec); touchedEntries.add(op.id);
    } else {
      op = { ...op, id: canonId(op.id) }; // v8.3.0：舊字義 ID 一律寫到 canonical 學習單位
      const cur = senses.get(op.id);
      const base = cur || defaultSense(op.id, op.entryId);
      const rec = { ...base, entryId: op.entryId || base.entryId };
      let changed = false;
      if (op.level !== undefined && isValidLevel(op.level) && op.level !== base.level) {
        rec.level = op.level;
        if (op.level > 0) { rec.firstStudiedAt = base.firstStudiedAt || t; rec.lastStudiedAt = t; }
        else { rec.firstStudiedAt = null; rec.lastStudiedAt = null; } // 取消標記＝回到尚未學習
        changed = true;
      }
      if (op.fav !== undefined && !!op.fav !== base.fav) { rec.fav = !!op.fav; rec.favAt = op.fav ? t : null; changed = true; }
      if (!changed) return;
      before.push({ kind: 'sense', rec: { ...base, entryId: rec.entryId } });
      rec.updatedAt = t;
      senses.set(op.id, rec); sOut.push(rec); touchedEntries.add(rec.entryId);
    }
  });
  return { t, before, eOut, sOut, touchedEntries };
}

export function change(ops, label, opts = {}) {
  const { t, before, eOut, sOut, touchedEntries } = applyOps(ops);
  if (!eOut.length && !sOut.length) return 0;
  queue(eOut, sOut);
  if (!opts.noUndo && label) {
    undoStack.push({ label, before, at: t });
    if (undoStack.length > UNDO_MAX) undoStack.shift();
  }
  notify({ type: 'change', entryIds: [...touchedEntries], label });
  return eOut.length + sOut.length;
}

/*
  Phase 3：單字卡專用的修改入口。與 change() 相同地寫入紀錄並通知各頁面，
  但不放進全站復原堆疊，而是把「修改前狀態」交給呼叫端（單字卡自己的復原紀錄，會一併復原作答紀錄與進度）。
  回傳 { count, before, entryIds }；before 可原封不動交給 restore() 還原。
  v8.2.3：測驗星星收藏（favstar.js）也使用這個入口（source 'fav-star'），寫入失敗時以 restore() 還原；預設 source 仍為 'flashcards'。
*/
export function applyChange(ops, label, source = 'flashcards') {
  const { before, eOut, sOut, touchedEntries } = applyOps(ops);
  if (!eOut.length && !sOut.length) return { count: 0, before: [], entryIds: [] };
  queue(eOut, sOut);
  notify({ type: 'change', entryIds: [...touchedEntries], label, source });
  return { count: eOut.length + sOut.length, before, entryIds: [...touchedEntries] };
}

/* 將 applyChange() 回傳的修改前狀態寫回（以新的時間戳寫入，確保合併匯入時以復原後為準） */
export function restore(before, label, source = 'flashcards') {
  if (!Array.isArray(before) || !before.length) return 0;
  const t = stamp();
  const eOut = [], sOut = [];
  const touched = new Set();
  before.forEach(b => {
    const rec = { ...b.rec, updatedAt: t };
    if (b.kind === 'entry') { entries.set(rec.id, rec); eOut.push(rec); touched.add(rec.id); }
    else { senses.set(rec.id, rec); sOut.push(rec); touched.add(rec.entryId); }
  });
  queue(eOut, sOut);
  notify({ type: 'change', entryIds: [...touched], label: label || '復原', undo: true, source });
  return eOut.length + sOut.length;
}

export function canUndo() { return undoStack.length > 0; }
export function undoLabel() { return undoStack.length ? undoStack[undoStack.length - 1].label : ''; }
export function undo() {
  const u = undoStack.pop();
  if (!u) return null;
  const t = stamp();
  const eOut = [], sOut = [];
  const touched = new Set();
  u.before.forEach(b => {
    const rec = { ...b.rec, updatedAt: t }; // 以新時間戳寫回，確保合併匯入時以「復原後」為準
    if (b.kind === 'entry') { entries.set(rec.id, rec); eOut.push(rec); touched.add(rec.id); }
    else { senses.set(rec.id, rec); sOut.push(rec); touched.add(rec.entryId); }
  });
  queue(eOut, sOut);
  notify({ type: 'change', entryIds: [...touched], label: '復原', undo: true });
  return u.label;
}

/* ---------------------------------- 訂閱 ---------------------------------- */
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function notify(evt) { listeners.forEach(fn => { try { fn(evt); } catch (e) { console.error(e); } }); }

/* -------------------------------- 匯出／匯入 ------------------------------- */
export function exportData(datasetInfo, settings) {
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    app: { name: 'GSAT Vocabulary Lab', phase: 8 },
    exportedAt: new Date().toISOString(),
    dataset: datasetInfo || null,
    idScheme: { entry: 'entryId（例：E00012）', sense: 'senseId（例：R111-0001-O）' },
    counts: { entries: entries.size, senses: allSenseRecs().length },
    entries: [...entries.values()].map(r => ({ id: r.id, fav: r.fav, favAt: r.favAt, updatedAt: r.updatedAt })),
    senses: allSenseRecs().map(r => ({
      id: r.id, entryId: r.entryId, level: r.level, fav: r.fav, favAt: r.favAt,
      firstStudiedAt: r.firstStudiedAt, lastStudiedAt: r.lastStudiedAt, updatedAt: r.updatedAt,
    })),
    settings: settings || null,
  };
}

/* 驗證匯入檔；回傳 { ok, error?, entries, senses, settings, info, invalid } */
export function parseImport(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: '檔案內容不是有效的 JSON 物件。' };
  if (obj.format !== EXPORT_FORMAT) return { ok: false, error: '這不是 GSAT Vocabulary Lab 匯出的學習紀錄檔（format 欄位不符）。' };
  if (typeof obj.formatVersion !== 'number' || obj.formatVersion < 1) return { ok: false, error: '缺少或無效的 formatVersion 版本資訊。' };
  if (obj.formatVersion > EXPORT_FORMAT_VERSION) return { ok: false, error: '學習紀錄格式版本較新，請先更新網站後再匯入。' };
  if (!Array.isArray(obj.entries) || !Array.isArray(obj.senses)) return { ok: false, error: '檔案缺少 entries 或 senses 欄位。' };
  let invalid = 0;
  const es = [], ss = [];
  obj.entries.forEach(r => {
    if (!r || typeof r.id !== 'string' || !/^E\d+$/.test(r.id)) { invalid++; return; }
    es.push(cleanEntry(r));
  });
  const raw = [];
  obj.senses.forEach(r => {
    if (!r || typeof r.id !== 'string' || !(SENSE_ID_RE.test(r.id) || SUP_SENSE_ID_RE.test(r.id)) || (r.level !== undefined && !isValidLevel(r.level))) { invalid++; return; }
    raw.push(cleanSense(r));
  });
  /* v8.3.0：舊版備份裡同一個學習單位的多筆紀錄（例：111 與 113 的 call for）先依合併規則整合成一筆 canonical 紀錄
     v8.6.0：舊版複合欄位（isCompoundSource）的熟悉度不併入任何用法，原紀錄放在 compound（匯入時保留到 legacy）；
     收藏照既有規則跟著對照到例句所屬的用法（applyImport 只帶收藏，不帶熟悉度與學習時間） */
  const byCanon = new Map();
  const compoundRows = [];
  let canonicalized = 0;
  raw.forEach(r => {
    const c = canonId(r.id);
    if (c !== r.id) canonicalized++;
    if (c !== r.id && isCompoundSource(r.id)) { compoundRows.push(r); return; }
    if (!byCanon.has(c)) byCanon.set(c, []); byCanon.get(c).push(r);
  });
  byCanon.forEach((list, cid) => {
    if (list.length === 1 && list[0].id === cid) ss.push(list[0]);
    else ss.push(mergeSenseRecs(cid, list).rec);
  });
  return {
    ok: true, entries: es, senses: ss, invalid, canonicalized, compound: compoundRows,
    settings: obj.settings && typeof obj.settings === 'object' ? obj.settings : null,
    info: { exportedAt: obj.exportedAt || null, dataset: obj.dataset || null, formatVersion: obj.formatVersion },
  };
}

/* mode: 'merge'（依 updatedAt 保留較新者）或 'replace'（先清除再匯入） */
export async function applyImport(parsed, mode) {
  /* Phase 8.1：先算出匯入後的結果並寫入 IndexedDB（單一交易），成功後才更新記憶體與 localStorage 快照。
     寫入失敗時目前紀錄完全不變，並拋出錯誤讓匯入流程提示學生（舊版會吞掉錯誤、顯示匯入成功，記憶體與資料庫可能不一致）。 */
  const changedE = [], changedS = [];
  const nextE = mode === 'replace' ? new Map() : new Map(entries);
  const nextS = mode === 'replace' ? new Map() : new Map(senses);
  if (mode === 'replace') {
    parsed.entries.forEach(r => { nextE.set(r.id, r); changedE.push(r); });
    parsed.senses.forEach(r => { nextS.set(r.id, r); changedS.push(r); });
  } else {
    parsed.entries.forEach(r => { const c = nextE.get(r.id); if (!c || r.updatedAt > c.updatedAt) { nextE.set(r.id, r); changedE.push(r); } });
    parsed.senses.forEach(r => { const c = nextS.get(r.id); if (!c || r.updatedAt > c.updatedAt) { nextS.set(r.id, r); changedS.push(r); } });
  }
  /* v8.6.0：舊版複合欄位的紀錄——熟悉度不併入；有收藏時把收藏加到例句所屬的用法（任一筆有收藏就保留） */
  (Array.isArray(parsed.compound) ? parsed.compound : []).forEach(r => {
    if (!r.fav) return;
    const tid = canonId(r.id);
    const cur = nextS.get(tid);
    if (cur && cur.fav) return;
    const rec = { ...(cur || defaultSense(tid, r.entryId)), fav: true, favAt: Number.isFinite(r.favAt) ? r.favAt : (r.updatedAt || Date.now()) };
    rec.updatedAt = Math.max(rec.updatedAt || 0, r.updatedAt || 0);
    nextS.set(tid, rec);
    const i = changedS.findIndex(x => x.id === tid);
    if (i >= 0) changedS[i] = rec; else changedS.push(rec);
  });
  if (status.idb) {
    try {
      await idbWrite(mode === 'replace' ? [...nextE.values()] : changedE, mode === 'replace' ? [...nextS.values()] : changedS, mode === 'replace');
      status.lastSavedAt = Date.now();
    } catch (e) {
      status.error = 'IndexedDB 寫入失敗（可能是儲存空間不足），這次匯入的熟悉度與收藏沒有寫入，目前紀錄維持不變。';
      notify({ type: 'error', error: e });
      throw e;
    }
  }
  entries.clear(); senses.clear();
  nextE.forEach((r, k) => entries.set(k, r));
  nextS.forEach((r, k) => senses.set(k, r));
  if (Array.isArray(parsed.compound) && parsed.compound.length) { try { await stashCompound(parsed.compound); } catch (e) { /* 熟悉度與收藏已匯入；原紀錄另在匯入檔中 */ } }
  if (!writeSnapshotNow() && !status.idb) throw new Error('localStorage 寫入失敗');
  undoStack.length = 0;
  notify({ type: 'import' });
  broadcast();
  return { entries: changedE.length, senses: changedS.length };
}

export async function clearAll() {
  entries.clear(); senses.clear();
  pendingE.clear(); pendingS.clear();
  if (status.idb) { try { await idbWrite([], [], true); } catch (e) { status.error = 'IndexedDB 清除失敗。'; } }
  if (status.ls) { try { localStorage.removeItem(LS_BACKUP); localStorage.removeItem(LS_LASTVIEW); localStorage.removeItem(LS_LEGACY); } catch (e) { /* noop */ } }
  /* v8.6.0：複合欄位的原紀錄也是學習紀錄，一併清除 */
  if (legacy.size) { legacy.clear(); if (db) { try { await metaReq('readwrite', st => st.delete(META_LEGACY)); } catch (e) { /* noop */ } } }
  undoStack.length = 0;
  status.lastSavedAt = Date.now();
  notify({ type: 'clear' });
  broadcast();
}
