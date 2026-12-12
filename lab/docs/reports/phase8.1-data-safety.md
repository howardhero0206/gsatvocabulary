# Phase 8.1 資料安全報告

> 網站 v8.1.0｜本站不需要登入、沒有後端、沒有雲端資料庫、沒有第三方追蹤。學習紀錄只存在學生自己的瀏覽器。

## 1. 資料存在哪裡

| 位置 | 內容 | 鍵名 |
|---|---|---|
| IndexedDB `gsat-vocabulary-lab`（版本 1） | 熟悉度、FSRS 排程、作答紀錄、測驗結果、學習計畫、單字本、meta（安全備份、每日快照等） | 8 個 store，詳見 `docs/STORAGE.md` |
| localStorage | 設定、熟悉度快照（IndexedDB 失敗時的備援）、備份提醒狀態等 | 一律以 `gsatVocabLab.` 開頭 |
| Cache Storage | 離線檔案（網站本身，不含學習紀錄） | 一律以 `gsat-vocab-lab-` 開頭 |

Phase 8.1 **沒有**升級 IndexedDB 版本、沒有改任何鍵名、沒有清除或重設任何資料。新增的設定都放在既有的 `gsatVocabLab.backupMeta.v1` 物件中：`remindDays`（7／14／30／0）、`welcomeDismissed`（時間戳記）。

## 2. iPhone 上 Safari 與主畫面 App 的紀錄不同（25／29 與 0／0）

**判定：Platform Limitation（iOS 的設計），不是網站錯誤。**

- 本站程式沒有任何「主畫面 App 專用」的資料路徑：網頁版與 App 用同一個資料庫名稱、同一組鍵名。兩邊看到不同紀錄，是因為 iOS 給它們不同的儲存空間。
- Apple WebKit 工程師在 WebKit Bug 181849 回覆（2022-02-01）：「The current behavior (on Apple platforms) is by design.」
- WebKit 官方部落格〈Full Third-Party Cookie Blocking and More〉（2020-03-24）：主畫面 web app「不是 Safari 的一部分」，有自己的使用天數計算。
- 本站**沒有**嘗試繞過瀏覽器的資料隔離，也**沒有**自動跨裝置同步。

### 2.1 Phase 8.1 新增的保護

| 功能 | 位置 | 驗證 |
|---|---|---|
| 首次使用匯入入口：「如果妳之前已經使用過 GSAT Vocabulary Lab，可以匯入原本的學習紀錄，繼續先前的學習進度。」 | 空白裝置的首頁（有紀錄或按「我是第一次使用」後不再出現） | W10 |
| 主畫面 App 模式說明：「在 iPhone／iPad 上，主畫面 App 通常和 Safari 網頁版使用不同的儲存空間，本站目前沒有自動跨裝置同步。」 | 同上（以 `display-mode: standalone` 判斷） | W10 |
| 安裝前請先備份（附「匯出備份」按鈕） | 個人設定 → 離線與 App | W12 |
| 建議固定使用同一學習環境 | 個人設定 → 資料與隱私 | W12 |
| 空白備份不能覆蓋既有紀錄 | 匯入流程 | W03 |
| 覆蓋前顯示「目前 N 個字義 vs 備份檔 M 個字義」，檔案較少時警告並建議合併 | 匯入流程 | W03 |
| 合併匯入：以 ID 去重、保留較新的紀錄，不會重複累加 | 匯入流程 | W04、Phase 4 S15 |

### 2.2 iPhone Safari 的 7 天規則（需要讓學生知道）

WebKit 官方部落格（2020-03-24）說明：Safari 在「使用 Safari 7 天都沒有與網站互動」後，會刪除該網站的 IndexedDB、localStorage、Service Worker 與快取。主畫面 App 有自己的計數，WebKit 表示不預期刪除 App 的資料。2023 年的〈Updates to Storage Policy〉沒有再寫明天數，只說「一段時間沒有互動」可能被清除，且 `navigator.storage.persist()` 會依「是否以主畫面 App 開啟」等條件決定是否同意。

因此：
- 用 iPhone Safari 的同學**至少每週開啟一次並定期備份**；本站預設每 7 天提醒備份，正好對應這個規則。
- 長期使用建議加入主畫面，並固定只用主畫面 App。
- 這段說明已加入「個人設定 → 資料與隱私」與學生指南。

## 3. 備份與還原

- 一鍵匯出完整 JSON（formatVersion 6，含熟悉度、FSRS、作答、測驗、計畫、分析快照、單字本、筆記、標籤與設定），附 SHA-256 完整性檢查。
- 可匯入 v1～v6；預覽檔案內容與筆數；選擇「合併」或「完整覆蓋」。
- 匯入前自動保存一份安全備份（IndexedDB meta `safetyBackup`），**必須保存成功才會匯入**（v8.1.0）。匯入後不滿意可在「資料與隱私」一鍵還原。
- 寫入失敗：匯入時任何一筆熟悉度寫入失敗，會提示「部分資料沒有成功匯入」，目前紀錄不變並可還原（v8.1.0）。一般學習時寫入失敗（例如儲存空間不足），狀態列顯示錯誤並出現一次提示，建議立即匯出備份；localStorage 備援在重新整理後補寫回 IndexedDB（W05）。
- 顯示最近一次備份時間；定期提醒預設每 7 天，可改 14／30 天或關閉，提醒只占首頁一行、可稍後再提醒，不強迫。
- 可申請持久儲存（`navigator.storage.persist()`），但瀏覽器可以拒絕，**網站不保證資料永久不會遺失**。
- 個人學習資料**不會**自動上傳到 GitHub 或任何第三方；匯出只在學生按下按鈕時於本機產生檔案。

## 4. 使用者之間的隔離

| 情境 | 結果 | 驗證 |
|---|---|---|
| 新使用者第一次開啟 | 從零開始：已學習 0、沒有首次學習時間、沒有其他人的紀錄 | W13、Phase 6 U27、Phase 7 U15 |
| 分享網址 | 網址不帶任何紀錄 | W13 |
| 不同瀏覽器、不同使用者設定檔 | 完全獨立（兩個獨立的瀏覽器程序與設定檔測試） | W13 |
| 共用電腦、同一個瀏覽器設定檔 | **會看到同一份紀錄**（瀏覽器的設計）。已加入提醒：用完先匯出備份再「清除全部學習紀錄」，或使用自己的瀏覽器設定檔 | W12 |
| 網站更新 | 不刪除學習紀錄；Service Worker 只清本站舊版快取 | W14、W15、Phase 8 U810 |
| 部署內容 | 沒有開發者或學生的個人紀錄、備份檔、測試輸出 | Phase 8 U815、`git ls-files` 檢查 |

## 5. 輸入安全

- 所有學生輸入（單字本名稱與說明、筆記 7 欄、自訂例句、標籤、計畫名稱、錯題筆記、教師題庫）在畫面上一律跳脫顯示；經備份匯入的惡意字串也不會執行（W07）。
- 所有 CSV 匯出都有 BOM，`=` `+` `-` `@` Tab CR 開頭的格子加上單引號（W08）。v8.1.0 修正學習報告 CSV 漏掉的防護。

## 6. 不做的事（依 Howard 指示）

- 不使用 Google 登入、雲端資料庫、後端、付費 API、第三方追蹤。Phase 9 Firebase 延後。
- 不嘗試繞過瀏覽器的資料隔離。
- 不宣稱本機資料永久不會遺失。

## 7. 參考資料

- WebKit Bug 181849（Apple 工程師回覆 2022-02-01）：<https://bugs.webkit.org/show_bug.cgi?id=181849>
- WebKit Blog〈Full Third-Party Cookie Blocking and More〉2020-03-24：<https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/>
- WebKit Blog〈Updates to Storage Policy〉2023-08-10：<https://webkit.org/blog/14403/updates-to-storage-policy/>
