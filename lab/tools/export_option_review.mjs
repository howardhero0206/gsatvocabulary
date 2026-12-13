/* ==========================================================================
   v8.2.4 教師審查表：學測模擬題選項字義（Node.js 20+）
   用法（在 repo 根目錄）：node lab/tools/export_option_review.mjs [--out lab/docs/review/v8.2.4]
   產生（UTF-8 BOM，Excel 可直接開啟）：
     supplement-review.csv   模擬測驗補充字彙 95 個字義：英文、詞性、中文字義、例句與翻譯、使用的題目與選項、題目解析
     mock-option-map.csv     學測模擬題 160 個選項的字義對應：選項文字 → 字義 ID、來源（學測字庫／補充字彙）、對應說明
     README.md               審查說明與統計
   只讀取題庫與字庫，不修改任何資料。
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lab = resolve(here, '..');
const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', join(lab, 'docs/review/v8.2.4')));
const mod = p => import(pathToFileURL(resolve(lab, p)).href);
const { buildData } = await mod('js/data.js');
const OS = await mod('js/quiz/optsense.js');
const { normEn } = await mod('js/quiz/lang.js');
const J = p => JSON.parse(readFileSync(resolve(lab, p), 'utf8'));

const sup = J('data/supplement/mock-vocab.json');
const data = buildData(J('data/lexicon.json'), null, JSON.parse(JSON.stringify(sup)));
const mock = J('data/quiz/mock-gsat.json');
const qById = new Map(mock.questions.map(q => [q.questionId, q]));
const csvCell = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
mkdirSync(OUT, { recursive: true });

/* 1. 補充字彙 */
const supRows = [['序號', '字義 ID', '英文', '詞性', '中文字義', '英文例句', '例句翻譯', '使用的題目與選項', '題目解析（判斷依據）', '與學測字庫的關係', '審查結果（通過／修改）', '修改建議']];
let i = 0;
sup.entries.forEach(e => e.senses.forEach(s => {
  i++;
  const used = (s.usedIn || []).map(u => `${u.questionId}：${u.option}`).join('；');
  const exp = [...new Set((s.usedIn || []).map(u => (qById.get(u.questionId) || {}).explanation || ''))].join('／');
  const rel = e.lexiconEntryId ? `字庫已有 ${e.headword}（${e.lexiconEntryId}），但沒有這個字義：${(data.byId.get(e.lexiconEntryId).senses || []).map(x => x.text).join('；')}` : '111～115 學測字庫沒有收錄';
  supRows.push([i, s.senseId, e.headword, s.posRaw, s.gloss, s.example.en, s.example.zh, used, exp, rel, '', '']);
}));
writeFileSync(join(OUT, 'supplement-review.csv'), csv(supRows));

/* 2. 160 個選項的對應 */
const NOTE = { exact: '與字庫詞條相同', inflect: '選項是變化形（顯示原形）', derived: '字庫以衍生字形收錄', supplement: '模擬測驗補充字彙', 'sup-inflect': '補充字彙（選項是變化形，顯示原形）' };
const mapRows = [['題目', '選項', '選項文字', '正解', '字義 ID', '來源', '詞條', '字義（作答後顯示）', '對應說明', '審查結果', '備註']];
const stat = { lexicon: 0, supplement: 0, correct: 0, distractorLex: 0 };
mock.questions.forEach(q => {
  const rows = OS.checkOptions(q, data, null);
  q.options.forEach((o, k) => {
    const r = rows[k];
    const b = OS.senseBrief(data, o.senseId);
    const isSup = !!(b && b.supplement);
    const exact = b && normEn(o.text) === normEn(b.word);
    let how = isSup ? (exact ? 'supplement' : 'sup-inflect') : exact ? 'exact' : 'inflect';
    if (!isSup && !exact && b && !OS.formMatches(o.text, b.word, b.group)) how = 'derived';
    const correct = o.text === q.correctAnswer;
    if (isSup) stat.supplement++; else { stat.lexicon++; if (correct) stat.correct++; else stat.distractorLex++; }
    mapRows.push([q.questionId, 'ABCD'[k], o.text, correct ? '✓' : '', o.senseId, isSup ? '補充字彙' : '學測字庫', b ? b.word : '', b ? `${b.pos || ''} ${b.gloss}`.trim() : '', NOTE[how] + (r && r.status !== 'ok' ? `（檢查：${r.status}）` : ''), '', '']);
  });
});
writeFileSync(join(OUT, 'mock-option-map.csv'), csv(mapRows));

/* 3. 說明 */
const md = [
  '# v8.2.4 教師審查表：學測模擬題選項字義', '',
  `產生指令：\`node lab/tools/export_option_review.mjs\`（只讀取資料，不修改題庫與字庫）。`, '',
  '## 檔案', '',
  `- \`supplement-review.csv\`：模擬測驗補充字彙 ${sup.counts.entries} 個詞條、${sup.counts.senses} 個字義。每一列是一個字義，附英文例句、例句翻譯、使用的題目與選項、該題的判斷依據；請在「審查結果」填「通過」或「修改」，需要修改時寫在「修改建議」。`,
  `- \`mock-option-map.csv\`：學測模擬題 ${mock.questions.length} 題、${mock.questions.length * 4} 個選項的字義對應：學測字庫 ${stat.lexicon} 個（正解 ${stat.correct}、誘答 ${stat.distractorLex}）、補充字彙 ${stat.supplement} 個。`,
  '- `supplement-review.xlsx`、`mock-option-map.xlsx`：同上內容的 Excel 版本（方便篩選與填寫）。', '',
  '## 審查重點', '',
  '1. 補充字彙的中文字義是否符合題目語境（字義依該題解析所列的中文撰寫）。',
  '2. 例句與翻譯是 v8.2.4 新撰寫的內容，是否自然、適合高中生。',
  '3. 補充字彙標示為「模擬測驗補充字彙」，不是歷屆學測字彙，不列入 868 個詞條、2,616 個字義。',
  '4. transfer（SUP0085）：字庫已有 transfer（E00805），但只有「轉帳」相關字義，沒有題目所需的「調職」，所以只補充這一個字義。',
  '5. occupied（MOCK-014）對應字庫 occupy（R114-0166-X1）的字義：選項是形容詞用法、字庫字義是動詞，作答後顯示字庫字義並註明原形。', '',
  '題幹、選項文字與順序、正解、解析都沒有修改；審查意見會在下一版依「修改建議」更新補充字彙檔，字義 ID 不會改變。', '',
];
writeFileSync(join(OUT, 'README.md'), md.join('\n'));
console.log(`已輸出到 ${OUT}：補充字彙 ${supRows.length - 1} 列、選項對應 ${mapRows.length - 1} 列（學測字庫 ${stat.lexicon}、補充字彙 ${stat.supplement}）`);
