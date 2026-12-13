# 題庫選項字義稽核（audit-before-v8.2.3）

- 稽核資料：`v8.2.3（1b7de36，修復前）lab/`
- 產生時間：2026-12-13T13:11:26.298Z
- 學測字庫：868 個詞條、2,616 個字義；模擬測驗補充字彙：0 個詞條、0 個字義（另外統計）

## 總覽

| 項目 | 全部題目 | 學生可作答的題目 |
|---|---:|---:|
| 題目數 | 16,203 | 15,934 |
| 字彙選項（需對應字義） | 30,779 | 30,433 |
| 已對應字義 | 30,619（其中補充字彙 0） | 30,273 |
| 字義覆蓋率 | 99.48% | 99.47% |
| 未對應的選項（缺少／不存在／不符） | 160（160／0／0） | 160 |
| 受影響題數 | 40 | 40 |
| 未對應的不重複英文字 | 157 | |

### 未對應英文選項的原因

| 原因 | 選項數 |
|---|---:|
| 111～115 學測字庫沒有收錄這個字 | 95 |
| 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | 53 |
| 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | 6 |
| 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | 6 |

### 非字彙選項（依設計不對應字義 ID，另外統計）

| 類別 | 選項數 | 說明 |
|---|---:|---|
| 語境誘答（審查修訂題自寫的中文，非字義） | 1,029 | 審查修訂題自寫的中文誘答是「這個字在本句的錯誤解讀」，不是任何英文字的字義；選項本身就是中文 |
| 詞性標籤 | 8,004 | 詞性辨識題的「名詞／動詞／形容詞／副詞」是文法類別，不是字詞 |
| 搭配詞誘答（介系詞／副詞小品詞） | 489 | 介系詞題的誘答介系詞放進該片語不成立，沒有可對應的字義 |

## 各題型

| 題型 | 題目 | 可作答 | 選項 | 字彙選項 | 已對應 | 補充字彙 | 缺少 | 不存在 | 不符 | 受影響題（可作答） | 覆蓋率 | 非字彙選項 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 克漏字選擇 | 1,995 | 1,985 | 7,980 | 7,980 | 7,980 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | — |
| 例句填空 | 2,445 | 2,437 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0（0） | —（輸入題，沒有選項） | — |
| 聽音拼字 | 1,409 | 1,405 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0（0） | —（輸入題，沒有選項） | — |
| 聽音辨義 | 1,623 | 1,617 | 6,492 | 6,492 | 6,492 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | — |
| 配對 | 1,629 | 1,620 | 1,629 | 1,629 | 1,629 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | — |
| 英翻中 | 1,630 | 1,621 | 6,520 | 6,520 | 6,520 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | — |
| 多義字 | 318 | 315 | 1,272 | 1,083 | 1,083 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | 語境誘答（審查修訂題自寫的中文，非字義） 189 |
| 詞性辨識 | 2,001 | 1,994 | 8,004 | 0 | 0 | 0 | 0 | 0 | 0 | 0（0） | —（輸入題，沒有選項） | 詞性標籤 8,004 |
| 介系詞 | 163 | 163 | 652 | 163 | 163 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | 搭配詞誘答（介系詞／副詞小品詞） 489 |
| 熟字僻義 | 140 | 75 | 560 | 140 | 140 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | 語境誘答（審查修訂題自寫的中文，非字義） 420 |
| 拼字 | 1,052 | 1,049 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0（0） | —（輸入題，沒有選項） | — |
| 中翻英 | 1,618 | 1,613 | 6,472 | 6,472 | 6,472 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | — |
| 學測詞彙模擬 | 40 | 40 | 160 | 160 | 0 | 0 | 160 | 0 | 0 | 40（40） | 0.00% | — |
| 修訂稿（建置輸入）・熟字僻義 | 77 | 0 | 308 | 77 | 77 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | 語境誘答（審查修訂題自寫的中文，非字義） 231 |
| 修訂稿（建置輸入）・多義字 | 63 | 0 | 252 | 63 | 63 | 0 | 0 | 0 | 0 | 0（0） | 100.00% | 語境誘答（審查修訂題自寫的中文，非字義） 189 |

## 未對應字義的選項清單

| 題目 | 學生可作答 | 選項 | 正解 | 類別 | 狀態 | 原因 | 字庫中可能相關的字義（僅供人工判斷，不自動採用） |
|---|---|---|---|---|---|---|---|
| MOCK-001 | 是 | A interrupt |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-001 | 是 | B prolong |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-001 | 是 | C complicate |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-001 | 是 | D accelerate | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R112-0030-O accelerate（vt./vi.）加速<br>R112-0030-O accelerate（vt./vi.）加速 |
| MOCK-002 | 是 | A diligent | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0003-O diligent（adj.）勤勉的<br>R115-0003-O diligent（adj.）勤勉的 |
| MOCK-002 | 是 | B negligent |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-002 | 是 | C impulsive |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-002 | 是 | D indifferent |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-003 | 是 | A enormous | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0021-O enormous（adj.）巨大的<br>R114-0028-O enormous（adj.）巨大的<br>R111-0021-O enormous（adj.）巨大的<br>R114-0028-O enormous（adj.）巨大的 |
| MOCK-003 | 是 | B compact |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-003 | 是 | C portable |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-003 | 是 | D modest |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-004 | 是 | A deny |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-004 | 是 | B conceal |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-004 | 是 | C assume |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-004 | 是 | D confirm | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0032-O confirm（vt.）證實<br>R113-0032-X1 confirm（vt.）確認預約<br>R113-0032-X2 confirm（vt.）使確信(信念、感受)<br>R113-0032-O confirm（vt.）證實 |
| MOCK-005 | 是 | A conversely |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-005 | 是 | B consequently | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0040-O consequently（adv.）因此<br>R113-0040-O consequently（adv.）因此 |
| MOCK-005 | 是 | C nevertheless |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-005 | 是 | D previously |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-006 | 是 | A durable |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0143-O durable（adj.）耐用的<br>R113-0143-O durable（adj.）耐用的 |
| MOCK-006 | 是 | B flexible |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-006 | 是 | C shatterproof |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-006 | 是 | D fragile | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0022-O fragile（adj.）易碎的、脆弱的<br>R114-0022-X1 fragile（adj.）不穩定的<br>R114-0022-X2 fragile（adj.）脆弱的、不穩定的(關係、經濟)<br>R114-0022-O fragile（adj.）易碎的、脆弱的 |
| MOCK-007 | 是 | A halt | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0029-O halt（vt./vi.）停止<br>R114-0029-X1 halt（n.）停止；come to a halt<br>R114-0029-X2 halt（n.）停止；come to a halt<br>R114-0029-O halt（vt./vi.）停止 |
| MOCK-007 | 是 | B resume |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-007 | 是 | C expand |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-007 | 是 | D relocate |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-008 | 是 | A moderate |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0029-O moderate（adj.）適度的、中等的<br>R111-0029-X1 moderate（vt.）緩和；主持<br>R111-0029-X2 moderate（n.）溫和派人士<br>R111-0029-O moderate（adj.）適度的、中等的 |
| MOCK-008 | 是 | B minimal |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0088-O minimal（adj.）極少的：minimal light(H，29)<br>R115-0088-X1 minimal（adj.）最低限度的；minimal effort；minimum n./adj. 最低量／最低的<br>R115-0088-O minimal（adj.）極少的：minimal light(H，29)<br>R115-0088-X1 minimal（adj.）最低限度的；minimal effort；minimum n./adj. 最低量／最低的 |
| MOCK-008 | 是 | C excessive | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0013-O excessive（adj.）過度的<br>R114-0013-O excessive（adj.）過度的 |
| MOCK-008 | 是 | D occasional |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-009 | 是 | A vanish |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-009 | 是 | B emerge | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0005-O emerge（vi.）出現、浮現<br>R113-0005-X1 emerge（vi.）顯露、得知<br>R113-0005-X2 emerge（vi.）(事實、消息)逐漸明朗<br>R114-0100-O emerge（vi.）浮現 |
| MOCK-009 | 是 | C retreat |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0185-O retreat（vi.）後退、撤退<br>R115-0185-X1 retreat（n.）撤退、隱居處、靜修；retreat from；a mountain retreat<br>R115-0185-O retreat（vi.）後退、撤退<br>R115-0185-X1 retreat（n.）撤退、隱居處、靜修；retreat from；a mountain retreat |
| MOCK-009 | 是 | D descend |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-010 | 是 | A barely |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-010 | 是 | B superficially |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-010 | 是 | C reluctantly |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0106-O reluctantly（adv.）不情願地<br>R113-0106-O reluctantly（adv.）不情願地 |
| MOCK-010 | 是 | D genuinely | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0014-O genuinely（adv.）真誠地、真正地<br>R115-0014-O genuinely（adv.）真誠地、真正地 |
| MOCK-011 | 是 | A frustration |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-011 | 是 | B distraction |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0141-O distraction（n.）干擾、分心事物<br>R115-0141-X1 distraction（n.）娛樂、消遣；distract sb from；to distraction 到極度困擾的程度<br>R115-0141-X2 distraction（n.）消遣、讓人轉移注意力的事物<br>R115-0141-O distraction（n.）干擾、分心事物 |
| MOCK-011 | 是 | C inspiration | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0012-O inspiration（n.）靈感、鼓舞<br>R115-0012-X1 inspiration（n.）啟發者、靈感來源；draw inspiration from；inspiration 亦指吸氣(醫學)<br>R115-0012-X2 inspiration（n.）啟發者、靈感來源<br>R115-0012-O inspiration（n.）靈感、鼓舞 |
| MOCK-011 | 是 | D discouragement |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-012 | 是 | A identical | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0025-O identical（adj.）完全相同的<br>R111-0025-O identical（adj.）完全相同的 |
| MOCK-012 | 是 | B dissimilar |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-012 | 是 | C asymmetrical |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-012 | 是 | D unrelated |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-013 | 是 | A welcome |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-013 | 是 | B dread | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0021-O dread（vt.）害怕、畏懼：dread the thought of<br>R115-0021-X1 dread（n.）恐懼；adj. 可怕的(較少見)；dread doing；in dread of |
| MOCK-013 | 是 | C dismiss |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0074-O dismiss（vt.）解僱、駁回<br>R113-0074-X1 dismiss（vt.）不予考慮<br>R113-0074-X2 dismiss（vt.）駁回、拒絕考慮<br>R113-0074-X3 dismiss（vt.）解散、讓…離開 |
| MOCK-013 | 是 | D misinterpret |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-014 | 是 | A available | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0027-O available（adj.）可取得的、有空的<br>R111-0027-X2 available（adj.）單身的(非正式)<br>R111-0027-O available（adj.）可取得的、有空的<br>R111-0027-X2 available（adj.）單身的(非正式) |
| MOCK-014 | 是 | B reluctant |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R113-0106-X1 reluctant（adj.）不情願的 |
| MOCK-014 | 是 | C occupied |  | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID；字庫的詞性與題目不同 | R114-0166-O occupy（vt.）佔據<br>R114-0166-X1 occupy（vt.）使忙碌<br>R114-0166-X2 occupy（vt.）占用(時間、空間)<br>R114-0166-X3 occupy（vt.）使忙碌、使全神貫注 |
| MOCK-014 | 是 | D absent |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-015 | 是 | A coastline |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-015 | 是 | B district |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0123-O district（n.）區域<br>R114-0123-X2 district（n.）行政區、選區<br>R114-0123-O district（n.）區域<br>R114-0123-X2 district（n.）行政區、選區 |
| MOCK-015 | 是 | C border | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0001-O border（n.）邊界、邊緣<br>R114-0001-X1 border（vt./vi.）毗鄰；border on<br>R114-0001-X2 border（n.）飾邊、框線<br>R114-0001-X3 border（phr.）近乎、幾乎等同；border on |
| MOCK-015 | 是 | D territory |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-016 | 是 | A tourist |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-016 | 是 | B commuter | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R112-0010-O commuter（n.）通勤者<br>R112-0010-O commuter（n.）通勤者 |
| MOCK-016 | 是 | C migrant |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-016 | 是 | D resident |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-017 | 是 | A compulsory | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0023-O compulsory（adj.）強制的、必修的<br>R113-0023-O compulsory（adj.）強制的、必修的 |
| MOCK-017 | 是 | B optional |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R112-0085-X1 optional（adj.）非必要的<br>R111-0016-X1 optional（adj.）選修的、非必要的 |
| MOCK-017 | 是 | C voluntary |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-017 | 是 | D recommended |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-018 | 是 | A remain |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0073-O remain（vi./linking v.）留下、維持<br>R113-0073-X2 remain（vi.）剩下、尚待處理<br>R113-0073-O remain（vi./linking v.）留下、維持<br>R113-0073-X2 remain（vi.）剩下、尚待處理 |
| MOCK-018 | 是 | B escape | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0024-O escape（vi./vt.）逃離、逃避<br>R115-0024-X1 escape（n.）逃脫、出口、消遣；escape from prison；escape punishment；escape one's notice 未被察覺<br>R115-0024-X2 escape（vt.）未被察覺；escape one's notice<br>R115-0024-X3 escape（n.）暫時解脫、消遣 |
| MOCK-018 | 是 | C hesitate |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-018 | 是 | D surrender |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-019 | 是 | A impact | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0143-O impact（n.）撞擊<br>R111-0143-X1 impact（n.）影響<br>R111-0143-X2 impact（vt./vi.）影響；impact on<br>R115-0026-O impact（n.）影響、撞擊 |
| MOCK-019 | 是 | B origin |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-019 | 是 | C distribution |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0057-O distribution（n.）分配、分布<br>R113-0057-X2 distribution（n.）分布；age distribution<br>R113-0057-O distribution（n.）分配、分布<br>R113-0057-X2 distribution（n.）分布；age distribution |
| MOCK-019 | 是 | D composition |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-020 | 是 | A initially | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0013-O initially（adv.）起初：than initially expected<br>R115-0013-O initially（adv.）起初：than initially expected |
| MOCK-020 | 是 | B subsequently |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R114-0102-X1 subsequently（adv.）後來 |
| MOCK-020 | 是 | C eventually |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R111-0032-X1 eventually（adv.）最後 |
| MOCK-020 | 是 | D indefinitely |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-021 | 是 | A distant |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R113-0070-X1 distant（adj.）疏遠的 |
| MOCK-021 | 是 | B intimate | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0022-O intimate（adj.）親密的、私密的<br>R111-0022-X1 intimate（vt.）暗示(較正式)<br>R111-0022-X2 intimate（adj.）詳盡而深入的；intimate knowledge of<br>R111-0022-O intimate（adj.）親密的、私密的 |
| MOCK-021 | 是 | C casual |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0021-O casual（adj.）隨意的、非正式的<br>R114-0021-X1 casual（adj.）臨時的；casual worker<br>R114-0021-X2 casual（adj.）臨時的(工作)；casual employment<br>R114-0021-X3 casual（adj.）偶然的、不經意的 |
| MOCK-021 | 是 | D estranged |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-022 | 是 | A multiple | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R112-0048-O multiple（adj.）多重的<br>R112-0048-X1 multiple（n.）倍數<br>R114-0027-O multiple（adj.）多個的、多重的<br>R114-0027-X1 multiple（n.）倍數 |
| MOCK-022 | 是 | B oral |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-022 | 是 | C identical |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0025-O identical（adj.）完全相同的<br>R111-0025-O identical（adj.）完全相同的 |
| MOCK-022 | 是 | D optional |  | 英文字詞選項 | 缺少字義 ID | 字庫以衍生字形收錄在其他詞條（如 optional 收在 option），選項沒有記錄字義 ID | R112-0085-X1 optional（adj.）非必要的<br>R111-0016-X1 optional（adj.）選修的、非必要的 |
| MOCK-023 | 是 | A manipulation |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-023 | 是 | B classification |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-023 | 是 | C observation | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0036-O observation（n.）觀察<br>R113-0036-X1 observation（n.）評論<br>R113-0036-X2 observation（n.）評論、看法；make an observation<br>R113-0036-O observation（n.）觀察 |
| MOCK-023 | 是 | D simulation |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-024 | 是 | A remote | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0023-O remote（adj.）偏遠的<br>R114-0023-X1 remote（adj.）微乎其微的；n. 遙控器<br>R114-0023-X2 remote（adj.）微乎其微的；a remote possibility<br>R114-0023-X3 remote（adj.）遠距的；remote work |
| MOCK-024 | 是 | B urban |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-024 | 是 | C central |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-024 | 是 | D nearby |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-025 | 是 | A rough |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-025 | 是 | B porous |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-025 | 是 | C slippery | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0004-O slippery（adj.）滑的<br>R113-0004-X1 slippery（adj.）狡猾的、難以掌握的<br>R113-0004-O slippery（adj.）滑的<br>R113-0004-X1 slippery（adj.）狡猾的、難以掌握的 |
| MOCK-025 | 是 | D absorbent |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-026 | 是 | A promotion |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-026 | 是 | B vacancy | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0010-O vacancy（n.）職缺：a teaching vacancy<br>R115-0010-X1 vacancy（n.）空房、空缺、茫然；vacancies available；vacant adj. 空置的、空缺的<br>R115-0010-X2 vacancy（n.）空房<br>R115-0010-O vacancy（n.）職缺：a teaching vacancy |
| MOCK-026 | 是 | C transfer |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0040-O transfer（vt./vi.）轉移、轉乘<br>R111-0040-X1 transfer（n.）轉移；bank transfer<br>R111-0040-X2 transfer（vt.）轉讓(權利、所有權)<br>R111-0040-O transfer（vt./vi.）轉移、轉乘 |
| MOCK-026 | 是 | D dismissal |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-027 | 是 | A praised | ✓ | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | R114-0033-O praise（vt.）讚揚<br>R114-0033-X1 praise（n.）讚美<br>R114-0033-X2 praise（n.）讚揚；in praise of<br>R114-0033-O praise（vt.）讚揚 |
| MOCK-027 | 是 | B criticized |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-027 | 是 | C blamed |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-027 | 是 | D penalized |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-028 | 是 | A lack |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-028 | 是 | B underestimate |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-028 | 是 | C suppress |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0158-O suppress（vt.）抑制<br>R111-0158-X1 suppress（vt.）壓制、忍住<br>R111-0158-X2 suppress（vt.）禁止公開、查禁(資訊)<br>R111-0158-O suppress（vt.）抑制 |
| MOCK-028 | 是 | D possess | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0031-O possess（vt.）擁有<br>R114-0031-X2 possess（vt.）具有(特質、能力)<br>R114-0031-O possess（vt.）擁有<br>R114-0031-X2 possess（vt.）具有(特質、能力) |
| MOCK-029 | 是 | A remarkable | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0028-O remarkable（adj.）非凡的、顯著的<br>R111-0028-O remarkable（adj.）非凡的、顯著的 |
| MOCK-029 | 是 | B negligible |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-029 | 是 | C illusory |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-029 | 是 | D imperceptible |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-030 | 是 | A irregular |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-030 | 是 | B exceptional |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-030 | 是 | C urgent |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-030 | 是 | D routine | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0004-O routine（adj.）例行的、常規的<br>R115-0004-X1 routine（n.）常規、固定程序、表演套式；daily routine；routine check<br>R115-0004-X2 routine（n.）表演套式；a dance routine<br>R115-0004-O routine（adj.）例行的、常規的 |
| MOCK-031 | 是 | A siblings | ✓ | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | R112-0009-O sibling（n.）兄弟姊妹<br>R112-0009-O sibling（n.）兄弟姊妹 |
| MOCK-031 | 是 | B cousins |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-031 | 是 | C spouses |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-031 | 是 | D classmates |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-032 | 是 | A flexible |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-032 | 是 | B receptive |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-032 | 是 | C compliant |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-032 | 是 | D stubborn | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R114-0016-O stubborn（adj.）固執的<br>R114-0016-X1 stubborn（adj.）難以去除的<br>R114-0016-X2 stubborn（adj.）難以去除或解決的<br>R114-0016-O stubborn（adj.）固執的 |
| MOCK-033 | 是 | A undoubtedly | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R112-0037-O undoubtedly（adv.）無疑地<br>R112-0037-O undoubtedly（adv.）無疑地 |
| MOCK-033 | 是 | B tentatively |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-033 | 是 | C provisionally |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-033 | 是 | D hypothetically |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-034 | 是 | A shortage |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-034 | 是 | B surplus |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-034 | 是 | C variety | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0012-O variety（n.）多樣、種類<br>R111-0012-X1 variety（n.）綜藝；variety show<br>R111-0012-X2 variety（n.）品種；a variety of apple<br>R111-0012-O variety（n.）多樣、種類 |
| MOCK-034 | 是 | D uniformity |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-035 | 是 | A commute |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0171-O commute（vi.）通勤、往返<br>R113-0171-X1 commute（n.）通勤路程<br>R113-0171-X2 commute（vt.）減輕(刑罰)；commute a sentence<br>R113-0171-O commute（vi.）通勤、往返 |
| MOCK-035 | 是 | B march |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-035 | 是 | C rush |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R113-0007-O rush（vi./vt.）急衝、匆忙<br>R113-0007-X1 rush（n.）忙碌、急迫；rush hour<br>R113-0007-X2 rush（n.）繁忙時段；the morning rush<br>R113-0007-X3 rush（vt.）催促、使倉促完成 |
| MOCK-035 | 是 | D wander | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0023-O wander（vi.）漫遊、走神<br>R115-0023-X1 wander（vt.）漫遊某地(較少見)；wander around；one's mind wanders；wander off 走失<br>R115-0023-X2 wander（vi.）走神；one's mind wanders |
| MOCK-036 | 是 | A obscured |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-036 | 是 | B hidden |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-036 | 是 | C inaccessible |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-036 | 是 | D visible | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0026-O visible（adj.）看得見的<br>R111-0026-X2 visible（adj.）明顯的、可察覺的；visible improvement<br>R111-0026-O visible（adj.）看得見的<br>R111-0026-X2 visible（adj.）明顯的、可察覺的；visible improvement |
| MOCK-037 | 是 | A scratched |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-037 | 是 | B dented |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-037 | 是 | C shattered | ✓ | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | R115-0029-O shatter（vt.）粉碎、使破裂<br>R115-0029-X1 shatter（vi.）碎裂；shatter glass/hopes/illusions；be shattered 精疲力竭(英口語)<br>R115-0029-X2 shatter（vt.）粉碎(希望、信心) |
| MOCK-037 | 是 | D stained |  | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | R114-0117-X1 stain（vt./n.）弄髒、污漬 |
| MOCK-038 | 是 | A calmed |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-038 | 是 | B provoked | ✓ | 英文字詞選項 | 缺少字義 ID | 選項是字庫單字的變化形（詞形差異），選項沒有記錄字義 ID | R112-0025-O provoke（vt.）引起、激怒<br>R112-0025-X2 provoke（vt.）引發(反應、討論)<br>R112-0025-O provoke（vt.）引起、激怒<br>R112-0025-X2 provoke（vt.）引發(反應、討論) |
| MOCK-038 | 是 | C concealed |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-038 | 是 | D prevented |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-039 | 是 | A promising | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R111-0031-O promising（adj.）有希望的<br>R111-0031-O promising（adj.）有希望的 |
| MOCK-039 | 是 | B futile |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-039 | 是 | C unproductive |  | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0085-O unproductive（adj.）無生產力的、沒有成效的(E，21)<br>R115-0085-O unproductive（adj.）無生產力的、沒有成效的(E，21) |
| MOCK-039 | 是 | D hopeless |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-040 | 是 | A resource | ✓ | 英文字詞選項 | 缺少字義 ID | 字庫有此詞條，但選項沒有記錄字義 ID（對應缺漏） | R115-0025-O resource（n.）資源、手段<br>R115-0025-X1 resource（n.）財力、智謀；human resources；vt. 提供資源(英式)；resourceful adj. 足智多謀的<br>R115-0025-X2 resource（n.）財力、資源(常複數)<br>R115-0025-O resource（n.）資源、手段 |
| MOCK-040 | 是 | B hazard |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-040 | 是 | C obstacle |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |
| MOCK-040 | 是 | D waste |  | 英文字詞選項 | 缺少字義 ID | 111～115 學測字庫沒有收錄這個字 |  |

