/* ==========================================================================
   測試共用（v8.6.0 起）：比對題庫與舊版時，辨認「經人工核准的資料修正」造成的預期差異。
   - v8.6.0：feature（112 學測閱讀）例句中文譯文校訂（data/canonical/decisions.json 的 exampleFixes，
     同步寫入 data/quiz/quality-fixes.json 只改中文的 exampleFixes）。字庫檔案與原始 HTML 不改，
     題庫只會有對應字義題目的 translation 與 qualityFix 欄位改變；manifest 的檔案雜湊因此更新。
   quizChangesBeyondFixes(repo, ref) 回傳「預期以外」的差異清單（空陣列＝只有核准的修正）。
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function zhOnlyFixes(lab) {
  const q = JSON.parse(fs.readFileSync(path.join(lab, 'data/quiz/quality-fixes.json'), 'utf8'));
  const c = JSON.parse(fs.readFileSync(path.join(lab, 'data/canonical-senses.json'), 'utf8'));
  const out = new Map();
  Object.entries(q.exampleFixes || {}).forEach(([sid, f]) => {
    if (f && f.zhBefore && f.zh && !f.from && !f.to) out.set(sid, f);
  });
  /* 題庫的中文修正必須與網站顯示的修正（canonical exampleFixes）一致 */
  const mismatch = [...out.entries()].filter(([sid, f]) => !c.exampleFixes || !c.exampleFixes[sid] || c.exampleFixes[sid].zh !== f.zh || c.exampleFixes[sid].zhBefore !== f.zhBefore).map(([sid]) => sid);
  return { fixes: out, mismatch };
}

function quizChangesBeyondFixes(repo, ref, dirs = ['lab/data/quiz', 'lab/data/supplement']) {
  const lab = path.join(repo, 'lab');
  const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 1 << 30 });
  const files = git('diff', '--name-only', ref, '--', ...dirs).toString().trim().split('\n').filter(Boolean);
  if (!files.length) return [];
  const { fixes, mismatch } = zhOnlyFixes(lab);
  const bad = mismatch.map(sid => `題庫與網站的譯文修正不一致：${sid}`);
  for (const f of files) {
    const name = f.replace(/^lab\/data\/quiz\//, '');
    if (name === 'manifest.json') continue;   // 檔案雜湊；內容由 build_quiz_bank --check 檢查
    let a, b;
    try { a = JSON.parse(git('show', `${ref}:${f}`)); } catch (e) { bad.push(`${f}（舊版沒有這個檔案）`); continue; }
    try { b = JSON.parse(fs.readFileSync(path.join(repo, f), 'utf8')); } catch (e) { bad.push(`${f}（已刪除）`); continue; }
    if (name === 'quality-fixes.json') {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => k !== 'updatedAt' && k !== 'exampleFixes' && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      const ea = a.exampleFixes || {}, eb = b.exampleFixes || {};
      const changed = [...new Set([...Object.keys(ea), ...Object.keys(eb)])].filter(k => JSON.stringify(ea[k]) !== JSON.stringify(eb[k]));
      const badFix = changed.filter(k => ea[k] !== undefined || !fixes.has(k));
      if (keys.length || badFix.length) bad.push(`${f}：${keys.concat(badFix).join('、')}`);
      continue;
    }
    if (!Array.isArray(b.questions)) { bad.push(f); continue; }
    const top = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => k !== 'questions' && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    if (top.length) bad.push(`${f}：${top.join('、')}`);
    const am = new Map((a.questions || []).map(q => [q.questionId, q]));
    if (am.size !== b.questions.length) bad.push(`${f}：題數 ${am.size} → ${b.questions.length}`);
    b.questions.forEach(q => {
      const o = am.get(q.questionId);
      if (!o) { bad.push(`${f}：新增 ${q.questionId}`); return; }
      const ks = [...new Set([...Object.keys(o), ...Object.keys(q)])].filter(k => JSON.stringify(o[k]) !== JSON.stringify(q[k]));
      if (!ks.length) return;
      const fx = fixes.get(q.senseId);
      const ok = fx && ks.every(k => k === 'translation' || k === 'qualityFix') && o.translation === fx.zhBefore && q.translation === fx.zh;
      if (!ok) bad.push(`${f}：${q.questionId} ${ks.join('、')}`);
    });
  }
  return bad;
}

module.exports = { quizChangesBeyondFixes, zhOnlyFixes };
