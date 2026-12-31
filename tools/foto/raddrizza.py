# foto raddrizzata: ogni tetto torna sulla sua pianta, il terreno sul terreno; esce in riquadri di 225 m.
# Lavora un riquadro alla volta, leggendo solo il ritaglio che serve
import sys,json,os,numpy as np,cv2,time
from multiprocessing import Pool
from shapely.geometry import Polygon,box
L,OUT=sys.argv[1:3];PX,X0,Z0,T,N=.4,-1620,-900,225,512;GX,GZ=-1.0,-.1;cv2.setNumThreads(1)
NPY=L+'/dati/mosaico.npy'
def load():
    global A,S,G,PK,CH;g=json.load(open(L+'/dati/gioco.json'));PK=[np.array(p,float) for p in g['park']+[a[1] for a in g['areas'] if a[0]==5]];CH=np.load(L+'/dati/chioma.npz')['P'];A=[(np.array(p,float),k) for _,p,k,_ in json.load(open(L+'/dati/alt.json'))];S=json.load(open(L+'/dati/scosta.json'));G=np.load(NPY,mmap_mode='r')
def grow(p,d):
    q=Polygon(p).buffer(0).buffer(d,join_style=2);q=max(q.geoms,key=lambda a:a.area) if hasattr(q,'geoms') else q;return np.array(q.exterior.coords) if not q.is_empty else p
LO=np.float32([20,24,20])
# lavori successivi alla foto (2024): qui il gioco usa il rilievo dei progetti, la foto resta trasparente
PZ=[np.array([61.6,27.25])+u*np.array([.910,-.414])+v*np.array([.414,.910]) for u,v in((-29,-15.3),(25.6,-15.3),(25.6,16.5),(-29,16.5))];GIRO=(221.55,57.25,27)
def asfalto(R,ox,oz,s,n,F,roof): # nei parcheggi: via le auto fotografate e le ombre, restano asfalto e strisce
    m=np.zeros((n,n),np.uint8)
    for p in PK:
        if (p.max(0)>[ox,oz]).all() and (p.min(0)<[ox+n*s,oz+n*s]).all():cv2.fillPoly(m,[F(p)],1,cv2.LINE_8,3)
    if m.sum()<150:return R
    m=cv2.dilate(m,np.ones((3,3),np.uint8));I=R.astype(np.float32);Y=I@np.float32([.11,.59,.3]);ch=I.max(2)-I.min(2)
    xx=(np.arange(n)+.5)*s+ox;zz=(np.arange(n)+.5)*s+oz;c=CH[np.clip((zz+900)/.8,0,CH.shape[0]-1).astype(int)][:,np.clip((xx+1620)/.8,0,CH.shape[1]-1).astype(int)]
    verde=((c>140)|((I[...,1]>I[...,2]+4)&(I[...,1]>I[...,0]+4)&(ch>18))).astype(np.uint8);ok=(m>0)&(verde<1)&(roof<1)
    if ok.sum()<150:return R
    h=cv2.GaussianBlur(np.bincount(Y[ok].astype(int).clip(0,255),minlength=256).astype(np.float32)[None],(0,0),4)[0];base=int(np.argmax(h[90:215]))+90
    q=ok&(np.abs(Y-base)<30)&(ch<30);w=q.astype(np.float32);k=(0,0);bw=cv2.GaussianBlur(w,k,14)+1e-4
    loc=np.dstack([cv2.GaussianBlur(I[...,i]*w,k,14)/bw for i in range(3)]);far=bw<.02;loc[far]=np.median(I[q],0) if q.any() else 150
    d=np.abs(I-loc).max(2)*ok;x=cv2.morphologyEx((d>17).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8));x=cv2.morphologyEx(x,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(4,4)))
    x=cv2.dilate(x,np.ones((5,5),np.uint8))*ok;a=cv2.GaussianBlur(x.astype(np.float32),k,.8)[...,None]
    g=np.random.default_rng(1).normal(0,2.2,(n,n,1)).astype(np.float32);return np.clip(I*(1-a)+(loc+g)*a,0,255).astype(np.uint8)
def tile(ij):
    i,j=ij;M=24;s=T/N;n=N+2*M;ox,oz=i*T-M*s,j*T-M*s # margine per il riempimento
    F=lambda p:(((p-[ox,oz])/s-.5)*8).round().astype(np.int32)
    MX=np.full((n,n),GX,np.float32);MZ=np.full((n,n),GZ,np.float32);roof=np.zeros((n,n),np.uint8);lean=roof.copy()
    near=[(grow(p,.9),np.array(S[str(k)])) for p,k in A if (p.max(0)>[ox-14,oz-14]).all() and (p.min(0)<[ox+n*s+14,oz+n*s+14]).all()]
    for q,d in near:cv2.fillPoly(lean,[F(q+d-[GX,GZ])],255,cv2.LINE_8,3)
    for q,d in near:
        for m,v in((roof,255),(MX,d[0]),(MZ,d[1])):cv2.fillPoly(m,[F(q)],float(v),cv2.LINE_8,3)
    zz,xx=np.mgrid[0:n,0:n].astype(np.float32);xx=(ox+(xx+.5)*s+MX-X0)/PX-.5;zz=(oz+(zz+.5)*s+MZ-Z0)/PX-.5
    a,b=max(0,int(xx.min())-3),max(0,int(zz.min())-3);C=np.array(G[b:int(zz.max())+4,a:int(xx.max())+4])
    R=cv2.remap(C,xx-a,zz-b,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    h=cv2.bitwise_and(cv2.dilate(lean,np.ones((3,3),np.uint8)),cv2.bitwise_not(roof)) # tetto e facciata rimasti sul terreno
    if h.any():
        hh=cv2.bitwise_or(h,cv2.bitwise_and(cv2.dilate(h,np.ones((9,9),np.uint8)),roof));J=cv2.inpaint(R,hh,4,cv2.INPAINT_TELEA);J[roof>0]=R[roof>0];R=J
    R=asfalto(R,ox,oz,s,n,F,roof)
    f=R[M:-M,M:-M].astype(np.float32);f=(f-LO)*(255/(255-LO));l=f@np.float32([.07,.72,.21]);f=np.clip(l[...,None]+(f-l[...,None])*1.22,0,255).astype(np.uint8)
    al=np.full((n,n),255,np.uint8);cv2.fillPoly(al,[F(np.array(PZ))],0,cv2.LINE_8,3);cv2.circle(al,[int(v) for v in F(np.array(GIRO[:2]))],int(GIRO[2]/s*8),0,-1,cv2.LINE_8,3)
    al=al[M:-M,M:-M]
    if al.min()<255:f=np.dstack([f,al])
    cv2.imwrite(f'{OUT}/{i}_{j}.webp',f,[cv2.IMWRITE_WEBP_QUALITY,75]);return os.path.getsize(f'{OUT}/{i}_{j}.webp')
if __name__=='__main__':
    t0=time.time();os.makedirs(OUT,exist_ok=True)
    if not os.path.exists(NPY):np.save(NPY,cv2.imread(L+'/dati/mosaico.png'))
    g=json.load(open(L+'/dati/gioco.json'));B=Polygon(g['bound']).buffer(0).buffer(330)
    n=[(i,j) for i in range(-7,16) for j in range(-4,9) if B.intersects(box(i*T,j*T,(i+1)*T,(j+1)*T))]
    print('pronto',round(time.time()-t0,1),flush=True)
    with Pool(4,load) as p:z=p.map(tile,n,chunksize=4)
    json.dump(n,open(L+'/dati/riquadri.json','w'));print(len(n),'riquadri',sum(z)/1e6,'MB',round(time.time()-t0,1))
    R=lambda i,j:cv2.imread(f'{OUT}/{i}_{j}.webp')
    cv2.imwrite(L+'/q1.jpg',np.vstack([np.hstack([(R(*t) if R(*t) is not None else np.zeros((512,512,3),np.uint8)) for t in r]) for r in([(-6,1),(-3,0),(-3,1),(-1,-1)],[(-4,0),(-3,6),(2,-1),(0,0)])]),[1,85])
