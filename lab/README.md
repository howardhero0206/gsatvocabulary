# GSAT Vocabulary Lab｜學測英文字彙學習平台

給臺灣高中生準備學測英文的字彙學習平台。以 111～115 學年度學測英文單字整理為基礎，
分階段開發，最終可直接部署在 GitHub Pages（純 HTML／CSS／Vanilla JS，無後端、無付費 API）。

> Designed & Developed by **Howard Chang**
> Kaohsiung Girls' Senior High School
> *Every word brings you one step closer.*

目前網站版本：**v8.2.4**（Phase 8.2.4 題庫選項字義一致性修復，Beta）。可安裝到主畫面（PWA），離線也能使用。

> 學習紀錄只存在學生自己的瀏覽器，不需要登入、沒有雲端同步。iPhone／iPad 的 Safari 網頁版和主畫面 App 是分開的兩份紀錄，請用「匯出備份 → 匯入」搬移。學生說明：`lab/docs/STUDENT-GUIDE.md`（LINE 精簡版 `STUDENT-GUIDE-LINE.md`）。

## 目前進度

| 階段 | 內容 | 狀態 |
|---|---|---|
| Phase 1 | 整合及正規化 111～115 學測字庫（JSON 字庫、索引、轉換程式、核對報告） | ✅ 完成 |
| Phase 2 | 網站核心平台：九大區塊導覽、學習總覽、歷屆學測字庫（三種檢視、交叉篩選、個別字義熟悉度、收藏、批次標記、復原）、我的單字本、個人設定（字體、深色模式、備份） | ✅ 完成（已合併） |
| Phase 2.1 | 介面文字與品牌識別：第二人稱統一為「妳」、開發者署名（首頁標語、側邊導覽列底部、全站頁尾）、個人設定「關於本站」、網站 Metadata（Author） | ✅ 完成（已合併） |
| Phase 3 | 互動單字卡：學習範圍設定、8 種學習模式、翻卡與滑動手勢、快捷鍵、英文發音、熟悉度連動、作答紀錄、進度保存、完成報告 | ✅ 完成（已合併） |
| Phase 4 | 智慧間隔複習：FSRS-6（ts-fsrs 5.4.2）逐字義排程、四級評價、今日任務、14 個智慧清單、7／14／30 天預測、考前衝刺、每日學習設定、單字卡紀錄轉換、雙分頁防重複、備份 v2 | ✅ 完成（已合併） |
| Phase 5 | 自我測驗與錯題本：13 種題型＋混合／錯題重測／弱點測驗（共 16 種模式）、練習與考試模式、限時與暫停、自動題庫（16,023 題）與待審學測模擬題、錯題本、弱點分析、測驗紀錄、教師題庫工具、備份 v3 | ✅ 完成（已合併） |
| Phase 6 | 個人化學習計畫：5 步驟建立精靈（8 種目標、交叉範圍、官方學測日期、5 種模式）、依剩餘量與 FSRS 複習負擔自動安排每日任務、自動重新分配、落後提示與調整選項、學習日曆（週／月、休息日、暫停）、考前總複習、多重計畫、弱點推薦、完成報告、首頁「妳的學習計畫」、網站內提醒、備份 v4 | ✅ 完成（已合併） |
| Phase 7 | 個人學習分析：10 個分頁（總覽、熟悉度、年度與大題、多義字、學習趨勢與熱力圖、測驗表現、智慧複習、弱點診斷、學習計畫、學習報告）、時間範圍與交叉篩選、每日熟悉度快照、有效學習時間去重、7 項弱點診斷規則、溫和的個人化建議、A4 列印／CSV／JSON 學習報告、首頁學習分析摘要、備份 v5 | ✅ 完成（已合併） |
| Phase 8 | 進階功能、PWA 與介面優化：首頁學習功能收合、我的單字本（10 個智慧單字本＋自訂單字本）、個人筆記、標籤、學測專區、學習工具（10 種 A4 列印版型、自動朗讀、CSV／JSON 匯出）、語音與顯示設定、PWA（安裝、離線、版本化快取、更新提示、修復）、資料與隱私、新手指南、意見回饋、關於與更新紀錄、備份 v6 | ✅ 完成（已合併） |
| Phase 8.1 | 全高三正式發布前的品質與穩定性強化：核查 AUD-01～10、修正匯入資料保護 3 項與報告 CSV 公式注入、Service Worker 首次開啟不再重複下載（2.38 → 1.28 MB）、首次使用匯入入口、安裝前備份與 7 天備份提醒、共用電腦與 iPhone Safari 提醒、300～2,000 人流量評估、待審題與字庫 warning 匯出、學生指南 | ✅ 完成（已合併） |
| Phase 8.2 | 正式發布前最後修正（只做必要修改）：人工逐題審閱已開放題目，94 題更換可能成立的誘答、33 題（不自然例句、中文只是文法說明）停用、opt for 例句在題庫中修正、35 組相近字不放同一組配對；填空題多字答案提示（原本顯示 null）、同一次測驗不重複題幹、5 題拼字接受同義字；共用電腦提醒改為 Howard 指定文字；選項打亂與配對題驗證、配對組卷樣本 | ✅ 完成（已合併） |
| Phase 8.2.1 | 最終題庫品質修正與教師核准：Howard Chang 核准 178 題審查修訂題（熟字僻義 75、改列多義字辨識 63、學測模擬 40；spring up 2 題維持停用）；21 題已開放題目複核（換誘答、例句修正、停用 4 題）、spectacles、文法說明不當選項、同音異義字說明、英式拼法；題數不足提示；中文品牌名稱改為「學測英文字彙學習平台」、側邊欄中英兩行；之後進入功能凍結 | ✅ 完成（已合併） |
| v8.2.2 | 手機版介面微調：自我測驗下方固定的「本次測驗」面板改為三層緊湊排版（2×2 資訊格、全寬 44px「開始練習（N 題）」、單行錯題本入口），面板高度 222～308px → 207px、不再逐字換行；電腦版與其他功能不變 | ✅ 完成（PR #14 已合併） |
| v8.2.3 | 測驗中個別收藏字義：答案解析「查看同一詞條的其他字義」與作答後的每個選項（正解、選錯的答案、沒選的誘答）、配對題正確配對、結果回顧都有星星，可單獨收藏某一個字義；沿用既有的字義收藏紀錄（senseStates.fav），不需資料遷移；作答前不顯示，避免洩漏答案 | ✅ 完成（PR #15 已合併） |
| v8.2.4 | 題庫與字庫一致性稽核及修復：全部 16,203 題、40,301 個選項逐一稽核；學測模擬題 160 個選項全部記錄字義 ID（64 個對應學測字庫、96 個對應新增的「模擬測驗補充字彙」94 詞條／95 字義，另外統計、不是歷屆學測字彙）；字彙選項字義覆蓋率 99.48% → 100%，不再出現「字庫未收錄這個選項的字義」；補充字彙可收藏並用單字卡複習；建置與稽核工具自動擋下缺字義的選項 | ✅ 完成（PR 審核中） |
| 未來 | Google 登入、教師後台等（Phase 8 保持模組化，未建立任何假登入或後台） | 尚未開始 |

網站入口：`lab/index.html`（部署到 GitHub Pages 後為 `https://howardhero0206.github.io/gsatvocabulary/lab/`）。

## 介面文字與品牌識別規範（Phase 2.1 起，所有開發階段都必須延續）

### 一、第二人稱一律使用「妳」

- 所有面向學生的繁體中文介面文字，稱呼使用者時一律寫「妳」，不使用「你」或「您」。
  範圍包含：頁面標題與說明、提示文字、按鈕、對話框、提示訊息（toast）、動態產生的訊息、
  `title`／`aria-label`／`placeholder` 屬性、網站簡介與「關於本站」等所有介面文字。
- **不適用**於字庫內容：`lab/data/` 的單字、字義、英文例句、中文翻譯，以及原始 `111gsat.html`～`115gsat.html`
  一律保持原文（字庫中的「你」共 169 處，必須原樣保留，不得改寫）。
- 英文署名標語「Every word brings you one step closer.」是指定文字，維持原樣。
- 每個階段提交前執行檢查（不需安裝套件，任何一處不符即失敗）：
  ```bash
  node lab/tests/check-ui-text.mjs
  ```

### 二、開發者署名

署名文字固定為下列三行，不得改寫、翻譯或增減：

```
Designed & Developed by Howard Chang
Kaohsiung Girls' Senior High School
Every word brings you one step closer.
```

- **唯一來源**：`lab/js/site.js` 的 `CREDIT`（署名）與 `SITE`（網站名稱、版本、簡介）。新頁面需要顯示署名或版本時，一律從這裡讀取，不要另外寫死文字。
- **配置位置**（簡潔、低調，同一個畫面中每一行只出現一次，不放進字庫列表、工具列或任何學習操作區）：

  | 位置 | 內容 | 顯示條件 |
  |---|---|---|
  | 首頁「學習總覽」標題下方 | 標語（襯線斜體） | 只在首頁 |
  | 側邊導覽列底部 | Designed & Developed by／Howard Chang／學校（點擊開啟「關於本站」） | 電腦版（寬度 ≥ 1100px）；手機版放在「更多」選單底部；平板圖示側欄不顯示 |
  | 全站頁尾 | 標語＋署名＋學校＋「GSAT Vocabulary Lab v版本・關於本站」 | 每一頁內容最下方；電腦版因側邊欄已有署名，頁尾只留標語與版本；首頁頁尾不重複標語；個人設定頁不重複署名（由「關於本站」呈現） |
  | 個人設定 →「關於本站」 | 開發者姓名、學校名稱、網站簡介、目前版本、更新日期、字庫資訊、原始年度網站 | 網址 `#/settings?section=about` |

- **Metadata**：`lab/index.html` 的 `<meta name="author" content="Howard Chang">` 必須保留；`og:description` 也含署名。
- **頁尾是全站共用元件**（`index.html` 的 `<footer id="site-footer">`，由 `js/app.js` 繪製），新增頁面時自動出現，不需要也不應該在頁面內再加一次署名。
- **版本號**：每個階段完成時更新 `lab/js/site.js` 的 `version`、`phase`、`releasedAt`（例如 Phase 3 → `3.0.0`），「關於本站」與頁尾會自動同步。
- 自動化測試 `lab/tests/e2e-phase2-1.js` 會檢查署名逐字正確、各頁面各尺寸「每行只出現一次」、Metadata 與「關於本站」內容；未來階段請持續執行。

## 資料夾結構

```
/（repo 根目錄）
├── 111gsat.html ～ 115gsat.html   原始單字整理網頁（完整保留，不修改、不移動；也是字庫的唯一資料來源）
└── lab/                           新版網站與所有 Phase 1 新增檔案（GitHub Pages 子資料夾）
    ├── README.md                  本說明
    ├── CHANGELOG.md               版本紀錄
    ├── .gitignore                 忽略 Python 暫存檔（__pycache__）
    ├── index.html                 網站入口（Phase 2；Phase 8 加入 manifest、iOS meta、開機監控與救援提示）
    ├── manifest.webmanifest       PWA 設定（Phase 8：名稱、圖示、standalone、範圍只限 lab/）
    ├── sw.js                      Service Worker（Phase 8；上半部清單由 tools/build_offline.mjs 產生，請勿手動修改）
    ├── css/app.css                全站樣式（淺色／深色主題、響應式）
    ├── css/flashcards.css         單字卡樣式（Phase 3）
    ├── css/review.css             智慧複習樣式（Phase 4，含圖表淺色／深色配色）
    ├── css/quiz.css               自我測驗與錯題本樣式（Phase 5）
    ├── css/planner.css            學習計畫樣式（Phase 6，含圖表淺色／深色配色）
    ├── css/analytics.css          學習分析樣式（Phase 7，含驗證過的淺色／深色圖表色盤、列印版面）
    ├── css/mine.css               我的單字本、筆記、標籤、首頁收合、新手指南、更新提示、設定頁新增區塊（Phase 8）
    ├── css/tools.css              學測專區與學習工具（A4 列印版面、朗讀播放器）樣式（Phase 8）
    ├── js/                        網站程式（ES Modules，詳見下方「Phase 2」；js/site.js 為署名與版本的唯一來源）
    ├── vendor/ts-fsrs-5.4.2/      FSRS 排程套件本機副本（Phase 4，MIT，未修改；來源與雜湊見該資料夾 README.md）
    ├── assets/favicon.svg         網站圖示
    ├── assets/icons/              PWA 圖示 192／512、maskable 192／512、apple-touch-icon 180（Phase 8）
    ├── tests/e2e-phase2.js        Phase 2 網站端對端測試（開發用，需 Node.js＋Playwright）
    ├── tests/e2e-phase2-1.js      Phase 2.1 測試：介面用字、署名配置、關於本站、Metadata、升級保留紀錄
    ├── tests/check-ui-text.mjs    介面文字規範檢查（「妳」、署名、Author；只需 Node.js）
    ├── tests/unit-phase3.mjs      Phase 3 單元測試：例句挖空、學習範圍、牌組、進度與作答紀錄驗證（只需 Node.js）
    ├── tests/e2e-phase3.js        Phase 3 端對端測試：單字卡全部功能、手機版、深色模式、舊紀錄相容
    ├── tests/unit-phase4.mjs      Phase 4 單元測試：FSRS、熟悉度連動、遷移、時區、預測、清單、衝刺（只需 Node.js）
    ├── tests/e2e-phase4.js        Phase 4 端對端測試：智慧複習全部功能、雙分頁、時間控制、從 Phase 3 升級、截圖
    ├── tests/unit-phase5.mjs      Phase 5 單元測試：題庫可重現、題目品質、篩選、判定、計分、錯題本、弱點、備份、SRS 隔離（只需 Node.js）
    ├── tests/e2e-phase5.js        Phase 5 端對端測試：自我測驗全部功能、限時、接續、防重複計分、多分頁、錯題本、教師工具、截圖
    ├── tests/unit-phase6.mjs      Phase 6 單元測試：範圍、有效學習日、每日量、複習負擔、重新分配、去重、日期邊界、報告、備份（只需 Node.js）
    ├── tests/e2e-phase6.js        Phase 6 端對端測試：學習計畫全部功能、單字卡／複習／測驗同步、時間控制、資料隔離、從 Phase 5 升級、截圖
    ├── tests/unit-phase7.mjs      Phase 7 單元測試：指標公式與分母、去重、期間、時區、學習時間、弱點規則、建議、報告、快照、效能（只需 Node.js）
    ├── tests/e2e-phase7.js        Phase 7 端對端測試：學習分析全部分頁、篩選連動、更新與快取、報告匯出、響應式、深色、從 Phase 6 升級、截圖
    ├── tests/fixtures-phase7.js   Phase 7 測試用紀錄產生器（固定亂數種子；只供測試使用，網站不會載入）
    ├── tests/unit-phase8.mjs      Phase 8 單元測試：單字本模型、筆記、標籤、合併、CSV、離線清單、sw.js 安全規則、manifest、備份 v6、無追蹤、資料保護（只需 Node.js）
    ├── tests/e2e-phase8.js        Phase 8 端對端測試：首頁收合、單字本／筆記／標籤、學測專區、列印、朗讀、備份、隱私、PWA 安裝／離線／更新／修復、v7 → v8 升級、截圖、A4 樣張
    ├── tests/e2e-phase8-1.js      Phase 8.1 端對端測試（W01～W18）：匯入失敗保護、空白覆蓋、舊版／損毀備份、儲存失敗、多分頁、XSS、CSV、待審題隔離、首次匯入、備份提醒、兩個獨立環境、離線下載量、斷網更新、長時間使用
    ├── tests/measure-phase8-1.js  Phase 8.1 傳輸量與開啟時間量測（本機模擬 GitHub Pages：gzip、ETag／304）
    ├── tests/unit-phase8-2.mjs    Phase 8.2 單元測試（K01～K12）：題目 ID 不變、更換誘答、停用題、填空提示、同題幹不重複、選項打亂與判分、拼字同義字、共用電腦提醒、配對相近字
    ├── tests/unit-phase8-2-1.mjs  Phase 8.2.1 單元測試（L01～L25）：21 題複核、spectacles、文法註記、同音字、180 題修訂稿完整性、分類與正式核准、暫緩與停用題隔離、舊版相容、核准重現、品牌名稱、33 題最終修正、只出指定字義
    ├── tests/e2e-phase8-2-1.js    Phase 8.2.1 端對端測試（Y01～Y10）：熟字僻義／多義字／學測模擬實際作答、題數不足提示、錯題本與弱點、離線、v8.2.0 紀錄升級
    ├── tests/unit-v8-2-3.mjs      v8.2.3 單元測試（M01～M11）：選項 senseId 與字庫一致、作答中不輸出星星（與 v8.2.2 逐字相同）、只對有效字義顯示、只改 fav／favAt、IndexedDB v1／備份 v6 不變
    ├── tests/e2e-v8-2-3.js        v8.2.3 端對端測試（A01～D11、Z01）：個別字義收藏、測驗流程不受影響、單字本／離線／備份／升級／多分頁／同網域另一網站隔離、手機、平板與桌機版面（Chromium 模擬）
    ├── tests/unit-v8-2-4.mjs      v8.2.4 單元測試（S01～S16）：字庫不變、全部選項字義 100%、模擬題只加 senseId、補充字彙檢查與錯誤攔截、作答中 HTML 與 v8.2.3 相同、舊快照相容、教師匯入、建置關卡、統計口徑
    ├── tests/e2e-v8-2-4.js        v8.2.4 端對端測試（F01～F13、Z01）：40 題模擬題作答後每個選項有中文字義、考試模式、舊作答相容、收藏補充字彙、收藏單字頁與單字卡複習、統計口徑、v8.2.3 升級、備份、離線、手機與桌機版面
    ├── tests/e2e-v8-2-2.js        v8.2.2 端對端測試（N01～N11）：手機版測驗摘要面板在 320～430px／淺深色／四種字體大小／底部安全區域／平板的排版、即時更新、捲動不遮擋、電腦版逐像素不變、舊紀錄升級、離線
    ├── tests/e2e-phase8-2.js      Phase 8.2 端對端測試（X01～X07）：瀏覽器中實際作答，驗證選項打亂、正解同步、歷史與錯題本保留選項順序、重做與立即重練、填空提示
    ├── data/                      字庫（由轉換程式產生，請勿手動修改）
    │   ├── lexicon.json           整合字庫：868 個整合詞條、941 個出處、2,616 個字義與例句
    │   ├── index.json             索引：依年度／大題／詞性／類型／字母分組，ID 對照表
    │   ├── years/gsat-111.json …  各年度字庫（保留原檔結構與行號）
    │   ├── manifest.json          版本、雜湊、數量
    │   ├── id-registry.json       ID 登錄表（確保 ID 永久不變，請一併提交）
    │   ├── changelog.json         網站更新紀錄（Phase 8；最新版本必須等於 js/site.js 的 SITE.version）
    │   ├── supplement/mock-vocab.json   模擬測驗補充字彙（v8.2.4：學測模擬題選項用字，94 詞條／95 字義；不是歷屆學測字彙，不列入 868／2,616）
    │   ├── supplement/id-registry.json  補充字彙永久 ID 對照（SUP0001／SUP0001-1；建置與稽核工具檢查，網站不載入）
    │   └── quiz/                  測驗題庫（Phase 5；與字庫分開，不會寫回 lexicon.json）
    │       ├── auto/<題型>.json   依字庫自動產生的練習題（由 tools/build_quiz_bank.mjs 產生，請勿手動修改）
    │       ├── index.json         每個字義可用題型的索引（開啟測驗頁時讀取）
    │       ├── manifest.json      題庫版本、各題型題數、略過原因、雜湊
    │       ├── mock-gsat.json     另行撰寫的學測詞彙模擬題（40 題，Phase 8.2.1 經 Howard Chang 審查核准）
    │       ├── curated/rare-sense-revised.json  熟字僻義 140 題的審查修訂稿（Phase 8.2.1；建置題庫時套用，網站不載入）
    │       ├── review-overrides.json  已發布的教師審查決定（以 PR 更新）
    │       ├── quality-fixes.json     題目品質修正：更換誘答、拼字同義字、解析補充、題庫例句修正、配對相近字（Phase 8.2，建置題庫時套用，不改字庫）
    │       └── templates/         教師題庫匯入範本（JSON、CSV）
    ├── tools/                     資料轉換與驗證程式（Python 3，只用標準函式庫）
    │   ├── build_lexicon.py       轉換程式（主程式）
    │   ├── jsliteral.py           安全的 JavaScript 物件常值解析器（不執行原檔程式碼）
    │   ├── report.py              產生數量核對報告、品質檢查報告
    │   ├── verify_lexicon.py      驗證程式（12 項驗證）
    │   ├── crosscheck_node.mjs    Node.js 交叉核對（選用）
    │   ├── test_build.py          單元測試
    │   ├── build_quiz_bank.mjs    測驗題庫產生與驗證程式（Phase 5，Node.js；--check 只檢查不寫檔）
    │   ├── quiz_samples.mjs       產生各題型測驗樣本供教師審查（Phase 5，Node.js）
    │   ├── build_offline.mjs      產生離線快取清單並寫入 sw.js（Phase 8；任何網站檔案修改後都要執行，--check 只檢查）
    │   ├── export_review.mjs      匯出待審 180 題、各題型抽樣、16 個字庫 warning（Phase 8.1，JSON／CSV）
    │   ├── export_review_xlsx.py  把上述匯出轉成 Excel（Phase 8.1，需要 openpyxl）
    │   ├── audit_option_senses.mjs  題庫選項字義稽核（v8.2.4；逐題逐選項檢查字義 ID、原因分析、--lab 比較其他版本、--strict 自動驗證）
    │   └── export_option_review.mjs 學測模擬題選項字義與補充字彙教師審查表（v8.2.4，CSV）
    └── docs/
        ├── DATA-STRUCTURE.md      字庫資料結構說明
        ├── STORAGE.md             學習紀錄資料結構（IndexedDB／localStorage／匯出格式）
        ├── phase1-notes.md        Phase 1 修改說明與待確認事項
        ├── phase2-notes.md        Phase 2 修改說明、上傳 GitHub 操作說明
        ├── phase2.1-notes.md      Phase 2.1 修改說明（介面文字與品牌識別）
        ├── phase3-notes.md        Phase 3 修改說明與功能完成清單（互動單字卡）
        ├── phase4-notes.md        Phase 4 修改說明、功能完成清單、待確認事項（智慧間隔複習）
        ├── SRS-ALGORITHM.md       智慧複習演算法、評價與熟悉度規則、轉換規則、清單、預測、衝刺
        ├── phase5-notes.md        Phase 5 修改說明、功能完成清單、待確認事項（自我測驗與錯題本）
        ├── QUIZ-GENERATION.md     題目自動產生與驗證規則、略過條件、答案判定、計分
        ├── QUESTION-BANK.md       教師題庫：欄位、匯入範本、審查清單、發布流程
        ├── phase6-notes.md        Phase 6 修改說明、功能完成清單、修改檔案、待確認事項（個人化學習計畫）
        ├── PLANNER-RULES.md       學習計畫計算規則（範圍、有效學習日、每日量、複習負擔、重新分配、考前總複習、弱點、時間）
        ├── phase7-notes.md        Phase 7 修改說明、功能完成清單、修改檔案、未實測項目與待確認事項（個人學習分析）
        ├── ANALYTICS-METRICS.md   學習分析指標公式與分母、弱點診斷規則、建議規則、圖表與色盤
        ├── phase8-notes.md        Phase 8 修改說明、功能清單、修改檔案、待確認事項、人工驗證清單
        ├── PWA.md                 PWA 架構、Service Worker、快取策略、離線範圍、更新與修復、維護步驟
        ├── BACKUP-FORMAT.md       備份格式 v6、匯入流程、合併規則、舊版相容
        ├── MY-VOCAB-GUIDE.md      我的單字本、筆記、標籤使用說明
        ├── EXTENSION-DATA.md      衍生字、搭配詞、大考中心級別的預留結構（目前沒有資料）
        ├── phase8.1-notes.md      Phase 8.1 修改說明、待確認事項、修改檔案、接續紀錄
        ├── phase8.2-notes.md      Phase 8.2 必要修改清單、題目品質審查結果、測試證據、修改檔案
        ├── phase8.2.1-notes.md    Phase 8.2.1 修改說明：21 題複核、180 題修訂稿整合與核准、品牌名稱、修改檔案
        ├── v8.2.2-notes.md        v8.2.2 修改說明：手機版測驗摘要面板三層排版、高度比較、修改檔案
        ├── v8.2.3-notes.md        v8.2.3 修改說明：測驗個別字義收藏的資料模型、senseId 對應、各題型支援、防洩漏規則、版面高度、修改檔案
        ├── v8.2.4-notes.md        v8.2.4 修改說明：選項字義稽核結果、修復原則、模擬測驗補充字彙、前端支援範圍、自動驗證、修改檔案、待確認事項
        ├── STUDENT-GUIDE.md       學生使用指南（v8.2.1，14 項）
        ├── STUDENT-GUIDE-LINE.md  LINE 公告精簡版
        ├── review/phase8.1/       教師審查用匯出（待審 180 題、題型抽樣、16 個字庫 warning；Excel／CSV／JSON）
        ├── review/phase8.2/       Phase 8.2 題目品質審查表：修改前後對照 106 題、停用 33 題、配對組卷樣本 200 組、配對相近字 35 組（Excel／CSV／JSON）
        ├── review/phase8.2.1/     Phase 8.2.1 核准清單（Excel／CSV／JSON；Howard Chang 已確認）與最終審查 33 題修正原檔 final-review-patch.json
        ├── review/v8.2.4/         v8.2.4 教師審查表：模擬測驗補充字彙 95 個字義、學測模擬題 160 個選項的字義對應（Excel／CSV）
        ├── RELEASE-CHECKLIST.md   正式上線前檢查清單
        └── reports/
            ├── count-report.md    原始資料與轉換後資料的數量核對報告
            ├── quality-report.md  資料遺漏、重複及異常檢查報告
            ├── test-report.md     Phase 1 測試報告
            ├── phase2-test-report.md  Phase 2 網站測試報告
            ├── phase2.1-test-report.md  Phase 2.1 測試報告
            ├── phase3-test-report.md  Phase 3 測試與驗證報告
            ├── phase4-test-report.md  Phase 4 測試與驗證報告
            ├── phase5-test-report.md  Phase 5 測試與驗證報告
            ├── phase5-question-samples.md  Phase 5 各題型題目樣本（供英文教師審查）
            ├── phase6-test-report.md  Phase 6 測試與驗證報告
            ├── phase7-test-report.md  Phase 7 測試與驗證報告
            ├── phase8-test-report.md  Phase 8 測試與驗證報告
            ├── phase8.1-audit-report.md  AUD-01～10 核查報告與問題修正清單
            ├── phase8.1-scale-and-performance.md  大小、傳輸量、效能、300～2,000 人流量評估
            ├── phase8.1-data-safety.md  資料安全報告（iPhone Safari／App、備份、隔離）
            ├── phase8.1-learning-rules.md  單字卡／智慧複習／測驗的熟悉度與排程規則核對
            ├── phase8.1-device-verification.md  實機與人工確認項目
            ├── phase8.1-test-report.md  Phase 8.1 測試與回歸報告
            ├── phase8.2-test-report.md  Phase 8.2 測試與回歸報告（含 v8.1.0 對照）
            ├── phase8.2.1-test-report.md  Phase 8.2.1 測試報告（自動化／模擬／英文複核／實機分開標示）
            ├── v8.2.2-test-report.md  v8.2.2 測試報告（手機版面板高度前後比較、各寬度排版、回歸測試）
            ├── v8.2.3-test-report.md  v8.2.3 測試報告（個別字義收藏 A～D 類、回歸測試、實機確認清單）
            ├── v8.2.4-audit-report.md  v8.2.4 題庫與字庫一致性稽核報告（修復前後統計、原因分類、缺漏處理）
            ├── v8.2.4/                 稽核工具完整輸出：audit-before-v8.2.3（修復前缺漏清單 160 個選項）、audit-after-v8.2.4（JSON／Markdown）
            ├── v8.2.4-test-report.md  v8.2.4 測試報告（新增單元／端對端測試、完整回歸、實機確認清單）
            ├── quiz-bank-report.md    題庫產生報告（各題型題數、略過原因、自動檢查提醒）
            ├── verification.md    驗證程式輸出
            └── build-report.json  機器可讀的完整檢查結果
```

## 字庫數量（111～115）

| 年度 | 原始詞卡 | 字義（原題義＋延伸義） | 例句 |
|---|---:|---:|---:|
| 111 | 172 | 480（172＋308） | 480 |
| 112 | 178 | 496（178＋318） | 496 |
| 113 | 177 | 502（177＋325） | 502 |
| 114 | 180 | 512（180＋332） | 512 |
| 115 | 234 | 626（234＋392） | 626 |
| **合計** | **941** | **2,616（941＋1,675）** | **2,616** |

整合後共 **868** 個詞條（單字 694、片語 174），其中 56 個跨年度出現。

## Phase 2：網站核心介面與個人化字庫

網址（部署到 GitHub Pages 後）：`https://howardhero0206.github.io/gsatvocabulary/lab/`
免登入、沒有後端；學習紀錄只存在使用者自己的瀏覽器。修改說明與功能完成清單見 [`docs/phase2-notes.md`](docs/phase2-notes.md)。

### 九大區塊

| 區塊 | 網址 | 狀態 |
|---|---|---|
| 1 學習總覽 Dashboard | `lab/#/` | ✅ 真實統計、接續上次瀏覽、快速進入不熟悉清單、各年度進度、計算規則 |
| 2 歷屆學測字庫 Vocabulary Library | `lab/#/library` | ✅ 搜尋、交叉篩選、排序、三種檢視模式、字義熟悉度、收藏、批次標記 |
| 3 單字卡 Flashcards | `lab/#/flashcards` | ✅ Phase 3：學習範圍、8 種模式、翻卡與手勢、發音、熟悉度連動、進度保存、完成報告（見下方「Phase 3」） |
| 4 智慧複習 Smart Review | `lab/#/review` | ✅ Phase 4（見下方「Phase 4」） |
| 5 自我測驗 Quiz | `lab/#/quiz` | ✅ Phase 5（見下方「Phase 5」） |
| 6 學習計畫 Study Planner | `lab/#/planner` | ✅ Phase 6：建立精靈、今日任務、我的計畫、學習日曆、弱點推薦、完成報告（見下方「Phase 6」） |
| 7 我的單字本 My Vocabulary | `lab/#/my` | ✅ 我的收藏（舊網址 `#/favorites` 會自動轉到這裡） |
| 8 學習分析 Analytics | `lab/#/analytics` | 開發中 |
| 9 個人設定 Settings | `lab/#/settings` | ✅ 主題、字體大小、顯示選項、鍵盤操作、匯出／匯入／清除紀錄、關於本站（`#/settings?section=about`） |

開發中的區塊在導覽中標示「開發中」，頁面只有說明，不提供任何操作或假數據。

### 字庫功能

- **資料**：直接載入 Phase 1 `lab/data/lexicon.json`（868 個詞條、2,616 個字義、941 個出處），字義與例句逐字顯示原文。
- **每個詞條顯示**：英文單字或片語、詞性、原題字義、延伸字義、英文例句、中文翻譯、學測年度、大題及題號、個人熟悉度、收藏按鈕。
- **檢視模式**：卡片（完整內容）、清單（一行一詞，點擊展開）、精簡（方格，點擊開啟詳細內容，可上一個／下一個）。
- **搜尋**：英文單字、中文意思、詞性（`adj`、`vt.`、「形容詞」皆可）、例句（英文與中文翻譯）、學測來源（例：`113學測`、`綜合測驗`、`20C`）；即時搜尋、清除搜尋、A～Z 字母索引。
- **交叉篩選**：年度（111～115）、六大題、出處類型、原題字義／延伸字義、詞性（名詞、動詞、形容詞、副詞、其他）、字詞類型（單字、片語／詞組、慣用語、句型）、多義字（3／4／5 個以上字義）、多詞性、歷屆重複出現、個人熟悉度、收藏／未收藏、已學習／尚未學習。
  年度、大題、出處、字義類型、詞性與熟悉度是「字義層」條件（同一個字義必須同時符合）；即時顯示符合的**唯一詞條數**與**字義數**；一鍵清除全部篩選。
  搭配詞篩選：Phase 1 字庫的 `collocations` 欄位目前全為空值，暫不提供；大考中心 Level 1～6：預留，待正式對照表。
- **排序**：A–Z、Z–A、年度（新→舊、舊→新）、題號（依年度、大題、題號）、熟悉度（低→高、高→低）、出現頻率、隨機（可重新洗牌）。
- **熟悉度**：每個字義獨立標記五級（尚未學習、不熟悉、模糊印象、大致熟悉、已熟練）；可一次標記整個單字、再按一次目前等級即取消標記、批次標記多個詞條（可只套用到符合篩選的字義）；所有變更都能「復原」（工具列按鈕或 Ctrl／⌘＋Z，最多 50 步）。
- **詞條熟悉度計算規則**：詞條熟悉度＝所有字義中**最低**的等級；已學習詞條＝至少一個字義標記為「不熟悉」以上（單純瀏覽不算）；已熟練詞條＝所有字義皆已熟練；字義掌握率＝已熟練字義 ÷ 全部字義。
- **收藏**：詞條與每個字義都能收藏，與熟悉度分開管理；我的單字本可搜尋、篩選、批次取消收藏；收藏狀態在所有頁面與同一瀏覽器的其他分頁即時同步。
- **顯示選項**：顯示／隱藏英文單字、中文意思、詞性、英文例句、例句中文翻譯、延伸字義、學測來源；展開全部／收合全部；字體大小四段；淺色／深色／跟隨系統。隱藏的答案以遮罩呈現，可個別點擊（或按 Enter）顯示。
- **鍵盤操作**：`/` 搜尋、`1`～`4` 標記、`0` 取消標記、`F` 收藏、`↑↓`／`J K` 移動、`Enter` 展開、`Ctrl／⌘＋Z` 復原、`Esc` 關閉；有「跳到主要內容」連結與完整的按鈕標籤。
- **自動儲存**：IndexedDB `gsat-vocabulary-lab`＋localStorage `gsatVocabLab.*` 雙重保存，重新整理、關閉後重新開啟都會保留；也記住上次使用的篩選條件與最近瀏覽位置。詳見 [`docs/STORAGE.md`](docs/STORAGE.md)。
- **備份**：匯出 JSON（含格式版本、字庫版本與永久 ID）、匯入前驗證並預覽、合併（保留較新）或覆蓋、清除紀錄需輸入「清除」再次確認。
- **效能**：列表分批繪製（每批 30 個詞條，捲動時自動載入），不會一次繪製 2,616 個字義。

### 本機預覽

瀏覽器不允許以 `file://` 直接讀取 JSON，請用簡單的本機伺服器：

```bash
cd gsatvocabulary          # 專案根目錄（含 111gsat.html 與 lab/）
python3 -m http.server 8000
# 瀏覽器開啟 http://localhost:8000/lab/
```

### 自動化測試

```bash
python3 -m http.server 8000      # 在 repo 根目錄
node lab/tests/e2e-phase2.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase2-test-output
```

需要 Node.js 18+ 與 Playwright（Chromium）。43 項檢查的預期值都直接由 `lexicon.json` 獨立計算；結果見 [`docs/reports/phase2-test-report.md`](docs/reports/phase2-test-report.md)。

Phase 2.1 起另外執行：

```bash
node lab/tests/check-ui-text.mjs                                   # 介面用字與署名（不需瀏覽器）
node lab/tests/e2e-phase2-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase2-1-test-output
```

`e2e-phase2-1.js` 可加第 4 個參數：同一個網域下的舊版網址（例如把上一版放在 `old/lab/`），用來驗證升級後學習紀錄完整保留。
結果見 [`docs/reports/phase2.1-test-report.md`](docs/reports/phase2.1-test-report.md)。

Phase 3 起另外執行：

```bash
node lab/tests/unit-phase3.mjs                                     # 例句挖空、學習範圍、牌組（不需瀏覽器）
node lab/tests/e2e-phase3.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase3-test-output [舊版網址]
```

結果見 [`docs/reports/phase3-test-report.md`](docs/reports/phase3-test-report.md)。

Phase 4 起另外執行：

```bash
node lab/tests/unit-phase4.mjs                                     # FSRS、規則、時區、遷移（不需瀏覽器）
node lab/tests/e2e-phase4.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase4-test-output [舊版網址]
```

`e2e-phase4.js` 的第 4 個參數是同網域下的 Phase 3 網址（例如 `old/lab/`），用來驗證從單字卡實際升級；
可用 `ONLY=R03,R08` 只跑部分項目。結果見 [`docs/reports/phase4-test-report.md`](docs/reports/phase4-test-report.md)。

Phase 5 起另外執行：

```bash
node lab/tools/build_quiz_bank.mjs --check                         # 題庫與字庫一致（不寫檔）
node lab/tests/unit-phase5.mjs                                     # 題目品質、判定、計分、錯題本、備份（不需瀏覽器）
node lab/tests/e2e-phase5.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase5-test-output [Phase 4 舊版網址]
node lab/tools/quiz_samples.mjs 8                                  # 重新產生各題型樣本 docs/reports/phase5-question-samples.md
```

`e2e-phase5.js` 的第 4 個參數（選填）是同網域下的 Phase 4 網址（例如把 `git archive f269517 lab` 解壓到 `_old-main/`，網址為 `_old-main/lab/`），
用來驗證從 Phase 4 實際升級（Z25）；可用 `ONLY=Z03,Z05` 只跑部分項目、`ONLY=shots` 只產生截圖。結果見 [`docs/reports/phase5-test-report.md`](docs/reports/phase5-test-report.md)。

Phase 6 起另外執行：

```bash
node lab/tests/unit-phase6.mjs                                     # 學習計畫計算規則（不需瀏覽器）
node lab/tests/e2e-phase6.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase6-test-output [Phase 5 舊版網址]
```

`e2e-phase6.js` 以 Playwright clock 把裝置時間固定在 2026-12-14（臺灣時間），結果不受執行日期影響；第 4 個參數（選填）是同網域下的 Phase 5 網址
（例如把 `git archive 5b78bcc lab` 解壓到 `_old-main/`），用來驗證從 Phase 5 實際升級（S28）；`ONLY=S05,S10` 只跑部分項目、`ONLY=shots` 只產生截圖。
結果見 [`docs/reports/phase6-test-report.md`](docs/reports/phase6-test-report.md)。

Phase 7 起另外執行：

```bash
node lab/tests/unit-phase7.mjs                                     # 學習分析指標與規則（不需瀏覽器；U25／U26 需要 git 比對 origin/main）
node lab/tests/e2e-phase7.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase7-test-output [Phase 6 舊版網址]
```

`e2e-phase7.js` 同樣把裝置時間固定在 2026-12-14（臺灣時間），預期值由 `tests/fixtures-phase7.js` 產生的紀錄在 Node 中獨立計算；
第 4 個參數（選填）是同網域下的 Phase 6 網址（例如把 `git archive f93148f lab` 解壓到 `_old-main/`），用來驗證從 Phase 6 實際升級（A22b）；
`ONLY=A05,A10` 只跑部分項目、`ONLY=shots` 只產生截圖。結果見 [`docs/reports/phase7-test-report.md`](docs/reports/phase7-test-report.md)。

### 程式結構

```
lab/
├── index.html            # 單頁應用程式外框（導覽列、圖示、跳到主要內容）
├── css/app.css           # 全站樣式（淺色／深色主題變數、字體縮放、響應式斷點）；flashcards.css、review.css、quiz.css、planner.css 為各功能樣式
├── js/
│   ├── app.js            # 進入點：主題與字體、儲存初始化、載入字庫、九大區塊路由、全站快捷鍵、署名與頁尾
│   ├── data.js           # 載入 lexicon.json，建立查找表、字義層搜尋索引、排序鍵（buildData 供單元測試使用）；
│   │                     #   v8.2.4 另載入模擬測驗補充字彙到 data.sup（不進入 entries／senseById／counts；senseAny／entryOfSense 查詢）
│   ├── search.js         # 兩層篩選（詞條層／字義層）、搜尋、排序（純函式）
│   ├── progress.js       # 熟悉度計算規則與學習統計（詞條＝最低字義等級）
│   ├── store.js          # 學習紀錄：IndexedDB＋localStorage、復原、跨分頁同步、匯出／匯入
│   ├── favstar.js        # v8.2.3 個別字義星星收藏（測驗選項、同詞條字義、配對、結果回顧；沿用 senseStates.fav；v8.2.4 含補充字彙）
│   ├── reviewlog.js      # 作答紀錄 reviewLogs（Phase 3 單字卡 v1；Phase 4 智慧複習 v2）
│   ├── srs/              # 智慧複習（Phase 4）：fsrs.js 演算法包裝、model.js 規則／清單／預測／衝刺（純計算）、
│   │                     #   engine.js 讀寫／遷移／評價／復原／同步／備份、session.js 進度與衝刺計畫、
│   │                     #   settings.js 學習設定、time.js 臺灣時間、evidence.js 測驗結果格式（測驗不改排程）
│   ├── quiz/             # 自我測驗（Phase 5）：types.js 題型與常數、generate.js 題目產生（建置時用）、validate.js 驗證、
│   │                     #   lang.js／inflect.js／answer.js 字義比對、詞形與拼字判定、bank.js 題庫載入與審查狀態、
│   │                     #   builder.js 範圍篩選與出題、scoring.js 判定與計分、notebook.js 錯題本與弱點分析、
│   │                     #   qstore.js 測驗紀錄儲存與防重複、runner.js 作答畫面與計時、render.js／qview.js 題目呈現、
│   │                     #   results.js 成績與檢討、teacher.js 教師題庫、qsettings.js 作答與發音設定、
│   │                     #   optsense.js 選項字義分類與檢查、模擬測驗補充字彙檢查（v8.2.4；建置、稽核、教師匯入共用）
│   ├── planner/          # 學習計畫（Phase 6）：model.js 目標／範圍／日期／預設值、calc.js 每日任務與預估（純計算）、
│   │                     #   activity.js 整理學習紀錄、insights.js 弱點清單與完成報告、exam.js 官方考試日期（附來源）、
│   │                     #   pstore.js 計畫與每日紀錄儲存、engine.js 串接與快取、launch.js／handoff.js 開始任務
│   ├── settings.js       # 介面設定、頁面狀態、最近瀏覽位置（localStorage）
│   ├── levels.js         # 熟悉度五級定義
│   ├── nav.js            # 九大區塊路由表、原始網站連結、跨頁跳轉
│   ├── site.js           # 網站名稱、版本、簡介、開發者署名（Phase 2.1，署名唯一來源）
│   ├── ui.js             # 共用工具：跳脫、標示、提示、對話框、抽屜
│   ├── flashcards/       # 單字卡（Phase 3）：deck.js 範圍與牌組、cloze.js 例句挖空、render.js 卡片內容、
│   │                     #   session.js 練習進度、gesture.js 滑動手勢、speech.js 英文發音、fcsettings.js 顯示設定
│   └── views/            # home.js（學習總覽）、library.js（字庫／我的單字本）、flashcards.js（單字卡）、review.js（智慧複習）、
│                         #   quiz.js（自我測驗）、errorbook.js（錯題本）、planner.js／planner-wizard.js／planner-ui.js（學習計畫）、settings.js
├── vendor/ts-fsrs-5.4.2/ # FSRS 套件本機副本（Phase 4）
├── assets/favicon.svg
├── data/                 # Phase 1 字庫（網站只載入 lexicon.json；manifest.json 選用）
├── tools/                # Phase 1 轉換與驗證程式（網站不需要）
├── tests/                # 端對端測試與介面文字檢查（開發用）
└── docs/                 # 資料結構與學習紀錄說明、測試報告
```

純 HTML／CSS／原生 JavaScript（ES Modules），不需建置工具、不使用外部字型或 CDN、沒有後端、沒有任何 API 金鑰。
唯一的第三方程式是 Phase 4 的 ts-fsrs（MIT），以本機檔案隨網站一起部署。
所有使用者輸入與字庫文字都先經過 HTML 跳脫才顯示。

## Phase 3：互動單字卡

入口：側邊導覽「單字卡」（手機底部導覽第三格）、學習總覽「開始／繼續單字卡」、歷屆學測字庫與我的單字本工具列的「單字卡」按鈕
（直接用目前的搜尋與篩選結果）。修改說明與功能完成清單見 [`docs/phase3-notes.md`](docs/phase3-notes.md)。

### 學習範圍與模式

- **範圍**：歷屆學測字庫（全部）、目前字庫篩選結果、我的收藏；年度、六大題（皆可多選）；原題／延伸／全部字義；
  熟悉度（依個別字義）；收藏單字、多義字（3 個以上字義）、多詞性、歷屆重複。開始前即時顯示符合的詞條數、字義數與實際卡片數。
- **卡片單位**：個別字義（一張卡一個字義）或全部詞條（一張卡一個詞條，可分別評價每個字義）。
- **每輪張數**：10／20／30／50／100／全部；隨機、原始順序（年度・大題・題號）或字母順序。
- **8 種模式**：英翻中、中翻英（題目中出現的英文答案會被遮住）、原題字義、多重字義、例句挖空、聽音辨義、聽音拼字、混合模式。
  例句挖空會辨認詞形變化（例：arise → arose、break up → broke up、one's → her），無法可靠挖空的例句直接略過並在開始前顯示略過張數，
  不會產生或修改任何例句。聽力模式在裝置不支援語音時停用並說明原因。
  「原題字義」模式只評價學測考過的字義，其他字義展開後僅供查看（見下方「學習邏輯規範」）。

### 操作

| 操作 | 滑鼠／觸控 | 鍵盤 |
|---|---|---|
| 翻面 | 點一下卡片 | Space |
| 不會（→ 不熟悉） | 向左滑、「不會」 | ← |
| 會（→ 大致熟悉；已熟練維持已熟練） | 向右滑、「會」 | → |
| 不確定（→ 模糊印象） | 向上滑、「不確定」 | ↑ |
| 復原（熟悉度與作答紀錄一併復原） | 「復原」 | U、Ctrl／⌘＋Z |
| 收藏／取消收藏 | 卡片右上角星號 | S |
| 播放發音 | 喇叭按鈕 | P |
| 離開專注模式或全螢幕 | 右上角按鈕 | Esc |
| 快捷鍵說明 | 鍵盤圖示 | ? |

另有上一張、跳過、標記已熟練、重新開始、專注模式、全螢幕。滑動只在卡片上作用，從卡片以外的地方可以正常上下捲動；
正在輸入文字或操作其他控制項時快捷鍵不會觸發。

### 熟悉度與紀錄

- 評價直接更新該字義在字庫中的熟悉度（字庫、我的單字本、學習總覽即時同步），不會套用到同一個詞條的其他字義；
  一次「會」只到「大致熟悉」，「已熟練」需要手動標記。
- 每次正式評價另外寫入作答紀錄 `reviewLogs`（詞條 ID、字義 ID、模式、評價、前後熟悉度、時間），供 Phase 4 智慧複習使用；
  翻卡、跳過、瀏覽不會寫入。主觀熟悉度、作答紀錄、未來複習排程三者分開保存。
- 練習進度（範圍、順序、位置、各卡評價、學習時間）每次操作後自動儲存，重新整理或關閉瀏覽器後可繼續、重新開始或放棄本輪。
- 完成後顯示報告：卡片數、會／不確定／不會／跳過、學習時間、熟悉度變化、本輪新增收藏，並可只練不會、只練不確定、混合練習、查看完整清單或建立下一輪。
- 資料結構詳見 [`docs/STORAGE.md`](docs/STORAGE.md) 第 5 節。沒有升級資料庫版本，Phase 2／2.1 的紀錄與備份檔可直接沿用。

### 學習邏輯規範（Howard 已確認；Phase 4 智慧間隔複習、Phase 5 測驗系統必須遵守）

以下兩項是 Phase 3 的設計，Howard 已確認維持。之後任何會更新字義熟悉度的功能（智慧間隔複習、測驗、錯題練習等）都必須遵守；
需要改變時，先經 Howard 同意，並同時更新本節與 [`docs/STORAGE.md`](docs/STORAGE.md) 第 5 節。

1. **熟悉度升降級**
   - 已熟練（4）的字義再次評價為「不會」或「不確定」時要適度降級（目前：不會 → 1 不熟悉、不確定 → 2 模糊印象），讓忘記的字回到練習清單。
   - 已熟練的字義評價為「會」時維持已熟練，不降級。
   - 尚未熟練的字義不會僅因一次「會」就升為已熟練（目前：「會」最高只到 3 大致熟悉；4 已熟練只能由學生按「標記已熟練」）。
2. **只評價題目實際考的字義**
   - 「原題字義」模式只評價學測原題字義。其他延伸字義可以自行展開查看，但只供查看：沒有評價按鈕，不會改變它們的熟悉度，也不會寫入作答紀錄。
   - 一次評價只更新被評價的字義，不得連帶修改同一詞條其他字義的熟悉度（Phase 3 所有模式都如此）。

程式位置：升降級規則在 `js/views/flashcards.js` 的 `levelFor()`；原題字義模式的字義範圍在 `js/flashcards/render.js` 的 `visibleSenses()` 與
`js/flashcards/deck.js`。對應測試：`e2e-phase3.js` 的 F13、F30、F31，`unit-phase3.mjs` 的 U12、U16。

Phase 4 智慧複習的對應規則在 `js/srs/model.js` 的 `levelAfter()`（Again → 1；Hard → 2，已熟練降為 3；Good／Easy → 3，已熟練維持 4；
大致熟悉只有在連續成功回想 3 次以上、記憶穩定度達 21 天且進入長期複習時才自動升為已熟練；Howard 2026-12-10 確認）。每張複習卡只有一個字義，延伸字義各自排程。
「成功回想」只計算學生自己的評價（智慧複習 Hard／Good／Easy、轉換的單字卡「會」），Phase 5 正式測驗答對另存 `quizResults`，不計入、也不改排程。
學生保留手動調整熟悉度的權利：字庫、我的單字本、單字卡都可以隨時手動設定熟悉度，手動調整不改變複習排程。
對應測試：`e2e-phase4.js` 的 R03、R04，`unit-phase4.mjs` 的 S05～S07。

### 發音

只使用瀏覽器內建的 Web Speech API（免費、不連線到其他語音服務）：單字與例句、美式／英式（依裝置可用語音）、速度、
重複次數、自動朗讀、切換卡片時自動停止。實際可用的語音與音質由各裝置與瀏覽器決定。

## Phase 4：智慧間隔複習

入口：側邊導覽「智慧複習」（手機底部導覽第四格「複習」）、學習總覽「今日智慧複習／繼續智慧複習」。
修改說明與功能完成清單見 [`docs/phase4-notes.md`](docs/phase4-notes.md)；演算法與規則見 [`docs/SRS-ALGORITHM.md`](docs/SRS-ALGORITHM.md)。

### 功能

- **今日**：今天剩餘、預估時間、每日目標進度、新字義／今日到期／已逾期／學習中／已完成／下次複習等統計、7 天到期條、最近紀錄、評價說明；
  沒有任何紀錄時顯示引導（不放假數據）。超過每日上限時可「今天再多複習 20 個」，逾期太多時可暫停新字義一天。
- **清單**：14 個智慧清單（今日到期、已逾期、尚未學習、正在學習、不熟悉、模糊印象、反覆忘記、久未複習、曾經熟練但再次遺忘、收藏、原題字義、高頻、多義字及多詞性、自訂範圍）。
- **預測**：7／14／30 天的複習量預測圖（已排定、逾期、額外（假設）、新字義（假設）、每日目標線），可切換表格，明確標示為預測。
- **考前衝刺**：選範圍、天數、每日分鐘與優先條件，產生重點清單與每日建議量；不會清除或覆蓋長期排程。
- **設定**：輕量／一般／加強／衝刺／自訂預設模式、每日新字義（含自訂）、每日複習上限、每輪張數、每日分鐘、優先條件、範圍、翻面與滑動選項，自動儲存。
- **紀錄**：最近 100 筆智慧複習紀錄（時間、字義、評價、前後熟悉度、下次複習）。
- **複習畫面**：沿用 Phase 3 單字卡版面；先翻面再評價（Again｜忘記了、Hard｜有點困難、Good｜記得、Easy｜很熟悉），每個按鈕顯示實際的下次複習時間；
  快捷鍵 Space／Enter 翻面、1～4 評價、U 復原、N 跳過、S 收藏、P 發音、? 說明、Esc 離開；手機翻面後右滑 Good、左滑 Again；
  復原、跳過、暫停、結束本輪；重新整理或關閉後可繼續。
- **完成報告**：字義數、詞條數、新字義、複習字義、各評價次數、跳過、有效學習時間、熟悉度變化、自評回想率（與測驗正確率分開）、下一次複習；
  可重新練習忘記的字義或繼續今天剩下的任務。

### 熟悉度、紀錄與相容

- 遵守〈學習邏輯規範〉：已熟練評為 Again 降為不熟悉、Good／Easy 維持已熟練；一次正確回想不會升為已熟練；只更新被評價的字義。完整轉換表見 `SRS-ALGORITHM.md` 第 3 節。
- 第一次開啟時，依轉換規則把 Phase 3 單字卡紀錄轉為起始排程（看過答案的「不會」→ Again、「會」→ Good；「不確定」「已熟練」與未翻面的紀錄不轉換），
  原始紀錄、熟悉度、收藏全部保留，可重複執行。
- 一般單字卡仍是自由練習：字義開始智慧複習後，單字卡只更新熟悉度、不改排程。
- 「學習日」以臺灣時間午夜分界；兩個分頁同時評價同一字義只會記錄一次。
- 沒有升級資料庫版本；匯出檔升為 `formatVersion: 2`（含排程、演算法版本、設定與未完成的本輪），仍可匯入舊版備份。詳見 [`docs/STORAGE.md`](docs/STORAGE.md) 第 6 節。

## Phase 5：自我測驗與錯題本

入口：側邊導覽「自我測驗」（手機在「更多」）、學習總覽「自我測驗」卡片、我的單字本「錯題本」分頁。
修改說明與功能完成清單見 [`docs/phase5-notes.md`](docs/phase5-notes.md)；題目產生規則見 [`docs/QUIZ-GENERATION.md`](docs/QUIZ-GENERATION.md)；
教師題庫格式與審查流程見 [`docs/QUESTION-BANK.md`](docs/QUESTION-BANK.md)；各題型樣本見 [`docs/reports/phase5-question-samples.md`](docs/reports/phase5-question-samples.md)。

### 功能

- **16 種測驗模式**：1 英翻中四選一、2 中翻英四選一、3 英文拼字、4 例句克漏字、5 例句填空、6 聽音辨義、7 聽音拼字、8 詞性辨識、9 多義字辨識、
  10 熟字僻義、11 英中配對、12 搭配詞及介系詞（字庫沒有搭配詞資料，只開放介系詞題）、13 學測詞彙模擬、14 混合題型、15 個人錯題重測、16 個人弱點測驗。
- **測驗範圍**：歷屆字庫、目前字庫篩選結果、我的收藏、測驗複習清單；學測年度、大題、原題／延伸字義、單字／片語、多義字、多詞性、歷屆高頻、熟悉度、
  個人紀錄（收藏、曾經答錯、今日到期、反覆遺忘，符合任一項）；開始前顯示範圍字義數、可用題數、預估時間。自訂單字本尚未推出（按鈕停用並註明）。
- **題數與時間**：5／10／15／20／30／50／100／自訂（1～200）題；不限時、每題限時、整份限時。只有測驗畫面開啟且未暫停時才計時，暫停時題目隱藏。
- **難度**：字庫沒有可靠的 CEFR 資料，自動練習題標示「未分級」；選擇 B1／B2／C1 時只出已審查的學測模擬題（命題者預估，非官方分級）。
- **練習模式**：作答後立即公布對錯、正確答案、判斷依據、妳選的選項是什麼意思、字庫字義、例句與翻譯、學測來源、同詞條其他字義；可收藏、發音、提早結束。
- **考試模式**：交卷後才公布；上一題／下一題、題號導覽、標記待檢查、交卷前提醒未作答與標記題；作答中不顯示答案、解析或會洩漏答案的發音；時間到自動交卷。
- **結果**：總分、正確率、答對／答錯／未作答、作答時間、平均每題；各題型、年度、大題、詞性、原題／延伸字義的正確率；本輪新增錯題、新增收藏、熟悉度變化；
  逐題檢討（篩選答錯／未作答／標記）；重新測驗、錯題重測、重做同份測驗、完整試卷（可列印）、建立複習清單。
- **錯題本**（我的單字本 → 錯題本）：以字義為單位，自動收錄答錯與未作答；錯誤原因 11 類（系統能可靠判斷的自動標記，其餘由妳選擇）、個人筆記、
  搜尋、篩選、排序、批次重測／標記已改善／收藏／隱藏；重測答對後可標記「已改善」，作答歷史完整保留。
- **弱點分析**：8 個清單（最常答錯、最近答錯、反覆遺忘、熟悉度高但測驗表現不佳、容易混淆詞性、容易混淆多重字義、曾答對但近期再次答錯、歷屆高頻但尚未掌握），
  每個清單附判斷規則；可針對全部弱點或單一清單出題。
- **測驗紀錄**：搜尋、日期／年度／大題／題型篩選；查看結果、重做同份測驗（題目快照）、同範圍重新出題、刪除。
- **教師題庫**：題庫概況、人工審查（學測模擬題、熟字僻義、本機題庫；8 項審查清單）、匯入 JSON／CSV（逐列檢查、略過錯誤列）、匯出審查決定與題庫、格式與範本。
  所有操作只存在這台裝置；正式題庫以 GitHub Pull Request 更新。

### 學習紀錄規則

- 測驗結果與熟悉度、智慧複習排程**完全分開**：答對不會自動升級、答錯不會自動降級，也不會改變 FSRS 排程（`SCHEDULE_FROM_QUIZ = false`）。
  已熟練的字義答錯時，成績頁會列出並提供「改為模糊印象／維持已熟練」讓妳自己決定（手動調整不改排程）。
- 每次作答只記錄被測的字義；原題字義與延伸字義各自獨立。
- 未交卷的測驗自動儲存（重新整理、關閉後可接續）；交卷以穩定 ID 防重複計分；兩個分頁同時作答時，後開的分頁可接手、原分頁立即停止。
- 資料庫版本不變；新增資料存在 Phase 2 預留的 `quizResults` 與 `meta`。匯出檔升為 `formatVersion: 3`（含測驗紀錄、錯題筆記、複習清單、本機題庫與審查決定），
  仍可匯入 v1／v2 備份；合併匯入以 ID 去除重複，不會重複累加。詳見 [`docs/STORAGE.md`](docs/STORAGE.md) 第 7 節。

### 更新題庫

```bash
node lab/tools/build_quiz_bank.mjs           # 字庫更新後重新產生自動題庫（約 20 秒）
node lab/tools/build_quiz_bank.mjs --check   # 只檢查題庫是否與目前字庫一致
```

題庫只讀取字庫，不會修改字庫；學測模擬題與審查決定（`mock-gsat.json`、`review-overrides.json`）由教師審查後以 PR 更新。
Phase 8.2 起，人工審查發現的題目品質問題記在 `data/quiz/quality-fixes.json`（更換誘答、拼字同義字、解析補充、題庫中的例句修正、配對題不放同一組的相近字），由 `tools/build_quiz_bank.mjs` 建置時套用；questionId 不變，字庫與原始 HTML 保留原文。

配對題組卷樣本（教師確認整組選項是否有歧義）：`node lab/tools/export_matching_samples.mjs <輸出資料夾> [組數，預設 200]`，出題方式與學生端相同。

## Phase 6：個人化學習計畫

入口：側邊導覽「學習計畫」（手機在「更多」）、學習總覽「妳的學習計畫」區塊。
修改說明與功能完成清單見 [`docs/phase6-notes.md`](docs/phase6-notes.md)；每個數字的計算方式見 [`docs/PLANNER-RULES.md`](docs/PLANNER-RULES.md)；
儲存格式見 [`docs/STORAGE.md`](docs/STORAGE.md) 第 8 節。

### 功能

- **建立精靈（5 步驟）**：① 目標（準備學測、完成特定年度、全部歷屆字庫、加強不熟悉的字義、加強多義字、加強個人錯題、複習收藏、自訂）；
  ② 範圍（年度、六大題、原題／延伸、單字／片語／多義字、高頻、熟悉度、收藏、錯題、反覆遺忘、測驗複習清單、目前字庫篩選結果、弱點推薦清單；
  即時顯示唯一詞條數、字義數、實際待學習數，可排除已熟練）；③ 日期（開始、完成、官方學測日期附來源、考前總複習 3～14 天或自訂）；
  ④ 每日學習量（輕量／一般／加強／學測衝刺／完全自訂，每天 5～60 分鐘或自訂、新字義上限、複習上限、測驗題數、錯題數、每週學習日、休息日、暫停日期）；
  ⑤ 預覽（範圍、剩餘、有效學習日、每日建議量、預估複習量與時間、預計完成日、未來 4 週圖表、落後時的調整選項）後確認建立。也可「使用建議設定」快速建立。
- **今日任務**：智慧複習、新字義、錯題、自我測驗（進階：原題、多義字、收藏；考前期間：總複習重點），每項有預計量、已完成、剩餘、預估時間、進度條與開始／繼續；
  直接開啟單字卡、智慧複習或自我測驗並帶入正確範圍；完成量只算實際作答。
- **自動安排**：每日新字義＝⌈剩餘÷剩餘有效學習日⌉，不超過上限，並先保留到期複習的時間、避免單日暴增；複習負擔用與智慧複習相同的 FSRS 參數模擬（只讀不改）。
  落後時清楚標示預計完成日，提供提高上限、延後日期、縮短考前總複習、只學原題等選項，確認後才儲存；不會自己縮小目標或把字義標成已熟練。
- **學習日曆**：週／月檢視；過去顯示實際完成（不可修改）、今天即時進度、未來顯示預估；未來的日子可設為休息日或暫停日；休息日不算缺席。
- **多重計畫**：建立、編輯、複製、暫停、恢復、封存、刪除、標記完成、設定主要計畫；同一字義在多個計畫中同步，全站統計不重複。
- **弱點推薦**：8 個清單附規則，可直接練習或建立加強計畫；自評熟悉度與測驗正確率分開。
- **完成報告**：期間、學習天數、有效時間、完成一輪、熟悉度變化、測驗正確率（與自評分開）、錯題改善、仍需加強的字義與建議；匯出 Markdown／JSON。
- **網站內提醒**：今日任務、進度提醒與學測倒數，只在開啟網站時顯示；靜態網站無法在關閉網頁後推播，所以不提供推播通知。

### 資料安全

- 資料庫仍為 v1；計畫存在 Phase 2 預留的 `studyPlans` 與 `meta`，**只讀取**熟悉度、作答紀錄、測驗結果與排程，不寫入、不重設。
- 刪除計畫只刪除計畫與它的每日紀錄，所有學習紀錄保留。匯出檔升為 `formatVersion: 4`（新增 `planner`），仍可匯入 v1～v3；舊版備份不會影響目前的計畫。
- 所有日期以臺灣時間計算；學測日期只使用大考中心公告並附來源（116 學測：2027-01-22～24）。

## Phase 7：個人學習分析

入口：側邊導覽「學習分析」（手機在「更多」）、學習總覽「學習分析」摘要卡片。
修改說明與功能完成清單見 [`docs/phase7-notes.md`](docs/phase7-notes.md)；每個指標的公式與分母、弱點診斷與建議規則見 [`docs/ANALYTICS-METRICS.md`](docs/ANALYTICS-METRICS.md)；
儲存格式見 [`docs/STORAGE.md`](docs/STORAGE.md) 第 9 節。

### 功能

- **10 個分頁**：總覽、熟悉度、年度與大題、多義字、學習趨勢（含熱力圖）、測驗表現、智慧複習、弱點診斷、學習計畫、學習報告；網址 `#/analytics?tab=…` 可直接開啟。
- **時間範圍**：今天、最近 7／14／30／90 天、本週（星期一起）、本月、全部紀錄、自訂日期；全部以臺灣時間分日。
  **交叉篩選**：年度、大題、詞性、原題／延伸字義、學習計畫、測驗題型（各類為「且」、同類多選為「任一」），篩選條件以標籤顯示、可逐一移除。
  每個區塊標示「目前狀態」（熟悉度、掌握率，不受期間影響）或「期間活動」（學習時間、評價、作答）。
- **總覽**：唯一詞條與個別字義、已學習／已熟練、整體／原題／延伸掌握率、錯題改善率、學習計畫完成率、有效學習時間、學習天數、新學字義、單字卡、智慧複習、測驗題數與正確率；
  每個數字都附分母與統計定義。
- **熟悉度**：環形圖、各分類堆疊橫條（原題／延伸、詞條、年度、大題、詞性），點任一分類可在字庫查看、用單字卡練習或測驗；熟悉度變化依每日熟悉度快照（Phase 7 起記錄，之前的日子標示資料不足，不推算）。
- **年度與大題**：111～115 各年度與六大題的詞條、字義、已學習、已熟練、尚未掌握、原題／延伸掌握率、測驗正確率與最常答錯；同一詞條出現在多個年度時各年度各算一次，全站唯一詞條只算一次。
- **多義字**：多義字與多詞性字的掌握情形、「部分字義已熟悉但其他字義仍弱」、原題熟練但延伸未掌握、多義字題答錯、歷屆重複出現但尚未掌握；可一鍵建立多義字練習清單。
  熟字僻義只採用已通過教師審查的題目（v8.2.1 起 75 題，另 2 題維持待審），不把延伸字義當成熟字僻義。
- **學習趨勢**：日／週／月的新學字義、評價與作答、測驗正確率（單一時段少於 5 筆不畫）、有效學習時間、熟悉度升降、錯題新增與改善；
  **熱力圖**（30／90 天、半年、一年；指標可切換），點日期或用日期選擇器查看當天紀錄；沒有紀錄的日子標示「休息日」，不視為缺失。
- **測驗表現**：依題型、年度、大題、詞性、原題／延伸的正確率（附作答筆數，樣本不足標示「僅供參考」）、分數趨勢、平均作答時間、答錯與未作答比例、最常答錯 20 個字義、錯誤原因、錯題重測改善；與單字卡自評分開呈現。
- **智慧複習**：依 Phase 4 FSRS 排程計算今天到期、已逾期、未來 7／14／30 天、Again／Hard／Good／Easy 分布、回想成功率、反覆遺忘、複習間隔與記憶穩定度分布、預估記憶保持率（標示「演算法預測，不是保證」）。
- **弱點診斷**：7 項明確規則（最近反覆答錯、熟悉度高但測驗偏低、曾熟練但近期再次遺忘、歷屆高頻但尚未掌握、多義字弱勢字義、樣本足夠但較弱的詞性及題型、長時間未複習），
  每項列出判斷規則與資料依據，可直接弱點測驗、用單字卡練習或建立加強計畫。資料不足時不判斷。
- **學習計畫**：第一輪完成率與真正已熟練（分開呈現）、每日任務完成率、預計與實際進度、休息日／暫停日、預計完成日、計畫前後成果比較、計畫範圍內待加強字義、計畫調整紀錄。
- **個人化建議**：依固定規則產生（不使用任何 AI API），最多 4 條，語氣溫和、不製造焦慮，每條附動作按鈕；規則見「建議是怎麼產生的？」。
- **學習報告**：選擇期間與內容、選填標題；A4 列印版（可用瀏覽器「另存為 PDF」）、CSV（Excel 可開啟）、JSON。不需要也不會填入姓名、班級；只在學生按下按鈕時於本機產生，不會傳送給任何人。
- **首頁摘要**：學習總覽顯示整體／原題掌握率、待加強字義數與一則最重要的建議，詳細圖表在學習分析頁。

### 資料安全

- 資料庫仍為 v1、沒有新增資料表；所有數字由既有紀錄（熟悉度、作答紀錄、測驗結果、FSRS 排程、學習計畫）即時計算，**只讀不寫**。
- 唯一新增的紀錄是「每日熟悉度快照」（`meta` 的 `analyticsDay:<日期>`，每天一筆、只記熟悉度 0～4），不會覆寫已過去的日子；新使用者在第一次學習前不建立任何快照。
- 匯出檔升為 `formatVersion: 5`（新增 `analytics`），仍可匯入 v1～v4；匯入合併只補上沒有的日子。清除所有學習紀錄時一併清除快照。
- 圖表為自製 SVG，沒有第三方程式庫、沒有 CDN、沒有追蹤或分析工具；資料只存在學生自己的瀏覽器。

## Phase 8：進階功能、PWA 與介面優化

網站版本 v8.0.0（Beta）。詳細修改說明與待確認事項見 `docs/phase8-notes.md`，學生版說明見 `docs/STUDENT-GUIDE.md`。

### 功能
- **首頁學習功能收合**：「展開學習功能／收合學習功能」一次收合學習功能卡片群組；手機新使用者預設收合、電腦預設展開，記住上次狀態。
- **我的單字本**（`#/my`）：10 個智慧單字本、自訂單字本（建立、編輯、複製、封存、刪除）、從字庫「整理」或批次加入、把篩選結果存成單字本；
  每個單字本可直接單字卡、智慧複習、自我測驗、錯題加強、學習計畫、朗讀、列印、CSV、JSON。見 `docs/MY-VOCAB-GUIDE.md`。
- **個人筆記與標籤**：7 種筆記欄位＋自訂例句；10 個預設標籤＋自訂標籤；字庫交叉篩選；和正式字庫分開，不寫回字庫。
- **學測專區**（`#/gsat`）：高頻字（出現年度數／次數，只統計 111～115）、多義字／多詞性、熟字僻義（待審，不出題）、衍生字與搭配詞（只有結構）、大考中心級別比對工具（不推測級別）。
- **學習工具**（`#/tools`）：10 種 A4 列印版型（可另存 PDF）、自動朗讀播放器、CSV／JSON 匯出。
- **PWA**：可加入主畫面、離線使用；版本化快取與逐檔雜湊驗證；更新提示不打斷練習；開機監控與修復。見 `docs/PWA.md`。
- **資料與隱私**：本機資料概況、匯出／匯入（預覽、合併／覆蓋）、匯入前安全備份與還原、備份提醒、持久儲存、重設顯示、清除紀錄。備份格式 v6 見 `docs/BACKUP-FORMAT.md`。
- **新手指南**（11 個主題）、**意見回饋**（只在設定 Google 表單網址後顯示）、**關於與更新紀錄**（Beta、版本單一來源）。

### 維護：修改任何網站檔案後
```bash
node lab/tools/build_offline.mjs          # 重建 sw.js 的離線清單（必做）
node lab/tools/build_offline.mjs --check  # 確認已重建
node lab/tests/unit-phase8.mjs            # Phase 8 單元測試
node lab/tests/unit-phase8-2.mjs          # Phase 8.2 單元測試（ONLY=K05,K08 只跑指定項目）
node lab/tests/unit-phase8-2-1.mjs        # Phase 8.2.1 單元測試（L01～L25）
```
發布新版本時：改 `lab/js/site.js` 的 `SITE.version`，在 `lab/data/changelog.json` 最上方新增同版本紀錄，再重建 `sw.js`。

### 測試
```bash
python3 -m http.server 8000   # repo 根目錄
node lab/tests/unit-phase8.mjs
node lab/tests/e2e-phase8.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/phase8-test-output [Phase 7 舊版 lab 資料夾]
```
第 4 個參數給 Phase 7 舊版網站的資料夾（`git archive db7effe lab` 解壓後的 `lab/`）時，會在同一個網址先使用 v7.0.0 再換成 v8.0.0，驗證實際升級。
更新流程測試會在另一個連接埠啟動測試專用伺服器，產生 v8.0.1、v8.0.2（故意雜湊不符）兩個測試版本。`ONLY=V01,V28b` 只跑部分項目（V29～V32 共用同一個瀏覽器，要一起執行：`ONLY=V29,V30,V31,V32`）；`ONLY=shots`、`ONLY=pdf` 只產生截圖或 A4 樣張。

### 資料安全
- IndexedDB 仍為 v1，沒有資料遷移；字庫、題庫與 111～115 原始網頁未修改。
- Service Worker 只作用於 lab/，只清理 `gsat-vocab-lab-` 開頭的本網站快取，從不讀寫 IndexedDB／localStorage，不快取學生的備份檔。
- 不收集個人資料、沒有追蹤或廣告；所有匯出、下載、列印都由學生按下按鈕才發生。

## 如何更新字庫

字庫的唯一來源是 repo 根目錄的 `111gsat.html`～`115gsat.html`。以下指令都在 **repo 根目錄**執行。要修正或新增單字：

1. 編輯對應年度的原始 HTML 中 `const VOC = { … }` 的內容（格式同原檔）。
2. 在 repo 根目錄執行轉換程式：
   ```bash
   python3 lab/tools/build_lexicon.py
   ```
3. 執行驗證程式，確認全部通過：
   ```bash
   python3 lab/tools/verify_lexicon.py --report lab/docs/reports/verification.md
   ```
4. 查看 `lab/docs/reports/count-report.md` 與 `quality-report.md`，然後提交所有變更（含 `lab/data/id-registry.json`）。

新增年度（例如 116 學測）：把 `116gsat.html` 放在根目錄（相同格式），再執行步驟 2～4 即可，程式會自動偵測。

其他指令：

```bash
python3 lab/tools/build_lexicon.py --check                    # 只檢查字庫是否與原始檔一致，不寫檔
python3 -m unittest discover -s lab/tools -p "test_*.py" -v   # 只跑單元測試
node lab/tools/crosscheck_node.mjs .                           # 以 Node.js 獨立核對（需安裝 Node.js，選用）
```

需求：Python 3.9 以上（不需安裝任何套件）。Node.js 只用於選用的交叉核對。

## 開發原則

- 只用 HTML、CSS、Vanilla JS、JSON、IndexedDB、localStorage；無後端、無付費 API。
- 新版放在 `lab/`，使用相對路徑，可直接部署 GitHub Pages。
- 保留原始 111～115 HTML，不得覆蓋；字庫資料完整保留，不刪除、不杜撰。
- 詞條 ID、字義 ID 永久穩定（見 [`docs/DATA-STRUCTURE.md`](docs/DATA-STRUCTURE.md) 第 3 節）。
- 介面為臺灣繁體中文、手機優先；第二人稱一律用「妳」（見上方「介面文字與品牌識別規範」）。
- 保留開發者署名與 `<meta name="author" content="Howard Chang">`，署名只從 `lab/js/site.js` 讀取。

詳細資料格式請見 [`docs/DATA-STRUCTURE.md`](docs/DATA-STRUCTURE.md)。
