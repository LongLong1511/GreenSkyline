import sys, json, re
import ezdxf
from shapely.geometry import Polygon, Point
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

doc = ezdxf.readfile(sys.argv[1])
msp = doc.modelspace()
outdir = sys.argv[2]

def pts_of(e):
    return [(float(p[0]), float(p[1])) for p in e.get_points()]

gfa = [Polygon(pts_of(e)) for e in msp.query('LWPOLYLINE[layer=="@GFA"]')]
gfa.sort(key=lambda p: p.centroid.x)
names = ["T1", "T2", "T3A", "T3B"]
nfa = [Polygon(pts_of(e)) for e in msp.query('LWPOLYLINE[layer=="@NFA-tim tuong"]') if len(pts_of(e)) >= 3]
labels = []
for e in msp.query('TEXT MTEXT[layer=="Layer11"]'):
    t = (e.plain_text() if e.dxftype() == "MTEXT" else e.dxf.text).strip()
    labels.append((t, float(e.dxf.insert.x), float(e.dxf.insert.y)))
codes = [l for l in labels if re.match(r"^T\w+\.\d\d\.\d\d$", l[0])]
nums = [l for l in labels if re.match(r"^\d+,\d$", l[0])]
paren = [l for l in labels if re.match(r"^\(\d+[,.]\d\)$", l[0])]

# stairs/lifts (core) per tower: bbox of VS-STAIR entities
stair_pts = []
for e in msp.query('*[layer=="VS-STAIR"]'):
    if e.dxftype() == "LINE":
        stair_pts += [(e.dxf.start.x, e.dxf.start.y), (e.dxf.end.x, e.dxf.end.y)]
    elif e.dxftype() == "LWPOLYLINE":
        stair_pts += pts_of(e)

res = {}
for name, g in zip(names, gfa):
    c = g.centroid
    units = []
    for p in nfa:
        if not g.buffer(0.5).contains(p.centroid):
            continue
        inside = [l for l in codes if p.contains(Point(l[1], l[2]))]
        code = inside[0][0] if inside else None
        gross = None
        n_in = [l for l in nums if p.contains(Point(l[1], l[2]))]
        if n_in:
            gross = float(n_in[0][0].replace(",", "."))
        comps = [float(l[0].strip("()").replace(",", ".")) for l in paren if p.buffer(1.5).contains(Point(l[1], l[2]))]
        units.append({"code": code, "gross": gross, "comps": comps, "area_poly": round(p.area, 1),
                      "poly": [[round(x - c.x, 2), round(-(y - c.y), 2)] for x, y in list(p.exterior.coords)[:-1]]})
    units.sort(key=lambda u: u["code"] or "zz")
    sp = [q for q in stair_pts if g.buffer(1).contains(Point(q))]
    res[name] = {"centroid_cad": [round(c.x, 3), round(c.y, 3)], "area": round(g.area, 1),
                 "outline": [[round(x - c.x, 2), round(-(y - c.y), 2)] for x, y in list(g.exterior.coords)[:-1]],
                 "units": units,
                 "stairs_n": len(sp)}
    # plot
    fig, ax = plt.subplots(figsize=(10, 10), dpi=110)
    xs, ys = g.exterior.xy
    ax.plot(xs, ys, "orange", lw=2)
    for u in units:
        P = Polygon([(x + c.x, -y + c.y) for x, y in u["poly"]])
        ax.fill(*P.exterior.xy, alpha=0.25)
        ax.text(P.centroid.x, P.centroid.y, f'{u["code"]}\n{u["gross"]}', fontsize=8, ha="center")
    for e in msp:
        if e.dxf.layer in ("VS-WALL", "VS-STAIR") and e.dxftype() == "LINE":
            a, b = (e.dxf.start.x, e.dxf.start.y), (e.dxf.end.x, e.dxf.end.y)
            if g.buffer(2).contains(Point(a)):
                ax.plot([a[0], b[0]], [a[1], b[1]], "k" if e.dxf.layer == "VS-WALL" else "g", lw=0.4)
    ax.set_aspect("equal"); ax.set_title(name)
    plt.savefig(f"{outdir}/{name}.png"); plt.close(fig)

json.dump(res, open(f"{outdir}/towers.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for n, r in res.items():
    print(n, r["centroid_cad"], r["area"], len(r["units"]), [(u["code"], u["gross"], u["area_poly"]) for u in r["units"]])
print("unmatched nfa", len(nfa) - sum(len(r["units"]) for r in res.values()))
