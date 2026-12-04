import numpy as np, json, sys
from PIL import Image
from shapely.geometry import box, Polygon, MultiPolygon
from shapely.ops import unary_union
S=18.53; T1PX=(1349.6,1564.0); T1POS=(20.16,30.75)
a=np.asarray(Image.open('pdf/deck3.png').convert('RGB')).astype(int)
solid=(a.min(axis=2)<=238)
# lưới 0,5 m
k=int(round(S*0.5)); H,W=solid.shape; h,w=H//k,W//k
g=solid[:h*k,:w*k].reshape(h,k,w,k).mean(axis=(1,3))>0.08
def dil(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy>r*r: continue
            o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def ero(m,r): return ~dil(~m,r)
c=ero(dil(g,3),3)   # đóng khe < ~3 m
Image.fromarray((c*255).astype('uint8')).resize((w*3,h*3)).save('pdf/deck_mask.png')
boxes=[box(x,y,x+1,y+1) for y,x in zip(*np.nonzero(c))]
u=unary_union(boxes)
def px2site(px,py): return (T1POS[0]+(px-T1PX[0])/S, T1POS[1]+(py-T1PX[1])/S)
from shapely import affinity
u=affinity.affine_transform(u,[k/S,0,0,k/S,T1POS[0]-T1PX[0]/S,T1POS[1]-T1PX[1]/S])
u=u.simplify(0.6)
polys=[p for p in (u.geoms if isinstance(u,MultiPolygon) else [u]) if p.area>50]
out=[]
for p in polys:
    holes=[list(map(lambda q:[round(q[0],2),round(q[1],2)],r.coords[:-1])) for r in p.interiors if Polygon(r).area>60]
    out.append({'outer':[[round(x,2),round(y,2)] for x,y in p.exterior.coords[:-1]],'holes':holes,'area':round(p.area,1)})
    print('poly area',round(p.area,1),'pts',len(p.exterior.coords),'holes',[round(Polygon(r).area) for r in p.interiors if Polygon(r).area>60])
json.dump(out,open('cad/deck_poly.json','w'))
