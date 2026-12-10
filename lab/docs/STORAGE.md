# 學習紀錄資料結構（Phase 2）

GSAT Vocabulary Lab 免登入，學習紀錄只儲存在使用者自己的瀏覽器中，不會上傳到任何伺服器。
所有儲存名稱都使用本專案專屬名稱，避免與同一網域（例如同一個 GitHub Pages 帳號下的其他網站）衝突：

- IndexedDB 資料庫：`gsat-vocabulary-lab`
- localStorage 鍵：一律以 `gsatVocabLab.` 開頭

> **Phase 2.1（網站 v2.1.0）**：沒有新增或修改任何儲存空間、資料表、鍵名或匯出格式。
> 網站版本與開發者署名放在程式碼 `lab/js/site.js`，不寫入學習紀錄；從 Phase 2 升級後既有紀錄完整沿用。

紀錄一律以 Phase 1 字庫的永久 ID 為鍵，所以網站或字庫更新（例如加入 116 學測）時，既有紀錄仍能對應到原本的詞條與字義，不會被清除：

| 紀錄 | 鍵 | 來源 |
|---|---|---|
| 詞條收藏 | `entryId`（例：`E00012`） | `lab/data/lexicon.json` → `entries[].entryId` |
| 字義熟悉度、字義收藏、學習時間 | `senseId`（例：`R111-0001-O`、`R111-0001-X1`） | `entries[].senses[].senseId` |

## 1. 熟悉度數值與計算規則

| 值 | 名稱 | 簡稱 |
|---|---|---|
| 0 | 尚未學習 | 未學 |
| 1 | 不熟悉 | 不熟 |
| 2 | 模糊印象 | 模糊 |
| 3 | 大致熟悉 | 大致 |
| 4 | 已熟練 | 熟練 |

數值定義在 `lab/js/levels.js`，**不可更改既有數值的意義**，否則會影響已儲存的紀錄。

熟悉度只記錄在「字義」上；詞條的熟悉度一律即時計算（`lab/js/progress.js`）：

1. 未標記的字義視為「尚未學習」（0）。
2. 詞條熟悉度＝該詞條所有字義中**最低**的熟悉度。每個字義都達到某一級，詞條才算達到那一級。
3. 已學習詞條＝至少有一個字義標記為 1 以上。**單純瀏覽、展開、開啟詳細內容都不會寫入任何熟悉度。**
4. 已熟練詞條＝所有字義都是 4。
5. 字義掌握率＝已熟練字義數 ÷ 全部字義數（2,616）。
6. 收藏與熟悉度各自獨立；「已收藏詞條」＝詞條本身或其任一字義被收藏。

## 2. 主要儲存：IndexedDB `gsat-vocabulary-lab`（版本 1）

### `entryStates`（keyPath `id`）

```json
{ "id": "E00012", "fav": true, "favAt": 1765384800123, "updatedAt": 1765384800123 }
```

### `senseStates`（keyPath `id`，索引 `entryId`）

```json
{
  "id": "R111-0001-X1",
  "entryId": "E00012",
  "level": 2,
  "fav": false,
  "favAt": null,
  "firstStudiedAt": 1765384700000,
  "lastStudiedAt": 1765384800456,
  "updatedAt": 1765384800456
}
```

- `firstStudiedAt`：第一次標記為 1 以上的時間；`lastStudiedAt`：最近一次標記（或變更等級）的時間。
- 取消標記（改回 0）時兩者都清空，該字義回到「尚未學習」。
- `updatedAt` 為毫秒時間戳，用來在 IndexedDB、localStorage 備援、匯入檔與其他分頁之間判斷哪一筆較新。

### 預留資料表（Phase 2 只建立、不寫入）

為後續階段預先建立，日後新增功能時不需要升級資料庫版本、也不會影響現有紀錄：

| Object store | keyPath／索引 | 預定用途 |
|---|---|---|
| `reviewStates` | `senseId`；索引 `due` | 智慧間隔複習：每個字義的下次複習時間、間隔、難度 |
| `reviewLogs` | `logId`（自動遞增）；索引 `senseId`、`at` | 單字卡／複習作答紀錄 |
| `quizResults` | `resultId`（自動遞增）；索引 `at` | 自我測驗成績與錯題 |
| `studyPlans` | `id` | 學習計畫 |
| `wordLists` | `id` | 自訂單字本 |
| `meta` | `key` | 資料遷移版本等內部資訊 |

## 3. 備援與介面狀態：localStorage

| 鍵 | 內容 |
|---|---|
| `gsatVocabLab.progressBackup.v1` | 學習紀錄精簡快照（每次變更後約 0.25 秒寫入；切換分頁或關閉時立即寫入） |
| `gsatVocabLab.settings.v1` | 個人顯示設定：`theme`（system／light／dark）、`fontScale`（sm／md／lg／xl）、`viewMode`（card／list／compact）、`showWord`、`showMeaning`、`showPos`、`showExEn`、`showExZh`、`showExtended`、`showSource`、`expandAll` |
| `gsatVocabLab.ui.v1` | 上次使用的搜尋、篩選與排序條件（字庫頁 `library`、我的單字本 `my` 各自保存） |
| `gsatVocabLab.lastView.v1` | 最近瀏覽位置：`{ view, entryId, headword, at }`（只記錄位置，不影響熟悉度） |

快照格式（`v: 2`）：

```json
{
  "v": 2,
  "savedAt": 1765384800999,
  "e": { "E00012": [1, 1765384800123, 1765384800123] },
  "s": { "R111-0001-X1": [2, 0, 1765384700000, 1765384800456, 1765384800456, "E00012", null] }
}
```

- `e`：`[fav(0/1), favAt, updatedAt]`
- `s`：`[level, fav(0/1), firstStudiedAt, lastStudiedAt, updatedAt, entryId, favAt]`
- 仍可讀取早期開發版的 `v: 1` 快照。

### 啟動時的對齊流程

1. 讀取 IndexedDB 與 localStorage 快照。
2. 同一個 ID 以 `updatedAt` 較新的一筆為準。
3. 只存在於快照中的紀錄寫回 IndexedDB；IndexedDB 較完整時重寫快照。

因此只要兩者之一仍存在，紀錄就能完整還原（已用自動化測試驗證）。瀏覽器不支援 IndexedDB 時，自動改以 localStorage 單獨保存。
網站也會呼叫 `navigator.storage.persist()`，請瀏覽器盡量不要自動清除本站資料。

### 跨分頁同步與復原

- 同一瀏覽器開啟多個分頁時，透過 `BroadcastChannel('gsat-vocabulary-lab')` 通知其他分頁重新讀取，收藏與熟悉度即時同步。
- 每次標記、收藏、批次操作都會記錄修改前狀態，可「復原」最多 50 步（只保存在目前分頁的記憶體中）。復原會以新的時間戳寫回，確保合併匯入時以復原後為準。

## 4. 匯出／匯入檔（JSON）

```json
{
  "format": "gsat-vocabulary-lab/progress",
  "formatVersion": 1,
  "app": { "name": "GSAT Vocabulary Lab", "phase": 2 },
  "exportedAt": "2026-12-10T09:30:00.000Z",
  "dataset": { "dataset": "gsat", "schemaVersion": "1.0.0", "dataVersion": "1.0.0", "entries": 868, "senses": 2616 },
  "idScheme": { "entry": "entryId（例：E00012）", "sense": "senseId（例：R111-0001-O）" },
  "counts": { "entries": 1, "senses": 3 },
  "entries": [ { "id": "E00012", "fav": true, "favAt": 1765384800123, "updatedAt": 1765384800123 } ],
  "senses": [ { "id": "R111-0001-X1", "entryId": "E00012", "level": 2, "fav": false, "favAt": null,
                "firstStudiedAt": 1765384700000, "lastStudiedAt": 1765384800456, "updatedAt": 1765384800456 } ],
  "settings": { "theme": "system", "fontScale": "md", "viewMode": "card", "showWord": true }
}
```

匯入時的驗證：

- `format` 必須是 `gsat-vocabulary-lab/progress`；`formatVersion` 必須是 1 以上、且不大於網站支援的版本（版本較新時要求先更新網站）。
- 必須有 `entries` 與 `senses` 陣列；詞條 ID 必須符合 `E` ＋數字、字義 ID 必須符合 `R年度-序號-O／X序號`、熟悉度必須是 0～4，不符合的紀錄略過並顯示筆數。
- 檔案不是 JSON 或超過 20 MB 時直接拒絕，現有紀錄不受影響。
- ID 不在目前字庫中的紀錄仍會保留，待字庫更新後可再次對應。

匯入方式：

- **合併**：同一個 ID 保留 `updatedAt` 較新的一筆，其他紀錄不受影響。
- **覆蓋**：先清除目前所有紀錄，再匯入檔案內容（需再次確認）。
- 可選擇是否一併套用檔案中的顯示設定與主題。

清除紀錄：刪除 IndexedDB 紀錄、localStorage 快照與最近瀏覽位置；顯示設定保留。需在第二個對話框輸入「清除」才會執行。
