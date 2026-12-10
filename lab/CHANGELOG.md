# 版本紀錄（CHANGELOG）

格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。字庫資料版本見 `lab/data/manifest.json` 的 `dataVersion`。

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
