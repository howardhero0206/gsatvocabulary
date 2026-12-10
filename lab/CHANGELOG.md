# 版本紀錄（CHANGELOG）

格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。字庫資料版本見 `lab/data/manifest.json` 的 `dataVersion`。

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
