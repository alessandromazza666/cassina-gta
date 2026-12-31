# chioma vista dalla foto: imparata dalla mappa delle altezze degli alberi, ma con la precisione della foto
import sys,json,numpy as np,cv2,rasterio,time
from pyproj import Transformer
from sklearn.ensemble import HistGradientBoostingClassifier
L=sys.argv[1];t0=time.time();G=cv2.imread(L+'/dati/mosaico.png');G8=cv2.resize(G,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);H,W=G8.shape[:2]
T=Transformer.from_crs(4326,3857,always_xy=True);S=8
X,Z=np.meshgrid(-1620+(np.arange(0,W+S,S))*.8+.4,-900+(np.arange(0,H+S,S))*.8+.4);E,N=T.transform((X-4)/78003+9.363051,45.5203-Z/111195)
with rasterio.open(L+'/dati/chm-v2.tif') as r:c=r.read(1).astype(np.float32);px,py=~r.transform*(E,N)
up=lambda a:cv2.warpAffine(a.astype(np.float32),np.float32([[S,0,0],[0,S,0]]),(W,H),flags=1,borderMode=1)
C=cv2.remap(c,up(px-.5),up(py-.5),1);print('chm',round(time.time()-t0,1))
f=G8.astype(np.float32);lab=cv2.cvtColor(G8,cv2.COLOR_BGR2LAB).astype(np.float32);g=(2*f[...,1]-f[...,0]-f[...,2]);gr=cv2.cvtColor(G8,cv2.COLOR_BGR2GRAY).astype(np.float32)
fine=cv2.resize(np.abs(cv2.Laplacian(cv2.cvtColor(G,cv2.COLOR_BGR2GRAY).astype(np.float32),cv2.CV_32F)),(W,H),interpolation=cv2.INTER_AREA)
B=np.zeros((H,W),np.uint8);sc=json.load(open(L+'/dati/scosta.json'))
for _,p,k,l in json.load(open(L+'/dati/alt.json')):cv2.fillPoly(B,[(((np.array(p,float)+sc[str(k)]-[-1620,-900])/.8)*8).astype(np.int32)],1,cv2.LINE_8,3)
# scarto fra mappa delle altezze e foto
tex=cv2.GaussianBlur(fine,(0,0),2);green=((g>8)&(tex>np.quantile(tex,.6))&(B==0)).astype(np.float32);D=((C>4)).astype(np.float32)
def shift(a,b):
    w=cv2.createHanningWindow((a.shape[1],a.shape[0]),cv2.CV_32F);F=np.fft.irfft2(np.fft.rfft2((a-a.mean())*w)*np.conj(np.fft.rfft2((b-b.mean())*w)));F=np.roll(F,(15,15),(0,1))[:31,:31];j=np.unravel_index(F.argmax(),F.shape);return j[1]-15,j[0]-15
sx,sz=shift(green,D);print('scarto celle .8 m',sx,sz,[shift(green[a:a+1200,b:b+1200],D[a:a+1200,b:b+1200]) for a in(600,1800) for b in(600,1800,4000)])
C=cv2.warpAffine(C,np.float32([[1,0,sx],[0,1,sz]]),(W,H))
fe=[lab[...,i] for i in range(3)]+[g,fine]
for s in(1.5,4):
    fe+=[cv2.GaussianBlur(lab[...,i],(0,0),s) for i in range(3)]+[cv2.GaussianBlur(fine,(0,0),s)];m=cv2.GaussianBlur(gr,(0,0),s);fe.append(np.sqrt(np.maximum(cv2.GaussianBlur(gr*gr,(0,0),s)-m*m,0)))
fe.append(cv2.GaussianBlur(lab[...,0],(0,0),10))
F=np.stack(fe,-1).reshape(-1,len(fe));rng=np.random.default_rng(1);y=C.ravel();ok=np.where((B.ravel()==0)&((y<.5)|(y>3.5)))[0]
pos=ok[y[ok]>3.5];neg=ok[y[ok]<.5];tr=np.r_[rng.choice(pos,150000,False),rng.choice(neg,300000,False)]
m=HistGradientBoostingClassifier(max_iter=120,max_leaf_nodes=24,min_samples_leaf=300,l2_regularization=2).fit(F[tr],y[tr]>3.5);print('impara',round(time.time()-t0,1))
P=np.concatenate([m.predict_proba(q)[:,1] for q in np.array_split(F,20)]).reshape(H,W).astype(np.float32);P[B>0]=0;print('fatto',round(time.time()-t0,1))
np.savez_compressed(L+'/dati/chioma.npz',P=(P*255).astype(np.uint8),C=np.clip(C*5,0,255).astype(np.uint8),B=B)
for n,(x,z) in enumerate([(-150,-250),(-560,600)]):
    a,b=int((x+1620)/.8),int((z+900)/.8);I=G8[b:b+325,a:a+300];q=cv2.applyColorMap((P[b:b+325,a:a+300]*255).astype(np.uint8),cv2.COLORMAP_JET);cv2.imwrite(f'{L}/p{n}.jpg',cv2.resize(np.hstack([I,q]),None,fx=2.6,fy=2.6))
