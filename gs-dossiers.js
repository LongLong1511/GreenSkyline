/* Nạp bộ hồ sơ mô phỏng, chạy tiền kiểm và gắn kết quả vào căn (dùng chung cho index.html, map.html, tien-kiem.html) */
(function () {
"use strict";
const G = window.GSData, P = window.GSPrecheck, BASE = (window.GS_BASE || "") + "ho_so_mo_phong/";
const reg = { units: G.UNITS, sources: G.REG.SOURCES, project_id: G.REG.PROJECT.project_id, parcel: G.REG.PROJECT.parcel };
async function get(f) { const r = await fetch(BASE + f); if (!r.ok) throw new Error(f + ": " + r.status); return r.text(); }
async function load() {
  const idx = JSON.parse(await get("index.json")), list = [];
  for (const d of idx.dossiers) {
    const docs = await Promise.all(d.files.map(async f => P.extract(f, await get(d.folder + "/" + f))));
    const res = P.check(docs, reg), unit = P.subject(docs), it = Object.assign({}, d, { docs, unit_id: unit, result: res });
    list.push(it);
    const u = G.BYID.get(unit); if (u) u.dossiers.push({ id: d.dossier_id, title: d.title, status: res.status, docs: docs });
  }
  const refs = await Promise.all((idx.references || []).map(async r => ({ title: r.title, lines: (await get(r.file)).split(/\r?\n/) })));
  return { list, refs };
}
window.GSDossiers = { reg, ready: load() };
window.GSDossiers.ready.catch(e => console.warn("Không nạp được bộ hồ sơ mô phỏng:", e.message));

// ---- Khối HTML thông tin căn dùng chung cho trình xem và bản đồ ----
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const badge = s => `<span style="display:inline-block;background:${s.color};color:#fff;border-radius:9px;padding:1px 7px;font-size:10.5px;font-weight:600;white-space:nowrap">${s.label}</span>`;
const dossierBadge = k => { const s = G.DOSSIER_STATUS[k]; return k === "none" ? `<span style="color:#6b7a76">${s.label}</span>` : badge(s); };
function unitCard(u) {
  const R = G.REG, D = R.DATA_STATUS, src = (id, ref) => `${esc(R.SOURCES[id].title)}${ref ? ", " + ref : ""}`;
  const row = (k, v, st, s) => `<tr><td style="padding:6px 12px;color:#6b7a76;vertical-align:top;border-bottom:1px solid #f0f3f2;width:34%">${k}</td><td style="padding:6px 12px;border-bottom:1px solid #f0f3f2"><b>${v}</b> ${badge(D[st])}<div style="font-size:11px;color:#6b7a76;margin-top:2px">${s}</div></td></tr>`;
  const none = `<span style="color:#6b7a76;font-weight:400">Chưa xác minh</span>`, docs = u.dossiers;
  const link = docs.length ? docs.map(d => `<div style="margin:5px 0"><a href="${(window.GS_BASE || "")}tien-kiem.html#${d.id}" target="_top" style="color:#0f766e;font-weight:600">${d.id}</a> ${dossierBadge(d.status)}<div style="font-size:11px;color:#6b7a76">${d.docs.map(x => esc(x.fields.document_id ? x.fields.document_id.value : x.name)).join(", ")}</div></div>`).join("") : `<div style="color:#6b7a76">Chưa có hồ sơ liên kết</div>`;
  return `<table style="width:100%;border-collapse:collapse;font-size:13px">
    ${row("Mã căn nội bộ", u.unit_id, "ASSUMED", `Mã của nguyên mẫu, tên hiển thị ${u.code}`)}
    ${row("Tòa / tầng / căn", `${u.tower} / ${u.floor} / ${R.pad(u.no)}`, u.data_status, src(u.source))}
    ${row("Diện tích tim tường", `${u.gross.toLocaleString("vi-VN")} m²`, u.data_status, src(u.source, "nhãn trong bản vẽ"))}
    ${row("Diện tích thông thủy", none, "MISSING", "Chưa có tài liệu nguồn")}
    ${row("Thửa đất cha", esc(R.PROJECT.parcel.parcel_id) || none, R.PROJECT.parcel.data_status, `Tờ ${esc(R.PROJECT.parcel.map_sheet) || "chưa xác minh"}, thửa ${esc(R.PROJECT.parcel.parcel_no) || "chưa xác minh"}. Căn hộ không phải là một thửa đất.`)}
    ${row("Dự án", R.PROJECT.project_id, "ASSUMED", esc(R.PROJECT.legal_name.value))}
  </table>
  <div style="padding:9px 12px;font-size:12.5px"><b>Tài liệu nguồn</b><div style="margin:3px 0 8px">SRC-CAD-T3 · ${src("SRC-CAD-T3")}<br><span style="font-size:11px;color:#6b7a76">${esc(R.SOURCES["SRC-CAD-T3"].limit)}</span></div>
  <b>Hồ sơ mô phỏng</b>${link}<div style="font-size:10.5px;color:#9a5b00;margin-top:6px">MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ</div></div>`;
}
function noPlanNote(tid, f) {
  const n = G.permitCount(tid, f), b = G.REG.BUILDINGS[tid];
  return `<div style="padding:12px 14px;font-size:13px;line-height:1.5"><b>${n} căn</b> theo GPXD 1713, ${b.ref} ${badge(G.DATA_STATUS.SOURCE_UNREVIEWED)}<br>Mặt bằng tầng ${badge(G.DATA_STATUS.MISSING)}<div style="color:#6b7a76;font-size:12px;margin-top:6px">Chỉ tầng 3 có bản vẽ nguồn, nên tầng này không vẽ ranh từng căn. Khối tầng dựng theo đường bao tầng 3, là giả định.</div></div>`;
}
// Thông tin thửa và tài sản gắn liền với đất; p = thuộc tính trong data/parcel.geojson
function parcelCard(p) {
  const R = G.REG, D = R.DATA_STATUS, v = x => x ? esc(x) : '<span style="color:#6b7a76">Chưa xác minh</span>', td = 'padding:5px 12px;border-bottom:1px solid #f0f3f2;vertical-align:top';
  const row = (k, x) => `<tr><td style="${td};color:#6b7a76;width:36%">${k}</td><td style="${td}">${x}</td></tr>`;
  let grp = "";
  const list = R.ASSETS.map(a => { const h = a.group !== grp ? `<div style="padding:9px 12px 2px;font-size:11.5px;font-weight:600;color:#6b7a76">${grp = a.group}</div>` : "";
    const body = `<b>${esc(a.name)}</b><div style="font-size:12px">${esc(a.facts)}</div><div style="font-size:11px;color:#6b7a76">GPXD 1713, ${a.ref}${a.shape ? "" : " · chưa có hình trên bản đồ"}</div>`, st = "display:block;box-sizing:border-box;width:100%;text-align:left;border:0;border-bottom:1px solid #f0f3f2;padding:6px 12px;font:inherit;color:inherit;line-height:1.4";
    return h + (a.shape ? `<button type="button" data-asset="${a.asset_id}" style="${st};background:none;cursor:pointer">${body}</button>` : `<div style="${st}">${body}</div>`); }).join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:13px">${row("Mã thửa", `<b>${v(p.parcel_id)}</b>`)}${row("Số tờ / số thửa", `${v(p.map_sheet)} / ${v(p.parcel_no)}`)}${row("Diện tích", p.area_m2 ? (+p.area_m2).toLocaleString("vi-VN") + " m²" : v())}${row("Loại đất", v(p.land_use))}${row("Ranh thửa", v(p.source))}</table>
  <div style="padding:12px 12px 0"><b style="font-size:14px">Tài sản gắn liền với đất</b> ${badge(D.SOURCE_UNREVIEWED)}<div style="font-size:11.5px;color:#6b7a76;margin-top:3px">${R.ASSETS.length} mục theo giấy phép xây dựng, chưa đối chiếu hoàn công hay hồ sơ đăng ký. Phần sở hữu chung, riêng: chưa xác minh.</div></div>${list}
  ${p.note ? `<div style="padding:9px 12px;font-size:11px;color:#9a5b00">${esc(p.note)}</div>` : ""}`;
}
Object.assign(window.GSDossiers, { parcelCard, unitCard, noPlanNote, badge, dossierBadge, esc });
})();
