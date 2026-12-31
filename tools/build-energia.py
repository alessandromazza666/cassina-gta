#!/usr/bin/env python3
"""Genera energia/dati.js: classe energetica degli edifici di Cassina, solo in forma aggregata.

Uso: python3 tools/build-energia.py CARTELLA      (servono shapely, pyproj, pyshp)
  CARTELLA/a.json      https://www.dati.lombardia.it/resource/bbky-sde5.json?$where=upper(comune) like 'CASSINA DE%'&$limit=5000
  CARTELLA/civici.csv  righe con ISTAT 015060 (e intestazione) di INDIR_LOMB, archivio nazionale dei numeri civici:
                       https://anncsu.open.agenziaentrate.gov.it/age-inspire/opendata/anncsu/getds.php?INDIR_LOMB
  CARTELLA/t*.json     https://api.openstreetmap.org/api/0.6/map.json?bbox=... su tutto il comune
  CARTELLA/R03_11_WGS84.*  sezioni di censimento 2011, ISTAT (shp, dbf, shx)
  CARTELLA/p*.gml      particelle catastali, https://wfs.cartografia.agenziaentrate.gov.it/inspire/wfs/owfs01.php (CP:CadastralParcel,
                       EPSG:6706, riquadri di circa 1 km: oltre un certo numero di particelle il servizio risponde con un errore)
  CARTELLA/dbgt.gpkg   Database Geo-Topografico della Regione (vedi build-altezze.py)

Un attestato riguarda quasi sempre un appartamento: qui escono solo gruppi di almeno MIN attestati.
Sotto quella soglia nel file resta solo il fatto che i dati sono pochi, mai la classe.
"""
import collections,csv,datetime,glob,json,math,os,re,sqlite3,statistics,sys,unicodedata
import shapefile
from pyproj import Transformer
from shapely import from_wkb,transform
from shapely.geometry import LineString,Point,Polygon,shape
from shapely.ops import polygonize,unary_union
from shapely.strtree import STRtree
D=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__));MIN,DETAIL=3,5
CLASSES=['A4','A3','A2','A1','B','C','D','E','F','G']
utm=Transformer.from_crs(4326,32632,always_xy=True).transform
back=Transformer.from_crs(32632,4326,always_xy=True).transform
def game(x,y):lon,lat=back(x,y);return (lon-9.363051)*78003+4,(45.5203-lat)*111195
flat=lambda pts:[round(v*10) for q in pts for v in game(*q)]

# ---- OpenStreetMap ----
E={}
for f in glob.glob(D+'/t*.json'):
    for e in json.load(open(f))['elements']:e.setdefault('tags',{});E[e['type'],e['id']]=e
src=open(HERE+'/../comune-data.js',encoding='utf8').read()
b=json.loads(re.search(r'"bound":(\[.*?\])',src)[1])
BOUND=Polygon([utm((b[i]/10-4)/78003+9.363051,45.5203-b[i+1]/1111950) for i in range(0,len(b),2)]).buffer(0)
def line(w):return [utm(E['node',i]['lon'],E['node',i]['lat']) for i in w['nodes'] if ('node',i) in E]
def poly(e):
    if e['type']=='way':
        r=line(e);return Polygon(r).buffer(0) if len(r)>3 else None
    parts=[line(E['way',m['ref']]) for m in e['members'] if m['type']=='way' and m['role'] in('outer','') and ('way',m['ref']) in E]
    o=list(polygonize([LineString(p) for p in parts if len(p)>1]));return max(o,key=lambda p:p.area) if o else None
biggest=lambda g:max(g.geoms,key=lambda p:p.area) if hasattr(g,'geoms') else g
B=[]
for e in E.values():
    if 'building' in e['tags'] and e['type']!='node':
        p=poly(e)
        if p and not p.is_empty and BOUND.intersects(p):B.append({'id':e['id'],'t':e['tags'],'p':biggest(p)})

# ---- altezze ----
to32=Transformer.from_crs(7791,32632,always_xy=True).transform
def gpkg(v):return from_wkb(v[8+{0:0,1:32,2:48,3:48,4:64}[(v[3]>>1)&7]:],on_invalid='ignore')
vol=[(transform(gpkg(g),lambda x,y:to32(x,y),interleaved=False).buffer(0),h) for g,h in sqlite3.connect(D+'/dbgt.gpkg').execute('select Shape,UN_VOL_AV from UN_VOL') if h and h>0]
vt=STRtree([v[0] for v in vol])
for b in B:
    a=s=0
    for i in vt.query(b['p']):q=vol[i][0].intersection(b['p']).area;a+=q;s+=q*vol[i][1]
    lv=b['t'].get('building:levels','');b['h']=s/a if a>.35*b['p'].area else float(lv)*3.1+.5 if re.fullmatch(r'[\d.]+',lv) else None
    b['cap']=b['p'].area*max(1,round(b['h']/3.1)) if b['h'] else None

# ---- nomi delle strade ----
STOP=set('VIA VIALE VICOLO PIAZZA PIAZZALE ZZA LARGO STRADA LOCALITA DEL DELL DELLA DELLE DEI DEGLI DI DE DA SC SNC SN CASCIN CASCINA QUARTIER QUARTIERE VILLAGGIO VUA VICINALE PRIVATA'.split())
FIX={'BUONAROTTI':'BUONARROTI','GULIELMO':'GUGLIELMO','GIOACCHINO':'GIOACHINO','NICOLO':'NICCOLO','JHON':'JOHN','KENNDY':'KENNEDY','PETRINI':'PERTINI','TORINA':'TORINO','ENAUDI':'EINAUDI',
     'OERSA':'ORSA','OLMIQ':'OLMI','ETTORRE':'ETTORE','GIOVANNO':'GIOVANNI','XXII':'VENTITREESIMO','XXIII':'VENTITREESIMO','CARDINAL':'CARDINALE','VALOR':'VALORE','XXV':'VENTICINQUE',
     '25':'VENTICINQUE','XX':'VENTI','IV':'QUATTRO','4':'QUATTRO','I':'PRIMO','1':'PRIMO','RADIOAMATORI':'RADIO AMATORI','ON':''}
def words(s):
    s=unicodedata.normalize('NFD',s.upper().replace('`',"'"));s=''.join(c for c in s if not unicodedata.combining(c)).replace('MONTE GRAPPA','MONTEGRAPPA')
    return frozenset(w for v in re.findall(r'[A-Z0-9]+',s) for w in FIX.get(v,v).split() if w not in STOP and len(w)>1)
f=lambda s:float(s.replace(',','.'))
A=list(csv.DictReader(open(D+'/civici.csv',encoding='utf8'),delimiter=';'))
CIV={}
for r in A:r['pt']=Point(utm(f(r['COORD_X_COMUNE']),f(r['COORD_Y_COMUNE'])));CIV.setdefault((r['ODONIMO'],r['CIVICO']),{})[r['ESPONENTE'].upper()]=r
NAMES={r['ODONIMO']:words(r['ODONIMO']) for r in A}
def street(s):
    u=s.upper();t=words(s)
    if 'STATALE' in u or 'PADANA' in u:return 'STRADA STATALE 11'
    c=[o for o,k in NAMES.items() if t and t<=k];c=[o for o in c if NAMES[o]==t] or c
    for w in('VILLA','CASCINA','VICOLO','VIA'):
        if len(c)>1 and re.search(r'\b'+w+r'\b',u):e=[o for o in c if re.search(r'\b'+w+r'\b',o)];c=e if len(e)==1 else c
    return c[0] if len(c)==1 else None
def split(a):
    a=re.sub(r'\s+',' ',re.sub(r"[, ]+20051 .*?\(MI\)",'',a.strip()))
    m=re.match(r'^((?:via )?(?:strada statale|ss|sp|s\.s\.? ?padana superiore,?) ?11[a-z ]*?)\s*(\d.*)?$',a,re.I) or re.match(r'^(via (?:25|1°?|4) (?:aprile|maggio|novembre))\s*(.*)$',a,re.I) or re.match(r'^(\D*?)[\s,.-]*(\d.*)?$',a)
    return m[1],m[2] or ''
number=lambda n:[(m[1],m[2] or '') for m in re.finditer(r'(\d+)\s*(?:[/ -]?\s*([A-Z]{1,3})\b)?',n.upper())]

# ---- dove sta un civico ----
near=BOUND.buffer(150);ways={};osm={}
for e in E.values():
    t=e['tags']
    if e['type']=='way' and 'highway' in t and t.get('name'):
        r=line(e)
        if len(r)>1 and near.intersects(LineString(r)):ways.setdefault(words(t['name']),[]).append(LineString(r))
    if t.get('addr:street') and 'addr:housenumber' in t and e['type']!='relation':
        p=Point(utm(e['lon'],e['lat'])) if e['type']=='node' else poly(e)
        if p and not p.is_empty and near.intersects(p):
            for n in number(t['addr:housenumber']):osm.setdefault((street(t['addr:street']),*n),[]).append(p.representative_point())
ROAD={}
for o,k in NAMES.items():g=[l for t,L in ways.items() if t and (t<=k or k<=t) for l in L];ROAD[o]=unary_union(g) if g else None
# Nell'archivio alcuni civici hanno coordinate di ripiego: lontane dalla strada o tutte nello stesso punto
piled=lambda r:sum(q['pt'].distance(r['pt'])<1.5 and q['CIVICO']!=r['CIVICO'] for q in A)>=3
def places(o,n,x):
    v=CIV.get((o,n),{});out=[];on=lambda p:ROAD[o] is None or ROAD[o].distance(p)<=60
    def add(x):
        if x in v and not piled(v[x]) and on(v[x]['pt']):out.append(v[x]['pt'])
        q=osm.get((o,n,x),[]);out.extend(p for p in q if on(p) or len(q)>2)
    add(x)
    if not out:
        for y in set(v)|{k[2] for k in osm if k[:2]==(o,n)}:add(y)
        if any(p.distance(out[0])>25 for p in out):return []
    return out
SMALL={'garage','garages','shed','roof','carport','greenhouse','hut','service','silo','slurry_tank','collapsed','abandoned','kiosk'}
C=[b for b in B if b['p'].area>=45 and b['t']['building'] not in SMALL];tree=STRtree([b['p'] for b in C])
# Particelle catastali: dicono quali edifici stanno dietro lo stesso cancello
PAR={}
for g in glob.glob(D+'/p*.gml'):
    for m in re.findall(r'<CP:CadastralParcel .*?</CP:CadastralParcel>',open(g,encoding='utf8').read(),re.S):
        k=re.search(r'LOCALID>([^<]+)',m)[1]
        if '.C014' not in k or not k.split('.')[-1].isdigit():continue # strade e acque non hanno un numero
        q=[Polygon([utm(v[i+1],v[i]) for i in range(0,len(v),2)]).buffer(0) for v in ([float(x) for x in r.split()] for r in re.findall(r'<gml:posList[^>]*>([^<]+)',m)) if len(v)>7]
        if q:PAR[k]=max(q,key=lambda p:p.area)
PAR=list(PAR.values());ptree=STRtree(PAR);INSIDE={}
for i,b in enumerate(C):
    for j in ptree.query(b['p']):
        if PAR[j].intersection(b['p']).area>.15*b['p'].area:INSIDE.setdefault(int(j),[]).append(i)
def building(o,p):
    """L'edificio di un civico, solo se geometria e catasto dicono la stessa cosa; altrimenti None."""
    lots=sorted((PAR[j].distance(p),int(j)) for j in ptree.query(p.buffer(15)) if int(j) in INSIDE)
    if not lots or lots[0][0]>15:return None
    if len(lots)>1 and lots[1][0]-lots[0][0]<2 and set(INSIDE[lots[1][1]])!=set(INSIDE[lots[0][1]]):return None
    lot=INSIDE[lots[0][1]];big=max(C[i]['p'].area for i in lot);lot=[i for i in lot if C[i]['p'].area>.25*big]
    if len(lot)!=1:return None # più palazzi dietro lo stesso cancello
    n=sorted((C[i]['p'].distance(p),int(i)) for i in tree.query(p.buffer(45)));n=[q for q in n if q[0]<=45]
    if not n:return None
    ray=None
    if ROAD[o] is not None: # dalla strada, attraverso il civico, il primo edificio che si incontra
        q=ROAD[o].interpolate(ROAD[o].project(p));L=q.distance(p)
        if L>1:
            l=LineString([p,(p.x+(p.x-q.x)/L*45,p.y+(p.y-q.y)/L*45)]);h=[(C[i]['p'].intersection(l).distance(p),i) for _,i in n if C[i]['p'].intersects(l)];ray=min(h)[1] if h else None
    return lot[0] if lot[0] in(n[0][1],ray) else None

# ---- attestati ----
SEZ={}
s=shapefile.Reader(D+'/R03_11_WGS84',encoding='latin1')
for i,r in enumerate(s.iterRecords()):
    if int(r['PRO_COM'])==15060:SEZ[str(int(r['SEZ2011']))]=shape(s.shape(i).__geo_interface__)
R=json.load(open(D+'/a.json'));day=lambda r:datetime.datetime.strptime(r['data_ins'],'%d/%m/%Y');mq=lambda r:float(r['superf_utile_riscaldata'])
why=collections.Counter();addr={};loose=[]
for r in R:
    s,n=split(r['indirizzo']);o=street(s);n=number(n)
    if not o or not n or n[0][0]=='0':r['w']='senza numero civico' if o else 'strada non riconosciuta';loose.append(r)
    else:addr.setdefault((o,*n[0]),[]).append(r)
def latest(rs): # stessa unità rifatta: stessa superficie entro l'1%, piano compatibile, oltre 60 giorni di distanza
    keep=[]
    for r in sorted(rs,key=day,reverse=True):
        if not any(abs(mq(k)-mq(r))<=.01*mq(r) and k['residenziale']==r['residenziale'] and k['intero_edificio']==r['intero_edificio'] and (k.get('piano')==r.get('piano') or not k.get('piano') or not r.get('piano')) and (day(k)-day(r)).days>60 for k in keep):keep.append(r)
    return keep
total=len(R);valid=[];on_b={};on_p={}
for (o,n,x),rs in addr.items():
    rs=latest(rs);valid+=rs;c=places(o,n,x);z=collections.Counter(r['sez_censimento'] for r in rs if r.get('sez_censimento') in SEZ)
    z=SEZ[z.most_common(1)[0][0]] if z else None;w='civico assente o con coordinate sbagliate'
    if c and z:c=[p for p in c if z.distance(p)<=40];w='sezione di censimento diversa'
    if not c:
        for r in rs:r['w']=w
        continue
    bs={building(o,p) for p in c};b=bs.pop() if len(bs)==1 else None
    (on_p if b is None else on_b).setdefault((o,n) if b is None else b,[]).append(((o,n,x),c,rs))
loose=latest(loose);valid+=loose
for b,l in list(on_b.items()): # più superficie certificata di quanta l'edificio possa contenerne: è un complesso
    if C[b]['cap'] and sum(mq(r) for _,_,rs in l for r in rs)>C[b]['cap']*1.1:
        for k,c,rs in on_b.pop(b):on_p.setdefault(k[:2],[]).append((k,c,rs))

rank=lambda r:CLASSES.index(r['classe_energetica'])
LOWER={'DI','DE','DEL','DELLA','DELLE','DEI','DEGLI'}
def title(o):
    o=o.replace('VENTITREESIMO','XXIII').replace('VENTICINQUE','XXV');o=re.sub(r"([AEOU])'(?=$|\s)",lambda m:'ÀÈÒÙ'['AEOU'.index(m[1])],o)
    low=lambda w,i:w if w in('XXIII','XXV') else w.lower() if i and w in LOWER else "'".join(q.capitalize() for q in w.split("'"))
    return ' '.join(low(w,i) for i,w in enumerate(o.split())).replace(" Dell'"," dell'").replace(" D'"," d'")
def summary(l):
    rs=[r for _,_,q in l for r in q];n=len(rs)
    if n<MIN:return None
    names={}
    for k,_,_ in l:names.setdefault(k[0],set()).add((int(k[1]),k[1]+(('/'+k[2]) if k[2] else '')))
    s={'a':'; '.join(title(o)+' '+', '.join(q[1] for q in sorted(v)) for o,v in sorted(names.items())),'n':n,'m':round(statistics.median_high(map(rank,rs)))}
    if n>=DETAIL:s['c']=[sum(rank(r)==i for r in rs) for i in range(10)];s['ep']=round(statistics.median(float(r['ep_gl_nren']) for r in rs));s['y']=[min(day(r).year for r in rs),max(day(r).year for r in rs)]
    return s
idx={id(b):i for i,b in enumerate(B)};shown=few=0;fewb=[];data=[]
for b,l in on_b.items():
    s=summary(l);q=sum(len(rs) for _,_,rs in l)
    if s:s['b']=idx[id(C[b])];data.append(s);shown+=q
    else:fewb.append(idx[id(C[b])]);few+=q
for k,l in on_p.items():
    s=summary(l);q=sum(len(rs) for _,_,rs in l)
    if s:p=l[0][1][0];s['p']=flat([(p.x,p.y)]);data.append(s);shown+=q
    else:few+=q
for r in valid:
    if 'w' in r:why[r['w']]+=1
data.sort(key=lambda s:s['a'])

# ---- sfondo ----
simple=lambda g,t=.35:g.simplify(t)
roads=[];water=[];rail=[];green=[];labels=[]
KIND={'primary':0,'trunk':0,'secondary':0,'tertiary':1,'residential':2,'unclassified':2,'living_street':2,'service':3,'pedestrian':3}
for e in E.values():
    t=e['tags']
    if e['type']=='node':
        if t.get('place') in('village','suburb','hamlet','neighbourhood','town','quarter') and t.get('name'):
            p=Point(utm(e['lon'],e['lat']))
            if BOUND.contains(p):labels.append([t['name'],*flat([(p.x,p.y)])])
        continue
    if e['type']!='way':continue
    k=KIND.get(t.get('highway'));isw=t.get('waterway')=='canal';isr=t.get('railway') in('subway','rail','light_rail') and not t.get('service')
    if k is not None or isw or isr:
        r=line(e)
        if len(r)<2:continue
        g=LineString(r).intersection(BOUND)
        for q in getattr(g,'geoms',[g]):
            if q.geom_type!='LineString' or q.length<2:continue
            c=flat(simple(q).coords)
            if isw:water.append(c)
            elif isr:rail.append(c)
            else:roads.append([k,t.get('name',''),c])
    elif t.get('leisure')=='park' or t.get('landuse') in('grass','recreation_ground','forest') or t.get('natural')=='wood':
        g=poly(e)
        if g and g.area>800 and BOUND.intersects(g):green.append(flat(simple(biggest(g),1).exterior.coords[:-1]))
out={'fatto':datetime.date.today().isoformat(),'min':MIN,'tot':total,'validi':len(valid),'mostrati':shown,'pochi':few,'fuori':dict(why),
 'classi':[sum(rank(r)==i for r in valid) for i in range(10)],'bound':flat(BOUND.exterior.simplify(2).coords[:-1]),
 'edifici':[[round((b['h'] or 0)*10),flat(simple(b['p']).exterior.coords[:-1])] for b in B],'gruppi':data,'pochiEdifici':sorted(fewb),
 'strade':roads,'acqua':water,'binari':rail,'verde':green,'luoghi':labels}
assert shown+few+sum(why.values())==len(valid) and all(s['n']>=MIN for s in data)
os.makedirs(HERE+'/../energia',exist_ok=True)
open(HERE+'/../energia/dati.js','w',encoding='utf8').write('// Attestati: Regione Lombardia, CENED+2, CC0. Mappa © OpenStreetMap contributors, ODbL. Civici: ANNCSU. Altezze: DBGT Regione Lombardia, CC BY 4.0. Generato da tools/build-energia.py; decimetri.\nconst ENERGIA='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print({k:v for k,v in out.items() if not isinstance(v,list)},'classi',out['classi'],'edifici',sum('b' in s for s in data),'civici',sum('p' in s for s in data),'pochi',len(fewb),'altezza ignota',sum(not b['h'] for b in B),'di',len(B))
