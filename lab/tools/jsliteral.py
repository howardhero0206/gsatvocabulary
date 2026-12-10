# -*- coding: utf-8 -*-
"""
jsliteral.py — 安全的 JavaScript 物件常值（object literal）解析器

GSAT Vocabulary Lab · Phase 1 資料轉換工具的一部分。

用途：
    從原始 111～115 學測 HTML 檔中的 `const VOC = { ... };` 擷取字庫資料。
    本解析器「不執行」任何 JavaScript，只依語法逐字元解析，因此：
      * 不會執行網頁中的程式碼（安全）；
      * 可以記錄每個值在原始 HTML 中的行號與欄位路徑（可追溯）；
      * 遇到不支援或不合法的語法會直接報錯停止，不會默默略過資料。

支援的語法子集（足以涵蓋原始檔中的 VOC 物件）：
    物件 {key: value, ...}、陣列 [...]、尾隨逗號、
    識別字或字串作為鍵、
    反引號模板字串（不含 ${} 插值）、雙引號／單引號字串及其跳脫字元、
    數字、true / false / null、// 與 /* */ 註解。

只使用 Python 標準函式庫。
"""
from __future__ import annotations

import bisect
import re

__all__ = ["JSObject", "JSArray", "JSParseError", "parse_literal", "LineIndex"]


class JSParseError(ValueError):
    """解析失敗。訊息中包含行號與欄位，方便回到原始檔檢查。"""


class LineIndex:
    """把字元位移（offset）換算成 1 起算的行號與欄位。"""

    def __init__(self, text: str):
        self._starts = [0]
        for m in re.finditer("\n", text):
            self._starts.append(m.end())

    def line(self, offset: int) -> int:
        return bisect.bisect_right(self._starts, offset)

    def col(self, offset: int) -> int:
        ln = self.line(offset)
        return offset - self._starts[ln - 1] + 1


class JSObject(dict):
    """解析後的物件。除了一般 dict 內容外，另記錄：
    line       物件開頭 `{` 的行號
    key_lines  {鍵: 該鍵之值開始的行號}
    key_order  鍵在原始碼中的順序（含重複鍵偵測）
    dup_keys   原始碼中重複出現的鍵（JavaScript 會以後者覆蓋前者）
    """

    def __init__(self):
        super().__init__()
        self.line = 0
        self.key_lines: dict[str, int] = {}
        self.key_order: list[str] = []
        self.dup_keys: list[str] = []


class JSArray(list):
    """解析後的陣列，另記錄 line（`[` 的行號）與 item_lines（每個元素開始的行號）。"""

    def __init__(self):
        super().__init__()
        self.line = 0
        self.item_lines: list[int] = []


_IDENT_START = re.compile(r"[A-Za-z_$]")
_IDENT = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]*")
_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?")
_HEX = re.compile(r"[0-9A-Fa-f]+")


class _Parser:
    def __init__(self, text: str, pos: int, lines: LineIndex):
        self.s = text
        self.i = pos
        self.lines = lines

    # ---------- 基本工具 ----------
    def err(self, msg: str, at: int | None = None) -> JSParseError:
        at = self.i if at is None else at
        return JSParseError(f"{msg}（第 {self.lines.line(at)} 行第 {self.lines.col(at)} 欄）")

    def peek(self) -> str:
        return self.s[self.i] if self.i < len(self.s) else ""

    def skip_ws(self) -> None:
        s, n = self.s, len(self.s)
        while self.i < n:
            c = s[self.i]
            if c in " \t\r\n\ufeff\u00a0\u2028\u2029":
                self.i += 1
            elif s.startswith("//", self.i):
                j = s.find("\n", self.i)
                self.i = n if j < 0 else j + 1
            elif s.startswith("/*", self.i):
                j = s.find("*/", self.i + 2)
                if j < 0:
                    raise self.err("註解 /* 沒有結束")
                self.i = j + 2
            else:
                break

    def expect(self, ch: str) -> None:
        self.skip_ws()
        if self.peek() != ch:
            raise self.err(f"預期 '{ch}'，實際為 {self.peek()!r}")
        self.i += 1

    # ---------- 值 ----------
    def value(self):
        self.skip_ws()
        c = self.peek()
        if c == "{":
            return self.obj()
        if c == "[":
            return self.arr()
        if c in "`\"'":
            return self.string()
        if c == "-" or c.isdigit():
            m = _NUMBER.match(self.s, self.i)
            if not m:
                raise self.err("數字格式錯誤")
            self.i = m.end()
            t = m.group(0)
            return float(t) if any(x in t for x in ".eE") else int(t)
        m = _IDENT.match(self.s, self.i)
        if m:
            word = m.group(0)
            if word in ("true", "false", "null"):
                self.i = m.end()
                return {"true": True, "false": False, "null": None}[word]
            raise self.err(f"不支援的運算式或識別字 {word!r}（本解析器只接受資料常值）")
        raise self.err(f"無法辨識的字元 {c!r}")

    def obj(self) -> JSObject:
        o = JSObject()
        o.line = self.lines.line(self.i)
        self.expect("{")
        while True:
            self.skip_ws()
            if self.peek() == "}":
                self.i += 1
                return o
            # 鍵
            c = self.peek()
            if c in "\"'`":
                key = self.string()
            elif _IDENT_START.match(c or " "):
                m = _IDENT.match(self.s, self.i)
                key = m.group(0)
                self.i = m.end()
            else:
                raise self.err(f"物件鍵格式錯誤 {c!r}")
            self.expect(":")
            self.skip_ws()
            vline = self.lines.line(self.i)
            val = self.value()
            if key in o:
                o.dup_keys.append(key)
            o[key] = val
            o.key_lines[key] = vline
            o.key_order.append(key)
            self.skip_ws()
            c = self.peek()
            if c == ",":
                self.i += 1
                continue
            if c == "}":
                self.i += 1
                return o
            raise self.err(f"物件中預期 ',' 或 '}}'，實際為 {c!r}")

    def arr(self) -> JSArray:
        a = JSArray()
        a.line = self.lines.line(self.i)
        self.expect("[")
        while True:
            self.skip_ws()
            if self.peek() == "]":
                self.i += 1
                return a
            if self.peek() == ",":
                raise self.err("陣列中出現空元素（連續逗號），不支援")
            a.item_lines.append(self.lines.line(self.i))
            a.append(self.value())
            self.skip_ws()
            c = self.peek()
            if c == ",":
                self.i += 1
                continue
            if c == "]":
                self.i += 1
                return a
            raise self.err(f"陣列中預期 ',' 或 ']'，實際為 {c!r}")

    def string(self) -> str:
        q = self.peek()
        start = self.i
        self.i += 1
        s, n = self.s, len(self.s)
        out: list[str] = []
        while True:
            if self.i >= n:
                raise self.err("字串沒有結束", start)
            c = s[self.i]
            if c == q:
                self.i += 1
                break
            if c == "\\":
                self.i += 1
                out.append(self.escape(template=(q == "`")))
                continue
            if q == "`":
                if c == "$" and s.startswith("${", self.i):
                    raise self.err("模板字串含 ${} 插值，不屬於純資料，停止解析")
                if c == "\r":
                    # 依 ECMAScript 規範，模板字串中的 CRLF / CR 視為 LF
                    self.i += 2 if s.startswith("\r\n", self.i) else 1
                    out.append("\n")
                    continue
            elif c in "\r\n":
                raise self.err("一般字串中不得直接換行", start)
            out.append(c)
            self.i += 1
        return "".join(out)

    def escape(self, template: bool) -> str:
        s = self.s
        c = self.peek()
        if c == "":
            raise self.err("跳脫字元不完整")
        simple = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v"}
        if c in simple:
            self.i += 1
            return simple[c]
        if c == "0" and not (self.i + 1 < len(s) and s[self.i + 1].isdigit()):
            self.i += 1
            return "\0"
        if c == "x":
            h = s[self.i + 1:self.i + 3]
            if len(h) != 2 or not _HEX.fullmatch(h):
                raise self.err("\\x 跳脫格式錯誤")
            self.i += 3
            return chr(int(h, 16))
        if c == "u":
            if s.startswith("{", self.i + 1):
                j = s.find("}", self.i + 2)
                h = s[self.i + 2:j] if j > 0 else ""
                if not h or not _HEX.fullmatch(h):
                    raise self.err("\\u{} 跳脫格式錯誤")
                self.i = j + 1
                return chr(int(h, 16))
            h = s[self.i + 1:self.i + 5]
            if len(h) != 4 or not _HEX.fullmatch(h):
                raise self.err("\\u 跳脫格式錯誤")
            self.i += 5
            cp = int(h, 16)
            # 組合 UTF-16 代理對
            if 0xD800 <= cp <= 0xDBFF and s.startswith("\\u", self.i):
                h2 = s[self.i + 2:self.i + 6]
                if len(h2) == 4 and _HEX.fullmatch(h2) and 0xDC00 <= int(h2, 16) <= 0xDFFF:
                    self.i += 6
                    return chr(0x10000 + ((cp - 0xD800) << 10) + (int(h2, 16) - 0xDC00))
            return chr(cp)
        if c == "\r":  # 行接續
            self.i += 2 if s.startswith("\r\n", self.i) else 1
            return ""
        if c in "\n\u2028\u2029":
            self.i += 1
            return ""
        if c.isdigit():
            raise self.err("不支援八進位跳脫字元")
        # 其餘為恆等跳脫，例如 \` \" \' \\
        self.i += 1
        return c


def parse_literal(text: str, pos: int, lines: LineIndex | None = None):
    """從 text[pos] 開始解析一個常值，回傳 (值, 結束位置)。"""
    lines = lines or LineIndex(text)
    p = _Parser(text, pos, lines)
    val = p.value()
    return val, p.i
