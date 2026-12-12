#!/usr/bin/env node
/* ==========================================================================
   Phase 8.2：匯出配對題完整組卷樣本，供教師確認整組選項是否有歧義（只讀取，不修改任何檔案）
   用法（repo 根目錄）：node lab/tools/export_matching_samples.mjs <輸出資料夾> [組數，預設 200]
   出題方式與學生端完全相同：js/quiz/builder.js 的 buildQuiz（只選「英文與中文配對」、全部字庫範圍、固定種子），
   因此樣本包含實際的「中文欄位顯示順序」。
   產生：matching-samples.json、matching-samples.csv（UTF-8 BOM、公式注入防護）
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LAB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
const SETS = Number(process.argv[3] || 200);
if (!out) { console.error('用法：node lab/tools/export_matching_samples.mjs <輸出資料夾> [組數]'); process.exit(1); }
mkdirSync(out, { recursive: true });
const mod = p => import(pathToFileURL(join(LAB, p)).href);
globalThis.fetch = async url => {
  const p = resolve(LAB, String(url).replace(/^\.?\//, ''));
  if (!existsSync(p)) return { ok: false, status: 404, json: async () => null };
  return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(p, 'utf8')) };
};
const { buildData } = await mod('js/data.js');
const B = await mod('js/quiz/builder.js');
const bank = await mod('js/quiz/bank.js');
const { toCSV } = await mod('js/tools/csv.js');
const data = buildData(JSON.parse(readFileSync(join(LAB, 'data/lexicon.json'), 'utf8')), null);
await bank.loadBase();
await bank.loadTypes(['matching']);

const scope = B.scopeSenses(data, B.sanitizeConfig({}), { level: () => 0, senseFav: () => false, entryFav: () => false });
const cfg = B.sanitizeConfig({ mode: 'custom', types: ['matching'], size: 'custom', customSize: 50 });
const avail = B.availability(scope, {});
const LETTERS = ['A', 'B', 'C', 'D'];
const sets = [];
for (let k = 0; sets.length < SETS && k < 100; k++) {
  const { questions } = B.buildQuiz({ data, cfg, scope, avail, seed: `matching-sample-${k}` });
  questions.forEach(q => { if (sets.length < SETS) sets.push({ seed: `matching-sample-${k}`, q }); });
}
const rows = sets.map(({ seed, q }, i) => {
  // 中文欄顯示順序：meaningOrder[位置] = pairs 的索引
  const shown = q.meaningOrder.map(pi => q.pairs[pi]);
  const answerOf = pi => LETTERS[q.meaningOrder.indexOf(pi)];
  const r = { set: i + 1, seed };
  q.pairs.forEach((p, pi) => {
    r[`en${pi + 1}`] = `${p.word}${p.pos ? `（${p.pos}）` : ''}`;
    r[`ans${pi + 1}`] = answerOf(pi);
    r[`sid${pi + 1}`] = p.senseId;
  });
  shown.forEach((p, si) => { r[`zh${LETTERS[si]}`] = p.meaning; });
  r.key = q.pairs.map((_, pi) => `${pi + 1}→${answerOf(pi)}`).join('、');
  return r;
});
const head = ['set', 'seed', 'en1', 'en2', 'en3', 'en4', 'zhA', 'zhB', 'zhC', 'zhD', 'key', 'sid1', 'sid2', 'sid3', 'sid4'];
const label = { set: '組號', seed: '出題種子', en1: '英文 1', en2: '英文 2', en3: '英文 3', en4: '英文 4', zhA: '中文 A', zhB: '中文 B', zhC: '中文 C', zhD: '中文 D', key: '正確配對', sid1: '字義 ID 1', sid2: '字義 ID 2', sid3: '字義 ID 3', sid4: '字義 ID 4' };
writeFileSync(join(out, 'matching-samples.json'), JSON.stringify({ format: 'gsat-vocabulary-lab/matching-samples', generatedBy: 'tools/export_matching_samples.mjs', sets: rows.length, rows }, null, 2) + '\n');
writeFileSync(join(out, 'matching-samples.csv'), toCSV(head.map(h => label[h]), rows.map(r => head.map(h => r[h] ?? ''))));
console.log(`配對題樣本 ${rows.length} 組（${rows.length * 4} 個字義）→ ${out}`);
