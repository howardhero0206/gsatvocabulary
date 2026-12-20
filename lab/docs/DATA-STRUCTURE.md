# 資料結構說明（schemaVersion 1.0.0）

> **版本紀錄**：Phase 1 建立（schemaVersion 1.0.0／dataVersion 1.0.0）。Phase 2、Phase 2.1、Phase 3 都沒有修改字庫資料或資料結構；
> 網站版本（例如 v3.0.0）與字庫資料版本分開管理：網站版本見 `lab/js/site.js`，字庫版本見 `lab/data/manifest.json`。
> 學習紀錄的資料結構（含 Phase 3 單字卡的作答紀錄與練習進度）另見 [`STORAGE.md`](STORAGE.md)。
> Phase 4～6 也沒有修改字庫資料；Phase 5 的題庫在 `lab/data/quiz/`（第 10 節），Phase 6 學習計畫使用的欄位見第 11 節。
> Phase 8.2.2（v8.2.2 手機版介面微調）只修改介面樣式，沒有修改字庫、題庫或任何資料結構。
> v8.3.1（意見回饋表單）只在 `js/site.js` 設定表單網址、調整設定頁文字，沒有修改字庫、題庫、學習紀錄或任何資料結構。
>
> v8.3.2（手機發音修正）只修改發音模組與設定頁說明，沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵。
>
> v8.3.3（個人設定可收合區塊）只修改設定頁的版面，沒有修改字庫、題庫、學習紀錄或資料結構，也沒有新增儲存鍵；展開狀態存在原有的介面狀態 `gsatVocabLab.ui.v1` 的 `settings.open`（見 `STORAGE.md`）。
>
> v8.3.4（iPhone／iPad 聽力題發音修正）只修改發音模組、聽力題提示與設定頁說明，沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵。
>
> v8.4.0（學習總覽改版與手機底部導覽）只修改學習總覽的版面、手機底部導覽與設定頁，沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵；「詳細學習統計」的展開狀態是既有 `gsatVocabLab.settings.v1` 的選填欄位 `homeDetails`（見 `STORAGE.md`）。
>
> v8.7.1（列印講義的單字不再被切成好幾行）只修改「精簡單字表」與「考前重點清單」的表格版面（`js/views/tools.js`、`css/tools.css`），講義文字內容不變；沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵；列印選項仍存在既有 `gsatVocabLab.tools.v1`，格式不變。
>
> v8.7.0（學習總覽「資料與版本」更新按鈕）只修改學習總覽的標題列與新增面板（`js/views/home.js`、`css/app.css`），`js/pwa.js` 只新增讀取既有 `gsatVocabLab.pwa.v1` 的 `lastCheck` 的函式；沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵。
>
> v8.5.0（自我測驗設定頁改版）只修改自我測驗設定頁的版面（`js/views/quiz.js`、`css/quiz.css`、`js/ui.js` 對話框可加樣式），沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵；測驗條件仍存在既有 `gsatVocabLab.quiz.settings.v1` 的 `lastConfig`，格式不變。
>
> v8.8.0（feature 的用法整併）**沒有修改 `lexicon.json`**：在對照層新增 Howard 確認的「人工確認的用法」（第 15.5 節），feature 的 14 個原始字義整併為 4 種用法，學習單位 2,454 → 2,450（mapVersion 2）；112 原題義例句只在網站顯示校訂後的中文（字庫保留原譯）。複合欄位的舊熟悉度原樣保留在 `meta` 的 `canonicalLegacy`（見 `STORAGE.md` 第 11.4 節）。
>
> v8.4.1（字庫搜尋完全相同的單字排最前）只修改搜尋結果的排列順序（`js/search.js` 的 `matchRank()`，規則見 `docs/v8.4.1-notes.md`），沒有修改字庫、題庫、學習紀錄或任何資料結構，也沒有新增儲存鍵；搜尋字與篩選仍存在既有的 `gsatVocabLab.ui.v1`，格式不變。
> v8.2.3（測驗個別字義收藏）沒有修改字庫、題庫或資料結構：測驗中的字義星星沿用既有的 `senseStates.fav`（見 `STORAGE.md`），IndexedDB 仍為 v1、備份格式仍為 v6。
> v8.3.0（跨年度重複義項整合）**沒有修改 `lexicon.json`**（2,616 個原始字義與 ID 全部保留），另外新增跨年度相同義項的對照層 `data/canonical-senses.json`（第 15 節）：網站把同一詞條、同詞性、同語義的原始字義當作一個學習單位（canonical sense，2,454 個）。
> Phase 3 的例句挖空在瀏覽器中即時計算（`lab/js/flashcards/cloze.js`），不寫回字庫；無法可靠挖空的例句直接略過，不會產生或修改任何例句。

GSAT Vocabulary Lab 的字庫資料全部放在 `lab/data/`，由 `lab/tools/build_lexicon.py` 從 repo 根目錄的
原始檔 `111gsat.html`～`115gsat.html` 自動轉換產生。**請勿手動修改 `lab/data/` 中的檔案**；要修正字庫內容，
請修改原始 HTML 後重新執行轉換程式（見 `lab/README.md`）。

---

## 1. 名詞定義

| 名詞 | 意思 | 數量（111～115） |
|---|---|---:|
| **原始詞條**（record） | 原始 HTML 裡的一張詞卡，也就是 `VOC.sections[].groups[].items[]` 的一筆。同一個字出現在不同題目就是不同的原始詞條。 | 941 |
| **整合詞條**（entry） | 把「相同字詞」的所有原始詞條（跨年度、跨題目）合併成一個詞條，方便查詢與學習紀錄。 | 868 |
| **字義**（sense） | 每張詞卡上的「原題義」（1 個）與「延伸義」（1～3 個：延伸義、補充 1、補充 2）。**每個字義在 `lexicon.json` 都分開保存，絕不合併。** | 2,616 |
| **學習單位**（canonical sense，v8.3.0） | 同一整合詞條中，詞性與語義相同的原始字義（不同年度或同一年度不同題目）合為一個學習單位，共用熟悉度與學習紀錄；ID＝最早出現的原始字義 ID（第 15 節）。只存在於對照層，不改字庫。 | 2,454 |
| **例句** | 每個字義各有一組英文例句＋中文翻譯，存在該字義的 `example` 中。 | 2,616 組 |
| **出處**（source） | 整合詞條中，每一個原始詞條的年度、大題、題號等資訊。 | 941 |

### 合併規則
- 只有「字詞文字相同」才會合併為同一個整合詞條（比對時忽略大小寫、彎引號／直引號、多餘空白）。
- 115 年的 `dread (dreads)` 格式：括號前 `dread` 為詞條、括號內 `dreads` 為原題字形（存於 `surfaceForm`）。
- 不做詞形還原（例如 `sprang`、`had sprung` 不會併入 `spring`），以免產生原檔沒有的判斷。
- 字義在 `lexicon.json` **一律不合併**：即使不同年度的字義文字完全相同，也各自保留，並在品質報告中列為「疑似相同，供人工確認」。
- v8.3.0 起，網站另依 `data/canonical-senses.json`（第 15 節）把同一義項的多個原始字義當作一個學習單位；這是對照層，不改寫字庫，原始字義 ID 永久保留並對照到 canonical ID。

---

## 2. 檔案一覽

| 檔案 | 用途 | 網站是否需要載入 |
|---|---|---|
| `lab/data/lexicon.json` | **整合字庫**：所有整合詞條，含全部字義、例句、出處 | ✅ 主要資料 |
| `lab/data/index.json` | **索引**：詞條摘要清單、依年度／大題／詞性／類型／字母分組、ID 對照表 | ✅ 建議（快速列表與篩選） |
| `lab/data/years/gsat-111.json`～`gsat-115.json` | **各年度字庫**：保留原檔的大題、子分類、順序，以及完整的行號與欄位路徑 | 選用（依年度瀏覽、追溯原文） |
| `lab/data/manifest.json` | 版本、原始檔雜湊、各資料檔大小與 SHA-256、數量統計 | 選用（離線快取版本判斷） |
| `lab/data/id-registry.json` | **ID 登錄表**：讓重新轉換時所有 ID 永久不變 | ❌ 僅轉換程式使用 |
| `lab/data/supplement/mock-vocab.json` | **模擬測驗補充字彙**（v8.2.4）：學測模擬題選項用字，不是歷屆學測字彙，另外統計（見第 14 節） | ✅（自我測驗、收藏、單字卡） |
| `lab/data/supplement/id-registry.json` | 補充字彙永久 ID 對照（v8.2.4） | ❌ 僅建置與稽核工具使用 |
| `lab/data/canonical-senses.json` | **跨年度相同義項對照**（v8.3.0）：146 組、162 個原始字義 ID → canonical ID（第 15 節） | ✅（載入失敗時退回 2,616 個原始字義） |
| `lab/data/canonical/decisions.json` | 語義相同、文字不同的合併判斷與理由（46 組）、不合併清單（24 組）；人工維護（v8.3.0） | ❌ 僅建置工具使用 |
| `lab/data/canonical/registry.json` | 已發布的 alias → canonical 永久對照（v8.3.0） | ❌ 僅建置工具使用 |

網站中請以相對路徑載入，例如 `lab/index.html` 內使用 `fetch('data/lexicon.json')`。

檔案格式：UTF-8、LF 換行。`lexicon.json`、`index.json`、`id-registry.json` 採「每筆資料一行」的緊湊格式
（檔案較小，且 git 差異可逐筆比對）；年度字庫採縮排格式方便人工閱讀。

---

## 3. ID 規則（永久穩定）

| ID | 格式 | 範例 | 編配方式 |
|---|---|---|---|
| 整合詞條 `entryId` | `E` + 5 位數 | `E00024` | 初次建立時依字母順序編號；之後新增的字詞接續編號 |
| 原始詞條 `recordId` | `R` + 年度 + `-` + 4 位數 | `R111-0001` | 初次建立時依該年度原檔順序編號；之後新增的詞卡接續編號 |
| 字義 `senseId` | `recordId` + `-O` 或 `-X` + 數字 | `R111-0001-O`、`R111-0001-X2` | `-O`＝原題義；`-X1`、`-X2`、`-X3`＝初次建立時的延伸義、補充 1、補充 2 |

穩定性保證（由 `id-registry.json` 實現，並有單元測試驗證）：
1. 重新執行轉換程式時，先查登錄表沿用既有 ID。原始詞條以「年度＋大題＋來源代碼＋字詞」辨識；整合詞條以正規化字詞辨識。
2. 在原檔**插入或刪除**詞卡，其他詞卡的 ID 不會位移。
3. 修正字義**錯字**：ID 不變（轉換程式會列出「內容有變動但沿用 ID」供確認）。
4. 調換延伸義**順序**：ID 跟著內容走，不跟著位置走。
5. 被刪除的資料，其 ID 標記為 `retired`，**永不重用**。
6. 請把所有 ID 視為不透明字串；年度、順序請讀對應欄位，不要從 ID 字串解析。

> 例句與字義是一對一，因此以 `senseId` 識別例句即可（例如例句發音、例句收藏）。

---

## 4. `lexicon.json`（整合字庫）

```jsonc
{
  "schemaVersion": "1.0.0",
  "dataVersion": "1.0.0",
  "dataset": "gsat",
  "title": "GSAT Vocabulary Lab 學測英文整合字庫（111～115）",
  "years": [111, 112, 113, 114, 115],
  "parts": [                                   // 考卷大題（固定代碼）
    {"code": "vocab",     "no": 1, "label": "詞彙題"},
    {"code": "cloze",     "no": 2, "label": "綜合測驗"},
    {"code": "wordbank",  "no": 3, "label": "文意選填"},
    {"code": "structure", "no": 4, "label": "篇章結構"},
    {"code": "reading",   "no": 5, "label": "閱讀測驗"},
    {"code": "mixed",     "no": 6, "label": "混合題"}
  ],
  "origins": [                                 // 字詞來源類型
    {"code": "options", "label": "選項字詞"},          // 原檔第一～六部分
    {"code": "passage", "label": "題幹及文章重點字詞"}  // 原檔第七部分
  ],
  "slotLabels": {"0": "原題義", "1": "延伸義", "2": "補充 1", "3": "補充 2"},
  "posLabels": {"n": "名詞", "vt": "及物動詞", "vi": "不及物動詞", "v": "動詞", "adj": "形容詞", "adv": "副詞",
                "prep": "介系詞", "conj": "連接詞", "det": "限定詞", "pron": "代名詞", "phr": "片語",
                "idiom": "慣用語", "pp": "過去分詞", "linking-v": "連綴動詞", "aux": "助動詞", "interj": "感嘆詞"},
  "sources": [ {"year": 111, "file": "111gsat.html", "sha256": "…", "bytes": 160266}, … ],
  "counts": { "entries": 868, "words": 694, "phrases": 174, "records": 941, "senses": 2616, … },
  "entries": [ Entry, … ]                      // 依字詞字母順序
}
```

### 4.1 Entry（整合詞條）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `entryId` | string | 整合詞條 ID |
| `headword` | string | 單字或片語（顯示用；取第一個出處的寫法） |
| `key` | string | 合併用正規化鍵（小寫、直引號） |
| `type` | `"word"`／`"phrase"` | 字詞類型：單字（一個字，含連字號與縮寫）／片語（兩個字以上） |
| `typeLabel` | string | `"單字"`／`"片語"` |
| `subtype` | string | 細類：`single` 單字、`hyphenated` 連字號複合字、`contraction` 縮寫形式、`phrase` 片語／詞組、`idiom` 慣用語（原題義詞性為 idiom）、`pattern` 句型／文法結構（原題義為「句型」「過去完成式」等語法標籤） |
| `subtypeLabel` | string | 細類中文名稱 |
| `variants` | string[] | 各出處原始寫法（如 `["dread (dreads)"]`） |
| `pos` | string[] | 此字詞本身的詞性聯集（來自原題義與「描述本字詞」的延伸義；延伸義若描述其他字形，如 `possibility n.`，不計入） |
| `years` | number[] | 出現年度 |
| `parts` | string[] | 出現的大題代碼（第七部分已依子分類對應到實際大題） |
| `origins` | string[] | `options`／`passage` |
| `sourceCount` | number | 出處數（＝原始詞條數） |
| `senseCount` | number | 字義數 |
| `sources` | Source[] | 出處清單（依年度、原檔順序） |
| `senses` | Sense[] | 全部字義（依出處順序，每個出處先原題義再延伸義） |
| `ceecLevel` | null | **預留**：大考中心詞彙級別（1～6） |
| `ipa` | null | **預留**：音標 |
| `derivatives` | null | **預留**：衍生字 |
| `synonyms` | null | **預留**：同義字 |
| `antonyms` | null | **預留**：反義字 |
| `collocations` | null | **預留**：常見搭配詞 |

> 預留欄位在沒有可靠資料前一律為 `null`，轉換程式不會自行產生內容。
> 延伸義中已提到的其他字形（如 `possibility`）記錄在字義的 `form` 欄位，可作為日後人工填寫 `derivatives` 的候選，
> 但**沒有自動填入**（清單見品質報告「延伸義說明的是其他字形或片語」）。

### 4.2 Source（出處）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `recordId` | string | 原始詞條 ID |
| `year` | number | 學測年度（民國，如 111） |
| `headwordRaw` | string | 原檔 `w` 欄位原文 |
| `surfaceForm` | string／null | 115 年括號內的原題字形 |
| `section` | object | 原檔大題 `{id, label, kind}`，如 `{"id":"s7","label":"七、題幹及文章重點字詞","kind":""}` |
| `group` | string | 原檔子分類原文（第一～六部分為空字串；第七部分如 `"混合題｜第47–50題"`） |
| `part` | object | 實際對應的考卷大題 `{code, no, label}` |
| `origin` | string | `options`（選項字詞）／`passage`（題幹及文章重點字詞） |
| `originLabel` | string | 中文名稱 |
| `src` | string | **原檔來源代碼原文**（如 `1A`、`11–15 P2`、`21–30 選項 A(29)`） |
| `srcParsed` | object／null | 來源代碼解析結果（見 4.4） |
| `senseIds` | string[] | 此出處的字義 ID（原題義在前） |
| `trace` | object | `{file, line, path}`：原檔檔名、詞卡起始行號、欄位路徑 |

### 4.3 Sense（字義）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `senseId` | string | 字義 ID |
| `recordId` | string | 所屬原始詞條（僅整合字庫中有） |
| `year` | number | 年度（僅整合字庫中有） |
| `kind` | `"original"`／`"extended"` | 原題義／延伸義 |
| `slot` | number | 0＝原題義，1＝延伸義，2＝補充 1，3＝補充 2（原檔位置） |
| `slotLabel` | string | `原題義`／`延伸義`／`補充 1`／`補充 2` |
| `text` | string | **原檔字義原文（權威內容，逐字保留）**，如 `"vt./vi. 推進、前進"` |
| `posRaw` | string／null | 開頭的詞性原文，如 `"vt./vi."` |
| `pos` | string[] | 正規化詞性代碼，如 `["vt","vi"]`；同一字串內以「；」接續的其他詞性也會列入（如 `"n. 附件；adj. 附屬的"` → `["n","adj"]`） |
| `form` | string／null | 延伸義描述的是**其他字形或片語**時填入，如 `"possibility n. 可能性"` → `"possibility"` |
| `label` | string／null | 語法標籤，如 `句型`、`過去完成式`、`動詞片語`、`關係詞組` |
| `gloss` | string | 去除開頭詞性／字形／標籤後的說明文字 |
| `meaning` | string | `gloss` 中「後面接英文的第一個；或：」之前的主要字義（方便測驗出題；顯示時仍建議用 `text`） |
| `parse` | string | 解析方式：`pos`、`form+pos`、`form`、`label`、`raw`（無法解析，只保留原文） |
| `example` | object | `{ "en": 英文例句, "zh": 中文翻譯 }` |
| `synonyms`／`antonyms`／`collocations` | null | **預留**（字義層級） |
| `trace` | object | 整合字庫：`{file, line, enLine, zhLine}`；年度字庫另含 `path`、`enPath`、`zhPath` |

> `posRaw`、`pos`、`form`、`label`、`gloss`、`meaning` 都是**解析輔助欄位**，以規則自動產生、不改動原文。
> 有疑義時一律以 `text` 為準。原題義無法以詞性開頭的 42 筆（如「句型 過去曾經是」「be 動詞否定省略」）列於品質報告。

### 4.4 srcParsed（來源代碼解析）

| 欄位 | 說明 |
|---|---|
| `pattern` | `question-option`（1A）、`group-paragraph`（11–15 P2）、`group-option`（21–30 選項 A(29)、31–34 選C）、`question-options`（Q36A–D）、`question-scope`（Q39–42 題幹與選項）、`group-passage`（47–50 B After Work）、`group-scope`（16–20 題組、47–50 引言） |
| `question` | 單一題號（可確定時），否則 null |
| `questionRange` | `[起, 迄]` 題號範圍 |
| `options` | 選項代號陣列，如 `["A"]`、`["A","B","C","D"]` |
| `answerFor` | 文意選填選項括號中的題號（如 `選項 A(29)` → 29） |
| `paragraph` | 題組段落（`P2` → 2） |
| `passagePart`／`passageTitle` | 混合題短文分段代號與標題（`B`／`After Work`） |
| `scope` | 其他範圍說明原文（`題組`、`引言`、`題幹與選項`、`題幹及填空`、`題幹`） |

941 筆來源代碼全部可解析；無法解析時 `srcParsed` 為 null，原文仍在 `src`。

### 4.5 第七部分子分類 → 大題對照

原檔「七、題幹及文章重點字詞」的子分類，依「｜」前的文字對應到實際大題：

| 子分類原文（例） | `part.code` |
|---|---|
| `綜合測驗｜第11–20題` | `cloze` |
| `文意選填｜第21–30題` | `wordbank` |
| `篇章結構｜第31–34題` | `structure` |
| `閱讀測驗｜第35–46題` | `reading` |
| `混合題｜第47–49題`／`混合題｜第47–50題` | `mixed` |

---

## 5. `index.json`（索引）

```jsonc
{
  "schemaVersion": "1.0.0", "dataVersion": "1.0.0", "dataset": "gsat",
  "counts": {"entries": 868, "records": 941, "senses": 2616},
  "entries": [ {"entryId","headword","type","subtype","pos","years","parts","origins","sourceCount","senseCount","letter"}, … ],
  "byYear":    {"111": ["E00004", …], …},
  "byPart":    {"vocab": […], "cloze": […], "wordbank": […], "structure": […], "reading": […], "mixed": […]},
  "byOrigin":  {"options": […], "passage": […]},
  "byPos":     {"n": […], "vt": […], …},
  "byType":    {"word": […], "phrase": […]},
  "bySubtype": {"single": […], "phrase": […], "pattern": […], "idiom": […], "contraction": […], "hyphenated": […]},
  "byLetter":  {"a": […], …},
  "recordToEntry": {"R111-0001": "E00024", …},
  "senseToEntry":  {"R111-0001-O": "E00024", …}
}
```

`entries` 的順序與 `lexicon.json` 完全相同；各分組內的詞條 ID 也依字母順序排列。

---

## 6. `years/gsat-<年度>.json`（各年度字庫）

保留原檔結構，用於依年度瀏覽與追溯原文：

```jsonc
{
  "schemaVersion": "1.0.0", "dataset": "gsat", "year": 111,
  "source": {"file": "111gsat.html", "sha256": "…", "bytes": 160266, "vocLines": [156, 1546]},
  "meta": {"brand": "…", "title": "…", "meta": "…", "footer": "…", "legend": ["…"]},   // 原檔頁首、頁尾、來源標示說明原文
  "counts": {"records": 172, "senses": 480, "originalSenses": 172, "extendedSenses": 308, "examples": 480},
  "sections": [
    {"sectionId": "s1", "label": "一、詞彙題", "range": "第1–10題", "kind": "全部選項", "note": null,
     "declaredCount": 40, "actualCount": 40, "origin": "options", "part": {…},
     "groups": [ {"groupIndex": 0, "sub": "", "subRange": null, "origin": "options", "part": {…},
                  "recordIds": ["R111-0001", …], "trace": {…}} ],
     "trace": {"line": 169, "path": "VOC.sections[0]"}}
  ],
  "records": [ Record, … ]   // 依原檔順序
}
```

**Record** ＝ Source 的全部欄位，另加：`entryId`、`order`（原檔順序，從 1 起）、`headword`、
`senses`（完整字義，含完整 trace）、`trace.lines`（`w`、`src`、`sense`、`ex1`、`zh1`、`exts` 各欄位所在行號）。

---

## 7. `id-registry.json`（ID 登錄表）

```jsonc
{
  "schemaVersion": "1.0.0",
  "counters": {"entry": 868, "record": {"111": 172, …}},       // 已用過的最大編號（永不倒退）
  "entries": {"advance": {"id": "E00024", "status": "active"}, …},
  "records": {"111|s1|1A|advance": {"id": "R111-0001", "status": "active"}, …},
  "senses":  {"R111-0001": [{"id": "R111-0001-O", "slot": 0, "fp": "內容指紋", "status": "active"}, …]}
}
```

`status`：`active` 使用中、`retired` 已停用（永不重用）。請把這個檔案與字庫一起提交到 git，**不要刪除**。
若原檔修正了字詞或來源代碼的錯字又想沿用舊 ID，可手動把對應的鍵改成新的寫法後再重新轉換。

---

## 8. 追溯原文

每個字義都能追溯到原始 HTML 的確切位置，例如：

```jsonc
"trace": {"file": "111gsat.html", "line": 172, "enLine": 173, "zhLine": 174,
          "path": "VOC.sections[0].groups[0].items[0].sense",
          "enPath": "VOC.sections[0].groups[0].items[0].ex1",
          "zhPath": "VOC.sections[0].groups[0].items[0].zh1"}
```

驗證程式會逐一確認 9,730 個文字欄位（單字、來源、字義、英文例句、中文翻譯）在所記錄的行號上確實存在。

---

## 9. 給網站程式的建議用法（Phase 2 起）

- 啟動時載入 `index.json` 顯示清單；需要詳細內容時再從 `lexicon.json` 取出（或一次載入後存入 IndexedDB）。
- 學習紀錄請以 `entryId`（單字熟悉度）與 `senseId`（個別字義熟悉度、例句）為鍵。
- 顯示字義請用 `text`；`meaning` 適合用於選擇題選項等需要短字義的場合。
- 年度篩選用 `sources[].year`；大題篩選用 `sources[].part.code`；選項字詞／文章字詞用 `sources[].origin`。
- 以 `manifest.json` 的 `dataVersion` 與檔案 `sha256` 判斷離線快取是否需要更新。

---

## 10. 測驗題庫 `lab/data/quiz/`（Phase 5 起）

題庫與字庫分開存放，**不會寫回** `lexicon.json`。自動題由 `node lab/tools/build_quiz_bank.mjs` 從字庫重新產生（固定種子，可重現；`--check` 驗證提交的檔案與重新產生的結果逐位元組相同）。產生規則見 [QUIZ-GENERATION.md](QUIZ-GENERATION.md)，題庫格式與審查流程見 [QUESTION-BANK.md](QUESTION-BANK.md)。

| 檔案 | 用途 | 網站是否需要載入 |
|---|---|---|
| `quiz/index.json` | 每個字義可出哪些自動題型（位元遮罩）、待審題清單、產生器版本、字庫雜湊 | ✅ 開啟自我測驗時 |
| `quiz/manifest.json` | 各題型題數、可用／待審、驗證結果、略過原因統計、檔案 SHA-256 | ✅ 開啟自我測驗時 |
| `quiz/auto/<題型>.json` | 12 種自動題型的題目（共 16,023 題） | 依選擇的題型載入 |
| `quiz/mock-gsat.json` | 學測詞彙模擬題（獨立撰寫，40 題，待審） | ✅ |
| `quiz/review-overrides.json` | 已發布的教師審查決定（經 PR 更新） | ✅ |
| `quiz/quality-fixes.json` | 題目品質修正：更換誘答、拼字同義字、解析補充、題庫例句修正、配對相近字（Phase 8.2 起，建置題庫時套用，格式見 QUESTION-BANK.md 7.1） | ❌ 只供建置 |
| `quiz/templates/question-bank-template.{json,csv}` | 教師題庫匯入範本 | ❌ 下載用 |

每題欄位（需求指定的 15 個欄位）：

| 欄位 | 說明 |
|---|---|
| `questionId` | 自動題為 `<題型>:<senseId>`（例 `cloze-choice:R112-0030-O`），因為 senseId 永久不變，題目 ID 也穩定；模擬題 `MOCK-001`… |
| `entryId`、`senseId` | 對應字庫的詞條與受測字義 |
| `questionType` | 13 種題型 key（見 `js/quiz/types.js`） |
| `questionText` | 題幹（例句挖空處為 `_____`） |
| `options` | `[{ text, senseId? }]`；自動題的正確答案在檔案中放第一個，出題時才依種子平衡洗牌（A～D 平均）。v8.2.4 起，**每個字彙選項都必須有 `senseId`**（學測字庫字義或模擬測驗補充字彙 `SUP0001-1`），建置時檢查（見第 14 節） |
| `correctAnswer`、`acceptedAnswers` | 正確答案；拼字題可接受的答案（含經確認的英美拼法） |
| `explanation`、`translation` | 解析（只寫可由字庫資料支持的內容）；例句中文翻譯（直接取自字庫） |
| `partOfSpeech` | 字庫標示的詞性 |
| `difficulty` | 自動題一律 `null`（字庫沒有可靠 CEFR 資料）；模擬題為命題者預估的 B1／B2／C1 |
| `source` | `lexicon-auto`（依字義產生）、`example-auto`（依字庫例句產生）、`mock-authored`（另行撰寫的模擬題）、`teacher-import`（教師匯入）、`curated`（Phase 8.2.1 審查修訂題，必須教師核准；另有 `category`：`rare-sense`／`polysemy`／`hold`，與 `dedupeGroup`：同一組的題目一次測驗只出一題） |
| `validationStatus` | `passed`／`warning`／`failed`（failed 的題目不會出題；目前自動題庫 failed 為 0） |
| `reviewStatus` | `auto`／`pending`／`approved`／`rejected` |

另有題型專用的輔助欄位，例如 `hint`（拼字提示）、`audio`（聽力題要念的字）、`context`（提示例句）、`highlight`／`spans`（詞性與多義字題標示的位置）、`form`／`lemma`／`group`（詞形與詞性分類）、`phrase`（介系詞片語）。
Phase 8.2 起：`qualityFix`（這題套用過哪些品質修正）、`avoidWith`（配對題：不可同組的相近字詞，已正規化為小寫）。

學生作答資料（`quizResults` 與 `meta` 的 `quizAttempt:*` 等）只存在瀏覽器，格式見 [STORAGE.md](STORAGE.md) 第 7 節。

## 11. 學習計畫使用的資料（Phase 6 起）

Phase 6 **沒有新增或修改 `lab/data/` 下的任何檔案**；字庫、索引、題庫與所有 ID 維持 Phase 5 的內容（e2e S25、unit U25 逐位元組比對 main）。

- 學習範圍直接讀取 `lexicon.json` 的欄位：`senses[].kind`（原題／延伸）、`senses[].source.year`、`source.part`（六大題）、`entries[].type`（單字／片語）、
  詞條字義數（多義字＝2 個以上字義）、詞條出現的年度數（歷屆高頻＝2 個以上年度）。
- 計畫只保存字義 ID（`senseId`）清單，不複製字庫內容；字庫日後新增年度時，既有計畫的範圍不會改變，新的字義要重新套用條件才會加入。
  若某個字義 ID 不在目前的字庫中（理論上不會發生，因為 ID 永久穩定），計畫會略過並顯示數量。
- 官方考試日期不是字庫資料，寫在程式 `lab/js/planner/exam.js`（每筆含考試名稱、日期、來源、來源網址、公告日期與本站查核日期）；
  更新時需附大考中心的公告來源。目前只有 116 學測（2027-01-22～2027-01-24，大考中心《116學年度考試簡章》，查核日期 2026-12-11）。
- 學生的計畫與每日紀錄只存在瀏覽器（IndexedDB `studyPlans`、`meta`），格式見 [`STORAGE.md`](STORAGE.md) 第 8 節。

## 12. 學習分析使用的資料（Phase 7 起）

Phase 7 **沒有新增或修改 `lab/data/` 下的任何檔案**；字庫、索引、題庫與所有 ID 維持 Phase 6 的內容（unit U25／U26、e2e A24 逐位元組比對 main）。

- 分類直接讀取字庫欄位：`senses[].kind`（原題／延伸）、`senses[].year`（年度；沒有時取來源記錄的年度）、來源記錄的 `part.code`（六大題：`vocab` 詞彙題、`cloze` 綜合測驗、`wordbank` 文意選填、`structure` 篇章結構、`reading` 閱讀測驗、`mixed` 混合題）、
  `senses[].pos`（詞性，歸為名詞、動詞、形容詞、副詞、片語、多詞性、其他）、`entries[].type`（`phrase` 歸入片語）、詞條字義數（多義字＝3 個以上字義，與 Phase 4 智慧清單相同）、詞條出現的年度數（歷屆高頻＝2 個以上年度）。
- 每個字義只屬於一個年度與一個大題，所以各年度、各大題的字義數加總＝2,616；同一個詞條出現在多個年度時各年度各算一次（加總 930），全站唯一詞條只算一次（868）。
- **不提供大考中心字彙級別（Level 1～6）**：字庫沒有可靠的級別資料，不推測；日後匯入官方級別表後才能加入。
- **熟字僻義**：只採用 `data/quiz/` 題庫中已通過教師審查（`review-overrides.json` 或本機審查決定為 approved）的熟字僻義題對應的字義；Phase 8.2.1 起 140 題中 75 題經 Howard Chang 核准（其餘 63 題改列多義字辨識、2 題暫緩），待審題只顯示數量。延伸字義不等於熟字僻義。
- 每日熟悉度快照以字義 ID 的排序作為固定順序並記錄雜湊（`analyticsOrder:*`），字庫新增字義時舊快照仍可正確對應；格式見 [`STORAGE.md`](STORAGE.md) 第 9 節。

## 13. Phase 8 使用的資料（我的單字本、學測專區、學習工具、PWA）

- **字庫沒有任何修改**。Phase 8 的新功能全部以穩定 ID（`entryId`、`senseId`）參照字庫：
  - 自訂單字本：`{ k: 'e' | 's', id }` 項目清單；智慧單字本由紀錄即時計算（`js/mine/smart.js`）。
  - 筆記、標籤：鍵為 `e:<entryId>` 或 `s:<senseId>`。
  - 儲存結構見 `docs/STORAGE.md` 第 10 節。
- **學測專區**使用的字庫欄位：
  - 出現年度數＝詞條 `sources[].year` 的不同年度數（`e._.years`）；出現次數＝`sources.length`（`e._.freq`）。高頻門檻為 2 個以上年度（56 個詞條、371 個字義）。
  - 多義字＝3 個以上字義（535 個詞條）；多詞性＝同一字義標示兩種以上詞性（`s._.posGroups`）。
  - 題目出處（年度、大題、題號）＝字義對應的 `sources[]` 紀錄。
  - 熟字僻義與學測模擬題數量讀取 `data/quiz/manifest.json`，審查決定只來自 `data/quiz/review-overrides.json`。
- **延伸資料**（衍生字、同義字、反義字、搭配詞、大考中心級別）：字庫目前沒有這些欄位的資料；預留格式見 `docs/EXTENSION-DATA.md`。
- **列印與匯出**：只讀取字庫與紀錄，不寫入；CSV 欄位見 `js/tools/export.js`（`SENSE_HEADER` 等）。
- **離線清單**：`lab/sw.js` 的 `CORE`／`EXTRA` 由 `tools/build_offline.mjs` 依實際檔案產生（路徑、SHA-256、位元組數），見 `docs/PWA.md`。
- **版本與更新紀錄**：`js/site.js` 的 `SITE.version`（單一來源）、`data/changelog.json`（`{ versions: [{ version, date, title, items[] }] }`，最新在前）。

## 14. 模擬測驗補充字彙 `lab/data/supplement/`（v8.2.4 起）

學測詞彙模擬題（另行撰寫，不是學測原題）的選項中，有些字詞或字義不在 111～115 學測字庫。為了讓**每個選項**作答後都能顯示中文字義、可個別收藏與複習，又不把它們混入歷屆學測字庫，另外建立「模擬測驗補充字彙」。

- **不是歷屆學測字彙**：`isGsatSource: false`，字義沒有 `year`／`source`／`recordId`，網站上標示「補充字彙」「模擬測驗補充字彙・非歷屆學測字彙」。
- **另外統計**：載入後放在 `data.sup`（`entries`、`byId`、`senseById`、`senseToEntry`、`counts`），**不會**進入 `data.entries`、`data.senseById`、`data.counts`；868 個詞條、2,616 個字義的口徑不變。需要同時查兩者的功能（測驗選項、收藏星星、單字卡）明確使用 `senseAny(data, id)`／`entryOfSense(data, id)`／`entryAny(data, id)`。
- **ID**：詞條 `SUP` ＋ 4 位數（`SUP0053`），字義 `詞條ID-序號`（`SUP0053-1`）。一經發布永不變更、不重複使用、不依字母重新編號；`id-registry.json` 記錄每個 ID 對應的字詞（字義為 `字詞|詞性`），建置與稽核工具會檢查已發布的 ID 沒有消失或改指其他字。
- **不重複建立詞條**：學測字庫已收錄的字（含詞形變化，如 praised → praise；衍生字形，如 optional），選項直接對應字庫既有字義。只有字庫確實沒有題目所需的字義時才補充；若字庫已有同一個字（目前只有 transfer），必須寫 `lexiconEntryId`，且補充字義不可與字庫同詞性字義重疊。

```json
{
  "format": "gsat-vocabulary-lab/supplement-vocabulary", "formatVersion": 1,
  "dataset": "mock-supplement", "category": "mock-supplement", "title": "模擬測驗補充字彙",
  "isGsatSource": false, "createdIn": "v8.2.4", "reviewStatus": "pending-teacher-review",
  "counts": { "entries": 94, "senses": 95, "examples": 95, "options": 96 },
  "entries": [{
    "entryId": "SUP0053", "headword": "negligible", "type": "word", "category": "mock-supplement",
    "senses": [{
      "senseId": "SUP0053-1", "posRaw": "adj.", "pos": ["adj"], "text": "adj. 微不足道的、可忽略的",
      "gloss": "微不足道的、可忽略的", "meaning": "微不足道的、可忽略的",
      "example": { "en": "The difference in price between the two phones is negligible, ...", "zh": "這兩支手機的價差微不足道，..." },
      "usedIn": [{ "questionId": "MOCK-029", "option": "negligible" }]
    }]
  }]
}
```

| 欄位 | 說明 |
|---|---|
| `headword`、`type` | 英文（原形）；`word` 或 `phrase` |
| `posRaw`、`pos`、`text`、`gloss`、`meaning` | 詞性與繁體中文字義（依題目語境；`gloss` 不可含英文）；`text`＝`posRaw`＋空格＋`gloss` |
| `example.en`、`example.zh` | 英文例句與中文翻譯（v8.2.4 新撰寫，教師審查中） |
| `usedIn` | 使用這個字義的題目與選項文字（必須與 `mock-gsat.json` 的選項完全一致，建置時檢查） |
| `lexiconEntryId`、`note` | 學測字庫已有同一個字時必填（說明為何仍需補充） |

學生的收藏與熟悉度沿用 `senseStates`（字義 ID 為 `SUP…`）；學習分析、學習計畫、智慧複習只使用學測字庫字義。檢查規則在 `js/quiz/optsense.js` 的 `validateSupplement()`，由 `tools/build_quiz_bank.mjs` 與 `tools/audit_option_senses.mjs` 執行。

---

## 15. 跨年度相同義項對照 `lab/data/canonical-senses.json`（v8.3.0 起）

同一個字或片語在不同年度（或同一年度的不同題目）出現時，原題義、延伸義、補充義常常重複。v8.3.0 起，網站把**同一個整合詞條中詞性與語義相同**的原始字義視為一個學習單位（canonical sense），熟悉度、收藏、單字卡、智慧複習、測驗、單字本、學習計畫與統計都以它為單位。`lexicon.json` 與原始 HTML 完全不改。

### 15.1 判斷規則
1. 必須是同一個整合詞條（`entryId`），不跨詞條合併（例如 stick 的延伸字 stick to 與詞條 stick to 不合併，列在報告第 6 節）。
2. 詞性集合相同（由 `posRaw` 拆出；vi./vt. 與 vi. 視為不同），延伸字的字形欄位相同。
3. 語義相同：去除詞性後的中文字義完全相同者自動判定（`identical-text`，100 組）；文字不同但語義相同者逐組人工判斷並寫明理由（`same-meaning`，46 組，`decisions.json`）。
4. 一個字義同時涵蓋多個義項、與另一字義只有部分重疊者不合併（報告第 5 節，64 組）；詞性或語義不同者列入 `notMerged`（24 組）。
5. 同一張詞卡內文字不同的兩個字義視為作者刻意分列，不合併；文字完全相同的 16 組則合併。

### 15.2 ID
- **canonical ID**＝該義項最早出現的原始字義 ID（年度 → 原始詞條序 → 字義位置 O、X1、X2、X3），例如 call for「要求」111 的 `R111-0087-O` 與 113 的 `R113-0041-O` → canonical `R111-0087-O`，`R113-0041-O` 為 alias。
- alias 永久對照到 canonical ID（`canonical/registry.json`）；`tools/build_canonical.mjs --check` 會擋下刪除或改指已發布的對照。新年度加入時，與既有義項相同者沿用既有 canonical ID。
- canonical lemma＝既有的整合詞條 `entryId`（不新增 ID）。

### 15.3 檔案格式

```json
{
  "format": "gsat-vocabulary-lab/canonical-senses", "formatVersion": 1,
  "mapVersion": 1, "mapHash": "01047c71b7a9", "generator": "lab/tools/build_canonical.mjs",
  "lexicon": { "dataVersion": "1.0.0", "schemaVersion": "1.0.0", "sha256": "72f5b02a97fb731d" },
  "rule": "canonical sense ID＝該義項最早出現（年度→原始詞條序→字義位置）的原始字義 ID；…",
  "counts": { "entries": 868, "records": 941, "rawSenses": 2616, "canonicalSenses": 2454, "mergedGroups": 146, "aliasIds": 162,
              "entriesWithMerges": 77, "crossYearGroups": 118, "sameYearGroups": 28, "withinRecordGroups": 16,
              "originalRaw": 941, "originalCanonical": 899, "examplesRaw": 2616, "examplesUnique": 2566,
              "byBasis": { "identical-text": 100, "same-meaning": 46 }, "byYear": { "111": { "rawSenses": 480, "canonicalSenses": 477 }, "…": {} } },
  "groups": [
    { "id": "R111-0004-X1", "entryId": "E00756", "members": ["R111-0004-X1", "R115-0114-O"], "basis": "same-meaning",
      "examples": ["R111-0004-X1", "R115-0114-O"], "note": "stretch vi. 延伸；…同義。" }
  ]
}
```

| 欄位 | 說明 |
|---|---|
| `mapVersion`、`mapHash` | 對照版本與內容雜湊；學生端的遷移標記記錄這兩個值，對照改版時會再遷移一次 |
| `groups[].id` | canonical ID（＝`members[0]`） |
| `groups[].members` | 這個學習單位的全部原始字義 ID（依年度 → 詞條序 → 字義位置） |
| `groups[].basis` | `identical-text`（文字完全相同）或 `same-meaning`（人工判斷語義相同） |
| `groups[].examples` | 保留的例句來源（英文與中文都完全相同的例句只留第一句） |
| `groups[].note` | 人工判斷的理由（`same-meaning`） |

沒有列在 `groups` 的原始字義自己就是一個學習單位（canonical ID＝原始 ID）。

### 15.4 網站中的資料（`js/data.js`、`js/canon.js`）
- `data.entries[].senses`：學習單位（2,454）。每個學習單位的 `senseId` 是 canonical ID，顯示的字義與詞性取第一個原題義出處（沒有原題義就取最早出處，記在 `_.displayFrom`）。
- `_.members`（原始字義 ID）、`_.occ`（每個出處：`senseId`、`year`、`part`、`kind`、`text`）、`_.years`、`_.examples`（不重複的例句與年度）、`_.texts`（不同年度寫法）。含任一原題義出處就是原題義。
- `data.senseById`／`data.senseToEntry` 為 AliasMap：用舊 ID 查詢會得到同一個學習單位；原始字義保留在 `data.rawSenseById`（2,616）。
- `data.counts.senses`＝2,454、`data.counts.rawSenses`＝2,616；`data.canonical` 記錄對照版本、組數與是否載入成功。
- 篩選：年度、大題、原題／延伸以 `occMatch()` 判斷，任一出處**同時**符合全部條件才算（例：111＋原題義不包含 edge「優勢」，因為它在 111 是延伸義、113 才是原題義）。
- 對照表無法載入時，網站退回 2,616 個原始字義照常使用，且不執行學習紀錄遷移。

學習紀錄如何改用 canonical ID，見 [`STORAGE.md`](STORAGE.md) 第 11 節；整合結果與完整清單見 `docs/reports/canonical-report.md`、`canonical-groups.csv`。

### 15.5 人工確認的用法 `curated`（v8.8.0 起）

自動規則（15.1）不合併「一格寫了兩個以上詞性」的複合欄位，也不合併文字不同的同義字義。Howard 逐一確認過的詞條改寫在 `data/canonical/decisions.json` 的 `curated`，依「詞性＋實際字義」把該詞條的**每一個**原始字義分到一個用法（v8.8.0：`feature` E00329，4 種用法）：

```json
"curated": [{
  "entryId": "E00329", "headword": "feature", "confirmedBy": "Howard", "confirmedAt": "2026-12-18",
  "units": [
    { "key": "vt-feature", "posRaw": "vt.", "pattern": "feature + 名詞", "gloss": "以……為特色、主打……、由……演出",
      "members": ["R112-0141-X1", "R112-0141-X3", "R114-0128-O", "R114-0128-X3", "R115-0182-X1", "R115-0223-O"],
      "covers": [{ "senseId": "R115-0223-X1", "part": "vt. 以…為特色" }], "note": "…" }
  ],
  "exampleFixes": [{ "senseId": "R112-0141-O", "zhBefore": "呼拉圈曾出現在…", "zh": "在世界上好幾個不同地區的傳統慶典上，圓環都是儀式舞蹈中重要的一部分。", "reason": "…" }],
  "pending": ["115 閱讀測驗延伸義複合欄位寫了「五官」…"]
}]
```

| 欄位 | 說明 |
|---|---|
| `units[]` | 用法，依顯示順序。`posRaw`／`pattern`／`gloss` 是畫面顯示的「詞性＋句型｜中文」 |
| `units[].members` | 共用一筆熟悉度的原始字義。單一詞性的成員詞性必須與用法相同；複合欄位依**例句的實際用法**歸到一個用法 |
| `units[].covers` | 複合欄位中也列出這個用法的部分（`part`）：只當出處顯示、年度／大題篩選找得到；沒有例句、不轉移熟悉度 |
| `exampleFixes` | 只修正網站顯示的例句中文；`zhBefore` 必須等於字庫目前的中文（建置會檢查），字庫保留原譯 |
| `pending` | 待 Howard 確認的事項（列在報告） |

`canonical-senses.json` 中，人工確認的用法也是 `groups[]` 的一組（含單一成員的用法）：`basis: "curated"`，另有 `curated`（`key`、`order`、`posRaw`、`pos`、`pattern`、`gloss`、`text`、`confirmedBy`）、`compound`（成員中的複合欄位）、`covers`；檔案另有 `curatedEntries`（每個詞條的用法順序與待確認事項）與 `exampleFixes`。`counts.mergedGroups` 只算 2 個以上成員的組，`counts.curated` 記錄人工確認的詞條、用法、複合欄位、covers 與例句修正數。

- **canonical ID**：用法中最早出現的**非複合欄位**成員（沿用既有 ID）。已發布的學習單位整併到另一個學習單位時，`canonical/registry.json` 的 `merged` 會記錄 `{ into, mapVersion, reason, prevAliases }`，只能新增、不能改寫；舊 ID 經由它連到新的學習單位（例：R115-0223-O → R114-0128-O → R112-0141-X3）。
- **建置檢查**（`tools/build_canonical.mjs`）：每個原始字義只能屬於一個用法、不能漏分；詞性必須相符；covers 必須寫出 `part`；`exampleFixes` 原譯必須相符；`decisions.groups` 不得再引用人工確認的詞條；已發布的對照與整併紀錄不可刪改。`--check` 另檢查 `docs/reports/sense-merge-candidates.md`（其他詞條的複合欄位與部分重疊候選，只列出、不合併）。
- **網站**（`js/canon.js` 的 `curatedOf`、`coversOf`、`compoundInfo`、`isCompoundSource`、`exampleFixOf`、`curatedEntryOf`；`js/data.js`）：人工確認的學習單位 `text`／`posRaw`／`pos`／`gloss`／`pattern` 取確認的寫法，`curated: true`；`_.occ` 含 covers（`cover: true`、`coverPart`）；`_.examples` 原題義出處的例句在前，每句記 `kind`、`slotLabel`、`alsoFrom`（完全相同的其他出處）、`fixed`／`zhBefore`；詞條 `_.curated` 記錄用法順序。字庫（`js/views/library.js`）依用法順序列出，不依出處分組。
- 題庫：例句中文修正同步寫在 `data/quiz/quality-fixes.json` 的 `exampleFixes`（只有 `zhBefore`／`zh`，沒有 `from`／`to`），建置時只改對應題目的 `translation`。
