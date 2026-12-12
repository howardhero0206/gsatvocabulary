# Phase 8.1 AUD-01～AUD-10 核查報告與問題修正清單

> 網站 v8.0.0 → v8.1.0｜核查日期 2026-12-11～12｜分支 `feature/phase-8.1-release-readiness`
>
> Gemini 報告（`GSAT Vocabulary Lab v8.0.0 獨立品質審查結果報告`）自述沒有執行網站、沒有讀到程式碼與題庫，10 項都標示「尚未取得足夠證據」或「尚待實際裝置驗證」。本報告把每一項當成待核實的風險，以程式碼、自動測試與 v8.0.0／v8.1.0 對照實驗判定。
>
> 判定分類：Confirmed（確認有問題）／Partially Confirmed（部分確認）／False Positive（誤報）／Already Fixed（先前已修正）／Verified Safe（驗證安全）／Platform Limitation（平台限制）／Needs Manual Verification（需實機或人工確認）／Enhancement（可改善但不是錯誤）。

## 1. 總表

| 編號 | Gemini 嚴重度 | 判定 | 一句話結論 |
|---|---|---|---|
| AUD-01 | Critical | **Confirmed**（3 個問題，已修正） | 匯入時安全備份失敗仍繼續、熟悉度寫入失敗被吞掉、空白備份可覆蓋既有紀錄 |
| AUD-02 | Critical | **Partially Confirmed**（1 個問題，已修正） | XSS 驗證安全；學習報告 CSV 的計畫名稱缺少公式防護 |
| AUD-03 | Critical | Verified Safe | repo 與部署內容沒有私人資料；快取清理只動本站快取 |
| AUD-04 | High | Verified Safe＋Enhancement＋Needs Manual Verification | 範圍、更新流程正確；修正第一次開啟重複下載 96 個檔案；正式網址與實機安裝需實測 |
| AUD-05 | High | 隔離 Verified Safe；題目品質 Needs Manual Verification | 180 題待審不會出題；已匯出待審題與抽樣題給老師審查 |
| AUD-06 | High | Verified Safe（文件 1 處修正） | 排程與熟悉度規則與程式一致；學生指南一句描述錯誤已改 |
| AUD-07 | Medium | False Positive | 計畫已有每日上限與「前日 × 1.25 ＋ 3」防暴增 |
| AUD-08 | Medium | Verified Safe | 分母、去重、低樣本門檻都有規則與測試 |
| AUD-09 | Medium | Needs Manual Verification | Chromium 手機尺寸模擬沒有水平溢出；實機待測 |
| AUD-10 | Low | 監聽器 Verified Safe；列印與螢幕閱讀器 Needs Manual Verification | 切換 70 次監聽器與 DOM 節點不增加 |

## 2. Critical

### AUD-01 備份匯入與版本升級資料保護 — Confirmed

**檔案**：`lab/js/backup.js`（`applyBackup`、`importFlow`）、`lab/js/store.js`（`applyImport`、`idbWrite`）

**對照實驗**：同一組測試（`lab/tests/e2e-phase8-1.js`）分別對 v8.0.0（main）與 v8.1.0 執行。v8.0.0：W01、W02、W03 失敗；v8.1.0：全部通過。

| 問題 | v8.0.0 行為（測試證據） | v8.1.0 修正 |
|---|---|---|
| 1. 匯入前安全備份寫入失敗時仍繼續匯入 | W01：模擬安全備份寫入失敗，紀錄仍被覆蓋，萬一匯入出錯無法還原 | 安全備份必須成功才匯入；失敗時顯示「已取消匯入」、紀錄不變。沒有 IndexedDB 時改為詢問（先匯出／取消／仍要匯入） |
| 2. 熟悉度寫入 IndexedDB 失敗時錯誤被吞掉 | W02：記憶體中的熟悉度已改、資料庫沒改，畫面顯示成功；重新整理後與畫面不一致 | `applyImport` 先寫資料庫、成功後才更新記憶體與 localStorage 快照；失敗時拋出錯誤、提示「部分資料沒有成功匯入」，並可還原到匯入前 |
| 3. 空白備份可以「完整覆蓋」既有紀錄 | W03：沒有任何紀錄的備份檔（例如主畫面 App 剛安裝時匯出的檔案）覆蓋後，原本的紀錄全部消失 | 檔案沒有任何學習紀錄、裝置有紀錄時拒絕覆蓋（「已取消覆蓋」）；覆蓋前顯示「這台裝置目前已學習 N 個字義；備份檔中已學習 M 個字義」，檔案較少時加上警告並建議改用合併 |

**其他已驗證情境（v8.1.0 全部通過）**

- 舊版 v1～v6 備份、格式錯誤（3 種）、缺少必要欄位、無效資料類型、未知字義 ID、重複匯入（W04）。未知 ID 保留但不計入統計；重複匯入不累加。
- 一般學習時 IndexedDB 寫入失敗（模擬儲存空間不足）：狀態列顯示錯誤、出現一次提示，重新整理後由 localStorage 備援還原，不遺失（W05）。
- 多分頁同時標記與匯入：45 筆全部保留（W06）。
- Phase 7 → v8.1.0 升級：沿用 PR #10 的 753 筆逐筆比對（Phase 8 V29，回歸結果見測試報告）。
- `idbWrite` 在建立交易時同步拋錯（例如資料庫已關閉）也會中止交易並回報，不會留下一半寫入。

**沒有**以清除資料庫的方式修正任何問題；IndexedDB 版本仍為 1，localStorage 鍵沒有改名。

### AUD-02 XSS 與 CSV 公式注入 — Partially Confirmed

**檔案**：`lab/js/tools/csv.js`（`cell`、`FORMULA_RE = /^[=+\-@\t\r]/`）、`lab/js/analytics/report.js`、`lab/js/ui.js`（`esc`）、`lab/js/views/*.js`

- **XSS — Verified Safe**：W07 把惡意字串（`<img src=x onerror=…>`、`<script>`、`javascript:` 等）放進單字本名稱與說明、7 個筆記欄位與自訂例句、標籤名稱、學習計畫名稱、錯題筆記、教師題庫題目，再經「匯出備份 → 在新瀏覽器匯入」，開啟 20 個頁面＋筆記編輯＋教師題庫：腳本執行 0 次、注入元素 0 個，字串以純文字顯示。
- **CSV — Confirmed 1 處**：學習報告 CSV（`report.js reportCSV`）使用自己的跳脫函式，沒有公式防護；計畫名稱（學生自訂，最長 40 字）會出現在指標名稱中。v8.0.0 的 W08：`=HYPERLINK(...)：第一輪完成` 以公式形式輸出 3 次。v8.1.0 改用共用的 `csv.js cell()`，以 `=` `+` `-` `@` Tab CR 開頭的格子一律加上單引號。W08 檢查 6 份 CSV（字義、詞條、錯題、筆記、統計、學習報告）：未防護的格子 0。
- 其他 CSV（學習工具 5 種資料集）原本就使用 `csv.js`，Phase 8 U 系列已驗證。

### AUD-03 公開套件零私密資料與快取隔離 — Verified Safe

**檔案**：`lab/sw.js`、`lab/js/pwa.js`、`lab/index.html`（開機救援）、`lab/tools/build_offline.mjs`

- repo、部署內容與 ZIP 沒有學生資料、開發者個人紀錄或備份檔：Phase 8 U815 掃描＋ Phase 8.1 檢查 `git ls-files`（沒有 `.json` 備份、`.zip`、`.pdf`、截圖、測試輸出）。測試固定資料（`tests/fixtures-phase7.js`）是程式產生的假資料，網站不載入。
- 兩個完全獨立的瀏覽器環境（不同使用者設定檔、不同瀏覽器程序）：A 學習 40 個字義後，B 仍從零開始、沒有首次學習時間、單字本 0；把 A 的網址分享給 B 不帶任何紀錄（W13）。
- Service Worker 的 `activate` 只刪除名稱以 `gsat-vocab-lab-` 開頭且不是目前版本的快取；程式中沒有 `indexedDB`、`localStorage`、`sessionStorage`（Phase 8 U810 靜態檢查）。開機救援 `__gsatRepair` 只解除本範圍的 Service Worker、只刪本站快取。更新與修復都不碰學習紀錄（W14、W15）。

## 3. High

### AUD-04 GitHub Pages 子路徑與更新流程 — Verified Safe＋Enhancement

**檔案**：`lab/manifest.webmanifest`（`id`／`start_url`／`scope` 都是 `./`）、`lab/sw.js`（`SCOPE`＝註冊位置）、`lab/js/pwa.js`

- 範圍：manifest 與 Service Worker 都是相對 `./`，部署在 `/gsatvocabulary/lab/` 時範圍就是 `/gsatvocabulary/lab/`，不會影響同網域的原始 111～115 HTML 或其他頁面；SW 只處理同源且在範圍內、而且在清單中的檔案（U810）。
- 更新：新版逐檔驗證 SHA-256，全部成功才進入等待；不自動 `skipWaiting`，由學生按「立即更新」；練習中只顯示小標籤；用 sessionStorage 防止重新整理迴圈。更新途中斷網：新版安裝失敗、不留殘留快取、舊版照常使用、額外重新載入 0 次；恢復網路後再次檢查即可完成（W15）。
- **Enhancement（已修正）**：第一次開啟時 Service Worker 以 `cache:'reload'` 下載離線檔案，頁面剛載入的 96 個檔案被重複下載。改為先 `cache:'no-cache'`（ETag 304 沿用），雜湊不符才 `reload`。首次傳輸 2.38 MB → 1.28 MB（W14、`phase8.1-scale-and-performance.md`）。
- **Needs Manual Verification**：正式網址的 HTTP 標頭、iPhone／Android 實際安裝與更新（見 `phase8.1-device-verification.md`）。

### AUD-05 自動出題品質與待審題目隔離 — 隔離 Verified Safe／品質 Needs Manual Verification

**檔案**：`lab/js/quiz/bank.js`（`hasAuto`、`mockPool`、`teacherPool`）、`lab/js/quiz/validate.js`（`isUsable`）、`lab/js/quiz/builder.js`

- 待審題：熟字僻義 140 題＋學測模擬 40 題。`isUsable` 讓 pending／rejected 永遠不可用，學測模擬與教師匯入題必須 approved；`review-overrides.json` 仍是空的（沒有任何已發布的審查決定）。
- W09：所有題型 × 自訂／混合／錯題重測／弱點／學習計畫（學習分析的弱點測驗也走同一條路徑），並刻意把待審字義排在最優先，34 次組卷、共 5,926 題：熟字僻義 0、學測模擬 0；題型可用題數 rare 0、mock 0。離線時使用同一套程式，結果相同。
- 題目品質（唯一答案、誘答、詞形、語境）無法以自動測試完全保證，已匯出給英文老師審查：
  - `review/pending-180.xlsx`（含 CSV／JSON）：180 題，含題號、詞條 ID、字義 ID、單字與字義、詞性、完整題目、A～D、答案、中文字義、中文翻譯、解析、來源、審查狀態，以及「老師建議」「老師審查結果」兩欄（下拉：通過／修改後通過／不通過）。
  - `review/auto-samples.xlsx`：11 種已開放的自動題型，每種 12 題（固定亂數種子，可重現）。
- 本階段**沒有**批准任何待審題。

### AUD-06 FSRS 排程與字義獨立熟悉度 — Verified Safe

完整規則與證據見 `phase8.1-learning-rules.md`。重點：跨日以臺北午夜為界、逾期不消失、四級評價的熟悉度轉換、快速連點鎖定、復原、中斷後接續、測驗與自評分開，都有既有測試（Phase 4 S02～S24、Phase 3 F13／F14／F30）並在本次回歸通過。唯一不一致是 v8.0.0 學生指南寫「已熟練只能手動標記」，實際上智慧複習在連續成功 3 次＋穩定度 21 天時會自動升級（Howard 已確認的規則）；已修正文件。

## 4. Medium／Low

### AUD-07 計畫重排與負荷 — False Positive

`lab/js/planner/calc.js`：每日新字義＝min(⌈剩餘 ÷ 剩餘有效學習日⌉, 每日上限, ⌈前一學習日 × 1.25⌉ ＋ 3, 時間預算)。到期複習多時先保留複習時間，新字義可降到 0 並提示；連續多日未學習時，完成日期預估會標示「可能無法如期完成」並提供選項，不會產生極端學習量。測試：Phase 6 U06～U08、U10、U11、U16、U17、U26。

### AUD-08 統計分母與低樣本診斷 — Verified Safe

`lab/js/analytics/*.js`、`docs/ANALYTICS-METRICS.md`：掌握率＝已熟練 ÷ 範圍內字義；詞條與字義分開計算並去重；同字義同日只算一次；題型／詞性弱項需樣本 ≥ 20 且低 10 個百分點；作答少於 5 筆不畫正確率；高頻未學需範圍內已學 20 個字義後才判斷；新使用者全部為 0 或「—」。測試：Phase 7 U01～U19；Phase 6 U27、Phase 8.1 W13（新使用者從零開始）。

### AUD-09 實機螢幕與手勢 — Needs Manual Verification

Chromium 手機尺寸模擬（390×844、360×740）：各頁面水平溢出 0（Phase 8 V 系列、Phase 8.1 W12）、底部導覽與安全區域使用 `env(safe-area-inset-*)`、單字卡滑動與頁面捲動以方向判斷分開（Phase 3）。**這些都不是 iPhone 或 Android 實機測試**，實機項目列在 `phase8.1-device-verification.md`。

### AUD-10 監聽器生命週期與輔助技術 — 部分 Verified Safe

- W16：14 個頁面來回切換 5 輪（70 次）：window／document／#main 事件監聽器 25／6／1 不變；DOM 節點 2,288 → 2,288；JS 記憶體 +4%。（測試過程中曾看到節點數成長，查明是測試工具保留元素控制代碼造成，網站本身沒有記憶體洩漏。）
- 實體 A4 列印、螢幕閱讀器（VoiceOver／TalkBack／NVDA）需人工確認。

## 5. 問題修正清單（Bug／Fix List）

| # | 嚴重度 | 問題 | 檔案 | 修正 | 驗證 |
|---|---|---|---|---|---|
| B1 | Critical | 安全備份失敗仍繼續匯入 | `js/backup.js` | 安全備份必須成功；沒有 IndexedDB 時詢問 | W01（v8.0.0 失敗 → v8.1.0 通過） |
| B2 | Critical | 匯入時熟悉度寫入失敗被吞掉，記憶體與資料庫不一致 | `js/store.js`、`js/backup.js` | 先寫資料庫，成功才更新記憶體；失敗拋錯並可還原 | W02（同上） |
| B3 | Critical | 空白備份可完整覆蓋既有紀錄 | `js/backup.js` | 拒絕空白覆蓋；覆蓋前顯示已學習字義數比較 | W03（同上） |
| B4 | High | 學習報告 CSV 計畫名稱沒有公式防護 | `js/analytics/report.js` | 改用共用 `csv.js cell()` | W08（同上） |
| B5 | Medium | 第一次開啟重複下載 96 個離線檔案（多 1.1 MB） | `sw.js` | 先 `no-cache`（304 沿用），雜湊不符才 `reload` | W14、傳輸量量測 |
| B6 | Medium | 一般學習時寫入失敗只在狀態列顯示，學生不易察覺 | `js/app.js` | 出現一次明確提示，建議立即匯出備份 | W05 |
| B7 | Low | `idbWrite` 建立交易時同步拋錯不會中止交易 | `js/store.js` | try/catch＋`tx.abort()` | W02、W05 |
| D1 | 文件 | 學生指南「已熟練只能手動標記」與程式不符 | `docs/STUDENT-GUIDE.md` | 改寫學生指南 | 人工核對 |

## 6. 新增的資料保護功能（Phase 8.1 要求）

- 首次使用匯入入口（空白裝置的首頁）：「如果妳之前已經使用過 GSAT Vocabulary Lab，可以匯入原本的學習紀錄，繼續先前的學習進度。」主畫面 App 模式另外說明 iPhone／iPad 儲存空間分開、沒有自動跨裝置同步（W10）。
- 安裝前備份提醒（個人設定 → 離線與 App，附「匯出備份」按鈕）、共用電腦提醒、建議固定使用同一學習環境（W12）。
- 定期備份提醒：預設每 7 天，可改 14／30 天或關閉；首頁一行提醒附「立即備份」（W11）。
- 寫入失敗提示（B6）、空白覆蓋保護（B3）、覆蓋前比較（B3）。
