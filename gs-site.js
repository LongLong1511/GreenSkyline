/* Đầu trang, chân trang và điều hướng dùng chung. Thêm trang mới: chỉ cần thêm một dòng vào NAV. */
(function () {
"use strict";
const NAV = [["index.html", "Trang chủ"], ["map.html", "Bản đồ 2D"], ["mo-hinh.html", "Mô hình 3D"], ["thu-tuc.html", "Thủ tục"], ["tien-kiem.html", "Kiểm tra hồ sơ"], ["du-lieu.html", "Dữ liệu"]];
const PUB = /[?&]xem=congkhai/.test(location.search), here = location.pathname.split("/").pop() || "index.html";
const items = PUB ? NAV.filter(n => n[0] !== "tien-kiem.html") : NAV;
const url = u => PUB ? u.replace(/(#|$)/, "?xem=congkhai$1") : u;
const inLand = /\/LAND\/greenskyline\//i.test(location.pathname);
const links = items.map(n => `<a href="${url(n[0])}"${n[0] === here ? ' aria-current="page"' : ""}>${n[1]}</a>`).join("") + (inLand ? '<a href="../index.php">WebGIS giá đất</a>' : "");
const mark = '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 21.5 12.5 27 27 21 17.5 16.5Z" fill="#f7e8fa" stroke="#a21caf" stroke-width="1.4" stroke-dasharray="2.6 1.6"/><path d="M8 10h5.5v13L8 21.2Z" fill="#0f766e"/><path d="M15.5 3H21v17.6l-5.5 2.2Z" fill="#10241f"/></svg>';
if (window.self !== window.top) document.body.classList.add("embed");
const h = document.getElementById("site-head");
if (h) {
  h.innerHTML = `${document.getElementById("noi-dung") ? '<a class="skip" href="#noi-dung">Tới nội dung chính</a>' : ""}<div class="hi"><a class="brand" href="${url("index.html")}">${mark}Green Skyline 3D-GIS</a>
    <button id="nav-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Mở menu"><svg width="20" height="14" aria-hidden="true"><path d="M0 1h20M0 7h20M0 13h20" stroke="currentColor" stroke-width="2"/></svg></button><nav id="site-nav" aria-label="Điều hướng chính">${links}</nav></div>`;
  const b = document.getElementById("nav-btn"), n = document.getElementById("site-nav"), set = o => { n.classList.toggle("open", o); b.setAttribute("aria-expanded", o); };
  b.onclick = () => set(!n.classList.contains("open"));
  addEventListener("keydown", e => { if (e.key === "Escape" && n.classList.contains("open")) { set(false); b.focus(); } });
  document.addEventListener("click", e => { if (!h.contains(e.target)) set(false); });
}
const f = document.getElementById("site-foot");
if (f) f.innerHTML = `<div class="fi"><div><b>Green Skyline 3D-GIS</b><p>Nguyên mẫu nghiên cứu về quản lý dữ liệu căn hộ chung cư, ngành Quản lý đất đai. Đây không phải website của cơ quan nhà nước hay của chủ đầu tư.</p></div>
  <nav aria-label="Các trang"><b>Các trang</b>${links}</nav>
  <div><b>Văn bản tham chiếu</b><a href="https://sonnmt.hochiminhcity.gov.vn/portal/document/2026/08/28101948/ND_TTHC_Dat_dai_QD44_signed.pdf">Thủ tục đất đai theo Quyết định 44/2026/QĐ-UBND (PDF)</a><a href="https://dichvucong.gov.vn">Cổng Dịch vụ công Quốc gia</a></div>
  <div class="att">Ảnh vệ tinh © Esri, Maxar, Earthstar Geographics. Bản đồ nền © OpenStreetMap contributors, OpenFreeMap.</div></div>`;
window.GSSite = { PUB, url };
})();
