# 學習紀錄資料結構（Phase 2 起；Phase 3 更新）

GSAT Vocabulary Lab 免登入，學習紀錄只儲存在使用者自己的瀏覽器中，不會上傳到任何伺服器。
所有儲存名稱都使用本專案專屬名稱，避免與同一網域（例如同一個 GitHub Pages 帳號下的其他網站）衝突：

- IndexedDB 資料庫：`gsat-vocabulary-lab`
- localStorage 鍵：一律以 `gsatVocabLab.` 開頭

> **Phase 2.1（網站 v2.1.0）**：沒有新增或修改任何儲存空間、資料表、鍵名或匯出格式。
> 網站版本與開發者署名放在程式碼 `lab/js/site.js`，不寫入學習紀錄；從 Phase 2 升級後既有紀錄完整沿用。
>
> **Phase 3（網站 v3.0.0，互動單字卡）**：**沒有升級資料庫版本、沒有更動任何既有紀錄的格式**，不需要資料遷移。
> 新增的資料只寫入 Phase 2 已預留的 `reviewLogs`、`meta` 資料表與三個新的 localStorage 鍵（見第 5 節）；
> 單字卡的評價直接寫入原本的 `senseStates.level`，所以字庫、我的單字本與學習總覽即時同步。
> 匯出檔維持 `formatVersion: 1`，只多了可省略的 `reviewLogs`、`flashcardSettings` 欄位，Phase 2／2.1 的備份檔可直接匯入。
>
> **學習邏輯規範**（Howard 已確認；Phase 4 智慧間隔複習、Phase 5 測驗系統必須遵守）：已熟練答「不會」／「不確定」要降級、答「會」維持，
> 一次「會」不會升為已熟練；「原題字義」模式只評價原題字義，其他字義只供查看、不得修改。詳見第 5 節〈學習邏輯規範〉。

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

### 預留資料表（Phase 2 建立；Phase 3 開始使用其中兩個）

為後續階段預先建立，日後新增功能時不需要升級資料庫版本、也不會影響現有紀錄：

| Object store | keyPath／索引 | 用途 | 狀態 |
|---|---|---|---|
| `reviewStates` | `senseId`；索引 `due` | 智慧間隔複習：每個字義的下次複習時間、間隔、難度 | 預留（Phase 4） |
| `reviewLogs` | `logId`；索引 `senseId`、`at` | 單字卡／複習的正式作答紀錄 | **Phase 3 啟用**（第 5.1 節） |
| `quizResults` | `resultId`（自動遞增）；索引 `at` | 自我測驗成績與錯題 | 預留 |
| `studyPlans` | `id` | 學習計畫 | 預留 |
| `wordLists` | `id` | 自訂單字本 | 預留 |
| `meta` | `key` | 內部資訊 | **Phase 3**：鍵 `flashcardSession` 存單字卡進度備份（第 5.2 節） |

`reviewLogs` 建立時設定了自動遞增，但 Phase 3 一律自行指定字串 `logId`（`工作階段ID-序號`），
匯入、匯出與復原都以這個 ID 對應，同一筆紀錄重複匯入不會重複計算。

## 3. 備援與介面狀態：localStorage

| 鍵 | 內容 |
|---|---|
| `gsatVocabLab.progressBackup.v1` | 學習紀錄精簡快照（每次變更後約 0.25 秒寫入；切換分頁或關閉時立即寫入） |
| `gsatVocabLab.settings.v1` | 個人顯示設定：`theme`（system／light／dark）、`fontScale`（sm／md／lg／xl）、`viewMode`（card／list／compact）、`showWord`、`showMeaning`、`showPos`、`showExEn`、`showExZh`、`showExtended`、`showSource`、`expandAll` |
| `gsatVocabLab.ui.v1` | 上次使用的搜尋、篩選與排序條件（字庫頁 `library`、我的單字本 `my` 各自保存） |
| `gsatVocabLab.lastView.v1` | 最近瀏覽位置：`{ view, entryId, headword, at }`（只記錄位置，不影響熟悉度） |
| `gsatVocabLab.flashcards.v1` | **Phase 3**：單字卡顯示與發音設定、上次使用的學習範圍（第 5.3 節） |
| `gsatVocabLab.flashcards.session.v1` | **Phase 3**：目前（或最近完成）的單字卡練習進度（第 5.2 節） |
| `gsatVocabLab.reviewLogs.v1` | **Phase 3**：只在瀏覽器無法使用 IndexedDB 時才使用，保存最近 3,000 筆作答紀錄 |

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
  "settings": { "theme": "system", "fontScale": "md", "viewMode": "card", "showWord": true },
  "reviewLogs": [ { "logId": "Smj3k2a9x1-1", "v": 1, "at": 1765384900000, "senseId": "R111-0001-X1", "rating": "good", "…": "…" } ],
  "flashcardSettings": { "showExEn": true, "accent": "us", "rate": 1, "…": "…" }
}
```

- `reviewLogs`、`flashcardSettings`、`counts.reviewLogs` 是 Phase 3 新增的**可省略**欄位；`app.phase` 改為 3。
- 匯入時 `reviewLogs` 逐筆驗證（第 5.1 節），合併模式以 `logId` 去除重複；覆蓋模式先清除目前的作答紀錄。
- `flashcardSettings` 只有在匯入時勾選「一併套用顯示設定」才會套用。

匯入時的驗證：

- `format` 必須是 `gsat-vocabulary-lab/progress`；`formatVersion` 必須是 1 以上、且不大於網站支援的版本（版本較新時要求先更新網站）。
- 必須有 `entries` 與 `senses` 陣列；詞條 ID 必須符合 `E` ＋數字、字義 ID 必須符合 `R年度-序號-O／X序號`、熟悉度必須是 0～4，不符合的紀錄略過並顯示筆數。
- 檔案不是 JSON 或超過 20 MB 時直接拒絕，現有紀錄不受影響。
- ID 不在目前字庫中的紀錄仍會保留，待字庫更新後可再次對應。

匯入方式：

- **合併**：同一個 ID 保留 `updatedAt` 較新的一筆，其他紀錄不受影響。
- **覆蓋**：先清除目前所有紀錄，再匯入檔案內容（需再次確認）。
- 可選擇是否一併套用檔案中的顯示設定與主題。

清除紀錄：刪除 IndexedDB 紀錄（含 Phase 3 的作答紀錄）、localStorage 快照、最近瀏覽位置與單字卡練習進度；顯示設定保留。需在第二個對話框輸入「清除」才會執行。

## 5. Phase 3：單字卡

### 評價與熟悉度（寫入原本的 `senseStates.level`）

| 評價（按鈕／手勢／快捷鍵） | 寫入的字義熟悉度 |
|---|---|
| 不會（向左滑、←） | 1 不熟悉（**原本是 4 已熟練也會降為 1**） |
| 不確定（向上滑、↑） | 2 模糊印象（**原本是 4 已熟練也會降為 2**） |
| 會（向右滑、→） | 3 大致熟悉；**原本已是 4 已熟練時維持 4**，一次「會」不會變成已熟練 |
| 標記已熟練（按鈕、多字義卡上的「已熟練」） | 4 已熟練（只能手動標記） |

- 每張卡只評價卡片上**實際評價**的字義：一張卡一個字義時只更新那一個字義，不會套用到同詞條的其他字義；
  一張卡一個詞條時，未展開的延伸字義不會被評價。
- 「原題字義」模式只評價原題字義（`kind: "original"`）：一張卡一個字義時只用原題字義製卡（延伸字義不製成卡片，開始前顯示略過數量）；
  一張卡一個詞條時只評價原題字義，其他字義按「查看其他 N 個字義」展開後**僅供查看**（虛線框、沒有評價按鈕），
  不會改變熟悉度，也不會寫入 `reviewLogs`。範圍內沒有原題字義的詞條不會出現在這個模式。
- 多字義卡片可以分別評價每個字義；沒有個別評價的字義套用整張卡的評價。整張卡在本輪統計中以最低的評價計算（已熟練計為「會」）。
- 翻面、跳過、上一張、瀏覽都**不會**改變熟悉度，也不會寫入作答紀錄。

### 學習邏輯規範（Howard 已確認；Phase 4 智慧間隔複習、Phase 5 測驗系統必須遵守）

Phase 3 的以下兩項設計經 Howard 確認維持，作為後續所有會寫入 `senseStates.level` 的功能（智慧間隔複習、測驗、錯題練習等）的開發規範。
需要改變時，先經 Howard 同意，並同時更新本節與 README〈學習邏輯規範〉。

1. **熟悉度升降級**
   - 已熟練（`level` 4）的字義再次評價為「不會」或「不確定」，應適度降級（Phase 3：`again` → 1、`hard` → 2）。
   - 已熟練的字義評價為「會」（`good`）時維持 4。
   - 尚未熟練（`level` 0～3）的字義**不得僅因一次「會」就升為 4**（Phase 3：`good` 最高寫入 3；4 只來自學生手動「標記已熟練」，`rating: "mastered"`）。
     Phase 4／5 若要自動升為已熟練，必須依據多次作答紀錄，不能只看單次結果。
2. **只評價題目實際考的字義**
   - 「原題字義」模式只評價原題字義；其他延伸字義可展開查看，但**不得**連帶修改它們的 `level`，也不寫入 `reviewLogs`。
   - 一次評價（或一題測驗）只寫入被評價的那些 `senseId`；同一詞條的其他字義維持原狀。
   - `reviewLogs.mode` 為 `original` 的紀錄只會出現原題字義的 `senseId`，可據此檢查。

| 規範 | Phase 3 程式位置 | 測試 |
|---|---|---|
| 升降級 | `lab/js/views/flashcards.js` → `levelFor(rating, current)` | e2e F13、F31 |
| 原題字義只評價原題義、其他字義只供查看 | `lab/js/flashcards/render.js` → `visibleSenses()`（`view` 清單）、`lab/js/flashcards/deck.js` → 牌組範圍 | e2e F30；單元 U12、U16 |

### 5.1 作答紀錄 `reviewLogs`（Phase 4 智慧複習的原始資料）

每一次正式評價、每個字義各一筆：

```json
{
  "logId": "Smj3k2a9x1-7",
  "v": 1,
  "at": 1765384900000,
  "source": "flashcards",
  "senseId": "R111-0001-X1",
  "entryId": "E00012",
  "rating": "good",
  "grade": 3,
  "levelBefore": 0,
  "levelAfter": 3,
  "mode": "en-zh",
  "cardUnit": "sense",
  "cardKey": "R111-0001-X1",
  "sessionId": "Smj3k2a9x1",
  "flipped": true,
  "revisit": false,
  "elapsedMs": 4210,
  "typed": "advnace",
  "correct": false
}
```

| 欄位 | 說明 |
|---|---|
| `rating`／`grade` | `again`＝1、`hard`＝2、`good`＝3、`mastered`＝4（手動標記已熟練） |
| `levelBefore`／`levelAfter` | 評價前後的主觀熟悉度（0～4） |
| `mode` | `en-zh`、`zh-en`、`original`、`multi`、`cloze`、`listen-meaning`、`listen-spell`（混合模式記錄實際的模式） |
| `cardUnit`／`cardKey` | 卡片單位（`sense` 或 `entry`）與卡片鍵（字義 ID 或詞條 ID） |
| `flipped` | 評價前是否翻到背面看過答案 |
| `revisit` | 是否為本輪中回到上一張後重新評價 |
| `elapsedMs` | 卡片出現到評價的時間（上限 10 分鐘） |
| `typed`／`correct` | 只有聽音拼字：輸入的拼法與是否正確 |

三種資料各自獨立，Phase 4 不需要改動既有資料：

1. **主觀熟悉度**：`senseStates.level`（學生自己的判斷，字庫與總覽顯示這個值）。
2. **正式作答表現**：`reviewLogs`（每一次評價的歷史，只增加；單字卡「復原」會刪除對應的紀錄）。
3. **未來的複習排程**：`reviewStates`（Phase 4 再依作答紀錄計算，Phase 3 不寫入；本階段不實作 FSRS）。

### 5.2 練習進度 `gsatVocabLab.flashcards.session.v1`（備份：IndexedDB `meta` 鍵 `flashcardSession`）

每次操作後立即寫入 localStorage，並在約 0.12 秒後寫入 IndexedDB；啟動時取 `updatedAt` 較新的一份，任一邊遺失都能繼續。

```json
{
  "v": 1,
  "id": "Smj3k2a9x1",
  "status": "active",
  "createdAt": 1765384800000, "startedAt": 1765384800000, "updatedAt": 1765384990000,
  "lastTickAt": 1765384990000, "finishedAt": null,
  "activeMs": 185000,
  "config": { "source": "all", "years": [111], "parts": [], "unit": "sense", "kinds": "all", "levels": [],
              "fav": false, "multiSense": false, "multiPos": false, "repeated": false,
              "mode": "en-zh", "mixModes": ["en-zh", "zh-en", "cloze"], "size": 20, "order": "random" },
  "label": "111 學測・全部字義",
  "origin": null,
  "cards": [ { "k": "R111-0001-X1", "u": "s", "e": "E00012", "s": ["R111-0001-X1"], "m": "en-zh" } ],
  "pos": 5,
  "results": [ { "r": "good", "at": 1765384900000, "n": 1, "ps": { "R111-0001-X1": "good" }, "lv": { "R111-0001-X1": [0, 3] } } ],
  "stack": [ { "t": "rate", "i": 0, "before": ["…修改前的紀錄…"], "logs": ["Smj3k2a9x1-1"] } ],
  "favAdded": ["s:R111-0001-X1"],
  "seq": 7,
  "flips": 9
}
```

- `cards`：本輪固定的卡片順序（`u`：`s`＝一張卡一個字義、`e`＝一張卡一個詞條；`m`：該卡的模式；例句挖空另有 `x`＝挖空用的字義）。
- `results[i]`：第 i 張卡的結果（`again`／`hard`／`good`／`skip`）、各字義評價 `ps` 與熟悉度變化 `lv`；`null`＝未完成。
- `stack`：復原堆疊（最多 60 步）。復原評價會把熟悉度寫回修改前的狀態並刪除對應的作答紀錄；也可復原跳過、收藏與「標記已熟練」。
- `activeMs`：本輪學習時間，只計算畫面可見且 2 分鐘內有操作的時間。
- 只保留一輪進度。開始新的一輪前會詢問是否放棄目前的練習；「放棄本輪」只刪除進度，熟悉度、收藏與作答紀錄都保留。
- 格式不符（例如被手動修改）時直接忽略，不影響其他紀錄。

### 5.3 單字卡設定 `gsatVocabLab.flashcards.v1`

| 欄位 | 預設 | 說明 |
|---|---|---|
| `frontPos`、`frontSource` | `true`、`false` | 正面顯示詞性、學測來源 |
| `showPos`、`showExEn`、`showExZh`、`showSource`、`showExtended` | 皆 `true` | 背面顯示詞性、英文例句、中文翻譯、學測來源、延伸字義 |
| `autoFlip`、`autoFlipSec` | `false`、5 | 自動翻卡與間隔（3／5／8／12 秒；只翻面，不會自動評價） |
| `cardFont` | `md` | 卡片字體（`sm`／`md`／`lg`／`xl`） |
| `reduceMotion` | `false` | 降低動態效果（系統開啟「減少動態效果」時自動套用） |
| `accent`、`voiceURI`、`rate`、`repeat` | `us`、`""`、1、1 | 發音口音、指定語音、速度（0.7～1.15）、重複次數（1～3） |
| `autoSpeak`、`autoSpeakExample` | `false`、`false` | 自動朗讀單字、翻面後朗讀例句 |
| `lastConfig` | `null` | 上次使用的學習範圍與模式 |
| `gestureHintSeen` | `false` | 是否已看過手勢提示 |

主題（淺色／深色）沿用全站設定 `gsatVocabLab.settings.v1`，不重複保存。發音只使用瀏覽器內建的 Web Speech API。
