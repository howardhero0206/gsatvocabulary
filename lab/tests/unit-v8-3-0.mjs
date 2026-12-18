/* ==========================================================================
   v8.3.0 單元測試：跨年度重複義項整合（canonical sense）（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-v8-3-0.mjs [lab/data/lexicon.json]
   範圍：
     C01 原始資料完全沒有改動：lexicon.json、111～115 原始 HTML、題庫檔案與 v8.2.4（d48a48d）相同；868 詞條、2,616 個原始字義
     C02 canonical 對照建置：build_canonical --check 通過；2,616 → 2,454 個學習單位、146 組、162 個 alias；決策檔與登錄檔一致
     C03 合併規則：同一組必須同詞條、同詞性、同字詞；canonical＝最早出現的原始 ID；同一張詞卡內文字不同的字義不合併；notMerged 全部未合併
     C04 不會錯誤合併：每一組的成員字義文字相同，或列在人工審定的同義清單（每組都有理由）；複合字義不與單一字義合併
     C05 資料層：buildData 後 868 詞條、2,454 學習單位；舊 ID 查詢自動對應（AliasMap）；列舉只含 canonical；每個原始字義都屬於唯一一個學習單位
     C06 出處與例句不遺失：每個學習單位保留全部原始字義的年度、大題、題號、類別；例句完全相同的只留一句，其餘全部保留
     C07 年度篩選：任一年度符合的學習單位數＝該年度原始字義對應到的不重複 canonical ID 數（111～115 逐年核對）；原題義／延伸義依同一出處判斷
     C08 熟悉度合併規則 pickLevel：最近一次有效操作優先；時間相同或無法判斷取較低；未學習不算操作
     C09 store.mergeSenseRecs：收藏任一筆即保留、favAt 取最早；首次學習取最早、最近學習取最晚；作答紀錄時間參與判斷先後
     C10 作答紀錄：cleanLog 改用 canonical ID 並保留 srcSenseId；重複套用結果相同（冪等）；logId 不變
     C11 學習計畫：範圍去除重複、基準熟悉度取較保守者、統計重算；重複套用結果相同
     C12 單字本／筆記／標籤：舊 ID 項目換成 canonical 並去除重複；兩筆筆記合併不遺失任何文字；標籤取聯集
     C13 測驗紀錄：cleanResult 改用 canonical ID 並保留 srcSenseId；錯題筆記與複習清單去除重複
     C14 智慧複習：匯入檔中的舊 ID 排程換成 canonical 並保留較完整的一筆；練習進度（單字卡、智慧複習）中的舊 ID 換成 canonical
     C15 自我測驗：合併的學習單位可用任一年度的題目；同一份測驗同一學習單位最多一題；題目仍記錄出題的原始字義 ID
     C16 學習分析：v8.3.0 以前的每日熟悉度快照（原始 ID 排列）對應到 canonical 學習單位、不重複計算
     C17 版本與離線清單：site.js 8.3.0、changelog 一致、sw.js 含 canonical-senses.json、build_offline --check 與介面用字檢查通過
     C18 儲存：IndexedDB v1、備份 v6 不變；新增的儲存操作只在 canonmigrate.js（兩個專案前綴的鍵）；不清除資料、不刪資料庫或快取
   需要 git（C01 比對 v8.2.4＝d48a48d）。ONLY=C01,C05 只跑指定項目。
   v8.6.0：feature 由 Howard 確認整併為 4 種用法（decisions.json curated，見 unit-v8-6-0.mjs）——
     學習單位 2,454 → 2,450、對照 mapVersion 2；人工確認的組另依 curated 規則檢查（C03／C04 不套用自動合併規則）；
     題庫只允許 112 例句中文校訂造成的 translation 差異（tests/data-changes.cjs）；出處含「複合欄位也列出這個用法」（covers）。
   ========================================================================== */
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
const DC = createRequire(import.meta.url)('./data-changes.cjs');
const OLD_REF = process.env.OLD_REF || 'd48a48d';   // v8.2.4（PR #16 合併）

globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));
const sha = b => createHash('sha256').update(b).digest('hex');

const D = await mod('js/data.js');
const C = await mod('js/canon.js');
const BC = await mod('tools/build_canonical.mjs');
const store = await mod('js/store.js');
const RL = await mod('js/reviewlog.js');
const PM = await mod('js/planner/model.js');
const MM = await mod('js/mine/model.js');
const qstore = await mod('js/quiz/qstore.js');
const T = await mod('js/quiz/types.js');
const B = await mod('js/quiz/builder.js');
const bank = await mod('js/quiz/bank.js');
const SM = await mod('js/srs/model.js');
const FS = await mod('js/flashcards/session.js');
const SS = await mod('js/srs/session.js');
const MET = await mod('js/analytics/metrics.js');
const FACTS = await mod('js/analytics/facts.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const CANON = readJSON('data/canonical-senses.json');
const DEC = readJSON('data/canonical/decisions.json');
const REGISTRY = readJSON('data/canonical/registry.json');
const SUP = readJSON('data/supplement/mock-vocab.json');
const data = D.buildData(clone(lex), null, clone(SUP), CANON);   // 網站實際使用的資料（含 canonical）
const rawLex = clone(lex);
const RAW = new Map(); rawLex.entries.forEach(e => e.senses.forEach(s => RAW.set(s.senseId, { s, e })));

const results = [];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
async function check(id, name, fn) {
  if (ONLY && !ONLY.has(id)) return;
  let ok = false, detail = '';
  try { const r = await fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}
const groups = CANON.groups;
/* v8.6.0：人工確認的用法（curated）——不套用自動合併規則，改由 build_canonical 的 curated 檢查與 unit-v8-6-0 驗證 */
const CURATED = new Set(groups.filter(g => g.basis === 'curated').map(g => g.id));
const coverOcc = new Map(); groups.forEach(g => (g.covers || []).forEach(c => { if (!coverOcc.has(g.id)) coverOcc.set(g.id, []); coverOcc.get(g.id).push(c.senseId); }));
const EXFIX = CANON.exampleFixes || {};
const fixedEx = (id, ex) => (ex && EXFIX[id] && ex.zh === EXFIX[id].zhBefore ? { ...ex, zh: EXFIX[id].zh } : ex);
const EXPECT = { units: 2450, groups: 146, merged: 145, aliases: 166, mapVersion: 2, years: { 111: 477, 112: 489, 113: 493, 114: 503, 115: 617 } };   // v8.6.0（v8.3.0：2,454／146／146／162／1、114＝504、115＝618）
const aliasOf = new Map(); groups.forEach(g => g.members.slice(1).forEach(m => aliasOf.set(m, g.id)));
const norm = t => String(t || '').replace(/\s+/g, ' ').trim();
const posKey = s => [...new Set((s.pos || []).map(p => String(p).toLowerCase()))].sort().join('/');
const manualSets = new Set((DEC.groups || []).map(g => (g.members || g).slice().sort().join('|')));

/* ================================================================ C01 */
await check('C01', '原始資料沒有改動：lexicon.json、111～115 原始 HTML、題庫與 v8.2.4 相同；868 詞條、2,616 個原始字義', async () => {
  const cur = sha(readFileSync(lexPath));
  const old = sha(git('show', `${OLD_REF}:lab/data/lexicon.json`));
  const htmlDiff = git('diff', '--name-only', OLD_REF, '--', '111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html').toString().trim();
  const quizDiff = DC.quizChangesBeyondFixes(repo, OLD_REF).join('、');   // v8.6.0：只允許核准的例句中文校訂
  const nE = rawLex.entries.length, nS = RAW.size;
  const nEx = [...RAW.values()].filter(x => x.s.example && (x.s.example.en || x.s.example.zh)).length;
  const ok = cur === old && !htmlDiff && !quizDiff && nE === 868 && nS === 2616 && data.counts.rawSenses === 2616 && data.counts.rawExamples === nEx;
  return { ok, detail: `lexicon SHA-256 ${cur.slice(0, 12)}（v8.2.4 ${old.slice(0, 12)}）；原始 HTML 變更：${htmlDiff || '無'}；題庫／補充字彙變更：${quizDiff || '無'}；${nE} 詞條、${nS} 個原始字義、${nEx} 句原始例句` };
});

/* ================================================================ C02 */
await check('C02', 'canonical 對照建置：--check 通過；2,616 → 2,450 學習單位（v8.6.0）、146 組、166 個 alias；登錄檔一致', async () => {
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_canonical.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const r = BC.buildCanonical(clone(lex), DEC, REGISTRY);
  const c = CANON.counts || {};
  const regAliases = Object.keys(REGISTRY.aliases || {}).length;
  const ok = chk.status === 0 && CANON.format === C.CANONICAL_FORMAT && groups.length === EXPECT.groups && aliasOf.size === EXPECT.aliases && c.rawSenses === 2616 && c.canonicalSenses === EXPECT.units && c.mergedGroups === EXPECT.merged && c.aliasIds === EXPECT.aliases
    && regAliases === EXPECT.aliases && Object.entries(REGISTRY.aliases).every(([a, cid]) => aliasOf.get(a) === cid) && REGISTRY.mapHash === CANON.mapHash && CANON.mapVersion === EXPECT.mapVersion
    && r.groups.length === EXPECT.groups;
  return { ok, detail: `${chk.stdout.trim() || chk.stderr.trim()}；檔案 ${groups.length} 組、${aliasOf.size} 個 alias、mapVersion ${CANON.mapVersion}、mapHash ${CANON.mapHash}；登錄檔 ${regAliases} 個 alias` };
});

/* ================================================================ C03 */
await check('C03', '合併規則：同詞條、同詞性、同字詞；canonical 為最早出現；同一張詞卡內文字不同不合併；notMerged 未合併', () => {
  const bad = [];
  groups.forEach(g => {
    const ms = g.members.map(id => RAW.get(id));
    if (ms.some(x => !x)) { bad.push(g.id + ' 成員不存在'); return; }
    if (CURATED.has(g.id)) {   // v8.6.0：人工確認的用法：同詞條、列在 decisions.curated 並註明確認者
      const cu = (DEC.curated || []).find(x => x.entryId === g.entryId);
      if (!cu || !/Howard/.test(cu.confirmedBy || '') || new Set(ms.map(x => x.e.entryId)).size !== 1 || ms[0].e.entryId !== g.entryId) bad.push(g.id + ' 人工確認資料不完整');
      return;
    }
    if (new Set(ms.map(x => x.e.entryId)).size !== 1 || ms[0].e.entryId !== g.entryId) bad.push(g.id + ' 跨詞條');
    if (new Set(ms.map(x => posKey(x.s))).size !== 1) bad.push(g.id + ' 詞性不同');
    if (new Set(ms.map(x => String(x.s.form || '').toLowerCase())).size !== 1) bad.push(g.id + ' 字詞不同');
    const sorted = g.members.slice().sort(BC.cmpSenseId);
    if (sorted[0] !== g.id || sorted.join() !== g.members.join()) bad.push(g.id + ' canonical 不是最早');
    const byRec = new Map();
    ms.forEach(x => { const k = x.s.recordId; if (!byRec.has(k)) byRec.set(k, new Set()); byRec.get(k).add(norm(x.s.text)); });
    byRec.forEach((set, k) => { if (set.size > 1) bad.push(g.id + ' 同一詞卡 ' + k + ' 文字不同'); });
  });
  const nm = (DEC.notMerged || []);
  const merged = nm.filter(x => { const ids = x.members || x.ids || []; return ids.length > 1 && new Set(ids.map(C.canonId)).size === 1 && ids.every(id => aliasOf.has(id) || groups.some(g => g.id === id)) && new Set(ids.map(id => aliasOf.get(id) || id)).size === 1; });
  return { ok: !bad.length && !merged.length, detail: `${groups.length} 組全部檢查（人工確認 ${CURATED.size} 組另依 curated 規則）；違規 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}；不合併清單 ${nm.length} 項中被合併 ${merged.length}` };
});

/* ================================================================ C04 */
await check('C04', '不會錯誤合併：成員文字相同，或屬於人工審定的同義清單（有理由）；複合字義不與單一字義合併', () => {
  let same = 0, manual = 0;
  const bad = [];
  let curated = 0;
  groups.forEach(g => {
    if (CURATED.has(g.id)) { curated++; return; }   // v8.6.0：人工確認的用法（含複合欄位拆分）
    const texts = new Set(g.members.map(id => norm(RAW.get(id).s.text)));
    if (texts.size === 1) { same++; return; }
    /* 不同文字：每一組都必須出現在人工審定清單中（以成員是否被某一人工組完整包含判斷） */
    const inManual = (DEC.groups || []).some(mg => { const ids = mg.members || mg; return g.members.every(id => ids.includes(id) || texts.size === 1) || ids.every(id => g.members.includes(id)); });
    if (inManual) manual++; else bad.push(g.id);
    const notes = (DEC.groups || []).filter(mg => (mg.members || []).some(id => g.members.includes(id)));
    if (inManual && !notes.every(mg => typeof mg.note === 'string' && mg.note.trim())) bad.push(g.id + '（缺少理由）');
  });
  /* 複合字義（決策規則 4：以「；」分隔、兩段以上各自以詞性開頭，例如「n. 呼籲、上訴；vi./vt. 呼籲」）不與單一字義合併 */
  const compound = s => String(s.text || '').split('；').filter(seg => /^\s*(n|v|vt|vi|adj|adv|prep|conj|phr|aux|pron|art|num|int)\.(\/(n|v|vt|vi|adj|adv|prep|conj|phr)\.)*\s/.test(seg)).length >= 2;
  const mixed = groups.filter(g => !CURATED.has(g.id)).filter(g => { const cs = g.members.map(id => compound(RAW.get(id).s)); return cs.some(Boolean) && cs.some(x => !x); });
  return { ok: !bad.length && !mixed.length && same + manual + curated === groups.length, detail: `文字相同 ${same} 組、人工審定同義 ${manual} 組、人工確認用法 ${curated} 組；不合格 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('、') : ''}；複合與單一混合 ${mixed.length}` };
});

/* ================================================================ C05 */
await check('C05', '資料層：868 詞條、2,450 學習單位（v8.6.0）；舊 ID 自動對應、列舉只含 canonical；每個原始字義屬於唯一學習單位', () => {
  const unitIds = [...data.senseById.keys()];
  const aliasHits = [...aliasOf.entries()].filter(([a, cid]) => data.senseById.get(a) === data.senseById.get(cid) && data.senseById.has(a) && data.senseToEntry.get(a) === data.senseToEntry.get(cid)).length;
  const listed = unitIds.filter(id => aliasOf.has(id)).length;
  const fromEntries = data.entries.flatMap(e => e.senses.map(s => s.senseId));
  const byEntryAlias = [...data.senseIdsByEntry.values()].flat().filter(id => aliasOf.has(id)).length;
  const cover = new Map();
  data.entries.forEach(e => e.senses.forEach(u => (u._.members || [u.senseId]).forEach(m => cover.set(m, (cover.get(m) || 0) + 1))));
  const once = [...RAW.keys()].every(id => cover.get(id) === 1) && cover.size === 2616;
  const raws = data.rawSenseById.size;
  const N = EXPECT.units;
  const ok = data.counts.entries === 868 && data.counts.senses === N && unitIds.length === N && data.senseById.size === N && fromEntries.length === N
    && new Set(fromEntries).size === N && aliasHits === EXPECT.aliases && listed === 0 && byEntryAlias === 0 && once && raws === 2616 && data.canonical && data.canonical.ok;
  return { ok, detail: `詞條 ${data.counts.entries}、學習單位 ${data.counts.senses}（列舉 ${unitIds.length}、詞條內 ${fromEntries.length}）；舊 ID 查詢對應 ${aliasHits}/${EXPECT.aliases}；列舉中的舊 ID ${listed}；原始字義各屬唯一學習單位 ${once}（${cover.size}）` };
});

/* ================================================================ C06 */
await check('C06', '出處與例句不遺失：每個學習單位保留全部年度、大題、題號與類別；完全相同的例句只留一句，其餘全部保留', () => {
  let occOk = 0, exOk = 0, dropped = 0, kept = 0;
  const bad = [];
  const exKey = ex => norm(ex.en).toLowerCase() + '\u0001' + norm(ex.zh);
  data.entries.forEach(e => e.senses.forEach(u => {
    const ms = u._.members || [u.senseId];
    const occ = u._.occ || [];
    const cv = coverOcc.get(u.senseId) || [];   // v8.6.0：複合欄位也列出這個用法的出處
    const okCover = cv.every(id => occ.some(o => o.senseId === id && o.cover));
    const okOcc = okCover && occ.length === ms.length + cv.length && ms.every(id => { const o = occ.find(x => x.senseId === id); const r = RAW.get(id).s; return o && o.kind === r.kind && o.slotLabel === r.slotLabel && o.year === r.year && o.text === r.text && (o.source ? o.source.recordId === r.recordId : true); });
    if (okOcc) occOk++; else bad.push(u.senseId + ' 出處');
    const rawEx = ms.map(id => fixedEx(id, RAW.get(id).s.example)).filter(x => x && (x.en || x.zh));
    const want = new Set(rawEx.map(exKey));
    const got = (u._.examples || []).map(exKey);
    if (got.length === want.size && got.every(k => want.has(k))) exOk++; else bad.push(u.senseId + ' 例句');
    dropped += rawEx.length - got.length; kept += got.length;
  }));
  const yearsOk = data.entries.every(e => e.senses.every(u => JSON.stringify(u._.years) === JSON.stringify([...new Set((u._.members || [u.senseId]).concat(coverOcc.get(u.senseId) || []).map(id => RAW.get(id).s.year))].sort((a, b) => a - b))));
  return { ok: !bad.length && yearsOk && kept === data.counts.examples && kept + dropped === data.counts.rawExamples, detail: `出處完整 ${occOk}/${data.counts.senses}、例句正確 ${exOk}/${data.counts.senses}；不重複例句 ${kept} 句（原始 ${kept + dropped} 句，去除完全重複 ${dropped} 句）；年度清單正確 ${yearsOk}${bad.length ? '；問題：' + bad.slice(0, 5).join('、') : ''}` };
});

/* ================================================================ C07 */
await check('C07', '年度篩選：符合某年度的學習單位數＝該年度原始字義的不重複 canonical 數；原題／延伸依同一出處判斷', () => {
  const rows = [];
  let ok = true;
  [111, 112, 113, 114, 115].forEach(y => {
    const want = new Set([...RAW.values()].filter(x => x.s.year === y).map(x => C.canonId(x.s.senseId))
      .concat([...coverOcc.entries()].filter(([, ids]) => ids.some(id => RAW.get(id).s.year === y)).map(([cid]) => cid))).size;   // v8.6.0：複合欄位也列出的用法
    const Y = new Set([y]);
    const got = data.entries.reduce((n, e) => n + e.senses.filter(u => C.occMatch(u, Y, null, null)).length, 0);
    const wantO = new Set([...RAW.values()].filter(x => x.s.year === y && x.s.kind === 'original').map(x => C.canonId(x.s.senseId))).size;
    const gotO = data.entries.reduce((n, e) => n + e.senses.filter(u => C.occMatch(u, Y, null, 'original')).length, 0);
    rows.push(`${y}：${got}/${want}（原題 ${gotO}/${wantO}）`);
    if (got !== want || gotO !== wantO) ok = false;
  });
  /* edge：111 延伸義＋113 原題義 → 「111 且原題義」不符合、「113 且原題義」符合 */
  const edge = data.senseById.get('R111-0102-X1');
  const e1 = C.occMatch(edge, new Set([111]), null, 'original'), e2 = C.occMatch(edge, new Set([113]), null, 'original');
  const expected = EXPECT.years;
  const exact = [111, 112, 113, 114, 115].every(y => data.entries.reduce((n, e) => n + e.senses.filter(u => C.occMatch(u, new Set([y]), null, null)).length, 0) === expected[y]);
  return { ok: ok && !e1 && e2 && exact, detail: rows.join('、') + `；edge「優勢」111 原題 ${e1}、113 原題 ${e2}` };
});

/* ================================================================ C08 */
await check('C08', '熟悉度合併 pickLevel：最近一次有效操作優先；同時或無法判斷取較低；未學習不算操作', () => {
  const P = C.pickLevel;
  const cases = [
    [[{ level: 4, at: 100 }, { level: 2, at: 200 }], 2, 'latest'],
    [[{ level: 1, at: 300 }, { level: 4, at: 200 }], 1, 'latest'],
    [[{ level: 4, at: 200 }, { level: 2, at: 200 }], 2, 'tie-conservative'],
    [[{ level: 4, at: null }, { level: 3, at: 500 }], 3, 'unknown-conservative'],
    [[{ level: 0, at: 900 }, { level: 3, at: 100 }], 3, 'only'],
    [[{ level: 0, at: null }, { level: 0, at: null }], 0, 'none'],
    [[{ level: 2, at: 50 }], 2, 'only'],
  ];
  const bad = cases.filter(([inp, lv, rule]) => { const r = P(inp); return r.level !== lv || r.rule !== rule; });
  const c1 = C.combineLevelNoTime(0, 3) === 3 && C.combineLevelNoTime(4, 2) === 2 && C.combineLevelNoTime(0, 0) === 0;
  return { ok: !bad.length && c1, detail: `${cases.length - bad.length}/${cases.length} 個情境正確；沒有時間資訊時的合併 ${c1}` };
});

/* ================================================================ C09 */
await check('C09', 'mergeSenseRecs：收藏保留、favAt 取最早；首次取最早、最近取最晚；作答紀錄時間參與判斷先後', () => {
  const cid = 'R111-0087-O', aid = 'R113-0041-O';
  const a = { id: cid, entryId: 'E00119', level: 4, fav: false, favAt: null, firstStudiedAt: 1000, lastStudiedAt: 2000, updatedAt: 2000 };
  const b = { id: aid, entryId: 'E00119', level: 2, fav: true, favAt: 1500, firstStudiedAt: 1200, lastStudiedAt: 3000, updatedAt: 3000 };
  const r1 = store.mergeSenseRecs(cid, [a, b]).rec;
  /* 作答紀錄顯示 canonical 在 4000 有操作（較晚）→ 採 canonical 的熟悉度 */
  const r2 = store.mergeSenseRecs(cid, [a, b], new Map([[cid, 4000]]));
  /* 時間未知（沒有學習時間）→ 較低 */
  const r3 = store.mergeSenseRecs(cid, [{ ...a, lastStudiedAt: null, firstStudiedAt: null }, { ...b, lastStudiedAt: null, firstStudiedAt: null }]);
  const ok = r1.id === cid && r1.level === 2 && r1.fav === true && r1.favAt === 1500 && r1.firstStudiedAt === 1000 && r1.lastStudiedAt === 3000 && r1.updatedAt === 3000
    && r2.rec.level === 4 && r2.rule === 'latest' && r3.rec.level === 2 && r3.rule === 'unknown-conservative';
  return { ok, detail: `一般：熟悉度 ${r1.level}、收藏 ${r1.fav}（${r1.favAt}）、首次 ${r1.firstStudiedAt}、最近 ${r1.lastStudiedAt}；作答紀錄較晚：${r2.rec.level}（${r2.rule}）；時間未知：${r3.rec.level}（${r3.rule}）` };
});

/* ================================================================ C10 */
await check('C10', '作答紀錄：cleanLog 改用 canonical 並保留 srcSenseId；冪等；logId 不變', () => {
  const raw = { logId: 'L-test-1', at: 1700000000000, source: 'flashcards', senseId: 'R113-0041-O', entryId: 'E00119', rating: 'good', levelBefore: 1, levelAfter: 3, mode: 'en-zh', cardUnit: 'sense', cardKey: 'R113-0041-O', sessionId: 'S1' };
  const c1 = RL.cleanLog(raw), c2 = RL.cleanLog(c1), c3 = RL.cleanLog(c2);
  /* 字義欄位重複套用不變；整筆在第二次之後固定（elapsedMs 的 null→0 是 v8.2.4 以前就有的正規化） */
  const same = c2.senseId === c1.senseId && c2.srcSenseId === c1.srcSenseId && c2.logId === c1.logId && JSON.stringify(c2) === JSON.stringify(c3);
  const plain = RL.cleanLog({ ...raw, senseId: 'R111-0087-O', logId: 'L-test-2' });
  const srs = RL.cleanLog({ ...raw, source: 'srs', rating: 'easy', queue: 'review', logId: 'L-test-3' });
  const ok = c1.senseId === 'R111-0087-O' && c1.srcSenseId === 'R113-0041-O' && c1.logId === raw.logId && c1.at === raw.at && same && !('srcSenseId' in plain) && srs.senseId === 'R111-0087-O' && srs.srcSenseId === 'R113-0041-O';
  return { ok, detail: `R113-0041-O → ${c1.senseId}（srcSenseId ${c1.srcSenseId}）；重複套用相同 ${same}；canonical 本身不加 srcSenseId ${!('srcSenseId' in plain)}` };
});

/* ================================================================ C11 */
await check('C11', '學習計畫：範圍去重、基準熟悉度取較保守者、統計重算；重複套用相同', () => {
  const p = { id: 'PTEST0001', goal: 'custom', mode: 'custom', dates: { start: '2026-12-01', end: '2027-01-20' }, senseIds: ['R111-0087-O', 'R111-0102-O', 'R113-0041-O', 'R113-0103-O', 'R111-0102-X1'], baseline: { at: 1, levels: '30214', counts: { levels: [1, 1, 1, 1, 1], senses: 5 } }, createdAt: 1, updatedAt: 1 };
  const s1 = PM.sanitizePlan(p), s2 = PM.sanitizePlan(s1);
  /* R113-0041-O→R111-0087-O（3 與 2 → 2）；R113-0103-O→R111-0102-X1（1 與 4 → 1） */
  const ok = s1 && JSON.stringify(s1.senseIds) === JSON.stringify(['R111-0087-O', 'R111-0102-O', 'R111-0102-X1']) && s1.baseline.levels === '201'
    && s1.baseline.counts.senses === 3 && JSON.stringify(s1.baseline.counts.levels) === JSON.stringify([1, 1, 1, 0, 0]) && JSON.stringify(s1) === JSON.stringify(s2);
  return { ok, detail: `範圍 ${s1 && s1.senseIds.join(',')}；基準 ${s1 && s1.baseline.levels}；統計 ${s1 && JSON.stringify(s1.baseline.counts)}；冪等 ${JSON.stringify(s1) === JSON.stringify(s2)}` };
});

/* ================================================================ C12 */
await check('C12', '單字本／筆記／標籤：舊 ID 換成 canonical 並去重；兩筆筆記合併不遺失文字；標籤取聯集', () => {
  const l = MM.cleanList({ id: 'LTEST0001', name: 't', items: [{ k: 's', id: 'R111-0087-O', at: 1 }, { k: 's', id: 'R113-0041-O', at: 2 }, { k: 'e', id: 'E00119', at: 3 }, { k: 's', id: 'R113-0103-O', at: 4 }], createdAt: 1, updatedAt: 1 });
  const ids = l.items.map(i => i.k + ':' + i.id);
  const notes = {
    's:R111-0087-O': MM.cleanNote('s:R111-0087-O', { f: { note: '111 的筆記', mnemonic: '口訣A' }, ex: [{ en: 'A1', zh: '甲' }, { en: 'A2', zh: '' }, { en: 'A3', zh: '' }], createdAt: 10, updatedAt: 20 }),
    's:R113-0041-O': MM.cleanNote('s:R113-0041-O', { f: { note: '113 的筆記', mnemonic: '口訣A', teacher: '老師說' }, ex: [{ en: 'A1', zh: '甲' }, { en: 'B1', zh: '' }, { en: 'B2', zh: '' }, { en: 'B3', zh: '' }], createdAt: 5, updatedAt: 30 }),
    'e:E00119': MM.cleanNote('e:E00119', { f: { note: '詞條筆記' }, ex: [], createdAt: 1, updatedAt: 1 }),
  };
  const r = MM.canonNotes(notes).map;
  const n = r['s:R111-0087-O'];
  const allText = JSON.stringify(n);
  const textOk = ['111 的筆記', '113 的筆記', '口訣A', '老師說', 'A1', 'A2', 'A3', 'B1', 'B2', 'B3'].every(t => allText.includes(t)) && (allText.match(/口訣A/g) || []).length === 1;
  const keys = Object.keys(r).sort().join(',');
  const again = MM.canonNotes(r).map;
  const links = MM.canonLinks({ 's:R111-0087-O': { t: ['T-exam'], u: 5 }, 's:R113-0041-O': { t: ['T-again', 'T-exam'], u: 9 } }).map;
  const parsed = MM.parseMine({ lists: [l], notes: Object.values(notes), tagDefs: [], tagLinks: [{ k: 's:R113-0041-O', t: ['T-rare'], u: 3 }] });
  const ok = JSON.stringify(ids) === JSON.stringify(['s:R111-0087-O', 'e:E00119', 's:R111-0102-X1']) && keys === 'e:E00119,s:R111-0087-O' && textOk && n.ex.length === 5 && n.updatedAt === 30 && n.createdAt === 5
    && JSON.stringify(again) === JSON.stringify(r) && JSON.stringify(links['s:R111-0087-O'].t.sort()) === JSON.stringify(['T-again', 'T-exam']) && links['s:R111-0087-O'].u === 9 && !links['s:R113-0041-O']
    && parsed.tagLinks['s:R111-0087-O'] && !parsed.tagLinks['s:R113-0041-O'] && parsed.notes['s:R111-0087-O'];
  return { ok, detail: `單字本項目 ${ids.join(' ')}；筆記鍵 ${keys}；全部文字保留 ${textOk}（例句 ${n.ex.length} 句＋其餘寫入筆記）；冪等 ${JSON.stringify(again) === JSON.stringify(r)}；標籤 ${links['s:R111-0087-O'].t.join('、')}` };
});

/* ================================================================ C13 */
await check('C13', '測驗紀錄：cleanResult 改用 canonical 並保留 srcSenseId；錯題筆記與複習清單去重', () => {
  const r = qstore.cleanResult({ resultId: 'QZ1-1', attemptId: 'QZ1', at: 1700000000000, senseId: 'R113-0041-O', type: 'meaning-choice', outcome: 'wrong', verdict: 'wrong', questionId: 'meaning-choice:R113-0041-O', source: 'lexicon-auto' });
  const r2 = qstore.cleanResult(r);
  const notes = qstore.canonNotes({ 'R111-0087-O': { note: '甲', reasons: ['meaning'], updatedAt: 1 }, 'R113-0041-O': { note: '乙', reasons: ['spelling'], updatedAt: 2 } }).notes;
  const lists = qstore.canonLists([{ id: 'QL1', name: 'x', senseIds: ['R111-0087-O', 'R113-0041-O', 'R113-0103-O'], createdAt: 1, updatedAt: 1 }]).lists;
  const nk = Object.keys(notes);
  const ok = r && r.senseId === 'R111-0087-O' && r.srcSenseId === 'R113-0041-O' && r.questionId === 'meaning-choice:R113-0041-O' && JSON.stringify(r) === JSON.stringify(r2)
    && nk.length === 1 && nk[0] === 'R111-0087-O' && /甲/.test(notes[nk[0]].note) && /乙/.test(notes[nk[0]].note) && notes[nk[0]].reasons.length === 2 && lists[0] && JSON.stringify(lists[0].senseIds) === JSON.stringify(['R111-0087-O', 'R111-0102-X1']);
  return { ok, detail: `結果 ${r && r.senseId}（src ${r && r.srcSenseId}，題目 ID 不變）；錯題筆記鍵 ${nk.join(',')}（${JSON.stringify(notes[nk[0]] || {}).slice(0, 80)}）；清單 ${lists[0] && lists[0].senseIds.join(',')}` };
});

/* ================================================================ C14 */
await check('C14', '智慧複習排程與練習進度：舊 ID 換成 canonical 並保留較完整的一筆', async () => {
  const E = await mod('js/srs/engine.js');
  const st = (id, last, reviews) => ({ senseId: id, entryId: 'E00119', mem: { due: last + 86400000, s: 3, d: 5, st: 2, reps: reviews, lapses: 0, lr: last }, reviews, lastReviewAt: last, basis: { n: reviews, lastAt: last }, updatedAt: last });
  const p = E.parseSrs({ states: [st('R111-0087-O', 1000, 2), st('R113-0041-O', 5000, 4), st('R111-0102-O', 3000, 1)] });
  const ids = p.states.map(s => s.senseId).sort();
  const call = p.states.find(s => s.senseId === 'R111-0087-O');
  const fs = FS.sanitizeSession({ v: 1, id: 'Sx', status: 'active', cards: [{ k: 'R113-0041-O', u: 's', e: 'E00119', s: ['R113-0041-O'], m: 'en-zh' }, { k: 'E00119', u: 'e', e: 'E00119', s: ['R111-0087-O', 'R113-0041-O', 'R111-0087-X1'], m: 'en-zh' }], results: [null, null], pos: 0 });
  const ss = SS.sanitizeSession({ v: 1, id: 'Rx', kind: 'today', status: 'active', cards: [{ u: 'c1', sid: 'R113-0041-O', eid: 'E00119', q: 'review' }], results: {}, pos: 0 });
  const ok = p.invalid === 0 && ids.join() === 'R111-0087-O,R111-0102-O' && call && call.reviews === 4
    && fs && fs.cards[0].s.join() === 'R111-0087-O' && fs.cards[0].k === 'R111-0087-O' && fs.cards[1].s.join() === 'R111-0087-O,R111-0087-X1' && fs.cards.length === 2
    && ss && ss.cards[0].sid === 'R111-0087-O';
  return { ok, detail: `匯入排程 ${ids.join(',')}（call for 保留較新、複習 ${call && call.reviews} 次的一筆）；單字卡進度 ${fs && fs.cards.map(c => c.s.join('+')).join(' | ')}；智慧複習進度 ${ss && ss.cards[0].sid}` };
});

/* ================================================================ C15 */
await check('C15', '自我測驗：學習單位可用任一年度題目；同一份測驗同一學習單位最多一題；題目記錄原始字義 ID', async () => {
  await bank.loadBase();
  await bank.loadTypes(T.AUTO_TYPES);
  const any = (sid, t) => C.membersOf(sid).some(m => bank.hasAuto(m, t));
  const multi = data.entries.flatMap(e => e.senses).filter(u => (u._.members || []).length > 1);
  const mismatch = multi.filter(u => T.AUTO_TYPES.some(t => B.hasAutoUnit(u.senseId, t) !== any(u.senseId, t))).length;
  const scope = data.entries.flatMap(e => e.senses.map(s => ({ s, e })));
  const cfg = { ...B.defaultConfig(), mode: 'mixed', types: T.AUTO_TYPES.slice(), size: 'custom', customSize: 200 };
  const avail = B.availability(scope, { speech: false });
  let dup = 0, total = 0, rawIds = 0, aliasQ = 0;
  for (let i = 0; i < 6; i++) {
    const built = B.buildQuiz({ data, cfg, scope, avail, seed: 'c15-' + i });
    const ids = [];
    built.questions.forEach(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId]).forEach(id => ids.push(C.canonId(id))));
    dup += ids.length - new Set(ids).size;
    total += built.questions.length;
    built.questions.forEach(q => { if (q.type !== 'matching') { if (data.rawSenseById.has(q.senseId)) rawIds++; if (C.isAlias(q.senseId)) aliasQ++; } });
  }
  /* 只能在 113 出題的學習單位（canonical 在 111）：call for「需要」的題目可以使用 */
  const callQ = T.AUTO_TYPES.filter(t => B.hasAutoUnit('R111-0087-O', t));
  return { ok: mismatch === 0 && dup === 0 && total > 0 && rawIds > 0 && callQ.length > 0, detail: `合併單位 ${multi.length} 個的題型可用性一致（不符 ${mismatch}）；6 份測驗共 ${total} 題，同一學習單位重複 ${dup}；題目記錄原始字義 ID ${rawIds} 題（其中舊 ID ${aliasQ} 題）；call for 可用題型 ${callQ.length} 種` };
});

/* ================================================================ C16 */
await check('C16', '學習分析：v8.3.0 以前的每日熟悉度快照（原始 ID 排列）對應到學習單位、不重複計算', () => {
  const dims = FACTS.buildDims(data);
  const ids = [...RAW.keys()];
  /* 舊快照：call for 兩個年度的「需要」分別為 4 與 2 → 合併後算一個、取較保守的 2 */
  const lv = ids.map(id => (id === 'R111-0087-O' ? '4' : id === 'R113-0041-O' ? '2' : '0')).join('');
  const snap = { order: 'old-order', ids, levels: lv };
  const scope = { mask: dims.list.map(() => 1) };
  const dist = MET.snapshotDist(snap, dims, scope, new Map());
  const total = dist ? dist.reduce((a, b) => a + b, 0) : -1;
  const ok = dist && total === EXPECT.units && dist[2] === 1 && dist[4] === 0 && dist[0] === EXPECT.units - 1;
  return { ok, detail: `分布 ${JSON.stringify(dist)}（合計 ${total}）` };
});

/* ================================================================ C17 */
await check('C17', '版本與離線清單：site 8.3.0 以上、changelog 一致、sw.js 含 canonical-senses.json、build_offline --check 與介面用字通過', () => {
  const site = readFileSync(resolve(lab, 'js/site.js'), 'utf8');
  const ver = (site.match(/version:\s*'([^']+)'/) || [])[1];
  const phase = (site.match(/phase:\s*'([^']+)'/) || [])[1];
  const cl = readJSON('data/changelog.json').versions[0];
  const sw = readFileSync(resolve(lab, 'sw.js'), 'utf8');
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const ui = spawnSync(process.execPath, [resolve(lab, 'tests/check-ui-text.mjs')], { cwd: repo, encoding: 'utf8' });
  const noName = !/Howard|張/.test(JSON.stringify(cl));
  /* v8.3.1：之後的版本只要求版本號 ≥ 8.3.0 且 SITE.phase 為「Phase <版本>」短格式 */
  const geq = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; };
  const ok = geq(ver, '8.3.0') && phase === `Phase ${ver}` && cl.version === ver && /"data\/canonical-senses\.json"/.test(sw) && !/data\/canonical\//.test(sw) && chk.status === 0 && ui.status === 0 && noName;
  return { ok, detail: `site ${ver}（${phase}）、changelog ${cl.version}（不含開發者姓名 ${noName}）；sw 含對照檔 ${/canonical-senses/.test(sw)}、不含建置檔 ${!/data\/canonical\//.test(sw)}；build_offline --check ${chk.status === 0 ? '通過' : '失敗'}；介面用字 ${ui.status === 0 ? '通過' : '失敗：' + ui.stdout.slice(-200)}` };
});

/* ================================================================ C18 */
await check('C18', '儲存：IndexedDB 仍為 v1、備份格式仍為 v6；新增的儲存操作只在 canonmigrate.js（整合標記與整合前備份，專案前綴）；沒有清除全部資料、刪除資料庫或快取', () => {
  const BASE = process.env.C18_BASE || 'd48a48d';
  const diff = execFileSync('git', ['diff', BASE, '--', 'lab/js', 'lab/index.html'], { cwd: repo, maxBuffer: 512 * 1024 * 1024 }).toString().split('\n');
  let file = '';
  const hits = [];
  diff.forEach(l => {
    if (l.startsWith('+++ ')) { file = l.slice(6); return; }
    if (l.startsWith('+') && /localStorage\.clear|caches\.delete|deleteDatabase|\.unregister\(|indexedDB\.open|LS_PREFIX \+|localStorage\.(set|remove)Item/.test(l)) hits.push({ file, l });
  });
  /* v8.6.0：複合欄位舊熟悉度的保留區（store.js 的 LS_LEGACY：只在 IndexedDB 不能用時寫入，清除全部資料時一併清除） */
  const outside = hits.filter(h => h.file !== 'lab/js/canonmigrate.js' && !(h.file === 'lab/js/store.js' && /LS_LEGACY/.test(h.l)));
  const banned = hits.filter(h => /localStorage\.clear|caches\.delete|deleteDatabase|\.unregister\(/.test(h.l));
  const keys = [...new Set(hits.map(h => (h.l.match(/LS_PREFIX \+ '([^']+)'/) || [])[1]).filter(Boolean))].sort();
  const ok = store.DB_VERSION === 1 && store.EXPORT_FORMAT_VERSION === 6 && !outside.length && !banned.length && JSON.stringify(keys) === JSON.stringify(['canonical.backup.v1', 'canonical.legacy.v1', 'canonical.migration.v1']);
  return { ok, detail: `IndexedDB v${store.DB_VERSION}、備份 v${store.EXPORT_FORMAT_VERSION}；新增儲存操作 ${hits.length} 行（canonmigrate.js 以外 ${outside.length}）；新增 localStorage 鍵 ${keys.map(k => 'gsatVocabLab.' + k).join('、')}；清除／刪除 ${banned.length}` };
});

const fail = results.filter(r => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} 通過`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
process.exit(fail.length ? 1 : 0);
