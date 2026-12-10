# 資料遺漏、重複及異常檢查報告（Phase 1）

> 本報告由 `lab/tools/build_lexicon.py` 自動產生，請勿手動編輯。
> 轉換程式**只回報、不修改**原始資料；所有原文均逐字保留在 JSON 中。

嚴重度說明：

- **錯誤**：資料遺漏或數量不一致，必須處理。
- **警告**：可能的輸入錯誤，建議 Howard 回原始檔人工確認。
- **說明**：資料特性紀錄（例如跨年度重複），不需修正。

## 摘要：錯誤 0、警告 16、說明 994

**沒有任何資料遺漏或數量不一致。**

| # | 類別 | 檢查項目 | 嚴重度 | 筆數 | 處理方式 |
|---:|---|---|---|---:|---|
| 1 | 遺漏 | 必要欄位缺漏（w/src/sense/ex1/zh1、延伸義 sense/ex/zh） | — | 0 | 必須回原檔補齊 |
| 2 | 遺漏 | 欄位內容為空白 | — | 0 | 必須回原檔補齊 |
| 3 | 異常 | 欄位不是字串 | — | 0 | 必須回原檔修正 |
| 4 | 異常 | exts 不是陣列 | — | 0 | 必須回原檔修正 |
| 5 | 遺漏 | 詞卡沒有任何延伸義 | — | 0 | 建議確認 |
| 6 | 遺漏 | 大題宣告條數（count）與實際詞卡數不符 | — | 0 | 必須確認是否漏字 |
| 7 | 遺漏 | 頁尾宣告條數與實際詞卡數不符 | — | 0 | 必須確認是否漏字 |
| 8 | 遺漏 | 頁尾宣告例句數與實際例句數不符 | — | 0 | 必須確認是否漏句 |
| 9 | 異常 | 頁尾宣告數量無法解析 | — | 0 | 建議確認 |
| 10 | 異常 | 無法對應到考卷大題 | — | 0 | 必須確認 |
| 11 | 異常 | 原檔出現轉換程式未定義的欄位 | — | 0 | 已原樣保留於 extra，建議確認 |
| 12 | 重複 | 同一物件內欄位名稱重複（JavaScript 會以後者覆蓋前者） | — | 0 | 必須回原檔確認 |
| 13 | 異常 | 使用舊格式 ext/ex2/zh2 | — | 0 | 已轉為延伸義 |
| 14 | 重複 | 年度＋大題＋來源＋字詞完全相同的詞卡 | — | 0 | 必須確認是否重複輸入 |
| 15 | 重複 | 同一張詞卡內字義文字重複 | 警告 | 16 | 建議確認 |
| 16 | 重複 | 英文例句完全相同，但分屬不同詞條或不同字義 | — | 0 | 建議確認是否複製貼上 |
| 17 | 重複 | 中文翻譯完全相同，但分屬不同詞條或不同字義 | — | 0 | 建議確認是否複製貼上 |
| 18 | 異常 | 欄位前後有多餘空白 | — | 0 | 建議清理原檔 |
| 19 | 異常 | 欄位含連續空白 | — | 0 | 建議清理原檔 |
| 20 | 異常 | 欄位含換行或控制字元 | — | 0 | 建議清理原檔 |
| 21 | 異常 | 欄位含零寬字元 | — | 0 | 建議清理原檔 |
| 22 | 異常 | 欄位含不換行空白／英文含全形空白 | — | 0 | 建議清理原檔 |
| 23 | 異常 | 欄位含 HTML 標記或實體 | — | 0 | 建議確認 |
| 24 | 異常 | 含疑似簡體字（以常見簡體專用字比對） | — | 0 | 建議改為臺灣繁體 |
| 25 | 異常 | 英文例句含中文字 | — | 0 | 建議確認 |
| 26 | 異常 | 英文例句未以句點／問號／驚嘆號結尾 | — | 0 | 建議確認 |
| 27 | 異常 | 中文翻譯不含中文字 | — | 0 | 建議確認 |
| 28 | 異常 | 中文翻譯未以「。！？」結尾 | — | 0 | 建議確認 |
| 29 | 異常 | 來源代碼無法解析為題號 | — | 0 | 原文已保留；建議確認格式 |
| 30 | 重複 | 同一年度同一字詞出現在不同題目 | 說明 | 11 | 正常現象；分開保存為不同原始詞條 |
| 31 | 重複 | 同一字詞出現在不同年度 | 說明 | 56 | 已合併為同一整合詞條，所有來源與字義分開保存 |
| 32 | 重複 | 同一詞條、相同字義在不同出處重複使用同一英文例句 | 說明 | 69 | 正常現象（跨年度沿用）；分開保存 |
| 33 | 重複 | 同一詞條、相同字義在不同出處重複使用同一中文翻譯 | 說明 | 47 | 正常現象（跨年度沿用）；分開保存 |
| 34 | 重複 | 同一詞條在不同出處的字義文字完全相同 | 說明 | 88 | 未合併，供日後人工確認 |
| 35 | 重複 | 同一詞條在不同出處「詞性＋主要字義」相同但原文不同 | 說明 | 17 | 依指示不強制合併，供日後人工確認 |
| 36 | 異常 | 同一詞條在不同出處的寫法不同（如彎引號／直引號） | — | 0 | 顯示採第一個出處，原寫法保留於 variants |
| 37 | 說明 | 字詞以「原形 (原題字形)」標示（115 年格式） | 說明 | 12 | 詞條取原形，原題字形存於 surfaceForm |
| 38 | 說明 | 字義未以詞性縮寫開頭（語法標籤、縮寫說明等） | 說明 | 54 | 原文保留；pos 為空陣列 |
| 39 | 說明 | 使用了原檔詞性說明未列出的詞性縮寫 | 說明 | 3 | 已正規化並記錄於 posLabels |
| 40 | 說明 | 一個字義字串寫了多個詞性（如「vt. 處理；n. 地址」，原檔只配一個例句） | 說明 | 126 | 保留為一個字義，pos 列出全部詞性；不拆分，以免產生無例句或杜撰的字義 |
| 41 | 說明 | 延伸義說明的是其他字形或片語（衍生字、相關片語候選） | 說明 | 453 | 記錄於 sense.form；未自動填入 derivatives |
| 42 | 說明 | 例句中找不到字詞字形（啟發式，多為不規則變化） | 說明 | 49 | 僅供人工確認 |
| 43 | 說明 | 原檔大題沒有詞條（原檔已註明） | 說明 | 9 | 正常現象 |

> 另由驗證程式 `lab/tools/verify_lexicon.py` 檢查 ID 唯一性、參照完整性、原始檔未被修改、
> 以及「由 JSON 反向重建原始 VOC 資料，與原始 HTML 逐字比對」，結果見 `lab/docs/reports/test-report.md`。

## 1. 同一張詞卡內字義文字重複（警告，16 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 112 | 第 1212 行 `VOC.sections[6].groups[2].items[10]` | R112-0133「associate」同一張詞卡內有 2 個字義文字相同：n. 同事、夥伴（延伸義、補充 1；例句不同，分開保存） | R112-0133-X1 ／ R112-0133-X2 |
| 2 | 112 | 第 1423 行 `VOC.sections[6].groups[3].items[24]` | R112-0159「settlement」同一張詞卡內有 2 個字義文字相同：n. 和解、協議（延伸義、補充 1；例句不同，分開保存） | R112-0159-X1 ／ R112-0159-X2 |
| 3 | 112 | 第 1508 行 `VOC.sections[6].groups[4].items[2]` | R112-0169「firm」同一張詞卡內有 2 個字義文字相同：n. 公司（延伸義、補充 1；例句不同，分開保存） | R112-0169-X1 ／ R112-0169-X2 |
| 4 | 113 | 第 295 行 `VOC.sections[0].groups[0].items[15]` | R113-0016「atmosphere」同一張詞卡內有 2 個字義文字相同：n. 大氣層（延伸義、補充 1；例句不同，分開保存） | R113-0016-X1 ／ R113-0016-X2 |
| 5 | 113 | 第 330 行 `VOC.sections[0].groups[0].items[19]` | R113-0020「stand」同一張詞卡內有 2 個字義文字相同：n. 立場；take a stand（延伸義、補充 1；例句不同，分開保存） | R113-0020-X1 ／ R113-0020-X2 |
| 6 | 113 | 第 607 行 `VOC.sections[1].groups[0].items[14]` | R113-0055「constant」同一張詞卡內有 2 個字義文字相同：n. 常數（延伸義、補充 1；例句不同，分開保存） | R113-0055-X1 ／ R113-0055-X2 |
| 7 | 113 | 第 876 行 `VOC.sections[2].groups[0].items[9]` | R113-0090「bring forth」同一張詞卡內有 2 個字義文字相同：phr. 產生、提出（原題義、補充 1；例句不同，分開保存） | R113-0090-O ／ R113-0090-X2 |
| 8 | 113 | 第 1189 行 `VOC.sections[6].groups[2].items[2]` | R113-0127「ice」同一張詞卡內有 2 個字義文字相同：vt. 冰敷（原題義、補充 1；例句不同，分開保存） | R113-0127-O ／ R113-0127-X2 |
| 9 | 113 | 第 1198 行 `VOC.sections[6].groups[2].items[3]` | R113-0128「sprain」同一張詞卡內有 2 個字義文字相同：n. 扭傷（延伸義、補充 1；例句不同，分開保存） | R113-0128-X1 ／ R113-0128-X2 |
| 10 | 113 | 第 1497 行 `VOC.sections[6].groups[3].items[31]` | R113-0167「handle」同一張詞卡內有 2 個字義文字相同：n. 把手（延伸義、補充 1；例句不同，分開保存） | R113-0167-X1 ／ R113-0167-X2 |
| 11 | 114 | 第 264 行 `VOC.sections[0].groups[0].items[11]` | R114-0012「glare」同一張詞卡內有 2 個字義文字相同：n. 刺眼的光（延伸義、補充 1；例句不同，分開保存） | R114-0012-X1 ／ R114-0012-X2 |
| 12 | 114 | 第 404 行 `VOC.sections[0].groups[0].items[28]` | R114-0029「halt」同一張詞卡內有 2 個字義文字相同：n. 停止；come to a halt（延伸義、補充 1；例句不同，分開保存） | R114-0029-X1 ／ R114-0029-X2 |
| 13 | 114 | 第 674 行 `VOC.sections[1].groups[0].items[22]` | R114-0063「burst」同一張詞卡內有 2 個字義文字相同：n. 突發的一陣；a burst of laughter（延伸義、補充 1；例句不同，分開保存） | R114-0063-X1 ／ R114-0063-X2 |
| 14 | 114 | 第 969 行 `VOC.sections[6].groups[0].items[5]` | R114-0099「switch」同一張詞卡內有 2 個字義文字相同：n. 開關（延伸義、補充 1；例句不同，分開保存） | R114-0099-X1 ／ R114-0099-X2 |
| 15 | 114 | 第 1192 行 `VOC.sections[6].groups[2].items[5]` | R114-0127「chain」同一張詞卡內有 2 個字義文字相同：vt. 用鏈條拴住（延伸義、補充 1；例句不同，分開保存） | R114-0127-X1 ／ R114-0127-X2 |
| 16 | 114 | 第 1572 行 `VOC.sections[6].groups[4].items[8]` | R114-0175「haunt」同一張詞卡內有 2 個字義文字相同：n. 常去的地方（延伸義、補充 1；例句不同，分開保存） | R114-0175-X1 ／ R114-0175-X2 |

## 2. 同一年度同一字詞出現在不同題目（說明，11 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 |  | 111 年「present」出現 2 次（不同題目，分開保存） | E00577：R111-0120 21–30 P3 ／ R111-0126 31–34 P1 |
| 2 | 111 |  | 111 年「trial」出現 2 次（不同題目，分開保存） | E00813：R111-0033 9A ／ R111-0159 43–46 P5 |
| 3 | 112 |  | 112 年「make up」出現 2 次（不同題目，分開保存） | E00473：R112-0113 21–30 P1 ／ R112-0134 31–34 題組 |
| 4 | 112 |  | 112 年「pose」出現 2 次（不同題目，分開保存） | E00564：R112-0007 2C ／ R112-0155 39–42 P3 |
| 5 | 113 |  | 113 年「serve」出現 2 次（不同題目，分開保存） | E00688：R113-0019 5C ／ R113-0115 21–30 P1 |
| 6 | 114 |  | 114 年「credit」出現 2 次（不同題目，分開保存） | E00212：R114-0036 9D ／ R114-0132 35–38 P1 |
| 7 | 115 |  | 115 年「blend」出現 2 次（不同題目，分開保存） | E00086：R115-0218 47–50 B After Work ／ R115-0233 Q47–48 題幹及填空 |
| 8 | 115 |  | 115 年「carry」出現 2 次（不同題目，分開保存） | E00124：R115-0110 11–15 P3 ／ R115-0227 47–50 E Beyond World |
| 9 | 115 |  | 115 年「feature」出現 2 次（不同題目，分開保存） | E00329：R115-0182 39–42 P3 ／ R115-0223 47–50 D Something Different |
| 10 | 115 |  | 115 年「spring up」出現 2 次（不同題目，分開保存） | E00736：R115-0116 16–20 P1 ／ R115-0208 47–50 引言 |
| 11 | 115 |  | 115 年「vital」出現 2 次（不同題目，分開保存） | E00849：R115-0137 21–30 P3 ／ R115-0195 43–46 P3 |

## 3. 同一字詞出現在不同年度（說明，56 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 「acquire」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00017：R112-0131 31–34 P3 ／ R115-0135 21–30 P2 |
| 2 |  |  | 「adapt」出現於 113、114 年（已合併為同一詞條，字義分開保存） | E00019：R113-0177 47–50 題組 ／ R114-0134 35–38 P1 |
| 3 |  |  | 「agenda」出現於 111、112 年（已合併為同一詞條，字義分開保存） | E00028：R111-0055 14C ／ R112-0104 16–20 P1 |
| 4 |  |  | 「appeal」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00052：R113-0033 9A ／ R115-0191 39–42 P4 |
| 5 |  |  | 「arise」出現於 113、114、115 年（已合併為同一詞條，字義分開保存） | E00060：R113-0169 47–50 題組 ／ R114-0162 43–46 P3 ／ R115-0198 43–46 P4 |
| 6 |  |  | 「associate」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00068：R112-0133 31–34 P4 ／ R115-0154 31–34 P3 |
| 7 |  |  | 「atmosphere」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00072：R113-0016 4D ／ R115-0083 21–30 選項 C |
| 8 |  |  | 「boost」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00093：R113-0147 35–38 P4 ／ R115-0130 21–30 P2 |
| 9 |  |  | 「call for」出現於 111、113 年（已合併為同一詞條，字義分開保存） | E00119：R111-0087 21–30 選項 G(26) ／ R113-0041 11A |
| 10 |  |  | 「career」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00123：R111-0090 21–30 選項 J(27) ／ R115-0009 3A |
| 11 |  |  | 「claim」出現於 111、113 年（已合併為同一詞條，字義分開保存） | E00143：R111-0165 47–49 題組 ／ R113-0116 21–30 P1 |
| 12 |  |  | 「commercial」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00153：R111-0104 16–20 P2 ／ R115-0209 47–50 引言 |
| 13 |  |  | 「condition」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00172：R112-0123 31–34 P2 ／ R115-0107 11–15 P2 |
| 14 |  |  | 「consistency」出現於 112、113 年（已合併為同一詞條，字義分開保存） | E00184：R112-0091 31–34 選A ／ R113-0101 11–15 P2 |
| 15 |  |  | 「crash」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00208：R114-0061 16A ／ R115-0033 9A |
| 16 |  |  | 「credit」出現於 113、114 年（已合併為同一詞條，字義分開保存） | E00212：R113-0028 7D ／ R114-0036 9D ／ R114-0132 35–38 P1 |
| 17 |  |  | 「deem」出現於 111、114 年（已合併為同一詞條，字義分開保存） | E00226：R111-0113 21–30 P1 ／ R114-0138 35–38 P2 |
| 18 |  |  | 「edge」出現於 111、113 年（已合併為同一詞條，字義分開保存） | E00282：R111-0102 16–20 P1 ／ R113-0103 11–15 P2 |
| 19 |  |  | 「emerge」出現於 113、114、115 年（已合併為同一詞條，字義分開保存） | E00288：R113-0005 2A ／ R114-0100 11–15 P2 ／ R115-0151 31–34 P2 |
| 20 |  |  | 「encounter」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00292：R114-0173 47–50 題組 ／ R115-0164 35–38 P2 |
| 21 |  |  | 「end up」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00294：R113-0091 31–34 選A ／ R115-0205 43–46 P6 |
| 22 |  |  | 「engage in」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00296：R113-0044 11D ／ R115-0144 31–34 P1 |
| 23 |  |  | 「enormous」出現於 111、114 年（已合併為同一詞條，字義分開保存） | E00298：R111-0021 6A ／ R114-0028 7D |
| 24 |  |  | 「evolve」出現於 111、112、115 年（已合併為同一詞條，字義分開保存） | E00307：R111-0145 39–42 P3 ／ R112-0107 16–20 P2 ／ R115-0100 Q43–46 題幹與選項 |
| 25 |  |  | 「expectation」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00314：R113-0058 15B ／ R115-0011 3C |
| 26 |  |  | 「feature」出現於 112、114、115 年（已合併為同一詞條，字義分開保存） | E00329：R112-0141 35–38 P3 ／ R114-0128 31–34 P3 ／ R115-0182 39–42 P3 ／ R115-0223 47–50 D Something Different |
| 27 |  |  | 「impact」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00413：R111-0143 39–42 P2 ／ R115-0026 7B |
| 28 |  |  | 「in that」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00419：R113-0045 12A ／ R115-0076 19D |
| 29 |  |  | 「innovation」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00432：R114-0094 11–15 P1 ／ R115-0232 Q47–48 題幹及填空 |
| 30 |  |  | 「integrity」出現於 111、112 年（已合併為同一詞條，字義分開保存） | E00439：R111-0111 16–20 P4 ／ R112-0019 5C |
| 31 |  |  | 「look out for」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00468：R114-0056 14D ／ R115-0212 47–50 A Oh Eco |
| 32 |  |  | 「make up for」出現於 112、114 年（已合併為同一詞條，字義分開保存） | E00474：R112-0052 13D ／ R114-0053 14A |
| 33 |  |  | 「manipulate」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00479：R111-0044 11D ／ R115-0048 12D |
| 34 |  |  | 「match」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00483：R113-0079 20C ／ R115-0051 13C |
| 35 |  |  | 「meet」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00489：R111-0146 39–42 P3 ／ R115-0220 47–50 C Aroma Paradise |
| 36 |  |  | 「multiple」出現於 112、114 年（已合併為同一詞條，字義分開保存） | E00503：R112-0048 12D ／ R114-0027 7C |
| 37 |  |  | 「navigate」出現於 112、113 年（已合併為同一詞條，字義分開保存） | E00507：R112-0149 39–42 P2 ／ R113-0118 21–30 P2 |
| 38 |  |  | 「network」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00510：R112-0093 11–15 P1 ／ R115-0115 16–20 P1 |
| 39 |  |  | 「practice」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00574：R113-0113 16–20 P4 ／ R115-0200 43–46 P4 |
| 40 |  |  | 「preserve」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00578：R114-0052 13D ／ R115-0133 21–30 P2 |
| 41 |  |  | 「propose」出現於 112、113 年（已合併為同一詞條，字義分開保存） | E00591：R112-0096 11–15 P2 ／ R113-0029 8A |
| 42 |  |  | 「reference」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00616：R114-0081 21–30 選項 A(22) ／ R115-0180 39–42 P2 |
| 43 |  |  | 「reinforce」出現於 114、115 年（已合併為同一詞條，字義分開保存） | E00622：R114-0032 8D ／ R115-0064 16D |
| 44 |  |  | 「render」出現於 112、113 年（已合併為同一詞條，字義分開保存） | E00633：R112-0031 8C ／ R113-0122 21–30 P2 |
| 45 |  |  | 「retain」出現於 111、114、115 年（已合併為同一詞條，字義分開保存） | E00649：R111-0135 35–38 P2 ／ R114-0084 21–30 選項 D(25) ／ R115-0081 21–30 選項 A |
| 46 |  |  | 「settlement」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00693：R112-0159 43–46 P2 ／ R115-0163 35–38 P2 |
| 47 |  |  | 「snap」出現於 111、112 年（已合併為同一詞條，字義分開保存） | E00718：R111-0020 5D ／ R112-0008 2D |
| 48 |  |  | 「spot」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00731：R111-0106 16–20 P2 ／ R115-0113 11–15 P3 |
| 49 |  |  | 「stand」出現於 111、113 年（已合併為同一詞條，字義分開保存） | E00740：R111-0131 35–38 P1 ／ R113-0020 5D |
| 50 |  |  | 「state」出現於 113、115 年（已合併為同一詞條，字義分開保存） | E00742：R113-0121 21–30 P2 ／ R115-0221 47–50 C Aroma Paradise |
| 51 |  |  | 「stress」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00755：R111-0107 16–20 P2 ／ R115-0022 6B |
| 52 |  |  | 「stretch」出現於 111、115 年（已合併為同一詞條，字義分開保存） | E00756：R111-0004 1D ／ R115-0114 16–20 P1 |
| 53 |  |  | 「strike」出現於 111、114 年（已合併為同一詞條，字義分開保存） | E00757：R111-0035 9C ／ R114-0064 16D |
| 54 |  |  | 「struggle」出現於 112、115 年（已合併為同一詞條，字義分開保存） | E00760：R112-0100 11–15 P3 ／ R115-0036 9D |
| 55 |  |  | 「trend」出現於 111、114 年（已合併為同一詞條，字義分開保存） | E00812：R111-0053 14A ／ R114-0008 2D |
| 56 |  |  | 「trigger」出現於 111、112、114 年（已合併為同一詞條，字義分開保存） | E00814：R111-0157 43–46 P4 ／ R112-0124 31–34 P2 ／ R114-0153 39–42 P3 |

## 4. 同一詞條、相同字義在不同出處重複使用同一英文例句（說明，69 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：There is a long stretch of road without any shops or gas stations between these two villages. | R111-0004-X2 ／ R115-0114-X2 |
| 2 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：She snapped at her brother because he kept asking questions while she was trying to finish her homework. | R111-0020-X2 ／ R112-0008-X2 |
| 3 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：A snap decision to leave the party early helped us avoid getting caught in the heavy rain. | R111-0020-X3 ／ R112-0008-X3 |
| 4 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The loss of their home was a difficult trial for the family, but their neighbors offered generous support. | R111-0033-X2 ／ R111-0159-X2 |
| 5 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：It struck me that we had forgotten to invite our new classmate to the party on Friday evening. | R111-0035-X2 ／ R114-0064-X2 |
| 6 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The teacher struck his name from the list after learning that he could not attend the weekend event. | R111-0035-X3 ／ R114-0064-X3 |
| 7 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The company was criticized for manipulating sales figures to make its financial situation appear better than it really was. | R111-0044-X2 ／ R115-0048-X2 |
| 8 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The video began trending online after a famous singer shared it with millions of fans around the world. | R111-0053-X2 ／ R114-0008-X2 |
| 9 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Reducing traffic near schools is high on the agenda because many parents are concerned about their children's safety. | R111-0055-X2 ／ R112-0104-X2 |
| 10 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：I will call for you at seven tomorrow morning so that we can catch the first train together. | R111-0087-X2 ／ R113-0041-X2 |
| 11 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Several students called for changes to the school rules after discussing their concerns with members of the student council. | R111-0087-X3 ／ R113-0041-X3 |
| 12 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The dog edged toward the open door until it was close enough to escape into the garden. | R111-0102-X2 ／ R113-0103-X2 |
| 13 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The park is open to the public, but commercial photography requires permission from the local government office. | R111-0104-X2 ／ R115-0209-X2 |
| 14 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The doctor noticed a small red spot on her arm and asked whether it caused any pain or discomfort. | R111-0106-X2 ／ R115-0113-X2 |
| 15 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The manager made a spot check of the kitchen to see whether the staff were following safety rules. | R111-0106-X3 ／ R115-0113-X3 |
| 16 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：English learners often need to practice word stress because placing it incorrectly can make familiar words hard to recognize. | R111-0107-X2 ／ R115-0022-X2 |
| 17 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：He bought a small present for his grandmother because she had helped him prepare for his first trip abroad. | R111-0120-X2 ／ R111-0126-X2 |
| 18 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The present situation requires careful planning because many families are still struggling to recover from the recent flood. | R111-0120-X3 ／ R111-0126-X3 |
| 19 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The students decided to take a stand against bullying after hearing about an incident involving a younger classmate. | R111-0131-X2 ／ R113-0020-X2 |
| 20 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：We bought fresh fruit from a small stand near the entrance of the market on our way home. | R111-0131-X3 ／ R113-0020-X3 |
| 21 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：Students often retain new information better when they connect it to something they have experienced in their daily lives. | R111-0135-X2 ／ R114-0084-X2 ／ R115-0081-X2 |
| 22 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Changes in the weather can impact local farmers who depend on regular rainfall to grow healthy crops each season. | R111-0143-X2 ／ R115-0026-X2 |
| 23 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：The team evolved a new method of teaching vocabulary after trying several approaches with students of different ages. | R111-0145-X2 ／ R112-0107-X2 ／ R115-0100-X2 |
| 24 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The money from the fundraiser will help the family meet the cost of medical treatment for their daughter. | R111-0146-X2 ／ R115-0220-X2 |
| 25 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：The safety instructor explained that the trigger should never be touched unless the equipment was being used correctly. | R111-0157-X2 ／ R112-0124-X2 ／ R114-0153-X2 |
| 26 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The winner must claim the prize within thirty days by presenting a valid ticket at the customer service desk. | R111-0165-X2 ／ R113-0116-X2 |
| 27 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The family made a claim after their luggage was damaged during the flight and several valuable items were lost. | R111-0165-X3 ／ R113-0116-X3 |
| 28 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The researcher posed as an ordinary customer to find out how well the staff treated people in the store. | R112-0007-X2 ／ R112-0155-X2 |
| 29 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The poem was rendered into English by a writer who wanted to preserve its original rhythm and meaning. | R112-0031-X2 ／ R113-0122-X2 |
| 30 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The artist rendered the old building in soft colors to capture the quiet atmosphere of the street at dawn. | R112-0031-X3 ／ R113-0122-X3 |
| 31 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：We studied together over the weekend to make up for the lessons we had missed during the school trip. | R112-0052-X2 ／ R114-0053-X2 |
| 32 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The technician networked the computers so that students could easily share their files with others in the computer classroom. | R112-0093-X2 ／ R115-0115-X2 |
| 33 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Several students proposed their classmate for the award because she had helped organize many successful activities at the school. | R112-0096-X2 ／ R113-0029-X2 |
| 34 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The actors made themselves up before the performance so that the audience could recognize the different characters more easily. | R112-0113-X2 ／ R112-0134-X2 |
| 35 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Repeated practice can condition athletes to respond quickly when they hear the signal at the beginning of a race. | R112-0123-X2 ／ R115-0107-X2 |
| 36 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：You can borrow my bicycle on condition that you return it before I leave for work tomorrow morning. | R112-0123-X3 ／ R115-0107-X3 |
| 37 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The small business was acquired by a larger company that wanted to expand into the market for healthy snacks. | R112-0131-X2 ／ R115-0135-X2 |
| 38 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：She discussed the new project with several business associates before deciding whether to invest her savings in the company. | R112-0133-X2 ／ R115-0154-X2 |
| 39 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：He became an associate professor after spending several years conducting research and teaching undergraduate students at the university. | R112-0133-X3 ／ R115-0154-X3 |
| 40 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 4 次：The magazine published a feature about a village that had successfully reduced plastic waste through a community recycling project. | R112-0141-X2 ／ R114-0128-X2 ／ R115-0182-X2 ／ R115-0223-X2 |
| 41 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The film features several young actors who had never appeared in a major production before its release last year. | R112-0141-X3 ／ R114-0128-X3 |
| 42 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：New students sometimes need help navigating the challenges of living away from home for the first time in their lives. | R112-0149-X2 ／ R113-0118-X2 |
| 43 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The two neighbors reached a settlement after discussing how to share the cost of repairing the damaged garden fence. | R112-0159-X2 ／ R115-0163-X2 |
| 44 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：It emerged that several students had missed the announcement because their classroom computer was not working that morning. | R113-0005-X2 ／ R115-0151-X2 |
| 45 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Scientists study changes in the Earth's atmosphere to understand how human activities affect temperatures around the world over time. | R113-0016-X2 ／ R115-0083-X2 |
| 46 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：He returned to his hometown after serving a prison sentence and began working at a local repair shop. | R113-0019-X2 ／ R113-0115-X2 |
| 47 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The landlord served the tenant with a written notice before taking any further action to recover the unpaid rent. | R113-0019-X3 ／ R113-0115-X3 |
| 48 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：Students must earn enough credits in their chosen subjects before they can graduate from the university next year. | R113-0028-X2 ／ R114-0036-X2 ／ R114-0132-X2 |
| 49 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：The coach credited the players with the team's improvement because they had worked hard throughout the entire season. | R113-0028-X3 ／ R114-0036-X3 ／ R114-0132-X3 |
| 50 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The lawyer filed an appeal against the decision because he believed that the court had overlooked important evidence. | R113-0033-X2 ／ R115-0191-X2 |
| 51 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The novel appeals to young readers because its main character faces problems that many teenagers experience at school. | R113-0033-X3 ／ R115-0191-X3 |
| 52 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The teacher used a short video to engage the students' attention before introducing the main topic of the lesson. | R113-0044-X2 ／ R115-0144-X2 |
| 53 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The movie did not live up to our expectations, even though many of our friends had recommended it to us. | R113-0058-X2 ／ R115-0011-X2 |
| 54 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：She used a match to light the candle after the electricity went out during the heavy storm that evening. | R113-0079-X2 ／ R115-0051-X2 |
| 55 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Few restaurants in the area can match the quality of the food served at this small family-run restaurant. | R113-0079-X3 ／ R115-0051-X3 |
| 56 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：She moved to another state to attend university and had to learn how to manage her daily expenses independently. | R113-0121-X3 ／ R115-0221-X2 |
| 57 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 3 次：The guests arose from their seats when the speaker entered the hall and walked toward the front of the room. | R113-0169-X2 ／ R114-0162-X2 ／ R115-0198-X2 |
| 58 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The director adapted the popular novel into a short film that was shown at several international festivals last year. | R113-0177-X2 ／ R114-0134-X2 |
| 59 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Online learning is no longer the preserve of young people, as many older adults now take courses from home. | R114-0052-X2 ／ R115-0133-X2 |
| 60 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The villagers preserve fruit in jars so that they can enjoy it during the months when fresh fruit is unavailable. | R114-0052-X3 ／ R115-0133-X3 |
| 61 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：My computer crashed while I was editing the report, but luckily I had saved most of my work earlier. | R114-0061-X2 ／ R115-0033-X2 |
| 62 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Can I crash at your place tonight because the last train has already left and I cannot get home? | R114-0061-X3 ／ R115-0033-X3 |
| 63 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The company asked for a reference from someone who could describe her experience and ability to work with others. | R114-0081-X2 ／ R115-0180-X2 |
| 64 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Keep this chart for future reference because it contains several useful examples of how to organize information in a report. | R114-0081-X3 ／ R115-0180-X3 |
| 65 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Her unexpected encounter with a former teacher reminded her of the encouragement she had received as a high school student. | R114-0173-X2 ／ R115-0164-X2 |
| 66 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Several local newspapers carried the story of the students who had helped an injured bird return to the wild. | R115-0110-X2 ／ R115-0227-X2 |
| 67 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：Some animals can carry diseases without showing any obvious signs that they are sick or behaving in unusual ways. | R115-0110-X3 ／ R115-0227-X3 |
| 68 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：A broken spring inside the chair made it uncomfortable to sit on, so we decided to have it repaired. | R115-0116-X2 ／ R115-0208-X2 |
| 69 |  |  | 英文例句在同一詞條、字義文字相同的不同出處重複使用 2 次：The building was designed to blend in with the surrounding landscape rather than stand out from the other houses nearby. | R115-0218-X2 ／ R115-0233-X2 |

## 5. 同一詞條、相同字義在不同出處重複使用同一中文翻譯（說明，47 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：她對弟弟厲聲說話，因為他在她趕作業時一直問問題。 | R111-0020-X2 ／ R112-0008-X2 |
| 2 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：提早離開派對這個倉促的決定，讓我們避開了那場大雨。 | R111-0020-X3 ／ R112-0008-X3 |
| 3 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：失去家園對這家人來說是一場艱難的考驗，但鄰居給了他們慷慨的支持。 | R111-0033-X2 ／ R111-0159-X2 |
| 4 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：我突然想到，我們忘了邀請新同學參加星期五晚上的派對。 | R111-0035-X2 ／ R114-0064-X2 |
| 5 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：減少學校附近的車流是當前的重要議題，因為許多家長擔心孩子的安全。 | R111-0055-X2 ／ R112-0104-X2 |
| 6 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：我明天早上七點去接你，這樣我們就能一起搭上第一班火車。 | R111-0087-X2 ／ R113-0041-X2 |
| 7 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：好幾位學生和學生會成員討論過自己的顧慮之後，公開要求修改校規。 | R111-0087-X3 ／ R113-0041-X3 |
| 8 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：那隻狗慢慢朝敞開的門挪動，直到近到可以溜進花園裡。 | R111-0102-X2 ／ R113-0103-X2 |
| 9 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：他買了一份小禮物給祖母，因為她曾幫他準備第一趟出國的行程。 | R111-0120-X2 ／ R111-0126-X2 |
| 10 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：目前的情況需要審慎規畫，因為許多家庭仍在從近期的水災中復原。 | R111-0120-X3 ／ R111-0126-X3 |
| 11 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這些學生聽說一位學弟妹遭遇的事件之後，決定表明反霸凌的立場。 | R111-0131-X2 ／ R113-0020-X2 |
| 12 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：我們回家途中在市場入口附近的一個小攤位買了新鮮水果。 | R111-0131-X3 ／ R113-0020-X3 |
| 13 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這個團隊對不同年齡的學生試過好幾種做法之後，逐步發展出一套新的字彙教學法。 | R111-0145-X2 ／ R112-0107-X2 |
| 14 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這位安全教練說明，除非正在正確使用這套設備，否則絕對不能碰扳機。 | R111-0157-X2 ／ R112-0124-X2 |
| 15 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：得獎者必須在三十天內持有效票券到客服櫃台領取獎品。 | R111-0165-X2 ／ R113-0116-X2 |
| 16 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這家人的行李在飛行途中受損、好幾樣貴重物品遺失之後，提出了理賠申請。 | R111-0165-X3 ／ R113-0116-X3 |
| 17 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這位研究人員假扮成一般顧客，想了解店員對待客人的態度有多好。 | R112-0007-X2 ／ R112-0155-X2 |
| 18 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這首詩由一位希望保留原作韻律與意涵的作家翻譯成英文。 | R112-0031-X2 ／ R113-0122-X2 |
| 19 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這位畫家以柔和的色彩描繪那棟老建築，捕捉了黎明時街道安靜的氛圍。 | R112-0031-X3 ／ R113-0122-X3 |
| 20 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：好幾位學生提名這位同學角逐這個獎項，因為她幫忙籌辦過許多成功的校園活動。 | R112-0096-X2 ／ R113-0029-X2 |
| 21 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：演員們在演出前上了妝，好讓觀眾更容易分辨不同的角色。 | R112-0113-X2 ／ R112-0134-X2 |
| 22 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：你可以借我的腳踏車，條件是明天早上我出門上班前要還我。 | R112-0123-X3 ／ R115-0107-X3 |
| 23 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：新生有時需要協助，才能面對人生第一次離家生活的種種挑戰。 | R112-0149-X2 ／ R113-0118-X2 |
| 24 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：後來才明朗，有好幾位學生沒看到公告，因為他們教室的電腦那天早上故障了。 | R113-0005-X2 ／ R115-0151-X2 |
| 25 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：科學家研究地球大氣層的變化，以了解人類活動如何長期影響全球氣溫。 | R113-0016-X2 ／ R115-0083-X2 |
| 26 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：他服完刑期回到家鄉，開始在當地一家修理店工作。 | R113-0019-X2 ／ R113-0115-X2 |
| 27 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：房東在採取任何進一步追討欠租的行動之前，先向房客送達了書面通知。 | R113-0019-X3 ／ R113-0115-X3 |
| 28 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 3 次：學生必須在選修科目上修滿足夠的學分，才能在明年從大學畢業。 | R113-0028-X2 ／ R114-0036-X2 ／ R114-0132-X2 |
| 29 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 3 次：這位教練把球隊的進步歸功於球員，因為他們整季都很努力。 | R113-0028-X3 ／ R114-0036-X3 ／ R114-0132-X3 |
| 30 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這本小說吸引年輕讀者，因為主角面對的問題是許多青少年在學校都會遇到的。 | R113-0033-X3 ／ R115-0191-X3 |
| 31 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這一帶很少有餐廳比得上這家小型家庭餐館的食物品質。 | R113-0079-X3 ／ R115-0051-X3 |
| 32 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：她搬到另一州念大學，必須學著自己管理日常開銷。 | R113-0121-X3 ／ R115-0221-X2 |
| 33 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這位導演把這本暢銷小說改編成一部短片，去年在好幾個國際影展放映。 | R113-0177-X2 ／ R114-0134-X2 |
| 34 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：線上學習已不再是年輕人的專屬領域，現在許多年長者也在家修課。 | R114-0052-X2 ／ R115-0133-X2 |
| 35 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：村民把水果保存在玻璃罐裡，好在沒有新鮮水果的月份也能享用。 | R114-0052-X3 ／ R115-0133-X3 |
| 36 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：我在編輯報告時電腦當機了，幸好我先前已經存下大部分的內容。 | R114-0061-X2 ／ R115-0033-X2 |
| 37 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：我今晚可以在你那裡借住嗎？末班車已經開走，我回不了家。 | R114-0061-X3 ／ R115-0033-X3 |
| 38 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這家公司要求她提供一位推薦人，能說明她的經歷以及與人共事的能力。 | R114-0081-X2 ／ R115-0180-X2 |
| 39 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：請保留這張圖表供日後參考，裡面有幾個很有用的例子，說明如何在報告中整理資訊。 | R114-0081-X3 ／ R115-0180-X3 |
| 40 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：學生把新資訊和自己日常生活中的經驗連結起來時，往往能記得更牢。 | R114-0084-X2 ／ R115-0081-X2 |
| 41 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 3 次：這本雜誌刊出一篇專題報導，介紹一個村子如何透過社區回收計畫成功減少塑膠垃圾。 | R114-0128-X2 ／ R115-0182-X2 ／ R115-0223-X2 |
| 42 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：講者走進大廳、朝房間前方走去時，賓客們紛紛起身。 | R114-0162-X2 ／ R115-0198-X2 |
| 43 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：她與昔日老師的意外相遇，讓她想起高中時期曾得到的鼓勵。 | R114-0173-X2 ／ R115-0164-X2 |
| 44 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：好幾家地方報刊載了那些學生幫助一隻受傷的鳥回到野外的故事。 | R115-0110-X2 ／ R115-0227-X2 |
| 45 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：有些動物可能帶有疾病，卻看不出任何明顯的病徵或異常行為。 | R115-0110-X3 ／ R115-0227-X3 |
| 46 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：椅子裡有一根彈簧壞了，坐起來很不舒服，所以我們決定拿去修。 | R115-0116-X2 ／ R115-0208-X2 |
| 47 |  |  | 中文翻譯在同一詞條、字義文字相同的不同出處重複使用 2 次：這棟建築的設計是為了融入周遭景觀，而不是在附近其他房屋中顯得突出。 | R115-0218-X2 ／ R115-0233-X2 |

## 6. 同一詞條在不同出處的字義文字完全相同（說明，88 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 「acquire」有 2 個出處的字義文字完全相同：vt. 收購(企業)（例句不同）；未合併，供日後人工確認 | E00017：R112-0131-X2 ／ R115-0135-X2 |
| 2 |  |  | 「adapt」有 2 個出處的字義文字完全相同：vt. 改編(作品)（例句也相同）；未合併，供日後人工確認 | E00019：R113-0177-X2 ／ R114-0134-X2 |
| 3 |  |  | 「agenda」有 2 個出處的字義文字完全相同：n. 待處理的重要議題；on the agenda（例句也相同）；未合併，供日後人工確認 | E00028：R111-0055-X2 ／ R112-0104-X2 |
| 4 |  |  | 「appeal」有 2 個出處的字義文字完全相同：n. 上訴；an appeal against a decision（例句不同）；未合併，供日後人工確認 | E00052：R113-0033-X2 ／ R115-0191-X2 |
| 5 |  |  | 「appeal」有 2 個出處的字義文字完全相同：vi. 吸引；appeal to sb（例句也相同）；未合併，供日後人工確認 | E00052：R113-0033-X3 ／ R115-0191-X3 |
| 6 |  |  | 「arise」有 3 個出處的字義文字完全相同：vi. 起身(正式)（例句不同）；未合併，供日後人工確認 | E00060：R113-0169-X2 ／ R114-0162-X2 ／ R115-0198-X2 |
| 7 |  |  | 「associate」有 3 個出處的字義文字完全相同：n. 同事、夥伴（例句不同）；未合併，供日後人工確認 | E00068：R112-0133-X1 ／ R112-0133-X2 ／ R115-0154-X2 |
| 8 |  |  | 「associate」有 2 個出處的字義文字完全相同：adj. 副的；associate professor（例句不同）；未合併，供日後人工確認 | E00068：R112-0133-X3 ／ R115-0154-X3 |
| 9 |  |  | 「atmosphere」有 3 個出處的字義文字完全相同：n. 大氣層（例句不同）；未合併，供日後人工確認 | E00072：R113-0016-X1 ／ R113-0016-X2 ／ R115-0083-X2 |
| 10 |  |  | 「blend」有 2 個出處的字義文字完全相同：vi. 融入、與周遭相似；blend in（例句也相同）；未合併，供日後人工確認 | E00086：R115-0218-X2 ／ R115-0233-X2 |
| 11 |  |  | 「call for」有 2 個出處的字義文字完全相同：call on 拜訪、呼籲（例句不同）；未合併，供日後人工確認 | E00119：R111-0087-X1 ／ R113-0041-X1 |
| 12 |  |  | 「call for」有 2 個出處的字義文字完全相同：phr. 去接某人(英式)（例句也相同）；未合併，供日後人工確認 | E00119：R111-0087-X2 ／ R113-0041-X2 |
| 13 |  |  | 「call for」有 2 個出處的字義文字完全相同：phr. 公開要求(改革、行動)（例句也相同）；未合併，供日後人工確認 | E00119：R111-0087-X3 ／ R113-0041-X3 |
| 14 |  |  | 「carry」有 2 個出處的字義文字完全相同：vt. 刊載(新聞、報導)（例句也相同）；未合併，供日後人工確認 | E00124：R115-0110-X2 ／ R115-0227-X2 |
| 15 |  |  | 「carry」有 2 個出處的字義文字完全相同：vt. 攜帶(疾病)；carry a disease（例句也相同）；未合併，供日後人工確認 | E00124：R115-0110-X3 ／ R115-0227-X3 |
| 16 |  |  | 「claim」有 2 個出處的字義文字完全相同：vt. 索取、認領；claim a prize（例句也相同）；未合併，供日後人工確認 | E00143：R111-0165-X2 ／ R113-0116-X2 |
| 17 |  |  | 「claim」有 2 個出處的字義文字完全相同：n. 索賠；make a claim（例句也相同）；未合併，供日後人工確認 | E00143：R111-0165-X3 ／ R113-0116-X3 |
| 18 |  |  | 「commercial」有 2 個出處的字義文字完全相同：adj. 以營利為目的的（例句不同）；未合併，供日後人工確認 | E00153：R111-0104-X2 ／ R115-0209-X2 |
| 19 |  |  | 「condition」有 2 個出處的字義文字完全相同：vt. 使習慣、制約；condition sb to（例句不同）；未合併，供日後人工確認 | E00172：R112-0123-X2 ／ R115-0107-X2 |
| 20 |  |  | 「condition」有 2 個出處的字義文字完全相同：n. 條件；on condition that（例句也相同）；未合併，供日後人工確認 | E00172：R112-0123-X3 ／ R115-0107-X3 |
| 21 |  |  | 「consistency」有 2 個出處的字義文字完全相同：n. 一致性（例句不同）；未合併，供日後人工確認 | E00184：R112-0091-O ／ R113-0101-O |
| 22 |  |  | 「crash」有 2 個出處的字義文字完全相同：vi./vt. 撞擊、墜毀（例句不同）；未合併，供日後人工確認 | E00208：R114-0061-O ／ R115-0033-O |
| 23 |  |  | 「crash」有 2 個出處的字義文字完全相同：vi.(電腦、系統)當機（例句也相同）；未合併，供日後人工確認 | E00208：R114-0061-X2 ／ R115-0033-X2 |
| 24 |  |  | 「crash」有 2 個出處的字義文字完全相同：vi. 暫住、借宿(非正式)（例句也相同）；未合併，供日後人工確認 | E00208：R114-0061-X3 ／ R115-0033-X3 |
| 25 |  |  | 「credit」有 3 個出處的字義文字完全相同：n. 學分（例句也相同）；未合併，供日後人工確認 | E00212：R113-0028-X2 ／ R114-0036-X2 ／ R114-0132-X2 |
| 26 |  |  | 「credit」有 3 個出處的字義文字完全相同：vt. 將…歸功於；credit A with B（例句也相同）；未合併，供日後人工確認 | E00212：R113-0028-X3 ／ R114-0036-X3 ／ R114-0132-X3 |
| 27 |  |  | 「deem」有 2 個出處的字義文字完全相同：deem A (to be) B（例句不同）；未合併，供日後人工確認 | E00226：R111-0113-X1 ／ R114-0138-X1 |
| 28 |  |  | 「edge」有 2 個出處的字義文字完全相同：n. 邊緣（例句不同）；未合併，供日後人工確認 | E00282：R111-0102-O ／ R113-0103-X1 |
| 29 |  |  | 「edge」有 2 個出處的字義文字完全相同：vi./vt. 緩慢移動；edge toward（例句也相同）；未合併，供日後人工確認 | E00282：R111-0102-X2 ／ R113-0103-X2 |
| 30 |  |  | 「emerge」有 2 個出處的字義文字完全相同：vi.(事實、消息)逐漸明朗（例句也相同）；未合併，供日後人工確認 | E00288：R113-0005-X2 ／ R115-0151-X2 |
| 31 |  |  | 「encounter」有 2 個出處的字義文字完全相同：n. 偶然相遇、接觸；an encounter with（例句也相同）；未合併，供日後人工確認 | E00292：R114-0173-X2 ／ R115-0164-X2 |
| 32 |  |  | 「engage in」有 2 個出處的字義文字完全相同：engage vt. 吸引(注意力)；engage one's attention（例句不同）；未合併，供日後人工確認 | E00296：R113-0044-X2 ／ R115-0144-X2 |
| 33 |  |  | 「enormous」有 2 個出處的字義文字完全相同：adj. 巨大的（例句不同）；未合併，供日後人工確認 | E00298：R111-0021-O ／ R114-0028-O |
| 34 |  |  | 「enormous」有 2 個出處的字義文字完全相同：enormously adv. 非常（例句不同）；未合併，供日後人工確認 | E00298：R111-0021-X1 ／ R114-0028-X1 |
| 35 |  |  | 「evolve」有 3 個出處的字義文字完全相同：vt. 逐步發展出（例句不同）；未合併，供日後人工確認 | E00307：R111-0145-X2 ／ R112-0107-X2 ／ R115-0100-X2 |
| 36 |  |  | 「expectation」有 2 個出處的字義文字完全相同：n. 期望；live up to expectations（例句不同）；未合併，供日後人工確認 | E00314：R113-0058-X2 ／ R115-0011-X2 |
| 37 |  |  | 「feature」有 4 個出處的字義文字完全相同：n. 專題報導（例句不同）；未合併，供日後人工確認 | E00329：R112-0141-X2 ／ R114-0128-X2 ／ R115-0182-X2 ／ R115-0223-X2 |
| 38 |  |  | 「feature」有 2 個出處的字義文字完全相同：vt. 以…為特色、由…主演（例句不同）；未合併，供日後人工確認 | E00329：R112-0141-X3 ／ R114-0128-X3 |
| 39 |  |  | 「impact」有 2 個出處的字義文字完全相同：vt./vi. 影響；impact on（例句不同）；未合併，供日後人工確認 | E00413：R111-0143-X2 ／ R115-0026-X2 |
| 40 |  |  | 「in that」有 2 個出處的字義文字完全相同：conj. 因為、在於（例句不同）；未合併，供日後人工確認 | E00419：R113-0045-O ／ R115-0076-O |
| 41 |  |  | 「integrity」有 2 個出處的字義文字完全相同：n. 完整性（例句不同）；未合併，供日後人工確認 | E00439：R111-0111-O ／ R112-0019-X1 |
| 42 |  |  | 「integrity」有 2 個出處的字義文字完全相同：n. 正直、誠信（例句不同）；未合併，供日後人工確認 | E00439：R111-0111-X1 ／ R112-0019-O |
| 43 |  |  | 「make up」有 2 個出處的字義文字完全相同：phr. 化妝；make oneself up（例句也相同）；未合併，供日後人工確認 | E00473：R112-0113-X2 ／ R112-0134-X2 |
| 44 |  |  | 「make up for」有 2 個出處的字義文字完全相同：phr. 彌補（例句不同）；未合併，供日後人工確認 | E00474：R112-0052-O ／ R114-0053-O |
| 45 |  |  | 「make up for」有 2 個出處的字義文字完全相同：phr. 補償(失去的時間)（例句不同）；未合併，供日後人工確認 | E00474：R112-0052-X2 ／ R114-0053-X2 |
| 46 |  |  | 「manipulate」有 2 個出處的字義文字完全相同：vt. 操縱(數據、結果)（例句不同）；未合併，供日後人工確認 | E00479：R111-0044-X2 ／ R115-0048-X2 |
| 47 |  |  | 「match」有 2 個出處的字義文字完全相同：n. 火柴（例句不同）；未合併，供日後人工確認 | E00483：R113-0079-X2 ／ R115-0051-X2 |
| 48 |  |  | 「match」有 2 個出處的字義文字完全相同：vt. 媲美、比得上（例句也相同）；未合併，供日後人工確認 | E00483：R113-0079-X3 ／ R115-0051-X3 |
| 49 |  |  | 「meet」有 2 個出處的字義文字完全相同：vt. 應付、支付(費用)（例句不同）；未合併，供日後人工確認 | E00489：R111-0146-X2 ／ R115-0220-X2 |
| 50 |  |  | 「multiple」有 2 個出處的字義文字完全相同：n. 倍數（例句不同）；未合併，供日後人工確認 | E00503：R112-0048-X1 ／ R114-0027-X1 |
| 51 |  |  | 「navigate」有 2 個出處的字義文字完全相同：vt. 設法應付(困難處境)（例句也相同）；未合併，供日後人工確認 | E00507：R112-0149-X2 ／ R113-0118-X2 |
| 52 |  |  | 「network」有 2 個出處的字義文字完全相同：vt. 將…連成網路（例句不同）；未合併，供日後人工確認 | E00510：R112-0093-X2 ／ R115-0115-X2 |
| 53 |  |  | 「pose」有 2 個出處的字義文字完全相同：n. 姿勢（例句不同）；未合併，供日後人工確認 | E00564：R112-0007-O ／ R112-0155-X1 |
| 54 |  |  | 「pose」有 2 個出處的字義文字完全相同：vi. 假扮；pose as（例句也相同）；未合併，供日後人工確認 | E00564：R112-0007-X2 ／ R112-0155-X2 |
| 55 |  |  | 「present」有 2 個出處的字義文字完全相同：n. 禮物（例句也相同）；未合併，供日後人工確認 | E00577：R111-0120-X2 ／ R111-0126-X2 |
| 56 |  |  | 「present」有 2 個出處的字義文字完全相同：adj. 目前的；the present situation（例句也相同）；未合併，供日後人工確認 | E00577：R111-0120-X3 ／ R111-0126-X3 |
| 57 |  |  | 「preserve」有 2 個出處的字義文字完全相同：n. 專屬領域；the preserve of（例句也相同）；未合併，供日後人工確認 | E00578：R114-0052-X2 ／ R115-0133-X2 |
| 58 |  |  | 「preserve」有 2 個出處的字義文字完全相同：vt. 保存食物（例句也相同）；未合併，供日後人工確認 | E00578：R114-0052-X3 ／ R115-0133-X3 |
| 59 |  |  | 「propose」有 2 個出處的字義文字完全相同：vt. 提名；propose sb for（例句也相同）；未合併，供日後人工確認 | E00591：R112-0096-X2 ／ R113-0029-X2 |
| 60 |  |  | 「reference」有 2 個出處的字義文字完全相同：n. 推薦人、推薦信（例句也相同）；未合併，供日後人工確認 | E00616：R114-0081-X2 ／ R115-0180-X2 |
| 61 |  |  | 「reference」有 2 個出處的字義文字完全相同：n. 參考資料（例句也相同）；未合併，供日後人工確認 | E00616：R114-0081-X3 ／ R115-0180-X3 |
| 62 |  |  | 「reinforce」有 2 個出處的字義文字完全相同：vt. 加強、強化（例句不同）；未合併，供日後人工確認 | E00622：R114-0032-O ／ R115-0064-O |
| 63 |  |  | 「render」有 2 個出處的字義文字完全相同：vt. 翻譯；render A into B（例句也相同）；未合併，供日後人工確認 | E00633：R112-0031-X2 ／ R113-0122-X2 |
| 64 |  |  | 「render」有 2 個出處的字義文字完全相同：vt. 呈現、描繪（例句也相同）；未合併，供日後人工確認 | E00633：R112-0031-X3 ／ R113-0122-X3 |
| 65 |  |  | 「retain」有 2 個出處的字義文字完全相同：vt. 保留（例句不同）；未合併，供日後人工確認 | E00649：R111-0135-O ／ R114-0084-O |
| 66 |  |  | 「retain」有 3 個出處的字義文字完全相同：vt. 記住(資訊)（例句不同）；未合併，供日後人工確認 | E00649：R111-0135-X2 ／ R114-0084-X2 ／ R115-0081-X2 |
| 67 |  |  | 「serve」有 2 個出處的字義文字完全相同：vt. 服刑；serve a sentence（例句也相同）；未合併，供日後人工確認 | E00688：R113-0019-X2 ／ R113-0115-X2 |
| 68 |  |  | 「serve」有 2 個出處的字義文字完全相同：vt. 送達(法律文件)（例句也相同）；未合併，供日後人工確認 | E00688：R113-0019-X3 ／ R113-0115-X3 |
| 69 |  |  | 「settlement」有 2 個出處的字義文字完全相同：n. 聚落（例句不同）；未合併，供日後人工確認 | E00693：R112-0159-O ／ R115-0163-O |
| 70 |  |  | 「settlement」有 3 個出處的字義文字完全相同：n. 和解、協議（例句不同）；未合併，供日後人工確認 | E00693：R112-0159-X1 ／ R112-0159-X2 ／ R115-0163-X2 |
| 71 |  |  | 「snap」有 2 個出處的字義文字完全相同：vi. 厲聲說話；snap at sb（例句也相同）；未合併，供日後人工確認 | E00718：R111-0020-X2 ／ R112-0008-X2 |
| 72 |  |  | 「snap」有 2 個出處的字義文字完全相同：adj. 倉促的；a snap decision（例句也相同）；未合併，供日後人工確認 | E00718：R111-0020-X3 ／ R112-0008-X3 |
| 73 |  |  | 「spot」有 2 個出處的字義文字完全相同：n. 斑點；a red spot（例句不同）；未合併，供日後人工確認 | E00731：R111-0106-X2 ／ R115-0113-X2 |
| 74 |  |  | 「spot」有 2 個出處的字義文字完全相同：adj. 當場的、現場的；spot check（例句不同）；未合併，供日後人工確認 | E00731：R111-0106-X3 ／ R115-0113-X3 |
| 75 |  |  | 「spring up」有 2 個出處的字義文字完全相同：spring n. 彈簧（例句也相同）；未合併，供日後人工確認 | E00736：R115-0116-X2 ／ R115-0208-X2 |
| 76 |  |  | 「stand」有 3 個出處的字義文字完全相同：n. 立場；take a stand（例句不同）；未合併，供日後人工確認 | E00740：R111-0131-X2 ／ R113-0020-X1 ／ R113-0020-X2 |
| 77 |  |  | 「stand」有 2 個出處的字義文字完全相同：n. 攤位、架子（例句也相同）；未合併，供日後人工確認 | E00740：R111-0131-X3 ／ R113-0020-X3 |
| 78 |  |  | 「state」有 2 個出處的字義文字完全相同：n. 州（例句也相同）；未合併，供日後人工確認 | E00742：R113-0121-X3 ／ R115-0221-X2 |
| 79 |  |  | 「stress」有 2 個出處的字義文字完全相同：n. 重音；word stress（例句不同）；未合併，供日後人工確認 | E00755：R111-0107-X2 ／ R115-0022-X2 |
| 80 |  |  | 「stretch」有 2 個出處的字義文字完全相同：n. 一段(時間或路程)；a stretch of road（例句不同）；未合併，供日後人工確認 | E00756：R111-0004-X2 ／ R115-0114-X2 |
| 81 |  |  | 「strike」有 2 個出處的字義文字完全相同：vt. 使突然想到；it strikes sb that（例句也相同）；未合併，供日後人工確認 | E00757：R111-0035-X2 ／ R114-0064-X2 |
| 82 |  |  | 「strike」有 2 個出處的字義文字完全相同：vt. 刪除；strike sth from a list（例句不同）；未合併，供日後人工確認 | E00757：R111-0035-X3 ／ R114-0064-X3 |
| 83 |  |  | 「trend」有 2 個出處的字義文字完全相同：n. 趨勢（例句不同）；未合併，供日後人工確認 | E00812：R111-0053-O ／ R114-0008-O |
| 84 |  |  | 「trend」有 2 個出處的字義文字完全相同：vi. 成為熱門話題（例句不同）；未合併，供日後人工確認 | E00812：R111-0053-X2 ／ R114-0008-X2 |
| 85 |  |  | 「trial」有 2 個出處的字義文字完全相同：n. 磨難、考驗（例句也相同）；未合併，供日後人工確認 | E00813：R111-0033-X2 ／ R111-0159-X2 |
| 86 |  |  | 「trigger」有 3 個出處的字義文字完全相同：vt. 引發（例句不同）；未合併，供日後人工確認 | E00814：R111-0157-O ／ R112-0124-O ／ R114-0153-O |
| 87 |  |  | 「trigger」有 3 個出處的字義文字完全相同：n. 觸發因素（例句不同）；未合併，供日後人工確認 | E00814：R111-0157-X1 ／ R112-0124-X1 ／ R114-0153-X1 |
| 88 |  |  | 「trigger」有 3 個出處的字義文字完全相同：n. 扳機（例句不同）；未合併，供日後人工確認 | E00814：R111-0157-X2 ／ R112-0124-X2 ／ R114-0153-X2 |

## 7. 同一詞條在不同出處「詞性＋主要字義」相同但原文不同（說明，17 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 「arise」字義疑似相同但原文不同：vi. 起身(正式) ／ vi. 起身(正式) ／ vi. 起身(正式)；arise from；arose–arisen；rise 上升／raise 提高 ／ vi. 起身(正式)；未合併 | E00060：R113-0169-X2 ／ R114-0162-X2 ／ R115-0198-X1 ／ R115-0198-X2 |
| 2 |  |  | 「boost」字義疑似相同但原文不同：vt. 提升 ／ vt. 提升：boost cognition；未合併 | E00093：R113-0147-X1 ／ R115-0130-O |
| 3 |  |  | 「commercial」字義疑似相同但原文不同：adj. 商業的 ／ adj. 商業的：commercial zone；未合併 | E00153：R111-0104-O ／ R115-0209-O |
| 4 |  |  | 「edge」字義疑似相同但原文不同：n. 優勢；have an edge over ／ n. 優勢；未合併 | E00282：R111-0102-X1 ／ R113-0103-O |
| 5 |  |  | 「encounter」字義疑似相同但原文不同：vt. 遭遇 ／ vt. 遭遇：encountered floating ice；未合併 | E00292：R114-0173-X1 ／ R115-0164-O |
| 6 |  |  | 「feature」字義疑似相同但原文不同：vt. 以…為特色 ／ vt. 以…為特色：store features accessories；未合併 | E00329：R114-0128-O ／ R115-0223-O |
| 7 |  |  | 「meet」字義疑似相同但原文不同：vt. 滿足 ／ vt. 滿足：meet the shopper's taste；未合併 | E00489：R111-0146-O ／ R115-0220-O |
| 8 |  |  | 「multiple」字義疑似相同但原文不同：n. 倍數 ／ n. 倍數 ／ n. 倍數；a multiple of；未合併 | E00503：R112-0048-X1 ／ R114-0027-X1 ／ R114-0027-X2 |
| 9 |  |  | 「network」字義疑似相同但原文不同：n. 網絡 ／ n. 網絡：network of trade routes；未合併 | E00510：R112-0093-O ／ R115-0115-O |
| 10 |  |  | 「pose」字義疑似相同但原文不同：vt. 造成；pose a threat ／ vt. 造成；未合併 | E00564：R112-0007-X1 ／ R112-0155-O |
| 11 |  |  | 「practice」字義疑似相同但原文不同：n. 慣例 ／ n. 慣例：north up practice；未合併 | E00574：R113-0113-O ／ R115-0200-O |
| 12 |  |  | 「propose」字義疑似相同但原文不同：vi. 求婚 ／ vi. 求婚；propose to；未合併 | E00591：R112-0096-X1 ／ R113-0029-X1 |
| 13 |  |  | 「state」字義疑似相同但原文不同：vt. 陳述 ／ vt. 陳述：he states；未合併 | E00742：R113-0121-O ／ R115-0221-O |
| 14 |  |  | 「stretch」字義疑似相同但原文不同：vi. 延伸；stretch across ／ vi. 延伸：stretch back to；未合併 | E00756：R111-0004-X1 ／ R115-0114-O |
| 15 |  |  | 「trend」字義疑似相同但原文不同：vi. 呈現趨勢；trending 話題熱門的 ／ vi. 呈現趨勢；trending adj. 熱門的；未合併 | E00812：R111-0053-X1 ／ R114-0008-X1 |
| 16 |  |  | 「vital」字義疑似相同但原文不同：adj. 極重要的：be vital for ／ adj. 極重要的：vital to livelihood；未合併 | E00849：R115-0137-O ／ R115-0195-O |
| 17 |  |  | 「vital」字義疑似相同但原文不同：adj. 生命攸關的、充滿活力的；vital signs 生命徵象；be vital to ／ adj. 生命攸關的、充滿活力的；vital signs；be vital for/to；未合併 | E00849：R115-0137-X1 ／ R115-0195-X1 |

## 8. 字詞以「原形 (原題字形)」標示（115 年格式）（說明，12 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 115 | 115gsat.html:325 `VOC.sections[0].groups[0].items[20]` | 字詞含括號原題字形：dread (dreads) → 詞條 dread／原題字形 dreads | dread (dreads) |
| 2 | 115 | 115gsat.html:332 `VOC.sections[0].groups[0].items[21]` | 字詞含括號原題字形：stress (stresses) → 詞條 stress／原題字形 stresses | stress (stresses) |
| 3 | 115 | 115gsat.html:340 `VOC.sections[0].groups[0].items[22]` | 字詞含括號原題字形：wander (wanders) → 詞條 wander／原題字形 wanders | wander (wanders) |
| 4 | 115 | 115gsat.html:348 `VOC.sections[0].groups[0].items[23]` | 字詞含括號原題字形：escape (escapes) → 詞條 escape／原題字形 escapes | escape (escapes) |
| 5 | 115 | 115gsat.html:389 `VOC.sections[0].groups[0].items[28]` | 字詞含括號原題字形：shatter (shattered) → 詞條 shatter／原題字形 shattered | shatter (shattered) |
| 6 | 115 | 115gsat.html:397 `VOC.sections[0].groups[0].items[29]` | 字詞含括號原題字形：assault (assaulted) → 詞條 assault／原題字形 assaulted | assault (assaulted) |
| 7 | 115 | 115gsat.html:405 `VOC.sections[0].groups[0].items[30]` | 字詞含括號原題字形：overturn (overturned) → 詞條 overturn／原題字形 overturned | overturn (overturned) |
| 8 | 115 | 115gsat.html:413 `VOC.sections[0].groups[0].items[31]` | 字詞含括號原題字形：condemn (condemned) → 詞條 condemn／原題字形 condemned | condemn (condemned) |
| 9 | 115 | 115gsat.html:550 `VOC.sections[1].groups[0].items[8]` | 字詞含括號原題字形：doubt (doubts) → 詞條 doubt／原題字形 doubts | doubt (doubts) |
| 10 | 115 | 115gsat.html:558 `VOC.sections[1].groups[0].items[9]` | 字詞含括號原題字形：icon (icons) → 詞條 icon／原題字形 icons | icon (icons) |
| 11 | 115 | 115gsat.html:566 `VOC.sections[1].groups[0].items[10]` | 字詞含括號原題字形：match (matches) → 詞條 match／原題字形 matches | match (matches) |
| 12 | 115 | 115gsat.html:575 `VOC.sections[1].groups[0].items[11]` | 字詞含括號原題字形：clue (clues) → 詞條 clue／原題字形 clues | clue (clues) |

## 9. 字義未以詞性縮寫開頭（語法標籤、縮寫說明等）（說明，54 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 | 第 540 行 `VOC.sections[1].groups[0].items[6].sense` | R111-0047-O「had sprung」字義未以詞性縮寫開頭（parse=label）：過去完成式；先於過去時間發生 |  |
| 2 | 111 | 第 547 行 `VOC.sections[1].groups[0].items[7].sense` | R111-0048-O「have been springing」字義未以詞性縮寫開頭（parse=label）：現在完成進行式；持續出現 |  |
| 3 | 111 | 第 620 行 `VOC.sections[1].groups[0].items[16].sense` | R111-0057-O「get their worldwide fame」字義未以詞性縮寫開頭（parse=label）：動詞片語 獲得全球名聲(選項原文) |  |
| 4 | 111 | 第 627 行 `VOC.sections[1].groups[0].items[17].sense` | R111-0058-O「conform to the new mode」字義未以詞性縮寫開頭（parse=label）：動詞片語 遵循新模式 |  |
| 5 | 111 | 第 634 行 `VOC.sections[1].groups[0].items[18].sense` | R111-0059-O「make their visitors satisfied」字義未以詞性縮寫開頭（parse=label）：使役句型 使訪客滿意(選項原文) |  |
| 6 | 111 | 第 641 行 `VOC.sections[1].groups[0].items[19].sense` | R111-0060-O「keep the printed word alive」字義未以詞性縮寫開頭（parse=label）：動詞片語 使印刷文字延續 |  |
| 7 | 111 | 第 677 行 `VOC.sections[1].groups[0].items[24].sense` | R111-0065-O「used to be」字義未以詞性縮寫開頭（parse=label）：句型 過去曾經是 |  |
| 8 | 111 | 第 684 行 `VOC.sections[1].groups[0].items[25].sense` | R111-0066-O「were to be」字義未以詞性縮寫開頭（parse=label）：句型 預定是、假設是 |  |
| 9 | 111 | 第 691 行 `VOC.sections[1].groups[0].items[26].sense` | R111-0067-O「would have been」字義未以詞性縮寫開頭（parse=label）：句型 與過去事實相反的結果 |  |
| 10 | 111 | 第 698 行 `VOC.sections[1].groups[0].items[27].sense` | R111-0068-O「must have been」字義未以詞性縮寫開頭（parse=label）：句型 對過去的肯定推測 |  |
| 11 | 111 | 第 734 行 `VOC.sections[1].groups[0].items[32].sense` | R111-0073-O「cause conflict」字義未以詞性縮寫開頭（parse=label）：動詞片語 引發衝突 |  |
| 12 | 111 | 第 741 行 `VOC.sections[1].groups[0].items[33].sense` | R111-0074-O「rebuild strength」字義未以詞性縮寫開頭（parse=label）：動詞片語 重建力量 |  |
| 13 | 111 | 第 748 行 `VOC.sections[1].groups[0].items[34].sense` | R111-0075-O「spell disaster」字義未以詞性縮寫開頭（parse=label）：動詞片語 意味災難 |  |
| 14 | 111 | 第 757 行 `VOC.sections[1].groups[0].items[35].sense` | R111-0076-O「endure shock」字義未以詞性縮寫開頭（parse=label）：動詞片語 承受衝擊 |  |
| 15 | 112 | 第 719 行 `VOC.sections[1].groups[0].items[31].sense` | R112-0072-O「being redistributed」字義未以詞性縮寫開頭（parse=label）：被動進行形式 正被重新分配 |  |
| 16 | 112 | 第 918 行 `VOC.sections[6].groups[0].items[2].exts[0].sense` | R112-0095-X1「phenomenon」字義未以詞性縮寫開頭（parse=raw）：複數 phenomena；phenomenal adj. 非凡的 |  |
| 17 | 113 | 第 540 行 `VOC.sections[1].groups[0].items[5].sense` | R113-0046-O「with which」字義未以詞性縮寫開頭（parse=label）：關係詞組 與…一起、藉由… |  |
| 18 | 113 | 第 554 行 `VOC.sections[1].groups[0].items[7].sense` | R113-0048-O「to which」字義未以詞性縮寫開頭（parse=label）：關係詞組 指向、對於… |  |
| 19 | 113 | 第 656 行 `VOC.sections[1].groups[0].items[20].sense` | R113-0061-O「must be using」字義未以詞性縮寫開頭（parse=label）：句型 對現在進行動作的肯定推測 |  |
| 20 | 113 | 第 663 行 `VOC.sections[1].groups[0].items[21].sense` | R113-0062-O「could have used」字義未以詞性縮寫開頭（parse=label）：句型 過去本可使用 |  |
| 21 | 113 | 第 670 行 `VOC.sections[1].groups[0].items[22].sense` | R113-0063-O「had hardly used」字義未以詞性縮寫開頭（parse=label）：句型 過去完成式＋幾乎不 |  |
| 22 | 113 | 第 677 行 `VOC.sections[1].groups[0].items[23].sense` | R113-0064-O「were mostly using」字義未以詞性縮寫開頭（parse=label）：句型 過去進行式＋大多 |  |
| 23 | 114 | 第 504 行 `VOC.sections[1].groups[0].items[0].sense` | R114-0041-O「had spread」字義未以詞性縮寫開頭（parse=label）：過去完成式 已經傳播 |  |
| 24 | 114 | 第 511 行 `VOC.sections[1].groups[0].items[1].sense` | R114-0042-O「would spread」字義未以詞性縮寫開頭（parse=label）：過去觀點下的未來 將會傳播 |  |
| 25 | 114 | 第 518 行 `VOC.sections[1].groups[0].items[2].sense` | R114-0043-O「had been spreading」字義未以詞性縮寫開頭（parse=label）：過去完成進行式 一直在傳播 |  |
| 26 | 114 | 第 525 行 `VOC.sections[1].groups[0].items[3].sense` | R114-0044-O「would have spread」字義未以詞性縮寫開頭（parse=label）：假設語氣 過去本會傳播 |  |
| 27 | 114 | 第 693 行 `VOC.sections[1].groups[0].items[24].sense` | R114-0065-O「are not regular」字義未以詞性縮寫開頭（parse=label）：句型 不規律、不正常 |  |
| 28 | 114 | 第 700 行 `VOC.sections[1].groups[0].items[25].sense` | R114-0066-O「can hardly move」字義未以詞性縮寫開頭（parse=label）：句型 幾乎不能移動 |  |
| 29 | 114 | 第 707 行 `VOC.sections[1].groups[0].items[26].sense` | R114-0067-O「do not match」字義未以詞性縮寫開頭（parse=label）：句型 不相符 |  |
| 30 | 114 | 第 714 行 `VOC.sections[1].groups[0].items[27].sense` | R114-0068-O「are rarely cued」字義未以詞性縮寫開頭（parse=label）：被動語態 很少被提示 |  |
| 31 | 114 | 第 721 行 `VOC.sections[1].groups[0].items[28].sense` | R114-0069-O「aren’t」字義未以詞性縮寫開頭（parse=raw）：be 動詞否定省略 |  |
| 32 | 114 | 第 728 行 `VOC.sections[1].groups[0].items[29].sense` | R114-0070-O「won’t」字義未以詞性縮寫開頭（parse=raw）：will not 簡寫 表未來否定 |  |
| 33 | 114 | 第 735 行 `VOC.sections[1].groups[0].items[30].sense` | R114-0071-O「don’t」字義未以詞性縮寫開頭（parse=raw）：do not 簡寫 替代一般現在式動詞 |  |
| 34 | 114 | 第 742 行 `VOC.sections[1].groups[0].items[31].sense` | R114-0072-O「haven’t」字義未以詞性縮寫開頭（parse=raw）：have not 簡寫 完成式否定 |  |
| 35 | 115 | 第 495 行 `VOC.sections[1].groups[0].items[0].exts[0].sense` | R115-0041-X1「what is more」字義未以詞性縮寫開頭（parse=raw）：遞進補充；moreover；what's more |  |
| 36 | 115 | 第 498 行 `VOC.sections[1].groups[0].items[1].sense` | R115-0042-O「it turns out」字義未以詞性縮寫開頭（parse=label）：句型 結果發現、原來 |  |
| 37 | 115 | 第 638 行 `VOC.sections[1].groups[0].items[19].exts[0].sense` | R115-0060-X1「tolerant with」字義未以詞性縮寫開頭（parse=raw）：一般較常用 tolerant of/toward；tolerate vt. 容忍、耐受；tolerance n. 容忍、耐受度、公差 |  |
| 38 | 115 | 第 673 行 `VOC.sections[1].groups[0].items[24].sense` | R115-0065-O「would hardly develop」字義未以詞性縮寫開頭（parse=label）：動詞片語 幾乎不會發展 |  |
| 39 | 115 | 第 680 行 `VOC.sections[1].groups[0].items[25].sense` | R115-0066-O「had yet to develop」字義未以詞性縮寫開頭（parse=label）：動詞片語 當時尚未發展出來 |  |
| 40 | 115 | 第 687 行 `VOC.sections[1].groups[0].items[26].sense` | R115-0067-O「was fast developing」字義未以詞性縮寫開頭（parse=label）：動詞片語 正快速發展 |  |
| 41 | 115 | 第 694 行 `VOC.sections[1].groups[0].items[27].sense` | R115-0068-O「had almost developed」字義未以詞性縮寫開頭（parse=label）：動詞片語 當時已幾乎發展完成 |  |
| 42 | 115 | 第 701 行 `VOC.sections[1].groups[0].items[28].sense` | R115-0069-O「passed on to」字義未以詞性縮寫開頭（parse=label）：動詞片語 被傳給…(原句前有 is) |  |
| 43 | 115 | 第 709 行 `VOC.sections[1].groups[0].items[29].sense` | R115-0070-O「brought up as」字義未以詞性縮寫開頭（parse=label）：動詞片語 被培養為… |  |
| 44 | 115 | 第 717 行 `VOC.sections[1].groups[0].items[30].sense` | R115-0071-O「thought to have」字義未以詞性縮寫開頭（parse=label）：動詞片語 被認為擁有…(選項原文) |  |
| 45 | 115 | 第 724 行 `VOC.sections[1].groups[0].items[31].sense` | R115-0072-O「meant to be」字義未以詞性縮寫開頭（parse=label）：動詞片語 意在成為：is meant to be an enjoyable dining experience |  |
| 46 | 115 | 第 757 行 `VOC.sections[1].groups[0].items[35].exts[0].sense` | R115-0076-X1「in that」字義未以詞性縮寫開頭（parse=raw）：引導原因或解釋子句：differ in that…；in that case 在那種情況下 |  |
| 47 | 115 | 第 805 行 `VOC.sections[2].groups[0].items[1].exts[0].sense` | R115-0082-X1「depend on」字義未以詞性縮寫開頭（parse=raw）：依賴、信賴；depend on sb for sth；depend on whether… |  |
| 48 | 115 | 第 915 行 `VOC.sections[4].groups[0].items[0].exts[0].sense` | R115-0095-X1「break the ice」字義未以詞性縮寫開頭（parse=raw）：開啟交談、消除尷尬；icebreaker n. 破冰船、破冰活動 |  |
| 49 | 115 | 第 1188 行 `VOC.sections[6].groups[1].items[3].exts[0].sense` | R115-0129-X1「turn up」字義未以詞性縮寫開頭（parse=raw）：調高音量、被找到；turn up the volume；turn out 結果是 |  |
| 50 | 115 | 第 1479 行 `VOC.sections[6].groups[3].items[8].exts[0].sense` | R115-0166-X1「hold up」字義未以詞性縮寫開頭（parse=raw）：舉起、延誤、搶劫；hold up traffic；hold up well |  |
| 51 | 115 | 第 1531 行 `VOC.sections[6].groups[3].items[15].exts[0].sense` | R115-0173-X1「break up」字義未以詞性縮寫開頭（parse=raw）：分手、解散、放假(英)；break down 故障、崩潰；break out 爆發 |  |
| 52 | 115 | 第 1741 行 `VOC.sections[6].groups[3].items[43].exts[0].sense` | R115-0201-X1「take on」字義未以詞性縮寫開頭（parse=raw）：承擔、聘用、迎戰；take on responsibility；take on staff |  |
| 53 | 115 | 第 1829 行 `VOC.sections[6].groups[4].items[6].exts[0].sense` | R115-0212-X1「look out for」字義未以詞性縮寫開頭（parse=raw）：提防、留心尋找；look out! 小心；look after 照顧 |  |
| 54 | 115 | 第 1843 行 `VOC.sections[6].groups[4].items[8].exts[0].sense` | R115-0214-X1「aside from」字義未以詞性縮寫開頭（parse=raw）：亦可指除了…以外(排除)；apart from；aside adv. 在旁邊；set aside |  |

## 10. 使用了原檔詞性說明未列出的詞性縮寫（說明，3 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 |  |  | 詞性「v」未列於原檔詞性說明（legend），共 2 處 | R112-0070-O ／ R112-0071-O |
| 2 |  |  | 詞性「linking-v」未列於原檔詞性說明（legend），共 1 處 | R113-0073-O |
| 3 |  |  | 詞性「pp」未列於原檔詞性說明（legend），共 1 處 | R115-0188-O |

## 11. 一個字義字串寫了多個詞性（如「vt. 處理；n. 地址」，原檔只配一個例句）（說明，126 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 |  | R111-0013-X1「potentially」延伸義一個字義寫了多個詞性（pos＝adj/n） | potential adj. 潛在的；n. 潛力 |
| 2 | 111 |  | R111-0107-X1「stress」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 強調；n. 心理壓力 |
| 3 | 111 |  | R111-0108-X1「subject to」延伸義一個字義寫了多個詞性（pos＝n/adj） | subject n. 主題、科目；adj. 受…支配的 |
| 4 | 111 |  | R111-0125-X1「offering」延伸義一個字義寫了多個詞性（pos＝vt/n） | offer vt. 提供；n. 提議 |
| 5 | 111 |  | R111-0144-X1「mandatory」延伸義一個字義寫了多個詞性（pos＝n/vt） | mandate n. 授權；vt. 強制要求 |
| 6 | 111 |  | R111-0149-X1「total」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 完全的；n. 總數 |
| 7 | 111 |  | R111-0165-X1「claim」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 聲稱；n. 主張 |
| 8 | 111 |  | R111-0167-X1「discipline」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 學科；vt. 管教 |
| 9 | 112 |  | R112-0002-X1「greasy」延伸義一個字義寫了多個詞性（pos＝n/vt） | grease n. 油脂；vt. 塗油 |
| 10 | 112 |  | R112-0026-X1「counter」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 櫃檯；adj. 相反的 |
| 11 | 112 |  | R112-0039-X1「understandably」延伸義一個字義寫了多個詞性（pos＝n/adj） | understanding n. 理解；adj. 體諒的 |
| 12 | 112 |  | R112-0061-X1「back to」延伸義一個字義寫了多個詞性（pos＝adv/n/vt） | back adv./n. 向後、背部；vt. 支持 |
| 13 | 112 |  | R112-0083-X1「alert」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 警覺的；n. 警報 |
| 14 | 112 |  | R112-0087-X1「even」延伸義一個字義寫了多個詞性（pos＝adj/adv） | adj. 平坦的、偶數的；adv. 甚至 |
| 15 | 112 |  | R112-0115-X1「plain」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 平原；adj. 清楚的 |
| 16 | 112 |  | R112-0120-X1「average」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 平均；vt. 平均為 |
| 17 | 112 |  | R112-0123-X1「condition」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 條件；vt. 使習慣 |
| 18 | 112 |  | R112-0141-X1「feature」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 特徵；vt. 以…為特色 |
| 19 | 112 |  | R112-0160-X1「post」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 張貼；n. 職位 |
| 20 | 112 |  | R112-0162-X1「close」延伸義一個字義寫了多個詞性（pos＝vt/vi/adj） | vt./vi. 關閉；adj. 親近的 |
| 21 | 112 |  | R112-0175-X1「stick to」延伸義一個字義寫了多個詞性（pos＝vt/vi） | stick vt. 黏貼；vi. 卡住 |
| 22 | 112 |  | R112-0178-X1「do the trick」延伸義一個字義寫了多個詞性（pos＝n/vt） | trick n. 技巧；vt. 欺騙 |
| 23 | 113 |  | R113-0001-X1「spicy」延伸義一個字義寫了多個詞性（pos＝n/vt） | spice n. 香料；vt. 增添趣味 |
| 24 | 113 |  | R113-0012-X1「dock」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 碼頭；vt. 扣除工資 |
| 25 | 113 |  | R113-0021-X1「forceful」延伸義一個字義寫了多個詞性（pos＝vt/n） | force vt. 強迫；n. 力量 |
| 26 | 113 |  | R113-0028-X1「credit」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 信用、學分；vt. 歸功於 |
| 27 | 113 |  | R113-0066-X1「trained for」延伸義一個字義寫了多個詞性（pos＝n/vt） | train n. 火車；vt. 訓練 |
| 28 | 113 |  | R113-0068-X1「exhausted by」延伸義一個字義寫了多個詞性（pos＝vt/n） | exhaust vt. 用盡；n. 廢氣 |
| 29 | 113 |  | R113-0076-X1「decline」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 婉拒；n. 衰退 |
| 30 | 113 |  | R113-0110-X1「tap」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 水龍頭；vt. 利用資源 |
| 31 | 113 |  | R113-0135-X1「rule out」延伸義一個字義寫了多個詞性（pos＝n/vt） | rule n. 規則；vt. 統治 |
| 32 | 113 |  | R113-0157-X1「current」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 水流、潮流；adj. 目前的 |
| 33 | 113 |  | R113-0168-X1「secure」延伸義一個字義寫了多個詞性（pos＝adj/vt） | adj. 安全的；vt. 固定 |
| 34 | 114 |  | R114-0010-X1「trim」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 裝飾邊；adj. 整潔的 |
| 35 | 114 |  | R114-0011-X1「drain」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 消耗；n. 排水管 |
| 36 | 114 |  | R114-0019-X1「draft」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 起草；n. 氣流 |
| 37 | 114 |  | R114-0020-X1「plot」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 小塊土地；vt. 密謀 |
| 38 | 114 |  | R114-0023-X1「remote」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 微乎其微的；n. 遙控器 |
| 39 | 114 |  | R114-0035-X1「address」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 處理問題；n. 地址 |
| 40 | 114 |  | R114-0062-O「flush」原題義一個字義寫了多個詞性（pos＝vi/vt） | vi. 臉紅；vt. 沖洗 |
| 41 | 114 |  | R114-0065-X1「are not regular」延伸義一個字義寫了多個詞性（pos＝adj/n） | regular adj. 定期的、常客的；n. 常客 |
| 42 | 114 |  | R114-0074-X1「preventive measures」延伸義一個字義寫了多個詞性（pos＝vt/n） | measure vt. 測量；n. 措施 |
| 43 | 114 |  | R114-0081-X1「reference」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 參考資料；vt. 引用 |
| 44 | 114 |  | R114-0085-O「faithful」原題義一個字義寫了多個詞性（pos＝adj/n） | adj. 忠實的；n. the faithful 信徒 |
| 45 | 114 |  | R114-0105-X1「rock」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 岩石；vt. 震撼 |
| 46 | 114 |  | R114-0106-X1「motion」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 動議；vt. 示意 |
| 47 | 114 |  | R114-0112-X1「balance」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 餘額；vt. 平衡 |
| 48 | 114 |  | R114-0120-X1「date back」延伸義一個字義寫了多個詞性（pos＝n/vt） | date n. 日期；vt. 約會 |
| 49 | 114 |  | R114-0140-X1「file」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 檔案；vt. 歸檔 |
| 50 | 115 |  | R115-0002-X1「tight」延伸義一個字義寫了多個詞性（pos＝adj/adv） | adj. 緊的、嚴密的、拮据的、勢均力敵的；adv. 緊緊地：hold tight；money is tight；a tight race |
| 51 | 115 |  | R115-0013-X1「initially」延伸義一個字義寫了多個詞性（pos＝adj/n/vt） | initial adj. 最初的；n. 首字母；vt. 簽姓名縮寫 |
| 52 | 115 |  | R115-0015-X1「alternatively」延伸義一個字義寫了多個詞性（pos＝n/adj） | alternative n. 替代方案；adj. 替代的；an alternative to |
| 53 | 115 |  | R115-0016-X1「fundamentally」延伸義一個字義寫了多個詞性（pos＝adj/n） | fundamental adj. 根本的；n. 基本原理(常複數)；fundamentally different |
| 54 | 115 |  | R115-0019-X1「provision」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 法律條款、預先準備；provisions 糧食；vt. 供應物資；make provision for |
| 55 | 115 |  | R115-0021-X1「dread」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 恐懼；adj. 可怕的(較少見)；dread doing；in dread of |
| 56 | 115 |  | R115-0022-X1「stress」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 壓力、重音、應力；vt. 重讀；stress the importance of；under stress |
| 57 | 115 |  | R115-0025-X1「resource」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 財力、智謀；human resources；vt. 提供資源(英式)；resourceful adj. 足智多謀的 |
| 58 | 115 |  | R115-0040-X1「grave」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 莊重的；n. 墳墓；grave danger；from cradle to grave 從生到死；grave accent 重音符 |
| 59 | 115 |  | R115-0051-X1「match」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 火柴；vt./vi. 相配、匹敵、配對；match A with B；a perfect match |
| 60 | 115 |  | R115-0052-X1「clue」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 提示；vt. 提供線索(常用 clue sb in on)；have no clue 不知道 |
| 61 | 115 |  | R115-0067-X1「was fast developing」延伸義一個字義寫了多個詞性（pos＝adv/adj/vi/n） | fast adv. 快速地、牢牢地；adj. 快的；vi./n. 禁食 |
| 62 | 115 |  | R115-0078-X1「an intimate romantic dinner」延伸義一個字義寫了多個詞性（pos＝adj/vt） | intimate adj. 親密的、私人的；vt. 暗示(重音不同)；romantic n. 浪漫主義者／浪漫的人 |
| 63 | 115 |  | R115-0084-X1「delay」延伸義一個字義寫了多個詞性（pos＝vi/n） | vi. 耽擱；n. 延誤；delay doing；without delay |
| 64 | 115 |  | R115-0087-X1「function」延伸義一個字義寫了多個詞性（pos＝n/vi） | n. 職責、正式活動、函數；vi. 運作、起作用；function as |
| 65 | 115 |  | R115-0094-X1「distress」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 危難、困境；vt. 使苦惱；in distress；distress signal |
| 66 | 115 |  | R115-0096-X1「cost an arm and a leg」延伸義一個字義寫了多個詞性（pos＝vt/n） | cost vt. 花費、使付出代價；n. 成本；cost sb sth |
| 67 | 115 |  | R115-0098-X1「add fuel to the fire」延伸義一個字義寫了多個詞性（pos＝n/vt） | fuel n. 燃料；vt. 加燃料、助長；fuel anger；add fuel to the flames |
| 68 | 115 |  | R115-0099-X1「favor」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 恩惠、支持；vt. 偏愛；in favor of；do sb a favor |
| 69 | 115 |  | R115-0102-X1「share」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 份額、股份；vt. 共同使用、分擔；share sth with sb；market share |
| 70 | 115 |  | R115-0103-X1「pile」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt./vi. 堆積；pile up；n. 絨毛(地毯) |
| 71 | 115 |  | R115-0105-X1「leave」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt./vi. 離開、遺留、使維持狀態；n. 休假、許可；leave sth undone；on leave |
| 72 | 115 |  | R115-0107-X1「condition」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 條件、疾病、環境；vt. 使適應、訓練、保養；on condition that；in good condition |
| 73 | 115 |  | R115-0111-X1「mate」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 配偶、伴侶、朋友(英)、船副；vt. 使配對、交配 |
| 74 | 115 |  | R115-0113-X1「spot」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 斑點、少量；vt. 發現、認出、弄髒；on the spot 當場 |
| 75 | 115 |  | R115-0114-X1「stretch」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 拉伸、延長、勉強使用；n. 一段時間／路程、伸展；stretch one's budget |
| 76 | 115 |  | R115-0116-X1「spring up」延伸義一個字義寫了多個詞性（pos＝vi/n） | spring vi. 跳躍、突然出現；n. 春天、泉水、彈簧；spring–sprang–sprung |
| 77 | 115 |  | R115-0118-X1「pair」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 一對；vt./vi. 配對；pair up with；a pair of |
| 78 | 115 |  | R115-0119-X1「aid」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 協助；n. 援助、輔助工具；first aid；aid sb in doing |
| 79 | 115 |  | R115-0123-X1「portion」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 部分、份額；vt. 分配：portion out |
| 80 | 115 |  | R115-0124-X1「order」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 命令、訂購、排列；n. 順序、命令、訂單、秩序；in order；order sb to V |
| 81 | 115 |  | R115-0131-X1「shrink」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt. 使縮小；vi. 退縮；shrink from；shrank–shrunk；n. 精神科醫師(非正式) |
| 82 | 115 |  | R115-0133-X1「preserve」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 保存食物、防腐、保護；preserve fruit in syrup；n. 果醬、保護區 |
| 83 | 115 |  | R115-0136-X1「perfect」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 完美的、完全的；n. 完成式(文法)；perfect a technique(動詞重音在後) |
| 84 | 115 |  | R115-0139-X1「fatigue」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt./vi. 使疲倦／疲倦；n. 金屬疲勞；fatigues 軍服；mental fatigue |
| 85 | 115 |  | R115-0143-X1「gesture」延伸義一個字義寫了多個詞性（pos＝n/vi/vt） | n. 表示心意的行動；vi./vt. 打手勢；a gesture of goodwill |
| 86 | 115 |  | R115-0145-X1「hold true」延伸義一個字義寫了多個詞性（pos＝vt/vi） | hold vt. 握住、容納、舉辦、持有；vi. 維持；hold a meeting；hold one's breath |
| 87 | 115 |  | R115-0147-X1「stem from」延伸義一個字義寫了多個詞性（pos＝n/vt） | stem n. 莖、詞幹；vt. 阻止、遏止：stem the flow；stemmed–stemming |
| 88 | 115 |  | R115-0148-X1「decay」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 使腐朽(較少見)；n. 腐敗、衰退；tooth decay |
| 89 | 115 |  | R115-0152-X1「value」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 價值、數值、價值觀(values)；vt. 估價；value A at $100 |
| 90 | 115 |  | R115-0154-X1「associate」延伸義一個字義寫了多個詞性（pos＝vi/n/adj） | vi. 交往；n. 同事、夥伴；adj. 副的：associate professor；associate A with B |
| 91 | 115 |  | R115-0156-X1「resort to」延伸義一個字義寫了多個詞性（pos＝n/vi） | resort n. 度假勝地、求助手段；vi. resort to + N/V-ing；as a last resort |
| 92 | 115 |  | R115-0159-X1「sink」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 使沉沒、使降低；n. 水槽；sink into despair；sink–sank–sunk |
| 93 | 115 |  | R115-0160-X1「mark」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 記號、分數、痕跡；vt. 標記、評分、慶祝；mark the beginning of |
| 94 | 115 |  | R115-0162-X1「crew」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 機組人員、工作團隊；vt./vi. 擔任船員；a film crew |
| 95 | 115 |  | R115-0167-X1「drift」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 漂移、趨勢、堆積物；vt. 使漂流；drift apart；get the drift 領會大意 |
| 96 | 115 |  | R115-0168-X1「buckle」延伸義一個字義寫了多個詞性（pos＝vi/vt/n） | vi. 彎曲、屈服；vt. 扣上；n. 扣環；buckle up 繫好安全帶 |
| 97 | 115 |  | R115-0170-X1「abandon」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 放棄計畫、遺棄；n. 放縱、無拘束：with reckless abandon |
| 98 | 115 |  | R115-0171-X1「pitch」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt./vi. 投擲、推銷、俯仰；n. 音高、球場、推銷說詞、瀝青；sales pitch；pitch in 幫忙 |
| 99 | 115 |  | R115-0172-X1「seal」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 印章、封條、密封裝置；vt. 密封、封住、敲定；seal a deal |
| 100 | 115 |  | R115-0174-X1「at hand」延伸義一個字義寫了多個詞性（pos＝n/vt） | hand n. 手、協助、指針；vt. 交給；on hand 在手邊；in hand 在處理中 |
| 101 | 115 |  | R115-0176-X1「spiral」延伸義一個字義寫了多個詞性（pos＝n/vi/vt） | n. 螺旋、連鎖變化；vi./vt. 螺旋上升／下降；prices spiral upward |
| 102 | 115 |  | R115-0177-X1「wind」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 纏繞、上發條；wind–wound–wound；n. 風(讀 /wɪnd/)；wind up 結束、終於成為 |
| 103 | 115 |  | R115-0180-X1「reference」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 參考、推薦信、引文；vt. 引用；with reference to；refer to |
| 104 | 115 |  | R115-0182-X1「feature」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 特徵、專題、五官；vt./vi. 以…為特色、由…主演；feature in |
| 105 | 115 |  | R115-0184-X1「launch」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 發射、推出、創辦；n. 發射、上市；launch a campaign/product |
| 106 | 115 |  | R115-0186-X1「stumble」延伸義一個字義寫了多個詞性（pos＝vi/n） | vi. 結巴、偶然發現；n. 絆倒、失誤；stumble upon；stumble over |
| 107 | 115 |  | R115-0188-X1「cast」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 投擲、鑄造、選派演員、投票；n. 演員陣容、石膏；cast a shadow；cast–cast–cast |
| 108 | 115 |  | R115-0190-X1「concrete」延伸義一個字義寫了多個詞性（pos＝adj/vt） | adj. 具體的、實在的；vt. 用混凝土覆蓋；concrete evidence |
| 109 | 115 |  | R115-0191-X1「appeal」延伸義一個字義寫了多個詞性（pos＝n/vi/vt） | n. 呼籲、上訴；vi./vt. 呼籲、上訴、吸引；appeal to sb；appeal for help |
| 110 | 115 |  | R115-0199-X1「peak」延伸義一個字義寫了多個詞性（pos＝n/adj/vi） | n. 山峰、尖端；adj. 高峰時段的；vi. 達到頂峰；peak at；peak hours |
| 111 | 115 |  | R115-0200-X1「practice」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 練習、實踐、專業業務；vt./vi. 練習、執業(美式；英式動詞 practise)；put into practice |
| 112 | 115 |  | R115-0203-X1「dynamic」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 充滿活力的；n. 動力、互動關係；group dynamics；dynamic system |
| 113 | 115 |  | R115-0207-X1「exhibit」延伸義一個字義寫了多個詞性（pos＝vt/n） | vt. 表現(特質、症狀)；n. 展品、證物；exhibit symptoms；exhibition n. |
| 114 | 115 |  | R115-0208-X1「spring up」延伸義一個字義寫了多個詞性（pos＝n/vi） | spring n. 春天、彈簧、泉水；vi. 跳躍；spring–sprang–sprung |
| 115 | 115 |  | R115-0209-X1「commercial」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 營利的；n. 商業廣告；commerce n. 商業 |
| 116 | 115 |  | R115-0211-X1「green」延伸義一個字義寫了多個詞性（pos＝adj/n） | adj. 綠色的、未成熟的、缺乏經驗的；n. 綠色、蔬菜(複數)；green energy |
| 117 | 115 |  | R115-0215-X1「boast」延伸義一個字義寫了多個詞性（pos＝vi/vt/n） | vi./vt. 自誇；n. 自誇的話；boast about；boast of；a city boasting fine museums |
| 118 | 115 |  | R115-0216-X1「load」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 負荷、裝載量；vt. 裝載、載入；a load of；load A with B |
| 119 | 115 |  | R115-0219-X1「customize」延伸義一個字義寫了多個詞性（pos＝n/adj） | custom n. 習俗；adj. 訂製的；customize A for B；customized products |
| 120 | 115 |  | R115-0220-X1「meet」延伸義一個字義寫了多個詞性（pos＝vt/vi） | vt. 遇見、迎接、符合、支付；vi. 會合；meet expectations/needs；met–met |
| 121 | 115 |  | R115-0222-X1「antique」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 古董；adj. 古老的；antiquity n. 古代、古物 |
| 122 | 115 |  | R115-0223-X1「feature」延伸義一個字義寫了多個詞性（pos＝n/vt） | n. 特色、特徵、專題報導；vt. 以…為特色；a key feature |
| 123 | 115 |  | R115-0224-X1「accessory」延伸義一個字義寫了多個詞性（pos＝n/adj） | n. 附件、共犯(法律)；adj. 附屬的；an accessory to a crime |
| 124 | 115 |  | R115-0225-X1「range from A to B」延伸義一個字義寫了多個詞性（pos＝n/vi） | range n. 範圍、系列、山脈、爐具；vi. 變動、延伸；a wide range of |
| 125 | 115 |  | R115-0229-X1「jam」延伸義一個字義寫了多個詞性（pos＝n/vt/vi） | n. 塞車、卡住、即興演奏；vt./vi. 塞住、擠入、即興演奏；traffic jam |
| 126 | 115 |  | R115-0233-X1「blend」延伸義一個字義寫了多個詞性（pos＝vt/vi/n） | vt./vi. 混合；n. 混合物；blend A with B；be blended with |

## 12. 延伸義說明的是其他字形或片語（衍生字、相關片語候選）（說明，453 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 |  | R111-0008-X1「politician」延伸義說明的是其他字形／片語「political」 | political adj. 政治的；politics n. 政治 |
| 2 | 111 |  | R111-0013-X1「potentially」延伸義說明的是其他字形／片語「potential」 | potential adj. 潛在的；n. 潛力 |
| 3 | 111 |  | R111-0014-X1「delicately」延伸義說明的是其他字形／片語「delicate」 | delicate adj. 脆弱的、棘手的 |
| 4 | 111 |  | R111-0015-X1「ambiguously」延伸義說明的是其他字形／片語「ambiguous」 | ambiguous adj. 模稜兩可的 |
| 5 | 111 |  | R111-0016-X1「optionally」延伸義說明的是其他字形／片語「optional」 | optional adj. 選修的、非必要的 |
| 6 | 111 |  | R111-0021-X1「enormous」延伸義說明的是其他字形／片語「enormously」 | enormously adv. 非常 |
| 7 | 111 |  | R111-0025-X1「identical」延伸義說明的是其他字形／片語「be identical to」 | be identical to 與…相同 |
| 8 | 111 |  | R111-0026-X1「visible」延伸義說明的是其他字形／片語「visibility」 | visibility n. 能見度；invisible adj. 看不見的 |
| 9 | 111 |  | R111-0027-X1「available」延伸義說明的是其他字形／片語「be available to sb」 | be available to sb 可供某人使用 |
| 10 | 111 |  | R111-0028-X1「remarkable」延伸義說明的是其他字形／片語「remark」 | remark n./vt. 評論 |
| 11 | 111 |  | R111-0030-X1「absolute」延伸義說明的是其他字形／片語「absolutely」 | absolutely adv. 完全地 |
| 12 | 111 |  | R111-0031-X1「promising」延伸義說明的是其他字形／片語「promise」 | promise n./vt. 承諾；預示 |
| 13 | 111 |  | R111-0032-X1「eventual」延伸義說明的是其他字形／片語「eventually」 | eventually adv. 最後 |
| 14 | 111 |  | R111-0033-X1「trial」延伸義說明的是其他字形／片語「trial and error」 | trial and error 反覆試驗 |
| 15 | 111 |  | R111-0036-X1「quest」延伸義說明的是其他字形／片語「in quest of」 | in quest of 尋求 |
| 16 | 111 |  | R111-0046-X1「sprang」延伸義說明的是其他字形／片語「spring to mind」 | spring to mind 突然想到 |
| 17 | 111 |  | R111-0047-X1「had sprung」延伸義說明的是其他字形／片語「spring–sprang–sprung」 | spring–sprang–sprung；spring from 源於 |
| 18 | 111 |  | R111-0048-X1「have been springing」延伸義說明的是其他字形／片語「spring up」 | spring up 突然興起 |
| 19 | 111 |  | R111-0056-X1「announcement」延伸義說明的是其他字形／片語「announce」 | announce vt. 宣布 |
| 20 | 111 |  | R111-0057-X1「get their worldwide fame」延伸義說明的是其他字形／片語「gain worldwide recognition」 | gain worldwide recognition 較自然搭配 |
| 21 | 111 |  | R111-0058-X1「conform to the new mode」延伸義說明的是其他字形／片語「conform to」 | conform to 規範、標準 |
| 22 | 111 |  | R111-0059-X1「make their visitors satisfied」延伸義說明的是其他字形／片語「satisfy」 | satisfy vt. 使滿足；meet expectations |
| 23 | 111 |  | R111-0060-X1「keep the printed word alive」延伸義說明的是其他字形／片語「keep + O + adj.」 | keep + O + adj. 維持狀態 |
| 24 | 111 |  | R111-0061-X2「contrary to」延伸義說明的是其他字形／片語「contrary」 | contrary n. 相反的情況；evidence to the contrary |
| 25 | 111 |  | R111-0062-X1「except for」延伸義說明的是其他字形／片語「except that」 | except that 除了…這點之外 |
| 26 | 111 |  | R111-0063-X1「more of」延伸義說明的是其他字形／片語「more of A than B」 | more of A than B 與其說是B不如說是A |
| 27 | 111 |  | R111-0065-X1「used to be」延伸義說明的是其他字形／片語「be used to V-ing」 | be used to V-ing 習慣 |
| 28 | 111 |  | R111-0066-X1「were to be」延伸義說明的是其他字形／片語「be to V」 | be to V 預定、指示 |
| 29 | 111 |  | R111-0067-X1「would have been」延伸義說明的是其他字形／片語「would have + p.p.」 | would have + p.p. 假設過去結果 |
| 30 | 111 |  | R111-0068-X1「must have been」延伸義說明的是其他字形／片語「must have + p.p.」 | must have + p.p. 想必已… |
| 31 | 111 |  | R111-0071-X1「confront」延伸義說明的是其他字形／片語「be confronted with」 | be confronted with 面臨 |
| 32 | 111 |  | R111-0072-X1「intensify」延伸義說明的是其他字形／片語「intense」 | intense adj. 強烈的；intensity n. 強度 |
| 33 | 111 |  | R111-0074-X1「rebuild strength」延伸義說明的是其他字形／片語「strengthen」 | strengthen vt. 強化 |
| 34 | 111 |  | R111-0075-X2「spell disaster」延伸義說明的是其他字形／片語「spell」 | spell vt. 拼寫；spell a word |
| 35 | 111 |  | R111-0075-X3「spell disaster」延伸義說明的是其他字形／片語「spell」 | spell n. 咒語；cast a spell |
| 36 | 111 |  | R111-0076-X2「endure shock」延伸義說明的是其他字形／片語「shock」 | shock n. 休克；go into shock |
| 37 | 111 |  | R111-0077-X1「tolerate」延伸義說明的是其他字形／片語「tolerance」 | tolerance n. 容忍、耐受力 |
| 38 | 111 |  | R111-0078-X1「improve」延伸義說明的是其他字形／片語「improvement」 | improvement n. 改善 |
| 39 | 111 |  | R111-0079-X1「justify」延伸義說明的是其他字形／片語「justification」 | justification n. 正當理由 |
| 40 | 111 |  | R111-0080-X1「obtain」延伸義說明的是其他字形／片語「obtainable」 | obtainable adj. 可取得的 |
| 41 | 111 |  | R111-0081-X1「possible」延伸義說明的是其他字形／片語「possibility」 | possibility n. 可能性 |
| 42 | 111 |  | R111-0083-X1「risky」延伸義說明的是其他字形／片語「risk」 | risk vt./n. 冒險、風險 |
| 43 | 111 |  | R111-0087-X1「call for」延伸義說明的是其他字形／片語「call on」 | call on 拜訪、呼籲 |
| 44 | 111 |  | R111-0088-X1「try out」延伸義說明的是其他字形／片語「try out for」 | try out for 參加選拔 |
| 45 | 111 |  | R111-0092-X1「reunion」延伸義說明的是其他字形／片語「reunite」 | reunite vt./vi. 團聚 |
| 46 | 111 |  | R111-0093-X1「concentrate」延伸義說明的是其他字形／片語「concentrate on」 | concentrate on 專注於 |
| 47 | 111 |  | R111-0094-X1「concept」延伸義說明的是其他字形／片語「conceptual」 | conceptual adj. 概念上的 |
| 48 | 111 |  | R111-0096-X1「sustainable」延伸義說明的是其他字形／片語「sustain」 | sustain vt. 維持、承受 |
| 49 | 111 |  | R111-0103-X1「aesthetics」延伸義說明的是其他字形／片語「aesthetic」 | aesthetic adj. 美學的、美感的 |
| 50 | 111 |  | R111-0105-X1「break apart」延伸義說明的是其他字形／片語「break down」 | break down 故障、崩潰 |
| 51 | 111 |  | R111-0108-X1「subject to」延伸義說明的是其他字形／片語「subject」 | subject n. 主題、科目；adj. 受…支配的 |
| 52 | 111 |  | R111-0109-X1「distribute」延伸義說明的是其他字形／片語「distribution」 | distribution n. 分布 |
| 53 | 111 |  | R111-0110-X1「resist」延伸義說明的是其他字形／片語「resist V-ing」 | resist V-ing 忍住不做 |
| 54 | 111 |  | R111-0113-X1「deem」延伸義說明的是其他字形／片語「deem A (to be) B」 | deem A (to be) B |
| 55 | 111 |  | R111-0118-X1「dedicated」延伸義說明的是其他字形／片語「dedicate A to B」 | dedicate A to B 奉獻 |
| 56 | 111 |  | R111-0121-X1「die off」延伸義說明的是其他字形／片語「die out」 | die out 滅絕、消失 |
| 57 | 111 |  | R111-0125-X1「offering」延伸義說明的是其他字形／片語「offer」 | offer vt. 提供；n. 提議 |
| 58 | 111 |  | R111-0129-X1「dedicate」延伸義說明的是其他字形／片語「dedicated」 | dedicated adj. 熱忱的 |
| 59 | 111 |  | R111-0130-X1「see off」延伸義說明的是其他字形／片語「see to」 | see to 處理 |
| 60 | 111 |  | R111-0133-X1「nomadic」延伸義說明的是其他字形／片語「nomad」 | nomad n. 遊牧者 |
| 61 | 111 |  | R111-0136-X1「single-handedly」延伸義說明的是其他字形／片語「single-handed」 | single-handed adj. 獨自完成的 |
| 62 | 111 |  | R111-0137-X1「wrap」延伸義說明的是其他字形／片語「wrap up」 | wrap up 結束 |
| 63 | 111 |  | R111-0138-X1「opt for」延伸義說明的是其他字形／片語「option」 | option n. 選項 |
| 64 | 111 |  | R111-0139-X1「signify」延伸義說明的是其他字形／片語「significant」 | significant adj. 重要的 |
| 65 | 111 |  | R111-0140-X1「stand for」延伸義說明的是其他字形／片語「stand by」 | stand by 支持 |
| 66 | 111 |  | R111-0144-X1「mandatory」延伸義說明的是其他字形／片語「mandate」 | mandate n. 授權；vt. 強制要求 |
| 67 | 111 |  | R111-0145-X1「evolve」延伸義說明的是其他字形／片語「evolution」 | evolution n. 演化 |
| 68 | 111 |  | R111-0147-X1「ventilate」延伸義說明的是其他字形／片語「ventilation」 | ventilation n. 通風 |
| 69 | 111 |  | R111-0148-X1「lurk」延伸義說明的是其他字形／片語「lurk in the background」 | lurk in the background 潛藏 |
| 70 | 111 |  | R111-0153-X1「regain」延伸義說明的是其他字形／片語「regain confidence」 | regain confidence 恢復自信 |
| 71 | 111 |  | R111-0154-X1「counterpart」延伸義說明的是其他字形／片語「foreign counterpart」 | foreign counterpart 外國對應職位者 |
| 72 | 111 |  | R111-0155-X1「regenerate」延伸義說明的是其他字形／片語「regeneration」 | regeneration n. 再生、振興 |
| 73 | 111 |  | R111-0156-X1「replicate」延伸義說明的是其他字形／片語「replica」 | replica n. 複製品 |
| 74 | 111 |  | R111-0161-X1「war-torn」延伸義說明的是其他字形／片語「tear–tore–torn」 | tear–tore–torn 撕裂 |
| 75 | 111 |  | R111-0162-X1「flee」延伸義說明的是其他字形／片語「flee–fled–fled」 | flee–fled–fled；flee from |
| 76 | 111 |  | R111-0166-X1「displaced」延伸義說明的是其他字形／片語「displace」 | displace vt. 取代、移位 |
| 77 | 111 |  | R111-0168-X1「commitment」延伸義說明的是其他字形／片語「commit」 | commit vt. 犯罪、承諾 |
| 78 | 111 |  | R111-0171-X1「asylum」延伸義說明的是其他字形／片語「asylum seeker」 | asylum seeker 尋求庇護者 |
| 79 | 112 |  | R112-0002-X1「greasy」延伸義說明的是其他字形／片語「grease」 | grease n. 油脂；vt. 塗油 |
| 80 | 112 |  | R112-0009-X1「sibling」延伸義說明的是其他字形／片語「sibling rivalry」 | sibling rivalry 手足競爭 |
| 81 | 112 |  | R112-0010-X1「commuter」延伸義說明的是其他字形／片語「commute」 | commute vi./n. 通勤 |
| 82 | 112 |  | R112-0011-X1「ancestor」延伸義說明的是其他字形／片語「ancestral」 | ancestral adj. 祖先的 |
| 83 | 112 |  | R112-0012-X1「instructor」延伸義說明的是其他字形／片語「instruct」 | instruct vt. 指導、指示 |
| 84 | 112 |  | R112-0018-X1「generosity」延伸義說明的是其他字形／片語「generous」 | generous adj. 慷慨的、充足的 |
| 85 | 112 |  | R112-0020-X1「sincerity」延伸義說明的是其他字形／片語「sincere」 | sincere adj. 真誠的 |
| 86 | 112 |  | R112-0022-X1「fraction」延伸義說明的是其他字形／片語「a fraction of the cost」 | a fraction of the cost 成本的一小部分 |
| 87 | 112 |  | R112-0025-X1「provoke」延伸義說明的是其他字形／片語「provocation」 | provocation n. 挑釁 |
| 88 | 112 |  | R112-0027-X1「expose」延伸義說明的是其他字形／片語「expose A to B」 | expose A to B 使接觸 |
| 89 | 112 |  | R112-0029-X1「cripple」延伸義說明的是其他字形／片語「crippling」 | crippling adj. 造成嚴重損害的 |
| 90 | 112 |  | R112-0030-X1「accelerate」延伸義說明的是其他字形／片語「acceleration」 | acceleration n. 加速 |
| 91 | 112 |  | R112-0034-X1「disturb」延伸義說明的是其他字形／片語「disturbance」 | disturbance n. 干擾、騷動 |
| 92 | 112 |  | R112-0037-X1「undoubtedly」延伸義說明的是其他字形／片語「undoubted」 | undoubted adj. 無可置疑的 |
| 93 | 112 |  | R112-0039-X1「understandably」延伸義說明的是其他字形／片語「understanding」 | understanding n. 理解；adj. 體諒的 |
| 94 | 112 |  | R112-0040-X1「supposedly」延伸義說明的是其他字形／片語「be supposed to」 | be supposed to 應該 |
| 95 | 112 |  | R112-0041-X1「in no time」延伸義說明的是其他字形／片語「at no time」 | at no time 從未 |
| 96 | 112 |  | R112-0042-X1「by all means」延伸義說明的是其他字形／片語「by no means」 | by no means 絕非 |
| 97 | 112 |  | R112-0043-X1「but not quite」延伸義說明的是其他字形／片語「quite」 | quite adv. 相當、完全 |
| 98 | 112 |  | R112-0044-X1「and pretty much」延伸義說明的是其他字形／片語「pretty」 | pretty adv. 相當 |
| 99 | 112 |  | R112-0045-X1「universal」延伸義說明的是其他字形／片語「universally」 | universally adv. 普遍地 |
| 100 | 112 |  | R112-0046-X1「productive」延伸義說明的是其他字形／片語「productivity」 | productivity n. 生產力 |
| 101 | 112 |  | R112-0047-X1「conventional」延伸義說明的是其他字形／片語「convention」 | convention n. 慣例、大會 |
| 102 | 112 |  | R112-0049-X1「get over」延伸義說明的是其他字形／片語「get across」 | get across 傳達 |
| 103 | 112 |  | R112-0050-X1「compete for」延伸義說明的是其他字形／片語「competitive」 | competitive adj. 有競爭力的 |
| 104 | 112 |  | R112-0051-X1「give way to」延伸義說明的是其他字形／片語「give in」 | give in 讓步、屈服 |
| 105 | 112 |  | R112-0052-X1「make up for」延伸義說明的是其他字形／片語「make up」 | make up 編造、組成 |
| 106 | 112 |  | R112-0053-X1「reliance on」延伸義說明的是其他字形／片語「rely on」 | rely on 依靠 |
| 107 | 112 |  | R112-0054-X1「exposure to」延伸義說明的是其他字形／片語「expose」 | expose vt. 揭露 |
| 108 | 112 |  | R112-0055-X1「sensitivity to」延伸義說明的是其他字形／片語「sensitive」 | sensitive adj. 敏感的 |
| 109 | 112 |  | R112-0056-X1「reflection on」延伸義說明的是其他字形／片語「reflection」 | reflection n. 倒影、反映 |
| 110 | 112 |  | R112-0059-X1「despite」延伸義說明的是其他字形／片語「in spite of」 | in spite of 儘管 |
| 111 | 112 |  | R112-0060-X1「concerning」延伸義說明的是其他字形／片語「concern」 | concern n./vt. 擔憂、涉及 |
| 112 | 112 |  | R112-0061-X1「back to」延伸義說明的是其他字形／片語「back」 | back adv./n. 向後、背部；vt. 支持 |
| 113 | 112 |  | R112-0062-X1「free of」延伸義說明的是其他字形／片語「free」 | free vt. 釋放 |
| 114 | 112 |  | R112-0063-X1「long before」延伸義說明的是其他字形／片語「before long」 | before long 不久 |
| 115 | 112 |  | R112-0064-X1「straight on」延伸義說明的是其他字形／片語「straight」 | straight adj. 筆直的 |
| 116 | 112 |  | R112-0066-X1「perceptual」延伸義說明的是其他字形／片語「perception」 | perception n. 感知、觀念 |
| 117 | 112 |  | R112-0067-X1「mental」延伸義說明的是其他字形／片語「mentally」 | mentally adv. 心理上 |
| 118 | 112 |  | R112-0068-X1「external」延伸義說明的是其他字形／片語「external factors」 | external factors 外在因素；internal adj. 內部的 |
| 119 | 112 |  | R112-0069-X1「redistribute」延伸義說明的是其他字形／片語「redistribution」 | redistribution n. 重新分配 |
| 120 | 112 |  | R112-0070-X1「redistributed」延伸義說明的是其他字形／片語「distribute」 | distribute vt. 分發 |
| 121 | 112 |  | R112-0071-X1「redistributing」延伸義說明的是其他字形／片語「distribution」 | distribution n. 分布、分配 |
| 122 | 112 |  | R112-0072-X1「being redistributed」延伸義說明的是其他字形／片語「being + p.p.」 | being + p.p. 表被動 |
| 123 | 112 |  | R112-0074-X1「unusual」延伸義說明的是其他字形／片語「unusually」 | unusually adv. 異常地 |
| 124 | 112 |  | R112-0075-X1「severe」延伸義說明的是其他字形／片語「severely」 | severely adv. 嚴重地 |
| 125 | 112 |  | R112-0076-X1「aggressive」延伸義說明的是其他字形／片語「aggression」 | aggression n. 攻擊行為 |
| 126 | 112 |  | R112-0077-X1「varied with」延伸義說明的是其他字形／片語「vary from A to B」 | vary from A to B 從A到B不等 |
| 127 | 112 |  | R112-0078-X1「brought about」延伸義說明的是其他字形／片語「bring up」 | bring up 提起、養育 |
| 128 | 112 |  | R112-0079-X1「transferred from」延伸義說明的是其他字形／片語「transfer」 | transfer n. 轉移 |
| 129 | 112 |  | R112-0080-X1「accompanied by」延伸義說明的是其他字形／片語「accompany」 | accompany vt. 陪伴 |
| 130 | 112 |  | R112-0081-X1「absorption」延伸義說明的是其他字形／片語「absorb」 | absorb vt. 吸收、使專注 |
| 131 | 112 |  | R112-0082-X1「active」延伸義說明的是其他字形／片語「active voice」 | active voice 主動語態；activity n. 活動 |
| 132 | 112 |  | R112-0085-X1「option」延伸義說明的是其他字形／片語「optional」 | optional adj. 非必要的 |
| 133 | 112 |  | R112-0089-X1「pass through」延伸義說明的是其他字形／片語「pass away」 | pass away 去世；pass on 傳遞 |
| 134 | 112 |  | R112-0090-X1「reach for」延伸義說明的是其他字形／片語「reach」 | reach n. 範圍；within reach |
| 135 | 112 |  | R112-0090-X2「reach for」延伸義說明的是其他字形／片語「reach」 | reach vt. 達到(程度、目標) |
| 136 | 112 |  | R112-0099-X1「intense」延伸義說明的是其他字形／片語「intensity」 | intensity n. 強度 |
| 137 | 112 |  | R112-0102-X1「transmission」延伸義說明的是其他字形／片語「transmit」 | transmit vt. 傳輸 |
| 138 | 112 |  | R112-0103-X1「consensus」延伸義說明的是其他字形／片語「reach a consensus」 | reach a consensus 達成共識 |
| 139 | 112 |  | R112-0104-X1「agenda」延伸義說明的是其他字形／片語「hidden agenda」 | hidden agenda 隱藏的動機 |
| 140 | 112 |  | R112-0111-X1「resemble」延伸義說明的是其他字形／片語「resemblance」 | resemblance n. 相似 |
| 141 | 112 |  | R112-0112-X1「figure out」延伸義說明的是其他字形／片語「figure」 | figure n. 數字、人物 |
| 142 | 112 |  | R112-0116-X1「replace」延伸義說明的是其他字形／片語「replace A with B」 | replace A with B 以B取代A |
| 143 | 112 |  | R112-0117-X1「get rid of」延伸義說明的是其他字形／片語「rid A of B」 | rid A of B 使A擺脫B |
| 144 | 112 |  | R112-0118-X1「functional」延伸義說明的是其他字形／片語「function」 | function vi. 運作、充當 |
| 145 | 112 |  | R112-0121-X1「consciousness」延伸義說明的是其他字形／片語「conscious」 | conscious adj. 有意識的；be conscious of |
| 146 | 112 |  | R112-0122-X1「in one go」延伸義說明的是其他字形／片語「on the go」 | on the go 忙碌中 |
| 147 | 112 |  | R112-0125-X1「evoke」延伸義說明的是其他字形／片語「evoke memories」 | evoke memories 喚起記憶 |
| 148 | 112 |  | R112-0126-X1「persistently」延伸義說明的是其他字形／片語「persist」 | persist vi. 持續；persist in |
| 149 | 112 |  | R112-0127-X1「compelling」延伸義說明的是其他字形／片語「compel」 | compel vt. 強迫 |
| 150 | 112 |  | R112-0131-X1「acquire」延伸義說明的是其他字形／片語「acquisition」 | acquisition n. 取得、習得 |
| 151 | 112 |  | R112-0132-X1「run in families」延伸義說明的是其他字形／片語「run」 | run vt. 經營 |
| 152 | 112 |  | R112-0134-X1「make up」延伸義說明的是其他字形／片語「make up for」 | make up for 彌補 |
| 153 | 112 |  | R112-0139-X1「serve as」延伸義說明的是其他字形／片語「serve」 | serve vt. 服務、供應 |
| 154 | 112 |  | R112-0139-X2「serve as」延伸義說明的是其他字形／片語「serve」 | serve vt. 服刑；serve a sentence |
| 155 | 112 |  | R112-0140-X1「craze」延伸義說明的是其他字形／片語「crazy」 | crazy adj. 狂熱的；be crazy about |
| 156 | 112 |  | R112-0143-X1「fad」延伸義說明的是其他字形／片語「fad for」 | fad for 對…短暫的熱潮 |
| 157 | 112 |  | R112-0144-X1「roam」延伸義說明的是其他字形／片語「roam around」 | roam around 四處漫遊 |
| 158 | 112 |  | R112-0145-X1「habitat」延伸義說明的是其他字形／片語「habitat loss」 | habitat loss 棲地流失 |
| 159 | 112 |  | R112-0146-X1「drainage」延伸義說明的是其他字形／片語「drain」 | drain vt./vi. 排出、耗盡 |
| 160 | 112 |  | R112-0147-X1「accumulate」延伸義說明的是其他字形／片語「accumulation」 | accumulation n. 累積 |
| 161 | 112 |  | R112-0154-X1「precaution」延伸義說明的是其他字形／片語「precautionary」 | precautionary adj. 預防性的 |
| 162 | 112 |  | R112-0156-X1「comprise」延伸義說明的是其他字形／片語「be composed of」 | be composed of 由…組成 |
| 163 | 112 |  | R112-0157-X1「destination」延伸義說明的是其他字形／片語「destined」 | destined adj. 注定的 |
| 164 | 112 |  | R112-0163-X1「transaction」延伸義說明的是其他字形／片語「transact」 | transact vt. 辦理、交易 |
| 165 | 112 |  | R112-0168-X1「beneficial」延伸義說明的是其他字形／片語「benefit」 | benefit vt./n. 使受益、益處 |
| 166 | 112 |  | R112-0171-X1「see the point」延伸義說明的是其他字形／片語「point out」 | point out 指出 |
| 167 | 112 |  | R112-0173-X1「eschew」延伸義說明的是其他字形／片語「avoid V-ing」 | avoid V-ing 避免做… |
| 168 | 112 |  | R112-0174-X1「deal」延伸義說明的是其他字形／片語「deal with」 | deal with 處理 |
| 169 | 112 |  | R112-0175-X1「stick to」延伸義說明的是其他字形／片語「stick」 | stick vt. 黏貼；vi. 卡住 |
| 170 | 112 |  | R112-0177-X1「craving」延伸義說明的是其他字形／片語「crave」 | crave vt. 渴望 |
| 171 | 112 |  | R112-0178-X1「do the trick」延伸義說明的是其他字形／片語「trick」 | trick n. 技巧；vt. 欺騙 |
| 172 | 113 |  | R113-0001-X1「spicy」延伸義說明的是其他字形／片語「spice」 | spice n. 香料；vt. 增添趣味 |
| 173 | 113 |  | R113-0010-X1「due」延伸義說明的是其他字形／片語「due to」 | due to 由於 |
| 174 | 113 |  | R113-0013-X1「density」延伸義說明的是其他字形／片語「dense」 | dense adj. 濃密的、稠密的 |
| 175 | 113 |  | R113-0014-X1「humidity」延伸義說明的是其他字形／片語「humid」 | humid adj. 潮濕的 |
| 176 | 113 |  | R113-0021-X1「forceful」延伸義說明的是其他字形／片語「force」 | force vt. 強迫；n. 力量 |
| 177 | 113 |  | R113-0022-X1「realistic」延伸義說明的是其他字形／片語「realism」 | realism n. 寫實、務實 |
| 178 | 113 |  | R113-0023-X1「compulsory」延伸義說明的是其他字形／片語「compel」 | compel vt. 強迫 |
| 179 | 113 |  | R113-0024-X1「distinctive」延伸義說明的是其他字形／片語「distinction」 | distinction n. 區別、卓越 |
| 180 | 113 |  | R113-0025-X1「advantage」延伸義說明的是其他字形／片語「take advantage of」 | take advantage of 利用 |
| 181 | 113 |  | R113-0026-X1「revenge」延伸義說明的是其他字形／片語「revenge oneself on」 | revenge oneself on 報復(正式) |
| 182 | 113 |  | R113-0035-X1「operation」延伸義說明的是其他字形／片語「operate」 | operate vt./vi. 操作、經營 |
| 183 | 113 |  | R113-0037-X1「eligibly」延伸義說明的是其他字形／片語「eligible」 | eligible adj. 符合資格的 |
| 184 | 113 |  | R113-0038-X1「randomly」延伸義說明的是其他字形／片語「random」 | random adj. 隨機的；at random |
| 185 | 113 |  | R113-0039-X1「apparently」延伸義說明的是其他字形／片語「apparent」 | apparent adj. 明顯的、表面上的 |
| 186 | 113 |  | R113-0040-X1「consequently」延伸義說明的是其他字形／片語「consequence」 | consequence n. 後果 |
| 187 | 113 |  | R113-0041-X1「call for」延伸義說明的是其他字形／片語「call on」 | call on 拜訪、呼籲 |
| 188 | 113 |  | R113-0042-X1「pose as」延伸義說明的是其他字形／片語「pose」 | pose vt. 造成；pose a threat |
| 189 | 113 |  | R113-0043-X1「attend to」延伸義說明的是其他字形／片語「attend」 | attend vt. 出席 |
| 190 | 113 |  | R113-0044-X1「engage in」延伸義說明的是其他字形／片語「engage」 | engage vt. 吸引、聘用 |
| 191 | 113 |  | R113-0044-X2「engage in」延伸義說明的是其他字形／片語「engage」 | engage vt. 吸引(注意力)；engage one's attention |
| 192 | 113 |  | R113-0045-X1「in that」延伸義說明的是其他字形／片語「in that case」 | in that case 在那種情況下 |
| 193 | 113 |  | R113-0046-X1「with which」延伸義說明的是其他字形／片語「with whom」 | with whom 與…的人 |
| 194 | 113 |  | R113-0047-X1「for that」延伸義說明的是其他字形／片語「for which」 | for which 正式關係詞組 |
| 195 | 113 |  | R113-0048-X1「to which」延伸義說明的是其他字形／片語「to whom」 | to whom 對於某人 |
| 196 | 113 |  | R113-0049-X1「keen competitions」延伸義說明的是其他字形／片語「keen」 | keen adj. 熱衷、敏銳 |
| 197 | 113 |  | R113-0049-X2「keen competitions」延伸義說明的是其他字形／片語「keen」 | keen adj. 熱切的；be keen on |
| 198 | 113 |  | R113-0049-X3「keen competitions」延伸義說明的是其他字形／片語「keen」 | keen adj. 敏銳的；a keen sense of smell |
| 199 | 113 |  | R113-0050-X1「financial hardship」延伸義說明的是其他字形／片語「hardship」 | hardship n. 艱辛 |
| 200 | 113 |  | R113-0051-X1「racial conflicts」延伸義說明的是其他字形／片語「conflict」 | conflict vi. 衝突；conflict with |
| 201 | 113 |  | R113-0052-X1「personal bias」延伸義說明的是其他字形／片語「biased」 | biased adj. 有偏見的 |
| 202 | 113 |  | R113-0052-X2「personal bias」延伸義說明的是其他字形／片語「bias」 | bias n. 偏好、偏向；bias toward |
| 203 | 113 |  | R113-0053-X1「difficult」延伸義說明的是其他字形／片語「difficulty」 | difficulty n. 困難；have difficulty V-ing |
| 204 | 113 |  | R113-0056-X1「anonymous」延伸義說明的是其他字形／片語「anonymity」 | anonymity n. 匿名 |
| 205 | 113 |  | R113-0057-X1「distribution」延伸義說明的是其他字形／片語「distribute」 | distribute vt. 分發 |
| 206 | 113 |  | R113-0058-X1「expectation」延伸義說明的是其他字形／片語「expect」 | expect vt. 預期 |
| 207 | 113 |  | R113-0059-X1「improvement」延伸義說明的是其他字形／片語「improve on」 | improve on 超越、改進 |
| 208 | 113 |  | R113-0060-X1「management」延伸義說明的是其他字形／片語「manage to V」 | manage to V 設法做到 |
| 209 | 113 |  | R113-0061-X1「must be using」延伸義說明的是其他字形／片語「must have + p.p.」 | must have + p.p. 對過去推測 |
| 210 | 113 |  | R113-0062-X1「could have used」延伸義說明的是其他字形／片語「could have + p.p.」 | could have + p.p. 過去可能、本可以 |
| 211 | 113 |  | R113-0063-X1「had hardly used」延伸義說明的是其他字形／片語「hardly ever」 | hardly ever 幾乎從不 |
| 212 | 113 |  | R113-0064-X1「were mostly using」延伸義說明的是其他字形／片語「mostly」 | mostly adv. 主要地 |
| 213 | 113 |  | R113-0065-X1「aimed at」延伸義說明的是其他字形／片語「aim to V」 | aim to V 旨在 |
| 214 | 113 |  | R113-0066-X1「trained for」延伸義說明的是其他字形／片語「train」 | train n. 火車；vt. 訓練 |
| 215 | 113 |  | R113-0067-X1「equipped with」延伸義說明的是其他字形／片語「equipment」 | equipment n. 設備(不可數) |
| 216 | 113 |  | R113-0068-X1「exhausted by」延伸義說明的是其他字形／片語「exhaust」 | exhaust vt. 用盡；n. 廢氣 |
| 217 | 113 |  | R113-0069-X1「familiar presences」延伸義說明的是其他字形／片語「presence」 | presence n. 出席、存在感 |
| 218 | 113 |  | R113-0070-X1「distant memories」延伸義說明的是其他字形／片語「distant」 | distant adj. 疏遠的 |
| 219 | 113 |  | R113-0071-X1「vague images」延伸義說明的是其他字形／片語「vague」 | vague adj. 含糊的 |
| 220 | 113 |  | R113-0072-X1「public eyesores」延伸義說明的是其他字形／片語「eyesore」 | eyesore n. 礙眼的事物 |
| 221 | 113 |  | R113-0073-X1「remain」延伸義說明的是其他字形／片語「remains」 | remains n. 遺跡、遺體 |
| 222 | 113 |  | R113-0077-X1「forget」延伸義說明的是其他字形／片語「forget to V」 | forget to V 忘記要做；forget V-ing 忘記做過 |
| 223 | 113 |  | R113-0080-X1「regret」延伸義說明的是其他字形／片語「regret to V」 | regret to V 遺憾地告知 |
| 224 | 113 |  | R113-0081-X1「pass on」延伸義說明的是其他字形／片語「pass on sth」 | pass on sth 放棄機會 |
| 225 | 113 |  | R113-0083-X1「sorrow」延伸義說明的是其他字形／片語「sorrowful」 | sorrowful adj. 悲傷的 |
| 226 | 113 |  | R113-0085-X1「departed」延伸義說明的是其他字形／片語「depart」 | depart vi. 離開 |
| 227 | 113 |  | R113-0088-X1「manageable」延伸義說明的是其他字形／片語「manage」 | manage vt. 管理；manage to V |
| 228 | 113 |  | R113-0089-X1「fateful」延伸義說明的是其他字形／片語「fate」 | fate n. 命運；fatal adj. 致命的 |
| 229 | 113 |  | R113-0090-X1「bring forth」延伸義說明的是其他字形／片語「bring about」 | bring about 引起 |
| 230 | 113 |  | R113-0091-X1「end up」延伸義說明的是其他字形／片語「end up with」 | end up with 最後得到 |
| 231 | 113 |  | R113-0092-X1「run counter to」延伸義說明的是其他字形／片語「counter」 | counter vt. 反駁 |
| 232 | 113 |  | R113-0093-X1「refer to」延伸義說明的是其他字形／片語「refer A to B」 | refer A to B 轉介 |
| 233 | 113 |  | R113-0098-X1「assign」延伸義說明的是其他字形／片語「assignment」 | assignment n. 作業、任務 |
| 234 | 113 |  | R113-0102-X1「identify」延伸義說明的是其他字形／片語「identify with」 | identify with 認同 |
| 235 | 113 |  | R113-0104-X1「roll out of」延伸義說明的是其他字形／片語「roll out」 | roll out 推出(產品、計畫) |
| 236 | 113 |  | R113-0106-X1「reluctantly」延伸義說明的是其他字形／片語「reluctant」 | reluctant adj. 不情願的 |
| 237 | 113 |  | R113-0108-X1「adjustable」延伸義說明的是其他字形／片語「adjust」 | adjust vt./vi. 調整、適應 |
| 238 | 113 |  | R113-0112-X1「wield」延伸義說明的是其他字形／片語「wield influence」 | wield influence 發揮影響力 |
| 239 | 113 |  | R113-0117-X1「grieve」延伸義說明的是其他字形／片語「grief」 | grief n. 悲痛 |
| 240 | 113 |  | R113-0123-X1「devastating」延伸義說明的是其他字形／片語「devastated」 | devastated adj. 悲痛欲絕的 |
| 241 | 113 |  | R113-0124-X1「cope with」延伸義說明的是其他字形／片語「cope」 | cope vi. 應付 |
| 242 | 113 |  | R113-0126-X1「agonizing」延伸義說明的是其他字形／片語「agony」 | agony n. 劇痛、痛苦 |
| 243 | 113 |  | R113-0129-X1「counterproductive」延伸義說明的是其他字形／片語「productive」 | productive adj. 有成效的 |
| 244 | 113 |  | R113-0130-X1「consult」延伸義說明的是其他字形／片語「consult with」 | consult with 商議 |
| 245 | 113 |  | R113-0132-X1「cutback」延伸義說明的是其他字形／片語「cut back on」 | cut back on 減少 |
| 246 | 113 |  | R113-0134-X1「rule of thumb」延伸義說明的是其他字形／片語「thumb」 | thumb n. 拇指；thumb through 快速翻閱 |
| 247 | 113 |  | R113-0135-X1「rule out」延伸義說明的是其他字形／片語「rule」 | rule n. 規則；vt. 統治 |
| 248 | 113 |  | R113-0136-X1「stick」延伸義說明的是其他字形／片語「stick to」 | stick to 堅持 |
| 249 | 113 |  | R113-0137-X1「lightbulb moment」延伸義說明的是其他字形／片語「a moment of inspiration」 | a moment of inspiration 靈感一現 |
| 250 | 113 |  | R113-0138-X1「naked」延伸義說明的是其他字形／片語「naked truth」 | naked truth 赤裸的事實 |
| 251 | 113 |  | R113-0139-X1「cling」延伸義說明的是其他字形／片語「cling to」 | cling to 堅持、不願放棄 |
| 252 | 113 |  | R113-0141-X1「withstand」延伸義說明的是其他字形／片語「withstand pressure」 | withstand pressure 承受壓力 |
| 253 | 113 |  | R113-0142-X1「settle on」延伸義說明的是其他字形／片語「settle down」 | settle down 安定下來 |
| 254 | 113 |  | R113-0143-X1「durable」延伸義說明的是其他字形／片語「durability」 | durability n. 耐用性 |
| 255 | 113 |  | R113-0149-X1「splendor」延伸義說明的是其他字形／片語「splendid」 | splendid adj. 壯麗的、極佳的 |
| 256 | 113 |  | R113-0150-X1「set the stage for」延伸義說明的是其他字形／片語「stage」 | stage vt. 舉辦、上演 |
| 257 | 113 |  | R113-0151-X1「appoint」延伸義說明的是其他字形／片語「appointment」 | appointment n. 約會、任命 |
| 258 | 113 |  | R113-0152-X1「captivate」延伸義說明的是其他字形／片語「captivating」 | captivating adj. 迷人的 |
| 259 | 113 |  | R113-0154-X1「rendering」延伸義說明的是其他字形／片語「render」 | render vt. 使成為 |
| 260 | 113 |  | R113-0156-X1「picturesque」延伸義說明的是其他字形／片語「picture」 | picture vt. 想像 |
| 261 | 113 |  | R113-0161-X1「pioneering」延伸義說明的是其他字形／片語「pioneer」 | pioneer n./vt. 先驅、開創 |
| 262 | 113 |  | R113-0162-X1「strive」延伸義說明的是其他字形／片語「strive to V」 | strive to V 力求 |
| 263 | 113 |  | R113-0163-X1「utilization」延伸義說明的是其他字形／片語「utilize」 | utilize vt. 利用 |
| 264 | 113 |  | R113-0165-X1「groundbreaking」延伸義說明的是其他字形／片語「break new ground」 | break new ground 開拓新領域 |
| 265 | 113 |  | R113-0166-X1「sector」延伸義說明的是其他字形／片語「public sector」 | public sector 公部門 |
| 266 | 113 |  | R113-0169-X1「arise」延伸義說明的是其他字形／片語「arise–arose–arisen」 | arise–arose–arisen |
| 267 | 113 |  | R113-0170-X1「underlie」延伸義說明的是其他字形／片語「underlying」 | underlying adj. 根本的、潛在的 |
| 268 | 113 |  | R113-0172-X1「fixed」延伸義說明的是其他字形／片語「fix」 | fix vt. 修理、安排 |
| 269 | 114 |  | R114-0002-X1「timer」延伸義說明的是其他字形／片語「time」 | time vt. 計時、安排時間 |
| 270 | 114 |  | R114-0003-X1「container」延伸義說明的是其他字形／片語「contain」 | contain vt. 包含、遏制 |
| 271 | 114 |  | R114-0004-X1「marker」延伸義說明的是其他字形／片語「mark」 | mark vt. 標記、評分 |
| 272 | 114 |  | R114-0013-X1「excessive」延伸義說明的是其他字形／片語「excess」 | excess n. 過量；in excess of 超過 |
| 273 | 114 |  | R114-0025-X1「gigantic」延伸義說明的是其他字形／片語「giant」 | giant n. 巨人、巨擘 |
| 274 | 114 |  | R114-0028-X1「enormous」延伸義說明的是其他字形／片語「enormously」 | enormously adv. 非常 |
| 275 | 114 |  | R114-0031-X1「possess」延伸義說明的是其他字形／片語「possession」 | possession n. 所有物、擁有 |
| 276 | 114 |  | R114-0037-X1「verbally」延伸義說明的是其他字形／片語「verbal」 | verbal adj. 口頭的、言語的 |
| 277 | 114 |  | R114-0038-X1「dominantly」延伸義說明的是其他字形／片語「dominant」 | dominant adj. 佔優勢的 |
| 278 | 114 |  | R114-0039-X1「legitimately」延伸義說明的是其他字形／片語「legitimate」 | legitimate adj. 合法的、合理的 |
| 279 | 114 |  | R114-0040-X1「relevantly」延伸義說明的是其他字形／片語「relevant」 | relevant adj. 有關的；be relevant to |
| 280 | 114 |  | R114-0041-X1「had spread」延伸義說明的是其他字形／片語「spread」 | spread n. 傳播、擴展 |
| 281 | 114 |  | R114-0042-X1「would spread」延伸義說明的是其他字形／片語「spread」 | spread vt. 塗抹 |
| 282 | 114 |  | R114-0043-X1「had been spreading」延伸義說明的是其他字形／片語「had been V-ing」 | had been V-ing 持續至過去時間點 |
| 283 | 114 |  | R114-0044-X1「would have spread」延伸義說明的是其他字形／片語「would have + p.p.」 | would have + p.p. 假設過去結果 |
| 284 | 114 |  | R114-0045-X1「facilitate」延伸義說明的是其他字形／片語「facility」 | facility n. 設施 |
| 285 | 114 |  | R114-0046-X1「disrupt」延伸義說明的是其他字形／片語「disruption」 | disruption n. 中斷、擾亂 |
| 286 | 114 |  | R114-0047-X1「disclose」延伸義說明的是其他字形／片語「disclosure」 | disclosure n. 揭露 |
| 287 | 114 |  | R114-0048-X1「fulfill」延伸義說明的是其他字形／片語「fulfill a requirement」 | fulfill a requirement 滿足要求 |
| 288 | 114 |  | R114-0049-X1「circulate」延伸義說明的是其他字形／片語「circulation」 | circulation n. 血液循環、發行量 |
| 289 | 114 |  | R114-0050-X1「emphasize」延伸義說明的是其他字形／片語「emphasis」 | emphasis n. 強調；place emphasis on |
| 290 | 114 |  | R114-0053-X1「make up for」延伸義說明的是其他字形／片語「make up」 | make up 組成、編造 |
| 291 | 114 |  | R114-0054-X1「keep track of」延伸義說明的是其他字形／片語「lose track of」 | lose track of 忘記、失去掌握 |
| 292 | 114 |  | R114-0055-X1「give rise to」延伸義說明的是其他字形／片語「rise」 | rise n./vi. 上升 |
| 293 | 114 |  | R114-0056-X1「look out for」延伸義說明的是其他字形／片語「look up to」 | look up to 尊敬 |
| 294 | 114 |  | R114-0058-X1「also」延伸義說明的是其他字形／片語「not only A but also B」 | not only A but also B 不但…而且… |
| 295 | 114 |  | R114-0060-X1「thus」延伸義說明的是其他字形／片語「thus far」 | thus far 到目前為止 |
| 296 | 114 |  | R114-0065-X1「are not regular」延伸義說明的是其他字形／片語「regular」 | regular adj. 定期的、常客的；n. 常客 |
| 297 | 114 |  | R114-0066-X1「can hardly move」延伸義說明的是其他字形／片語「hardly ever」 | hardly ever 幾乎不曾 |
| 298 | 114 |  | R114-0067-X1「do not match」延伸義說明的是其他字形／片語「match」 | match n. 比賽、火柴 |
| 299 | 114 |  | R114-0068-X1「are rarely cued」延伸義說明的是其他字形／片語「cue」 | cue n. 提示、信號 |
| 300 | 114 |  | R114-0069-X1「aren’t」延伸義說明的是其他字形／片語「be」 | be 動詞替代前文狀態 |
| 301 | 114 |  | R114-0071-X1「don’t」延伸義說明的是其他字形／片語「do」 | do 強調肯定動作 |
| 302 | 114 |  | R114-0072-X1「haven’t」延伸義說明的是其他字形／片語「have yet to」 | have yet to 尚未 |
| 303 | 114 |  | R114-0073-X1「special opportunities」延伸義說明的是其他字形／片語「opportunity to V」 | opportunity to V 做…的機會 |
| 304 | 114 |  | R114-0074-X1「preventive measures」延伸義說明的是其他字形／片語「measure」 | measure vt. 測量；n. 措施 |
| 305 | 114 |  | R114-0075-X1「potential risks」延伸義說明的是其他字形／片語「risk」 | risk vt. 冒險 |
| 306 | 114 |  | R114-0076-X1「significant advantages」延伸義說明的是其他字形／片語「significant」 | significant adj. 顯著的、有意義的 |
| 307 | 114 |  | R114-0077-X1「as well」延伸義說明的是其他字形／片語「as well as」 | as well as 以及 |
| 308 | 114 |  | R114-0078-X1「by far」延伸義說明的是其他字形／片語「so far」 | so far 迄今 |
| 309 | 114 |  | R114-0079-X1「at least」延伸義說明的是其他字形／片語「at most」 | at most 至多 |
| 310 | 114 |  | R114-0080-X1「after all」延伸義說明的是其他字形／片語「not at all」 | not at all 一點也不 |
| 311 | 114 |  | R114-0083-X1「familiar」延伸義說明的是其他字形／片語「be familiar with」 | be familiar with 熟悉… |
| 312 | 114 |  | R114-0086-X1「survive」延伸義說明的是其他字形／片語「survival」 | survival n. 生存 |
| 313 | 114 |  | R114-0087-X1「celebration」延伸義說明的是其他字形／片語「celebrate」 | celebrate vt. 慶祝、讚揚 |
| 314 | 114 |  | R114-0088-X1「restoration」延伸義說明的是其他字形／片語「restore」 | restore vt. 修復、恢復 |
| 315 | 114 |  | R114-0090-X1「silent」延伸義說明的是其他字形／片語「silence」 | silence n./vt. 沉默、使安靜 |
| 316 | 114 |  | R114-0092-X1「transmit」延伸義說明的是其他字形／片語「transmission」 | transmission n. 傳播、傳輸 |
| 317 | 114 |  | R114-0094-X1「innovation」延伸義說明的是其他字形／片語「innovative」 | innovative adj. 創新的 |
| 318 | 114 |  | R114-0098-X1「insight」延伸義說明的是其他字形／片語「insight into」 | insight into 深入了解 |
| 319 | 114 |  | R114-0100-X1「emerge」延伸義說明的是其他字形／片語「emergence」 | emergence n. 出現 |
| 320 | 114 |  | R114-0101-X1「enrich」延伸義說明的是其他字形／片語「enrichment」 | enrichment n. 充實、豐富 |
| 321 | 114 |  | R114-0102-X1「subsequent」延伸義說明的是其他字形／片語「subsequently」 | subsequently adv. 後來 |
| 322 | 114 |  | R114-0104-X1「scope」延伸義說明的是其他字形／片語「scope for」 | scope for 發展空間 |
| 323 | 114 |  | R114-0109-X1「stationary」延伸義說明的是其他字形／片語「stationery」 | stationery n. 文具(拼字辨析) |
| 324 | 114 |  | R114-0110-X1「conflicting」延伸義說明的是其他字形／片語「conflict」 | conflict vi./n. 衝突 |
| 325 | 114 |  | R114-0111-X1「detect」延伸義說明的是其他字形／片語「detection」 | detection n. 偵測 |
| 326 | 114 |  | R114-0115-X1「medieval」延伸義說明的是其他字形／片語「the Middle Ages」 | the Middle Ages 中世紀 |
| 327 | 114 |  | R114-0116-X1「intricate」延伸義說明的是其他字形／片語「intricacy」 | intricacy n. 複雜性 |
| 328 | 114 |  | R114-0117-X1「stained glass」延伸義說明的是其他字形／片語「stain」 | stain vt./n. 弄髒、污漬 |
| 329 | 114 |  | R114-0120-X1「date back」延伸義說明的是其他字形／片語「date」 | date n. 日期；vt. 約會 |
| 330 | 114 |  | R114-0121-X1「vary」延伸義說明的是其他字形／片語「variety」 | variety n. 多樣 |
| 331 | 114 |  | R114-0122-X1「accommodation」延伸義說明的是其他字形／片語「accommodate」 | accommodate vt. 容納、配合 |
| 332 | 114 |  | R114-0123-X1「district」延伸義說明的是其他字形／片語「school district」 | school district 學區 |
| 333 | 114 |  | R114-0126-X1「minimalist」延伸義說明的是其他字形／片語「minimal」 | minimal adj. 極少的 |
| 334 | 114 |  | R114-0129-X1「appeal to」延伸義說明的是其他字形／片語「appeal for」 | appeal for 呼籲 |
| 335 | 114 |  | R114-0131-X1「intersection」延伸義說明的是其他字形／片語「intersection of」 | intersection of 交集 |
| 336 | 114 |  | R114-0133-X1「specialize」延伸義說明的是其他字形／片語「specialist」 | specialist n. 專家 |
| 337 | 114 |  | R114-0137-X1「short-lived」延伸義說明的是其他字形／片語「long-lived」 | long-lived adj. 長壽的 |
| 338 | 114 |  | R114-0138-X1「deem」延伸義說明的是其他字形／片語「deem A (to be) B」 | deem A (to be) B |
| 339 | 114 |  | R114-0141-X1「breakthrough」延伸義說明的是其他字形／片語「break through」 | break through 突破 |
| 340 | 114 |  | R114-0142-X1「proceed」延伸義說明的是其他字形／片語「proceeds」 | proceeds n. 收益 |
| 341 | 114 |  | R114-0143-X1「spectacle」延伸義說明的是其他字形／片語「spectacles」 | spectacles n. 眼鏡(英式) |
| 342 | 114 |  | R114-0144-X1「untangle」延伸義說明的是其他字形／片語「tangle」 | tangle vt./n. 使糾結、亂團 |
| 343 | 114 |  | R114-0145-X1「revolve around」延伸義說明的是其他字形／片語「revolve」 | revolve vi. 旋轉 |
| 344 | 114 |  | R114-0146-X1「draw into」延伸義說明的是其他字形／片語「draw」 | draw vt. 吸引、畫 |
| 345 | 114 |  | R114-0147-X1「perspective」延伸義說明的是其他字形／片語「in perspective」 | in perspective 正確衡量 |
| 346 | 114 |  | R114-0148-X1「rehearse」延伸義說明的是其他字形／片語「rehearsal」 | rehearsal n. 排練 |
| 347 | 114 |  | R114-0149-X1「vicariously」延伸義說明的是其他字形／片語「vicarious」 | vicarious adj. 間接體驗的 |
| 348 | 114 |  | R114-0151-X1「therapeutic」延伸義說明的是其他字形／片語「therapy」 | therapy n. 治療 |
| 349 | 114 |  | R114-0152-X1「bottled-up」延伸義說明的是其他字形／片語「bottle up」 | bottle up 壓抑 |
| 350 | 114 |  | R114-0154-X1「residual」延伸義說明的是其他字形／片語「residue」 | residue n. 殘留物 |
| 351 | 114 |  | R114-0155-X1「portray」延伸義說明的是其他字形／片語「portrayal」 | portrayal n. 描寫 |
| 352 | 114 |  | R114-0156-X1「inherent」延伸義說明的是其他字形／片語「inherent in」 | inherent in 內在於 |
| 353 | 114 |  | R114-0159-X1「contradictory」延伸義說明的是其他字形／片語「contradict」 | contradict vt. 反駁、與…矛盾 |
| 354 | 114 |  | R114-0160-X1「inclination」延伸義說明的是其他字形／片語「inclined」 | inclined adj. 傾向的 |
| 355 | 114 |  | R114-0161-X1「indulge in」延伸義說明的是其他字形／片語「indulge」 | indulge vt. 縱容 |
| 356 | 114 |  | R114-0162-X1「arise」延伸義說明的是其他字形／片語「arise from」 | arise from 源於 |
| 357 | 114 |  | R114-0163-X1「monopoly」延伸義說明的是其他字形／片語「monopolize」 | monopolize vt. 壟斷 |
| 358 | 114 |  | R114-0164-X1「treasury」延伸義說明的是其他字形／片語「treasure」 | treasure n./vt. 珍寶、珍惜 |
| 359 | 114 |  | R114-0165-X1「revenue」延伸義說明的是其他字形／片語「revenue from」 | revenue from 來自…的收入 |
| 360 | 114 |  | R114-0167-X1「captivity」延伸義說明的是其他字形／片語「captive」 | captive adj./n. 被囚禁的、俘虜 |
| 361 | 114 |  | R114-0169-X1「conservation」延伸義說明的是其他字形／片語「conserve」 | conserve vt. 保存、節約 |
| 362 | 114 |  | R114-0170-X1「confine」延伸義說明的是其他字形／片語「confine A to B」 | confine A to B 將A限制於B |
| 363 | 114 |  | R114-0171-X1「outweigh」延伸義說明的是其他字形／片語「weigh」 | weigh vt. 衡量、秤重 |
| 364 | 114 |  | R114-0172-X1「wholesome」延伸義說明的是其他字形／片語「whole」 | whole adj. 完整的 |
| 365 | 114 |  | R114-0176-X1「inevitability」延伸義說明的是其他字形／片語「inevitable」 | inevitable adj. 不可避免的 |
| 366 | 114 |  | R114-0177-X1「to say the least」延伸義說明的是其他字形／片語「not in the least」 | not in the least 一點也不 |
| 367 | 114 |  | R114-0179-X1「compassionate」延伸義說明的是其他字形／片語「compassion」 | compassion n. 同情 |
| 368 | 114 |  | R114-0180-X1「make a case for」延伸義說明的是其他字形／片語「case」 | case n. 情況、案件 |
| 369 | 115 |  | R115-0001-X1「hasty」延伸義說明的是其他字形／片語「a hasty decision」 | a hasty decision 草率決定；make haste 趕快(n.)；hastily adv. 匆忙地 |
| 370 | 115 |  | R115-0003-X1「diligent」延伸義說明的是其他字形／片語「be diligent in one's work」 | be diligent in one's work；diligence n. 勤勉；due diligence 盡職調查 |
| 371 | 115 |  | R115-0008-X1「elementary」延伸義說明的是其他字形／片語「elementary school」 | elementary school 小學；elementary principles 基本原理 |
| 372 | 115 |  | R115-0011-X1「expectation」延伸義說明的是其他字形／片語「meet/exceed expectations」 | meet/exceed expectations；in expectation of 預期；expectation of life 預期壽命 |
| 373 | 115 |  | R115-0013-X1「initially」延伸義說明的是其他字形／片語「initial」 | initial adj. 最初的；n. 首字母；vt. 簽姓名縮寫 |
| 374 | 115 |  | R115-0014-X1「genuinely」延伸義說明的是其他字形／片語「genuine」 | genuine adj. 真品的、真誠的：genuine concern |
| 375 | 115 |  | R115-0015-X1「alternatively」延伸義說明的是其他字形／片語「alternative」 | alternative n. 替代方案；adj. 替代的；an alternative to |
| 376 | 115 |  | R115-0016-X1「fundamentally」延伸義說明的是其他字形／片語「fundamental」 | fundamental adj. 根本的；n. 基本原理(常複數)；fundamentally different |
| 377 | 115 |  | R115-0018-X1「integration」延伸義說明的是其他字形／片語「social integration」 | social integration；integrate A into B 將A整合進B；數學：積分 |
| 378 | 115 |  | R115-0032-X1「condemn」延伸義說明的是其他字形／片語「condemn A for B」 | condemn A for B；condemn sb to death；condemn a building 宣告不宜使用 |
| 379 | 115 |  | R115-0038-X1「brutal」延伸義說明的是其他字形／片語「brutal attack」 | brutal attack；brutal honesty 直率得令人難受；brutality n. 殘暴 |
| 380 | 115 |  | R115-0039-X1「harsh」延伸義說明的是其他字形／片語「harsh criticism/weather/light」 | harsh criticism/weather/light；harshly adv. 嚴厲地 |
| 381 | 115 |  | R115-0042-X1「it turns out」延伸義說明的是其他字形／片語「turn out to be」 | turn out to be；it turns out that…；turn out 也指出席、生產、關燈 |
| 382 | 115 |  | R115-0043-X1「in other words」延伸義說明的是其他字形／片語「that is (to say)」 | that is (to say)；word n. 字、消息、承諾；in a word 總而言之 |
| 383 | 115 |  | R115-0044-X1「all in all」延伸義說明的是其他字形／片語「on the whole」 | on the whole；all in all 常用於總結 |
| 384 | 115 |  | R115-0046-X1「immigrate」延伸義說明的是其他字形／片語「immigrate to」 | immigrate to；emigrate from 移出；migrate 遷徙、移動 |
| 385 | 115 |  | R115-0048-X1「manipulate」延伸義說明的是其他字形／片語「manipulate data/people」 | manipulate data/people；操作器具、以手調整；manipulation n. |
| 386 | 115 |  | R115-0053-X1「hardly surprising」延伸義說明的是其他字形／片語「hardly」 | hardly 幾乎不；hardly ever 幾乎從不；surprise n./vt. 驚訝、使驚訝 |
| 387 | 115 |  | R115-0054-X1「more acceptable」延伸義說明的是其他字形／片語「acceptable to sb」 | acceptable to sb；acceptance n. 接受；accept vt. 接受、承認 |
| 388 | 115 |  | R115-0055-X1「truly important」延伸義說明的是其他字形／片語「truly」 | truly 確實、真誠地；importance n. 重要性 |
| 389 | 115 |  | R115-0056-X1「less likely」延伸義說明的是其他字形／片語「likely」 | likely adj./adv. 可能的／很可能；be likely to V；it is likely that… |
| 390 | 115 |  | R115-0057-X1「responsive to」延伸義說明的是其他字形／片語「respond to」 | respond to；response to；responsive 亦指樂於回應的 |
| 391 | 115 |  | R115-0058-X1「annoyed at」延伸義說明的是其他字形／片語「annoyed with sb/about sth」 | annoyed with sb/about sth；annoy vt. 惹惱；annoying adj. 惱人的 |
| 392 | 115 |  | R115-0059-X1「considerate of」延伸義說明的是其他字形／片語「be considerate of others」 | be considerate of others；considerable adj. 相當大的(勿混淆) |
| 393 | 115 |  | R115-0062-X1「compensate」延伸義說明的是其他字形／片語「compensate sb for loss」 | compensate sb for loss；compensate for a weakness；compensation n. 賠償、報酬 |
| 394 | 115 |  | R115-0064-X1「reinforce」延伸義說明的是其他字形／片語「reinforce a belief/structure」 | reinforce a belief/structure；reinforcement n. 強化、增援 |
| 395 | 115 |  | R115-0065-X1「would hardly develop」延伸義說明的是其他字形／片語「would +」 | would + 原形；hardly 幾乎不；develop vt./vi. 發展、養成、沖洗(照片)、罹患 |
| 396 | 115 |  | R115-0066-X1「had yet to develop」延伸義說明的是其他字形／片語「have yet to V」 | have yet to V 尚未…；過去完成式形式表示截至過去時間點仍未發生 |
| 397 | 115 |  | R115-0067-X1「was fast developing」延伸義說明的是其他字形／片語「fast」 | fast adv. 快速地、牢牢地；adj. 快的；vi./n. 禁食 |
| 398 | 115 |  | R115-0068-X1「had almost developed」延伸義說明的是其他字形／片語「almost」 | almost adv. 幾乎；had + p.p. 過去完成式 |
| 399 | 115 |  | R115-0069-X1「passed on to」延伸義說明的是其他字形／片語「pass on」 | pass on 傳遞、轉交、去世(亦作 pass away)；pass sth on to sb |
| 400 | 115 |  | R115-0070-X1「brought up as」延伸義說明的是其他字形／片語「bring up」 | bring up 養育、提出議題、嘔吐；be brought up to V |
| 401 | 115 |  | R115-0071-X1「thought to have」延伸義說明的是其他字形／片語「be thought to V」 | be thought to V；be thought to have + p.p. 被認為曾… |
| 402 | 115 |  | R115-0072-X1「meant to be」延伸義說明的是其他字形／片語「be meant to V」 | be meant to V 理應、旨在；mean to V 打算；mean V-ing 意味著 |
| 403 | 115 |  | R115-0073-X1「if so」延伸義說明的是其他字形／片語「if not」 | if not 若非如此；so adv. 如此、那麼；conj. 因此 |
| 404 | 115 |  | R115-0074-X1「as such」延伸義說明的是其他字形／片語「such」 | such adj./det. 這樣的；as such 依前述身分；not … as such 不完全算是… |
| 405 | 115 |  | R115-0075-X1「by then」延伸義說明的是其他字形／片語「by now」 | by now；then adv. 當時、然後；adj. 當時的：the then president |
| 406 | 115 |  | R115-0077-X1「a widely known delicacy」延伸義說明的是其他字形／片語「widely」 | widely adv. 廣泛地；delicacy n. 美食、精緻、敏感性；delicate adj. |
| 407 | 115 |  | R115-0078-X1「an intimate romantic dinner」延伸義說明的是其他字形／片語「intimate」 | intimate adj. 親密的、私人的；vt. 暗示(重音不同)；romantic n. 浪漫主義者／浪漫的人 |
| 408 | 115 |  | R115-0079-X1「a joyful social activity」延伸義說明的是其他字形／片語「joyful」 | joyful adj. 歡樂的；social adj. 社交的、社會的；n. 聯誼活動；activity n. 活動、活躍程度 |
| 409 | 115 |  | R115-0080-X1「an amazing local cuisine」延伸義說明的是其他字形／片語「cuisine」 | cuisine n. 菜系、烹調方式；local adj. 當地的、局部的；n. 當地人 |
| 410 | 115 |  | R115-0085-X1「unproductive」延伸義說明的是其他字形／片語「productive」 | productive adj. 富有成效的、生產性的；productivity n. 生產力 |
| 411 | 115 |  | R115-0090-X1「point to」延伸義說明的是其他字形／片語「point at」 | point at 指著；point out 指出；point n. 要點、尖端、分數、時刻 |
| 412 | 115 |  | R115-0091-X1「contribute to」延伸義說明的是其他字形／片語「contribute」 | contribute vt./vi. 貢獻、捐助、投稿；contribute money to；contribute to V-ing |
| 413 | 115 |  | R115-0093-X1「underlying」延伸義說明的是其他字形／片語「underlie」 | underlie vt. 構成…的基礎、為…的潛在原因；underlying cause 根本原因 |
| 414 | 115 |  | R115-0096-X1「cost an arm and a leg」延伸義說明的是其他字形／片語「cost」 | cost vt. 花費、使付出代價；n. 成本；cost sb sth |
| 415 | 115 |  | R115-0097-X1「miss the boat」延伸義說明的是其他字形／片語「miss」 | miss vt. 錯過、想念、未擊中；a near miss 差點撞上 |
| 416 | 115 |  | R115-0098-X1「add fuel to the fire」延伸義說明的是其他字形／片語「fuel」 | fuel n. 燃料；vt. 加燃料、助長；fuel anger；add fuel to the flames |
| 417 | 115 |  | R115-0112-X1「duration」延伸義說明的是其他字形／片語「for the duration」 | for the duration 在整段期間；during prep. 在…期間；of long duration |
| 418 | 115 |  | R115-0116-X1「spring up」延伸義說明的是其他字形／片語「spring」 | spring vi. 跳躍、突然出現；n. 春天、泉水、彈簧；spring–sprang–sprung |
| 419 | 115 |  | R115-0116-X2「spring up」延伸義說明的是其他字形／片語「spring」 | spring n. 彈簧 |
| 420 | 115 |  | R115-0125-X1「customary」延伸義說明的是其他字形／片語「custom」 | custom n. 習俗；customs n. 海關、關稅；it is customary to V |
| 421 | 115 |  | R115-0127-X1「by no means」延伸義說明的是其他字形／片語「means」 | means n. 手段、財力；by all means 當然可以；by means of 藉由；句首否定倒裝 By no means is it… |
| 422 | 115 |  | R115-0128-X1「recharge」延伸義說明的是其他字形／片語「recharge batteries」 | recharge batteries；charge n./vt. 費用、指控、充電、負責 |
| 423 | 115 |  | R115-0132-X1「habitual」延伸義說明的是其他字形／片語「habitual offender」 | habitual offender 慣犯；habit n. 習慣；out of habit 出於習慣 |
| 424 | 115 |  | R115-0140-X1「bring about」延伸義說明的是其他字形／片語「bring up」 | bring up 養育、提出；bring out 使顯現；bring about changes |
| 425 | 115 |  | R115-0144-X1「engage in」延伸義說明的是其他字形／片語「engage」 | engage vt. 吸引、聘用、使參與；engage with 互動；be engaged to 訂婚 |
| 426 | 115 |  | R115-0144-X2「engage in」延伸義說明的是其他字形／片語「engage」 | engage vt. 吸引(注意力)；engage one's attention |
| 427 | 115 |  | R115-0145-X1「hold true」延伸義說明的是其他字形／片語「hold」 | hold vt. 握住、容納、舉辦、持有；vi. 維持；hold a meeting；hold one's breath |
| 428 | 115 |  | R115-0146-X1「depict」延伸義說明的是其他字形／片語「depict A as B」 | depict A as B；depiction n. 描述；portray vt. 描繪、扮演 |
| 429 | 115 |  | R115-0147-X1「stem from」延伸義說明的是其他字形／片語「stem」 | stem n. 莖、詞幹；vt. 阻止、遏止：stem the flow；stemmed–stemming |
| 430 | 115 |  | R115-0147-X2「stem from」延伸義說明的是其他字形／片語「stem」 | stem vt. 阻止、遏止；stem the flow |
| 431 | 115 |  | R115-0155-X1「take precedence over」延伸義說明的是其他字形／片語「precedence」 | precedence n. 優先權、優先地位；give precedence to；precedent n. 先例 |
| 432 | 115 |  | R115-0156-X1「resort to」延伸義說明的是其他字形／片語「resort」 | resort n. 度假勝地、求助手段；vi. resort to + N/V-ing；as a last resort |
| 433 | 115 |  | R115-0156-X2「resort to」延伸義說明的是其他字形／片語「resort」 | resort n. 度假勝地 |
| 434 | 115 |  | R115-0161-X1「perseverance」延伸義說明的是其他字形／片語「persevere in/with」 | persevere in/with；persevere despite setbacks |
| 435 | 115 |  | R115-0169-X1「exacerbate」延伸義說明的是其他字形／片語「exacerbation」 | exacerbation n. 惡化、加劇；exacerbate symptoms 加重症狀 |
| 436 | 115 |  | R115-0174-X1「at hand」延伸義說明的是其他字形／片語「hand」 | hand n. 手、協助、指針；vt. 交給；on hand 在手邊；in hand 在處理中 |
| 437 | 115 |  | R115-0175-X1「hinder」延伸義說明的是其他字形／片語「hinder A from V-ing」 | hinder A from V-ing 阻礙A做某事；hindrance n. 阻礙 |
| 438 | 115 |  | R115-0187-X1「confines」延伸義說明的是其他字形／片語「confine」 | confine vt. 限制、監禁；confine A to B；be confined to；名動詞重音不同 |
| 439 | 115 |  | R115-0194-X1「refer to A as B」延伸義說明的是其他字形／片語「refer to」 | refer to 指涉、提及、查閱；refer sb to a specialist 轉介；reference n. |
| 440 | 115 |  | R115-0196-X1「livelihood」延伸義說明的是其他字形／片語「earn/make a livelihood」 | earn/make a livelihood；source of livelihood；make a living |
| 441 | 115 |  | R115-0202-X1「cease」延伸義說明的是其他字形／片語「cease doing/to V」 | cease doing/to V 停止做某事；ceasefire n. 停火 |
| 442 | 115 |  | R115-0205-X1「end up」延伸義說明的是其他字形／片語「end up V-ing /」 | end up V-ing / adj. / prep. phr.；end n./vt. 結束、終點 |
| 443 | 115 |  | R115-0206-X1「indigenous」延伸義說明的是其他字形／片語「be indigenous to」 | be indigenous to 原產於；Indigenous peoples 原住民族(常大寫) |
| 444 | 115 |  | R115-0208-X1「spring up」延伸義說明的是其他字形／片語「spring」 | spring n. 春天、彈簧、泉水；vi. 跳躍；spring–sprang–sprung |
| 445 | 115 |  | R115-0208-X2「spring up」延伸義說明的是其他字形／片語「spring」 | spring n. 彈簧 |
| 446 | 115 |  | R115-0213-X1「rejoice」延伸義說明的是其他字形／片語「rejoice at/over/in」 | rejoice at/over/in；rejoice that；rejoicing n. 歡慶 |
| 447 | 115 |  | R115-0219-X1「customize」延伸義說明的是其他字形／片語「custom」 | custom n. 習俗；adj. 訂製的；customize A for B；customized products |
| 448 | 115 |  | R115-0225-X1「range from A to B」延伸義說明的是其他字形／片語「range」 | range n. 範圍、系列、山脈、爐具；vi. 變動、延伸；a wide range of |
| 449 | 115 |  | R115-0225-X2「range from A to B」延伸義說明的是其他字形／片語「range」 | range n. 山脈；a mountain range |
| 450 | 115 |  | R115-0225-X3「range from A to B」延伸義說明的是其他字形／片語「range」 | range n. 一系列商品；a range of |
| 451 | 115 |  | R115-0231-X1「coexist」延伸義說明的是其他字形／片語「coexist with」 | coexist with 與…共存；coexistence n. 共存 |
| 452 | 115 |  | R115-0232-X1「innovation」延伸義說明的是其他字形／片語「innovate」 | innovate vi./vt. 創新；innovative adj. 創新的 |
| 453 | 115 |  | R115-0234-X1「one of a kind」延伸義說明的是其他字形／片語「one-of-a-kind」 | one-of-a-kind adj. 獨特的(名詞前加連字號)；unique；unlike any other |

## 13. 例句中找不到字詞字形（啟發式，多為不規則變化）（說明，49 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 | 第 442 行 `VOC.sections[0].groups[0].items[34].exts[0].ex` | R111-0035-X1「strike」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | A brilliant idea struck me while I was thinking about how to make the presentation more interesting. |
| 2 | 111 | 第 443 行 `VOC.sections[0].groups[0].items[34].exts[1].ex` | R111-0035-X2「strike」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | It struck me that we had forgotten to invite our new classmate to the party on Friday evening. |
| 3 | 111 | 第 551 行 `VOC.sections[1].groups[0].items[7].exts[0].ex` | R111-0048-X1「have been springing」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | A small community sprang up around the station after workers built houses, restaurants, and stores for people traveling by train. |
| 4 | 111 | 第 664 行 `VOC.sections[1].groups[0].items[22].ex1` | R111-0063-O「more of」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | I need more of your time if we are going to solve all these problems before the end of today. |
| 5 | 111 | 第 855 行 `VOC.sections[2].groups[0].items[7].ex1` | R111-0088-O「try out」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | They tried out a new technique for making the action scenes look realistic without putting the main actors in danger. |
| 6 | 111 | 第 858 行 `VOC.sections[2].groups[0].items[7].exts[0].ex` | R111-0088-X1「try out」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She tried out for the basketball team because she wanted to challenge herself and meet students who enjoyed playing sports. |
| 7 | 111 | 第 950 行 `VOC.sections[6].groups[0].items[5].exts[2].ex` | R111-0098-X3「run」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | The local newspaper ran a story about the students who helped clean up the beach last weekend. |
| 8 | 111 | 第 1077 行 `VOC.sections[6].groups[1].items[2].exts[0].ex` | R111-0114-X1「shoot」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The ball shot across the field and landed near the feet of a player who was standing by the goal. |
| 9 | 111 | 第 1458 行 `VOC.sections[6].groups[4].items[2].ex1` | R111-0162-O「flee」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She fled her home country because the situation had become too dangerous for her and her family to remain there. |
| 10 | 112 | 第 573 行 `VOC.sections[1].groups[0].items[11].exts[0].ex` | R112-0052-X1「make up for」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She made up a story to explain why she had arrived home much later than expected. |
| 11 | 112 | 第 609 行 `VOC.sections[1].groups[0].items[16].ex1` | R112-0057-O「for」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | They studied the phenomenon for decades but have not yet reached an agreement about what causes it. |
| 12 | 112 | 第 612 行 `VOC.sections[1].groups[0].items[16].exts[0].ex` | R112-0057-X1「for」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | I stayed home, for I was exhausted after spending the previous night completing a difficult assignment for school. |
| 13 | 112 | 第 613 行 `VOC.sections[1].groups[0].items[16].exts[1].ex` | R112-0057-X2「for」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | Most of the students were for the proposal because it would give them more time to complete their projects. |
| 14 | 112 | 第 614 行 `VOC.sections[1].groups[0].items[16].exts[2].ex` | R112-0057-X3「for」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | For a beginner, she plays the piano remarkably well and can already perform several pieces without any help. |
| 15 | 112 | 第 1060 行 `VOC.sections[6].groups[1].items[0].exts[0].ex` | R112-0113-X1「make up」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | They made up after the argument and agreed to be more honest about their feelings in the future. |
| 16 | 112 | 第 1061 行 `VOC.sections[6].groups[1].items[0].exts[1].ex` | R112-0113-X2「make up」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The actors made themselves up before the performance so that the audience could recognize the different characters more easily. |
| 17 | 112 | 第 1128 行 `VOC.sections[6].groups[1].items[9].exts[0].ex` | R112-0122-X1「in one go」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She is always on the go because her job requires her to visit several different schools every week. |
| 18 | 112 | 第 1186 行 `VOC.sections[6].groups[2].items[6].exts[0].ex` | R112-0129-X1「light up」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Her face lit up when she saw us because she had not expected us to visit her on her birthday. |
| 19 | 112 | 第 1223 行 `VOC.sections[6].groups[2].items[11].ex1` | R112-0134-O「make up」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | They were accused of making up their experiences when others could not understand why their sensory experiences were so different. |
| 20 | 112 | 第 1227 行 `VOC.sections[6].groups[2].items[11].exts[1].ex` | R112-0134-X2「make up」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The actors made themselves up before the performance so that the audience could recognize the different characters more easily. |
| 21 | 112 | 第 1259 行 `VOC.sections[6].groups[3].items[3].ex1` | R112-0138-O「sling」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Children slung hoops around their bodies as they practiced keeping the circles moving without letting them touch the ground. |
| 22 | 112 | 第 1264 行 `VOC.sections[6].groups[3].items[3].exts[2].ex` | R112-0138-X3「sling」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | She slung her backpack over one shoulder and hurried toward the bus stop before the last bus arrived. |
| 23 | 112 | 第 1562 行 `VOC.sections[6].groups[4].items[8].exts[0].ex` | R112-0175-X1「stick to」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The door is stuck because the wood expanded after several days of unusually wet and humid weather. |
| 24 | 113 | 第 319 行 `VOC.sections[0].groups[0].items[17].exts[2].ex` | R113-0018-X3「take」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | She took his silence as a sign that he was uncomfortable discussing the subject in front of other people. |
| 25 | 113 | 第 534 行 `VOC.sections[1].groups[0].items[4].ex1` | R113-0045-O「in that」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The project is unusual in that it involves no technology although most students are used to working on computers. |
| 26 | 113 | 第 548 行 `VOC.sections[1].groups[0].items[6].ex1` | R113-0047-O「for that」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | I cannot blame you for that because you had no way of knowing that the road would be closed. |
| 27 | 113 | 第 1242 行 `VOC.sections[6].groups[2].items[8].exts[1].ex` | R113-0133-X2「speed」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The train sped through the countryside as passengers watched the green fields and small villages disappear behind them. |
| 28 | 113 | 第 1262 行 `VOC.sections[6].groups[3].items[0].ex1` | R113-0136-O「stick」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Burrs stuck to his pants as he returned home after walking his dog through an area of tall grass. |
| 29 | 113 | 第 1299 行 `VOC.sections[6].groups[3].items[4].exts[2].ex` | R113-0140-X3「bind」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | The students bound their collection of poems into a small book that they gave to their teacher at graduation. |
| 30 | 113 | 第 1478 行 `VOC.sections[6].groups[3].items[28].exts[0].ex` | R113-0164-X1「catch」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She caught a cold last week and had to stay home for two days because she was feeling unwell. |
| 31 | 113 | 第 1480 行 `VOC.sections[6].groups[3].items[28].exts[2].ex` | R113-0164-X3「catch」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | Several students caught a cold during the winter camp because they spent long hours outside in the freezing weather. |
| 32 | 113 | 第 1523 行 `VOC.sections[6].groups[4].items[1].exts[1].ex` | R113-0169-X2「arise」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The guests arose from their seats when the speaker entered the hall and walked toward the front of the room. |
| 33 | 114 | 第 689 行 `VOC.sections[1].groups[0].items[23].exts[1].ex` | R114-0064-X2「strike」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | It struck me that we had forgotten to invite our new classmate to the party on Friday evening. |
| 34 | 114 | 第 725 行 `VOC.sections[1].groups[0].items[28].exts[0].ex` | R114-0069-X1「aren’t」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | She is ready, but I am not because I still have to check several important details before leaving the house. |
| 35 | 114 | 第 739 行 `VOC.sections[1].groups[0].items[30].exts[0].ex` | R114-0071-X1「don’t」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | I do understand your point, although I believe there may be a better way to solve the problem together. |
| 36 | 114 | 第 955 行 `VOC.sections[6].groups[0].items[3].ex1` | R114-0097-O「break into」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The participants broke into small groups and began discussing the questions that had been prepared by the event organizers. |
| 37 | 114 | 第 958 行 `VOC.sections[6].groups[0].items[3].exts[0].ex` | R114-0097-X1「break into」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Someone broke into the store last night and took several valuable items before the security guards discovered what had happened. |
| 38 | 114 | 第 959 行 `VOC.sections[6].groups[0].items[3].exts[1].ex` | R114-0097-X2「break into」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The children broke into laughter when they saw their teacher wearing the colorful costume for the school festival. |
| 39 | 114 | 第 1149 行 `VOC.sections[6].groups[1].items[6].exts[1].ex` | R114-0121-X2「vary」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The teacher varies her activities throughout the lesson to help students stay interested and practice different language skills. |
| 40 | 114 | 第 1350 行 `VOC.sections[6].groups[3].items[15].exts[0].ex` | R114-0146-X1「draw into」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The event drew a large crowd because several famous musicians agreed to perform in the park for free. |
| 41 | 114 | 第 1471 行 `VOC.sections[6].groups[3].items[31].exts[0].ex` | R114-0162-X1「arise」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The misunderstanding arose from poor communication when two employees received different instructions from their manager about the same task. |
| 42 | 114 | 第 1472 行 `VOC.sections[6].groups[3].items[31].exts[1].ex` | R114-0162-X2「arise」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The guests arose from their seats when the speaker entered the hall and walked toward the front of the room. |
| 43 | 115 | 第 733 行 `VOC.sections[1].groups[0].items[32].ex1` | R115-0073-O「if so」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Do you need help with your science project? If so, let me know before class tomorrow. |
| 44 | 115 | 第 736 行 `VOC.sections[1].groups[0].items[32].exts[0].ex` | R115-0073-X1「if so」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | Do you think this solution will work? If not, we can try another method before the deadline next week. |
| 45 | 115 | 第 754 行 `VOC.sections[1].groups[0].items[35].ex1` | R115-0076-O「in that」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The two methods differ in that one requires electricity while the other uses energy from the sun. |
| 46 | 115 | 第 999 行 `VOC.sections[6].groups[0].items[4].exts[2].ex` | R115-0105-X3「leave」補充 2例句中找不到字詞字形（可能為不規則變化，請人工確認） | My grandfather left his collection of books to the local library so that more people could enjoy reading them. |
| 47 | 115 | 第 1476 行 `VOC.sections[6].groups[3].items[8].ex1` | R115-0166-O「hold up」原題義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The vessel held up for nine months despite the pressure of ice against its sides during winter. |
| 48 | 115 | 第 1531 行 `VOC.sections[6].groups[3].items[15].exts[0].ex` | R115-0173-X1「break up」延伸義例句中找不到字詞字形（可能為不規則變化，請人工確認） | The couple broke up last year because they had different ideas about where they wanted to live in the future. |
| 49 | 115 | 第 1719 行 `VOC.sections[6].groups[3].items[40].exts[1].ex` | R115-0198-X2「arise」補充 1例句中找不到字詞字形（可能為不規則變化，請人工確認） | The guests arose from their seats when the speaker entered the hall and walked toward the front of the room. |

## 14. 原檔大題沒有詞條（原檔已註明）（說明，9 筆）

| # | 年度 | 位置 | 說明 | 相關 ID／內容 |
|---:|---|---|---|---|
| 1 | 111 |  | 111 年「五、閱讀測驗」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 2 | 111 |  | 111 年「六、混合題」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 3 | 112 |  | 112 年「五、閱讀測驗」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 4 | 112 |  | 112 年「六、混合題」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 5 | 113 |  | 113 年「五、閱讀測驗」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 6 | 113 |  | 113 年「六、混合題」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 7 | 114 |  | 114 年「五、閱讀測驗」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 8 | 114 |  | 114 年「六、混合題」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |
| 9 | 115 |  | 115 年「六、混合題」沒有詞條。原檔說明：本卷此大題未收錄選項字詞；相關重點字詞請見「七、題幹及文章重點字詞」。 |  |

