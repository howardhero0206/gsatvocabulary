/* ==========================================================================
   v8.8.0 單元測試：feature 的用法整併（人工確認的用法 curated）與熟悉度相容（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-v8-8-0.mjs [lab/data/lexicon.json]
   範圍：
     J01 原始資料不改：lexicon.json、111～115 原始 HTML 與 v8.5.0（017827a）相同；題庫只有 112 例句中文校訂（5 題 translation）
     J02 四種用法：順序、詞性、句型、中文與 Howard 指定的寫法相同；資料層 feature 只剩 4 個學習單位
     J03 字義分配：feature 14 個原始字義各屬唯一用法；3 個複合欄位依「例句的實際用法」歸屬，其他詞性用 covers 列出；「五官」列為待確認
     J04 出處與例句：每個出處保留年度、大題、題號、段落與原題義／延伸義／補充角色；及物義有 112、114、115 的例句；
         名詞「特徵、特色」有 115 原題義 feature of castles；「專題報導」保留現有出處；112 不及物義譯文已校訂、原譯保留
     J05 篩選：年度（112＝4、114＝3、115＝4 種用法）、大題、原題／延伸組合都能找到對應用法；搜尋 feature 顯示 4 種用法
     J06 ID 延續：v8.5.0 已發布的 2,454 個學習單位 ID 與 162 個對照在新版全部能查到；共用字義延續既有 canonical ID（R114-0128-X1 等），
         兩個舊學習單位整併為及物義時，舊 ID 由 registry.merged 永久對照
     J07 建置防呆（暫存副本，負面測試）：竄改整併紀錄、取消人工確認、漏分字義、詞性不符、例句譯文基準不符、自動合併清單誤用 feature 都會被擋下
     J08 熟悉度規則：只有 3 個複合欄位是 compound；pickLevel 處理同義舊紀錄衝突（最近一次操作優先、同時取保守）
     J09 舊紀錄相容（store，localStorage 模式）：同義舊紀錄合併、複合欄位原紀錄原樣保留且不轉移熟悉度、收藏跟著例句用法、重複執行不變；
         匯入 v8.5.0 備份同樣處理
     J10 單字卡、自我測驗、學習統計：同一用法只出現一次（112／114／115 範圍、全部範圍）
     J11 版本、離線清單、介面用字、儲存（IndexedDB v1、備份 v6 不變；新增鍵只有 canonicalLegacy／canonical.legacy.v1）
   需要 git（J01、J06 以 v8.5.0＝017827a 為基準）。ONLY=J01,J05 只跑指定項目。
   ========================================================================== */
import { readFileSync, existsSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
const OLD_REF = process.env.OLD_REF || '017827a';   // v8.5.0（PR #24 合併）
const DC = createRequire(import.meta.url)('./data-changes.cjs');

/* 網站模組在 Node 中執行：fetch 讀 lab/ 底下的檔案；store 只用 localStorage 替身（沒有 IndexedDB） */
globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const LSMAP = new Map();
globalThis.localStorage = { getItem: k => (LSMAP.has(k) ? LSMAP.get(k) : null), setItem: (k, v) => { LSMAP.set(k, String(v)); }, removeItem: k => { LSMAP.delete(k); }, key: i => [...LSMAP.keys()][i] || null, get length() { return LSMAP.size; } };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { addEventListener() {}, visibilityState: 'visible' };

const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));
const clone = x => JSON.parse(JSON.stringify(x));
const sha = b => createHash('sha256').update(b).digest('hex');

const D = await mod('js/data.js');
const C = await mod('js/canon.js');
const S = await mod('js/search.js');
const store = await mod('js/store.js');
const K = await mod('js/flashcards/deck.js');
const B = await mod('js/quiz/builder.js');
const T = await mod('js/quiz/types.js');
const bank = await mod('js/quiz/bank.js');
const PR = await mod('js/progress.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const CANON = readJSON('data/canonical-senses.json');
const DEC = readJSON('data/canonical/decisions.json');
const REGISTRY = readJSON('data/canonical/registry.json');
const data = D.buildData(clone(lex), null, null, CANON);
const OLD_CANON = JSON.parse(git('show', `${OLD_REF}:lab/data/canonical-senses.json`));
const OLD_REG = JSON.parse(git('show', `${OLD_REF}:lab/data/canonical/registry.json`));
const RAW = new Map(); lex.entries.forEach(e => e.senses.forEach(s => RAW.set(s.senseId, { s, e })));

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

/* feature 的原始字義與用法 */
const FEAT = 'E00329';
const VI = 'R112-0141-O', VT = 'R112-0141-X3', NT = 'R114-0128-X1', NS = 'R112-0141-X2';
const COMPOUND = ['R112-0141-X1', 'R115-0182-X1', 'R115-0223-X1'];
const HOWARD = [   // Howard 2026-12-18 指定的四種用法
  { id: VI, posRaw: 'vi.', pattern: 'feature in + 名詞', gloss: '在……中是顯眼或重要的一部分' },
  { id: VT, posRaw: 'vt.', pattern: 'feature + 名詞', gloss: '以……為特色、主打……、由……演出' },
  { id: NT, posRaw: 'n.', pattern: 'feature', gloss: '特徵、特色' },
  { id: NS, posRaw: 'n.', pattern: 'feature', gloss: '專題報導' },
];
const fe = data.byId.get(FEAT);
const unit = id => fe.senses.find(u => u.senseId === id);
const rawIds = [...RAW.values()].filter(x => x.e.entryId === FEAT).map(x => x.s.senseId);
const label = o => `${o.year}${o.part ? o.part.code : ''}${o.cover ? '(複合)' : ''}`;

/* ================================================================ J01 */
await check('J01', '原始資料不改：lexicon.json、原始 HTML 與 v8.5.0 相同；題庫只有核准的 112 例句中文校訂', () => {
  const cur = sha(readFileSync(lexPath));
  const old = sha(git('show', `${OLD_REF}:lab/data/lexicon.json`));
  const htmlDiff = git('diff', '--name-only', OLD_REF, '--', '111gsat.html', '112gsat.html', '113gsat.html', '114gsat.html', '115gsat.html').toString().trim();
  const quizBad = DC.quizChangesBeyondFixes(repo, OLD_REF);
  const quizFiles = git('diff', '--name-only', OLD_REF, '--', 'lab/data/quiz').toString().trim().split('\n').filter(Boolean);
  const qb = spawnSync(process.execPath, [resolve(lab, 'tools/build_quiz_bank.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const vi = RAW.get(VI).s;
  const ok = cur === old && !htmlDiff && !quizBad.length && qb.status === 0 && rawIds.length === 14 && /呼拉圈曾出現在/.test(vi.example.zh) && RAW.size === 2616 && lex.entries.length === 868;
  return { ok, detail: `lexicon SHA-256 ${cur.slice(0, 12)}（v8.5.0 ${old.slice(0, 12)}）；原始 HTML 變更：${htmlDiff || '無'}；題庫變更檔 ${quizFiles.length} 個、預期以外的差異 ${quizBad.length}${quizBad.length ? '：' + quizBad.slice(0, 3).join('；') : ''}；build_quiz_bank --check ${qb.status === 0 ? '通過' : '失敗'}；字庫仍保留原譯 ${/呼拉圈曾出現在/.test(vi.example.zh)}` };
});

/* ================================================================ J02 */
await check('J02', '四種用法：順序、詞性、句型、中文與 Howard 指定的相同；資料層 feature 只有 4 個學習單位', () => {
  const ce = CANON.curatedEntries && CANON.curatedEntries[FEAT];
  const order = fe.senses.map(u => u.senseId);
  const bad = [];
  HOWARD.forEach((h, i) => {
    const u = unit(h.id);
    if (!u) { bad.push(h.id + ' 不存在'); return; }
    if (order[i] !== h.id) bad.push(`${h.id} 順序 ${order.indexOf(h.id) + 1}`);
    if (u.posRaw !== h.posRaw || u.pattern !== h.pattern || u.gloss !== h.gloss || u.text !== `${h.posRaw} ${h.pattern}｜${h.gloss}`) bad.push(`${h.id}「${u.text}」`);
    if (!u.curated || !u._.curated || !/Howard/.test(u._.curated.confirmedBy || '')) bad.push(h.id + ' 未標記人工確認');
  });
  const pos = fe.senses.map(u => [...u._.posGroups].join('/')).join(',');
  const ok = !bad.length && fe.senses.length === 4 && ce && JSON.stringify(ce.units) === JSON.stringify(HOWARD.map(h => h.id)) && pos === 'v,v,n,n' && fe._.curated && fe._.curated.units.length === 4;
  return { ok, detail: `用法 ${fe.senses.length} 個：${fe.senses.map(u => u.text).join('／')}；詞性群組 ${pos}；問題 ${bad.join('、') || '無'}` };
});

/* ================================================================ J03 */
await check('J03', '字義分配：14 個原始字義各屬唯一用法；複合欄位依例句歸屬、其他詞性以 covers 列出；「五官」列為待確認', () => {
  const owner = new Map();
  fe.senses.forEach(u => u._.members.forEach(m => owner.set(m, (owner.get(m) || []).concat(u.senseId))));
  const once = rawIds.every(id => (owner.get(id) || []).length === 1) && owner.size === 14;
  const want = { [VI]: ['R112-0141-O'], [VT]: ['R112-0141-X1', 'R112-0141-X3', 'R114-0128-O', 'R114-0128-X3', 'R115-0182-X1', 'R115-0223-O'], [NT]: ['R114-0128-X1', 'R115-0182-O', 'R115-0223-X1'], [NS]: ['R112-0141-X2', 'R114-0128-X2', 'R115-0182-X2', 'R115-0223-X2'] };
  const membersOk = Object.entries(want).every(([id, ms]) => JSON.stringify(unit(id)._.members.slice().sort()) === JSON.stringify(ms.slice().sort()));
  /* 複合欄位：例句的實際用法 */
  const exOf = id => RAW.get(id).s.example.en;
  const compoundOk = C.compoundInfo('R112-0141-X1').unit === VT && /film features a famous actor/.test(exOf('R112-0141-X1'))
    && C.compoundInfo('R115-0182-X1').unit === VT && /hotel features a rooftop garden/.test(exOf('R115-0182-X1'))
    && C.compoundInfo('R115-0223-X1').unit === NT && /favorite feature of the house/.test(exOf('R115-0223-X1'));
  const cov = id => unit(id)._.covers.map(c => c.senseId + '「' + c.part + '」').join('、');
  const wantCov = { [VI]: 'R115-0182-X1「feature in」', [VT]: 'R115-0223-X1「vt. 以…為特色」', [NT]: 'R112-0141-X1「n. 特徵」、R115-0182-X1「n. 特徵」', [NS]: 'R115-0182-X1「n. 專題」、R115-0223-X1「n. 專題報導」' };
  const covOk = Object.entries(wantCov).every(([id, w]) => cov(id) === w);
  const pending = (CANON.curatedEntries[FEAT].pending || []).join('');
  const ok = once && membersOk && compoundOk && covOk && /五官/.test(pending) && C.compoundIds().length === 3;
  return { ok, detail: `各屬唯一用法 ${once}；成員符合 ${membersOk}；複合欄位歸屬 ${compoundOk}（${COMPOUND.map(id => id + '→' + (C.compoundInfo(id) || {}).unit).join('、')}）；covers ${covOk}；待確認：${pending.slice(0, 40)}…` };
});

/* ================================================================ J04 */
await check('J04', '出處與例句：年度、大題、題號、段落、角色全部保留；及物義有 112／114／115 例句；名詞義有 feature of castles；112 不及物義譯文已校訂', () => {
  const bad = [];
  fe.senses.forEach(u => {
    const ids = u._.members.concat(u._.covers.map(c => c.senseId));
    if (u._.occ.length !== ids.length) bad.push(u.senseId + ' 出處數');
    u._.occ.forEach(o => {
      const r = RAW.get(o.senseId);
      const src = r.e.sources.find(x => x.recordId === r.s.recordId);
      if (!o.source || o.year !== r.s.year || o.kind !== r.s.kind || o.slotLabel !== r.s.slotLabel || o.source.recordId !== src.recordId || !o.source.part || o.source.src !== src.src || o.text !== r.s.text) bad.push(o.senseId + ' 出處欄位');
    });
  });
  const vt = unit(VT);
  const ex = vt._.examples;
  const exYears = [...new Set(ex.map(x => x.year))].sort().join(',');
  const roles = ex.map(x => `${x.year}${RAW.get(x.senseId).e.sources.find(s => s.recordId === RAW.get(x.senseId).s.recordId).part.code}・${x.slotLabel}`);
  const vtOk = ex.length === 6 && exYears === '112,114,115' && ex[0].senseId === 'R114-0128-O' && ex[1].senseId === 'R115-0223-O' && ex.every(x => x.slotLabel)
    && ex.some(x => /store features traditional home accessories/.test(x.en)) && ex.some(x => /hotel features modern interior design/.test(x.en)) && ex.some(x => /film features a famous actor/.test(x.en));
  const nt = unit(NT)._.examples;
  const ntOk = nt[0].senseId === 'R115-0182-O' && /feature of castles/.test(nt[0].en) && nt[0].slotLabel === '原題義' && nt.length === 3;
  const ns = unit(NS);
  const nsOk = ns._.occ.filter(o => !o.cover).length === 4 && ns._.examples.length >= 1 && ns._.examples.every(x => /feature/.test(x.en));
  const vi = unit(VI)._.examples[0];
  const viOk = vi.fixed === true && vi.zh === '在世界上好幾個不同地區的傳統慶典上，圓環都是儀式舞蹈中重要的一部分。' && vi.zhBefore === RAW.get(VI).s.example.zh && /featured in ritual dances/.test(vi.en);
  const counts = data.counts.examples === CANON.counts.uniqueExamples || data.counts.examples > 0;
  const ok = !bad.length && vtOk && ntOk && nsOk && viOk && counts;
  return { ok, detail: `出處問題 ${bad.join('、') || '無'}；及物義例句 ${ex.length} 句（${roles.join('、')}）；名詞義第一句「${nt[0].en.slice(0, 40)}…」${nt[0].slotLabel}；專題報導出處 ${ns._.occ.length}（含複合欄位）、例句 ${ns._.examples.length}；112 譯文「${vi.zh}」（原譯保留 ${vi.zhBefore === RAW.get(VI).s.example.zh}）` };
});

/* ================================================================ J05 */
await check('J05', '篩選：年度、大題、原題／延伸都找得到對應用法；搜尋 feature 顯示 4 種用法', () => {
  const pick = (Y, P, K) => fe.senses.filter(u => C.occMatch(u, Y ? new Set(Y) : null, P ? new Set(P) : null, K || null)).map(u => u.senseId);
  const cases = [
    [[112], null, null, [VI, VT, NT, NS]], [[114], null, null, [VT, NT, NS]], [[115], null, null, [VI, VT, NT, NS]],
    [null, ['mixed'], null, [VT, NT, NS]], [null, ['structure'], null, [VT, NT, NS]], [null, ['reading'], null, [VI, VT, NT, NS]],
    [null, null, 'original', [VI, VT, NT]], [null, null, 'extended', [VI, VT, NT, NS]],
    [[112], null, 'original', [VI]], [[114], null, 'original', [VT]], [[115], null, 'original', [VT, NT]], [[115], ['mixed'], 'original', [VT]], [[112], ['reading'], 'extended', [VT, NT, NS]],
  ];
  const bad = cases.filter(([Y, P, K, want]) => pick(Y, P, K).join() !== want.join()).map(([Y, P, K, want]) => `${JSON.stringify({ Y, P, K })} → ${pick(Y, P, K).join(',')}（應為 ${want.join(',')}）`);
  /* 字庫搜尋 */
  const run = extra => S.filterAndSort(data, S.sanitizeState({ ...S.defaultState(), q: 'feature', ...extra }));
  const fOf = r => r.items.find(it => it.e.entryId === FEAT);
  const all = fOf(run({}));
  const y114 = fOf(run({ years: [114] }));
  const zh = fOf(run({ q: '主打' }));
  const ok = !bad.length && all && (!all.matched || all.matched.size === 4) && y114 && y114.matched && y114.matched.size === 3 && zh && zh.matched && [...zh.matched].join() === VT;
  return { ok, detail: `${cases.length} 種條件，不符 ${bad.length}${bad.length ? '：' + bad.join('；') : ''}；搜尋 feature：${all ? (all.matched ? all.matched.size : 4) : 0} 種用法；加上 114：${y114 && y114.matched ? y114.matched.size : '-'}；搜尋「主打」只命中及物義 ${zh && zh.matched ? [...zh.matched].join() : '-'}` };
});

/* ================================================================ J06 */
await check('J06', 'ID 延續：v8.5.0 的 2,454 個學習單位與 162 個對照全部查得到；共用字義延續既有 ID；整併記錄在 registry.merged', () => {
  const oldAlias = new Map(); OLD_CANON.groups.forEach(g => g.members.slice(1).forEach(m => oldAlias.set(m, g.id)));
  const oldUnits = [...RAW.keys()].filter(id => !oldAlias.has(id));
  const lost = oldUnits.filter(id => !data.senseById.has(id) || data.senseToEntry.get(id) !== RAW.get(id).e.entryId);
  /* 舊對照：同一組的舊 ID 在新版仍屬同一個學習單位 */
  const split = [...oldAlias.entries()].filter(([a, c]) => C.canonId(a) !== C.canonId(c));
  const regOld = Object.entries(OLD_REG.aliases || {}).filter(([a, c]) => C.canonId(a) !== C.canonId(c));
  /* 共用字義延續既有 ID：v8.5.0 已有的 feature 學習單位 ID */
  const oldFeat = OLD_CANON.groups.filter(g => g.entryId === FEAT).map(g => g.id);
  const kept = [NT, NS, VT].every(id => oldFeat.includes(id)) && oldUnits.includes(VI);
  const m = REGISTRY.merged || {};
  const mergedOk = m['R114-0128-O'] && m['R114-0128-O'].into === VT && JSON.stringify(m['R114-0128-O'].prevAliases) === JSON.stringify(['R115-0223-O'])
    && COMPOUND.filter(id => id !== 'R115-0223-X1').every(id => m[id] && m[id].into === VT) && m['R115-0223-X1'] && m['R115-0223-X1'].into === NT && Object.keys(m).length === 4;
  const chain = C.canonId('R115-0223-O') === VT && C.canonId('R114-0128-O') === VT && C.canonId('R115-0182-O') === NT && C.canonId('R114-0128-X3') === VT;
  const ok = !lost.length && !split.length && !regOld.length && kept && mergedOk && chain && oldUnits.length === 2454 && oldAlias.size === 162;
  return { ok, detail: `v8.5.0 學習單位 ${oldUnits.length} 個、查不到 ${lost.length}；舊對照 ${oldAlias.size} 個、被拆開 ${split.length}（登錄檔 ${regOld.length}）；延續的 ID ${[VI, VT, NT, NS].join('、')}（v8.5.0 的 feature 單位：${oldFeat.join('、')}＋${VI}）；整併紀錄 ${Object.entries(m).map(([k, v]) => k + '→' + v.into).join('、')}；舊 ID 連鎖對照 ${chain}` };
});

/* ================================================================ J07 */
await check('J07', '建置防呆：竄改整併紀錄、取消人工確認、漏分字義、詞性不符、譯文基準不符、自動合併清單誤用 feature 都會被擋下', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'v860-canon-'));
  const run = (mutateDec, mutateReg) => {
    const L = join(tmp, 'lab');
    rmSync(L, { recursive: true, force: true });
    ['tools', 'data/canonical', 'docs/reports'].forEach(d => mkdirSync(join(L, d), { recursive: true }));
    copyFileSync(resolve(lab, 'tools/build_canonical.mjs'), join(L, 'tools/build_canonical.mjs'));
    copyFileSync(lexPath, join(L, 'data/lexicon.json'));
    const dec = clone(DEC), reg = clone(REGISTRY);
    if (mutateDec) mutateDec(dec);
    if (mutateReg) mutateReg(reg);
    writeFileSync(join(L, 'data/canonical/decisions.json'), JSON.stringify(dec));
    writeFileSync(join(L, 'data/canonical/registry.json'), JSON.stringify(reg));
    const r = spawnSync(process.execPath, [join(L, 'tools/build_canonical.mjs')], { cwd: L, encoding: 'utf8' });
    return { status: r.status, msg: (r.stderr || '').split('\n').filter(Boolean)[0] || '' };
  };
  const unitOf = (dec, key) => dec.curated.find(c => c.entryId === FEAT).units.find(u => u.key === key);
  const cases = [
    ['對照組（不修改）', null, null, 0, null],
    ['竄改整併紀錄', null, reg => { reg.merged['R114-0128-O'].into = NT; }, 1, /registry\.merged/],
    ['取消 feature 的人工確認', dec => { dec.curated = dec.curated.filter(c => c.entryId !== FEAT); }, null, 1, /registry\.merged|已發布的對照|原本對照/],
    ['漏分一個字義', dec => { const u = unitOf(dec, 'n-feature-story'); u.members = u.members.filter(id => id !== 'R115-0223-X2'); }, null, 1, /沒有分到任何用法/],
    ['詞性不符（名詞放進及物義）', dec => { const a = unitOf(dec, 'n-feature-trait'), b = unitOf(dec, 'vt-feature'); a.members = a.members.filter(id => id !== 'R114-0128-X1'); b.members.push('R114-0128-X1'); }, null, 1, /詞性/],
    ['譯文修正的原譯與字庫不符', dec => { dec.curated.find(c => c.entryId === FEAT).exampleFixes[0].zhBefore = '（不是字庫的原譯）'; }, null, 1, /zhBefore/],
    ['自動合併清單引用 feature', dec => { dec.groups.push({ members: ['R114-0128-X2', 'R115-0182-X2'], note: 'x' }); }, null, 1, /人工確認的詞條/],
  ];
  const rows = cases.map(([name, md, mr, want, re]) => { const r = run(md, mr); const ok = (want === 0 ? r.status === 0 : r.status !== 0 && (!re || re.test(r.msg))); return { name, ok, r }; });
  rmSync(tmp, { recursive: true, force: true });
  return { ok: rows.every(x => x.ok), detail: rows.map(x => `${x.name}：${x.r.status === 0 ? '通過建置' : '擋下「' + x.r.msg.replace(/^✗ /, '').slice(0, 50) + '…」'}${x.ok ? '' : '（不符預期）'}`).join('；') };
});

/* ================================================================ J08 */
await check('J08', '熟悉度規則：只有 3 個複合欄位不轉移熟悉度；同義舊紀錄依 pickLevel（最近一次操作優先、同時取保守）', () => {
  const compound = rawIds.filter(id => C.isCompoundSource(id));
  const P = C.pickLevel;
  const cases = [
    [[{ level: 3, at: 100 }, { level: 2, at: 200 }], 2],   // R112-0141-X3 會（較早）＋ R114-0128-O 不確定（較晚）→ 不確定
    [[{ level: 4, at: 300 }, { level: 1, at: 300 }], 1],   // 同時 → 取保守
    [[{ level: 0, at: 500 }, { level: 3, at: 100 }], 3],   // 未學習不算操作
  ];
  const bad = cases.filter(([l, w]) => P(l).level !== w).length;
  const ok = JSON.stringify(compound.sort()) === JSON.stringify(COMPOUND.slice().sort()) && !bad && COMPOUND.every(id => C.isAlias(id)) && !C.isCompoundSource(VT) && !C.isCompoundSource('R114-0128-O');
  return { ok, detail: `複合欄位 ${compound.join('、')}；pickLevel ${cases.length - bad}/${cases.length}` };
});

/* ================================================================ J09 */
await check('J09', '舊紀錄相容（store，localStorage 模式）：同義合併、複合欄位原樣保留不轉移、收藏跟著例句用法、重複執行不變；匯入 v8.5.0 備份同樣處理', async () => {
  await store.init();
  const DAY = 86400000, NOW = Date.now();
  const S0 = (id, level, at, fav = false) => ({ id, entryId: FEAT, level, fav, favAt: fav ? at : null, firstStudiedAt: at - DAY, lastStudiedAt: at, updatedAt: at });
  /* v8.5.0 的學生紀錄（舊 ID）：vi 不熟；112 複合欄位熟練＋收藏；及物義兩個舊單位：會（較早）與不確定（較晚）；115 混合題複合欄位不熟；專題報導（115 舊 ID）大致熟悉 */
  const seed = [S0(VI, 1, NOW - 6 * DAY), S0('R112-0141-X1', 4, NOW - 4 * DAY, true), S0(VT, 3, NOW - 5 * DAY), S0('R114-0128-O', 2, NOW - DAY), S0('R115-0223-X1', 1, NOW - 3 * DAY), S0('R115-0182-X2', 3, NOW - 2 * DAY)];
  await store.applyImport({ entries: [], senses: seed }, 'replace');
  const r1 = await store.absorbAliases();
  const lv = id => store.getSenseLevel(id);
  const legacyLS = JSON.parse(localStorage.getItem(store.LS_LEGACY) || 'null');
  const recs = store.allSenseRecs().filter(r => r.entryId === FEAT);
  const a = { vi: lv(VI), vt: lv(VT), nt: lv(NT), ns: lv(NS), vtFav: store.isSenseFav(VT), ntFav: store.isSenseFav(NT), leg: store.legacyAll().map(x => `${x.id}=${x.rec.level}`).sort().join(',') };
  const ok1 = a.vi === 1 && a.vt === 2 && a.nt === 0 && a.ns === 3 && a.vtFav === true && a.ntFav === false && a.leg === 'R112-0141-X1=4,R115-0223-X1=1'
    && legacyLS && legacyLS.items && legacyLS.items['R112-0141-X1'].rec.level === 4 && legacyLS.items['R112-0141-X1'].rec.fav === true
    && recs.every(r => !C.isAlias(r.id)) && recs.length === 3 && r1.conflicts.length === 1 && r1.conflicts[0].id === VT && r1.legacy.length === 2;
  /* 重複執行：沒有變化 */
  const before = JSON.stringify(store.allSenseRecs().sort((x, y) => (x.id < y.id ? -1 : 1)));
  const r2 = await store.absorbAliases();
  const same = before === JSON.stringify(store.allSenseRecs().sort((x, y) => (x.id < y.id ? -1 : 1))) && r2.aliases === 0;
  /* 匯入 v8.5.0 備份：115 閱讀複合欄位熟練＋收藏、115 混合題舊 canonical 不熟（較新） */
  const parsed = store.parseImport({ format: store.EXPORT_FORMAT, formatVersion: 6, entries: [], senses: [S0('R115-0182-X1', 4, NOW - DAY / 2, true), S0('R115-0223-O', 1, NOW - DAY / 4)] });
  await store.applyImport(parsed, 'merge');
  const b = { vt: lv(VT), nt: lv(NT), vi: lv(VI), vtFav: store.isSenseFav(VT), leg: store.legacyAll().map(x => x.id).sort().join(',') };
  const ok2 = parsed.ok && parsed.compound.length === 1 && b.vt === 1 && b.nt === 0 && b.vi === 1 && b.vtFav === true && b.leg === 'R112-0141-X1,R115-0182-X1,R115-0223-X1'
    && !store.allSenseRecs().some(r => C.isAlias(r.id));
  await store.clearAll();
  const cleared = store.legacyAll().length === 0 && localStorage.getItem(store.LS_LEGACY) === null;
  return { ok: ok1 && same && ok2 && cleared, detail: `遷移後：不及物義 ${a.vi}、及物義 ${a.vt}（衝突 ${r1.conflicts.map(c => c.levels.join('/') + '→' + c.level + ' ' + c.rule).join('')}）、名詞特徵 ${a.nt}（待評定）、專題報導 ${a.ns}；收藏 及物義 ${a.vtFav}、名詞 ${a.ntFav}；原紀錄保留 ${a.leg}；重複執行不變 ${same}；匯入備份後 及物義 ${b.vt}（備份裡較新的 115 混合題原題義「不熟」）、名詞 ${b.nt}、原紀錄 ${b.leg}；清除全部資料時一併清除 ${cleared}` };
});

/* ================================================================ J10 */
await check('J10', '單字卡、自我測驗、學習統計：同一用法只出現一次', async () => {
  const ctx = { level: () => 0, entryFav: () => false, senseFav: () => false, base: null };
  const deckIds = years => {
    const cfg = { ...K.defaultConfig(), years, size: 'all' };
    const sc = K.selectScope(data, cfg, ctx);
    const it = sc.items.find(x => x.e.entryId === FEAT);
    const deck = K.buildDeck(data, { ...cfg, size: 9999 }, sc, ctx);
    const cards = (deck.cards || deck).filter(c => c.e === FEAT || (c.s || []).some(id => data.senseToEntry.get(id) === FEAT));
    return { scope: it ? it.senses.map(s => s.senseId) : [], cards: cards.flatMap(c => c.s) };
  };
  const d1 = deckIds([112, 114, 115]), d2 = deckIds([]);
  const deckOk = [d1, d2].every(d => d.scope.length === 4 && d.cards.length === 4 && new Set(d.cards).size === 4 && d.cards.filter(id => id === VT).length === 1);
  await bank.loadBase();
  await bank.loadTypes(T.AUTO_TYPES);
  const scope = fe.senses.map(s => ({ s, e: fe }));
  const cfg = { ...B.defaultConfig(), mode: 'mixed', types: T.AUTO_TYPES.slice(), size: 'custom', customSize: 50 };
  const avail = B.availability(scope, { speech: false });
  let dup = 0, total = 0;
  for (let i = 0; i < 5; i++) {
    const built = B.buildQuiz({ data, cfg, scope, avail, seed: 'j10-' + i });
    const ids = built.questions.flatMap(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId])).map(C.canonId);
    dup += ids.length - new Set(ids).size; total += built.questions.length;
  }
  const st = PR.computeStats(data);
  const statOk = st.senses === 2450;
  return { ok: deckOk && dup === 0 && total > 0 && statOk, detail: `單字卡 112＋114＋115：範圍 ${d1.scope.length} 種用法、卡片 ${d1.cards.length} 張（及物義 ${d1.cards.filter(id => id === VT).length} 張）；全部年度：${d2.cards.length} 張；自我測驗 5 份共 ${total} 題、同一用法重複 ${dup}；學習統計字義總數 ${st.senses}` };
});

/* ================================================================ J11 */
await check('J11', '版本、離線清單、介面用字、儲存：site 8.8.0；IndexedDB v1、備份 v6；新增的儲存只有複合欄位原紀錄（canonicalLegacy／canonical.legacy.v1）', () => {
  const site = readFileSync(resolve(lab, 'js/site.js'), 'utf8');
  const ver = (site.match(/version:\s*'([^']+)'/) || [])[1];
  const phase = (site.match(/phase:\s*'([^']+)'/) || [])[1];
  const cl = readJSON('data/changelog.json').versions[0];
  const off = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const ui = spawnSync(process.execPath, [resolve(lab, 'tests/check-ui-text.mjs')], { cwd: repo, encoding: 'utf8' });
  const cc = spawnSync(process.execPath, [resolve(lab, 'tools/build_canonical.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  const diff = git('diff', OLD_REF, '--', 'lab/js', 'lab/index.html').toString().split('\n');
  let file = ''; const hits = [];
  diff.forEach(l => { if (l.startsWith('+++ ')) { file = l.slice(6); return; } if (l.startsWith('+') && /localStorage\.|indexedDB\.|deleteDatabase|caches\.delete|LS_PREFIX \+|META_[A-Z]+ = '/.test(l)) hits.push(file + ': ' + l.trim()); });
  const allowed = hits.every(h => /LS_LEGACY|META_LEGACY|canonical\.legacy\.v1|canonicalLegacy/.test(h));
  const ok = ver === '8.8.0' && phase === 'Phase 8.8.0' && cl.version === ver && off.status === 0 && ui.status === 0 && cc.status === 0 && store.DB_VERSION === 1 && store.EXPORT_FORMAT_VERSION === 6 && allowed && !/Howard|張/.test(JSON.stringify(cl));
  return { ok, detail: `site ${ver}（${phase}）、changelog ${cl.version}；${(off.stdout.trim() || off.stderr.trim()).split('\n').pop()}；介面用字 ${ui.status === 0 ? '通過' : '失敗'}；canonical --check ${cc.status === 0 ? '通過' : '失敗'}；IndexedDB v${store.DB_VERSION}、備份 v${store.EXPORT_FORMAT_VERSION}；新增儲存相關程式 ${hits.length} 行，全部屬於複合欄位原紀錄 ${allowed}` };
});

const fail = results.filter(r => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} 通過`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
process.exit(fail.length ? 1 : 0);
