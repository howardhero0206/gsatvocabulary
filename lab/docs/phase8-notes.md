# Phase 8 修改說明：進階功能、PWA 與介面優化（v8.0.0，Beta）

- 分支：`feature/phase-8-advanced-pwa`（由 main `db7effe`，PR #8 合併後建立）
- 網站版本：v8.0.0（`js/site.js` 為唯一來源；`data/changelog.json`、`sw.js` 由此同步）
- 字庫：868 個整合詞條、2,616 個字義，ID 不變；`lexicon.json`、題庫、111～115 原始 HTML 未修改（SHA-256 與 main 相同）
- IndexedDB 仍為 v1，沒有資料遷移；舊版學生的所有紀錄在升級後完整保留（V29 實際升級驗證）

## 1. 功能完成清單（對照 Phase 8 指示）

| 指示 | 內容 | 狀態 |
|---|---|---|
| 二 | 首頁學習功能卡片群組一次收合／展開（整組隱藏、統計上移、文字與箭頭、記憶狀態、手機預設收合、電腦預設展開、鍵盤與 aria-expanded、簡單動畫並遵守減少動態效果）；手機收合前、展開後、再次展開截圖 | ✅ V01、V02 |
| 三 | 我的單字本：自訂單字本 CRUD、複製、封存、加入／移除（含批次）、搜尋、篩選、排序、篩選結果存成單字本、10 個智慧單字本；可用於單字卡、複習、測驗、錯題加強、計畫、列印、CSV、JSON；同一字義不重複計算；刪除單字本不刪除紀錄 | ✅ V03～V08、U801～U804 |
| 四 | 筆記（7 個欄位＋自訂例句與翻譯）、和正式字庫分開、可隱藏、顯示在字庫／單字卡背面／複習答案／單字本，測驗作答前不顯示，只存本機 | ✅ V09、U805 |
| 五 | 10 個預設標籤＋自訂（名稱、顏色）、批次、交叉篩選、用於單字卡／測驗／計畫（透過標籤清單與單字本）、刪除標籤不影響紀錄 | ✅ V10、U806 |
| 六 | 學測專區：高頻字（區分出現次數與出現年度數、不宣稱完整學測頻率）、多義字／多詞性、熟字僻義（140＋40 題維持待審）、衍生字／搭配詞（只有結構）、CEEC 級數（只比對、不推測） | ✅ V11～V13、U816 |
| 七～十一 | PWA：manifest、Service Worker 只限 lab/、圖示 192／512＋maskable、standalone；安裝說明（無假按鈕）；離線學習與狀態；版本化快取、不混用新舊檔案；只清本專案快取；更新提示與流程；更新失敗保留可用版本 | ✅ V26～V28、V28b（完全離線實際作答）、V29～V32、V38、U809～U812 |
| 十二 | 語音：美式／英式、語音、速度、音量、音高、重複、間隔；換頁或換卡停止；自動朗讀清單（上一個／下一個／播放／暫停／停止／循環）；不宣稱鎖定畫面播放 | ✅ V15、V16 |
| 十三 | 專注與顯示：顯示欄位、減少動態效果、字體、主題、首頁收合預設、筆記顯示 | ✅ V02、V22 |
| 十四 | 列印：範圍、10 種版型、選項、A4、預覽、另存 PDF | ✅ V14、V36（A4 樣張） |
| 十五 | 匯出：CSV（UTF-8 BOM、跳脫、防公式注入）、JSON、PDF 報告；全部由使用者主動操作 | ✅ V08、V10、V17、U808 |
| 十六 | 完整備份 v6（版本、完整性、所有模組、未完成單字卡、偏好、首頁收合狀態）；匯入驗證、預覽、合併／覆蓋／取消；合併以 ID 去重；支援 Phase 2～7 備份；失敗不損壞資料 | ✅ V18～V21、U813 |
| 十七 | 資料與隱私：說明、匯出／匯入、概況、最近備份、溫和提醒、清除兩次確認、重設顯示、持久儲存 | ✅ V22 |
| 十八 | 新手指南 11 個主題，可跳過、可重新開啟 | ✅ V23 |
| 十九 | 意見回饋：只設定 Google 表單網址（目前未設定，不顯示假表單）；診斷資訊需主動產生 | ✅ V24、U818 |
| 二十 | 關於與更新紀錄：版本單一來源、Beta 標示 | ✅ V25、U809 |
| 二十一～二十三 | 手機介面（360／390 無水平捲動）、無障礙（按鈕名稱、欄位標籤、tab 角色、aria）、效能（離線核心 4.4 MB、題庫選用 11.3 MB、首頁只計算一次） | ✅ V34、V35 |
| 二十四 | 未確認事項維持目前行為；不改熟悉度／測驗／計畫規則 | ✅ 見第 3 節 |
| 二十五 | 不打包開發者資料；兩個獨立瀏覽器設定檔；新使用者從空白開始 | ✅ V19、V33、U815 |
| 二十六 | 測試報告區分「實際執行通過／失敗、模擬、只檢查程式碼、未驗證」 | ✅ `reports/phase8-test-report.md` |
| 二十七 | 模組化（`js/mine/`、`js/tools/`、`js/pwa.js`、`js/backup.js`、`js/voice.js`、`js/guide.js`）；沒有假登入或教師後台 | ✅ |
| 二十八 | ZIP、文件、截圖、A4 樣張、README、CHANGELOG、上線前檢查清單；v8.0.0 | ✅ |

## 2. 修改的檔案

**新增**
- 網站：`manifest.webmanifest`、`sw.js`、`assets/icons/*`（5 個）、`data/changelog.json`、`css/mine.css`、`css/tools.css`
- 程式：`js/pwa.js`、`js/backup.js`、`js/voice.js`、`js/guide.js`、`js/mine/{model,mstore,smart,organize,launch}.js`、`js/tools/{csv,export}.js`、`js/views/{mine,gsat,tools}.js`
- 工具：`tools/build_offline.mjs`
- 測試：`tests/unit-phase8.mjs`、`tests/e2e-phase8.js`
- 文件：`docs/{PWA,BACKUP-FORMAT,MY-VOCAB-GUIDE,EXTENSION-DATA,STUDENT-GUIDE,RELEASE-CHECKLIST,phase8-notes}.md`、`docs/reports/phase8-test-report.md`

**修改**
- `index.html`（manifest、iOS meta、減少動態效果屬性、新樣式、開機監控）、`css/app.css`（減少動態效果規則）
- `js/app.js`（新路由、PWA、單字本初始化、錯誤畫面修復按鈕）、`js/nav.js`（學測專區、學習工具）、`js/site.js`（v8.0.0、Beta、意見回饋網址）、`js/settings.js`（`showNotes`、`motion`、`homeTools`）、`js/store.js`（備份 v6）、`js/search.js`（標籤篩選、單字本範圍）
- `js/views/{home,library,settings,errorbook,flashcards,quiz,review,planner,planner-wizard}.js`
- `js/flashcards/{deck,render,speech,fcsettings}.js`、`js/quiz/{builder,qsettings}.js`、`js/planner/model.js`
- 舊測試（依 Phase 8 更新預期值）：`tests/e2e-phase2.js`（T24 備份 v6、T37 導覽 11 項、T40 更多選單 11 項）、`tests/e2e-phase2-1.js`（P09 導覽 11 項、P16 Phase 8 儲存鍵）、`tests/e2e-phase6.js`（S22 手機首頁先展開）、`tests/e2e-phase7.js`（A23 版本與導覽、A16／A22b 備份 v6）、`tests/unit-phase5.mjs`（Q23）、`tests/unit-phase7.mjs`（U22）
- 文件：`README.md`、`CHANGELOG.md`、`docs/STORAGE.md`（第 10 節）、`docs/DATA-STRUCTURE.md`（第 13 節）

## 3. 待 Howard 確認的事項（未回覆前維持目前做法）

1. **首頁收合的範圍與預設**：收合「接續上次瀏覽」到「單字卡練習」之間的卡片；手機（寬度 < 768px）新使用者預設收合、電腦展開。學習分析摘要卡片移到「學習統計」下方，收合時仍顯示。新手指南卡片不在收合範圍（只在第一次使用時出現，跳過或完成後就消失）。
2. **智慧單字本的門檻**：歷屆高頻＝出現在 2 個以上年度（56 個詞條、371 個字義；與學習計畫、測驗相同）；多義字加強＝3 個以上字義、已開始學習的詞條中未熟練的字義；考前必背＝「考前必背」標籤＋未熟練且為高頻／錯題／反覆遺忘的原題字義（新使用者也有 120 個字義）。
3. **測驗題庫離線**：核心檔案（4.4 MB）自動下載；12 種自動題型（11.3 MB）在第一次使用時下載，或在設定頁一次下載，不自動下載全部，避免占用手機流量。
4. **更新檢查頻率**：頁面可見時每 30 分鐘最多檢查一次；「稍後更新」只在同一個分頁對同一個新版本不再提示。
5. **安裝入口**：不在首頁放浮動「安裝」按鈕，只在「個人設定 → 離線與 App」提供（Chrome／Edge 才有一鍵安裝，iOS 顯示步驟）。
6. **備份提醒**：最後一次匯出超過 14 天（從未備份時，第一次學習滿 3 天後）在首頁溫和提醒，可延後 7 天。
7. **清除紀錄的範圍**：清除時一併刪除單字本、筆記、標籤與匯入前安全備份（等於回到全新狀態）；顯示設定保留。
8. **意見回饋表單**：需要 Howard 提供 Google 表單網址（只接受 `docs.google.com/forms` 或 `forms.gle`），填入 `js/site.js` 的 `feedbackUrl` 後才會顯示連結。→ **v8.3.1（2026-12-14）**：Howard 提供表單網址，已設定並顯示。
9. **自動朗讀預設**：預設朗讀英文單字與例句、不朗讀中文意思（可開啟）；中文使用裝置的中文語音。
10. **列印練習版解答**：拼字、填空等練習版預設在最後另起一頁附解答（可關閉）；一次最多 1,200 項。
11. **Beta 標示**：關於本站顯示「Beta」，正式上線時把 `SITE.beta` 改為 false。

Phase 4～7 尚未回覆的待確認事項全部維持原本做法，沒有變更（見 `phase4-notes.md` 第 3 節、`phase5-notes.md` 第 4 節、`phase6-notes.md` 第 4 節、`phase7-notes.md` 第 4 節）。熟悉度、測驗、計畫規則未修改。

## 4. 人工驗證清單（自動化測試無法涵蓋）

自動化測試只使用 Playwright Chromium（含 iPhone 13 尺寸模擬，**不等於真正的 Safari**）。合併並部署到 GitHub Pages 後，建議實際操作：

- [ ] **iPhone Safari**：開啟網址 → 分享 →「加入主畫面」→ 從主畫面開啟（全螢幕、圖示、名稱 GSAT Lab）；飛航模式下重新開啟可使用字庫與單字卡。
- [ ] **Android Chrome**：選單「安裝應用程式」；離線開啟；設定頁「安裝到這台裝置」按鈕。
- [ ] **電腦 Chrome／Edge**：網址列安裝圖示；安裝後以視窗開啟。
- [ ] **Firefox**（不支援安裝，但應可正常使用與離線）。
- [ ] **更新**：合併下一個版本後，已開啟的網站在 30 分鐘內（或設定頁「檢查更新」）出現更新提示；練習中只顯示小標籤；「立即更新」後回到同一頁、進度保留。
- [ ] **GitHub Pages 範圍**：Service Worker scope 應為 `https://howardhero0206.github.io/gsatvocabulary/lab/`；`111gsat.html`～`115gsat.html` 不受影響。
- [ ] **語音**：iPhone、Android、電腦的英文與中文語音；鎖定螢幕時停止屬正常。
- [ ] **列印**：實際列印與「另存為 PDF」（A4、邊界、分頁、解答另起一頁）。
- [ ] **螢幕閱讀器**：VoiceOver／TalkBack 操作首頁收合按鈕、單字本、筆記編輯視窗。
- [ ] **儲存空間**：Safari 7 天未使用的資料清除政策；持久儲存申請結果。
- [ ] **多分頁**：兩個分頁同時開啟時更新，另一個分頁顯示「網站已在其他分頁更新」。

## 5. 部署

- 合併 PR 後 GitHub Pages 自動部署，不需要修改 Pages 設定。
- 學生第一次開啟 v8.0.0 時：網站照常使用舊紀錄（IndexedDB v1 不變），背景安裝 Service Worker（第一次不重新載入），之後即可離線。
- 之後每次修改網站檔案都要執行 `node lab/tools/build_offline.mjs`（見 `PWA.md` 第 11 節），否則已安裝的裝置不會更新。
