/* ==========================================================================
   v8.4.1 單元測試：字庫搜尋依符合程度排列（完全相同的單字排最前）（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-v8-4-1.mjs [lab/data/lexicon.json]
   範圍：
     R01 Howard 回報的情況：搜尋 secure（含「字義：尚未學習」篩選）→ secure 第 1、mechanism（只有例句的 securely）第 2
     R02 全部 868 個詞條：以詞條本身搜尋，所有英文單字完全相同的詞條都排在最前面（5 種排序方式、加上字義篩選）
     R03 符合程度不會遞減；同一程度內仍依使用者選的排序方式（字母正反序、年度、頻率、熟悉度）
     R04 搜尋結果的詞條、字義、詞條數與字義數和 v8.4.0（b24d114）完全相同：英文、中文、詞性、例句、來源、各種範圍與篩選
     R05 沒有搜尋字時，9 種排序方式的順序與 v8.4.0 逐項相同，也不加上 rank
     R06 中文意思完全相同（「獲得、確保」的「確保」）排在只包含搜尋字的前面
     R07 字義列出的英文詞形完全相同（absolutely → absolute 的字義）排在開頭相同、包含搜尋字的前面
     R08 只看勾選的搜尋範圍：只勾「例句」時全部是「只有例句符合」，順序與 v8.4.0 相同
     R09 只看通過其他篩選條件的字義：被篩掉的字義不會讓詞條排到前面
     R10 效能：868 個詞條逐一搜尋平均在 10 ms 內，tion 這類大量結果在 50 ms 內
     R11 版本與範圍：site.js 8.4.1、changelog 一致、build_offline --check 與介面用字檢查通過；
         字庫、原始 HTML、題庫、canonical 對照沒有改動；網站程式只改 search.js、views/library.js、site.js，沒有新增任何儲存操作
   需要 git（R04、R05、R08、R11 以 v8.4.0＝b24d114 為基準）。ONLY=R01,R02 只跑指定項目。
   v8.8.0：feature 改為人工確認的 4 種用法（句型、例句中文校訂、複合欄位出處），舊程式不認得這些欄位，
     R04 比對時排除人工確認的詞條（另由 unit-v8-8-0／e2e-v8-8-0 驗證）；R11 的資料檢查改為 v8.4.1 發布範圍（b24d114..4a5199f）。
   ========================================================================== */
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
const OLD_REF = process.env.OLD_REF || 'b24d114';   // v8.4.0（PR #22 合併）

/* 網站模組用相對網址 fetch 資料檔：在 Node 中改讀 lab/ 底下的檔案 */
globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const mod = (root, p) => import(pathToFileURL(resolve(root, p)).href);

/* 新版（目前的程式） */
const D = await mod(lab, 'js/data.js');
const S = await mod(lab, 'js/search.js');
const UI = await mod(lab, 'js/ui.js');
const data = await D.loadData();

/* 舊版 v8.4.0：從 git 取出 lab/js 到暫存資料夾，各自載入一份資料（兩份互不影響） */
const oldDir = mkdtempSync(join(tmpdir(), 'v841-old-'));
execFileSync('tar', ['-x', '-C', oldDir], { input: git('archive', OLD_REF, 'lab/js') });
const oldLab = join(oldDir, 'lab');
const OD = await mod(oldLab, 'js/data.js');
const OS = await mod(oldLab, 'js/search.js');
const odata = await OD.loadData();

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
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
const st = (q, extra = {}) => S.sanitizeState({ ...S.defaultState(), q, ...extra });
const run = (q, extra, opts) => S.filterAndSort(data, st(q, extra), opts);
const runOld = (q, extra, opts) => OS.filterAndSort(odata, OS.sanitizeState({ ...OS.defaultState(), q, ...extra }), opts);
const norm = t => UI.normalizeForMatch(String(t || '')).trim();
/* 詞條的英文寫法（測試自行由 lexicon.json 計算：詞條、變化形、原始寫法、題目中的字形） */
const formsOf = new Map(lex.entries.map(e => [e.entryId, new Set([e.headword, ...(e.variants || []), ...e.sources.map(s => s.headwordRaw), ...e.sources.map(s => s.surfaceForm)].filter(Boolean).map(norm))]));
const ids = r => r.items.map(it => it.e.entryId);
const SORT_KEYS = S.SORTS.map(s => s.key);

/* ================================================================ R01 */
await check('R01', 'Howard 回報：搜尋 secure（字義：尚未學習）→ secure 第 1、mechanism 第 2', () => {
  const det = [];
  let ok = true;
  for (const extra of [{}, { levels: [0] }]) {
    const r = run('secure', extra);
    const words = r.items.map(it => it.e.headword);
    const old = runOld('secure', extra).items.map(it => it.e.headword);
    if (!(words[0] === 'secure' && words[1] === 'mechanism' && r.items[0].rank === 0 && r.items[1].rank === 6 && r.ranked === true)) ok = false;
    if (r.entryCount !== 2 || r.senseCount !== runOld('secure', extra).senseCount) ok = false;
    det.push(`${extra.levels ? '字義：尚未學習' : '無篩選'}：v8.4.0 ${old.join('、')} → v8.4.1 ${words.join('、')}（${r.entryCount} 詞條／${r.senseCount} 字義；rank ${r.items.map(it => it.rank).join(',')}）`);
  }
  return { ok, detail: det.join('；') };
});

/* ================================================================ R02 */
await check('R02', '全部 868 個詞條：以詞條本身搜尋時，英文單字完全相同的詞條都排在最前面（5 種排序、加上字義篩選）', () => {
  const bad = [];
  let n = 0;
  const cases = [{ sort: 'alpha' }, { sort: 'alphaDesc' }, { sort: 'levelDesc' }, { sort: 'freq' }, { sort: 'random', seed: 7 }, { levels: [0] }, { kinds: ['original'] }];
  for (const e of lex.entries) {
    const nq = norm(e.headword);
    for (const extra of cases) {
      const r = run(e.headword, extra);
      n++;
      const exact = r.items.filter(it => formsOf.get(it.e.entryId) && formsOf.get(it.e.entryId).has(nq)).map(it => it.e.entryId);
      const head = ids(r).slice(0, exact.length);
      const firstOk = r.items.length > 0 && formsOf.get(r.items[0].e.entryId).has(nq);
      const allRank0 = r.items.every(it => (it.rank === 0) === exact.includes(it.e.entryId));
      const inList = r.items.some(it => it.e.entryId === e.entryId) || extra.kinds;   // 原題義篩選可能把只有延伸義的詞條篩掉
      if (!firstOk && inList || head.join() !== exact.join() || !allRank0) bad.push(`${e.headword}（${JSON.stringify(extra)}）→ ${r.items.slice(0, 3).map(it => it.e.headword + ':' + it.rank).join(' | ')}`);
    }
  }
  return { ok: bad.length === 0 && n === lex.entries.length * cases.length, detail: `${n} 次搜尋；不符合 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}` };
});

/* ================================================================ R03 */
await check('R03', '符合程度不遞減；同一程度內仍依使用者選的排序方式', () => {
  const bad = [];
  const qs = ['take', 'part', 'tion', 'secur', 're', 'ab', 'a', 'match', 'adv.', '確保', '安全', '113學測', 'environment', 'the'];
  const lvl = it => it.e._.alphaRank;   // alpha 的比較鍵
  const cmp = {
    alpha: (x, y) => lvl(x) < lvl(y),
    alphaDesc: (x, y) => lvl(x) > lvl(y),
    yearNew: (x, y) => x.e._.maxYear >= y.e._.maxYear,
    freq: (x, y) => x.e._.freq >= y.e._.freq,
    yearOld: (x, y) => x.e._.orderOld <= y.e._.orderOld,
  };
  let pairs = 0;
  for (const q of qs) for (const sort of Object.keys(cmp)) {
    const r = run(q, { sort });
    for (let i = 1; i < r.items.length; i++) {
      const a = r.items[i - 1], b = r.items[i];
      if (a.rank > b.rank) bad.push(`${q}/${sort} 第 ${i} 項 rank ${a.rank}>${b.rank}`);
      else if (a.rank === b.rank) { pairs++; if (!cmp[sort](a, b)) bad.push(`${q}/${sort} ${a.e.headword}→${b.e.headword}`); }
    }
  }
  /* 隨機排序：同一個種子結果相同，換種子會改變同一程度內的順序 */
  const r1 = ids(run('tion', { sort: 'random', seed: 3 })), r2 = ids(run('tion', { sort: 'random', seed: 3 })), r3 = ids(run('tion', { sort: 'random', seed: 4 }));
  const rnd = r1.join() === r2.join() && r1.join() !== r3.join();
  return { ok: !bad.length && rnd && pairs > 1000, detail: `${qs.length} 個搜尋字 × 5 種排序，比較 ${pairs} 對同程度相鄰詞條；不符合 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}；隨機排序可重現 ${rnd}` };
});

/* ================================================================ R04 */
const scopeSets = [['en', 'zh', 'pos', 'ex', 'src'], ['en'], ['zh'], ['pos'], ['ex'], ['src'], ['en', 'ex'], ['zh', 'ex']];
const filterSets = [{}, { levels: [0] }, { kinds: ['extended'] }, { years: [113] }, { parts: ['vocab'] }, { posGroups: ['v'] }, { multiPos: true }, { minSenses: 3 }];
await check('R04', '搜尋結果的詞條、字義與數量和 v8.4.0 完全相同（英文、中文、詞性、例句、來源，各種範圍與篩選）', () => {
  const qs = new Set();
  lex.entries.forEach(e => qs.add(e.headword));
  lex.entries.forEach((e, i) => { if (i % 4 === 0) e.senses.forEach(s => { const z = String(s.meaning || s.gloss || '').split(/[、，；;]/)[0].trim(); if (z) qs.add(z); }); });
  ['adj', 'adv.', '形容詞', '動詞', 'n.', 'vt.', 'phr', '113學測', '綜合測驗', '20C', '混合題', 'environment', 'the', 'people', 'tion', 'secur', 're', 'ab', 'a', "don't", 'don’t', '<img>', '  secure  ', 'SECURE', '確保', '安全'].forEach(q => qs.add(q));
  const list = [...qs];
  const bad = [];
  let n = 0;
  /* v8.8.0：人工確認用法的詞條（feature）不比較 */
  const CUR = new Set(data.entries.filter(e => e._ && e._.curated).map(e => e.entryId));
  const strip = r => { const its = r.items.filter(it => !CUR.has(it.e.entryId)); const cut = r.items.filter(it => CUR.has(it.e.entryId)); return { items: its, entryCount: r.entryCount - cut.length, senseCount: r.senseCount - cut.reduce((t, it) => t + (it.matched ? it.matched.size : (it.e.senses || []).length), 0) }; };
  const cmpRun = (q, extra, opts = {}) => {
    const a = strip(run(q, extra, opts)), b = strip(runOld(q, extra, opts));
    n++;
    const ma = new Map(a.items.map(it => [it.e.entryId, it.matched ? [...it.matched].sort().join() : '*']));
    const mb = new Map(b.items.map(it => [it.e.entryId, it.matched ? [...it.matched].sort().join() : '*']));
    const same = a.entryCount === b.entryCount && a.senseCount === b.senseCount && ma.size === mb.size && [...mb].every(([k, v]) => ma.get(k) === v);
    if (!same) bad.push(`「${q}」${JSON.stringify(extra)}：${a.entryCount}/${a.senseCount} vs 舊 ${b.entryCount}/${b.senseCount}`);
  };
  list.forEach(q => cmpRun(q, {}));
  ['secure', 'take', '確保', 'adv.', '113學測', 'environment', 'tion', 'a'].forEach(q => scopeSets.forEach(scopes => filterSets.forEach(f => cmpRun(q, { scopes, ...f }))));
  /* 我的單字本（forceFav）與自訂單字本（base） */
  const base = new Map(lex.entries.slice(0, 120).map(e => [e.entryId, new Set(data.byId.get(e.entryId).senses.slice(0, 1).map(s => s.senseId))]));
  ['secure', 'a', 'the', '的'].forEach(q => { cmpRun(q, {}, { forceFav: true }); cmpRun(q, {}, { base }); });
  return { ok: !bad.length && n > 1500, detail: `${n} 組比較（${list.length} 個搜尋字、排除人工確認詞條 ${CUR.size} 個、${scopeSets.length} 種範圍 × ${filterSets.length} 種篩選、單字本）；不同 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}` };
});

/* ================================================================ R05 */
await check('R05', '沒有搜尋字時 9 種排序的順序與 v8.4.0 逐項相同，也不加上 rank', () => {
  const bad = [];
  for (const sort of SORT_KEYS) for (const extra of [{}, { levels: [0] }, { years: [112] }, { letter: 's' }]) for (const q of ['', '   ']) {
    const a = run(q, { sort, seed: 11, ...extra }), b = runOld(q, { sort, seed: 11, ...extra });
    if (ids(a).join() !== ids(b).join() || a.items.some(it => 'rank' in it) || a.ranked !== false) bad.push(`${sort} ${JSON.stringify(extra)} q=${JSON.stringify(q)}`);
  }
  return { ok: !bad.length && SORT_KEYS.length === 9, detail: `${SORT_KEYS.length} 種排序 × 4 種篩選 × 2；不同 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}` };
});

/* ================================================================ R06 */
await check('R06', '中文意思完全相同的排在只包含搜尋字的前面（確保 → secure）', () => {
  const r = run('確保');
  /* 測試自行由 lexicon.json 計算：字義文字以非中文字元切開，任一項等於搜尋字 */
  const items = t => String(t || '').split(/[^\u3400-\u9fff\uf900-\ufaff]+/).filter(Boolean);
  const exactIds = q => new Set(data.entries.filter(e => e.senses.some(u => (u._.members || [u.senseId]).some(id => { const raw = data.rawSenseById.get(id); return raw && items(raw.text).includes(q); }))).map(e => e.entryId));
  const bad = [];
  let tested = 0;
  const sample = [...new Set(lex.entries.flatMap(e => e.senses.flatMap(s => items(s.text))))].filter(t => t.length >= 2).filter((t, i) => i % 7 === 0);
  for (const q of ['確保', '放棄', '經濟', ...sample]) {
    const rr = run(q, { scopes: ['zh'] });
    const ex = exactIds(q);
    tested++;
    const rank1 = new Set(rr.items.filter(it => it.rank <= 1).map(it => it.e.entryId));
    const firstN = ids(rr).slice(0, ex.size);
    if ([...ex].some(id => !rank1.has(id)) || [...rank1].some(id => !ex.has(id)) || firstN.some(id => !ex.has(id))) bad.push(`${q}：預期 ${ex.size}、rank≤1 ${rank1.size}`);
  }
  const ok = r.items[0].e.headword === 'secure' && r.items[0].rank === 1 && !bad.length;
  return { ok, detail: `確保：${r.items.slice(0, 4).map(it => it.e.headword + ':' + it.rank).join(' | ')}…；另以 ${tested} 個中文意思（只勾「中文意思」）檢查，不符合 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}` };
});

/* ================================================================ R07 */
await check('R07', '字義列出的英文詞形完全相同排在開頭相同與包含的前面（absolutely → absolute）', () => {
  const bad = [];
  const forms = [];
  lex.entries.forEach(e => e.senses.forEach(s => { if (s.form) forms.push({ e, f: s.form }); }));
  for (const { e, f } of forms) {
    const r = run(f);
    const nq = norm(f);
    const pos = ids(r).indexOf(e.entryId);
    const it = r.items[pos];
    const exact0 = r.items.filter(x => formsOf.get(x.e.entryId) && formsOf.get(x.e.entryId).has(nq)).length;
    const okRank = it && (it.rank === 0 || it.rank === 1);
    const before = r.items.slice(0, pos).every(x => x.rank <= 1);
    if (!okRank || !before || r.items.slice(0, exact0).some(x => x.rank !== 0)) bad.push(`${f}（${e.headword}）→ 位置 ${pos}、rank ${it && it.rank}`);
  }
  const a = run('absolutely');
  return { ok: !bad.length && forms.length > 400 && a.items[0].e.headword === 'absolute' && a.items[0].rank === 1,
    detail: `${forms.length} 個字義詞形；不符合 ${bad.length}${bad.length ? '：' + bad.slice(0, 5).join('；') : ''}；absolutely → ${a.items.map(x => x.e.headword + ':' + x.rank).join(' | ')}` };
});

/* ================================================================ R08 */
await check('R08', '只看勾選的搜尋範圍：只勾「例句」時全部是「只有例句符合」，順序與 v8.4.0 相同', () => {
  const det = [];
  let ok = true;
  for (const q of ['secure', 'environment', 'take']) {
    const a = run(q, { scopes: ['ex'] }), b = runOld(q, { scopes: ['ex'] });
    const same = ids(a).join() === ids(b).join() && a.items.every(it => it.rank === 6);
    if (!same) ok = false;
    det.push(`${q} ${a.entryCount} 詞條${same ? '' : '（不同）'}`);
  }
  /* 只勾「中文意思」時英文搜尋字不會比對英文單字：secure 不會是 rank 0 */
  const z = run('secure', { scopes: ['zh'] });
  if (z.items.some(it => it.rank === 0)) ok = false;
  /* 取消「英文單字」：take 只能由中文、詞性、例句、來源符合 */
  const t = run('take', { scopes: ['zh', 'pos', 'ex', 'src'] });
  if (t.items.some(it => it.rank < 5)) ok = false;
  det.push(`只勾中文意思搜尋 secure：${z.entryCount} 詞條；不勾英文單字搜尋 take：rank ${[...new Set(t.items.map(it => it.rank))].join(',')}`);
  return { ok, detail: det.join('；') };
});

/* ================================================================ R09 */
await check('R09', '只看通過其他篩選條件的字義：被篩掉的字義不會讓詞條排到前面', () => {
  /* secure 的「獲得、確保」是原題義：只看延伸義時，secure 不能因為這個字義排在「中文意思完全相同」 */
  const sec = data.entries.find(e => e.headword === 'secure');
  const keySense = sec.senses.find(s => /確保/.test(s.text));
  const a = run('確保', { kinds: ['extended'] });
  const it = a.items.find(x => x.e.entryId === sec.entryId);
  const okA = keySense.kind === 'original' && (!it || it.rank > 1);
  /* 一般化：所有中文完全相同的情況，rank 1 只能來自 matched 字義 */
  const items = t => String(t || '').split(/[^\u3400-\u9fff\uf900-\ufaff]+/).filter(Boolean);
  let bad = 0, n = 0;
  for (const q of ['確保', '放棄', '經濟', '機械裝置', '安全', '獲得']) for (const f of filterSets) {
    const r = run(q, { scopes: ['zh'], ...f });
    r.items.forEach(x => {
      n++;
      const senses = x.e.senses.filter(s => !x.matched || x.matched.has(s.senseId));
      const has = senses.some(u => (u._.members || [u.senseId]).some(id => { const raw = data.rawSenseById.get(id); return raw && items(raw.text).includes(q); }));
      if ((x.rank === 1) !== has) bad++;
    });
  }
  return { ok: okA && bad === 0 && n > 50, detail: `只看延伸義搜尋「確保」：secure ${it ? 'rank ' + it.rank : '不在結果中'}（「${keySense.text}」是${keySense.kind === 'original' ? '原題義' : '延伸義'}）；${n} 個結果逐一檢查，不符合 ${bad}` };
});

/* ================================================================ R10 */
await check('R10', '效能：868 個詞條逐一搜尋平均 10 ms 內；大量結果（tion、a）50 ms 內', () => {
  let t = performance.now();
  lex.entries.forEach(e => run(e.headword));
  const avg = (performance.now() - t) / lex.entries.length;
  const big = {};
  for (const q of ['tion', 'a', 'e', '的']) { t = performance.now(); const r = run(q); big[q] = [(performance.now() - t), r.entryCount]; }
  const ok = avg < 10 && Object.values(big).every(([ms]) => ms < 50);
  return { ok, detail: `平均 ${avg.toFixed(2)} ms；${Object.entries(big).map(([q, [ms, c]]) => `${q} ${c} 詞條 ${ms.toFixed(1)} ms`).join('、')}` };
});

/* ================================================================ R11 */
await check('R11', '版本與範圍：site ≥ 8.4.1、changelog、離線清單、介面用字；資料與題庫沒改；v8.4.1 只改 3 個網站程式、沒有新增儲存操作', () => {
  const site = readFileSync(resolve(lab, 'js/site.js'), 'utf8');
  const ver = (/version:\s*'([^']+)'/.exec(site) || [])[1];
  const cl = JSON.parse(readFileSync(resolve(lab, 'data/changelog.json'), 'utf8'));
  const off = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const ui = spawnSync(process.execPath, [resolve(lab, 'tests/check-ui-text.mjs')], { cwd: repo, encoding: 'utf8' });
  /* v8.5.0 起：網站版本較新時，「只改 3 個網站程式」改為檢查 v8.4.1 發布時（main 4a5199f）的修改範圍；版本與 changelog 改為 ≥ 8.4.1 且一致 */
  const geq = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return true; };
  const later = ver !== '8.4.1';
  const REL = later ? [process.env.REL_REF || '4a5199f'] : [];
  const dataDiff = git('diff', '--name-only', OLD_REF, ...REL, '--', '111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html', 'lab/data/lexicon.json', 'lab/data/quiz', 'lab/data/supplement', 'lab/data/canonical', 'lab/data/canonical-senses.json', 'lab/data/years', 'lab/data/index.json', 'lab/data/id-registry.json').toString().trim();
  const jsDiff = git('diff', '--name-only', OLD_REF, ...REL, '--', 'lab/js', 'lab/index.html').toString().trim().split('\n').filter(Boolean).sort();
  const patch = git('diff', OLD_REF, ...REL, '--', 'lab/js/search.js', 'lab/js/views/library.js').toString().split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).join('\n');
  const storage = /localStorage|sessionStorage|indexedDB|store\.change|saveViewState|setSetting|\.put\(|\.delete\(/.test(patch);
  const ok = geq(ver, '8.4.1') && cl.versions[0].version === ver && cl.versions.some(v => v.version === '8.4.1') && off.status === 0 && ui.status === 0 && !dataDiff
    && jsDiff.join() === ['lab/js/search.js', 'lab/js/site.js', 'lab/js/views/library.js'].join() && !storage;
  return { ok, detail: `site ${ver}、changelog ${cl.versions[0].version}；${off.stdout.trim().split('\n').pop()}；介面用字 ${ui.status === 0 ? '通過' : '失敗 ' + ui.stdout.slice(-200)}；資料／題庫變更：${dataDiff || '無'}；v8.4.1 程式變更${later ? `（${OLD_REF}..${REL[0]}）` : ''}：${jsDiff.join('、')}；新增儲存操作：${storage ? '有' : '無'}` };
});

rmSync(oldDir, { recursive: true, force: true });
const fail = results.filter(r => !r.ok).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
