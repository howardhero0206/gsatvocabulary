/* ==========================================================================
   Phase 8 單元測試（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase8.mjs [lab/data/lexicon.json] [比對的 git 版本，預設 origin/main]
   範圍：單字本模型（加入／移除／去重／同一字義多本不重複計算）、筆記與標籤驗證、合併規則、CSV（BOM、跳脫、防公式注入）、
         離線清單與 sw.js 安全規則、manifest 與圖示、版本單一來源、備份格式、無追蹤與 CDN、
         開發者紀錄未打包、待審題庫維持待審、字庫與 111～115 原始 HTML 未修改。
   ========================================================================== */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const BASE_REF = process.argv[3] || 'origin/main';
const mod = p => import(pathToFileURL(resolve(lab, p)).href);

const M = await mod('js/mine/model.js');
const CSV = await mod('js/tools/csv.js');
const store = await mod('js/store.js');
const { buildData } = await mod('js/data.js');
const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
const read = p => readFileSync(resolve(lab, p), 'utf8');
const sha = b => createHash('sha256').update(b).digest('hex');

const results = [];
async function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}
const multi = data.entries.find(e => (e.senses || []).length >= 4);
const other = data.entries.find(e => e !== multi && (e.senses || []).length >= 2);

/* ---------------------------------------------------------------- U801 */
await check('U801', '單字本：加入詞條＝全部字義；加入已在詞條中的字義不重複；加入詞條會取代同詞條的個別字義項目', () => {
  const s0 = multi.senses[0].senseId, s1 = multi.senses[1].senseId;
  let l = M.cleanList({ id: 'LTEST0001', name: 'a', items: [] });
  let r = M.addItems(l, [{ k: 's', id: s0 }, { k: 's', id: s1 }, { k: 's', id: s0 }], data, 1);
  l = { ...l, items: r.items };
  const a1 = r.added === 2 && M.listSenseIds(l, data).length === 2;
  r = M.addItems(l, [{ k: 'e', id: multi.entryId }], data, 2);
  l = { ...l, items: r.items };
  const a2 = l.items.length === 1 && l.items[0].k === 'e' && M.listSenseIds(l, data).length === multi.senses.length;
  r = M.addItems(l, [{ k: 's', id: s0 }], data, 3);
  const a3 = r.added === 0;
  return { ok: a1 && a2 && a3, detail: `${multi.headword}：${multi.senses.length} 個字義；個別加入 2 → 詞條取代為 1 項（${M.listSenseIds(l, data).length} 字義）；重複加入 0` };
});
/* ---------------------------------------------------------------- U802 */
await check('U802', '單字本：移除整個詞條中的一個字義會保留其他字義；移除詞條會一併移除其個別字義項目', () => {
  let l = M.cleanList({ id: 'LTEST0002', name: 'b', items: [{ k: 'e', id: multi.entryId, at: 1 }] });
  const target = multi.senses[1].senseId;
  let r = M.removeItems(l, [{ k: 's', id: target }], data);
  l = { ...l, items: r.items };
  const ids = M.listSenseIds(l, data);
  const a1 = ids.length === multi.senses.length - 1 && !ids.includes(target) && l.items.every(i => i.k === 's');
  r = M.removeItems(l, [{ k: 'e', id: multi.entryId }], data);
  return { ok: a1 && r.items.length === 0, detail: `移除 1 字義後剩 ${ids.length}／${multi.senses.length}；移除詞條後剩 ${r.items.length} 項` };
});
/* ---------------------------------------------------------------- U803 */
await check('U803', '同一字義在多個單字本：合併計數只算一次（字義集合去重），刪除單字本不影響其他單字本', () => {
  const s0 = multi.senses[0].senseId;
  const l1 = M.cleanList({ id: 'LTEST0003', name: 'x', items: [{ k: 's', id: s0 }, { k: 'e', id: other.entryId }] });
  const l2 = M.cleanList({ id: 'LTEST0004', name: 'y', items: [{ k: 'e', id: multi.entryId }] });
  const union = new Set([...M.listSenseIds(l1, data), ...M.listSenseIds(l2, data)]);
  const expect = new Set([...multi.senses.map(s => s.senseId), ...other.senses.map(s => s.senseId)]);
  const del = M.cleanList({ ...l1, deleted: true });
  const base = M.baseFromSenseIds([...union], data);
  return { ok: union.size === expect.size && del.deleted && del.items.length === 0 && M.listSenseIds(l2, data).length === multi.senses.length && base.size === 2,
    detail: `聯集 ${union.size}（預期 ${expect.size}）；刪除後成為墓碑（不帶內容）；base 詞條 ${base.size}` };
});
/* ---------------------------------------------------------------- U804 */
await check('U804', '單字本驗證：無效 ID、超過上限、重複項目會被清除；名稱長度限制', () => {
  const items = [{ k: 's', id: 'BAD' }, { k: 'x', id: multi.entryId }, { k: 'e', id: multi.entryId }, { k: 'e', id: multi.entryId }];
  const l = M.cleanList({ id: 'LTEST0005', name: 'n'.repeat(100), items });
  const bad = M.cleanList({ id: 'bad id', name: 'z' });
  return { ok: l.items.length === 1 && l.name.length === M.NAME_MAX && bad === null && M.LIST_ITEMS_MAX >= data.counts.senses, detail: `有效項目 ${l.items.length}、名稱 ${l.name.length} 字、無效 ID → null、單本上限 ${M.LIST_ITEMS_MAX} ≥ 全部字義 ${data.counts.senses}` };
});
/* ---------------------------------------------------------------- U805 */
await check('U805', '筆記：只保留允許的欄位、自訂例句最多 5 句、空白筆記視為空；鍵必須是詞條或字義 ID', () => {
  const sid = multi.senses[0].senseId;
  const n = M.cleanNote('s:' + sid, { f: { note: ' 我的筆記 ', mnemonic: '', hack: '<script>', teacher: 'x'.repeat(5000) }, ex: Array.from({ length: 8 }, (_, i) => ({ en: 'e' + i, zh: '' })), updatedAt: 5 });
  const empty = M.cleanNote('e:' + multi.entryId, { f: { note: '   ' }, ex: [] });
  const badKey = M.cleanNote('x:1', { f: { note: 'a' } });
  return { ok: n && !('hack' in n.f) && !('mnemonic' in n.f) && n.f.teacher.length === M.NOTE_FIELD_MAX && n.ex.length === M.NOTE_EX_MAX && M.noteIsEmpty(empty) && badKey === null && M.NOTE_FIELDS.length === 7,
    detail: `欄位 ${Object.keys(n.f).join(',')}；例句 ${n.ex.length}；7 種筆記欄位` };
});
/* ---------------------------------------------------------------- U806 */
await check('U806', '標籤：10 個預設標籤、自訂顏色驗證、刪除以墓碑記錄（不刪詞條或紀錄）、熟字僻義標籤為個人分類', () => {
  const ids = M.PRESET_TAGS.map(t => t.id);
  const good = M.cleanTagDef({ id: 'TABCDEF1', name: '自訂', color: '#123ABC' });
  const badColor = M.cleanTagDef({ id: 'TABCDEF2', name: 'x', color: 'red;background:url(x)' });
  const eff = M.effectiveTags({ 'T-essay': { id: 'T-essay', deleted: true, name: '', color: '#000000' } });
  const rare = M.PRESET_TAGS.find(t => t.id === 'T-rare');
  return { ok: ids.length === 10 && new Set(ids).size === 10 && good && good.color.toUpperCase() === '#123ABC' && (!badColor || /^#[0-9a-f]{6}$/i.test(badColor.color)) && !eff.some(t => t.id === 'T-essay') && eff.length === 9 && rare && /熟字僻義/.test(rare.name),
    detail: `預設 ${ids.join(' ')}；刪除預設標籤後 ${eff.length} 個` };
});
/* ---------------------------------------------------------------- U807 */
await check('U807', '合併：較新的 updatedAt 取代、較舊或相同不覆蓋（不重複累加）；parseMine 略過格式錯誤', () => {
  const cur = { a: { updatedAt: 10, v: 1 }, b: { updatedAt: 10, v: 1 } };
  const inc = { a: { updatedAt: 20, v: 2 }, b: { updatedAt: 10, v: 3 }, c: { updatedAt: 1, v: 4 } };
  const r = M.mergeMap(cur, inc);
  const p = M.parseMine({ lists: [{ id: 'LTEST0006', name: 'ok', items: [] }, { id: '???' }], notes: [{ t: 's:' + multi.senses[0].senseId, f: { note: 'x' } }, { t: 'bad' }], tagDefs: [], tagLinks: [{ k: 'e:' + multi.entryId, t: ['T-exam', 'T-bad!'], u: 1 }] });
  return { ok: r.map.a.v === 2 && r.map.b.v === 1 && r.map.c.v === 4 && r.changed === 2 && p.present && Object.keys(p.lists).length === 1 && Object.keys(p.notes).length === 1 && p.invalid >= 2,
    detail: `changed=${r.changed}；lists ${Object.keys(p.lists).length}、notes ${Object.keys(p.notes).length}、略過 ${p.invalid}` };
});
/* ---------------------------------------------------------------- U808 */
await check('U808', 'CSV：UTF-8 BOM、CRLF、引號跳脫、換行與逗號，並防止公式注入（= + - @ Tab CR 開頭加上單引號）', () => {
  const s = CSV.toCSV(['a', 'b'], [['=SUM(A1)', '+1'], ['-2', '@x'], ['\tt', 'say "hi", ok\nline2']]);
  const lines = s.slice(1).split('\r\n');
  return { ok: s.startsWith(CSV.BOM) && lines[1] === "'=SUM(A1),'+1" && lines[2] === "'-2,'@x" && s.includes('"\'\tt"') === false && s.includes("'\tt") && s.includes('"say ""hi"", ok\nline2"'),
    detail: JSON.stringify(lines.slice(0, 3)) };
});
/* ---------------------------------------------------------------- U809 */
await check('U809', '版本單一來源：SITE.version＝changelog 最新版＝sw.js VERSION；離線清單與目前檔案一致（--check）', () => {
  const site = /version:\s*'(\d+\.\d+\.\d+)'/.exec(read('js/site.js'))[1];
  const log = JSON.parse(read('data/changelog.json'));
  const sw = /const VERSION = '([^']+)'/.exec(read('sw.js'))[1];
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { encoding: 'utf8' });
  return { ok: /^8\.\d+\.\d+$/.test(site) && log.versions[0].version === site && sw === site && chk.status === 0, detail: `site ${site}、changelog ${log.versions[0].version}、sw ${sw}；${(chk.stdout || chk.stderr).trim()}` };
});
/* ---------------------------------------------------------------- U810 */
await check('U810', 'Service Worker 安全規則：只清本專案快取、不碰 IndexedDB／localStorage、只處理同源且在 lab/ 範圍內、只回應清單內檔案', () => {
  const s = read('sw.js');
  const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const deletes = [...code.matchAll(/caches\.delete\(([^)]*)\)/g)].map(m => m[1].trim());
  const ok = /const PREFIX = 'gsat-vocab-lab-'/.test(s) && !/indexedDB|localStorage|sessionStorage/.test(code)
    && deletes.every(d => d === 'k' || d === 'CACHE') && /k\.startsWith\(PREFIX\) && k !== CACHE/.test(code)
    && /u\.origin !== self\.location\.origin\) return/.test(code) && /if \(!key\.startsWith\(SCOPE\)\) return/.test(code)
    && /if \(!item\) return;/.test(code) && /skipWaiting\(\)/.test(code) && !/self\.skipWaiting\(\);\s*\}\);\s*$/.test(code.split('install')[1] || '')
    && !/addEventListener\('install'[^\n]*skipWaiting/.test(code);
  return { ok, detail: `caches.delete 參數：${deletes.join('、')}；安裝時不自動 skipWaiting（等學生按更新）` };
});
/* ---------------------------------------------------------------- U811 */
await check('U811', '離線清單：包含字庫、全部 JS 模組與圖示；不含測試、工具、文件、原始資料與備份檔；題庫為選用', () => {
  const s = read('sw.js');
  const core = JSON.parse(/const CORE = (\[[\s\S]*?\]);/.exec(s)[1].replace(/,\s*\]$/, ']'));
  const extra = JSON.parse(/const EXTRA = (\[[\s\S]*?\]);/.exec(s)[1].replace(/,\s*\]$/, ']'));
  const paths = core.map(x => x[0]);
  /* 從 app.js 走訪 import，確認每個模組都在清單中 */
  const seen = new Set();
  const walk = p => {
    if (seen.has(p)) return; seen.add(p);
    const src = read(p);
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+'([^']+)'/g)) walk(relative(lab, resolve(lab, dirname(p), m[1])).split('\\').join('/'));
  };
  walk('js/app.js');
  const missing = [...seen].filter(p => !paths.includes(p));
  const forbidden = paths.filter(p => /^(tests|tools|docs)\/|\.md$|^data\/years\/|id-registry|^data\/index\.json$/.test(p) || /backup|export|progress/i.test(p) && /\.json$/.test(p));
  const needed = ['index.html', 'manifest.webmanifest', 'data/lexicon.json', 'data/quiz/index.json', 'assets/icons/icon-512.png', 'vendor/ts-fsrs-5.4.2/index.mjs'];
  return { ok: !missing.length && !forbidden.length && needed.every(n => paths.includes(n)) && extra.length === 12 && extra.every(x => /^data\/quiz\/auto\//.test(x[0])) && core.every(x => /^[0-9a-f]{64}$/.test(x[1])),
    detail: `核心 ${paths.length}（模組 ${seen.size} 個皆在內${missing.length ? '，缺 ' + missing.join(',') : ''}）、選用 ${extra.length}；不應快取的檔案 ${forbidden.length}` };
});
/* ---------------------------------------------------------------- U812 */
await check('U812', 'Manifest 與圖示：名稱、短名稱、start_url／scope 為相對路徑 ./、standalone、192／512 與 maskable 圖示實際尺寸正確', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  const png = p => { const b = readFileSync(resolve(lab, p)); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
  const icons = m.icons.map(i => ({ ...i, real: png(i.src) }));
  const html = read('index.html');
  return { ok: m.name === 'GSAT Vocabulary Lab' && m.short_name === 'GSAT Lab' && m.start_url === './' && m.scope === './' && m.display === 'standalone' && /^#[0-9A-F]{6}$/i.test(m.theme_color)
      && icons.every(i => i.real === i.sizes) && icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512') && icons.some(i => i.purpose === 'any' && i.sizes === '192x192')
      && /rel="manifest" href="manifest.webmanifest"/.test(html) && /apple-touch-icon/.test(html) && png('assets/icons/apple-touch-icon-180.png') === '180x180',
    detail: icons.map(i => `${i.src.split('/').pop()} ${i.real}`).join('、') };
});
/* ---------------------------------------------------------------- U813 */
await check('U813', '備份格式 v6：可匯入 v1～v6、拒絕 v7；IndexedDB 名稱與版本不變（v1）', () => {
  const v = n => store.parseImport({ format: store.EXPORT_FORMAT, formatVersion: n, entries: [], senses: [] }).ok;
  const ex = store.exportData(data.datasetInfo, {});
  return { ok: store.EXPORT_FORMAT_VERSION === 6 && ex.formatVersion === 6 && ex.app.phase === 8 && [1, 2, 3, 4, 5, 6].every(v) && !v(7) && store.DB_VERSION === 1 && store.DB_NAME === 'gsat-vocabulary-lab',
    detail: `formatVersion ${ex.formatVersion}、app.phase ${ex.app.phase}、DB ${store.DB_NAME} v${store.DB_VERSION}` };
});
/* ---------------------------------------------------------------- U814 */
await check('U814', '沒有第三方追蹤、CDN 或自動傳送：所有網站程式只讀取相對路徑資源', () => {
  const files = [];
  const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|mjs|html|css)$/.test(f)) files.push(p); });
  ['js', 'css'].forEach(d => walk(resolve(lab, d)));
  files.push(resolve(lab, 'index.html'), resolve(lab, 'sw.js'));
  const bad = [];
  files.forEach(p => {
    const s = readFileSync(p, 'utf8');
    if (/sendBeacon|XMLHttpRequest|google-analytics|googletagmanager|gtag\(|fbq\(|hotjar|mixpanel|segment\.io|clarity\.ms|navigator\.geolocation/.test(s)) bad.push(relative(lab, p) + ':tracker');
    if (/<script[^>]+src="https?:|<link[^>]+href="https?:|import\s[^'"]*from\s+'https?:/.test(s)) bad.push(relative(lab, p) + ':cdn');
    for (const m of s.matchAll(/fetch\(\s*([^,)]+)/g)) { const a = m[1].trim(); if (/^['"`]https?:/.test(a)) bad.push(relative(lab, p) + ':fetch ' + a); }
  });
  return { ok: !bad.length, detail: bad.length ? bad.join('、') : `檢查 ${files.length} 個檔案` };
});
/* ---------------------------------------------------------------- U815 */
await check('U815', '沒有打包開發者的學習紀錄：網站檔案中沒有備份檔、預設熟悉度或收藏；新設定預設為空', () => {
  const all = [];
  const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/tests|tools|docs/.test(f)) walk(p); } else all.push(relative(lab, p)); });
  walk(lab);
  const suspicious = all.filter(p => /backup|progress|export|safety/i.test(p) && /\.json$/.test(p));
  const settings = read('js/settings.js');
  const lexHasState = lex.entries.some(e => 'level' in e || 'fav' in e || (e.senses || []).some(s => 'level' in s || 'fav' in s));
  return { ok: !suspicious.length && /homeTools: null/.test(settings) && /motion: 'system'/.test(settings) && !lexHasState, detail: `可疑檔案 ${suspicious.length}；字庫沒有熟悉度或收藏欄位` };
});
/* ---------------------------------------------------------------- U816 */
await check('U816', '待審題庫只依教師核准開放：熟字僻義 140 題、學測模擬題 40 題的可用題數＝已發布且註明 Howard Chang 確認的通過決定；沒有核准的維持待審；學測專區程式不自行改審查狀態', () => {
  const m = JSON.parse(read('data/quiz/manifest.json'));
  const ov = JSON.parse(read('data/quiz/review-overrides.json'));
  const dec = ov.decisions || {};
  const approved = Object.entries(dec).filter(([, d]) => d && d.reviewStatus === 'approved');
  const noted = approved.every(([, d]) => /Howard Chang/.test(d.note || ''));
  const rareOk = approved.filter(([k]) => k.startsWith('rare-sense:')).length;
  const mockOk = approved.filter(([k]) => k.startsWith('MOCK-')).length;
  const rs = m.types['rare-sense'];
  const gsat = read('js/views/gsat.js');
  return { ok: rs.total === 140 && rs.usable === rareOk && rs.pending + rs.usable <= 140 && m.mock.total === 40 && m.mock.usable === mockOk && m.mock.pending === 40 - mockOk - (m.mock.rejected || 0) && noted && !/reviewStatus\s*=|status\s*=\s*'approved'|decisions\[/.test(gsat),
    detail: `rare-sense ${rs.pending} 待審／${rs.usable} 可用（核准決定 ${rareOk}）；mock ${m.mock.pending} 待審／${m.mock.usable} 可用（核准決定 ${mockOk}）；decisions ${Object.keys(dec).length}（通過 ${approved.length}，全部註明 Howard 確認 ${noted}）` };
});
/* ---------------------------------------------------------------- U817 */
await check('U817', '功能定義：列印 10 種版型、10 個智慧單字本、新手指南 11 個主題、高頻＝2 個年度以上、多義字＝3 個以上字義', () => {
  const tools = read('js/views/tools.js'), smart = read('js/mine/smart.js'), guide = read('js/guide.js');
  const fmt = (/FORMATS = Object\.freeze\(\[([\s\S]*?)\]\);/.exec(tools) || [])[1] || '';
  const nFmt = (fmt.match(/\{ key: '/g) || []).length;
  const sm = (/SMART = Object\.freeze\(\[([\s\S]*?)\]\);/.exec(smart) || [])[1] || '';
  const nSmart = (sm.match(/\{ key: '/g) || []).length;
  const g = (/GUIDE_STEPS = Object\.freeze\(\[([\s\S]*?)\]\);/.exec(guide) || [])[1] || '';
  const nGuide = (g.match(/\{ title: '/g) || []).length;
  return { ok: nFmt === 10 && nSmart === 10 && nGuide === 11 && /HIGH_FREQ_YEARS = 2/.test(smart) && /MULTI_SENSE_MIN = 3/.test(smart), detail: `版型 ${nFmt}、智慧單字本 ${nSmart}、指南 ${nGuide}` };
});
/* ---------------------------------------------------------------- U818 */
await check('U818', '意見回饋只接受 Google 表單網址；未設定時顯示「尚未開放」（v8.3.1 起已設定表單網址，以新分頁開啟）', () => {
  const site = read('js/site.js'), set = read('js/views/settings.js');
  /* v8.3.1：Howard 提供表單網址，feedbackUrl 不再是空字串；未設定時的「尚未開放」說明仍保留在程式中 */
  const url = (/feedbackUrl: '([^']*)'/.exec(site) || [])[1];
  const okUrl = /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)[^\s"'<>]+$/.test(url || '');
  const okLink = /href="\$\{esc\(fb\)\}" target="_blank" rel="noopener noreferrer"/.test(set);
  return { ok: okUrl && okLink && /docs\\\.google\\\.com\\\/forms/.test(set) && /forms\\\.gle/.test(set) && /意見回饋表單尚未開放/.test(set), detail: `SITE.feedbackUrl ${url || '（空）'}；新分頁＋noopener ${okLink}；未設定時的說明保留` };
});
/* ---------------------------------------------------------------- U819 */
await check('U819', '字庫與 111～115 原始 HTML 未修改（與 ' + BASE_REF + ' 的 SHA-256 相同；Phase 8.2 起題庫可經 PR 修正，Phase 8.2.1 起待審題可依審查修訂稿更新，ID 檢查見 unit7 U25）；868 詞條、2,616 字義', () => {
  const files = ['lab/data/lexicon.json', 'lab/data/manifest.json', ...[111, 112, 113, 114, 115].map(y => `${y}gsat.html`)];
  let ok = true, skipped = false;
  const det = [];
  files.forEach(f => {
    let local; try { local = readFileSync(join(repo, f)); } catch (e) { ok = false; det.push(`${f} 不存在`); return; }
    const g = spawnSync('git', ['show', `${BASE_REF}:${f}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
    if (g.status !== 0) { skipped = true; det.push(`${f}（無法比對）`); return; }
    const same = sha(local) === sha(g.stdout);
    if (!same) ok = false;
    det.push(`${f.split('/').pop()} ${sha(local).slice(0, 10)}${same ? '' : '≠'}`);
  });
  const senses = lex.entries.reduce((n, e) => n + (e.senses || []).length, 0);
  return { ok: ok && !skipped && lex.entries.length === 868 && senses === 2616, detail: `${det.join('、')}；${lex.entries.length} 詞條、${senses} 字義` };
});
/* ---------------------------------------------------------------- U820 */
await check('U820', '穩定 ID：單字本、筆記、標籤只以詞條 ID／字義 ID 參照（格式與字庫相同），不複製字庫內容', () => {
  const allE = data.entries.every(e => M.ENTRY_RE.test(e.entryId));
  const allS = data.entries.every(e => e.senses.every(s => M.SENSE_RE.test(s.senseId)));
  const ex = M.exportMine({ lists: { L: M.cleanList({ id: 'LTEST0007', name: 'z', items: [{ k: 'e', id: multi.entryId }] }) }, notes: {}, tagDefs: {}, tagLinks: {} });
  const txt = JSON.stringify(ex);
  return { ok: allE && allS && !txt.includes(multi.headword) && !txt.includes(multi.senses[0].text), detail: `${data.entries.length} 個詞條 ID、${data.counts.senses} 個字義 ID 皆符合；匯出內容不含字庫文字` };
});

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
