/* Bản đồ thửa đất MÔ PHỎNG quanh Green Skyline (data/thua_mo_phong.geojson). Không phải ranh địa chính.
   - GSCadastre.leafletLayer(L): lớp 2D cho Leaflet (trang chính LAND), có setOpacity như lớp WMS.
   - GSCadastre.load(), find(lng, lat), info(f): dùng chung với gs-map3d.js.
   Màu theo Thông tư 08/2024/TT-BTNMT, Phụ lục V, mục 9.7 (trang 69–70 của phụ lục). */
(function () {
  "use strict";
  const BASE = window.GS_BASE != null ? window.GS_BASE : "greenskyline/";
  const TYPES = { // mã: [tên, R, G, B]
    ODT: ["Đất ở tại đô thị", 255, 160, 255], DYT: ["Đất xây dựng cơ sở y tế", 255, 170, 160], TMD: ["Đất thương mại, dịch vụ", 250, 170, 160],
    DGT: ["Đất công trình giao thông", 255, 170, 50], CLN: ["Đất trồng cây lâu năm", 255, 210, 160],
    DKV: ["Đất khu vui chơi, giải trí công cộng, sinh hoạt cộng đồng", 255, 170, 160], TON: ["Đất tôn giáo", 255, 170, 160]
  };
  const color = k => TYPES[k] ? `rgb(${TYPES[k].slice(1).join(",")})` : "#ffffff";
  const NOTE = "MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ", num = v => (+v).toLocaleString("vi-VN");
  let data = null, job = null;
  function load() {
    return job = job || fetch(BASE + "data/thua_mo_phong.geojson?v=2").then(r => { if (!r.ok) throw new Error("thua_mo_phong: " + r.status); return r.json(); }).then(g => {
      g.features.forEach(f => {
        const c = f.geometry.type === "LineString" ? f.geometry.coordinates : f.geometry.coordinates[0], b = [180, 90, -180, -90];
        c.forEach(p => { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
        f.bbox = b;
        if (f.properties.lop === "thua") f.properties.nhan = label(f.properties);
      });
      return data = g;
    });
  }
  const label = p => p.loai_dat + "\n" + (p.ten ? p.ten + "\n" : p.ma.replace("MP-", "MP") + " / ") + num(p.dien_tich);
  function inRing(x, y, r) { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; }
  function find(lng, lat) {
    if (!data) return null;
    return data.features.find(f => (f.properties.lop === "thua" || f.properties.lop === "giao_thong") && lng >= f.bbox[0] && lng <= f.bbox[2] && lat >= f.bbox[1] && lat <= f.bbox[3] &&
      f.geometry.coordinates.reduce((k, r) => k !== inRing(lng, lat, r), false)) || null;
  }
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function info(f) {
    const p = f.properties, r = (k, v) => `<div style="display:flex;gap:10px;justify-content:space-between;padding:4px 0;border-bottom:1px solid #eef2f0"><span style="color:#6b7a76">${k}</span><span style="text-align:right">${v}</span></div>`;
    return `<div style="font:13px 'Segoe UI',Arial,sans-serif;min-width:230px;color:#1d2a27"><b style="font-size:14px">${esc(p.ten || (p.lop === "giao_thong" ? "Đường giao thông" : "Thửa " + p.ma))}</b>
      <div style="margin:5px 0 3px"><span style="background:#a855f7;color:#fff;border-radius:9px;padding:1px 8px;font-size:11px;font-weight:600">Giả định/mô phỏng</span></div>
      ${r("Mã mô phỏng", esc(p.ma))}${r("Loại đất (giả định)", `<i style="display:inline-block;width:12px;height:12px;border:1px solid #555;background:${color(p.loai_dat)};vertical-align:-2px"></i> ${p.loai_dat}, ${esc((TYPES[p.loai_dat] || [""])[0])}`)}
      ${p.lop === "thua" ? r("Diện tích", num(p.dien_tich) + " m²") : ""}${r("Số tờ / số thửa", "Chưa xác minh")}${r("Nguồn hình", esc(p.nguon))}
      ${p.ma === "SIM-PARCEL-001" ? `<a href="${BASE}map.html#thua" style="display:inline-block;margin-top:7px;color:#0f766e;font-weight:600">Xem thửa và tài sản trên đất</a>` : ""}
      <div style="font-size:11px;color:#9a5b00;margin-top:6px">${NOTE}</div></div>`;
  }
  const legend = () => `<div style="font:12px 'Segoe UI',Arial,sans-serif"><b>Loại đất (màu theo TT 08/2024/TT-BTNMT)</b>${Object.keys(TYPES).map(k => `<div style="margin-top:3px"><i style="display:inline-block;width:18px;height:11px;border:1px solid #444;background:${color(k)};vertical-align:-1px"></i> ${k}: ${TYPES[k][0]}</div>`).join("")}<div style="color:#9a5b00;margin-top:5px">Thửa và loại đất là mô phỏng</div></div>`;

  function footprints() { // chân đế 4 tòa lấy từ mô hình
    const G = window.GSData; if (!G) return [];
    return G.TOWERS.map(t => ({ ring: G.polyRing(t, t.outline), ten: t.id }));
  }
  function leafletLayer(L) {
    const Layer = L.GridLayer.extend({
      createTile(co, done) {
        const sz = this.getTileSize(), dpr = window.devicePixelRatio > 1 ? 2 : 1, cv = document.createElement("canvas");
        cv.width = sz.x * dpr; cv.height = sz.y * dpr;
        load().then(() => { try { this._draw(cv, co, sz, dpr); done(null, cv); } catch (e) { done(e, cv); } }, e => done(e, cv));
        return cv;
      },
      _draw(cv, co, sz, dpr) {
        const c = cv.getContext("2d"), n = Math.pow(2, co.z) * 256, ox = co.x * sz.x, oy = co.y * sz.y;
        const P = q => [(q[0] + 180) / 360 * n - ox, (1 - Math.asinh(Math.tan(q[1] * Math.PI / 180)) / Math.PI) / 2 * n - oy];
        const seen = data.features.filter(f => { const a = P([f.bbox[0], f.bbox[3]]), b = P([f.bbox[2], f.bbox[1]]); return b[0] > -80 && a[0] < sz.x + 80 && b[1] > -80 && a[1] < sz.y + 80; });
        if (!seen.length) return;
        c.scale(dpr, dpr); c.lineJoin = "round";
        const path = rs => { c.beginPath(); rs.forEach(r => { r.forEach((q, i) => { const p = P(q); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); }); };
        seen.forEach(f => { const p = f.properties; if (p.lop !== "thua" && p.lop !== "giao_thong") return;
          path(f.geometry.coordinates); c.fillStyle = color(p.loai_dat); c.fill("evenodd"); if (co.z >= 16) { c.strokeStyle = "#1a1a1a"; c.lineWidth = co.z >= 18 ? .9 : .45; c.stroke(); } });
        const prj = seen.find(f => f.properties.ma === "SIM-PARCEL-001"); if (prj) { path(prj.geometry.coordinates); c.strokeStyle = "#a21caf"; c.lineWidth = 2.5; c.stroke(); }
        if (co.z < 16) return;
        const text = (s, x, y, px, bold, fill) => { c.font = (bold ? "600 " : "") + px + "px 'Segoe UI',Arial,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.85)";
          s.split("\n").forEach((l, i, a) => { const yy = y + (i - (a.length - 1) / 2) * px * 1.2; c.strokeText(l, x, yy); c.fillStyle = fill || "#111"; c.fillText(l, x, yy); }); };
        c.setLineDash([5, 3]); c.strokeStyle = "#333"; c.lineWidth = 1;
        seen.filter(f => f.properties.lop === "nha").forEach(f => { path(f.geometry.coordinates); c.stroke(); }); c.setLineDash([]);
        footprints().forEach(b => { path([b.ring]); c.fillStyle = "rgba(255,255,255,.45)"; c.fill(); c.strokeStyle = "#333"; c.stroke(); if (co.z >= 18) { const q = b.ring.map(P); text(b.ten, q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length, 12, true); } });
        seen.forEach(f => { const p = f.properties; if (p.lop !== "thua") return;
          const a = P([f.bbox[0], f.bbox[3]]), b = P([f.bbox[2], f.bbox[1]]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
          if (p.ten) { if (co.z >= 17) text(p.nhan, x, y, 12, true); }
          else if (co.z >= 20 || (co.z >= 18 && p.dien_tich > 500)) { c.save(); c.translate(x, y); c.rotate((p.goc || 0) * Math.PI / 180); text(p.nhan, 0, 0, 10); c.restore(); } });
        if (co.z >= 17) seen.forEach(f => { if (f.properties.lop !== "ten_duong") return;
          const q = f.geometry.coordinates.map(P); let k = 1, m = 0; for (let i = 1; i < q.length; i++) { const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (d > m) { m = d; k = i; } }
          let t = Math.atan2(q[k][1] - q[k - 1][1], q[k][0] - q[k - 1][0]); if (Math.abs(t) > Math.PI / 2) t += Math.PI;
          c.save(); c.translate((q[k][0] + q[k - 1][0]) / 2, (q[k][1] + q[k - 1][1]) / 2); c.rotate(t); text(f.properties.ten, 0, 0, 11, false, "#5b3a00"); c.restore(); });
      }
    });
    return new Layer({ maxZoom: 25, attribution: "Thửa mô phỏng; đường © OpenStreetMap" });
  }
  window.GSCadastre = { load, find, info, legend, color, TYPES, leafletLayer };
})();
