# 測試報告（Phase 1：字庫整合及正規化）

- 測試日期：2026-12-10
- 測試環境：Linux；Python 3.13.18（另以 Python 3.9.25、3.11 重跑轉換檢查、單元測試與驗證，結果相同）；Node.js 22.23.5
- 受測版本：schemaVersion 1.0.0／dataVersion 1.0.0

## 總結

| 測試類別 | 結果 |
|---|---|
| 驗證程式（12 項） | ✅ 12／12 通過 |
| 單元測試（23 項） | ✅ 23／23 通過 |
| 反向測試：竄改資料後驗證是否抓得到 | ✅ 抓到（6 項驗證同時失敗） |
| 決定性：重複轉換輸出逐位元組相同 | ✅ 相同 |
| Python 3.9／3.11／3.13 相容性 | ✅ 皆通過 |
| 數量核對（原始 ↔ 轉換後） | ✅ 941 詞卡、2,616 字義、2,616 組例句全部一致 |
| 資料檢查 | 錯誤 0、警告 16（同卡字義重複，已列出供確認）、說明 994 |

## 一、驗證程式（`python3 lab/tools/verify_lexicon.py`）

| 編號 | 驗證項目 | 結果 | 說明 |
|---|---|---|---|
| V01 | 原始 HTML 未被修改 | ✅ 通過 | 5 個檔案 SHA-256 與字庫記錄相同；git 工作區無變更 |
| V02 | 由年度 JSON 反向重建原始 VOC 資料，與原始 HTML 逐字比對 | ✅ 通過 | 5 個年度、941 張詞卡的全部欄位（含大題資訊、頁尾、說明）完全相同 |
| V03 | Node.js（V8）獨立執行原始 VOC 並比對 | ✅ 通過 | 5 個年度、941 張詞卡、2,616 個字義、9,730 個文字欄位完全相同 |
| V04 | trace 行號可追溯 | ✅ 通過 | 9,730 個欄位（單字、來源、字義、英文例句、中文翻譯）都在記錄的行號上 |
| V05 | ID 格式與唯一性 | ✅ 通過 | 整合詞條 868、原始詞條 941、字義 2,616 個 ID 全部唯一且格式正確 |
| V06 | 整合字庫與年度字庫逐欄一致 | ✅ 通過 | 941 個出處、2,616 個字義在兩處完全一致，各只出現一次 |
| V07 | 索引完整且與整合字庫一致 | ✅ 通過 | 868 個詞條摘要、7 種分組、941＋2,616 筆 ID 對照皆正確 |
| V08 | ID 登錄表與輸出一致 | ✅ 通過 | 使用中的 ID 與字庫實際使用的 ID 完全相同 |
| V09 | 資料結構 | ✅ 通過 | 必要欄位與型別正確；預留欄位全部為 null；每個出處恰有一個原題義 |
| V10 | manifest 檔案雜湊 | ✅ 通過 | 8 個資料檔的大小與 SHA-256 皆相符 |
| V11 | 決定性 | ✅ 通過 | 重新轉換，所有輸出逐位元組相同 |
| V12 | 單元測試 | ✅ 通過 | 23 項全部通過 |

V02 與 V03 是兩個**互相獨立**的方法：V02 用本專案的 Python 解析器讀原始檔；V03 用 Node.js 的 V8 引擎
（與 Chrome 相同）直接執行原始 `const VOC = {…}`，得到瀏覽器實際看到的資料。兩者都和「只用 JSON 重建的資料」完全相同，
證明轉換過程沒有遺漏、增加或改動任何一個字。

自動產生的版本見 `verification.md`。

## 二、單元測試（`python3 -m unittest discover -s lab/tools -p "test_*.py" -v`）

| 類別 | 測試 | 內容 |
|---|---|---|
| 解析器 | test_object_array_comments_trailing_commas | 物件、陣列、註解、尾隨逗號 |
| 解析器 | test_template_and_escapes | 反引號字串、跳脫字元、\u 與 \u{…} 萬國碼 |
| 解析器 | test_template_keeps_unicode_quotes | 彎引號 ’ “ ” 原樣保留 |
| 解析器 | test_line_numbers | 每個欄位行號正確 |
| 解析器 | test_duplicate_keys_recorded | 重複欄位名稱會被記錄 |
| 解析器 | test_rejects_code | 遇到 `${}`、函式呼叫、未結束字串、斷行字串、空陣列元素時停止，不會默默略過 |
| 字義解析 | test_pos_first | `vt./vi. 推進、前進` → `["vt","vi"]` |
| 字義解析 | test_meaning_split_only_before_english | 只在「；／：」後接英文時切出主要字義 |
| 字義解析 | test_compound_pos | `n. phr.`、`vi./linking v.`、`prep. + pron.`、`idiom`、`n.(商店)…` |
| 字義解析 | test_secondary_pos_same_form | `n. 附件；adj. 附屬的` → `["n","adj"]`，遇到其他字形即停止 |
| 字義解析 | test_other_form | `possibility n. 可能性` → form＝possibility |
| 字義解析 | test_form_equal_headword | 延伸義字形與詞條相同時不視為其他字形 |
| 字義解析 | test_grammar_label | `句型`、`過去完成式` 等語法標籤 |
| 字義解析 | test_raw_kept | 無法解析時原文完整保留 |
| 來源／字詞 | test_src_patterns | 11 種來源代碼格式全部正確解析 |
| 來源／字詞 | test_headword | `dread (dreads)` 拆分、正規化鍵 |
| 來源／字詞 | test_classify | 單字／連字號／縮寫／片語／慣用語／句型 |
| 來源／字詞 | test_part_mapping | 第七部分子分類對應到實際大題 |
| ID 穩定性 | test_deterministic | 兩次轉換結果相同 |
| ID 穩定性 | test_registry_reuse_identical | 沿用登錄表時不新編任何 ID |
| ID 穩定性 | test_typo_fix_keeps_ids | 原檔修正字義錯字後，字義 ID 不變並列入變動清單 |
| ID 穩定性 | test_reordered_exts_follow_content | 調換延伸義順序後，ID 跟著內容走 |
| ID 穩定性 | test_insert_and_remove_items | 在最前面插入新詞卡、刪除一張詞卡：其他 ID 不位移、新詞卡接續編號、被刪 ID 停用不重用 |

## 三、反向測試（確認驗證程式真的抓得到錯誤）

把轉換後的 `gsat-113.json` 中一句中文翻譯的句號改成驚嘆號（只改 1 個字），再執行驗證：

| 驗證 | 結果 |
|---|---|
| V02 反向重建 | ❌ 抓到：`VOC.sections[1].groups[0].items[10].exts[0].zh` 不同 |
| V03 Node.js 交叉核對 | ❌ 抓到：1 個年度不一致 |
| V04 行號追溯 | ❌ 抓到：`R113-0051-X1 zh@581` |
| V06 整合字庫一致性 | ❌ 抓到：`R113-0051-X1.example` 不一致 |
| V10 manifest 雜湊 | ❌ 抓到：`years/gsat-113.json` 雜湊不符 |
| V11 決定性 | ❌ 抓到：`gsat-113.json` 與原始檔不一致 |

測試完畢後已還原（測試在暫存複本中進行，正式檔案未受影響）。

## 四、人工抽查（原始 HTML ↔ JSON）

**R111-0001 `advance`**（111gsat.html 第 171–178 行，整合詞條 E00024，詞彙題第 1 題選項 A）

| 字義 ID | 位置 | 原始 HTML 原文 | JSON `text` | `pos` |
|---|---|---|---|---|
| R111-0001-O | 第 172 行 | `vt./vi. 推進、前進` | 相同 | vt, vi |
| R111-0001-X1 | 第 176 行 | `n. 進展；in advance 預先` | 相同 | n |
| R111-0001-X2 | 第 177 行 | `vt. 預付(款項)；advance sb money` | 相同 | vt |
| R111-0001-X3 | 第 178 行 | `vt. 提出(主張、理論)；advance an argument` | 相同 | vt |

**R115-0021 `dread (dreads)`**（115gsat.html 第 325–330 行）→ 詞條 `dread`、原題字形 `dreads`、來源 6A（第 6 題選項 A）；
延伸義「n. 恐懼；adj. 可怕的(較少見)…」解析為 `["n","adj"]`。

**R113-0127 `ice`**（113gsat.html 第 1189–1196 行，篇章結構 31–34 P1）→ 原題義與「補充 1」皆為「vt. 冰敷」、例句不同，
兩者分開保存（R113-0127-O、R113-0127-X2），並列入品質報告警告。

## 五、已知限制

- `pos`、`form`、`label`、`meaning` 為規則解析的輔助欄位；原文永遠保存在 `text`，顯示時以原文為準。
- 不做詞形還原（如 `sprang` 不併入 `spring`），避免加入原檔沒有的判斷。
- 「例句中找不到字詞字形」為啟發式檢查，主要是不規則動詞，僅供參考。
- 預留欄位（大考中心級別、音標、衍生字、同義字、反義字、搭配詞）目前沒有可靠資料，全部為 null。
