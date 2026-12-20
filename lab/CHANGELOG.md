# 版本紀錄（CHANGELOG）

格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。字庫資料版本見 `lab/data/manifest.json` 的 `dataVersion`。

## [v8.8.0] — 2026-12-20　feature 的用法整併與熟悉度標記（claude/project-thread-3i8jqi）｜網站版本 v8.8.0（Beta）

本 PR 原本使用 v8.6.0；同時進行的 PR #26（v8.7.0）、PR #27（v8.7.1）先合併，為避免版本倒退改為 v8.8.0（檔名同步改號，功能與資料不變）。

Howard 以 `feature` 的截圖回報：搜尋 feature 時同一個字出現 8 列字義，名詞與動詞寫在同一格，「以……為特色」也在不同年度各出現一次，同一個用法要標好幾次熟悉度。
原因是 v8.3.0 的整合規則不合併複合欄位（一格寫了兩個以上詞性）與文字不同的同義字義，而熟悉度以學習單位 ID 儲存（詳見 `docs/v8.8.0-notes.md` 第 2 節）。
`lexicon.json`（868 詞條／2,616 個原始字義與所有 ID、例句原文）與 111～115 原始 HTML 沒有修改；IndexedDB v1、備份格式 v6 不變。測試見 `docs/reports/v8.8.0-test-report.md`。

### 變更
- 新增「人工確認的用法」（`data/canonical/decisions.json` 的 `curated`、policy 9）：feature 的 14 個原始字義依「詞性＋實際字義」整併為 4 種用法，各共用一筆熟悉度：
  `vi. feature in + 名詞｜在……中是顯眼或重要的一部分`、`vt. feature + 名詞｜以……為特色、主打……、由……演出`、`n. feature｜特徵、特色`、`n. feature｜專題報導`。
  複合欄位依例句的實際用法歸屬，格中其他詞性只列為出處（標「複合欄位」，年度／大題篩選找得到，不轉移熟悉度）。4 個用法都沿用既有的學習單位 ID；及物義原本的另一個學習單位 R114-0128-O 與 3 個複合欄位登記在 `canonical/registry.json` 的 `merged`，舊 ID 永久對照。學習單位 2,454 → 2,450，對照 mapVersion 2。
- 字庫：人工確認的詞條依用法順序列出（不依出處分組），每種用法顯示「詞性＋句型｜中文」、每個出處一個標籤、「各出處原始寫法」可展開；每句例句標出自己的年度、大題、題號、段落與「原題義／延伸義／補充」角色，完全相同的例句合併並列出所有出處；有篩選條件時只列符合的用法、出處與例句。
- 112 閱讀原題義例句的中文只在網站顯示校訂後的譯文「在世界上好幾個不同地區的傳統慶典上，圓環都是儀式舞蹈中重要的一部分。」（標「譯文已校訂」，可看原譯；字庫保留原譯）；題庫中這句例句的 5 題同步修正 translation（`quality-fixes.json` 新增只改中文的 `exampleFixes`）。
- 舊紀錄：同一個用法的多筆舊紀錄依既有規則合併（最近一次操作優先；同時取保守）；複合欄位的熟悉度無法確定屬於哪一個用法，原樣保留在 `meta` 的 `canonicalLegacy`（IndexedDB 不能用時 `gsatVocabLab.canonical.legacy.v1`），拆出來的用法維持「尚未學習」並在字庫提示「請妳為這個用法重新評定」；收藏跟著例句所屬的用法。匯入舊備份同樣處理（修正 `store.parseImport`／`applyImport`）。整合前備份 `canonicalMigrationBackup:2`；設定頁說明保留了幾筆。
- 建置檢查（`tools/build_canonical.mjs`）：人工確認的詞條必須完整分配、詞性相符、例句原譯相符；已發布的對照與整併紀錄不可刪改。新增報告 `docs/reports/sense-merge-candidates.md`：其他詞條的複合欄位候選 99 個（93 詞條）、部分重疊 56 組（27 詞條），只列出、沒有合併。
- 窄螢幕（≤ 480px）比卡片寬的來源標籤（例：115 混合題 · 47–50 D Something Different）改為換行，不再超出卡片（v8.5.0 在 320px 會超出）。

### 版本與文件
- `js/site.js` 8.8.0（Phase 8.8.0）、`data/changelog.json` 新增 8.8.0、`sw.js` 重建。
- `README.md`、`docs/v8.8.0-notes.md`、`docs/DATA-STRUCTURE.md`（第 15.5 節）、`docs/STORAGE.md`（第 11.4 節）、`docs/RELEASE-CHECKLIST.md`、`docs/reports/canonical-report.md`（第 3a 節）。

### 測試
- 新增 `tests/unit-v8-8-0.mjs`（J01～J11）、`tests/e2e-v8-8-0.js`（E01～E10）、`tests/data-changes.cjs`（辨認核准的題庫譯文修正；升級比對時排除學習單位對照更新依設計寫入的遷移標記與今天的分析快照）。
- 因整併而調整的既有測試（判斷條件不放寬，只把 feature 整併造成的預期差異改成依對照檔計算或明確排除）：
  - `tests/canon-model.js`（支援人工確認的用法）、`unit-v8-3-0.mjs`（數量改為 v8.8.0、人工確認的組另依 curated 規則、允許核准的譯文修正與新的 legacy 鍵）、`unit-v8-4-1.mjs`（R04 排除人工確認的詞條、R11 檢查 v8.4.1 發布範圍）。
  - `e2e-phase2.js`、`e2e-phase3.js`（年度、大題、原題／延伸篩選的預期值含複合欄位出處）、`e2e-v8-3-0.js`（數量、mapVersion 與 feature 的 canonical ID 改由對照檔讀取）。
  - 從舊版升級後「IndexedDB／localStorage 逐筆相同」的檢查：`e2e-v8-3-1.js` W07、`e2e-v8-3-2.js` X11、`e2e-v8-3-3.js` Y12、`e2e-v8-3-4.js` Z07、`e2e-v8-4-0.js` D11、`e2e-v8-4-1.js` G08、`e2e-v8-5-0.js` Q13，比對前排除 `meta` 的 canonicalMigration*／canonicalLegacy／analyticsOrder:*、今天的 analyticsDay 與 localStorage 的 canonical.*.v1、analytics.v1 今天的快照（熟悉度、收藏、作答紀錄、排程、測驗、計畫、設定仍逐筆比對）。
  - `e2e-v8-3-3.js` Y11：「關於本站」的學習單位數、合併組數與「資料與隱私」的「對照第 N 版」，新舊版各自必須等於自己的對照檔，其餘文字逐字比對；「本站約使用 X MB（含離線檔案）」是瀏覽器估計的實際用量（合併 v8.7.0 後由 4.9 MB 變 5.0 MB），只確認格式。
  - `e2e-v8-5-0.js` Q03：新版程式載入 v8.4.1 的對照檔時與 v8.4.1 逐字相同；用目前資料時只有「範圍內字義／可用題數」可以不同。
  - `e2e-phase2-1.js` P17（給舊版網址時）：舊版自己的學習單位數（v8.5.0 為 2,454）與目前對照不同時，新版「全部字義」必須是目前的 2,450，其他總覽數字仍須相同。
  - `e2e-v8-7-1.js` L06（合併 v8.7.1 後）：新版程式改載入 v8.7.0 的學習單位對照時，列印講義與 v8.7.0 逐字相同；用目前資料時只允許 feature 那一列不同。

## [v8.7.1] — 2026-12-20　列印講義的單字不再被切成好幾行（claude/project-thread-wr744s）｜網站版本 v8.7.1（Beta）

Howard 傳「考前重點清單｜多義字」的 A4 列印預覽截圖（53 頁）：太長的單字被切成好幾段（aban／don、acco／mmo／datio／n），「年度數」「熟悉度」一字一行，字義下面空白很多。要求單字欄依收錄單字中最長的單字加寬、單字本身不要跳行，並反映年度數好像有問題。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。講義的文字內容（單字、詞性、中文意思、年度數、熟悉度）與 v8.7.0 逐列相同。
修改說明見 `docs/v8.7.1-notes.md`，測試見 `docs/reports/v8.7.1-test-report.md`。

### 修正
- 原因：表格中的單字（`.pr-w`）設了 `overflow-wrap: anywhere`，表格自動配置欄寬時把「單字」欄壓到一個字母寬；「年度數」欄固定 2.2em，「熟悉度」沒有不換行設定，所以都變成直排。
- 「精簡單字表」與「考前重點清單」的「單字」欄寬改為全字庫最長的單字（`js/views/tools.js` 的 `widestWord()`：從全部詞條的單字（片語拆成單字）取字母最多的 12 個，用講義單字的字型量寬，取最寬者；目前是 *counterproductive*）。以 `th.pr-c-w[data-w]` 的隱形文字撐開欄寬，所以每份清單、每一頁的欄寬一致，字庫更新後自動重算。
- 每個單字包在不換行的 `.pr-nw` 內，單字本身不會被拆開（含連字號）；片語只在字與字之間換行。
- 「年度數」「熟悉度」「年度」欄（`.pr-c-num`、`.pr-c-lv`、`.pr-c-yr`）標題與內容不換行、欄寬縮到內容寬度；「中文意思」（`.pr-c-zh`）取得其餘寬度，其中的英文搭配詞只在欄寬不夠時才換行，表格不超出紙張。
- 設定「每頁數量」分成多段表格時，每段都重複表頭（欄寬與第一頁相同）。
- 手機預覽：「中文意思」欄至少約 8 個字寬，紙張至少和表格一樣寬（預覽區可左右捲動），不再擠成一字一行。
- 結果（A4、標準字體）：多義字考前重點清單 53 → 27 頁；全部字庫考前重點清單 88 → 41 頁、精簡單字表 48 → 40 頁。
- 年度數的數值本來就正確（該單字出現在幾個學測年度），與 `lexicon.json` 逐列相同；868 個詞條中 812 個只出現在 1 個年度，所以清單大多是 1。

### 版本與文件
- `js/site.js` 8.7.1（Phase 8.7.1）、`data/changelog.json` 新增 8.7.1、`sw.js` 重建（`js/views/tools.js`、`css/tools.css`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/RELEASE-CHECKLIST.md`。

### 測試
- 新增 `tests/e2e-v8-7-1.js`（L01～L10），以 v8.7.0（0f70ed1）比對版面與內容。
- 既有測試沒有修改。

## [v8.7.0] — 2026-12-19　學習總覽「資料與版本」更新按鈕（claude/project-thread-gydrxq）｜網站版本 v8.7.0（Beta）

Howard 傳 Vocabulary 6000 Lab 學習總覽的 iPhone 截圖並圈出標題右上角：「也像 Vocab 6000 lab 一樣加入更新按鈕，方案跟 Vocab 6000 lab 一樣」。移植該站 PR #46 的「資料與版本」膠囊（方案 C），顏色維持本站綠色。版本號用 8.7.0，因為同時進行中的 PR #25 已使用 8.6.0。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、出題與計分規則、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.7.0-notes.md`，測試見 `docs/reports/v8.7.0-test-report.md`。

### 新增
- 學習總覽標題同一列右側的「資料與版本」膠囊（`js/views/home.js`、`css/app.css` 的 `.home-ver`）：平時 ✓＋目前版本；新版下載完成（Service Worker `waiting`）時改為實心「有新版本」；離線時為離線圖示。狀態改變時即時更新（`pwa.onPwa`）。讀屏名稱包含畫面文字（例：「資料與版本：目前 v8.7.0，點一下檢查更新」），`aria-haspopup="dialog"`。
- 點開「資料與版本」面板（`modal` 的 `cls: 'ver-sheet'`；≤ 767px 為底部面板、按鈕 ≥ 44px）：目前版本、更新狀態（`aria-live`）、上次檢查（相對時間＋日期時間）、字庫資料、離線檔案、「離線與 App 設定」連結。動作「版本更新紀錄／檢查更新」；有新版時「稍後／立即更新」，並可展開「更新內容」（從新版快取讀取 `changelog.json`，與原本「查看更新內容」相同）。離線時「檢查更新」停用並說明。
- `js/pwa.js` 新增 `lastCheck()`（讀取既有 `gsatVocabLab.pwa.v1.lastCheck`）；檢查、下載、切換、儲存進度與防循環都沿用既有流程，沒有修改。

### 版本與文件
- `js/site.js` 8.7.0（Phase 8.7.0）、`data/changelog.json` 新增 8.7.0、`sw.js` 重建（`js/views/home.js`、`js/pwa.js`、`css/app.css`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/PWA.md`、`docs/STUDENT-GUIDE.md`、`docs/RELEASE-CHECKLIST.md`。

### 測試
- 新增 `tests/e2e-v8-7-0.js`（H01～H10），H07／H09 在測試專用伺服器把網站換成下一個修訂版，實際下載新版並從膠囊更新。
- 既有測試沒有修改。

## [v8.5.0] — 2026-12-18　自我測驗設定頁改版（claude/project-thread-pvi8co）｜網站版本 v8.5.0（Beta）

Howard 傳 Vocabulary 6000 Lab 自我測驗設定頁的 iPhone 截圖：「測驗的版面也想像這樣」。Vocabulary 6000 Lab 是由本專案程式延伸出來的網站，這次把它的測驗設定頁版面（Phase 5.2 與「方案 B」手機浮動列）移植回來，顏色維持本站綠色；該站的「官方級別 Level 1～6」在本站對應「學測年度」，不另外杜撰分級資料。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、出題與計分規則、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.5.0-notes.md`，測試見 `docs/reports/v8.5.0-test-report.md`。

### 變更
- 設定順序改為：測驗範圍 → 測驗方式 → 題數、模式與時間（電腦版「作答模式與時間」）。原本「測驗方式」在最上面。
- 測驗範圍：「從哪裡出題」與「學測年度」直接顯示；大題、字義範圍、字詞類型、熟悉度、個人紀錄收在可收合的「更多範圍條件」（`details.qz-adv`）。沒有設定時收合，標題列出包含哪些條件；有設定時自動展開並顯示「已設定：…」。妳手動展開／收合後，同一頁重繪時保持（不寫入儲存空間）。
- 題型：13 種題型分成「字義與語境」（7 種）、「拼寫與詞性」（3 種）、「聽力與配對」（3 種）三組，可各自收合；每種題型改為一行：編號、名稱、狀態標籤（圖示＋文字：可用、語音不可用、尚未開放、此難度不出題、目前範圍無題）與可出題數。題型說明文字改為只給讀屏軟體，畫面上的說明集中在新的「題型說明」對話框。每組「全選／清除」只加入目前可用的題型，清到沒有題型時提示「至少要選一種題型」。題型 key、編號與可用判斷（`builder.availability()`）都沒有改變。
- 手機與平板（≤ 899px）：下方只浮動一條精簡列（`.qz-dock`）：「題數」按鈕（開啟底部選單：5～100 題與自訂 1～200 題，選了立即套用）、預估時間與時間限制、「開始練習／開始考試」。v8.2.2 的三層「本次測驗」面板樣式不變，改為留在頁尾、不再浮動；捲到頁尾看見完整面板時浮動列自動隱藏且不可操作。
- 電腦版（≥ 900px）：題數移到右側「本次測驗」的開始按鈕上方；視窗跨越 900px 時重繪，畫面上始終只有一組題數按鈕。
- `js/ui.js` 的 `modal()` 新增選填 `cls`（對話框外層加樣式，例如手機底部選單）與 `onRender(wrap, close)` 的第二個參數；既有對話框不受影響。

### 版本與文件
- `js/site.js` 8.5.0（Phase 8.5.0）、`data/changelog.json` 新增 8.5.0、`sw.js` 重建（`js/views/quiz.js`、`css/quiz.css`、`js/ui.js`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/STUDENT-GUIDE.md`、`docs/RELEASE-CHECKLIST.md`。

### 測試
- 新增 `tests/e2e-v8-5-0.js`（Q01～Q14）。
- 刻意改版而調整的既有測試：`e2e-phase5.js`（點選字義範圍、多義字、個人紀錄前先展開「更多範圍條件」）、`e2e-v8-2-2.js`（N01 捲到頁尾再量測面板、N04 鍵盤焦點改為不在浮動列後方、N05／N06 改量浮動列位置、N07 不再比較電腦版自我測驗、N09 先展開「更多範圍條件」）、`unit-v8-4-1.mjs` R11（網站版本較新時改為檢查 v8.4.1 發布時的修改範圍）。

## [v8.4.1] — 2026-12-18　字庫搜尋完全相同的單字排最前（claude/project-thread-jfn3wt）｜網站版本 v8.4.1（Beta）

Howard 傳 iPhone 截圖：字庫篩選「字義：尚未學習」、搜尋 `secure`，第一張卡片是 mechanism（例句有 *securely*），secure 排在後面。原因是搜尋結果只依排序選單（預設「字母 A → Z」）排列。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、計分、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.4.1-notes.md`，測試見 `docs/reports/v8.4.1-test-report.md`。

### 變更
- 有輸入搜尋字時，結果先依符合程度排列，同一程度內再依排序選單：英文單字完全相同 → 字義列出的英文詞形或某一項中文意思完全相同 → 英文單字開頭相同（含片語中的字）→ 英文單字包含搜尋字 → 字義中的英文（衍生字、搭配詞）包含搜尋字 → 中文意思、詞性或學測來源符合 → 只有例句符合（`js/search.js` 的 `matchRank()`）。只看勾選的搜尋範圍與通過其他篩選的字義。
- 搜尋結果的詞條、字義與數量不變；沒有搜尋字時排序與 v8.4.0 完全相同。歷屆學測字庫、我的單字本、自訂單字本都套用；單字卡、自我測驗、學習計畫、列印講義取用的範圍不變。
- 有 2 個以上搜尋結果時，筆數下方顯示「依符合程度排列，同程度再依「（排序名稱）」」（`[data-count="rank"]`、`.count-rank`）。

### 版本與文件
- `js/site.js` 8.4.1（Phase 8.4.1）、`data/changelog.json` 新增 8.4.1、`sw.js` 重建（`js/search.js`、`js/views/library.js`、`css/app.css`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/STUDENT-GUIDE.md`、`docs/RELEASE-CHECKLIST.md`。

### 測試
- 新增 `tests/unit-v8-4-1.mjs`（R01～R11）與 `tests/e2e-v8-4-1.js`（G01～G10）。既有測試沒有修改。

## [v8.4.0] — 2026-12-17　學習總覽改版與手機底部導覽（claude/project-thread-npalp7）｜網站版本 v8.4.0（Beta）

Howard 提供另一個網站（Vocabulary 6000 Lab）學習總覽的手機螢幕錄影，希望本站的首頁改成相同版面。Vocabulary 6000 Lab 是由本專案程式延伸出來的網站，這次把它 Phase 5.2 的學習總覽版面移植回來，顏色維持本站的綠色。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、計分、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.4.0-notes.md`，測試見 `docs/reports/v8.4.0-test-report.md`。

### 變更
- 學習總覽改為由上而下：網站名稱、「學習總覽」、標語 → 首次學習／最近學習時間（還沒學習時顯示說明）→「瀏覽歷屆學測字庫」→「字庫與學習進度」四格（字庫收錄、可學字義、已學字義＋進度、待複習字義；手機 2×2、寬螢幕一列 4 格）→ 接續學習卡片 → 四個捷徑（錯題本、我的單字本、學習分析、學習計畫）→ 首次匯入／新手指南／備份提醒 →「展開詳細學習統計」。
- 接續學習卡片只顯示一個最重要的下一步：未交卷的測驗（「妳有一份尚未完成的練習模式測驗（10 題）」→ 繼續作答）→ 進行中的智慧複習 → 進行中的單字卡 → 今日複習 → 第一次學習 → 自我測驗。只是連結，不會自動開始，也不改變任何排程或測驗規則。
- 待複習字義＝智慧複習今天到期的複習、重新學習與學習中字義（與「智慧複習」頁同一次計算，不含稍後才到期的字義）；已學字義＝熟悉度不是「尚未學習」的字義數。
- 錯題本捷徑在有待加強字義時顯示「N 個字義待加強」。
- 原本的單字卡、自我測驗、學習計畫、學習分析、今日智慧複習等功能卡片，改由接續學習卡片、捷徑與底部導覽進入；學習計畫倒數與學習分析摘要在各自的頁面查看。
- 「展開詳細學習統計」收合（電腦與手機預設都收合）：各年度學習進度、字義熟悉度分布（點選各級直接開啟字庫，取代原本的「不熟悉／模糊印象清單」；「隨機學習尚未學習的詞條」移到這裡）、個人學習紀錄（8 格＋接續上次瀏覽）、熟悉度計算規則、原始年度網站。按下時記在 `gsatVocabLab.settings.v1` 的選填欄位 `homeDetails`（`open`／`closed`），只開啟首頁不寫入。
- 手機底部導覽改為：總覽、字庫、單字卡、複習、測驗、更多（原本第 5 格「單字本」）。我的單字本從首頁捷徑或「更多」進入，在單字本頁時「更多」標示目前位置。電腦版側邊欄不變。
- 個人設定移除「首頁學習功能卡片」選項（舊設定 `homeTools` 保留在設定檔中、不再使用）；「恢復預設顯示設定」改為同時恢復「詳細學習統計」的收合。新手指南第 11 步改為「查看詳細學習統計」。

### 版本與文件
- `js/site.js` 8.4.0（Phase 8.4.0）、`data/changelog.json` 新增 8.4.0、`sw.js` 重建（`js/views/home.js`、`css/app.css`、`js/nav.js`、`js/settings.js`、`js/views/settings.js`、`js/guide.js`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/STORAGE.md`（`settings.v1` 的 `homeDetails`）、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/BACKUP-FORMAT.md`、`docs/RELEASE-CHECKLIST.md`。

### 測試
- 新增 `tests/e2e-v8-4-0.js`（D01～D13）。
- 舊測試只調整與新版面直接相關的部分，判斷的內容不變：等待首頁的選擇器改為 `.home-stats, .stats`（新舊版首頁都適用，升級測試會開舊版）；首頁數字改由四格或「詳細學習統計」讀取（先展開）；首頁卡片的連結改由接續學習卡片或捷徑檢查；手機底部導覽的預期改為「測驗」；Phase 8 V01／V02 由「首頁學習功能卡片收合」改為檢查「詳細學習統計」收合；V18 備份的顯示設定改檢查 `homeDetails`；v8.2.2 N07 逐像素比較時不比較手機底部導覽的圖示與文字；v8.3.3 Y11 比對設定頁內容時略過本版刻意修改的三處。各檔案修改的測試項目見 `docs/v8.4.0-notes.md` 第 5 節。

## [v8.3.4] — 2026-12-16　iPhone／iPad 聽力題發音修正（claude/project-thread-xqpgkx）｜網站版本 v8.3.4（Beta）

Howard 轉述學生回報：iPad 上自我測驗「聽音辨義」按「重播發音」沒有聲音（截圖為從主畫面圖示開啟的 v8.3.3）。全站發音都經過 `js/flashcards/speech.js`，這次修改這個模組、聽力題的提示與設定頁說明。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、計分、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.3.4-notes.md`，測試見 `docs/reports/v8.3.4-test-report.md`。

### 變更
- 移除 v8.3.2 的 `prepareAudio()`（朗讀前設定 `navigator.audioSession.type = 'playback'`、第一次點擊時播放 0.1 秒無聲音訊）。WebKit 的網頁語音使用自己的音訊工作階段（`AVSpeechSynthesizer` 的 `usesApplicationAudioSession = NO`），這兩項無法讓語音在靜音模式出聲，已有實機回報證實；iOS 27.0～27.2 的網頁語音又與 `<audio>`、音訊工作階段互相中斷（WebKit bug 218815 重新開啟，修正尚未出現在 iOS 27.3 beta），可能讓之後的朗讀都沒有聲音。
- 新增 `speech.installRecovery()`（`app.js` 開機時安裝）：從背景回到前景（`visibilitychange`、`pageshow`）時，若引擎留著不屬於本站目前朗讀的播放或排隊，先 `cancel()` 清除。
- 自我測驗聽音辨義、聽音拼字：手機與平板在「播放發音」下方顯示提示（`[data-k="speech-hint"]`；iPhone／iPad 提醒關閉靜音模式並調高音量，Android 提醒調高媒體音量）；電腦版、結果頁與試卷不顯示。iPad 以電腦版網站模式開啟（UA 為 Macintosh）也能辨識。
- 個人設定 →「語音」→「聽不到發音？」的 iPhone／iPad 步驟改寫：靜音模式下網頁發音不會出聲、iPhone 用靜音開關或動作按鈕、iPad 從控制中心按鈴鐺、主畫面 App 沒有聲音時改用 Safari、完全關閉後重新開啟。
- 問題回報資訊（勾選「加入瀏覽器與裝置類型」時）的「語音：」行：移除「音訊類型」，加入開啟方式（主畫面 App／瀏覽器）、引擎狀態（播放中／閒置、排隊、暫停）與最近 5 次朗讀結果（開始／失敗代碼，不含朗讀內容）。

### 版本與文件
- `js/site.js` 8.3.4（Phase 8.3.4）、`data/changelog.json` 新增 8.3.4、`sw.js` 重建（`js/flashcards/speech.js`、`js/app.js`、`js/quiz/render.js`、`js/quiz/runner.js`、`css/quiz.css`、`js/views/settings.js`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）、`docs/STUDENT-GUIDE.md`、`docs/STUDENT-GUIDE-LINE.md`、`docs/RELEASE-CHECKLIST.md`、`docs/v8.3.2-notes.md`（加註 v8.3.4 更正）。

### 測試
- 新增 `tests/e2e-v8-3-4.js`（Z01～Z09）。
- `tests/e2e-v8-3-2.js` X03：原本檢查「按發音時 audioSession 設為 playback、播放無聲音訊」，改為檢查 v8.3.4 的行為（不改 audioSession、不播放音訊）；第一次點擊啟用語音的檢查不變。
- `tests/e2e-v8-3-3.js` Y11：逐區塊比對 v8.3.2 的設定頁內容時，略過 v8.3.4 刻意改寫的「聽不到發音？」iPhone／iPad 段落，其他判斷不變；Y13：最新更新紀錄改為檢查目前版本，另外確認 8.3.3「可收合」紀錄仍在。

## [v8.3.3] — 2026-12-16　個人設定可收合區塊（claude/project-thread-0ai662）｜網站版本 v8.3.3（Beta）

Howard 提供參考截圖，要求把個人設定的各項目改成可以收合（手機上原本要一直往下捲）。只修改設定頁的版面與互動。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明見 `docs/v8.3.3-notes.md`，測試見 `docs/reports/v8.3.3-test-report.md`。

### 變更
- 個人設定 11 個區塊（外觀、字庫顯示、語音、資料與隱私、離線與 App、使用指南、意見回饋、鍵盤操作、熟悉度計算規則、關於本站、版本更新紀錄）都可以收合：收合時標題列是一張卡片（標題、原本的說明文字、向下箭頭），整列可點；展開時標題回到一般區塊標題、箭頭朝上，內容在下方。各區塊內容與按鈕完全沒有改變。
- 頁面上方的膠囊目錄（`nav.set-toc`）改為「全部展開／全部收合」按鈕。
- 第一次開啟只展開「外觀」；按展開／收合時，把展開中的區塊記在原有的介面狀態 `gsatVocabLab.ui.v1` 的 `settings.open`（不新增儲存鍵、不列入備份）。只開啟網頁不寫入任何資料。
- 網址指定的區塊（`#/settings?section=…`：側邊署名、頁尾「關於本站」、備份提醒、發音失敗「查看說明」、更新提示、使用指南步驟、「關於本站」相關說明）一定展開，和以前一樣捲到該區塊並把焦點放在標題；同一個網址再點一次也會重新展開。
- 頁尾署名：「關於本站」展開時和以前一樣不重複；收合時由頁尾顯示開發者與學校（手機、平板；電腦版一直由側邊欄顯示）。`app.css` 的規則改為 `.app[data-route="settings"]:has(.set-sec.about.is-open) .footer-credit`。
- 無障礙與動態：標題為 `<h2>` 內的 `<button aria-expanded aria-controls>`，Tab／Enter／空白鍵可操作，收合內容以 `hidden` 隱藏；展開動畫 0.15 秒，動態效果「減少」或裝置減少動態效果時不播放。

### 版本與文件
- `js/site.js` 8.3.3（Phase 8.3.3）、`data/changelog.json` 新增 8.3.3、`sw.js` 重建（`js/views/settings.js`、`css/mine.css`、`css/app.css`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- `README.md`、`docs/STORAGE.md`（`ui.v1` 的 `settings` 欄位）、`docs/DATA-STRUCTURE.md`（註明沒有修改資料結構）。

### 測試
- 新增 `tests/e2e-v8-3-3.js`（Y01～Y14）。
- 舊測試直接開啟 `#/settings` 再操作「資料與隱私」或「關於本站」的項目，改為開啟 `#/settings?section=privacy`／`?section=about`（和網站上的實際連結相同）：`e2e-phase2.js`、`e2e-phase2-1.js`、`e2e-phase3.js`、`e2e-phase4.js`、`e2e-phase5.js`、`e2e-phase6.js`、`e2e-phase7.js`、`e2e-phase8-2.js`，共 26 行，判斷條件沒有修改。

## [v8.3.2] — 2026-12-14　手機發音修正（claude/project-thread-xqpgkx）｜網站版本 v8.3.2（Beta）

學生回報手機上使用單字卡的發音功能沒有聲音。全站發音都經過 `js/flashcards/speech.js`（瀏覽器內建 Web Speech API），這次修正這個模組，單字卡、智慧複習、自我測驗、學習工具自動朗讀與語音試聽一起受益；「歷屆學測字庫」頁沒有發音功能。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變，也沒有新增儲存鍵。
修改說明與實機測試步驟見 `docs/v8.3.2-notes.md`，測試見 `docs/reports/v8.3.2-test-report.md`。

### 修正
- 沒有其他語音在播放時，在點擊當下同步送出朗讀（iOS Safari 只接受使用者點擊中送出的朗讀；舊版一律先停止再用 60 毫秒計時器送出）。正在播放或剛停止其他語音時，仍先停止、等 60 毫秒再送出。
- iPhone／iPad：在有發音功能的頁面第一次點擊或按鍵時，若這次點擊本身沒有朗讀，送出一次音量 0 的空白朗讀啟用語音（每次載入一次），讓聽音辨義第一張卡、自我測驗聽力題等「開始後自動播放」也有聲音。
- iPhone／iPad：朗讀前把網頁音訊類型設為 `playback`（`navigator.audioSession`，iOS 16.4 起），並在第一次點擊朗讀時播放一段 0.1 秒無聲音訊（程式產生的 `data:audio/wav`），讓靜音模式下也能聽到發音。
- 語音引擎停在暫停狀態時，朗讀前先 `resume()`；保留目前朗讀的 utterance 參照，避免被回收而收不到結束事件。
- 自動選擇語音與設定頁語音清單排除 Apple 特效／復古語音（Albert、Bad News、Bubbles、Whisper、Eddy、Grandma 等）；語言代碼統一為 `en-US`／`en-GB`／`zh-TW`（Android 可能回傳 `en_us`）。
- 朗讀回報錯誤，或 3 秒內沒有開始也沒有結束時，改用裝置預設語音重試一次；仍失敗時顯示「沒有播放出發音」提示與「查看說明」（20 秒內只提示一次）。

### 新增
- 個人設定 →「語音」：「聽不到發音？」說明（iPhone／iPad、Android、從 LINE／Instagram／Facebook 開啟時，依目前裝置自動展開）；在 App 內建瀏覽器開啟時顯示「改用 Safari 或 Chrome 開啟」提醒。
- 「問題回報資訊」勾選「加入瀏覽器與裝置類型」時加入「語音：」一行（英文語音數量、自動選用的語音、iPhone 啟用狀態與音訊類型、App 內建瀏覽器、最近一次朗讀結果）。

### 版本與文件
- `js/site.js` 8.3.2（Phase 8.3.2）、`data/changelog.json` 新增 8.3.2、`sw.js` 重建（只有 `js/flashcards/speech.js`、`js/app.js`、`js/views/settings.js`、`js/site.js`、`data/changelog.json` 雜湊改變）。
- 學生使用指南與 LINE 版加入「按發音沒有聲音」；`RELEASE-CHECKLIST.md` 加入發音實機確認；`DATA-STRUCTURE.md` 註明沒有修改資料結構。

### 測試
- 新增 `tests/e2e-v8-3-2.js`（X01～X13）：以模擬的 iOS 語音規則比較修正前後（修正前 9 個發音點全部被丟棄、修正後全部送出）、靜音模式處理只在 iPhone 執行、特效語音排除、Android 語言代碼、引擎暫停、重試與提示、說明與診斷、電腦版不受影響、只操作發音不改變學習紀錄、從 v8.3.1 更新後紀錄與語音設定保留、離線、沒有錯誤與外部請求。
- 調整 `e2e-v8-3-1.js`：W03 版本改讀 `site.js`；W04「開啟表單」按鈕換行判斷改為垂直位置相差超過 4px 才算另一行（設定頁上方變長後，圖示與文字 top 四捨五入差 1px 被誤判為兩行）。
- 完整回歸：單元 220、端對端 17 組 378 項全部通過（見測試報告）。

## [v8.3.1] — 2026-12-14　意見回饋表單（claude/project-thread-nxnr8m）｜網站版本 v8.3.1（Beta）

Howard 提供意見回饋 Google 表單網址，個人設定 →「意見回饋」開始顯示表單連結。Phase 8 已預留這個功能（`SITE.feedbackUrl` 留空時顯示「尚未開放」），這次只設定網址並調整說明文字。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義、2,454 個學習單位）、111～115 原始 HTML、題庫、所有 entryId／senseId、學習紀錄（IndexedDB v1、localStorage 鍵名）、備份格式（v6）都沒有改變。
修改說明見 `docs/v8.3.1-notes.md`，測試見 `docs/reports/v8.3.1-test-report.md`。

### 網站
- `js/site.js`：`feedbackUrl` 設為 `https://forms.gle/LWhMEf1NcKW7ajgT8`（仍只接受 `docs.google.com/forms` 或 `forms.gle` 開頭）。
- 個人設定 →「意見回饋」：顯示「填寫意見回饋」與「開啟表單」按鈕，在新分頁開啟（`target="_blank" rel="noopener noreferrer"`，表單頁拿不到原網頁），按鈕加上 `aria-label`「開啟意見回饋表單（在新分頁開啟）」；說明改為「會在新分頁開啟」，並說明網站不會自動附上任何學習紀錄。
- 「問題回報資訊」的說明改為「方便回報問題時貼到意見回饋表單」（未設定表單時仍為「貼上」）。
- 「關於本站」相關說明列原本就會在設定表單網址後出現「意見回饋」連結，這次一起顯示。
- 未設定表單網址時的「意見回饋表單尚未開放」說明仍保留在程式中（改回空字串即恢復）。

### 版本與文件
- `js/site.js` 8.3.1（Phase 8.3.1）、`data/changelog.json` 新增 8.3.1、`sw.js` 重建（快取 `gsat-vocab-lab-8.3.1-<build>`；只有 `js/site.js`、`js/views/settings.js`、`data/changelog.json` 的雜湊改變，其他核心檔案沿用舊快取）。
- 學生使用指南與 LINE 版加入「開啟表單」；`RELEASE-CHECKLIST.md` 勾選意見回饋表單；`phase8-notes.md`、`phase8.2-notes.md` 註明已設定；`v8.3.0-notes.md` 第 8 節記錄 Howard 於 2026-12-14 確認同一詞卡內 16 組相同字義維持合併。

### 測試
- 新增 `tests/e2e-v8-3-1.js`（W01～W08）：連結網址與屬性、在新分頁開啟且 `window.opener` 為 null、鍵盤操作、手機／平板／深色模式排版與對比、操作前後學習紀錄完全相同、從 v8.3.0 更新後紀錄完全相同、離線快取與離線顯示、沒有 JavaScript 錯誤與外部請求。
- 調整 `unit-phase8.mjs` U818 與 `e2e-phase8.js` V24（原本要求「表單網址為空、不顯示連結」，改為只允許 `site.js` 設定的表單連結，且必須新分頁＋noopener；網址為空時仍要求顯示「尚未開放」）、`unit-v8-3-0.mjs` C17（版本號不低於 8.3.0）、`e2e-v8-3-0.js` H17（更新後的版本改讀 `site.js`）。

## [v8.3.0] — 2026-12-13　跨年度重複義項整合及學習紀錄同步（claude/project-thread-p64h6k）｜網站版本 v8.3.0（Beta）

同一個字或片語出現在不同年度（例如 call for 在 111 與 113）時，原題義、延伸義、補充義會重複出現，而且每一份各自有熟悉度、星號、單字卡標記與複習紀錄。這次在全站建立跨年度的「學習單位」（canonical sense），相同的義項只學一次、紀錄全站同步，並把學生既有紀錄安全地合併。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 個原始字義）、111～115 原始 HTML、題庫、所有既有 entryId／senseId（舊 ID 仍可查到）、IndexedDB（v1）、備份格式（v6）都沒有改變。
修改說明見 `docs/v8.3.0-notes.md`，整合報告見 `docs/reports/canonical-report.md`（完整清單 `canonical-groups.csv`），測試見 `docs/reports/v8.3.0-test-report.md`。

### 資料
- 新增 `tools/build_canonical.mjs`、`data/canonical/decisions.json`（人工判斷與不合併清單）、`data/canonical/registry.json`（已發布對照，永久不可刪除或改指）與網站載入的 `data/canonical-senses.json`。
- 判斷：同一整合詞條＋相同詞性＋相同字形＋相同實際語義。文字完全相同 100 組自動判定；文字不同但語義相同 46 組逐組寫明理由；詞性不同、語義不同、多義彙整與單一義項部分重疊、同一詞卡內文字不同者一律不合併。
- 結果：2,616 個原始字義 → **2,454 個學習單位**；合併 146 組（162 個原始 ID 對照到 canonical ID），涉及 77 個詞條（跨年度 118 組、同年度 28 組）；顯示的例句 2,616 → 2,566（只去除完全相同者）。canonical ID＝最早出現的原始字義 ID。
- 列出供審查：不合併 24 組、部分重疊 64 組、跨詞條延伸字 67 筆（本版不合併）。

### 網站
- 字庫「全部年度」每個義項只出現一次，列出「歷屆出處」（年度、大題、題號、原題義／延伸義／補充）與「其他年度寫法」，多句不同例句都顯示並標示年度；篩選單一年度時顯示該年度的原始字義與例句，另列「也出現在」。年度、大題、原題／延伸篩選改為任一出處同時符合。
- 熟悉度、收藏、學習時間、單字卡、智慧複習排程、自我測驗、錯題本、單字本、筆記、標籤、學習計畫、學習分析一律以 canonical ID 記錄與去重；字義總數與各項統計不重複計算（2,454）。
- 學測專區、學習工具（列印、匯出）列出全部出處；個人設定「資料與隱私」顯示整合結果與整合前資料的下載、還原。

### 學習紀錄遷移
- 新增 `js/canonmigrate.js`（遷移版本 1）：先完整備份（`meta` `canonicalMigrationBackup:1`），再合併熟悉度與收藏（最近一次有效操作優先；時間相同或無法判斷時取較保守的等級；收藏取聯集）、作答紀錄改用 canonical ID 並保留原始 ID（`srcSenseId`）、排程依合併後的作答紀錄重算、測驗與單字本等去重；完成標記 `canonicalMigration`。冪等，不清除任何資料；可在設定頁還原後重新整合。
- 尚未更新的舊版分頁寫入的舊 ID、匯入 v8.2.4 以前的備份，都會立即依同一規則併入。
- 沒有舊 ID 紀錄的使用者（例如新使用者）不建立備份、不改寫任何資料；測驗、學習計畫、單字本只在確實有舊 ID 紀錄時才寫回，測驗紀錄（`quizAttempt:*`）不改寫。

### 程式與版本
- 自我測驗：同一學習單位從各年度的題目中隨機選一題（每個年度的題目都會出現），可用題數以學習單位計算（熟字僻義已核准 75 題＝62 個學習單位）；學習分析的熟字僻義「待審」以題數顯示。
- 新增 `js/canon.js`、`js/canonmigrate.js`；修改 `js/data.js`、`js/store.js`、`js/reviewlog.js`、`js/search.js`、`js/progress.js`、`js/favstar.js`、`js/app.js`、`js/srs/*`、`js/flashcards/*`、`js/quiz/*`、`js/mine/*`、`js/planner/*`、`js/analytics/*`、`js/tools/export.js`、`js/views/*`、`css/app.css`、`tools/build_offline.mjs`。
- `js/site.js` 8.3.0（Phase 8.3.0）、`data/changelog.json` 新增紀錄、`sw.js` 重建（對照檔加入核心快取）。

### 測試
- 新增 `tests/unit-v8-3-0.mjs`（C01～C18）與 `tests/e2e-v8-3-0.js`（H01～H17，含從 v8.2.4 實際升級、舊版分頁、匯入舊備份、還原、PWA 更新）。
- 調整 `unit-phase8-2-1.mjs` L13（比對基準固定為 v8.2.0）、`unit-v8-2-3.mjs` M10（只檢查 v8.2.3 那次修改）、`unit-v8-2-4.mjs` S16（版本號不低於 8.2.4）。
- 新增 `tests/canon-model.js`（由字庫＋對照表獨立計算學習單位）；既有端對端測試原本依 2,616 個原始字義計算的預期值改用學習單位，逐筆比對升級前後紀錄的測試只用 canonical ID 本身的字義，`meta`／localStorage 鍵的比較排除新增的整合標記（詳見 `docs/v8.3.0-notes.md` 第 9 節）。

## [v8.2.4] — 2026-12-13　題庫與字庫一致性稽核及修復（claude/project-thread-qizfvz）｜網站版本 v8.2.4（Beta）

學測詞彙模擬題作答後，部分選項顯示「字庫未收錄這個選項的字義」（例如 MOCK-029 的 negligible、imperceptible、illusory），但題目解析已寫出這些字的中文。這次從資料層稽核全部題庫，並修復所有同類問題。
歷屆學測字庫（`lexicon.json`：868 詞條／2,616 字義）、所有既有 entryId／senseId、題幹、選項文字與順序、正解、解析、出題與計分、FSRS、IndexedDB（v1）、localStorage 鍵名、備份格式（v6）都沒有改變。
修改說明見 `docs/v8.2.4-notes.md`，稽核報告見 `docs/reports/v8.2.4-audit-report.md`，測試見 `docs/reports/v8.2.4-test-report.md`。

### 稽核
- 新增 `tools/audit_option_senses.mjs`：掃描 12 種自動題型、學測模擬題與教師修訂稿共 16,203 題、40,301 個選項，逐一檢查每個選項（不只正解）的字義 ID 是否存在、是否與選項文字相符，並分析缺漏原因（字庫缺漏、詞形差異、詞性差異、衍生字形、ID 缺漏）。
- 修復前：字彙選項 30,779 個，已對應 30,619 個（99.48%）；未對應 160 個，全部在學測模擬題（40 題全部受影響，157 個不重複英文字）：字庫沒有收錄 95、字庫有此詞條但沒有記錄 ID 53、衍生字形 6、詞形變化 6。其他 12 種題型 100%。
- 修復後：30,779／30,779（100%）。詞性標籤 8,004、介系詞題誘答 489、審查修訂題自寫的中文語境誘答 1,029 依設計不是字彙，另外統計。

### 修復
- `data/quiz/mock-gsat.json`：只新增 `options[].senseId`。正解 40 個對應題目字義；誘答中字庫已有的 24 個對應既有字義（不重複建立詞條）；其餘 96 個對應補充字彙。
- 新增「模擬測驗補充字彙」`data/supplement/mock-vocab.json`（94 詞條、95 字義，ID `SUP0001`／`SUP0001-1`，永久對照表 `id-registry.json`）：英文、詞性、繁體中文字義（依題目語境）、英文例句、例句翻譯、使用的題目。`isGsatSource: false`，沒有學測年度與出處，不列入 868／2,616，網站上標示「補充字彙」。transfer 字庫已有，但沒有題目所需的「調職」字義，只補這一個字義並記錄 `lexiconEntryId`。
- 例句與翻譯是新撰寫的內容，教師審查表在 `docs/review/v8.2.4/`。

### 網站
- 學測模擬題作答後（練習回饋、考試交卷後的結果回顧），每個選項都顯示中文字義與星星；補充字彙加「補充字彙」標示；選項是變化形時註明原形（如 praised → 原形 praise）。v8.2.3 留下的作答（快照沒有選項 ID）依 questionId＋選項文字對照已發布題庫，不依拼字猜測。
- 原本的「字庫未收錄這個選項的字義」訊息與舊的拼字查詢方式移除（不是只隱藏訊息）；只有本機教師匯入題沒有提供 ID 時才顯示「教師匯入題沒有提供這個選項的字義」。
- 補充字彙可以個別收藏（同一份 `senseStates`），列在「我的單字本 › 收藏單字」與智慧單字本「我的收藏」上方的「模擬測驗補充字彙」區，可用單字卡複習；不排入智慧複習、學習計畫，不列入學習分析。設定頁「關於本站」另列補充字彙數量。
- 備份匯入接受補充字彙字義 ID（格式仍為 v6）；學習分析與學習計畫只統計學測字庫字義。

### 自動驗證
- `tools/build_quiz_bank.mjs`：建置時檢查每一題每個字彙選項的字義 ID 與補充字彙檔（格式、永久 ID、例句、usedIn 與題目一致、不可標示學測年度），任何一項不符就停止；manifest 新增 `optionSenses`（覆蓋率）與 `supplement`。
- `js/quiz/validate.js` 可選擇檢查選項字義；教師匯入（CSV `optionASenseId`～`optionDSenseId`、JSON `options[].senseId`）會保留字義 ID，缺少時列出提醒。

### 程式與版本
- 新增 `js/quiz/optsense.js`；修改 `js/data.js`、`js/quiz/{render,qview,bank,results,runner,qstore,validate,teacher}.js`、`js/favstar.js`、`js/store.js`、`js/views/{library,flashcards,settings}.js`、`js/flashcards/render.js`、`js/planner/{handoff,engine}.js`、`js/analytics/engine.js`、`css/{quiz,mine}.css`、`tools/build_offline.mjs`。
- `js/site.js` 8.2.4（Phase 8.2.4）、`data/changelog.json` 新增紀錄、`sw.js` 重建（補充字彙檔加入核心快取）。

### 測試
- 新增 `tests/unit-v8-2-4.mjs`（S01～S16）與 `tests/e2e-v8-2-4.js`（F01～F13、Z01）。
- `tests/unit-v8-2-3.mjs` M01／M04／M06／M11 依 v8.2.4 刻意的改變更新（模擬題選項現在有字義 ID 與星星；版本號改為不低於 8.2.3）。

## [v8.2.3] — 2026-12-13　測驗個別字義收藏（feature/quiz-sense-bookmarks）｜網站版本 v8.2.3（Beta）

測驗中可以直接收藏某一個字義，不用離開測驗頁。收藏沿用既有以字義為單位的 `senseStates.fav`（與字庫、單字卡、單字本、「收藏這個字義」按鈕是同一筆紀錄），沒有建立第二套收藏系統，**不需要資料遷移**。
字庫（868 詞條／2,616 字義）、題庫內容與難度、所有 ID、出題與計分、FSRS、IndexedDB（v1）、localStorage 鍵名、備份格式（v6）、PWA manifest 與 Service Worker 範圍都沒有改變；資料結構沒有變更。
修改說明見 `docs/v8.2.3-notes.md`，測試見 `docs/reports/v8.2.3-test-report.md`。

### 新增
- 答案解析「查看同一詞條的其他字義」每個字義右側加星星（空心＝未收藏、實心＝已收藏），點一下收藏或取消，展開區不收合、不需重新整理。
- 作答後，每個有明確字庫字義的選項（正確答案、選錯的答案、沒選的誘答）右側加星星；配對題「正確配對」每組一顆；測驗結果回顧與完整試卷同樣可收藏。
- 「收藏這個字義」主要按鈕保留，與同一字義的星星即時同步；提示改為「已加入單字本」／「已取消收藏」；寫入失敗時還原並提示「收藏沒有儲存成功，請再試一次」。

### 規則
- 星星只在答案公布後顯示（練習模式作答後、考試模式交卷後），作答前不顯示，避免透露答案或字義。
- 只使用題目資料中明確記錄、且存在於字庫的 senseId；詞性辨識、學測詞彙模擬、熟字僻義與介系詞題的自寫誘答不顯示星星，不依拼字或中文推測。
- 點星星只收藏：不選取選項、不提交答案、不跳題、不交卷、不播放發音、不暫停計時；支援 Tab、Enter／空白鍵、`aria-pressed`、`aria-label`，可點範圍 44×44px。
- 收藏只改 `fav`／`favAt`，不改熟悉度、學習時間、FSRS 排程、作答紀錄、錯題本、學習分析與每日統計。

### 程式
- 新增 `js/favstar.js`；`store.js` 新增 `whenSaved()`，`applyChange()`／`restore()` 可指定來源；`quiz/render.js`、`quiz/runner.js`、`quiz/results.js`、`app.js`、`css/quiz.css` 小幅修改。
- `js/site.js` 版本 8.2.3（`phase` 改回「Phase 8.2.3」格式，設定頁顯示「v8.2.3（Phase 8.2.3）」）、`data/changelog.json` 新增紀錄、`sw.js` 重建（9 個檔案需要重新下載）。

### 測試
- 新增 `tests/unit-v8-2-3.mjs`（M01～M11）與 `tests/e2e-v8-2-3.js`（A01～D11、Z01，D11 為平板寬度）全部通過。
- 合併前完整回歸：單元測試 186 項、介面用字檢查、離線清單檢查、端對端 13 組 325 項（含 v4.0.0／v6.0.0／v7.0.0／v8.2.2 實際升級）全部通過。
- `tests/e2e-phase5.js` Z25：localStorage 改為檢查舊版的每個鍵都保留；原本要求鍵名完全相同，Phase 7 起測驗後會新增 `gsatVocabLab.analytics.v1`，v8.2.2 也同樣失敗。手機版面為 Chromium 模擬，尚未實機驗收。

## [v8.2.2] — 2026-12-12　手機版介面微調（feature/v8.2.2-mobile-ui）｜網站版本 v8.2.2（Beta）

功能凍結期間的必要介面修正，只調整自我測驗頁下方固定的「本次測驗」摘要面板在手機與平板（≤899px）的排版，不新增功能。
字庫（868 詞條／2,616 字義）、178 題已核准題庫、所有 ID、測驗邏輯、IndexedDB（v1）、localStorage 鍵名、備份格式與學生紀錄都沒有改變；資料結構沒有變更。
修改說明見 `docs/v8.2.2-notes.md`，測試見 `docs/reports/v8.2.2-test-report.md`。

### 變更
- 手機版「本次測驗」面板改為三層：上方 2×2 資訊格（範圍內字義、可用題數、預估時間、時間限制；等寬等高、略深的背景、小圓角、無框線）、中間全寬 44px「開始練習（N 題）」按鈕（保留湖水綠與圖示，題數在小螢幕也顯示）、下方單行錯題本入口（圖示＋錯題本｜待加強 N 個字義＋右箭頭，原本的大型錯題本卡片取消，連結不變）。
- 面板高度：320px 308 → 207px、375～414px 222 → 207px、430px 303 → 207px；字體「特大」225px。所有寬度不再逐字直排；320×568 的手機面板不再被底部導覽列遮住。
- 鍵盤或程式移動焦點到設定項目時，項目停在面板上方（`scroll-margin-bottom`）。
- 電腦版（≥900px）與單字卡設定頁不變（與 v8.2.1 逐像素相同）。

### 版本與快取
- `js/site.js` 版本 8.2.2、`data/changelog.json` 新增紀錄、`sw.js` 重建（只有 quiz.css、quiz.js、site.js、changelog.json 4 個檔案需要重新下載）。

### 測試
- 新增 `tests/e2e-v8-2-2.js`（N01～N11）全部通過；單元測試 175 項、介面用字檢查、離線清單檢查、Phase 5／8.2.1／2.1 端對端回歸全部通過。

## [Phase 8.2.1] — 2026-12-12　最終題庫品質修正與教師核准（feature/phase-8.2.1-quiz-quality-patch）｜網站版本 v8.2.1（Beta）

只做必要修改，之後進入功能凍結。字庫（868 詞條／2,616 字義）、原始 111～115 HTML、所有 questionId／entryId／senseId、IndexedDB 版本（1）、localStorage 鍵名與學生紀錄都沒有改變；
沒有加入 Firebase、Google 登入、後端、付費 API 或追蹤工具。修改說明見 `docs/phase8.2.1-notes.md`，測試見 `docs/reports/phase8.2.1-test-report.md`。

### 教師核准（Howard Chang，2026-12-12）
- 熟字僻義 140 題改用審查修訂稿（新檔 `data/quiz/curated/rare-sense-revised.json`，來源 `curated`；建置時套用，網站不載入），保留所有 ID。
- 核准 **178 題**：熟字僻義 **75**、改列一般多義字辨識 **63**（改用修訂稿取代同一字義的自動題，不增加題數；對應的熟字僻義候選題設為不出題）、學測詞彙模擬 **40**。其中 145 題直接核准、33 題依 Howard 最終審查修訂後核准。
- spring up（E00736）的 R115-0116-X2、R115-0208-X2 **維持停用**，不刪除、不合併、不重新產生 ID；這兩個「彈簧」字義在其他 10 種題型的 20 題也一併停用（不得透過其他題型出題）。
- 33 題依 Howard 最終審查修正（修訂稿 20、模擬題 13，只改 changedFields），原檔保存在 `docs/review/phase8.2.1/final-review-patch.json`；正式題庫仍由 `tools/build_quiz_bank.mjs` 產生。
- 審查決定寫在 `data/quiz/review-overrides.json`（備註註明 Howard Chang 已確認）；核准清單在 `docs/review/phase8.2.1/`。

### 題目品質（題庫層）
- Phase 8.2 複核表 21 題：15 題換誘答、3 題修正題庫例句（contradict、flush、indigenous）、4 題停用（captivating、perfect、prominent 克漏字；eligibly 例句）、relevantly 維持。
- spectacle「眼鏡」5 種題型改用 spectacles；4 個中文只是文法說明的字義不再當任何題目的選項（34 題 → 0）；「(非此題關係詞)」「(拼字辨析)」不顯示在題目中；配對題停用 3 個字義；聽音拼字停用 2 題。
- `quality-fixes.json` 新增 `glossFixes`、`targetFixes`、`noteOnlySenses`，`exampleFixes` 可同步修改中文、`acceptAnswers` 可加說明；解析的空括號「（）」移除。

### 修正與調整
- 聽音拼字寫成同音異義字（如 stationary／stationery）時，判錯並標示「同音異義字」說明；英式拼法 draught、enquiry 判為正確。
- 錯題重測、弱點測驗、學習計畫與單字本的測驗只出指定字義：學測模擬題與本機教師題原本以整個範圍篩選，模擬題開放後會混入指定以外的題目，已修正（`js/quiz/builder.js`）。
- 學習分析「熟字僻義」統計原本只從待審清單找已通過的題目，已發布核准的 75 題不會列入，畫面會顯示「暫不提供熟字僻義統計」；改為一併採用已發布的核准（`js/views/analytics.js`）。
- 「版本更新紀錄」不重複出現開發者姓名（同一畫面署名只出現一次）。
- 同一字義或同一例句不能在同一次測驗重複；實際題數比預估少時，開始測驗會提示「本次實際出 N 題」，不會補題。熟字僻義 75 題共 60 組，一次最多 60 題。
- 審查修訂題顯示「本題為依字庫例句修訂、經教師審查的練習題，不是學測原題」；學測專區顯示已核准與改列題數。
- **品牌名稱**：中文名稱統一為「學測英文字彙學習平台」（頁面標題、Open Graph、PWA 說明、關於本站、README、學生指南）；電腦版側邊欄改為中文粗體在上、英文 GSAT Vocabulary Lab 較小在下，各自一行。英文名稱、署名三行、PWA 識別不變。

### 測試
- 新增 `tests/unit-phase8-2-1.mjs`（L01～L25）、`tests/e2e-phase8-2-1.js`（Y01～Y10）。
- 依本階段更新的舊測試（改為依已發布的審查決定判斷，不再假設全部待審）：`unit-phase5.mjs` Q03、Q06、Q17、Q24，`unit-phase7.mjs` U25，`unit-phase8.mjs` U816、U819，`unit-phase8-2.mjs` K03、K07、K09，`e2e-phase5.js` Z04、Z18、Z21（偶發失敗：配對題一題含 4 個字義），`e2e-phase6.js` S25，`e2e-phase8.js` V12，`e2e-phase8-1.js` W09，`e2e-phase7.js` A26，`e2e-phase4.js` R23（版本號允許三段），`e2e-phase8-2.js` X03（等錯題本展開），`e2e-phase2.js`、`e2e-phase2-1.js`（品牌名稱）。

## [Phase 8.2] — 2026-12-12　正式發布前最後修正（feature/phase-8.2-final-release）｜網站版本 v8.2.0（Beta）

只做必要修改，不新增功能。字庫（868 詞條／2,616 字義）、原始 111～115 HTML、所有 questionId／entryId／senseId、IndexedDB 版本（1）、localStorage 鍵名與學生紀錄都沒有改變；
熟字僻義 140 題與學測模擬 40 題仍是待審，不會出題。Howard 對 Phase 8.1 八項待確認的決定見 `docs/phase8.2-notes.md` 第 1 節。

### 題目品質（只在題庫層修正，不改字庫）
- 新增 `data/quiz/quality-fixes.json`，由 `tools/build_quiz_bank.mjs` 建置題庫時套用；任一修正沒有被用到、或被排除的字仍出現在選項中，建置會失敗。
  - **更換誘答 94 題**（克漏字 83、中翻英 6、聽音辨義 4、英翻中 1）：人工逐題審閱 1,995 題已開放克漏字與相關題型，放進句中也可能成立的誘答改用其他選項。
    包含 Howard 指出的 retain（obtain、recall 不再當誘答）與 patent（slight、transparent 不再當誘答）。
  - **拼字題接受同義字 5 題**（deceased、hamper、steamy／sultry、overrule／override、bond）：首字母與字母數都符合提示、意思相同的字也算對。
  - **解析補充 5 題**：for which、to which、to whom、with which、with whom 題目說明口語的 why／where 不是本題答案。
  - **題庫例句修正 1 句**：opt for 例句 cloth that reflect … and are → reflects … is（填空題與介系詞題 2 題）；字庫保留原文。
  - **配對題相近字 35 組**（also／besides、dismiss／drop、transfer／transmit 等）：WordNet 同義詞掃描後人工確認，不會出現在同一組。修正前 15,000 組配對中有 8 組同時出現，修正後 0。
- `review-overrides.json` 新增 **33 題停用**（questionId 保留）：current、sling、commute、difficulty 的例句題，in that case 的填空題，以及中文字義只是文法說明的 for which（正式關係詞組）、gain worldwide recognition（較自然搭配）、redistributed（過去式／過去分詞）、redistributing（現在分詞／動名詞）的字義題。同一字義的其他題型照常出題。

### 修正
- **例句填空多字答案的提示原本顯示 null**（`js/quiz/qview.js`）：改為「共 N 個字，每個字的第一個字母依序是 f、w（3＋5 個字母）」；「介系詞＋關係代名詞」題目另外註明要填正式關係詞組。
- **同一次測驗不再出現相同的例句題幹**（`js/quiz/builder.js` `stemKey`）：同一個例句（或同一題目文字）只出一次；熟字僻義 140 題日後開放時，8 組相同題幹也只會出現其中一題（140 題最多出 128 題）。

### 調整
- 共用電腦提醒改為 Howard 指定文字：「建議使用自己的手機、平板或個人電腦累積學習紀錄。學校共用電腦上的同一個瀏覽器設定檔可能會共用學習紀錄，因此建議只用來臨時查詢單字。」
  （設定頁「資料與隱私」、`docs/STUDENT-GUIDE.md`、`docs/STUDENT-GUIDE-LINE.md`），不再建議在共用電腦上清除紀錄；7 天備份提醒、網頁與 App 資料可能獨立、沒有自動跨裝置同步的說明保留。

### 驗證（沒有改程式）
- 選項打亂：題庫檔把正解放在第一個是內部格式；學生作答時每題重新排列，正解在 A～D 平均分布，判分、成績頁、歷史測驗與錯題本都使用當時的實際選項順序（`tests/unit-phase8-2.mjs` K08、`tests/e2e-phase8-2.js` X01～X04）。

### 文件與工具
- `docs/phase8.2-notes.md`、`docs/reports/phase8.2-test-report.md`；`docs/review/phase8.2/`（修改前後對照、停用題目、配對組卷樣本 200 組、配對相近字；Excel／CSV／JSON）。
- `tools/export_matching_samples.mjs`：以學生端相同的出題程式匯出配對組卷樣本。
- 測試：新增 `tests/unit-phase8-2.mjs`（K01～K12）、`tests/e2e-phase8-2.js`（X01～X07）；舊測試依題庫修正更新：`unit-phase5.mjs` Q06、Q24，`unit-phase7.mjs` U25，`unit-phase8.mjs` U816、U819，`e2e-phase6.js` S25（改為只要求待審題庫不變、沒有任何批准決定），`e2e-phase8-1.js` W17（不寫死版本）。

## [Phase 8.1] — 2026-12-12　全高三正式發布前的品質與穩定性強化（feature/phase-8.1-release-readiness）｜網站版本 v8.1.0（Beta）

不新增學習功能；字庫（868 詞條／2,616 字義）、所有 ID、題庫、原始 111～115 HTML、IndexedDB 版本（1）與 localStorage 鍵名都沒有改變。

### 修正
- **匯入：安全備份失敗時不再繼續匯入**（`js/backup.js`）。匯入前的安全備份必須寫入成功；失敗時顯示「已取消匯入」，紀錄不變。沒有 IndexedDB 時改為詢問（先匯出／取消／仍要匯入）。
- **匯入：熟悉度寫入失敗不再被吞掉**（`js/store.js` `applyImport`）。先寫 IndexedDB，成功才更新記憶體與 localStorage 快照；失敗時提示「部分資料沒有成功匯入」，可還原到匯入前。`idbWrite` 建立交易時同步拋錯也會中止交易。
- **匯入：空白備份不能完整覆蓋既有紀錄**；覆蓋前顯示「這台裝置目前已學習 N 個字義；備份檔中已學習 M 個字義」，檔案較少時建議改用合併。
- **學習報告 CSV 防公式注入**（`js/analytics/report.js`）：改用共用的 `tools/csv.js`，計畫名稱以 `=` 等開頭時加上單引號。
- **Service Worker 第一次開啟不再重複下載**（`sw.js`）：先以 `cache:'no-cache'`（ETag 304）取得，雜湊不符才 `reload`。第一次開啟傳輸量 2.38 MB → 1.28 MB（gzip，本機模擬）。
- 一般學習時寫入失敗（例如儲存空間不足）會出現一次明確提示，建議立即匯出備份（`js/app.js`）。

### 新增
- 首次使用匯入入口：空白裝置的首頁顯示「如果妳之前已經使用過 GSAT Vocabulary Lab，可以匯入原本的學習紀錄，繼續先前的學習進度。」；從主畫面開啟時說明 iPhone／iPad 的 App 與 Safari 儲存空間不同、沒有自動跨裝置同步。按「我是第一次使用」後不再出現。
- 「離線與 App」加入「安裝前請先備份」與匯出按鈕。
- 備份提醒改為預設每 7 天（可改 14／30 天或關閉，`backupMeta.remindDays`）；首頁提醒可直接「立即備份」。
- 「資料與隱私」新增共用電腦提醒、iPhone Safari 7 天未開啟可能被清除的提醒、建議固定使用同一學習環境（說明 10 點 → 12 點）。

### 文件與工具
- `docs/reports/phase8.1-audit-report.md`（AUD-01～10）、`phase8.1-scale-and-performance.md`（300～2,000 人流量評估）、`phase8.1-data-safety.md`、`phase8.1-learning-rules.md`、`phase8.1-device-verification.md`、`phase8.1-test-report.md`、`docs/phase8.1-notes.md`。
- 學生指南改寫為 14 項（修正「已熟練只能手動標記」的錯誤描述），新增 LINE 精簡版。
- `docs/review/phase8.1/`：待審 180 題（140 熟字僻義＋40 學測模擬）、11 種已開放題型各 12 題抽樣、16 個字庫 warning（Excel／CSV／JSON）；`tools/export_review.mjs`、`tools/export_review_xlsx.py`。
- 測試：新增 `tests/e2e-phase8-1.js`（W01～W18）、`tests/measure-phase8-1.js`；`e2e-phase4.js` R23、`e2e-phase8.js`（V22、V25、V29～V32）、`unit-phase8.mjs` U809 改為不寫死 v8.0.0。

## [Phase 8] — 2026-12-11　進階功能、PWA 與介面優化（feature/phase-8-advanced-pwa）｜網站版本 v8.0.0（Beta）

### 新增
- **首頁學習功能收合**（原 Phase 7.1）：一個按鈕「展開學習功能／收合學習功能」一次收合「接續上次瀏覽」到「單字卡練習」之間的所有卡片；收合時整組隱藏、學習統計直接上移。
  網站標題、標語、首次／最近學習時間、字庫按鈕、學習統計、熟悉度分布、各年度進度、學習分析摘要、導覽與署名一直顯示。
  新使用者手機（寬度 < 768px）預設收合、電腦預設展開，之後記住上次狀態（`settings.homeTools`，也可在「個人設定 → 外觀」選擇依裝置／展開／收合）；
  `aria-expanded`、`aria-controls`、鍵盤 Enter／Space；收合時若有進行中的練習會顯示小圓點提示；簡單淡入動畫，減少動態效果時不播放。
- **我的單字本**（`#/my`）：10 個智慧單字本（收藏、錯題、不熟悉、模糊印象、反覆遺忘、已熟練、歷屆高頻、多義字加強、考前必背、今日待複習）；
  自訂單字本建立、編輯、複製、封存、刪除、搜尋；字庫「整理」視窗與批次「加入單字本」「從此單字本移除」；「存成單字本」把搜尋／篩選結果存起來；
  每個單字本可直接單字卡、智慧複習、自我測驗、錯題加強、學習計畫、朗讀、列印、CSV、JSON。單字卡、測驗的出題範圍與學習計畫精靈新增「我的單字本」（取代原本停用的「自訂單字本（尚未推出）」）。
- **個人筆記**：個人筆記、記憶口訣、自訂中文解釋、老師上課補充、容易混淆的單字、個人搭配詞整理、錯誤原因及學習心得，以及最多 5 組自訂英文例句與中文翻譯；
  可寫在詞條或字義；顯示在字庫、單字卡背面、智慧複習答案與單字本（標示「個人內容・非字庫資料」），自我測驗作答前不顯示；可關閉顯示。
- **標籤**：10 個預設標籤＋自訂標籤（名稱、顏色）；詞條或字義；批次加上／移除；字庫「我的標籤」交叉篩選（任一／全部）；刪除標籤不影響任何紀錄，預設標籤可恢復。
- **學測專區**（`#/gsat`）：高頻字（區分出現年度數與出現次數，只統計 111～115，可依年度數、熟悉度篩選並直接練習）、多義字／多詞性（原題已學但延伸字義未掌握）、
  熟字僻義（已審查 0 題，140 題與模擬題 40 題維持待審、不出題）、衍生字與搭配詞（只建立可擴充結構，不杜撰資料）、大考中心級別（只提供正式字彙表比對工具，不推測級別）。
- **學習工具**（`#/tools`）：
  - 列印講義：10 種版型（完整字彙表、精簡字彙表、英翻中、中翻英、拼字、例句填空、多義字整理、錯題整理、考前複習、教師版答案），A4 版面、預覽、範圍與年度／大題／詞性／熟悉度篩選、顯示欄位、每頁數量、字體、單雙欄、順序、標題；練習版解答另起一頁；瀏覽器「另存為 PDF」。
  - 自動朗讀：英文（可重複）→ 思考 → 顯示中文 → 朗讀中文（選用）→ 例句（選用）→ 間隔；上一個、下一個、播放、暫停、停止、循環；離開頁面自動停止。
  - 匯出：完整字庫、個人紀錄、錯題、筆記、學習統計 CSV（UTF-8 BOM、CRLF、跳脫、防公式注入），完整備份、範圍 JSON、學習報告。
- **語音設定**：美式／英式、語音、速度、音高、音量、重複次數、自動朗讀內容與間隔，單字卡、智慧複習、朗讀共用。
- **顯示**：減少動態效果（跟隨系統／減少／一般）、首頁學習功能預設狀態、個人筆記顯示開關；「重設顯示設定」不影響學習紀錄。
- **PWA**：`manifest.webmanifest`（GSAT Vocabulary Lab／GSAT Lab、standalone、192／512 與 maskable 圖示、apple-touch-icon）；`sw.js` 只作用於 lab/、版本化快取、安裝時逐檔 SHA-256 驗證、失敗就保留目前版本；
  離線可用字庫、單字卡、複習、單字本、已下載題型的測驗、計畫、分析；測驗題庫可選擇一次下載；離線／恢復連線提示。
  更新提示「新版網站已準備完成，妳可以在完成目前的學習後更新。」（立即更新／稍後更新／版本／查看更新內容），練習中縮成小標籤、不強制重新整理，更新前儲存進度，防止重新載入循環。
  開機監控：15 秒沒有完成載入時顯示「重新載入／修復離線檔案」；修復只移除本網站的快取與 Service Worker。安裝說明分 iPhone／iPad、Android、電腦，不放假的安裝按鈕。
- **資料與隱私**（個人設定）：10 點說明、本機資料概況、最近備份時間、匯出／匯入（預覽、合併／完整覆蓋／取消）、匯入前自動安全備份與一鍵還原、14 天未備份的溫和提醒（可延後 7 天）、
  申請持久儲存、重設顯示設定、清除紀錄（兩次確認，一併清除單字本／筆記／標籤與安全備份）。
- **新手指南**：11 個主題，首頁卡片形式（不擋住畫面），可跳過、可在設定重新開啟。
- **意見回饋**：只在 `SITE.feedbackUrl` 設定 Google 表單網址時顯示連結（目前未設定，顯示「尚未開放」）；診斷資訊需自行按下才產生，只含版本、瀏覽器類型與紀錄筆數。
- **關於與更新紀錄**：Beta 標示；版本單一來源 `js/site.js`；更新紀錄 `data/changelog.json`。

### 變更
- 備份 `formatVersion` 5 → **6**：新增 `app`、`mine`（單字本、筆記、標籤）、`prefs`（語音）、`flashcardSession`（未完成的單字卡）、`integrity`（SHA-256）；可匯入 v1～v6，拒絕 v7 以上。
- 首頁「學習分析」摘要卡片移到「學習統計」下方（收合學習功能時仍然顯示）。
- 導覽新增「學測專區」「學習工具」（電腦側邊欄與手機「更多」共 11 項；手機底部導覽不變）。
- 字庫新增「整理」按鈕、批次「加入單字本／加上標籤／移除標籤」、「存成單字本」、「我的標籤」篩選。
- 錯題本改為 5 個分頁；學習分析匯出入口移到學習工具也可開啟。

### 資料安全
- IndexedDB 仍為 v1（`wordLists` 物件倉庫 Phase 2 已建立）；沒有任何資料遷移。新使用者在建立單字本、筆記或標籤前不寫入新的儲存鍵。
- 字庫、題庫、111～115 原始 HTML 未修改（U819、V09 以 SHA-256 驗證）；待審題 140＋40 題維持待審。
- 不收集任何個人資料；沒有廣告、追蹤或第三方程式；所有匯出、下載、列印都由學生按下按鈕才發生。

### 文件與測試
- 新增 `docs/PWA.md`、`docs/BACKUP-FORMAT.md`、`docs/MY-VOCAB-GUIDE.md`、`docs/EXTENSION-DATA.md`、`docs/STUDENT-GUIDE.md`、`docs/phase8-notes.md`、`docs/reports/phase8-test-report.md`、`docs/RELEASE-CHECKLIST.md`；`docs/STORAGE.md` 第 10 節、`docs/DATA-STRUCTURE.md` 第 13 節。
- 測試：`tests/unit-phase8.mjs`（20 項）、`tests/e2e-phase8.js`（39 項：首頁收合、單字本、筆記、標籤、學測專區、列印、朗讀、匯出、備份、隱私、指南、PWA 安裝／離線／完全離線實際作答／更新／更新失敗／修復、v7 → v8 實際升級、兩個獨立使用者、手機寬度、無障礙；截圖與 A4 樣張）。
- Phase 2～7 舊測試依 Phase 8 更新預期值：導覽 11 項、備份 v6、關於本站 Beta 位置、手機首頁預設收合。

## [Phase 7] — 2026-12-11　個人學習分析（feature/phase-7-learning-analytics）｜網站版本 v7.0.0

### 新增
- **學習分析**（`#/analytics`，導覽「學習分析」由「開發中」改為可用；手機在「更多」）：總覽、熟悉度、年度與大題、多義字、學習趨勢、測驗表現、智慧複習、弱點診斷、學習計畫、學習報告 10 個分頁；
  網址 `#/analytics?tab=<分頁>[&day=YYYY-MM-DD]` 可直接開啟，分頁可用方向鍵切換。
- **時間範圍**：今天、最近 7／14／30／90 天、本週（星期一起）、本月、全部紀錄、自訂日期（起訖顛倒自動對調、不超過今天）；全部依臺灣時間（Asia/Taipei）分日。
  **交叉篩選**（抽屜）：年度、大題、詞性、原題／延伸字義、學習計畫、測驗題型；篩選以標籤顯示、可逐一移除；設定保存在 `gsatVocabLab.analytics.settings.v1`。
  每個區塊標示「目前狀態」或「期間活動」，避免把熟悉度與期間活動混在一起。
- **總覽**：唯一詞條／個別字義、已學習／已熟練、整體／原題／延伸掌握率、錯題改善率、學習計畫完成率、有效學習時間、學習天數、新學字義、單字卡、智慧複習、測驗題數與正確率、學習事件；附「統計定義與分母」。
- **熟悉度**：環形圖與堆疊橫條（原題／延伸、詞條、年度、大題、詞性），點分類 → 在字庫查看／用單字卡練習／測驗；熟悉度變化依每日熟悉度快照，之前沒有紀錄的日子標示資料不足，不推算。
- **年度與大題**：111～115 各年度、六大題、詞性的詞條、字義、已學習、已熟練、尚未掌握、原題／延伸掌握率、測驗正確率、最常答錯；跨年度比較圖。不提供大考中心 Level 1～6（字庫沒有可靠資料，不推測）。
- **多義字**：多義字、多詞性字掌握情形；部分字義已熟悉但其他仍弱；原題熟練但延伸未掌握；多義字題答錯；歷屆重複出現但尚未掌握；一鍵建立多義字練習清單（存為測驗複習清單）。
  熟字僻義只採用已通過教師審查的題目；目前 140 題待審，只顯示待審數量，不把延伸字義當成熟字僻義。
- **學習趨勢**：日／週／月（自動或手動）的新學字義、評價、作答、正確率（少於 5 筆不畫）、有效學習時間、熟悉度升降、新增錯題與重測改善。
  **熱力圖**：30／90 天、半年、一年，指標可切換（學習時間、學習事件、新學字義、智慧複習、測驗題數）；點格子或用日期選擇器查看當天紀錄；沒有紀錄的日子標示「休息日」。
- **測驗表現**：依題型、年度、大題、詞性、原題／延伸的正確率（附 n，少於 10 筆標示僅供參考）、最近 20 份測驗分數趨勢、平均作答時間、答錯與未作答比例、最常答錯 20 個字義、錯誤原因（自動判斷與學生自選分開）、錯題重測改善。
- **智慧複習**：已排程、今天到期、已逾期、未來 7／14／30 天、Again／Hard／Good／Easy 分布（考前加練另計）、回想成功率、反覆遺忘、複習間隔／記憶穩定度／預估記憶保持率分布（FSRS 預測，標示不是保證）。
- **弱點診斷**（`js/analytics/diagnose.js`）：最近反覆答錯、熟悉度高但測驗偏低、曾熟練但近期再次遺忘、歷屆高頻但尚未掌握（已學習 20 個字義後才判斷）、多義字弱勢字義、樣本足夠但較弱的詞性及題型、長時間未複習；
  每項顯示規則全文與字義清單，可直接弱點測驗、單字卡練習、智慧複習練習或建立加強計畫（先存成複習清單，再開啟學習計畫精靈）。
- **學習計畫分析**：第一輪完成率與真正已熟練分開、每日任務完成率、預計與實際進度、休息日／暫停日、預計完成日、計畫前後成果比較、計畫範圍內待加強字義、調整紀錄；多個計畫重疊的字義不重複計算。
- **個人化建議**（`js/analytics/advice.js`）：9 條固定規則，最多顯示 4 條，語氣溫和、不使用「失敗、落後」等字眼，附動作按鈕與「建議是怎麼產生的？」說明；不使用任何 AI API。
- **學習報告**（`js/analytics/report.js`）：選擇期間、篩選與 8 個內容區塊、選填標題；A4 列印版（瀏覽器另存 PDF）、CSV（UTF-8 BOM）、JSON。不需要也不會填入姓名、班級；只在學生按下按鈕時於本機產生，不會傳送給開發者或第三方。
- **首頁摘要**：學習總覽新增「學習分析」卡片（整體／原題掌握率、待加強字義、一則建議）；首頁的熟悉度規則說明改為可收合，讓手機首頁不會太長。
- **自製圖表**（`js/analytics/charts.js`）：環形圖、堆疊橫條、長條圖、折線圖、熱力圖；整齊刻度、2px 間隔、圓角資料端、滑鼠／觸控提示、每張圖都可展開表格；色盤經色覺辨識檢查（淺色與深色各自驗證）；無第三方程式庫、無 CDN。
- 文件：`docs/ANALYTICS-METRICS.md`（所有指標公式、分母、診斷與建議規則、圖表規格）、`docs/STORAGE.md` 第 9 節、`docs/DATA-STRUCTURE.md` 第 12 節、`docs/phase7-notes.md`、`docs/reports/phase7-test-report.md`。
- 測試：`tests/unit-phase7.mjs`（26 項）、`tests/e2e-phase7.js`（27 項＋給 Phase 6 舊版網址時的實際升級檢查 A22b＋截圖）、`tests/fixtures-phase7.js`（固定種子的測試紀錄產生器，網站不會載入）。

### 變更
- `js/views/home.js`：新增學習分析卡片；熟悉度規則區塊改為 `<details>` 可收合（預設收合）。
- `js/views/settings.js`：匯出時加入 `analytics`（每日熟悉度快照），匯入預覽顯示每日熟悉度天數與舊版檔案說明，清除所有紀錄時一併清除快照。
- `js/store.js`：匯出 `formatVersion` 升為 5、`app.phase` 7；可匯入 v1～v5。
- `js/views/quiz.js`：由學習計畫／學習分析帶入的測驗可指定題型（弱點診斷中較弱的題型）；沒有指定時行為不變。
- `js/views/planner.js`、`js/views/planner-wizard.js`：精靈可由 `#/planner?new=1&goal=weak&list=<清單 ID>` 帶入測驗複習清單作為範圍（學習分析「建立學習計畫」使用）；計畫仍需學生按下建立才儲存。
- `js/app.js`、`js/nav.js`、`index.html`：學習分析路由與樣式表 `css/analytics.css`；網站版本 v7.0.0（`js/site.js`）。
- 舊測試只更新因 Phase 7 改變的預期值：`e2e-phase2.js` T37（九項全部啟用）與截圖、`e2e-phase2-1.js` 原本借用開發中頁面的項目改用學習分析頁、備份 v5、
  `e2e-phase5.js`、`e2e-phase6.js`（備份 ≥ v4、學習分析可開啟、未知新版改用 v99 測試拒絕）、`unit-phase6.mjs` U23（備份版本 ≥ 4）。

### 資料遷移
- 沒有升級 IndexedDB 版本（仍為 v1），沒有新增資料表，沒有轉換或改寫任何既有紀錄。
- 新增 `meta` 鍵：`analyticsDay:<YYYY-MM-DD>`（每日熟悉度快照）、`analyticsOrder:<雜湊>`（快照的字義順序）、`analyticsMigration`（版本標記）；localStorage `gsatVocabLab.analytics.v1`（最近 30 天的備援）與 `gsatVocabLab.analytics.settings.v1`（分析頁設定）。
- 升級後第一次開啟時只記錄「今天」的熟悉度；Phase 7 之前沒有每日熟悉度，分析頁標示資料不足，不會回推或虛構。已過去的日子不會被覆寫。

### 未修改
- 原始 `111gsat.html`～`115gsat.html`、字庫 `lab/data/`（lexicon.json、題庫與所有 ID）、GitHub Pages 設定。
- Phase 5 待審的熟字僻義 140 題、學測模擬 40 題維持待審，未開放出題。
- 學習邏輯規範、FSRS 排程、測驗計分、學習計畫計算規則；Phase 6 待 Howard 確認的 4 項設計維持原狀。

## [Phase 6] — 2026-12-11　個人化學習計畫（feature/phase-6-study-planner）｜網站版本 v6.0.0

### 新增
- **學習計畫**（`#/planner`，導覽「學習計畫」由「開發中」改為可用；手機在「更多」）：今日任務、我的計畫、學習日曆、弱點推薦四個分頁，以及計畫詳情與完成報告。
- **建立精靈（5 步驟）**：目標 → 範圍 → 日期 → 每日學習量 → 預覽後確認建立；可「使用建議設定」快速建立。編輯既有計畫時直接開在預覽頁，可跳回任一步驟。
  - 8 種目標：準備學測、完成特定年度字庫、完成全部歷屆字庫、加強不熟悉的字義、加強多義字、加強個人錯題、複習收藏單字、自訂學習目標。
  - 範圍條件：年度、六大題、原題／延伸字義、單字／片語／多義字、歷屆高頻、熟悉度、收藏、個人錯題、反覆遺忘、測驗複習清單、目前字庫篩選結果、弱點推薦清單；
    即時顯示唯一詞條數、字義數、已完成與實際待學習數；可排除已熟練字義。範圍在建立時凍結成字義清單，熟悉度改變不會讓範圍縮小。
  - 日期：開始日、完成日、官方學測日期（附來源與更新日期）、考前總複習 0／3／5／7／10／14 天或自訂。
  - 每日學習量：輕量、一般、加強、學測衝刺、完全自訂；每天 5～60 分鐘或自訂；新字義、複習、測驗、錯題、原題／多義字／收藏上限；每週學習日、休息日、暫停期間。
  - 預覽：範圍、剩餘、有效學習日、每日建議量、預估複習量與時間、預計完成日、未來 4 週圖表（附表格檢視）與落後時的調整選項。
- **每日任務自動安排**（`js/planner/calc.js`）：每日新字義＝⌈剩餘 ÷ 剩餘有效學習日⌉，不超過上限、先保留到期複習的時間、單日最多比前一天多 25%＋3；
  到期複習負擔用與智慧複習相同的 FSRS 參數模擬（只讀不改；新學字義的後續複習量再乘 1.25 估計忘記與重學）；同一個字義一天只出現在一個任務。
  已過去日子的目標固定不變，今天的完成量即時更新。規則全文見 `docs/PLANNER-RULES.md`。
- **今日任務**：每項顯示預計量、已完成、剩餘、預估時間、進度條與開始／繼續；直接開啟單字卡、智慧複習或自我測驗並帶入這個任務的字義範圍。
  完成量只由實際評價或作答計算，開啟頁面、看答案、重複點擊不會增加。
- **進度落後與重新分配**：明確顯示「依目前步調預計完成日」與落後天數；提供提高每日新字義上限、增加每日學習時間、延後完成日、縮短考前總複習、只學原題字義、優先學原題字義等選項，
  每個選項開啟編輯預覽、學生確認後才儲存。進度調整可選「自動重新分配」（依剩餘字義與剩餘學習日每天重算）或「維持原計畫」（固定每日量）；
  兩者都只改未來的每日目標，不改 FSRS 排程、不刪除紀錄；不會自動縮小目標或把字義標為已熟練。
- **學習日曆**：週／月檢視；過去日子顯示實際完成（不可修改）、今天即時、未來為預估；可把未來日子設為休息日或暫停；休息日、暫停日不算缺席。
- **多重計畫**：建立、編輯、複製、暫停、恢復、封存、刪除、標記完成、重新開啟、設定主要計畫（上限 30 個）；同一個字義在多個計畫同步完成，全站統計不重複計算。
- **考前總複習**：最後 N 天停止新字義，依原題字義、高頻字、尚未熟練、曾答錯、反覆遺忘、易混淆多義字、收藏排序產生每日重點；不重設長期 FSRS 排程。
- **弱點推薦**：8 個清單（最近答錯、最常答錯、反覆遺忘、已熟練但近期表現下降、熟悉度與測驗表現不一致、尚未掌握的高頻字彙、原題字義弱項、延伸字義弱項）附判斷規則，可直接練習或建立加強計畫；
  沒有作答紀錄時只顯示依字庫判斷的高頻清單並說明原因。
- **完成報告**：期間、學習天數、有效學習時間、完成一輪字義、熟悉度變化、測驗正確率（與自評熟悉度分開呈現）、錯題改善、仍需加強的字義與建議；匯出 Markdown／JSON。
- **學習時間估計**：預設每題秒數，作答樣本足夠後逐步改用個人速度（每次作答最多計 120 秒，避免離開頁面的時間被算進去）。
- **網站內提醒**：計畫頁顯示今日任務、進度提醒與學測倒數，只在開啟網站時顯示；可「今天不再顯示」、在我的計畫關閉全部提醒，或在個別計畫關閉。
  靜態網站無法在關閉網頁後推播，因此不提供推播通知。
- **學習總覽卡片**：「妳的學習計畫」顯示主要計畫今天的任務與進度，沒有計畫時提供建立入口。
- **官方學測日期**（`js/planner/exam.js`）：116 學年度學測 2027-01-22～2027-01-24，來源為大考中心《116學年度考試簡章》，附網址與查核日期；沒有公告的年度不提供預設日期。
- 文件：`docs/PLANNER-RULES.md`（計算規則）、`docs/STORAGE.md` 第 8 節、`docs/DATA-STRUCTURE.md` 第 11 節、`docs/phase6-notes.md`、`docs/reports/phase6-test-report.md`。
- 測試：`tests/unit-phase6.mjs`（27 項）、`tests/e2e-phase6.js`（28 項＋給 Phase 5 舊版網址時的實際升級檢查 S28＋52 張截圖）。

### 變更
- `js/views/flashcards.js`、`js/views/review.js`、`js/srs/session.js`、`js/views/quiz.js`：可由學習計畫帶入字義範圍開始；智慧複習新增「計畫練習」（kind `plan`），
  對尚未到期的字義評價只記為練習（practice），不改變 FSRS 排程；測驗使用既有出題流程（mode `plan`）。單獨使用這些功能時行為不變。
- `js/views/home.js`：學習總覽新增學習計畫卡片（放在智慧複習卡片之前）。`js/views/settings.js`：匯出／匯入／清除一併處理學習計畫（匯入預覽顯示計畫數；檔案沒有計畫時保留目前的計畫）。
- 匯出檔 `formatVersion` 升為 4，新增 `planner`（計畫、每日紀錄、設定）；仍可匯入 v1～v3，v5 以上拒絕並說明。合併匯入時同一計畫保留版本較新者。
- `js/app.js`、`js/nav.js`、`index.html`：學習計畫路由、圖示（複製、封存）、樣式表 `css/planner.css`。網站版本 v6.0.0（`js/site.js`）。
- 舊測試只更新因 Phase 6 改變的預期值：`e2e-phase2.js` T24／T37 與截圖、`e2e-phase2-1.js` 開發中說明頁改用 `#/analytics`、備份 v4、
  `e2e-phase5.js` Z14／Z25（備份 v4）、`unit-phase5.mjs` Q23（備份版本 ≥ 3）。

### 資料遷移
- 沒有升級 IndexedDB 版本（仍為 v1）；計畫寫入 Phase 2 預留的 `studyPlans`，每日紀錄與設定存在 `meta`（`planDay:*`、`plannerSettings`、`plannerMigration`）。
- 沒有任何既有資料需要轉換；熟悉度、收藏、單字卡紀錄、FSRS 排程、測驗結果、錯題本、設定完全不受影響。計畫只讀取這些紀錄計算進度。
- 刪除計畫只刪除計畫本身與它的每日紀錄。

### 未修改
- 原始 `111gsat.html`～`115gsat.html`、字庫 `lab/data/`（lexicon.json、題庫與所有 ID）、GitHub Pages 設定。
- Phase 5 待審的熟字僻義 140 題、學測模擬 40 題維持待審，未開放出題。

## [Phase 5] — 2026-12-11　自我測驗與錯題本（feature/phase-5-quiz）｜網站版本 v5.0.0

### 新增
- **自我測驗**（`#/quiz`，導覽「自我測驗」由「開發中」改為可用；手機在「更多」）：開始測驗、弱點分析、測驗紀錄、教師題庫四個分頁。
- **16 種測驗模式**：13 種題型（英翻中、中翻英、英文拼字、例句克漏字、例句填空、聽音辨義、聽音拼字、詞性辨識、多義字辨識、熟字僻義、英中配對、
  搭配詞及介系詞、學測詞彙模擬）＋混合題型、個人錯題重測、個人弱點測驗。資料不足的題型標示可用範圍或暫不開放並說明原因：
  搭配詞（字庫搭配詞資料為空，只出介系詞題）、熟字僻義（140 題待教師審查）、學測模擬題（40 題待教師審查）、聽力題（裝置沒有英文語音時）。
- **測驗設定**：學測年度、大題、原題／延伸字義、單字／片語、多義字、多詞性、歷屆高頻、熟悉度、個人收藏、曾經答錯、今日到期、反覆遺忘、目前字庫篩選結果、
  我的收藏、測驗複習清單；題數 5～100／自訂 1～200；不限時、每題限時（10～60 秒）、整份限時（3～60 分鐘）；難度 B1／B2／C1 只出已審查的模擬題
  （自動題沒有可靠 CEFR 資料，標示「未分級」）；開始前顯示範圍字義數、可用題數、預估時間。
- **自動題庫**（`data/quiz/`，由 `tools/build_quiz_bank.mjs` 依字庫產生，可重現）：12 種自動題型共 16,023 題；每題有來源標示
  （依字庫字義產生／依字庫例句產生）、驗證結果與審查狀態；找不到三個合理誘答、答案會外洩、詞形無法判斷的字義會略過並記錄原因（`docs/reports/quiz-bank-report.md`）。
  例句一律原文挖空，不改寫；題庫不寫回字庫。
- **學測詞彙模擬題**：另行撰寫 40 題（B2 為主、20～25 字、四選項詞性與詞形一致），全部標示「待審」，教師審查通過後才會出題；標示為命題者預估難度，不是學測原題。
- **練習模式**（即時回饋、判斷依據、妳選的選項意思、字庫字義、例句翻譯、收藏、發音）與**考試模式**（交卷後公布、題號導覽、標記待檢查、交卷前提醒、
  作答中不顯示答案與解析）；暫停（題目隱藏、停止計時）、專注模式、快捷鍵（1～4／A～D、Enter、←→、F、P、Space、?、Esc）。
- **拼字判定**：去除多餘空白與句尾標點、彎引號；接受經確認的英美拼法（可關閉）；大小寫（可設定區分）；詞形錯誤、連字號錯誤、拼字錯誤分別說明並標示差異。
- **聽力**：Web Speech API，美式／英式、語音、語速、播放次數上限、自動播放；裝置沒有英文語音時聽力題型停用並說明。
- **結果與檢討**：總分、正確率、答對／答錯／未作答、作答時間；各題型／年度／大題／詞性／原題延伸正確率；本輪新增錯題、新增收藏、熟悉度變化；
  逐題檢討、完整試卷（可列印）、重新測驗、錯題重測、重做同份測驗、建立複習清單、返回學習總覽；有答錯時建議到智慧複習自評。
- **錯題本**（我的單字本 → 錯題本 `#/my?tab=errors`）：以字義為單位；11 類錯誤原因（可可靠判斷的自動標記，其他由學生選擇）、筆記、搜尋、篩選、排序、
  批次重測／標記已改善／收藏／隱藏；重測答對後可標記已改善，歷史保留。
- **弱點分析**：8 個清單附判斷規則，可針對全部弱點或單一清單出題。
- **測驗紀錄**：搜尋與篩選、查看、重做同份測驗（題目快照）、同範圍重新出題、刪除。
- **教師題庫工具**：題庫概況、人工審查（8 項審查清單、本機通過／不通過與備註）、匯入 JSON／CSV（逐列檢查）、匯出審查決定與題庫、格式與範本；
  只影響這台裝置，正式更新走 GitHub PR。
- **Phase 6 預留**：`notebook.js` 的 `dailyStats`（每日作答量、正確率、時間、重測數）與 `retestDue`（今日待重測錯題數）。
- 文件：`docs/QUIZ-GENERATION.md`、`docs/QUESTION-BANK.md`、`docs/STORAGE.md` 第 7 節、`docs/DATA-STRUCTURE.md` 第 10 節、`docs/phase5-notes.md`、
  `docs/reports/phase5-test-report.md`、`docs/reports/phase5-question-samples.md`、`docs/reports/quiz-bank-report.md`；範本 `data/quiz/templates/`。
- 工具：`tools/quiz_samples.mjs`（依題庫檔產生各題型樣本，固定種子可重現）。
- 測試：`tests/unit-phase5.mjs`（25 項）、`tests/e2e-phase5.js`（24 項＋給 Phase 4 舊版網址時的實際升級檢查 Z25＋48 張截圖）。

### 變更
- 測驗結果與熟悉度、FSRS 排程分開（遵守學習邏輯規範）：答對不升級、答錯不降級、不改排程（`SCHEDULE_FROM_QUIZ = false`）；
  已熟練字義答錯時由學生在成績頁自行決定是否調整（手動調整不改排程）。
- 匯出檔 `formatVersion` 升為 3，新增 `quiz`（測驗、作答紀錄、錯題筆記、複習清單、本機題庫、審查決定、未交卷測驗）與 `quizSettings`；仍可匯入 v1／v2。
- `js/srs/evidence.js`：測驗題型清單改由 `quiz/types.js` 提供（13 種）；`tests/unit-phase4.mjs` S24 相應更新。
- `js/views/home.js`：學習總覽新增「自我測驗／繼續未完成的測驗」卡片。`js/views/library.js`：我的單字本新增「收藏／錯題本」分頁。
- `js/views/settings.js`：學習紀錄區顯示測驗數；匯出／匯入／清除一併處理測驗資料；快捷鍵區列出測驗快捷鍵。
- `js/app.js`、`js/nav.js`、`index.html`：測驗與錯題本路由、圖示、樣式表。`js/flashcards/cloze.js`：匯出不規則動詞與複數對照表供題庫共用（單字卡行為不變）。
- 網站版本 v5.0.0（`js/site.js`）。
- 舊測試只更新因 Phase 5 改變的預期值：`e2e-phase2.js` T24／T37、`e2e-phase2-1.js` P02／P03／P07～P10／P17 與截圖、`e2e-phase3.js` F20、`e2e-phase4.js` R17／R23
  （自我測驗已啟用、開發中說明頁改用學習計畫、備份 v3、網站版本）。

### 資料遷移
- 沒有升級 IndexedDB 版本（仍為 v1）；測驗作答紀錄寫入 Phase 2 預留的 `quizResults`，測驗、筆記、清單等存在 `meta`。
  沒有任何既有資料需要轉換；熟悉度、收藏、單字卡紀錄、智慧複習排程、設定完全不受影響。

### 未修改
- 原始 `111gsat.html`～`115gsat.html`、字庫 `lab/data/`（lexicon.json 與所有 ID）、GitHub Pages 設定。

## [Phase 4] — 2026-12-10　智慧間隔複習（feature/phase-4-smart-review）｜網站版本 v4.0.0

### 新增
- **智慧複習**（`#/review`，導覽「智慧複習」由「開發中」改為可用；手機底部導覽第四格改為「複習」，個人設定仍在「更多」與側邊導覽）。
- **FSRS-6 排程**：採用開源套件 ts-fsrs 5.4.2（MIT），以本機檔案 `lab/vendor/ts-fsrs-5.4.2/` 隨網站部署，不連線 CDN、沒有後端；
  每個字義各自一張卡（原題與延伸字義互不影響）；固定參數 `gsat-fsrs6-default-r90-max365-v1`（記憶保留率 0.9、最長間隔 365 天、學習步驟 1／10 分鐘、重新學習 10 分鐘）。
- **四級評價**：Again｜忘記了、Hard｜有點困難、Good｜記得、Easy｜很熟悉；按鈕顯示實際計算的下次複習時間；預設先翻面才能評價；
  快捷鍵 1～4、Space／Enter、U、N、S、P、?、Esc；手機翻面後右滑 Good、左滑 Again；評價說明。
- **今日任務**：逾期與到期複習 → 重新學習 → 學習中 → 新字義；同層依逾期程度、FSRS 回想機率、原題字義、弱點、高頻字排序；
  避免同詞條相鄰；學習中的字義在同一輪稍後再出現（最多 2 次）；未完成的字義不會消失；超過上限可「今天再多複習 20 個」、可暫停新字義一天。
- **首頁儀表板**：今天剩餘、預估時間、每日目標、8 項統計、7 天到期條、最近紀錄、空狀態引導；學習總覽新增「今日智慧複習／繼續智慧複習」卡片。
- **14 個智慧清單**（含自訂範圍），從清單開始的複習是正式評價。
- **7／14／30 天預測圖**：已排定、逾期、額外（假設）、新字義（假設）、每日目標線；滑過顯示數值、可切換表格；明確標示為預測；淺色／深色各自配色。
- **考前衝刺**：範圍、天數（1～400）、每日分鐘、優先條件 → 重點清單與每日建議量；尚未到期且記得的評價為加練，不改長期排程；結束計畫不影響排程。
- **每日學習設定**：輕量 5／30、一般 15／50、加強 30／100、衝刺、自訂；每輪張數、每日分鐘、優先條件、年度與大題範圍、延伸字義、翻面與滑動選項；自動儲存。
- **進度與復原**：重新整理或關閉後可繼續；復原會一併還原作答紀錄、排程、熟悉度、遺忘次數與本輪統計；跳過（排程不變）、暫停、結束本輪；
  快速連按、按鈕與按鍵同時觸發只記錄一次；兩個分頁同時評價同一字義只記錄一次，另一分頁接手時原分頁停止操作。
- **完成報告**：字義數、詞條數、新字義、複習字義、各評價次數、跳過、有效學習時間、熟悉度變化、自評回想率（與測驗正確率分開）、下一次複習、
  重新練習忘記的字義、繼續今天剩下的任務。
- **紀錄**分頁：最近 100 筆智慧複習紀錄。字庫中已排程的字義顯示排程標籤（下次複習日期／今天複習／複習已逾期）。
- **個人設定**：作答紀錄分開顯示單字卡與智慧複習筆數、排程字義數、資料遷移狀態、智慧複習快捷鍵；「由作答紀錄重新建立複習排程」按鈕。
- **Phase 5 預留**：`js/srs/evidence.js` 定義測驗結果格式與驗證；Phase 4 測驗結果不影響熟悉度與排程。
- 文件：`docs/SRS-ALGORITHM.md`（演算法與規則）、`docs/STORAGE.md` 第 6 節、`docs/phase4-notes.md`、`docs/reports/phase4-test-report.md`、`vendor/ts-fsrs-5.4.2/README.md`。
- 測試：`tests/unit-phase4.mjs`（24 項）、`tests/e2e-phase4.js`（24 項，含從 Phase 3 網站實際升級、雙分頁、時間控制、截圖）。

### 變更
- 熟悉度連動（遵守學習邏輯規範）：Again → 不熟悉（已熟練也降級）；Hard → 模糊印象（大致熟悉維持、已熟練降為大致熟悉）；
  Good／Easy → 大致熟悉（已熟練維持）；大致熟悉只有在連續成功回想 3 次以上、記憶穩定度達 21 天且進入長期複習時才自動升為已熟練（Howard 確認）。
  「成功回想」只計算自評，正式測驗答對不計入；學生仍可隨時手動調整熟悉度，手動調整不改變排程。
- 作答紀錄 `reviewLogs` 新增智慧複習紀錄（`source: "srs"`、`v: 2`）；單字卡紀錄（`v: 1`）格式不變。
- 匯出檔 `formatVersion` 升為 2，新增 `srs` 區塊（演算法版本、每個字義排程、設定、未完成的本輪、衝刺計畫）；仍可匯入 v1 備份。
  匯入時以 `logId` 合併後由作答紀錄重建排程，重複匯入不會累加。
- 手機底部導覽：總覽、字庫、單字卡、複習、單字本、更多（「設定」改由「更多」與側邊導覽進入；Howard 確認）。
- 網站版本 v4.0.0（`js/site.js`）。

### 資料遷移
- 沒有升級 IndexedDB 版本（仍為 v1）；排程寫入 Phase 2 預留的 `reviewStates`。
- 遷移 v1：由 Phase 3 單字卡紀錄建立起始排程，只轉換可靠紀錄（看過答案的「不會」→ Again、「會」→ Good；「不確定」「已熟練」、未翻面、拼錯、同一輪重複不轉換）；
  寫入前備份、單一交易、寫入後驗證、失敗自動還原；不修改任何原始紀錄；可重複執行且結果相同。

### 未修改
- 原始 `111gsat.html`～`115gsat.html`、字庫 `lab/data/`（868 詞條、2,616 字義、所有 ID）、GitHub Pages 設定。

## [Phase 3] — 2026-12-10　互動單字卡（feature/phase-3-flashcards）｜網站版本 v3.0.0

### 新增
- **單字卡**（`#/flashcards`，導覽「單字卡」由「開發中」改為可用；手機底部導覽加入「單字卡」）。
- 學習範圍設定：歷屆學測字庫（全部）／目前字庫篩選結果／我的收藏；年度、六大題多選；原題／延伸／全部字義；
  熟悉度（依個別字義）；收藏單字、多義字（3 個以上字義）、多詞性、歷屆重複；一張卡一個字義或一個詞條；
  每輪 10／20／30／50／100／全部張；隨機、原始順序或字母順序。開始前即時顯示符合的詞條數、字義數、可製成卡片數與本輪卡片數。
  歷屆學測字庫與我的單字本工具列新增「單字卡」按鈕，直接以目前的搜尋與篩選結果開始。
- 8 種模式：英翻中、中翻英（遮住題目中出現的英文答案）、原題字義（只評價原題字義，其他字義展開後僅供查看）、多重字義（分別評價每個字義）、例句挖空、聽音辨義、聽音拼字、混合模式。
  例句挖空支援規則與不規則詞形變化、片語、one's／oneself 代換；無法可靠挖空的 123 個例句自動略過，不產生錯誤例句。
- 互動：點擊翻面（3D 翻轉）、左滑不會／右滑會／上滑不確定（Pointer Events，滑鼠與觸控共用，拖曳時即時顯示方向提示，距離不足自動彈回）、
  三個評價按鈕、上一張、跳過、復原、標記已熟練、重新開始、收藏、進度條、剩餘卡數、專注模式、全螢幕（不支援時改用專注模式）、降低動態效果。
- 快捷鍵：Space、←、→、↑、U、S、P、Esc、?；輸入文字、操作其他控制項或開啟對話框／設定面板時不觸發；快捷鍵說明視窗。
- 英文發音：Web Speech API（不使用任何付費語音服務）；單字與例句、美式／英式（依裝置語音）、指定語音、速度、重複次數、自動朗讀、
  切換卡片自動停止；不支援語音的瀏覽器會停用聽力模式並清楚說明。
- 個人顯示設定（自動儲存）：正面詞性與來源、背面詞性／英文例句／中文翻譯／學測來源／延伸字義、自動翻卡與間隔、卡片字體、淺色／深色、降低動態效果。
- 熟悉度連動：不會→不熟悉、不確定→模糊印象、會→大致熟悉；已熟練答「會」維持已熟練、答「不會」／「不確定」降級；
  一次「會」不會升為已熟練（已熟練只能手動標記）；只更新被評價的字義；字庫、我的單字本與學習總覽即時同步。
- **學習邏輯規範**（Howard 已確認，Phase 4 智慧間隔複習與 Phase 5 測驗系統必須遵守）：寫入 README〈學習邏輯規範〉與 `docs/STORAGE.md` 第 5 節。
- 作答紀錄（`reviewLogs`，Phase 4 智慧複習的原始資料）：每次正式評價逐字義記錄詞條 ID、字義 ID、模式、評價、前後熟悉度、時間、
  是否翻面、作答時間、聽音拼字的輸入；翻卡、跳過、瀏覽不寫入。主觀熟悉度、作答紀錄、未來複習排程分開保存。
- 練習進度自動儲存（localStorage＋IndexedDB 備份）：範圍、順序、位置、各卡評價、開始與最近操作時間、本輪學習時間；
  重新整理或關閉後可繼續、重新開始或放棄本輪；學習總覽顯示「繼續單字卡練習」。
- 復原：評價、跳過、收藏、標記已熟練都可復原（按鈕、U、Ctrl／⌘＋Z），熟悉度與作答紀錄一併還原；快速連按與連點只計算一次。
- 完成報告：卡片數、已完成、會／不確定／不會／跳過、學習時間、熟悉度變化（前後分布）、本輪新增收藏；重新練習全部、只練不會、只練不確定、
  混合練習不會及不確定、練習跳過的卡片、完整單字清單、返回總覽、建立下一輪。
- 測試：`lab/tests/unit-phase3.mjs`（16 項，純 Node.js）、`lab/tests/e2e-phase3.js`（31 項＋電腦／手機／深色截圖）。
- 文件：`docs/phase3-notes.md`、`docs/reports/phase3-test-report.md`；`docs/STORAGE.md` 新增第 5 節（評價規則、作答紀錄、練習進度、單字卡設定）。

### 變更
- `js/store.js`：新增 `applyChange`／`restore`（單字卡專用的寫入與復原，與全站復原堆疊分開）與 `getDB`；匯出檔 `app.phase` 改為 3。
- `js/views/settings.js`：學習紀錄區顯示作答紀錄筆數與單字卡進度；匯出／匯入／清除一併處理作答紀錄、單字卡設定與練習進度；快捷鍵區列出單字卡快捷鍵。
- `js/app.js`：Ctrl／⌘＋Z 在單字卡頁改為復原單字卡操作；有對話框開啟時不處理。
- `js/views/home.js`：學習總覽新增「開始／繼續單字卡」卡片。
- `js/nav.js`、`index.html`、`css/app.css`：單字卡路由與圖示、底部導覽改為 6 欄。
- `js/site.js`：版本 3.0.0、Phase 3；`js/data.js`：匯出 `buildData` 供單元測試使用（網站行為不變）。
- `tests/e2e-phase2.js`（T37、T40）、`tests/e2e-phase2-1.js`（P02）：單字卡已啟用、底部導覽 6 項，相應更新預期值。

### 未變更
- IndexedDB `gsat-vocabulary-lab` 維持版本 1，既有資料表與紀錄格式不變（只開始使用 Phase 2 預留的 `reviewLogs` 與 `meta`）；
  匯出格式維持 `formatVersion 1`（新增欄位皆可省略），Phase 2／2.1 的紀錄與備份檔可直接使用，不需遷移。
- `lab/data/`、`lab/tools/`、`111gsat.html`～`115gsat.html`、repo 根目錄、GitHub Pages 設定皆未修改；868 詞條、2,616 字義與所有 ID 不變。

## [Phase 2.1] — 2026-12-10　介面文字與品牌識別（feature/phase-2.1-branding）｜網站版本 v2.1.0

### 變更
- 介面第二人稱統一為「妳」：學習總覽歡迎訊息、接續上次瀏覽提示、我的單字本說明、開發中區塊說明，共 4 處
  （`js/views/home.js`、`js/views/library.js`、`js/app.js`）。全站介面原始碼已無「你」「您」。
  字庫、例句與翻譯完全未修改（`lexicon.json` 中原有的 169 處「你」原樣保留，8 個字庫檔雜湊與 manifest 相符）。
- 個人設定：原「字庫資訊」區塊整併為新的「關於本站」，內容與原始年度網站連結全部保留。
- 版面：主內容與新的全站頁尾改為上下排列，短頁面頁尾貼齊視窗底部；手機版底部導覽列的保留空間由主內容移到頁尾（畫面不被遮住）。

### 新增
- 開發者署名「Designed & Developed by Howard Chang／Kaohsiung Girls' Senior High School／Every word brings you one step closer.」：
  - 首頁「學習總覽」標題下方的標語；
  - 側邊導覽列底部（電腦版）、手機「更多」選單底部，點擊開啟「關於本站」；
  - 全站頁尾（標語、署名、網站版本、「關於本站」連結），依頁面與螢幕寬度調整，同一畫面中每行只出現一次。
- 個人設定「關於本站」（`#/settings?section=about`）：開發者姓名、學校名稱、網站簡介、目前版本、更新日期、字庫資訊、原始年度網站。
- `lab/js/site.js`：網站名稱、版本、簡介與署名的唯一來源。
- Metadata：`<meta name="author" content="Howard Chang">`、`application-name`、Open Graph（網站名稱、標題、說明、語系）。
- `lab/tests/check-ui-text.mjs`（介面用字與署名檢查，只需 Node.js）、`lab/tests/e2e-phase2-1.js`（18 項，含 Phase 2 → 2.1 升級保留紀錄）。
- 文件：README「介面文字與品牌識別規範」（未來所有階段延續）、`docs/phase2.1-notes.md`、`docs/reports/phase2.1-test-report.md`。

### 未變更
- 學習紀錄資料結構、IndexedDB `gsat-vocabulary-lab`（v1）、localStorage `gsatVocabLab.*`、匯出格式 `formatVersion 1` 皆未變更，
  既有學習紀錄升級後完整保留（P17 測試）。
- `lab/data/`、`lab/tools/`、`111gsat.html`～`115gsat.html`、GitHub Pages 設定皆未修改。Phase 1 驗證 12/12、Phase 2 測試 43/43 仍全部通過。

## [Phase 2] — 2026-12-10　網站核心平台（feature/phase-2-core-platform）

### 新增
- 網站 `lab/index.html`、`lab/css/app.css`、`lab/js/`、`lab/assets/favicon.svg`：GSAT Vocabulary Lab（學測英文字彙個人化學習平台），免登入、無後端。
- 九大區塊導覽：學習總覽、歷屆學測字庫、單字卡、智慧複習、自我測驗、學習計畫、我的單字本、學習分析、個人設定；
  未完成的 5 個區塊標示「開發中」，只顯示說明頁，沒有假功能或假數據。電腦版側邊欄、平板圖示側欄、手機底部導覽＋「更多」選單。
- 學習總覽：全部詞條／字義、已學習詞條、已熟練詞條、已熟練字義、尚未學習、個人收藏、字義掌握率、字義熟悉度分布、
  各年度學習進度、接續上次瀏覽、快速進入「不熟悉」與「模糊印象」清單、隨機學習新詞條、熟悉度計算規則；數字全部即時計算，新使用者從 0 開始。
- 歷屆學測字庫：卡片／清單／精簡三種檢視模式（精簡模式可開啟詳細內容並切換上一個／下一個）、A～Z 字母索引、
  搜尋範圍（英文單字、中文意思、詞性、例句、學測來源）、即時搜尋與清除。
- 交叉篩選：年度、六大題、出處類型、原題／延伸字義、詞性（名詞、動詞、形容詞、副詞、其他）、字詞類型（單字、片語／詞組、慣用語、句型）、
  多義字（3／4／5 個以上）、多詞性、歷屆重複出現、熟悉度、收藏／未收藏、已學習／尚未學習；即時顯示唯一詞條數與字義數；一鍵清除。
- 排序：A–Z、Z–A、年度（新→舊、舊→新）、題號、熟悉度（低→高、高→低）、出現頻率、隨機。
- 個別字義熟悉度（五級）、整個單字一次標記、再按一次取消標記、批次標記（可只套用到符合篩選的字義）、復原（按鈕與 Ctrl／⌘＋Z）。
- 詞條與字義皆可收藏，與熟悉度分開管理；我的單字本可搜尋、篩選、批次取消收藏；收藏狀態跨頁面、跨分頁即時同步。
- 顯示選項：顯示／隱藏英文單字、中文意思、詞性、英文例句、例句中文翻譯、延伸字義、學測來源；展開全部／收合全部；
  字體大小四段；淺色／深色／跟隨系統；隱藏的答案可個別點擊顯示。
- 鍵盤操作與無障礙：快捷鍵、跳到主要內容、按鈕標籤、焦點保留、減少動態效果偏好。
- 學習紀錄（IndexedDB `gsat-vocabulary-lab`＋localStorage `gsatVocabLab.*`）：個別字義熟悉度、詞條／字義收藏、首次與最近學習時間、
  顯示設定、上次使用的篩選條件、最近瀏覽位置；預留 `reviewStates`、`reviewLogs`、`quizResults`、`studyPlans`、`wordLists`、`meta` 資料表。
- 個人設定：JSON 匯出（含格式版本、字庫版本、永久 ID）、匯入驗證與預覽、合併／覆蓋、清除紀錄（二次確認需輸入「清除」）。
- 文件：`lab/docs/STORAGE.md`、`lab/docs/phase2-notes.md`（功能完成清單）、`lab/docs/reports/phase2-test-report.md`；
  測試程式 `lab/tests/e2e-phase2.js`（43 項）。

### 變更
- `lab/README.md`：加入 Phase 2 九大區塊、字庫功能、本機預覽、測試與程式結構說明。

### 未變更
- `111gsat.html`～`115gsat.html` 原始檔（SHA-256 與 Phase 1 manifest 相符）、`lab/data/` 字庫、`lab/tools/` 轉換與驗證程式皆未修改；
  Phase 1 驗證 12/12 通過。repo 根目錄與 GitHub Pages 設定沒有任何變更。

## [Phase 1] — 2026-12-10　字庫整合及正規化（schemaVersion 1.0.0／dataVersion 1.0.0）

### 新增
- `lab/tools/build_lexicon.py`：資料轉換程式。從 `111gsat.html`～`115gsat.html` 擷取 `const VOC` 字庫，
  產生各年度 JSON、整合字庫、索引、manifest、ID 登錄表，以及數量核對與品質檢查報告。輸出具決定性（重跑結果逐位元組相同）。
- `lab/tools/jsliteral.py`：JavaScript 物件常值解析器。不執行原檔程式碼，並記錄每個欄位的原始行號。
- `lab/tools/verify_lexicon.py`：12 項驗證（原檔未修改、反向重建逐字比對、Node.js 交叉核對、行號追溯、ID 唯一性、
  整合字庫／年度字庫／索引／登錄表一致性、資料結構、manifest 雜湊、決定性、單元測試）。
- `lab/tools/crosscheck_node.mjs`：以 Node.js（V8）直接執行原始 VOC 與 JSON 比對（選用）。
- `lab/tools/test_build.py`：23 項單元測試，含「原檔插入／刪除詞卡、修正錯字、調換延伸義順序後 ID 不變」的模擬測試。
- `lab/data/years/gsat-111.json`～`gsat-115.json`：各年度字庫（941 張詞卡、2,616 個字義與例句）。
- `lab/data/lexicon.json`：整合字庫（868 個整合詞條；跨年度相同字詞合併，所有出處與字義分開保存）。
- `lab/data/index.json`：索引（依年度、大題、來源類型、詞性、類型、細類、字母分組；原始詞條／字義對照）。
- `lab/data/manifest.json`、`lab/data/id-registry.json`。
- 預留欄位：`ceecLevel`、`ipa`、`derivatives`、`synonyms`、`antonyms`、`collocations`（皆為 null）。
- 文件：`lab/README.md`、`lab/CHANGELOG.md`、`lab/docs/DATA-STRUCTURE.md`、`lab/docs/phase1-notes.md`、
  `lab/docs/reports/`（數量核對報告、品質檢查報告、測試報告）。
- `lab/.gitignore`：忽略 Python 暫存檔。

### 未變更
- `111gsat.html`～`115gsat.html` 原始檔完全未修改、未移動（SHA-256 記錄於 manifest 並經驗證）。
- 所有新增檔案都在 `lab/` 內；repo 根目錄與 GitHub Pages 部署設定沒有任何變更。
