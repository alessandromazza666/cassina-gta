#!/usr/bin/env python3
"""Genera livelli-dati.js: uso del suolo dal 1954 al 2024, farmacie e negozi medi, qualità dell'aria.

Uso: python3 tools/build-livelli.py CARTELLA      (servono shapely 2.1 o successiva e pyproj; aria e negozi si scaricano da soli)
  CARTELLA/suolo/{1954,1999,2012,2024}.json  uso e copertura del suolo (DUSAF), Regione Lombardia, CC BY 4.0: interrogazione
      /query?geometry=9.342,45.4935,9.412,45.5310&geometryType=esriGeometryEnvelope&inSR=4326&outSR=32632&outFields=*&f=json dei livelli
      1954  https://www.cartografia.servizirl.it/arcgis1/rest/services/territorio/dusafgai/MapServer/2
      1999  https://www.cartografia.servizirl.it/expo/rest/services/gpt/dusaf1/MapServer/2
      2012  https://www.cartografia.servizirl.it/arcgis1/rest/services/territorio/DUSAF4/MapServer/2
      2024  https://www.cartografia.servizirl.it/arcgis1/rest/services/territorio/dusaf8/MapServer/1

I nomi dei titolari dei negozi sono spesso persone: non escono mai nel file.
"""
import collections,datetime,json,math,os,sys,urllib.parse,urllib.request
from pyproj import Transformer
from shapely import coverage_simplify,transform
from shapely.geometry import LinearRing,Polygon,box
from shapely.ops import unary_union
D=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__))
# coordinate del gioco, in metri: x verso est, z verso sud
game=lambda lon,lat:((lon-9.363051)*78003+4,(45.5203-lat)*111195)
back=Transformer.from_crs(32632,4326,always_xy=True).transform;fwd=Transformer.from_crs(4326,32632,always_xy=True).transform
base=open(HERE+'/../energia/dati.js',encoding='utf8').read();E=json.loads(base[base.index('{'):base.rindex('}')+1])
BOUND=Polygon([(E['bound'][i]/10,E['bound'][i+1]/10) for i in range(0,len(E['bound']),2)]).buffer(0)

# ---- uso del suolo ----
WIN=box(*fwd(9.342,45.4935),*fwd(9.412,45.5310))
def geom(g):
    # anelli Esri: in senso orario i contorni, al contrario i buchi; si ritaglia subito, certe strade sono poligoni enormi
    out,hole=[],[]
    for x in g['rings']:
        if len(x)<4:continue
        q=Polygon(x)
        if not q.envelope.intersects(WIN):continue
        q=(q if q.is_valid else q.buffer(0)).intersection(WIN)
        if not q.is_empty:(hole if LinearRing(x).is_ccw else out).append(q)
    return unary_union(out).difference(unary_union(hole))
# costruito, verde urbano e sport, campi, boschi e siepi, acqua
KIND=lambda c:'v' if c[:2]=='14' else {'1':'c','2':'a','3':'b','5':'w'}[c[0]]
def code(a):
    return str(a.get('COD_TOT') or a.get('CODICE') or a.get('IDENTIFICATIVO') or ''.join((a.get(f'LIV_{i}') or '').strip() for i in range(1,6)))
SUOLO={}
for y in(1954,1999,2012,2024):
    G=collections.defaultdict(list)
    for f in json.load(open(f'{D}/suolo/{y}.json'))['features']:
        g=transform(geom(f['geometry']),lambda x,z:game(*back(x,z)),interleaved=False).buffer(0).intersection(BOUND)
        if g.area>1:G[KIND(code(f['attributes']))].append(g)
    U={k:unary_union(v) for k,v in G.items()};tot=sum(g.area for g in U.values());assert abs(tot/BOUND.area-1)<.002,(y,tot,BOUND.area)
    # semplificati insieme, così fra due aree vicine non si aprono fessure
    parts=[(k,p) for k,g in U.items() for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon']
    S=coverage_simplify([p for _,p in parts],4);P=collections.defaultdict(list)
    for (k,_),s in zip(parts,S):
        for p in getattr(s,'geoms',[s]):
            if p.geom_type=='Polygon' and p.area>150:P[k].append([[round(v) for q in list(r.coords)[:-1] for v in q] for r in(p.exterior,*p.interiors)])
    SUOLO[y]={'ha':{k:round(g.area/1e4,1) for k,g in U.items()},'p':P}

def get(d,**q):
    u=f'https://www.dati.lombardia.it/resource/{d}.json?'+urllib.parse.urlencode({'$'+k:v for k,v in q.items()})
    return json.load(urllib.request.urlopen(u,timeout=60))
# ---- farmacie e medie strutture di vendita ----
# posizione corretta a mano dove l'archivio regionale è fuori posto; 'da' dice con che cosa
OK={'MI1414':(147,645,'OpenStreetMap'),'MI6088':(1954,-482,'OpenStreetMap'),'MI6103':(-20,-50,'OpenStreetMap'),
    '13483':(185,653,'numeri civici ANNCSU'),'201989':(-873,236,'numeri civici ANNCSU'),'13487':(234,-442,'numeri civici ANNCSU'),
    '201987':(-651,222,'OpenStreetMap'),'201988':(-530,211,'metà della via, il civico non è in mappa')}
NAME={'MI1414':'Farmacia Rovelli','MI6088':'Farmacia San Giuseppe',"MI6103":"Farmacia Cassina de' Pecchi",'201987':'Iperal'}
ADDR={'MI1414':'Piazza Europa','MI6088':'Villa Pompea 9','MI6103':'Viale Papa Giovanni XXIII 5','13483':'Piazza Europa 16','201989':'Via Giacomo Puccini 4','13487':'Via Achille Grandi 12',
      '201987':'Via Antonia Frigerio Conte 1','201988':'Via Alda Merini 1'}
F=[r['codice_farmacia'] for r in get('f77v-rpny',where="codice_istat='15060'")];M=get('2si5-tumt',where="istat='15060'")
assert set(F)|{r['id'] for r in M}==set(OK),'archivio cambiato: ricontrollare a mano posizioni e nomi'
point=lambda i:{'n':NAME.get(i,''),'via':ADDR[i],'x':OK[i][0],'z':OK[i][1],'da':OK[i][2]}
FARM=[point(i) for i in F];NEG=[{**point(r['id']),'mq':round(float(r['sup_totale'])),'cibo':round(float(r['sup_alim']))} for r in M]

# ---- aria: medie per anno, centralina di Pioltello Limito ----
now=datetime.date.today();ARIA=collections.defaultdict(dict)
for d in('g2hp-ar79','nicp-bhqi'):
    for s,k,need in((6908,'pm10',300),(5534,'no2',7000)):
        ok=f"idsensore='{s}' and stato='VA' and valore>=0";g='date_extract_y(data)'
        over={r['y']:int(r['n']) for r in get(d,where=ok+' and valore>50',select=g+' as y,count(*) as n',group='y')} if k=='pm10' else {}
        for r in get(d,where=ok,select=g+' as y,count(*) as n,avg(valore) as m',group='y'):
            if int(r['n'])>=need:ARIA[int(r['y'])].update({k:round(float(r['m']),1),**({'oltre':over.get(r['y'],0),'giorni':int(r['n'])} if k=='pm10' else {})})
far=lambda lat,lon:round(math.dist(game(lon,lat),game(9.363051,45.5203))/1000,1)
out={'fatto':now.isoformat(),'ettari':round(BOUND.area/1e4,1),'suolo':SUOLO,'farmacie':FARM,'negozi':NEG,
 'aria':{'nome':'Pioltello Limito','km':far(45.48363242,9.32736196),'anni':dict(sorted(ARIA.items())),'ora':{'no2':5534,'o3':5717}},
 'meteo':{'nome':'Caponago','km':far(45.55743938,9.38509974),'ora':{'t':22590,'pioggia':22589}}}
js='// Uso del suolo: Regione Lombardia, DUSAF, CC BY 4.0. Farmacie, negozi, aria: Regione Lombardia e ARPA. Posizioni: OpenStreetMap (ODbL) e ANNCSU. Generato da tools/build-livelli.py; metri.\nconst DATI_LIVELLI='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(HERE+'/../livelli-dati.js','w',encoding='utf8').write(js)
