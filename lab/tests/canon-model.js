/* ==========================================================================
   v8.3.0 測試共用：由 lexicon.json＋canonical-senses.json 獨立建立「學習單位」模型（不載入網站程式）
   - 跨年度（或同一年度不同題目）相同的義項合併為一個學習單位，ID＝canonical ID（最早出現的原始字義 ID）。
   - 顯示內容取第一個原題義出處，沒有原題義就取最早出處；含任一原題義出處即為原題義。
   - 例句：依顯示出處在前、其他出處依序，英文（不分大小寫）與中文都相同者只留一句。
   - 篩選與搜尋：學習單位的任一出處（原始字義）符合即納入。
   對照檔不存在時（v8.3.0 以前的網站），學習單位＝原始字義。
   ========================================================================== */
const fs = require('fs');
const path = require('path');

function loadCanon(dataDir) {
  const p = path.join(dataDir, 'canonical-senses.json');
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}
const exKey = ex => String(ex.en || '').replace(/\s+/g, ' ').trim().toLowerCase() + '\u0001' + String(ex.zh || '').replace(/\s+/g, ' ').trim();

function buildUnits(lex, canon) {
  const canonOf = new Map(), groupOf = new Map();
  if (canon && Array.isArray(canon.groups)) canon.groups.forEach(g => { groupOf.set(g.id, g); g.members.forEach(m => canonOf.set(m, g.id)); });
  const cid = id => canonOf.get(id) || id;
  const raw = new Map();
  lex.entries.forEach(e => e.senses.forEach(s => raw.set(s.senseId, { e, s, src: e.sources.find(x => x.recordId === s.recordId) || null })));
  const unitsByEntry = new Map(), unitById = new Map();
  let examples = 0;
  lex.entries.forEach(e => {
    const units = [];
    e.senses.forEach(s => {
      if (cid(s.senseId) !== s.senseId) return;
      const g = groupOf.get(s.senseId);
      const members = (g ? g.members : [s.senseId]).map(id => raw.get(id).s);
      const base = members.find(r => r.kind === 'original') || s;
      const occ = members.map(r => { const src = raw.get(r.senseId).src; return { senseId: r.senseId, year: r.year, part: src && src.part ? src.part.code : null, kind: r.kind, text: r.text }; });
      const seen = new Set(), exs = [];
      [base, ...members.filter(r => r !== base)].forEach(r => {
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
        text: base.text, pos: base.pos, form: base.form, kind: occ.some(o => o.kind === 'original') ? 'original' : 'extended',
        years: [...new Set(occ.map(o => o.year))].sort((a, b) => a - b),
      };
      units.push(u);
      unitById.set(u.senseId, u);
    });
    unitsByEntry.set(e.entryId, units);
  });
  return { cid, raw, unitsByEntry, unitById, total: unitById.size, examples, unitsOf: e => unitsByEntry.get(e.entryId || e) || [] };
}

module.exports = { loadCanon, buildUnits };
