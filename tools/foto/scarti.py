# di quanto il tetto nella foto è spostato rispetto alla pianta (un ritaglio per edificio, poca memoria)
import sys,json,numpy as np,cv2
L=sys.argv[1];PX=.4;X0,Z0=-1620,-900;cv2.setNumThreads(4)
G=cv2.imread(L+'/dati/mosaico.png');R=30;o=np.arange(-R,R+1);out=[];M=[]
for h,p,k,l in json.load(open(L+'/dati/alt.json')):
    if not h:continue
    p=np.array(p,float);pts=[];nn=[]
    for a,b in zip(p,np.roll(p,-1,0)):
        d=b-a;l=np.hypot(*d)
        if l<1.5:continue
        t=np.arange(.4,l,.8)/l;pts.append(a+t[:,None]*d);nn.append(np.repeat([[d[1]/l,-d[0]/l]],len(t),0))
    if not pts:continue
    pts=np.concatenate(pts);nn=np.concatenate(nn).astype(np.float32)
    if len(pts)<25:continue
    if len(pts)>200:s=np.linspace(0,len(pts)-1,200).astype(int);pts,nn=pts[s],nn[s]
    ix=((pts[:,0]-X0)/PX-.5).round().astype(int);iy=((pts[:,1]-Z0)/PX-.5).round().astype(int)
    x0,y0,x1,y1=ix.min()-R-4,iy.min()-R-4,ix.max()+R+5,iy.max()+R+5
    if x0<0 or y0<0 or x1>=G.shape[1] or y1>=G.shape[0]:continue
    g=cv2.GaussianBlur(cv2.cvtColor(G[y0:y1,x0:x1],cv2.COLOR_BGR2LAB).astype(np.float32),(0,0),1)
    gx=cv2.Sobel(g,cv2.CV_32F,1,0);gy=cv2.Sobel(g,cv2.CV_32F,0,1)
    X=ix[:,None,None]-x0+o[None,None,:];Y=iy[:,None,None]-y0+o[None,:,None]
    v=gx[Y,X]*nn[:,0,None,None,None]+gy[Y,X]*nn[:,1,None,None,None];e=np.sqrt((v*v).sum(-1))
    s=np.minimum(e,60).mean(0);s=cv2.GaussianBlur(s,(0,0),.8);j=np.unravel_index(s.argmax(),s.shape)
    M.append((s/np.median(s)).astype(np.float32))
    out.append([k,h,*p.mean(0).tolist()])
json.dump(out,open(L+'/dati/scarti.json','w'));np.save(L+'/dati/scarti.npy',np.stack(M))
