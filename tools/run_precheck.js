// Chạy tiền kiểm cả bộ hồ sơ mô phỏng và so với expected_results.json. Chạy: node tools/run_precheck.js
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "..", "ho_so_mo_phong");
const P = require("../gs-precheck.js"), read = f => fs.readFileSync(path.join(D, f), "utf8");
const preg = JSON.parse(read("project_register.json")), [head, ...rows] = read("unit_register.csv").replace(/^\ufeff/, "").trim().split(/\r?\n/).map(l => l.split(","));
const units = rows.map(r => { const o = Object.fromEntries(head.map((h, i) => [h, r[i]])); return { unit_id: o.unit_id, building_id: o.building_id, floor: +o.floor, no: +o.unit_no, gross: +o.area_centerline_m2, source: o.area_source }; });
const reg = { units, sources: preg.sources, project_id: preg.project_id, parcel: preg.parcel };
const exp = JSON.parse(read("expected_results.json")).results, key = f => [f.rule, f.level, f.document, f.field].join("|");
let bad = 0;
for (const d of JSON.parse(read("index.json")).dossiers) {
  const docs = d.files.map(f => P.extract(f, read(d.folder + "/" + f))), r = P.check(docs, reg), e = exp.find(x => x.dossier_id === d.dossier_id);
  const got = new Set(r.findings.map(key)), want = new Set(e.findings.map(key));
  const miss = [...want].filter(k => !got.has(k)), extra = [...got].filter(k => !want.has(k));
  const ok = r.status === e.status && P.subject(docs) === e.unit_id && !miss.length && !extra.length; if (!ok) bad++;
  console.log((ok ? "ĐẠT " : "SAI ") + d.dossier_id, r.status, r.findings.length + " mục", miss.length ? "thiếu: " + miss : "", extra.length ? "thừa: " + extra : "");
}
process.exit(bad ? 1 : 0);
