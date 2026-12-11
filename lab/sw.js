/* ==========================================================================
   GSAT Vocabulary Lab — Service Worker（Phase 8）
   - 作用範圍只限 lab/（註冊時 scope './'）；不會影響 111～115 原始網頁或同網域其他網站。
   - 快取名稱一律以 gsat-vocab-lab- 開頭並含版本與組建編號；清理時只刪除本專案自己的舊快取，
     絕不刪除 IndexedDB、localStorage 或其他網站的快取。
   - 檔案清單與 SHA-256 由 tools/build_offline.mjs 產生（下方 GENERATED 區塊），安裝時逐一驗證，
     任何核心檔案驗證失敗就放棄這次安裝、繼續使用目前版本，避免「新版 HTML 搭配舊版 JS 或字庫」。
   - 只快取清單中的網站檔案；學生匯出的備份、使用者上傳的檔案、測試與開發檔案都不在清單內。
   - 新版安裝完成後會等待（waiting），直到學生在網站上按「立即更新」才啟用；不會在練習中強制重新整理。
   ========================================================================== */
'use strict';

const PREFIX = 'gsat-vocab-lab-';
/* ---- BEGIN GENERATED（node lab/tools/build_offline.mjs；請勿手動修改） ---- */
const VERSION = '0.0.0';
const BUILD = 'dev';
const CORE = [];
const EXTRA = [];
/* ---- END GENERATED ---- */

const CACHE = `${PREFIX}${VERSION}-${BUILD}`;
const SCOPE = self.registration.scope;
const abs = p => new URL(p, SCOPE).href;
const ITEMS = new Map();
CORE.forEach(([p, h, n]) => ITEMS.set(abs(p), { p, h, n, core: true }));
EXTRA.forEach(([p, h, n]) => ITEMS.set(abs(p), { p, h, n, core: false }));
const SHELL = abs('index.html');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', csv: 'text/csv; charset=utf-8' };
const typeOf = p => TYPES[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

async function sha256(buf) {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function wrap(buf, item, ct) {
  return new Response(buf, { status: 200, headers: { 'Content-Type': ct || typeOf(item.p), 'X-Gsat-Hash': item.h, 'X-Gsat-Version': VERSION } });
}
/* 從網路下載並驗證雜湊；通過才回傳可放入快取的 Response */
async function fetchVerified(item) {
  const res = await fetch(abs(item.p), { cache: 'reload', credentials: 'same-origin' });
  if (!res.ok) throw new Error(`http-${res.status} ${item.p}`);
  const buf = await res.arrayBuffer();
  const h = await sha256(buf);
  if (h !== item.h) throw new Error(`hash-mismatch ${item.p}`);
  return wrap(buf, item, res.headers.get('Content-Type'));
}
async function ownOldCaches() {
  const keys = await caches.keys();
  return keys.filter(k => k.startsWith(PREFIX) && k !== CACHE);
}
/* 舊快取中雜湊相同的檔案直接沿用，不重新下載 */
async function fromOld(olds, url, item) {
  for (const name of olds) {
    const c = await caches.open(name);
    const r = await c.match(url);
    if (r && r.headers.get('X-Gsat-Hash') === item.h) return r;
  }
  return null;
}
async function hadBefore(olds, url) {
  for (const name of olds) { const c = await caches.open(name); if (await c.match(url)) return true; }
  return false;
}
async function pool(list, n, fn) {
  const out = []; let i = 0;
  const run = async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]).then(v => ({ ok: true, v }), err => ({ ok: false, err })); } };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, run));
  return out;
}

async function install() {
  const created = !(await caches.has(CACHE));
  const cache = await caches.open(CACHE);
  const olds = await ownOldCaches();
  const core = [...ITEMS.entries()].filter(([, it]) => it.core);
  const res = await pool(core, 6, async ([url, it]) => {
    const cur = await cache.match(url);
    if (cur && cur.headers.get('X-Gsat-Hash') === it.h) return;
    const old = await fromOld(olds, url, it);
    await cache.put(url, old || await fetchVerified(it));
  });
  const bad = res.filter(r => !r.ok);
  if (bad.length) {
    /* 核心檔案不完整：刪除這個不完整的新快取並放棄安裝，舊版繼續運作 */
    if (created) await caches.delete(CACHE);
    throw new Error(`install-failed: ${bad.length} file(s): ${bad.slice(0, 3).map(b => b.err && b.err.message).join('; ')}`);
  }
  /* 測驗題庫（選用）：之前已下載過的題型才更新；雜湊相同直接沿用 */
  const extra = [...ITEMS.entries()].filter(([, it]) => !it.core);
  await pool(extra, 3, async ([url, it]) => {
    if (await cache.match(url)) return;
    const old = await fromOld(olds, url, it);
    if (old) { await cache.put(url, old); return; }
    if (await hadBefore(olds, url)) await cache.put(url, await fetchVerified(it));
  });
}
self.addEventListener('install', e => { e.waitUntil(install()); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const olds = await ownOldCaches();
    await Promise.all(olds.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function serveShell(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(SHELL);
  if (hit) return hit;
  try { return await fetch(req); }
  catch (e) {
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GSAT Vocabulary Lab</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.7"><h1 style="font-size:20px">目前無法連線</h1><p>這台裝置還沒有完成離線下載。請連上網路後重新開啟；妳的學習紀錄仍保存在這台裝置的瀏覽器中。</p><p><button onclick="location.reload()">重新載入</button></p></body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
async function serveAsset(e, url, item) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  let res;
  try { res = await fetch(e.request); }
  catch (err) { return new Response('', { status: 503, statusText: 'offline' }); }
  if (res.ok) {
    /* 驗證後才放入快取（題庫第一次使用時自動下載，之後可離線使用） */
    const copy = res.clone();
    e.waitUntil(copy.arrayBuffer().then(async buf => {
      if (await sha256(buf) === item.h) await cache.put(url, wrap(buf, item, copy.headers.get('Content-Type')));
    }).catch(() => {}));
  }
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const key = u.origin + u.pathname;
  if (!key.startsWith(SCOPE)) return;
  if (req.mode === 'navigate') {
    if (key === SCOPE || key === SHELL) e.respondWith(serveShell(req));
    return;
  }
  const item = ITEMS.get(key);
  if (!item) return;  // 不在清單中的檔案（測試、文件、開發檔案）一律直接走網路，不快取
  e.respondWith(serveAsset(e, key, item));
});

async function status() {
  const cache = await caches.open(CACHE);
  const out = { version: VERSION, build: BUILD, cache: CACHE, core: { total: 0, cached: 0, bytes: 0 }, extra: { total: 0, cached: 0, bytes: 0, items: [] }, missing: [] };
  for (const [url, it] of ITEMS) {
    const g = it.core ? out.core : out.extra;
    g.total++;
    const has = !!(await cache.match(url));
    if (has) { g.cached++; g.bytes += it.n; } else if (it.core) out.missing.push(it.p);
    if (!it.core) g.items.push({ p: it.p, n: it.n, cached: has });
  }
  out.ready = out.core.total > 0 && out.core.cached === out.core.total;
  return out;
}
async function cacheExtra(only) {
  const cache = await caches.open(CACHE);
  const list = [...ITEMS.entries()].filter(([, it]) => !it.core && (!only || only.includes(it.p)));
  const res = await pool(list, 3, async ([url, it]) => { if (!(await cache.match(url))) await cache.put(url, await fetchVerified(it)); });
  return { ok: res.every(r => r.ok), failed: res.filter(r => !r.ok).length };
}
async function repair() {
  const cache = await caches.open(CACHE);
  const res = await pool([...ITEMS.entries()].filter(([, it]) => it.core), 6, async ([url, it]) => {
    const r = await cache.match(url);
    if (r) { const buf = await r.clone().arrayBuffer(); if (await sha256(buf) === it.h) return; }
    await cache.put(url, await fetchVerified(it));
  });
  return { ok: res.every(r => r.ok), failed: res.filter(r => !r.ok).length };
}
self.addEventListener('message', e => {
  const d = e.data || {};
  const port = e.ports && e.ports[0];
  const reply = msg => { if (port) port.postMessage(msg); };
  const fail = err => reply({ ok: false, error: String(err && err.message || err) });
  if (d.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (d.type === 'STATUS') e.waitUntil(status().then(reply, fail));
  else if (d.type === 'CACHE_EXTRA') e.waitUntil(cacheExtra(Array.isArray(d.only) ? d.only : null).then(reply, fail));
  else if (d.type === 'REPAIR') e.waitUntil(repair().then(reply, fail));
});
