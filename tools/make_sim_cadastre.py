# -*- coding: utf-8 -*-
"""Sinh data/thua_mo_phong.geojson: bản đồ thửa đất MÔ PHỎNG quanh Green Skyline, KHÔNG phải ranh địa chính.
  - Tim đường, ranh khu bệnh viện, siêu thị, nhà thờ, công viên: OpenStreetMap (ODbL).
  - Thửa ở: chia tự động từng ô phố thành lô nhỏ, bề rộng và chiều sâu ngẫu nhiên có hạt giống cố định.
  - Chỗ nhiều cây trên ảnh vệ tinh: gán CLN (suy đoán). Loại đất của mọi thửa đều là giả định.
Chạy: python tools/make_sim_cadastre.py [thư_mục_tạm]     (cần shapely, numpy, pillow, internet)"""
import io, json, math, os, random, sys, urllib.request
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
from shapely.geometry import LineString, Polygon, Point, box, mapping, shape
from shapely.ops import unary_union, split
from shapely import affinity
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); TMP = sys.argv[1] if len(sys.argv) > 1 else ROOT
random.seed(1713)
W, S_, E, N = 106.7718, 10.8865, 106.7787, 10.8915
LO, LA = 106.775, 10.889; KX, KY = 111320 * math.cos(math.radians(LA)), 110574
xy = lambda c: ((c[0] - LO) * KX, (c[1] - LA) * KY)
ll = lambda x, y, z=None: (x / KX + LO, y / KY + LA)
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-research/1.0"}), timeout=50).read()

def osm():
    f = os.path.join(TMP, "osm.json")
    if os.path.exists(f): return json.load(open(f, encoding="utf-8"))
    r = ET.fromstring(get("https://api.openstreetmap.org/api/0.6/map?bbox=106.7705,10.8850,106.7795,10.8920"))
    P = {n.get("id"): (float(n.get("lon")), float(n.get("lat"))) for n in r.iter("node")}
    return [dict(id=w.get("id"), tags={t.get("k"): t.get("v") for t in w.iter("tag")}, geom=[P[x.get("ref")] for x in w.iter("nd") if x.get("ref") in P]) for w in r.iter("way")]
OSM = osm(); BY = {w["id"]: w for w in OSM}
poly = lambda i: Polygon([xy(c) for c in BY[i]["geom"]]).buffer(0)
area = box(*xy((W, S_)), *xy((E, N)))

# ảnh vệ tinh: chỉ để ước tỉ lệ cây xanh trong từng ô
Z = 18; NZ = 2 ** Z * 256
px = lambda lo, la: ((lo + 180) / 360 * NZ, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * NZ)
f = os.path.join(TMP, "sat.png"); TX, TY = 208820, 123092
if os.path.exists(f): im = Image.open(f)
else:
    im = Image.new("RGB", (1792, 1536))
    for i in range(7):
        for j in range(6): im.paste(Image.open(io.BytesIO(get(f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{Z}/{TY+j}/{TX+i}"))).convert("RGB"), (i * 256, j * 256))
A = np.asarray(im.convert("RGB")).astype(int); VEG = (2 * A[..., 1] - A[..., 0] - A[..., 2] > 8) & (A.max(2) < 120)
def veg(p):
    x0, y0, x1, y1 = p.bounds; n = k = 0
    for x in np.arange(x0 + 1, x1, 3):
        for y in np.arange(y0 + 1, y1, 3):
            if p.contains(Point(x, y)):
                a, b = px(*ll(x, y)); a, b = int(a - TX * 256), int(b - TY * 256)
                if 0 <= a < A.shape[1] and 0 <= b < A.shape[0]: n += 1; k += VEG[b, a]
    return k / n if n else 0

# thửa đặc biệt
project = shape(json.load(open(os.path.join(ROOT, "data", "parcel.geojson"), encoding="utf-8"))["features"][0]["geometry"])
project = Polygon([xy(c) for c in project.exterior.coords])
special = [(project, "ODT", "Green Skyline", "SIM-PARCEL-001"), (poly("1024308083"), "DYT", "Bệnh viện Hoàn Mỹ Thủ Đức", None), (poly("291139319"), "TMD", "Siêu thị GO! Dĩ An", None),
           (poly("291365465"), "DKV", "Công viên", None), (poly("495771665"), "TON", "Nhà thờ Giáo xứ Đông Hòa", None), (poly("1144380314"), "TON", "Chùa Tây Thiên", None),
           (poly("1201585015"), "ODT", "Khu đất dự án đang xây dựng", None)]
# đường
HW = {"primary": 6.5, "tertiary": 5.5, "residential": 2.6}
roads = []
for w in OSM:
    t = w["tags"]; h = t.get("highway")
    if h in HW and len(w["geom"]) > 1:
        roads.append(LineString([xy(c) for c in w["geom"]]).buffer(4.2 if "GS" in (t.get("name") or "") and h == "residential" else HW[h], cap_style="round"))
keep = unary_union([s[0] for s in special[:3]])
road = unary_union(roads).buffer(6).buffer(-6).intersection(area).difference(keep)
used = road; out = []
def add(p, code, name=None, pid=None):
    for q in (p.geoms if hasattr(p, "geoms") else [p]):
        if q.geom_type == "Polygon" and q.area > 20: out.append([q, code, name, pid])
for p, code, name, pid in special:
    q = p.intersection(area).difference(used if name != "Green Skyline" else Polygon()); q = q if q.geom_type == "Polygon" else max(q.geoms, key=lambda g: g.area, default=q)
    add(q, code, name, pid); used = used.union(q)

def obb(p):
    c = list(p.minimum_rotated_rectangle.exterior.coords); a, b = (math.dist(c[0], c[1]), math.dist(c[1], c[2]))
    i = 0 if a >= b else 1; ang = math.degrees(math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0])); return ang, max(a, b), min(a, b)
def halve(p):
    ang, L, _ = obb(p); q = affinity.rotate(p, -ang, origin=(0, 0)); x0, y0, x1, y1 = q.bounds; x = x0 + (x1 - x0) * random.uniform(.44, .56)
    return [affinity.rotate(g, ang, origin=(0, 0)) for g in split(q, LineString([(x, y0 - 5), (x, y1 + 5)])).geoms]
def cells(p, lim, fill):
    if p.area > lim or (p.area > 900 and p.area / p.minimum_rotated_rectangle.area < fill): return [c for h in halve(p) for c in cells(h, lim, fill)]
    return [p]
def lots(p):
    ang, L, H = obb(p); q = affinity.rotate(p, -ang, origin=(0, 0)); x0, y0, x1, y1 = q.bounds; res = []
    n = max(1, round((y1 - y0) / 18)); ys = [y0 - 1] + [y0 + (y1 - y0) * (i + random.uniform(-.08, .08)) / n for i in range(1, n)] + [y1 + 1]
    for a, b in zip(ys, ys[1:]):
        x = x0 - 1
        while x < x1:
            w = random.choice([4, 4.5, 5, 5, 5.5, 6, 7, 8, 10]); w = w if x1 - x - w > 4 else x1 - x + 1
            g = q.intersection(box(x, a, x + w, b)); res += [affinity.rotate(k, ang, origin=(0, 0)) for k in getattr(g, "geoms", [g]) if k.geom_type == "Polygon" and k.area > .5]; x += w
    return res
def merge(ls, mn):  # gộp mẩu nhỏ vào thửa kề có cạnh chung dài nhất
    ls = sorted(ls, key=lambda g: g.area); i = 0
    while i < len(ls):
        if ls[i].area >= mn: break
        g = ls.pop(i); best = max(ls, key=lambda k: g.buffer(.05).intersection(k).area, default=None)
        if best is None or g.buffer(.05).intersection(best).area == 0: continue
        u = best.union(g.buffer(.02))
        if u.geom_type == "Polygon": ls[ls.index(best)] = u; ls.sort(key=lambda k: k.area)
    return ls
# phần thừa sát dự án, siêu thị, công viên và các dải hẹp ven đường: tính là vỉa hè, thuộc DGT
near = unary_union([project, poly("976324703")]).buffer(6).union(unary_union([special[2][0], special[3][0]]).convex_hull.buffer(14))
walk = area.difference(used).intersection(near)
thin = area.difference(used).difference(near); thin = thin.difference(thin.buffer(-3.5).buffer(3.6)); thin = unary_union([g for g in getattr(thin, "geoms", [thin]) if g.area > 60])
road = unary_union([road, walk, thin]).buffer(.6).buffer(-.6)
free = area.difference(used).difference(road)
road = unary_union([road] + [g for g in getattr(free, "geoms", [free]) if g.area < 700]).buffer(.02).difference(unary_union([o[0] for o in out])); used = used.union(road)
grid = Polygon([xy(c) for c in [(106.7690, 10.8931), (106.77435, 10.8885), (106.7762, 10.8900), (106.7722, 10.8940)]])  # khu phố đường GS: luôn là đất ở
rest = area.difference(used).buffer(-.01)
for blk in getattr(rest, "geoms", [rest]):
    if blk.area < 40: continue
    res, cln = [], []
    for c in cells(blk, 2600, .7): (cln if veg(c) > .55 and c.area > 500 and not grid.contains(c.centroid) else res).append(c)
    ls = merge([l for c in res for l in lots(c)], 32)
    for l in ls: add(l, "ODT")
    for c in cln: add(c, "CLN")
out.sort(key=lambda o: (o[3] is None, o[2] is None, -o[0].centroid.y, o[0].centroid.x))
F = []; rnd = lambda g: json.loads(json.dumps(mapping(g)), parse_float=lambda s: round(float(s), 7))
from shapely.ops import transform
geo = lambda g: rnd(transform(lambda x, y, z=None: ll(np.asarray(x), np.asarray(y)), g))
def feat(g, **p): F.append({"type": "Feature", "properties": p, "geometry": geo(g)})
for g in getattr(road, "geoms", [road]): feat(g, lop="giao_thong", ma="DGT", loai_dat="DGT", dien_tich=round(g.area, 1), nguon="Tim đường OpenStreetMap, bề rộng giả định")
for i, (g, code, name, pid) in enumerate(out, 1):
    goc = -obb(g)[0]; goc = (goc + 90) % 180 - 90  # góc chữ theo cạnh dài của thửa, độ, thuận chiều kim đồng hồ
    feat(g.simplify(.02), lop="thua", **({} if name else {"goc": round(goc)}), ma=pid or f"MP-{i:04d}", loai_dat=code, dien_tich=12030.52 if pid else round(g.area, 1), **({"ten": name} if name else {}),
         nguon="Dựng quanh 4 tòa cho đủ diện tích GPXD 1713" if pid else "Ranh khu theo OpenStreetMap" if name else "Chia lô tự động")
for i, n in (("1024308084", "Bệnh viện"), ("291139322", "GO! Dĩ An")): feat(poly(i), lop="nha", ten=n)
seen = {}
for w in sorted(OSM, key=lambda w: -LineString([xy(c) for c in w["geom"]]).length if len(w["geom"]) > 1 else 0):
    n = w["tags"].get("name")
    if w["tags"].get("highway") in HW and n and len(w["geom"]) > 1:
        g = LineString([xy(c) for c in w["geom"]]).intersection(area); g = max(getattr(g, "geoms", [g]), key=lambda k: k.length)
        m = g.interpolate(.5, normalized=True)
        if g.length > 70 and all(m.distance(k) > 220 for k in seen.get(n, [])): seen.setdefault(n, []).append(m); feat(g, lop="ten_duong", ten=n)
json.dump({"type": "FeatureCollection", "ghi_chu": "MÔ PHỎNG – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ. Sinh bởi tools/make_sim_cadastre.py. Đường và ranh khu: © OpenStreetMap contributors (ODbL).", "features": F},
          open(os.path.join(ROOT, "data", "thua_mo_phong.geojson"), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(Counter(o[1] for o in out), "diện tích ODT nhỏ/giữa/lớn:", [round(v) for v in np.percentile([o[0].area for o in out if o[1] == "ODT"], [0, 50, 95])])
T = [o[0] for o in out] + [road]; print("tổng/khung %.4f" % (sum(t.area for t in T) / area.area), "chồng nhau m2: %.1f" % (sum(t.area for t in T) - unary_union(T).area), "hở m2: %.1f" % area.difference(unary_union(T)).area)
