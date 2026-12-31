#!/usr/bin/env python3
"""Genera altezze.js: altezza misurata degli edifici, dal Database Geo-Topografico della Regione Lombardia (CC BY 4.0).

Uso: pip install shapely numpy; python3 tools/build-altezze.py dbgt.gpkg
  dbgt.gpkg sta nello zip https://www.geoportale.regione.lombardia.it/rlregis_download/service/package?dbId=514&cod=15060
Per ogni pianta del gioco prende i volumi al suolo che la coprono (UN_VOL) e ne tiene la mediana pesata
sull'area: l'altezza di un corpo vero, non una media fra torre e garage. Serve una copertura di almeno metà pianta.
Chiave: id OpenStreetMap in comune-data.js, primo vertice in map.js. Valori in decimetri.
"""
import json,math,sqlite3,sys
import numpy as np,shapely
from shapely import wkb
from shapely.geometry import Polygon
from shapely.strtree import STRtree
def utm(lon,lat): # ETRS89 / UTM 32N
    a=6378137;f=1/298.257222101;k=.9996;e2=f*(2-f);ep=e2/(1-e2);p=math.radians(lat);l=math.radians(lon-9)
    N=a/math.sqrt(1-e2*math.sin(p)**2);T=math.tan(p)**2;C=ep*math.cos(p)**2;A=l*math.cos(p)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*p)-(35*e2**3/3072)*math.sin(6*p))
    return 5e5+k*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),k*(M+N*math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))
place=lambda x,z:utm((x-4)/78003+9.363051,45.5203-z/111195) # inversa di P in build-comune.py
poly=lambda p:shapely.make_valid(Polygon([place(*q) for q in p]))
def geom(b): # intestazione GeoPackage, poi WKB
    return shapely.make_valid(shapely.force_2d(wkb.loads(bytes(b[8+{0:0,1:32,2:48,3:48,4:64}[b[3]>>1&7]:]))))
db=sqlite3.connect(f'file:{sys.argv[1]}?mode=ro',uri=True)
vol=[(geom(s),h) for s,h in db.execute("select Shape,UN_VOL_AV from UN_VOL where UN_VOL_POR='01' and UN_VOL_AV>1.5")]
tree=STRtree([g for g,_ in vol])
def height(p):
    g=poly(p);v=sorted((vol[i][1],vol[i][0].intersection(g).area) for i in tree.query(g,'intersects'));s=sum(a for _,a in v)
    if s<.5*g.area:return None
    t=0
    for h,a in v:
        t+=a
        if t>=s/2:return round(h*10)
load=lambda f,k:json.loads(open(f).read().split(k,1)[1].rstrip().rstrip(';'))
num=lambda v:str(int(v)) if v==int(v) else str(v)
core={','.join(map(num,b['p'][0])):height(b['p']) for b in load('map.js','const MAP=')['buildings']}
town={str(i):height([[a/10,b/10] for a,b in zip(p[::2],p[1::2])]) for k,_,i,p in load('comune-data.js','const COMUNE=')['buildings'] if k!=5}
out={**{k:v for k,v in core.items() if v},**{k:v for k,v in town.items() if v}}
open('altezze.js','w').write('// Altezze: Database Geo-Topografico, Regione Lombardia, CC BY 4.0, rilievo 2009 e 2015. Generato da tools/build-altezze.py; decimetri.\nconst ALTEZZE='+json.dumps(out,separators=(',',':'))+''';
// Piani e altezze di piano per arrivare a H metri. Con fl i piani sono già noti: se non tornano con la misura, niente
function storeys(H,fl){
  if(!H)return null;const n=fl||Math.max(1,Math.round((H-3.8)/3.1)+1),k=H/(3.8+(n-1)*3.1);
  return fl&&(k<.8||k>1.25)?null:{fl:n,gh:3.8*k,fh:3.1*k};
}
const heightOf=key=>(ALTEZZE[key]||0)/10;
''')
print('centro',sum(v is not None for v in core.values()),'su',len(core),'resto',sum(v is not None for v in town.values()),'su',len(town))
