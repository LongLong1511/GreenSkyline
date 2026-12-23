// Sinh ho_so_mo_phong/project_register.json và unit_register.csv từ gs-registry.js + gs-data.js, để web và hồ sơ dùng chung một nguồn số liệu.
// Chạy: node tools/export_registers.js
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
global.window = global;
Object.defineProperty(global, "localStorage", { value: { getItem() { return null; }, setItem() {}, removeItem() {} }, configurable: true });
const R = require("../gs-registry.js"); require("../gs-data.js"); const G = global.GSData, out = path.join(ROOT, "ho_so_mo_phong");
const F = (value, source, ref, data_status) => ({ value, source, ref, data_status });
const reg = {
  notice: "Sổ dự án của nguyên mẫu nghiên cứu, không phải hồ sơ địa chính. Trường null là chưa có nguồn.",
  project_id: R.PROJECT.project_id, project_id_status: "ASSUMED (mã nội bộ của nguyên mẫu)",
  legal_name: R.PROJECT.legal_name, trade_name: R.PROJECT.trade_name, site_area_m2: R.PROJECT.site_area_m2, parcel: R.PROJECT.parcel,
  buildings: G.TOWERS.map(t => { const b = R.BUILDINGS[t.id]; return {
    building_id: b.building_id, name: t.id, floors: F(t.floors, "SRC-GPXD-1713", b.ref, "SOURCE_UNREVIEWED"), units_permit: F(b.total, "SRC-GPXD-1713", b.ref, "SOURCE_UNREVIEWED"),
    units_with_plan: F(t.plan.length, "SRC-CAD-T3", "mặt bằng tầng 3", "SOURCE_UNREVIEWED"), plan_floors: [R.PLAN_FLOOR],
    map_position: F("trong gs-data.js", "SRC-OSM", null, "ASSUMED") }; }),
  land_assets: R.ASSETS, land_assets_note: "Theo thiết kế được cấp phép, chưa phải hiện trạng hoàn công hay tài sản đã đăng ký",
  unit_totals: [
    { value: 1296, scope: "Toàn dự án", source: "SRC-GPXD-1713", ref: "trang 4" },
    { value: G.TOWERS.reduce((a, t) => a + R.BUILDINGS[t.id].total, 0), scope: "Cộng 4 tháp T1, T2, T3A, T3B", source: "SRC-GPXD-1713", ref: "trang 3–4" },
    { value: 1251, scope: "Mục C.HỘ trong bảng tổng hợp", source: "SRC-N1", ref: "trang 1" } ],
  unit_totals_status: "Chưa xác minh, không chọn số nào làm số đúng",
  sources: R.SOURCES, open_issues: R.ISSUES };
fs.writeFileSync(path.join(out, "project_register.json"), JSON.stringify(reg, null, 2) + "\n");
const cols = ["unit_id", "display_code", "parcel_id", "project_id", "building_id", "floor_id", "floor", "unit_no", "area_centerline_m2", "area_source", "area_status", "area_clear_m2", "plan_path", "plan_status", "data_status"];
const rows = G.UNITS.map(u => [u.unit_id, u.code, u.parcel_id || "", u.project_id, u.building_id, u.floor_id, u.floor, u.no, u.gross, u.source, "SOURCE_UNREVIEWED", "", "gs-data.js#CAD_PLAN." + u.tower, "SOURCE_UNREVIEWED", u.data_status]);
fs.writeFileSync(path.join(out, "unit_register.csv"), "\ufeff" + [cols, ...rows].map(r => r.join(",")).join("\r\n") + "\r\n");
console.log("Đã ghi", rows.length, "căn");
