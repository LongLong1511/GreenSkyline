/* Green Skyline trên bản đồ 3D (MapLibre): dùng được trong LAND/index.php (map3d.js) (trang map.html của website dùng bản đồ 2D, không dùng tệp này)
   Được map3d.js nạp tự động sau khi nền 3D tải xong. Cần nạp trước: gs-registry.js, gs-data.js, gs-precheck.js, gs-dossiers.js, gs-cadastre.js, gs-explorer.js.
   Lựa chọn tòa/tầng/căn nằm ở gs-explorer.js; tệp này chỉ vẽ lại theo lựa chọn đó.
   - 4 tòa dựng theo từng tầng (fill-extrusion), di chuột sáng tầng, bấm tầng để "mổ" tòa và hiện từng căn.
   - Bấm căn (tầng 3): xem nguồn, trạng thái dữ liệu, hồ sơ mô phỏng, mở trình xem 3D chi tiết (greenskyline/mo-hinh.html) trong khung nổi.
   - Nút điều khiển: bay tới dự án, ghim lại vị trí / xoay khu đất cho khớp nền bản đồ. */
(function () {
    "use strict";
    const G = window.GSData, DS = window.GSDossiers, X = window.GSExplorer;
    const PUB = /[?&]xem=congkhai/.test(location.search); // chế độ công khai: ẩn thông tin căn và hồ sơ trên giao diện
    const L_PF = "gs-parcel-fill", L_PL = "gs-parcel-line", SRC_P = "gs-parcel";
    const BASE = window.GS_BASE != null ? window.GS_BASE : "greenskyline/"; // thư mục chứa mo-hinh.html (trình xem) tính từ trang bản đồ
    const SRC = "gs-src", SRC_GHOST = "gs-ghost-src";
    const L_BODY = "gs-body", L_GHOST = "gs-ghost";

    let map = null, ml = null, popup = null, hoverId = null, panel = null;
    const sel = { tower: null, floor: null, unit: null };

    function towerById(id) { return G.TOWERS.find(function (t) { return t.id === id; }); }
    function floorColor(t, f) {
        const k = G.floorKind(t, f);
        if (f === 3) return "#56697a";
        if (k === "sky") return "#8fd0c2";
        if (f >= t.floors - 2) return "#4d6372";      // phần đỉnh: kính tối
        return "#a7bccb";                             // dải kính + ban công
    }
    function hasTowerFeature(list) {
        return (list || []).find(function (f) { const k = f.properties && f.properties.kind; return k === "floor" || k === "unit"; }) || (list || [])[0];
    }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

    function bridgeRing() { // chân cầu nối tầng 20 trong khung khu đất
        const a = towerById("T3A"), b = towerById("T3B");
        const ext = function (t, ux, uz) { const c = Math.cos(t.rot), s = Math.sin(t.rot); let m = 0; t.outline.forEach(function (p) { m = Math.max(m, (p[0] * c + p[1] * s) * ux + (-p[0] * s + p[1] * c) * uz); }); return m; };
        const ddx = b.pos[0] - a.pos[0], ddz = b.pos[1] - a.pos[1], D = Math.hypot(ddx, ddz), ux = ddx / D, uz = ddz / D;
        const s0 = ext(a, ux, uz) - 0.5, s1 = D - ext(b, -ux, -uz) + 0.5;
        return [[s0, -4.5], [s1, -4.5], [s1, 4.5], [s0, 4.5]].map(function (q) { return [a.pos[0] + ux * q[0] - uz * q[1], a.pos[1] + uz * q[0] + ux * q[1]]; });
    }

    /* ---------- Dựng GeoJSON ---------- */
    function feature(id, ring, base, top, color, props) {
        return {
            type: "Feature", id: id,
            geometry: { type: "Polygon", coordinates: [ring] },
            properties: Object.assign({ base: base, top: top, color: color }, props)
        };
    }
    // tầng cắt của từng tòa: tòa đang chọn cắt tại tầng đang chọn, các tòa khác chỉ còn bóng mờ để không che
    function cutOf(t) { return !sel.tower ? null : t.id === sel.tower ? sel.floor : 2; }
    function buildGeo() {
        const site = G.getSite();
        const body = [], ghost = [];
        let id = 1;
        // Khối đế shophouse tầng 1–2 theo ranh sàn tầng 3 (lỗ = khoảng thông tầng trên đường nội bộ).
        // Mỗi căn rộng 4,5 m: chân đá, kính trưng bày, bảng hiệu màu, mái đón trắng, cửa kính tầng 2, lan can mái.
        const DY = G.floorY(3, G.TOWERS[0]);
        const SIGN = ["#0f766e", "#b45309", "#1d4ed8", "#be123c", "#15803d", "#6d28d9", "#3f3f46", "#c2410c"];
        const ringsOf = function (P, d) { return [G.offsetPoly(P.outer, d)].concat(P.holes.map(function (h) { return G.offsetPoly(h, -d); })); };
        const geoRings = function (rs) { return rs.map(function (r) { return G.polyRing(null, r, site); }); };
        const multi = function (rs, base, top, color, props) {
            const f = feature(id++, null, base, top, color, props); f.geometry.coordinates = geoRings(rs); body.push(f);
        };
        const shopFront = function (rings, holeFlags, props, y3) {
            rings.forEach(function (pts, ri) {
                const sg = holeFlags[ri] ? -1 : 1, n = pts.length;
                pts.forEach(function (a, i) {
                    const b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) return;
                    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nn = G.edgeNormal(pts, i).map(function (v) { return v * sg; });
                    const quad = function (s0, s1, o0, o1) {
                        return G.polyRing(null, [[a[0] + ux * s0 + nn[0] * o0, a[1] + uz * s0 + nn[1] * o0], [a[0] + ux * s1 + nn[0] * o0, a[1] + uz * s1 + nn[1] * o0],
                            [a[0] + ux * s1 + nn[0] * o1, a[1] + uz * s1 + nn[1] * o1], [a[0] + ux * s0 + nn[0] * o1, a[1] + uz * s0 + nn[1] * o1]], site);
                    };
                    const cnt = Math.max(1, Math.round(L / 4.5)), w = L / cnt;
                    for (let k = 0; k < cnt; k++) {
                        const s0 = k * w, s1 = s0 + w;
                        body.push(feature(id++, quad(s0 + .3, s1 - .3, -.05, .12), .35, 3.9, k % 3 === 1 ? "#f3dfb6" : "#e6cf9f", props));     // kính trưng bày (nội thất sáng)
                        body.push(feature(id++, quad(s0 + .5, s1 - .5, -.05, .18), 3.95, 4.5, SIGN[(i * 7 + k * 3 + ri) % SIGN.length], props)); // bảng hiệu
                        body.push(feature(id++, quad(s0 + .45, s1 - .45, -.05, .1), 5.4, 8.5, "#5f7f96", props));                              // cửa kính tầng 2
                        body.push(feature(id++, quad(s0 - .22, s0 + .22, -.05, .32), 0, y3 - .9, "#fbf9f4", props));                           // trụ giữa căn
                    }
                    body.push(feature(id++, quad(0, L, -.05, 1.5), 4.55, 4.85, "#f6f3ec", props)); // mái đón
                    if (!props.tower) body.push(feature(id++, quad(0, L, -.05, .15), y3 - 1.5, y3 + 1.0, "#e8f1f3", props)); // lan can sân tầng 3
                });
            });
        };
        (G.PODIUM_POLY || []).forEach(function (P) {
            const props = { kind: "podium" }, flags = [false].concat(P.holes.map(function () { return true; }));
            multi(ringsOf(P, 0), 0, DY - 1.5, "#ece6da", props);           // tường kem (mặt sàn tầng 3 là lớp ảnh cảnh quan đặt cao hơn để không chập độ sâu khi nhìn xa)
            multi(ringsOf(P, 0.08), 0, 0.35, "#a9a296", props);            // chân đá
            multi(ringsOf(P, 0.12), DY - 2.4, DY - 1.5, "#f4efe6", props); // gờ sàn tầng 3
            shopFront(ringsOf(P, 0), flags, props, DY);
        });
        const shopFrontT = function (t, pts, y3) {
            const w = pts.map(function (p) { return G.towerToSite(t, p[0], p[1]); });
            shopFront([w], [false], { kind: "podium", tower: t.id }, y3);
        };
        G.TOWERS.forEach(function (t) {
            const O = t.outline;
            const ring = G.polyRing(t, O, site);
            const slabRing = G.polyRing(t, G.offsetPoly(O, 0.35), site);
            const glassRing = G.polyRing(t, G.offsetPoly(O, -0.25), site);
            const cut = cutOf(t);
            const y3 = G.floorY(3, t), baseO = G.offsetPoly(O, 0.15);
            body.push(feature(id++, G.polyRing(t, baseO, site), 0, y3, "#ece6da", { kind: "podium", tower: t.id })); // tầng 1–2 của tòa: cùng mặt đứng shophouse
            shopFrontT(t, baseO, y3);
            for (let f = 3; f <= t.floors; f++) {
                const y = G.floorY(f, t), h = G.floorH(f, t);
                const props = { kind: "floor", tower: t.id, floor: f };
                if (cut && f > cut) ghost.push(feature(id++, ring, y, y + h, "#ffffff", props));
                else if (cut && f === cut) continue;
                else {
                    // mỗi tầng = mép sàn trắng nhô ra + dải kính/ban công lùi vào -> sọc ngang như mặt đứng thật
                    const crown = f >= t.floors - 2;
                    const slabCol = crown ? "#2a2f33" : (f === 3 ? "#2f3539" : "#f7f5ef");
                    body.push(feature(id++, slabRing, y, y + 1.05, slabCol, props));
                    body.push(feature(id++, glassRing, y + 1.05, y + h, floorColor(t, f), props));
                }
            }
            const topY = G.floorY(t.floors, t) + G.floorH(t.floors, t);
            (cut ? ghost : body).push(feature(id++, G.rectRing(t, -5, 5, -4, 4, site), topY, topY + 4.5, "#2f3438", { kind: "roof", tower: t.id }));
        });
        // 2 khối căn hộ thấp trên sân tầng 3 (GPXD: cao 3,5 m và 8,25 m)
        (G.BLOCKS || []).forEach(function (b) {
            body.push(feature(id++, G.rectRing(null, b.rect[0], b.rect[2], b.rect[1], b.rect[3], site), DY, b.y0 + b.h, "#f1ede4", { kind: "podium" }));
            body.push(feature(id++, G.rectRing(null, b.rect[0] - .3, b.rect[2] + .3, b.rect[1] - .3, b.rect[3] + .3, site), b.y0 + b.h, b.y0 + b.h + .4, "#d9d4c8", { kind: "podium" }));
        });
        // ---- Chi tiết mặt ngoài (chỉ để nhìn, không bấm) ----
        const deco = function (ring, base, top, color) { body.push(feature(id++, ring, base, top, color, { kind: "deco" })); };
        G.TOWERS.forEach(function (t) {
            const cut = cutOf(t);
            const y0 = G.floorY(4, t), y1 = cut ? G.floorY(cut, t) : G.floorY(t.floors - 2, t);
            if (y1 - y0 < 1) return;
            const O = t.outline, n = O.length, w = 0.6;
            const len = function (i) { const a = O[i], b = O[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
            O.forEach(function (v, i) { // trụ trắng ở các góc
                if (len(i) >= 2.5 && len((i - 1 + n) % n) >= 2.5) deco(G.rectRing(t, v[0] - w, v[0] + w, v[1] - w, v[1] + w, site), y0, y1, "#fbfaf7");
            });
            O.forEach(function (a, i) { // lam/cột đứng trắng mỗi 3 m -> lưới ô cửa; dải kính tối giữa cạnh dài
                const b = O[(i + 1) % n], L = len(i); if (L < 4) return;
                const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nn = G.edgeNormal(O, i);
                const post = function (s, half, out, col) {
                    const cx = a[0] + ux * s + nn[0] * out, cz = a[1] + uz * s + nn[1] * out;
                    const p = [[-half, -0.3], [half, -0.3], [half, 0.3], [-half, 0.3]].map(function (q) { return [cx + ux * q[0] + nn[0] * q[1], cz + uz * q[0] + nn[1] * q[1]]; });
                    deco(G.polyRing(t, p, site), y0, y1, col);
                };
                const cnt = Math.floor(L / 3);
                for (let k = 1; k < cnt; k++) { const s = (L - cnt * 3) / 2 + k * 3; if (L >= 18 && Math.abs(s - L / 2) < 2) continue; post(s, k % 2 ? 0.25 : 0.45, 0, "#f3f1ea"); }
                if (L >= 18) post(L / 2, 1.3, 0.15, "#1d2830");
            });
            if (!cut) deco(G.polyRing(t, G.offsetPoly(O, 0.5), site), y1 - 0.6, y1, "#fbfaf7"); // viền trắng dưới phần đỉnh
            if (!cut) {
                const top = G.floorY(t.floors, t) + G.floorH(t.floors, t), fr = G.offsetPoly(O, 0.3);
                fr.forEach(function (a, i) { // khung đỉnh
                    const b = fr[(i + 1) % fr.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
                    const nn = G.edgeNormal(fr, i);
                    deco(G.polyRing(t, [a, b, [b[0] - nn[0] * 0.5, b[1] - nn[1] * 0.5], [a[0] - nn[0] * 0.5, a[1] - nn[1] * 0.5]], site), top, top + 6, "#25292d");
                });
                deco(G.polyRing(t, G.offsetPoly(O, -1), site), top, top + 0.3, "#7fae6e"); // vườn mái
            }
        });
        // cầu nối tầng 20 T3A – T3B (giữa hai đầu hồi đối diện)
        const y20 = G.floorY(20, towerById("T3A")), bp = bridgeRing();
        const a = towerById("T3A");
        const c20 = [cutOf(a), cutOf(towerById("T3B"))];
        (c20.some(function (c) { return c && c < 20; }) ? ghost : body).push(feature(id++, G.polyRing(null, bp, site), y20, y20 + G.floorH(20, a), "#8fd0c2", { kind: "bridge" }));

        // tầng đang chọn: sàn + hành lang/lõi + từng căn (ranh căn theo CAD)
        if (sel.tower && sel.floor) {
            const t = towerById(sel.tower), f = sel.floor, y = G.floorY(f, t), h = G.floorH(f, t);
            body.push(feature(id++, G.polyRing(t, G.offsetPoly(t.outline, 0.5), site), y, y + 0.3, "#e3e7e5", { kind: "slab", tower: t.id, floor: f }));
            body.push(feature(id++, G.polyRing(t, t.outline, site), y + 0.3, y + 0.45, "#9aa5a2", { kind: "core", tower: t.id, floor: f }));
            if (!G.hasPlan(f)) body.push(feature(id++, G.polyRing(t, t.outline, site), y + 0.45, y + h - 0.4, G.DATA_STATUS.MISSING.color, { kind: "noplan", tower: t.id, floor: f })); // chưa có mặt bằng
            (G.BYFLOOR.get(t.id + "|" + f) || []).forEach(function (u) {
                body.push(feature(id++, G.polyRing(t, G.offsetPoly(u.poly, -0.15), site),
                    y + 0.3, y + h - 0.4, u.code === sel.unit ? "#0ea5e9" : (PUB ? "#8fb8c9" : G.unitStyle(u).color), { kind: "unit", code: u.code, tower: t.id, floor: f }));
            });
        }
        return {
            body: { type: "FeatureCollection", features: body },
            ghost: { type: "FeatureCollection", features: ghost }
        };
    }
    const L_IMG = "gs-deck", SAT_SRC = "gs-sat", L_SAT = "gs-sat";
    let deckLayer = null;
    /* Ảnh vệ tinh Esri quanh khu dự án (~1 km), nằm trên nền bản đồ, dưới nhãn đường */
    function addSatellite() {
        // ghép tile vệ tinh z19 vào canvas, cắt vừa bao khu (~±170 m quanh tâm khu đất), mép mờ dần, rồi đặt làm ảnh nền
        if (map.getSource(SAT_SRC)) return;
        const a = G.getSite().anchor, Z = 19, TS = 256, n = Math.pow(2, Z), R = 170;
        const sl = Math.sin(a[1] * Math.PI / 180);
        const px = (a[0] + 180) / 360 * n * TS, py = (0.5 - Math.log((1 + sl) / (1 - sl)) / (4 * Math.PI)) * n * TS;
        const mpp = 156543.03392 * Math.cos(a[1] * Math.PI / 180) / n, half = Math.ceil(R / mpp), size = half * 2;
        const x0 = Math.round(px) - half, y0 = Math.round(py) - half;
        const tx0 = Math.floor(x0 / TS), ty0 = Math.floor(y0 / TS), tx1 = Math.floor((x0 + size) / TS), ty1 = Math.floor((y0 + size) / TS);
        const cv = document.createElement("canvas"); cv.width = cv.height = size; const g = cv.getContext("2d");
        const jobs = [];
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(new Promise(function (res) {
            const im = new Image(); im.crossOrigin = "anonymous";
            im.onload = function () { g.drawImage(im, tx * TS - x0, ty * TS - y0); res(); }; im.onerror = res;
            im.src = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + Z + "/" + ty + "/" + tx;
        }));
        Promise.all(jobs).then(function () {
            // mờ dần ra mép (xoá alpha theo dải 18%)
            g.globalCompositeOperation = "destination-out";
            const F = size * 0.18, fade = function (gx0, gy0, gx1, gy1) { const gr = g.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); return gr; };
            g.fillStyle = fade(0, 0, F, 0); g.fillRect(0, 0, F, size); g.fillStyle = fade(size, 0, size - F, 0); g.fillRect(size - F, 0, F, size);
            g.fillStyle = fade(0, 0, 0, F); g.fillRect(0, 0, size, F); g.fillStyle = fade(0, size, 0, size - F); g.fillRect(0, size - F, size, F);
            const toLL = function (X, Y) { const lng = X / (n * TS) * 360 - 180, k = Math.PI - 2 * Math.PI * Y / (n * TS); return [lng, 180 / Math.PI * Math.atan(0.5 * (Math.exp(k) - Math.exp(-k)))]; };
            if (map.getSource(SAT_SRC)) return;
            map.addSource(SAT_SRC, { type: "image", url: cv.toDataURL("image/png"),
                coordinates: [toLL(x0, y0), toLL(x0 + size, y0), toLL(x0 + size, y0 + size), toLL(x0, y0 + size)] });
            const layers = map.getStyle().layers || [];
            const firstExtr = layers.find(function (l) { return l.type === "fill-extrusion"; });
            const firstSymbol = layers.find(function (l) { return l.type === "symbol"; });
            map.addLayer({ id: L_SAT, type: "raster", source: SAT_SRC, paint: { "raster-fade-duration": 0 } }, (firstExtr || firstSymbol || {}).id);
            ["gs-cad-fill", "gs-cad-line", L_PF, L_PL].forEach(function (k) { if (map.getLayer(k)) map.moveLayer(k, (firstExtr || firstSymbol || {}).id); }); // ranh thửa nằm trên ảnh vệ tinh
            const att = document.createElement("div");
            att.id = "gs-sat-attr"; att.textContent = "© Esri, Maxar, Earthstar Geographics";
            att.style.cssText = "position:absolute;right:8px;bottom:26px;font:9.5px Segoe UI,Arial;color:rgba(0,0,0,.55);z-index:2;pointer-events:none";
            map.getContainer().appendChild(att);
        });
    }
    /* Lớp WebGL vẽ ảnh mặt bằng cảnh quan tầng 3 thành mặt phẳng ở cao độ sàn tầng 3, có kiểm tra độ sâu với các tòa */
    function makeDeckLayer() {
        let prog, buf, tex, ready = false, gl0 = null, origin = [0, 0, 0];
        const Y = G.floorY(3, G.TOWERS[0]) + 0.06;
        function corners() {
            const s = G.getSite(), D = G.DECK;
            const o = ml.MercatorCoordinate.fromLngLat(G.toLngLat((D.x0 + D.x1) / 2, (D.z0 + D.z1) / 2, s), 0);
            origin = [o.x, o.y, o.z];
            // toạ độ tương đối so với tâm sàn (float32 đủ chính xác; nếu dùng toạ độ Mercator tuyệt đối thì độ sâu bị rung vài mét)
            return [[D.x0, D.z0, 0, 0], [D.x1, D.z0, 1, 0], [D.x0, D.z1, 0, 1], [D.x1, D.z1, 1, 1]].map(function (c) {
                const ll = G.toLngLat(c[0], c[1], s), m = ml.MercatorCoordinate.fromLngLat(ll, Y);
                return [m.x - origin[0], m.y - origin[1], m.z - origin[2], c[2], c[3]];
            });
        }
        function upload() {
            const v = new Float32Array([].concat.apply([], corners()));
            gl0.bindBuffer(gl0.ARRAY_BUFFER, buf); gl0.bufferData(gl0.ARRAY_BUFFER, v, gl0.STATIC_DRAW);
        }
        return {
            id: L_IMG, type: "custom", renderingMode: "3d",
            onAdd: function (m, gl) {
                gl0 = gl;
                const vs = "attribute vec3 p; attribute vec2 t; uniform mat4 u; varying vec2 vt; void main(){ vt = t; gl_Position = u * vec4(p, 1.0); }";
                const fs = "precision mediump float; uniform sampler2D s; varying vec2 vt; void main(){ vec4 c = texture2D(s, vt); if(c.a < 0.02) discard; gl_FragColor = c; }";
                const sh = function (type, src) { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
                prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
                buf = gl.createBuffer(); upload();
                const img = new Image();
                img.onload = function () {
                    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
                    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
                    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                    const gl2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
                    if (gl2) gl.generateMipmap(gl.TEXTURE_2D);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                    ready = true; m.triggerRepaint();
                };
                img.src = BASE + "img/canhquan_tang3.png?v=2";
            },
            update: function () { if (gl0) { upload(); map.triggerRepaint(); } },
            render: function (gl, args) {
                if (!ready) return;
                const mat = (args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix) || (args && args.modelViewProjectionMatrix) || args;
                gl.useProgram(prog);
                const M = Array.prototype.slice.call(mat), T = origin, R = M.slice();
                for (let r = 0; r < 4; r++) R[12 + r] = M[r] * T[0] + M[4 + r] * T[1] + M[8 + r] * T[2] + M[12 + r]; // mat × dịch(origin), tính bằng số thực 64 bit
                gl.uniformMatrix4fv(gl.getUniformLocation(prog, "u"), false, new Float32Array(R));
                gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(gl.getUniformLocation(prog, "s"), 0);
                gl.bindBuffer(gl.ARRAY_BUFFER, buf);
                const p = gl.getAttribLocation(prog, "p"), t = gl.getAttribLocation(prog, "t");
                gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.FLOAT, false, 20, 0);
                gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 2, gl.FLOAT, false, 20, 12);
                gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
                gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
                gl.disable(gl.CULL_FACE);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
        };
    }
    function refresh() {
        if (!map || !map.getSource(SRC)) return;
        if (deckLayer) deckLayer.update();
        const g = buildGeo();
        map.getSource(SRC).setData(g.body);
        map.getSource(SRC_GHOST).setData(g.ghost);
        if (map.getSource(SRC_F)) map.getSource(SRC_F).setData(footprints());
        hoverId = null;
    }

    /* ---------- Popup ---------- */
    function openPopup(lngLat, html) {
        if (popup) popup.remove();
        popup = new ml.Popup({ className: "gd-popup", maxWidth: "320px" }).setLngLat(lngLat).setHTML(html).addTo(map);
    }

    /* ---------- Nhận lựa chọn từ khung chung (gs-explorer.js) ---------- */
    function applyState(s, o) {
        const same = sel.tower === s.tower && sel.floor === s.floor && sel.unit === s.unit;
        sel.tower = s.tower; sel.floor = s.floor; sel.unit = s.unit;
        if (popup) { popup.remove(); popup = null; }
        if (!same) refresh();
        pickAsset(s.tower ? G.REG.BUILDINGS[s.tower].building_id : s.asset);
        if (s.asset && !s.tower && !flat) { setFlat(true, false); X.render(); }
        if (!o.fly || !s.open) return;
        const t = towerById(s.tower), i = X.inset(), pad = { top: 60, left: 0, right: i.right, bottom: i.bottom };
        const c = t ? G.toLngLat(t.pos[0], t.pos[1], G.getSite()) : G.getSite().anchor;
        const y = t && s.floor ? G.floorY(s.floor, t) : 0;
        const view = flat ? { zoom: t ? 19.3 : 17.9, pitch: 0, bearing: 0 }
            : s.floor ? { zoom: 18.9 - Math.min(1.2, y / 70), pitch: 52, bearing: -20 }
            : { zoom: t ? 17.4 : 17, pitch: 60, bearing: -20 };
        // tầng càng cao càng bị phối cảnh đẩy lên trên: hạ tâm xuống để tầng đang chọn vẫn nằm trong khung nhìn
        const up = flat ? 0 : Math.min(map.getContainer().clientHeight * 0.3, y * 0.8 / (78271.5 * Math.cos(c[1] * Math.PI / 180) / Math.pow(2, view.zoom)));
        map.flyTo(Object.assign({ center: c, padding: pad, offset: [0, up], duration: 1100 }, view));
    }

    /* ---------- Giao diện điện thoại ---------- */
    function injectMobileCss() {
        if (document.getElementById("gs-mobile-css")) return;
        const st = document.createElement("style");
        st.id = "gs-mobile-css";
        st.textContent = "@media (max-width:640px){" +
            ".gs-ovbox{width:100vw!important;height:100%!important;border-radius:0!important}" +
            ".gs-panel{min-width:0!important}.gs-panel button{padding:8px 10px!important;font-size:13px!important}" +
            "#gs-sat-attr{bottom:30px!important;font-size:8.5px!important}" +
            ".gd-popup .maplibregl-popup-content{max-width:calc(100vw - 40px)}}";
        document.head.appendChild(st);
    }

    /* ---------- Bảng điều khiển trên bản đồ 3D ---------- */
    function makePanel() {
        const ctl = {
            onAdd: function () {
                panel = document.createElement("div");
                panel.className = "maplibregl-ctrl maplibregl-ctrl-group gs-panel";
                panel.style.cssText = "padding:6px;background:#fff;font:12px 'Segoe UI',Arial,sans-serif;min-width:150px";
                const b = 'style="display:block;width:100%;height:auto;text-align:left;padding:5px 8px;border:none;background:none;cursor:pointer;font-size:12px;color:#1d2a27"';
                panel.innerHTML =
                    '<div style="font-weight:700;color:#0f766e;padding:2px 8px 4px">Green Skyline 3D</div>' +
                    "<button " + b + ' data-a="fly">Bay tới dự án</button>' +
                    "<button " + b + ' data-a="land">Xem tòa, tầng, căn</button>' +
                    "<button " + b + ' data-a="viewer">Mô hình 3D chi tiết</button>' +
                    "<button " + b.replace("display:block", "display:none") + ' data-a="cad">Hiện thửa xung quanh</button>' +
                    (PUB ? "" : "<button " + b + ' data-a="precheck">Kiểm tra hồ sơ</button>') +
                    '<div data-gs-parcel style="padding:4px 8px;margin-top:2px;border-top:1px solid #e2e8e5;color:#6b7a76;max-width:190px;line-height:1.35">Thửa đất: chưa có ranh đã xác minh</div>' +
                    '<details data-gs-legend style="display:none;padding:2px 8px;max-width:210px"><summary style="cursor:pointer;color:#6b7a76">Chú giải loại đất</summary>' + (window.GSCadastre ? window.GSCadastre.legend() : "") + '</details>' +
                    '<details style="padding:2px 8px"><summary style="cursor:pointer;color:#6b7a76">Chỉnh vị trí</summary>' +
                    "<button " + b + ' data-a="pin" title="Đặt tâm khu đất vào tâm bản đồ hiện tại">Ghim tại tâm bản đồ</button>' +
                    '<div style="display:flex;gap:4px">' +
                    "<button " + b + ' data-a="rotL">⟲ 5°</button><button ' + b + ' data-a="rotR">⟳ 5°</button></div>' +
                    "<button " + b + ' data-a="resetSite">Về vị trí mặc định</button></details>';
                panel.addEventListener("click", function (e) {
                    const a = e.target.getAttribute && e.target.getAttribute("data-a");
                    if (!a) return;
                    const s = G.getSite();
                    if (a === "fly") { if (flat) setFlat(false, false); flyTo(); }
                    else if (a === "viewer") X.viewer(sel.unit || (sel.floor ? sel.tower + "-" + sel.floor : sel.tower || ""));
                    else if (a === "land") X.go({});
                    else if (a === "cad") { cadOn = !cadShown(); applyCad(); }
                    else if (a === "precheck") location.href = BASE + "tien-kiem.html";
                    else if (a === "pin") { const c = map.getCenter(); s.anchor = [c.lng, c.lat]; G.setSite(s); refresh(); }
                    else if (a === "rotL" || a === "rotR") { s.bearing = ((s.bearing + (a === "rotR" ? 5 : -5)) + 360) % 360; G.setSite(s); refresh(); }
                    else if (a === "resetSite") { localStorage.removeItem("gs3d-site-v2"); refresh(); }
                });
                return panel;
            },
            onRemove: function () { if (panel) panel.remove(); panel = null; }
        };
        map.addControl(ctl, "top-left");
    }
    /* ---------- Chế độ 2D: ẩn khối 3D, vẽ ranh thửa và chân đế công trình trên mặt phẳng ---------- */
    const SRC_F = "gs-foot", FLAT_LAYERS = ["gs-foot-fill", "gs-foot-line", "gs-foot-label", "gs-foot-hl"];
    let flat = false;
    function footprints() {
        const site = G.getSite(), fs = [];
        const add = function (ring, p) { fs.push({ type: "Feature", properties: p, geometry: { type: "Polygon", coordinates: [ring] } }); };
        (G.PODIUM_POLY || []).forEach(function (P) { add(G.polyRing(null, P.outer, site), { kind: "podium", asset: "GSL-DE", color: "#d6cfc0" }); });
        (G.BLOCKS || []).forEach(function (b) { add(G.rectRing(null, b.rect[0], b.rect[2], b.rect[1], b.rect[3], site), { kind: "asset", asset: "GSL-KT", color: "#e0a458" }); });
        add(G.polyRing(null, bridgeRing(), site), { kind: "asset", asset: "GSL-CN20", color: "#8fd0c2" });
        G.TOWERS.forEach(function (t) {
            add(G.polyRing(t, t.outline, site), { kind: "tower", asset: G.REG.BUILDINGS[t.id].building_id, tower: t.id, color: "#5b8fb0" });
            const units = sel.tower === t.id && sel.floor ? G.BYFLOOR.get(t.id + "|" + sel.floor) || [] : [];
            units.forEach(function (u) {
                const ring = G.polyRing(t, u.poly, site), c = G.towerToSite(t, u.c[0], u.c[1]);
                add(ring, { kind: "unit", code: u.code, color: u.code === sel.unit ? "#0ea5e9" : "#d3ebf4" });
                if (!PUB) fs.push({ type: "Feature", properties: { label: G.pad(u.no), size: 12 }, geometry: { type: "Point", coordinates: G.toLngLat(c[0], c[1], site) } });
            });
            if (!units.length) fs.push({ type: "Feature", properties: { label: t.id + (sel.tower === t.id && sel.floor ? "\nTầng " + sel.floor : "") }, geometry: { type: "Point", coordinates: G.toLngLat(t.pos[0], t.pos[1], site) } });
        });
        return { type: "FeatureCollection", features: fs };
    }
    function addFootprints() {
        const poly = ["==", ["geometry-type"], "Polygon"], off = { visibility: "none" };
        map.addSource(SRC_F, { type: "geojson", data: footprints() });
        map.addLayer({ id: FLAT_LAYERS[0], type: "fill", source: SRC_F, filter: poly, layout: off, paint: { "fill-color": ["get", "color"], "fill-opacity": 0.85 } });
        map.addLayer({ id: FLAT_LAYERS[1], type: "line", source: SRC_F, filter: poly, layout: off, paint: { "line-color": "#1f2a28", "line-width": 1.4 } });
        map.addLayer({ id: FLAT_LAYERS[2], type: "symbol", source: SRC_F, filter: ["has", "label"], paint: { "text-color": "#ffffff", "text-halo-color": "#1f2a28", "text-halo-width": 1.4 },
            layout: { visibility: "none", "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": ["coalesce", ["get", "size"], 16], "text-allow-overlap": true } });
        map.addLayer({ id: FLAT_LAYERS[3], type: "line", source: SRC_F, filter: ["==", ["get", "asset"], ""], layout: off, paint: { "line-color": "#f97316", "line-width": 4 } });
        map.on("click", FLAT_LAYERS[0], function (e) {
            const fs = e.features, f = fs.find(function (q) { return q.properties.kind === "unit"; }) || fs.find(function (q) { return q.properties.kind === "tower"; }) || fs[0], p = f.properties;
            if (p.kind === "unit") X.go({ unit: p.code }); else if (p.kind === "tower") X.go({ tower: p.tower }); else X.go({ asset: p.asset });
        });
        map.on("pitchend", function () { if (flat && !map.isEasing() && map.getPitch() > 5) { setFlat(false, false); X.render(); } });
    }
    function setFlat(on, move) {
        flat = on;
        const vis = function (id, v) { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", v ? "visible" : "none"); };
        if (on) map.getSource(SRC_F).setData(footprints());
        [L_BODY, L_GHOST, L_IMG].forEach(function (id) { vis(id, !on); });
        FLAT_LAYERS.forEach(function (id) { vis(id, on); });
        applyCad();
        if (popup) { popup.remove(); popup = null; }
        if (move) map.easeTo(on ? { center: G.getSite().anchor, zoom: 18, pitch: 0, bearing: 0 } : { zoom: 17.2, pitch: 60, bearing: -20 });
    }

    /* ---------- Lớp thửa đất 2D ----------
       Đọc data/parcel.geojson (WGS84). Tệp rỗng thì chỉ báo "chưa có ranh". Thuộc tính cần có: parcel_id, map_sheet, parcel_no, source, source_version, data_status. */
    /* ---------- Bản đồ thửa mô phỏng xung quanh (gs-cadastre.js) ----------
       Mặc định hiện ở chế độ 2D và ẩn ở 3D; nút "Thửa xung quanh" bật tắt tay. */
    const CAD = ["gs-cad-fill", "gs-cad-line", "gs-cad-label", "gs-cad-name"];
    let cadOn = null;
    const extr0 = {};
    function cadShown() { return cadOn === null ? flat : cadOn; }
    function applyCad() {
        if (!map.getLayer(CAD[0])) return;
        const on = cadShown();
        CAD.forEach(function (id) { map.setLayoutProperty(id, "visibility", on ? "visible" : "none"); });
        map.getStyle().layers.forEach(function (l) { // khối nhà nền che mất màu loại đất khi nhìn thẳng
            if (l.type !== "fill-extrusion" || /^(gs-|nl)/.test(l.id)) return;
            if (!(l.id in extr0)) extr0[l.id] = (l.layout && l.layout.visibility) || "visible";
            map.setLayoutProperty(l.id, "visibility", on && flat ? "none" : extr0[l.id]);
        });
        if (map.getLayer(L_PF)) map.setPaintProperty(L_PF, "fill-opacity", on ? 0 : 0.18);
        const b = panel && panel.querySelector('[data-a="cad"]'), g = panel && panel.querySelector("[data-gs-legend]");
        if (b) b.textContent = on ? "Ẩn thửa xung quanh" : "Hiện thửa xung quanh";
        if (g) g.style.display = on ? "block" : "none";
    }
    function loadCadastre() {
        const C = window.GSCadastre; if (!C) return;
        C.load().then(function (g) {
            const before = (map.getStyle().layers.find(function (l) { return l.type === "fill-extrusion"; }) || {}).id, off = { visibility: "none" }, thua = ["==", ["get", "lop"], "thua"];
            const col = ["match", ["get", "loai_dat"]]; Object.keys(C.TYPES).forEach(function (k) { col.push(k, C.color(k)); }); col.push("#ffffff");
            const under = map.getLayer(L_PF) ? L_PF : before;
            map.addSource("gs-cad", { type: "geojson", data: g, attribution: "Thửa mô phỏng" });
            map.addLayer({ id: CAD[0], type: "fill", source: "gs-cad", layout: off, filter: ["in", ["get", "lop"], ["literal", ["thua", "giao_thong"]]], paint: { "fill-color": col, "fill-opacity": 0.95 } }, under);
            map.addLayer({ id: CAD[1], type: "line", source: "gs-cad", layout: off, minzoom: 15.5, filter: ["!=", ["get", "lop"], "ten_duong"], paint: { "line-color": "#1a1a1a", "line-width": ["interpolate", ["linear"], ["zoom"], 16, 0.3, 19, 1] } }, under);
            const txt = { "text-font": ["Noto Sans Regular"], "text-field": ["get", "nhan"], visibility: "none" }, halo = { "text-color": "#111", "text-halo-color": "rgba(255,255,255,.85)", "text-halo-width": 1.3 };
            map.addLayer({ id: CAD[2], type: "symbol", source: "gs-cad", minzoom: 18.5, filter: ["all", thua, ["!", ["has", "ten"]]], layout: Object.assign({ "text-size": 10, "text-rotate": ["coalesce", ["get", "goc"], 0], "text-rotation-alignment": "map" }, txt), paint: halo });
            map.addLayer({ id: CAD[3], type: "symbol", source: "gs-cad", minzoom: 16, filter: ["all", thua, ["has", "ten"], ["!=", ["get", "ma"], "SIM-PARCEL-001"]], layout: Object.assign({}, txt, { "text-size": 12, "text-font": ["Noto Sans Bold"] }), paint: halo });
            map.on("click", CAD[0], function (e) {
                if (isOwnClick(e)) return;
                const f = C.find(e.lngLat.lng, e.lngLat.lat);
                if (!f || f.properties.ma === "SIM-PARCEL-001") return; // thửa dự án có khung riêng
                openPopup(e.lngLat, C.info(f));
            });
            const b = panel && panel.querySelector('[data-a="cad"]'); if (b) b.style.display = "block";
            applyCad();
        }).catch(function (e) { console.warn("Thửa mô phỏng:", e); });
    }

    function loadParcel() {
        fetch(BASE + "data/parcel.geojson").then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
            if (!g || !g.features || !g.features.length) return;
            map.addSource(SRC_P, { type: "geojson", data: g });
            const before = (map.getStyle().layers.find(function (l) { return l.type === "fill-extrusion"; }) || {}).id;
            map.addLayer({ id: L_PF, type: "fill", source: SRC_P, paint: { "fill-color": "#facc15", "fill-opacity": 0.18 } }, before);
            const sim = g.features.some(function (f) { return f.properties.data_status === "ASSUMED"; }); // thửa giả định: nét đứt màu tím
            if (sim) map.setPaintProperty(L_PF, "fill-color", "#a855f7");
            map.addLayer({ id: L_PL, type: "line", source: SRC_P, paint: Object.assign({ "line-color": sim ? "#a21caf" : "#dc2626", "line-width": 3 }, sim ? { "line-dasharray": [2, 1.2] } : {}) }, before);
            const box = panel && panel.querySelector("[data-gs-parcel]"); if (box) box.textContent = sim ? "Thửa đất: ranh MÔ PHỎNG (nét đứt tím), bấm vào thửa để xem" : "Thửa đất: đã nạp " + g.features.length + " ranh, bấm vào thửa để xem";
            map.on("click", L_PF, function (e) {
                if (isOwnClick(e)) return;
                if (flat && map.queryRenderedFeatures(e.point, { layers: [FLAT_LAYERS[0]] }).length) return;
                X.go({});
            });
            applyCad();
        }).catch(function () { });
    }
    function pickAsset(id) { if (map.getLayer(FLAT_LAYERS[3])) map.setFilter(FLAT_LAYERS[3], ["==", ["get", "asset"], id || ""]); }
    function flyTo() {
        const s = G.getSite();
        map.flyTo({ center: s.anchor, zoom: 17.2, pitch: 60, bearing: -20, duration: 1800 });
    }

    /* ---------- Gắn vào bản đồ ---------- */
    function attach(map3d, maplibre) {
        if (map && map === map3d) return;
        map = map3d; ml = maplibre; injectMobileCss();
        const g = buildGeo();
        map.addSource(SRC, { type: "geojson", data: g.body });
        map.addSource(SRC_GHOST, { type: "geojson", data: g.ghost });
        // ảnh mặt bằng cảnh quan tầng 3 trải phẳng làm nền khu dự án (nền trắng đã làm trong suốt)
        addSatellite();
        const height = { "fill-extrusion-height": ["get", "top"], "fill-extrusion-base": ["get", "base"] };
        map.addLayer({
            id: L_BODY, type: "fill-extrusion", source: SRC,
            paint: Object.assign({
                "fill-extrusion-color": ["case", ["boolean", ["feature-state", "hover"], false], "#fde047", ["get", "color"]],
                "fill-extrusion-opacity": 1,
                "fill-extrusion-vertical-gradient": false
            }, height)
        });
        map.addLayer({
            id: L_GHOST, type: "fill-extrusion", source: SRC_GHOST,
            paint: Object.assign({ "fill-extrusion-color": "#ffffff", "fill-extrusion-opacity": 0.18 }, height)
        });
        deckLayer = makeDeckLayer();
        map.addLayer(deckLayer);
        makePanel(); addFootprints(); loadParcel(); loadCadastre();
        if (DS) DS.ready.then(refresh).catch(function () { });
        // ánh sáng xiên để các mặt tòa có độ tương phản (sáng / tối) rõ hơn
        try { map.setLight({ anchor: "map", position: [1.4, 215, 35], color: "#fff8ee", intensity: 0.38 }); } catch (err) { }
        // ẩn 4 khối nhà Green Skyline có sẵn trên nền OSM để không chồng lên mô hình
        // (cả lớp của trang lẫn lớp "building-3d" có sẵn trong style OpenFreeMap)
        const hide = ["!", ["in", ["id"], ["literal", G.OSM_BUILDING_IDS]]];
        (map.getStyle().layers || []).forEach(function (l) {
            if (l.type !== "fill-extrusion" || l.id.indexOf("gs-") === 0 || l["source-layer"] !== "building") return;
            const old = map.getFilter(l.id);
            map.setFilter(l.id, old ? ["all", old, hide] : hide);
        });

        map.on("mousemove", L_BODY, function (e) {
            const f = hasTowerFeature(e.features);
            if (!f) return;
            const p = f.properties;
            if (p.kind !== "floor" && p.kind !== "unit") { setHover(null); return; }
            setHover(f.id);
            map.getCanvas().style.cursor = "pointer";
            map.getCanvas().title = p.kind === "unit" && !PUB ? p.code : (sel.tower === p.tower ? p.tower + " · tầng " + p.floor : "Tòa " + p.tower + ": bấm để chọn tầng, căn");
        });
        map.on("mouseleave", L_BODY, function () { setHover(null); map.getCanvas().style.cursor = ""; map.getCanvas().title = ""; });
        map.on("click", L_BODY, function (e) {
            const f = hasTowerFeature(e.features);
            if (!f) return;
            const p = f.properties;
            if (p.kind === "unit") X.go({ unit: p.code });
            // lần bấm đầu chọn tòa, khi đã ở trong tòa đó thì bấm tầng nào mở tầng đó
            else if (p.kind === "floor") X.go(sel.tower === p.tower ? { tower: p.tower, floor: p.floor } : { tower: p.tower });
            else if (p.kind === "podium") openPopup(e.lngLat, '<div style="font-size:13px"><b>Green Skyline · Khối đế</b><br>Tầng 1–2: căn hộ, thương mại, nhà trẻ (sàn tầng 3 ở +9,9 m).<br>Tầng 3: sân cảnh quan, hồ bơi, nhà sinh hoạt cộng đồng.<br>2 tầng hầm đỗ xe.</div>');
            else if (p.kind === "bridge") openPopup(e.lngLat, '<div style="font-size:13px"><b>Cầu nối tầng 20</b><br>Nối T3A và T3B (GPXD 1713, trang 4)</div>');
        });
        // vị trí khu đất chỉnh ở tab khác -> cập nhật bản đồ
        X.onChange(applyState);
        if (X.state.open) applyState(X.state, { fly: true });
        window.addEventListener("storage", function (e) {
            if (e.key === "gs3d-site-v2") refresh();
        });
    }
    function setHover(id) {
        if (hoverId !== null) map.setFeatureState({ source: SRC, id: hoverId }, { hover: false });
        hoverId = id;
        if (id !== null) map.setFeatureState({ source: SRC, id: id }, { hover: true });
    }
    // map3d.js gọi hàm này để không mở popup thửa đất khi bấm vào tòa nhà
    function isOwnClick(e) {
        return !!(map && map.getLayer(L_BODY) && map.queryRenderedFeatures(e.point, { layers: [L_BODY] }).length);
    }

    window.GSMap3D = { getMap: function () { return map; }, selectFloor: function (t, f) { X.go({ tower: t, floor: f }); }, selectUnit: function (c) { X.go({ unit: c }); }, isFlat: function () { return flat; }, setFlat: setFlat, attach: attach, isOwnClick: isOwnClick, flyTo: flyTo, refresh: refresh };
})();
