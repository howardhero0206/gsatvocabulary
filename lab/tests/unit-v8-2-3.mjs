/* ==========================================================================
   v8.2.3 單元測試：測驗選項與個別字義星星收藏（純 Node.js 20+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-v8-2-3.mjs [lab/data/lexicon.json]
   範圍：
     M01 題庫每個選項的 senseId 都存在於字庫，正解選項就是題目字義，誘答選項的字義與顯示文字一致（星星收藏的對象可靠）
     M02 作答中（mode 'run'）：所有題型、所有題目都不輸出星星，HTML 與 origin/main（v8.2.2）逐字相同（不洩漏答案）
     M03 答案公布後：星星只出現在有有效 senseId 的選項，且與「同一個選項」的 senseId 相同（選項打亂後仍正確）
     M04 沒有有效 senseId 的選項不顯示星星（詞性題、學測模擬題、自行撰寫的誘答、字庫不存在的 ID）；這類題目 HTML 與 v8.2.2 相同
     M05 同一詞條的其他字義、配對題正確配對：每個字義一顆星星，ID 來自字庫詞條／pairs，不含本題字義
     M06 未開啟 favStars 的呼叫端（其他頁面）HTML 與 v8.2.2 逐字相同
     M07 星星狀態與 aria 屬性跟著 senseStates.fav（與主要收藏按鈕同一筆紀錄）
     M08 收藏只改 fav／favAt：熟悉度、首次／最近學習時間不變；兩個字義互不影響；同一字義只有一筆紀錄
     M09 store.whenSaved()：沒有任何可用儲存空間時回報失敗（星星會還原、不顯示成功）
     M10 儲存與資料隔離：沒有新的儲存鍵、IndexedDB 版本仍為 1、備份格式仍為 6；新程式不呼叫 localStorage.clear、全域快取刪除、刪除資料庫
     M11 版本與離線清單：site.js 8.2.3、changelog 一致、sw.js 含 favstar.js、build_offline --check 通過
   需要 git（M02、M04、M06 比對 origin/main 的 render.js 輸出）。ONLY=M01,M03 只跑指定項目。
   ========================================================================== */
import { readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const repo = resolve(lab, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 512 * 1024 * 1024 });

globalThis.fetch = async url => {
  const p = resolve(lab, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const readJSON = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));

const T = await mod('js/quiz/types.js');
const B = await mod('js/quiz/builder.js');
const R = await mod('js/quiz/render.js');
const QV = await mod('js/quiz/qview.js');
const V = await mod('js/quiz/validate.js');
const I = await mod('js/quiz/inflect.js');
const bank = await mod('js/quiz/bank.js');
const store = await mod('js/store.js');
const favstar = await mod('js/favstar.js');
const { buildData } = await mod('js/data.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
// v8.2.4 起學測模擬題的選項也可能對應「模擬測驗補充字彙」（data.sup）；網站載入時會一併建立，測試也一樣
const supPath = resolve(lab, 'data/supplement/mock-vocab.json');
const data = buildData(lex, null, existsSync(supPath) ? JSON.parse(readFileSync(supPath, 'utf8')) : null);
await bank.loadBase();
await bank.loadTypes(T.AUTO_TYPES);
const lookups = V.lexiconLookups(data);

/* origin/main（v8.2.2）的 render.js：解開到暫存資料夾後載入，比對 HTML */
let OLD = null;
let oldDir = null;
try {
  oldDir = mkdtempSync(join(tmpdir(), 'v823-old-'));
  const tar = git('archive', 'origin/main', 'lab/js');
  execFileSync('tar', ['-x', '-C', oldDir], { input: tar });
  OLD = await import(pathToFileURL(join(oldDir, 'lab/js/quiz/render.js')).href);
} catch (e) { console.log('（無法取得 origin/main，M02／M04／M06 的 v8.2.2 比對略過）', e.message); }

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

/* 全部題目（自動題 12 種＋學測模擬題），轉成作答快照 */
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ALL = [];
for (const t of T.AUTO_TYPES) {
  if (t === 'matching') continue;
  for (const q of bank.autoQuestionsOf(t)) ALL.push(B.placeAnswer(B.snapshot(q), Math.floor(rnd() * 4), rnd));
}
for (const q of readJSON('data/quiz/mock-gsat.json').questions) ALL.push(B.placeAnswer(B.snapshot(q), Math.floor(rnd() * 4), rnd));
/* 配對題：依題庫的 matching 題組（每組 4 個字義） */
const MATCH = [];
{
  const ms = bank.autoQuestionsOf('matching').slice(0, 400);
  for (let i = 0; i + 4 <= ms.length; i += 4) {
    const pairs = ms.slice(i, i + 4).map(q => { const si = QV.senseInfo(data, q.senseId); return { senseId: q.senseId, entryId: q.entryId, word: si.word, pos: si.pos, meaning: q.correctAnswer }; });
    MATCH.push({ questionId: 'matching:' + pairs.map(p => p.senseId).join('+'), type: 'matching', senseId: pairs[0].senseId, entryId: pairs[0].entryId, options: [], pairs, meaningOrder: [2, 0, 3, 1] });
  }
}
const ctxNew = (extra = {}) => ({ data, lookups, speechOK: false, playLimit: 0, favStars: true, ...extra });
const ctxOld = () => ({ data, lookups, speechOK: false, playLimit: 0 });
const ansFor = (q, mode, pick) => {
  if (mode === 'run') return { value: null };
  if (q.type === 'matching') { const v = [1, 0, 2, 3]; return { value: v, checked: true, result: { correct: false, outcome: 'wrong', pairs: q.pairs.map((p, i) => ({ ok: v[i] === i })) } }; }
  const input = (T.TYPE_BY_KEY[q.type] || {}).input;
  if (input === 'typed') return { value: 'zzqx', checked: true, result: { correct: false, outcome: 'wrong', verdict: 'wrong' } };
  return { value: pick, checked: true, result: { correct: pick === q.correctIndex, outcome: pick === q.correctIndex ? 'correct' : 'wrong', chosenSenseId: (q.options[pick] || {}).senseId || null } };
};
const starsIn = html => [...html.matchAll(/data-fav-sid="([^"]+)"/g)].map(m => m[1]);
const validSid = sid => !!(sid && (data.senseById.has(sid) || (data.sup && data.sup.senseById.has(sid))));   // v8.2.4：含模擬測驗補充字彙

await check('M01', '題庫選項的 senseId 全部存在於字庫；正解選項＝題目字義；誘答選項的字義與顯示文字一致', async () => {
  const qf = readJSON('data/quiz/quality-fixes.json');
  const glossTo = new Map(Object.entries(qf.glossFixes || {}).map(([k, v]) => [k, v.to]));
  const tgtTo = new Map(Object.entries(qf.targetFixes || {}).map(([k, v]) => [k, v.to]));
  const per = {}; const bad = [];
  for (const q of ALL) {
    const c = per[q.type] || (per[q.type] = { q: 0, opt: 0, sid: 0, noSid: 0 });
    c.q++;
    (q.options || []).forEach((o, i) => {
      c.opt++;
      if (!o.senseId) { c.noSid++; return; }
      c.sid++;
      if (!validSid(o.senseId)) { bad.push(`${q.questionId} 選項 ${i} ${o.senseId} 不在字庫`); return; }
      if (i === q.correctIndex && o.senseId !== q.senseId) bad.push(`${q.questionId} 正解選項 ${o.senseId} ≠ 題目 ${q.senseId}`);
      if (i !== q.correctIndex && o.senseId === q.senseId) bad.push(`${q.questionId} 誘答選項卻是題目字義`);
      if (i === q.correctIndex) return; // 正解選項文字可能是修訂後的字義或詞形，以題目 senseId 為準
      const si = QV.senseInfo(data, o.senseId);
      const gl = glossTo.get(o.senseId) || si.gloss;
      const tg = tgtTo.get(o.senseId) || si.word;
      let ok = true;
      if (q.type === 'meaning-choice' || q.type === 'listening') ok = o.text === gl;
      else if (q.type === 'word-choice') ok = o.text === tg;
      else if (q.type === 'polysemy' || q.type === 'rare-sense') ok = o.text.includes(gl);
      else if (q.type === 'cloze-choice') { const w = o.text.toLowerCase(), t0 = tg.toLowerCase(); ok = w.slice(0, 2) === t0.slice(0, 2) || I.baseOfIrregular(w.split(' ')[0]) === t0.split(' ')[0]; }
      if (!ok) bad.push(`${q.questionId} 誘答「${o.text}」↔ ${o.senseId}「${tg} ${gl}」`);
    });
  }
  const pairBad = MATCH.flatMap(m => m.pairs.filter(p => !validSid(p.senseId)).map(p => p.senseId));
  // v8.2.4：學測模擬題 160 個選項全部有字義 ID（v8.2.3 為 0）；文字與字義的對應由 unit-v8-2-4 S02 檢查
  const sum = Object.entries(per).map(([t, c]) => `${t} ${c.sid}/${c.opt}`).join('、');
  return { ok: !bad.length && !pairBad.length && per['pos-choice'].sid === 0 && per['gsat-mock'].sid === per['gsat-mock'].opt, detail: `有 senseId 的選項／全部選項：${sum}；問題 ${bad.length}${bad.length ? '：' + bad.slice(0, 4).join('；') : ''}` };
});

await check('M02', '作答中（練習模式作答前、考試模式交卷前）所有題目都不輸出星星；HTML 與 v8.2.2 逐字相同', async () => {
  let n = 0, withStar = 0, diff = 0; const ex = [];
  for (const q of ALL.concat(MATCH)) {
    const a = ansFor(q, 'run');
    const now = R.stemHTML(q, a, 'run', ctxNew()) + R.optionsHTML(q, a, 'run', ctxNew());
    n++;
    if (/data-fav-sid|fav-star|qz-opt-wrap|has-stars/.test(now)) { withStar++; if (ex.length < 3) ex.push(q.questionId); }
    if (OLD) {
      const old = OLD.stemHTML(q, a, 'run', ctxOld()) + OLD.optionsHTML(q, a, 'run', ctxOld());
      if (old !== now) { diff++; if (ex.length < 3) ex.push('diff ' + q.questionId); }
    }
  }
  return { ok: n === ALL.length + MATCH.length && ALL.length > 14000 && withStar === 0 && diff === 0, detail: `${n} 題（含配對 ${MATCH.length}）：有星星 ${withStar}、與 v8.2.2 不同 ${OLD ? diff : '略過'}${ex.length ? '；' + ex.join('、') : ''}` };
});

await check('M03', '答案公布後：星星只在有有效 senseId 的選項，與同一個選項的 senseId 相同（每題 4 種正解位置）', async () => {
  let qn = 0, stars = 0, bad = 0; const ex = [];
  for (const q0 of ALL) {
    if ((T.TYPE_BY_KEY[q0.type] || {}).input !== 'choice') continue;
    for (let pos = 0; pos < 4; pos++) {
      const q = B.placeAnswer(JSON.parse(JSON.stringify(q0)), pos, rnd);
      for (const mode of ['feedback', 'review']) {
        const html = R.optionsHTML(q, ansFor(q, mode, (pos + 1) % 4), mode, ctxNew());
        const wraps = html.split('<div class="qz-opt-wrap">').slice(1);
        const expect = q.options.map(o => (validSid(o.senseId) ? o.senseId : null));
        const anyStar = expect.some(Boolean);
        if (!anyStar) { if (/qz-opt-wrap|data-fav-sid/.test(html)) { bad++; ex.push('多餘 ' + q.questionId); } continue; }
        if (wraps.length !== 4) { bad++; ex.push('wrap ' + q.questionId); continue; }
        wraps.forEach((w, i) => {
          const opt = Number((w.match(/data-opt="(\d)"/) || [])[1]);
          const sid = (w.match(/data-fav-sid="([^"]+)"/) || [])[1] || null;
          if (opt !== i || sid !== expect[i]) { bad++; if (ex.length < 4) ex.push(`${q.questionId}#${i}`); }
          if (sid) stars++;
          // 星星與選項按鈕並列、不巢狀
          if (sid && !/<\/button><button type="button" class="fav-star qz-opt-star"/.test(w)) { bad++; if (ex.length < 4) ex.push('nest ' + q.questionId); }
        });
      }
      qn++;
    }
  }
  return { ok: qn > 30000 && bad === 0, detail: `${qn} 個（題目×正解位置）×2 模式，星星 ${stars} 個，錯誤 ${bad}${ex.length ? '：' + ex.join('、') : ''}` };
});

await check('M04', '沒有有效 senseId 的選項不顯示星星：詞性題、學測模擬題、自行撰寫的誘答、字庫不存在的 ID', async () => {
  const pos = ALL.find(q => q.type === 'pos-choice');
  const mock = ALL.find(q => q.type === 'gsat-mock');
  const rare = ALL.find(q => q.type === 'rare-sense');
  const prep = ALL.find(q => q.type === 'preposition');
  const mc = JSON.parse(JSON.stringify(ALL.find(q => q.type === 'meaning-choice')));
  const fakeIdx = (mc.correctIndex + 1) % 4;
  mc.options[fakeIdx].senseId = 'R999-9999-O';          // 字庫不存在
  const fake2 = (mc.correctIndex + 2) % 4; delete mc.options[fake2].senseId; // 沒有 senseId
  const st = q => starsIn(R.optionsHTML(q, ansFor(q, 'feedback', 0), 'feedback', ctxNew()));
  const same = q => !OLD || R.optionsHTML(q, ansFor(q, 'feedback', 0), 'feedback', ctxNew()) === OLD.optionsHTML(q, ansFor(q, 'feedback', 0), 'feedback', ctxOld());
  const sP = st(pos), sM = st(mock), sR = st(rare), sPr = st(prep), sMc = st(mc);
  // v8.2.4：學測模擬題每個選項都有字義 ID（學測字庫或模擬測驗補充字彙），作答後每個選項都有星星（詳見 unit-v8-2-4 S09）
  const mockOk = JSON.stringify(sM) === JSON.stringify(mock.options.map(o => o.senseId)) && sM.length === 4;
  const ok = !sP.length && mockOk && same(pos)
    && sR.length === 1 && sR[0] === rare.senseId && sPr.length === 1 && sPr[0] === prep.senseId
    && sMc.length === 2 && !sMc.includes('R999-9999-O');
  return { ok, detail: `詞性 ${sP.length}（與 origin/main 相同 ${same(pos)}）、模擬題 ${sM.length}（v8.2.4 起每個選項都有字義：${mockOk}）、熟字僻義只有正解 ${sR.length}、介系詞只有正解 ${sPr.length}、假 ID／無 ID 的英翻中 ${sMc.length}（應為 2）` };
});

await check('M05', '同一詞條的其他字義、配對題正確配對：每個字義一顆星星，不含本題字義；練習回饋與結果回顧相同', async () => {
  let bad = 0, n = 0; const ex = [];
  const sample = ALL.filter((q, i) => i % 7 === 0);
  for (const q of sample) {
    const e = data.byId.get(data.senseToEntry.get(q.senseId));
    const expect = (e.senses || []).map(s => s.senseId).filter(s => s !== q.senseId);
    for (const mode of ['feedback', 'review']) {
      const html = R.explainHTML(q, ansFor(q, mode, 0), ctxNew());
      const got = starsIn(html);
      n++;
      if (JSON.stringify(got) !== JSON.stringify(expect)) { bad++; if (ex.length < 3) ex.push(q.questionId); }
    }
  }
  let mbad = 0;
  for (const m of MATCH) {
    const got = starsIn(R.optionsHTML(m, ansFor(m, 'review'), 'review', ctxNew()));
    if (JSON.stringify(got) !== JSON.stringify(m.pairs.map(p => p.senseId))) mbad++;
  }
  // 項目符號（配對題的對錯顏色）保留：li 仍是 li，星星在 li 內的列中
  const mh = R.optionsHTML(MATCH[0], ansFor(MATCH[0], 'review'), 'review', ctxNew());
  const liOk = (mh.match(/<li class="(ok|bad) has-star"><div class="qz-star-row">/g) || []).length === 4;
  return { ok: !bad && !mbad && liOk && n > 1000, detail: `解析 ${n} 次錯誤 ${bad}${ex.length ? '（' + ex.join('、') + '）' : ''}；配對 ${MATCH.length} 組錯誤 ${mbad}；配對對錯項目符號保留 ${liOk}` };
});

await check('M06', '沒有開啟 favStars 的呼叫端：選項、解析、配對 HTML 與 v8.2.2 逐字相同', async () => {
  if (!OLD) return { ok: true, detail: '略過（沒有 origin/main）' };
  let diff = 0, n = 0;
  // v8.2.4 起學測模擬題作答後每個選項都會顯示中文字義（刻意的改變，見 unit-v8-2-4 S09），不列入這項逐字比對
  for (const q of ALL.filter((q, i) => i % 5 === 0 && q.type !== 'gsat-mock').concat(MATCH.slice(0, 20))) {
    for (const mode of ['feedback', 'review']) {
      const a = ansFor(q, mode, 1);
      const now = R.optionsHTML(q, a, mode, ctxOld()) + (q.type !== 'matching' ? R.explainHTML(q, a, ctxOld()) : '');
      const old = OLD.optionsHTML(q, a, mode, ctxOld()) + (q.type !== 'matching' ? OLD.explainHTML(q, a, ctxOld()) : '');
      n++; if (now !== old) diff++;
    }
  }
  return { ok: diff === 0 && n > 5000, detail: `${n} 次比對，不同 ${diff}` };
});

await check('M07', '星星狀態與 aria 屬性跟著 senseStates.fav；主要按鈕文字；字義說明只在答案公布後使用', async () => {
  const q = ALL.find(x => x.questionId === 'meaning-choice:R112-0171-O');
  const target = q.options[(q.correctIndex + 1) % 4].senseId;
  const before = R.optionsHTML(q, ansFor(q, 'feedback', 0), 'feedback', ctxNew());
  store.change([{ kind: 'sense', id: target, entryId: data.senseToEntry.get(target), fav: true }], 't');
  const after = R.optionsHTML(q, ansFor(q, 'feedback', 0), 'feedback', ctxNew());
  const re = sid => new RegExp(`data-fav-sid="${sid}"[^>]*aria-pressed="(true|false)"[^>]*aria-label="([^"]+)"`);
  const b = before.match(re(target)), a = after.match(re(target));
  const si = QV.senseInfo(data, target);
  const others = starsIn(after).filter(s => s !== target).every(s => after.match(re(s))[1] === 'false');
  store.change([{ kind: 'sense', id: target, entryId: data.senseToEntry.get(target), fav: false }], 't');
  const main = favstar.mainLabelHTML(true).includes('已收藏') && favstar.mainLabelHTML(false).includes('收藏這個字義');
  const label = a && a[2] === `收藏字義：${si.word}（${si.pos || '—'}）${si.gloss}`;
  return { ok: b && b[1] === 'false' && a && a[1] === 'true' && others && main && label, detail: `${si.word}：收藏前 ${b && b[1]} → 收藏後 ${a && a[1]}；其他選項未受影響 ${others}；aria-label「${a && a[2]}」` };
});

await check('M08', '收藏只改 fav／favAt：熟悉度與學習時間不變；同詞條兩個字義互不影響；同一字義只有一筆紀錄', async () => {
  const [o, x1] = ['R111-0011-O', 'R111-0011-X1'];
  store.change([{ kind: 'sense', id: o, entryId: 'E00596', level: 3 }], 't');
  const r0 = { ...store.getSenseRec(o) };
  const res1 = store.applyChange([{ kind: 'sense', id: x1, entryId: 'E00596', fav: true }], '收藏字義', 'fav-star');
  const res2 = store.applyChange([{ kind: 'sense', id: o, entryId: 'E00596', fav: true }], '收藏字義', 'fav-star');
  const dup = store.applyChange([{ kind: 'sense', id: o, entryId: 'E00596', fav: true }], '收藏字義', 'fav-star');
  const r1 = store.getSenseRec(o);
  store.applyChange([{ kind: 'sense', id: o, entryId: 'E00596', fav: false }], '取消收藏字義', 'fav-star');
  const r2 = store.getSenseRec(o), rx = store.getSenseRec(x1);
  const same = k => r0[k] === r1[k] && r1[k] === r2[k];
  const recs = store.allSenseRecs().filter(r => r.id === o).length;
  const ok = res1.count === 1 && res2.count === 1 && dup.count === 0 && r1.fav && !r2.fav && rx.fav
    && same('level') && same('firstStudiedAt') && same('lastStudiedAt') && r1.level === 3 && recs === 1 && rx.level === 0 && rx.firstStudiedAt === null;
  // 失敗還原：restore(before) 回到收藏前
  const res3 = store.applyChange([{ kind: 'sense', id: 'R112-0171-O', entryId: 'E00685', fav: true }], '收藏字義', 'fav-star');
  store.restore(res3.before, '收藏未儲存，已還原', 'fav-star');
  const restored = !store.isSenseFav('R112-0171-O');
  return { ok: ok && restored, detail: `木偶 level ${r0.level}/${r1.level}/${r2.level}、首次學習時間不變 ${same('firstStudiedAt')}；傀儡仍收藏 ${rx.fav}、未學習 ${rx.level === 0}；重複收藏寫入 ${dup.count} 筆、紀錄數 ${recs}；寫入失敗可還原 ${restored}` };
});

await check('M09', 'store.whenSaved()：沒有任何可用儲存空間時回報 false（星星會還原並顯示錯誤，不顯示成功）', async () => {
  // Node 中沒有 IndexedDB 與 localStorage（store 未初始化）：相當於兩邊都無法寫入
  store.change([{ kind: 'sense', id: 'R113-0174-O', entryId: 'E00456', fav: true }], 't');
  const r = await store.whenSaved();
  return { ok: r === false, detail: `回傳 ${r}` };
});

await check('M10', '沒有新的儲存鍵、IndexedDB 版本仍為 1、備份格式仍為 6；新程式不呼叫 localStorage.clear／caches.delete／deleteDatabase', async () => {
  const src = readFileSync(resolve(lab, 'js/favstar.js'), 'utf8');
  /* 檢查 v8.2.3 這次修改（v8.2.2＝6bf9de1 → v8.2.3＝1b7de36）。之後的版本另有自己的儲存檢查（v8.3.0：unit-v8-3-0 C18） */
  const BASE = process.env.M10_BASE || '6bf9de1', HEAD = process.env.M10_HEAD || '1b7de36';
  const changed = git('diff', '--name-only', BASE, HEAD, '--', 'lab/js').toString().trim().split('\n').filter(Boolean);
  const added = git('diff', BASE, HEAD, '--', 'lab/js', 'lab/index.html').toString().split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++'));
  const danger = added.filter(l => /localStorage\.clear|caches\.delete|deleteDatabase|\.unregister\(|indexedDB\.open|LS_PREFIX \+|localStorage\.(set|remove)Item/.test(l));
  const ok = store.DB_VERSION === 1 && store.EXPORT_FORMAT_VERSION === 6 && !/localStorage|indexedDB|caches\./.test(src) && !danger.length;
  return { ok, detail: `IndexedDB v${store.DB_VERSION}、備份 v${store.EXPORT_FORMAT_VERSION}；修改的程式 ${changed.join('、')}；新增行中的儲存操作 ${danger.length}${danger.length ? '：' + danger.slice(0, 2).join(' | ') : ''}` };
});

await check('M11', '版本與離線清單：site.js ≥ 8.2.3、changelog 最新版一致、sw.js 含 js/favstar.js、build_offline --check 通過', async () => {
  const site = readFileSync(resolve(lab, 'js/site.js'), 'utf8');
  const ver = (site.match(/version:\s*'([^']+)'/) || [])[1];
  const cl = readJSON('data/changelog.json').versions[0].version;
  const sw = readFileSync(resolve(lab, 'sw.js'), 'utf8');
  const chk = spawnSync(process.execPath, [resolve(lab, 'tools/build_offline.mjs'), '--check'], { cwd: repo, encoding: 'utf8' });
  // 之後的版本（v8.2.4 起）也必須保留 favstar.js；版本號只要求不低於 8.2.3
  const atLeast = v => { const x = String(v).split('.').map(Number), y = [8, 2, 3]; for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i]; } return true; };
  const ok = atLeast(ver) && cl === ver && /"js\/favstar\.js"/.test(sw) && chk.status === 0;
  return { ok, detail: `site ${ver}、changelog ${cl}、sw 含 favstar ${/js\/favstar\.js/.test(sw)}、--check ${chk.status === 0 ? '通過' : '失敗：' + (chk.stdout + chk.stderr).trim().slice(-200)}` };
});

if (oldDir) rmSync(oldDir, { recursive: true, force: true });
const fail = results.filter(r => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} 通過`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
process.exit(fail.length ? 1 : 0);
