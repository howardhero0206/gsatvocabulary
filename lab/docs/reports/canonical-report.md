# 跨年度重複義項整合報告（v8.3.0 起；v8.8.0 加入人工確認的詞條）

> 由 `node lab/tools/build_canonical.mjs` 自動產生，請勿手動修改。判斷依據：`lab/data/canonical/decisions.json`。

## 1. 數量

| 項目 | 修正前 | 修正後 |
|---|---:|---:|
| 整合詞條（canonical lemma） | 868 | 868 |
| 原始詞卡（出處） | 941 | 941（全部保留） |
| 原始義項紀錄（raw sense） | 2,616 | 2,616（全部保留，ID 不變） |
| 學習單位（唯一義項，canonical sense） | 2,616 | 2,450 |
| 含原題義的學習單位 | 941 | 899 |
| 顯示的例句 | 2,616 | 2,566（移除完全相同的重複例句） |

- 合併組數：145 組（文字完全相同 98、語義相同 44、兩者皆有 0、人工確認的詞條 3），共 166 個原始字義 ID 改為對照到 canonical ID。
- 人工確認的詞條：1 個（4 個用法、3 個複合欄位、6 個複合欄位出處、1 句中文譯文修正），見第 3a 節。
- 涉及詞條：77 個；跨年度 117 組、同年度不同題目 28 組（其中含同一張詞卡內重複 17 組）。
- 出現在兩個以上年度的學習單位：118 個。

### 各年度

| 年度 | 原始義項 | 該年度出現的學習單位 |
|---|---:|---:|
| 111 | 480 | 477 |
| 112 | 496 | 489 |
| 113 | 502 | 493 |
| 114 | 512 | 503 |
| 115 | 626 | 617 |

> 各年度學習單位加總會大於全部學習單位，因為跨年度的同一義項在每個年度都算一次（單一年度篩選時仍完整呈現該年度內容）。

## 2. 判斷規則

- 1. 同一學習單位必須同時符合：同一個整合詞條（entryId）、相同詞性標示（posRaw 拆出的詞性集合）、相同字形欄位（延伸字如 call on）、相同的實際語義（依字義與例句用法判斷，不只比對中文字串）。
- 2. 同一詞條內，字義文字（去除多餘空白後）完全相同者自動視為同一義項（identical-text），由建置工具自動找出，不需逐筆列在本檔。
- 3. 文字不同但語義相同者（同義改寫、只多了出處註記如「：acquired knowledge」「(Q43C)」，或只多了不改變語義的括號說明），須在本檔 groups 逐組列出並寫明理由（same-meaning）。
- 4. 一個字義同時涵蓋兩個以上不同義項或詞性（例如 115 年延伸義的多義彙整「n. 呼籲、上訴；vi./vt. 呼籲、上訴、吸引」），與單一義項只是部分重疊，不視為同一義項；只與文字完全相同者合併。
- 5. 同一張原始詞卡（recordId 相同）內文字不同的兩個字義，視為原作者刻意分列的不同義項，不合併；同卡內文字完全相同者（例如 113 atmosphere 的兩個「n. 大氣層」）合併。
- 6. 詞性標示不同（例如 vi./vt. 與 vi.）、字形不同（agenda n. 與片語 hidden agenda）、或語義不同（evolve 演變 與 演化）一律不合併，列在 notMerged 供日後審查。
- 7. 跨詞條（延伸字與另一個主詞條相同，例如 stick 的延伸字 stick to 與詞條 stick to）依「相同詞條」原則本版不合併，另列於報告。
- 8. canonical sense ID 沿用該義項最早出現（年度 → 原始詞條序 → 字義位置）的原始字義 ID；一經發布永久不變（data/canonical/registry.json）。
- 9. 人工確認的詞條（curated，v8.8.0 起；第一個是 feature，Howard 2026-12-18 確認）：依「詞性＋實際字義」把該詞條的全部原始字義分到指定的用法（units），同一用法共用一筆熟悉度。可以合併同一張詞卡內的不同字義（不受規則 5 限制）；複合欄位（一個欄位寫了兩個以上詞性或用法）歸到它例句所屬的用法，其餘用法列在 covers（只列出處、不帶例句，舊熟悉度不帶入）。不同詞性，以及同詞性但語意不同的用法（例：特色／專題報導）各自獨立。網站顯示人工確認的詞性、句型與中文，各出處的原始寫法與「原題義／延伸義／補充」角色全部保留。canonical ID 取最早的單一用法原始字義 ID（延續既有 ID），已發布的學習單位被整併時登記在 registry.json 的 merged。

## 3a. 人工確認的詞條（v8.8.0）

依 `decisions.json` 的 `curated`（規則 9）：該詞條全部原始字義依「詞性＋實際字義」分到指定用法，同一用法共用一筆熟悉度；複合欄位歸到例句所屬的用法，其餘用法只列出處（covers）。網站顯示人工確認的詞性、句型與中文，原始寫法保留。

### feature（E00329；Howard 2026-12-18）

| 用法（canonical ID） | 成員（出處・角色・原始寫法） | 複合欄位也列出（covers） |
|---|---|---|
| **vi. feature in + 名詞｜在……中是顯眼或重要的一部分**（R112-0141-O） | R112-0141-O（112 閱讀測驗 35–38 P3・原題義・vi. 佔重要地位） | R115-0182-X1（115 閱讀測驗 39–42 P3・延伸義）：feature in |
| **vt. feature + 名詞｜以……為特色、主打……、由……演出**（R112-0141-X3） | R112-0141-X3（112 閱讀測驗 35–38 P3・補充 2・vt. 以…為特色、由…主演）<br>R112-0141-X1（112 閱讀測驗 35–38 P3・延伸義・複合欄位・n. 特徵；vt. 以…為特色）<br>R114-0128-O（114 篇章結構 31–34 P3・原題義・vt. 以…為特色）<br>R114-0128-X3（114 篇章結構 31–34 P3・補充 2・vt. 以…為特色、由…主演）<br>R115-0182-X1（115 閱讀測驗 39–42 P3・延伸義・複合欄位・n. 特徵、專題、五官；vt./vi. 以…為特色、由…主演；feature in）<br>R115-0223-O（115 混合題 47–50 D Something Different・原題義・vt. 以…為特色：store features accessories） | R115-0223-X1（115 混合題 47–50 D Something Different・延伸義）：vt. 以…為特色 |
| **n. feature｜特徵、特色**（R114-0128-X1） | R114-0128-X1（114 篇章結構 31–34 P3・延伸義・n. 特徵）<br>R115-0182-O（115 閱讀測驗 39–42 P3・原題義・n. 特色：feature of castles）<br>R115-0223-X1（115 混合題 47–50 D Something Different・延伸義・複合欄位・n. 特色、特徵、專題報導；vt. 以…為特色；a key feature） | R112-0141-X1（112 閱讀測驗 35–38 P3・延伸義）：n. 特徵<br>R115-0182-X1（115 閱讀測驗 39–42 P3・延伸義）：n. 特徵 |
| **n. feature｜專題報導**（R112-0141-X2） | R112-0141-X2（112 閱讀測驗 35–38 P3・補充 1・n. 專題報導）<br>R114-0128-X2（114 篇章結構 31–34 P3・補充 1・n. 專題報導）<br>R115-0182-X2（115 閱讀測驗 39–42 P3・補充 1・n. 專題報導）<br>R115-0223-X2（115 混合題 47–50 D Something Different・補充 1・n. 專題報導） | R115-0182-X1（115 閱讀測驗 39–42 P3・延伸義）：n. 專題<br>R115-0223-X1（115 混合題 47–50 D Something Different・延伸義）：n. 專題報導 |

中文譯文修正（網站顯示新譯文；字庫與原始 HTML 保留原譯）：

- R112-0141-O：「呼拉圈曾出現在世界好幾個地區傳統慶典中所表演的儀式舞蹈裡。」→「在世界上好幾個不同地區的傳統慶典上，圓環都是儀式舞蹈中重要的一部分。」（feature in＝在……中是顯眼或重要的一部分。112 學測閱讀第 3 段原文是 hoops featured prominently in the ritual dances（圓環象徵生命循環，在儀式舞蹈中占重要地位）；原譯「曾出現在」沒有譯出圓環在舞蹈中的角色，而且這一段談的是傳統儀式中的圓環，不是後來的塑膠呼拉圈玩具。字庫與原始 HTML 保留原譯（zhBefore）。）

待確認：

- 115 閱讀測驗延伸義複合欄位寫了「五官」（n. features 臉部五官），沒有例句，也不在四種用法中；目前只保留在原始寫法，沒有另立用法，請 Howard 確認是否需要第五種用法。

已發布的學習單位整併（`registry.json` 的 merged；舊紀錄依此對照）：

- R112-0141-X1 → R112-0141-X3（對照第 2 版）
- R114-0128-O → R112-0141-X3（對照第 2 版；原本對照到它的 R115-0223-O 一併改由 R112-0141-X3 承接）
- R115-0182-X1 → R112-0141-X3（對照第 2 版）
- R115-0223-X1 → R114-0128-X1（對照第 2 版）


## 3. 合併清單

完整清單（含每個原始字義的年度、角色、例句是否保留）：`lab/docs/reports/canonical-groups.csv`。

| canonical ID | 詞條 | 依據 | 成員（年度・角色・字義） |
|---|---|---|---|
| R111-0004-X1 | stretch | 語義相同 | R111-0004-X1（111・延伸義・vi. 延伸；stretch across）<br>R115-0114-O（115・原題義・vi. 延伸：stretch back to） |
| R111-0004-X2 | stretch | 文字相同 | R111-0004-X2（111・補充 1・n. 一段(時間或路程)；a stretch of road）<br>R115-0114-X2（115・補充 1・n. 一段(時間或路程)；a stretch of road） |
| R111-0020-X1 | snap | 語義相同 | R111-0020-X1（111・延伸義・vi./vt. 突然折斷；snap in two）<br>R112-0008-X1（112・延伸義・vt./vi. 折斷） |
| R111-0020-X2 | snap | 文字相同 | R111-0020-X2（111・補充 1・vi. 厲聲說話；snap at sb）<br>R112-0008-X2（112・補充 1・vi. 厲聲說話；snap at sb） |
| R111-0020-X3 | snap | 文字相同 | R111-0020-X3（111・補充 2・adj. 倉促的；a snap decision）<br>R112-0008-X3（112・補充 2・adj. 倉促的；a snap decision） |
| R111-0021-O | enormous | 文字相同 | R111-0021-O（111・原題義・adj. 巨大的）<br>R114-0028-O（114・原題義・adj. 巨大的） |
| R111-0021-X1 | enormous | 文字相同 | R111-0021-X1（111・延伸義・enormously adv. 非常）<br>R114-0028-X1（114・延伸義・enormously adv. 非常） |
| R111-0033-X2 | trial | 文字相同 | R111-0033-X2（111・補充 1・n. 磨難、考驗）<br>R111-0159-X2（111・補充 1・n. 磨難、考驗） |
| R111-0035-X2 | strike | 文字相同 | R111-0035-X2（111・補充 1・vt. 使突然想到；it strikes sb that）<br>R114-0064-X2（114・補充 1・vt. 使突然想到；it strikes sb that） |
| R111-0035-X3 | strike | 文字相同 | R111-0035-X3（111・補充 2・vt. 刪除；strike sth from a list）<br>R114-0064-X3（114・補充 2・vt. 刪除；strike sth from a list） |
| R111-0044-O | manipulate | 語義相同 | R111-0044-O（111・原題義・vt. 操控）<br>R115-0048-O（115・原題義・vt. 操控、操縱） |
| R111-0044-X1 | manipulate | 語義相同 | R111-0044-X1（111・延伸義・vt. 熟練操作）<br>R115-0048-X3（115・補充 2・vt. 操作(物體、工具)） |
| R111-0044-X2 | manipulate | 文字相同 | R111-0044-X2（111・補充 1・vt. 操縱(數據、結果)）<br>R115-0048-X2（115・補充 1・vt. 操縱(數據、結果)） |
| R111-0053-O | trend | 文字相同 | R111-0053-O（111・原題義・n. 趨勢）<br>R114-0008-O（114・原題義・n. 趨勢） |
| R111-0053-X1 | trend | 語義相同 | R111-0053-X1（111・延伸義・vi. 呈現趨勢；trending 話題熱門的）<br>R114-0008-X1（114・延伸義・vi. 呈現趨勢；trending adj. 熱門的） |
| R111-0053-X2 | trend | 文字相同 | R111-0053-X2（111・補充 1・vi. 成為熱門話題）<br>R114-0008-X2（114・補充 1・vi. 成為熱門話題） |
| R111-0055-X2 | agenda | 文字相同 | R111-0055-X2（111・補充 1・n. 待處理的重要議題；on the agenda）<br>R112-0104-X2（112・補充 1・n. 待處理的重要議題；on the agenda） |
| R111-0087-O | call for | 語義相同 | R111-0087-O（111・原題義・phr. 需要、要求）<br>R113-0041-O（113・原題義・phr. 需要、呼籲） |
| R111-0087-X1 | call for | 文字相同 | R111-0087-X1（111・延伸義・call on 拜訪、呼籲）<br>R113-0041-X1（113・延伸義・call on 拜訪、呼籲） |
| R111-0087-X2 | call for | 文字相同 | R111-0087-X2（111・補充 1・phr. 去接某人(英式)）<br>R113-0041-X2（113・補充 1・phr. 去接某人(英式)） |
| R111-0087-X3 | call for | 文字相同 | R111-0087-X3（111・補充 2・phr. 公開要求(改革、行動)）<br>R113-0041-X3（113・補充 2・phr. 公開要求(改革、行動)） |
| R111-0090-O | career | 語義相同 | R111-0090-O（111・原題義・n. 職業生涯）<br>R115-0009-O（115・原題義・n. 職業生涯(非職缺)） |
| R111-0102-O | edge | 文字相同 | R111-0102-O（111・原題義・n. 邊緣）<br>R113-0103-X1（113・延伸義・n. 邊緣） |
| R111-0102-X1 | edge | 語義相同 | R111-0102-X1（111・延伸義・n. 優勢；have an edge over）<br>R113-0103-O（113・原題義・n. 優勢） |
| R111-0102-X2 | edge | 文字相同 | R111-0102-X2（111・補充 1・vi./vt. 緩慢移動；edge toward）<br>R113-0103-X2（113・補充 1・vi./vt. 緩慢移動；edge toward） |
| R111-0104-O | commercial | 語義相同 | R111-0104-O（111・原題義・adj. 商業的）<br>R115-0209-O（115・原題義・adj. 商業的：commercial zone） |
| R111-0104-X2 | commercial | 文字相同 | R111-0104-X2（111・補充 1・adj. 以營利為目的的）<br>R115-0209-X2（115・補充 1・adj. 以營利為目的的） |
| R111-0106-O | spot | 語義相同 | R111-0106-O（111・原題義・n. 地點、部位）<br>R115-0113-O（115・原題義・n. 地點：same spot） |
| R111-0106-X2 | spot | 文字相同 | R111-0106-X2（111・補充 1・n. 斑點；a red spot）<br>R115-0113-X2（115・補充 1・n. 斑點；a red spot） |
| R111-0106-X3 | spot | 文字相同 | R111-0106-X3（111・補充 2・adj. 當場的、現場的；spot check）<br>R115-0113-X3（115・補充 2・adj. 當場的、現場的；spot check） |
| R111-0107-X2 | stress | 文字相同 | R111-0107-X2（111・補充 1・n. 重音；word stress）<br>R115-0022-X2（115・補充 1・n. 重音；word stress） |
| R111-0111-O | integrity | 文字相同 | R111-0111-O（111・原題義・n. 完整性）<br>R112-0019-X1（112・延伸義・n. 完整性） |
| R111-0111-X1 | integrity | 文字相同 | R111-0111-X1（111・延伸義・n. 正直、誠信）<br>R112-0019-O（112・原題義・n. 正直、誠信） |
| R111-0113-O | deem | 語義相同 | R111-0113-O（111・原題義・vt. 認為、視為）<br>R114-0138-O（114・原題義・vt. 認為） |
| R111-0113-X1 | deem | 文字相同 | R111-0113-X1（111・延伸義・deem A (to be) B）<br>R114-0138-X1（114・延伸義・deem A (to be) B） |
| R111-0120-X2 | present | 文字相同 | R111-0120-X2（111・補充 1・n. 禮物）<br>R111-0126-X2（111・補充 1・n. 禮物） |
| R111-0120-X3 | present | 文字相同 | R111-0120-X3（111・補充 2・adj. 目前的；the present situation）<br>R111-0126-X3（111・補充 2・adj. 目前的；the present situation） |
| R111-0131-X2 | stand | 文字相同 | R111-0131-X2（111・補充 1・n. 立場；take a stand）<br>R113-0020-X1（113・延伸義・n. 立場；take a stand）<br>R113-0020-X2（113・補充 1・n. 立場；take a stand） |
| R111-0131-X3 | stand | 文字相同 | R111-0131-X3（111・補充 2・n. 攤位、架子）<br>R113-0020-X3（113・補充 2・n. 攤位、架子） |
| R111-0135-O | retain | 文字相同 | R111-0135-O（111・原題義・vt. 保留）<br>R114-0084-O（114・原題義・vt. 保留） |
| R111-0135-X2 | retain | 文字相同 | R111-0135-X2（111・補充 1・vt. 記住(資訊)）<br>R114-0084-X2（114・補充 1・vt. 記住(資訊)）<br>R115-0081-X2（115・補充 1・vt. 記住(資訊)） |
| R111-0143-X2 | impact | 文字相同 | R111-0143-X2（111・補充 1・vt./vi. 影響；impact on）<br>R115-0026-X2（115・補充 1・vt./vi. 影響；impact on） |
| R111-0145-O | evolve | 語義相同 | R111-0145-O（111・原題義・vi. 演變）<br>R115-0100-O（115・原題義・vi. 演變(Q43C)） |
| R111-0145-X2 | evolve | 文字相同 | R111-0145-X2（111・補充 1・vt. 逐步發展出）<br>R112-0107-X2（112・補充 1・vt. 逐步發展出）<br>R115-0100-X2（115・補充 1・vt. 逐步發展出） |
| R111-0146-O | meet | 語義相同 | R111-0146-O（111・原題義・vt. 滿足）<br>R115-0220-O（115・原題義・vt. 滿足：meet the shopper's taste） |
| R111-0146-X2 | meet | 文字相同 | R111-0146-X2（111・補充 1・vt. 應付、支付(費用)）<br>R115-0220-X2（115・補充 1・vt. 應付、支付(費用)） |
| R111-0157-O | trigger | 文字相同 | R111-0157-O（111・原題義・vt. 引發）<br>R112-0124-O（112・原題義・vt. 引發）<br>R114-0153-O（114・原題義・vt. 引發） |
| R111-0157-X1 | trigger | 文字相同 | R111-0157-X1（111・延伸義・n. 觸發因素）<br>R112-0124-X1（112・延伸義・n. 觸發因素）<br>R114-0153-X1（114・延伸義・n. 觸發因素） |
| R111-0157-X2 | trigger | 文字相同 | R111-0157-X2（111・補充 1・n. 扳機）<br>R112-0124-X2（112・補充 1・n. 扳機）<br>R114-0153-X2（114・補充 1・n. 扳機） |
| R111-0165-O | claim | 語義相同 | R111-0165-O（111・原題義・vt. 奪走(生命)）<br>R113-0116-O（113・原題義・vt. 奪去生命） |
| R111-0165-X2 | claim | 文字相同 | R111-0165-X2（111・補充 1・vt. 索取、認領；claim a prize）<br>R113-0116-X2（113・補充 1・vt. 索取、認領；claim a prize） |
| R111-0165-X3 | claim | 文字相同 | R111-0165-X3（111・補充 2・n. 索賠；make a claim）<br>R113-0116-X3（113・補充 2・n. 索賠；make a claim） |
| R112-0007-O | pose | 文字相同 | R112-0007-O（112・原題義・n. 姿勢）<br>R112-0155-X1（112・延伸義・n. 姿勢） |
| R112-0007-X1 | pose | 語義相同 | R112-0007-X1（112・延伸義・vt. 造成；pose a threat）<br>R112-0155-O（112・原題義・vt. 造成） |
| R112-0007-X2 | pose | 文字相同 | R112-0007-X2（112・補充 1・vi. 假扮；pose as）<br>R112-0155-X2（112・補充 1・vi. 假扮；pose as） |
| R112-0031-O | render | 語義相同 | R112-0031-O（112・原題義・vt. 使成為、使處於某狀態）<br>R113-0122-O（113・原題義・vt. 使成為） |
| R112-0031-X2 | render | 文字相同 | R112-0031-X2（112・補充 1・vt. 翻譯；render A into B）<br>R113-0122-X2（113・補充 1・vt. 翻譯；render A into B） |
| R112-0031-X3 | render | 文字相同 | R112-0031-X3（112・補充 2・vt. 呈現、描繪）<br>R113-0122-X3（113・補充 2・vt. 呈現、描繪） |
| R112-0048-O | multiple | 語義相同 | R112-0048-O（112・原題義・adj. 多重的）<br>R114-0027-O（114・原題義・adj. 多個的、多重的） |
| R112-0048-X1 | multiple | 文字相同 | R112-0048-X1（112・延伸義・n. 倍數）<br>R114-0027-X1（114・延伸義・n. 倍數） |
| R112-0052-O | make up for | 文字相同 | R112-0052-O（112・原題義・phr. 彌補）<br>R114-0053-O（114・原題義・phr. 彌補） |
| R112-0052-X1 | make up for | 語義相同 | R112-0052-X1（112・延伸義・make up 編造、組成）<br>R114-0053-X1（114・延伸義・make up 組成、編造） |
| R112-0052-X2 | make up for | 文字相同 | R112-0052-X2（112・補充 1・phr. 補償(失去的時間)）<br>R114-0053-X2（114・補充 1・phr. 補償(失去的時間)） |
| R112-0091-O | consistency | 文字相同 | R112-0091-O（112・原題義・n. 一致性）<br>R113-0101-O（113・原題義・n. 一致性） |
| R112-0091-X1 | consistency | 語義相同 | R112-0091-X1（112・延伸義・n. 質地、稠度）<br>R113-0101-X1（113・延伸義・n. 稠度） |
| R112-0093-O | network | 語義相同 | R112-0093-O（112・原題義・n. 網絡）<br>R115-0115-O（115・原題義・n. 網絡：network of trade routes） |
| R112-0093-X2 | network | 文字相同 | R112-0093-X2（112・補充 1・vt. 將…連成網路）<br>R115-0115-X2（115・補充 1・vt. 將…連成網路） |
| R112-0096-O | propose | 語義相同 | R112-0096-O（112・原題義・vt. 提出）<br>R113-0029-O（113・原題義・vt. 提議） |
| R112-0096-X1 | propose | 語義相同 | R112-0096-X1（112・延伸義・vi. 求婚）<br>R113-0029-X1（113・延伸義・vi. 求婚；propose to） |
| R112-0096-X2 | propose | 文字相同 | R112-0096-X2（112・補充 1・vt. 提名；propose sb for）<br>R113-0029-X2（113・補充 1・vt. 提名；propose sb for） |
| R112-0100-X1 | struggle | 語義相同 | R112-0100-X1（112・延伸義・vi. 努力、掙扎）<br>R115-0036-O（115・原題義・vi. 奮力、掙扎(struggle one's way 亦可成搭配，但 elbow 更直接對應擁擠情境)） |
| R112-0113-X2 | make up | 文字相同 | R112-0113-X2（112・補充 1・phr. 化妝；make oneself up）<br>R112-0134-X2（112・補充 1・phr. 化妝；make oneself up） |
| R112-0123-X2 | condition | 文字相同 | R112-0123-X2（112・補充 1・vt. 使習慣、制約；condition sb to）<br>R115-0107-X2（115・補充 1・vt. 使習慣、制約；condition sb to） |
| R112-0123-X3 | condition | 文字相同 | R112-0123-X3（112・補充 2・n. 條件；on condition that）<br>R115-0107-X3（115・補充 2・n. 條件；on condition that） |
| R112-0131-O | acquire | 語義相同 | R112-0131-O（112・原題義・vt. 習得、獲得）<br>R115-0135-O（115・原題義・vt. 獲得：acquired knowledge） |
| R112-0131-X2 | acquire | 文字相同 | R112-0131-X2（112・補充 1・vt. 收購(企業)）<br>R115-0135-X2（115・補充 1・vt. 收購(企業)） |
| R112-0133-O | associate | 語義相同 | R112-0133-O（112・原題義・vt. 聯想、連結）<br>R115-0154-O（115・原題義・vt. 聯繫：be associated with） |
| R112-0133-X1 | associate | 文字相同 | R112-0133-X1（112・延伸義・n. 同事、夥伴）<br>R112-0133-X2（112・補充 1・n. 同事、夥伴）<br>R115-0154-X2（115・補充 1・n. 同事、夥伴） |
| R112-0133-X3 | associate | 文字相同 | R112-0133-X3（112・補充 2・adj. 副的；associate professor）<br>R115-0154-X3（115・補充 2・adj. 副的；associate professor） |
| R112-0141-X2 | feature | 人工確認 | R112-0141-X2（112・補充 1・n. 專題報導）<br>R114-0128-X2（114・補充 1・n. 專題報導）<br>R115-0182-X2（115・補充 1・n. 專題報導）<br>R115-0223-X2（115・補充 1・n. 專題報導） |
| R112-0141-X3 | feature | 人工確認 | R112-0141-X3（112・補充 2・vt. 以…為特色、由…主演）<br>R112-0141-X1（112・延伸義・n. 特徵；vt. 以…為特色）<br>R114-0128-O（114・原題義・vt. 以…為特色）<br>R114-0128-X3（114・補充 2・vt. 以…為特色、由…主演）<br>R115-0182-X1（115・延伸義・n. 特徵、專題、五官；vt./vi. 以…為特色、由…主演；feature in）<br>R115-0223-O（115・原題義・vt. 以…為特色：store features accessories） |
| R112-0149-O | navigate | 語義相同 | R112-0149-O（112・原題義・vt. 在…中辨路）<br>R113-0118-X1（113・延伸義・vt. 導航） |
| R112-0149-X2 | navigate | 文字相同 | R112-0149-X2（112・補充 1・vt. 設法應付(困難處境)）<br>R113-0118-X2（113・補充 1・vt. 設法應付(困難處境)） |
| R112-0159-O | settlement | 文字相同 | R112-0159-O（112・原題義・n. 聚落）<br>R115-0163-O（115・原題義・n. 聚落） |
| R112-0159-X1 | settlement | 文字相同 | R112-0159-X1（112・延伸義・n. 和解、協議）<br>R112-0159-X2（112・補充 1・n. 和解、協議）<br>R115-0163-X2（115・補充 1・n. 和解、協議） |
| R112-0169-X1 | firm | 文字相同 | R112-0169-X1（112・延伸義・n. 公司）<br>R112-0169-X2（112・補充 1・n. 公司） |
| R113-0005-O | emerge | 語義相同 | R113-0005-O（113・原題義・vi. 出現、浮現）<br>R114-0100-O（114・原題義・vi. 浮現）<br>R115-0151-O（115・原題義・vi. 出現） |
| R113-0005-X2 | emerge | 文字相同 | R113-0005-X2（113・補充 1・vi.(事實、消息)逐漸明朗）<br>R115-0151-X2（115・補充 1・vi.(事實、消息)逐漸明朗） |
| R113-0016-X1 | atmosphere | 文字相同 | R113-0016-X1（113・延伸義・n. 大氣層）<br>R113-0016-X2（113・補充 1・n. 大氣層）<br>R115-0083-X2（115・補充 1・n. 大氣層） |
| R113-0019-X2 | serve | 文字相同 | R113-0019-X2（113・補充 1・vt. 服刑；serve a sentence）<br>R113-0115-X2（113・補充 1・vt. 服刑；serve a sentence） |
| R113-0019-X3 | serve | 文字相同 | R113-0019-X3（113・補充 2・vt. 送達(法律文件)）<br>R113-0115-X3（113・補充 2・vt. 送達(法律文件)） |
| R113-0028-X2 | credit | 文字相同 | R113-0028-X2（113・補充 1・n. 學分）<br>R114-0036-X2（114・補充 1・n. 學分）<br>R114-0132-X2（114・補充 1・n. 學分） |
| R113-0028-X3 | credit | 文字相同 | R113-0028-X3（113・補充 2・vt. 將…歸功於；credit A with B）<br>R114-0036-X3（114・補充 2・vt. 將…歸功於；credit A with B）<br>R114-0132-X3（114・補充 2・vt. 將…歸功於；credit A with B） |
| R113-0033-X2 | appeal | 文字相同 | R113-0033-X2（113・補充 1・n. 上訴；an appeal against a decision）<br>R115-0191-X2（115・補充 1・n. 上訴；an appeal against a decision） |
| R113-0033-X3 | appeal | 文字相同 | R113-0033-X3（113・補充 2・vi. 吸引；appeal to sb）<br>R115-0191-X3（115・補充 2・vi. 吸引；appeal to sb） |
| R113-0044-O | engage in | 語義相同 | R113-0044-O（113・原題義・phr. 參與、從事）<br>R115-0144-O（115・原題義・phr. 從事、參與：engage in smiling） |
| R113-0044-X2 | engage in | 文字相同 | R113-0044-X2（113・補充 1・engage vt. 吸引(注意力)；engage one's attention）<br>R115-0144-X2（115・補充 1・engage vt. 吸引(注意力)；engage one's attention） |
| R113-0045-O | in that | 文字相同 | R113-0045-O（113・原題義・conj. 因為、在於）<br>R115-0076-O（115・原題義・conj. 因為、在於） |
| R113-0055-X1 | constant | 文字相同 | R113-0055-X1（113・延伸義・n. 常數）<br>R113-0055-X2（113・補充 1・n. 常數） |
| R113-0058-O | expectation | 語義相同 | R113-0058-O（113・原題義・n. 期待）<br>R115-0011-O（115・原題義・n. 期待、預期） |
| R113-0058-X2 | expectation | 文字相同 | R113-0058-X2（113・補充 1・n. 期望；live up to expectations）<br>R115-0011-X2（115・補充 1・n. 期望；live up to expectations） |
| R113-0079-X2 | match | 文字相同 | R113-0079-X2（113・補充 1・n. 火柴）<br>R115-0051-X2（115・補充 1・n. 火柴） |
| R113-0079-X3 | match | 文字相同 | R113-0079-X3（113・補充 2・vt. 媲美、比得上）<br>R115-0051-X3（115・補充 2・vt. 媲美、比得上） |
| R113-0090-O | bring forth | 文字相同 | R113-0090-O（113・原題義・phr. 產生、提出）<br>R113-0090-X2（113・補充 1・phr. 產生、提出） |
| R113-0091-O | end up | 語義相同 | R113-0091-O（113・原題義・phr. 最後成為、結果做了…）<br>R115-0205-O（115・原題義・phr. 最終處於：ended up right where we began） |
| R113-0113-O | practice | 語義相同 | R113-0113-O（113・原題義・n. 慣例）<br>R115-0200-O（115・原題義・n. 慣例：north up practice） |
| R113-0121-O | state | 語義相同 | R113-0121-O（113・原題義・vt. 陳述）<br>R115-0221-O（115・原題義・vt. 陳述：he states） |
| R113-0121-X3 | state | 文字相同 | R113-0121-X3（113・補充 2・n. 州）<br>R115-0221-X2（115・補充 1・n. 州） |
| R113-0127-O | ice | 文字相同 | R113-0127-O（113・原題義・vt. 冰敷）<br>R113-0127-X2（113・補充 1・vt. 冰敷） |
| R113-0128-X1 | sprain | 文字相同 | R113-0128-X1（113・延伸義・n. 扭傷）<br>R113-0128-X2（113・補充 1・n. 扭傷） |
| R113-0147-O | boost | 語義相同 | R113-0147-O（113・原題義・n. 推動、提升）<br>R115-0130-X1（115・延伸義・n. 提升、推動力；boost confidence/sales；give a boost to） |
| R113-0147-X1 | boost | 語義相同 | R113-0147-X1（113・延伸義・vt. 提升）<br>R115-0130-O（115・原題義・vt. 提升：boost cognition） |
| R113-0167-X1 | handle | 文字相同 | R113-0167-X1（113・延伸義・n. 把手）<br>R113-0167-X2（113・補充 1・n. 把手） |
| R113-0169-O | arise | 語義相同 | R113-0169-O（113・原題義・vi. 發生、產生）<br>R114-0162-O（114・原題義・vi. 出現）<br>R115-0198-O（115・原題義・vi. 出現、產生：arose） |
| R113-0169-X2 | arise | 文字相同 | R113-0169-X2（113・補充 1・vi. 起身(正式)）<br>R114-0162-X2（114・補充 1・vi. 起身(正式)）<br>R115-0198-X2（115・補充 1・vi. 起身(正式)） |
| R113-0177-X2 | adapt | 文字相同 | R113-0177-X2（113・補充 1・vt. 改編(作品)）<br>R114-0134-X2（114・補充 1・vt. 改編(作品)） |
| R114-0012-X1 | glare | 文字相同 | R114-0012-X1（114・延伸義・n. 刺眼的光）<br>R114-0012-X2（114・補充 1・n. 刺眼的光） |
| R114-0029-X1 | halt | 文字相同 | R114-0029-X1（114・延伸義・n. 停止；come to a halt）<br>R114-0029-X2（114・補充 1・n. 停止；come to a halt） |
| R114-0032-O | reinforce | 文字相同 | R114-0032-O（114・原題義・vt. 加強、強化）<br>R115-0064-O（115・原題義・vt. 加強、強化） |
| R114-0032-X1 | reinforce | 語義相同 | R114-0032-X1（114・延伸義・vt. 加深觀念）<br>R115-0064-X3（115・補充 2・vt. 強化(觀念、學習)） |
| R114-0052-O | preserve | 語義相同 | R114-0052-O（114・原題義・vt. 保存、保護）<br>R115-0133-O（115・原題義・vt. 保存、維持：brain size is preserved） |
| R114-0052-X2 | preserve | 文字相同 | R114-0052-X2（114・補充 1・n. 專屬領域；the preserve of）<br>R115-0133-X2（115・補充 1・n. 專屬領域；the preserve of） |
| R114-0052-X3 | preserve | 文字相同 | R114-0052-X3（114・補充 2・vt. 保存食物）<br>R115-0133-X3（115・補充 2・vt. 保存食物） |
| R114-0056-O | look out for | 語義相同 | R114-0056-O（114・原題義・phr. 留意、照顧）<br>R115-0212-O（115・原題義・phr. 照顧、留意：look out for each other） |
| R114-0061-O | crash | 文字相同 | R114-0061-O（114・原題義・vi./vt. 撞擊、墜毀）<br>R115-0033-O（115・原題義・vi./vt. 撞擊、墜毀） |
| R114-0061-X2 | crash | 文字相同 | R114-0061-X2（114・補充 1・vi.(電腦、系統)當機）<br>R115-0033-X2（115・補充 1・vi.(電腦、系統)當機） |
| R114-0061-X3 | crash | 文字相同 | R114-0061-X3（114・補充 2・vi. 暫住、借宿(非正式)）<br>R115-0033-X3（115・補充 2・vi. 暫住、借宿(非正式)） |
| R114-0063-X1 | burst | 文字相同 | R114-0063-X1（114・延伸義・n. 突發的一陣；a burst of laughter）<br>R114-0063-X2（114・補充 1・n. 突發的一陣；a burst of laughter） |
| R114-0081-O | reference | 語義相同 | R114-0081-O（114・原題義・n. 記載、提及）<br>R115-0180-O（115・原題義・n. 提及：reference is made to） |
| R114-0081-X2 | reference | 文字相同 | R114-0081-X2（114・補充 1・n. 推薦人、推薦信）<br>R115-0180-X2（115・補充 1・n. 推薦人、推薦信） |
| R114-0081-X3 | reference | 文字相同 | R114-0081-X3（114・補充 2・n. 參考資料）<br>R115-0180-X3（115・補充 2・n. 參考資料） |
| R114-0094-O | innovation | 語義相同 | R114-0094-O（114・原題義・n. 創新）<br>R115-0232-O（115・原題義・n. 創新(47：innovative 的名詞形式)） |
| R114-0099-X1 | switch | 文字相同 | R114-0099-X1（114・延伸義・n. 開關）<br>R114-0099-X2（114・補充 1・n. 開關） |
| R114-0127-X1 | chain | 文字相同 | R114-0127-X1（114・延伸義・vt. 用鏈條拴住）<br>R114-0127-X2（114・補充 1・vt. 用鏈條拴住） |
| R114-0128-X1 | feature | 人工確認 | R114-0128-X1（114・延伸義・n. 特徵）<br>R115-0182-O（115・原題義・n. 特色：feature of castles）<br>R115-0223-X1（115・延伸義・n. 特色、特徵、專題報導；vt. 以…為特色；a key feature） |
| R114-0173-X1 | encounter | 語義相同 | R114-0173-X1（114・延伸義・vt. 遭遇）<br>R115-0164-O（115・原題義・vt. 遭遇：encountered floating ice） |
| R114-0173-X2 | encounter | 文字相同 | R114-0173-X2（114・補充 1・n. 偶然相遇、接觸；an encounter with）<br>R115-0164-X2（115・補充 1・n. 偶然相遇、接觸；an encounter with） |
| R114-0175-X1 | haunt | 文字相同 | R114-0175-X1（114・延伸義・n. 常去的地方）<br>R114-0175-X2（114・補充 1・n. 常去的地方） |
| R115-0110-X2 | carry | 文字相同 | R115-0110-X2（115・補充 1・vt. 刊載(新聞、報導)）<br>R115-0227-X2（115・補充 1・vt. 刊載(新聞、報導)） |
| R115-0110-X3 | carry | 文字相同 | R115-0110-X3（115・補充 2・vt. 攜帶(疾病)；carry a disease）<br>R115-0227-X3（115・補充 2・vt. 攜帶(疾病)；carry a disease） |
| R115-0116-O | spring up | 語義相同 | R115-0116-O（115・原題義・phr. 突然出現、興起：sprang up）<br>R115-0208-O（115・原題義・phr. 興起、突然出現：have sprung up） |
| R115-0116-X2 | spring up | 文字相同 | R115-0116-X2（115・補充 1・spring n. 彈簧）<br>R115-0208-X2（115・補充 1・spring n. 彈簧） |
| R115-0137-O | vital | 語義相同 | R115-0137-O（115・原題義・adj. 極重要的：be vital for）<br>R115-0195-O（115・原題義・adj. 極重要的：vital to livelihood） |
| R115-0137-X1 | vital | 語義相同 | R115-0137-X1（115・延伸義・adj. 生命攸關的、充滿活力的；vital signs 生命徵象；be vital to）<br>R115-0195-X1（115・延伸義・adj. 生命攸關的、充滿活力的；vital signs；be vital for/to） |
| R115-0218-X2 | blend | 文字相同 | R115-0218-X2（115・補充 1・vi. 融入、與周遭相似；blend in）<br>R115-0233-X2（115・補充 1・vi. 融入、與周遭相似；blend in） |

## 4. 審查後決定不合併（notMerged）

- R113-0177-O、R114-0134-X1：adapt「vi./vt. 適應」與「vi. 適應」詞性標示不同，依規則 6 不合併。
- R111-0055-X1、R112-0104-X1：agenda「n. 動機；hidden agenda」與延伸字「hidden agenda 隱藏的動機」字形不同，依規則 6 不合併。
- R111-0055-O、R112-0104-O：agenda 112 原題義「議程、優先事項」多了「優先事項」，與 111「議程」不完全相同。
- R111-0145-O、R112-0107-O：evolve「演變」（逐漸改變）與「演化」（生物演化）語義不同。
- R112-0149-X1、R113-0118-O：navigate「vt. 成功應對」與「vt./vi. 應對、度過」詞性標示不同。
- R113-0177-X1、R113-0177-X2：adapt 113 同一張詞卡分列「改編」與「改編(作品)」，依規則 5 不合併。
- R114-0132-O、R114-0132-X3：credit 114 同一張詞卡分列「歸功於」與「將…歸功於；credit A with B」，依規則 5 不合併。
- R112-0052-O、R112-0052-X2：make up for 同一張詞卡分列「彌補」與「補償(失去的時間)」，依規則 5 不合併。
- R114-0173-O、R114-0173-X2：encounter 同一張詞卡分列「相遇」與「偶然相遇、接觸」，依規則 5 不合併。
- R111-0044-O、R111-0044-X2：manipulate 同一張詞卡分列「操控」與「操縱(數據、結果)」，依規則 5 不合併。
- R113-0079-O、R113-0079-X3：match 同一張詞卡分列「匹敵、比得上」與「媲美、比得上」，依規則 5 不合併。
- R114-0027-X1、R114-0027-X2：multiple 同一張詞卡分列「倍數」與「倍數；a multiple of」，依規則 5 不合併。
- R113-0019-X1、R113-0115-O：serve「充當；serve as」與「發揮功能（serve to）」用法不同。
- R111-0131-X1、R113-0020-O：stand「忍受」與「經受；stand the test of time」語義不同。
- R111-0120-X1、R111-0126-O：present「呈現、頒發」與「獻上」語義不同。
- R114-0132-O、R114-0036-O：credit 114「歸功於、記入帳戶」涵蓋兩個義項，依規則 4 不與單一義項合併。
- R111-0035-O、R114-0064-X1：strike 111「罷工、打擊」涵蓋兩個義項，依規則 4 不與「罷工」合併。
- R111-0033-O、R111-0159-O：trial「試驗、審判」涵蓋兩個義項，依規則 4 不與「試驗」合併。
- R113-0016-O、R115-0083-O：atmosphere 113「氣氛、大氣」涵蓋兩個義項，依規則 4 不與「氣氛」合併。
- R112-0123-O、R115-0107-O：condition 112「狀況、疾病」涵蓋兩個義項，依規則 4 不與「狀況」合併。
- R111-0143-X1、R115-0026-O：impact 115「影響、撞擊」涵蓋兩個義項，依規則 4 不與「影響」合併。
- R111-0090-X1、R115-0009-X1：career 115 延伸義另含名詞搭配 career prospects 職涯前景，依規則 4 不合併。
- R111-0165-X1、R113-0116-X1：claim 111「vt. 聲稱；n. 主張」涵蓋兩個詞性，依規則 4 不與「vt. 聲稱」合併。
- R111-0135-O、R115-0081-O：retain 115「保留、記住」涵蓋兩個義項，依規則 4 不與「保留」合併。

## 5. 部分重疊、未合併的字義（61 組，供日後審查）

同詞條、同詞性、中文字義有共同詞語但不是同一義項（多為 115 年延伸義的多義彙整，或同義但語境不同）。依規則 4 不自動合併。

- acquire：R112-0131-O「vt. 習得、獲得」／R115-0135-X1「vt. 習得、收購；acquire a skill/company；acquisition n.」（共同：習得）
- acquire：R112-0131-X2「vt. 收購(企業)」／R115-0135-X1「vt. 習得、收購；acquire a skill/company；acquisition n.」（共同：收購）
- adapt：R113-0177-X1「vt. 改編」／R114-0134-X2「vt. 改編(作品)」（共同：改編）
- agenda：R111-0055-O「n. 議程」／R112-0104-O「n. 議程、優先事項」（共同：議程）
- appeal：R113-0033-X1「vi. 吸引、上訴」／R115-0191-X3「vi. 吸引；appeal to sb」（共同：吸引）
- arise：R113-0169-X2「vi. 起身(正式)」／R115-0198-X1「vi. 起身(正式)；arise from；arose–arisen；rise 上升／raise 提高」（共同：起身、正式）
- arise：R114-0162-X2「vi. 起身(正式)」／R115-0198-X1「vi. 起身(正式)；arise from；arose–arisen；rise 上升／raise 提高」（共同：起身、正式）
- atmosphere：R113-0016-O「n. 氣氛、大氣」／R115-0083-O「n. 氣氛：a relaxing atmosphere(C，30)」（共同：氣氛）
- atmosphere：R113-0016-X1「n. 大氣層」／R115-0083-X1「n. 大氣層、氣體環境、標準大氣壓；the atmosphere；an atmosphere of trust」（共同：大氣層）
- atmosphere：R113-0016-X2「n. 大氣層」／R115-0083-X1「n. 大氣層、氣體環境、標準大氣壓；the atmosphere；an atmosphere of trust」（共同：大氣層）
- career：R111-0090-X1「vi. 猛衝」／R115-0009-X1「vi. 猛衝、飛奔：career down the hill；career prospects 職涯前景」（共同：猛衝）
- carry：R115-0110-X1「vt. 攜帶、運送、販售、刊載、傳播；carry out 執行；carry weight 有分量」／R115-0227-O「vt. 販售：carries products」（共同：販售）
- carry：R115-0110-X1「vt. 攜帶、運送、販售、刊載、傳播；carry out 執行；carry weight 有分量」／R115-0227-X1「vt. 攜帶、運送、刊載、傳播；carry out；carry a brand」（共同：攜帶、運送、刊載、傳播）
- carry：R115-0110-X1「vt. 攜帶、運送、販售、刊載、傳播；carry out 執行；carry weight 有分量」／R115-0227-X2「vt. 刊載(新聞、報導)」（共同：刊載）
- carry：R115-0110-X1「vt. 攜帶、運送、販售、刊載、傳播；carry out 執行；carry weight 有分量」／R115-0227-X3「vt. 攜帶(疾病)；carry a disease」（共同：攜帶）
- carry：R115-0110-X2「vt. 刊載(新聞、報導)」／R115-0227-X1「vt. 攜帶、運送、刊載、傳播；carry out；carry a brand」（共同：刊載）
- carry：R115-0110-X3「vt. 攜帶(疾病)；carry a disease」／R115-0227-X1「vt. 攜帶、運送、刊載、傳播；carry out；carry a brand」（共同：攜帶）
- condition：R112-0123-O「n. 狀況、疾病」／R115-0107-O「n. 狀況：reproductive conditions」（共同：狀況）
- condition：R112-0123-X1「n. 條件；vt. 使習慣」／R115-0107-X1「n. 條件、疾病、環境；vt. 使適應、訓練、保養；on condition that；in good condition」（共同：條件）
- crash：R114-0061-X1「n. 崩盤、當機」／R115-0033-X1「n. 撞車、崩盤、巨響；computer crashes；crash into；crash a party 闖入派對」（共同：崩盤）
- credit：R113-0028-O「n. 功勞；take the credit for」／R114-0036-X1「n. 信用、功勞、學分」（共同：功勞）
- credit：R113-0028-O「n. 功勞；take the credit for」／R114-0132-X1「n. 功勞、信用」（共同：功勞）
- credit：R113-0028-X2「n. 學分」／R114-0036-X1「n. 信用、功勞、學分」（共同：學分）
- credit：R114-0036-O「vt. 歸功於、記入帳戶」／R114-0132-O「vt. 歸功於」（共同：歸功於）
- credit：R114-0036-X1「n. 信用、功勞、學分」／R114-0132-X1「n. 功勞、信用」（共同：信用、功勞）
- credit：R114-0036-X1「n. 信用、功勞、學分」／R114-0132-X2「n. 學分」（共同：學分）
- emerge：R113-0005-O「vi. 出現、浮現」／R115-0151-X1「vi. 浮現、脫穎而出、真相揭曉；emerge from；emerge as」（共同：浮現）
- emerge：R114-0100-O「vi. 浮現」／R115-0151-X1「vi. 浮現、脫穎而出、真相揭曉；emerge from；emerge as」（共同：浮現）
- encounter：R114-0173-O「n. 相遇」／R115-0164-X1「n. 遭遇、相遇；an encounter with；encounter difficulties」（共同：相遇）
- engage in：R113-0044-X1「engage vt. 吸引、聘用」／R115-0144-X1「engage vt. 吸引、聘用、使參與；engage with 互動；be engaged to 訂婚」（共同：吸引、聘用）
- engage in：R113-0044-X1「engage vt. 吸引、聘用」／R115-0144-X2「engage vt. 吸引(注意力)；engage one's attention」（共同：吸引）
- engage in：R113-0044-X2「engage vt. 吸引(注意力)；engage one's attention」／R115-0144-X1「engage vt. 吸引、聘用、使參與；engage with 互動；be engaged to 訂婚」（共同：吸引）
- feature：R112-0141-X1「n. 特徵；vt. 以…為特色」／R115-0223-X1「n. 特色、特徵、專題報導；vt. 以…為特色；a key feature」（共同：特徵、以為特色）
- impact：R111-0143-O「n. 撞擊」／R115-0026-O「n. 影響、撞擊」（共同：撞擊）
- impact：R111-0143-X1「n. 影響」／R115-0026-O「n. 影響、撞擊」（共同：影響）
- impact：R111-0143-X2「vt./vi. 影響；impact on」／R115-0026-X1「vt./vi. 影響、撞擊；have an impact on；impact on health；impact force」（共同：影響）
- make up：R112-0113-X1「phr. 編造、和好」／R112-0134-O「phr. 編造」（共同：編造）
- manipulate：R111-0044-X2「vt. 操縱(數據、結果)」／R115-0048-O「vt. 操控、操縱」（共同：操縱）
- match：R113-0079-O「vt. 匹敵、比得上」／R115-0051-X3「vt. 媲美、比得上」（共同：比得上）
- match：R113-0079-X1「n. 比賽、火柴、相配物」／R115-0051-O「n. 比賽、相配的人事物」（共同：比賽）
- match：R113-0079-X1「n. 比賽、火柴、相配物」／R115-0051-X2「n. 火柴」（共同：火柴）
- multiple：R112-0048-X1「n. 倍數」／R114-0027-X2「n. 倍數；a multiple of」（共同：倍數）
- reference：R114-0081-X1「n. 參考資料；vt. 引用」／R115-0180-X1「n. 參考、推薦信、引文；vt. 引用；with reference to；refer to」（共同：引用）
- reinforce：R114-0032-O「vt. 加強、強化」／R115-0064-X3「vt. 強化(觀念、學習)」（共同：強化）
- render：R112-0031-X1「vt. 提供；render assistance」／R113-0122-X1「vt. 提供、呈現」（共同：提供）
- render：R112-0031-X3「vt. 呈現、描繪」／R113-0122-X1「vt. 提供、呈現」（共同：呈現）
- retain：R111-0135-O「vt. 保留」／R115-0081-O「vt. 保留、記住：retain acquired knowledge(A，25)」（共同：保留）
- retain：R111-0135-X1「vt. 聘用」／R115-0081-X1「vt. 保持、聘用(律師等)；retain one's title；retain information」（共同：聘用）
- retain：R111-0135-X2「vt. 記住(資訊)」／R115-0081-O「vt. 保留、記住：retain acquired knowledge(A，25)」（共同：記住）
- retain：R114-0084-O「vt. 保留」／R115-0081-O「vt. 保留、記住：retain acquired knowledge(A，25)」（共同：保留）
- retain：R114-0084-X1「vt. 聘請、保持」／R115-0081-X1「vt. 保持、聘用(律師等)；retain one's title；retain information」（共同：保持）
- retain：R114-0084-X2「vt. 記住(資訊)」／R115-0081-O「vt. 保留、記住：retain acquired knowledge(A，25)」（共同：記住）
- settlement：R112-0159-X1「n. 和解、協議」／R115-0163-X1「n. 定居、協議、和解、結算；settle a dispute；settle down」（共同：和解、協議）
- settlement：R112-0159-X2「n. 和解、協議」／R115-0163-X1「n. 定居、協議、和解、結算；settle a dispute；settle down」（共同：和解、協議）
- spring up：R115-0116-X1「spring vi. 跳躍、突然出現；n. 春天、泉水、彈簧；spring–sprang–sprung」／R115-0208-X1「spring n. 春天、彈簧、泉水；vi. 跳躍；spring–sprang–sprung」（共同：跳躍、春天、泉水、彈簧、––）
- state：R113-0121-X1「n. 狀態、州」／R115-0221-X1「n. 狀態、國家、州；state one's opinion；statement n.」（共同：狀態）
- state：R113-0121-X2「n. 狀態；in a state of shock」／R115-0221-X1「n. 狀態、國家、州；state one's opinion；statement n.」（共同：狀態）
- strike：R111-0035-O「n. 罷工、打擊」／R114-0064-X1「n. 罷工」（共同：罷工）
- struggle：R112-0100-O「n. 競爭、奮鬥」／R115-0036-X1「n. 奮鬥、鬥爭；struggle with/against；struggle to V；a struggle for survival」（共同：奮鬥）
- trial：R111-0033-O「n. 試驗、審判」／R111-0159-O「n. 試驗」（共同：試驗）
- trial：R111-0033-O「n. 試驗、審判」／R111-0159-X1「n. 審判」（共同：審判）

## 6. 跨詞條延伸字（67 筆，本版不合併）

延伸字的字形與另一個整合詞條相同（例：stick 的延伸字 stick to）。依「相同詞條」原則本版不合併，學習紀錄各自保留；如需跨詞條同步，可在下一版另行決定。

- accommodation 的 R114-0122-X1「accommodate vt. 容納、配合」 → 詞條 accommodate（E00010）
- accompanied by 的 R112-0080-X1「accompany vt. 陪伴」 → 詞條 accompany（E00014）
- alternatively 的 R115-0015-X1「alternative n. 替代方案；adj. 替代的；an alternative to」 → 詞條 alternative（E00037）
- an intimate romantic dinner 的 R115-0078-X1「intimate adj. 親密的、私人的；vt. 暗示(重音不同)；romantic n. 浪漫主義者／浪漫的人」 → 詞條 intimate（E00444）
- bring forth 的 R113-0090-X1「bring about 引起」 → 詞條 bring about（E00106）
- by all means 的 R112-0042-X1「by no means 絕非」 → 詞條 by no means（E00117）
- circulate 的 R114-0049-X1「circulation n. 血液循環、發行量」 → 詞條 circulation（E00142）
- commuter 的 R112-0010-X1「commute vi./n. 通勤」 → 詞條 commute（E00156）
- confines 的 R115-0187-X1「confine vt. 限制、監禁；confine A to B；be confined to；名動詞重音不同」 → 詞條 confine（E00173）
- container 的 R114-0003-X1「contain vt. 包含、遏制」 → 詞條 contain（E00189）
- cost an arm and a leg 的 R115-0096-X1「cost vt. 花費、使付出代價；n. 成本；cost sb sth」 → 詞條 cost（E00199）
- counterproductive 的 R113-0129-X1「productive adj. 有成效的」 → 詞條 productive（E00585）
- dedicate 的 R111-0129-X1「dedicated adj. 熱忱的」 → 詞條 dedicated（E00225）
- distribute 的 R111-0109-X1「distribution n. 分布」 → 詞條 distribution（E00258）
- distribution 的 R113-0057-X1「distribute vt. 分發」 → 詞條 distribute（E00257）
- do not match 的 R114-0067-X1「match n. 比賽、火柴」 → 詞條 match（E00483）
- dominantly 的 R114-0038-X1「dominant adj. 佔優勢的」 → 詞條 dominant（E00265）
- drainage 的 R112-0146-X1「drain vt./vi. 排出、耗盡」 → 詞條 drain（E00270）
- emphasize 的 R114-0050-X1「emphasis n. 強調；place emphasis on」 → 詞條 emphasis（E00289）
- exposure to 的 R112-0054-X1「expose vt. 揭露」 → 詞條 expose（E00315）
- functional 的 R112-0118-X1「function vi. 運作、充當」 → 詞條 function（E00352）
- genuinely 的 R115-0014-X1「genuine adj. 真品的、真誠的：genuine concern」 → 詞條 genuine（E00359）
- give rise to 的 R114-0055-X1「rise n./vi. 上升」 → 詞條 rise（E00659）
- had spread 的 R114-0041-X1「spread n. 傳播、擴展」 → 詞條 spread（E00734）
- have been springing 的 R111-0048-X1「spring up 突然興起」 → 詞條 spring up（E00736）
- improve 的 R111-0078-X1「improvement n. 改善」 → 詞條 improvement（E00415）
- intensify 的 R111-0072-X1「intense adj. 強烈的；intensity n. 強度」 → 詞條 intense（E00440）
- make up 的 R112-0134-X1「make up for 彌補」 → 詞條 make up for（E00474）
- make up for 的 R112-0052-X1「make up 編造、組成」 → 詞條 make up（E00473）
- make up for 的 R114-0053-X1「make up 組成、編造」 → 詞條 make up（E00473）
- marker 的 R114-0004-X1「mark vt. 標記、評分」 → 詞條 mark（E00480）
- minimalist 的 R114-0126-X1「minimal adj. 極少的」 → 詞條 minimal（E00492）
- offering 的 R111-0125-X1「offer vt. 提供；n. 提議」 → 詞條 offer（E00518）
- opt for 的 R111-0138-X1「option n. 選項」 → 詞條 option（E00524）
- passed on to 的 R115-0069-X1「pass on 傳遞、轉交、去世(亦作 pass away)；pass sth on to sb」 → 詞條 pass on（E00535）
- pose as 的 R113-0042-X1「pose vt. 造成；pose a threat」 → 詞條 pose（E00564）
- potential risks 的 R114-0075-X1「risk vt. 冒險」 → 詞條 risk（E00660）
- potentially 的 R111-0013-X1「potential adj. 潛在的；n. 潛力」 → 詞條 potential（E00570）
- promising 的 R111-0031-X1「promise n./vt. 承諾；預示」 → 詞條 promise（E00589）
- redistributed 的 R112-0070-X1「distribute vt. 分發」 → 詞條 distribute（E00257）
- redistributing 的 R112-0071-X1「distribution n. 分布、分配」 → 詞條 distribution（E00258）
- refer to A as B 的 R115-0194-X1「refer to 指涉、提及、查閱；refer sb to a specialist 轉介；reference n.」 → 詞條 refer to（E00614）
- remarkable 的 R111-0028-X1「remark n./vt. 評論」 → 詞條 remark（E00629）
- rendering 的 R113-0154-X1「render vt. 使成為」 → 詞條 render（E00633）
- restoration 的 R114-0088-X1「restore vt. 修復、恢復」 → 詞條 restore（E00648）
- risky 的 R111-0083-X1「risk vt./n. 冒險、風險」 → 詞條 risk（E00660）
- rule out 的 R113-0135-X1「rule n. 規則；vt. 統治」 → 詞條 rule（E00670）
- run counter to 的 R113-0092-X1「counter vt. 反駁」 → 詞條 counter（E00203）
- run in families 的 R112-0132-X1「run vt. 經營」 → 詞條 run（E00673）
- serve as 的 R112-0139-X1「serve vt. 服務、供應」 → 詞條 serve（E00688）
- serve as 的 R112-0139-X2「serve vt. 服刑；serve a sentence」 → 詞條 serve（E00688）
- spring up 的 R115-0116-X1「spring vi. 跳躍、突然出現；n. 春天、泉水、彈簧；spring–sprang–sprung」 → 詞條 spring（E00735）
- spring up 的 R115-0116-X2「spring n. 彈簧」 → 詞條 spring（E00735）
- spring up 的 R115-0208-X1「spring n. 春天、彈簧、泉水；vi. 跳躍；spring–sprang–sprung」 → 詞條 spring（E00735）
- spring up 的 R115-0208-X2「spring n. 彈簧」 → 詞條 spring（E00735）
- stick 的 R113-0136-X1「stick to 堅持」 → 詞條 stick to（E00750）
- stick to 的 R112-0175-X1「stick vt. 黏貼；vi. 卡住」 → 詞條 stick（E00749）
- subject to 的 R111-0108-X1「subject n. 主題、科目；adj. 受…支配的」 → 詞條 subject（E00764）
- sustainable 的 R111-0096-X1「sustain vt. 維持、承受」 → 詞條 sustain（E00774）
- transferred from 的 R112-0079-X1「transfer n. 轉移」 → 詞條 transfer（E00805）
- transmission 的 R112-0102-X1「transmit vt. 傳輸」 → 詞條 transmit（E00808）
- transmit 的 R114-0092-X1「transmission n. 傳播、傳輸」 → 詞條 transmission（E00807）
- underlie 的 R113-0170-X1「underlying adj. 根本的、潛在的」 → 詞條 underlying（E00825）
- underlying 的 R115-0093-X1「underlie vt. 構成…的基礎、為…的潛在原因；underlying cause 根本原因」 → 詞條 underlie（E00824）
- unproductive 的 R115-0085-X1「productive adj. 富有成效的、生產性的；productivity n. 生產力」 → 詞條 productive（E00585）
- vary 的 R114-0121-X1「variety n. 多樣」 → 詞條 variety（E00841）
- would spread 的 R114-0042-X1「spread vt. 塗抹」 → 詞條 spread（E00734）
