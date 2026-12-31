# scostamento finale di ogni edificio: modello della zona + piccolo aggiustamento proprio. Con disegno di controllo
import sys,json,numpy as np,cv2
from scipy.optimize import minimize
from scipy.ndimage import map_coordinates
L=sys.argv[1];r=json.load(open(L+'/dati/scarti.json'));M=np.load(L+'/dati/scarti.npy');h=np.array([a[1] for a in r]);P=np.array([a[2:4] for a in r]);K0=np.array([-.03,.21]);C0=np.array([-1.0,-.1])
def fit(x,z):
    d=np.hypot(P[:,0]-x,P[:,1]-z);R=max(260,np.sort(d)[50]);w=np.exp(-(d/R)**2*1.5);i=np.where(w>.05)[0];w=w[i]/w[i].sum()
    def T(v):
        s=map_coordinates(M,[i,(v[1]+v[3]*h[i])/.4+30,(v[0]+v[2]*h[i])/.4+30],order=1,mode='nearest')
        return (np.minimum(s,2.5)*w).sum()-.02*((v[0]-C0[0])**2+(v[1]-C0[1])**2)-.6*((v[2]-K0[0])**2+(v[3]-K0[1])**2)
    best=max(((T((cx,cz,kx,kz)),(cx,cz,kx,kz)) for cx in(-2,-1,0) for cz in(-1,0,1) for kx in np.arange(-.4,.41,.1) for kz in np.arange(-.2,.61,.1)),key=lambda t:t[0])
    s0=np.array([best[1]]*5)+np.r_[np.zeros((1,4)),np.diag([.5,.5,.05,.05])]
    return minimize(lambda v:-T(v),best[1],method='Nelder-Mead',options=dict(xatol=.01,fatol=1e-5,initial_simplex=s0)).x
grid={}
o=(np.arange(61)-30)*.4;OX,OZ=np.meshgrid(o,o);res={};dd=[]
for n,(k,H,x,z) in enumerate(r):
    g=(round(x/150),round(z/150))
    if g not in grid:grid[g]=fit(g[0]*150,g[1]*150)
    v=grid[g];q=np.array([v[0]+v[2]*H,v[1]+v[3]*H]);s=np.minimum(M[n],2.6)-.045*((OX-q[0])**2+(OZ-q[1])**2)/(1+H/14)
    j=np.unravel_index(s.argmax(),s.shape);b=np.array([OX[j],OZ[j]]);dd.append(np.hypot(*(b-q)));res[k]=[round(float(b[0]),1),round(float(b[1]),1)]
dd=np.array(dd);print('zone',len(grid),'aggiustamento mediano',np.median(dd).round(2),'95%',np.quantile(dd,.95).round(2))
for g in sorted(grid):
    if g[0]%2==0 and g[1]%2==0:print(g[0]*150,g[1]*150,grid[g].round(2).tolist())
A=json.load(open(L+'/dati/alt.json'))
for _,p,k,l in A: # edifici senza misura: modello della zona
    if k in res:continue
    c=np.mean(np.array(p,float),0);H=_ or 6;g=min(grid,key=lambda g:np.hypot(g[0]*150-c[0],g[1]*150-c[1]));v=grid[g];res[k]=[round(float(v[0]+v[2]*H),1),round(float(v[1]+v[3]*H),1)]
json.dump(res,open(L+'/dati/scosta.json','w'))
G=cv2.imread(L+'/dati/mosaico.png')
def view(f,x,z,w,d,s=2):
    a,b=int((x+1620)/.4),int((z+900)/.4);W,D=int(w/.4),int(d/.4);I=cv2.resize(G[b:b+D,a:a+W],None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC)
    for _,p,k,l in A:
        q=np.array(p,float);t=lambda q:(((q-[x,z])/.4*s)*8).round().astype(np.int32)
        cv2.polylines(I,[t(q)],True,(60,60,255),1,cv2.LINE_AA,3);cv2.polylines(I,[t(q+res[k])],True,(0,255,255),2,cv2.LINE_AA,3)
    cv2.imwrite(f,I,[1,80])
view(L+'/o1.jpg',-150,-330,340,300);view(L+'/o2.jpg',-560,600,300,260);view(L+'/o3.jpg',2150,100,300,260);view(L+'/o4.jpg',330,-300,300,260)
