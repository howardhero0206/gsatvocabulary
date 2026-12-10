#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_lexicon.py — GSAT Vocabulary Lab · Phase 1 資料轉換程式

從 repo 根目錄的原始學測單字 HTML（111gsat.html … 115gsat.html）擷取 `const VOC = {...}`
字庫資料，轉換為統一、可追溯的 JSON 字庫：

    lab/data/years/gsat-<年度>.json   各年度字庫（保留原檔結構、順序與行號）
    lab/data/lexicon.json             整合字庫（相同字詞跨年度合併為一個詞條，字義與出處全部分開保存）
    lab/data/index.json               索引
    lab/data/manifest.json            版本、雜湊與數量
    lab/data/id-registry.json         ID 登錄表（讓重新轉換時 ID 永久不變）
    lab/docs/reports/*.md / *.json    數量核對報告、資料品質（遺漏／重複／異常）報告

原則：
  * 只讀取原始 HTML，絕不修改。
  * 所有原始文字（單字、來源、字義、例句、翻譯）逐字保留；解析出的詞性等欄位只是輔助，
    原始字串永遠保存在 text / src / headwordRaw 等欄位。
  * 不合併、不刪除、不杜撰任何字義；無可靠資料的欄位一律為 null。
  * 不執行原始檔中的 JavaScript（見 jsliteral.py）。
  * 輸出內容具決定性：相同輸入 → 位元組完全相同的輸出（沒有時間戳記）。

用法（在 repo 根目錄）：
    python3 lab/tools/build_lexicon.py            # 轉換並寫入輸出
    python3 lab/tools/build_lexicon.py --check    # 只檢查輸出是否與目前原始檔一致（不寫檔）

只需 Python 3.9 以上標準函式庫。
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
import re
import sys
import unicodedata
from collections import Counter, OrderedDict, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from jsliteral import JSArray, JSObject, LineIndex, parse_literal  # noqa: E402

SCHEMA_VERSION = "1.0.0"
DATA_VERSION = "1.0.0"
DATASET = "gsat"
GENERATOR = "lab/tools/build_lexicon.py"
SOURCE_FILE_RE = re.compile(r"^(\d{3})gsat\.html$")

# ---------------------------------------------------------------------------
# 大題（考卷題型）定義
# ---------------------------------------------------------------------------
PARTS = [
    {"code": "vocab", "no": 1, "label": "詞彙題"},
    {"code": "cloze", "no": 2, "label": "綜合測驗"},
    {"code": "wordbank", "no": 3, "label": "文意選填"},
    {"code": "structure", "no": 4, "label": "篇章結構"},
    {"code": "reading", "no": 5, "label": "閱讀測驗"},
    {"code": "mixed", "no": 6, "label": "混合題"},
]
PART_BY_LABEL = {p["label"]: p for p in PARTS}
PASSAGE_SECTION_LABEL = "題幹及文章重點字詞"
ORIGINS = {
    "options": "選項字詞",
    "passage": "題幹及文章重點字詞",
}

# ---------------------------------------------------------------------------
# 原始資料欄位定義
# ---------------------------------------------------------------------------
TOP_KEYS = ["brand", "title", "meta", "footer", "legend", "sections"]
SECTION_KEYS = ["id", "label", "range", "kind", "count", "groups", "note"]
GROUP_KEYS = ["sub", "items"]
ITEM_KEYS = ["w", "src", "sense", "ex1", "zh1", "exts"]
ITEM_REQUIRED = ["w", "src", "sense", "ex1", "zh1"]
LEGACY_ITEM_KEYS = ["ext", "ex2", "zh2"]  # 原網頁程式碼支援的舊格式（exts 不存在時使用）
EXT_KEYS = ["sense", "ex", "zh"]
SLOT_LABELS = {0: "原題義", 1: "延伸義", 2: "補充 1", 3: "補充 2"}


def slot_label(slot: int) -> str:
    return SLOT_LABELS.get(slot, f"補充 {slot - 1}")


# ---------------------------------------------------------------------------
# 詞性與語法標籤解析
# ---------------------------------------------------------------------------
POS_ATOMS = [
    ("linking v.", "linking-v"),
    ("p.p.", "pp"),
    ("adj.", "adj"),
    ("adv.", "adv"),
    ("prep.", "prep"),
    ("conj.", "conj"),
    ("pron.", "pron"),
    ("det.", "det"),
    ("phr.", "phr"),
    ("aux.", "aux"),
    ("interj.", "interj"),
    ("vt.", "vt"),
    ("vi.", "vi"),
    ("v.", "v"),
    ("n.", "n"),
    ("idiom", "idiom"),
]
POS_CODE = dict(POS_ATOMS)
_ATOM_RE = "|".join(re.escape(a) for a, _ in POS_ATOMS)
POS_EXPR = rf"(?:{_ATOM_RE})(?:(?:\s*/\s*|\s*\+\s*|\s+)(?:{_ATOM_RE}))*"
POS_FIRST_RE = re.compile(rf"^(?P<pos>{POS_EXPR})(?=\s|[(（]|$)\s*(?P<rest>.*)$", re.S)
FORM_POS_RE = re.compile(
    rf"^(?P<form>[A-Za-z][A-Za-z'’\-–.()/ ]*?)\s+(?P<pos>{POS_EXPR})(?=\s|[(（]|$)\s*(?P<rest>.*)$", re.S
)
POS_TOKEN_RE = re.compile(_ATOM_RE)
GRAMMAR_LABELS = [
    "過去完成進行式", "現在完成進行式", "過去觀點下的未來", "被動進行形式", "過去完成式",
    "使役句型", "假設語氣", "被動語態", "關係詞組", "動詞片語", "句型",
]
PATTERN_LABELS = set(GRAMMAR_LABELS) - {"動詞片語"}
LABEL_RE = re.compile(r"^(?P<label>" + "|".join(map(re.escape, GRAMMAR_LABELS)) + r")(?:\s+|；|$)(?P<rest>.*)$", re.S)
CJK_CLASS = "\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef"
FORM_LEAD_RE = re.compile(rf"^(?P<form>[^{CJK_CLASS}]+?)\s*(?P<rest>[{CJK_CLASS}].*)?$", re.S)
MEANING_SPLIT_RE = re.compile(r"[；：](?=\s*[A-Za-z])")


def norm_key(s: str) -> str:
    """合併用的正規化鍵：NFKC、彎引號轉直引號、小寫、合併空白。只用於比對，不改變顯示文字。"""
    s = unicodedata.normalize("NFKC", s)
    s = s.replace("’", "'").replace("‘", "'")
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s


def pos_tags(pos_raw: str) -> list[str]:
    tags: list[str] = []
    for m in POS_TOKEN_RE.finditer(pos_raw):
        code = POS_CODE[m.group(0)]
        if code not in tags:
            tags.append(code)
    return tags


def main_meaning(gloss: str) -> str:
    """gloss 中第一個「後面接英文」的「；」或「：」之前的文字（常見格式：中文字義；英文搭配）。"""
    m = MEANING_SPLIT_RE.search(gloss)
    return gloss[: m.start()].strip() if m else gloss.strip()


def parse_sense(text: str, kind: str, headword_keys: set[str]) -> dict:
    """解析字義字串（僅輔助；原文保留在 text）。

    parse 取值：
      pos        以詞性開頭，例如 "vt./vi. 推進、前進"
      form+pos   以其他字形＋詞性開頭（延伸義），例如 "possibility n. 可能性"
      label      以語法標籤開頭，例如 "句型 過去曾經是"
      form       以英文片語開頭、無詞性（延伸義），例如 "be identical to 與…相同"
      raw        無法解析，僅保留原文
    """
    t = text.strip()
    out = {"posRaw": None, "pos": [], "form": None, "label": None, "gloss": t, "meaning": t, "parse": "raw"}
    m = POS_FIRST_RE.match(t)
    if m:
        out.update(posRaw=m.group("pos"), pos=pos_tags(m.group("pos")), gloss=m.group("rest").strip(), parse="pos")
    else:
        m = LABEL_RE.match(t)
        if m:
            out.update(label=m.group("label"), gloss=m.group("rest").strip(), parse="label")
        elif kind == "extended":
            m = FORM_POS_RE.match(t)
            if m:
                out.update(
                    form=m.group("form").strip(), posRaw=m.group("pos"), pos=pos_tags(m.group("pos")),
                    gloss=m.group("rest").strip(), parse="form+pos",
                )
            else:
                m = FORM_LEAD_RE.match(t)
                if m and m.group("form").strip():
                    out.update(form=m.group("form").strip(), gloss=(m.group("rest") or "").lstrip("；：").strip(), parse="form")
    # 同一字義字串中以「；」分隔、又直接以詞性開頭的段落（如 "n. 附件；adj. 附屬的"），其詞性屬於同一字形；
    # 一旦遇到「其他字形＋詞性」的段落（如 "；antiquity n. 古代"）就停止，避免把別的字形的詞性算進來。
    if out["pos"]:
        for seg in re.split(r"[；;]", out["gloss"])[1:]:
            seg = seg.strip()
            m2 = POS_FIRST_RE.match(seg)
            if m2:
                for t in pos_tags(m2.group("pos")):
                    if t not in out["pos"]:
                        out["pos"].append(t)
            elif FORM_POS_RE.match(seg):
                break
    if out["form"] is not None and norm_key(out["form"]) in headword_keys:
        out["formIsHeadword"] = True
    out["meaning"] = main_meaning(out["gloss"]) if out["gloss"] else ""
    return out


# ---------------------------------------------------------------------------
# 來源代碼解析
# ---------------------------------------------------------------------------
D = "[–-]"  # 原始資料使用 en dash（–），也接受連字號
SRC_PATTERNS = [
    ("question-option", re.compile(r"^(?P<q>\d+)(?P<opt>[A-J])$")),
    ("group-paragraph", re.compile(rf"^(?P<a>\d+){D}(?P<b>\d+) P(?P<para>\d+)$")),
    ("group-option", re.compile(rf"^(?P<a>\d+){D}(?P<b>\d+) 選項 (?P<opt>[A-J])(?:\((?P<ans>\d+)\))?$")),
    ("group-option", re.compile(rf"^(?P<a>\d+){D}(?P<b>\d+) 選(?P<opt>[A-J])$")),
    ("question-options", re.compile(rf"^Q(?P<q>\d+)(?P<o1>[A-J]){D}(?P<o2>[A-J])$")),
    ("question-scope", re.compile(rf"^Q(?P<a>\d+)(?:{D}(?P<b>\d+))? (?P<scope>\S.*)$")),
    ("group-passage", re.compile(rf"^(?P<a>\d+){D}(?P<b>\d+) (?P<pp>[A-Z]) (?P<title>\S.*)$")),
    ("group-scope", re.compile(rf"^(?P<a>\d+){D}(?P<b>\d+) (?P<scope>\S.*)$")),
]
SRC_PATTERN_LABELS = {
    "question-option": "單題選項（如 1A）",
    "group-paragraph": "題組段落（如 11–15 P2）",
    "group-option": "題組共用選項（如 21–30 選項 A(29)、31–34 選C）",
    "question-options": "單題多個選項（如 Q36A–D）",
    "question-scope": "單題／多題範圍（如 Q39–42 題幹與選項）",
    "group-passage": "題組短文分段（如 47–50 B After Work）",
    "group-scope": "題組整體（如 16–20 題組、47–50 引言）",
}


def parse_src(src: str) -> dict | None:
    s = src.strip()
    for name, rx in SRC_PATTERNS:
        m = rx.match(s)
        if not m:
            continue
        g = m.groupdict()
        out = {
            "pattern": name, "question": None, "questionRange": None, "options": [],
            "answerFor": None, "paragraph": None, "passagePart": None, "passageTitle": None, "scope": None,
        }
        if g.get("q"):
            q = int(g["q"])
            out["question"] = q
            out["questionRange"] = [q, q]
        if g.get("a"):
            a = int(g["a"])
            b = int(g["b"]) if g.get("b") else a
            out["questionRange"] = [a, b]
            if a == b:
                out["question"] = a
        if g.get("opt"):
            out["options"] = [g["opt"]]
        if g.get("o1"):
            o1, o2 = ord(g["o1"]), ord(g["o2"])
            out["options"] = [chr(c) for c in range(o1, o2 + 1)]
        if g.get("ans"):
            out["answerFor"] = int(g["ans"])
        if g.get("para"):
            out["paragraph"] = int(g["para"])
        if g.get("pp"):
            out["passagePart"] = g["pp"]
            out["passageTitle"] = g["title"]
        if g.get("scope"):
            out["scope"] = g["scope"]
        return out
    return None


# ---------------------------------------------------------------------------
# 字詞（headword）處理
# ---------------------------------------------------------------------------
INFLECTED_RE = re.compile(r"^(?P<lemma>[^()]+?)\s*\((?P<form>[^()]+)\)$")


def split_headword(w: str) -> tuple[str, str | None]:
    """115 年格式 "dread (dreads)"：括號前為詞條，括號內為原題字形。其餘原樣回傳。"""
    m = INFLECTED_RE.match(w.strip())
    if m:
        return m.group("lemma").strip(), m.group("form").strip()
    return w.strip(), None


def classify(headword: str, original_senses: list[dict]) -> tuple[str, str]:
    tokens = headword.split()
    if len(tokens) <= 1:
        if "'" in headword or "’" in headword:
            return "word", "contraction"
        if "-" in headword:
            return "word", "hyphenated"
        return "word", "single"
    if any("idiom" in s["pos"] for s in original_senses):
        return "phrase", "idiom"
    if any(s["label"] in PATTERN_LABELS for s in original_senses):
        return "phrase", "pattern"
    return "phrase", "phrase"


TYPE_LABELS = {"word": "單字", "phrase": "片語"}
SUBTYPE_LABELS = {
    "single": "單字", "hyphenated": "連字號複合字", "contraction": "縮寫形式",
    "phrase": "片語／詞組", "idiom": "慣用語", "pattern": "句型／文法結構",
}

# ---------------------------------------------------------------------------
# 文字品質檢查用常數
# ---------------------------------------------------------------------------
ZERO_WIDTH = "\u200b\u200c\u200d\u2060\ufeff"
# 常見「簡體專用字」，出現時提示人工確認（臺灣繁體介面要求）。
# 已排除在臺灣繁體中也是正確用字的字（如 山谷 的「谷」、公里 的「里」、拮据 的「据」、姓氏 范／涂）。
SIMPLIFIED_CHARS = set(
    "们这说为发时会学国过还没进实现产经东车门问间关开头买卖长书见觉认让讲计记设话语请读谁调难电给结级线红华业网"
    "机对应师样从众优伤价孙压厂广庆库应张归总报担拥择挥换击敌数断无旧显术机杀杂权条极构标树样桥检楼欢毕气汉沟"
    "没泪洁浅济浓润涨减测济灭灯灵炼烂烟热爱牺犹独环现电画畅疗盖监盘着礼祸离种积称穷窃竞笔筑简类粮紧红约级纪纯"
    "纳纸线练组细织终经结绕绘给络绝统继续维综绿缓编缘缩网罚罗职联肃肠肤胁脑脚脱腊艰节苏荣药莱获虽蚀补装见观规"
    "视览觉触计订认讨让训议讯记讲许论设访证评识诉词译试诗诚话诞询该详语误说请诸读课谁调谈谊谋谓谢谱负贡财责贤"
    "败账货质贩贫购贯贴贵贷费贺资赋赏赔赖赚赛赞赠赶趋跃践踪轨转轮软轻载较辅辆辈辑输辞边达迁过迈运还这进远违连迟"
    "适选逊递逻遗邮邻郑释鉴针钟钢钱铁银锁锋错键镇长门闭问闯闲间闷闻阅阔队阳阴阵阶际陆陈险随隐难雾静须顺顾顿颁"
    "领频题颜额风飞饭饮馆马驱驶验骑骗骤鱼鲜鸟鸡鸣麦黄齐龄龙"
)
EN_END = (".", "!", "?", "\"", "”", "’", "'", ")")
ZH_END = ("。", "！", "？", "」", "』", "”", "）", ")", "…")
STOP_TOKENS = {
    "a", "an", "the", "to", "of", "for", "in", "on", "at", "by", "with", "be", "is", "are", "was", "were", "and",
    "or", "as", "it", "sb", "sth", "one's", "oneself", "not", "do", "does", "did", "have", "has", "had", "that",
    "which", "if", "so", "up", "out", "off", "from", "into", "than", "more", "less",
}
HAN_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")


# ---------------------------------------------------------------------------
# 擷取
# ---------------------------------------------------------------------------
class ExtractError(RuntimeError):
    pass


def extract_voc(html: str, filename: str):
    hits = list(re.finditer(r"\bconst\s+VOC\s*=\s*", html))
    if len(hits) != 1:
        raise ExtractError(f"{filename}: 找到 {len(hits)} 個 `const VOC =`，預期恰好 1 個")
    lines = LineIndex(html)
    start = hits[0].end()
    voc, end = parse_literal(html, start, lines)
    rest = html[end:end + 20].lstrip()
    if not rest.startswith(";"):
        raise ExtractError(f"{filename}: VOC 物件後預期為 ';'（第 {lines.line(end)} 行）")
    if not isinstance(voc, JSObject):
        raise ExtractError(f"{filename}: VOC 不是物件")
    info = {
        "declLine": lines.line(hits[0].start()),
        "objStart": start,
        "objEnd": end,
        "startLine": lines.line(start),
        "endLine": lines.line(end - 1),
    }
    return voc, info, html[start:end]


def raw_text_counts(voc_text: str) -> dict:
    """以簡單文字樣式在 VOC 原始碼中計數（獨立於解析器，用於交叉核對）。"""
    return {
        "items": len(re.findall(r"\{\s*w\s*:", voc_text)),
        "senseKeys": len(re.findall(r"\bsense\s*:", voc_text)),
        "extSense": len(re.findall(r"\{\s*sense\s*:", voc_text)),
        "ex1": len(re.findall(r"\bex1\s*:", voc_text)),
        "zh1": len(re.findall(r"\bzh1\s*:", voc_text)),
        "ex": len(re.findall(r"\bex\s*:", voc_text)),
        "zh": len(re.findall(r"\bzh\s*:", voc_text)),
        "sections": len(re.findall(r"\{\s*id\s*:\s*\"s\d+\"", voc_text)),
        "groups": len(re.findall(r"\{\s*sub\s*:", voc_text)),
    }


# ---------------------------------------------------------------------------
# 問題紀錄
# ---------------------------------------------------------------------------
class Issues:
    SEVERITY_ORDER = {"error": 0, "warning": 1, "info": 2}

    def __init__(self):
        self.items: list[dict] = []

    def add(self, severity: str, code: str, message: str, **ctx):
        d = {"severity": severity, "code": code, "message": message}
        d.update({k: v for k, v in ctx.items() if v is not None})
        self.items.append(d)

    def by_code(self):
        g = OrderedDict()
        for it in self.items:
            g.setdefault(it["code"], []).append(it)
        return g


def check_text(issues: Issues, value, field: str, lang: str, ctx: dict):
    """逐欄文字檢查（只回報，不修改）。lang: en / zh / any"""
    if value is None:
        return
    if not isinstance(value, str):
        issues.add("error", "non-string", f"欄位 {field} 不是字串", field=field, value=repr(value), **ctx)
        return
    if value.strip() == "":
        issues.add("error", "empty-field", f"欄位 {field} 為空白", field=field, **ctx)
        return
    if value != value.strip():
        issues.add("warning", "edge-whitespace", f"欄位 {field} 前後有空白", field=field, value=value, **ctx)
    if re.search(r"[ \t]{2,}", value):
        issues.add("warning", "double-space", f"欄位 {field} 含連續空白", field=field, value=value, **ctx)
    if re.search(r"[\x00-\x08\x0b-\x1f\x7f]", value) or "\n" in value:
        issues.add("warning", "control-char", f"欄位 {field} 含換行或控制字元", field=field, value=value, **ctx)
    if any(c in value for c in ZERO_WIDTH):
        issues.add("warning", "zero-width", f"欄位 {field} 含零寬字元", field=field, value=value, **ctx)
    if "\u00a0" in value or ("\u3000" in value and lang == "en"):
        issues.add("warning", "nbsp", f"欄位 {field} 含不換行空白或全形空白", field=field, value=value, **ctx)
    if re.search(r"&(?:amp|lt|gt|quot|#\d+);|<[a-zA-Z/]", value):
        issues.add("warning", "html-markup", f"欄位 {field} 含 HTML 標記或實體", field=field, value=value, **ctx)
    simp = sorted({c for c in value if c in SIMPLIFIED_CHARS})
    if simp:
        issues.add("warning", "simplified-char", f"欄位 {field} 含疑似簡體字：{''.join(simp)}",
                   field=field, value=value, chars="".join(simp), **ctx)
    if lang == "en":
        if HAN_RE.search(value):
            issues.add("warning", "en-has-han", f"英文例句 {field} 含中文字", field=field, value=value, **ctx)
        if not value.rstrip().endswith(EN_END):
            issues.add("warning", "en-no-end-punct", f"英文例句 {field} 未以句點／問號／驚嘆號結尾",
                       field=field, value=value, **ctx)
    if lang == "zh":
        if not HAN_RE.search(value):
            issues.add("warning", "zh-no-han", f"中文翻譯 {field} 不含中文字", field=field, value=value, **ctx)
        elif not value.rstrip().endswith(ZH_END):
            issues.add("warning", "zh-no-end-punct", f"中文翻譯 {field} 未以「。！？」結尾",
                       field=field, value=value, **ctx)


def stems_for(text: str) -> list[str]:
    out = []
    for tok in re.findall(r"[A-Za-z][A-Za-z'’-]*", text):
        t = tok.lower().replace("’", "'")
        if t in STOP_TOKENS or len(t) < 3:
            continue
        out.append(t[: max(4, len(t) - 2)] if len(t) > 4 else t)
    return out


# ---------------------------------------------------------------------------
# ID 登錄表
# ---------------------------------------------------------------------------
class Registry:
    def __init__(self, data: dict | None):
        self.fresh = data is None
        data = data or {}
        self.entries: dict = data.get("entries", {})
        self.records: dict = data.get("records", {})
        self.senses: dict = data.get("senses", {})
        c = data.get("counters", {})
        self.entry_counter: int = c.get("entry", 0)
        self.record_counter: dict = {str(k): v for k, v in c.get("record", {}).items()}
        self.seen_entries: set = set()
        self.seen_records: set = set()
        self.seen_senses: set = set()
        self.log = {"mintedEntries": [], "mintedRecords": [], "mintedSenses": [],
                    "reactivated": [], "senseTextChanged": [], "retired": []}

    def entry_id(self, key: str) -> str:
        rec = self.entries.get(key)
        if rec is None:
            self.entry_counter += 1
            rec = {"id": f"E{self.entry_counter:05d}", "status": "active"}
            self.entries[key] = rec
            self.log["mintedEntries"].append(rec["id"])
        elif rec["status"] != "active":
            rec["status"] = "active"
            self.log["reactivated"].append(rec["id"])
        self.seen_entries.add(key)
        return rec["id"]

    def record_id(self, year: int, natural_key: str) -> str:
        rec = self.records.get(natural_key)
        if rec is None:
            y = str(year)
            n = self.record_counter.get(y, 0) + 1
            self.record_counter[y] = n
            rec = {"id": f"R{y}-{n:04d}", "status": "active"}
            self.records[natural_key] = rec
            self.log["mintedRecords"].append(rec["id"])
        elif rec["status"] != "active":
            rec["status"] = "active"
            self.log["reactivated"].append(rec["id"])
        self.seen_records.add(natural_key)
        return rec["id"]

    @staticmethod
    def fingerprint(text: str) -> str:
        return hashlib.sha1(norm_key(text).encode("utf-8")).hexdigest()[:16]

    def sense_ids(self, record_id: str, sense_texts: list[str]) -> list[str]:
        """sense_texts[0] 為原題義，其後為延伸義。先以內容指紋比對，再以位置比對，最後才新編號。"""
        known = self.senses.setdefault(record_id, [])
        claimed: set = set()
        result: list[str | None] = [None] * len(sense_texts)
        fps = [self.fingerprint(t) for t in sense_texts]
        # 原題義固定 -O
        def claim(rec, i):
            claimed.add(rec["id"])
            result[i] = rec["id"]
            if rec["status"] != "active":
                rec["status"] = "active"
                self.log["reactivated"].append(rec["id"])
            if rec["fp"] != fps[i]:
                self.log["senseTextChanged"].append(rec["id"])
                rec["fp"] = fps[i]
            rec["slot"] = i

        o = next((r for r in known if r["id"].endswith("-O")), None)
        if o is None:
            o = {"id": f"{record_id}-O", "slot": 0, "fp": fps[0], "status": "active"}
            known.append(o)
            self.log["mintedSenses"].append(o["id"])
        claim(o, 0)
        ext_known = [r for r in known if not r["id"].endswith("-O")]
        for i in range(1, len(sense_texts)):  # 1) 內容指紋相同
            r = next((r for r in ext_known if r["id"] not in claimed and r["fp"] == fps[i]), None)
            if r:
                claim(r, i)
        for i in range(1, len(sense_texts)):  # 2) 位置相同
            if result[i] is None:
                r = next((r for r in ext_known if r["id"] not in claimed and r["slot"] == i), None)
                if r:
                    claim(r, i)
        for i in range(1, len(sense_texts)):  # 3) 新編號（永不重用）
            if result[i] is None:
                used = [int(r["id"].rsplit("-X", 1)[1]) for r in known if "-X" in r["id"]]
                n = max([0, *used]) + 1
                r = {"id": f"{record_id}-X{n}", "slot": i, "fp": fps[i], "status": "active"}
                known.append(r)
                self.log["mintedSenses"].append(r["id"])
                claimed.add(r["id"])
                result[i] = r["id"]
        for r in known:
            if r["id"] in claimed:
                self.seen_senses.add(r["id"])
        return result  # type: ignore[return-value]

    def finalize(self):
        for key, rec in self.entries.items():
            if key not in self.seen_entries and rec["status"] == "active":
                rec["status"] = "retired"
                self.log["retired"].append(rec["id"])
        for key, rec in self.records.items():
            if key not in self.seen_records and rec["status"] == "active":
                rec["status"] = "retired"
                self.log["retired"].append(rec["id"])
        for lst in self.senses.values():
            for r in lst:
                if r["id"] not in self.seen_senses and r["status"] == "active":
                    r["status"] = "retired"
                    self.log["retired"].append(r["id"])

    def to_json(self) -> dict:
        return {
            "schemaVersion": SCHEMA_VERSION,
            "description": "GSAT Vocabulary Lab ID 登錄表。記錄每個整合詞條、原始詞條與字義的永久 ID。"
                           "重新執行轉換程式時會沿用這裡的 ID；不再出現的 ID 標記為 retired 且永不重用。"
                           "請勿手動刪除；如需人工對應（例如原始檔修正錯字後要沿用舊 ID），可修改對應的鍵。",
            "counters": {"entry": self.entry_counter,
                         "record": {k: self.record_counter[k] for k in sorted(self.record_counter)}},
            "entries": {k: self.entries[k] for k in sorted(self.entries)},
            "records": {k: self.records[k] for k in sorted(self.records, key=lambda k: self.records[k]["id"])},
            "senses": {k: sorted(self.senses[k], key=lambda r: (not r["id"].endswith("-O"), r["id"]))
                       for k in sorted(self.senses)},
        }


# ---------------------------------------------------------------------------
# 主要轉換
# ---------------------------------------------------------------------------
def part_for(section_label: str, group_sub: str):
    """回傳 (origin, part)。第一～六部分依大題名稱；第七部分依子分類「｜」前的文字對應。"""
    name = re.sub(r"^[一二三四五六七八九十]+、", "", section_label).strip()
    if name == PASSAGE_SECTION_LABEL:
        sub_name = group_sub.split("｜", 1)[0].strip()
        return "passage", PART_BY_LABEL.get(sub_name)
    return "options", PART_BY_LABEL.get(name)


def sub_range(group_sub: str):
    m = re.search(rf"第(\d+){D}(\d+)題", group_sub or "")
    return [int(m.group(1)), int(m.group(2))] if m else None


def load_sources(root: Path):
    files = []
    for p in sorted(root.iterdir()):
        m = SOURCE_FILE_RE.match(p.name)
        if m and p.is_file():
            files.append((int(m.group(1)), p))
    if not files:
        raise ExtractError(f"在 {root} 找不到 ???gsat.html 原始檔")
    return files


def build(root: Path, registry_data: dict | None):
    issues = Issues()
    registry = Registry(registry_data)
    years_out = OrderedDict()
    source_meta = []
    raw_counts = {}
    all_records: list[dict] = []

    # ---------- 第一階段：擷取、檢查 ----------
    parsed = []
    for year, path in load_sources(root):
        b = path.read_bytes()
        html = b.decode("utf-8")
        voc, info, voc_text = extract_voc(html, path.name)
        parsed.append((year, path, b, html, voc, info, voc_text))

    # 先收集所有字詞鍵（供延伸義 form 判斷是否為同一字詞）
    for year, path, b, html, voc, info, voc_text in parsed:
        fname = path.name
        sha = hashlib.sha256(b).hexdigest()
        source_meta.append({"year": year, "file": fname, "sha256": sha, "bytes": len(b),
                            "vocLines": [info["declLine"], info["endLine"]]})
        raw_counts[year] = raw_text_counts(voc_text)
        ctx0 = {"year": year, "file": fname}

        for k in voc.key_order:
            if k not in TOP_KEYS:
                issues.add("warning", "unknown-key", f"VOC 頂層有未知欄位 {k}（已保留於 extra）", path=f"VOC.{k}",
                           line=voc.key_lines.get(k), **ctx0)
        for k in voc.dup_keys:
            issues.add("error", "duplicate-key", f"VOC 頂層欄位 {k} 重複", path=f"VOC.{k}", **ctx0)

        meta = OrderedDict(
            (k, voc.get(k)) for k in ["brand", "title", "meta", "footer", "legend"]
        )
        extra_top = {k: voc[k] for k in voc.key_order if k not in TOP_KEYS}
        sections_out = []
        records = []
        order = 0
        sections = voc.get("sections")
        if not isinstance(sections, list):
            raise ExtractError(f"{fname}: VOC.sections 不是陣列")
        for si, sec in enumerate(sections):
            spath = f"VOC.sections[{si}]"
            for k in sec.key_order:
                if k not in SECTION_KEYS:
                    issues.add("warning", "unknown-key", f"大題有未知欄位 {k}（已保留於 extra）", path=f"{spath}.{k}",
                               line=sec.key_lines.get(k), **ctx0)
            for k in sec.dup_keys:
                issues.add("error", "duplicate-key", f"大題欄位 {k} 重複", path=f"{spath}.{k}", **ctx0)
            groups_out = []
            actual = 0
            for gi, grp in enumerate(sec.get("groups") or []):
                gpath = f"{spath}.groups[{gi}]"
                for k in grp.key_order:
                    if k not in GROUP_KEYS:
                        issues.add("warning", "unknown-key", f"子分類有未知欄位 {k}（已保留於 extra）",
                                   path=f"{gpath}.{k}", line=grp.key_lines.get(k), **ctx0)
                sub = grp.get("sub", "")
                origin, part = part_for(sec.get("label", ""), sub)
                if part is None:
                    issues.add("error", "unmapped-part", f"無法對應大題：{sec.get('label')}｜{sub}",
                               path=gpath, line=grp.line, **ctx0)
                rec_ids = []
                for ii, it in enumerate(grp.get("items") or []):
                    ipath = f"{gpath}.items[{ii}]"
                    order += 1
                    actual += 1
                    rec = {"_year": year, "_file": fname, "_order": order, "_sec": sec, "_si": si,
                           "_grp": grp, "_gi": gi, "_item": it, "_path": ipath,
                           "_origin": origin, "_part": part, "_sub": sub}
                    records.append(rec)
                    rec_ids.append(rec)
                groups_out.append({"groupIndex": gi, "sub": sub, "_recs": rec_ids,
                                   "subRange": sub_range(sub), "origin": origin, "part": part,
                                   "trace": {"line": grp.line, "path": gpath}})
            declared = sec.get("count")
            if declared != actual:
                issues.add("error", "section-count-mismatch",
                           f"{sec.get('label')} 宣告 {declared} 條，實際 {actual} 條",
                           path=f"{spath}.count", line=sec.key_lines.get("count"), **ctx0)
            sec_origin, sec_part = part_for(sec.get("label", ""), "")
            sections_out.append({
                "sectionId": sec.get("id"), "label": sec.get("label"), "range": sec.get("range"),
                "kind": sec.get("kind"), "note": sec.get("note"), "declaredCount": declared, "actualCount": actual,
                "origin": sec_origin, "part": sec_part,
                "groups": groups_out,
                "extra": {k: sec[k] for k in sec.key_order if k not in SECTION_KEYS} or None,
                "trace": {"line": sec.line, "path": spath},
            })
        years_out[year] = {"meta": meta, "extraTop": extra_top or None, "sections": sections_out,
                           "records": records, "source": source_meta[-1], "info": info}
        all_records.extend(records)

    # ---------- 第二階段：正規化每張詞卡 ----------
    headword_keys_all = set()
    for r in all_records:
        w = r["_item"].get("w")
        if isinstance(w, str):
            lemma, _ = split_headword(w)
            headword_keys_all.add(norm_key(lemma))

    for r in all_records:
        it: JSObject = r["_item"]
        year, fname, ipath = r["_year"], r["_file"], r["_path"]
        ctx = {"year": year, "file": fname, "path": ipath, "line": it.line}
        for k in it.key_order:
            if k not in ITEM_KEYS and k not in LEGACY_ITEM_KEYS:
                issues.add("warning", "unknown-key", f"詞卡有未知欄位 {k}（已保留於 extra）", **ctx)
        for k in it.dup_keys:
            issues.add("error", "duplicate-key", f"詞卡欄位 {k} 重複（JavaScript 會以後者為準）", **ctx)
        for k in ITEM_REQUIRED:
            if k not in it:
                issues.add("error", "missing-field", f"詞卡缺少欄位 {k}", field=k, **ctx)
        w = it.get("w") or ""
        lemma, surface = split_headword(w)
        hkey = norm_key(lemma)
        r["headwordRaw"] = w
        r["headword"] = lemma
        r["surfaceForm"] = surface
        r["key"] = hkey
        if surface:
            issues.add("info", "headword-with-form", f"字詞含括號原題字形：{w} → 詞條 {lemma}／原題字形 {surface}",
                       value=w, **ctx)
        check_text(issues, w, "w", "any", ctx)
        check_text(issues, it.get("src"), "src", "any", ctx)
        sp = parse_src(it.get("src") or "")
        if sp is None:
            issues.add("warning", "src-unparsed", f"來源代碼無法解析：{it.get('src')!r}（原文已保留）",
                       value=it.get("src"), **ctx)
        r["srcParsed"] = sp

        # 字義清單：原題義 + 延伸義
        exts = it.get("exts")
        legacy = False
        if exts is None and any(k in it for k in LEGACY_ITEM_KEYS):
            exts = [{"sense": it.get("ext"), "ex": it.get("ex2"), "zh": it.get("zh2")}]
            legacy = True
            issues.add("warning", "legacy-ext", "詞卡使用舊格式 ext/ex2/zh2（已轉為延伸義）", **ctx)
        if exts is None:
            exts = []
        if not isinstance(exts, list):
            issues.add("error", "bad-exts", "exts 不是陣列", **ctx)
            exts = []
        if len(exts) == 0:
            issues.add("warning", "no-ext", "詞卡沒有延伸義", **ctx)
        senses = []
        sense_texts = [it.get("sense") or ""]
        hkeys = {hkey, norm_key(w)} | ({norm_key(surface)} if surface else set())
        senses.append({
            "kind": "original", "slot": 0, "text": it.get("sense"),
            "en": it.get("ex1"), "zh": it.get("zh1"),
            "trace": {"line": it.key_lines.get("sense"), "enLine": it.key_lines.get("ex1"),
                      "zhLine": it.key_lines.get("zh1"), "path": f"{ipath}.sense",
                      "enPath": f"{ipath}.ex1", "zhPath": f"{ipath}.zh1"},
            "extra": None,
        })
        check_text(issues, it.get("sense"), "sense", "any", {**ctx, "line": it.key_lines.get("sense")})
        check_text(issues, it.get("ex1"), "ex1", "en", {**ctx, "line": it.key_lines.get("ex1")})
        check_text(issues, it.get("zh1"), "zh1", "zh", {**ctx, "line": it.key_lines.get("zh1")})
        for xi, x in enumerate(exts):
            xpath = f"{ipath}.exts[{xi}]" if not legacy else f"{ipath}.ext"
            xline = getattr(x, "line", it.line)
            xctx = {**ctx, "path": xpath, "line": xline}
            if isinstance(x, JSObject):
                for k in x.key_order:
                    if k not in EXT_KEYS:
                        issues.add("warning", "unknown-key", f"延伸義有未知欄位 {k}（已保留於 extra）", **xctx)
                for k in x.dup_keys:
                    issues.add("error", "duplicate-key", f"延伸義欄位 {k} 重複", **xctx)
            for k in EXT_KEYS:
                if x.get(k) is None:
                    issues.add("error", "missing-field", f"延伸義缺少欄位 {k}", field=k, **xctx)
            kl = getattr(x, "key_lines", {})
            check_text(issues, x.get("sense"), "exts.sense", "any", {**xctx, "line": kl.get("sense", xline)})
            check_text(issues, x.get("ex"), "exts.ex", "en", {**xctx, "line": kl.get("ex", xline)})
            check_text(issues, x.get("zh"), "exts.zh", "zh", {**xctx, "line": kl.get("zh", xline)})
            sense_texts.append(x.get("sense") or "")
            senses.append({
                "kind": "extended", "slot": xi + 1, "text": x.get("sense"),
                "en": x.get("ex"), "zh": x.get("zh"),
                "trace": {"line": kl.get("sense", xline), "enLine": kl.get("ex", xline),
                          "zhLine": kl.get("zh", xline), "path": f"{xpath}.sense",
                          "enPath": f"{xpath}.ex", "zhPath": f"{xpath}.zh"},
                "extra": ({k: x[k] for k in x.key_order if k not in EXT_KEYS} or None)
                if isinstance(x, JSObject) else None,
            })
        for s in senses:
            s["parsed"] = parse_sense(s["text"] or "", s["kind"], hkeys)
        r["_senses"] = senses
        r["_sense_texts"] = sense_texts
        r["extra"] = {k: it[k] for k in it.key_order if k not in ITEM_KEYS} or None

    # ---------- 第三階段：ID ----------
    entry_keys = sorted({r["key"] for r in all_records})
    key_to_entry = {k: registry.entry_id(k) for k in entry_keys}
    natural_count = Counter(
        f"{r['_year']}|{r['_sec'].get('id')}|{r['_item'].get('src')}|{norm_key(r['headwordRaw'])}" for r in all_records)
    for r in all_records:
        sec_id = r["_sec"].get("id")
        natural = f"{r['_year']}|{sec_id}|{r['_item'].get('src')}|{norm_key(r['headwordRaw'])}"
        r["_natural"] = natural
        if natural_count[natural] > 1:
            issues.add("error", "duplicate-natural-key", f"自然鍵重複（年度＋大題＋來源＋字詞完全相同）：{natural}",
                       year=r["_year"], path=r["_path"], line=r["_item"].line)
        r["recordId"] = registry.record_id(r["_year"], natural)
        r["entryId"] = key_to_entry[r["key"]]
        ids = registry.sense_ids(r["recordId"], r["_sense_texts"])
        for s, sid in zip(r["_senses"], ids):
            s["senseId"] = sid
    registry.finalize()

    # ---------- 第四階段：組合輸出物件 ----------
    def sense_obj(r, s, with_record=False, slim_trace=False):
        p = s["parsed"]
        o = OrderedDict()
        o["senseId"] = s["senseId"]
        if with_record:
            o["recordId"] = r["recordId"]
            o["year"] = r["_year"]
        o["kind"] = s["kind"]
        o["slot"] = s["slot"]
        o["slotLabel"] = slot_label(s["slot"])
        o["text"] = s["text"]
        o["posRaw"] = p["posRaw"]
        o["pos"] = p["pos"]
        o["form"] = None if p.get("formIsHeadword") else p["form"]
        o["label"] = p["label"]
        o["gloss"] = p["gloss"]
        o["meaning"] = p["meaning"]
        o["parse"] = p["parse"]
        o["example"] = OrderedDict([("en", s["en"]), ("zh", s["zh"])])
        o["synonyms"] = None
        o["antonyms"] = None
        o["collocations"] = None
        if s.get("extra"):
            o["extra"] = s["extra"]
        t = OrderedDict([("file", r["_file"])])
        t.update(s["trace"])
        if slim_trace:  # 整合字庫只保留檔名與行號；完整欄位路徑見年度字庫
            t = OrderedDict((k, t[k]) for k in ("file", "line", "enLine", "zhLine"))
        o["trace"] = t
        return o

    def source_core(r):
        o = OrderedDict()
        o["recordId"] = r["recordId"]
        o["year"] = r["_year"]
        o["headwordRaw"] = r["headwordRaw"]
        o["surfaceForm"] = r["surfaceForm"]
        sec = r["_sec"]
        o["section"] = OrderedDict([("id", sec.get("id")), ("label", sec.get("label")), ("kind", sec.get("kind"))])
        o["group"] = r["_sub"]
        o["part"] = r["_part"]
        o["origin"] = r["_origin"]
        o["originLabel"] = ORIGINS[r["_origin"]]
        o["src"] = r["_item"].get("src")
        o["srcParsed"] = r["srcParsed"]
        return o

    def trace_obj(r):
        it = r["_item"]
        return OrderedDict([("file", r["_file"]), ("line", it.line), ("path", r["_path"]),
                            ("lines", OrderedDict((k, it.key_lines.get(k)) for k in ITEM_KEYS if k in it.key_lines))])

    year_docs = OrderedDict()
    for year, y in years_out.items():
        recs_out = []
        for r in y["records"]:
            o = OrderedDict()
            o["recordId"] = r["recordId"]
            o["entryId"] = r["entryId"]
            o["order"] = r["_order"]
            o["headword"] = r["headword"]
            o.update(list(source_core(r).items())[1:])  # year, headwordRaw, ...
            o.move_to_end("headword", last=False)
            o.move_to_end("order", last=False)
            o.move_to_end("entryId", last=False)
            o.move_to_end("recordId", last=False)
            o["senses"] = [sense_obj(r, s) for s in r["_senses"]]
            if r.get("extra"):
                o["extra"] = r["extra"]
            o["trace"] = trace_obj(r)
            recs_out.append(o)
        secs = []
        for s in y["sections"]:
            so = OrderedDict()
            for k in ["sectionId", "label", "range", "kind", "note", "declaredCount", "actualCount", "origin", "part"]:
                so[k] = s[k]
            so["groups"] = [OrderedDict([
                ("groupIndex", g["groupIndex"]), ("sub", g["sub"]), ("subRange", g["subRange"]),
                ("origin", g["origin"]), ("part", g["part"]),
                ("recordIds", [r["recordId"] for r in g["_recs"]]),
                ("trace", g["trace"]),
            ]) for g in s["groups"]]
            if s["extra"]:
                so["extra"] = s["extra"]
            so["trace"] = s["trace"]
            secs.append(so)
        n_senses = sum(len(r["_senses"]) for r in y["records"])
        doc = OrderedDict()
        doc["schemaVersion"] = SCHEMA_VERSION
        doc["dataset"] = DATASET
        doc["year"] = year
        doc["source"] = OrderedDict([("file", y["source"]["file"]), ("sha256", y["source"]["sha256"]),
                                     ("bytes", y["source"]["bytes"]), ("vocLines", y["source"]["vocLines"])])
        doc["meta"] = y["meta"]
        if y["extraTop"]:
            doc["extra"] = y["extraTop"]
        doc["counts"] = OrderedDict([
            ("records", len(y["records"])),
            ("senses", n_senses),
            ("originalSenses", len(y["records"])),
            ("extendedSenses", n_senses - len(y["records"])),
            ("examples", n_senses),
        ])
        doc["sections"] = secs
        doc["records"] = recs_out
        year_docs[year] = doc

    # 整合字庫
    by_entry = OrderedDict()
    for k in entry_keys:
        by_entry[k] = []
    for r in sorted(all_records, key=lambda r: (r["_year"], r["_order"])):
        by_entry[r["key"]].append(r)

    entries = []
    for key, recs in by_entry.items():
        senses_all = [(r, s) for r in recs for s in r["_senses"]]
        originals = [s["parsed"] for r, s in senses_all if s["kind"] == "original"]
        headword = recs[0]["headword"]
        heads = []
        for r in recs:
            if r["headword"] not in heads:
                heads.append(r["headword"])
        if len(heads) > 1:
            issues.add("info", "headword-spelling-variants",
                       f"同一詞條在不同出處寫法不同：{' / '.join(heads)}（採用第一個出處寫法）",
                       entryId=key_to_entry[key], value=" / ".join(heads))
        typ, sub = classify(headword, originals)
        pos = []
        for r, s in senses_all:
            p = s["parsed"]
            if p["form"] is None or p.get("formIsHeadword"):
                for t in p["pos"]:
                    if t not in pos:
                        pos.append(t)
        variants = []
        for r in recs:
            if r["headwordRaw"] not in variants:
                variants.append(r["headwordRaw"])
        e = OrderedDict()
        e["entryId"] = key_to_entry[key]
        e["headword"] = headword
        e["key"] = key
        e["type"] = typ
        e["typeLabel"] = TYPE_LABELS[typ]
        e["subtype"] = sub
        e["subtypeLabel"] = SUBTYPE_LABELS[sub]
        e["variants"] = variants
        e["pos"] = pos
        e["years"] = sorted({r["_year"] for r in recs})
        e["parts"] = [p["code"] for p in PARTS if any(r["_part"] and r["_part"]["code"] == p["code"] for r in recs)]
        e["origins"] = [o for o in ORIGINS if any(r["_origin"] == o for r in recs)]
        e["sourceCount"] = len(recs)
        e["senseCount"] = len(senses_all)
        e["sources"] = []
        for r in recs:
            so = source_core(r)
            so["senseIds"] = [s["senseId"] for s in r["_senses"]]
            so["trace"] = OrderedDict((k, v) for k, v in trace_obj(r).items() if k != "lines")
            e["sources"].append(so)
        e["senses"] = [sense_obj(r, s, with_record=True, slim_trace=True) for r, s in senses_all]
        e["ceecLevel"] = None
        e["ipa"] = None
        e["derivatives"] = None
        e["synonyms"] = None
        e["antonyms"] = None
        e["collocations"] = None
        entries.append(e)

    total_senses = sum(e["senseCount"] for e in entries)
    counts = OrderedDict([
        ("entries", len(entries)),
        ("words", sum(1 for e in entries if e["type"] == "word")),
        ("phrases", sum(1 for e in entries if e["type"] == "phrase")),
        ("records", len(all_records)),
        ("senses", total_senses),
        ("originalSenses", len(all_records)),
        ("extendedSenses", total_senses - len(all_records)),
        ("examples", total_senses),
        ("multiYearEntries", sum(1 for e in entries if len(e["years"]) > 1)),
        ("multiSourceEntries", sum(1 for e in entries if e["sourceCount"] > 1)),
        ("byYear", OrderedDict((str(y), OrderedDict([("records", d["counts"]["records"]),
                                                     ("senses", d["counts"]["senses"]),
                                                     ("entries", len({r["entryId"] for r in d["records"]}))]))
                               for y, d in year_docs.items())),
    ])
    lexicon = OrderedDict()
    lexicon["schemaVersion"] = SCHEMA_VERSION
    lexicon["dataVersion"] = DATA_VERSION
    lexicon["dataset"] = DATASET
    lexicon["title"] = "GSAT Vocabulary Lab 學測英文整合字庫（111～115）"
    lexicon["years"] = list(year_docs.keys())
    lexicon["parts"] = PARTS
    lexicon["origins"] = [OrderedDict([("code", k), ("label", v)]) for k, v in ORIGINS.items()]
    lexicon["slotLabels"] = OrderedDict((str(k), v) for k, v in SLOT_LABELS.items())
    lexicon["posLabels"] = OrderedDict([
        ("n", "名詞"), ("vt", "及物動詞"), ("vi", "不及物動詞"), ("v", "動詞"), ("adj", "形容詞"),
        ("adv", "副詞"), ("prep", "介系詞"), ("conj", "連接詞"), ("det", "限定詞"), ("pron", "代名詞"),
        ("phr", "片語"), ("idiom", "慣用語"), ("pp", "過去分詞"), ("linking-v", "連綴動詞"),
        ("aux", "助動詞"), ("interj", "感嘆詞"),
    ])
    lexicon["sources"] = [OrderedDict([("year", s["year"]), ("file", s["file"]), ("sha256", s["sha256"]),
                                       ("bytes", s["bytes"])]) for s in source_meta]
    lexicon["counts"] = counts
    lexicon["entries"] = entries

    # 索引
    def add(d, k, v):
        d.setdefault(k, [])
        if v not in d[k]:
            d[k].append(v)

    idx_entries = []
    by_year, by_part, by_pos, by_type, by_sub, by_letter, by_origin = {}, {}, {}, {}, {}, {}, {}
    rec_to_entry, sense_to_entry = OrderedDict(), OrderedDict()
    for e in entries:
        letter = e["key"][0] if e["key"][:1].isalpha() and e["key"][:1].isascii() else "#"
        idx_entries.append(OrderedDict([
            ("entryId", e["entryId"]), ("headword", e["headword"]), ("type", e["type"]),
            ("subtype", e["subtype"]), ("pos", e["pos"]), ("years", e["years"]), ("parts", e["parts"]),
            ("origins", e["origins"]), ("sourceCount", e["sourceCount"]), ("senseCount", e["senseCount"]),
            ("letter", letter),
        ]))
        for y in e["years"]:
            add(by_year, str(y), e["entryId"])
        for p in e["parts"]:
            add(by_part, p, e["entryId"])
        for p in e["pos"]:
            add(by_pos, p, e["entryId"])
        for o in e["origins"]:
            add(by_origin, o, e["entryId"])
        add(by_type, e["type"], e["entryId"])
        add(by_sub, e["subtype"], e["entryId"])
        add(by_letter, letter, e["entryId"])
        for s in e["sources"]:
            rec_to_entry[s["recordId"]] = e["entryId"]
        for s in e["senses"]:
            sense_to_entry[s["senseId"]] = e["entryId"]
    index = OrderedDict()
    index["schemaVersion"] = SCHEMA_VERSION
    index["dataVersion"] = DATA_VERSION
    index["dataset"] = DATASET
    index["counts"] = OrderedDict([("entries", len(entries)), ("records", len(rec_to_entry)),
                                   ("senses", len(sense_to_entry))])
    index["entries"] = idx_entries
    index["byYear"] = OrderedDict(sorted(by_year.items()))
    index["byPart"] = OrderedDict((p["code"], by_part.get(p["code"], [])) for p in PARTS)
    index["byOrigin"] = OrderedDict((o, by_origin.get(o, [])) for o in ORIGINS)
    index["byPos"] = OrderedDict((k, by_pos[k]) for k in lexicon["posLabels"] if k in by_pos)
    index["byType"] = OrderedDict((k, by_type.get(k, [])) for k in TYPE_LABELS)
    index["bySubtype"] = OrderedDict((k, by_sub[k]) for k in SUBTYPE_LABELS if k in by_sub)
    index["byLetter"] = OrderedDict(sorted(by_letter.items()))
    index["recordToEntry"] = OrderedDict(sorted(rec_to_entry.items()))
    index["senseToEntry"] = OrderedDict(sorted(sense_to_entry.items()))

    # ---------- 第五階段：跨資料品質檢查 ----------
    quality_checks(issues, all_records, entries, year_docs)

    return {
        "years": year_docs, "lexicon": lexicon, "index": index, "registry": registry,
        "issues": issues, "raw_counts": raw_counts, "years_raw": years_out, "all_records": all_records,
        "source_meta": source_meta,
    }


def quality_checks(issues: Issues, all_records, entries, year_docs):
    # 1) 同年度同字詞出現多次
    per_year = defaultdict(list)
    for r in all_records:
        per_year[(r["_year"], r["key"])].append(r)
    for (y, k), rs in sorted(per_year.items()):
        if len(rs) > 1:
            issues.add("info", "same-year-repeat",
                       f"{y} 年「{rs[0]['headword']}」出現 {len(rs)} 次（不同題目，分開保存）",
                       year=y, entryId=rs[0]["entryId"],
                       value=" ／ ".join(f"{r['recordId']} {r['_item'].get('src')}" for r in rs))
    # 2) 跨年度重複字詞
    for e in entries:
        if len(e["years"]) > 1:
            issues.add("info", "cross-year-repeat",
                       f"「{e['headword']}」出現於 {'、'.join(map(str, e['years']))} 年（已合併為同一詞條，字義分開保存）",
                       entryId=e["entryId"],
                       value=" ／ ".join(f"{s['recordId']} {s['src']}" for s in e["sources"]))
    # 3) 同詞條內字義文字完全相同（跨出處）
    for e in entries:
        groups = defaultdict(list)
        for s in e["senses"]:
            groups[norm_key(s["text"] or "")].append(s)
        for k, ss in groups.items():
            if len({s["recordId"] for s in ss}) > 1:
                same_ex = len({(s["example"]["en"], s["example"]["zh"]) for s in ss}) == 1
                issues.add("info", "identical-sense-text",
                           f"「{e['headword']}」有 {len(ss)} 個出處的字義文字完全相同：{ss[0]['text']}"
                           + ("（例句也相同）" if same_ex else "（例句不同）") + "；未合併，供日後人工確認",
                           entryId=e["entryId"], value=" ／ ".join(s["senseId"] for s in ss))
    # 4) 同詞條內「詞性＋主要字義」相同但字義原文不同 → 疑似相同
    for e in entries:
        groups = defaultdict(list)
        for s in e["senses"]:
            if s["form"] is None and s["meaning"]:
                groups[(tuple(s["pos"]), s["meaning"])].append(s)
        for (pos, meaning), ss in groups.items():
            if len({norm_key(s["text"]) for s in ss}) > 1 and len({s["recordId"] for s in ss}) > 1:
                issues.add("info", "similar-sense",
                           f"「{e['headword']}」字義疑似相同但原文不同：{' ／ '.join(s['text'] for s in ss)}；未合併",
                           entryId=e["entryId"], value=" ／ ".join(s["senseId"] for s in ss))
    # 5) 完全相同的例句
    en_map, zh_map = defaultdict(list), defaultdict(list)
    for r in all_records:
        for s in r["_senses"]:
            if s["en"]:
                en_map[s["en"].strip()].append(s["senseId"])
            if s["zh"]:
                zh_map[s["zh"].strip()].append(s["senseId"])
    sense_info = {}
    for r in all_records:
        for s in r["_senses"]:
            sense_info[s["senseId"]] = (r["entryId"], norm_key(s["text"] or ""))
    for lang, mp in (("en", en_map), ("zh", zh_map)):
        name = "英文例句" if lang == "en" else "中文翻譯"
        for text, ids in mp.items():
            if len(ids) < 2:
                continue
            same = len({sense_info[i] for i in ids}) == 1
            if same:
                issues.add("info", f"reused-example-{lang}",
                           f"{name}在同一詞條、字義文字相同的不同出處重複使用 {len(ids)} 次：{text}",
                           value=" ／ ".join(ids))
            else:
                issues.add("warning", f"duplicate-example-{lang}",
                           f"{name}完全相同但分屬不同詞條或不同字義，出現 {len(ids)} 次：{text}",
                           value=" ／ ".join(ids))
    # 6) 同一張詞卡內字義文字重複
    for r in all_records:
        c = Counter(norm_key(s["text"] or "") for s in r["_senses"])
        for k, n in c.items():
            if n > 1:
                dup = [s for s in r["_senses"] if norm_key(s["text"] or "") == k]
                issues.add("warning", "duplicate-sense-in-record",
                           f"{r['recordId']}「{r['headword']}」同一張詞卡內有 {n} 個字義文字相同：{dup[0]['text']}"
                           f"（{'、'.join(slot_label(s['slot']) for s in dup)}；例句不同，分開保存）",
                           year=r["_year"], path=r["_path"], line=r["_item"].line,
                           value=" ／ ".join(s["senseId"] for s in dup))
    # 7) 字義解析狀態（詞性無法解析者列出供檢查）
    for r in all_records:
        for s in r["_senses"]:
            p = s["parsed"]
            if p["parse"] in ("raw", "label") or (s["kind"] == "original" and p["parse"] != "pos"):
                issues.add("info", "sense-no-pos",
                           f"{s['senseId']}「{r['headword']}」字義未以詞性縮寫開頭（parse={p['parse']}）：{s['text']}",
                           year=r["_year"], path=s["trace"]["path"], line=s["trace"]["line"])
    # 8) 詞性縮寫未列於原檔 legend
    legend_pos = {"n", "vt", "vi", "adj", "adv", "prep", "conj", "det", "pron", "phr", "idiom"}
    extra_pos = Counter()
    where = defaultdict(list)
    for r in all_records:
        for s in r["_senses"]:
            for t in s["parsed"]["pos"]:
                if t not in legend_pos:
                    extra_pos[t] += 1
                    where[t].append(s["senseId"])
    for t, n in extra_pos.items():
        issues.add("info", "pos-not-in-legend", f"詞性「{t}」未列於原檔詞性說明（legend），共 {n} 處",
                   value=" ／ ".join(where[t]))
    # 9) 例句中找不到字詞（啟發式，僅供人工確認）
    for r in all_records:
        for s in r["_senses"]:
            cands = stems_for(s["text"] or "") + stems_for(r["headword"]) + stems_for(r["surfaceForm"] or "")
            if not cands:
                continue
            en = (s["en"] or "").lower().replace("’", "'")
            if not any(c in en for c in cands):
                issues.add("info", "example-missing-headword",
                           f"{s['senseId']}「{r['headword']}」{slot_label(s['slot'])}例句中找不到字詞字形（可能為不規則變化，請人工確認）",
                           year=r["_year"], path=s["trace"]["enPath"], line=s["trace"]["enLine"], value=s["en"])
    # 10) footer 宣告數 vs 實際
    for y, d in year_docs.items():
        footer = d["meta"].get("footer") or ""
        m = re.search(r"共\s*(\d+)\s*條.*?例句\s*(\d+)\s*句", footer)
        if not m:
            issues.add("warning", "footer-unparsed", f"{y} 年 footer 無法解析宣告數量：{footer}", year=y)
            continue
        n_items, n_ex = int(m.group(1)), int(m.group(2))
        if n_items != d["counts"]["records"]:
            issues.add("error", "footer-count-mismatch", f"{y} 年 footer 宣告 {n_items} 條，實際 {d['counts']['records']} 條", year=y)
        if n_ex != d["counts"]["examples"]:
            issues.add("error", "footer-example-mismatch", f"{y} 年 footer 宣告例句 {n_ex} 句，實際 {d['counts']['examples']} 句", year=y)
    # 11) 空大題（原檔註明未收錄）
    for y, d in year_docs.items():
        for s in d["sections"]:
            if s["actualCount"] == 0:
                issues.add("info", "empty-section", f"{y} 年「{s['label']}」沒有詞條。原檔說明：{s['note'] or '（無）'}", year=y)
    # 12) 單一字義字串含多個詞性（原檔合寫、只有一個例句；不拆分以免產生無例句或杜撰的字義）
    for r in all_records:
        for s in r["_senses"]:
            p = s["parsed"]
            if p["posRaw"] and len(p["pos"]) > len(pos_tags(p["posRaw"])):
                issues.add("info", "multi-pos-sense",
                           f"{s['senseId']}「{r['headword']}」{slot_label(s['slot'])}一個字義寫了多個詞性（pos＝{'/'.join(p['pos'])}）",
                           year=r["_year"], value=s["text"])
    # 13) 延伸義為其他字形（衍生字候選，未自動填入 derivatives）
    for r in all_records:
        for s in r["_senses"]:
            p = s["parsed"]
            if s["kind"] == "extended" and p["form"] and not p.get("formIsHeadword"):
                issues.add("info", "ext-other-form",
                           f"{s['senseId']}「{r['headword']}」延伸義說明的是其他字形／片語「{p['form']}」",
                           year=r["_year"], value=s["text"])


# ---------------------------------------------------------------------------
# 輸出
# ---------------------------------------------------------------------------
def dumps(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


def _c(v) -> str:
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def dumps_rows(obj: dict, row_keys: set) -> str:
    """頂層欄位各佔一行；row_keys 中的陣列／物件每個元素各佔一行。
    檔案體積小（適合網站載入），又能逐筆比對差異（適合 git）。"""
    parts = []
    for k, v in obj.items():
        if k in row_keys and isinstance(v, list) and v:
            body = ",\n".join("    " + _c(x) for x in v)
            parts.append(f"  {_c(k)}: [\n{body}\n  ]")
        elif k in row_keys and isinstance(v, dict) and v:
            body = ",\n".join(f"    {_c(kk)}: {_c(vv)}" for kk, vv in v.items())
            parts.append(f"  {_c(k)}: {{\n{body}\n  }}")
        else:
            parts.append(f"  {_c(k)}: {_c(v)}")
    return "{\n" + ",\n".join(parts) + "\n}\n"


def sha256_text(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def render_outputs(res, root: Path) -> "OrderedDict[str, str]":
    """回傳 {相對路徑: 檔案內容}。"""
    out = OrderedDict()
    for y, doc in res["years"].items():
        out[f"lab/data/years/gsat-{y}.json"] = dumps(doc)
    out["lab/data/lexicon.json"] = dumps_rows(res["lexicon"], {"entries"})
    out["lab/data/index.json"] = dumps_rows(res["index"], {
        "entries", "byYear", "byPart", "byOrigin", "byPos", "byType", "bySubtype", "byLetter",
        "recordToEntry", "senseToEntry"})
    out["lab/data/id-registry.json"] = dumps_rows(res["registry"].to_json(), {"entries", "records", "senses"})
    from report import render_reports  # 延後匯入，避免循環
    out.update(render_reports(res))
    manifest = OrderedDict()
    manifest["schemaVersion"] = SCHEMA_VERSION
    manifest["dataVersion"] = DATA_VERSION
    manifest["dataset"] = DATASET
    manifest["generator"] = GENERATOR
    manifest["sources"] = res["lexicon"]["sources"]
    manifest["counts"] = res["lexicon"]["counts"]
    manifest["files"] = [OrderedDict([("path", p[len("lab/data/"):] if p.startswith("lab/data/") else "../" + p[len("lab/"):]),
                                      ("bytes", len(c.encode("utf-8"))), ("sha256", sha256_text(c))])
                         for p, c in out.items() if p.startswith("lab/data/")]
    out["lab/data/manifest.json"] = dumps(manifest)
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description="GSAT Vocabulary Lab Phase 1 資料轉換程式")
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]), help="repo 根目錄（預設自動判斷）")
    ap.add_argument("--check", action="store_true", help="只檢查現有輸出是否最新，不寫入檔案")
    ap.add_argument("--fresh-ids", action="store_true", help="忽略現有 id-registry.json（僅供測試；正式使用請勿加）")
    args = ap.parse_args(argv)
    root = Path(args.root).resolve()
    reg_path = root / "lab/data/id-registry.json"
    reg = None
    if reg_path.exists() and not args.fresh_ids:
        reg = json.loads(reg_path.read_text("utf-8"))
    res = build(root, reg)
    outputs = render_outputs(res, root)

    errors = [i for i in res["issues"].items if i["severity"] == "error"]
    c = res["lexicon"]["counts"]
    print(f"來源檔：{', '.join(s['file'] for s in res['source_meta'])}")
    print(f"原始詞條 {c['records']}、整合詞條 {c['entries']}、字義 {c['senses']}（原題義 {c['originalSenses']}／延伸義 {c['extendedSenses']}）、例句 {c['examples']}")
    sev = Counter(i["severity"] for i in res["issues"].items)
    print(f"檢查結果：error {sev.get('error', 0)}、warning {sev.get('warning', 0)}、info {sev.get('info', 0)}")
    log = res["registry"].log
    print(f"ID：{'初次建立登錄表；' if res['registry'].fresh else ''}新編 詞條 {len(log['mintedEntries'])}／原始詞條 "
          f"{len(log['mintedRecords'])}／字義 {len(log['mintedSenses'])}；停用 {len(log['retired'])}；"
          f"字義內容變動但沿用 ID {len(log['senseTextChanged'])}；重新啟用 {len(log['reactivated'])}")
    for k in ("retired", "senseTextChanged", "reactivated"):
        if log[k]:
            print(f"  {k}: {', '.join(log[k][:40])}{' …' if len(log[k]) > 40 else ''}")

    if args.check:
        stale = []
        for rel, content in outputs.items():
            p = root / rel
            if not p.exists() or p.read_text("utf-8") != content:
                stale.append(rel)
        if stale:
            print("以下輸出與原始檔不一致（請重新執行轉換）：")
            for s in stale:
                print("  -", s)
            return 1
        print("所有輸出皆為最新。")
        return 0 if not errors else 2

    for rel, content in outputs.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        with open(p, "w", encoding="utf-8", newline="\n") as f:
            f.write(content)
    print(f"已寫入 {len(outputs)} 個檔案。")
    if errors:
        print(f"注意：有 {len(errors)} 個 error，請見 lab/docs/reports/quality-report.md")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
