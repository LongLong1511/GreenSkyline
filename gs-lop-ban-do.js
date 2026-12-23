/* Các lớp chuyên đề của bản đồ 2D: quy hoạch, giá đất.
   CÁCH THÊM DỮ LIỆU
   1. Xuất GeoJSON dạng vùng (Polygon/MultiPolygon), hệ tọa độ WGS84 (kinh độ, vĩ độ), chép vào thư mục data/.
   2. Ghi tên tệp vào ô "tep" bên dưới. Đang để null nghĩa là chưa có dữ liệu.
   Thuộc tính lớp quy hoạch: loai_dat (mã loại đất, tô màu theo TT 08/2024/TT-BTNMT), ten, ky, can_cu; mau (mã màu #rrggbb, không bắt buộc).
   Thuộc tính lớp giá đất:   gia (số, đồng/m²), loai_dat, vi_tri, can_cu, ngay. Màu tự chia tối đa 5 mức theo giá.
   Thêm lớp mới: thêm một mục vào LOP. */
(function () {
"use strict";
const LOP = [
  { id: "quy-hoach", ten: "Quy hoạch sử dụng đất", tep: null, kieu: "loai", truong: [["loai_dat", "Loại đất quy hoạch"], ["ten", "Tên khu"], ["ky", "Kỳ quy hoạch"], ["can_cu", "Căn cứ"]] },
  { id: "gia-dat", ten: "Giá đất", tep: null, kieu: "gia", truong: [["gia", "Giá đất"], ["loai_dat", "Loại đất"], ["vi_tri", "Vị trí"], ["can_cu", "Căn cứ"], ["ngay", "Ngày áp dụng"]] }
];
const BAC = ["#dbeafe", "#93c5fd", "#3b82f6", "#1d4ed8", "#172554"], BASE = window.GS_BASE != null ? window.GS_BASE : "greenskyline/";
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), num = v => (+v).toLocaleString("vi-VN");
const hex = s => /^#[0-9a-f]{6}$/i.test(s || "") ? s : null, parts = g => g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
const inRing = (x, y, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
function load(l) {
  if (!l.tep) return Promise.reject(new Error("Chưa có dữ liệu"));
  return l.job = l.job || fetch(BASE + l.tep).then(r => { if (!r.ok) throw new Error("Không mở được tệp " + l.tep); return r.json(); }).then(g => {
    const fs = (g.features || []).filter(f => f.geometry && parts(f.geometry).length); if (!fs.length) throw new Error("Tệp không có vùng nào");
    const p = parts(fs[0].geometry)[0][0][0]; if (Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) throw new Error("Tệp chưa ở hệ tọa độ WGS84");
    if (l.kieu === "gia") { const v = [...new Set(fs.map(f => +f.properties.gia).filter(x => x > 0))].sort((a, b) => a - b), n = Math.min(5, v.length); l.moc = Array.from({ length: n }, (_, i) => v[Math.floor(i * v.length / n)]); l.max = v[v.length - 1]; }
    return l.data = fs;
  });
}
function mau(l, p) {
  if (hex(p.mau)) return p.mau;
  if (l.kieu === "loai") return GSCadastre.color(p.loai_dat);
  let i = -1; (l.moc || []).forEach((m, k) => { if (+p.gia >= m) i = k; }); return i < 0 ? "#e5e7eb" : BAC[l.moc.length === 1 ? 2 : Math.round(i * 4 / (l.moc.length - 1))];
}
const o = (c, t) => `<div class="lg"><i style="background:${c}"></i>${t}</div>`;
function legend(l) {
  if (!l.data) return "";
  if (l.kieu === "gia") return l.moc.map((m, i) => o(mau(l, { gia: m }), i < l.moc.length - 1 ? `Từ ${num(m)} đến dưới ${num(l.moc[i + 1])}` : m === l.max ? num(m) : `Từ ${num(m)} đến ${num(l.max)}`)).join("") + '<div class="lg">Đơn vị: đồng/m²</div>' + (l.data.some(f => !(+f.properties.gia > 0)) ? o("#e5e7eb", "Chưa có giá") : "");
  const m = new Map(); l.data.forEach(f => { const p = f.properties, T = GSCadastre.TYPES[p.loai_dat]; m.set(p.loai_dat, [mau(l, p), T ? T[0] : p.ten || ""]); });
  return [...m].map(([k, v]) => o(v[0], esc(k) + (v[1] ? ": " + esc(v[1]) : ""))).join("");
}
const at = (l, lng, lat) => (l.data || []).find(f => parts(f.geometry).some(p => p.reduce((k, r) => k !== inRing(lng, lat, r), false)));
function info(lng, lat) { // khối "Quy hoạch và giá đất" tại một điểm
  return LOP.map(l => { const f = at(l, lng, lat), rows = f ? l.truong.filter(t => f.properties[t[0]] != null && f.properties[t[0]] !== "").map(t => [t[1], t[0] === "gia" ? num(f.properties.gia) + " đồng/m²" : esc(f.properties[t[0]])]) : [];
    return `<div class="gl-i"><b>${l.ten}</b>${rows.length ? rows.map(r => `<div><span>${r[0]}</span><span>${r[1]}</span></div>`).join("") : `<div><span>${l.loi ? esc(l.loi) : l.data ? "Không có dữ liệu tại vị trí này" : "Chưa có dữ liệu"}</span></div>`}</div>`; }).join("");
}
window.GSLop = { LOP, load, mau, legend, info };
})();
