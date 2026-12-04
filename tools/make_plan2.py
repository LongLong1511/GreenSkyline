import json, math, os, sys, itertools
HERE = os.path.dirname(os.path.abspath(__file__))
from shapely.geometry import Polygon
from shapely.ops import unary_union

sp = sys.argv[1]  # thư mục làm việc chứa cad/plan.js.txt và cad/deck_poly.json (đầu ra của extract_units.py, deck_mask.py)
txt = open(sp + '/cad/plan.js.txt', encoding='utf-8').read()
data = json.loads(txt[len('const CAD_PLAN = '):].rstrip().rstrip(';'))

def clean(p):
    out = []
    for q in p:
        if out and math.dist(out[-1], q) < 0.08: continue
        out.append(q)
    if math.dist(out[0], out[-1]) < 0.08: out.pop()
    changed = True
    while changed:
        changed = False
        for i in range(len(out)):
            a, b, c = out[i-1], out[i], out[(i+1) % len(out)]
            cr = (b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0])
            if abs(cr) < 0.02*math.dist(a, c):
                out.pop(i); changed = True; break
    return out

for k, v in data.items():
    v['outline'] = clean(v['outline'])
    for u in v['units']: u['poly'] = clean(u['poly'])

# --- vị trí toà theo mặt bằng cảnh quan tầng 3 (ảnh deck3.png, cùng khung khu đất), neo theo T1 ---
S = 18.53                      # px / m
PX = {'T1': (1349.6, 1564.0), 'T2': (211.3, 1367.3), 'T3A': (524.3, 222.9), 'T3B': (1444.9, 219.1)}
T1pos = data['T1']['pos']
def px2site(px, py): return [round(T1pos[0] + (px - PX['T1'][0]) / S, 2), round(T1pos[1] + (py - PX['T1'][1]) / S, 2)]
for k in data: data[k]['pos'] = px2site(*PX[k])
W, H = 1784, 1988
deck = {'x0': px2site(0, 0)[0], 'z0': px2site(0, 0)[1], 'x1': px2site(W, H)[0], 'z1': px2site(W, H)[1]}
blocks = [  # 2 khối căn hộ thấp trên sân tầng 3 (GPXD: cao 3,5 m và 8,25 m)
    {'id': 'T6', 'rect': px2site(218, 612) + px2site(545, 826), 'y0': 9.9, 'h': 3.5},
    {'id': 'T7', 'rect': px2site(1470, 593) + px2site(1762, 905), 'y0': 10.6, 'h': 8.25},
]
print('pos', {k: v['pos'] for k, v in data.items()}, 'deck', deck)

# --- tầng mái: gộp căn liền kề thành N căn lớn (GPXD: T1 5 căn, T3A/T3B 5 căn) ---
def merge_top(units, n):
    polys = [Polygon(u['poly']).buffer(0) for u in units]
    m = len(units); best = None
    for start in range(m):
        order = [(start + i) % m for i in range(m)]
        for cuts in itertools.combinations(range(1, m), n - 1):
            b = [0, *cuts, m]; groups = [order[b[i]:b[i+1]] for i in range(n)]
            ok = True; areas = []
            for g in groups:
                un = unary_union([polys[i].buffer(0.2) for i in g]).buffer(-0.2)
                if un.geom_type != 'Polygon': ok = False; break
                areas.append(sum(units[i]['gross'] for i in g))
            if not ok: continue
            mean = sum(areas) / n; var = sum((a - mean) ** 2 for a in areas)
            if best is None or var < best[0]: best = (var, groups)
    out = []
    for gi, g in enumerate(best[1]):
        un = unary_union([polys[i].buffer(0.2) for i in g]).buffer(-0.2).simplify(0.05)
        out.append({'no': gi + 1, 'gross': round(sum(units[i]['gross'] for i in g), 1), 'from': [units[i]['no'] for i in g],
                    'poly': clean([[round(x, 2), round(y, 2)] for x, y in list(un.exterior.coords)[:-1]])})
    return out
for k, n in (('T1', 5), ('T3A', 5), ('T3B', 5)):
    data[k]['top'] = merge_top(data[k]['units'], n)
    print(k, [(t['from'], t['gross']) for t in data[k]['top']])

dp = json.load(open(sp + '/cad/deck_poly.json'))
# khối đế tầng 1–2 = vùng sàn tầng 3 (tách từ ảnh cảnh quan; ~7.860 m², GPXD: mật độ khối đế 64,19% ≈ 7.720 m²), lỗ = khoảng thông tầng trên đường nội bộ
extra = {'DECK': deck, 'BLOCKS': blocks, 'PODIUM_POLY': dp}
tpl = open(os.path.join(HERE, 'gs-data.template.js'), encoding='utf-8').read()
js = tpl.replace('/*CAD_PLAN*/', '// Trích từ CAD (scratch: extract_units.py, make_plan2.py)\nconst CAD_PLAN = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
                 + 'const SITE_EXTRA = ' + json.dumps(extra, separators=(',', ':')) + ';')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'gs-data.js')
open(out, 'w', encoding='utf-8').write(js)
