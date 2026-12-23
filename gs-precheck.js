/* Green Skyline – tiền kiểm hồ sơ mô phỏng (chạy được cả trên trình duyệt lẫn Node).
   Trích trường theo mẫu "Nhãn: giá trị" và so bằng quy tắc cố định. KHÔNG có mô hình AI ở đây.
   Kết quả chỉ nêu thiếu / mâu thuẫn, không kết luận về pháp lý hay quyền sở hữu. */
(function (root) {
"use strict";
const RULESET = "0.1 (23/12/2026)";
const WATERMARK = "MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ";

const DOC_TYPES = { DE_NGHI: "Phiếu đề nghị ghi nhận thông tin căn", MAT_BANG: "Phiếu trích mặt bằng căn", TONG_HOP: "Phiếu tổng hợp dữ liệu căn" };
// nhãn trong tài liệu -> tên trường
const LABELS = {
  "loại tài liệu": "doc_type", "mã tài liệu": "document_id", "mã hồ sơ": "dossier_id", "mã dự án": "project_id",
  "mã tòa": "building_id", "mã toà": "building_id", "tầng": "floor", "số căn": "unit_no", "mã căn": "unit_id",
  "diện tích tim tường (m2)": "area_m2", "nguồn bản vẽ": "drawing_ref", "số tờ bản đồ": "map_sheet", "số thửa": "parcel_no"
};
const FIELD_NAMES = { doc_type: "Loại tài liệu", document_id: "Mã tài liệu", dossier_id: "Mã hồ sơ", project_id: "Mã dự án", building_id: "Mã tòa", floor: "Tầng",
  unit_no: "Số căn", unit_id: "Mã căn", area_m2: "Diện tích tim tường", drawing_ref: "Nguồn bản vẽ", map_sheet: "Số tờ bản đồ", parcel_no: "Số thửa", watermark: "Dòng cảnh báo mô phỏng" };
const REQUIRED = {
  DE_NGHI:  ["document_id", "dossier_id", "project_id", "building_id", "floor", "unit_no", "unit_id", "area_m2"],
  MAT_BANG: ["document_id", "dossier_id", "building_id", "floor", "unit_id", "area_m2", "drawing_ref"],
  TONG_HOP: ["document_id", "dossier_id", "project_id", "building_id", "floor", "unit_no", "unit_id", "area_m2", "drawing_ref"]
};
const RULES = {
  R01: "Đủ 3 loại tài liệu", R02: "Mỗi tài liệu có dòng cảnh báo mô phỏng", R03: "Đủ trường bắt buộc", R04: "Mã căn có trong sổ căn",
  R05: "Mã căn khớp mã tòa, tầng, số căn", R06: "Các tài liệu cùng nói về một căn", R07: "Diện tích khớp sổ căn (lệch tối đa 0,1 m²)",
  R08: "Nguồn bản vẽ có trong sổ nguồn", R09: "Số tờ, số thửa đã xác minh", R10: "Mã dự án khớp sổ dự án"
};
const AREA_TOL = 0.1;

function norm(s) { return String(s).normalize("NFC").trim().toLowerCase().replace(/\s+/g, " "); }
function num(s) { const v = parseFloat(String(s).replace(/\s/g, "").replace(",", ".")); return isFinite(v) ? v : null; }

// văn bản -> { type, fields: { tên: { value, line } }, watermark }
function extract(name, text) {
  const lines = String(text).normalize("NFC").replace(/^\uFEFF/, "").split(/\r?\n/), fields = {};
  lines.forEach(function (ln, i) {
    const m = ln.match(/^\s*([^:]{2,40}):\s*(.*)$/); if (!m) return;
    const key = LABELS[norm(m[1])]; if (!key || fields[key]) return;
    const v = m[2].trim();
    if (v && !/^\(?(chưa xác minh|để trống)\)?$/i.test(v)) fields[key] = { value: v, line: i + 1 };
  });
  const t = fields.doc_type ? norm(fields.doc_type.value) : "";
  const type = Object.keys(DOC_TYPES).find(function (k) { return t.indexOf(norm(DOC_TYPES[k])) === 0; }) || null;
  return { name: name, type: type, fields: fields, watermark: lines.some(function (l) { return l.indexOf(WATERMARK) >= 0; }), lines: lines };
}

// docs: kết quả extract(); reg: { units: [{unit_id, building_id, floor, no, gross}], sources: {id:..}, project_id, parcel }
function check(docs, reg) {
  const out = [];
  const add = function (rule, level, doc, field, msg, source) {
    out.push({ rule: rule, level: level, document: doc ? (doc.fields.document_id ? doc.fields.document_id.value : doc.name) : null,
      field: field || null, line: doc && field && doc.fields[field] ? doc.fields[field].line : null, message: msg, checked_against: source });
  };
  const val = function (d, f) { return d.fields[f] ? d.fields[f].value : null; };
  Object.keys(DOC_TYPES).forEach(function (k) {
    if (!docs.some(function (d) { return d.type === k; })) add("R01", "missing", null, k, "Thiếu tài liệu: " + DOC_TYPES[k], "Danh mục thành phần hồ sơ");
  });
  docs.forEach(function (d) {
    if (!d.type) add("R01", "missing", d, "doc_type", "Không nhận ra loại tài liệu của " + d.name, "Danh mục thành phần hồ sơ");
    if (!d.watermark) add("R02", "missing", d, "watermark", "Thiếu dòng “" + WATERMARK + "”", "Quy ước bộ hồ sơ mô phỏng");
    (REQUIRED[d.type] || []).forEach(function (f) { if (!d.fields[f]) add("R03", "missing", d, f, "Thiếu trường " + FIELD_NAMES[f], "Danh mục trường bắt buộc"); });
    const pid = val(d, "project_id"); if (pid && pid !== reg.project_id) add("R10", "conflict", d, "project_id", "Mã dự án " + pid + " khác sổ dự án (" + reg.project_id + ")", "project_register.json");
    const id = val(d, "unit_id"), u = id && reg.units.find(function (x) { return x.unit_id === id; });
    if (id && !u) add("R04", "conflict", d, "unit_id", "Mã căn " + id + " không có trong sổ căn", "unit_register.csv");
    if (u) {
      const b = val(d, "building_id"), f = val(d, "floor"), n = val(d, "unit_no"), a = d.fields.area_m2 ? num(val(d, "area_m2")) : null;
      if (b && b !== u.building_id) add("R05", "conflict", d, "building_id", "Mã tòa " + b + " không khớp mã căn " + id, "unit_register.csv");
      if (f && num(f) !== u.floor) add("R05", "conflict", d, "floor", "Tầng " + f + " không khớp mã căn " + id, "unit_register.csv");
      if (n && num(n) !== u.no) add("R05", "conflict", d, "unit_no", "Số căn " + n + " không khớp mã căn " + id, "unit_register.csv");
      if (d.fields.area_m2 && a === null) add("R07", "conflict", d, "area_m2", "Không đọc được diện tích “" + val(d, "area_m2") + "”", "unit_register.csv");
      if (a !== null && Math.abs(a - u.gross) > AREA_TOL + 1e-9) add("R07", "conflict", d, "area_m2", "Diện tích " + val(d, "area_m2") + " m² khác sổ căn (" + String(u.gross).replace(".", ",") + " m²)", "unit_register.csv, nguồn " + u.source);
    }
    const s = val(d, "drawing_ref"); if (s && !reg.sources[s]) add("R08", "conflict", d, "drawing_ref", "Nguồn bản vẽ " + s + " không có trong sổ nguồn", "project_register.json");
  });
  const ids = docs.filter(function (d) { return d.fields.unit_id; });
  if (ids.length > 1) {
    const base = ids.find(function (d) { return d.type === "DE_NGHI"; }) || ids[0];
    ids.forEach(function (d) { if (d !== base && val(d, "unit_id") !== val(base, "unit_id")) add("R06", "conflict", d, "unit_id", "Mã căn " + val(d, "unit_id") + " khác mã căn " + val(base, "unit_id") + " trong " + (val(base, "document_id") || base.name), val(base, "document_id") || base.name); });
  }
  if (!reg.parcel || !reg.parcel.parcel_no) add("R09", "note", null, "parcel_no", "Số tờ, số thửa của dự án chưa xác minh nên chưa đối chiếu được", "project_register.json");
  const status = out.some(function (x) { return x.level === "conflict"; }) ? "conflict" : out.some(function (x) { return x.level === "missing"; }) ? "missing" : "pass";
  return { status: status, findings: out, ruleset: RULESET };
}
// căn mà bộ hồ sơ nói tới (lấy theo phiếu đề nghị)
function subject(docs) { const d = docs.find(function (x) { return x.type === "DE_NGHI" && x.fields.unit_id; }) || docs.find(function (x) { return x.fields.unit_id; }); return d ? d.fields.unit_id.value : null; }

/* ---- Hỏi đáp chế độ mock: tìm đoạn khớp từ khoá, luôn trích nguyên dòng kèm tên tài liệu và số dòng ---- */
const STOP = "la gi co bao nhieu cua o tai trong cho ve voi va cac nhung mot nao the khong duoc theo do nay thi hay toi can biet hoi may ai dau".split(" ");
function plain(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); }
function tokens(s) { return (plain(s).match(/[a-z0-9]+/g) || []).filter(function (t) { return STOP.indexOf(t) < 0; }); }
function ask(question, corpus) { // corpus: [{ title, lines }]
  const q = Array.from(new Set(tokens(question))); if (!q.length) return [];
  const rows = [];
  corpus.forEach(function (d) { d.lines.forEach(function (l, i) { if (l.trim() && l.indexOf(WATERMARK) < 0) rows.push({ title: d.title, line: i + 1, text: l.trim(), tk: new Set(tokens(d.title + " " + l)), own: new Set(tokens(l)) }); }); });
  const w = {}; q.forEach(function (t) { const n = rows.filter(function (r) { return r.tk.has(t); }).length; w[t] = n ? Math.log(1 + rows.length / n) : Math.log(1 + rows.length); });
  const total = q.reduce(function (a, t) { return a + w[t]; }, 0);
  return rows.map(function (r) { return { title: r.title, line: r.line, text: r.text, own: q.some(function (t) { return r.own.has(t); }), score: q.reduce(function (a, t) { return a + (r.tk.has(t) ? w[t] : 0); }, 0) / total }; })
    .filter(function (r) { return r.own && r.score >= 0.6; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
}

root.GSPrecheck = { RULESET, WATERMARK, DOC_TYPES, FIELD_NAMES, RULES, extract, check, subject, ask };
if (typeof module !== "undefined" && module.exports) module.exports = root.GSPrecheck;
})(typeof window !== "undefined" ? window : globalThis);
