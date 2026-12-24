#!/usr/bin/env python3
"""Genera comune-data.js: strade, edifici, verde e alberi dell'intero comune, da OpenStreetMap (ODbL).

Uso: python3 tools/build-comune.py CARTELLA
  CARTELLA/t*.json   risposte di https://api.openstreetmap.org/api/0.6/map.json?bbox=...
  CARTELLA/c.json    confine: nominatim search con polygon_geojson=1 (relazione 45202)
  CARTELLA/game.json quello che il gioco disegna già a mano: {b:[{p,...}],roads:[{p,t}],axis,water}
Unità del gioco: metri, x=est, z=sud.
"""
import glob,json,math,sys
D=sys.argv[1];E={}
for f in sorted(glob.glob(D+'/t*.json')):
    for e in json.load(open(f))['elements']:E[e['type'],e['id']]=e
GAME=json.load(open(D+'/game.json'))
P=lambda lon,lat:((lon-9.363051)*78003+4,(45.5203-lat)*111195)
def pts(w):return [P(E['node',i]['lon'],E['node',i]['lat']) for i in w['nodes'] if ('node',i) in E]
WAYS=[e for e in E.values() if e['type']=='way'];T=lambda e:e.get('tags',{})
BOUND=[P(*q) for q in next(g for g in json.load(open(D+'/c.json')) if g['osm_id']==45202)['geojson']['coordinates'][0]]

def area(p):return sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p)))/2
def mid(p):return sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)
def inside(x,z,p):
    r=False;b=p[-1]
    for a in p:
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:r=not r
        b=a
    return r
def seg(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];l=dx*dx+dz*dz;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l)) if l else 0
    q=(a[0]+dx*t,a[1]+dz*t);return math.hypot(x-q[0],z-q[1]),q
def near(x,z,p):return min((seg(x,z,p[i-1],p[i]) for i in range(1,len(p))),key=lambda v:v[0],default=(1e9,None))
RING=BOUND+BOUND[:1]
def close(x,z,m):return inside(x,z,BOUND) or near(x,z,RING)[0]<m
def box(p):return min(q[0] for q in p),min(q[1] for q in p),max(q[0] for q in p),max(q[1] for q in p)
def overlap(p,q,s=1.):
    a,b=box(p),box(q);x0,z0,x1,z1=max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3]);n=0
    if x1<=x0 or z1<=z0:return 0
    x=x0+s/2
    while x<x1:
        z=z0+s/2
        while z<z1:
            n+=inside(x,z,p) and inside(x,z,q);z+=s
        x+=s
    return n*s*s
def simplify(p,tol):
    if len(p)<3:return p
    i,d=max(((i,seg(*p[i],p[0],p[-1])[0]) for i in range(1,len(p)-1)),key=lambda v:v[1])
    return simplify(p[:i+1],tol)[:-1]+simplify(p[i:],tol) if d>tol else [p[0],p[-1]]
def ring(p,tol=.35):
    p=p[:-1] if p[0]==p[-1] else p
    if len(p)<4:return p
    k=max(range(len(p)),key=lambda i:math.dist(p[0],p[i]));return simplify(p[:k+1],tol)[:-1]+simplify(p[k:]+p[:1],tol)[:-1]
flat=lambda p:[round(v*10) for q in p for v in q]

# ---- strade ----
TYPE={'motorway':1,'trunk':1,'primary':1,'trunk_link':2,'primary_link':2,'secondary':2,'tertiary':2,'tertiary_link':2,'residential':3,
      'unclassified':3,'living_street':3,'service':4,'pedestrian':6,'footway':6,'cycleway':6,'path':7,'track':7}
OLD=GAME['roads'];AXIS=GAME['axis'];names=[];roads=[]
def covered(a,b,t):
    m=((a[0]+b[0])/2,(a[1]+b[1])/2);dx,dz=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dz) or 1
    if t==1 and -458<m[0]<460 and near(*m,AXIS)[0]<24:return True
    lim=7 if t==6 else 5
    for r in OLD:
        if t<6 and r['t']==6:continue
        for i in range(1,len(r['p'])):
            u,v=r['p'][i-1],r['p'][i]
            if seg(*m,u,v)[0]>lim:continue
            L=math.dist(u,v) or 1
            if abs(dx*(v[0]-u[0])+dz*(v[1]-u[1]))/l/L>.85 or l<4:return True
    return False
for w in WAYS:
    t=T(w);k=TYPE.get(t.get('highway'))
    if not k or t.get('area')=='yes' or t.get('footway') in('sidewalk','crossing') or t.get('service')=='parking_aisle' or t.get('indoor'):continue
    p=pts(w);under=t.get('tunnel') in('yes','culvert','building_passage')
    if len(p)<2 or under and k>3:continue
    n=t.get('name','')
    if n and n not in names:names.append(n)
    # spezza dove la strada è già disegnata a mano o esce dalla zona
    run=[p[0]];out=[]
    for a,b in zip(p,p[1:]):
        if covered(a,b,k) or not close((a[0]+b[0])/2,(a[1]+b[1])/2,230):
            if len(run)>1:out.append(run)
            run=[b]
        else:run.append(b)
    if len(run)>1:out.append(run)
    for q in out:
        if sum(math.dist(a,b) for a,b in zip(q,q[1:]))<3:continue
        roads.append([k,names.index(n) if n else -1,q])
# i capi rimasti liberi si agganciano alla strada disegnata a mano
count={}
for r in roads:
    for q in r[2]:count[q]=count.get(q,0)+1
for r in roads:
    if r[0]>4:continue
    for e in(0,-1):
        q=r[2][e]
        if count[q]>1:continue
        d,h=min((near(*q,o['p']) for o in OLD if o['t']<5),key=lambda v:v[0])
        if .05<d<(26 if near(*q,AXIS)[0]<26 else 7):r[2].insert(0,h) if e==0 else r[2].append(h)
# i nodi in comune restano, il resto si semplifica
keep={q for q,c in count.items() if c>1}
def thin(p):
    o=[];s=0
    for i in range(1,len(p)):
        if p[i] in keep or i==len(p)-1:o+=simplify(p[s:i+1],.3)[:-1];s=i
    return o+[p[-1]]
lines=[(k,n,thin(p)) for k,n,p in roads]
W={1:9,2:7,3:6.5,4:4.5,6:2.6,7:2.8}

# ---- edifici ----
USE=[(t.get('landuse'),pts(w)) for w in WAYS for t in[T(w)] if t.get('landuse') in('industrial','commercial','retail','farmyard','greenhouse_horticulture')]
KIND={'industrial':'shed','warehouse':'shed','commercial':'shed','retail':'shed','greenhouse':'shed','farm':'farm','farm_auxiliary':'farm','cowshed':'farm','stable':'farm',
      'barn':'farm','church':'church','chapel':'church','roof':'canopy','carport':'canopy','silo':'silo','storage_tank':'silo'}
CODE=['home','flats','shed','farm','church','canopy','silo','public','hut']
rows=[]
rel={m['ref']:T(r) for r in E.values() if r['type']=='relation' and 'building' in T(r) for m in r['members'] if m['role']=='outer'}
for w in WAYS:
    t=T(w) if 'building' in T(w) else rel.get(w['id'])
    if not t or t.get('building') in('no','collapsed','construction','ruins'):continue
    p=pts(w)
    if len(p)<4 or p[0]!=p[-1]:continue
    p=ring(p);c=mid(p);A=abs(area(p))
    if len(p)<3 or A<7 or not close(*c,220):continue
    if any(math.dist(c,mid(b['p']))<120 and overlap(p,b['p'])>.12*min(A,abs(area(b['p']))) for b in GAME['b']):continue
    b=t['building'];kind=KIND.get(b)
    if not kind:
        use=next((u for u,q in USE if len(q)>3 and inside(*c,q)),None)
        if b in('school','kindergarten','public','hospital','civic','sports_hall'):kind='public'
        elif A<45 or b in('garage','garages','shed','service') and A<140:kind='hut'
        elif use in('industrial','commercial','retail'):kind='shed' if A>200 else 'home'
        elif use:kind='farm'
        elif b=='apartments' or A>230 and b not in('house','detached','residential'):kind='flats'
        else:kind='home'
    try:lev=int(float(t.get('building:levels',0)))
    except ValueError:lev=0
    if not lev:lev={'home':2,'flats':4 if A>420 and b=='apartments' else 3,'public':2,'farm':2}.get(kind,1)
    rows.append([CODE.index(kind),lev,w['id'],flat(p)])

# ---- verde, parcheggi, campi, alberi ----
areas=[];AK={'grass':0,'village_green':0,'park':0,'garden':0,'meadow':0,'recreation_ground':0,'playground':0,'allotments':1,'forest':2,'wood':2,'scrub':2,'cemetery':0,'farmland':3,'pitch':4,'parking':5}
for w in WAYS:
    t=T(w);p=pts(w)
    if len(p)<4 or p[0]!=p[-1]:continue
    k=next((AK[t[g]] for g in('leisure','landuse','natural','amenity') if t.get(g) in AK),None)
    if k is None or k==5 and t.get('parking') in('underground','multi-storey') or not any(close(*q,150) for q in p[::3]):continue
    if any(overlap(p,g['p'] if isinstance(g,dict) else g,4)>.4*abs(area(p)) for g in GAME['green']+GAME['parking']):continue
    p=ring(p,.6)
    if len(p)>2 and abs(area(p))>25:areas.append([k,flat(p)])
trees=[P(e['lon'],e['lat']) for e in E.values() if e['type']=='node' and T(e).get('natural')=='tree']
for w in WAYS:
    if T(w).get('natural')!='tree_row':continue
    p=pts(w);d=0
    for a,b in zip(p,p[1:]):
        l=math.dist(a,b)
        while d<l:trees.append((a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l));d+=9
        d-=l
trees=[q for q in trees if close(*q,60) and all(math.dist(q,o)>4 for o in GAME['trees'])]

# ---- Naviglio: per ogni x, sponda nord e sponda sud ----
canal=[pts(w) for w in WAYS if T(w).get('natural')=='water' and T(w).get('water')=='canal']
axis=[pts(w) for w in WAYS if T(w).get('waterway')=='canal' and T(w).get('name')=='Naviglio Martesana']
def cross(p,x):return [a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]) for a,b in zip(p,p[1:]) if (a[0]>x)!=(b[0]>x)]
water=[]
for x in list(range(-1900,-316,12))+[-316]+[450]+list(range(456,3900,12)):
    q=[z for p in canal for z in cross(p,x+.01)]
    if x==-316:q=[-193.5,-180]
    if x==450:q=[-174.1,-162.1]
    if len(q)<2 or max(q)-min(q)<4:
        m=[z for p in axis for z in cross(p,x+.01)]
        if not m:continue
        q=[m[0]-6,m[0]+6]
    water.append([x,min(q),max(q)])

# ---- ferrovia: asse fra i due binari, oltre il tratto già fatto ----
tr=[pts(w) for w in WAYS if T(w).get('railway')=='subway' and T(w).get('name') and 'service' not in T(w)]
def track(x0,x1,start):
    v=sorted({q for p in tr for q in p if x0<q[0]<x1});o=[start]
    for q in v if start[0]<x1 and x0>=start[0]-1 else v[::-1]:
        zs=[z for p in tr for z in cross(p,q[0]+.01)]
        if len(zs)>1 and abs(q[0]-o[-1][0])>25:o.append((q[0],(min(zs)+max(zs))/2))
    return o
rail=[track(-1700,-350,(-342.5,-78.3)),track(452,2150,(443.5,-340.2))]
places=[[T(e)['name'],*map(round,P(e['lon'],e['lat']))] for e in E.values() if e['type']=='node' and T(e).get('place') in('town','suburb','village','hamlet','neighbourhood','farm') and 'name' in T(e)]

# marciapiede solo dove almeno un terzo della strada ha case vicine
spots=[mid(list(zip(r[3][::2],r[3][1::2]))) for r in rows];spots=[(x/10,z/10) for x,z in spots]+[mid(b['p']) for b in GAME['b']]
cells={}
for x,z in spots:cells.setdefault((int(x//40),int(z//40)),[]).append((x,z))
def built(x,z):
    i,j=int(x//40),int(z//40);return any(math.hypot(x-a,z-b)<38 for u in(-1,0,1) for v in(-1,0,1) for a,b in cells.get((i+u,j+v),()))
def bare(p):
    q=[(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t) for a,b in zip(p,p[1:]) for n in[max(1,int(math.dist(a,b)//15))] for t in[(i+.5)/n for i in range(n)]]
    return sum(built(*c) for c in q)<len(q)/3
roads=[[k+(10 if k<4 and bare(p) else 0),n,flat(p)] for k,n,p in lines]
near_road={}
for k,n,p in lines:
    for a,b in zip(p,p[1:]):
        for i in range(int((min(a[0],b[0])-8)//40),int((max(a[0],b[0])+8)//40)+1):
            for j in range(int((min(a[1],b[1])-8)//40),int((max(a[1],b[1])+8)//40)+1):near_road.setdefault((i,j),[]).append((a,b,k))
def road_at(x,z):return min(((seg(x,z,a,b)[0]-W[k]/2,a,b,k) for a,b,k in near_road.get((int(x//40),int(z//40)),())),key=lambda v:v[0],default=None)
trees=[q for q in trees if not((r:=road_at(*q)) and r[0]<.7)]
crossings=[]
for e in E.values():
    if e['type']!='node' or T(e).get('highway')!='crossing' or T(e).get('crossing')=='unmarked' or T(e).get('crossing:markings')=='no':continue
    q=P(e['lon'],e['lat']);c=[v for v in((seg(*q,a,b)[0],a,b,k) for a,b,k in near_road.get((int(q[0]//40),int(q[1]//40)),()) if k<4)]
    if not c:continue
    d,a,b,k=min(c,key=lambda v:v[0])
    if d<1.5 and math.dist(a,b)>2 and all(math.hypot(q[0]-o[0]/10,q[1]-o[1]/10)>5 for o in crossings):crossings.append([round(q[0]*10),round(q[1]*10),round(math.degrees(math.atan2(b[0]-a[0],b[1]-a[1]))),k])
used=sorted({r[1] for r in roads if r[1]>=0});ix={n:i for i,n in enumerate(used)}
out={'names':[names[i] for i in used],'roads':[[k,ix.get(n,-1),p] for k,n,p in roads],'buildings':rows,'areas':areas,'trees':flat(trees),'crossings':[v for c in crossings for v in c],
     'water':[round(v*10) for q in water for v in q],'rail':[flat(p) for p in rail],'places':places,'bound':flat(simplify(BOUND,1.5))}
s='// Dati © OpenStreetMap contributors, ODbL 1.0. Generato da tools/build-comune.py; coordinate in decimetri.\nconst COMUNE='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open('comune-data.js','w').write(s)
import collections
print(len(s),'byte;',len(roads),'strade',len(rows),'edifici',collections.Counter(CODE[r[0]] for r in rows),len(areas),'aree',len(trees),'alberi',len(crossings),'strisce',sum(r[0]>9 for r in roads),'strade senza marciapiede',len(water),'sezioni',[len(p) for p in rail])
