# 題庫格式與教師審查流程（Phase 5）

本文件說明「自我測驗 → 教師題庫」使用的題庫檔格式、匯入範本、審查清單，以及題目怎麼從「待審」變成學生看得到的題目。自動題目怎麼產生見 [QUIZ-GENERATION.md](QUIZ-GENERATION.md)，儲存位置見 [STORAGE.md](STORAGE.md) 第 7 節。

## 1. 題目來源與三種狀態

| 來源 | 檔案 | 預設狀態 | 學生何時看得到 |
|---|---|---|---|
| 自動產生題（12 種題型） | `data/quiz/auto/*.json` | `auto`（規則產生，已通過自動驗證） | 立即可用；教師標記「不通過」後排除 |
| 熟字僻義題 | `data/quiz/auto/rare-sense.json` | `pending` | 教師標記「通過」後（Phase 8.2.1 起 75 題已發布核准） |
| 學測模擬題（40 題，AI 草稿經審查修訂） | `data/quiz/mock-gsat.json` | `pending` | 教師標記「通過」後（Phase 8.2.1 起 40 題已發布核准） |
| 教師匯入題 | 只存在匯入的那台裝置（IndexedDB `meta` → `quizBanks`） | 依檔案的 `reviewStatus`，未填為 `pending` | `approved` 的題目 |

`reviewStatus` 的值：`auto`（自動題）、`pending`（待審）、`approved`（通過）、`rejected`（不通過）。只有 `auto` 與 `approved` 的題目會出現在學生測驗中。

審查決定的優先順序：**這台裝置的本機決定 → 已發布決定（`data/quiz/review-overrides.json`）→ 題庫檔本身的 `reviewStatus`**。

## 2. 題庫檔格式（JSON）

```json
{
  "format": "gsat-vocabulary-lab/question-bank",
  "formatVersion": 1,
  "bankId": "teacher-sample",
  "title": "教師題庫範本",
  "questions": [ { "questionId": "T-SAMPLE-001", "...": "..." } ]
}
```

也接受只有題目陣列的 JSON（`[ {...}, {...} ]`）。`options` 可以寫成字串陣列 `["abandon", "accelerate", "postpone", "imitate"]`，也可以寫成 `[{ "text": "abandon" }, ...]`。

v8.2.4 起建議寫成 `[{ "text": "abandon", "senseId": "R111-0001-O" }, ...]`：每個選項記錄字義 ID（學測字庫字義，或模擬測驗補充字彙 `SUP0001-1`），學生作答後才能看到每個選項的中文字義並個別收藏。網站題庫（`mock-gsat.json`、自動題）**必須**每個字彙選項都有字義 ID，建置時檢查；本機教師匯入題缺少時只提醒，作答後該選項顯示「教師匯入題沒有提供這個選項的字義」。

範本：[`data/quiz/templates/question-bank-template.json`](../data/quiz/templates/question-bank-template.json)。

## 3. CSV 格式

UTF-8（可含 BOM），第一列為欄位名稱：

```
questionId,entryId,senseId,questionType,questionText,optionA,optionB,optionC,optionD,correctAnswer,acceptedAnswers,explanation,translation,partOfSpeech,difficulty,source,validationStatus,reviewStatus
```

- 四個選項分別放在 `optionA`～`optionD`。
- v8.2.4 起可另加 `optionASenseId`～`optionDSenseId` 欄位，填入各選項的字義 ID（建議填寫）。
- `acceptedAnswers` 以「|」分隔多個可接受答案。
- 含逗號或換行的欄位請用雙引號包住，雙引號本身寫成兩個雙引號（Excel／Google 試算表另存 CSV 會自動處理）。

範本：[`data/quiz/templates/question-bank-template.csv`](../data/quiz/templates/question-bank-template.csv)。

## 4. 欄位說明

| 欄位 | 必填 | 說明 |
|---|---|---|
| `questionId` | 必填 | 題目 ID，3～80 個英數字、冒號、底線、連字號或句點，同一題庫不可重複（例：`T-2027-001`）。 |
| `entryId` | 必填 | 字庫詞條 ID（例：`E00007`）。 |
| `senseId` | 必填 | 要測驗的字義 ID（例：`R112-0030-O`），必須屬於 `entryId` 這個詞條。 |
| `questionType` | 必填 | 題型 key，教師題建議使用 `gsat-mock`（學測詞彙模擬）；也可用其他四選一或拼字題型。 |
| `questionText` | 必填 | 題幹。`gsat-mock` 需剛好一個空格（三個以上底線 `___`），原則上 20～25 個英文字。 |
| `options` | 四選一必填 | 四個選項，不可重複，詞性應一致。 |
| `options[].senseId` | 建議 | 各選項的字義 ID（v8.2.4；CSV 為 `optionASenseId`～`optionDSenseId`）。必須存在、正解選項必須等於 `senseId`、選項文字必須是該字義的字或其變化形。 |
| `correctAnswer` | 必填 | 正確答案，必須和其中一個選項完全相同。 |
| `acceptedAnswers` | 拼字題必填 | 可接受的答案（含 `correctAnswer`）。 |
| `explanation` | 建議 | 解析：判斷依據、誘答為何不適合。 |
| `translation` | 建議 | 題幹的中文翻譯。 |
| `partOfSpeech` | 選填 | 答案詞性（例：`v.`、`adj.`）。 |
| `difficulty` | 選填 | `B1`、`B2`、`C1` 或空白；為命題者預估的目標難度，**不是官方 CEFR 分級**（字庫目前沒有可靠的 CEFR 資料）。 |
| `source` | 選填 | 匯入時一律記為 `teacher-import`。 |
| `validationStatus` | 自動 | 匯入時由系統重新檢查並填入 `passed`／`warning`／`failed`，檔案中的值不採用。 |
| `reviewStatus` | 選填 | `pending`、`approved` 或 `rejected`。 |

題型 key：`meaning-choice`、`word-choice`、`spelling`、`cloze-choice`、`cloze-typing`、`listening`、`listen-spell`、`pos-choice`、`polysemy`、`rare-sense`、`matching`、`preposition`、`gsat-mock`。

## 5. 匯入時的自動檢查

匯入前會逐題檢查並顯示預覽，`failed` 的題目不會匯入：

- ID 格式；同檔或與現有題目重複（同 ID，或同題型、同題幹且同答案）。
- `entryId`／`senseId` 是否存在，字義是否屬於該詞條。
- 四選一：剛好四個選項、不重複、正確答案在選項中。
- 拼字題：`acceptedAnswers` 含正確答案。
- `gsat-mock`：題幹剛好一個空格；字數不在 20～25 字顯示警告。
- 選項字義（v8.2.4）：沒有字義 ID、ID 不存在、字義與選項文字不符時顯示提醒（本機匯入只提醒；網站題庫由 `tools/build_quiz_bank.mjs` 強制檢查，不符就停止建置）。
- 一次最多 2,000 題。

**自動檢查只能找出格式與規則可判斷的問題，無法保證答案唯一，仍需人工審查。**

## 6. 人工審查清單（每題逐項確認）

1. 答案唯一：只有一個選項在語意、文法上都正確，沒有近義字造成多重正解。
2. 誘答合理：三個誘答與正確答案詞性一致、程度相近，但放入題幹後明顯不通順或語意不合。
3. 選項格式：四個選項不重複，字長、詞形、大小寫沒有讓正確答案特別突出。
4. 詞形正確：時態、語態、單複數、主詞動詞一致；空格前後的冠詞（a／an）不會洩漏答案。
5. 題幹長度與句型：約 20～25 字，不以分詞構句為主要句型，語意自然、線索充分。
6. 難度：以 B2 為主，B1／C1 為輔；難度標示為預估值。
7. 解析與翻譯正確，沒有洩漏或誤導。
8. 不是學測原題，也沒有改寫字庫例句來湊字數。

## 7. 本機審查與正式發布

本站沒有伺服器，所以「審查」分成兩層：

1. **本機審查**：在「自我測驗 → 教師題庫 → 審查」逐題按「通過」或「不通過」（可寫備註）。決定只存在這台裝置（IndexedDB `meta` → `quizReviews`），立即影響這台裝置的測驗出題，不會改動任何題庫檔。
2. **正式發布**（讓所有學生都看到）：
   1. 在「匯出」按「匯出審查決定」，得到 `review-overrides.json`（包含已發布決定加上這台裝置的本機決定）。
   2. 用它取代 repo 的 `lab/data/quiz/review-overrides.json`，開 GitHub Pull Request。
   3. Howard 審查並合併後，GitHub Pages 更新，所有學生的裝置都會套用。
3. **新增正式題目**：教師題請放進新的題庫檔（或併入 `mock-gsat.json`），同樣經 Pull Request 合併。學生端匯入的本機題庫不會、也無法改動 GitHub 上的公開字庫或題庫。

`review-overrides.json` 格式：

```json
{
  "format": "gsat-vocabulary-lab/review-decisions",
  "formatVersion": 1,
  "updatedAt": "2026-12-11T08:00:00.000Z",
  "decisions": {
    "MOCK-001": { "reviewStatus": "approved", "note": "", "reviewedAt": "2026-12-11T08:00:00.000Z" },
    "rare-sense:R113-0042-X1": { "reviewStatus": "rejected", "note": "誘答 also 可通" }
  }
}
```

自動題的 `questionId` 為「題型:字義 ID」（例：`cloze-choice:R112-0030-O`）。審查決定只決定題目能不能用，不會改寫題目內容；要修正題目請改產生規則（`tools/build_quiz_bank.mjs`）或題庫檔後重新產生。

### 7.1 題目品質修正 `quality-fixes.json`（Phase 8.2 起）

審查決定只能讓整題停用；需要**修正題目內容**又不能改字庫時，寫在 `lab/data/quiz/quality-fixes.json`，執行 `node lab/tools/build_quiz_bank.mjs` 時套用（網站不會載入這個檔案）。questionId 不變，字庫與原始 HTML 保留原文。

```json
{
  "format": "gsat-vocabulary-lab/quiz-quality-fixes",
  "formatVersion": 1,
  "updatedAt": "2026-12-12",
  "excludeDistractors": { "cloze-choice:R111-0135-X2": { "words": ["obtain", "recall"], "reason": "放進句中也可能成立" } },
  "acceptAnswers": { "spelling:R113-0085-O": { "answers": ["deceased"], "reason": "同首字母、同字母數的同義字" } },
  "explanationNotes": { "cloze-typing:R113-0047-X1": { "note": "加在解析最後的說明", "reason": "…" } },
  "exampleFixes": { "R111-0138-O": { "from": "cloth that reflect … and are suitable", "to": "cloth that reflects … and is suitable", "reason": "…" } },
  "matchingConflicts": [ { "words": ["also", "besides"], "reason": "字義相近，不放在同一組配對" } ]
}
```

| 欄位 | 鍵 | 作用 |
|---|---|---|
| `excludeDistractors` | questionId | 這些字不可當這一題的誘答；產生器改選其他誘答（仍依固定種子）。建置後若選項中仍有這些字，建置失敗 |
| `acceptAnswers` | questionId（拼字類） | 加進 `acceptedAnswers`，解析補上「同義字 X 也算正確。」 |
| `explanationNotes` | questionId | 接在解析最後 |
| `exampleFixes` | senseId | 只在題庫中把例句的 `from` 換成 `to`（字庫例句找不到 `from` 時建置失敗）；用到這個例句的所有題型都套用 |
| `matchingConflicts` | 兩個字詞 | 寫進配對題的 `avoidWith`；組卷時這兩個字不會出現在同一組 |
| `glossFixes`（8.2.1） | senseId | 字庫中文字義含教學註記時（例：「為了那件事(非此題關係詞)」），只在題庫中把 `from` 換成 `to`：題目、正解、選項與解析都改；字庫保留原文 |
| `targetFixes`（8.2.1） | senseId | 字庫字形不適合當答案時（例：spectacle「眼鏡」要用複數 spectacles），在指定題型改題目、發音、正解、提示字數與解析，並加說明；漏改任何一處建置失敗 |
| `noteOnlySenses`（8.2.1） | senseId 清單 | 中文只是文法說明的字義（for which、gain worldwide recognition、redistributed、redistributing）：任何可出題的題目都不可用它們當選項，建置時檢查 |

`exampleFixes` 從 8.2.1 起可加 `zh`（同步修改中文翻譯）；`acceptAnswers` 可加 `note`（取代預設的「同義字 X 也算正確」，例如英式拼法 draught、enquiry）。

套用過修正的題目有 `qualityFix` 欄位（`distractors`／`accepted`／`note`／`example`／`matching-conflict`），`manifest.json` 的 `qualityFixes` 記錄各類數量。任何一筆修正沒有被用到（例如 questionId 打錯）時建置會失敗。
要停用整題仍然用 `review-overrides.json`（`rejected`）。Phase 8.2 的審查結果與修改前後對照見 `docs/review/phase8.2/`。

### 7.2 審查修訂題 `curated/rare-sense-revised.json`（Phase 8.2.1 起）

原熟字僻義 140 題逐題改用的修訂稿（AI 審查建議＋Claude 英文複核＋Howard Chang 最終審查，33 題的最終修正原檔在 `docs/review/phase8.2.1/final-review-patch.json`）。建置時由 `tools/build_quiz_bank.mjs` 套用，網站不載入這個檔案。

- 每題保留 `questionId`、`entryId`、`senseId`；正確選項連結目標 `senseId`，新撰誘答是純文字（不虛構 senseId）；`acceptedAnswers` 只有正解。
- `category`：`rare-sense`（75 題，在熟字僻義題型出題）、`polysemy`（63 題，教師核准 `polysemy:<senseId>` 後改用修訂稿出多義字辨識題，`rare-sense:<senseId>` 設為 rejected）、`hold`（2 題，spring up／彈簧，維持停用）。
- `dedupeGroup`：同一詞條、同一字義在不同年度重複收錄時共用同一組，同一次測驗只出一題（75 題熟字僻義共 60 組）。
- 是否出題一律看 `review-overrides.json`；沒有核准＝不出題。Howard Chang 於 2026-12-12 核准 178 題（熟字僻義 75、多義字辨識 63、學測模擬 40）；spring up 2 題維持待審，這兩個「彈簧」字義其他題型的 20 題設為 rejected。核准清單在 `docs/review/phase8.2.1/`（`approval-proposal.json` 狀態 confirmed，網站不載入）。
- 任何一題沒有被套用、選項不是 4 個、正解不唯一、標示位置錯誤時建置失敗。

## 8. 匯出

- **匯出審查決定**：見上節。
- **匯出學測模擬題**：`mock-gsat.json`，含目前的審查狀態，方便教師離線修改後再以 PR 提交。
- **匯出本機題庫**：每個匯入的題庫可各自匯出 JSON。

## 9. 待 Howard 確認

- 匯入檔中已標 `approved` 的題目，目前在匯入的那台裝置上會直接出題（視為教師已審）。若希望一律從「待審」開始，可改為匯入時忽略檔案中的 `approved`。

## 10. 選項字義的自動驗證（v8.2.4 起）

- `node lab/tools/build_quiz_bank.mjs`（含 `--check`）：所有自動題與學測模擬題的每個字彙選項都必須有有效且相符的字義 ID，`data/supplement/mock-vocab.json` 必須通過完整檢查（格式、永久 ID、例句與翻譯、`usedIn` 與題目一致、不可標示學測年度）；任何一項不符就停止建置。結果寫入 `manifest.json` 的 `optionSenses`（覆蓋率）與 `supplement`。
- `node lab/tools/audit_option_senses.mjs --strict`：完整稽核（逐題、逐選項、原因分析），可加 `--lab <其他版本的 lab 資料夾>` 比較修復前後；`--out` 輸出 JSON 與 Markdown 報告。
- 非字彙選項依設計不需要字義 ID，另外統計：詞性辨識題的詞性名稱、介系詞題的誘答介系詞、審查修訂題（多義字／熟字僻義）教師自寫的中文語境誘答。
- **新增學測模擬題的步驟**：(1) 在 `mock-gsat.json` 為每個選項填 `senseId`；字庫已有的字（含變化形）一律對應字庫字義。(2) 字庫沒有的字，在 `supplement/mock-vocab.json` 接續最後一個編號新增詞條（附例句、翻譯、`usedIn`），並在 `supplement/id-registry.json` 登記新 ID。(3) 執行 `node lab/tools/build_quiz_bank.mjs`、`node lab/tools/build_offline.mjs`，再執行 `node lab/tools/export_option_review.mjs` 產生教師審查表。

