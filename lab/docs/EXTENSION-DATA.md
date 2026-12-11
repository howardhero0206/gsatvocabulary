# 延伸資料：衍生字、同義字、反義字、搭配詞、大考中心級別（預留結構）

Phase 8 只建立「可以擴充的結構」，**沒有加入任何資料**。本站不自行產生衍生字關係、搭配詞或級別，避免杜撰字庫內容。
資料必須來自可靠來源（例如老師提供的整理表、大考中心正式字彙表），經 Howard 確認後，以 PR 方式加入。

## 1. 目前狀態

| 欄位 | 位置 | 目前資料 | 網站顯示 |
|---|---|---|---|
| 衍生字家族 `derivatives` | 詞條 | 無 | 學測專區 → 衍生字與搭配詞：「尚未提供資料」 |
| 同義字 `synonyms` | 詞條或字義 | 無 | 同上 |
| 反義字 `antonyms` | 詞條或字義 | 無 | 同上 |
| 搭配詞 `collocations` | 字義 | 無（測驗的「介系詞搭配」題型只使用字庫例句中實際出現的介系詞） | 同上 |
| 大考中心級別 `ceecLevel` | 詞條 | 無 | 不顯示、不篩選；學測專區只提供「比對工具」 |

學生自己的整理（筆記中的「容易混淆的單字」「個人搭配詞整理」）是個人內容，和以上正式資料分開，不會被當成字庫資料。

## 2. 建議的資料格式（未來加入時使用）

不修改 `lexicon.json` 的既有欄位，而是新增獨立檔案 `lab/data/extensions/<名稱>.json`，以穩定 ID 參照：

```json
{
  "format": "gsat-vocabulary-lab/extension",
  "formatVersion": 1,
  "kind": "relations",
  "source": { "title": "○○老師整理表", "provider": "Howard Chang", "date": "2027-01-01", "reviewedBy": "Howard Chang" },
  "items": [
    { "entryId": "E00123", "derivatives": ["adaptation", "adaptive"], "synonyms": ["adjust"], "antonyms": [] },
    { "senseId": "R113-0042-X2", "collocations": ["adapt to"] }
  ]
}
```

```json
{
  "format": "gsat-vocabulary-lab/extension",
  "formatVersion": 1,
  "kind": "ceec-level",
  "source": { "title": "大考中心高中英文參考詞彙表", "url": "（正式來源網址）", "version": "（年度版本）", "checkedAt": "YYYY-MM-DD" },
  "items": [{ "entryId": "E00123", "level": 3 }]
}
```

規則：
- 每筆資料必須能對應到現有的 `entryId`／`senseId`；對應不到的資料不得匯入。
- `source` 必填，並保留在檔案中，網站顯示資料時一併顯示來源。
- 只加入、不覆蓋字庫既有欄位；需要修正字庫時，另外依 `phase1-notes.md` 的流程處理。
- 新增檔案後要更新 `tools/build_offline.mjs` 的離線清單規則（`data/extensions/*.json`），並執行 `node lab/tools/build_offline.mjs`。

## 3. 大考中心級別比對工具（目前可用）

學測專區 →「大考中心級別」：
1. 選擇 CSV（兩欄：英文單字, 級別 1～6；第一列可為標題）。
2. 在瀏覽器中比對字庫的單字詞條（片語不比對）：有效列數、對應數、各級數量、字庫中未對應、字彙表中不在字庫、同一單字多個級別（採最低級別）。
3. 可下載「比對結果 CSV」與「對照草稿 JSON」（上面的 `ceec-level` 格式），交給 Howard 檢查。
4. **比對結果不會儲存、不會套用到網站**（V13 驗證匯入前後 localStorage 與 IndexedDB 完全相同）。

正式套用流程：Howard 確認草稿 → 以 PR 加入 `data/extensions/ceec-level.json` → 新版網站才顯示級別與提供篩選。

## 4. 熟字僻義

熟字僻義題目（140 題）與學測詞彙模擬題（40 題）仍是「待教師審查」，網站只顯示數量，不出題。
審查決定只能透過 `data/quiz/review-overrides.json`（經 PR 更新）發布，網站不會自動批准，見 `docs/QUESTION-BANK.md`。
