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

export function buildCanonical(lex, decisions, registry) {
  const raw = new Map(); // senseId -> { s, e }
  lex.entries.forEach(e => (e.senses || []).forEach(s => raw.set(s.senseId, { s, e })));

  /* ---- union-find ---- */
  const parent = new Map();
  const find = x => { let r = x; while (parent.get(r) !== r) r = parent.get(r); let c = x; while (parent.get(c) !== r) { const n = parent.get(c); parent.set(c, r); c = n; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(rb, ra); };
  raw.forEach((v, id) => parent.set(id, id));
  const basisOf = new Map(); // root(after) -> Set(basis) 之後再計算
  const pairBasis = []; // [a, b, basis, note]

  /* 1. 自動：同一詞條內文字完全相同 */
  lex.entries.forEach(e => {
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
    const e0 = recs[0].e.entryId, p0 = posKey(recs[0].s), f0 = normForm(recs[0].s.form);
    recs.forEach((r, i) => {
      if (r.e.entryId !== e0) err(`decisions.groups[${gi}]：${ms[i]} 屬於 ${r.e.entryId}（${r.e.headword}），與 ${ms[0]} 不同詞條；跨詞條不合併`);
      if (posKey(r.s) !== p0) err(`decisions.groups[${gi}]：${ms[i]} 詞性「${posKey(r.s) || '無'}」與 ${ms[0]}「${p0 || '無'}」不同`);
      if (normForm(r.s.form) !== f0) err(`decisions.groups[${gi}]：${ms[i]} 字形「${r.s.form || '無'}」與 ${ms[0]}「${recs[0].s.form || '無'}」不同`);
    });
    for (let i = 1; i < ms.length; i++) { union(ms[0], ms[i]); pairBasis.push([ms[0], ms[i], 'same-meaning']); }
    ms.forEach(id => { if (g.note) notes.set(id, g.note); });
  });

  /* 3. 組合結果 */
  const groupsByRoot = new Map();
  raw.forEach((v, id) => { const r = find(id); if (!groupsByRoot.has(r)) groupsByRoot.set(r, []); groupsByRoot.get(r).push(id); });
  const pairsByRoot = new Map();
  pairBasis.forEach(([a, , b]) => { const r = find(a); if (!pairsByRoot.has(r)) pairsByRoot.set(r, new Set()); pairsByRoot.get(r).add(b); });

  const groups = [];
  groupsByRoot.forEach((ids, root) => {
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
    ids.forEach(id => { const k = exKey(raw.get(id).s.example); if (!k || seen.has(k)) return; seen.add(k); examples.push(id); });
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
  Object.keys(prev).forEach(a => {
    if (!aliases[a]) err(`registry：已發布的對照 ${a} → ${prev[a]} 不見了（不可撤銷；若要拆分請在 registry.json 的 retired 登記並遞增 mapVersion）`);
    else if (aliases[a] !== prev[a]) err(`registry：${a} 原本對照到 ${prev[a]}，現在變成 ${aliases[a]}（canonical ID 不可改變）`);
  });
  Object.keys(prev.length ? {} : {}).forEach(() => {});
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
  const byBasis = { 'identical-text': 0, 'same-meaning': 0, mixed: 0 };
  groups.forEach(g => { byBasis[g.basis]++; });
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
  canonYears.forEach(ys => ys.forEach(y => { byYear[y].canonicalSenses++; }));
  const multiYearCanon = [...canonYears.values()].filter(ys => ys.size > 1).length;
  const entriesTouched = new Set(groups.map(g => g.entryId));
  const counts = {
    entries: lex.entries.length,
    records: lex.entries.reduce((n, e) => n + (e.sources || []).length, 0),
    rawSenses: rawCount,
    canonicalSenses: canonicalCount,
    mergedGroups: groups.length,
    aliasIds: aliasPairs.length,
    entriesWithMerges: entriesTouched.size,
    crossYearGroups: groups.filter(g => new Set(g.members.map(id => raw.get(id).s.year)).size > 1).length,
    sameYearGroups: groups.filter(g => new Set(g.members.map(id => raw.get(id).s.year)).size === 1).length,
    withinRecordGroups: groups.filter(g => new Set(g.members.map(id => raw.get(id).s.recordId)).size < g.members.length).length,
    multiYearCanonicalSenses: multiYearCanon,
    originalRaw: [...raw.values()].filter(v => v.s.kind === 'original').length,
    originalCanonical: origCanon,
    examplesRaw: rawCount,
    examplesUnique: exUnique,
    byBasis,
    byYear,
  };

  const out = {
    format: FORMAT,
    formatVersion: 1,
    mapVersion,
    mapHash,
    generator: 'lab/tools/build_canonical.mjs',
    lexicon: { dataVersion: lex.dataVersion || null, schemaVersion: lex.schemaVersion || null },
    rule: 'canonical sense ID＝該義項最早出現（年度→原始詞條序→字義位置）的原始字義 ID；alias（其他原始字義 ID）永久對照到 canonical ID。',
    counts,
    groups,
  };
  const reg = {
    format: REGISTRY_FORMAT,
    formatVersion: 1,
    mapVersion,
    mapHash,
    note: '已發布的 alias → canonical 對照。不可刪除、不可改指；建置工具會檢查。學生紀錄的遷移依此對照進行。',
    aliases: Object.fromEntries(aliasPairs),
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
  L.push('# 跨年度重複義項整合報告（v8.3.0）', '');
  L.push('> 由 `node lab/tools/build_canonical.mjs` 自動產生，請勿手動修改。判斷依據：`lab/data/canonical/decisions.json`。', '');
  L.push('## 1. 數量', '');
  L.push('| 項目 | 修正前 | 修正後 |', '|---|---:|---:|');
  L.push(`| 整合詞條（canonical lemma） | ${fmt(c.entries)} | ${fmt(c.entries)} |`);
  L.push(`| 原始詞卡（出處） | ${fmt(c.records)} | ${fmt(c.records)}（全部保留） |`);
  L.push(`| 原始義項紀錄（raw sense） | ${fmt(c.rawSenses)} | ${fmt(c.rawSenses)}（全部保留，ID 不變） |`);
  L.push(`| 學習單位（唯一義項，canonical sense） | ${fmt(c.rawSenses)} | ${fmt(c.canonicalSenses)} |`);
  L.push(`| 含原題義的學習單位 | ${fmt(c.originalRaw)} | ${fmt(c.originalCanonical)} |`);
  L.push(`| 顯示的例句 | ${fmt(c.examplesRaw)} | ${fmt(c.examplesUnique)}（移除完全相同的重複例句） |`, '');
  L.push(`- 合併組數：${fmt(c.mergedGroups)} 組（文字完全相同 ${c.byBasis['identical-text']}、語義相同 ${c.byBasis['same-meaning']}、兩者皆有 ${c.byBasis.mixed}），共 ${fmt(c.aliasIds)} 個原始字義 ID 改為對照到 canonical ID。`);
  L.push(`- 涉及詞條：${fmt(c.entriesWithMerges)} 個；跨年度 ${c.crossYearGroups} 組、同年度不同題目 ${c.sameYearGroups} 組（其中含同一張詞卡內重複 ${c.withinRecordGroups} 組）。`);
  L.push(`- 出現在兩個以上年度的學習單位：${fmt(c.multiYearCanonicalSenses)} 個。`, '');
  L.push('### 各年度', '', '| 年度 | 原始義項 | 該年度出現的學習單位 |', '|---|---:|---:|');
  Object.keys(c.byYear).sort().forEach(y => L.push(`| ${y} | ${fmt(c.byYear[y].rawSenses)} | ${fmt(c.byYear[y].canonicalSenses)} |`));
  L.push('', '> 各年度學習單位加總會大於全部學習單位，因為跨年度的同一義項在每個年度都算一次（單一年度篩選時仍完整呈現該年度內容）。', '');
  L.push('## 2. 判斷規則', '');
  (decisions.policy || []).forEach(p => L.push('- ' + p));
  L.push('', '## 3. 合併清單', '', '完整清單（含每個原始字義的年度、角色、例句是否保留）：`lab/docs/reports/canonical-groups.csv`。', '');
  L.push('| canonical ID | 詞條 | 依據 | 成員（年度・角色・字義） |', '|---|---|---|---|');
  const role = s => (s.kind === 'original' ? '原題義' : (s.slotLabel || '延伸義'));
  res.groups.forEach(g => {
    const e = res.raw.get(g.id).e;
    const ms = g.members.map(id => { const s = res.raw.get(id).s; return `${id}（${s.year}・${role(s)}・${s.text.replace(/\|/g, '｜')}）`; }).join('<br>');
    L.push(`| ${g.id} | ${e.headword} | ${g.basis === 'identical-text' ? '文字相同' : g.basis === 'same-meaning' ? '語義相同' : '文字＋語義'} | ${ms} |`);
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
  const targets = [[P.out, outText], [P.registry, regText], [P.report, repText], [P.csv, csvText]];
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
