# alberi uno per uno dalla chioma: massimi locali, altezza dalla mappa delle altezze
import sys,json,numpy as np,cv2
from shapely.geometry import Polygon,Point
from shapely.prepared import prep
from scipy.ndimage import maximum_filter
L=sys.argv[1];d=np.load(L+'/dati/chioma.npz');P=d['P'].astype(np.float32)/255;C=d['C'].astype(np.float32)/5;B=d['B'];H,W=P.shape;S=.8
g=json.load(open(L+'/dati/gioco.json'))
near=cv2.dilate(C,np.ones((5,5),np.uint8)) # la mappa delle altezze può essere spostata di un paio di metri
ps=cv2.GaussianBlur(P,(0,0),1.2);can=((ps>.52)&(near>2.0))|((ps>.86)&(near>.8));can=cv2.morphologyEx(can.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)))
h=cv2.GaussianBlur(near,(0,0),1.5);score=(cv2.GaussianBlur(C,(0,0),1.5)*.6+h*.4)*(.5+.5*ps)+ps*1.0
dt=cv2.distanceTransform(can,cv2.DIST_L2,5)*S;score+=np.minimum(dt,4)*.5
rng=np.random.default_rng(3);score+=rng.random(score.shape)*1e-3
pk=(score==maximum_filter(score,size=5))&(can>0);y,x=np.nonzero(pk);o=np.argsort(-score[y,x]);y,x=y[o],x[o];n1=len(y)
# seconda passata: chiome fitte rimaste scoperte fra un massimo e l'altro
y2,x2=np.nonzero((can>0)&(ps>.72)&(near>4)&(dt>1.6));o=np.argsort(-score[y2,x2]);y,x=np.r_[y,y2[o]],np.r_[x,x2[o]]
bd=prep(Polygon(g['bound']).buffer(0).buffer(170));out=[];cell={}
for n,(a,b) in enumerate(zip(y,x)):
    hh=float(np.clip(h[a,b],3,24));X,Z=(b+.5)*S-1620,(a+.5)*S-900;r=1.5+.17*hh # distanza minima fra due fusti
    ci,cj=int(X//8),int(Z//8)
    if any((X-u)**2+(Z-v)**2<((r+q)/2*(1.08 if n<n1 else 2.5))**2 for i in(-1,0,1) for j in(-1,0,1) for u,v,q in cell.get((ci+i,cj+j),[])):continue
    if not bd.contains(Point(X,Z)):continue
    cell.setdefault((ci,cj),[]).append((X,Z,r));out.append((X,Z,hh,float(dt[a,b])))
from shapely.strtree import STRtree
from shapely.geometry import LineString
import base64,struct
GX,GZ=-1.0,-.1
A=[(np.array(p,float),hh,str(k)) for hh,p,k,_ in json.load(open(L+'/dati/alt.json'))];SC=json.load(open(L+'/dati/scosta.json'))
cen=np.array([p.mean(0) for p,_,_ in A]);hz=np.array([a[1] for a in A]);dz=np.array([SC[a[2]][1] for a in A]);dx=np.array([SC[a[2]][0] for a in A]);use=hz>5
def lean(x,z): # quanto pende la foto qui: spostamento dei tetti vicini diviso la loro altezza
    o=np.argsort(np.hypot(*(cen[use]-[x,z]).T))[:12];return float(np.clip(np.median((dx[use][o]-GX)/hz[use][o]),-.4,.4)),float(np.clip(np.median((dz[use][o]-GZ)/hz[use][o]),-.4,.5))
TB=STRtree(tb:=[Polygon(p).buffer(1.2) for p,_,_ in A])
RW={1:9,2:7,3:6.5,4:4.5,5:6,6:2.6,7:2.8} # larghezze del gioco
RD=[LineString(p).buffer(RW[k]/2+.45) for k,p in g['roads'] if len(p)>1];TR=STRtree(RD)
WT=[Polygon(p).buffer(0) for p in g['water'] if len(p)>2];cw=np.array(g['canal'],float).reshape(-1,3)/10;WT.append(Polygon([*zip(cw[:,0],cw[:,1]),*reversed(list(zip(cw[:,0],cw[:,2])))]).buffer(0));TW=STRtree(WT)
ok=lambda x,z:not any(len(T.query(Point(x,z),predicate='intersects')) for T in(TB,TR,TW))
F=[];cell={}
def add(x,z,hh,r=3.5):
    if not ok(x,z):return False
    ci,cj=int(x//8),int(z//8)
    if any((x-u)**2+(z-v)**2<r*r for i in(-1,0,1) for j in(-1,0,1) for u,v in cell.get((ci+i,cj+j),[])):return False
    cell.setdefault((ci,cj),[]).append((x,z));F.append((x,z,hh));return True
at=lambda M,x,z:float(M[min(H-1,max(0,int((z+900)/S))),min(W-1,max(0,int((x+1620)/S)))])
no=0
for t in g['t']: # alberi rilevati a mano: restano se la foto mostra una chioma lì
    x,z=t[:2]
    if at(ps,x+GX,z+GZ)>.5 and add(x,z,float(np.clip(at(near,x+GX,z+GZ),3.5,24)),2):no+=1
n2=0
for x,z,hh,_ in out:
    a,b=lean(x,z);q=.7*hh;n2+=add(x-GX-a*q,z-GZ-b*q,hh,1.5+.15*hh)
print(len(out),'dalla foto;',no,'da OSM confermati su',len(g['t']),';',n2,'dalla foto tenuti; totale',len(F),'h',np.quantile([f[2] for f in F],[.1,.5,.9]).round(1))
G=np.load(L+'/dati/mosaico.npy',mmap_mode='r');col=[]
for x,z,hh in F: # colore: mediana della chioma in luce
    a,b=lean(x,z);X=x+GX+a*.7*hh;Z=z+GZ+b*.7*hh;r=max(2,int(.12*hh/.4));i,j=int((X+1620)/.4),int((Z+900)/.4);I=np.array(G[max(0,j-r):j+r+1,max(0,i-r):i+r+1]).reshape(-1,3).astype(np.float32)[:,::-1];l=I.sum(1);col.append(np.median(I[l>=np.quantile(l,.5)],0))
col=np.array(col);ref=np.median(col,0);t=col/ref;t=t**.8;t=np.clip(t,.6,1.5);print('colore medio',ref.round())
buf=b''.join(struct.pack('<hhB3B',round(x*5),round(z*5),min(255,round(hh*10)),*[int(round(v*150)) for v in c]) for (x,z,hh),c in zip(F,t))
if len(sys.argv)>2:open(sys.argv[2],'w').write('// Generato da tools/foto/alberi.py: alberi veri letti dalla foto aerea AGEA 2024 e dalla mappa delle altezze delle chiome (Meta/WRI).\n// Otto byte per albero: x e z in passi di 20 cm, altezza in decimetri, tinta della chioma (150 = media).\nconst ALBERI_VERI="'+base64.b64encode(buf).decode()+'";\n')
json.dump([[round(v,1) for v in f] for f in F],open(L+'/dati/alberi-finali.json','w'));k=2
Q=[(-150,-330),(-560,600),(-60,-60),(1900,200)];R=[]
for x,z in Q:
    a,b=int((x+GX+1620)/.4),int((z+GZ+900)/.4);I=cv2.resize(np.array(G[b:b+500,a:a+600]),None,fx=k,fy=k)
    for X,Z,hh in F:
        q=(int((X-x)/.4*k),int((Z-z)/.4*k))
        if 0<q[0]<1200 and 0<q[1]<1000:cv2.circle(I,q,int(.3*hh/.4*k),(0,255,255),1,cv2.LINE_AA)
    R.append(I)
cv2.imwrite(L+'/a0.jpg',np.vstack([np.hstack(R[:2]),np.hstack(R[2:])]),[1,75])
