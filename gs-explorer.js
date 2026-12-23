/* Khung khám phá chung: Thửa → Tòa → Tầng → Căn.
   Một trạng thái duy nhất (state); bản đồ 2D (Leaflet) và 3D (MapLibre) chỉ vẽ lại theo trạng thái này,
   nên chọn ở đâu cũng đồng bộ và chuyển 2D/3D không mất lựa chọn.
   - GSExplorer.go({tower, floor, unit}, opts) : chuyển tới một cấp ({} = cấp thửa)
   - GSExplorer.mount({host, mode, setMode})   : gắn khung vào trang
   - GSExplorer.onChange(fn)                   : bản đồ đăng ký nhận (state, {fly})
   - GSExplorer.leaflet(L, map)                : lớp tương tác cho bản đồ 2D Leaflet
   Liên kết trực tiếp: #thua, #T1, #T1-15, #T1.03.05 */
(function () {
"use strict";
const G = window.GSData, DS = window.GSDossiers, R = G.REG;
const BASE = window.GS_BASE != null ? window.GS_BASE : "", PUB = /[?&]xem=congkhai/.test(location.search);
const state = { open: false, tower: null, floor: null, unit: null, asset: null };
const subs = []; let el = null, pill = null, opt = {}, parcel = null;
const T = id => G.TOWERS.find(t => t.id === id), B = id => R.BUILDINGS[id], num = n => (+n).toLocaleString("vi-VN"), esc = DS.esc;
const level = () => state.unit ? "unit" : state.floor ? "floor" : state.tower ? "tower" : "parcel";

/* ---------- Trạng thái ---------- */
function go(s, o) {
  o = o || {}; s = s || {};
  let u = s.unit ? (G.BYCODE.get(s.unit) || G.findUnit(s.unit)) : null;
  const t = u ? u.tower : (T(s.tower) ? s.tower : null);
  let f = u ? u.floor : (t && s.floor ? Math.max(3, Math.min(T(t).floors, +s.floor)) : null);
  if (PUB) u = null;
  Object.assign(state, { open: true, tower: t, floor: f, unit: u ? u.code : null, asset: s.asset || null });
  changed(o.fly !== false);
}
function close() { Object.assign(state, { open: false, tower: null, floor: null, unit: null, asset: null }); changed(false); }
function changed(fly) {
  render();
  const h = !state.open ? "" : state.unit || (state.floor ? state.tower + "-" + state.floor : state.tower || "thua");
  if (h || /^#(thua|T(1|2|3A|3B)\b)/.test(location.hash)) history.replaceState(history.state, "", h ? "#" + h : location.pathname + location.search);
  subs.forEach(fn => { try { fn(state, { fly }); } catch (e) { console.error("GSExplorer:", e); } });
}
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^(T1|T2|T3A|T3B)(?:-(\d+))?$/i);
  if (h === "thua") go({}); else if (m) go({ tower: m[1].toUpperCase(), floor: m[2] }); else if (/^(T[123]|GSL-)/i.test(h) && G.findUnit(h)) go({ unit: G.findUnit(h).code });
}

/* ---------- Giao diện ---------- */
const CSS = `
#gs-x,#gs-x-pill{font:13px/1.45 'Segoe UI',Arial,sans-serif}#gs-x{color:#1d2a27}
#gs-x{position:absolute;right:var(--gsx-r,10px);top:110px;width:min(390px,calc(100% - 20px));max-height:calc(100% - var(--gsx-t,150px));display:none;flex-direction:column;background:#fff;border-radius:14px;box-shadow:0 10px 32px rgba(15,40,35,.24);z-index:var(--gsx-z,6);overflow:hidden}
#gs-x *{box-sizing:border-box}#gs-x button{font:inherit;color:inherit;cursor:pointer}
#gs-x :focus-visible,#gs-x-pill:focus-visible{outline:2px solid #0f766e;outline-offset:2px}
.gx-h{padding:10px 12px 9px;border-bottom:1px solid #e2e8e5}
.gx-r{display:flex;align-items:center;gap:8px}
.gx-bc{flex:1;display:flex;flex-wrap:wrap;align-items:center;gap:2px;min-width:0}
.gx-bc button,.gx-bc b{padding:3px 6px;border:0;background:none;border-radius:6px;font-size:13px}.gx-bc button{color:#0f766e}.gx-bc button:hover{background:#e6f4f1}.gx-bc i{color:#a3afab;font-style:normal}
.gx-ic{flex:none;width:30px;height:30px;border:1px solid #d5dedb;background:#fff;border-radius:8px;padding:0}.gx-ic:hover{background:#f1f6f4}.gx-ic:disabled{opacity:.35;cursor:default}
.gx-seg{display:flex;background:#edf2f0;border-radius:9px;padding:3px;margin-top:8px}.gx-seg button{flex:1;border:0;background:none;border-radius:7px;padding:5px;font-size:12.5px;color:#55615e}.gx-seg button[aria-pressed=true]{background:#fff;color:#0f766e;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.14)}
.gx-b{overflow:auto;-webkit-overflow-scrolling:touch;padding-bottom:10px}
.gx-p{padding:11px 12px 0}.gx-s{font-size:12px;color:#66736f}
.gx-t{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gx-t button{text-align:left;border:1px solid #d5dedb;background:#fff;border-radius:10px;padding:8px 10px}.gx-t button:hover{border-color:#0f766e;background:#f3faf8}.gx-t b{display:block;font-size:15px}
.gx-f{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}.gx-f button{height:32px;border:1px solid #d5dedb;background:#fff;border-radius:7px;padding:0;font-size:12.5px}.gx-f button:hover{border-color:#0f766e}
#gs-x .gx-f .plan,#gs-x .gx-u .on{color:#fff}.gx-f .plan{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:700}.gx-f .sky{background:#d5f0ea}.gx-f .on{box-shadow:0 0 0 2px #f97316}
.gx-u{display:flex;flex-wrap:wrap;gap:6px}.gx-u button{min-width:38px;height:32px;border:1px solid #d5dedb;background:#fff;border-radius:7px;padding:0 6px}.gx-u button:hover{border-color:#0f766e}.gx-u .on{background:#0ea5e9;border-color:#0ea5e9;color:#fff;font-weight:700}
.gx-go{display:inline-block;border:1px solid #0f766e;background:#0f766e;border-radius:8px;padding:7px 12px;font-size:12.5px}#gs-x .gx-go{color:#fff}#gs-x .gx-go.alt{background:#fff;color:#0f766e}
.gx-q{display:flex;gap:6px}.gx-q input{flex:1;min-width:0;font:inherit;border:1px solid #d5dedb;border-radius:8px;padding:6px 10px}
.gx-key g[data-tower]{cursor:pointer}.gx-key g[data-tower]:hover path{fill:#0f766e}.gx-key g[data-tower]:focus{outline:none}.gx-key g[data-tower]:focus-visible path{stroke:#f97316;stroke-width:3}
#gs-x details{margin:11px 12px 0;border:1px solid #e2e8e5;border-radius:10px;overflow:hidden}#gs-x summary{padding:8px 10px;cursor:pointer;font-weight:600}
#gs-x-pill{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--gsx-b,18px);z-index:var(--gsx-zp,4);border:0;border-radius:22px;background:#0f766e;color:#fff;padding:10px 18px;font-weight:600;cursor:pointer;box-shadow:0 6px 20px rgba(15,60,52,.35);white-space:nowrap}
#gs-x-pill:hover{background:#0b5f58}
.gsx-open .gs-panel{max-width:230px}
@media(max-width:767px){.gsx-open .fab-ai,.gsx-open .base-switch,.gsx-open .statusbar,.gsx-open .gs-panel,.gsx-open .maplibregl-ctrl-top-left{display:none!important}.gs-ovbox{width:100vw!important;height:100%!important;border-radius:0!important}#gs-x{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:54%}#gs-x-pill{bottom:var(--gsx-bm,var(--gsx-b,18px))}.gx-f{grid-template-columns:repeat(7,1fr)}.gx-f button,.gx-u button{height:38px}.gx-u button{min-width:44px}}`;

function keyPlan() { // sơ đồ thửa + 4 tòa, hướng Bắc lên trên, bấm được
  const rings = G.TOWERS.map(t => G.polyRing(t, t.outline)), pr = parcel ? parcel.geometry.coordinates[0] : null, all = [].concat(...rings, pr || []);
  const k = Math.cos(all[0][1] * Math.PI / 180), xs = all.map(p => p[0] * k), ys = all.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), s = Math.min(340 / (Math.max(...xs) - x0), 168 / (Math.max(...ys) - y0));
  const w = (Math.max(...xs) - x0) * s, ox = (366 - w) / 2, P = p => [(p[0] * k - x0) * s + ox, (-p[1] - y0) * s + 6], path = r => "M" + r.map(p => P(p).map(v => v.toFixed(1)).join(",")).join("L") + "Z";
  return `<svg class="gx-key" viewBox="0 0 366 180" width="100%" role="group" aria-label="Sơ đồ 4 tòa trên thửa" style="display:block;background:#f4f7f6;border-radius:10px">
    ${pr ? `<path d="${path(pr)}" fill="#fbe6fb" stroke="#a21caf" stroke-width="1.6" stroke-dasharray="5 3"/>` : ""}
    ${G.TOWERS.map((t, i) => { const c = rings[i].map(P), cx = c.reduce((a, p) => a + p[0], 0) / c.length, cy = c.reduce((a, p) => a + p[1], 0) / c.length;
      return `<g data-tower="${t.id}" role="button" tabindex="0" aria-label="Tòa ${t.id}"><path d="${path(rings[i])}" fill="#5b8fb0" stroke="#1f2a28"/><text x="${cx.toFixed(1)}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" pointer-events="none">${t.id}</text></g>`; }).join("")}</svg>`;
}
const viewParcel = () => `
  <div class="gx-p">${keyPlan()}<div class="gx-s" style="margin:6px 0 9px">Bấm vào một tòa trên sơ đồ hoặc trên bản đồ. Ranh thửa là mô phỏng.</div>
  <div class="gx-t">${G.TOWERS.map(t => `<button data-tower="${t.id}"><b>Tòa ${t.id}</b><span class="gx-s">${t.floors} tầng · ${num(B(t.id).total)} căn</span></button>`).join("")}</div></div>
  ${PUB ? "" : `<form class="gx-p gx-q"><input name="q" placeholder="Tìm mã căn, ví dụ T3A.03.05" aria-label="Mã căn" autocomplete="off"><button class="gx-go">Tìm</button></form><div class="gx-p gx-s" data-msg style="padding-top:4px;color:#b45309" role="status"></div>`}
  ${opt.extra ? opt.extra() : ""}
  ${parcel ? `<details${state.asset ? " open" : ""}><summary>Thông tin thửa và ${R.ASSETS.length} tài sản trên đất</summary>${DS.parcelCard(parcel.properties)}</details>` : ""}`;
function chips(t) {
  let h = "";
  for (let f = t.floors; f >= 3; f--) { const k = G.floorKind(t, f), n = k === "res" ? G.permitCount(t.id, f) + " căn" : "không gian chung";
    h += `<button data-floor="${f}" class="${G.hasPlan(f) ? "plan" : k !== "res" ? "sky" : ""}${f === state.floor ? " on" : ""}" title="Tầng ${f}: ${n}" aria-label="Tầng ${f}, ${n}${G.hasPlan(f) ? ", có mặt bằng" : ""}">${f}</button>`; }
  return `<div class="gx-f">${h}</div>`;
}
const viewTower = t => `
  <div class="gx-p"><b style="font-size:17px">Tòa ${t.id}</b><div class="gx-s">${t.floors} tầng, ${num(B(t.id).total)} căn theo GPXD 1713, ${B(t.id).ref}</div>
  <div style="margin:11px 0 7px;font-weight:600">Chọn tầng</div>${chips(t)}
  <div class="gx-s" style="margin-top:9px"><span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:#0f766e;vertical-align:-1px"></span> Tầng 3 có mặt bằng, chọn được từng căn. Các tầng khác chỉ có số căn. Tầng 1–2 là khối đế.</div>
  <div style="margin-top:11px"><button class="gx-go" data-floor="3">Vào mặt bằng tầng 3</button></div></div>`;
const unitChips = (t, f) => PUB ? "" : `<div class="gx-u">${(G.BYFLOOR.get(t.id + "|" + f) || []).map(u => `<button data-unit="${u.code}" class="${u.code === state.unit ? "on" : ""}" title="${u.code}, ${num(u.gross)} m²">${G.pad(u.no)}</button>`).join("")}</div>`;
function viewFloor(t, f) {
  const res = G.floorKind(t, f) === "res";
  return `<div class="gx-p"><div class="gx-r"><div style="flex:1"><b style="font-size:17px">Tầng ${f}</b><div class="gx-s">Tòa ${t.id}${res ? ", " + G.permitCount(t.id, f) + " căn" : ""}</div></div>
    <button class="gx-ic" data-step="-1" title="Tầng dưới" aria-label="Tầng dưới"${f <= 3 ? " disabled" : ""}>▼</button><button class="gx-ic" data-step="1" title="Tầng trên" aria-label="Tầng trên"${f >= t.floors ? " disabled" : ""}>▲</button></div></div>
    ${G.hasPlan(f) ? `${PUB ? "" : `<div class="gx-p"><div style="font-weight:600;margin-bottom:6px">Chọn căn</div>${unitChips(t, f)}</div>`}<div class="gx-p">${G.floorPlanSVG(t.id, f, { width: 366, maxHeight: 330, plain: PUB })}</div>`
      : res ? DS.noPlanNote(t.id, f) : `<div class="gx-p">Cầu nối T3A và T3B: gian lánh nạn, không gian sinh hoạt cộng đồng (GPXD 1713, trang 4).</div>`}
    ${G.hasPlan(f) ? "" : `<div class="gx-p"><button class="gx-go alt" data-floor="3">Về tầng 3 (có mặt bằng)</button></div>`}
    <details><summary>Đổi tầng</summary><div style="padding:0 10px 10px">${chips(t)}</div></details>`;
}
function viewUnit(u) {
  const t = T(u.tower);
  return `<div class="gx-p"><div class="gx-r"><b style="font-size:17px;flex:1">Căn ${u.code}</b><button class="gx-ic" data-near="-1" title="Căn trước" aria-label="Căn trước">‹</button><button class="gx-ic" data-near="1" title="Căn sau" aria-label="Căn sau">›</button></div>
    <div class="gx-s">${num(u.gross)} m² tim tường, tòa ${u.tower}, tầng ${u.floor}</div></div>
    <div class="gx-p">${G.floorPlanSVG(u.tower, u.floor, { width: 366, maxHeight: 230, selected: u.code })}</div><div class="gx-p">${unitChips(t, u.floor)}</div>
    <div class="gx-p gx-r"><button class="gx-go" data-viewer="${u.code}">Xem kỹ trong mô hình 3D</button><button class="gx-go alt" data-copy>Chép liên kết</button></div><div style="margin-top:10px">${DS.unitCard(u)}</div>`;
}
function render() {
  if (!el) return;
  document.body.classList.toggle("gsx-open", state.open);
  el.style.display = state.open ? "flex" : "none"; pill.style.display = state.open ? "none" : "block"; if (!state.open) return;
  const t = T(state.tower), lv = level(), u = state.unit && G.BYCODE.get(state.unit), md = opt.mode ? opt.mode() : "3d";
  const crumbs = [["Thửa", "parcel"]]; if (t) crumbs.push(["Tòa " + t.id, "tower"]); if (state.floor) crumbs.push(["Tầng " + state.floor, "floor"]); if (u) crumbs.push(["Căn " + G.pad(u.no), "unit"]);
  const keep = document.activeElement && el.contains(document.activeElement) ? document.activeElement : null, sel = keep && ["tower", "floor", "unit", "step", "near", "mode"].map(k => keep.dataset[k] && `[data-${k}="${keep.dataset[k]}"]`).find(Boolean);
  const old = el.querySelector(".gx-b"), y = old && el.dataset.lv === lv && lv !== "unit" ? old.scrollTop : 0; el.dataset.lv = lv;
  el.innerHTML = `<div class="gx-h"><div class="gx-r"><nav class="gx-bc" aria-label="Đường dẫn">${crumbs.map((c, i) => i === crumbs.length - 1 ? `<b aria-current="location">${c[0]}</b>` : `<button data-up="${c[1]}">${c[0]}</button><i>›</i>`).join("")}</nav><button class="gx-ic" data-close title="Đóng" aria-label="Đóng">×</button></div>
    <div class="gx-seg" role="group" aria-label="Kiểu bản đồ"><button data-mode="2d" aria-pressed="${md === "2d"}">2D thửa đất</button><button data-mode="3d" aria-pressed="${md === "3d"}">3D tòa nhà</button></div></div>
    <div class="gx-b">${lv === "parcel" ? viewParcel() : lv === "tower" ? viewTower(t) : lv === "floor" ? viewFloor(t, state.floor) : viewUnit(u)}</div>`;
  el.querySelector(".gx-b").scrollTop = y;
  if (sel) { const b = el.querySelector(sel); if (b) b.focus({ preventScroll: true }); }
  if (state.asset) el.querySelectorAll("[data-asset]").forEach(b => { b.style.background = b.dataset.asset === state.asset ? "#ffedd5" : "none"; });
}
function onClick(e) {
  const b = e.target.closest("[data-close],[data-up],[data-mode],[data-tower],[data-floor],[data-unit],[data-step],[data-near],[data-viewer],[data-copy],[data-asset],.gs-unit"); if (!b || b.disabled) return;
  const d = b.dataset, s = state;
  if ("close" in d) return close();
  if (d.up) return go(d.up === "parcel" ? {} : d.up === "tower" ? { tower: s.tower } : { tower: s.tower, floor: s.floor });
  if (d.mode) { s.asset = null; return opt.setMode && opt.setMode(d.mode); }
  if (d.tower) return go({ tower: d.tower });
  if (d.floor) return go({ tower: s.tower, floor: d.floor });
  if (d.unit) return go({ unit: d.unit });
  if (d.step) return go({ tower: s.tower, floor: s.floor + +d.step });
  if (d.near) { const l = G.BYFLOOR.get(s.tower + "|" + s.floor), i = l.findIndex(u => u.code === s.unit); return go({ unit: l[(i + +d.near + l.length) % l.length].code }); }
  if (d.viewer) return viewer(d.viewer);
  if ("copy" in d) { const link = location.href; navigator.clipboard ? navigator.clipboard.writeText(link).then(() => { b.textContent = "Đã chép"; }, () => prompt("Liên kết:", link)) : prompt("Liên kết:", link); return; }
  if (d.asset) { const bt = Object.keys(R.BUILDINGS).find(k => B(k).building_id === d.asset); return bt ? go({ tower: bt }) : go({ asset: d.asset }); }
  if (b.classList.contains("gs-unit") && !PUB) return go({ unit: d.code });
}
function viewer(code) {
  let ov = document.getElementById("gs-viewer-overlay");
  if (!ov) {
    ov = document.createElement("div"); ov.id = "gs-viewer-overlay";
    ov.style.cssText = "position:fixed;inset:0;background:rgba(15,23,21,.55);z-index:10000;display:flex;align-items:center;justify-content:center";
    ov.innerHTML = '<div class="gs-ovbox" style="position:relative;width:min(1400px,96vw);height:92vh;background:#fff;border-radius:12px;overflow:hidden"><button aria-label="Đóng" style="position:absolute;right:10px;top:8px;z-index:2;width:36px;height:36px;border-radius:50%;border:0;background:#1d2a27;color:#fff;font-size:20px;cursor:pointer">×</button><iframe id="gs-viewer-frame" title="Mô hình 3D chi tiết" style="width:100%;height:100%;border:0"></iframe></div>';
    document.body.appendChild(ov);
    const off = () => { ov.style.display = "none"; ov.querySelector("iframe").src = "about:blank"; };
    ov.addEventListener("click", e => { if (e.target === ov || e.target.closest("button")) off(); });
    addEventListener("keydown", e => { if (e.key === "Escape") off(); });
  }
  ov.querySelector("iframe").src = BASE + "mo-hinh.html" + (PUB ? "?xem=congkhai" : "") + "#" + encodeURIComponent(code || ""); ov.style.display = "flex";
}
function mount(o) {
  opt = o; const st = document.createElement("style"); st.id = "gs-x-css"; st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement("section"); el.id = "gs-x"; el.setAttribute("aria-label", "Khám phá Green Skyline");
  pill = document.createElement("button"); pill.id = "gs-x-pill"; pill.type = "button"; pill.textContent = "Xem tòa, tầng, căn Green Skyline"; pill.onclick = () => go({});
  o.host.append(el, pill); el.addEventListener("click", onClick);
  el.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("g[data-tower]")) { e.preventDefault(); go({ tower: e.target.dataset.tower }); } });
  el.addEventListener("submit", e => { e.preventDefault(); const u = G.findUnit(e.target.q.value); if (u) go({ unit: u.code }); else el.querySelector("[data-msg]").textContent = "Không tìm thấy. Chỉ các căn tầng 3 có dữ liệu, ví dụ T1.03.05."; });
  fetch(BASE + "data/parcel.geojson").then(r => r.json()).then(g => { parcel = g.features[0] || null; render(); }).catch(() => {});
  DS.ready.then(render, () => {});
  render(); fromHash(); addEventListener("hashchange", fromHash);
}
// phần màn hình bị khung che, để bản đồ canh đối tượng vào chỗ còn trống
function inset() {
  if (!state.open || !el) return { right: 0, bottom: 0 };
  const h = opt.host.getBoundingClientRect(), r = el.getBoundingClientRect();
  return h.width < 768 ? { right: 0, bottom: h.bottom - r.top } : { right: h.right - r.left, bottom: 0 };
}

/* ---------- Bản đồ 2D Leaflet: tòa bấm được, tầng 3 hiện từng căn đúng vị trí ---------- */
function leaflet(L, map) {
  const back = r => r.map(p => [p[1], p[0]]), units = L.layerGroup().addTo(map), tw = {};
  G.TOWERS.forEach(t => {
    const p = tw[t.id] = L.polygon(back(G.polyRing(t, t.outline)), { bubblingMouseEvents: false }).addTo(map);
    p.bindTooltip(`Tòa ${t.id}: bấm để chọn tầng, căn`, { sticky: true }); p.on("click", () => go({ tower: t.id }));
    p.on("mouseover", () => { if (state.tower !== t.id) p.setStyle({ color: "#0f766e", weight: 3, fillOpacity: .35 }); }).on("mouseout", paint);
  });
  function paint() { G.TOWERS.forEach(t => tw[t.id].setStyle(state.tower === t.id ? { color: "#f97316", weight: 4, fillColor: "#fff", fillOpacity: state.floor ? .75 : .25, opacity: 1 } : { color: "#1f2a28", weight: 1, fillColor: "#5b8fb0", fillOpacity: .15, opacity: .5 })); }
  function apply(s, o) {
    paint(); units.clearLayers();
    const t = T(s.tower);
    if (t && s.floor) {
      (G.BYFLOOR.get(t.id + "|" + s.floor) || []).forEach(u => {
        const on = u.code === s.unit, p = L.polygon(back(G.polyRing(t, u.poly)), { bubblingMouseEvents: false, color: on ? "#0369a1" : "#1f2a28", weight: on ? 3 : 1.2, fillColor: on ? "#0ea5e9" : "#bfe0ee", fillOpacity: on ? .8 : .85 }).addTo(units);
        if (PUB) return;
        p.bindTooltip(G.pad(u.no), { permanent: true, direction: "center", className: "gs-ulabel" }); p.on("click", () => go({ unit: u.code }));
        p.on("mouseover", () => p.setStyle({ fillColor: on ? "#0ea5e9" : "#7cc4e0" })).on("mouseout", () => p.setStyle({ fillColor: on ? "#0ea5e9" : "#bfe0ee" }));
      });
      if (!G.hasPlan(s.floor)) L.tooltip({ permanent: true, direction: "center", className: "gs-ulabel gs-big" }).setLatLng(tw[t.id].getBounds().getCenter()).setContent(`Tầng ${s.floor}<br>${G.floorKind(t, s.floor) === "res" ? G.permitCount(t.id, s.floor) + " căn, chưa có mặt bằng" : "không gian chung"}`).addTo(units);
    }
    if (o.fly && s.open && opt.mode() === "2d") {
      const b = t ? tw[t.id].getBounds() : L.latLngBounds([].concat(...G.TOWERS.map(k => back(G.polyRing(k, k.outline))))), i = inset();
      map.flyToBounds(b, { paddingTopLeft: [24, 130], paddingBottomRight: [i.right + 24, i.bottom + 24], maxZoom: t ? 20 : 18, duration: .8 });
    }
  }
  const st = document.createElement("style"); st.textContent = ".leaflet-interactive:focus{outline:none}.gs-ulabel{background:none;border:0;box-shadow:none;padding:0;font:700 12px 'Segoe UI',Arial,sans-serif;color:#0b3b36;text-align:center;text-shadow:0 0 3px #fff,0 0 3px #fff}.gs-ulabel::before{display:none}"; document.head.appendChild(st);
  const zoom = () => map.getContainer().classList.toggle("gs-far", map.getZoom() < 19); st.textContent += ".gs-far .gs-ulabel:not(.gs-big){display:none}"; map.on("zoomend", zoom); zoom();
  paint(); subs.push(apply); if (state.open) apply(state, { fly: true });
}
window.GSExplorer = { state, go, close, mount, onChange: fn => { subs.push(fn); }, leaflet, inset, viewer, render, replay: fly => subs.forEach(fn => fn(state, { fly: fly !== false })) };
})();
