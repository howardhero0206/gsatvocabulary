// crosscheck_node.mjs — 以 Node.js（與 Chrome 相同的 V8 引擎）獨立核對轉換結果
//
// 做法：直接「執行」原始 HTML 中的 `const VOC = {...}`（放在隔離的 vm 沙盒中，沒有 document／網路／檔案權限，
// 也不執行網頁的繪製程式），得到瀏覽器實際看到的 VOC 資料；再只用年度 JSON 重建 VOC，兩者逐欄比較。
// 這與 Python 解析器完全獨立，可證明轉換沒有遺漏或改動任何文字。
//
// 用法（repo 根目錄）：node lab/tools/crosscheck_node.mjs [repo 根目錄]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(process.argv[2] || ".");
const yearsDir = path.join(root, "lab/data/years");
const files = fs.readdirSync(yearsDir).filter((f) => /^gsat-\d{3}\.json$/.test(f)).sort();

function canon(x) {
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === "object") {
    const o = {};
    for (const k of Object.keys(x).sort()) o[k] = canon(x[k]);
    return o;
  }
  return x;
}

function rebuild(doc) {
  const recs = new Map(doc.records.map((r) => [r.recordId, r]));
  const voc = {};
  for (const k of ["brand", "title", "meta", "footer", "legend"]) voc[k] = doc.meta[k];
  Object.assign(voc, doc.extra || {});
  voc.sections = doc.sections.map((s) => {
    const so = { id: s.sectionId, label: s.label, range: s.range, kind: s.kind, count: s.declaredCount };
    if (s.note !== null) so.note = s.note;
    Object.assign(so, s.extra || {});
    so.groups = s.groups.map((g) => ({
      sub: g.sub,
      items: g.recordIds.map((id) => {
        const r = recs.get(id);
        const [o, ...xs] = r.senses;
        return Object.assign({
          w: r.headwordRaw, src: r.src, sense: o.text, ex1: o.example.en, zh1: o.example.zh,
          exts: xs.map((x) => Object.assign({ sense: x.text, ex: x.example.en, zh: x.example.zh }, x.extra || {})),
        }, r.extra || {});
      }),
    }));
    return so;
  });
  return voc;
}

let items = 0, senses = 0, strings = 0;
const problems = [];
for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(path.join(yearsDir, f), "utf8"));
  const html = fs.readFileSync(path.join(root, doc.source.file), "utf8");
  const start = html.indexOf("const VOC =");
  const end = html.indexOf("(function(){", start);
  if (start < 0 || end < 0) { problems.push(`${doc.source.file}: 找不到 VOC 區段`); continue; }
  const code = html.slice(start, end) + "\n;VOC";
  const VOC = vm.runInNewContext(code, Object.create(null), { timeout: 5000 });
  const a = JSON.stringify(canon(VOC));
  const b = JSON.stringify(canon(rebuild(doc)));
  if (a !== b) {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    problems.push(`${doc.year}: 第 ${i} 字元起不同：${a.slice(i, i + 60)} ≠ ${b.slice(i, i + 60)}`);
  }
  for (const s of VOC.sections) for (const g of s.groups) for (const it of g.items) {
    items++; senses += 1 + it.exts.length; strings += 5 + it.exts.length * 3;
  }
}
if (problems.length) {
  console.log(problems.join("\n"));
  console.log(`不一致：${problems.length} 個年度`);
  process.exit(1);
}
console.log(`V8 執行原始 VOC 與年度 JSON 重建結果完全相同：${files.length} 個年度、${items} 張詞卡、${senses} 個字義、${strings} 個文字欄位`);
