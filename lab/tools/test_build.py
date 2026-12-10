# -*- coding: utf-8 -*-
"""
test_build.py — Phase 1 轉換程式單元測試（Python 標準函式庫 unittest）

執行：python3 -m unittest discover -s lab/tools -p "test_*.py" -v
（verify_lexicon.py 也會自動執行）
"""
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import build_lexicon as B  # noqa: E402
from jsliteral import JSParseError, parse_literal  # noqa: E402


class TestJSLiteral(unittest.TestCase):
    def p(self, src):
        return parse_literal(src, 0)[0]

    def test_object_array_comments_trailing_commas(self):
        v = self.p('{ a:1, "b":[true,false,null,], /* c */ c:`x`, // d\n d:-2.5, }')
        self.assertEqual(v, {"a": 1, "b": [True, False, None], "c": "x", "d": -2.5})

    def test_template_and_escapes(self):
        v = self.p(r'{ t:`it\`s ok\n中`, d:"say \"hi\"", s:' + "'it\\'s'" + r', u:"中\u{1F600}", e:`a\\b` }')
        self.assertEqual(v["t"], "it`s ok\n中")
        self.assertEqual(v["d"], 'say "hi"')
        self.assertEqual(v["s"], "it's")
        self.assertEqual(v["u"], "中\U0001F600")
        self.assertEqual(v["e"], "a\\b")

    def test_template_keeps_unicode_quotes(self):
        self.assertEqual(self.p("`project’s “x”`"), "project’s “x”")

    def test_line_numbers(self):
        v = self.p('{\n a:`1`,\n b:{\n  c:`2` } }')
        self.assertEqual(v.line, 1)
        self.assertEqual(v.key_lines, {"a": 2, "b": 3})
        self.assertEqual(v["b"].key_lines, {"c": 4})

    def test_duplicate_keys_recorded(self):
        v = self.p("{a:1,a:2}")
        self.assertEqual(v["a"], 2)
        self.assertEqual(v.dup_keys, ["a"])

    def test_rejects_code(self):
        for bad in ["{a:`${x}`}", "{a:foo()}", "{a:1", '{a:"x\ny"}', "{a:[1,,2]}", "{a:`x}"]:
            with self.assertRaises(JSParseError, msg=bad):
                self.p(bad)


class TestSenseParsing(unittest.TestCase):
    H = {"advance"}

    def ps(self, t, kind="original"):
        return B.parse_sense(t, kind, self.H)

    def test_pos_first(self):
        r = self.ps("vt./vi. 推進、前進")
        self.assertEqual((r["posRaw"], r["pos"], r["meaning"], r["parse"]), ("vt./vi.", ["vt", "vi"], "推進、前進", "pos"))

    def test_meaning_split_only_before_english(self):
        self.assertEqual(self.ps("n. 進展；in advance 預先", "extended")["meaning"], "進展")
        self.assertEqual(self.ps("vt. 強調；使承受壓力")["meaning"], "強調；使承受壓力")
        self.assertEqual(self.ps("adj. 比較級：更可接受的")["meaning"], "比較級：更可接受的")
        r = self.ps("adj./p.p. 鑄造的：cast iron")
        self.assertEqual((r["pos"], r["meaning"]), (["adj", "pp"], "鑄造的"))

    def test_compound_pos(self):
        self.assertEqual(self.ps("n. phr. 對…的依賴")["pos"], ["n", "phr"])
        self.assertEqual(self.ps("vi./linking v. 留下、維持")["pos"], ["vi", "linking-v"])
        self.assertEqual(self.ps("prep. + pron. 為了那件事")["pos"], ["prep", "pron"])
        self.assertEqual(self.ps("idiom 打破僵局(A)")["pos"], ["idiom"])
        r = self.ps("n.(商店)店員；shop assistant", "extended")
        self.assertEqual((r["pos"], r["gloss"]), (["n"], "(商店)店員；shop assistant"))

    def test_secondary_pos_same_form(self):
        self.assertEqual(self.ps("n. 附件、共犯(法律)；adj. 附屬的；an accessory to a crime", "extended")["pos"], ["n", "adj"])
        self.assertEqual(self.ps("n. 古董；adj. 古老的；antiquity n. 古代、古物", "extended")["pos"], ["n", "adj"])
        r = self.ps("joyful adj. 歡樂的；social adj. 社交的、社會的；n. 聯誼活動", "extended")
        self.assertEqual((r["form"], r["pos"]), ("joyful", ["adj"]))

    def test_other_form(self):
        r = self.ps("possibility n. 可能性", "extended")
        self.assertEqual((r["form"], r["pos"], r["meaning"], r["parse"]), ("possibility", ["n"], "可能性", "form+pos"))
        r = self.ps("be identical to 與…相同", "extended")
        self.assertEqual((r["form"], r["pos"], r["gloss"], r["parse"]), ("be identical to", [], "與…相同", "form"))
        r = self.ps("keep + O + adj. 維持狀態", "extended")
        self.assertEqual((r["form"], r["pos"]), ("keep + O + adj.", []))

    def test_form_equal_headword(self):
        r = B.parse_sense("light up 使面露喜色", "extended", {"light up"})
        self.assertTrue(r.get("formIsHeadword"))

    def test_grammar_label(self):
        r = self.ps("句型 過去曾經是")
        self.assertEqual((r["label"], r["gloss"], r["pos"]), ("句型", "過去曾經是", []))
        r = self.ps("過去完成式；先於過去時間發生")
        self.assertEqual((r["label"], r["gloss"]), ("過去完成式", "先於過去時間發生"))

    def test_raw_kept(self):
        r = self.ps("be 動詞否定省略")
        self.assertEqual((r["parse"], r["gloss"], r["pos"]), ("raw", "be 動詞否定省略", []))


class TestSrcAndHeadword(unittest.TestCase):
    def test_src_patterns(self):
        cases = {
            "1A": ("question-option", 1, [1, 1], ["A"], None, None),
            "11–15 P2": ("group-paragraph", None, [11, 15], [], None, 2),
            "21–30 選項 A(29)": ("group-option", None, [21, 30], ["A"], 29, None),
            "21–30 選項 J": ("group-option", None, [21, 30], ["J"], None, None),
            "31–34 選C": ("group-option", None, [31, 34], ["C"], None, None),
            "Q36A–D": ("question-options", 36, [36, 36], ["A", "B", "C", "D"], None, None),
            "Q39–42 題幹與選項": ("question-scope", None, [39, 42], [], None, None),
            "Q50 題幹": ("question-scope", 50, [50, 50], [], None, None),
            "47–50 B After Work": ("group-passage", None, [47, 50], [], None, None),
            "16–20 題組": ("group-scope", None, [16, 20], [], None, None),
            "47–50 引言": ("group-scope", None, [47, 50], [], None, None),
        }
        for src, (pat, q, rng, opts, ans, para) in cases.items():
            r = B.parse_src(src)
            self.assertIsNotNone(r, src)
            self.assertEqual((r["pattern"], r["question"], r["questionRange"], r["options"], r["answerFor"], r["paragraph"]),
                             (pat, q, rng, opts, ans, para), src)
        r = B.parse_src("47–50 B After Work")
        self.assertEqual((r["passagePart"], r["passageTitle"]), ("B", "After Work"))
        self.assertIsNone(B.parse_src("不明格式"))

    def test_headword(self):
        self.assertEqual(B.split_headword("dread (dreads)"), ("dread", "dreads"))
        self.assertEqual(B.split_headword("call for"), ("call for", None))
        self.assertEqual(B.norm_key("Aren’t  "), "aren't")

    def test_classify(self):
        self.assertEqual(B.classify("war-torn", []), ("word", "hyphenated"))
        self.assertEqual(B.classify("aren’t", []), ("word", "contraction"))
        self.assertEqual(B.classify("call for", [{"pos": ["phr"], "label": None}]), ("phrase", "phrase"))
        self.assertEqual(B.classify("miss the boat", [{"pos": ["idiom"], "label": None}]), ("phrase", "idiom"))
        self.assertEqual(B.classify("used to be", [{"pos": [], "label": "句型"}]), ("phrase", "pattern"))

    def test_part_mapping(self):
        self.assertEqual(B.part_for("七、題幹及文章重點字詞", "混合題｜第47–50題")[1]["code"], "mixed")
        self.assertEqual(B.part_for("三、文意選填", "")[1]["code"], "wordbank")
        self.assertEqual(B.part_for("七、題幹及文章重點字詞", "混合題｜第47–50題")[0], "passage")


class TestIdStability(unittest.TestCase):
    """模擬原始檔日後被修改，確認既有 ID 永久不變。"""

    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="gsat-test-"))
        for p in ROOT.glob("1??gsat.html"):
            shutil.copy(p, cls.tmp / p.name)
        cls.base = B.build(cls.tmp, None)
        cls.reg = json.loads(json.dumps(cls.base["registry"].to_json()))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def rebuild_with(self, mutate):
        d = Path(tempfile.mkdtemp(prefix="gsat-mut-"))
        try:
            for p in self.tmp.glob("*.html"):
                shutil.copy(p, d / p.name)
            f = d / "111gsat.html"
            f.write_text(mutate(f.read_text("utf-8")), encoding="utf-8")
            return B.build(d, json.loads(json.dumps(self.reg)))
        finally:
            shutil.rmtree(d, ignore_errors=True)

    @staticmethod
    def ids(res):
        return {(s["senseId"], s["text"]) for e in res["lexicon"]["entries"] for s in e["senses"]}

    @staticmethod
    def rec_of(res, rid):
        return next(r for d in res["years"].values() for r in d["records"] if r["recordId"] == rid)

    def test_deterministic(self):
        again = B.build(self.tmp, None)
        self.assertEqual(B.dumps(again["lexicon"]), B.dumps(self.base["lexicon"]))

    def test_registry_reuse_identical(self):
        again = B.build(self.tmp, json.loads(json.dumps(self.reg)))
        self.assertEqual(B.dumps(again["lexicon"]), B.dumps(self.base["lexicon"]))
        self.assertEqual(again["registry"].log["mintedSenses"], [])

    def test_typo_fix_keeps_ids(self):
        res = self.rebuild_with(lambda h: h.replace("sense:`vt./vi. 推進、前進`", "sense:`vt./vi. 推進、向前進`", 1))
        r = self.rec_of(res, "R111-0001")
        self.assertEqual(r["senses"][0]["senseId"], "R111-0001-O")
        self.assertEqual(r["senses"][0]["text"], "vt./vi. 推進、向前進")
        self.assertIn("R111-0001-O", res["registry"].log["senseTextChanged"])

    def test_reordered_exts_follow_content(self):
        before = {s["text"]: s["senseId"] for s in self.rec_of(self.base, "R111-0002")["senses"]}

        def swap(h):
            a = "{ sense:`vt. 發表；deliver a speech`"
            b = "{ sense:`vt. 接生；deliver a baby`"
            i, j = h.index(a), h.index(b)
            la, lb = h[i:h.index("\n", i)], h[j:h.index("\n", j)]
            return h.replace(la, "\x00").replace(lb, la).replace("\x00", lb)
        res = self.rebuild_with(swap)
        after = {s["text"]: s["senseId"] for s in self.rec_of(res, "R111-0002")["senses"]}
        self.assertEqual(before, after)

    def test_insert_and_remove_items(self):
        new_item = ("      { w:`zzzz`, src:`1A`, sense:`n. 測試`, ex1:`Test one.`, zh1:`測試。`,\n"
                    "        exts:[ { sense:`n. 測試二`, ex:`Test two.`, zh:`測試二。` }, ] },\n")

        def mutate(h):
            anchor = "      { w:`advance`, src:`1A`,"
            h = h.replace(anchor, new_item + anchor, 1)
            # 移除 deliver 詞卡
            i = h.index("      { w:`deliver`, src:`1B`,")
            j = h.index("      { w:`offer`, src:`1C`,")
            return h[:i] + h[j:]
        res = self.rebuild_with(mutate)
        self.assertEqual(self.rec_of(res, "R111-0001")["headword"], "advance")   # 既有 ID 不因插入而位移
        self.assertEqual(self.rec_of(res, "R111-0003")["headword"], "offer")
        newr = next(r for d in res["years"].values() for r in d["records"] if r["headword"] == "zzzz")
        self.assertEqual(newr["recordId"], "R111-0173")                          # 新詞卡取得新編號
        self.assertIn("R111-0002", res["registry"].log["retired"])              # 被移除者停用、不重用
        self.assertFalse(any(r["recordId"] == "R111-0002" for d in res["years"].values() for r in d["records"]))
        self.assertTrue(newr["entryId"].startswith("E") and newr["entryId"] > "E00868")


if __name__ == "__main__":
    unittest.main()
