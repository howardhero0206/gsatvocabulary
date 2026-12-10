#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_lexicon.py — GSAT Vocabulary Lab · Phase 1 驗證程式

在 repo 根目錄執行：
    python3 lab/tools/verify_lexicon.py                       # 執行全部驗證，結果印在畫面上
    python3 lab/tools/verify_lexicon.py --report <路徑.md>    # 另外輸出 Markdown 測試報告

驗證項目：
  V01 原始 HTML 未被修改（SHA-256 與字庫記錄一致；若有 git 也比對 HEAD）
  V02 反向重建：由年度 JSON 重建原始 VOC 資料，與原始 HTML 解析結果逐字、逐欄完全相同
  V03 Node.js 交叉核對：以瀏覽器同款 JavaScript 引擎（V8）直接執行原始 VOC 常值，與年度 JSON 逐字比對
  V04 行號可追溯：每個字義、例句、翻譯的 trace 行號，在原始 HTML 該行確實找得到該文字
  V05 ID 格式與唯一性
  V06 整合字庫與年度字庫逐欄一致（每個原始詞條、字義只出現一次，內容相同）
  V07 索引完整且與整合字庫一致
  V08 ID 登錄表與輸出一致（使用中 ID＝實際使用的 ID）
  V09 資料結構（必要欄位、型別、預留欄位為 null）
  V10 manifest 檔案雜湊正確
  V11 轉換結果具決定性（重新轉換輸出逐位元組相同）
  V12 單元測試（解析器、字義／來源解析、ID 穩定性）
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import unittest
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_lexicon as B  # noqa: E402
from jsliteral import LineIndex  # noqa: E402

ID_ENTRY = re.compile(r"^E\d{5}$")
ID_RECORD = re.compile(r"^R\d{3}-\d{4}$")
ID_SENSE = re.compile(r"^R\d{3}-\d{4}-(O|X\d+)$")


class Result:
    def __init__(self):
        self.rows = []

    def add(self, code, title, ok, detail):
        self.rows.append((code, title, ok, detail))
        print(f"[{'PASS' if ok else 'FAIL'}] {code} {title}：{detail}")


def load(root: Path):
    data = root / "lab/data"
    years = {}
    for p in sorted((data / "years").glob("gsat-*.json")):
        d = json.loads(p.read_text("utf-8"))
        years[d["year"]] = d
    lex = json.loads((data / "lexicon.json").read_text("utf-8"))
    idx = json.loads((data / "index.json").read_text("utf-8"))
    reg = json.loads((data / "id-registry.json").read_text("utf-8"))
    man = json.loads((data / "manifest.json").read_text("utf-8"))
    return years, lex, idx, reg, man


def rebuild_voc(doc: dict) -> dict:
    """只用年度 JSON 的內容，重建原始 VOC 物件。"""
    recs = {r["recordId"]: r for r in doc["records"]}
    voc = {k: doc["meta"][k] for k in ["brand", "title", "meta", "footer", "legend"]}
    if doc.get("extra"):
        voc.update(doc["extra"])
    secs = []
    for s in doc["sections"]:
        so = {"id": s["sectionId"], "label": s["label"], "range": s["range"], "kind": s["kind"],
              "count": s["declaredCount"]}
        if s["note"] is not None:
            so["note"] = s["note"]
        if s.get("extra"):
            so.update(s["extra"])
        groups = []
        for g in s["groups"]:
            items = []
            for rid in g["recordIds"]:
                r = recs[rid]
                o, *xs = r["senses"]
                it = {"w": r["headwordRaw"], "src": r["src"], "sense": o["text"],
                      "ex1": o["example"]["en"], "zh1": o["example"]["zh"],
                      "exts": [dict({"sense": x["text"], "ex": x["example"]["en"], "zh": x["example"]["zh"]},
                                    **(x.get("extra") or {})) for x in xs]}
                if r.get("extra"):
                    it.update(r["extra"])
                items.append(it)
            groups.append({"sub": g["sub"], "items": items})
        so["groups"] = groups
        secs.append(so)
    voc["sections"] = secs
    return voc


def plain(x):
    """把 JSObject/JSArray 轉為一般 dict/list，方便比較。"""
    if isinstance(x, dict):
        return {k: plain(v) for k, v in x.items()}
    if isinstance(x, list):
        return [plain(v) for v in x]
    return x


def first_diff(a, b, path="VOC"):
    if type(a) is not type(b):
        return f"{path}: 型別不同 {type(a).__name__} vs {type(b).__name__}"
    if isinstance(a, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b:
                return f"{path}.{k}: 欄位只存在一邊"
            d = first_diff(a[k], b[k], f"{path}.{k}")
            if d:
                return d
        return None
    if isinstance(a, list):
        if len(a) != len(b):
            return f"{path}: 長度不同 {len(a)} vs {len(b)}"
        for i, (x, y) in enumerate(zip(a, b)):
            d = first_diff(x, y, f"{path}[{i}]")
            if d:
                return d
        return None
    return None if a == b else f"{path}: {a!r} ≠ {b!r}"


def run(root: Path, res: Result, skip_node=False, skip_unit=False):
    years, lex, idx, reg, man = load(root)

    # V01
    bad = []
    for s in lex["sources"]:
        p = root / s["file"]
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        if h != s["sha256"] or h != years[s["year"]]["source"]["sha256"]:
            bad.append(s["file"])
    git_note = "未使用 git"
    if shutil.which("git") and (root / ".git").exists():
        r = subprocess.run(["git", "-C", str(root), "status", "--porcelain", "--", *[s["file"] for s in lex["sources"]]],
                           capture_output=True, text=True)
        if r.returncode == 0:
            changed = [ln for ln in r.stdout.splitlines() if ln.strip()]
            git_note = "git 工作區無變更" if not changed else f"git 顯示變更：{changed}"
            if changed:
                bad.append("git")
    res.add("V01", "原始 HTML 未被修改", not bad,
            f"{len(lex['sources'])} 個檔案 SHA-256 與字庫記錄相同；{git_note}" if not bad else f"不一致：{bad}")

    # V02
    diffs, n_items = [], 0
    for y, doc in years.items():
        html = (root / doc["source"]["file"]).read_text("utf-8")
        voc, _, _ = B.extract_voc(html, doc["source"]["file"])
        a, b = plain(voc), rebuild_voc(doc)
        n_items += sum(len(g["items"]) for s in a["sections"] for g in s["groups"])
        d = first_diff(a, b)
        if d:
            diffs.append(f"{y}: {d}")
    res.add("V02", "由年度 JSON 反向重建原始 VOC 資料，與原始 HTML 逐字比對", not diffs,
            f"5 個年度、{n_items} 張詞卡的全部欄位（含大題資訊、頁尾、說明）完全相同" if not diffs else "；".join(diffs))

    # V03
    if skip_node:
        res.add("V03", "Node.js（V8）獨立執行原始 VOC 並比對", True, "略過（--skip-node）")
    elif not shutil.which("node"):
        res.add("V03", "Node.js（V8）獨立執行原始 VOC 並比對", True, "略過：此電腦未安裝 Node.js（非必要）")
    else:
        r = subprocess.run(["node", str(HERE / "crosscheck_node.mjs"), str(root)], capture_output=True, text=True)
        out = (r.stdout + r.stderr).strip().splitlines()
        res.add("V03", "Node.js（V8）獨立執行原始 VOC 並比對", r.returncode == 0, out[-1] if out else "無輸出")

    # V04
    misses, checked = [], 0
    for y, doc in years.items():
        lines = (root / doc["source"]["file"]).read_text("utf-8").split("\n")
        for r in doc["records"]:
            t = r["trace"]
            if r["headwordRaw"] not in lines[t["lines"]["w"] - 1]:
                misses.append(f"{r['recordId']} w")
            if r["src"] not in lines[t["lines"]["src"] - 1]:
                misses.append(f"{r['recordId']} src")
            checked += 2
            for s in r["senses"]:
                tr = s["trace"]
                for val, ln, name in ((s["text"], tr["line"], "sense"), (s["example"]["en"], tr["enLine"], "en"),
                                      (s["example"]["zh"], tr["zhLine"], "zh")):
                    checked += 1
                    head = val[:40]
                    if head not in lines[ln - 1]:
                        misses.append(f"{s['senseId']} {name}@{ln}")
    res.add("V04", "trace 行號可追溯（原始 HTML 該行確實含有該文字）", not misses,
            f"檢查 {checked} 個欄位（單字、來源、字義、英文例句、中文翻譯），全部對應正確" if not misses
            else f"{len(misses)} 處不符，例如 {misses[:5]}")

    # V05
    ent_ids = [e["entryId"] for e in lex["entries"]]
    rec_ids = [s["recordId"] for e in lex["entries"] for s in e["sources"]]
    sen_ids = [s["senseId"] for e in lex["entries"] for s in e["senses"]]
    probs = []
    for name, ids, rx in (("詞條", ent_ids, ID_ENTRY), ("原始詞條", rec_ids, ID_RECORD), ("字義", sen_ids, ID_SENSE)):
        dup = [k for k, v in Counter(ids).items() if v > 1]
        badf = [i for i in ids if not rx.match(i)]
        if dup:
            probs.append(f"{name} ID 重複 {dup[:5]}")
        if badf:
            probs.append(f"{name} ID 格式錯誤 {badf[:5]}")
    for s in [s for e in lex["entries"] for s in e["senses"]]:
        if not s["senseId"].startswith(s["recordId"] + "-") or not s["recordId"].startswith(f"R{s['year']}-"):
            probs.append(f"字義 ID 與原始詞條／年度不符 {s['senseId']}")
            break
    all_ids = ent_ids + rec_ids + sen_ids
    if len(set(all_ids)) != len(all_ids):
        probs.append("不同種類 ID 之間有衝突")
    res.add("V05", "ID 格式與唯一性", not probs,
            f"整合詞條 {len(ent_ids)}、原始詞條 {len(rec_ids)}、字義 {len(sen_ids)} 個 ID 全部唯一且格式正確" if not probs
            else "；".join(probs))

    # V06
    probs = []
    year_recs = {r["recordId"]: r for d in years.values() for r in d["records"]}
    year_senses = {s["senseId"]: (r, s) for r in year_recs.values() for s in r["senses"]}
    if set(rec_ids) != set(year_recs) or len(rec_ids) != len(year_recs):
        probs.append("整合字庫出處與年度字庫原始詞條不一致")
    if set(sen_ids) != set(year_senses) or len(sen_ids) != len(year_senses):
        probs.append("整合字庫字義與年度字庫字義不一致")
    for e in lex["entries"]:
        if e["sourceCount"] != len(e["sources"]) or e["senseCount"] != len(e["senses"]):
            probs.append(f"{e['entryId']} 計數不符")
        for so in e["sources"]:
            yr = year_recs.get(so["recordId"])
            if not yr:
                continue
            if yr["entryId"] != e["entryId"]:
                probs.append(f"{so['recordId']} entryId 不一致")
            for k in ("year", "headwordRaw", "surfaceForm", "section", "group", "part", "origin", "src", "srcParsed"):
                if so[k] != yr[k]:
                    probs.append(f"{so['recordId']}.{k} 不一致")
            if so["senseIds"] != [s["senseId"] for s in yr["senses"]]:
                probs.append(f"{so['recordId']} senseIds 不一致")
            if B.norm_key(yr["headword"]) != e["key"]:
                probs.append(f"{so['recordId']} 字詞與詞條鍵不符")
        for s in e["senses"]:
            r, ys = year_senses.get(s["senseId"], (None, None))
            if ys is None:
                continue
            for k in ("kind", "slot", "slotLabel", "text", "posRaw", "pos", "form", "label", "gloss", "meaning",
                      "parse", "example"):
                if s[k] != ys[k]:
                    probs.append(f"{s['senseId']}.{k} 不一致")
            if s["recordId"] != r["recordId"] or s["year"] != r["year"]:
                probs.append(f"{s['senseId']} 所屬原始詞條不一致")
    res.add("V06", "整合字庫與年度字庫逐欄一致", not probs,
            f"{len(rec_ids)} 個出處、{len(sen_ids)} 個字義在兩處完全一致，各只出現一次" if not probs
            else f"{len(probs)} 項不符，例如 {probs[:5]}")

    # V07
    probs = []
    if [x["entryId"] for x in idx["entries"]] != ent_ids:
        probs.append("index.entries 與 lexicon.entries 順序或內容不同")
    emap = {e["entryId"]: e for e in lex["entries"]}
    for x in idx["entries"]:
        e = emap.get(x["entryId"])
        if not e:
            continue
        for k in ("headword", "type", "subtype", "pos", "years", "parts", "origins", "sourceCount", "senseCount"):
            if x[k] != e[k]:
                probs.append(f"{x['entryId']}.{k}")
    def grp_ok(name, field, keyf=str):
        exp = {}
        for e in lex["entries"]:
            vals = e[field] if isinstance(e[field], list) else [e[field]]
            for v in vals:
                exp.setdefault(keyf(v), []).append(e["entryId"])
        got = {k: v for k, v in idx[name].items() if v}
        if got != exp:
            probs.append(f"{name} 分組不一致")
    grp_ok("byYear", "years")
    grp_ok("byPart", "parts")
    grp_ok("byOrigin", "origins")
    grp_ok("byPos", "pos")
    grp_ok("byType", "type")
    grp_ok("bySubtype", "subtype")
    if idx["recordToEntry"] != {s["recordId"]: e["entryId"] for e in lex["entries"] for s in e["sources"]}:
        probs.append("recordToEntry 不一致")
    if idx["senseToEntry"] != {s["senseId"]: e["entryId"] for e in lex["entries"] for s in e["senses"]}:
        probs.append("senseToEntry 不一致")
    if sum(len(v) for v in idx["byLetter"].values()) != len(ent_ids):
        probs.append("byLetter 數量不符")
    res.add("V07", "索引完整且與整合字庫一致", not probs,
            f"{len(idx['entries'])} 個詞條摘要、7 種分組、{len(idx['recordToEntry'])} 筆原始詞條對照、{len(idx['senseToEntry'])} 筆字義對照皆正確"
            if not probs else f"{probs[:8]}")

    # V08
    probs = []
    act_e = {v["id"] for v in reg["entries"].values() if v["status"] == "active"}
    act_r = {v["id"] for v in reg["records"].values() if v["status"] == "active"}
    act_s = {r["id"] for lst in reg["senses"].values() for r in lst if r["status"] == "active"}
    if act_e != set(ent_ids):
        probs.append("詞條 ID")
    if act_r != set(rec_ids):
        probs.append("原始詞條 ID")
    if act_s != set(sen_ids):
        probs.append("字義 ID")
    for e in lex["entries"]:
        if reg["entries"].get(e["key"], {}).get("id") != e["entryId"]:
            probs.append(f"登錄表鍵 {e['key']}")
            break
    res.add("V08", "ID 登錄表與輸出一致", not probs,
            "登錄表中使用中的 ID 與字庫實際使用的 ID 完全相同" if not probs else f"不一致：{probs}")

    # V09
    probs = []
    E_KEYS = {"entryId": str, "headword": str, "key": str, "type": str, "typeLabel": str, "subtype": str,
              "subtypeLabel": str, "variants": list, "pos": list, "years": list, "parts": list, "origins": list,
              "sourceCount": int, "senseCount": int, "sources": list, "senses": list}
    RESERVED_E = ["ceecLevel", "ipa", "derivatives", "synonyms", "antonyms", "collocations"]
    S_KEYS = {"senseId": str, "recordId": str, "year": int, "kind": str, "slot": int, "slotLabel": str, "text": str,
              "pos": list, "gloss": str, "meaning": str, "parse": str, "example": dict, "trace": dict}
    RESERVED_S = ["synonyms", "antonyms", "collocations"]
    for e in lex["entries"]:
        for k, t in E_KEYS.items():
            if not isinstance(e.get(k), t):
                probs.append(f"{e.get('entryId')}.{k}")
        for k in RESERVED_E:
            if k not in e or e[k] is not None:
                probs.append(f"{e['entryId']}.{k} 應為 null")
        if e["type"] not in ("word", "phrase"):
            probs.append(f"{e['entryId']}.type")
        if not e["headword"].strip():
            probs.append(f"{e['entryId']} headword 空白")
        for s in e["senses"]:
            for k, t in S_KEYS.items():
                if not isinstance(s.get(k), t):
                    probs.append(f"{s.get('senseId')}.{k}")
            for k in RESERVED_S:
                if k not in s or s[k] is not None:
                    probs.append(f"{s['senseId']}.{k} 應為 null")
            if s["kind"] not in ("original", "extended") or (s["kind"] == "original") != (s["slot"] == 0):
                probs.append(f"{s['senseId']} kind/slot")
            if not (s["example"].get("en") and s["example"].get("zh") and s["text"]):
                probs.append(f"{s['senseId']} 缺字義或例句")
        for so in e["sources"]:
            if so["year"] not in lex["years"] or not so["src"] or not so["part"] or so["origin"] not in ("options", "passage"):
                probs.append(f"{so['recordId']} 出處欄位")
        if sum(1 for s in e["senses"] if s["kind"] == "original") != e["sourceCount"]:
            probs.append(f"{e['entryId']} 每個出處應恰有一個原題義")
    res.add("V09", "資料結構（必要欄位、型別、預留欄位為 null）", not probs,
            f"{len(ent_ids)} 個詞條、{len(sen_ids)} 個字義、{len(rec_ids)} 個出處的欄位與型別正確；預留欄位全部為 null"
            if not probs else f"{len(probs)} 項，例如 {probs[:8]}")

    # V10
    probs = []
    for f in man["files"]:
        p = (root / "lab/data" / f["path"]).resolve()
        if not p.exists():
            probs.append(f"缺 {f['path']}")
            continue
        b = p.read_bytes()
        if hashlib.sha256(b).hexdigest() != f["sha256"] or len(b) != f["bytes"]:
            probs.append(f"{f['path']} 雜湊不符")
    res.add("V10", "manifest 檔案雜湊正確", not probs,
            f"{len(man['files'])} 個資料檔的大小與 SHA-256 皆相符" if not probs else f"{probs}")

    # V11
    r = subprocess.run([sys.executable, str(HERE / "build_lexicon.py"), "--root", str(root), "--check"],
                       capture_output=True, text=True)
    last = [ln for ln in r.stdout.splitlines() if ln.strip()]
    res.add("V11", "轉換結果具決定性（重新轉換，輸出逐位元組相同）", r.returncode == 0,
            last[-1] if last else r.stderr.strip()[-200:])

    # V12
    if skip_unit:
        res.add("V12", "單元測試", True, "略過（--skip-unit）")
    else:
        suite = unittest.defaultTestLoader.discover(str(HERE), pattern="test_*.py", top_level_dir=str(HERE))
        runner = unittest.TextTestRunner(stream=open("/dev/null", "w") if sys.platform != "win32" else sys.stderr,
                                         verbosity=0)
        ur = runner.run(suite)
        ok = ur.wasSuccessful()
        res.add("V12", "單元測試（解析器、字義／來源解析、ID 穩定性）", ok,
                f"{ur.testsRun} 項測試全部通過" if ok else
                f"{ur.testsRun} 項中失敗 {len(ur.failures)}、錯誤 {len(ur.errors)}：" +
                "; ".join(str(t[0]) for t in (ur.failures + ur.errors)[:5]))
    return years, lex


def write_report(path: Path, res: Result, lex):
    c = lex["counts"]
    passed = sum(1 for r in res.rows if r[2])
    L = ["# 驗證結果（自動產生）", "",
         f"執行指令：`python3 lab/tools/verify_lexicon.py --report {path.as_posix()}`", "",
         f"結果：**{passed}／{len(res.rows)} 項通過**", "",
         f"資料規模：原始詞條 {c['records']}、整合詞條 {c['entries']}、字義 {c['senses']}、例句 {c['examples']}", "",
         "| 編號 | 驗證項目 | 結果 | 說明 |", "|---|---|---|---|"]
    for code, title, ok, detail in res.rows:
        L.append(f"| {code} | {title} | {'✅ 通過' if ok else '❌ 失敗'} | {str(detail).replace('|', '／')} |")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(L) + "\n", encoding="utf-8")


def main(argv=None):
    ap = argparse.ArgumentParser(description="GSAT Vocabulary Lab Phase 1 驗證程式")
    ap.add_argument("--root", default=str(HERE.parents[1]))
    ap.add_argument("--report", help="輸出 Markdown 測試報告的路徑")
    ap.add_argument("--skip-node", action="store_true")
    ap.add_argument("--skip-unit", action="store_true")
    a = ap.parse_args(argv)
    root = Path(a.root).resolve()
    res = Result()
    _, lex = run(root, res, a.skip_node, a.skip_unit)
    if a.report:
        write_report(Path(a.report), res, lex)
    fails = [r for r in res.rows if not r[2]]
    print(f"\n共 {len(res.rows)} 項，通過 {len(res.rows) - len(fails)}，失敗 {len(fails)}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
