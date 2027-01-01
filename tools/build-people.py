"""Costruisce i personaggi da MakeHuman: people/<nome>.bin, people/<nome>.webp, people/<nome>-n.webp e people-data.js.
Serve: pip install bpy numpy pillow scipy; una cartella con
  mpfb/   l'estensione MPFB per Blender (corpo, bersagli di forma, pesi)
  assets/ il pacchetto "MakeHuman system assets" (CC0)
  packs/<pacchetto>/ i pacchetti della comunita' (shirts02, pants02, shoes02, shoes03, hats03, skins02...)
Uso: python3 tools/build-people.py CARTELLA [nome ...]"""
import sys,os,gzip,glob,json,struct,math,tempfile
import numpy as np
from PIL import Image
from scipy import ndimage
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SRC=sys.argv[1];ONLY=sys.argv[2:];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','people')
HERE=os.path.dirname(os.path.abspath(__file__))

# ---------- lettura ----------
def obj(path):
    v,vt,f,ft,g=[],[],[],[],{};cur=None
    for l in open(path,errors='ignore'):
        s=l.split()
        if not s:continue
        if s[0]=='v':v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':vt.append([float(x) for x in s[1:3]])
        elif s[0]=='g':cur=s[1] if len(s)>1 else None
        elif s[0]=='f':
            q=[x.split('/') for x in s[1:]];g.setdefault(cur,[]).append(len(f))
            f.append([int(x[0])-1 for x in q]);ft.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in q])
    return np.array(v),np.array(vt if vt else [[0,0]]),f,ft,g
BV,BT,BF,BFT,BG=obj(f'{SRC}/mpfb/data/3dobjs/base.obj')
TGT={}
def target(rel):
    if rel not in TGT:
        i,d=[],[]
        for l in gzip.open(f'{SRC}/mpfb/data/targets/{rel}.target.gz','rt'):
            s=l.split()
            if len(s)==4 and s[0][0]!='#':i.append(int(s[0]));d.append([float(x) for x in s[1:]])
        TGT[rel]=(np.array(i,int),np.array(d).reshape(-1,3))
    return TGT[rel]
def add(V,rel,k):
    if abs(k)<1e-4:return
    i,d=target(rel);V[i]+=d*k
def two(x,a,b,c):return {a:1-x*2,b:x*2} if x<.5 else {b:2-x*2,c:x*2-1}
E_='expression/units/caucasian/'
CALM={E_+'eyebrows-left-up':.35,E_+'eyebrows-right-up':.35,E_+'eyebrows-left-inner-up':.25,E_+'eyebrows-right-inner-up':.25,E_+'mouth-corner-puller':.22}
def body(sex,age,muscle,weight,height,race,shape,ages=None):
    V=BV.copy();A=ages or {'young':1-age,'old':age};M=two(muscle,'minmuscle','averagemuscle','maxmuscle');W=two(weight,'minweight','averageweight','maxweight')
    for a,ka in A.items():
        for r,kr in race.items():add(V,f'macrodetails/{r}-{sex}-{a}',ka*kr)
        for m,km in M.items():
            for w,kw in W.items():
                add(V,f'macrodetails/universal-{sex}-{a}-{m}-{w}',ka*km*kw)
                add(V,f"macrodetails/height/{sex}-{a}-{m}-{w}-{'max' if height>.5 else 'min'}height",ka*km*kw*abs(height-.5)*2)
    for t,k in {**CALM,**shape}.items():add(V,t,k)
    return relax_hands(V)
def big_head(V,k):
    """testa piu' grande in proporzione, come nei bambini: cresce attorno alla base del cranio"""
    o=joint(V,'head').copy();w=np.clip((V[:,1]-o[1]+.55)/.9,0,1);w=w*w*(3-2*w);return o+(V-o)*(1+(k-1)*w)[:,None]
def relax_hands(V):
    for s,sg in(('r',-1),('l',1)):
        d=lambda n:(lambda q:q/np.linalg.norm(q))(joint(V,f'{s}-finger-{n}-2')-joint(V,f'{s}-finger-{n}-1'));mid=d(3)
        for n,f,k in((2,'index',.85),(4,'ring',.85),(5,'pinky',.85),(1,'thumb',.45)):
            a=d(n);b=a+(mid-a)*k;b/=np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);R=np.eye(3)+K+K@K/(1+c)
            w=np.zeros(len(V))
            for q in('01','02','03'):
                for i,x in W0[f'{f}_{q}_{s}']:w[i]+=x
            o=joint(V,f'{s}-finger-{n}-1').copy();V[:]=V+(((V-o)@R.T+o)-V)*np.clip(w,0,1)[:,None]
    return V
W0=json.load(open(f'{SRC}/mpfb/data/rigs/standard/weights.game_engine.json'))['weights']

# ---------- ossa del gioco ----------
# 0 busto,1 testa,2 braccio dx,3 avambraccio dx,4,5 sx,6 coscia dx,7 gamba,8 piede,9,10,11 sx,
# 12 bacino,13 collo,14,15 clavicole,16,17 mani,18,19 dita,20,21 falangi,22 palpebre,23 mandibola
BONES={'head':1,'neck_01':13,'spine_03':0,'spine_02':0,'pelvis':12,'Root':12}
for s,k in(('r',0),('l',1)):
    BONES.update({'upperarm_'+s:2+2*k,'lowerarm_'+s:3+2*k,'thigh_'+s:6+3*k,'calf_'+s:7+3*k,'foot_'+s:8+3*k,'ball_'+s:8+3*k,'clavicle_'+s:14+k,'hand_'+s:16+k,'thumb_01_'+s:16+k,'thumb_02_'+s:16+k,'thumb_03_'+s:16+k})
    for f in('index','middle','ring','pinky'):BONES.update({f'{f}_01_'+s:18+k,f'{f}_02_'+s:20+k,f'{f}_03_'+s:20+k})
NB=24
WM=np.zeros((len(BV),NB))
for b,l in W0.items():
    for i,x in l:
        if b=='spine_01':WM[i,0]+=x*.5;WM[i,12]+=x*.5
        else:WM[i,BONES[b]]+=x
def joint(V,n):return V[sorted({i for f in BG['joint-'+n] for i in BF[f]})].mean(0)

# ---------- vestiti (mhclo) ----------
def clo(folder,V):
    p=glob.glob(folder+'/*.mhclo')[0];sc=[1,1,1];rows=[];mode=0;dele=[]
    for l in open(p,errors='ignore'):
        s=l.split()
        if not s or s[0][0]=='#':continue
        if s[0] in('x_scale','y_scale','z_scale'):a,b,d=int(s[1]),int(s[2]),float(s[3]);k='xyz'.index(s[0][0]);sc[k]=abs(V[a][k]-V[b][k])/d
        elif s[0]=='obj_file':of=s[1]
        elif s[0]=='verts':mode=1
        elif s[0]=='delete_verts':mode=2
        elif mode==1 and s[0].lstrip('-').isdigit():
            rows.append([int(s[0])]*3+[1,0,0,0,0,0] if len(s)<6 else [int(x) for x in s[:3]]+[float(x) for x in s[3:9]]+([0]*(9-len(s))))
        elif mode==1:continue
        elif mode==2:
            t=' '.join(s).replace(' - ','-').split()
            for q in t:
                if q[0].isdigit():
                    a=[int(x) for x in q.split('-')];dele+=range(a[0],a[-1]+1)
    R=np.array(rows);I=R[:,:3].astype(int);K=R[:,3:6];O=R[:,6:9]*np.array(sc)
    P=(V[I]*K[:,:,None]).sum(1)+O;Wt=np.clip((WM[I]*K[:,:,None]).sum(1),0,None);Wt/=Wt.sum(1,keepdims=True)
    _,vt,f,ft,_=obj(os.path.join(folder,of));m={}
    for q in glob.glob(folder+'/*.mhmat'):
        for l in open(q,errors='ignore'):
            s=l.split()
            if len(s)>1 and s[0] in('diffuseTexture','normalmapTexture','bumpTexture'):m.setdefault(s[0],os.path.join(folder,s[1]))
    return dict(v=P[:len(P)],vt=vt,f=f,ft=ft,w=Wt,dif=m.get('diffuseTexture'),nor=m.get('normalmapTexture')or m.get('bumpTexture'),dele=dele)
def tri(p):
    f,ft=[],[]
    for a,b in zip(p['f'],p['ft']):
        for i in range(1,len(a)-1):f.append([a[0],a[i],a[i+1]]);ft.append([b[0],b[i],b[i+1]])
    p['f'],p['ft']=np.array(f),np.array(ft);return p
def normals(v,f):
    n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);N=np.zeros_like(v)
    for i in range(3):np.add.at(N,f[:,i],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def compact(p):
    u,i=np.unique(p['f'],return_inverse=True);p['f']=i.reshape(-1,3);p['v']=p['v'][u];p['w']=p['w'][u]
    for k in('qy','grey'):
        if k in p:p[k]=p[k][u]
    return p
def bvh(v,f):return BVHTree.FromPolygons([tuple(x) for x in v],[tuple(int(i) for i in x) for x in f])
def cone(n,k):
    a=np.array([1,0,0]) if abs(n[0])<.8 else np.array([0,1,0]);t=np.cross(n,a);t/=np.linalg.norm(t);b=np.cross(n,t);o=[n]
    for i in range(k):q=i/k*2*math.pi;o.append(n*.62+(t*math.cos(q)+b*math.sin(q))*.78)
    return o
def hide(inner,outer,dist):
    """toglie dall'elemento interno quello che gli strati esterni coprono da ogni lato"""
    T=[bvh(o['v'],o['f']) for o in outer];N=normals(inner['v'],inner['f']);cov=np.zeros(len(N),bool)
    for i,(p,n) in enumerate(zip(inner['v'],N)):
        ok=True
        for d in cone(n,5):
            if not any(t.ray_cast(Vector(p-n*.08),Vector(d),dist)[0] is not None for t in T):ok=False;break
        cov[i]=ok
    # si ritira di un anello, cosi' i bordi restano coperti
    keep=~cov[inner['f']].all(1);inner['f'],inner['ft']=inner['f'][keep],inner['ft'][keep];return compact(inner)
def straight(p,length,hip,neck):
    """giaccone che cade dritto dalle spalle: niente forme del corpo, orlo piu' basso. Y: 0 bacino, 1 base del collo"""
    v=p['v'];Y=(v[:,1]-hip[1])/(neck[1]-hip[1]);arm=p['w'][:,[2,3,4,5,16,17,18,19,20,21]].sum(1);t=(arm<.4)&(Y<.76);zc=.18;N=48;B=14;low=Y.min()
    q=v-[0,0,zc];u=(np.arctan2(q[:,0],q[:,2])/(2*math.pi)+1)%1*N;r=np.hypot(q[:,0],q[:,2]);y=(.76-Y)/(.76-low)*B
    M=np.zeros((B,N));np.maximum.at(M,(np.clip(y.astype(int),0,B-1)[t],u.astype(int)[t]%N),r[t]);M=bleed(M,M>0);M=ndimage.gaussian_filter(M,(1,1.2),mode=('nearest','wrap'))
    top=ndimage.gaussian_filter1d(np.percentile(M,90,axis=0),2.5,mode='wrap');top=(top+top[::-1])/2
    m=ndimage.map_coordinates(M,[np.clip(y-.5,0,B-1),(u-.5)%N],order=1,mode='grid-wrap');g=ndimage.map_coordinates(top,[(u-.5)%N],order=1,mode='grid-wrap')
    k=np.clip((.76-Y)/.26,0,1)*np.clip((.4-arm)/.3,0,1);g=g*(.94+.1*np.clip((.66-Y)/.6,0,1));f=1+(np.clip(g/np.maximum(m,.1),.7,1.7)-1)*k
    v[:,0]*=f;v[:,2]=zc+(v[:,2]-zc)*f;d=(arm<.4)&(Y<.34);h=hip[1]+.34*(neck[1]-hip[1]);v[d,1]=h+(v[d,1]-h)*length;return p
def own(name,im):
    path=os.path.join(tempfile.gettempdir(),name+'.png');Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(path);return path
def collar(V,color):
    """collo alto chiuso dalla cerniera"""
    a,b=joint(V,'neck'),joint(V,'head');U=48;v=[];vt=[];f=[];w=[]
    R=[(-.75,1.0),(-.5,.86),(-.25,.76),(0,.71),(.17,.69),(.23,.65),(.17,.6),(-.1,.58)]
    for j,(y,r) in enumerate(R):
        for i in range(U+1):
            t=i/U*2*math.pi;k=np.clip(y/.9,-.6,1);z=a[2]+(b[2]-a[2])*max(k,0)+.12
            v.append([math.sin(t)*r*.96,a[1]+y-.12*math.cos(t)*(y>-.2),z+math.cos(t)*r]);vt.append([i/U,1-j/(len(R)-1)]);x=np.zeros(NB);h=np.clip((y+.1)/.9,0,.75);x[13]=h;x[0]=1-h;w.append(x)
            if i<U and j<len(R)-1:q=j*(U+1)+i;f+=[[q,q+1+U+1,q+1],[q,q+U+1,q+U+2]]
    T=256;im=np.ones((T,T,4));im[...,:3]=.5;im[:,:4,:3]=im[:,-4:,:3]=.03;f=np.array(f)
    return dict(v=np.array(v),vt=np.array(vt),f=f[:,::-1],ft=f[:,::-1].copy(),w=np.array(w),dif=own('collo',im),nor=None,dele=[],zone=1,name='collo',o=dict(color=color,res=1))
def lapel(V,color):
    """colletto alto rialzato, aperto sul davanti con le punte"""
    a,b=joint(V,'neck'),joint(V,'head');U=44;v=[];vt=[];f=[];w=[];gap=.62
    R=[(-.4,.7),(-.15,.78),(.1,.84),(.42,.93),(.47,.9),(.42,.84),(.1,.75),(-.3,.74)]
    for j,(y,r) in enumerate(R):
        for i in range(U+1):
            t=gap+i/U*(2*math.pi-2*gap);c=math.cos(t);tip=max(0,(c-.35)/.5);h=y-(.34*tip+.05*max(c,0))*(y>0);k=np.clip(y/.9,0,1);out=r+.14*tip*(y>0)
            v.append([math.sin(t)*out*.98,a[1]+h,a[2]+(b[2]-a[2])*k+.06+c*out]);vt.append([i/U,1-j/(len(R)-1)]);x=np.zeros(NB);q=np.clip((y+.1)/1.1,0,.45);x[13]=q;x[0]=1-q;w.append(x)
            if i<U and j<len(R)-1:q=j*(U+1)+i;f+=[[q,q+1,q+U+2],[q,q+U+2,q+U+1]]
    f=np.array(f);im=np.ones((64,64,4));im[...,:3]=.5
    return dict(v=np.array(v),vt=np.array(vt),f=f,ft=f.copy(),w=np.array(w),dif=own('bavero',im),nor=None,dele=[],zone=1,name='bavero',o=dict(color=color,res=.5,lay=4))
def trims(coat,V,color):
    """bottoni, bordo del doppio petto, filetti delle tasche e spalline, appoggiati sul panno"""
    T=bvh(coat['v'],coat['f']);hip,neck=joint(V,'pelvis')[1],joint(V,'neck')[1];H=neck-hip;low=coat['v'][coat['w'][:,[2,3,4,5,16,17,18,19,20,21]].sum(1)<.3][:,1].min()
    def wt(q):t=T.find_nearest(Vector(q))[2];return coat['w'][coat['f'][t]].mean(0)
    def front(x,y):
        q,n,_,_=T.ray_cast(Vector((x,y,6)),Vector((0,0,-1)));return None if q is None else(np.array(q),np.array(n)*(1 if n[2]>0 else -1))
    def above(x,z):
        q,n,_,_=T.ray_cast(Vector((x,neck+.2,z)),Vector((0,-1,0)));return None if q is None else(np.array(q),np.array(n)*(1 if n[1]>0 else -1))
    v=[];vt=[];f=[];w=[]
    def disc(q,n,r,h,u):
        a=np.cross(n,[0,1,0] if abs(n[1])<.8 else [1,0,0]);a/=np.linalg.norm(a);b=np.cross(n,a);o=len(v);W=wt(q);N=14
        for R,z in((r,-.02),(r,h),(r*.8,h),(r*.72,h*.55),(0,h*.55)):
            for i in range(N):t=i/N*2*math.pi;v.append(q+n*z+(a*math.cos(t)+b*math.sin(t))*R);vt.append([u+.1*math.cos(t),.5+.1*math.sin(t)]);w.append(W)
        for j in range(4):
            for i in range(N):k,l=o+j*N+i,o+j*N+(i+1)%N;f.extend([[k,l,l+N],[k,l+N,k+N]])
    def strip(hits,side,wide,h):
        hits=[x for x in hits if x is not None];o=len(v);P=[(-wide,-.03),(-wide,h),(wide,h),(wide,-.03)]
        for i,(q,n) in enumerate(hits):
            a=hits[min(i+1,len(hits)-1)][0]-hits[max(i-1,0)][0];s=np.cross(a,n);s/=np.linalg.norm(s)+1e-9;W=wt(q)
            for x,z in P:v.append(q+n*z+s*x);vt.append([.25,.5]);w.append(W)
        for i in range(len(hits)-1):
            for j in range(3):k=o+i*4+j;f.extend([[k,k+1,k+5],[k,k+5,k+4]])
    top=neck-.42*H*.55;span=top-low
    for k in(.04,.36,.62,.88):
        for x in(-.34,.34):
            h=front(x*(1.25 if k<.1 else 1),top-span*k)
            if h:disc(*h,.105,.045,.75)
    strip([front(-.1-.12*i/24,top+.1-(top+.1-low)*i/24) for i in range(25)],1,.035,.03)
    for s in(-1,1):
        strip([front(s*(.62+.1*i/10),low+span*(.42-.3*i/10)) for i in range(11)],1,.065,.035)
        S=joint(V,'l-shoulder');e=[above(s*(S[0]*(.62+.42*i/8)),S[2]-.02) for i in range(9)];strip(e,1,.13,.045)
        if e[1]:disc(e[1][0]+e[1][1]*.04,e[1][1],.085,.04,.75)
    f=np.array(f)
    im=np.ones((64,64,4));im[...,:3]=.56;im[:,32:,:3]=.055/np.maximum(srgb(color),.05)*.5
    return dict(v=np.array(v),vt=np.array(vt),f=f,ft=f.copy(),w=np.array(w),dif=own('finiture',im),nor=None,dele=[],zone=1,name='finiture',o=dict(color=color,patch=.9,lod=3,lay=4))
def pompom(hat,rad,color):
    """palla di lana in cima al berretto"""
    U,W=40,24;r=np.random.RandomState(3);v=[];vt=[];f=[]
    for j in range(W+1):
        for i in range(U+1):
            a,b=i/U*2*math.pi,j/W*math.pi;v.append([math.sin(b)*math.cos(a),math.cos(b),math.sin(b)*math.sin(a)]);vt.append([i/U,1-j/W])
            if i<U and j<W:q=j*(U+1)+i;f+=[[q,q+1,q+U+2],[q,q+U+2,q+U+1]]
    v=np.array(v);fl=r.randn(W+1,U+1)*.055;fl[:,-1]=fl[:,0];fl[0]=fl[0,0];fl[-1]=fl[-1,0];hv=hat['v'];top=hv[hv[:,1].argmax()]
    v=v*(1+fl.reshape(-1,1))*rad+top+[0,rad*.55,0];T=256;n=ndimage.gaussian_filter(r.randn(T,T),(2.4,.7),mode='wrap');n=.5+.055*n/n.std()
    path=own('pompon',np.dstack([n]*3+[np.ones((T,T))]))
    w=np.zeros((len(v),NB));w[:,1]=1
    return dict(v=v,vt=np.array(vt),f=np.array(f),ft=np.array(f),w=w,dif=path,nor=None,dele=[],zone=5,name='pompon',o=dict(color=color,res=.9,lod=2))
def subdivide(p):
    v,f,ft=p['v'],p['f'],p['ft']
    def split(f,arrs):
        e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1);u,i=np.unique(e,axis=0,return_inverse=True);i=i.reshape(3,-1).T;n=len(arrs[0]);m=n+i
        return np.concatenate([np.stack([f[:,0],m[:,0],m[:,2]],1),np.stack([m[:,0],f[:,1],m[:,1]],1),np.stack([m[:,2],m[:,1],f[:,2]],1),m]),[np.concatenate([a,(a[u[:,0]]+a[u[:,1]])/2]) for a in arrs]
    p['f'],(p['v'],p['w'])=split(f,[v,p['w']]);p['ft'],(p['vt'],)=split(ft,[p['vt']]);return p
def smooth(p,n=2,k=.5):
    f=p['f'];e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    eu,c=np.unique(np.sort(e,1),axis=0,return_counts=True);edge=np.zeros(len(p['v']),bool);edge[eu[c==1].ravel()]=True
    for _ in range(n):
        S=np.zeros_like(p['v']);C=np.zeros(len(S))
        for a,b in((0,1),(1,0)):np.add.at(S,eu[:,a],p['v'][eu[:,b]]);np.add.at(C,eu[:,a],1)
        q=p['v']+(S/C[:,None]-p['v'])*k;p['v']=np.where(edge[:,None],p['v'],q)
    return p

# ---------- immagini ----------
def img(path,mode='RGBA'):return np.asarray(Image.open(path).convert(mode)).astype(np.float32)/255
def raster(uv,f,attr,size):
    """attributi dei vertici stesi sul foglio UV"""
    H=W=size;o=np.zeros((H,W,attr.shape[-1]),np.float32);hit=np.zeros((H,W),bool);U=uv*[W,-H]+[0,H]
    for t in range(len(f)):
        a=U[f[t]] if f.shape==(len(f),3) else None;x0,y0=np.floor(a.min(0)).astype(int);x1,y1=np.ceil(a.max(0)).astype(int)
        x0,y0=max(0,x0),max(0,y0);x1,y1=min(W-1,x1),min(H-1,y1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9:continue
        l0=((a[1,1]-a[2,1])*(X-a[2,0])+(a[2,0]-a[1,0])*(Y-a[2,1]))/d;l1=((a[2,1]-a[0,1])*(X-a[2,0])+(a[0,0]-a[2,0])*(Y-a[2,1]))/d;l2=1-l0-l1
        m=(l0>-.02)&(l1>-.02)&(l2>-.02)
        if not m.any():continue
        v=l0[...,None]*attr[t,0]+l1[...,None]*attr[t,1]+l2[...,None]*attr[t,2];o[y0:y1+1,x0:x1+1][m]=v[m];hit[y0:y1+1,x0:x1+1][m]=True
    return o,hit
def bleed(a,hit):
    i=ndimage.distance_transform_edt(~hit,return_distances=False,return_indices=True);return a[tuple(i)]
def srgb(c):c=c.lstrip('#');return np.array([int(c[i:i+2],16)/255 for i in(0,2,4)],np.float32)

QUILT=.78  # passo delle trapunte, in decimetri
def quilt_h(y):return np.abs(np.sin(y*math.pi/QUILT))**.55
def garment(p,o):
    """texture del capo: neutra se va tinta nel gioco, con trapunte se e' imbottito"""
    S=1024;d=img(p['dif']);d=np.asarray(Image.fromarray((d*255).astype(np.uint8)).resize((S,S),Image.LANCZOS)).astype(np.float32)/255
    n=np.zeros((S,S,3),np.float32);n[...]=[.5,.5,1]
    if p['nor']:n=np.asarray(Image.open(p['nor']).convert('RGB').resize((S,S),Image.LANCZOS)).astype(np.float32)/255
    arm=p['w'][:,[2,3,4,5]].sum(1,keepdims=True);uv=p['vt']%1.00001;att=np.concatenate([p['v'],arm,p.get('qy',p['v'][:,1])[:,None],p.get('grey',p['v'][:,1]*0)[:,None],p.get('sleeve',p['v'][:,1]*0)[:,None]],1)[p['f']]
    if o.get('gray') or o.get('quilt') or o.get('vest'):
        A,hit=raster(uv[p['ft']].reshape(-1,3,2).reshape(-1,2),np.arange(len(p['f'])*3).reshape(-1,3),att,S);A=bleed(A,hit)
        L=d[...,:3]@[.3,.59,.11];m=max(L[hit].mean(),.02) if hit.any() else .5;w=ndimage.gaussian_filter(hit.astype(np.float32),o.get('flat',45))+1e-3;L=np.clip(L/(ndimage.gaussian_filter(np.where(hit,L,0),o.get('flat',45))/w*.85+m*.15),0,2)
        keep=o.get('keep',.8);L=1+(L-1)*keep;c=np.repeat(L[...,None]*.5,3,2)
        if o.get('quilt') or o.get('vest'):
            y=A[...,4]/o.get('step',1);mask=np.ones((S,S),np.float32)
            if o.get('vest'):mask=1-np.clip((A[...,5]-.5)/.06,0,1)
            q=quilt_h(y);wr=ndimage.gaussian_filter(np.random.RandomState(4).randn(S,S),(5,9))*9;wr*=1-q
            h=(q*o.get('puff',.8)+wr*.10)*mask;gy,gx=np.gradient(ndimage.gaussian_filter(h,1.2));k=9.
            pn=np.dstack([-gx*k,gy*k,np.ones_like(h)]);pn/=np.linalg.norm(pn,axis=2,keepdims=True)
            bn=n*2-1;fl=np.dstack([bn[...,0]*(1-mask*.9)+pn[...,0],bn[...,1]*(1-mask*.9)+pn[...,1],bn[...,2]*pn[...,2]]);fl/=np.linalg.norm(fl,axis=2,keepdims=True);n=fl*.5+.5
            base=np.where(mask[...,None]>.5,.5*(1+(c*2-1)*.15),c);c=base*(1-(1-q[...,None])**2*.4*mask[...,None])
            if o.get('vest'):c=np.where(mask[...,None]>.5,c*2*srgb(o['vest']),c*2*srgb(o['sleeve']));
        if o.get('zip'): # cerniera sul davanti
            z=(A[...,2]>p['zmid'])&(A[...,3]<.2);x=np.abs(A[...,0]);c=c*np.where(z&(x<.11),.72,1)[...,None];t=z&(x<.032);c=np.where(t[...,None],np.where((A[...,1]*22%1>.5)[...,None],.62,.2)*o.get('teeth',1),c)
        if o.get('pocket'): # taschino con cerniera: x, dal basso, dall'alto
            px,y0,y1=o['pocket'];k=(A[...,2]>p['zmid'])&(A[...,3]<.2)&(np.abs(A[...,0]-px)<.035)&(A[...,1]>y0+p['neck'])&(A[...,1]<y1+p['neck']);c=np.where(k[...,None],.03,c)
        if o.get('cuffs'): # polsini scuri
            c=np.where((A[...,6]>o['cuffs'])[...,None],.03+.03*(np.sin(A[...,6]*90)>0)[...,None],c)
        d=np.dstack([np.clip(c,0,1),d[...,3]])
    if o.get('wool'): # panno: pelo corto e irregolare, via le trecce della maglia
        r=np.random.RandomState(9);q=ndimage.gaussian_filter(r.randn(S,S),1.3);q/=q.std();d[...,:3]*=(1+o['wool']*q)[...,None];gy,gx=np.gradient(q);n=np.dstack([-gx*.22,gy*.22,np.ones_like(q)]);n=n/np.linalg.norm(n,axis=2,keepdims=True)*.5+.5
    if 'color' in o:d[...,:3]=np.clip(d[...,:3]*srgb(o['color'])*2,0,1)
    return d,n

def stubble(d,p,mouth,k,color):
    """barba corta dipinta sulla pelle: peli dal disturbo, zona dalla posizione sul viso"""
    T=d.shape[0];d=d.copy();A,hit=raster(p['ft_uv'].reshape(-1,2),np.arange(len(p['f'])*3).reshape(-1,3),p['v'][p['f']],T);A=bleed(A,hit)
    q=A-mouth;x,y,z=np.abs(q[...,0]),q[...,1],q[...,2];st=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
    low=.25+1.1*np.clip(x-.36,0,1)                                  # la guancia resta libera, la basetta sale verso l'orecchio
    m=st(-y+low,0,.12)*st(y,-1.25,-.85)*st(z,-1.35,-1.0)
    m*=(1-np.exp(-((x/.27)**4+(y/.085)**4)))
    r=np.random.RandomState(7).rand(T,T);r=ndimage.gaussian_filter(r,.9);r=(r-r.mean())/r.std();a=np.clip(m*(k+.16*k*r),0,.95)[...,None]
    d[...,:3]=d[...,:3]*(1-a)+srgb(color)*a;return d

# ---------- atlante ----------
def pack(rects,size):
    """rects: [w,h]; scala comune massima, a ripiani"""
    def put(k):
        o=[None]*len(rects);x=y=h=0
        for i in sorted(range(len(rects)),key=lambda i:-rects[i][1]):
            w,q=max(12,int(rects[i][0]*k)),max(12,int(rects[i][1]*k))
            if w>size:return None
            if x+w>size:x=0;y+=h;h=0
            if y+q>size:return None
            o[i]=(x,y,w,q);x+=w;h=max(h,q)
        return o
    a,b=.05,4000
    for _ in range(30):
        m=(a+b)/2
        if put(m):a=m
        else:b=m
    return put(a)
def islands(ft):
    par=np.arange(ft.max()+1)
    def find(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    for a,b,c in ft:
        x=find(a)
        for q in(b,c):par[find(q)]=x
    return np.array([find(a) for a in ft[:,0]])

_b=tri(dict(f=[BF[i] for i in BG['body']],ft=[BFT[i] for i in BG['body']]));SKIN_ISLE=np.zeros(len(BT),int)
SKIN_ISLE[_b['ft'][:,0]]=islands(_b['ft'])
for _k in(1,2):SKIN_ISLE[_b['ft'][:,_k]]=SKIN_ISLE[_b['ft'][:,0]]
print('isole della pelle',[(int(l),int((SKIN_ISLE[_b['ft'][:,0]]==l).sum())) for l in np.unique(SKIN_ISLE[_b['ft'][:,0]])])

# ---------- semplificazione ----------
def decimate(p,ratio):
    me=bpy.data.meshes.new('m');me.from_pydata([tuple(x) for x in p['v']],[],[tuple(int(i) for i in x) for x in p['f']])
    ul=me.uv_layers.new(name='u');ul.data.foreach_set('uv',p['auv'].reshape(-1).astype(np.float32))
    ob=bpy.data.objects.new('m',me);bpy.context.scene.collection.objects.link(ob)
    md=ob.modifiers.new('d','DECIMATE');md.ratio=ratio;md.use_collapse_triangulate=True
    if False:md.use_symmetry=True
    ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ev.to_mesh();m.calc_loop_triangles()
    v=np.array([x.co[:] for x in m.vertices]);f=np.array([t.vertices[:] for t in m.loop_triangles]).reshape(-1,3);L=np.array([t.loops[:] for t in m.loop_triangles]).reshape(-1,3)
    U=np.zeros(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',U);uv=U.reshape(-1,2)[L]
    ev.to_mesh_clear();bpy.data.objects.remove(ob);bpy.data.meshes.remove(me);return v,f,uv
def carry(p,v):
    """pesi e ombra dal modello pieno al punto piu' vicino"""
    T=bvh(p['v'],p['f']);A=np.concatenate([p['w'],p['ao'][:,None],p['n']],1);o=np.zeros((len(v),A.shape[1]))
    for i,x in enumerate(v):
        q,_,t,_=T.find_nearest(Vector(x));a,b,c=p['v'][p['f'][t]];q=np.array(q);n=np.cross(b-a,c-a);d=n@n+1e-12
        u=np.cross(c-b,q-b)@n/d;w=np.cross(a-c,q-c)@n/d;k=np.clip([u,w,1-u-w],0,1);k/=k.sum();o[i]=k@A[p['f'][t]]
    return o[:,:NB],o[:,NB],o[:,NB+1:]

# triangoli per zona ai tre livelli di dettaglio
BUDGET={0:(3600,900,170),1:(2600,900,260),2:(1300,500,160),3:(900,260,60),4:(2200,900,260),5:(500,250,80),6:(200,64,0),7:(500,110,0),8:(500,150,0),9:(700,260,80)}
HERO={0:(9000,2000,300),1:(30000,2200,400),2:(3000,900,220),3:(1800,500,90),4:(3500,1200,300),5:(500,250,80),6:(200,96,0),7:(700,110,0),8:(500,150,0),9:(700,260,80)}
def build(name,c):
    np.random.seed(1);V=body(c['sex'],c.get('age',.2),c.get('muscle',.5),c.get('weight',.5),c.get('height',.5),c.get('race',{'caucasian':1}),c.get('shape',{}),c.get('ages'))
    if c.get('head'):V=big_head(V,c['head'])
    A=lambda p:(f'{SRC}/assets/'+p) if os.path.isdir(f'{SRC}/assets/'+p) else glob.glob(f'{SRC}/packs/*/'+p)[0]
    parts=[];dele=set()
    for zone,path,o in c['wear']:
        p=clo(A(path),V);dele|=set(p['dele'])if o.get('cut',1) else set();p.update(zone=zone,o=o,name=path);p=tri(p)
        if path.startswith('clothes/male_casualsuit') and 'side' in o: # tuta intera: tiene solo la giacca o solo i pantaloni
            pass
        if o.get('push'):p['v']=p['v']+normals(p['v'],p['f'])*o['push']
        if o.get('islands'): # via i pezzetti staccati: nodi, etichette
            L=islands(p['f']);n=np.array([(L==l).sum() for l in L]);p['f'],p['ft']=p['f'][n>o['islands']],p['ft'][n>o['islands']];p=compact(p)
        if o.get('straight'):p=straight(p,o['straight'],joint(V,'pelvis'),joint(V,'neck'))
        if o.get('fit'):k,d=o['fit'];m=p['v'].mean(0);p['v']=m+(p['v']-m)*k+[0,d,0]
        if o.get('top'):k=p['v'][p['f']][:,:,1].max(1)<joint(V,'pelvis')[1]+o['top'];p['f'],p['ft']=p['f'][k],p['ft'][k];p=compact(p) # sotto il giaccone non serve
        if o.get('crop'):k=p['v'][p['f']][:,:,1].min(1)>joint(V,'neck')[1]+o['crop'];p['f'],p['ft']=p['f'][k],p['ft'][k];p=compact(p)
        if o.get('smooth'):p=smooth(p,o['smooth'])
        if o.get('quilt') or o.get('vest'):
            if len(p['v'])<6000:p=smooth(subdivide(p),2)
            arm=p['w'][:,[2,3,4,5]].sum(1);y=p['v'][:,1].copy()
            for k,sd in(((2,3),'r'),((4,5),'l')):
                m=p['w'][:,list(k)].sum(1)>.5;A0,B0=joint(V,sd+'-shoulder'),joint(V,sd+'-hand');u=(B0-A0)/np.linalg.norm(B0-A0);y[m]=((p['v'][m]-A0)@u)
            p['qy']=y;sh=joint(V,'l-shoulder');u=joint(V,'l-hand')-sh;u/=np.linalg.norm(u);q=p['v']*[1,1,1];q[:,0]=np.abs(q[:,0]);p['grey']=np.maximum(np.clip((arm-.35)/.3,0,1),np.clip((q[:,1]-sh[1]-.55)/.2,0,1))if o.get('vest') else y*0;p['zmid']=joint(V,'spine-2')[2]
            n=normals(p['v'],p['f']);k=1-p['grey'] if o.get('vest') else np.where(arm>.5,.8,1)
            p['v']=p['v']+n*((quilt_h(y/o.get('step',1))*o.get('deep',.055)+.02)*k)[:,None]
        if o.get('cuffs') or o.get('pocket'): # quanto si e' avanti lungo il braccio: 0 spalla, 1 polso
            p['zmid']=joint(V,'spine-2')[2];p['neck']=joint(V,'neck')[1];p['sleeve']=np.zeros(len(p['v']))
            for j,sd in(((2,3,16,18),'r'),((4,5,17,19),'l')):
                m=p['w'][:,list(j)].sum(1)>.5;A0,B0=joint(V,sd+'-elbow'),joint(V,sd+'-hand');u=B0-A0;q=p['v']-A0;t=(q@u)/(u@u);m&=np.linalg.norm(q-t[:,None]*u,axis=1)<.75;p['sleeve'][m]=t[m]
        parts.append(p)
        if o.get('pea'):parts+=[lapel(V,o['color']),trims(p,V,o['color'])]
        if o.get('collar'):parts.append(collar(V,o['color']))
        if o.get('pom'):parts.append(pompom(p,*o['pom']))
    # pelle: solo il corpo, senza quello che i vestiti dichiarano coperto
    fb=[i for i in BG['body']];sk=tri(dict(v=V.copy(),vt=BT,f=[BF[i] for i in fb],ft=[BFT[i] for i in fb],w=WM/ WM.sum(1,keepdims=True)))
    k=~np.isin(sk['f'],list(dele)).any(1);sk['f'],sk['ft']=sk['f'][k],sk['ft'][k]
    jaw=np.zeros((len(V),3));i,d=target('expression/units/caucasian/mouth-open');jaw[i]=d
    lid=np.zeros((len(V),3))
    for s in('left','right'):
        i,d=target(f'expression/units/caucasian/eye-{s}-closure');lid[i]+=d
    J={n:joint(V,n) for n in['head','head-2','neck','spine-2','spine-3','spine-4','pelvis','l-eye','r-eye']+[s+'-'+x for s in'rl' for x in['shoulder','elbow','hand','upper-leg','knee','ankle','clavicle','finger-3-1','finger-3-2','finger-3-3','finger-3-4']]}
    # palpebre e mandibola diventano due ossa: peso dallo spostamento della forma, diviso per quello di una rotazione
    eye=(J['l-eye']+J['r-eye'])/2;pv=np.array([0,J['head'][1]+.35,J['head'][2]+.15]) if False else np.array([0,eye[1]-.35,eye[2]-.75])
    r=np.hypot(V[:,1]-eye[1],V[:,2]-eye[2]);rot=np.maximum(r,.08)*.62;wl=np.clip(-lid[:,1]/rot,0,1)*(lid[:,1]<0)
    r=np.hypot(V[:,1]-pv[1],V[:,2]-pv[2]);wj=np.clip(-jaw[:,1]/(np.maximum(r,.2)*.32),0,1)*(jaw[:,1]<0)
    for src,b in((wl,22),(wj,23)):
        h=sk['w'][:,1].copy();sk['w'][:,1]=h*(1-src);sk['w'][:,b]=h*src
    sk.update(zone=0,o={},name='skin',dif=glob.glob(A('skins/'+c['skin'])+'/*[!t][!h]*.png')[0] if 'skinfile' not in c else c['skinfile'],nor=None);sk=compact(sk)
    dfs=[f for f in glob.glob(A('skins/'+c['skin'])+'/*') if f.lower().endswith(('png','jpg')) and not any(x in f for x in('NRM','SPEC','norm','spec'))];sk['dif']=max(dfs,key=os.path.getsize)
    # sotto i vestiti restano solo testa, collo, scollo, mani e polsi
    near=lambda q,r:np.linalg.norm(sk['v']-q,axis=1)<r
    vis=(sk['w'][:,[1,13,16,17,18,19,20,21,22,23]].sum(1)>.15)|near(J['neck'],c.get('open',1.3))|near(J['r-hand'],.9)|near(J['l-hand'],.9)
    k=vis[sk['f']].all(1);sk['f'],sk['ft']=sk['f'][k],sk['ft'][k];sk=compact(sk)
    cl=[p for p in parts if p['zone'] in(1,2,3,9)]
    sk=hide(sk,cl,.9)
    order=[p for p in parts if p['zone'] in(3,2,1,9)]
    for p in list(order):
        over=[q for q in order if q is not p and q['o'].get('lay',{3:0,2:1,1:2,9:1.5}[q['zone']])>p['o'].get('lay',{3:0,2:1,1:2,9:1.5}[p['zone']])]
        if over:hide(p,over,1.1)
    for h in[p for p in parts if p['zone']==4]:
        for t in[p for p in parts if p['zone']==5]:
            T=bvh(t['v'],t['f']);o=J['head-2'];low=t['v'][:,1].min()
            ins=np.array([x[1]>low+.05 and T.ray_cast(Vector(o),Vector((x-o)/np.linalg.norm(x-o)),12)[0] is not None for x in h['v']]);k=~ins[h['f']].any(1);h['f'],h['ft']=h['f'][k],h['ft'][k];compact(h)
    E=tri(clo(A('eyes/low-poly'),V));E.update(zone=6,o={},name='eye',dif=f"{SRC}/assets/eyes/materials/{c.get('eyes','brown')}_eye.png",nor=None)
    parts=[sk,E]+parts
    # ombra ambientale per vertice
    allv=[];allf=[];o=0
    for p in parts:
        if p['zone'] in(4,7) and not p['o'].get('solid'):continue
        allv.append(p['v']);allf.append(p['f']+o);o+=len(p['v'])
    fl=np.array([[-30,V[:,1].min()-.1,-30],[30,V[:,1].min()-.1,-30],[30,V[:,1].min()-.1,30],[-30,V[:,1].min()-.1,30]]);allv.append(fl);allf.append(np.array([[0,2,1],[0,3,2]])+o)
    T=bvh(np.concatenate(allv),np.concatenate(allf));g=(1+5**.5)/2;D=np.array([[math.cos(2*math.pi*i/g)*math.sqrt(1-((i+.5)/48*2-1)**2),(i+.5)/48*2-1,math.sin(2*math.pi*i/g)*math.sqrt(1-((i+.5)/48*2-1)**2)] for i in range(48)])
    for p in parts:
        n=p['n']=normals(p['v'],p['f']);ao=np.zeros(len(n))
        for i,(x,m) in enumerate(zip(p['v'],n)):
            s=t=0
            for d in D:
                k=d@m
                if k<=.05:continue
                t+=k;h=T.ray_cast(Vector(x+m*.03),Vector(d),4.)
                s+=k if h[0] is None else k*min(1,h[3]/4.)**.7
            ao[i]=s/max(t,1e-6)
        p['ao']=np.clip(ao*.5+.6,0,1) if p['zone']==6 else np.clip(ao+.25,0,1) if p['zone']==7 else ao
    # facce sepolte (dietro gli occhi, dentro la testa) via; la bocca resta, si apre parlando
    b=(sk['ao'][sk['f']].max(1)<.03)&(sk['w'][sk['f']][:,:,23].max(1)<.05)
    sk['f'],sk['ft']=sk['f'][~b],sk['ft'][~b]
    lp=target('expression/units/caucasian/mouth-open')[0];MOUTH=(V[7][:]*0+J['head']);fr=V[lp];MOUTH=np.array([0,J['head-2'][1]*0+fr[np.argmax(fr[:,2]*(np.abs(fr[:,0])<.05)*(fr[:,1]<J['l-eye'][1]-.55)*(fr[:,1]>J['l-eye'][1]-.95))][1],J['l-eye'][2]])
    # atlante
    ch=[]
    for p in parts:
        p['uv']=p['vt'][p['ft']];p['ft_uv']=p['uv'].copy();u=p['uv'];u-=np.floor(u.mean(1,keepdims=True)*.99999)
        if p['zone']==0:
            w=p['w'][p['f']].mean(1);L=SKIN_ISLE[p['ft'][:,0]]
            for l in np.unique(L):
                i=np.where(L==l)[0];m=w[i].mean(0);ch.append([p,i,.22 if p['ao'][p['f'][i]].mean()<.12 else c.get('face',2.6) if m[1]+m[13]+m[22]+m[23]>.4 and len(i)>300 else 1.1 if m[16:22].sum()>.3 else .5])
        else:ch.append([p,np.arange(len(p['f'])),p['o'].get('res',{1:1.25,2:.8,3:.8,4:1.25,5:.6,6:4,7:1.6,8:.6,9:.8}[p['zone']])])
    ch2=[]
    for p,i,k in ch:
        u=p['uv'][i].reshape(-1,2);a,b=u.min(0),u.max(0);v3=p['v'][p['f'][i]];area=np.linalg.norm(np.cross(v3[:,1]-v3[:,0],v3[:,2]-v3[:,0]),axis=1).sum()/2
        e,g=p['uv'][i][:,1]-p['uv'][i][:,0],p['uv'][i][:,2]-p['uv'][i][:,0];uvA=np.abs(e[:,0]*g[:,1]-e[:,1]*g[:,0]).sum()/2;dens=math.sqrt(max(area,1e-6)/max(uvA,1e-9))
        ch2.append([p,i,a,b,np.full(2,float(p['o']['patch'])) if p['o'].get('patch') else (b-a)*dens*k])
    # briciole di pelle: tutte a dimensione minima
    S=c.get('size',1024);R=pack([(max(x[4][0],.05),max(x[4][1],.05)) for x in ch2],S);G=4
    col=np.zeros((S,S,4),np.float32);nor=np.zeros((S,S,3),np.float32);nor[...]=[.5,.5,1];tex={}
    for p in parts:p['auv']=np.zeros_like(p['uv'])
    skn=img(glob.glob(f'{SRC}/packs/skins02/skins/mindfront_aksel_skin/*NRM.png')[0],'RGB');skn=(skn-[.5,.5,1])*c.get('pores',.8)+[.5,.5,1]
    for (p,i,a,b,_),(x,y,w,h) in zip(ch2,R):
        if id(p) not in tex:
            if p['zone'] in(1,2,3,5,9):tex[id(p)]=garment(p,p['o'])
            else:
                d=img(p['dif'])
                if p['zone'] in(4,): # capelli: grigi, si tingono nel gioco
                    L=d[...,:3]@np.array([.3,.59,.11],np.float32);sol=(d[...,3]>.5).astype(np.float32);k=d.shape[0]/22;blu=ndimage.gaussian_filter(L*sol,k)/(ndimage.gaussian_filter(sol,k)+1e-3);L=np.clip(.5+(L-blu)/np.maximum(blu,.06)*.42,.06,1);d=np.dstack([L,L,L,d[...,3]])
                    sol=d[...,3]>.35;d[...,:3]=bleed(d[...,:3],sol) if sol.any() else d[...,:3]
                if p['zone']==8:d=d.copy();d[...,3]=(d[...,3]>.75)*1.
                if p['zone']==7:
                    al=np.clip(ndimage.gaussian_filter(d[...,3],d.shape[0]/400)*(2.2 if 'brow' in p['name'] else 1.5),0,1);d=np.dstack([np.full(d.shape[:2]+(3,),.5,np.float32),al])
                if p['zone']==0:
                    lv=c.get('skingain',1.);d[...,:3]=np.clip(d[...,:3]*lv,0,1);d[...,3]=1
                    if c.get('stubble'):d=stubble(d,p,MOUTH,*c['stubble'])
                tex[id(p)]=(d,skn if p['zone']==0 else None)
        d,n=tex[id(p)];H,W=d.shape[:2];G=min(4,w//4,h//4);sx,sy=(w-2*G)/max(b[0]-a[0],1e-6),(h-2*G)/max(b[1]-a[1],1e-6)
        U=((np.arange(w)+.5-G)/sx+a[0]);Vv=((h-np.arange(h)-.5-G)/sy+a[1])
        # campionamento per area: prima si riduce la sorgente alla scala giusta
        k=min(32,max(1,int(min(W/sx,H/sy))));dd=d if k<2 else np.dstack([ndimage.uniform_filter(d[...,q],k,mode='wrap') for q in range(4)]) if False else (d if k<2 else tex.setdefault((id(p),k),np.dstack([ndimage.uniform_filter(d[...,q],k,mode='nearest') for q in range(4)])))
        X,Y=np.meshgrid((U*W-.5),((1-Vv)*H-.5));smp=lambda t,m:np.dstack([ndimage.map_coordinates(t[...,q],[Y,X],order=1,mode=m) for q in range(t.shape[2])])
        col[y:y+h,x:x+w]=smp(dd,'nearest')
        if n is not None:
            Hn,Wn=n.shape[:2];X,Y=np.meshgrid((U*Wn-.5),((1-Vv)*Hn-.5));nor[y:y+h,x:x+w]=smp(ndimage.uniform_filter(n,(max(1,k*Hn//H),max(1,k*Wn//W),1)),'nearest')
        u=p['uv'][i];p['auv'][i]=np.stack([(x+G+(u[...,0]-a[0])*sx)/S,1-(y+h-G-(u[...,1]-a[1])*sy)/S],-1)
    os.makedirs(OUT,exist_ok=True)
    Image.fromarray((np.clip(col,0,1)*255+.5).astype(np.uint8)).save(f'{OUT}/{name}.webp',quality=c.get('q',82),alpha_quality=70,exact=True,method=6)
    N2=Image.fromarray((np.clip(nor,0,1)*255+.5).astype(np.uint8)).resize((c.get('nsize',512),)*2,Image.LANCZOS);N2.save(f'{OUT}/{name}-n.webp',quality=80,method=6)
    # scala: anca a 0,85 m dalla caviglia, come nelle animazioni
    leg=np.mean([np.linalg.norm(J[s+'-upper-leg']-J[s+'-knee'])+np.linalg.norm(J[s+'-knee']-J[s+'-ankle']) for s in'rl']);sc=.85/leg
    hip=(J['l-upper-leg']+J['r-upper-leg'])/2;org=np.array([0,hip[1],hip[2]]);tr=lambda q:(np.asarray(q)-org)*sc+[0,.9,0]
    sole=min((p['v'][:,1].min() for p in parts))
    # telaio di riposo di ogni osso: posizione e rotazione che porta -y lungo l'arto
    def al(d):
        d=d/np.linalg.norm(d);a=np.array([0,-1.,0]);v=np.cross(a,d);k=a@d;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+k)
    P=[None]*NB;I3=np.eye(3);Ro=[I3]*NB
    P[0]=np.array([0,.93,0]);P[1]=tr(J['head']);P[12]=np.array([0,.9,0]);P[13]=tr(J['neck']);P[22]=tr(eye);P[23]=tr(pv)
    for s,k in(('r',0),('l',1)):
        g=lambda n:tr(J[s+'-'+n]);P[2+2*k]=g('shoulder');Ro[2+2*k]=al(g('elbow')-g('shoulder'));P[3+2*k]=g('elbow');Ro[3+2*k]=al(g('hand')-g('elbow'))
        P[6+3*k]=g('upper-leg');Ro[6+3*k]=al(g('knee')-g('upper-leg'));P[7+3*k]=g('knee');Ro[7+3*k]=al(g('ankle')-g('knee'));P[8+3*k]=g('ankle')
        P[14+k]=g('clavicle');P[16+k]=g('hand');Ro[16+k]=Ro[3+2*k]
        P[18+k]=g('finger-3-1');Ro[18+k]=al(g('finger-3-2')-g('finger-3-1'));P[20+k]=g('finger-3-2');Ro[20+k]=al(g('finger-3-3')-g('finger-3-2'))
    # livelli di dettaglio
    blob=b'';lods=[];SM=set((4,7,8))
    for lv,k in enumerate((0,1,2)):
        VV=[];II=[];o=0
        for p in parts:
            z=p['zone']
            if lv and p['name'].startswith('eyelashes'):continue
            if lv==2 and z in(7,6,8):continue
            r=min(1,(HERO if c.get('full') or name=='hero' else BUDGET)[z][lv]*p['o'].get('lod',1)/len(p['f']))
            v,f,uv=(p['v'],p['f'],p['auv']) if r>=1 else decimate(p,r)
            if not len(f):continue
            w,ao,n0=carry(p,v);n=normals(v,f)
            if lv:n=n0/(np.linalg.norm(n0,axis=1,keepdims=True)+1e-9)
            if z==4: # i capelli prendono luce come una massa, non come fogli
                q=v-J['head-2'];q[:,1]*=.8;q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-9;n=n*.35+q*.65;n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
            t4=np.argsort(-w,1)[:,:4];w4=np.take_along_axis(w,t4,1);w4/=w4.sum(1,keepdims=True)
            fi=f.reshape(-1);u=uv.reshape(-1,2);key=np.concatenate([fi[:,None],np.round(u*4096)],1);_,a,b=np.unique(key,axis=0,return_index=True,return_inverse=True);b=b.reshape(-1);q=fi[a]
            wi=np.round(w4[q]*255).astype(int);wi[:,0]+=255-wi.sum(1)
            pos=np.round(tr(v[q])*8192).astype(np.int16);rec=np.zeros(len(q),dtype=[('p','<i2',3),('z','u1'),('a','u1'),('n','i1',4),('uv','<u2',2),('j','u1',4),('w','u1',4)])
            rec['p']=pos;rec['z']=z;rec['a']=np.clip(ao[q]*255,0,255);rec['n'][:,:3]=np.round(n[q]*127);rec['uv']=np.round(np.clip(u[a],0,1)*65535);rec['j']=t4[q];rec['w']=wi
            VV.append(rec);II.append(b+o);o+=len(q)
        R0=np.concatenate(VV);I0=np.concatenate(II).astype('<u2');assert o<65536
        lods.append([len(blob),len(R0),len(I0)]);blob+=b''.join(R0[k].tobytes() for k in('n','uv','j','w','p','z','a'))+I0.tobytes();blob+=b'\0'*(-len(blob)%4)
    open(f'{OUT}/{name}.bin','wb').write(blob)
    top=max(tr(sk['v'])[:,1].max(),0)
    print(name,'altezza',round(float(top-tr([0,sole,0])[1]),3),'triangoli',[l[2]//3 for l in lods],'bin',len(blob)//1024,'KB','webp',os.path.getsize(f'{OUT}/{name}.webp')//1024,os.path.getsize(f'{OUT}/{name}-n.webp')//1024,flush=True)
    r=lambda a:[round(float(x),4) for x in np.asarray(a).reshape(-1)]
    return dict(lods=lods,pos=[r(p) for p in P],rot=[0 if R is I3 else r(R) for R in Ro],sole=round(float(-tr([0,sole,0])[1]),4),k=round(c['alt']/float(top-tr([0,sole,0])[1]),3),sex=c['sex'][0],**c.get('info',{}))

exec(open(os.path.join(HERE,'people-cast.py')).read())
if __name__=='__main__':
    for n in [] if ONLY==['indice'] else ONLY or CAST:
        json.dump(build(n,CAST[n]),open(f'{OUT}/{n}.json','w'))
    DATA=os.path.join(HERE,'..','people-data.js');old=open(DATA).read() if os.path.exists(DATA) else ''
    D=json.loads(old[old.index('{'):old.rindex(';')]) if '{' in old else {} # chi non si rigenera resta com'e'
    for n in CAST:
        if os.path.exists(f'{OUT}/{n}.json'):D[n]=json.load(open(f'{OUT}/{n}.json'))
    open(DATA,'w').write('// Generato da tools/build-people.py con MakeHuman (CC0). Crediti dei vestiti nel README.\nconst PEOPLE='+json.dumps({n:D[n] for n in CAST if n in D},separators=(',',':'))+';\n')
