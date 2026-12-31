#!/usr/bin/env python3
"""Genera strati/dati.js: abitanti, riscaldamento e alluvioni di Cassina. Solo dati per zona, mai per indirizzo.

Uso: python3 tools/build-strati.py CARTELLA      (servono shapely, pyproj, pyshp, openpyxl)
  CARTELLA/R03_21_WGS84.*  sezioni di censimento 2021, Istat (shp, dbf, shx):
                           https://www.istat.it/storage/cartografia/basi_territoriali/2021/R03_21.zip
  CARTELLA/R03_indicatori_2021_sezioni.xlsx  censimento permanente 2021 per sezione:
                           https://esploradati.istat.it/databrowser/DWL/PERMPOP/SUBCOM/Dati_regionali_2021.zip
  CARTELLA/c.json          impianti termici, catasto CURIT di Regione Lombardia (dati.lombardia.it), righe di Cassina
  CARTELLA/civici.csv      come in build-energia.py
  CARTELLA/t*.json, p*.gml  come in build-energia.py
  CARTELLA/itn008_p{1,2,3}_rp_vigente.json  aree allagabili del reticolo principale, piano alluvioni (PGRA) vigente,
                           Autorità di bacino distrettuale del fiume Po, servizio WFS, GeoJSON in EPSG:4326

Gli edifici e lo sfondo sono quelli di energia/dati.js: dopo averlo rifatto va rifatto anche questo.
Un impianto sta quasi sempre in una casa sola: escono solo i conti delle zone con almeno MIN impianti.
"""
import collections,csv,datetime,glob,json,os,re,sys
import openpyxl,shapefile
from pyproj import Transformer
from shapely import transform
from shapely.geometry import LineString,Point,Polygon,shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from strade import number,street,words
D=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__));MIN=10;OLD=15
# tutto nelle coordinate del gioco, in metri: x verso est, z verso sud
def game(lon,lat):return (lon-9.363051)*78003+4,(45.5203-lat)*111195
back=Transformer.from_crs(32632,4326,always_xy=True).transform
place=lambda g,f=lambda x,y:(x,y):transform(g,lambda x,y:game(*f(x,y)),interleaved=False).buffer(0)
flat=lambda r:[round(v*10) for q in list(r.coords)[:-1] for v in q]
def shapes(g,t):
    """Poligoni come liste di anelli, il primo è il contorno e gli altri i buchi."""
    g=g.simplify(t).buffer(0);return [[flat(r) for r in(p.exterior,*p.interiors)] for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>25]

base=open(HERE+'/../energia/dati.js',encoding='utf8').read();E=json.loads(base[base.index('{'):base.rindex('}')+1])
pairs=lambda a:[(a[i]/10,a[i+1]/10) for i in range(0,len(a),2)]
BOUND=Polygon(pairs(E['bound'])).buffer(0);B=[Polygon(pairs(f)).buffer(0) for _,f in E['edifici']]

# ---- abitanti ----
wb=openpyxl.load_workbook(D+'/R03_indicatori_2021_sezioni.xlsx',read_only=True);rows=wb.worksheets[0].iter_rows(values_only=True)
head=next(rows);I={}
for r in rows:
    if str(r[head.index('PROCOM')])=='15060':r=dict(zip(head,r));I[str(r['SEZ21_ID'])]=r
s=shapefile.Reader(D+'/R03_21_WGS84',encoding='latin1');SEZ=[]
for i,r in enumerate(s.iterRecords(fields=['PRO_COM','SEZ21_ID'])):
    if int(r['PRO_COM'])==15060:SEZ.append((str(int(r['SEZ21_ID'])),place(shape(s.shape(i).__geo_interface__),back)))
sum_=lambda r,a,b:sum(r[f'P{k}'] or 0 for k in range(a,b+1))
Z=[]
for k,g in SEZ:
    r=I.pop(k,None);z={'k':k,'g':g,'ha':g.area/1e4,'ab':0,'fam':0,'gio':0,'anz':0}
    if r:
        assert sum_(r,14,29)==(r['P1'] or 0),k
        z.update(ab=r['P1'] or 0,fam=r['PF1'] or 0,gio=sum_(r,14,16),anz=sum_(r,27,29)) # P14-P16 fino a 14 anni, P27-P29 dai 65
    Z.append(z)
assert not I,I.keys() # nessuna sezione con abitanti senza il suo contorno

# ---- dove sta un civico: punti dell'archivio nazionale e di OpenStreetMap ----
f=lambda s:float(s.replace(',','.'))
A=[r for r in csv.DictReader(open(D+'/civici.csv',encoding='utf8'),delimiter=';') if r['CODICE_ISTAT']=='015060'];NAMES={r['ODONIMO']:words(r['ODONIMO']) for r in A}
ROAD={o:unary_union(g) if (g:=[LineString(pairs(c)) for _,n,c in E['strade'] if n and (w:=words(n)) and (w<=k or k<=w)]) else None for o,k in NAMES.items()}
CIV={};spot=collections.defaultdict(set)
for r in A:r['pt']=Point(game(f(r['COORD_X_COMUNE']),f(r['COORD_Y_COMUNE'])));spot[round(r['pt'].x),round(r['pt'].y)].add(r['CIVICO'])
def add(o,n,p):
    if ROAD[o] is None or ROAD[o].distance(p)<=60:CIV.setdefault(o,{}).setdefault(n,[]).append(p)
for r in A:
    # alcuni civici hanno coordinate di ripiego, tutte nello stesso punto
    if len(spot[round(r['pt'].x),round(r['pt'].y)])<4:add(r['ODONIMO'],r['CIVICO'],r['pt'])
done=set()
for p in sorted(glob.glob(D+'/t*.json')):
    e_=json.load(open(p))['elements'];N={e['id']:game(e['lon'],e['lat']) for e in e_ if e['type']=='node'}
    for e in e_:
        t=e.get('tags',{});k=e['type'],e['id']
        if 'addr:housenumber' not in t or not t.get('addr:street') or e['type']=='relation' or k in done:continue
        done.add(k);q=[N[e['id']]] if e['type']=='node' else [N[i] for i in e['nodes'] if i in N]
        o=street(t['addr:street'],NAMES);c=Point(sum(a for a,_ in q)/len(q),sum(b for _,b in q)/len(q))
        if o and BOUND.buffer(50).contains(c):
            for n,_ in number(t['addr:housenumber']):add(o,n,c)
HOUSE=[b for b in B if b.area>=45];TREE=STRtree(HOUSE)
def zone(p):
    # il punto di un civico sta spesso in mezzo alla strada, che è il confine fra due zone: vale l'edificio più vicino
    b=HOUSE[TREE.nearest(p)];p=b.representative_point() if b.distance(p)<40 else p
    d=min((z['g'].distance(p),i) for i,z in enumerate(Z));return d[1] if d[0]<30 else None
SEEN={o:{n:{zone(p) for p in ps} for n,ps in v.items()} for o,v in CIV.items()}
PAR={} # particelle catastali: (foglio, particella) -> zona
for p in sorted(glob.glob(D+'/p*.gml')):
    for m in re.findall(r'<CP:CadastralParcel .*?</CP:CadastralParcel>',open(p,encoding='utf8').read(),re.S):
        k=re.search(r'LOCALID>IT\.AGE\.PLA\.C014_(\d{4})..\.(\d+)\s*<',m)
        if not k or (k:=(int(k[1]),int(k[2]))) in PAR:continue
        q=[Polygon([game(v[i+1],v[i]) for i in range(0,len(v),2)]).buffer(0) for v in ([float(x) for x in r.split()] for r in re.findall(r'<gml:posList[^>]*>([^<]+)',m)) if len(v)>7]
        if q:PAR[k]=zone(max(q,key=lambda g:g.area).representative_point())
# ---- impianti ----
R=json.load(open(D+'/c.json'));why=collections.Counter();H=collections.defaultdict(list);now=max(int(r['rapporto_di_controllo_anno']) for r in R if r.get('rapporto_di_controllo_anno'))
def lot(r):
    k=[str(r.get('catasto_'+w,'')) for w in('foglio','particella')];return tuple(map(int,k)) if all(w.isdigit() for w in k) else None
def address(r):
    o=street(r['ubicazione_toponimo'].replace('STRPROVI','VIA')+' '+r['ubicazione_indirizzo'],NAMES);n=number(r.get('ubicazione_civico') or r['ubicazione_indirizzo'])
    return o,n[0][0] if n else ''
where=[(address(r),lot(r)) for r in R];used=collections.defaultdict(set);VOTE=collections.defaultdict(collections.Counter)
for a,k in where:used[k].add(a[0])
fake={k for k,v in used.items() if len(v)>3} # "foglio 1, particella 1" e simili: scritte tanto per riempire il campo
for a,k in where:
    if PAR.get(k) is not None and k not in fake:VOTE[a][PAR[k]]+=1
def find(a,k):
    """La zona di un impianto: quella del civico, salvo che il catasto dica in modo concorde la zona accanto."""
    o,n=a;v=SEEN.get(o)
    if not v:return None
    c=v.get(n) or set().union(*v.values())
    if VOTE[a]:
        t,m=VOTE[a].most_common(1)[0]
        if m>=3 and m>=2/3*sum(VOTE[a].values()) and (t in c or any(Z[t]['g'].distance(p)<60 for p in CIV[o].get(n,[]))):return t
    return next(iter(c)) if len(c)==1 else PAR[k] if k not in fake and PAR.get(k) in c else None
for r,(a,k) in zip(R,where):
    if 'Climatizzazione Invernale' not in r.get('generatore_servizi',''):why['non scaldano']+=1;continue
    if int(r.get('rapporto_di_controllo_anno') or r['generatore_anno_inst'])<now-4:why['senza controlli recenti']+=1;continue
    i=find(a,k)
    if i is None:why['indirizzo non collocabile']+=1
    H[i].append(r)
def heat(l):
    fuel=lambda r:r.get('generatore_combustibile') or '';boiler=[r for r in l if 'caldaie' in r['generatore_categoria']]
    gas=[r for r in boiler if fuel(r)=='GAS NATURALE'];c=sum(r.get('generatore_tecnologia')=='A Condensazione' for r in gas)
    wood=sum('LEGNA' in fuel(r) or 'PELLET' in fuel(r) for r in l);oil=sum(fuel(r) in('GASOLIO','GPL') for r in l);pump=sum('Pompe di calore' in r['generatore_categoria'] for r in l)
    y=sorted(int(r['generatore_anno_inst']) for r in l)
    return {'n':len(l),'old':sum(v<=now-OLD for v in y),'anno':y[len(y)//2],'gas':len(gas),'cond':c,'legna':wood,'gasolio':oil,'pompe':pump,'altro':len(l)-len(gas)-wood-oil-pump}
whole=heat([r for l in H.values() for r in l]);few=0
for i,z in enumerate(Z):
    l=H.get(i,[])
    if len(l)>=MIN:z['ris']=heat(l)
    elif l:few+=len(l);z['pochi']=1

# ---- alluvioni ----
FL={};hit=[0]*len(B)
for years,k in((500,'p1'),(100,'p2'),(10,'p3')):
    F=[f for f in json.load(open(f'{D}/itn008_{k}_rp_vigente.json'))['features']]
    g=[(f['properties'],place(shape(f['geometry'])).intersection(BOUND)) for f in F];g=[(p,q) for p,q in g if not q.is_empty]
    assert {p['tr'] for p,_ in g}=={years},[(p['tr'],p['nomeelidr'],q.area) for p,q in g]
    q=unary_union([q for _,q in g]);FL[years]=q
    for i,b in enumerate(B):
        if b.area and q.intersection(b).area>.1*b.area:hit[i]=years # l'ultimo è la piena più frequente
FL[500]=FL[500].union(FL[100]) # chi si allaga con la piena minore si allaga anche con la maggiore
cent=[b.centroid for b in B];sez=[next((i for i,z in enumerate(Z) if z['g'].contains(c)),-1) for c in cent]
small=lambda b:b.area<45
out={'fatto':datetime.date.today().isoformat(),'min':MIN,'oltre':now-OLD,'controlli':now-4,'edifici':len(B),'sez':sez,'piena':hit,
 'zone':[{'p':shapes(z['g'],.8),**{k:v for k,v in z.items() if k not in('g','k','ha') and (z['ab']>=30 or k not in('fam','gio','anz'))},'ha':round(z['ha'],2)} for z in Z],
 'tutti':{k:sum(z[k] for z in Z) for k in('ab','fam','gio','anz')}, # famiglie ed età nelle zone solo da 30 abitanti
 'impianti':{'archivio':len(R),'comune':whole,'pochi':few,'fuori':dict(why)},
 'acqua':{y:{'p':shapes(g,1),'ha':round(g.area/1e4,1),'edifici':sum(0<h<=y and not small(b) for h,b in zip(hit,B))} for y,g in FL.items()},'ettari':round(BOUND.area/1e4,1)}
assert all(z['ris']['n']>=MIN for z in out['zone'] if 'ris' in z)
js='// Abitanti: Istat, censimento permanente 2021. Impianti: Regione Lombardia, CURIT, CC0. Alluvioni: Autorità di bacino del Po, CC BY 4.0. Generato da tools/build-strati.py; decimetri.\nconst STRATI='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(HERE+'/../strati/dati.js','w',encoding='utf8').write(js)
print(len(js)//1024,'KB',out['impianti'],{y:(v['ha'],v['edifici']) for y,v in out['acqua'].items()},'abitanti',sum(z['ab'] for z in Z),'zone',len(Z),'con riscaldamento',sum('ris' in z for z in Z),'edifici fuori zona',sez.count(-1),'ettari',out['ettari'])
