# Phase 8.1 測試與回歸報告

> 網站 v8.1.0｜測試日期 2026-12-11～12｜環境：Linux 容器、Node.js 22、Playwright Chromium（無頭）、本機 `python3 -m http.server` 與本機模擬 GitHub Pages 伺服器
>
> **重要**：所有瀏覽器測試都在 Chromium 執行；手機尺寸是 Chromium 模擬，**不是** iPhone 或 Android 實機測試。正式網址無法從測試環境連線，沒有測試。

## 1. 結果總覽

| 類別 | 項目 | 結果 | 性質 |
|---|---|---|---|
| Phase 8.1 端對端 | `e2e-phase8-1.js` W01～W18 | **18／18 通過** | 實測（Chromium） |
| v8.0.0 對照 | 同一組 W01、W02、W03、W08 對 v8.0.0 執行 | **0／4 通過**（證實問題存在） | 實測（Chromium） |
| 單元測試 | `unit-phase3.mjs`～`unit-phase8.mjs` | 16＋24＋25＋27＋26＋20＝**138／138 通過** | 實測（Node.js） |
| 介面用字 | `check-ui-text.mjs`（95 個檔案） | 通過：沒有「你」「您」，署名正確 | 程式檢查 |
| 字庫 | `verify_lexicon.py` 12 項、`build_lexicon.py --check` | 12／12 通過；error 0、warning 16（與 Phase 1 相同）；所有輸出為最新 | 實測 |
| 離線清單 | `build_offline.mjs --check` | 通過：v8.1.0 build 42595abdba34，核心 112 檔、題庫 12 檔 | 程式檢查 |
| 端對端回歸 | Phase 2、2.1、3、4、5、6、7、8 | 43＋18＋30＋24＋24＋28＋28＋39＝**234／234 通過**（第一次執行 2 項因版本格式寫死而失敗，修正測試後重跑通過，見第 3 節） | 實測（Chromium） |
| 傳輸量與時間 | `measure-phase8-1.js` | 見 `phase8.1-scale-and-performance.md` | 模擬 |
| 流量估算 | 300～2,000 人 | 見同上第 4 節 | 理論 |
| 規則核對 | AUD-06～08 | 見 `phase8.1-learning-rules.md`、`phase8.1-audit-report.md` | 程式碼審查 |
| 實機 | iPhone、Android、學校電腦、列印、螢幕閱讀器 | **未測試**，清單見 `phase8.1-device-verification.md` | 待實機 |

## 2. Phase 8.1 端對端測試（W01～W18）

| 編號 | 項目 | v8.0.0 | v8.1.0 |
|---|---|---|---|
| W01 | 匯入前安全備份寫入失敗 → 取消匯入、紀錄不變 | ❌ 紀錄被改變 | ✅ |
| W02 | 匯入時熟悉度寫入 IndexedDB 失敗 → 提示、記憶體與資料庫一致、可還原 | ❌ 記憶體改了、資料庫沒改、沒有提示 | ✅ |
| W03 | 空白備份不能完整覆蓋；合併空白不改變；覆蓋前比較已學習字義數 | ❌ 紀錄被清空 | ✅ |
| W04 | v1 備份、格式錯誤 3 種、缺欄位、無效類型、未知 ID、重複匯入 | — | ✅ |
| W05 | 一般學習時 IndexedDB 寫入失敗：提示一次、重新整理後由 localStorage 還原 15 筆 | — | ✅ |
| W06 | 兩個分頁交錯標記＋合併匯入：45 筆全部保留 | — | ✅ |
| W07 | XSS：20 個頁面＋筆記編輯＋教師題庫，經備份匯入到新瀏覽器：腳本執行 0、注入元素 0 | — | ✅ |
| W08 | CSV 公式注入：6 份 CSV，未防護的格子 0 | ❌ 學習報告 3 格未防護 | ✅ |
| W09 | 待審 180 題：34 次組卷（自訂／混合／錯題重測／弱點／學習計畫）共 5,926 題，待審 0 | — | ✅ |
| W10 | 首次使用匯入入口：指定文字、App 模式說明、匯入後消失、「我是第一次使用」後不再出現 | — | ✅ |
| W11 | 備份提醒預設 7 天（第 6 天不提醒、第 8 天提醒），14／30／關閉；立即備份；提醒高度 54 px | — | ✅ |
| W12 | 安裝前備份、共用電腦提醒、沒有自動同步說明、建議固定環境；水平溢出 0 | — | ✅ |
| W13 | 兩個完全獨立的瀏覽器環境：A 學習 40 個字義，B 從零開始、沒有首次學習時間；分享網址不帶紀錄 | — | ✅ |
| W14 | 第一次開啟 1,177 KB、重複下載 0、304 共 96 個；更新只下載 6 個有變更的檔案；紀錄保留 | — | ✅ |
| W15 | 更新途中斷網：不留殘留快取、舊版照常、額外重新載入 0；恢復網路後完成更新 | — | ✅ |
| W16 | 14 個頁面切換 70 次：監聽器 25／6／1 不變、DOM 節點 2,288 → 2,288、JS 記憶體 +4% | — | ✅ |
| W17 | 版本一致（頁尾、關於本站、sw.js、更新紀錄）；署名三行 | — | ✅ |
| W18 | 整個過程沒有非預期 JavaScript 錯誤、沒有外部連線 | — | ✅ |

（v8.0.0 欄只對照會受修正影響的 4 項；「—」表示未對照。）

執行：`node lab/tests/e2e-phase8-1.js http://localhost:8000/lab/ lab/data/lexicon.json <輸出資料夾>`（約 6 分鐘；`ONLY=W01,W02` 只跑指定項目）。對照舊版時把 main 的 `lab/` 放在另一個網址，第三個參數改為舊版的 `lexicon.json`。

## 3. 回歸測試細節

| 測試 | 結果 | 備註 |
|---|---|---|
| `e2e-phase2.js` | 43／43 | |
| `e2e-phase2-1.js` | 18／18 | |
| `e2e-phase3.js` | 30／30 | 單字卡熟悉度規則 F13、F14、F30 |
| `e2e-phase4.js` | 24／24 | R23 第一次失敗：版本格式只接受「Phase 8」不接受「Phase 8.1」；測試改為接受小數版本後通過 |
| `e2e-phase5.js` | 24／24 | 未附 Phase 4 舊版，Z25 升級測試不執行（Phase 5 時已驗證） |
| `e2e-phase6.js` | 28／28 | |
| `e2e-phase7.js` | 28／28 | |
| `e2e-phase8.js`（附 Phase 7 舊版 `_old-main/lab`） | 39／39 | V22 第一次失敗：預期「資料與隱私」說明 10 點，v8.1.0 新增 2 點；測試改為與 `settings.js` 的清單比對後通過。**V29：v7.0.0 → v8.1.0 升級逐筆比對 753 筆（entryStates 1、meta 26、quizResults 126、reviewLogs 280、reviewStates 136、senseStates 176、studyPlans 1、localStorage 7），遺失或改變 0 筆**；V30～V32 更新、更新失敗、修復都通過 |

其他因版本號修改的測試：`unit-phase8.mjs` U809（接受 8.x 版本）、`e2e-phase8.js` V25／V30～V32（更新測試的版本由目前版本推算）。

## 4. 資料保護核對

- `111gsat.html`～`115gsat.html`、`lab/data/lexicon.json`、`lab/data/quiz/`、`lab/data/id-registry.json` 與 main 完全相同（`git diff --quiet origin/main` 通過）。
- SHA-256 前 12 碼：111 `fee71947e607`、112 `35f07fb1ced4`、113 `87f837a3e4ac`、114 `c9b12aa5cd20`、115 `6663247ac7b7`、lexicon `72f5b02a97fb`。
- 868 詞條、2,616 字義；ID 新編 0、停用 0（`build_lexicon.py --check`）。
- 熟字僻義 140 題、學測模擬 40 題仍待審，`review-overrides.json` 沒有任何決定（W09、U816）。
- 首頁收合（Phase 8 V01、V02）、署名（Designed & Developed by Howard Chang／Kaohsiung Girls' Senior High School／Every word brings you one step closer.，W17）、「妳」（`check-ui-text.mjs`、Phase 4 R23）。

## 5. 測試過程中發現並排除的假問題

- W16 第一次執行時 DOM 節點每輪增加約 840 個。以 v8.0.0／v8.1.0 對照與 heap snapshot 查明：Playwright `waitForSelector` 回傳的元素控制代碼讓舊畫面留在記憶體，**網站本身沒有洩漏**。測試改用 `waitForFunction` 後，節點數 2,288 → 2,288。

## 6. 未測試（需要實機或人工）

iPhone／iPad Safari 與主畫面 App、Android Chrome 與安裝、Firefox、學校電腦與還原卡、正式網址的回應標頭與傳輸量、實體 A4 列印、VoiceOver／TalkBack／NVDA、實際語音、輸入法。清單與步驟：`phase8.1-device-verification.md`。
