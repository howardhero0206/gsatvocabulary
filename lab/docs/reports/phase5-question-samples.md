# Phase 5 各題型測驗樣本（供教師審查）

產生方式：`node lab/tools/quiz_samples.mjs 8 phase5`（讀取已提交的題庫檔，固定種子抽樣，可重現）。
題庫產生器：gsat-quiz-gen-1.0.0；字庫 SHA-256：`72f5b02a97fb731d…`（868 詞條、2616 字義）。

說明：

- ✔ 標示正確答案。選項順序在網站上每次出題都會重新隨機排列，這裡依抽樣種子排列。
- 自動產生題（`reviewStatus: auto`）立即可用；教師若發現問題，可在「教師題庫 → 審查」標記不通過，或把題號回報給開發者調整規則。
- 熟字僻義與學測模擬題目前全部 **待審（pending）**，通過審查前不會出現在學生測驗中。
- 所有題目都是練習題，不是學測原題；「學測模擬題」是另行撰寫的 AI 草稿，需要 Howard 逐題審查。

## 題型與題數

| 題型 | key | 題數 | 可用 | 待審 |
|---|---|---:|---:|---:|
| 英翻中四選一 | `meaning-choice` | 1630 | 1630 | 0 |
| 中翻英四選一 | `word-choice` | 1618 | 1618 | 0 |
| 英文拼字 | `spelling` | 1052 | 1052 | 0 |
| 英文例句克漏字 | `cloze-choice` | 1995 | 1995 | 0 |
| 英文例句填空 | `cloze-typing` | 2445 | 2445 | 0 |
| 聽音辨義 | `listening` | 1623 | 1623 | 0 |
| 聽音拼字 | `listen-spell` | 1409 | 1409 | 0 |
| 詞性辨識 | `pos-choice` | 2001 | 2001 | 0 |
| 多義字辨識 | `polysemy` | 318 | 318 | 0 |
| 熟字僻義測驗 | `rare-sense` | 140 | 0 | 140 |
| 英文與中文配對 | `matching` | 1629 | 1629 | 0 |
| 搭配詞及介系詞測驗 | `preposition` | 163 | 163 | 0 |
| 學測詞彙模擬 | `gsat-mock` | 40 | 0 | 40 |

## 英翻中四選一（`meaning-choice`，1630 題，樣本 8 題）

看英文字詞選中文字義。誘答取自同詞性、字義不重疊的其他字詞；同一個字的其他字義不會當誘答。

**樣本 1**　`meaning-choice:R113-0040-O`

- 測驗字義：**consequently**　adv. 因此　（113 學測・原題義，`R113-0040-O`）
- 題幹：consequently
- 選項：
  - A. 因此　✔
  - B. 相當
  - C. 含糊地
  - D. 非常(口語)
- 解析：consequently（adv.）在本題的字義是「因此」。其他選項依序是 ambiguously（adv.）、pretty（adv.）、mighty（adv.） 的字義。

**樣本 2**　`meaning-choice:R115-0180-X2`

- 測驗字義：**reference**　n. 推薦人、推薦信　（115 學測・補充 1，`R115-0180-X2`）
- 題幹：**reference**　（提示例句：The company asked for a reference from someone who could describe her experience and ability to work with others.）
- 選項：
  - A. 推薦人、推薦信　✔
  - B. 護身符、小飾物
  - C. 相對應的人事物
  - D. 排水管、排水孔
- 解析：reference（n.）在本題的字義是「推薦人、推薦信」。其他選項依序是 counterpart（n.）、charm（n.）、drain（n.） 的字義。
- 翻譯：這家公司要求她提供一位推薦人，能說明她的經歷以及與人共事的能力。

**樣本 3**　`meaning-choice:R114-0146-X1`

- 測驗字義：**draw**　draw vt. 吸引、畫　（114 學測・延伸義，`R114-0146-X1`）
- 題幹：**draw**　（提示例句：The event drew a large crowd because several famous musicians agreed to perform in the park for free.）
- 選項：
  - A. 成功應對
  - B. 撥打電話
  - C. 分層放置
  - D. 吸引、畫　✔
- 解析：draw（vt.）在本題的字義是「吸引、畫」。其他選項依序是 dial（vt.）、navigate（vt.）、layer（vt.） 的字義。
- 翻譯：這場活動吸引了大批群眾，因為好幾位知名音樂家答應在公園免費演出。

**樣本 4**　`meaning-choice:R112-0051-O`

- 測驗字義：**give way to**　phr. 讓路、被…取代　（112 學測・原題義，`R112-0051-O`）
- 題幹：**give way to**　（提示例句：Old buildings gave way to new apartments as more families moved into the area and needed affordable housing.）
- 選項：
  - A. 組成、編造
  - B. 注定會…、命中注定
  - C. 使遭受、承受
  - D. 讓路、被…取代　✔
- 解析：give way to（phr.）在本題的字義是「讓路、被…取代」。其他選項依序是 make up（）、meant to be（phr.）、subject to（phr.） 的字義。
- 翻譯：隨著更多家庭遷入、需要負擔得起的住宅，老建築讓位給了新公寓。

**樣本 5**　`meaning-choice:R113-0115-O`

- 測驗字義：**serve**　vi. 發揮功能　（113 學測・原題義，`R113-0115-O`）
- 題幹：**serve**　（提示例句：The phone serves to connect family members who want to express their thoughts to relatives they have lost over time.）
- 選項：
  - A. 撥打電話
  - B. 奪去生命
  - C. 發揮功能　✔
  - D. 遵守、慶祝
- 解析：serve（vi.）在本題的字義是「發揮功能」。其他選項依序是 observe（vt.）、dial（vt.）、claim（vt.） 的字義。
- 翻譯：這支電話的作用是連結那些想對已故親人傾訴心聲的家屬。

**樣本 6**　`meaning-choice:R113-0036-O`

- 測驗字義：**observation**　n. 觀察　（113 學測・原題義，`R113-0036-O`）
- 題幹：**observation**　（提示例句：Careful observation is essential to science because researchers must collect reliable information before they can draw any useful conclusions.）
- 選項：
  - A. 路線
  - B. 觀察　✔
  - C. 倍數
  - D. 保育
- 解析：observation（n.）在本題的字義是「觀察」。其他選項依序是 conservation（n.）、multiple（n.）、route（n.） 的字義。
- 翻譯：仔細觀察對科學至關重要，因為研究人員必須先蒐集可靠的資訊，才能得出有用的結論。

**樣本 7**　`meaning-choice:R111-0102-O`

- 測驗字義：**edge**　n. 邊緣　（111 學測・原題義，`R111-0102-O`）
- 題幹：**edge**　（提示例句：The windows have rounded edges to prevent stress from building up in particular areas when the plane flies high.）
- 選項：
  - A. 相似
  - B. 罷工
  - C. 潛力
  - D. 邊緣　✔
- 解析：edge（n.）在本題的字義是「邊緣」。其他選項依序是 potential（n.）、strike（n.）、resemblance（n.） 的字義。
- 翻譯：這些窗戶有圓弧的邊緣，防止飛機在高空飛行時壓力集中在特定區域。

**樣本 8**　`meaning-choice:R112-0029-X1`

- 測驗字義：**crippling**　crippling adj. 造成嚴重損害的　（112 學測・延伸義，`R112-0029-X1`）
- 題幹：**crippling**　（提示例句：They faced crippling debts after borrowing far too much money to expand their family business during a difficult year.）
- 選項：
  - A. 基本的、初步的
  - B. 造成嚴重損害的　✔
  - C. 濃密的、稠密的
  - D. 脆弱的、棘手的
- 解析：crippling（adj.）在本題的字義是「造成嚴重損害的」。其他選項依序是 dense（adj.）、elementary（adj.）、delicate（adj.） 的字義。
- 翻譯：他們在艱困的一年裡為了擴張家族事業借了太多錢，之後便背上沉重得難以負荷的債務。

## 中翻英四選一（`word-choice`，1618 題，樣本 8 題）

看中文字義選英文字詞。誘答同詞性，並優先選字形相近的字。

**樣本 1**　`word-choice:R114-0059-X1`

- 測驗字義：**further**　vt. 促進　（114 學測・延伸義，`R114-0059-X1`）
- 題幹：vt. 促進
- 選項：
  - A. justify
  - B. reserve
  - C. further　✔
  - D. dismiss
- 解析：「促進」（vt.）對應的英文是 further。其他選項：reserve（vt. 預訂）、dismiss（vt. 解僱、駁回）、justify（vt. 證明合理）。

**樣本 2**　`word-choice:R114-0081-O`

- 測驗字義：**reference**　n. 記載、提及　（114 學測・原題義，`R114-0081-O`）
- 題幹：n. 記載、提及
- 選項：
  - A. reference　✔
  - B. anonymity
  - C. intricacy
  - D. absorption
- 解析：「記載、提及」（n.）對應的英文是 reference。其他選項：intricacy（n. 複雜性）、absorption（n. 吸收）、anonymity（n. 匿名）。

**樣本 3**　`word-choice:R112-0079-O`

- 測驗字義：**transferred from**　phr. 從…轉移　（112 學測・原題義，`R112-0079-O`）
- 題幹：phr. 從…轉移
- 選項：
  - A. sibling rivalry
  - B. sensitivity to
  - C. school district
  - D. transferred from　✔
- 解析：「從…轉移」（phr.）對應的英文是 transferred from。其他選項：sibling rivalry（ 手足競爭）、school district（ 學區）、sensitivity to（n. 體察、顧及(感受)）。

**樣本 4**　`word-choice:R113-0100-X1`

- 測驗字義：**observe**　vt. 遵守、慶祝　（113 學測・延伸義，`R113-0100-X1`）
- 題幹：vt. 遵守、慶祝
- 選項：
  - A. squeeze
  - B. observe　✔
  - C. reserve
  - D. disrupt
- 解析：「遵守、慶祝」（vt.）對應的英文是 observe。其他選項：reserve（vt. 預訂）、squeeze（vi./vt. 擠進）、disrupt（vt. 打亂、中斷）。

**樣本 5**　`word-choice:R111-0120-O`

- 測驗字義：**present**　n. 現在　（111 學測・原題義，`R111-0120-O`）
- 題幹：n. 現在
- 選項：
  - A. present　✔
  - B. process
  - C. document
  - D. therapy
- 解析：「現在」（n.）對應的英文是 present。其他選項：therapy（n. 治療）、process（n. 過程）、document（n. 文件）。

**樣本 6**　`word-choice:R111-0168-X1`

- 測驗字義：**commit**　commit vt. 犯罪、承諾　（111 學測・延伸義，`R111-0168-X1`）
- 題幹：vt. 犯罪、承諾
- 選項：
  - A. commit　✔
  - B. eschew
  - C. combat
  - D. foster
- 解析：「犯罪、承諾」（vt.）對應的英文是 commit。其他選項：combat（vt. 對抗、防止）、foster（vt. 培養、促進）、eschew（vt. 避開、不採用）。

**樣本 7**　`word-choice:R114-0139-X1`

- 測驗字義：**drop**　n. 滴、下降　（114 學測・延伸義，`R114-0139-X1`）
- 題幹：n. 滴、下降
- 選項：
  - A. drop　✔
  - B. crew
  - C. term
  - D. wrap
- 解析：「滴、下降」（n.）對應的英文是 drop。其他選項：wrap（n. 捲餅）、crew（n. 全體船員）、term（n. 術語、詞語）。

**樣本 8**　`word-choice:R113-0032-X1`

- 測驗字義：**confirm**　vt. 確認預約　（113 學測・延伸義，`R113-0032-X1`）
- 題幹：vt. 確認預約
- 選項：
  - A. confirm　✔
  - B. venture
  - C. possess
  - D. stretch
- 解析：「確認預約」（vt.）對應的英文是 confirm。其他選項：stretch（vt. 拉長、伸展）、venture（vt./vi. 冒險、敢於）、possess（vt. 擁有）。

## 英文拼字（`spelling`，1052 題，樣本 8 題）

看中文字義與詞性拼出英文（顯示首字母與字母數）。只接受字庫拼法與經確認的英美拼法。

**樣本 1**　`spelling:R114-0036-X2`

- 測驗字義：**credit**　n. 學分　（114 學測・補充 1，`R114-0036-X2`）
- 題幹：n. 學分
- 提示：首字母 c、6 個字母
- 正確答案：credit
- 解析：「學分」（n.）的英文拼法是 credit（6 個字母）。

**樣本 2**　`spelling:R111-0148-O`

- 測驗字義：**lurk**　vi. 潛伏　（111 學測・原題義，`R111-0148-O`）
- 題幹：vi. 潛伏
- 提示：首字母 l、4 個字母
- 正確答案：lurk
- 解析：「潛伏」（vi.）的英文拼法是 lurk（4 個字母）。

**樣本 3**　`spelling:R112-0125-O`

- 測驗字義：**evoke**　vt. 喚起、引起　（112 學測・原題義，`R112-0125-O`）
- 題幹：vt. 喚起、引起
- 提示：首字母 e、5 個字母
- 正確答案：evoke
- 解析：「喚起、引起」（vt.）的英文拼法是 evoke（5 個字母）。

**樣本 4**　`spelling:R114-0162-X2`

- 測驗字義：**arise**　vi. 起身(正式)　（114 學測・補充 1，`R114-0162-X2`）
- 題幹：vi. 起身(正式)
- 提示：首字母 a、5 個字母
- 正確答案：arise
- 解析：「起身(正式)」（vi.）的英文拼法是 arise（5 個字母）。

**樣本 5**　`spelling:R115-0207-X2`

- 測驗字義：**exhibit**　vt. 表現(症狀、特質)　（115 學測・補充 1，`R115-0207-X2`）
- 題幹：vt. 表現(症狀、特質)
- 提示：首字母 e、7 個字母
- 正確答案：exhibit
- 解析：「表現(症狀、特質)」（vt.）的英文拼法是 exhibit（7 個字母）。

**樣本 6**　`spelling:R114-0005-X3`

- 測驗字義：**produce**　vt. 製作(電影、音樂等)　（114 學測・補充 2，`R114-0005-X3`）
- 題幹：vt. 製作(電影、音樂等)
- 提示：首字母 p、7 個字母
- 正確答案：produce
- 解析：「製作(電影、音樂等)」（vt.）的英文拼法是 produce（7 個字母）。

**樣本 7**　`spelling:R112-0141-O`

- 測驗字義：**feature**　vi. 佔重要地位　（112 學測・原題義，`R112-0141-O`）
- 題幹：vi. 佔重要地位
- 提示：首字母 f、7 個字母
- 正確答案：feature
- 解析：「佔重要地位」（vi.）的英文拼法是 feature（7 個字母）。

**樣本 8**　`spelling:R113-0122-X1`

- 測驗字義：**render**　vt. 提供、呈現　（113 學測・延伸義，`R113-0122-X1`）
- 題幹：vt. 提供、呈現
- 提示：首字母 r、6 個字母
- 正確答案：render
- 解析：「提供、呈現」（vt.）的英文拼法是 render（6 個字母）。

## 英文例句克漏字（`cloze-choice`，1995 題，樣本 8 題）

字庫例句挖空，四個選項是同詞性、同詞形變化的字。例句原文不改寫。

**樣本 1**　`cloze-choice:R111-0053-O`

- 測驗字義：**trend**　n. 趨勢　（111 學測・原題義，`R111-0053-O`）
- 題幹：The report identifies several new _____ in the way young people shop for clothes and communicate with their friends.
- 選項：
  - A. trends　✔
  - B. trials
  - C. stays
  - D. elbows
- 解析：空格需要名詞（n.）的複數；答案 trends 是 trend「趨勢」的複數。四個選項都是名詞的複數，需依上下文與中文翻譯判斷字義。
- 翻譯：這份報告指出年輕人購買衣服與和朋友聯繫的方式出現了好幾項新趨勢。

**樣本 2**　`cloze-choice:R111-0167-X2`

- 測驗字義：**discipline**　vt. 自我約束；discipline oneself　（111 學測・補充 1，`R111-0167-X2`）
- 題幹：She _____ herself to study for an hour every evening instead of spending all her free time online.
- 選項：
  - A. anticipated
  - B. accelerated
  - C. disciplined　✔
  - D. regenerated
- 解析：空格需要動詞（vt.）的過去式／過去分詞；答案 disciplined 是 discipline「自我約束」的過去式／過去分詞。四個選項都是動詞的過去式／過去分詞，需依上下文與中文翻譯判斷字義。
- 翻譯：她約束自己每晚念一小時的書，而不是把空閒時間全花在網路上。

**樣本 3**　`cloze-choice:R113-0177-X1`

- 測驗字義：**adapt**　vt. 改編　（113 學測・延伸義，`R113-0177-X1`）
- 題幹：The novel was _____ into a film that introduced the characters and their story to a much wider international audience.
- 選項：
  - A. brushed
  - B. plotted
  - C. branded
  - D. adapted　✔
- 解析：空格需要動詞（vt.）的過去式／過去分詞；答案 adapted 是 adapt「改編」的過去式／過去分詞。四個選項都是動詞的過去式／過去分詞，需依上下文與中文翻譯判斷字義。
- 翻譯：這部小說被改編成電影，把書中角色與故事介紹給更廣大的國際觀眾。

**樣本 4**　`cloze-choice:R112-0161-X2`

- 測驗字義：**boom**　n. 景氣繁榮；an economic boom　（112 學測・補充 1，`R112-0161-X2`）
- 題幹：The town experienced an economic _____ after several companies moved their offices there and created hundreds of new jobs.
- 選項：
  - A. boom　✔
  - B. form
  - C. chat
  - D. toss
- 解析：空格需要名詞（n.）的單數；答案 boom 是 boom「景氣繁榮」的單數。四個選項都是名詞的單數，需依上下文與中文翻譯判斷字義。
- 翻譯：好幾家公司把辦公室遷到這裡、創造了數百個工作機會之後，這個小鎮經歷了一波經濟繁榮。

**樣本 5**　`cloze-choice:R114-0036-X3`

- 測驗字義：**credit**　vt. 將…歸功於；credit A with B　（114 學測・補充 2，`R114-0036-X3`）
- 題幹：The coach _____ the players with the team's improvement because they had worked hard throughout the entire season.
- 選項：
  - A. recalled
  - B. produced
  - C. credited　✔
  - D. promised
- 解析：空格需要動詞（vt.）的過去式／過去分詞；答案 credited 是 credit「將…歸功於」的過去式／過去分詞。四個選項都是動詞的過去式／過去分詞，需依上下文與中文翻譯判斷字義。
- 翻譯：這位教練把球隊的進步歸功於球員，因為他們整季都很努力。

**樣本 6**　`cloze-choice:R112-0153-X3`

- 測驗字義：**initiative**　n. 新措施、倡議　（112 學測・補充 2，`R112-0153-X3`）
- 題幹：The school introduced an _____ to encourage students to bring reusable water bottles instead of buying drinks in plastic containers.
- 選項：
  - A. influence
  - B. advantage
  - C. instructor
  - D. initiative　✔
- 解析：空格需要名詞（n.）的單數；答案 initiative 是 initiative「新措施、倡議」的單數。四個選項都是名詞的單數，需依上下文與中文翻譯判斷字義。
- 翻譯：學校推出一項新措施，鼓勵學生自備可重複使用的水壺，而不是買塑膠瓶裝飲料。

**樣本 7**　`cloze-choice:R115-0144-X2`

- 測驗字義：**engage**　engage vt. 吸引(注意力)；engage one's attention　（115 學測・補充 1，`R115-0144-X2`）
- 題幹：The teacher used a short video to _____ the students' attention before introducing the main topic of the lesson.
- 選項：
  - A. engage　✔
  - B. tumble
  - C. disturb
  - D. polish
- 解析：空格需要動詞（vt.）的原形；答案 engage 是 engage「吸引(注意力)」的原形。四個選項都是動詞的原形，需依上下文與中文翻譯判斷字義。
- 翻譯：老師用一支短片吸引學生的注意力，再介紹這堂課的主題。

**樣本 8**　`cloze-choice:R115-0149-X1`

- 測驗字義：**perceive**　vt. 察覺、理解；perceive A as B；perception n.　（115 學測・延伸義，`R115-0149-X1`）
- 題幹：She _____ a slight change in his tone when she asked whether he was satisfied with their project’s results.
- 選項：
  - A. perceived　✔
  - B. disturbed
  - C. condemned
  - D. delivered
- 解析：空格需要動詞（vt.）的過去式／過去分詞；答案 perceived 是 perceive「察覺、理解」的過去式／過去分詞。四個選項都是動詞的過去式／過去分詞，需依上下文與中文翻譯判斷字義。
- 翻譯：當她問他對這個專案的成果滿不滿意時，她察覺到他的語氣有一點細微的變化。

## 英文例句填空（`cloze-typing`，2445 題，樣本 8 題）

字庫例句挖空後輸入答案（顯示首字母與字母數）；需要時態、單複數等詞形正確。

**樣本 1**　`cloze-typing:R112-0018-X1`

- 測驗字義：**generous**　generous adj. 慷慨的、充足的　（112 學測・延伸義，`R112-0018-X1`）
- 題幹：They served _____ portions of food to everyone who had helped prepare the event earlier that day.
- 提示：首字母 g、8 個字母
- 正確答案：generous
- 解析：空格答案是 generous（generous「慷慨的、充足的」）。
- 翻譯：他們為當天稍早幫忙籌備活動的每個人都準備了份量十足的餐點。

**樣本 2**　`cloze-typing:R115-0211-X1`

- 測驗字義：**green**　adj. 綠色的、未成熟的、缺乏經驗的；n. 綠色、蔬菜(複數)；green energy　（115 學測・延伸義，`R115-0211-X1`）
- 題幹：The new employee is still a little _____, so we should guide her before asking her to manage the project.
- 提示：首字母 g、5 個字母
- 正確答案：green
- 解析：空格答案是 green（green「綠色的、未成熟的、缺乏經驗的」）。
- 翻譯：這位新進員工還有點生嫩，所以我們應該先帶她，再把專案交給她負責。

**樣本 3**　`cloze-typing:R115-0021-O`

- 測驗字義：**dread**　vt. 害怕、畏懼：dread the thought of　（115 學測・原題義，`R115-0021-O`）
- 題幹：He _____ speaking in public because he worries that he might forget what he has prepared to say.
- 提示：首字母 d、6 個字母
- 正確答案：dreads
- 解析：空格答案是 dreads（dread「害怕、畏懼」的第三人稱單數）。
- 翻譯：他很怕在公開場合說話，因為他擔心自己可能會忘記準備好要講的內容。

**樣本 4**　`cloze-typing:R114-0104-O`

- 測驗字義：**scope**　n. 範圍　（114 學測・原題義，`R114-0104-O`）
- 題幹：The method broadened the _____ of discussion by encouraging participants to share ideas their original groups had not considered.
- 提示：首字母 s、5 個字母
- 正確答案：scope
- 解析：空格答案是 scope（scope「範圍」）。
- 翻譯：這個方法鼓勵與會者分享原本小組沒有想到的看法，因而拓寬了討論的範圍。

**樣本 5**　`cloze-typing:R112-0154-X1`

- 測驗字義：**precautionary**　precautionary adj. 預防性的　（112 學測・延伸義，`R112-0154-X1`）
- 題幹：They closed the road as a _____ measure after several rocks fell from the hillside during heavy rain.
- 提示：首字母 p、13 個字母
- 正確答案：precautionary
- 解析：空格答案是 precautionary（precautionary「預防性的」）。
- 翻譯：大雨期間山坡落下好幾塊石頭之後，他們把道路封閉作為預防措施。

**樣本 6**　`cloze-typing:R112-0152-O`

- 測驗字義：**linger**　vi. 逗留　（112 學測・原題義，`R112-0152-O`）
- 題幹：The herd _____ near the trench after noticing that one of the young elephants had fallen into the deep ditch.
- 提示：首字母 l、8 個字母
- 正確答案：lingered
- 解析：空格答案是 lingered（linger「逗留」的過去式／過去分詞）。
- 翻譯：象群注意到一頭小象掉進深溝之後，便在溝邊徘徊不去。

**樣本 7**　`cloze-typing:R115-0185-O`

- 測驗字義：**retreat**　vi. 後退、撤退　（115 學測・原題義，`R115-0185-O`）
- 題幹：The hikers decided to _____ to a nearby shelter when the weather became too dangerous to continue.
- 提示：首字母 r、7 個字母
- 正確答案：retreat
- 解析：空格答案是 retreat（retreat「後退、撤退」）。
- 翻譯：當天候危險到無法繼續前進時，這些登山客決定撤退到附近一處山屋。

**樣本 8**　`cloze-typing:R114-0055-X1`

- 測驗字義：**rise**　rise n./vi. 上升　（114 學測・延伸義，`R114-0055-X1`）
- 題幹：There was a sudden _____ in prices after the storm destroyed crops and reduced the food available in markets.
- 提示：首字母 r、4 個字母
- 正確答案：rise
- 解析：空格答案是 rise（rise「上升」）。
- 翻譯：暴風雨摧毀作物、減少市場上的食物供應之後，物價突然上漲。

## 聽音辨義（`listening`，1623 題，樣本 8 題）

聽英文發音選中文字義（需要裝置有英文語音）。

**樣本 1**　`listening:R112-0081-O`

- 測驗字義：**absorption**　n. 吸收　（112 學測・原題義，`R112-0081-O`）
- 播放發音：absorption（作答時看不到文字）
- 選項：
  - A. 吸收　✔
  - B. 禮物
  - C. 喜好
  - D. 興起
- 解析：absorption（n.）在本題的字義是「吸收」。其他選項依序是 rise（n.）、taste（n.）、present（n.） 的字義。

**樣本 2**　`listening:R113-0004-O`

- 測驗字義：**slippery**　adj. 滑的　（113 學測・原題義，`R113-0004-O`）
- 播放發音：slippery（作答時看不到文字）
- 選項：
  - A. 滑的　✔
  - B. 恰當的
  - C. 強大的
  - D. 過度的
- 解析：slippery（adj.）在本題的字義是「滑的」。其他選項依序是 excessive（adj.）、apt（adj.）、mighty（adj.） 的字義。

**樣本 3**　`listening:R113-0149-O`

- 測驗字義：**splendor**　n. 壯麗　（113 學測・原題義，`R113-0149-O`）
- 播放發音：splendor（作答時看不到文字）
- 選項：
  - A. 審判
  - B. 壯麗　✔
  - C. 把手
  - D. 撞擊
- 解析：splendor（n.）在本題的字義是「壯麗」。其他選項依序是 impact（n.）、handle（n.）、trial（n.） 的字義。

**樣本 4**　`listening:R115-0112-O`

- 測驗字義：**duration**　n. 持續時間　（115 學測・原題義，`R115-0112-O`）
- 播放發音：duration（作答時看不到文字）
- 選項：
  - A. 正當理由
  - B. 電視廣告
  - C. 刺眼的光
  - D. 持續時間　✔
- 解析：duration（n.）在本題的字義是「持續時間」。其他選項依序是 commercial（n.）、justification（n.）、glare（n.） 的字義。

**樣本 5**　`listening:R115-0037-X2`

- 測驗字義：**swift**　n. 雨燕(鳥類)　（115 學測・補充 1，`R115-0037-X2`）
- 播放發音：swift（作答時看不到文字）
- 選項：
  - A. 交集(不同領域相交處)
  - B. 吊帶(支撐受傷手臂)
  - C. 眼鏡(複數，較正式)
  - D. 雨燕(鳥類)　✔
- 解析：swift（n.）在本題的字義是「雨燕(鳥類)」。其他選項依序是 intersection（n.）、spectacle（n.）、sling（n.） 的字義。

**樣本 6**　`listening:R112-0102-X1`

- 測驗字義：**transmit**　transmit vt. 傳輸　（112 學測・延伸義，`R112-0102-X1`）
- 播放發音：transmit（作答時看不到文字）
- 選項：
  - A. 評分
  - B. 增援
  - C. 傳輸　✔
  - D. 後悔
- 解析：transmit（vt.）在本題的字義是「傳輸」。其他選項依序是 regret（vt.）、reinforce（vt.）、grade（vt.） 的字義。

**樣本 7**　`listening:R113-0112-X1`

- 測驗字義：**wield influence**　wield influence 發揮影響力　（113 學測・延伸義，`R113-0112-X1`）
- 播放發音：wield influence（作答時看不到文字）
- 選項：
  - A. 發揮影響力　✔
  - B. 超越、改進
  - C. 克服、康復
  - D. 產生、提出
- 解析：wield influence（片語）在本題的字義是「發揮影響力」。其他選項依序是 get over（phr.）、improve on（）、bring forth（phr.） 的字義。

**樣本 8**　`listening:R111-0004-O`

- 測驗字義：**stretch**　vt. 拉長、伸展　（111 學測・原題義，`R111-0004-O`）
- 播放發音：stretch（作答時看不到文字）
- 選項：
  - A. 緩和；主持
  - B. 包含、遏制
  - C. 拉長、伸展　✔
  - D. 譴責、判刑
- 解析：stretch（vt.）在本題的字義是「拉長、伸展」。其他選項依序是 condemn（vt.）、contain（vt.）、moderate（vt.） 的字義。

## 聽音拼字（`listen-spell`，1409 題，樣本 8 題）

聽英文發音拼出單字（顯示中文字義與詞性作為提示）。

**樣本 1**　`listen-spell:R114-0095-X1`

- 測驗字義：**pour**　vt. 倒、傾注　（114 學測・延伸義，`R114-0095-X1`）
- 播放發音：pour（作答時看不到文字）
- 題幹：vt. 倒、傾注
- 正確答案：pour
- 解析：「倒、傾注」（vt.）的英文拼法是 pour（4 個字母）。

**樣本 2**　`listen-spell:R112-0017-O`

- 測驗字義：**liability**　n. 責任、負債　（112 學測・原題義，`R112-0017-O`）
- 播放發音：liability（作答時看不到文字）
- 題幹：n. 責任、負債
- 正確答案：liability
- 解析：「責任、負債」（n.）的英文拼法是 liability（9 個字母）。

**樣本 3**　`listen-spell:R114-0061-X2`

- 測驗字義：**crash**　vi.(電腦、系統)當機　（114 學測・補充 1，`R114-0061-X2`）
- 播放發音：crash（作答時看不到文字）
- 題幹：vi. (電腦、系統)當機
- 正確答案：crash
- 解析：「(電腦、系統)當機」（vi.）的英文拼法是 crash（5 個字母）。

**樣本 4**　`listen-spell:R112-0130-X1`

- 測驗字義：**inherit**　vt. 繼承財產　（112 學測・延伸義，`R112-0130-X1`）
- 播放發音：inherit（作答時看不到文字）
- 題幹：vt. 繼承財產
- 正確答案：inherit
- 解析：「繼承財產」（vt.）的英文拼法是 inherit（7 個字母）。

**樣本 5**　`listen-spell:R112-0160-X3`

- 測驗字義：**post**　vt. 張貼、發布　（112 學測・補充 2，`R112-0160-X3`）
- 播放發音：post（作答時看不到文字）
- 題幹：vt. 張貼、發布
- 正確答案：post
- 解析：「張貼、發布」（vt.）的英文拼法是 post（4 個字母）。

**樣本 6**　`listen-spell:R115-0062-O`

- 測驗字義：**compensate**　vt./vi. 補償、彌補　（115 學測・原題義，`R115-0062-O`）
- 播放發音：compensate（作答時看不到文字）
- 題幹：vt./vi. 補償、彌補
- 正確答案：compensate
- 解析：「補償、彌補」（vt./vi.）的英文拼法是 compensate（10 個字母）。

**樣本 7**　`listen-spell:R112-0132-X1`

- 測驗字義：**run**　run vt. 經營　（112 學測・延伸義，`R112-0132-X1`）
- 播放發音：run（作答時看不到文字）
- 題幹：vt. 經營
- 正確答案：run
- 解析：「經營」（vt.）的英文拼法是 run（3 個字母）。

**樣本 8**　`listen-spell:R111-0081-O`

- 測驗字義：**possible**　adj. 可能的、可行的　（111 學測・原題義，`R111-0081-O`）
- 播放發音：possible（作答時看不到文字）
- 題幹：adj. 可能的、可行的
- 正確答案：possible
- 解析：「可能的、可行的」（adj.）的英文拼法是 possible（8 個字母）。

## 詞性辨識（`pos-choice`，2001 題，樣本 8 題）

判斷例句中標示字詞的詞性。只出字庫標示單一詞性、且該字在例句中用法明確的題目。

**樣本 1**　`pos-choice:R112-0097-X2`

- 測驗字義：**sway**　n. 影響力、支配力；hold sway　（112 學測・補充 1，`R112-0097-X2`）
- 題幹：Traditional beliefs still hold sway in the village, although younger residents are increasingly open to ideas from other places.
- 標示的字：sway
- 選項：
  - A. 形容詞（adj.）
  - B. 名詞（n.）　✔
  - C. 動詞（v.）
  - D. 副詞（adv.）
- 解析：例句中的 sway 是名詞（字庫標示 n.），字義為「影響力、支配力」。sway 在字庫中有多種詞性：vt、vi、n。
- 翻譯：傳統信念在這個村子裡仍有支配力，不過年輕居民對外來的想法越來越開放。

**樣本 2**　`pos-choice:R113-0078-O`

- 測驗字義：**change**　vt./vi. 改變　（113 學測・原題義，`R113-0078-O`）
- 題幹：Technology changed daily life by allowing people to receive information and communicate with others almost instantly.
- 標示的字：changed
- 選項：
  - A. 形容詞（adj.）
  - B. 副詞（adv.）
  - C. 動詞（v.）　✔
  - D. 名詞（n.）
- 解析：例句中的 changed 是動詞（字庫標示 vt./vi.），字義為「改變」。change 在字庫中有多種詞性：vt、vi、n。
- 翻譯：科技讓人們幾乎能即時接收資訊、與他人聯絡，因而改變了日常生活。

**樣本 3**　`pos-choice:R115-0023-X2`

- 測驗字義：**wander**　vi. 走神；one's mind wanders　（115 學測・補充 1，`R115-0023-X2`）
- 題幹：My mind tends to wander during long lectures when I have not had enough sleep the night before.
- 標示的字：wander
- 選項：
  - A. 副詞（adv.）
  - B. 動詞（v.）　✔
  - C. 形容詞（adj.）
  - D. 名詞（n.）
- 解析：例句中的 wander 是動詞（字庫標示 vi.），字義為「走神」。
- 翻譯：前一晚睡不夠時，我在長時間的講課中容易走神。

**樣本 4**　`pos-choice:R113-0022-X2`

- 測驗字義：**realistic**　adj. 寫實的；a realistic painting　（113 學測・補充 1，`R113-0022-X2`）
- 題幹：The artist created a realistic painting of the village using photographs that she had taken during her summer holiday.
- 標示的字：realistic
- 選項：
  - A. 名詞（n.）
  - B. 動詞（v.）
  - C. 形容詞（adj.）　✔
  - D. 副詞（adv.）
- 解析：例句中的 realistic 是形容詞（字庫標示 adj.），字義為「寫實的」。
- 翻譯：這位畫家用她暑假拍的照片，畫出了一幅寫實的村莊風景畫。

**樣本 5**　`pos-choice:R113-0155-O`

- 測驗字義：**fire**　vt. 激發　（113 學測・原題義，`R113-0155-O`）
- 題幹：The images fired the imagination of lawmakers and encouraged them to protect the area for the benefit of future generations.
- 標示的字：fired
- 選項：
  - A. 動詞（v.）　✔
  - B. 副詞（adv.）
  - C. 形容詞（adj.）
  - D. 名詞（n.）
- 解析：例句中的 fired 是動詞（字庫標示 vt.），字義為「激發」。
- 翻譯：這些影像點燃了立法者的想像力，促使他們為後代子孫保護這個地區。

**樣本 6**　`pos-choice:R113-0038-O`

- 測驗字義：**randomly**　adv. 隨機地　（113 學測・原題義，`R113-0038-O`）
- 題幹：Students were randomly assigned to groups so that they could not simply choose to work with their closest friends.
- 標示的字：randomly
- 選項：
  - A. 副詞（adv.）　✔
  - B. 動詞（v.）
  - C. 形容詞（adj.）
  - D. 名詞（n.）
- 解析：例句中的 randomly 是副詞（字庫標示 adv.），字義為「隨機地」。
- 翻譯：學生被隨機分組，這樣他們就不能單純選擇和最要好的朋友一起。

**樣本 7**　`pos-choice:R115-0037-O`

- 測驗字義：**swift**　adj. 迅速的　（115 學測・原題義，`R115-0037-O`）
- 題幹：We received a swift response from the company after reporting a serious problem with one of its products.
- 標示的字：swift
- 選項：
  - A. 形容詞（adj.）　✔
  - B. 名詞（n.）
  - C. 副詞（adv.）
  - D. 動詞（v.）
- 解析：例句中的 swift 是形容詞（字庫標示 adj.），字義為「迅速的」。swift 在字庫中有多種詞性：adj、n。
- 翻譯：我們通報該公司某項產品有嚴重問題之後，很快就收到了他們的回覆。

**樣本 8**　`pos-choice:R113-0011-X3`

- 測驗字義：**bound**　vi. 跳躍、蹦跳　（113 學測・補充 2，`R113-0011-X3`）
- 題幹：The dog bounded across the grass when it saw its owner returning from work with a bag of groceries.
- 標示的字：bounded
- 選項：
  - A. 形容詞（adj.）
  - B. 名詞（n.）
  - C. 動詞（v.）　✔
  - D. 副詞（adv.）
- 解析：例句中的 bounded 是動詞（字庫標示 vi.），字義為「跳躍、蹦跳」。bound 在字庫中有多種詞性：adj、vi。
- 翻譯：那隻狗看到主人提著一袋食品下班回來時，蹦跳著穿過草地。

## 多義字辨識（`polysemy`，318 題，樣本 8 題）

多義字：依例句判斷這個字在句中的字義；選項含同一個字的其他字義。

**樣本 1**　`polysemy:R114-0008-O`

- 測驗字義：**trend**　n. 趨勢　（114 學測・原題義，`R114-0008-O`）
- 題幹：The report identifies a growing trend toward buying second-hand clothes instead of purchasing new ones every few weeks.
- 標示的字：trend
- 選項：
  - A. n. 趨勢　✔
  - B. n. 預防措施
  - C. n. 大氣層
  - D. vi. 成為熱門話題
- 解析：例句中的 trend 是「趨勢」（n.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：這份報告指出一個日益明顯的趨勢：人們改買二手衣，而不是每隔幾週就買新的。

**樣本 2**　`polysemy:R111-0053-X2`

- 測驗字義：**trend**　vi. 成為熱門話題　（111 學測・補充 1，`R111-0053-X2`）
- 題幹：The video began trending online after a famous singer shared it with millions of fans around the world.
- 標示的字：trending
- 選項：
  - A. n. 趨勢
  - B. vt. 引發
  - C. vt. 使窒息、覆蓋
  - D. vi. 成為熱門話題　✔
- 解析：例句中的 trending 是「成為熱門話題」（vi.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：一位知名歌手把這支影片分享給全球數百萬粉絲之後，它便在網路上爆紅。

**樣本 3**　`polysemy:R114-0007-O`

- 測驗字義：**brand**　n. 品牌　（114 學測・原題義，`R114-0007-O`）
- 題幹：Which brand of coffee do you prefer when you want to prepare a cup of coffee for yourself at home?
- 標示的字：brand
- 選項：
  - A. vt. 將…冠上標籤
  - B. n. 揭露
  - C. n. 品牌　✔
  - D. n. 出席、存在感
- 解析：例句中的 brand 是「品牌」（n.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：當你想在家為自己泡一杯咖啡時，你比較喜歡哪個品牌的咖啡？

**樣本 4**　`polysemy:R112-0101-O`

- 測驗字義：**spread**　n. 擴散、傳播　（112 學測・原題義，`R112-0101-O`）
- 題幹：Gaps may limit the spread of insects from one tree to another because the branches do not touch each other.
- 標示的字：spread
- 選項：
  - A. vt. 塗抹
  - B. n. 衰退、衰敗
  - C. n. 擴散、傳播　✔
  - D. n. 海豹
- 解析：例句中的 spread 是「擴散、傳播」（n.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：間隙可能限制昆蟲從一棵樹擴散到另一棵樹，因為枝葉彼此並未接觸。

**樣本 5**　`polysemy:R114-0139-X2`

- 測驗字義：**drop**　n. 下降、減少　（114 學測・補充 1，`R114-0139-X2`）
- 題幹：The sudden drop in temperature surprised hikers who had expected the weather to remain warm throughout their afternoon trip.
- 標示的字：drop
- 選項：
  - A. vt. 放棄
  - B. n. 一致性
  - C. n. 專題報導
  - D. n. 下降、減少　✔
- 解析：例句中的 drop 是「下降、減少」（n.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：氣溫突然下降，讓原本預期整個下午都會溫暖的登山者很意外。

**樣本 6**　`polysemy:R114-0135-X3`

- 測驗字義：**command**　vt. 博得、值得(尊重、注意)　（114 學測・補充 2，`R114-0135-X3`）
- 題幹：She commands respect because she listens carefully to other people's opinions and takes responsibility for the decisions she makes.
- 標示的字：commands
- 選項：
  - A. vi. 起身(正式)
  - B. vt. 逐步發展出
  - C. n. 掌握、指揮
  - D. vt. 博得、值得(尊重、注意)　✔
- 解析：例句中的 commands 是「博得、值得(尊重、注意)」（vt.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：她能博得大家的尊重，因為她會仔細傾聽別人的意見，也為自己的決定負責。

**樣本 7**　`polysemy:R113-0011-O`

- 測驗字義：**bound**　adj. 前往…的、必定的　（113 學測・原題義，`R113-0011-O`）
- 題幹：We boarded a train bound for Taipei and found two empty seats near a window at the back.
- 標示的字：bound
- 選項：
  - A. vi. 跳躍、蹦跳
  - B. adj. 迅速的
  - C. adj. 前往…的、必定的　✔
  - D. adj. 影響深遠的、關鍵的
- 解析：例句中的 bound 是「前往…的、必定的」（adj.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：我們搭上一班開往台北的火車，在後方靠窗處找到兩個空位。

**樣本 8**　`polysemy:R111-0151-X1`

- 測驗字義：**breed**　n. 品種　（111 學測・延伸義，`R111-0151-X1`）
- 題幹：This breed of dog is very friendly and is often chosen by families who have children or pets at home.
- 標示的字：breed
- 選項：
  - A. n. 品種　✔
  - B. n. 容器
  - C. vi. 繁殖
  - D. n. 獨家新聞
- 解析：例句中的 breed 是「品種」（n.）。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：這個品種的狗非常親人，常被家中有小孩或寵物的家庭選養。

## 熟字僻義測驗（`rare-sense`，140 題，樣本 10 題）

熟字僻義：考學測原題字的延伸字義。全部待教師審查，通過前不會出題。

**樣本 1**　`rare-sense:R111-0126-X1`　審查狀態：pending

- 測驗字義：**present**　adj. 在場的　（111 學測・延伸義，`R111-0126-X1`）
- 題幹：All students were present when the teacher explained the rules of the competition and announced the starting time.
- 標示的字：present
- 選項：
  - A. adj. 在場的　✔
  - B. vt. 獻上
  - C. adj. 不尋常的
  - D. n. 現在
- 解析：例句中的 present 是「在場的」（adj.）。present 的學測原題字義是「現在」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：老師說明比賽規則並宣布開始時間時，全體學生都在場。

**樣本 2**　`rare-sense:R114-0057-X2`　審查狀態：pending

- 測驗字義：**still**　n. 電影劇照　（114 學測・補充 1，`R114-0057-X2`）
- 題幹：The magazine printed a still from the film showing the main character standing alone at the entrance of a station.
- 標示的字：still
- 選項：
  - A. adj. 靜止的
  - B. n. 電影劇照　✔
  - C. n. 承諾、潛力
  - D. adv. 仍然、還是
- 解析：例句中的 still 是「電影劇照」（n.）。still 的學測原題字義是「仍然、還是」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：這本雜誌刊出了一張電影劇照，畫面是主角獨自站在車站入口。

**樣本 3**　`rare-sense:R111-0134-X1`　審查狀態：pending

- 測驗字義：**urge**　n. 衝動　（111 學測・延伸義，`R111-0134-X1`）
- 題幹：She felt an urge to travel after spending the entire winter studying at home and preparing for her entrance examination.
- 標示的字：urge
- 選項：
  - A. n. 全體船員
  - B. n. 衝動　✔
  - C. vt. 敦促
  - D. n. 刺眼的光
- 解析：例句中的 urge 是「衝動」（n.）。urge 的學測原題字義是「敦促」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：她整個冬天都待在家裡念書、準備入學考試，之後便湧起一股想去旅行的衝動。

**樣本 4**　`rare-sense:R111-0157-X2`　審查狀態：pending

- 測驗字義：**trigger**　n. 扳機　（111 學測・補充 1，`R111-0157-X2`）
- 題幹：The safety instructor explained that the trigger should never be touched unless the equipment was being used correctly.
- 標示的字：trigger
- 選項：
  - A. vt. 引發
  - B. n. 配件、裝飾品
  - C. n. 扳機　✔
  - D. n. 年級
- 解析：例句中的 trigger 是「扳機」（n.）。trigger 的學測原題字義是「引發」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：這位安全教練說明，除非正在正確使用這套設備，否則絕對不能碰扳機。

**樣本 5**　`rare-sense:R112-0060-X2`　審查狀態：pending

- 測驗字義：**concerning**　adj. 令人擔憂的　（112 學測・補充 1，`R112-0060-X2`）
- 題幹：The recent increase in missed classes is concerning because it may suggest that some students need more support at school.
- 標示的字：concerning
- 選項：
  - A. adj. 磨碎的
  - B. prep. 關於
  - C. adj. 最後的、上一個
  - D. adj. 令人擔憂的　✔
- 解析：例句中的 concerning 是「令人擔憂的」（adj.）。concerning 的學測原題字義是「關於」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：最近缺課增加的情況令人擔憂，因為這可能表示有些學生在學校需要更多支持。

**樣本 6**　`rare-sense:R114-0139-X1`　審查狀態：pending

- 測驗字義：**drop**　n. 滴、下降　（114 學測・延伸義，`R114-0139-X1`）
- 題幹：There was a sharp drop in temperature after the wind changed direction and clouds moved into the area that afternoon.
- 標示的字：drop
- 選項：
  - A. n. 滴、下降　✔
  - B. vt. 放棄
  - C. n. 希望
  - D. n. 聚落
- 解析：例句中的 drop 是「滴、下降」（n.）。drop 的學測原題字義是「放棄」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：那天下午風向改變、雲層移入這個地區之後，氣溫驟降。

**樣本 7**　`rare-sense:R113-0146-X1`　審查狀態：pending

- 測驗字義：**fare**　n. 車資、餐食　（113 學測・延伸義，`R113-0146-X1`）
- 題幹：The bus fare increased after the transport company announced that the cost of fuel had risen significantly.
- 標示的字：fare
- 選項：
  - A. n. 化學物質
  - B. n. 收養
  - C. vi. 表現、進展
  - D. n. 車資、餐食　✔
- 解析：例句中的 fare 是「車資、餐食」（n.）。fare 的學測原題字義是「表現、進展」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：運輸公司宣布燃料成本大幅上漲之後，公車票價就調漲了。

**樣本 8**　`rare-sense:R112-0160-X3`　審查狀態：pending

- 測驗字義：**post**　vt. 張貼、發布　（112 學測・補充 2，`R112-0160-X3`）
- 題幹：The school posted the competition results on its website so students could check them without visiting the main office.
- 標示的字：posted
- 選項：
  - A. vt. 使(車輛)完全報廢(美式口語)
  - B. n. 貿易站、據點
  - C. vt. 扮演(角色)
  - D. vt. 張貼、發布　✔
- 解析：例句中的 posted 是「張貼、發布」（vt.）。post 的學測原題字義是「貿易站、據點」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：學校把比賽結果公布在網站上，讓學生不必跑一趟辦公室就能查看。

**樣本 9**　`rare-sense:R115-0154-X2`　審查狀態：pending

- 測驗字義：**associate**　n. 同事、夥伴　（115 學測・補充 1，`R115-0154-X2`）
- 題幹：She discussed the new project with several business associates before deciding whether to invest her savings in the company.
- 標示的字：associates
- 選項：
  - A. n. 同事、夥伴　✔
  - B. vt. 聯想、連結
  - C. n. 出席、存在感
  - D. n. 和解、協議
- 解析：例句中的 associates 是「同事、夥伴」（n.）。associate 的學測原題字義是「聯想、連結」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：她和好幾位事業上的夥伴討論了這項新計畫，才決定是否把積蓄投入這家公司。

**樣本 10**　`rare-sense:R115-0182-X2`　審查狀態：pending

- 測驗字義：**feature**　n. 專題報導　（115 學測・補充 1，`R115-0182-X2`）
- 題幹：The magazine published a feature about a village that had successfully reduced plastic waste through a community recycling project.
- 標示的字：feature
- 選項：
  - A. n. 專題報導　✔
  - B. n. 現在
  - C. n. 快照；啪的一聲
  - D. vi. 佔重要地位
- 解析：例句中的 feature 是「專題報導」（n.）。feature 的學測原題字義是「佔重要地位」，本題考的是延伸字義。其他選項中，同一個字的字義詞性與例句用法不同；其餘選項是其他字詞的字義。
- 翻譯：這本雜誌刊出一篇專題報導，介紹一個村子如何透過社區回收計畫成功減少塑膠垃圾。

## 英文與中文配對（`matching`，1629 題，樣本 8 題）

英中配對：網站每組隨機取 5 題配對；以下為單題的配對內容（英文 ↔ 正確中文字義）。

**樣本 1**　`matching:R112-0050-X1`

- 測驗字義：**competitive**　competitive adj. 有競爭力的　（112 學測・延伸義，`R112-0050-X1`）
- 題幹：competitive
- 正確答案：有競爭力的
- 解析：competitive（adj.）：有競爭力的

**樣本 2**　`matching:R111-0139-X1`

- 測驗字義：**significant**　significant adj. 重要的　（111 學測・延伸義，`R111-0139-X1`）
- 題幹：significant
- 正確答案：重要的
- 解析：significant（adj.）：重要的

**樣本 3**　`matching:R114-0152-O`

- 測驗字義：**bottled-up**　adj. 壓抑的　（114 學測・原題義，`R114-0152-O`）
- 題幹：bottled-up
- 正確答案：壓抑的
- 解析：bottled-up（adj.）：壓抑的

**樣本 4**　`matching:R115-0121-X2`

- 測驗字義：**delicacy**　n. 謹慎、得體　（115 學測・補充 1，`R115-0121-X2`）
- 題幹：delicacy
- 正確答案：謹慎、得體
- 解析：delicacy（n.）：謹慎、得體

**樣本 5**　`matching:R112-0142-O`

- 測驗字義：**market**　vt. 行銷　（112 學測・原題義，`R112-0142-O`）
- 題幹：market
- 正確答案：行銷
- 解析：market（vt.）：行銷

**樣本 6**　`matching:R111-0119-O`

- 測驗字義：**rise**　n. 興起　（111 學測・原題義，`R111-0119-O`）
- 題幹：rise
- 正確答案：興起
- 解析：rise（n.）：興起

**樣本 7**　`matching:R112-0106-O`

- 測驗字義：**pull**　n. 拉力、引力　（112 學測・原題義，`R112-0106-O`）
- 題幹：pull
- 正確答案：拉力、引力
- 解析：pull（n.）：拉力、引力

**樣本 8**　`matching:R112-0043-X1`

- 測驗字義：**quite**　quite adv. 相當、完全　（112 學測・延伸義，`R112-0043-X1`）
- 題幹：quite
- 正確答案：相當、完全
- 解析：quite（adv.）：相當、完全

## 搭配詞及介系詞測驗（`preposition`，163 題，樣本 8 題）

介系詞：字庫中帶介系詞的片語，例句挖空介系詞。搭配詞資料（collocations）字庫目前沒有，所以只出介系詞題。

**樣本 1**　`preposition:R112-0051-O`

- 測驗字義：**give way to**　phr. 讓路、被…取代　（112 學測・原題義，`R112-0051-O`）
- 題幹：Old buildings gave way _____ new apartments as more families moved into the area and needed affordable housing.
- 選項：
  - A. to　✔
  - B. by
  - C. with
  - D. at
- 解析：片語 give way to 的意思是「讓路、被…取代」。
- 翻譯：隨著更多家庭遷入、需要負擔得起的住宅，老建築讓位給了新公寓。

**樣本 2**　`preposition:R115-0129-X2`

- 測驗字義：**turn up**　phr. 被找到、出現　（115 學測・補充 1，`R115-0129-X2`）
- 題幹：The missing key finally turned _____ inside a bag that I had not used since the previous school term.
- 選項：
  - A. away
  - B. up　✔
  - C. off
  - D. on
- 解析：片語 turn up 的意思是「被找到、出現」。
- 翻譯：那把不見的鑰匙終於出現在一個我上學期之後就沒用過的包包裡。

**樣本 3**　`preposition:R112-0112-O`

- 測驗字義：**figure out**　phr. 弄懂、找出　（112 學測・原題義，`R112-0112-O`）
- 題幹：Scientists are trying to figure _____ the cause of the uncomfortable symptoms that some people experience during long space journeys.
- 選項：
  - A. of
  - B. for
  - C. out　✔
  - D. with
- 解析：片語 figure out 的意思是「弄懂、找出」。
- 翻譯：科學家正試著找出某些人在長途太空旅行中出現不適症狀的原因。

**樣本 4**　`preposition:R112-0054-O`

- 測驗字義：**exposure to**　n. phr. 接觸、暴露於　（112 學測・原題義，`R112-0054-O`）
- 題幹：Exposure _____ sunlight helps plants grow, but the amount they receive may depend on their surrounding environment.
- 選項：
  - A. with
  - B. at
  - C. to　✔
  - D. of
- 解析：片語 exposure to 的意思是「接觸、暴露於」。
- 翻譯：接觸陽光有助於植物生長，但它們能接收到的量可能取決於周遭的環境。

**樣本 5**　`preposition:R113-0139-X1`

- 測驗字義：**cling to**　cling to 堅持、不願放棄　（113 學測・延伸義，`R113-0139-X1`）
- 題幹：He clings _____ old traditions because he believes that younger generations should understand the customs of their ancestors.
- 選項：
  - A. to　✔
  - B. with
  - C. of
  - D. on
- 解析：片語 cling to 的意思是「堅持、不願放棄」。
- 翻譯：他固守舊傳統，因為他認為年輕世代應該了解祖先的習俗。

**樣本 6**　`preposition:R114-0145-O`

- 測驗字義：**revolve around**　phr. 圍繞、以…為中心　（114 學測・原題義，`R114-0145-O`）
- 題幹：The concept revolves _____ safe fear, which allows people to experience strong emotions without facing any real danger.
- 選項：
  - A. around　✔
  - B. across
  - C. along
  - D. over
- 解析：片語 revolve around 的意思是「圍繞、以…為中心」。
- 翻譯：這個概念圍繞著「安全的恐懼」：它讓人體驗強烈的情緒，卻不必面對任何真正的危險。

**樣本 7**　`preposition:R114-0079-X1`

- 測驗字義：**at most**　at most 至多　（114 學測・延伸義，`R114-0079-X1`）
- 題幹：The trip takes an hour _____ most if we take the highway instead of the smaller roads through the mountains.
- 選項：
  - A. at　✔
  - B. for
  - C. by
  - D. to
- 解析：片語 at most 的意思是「至多」。
- 翻譯：如果我們走高速公路而不是穿越山區的小路，這趟路程最多一小時。

**樣本 8**　`preposition:R115-0075-O`

- 測驗字義：**by then**　phr. 到那時為止　（115 學測・原題義，`R115-0075-O`）
- 題幹：_____ then, the guests had left because the meeting had continued for much longer than most people had originally expected.
- 選項：
  - A. From
  - B. For
  - C. By　✔
  - D. At
- 解析：片語 by then 的意思是「到那時為止」。
- 翻譯：到那時候客人都已經離開了，因為這場會議開得比大多數人原本預期的久得多。

## 學測詞彙模擬（`gsat-mock`，40 題，全部列出）

另行撰寫的獨立題庫（`lab/data/quiz/mock-gsat.json`），不寫入字庫。原則上每題 20～25 字、以 B2 為主；難度為命題者預估，不是官方 CEFR 分級。全部待 Howard 審查。

**模擬題 1**　`MOCK-001`　審查狀態：pending

- 測驗字義：**accelerate**　vt./vi. 加速　（112 學測・原題義，`R112-0030-O`）
- 題幹：To ___ the recovery of the injured athlete, the medical team designed a daily training program that gradually increased her strength.
- 題幹字數：20　預估難度：B2
- 選項：
  - A. accelerate　✔
  - B. imitate
  - C. abandon
  - D. postpone
- 解析：「設計逐步增強體力的訓練」是為了讓復原變快，故選 accelerate（加速）。abandon 放棄、postpone 延後、imitate 模仿，都與「幫助復原」的目的不合。
- 翻譯：為了加速受傷運動員的復原，醫療團隊設計了每日訓練計畫，逐步增強她的體力。

**模擬題 2**　`MOCK-002`　審查狀態：pending

- 測驗字義：**diligent**　adj. 勤勉的　（115 學測・原題義，`R115-0003-O`）
- 題幹：Mary is such a ___ student that she reviews her notes every evening and never leaves her assignments until the last minute.
- 題幹字數：21　預估難度：B1
- 選項：
  - A. reluctant
  - B. diligent　✔
  - C. generous
  - D. clumsy
- 解析：後句「每晚複習、從不拖延作業」說明她很勤奮，故選 diligent（勤勉的）。reluctant 不情願的、clumsy 笨拙的、generous 慷慨的，都無法解釋後面的行為。
- 翻譯：瑪莉是非常勤奮的學生，每天晚上都複習筆記，從不把作業拖到最後一刻。

**模擬題 3**　`MOCK-003`　審查狀態：pending

- 測驗字義：**enormous**　adj. 巨大的　（111 學測・原題義，`R111-0021-O`）
- 題幹：The new stadium is so ___ that it can hold more than eighty thousand fans, and it is the largest sports venue in the country.
- 題幹字數：24　預估難度：B1
- 選項：
  - A. casual
  - B. fragile
  - C. hollow
  - D. enormous　✔
- 解析：「可容納八萬人」「全國最大」都說明體育場很大，故選 enormous（巨大的）。fragile 易碎的、casual 隨意的、hollow 中空的，皆不符。
- 翻譯：新體育場非常巨大，可容納超過八萬名球迷，是全國最大的運動場館。

**模擬題 4**　`MOCK-004`　審查狀態：pending

- 測驗字義：**confirm**　vt. 證實　（113 學測・原題義，`R113-0032-O`）
- 題幹：Before booking the hotel room, please call the front desk to ___ that the room has two beds and a view of the ocean.
- 題幹字數：23　預估難度：B2
- 選項：
  - A. condemn
  - B. disturb
  - C. inject
  - D. confirm　✔
- 解析：訂房前打電話給櫃檯是為了「確認」房間條件，且後接 that 子句，故選 confirm（證實、確認）。condemn 譴責、disturb 打擾、inject 注射，皆不合語意。
- 翻譯：訂房之前，請先打電話給櫃檯，確認房間有兩張床而且看得到海景。

**模擬題 5**　`MOCK-005`　審查狀態：pending

- 測驗字義：**consequently**　adv. 因此　（113 學測・原題義，`R113-0040-O`）
- 題幹：Heavy rain fell throughout the night and flooded several roads near the river; ___, many students arrived late for their morning exams.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. delicately
  - B. initially
  - C. consequently　✔
  - D. genuinely
- 解析：前半句是原因（大雨淹路），後半句是結果（學生遲到），需要表示「因此」的副詞，故選 consequently。initially 起初、genuinely 真誠地、delicately 輕柔地，都不能連接因果。
- 翻譯：大雨下了一整夜，淹沒了河邊好幾條道路；因此，許多學生早上考試都遲到了。

**模擬題 6**　`MOCK-006`　審查狀態：pending

- 測驗字義：**fragile**　adj. 易碎的、脆弱的　（114 學測・原題義，`R114-0022-O`）
- 題幹：Please handle the box carefully because it contains ___ glass vases that could easily break if they are dropped or shaken.
- 題幹字數：20　預估難度：B1
- 選項：
  - A. furious
  - B. fragile　✔
  - C. greasy
  - D. mighty
- 解析：「容易破掉」說明花瓶易碎，故選 fragile（易碎的）。greasy 油膩的、furious 暴怒的、mighty 強大的，都與「容易破」無關。
- 翻譯：請小心搬運這個箱子，因為裡面裝著易碎的玻璃花瓶，掉落或搖晃時很容易破掉。

**模擬題 7**　`MOCK-007`　審查狀態：pending

- 測驗字義：**halt**　vt./vi. 停止　（114 學測・原題義，`R114-0029-O`）
- 題幹：The factory was forced to ___ production for two weeks after inspectors discovered that several machines did not meet safety standards.
- 題幹字數：20　預估難度：B2
- 選項：
  - A. halt　✔
  - B. enclose
  - C. deliver
  - D. expose
- 解析：機器不符安全標準，工廠被迫「停止」生產兩週，故選 halt（停止）。enclose 圍住、expose 揭露、deliver 運送，都不合語意。
- 翻譯：檢查人員發現好幾台機器不符合安全標準後，這家工廠被迫停工兩週。

**模擬題 8**　`MOCK-008`　審查狀態：pending

- 測驗字義：**excessive**　adj. 過度的　（114 學測・原題義，`R114-0013-O`）
- 題幹：Doctors warn that ___ use of smartphones before bedtime can make it harder for teenagers to fall asleep and stay focused in class.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. elegant
  - B. excessive　✔
  - C. elementary
  - D. identical
- 解析：「會讓人更難入睡、難以專心」是使用「過度」的後果，故選 excessive（過度的）。elegant 優雅的、elementary 基本的、identical 完全相同的，皆不符。
- 翻譯：醫生警告，睡前過度使用智慧型手機，會讓青少年更難入睡，上課也更難專心。

**模擬題 9**　`MOCK-009`　審查狀態：pending

- 測驗字義：**emerge**　vi. 出現、浮現　（113 學測・原題義，`R113-0005-O`）
- 題幹：After weeks of heavy snow, the first green leaves began to ___ from the ground, and everyone knew that spring had finally arrived.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. float
  - B. bounce
  - C. blush
  - D. emerge　✔
- 解析：葉子「從地面冒出」表示出現，故選 emerge（出現、浮現）。float 漂浮、bounce 彈跳、blush 臉紅，都不能描述新葉長出。
- 翻譯：連續好幾週的大雪過後，第一批綠葉開始從地面冒出來，大家知道春天終於來了。

**模擬題 10**　`MOCK-010`　審查狀態：pending

- 測驗字義：**genuinely**　adv. 真誠地、真正地　（115 學測・原題義，`R115-0014-O`）
- 題幹：The volunteer was ___ interested in the children's stories, so she listened patiently and asked thoughtful questions about their daily lives.
- 題幹字數：20　預估難度：B2
- 選項：
  - A. barely
  - B. genuinely　✔
  - C. ambiguously
  - D. roughly
- 解析：「耐心傾聽、提出體貼的問題」表示她是真心感興趣，故選 genuinely（真誠地）。ambiguously 含糊地、roughly 大約、barely 幾乎不，與後句不合（barely 與耐心傾聽相矛盾）。
- 翻譯：這位志工真心對孩子們的故事感興趣，因此她耐心傾聽，並針對他們的日常生活提出體貼的問題。

**模擬題 11**　`MOCK-011`　審查狀態：pending

- 測驗字義：**inspiration**　n. 靈感、鼓舞　（115 學測・原題義，`R115-0012-O`）
- 題幹：Many young artists see the famous painter as a source of ___ because her colorful works encourage them to create their own style.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. humidity
  - B. liability
  - C. inspiration　✔
  - D. density
- 解析：作品「鼓勵他們創造自己的風格」，畫家是「靈感」的來源，故選 inspiration。liability 責任、humidity 濕度、density 密度，皆不合語意。
- 翻譯：許多年輕藝術家把這位知名畫家視為靈感來源，因為她色彩豐富的作品鼓勵他們創造自己的風格。

**模擬題 12**　`MOCK-012`　審查狀態：pending

- 測驗字義：**identical**　adj. 完全相同的　（111 學測・原題義，`R111-0025-O`）
- 題幹：The twins look almost ___, so even their teachers sometimes need to check their name tags before calling on them in class.
- 題幹字數：21　預估難度：B1
- 選項：
  - A. brutal
  - B. identical　✔
  - C. hollow
  - D. casual
- 解析：老師需要看名牌才能分辨，表示兩人長得一模一樣，故選 identical（完全相同的）。hollow 中空的、brutal 殘暴的、casual 隨意的，皆不符。
- 翻譯：這對雙胞胎看起來幾乎一模一樣，所以連老師有時在課堂上點名前，都要先看他們的名牌。

**模擬題 13**　`MOCK-013`　審查狀態：pending

- 測驗字義：**dread**　vt. 害怕、畏懼：dread the thought of　（115 學測・原題義，`R115-0021-O`）
- 題幹：Many students ___ the thought of speaking in front of the whole school, so the teacher helped them practice in small groups first.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. enclose
  - B. deliver
  - C. dread　✔
  - D. inject
- 解析：老師先讓學生小組練習，說明學生「害怕」在全校面前說話；dread the thought of 為常見用法，故選 dread（害怕）。deliver 運送、inject 注射、enclose 圍住，皆不合語意。
- 翻譯：許多學生一想到要在全校面前說話就很害怕，所以老師先幫助他們在小組中練習。

**模擬題 14**　`MOCK-014`　審查狀態：pending

- 測驗字義：**available**　adj. 可取得的、有空的　（111 學測・原題義，`R111-0027-O`）
- 題幹：I'm sorry, but the manager is not ___ right now because she is meeting with clients; could you call back this afternoon?
- 題幹字數：21　預估難度：B1
- 選項：
  - A. agreeable
  - B. distinctive
  - C. available　✔
  - D. compulsory
- 解析：經理正在開會，所以現在「沒空」，故選 available（有空的）。agreeable 討人喜歡的、compulsory 強制的、distinctive 獨特的，皆不符。
- 翻譯：很抱歉，經理現在沒空，因為她正在和客戶開會；麻煩今天下午再打來好嗎？

**模擬題 15**　`MOCK-015`　審查狀態：pending

- 測驗字義：**border**　n. 邊界、邊緣　（114 學測・原題義，`R114-0001-O`）
- 題幹：Travelers must show their passports when they cross the ___ between the two countries, and officers may check their luggage carefully.
- 題幹字數：20　預估難度：B1
- 選項：
  - A. border　✔
  - B. brand
  - C. draft
  - D. marker
- 解析：跨越兩國之間、需要出示護照的是「邊界」，故選 border。brand 品牌、draft 草稿、marker 標記物，皆不合語意。
- 翻譯：旅客跨越兩國之間的邊界時必須出示護照，官員也可能仔細檢查他們的行李。

**模擬題 16**　`MOCK-016`　審查狀態：pending

- 測驗字義：**commuter**　n. 通勤者　（112 學測・原題義，`R112-0010-O`）
- 題幹：Since he lives in the suburbs and works in the city center, he is a daily ___ who spends two hours on the train.
- 題幹字數：23　預估難度：B2
- 選項：
  - A. spectator
  - B. commuter　✔
  - C. landlord
  - D. ancestor
- 解析：住郊區、在市區上班，每天搭火車往返，是「通勤者」，故選 commuter。spectator 觀眾、landlord 房東、ancestor 祖先，皆不符。
- 翻譯：因為他住在郊區、在市中心上班，所以他每天通勤，要在火車上花兩個小時。

**模擬題 17**　`MOCK-017`　審查狀態：pending

- 測驗字義：**compulsory**　adj. 強制的、必修的　（113 學測・原題義，`R113-0023-O`）
- 題幹：In many countries, education is ___ for children between six and fifteen, so parents must send their kids to school.
- 題幹字數：19　預估難度：B2
- 選項：
  - A. furious
  - B. greasy
  - C. hasty
  - D. compulsory　✔
- 解析：「父母一定要送孩子上學」表示教育是「強制的」，故選 compulsory。greasy 油膩的、furious 暴怒的、hasty 匆促的，皆不合語意。
- 翻譯：在許多國家，六到十五歲的兒童必須接受教育，所以父母一定要送孩子上學。

**模擬題 18**　`MOCK-018`　審查狀態：pending

- 測驗字義：**escape**　vi./vt. 逃離、逃避　（115 學測・原題義，`R115-0024-O`）
- 題幹：The zookeeper forgot to lock the cage last night, and two monkeys managed to ___ before anyone noticed that the door was open.
- 題幹字數：22　預估難度：B1
- 選項：
  - A. blush
  - B. glare
  - C. escape　✔
  - D. dock
- 解析：籠子沒鎖、門開著，猴子「逃走」了，故選 escape。blush 臉紅、dock 停靠碼頭、glare 怒視，皆不符。
- 翻譯：動物園管理員昨晚忘了鎖籠子，兩隻猴子在有人發現門開著之前就逃走了。

**模擬題 19**　`MOCK-019`　審查狀態：pending

- 測驗字義：**impact**　n. 影響、撞擊　（115 學測・原題義，`R115-0026-O`）
- 題幹：Scientists are studying the long-term ___ of plastic pollution on sea turtles, which often mistake plastic bags for jellyfish and eat them.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. impact　✔
  - B. fraction
  - C. integrity
  - D. emphasis
- 解析：the impact of A on B 表示「A 對 B 的影響」，故選 impact。integrity 正直、fraction 少量、emphasis 強調，皆不合語意。
- 翻譯：科學家正在研究塑膠汙染對海龜的長期影響，海龜常把塑膠袋誤認為水母而吃下肚。

**模擬題 20**　`MOCK-020`　審查狀態：pending

- 測驗字義：**initially**　adv. 起初：than initially expected　（115 學測・原題義，`R115-0013-O`）
- 題幹：The project was ___ planned to take three months, but it lasted almost a year because of unexpected problems with the equipment.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. fundamentally
  - B. initially　✔
  - C. ambiguously
  - D. legitimately
- 解析：but 前後對比「原本預計三個月」與「實際將近一年」，故選 initially（起初）。fundamentally 根本上、legitimately 合法地、ambiguously 含糊地，皆不能表達「原本」。
- 翻譯：這項計畫原本預計三個月完成，但因為設備出現意料之外的問題，持續了將近一年。

**模擬題 21**　`MOCK-021`　審查狀態：pending

- 測驗字義：**intimate**　adj. 親密的、私密的　（111 學測・原題義，`R111-0022-O`）
- 題幹：Only a few ___ friends were invited to the small wedding, which was held in the garden of the couple's family home.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. excessive
  - B. hollow
  - C. intimate　✔
  - D. offensive
- 解析：小型婚禮只邀請少數「親密的」朋友，故選 intimate。offensive 冒犯的、excessive 過度的、hollow 中空的，皆不符。
- 翻譯：這場小型婚禮只邀請了幾位親密的朋友，在這對新人家中的花園舉行。

**模擬題 22**　`MOCK-022`　審查狀態：pending

- 測驗字義：**multiple**　adj. 多個的、多重的　（114 學測・原題義，`R114-0027-O`）
- 題幹：The test includes ___ sections, such as listening, reading, and writing, so students should spend time preparing for each of them.
- 題幹字數：20　預估難度：B1
- 選項：
  - A. moderate
  - B. mighty
  - C. brutal
  - D. multiple　✔
- 解析：such as 後列出聽、讀、寫三個部分，表示有「多個」部分，故選 multiple。mighty 強大的、moderate 適度的、brutal 殘暴的，皆不合語意。
- 翻譯：這項測驗包含多個部分，例如聽力、閱讀和寫作，所以學生應該花時間準備每一個部分。

**模擬題 23**　`MOCK-023`　審查狀態：pending

- 測驗字義：**observation**　n. 觀察　（113 學測・原題義，`R113-0036-O`）
- 題幹：Through careful ___ of the birds' behavior over several months, the researchers learned how the parents shared the work of feeding their young.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. circulation
  - B. consumption
  - C. observation　✔
  - D. generosity
- 解析：研究人員透過仔細「觀察」行為而得知分工方式，故選 observation。generosity 慷慨、consumption 消耗、circulation 循環，皆不符。
- 翻譯：經過好幾個月仔細觀察這些鳥的行為，研究人員了解親鳥如何分工餵養幼鳥。

**模擬題 24**　`MOCK-024`　審查狀態：pending

- 測驗字義：**remote**　adj. 偏遠的　（114 學測・原題義，`R114-0023-O`）
- 題幹：The doctor traveled for two days to reach a ___ village in the mountains, where there was no hospital and only one small road.
- 題幹字數：23　預估難度：B1
- 選項：
  - A. remote　✔
  - B. slender
  - C. sticky
  - D. spicy
- 解析：花兩天才到、沒有醫院、只有一條小路，說明村莊「偏遠」，故選 remote。spicy 辛辣的、sticky 黏的、slender 苗條的，皆不合語意。
- 翻譯：這位醫生花了兩天才抵達山中一個偏遠的村莊，那裡沒有醫院，只有一條小路。

**模擬題 25**　`MOCK-025`　審查狀態：pending

- 測驗字義：**slippery**　adj. 滑的　（113 學測・原題義，`R113-0004-O`）
- 題幹：Be careful when you walk on the bathroom floor after a shower, because the wet tiles can be very ___ and dangerous.
- 題幹字數：21　預估難度：B1
- 選項：
  - A. slippery　✔
  - B. stubborn
  - C. vacant
  - D. realistic
- 解析：濕的磁磚「很滑」所以危險，故選 slippery。stubborn 固執的、vacant 空置的、realistic 實際的，皆不符。
- 翻譯：洗完澡走在浴室地板上要小心，因為濕的磁磚可能非常滑，也很危險。

**模擬題 26**　`MOCK-026`　審查狀態：pending

- 測驗字義：**vacancy**　n. 職缺：a teaching vacancy　（115 學測・原題義，`R115-0010-O`）
- 題幹：After the manager retired, the company announced a ___ for the position and invited experienced applicants to send their résumés.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. vacancy　✔
  - B. remedy
  - C. revenge
  - D. privilege
- 解析：經理退休後職位空出來，公司公布「職缺」並徵求應徵者，故選 vacancy。remedy 補救方法、privilege 特權、revenge 報復，皆不合語意。
- 翻譯：經理退休後，公司公布了這個職位的職缺，並邀請有經驗的應徵者寄送履歷。

**模擬題 27**　`MOCK-027`　審查狀態：pending

- 測驗字義：**praise**　vt. 讚揚　（114 學測・原題義，`R114-0033-O`）
- 題幹：The coach ___ the players for their teamwork after they won the championship, and she thanked their parents for their support.
- 題幹字數：20　預估難度：B1
- 選項：
  - A. trimmed
  - B. polished
  - C. tagged
  - D. praised　✔
- 解析：praise sb for sth 表示「因某事稱讚某人」，贏得冠軍後教練稱讚團隊合作，故選 praised。polished 擦亮、trimmed 修剪、tagged 加標籤，皆不合語意。
- 翻譯：球隊贏得冠軍後，教練稱讚球員們的團隊合作，也感謝家長們的支持。

**模擬題 28**　`MOCK-028`　審查狀態：pending

- 測驗字義：**possess**　vt. 擁有　（114 學測・原題義，`R114-0031-O`）
- 題幹：Good leaders ___ the ability to listen to others, make fair decisions, and stay calm when their teams face serious problems.
- 題幹字數：20　預估難度：B2
- 選項：
  - A. shatter
  - B. overturn
  - C. possess　✔
  - D. provoke
- 解析：possess the ability 表示「擁有能力」，故選 possess。provoke 激怒、overturn 推翻、shatter 粉碎，皆不能與 ability 搭配表達正面特質。
- 翻譯：好的領導者擁有傾聽他人、做出公平決定，以及在團隊遇到嚴重問題時保持冷靜的能力。

**模擬題 29**　`MOCK-029`　審查狀態：pending

- 測驗字義：**remarkable**　adj. 非凡的、顯著的　（111 學測・原題義，`R111-0028-O`）
- 題幹：The young pianist made ___ progress this year; she can now play pieces that she could not even read twelve months ago.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. vacant
  - B. greasy
  - C. remarkable　✔
  - D. stubborn
- 解析：後句說明一年前看不懂、現在能彈奏，表示進步「顯著」，故選 remarkable。vacant 空置的、greasy 油膩的、stubborn 固執的，皆不能修飾 progress。
- 翻譯：這位年輕鋼琴家今年進步非常顯著；她現在能彈奏一年前連看都看不懂的曲子。

**模擬題 30**　`MOCK-030`　審查狀態：pending

- 測驗字義：**routine**　adj. 例行的、常規的　（115 學測・原題義，`R115-0004-O`）
- 題幹：The nurse said that the blood test was just a ___ check, so there was no need for the patient to worry about the results.
- 題幹字數：24　預估難度：B2
- 選項：
  - A. furious
  - B. slippery
  - C. brutal
  - D. routine　✔
- 解析：「只是…檢查，不必擔心」表示是「例行的」檢查，故選 routine。brutal 殘暴的、furious 暴怒的、slippery 滑的，皆不符。
- 翻譯：護理師說驗血只是例行檢查，所以病人不必擔心結果。

**模擬題 31**　`MOCK-031`　審查狀態：pending

- 測驗字義：**sibling**　n. 兄弟姊妹　（112 學測・原題義，`R112-0009-O`）
- 題幹：Tom often argues with his younger brother, but like most ___, they still help each other when one of them is in trouble.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. commuters
  - B. ancestors
  - C. siblings　✔
  - D. puppets
- 解析：湯姆和弟弟是「兄弟姊妹」，like most siblings 表示「像大多數手足一樣」，故選 siblings。commuters 通勤者、ancestors 祖先、puppets 木偶，皆不合語意。
- 翻譯：湯姆常和弟弟吵架，但就像大多數的兄弟姊妹一樣，當其中一人遇到麻煩時，他們還是會互相幫忙。

**模擬題 32**　`MOCK-032`　審查狀態：pending

- 測驗字義：**stubborn**　adj. 固執的　（114 學測・原題義，`R114-0016-O`）
- 題幹：My grandfather is so ___ that he refuses to see a doctor, even though everyone in the family keeps telling him that he should.
- 題幹字數：23　預估難度：B2
- 選項：
  - A. slender
  - B. visible
  - C. spicy
  - D. stubborn　✔
- 解析：家人一直勸、他仍拒絕，表示他很「固執」，故選 stubborn。slender 苗條的、spicy 辛辣的、visible 看得見的，皆不符。
- 翻譯：我爺爺非常固執，即使全家人一直勸他去看醫生，他還是拒絕。

**模擬題 33**　`MOCK-033`　審查狀態：pending

- 測驗字義：**undoubtedly**　adv. 無疑地　（112 學測・原題義，`R112-0037-O`）
- 題幹：With years of experience and a strong record of success, she is ___ the best candidate for the position of school principal.
- 題幹字數：21　預估難度：C1
- 選項：
  - A. delicately
  - B. verbally
  - C. undoubtedly　✔
  - D. randomly
- 解析：多年經驗與亮眼紀錄支持「無疑是最佳人選」的判斷，故選 undoubtedly。delicately 輕柔地、randomly 隨機地、verbally 口頭上，皆不能修飾此判斷。
- 翻譯：她有多年經驗，成功紀錄也很亮眼，無疑是校長職位的最佳人選。

**模擬題 34**　`MOCK-034`　審查狀態：pending

- 測驗字義：**variety**　n. 多樣、種類　（111 學測・原題義，`R111-0012-O`）
- 題幹：The night market offers a wide ___ of snacks, from stinky tofu to bubble tea, so visitors can always find something they like.
- 題幹字數：22　預估難度：B1
- 選項：
  - A. vacancy
  - B. variety　✔
  - C. density
  - D. sincerity
- 解析：a wide variety of 表示「各式各樣的」，後面列舉多種小吃，故選 variety。vacancy 職缺、density 密度、sincerity 真誠，皆不合語意。
- 翻譯：夜市提供各式各樣的小吃，從臭豆腐到珍珠奶茶都有，遊客總能找到喜歡的東西。

**模擬題 35**　`MOCK-035`　審查狀態：pending

- 測驗字義：**wander**　vi. 漫遊、走神　（115 學測・原題義，`R115-0023-O`）
- 題幹：On Sunday afternoons, we like to ___ around the old streets of the town without any plan and stop at small shops and cafés.
- 題幹字數：24　預估難度：B2
- 選項：
  - A. halt
  - B. wander　✔
  - C. glare
  - D. blush
- 解析：「沒有計畫地在老街…並在小店停留」是「閒逛」，故選 wander（漫遊）。blush 臉紅、glare 怒視、halt 停止，皆不合語意。
- 翻譯：星期天下午，我們喜歡毫無計畫地在鎮上的老街閒逛，在小店和咖啡館停留。

**模擬題 36**　`MOCK-036`　審查狀態：pending

- 測驗字義：**visible**　adj. 看得見的　（111 學測・原題義，`R111-0026-O`）
- 題幹：On a clear day, the mountain is ___ from the top floor of the library, and many students stop to take photos of it.
- 題幹字數：23　預估難度：B1
- 選項：
  - A. greasy
  - B. clumsy
  - C. vacant
  - D. visible　✔
- 解析：天氣晴朗時、學生停下來拍照，表示山「看得見」，故選 visible。vacant 空置的、greasy 油膩的、clumsy 笨拙的，皆不符。
- 翻譯：天氣晴朗時，從圖書館頂樓可以看見那座山，許多學生會停下來拍照。

**模擬題 37**　`MOCK-037`　審查狀態：pending

- 測驗字義：**shatter**　vt. 粉碎、使破裂　（115 學測・原題義，`R115-0029-O`）
- 題幹：The baseball flew over the fence and hit the kitchen window so hard that the glass ___ into hundreds of tiny pieces.
- 題幹字數：21　預估難度：B2
- 選項：
  - A. transferred
  - B. shattered　✔
  - C. stretched
  - D. polished
- 解析：玻璃被球重擊後「碎成」許多小片，shatter into pieces 為常見用法，故選 shattered。stretched 伸展、polished 擦亮、transferred 轉移，皆不合語意。
- 翻譯：棒球飛過圍籬，重重打中廚房的窗戶，玻璃碎成好幾百片小碎片。

**模擬題 38**　`MOCK-038`　審查狀態：pending

- 測驗字義：**provoke**　vt. 引起、激怒　（112 學測・原題義，`R112-0025-O`）
- 題幹：The politician's rude comments about the poor ___ anger among many citizens, and thousands of people joined a protest the next day.
- 題幹字數：21　預估難度：C1
- 選項：
  - A. possessed
  - B. trimmed
  - C. tagged
  - D. provoked　✔
- 解析：無禮言論「引起」民眾憤怒，provoke anger 為常見搭配，故選 provoked。possessed 擁有、trimmed 修剪、tagged 加標籤，皆不合語意。
- 翻譯：這位政治人物對窮人的無禮言論引起許多民眾憤怒，隔天有數千人參加抗議。

**模擬題 39**　`MOCK-039`　審查狀態：pending

- 測驗字義：**promising**　adj. 有希望的　（111 學測・原題義，`R111-0031-O`）
- 題幹：The young scientist's research on cheap solar panels looks very ___, and several companies have already offered to support her work.
- 題幹字數：20　預估難度：B2
- 選項：
  - A. furious
  - B. promising　✔
  - C. slippery
  - D. offensive
- 解析：好幾家公司願意支持，表示研究「有希望、有前景」，故選 promising。offensive 冒犯的、furious 暴怒的、slippery 滑的，皆不符。
- 翻譯：這位年輕科學家對平價太陽能板的研究看起來很有前景，已經有好幾家公司表示願意支持她的研究。

**模擬題 40**　`MOCK-040`　審查狀態：pending

- 測驗字義：**resource**　n. 資源、手段　（115 學測・原題義，`R115-0025-O`）
- 題幹：Water is a precious natural ___, so the city encourages residents to take shorter showers and fix leaking pipes as soon as possible.
- 題幹字數：22　預估難度：B2
- 選項：
  - A. revenge
  - B. quest
  - C. resource　✔
  - D. route
- 解析：鼓勵節約用水，因為水是珍貴的自然「資源」，故選 resource。revenge 報復、quest 探尋、route 路線，皆不合語意。
- 翻譯：水是珍貴的自然資源，所以市政府鼓勵居民縮短淋浴時間，並盡快修理漏水的水管。

## 審查回饋方式

1. 在網站「自我測驗 → 教師題庫 → 審查」逐題標記「通過／不通過」並寫備註（只存在這台裝置）。
2. 「匯出 → 匯出審查決定」得到 `review-overrides.json`，以 Pull Request 更新 `lab/data/quiz/review-overrides.json` 後，所有學生生效。
3. 或直接回覆題號（例如 `cloze-choice:R115-0079-X1`）與問題，由開發者調整產生規則後重新產生題庫。
