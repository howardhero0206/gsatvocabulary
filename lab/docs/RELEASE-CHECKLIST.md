# 正式上線前檢查清單（v8.0.0 起每次發布使用；v8.1.0 更新）

## A. 合併 PR 前（開發者）

- [ ] 版本號：`lab/js/site.js` 的 `SITE.version` 已更新；`lab/data/changelog.json` 最上方有同版本紀錄與更新內容。
- [ ] `node lab/tools/build_offline.mjs` 已執行，`node lab/tools/build_offline.mjs --check` 通過，`lab/sw.js` 已一起提交。
- [ ] 單元測試全部通過：`node lab/tests/unit-phase3.mjs` ～ `unit-phase8.mjs`、之後各版本的 `unit-phase8-2*.mjs`、`unit-v8-*.mjs`（v8.4.1 起含 `unit-v8-4-1.mjs`；v8.8.0 起含 `unit-v8-8-0.mjs`）、`node lab/tests/check-ui-text.mjs`。
- [ ] 端對端測試全部通過：`e2e-phase2.js`、`e2e-phase2-1.js`、`e2e-phase3.js` ～ `e2e-phase8.js`（Phase 8 建議附舊版資料夾，跑實際升級）、`e2e-phase8-1.js`（W01～W18：匯入失敗保護、空白覆蓋、XSS、CSV、待審題、首次匯入入口、備份提醒、兩個獨立環境、離線下載量、斷網更新、長時間使用）。之後各版本的 `e2e-phase8-2.js`、`e2e-phase8-2-1.js`、`e2e-v8-2-2.js` ～ `e2e-v8-8-0.js` 也要一起跑（各自會從 git 取出舊版做升級比對）。
- [ ] 傳輸量沒有意外增加：`node lab/tests/measure-phase8-1.js lab <輸出資料夾> <標籤>`，第一次開啟約 1.3 MB（gzip）、重複下載 0。
- [ ] 資料保護：`lexicon.json`、`data/quiz/*`、`111gsat.html`～`115gsat.html` 與 main 相同（U819）；待審題庫仍為待審（U816）。
- [ ] 沒有開發者紀錄被打包：網站檔案中沒有備份檔、測試紀錄（U815）；新使用者從空白開始（V33）。
- [ ] 沒有外部連線、追蹤或 CDN（U814、V37）。
- [ ] 介面用字：「妳」、署名完整（check-ui-text）。
- [ ] README、CHANGELOG、相關 docs 已更新。

## B. 合併後（GitHub Pages 部署完成，約 1～2 分鐘）

- [ ] 開啟 https://howardhero0206.github.io/gsatvocabulary/lab/ ，頁尾版本正確。
- [ ] 「個人設定 → 離線與 App」：離線準備完成、版本與 build 正確。
- [ ] DevTools → Application：Service Worker scope 為 `/gsatvocabulary/lab/`；Cache Storage 只有一個 `gsat-vocab-lab-<版本>-<build>`。
- [ ] 已開啟舊版的分頁：30 分鐘內（或按「檢查更新」）出現更新提示；「立即更新」後版本正確、紀錄保留。
- [ ] `111gsat.html`～`115gsat.html` 仍可正常開啟（不受 Service Worker 影響）。
- [ ] 手機實機（iPhone Safari、Android Chrome）與學校電腦：依 `reports/phase8.1-device-verification.md` 的 A～D 項確認。
- [ ] 列印講義（v8.7.1 起）：學習工具 → 列印講義 → 範圍「多義字」、版型「考前重點清單」，預覽與列印預覽中單字（例：accommodation）都在同一行，「年度數」「熟悉度」標題是一行。
- [ ] 資料與版本（v8.7.0 起）：學習總覽標題右側顯示新版本號；舊版分頁按膠囊 →「檢查更新」後膠囊變成「有新版本」，「立即更新」後膠囊顯示新版本號、紀錄保留。
- [ ] feature 的用法（v8.8.0 起）：字庫搜尋 `feature` 只有 4 種用法；及物義列出 112、114、115 的出處與例句；在 114 篩選把及物義標「不熟」，切到 112、115 篩選仍是「不熟」；`node lab/tools/build_canonical.mjs --check` 通過。
- [ ] 自我測驗設定頁（v8.5.0 起）：手機依序為測驗範圍、測驗方式、題數與時間；「更多範圍條件」預設收合；下方浮動列可改題數並開始，捲到頁尾時隱藏、只留完整面板。
- [ ] 字庫搜尋（v8.4.1 起）：搜尋 `secure`，第一張卡片是 secure（mechanism 在後面），筆數下方有「依符合程度排列…」小字。
- [ ] 學習總覽（v8.4.0 起）：手機首頁依序為學習時間、四格、接續學習、四個捷徑、「展開詳細學習統計」；底部導覽為總覽／字庫／單字卡／複習／測驗／更多；未交卷的測驗會出現「繼續作答」。
- [ ] 發音（v8.3.2 起；v8.3.4 起靜音模式下不出聲屬正常）：iPhone／iPad 關閉靜音後按一次單字卡喇叭、聽音辨義第一張自動播放、自我測驗聽力題自動播放與「重播發音」（含從主畫面圖示開啟）；Android Chrome 同上；從 LINE 開啟時語音設定頁出現改用瀏覽器提醒（步驟見 `docs/v8.3.2-notes.md` 第 6 節）。

## B2. 全高三開放前（v8.1.0 起）

- [ ] 公告學生指南（`docs/STUDENT-GUIDE.md`）或 LINE 精簡版（`docs/STUDENT-GUIDE-LINE.md`）。
- [ ] 提醒學生：iPhone Safari 與主畫面 App 紀錄分開；加入主畫面前先匯出備份；固定使用同一學習環境。
- [ ] 學校電腦若有還原卡，提醒學生改用手機或每次備份。
- [ ] 考試前一週避免發布新版；修正累積後一次發布（每次更新的總流量見 `reports/phase8.1-scale-and-performance.md`）。
- [ ] 非必要不修改 `data/lexicon.json`（每次修改所有裝置都要重新下載約 0.5 MB）。

## C. 如果更新出問題

- 學生端：設定頁「修復離線檔案」或救援提示的「修復」只會移除本網站的快取與 Service Worker，不會刪除學習紀錄。
- 開發端：修正後重新執行 `build_offline.mjs` 並發布新版本（不要手動修改 `sw.js` 的清單）。新版安裝失敗時，學生會繼續使用目前版本，不會白畫面。
- 緊急停用 Service Worker：發布一個新版 `sw.js`，在 `activate` 中 `self.registration.unregister()` 並只刪除 `gsat-vocab-lab-` 快取（不要刪除 IndexedDB／localStorage）。

## D. 正式版（結束 Beta）時

- [ ] `js/site.js` 的 `beta` 改為 `false`。
- [x] 設定意見回饋 Google 表單網址（`feedbackUrl`，只接受 `docs.google.com/forms` 或 `forms.gle`）。v8.3.1 已設定 `https://forms.gle/LWhMEf1NcKW7ajgT8`。
- [ ] 回覆 `phase8-notes.md` 第 3 節與 Phase 4～7 的待確認事項。
- [ ] 熟字僻義與學測模擬題完成教師審查後，經 PR 更新 `data/quiz/review-overrides.json`。
