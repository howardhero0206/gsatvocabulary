/* ==========================================================================
   Phase 3 單元測試（純 Node.js 18+，不需瀏覽器）
   用法（在 repo 根目錄）：node lab/tests/unit-phase3.mjs [lab/data/lexicon.json]
   範圍：例句挖空（詞形變化、略過規則、不改動原句）、學習範圍篩選、牌組建立、
         中翻英遮罩、進度資料驗證、作答紀錄驗證。
   預期值一律由 lexicon.json 獨立計算；網站模組只作為「被測對象」。
   ========================================================================== */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const lexPath = resolve(process.argv[2] || resolve(lab, 'data/lexicon.json'));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);

const { makeCloze, findTarget, formsFor, verbForms, nounForms } = await mod('js/flashcards/cloze.js');
const deck = await mod('js/flashcards/deck.js');
const { buildData } = await mod('js/data.js');
const { maskedHTML, visibleSenses, cardModel } = await mod('js/flashcards/render.js');
const sess = await mod('js/flashcards/session.js');
const { cleanLog } = await mod('js/reviewlog.js');

const lex = JSON.parse(readFileSync(lexPath, 'utf8'));
const data = buildData(lex, null);
const E = lex.entries;

const results = [];
function check(id, name, fn) {
  let ok = false, detail = '';
  try { const r = fn(); ok = !!r.ok; detail = r.detail || ''; }
  catch (e) { ok = false; detail = 'exception: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e); }
  results.push({ id, name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', id, name, detail ? '— ' + detail : '');
}

/* ---------------------------- 1. 例句挖空 ---------------------------- */
check('U01', '挖空：規則變化（-s／-ed／-ing、去 e、y→ied、重複子音）', () => {
  const cases = [
    ['She stopped the car suddenly.', 'stop', ['v'], 'stopped'],
    ['They are making plans for the trip.', 'make', ['v'], 'making'],
    ['He studies English every day.', 'study', ['v'], 'studies'],
    ['The teacher carried the books upstairs.', 'carry', ['v'], 'carried'],
    ['Prices have risen sharply.', 'rise', ['v'], 'risen'],
    ['The students quizzed each other before the test.', 'quiz', ['v'], 'quizzed'],
    ['Both cities are famous for their museums.', 'city', ['n'], 'cities'],
    ['This is the happiest day of my life.', 'happy', ['adj'], 'happiest'],
    ['The children played in the park.', 'child', ['n'], 'children'],
    ['He broke up with his girlfriend last week.', 'break up', ['phr'], 'broke up'],
    ['She made up her mind to study abroad.', "make up one's mind", ['phr'], 'made up her mind'],
  ];
  const bad = [];
  for (const [s, t, pos, want] of cases) {
    const r = makeCloze(s, t, pos);
    if (!r.ok || r.answer.toLowerCase() !== want.toLowerCase()) bad.push(`${t}→${r.ok ? r.answer : r.reason}（預期 ${want}）`);
  }
  return { ok: !bad.length, detail: `${cases.length} 例；${bad.length ? '錯誤：' + bad.join('；') : '全部正確'}` };
});

check('U02', '挖空：不可靠時略過（代稱 sb/sth、斜線、括號、連字號複合字、字中字）', () => {
  const skip = [
    ['Please pass sb the salt.', 'pass sb sth', ['phr'], 'placeholder'],
    ['They chose A/B options.', 'A/B', ['n'], 'placeholder'],
    ['It is a well-known fact.', 'known', ['adj'], 'compound'],
    ['The band will perform tonight.', 'for', ['prep'], 'not-found'],
  ];
  const bad = [];
  for (const [s, t, pos, why] of skip) {
    const r = makeCloze(s, t, pos);
    if (r.ok || r.reason !== why) bad.push(`${t}：${r.ok ? '不應挖空' : r.reason}（預期 ${why}）`);
  }
  return { ok: !bad.length, detail: bad.length ? bad.join('；') : `${skip.length} 例皆正確略過` };
});

let clozeOk = 0, clozeSkip = 0;
const reasons = {};
check('U03', '挖空：全字庫 2,616 個例句，成功者把空格填回後與原句逐字相同、答案屬於目標字的詞形', () => {
  const bad = [];
  for (const e of E) for (const s of e.senses) {
    const target = s.form || e.headword;
    const en = s.example && s.example.en;
    const r = makeCloze(en, target, s.pos);
    if (!r.ok) { clozeSkip++; reasons[r.reason] = (reasons[r.reason] || 0) + 1; continue; }
    clozeOk++;
    const rebuilt = r.parts.map(p => p.s).join('');
    if (rebuilt !== en) bad.push(`${s.senseId} 重組不符`);
    const blanks = r.parts.filter(p => p.t === 'blank');
    if (!blanks.length) bad.push(`${s.senseId} 沒有空格`);
    // 每個空格都必須是目標字（或其詞形）的一部分
    const tw = target.toLowerCase().replace(/[’]/g, "'").split(/[\s–]+/);
    const PRON = /^(one's|oneself|my|your|his|her|its|our|their|myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)$/;
    blanks.forEach(b => {
      const w = b.s.toLowerCase().replace(/[’]/g, "'");
      const okForm = tw.some(t => w === t || formsFor(t, s.pos).has(w) || verbForms(t).has(w) || nounForms(t).has(w))
        || PRON.test(w)
        || w.split(/\s+/).every(x => PRON.test(x) || tw.some(t => x === t || verbForms(t).has(x) || nounForms(t).has(x) || formsFor(t, s.pos).has(x)));
      if (!okForm) bad.push(`${s.senseId} 空格「${b.s}」不是 ${target} 的詞形`);
    });
  }
  return { ok: !bad.length && clozeOk + clozeSkip === 2616, detail: `可挖空 ${clozeOk}、略過 ${clozeSkip}（${Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join('、')}）${bad.length ? '；問題：' + bad.slice(0, 6).join('；') : ''}` };
});

check('U04', 'findTarget：只比對完整單字，不會配到其他字的一部分', () => {
  const a = findTarget('The performance was great.', 'form', ['n']);
  const b = findTarget('Fill in the form, please.', 'form', ['n']);
  return { ok: !a.ok && b.ok && b.surface.toLowerCase() === 'form', detail: `performance 中的 form：${a.ok ? '誤配' : '不配對'}；獨立的 form：${b.ok ? '配對' : '未配對'}` };
});

/* ---------------------------- 2. 學習範圍 ---------------------------- */
const senseSrc = (e, s) => e.sources.find(x => x.recordId === s.recordId) || null;
const VERB = new Set(['v', 'vt', 'vi', 'linking-v', 'pp']);
const multiPos = e => new Set((e.pos || []).map(p => String(p).toLowerCase()).filter(p => p !== 'phr' && p !== 'idiom').map(p => (VERB.has(p) ? 'v' : p))).size >= 2;
const repeated = e => new Set(e.sources.map(s => s.year)).size >= 2;
function expect(cfg, levelOf = () => 0, favE = () => false, favS = () => false) {
  let entries = 0, senses = 0;
  for (const e of E) {
    if (cfg.multiSense && e.senses.length < 3) continue;
    if (cfg.multiPos && !multiPos(e)) continue;
    if (cfg.repeated && !repeated(e)) continue;
    const n = e.senses.filter(s => {
      const src = senseSrc(e, s);
      if (cfg.years.length && !cfg.years.includes(s.year)) return false;
      if (cfg.parts.length && !(src && src.part && cfg.parts.includes(src.part.code))) return false;
      if (cfg.kinds !== 'all' && s.kind !== cfg.kinds) return false;
      if (cfg.levels.length && !cfg.levels.includes(levelOf(s.senseId))) return false;
      if (cfg.fav && !favE(e.entryId) && !favS(s.senseId)) return false;
      return true;
    }).length;
    if (n) { entries++; senses += n; }
  }
  return { entries, senses };
}
const ctx0 = { level: () => 0, entryFav: () => false, senseFav: () => false, base: null };
const cfgOf = o => deck.sanitizeConfig({ ...deck.defaultConfig(), size: 0, ...o }); // size 0＝全部

check('U05', '學習範圍：年度、大題、字義範圍、多義字、多詞性、歷屆重複（與 lexicon.json 獨立計算相符）', () => {
  const cases = [
    {},
    { years: [111] }, { years: [112, 115] }, { years: [113] },
    { parts: ['vocab'] }, { parts: ['cloze', 'reading'] },
    { kinds: 'original' }, { kinds: 'extended' },
    { multiSense: true }, { multiPos: true }, { repeated: true },
    { years: [114], parts: ['cloze'], kinds: 'extended' },
    { repeated: true, multiSense: true, kinds: 'original' },
  ];
  const det = [], bad = [];
  for (const o of cases) {
    const cfg = cfgOf(o);
    const got = deck.selectScope(data, cfg, ctx0);
    const want = expect(cfg);
    const tag = JSON.stringify(o).replace(/"/g, '');
    det.push(`${tag}=${got.entryCount}/${got.senseCount}`);
    if (got.entryCount !== want.entries || got.senseCount !== want.senses) bad.push(`${tag} 得到 ${got.entryCount}/${got.senseCount} 預期 ${want.entries}/${want.senses}`);
  }
  return { ok: !bad.length, detail: bad.length ? bad.join('；') : det.join('，') };
});

check('U06', '學習範圍：熟悉度（依個別字義）與收藏（整個詞條或個別字義）', () => {
  // 模擬紀錄：每 7 個字義標一次熟悉度、收藏 3 個詞條與 5 個字義
  const allS = E.flatMap(e => e.senses.map(s => s.senseId));
  const lv = new Map(allS.map((id, i) => [id, i % 7 === 0 ? (i % 5) : 0]));
  const fe = new Set(E.filter((e, i) => i % 300 === 1).map(e => e.entryId));
  const fs = new Set(allS.filter((id, i) => i % 523 === 3));
  const ctx = { level: id => lv.get(id) || 0, entryFav: id => fe.has(id), senseFav: id => fs.has(id), base: null };
  const bad = [], det = [];
  for (const o of [{ levels: [0] }, { levels: [1, 2] }, { levels: [4] }, { fav: true }, { fav: true, kinds: 'original' }]) {
    const cfg = cfgOf(o);
    const got = deck.selectScope(data, cfg, ctx);
    const want = expect(cfg, ctx.level, ctx.entryFav, ctx.senseFav);
    det.push(`${JSON.stringify(o).replace(/"/g, '')}=${got.entryCount}/${got.senseCount}`);
    if (got.entryCount !== want.entries || got.senseCount !== want.senses) bad.push(`${JSON.stringify(o)} ${got.entryCount}/${got.senseCount}≠${want.entries}/${want.senses}`);
  }
  return { ok: !bad.length, detail: bad.length ? bad.join('；') : det.join('，') };
});

check('U07', '學習範圍：來源為「目前字庫篩選結果／我的收藏」時只取該結果中的詞條與字義', () => {
  const picks = E.slice(10, 20);
  const base = new Map(picks.map((e, i) => [e.entryId, i % 2 ? null : new Set([e.senses[0].senseId])]));
  const got = deck.selectScope(data, cfgOf({}), { ...ctx0, base });
  const want = picks.reduce((n, e, i) => n + (i % 2 ? e.senses.length : 1), 0);
  return { ok: got.entryCount === 10 && got.senseCount === want, detail: `詞條 ${got.entryCount}（預期 10）、字義 ${got.senseCount}（預期 ${want}）` };
});

/* ---------------------------- 3. 牌組 ---------------------------- */
const full = deck.selectScope(data, cfgOf({}), ctx0);
check('U08', '牌組：個別字義 2,616 張、全部詞條 868 張；卡片不重複；同種子結果相同', () => {
  const a = deck.buildDeck(data, cfgOf({ unit: 'sense' }), full, { speech: true, seed: 7 });
  const b = deck.buildDeck(data, cfgOf({ unit: 'entry' }), full, { speech: true, seed: 7 });
  const a2 = deck.buildDeck(data, cfgOf({ unit: 'sense' }), full, { speech: true, seed: 7 });
  const uniq = new Set(a.cards.map(c => c.k)).size;
  const same = a.cards.map(c => c.k).join() === a2.cards.map(c => c.k).join();
  const coversAll = new Set(b.cards.flatMap(c => c.s)).size === 2616;
  return { ok: a.cards.length === 2616 && b.cards.length === 868 && uniq === 2616 && same && coversAll, detail: `字義卡 ${a.cards.length}（不重複 ${uniq}）、詞條卡 ${b.cards.length}（涵蓋字義 ${new Set(b.cards.flatMap(c => c.s)).size}）、同種子相同 ${same}` };
});

check('U09', '牌組：例句挖空只收可靠挖空的卡片並回報略過數；不支援語音時略過聽力模式', () => {
  const c = deck.buildDeck(data, cfgOf({ mode: 'cloze' }), full, { speech: true, seed: 1 });
  const allOk = c.cards.every(k => { const e = data.byId.get(k.e); const s = data.senseById.get(k.x); return s && deck.clozeFor(e, s).ok; });
  const l = deck.buildDeck(data, cfgOf({ mode: 'listen-spell' }), full, { speech: false, seed: 1 });
  const l2 = deck.buildDeck(data, cfgOf({ mode: 'listen-spell' }), full, { speech: true, seed: 1 });
  return { ok: c.cards.length === clozeOk && c.skipped.cloze === clozeSkip && allOk && l.cards.length === 0 && l.skipped.speech === 2616 && l2.cards.length === 2616,
    detail: `挖空卡 ${c.cards.length}、略過 ${c.skipped.cloze}；無語音時聽音拼字 ${l.cards.length} 張（略過 ${l.skipped.speech}）；有語音 ${l2.cards.length} 張` };
});

check('U10', '牌組：多重字義固定以詞條為單位；混合模式平均分配', () => {
  const m = deck.buildDeck(data, cfgOf({ mode: 'multi', unit: 'sense' }), full, { speech: true, seed: 3 });
  const mix = deck.buildDeck(data, cfgOf({ mode: 'mixed', mixModes: ['en-zh', 'zh-en', 'cloze'] }), full, { speech: true, seed: 3 });
  const cnt = {};
  mix.cards.forEach(c => { cnt[c.m] = (cnt[c.m] || 0) + 1; });
  const v = Object.values(cnt);
  const spread = Math.max(...v) - Math.min(...v);
  return { ok: m.unit === 'entry' && m.cards.length === 868 && m.cards.every(c => c.u === 'e') && Object.keys(cnt).length === 3 && spread <= 1 && mix.cards.length === 2616,
    detail: `多重字義 ${m.cards.length} 張（單位 ${m.unit}）；混合 ${Object.entries(cnt).map(([k, n]) => `${k} ${n}`).join('、')}` };
});

check('U11', '牌組：原始順序依年度、大題、題號排列；原題字義模式的卡片都含原題字義', () => {
  const o = deck.buildDeck(data, cfgOf({ order: 'original' }), full, { speech: true, seed: 1 });
  const years = o.cards.map(c => data.senseById.get(c.s[0])._.year);
  const sorted = years.every((y, i) => !i || years[i - 1] <= y);
  const og = deck.buildDeck(data, cfgOf({ mode: 'original', unit: 'entry' }), full, { speech: true, seed: 1 });
  const flags = og.cards.map(c => c.s.some(id => data.senseById.get(id).kind === 'original'));
  const firstNo = flags.indexOf(false);
  const ok2 = firstNo === -1 || flags.slice(firstNo).every(f => !f);
  return { ok: sorted && ok2 && firstNo === -1, detail: `原始順序年度遞增 ${sorted}（${years[0]}→${years[years.length - 1]}）；原題字義模式 ${og.cards.length} 張皆含原題字義 ${firstNo === -1}` };
});

check('U12', '原題字義模式：詞條卡片只評價原題字義；展開的其他字義只供查看，不列入評價', () => {
  const e = E.find(x => x.senses.filter(s => s.kind === 'original').length === 1 && x.senses.length >= 3);
  const card = { k: e.entryId, u: 'e', e: e.entryId, s: e.senses.map(s => s.senseId), m: 'original' };
  const model = cardModel(card, data);
  const v1 = visibleSenses(card, model, { showExtended: true }, false);
  const v2 = visibleSenses(card, model, { showExtended: true }, true);
  const en = visibleSenses({ ...card, m: 'en-zh' }, model, { showExtended: true }, false);
  const ok = v1.shown.length === 1 && v1.shown[0].kind === 'original' && v1.hidden.length === e.senses.length - 1 && !v1.view.length
    && v2.shown.length === 1 && v2.shown[0].kind === 'original' && v2.view.length === e.senses.length - 1 && !v2.hidden.length
    && en.shown.length === e.senses.length;
  return { ok, detail: `${e.headword}：原題字義模式評價 ${v1.shown.length} 個、隱藏 ${v1.hidden.length} 個；展開後評價 ${v2.shown.length} 個、僅供查看 ${v2.view.length} 個；英翻中評價 ${en.shown.length} 個` };
});

check('U16', '原題字義模式的牌組只含原題字義：個別字義 941 張、詞條 868 張；只選延伸字義時 0 張', () => {
  const origN = E.reduce((n, e) => n + e.senses.filter(s => s.kind === 'original').length, 0);
  const a = deck.buildDeck(data, cfgOf({ mode: 'original', unit: 'sense' }), full, { speech: true, seed: 2 });
  const b = deck.buildDeck(data, cfgOf({ mode: 'original', unit: 'entry' }), full, { speech: true, seed: 2 });
  const extScope = deck.selectScope(data, cfgOf({ kinds: 'extended' }), ctx0);
  const c = deck.buildDeck(data, cfgOf({ mode: 'original', kinds: 'extended' }), extScope, { speech: true, seed: 2 });
  const allOrig = a.cards.every(k => data.senseById.get(k.s[0]).kind === 'original');
  const entryHasOrig = b.cards.every(k => k.s.some(id => data.senseById.get(id).kind === 'original'));
  // 混合模式中的「原題字義」也只分配給原題字義
  const mix = deck.buildDeck(data, cfgOf({ mode: 'mixed', mixModes: ['original', 'en-zh'] }), full, { speech: true, seed: 2 });
  const mixOk = mix.cards.filter(k => k.m === 'original').every(k => data.senseById.get(k.s[0]).kind === 'original');
  return { ok: a.cards.length === origN && origN === 941 && allOrig && a.skipped.original === 2616 - 941 && b.cards.length === 868 && entryHasOrig && c.cards.length === 0 && mixOk,
    detail: `個別字義 ${a.cards.length} 張（略過延伸字義 ${a.skipped.original}）；詞條 ${b.cards.length} 張；只選延伸字義 ${c.cards.length} 張；混合模式的原題字義卡皆為原題義 ${mixOk}` };
});

/* ---------------------------- 4. 中翻英遮罩 ---------------------------- */
check('U13', '中翻英：題目中出現的英文答案（含詞形）會被遮住，其他英文保留', () => {
  const a = maskedHTML('目前的；the present situation', ['present']);
  const b = maskedHTML('a striking figure；strikingly adv.', ['striking']);
  const c = maskedHTML('支付(款項)；advance sb money', ['advance']);
  const ok = !/present/.test(a.html) && /situation/.test(a.html) && !/striking/i.test(b.html) && /figure/.test(b.html) && !/advance/.test(c.html) && /money/.test(c.html);
  return { ok, detail: [a, b, c].map(x => x.html.replace(/<[^>]+>/g, '')).join('｜') };
});

/* ---------------------------- 5. 進度與作答紀錄資料 ---------------------------- */
check('U14', '練習進度：格式驗證、損壞資料不會被套用、統計正確', () => {
  const cards = [{ k: 'R111-0001-O', u: 's', e: 'E00024', s: ['R111-0001-O'], m: 'en-zh' }, { k: 'R111-0001-X1', u: 's', e: 'E00024', s: ['R111-0001-X1'], m: 'en-zh' }, { k: 'E00001', u: 'e', e: 'E00001', s: ['R115-0079-O'], m: 'multi' }];
  const s = sess.create(deck.defaultConfig(), cards, {});
  s.results[0] = { r: 'good', at: 1, n: 1, ps: {}, lv: {} };
  s.results[1] = { r: 'skip', at: 2, n: 0, ps: {}, lv: {} };
  const t = sess.tally(s);
  const back = sess.sanitizeSession(JSON.parse(JSON.stringify(s)));
  const bad1 = sess.sanitizeSession({ ...s, v: 99 });
  const bad2 = sess.sanitizeSession({ ...s, cards: [{ k: 1 }] });
  const fixed = sess.sanitizeSession({ ...s, pos: 99, results: [{ r: 'bogus' }] });
  return { ok: t.good === 1 && t.skip === 1 && t.rated === 1 && t.remaining === 1 && back && back.cards.length === 3 && bad1 === null && bad2 === null && fixed.pos === 3 && fixed.results.length === 3 && fixed.results[0] === null,
    detail: `統計 會${t.good}／跳過${t.skip}／剩餘${t.remaining}；版本錯誤→${bad1}；卡片錯誤→${bad2}；位置修正 ${fixed.pos}` };
});

check('U15', '作答紀錄：只接受正確格式（字義 ID、評價、時間），等級限制 0～4', () => {
  const good = cleanLog({ logId: 'Sabc-1', at: 1796900000000, senseId: 'R111-0001-O', entryId: 'E00024', rating: 'good', levelBefore: 0, levelAfter: 3, mode: 'en-zh', cardUnit: 'sense', sessionId: 'Sabc', flipped: true, elapsedMs: 1234 });
  const bads = [
    { logId: 'x', at: 1, senseId: 'R111-0001-O', rating: 'good' },
    { logId: 'Sabc-2', at: 1, senseId: 'E00024', rating: 'good' },
    { logId: 'Sabc-3', at: 1, senseId: 'R111-0001-O', rating: 'great' },
    { logId: 'Sabc-4', at: -5, senseId: 'R111-0001-O', rating: 'good' },
  ].map(cleanLog);
  const lv = cleanLog({ logId: 'Sabc-5', at: 5, senseId: 'R111-0001-O', rating: 'hard', levelBefore: 9, levelAfter: 2 });
  return { ok: good && good.grade === 3 && good.v === 1 && bads.every(x => x === null) && lv.levelBefore === null && lv.levelAfter === 2,
    detail: `合格紀錄 grade=${good && good.grade}；4 筆不合格皆拒絕 ${bads.every(x => x === null)}；超出範圍的等級改為 null` };
});

const fail = results.filter(r => !r.ok).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
