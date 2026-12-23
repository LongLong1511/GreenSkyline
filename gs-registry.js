/* Green Skyline – sổ đăng ký nguồn, mã định danh và trạng thái dữ liệu (nạp TRƯỚC gs-data.js)
   Chuỗi liên kết: parcel_id → project_id → building_id → floor_id → unit_id → document_id.
   Đây là nguyên mẫu nghiên cứu. Không có trường nào ở đây là dữ liệu địa chính đã được xác nhận. */
(function (root) {
"use strict";

// Trạng thái DỮ LIỆU: mức tin cậy của từng trường
const DATA_STATUS = {
  VERIFIED:          { label: "Đã đối chiếu nguồn",   color: "#16a34a" },
  SOURCE_UNREVIEWED: { label: "Nguồn chưa kiểm tra",  color: "#2f80c2" },
  ASSUMED:           { label: "Giả định/mô phỏng",    color: "#a855f7" },
  MISSING:           { label: "Thiếu dữ liệu",        color: "#94a3b8" }
};
// Trạng thái HỒ SƠ: kết quả tiền kiểm bộ hồ sơ mô phỏng gắn với căn (khác với trạng thái dữ liệu)
const DOSSIER_STATUS = {
  none:     { label: "Chưa có hồ sơ",                 color: "#cbd5e1" },
  pass:     { label: "Mô phỏng: đủ và khớp",          color: "#0d9488" },
  missing:  { label: "Mô phỏng: thiếu thành phần",    color: "#f59e0b" },
  conflict: { label: "Mô phỏng: có mâu thuẫn",        color: "#e11d48" }
};

// Nguồn thật: chỉ ghi tên và phiên bản, tệp gốc KHÔNG nằm trong kho mã này
const SOURCES = {
  "SRC-CAD-T3":   { title: "Tang 3.dwg", kind: "Bản vẽ CAD", version: "Bản trong hồ sơ dự án, chưa rõ ngày phát hành",
                    use: "Ranh căn, đường bao và diện tích tim tường tầng 3 của T1, T2, T3A, T3B", limit: "Chưa đối chiếu bản vẽ được duyệt hoặc hoàn công" },
  "SRC-GPXD-1713":{ title: "Giấy phép xây dựng 1713/GPXD", kind: "Giấy phép", version: "09/5/2023",
                    use: "Số tầng, chiều cao tầng, số căn theo tầng và theo tháp, diện tích khu đất", limit: "Đọc từ bản scan; văn bản 90/SXD-KTKT năm 2025 về điều chỉnh không làm đổi tường bao và diện tích căn, có thêm khu vệ sinh công cộng 52,2 m² ở tầng 3 tháp T2" },
  "SRC-N1":       { title: "GREEN SKYLINE_N1.pdf", kind: "Hồ sơ sản phẩm", version: "Không ghi ngày",
                    use: "Tổng số căn 1.251, mặt bằng cảnh quan tầng 3, vị trí tương đối 4 tòa", limit: "Không phải bản vẽ hoàn công" },
  "SRC-OSM":      { title: "OpenStreetMap và ảnh vệ tinh Esri", kind: "Nền bản đồ", version: "Truy cập 12/2026",
                    use: "Đặt mô hình lên bản đồ", limit: "Không phải tọa độ địa chính" }
};

const PROJECT = {
  project_id: "GSL-PROJ-001",
  legal_name: { value: "Nhà chung cư OCC thuộc dự án Khu đô thị – Thương mại – Dịch vụ Quảng Trường Xanh", source: "SRC-GPXD-1713", ref: "trang 1", data_status: "SOURCE_UNREVIEWED" },
  trade_name: { value: "Green Skyline", source: "SRC-N1", ref: "tên tệp, tiêu đề", data_status: "SOURCE_UNREVIEWED" },
  site_area_m2: { value: 12030.52, source: "SRC-GPXD-1713", ref: "trang 2", data_status: "SOURCE_UNREVIEWED" },
  parcel: { // thửa cha: đang là thửa GIẢ ĐỊNH để chạy thử, thay khi có tờ bản đồ/trích lục đã đối chiếu
    parcel_id: "SIM-PARCEL-001", map_sheet: null, parcel_no: null, land_use: null, geometry: "data/parcel.geojson", data_status: "ASSUMED",
    note: "Ranh thửa là mô phỏng, số tờ và số thửa chưa xác minh. GPXD 1713 (trang 2) có ghi một vị trí thửa, chỉ dùng để đối chiếu khi có bản đồ địa chính."
  }
};

// Số căn theo tầng của từng tháp, GPXD 1713 trang 3–4
const BUILDINGS = {
  T1:  { building_id: "GSL-T1",  total: 305, ref: "trang 3", perFloor: function (f) { return f === 28 ? 5 : f >= 3 && f <= 27 ? 12 : null; } },
  T2:  { building_id: "GSL-T2",  total: 351, ref: "trang 4", perFloor: function (f) { return f === 28 ? 8 : f === 3 ? 7 : f >= 4 && f <= 27 ? 14 : null; } },
  T3A: { building_id: "GSL-T3A", total: 293, ref: "trang 4", perFloor: function (f) { return f === 40 ? 5 : f === 20 ? 0 : f >= 3 && f <= 39 ? 8 : null; } },
  T3B: { building_id: "GSL-T3B", total: 293, ref: "trang 4", perFloor: function (f) { return f === 40 ? 5 : f === 20 ? 0 : f >= 3 && f <= 39 ? 8 : null; } }
};
// Tài sản gắn liền với đất trên thửa cha. Số liệu theo GPXD 1713, tức là theo thiết kế được cấp phép:
// chưa phải hiện trạng hoàn công, cũng chưa phải tài sản đã đăng ký. Hình thức sở hữu chung/riêng để trống vì chưa có chứng cứ.
const A = (asset_id, name, group, facts, ref, shape) => ({ asset_id, parcel_id: PROJECT.parcel.parcel_id, name, group, facts, source: "SRC-GPXD-1713", ref,
  data_status: "SOURCE_UNREVIEWED", shape: shape || null, ownership: { value: null, data_status: "MISSING" } });
const ASSETS = [
  A("GSL-T1",  "Tòa T1",  "Nhà chung cư", "28 tầng, 305 căn hộ", "trang 3", "T1"),
  A("GSL-T2",  "Tòa T2",  "Nhà chung cư", "28 tầng, 351 căn hộ", "trang 4", "T2"),
  A("GSL-T3A", "Tòa T3A", "Nhà chung cư", "40 tầng, 293 căn hộ", "trang 4", "T3A"),
  A("GSL-T3B", "Tòa T3B", "Nhà chung cư", "40 tầng, 293 căn hộ", "trang 4", "T3B"),
  A("GSL-DE",  "Khối đế tầng 1–2", "Nhà chung cư", "Diện tích xây dựng 7.722,14 m², sàn 12.939,1 m²; 52 căn hộ (cộng từ trang 3) và nhà trẻ", "trang 2–3", "podium"),
  A("GSL-KT",  "Hai khối căn hộ thấp ở sân tầng 3", "Nhà chung cư", "Cao 3,5 m và 8,25 m, tổng sàn 476,54 m²", "trang 4", "blocks"),
  A("GSL-HAM", "Hai tầng hầm", "Phần ngầm", "Mỗi tầng 9.789,51 m² sàn; để xe và kỹ thuật", "trang 3"),
  A("GSL-CN20","Tầng 20 nối T3A và T3B", "Không gian chung", "Sàn 1.100,58 m²; gian lánh nạn, sinh hoạt cộng đồng", "trang 4", "bridge"),
  A("GSL-SV3", "Sân vườn, cảnh quan tầng 3", "Không gian chung", "Nối các khối với nhau; giấy phép không ghi diện tích", "trang 3"),
  A("GSL-HT",  "Công trình phụ trợ", "Hạ tầng ngoài nhà", "Cổng, tường rào, cây xanh, đường nội bộ, chiếu sáng, cấp điện, cấp thoát nước", "trang 4")
];
const PLAN_FLOOR = 3; // tầng duy nhất có mặt bằng nguồn

const ISSUES = [
  { id: "ISS-01", title: "Số tờ, số thửa và ranh thửa của dự án", detail: "Chưa có tờ bản đồ địa chính đã đối chiếu. Ranh đang hiện là thửa giả định, số tờ và số thửa để trống." },
  { id: "ISS-02", title: "Tổng số căn khác nhau giữa các nguồn", detail: "GPXD 1713 ghi 1.296 căn toàn dự án. Bốn tháp có 1.242 căn, khối đế có 52 căn (4 + 17 + 18 + 11 + 2, trang 3), còn lại 2 căn ứng với hai khối căn hộ ở sân tầng 3 (suy luận, giấy phép không ghi số căn của hai khối này). N1 ghi 1.251, chưa rõ tính những khối nào; có thể là đã trừ 45 shophouse mà các trang môi giới nêu (1.251 + 45 = 1.296), chưa xác minh." },
  { id: "ISS-03", title: "Mặt bằng các tầng khác tầng 3", detail: "Chỉ có CAD tầng 3. Các tầng khác chỉ hiện số căn theo GPXD, không vẽ ranh căn." },
  { id: "ISS-04", title: "Khối đế và 2 khối thấp ở sân tầng 3", detail: "GPXD có căn hộ ở tầng 1–2 và ở 2 khối thấp, nhưng chưa có mặt bằng căn trong dữ liệu này." },
  { id: "ISS-05", title: "Vị trí mô hình trên bản đồ", detail: "Đặt theo OpenStreetMap và ảnh vệ tinh, là giả định, không phải tọa độ đo đạc." },
  { id: "ISS-06", title: "Tài sản gắn liền với đất", detail: "Lấy theo giấy phép xây dựng, chưa đối chiếu hoàn công. Loại đất và phần sở hữu chung, riêng chưa có chứng cứ." }
];

function pad(n) { return String(n).padStart(2, "0"); }
function floorId(tower, f) { return "GSL-" + tower + "-F" + pad(f); }
function unitId(tower, f, no) { return floorId(tower, f) + "-U" + pad(f) + pad(no); }

root.GSRegistry = { DATA_STATUS, DOSSIER_STATUS, SOURCES, PROJECT, BUILDINGS, ASSETS, PLAN_FLOOR, ISSUES, pad, floorId, unitId };
if (typeof module !== "undefined" && module.exports) module.exports = root.GSRegistry;
})(typeof window !== "undefined" ? window : globalThis);
