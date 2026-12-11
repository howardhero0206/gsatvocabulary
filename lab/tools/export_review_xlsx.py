#!/usr/bin/env python3
"""Phase 8.1：把 export_review.mjs 產生的 JSON 轉成 Excel（.xlsx），方便教師審查。

用法（repo 根目錄）：python3 lab/tools/export_review_xlsx.py <輸出資料夾>
需要 openpyxl（只用於產生審查檔；網站本身不需要）。
- pending-180.xlsx：工作表「待審 180 題」，最後兩欄「教師修改建議」「教師審查結果」留白，審查結果有下拉選單（通過／修改後通過／不通過）。
- auto-samples.xlsx：已開放題型抽樣。
- lexicon-warnings-16.xlsx：16 個同卡字義重複 warning（每個字義一列）。
所有文字以字串寫入（不會被 Excel 當成公式執行）。
"""
import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

out = Path(sys.argv[1])
HEAD_FILL = PatternFill("solid", fgColor="DCE8E6")
WRAP = Alignment(wrap_text=True, vertical="top")


def safe(v):
    if v is None:
        return ""
    if isinstance(v, (int, float)):
        return v
    s = str(v)
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") else s


def sheet(wb, title, head, rows, widths, review=False):
    ws = wb.create_sheet(title)
    ws.append([h for h in head])
    for c in ws[1]:
        c.font = Font(bold=True)
        c.fill = HEAD_FILL
        c.alignment = WRAP
    for r in rows:
        ws.append([safe(v) for v in r])
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = WRAP
            if isinstance(c.value, str):
                c.data_type = "s"
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[ws.cell(row=1, column=i).column_letter].width = w
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions
    if review and rows:
        col = ws.cell(row=1, column=len(head)).column_letter
        dv = DataValidation(type="list", formula1='"通過,修改後通過,不通過"', allow_blank=True)
        ws.add_data_validation(dv)
        dv.add(f"{col}2:{col}{len(rows) + 1}")
    return ws


def from_rows(fname, title, xname, review):
    d = json.loads((out / fname).read_text(encoding="utf-8"))
    cols = d.get("columns")
    keys = list(cols.keys())
    head = [cols[k] for k in keys]
    rows = [[r.get(k, "") for k in keys] for r in d["rows"]]
    widths = [22 if k in ("questionId", "senseId") else 60 if k in ("question", "explanation", "source") else 30 if k in ("A", "B", "C", "D", "translation", "teacherSuggestion") else 14 for k in keys]
    wb = Workbook()
    wb.remove(wb.active)
    sheet(wb, title, head, rows, widths, review=review)
    info = wb.create_sheet("說明")
    info.append(["本檔由 lab/tools/export_review.mjs + export_review_xlsx.py 產生，只供審查；網站不會讀取。"])
    info.append(["待審題目在 Howard 審查前不會出題；審查決定請在網站「自我測驗 → 教師題庫」匯出，再經 GitHub PR 更新 data/quiz/review-overrides.json。"])
    info.append(["自動檢查只能確認格式與規則可判斷的問題，不能保證英文語意上答案唯一，仍需人工審查。"])
    wb.save(out / xname)
    return len(rows)


n1 = from_rows("pending-180.json", "待審 180 題", "pending-180.xlsx", True)
d = json.loads((out / "auto-samples.json").read_text(encoding="utf-8"))
d["columns"] = json.loads((out / "pending-180.json").read_text(encoding="utf-8"))["columns"]
(out / "_samples_tmp.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
n2 = from_rows("_samples_tmp.json", "已開放題型抽樣", "auto-samples.xlsx", True)
(out / "_samples_tmp.json").unlink()

w = json.loads((out / "lexicon-warnings-16.json").read_text(encoding="utf-8"))
head = ["編號", "詞條", "entryId", "詞卡", "學測來源", "senseId", "欄位", "詞性", "中文字義", "英文例句", "例句中文", "出現在哪些題型", "被當成其他題目選項的次數", "重複原因", "是否影響出題", "是否影響學習統計", "是否影響歷屆頻率", "建議修正方式", "Howard 決定"]
rows = []
for x in w["rows"]:
    for s in x["senses"]:
        rows.append([x["no"], x["word"], x["entryId"], x["recordId"], x["source"], s["senseId"], s["slot"], s["pos"], s["text"], s["exampleEn"], s["exampleZh"], "、".join(dict.fromkeys(s["quizTypes"])) or "（無）", s["asDistractor"], x["reason"], x["affectsQuiz"], x["affectsStats"], x["affectsFrequency"], x["suggestion"], ""])
wb = Workbook()
wb.remove(wb.active)
sheet(wb, "16 個 warning", head, rows, [6, 14, 10, 12, 40, 16, 10, 8, 24, 50, 40, 40, 10, 40, 40, 40, 30, 40, 16])
wb.save(out / "lexicon-warnings-16.xlsx")
print(f"pending-180.xlsx {n1} 列、auto-samples.xlsx {n2} 列、lexicon-warnings-16.xlsx {len(rows)} 列 → {out}")
