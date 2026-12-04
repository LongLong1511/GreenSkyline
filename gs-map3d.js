/* Green Skyline trên bản đồ 3D (MapLibre): dùng được trong LAND/index.php (map3d.js) hoặc trang độc lập map.html
   Được map3d.js nạp tự động sau khi nền 3D tải xong. Cần gs-data.js nạp trước.
   - 4 toà dựng theo từng tầng (fill-extrusion), di chuột sáng tầng, bấm tầng để "mổ" toà và hiện từng căn.
   - Bấm căn: xem thông tin, đổi trạng thái nhanh, mở trình xem 3D chi tiết (greenskyline/index.html) trong khung nổi.
   - Nút điều khiển: bay tới dự án, ghim lại vị trí / xoay khu đất cho khớp nền bản đồ. */
(function () {
    "use strict";
    const G = window.GSData;
    const BASE = window.GS_BASE != null ? window.GS_BASE : "greenskyline/"; // thư mục chứa index.html (trình xem) tính từ trang bản đồ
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
    function count(list) {
        const c = { avail: 0, hold: 0, sold: 0 };
        list.forEach(function (u) { c[u.status]++; });
        return c;
    }
    function reloadData() {
        G.UNITS.length = 0; G.BYFLOOR.clear(); G.BYCODE.clear(); G.buildData();
    }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

    /* ---------- Dựng GeoJSON ---------- */
    function feature(id, ring, base, top, color, props) {
        return {
            type: "Feature", id: id,
            geometry: { type: "Polygon", coordinates: [ring] },
            properties: Object.assign({ base: base, top: top, color: color }, props)
        };
    }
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
            const cut = sel.tower === t.id ? sel.floor : null;
            const y3 = G.floorY(3, t), baseO = G.offsetPoly(O, 0.15);
            body.push(feature(id++, G.polyRing(t, baseO, site), 0, y3, "#ece6da", { kind: "podium", tower: t.id })); // tầng 1–2 của toà: cùng mặt đứng shophouse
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
            const cut = sel.tower === t.id ? sel.floor : null;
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
        const a = towerById("T3A"), b = towerById("T3B");
        const ext = function (t, ux, uz) { const c = Math.cos(t.rot), s = Math.sin(t.rot); let m = 0; t.outline.forEach(function (p) { m = Math.max(m, (p[0] * c + p[1] * s) * ux + (-p[0] * s + p[1] * c) * uz); }); return m; };
        const ddx = b.pos[0] - a.pos[0], ddz = b.pos[1] - a.pos[1], D = Math.hypot(ddx, ddz), ux = ddx / D, uz = ddz / D;
        const s0 = ext(a, ux, uz) - 0.5, s1 = D - ext(b, -ux, -uz) + 0.5, y20 = G.floorY(20, a);
        const bp = [[s0, -4.5], [s1, -4.5], [s1, 4.5], [s0, 4.5]].map(function (q) { return [a.pos[0] + ux * q[0] - uz * q[1], a.pos[1] + uz * q[0] + ux * q[1]]; });
        body.push(feature(id++, G.polyRing(null, bp, site), y20, y20 + G.floorH(20, a), "#8fd0c2", { kind: "bridge" }));

        // tầng đang chọn: sàn + hành lang/lõi + từng căn (ranh căn theo CAD)
        if (sel.tower && sel.floor) {
            const t = towerById(sel.tower), f = sel.floor, y = G.floorY(f, t), h = G.floorH(f, t);
            body.push(feature(id++, G.polyRing(t, G.offsetPoly(t.outline, 0.5), site), y, y + 0.3, "#e3e7e5", { kind: "slab", tower: t.id, floor: f }));
            body.push(feature(id++, G.polyRing(t, t.outline, site), y + 0.3, y + 0.45, "#9aa5a2", { kind: "core", tower: t.id, floor: f }));
            (G.BYFLOOR.get(t.id + "|" + f) || []).forEach(function (u) {
                body.push(feature(id++, G.polyRing(t, G.offsetPoly(u.poly, -0.15), site),
                    y + 0.3, y + h - 0.4, u.code === sel.unit ? "#0ea5e9" : G.STATUS[u.status].color, { kind: "unit", code: u.code, tower: t.id, floor: f }));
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
            const att = document.createElement("div");
            att.id = "gs-sat-attr"; att.textContent = "© Esri, Maxar, Earthstar Geographics";
            att.style.cssText = "position:absolute;right:8px;bottom:26px;font:9.5px Segoe UI,Arial;color:rgba(0,0,0,.55);z-index:2;pointer-events:none";
            map.getContainer().appendChild(att);
        });
    }
    /* Lớp WebGL vẽ ảnh mặt bằng cảnh quan tầng 3 thành mặt phẳng ở cao độ sàn tầng 3, có kiểm tra độ sâu với các toà */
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
        hoverId = null;
    }

    /* ---------- Popup ---------- */
    function openPopup(lngLat, html) {
        if (popup) popup.remove();
        popup = new ml.Popup({ className: "gd-popup", maxWidth: "320px" }).setLngLat(lngLat).setHTML(html).addTo(map);
        const el = popup.getElement();
        el.querySelectorAll("[data-gs-open]").forEach(function (b) {
            b.addEventListener("click", function () { openViewer(b.getAttribute("data-gs-open")); });
        });
        el.querySelectorAll("[data-gs-floor]").forEach(function (b) {
            b.addEventListener("click", function () {
                const p = b.getAttribute("data-gs-floor").split("|");
                selectFloor(p[0], +p[1], lngLat);
            });
        });
        const st = el.querySelector("[data-gs-status]");
        if (st) st.addEventListener("change", function () {
            const u = G.BYCODE.get(st.getAttribute("data-gs-status"));
            u.status = st.value; G.saveUnit(u); refresh();
            openPopup(lngLat, unitHtml(u));
        });
        const clr = el.querySelector("[data-gs-clear]");
        if (clr) clr.addEventListener("click", clearSelection);
    }
    const btn = 'style="margin-top:8px;margin-right:6px;padding:5px 10px;border-radius:6px;border:1px solid #0f766e;background:#0f766e;color:#fff;cursor:pointer;font-size:12px"';
    const btn2 = 'style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #cbd5d1;background:#fff;color:#1d2a27;cursor:pointer;font-size:12px"';
    function floorHtml(t, f) {
        const list = G.BYFLOOR.get(t.id + "|" + f) || [];
        const c = count(list);
        const cells = list.map(function (u) {
            return '<span title="' + u.code + " · " + u.type + " · " + G.STATUS[u.status].label + '" style="display:inline-block;width:18px;height:12px;margin:1px;border-radius:2px;background:' + G.STATUS[u.status].color + '"></span>';
        }).join("");
        return '<div style="font-size:13px"><b style="font-size:15px">Green Skyline · ' + t.id + " · Tầng " + f + "</b>" +
            '<div style="margin:6px 0">' + cells + "</div>" +
            "Còn trống <b>" + c.avail + "</b> · Giữ chỗ <b>" + c.hold + "</b> · Đã bán <b>" + c.sold + "</b> / " + list.length + " căn" +
            "<div><button " + btn + ' data-gs-open="' + t.id + "-" + f + '">Xem 3D chi tiết tầng</button>' +
            "<button " + btn2 + " data-gs-clear>Bỏ chọn</button></div></div>";
    }
    function unitHtml(u) {
        const opts = Object.keys(G.STATUS).map(function (k) {
            return '<option value="' + k + '"' + (k === u.status ? " selected" : "") + ">" + G.STATUS[k].label + "</option>";
        }).join("");
        return '<div style="font-size:13px;line-height:1.55"><b style="font-size:15px">' + u.code + "</b> " +
            '<span style="background:' + G.STATUS[u.status].color + ';color:#fff;border-radius:9px;padding:1px 7px;font-size:11px">' + G.STATUS[u.status].label + "</span><br>" +
            "Loại: <b>" + u.type + "</b>" + (u.corner ? " · căn góc" : "") + "<br>" +
            "DT tim tường: " + u.gross.toLocaleString("vi-VN") + " m² · thông thủy ~" + u.net.toLocaleString("vi-VN") + " m²<br>" +
            "Hướng: " + u.huong + "<br>Giá tham khảo: ~" + u.price.toLocaleString("vi-VN") + " tỷ" +
            (u.owner ? "<br>Khách: " + esc(u.owner) : "") +
            '<div style="margin-top:6px">Trạng thái: <select data-gs-status="' + u.code + '" style="font-size:12px;padding:2px 4px">' + opts + "</select></div>" +
            "<div><button " + btn + ' data-gs-open="' + u.code + '">Mở chi tiết</button>' +
            "<button " + btn2 + ' data-gs-floor="' + u.tower + "|" + u.floor + '">Cả tầng ' + u.floor + "</button></div></div>";
    }

    /* ---------- Chọn tầng / căn ---------- */
    function selectFloor(towerId, f, lngLat) {
        const t = towerById(towerId);
        if (G.floorKind(t, f) !== "res") {
            const k = G.floorKind(t, f);
            openPopup(lngLat, '<div style="font-size:13px"><b>' + t.id + " · Tầng " + f + "</b><br>" +
                (k === "amenity" ? "Tầng tiện ích: hồ bơi, gym, spa" : "Sky Garden, cầu nối T3A–T3B, khu lánh nạn") + "</div>");
            return;
        }
        sel.tower = towerId; sel.floor = f; sel.unit = null;
        if (popup) { popup.remove(); popup = null; }
        refresh(); showPlan(); updatePanel();
    }
    function selectUnit(code) {
        const u = G.BYCODE.get(code); if (!u) return;
        sel.tower = u.tower; sel.floor = u.floor; sel.unit = code;
        if (popup) { popup.remove(); popup = null; }
        refresh(); showPlan(); updatePanel();
    }
    function clearSelection() {
        sel.tower = null; sel.floor = null; sel.unit = null;
        if (popup) { popup.remove(); popup = null; }
        refresh(); showPlan(); updatePanel();
    }
    function stepFloor(dir) {
        const t = towerById(sel.tower);
        for (let f = sel.floor + dir; f >= 3 && f <= t.floors; f += dir) {
            if (G.floorKind(t, f) === "res") { selectFloor(t.id, f); return; }
        }
    }

    /* ---------- Khung mặt bằng tầng ---------- */
    function showPlan() {
        let el = document.getElementById("gs-plan");
        if (!sel.floor) { if (el) el.style.display = "none"; return; }
        if (!el) {
            el = document.createElement("div");
            el.id = "gs-plan";
            el.style.cssText = "position:absolute;right:10px;top:110px;width:min(480px,calc(100% - 20px));max-height:calc(100% - 130px);overflow:auto;background:#fff;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.2);z-index:5;font:13px 'Segoe UI',Arial,sans-serif;color:#1d2a27";
            map.getContainer().appendChild(el);
            ["mousedown", "wheel", "touchstart", "dblclick"].forEach(function (ev) { el.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        }
        const t = towerById(sel.tower), f = sel.floor, list = G.BYFLOOR.get(t.id + "|" + f) || [], c = count(list);
        const nav = 'style="border:1px solid #cbd5d1;background:#fff;border-radius:6px;width:28px;height:28px;cursor:pointer;font-size:13px"';
        const u = sel.unit && G.BYCODE.get(sel.unit);
        el.style.display = "block";
        el.innerHTML =
            '<div style="display:flex;align-items:center;gap:6px;padding:10px 12px;border-bottom:1px solid #e2e8e5">' +
            '<div style="flex:1"><b style="font-size:15px">Mặt bằng ' + t.id + " · Tầng " + f + "</b>" +
            '<div style="font-size:12px;color:#6b7a76">' + list.length + " căn · còn trống <b style=\"color:#16a34a\">" + c.avail + "</b> · giữ chỗ <b style=\"color:#d97706\">" + c.hold + "</b> · đã bán <b style=\"color:#dc2626\">" + c.sold + "</b></div></div>" +
            "<button " + nav + ' data-a="up" title="Tầng trên">▲</button><button ' + nav + ' data-a="down" title="Tầng dưới">▼</button>' +
            "<button " + nav + ' data-a="close" title="Đóng">×</button></div>' +
            '<div style="padding:8px 10px 2px">' + G.floorPlanSVG(t.id, f, { width: 460, maxHeight: 400, selected: sel.unit }) + "</div>" +
            '<div style="display:flex;gap:12px;padding:0 12px 8px;font-size:12px;color:#55615e">' +
            Object.keys(G.STATUS).map(function (k) { return '<span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:' + G.STATUS[k].color + '"></span> ' + G.STATUS[k].label + "</span>"; }).join("") +
            '<span style="margin-left:auto">Bấm vào căn để xem</span></div>' +
            '<div style="border-top:1px solid #e2e8e5;padding:10px 12px">' +
            (u ? unitHtml(u) : "<button " + btn + ' data-gs-open="' + t.id + "-" + f + '">Xem 3D chi tiết tầng</button>') + "</div>";
        el.querySelectorAll(".gs-unit").forEach(function (g) {
            g.addEventListener("click", function () { selectUnit(g.getAttribute("data-code")); });
        });
        el.querySelector('[data-a="up"]').onclick = function () { stepFloor(1); };
        el.querySelector('[data-a="down"]').onclick = function () { stepFloor(-1); };
        el.querySelector('[data-a="close"]').onclick = clearSelection;
        bindActions(el, showPlan);
    }
    function bindActions(el, after) {
        el.querySelectorAll("[data-gs-open]").forEach(function (b) {
            b.addEventListener("click", function () { openViewer(b.getAttribute("data-gs-open")); });
        });
        el.querySelectorAll("[data-gs-floor]").forEach(function (b) {
            b.addEventListener("click", function () { const p = b.getAttribute("data-gs-floor").split("|"); selectFloor(p[0], +p[1]); });
        });
        const st = el.querySelector("[data-gs-status]");
        if (st) st.addEventListener("change", function () {
            const u = G.BYCODE.get(st.getAttribute("data-gs-status"));
            u.status = st.value; G.saveUnit(u); refresh(); after();
        });
    }

    /* ---------- Giao diện điện thoại ---------- */
    function injectMobileCss() {
        if (document.getElementById("gs-mobile-css")) return;
        const st = document.createElement("style");
        st.id = "gs-mobile-css";
        st.textContent = "@media (max-width:640px){" +
            "#gs-plan{left:8px!important;right:8px!important;top:auto!important;bottom:8px!important;width:auto!important;max-height:55%!important;border-radius:14px!important}" +
            ".gs-ovbox{width:100vw!important;height:100%!important;border-radius:0!important}" +
            ".gs-panel{min-width:0!important}.gs-panel button{padding:8px 10px!important;font-size:13px!important}" +
            "#gs-sat-attr{bottom:30px!important;font-size:8.5px!important}" +
            ".gd-popup .maplibregl-popup-content{max-width:calc(100vw - 40px)}}";
        document.head.appendChild(st);
    }

    /* ---------- Khung xem chi tiết (iframe) ---------- */
    function openViewer(hash) {
        let ov = document.getElementById("gs-viewer-overlay");
        if (!ov) {
            ov = document.createElement("div");
            ov.id = "gs-viewer-overlay";
            ov.style.cssText = "position:fixed;inset:0;background:rgba(15,23,21,.55);z-index:10000;display:flex;align-items:center;justify-content:center";
            ov.innerHTML = '<div class="gs-ovbox" style="position:relative;width:min(1400px,96vw);height:92vh;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)">' +
                '<button id="gs-viewer-close" title="Đóng" style="position:absolute;right:10px;top:8px;z-index:2;width:34px;height:34px;border-radius:50%;border:none;background:#1d2a27;color:#fff;font-size:20px;cursor:pointer">×</button>' +
                '<iframe id="gs-viewer-frame" style="width:100%;height:100%;border:0"></iframe></div>';
            document.body.appendChild(ov);
            ov.addEventListener("click", function (e) { if (e.target === ov) closeViewer(); });
            document.getElementById("gs-viewer-close").onclick = closeViewer;
        }
        document.getElementById("gs-viewer-frame").src = BASE + "index.html#" + encodeURIComponent(hash);
        ov.style.display = "flex";
    }
    function closeViewer() {
        const ov = document.getElementById("gs-viewer-overlay");
        if (ov) ov.style.display = "none";
        reloadData(); refresh(); showPlan();
    }

    /* ---------- Bảng điều khiển trên bản đồ 3D ---------- */
    function updatePanel() {
        if (!panel) return;
        const info = panel.querySelector("[data-gs-sel]");
        info.textContent = sel.floor ? sel.tower + " · tầng " + sel.floor : "";
        info.style.display = sel.floor ? "block" : "none";
    }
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
                    "<button " + b + ' data-a="viewer">Mở trình xem chi tiết</button>' +
                    "<button " + b + ' data-a="clear">Bỏ chọn tầng</button>' +
                    '<div data-gs-sel style="display:none;padding:2px 8px;color:#6b7a76"></div>' +
                    '<details style="padding:2px 8px"><summary style="cursor:pointer;color:#6b7a76">Chỉnh vị trí</summary>' +
                    "<button " + b + ' data-a="pin" title="Đặt tâm khu đất vào tâm bản đồ hiện tại">Ghim tại tâm bản đồ</button>' +
                    '<div style="display:flex;gap:4px">' +
                    "<button " + b + ' data-a="rotL">⟲ 5°</button><button ' + b + ' data-a="rotR">⟳ 5°</button></div>' +
                    "<button " + b + ' data-a="resetSite">Về vị trí mặc định</button></details>';
                panel.addEventListener("click", function (e) {
                    const a = e.target.getAttribute && e.target.getAttribute("data-a");
                    if (!a) return;
                    const s = G.getSite();
                    if (a === "fly") flyTo();
                    else if (a === "viewer") openViewer(sel.floor ? sel.tower + "-" + sel.floor : "");
                    else if (a === "clear") clearSelection();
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
        makePanel();
        // ánh sáng xiên để các mặt toà có độ tương phản (sáng / tối) rõ hơn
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
            map.getCanvas().title = p.kind === "unit" ? p.code : p.tower + " · tầng " + p.floor;
        });
        map.on("mouseleave", L_BODY, function () { setHover(null); map.getCanvas().style.cursor = ""; map.getCanvas().title = ""; });
        map.on("click", L_BODY, function (e) {
            const f = hasTowerFeature(e.features);
            if (!f) return;
            const p = f.properties;
            if (p.kind === "unit") selectUnit(p.code);
            else if (p.kind === "floor") selectFloor(p.tower, p.floor, e.lngLat);
            else if (p.kind === "podium") openPopup(e.lngLat, '<div style="font-size:13px"><b>Green Skyline · Khối đế</b><br>Tầng 1–2: thương mại, shophouse, nhà trẻ (sàn tầng 3 ở +9,9 m).<br>Tầng 3: sân cảnh quan, hồ bơi, nhà sinh hoạt cộng đồng.<br>2 tầng hầm đỗ xe.</div>');
            else if (p.kind === "bridge") openPopup(e.lngLat, '<div style="font-size:13px"><b>Cầu nối tầng 20</b><br>Sky Garden nối T3A – T3B</div>');
        });
        // trạng thái sửa trong trình xem riêng (tab khác) -> cập nhật bản đồ
        window.addEventListener("storage", function (e) {
            if (e.key === "gs3d-overrides" || e.key === "gs3d-site-v2") { reloadData(); refresh(); showPlan(); }
        });
    }
    function setHover(id) {
        if (hoverId !== null) map.setFeatureState({ source: SRC, id: hoverId }, { hover: false });
        hoverId = id;
        if (id !== null) map.setFeatureState({ source: SRC, id: id }, { hover: true });
    }
    // map3d.js gọi hàm này để không mở popup thửa đất khi bấm vào toà nhà
    function isOwnClick(e) {
        return !!(map && map.getLayer(L_BODY) && map.queryRenderedFeatures(e.point, { layers: [L_BODY] }).length);
    }

    window.GSMap3D = { getMap: function () { return map; }, selectFloor: selectFloor, selectUnit: selectUnit, attach: attach, isOwnClick: isOwnClick, flyTo: flyTo, openViewer: openViewer, refresh: refresh };
})();
