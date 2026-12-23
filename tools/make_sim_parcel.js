// Sinh data/parcel.geojson: MỘT thửa GIẢ ĐỊNH bao quanh 4 tòa, để chạy thử lớp thửa 2D khi chưa có bản đồ địa chính.
// Cách dựng: bao lồi của khối đế và 4 tòa, nới đều ra ngoài đến khi đạt diện tích khu đất trong GPXD 1713 (trang 2).
// Chạy: node tools/make_sim_parcel.js   (tệp thật thì chép đè data/parcel.geojson, không chạy lại script này)
const fs = require("fs"), path = require("path");
global.window = global;
Object.defineProperty(global, "localStorage", { value: { getItem() { return null; }, setItem() {}, removeItem() {} }, configurable: true });
const R = require("../gs-registry.js"); require("../gs-data.js"); const G = global.GSData, P = R.PROJECT;
const file = path.join(__dirname, "..", "data", "parcel.geojson");
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { features: [] };
if (old.features.some(f => f.properties.data_status !== "ASSUMED")) { console.error("parcel.geojson đang có thửa không phải giả định, dừng để không ghi đè."); process.exit(1); }
const pts = G.PODIUM_POLY.flatMap(p => p.outer).concat(G.TOWERS.flatMap(t => t.outline.map(q => G.towerToSite(t, q[0], q[1])))).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const half = a => { const h = []; for (const p of a) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
let hull = half(pts).concat(half(pts.slice().reverse()));
hull = hull.filter((p, i) => { const q = hull[(i + 1) % hull.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 3; }); // bỏ đỉnh quá sát nhau
const area = p => Math.abs(G.polyArea(p)), target = P.site_area_m2.value, base = area(hull);
let lo = -5, hi = 40; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; area(G.offsetPoly(hull, m)) < target ? lo = m : hi = m; }
const ring = G.offsetPoly(hull, lo);
const out = G.TOWERS.flatMap(t => t.outline.map(q => G.towerToSite(t, q[0], q[1]))).filter(q => !G.pointInPoly(q[0], q[1], ring)).length;
const fc = { type: "FeatureCollection", features: [{ type: "Feature", properties: {
  parcel_id: P.parcel.parcel_id, project_id: P.project_id, map_sheet: null, parcel_no: null, area_m2: target,
  source: "Hình giả định dựng quanh 4 tòa, diện tích theo GPXD 1713 trang 2", source_version: "Mô phỏng 23/12/2026", data_status: "ASSUMED",
  note: "MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ" }, geometry: { type: "Polygon", coordinates: [G.polyRing(null, ring).map(c => c.map(v => +v.toFixed(7)))] } }] };
fs.writeFileSync(file, JSON.stringify(fc, null, 1) + "\n");
console.log("Bao lồi", base.toFixed(0), "m², nới", lo.toFixed(2), "m, thửa", area(ring).toFixed(2), "m²,", ring.length, "đỉnh, đỉnh tòa nằm ngoài thửa:", out);
