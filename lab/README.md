# GSAT Vocabulary Lab｜學測英文字彙個人化學習平台

給臺灣高中生準備學測英文的字彙學習平台。以 111～115 學年度學測英文單字整理為基礎，
分階段開發，最終可直接部署在 GitHub Pages（純 HTML／CSS／Vanilla JS，無後端、無付費 API）。

## 目前進度

| 階段 | 內容 | 狀態 |
|---|---|---|
| Phase 1 | 整合及正規化 111～115 學測字庫（JSON 字庫、索引、轉換程式、核對報告） | ✅ 完成 |
| Phase 2 起 | 網站介面與學習功能 | 尚未開始 |

> Phase 1 只有資料與工具，**尚無網站介面**。

## 資料夾結構

```
/（repo 根目錄）
├── 111gsat.html ～ 115gsat.html   原始單字整理網頁（完整保留，不修改、不移動；也是字庫的唯一資料來源）
└── lab/                           新版網站與所有 Phase 1 新增檔案（GitHub Pages 子資料夾）
    ├── README.md                  本說明
    ├── CHANGELOG.md               版本紀錄
    ├── .gitignore                 忽略 Python 暫存檔（__pycache__）
    ├── data/                      字庫（由轉換程式產生，請勿手動修改）
    │   ├── lexicon.json           整合字庫：868 個整合詞條、941 個出處、2,616 個字義與例句
    │   ├── index.json             索引：依年度／大題／詞性／類型／字母分組，ID 對照表
    │   ├── years/gsat-111.json …  各年度字庫（保留原檔結構與行號）
    │   ├── manifest.json          版本、雜湊、數量
    │   └── id-registry.json       ID 登錄表（確保 ID 永久不變，請一併提交）
    ├── tools/                     資料轉換與驗證程式（Python 3，只用標準函式庫）
    │   ├── build_lexicon.py       轉換程式（主程式）
    │   ├── jsliteral.py           安全的 JavaScript 物件常值解析器（不執行原檔程式碼）
    │   ├── report.py              產生數量核對報告、品質檢查報告
    │   ├── verify_lexicon.py      驗證程式（12 項驗證）
    │   ├── crosscheck_node.mjs    Node.js 交叉核對（選用）
    │   └── test_build.py          單元測試
    └── docs/
        ├── DATA-STRUCTURE.md      資料結構說明
        ├── phase1-notes.md        Phase 1 修改說明與待確認事項
        └── reports/
            ├── count-report.md    原始資料與轉換後資料的數量核對報告
            ├── quality-report.md  資料遺漏、重複及異常檢查報告
            ├── test-report.md     測試報告
            ├── verification.md    驗證程式輸出
            └── build-report.json  機器可讀的完整檢查結果
```

## 字庫數量（111～115）

| 年度 | 原始詞卡 | 字義（原題義＋延伸義） | 例句 |
|---|---:|---:|---:|
| 111 | 172 | 480（172＋308） | 480 |
| 112 | 178 | 496（178＋318） | 496 |
| 113 | 177 | 502（177＋325） | 502 |
| 114 | 180 | 512（180＋332） | 512 |
| 115 | 234 | 626（234＋392） | 626 |
| **合計** | **941** | **2,616（941＋1,675）** | **2,616** |

整合後共 **868** 個詞條（單字 694、片語 174），其中 56 個跨年度出現。

## 如何更新字庫

字庫的唯一來源是 repo 根目錄的 `111gsat.html`～`115gsat.html`。以下指令都在 **repo 根目錄**執行。要修正或新增單字：

1. 編輯對應年度的原始 HTML 中 `const VOC = { … }` 的內容（格式同原檔）。
2. 在 repo 根目錄執行轉換程式：
   ```bash
   python3 lab/tools/build_lexicon.py
   ```
3. 執行驗證程式，確認全部通過：
   ```bash
   python3 lab/tools/verify_lexicon.py --report lab/docs/reports/verification.md
   ```
4. 查看 `lab/docs/reports/count-report.md` 與 `quality-report.md`，然後提交所有變更（含 `lab/data/id-registry.json`）。

新增年度（例如 116 學測）：把 `116gsat.html` 放在根目錄（相同格式），再執行步驟 2～4 即可，程式會自動偵測。

其他指令：

```bash
python3 lab/tools/build_lexicon.py --check                    # 只檢查字庫是否與原始檔一致，不寫檔
python3 -m unittest discover -s lab/tools -p "test_*.py" -v   # 只跑單元測試
node lab/tools/crosscheck_node.mjs .                           # 以 Node.js 獨立核對（需安裝 Node.js，選用）
```

需求：Python 3.9 以上（不需安裝任何套件）。Node.js 只用於選用的交叉核對。

## 開發原則

- 只用 HTML、CSS、Vanilla JS、JSON、IndexedDB、localStorage；無後端、無付費 API。
- 新版放在 `lab/`，使用相對路徑，可直接部署 GitHub Pages。
- 保留原始 111～115 HTML，不得覆蓋；字庫資料完整保留，不刪除、不杜撰。
- 詞條 ID、字義 ID 永久穩定（見 [`docs/DATA-STRUCTURE.md`](docs/DATA-STRUCTURE.md) 第 3 節）。
- 介面為臺灣繁體中文、手機優先。

詳細資料格式請見 [`docs/DATA-STRUCTURE.md`](docs/DATA-STRUCTURE.md)。
