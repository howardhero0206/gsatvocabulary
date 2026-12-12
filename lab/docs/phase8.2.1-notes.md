# Phase 8.2.1 修改說明：最終題庫品質修正

> 分支 `feature/phase-8.2.1-quiz-quality-patch`（由 main `a53aefc`，已含 PR #12）｜2026-12-12｜網站版本 **v8.2.1（Beta）**
>
> 第一階段（整合與測試）完成後，Howard Chang 於 2026-12-12 提供最終題庫審查結果並正式核准 178 題（第 9 節）。
> 審查決定已寫入 `data/quiz/review-overrides.json`，版本改為 v8.2.1。之後進入功能凍結。
>
> 維持 GitHub Pages、免費、免登入、本機儲存（IndexedDB＋localStorage）與 PWA；沒有加入 Firebase、Google 登入、後端、付費 API 或追蹤工具。

## 1. 一頁摘要

- **沒有修改**原始 111～115 HTML、`data/lexicon.json`（868 個詞條、2,616 個字義）與任何穩定 ID；所有修正都在題庫層。學生的 IndexedDB／localStorage 紀錄完全沒動（舊版 v8.2.0 的紀錄換新版後逐項相同，Y09、L13）。
- **已開放題型的修正**：Phase 8.2 複核表 21 題（9 題優先、12 題建議）逐題處理：16 題換誘答或修正例句、4 題停用（3 題克漏字語境太開放；eligibly 例句不自然）、1 題維持。spectacle「眼鏡」改用 spectacles；34 題用文法說明當誘答的可用題目全部改用其他誘答；配對題停用 3 個有問題的字義；聽音拼字寫成同音異義字時另外說明；英式拼法 draught、enquiry 算正確；解析中 592 題的空括號「（）」移除。
- **180 題整合**：熟字僻義 140 題逐題改用修訂稿，重新分類為熟字僻義 75、一般多義字辨識 63、詞頭關聯待確認 2；學測模擬 40 題改用修訂稿。
- **Howard Chang 正式核准 178 題**（熟字僻義 75、改列多義字辨識 63、學測模擬 40；其中 33 題依最終審查修訂後核准），2 題 spring up／彈簧維持停用，並依指示停用這兩個字義在其他 10 種題型的題目（第 9 節）。
- **flaky Z21 已修正**（測試本身的問題，網站沒有錯）。
- 測試：新增單元 L01～L25、端對端 Y01～Y10，全部通過；既有單元與端對端回歸全部通過（詳見 `reports/phase8.2.1-test-report.md`）。

## 2. 已開放題型的修正

### 2.1 Phase 8.2 複核表 21 題

| 題目 | AI 建議 | 處理 | 不同意時的理由（英文） |
|---|---|---|---|
| captivating `R113-0152-X1` | 換掉 distinctive | **停用克漏字選擇**（同例句的填空拼字題有首字母與字數，保留） | The context "told a ___ story that held the attention of every child" is too open. The generator can only exclude distractors, and every replacement it picked (distinctive, realistic, significant, devastating) still fits the sentence, so a unique answer cannot be guaranteed. |
| contradict `R114-0159-X1` | 改寫題幹 | 排除 address；例句補 ", so nobody believed him."，翻譯同步 | Partly agree. A short result clause removes the ambiguity while staying close to the lexicon sentence; a full rewrite is not needed. |
| delicacy `R115-0121-X2` | moderate 換成名詞 | 排除 moderate | 同意 |
| dismiss `R113-0074-X1` | 換掉 confirm | 排除 confirm | 同意 |
| distress `R115-0094-X3` | 改寫題幹 | 排除 influence；**不改題幹** | "She had been hoping that the injured animal would recover" already signals a dashed hope, so "distressed" is the only reasonable answer once "influenced" is removed. Rewriting would move the item away from the lexicon example for no gain. |
| effective `R112-0086-X2` | 換掉 legitimate、補線索 | 排除 legitimate、remarkable、undoubted；不改題幹 | Partly agree. "Although she was not officially the manager" already supplies the "in practice, not officially" clue. |
| eligibly `R113-0037-O` | 停用或換例句 | **停用**用到此例句的克漏字、填空、詞性題；字義題保留 | 同意（不把 eligible 的 ID 換給 eligibly） |
| facilitate `R114-0045-O` | 換掉 intensifies | 排除 intensify | 同意 |
| flush `R114-0062-X1` | 改寫題幹 | 例句改為 "the dirt inside it that had been preventing water…" | 同意 |
| fundamentally `R115-0016-O` | 換掉 understandably | 排除 understandably、legitimately、potentially | 同意 |
| indigenous `R115-0206-O` | 改寫題幹 | 排除 official、eligible；indigenous district → indigenous community | Partly agree. Fixing the unnatural collocation is enough; the rest of the sentence is fine. |
| influence `R111-0006-X1` | 換掉 accelerated | 排除 accelerate | 同意 |
| innovative `R114-0094-X1` | 補語境、換掉 elementary | 排除 elementary；不改題幹 | Partly agree. With "elementary" gone, the remaining distractors (eventual, offensive, intimate) cannot describe a solution, so extra context is unnecessary. |
| patent `R113-0144-X2` | 換掉 brutal | 排除 brutal | 同意 |
| perfect `R115-0136-X2` | 換掉 sincere、補線索 | **停用克漏字選擇**（填空拼字題保留） | "A ___ stranger helped me find the right bus" is too open: sincere, slender and gigantic all remain grammatical and meaningful, and a "never met" clue would still not exclude descriptive adjectives. |
| pioneering `R113-0161-O` | 改寫題幹 | 排除 legitimate、realistic、promising；不改題幹 | Partly agree. "A chance to recover from a seemingly untreatable injury" supports "pioneering" once the open adjectives are removed. |
| potentially `R111-0013-X2` | 換掉 consequently | 排除 consequently | 同意 |
| prominent `R115-0178-X1` | 補地位線索、換掉 legitimate | **停用克漏字選擇**（填空拼字題保留） | "She is a ___ scientist whose research…" stays open after several swaps (realistic, concerned, sorrowful could fit); adding a status clue would turn it into a different sentence from the lexicon. |
| relevantly `R114-0040-O` | 換例句或不作核心考點 | **維持** | "The speaker responded relevantly to the question by focusing on the issues…" is grammatical, and the by-phrase gives a clear clue. It is the lexicon's own example and the distractors (optionally, absolutely, dominantly) do not fit. |
| retain `R114-0084-X2` | 換掉 stress | 排除 stress | 同意 |
| venture `R112-0032-X2` | 換掉 emerge | 排除 emerge | 同意 |

「初檢可保留」85 題維持；Phase 8.2 已停用的 33 題仍全部停用（沒有重新開放）。

### 2.2 其他修正

| 項目 | 處理 |
|---|---|
| spectacle「眼鏡」 | 英翻中、聽力、中翻英、拼字、聽音拼字 5 題改用 **spectacles**（題目、發音、答案、字母數 10），解析說明單數 spectacle 是「壯觀的場面」；寫單數判為「不適當詞形」；配對題停用。字庫保留 spectacle |
| 文法說明當誘答 | for which、gain worldwide recognition、redistributed、redistributing 的中文只是文法說明。v8.2.0 可出題的題目中有 34 題用它們當誘答（另有 2 題本來就停用），現在 0 題；建置時檢查（`noteOnlySenses`）。這 4 個字義自己的題目只保留例句類題型 |
| 字義含教學註記 | 「為了那件事(非此題關係詞)」→「為了那件事」、「文具(拼字辨析)」→「文具」（只改題庫）；這兩個字義的配對題停用（配對題在學生端由字庫組合，題庫修正套不到） |
| 聽音拼字同音異義字 | stationary／stationery 等：寫成同音異義字仍判錯，但標示「同音異義字」並說明「發音相同，但意思不同；請依題目的中文字義判斷拼法」。題目本身已有中文字義提示，所以不改成判對 |
| 英式拼法 | 聽音拼字 draught（draft）、enquiry（inquiry）算正確，並說明是英式拼法 |
| 空括號 | 解析中沒有詞性或字義時出現的「（）」移除（592 題，只改解析文字） |
| 停用（Phase 8.2.1 新增 11 題） | 克漏字 captivating、perfect、prominent；eligibly 例句 3 題；配對題 spectacle、for that、stationery；聽音拼字 redistributed、redistributing（題目提示就是文法說明） |
| 題數不足提示 | 同字義或同例句不能在同一次測驗重複時，實際題數可能比預估少，開始時顯示「本次實際出 N 題…」；不會用其他題目補足 |
| Z21 偶發失敗 | 原本測試寫死「多 3 個字義」，但隨機抽到配對題時一題就含 4 個字義；改為依實際作答紀錄計算。網站沒有錯 |

## 3. 180 題整合

### 3.1 熟字僻義 140 題

- 修訂稿：`data/quiz/curated/rare-sense-revised.json`（新來源 `curated`）。每題保留 questionId／entryId／senseId；正解連結目標字義；新撰誘答是純文字，不虛構 senseId；`acceptedAnswers` 只有正解。
- 分類：**熟字僻義 75**、**一般多義字辨識 63**、**詞頭關聯待確認 2**（E00736 spring up 的 R115-0116-X2、R115-0208-X2，題目考 spring「彈簧」，依指示維持停用、不刪除不合併）。AI 原本建議 76／62，Claude 把 secure「安全、安心的」改列多義字辨識（這是 secure 最常見的意思）。
- 常見義不列熟字僻義：engineer、document、market、spring「春天」、speed、station 等都在一般多義字辨識。
- 同字義不重複：同一詞條、同一字義在不同年度重複收錄（例：feature「專題報導」4 個 ID、credit「學分」3 個）共用去重組別，同一次測驗只出一題。75 題共 60 組，所以熟字僻義一次最多 60 題；選 75 題時會提示「本次實際出 60 題」。
- 核准後：熟字僻義 75 題在熟字僻義題型出題；改列的 63 題在多義字辨識題型出題（取代同一字義原本自動產生的題目），不會出現在熟字僻義題型。介面標示「本題為依字庫例句修訂、經教師審查的練習題，不是學測原題」。
- Claude 英文複核修改 7 題（理由寫在每題的 `reviewNote`）：fluid（check regularly for updates）、position（誘答「位置」→「課程」）、trace、charm（翻譯）、firm、urge（誘答長度）、secure（分類）；修訂稿的命題說明（如「常用義」「不測X義」）不是給學生看的，已從解析刪除或改寫。題幹沒有修改的題目，翻譯沿用字庫原文（7 題改回，包含字庫原本的「你」「汙」「台」），只有 3 題採用更正確的修訂翻譯。

### 3.2 學測模擬 40 題

- `data/quiz/mock-gsat.json` 改用修訂稿：題幹 20～25 字、四個選項同詞性同詞形、避免分詞構句、答案唯一；選項順序出題時隨機（Y05：40 題正解位置 A～D 各 10）。
- 解析改為學生看得懂的格式：「線索。正解 X（中文）；其餘選項：…，皆不符合此處語意。」
- Claude 修改：MOCK-022、MOCK-033 改寫題幹（修訂稿直接提示答案）；MOCK-031 恢復原題幹（修訂稿等於直接給 siblings 的定義）；MOCK-038 quelled → calmed、MOCK-039 unviable → outdated（超出學測字彙）；MOCK-014 翻譯「您」→「妳」。
- 自動檢查 38 題通過，MOCK-017、MOCK-039 有「誘答與正解字義重疊」提醒：字庫中文有共同字，但語意相反，判斷為誤報。
- 這些題目是另行撰寫的模擬題，不是大考中心原題，介面照舊標示。

## 4. 核准清單（Howard Chang 2026-12-12 確認）

| 分類 | 題數 | 寫入的審查決定 |
|---|---|---|
| 熟字僻義 | 75 | `rare-sense:<senseId>` → approved |
| 改列一般多義字辨識 | 63 | `polysemy:<senseId>` → approved（改用修訂稿）；`rare-sense:<senseId>` → rejected |
| 學測詞彙模擬 | 40 | `MOCK-001`～`MOCK-040` → approved |
| 維持停用 | 2 | 不寫入，維持待審（spring up／彈簧）；這兩個字義其他 10 種題型的 20 題 → rejected（第 9 節） |

第一階段列為需要特別確認的 18 題（Howard 已一併確認）：分類可再斟酌的 secure、concerning、content、plot；Claude 修改過的 6 題熟字僻義修訂稿與 5 題模擬題；自動檢查有提醒的 MOCK-017；spring up 2 題。MOCK-033 的誘答 arguably 常和 the best 連用，題幹以 agreed without hesitation 排除，請老師確認是否足夠。

檔案：`review/phase8.2.1/phase8.2.1-approval-list.xlsx`（第一階段的建議清單）、`approval-list-180.csv`、`approval-proposal.json`（機器可讀的決定，狀態已改為 confirmed、confirmedBy Howard Chang；網站不載入）、`final-review-patch.json`（Howard 最終審查的 33 題修正資料，原檔保存；網站不載入，只供核對與單元 L24 使用）。

## 5. v8.2.1 各題型可用題數

| 題型 | v8.2.0（main） | v8.2.1 | 差異原因 |
|---|---|---|---|
| 英翻中 | 1,623 | 1,621 | spring up「彈簧」2 題停用 |
| 中翻英 | 1,615 | 1,613 | 同上 |
| 拼字 | 1,051 | 1,049 | 同上 |
| 克漏字選擇 | 1,991 | 1,985 | 第 2 節停用 4 題＋彈簧 2 題 |
| 克漏字填空 | 2,440 | 2,437 | eligibly 例句 1 題＋彈簧 2 題 |
| 聽力 | 1,619 | 1,617 | 彈簧 2 題 |
| 聽音拼字 | 1,409 | 1,405 | redistributed、redistributing＋彈簧 2 題 |
| 詞性判斷 | 1,997 | 1,994 | eligibly 例句 1 題＋彈簧 2 題 |
| 多義字辨識 | 317 | 315 | 63 題改用修訂稿（不增加題數）；彈簧 2 題停用 |
| 熟字僻義 | 0（待審 140） | **75**（60 組，一次最多 60 題），待審 2 | Howard 核准 |
| 配對 | 1,625 | 1,620 | 第 2 節 3 題＋彈簧 2 題 |
| 介系詞 | 163 | 163 | — |
| 學測詞彙模擬 | 0（待審 40） | **40** | Howard 核准 |
| 合計 | 15,850 | 15,934 | |

## 6. 修改的檔案

- 題庫：`data/quiz/quality-fixes.json`、`review-overrides.json`（核准 178、新增停用 11＋63＋20，共 285＋20＝305 個決定）、`mock-gsat.json`、新增 `curated/rare-sense-revised.json`；重新產生 `auto/*.json`、`index.json`、`manifest.json`。
- 程式：`tools/build_quiz_bank.mjs`（glossFixes、targetFixes、noteOnlySenses、curated）、`js/quiz/{generate,validate,builder,answer,scoring,render,types,qview}.js`、`js/views/{quiz,gsat}.js`、`tools/export_review.mjs`、`sw.js`（重新產生離線清單）。
- 測試：新增 `tests/unit-phase8-2-1.mjs`、`tests/e2e-phase8-2-1.js`；更新 `unit-phase5`（Q03、Q06、Q17、Q24）、`unit-phase7`（U25）、`unit-phase8`（U816、U819）、`unit-phase8-2`（K03、K07、K09）、`e2e-phase5`（Z04、Z18、Z21）、`e2e-phase6`（S25）、`e2e-phase7`（A26）、`e2e-phase8`（V12）、`e2e-phase8-1`（W09）、`e2e-phase4`（R23）、`e2e-phase8-2`（X03）。
- 程式（第二階段）：`js/quiz/builder.js`（只出指定字義的測驗不混入其他字義的模擬題與教師題）、`js/views/analytics.js`（熟字僻義統計採用已發布核准）、`data/changelog.json`（版本更新紀錄不重複開發者姓名）。
- 版本與說明（第二階段）：`js/site.js`（v8.2.1）、`data/changelog.json`、`README.md`、`CHANGELOG.md`、`docs/STUDENT-GUIDE.md`、`js/views/gsat.js`（註解）、`tools/build_quiz_bank.mjs`（題庫報告的模擬題狀態含已發布決定）。
- 品牌（第 7 節）：`index.html`、`css/app.css`、`js/site.js`、`js/app.js`、`manifest.webmanifest`、`README.md`、`docs/STUDENT-GUIDE.md`；測試 `e2e-phase2.js`、`e2e-phase2-1.js`。
- 文件：本檔、`reports/phase8.2.1-test-report.md`、`review/phase8.2.1/`、`QUESTION-BANK.md`、`QUIZ-GENERATION.md`、`DATA-STRUCTURE.md`、`STORAGE.md`、`reports/quiz-bank-report.md`。

## 7. 品牌名稱與側邊欄排版（Howard 2026-12-12 追加）

- 中文品牌名稱由「學測英文字彙個人化學習平台」統一改為 **「學測英文字彙學習平台」**：`js/site.js` 的 `nameZh`（關於本站讀取）、頁面標題（`index.html` 的 `<title>` 與 `js/app.js` 依頁面切換的標題，改為由 `site.js` 讀取）、Open Graph 標題與說明、`manifest.webmanifest` 的 description、`README.md` 標題、學生使用指南。
- 電腦版側邊欄品牌區塊固定兩行：上行中文「學測英文字彙學習平台」（粗體 15px），下行英文「GSAT Vocabulary Lab」（12px、次要文字色），各自一行不換行；綠色 G 字 Logo 與垂直置中保留。字級固定，不隨「字體大小」設定放大，避免擠壓導覽。平板圖示欄與手機版不顯示這個區塊（和原本相同）。
- 沒有改：英文名稱 GSAT Vocabulary Lab、Howard Chang 署名三行、學校名稱、PWA 識別（manifest 的 name、short_name、start_url、scope、圖示）、網址、字庫、學習紀錄與儲存結構。「個人化學習計畫」等功能名稱不是品牌名稱，保留原文；CHANGELOG 與 Phase 2 文件中的舊名稱是歷史紀錄，不改。
- 驗證：單元 L23；Phase 2 T 測試的品牌檢查與 Phase 2.1 P05 的頁面標題已改為新名稱；Chromium 1440／1100 寬度、淺色與深色模式量測兩行都在一行內、中文在上、Logo 置中（截圖 `phase8.2.1/screenshots/`）。

## 8. 需要真正手機實機確認

自動化與模擬測試都在容器內的 Chromium 執行，以下沒有實測：

- iPhone Safari 與主畫面 App：熟字僻義、學測模擬題作答（選項點選、回饋、解析的「不是學測原題」說明）；從 v8.2.0 更新到 v8.2.1 後舊紀錄還在、更新提示正常；電腦版以外的寬度不顯示側邊欄品牌兩行（和原本相同）。
- Android Chrome：同上，加上下載選用題庫後離線測驗。
- 聽音拼字：實際語音念 stationery／stationary 時，同音異義字說明顯示正常。
- 正式網址（GitHub Pages）：容器連不到 github.io，部署後請開一次熟字僻義與學測模擬題確認。

## 9. 第二階段：Howard 最終審查與正式核准（2026-12-12）

### 9.1 核對
- 三份附件（核准清單 Excel、`final-review-patch.json`、審查提案 JSON）逐題比對：33 題的 questionId／entryId／senseId 全部相符，`expectedBefore` 與分支上的題目內容**完全相同**（沒有實質差異，不需要暫停任何一題）；180 題的分類與決定和第一階段建議清單一致。
- Excel「教師確認」欄 178 題顯示「待確認」、2 題「暫緩」，依 Howard 訊息以正式核准為準；沒有教師另外填寫的退回或暫緩。

### 9.2 套用 33 題修正（只改 changedFields，題庫層）
- 熟字僻義／多義字修訂稿 20 題（`curated/rare-sense-revised.json`）、學測模擬 13 題（MOCK-006、014、017、020、021、022、024、026、029、031、033、034、039）；共 76 個欄位：解析 26、翻譯 23、題幹 13、誘答 9、正解 5。
- 題幹修改的題目，標示位置（spans）依附件逐一核對，與題幹中的目標字位置相同。
- 正解修改的題目，正解選項保留原本的 senseId、`acceptedAnswers` 改為新正解；新撰誘答是純文字，**沒有連結任何 senseId**。
- 熟字僻義分類的 6 題（R112-0133-X1、R111-0163-X1、R113-0055-X1、R114-0106-X3、R112-0008-X1、R112-0124-X2）解析採用最終文字後，補上與其他熟字僻義題相同的系統說明「{字} 的學測原題字義是「…」，本題考的是較少見的延伸字義。」（單元 L21 要求熟字僻義解析附原題字義）。
- 每題審查備註加上「Howard Chang 最終審查修訂（2026-12-12）：…」；全部 180 題的審查備註改為「經 Claude 英文複核與 Howard Chang 最終審查」。原始字庫沒有修改。
- 學測模擬 40 題題幹仍全部 20～25 字（21～25）。MOCK-014 換誘答後自動檢查出現「選項的詞性可能不一致」提醒：occupied 被還原成及物動詞 occupy，四個選項實際上都是形容詞用法，判斷為誤報（不影響出題）；MOCK-017 的提醒同第 3.2 節。

### 9.3 核准與暫緩
- `review-overrides.json`：通過 178（`rare-sense:<sid>` 75、`polysemy:<sid>` 63、`MOCK-001`～`040`），備註寫明「Howard Chang 已確認（2026-12-12）」，33 題另註「依最終審查修訂後核准」；改列多義字的 63 題 `rare-sense:<sid>` 設為不通過。
- spring up 2 題（`rare-sense:R115-0116-X2`、`rare-sense:R115-0208-X2`）不寫入決定，維持待審：不核准、不刪除、不合併、ID 不變。
- **新增暫緩（整合時發現）**：這兩個「彈簧」字義在其他 10 種自動題型（英翻中、中翻英、拼字、克漏字選擇、克漏字填空、聽力、聽音拼字、詞性判斷、多義字辨識、配對）各有題目，自 Phase 5 起一直可出題；多義字辨識與克漏字題甚至和暫緩題使用同一個例句。依「不得透過混合測驗、弱點測驗、錯題重測或其他題型重新出題」，這 20 題設為不通過（備註說明是暫緩，詞頭關聯確認後撤回即可恢復）。「彈簧」仍可能以誘答文字出現在其他題目的選項中（不是出這個字義的題目）。
- **整合時發現的程式問題（已修正）**：錯題重測、弱點測驗、學習計畫與單字本的測驗只應出指定字義，但 `js/quiz/builder.js` 的學測模擬題與本機教師題原本用整個範圍篩選；模擬題開放後，例如單字本 20 題測驗會混入單字本以外的模擬題、重測 1 個字義時出成別的模擬題（e2e Phase 5 Z12、Phase 8 V08 抓到）。改為只用指定字義，新增單元 L25（修正前 30 份測驗有 152 題超出指定字義，修正後 0）。
- **學習分析的熟字僻義統計（已修正）**：`js/views/analytics.js` 原本只從待審清單找「已通過」的熟字僻義字義；已發布核准的題目建置時已移出待審清單，所以 75 題都不會列入，畫面仍顯示「尚待教師審查，暫不提供統計」。改為一併採用可出題索引中的核准題（e2e Phase 7 A26 抓到並驗證：「已通過教師審查的熟字僻義：75 個字義…另有 2 題待審查」）。
- 附件 JSON 沒有直接當作網站題庫：修正寫入修訂稿與模擬題檔後，由 `tools/build_quiz_bank.mjs` 重新產生正式題庫（`--check` 一致）並重建離線清單。

