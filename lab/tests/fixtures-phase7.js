/* ==========================================================================
   Phase 7 測試用學習紀錄（只供 tests/ 使用，不會被網站載入、不會打包到正式網站的執行路徑）
   以固定亂數種子產生「看起來像真實使用」的備份檔：單字卡、智慧複習、自我測驗、錯題附註，
   並回傳每一筆紀錄，讓測試可以獨立計算預期值。
   ========================================================================== */
const DAY = 86400000, MIN = 60000, TZ = 8 * 3600000;
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* skip（選用，v8.3.0）：不產生紀錄的字義 ID（例如已併入其他學習單位的舊 ID），讓測試資料只使用 canonical 學習單位 */
function makeFixture(lex, { T0, seed = 7, nSenses = 220, days = 60, quizDays = 30, skip = null } = {}) {
  const R = rng(seed);
  const E = lex.entries;
  const entryOf = new Map(E.flatMap(e => e.senses.map(s => [s.senseId, e.entryId])));
  const all = E.flatMap(e => e.senses.map(s => s.senseId)).filter(id => !(skip && skip.has(id)));
  /* 每隔固定間距取字義，涵蓋各年度、大題、原題與延伸 */
  const step = Math.floor(all.length / nSenses);
  const picked = all.filter((_, i) => i % step === 3).slice(0, nSenses);
  const levelFor = i => (i < 50 ? 4 : i < 100 ? 3 : i < 140 ? 2 : i < 175 ? 1 : 0);
  const senses = [], logs = [], results = [], attempts = [];
  let n = 0;
  picked.forEach((sid, i) => {
    const lv = levelFor(i);
    if (!lv) return;
    const d0 = Math.floor(R() * days) + 1;      // 幾天前第一次學習
    const t1 = T0 - d0 * DAY + Math.floor(R() * 10 * 3600000);
    const ratingOf = { 1: 'again', 2: 'hard', 3: 'good', 4: 'good' }[lv];
    logs.push({ logId: `P7FC-${n++}`, source: 'flashcards', senseId: sid, entryId: entryOf.get(sid), rating: ratingOf, at: t1, levelBefore: 0, levelAfter: lv === 4 ? 3 : lv, mode: 'en-zh', cardUnit: 'sense', cardKey: sid, sessionId: 'P7FC', flipped: true, elapsedMs: 6000 + Math.floor(R() * 14000) });
    if (lv >= 3) {
      const t2 = t1 + Math.max(1, Math.floor(d0 / 3)) * DAY;
      if (t2 < T0) logs.push({ logId: `P7SR-${n++}`, source: 'srs', senseId: sid, entryId: entryOf.get(sid), rating: lv === 4 ? 'easy' : 'good', at: t2, levelBefore: lv === 4 ? 3 : 3, levelAfter: lv, mode: 'srs', cardUnit: 'sense', cardKey: sid, sessionId: 'P7SR', flipped: true, queue: 'learning', practice: false, elapsedMs: 5000 + Math.floor(R() * 9000), s: lv === 4 ? 25 : 6 });
    }
    if (lv === 4 && i % 10 === 0) {   // 曾熟練但最近又忘記（D3）
      logs.push({ logId: `P7RL-${n++}`, source: 'srs', senseId: sid, entryId: entryOf.get(sid), rating: 'again', at: T0 - 3 * DAY + i * 1000, levelBefore: 4, levelAfter: 1, mode: 'srs', cardUnit: 'sense', cardKey: sid, sessionId: 'P7SR', flipped: true, queue: 'review', practice: false, elapsedMs: 9000 });
    }
    senses.push({ id: sid, entryId: entryOf.get(sid), level: lv === 4 && i % 10 === 0 ? 1 : lv, fav: i % 17 === 0, favAt: i % 17 === 0 ? t1 : null, firstStudiedAt: t1, lastStudiedAt: t1, updatedAt: T0 - DAY });
  });
  /* 自我測驗：最近 quizDays 天中的 12 份測驗 */
  const learned = senses.filter(s => s.level > 0).map(s => s.id);
  const TYPES = ['meaning-choice', 'word-choice', 'polysemy', 'cloze-choice'];
  for (let a = 0; a < 12; a++) {
    const at = T0 - Math.floor(R() * quizDays + 1) * DAY + 15 * 3600000 - a * 60000;
    const aid = `P7A${String(a).padStart(2, '0')}`;
    const qs = [];
    for (let q = 0; q < 10; q++) {
      const sid = learned[(a * 7 + q * 3) % learned.length];
      const type = TYPES[(a + q) % TYPES.length];
      const r = R();
      const outcome = r < 0.68 ? 'correct' : r < 0.93 ? 'wrong' : 'unanswered';
      results.push({ resultId: `${aid}-${q}`, attemptId: aid, qIndex: q, senseId: sid, entryId: entryOf.get(sid), outcome, correct: outcome === 'correct', at, type, mode: 'practice', quizMode: 'custom', elapsedMs: 4000 + Math.floor(R() * 16000), autoReason: outcome === 'wrong' && type === 'polysemy' ? 'polysemy' : null });
      qs.push({ questionId: `${type}:${sid}`, type, senseId: sid });
    }
    attempts.push({ attemptId: aid, status: 'submitted', style: 'practice', label: `測驗 ${a + 1}`, startedAt: at - 5 * MIN, submittedAt: at, updatedAt: at, config: { mode: 'custom' }, questions: qs, answers: qs.map(() => ({ value: null, elapsedMs: 8000 })), score: { pct: 0 } });
  }
  /* 同一字義在 14 天內答錯 2 次（D1 最近反覆答錯） */
  const rep = learned.slice(0, 3);
  rep.forEach((sid, k) => [2, 5].forEach((d, j) => results.push({ resultId: `P7RW${k}-${j}`, attemptId: `P7RW${k}`, qIndex: j, senseId: sid, entryId: entryOf.get(sid), outcome: 'wrong', correct: false, at: T0 - d * DAY + k * 1000, type: 'meaning-choice', mode: 'practice', quizMode: 'custom', elapsedMs: 7000 })));
  const notes = {};
  results.filter(r => r.outcome === 'wrong').slice(0, 4).forEach((r, i) => { notes[r.senseId] = { reasons: [i % 2 ? 'polysemy' : 'meaning'], note: '', improvedAt: null, hidden: false, hiddenAt: null, updatedAt: T0 - DAY }; });
  const backup = {
    format: 'gsat-vocabulary-lab/progress', formatVersion: 4, app: { name: 'GSAT Vocabulary Lab', phase: 6 }, exportedAt: new Date(T0).toISOString(),
    entries: [], senses, reviewLogs: logs,
    quiz: { version: 1, attempts, results, notes },
  };
  return { backup, senses, logs, results, attempts, notes, picked };
}
module.exports = { makeFixture, DAY, MIN, TZ };
