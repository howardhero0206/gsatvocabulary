# Phase 8.1 修改說明：全高三正式發布前的品質審查與穩定性強化

> 網站 v8.0.0 → **v8.1.0**（Beta）｜分支 `feature/phase-8.1-release-readiness`（由 main `fe093ec`，已含 PR #9、#10）｜2026-12-11～12
>
> 本階段不新增學習功能。依 Howard 指示：Phase 9 Firebase 延後；不使用 Google 登入、雲端資料庫、後端、付費 API、第三方追蹤；維持 GitHub Pages＋IndexedDB＋localStorage＋PWA，免費、免登入。

## 1. 一頁摘要

- Gemini 報告 10 項逐一核查：**確認 4 個實際問題並修正**（匯入資料保護 3 項、學習報告 CSV 公式注入 1 項），1 項效能改善（第一次開啟重複下載 96 個檔案），其餘驗證安全、誤報或需實機確認。詳見 `reports/phase8.1-audit-report.md`。
- iPhone Safari 25／29 與主畫面 App 0／0：**iOS 的設計**（儲存空間分開），不是網站錯誤。新增首次使用匯入入口、安裝前備份提醒、7 天備份提醒、共用電腦與 Safari 7 天規則提醒。詳見 `reports/phase8.1-data-safety.md`。
- 傳輸量（本機模擬 GitHub Pages）：第一次開啟 2.38 MB → **1.28 MB**；再次開啟 0；一般更新 15～196 KB。
- 800 人：一般情況第一個月約 1.8 GB、保守約 23 GB；2,000 人保守約 58 GB；都在 GitHub Pages 每月 100 GB 軟性上限內，**不需要更換架構**（理論估算）。詳見 `reports/phase8.1-scale-and-performance.md`。
- 測試：Phase 8.1 W01～W18 18／18；單元 138／138；端對端回歸 234／234；字庫驗證 12／12。詳見 `reports/phase8.1-test-report.md`。
- 字庫、ID、題庫、原始 111～115 HTML、IndexedDB 版本、localStorage 鍵名都沒有變更。

## 2. 交付清單（對應 Phase 8.1 指示第十九節）

| # | 交付 | 位置 |
|---|---|---|
| 1 | AUD-01～10 核查報告 | `reports/phase8.1-audit-report.md` 第 1～4 節 |
| 2 | 問題與修正清單 | 同上第 5 節 |
| 3 | 800 人使用評估 | `reports/phase8.1-scale-and-performance.md` 第 4.3 節 |
| 4 | 300～2,000 人每月流量表 | 同上第 4.2 節 |
| 5 | 大小與傳輸量統計 | 同上第 1、2 節 |
| 6 | 修改前後效能比較 | 同上第 2、3 節 |
| 7 | PWA 快取與更新說明 | `PWA.md`（第 4、10 節更新） |
| 8 | 資料安全報告 | `reports/phase8.1-data-safety.md` |
| 9 | 180 題待審 Excel＋JSON | `review/phase8.1/pending-180.{xlsx,csv,json}` |
| 10 | 已開放題型抽樣 | `review/phase8.1/auto-samples.{xlsx,csv,json}`（11 種 × 12 題） |
| 11 | 16 個字庫 warning | `review/phase8.1/lexicon-warnings-16.{xlsx,csv,json,md}` |
| 12 | FSRS 與熟悉度規則 | `reports/phase8.1-learning-rules.md` |
| 13 | 學生使用指南 | `STUDENT-GUIDE.md` |
| 14 | LINE 精簡版 | `STUDENT-GUIDE-LINE.md` |
| 15 | 發布檢查清單 | `RELEASE-CHECKLIST.md` |
| 16 | 實機與人工確認項目 | `reports/phase8.1-device-verification.md` |
| 17 | 測試與回歸結果 | `reports/phase8.1-test-report.md` |
| 18 | 修改檔案清單 | 本文件第 4 節 |
| 19 | README＋CHANGELOG | `lab/README.md`、`lab/CHANGELOG.md` |
| 20 | 完整網站 ZIP | 專案檔案 `phase8.1/gsatvocabulary-phase8.1-v8.1.0.zip` |

## 3. 待 Howard 確認

1. **16 個字庫 warning**（同一張詞卡內字義文字重複，例如 associate、settlement、firm…）：建議維持現狀（不刪除、不合併 ID）。影響：字義統計多 16 個，不影響出題（沒有任何一題同時把兩個重複字義放進選項）與高頻統計。若要合併，需另開 PR 並處理已存在的學生紀錄。檔案有「Howard 決定」欄。
2. **180 題待審**：請英文老師在 `pending-180.xlsx` 填寫「老師審查結果」。審查後由 PR 更新 `data/quiz/review-overrides.json` 才會開放；本階段沒有批准任何題目。
3. **共用電腦提醒**（Phase 8 的提問尚未回覆，依專案指示先加入）：文字在「個人設定 → 資料與隱私」的說明清單（共 12 點）中，請確認用字與位置。
4. **單字卡與智慧複習對已熟練字義的降級不同**：單字卡「不確定」→ 模糊印象（2）；智慧複習「困難」→ 大致熟悉（3）。兩者都是既有規則，本階段沒有改；是否要統一？
5. **首次使用匯入卡片**：只在沒有任何紀錄的裝置出現，按「我是第一次使用」或有紀錄後永久隱藏。是否需要調整文字或位置（目前在新手指南卡片上方）？
6. **意見回饋 Google 表單網址**仍未提供；設定入口保留，未設定時不顯示連結。
7. **Beta 標示**維持；正式版時把 `js/site.js` 的 `beta` 改為 `false`。
8. Phase 4～8 既有待確認事項（Phase 8 審查摘要第 12 節的 27 項）沒有更動；其中「14 天備份提醒」已依本階段指示改為預設 7 天（可調整或關閉）。

## 4. 修改檔案

**網站程式（學生會下載）**

| 檔案 | 修改 |
|---|---|
| `js/backup.js` | 安全備份必須成功才匯入、沒有 IndexedDB 時詢問；空白覆蓋保護與已學習字義數比較；首次使用匯入卡片；提醒間隔 7／14／30／關閉、首頁「立即備份」 |
| `js/store.js` | `applyImport` 先寫 IndexedDB 再更新記憶體，失敗拋錯；`idbWrite` 同步錯誤中止交易 |
| `js/app.js` | 寫入失敗時出現一次明確提示 |
| `js/views/home.js` | 首頁加入首次使用匯入卡片 |
| `js/views/settings.js` | 資料與隱私新增 2 點（共用電腦、Safari 7 天規則），iPhone 說明改寫；離線與 App 加入安裝前備份；提醒間隔選單 |
| `js/analytics/report.js` | 學習報告 CSV 改用共用的公式防護 |
| `css/mine.css` | 首次匯入卡片、安裝前備份提示樣式 |
| `sw.js` | 離線檔案先 `no-cache` 再 `reload`；清單重建（v8.1.0 build 42595abdba34） |
| `js/site.js`、`data/changelog.json` | v8.1.0、Phase 8.1、更新紀錄 |

**測試與工具（學生不會下載）**：新增 `tests/e2e-phase8-1.js`、`tests/measure-phase8-1.js`、`tools/export_review.mjs`、`tools/export_review_xlsx.py`；修改 `tests/e2e-phase4.js`（R23）、`tests/e2e-phase8.js`（V22、V25、V29～V32 版本推算）、`tests/unit-phase8.mjs`（U809）。

**文件**：新增 `docs/phase8.1-notes.md`、`docs/STUDENT-GUIDE-LINE.md`、`docs/reports/phase8.1-*.md`（6 份）、`docs/review/phase8.1/`（10 個檔案）；修改 `README.md`、`CHANGELOG.md`、`docs/STUDENT-GUIDE.md`、`docs/PWA.md`、`docs/RELEASE-CHECKLIST.md`、`docs/STORAGE.md`（backupMeta 新欄位）。

**沒有修改**：`111gsat.html`～`115gsat.html`、`data/lexicon.json`、`data/id-registry.json`、`data/years/*`、`data/quiz/*`、`manifest.webmanifest`、IndexedDB 結構。

## 5. 接續紀錄（若需要繼續）

全部項目已完成。重跑方式：

```bash
python3 -m http.server 8000      # 在 repo 根目錄
node lab/tools/build_offline.mjs --check
for n in 3 4 5 6 7 8; do node lab/tests/unit-phase$n.mjs; done
node lab/tests/e2e-phase8-1.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/e2e81
git archive db7effe lab | tar -x -C _old-main   # Phase 7 舊版，供 V29 升級比對
node lab/tests/e2e-phase8.js http://localhost:8000/lab/ lab/data/lexicon.json /tmp/e2e8 _old-main/lab
node lab/tests/measure-phase8-1.js lab /tmp/measure after
node lab/tools/export_review.mjs lab/docs/review/phase8.1 12 && python3 lab/tools/export_review_xlsx.py lab/docs/review/phase8.1
```
