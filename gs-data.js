/* Green Skyline – dữ liệu toà / tầng / căn dùng chung
   Dùng bởi: greenskyline/index.html (trình xem 3D riêng) và map3d.js (bản đồ 3D của LAND/index.php).
   Trạng thái căn sửa ở đâu cũng lưu chung localStorage 'gs3d-overrides' (cùng tên miền localhost). */
(function(){
"use strict";
/* =====================================================================
   1. DỮ LIỆU DỰ ÁN
   Hình dạng toà và từng căn lấy từ bản vẽ CAD "Tang 3.dwg" (mặt bằng căn hộ tầng 3 của T1, T2, T3A, T3B):
   đường bao lớp @GFA, ranh căn lớp @NFA-tim tuong, mã căn + diện tích tim tường lớp Layer11.
   Toạ độ cục bộ của toà: mét, x = Đông, z = Nam, gốc tại trọng tâm đường bao (bản vẽ đúng hướng Bắc).
   Vị trí toà trên khu đất: T1 và T3B theo khối nhà trên OpenStreetMap; T2, T3A đặt theo ảnh vệ tinh.
   Các tầng trên tầng 3 dùng lại mặt bằng tầng 3 (CAD chưa có mặt bằng tầng điển hình); tầng mái gộp căn liền kề
    cho đúng số căn trong GPXD 1713/GPXD (T1, T3A, T3B: 5 căn). Chiều cao tầng theo GPXD.
   Vị trí tương đối 4 toà theo mặt bằng cảnh quan tầng 3 (hồ sơ N1), neo T1 theo OpenStreetMap.
   ===================================================================== */
const FLOOR_H = 3.2;          // chiều cao tầng điển hình (m) – theo GPXD
const BAY = 3.0;              // bước cửa sổ trên mặt đứng (m)
// Khung toạ độ khu đất xoay 45° so với hướng Đông (trục x của khu đất chạy về Đông Bắc, theo trục 2 tháp T3A–T3B)
const SITE_BEARING = 45;
const LOCAL_ROT = -SITE_BEARING*Math.PI/180; // xoay toà để trục cục bộ trùng Đông/Nam thật

// Trích từ CAD (scratch: extract_units.py, make_plan2.py)
const CAD_PLAN = {"T1":{"pos":[20.16,30.75],"outline":[[12.13,19.52],[-0.33,31.94],[-1.04,32.23],[-1.74,31.94],[-11.88,21.73],[-11.85,2.68],[-10.53,2.69],[-10.52,-5.75],[-11.86,-5.75],[-11.81,-21.82],[-1.62,-31.97],[-0.21,-31.97],[12.21,-19.51]],"units":[{"no":1,"gross":71.1,"comps":[5.7,51.2,14.2],"poly":[[-10.54,-5.81],[-11.86,-5.75],[-11.83,-13.24],[-0.8,-13.22],[-0.81,-8.82],[-1.61,-8.82],[-1.61,-8.72],[-4.56,-8.72],[-4.55,-5.76],[-6.77,-5.75]]},{"no":2,"gross":83.8,"comps":[8.2,63.2,5.8,14.9,14.2],"poly":[[-11.83,-13.24],[-11.81,-20.86],[-6.89,-20.83],[-4.29,-20.86],[-0.86,-20.82],[-0.8,-13.22]]},{"no":3,"gross":116.4,"comps":[100.3,3.8,8.2,4.1],"poly":[[-0.21,-31.97],[-1.62,-31.97],[-11.81,-21.82],[-11.81,-20.86],[-6.89,-20.83],[-4.29,-20.86],[-0.86,-20.82],[-0.87,-19.56],[0.88,-19.56],[0.89,-20.92],[5.86,-25.88]]},{"no":4,"gross":110.0,"comps":[69.0,7.1,33.5,0.5],"poly":[[0.89,-20.92],[0.79,-14.84],[1.0,-14.84],[1.0,-13.36],[7.72,-13.34],[7.72,-13.23],[12.18,-13.23],[12.21,-19.51],[5.86,-25.88]]},{"no":5,"gross":87.7,"comps":[6.5,21.7,14.0,58.5,1.0],"poly":[[0.78,-5.61],[0.79,-13.36],[7.72,-13.34],[7.72,-13.23],[12.18,-13.23],[12.17,-5.59]]},{"no":6,"gross":63.8,"comps":[45.1,4.7,14.0,14.0,58.5],"poly":[[0.78,-5.61],[0.77,-0.01],[12.16,0.01],[12.17,-5.59]]},{"no":7,"gross":63.8,"comps":[45.1,45.0,4.8,14.0,58.5],"poly":[[0.76,5.59],[0.77,-0.01],[12.16,0.01],[12.15,5.61]]},{"no":8,"gross":87.8,"comps":[21.7,33.5,45.0,58.5,5.6,1.0],"poly":[[0.76,5.59],[0.74,13.33],[7.67,13.35],[7.67,13.24],[12.14,13.24],[12.15,5.61]]},{"no":9,"gross":110.0,"comps":[33.5,69.0,7.1,0.5,5.6],"poly":[[0.81,20.9],[0.81,19.53],[0.73,19.53],[0.74,14.82],[0.94,14.82],[0.95,13.33],[7.67,13.35],[7.67,13.24],[12.14,13.24],[12.13,19.52],[5.76,25.87]]},{"no":10,"gross":116.3,"comps":[7.1,100.3,7.9,8.1,58.9],"poly":[[0.81,20.9],[0.81,19.53],[-0.94,19.53],[-0.94,20.78],[-9.87,20.77],[-11.88,20.8],[-11.88,21.73],[-1.74,31.94],[-1.04,32.23],[-0.32,31.93],[5.76,25.87]]},{"no":11,"gross":80.6,"comps":[16.0,58.9,5.7],"poly":[[-9.87,20.77],[-11.88,20.8],[-11.87,12.53],[-4.33,12.55],[-4.33,15.4],[-0.85,15.41],[-0.86,18.42],[-0.94,20.78]]},{"no":12,"gross":95.7,"comps":[18.8,69.6,7.3],"poly":[[-4.33,12.55],[-11.87,12.53],[-11.85,2.68],[-10.53,2.69],[-10.53,2.47],[-2.93,2.48],[-2.56,2.56],[-2.56,4.55],[-0.83,4.56],[-0.84,9.31],[-3.1,9.26],[-4.37,9.3]]}],"top":[{"no":1,"gross":271.3,"from":[1,2,3],"poly":[[-11.86,-5.75],[-10.53,-5.81],[-4.55,-5.76],[-4.56,-8.52],[-4.49,-8.67],[-1.61,-8.72],[-1.46,-8.82],[-0.81,-8.82],[-0.83,-19.44],[-0.67,-19.56],[0.88,-19.56],[0.94,-20.96],[5.86,-25.88],[-0.21,-31.97],[-1.62,-31.97],[-11.81,-21.82]]},{"no":2,"gross":261.5,"from":[4,5,6],"poly":[[0.77,-0.01],[12.16,0.01],[12.21,-19.51],[5.86,-25.88],[0.89,-20.92],[0.79,-14.84],[1.0,-14.68],[1.0,-13.56],[0.94,-13.42],[0.79,-13.36]]},{"no":3,"gross":261.6,"from":[7,8,9],"poly":[[0.73,19.53],[0.81,19.67],[0.81,20.9],[5.76,25.87],[12.13,19.52],[12.16,0.01],[0.77,-0.01],[0.74,13.33],[0.89,13.39],[0.95,13.53],[0.94,14.66],[0.74,14.82]]},{"no":4,"gross":196.9,"from":[10,11],"poly":[[-11.87,12.53],[-11.88,21.73],[-1.74,31.94],[-1.04,32.23],[-0.32,31.93],[5.76,25.87],[0.86,20.94],[0.81,19.53],[-0.71,19.53],[-0.86,19.44],[-0.85,15.41],[-4.13,15.4],[-4.28,15.33],[-4.33,12.55]]},{"no":5,"gross":95.7,"from":[12],"poly":[[-11.87,12.53],[-4.33,12.55],[-4.37,9.5],[-4.3,9.34],[-3.11,9.26],[-0.84,9.31],[-0.83,4.56],[-2.36,4.55],[-2.51,4.48],[-2.56,2.56],[-2.94,2.48],[-10.53,2.47],[-10.69,2.68],[-11.85,2.68]]}]},"T2":{"pos":[-41.27,20.13],"outline":[[13.32,-2.46],[-0.12,-15.95],[-3.18,-12.9],[-4.28,-14.0],[-2.64,-15.64],[-11.33,-24.37],[-12.75,-24.37],[-25.23,-11.94],[-25.25,-10.57],[10.07,24.88],[11.48,24.89],[16.69,19.7],[16.08,19.09],[16.54,18.63],[14.12,16.2],[15.26,15.07],[18.28,18.11],[26.08,10.35],[14.41,-1.36],[6.73,6.3],[5.63,5.2]],"units":[{"no":1,"gross":83.7,"comps":[5.4,58.5,11.9,18.8,1.0],"poly":[[-7.78,-8.15],[-0.06,-15.89],[5.33,-10.48],[-2.47,-2.71],[-5.85,-6.11]]},{"no":2,"gross":61.6,"comps":[45.4,11.9,12.0,45.1,4.6],"poly":[[9.28,-6.51],[5.33,-10.48],[-2.47,-2.71],[1.48,1.25]]},{"no":3,"gross":63.0,"comps":[45.4,5.6,12.0],"poly":[[1.48,1.25],[5.52,5.31],[13.32,-2.46],[9.28,-6.51]]},{"no":4,"gross":85.1,"comps":[7.8,58.5,19.8,1.0],"poly":[[6.61,6.42],[14.41,-1.36],[19.87,4.11],[12.07,11.88]]},{"no":5,"gross":96.8,"comps":[71.1,4.4,0.4,19.0,1.5],"poly":[[12.07,11.88],[18.28,18.11],[26.08,10.35],[19.87,4.11]]},{"no":6,"gross":67.6,"comps":[62.0,3.9,1.7],"poly":[[11.79,13.85],[16.54,18.63],[16.08,19.09],[16.69,19.7],[11.48,24.89],[10.07,24.88],[5.41,20.21]]},{"no":7,"gross":44.7,"comps":[40.6,4.1,1.7],"poly":[[5.41,20.21],[1.26,16.05],[4.03,13.29],[5.52,11.74],[7.55,13.78],[9.64,11.69],[11.79,13.85]]}]},"T3A":{"pos":[-24.38,-41.62],"outline":[[14.52,2.46],[13.11,1.04],[5.46,8.67],[6.87,10.08],[-4.14,21.06],[-11.24,13.94],[-10.88,13.59],[-11.56,12.91],[-8.76,10.13],[-9.89,9.0],[-12.68,11.78],[-13.35,11.11],[-13.71,11.46],[-20.8,4.34],[4.11,-20.48],[11.88,-12.69],[8.89,-9.72],[10.02,-8.58],[13.8,-12.35],[21.57,-4.55]],"units":[{"no":1,"gross":72.9,"comps":[50.7,4.5,16.9,0.8],"poly":[[-6.53,7.9],[-3.83,5.21],[-1.39,7.65],[1.44,4.84],[3.52,6.93],[3.66,6.79],[5.49,8.63],[6.87,10.08],[1.24,15.7]]},{"no":2,"gross":83.2,"comps":[60.1,4.4,16.5,50.7,4.5,0.8,2.2],"poly":[[-4.14,21.06],[1.24,15.7],[-6.53,7.9],[-11.56,12.91],[-10.88,13.59],[-11.24,13.94]]},{"no":3,"gross":83.1,"comps":[5.1,60.1,4.4,16.5,2.1],"poly":[[-20.8,4.34],[-15.42,-1.03],[-7.65,6.77],[-12.68,11.78],[-13.35,11.11],[-13.71,11.46]]},{"no":4,"gross":61.6,"comps":[44.8,4.9,44.6,5.1,11.9],"poly":[[-15.42,-1.03],[-11.45,-4.98],[-3.68,2.82],[-7.65,6.77]]},{"no":5,"gross":61.6,"comps":[6.5,44.8,4.9,11.9,0.6],"poly":[[-7.48,-8.93],[-11.45,-4.98],[-3.68,2.82],[0.28,-1.13]]},{"no":6,"gross":83.6,"comps":[2.4,56.3,6.5,20.2,0.6],"poly":[[-2.1,-14.29],[-7.48,-8.93],[0.28,-1.13],[5.67,-6.5]]},{"no":7,"gross":96.5,"comps":[59.9,2.4,29.6,4.6],"poly":[[5.67,-6.5],[11.88,-12.69],[4.11,-20.48],[-2.1,-14.29]]},{"no":8,"gross":108.4,"comps":[70.0,4.9,31.1,0.4,1.6],"poly":[[13.8,-12.35],[21.57,-4.55],[14.54,2.45],[9.51,-2.71],[7.86,-4.47],[7.53,-4.69],[7.43,-4.58],[6.72,-5.3]]}],"top":[{"no":1,"gross":72.9,"from":[1],"poly":[[-6.53,7.9],[1.24,15.7],[6.87,10.08],[3.66,6.79],[3.39,6.8],[1.44,4.84],[-1.31,7.55],[-1.53,7.51],[-3.83,5.21]]},{"no":2,"gross":83.2,"from":[2],"poly":[[-11.56,12.91],[-10.97,13.53],[-11.0,13.7],[-11.24,13.94],[-4.14,21.06],[1.24,15.7],[-6.53,7.9]]},{"no":3,"gross":289.9,"from":[3,4,5,6],"poly":[[-20.8,4.34],[-13.71,11.46],[-13.46,11.22],[-13.29,11.2],[-12.68,11.78],[5.67,-6.5],[-2.1,-14.29]]},{"no":4,"gross":96.5,"from":[7],"poly":[[-2.1,-14.29],[5.67,-6.5],[11.88,-12.69],[4.11,-20.48]]},{"no":5,"gross":108.4,"from":[8],"poly":[[6.72,-5.3],[7.43,-4.58],[7.62,-4.62],[7.88,-4.45],[14.54,2.45],[21.57,-4.55],[13.8,-12.35]]}]},"T3B":{"pos":[25.3,-41.83],"outline":[[-3.65,20.85],[2.49,14.74],[1.08,13.32],[8.73,5.7],[10.14,7.11],[21.19,-3.9],[14.1,-11.02],[13.74,-10.66],[13.07,-11.34],[10.57,-8.84],[9.44,-9.97],[11.94,-12.47],[11.27,-13.14],[11.63,-13.5],[4.54,-20.62],[-21.17,5.0],[-13.41,12.79],[-9.63,9.03],[-8.5,10.16],[-11.42,13.06]],"units":[{"no":1,"gross":94.8,"comps":[60.1,4.6,28.0,2.1],"poly":[[-5.21,6.87],[-11.42,13.06],[-3.65,20.85],[2.45,14.77],[-2.63,9.67],[-4.33,8.07],[-4.6,7.68],[-4.5,7.58]]},{"no":2,"gross":108.8,"comps":[6.5,0.4,69.5,5.0,31.5,2.0],"poly":[[-13.41,12.79],[-21.17,5.0],[-14.17,-1.98],[-6.4,5.81]]},{"no":3,"gross":83.5,"comps":[4.9,56.3,6.5,20.1,0.6],"poly":[[-14.17,-1.98],[-8.83,-7.31],[-1.02,0.45],[-6.4,5.81]]},{"no":4,"gross":61.8,"comps":[5.1,11.9,44.8,4.9,12.1],"poly":[[-7.39,-5.95],[-8.83,-7.31],[-4.82,-11.3],[2.95,-3.5],[-1.02,0.45]]},{"no":5,"gross":61.6,"comps":[44.6,5.1,11.9,2.3,4.2],"poly":[[-0.85,-15.25],[-4.82,-11.3],[2.95,-3.5],[6.92,-7.46]]},{"no":6,"gross":83.1,"comps":[17.6,59.0,2.3,4.2],"poly":[[6.92,-7.46],[11.94,-12.47],[11.27,-13.14],[11.63,-13.5],[4.54,-20.62],[-0.85,-15.25]]},{"no":7,"gross":83.1,"comps":[59.8,2.4,16.4,4.5],"poly":[[8.04,-6.33],[13.07,-11.34],[13.74,-10.66],[14.1,-11.02],[21.19,-3.9],[15.81,1.46]]},{"no":8,"gross":73.0,"comps":[50.6,4.8,16.8,59.8,2.4,0.8],"poly":[[8.04,-6.33],[5.34,-3.64],[7.78,-1.19],[4.95,1.62],[7.03,3.71],[6.89,3.85],[10.14,7.11],[15.81,1.46]]}],"top":[{"no":1,"gross":94.8,"from":[1],"poly":[[-11.42,13.06],[-3.65,20.85],[2.45,14.77],[-2.63,9.67],[-4.31,8.08],[-4.53,7.76],[-4.5,7.58],[-5.21,6.87]]},{"no":2,"gross":108.8,"from":[2],"poly":[[-21.17,5.0],[-13.41,12.79],[-6.4,5.81],[-14.17,-1.98]]},{"no":3,"gross":290.0,"from":[3,4,5,6],"poly":[[-14.17,-1.98],[-6.4,5.81],[11.94,-12.47],[11.36,-13.08],[11.39,-13.25],[11.63,-13.5],[4.54,-20.62]]},{"no":4,"gross":83.1,"from":[7],"poly":[[8.04,-6.33],[15.81,1.46],[21.19,-3.9],[14.1,-11.02],[13.85,-10.78],[13.68,-10.75],[13.07,-11.34]]},{"no":5,"gross":73.0,"from":[8],"poly":[[4.95,1.62],[6.9,3.58],[6.89,3.85],[10.14,7.11],[15.81,1.46],[8.04,-6.33],[5.34,-3.64],[7.64,-1.33],[7.68,-1.11]]}]}};
const SITE_EXTRA = {"DECK":{"x0":-52.67,"z0":-53.65,"x1":43.6,"z1":53.63},"BLOCKS":[{"id":"T6","rect":[-40.91,-20.63,-23.26,-9.08],"y0":9.9,"h":3.5},{"id":"T7","rect":[26.66,-21.65,42.42,-4.81],"y0":10.6,"h":8.25}],"PODIUM_POLY":[{"outer":[[-52.67,-7.03],[-51.7,-3.14],[-51.7,5.12],[-52.67,6.09],[-51.7,46.4],[-29.85,46.4],[-29.85,32.8],[-28.39,31.34],[-25.47,31.34],[-24.02,32.8],[-24.02,43.0],[-4.59,43.49],[-4.1,51.74],[-5.56,53.2],[19.21,53.2],[17.75,51.74],[18.24,50.29],[41.55,26.97],[43.5,26.97],[43.5,6.09],[36.7,6.57],[35.24,5.12],[35.72,-3.63],[43.5,-4.11],[43.01,-23.05],[26.98,-23.05],[25.52,-24.51],[25.52,-27.91],[26.98,-29.37],[43.01,-29.37],[43.01,-53.65],[-42.47,-53.65],[-42.47,-42.97],[-41.5,-42.0],[-42.47,-40.05],[-42.47,-29.37],[-26.45,-29.37],[-24.99,-27.91],[-24.99,-24.51],[-26.45,-23.05],[-41.02,-23.05],[-41.02,-15.77],[-41.99,-14.8],[-41.02,-12.85],[-42.47,-10.43],[-44.42,-9.46],[-44.9,-7.03],[-45.87,-6.54]],"holes":[[[0.27,32.32],[-2.16,29.89],[-1.67,27.94],[6.58,19.69],[9.01,19.69],[10.47,21.63],[9.98,24.06],[2.21,31.83]],[[-34.7,7.54],[-41.02,8.52],[-42.96,6.09],[-45.39,7.06],[-49.76,6.57],[-51.22,5.12],[-51.22,3.17],[-49.76,1.72],[-44.9,1.72],[-43.44,3.66],[-42.47,3.66],[-42.47,4.63],[-40.05,4.63],[-40.05,5.6],[-36.65,4.63],[-34.7,5.12]],[[-36.65,1.23],[-42.96,0.74],[-42.96,-4.6],[-39.56,-4.6],[-38.59,-6.06],[-32.76,-5.57],[-32.76,0.26]],[[-29.85,25.03],[-29.85,3.17],[-28.39,1.72],[-25.47,1.72],[-24.02,3.17],[-24.02,25.03],[-25.47,26.49],[-28.39,26.49]],[[-7.99,-23.54],[-19.65,-23.54],[-19.65,-28.88],[-7.99,-28.88]],[[18.24,15.8],[16.3,16.29],[14.35,14.83],[14.35,10.94],[24.55,0.74],[27.95,0.74],[28.92,2.2],[28.44,5.6],[20.67,13.37],[19.7,13.37]],[[19.21,-23.05],[9.98,-23.54],[9.01,-25.48],[9.5,-28.88],[20.18,-28.88],[20.67,-24.51]]],"area":7863.8}]};

const TOWER_INFO = [
  { id:'T1',  floors:28, units:305 },
  { id:'T2',  floors:28, units:351, note:{ x:-10, z:-14, f3:'Sinh hoạt cộng đồng 402,7 m²', other:'' } },
  { id:'T3A', floors:40, sky:20, units:293 },
  { id:'T3B', floors:40, sky:20, units:293 },
];
const TOWERS = TOWER_INFO.map(i => {
  const p = CAD_PLAN[i.id];
  return Object.assign({}, i, { pos:p.pos, rot:LOCAL_ROT, outline:p.outline, plan:p.units, top:p.top||p.units });
});
// khối đế 2 tầng: bao quanh 4 toà (khung khu đất), cách mép toà ~4 m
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

const STATUS = {
  avail:{ label:'Còn trống',    color:'#22c55e' },
  hold: { label:'Đang giữ chỗ', color:'#f59e0b' },
  sold: { label:'Đã bán',       color:'#ef4444' },
};
const TYPES = ['1PN','1PN+','2PN','2PN+','3PN','Penthouse'];
const DIRS = ['Bắc','Đông Bắc','Đông','Đông Nam','Nam','Tây Nam','Tây','Tây Bắc'];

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
function hash(s){ let h=2166136261; for(const c of s){ h^=c.charCodeAt(0); h=Math.imul(h,16777619);} h^=h>>>16; h=Math.imul(h,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; return (h>>>0)/4294967295; }
function typeOf(gross, top){
  if(top && gross>=95) return 'Penthouse';
  return gross<55?'1PN' : gross<66?'2PN' : gross<80?'2PN+' : '3PN';
}
function dirName(nx, nz){ // (nx, nz) theo Đông/Nam thật
  const b = (Math.atan2(nx, -nz)*180/Math.PI+360)%360; return DIRS[Math.round(b/45)%8];
}
function floorKind(t,f){
  if(f<=2) return 'podium';
  if(t.sky && f===t.sky) return 'sky';
  return 'res';
}
// hướng căn: các cạnh của căn nằm trên mặt ngoài toà -> hướng pháp tuyến (cộng dồn chiều dài)
function facadeOf(t, poly){
  const acc = {};
  for(let i=0;i<poly.length;i++){
    const a = poly[i], b = poly[(i+1)%poly.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]);
    if(L < 0.8) continue;
    const mx=(a[0]+b[0])/2, mz=(a[1]+b[1])/2;
    if(distToPoly(a[0],a[1],t.outline)>0.7 || distToPoly(b[0],b[1],t.outline)>0.7 || distToPoly(mx,mz,t.outline)>0.7) continue;
    const n = edgeNormal(poly, i), d = dirName(n[0], n[1]);
    acc[d] = (acc[d]||0) + L;
  }
  const list = Object.entries(acc).sort((x,y)=>y[1]-x[1]).filter(e=>e[1]>=2.5);
  return { huong: list.slice(0,2).map(e=>e[0]).join(' + ') || '–', corner: list.length>=2 };
}

const UNITS = [], BYFLOOR = new Map(), BYCODE = new Map();
function buildData(){
  for(const t of TOWERS){
    const infoOf = pl => pl.map(p => Object.assign({ c:polyCentroid(p.poly) }, facadeOf(t, p.poly)));
    const infoTyp = infoOf(t.plan), infoTop = infoOf(t.top);
    for(let f=3; f<=t.floors; f++){
      if(floorKind(t,f)!=='res') continue;
      const top = f===t.floors, list = [], plan = top ? t.top : t.plan, info = top ? infoTop : infoTyp;
      plan.forEach((p,i)=>{
        const code = `${t.id}.${pad(f)}.${pad(p.no)}`;
        const gross = p.gross, net = +(gross*0.9).toFixed(1);
        const corner = info[i].corner;
        const type = typeOf(gross, top);
        const r = hash(code);
        const status = r<0.55 ? 'sold' : r<0.67 ? 'hold' : 'avail';
        const price = Math.round(net * 62 * (1+(f-4)*0.004) * (corner?1.04:1) * (top?1.25:1) / 10) / 100; // tỷ đồng
        const u = { code, tower:t.id, floor:f, no:p.no, type, gross, net, huong:info[i].huong, corner,
                    price, status, owner:'', note:'', poly:p.poly, c:info[i].c, comps:p.comps };
        list.push(u); UNITS.push(u); BYCODE.set(code,u);
      });
      BYFLOOR.set(`${t.id}|${f}`, list);
    }
  }
  // Ghi đè trạng thái người dùng đã lưu trên trình duyệt (mã cũ dạng T1-05.03 -> T1.05.03)
  const saved = JSON.parse(localStorage.getItem('gs3d-overrides')||'{}');
  for(const [code,o] of Object.entries(saved)){ const u=BYCODE.get(code.replace('-','.')); if(u) Object.assign(u,o); }
}
function saveUnit(u){
  const saved = JSON.parse(localStorage.getItem('gs3d-overrides')||'{}');
  saved[u.code] = { status:u.status, owner:u.owner, note:u.note };
  localStorage.setItem('gs3d-overrides', JSON.stringify(saved));
}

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
// toạ độ cục bộ của toà (lx, lz) -> toạ độ khu đất (x, z)
function towerToSite(t, lx, lz){
  const c = Math.cos(t.rot), s = Math.sin(t.rot);
  return [ t.pos[0] + lx*c + lz*s, t.pos[1] - lx*s + lz*c ];
}
function rectRing(t, x0, x1, z0, z1, site){
  return polyRing(t, [[x0,z0],[x1,z0],[x1,z1],[x0,z1]], site);
}
// đa giác (toạ độ cục bộ của toà t, hoặc khu đất nếu t = null) -> vòng [lng, lat] khép kín
function polyRing(t, pts, site){
  const r = pts.map(p => { const q = t ? towerToSite(t, p[0], p[1]) : p; return toLngLat(q[0], q[1], site); });
  r.push(r[0]); return r;
}

buildData();

// id các khối nhà Green Skyline trong lớp building của OpenFreeMap: ẩn đi để thay bằng mô hình
const OSM_BUILDING_IDS = [14296978270, 14296978290];

/* ---- Mặt bằng tầng 2D (SVG) theo đúng ranh căn trong CAD ----
   opts: { width, selected: mã căn đang chọn, filter: hàm(u) -> true nếu căn khớp bộ lọc } */
function floorPlanSVG(tid, f, opts){
  opts = opts || {};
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
    const col = STATUS[u.status].color, on = !opts.filter || opts.filter(u), sel = opts.selected===u.code;
    let ug = `<path d="${path(u.poly)}" fill="${col}" fill-opacity="${on?.28:.06}" stroke="#1f2a28" stroke-width="1.3"/>`;
    const cx = X(u.c[0]), cy = Y(u.c[1]);
    ug += `<text x="${cx}" y="${(cy-2).toFixed(1)}" font-size="${fs+1}" font-weight="700" text-anchor="middle" fill="#0b3b36">${pad(u.no)}</text>`;
    ug += `<text x="${cx}" y="${(cy+fs).toFixed(1)}" font-size="${fs-2}" text-anchor="middle" fill="#334">${u.gross.toLocaleString('vi-VN')} m²</text>`;
    if(sel) ug += `<path d="${path(u.poly)}" fill="none" stroke="#0f766e" stroke-width="3.5"/>`;
    g += `<g class="gs-unit" data-code="${u.code}" style="cursor:pointer"><title>${u.code} · ${u.type} · ${u.gross} m² tim tường · ${STATUS[u.status].label}</title>${ug}</g>`;
  }
  // mũi tên Bắc (bản vẽ đúng hướng Bắc)
  const ax = W - pd - 10, ay = H - 18;
  g += `<g transform="translate(${ax},${ay})"><circle r="11" fill="#fff" stroke="#9aa5a2"/><line x1="0" y1="7" x2="0" y2="-8" stroke="#dc2626" stroke-width="2"/><circle cx="0" cy="-8" r="2.4" fill="#dc2626"/></g><text x="${ax-16}" y="${ay+4}" font-size="9.5" text-anchor="end" fill="#dc2626" font-weight="700">Bắc</text>`;
  g += `<text x="${pd}" y="${H-6}" font-size="9.5" fill="#55615e">10 m</text><line x1="${pd+30}" y1="${H-9}" x2="${(pd+30+10*sc).toFixed(1)}" y2="${H-9}" stroke="#1f2a28" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;font-family:Segoe UI,Arial,sans-serif">${g}</svg>`;
}

const DECK = SITE_EXTRA.DECK, BLOCKS = SITE_EXTRA.BLOCKS, PODIUM_POLY = SITE_EXTRA.PODIUM_POLY;
window.GSData = { floorPlanSVG, DECK, BLOCKS, PODIUM_POLY, OSM_BUILDING_IDS, SITE_BEARING, FLOOR_H, BAY, PODIUM, TOWERS, STATUS, TYPES,
  floorY, floorH, floorAtY, pad, floorKind, UNITS, BYFLOOR, BYCODE, buildData, saveUnit,
  SITE_DEFAULT, getSite, setSite, toLngLat, towerToSite, rectRing, polyRing,
  polyArea, polyCentroid, pointInPoly, edgeNormal, offsetPoly };
})();
