/* Green Skyline – hình học tòa / tầng / căn dùng chung cho index.html và map.html.
   Nạp gs-registry.js trước (mã định danh, nguồn, trạng thái dữ liệu). */
(function(){
"use strict";
/* =====================================================================
   1. DỮ LIỆU DỰ ÁN
   Hình dạng tòa và từng căn lấy từ bản vẽ CAD "Tang 3.dwg" (mặt bằng căn hộ tầng 3 của T1, T2, T3A, T3B):
   đường bao lớp @GFA, ranh căn lớp @NFA-tim tuong, mã căn + diện tích tim tường lớp Layer11.
   Toạ độ cục bộ của tòa: mét, x = Đông, z = Nam, gốc tại trọng tâm đường bao (bản vẽ đúng hướng Bắc).
   Vị trí tòa trên khu đất: T1 và T3B theo khối nhà trên OpenStreetMap; T2, T3A đặt theo ảnh vệ tinh.
   Chỉ tầng 3 có ranh căn. Các tầng khác KHÔNG chép lại mặt bằng tầng 3: chỉ có số căn theo GPXD 1713/GPXD.
   Khối tầng trên vẫn dựng theo đường bao tầng 3 để nhìn hình thể (giả định). Chiều cao tầng theo GPXD.
   Vị trí tương đối 4 tòa theo mặt bằng cảnh quan tầng 3 (hồ sơ N1), neo T1 theo OpenStreetMap.
   ===================================================================== */
const FLOOR_H = 3.2;          // chiều cao tầng điển hình (m) – theo GPXD
const BAY = 3.0;              // bước cửa sổ trên mặt đứng (m)
// Khung toạ độ khu đất xoay 45° so với hướng Đông (trục x của khu đất chạy về Đông Bắc, theo trục 2 tháp T3A–T3B)
const SITE_BEARING = 45;
const LOCAL_ROT = -SITE_BEARING*Math.PI/180; // xoay tòa để trục cục bộ trùng Đông/Nam thật

/*CAD_PLAN*/

const TOWER_INFO = [
  { id:'T1',  floors:28, units:305 },
  { id:'T2',  floors:28, units:351, note:{ x:-10, z:-14, f3:'Sinh hoạt cộng đồng 402,7 m²', other:'' } },
  { id:'T3A', floors:40, sky:20, units:293 },
  { id:'T3B', floors:40, sky:20, units:293 },
];
const TOWERS = TOWER_INFO.map(i => {
  const p = CAD_PLAN[i.id];
  return Object.assign({}, i, { pos:p.pos, rot:LOCAL_ROT, outline:p.outline, plan:p.units });
});
// khối đế 2 tầng: bao quanh 4 tòa (khung khu đất), cách mép tòa ~4 m
const PODIUM = (()=>{ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  TOWERS.forEach(t=>t.outline.forEach(([lx,lz])=>{ const [x,z]=towerToSite(t,lx,lz); x0=Math.min(x0,x); x1=Math.max(x1,x); z0=Math.min(z0,z); z1=Math.max(z1,z); }));
  return { x0:Math.floor(x0-4), x1:Math.ceil(x1+4), z0:Math.floor(z0-4), z1:Math.ceil(z1+4), h:10 }; })();

/* ---- Hình học đa giác (toạ độ [x, z]) ---- */
function polyArea(p){ let s=0; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length]; s += a[0]*b[1]-b[0]*a[1]; } return s/2; }
function polyCentroid(p){ let a=0,cx=0,cz=0; for(let i=0;i<p.length;i++){ const [x0,z0]=p[i], [x1,z1]=p[(i+1)%p.length], k=x0*z1-x1*z0; a+=k; cx+=(x0+x1)*k; cz+=(z0+z1)*k; } a/=2; return [cx/(6*a), cz/(6*a)]; }
function pointInPoly(x, z, p){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const [xi,zi]=p[i],[xj,zj]=p[j]; if(((zi>z)!==(zj>z)) && (x < (xj-xi)*(z-zi)/(zj-zi)+xi)) c=!c; } return c; }
function edgeNormal(p, i){ // pháp tuyến hướng ra ngoài của cạnh i -> i+1
  const a=p[i], b=p[(i+1)%p.length], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz)||1;
  return polyArea(p)>0 ? [dz/L, -dx/L] : [-dz/L, dx/L];
}
function offsetPoly(p, d){ // d > 0: nới ra ngoài, d < 0: thu vào
  const n = p.length, N = p.map((_,i)=>edgeNormal(p,i));
  return p.map((v,i)=>{ const n1 = N[(i-1+n)%n], n2 = N[i], dot = 1 + n1[0]*n2[0] + n1[1]*n2[1];
    if(dot < 0.05) return [ v[0]+n2[0]*d, v[1]+n2[1]*d ];
    const k = d/Math.max(dot, 0.3); // giới hạn mũi nhọn
    return [ +(v[0] + (n1[0]+n2[0])*k).toFixed(3), +(v[1] + (n1[1]+n2[1])*k).toFixed(3) ]; });
}
function distToSeg(x,z,a,b){ const dx=b[0]-a[0], dz=b[1]-a[1], L2=dx*dx+dz*dz||1; let t=((x-a[0])*dx+(z-a[1])*dz)/L2; t=Math.max(0,Math.min(1,t)); return Math.hypot(x-a[0]-t*dx, z-a[1]-t*dz); }
function distToPoly(x,z,p){ let m=1e9; for(let i=0;i<p.length;i++) m=Math.min(m, distToSeg(x,z,p[i],p[(i+1)%p.length])); return m; }

const REG = window.GSRegistry, DATA_STATUS = REG.DATA_STATUS, DOSSIER_STATUS = REG.DOSSIER_STATUS;

// Chiều cao tầng theo GPXD: đế 2 tầng tới sàn tầng 3 ở +9,9 m; T1/T2: tầng 3 cao 3,5 m, tầng 4–27 3,2 m, tầng 28 6,5 m;
// T3A/T3B: tầng 3 cao 6,4 m, tầng 4–19 và 21–38 3,2 m, tầng 20 (cầu nối) 6,05 m, tầng 39 3,7 m, tầng 40 6,5 m.
function floorH(f, t){
  t = t || TOWERS[0];
  if(f===1) return 5; if(f===2) return 4.9;
  if(f===3) return t.sky ? 6.4 : 3.5;
  if(f===t.floors) return 6.5;
  if(t.sky && f===t.sky) return 6.05;
  if(t.sky && f===t.floors-1) return 3.7;
  return FLOOR_H;
}
const _fy = new Map();
function floorY(f, t){
  t = t || TOWERS[0];
  let a = _fy.get(t.id); if(!a){ a = [0,0]; for(let k=1;k<=t.floors+1;k++) a[k+1] = a[k] + floorH(k,t); _fy.set(t.id, a); }
  return a[Math.max(1, Math.min(f, t.floors+1))];
}
function floorAtY(y, t){ t = t || TOWERS[0]; for(let f=t.floors; f>=1; f--) if(y >= floorY(f,t)) return f; return 1; }
function pad(n){ return String(n).padStart(2,'0'); }
function floorKind(t,f){
  if(f<=2) return 'podium';
  if(t.sky && f===t.sky) return 'sky';
  return 'res';
}
const UNITS = [], BYFLOOR = new Map(), BYCODE = new Map(), BYID = new Map();
function buildData(){
  for(const t of TOWERS){
    for(let f=3; f<=t.floors; f++){
      if(floorKind(t,f)!=='res') continue;
      const list = [];
      if(f===REG.PLAN_FLOOR) t.plan.forEach(p=>{
        const code = `${t.id}.${pad(f)}.${pad(p.no)}`;
        const u = { code, unit_id:REG.unitId(t.id,f,p.no), building_id:REG.BUILDINGS[t.id].building_id, floor_id:REG.floorId(t.id,f),
                    project_id:REG.PROJECT.project_id, parcel_id:REG.PROJECT.parcel.parcel_id,
                    tower:t.id, floor:f, no:p.no, gross:p.gross, source:'SRC-CAD-T3', data_status:'SOURCE_UNREVIEWED',
                    dossiers:[], poly:p.poly, c:polyCentroid(p.poly) };
        list.push(u); UNITS.push(u); BYCODE.set(code,u); BYID.set(u.unit_id,u);
      });
      BYFLOOR.set(`${t.id}|${f}`, list);
    }
  }
}
// số căn theo giấy phép (không phải số căn có hình học)
function permitCount(tid, f){ return REG.BUILDINGS[tid].perFloor(f); }
function hasPlan(f){ return f===REG.PLAN_FLOOR; }
// trạng thái hồ sơ của căn = mức nặng nhất trong các bộ hồ sơ mô phỏng gắn với căn
function dossierStatus(u){ const o=['conflict','missing','pass']; for(const k of o) if(u.dossiers.some(d=>d.status===k)) return k; return 'none'; }
// tô màu căn: 'data' = trạng thái dữ liệu, 'dossier' = trạng thái hồ sơ mô phỏng
const view = { mode:'data' };
function unitStyle(u){ return view.mode==='dossier' ? DOSSIER_STATUS[dossierStatus(u)] : DATA_STATUS[u.data_status]; }
function findUnit(q){
  q = String(q||'').trim().toUpperCase().replace(/\s+/g,'');
  const k = q.replace(/[-.]/g,'');
  return BYID.get(q) || BYCODE.get(q) || UNITS.find(u=>u.code.replace(/\./g,'')===k) || null;
}
// bản trước lưu dữ liệu giao dịch trên trình duyệt: xoá khi mở trang
try{ localStorage.removeItem('gs3d-overrides'); }catch(e){}

/* ---- Gắn mô hình vào toạ độ thật ----
   anchor = tâm khu đất (kinh độ, vĩ độ); bearing = góc xoay khu đất (độ, theo chiều kim đồng hồ).
   Trên bản đồ 3D có nút "Ghim vị trí" để sửa lại cho khớp, giá trị lưu ở localStorage 'gs3d-site-v2'. */
const SITE_DEFAULT = { anchor:[106.775023, 10.888436], bearing:SITE_BEARING };
function getSite(){
  try{ const s = JSON.parse(localStorage.getItem('gs3d-site-v2')||'null'); if(s && s.anchor) return s; }catch(e){}
  return { anchor:SITE_DEFAULT.anchor.slice(), bearing:SITE_DEFAULT.bearing };
}
function setSite(s){ localStorage.setItem('gs3d-site-v2', JSON.stringify(s)); }
// điểm (x, z) theo mét trong mô hình (Bắc = −z) -> [lng, lat]
function toLngLat(x, z, site){
  site = site || getSite();
  const b = site.bearing*Math.PI/180;
  const e = x*Math.cos(b) + z*Math.sin(b);     // về phía Đông
  const n = -(-x*Math.sin(b) + z*Math.cos(b)); // về phía Bắc
  const lat0 = site.anchor[1];
  return [ site.anchor[0] + e/(111320*Math.cos(lat0*Math.PI/180)), lat0 + n/110540 ];
}
// toạ độ cục bộ của tòa (lx, lz) -> toạ độ khu đất (x, z)
function towerToSite(t, lx, lz){
  const c = Math.cos(t.rot), s = Math.sin(t.rot);
  return [ t.pos[0] + lx*c + lz*s, t.pos[1] - lx*s + lz*c ];
}
function rectRing(t, x0, x1, z0, z1, site){
  return polyRing(t, [[x0,z0],[x1,z0],[x1,z1],[x0,z1]], site);
}
// đa giác (toạ độ cục bộ của tòa t, hoặc khu đất nếu t = null) -> vòng [lng, lat] khép kín
function polyRing(t, pts, site){
  const r = pts.map(p => { const q = t ? towerToSite(t, p[0], p[1]) : p; return toLngLat(q[0], q[1], site); });
  r.push(r[0]); return r;
}

buildData();

// id các khối nhà Green Skyline trong lớp building của OpenFreeMap: ẩn đi để thay bằng mô hình
const OSM_BUILDING_IDS = [14296978270, 14296978290];

/* ---- Mặt bằng tầng 2D (SVG) theo đúng ranh căn trong CAD ----
   opts: { width, selected: mã căn đang chọn, plain: true = chế độ công khai, không ghi mã căn } */
function floorPlanSVG(tid, f, opts){
  opts = opts || {};
  if(!hasPlan(f)) return ''; // không có mặt bằng nguồn thì không vẽ
  const t = TOWERS.find(x=>x.id===tid), list = BYFLOOR.get(tid+'|'+f) || [];
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; t.outline.forEach(([x,z])=>{ x0=Math.min(x0,x); x1=Math.max(x1,x); z0=Math.min(z0,z); z1=Math.max(z1,z); });
  const W = opts.width || 440, pd = 16, maxH = opts.maxHeight || 520;
  const sc = Math.min((W-2*pd)/(x1-x0), (maxH-2*pd-22)/(z1-z0));
  const H = Math.round((z1-z0)*sc + 2*pd + 22), ox = (W - (x1-x0)*sc)/2;
  const X = x => +(ox + (x - x0)*sc).toFixed(1), Y = z => +(pd + (z - z0)*sc).toFixed(1);
  const path = p => 'M' + p.map(q=>X(q[0])+','+Y(q[1])).join('L') + 'Z';
  const fs = Math.max(8.5, Math.min(12, sc*1.15));
  let g = `<path d="${path(t.outline)}" fill="#eef1ef" stroke="#1f2a28" stroke-width="2.2"/>`;
  if(t.note && (f===3 ? t.note.f3 : t.note.other)){ const nt = f===3 ? t.note.f3 : t.note.other;
    g += `<text x="${X(t.note.x)}" y="${Y(t.note.z)}" font-size="${fs}" text-anchor="middle" fill="#7b8784">${nt}</text>`; }
  for(const u of list){
    const col = opts.plain ? '#8fb8c9' : unitStyle(u).color, sel = opts.selected===u.code;
    let ug = `<path d="${path(u.poly)}" fill="${col}" fill-opacity=".28" stroke="#1f2a28" stroke-width="1.3"/>`;
    const cx = X(u.c[0]), cy = Y(u.c[1]);
    if(!opts.plain) ug += `<text x="${cx}" y="${(cy-2).toFixed(1)}" font-size="${fs+1}" font-weight="700" text-anchor="middle" fill="#0b3b36">${pad(u.no)}</text>`;
    if(!opts.plain) ug += `<text x="${cx}" y="${(cy+fs).toFixed(1)}" font-size="${fs-2}" text-anchor="middle" fill="#334">${u.gross.toLocaleString('vi-VN')} m²</text>`;
    if(sel) ug += `<path d="${path(u.poly)}" fill="none" stroke="#0f766e" stroke-width="3.5"/>`;
    g += `<g class="gs-unit" data-code="${u.code}" style="cursor:pointer"><title>${opts.plain ? 'Tầng '+f : u.code+' · '+u.gross+' m² tim tường · '+unitStyle(u).label}</title>${ug}</g>`;
  }
  // mũi tên Bắc (bản vẽ đúng hướng Bắc)
  const ax = W - pd - 10, ay = H - 18;
  g += `<g transform="translate(${ax},${ay})"><circle r="11" fill="#fff" stroke="#9aa5a2"/><line x1="0" y1="7" x2="0" y2="-8" stroke="#dc2626" stroke-width="2"/><circle cx="0" cy="-8" r="2.4" fill="#dc2626"/></g><text x="${ax-16}" y="${ay+4}" font-size="9.5" text-anchor="end" fill="#dc2626" font-weight="700">Bắc</text>`;
  g += `<text x="${pd}" y="${H-6}" font-size="9.5" fill="#55615e">10 m</text><line x1="${pd+30}" y1="${H-9}" x2="${(pd+30+10*sc).toFixed(1)}" y2="${H-9}" stroke="#1f2a28" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;font-family:Segoe UI,Arial,sans-serif">${g}</svg>`;
}

const DECK = SITE_EXTRA.DECK, BLOCKS = SITE_EXTRA.BLOCKS, PODIUM_POLY = SITE_EXTRA.PODIUM_POLY;
window.GSData = { floorPlanSVG, DECK, BLOCKS, PODIUM_POLY, OSM_BUILDING_IDS, SITE_BEARING, FLOOR_H, BAY, PODIUM, TOWERS, DATA_STATUS, DOSSIER_STATUS, REG,
  floorY, floorH, floorAtY, pad, floorKind, UNITS, BYFLOOR, BYCODE, BYID, permitCount, hasPlan, dossierStatus, unitStyle, view, findUnit,
  SITE_DEFAULT, getSite, setSite, toLngLat, towerToSite, rectRing, polyRing,
  polyArea, polyCentroid, pointInPoly, edgeNormal, offsetPoly };
})();
