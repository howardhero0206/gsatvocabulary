# 自動練習題庫建置報告（Phase 5）

- 產生器：`gsat-quiz-gen-1.0.0`
- 字庫：`lab/data/lexicon.json`（SHA-256 `72f5b02a97fb731d4ff333981d63b4fb1c02d2f759443333c75932f78ed31396`；868 詞條、2616 字義；未修改）
- 重建指令：`node lab/tools/build_quiz_bank.mjs`；一致性檢查：`node lab/tools/build_quiz_bank.mjs --check`

| 題型 | 題目數 | 學生可用 | 待教師審查 | 涵蓋字義 | 自動檢查（通過／提醒／未通過） | 檔案大小 |
|---|---:|---:|---:|---:|---|---:|
| 1. 英翻中四選一（`meaning-choice`） | 1630 | 1623 | 0 | 1630 | 1617／13／0 | 1555 KB |
| 2. 中翻英四選一（`word-choice`） | 1618 | 1615 | 0 | 1618 | 1618／0／0 | 1160 KB |
| 3. 英文拼字（`spelling`） | 1052 | 1051 | 0 | 1052 | 1052／0／0 | 525 KB |
| 4. 英文例句克漏字（`cloze-choice`） | 1995 | 1987 | 0 | 1995 | 1995／0／0 | 1881 KB |
| 5. 英文例句填空（`cloze-typing`） | 2445 | 2439 | 0 | 2445 | 2445／0／0 | 1686 KB |
| 6. 聽音辨義（`listening`） | 1623 | 1619 | 0 | 1623 | 1609／14／0 | 1238 KB |
| 7. 聽音拼字（`listen-spell`） | 1409 | 1407 | 0 | 1409 | 1409／0／0 | 693 KB |
| 8. 詞性辨識（`pos-choice`） | 2001 | 1996 | 0 | 2001 | 2001／0／0 | 1648 KB |
| 9. 多義字辨識（`polysemy`） | 318 | 317 | 0 | 318 | 311／7／0 | 315 KB |
| 10. 熟字僻義測驗（`rare-sense`） | 140 | 0 | 140 | 140 | 140／0／0 | 162 KB |
| 11. 英文與中文配對（`matching`） | 1629 | 1622 | 0 | 1629 | 1629／0／0 | 639 KB |
| 12. 搭配詞及介系詞測驗（`preposition`） | 163 | 163 | 0 | 163 | 161／2／0 | 117 KB |
| 13. 學測詞彙模擬（`gsat-mock`） | 40 | 0 | 40 | — | 未通過 0、提醒 2 | — |

題目品質修正（`data/quiz/quality-fixes.json`，Phase 8.2 起）：更換誘答 128 題、拼字題另外接受的答案 7 題、解析補充 5 題、題庫使用修正後例句 4 個字義（字庫原文保留）、配對題不同組的相近字 35 對、中文教學註記改顯示 2 個字義、英文字形修正 5 題（Phase 8.2.1）。已發布審查決定 44 筆（`review-overrides.json`）。

教師審查用修訂題（`data/quiz/curated/rare-sense-revised.json`，Phase 8.2.1）：原熟字僻義 140 題改用修訂稿，分類為熟字僻義 75、一般多義字辨識 63、資料關聯待確認 2；教師已核准、改用修訂稿的多義字辨識題 0 題。

學生可用＝自動檢查未失敗，且為自動練習題（reviewStatus＝auto）或已通過人工審查（approved）。熟字僻義與學測模擬題需教師審查通過後才會出現在學生測驗中。

## 略過原因（每個字義、每種題型各計一次）

### 1. 英翻中四選一

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 930 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 41 |
| 英文目標含代稱（sb／sth／A／B）或符號（`target-not-clean`） | 15 |

### 2. 中翻英四選一

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 930 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 41 |
| 英文目標含代稱（sb／sth／A／B）或符號（`target-not-clean`） | 15 |
| 找不到三個可靠的誘答選項（`no-distractors`） | 12 |

### 3. 英文拼字

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 930 |
| 同首字母、同字母數的其他字庫單字字義重疊，提示不足以確定唯一答案（`ambiguous-hint`） | 357 |
| 不是單一單字（片語不適用此題型）（`not-single-word`） | 258 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 18 |
| 字長不適合拼字題（`length`） | 1 |

### 4. 英文例句克漏字

| 原因 | 字義數 |
|---|---:|
| 不是單一單字（片語不適用此題型）（`not-single-word`） | 415 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 163 |
| 例句中找不到目標字詞（`cloze-not-found`） | 24 |
| 同詞族的字出現在例句其他位置，會洩漏答案（`leak`） | 12 |
| 找不到三個可靠的誘答選項（`no-distractors`） | 4 |
| 目標只出現在連字號複合字中（`cloze-compound`） | 2 |
| 目標在例句中出現多次（`multiple-blanks`） | 1 |

### 5. 英文例句填空

| 原因 | 字義數 |
|---|---:|
| 例句中找不到目標字詞（`cloze-not-found`） | 68 |
| 英文目標含代稱（sb／sth／A／B）或符號（`target-not-clean`） | 58 |
| 同詞族的字出現在例句其他位置，會洩漏答案（`leak`） | 40 |
| 目標在例句中出現多次（`multiple-blanks`） | 3 |
| 目標只出現在連字號複合字中（`cloze-compound`） | 2 |

### 6. 聽音辨義

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 930 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 41 |
| 英文目標含代稱（sb／sth／A／B）或符號（`target-not-clean`） | 15 |
| 片語過長，不適合聽音題（`too-long-for-listening`） | 7 |

### 7. 聽音拼字

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 930 |
| 不是單一單字（片語不適用此題型）（`not-single-word`） | 258 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 18 |
| 字長不適合拼字題（`length`） | 1 |

### 8. 詞性辨識

| 原因 | 字義數 |
|---|---:|
| 不是單一單字（片語不適用此題型）（`not-single-word`） | 415 |
| 字義標示多種詞性或沒有詞性，無法確定題目要求的詞性（`pos-ambiguous`） | 163 |
| 例句中找不到目標字詞（`cloze-not-found`） | 24 |
| 分詞位置可能被理解為形容詞或名詞用法（`participle-ambiguous`） | 8 |
| 上下文可能讓詞性判斷有爭議（`context-ambiguous`） | 2 |
| 目標只出現在連字號複合字中（`cloze-compound`） | 2 |
| 目標在例句中出現多次（`multiple-occurrences`） | 1 |

### 9. 多義字辨識

| 原因 | 字義數 |
|---|---:|
| 同一個字沒有其他詞性不同、字義不重疊的字義（`too-few-senses`） | 1301 |
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 986 |
| 例句中找不到目標字詞（`cloze-not-found`） | 9 |
| 目標只出現在連字號複合字中（`cloze-compound`） | 2 |

### 10. 熟字僻義測驗

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 986 |
| 找不到與延伸字義明顯不同的原題字義（`no-distinct-original`） | 758 |
| 熟字僻義只以延伸字義出題（`not-extended`） | 721 |
| 例句中找不到目標字詞（`cloze-not-found`） | 9 |
| 目標只出現在連字號複合字中（`cloze-compound`） | 2 |

### 11. 英文與中文配對

| 原因 | 字義數 |
|---|---:|
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 986 |
| 片語過長（`too-long`） | 1 |

### 12. 搭配詞及介系詞測驗

| 原因 | 字義數 |
|---|---:|
| 不是片語（`not-phrase`） | 2259 |
| 中文字義含英文、說明文字或過長，不適合單獨當作選項（`gloss-not-clean`） | 114 |
| 片語中沒有介系詞或副詞小品詞（`no-prep`） | 58 |
| 片語中有兩個以上介系詞，無法確定要考哪一個（`multiple-preps`） | 17 |
| 例句中找不到目標字詞（`cloze-not-found`） | 5 |

## 學測模擬題自動檢查結果

| questionId | 審查狀態 | 自動檢查 | 錯誤／提醒 |
|---|---|---|---|
| `MOCK-001` | pending | passed | — |
| `MOCK-002` | pending | passed | — |
| `MOCK-003` | pending | passed | — |
| `MOCK-004` | pending | passed | — |
| `MOCK-005` | pending | passed | — |
| `MOCK-006` | pending | passed | — |
| `MOCK-007` | pending | passed | — |
| `MOCK-008` | pending | passed | — |
| `MOCK-009` | pending | passed | — |
| `MOCK-010` | pending | passed | — |
| `MOCK-011` | pending | passed | — |
| `MOCK-012` | pending | passed | — |
| `MOCK-013` | pending | passed | — |
| `MOCK-014` | pending | passed | — |
| `MOCK-015` | pending | passed | — |
| `MOCK-016` | pending | passed | — |
| `MOCK-017` | pending | warning | 誘答 optional 與正確答案在字庫中的字義重疊，可能是近義字 |
| `MOCK-018` | pending | passed | — |
| `MOCK-019` | pending | passed | — |
| `MOCK-020` | pending | passed | — |
| `MOCK-021` | pending | passed | — |
| `MOCK-022` | pending | passed | — |
| `MOCK-023` | pending | passed | — |
| `MOCK-024` | pending | passed | — |
| `MOCK-025` | pending | passed | — |
| `MOCK-026` | pending | passed | — |
| `MOCK-027` | pending | passed | — |
| `MOCK-028` | pending | passed | — |
| `MOCK-029` | pending | passed | — |
| `MOCK-030` | pending | passed | — |
| `MOCK-031` | pending | passed | — |
| `MOCK-032` | pending | passed | — |
| `MOCK-033` | pending | passed | — |
| `MOCK-034` | pending | passed | — |
| `MOCK-035` | pending | passed | — |
| `MOCK-036` | pending | passed | — |
| `MOCK-037` | pending | passed | — |
| `MOCK-038` | pending | passed | — |
| `MOCK-039` | pending | warning | 誘答 unproductive 與正確答案在字庫中的字義重疊，可能是近義字 |
| `MOCK-040` | pending | passed | — |

