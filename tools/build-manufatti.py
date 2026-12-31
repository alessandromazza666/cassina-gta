#!/usr/bin/env python3
"""Costruzioni minori, recinzioni, muretti, linee elettriche e piscine: scrive manufatti.js.

  python3 tools/build-manufatti.py dbgt.gpkg ingombri.json

dbgt.gpkg       Database Geo-Topografico di Regione Lombardia per il comune (CC BY 4.0)
ingombri.json   quello che il gioco contiene già, scritto dal gioco stesso: strade {t,w,p}, edifici [tipo,pianta],
                solidi fissi [altezza,recinto,pianta], piazza, rotatoria, ferrovia e naviglio
Costruzioni, tralicci e piscine stanno in manufatti-scelti.json: vengono dal rilievo, tenuti uno per uno
solo dove la foto aerea AGEA 2024 li conferma. Recinzioni e muretti vengono dal rilievo senza questo controllo,
tolti dove cadono in mezzo a una strada o a un edificio di oggi. Servono numpy, shapely e pyproj."""
import sys,os,json,sqlite3,numpy as np,shapely,shapely.wkb as wkb
from collections import Counter
from pyproj import Transformer
from shapely.geometry import LineString,Point,Polygon
from shapely.ops import linemerge
from shapely.strtree import STRtree
QUI=os.path.dirname(os.path.abspath(__file__));DB,ING=sys.argv[1:3]
to=Transformer.from_crs(7791,4326,always_xy=True);c=sqlite3.connect(f'file:{DB}?mode=ro',uri=True)
def gioco(a):lo,la=to.transform(a[:,0],a[:,1]);return np.c_[(lo-9.363051)*78003+4,(45.5203-la)*111195]
def leggi(t,extra):
    for b,*r in c.execute(f'select Shape,{extra} from "{t}"'):
        if b:yield (shapely.transform(shapely.force_2d(wkb.loads(b[8+[0,32,48,48,64][b[3]>>1&7]:])),gioco),*r)
I=json.load(open(ING));S=json.load(open(QUI+'/manufatti-scelti.json'))
poly=lambda p:Polygon(p).buffer(0)
ROAD=[(LineString(r['p']),r['w']/2,r['t'],r['bare'])for r in I['roads']if len(r['p'])>1]
VIE=[r for r in ROAD if r[2]<4 and not r[3]];TV=STRtree([r[0]for r in VIE])
VARCHI=STRtree([r[0].buffer(r[1]+.3)for r in ROAD if r[2]>=4 or r[3]])
PIENI=[poly(p)for k,p in I['b']if len(p)>2 and k!=5]+[poly(p)for h,y,p in I['solids']if not y and h>1.2 and len(p)>2]+[poly(b['p'])for b in S['costruzioni']]
PIENI=STRtree([p.buffer(-.12)for p in PIENI])
FATTI=[poly(p).buffer(2.5)for h,y,p in I['solids']if y]          # recinzioni già disegnate a mano
VIA=[poly(I['piazza']).buffer(5),poly(I['pav']).buffer(3),Point(I['rot']).buffer(32),poly(I['W']).buffer(1)]
for r in I['rail']:VIA.append(LineString([[a/10,b/10]for a,b in zip(r[::2],r[1::2])]).buffer(8.6))
can=I['canal'];VIA.append(Polygon([(q[0],q[1]-1)for q in can]+[(q[0],q[2]+1)for q in can[::-1]]).buffer(0))
VIA=shapely.union_all(VIA+FATTI);shapely.prepare(VIA)
BORDO=Polygon(I['bound']).buffer(60);shapely.prepare(BORDO)
FUORI=2.3 # oltre il marciapiede, così i pedoni passano
def sposta(p):
    """Fuori da carreggiata e marciapiede; None se il punto è troppo dentro la strada"""
    q=np.array(p,float)
    for _ in range(4):
        w=None
        for i in TV.query(Point(q).buffer(7)):
            l,h,_t,_b=VIE[i];d=l.distance(Point(q))
            if d<h+FUORI-.02 and(w is None or h+FUORI-d>w[0]):w=(h+FUORI-d,l,d)
        if w is None:break
        n=w[1].interpolate(w[1].project(Point(q)));v=q-[n.x,n.y];m=np.hypot(*v)
        if m<.3:return None
        q=q+v/m*w[0]
    else:return None
    return q if np.hypot(*(q-p))<3.2 else None
stat=Counter();OUT=[]
TIPO={'17':0,'18':0,'02':0,'13':1,'95':2}
for g,ty in leggi('EL_DIV','EL_DIV_TY'):
    if ty not in TIPO:continue
    for l in getattr(g,'geoms',[g]):
        if l.length<1.2 or not BORDO.intersects(l):continue
        k=TIPO[ty];chiuso=l.is_ring and l.length<45
        if k==2 and chiuso:k=3 # aiuole e bordi bassi
        stat['letti m']+=l.length
        n=max(2,int(np.ceil(l.length))+1);pp=shapely.get_coordinates(shapely.line_interpolate_point(l,np.linspace(0,l.length,n)))
        # tenere gli spigoli veri
        vs=np.unique(np.r_[np.linspace(0,l.length,n),[l.project(Point(q))for q in l.coords[1:-1]]]);pp=shapely.get_coordinates(shapely.line_interpolate_point(l,vs))
        dentro=0
        for p in pp:
            for i in TV.query(Point(p).buffer(5)):
                if VIE[i][0].distance(Point(p))<VIE[i][1]-1.6:dentro+=1;break
        if dentro>2:stat['in strada m']+=l.length;continue
        run=[];runs=[run]
        for p in pp:
            q=sposta(p);P=None if q is None else Point(q)
            if P is None or VIA.contains(P)or any(VARCHI.geometries[i].contains(P)for i in VARCHI.query(P))or any(PIENI.geometries[i].contains(P)for i in PIENI.query(P)):
                if run:run=[];runs.append(run)
                continue
            if run and np.hypot(*(q-run[-1]))>3.5:run=[];runs.append(run)
            run.append(q)
        for r in runs:
            if len(r)<2:continue
            s=LineString(r).simplify(.15)
            if s.length<1:continue
            stat['tenuti m']+=s.length;stat[f'tipo {k}']+=s.length;OUT.append((k,np.array(s.coords)))
# lo stesso muro rilevato due volte
viste=set();U=[]
for k,p in sorted(OUT,key=lambda o:-len(o[1])):
    for i in range(1,len(p)):
        m=tuple(sorted([tuple(np.round(p[i-1]).astype(int)),tuple(np.round(p[i]).astype(int))]))
        if m in viste:stat['doppi']+=1;p=None;break
        viste.add(m)
    if p is not None:U.append((k,p))
def lontani(p,m=48): # tratti corti: ognuno sta nel suo riquadro
    o=[p[0]]
    for a,b in zip(p,p[1:]):
        n=int(np.ceil(np.hypot(*(b-a))/m));o+=[a+(b-a)*i/n for i in range(1,n+1)]
    return np.array(o)
def scrivi(p):
    q=np.round(np.asarray(p)*10).astype(int);return [int(v)for v in np.r_[q[:1],np.diff(q,axis=0)].ravel()]
# linee elettriche: campate fra i tralicci confermati
T=np.array([t[:2]for t in S['tralicci']]);SP=[]
def aggancia(a):return shapely.transform(a,lambda q:np.round(q/2)*2)
L=linemerge(shapely.unary_union([aggancia(l)for g,_ in leggi('TR_ELE','1')for l in getattr(g,'geoms',[g])if l.length>1]))
for l in getattr(L,'geoms',[L]):
    t=sorted((l.project(Point(q)),i)for i,q in enumerate(T)if l.distance(Point(q))<9)
    if not t:continue
    ends=[(0,None)]+t+[(l.length,None)]
    for (a,i),(b,j) in zip(ends,ends[1:]):
        if b-a<40:continue
        A=T[i]if i is not None else np.array(l.interpolate(a).coords[0]);B=T[j]if j is not None else np.array(l.interpolate(b).coords[0])
        SP.append((None if i is None else i,None if j is None else j,A,B))
# oltre il confine il rilievo si ferma: i tralicci vicini vengono dalla foto e chiudono le campate rimaste aperte
OLTRE=S['tralicci']+S['oltre'];chiusi={i for c in S['collegati']for i in c}
SP=[q for q in SP if None not in q[:2]or (q[0]if q[1]is None else q[1])not in chiusi and np.hypot(*(q[2]-q[3]))>60]
SP+=[(i,j,np.array(OLTRE[i][:2]),np.array(OLTRE[j][:2]))for i,j in S['collegati']]
pal=['#a4583a','#8f7f74','#a9a8a2','#dcdad2','#6f6c68','#7d8f7c','#4d9a8e'] # coppi, bruno, grigio, bianco, scuro, verde, telo
def tetto(rgb):
    r,g,b=rgb
    if g-r>22:return 6
    if g-r>4 and g>b+4:return 5
    if r-b>38:return 0
    v=sum(rgb)/3
    if v>188:return 3
    if v<108:return 4
    return 1 if r-b>16 else 2
def genere(q):
    if q['t']=='ind':return {'13':3,'0703':4,'0701':4}.get(q['ty'],2)
    if q['ty']in('13','18'):return 5
    a=poly(q['p']).area
    if q['h']>4.9 and a>60:return 6 if a>1000 else 1       # casa / palazzo
    return 2 if a>45 else 0                                 # rimessa o capannone basso / baracca
COS=[[genere(q),round((q['h']or{4:8}.get(genere(q),2.8))*10),tetto(q['rgb']),scrivi(q['p'])]for q in S['costruzioni']]
acqua=lambda c:0 if c[2]-c[0]>18 or c[1]-c[0]>30 else 1      # azzurra, oppure scura o coperta
out={'tetti':pal,'costruzioni':COS,'recinti':[[k,scrivi(lontani(p))]for k,p in U],
 'tralicci':OLTRE,'campate':[[-1 if i is None else i,-1 if j is None else j,*np.round(np.r_[A,B]).astype(int).tolist()]for i,j,A,B in SP],
 'piscine':[[acqua(q['rgb']),scrivi(q['p'])]for q in S['piscine']]}
f=os.path.join(QUI,'..','manufatti.js')
open(f,'w').write('// Generato da tools/build-manufatti.py: costruzioni minori, recinzioni, muretti, linee elettriche e piscine\n// dal Database Geo-Topografico di Regione Lombardia (CC BY 4.0), confrontati con la foto aerea AGEA 2024.\n// Coordinate in decimetri: il primo punto, poi le differenze.\nconst MANUFATTI='+json.dumps(out,separators=(',',':'))+';\n')
print({k:round(v)for k,v in stat.items()},'recinti',len(U),'tratti',sum(len(lontani(p))-1 for _,p in U),'campate',len(SP),os.path.getsize(f)//1024,'KB')
print('generi',Counter(q[0]for q in COS),'tetti',Counter(q[2]for q in COS),'piscine',Counter(q[0]for q in out['piscine']))
