# 版本紀錄（CHANGELOG）

格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)。字庫資料版本見 `lab/data/manifest.json` 的 `dataVersion`。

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
