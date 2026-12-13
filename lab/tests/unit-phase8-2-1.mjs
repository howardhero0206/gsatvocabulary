/* ==========================================================================
   Phase 8.2.1 單元測試：最終題庫品質修正與 180 題審查修訂稿整合（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase8-2-1.mjs [lab/data/lexicon.json]
   範圍：
     L01～L15 分支上的題庫：21 題複核修正、文法教學註記誘答、字義與詞形顯示修正、聽音拼字同音字、
              解析格式、140 題修訂稿完整性與分類、40 題模擬題、暫緩與停用題隔離、舊版相容、離線清單、字庫與原始 HTML。
     L16～L22 核准重現（在暫存副本依 docs/review/phase8.2.1/approval-proposal.json 重新套用核准，結果須與分支相同）：
              題庫重建、熟字僻義／多義字辨識／學測模擬／混合／錯題重測／弱點測驗組卷、同字義不重複、
              選項打亂與判分、題數不足時不補題、未核准題目不出題。
     L23 品牌名稱；L24 Howard 最終審查 33 題修正（docs/review/phase8.2.1/final-review-patch.json）已套用、暫緩題不出題；
     L25 只出指定字義的測驗不混入其他字義的模擬題。
   需要 git（比對 origin/main）。ONLY=L01,L05 只跑指定項目（L17～L22 需要 L16）。
   ========================================================================== */
import { readFileSync, writeFileSync, existsSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const sha = b => createHash('sha256').update(b).digest('hex');

/* fetch 改讀本機檔案；ROOT 可切換到模擬核准的暫存副本 */
let ROOT = lab;
globalThis.fetch = async url => {
  const p = resolve(ROOT, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const modAt = (root, p) => import(pathToFileURL(resolve(root, p)).href);
const readAt = (root, p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));

const T = await modAt(lab, 'js/quiz/types.js');
const B = await modAt(lab, 'js/quiz/builder.js');
const S = await modAt(lab, 'js/quiz/scoring.js');
const A = await modAt(lab, 'js/quiz/answer.js');
const V = await modAt(lab, 'js/quiz/validate.js');
const L = await modAt(lab, 'js/quiz/lang.js');
const bank = await modAt(lab, 'js/quiz/bank.js');
const { buildData } = await modAt(lab, 'js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
await bank.loadBase();
await bank.loadTypes(T.AUTO_TYPES);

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
const autoBank = (t, root = lab) => readAt(root, `data/quiz/auto/${t}.json`).questions;
const FIX = readAt(lab, 'data/quiz/quality-fixes.json');
const PUB = readAt(lab, 'data/quiz/review-overrides.json').decisions;
const CUR = readAt(lab, 'data/quiz/curated/rare-sense-revised.json');
const MOCK = readAt(lab, 'data/quiz/mock-gsat.json');
const PROPOSAL = readAt(lab, 'docs/review/phase8.2.1/approval-proposal.json');
const ALL = T.AUTO_TYPES.flatMap(t => autoBank(t));
const byId = new Map(ALL.map(q => [q.questionId, q]));
const mainBank = t => JSON.parse(git('show', `origin/main:lab/data/quiz/auto/${t}.json`)).questions;
const mainById = new Map(['cloze-choice', 'cloze-typing', 'pos-choice', 'polysemy', 'rare-sense', 'meaning-choice', 'listening', 'word-choice', 'spelling', 'listen-spell', 'matching'].flatMap(t => mainBank(t)).map(q => [q.questionId, q]));
const status = q => (PUB[q.questionId] && PUB[q.questionId].reviewStatus) || q.reviewStatus;
const usableNow = q => V.isUsable({ ...q, reviewStatus: status(q) });
const senseWord = sid => { const s = data.senseById.get(sid); const e = s && data.entries.find(x => x.entryId === data.senseToEntry.get(sid)); return s ? (s.form || (e && e.headword) || '') : ''; };
const scopeOf = (d, b) => b.scopeSenses(d, b.sanitizeConfig({ mode: 'mixed' }), { level: () => 0, senseFav: () => false, entryFav: () => false });

/* ================================================================ L01 */
await check('L01', '21 題複核：15 題更換誘答後選項不含被排除的字（含 Phase 8.2.1 新增的字），正解仍在題庫內部第一個', () => {
  const NEW = {
    'cloze-choice:R114-0159-X1': ['address'], 'cloze-choice:R115-0121-X2': ['moderate'], 'cloze-choice:R113-0074-X1': ['confirm'],
    'cloze-choice:R115-0094-X3': ['influence'], 'cloze-choice:R112-0086-X2': ['legitimate', 'remarkable', 'undoubted'],
    'cloze-choice:R114-0045-O': ['intensify'], 'cloze-choice:R115-0016-O': ['understandably', 'legitimately', 'potentially'],
    'cloze-choice:R115-0206-O': ['official', 'eligible'], 'cloze-choice:R111-0006-X1': ['accelerate'], 'cloze-choice:R114-0094-X1': ['elementary'],
    'cloze-choice:R113-0144-X2': ['brutal'], 'cloze-choice:R113-0161-O': ['legitimate', 'realistic', 'promising'],
    'cloze-choice:R111-0013-X2': ['consequently'], 'cloze-choice:R114-0084-X2': ['stress'], 'cloze-choice:R112-0032-X2': ['emerge'],
  };
  const bad = [];
  for (const [id, words] of Object.entries(NEW)) {
    const q = byId.get(id);
    const listed = (FIX.excludeDistractors[id] || {}).words || [];
    const ban = new Set(listed.map(L.normEn));
    const hit = q.options.slice(1).filter(o => ban.has(L.normEn(o.text)) || (o.senseId && ban.has(L.normEn(senseWord(o.senseId)))));
    if (!words.every(w => listed.includes(w)) || hit.length || q.options.length !== 4 || q.options[0].text !== q.correctAnswer || !usableNow(q)) bad.push(id);
  }
  return { ok: !bad.length, detail: `${Object.keys(NEW).length} 題、有問題 ${bad.length} ${bad.join(',')}；例：${byId.get('cloze-choice:R113-0144-X2').options.map(o => o.text).join(' / ')}` };
});

/* ================================================================ L02 */
await check('L02', '例句修正：contradict（補結果子句＋中文）、flush（改正 and prevented 語法）、indigenous（community）只改題庫，字庫原文保留', () => {
  const lexEn = sid => data.senseById.get(sid).example.en;
  const c = byId.get('cloze-choice:R114-0159-X1'), f = byId.get('cloze-typing:R114-0062-X1'), i = byId.get('cloze-choice:R115-0206-O');
  const ok1 = /previous month, so nobody believed him\.$/.test(c.questionText) && /所以沒有人相信他。$/.test(c.translation) && !/nobody/.test(lexEn('R114-0159-X1'));
  const ok2 = /dirt inside it that had been preventing water/.test(f.questionText) && /and prevented water/.test(lexEn('R114-0062-X1'));
  const ok3 = /an _{3,} community where/.test(i.questionText) && /indigenous district/.test(lexEn('R115-0206-O'));
  const types = ['cloze-choice', 'cloze-typing', 'pos-choice'].map(t => byId.get(`${t}:R114-0159-X1`)).every(q => q && /nobody believed him/.test(q.questionText) && /沒有人相信他/.test(q.translation));
  return { ok: ok1 && ok2 && ok3 && types, detail: `contradict ${ok1}（三種例句題型一致 ${types}）、flush ${ok2}、indigenous ${ok3}` };
});

/* ================================================================ L03 */
await check('L03', '停用與保留：captivating／perfect／prominent 克漏字、eligibly 例句題停用；relevantly 與三題 retain 維持；同字義其他題型照常可用', () => {
  const off = ['cloze-choice:R113-0152-X1', 'cloze-choice:R115-0136-X2', 'cloze-choice:R115-0178-X1', 'cloze-choice:R113-0037-O', 'cloze-typing:R113-0037-O', 'pos-choice:R113-0037-O'];
  const offOk = off.filter(id => PUB[id] && PUB[id].reviewStatus === 'rejected' && !bank.usable(byId.get(id)));
  const keep = ['cloze-typing:R113-0152-X1', 'cloze-typing:R115-0136-X2', 'cloze-typing:R115-0178-X1', 'meaning-choice:R113-0037-O', 'cloze-choice:R114-0040-O', 'cloze-choice:R111-0135-X2', 'cloze-choice:R115-0081-X2'];
  const keepOk = keep.filter(id => bank.usable(byId.get(id)));
  const rel = byId.get('cloze-choice:R114-0040-O'), relMain = mainById.get('cloze-choice:R114-0040-O');
  const relSame = JSON.stringify(rel) === JSON.stringify(relMain);
  return { ok: offOk.length === off.length && keepOk.length === keep.length && relSame, detail: `停用 ${offOk.length}/${off.length}、保留可用 ${keepOk.length}/${keep.length}、relevantly 與 main 完全相同 ${relSame}` };
});

/* ================================================================ L04 */
await check('L04', '文法教學註記不當選項：for which／gain worldwide recognition／redistributed／redistributing 的中文不出現在任何可用題目的選項中（34 題已更換）', () => {
  const NOTE = new Set(Object.keys(FIX.noteOnlySenses));
  const texts = ['正式關係詞組', '較自然搭配', '過去式／過去分詞', '現在分詞／動名詞'];
  const bad = ALL.filter(q => usableNow(q) && (q.options || []).some(o => (o.senseId && o.senseId !== q.senseId && NOTE.has(o.senseId)) || texts.some(t => o.text === t || o.text.endsWith(' ' + t))));
  const own = ALL.filter(q => NOTE.has(q.senseId) && usableNow(q)).map(q => q.questionType);
  const fixed = Object.values(FIX.excludeDistractors).filter(f => f.words.includes('redistributing') && f.words.includes('for which')).length;
  return { ok: !bad.length && NOTE.size === 4 && fixed === 34 && own.every(t => ['cloze-typing', 'pos-choice', 'preposition'].includes(t)),
    detail: `仍以註記當選項 ${bad.length} ${bad.slice(0, 3).map(q => q.questionId).join(',')}；已更換 ${fixed} 題；註記字義本身仍可出的題型：${[...new Set(own)].join('、')}` };
});

/* ================================================================ L05 */
await check('L05', '中文教學註記：「(非此題關係詞)」「(拼字辨析)」不出現在可用題目的題幹、選項、答案與解析；配對題停用；字庫原文保留', () => {
  const marks = ['(非此題關係詞)', '(拼字辨析)'];
  const leak = ALL.filter(q => usableNow(q) && marks.some(m => [q.questionText, q.correctAnswer, q.explanation, ...(q.options || []).map(o => o.text)].some(t => String(t || '').includes(m))));
  const forThat = byId.get('meaning-choice:R113-0047-O'), stat = byId.get('spelling:R114-0109-X1');
  const lexOk = data.senseById.get('R113-0047-O').text.includes('(非此題關係詞)') && data.senseById.get('R114-0109-X1').text.includes('(拼字辨析)');
  const matchOff = ['matching:R113-0047-O', 'matching:R114-0109-X1'].every(id => !bank.usable(byId.get(id)));
  return { ok: !leak.length && forThat.correctAnswer === '為了那件事' && stat.questionText === 'n. 文具' && lexOk && matchOff,
    detail: `含註記的可用題 ${leak.length}；for that 答案「${forThat.correctAnswer}」、stationery 題幹「${stat.questionText}」；字庫保留 ${lexOk}；配對題停用 ${matchOff}` };
});

/* ================================================================ L06 */
await check('L06', 'spectacle「眼鏡」：五種題型改用 spectacles（題幹、發音、答案、字母數）；寫單數判為不適當詞形；配對題停用；字庫保留 spectacle', () => {
  const types = ['meaning-choice', 'listening', 'word-choice', 'spelling', 'listen-spell'];
  const qs = types.map(t => byId.get(`${t}:R114-0143-X2`));
  const ok = qs.every(q => !JSON.stringify([q.questionText, q.audio, q.correctAnswer, q.acceptedAnswers, (q.options || []).filter(o => o.senseId === q.senseId).map(o => o.text)]).match(/"spectacle"/))
    && byId.get('spelling:R114-0143-X2').hint.length === 10 && byId.get('listen-spell:R114-0143-X2').audio === 'spectacles' && byId.get('meaning-choice:R114-0143-X2').questionText === 'spectacles';
  const sp = byId.get('spelling:R114-0143-X2');
  const single = A.checkTyped('spectacle', sp.acceptedAnswers, { lemma: sp.lemma, group: sp.group });
  const plural = A.checkTyped('spectacles', sp.acceptedAnswers, { lemma: sp.lemma, group: sp.group });
  const matchOff = !bank.usable(byId.get('matching:R114-0143-X2'));
  const lexKeep = senseWord('R114-0143-X2') === 'spectacle';
  return { ok: ok && single.verdict === 'wrong-form' && !single.correct && plural.correct && matchOff && lexKeep,
    detail: `五種題型改用 spectacles ${ok}；寫 spectacle → ${single.verdict}；spectacles → ${plural.verdict}；配對題停用 ${matchOff}；字庫字形 ${senseWord('R114-0143-X2')}` };
});

/* ================================================================ L07 */
await check('L07', '聽音拼字同音字：draught、enquiry（同音同義英式拼法）判為正確；同音異義字判錯並說明；同音的聽音拼字題中文提示都不同', () => {
  const ls = autoBank('listen-spell').filter(usableNow);
  const d = byId.get('listen-spell:R114-0019-X3'), e = byId.get('listen-spell:R113-0095-O');
  const uk = A.checkTyped('draught', d.acceptedAnswers).correct && A.checkTyped('enquiry', e.acceptedAnswers).correct && A.checkTyped('draft', d.acceptedAnswers).correct;
  const st = byId.get('listen-spell:R114-0109-X1');
  const h = A.checkTyped('stationary', st.acceptedAnswers, { lemma: st.lemma, group: st.group });
  // 任兩題答案互為同音字時，中文提示必須不同（學生能依中文判斷拼法）
  let pairs = 0, same = 0;
  const ex = [];
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
    if (!A.isHomophone(ls[i].correctAnswer, ls[j].correctAnswer)) continue;
    pairs++;
    if (ls[i].questionText === ls[j].questionText) { same++; ex.push(`${ls[i].correctAnswer}/${ls[j].correctAnswer}`); }
  }
  return { ok: uk && h.verdict === 'homophone' && !h.correct && /同音異義字/.test(h.note) && pairs > 0 && !same,
    detail: `英式拼法接受 ${uk}；stationary → ${h.verdict}；題庫內同音字題目 ${pairs} 對，中文提示相同 ${same} ${ex.join(',')}` };
});

/* ================================================================ L08 */
await check('L08', '解析格式：所有題目的解析沒有空括號「（）」或「（ 」；12 種自動題型共 16,023 題、ID 與 main 相同', () => {
  const empty = ALL.filter(q => /（）|（ /.test(q.explanation || ''));
  let idDiff = 0;
  for (const t of T.AUTO_TYPES) {
    const a = mainBank(t).map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).join(','), b = autoBank(t).map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).join(',');
    if (a !== b) idDiff++;
  }
  return { ok: !empty.length && ALL.length === 16023 && !idDiff, detail: `空括號 ${empty.length}；${ALL.length} 題；ID 清單不同的題型 ${idDiff}` };
});

/* ================================================================ L09 */
await check('L09', '140 題修訂稿完整性：ID 與字庫對應、正解唯一且連結目標 senseId、誘答沒有虛構 senseId、acceptedAnswers 一致、標示位置正確、選項詞性一致、解析不含審查用語', () => {
  const bad = [];
  const META = /不測|常用義|排除|改正|原句|須核對|縮限/;
  for (const it of CUR.items) {
    const c = it.question, fail = m => bad.push(`${it.questionId}:${m}`);
    const s = data.senseById.get(it.senseId);
    if (!s || data.senseToEntry.get(it.senseId) !== it.entryId || c.entryId !== it.entryId || c.senseId !== it.senseId) fail('ID');
    if (c.options.length !== 4 || new Set(c.options.map(o => o.text)).size !== 4) fail('選項');
    const right = c.options.filter(o => o.text === c.correctAnswer);
    if (right.length !== 1 || right[0].senseId !== it.senseId) fail('正解');
    if (c.options.some(o => o.text !== c.correctAnswer && 'senseId' in o)) fail('誘答 senseId');
    if (JSON.stringify(c.acceptedAnswers) !== JSON.stringify([c.correctAnswer])) fail('acceptedAnswers');
    if (!c.spans.length || c.spans.some(([a, b]) => c.questionText.slice(a, b) !== c.highlight)) fail('spans');
    if (new Set(c.options.map(o => o.text.split(' ')[0])).size !== 1) fail('詞性');
    if (it.category !== 'hold' && (META.test(c.explanation) || !c.explanation.endsWith('。') || /。 /.test(c.explanation))) fail('解析');
    // 題幹未修改時翻譯沿用字庫原文（字庫的「你」「您」保留）；修訂稿新寫的翻譯不可用「你」「您」
    if (/[你您]/.test(c.translation) && c.translation !== s.example.zh) fail('翻譯人稱');
    if (!it.dedupeGroup) fail('dedupeGroup');
    if (/[你您]/.test(it.reviewNote + c.explanation)) fail('審查備註人稱');   // 備註會顯示在教師工具的題庫頁
  }
  const q = byId.get('rare-sense:R112-0133-X1');
  return { ok: !bad.length && CUR.items.length === 140, detail: `${CUR.items.length} 題、問題 ${bad.length} ${bad.slice(0, 4).join('；')}；例：${q.options.map(o => o.text).join(' / ')}` };
});

/* ================================================================ L10 */
await check('L10', '分類與正式核准（Howard Chang 2026-12-12）：熟字僻義 75 題可出題、一般多義字辨識 63 題改用修訂稿（保留 questionId，對應的熟字僻義候選題停用）、spring up 2 題維持待審不出題；secure 改列多義字', () => {
  const cnt = k => CUR.items.filter(it => it.category === k).length;
  const rare = autoBank('rare-sense');
  const cat = new Map(CUR.items.map(it => [it.questionId, it.category]));
  const want = { 'rare-sense': 'approved', polysemy: 'rejected', hold: 'pending' };
  const rareOk = rare.every(q => q.source === 'curated' && q.reviewStatus === 'pending' && q.category && q.dedupeGroup && status(q) === want[cat.get(q.questionId)]
    && bank.usable(q) === (cat.get(q.questionId) === 'rare-sense'));
  const notes = rare.filter(q => status(q) !== 'pending').every(q => /Howard Chang 已確認/.test(PUB[q.questionId].note || ''));
  const hold = CUR.items.filter(it => it.category === 'hold').map(it => it.questionId).sort().join(',');
  const secure = CUR.items.find(it => it.senseId === 'R113-0168-X3');
  const poly = autoBank('polysemy');
  const polyCur = CUR.items.filter(it => it.category === 'polysemy');
  const polyApplied = polyCur.every(it => {
    const a = poly.find(q => q.senseId === it.senseId), b = mainById.get(`polysemy:${it.senseId}`);
    return a && b && a.questionId === b.questionId && a.source === 'curated' && a.questionText === it.question.questionText && a.revisedFrom === it.questionId
      && status(a) === 'approved' && bank.usable(a);
  });
  const curIds = new Set(polyCur.map(it => it.senseId));
  const polyOthers = poly.filter(q => !curIds.has(q.senseId));
  const othersSame = polyOthers.every(q => q.source !== 'curated' && mainById.get(q.questionId) && mainById.get(q.questionId).questionText === q.questionText);
  const ok = cnt('rare-sense') === 75 && cnt('polysemy') === 63 && cnt('hold') === 2 && rareOk && notes && hold === 'rare-sense:R115-0116-X2,rare-sense:R115-0208-X2'
    && secure.category === 'polysemy' && polyApplied && othersSame && poly.length === mainBank('polysemy').length;
  return { ok, detail: `熟字僻義 ${cnt('rare-sense')}／多義字 ${cnt('polysemy')}／暫緩 ${cnt('hold')}；140 題審查狀態與分類一致 ${rareOk}（備註註明 Howard 確認 ${notes}）；secure → ${secure.category}；多義字 63 題改用修訂稿且可出題 ${polyApplied}；其他 ${polyOthers.length} 題維持自動題 ${othersSame}；多義字題數 ${poly.length}（與 main 相同）` };
});

/* ================================================================ L11 */
await check('L11', '學測模擬 40 題：ID 不變、題目檔維持待審且由 Howard Chang 核准決定開放、題幹 20～25 字、一個空格、4 個不重複選項、答案唯一、自動檢查沒有失敗、翻譯、解析與審查備註使用「妳」', () => {
  const main = JSON.parse(git('show', 'origin/main:lab/data/quiz/mock-gsat.json')).questions;
  const sameIds = main.map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).join(',') === MOCK.questions.map(q => `${q.questionId}|${q.entryId}|${q.senseId}`).join(',');
  const lk = V.lexiconLookups(data);
  const bad = [];
  for (const q of MOCK.questions) {
    const v = V.validateQuestion(q, { data, ...lk });
    const wc = V.countWords(q.questionText);
    const opts = q.options.map(o => o.text);
    if (v.status === 'failed' || v.status !== q.validationStatus || wc < 20 || wc > 25 || new Set(opts).size !== 4 || opts.filter(o => o === q.correctAnswer).length !== 1
      || q.reviewStatus !== 'pending' || status(q) !== 'approved' || !/Howard Chang 已確認/.test(PUB[q.questionId].note || '') || !V.isUsable({ ...q, reviewStatus: status(q) })
      || /[你您]/.test(q.translation + q.explanation + (q.reviewNote || '')) || !q.explanation.includes(q.correctAnswer) || q.source !== 'mock-authored') bad.push(q.questionId);
  }
  const m22 = MOCK.questions.find(q => q.questionId === 'MOCK-022'), m33 = MOCK.questions.find(q => q.questionId === 'MOCK-033');
  const wcs = MOCK.questions.map(q => V.countWords(q.questionText));
  return { ok: sameIds && !bad.length && MOCK.questions.length === 40 && !/rather than just one/.test(m22.questionText) && !/doubt/.test(m33.questionText.replace(/undoubtedly/g, '')),
    detail: `ID 與 main 相同 ${sameIds}；40 題字數 ${Math.min(...wcs)}～${Math.max(...wcs)}；有問題 ${bad.length} ${bad.join(',')}；MOCK-022：${m22.questionText}` };
});

/* ================================================================ L12 */
const HOLD_SIDS = new Set(['R115-0116-X2', 'R115-0208-X2']);
await check('L12', '暫緩與停用題隔離（正式核准後）：spring up 2 題、改列多義字的 63 題熟字僻義候選題、所有停用題（含 spring up「彈簧」字義的其他 10 種題型），在混合、自訂、錯題重測、弱點測驗都不會出現；已核准熟字僻義 75、學測模擬 40 可出題', () => {
  const scope = scopeOf(data, B);
  const avail = B.availability(scope, { speech: true });
  const curSids = CUR.items.map(it => it.senseId);
  const holdSids = [...HOLD_SIDS];
  const blocked = new Set([...autoBank('rare-sense').filter(q => status(q) !== 'approved').map(q => q.questionId), ...Object.keys(PUB).filter(k => PUB[k].reviewStatus === 'rejected')]);
  // spring up 兩個「彈簧」字義：每一種自動題型都有停用決定
  const holdAll = holdSids.every(sid => T.AUTO_TYPES.every(t => !byId.has(`${t}:${sid}`) || status(byId.get(`${t}:${sid}`)) !== 'approved' && !bank.hasAuto(sid, t)));
  let leaked = 0, holdLeak = 0, n = 0, rareN = 0, mockN = 0;
  const pref = sids => new Map(sids.map(s => [s, 'rare-sense']));
  const cfgs = [
    { cfg: { mode: 'mixed', size: 50 } },
    { cfg: { mode: 'custom', types: ['rare-sense', 'polysemy', 'gsat-mock'], size: 'custom', customSize: 60 } },
    { cfg: { mode: 'retest', size: 30 }, plan: { senseOrder: curSids, preferType: pref(curSids), onlyOrdered: true } },
    { cfg: { mode: 'weakness', size: 30 }, plan: { senseOrder: curSids.slice().reverse(), preferType: pref(curSids) } },
    { cfg: { mode: 'retest', size: 20 }, plan: { senseOrder: holdSids, preferType: pref(holdSids), onlyOrdered: true } },
    { cfg: { mode: 'weakness', size: 20 }, plan: { senseOrder: holdSids.concat(curSids.slice(0, 10)) } },
  ];
  for (const { cfg, plan } of cfgs) for (let k = 0; k < 10; k++) {
    const { questions } = B.buildQuiz({ data, cfg: B.sanitizeConfig(cfg), scope, avail, seed: 'iso' + k, ...(plan || {}) });
    n += questions.length;
    rareN += questions.filter(q => q.type === 'rare-sense').length; mockN += questions.filter(q => q.type === 'gsat-mock').length;
    leaked += questions.filter(q => blocked.has(q.questionId)).length;
    holdLeak += questions.filter(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId]).some(sid => HOLD_SIDS.has(sid))).length;
  }
  return { ok: !leaked && !holdLeak && holdAll && n > 0 && rareN > 0 && mockN > 0 && avail.byType['rare-sense'].questions === 75 && avail.byType['gsat-mock'].questions === 40,
    detail: `60 份測驗 ${n} 題（熟字僻義 ${rareN}、學測模擬 ${mockN}）、出現暫緩或停用題 ${leaked}、出現 spring up「彈簧」字義 ${holdLeak}；彈簧字義各題型皆停用 ${holdAll}；可用熟字僻義 ${avail.byType['rare-sense'].questions}、學測模擬 ${avail.byType['gsat-mock'].questions}` };
});

/* ================================================================ L13 */
await check('L13', '舊版相容：main（v8.2.0）的 validate.isUsable 讀到新題庫時，待審的審查修訂題仍不可用；新判定（homophone）、新來源（curated）與舊版作答紀錄都能保存', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'p821-old-'));
  const files = ['js/quiz/validate.js', 'js/quiz/types.js', 'js/quiz/lang.js'];
  files.forEach(f => { const out = join(tmp, f); execFileSync('mkdir', ['-p', dirname(out)]); writeFileSync(out, git('show', `${process.env.L13_REF || 'a53aefc'}:lab/${f}`)); }); // v8.3.0：固定用 v8.2.0（a53aefc）；origin/main 會隨每次合併改變
  const OV = await modAt(tmp, 'js/quiz/validate.js');
  const rare = autoBank('rare-sense');
  const oldUsablePending = rare.filter(q => OV.isUsable(q)).length;
  const oldUsableApproved = rare.filter(q => OV.isUsable({ ...q, reviewStatus: 'approved' })).length;
  const qstore = await modAt(lab, 'js/quiz/qstore.js');
  // 新紀錄（同音異義字判定、審查修訂題來源）與 Phase 5～8.2 的舊紀錄都能通過作答紀錄的格式檢查
  const now = Date.now();
  const rNew = qstore.cleanResult({ resultId: 'QA1-1', attemptId: 'QA1', at: now, senseId: 'R114-0109-X1', type: 'listen-spell', outcome: 'wrong', verdict: 'homophone', autoReason: 'spelling', questionId: 'listen-spell:R114-0109-X1', source: 'lexicon-auto' });
  const rCur = qstore.cleanResult({ resultId: 'QA1-2', attemptId: 'QA1', at: now, senseId: 'R112-0133-X1', type: 'rare-sense', outcome: 'correct', verdict: 'correct', questionId: 'rare-sense:R112-0133-X1', source: 'curated' });
  const rOld = qstore.cleanResult({ resultId: 'QA0-1', attemptId: 'QA0', at: now - 86400000, senseId: 'R112-0133-X1', type: 'rare-sense', outcome: 'wrong', verdict: 'wrong', questionId: 'rare-sense:R112-0133-X1', source: 'example-auto', chosenSenseId: 'R112-0133-O' });
  rmSync(tmp, { recursive: true, force: true });
  const recOk = rNew && rNew.verdict === 'homophone' && rCur && rCur.source === 'curated' && rOld && rOld.chosenSenseId === 'R112-0133-O';
  return { ok: oldUsablePending === 0 && oldUsableApproved === 140 && !!recOk, detail: `舊版判定：待審 ${oldUsablePending} 題可用、核准後 ${oldUsableApproved} 題可用；新判定紀錄、審查修訂題紀錄、舊版熟字僻義紀錄都可保存 ${!!recOk}` };
});

/* ================================================================ L14 */
await check('L14', '離線快取清單：sw.js 只含網站會載入的題庫（12 種自動題型、index、manifest、模擬題、審查決定），不含建置用修訂稿與品質修正檔；清單與檔案一致', () => {
  const sw = readFileSync(resolve(lab, 'sw.js'), 'utf8');
  const has = f => sw.includes(`'${f}'`) || sw.includes(`"${f}"`);
  const need = ['data/quiz/index.json', 'data/quiz/manifest.json', 'data/quiz/mock-gsat.json', 'data/quiz/review-overrides.json', ...T.AUTO_TYPES.map(t => `data/quiz/auto/${t}.json`)];
  const missing = need.filter(f => !has(f));
  const extra = ['curated/', 'quality-fixes.json', 'approval-proposal'].filter(f => sw.includes(f));
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  return { ok: !missing.length && !extra.length && chk.status === 0, detail: `缺少 ${missing.length}、不應快取 ${extra.join('、') || '0'}；${(chk.stdout || chk.stderr).trim().split('\n').pop()}` };
});

/* ================================================================ L15 */
await check('L15', '字庫與原始 111～115 HTML 未修改（SHA-256 與 origin/main 相同）；868 詞條、2,616 字義；題庫重新產生結果一致', () => {
  const files = ['lab/data/lexicon.json', ...[111, 112, 113, 114, 115].map(y => `${y}gsat.html`)];
  const det = files.map(f => {
    const a = sha(readFileSync(join(repo, f)));
    const b = sha(execFileSync('git', ['show', `origin/main:${f}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 }));
    return [f, a === b, a.slice(0, 12)];
  });
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_quiz_bank.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  return { ok: det.every(d => d[1]) && data.counts.entries === 868 && data.counts.senses === 2616 && chk.status === 0,
    detail: `${det.map(d => `${d[0].split('/').pop()} ${d[2]}${d[1] ? '' : '≠'}`).join('、')}；${data.counts.entries} 詞條、${data.counts.senses} 字義；題庫 --check ${chk.status === 0 ? 'OK' : 'FAILED'}` };
});

/* ================================================================ 模擬核准（暫存副本） */
let SIM = null;
await check('L16', '核准重現：在暫存副本依核准清單重新套用（熟字僻義 75、多義字辨識 63、學測模擬 40；spring up 2 題不核准）後重建題庫，題數與分支上的題庫相同', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'p821-sim-'));
  const simLab = join(tmp, 'lab');
  cpSync(lab, simLab, { recursive: true, filter: s => !/[\\/](docs[\\/]screenshots|tests[\\/]out)/.test(s) });
  const ov = readAt(simLab, 'data/quiz/review-overrides.json');
  for (const [id, d] of Object.entries(PROPOSAL.decisions)) ov.decisions[id] = { reviewStatus: d.reviewStatus, note: `模擬：Howard 確認（unit test）— ${d.note}`, reviewedAt: '2026-12-12T00:00:00.000Z' };
  writeFileSync(join(simLab, 'data/quiz/review-overrides.json'), JSON.stringify(ov, null, 2));
  const r = spawnSync(process.execPath, [join(simLab, 'tools/build_quiz_bank.mjs')], { cwd: tmp, encoding: 'utf8' });
  if (r.status !== 0) return { ok: false, detail: (r.stderr || r.stdout).slice(-300) };
  ROOT = simLab;
  const sb = await modAt(simLab, 'js/quiz/bank.js');
  const sT = await modAt(simLab, 'js/quiz/types.js');
  await sb.loadBase(); await sb.loadTypes(sT.AUTO_TYPES);
  SIM = { tmp, simLab, bank: sb, B: await modAt(simLab, 'js/quiz/builder.js'), S: await modAt(simLab, 'js/quiz/scoring.js'), T: sT,
    data: (await modAt(simLab, 'js/data.js')).buildData(lex, null), R: await modAt(simLab, 'js/quiz/render.js') };
  const man = readAt(simLab, 'data/quiz/manifest.json');
  const branch = readAt(lab, 'data/quiz/manifest.json');
  const same = Object.keys(branch.types).every(t => branch.types[t].usable === man.types[t].usable && branch.types[t].pending === man.types[t].pending);
  const polyRejected = Object.entries(ov.decisions).filter(([k, d]) => k.startsWith('polysemy:') && d.reviewStatus === 'rejected').length;
  const ok = man.types['rare-sense'].usable === 75 && man.curated.polysemyApplied === 63 && man.mock.usable === 40 && man.types.polysemy.usable === man.types.polysemy.total - polyRejected && same;
  return { ok, detail: `熟字僻義可用 ${man.types['rare-sense'].usable}、待審 ${man.types['rare-sense'].pending}；多義字辨識改用修訂稿 ${man.curated.polysemyApplied}（可用 ${man.types.polysemy.usable}，停用 ${polyRejected}）；學測模擬可用 ${man.mock.usable}；12 種題型可用／待審題數與分支相同 ${same}` };
});

await check('L17', '模擬核准：多義字辨識 63 題改用修訂稿（保留 questionId，revisedFrom 指向原熟字僻義題），提示文字不同；熟字僻義只出 75 題；spring up 與改列題不出熟字僻義', () => {
  if (!SIM) return { ok: false, detail: '需要 L16' };
  const poly = autoBank('polysemy', SIM.simLab), rare = autoBank('rare-sense', SIM.simLab);
  const cats = new Map(CUR.items.map(it => [it.senseId, it]));
  const applied = poly.filter(q => q.source === 'curated');
  const contentOk = applied.every(q => { const it = cats.get(q.senseId); return it && it.category === 'polysemy' && q.revisedFrom === it.questionId && q.questionText === it.question.questionText && q.correctAnswer === it.question.correctAnswer && SIM.bank.usable(q); });
  const rareUsable = rare.filter(q => SIM.bank.usable(q));
  const rareCatOk = rareUsable.every(q => cats.get(q.senseId).category === 'rare-sense');
  const holdOff = ['rare-sense:R115-0116-X2', 'rare-sense:R115-0208-X2'].every(id => !SIM.bank.usable(rare.find(q => q.questionId === id)));
  const prompts = SIM.T.TYPE_BY_KEY.polysemy.prompt !== SIM.T.TYPE_BY_KEY['rare-sense'].prompt;
  return { ok: applied.length === 63 && contentOk && rareUsable.length === 75 && rareCatOk && holdOff && prompts,
    detail: `多義字辨識修訂稿 ${applied.length}（內容一致 ${contentOk}）；熟字僻義可用 ${rareUsable.length}（全部為熟字僻義分類 ${rareCatOk}）；spring up 停用 ${holdOff}` };
});

await check('L18', '模擬核准：熟字僻義、多義字辨識、學測模擬、混合測驗各組 20 份——同字義（dedupeGroup）、同例句不重複，未核准與停用題不出現', () => {
  if (!SIM) return { ok: false, detail: '需要 L16' };
  const { B: sB, bank: sb, data: sd } = SIM;
  const scope = scopeOf(sd, sB);
  const avail = sB.availability(scope, { speech: true });
  const pub = readAt(SIM.simLab, 'data/quiz/review-overrides.json').decisions;
  const blocked = new Set([...Object.keys(pub).filter(k => pub[k].reviewStatus !== 'approved' && pub[k].reviewStatus !== 'auto'), 'rare-sense:R115-0116-X2', 'rare-sense:R115-0208-X2']);
  const cfgs = {
    rare: { mode: 'custom', types: ['rare-sense'], size: 'custom', customSize: 100 },
    poly: { mode: 'custom', types: ['polysemy'], size: 'custom', customSize: 200 },
    mock: { mode: 'custom', types: ['gsat-mock'], size: 'custom', customSize: 40 },
    mixed: { mode: 'mixed', size: 100 },
  };
  const out = {};
  let dup = 0, leak = 0, notUsable = 0;
  for (const [k, cfg] of Object.entries(cfgs)) {
    let maxN = 0;
    for (let s = 0; s < 20; s++) {
      const { questions } = sB.buildQuiz({ data: sd, cfg: sB.sanitizeConfig(cfg), scope, avail, seed: k + s });
      maxN = Math.max(maxN, questions.length);
      const keys = questions.flatMap(q => (q.type === 'matching' ? [] : sB.stemKeys({ ...(q.type === 'gsat-mock' ? q : sb.autoQuestion(q.type, q.senseId) || q), type: q.type }, sd)));
      dup += keys.length - new Set(keys).size;
      const sids = questions.flatMap(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId]));
      dup += sids.length - new Set(sids).size;
      leak += questions.filter(q => blocked.has(q.questionId)).length;
      notUsable += questions.filter(q => q.type !== 'matching' && q.type !== 'gsat-mock' && !sb.usable(sb.autoQuestion(q.type, q.senseId))).length;
    }
    out[k] = maxN;
  }
  return { ok: !dup && !leak && !notUsable && out.rare > 0 && out.rare <= 75 && out.mock === 40 && out.poly > 0 && out.mixed === 100,
    detail: `最多題數：熟字僻義 ${out.rare}、多義字辨識 ${out.poly}、學測模擬 ${out.mock}、混合 ${out.mixed}；重複 ${dup}、未核准或停用題 ${leak}、不可用題 ${notUsable}` };
});

await check('L19', '模擬核准：熟字僻義設定 100 題時只出可用的題數（不以重複題或待審題補足）；錯題重測／弱點測驗偏好熟字僻義時，改列多義字辨識的字義不會出熟字僻義題', () => {
  if (!SIM) return { ok: false, detail: '需要 L16' };
  const { B: sB, bank: sb, data: sd } = SIM;
  const scope = scopeOf(sd, sB);
  const avail = sB.availability(scope, { speech: true });
  const r = sB.buildQuiz({ data: sd, cfg: sB.sanitizeConfig({ mode: 'custom', types: ['rare-sense'], size: 'custom', customSize: 100 }), scope, avail, seed: 'short' });
  const polySids = CUR.items.filter(it => it.category !== 'rare-sense').map(it => it.senseId);
  let wrongType = 0, n = 0;
  for (const mode of ['retest', 'weakness']) for (let s = 0; s < 10; s++) {
    const { questions } = sB.buildQuiz({ data: sd, cfg: sB.sanitizeConfig({ mode, size: 30 }), scope, avail, seed: mode + s, senseOrder: polySids, preferType: new Map(polySids.map(x => [x, 'rare-sense'])), onlyOrdered: mode === 'retest' });
    n += questions.length;
    const set = new Set(polySids);
    wrongType += questions.filter(q => q.type === 'rare-sense' && set.has(q.senseId)).length;
  }
  return { ok: r.questions.length < 100 && r.questions.length <= 75 && new Set(r.questions.map(q => q.questionId)).size === r.questions.length && r.questions.every(q => q.type === 'rare-sense') && !wrongType && n > 0,
    detail: `設定 100 題 → 實際 ${r.questions.length} 題（目標 ${r.target}）、皆不重複；錯題重測／弱點 ${n} 題中出現熟字僻義 ${wrongType}` };
});

await check('L20', '模擬核准：選項打亂與判分——熟字僻義、多義字辨識修訂稿、學測模擬的正解位置平均分布，正解文字與位置一致，只有正解判為正確', () => {
  if (!SIM) return { ok: false, detail: '需要 L16' };
  const { B: sB, S: sS, data: sd } = SIM;
  const scope = scopeOf(sd, sB);
  const avail = sB.availability(scope, { speech: true });
  const pos = [0, 0, 0, 0];
  let n = 0, mismatch = 0, gradeBad = 0;
  for (let s = 0; s < 30; s++) {
    const { questions } = sB.buildQuiz({ data: sd, cfg: sB.sanitizeConfig({ mode: 'custom', types: ['rare-sense', 'polysemy', 'gsat-mock'], size: 'custom', customSize: 60 }), scope, avail, seed: 'pos' + s });
    for (const q of questions) {
      n++; pos[q.correctIndex]++;
      if (q.options[q.correctIndex].text !== q.correctAnswer) mismatch++;
      for (let i = 0; i < 4; i++) if (sS.grade(q, { value: i }).correct !== (i === q.correctIndex)) gradeBad++;
    }
  }
  const spread = Math.max(...pos) - Math.min(...pos);
  return { ok: n > 1000 && !mismatch && !gradeBad && spread <= Math.ceil(n * 0.02), detail: `${n} 題 A～D：${pos.join('/')}；正解不符 ${mismatch}、判分錯誤 ${gradeBad}` };
});

await check('L21', '模擬核准：解析與來源——審查修訂題顯示「依字庫例句修訂、經教師審查的練習題，不是學測原題」，熟字僻義解析附學測原題字義；學測模擬題標示另行撰寫', () => {
  if (!SIM) return { ok: false, detail: '需要 L16' };
  const { B: sB, R, data: sd, bank: sb } = SIM;
  const scope = scopeOf(sd, sB);
  const avail = sB.availability(scope, { speech: true });
  const { questions } = sB.buildQuiz({ data: sd, cfg: sB.sanitizeConfig({ mode: 'custom', types: ['rare-sense', 'polysemy', 'gsat-mock'], size: 'custom', customSize: 30 }), scope, avail, seed: 'exp' });
  let curN = 0, curOk = 0, mockN = 0, mockOk = 0, rareNote = 0, rareN = 0;
  for (const q of questions) {
    const html = R.explainHTML(q, { result: sB && null }, { data: sd });
    if (q.source === 'curated') { curN++; if (html.includes('依字庫例句修訂、經教師審查的練習題，不是學測原題')) curOk++; }
    if (q.type === 'gsat-mock') { mockN++; if (html.includes('不是學測原題')) mockOk++; }
    if (q.type === 'rare-sense') { rareN++; if (/的學測原題字義是「/.test(q.explanation)) rareNote++; }
  }
  return { ok: curN > 0 && curOk === curN && mockN > 0 && mockOk === mockN && rareNote === rareN, detail: `審查修訂題 ${curOk}/${curN}、學測模擬 ${mockOk}/${mockN}、熟字僻義附原題字義 ${rareNote}/${rareN}` };
});

await check('L22', '重現結束：暫存副本刪除；分支上的通過決定全部註明 Howard Chang 確認，核准清單狀態為 confirmed', () => {
  if (SIM) rmSync(SIM.tmp, { recursive: true, force: true });
  ROOT = lab;
  const approved = Object.values(readAt(lab, 'data/quiz/review-overrides.json').decisions).filter(d => d.reviewStatus === 'approved').length;
  const unconfirmed = Object.values(readAt(lab, 'data/quiz/review-overrides.json').decisions).filter(d => d.reviewStatus === 'approved' && !/Howard/.test(d.note || '')).length;
  return { ok: !unconfirmed && approved === 178 && PROPOSAL.status === 'confirmed' && PROPOSAL.confirmedBy === 'Howard Chang', detail: `分支上的通過決定 ${approved}（未註明 Howard 確認 ${unconfirmed}）；建議清單狀態 ${PROPOSAL.status}` };
});

await check('L23', '品牌名稱（Howard 2026-12-12）：中文統一為「學測英文字彙學習平台」——site.js、頁面標題、Open Graph、PWA 說明、README、學生指南；側邊欄中文在上（粗體）、英文在下（較小）、各自一行；英文名稱、署名、PWA 識別不變', async () => {
  const NEW = '學測英文字彙學習平台', OLD = '學測英文字彙個人化學習平台';
  const { SITE, CREDIT } = await modAt(lab, 'js/site.js');
  const html = readFileSync(resolve(lab, 'index.html'), 'utf8');
  const css = readFileSync(resolve(lab, 'css/app.css'), 'utf8');
  const man = readAt(lab, 'manifest.webmanifest');
  const manMain = JSON.parse(git('show', 'origin/main:lab/manifest.webmanifest'));
  const siteFiles = ['index.html', 'manifest.webmanifest', 'README.md', 'docs/STUDENT-GUIDE.md', 'docs/STUDENT-GUIDE-LINE.md', 'js/site.js', 'js/app.js', 'js/views/settings.js', 'js/views/home.js', 'js/guide.js'];
  const oldLeft = siteFiles.filter(f => readFileSync(resolve(lab, f), 'utf8').includes(OLD));
  const brand = (html.match(/<a class="brand"[\s\S]*?<\/a>/) || [''])[0];
  const order = brand.indexOf(`<span class="brand-zh">${NEW}</span>`) > 0 && brand.indexOf('<span class="brand-zh">') < brand.indexOf('<span class="brand-en" lang="en">GSAT Vocabulary Lab</span>') && brand.includes('<span class="brand-mark" aria-hidden="true">G</span>');
  const rule = sel => (css.match(new RegExp('\\' + sel + ' \\{([^}]*)\\}')) || ['', ''])[1];
  const zh = rule('.brand-zh'), en = rule('.brand-en');
  const style = /font-weight: 700/.test(zh) && /nowrap/.test(zh) && /nowrap/.test(en) && parseFloat((en.match(/font-size: ([\d.]+)px/) || [])[1]) < parseFloat((zh.match(/font-size: ([\d.]+)px/) || [])[1]);
  const metaOk = html.includes(`<title>GSAT Vocabulary Lab｜${NEW}</title>`) && html.includes(`og:title" content="GSAT Vocabulary Lab｜${NEW}"`) && man.description.startsWith(NEW)
    && /<meta name="author" content="Howard Chang">/.test(html) && html.includes('<meta name="application-name" content="GSAT Vocabulary Lab">');
  const pwaSame = ['id', 'name', 'short_name', 'start_url', 'scope', 'display', 'theme_color', 'background_color'].every(k => JSON.stringify(man[k]) === JSON.stringify(manMain[k])) && JSON.stringify(man.icons) === JSON.stringify(manMain.icons);
  const creditOk = SITE.name === 'GSAT Vocabulary Lab' && SITE.nameZh === NEW && CREDIT.author === 'Howard Chang' && CREDIT.school === "Kaohsiung Girls' Senior High School" && CREDIT.motto === 'Every word brings you one step closer.';
  return { ok: !oldLeft.length && order && style && metaOk && pwaSame && creditOk,
    detail: `舊名稱殘留 ${oldLeft.length ? oldLeft.join('、') : '無'}；側邊欄中上英下 ${order}；樣式（粗體、各一行、英文較小）${style}；Metadata ${metaOk}；PWA 識別與 main 相同 ${pwaSame}；英文名稱與署名 ${creditOk}` };
});

/* ================================================================ L24 */
await check('L24', 'Howard 最終審查 33 題修正：ID 對應正確，只改 changedFields（題幹、正解、誘答、翻譯、解析），acceptedAnswers 與標示位置同步，新誘答不連結 senseId；暫緩 2 題不核准、ID 保留', () => {
  const P = readAt(lab, 'docs/review/phase8.2.1/final-review-patch.json');
  const C = new Map(CUR.items.map(it => [it.questionId, it]));
  const M = new Map(MOCK.questions.map(q => [q.questionId, q]));
  const bad = [];
  let fields = 0;
  for (const x of P.patches) {
    const it = C.get(x.questionId), q = it ? it.question : M.get(x.questionId);
    if (!q || (it || q).entryId !== x.entryId || (it ? it.senseId : q.senseId) !== x.senseId) { bad.push(x.questionId + ':id'); continue; }
    const f = x.final, cur = { stem: q.questionText, correct: q.correctAnswer, distractors: q.options.map(o => o.text).filter(t => t !== q.correctAnswer), translation: q.translation, explanation: q.explanation };
    const exp = e => (e.trim().endsWith('。') ? e.trim() : e.trim() + '。');
    for (const k of ['stem', 'correct', 'translation']) if (cur[k] !== f[k]) bad.push(`${x.questionId}:${k}`);
    if (JSON.stringify(cur.distractors) !== JSON.stringify(f.distractors)) bad.push(x.questionId + ':distractors');
    // 熟字僻義的解析在最終文字後附上統一的「學測原題字義」說明（與其他熟字僻義題相同）
    const e0 = exp(f.explanation);
    if (!(cur.explanation === e0 || (it && it.category === 'rare-sense' && cur.explanation.startsWith(e0) && /的學測原題字義是「[^」]+」，本題考的是較少見的延伸字義。$/.test(cur.explanation)))) bad.push(x.questionId + ':explanation');
    if (JSON.stringify(q.acceptedAnswers) !== JSON.stringify([q.correctAnswer])) bad.push(x.questionId + ':accepted');
    if (it) {
      const main = q.options[0];
      if (main.text !== q.correctAnswer || main.senseId !== it.senseId || q.options.slice(1).some(o => o.senseId)) bad.push(x.questionId + ':senseLink');
      if (x.spans.length && (JSON.stringify(q.spans) !== JSON.stringify(x.spans) || q.highlight !== x.targetHighlight || x.spans.some(([a, b]) => q.questionText.slice(a, b) !== q.highlight))) bad.push(x.questionId + ':spans');
      const built = byId.get(x.questionId.startsWith('rare-sense:') && it.category === 'polysemy' ? `polysemy:${it.senseId}` : x.questionId);
      if (!built || built.questionText !== q.questionText || built.translation !== q.translation) bad.push(x.questionId + ':built');
    }
    if (!/Howard Chang 最終審查修訂（2026-12-12）/.test((it || q).reviewNote || '')) bad.push(x.questionId + ':note');
    if (status(it ? byId.get(it.category === 'polysemy' ? `polysemy:${it.senseId}` : x.questionId) : q) !== 'approved') bad.push(x.questionId + ':status');
    fields += x.changedFields.length;
  }
  const held = P.held.every(h => C.has(h.questionId) && C.get(h.questionId).category === 'hold' && status(byId.get(h.questionId)) === 'pending' && !bank.usable(byId.get(h.questionId)) && mainById.has(h.questionId));
  const nRare = P.patches.filter(x => C.has(x.questionId)).length, nMock = P.patches.filter(x => M.has(x.questionId)).length;
  return { ok: P.patches.length === 33 && !bad.length && held, detail: `33 題（修訂稿 ${nRare}、學測模擬 ${nMock}）共 ${fields} 個欄位；不一致 ${bad.length ? bad.join('、') : '無'}；暫緩 2 題維持待審、不出題、ID 與 main 相同 ${held}` };
});

/* ================================================================ L25 */
await check('L25', '只出指定字義的測驗（錯題重測、弱點測驗、學習計畫、單字本）：開放熟字僻義與學測模擬題後，題目（含模擬題、配對題）全部屬於指定字義；指定字義含模擬題字義時可出模擬題', () => {
  const scope = scopeOf(data, B);
  const avail = B.availability(scope, { speech: true });
  const mockSids = MOCK.questions.map(q => q.senseId);
  const rareSids = CUR.items.filter(it => it.category === 'rare-sense').map(it => it.senseId);
  const allSids = scope.map(x => x.s.senseId);
  let out = 0, n = 0, mockN = 0, runs = 0;
  for (let k = 0; k < 30; k++) {
    const r = (i => () => ((i = (i * 1103515245 + 12345) % 2147483648) / 2147483648))(k + 7);
    const pick = arr => arr.filter(() => r() < 0.08);
    const ids = [...new Set(pick(allSids).slice(0, 15).concat(pick(mockSids).slice(0, 3), pick(rareSids).slice(0, 3)))];
    if (!ids.length) continue;
    const mode = ['mixed', 'retest', 'weakness'][k % 3];
    const cfg = B.sanitizeConfig({ mode, size: 'custom', customSize: ids.length });
    const { questions } = B.buildQuiz({ data, cfg, scope, avail, seed: 'only' + k, senseOrder: ids, onlyOrdered: true, preferType: new Map(ids.map(s => [s, k % 2 ? 'rare-sense' : 'meaning-choice'])) });
    const set = new Set(ids);
    runs++; n += questions.length; mockN += questions.filter(q => q.type === 'gsat-mock').length;
    out += questions.filter(q => (q.type === 'matching' ? q.pairs.map(p => p.senseId) : [q.senseId]).some(sid => !set.has(sid))).length;
  }
  const src = readFileSync(resolve(lab, 'js/quiz/builder.js'), 'utf8');
  const fixed = /allowIds = plan\.onlyOrdered \? new Set\(order\) : scopeIds/.test(src) && /mockPool\(cfg\.difficulty\)\.filter\(q => allowIds\.has/.test(src);
  return { ok: !out && n > 0 && mockN > 0 && fixed, detail: `${runs} 份只出指定字義的測驗、${n} 題（學測模擬 ${mockN}）、指定以外的題目 ${out}` };
});

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
