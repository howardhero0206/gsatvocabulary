#!/usr/bin/env node
/* ==========================================================================
   v8.3.0：跨年度重複義項整合（canonical sense）建置工具
   用法：
     node lab/tools/build_canonical.mjs          依 lexicon.json＋data/canonical/decisions.json 產生
                                                 data/canonical-senses.json、data/canonical/registry.json、
                                                 docs/reports/canonical-report.md、docs/reports/canonical-groups.csv
     node lab/tools/build_canonical.mjs --check  只檢查上述檔案是否與目前資料一致（不一致或規則不符時結束代碼 1）
   規則（全文見 decisions.json 的 policy 與 docs/DATA-STRUCTURE.md 第 15 節）：
   - 只整合「同一個整合詞條」內的字義；字庫原始資料（lexicon.json、111～115 原始 HTML）完全不修改。
   - 同一詞條內字義文字完全相同 → 自動視為同一義項（identical-text）。
   - 文字不同但語義相同 → 必須列在 decisions.json 的 groups（same-meaning），建置時檢查同詞條、同詞性、同字形。
   - 同一張原始詞卡內文字不同的字義不得被合併（原作者刻意分列）；notMerged 列出的組合不得被合併。
   - canonical sense ID＝該義項最早出現（年度 → 原始詞條序 → 字義位置）的原始字義 ID；
     已發布的對照（registry.json）不得消失或改指其他 ID，確保學生紀錄的遷移永遠穩定。
   - v8.6.0：人工確認的詞條（decisions.json 的 curated，例：feature）由 Howard 逐筆確認用法：
       · 依「詞性＋實際字義」把該詞條全部原始字義分到指定的學習單位（units），可合併同一張詞卡內的不同字義，
         也可把「複合欄位」（一個欄位寫了兩個以上詞性或用法，例：n. 特徵；vt. 以…為特色）歸到它例句所屬的用法；
       · 複合欄位其餘的用法記在 covers（只列出處、不帶例句、不併入熟悉度）；
       · display（詞性、句型、中文）取代原始字義文字作為該用法的顯示內容，原始寫法全部保留在出處中；
       · exampleFixes 只修正網站顯示的中文譯文（原文保留在 zhBefore，字庫不改）；
       · canonical ID＝最早出現的「單一用法」原始字義 ID（複合欄位不當 canonical），已發布的 ID 只能因整併而改由另一個
         學習單位承接，且必須登記在 registry.json 的 merged。
   - 純 Node（不需安裝套件）。
   ========================================================================== */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const P = {
  lexicon: join(LAB, 'data/lexicon.json'),
  decisions: join(LAB, 'data/canonical/decisions.json'),
  registry: join(LAB, 'data/canonical/registry.json'),
  out: join(LAB, 'data/canonical-senses.json'),
  report: join(LAB, 'docs/reports/canonical-report.md'),
  csv: join(LAB, 'docs/reports/canonical-groups.csv'),
  candidates: join(LAB, 'docs/reports/sense-merge-candidates.md'),
};
export const FORMAT = 'gsat-vocabulary-lab/canonical-senses';
const REGISTRY_FORMAT = 'gsat-vocabulary-lab/canonical-registry';

const errors = [];
const err = m => errors.push(m);
const sha = buf => createHash('sha256').update(buf).digest('hex');

export const normText = t => String(t || '').replace(/\s+/g, ' ').trim();
const normForm = f => (f ? String(f).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim() : '');
const posKey = s => [...new Set((s.pos || []).map(p => String(p).toLowerCase()))].sort().join('/');
const exKey = ex => (ex ? normText(ex.en).toLowerCase() + '\u0001' + normText(ex.zh) : '');

/* 原始字義排序鍵：年度 → 原始詞條序 → 字義位置（O＝0、X1＝1…） */
function orderKey(id) {
  const m = /^R(\d{3})-(\d{4})-(O|X(\d+))$/.exec(id);
  if (!m) return [9999, 9999, 99];
  return [Number(m[1]), Number(m[2]), m[3] === 'O' ? 0 : Number(m[4])];
}
export function cmpSenseId(a, b) {
  const x = orderKey(a), y = orderKey(b);
  return (x[0] - y[0]) || (x[1] - y[1]) || (x[2] - y[2]);
}

/*
  v8.6.0：讀取並檢查 decisions.json 的 curated（人工確認的詞條）。
  curated[]：{ entryId, headword, confirmedBy, units:[{ key, posRaw, pattern, gloss, members:[…], covers:[{ senseId, part }], note }],
               exampleFixes:[{ senseId, zhBefore, zh, reason }], pending:[…] }
  檢查：詞條存在、該詞條每個原始字義恰好屬於一個用法（不遺漏、不重複）；單一用法成員的詞性與 display 相同；
        複合欄位（出現在其他用法 covers 的成員）必須包含 display 詞性；covers 指向同詞條其他用法的成員、且包含該用法的詞性；
        exampleFixes 的 zhBefore 必須與字庫目前的中文完全相同（字庫改動時提醒重新確認）。
*/
const posOf = posRaw => String(posRaw || '').toLowerCase().split('/').map(t => t.replace(/[.\s]/g, '')).filter(Boolean);
function buildCurated(decisions, raw) {
  const out = { entries: new Map(), units: [], unitOf: new Map(), compound: new Set(), fixes: new Map(), reasonOf: new Map() };
  (decisions.curated || []).forEach((c, ci) => {
    const where = `decisions.curated[${ci}]（${c && c.headword}）`;
    if (!c || typeof c.entryId !== 'string' || !Array.isArray(c.units) || !c.units.length) { err(`${where}：需要 entryId 與 units`); return; }
    if (out.entries.has(c.entryId)) { err(`${where}：詞條 ${c.entryId} 重複`); return; }
    const all = [...raw.values()].filter(v => v.e.entryId === c.entryId).map(v => v.s.senseId);
    if (!all.length) { err(`${where}：詞條 ${c.entryId} 不存在`); return; }
    const head = raw.get(all[0]).e.headword;
    if (c.headword && c.headword !== head) err(`${where}：headword「${c.headword}」與字庫「${head}」不同`);
    const confirmedBy = [c.confirmedBy, c.confirmedAt].filter(Boolean).join(' ');
    out.entries.set(c.entryId, { entryId: c.entryId, headword: head, confirmedBy, pending: Array.isArray(c.pending) ? c.pending.slice() : [] });
    const seen = new Map();
    const covered = new Set();
    c.units.forEach((u, ui) => {
      const w = `${where}.units[${ui}]（${u && u.key}）`;
      const pos = posOf(u.posRaw);
      if (!u.key || !pos.length || !u.gloss || !Array.isArray(u.members) || !u.members.length) { err(`${w}：需要 key、posRaw、gloss、members`); return; }
      u.members.forEach(id => {
        const v = raw.get(id);
        if (!v || v.e.entryId !== c.entryId) { err(`${w}：${id} 不是 ${head} 的字義`); return; }
        if (seen.has(id)) err(`${w}：${id} 同時屬於 ${seen.get(id)} 與 ${u.key}`);
        seen.set(id, u.key);
      });
      (u.covers || []).forEach(cv => { if (cv && cv.senseId) covered.add(cv.senseId); });
      const text = `${u.posRaw} ${u.pattern ? u.pattern + '｜' : ''}${u.gloss}`;
      const unit = { entryId: c.entryId, key: u.key, order: ui + 1, posRaw: u.posRaw, pos, pattern: u.pattern || null, gloss: u.gloss, text, members: u.members.slice(), covers: (u.covers || []).map(x => ({ senseId: x.senseId, part: x.part || '' })), note: u.note || null, confirmedBy };
      out.units.push(unit);
      u.members.forEach(id => { out.unitOf.set(id, unit); out.reasonOf.set(id, `${head}「${raw.get(id) ? raw.get(id).s.text : id}」歸到用法 ${u.key}（${text}；${confirmedBy}）`); });
    });
    all.forEach(id => { if (!seen.has(id)) err(`${where}：${id}「${raw.get(id).s.text}」沒有分到任何用法（人工確認的詞條必須完整分配）`); });
    covered.forEach(id => out.compound.add(id));
    /* 詞性檢查 */
    out.units.filter(u => u.entryId === c.entryId).forEach(u => {
      u.members.forEach(id => {
        const v = raw.get(id); if (!v) return;
        const sp = (v.s.pos || []).map(p => String(p).toLowerCase());
        if (covered.has(id)) { if (!u.pos.every(p => sp.includes(p))) err(`${where}：複合欄位 ${id}（${sp.join('/')}）不含用法 ${u.key} 的詞性 ${u.pos.join('/')}`); }
        else if (posKey(v.s) !== [...new Set(u.pos)].sort().join('/')) err(`${where}：${id} 詞性「${posKey(v.s)}」與用法 ${u.key}「${u.pos.join('/')}」不同`);
      });
      u.covers.forEach(cv => {
        const v = raw.get(cv.senseId);
        if (!v || v.e.entryId !== c.entryId) { err(`${where}：${u.key} covers ${cv.senseId} 不是 ${head} 的字義`); return; }
        if (u.members.includes(cv.senseId)) err(`${where}：${cv.senseId} 已是 ${u.key} 的成員，不需要列在 covers`);
        const sp = (v.s.pos || []).map(p => String(p).toLowerCase());
        if (!u.pos.every(p => sp.includes(p))) err(`${where}：${u.key} covers ${cv.senseId}（${sp.join('/')}）不含詞性 ${u.pos.join('/')}`);
        if (!cv.part) err(`${where}：${u.key} covers ${cv.senseId} 需要寫出複合欄位中對應的文字（part）`);
      });
    });
    (c.exampleFixes || []).forEach(f => {
      const v = raw.get(f.senseId);
      if (!v || v.e.entryId !== c.entryId) { err(`${where}：exampleFixes ${f.senseId} 不是 ${head} 的字義`); return; }
      const zh = v.s.example && v.s.example.zh;
      if (zh !== f.zhBefore) { err(`${where}：exampleFixes ${f.senseId} 的 zhBefore 與字庫目前的中文不同（字庫：${zh}）`); return; }
      if (!f.zh || f.zh === f.zhBefore || !f.reason) { err(`${where}：exampleFixes ${f.senseId} 需要新的 zh 與 reason`); return; }
      out.fixes.set(f.senseId, { zh: f.zh, zhBefore: f.zhBefore, reason: f.reason });
    });
  });
  return out;
}

export function buildCanonical(lex, decisions, registry) {
  const raw = new Map(); // senseId -> { s, e }
  lex.entries.forEach(e => (e.senses || []).forEach(s => raw.set(s.senseId, { s, e })));

  /* v8.6.0：例句中文譯文修正（只影響網站顯示；字庫原文保留） */
  const exFix = new Map();
  const fixEx = (id, ex) => { const f = exFix.get(id); return f && ex ? { ...ex, zh: f.zh } : ex; };
  /* v8.6.0：人工確認的詞條（curated） */
  const cur = buildCurated(decisions, raw);
  cur.fixes.forEach((f, id) => exFix.set(id, f));

  /* ---- union-find ---- */
  const parent = new Map();
  const find = x => { let r = x; while (parent.get(r) !== r) r = parent.get(r); let c = x; while (parent.get(c) !== r) { const n = parent.get(c); parent.set(c, r); c = n; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(rb, ra); };
  raw.forEach((v, id) => parent.set(id, id));
  const basisOf = new Map(); // root(after) -> Set(basis) 之後再計算
  const pairBasis = []; // [a, b, basis, note]

  /* 1. 自動：同一詞條內文字完全相同 */
  lex.entries.forEach(e => {
    if (cur.entries.has(e.entryId)) return; // 人工確認的詞條依 curated.units 分組
    const byText = new Map();
    (e.senses || []).forEach(s => {
      const k = normText(s.text);
      if (!k) return;
      if (!byText.has(k)) byText.set(k, []);
      byText.get(k).push(s.senseId);
    });
    byText.forEach(ids => { for (let i = 1; i < ids.length; i++) { union(ids[0], ids[i]); pairBasis.push([ids[0], ids[i], 'identical-text']); } });
  });

  /* 2. 人工：語義相同（decisions.groups） */
  const notes = new Map(); // senseId -> note
  (decisions.groups || []).forEach((g, gi) => {
    const ms = Array.isArray(g.members) ? g.members : [];
    if (ms.length < 2) { err(`decisions.groups[${gi}] 至少需要兩個字義`); return; }
    const recs = ms.map(id => raw.get(id));
    ms.forEach((id, i) => { if (!recs[i]) err(`decisions.groups[${gi}]：字義 ${id} 不存在於 lexicon.json`); });
    if (recs.some(r => !r)) return;
    if (recs.some(r => cur.entries.has(r.e.entryId))) { err(`decisions.groups[${gi}]：${ms.join('、')} 屬於人工確認的詞條，請改寫在 curated.units`); return; }
    const e0 = recs[0].e.entryId, p0 = posKey(recs[0].s), f0 = normForm(recs[0].s.form);
    recs.forEach((r, i) => {
      if (r.e.entryId !== e0) err(`decisions.groups[${gi}]：${ms[i]} 屬於 ${r.e.entryId}（${r.e.headword}），與 ${ms[0]} 不同詞條；跨詞條不合併`);
      if (posKey(r.s) !== p0) err(`decisions.groups[${gi}]：${ms[i]} 詞性「${posKey(r.s) || '無'}」與 ${ms[0]}「${p0 || '無'}」不同`);
      if (normForm(r.s.form) !== f0) err(`decisions.groups[${gi}]：${ms[i]} 字形「${r.s.form || '無'}」與 ${ms[0]}「${recs[0].s.form || '無'}」不同`);
    });
    for (let i = 1; i < ms.length; i++) { union(ms[0], ms[i]); pairBasis.push([ms[0], ms[i], 'same-meaning']); }
    ms.forEach(id => { if (g.note) notes.set(id, g.note); });
  });

  /* 2b. 人工確認的詞條：依 units 合併（規則見 decisions.json 的 policy 9） */
  cur.units.forEach(u => {
    for (let i = 1; i < u.members.length; i++) { union(u.members[0], u.members[i]); pairBasis.push([u.members[0], u.members[i], 'curated']); }
  });

  /* 3. 組合結果 */
  const groupsByRoot = new Map();
  raw.forEach((v, id) => { const r = find(id); if (!groupsByRoot.has(r)) groupsByRoot.set(r, []); groupsByRoot.get(r).push(id); });
  const pairsByRoot = new Map();
  pairBasis.forEach(([a, , b]) => { const r = find(a); if (!pairsByRoot.has(r)) pairsByRoot.set(r, new Set()); pairsByRoot.get(r).add(b); });

  const groups = [];
  groupsByRoot.forEach((ids, root) => {
    const cu = cur.unitOf.get(ids[0]);
    if (cu) {
      /* 人工確認的用法：成員數為 1 也輸出（帶顯示內容與 covers）；canonical＝最早的單一用法原始字義 */
      const single = ids.filter(id => !cur.compound.has(id)).sort(cmpSenseId);
      const id0 = single[0] || ids.slice().sort(cmpSenseId)[0];
      const members = [id0, ...ids.filter(id => id !== id0).sort(cmpSenseId)];
      const seen = new Set();
      const examples = [];
      members.forEach(id => { const k = exKey(fixEx(id, raw.get(id).s.example)); if (!k || seen.has(k)) return; seen.add(k); examples.push(id); });
      groups.push({
        id: id0, entryId: cu.entryId, members, basis: 'curated', examples, note: cu.note || null,
        curated: { key: cu.key, order: cu.order, posRaw: cu.posRaw, pos: cu.pos, pattern: cu.pattern, gloss: cu.gloss, text: cu.text, confirmedBy: cu.confirmedBy },
        compound: members.filter(id => cur.compound.has(id)),
        covers: cu.covers.map(c => ({ senseId: c.senseId, part: c.part })),
      });
      return;
    }
    if (ids.length < 2) return;
    ids.sort(cmpSenseId);
    const rs = ids.map(id => raw.get(id));
    /* 規則 5：同一張原始詞卡內文字不同的字義不得合併 */
    const byRec = new Map();
    rs.forEach(r => { const k = r.s.recordId; if (!byRec.has(k)) byRec.set(k, []); byRec.get(k).push(r.s); });
    byRec.forEach((ss, rec) => {
      const texts = new Set(ss.map(s => normText(s.text)));
      if (ss.length > 1 && texts.size > 1) err(`同一張詞卡 ${rec} 內文字不同的字義被合併：${ss.map(s => s.senseId).join('、')}（違反規則 5）`);
    });
    const posSet = new Set(rs.map(r => posKey(r.s)));
    if (posSet.size > 1) err(`合併組 ${ids.join('、')} 的詞性不一致：${[...posSet].join(' | ')}`);
    const bases = pairsByRoot.get(root) || new Set();
    const basis = bases.size > 1 ? 'mixed' : [...bases][0];
    /* 不重複例句：依英文＋中文完全相同判斷，保留最早出現者 */
    const seen = new Set();
    const examples = [];
    ids.forEach(id => { const k = exKey(fixEx(id, raw.get(id).s.example)); if (!k || seen.has(k)) return; seen.add(k); examples.push(id); });
    const note = ids.map(id => notes.get(id)).find(Boolean) || null;
    groups.push({ id: ids[0], entryId: rs[0].e.entryId, members: ids, basis, examples, note });
  });
  groups.sort((a, b) => cmpSenseId(a.id, b.id));

  /* 4. notMerged 不得被合併 */
  const canonOf = new Map();
  groups.forEach(g => g.members.forEach(m => canonOf.set(m, g.id)));
  const cof = id => canonOf.get(id) || id;
  (decisions.notMerged || []).forEach((n, i) => {
    const ms = n.members || [];
    ms.forEach(id => { if (!raw.has(id)) err(`decisions.notMerged[${i}]：字義 ${id} 不存在`); });
    for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
      if (cof(ms[a]) === cof(ms[b])) err(`decisions.notMerged[${i}]：${ms[a]} 與 ${ms[b]} 被列為不合併，但結果被合併`);
    }
  });

  /* 5. 永久對照：已發布的 alias → canonical 不得消失或改指 */
  const aliases = {};
  groups.forEach(g => g.members.slice(1).forEach(m => { aliases[m] = g.id; }));
  const prev = registry && registry.aliases ? registry.aliases : {};
  /* v8.6.0：已發布的學習單位整併到另一個學習單位（人工確認）時，登記在 merged（只能新增、不可改寫）；
     已發布的 alias 改由承接的學習單位對照仍算同一個學習單位（舊 ID → 舊 canonical → 新 canonical） */
  const prevMerged = registry && registry.merged ? registry.merged : {};
  const merged = { ...prevMerged };
  const prevMapVersion = registry && Number.isInteger(registry.mapVersion) ? registry.mapVersion : 0;
  Object.keys(prevMerged).forEach(x => { if (cof(x) !== prevMerged[x].into) err(`registry.merged：${x} 已登記整併到 ${prevMerged[x].into}，現在卻對照到 ${cof(x)}（不可改寫）`); });
  groups.filter(g => g.basis === 'curated').forEach(g => g.members.slice(1).forEach(m => {
    /* 先前是學習單位本身（canonical，或未合併的原始字義）的 ID 這次變成 alias：記錄為整併 */
    if (prev[m] || merged[m]) return;
    merged[m] = { into: g.id, mapVersion: prevMapVersion + 1, reason: cur.reasonOf.get(m) || '人工確認的詞條整併（decisions.json curated）', prevAliases: Object.keys(prev).filter(a => prev[a] === m).sort(cmpSenseId) };
  }));
  Object.keys(prev).forEach(a => {
    if (!aliases[a]) err(`registry：已發布的對照 ${a} → ${prev[a]} 不見了（不可撤銷；若要拆分請在 registry.json 的 retired 登記並遞增 mapVersion）`);
    else if (aliases[a] !== prev[a] && !(merged[prev[a]] && merged[prev[a]].into === aliases[a])) err(`registry：${a} 原本對照到 ${prev[a]}，現在變成 ${aliases[a]}（canonical ID 不可改變；整併須登記在 merged）`);
  });
  const aliasPairs = Object.keys(aliases).sort(cmpSenseId).map(a => [a, aliases[a]]);
  const mapHash = sha(JSON.stringify(aliasPairs)).slice(0, 12);
  const prevVersion = registry && Number.isInteger(registry.mapVersion) ? registry.mapVersion : 0;
  const mapVersion = registry && registry.mapHash === mapHash ? prevVersion : prevVersion + 1;

  /* 6. 統計 */
  const rawCount = raw.size;
  const canonicalCount = rawCount - aliasPairs.length;
  const kindOfGroup = ids => (ids.some(id => raw.get(id).s.kind === 'original') ? 'original' : 'extended');
  let origCanon = 0;
  raw.forEach((v, id) => { if (canonOf.has(id) && canonOf.get(id) !== id) return; const ids = groups.find(g => g.id === id); if ((ids ? kindOfGroup(ids.members) : v.s.kind) === 'original') origCanon++; });
  const exUnique = rawCount - groups.reduce((n, g) => n + (g.members.length - g.examples.length), 0);
  const byBasis = { 'identical-text': 0, 'same-meaning': 0, mixed: 0, curated: 0 };
  const multi = groups.filter(g => g.members.length > 1);   // 真正合併的組（人工確認的單一成員用法不算）
  multi.forEach(g => { byBasis[g.basis]++; });
  const byYear = {};
  (lex.years || []).forEach(y => { const yy = y.year != null ? y.year : y; byYear[yy] = { rawSenses: 0, canonicalSenses: 0 }; });
  const canonYears = new Map();
  raw.forEach((v, id) => {
    const y = v.s.year;
    if (!byYear[y]) byYear[y] = { rawSenses: 0, canonicalSenses: 0 };
    byYear[y].rawSenses++;
    const c = cof(id);
    if (!canonYears.has(c)) canonYears.set(c, new Set());
    canonYears.get(c).add(y);
  });
  /* 人工確認詞條的 covers：複合欄位也列出的用法，算作在該年度出現（年度篩選可以找到） */
  groups.forEach(g => (g.covers || []).forEach(c => { const v = raw.get(c.senseId); if (v) canonYears.get(g.id).add(v.s.year); }));
  canonYears.forEach(ys => ys.forEach(y => { byYear[y].canonicalSenses++; }));
  const multiYearCanon = [...canonYears.values()].filter(ys => ys.size > 1).length;
  const entriesTouched = new Set(multi.map(g => g.entryId));
  const curatedGroups = groups.filter(g => g.basis === 'curated');
  const counts = {
    entries: lex.entries.length,
    records: lex.entries.reduce((n, e) => n + (e.sources || []).length, 0),
    rawSenses: rawCount,
    canonicalSenses: canonicalCount,
    mergedGroups: multi.length,
    aliasIds: aliasPairs.length,
    entriesWithMerges: entriesTouched.size,
    crossYearGroups: multi.filter(g => new Set(g.members.map(id => raw.get(id).s.year)).size > 1).length,
    sameYearGroups: multi.filter(g => new Set(g.members.map(id => raw.get(id).s.year)).size === 1).length,
    withinRecordGroups: multi.filter(g => new Set(g.members.map(id => raw.get(id).s.recordId)).size < g.members.length).length,
    multiYearCanonicalSenses: multiYearCanon,
    originalRaw: [...raw.values()].filter(v => v.s.kind === 'original').length,
    originalCanonical: origCanon,
    examplesRaw: rawCount,
    examplesUnique: exUnique,
    byBasis,
    byYear,
    curated: {
      entries: cur.entries.size,
      units: curatedGroups.length,
      compoundSources: cur.compound.size,
      covers: curatedGroups.reduce((n, g) => n + g.covers.length, 0),
      exampleFixes: exFix.size,
    },
  };

  const out = {
    format: FORMAT,
    formatVersion: 1,
    mapVersion,
    mapHash,
    generator: 'lab/tools/build_canonical.mjs',
    lexicon: { dataVersion: lex.dataVersion || null, schemaVersion: lex.schemaVersion || null },
    rule: 'canonical sense ID＝該義項最早出現（年度→原始詞條序→字義位置）的原始字義 ID；alias（其他原始字義 ID）永久對照到 canonical ID。人工確認的詞條（basis curated）取最早的單一用法原始字義 ID，複合欄位不當 canonical。',
    counts,
    curatedEntries: Object.fromEntries([...cur.entries.values()].map(x => [x.entryId, { headword: x.headword, confirmedBy: x.confirmedBy, units: groups.filter(g => g.basis === 'curated' && g.entryId === x.entryId).sort((a, b) => a.curated.order - b.curated.order).map(g => g.id), pending: x.pending }])),
    exampleFixes: Object.fromEntries([...exFix.entries()].sort((a, b) => cmpSenseId(a[0], b[0])).map(([id, f]) => [id, { zh: f.zh, zhBefore: f.zhBefore, reason: f.reason }])),
    groups,
  };
  const reg = {
    format: REGISTRY_FORMAT,
    formatVersion: 1,
    mapVersion,
    mapHash,
    note: '已發布的 alias → canonical 對照。不可刪除、不可改指；建置工具會檢查。學生紀錄的遷移依此對照進行。v8.6.0 起，經人工確認把已發布的學習單位整併到另一個學習單位時登記在 merged（只能新增），原本對照到它的 alias 改由承接的學習單位對照。',
    aliases: Object.fromEntries(aliasPairs),
    merged: Object.fromEntries(Object.keys(merged).sort(cmpSenseId).map(k => [k, merged[k]])),
    retired: (registry && registry.retired) || {},
  };
  return { out, reg, raw, groups, canonOf: cof, counts };
}

/* ---------------- 報告（給 Howard 審查） ---------------- */
function csvCell(v) { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; }
function buildCsv(res) {
  const rows = [['canonicalSenseId', 'entryId', 'headword', 'basis', 'memberSenseId', 'year', 'recordId', 'role', 'text', 'exampleKept', 'exampleEn', 'note']];
  const slotLabel = s => (s.kind === 'original' ? '原題義' : (s.slotLabel || '延伸義'));
  res.groups.forEach(g => g.members.forEach(id => {
    const { s, e } = res.raw.get(id);
    rows.push([g.id, g.entryId, e.headword, g.basis, id, s.year, s.recordId, slotLabel(s), s.text, g.examples.includes(id) ? 'Y' : 'N（與前面例句完全相同）', s.example && s.example.en, g.note || '']);
  }));
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function partialOverlaps(lex, cof) {
  /* 同詞條、同詞性、中文字義有共同詞語、但沒有合併的字義（多為 115 年多義彙整）；供日後審查，不自動合併 */
  const out = [];
  const zhTerms = s => new Set(String(s.gloss || s.meaning || '').split(/[；;、，,：:\s()（）]+/).map(t => t.replace(/[a-zA-Z.\/'’…\-]+/g, '').trim()).filter(t => t.length >= 2));
  lex.entries.forEach(e => {
    const ss = e.senses || [];
    for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) {
      const a = ss[i], b = ss[j];
      if (cof(a.senseId) === cof(b.senseId) || a.recordId === b.recordId) continue;
      if (posKey(a) !== posKey(b) || normForm(a.form) !== normForm(b.form)) continue;
      const ta = zhTerms(a), tb = zhTerms(b);
      const shared = [...ta].filter(t => tb.has(t));
      if (shared.length) out.push({ e, a, b, shared });
    }
  });
  return out;
}
function crossEntry(lex, cof) {
  const keys = new Map(lex.entries.map(e => [normForm(e.key || e.headword), e]));
  const out = [];
  lex.entries.forEach(e => (e.senses || []).forEach(s => {
    if (!s.form) return;
    const t = keys.get(normForm(s.form));
    if (!t || t.entryId === e.entryId) return;
    out.push({ e, s, t });
  }));
  return out;
}
function buildReport(res, lex, decisions) {
  const c = res.counts;
  const L = [];
  const fmt = n => Number(n).toLocaleString('en-US');
  L.push('# 跨年度重複義項整合報告（v8.3.0 起；v8.6.0 加入人工確認的詞條）', '');
  L.push('> 由 `node lab/tools/build_canonical.mjs` 自動產生，請勿手動修改。判斷依據：`lab/data/canonical/decisions.json`。', '');
  L.push('## 1. 數量', '');
  L.push('| 項目 | 修正前 | 修正後 |', '|---|---:|---:|');
  L.push(`| 整合詞條（canonical lemma） | ${fmt(c.entries)} | ${fmt(c.entries)} |`);
  L.push(`| 原始詞卡（出處） | ${fmt(c.records)} | ${fmt(c.records)}（全部保留） |`);
  L.push(`| 原始義項紀錄（raw sense） | ${fmt(c.rawSenses)} | ${fmt(c.rawSenses)}（全部保留，ID 不變） |`);
  L.push(`| 學習單位（唯一義項，canonical sense） | ${fmt(c.rawSenses)} | ${fmt(c.canonicalSenses)} |`);
  L.push(`| 含原題義的學習單位 | ${fmt(c.originalRaw)} | ${fmt(c.originalCanonical)} |`);
  L.push(`| 顯示的例句 | ${fmt(c.examplesRaw)} | ${fmt(c.examplesUnique)}（移除完全相同的重複例句） |`, '');
  L.push(`- 合併組數：${fmt(c.mergedGroups)} 組（文字完全相同 ${c.byBasis['identical-text']}、語義相同 ${c.byBasis['same-meaning']}、兩者皆有 ${c.byBasis.mixed}、人工確認的詞條 ${c.byBasis.curated || 0}），共 ${fmt(c.aliasIds)} 個原始字義 ID 改為對照到 canonical ID。`);
  if (c.curated && c.curated.entries) L.push(`- 人工確認的詞條：${c.curated.entries} 個（${c.curated.units} 個用法、${c.curated.compoundSources} 個複合欄位、${c.curated.covers} 個複合欄位出處、${c.curated.exampleFixes} 句中文譯文修正），見第 3a 節。`);
  L.push(`- 涉及詞條：${fmt(c.entriesWithMerges)} 個；跨年度 ${c.crossYearGroups} 組、同年度不同題目 ${c.sameYearGroups} 組（其中含同一張詞卡內重複 ${c.withinRecordGroups} 組）。`);
  L.push(`- 出現在兩個以上年度的學習單位：${fmt(c.multiYearCanonicalSenses)} 個。`, '');
  L.push('### 各年度', '', '| 年度 | 原始義項 | 該年度出現的學習單位 |', '|---|---:|---:|');
  Object.keys(c.byYear).sort().forEach(y => L.push(`| ${y} | ${fmt(c.byYear[y].rawSenses)} | ${fmt(c.byYear[y].canonicalSenses)} |`));
  L.push('', '> 各年度學習單位加總會大於全部學習單位，因為跨年度的同一義項在每個年度都算一次（單一年度篩選時仍完整呈現該年度內容）。', '');
  L.push('## 2. 判斷規則', '');
  (decisions.policy || []).forEach(p => L.push('- ' + p));
  const role0 = s => (s.kind === 'original' ? '原題義' : (s.slotLabel || '延伸義'));
  const src0 = s => { const e = res.raw.get(s.senseId).e; const so = (e.sources || []).find(x => x.recordId === s.recordId); return so ? `${so.year} ${so.part ? so.part.label : ''} ${so.src}` : String(s.year); };
  const cg = res.groups.filter(g => g.basis === 'curated');
  if (cg.length) {
    L.push('', '## 3a. 人工確認的詞條（v8.6.0）', '');
    L.push('依 `decisions.json` 的 `curated`（規則 9）：該詞條全部原始字義依「詞性＋實際字義」分到指定用法，同一用法共用一筆熟悉度；複合欄位歸到例句所屬的用法，其餘用法只列出處（covers）。網站顯示人工確認的詞性、句型與中文，原始寫法保留。', '');
    Object.entries(res.out.curatedEntries || {}).forEach(([eid, info]) => {
      L.push(`### ${info.headword}（${eid}；${info.confirmedBy}）`, '');
      L.push('| 用法（canonical ID） | 成員（出處・角色・原始寫法） | 複合欄位也列出（covers） |', '|---|---|---|');
      info.units.forEach(id => {
        const g = cg.find(x => x.id === id);
        const ms = g.members.map(m => { const s = res.raw.get(m).s; return `${m}（${src0(s)}・${role0(s)}${g.compound.includes(m) ? '・複合欄位' : ''}・${s.text.replace(/\|/g, '｜')}）`; }).join('<br>');
        const cv = g.covers.map(x => { const s = res.raw.get(x.senseId).s; return `${x.senseId}（${src0(s)}・${role0(s)}）：${x.part}`; }).join('<br>') || '—';
        L.push(`| **${g.curated.text.replace(/\|/g, '｜')}**（${g.id}） | ${ms} | ${cv} |`);
      });
      const fx = Object.entries(res.out.exampleFixes || {}).filter(([id]) => res.raw.get(id) && res.raw.get(id).e.entryId === eid);
      if (fx.length) {
        L.push('', '中文譯文修正（網站顯示新譯文；字庫與原始 HTML 保留原譯）：', '');
        fx.forEach(([id, f]) => L.push(`- ${id}：「${f.zhBefore}」→「${f.zh}」（${f.reason}）`));
      }
      if (info.pending && info.pending.length) { L.push('', '待確認：', ''); info.pending.forEach(t => L.push('- ' + t)); }
      L.push('');
    });
    const mg = res.reg.merged || {};
    if (Object.keys(mg).length) {
      L.push('已發布的學習單位整併（`registry.json` 的 merged；舊紀錄依此對照）：', '');
      Object.entries(mg).forEach(([id, m]) => L.push(`- ${id} → ${m.into}（對照第 ${m.mapVersion} 版${m.prevAliases && m.prevAliases.length ? `；原本對照到它的 ${m.prevAliases.join('、')} 一併改由 ${m.into} 承接` : ''}）`));
      L.push('');
    }
  }
  L.push('', '## 3. 合併清單', '', '完整清單（含每個原始字義的年度、角色、例句是否保留）：`lab/docs/reports/canonical-groups.csv`。', '');
  L.push('| canonical ID | 詞條 | 依據 | 成員（年度・角色・字義） |', '|---|---|---|---|');
  const role = s => (s.kind === 'original' ? '原題義' : (s.slotLabel || '延伸義'));
  res.groups.forEach(g => {
    const e = res.raw.get(g.id).e;
    const ms = g.members.map(id => { const s = res.raw.get(id).s; return `${id}（${s.year}・${role(s)}・${s.text.replace(/\|/g, '｜')}）`; }).join('<br>');
    if (g.members.length < 2) return;
    L.push(`| ${g.id} | ${e.headword} | ${g.basis === 'identical-text' ? '文字相同' : g.basis === 'same-meaning' ? '語義相同' : g.basis === 'curated' ? '人工確認' : '文字＋語義'} | ${ms} |`);
  });
  L.push('', '## 4. 審查後決定不合併（notMerged）', '');
  (decisions.notMerged || []).forEach(n => L.push(`- ${n.members.join('、')}：${n.reason}`));
  const po = partialOverlaps(lex, res.canonOf);
  L.push('', `## 5. 部分重疊、未合併的字義（${po.length} 組，供日後審查）`, '');
  L.push('同詞條、同詞性、中文字義有共同詞語但不是同一義項（多為 115 年延伸義的多義彙整，或同義但語境不同）。依規則 4 不自動合併。', '');
  po.forEach(x => L.push(`- ${x.e.headword}：${x.a.senseId}「${x.a.text}」／${x.b.senseId}「${x.b.text}」（共同：${x.shared.join('、')}）`));
  const ce = crossEntry(lex, res.canonOf);
  L.push('', `## 6. 跨詞條延伸字（${ce.length} 筆，本版不合併）`, '');
  L.push('延伸字的字形與另一個整合詞條相同（例：stick 的延伸字 stick to）。依「相同詞條」原則本版不合併，學習紀錄各自保留；如需跨詞條同步，可在下一版另行決定。', '');
  ce.forEach(x => L.push(`- ${x.e.headword} 的 ${x.s.senseId}「${x.s.text}」 → 詞條 ${x.t.headword}（${x.t.entryId}）`));
  L.push('');
  return L.join('\n');
}

/*
  v8.6.0：其他單字的疑似重複義候選（只列出、不合併；逐筆確認後才寫進 decisions.json 的 curated）
  A. 複合欄位：一個欄位寫了兩個以上詞性或用法（以「；」分段、各段以詞性開頭，或詞性兩種以上），而同詞條另有同詞性的學習單位。
  B. 同詞性、中文意思有共同詞語，但目前是不同學習單位（多為同義改寫，或「以…為特色」與「以…為特色、由…主演」這類部分重疊）。
*/
const POS_SEG = /^\s*(n|v|vt|vi|adj|adv|prep|conj|phr|aux|pron|art|num|int|linking-v)\.(\/(n|v|vt|vi|adj|adv|prep|conj|phr|linking-v)\.)*\s/;
export function isCompoundText(s) {
  const segs = String(s.text || '').split('；').filter(seg => POS_SEG.test(seg));
  return segs.length >= 2 || new Set((s.pos || []).map(p => String(p).toLowerCase())).size >= 2 && /；/.test(String(s.text || ''));
}
function buildCandidates(res, lex) {
  const cof = res.canonOf;
  const curatedE = new Set(Object.keys(res.out.curatedEntries || {}));
  const role = s => (s.kind === 'original' ? '原題義' : (s.slotLabel || '延伸義'));
  const fmtS = s => `${s.senseId}（${s.year}・${role(s)}）${String(s.text).replace(/\|/g, '｜')}`;
  const A = [], B = [];
  lex.entries.forEach(e => {
    if (curatedE.has(e.entryId)) return;
    const ss = e.senses || [];
    const unitIds = [...new Set(ss.map(s => cof(s.senseId)))];
    ss.forEach(s => {
      if (cof(s.senseId) !== s.senseId || !isCompoundText(s)) return;
      const sp = new Set((s.pos || []).map(p => String(p).toLowerCase()));
      const rel = unitIds.filter(u => u !== s.senseId).map(u => res.raw.get(u).s).filter(u => (u.pos || []).some(p => sp.has(String(p).toLowerCase())));
      if (rel.length) A.push({ e, s, rel });
    });
  });
  partialOverlaps(lex, cof).forEach(x => { if (!curatedE.has(x.e.entryId) && !isCompoundText(x.a) && !isCompoundText(x.b)) B.push(x); });
  const L = [];
  L.push('# 疑似重複義候選（v8.6.0，待逐筆確認）', '');
  L.push('> 由 `node lab/tools/build_canonical.mjs` 自動產生，請勿手動修改。這裡只列候選，**沒有任何合併**；確認後請比照 feature，把該詞條寫進 `lab/data/canonical/decisions.json` 的 `curated`。', '');
  L.push(`- A. 複合欄位與其他學習單位重疊：${A.length} 筆（${new Set(A.map(x => x.e.entryId)).size} 個詞條）`);
  L.push(`- B. 同詞性、中文意思部分相同的不同學習單位：${B.length} 組（${new Set(B.map(x => x.e.entryId)).size} 個詞條）`, '');
  L.push('## A. 複合欄位（一個欄位寫了兩個以上詞性或用法）', '');
  L.push('| 詞條 | 複合欄位 | 同詞性的其他學習單位 |', '|---|---|---|');
  A.forEach(x => L.push(`| ${x.e.headword} | ${fmtS(x.s)} | ${x.rel.map(fmtS).join('<br>')} |`));
  L.push('', '## B. 同詞性、中文意思部分相同', '');
  L.push('| 詞條 | 學習單位 1 | 學習單位 2 | 共同詞語 |', '|---|---|---|---|');
  B.forEach(x => L.push(`| ${x.e.headword} | ${fmtS(x.a)} | ${fmtS(x.b)} | ${x.shared.join('、')} |`));
  L.push('');
  return { text: L.join('\n'), a: A.length, b: B.length };
}

/* ---------------- 主程式 ---------------- */
function main() {
  const lexBuf = readFileSync(P.lexicon);
  const lex = JSON.parse(lexBuf);
  const decisions = JSON.parse(readFileSync(P.decisions, 'utf8'));
  const registry = existsSync(P.registry) ? JSON.parse(readFileSync(P.registry, 'utf8')) : null;
  const res = buildCanonical(lex, decisions, registry);
  res.out.lexicon.sha256 = sha(lexBuf).slice(0, 16);
  if (errors.length) { errors.forEach(m => console.error('✗ ' + m)); console.error(`規則檢查失敗：${errors.length} 項`); process.exit(1); }
  const outText = JSON.stringify(res.out, null, 1) + '\n';
  const regText = JSON.stringify(res.reg, null, 1) + '\n';
  const repText = buildReport(res, lex, decisions);
  const csvText = buildCsv(res);
  const cand = buildCandidates(res, lex);
  const targets = [[P.out, outText], [P.registry, regText], [P.report, repText], [P.csv, csvText], [P.candidates, cand.text]];
  if (CHECK) {
    let bad = 0;
    targets.forEach(([p, t]) => { if (!existsSync(p) || readFileSync(p, 'utf8') !== t) { bad++; console.error('✗ 與目前資料不一致：' + p.slice(LAB.length + 1)); } });
    if (bad) process.exit(1);
    console.log(`✓ canonical 檢查通過：${res.counts.rawSenses} 個原始義項 → ${res.counts.canonicalSenses} 個學習單位（${res.counts.mergedGroups} 組、mapVersion ${res.out.mapVersion}）`);
    return;
  }
  targets.forEach(([p, t]) => writeFileSync(p, t));
  console.log(`✓ 已產生 canonical：${res.counts.rawSenses} 個原始義項 → ${res.counts.canonicalSenses} 個學習單位（${res.counts.mergedGroups} 組、${res.counts.aliasIds} 個 alias、mapVersion ${res.out.mapVersion}、mapHash ${res.out.mapHash}）`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
