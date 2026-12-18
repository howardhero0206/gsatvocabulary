/* ==========================================================================
   v8.3.0 測試共用：由 lexicon.json＋canonical-senses.json 獨立建立「學習單位」模型（不載入網站程式）
   - 跨年度（或同一年度不同題目）相同的義項合併為一個學習單位，ID＝canonical ID（最早出現的原始字義 ID）。
   - 顯示內容取第一個原題義出處，沒有原題義就取最早出處；含任一原題義出處即為原題義。
   - 例句：依顯示出處在前、其他出處依序，英文（不分大小寫）與中文都相同者只留一句。
   - 篩選與搜尋：學習單位的任一出處（原始字義）符合即納入。
   對照檔不存在時（v8.3.0 以前的網站），學習單位＝原始字義。
   v8.6.0：人工確認的用法（group.curated，例：feature）——
   - 顯示內容＝人工確認的「詞性＋句型｜中文」（curated.text、curated.pos）。
   - 出處＝成員＋複合欄位也列出這個用法的出處（covers，cover:true，沒有例句、不參與熟悉度合併），依原始順序。
   - 例句：原題義出處的例句在前、其他依原始順序；例句中文修正（canonical.exampleFixes）先套用。
   ========================================================================== */
const fs = require('fs');
const path = require('path');

function loadCanon(dataDir) {
  const p = path.join(dataDir, 'canonical-senses.json');
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}
const exKey = ex => String(ex.en || '').replace(/\s+/g, ' ').trim().toLowerCase() + '\u0001' + String(ex.zh || '').replace(/\s+/g, ' ').trim();

const rawOrder = id => { const m = /^R(\d{3})-(\d{4})-(O|X(\d+))$/.exec(String(id)); return m ? Number(m[1]) * 1e6 + Number(m[2]) * 10 + (m[3] === 'O' ? 0 : Number(m[4])) : 9e9; };

function buildUnits(lex, canon) {
  const canonOf = new Map(), groupOf = new Map();
  if (canon && Array.isArray(canon.groups)) canon.groups.forEach(g => { groupOf.set(g.id, g); g.members.forEach(m => canonOf.set(m, g.id)); });
  const cid = id => canonOf.get(id) || id;
  const fixes = (canon && canon.exampleFixes) || {};
  const raw = new Map();
  lex.entries.forEach(e => e.senses.forEach(s => {
    const fx = fixes[s.senseId];
    const ex = fx && s.example && s.example.zh === fx.zhBefore ? { ...s.example, zh: fx.zh } : s.example;
    raw.set(s.senseId, { e, s: ex === s.example ? s : { ...s, example: ex }, src: e.sources.find(x => x.recordId === s.recordId) || null });
  }));
  const occOf = (r, cover) => { const src = raw.get(r.senseId).src; const o = { senseId: r.senseId, year: r.year, part: src && src.part ? src.part.code : null, kind: r.kind, text: r.text }; if (cover) { o.cover = true; o.coverPart = cover.part; } return o; };
  const unitsByEntry = new Map(), unitById = new Map();
  let examples = 0;
  lex.entries.forEach(e => {
    const units = [];
    e.senses.forEach(s => {
      if (cid(s.senseId) !== s.senseId) return;
      const g = groupOf.get(s.senseId);
      const cur = g && g.curated;
      const members = (g ? g.members : [s.senseId]).map(id => raw.get(id).s);
      const self = raw.get(s.senseId).s;
      const ordered = cur ? members.slice().sort((a, b) => rawOrder(a.senseId) - rawOrder(b.senseId)) : null;
      const base = cur ? (ordered.find(r => r.kind === 'original') || ordered[0]) : (members.find(r => r.kind === 'original') || self);
      let occ = members.map(r => occOf(r));
      if (cur) occ = occ.concat((g.covers || []).map(c => occOf(raw.get(c.senseId).s, c))).sort((a, b) => rawOrder(a.senseId) - rawOrder(b.senseId));
      const exOrder = cur ? ordered.filter(r => r.kind === 'original').concat(ordered.filter(r => r.kind !== 'original')) : [base, ...members.filter(r => r !== base)];
      const seen = new Set(), exs = [];
      exOrder.forEach(r => {
        const ex = r.example;
        if (!ex || !(ex.en || ex.zh)) return;
        const k = exKey(ex);
        if (seen.has(k)) return;
        seen.add(k);
        exs.push({ en: ex.en || '', zh: ex.zh || '', year: r.year, senseId: r.senseId });
      });
      examples += exs.length;
      const u = {
        senseId: s.senseId, entryId: e.entryId, base, members, occ, examples: exs,
        text: cur ? cur.text : base.text, pos: cur ? cur.pos : base.pos, form: base.form, kind: members.some(r => r.kind === 'original') ? 'original' : 'extended',
        curated: cur || null, covers: cur ? (g.covers || []).slice() : [],
        coverSenses: cur ? (g.covers || []).map(c => raw.get(c.senseId).s) : [],   // 年度／大題／原題延伸篩選也會找到（複合欄位也列出這個用法）
        years: [...new Set(occ.map(o => o.year))].sort((a, b) => a - b),
      };
      units.push(u);
      unitById.set(u.senseId, u);
    });
    const ce = canon && canon.curatedEntries && canon.curatedEntries[e.entryId];
    if (ce && Array.isArray(ce.units)) units.sort((a, b) => ce.units.indexOf(a.senseId) - ce.units.indexOf(b.senseId));   // v8.6.0：依人工確認的用法順序
    unitsByEntry.set(e.entryId, units);
  });
  return { cid, raw, unitsByEntry, unitById, total: unitById.size, examples, unitsOf: e => unitsByEntry.get(e.entryId || e) || [] };
}

module.exports = { loadCanon, buildUnits, rawOrder };
