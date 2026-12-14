# Phase 8.2 修改說明：正式發布前最後修正

> 網站 v8.1.0 → **v8.2.0**（Beta）｜分支 `feature/phase-8.2-final-release`（由 main `d7b06f3`，已含 PR #11）｜2026-12-12
>
> 依 Howard 指示只做必要修改，不加新功能：維持 GitHub Pages、免費、免登入、本機儲存（IndexedDB＋localStorage）與 PWA，不加入 Firebase。

## 1. 一頁摘要

- **題目品質**：人工逐題審閱已開放題型，所有修正都在題庫層（`data/quiz/quality-fixes.json`、`review-overrides.json`），**沒有修改字庫、原始 111～115 HTML 與任何 ID**。
  更換誘答 94 題、停用 33 題、拼字題接受同義字 5 題、解析補充 5 題、opt for 例句修正 2 題、配對題相近字 35 組。修改前後對照見 `review/phase8.2/phase8.2-review.xlsx`。
- **發現 2 個程式問題並修正**：例句填空的多字答案（290 題，例如 for which）提示原本顯示「null」；同一次測驗可能出現相同題幹（例如 retain 的三個重複字義共用同一例句）。
- **選項隨機排列沒有問題，未改程式**：題庫檔正解放在 A 只是內部格式；學生作答時每題重新排列，判分、成績頁、歷史紀錄與錯題本都用當時的實際順序。
- **共用電腦提醒**改為 Howard 指定文字（設定頁、學生指南、LINE 版）。
- 熟字僻義 140 題、學測模擬 40 題**仍是待審**，沒有任何題目被批准。
- 測試：Phase 8.2 單元 K01～K12 12／12、端對端 X01～X07 7／7；既有單元 138／138、端對端回歸 252／252（含 v7.0.0 → v8.2.0 升級逐筆比對 753 筆，遺失 0）；同一組測試對 v8.1.0 執行時 null 提示、題幹重複、配對相近字都會失敗。詳見 `reports/phase8.2-test-report.md`。

## 2. Howard 2026-12-12 決定與本階段處理

| # | 決定 | 本階段處理 |
|---|---|---|
| 1 | 16 組重複字義維持現狀，保留所有 ID | 未改字庫。重複字義共用同一例句時，同一次測驗只出其中一題（第 3 節 C2） |
| 2 | 熟字僻義 140 題、學測模擬 40 題繼續待審 | 未批准任何題目；`unit-phase8.mjs` U816、`unit-phase7.mjs` U25 檢查沒有任何 approved 決定 |
| 3 | 共用電腦提醒採 B 方案 | 改為指定文字；不建議清除其他同學的資料；7 天備份、網頁與 App 資料可能獨立、沒有自動同步的說明保留 |
| 4 | 已熟練降級採 A 方案 | 未改（單字卡「不確定」→2、智慧複習「困難」→3） |
| 5 | 首次使用匯入卡片採 A 方案 | 未改 |
| 6 | 意見回饋 Google 表單 | 等待網址；`js/site.js` 的 `feedbackUrl` 仍為空，介面不顯示連結（v8.3.1 已設定 Howard 提供的表單網址） |
| 7 | Beta 標示初期維持 | 未改（`beta: true`） |
| 8 | Phase 4～8 待確認設定維持預設 | 未改任何學習規則 |

## 3. 必要修改清單（含證據）

### A. Howard 指出的 6 題

| 題目 | 問題 | 處理 | 證據 |
|---|---|---|---|
| `cloze-choice:R111-0135-X2` retain | 誘答 obtain 放進句中也通（另兩個重複字義 R114-0084-X2、R115-0081-X2 同例句，另有 recall） | 三題都排除 obtain、recall。修改後：retain / regain / render / escape | K02；對照表 |
| `cloze-choice:R113-0144-X2` patent | 誘答 slight（a slight lie）也可能成立 | 排除 slight、transparent。修改後：patent / greasy / remote / brutal | K02；對照表 |
| `cloze-typing:R113-0157-O` current | 例句 A strong electrical current struck the worker 搭配不自然 | 停用用到此例句的 4 題（英翻中、克漏字、填空、詞性）；中翻英、拼字照常 | K03 |
| `cloze-typing:R112-0138-O` sling | Children slung hoops around their bodies 不自然 | 停用用到此例句的 5 題（含多義字） | K03 |
| `cloze-typing:R113-0047-X1` for which | **提示原本顯示「null」**，學生看不到首字母 | 提示改為「共 2 個字，每個字的第一個字母依序是 f、w（3＋5 個字母；要填『介系詞＋關係代名詞』的正式關係詞組）」；解析說明口語的 the reason why 不是本題答案；填 why 仍判錯 | K05、K09、X05、截圖 `x05-multiword-hint-phone.png` |
| `preposition:R111-0138-O` opt for | cloth that reflect … and are 主詞動詞不一致 | 只在題庫中改為 reflects … is（填空題與介系詞題 2 題）；字庫保留原文 | K04 |

### B. 全面檢查已開放題型

| 範圍 | 方法 | 結果 |
|---|---|---|
| 英文例句克漏字 1,995 題 | 逐題人工閱讀，判斷每個誘答放進句中是否也通；換掉後的新誘答再審 5 輪 | 83 題換誘答；commute（例句缺字）、difficulty（前後不連貫）停用 |
| 例句填空多字答案 290 題、介系詞 163 題 | 逐題人工閱讀 | in that case 的填空題只挖空「In that」停用；5 題關係詞組加解析 |
| 中翻英、拼字（含聽音拼字） | WordNet 同義詞掃描＋人工確認：提示（中文、首字母、字母數）是否還有其他正確答案 | 中翻英 6 題換誘答；拼字 5 題接受同義字（7 個字）；聽音拼字只有讀音，無同義問題 |
| 聽音辨義、英翻中 | 同上，並檢查多義字的其他字義是否會被當誘答 | 聽音 4 題、英翻中 1 題換誘答 |
| 配對 | WordNet 找出 891 組可能同義、其中 498 組可能被放在同一組；人工確認 35 組真的可能有兩種配法 | 35 組設定為不同組；修正前 15,000 組配對中有 8 組同時出現，修正後 0（K12） |
| 中文只是文法說明的字義 | 掃描字庫中文 | for which（正式關係詞組）、gain worldwide recognition（較自然搭配）、redistributed（過去式／過去分詞）、redistributing（現在分詞／動名詞）的字義題 16 題停用；例句題照常 |
| 配對組卷樣本 | 用學生端相同程式產生 200 組（800 個字義），逐組人工檢查 | 修正後沒有發現歧義；WordNet 只標出 1 組（support／confirm），中文分別是「支持、援助」「證實」，不會配錯。教師可在 Excel「教師確認」欄複核 |

### C. 程式修正

| # | 問題 | 修正 | 檔案 |
|---|---|---|---|
| C1 | 例句填空多字答案提示顯示「null」（290 題） | 顯示字數、每個字首字母與字母數；關係詞組另加說明 | `js/quiz/qview.js` |
| C2 | 同一次測驗可能出現相同題幹 | `stemKey`：用到例句的題型以字庫例句比對，其他以題目文字比對，同一題幹只出一次 | `js/quiz/builder.js` |
| C3 | 題庫層修正機制 | `quality-fixes.json`（建置時套用、修正沒用到就建置失敗）；配對題 `avoidWith` | `tools/build_quiz_bank.mjs`、`js/quiz/generate.js` |

### D. 選項隨機排列（指示第三節）— 已正確，未改程式

| 必須驗證 | 結果 | 證據 |
|---|---|---|
| 選項排列確實有變化 | 1,240 題中正解在 A／B／C／D：310／312／312／306；與題庫順序完全相同只有 3.4%（四選一本來就有 1/24 機率） | K08；X01（瀏覽器 20 題 5／5／5／5） |
| 正解與排列同步 | 1,240 題快照正解與題目正解不一致 0；依畫面文字作答判分錯誤 0 | K08；X02 |
| 錯題本與歷史保留當時順序 | 測驗紀錄、作答結果、成績頁（重新整理後）、錯題本都與作答時相同 | X03 |
| 不會因重新排列判錯 | 「重做」沿用原順序；「錯題重測」重新排列，依畫面答對全部得 100 分 | X04 |
| 重複題幹不在同一次測驗出現 | 全部字庫 60 份 100 題、共用例句的 146 個字義 200 份 30 題：重複 0；熟字僻義 140 題日後開放時最多出 128 題 | K06、K07 |

### E. 待審題庫（指示第四節）

- 熟字僻義 140 題確認只有 128 個不同題幹；questionId、entryId、senseId 全部保留，C2 確保同題幹不會在同一次測驗重複。
- engineer、document、market、spring、speed 等常見字義不宜當熟字僻義：**記錄為教師審查 140 題時的判準**，本階段沒有改題庫（仍全部待審，學生看不到）。
- 學測模擬 40 題：Howard 上傳的審查建議只作參考，沒有據此修改或發布任何題目。

## 4. 修改檔案

**網站程式（學生會下載）**

| 檔案 | 修改 |
|---|---|
| `js/quiz/qview.js` | 多字答案提示（C1） |
| `js/quiz/builder.js` | 同題幹不重複（C2） |
| `js/quiz/generate.js` | 誘答排除清單、配對 `avoidWith`（只在建置題庫時使用） |
| `js/views/settings.js` | 共用電腦提醒文字 |
| `data/quiz/auto/*.json`（8 個題型）、`index.json`、`manifest.json` | 重新建置（questionId 不變；熟字僻義 `rare-sense.json` 未變） |
| `data/quiz/review-overrides.json` | 33 題停用決定 |
| `sw.js` | 離線清單重建（v8.2.0） |
| `js/site.js`、`data/changelog.json` | v8.2.0、Phase 8.2、更新紀錄 |

**建置、測試與工具（學生不會下載）**：新增 `data/quiz/quality-fixes.json`、`tools/export_matching_samples.mjs`、`tests/unit-phase8-2.mjs`、`tests/e2e-phase8-2.js`；修改 `tools/build_quiz_bank.mjs`、`tests/unit-phase5.mjs`（Q06、Q24）、`tests/unit-phase7.mjs`（U25）、`tests/unit-phase8.mjs`（U816、U819）、`tests/e2e-phase6.js`（S25）、`tests/e2e-phase8-1.js`（W17 不寫死版本）——舊測試原本假設題庫與 main 完全相同、審查決定為空，改為檢查「沒有批准任何待審題、熟字僻義與學測模擬題庫未變」。

**文件**：新增本文件、`reports/phase8.2-test-report.md`、`review/phase8.2/`；修改 `README.md`、`CHANGELOG.md`、`STUDENT-GUIDE.md`、`STUDENT-GUIDE-LINE.md`、`QUESTION-BANK.md`（7.1 節）、`QUIZ-GENERATION.md`、`DATA-STRUCTURE.md`、`reports/quiz-bank-report.md`。

**沒有修改**：`111gsat.html`～`115gsat.html`、`data/lexicon.json`、`data/id-registry.json`、`data/years/*`、`data/quiz/mock-gsat.json`、`data/quiz/auto/rare-sense.json`、IndexedDB 結構與版本、localStorage 鍵名、`manifest.webmanifest`。

## 5. 仍待 Howard 提供或確認

1. iPhone A1～A7 與 Android 實機測試結果（收到後只修已確認的問題）。
2. 意見回饋 Google 表單網址。
3. 教師複核 `review/phase8.2/phase8.2-review.xlsx`（修改前後對照、停用題目、配對樣本、相近字都有「教師確認」欄）。
4. 已知但未改：上述 4 個文法說明字義的中文，仍可能以明顯錯誤的誘答出現在 35 題英翻中／聽音／多義字題中（不會造成多重正解）。若希望一併換掉，可在 `quality-fixes.json` 追加排除。

## 6. 重跑方式

```bash
node lab/tools/build_quiz_bank.mjs --check      # 題庫＝字庫＋quality-fixes.json 重新產生的結果
node lab/tools/build_offline.mjs --check        # sw.js 離線清單
node lab/tests/unit-phase8-2.mjs                # K01～K12（需要 git 比對 origin/main）
python3 -m http.server 8000                     # repo 根目錄
node lab/tests/e2e-phase8-2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-2-out
node lab/tools/export_matching_samples.mjs /tmp/matching 200
```
