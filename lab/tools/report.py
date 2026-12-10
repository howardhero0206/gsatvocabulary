# -*- coding: utf-8 -*-
"""
report.py — 產生 Phase 1 的「數量核對報告」與「資料遺漏、重複及異常檢查報告」

由 build_lexicon.py 呼叫，輸出：
    lab/docs/reports/count-report.md      數量核對報告
    lab/docs/reports/quality-report.md    資料遺漏、重複及異常檢查報告
    lab/docs/reports/build-report.json    機器可讀版（數量、全部檢查結果、ID 編配紀錄）

所有數字都直接從「輸出的 JSON 物件」重新計算，而不是沿用轉換過程中的中間變數，
並與「原始 HTML 的文字樣式計數」及「原檔自行宣告的數量（大題 count、頁尾 footer）」交叉比對。
"""
from __future__ import annotations

import json
import re
from collections import Counter, OrderedDict

# 每一項檢查的說明（即使結果為 0 筆也會列在報告中，證明已檢查）
CHECKS = [
    # code, 類別, 標題, 處理方式
    ("missing-field", "遺漏", "必要欄位缺漏（w/src/sense/ex1/zh1、延伸義 sense/ex/zh）", "必須回原檔補齊"),
    ("empty-field", "遺漏", "欄位內容為空白", "必須回原檔補齊"),
    ("non-string", "異常", "欄位不是字串", "必須回原檔修正"),
    ("bad-exts", "異常", "exts 不是陣列", "必須回原檔修正"),
    ("no-ext", "遺漏", "詞卡沒有任何延伸義", "建議確認"),
    ("section-count-mismatch", "遺漏", "大題宣告條數（count）與實際詞卡數不符", "必須確認是否漏字"),
    ("footer-count-mismatch", "遺漏", "頁尾宣告條數與實際詞卡數不符", "必須確認是否漏字"),
    ("footer-example-mismatch", "遺漏", "頁尾宣告例句數與實際例句數不符", "必須確認是否漏句"),
    ("footer-unparsed", "異常", "頁尾宣告數量無法解析", "建議確認"),
    ("unmapped-part", "異常", "無法對應到考卷大題", "必須確認"),
    ("unknown-key", "異常", "原檔出現轉換程式未定義的欄位", "已原樣保留於 extra，建議確認"),
    ("duplicate-key", "重複", "同一物件內欄位名稱重複（JavaScript 會以後者覆蓋前者）", "必須回原檔確認"),
    ("legacy-ext", "異常", "使用舊格式 ext/ex2/zh2", "已轉為延伸義"),
    ("duplicate-natural-key", "重複", "年度＋大題＋來源＋字詞完全相同的詞卡", "必須確認是否重複輸入"),
    ("duplicate-sense-in-record", "重複", "同一張詞卡內字義文字重複", "建議確認"),
    ("duplicate-example-en", "重複", "英文例句完全相同，但分屬不同詞條或不同字義", "建議確認是否複製貼上"),
    ("duplicate-example-zh", "重複", "中文翻譯完全相同，但分屬不同詞條或不同字義", "建議確認是否複製貼上"),
    ("edge-whitespace", "異常", "欄位前後有多餘空白", "建議清理原檔"),
    ("double-space", "異常", "欄位含連續空白", "建議清理原檔"),
    ("control-char", "異常", "欄位含換行或控制字元", "建議清理原檔"),
    ("zero-width", "異常", "欄位含零寬字元", "建議清理原檔"),
    ("nbsp", "異常", "欄位含不換行空白／英文含全形空白", "建議清理原檔"),
    ("html-markup", "異常", "欄位含 HTML 標記或實體", "建議確認"),
    ("simplified-char", "異常", "含疑似簡體字（以常見簡體專用字比對）", "建議改為臺灣繁體"),
    ("en-has-han", "異常", "英文例句含中文字", "建議確認"),
    ("en-no-end-punct", "異常", "英文例句未以句點／問號／驚嘆號結尾", "建議確認"),
    ("zh-no-han", "異常", "中文翻譯不含中文字", "建議確認"),
    ("zh-no-end-punct", "異常", "中文翻譯未以「。！？」結尾", "建議確認"),
    ("src-unparsed", "異常", "來源代碼無法解析為題號", "原文已保留；建議確認格式"),
    ("same-year-repeat", "重複", "同一年度同一字詞出現在不同題目", "正常現象；分開保存為不同原始詞條"),
    ("cross-year-repeat", "重複", "同一字詞出現在不同年度", "已合併為同一整合詞條，所有來源與字義分開保存"),
    ("reused-example-en", "重複", "同一詞條、相同字義在不同出處重複使用同一英文例句", "正常現象（跨年度沿用）；分開保存"),
    ("reused-example-zh", "重複", "同一詞條、相同字義在不同出處重複使用同一中文翻譯", "正常現象（跨年度沿用）；分開保存"),
    ("identical-sense-text", "重複", "同一詞條在不同出處的字義文字完全相同", "未合併，供日後人工確認"),
    ("similar-sense", "重複", "同一詞條在不同出處「詞性＋主要字義」相同但原文不同", "依指示不強制合併，供日後人工確認"),
    ("headword-spelling-variants", "異常", "同一詞條在不同出處的寫法不同（如彎引號／直引號）", "顯示採第一個出處，原寫法保留於 variants"),
    ("headword-with-form", "說明", "字詞以「原形 (原題字形)」標示（115 年格式）", "詞條取原形，原題字形存於 surfaceForm"),
    ("sense-no-pos", "說明", "字義未以詞性縮寫開頭（語法標籤、縮寫說明等）", "原文保留；pos 為空陣列"),
    ("pos-not-in-legend", "說明", "使用了原檔詞性說明未列出的詞性縮寫", "已正規化並記錄於 posLabels"),
    ("multi-pos-sense", "說明", "一個字義字串寫了多個詞性（如「vt. 處理；n. 地址」，原檔只配一個例句）", "保留為一個字義，pos 列出全部詞性；不拆分，以免產生無例句或杜撰的字義"),
    ("ext-other-form", "說明", "延伸義說明的是其他字形或片語（衍生字、相關片語候選）", "記錄於 sense.form；未自動填入 derivatives"),
    ("example-missing-headword", "說明", "例句中找不到字詞字形（啟發式，多為不規則變化）", "僅供人工確認"),
    ("empty-section", "說明", "原檔大題沒有詞條（原檔已註明）", "正常現象"),
]
SEVERITY_LABEL = {"error": "錯誤", "warning": "警告", "info": "說明"}


def _md_escape(s) -> str:
    if s is None:
        return ""
    return str(s).replace("|", "\\|").replace("\n", " ")


def _ok(b: bool) -> str:
    return "✅ 一致" if b else "❌ 不一致"


def _sense_iter(year_doc):
    for r in year_doc["records"]:
        for s in r["senses"]:
            yield r, s


def compute_counts(res) -> dict:
    years = res["years"]
    lex = res["lexicon"]
    idx = res["index"]
    raw = res["raw_counts"]
    out = OrderedDict()
    per_year = OrderedDict()
    for y, d in years.items():
        recs = d["records"]
        senses = [s for _, s in _sense_iter(d)]
        orig = [s for s in senses if s["kind"] == "original"]
        ext = [s for s in senses if s["kind"] == "extended"]
        en = [s for s in senses if s["example"]["en"]]
        zh = [s for s in senses if s["example"]["zh"]]
        footer = d["meta"].get("footer") or ""
        m = re.search(r"共\s*(\d+)\s*條.*?例句\s*(\d+)\s*句", footer)
        declared_sections = sum(s["declaredCount"] or 0 for s in d["sections"])
        lex_sources = [s for e in lex["entries"] for s in e["sources"] if s["year"] == y]
        lex_senses = [s for e in lex["entries"] for s in e["senses"] if s["year"] == y]
        ext_dist = Counter(len(r["senses"]) - 1 for r in recs)
        rc = raw[y]
        per_year[y] = OrderedDict([
            ("file", d["source"]["file"]),
            ("sha256", d["source"]["sha256"]),
            ("bytes", d["source"]["bytes"]),
            ("vocLines", d["source"]["vocLines"]),
            ("raw", rc),
            ("declaredSections", declared_sections),
            ("declaredFooterItems", int(m.group(1)) if m else None),
            ("declaredFooterExamples", int(m.group(2)) if m else None),
            ("records", len(recs)),
            ("senses", len(senses)),
            ("originalSenses", len(orig)),
            ("extendedSenses", len(ext)),
            ("examplesEn", len(en)),
            ("examplesZh", len(zh)),
            ("sections", len(d["sections"])),
            ("groups", sum(len(s["groups"]) for s in d["sections"])),
            ("lexiconSources", len(lex_sources)),
            ("lexiconSenses", len(lex_senses)),
            ("extDistribution", OrderedDict((str(k), ext_dist[k]) for k in sorted(ext_dist))),
            ("bySection", [OrderedDict([
                ("sectionId", s["sectionId"]), ("label", s["label"]), ("declared", s["declaredCount"]),
                ("actual", s["actualCount"]),
                ("output", sum(1 for r in recs if r["section"]["id"] == s["sectionId"])),
                ("groups", [OrderedDict([("sub", g["sub"]), ("records", len(g["recordIds"])),
                                         ("part", g["part"]["label"] if g["part"] else None)])
                            for g in s["groups"]]),
            ]) for s in d["sections"]]),
            ("byPart", OrderedDict((p["code"], OrderedDict([
                ("label", p["label"]),
                ("options", sum(1 for r in recs if r["part"] and r["part"]["code"] == p["code"] and r["origin"] == "options")),
                ("passage", sum(1 for r in recs if r["part"] and r["part"]["code"] == p["code"] and r["origin"] == "passage")),
            ])) for p in lex["parts"])),
        ])
    out["perYear"] = per_year
    all_sources = [s for e in lex["entries"] for s in e["sources"]]
    all_senses = [s for e in lex["entries"] for s in e["senses"]]
    out["lexicon"] = OrderedDict([
        ("entries", len(lex["entries"])),
        ("words", sum(1 for e in lex["entries"] if e["type"] == "word")),
        ("phrases", sum(1 for e in lex["entries"] if e["type"] == "phrase")),
        ("subtypes", OrderedDict(Counter(e["subtype"] for e in lex["entries"]).most_common())),
        ("sources", len(all_sources)),
        ("uniqueRecordIds", len({s["recordId"] for s in all_sources})),
        ("senses", len(all_senses)),
        ("uniqueSenseIds", len({s["senseId"] for s in all_senses})),
        ("originalSenses", sum(1 for s in all_senses if s["kind"] == "original")),
        ("extendedSenses", sum(1 for s in all_senses if s["kind"] == "extended")),
        ("examplesEn", sum(1 for s in all_senses if s["example"]["en"])),
        ("examplesZh", sum(1 for s in all_senses if s["example"]["zh"])),
        ("multiYearEntries", sum(1 for e in lex["entries"] if len(e["years"]) > 1)),
        ("yearSpread", OrderedDict((str(k), v) for k, v in sorted(Counter(len(e["years"]) for e in lex["entries"]).items()))),
        ("multiSourceEntries", sum(1 for e in lex["entries"] if e["sourceCount"] > 1)),
        ("senseParse", OrderedDict(Counter(s["parse"] for s in all_senses).most_common())),
        ("posTagged", sum(1 for s in all_senses if s["pos"])),
    ])
    out["index"] = OrderedDict([
        ("entries", len(idx["entries"])),
        ("recordToEntry", len(idx["recordToEntry"])),
        ("senseToEntry", len(idx["senseToEntry"])),
        ("byYear", OrderedDict((k, len(v)) for k, v in idx["byYear"].items())),
        ("byPart", OrderedDict((k, len(v)) for k, v in idx["byPart"].items())),
        ("byType", OrderedDict((k, len(v)) for k, v in idx["byType"].items())),
    ])
    reg = res["registry"].to_json()
    st = lambda recs: OrderedDict(sorted(Counter(r["status"] for r in recs).items()))  # noqa: E731
    out["ids"] = OrderedDict([
        ("entries", st(reg["entries"].values())),
        ("records", st(reg["records"].values())),
        ("senses", st([r for lst in reg["senses"].values() for r in lst])),
    ])
    return out


def render_count_report(res, c) -> str:
    L = []
    py = c["perYear"]
    years = list(py.keys())
    T = lambda k: sum(py[y][k] for y in years)  # noqa: E731
    TR = lambda k: sum(py[y]["raw"][k] for y in years)  # noqa: E731
    lx = c["lexicon"]
    ix = c["index"]

    checks = []
    for y in years:
        p = py[y]
        r = p["raw"]
        checks += [
            r["items"] == p["records"] == p["declaredSections"] == p["declaredFooterItems"] == p["lexiconSources"],
            r["senseKeys"] == p["senses"] == p["lexiconSenses"],
            r["extSense"] == p["extendedSenses"],
            r["ex1"] == r["zh1"] == p["originalSenses"] == p["records"],
            r["ex"] == r["zh"] == p["extendedSenses"],
            p["examplesEn"] == p["examplesZh"] == p["senses"] == p["declaredFooterExamples"],
            all(s["declared"] == s["actual"] == s["output"] for s in p["bySection"]),
        ]
    checks += [
        lx["sources"] == lx["uniqueRecordIds"] == T("records") == ix["recordToEntry"],
        lx["senses"] == lx["uniqueSenseIds"] == T("senses") == ix["senseToEntry"],
        lx["entries"] == ix["entries"],
    ]
    all_ok = all(checks)

    L.append("# 數量核對報告（Phase 1）")
    L.append("")
    L.append("> 本報告由 `lab/tools/build_lexicon.py` 自動產生，請勿手動編輯。")
    L.append("> 數字以三種互相獨立的方式取得並交叉比對：")
    L.append("> 1. **文字計數**：直接在原始 HTML 的 `const VOC = {...}` 原始碼中以文字樣式計算 `{ w:`、`sense:`、`ex1:` 等出現次數（不經過解析器）。")
    L.append("> 2. **原檔宣告**：原檔各大題的 `count` 欄位，以及頁尾 `footer`「共 N 條，例句 M 句」。")
    L.append("> 3. **輸出計數**：從轉換後的年度 JSON、整合字庫 `lexicon.json`、索引 `index.json` 重新計算。")
    L.append("")
    L.append(f"## 結論：{'✅ 全部一致，沒有遺漏或多出的詞條、字義、例句' if all_ok else '❌ 有不一致，請見下表'}")
    L.append("")
    L.append(f"- 原始詞卡（原始詞條）：**{T('records')}** 張（{'＋'.join(str(py[y]['records']) for y in years)}）")
    L.append(f"- 字義：**{T('senses')}** 個＝原題義 {T('originalSenses')}＋延伸義 {T('extendedSenses')}")
    L.append(f"- 例句：英文 **{T('examplesEn')}** 句、中文翻譯 **{T('examplesZh')}** 句（每個字義各一組）")
    L.append(f"- 整合詞條：**{lx['entries']}** 個（單字 {lx['words']}、片語 {lx['phrases']}）；其中 {lx['multiSourceEntries']} 個有多個出處、{lx['multiYearEntries']} 個跨年度出現")
    L.append("")

    L.append("## 1. 原始檔案")
    L.append("")
    L.append("| 年度 | 檔案 | 位元組 | SHA-256 | VOC 物件所在行 |")
    L.append("|---|---|---:|---|---|")
    for y in years:
        p = py[y]
        L.append(f"| {y} | `{p['file']}` | {p['bytes']:,} | `{p['sha256']}` | 第 {p['vocLines'][0]}–{p['vocLines'][1]} 行 |")
    L.append("")
    L.append("原始檔僅被讀取，轉換前後 SHA-256 不變（驗證程式會再次比對）。")
    L.append("")

    L.append("## 2. 詞卡（原始詞條）數量")
    L.append("")
    L.append("| 年度 | 文字計數 `{ w:` | 大題 count 合計 | 頁尾宣告 | 年度 JSON 輸出 | 整合字庫出處數 | 結果 |")
    L.append("|---|---:|---:|---:|---:|---:|---|")
    for y in years:
        p = py[y]
        ok = p["raw"]["items"] == p["records"] == p["declaredSections"] == p["declaredFooterItems"] == p["lexiconSources"]
        L.append(f"| {y} | {p['raw']['items']} | {p['declaredSections']} | {p['declaredFooterItems']} | {p['records']} | {p['lexiconSources']} | {_ok(ok)} |")
    L.append(f"| **合計** | **{TR('items')}** | **{T('declaredSections')}** | **{sum(py[y]['declaredFooterItems'] or 0 for y in years)}** | **{T('records')}** | **{T('lexiconSources')}** | |")
    L.append("")

    L.append("## 3. 字義數量")
    L.append("")
    L.append("| 年度 | 文字計數 `sense:` | 其中延伸義 `{ sense:` | 輸出：原題義 | 輸出：延伸義 | 輸出：字義合計 | 整合字庫字義 | 結果 |")
    L.append("|---|---:|---:|---:|---:|---:|---:|---|")
    for y in years:
        p = py[y]
        r = p["raw"]
        ok = r["senseKeys"] == p["senses"] == p["lexiconSenses"] and r["extSense"] == p["extendedSenses"] and (r["senseKeys"] - r["extSense"]) == p["originalSenses"]
        L.append(f"| {y} | {r['senseKeys']} | {r['extSense']} | {p['originalSenses']} | {p['extendedSenses']} | {p['senses']} | {p['lexiconSenses']} | {_ok(ok)} |")
    L.append(f"| **合計** | **{TR('senseKeys')}** | **{TR('extSense')}** | **{T('originalSenses')}** | **{T('extendedSenses')}** | **{T('senses')}** | **{T('lexiconSenses')}** | |")
    L.append("")

    L.append("## 4. 例句數量")
    L.append("")
    L.append("| 年度 | 文字計數 `ex1:`／`zh1:` | 文字計數 `ex:`／`zh:` | 頁尾宣告例句 | 輸出：英文例句 | 輸出：中文翻譯 | 結果 |")
    L.append("|---|---:|---:|---:|---:|---:|---|")
    for y in years:
        p = py[y]
        r = p["raw"]
        ok = (r["ex1"] + r["ex"] == p["examplesEn"]) and (r["zh1"] + r["zh"] == p["examplesZh"]) and p["examplesEn"] == p["declaredFooterExamples"]
        L.append(f"| {y} | {r['ex1']}／{r['zh1']} | {r['ex']}／{r['zh']} | {p['declaredFooterExamples']} | {p['examplesEn']} | {p['examplesZh']} | {_ok(ok)} |")
    L.append(f"| **合計** | **{TR('ex1')}／{TR('zh1')}** | **{TR('ex')}／{TR('zh')}** | **{sum(py[y]['declaredFooterExamples'] or 0 for y in years)}** | **{T('examplesEn')}** | **{T('examplesZh')}** | |")
    L.append("")

    L.append("## 5. 各大題核對")
    L.append("")
    L.append("| 年度 | 大題 | 原檔宣告 count | 解析詞卡數 | 輸出詞卡數 | 結果 |")
    L.append("|---|---|---:|---:|---:|---|")
    for y in years:
        for s in py[y]["bySection"]:
            ok = s["declared"] == s["actual"] == s["output"]
            L.append(f"| {y} | {s['label']} | {s['declared']} | {s['actual']} | {s['output']} | {_ok(ok)} |")
    L.append("")
    L.append("### 第七部分「題幹及文章重點字詞」子分類對應")
    L.append("")
    L.append("| 年度 | 子分類（原文） | 詞卡數 | 對應大題 |")
    L.append("|---|---|---:|---|")
    for y in years:
        for s in py[y]["bySection"]:
            if s["sectionId"] == "s7":
                for g in s["groups"]:
                    L.append(f"| {y} | {g['sub']} | {g['records']} | {g['part']} |")
    L.append("")

    L.append("## 6. 依考卷大題統計（含第七部分對應後）")
    L.append("")
    parts = list(next(iter(py.values()))["byPart"].items())
    L.append("| 年度 | " + " | ".join(v["label"] for _, v in parts) + " | 合計 |")
    L.append("|---|" + "---:|" * (len(parts) + 1))
    for y in years:
        bp = py[y]["byPart"]
        cells = [f"{bp[k]['options']}＋{bp[k]['passage']}" for k, _ in parts]
        tot = sum(bp[k]["options"] + bp[k]["passage"] for k, _ in parts)
        L.append(f"| {y} | " + " | ".join(cells) + f" | {tot} |")
    L.append("")
    L.append("格式：選項字詞＋題幹及文章重點字詞。")
    L.append("")

    L.append("## 7. 每張詞卡的延伸義數量分布")
    L.append("")
    L.append("| 年度 | 1 個延伸義 | 2 個（含補充 1） | 3 個（含補充 1、2） |")
    L.append("|---|---:|---:|---:|")
    for y in years:
        d = py[y]["extDistribution"]
        L.append(f"| {y} | {d.get('1', 0)} | {d.get('2', 0)} | {d.get('3', 0)} |")
    L.append("")

    L.append("## 8. 整合字庫與索引")
    L.append("")
    L.append("| 項目 | 數量 | 核對 |")
    L.append("|---|---:|---|")
    L.append(f"| 整合詞條（entries） | {lx['entries']} | index.entries＝{ix['entries']} {_ok(lx['entries'] == ix['entries'])} |")
    L.append(f"| 　單字（word） | {lx['words']} | |")
    L.append(f"| 　片語（phrase） | {lx['phrases']} | |")
    L.append(f"| 出處（sources＝原始詞條） | {lx['sources']} | 不重複 recordId {lx['uniqueRecordIds']}、index.recordToEntry {ix['recordToEntry']}、各年度合計 {T('records')} {_ok(lx['sources'] == lx['uniqueRecordIds'] == ix['recordToEntry'] == T('records'))} |")
    L.append(f"| 字義（senses） | {lx['senses']} | 不重複 senseId {lx['uniqueSenseIds']}、index.senseToEntry {ix['senseToEntry']}、各年度合計 {T('senses')} {_ok(lx['senses'] == lx['uniqueSenseIds'] == ix['senseToEntry'] == T('senses'))} |")
    L.append(f"| 　原題義 | {lx['originalSenses']} | |")
    L.append(f"| 　延伸義 | {lx['extendedSenses']} | |")
    L.append(f"| 英文例句／中文翻譯 | {lx['examplesEn']}／{lx['examplesZh']} | |")
    L.append(f"| 有多個出處的詞條 | {lx['multiSourceEntries']} | |")
    L.append(f"| 跨年度出現的詞條 | {lx['multiYearEntries']} | 出現年數分布：{'、'.join(f'{k} 年 {v} 個' for k, v in lx['yearSpread'].items())} |")
    L.append(f"| 已解析出詞性的字義 | {lx['posTagged']} | 解析方式：{'、'.join(f'{k} {v}' for k, v in lx['senseParse'].items())} |")
    L.append("")
    L.append("| 字詞細類 | 數量 |")
    L.append("|---|---:|")
    for k, v in lx["subtypes"].items():
        L.append(f"| {k} | {v} |")
    L.append("")
    L.append("索引分組數量：")
    L.append("")
    L.append("- 依年度：" + "、".join(f"{k} 年 {v} 個詞條" for k, v in ix["byYear"].items()))
    L.append("- 依大題：" + "、".join(f"{k} {v}" for k, v in ix["byPart"].items()))
    L.append("- 依類型：" + "、".join(f"{k} {v}" for k, v in ix["byType"].items()))
    L.append("")

    ids = c["ids"]
    fmt = lambda d: "、".join(f"{ {'active': '使用中', 'retired': '已停用'}.get(k, k)} {v}" for k, v in d.items())  # noqa: E731
    L.append("## 9. ID 登錄表狀態（`lab/data/id-registry.json`）")
    L.append("")
    L.append("| 種類 | 狀態 | 核對 |")
    L.append("|---|---|---|")
    L.append(f"| 整合詞條 ID | {fmt(ids['entries'])} | 使用中數量＝整合詞條 {_ok(ids['entries'].get('active', 0) == lx['entries'])} |")
    L.append(f"| 原始詞條 ID | {fmt(ids['records'])} | 使用中數量＝原始詞卡 {_ok(ids['records'].get('active', 0) == T('records'))} |")
    L.append(f"| 字義 ID | {fmt(ids['senses'])} | 使用中數量＝字義 {_ok(ids['senses'].get('active', 0) == T('senses'))} |")
    L.append("")
    L.append("重新執行轉換程式時，會先查登錄表沿用既有 ID；原始檔不再出現的資料，其 ID 標記為「已停用」並永不重用。")
    L.append("")
    return "\n".join(L) + "\n"


def render_quality_report(res, c) -> str:
    issues = res["issues"].items
    by_code = {}
    for it in issues:
        by_code.setdefault(it["code"], []).append(it)
    sev_of = {}
    for it in issues:
        sev_of.setdefault(it["code"], it["severity"])
    sev_count = Counter(it["severity"] for it in issues)
    L = []
    L.append("# 資料遺漏、重複及異常檢查報告（Phase 1）")
    L.append("")
    L.append("> 本報告由 `lab/tools/build_lexicon.py` 自動產生，請勿手動編輯。")
    L.append("> 轉換程式**只回報、不修改**原始資料；所有原文均逐字保留在 JSON 中。")
    L.append("")
    L.append("嚴重度說明：")
    L.append("")
    L.append("- **錯誤**：資料遺漏或數量不一致，必須處理。")
    L.append("- **警告**：可能的輸入錯誤，建議 Howard 回原始檔人工確認。")
    L.append("- **說明**：資料特性紀錄（例如跨年度重複），不需修正。")
    L.append("")
    L.append(f"## 摘要：錯誤 {sev_count.get('error', 0)}、警告 {sev_count.get('warning', 0)}、說明 {sev_count.get('info', 0)}")
    L.append("")
    if sev_count.get("error", 0) == 0:
        L.append("**沒有任何資料遺漏或數量不一致。**")
        L.append("")
    L.append("| # | 類別 | 檢查項目 | 嚴重度 | 筆數 | 處理方式 |")
    L.append("|---:|---|---|---|---:|---|")
    known = set()
    for i, (code, cat, title, handling) in enumerate(CHECKS, 1):
        known.add(code)
        n = len(by_code.get(code, []))
        sev = SEVERITY_LABEL.get(sev_of.get(code, ""), "—") if n else "—"
        L.append(f"| {i} | {cat} | {title} | {sev} | {n} | {handling} |")
    for code in by_code:
        if code not in known:
            L.append(f"| — | 其他 | {code} | {SEVERITY_LABEL[sev_of[code]]} | {len(by_code[code])} | |")
    L.append("")
    L.append("> 另由驗證程式 `lab/tools/verify_lexicon.py` 檢查 ID 唯一性、參照完整性、原始檔未被修改、")
    L.append("> 以及「由 JSON 反向重建原始 VOC 資料，與原始 HTML 逐字比對」，結果見 `lab/docs/reports/test-report.md`。")
    L.append("")

    order = [code for code, *_ in CHECKS] + [c for c in by_code if c not in known]
    titles = {code: title for code, _, title, _ in CHECKS}
    n_sec = 0
    for code in order:
        items = by_code.get(code)
        if not items:
            continue
        n_sec += 1
        L.append(f"## {n_sec}. {titles.get(code, code)}（{SEVERITY_LABEL[items[0]['severity']]}，{len(items)} 筆）")
        L.append("")
        L.append("| # | 年度 | 位置 | 說明 | 相關 ID／內容 |")
        L.append("|---:|---|---|---|---|")
        for i, it in enumerate(items, 1):
            loc = ""
            if it.get("file") and it.get("line"):
                loc = f"{it['file']}:{it['line']}"
            elif it.get("line"):
                loc = f"第 {it['line']} 行"
            if it.get("path"):
                loc = (loc + " " if loc else "") + f"`{it['path']}`"
            rel = it.get("value") or it.get("entryId") or ""
            if it.get("entryId") and it.get("value"):
                rel = f"{it['entryId']}：{it['value']}"
            L.append(f"| {i} | {it.get('year', '')} | {_md_escape(loc)} | {_md_escape(it['message'])} | {_md_escape(rel)} |")
        L.append("")
    return "\n".join(L) + "\n"


def render_reports(res) -> "OrderedDict[str, str]":
    c = compute_counts(res)
    out = OrderedDict()
    out["lab/docs/reports/count-report.md"] = render_count_report(res, c)
    out["lab/docs/reports/quality-report.md"] = render_quality_report(res, c)
    sev = Counter(i["severity"] for i in res["issues"].items)
    build = OrderedDict([
        ("schemaVersion", res["lexicon"]["schemaVersion"]),
        ("counts", c),
        ("issueSummary", OrderedDict([("error", sev.get("error", 0)), ("warning", sev.get("warning", 0)),
                                      ("info", sev.get("info", 0)),
                                      ("byCode", OrderedDict(Counter(i["code"] for i in res["issues"].items).most_common()))])),
        ("issues", res["issues"].items),
    ])
    out["lab/docs/reports/build-report.json"] = json.dumps(build, ensure_ascii=False, indent=2) + "\n"
    return out
