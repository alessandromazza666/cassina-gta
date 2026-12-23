"""Converte le clip di Quaternius Universal Animation Library (CC0) per i personaggi di people.js.
Uso: python3 tools/retarget.py AnimationLibrary_Godot_Standard.gltf  ->  scrive anim.js"""
import json, sys, os, numpy as np
src=sys.argv[1]; J=json.load(open(src)); BIN=open(os.path.join(os.path.dirname(src),J['buffers'][0]['uri']),'rb').read()
def acc(i):
    a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    assert a['componentType']==5126
    return np.frombuffer(BIN,'<f4',a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n).astype(float)
N=J['nodes']; name={n['name']:i for i,n in enumerate(N)}; par={c:i for i,n in enumerate(N) for c in n.get('children',[])}
def qm(q):
    x,y,z,w=q/np.linalg.norm(q); return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def mq(m):
    K=np.array([[m[0,0]-m[1,1]-m[2,2],0,0,0],[m[0,1]+m[1,0],m[1,1]-m[0,0]-m[2,2],0,0],[m[0,2]+m[2,0],m[1,2]+m[2,1],m[2,2]-m[0,0]-m[1,1],0],[m[2,1]-m[1,2],m[0,2]-m[2,0],m[1,0]-m[0,1],m.trace()]])/3
    return np.linalg.eigh(K)[1][:,-1]
clips={}
for a in J['animations']:
    ch={}
    for c in a['channels']:
        s=a['samplers'][c['sampler']]; t=acc(s['input'])[:,0]; v=acc(s['output'])
        if s.get('interpolation')=='CUBICSPLINE': v=v[1::3]
        ch[(c['target']['node'],c['target']['path'])]=(t,v)
    clips[a['name']]=ch
def pose(ch,t):
    R,P={},{}
    def val(i,p,d):
        if (i,p) not in ch: return np.array(N[i].get(p,d),float)
        T,v=ch[(i,p)]; k=min(max(np.searchsorted(T,t)-1,0),len(T)-1); m=min(k+1,len(T)-1); f=0 if T[m]==T[k] else min(1,max(0,(t-T[k])/(T[m]-T[k])))
        a,b=v[k],v[m]
        if p=='rotation' and a@b<0: b=-b
        return a+(b-a)*f
    def go(i):
        if i in R: return
        r,p,s=qm(val(i,'rotation',[0,0,0,1])),val(i,'translation',[0,0,0]),1
        if i in par: go(par[i]); q=par[i]; R[i]=R[q]@r; P[i]=P[q]+R[q]@p
        else: R[i],P[i]=r,p
    for i in range(len(N)): go(i)
    return {n:R[i] for n,i in name.items()},{n:P[i] for n,i in name.items()}
u=lambda v:v/np.linalg.norm(v)
R0,P0=pose(clips['A_TPose'],0)
print('T-pose: anca',P0['DEF-hips'].round(2),'braccio sx',u(P0['DEF-forearm.L']-P0['DEF-upper_arm.L']).round(2),'piede sx',P0['DEF-foot.L'].round(2),'punta',P0['DEF-toe.L'].round(2))
def rz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def align(M,d): # ruota M quanto basta perche' il suo -y punti lungo d
    a=-M[:,1]; v=np.cross(a,d); c=a@d
    if np.linalg.norm(v)<1e-6: return M
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return (np.eye(3)+K+K@K/(1+c))@M
TH,SH=.43,.42; leg0=np.linalg.norm(P0['DEF-shin.L']-P0['DEF-thigh.L'])+np.linalg.norm(P0['DEF-foot.L']-P0['DEF-shin.L']); K=(TH+SH)/leg0
SOLE=[np.array([0,-.05,.18]),np.array([0,-.05,-.08])]
def frame(ch,t):
    R,P=pose(ch,t); D=lambda b:R[b]@R0[b].T; o=[]
    up=u(P['DEF-neck']-P['DEF-hips']); up0=u(P0['DEF-neck']-P0['DEF-hips']); x=P['DEF-upper_arm.L']-P['DEF-upper_arm.R']
    x=u(x-up*(x@up)); B=np.stack([x,up,np.cross(x,up)],1); o+=[B,B.T@D('DEF-head')]
    for s,a in(('R',-np.pi/2),('L',np.pi/2)):
        U=align(D('DEF-upper_arm.'+s)@rz(a),u(P['DEF-forearm.'+s]-P['DEF-upper_arm.'+s])); F=align(D('DEF-forearm.'+s)@rz(a),u(P['DEF-hand.'+s]-P['DEF-forearm.'+s])); o+=[B.T@U,U.T@F]
    low=[];foot=[]
    for s,sx in(('R',-1),('L',1)):
        T=align(D('DEF-thigh.'+s),u(P['DEF-shin.'+s]-P['DEF-thigh.'+s])); S=align(D('DEF-shin.'+s),u(P['DEF-foot.'+s]-P['DEF-shin.'+s])); F=D('DEF-foot.'+s); o+=[T,T.T@S,S.T@F]
        an=T@[0,-TH,0]+S@[0,-SH,0]; low.append(min((an+F@q)[1] for q in SOLE)); foot.append(an)
    src=min(min(P['DEF-foot.'+s][1]-P0['DEF-foot.'+s][1],P['DEF-toe.'+s][1]-P0['DEF-toe.'+s][1]) for s in'RL')
    h=(P['DEF-hips']-P0['DEF-hips'])*K; y=max(0,src)*K-min(low)
    return [mq(m) for m in o],[h[0],y,h[2]],foot,low
out={}
def bake(key,clip,n=None,fps=20,t0=0,t1=1,cycle=False):
    ch=clips[clip]; dur=max(t[-1] for t,_ in ch.values()); a,b=dur*t0,dur*t1; n=n or max(2,int((b-a)*fps)); loop=clip.endswith('Loop'); ts=[a+(b-a)*i/(n if loop else n-1) for i in range(n)]
    fr=[frame(ch,t) for t in ts]; sp=0
    if cycle:
        L=np.array([f[2][1][2] for f in fr]); k=int(L.argmax()); fr=fr[k:]+fr[:k]; dt=(b-a)/n; v=[]
        for s in(0,1):
            z=np.array([f[2][s][2] for f in fr]); y=np.array([f[1][1]+f[3][s] for f in fr]); dz=(np.roll(z,-1)-np.roll(z,1))/(2*dt)
            # piede a terra e circa sotto il bacino: la sua velocita' all'indietro e' quella del passo
            c=[-d for d,yy,zz in zip(dz,y,z) if yy<.035 and abs(zz)<.16 and d<0] or [-dz.min()]; v+=c; print('  escursione piede',round(z.max()-z.min(),2),'altezza minima',y.min().round(3),'campioni',np.round(c,1))
        sp=float(np.median(v))
    Q=[]; prev=None
    for q,p,_,_ in fr:
        if prev is not None: q=[a if a@b>=0 else -a for a,b in zip(q,prev)]
        prev=q; Q.append([int(round(c*1000)) for a in q for c in a]+[int(round(c*1000)) for c in p])
    out[key]={'d':round(b-a,3),'v':round(sp,2),'f':Q}; print(key,clip,'durata',round(b-a,2),'fotogrammi',n,'velocita',round(sp,2),'bacino',round(np.mean([f[1][1] for f in fr]),3))
bake('idle','Idle_Loop',fps=12); bake('talk','Idle_Talking_Loop',fps=15); bake('walk','Walk_Loop',28,cycle=True); bake('jog','Jog_Fwd_Loop',28,cycle=True); bake('sprint','Sprint_Loop',28,cycle=True)
bake('air','Jump_Loop',fps=12); bake('land','Jump_Land',fps=24); bake('dance','Dance_Loop',fps=20)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','anim.js'),'w').write('// Generato da tools/retarget.py. Movimenti: Universal Animation Library (Standard) di Quaternius, CC0 1.0 - https://quaternius.com\n// Ogni fotogramma: 12 quaternioni (busto, testa, braccia, gambe) e posizione del bacino, per 1000\nconst ANIM='+json.dumps(out,separators=(',',':')).replace('},','},\n')+';\n')
