// Personaggi. Fronte = +z. Part modella ad anelli gli oggetti semplici (passeggini)
function Part(){this.g=[]}
Part.prototype.add=function(g,color){g=g.index?g.toNonIndexed():g;const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){col.set(typeof color=='function'?color(p.getX(i),p.getY(i),p.getZ(i)):color);c.push(col.r,col.g,col.b)}this.g.push([p.array,g.attributes.normal.array,c]);return this};
// anelli: [y, raggio x, raggio z, centro x, centro z]; q>1 squadra la sezione
Part.prototype.loft=function(color,rings,seg=14,q=1){const v=[],ix=[];rings.forEach(([y,rx,rz,cx=0,cz=0])=>{for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),c=Math.cos(a),f=n=>Math.sign(n)*Math.pow(Math.abs(n),1/q);v.push(cx+f(s)*rx,y,cz+f(c)*rz)}});
  const up=rings.at(-1)[0]>rings[0][0];for(let r=0;r<rings.length-1;r++)for(let i=0;i<seg;i++){const a=r*seg+i,b=r*seg+(i+1)%seg,c=a+seg,d=b+seg;up?ix.push(a,b,d,a,d,c):ix.push(a,d,b,a,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return this.add(g,color)};
Part.prototype.ell=function(color,x,y,z,a,b,c,w=12,h=9){const g=new THREE.SphereGeometry(1,w,h);g.scale(a,b,c);g.translate(x,y,z);return this.add(g,color)};
Part.prototype.box=function(color,x,y,z,a,b,c){const g=new THREE.BoxGeometry(a,b,c);g.translate(x,y,z);return this.add(g,color)};
const bodyMat=new THREE.MeshLambertMaterial({vertexColors:true});
Part.prototype.mesh=function(parent){const n=this.g.reduce((s,a)=>s+a[0].length,0),P=new Float32Array(n),N=new Float32Array(n),K=new Float32Array(n);let o=0;for(const[p,m,c]of this.g){P.set(p,o);N.set(m,o);K.set(c,o);o+=p.length}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(K,3));const m=new THREE.Mesh(g,bodyMat);m.castShadow=m.receiveShadow=true;parent.add(m);return m};
const shade=(c,k)=>'#'+new THREE.Color(c).multiplyScalar(k).getHexString();

/* ---- personaggi: corpi, visi e vestiti di MakeHuman, preparati da tools/build-people.py ----
   Le 12 articolazioni J restano quelle delle animazioni; bacino, collo, clavicole, mani, dita,
   palpebre e mandibola si ricavano da loro un attimo prima di disegnare. */
const peopleStore=(()=>{
  const all={},depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),load=new THREE.TextureLoader();
  const small=matchMedia('(pointer:coarse)').matches;
  function get(name){
    if(all[name])return all[name];
    const D=PEOPLE[name],s=all[name]={D,lod:null,wait:[],map:null,nor:null};
    const pic=(f,c)=>{const t=load.load('people/'+f+'.webp');t.anisotropy=small?2:4;if(c)t.colorSpace=THREE.SRGBColorSpace;return t};
    s.map=pic(name,true);s.nor=pic(name+'-n',false);
    s.inv=D.pos.map((p,i)=>{const m=new THREE.Matrix4(),r=D.rot[i];if(r)m.set(r[0],r[1],r[2],0,r[3],r[4],r[5],0,r[6],r[7],r[8],0,0,0,0,1);return m.setPosition(...p).invert()});
    fetch('people/'+name+'.bin').then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)).then(b=>{
      s.lod=D.lods.map(([o,n,m])=>{const g=new THREE.BufferGeometry(),A=(T,k,norm)=>{const a=new T(b,o,n*k);o+=a.byteLength;return new THREE.BufferAttribute(a,k,norm)};
        g.setAttribute('normal',A(Int8Array,4,true));g.setAttribute('uv',A(Uint16Array,2,true));g.setAttribute('skinIndex',A(Uint8Array,4));g.setAttribute('skinWeight',A(Uint8Array,4,true));
        const q=new Int16Array(b,o,n*3),p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=q[i]/8192;o+=n*6;g.setAttribute('position',new THREE.BufferAttribute(p,3));
        const za=new Uint8Array(n*4),z=new Uint8Array(b,o,n*2);for(let i=0;i<n;i++){za[i*4]=z[i];za[i*4+1]=z[n+i]}o+=n*2;g.setAttribute('za',new THREE.BufferAttribute(za,4));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,o,m),1));
        if(!s.eye){ // centro del bulbo, attorno a cui gira lo sguardo
          const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<n;i++)if(z[i]==6&&p[i*3]>0)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[i*3+k]);hi[k]=Math.max(hi[k],p[i*3+k])}
          s.eye=hi[0]>0?lo.map((v,k)=>(v+hi[k])/2):[.03,D.pos[22][1],D.pos[22][2]]}
        return g});
      s.wait.forEach(f=>f());s.wait=null;
    }).catch(e=>console.error('personaggio',name,e));
    return s;
  }
  // zone: 0 pelle, 1 sopra, 2 pantaloni, 3 scarpe, 4 capelli, 5 cappello, 6 occhi, 7 ciglia, 8 occhiali, 9 maglia sotto il cappotto
  const ROUGH=[.56,.92,.94,.62,.5,.95,.12,.8,.3,.95];
  // Mimica e stoffa si muovono nel vertice, prima dello scheletro: nessun osso e nessun file in più.
  // face: sorriso, sopracciglia su, fronte aggrottata, occhi lontani = 0; gaze: sguardo; cloth: ritardo x/z, passo, tempo
  const LIVE=`
    if(face.w>.5&&zi!=8&&position.y>eye.y-.16&&position.z>eye.z-.045){
      float f=face.w,ax=abs(position.x),sx=sign(position.x),y=position.y-eye.y;
      if(zi==6){
        vec3 c=vec3(sx*eye.x,eye.yz),d=position-c;float a=gaze.x,b=gaze.y;
        d.xz=vec2(d.x*cos(a)+d.z*sin(a),d.z*cos(a)-d.x*sin(a));d.yz=vec2(d.y*cos(b)+d.z*sin(b),d.z*cos(b)-d.y*sin(b));transformed=c+d;
      }else{
        #define SPOT(px,py,r) exp(-((ax-(px)*f)*(ax-(px)*f)+(y-(py)*f)*(y-(py)*f))/((r)*(r)*f*f))
        float corner=SPOT(.027,-.068,.015),cheek=SPOT(.04,-.036,.02),brow=SPOT(.03,.021,.017),inner=SPOT(.012,.018,.012);
        transformed+=f*face.x*(corner*vec3(sx*.0055,.0075,-.003)+cheek*vec3(sx*.001,.0035,.003));
        transformed.y+=f*(face.y*brow*.0065-face.z*inner*.006);transformed.x-=f*sx*face.z*inner*.0035;
        transformed+=f*face.z*corner*vec3(0.,-.004,0.);
      }
    }
    if(cloth.w>0.&&(zi==1||zi==9||zi==2)){
      float trunk=1.-smoothstep(.2,.3,abs(position.x)),hem=zi==2?0.:smoothstep(1.2,.5,position.y)*trunk;
      vec2 drag=cloth.xy*hem;drag.y+=hem*.006*sin(cloth.w*1.7+position.x*9.);
      drag-=min(dot(drag,normal.xz),0.)*normal.xz; // la stoffa si stacca dal corpo, non ci entra
      transformed.xz+=drag;transformed+=normal*hem*.008;
      float limb=zi==2?smoothstep(.62,.2,position.y):.55;
      transformed+=normal*limb*cloth.z*.0035*(1.+sin(position.y*41.+position.x*23.+position.z*17.-cloth.w*11.));
    }`;
  function skinMaterial(s,tint){
    const m=new THREE.MeshStandardMaterial({map:s.map,normalMap:s.nor,alphaTest:.3,alphaToCoverage:true,side:THREE.DoubleSide,metalness:0});
    const T=ROUGH.map((_,i)=>new THREE.Color(tint[i]||'#fff'));
    const live=m.userData.live={face:{value:new THREE.Vector4()},gaze:{value:new THREE.Vector2()},cloth:{value:new THREE.Vector4()},eye:{value:new THREE.Vector3(.03,1.6,.12)}};
    m.onBeforeCompile=u=>{
      Object.assign(u.uniforms,live);u.uniforms.tint={value:T};u.uniforms.gloss={value:ROUGH};
      u.vertexShader='attribute vec4 za;uniform vec4 face,cloth;uniform vec2 gaze;uniform vec3 eye;uniform vec3 tint[10];uniform float gloss[10];varying vec3 vTint;varying vec3 vZ;\n'+u.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nint zi=int(za.x+.5);vTint=tint[zi];vZ=vec3(za.y/255.,gloss[zi],zi==0?1.:0.);'+LIVE);
      u.fragmentShader='varying vec3 vTint;varying vec3 vZ;\n'+u.fragmentShader
        .replace('#include <color_fragment>','diffuseColor.rgb*=vTint;')
        .replace('#include <roughnessmap_fragment>','float roughnessFactor=vZ.y;')
        // la pelle lascia passare un po' di luce rossa dove passa dal sole all'ombra
        .replace('#include <aomap_fragment>','float occ=mix(1.,vZ.x,.85);reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=occ;reflectedLight.directDiffuse*=mix(1.,vZ.x,.25);reflectedLight.indirectDiffuse+=vZ.z*diffuseColor.rgb*vec3(.10,.028,.016)*occ;');
    };
    m.customProgramCacheKey=()=>'personaggio';return m;
  }
  return{get,skinMaterial,depth};
})();
// Espressione, sguardo e inerzia dei vestiti di una persona, un attimo prima di disegnarla
function enliven(g,dt){
  const L=g.skin.material.userData.live,t=g.t,s=peopleStore.get(g.who),k=1-Math.exp(-dt*7),F=L.face.value,c=L.cloth.value;
  if(s.eye)L.eye.value.fromArray(s.eye);
  F.w=g.lod==0?1/s.D.k:0;
  // il vestito insegue il corpo con una molla: resta indietro quando si parte, va avanti quando ci si ferma
  const S=Math.sin(g.rotation.y),C=Math.cos(g.rotation.y),p=g.position,l=g.last||(g.last={x:p.x,z:p.z,vx:0,vz:0,lx:0,lz:0,ux:0,uz:0});
  if(dt>.0005&&dt<.2){
    let vx=(p.x-l.x)/dt,vz=(p.z-l.z)/dt;if(Math.hypot(vx,vz)>12)vx=vz=0;
    const fx=vx*C-vz*S,fz=vx*S+vz*C,h=Math.min(dt,.033);
    l.ux+=((-fx*.011-l.lx)*90-l.ux*9)*h;l.uz+=((-fz*.011-l.lz)*90-l.uz*9)*h;
    l.lx=Math.max(-.07,Math.min(.07,l.lx+l.ux*h));l.lz=Math.max(-.08,Math.min(.05,l.lz+l.uz*h));l.v=Math.hypot(vx,vz)}
  l.x=p.x;l.z=p.z;const calm=g.dead?0:1;c.set(l.lx*calm,l.lz*calm,Math.min(1,(l.v||0)/5)*calm,g.dead?0:t+1);
  if(!F.w)return;
  const talk=g.w.talk||0,mood=Math.sin(t*.31+g.blink*2.1),hurt=g.recoil||g.dead,scared=g.scared;
  const smile=hurt||scared?0:talk?.35+.55*Math.max(0,Math.sin(t*.73+g.blink*4)):Math.max(0,mood)*.4;
  const up=scared?1:hurt?0:talk?Math.max(0,Math.sin(t*2.1+g.blink))**3*.9:Math.max(0,Math.sin(t*.47+g.blink*5))**6*.6;
  const knit=hurt?1:g===hero&&(l.v||0)>4.5?.55:Math.max(0,-mood-.6);
  F.x+=(smile-F.x)*k;F.y+=(up-F.y)*k;F.z+=(knit-F.z)*k;
  // chi ti ha davanti ti guarda; altrimenti gli occhi vagano a scatti
  let gx=0,gy=0;const dx=P.x-p.x,dz=P.z-p.z,near=Math.hypot(dx,dz);
  if(g!==hero&&!g.dead&&near<6&&near>.3){const a=Math.atan2(dx,dz)-g.rotation.y;gx=Math.atan2(Math.sin(a),Math.cos(a))}
  if(g===hero||near>=6||Math.abs(gx)>1.1){const n=Math.floor(t*.8+g.blink);gx=Math.sin(n*12.7)*.28;gy=Math.sin(n*7.3)*.1}
  const q=1-Math.exp(-dt*22),G=L.gaze.value;G.x+=(Math.max(-.5,Math.min(.5,gx))-G.x)*q;G.y+=(gy-G.y)*q;
}
const CAST=Object.keys(PEOPLE).filter(n=>!['hero','lilla','leo'].includes(n));let castNext=0;
const HELP=(()=>{const I=new THREE.Quaternion(),q=new THREE.Quaternion(),e=new THREE.Euler();
  // ossa di raccordo, dalla posa corrente
  return function(g){
    const J=g.J,X=g.X,dead=g.dead;
    // il bacino segue il busto a meta', il collo divide la rotazione con la testa, le spalle seguono il braccio
    if(!dead)X[0].quaternion.copy(J[0].quaternion).invert().slerp(I,.55);
    X[1].quaternion.slerpQuaternions(I,J[1].quaternion,.5);
    X[2].quaternion.slerpQuaternions(I,J[2].quaternion,.16);X[3].quaternion.slerpQuaternions(I,J[4].quaternion,.16);
    for(const s of[0,1]){const w=s?-1:1,c=g.fist;X[4+s].quaternion.setFromEuler(e.set(.04,g.grip?0:-w*.95*(1-c),0));X[6+s].quaternion.setFromEuler(e.set(g.grip?1:.3+1.15*c,0,0));X[8+s].quaternion.setFromEuler(e.set(g.grip?1.2:.42+1.25*c,0,0))}
    // battito delle palpebre e bocca di chi parla
    const t=g.t,b=dead?.55:Math.max(0,1-Math.abs(((t+g.blink)%g.blinkEvery)-.09)/.09);
    const talk=dead?.5:(g.w.talk||0)*Math.max(0,.55*Math.sin(t*9+g.blink)+.45*Math.sin(t*14.3))*Math.max(0,Math.sin(t*.9+g.blink*3));
    X[10].quaternion.setFromEuler(e.set(b*.62,0,0));X[11].quaternion.setFromEuler(e.set(talk*.16,0,0));
    for(const x of X){x.updateMatrix();x.matrixWorld.multiplyMatrices(x.parent.matrixWorld,x.matrix)}
  }})();
function person(o){
  const name=o.hero?o.model||'hero':o.model||CAST[castNext++%CAST.length]||'hero',s=peopleStore.get(name),D=s.D,g=new THREE.Group(),V=i=>new THREE.Vector3(...D.pos[i]),d=(a,b)=>V(a).distanceTo(V(b));
  const jn=(p,x,y,z=0)=>{const j=new THREE.Group(),f=new THREE.Object3D();j.position.set(x,y,z);p.add(j);
    // impatto.js schiaccia le parti scalando la «mesh» del giunto: qui e' il perno dell'osso
    f.isMesh=true;f.visible=false;j.add(f);j.f=f;return j};
  const body=jn(g,...D.pos[0]),at=i=>V(i).sub(V(0)).toArray(),head=jn(body,...at(1)),A=[],L=[];
  for(const k of[0,1]){const a=jn(body,...at(2+2*k)),f=jn(a,0,-d(2+2*k,3+2*k));A.push(a,f);
    const h=jn(g,...D.pos[6+3*k]),n=jn(h,0,-d(6+3*k,7+3*k)),t=jn(n,0,-d(7+3*k,8+3*k));L.push(h,n,t)}
  const J=g.J=[body,head,...A,...L],X=g.X=[],ex=(p,x)=>{const b=new THREE.Object3D();b.position.set(...x);b.parent=p;X.push(b);return b};
  ex(body.f,at(12));ex(body.f,at(13));ex(body.f,at(14));ex(body.f,at(15));
  const h0=ex(J[3].f,[0,-d(3,16),0]),h1=ex(J[5].f,[0,-d(5,17),0]),f0=ex(h0,[0,-d(16,18),0]),f1=ex(h1,[0,-d(17,19),0]);ex(f0,[0,-d(18,20),0]);ex(f1,[0,-d(19,21),0]);
  const hd=i=>V(i).sub(V(1)).toArray();ex(head.f,hd(22));ex(head.f,hd(23));
  g.body=body;g.ph=rnd();g.t=rnd()*9;g.w={idle:1};g.hips=[D.pos[6][0],D.pos[9][0]];g.lift=D.sole-.05;g.fist=0;g.blink=castNext*1.37%5;g.blinkEvery=2.6+castNext*.77%2.4;
  // il pugno si chiude davvero: combat.js continua a chiederlo come scala della mano
  const fist={setScalar(){g.fist=0},set(x){g.fist=Math.min(1,(x-1)/.55)}};J[3].hand=J[5].hand={scale:fist};
  g.scale.setScalar(D.k*(o.hero?1:.97+rnd()*.06));
  const bones=[...J.map(j=>j.f),...X],sk=new THREE.Skeleton(bones,s.inv),up=sk.update.bind(sk);sk.update=()=>{if(g.hold)return;HELP(g);up()};
  const tint=o.tint||(D.tints?D.tints[Math.floor(castNext/CAST.length)%D.tints.length]:{});
  const m=new THREE.SkinnedMesh(new THREE.BufferGeometry(),peopleStore.skinMaterial(s,tint));
  m.bind(sk,new THREE.Matrix4());m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.35);m.customDepthMaterial=peopleStore.depth;m.castShadow=m.receiveShadow=true;m.visible=false;g.add(m);g.skin=m;g.lod=-1;
  g.detail=k=>{if(s.lod&&k!==g.lod){g.lod=k;m.geometry=s.lod[k];m.visible=true}};
  const ready=()=>g.detail(o.hero?0:2);s.lod?ready():s.wait.push(ready);
  g.who=name;scene.add(g);return g}
// Dettaglio secondo la distanza; il protagonista resta sempre al massimo
const PEOPLE_NEAR=matchMedia('(pointer:coarse)').matches?[7,20,45]:[10,28,75];
function personDetail(g){if(g===hero)return;const d=cam.position.distanceTo(g.position),h=g.lod==0?1:0;g.detail(d<PEOPLE_NEAR[0]+h?0:d<PEOPLE_NEAR[1]+(g.lod<2?2:0)?1:2);g.skin.castShadow=d<PEOPLE_NEAR[2]}

/* ---- animazioni: miscela di clip (anim.js) ---- */
for(const k in ANIM){const c=ANIM[k];c.n=c.f.length;c.f=c.f.map(f=>Float32Array.from(f,v=>v/1000))}
// Chi sta fermo o chiacchiera tiene i piedi sotto il bacino e le braccia lungo i fianchi
for(const k of['idle','talk'])for(const f of ANIM[k].f){
  const ease=(j,x,y,z)=>{const q=j*4;f[q]*=x;f[q+1]*=y;f[q+2]*=z;const l=Math.hypot(f[q],f[q+1],f[q+2],f[q+3]);for(let i=0;i<4;i++)f[q+i]/=l};
  for(const h of[6,9]){ease(h,.3,.3,.32);ease(h+1,.3,.3,.3);ease(h+2,.3,.6,.32)}
  ease(0,.6,.45,.6);ease(1,.7,.5,.7);if(k=='idle')for(const a of[2,4]){ease(a,.5,.6,.5);ease(a+1,.55,.5,.5)}
  f[49]+=(.895-f[49])*.85}
const ACC=new Float32Array(51),LOOP={idle:1,talk:1,walk:1,jog:1,sprint:1,air:1,dance:1};
function pose(g,v,dt,o={}){
  // pesi desiderati: tra due andature si miscela in base alla velocita', cosi' il passo resta naturale
  const T={},G=['walk','jog','sprint'];let nat=ANIM.walk.v,cyc=ANIM.walk.d;
  if(o.air)T.air=1;else if(v<.12)T[o.act||'idle']=1;
  else if(v<=ANIM.walk.v){const k=Math.min(1,v/ANIM.walk.v*1.5);T.walk=k;T.idle=1-k}
  else{const i=v<ANIM.jog.v?0:1,a=ANIM[G[i]],b=ANIM[G[i+1]],k=Math.min(1,(v-a.v)/(b.v-a.v));T[G[i]]=1-k;T[G[i+1]]=k;nat=a.v+(b.v-a.v)*k;cyc=a.d+(b.d-a.d)*k}
  if(g.wasAir&&!o.air){g.land=.32}g.wasAir=!!o.air;if(g.land>0){g.land-=dt;const k=Math.max(0,g.land/.32)*(v>1?.45:.9);for(const n in T)T[n]*=1-k;T.land=k}
  g.ph=(g.ph+dt/cyc*Math.max(.5,v/nat))%1;g.t+=dt;const e=1-Math.exp(-dt*(o.air?14:9));for(const n in T)g.w[n]??=0;let sum=0;for(const n in g.w){g.w[n]+=((T[n]||0)-g.w[n])*e;if(g.w[n]<.004&&!T[n])delete g.w[n];else sum+=g.w[n]}
  ACC.fill(0);let first=true;for(const n in g.w){const c=ANIM[n],w=g.w[n]/sum,p=n=='walk'||n=='jog'||n=='sprint'?g.ph:n=='land'?.22+.3*(1-Math.max(0,g.land||0)/.32):(g.t/c.d)%1,x=p*(LOOP[n]?c.n:c.n-1),i=Math.floor(x)%c.n,j=(i+1)%c.n,f=x-Math.floor(x),a=c.f[i],b=c.f[j];
    for(let q=0;q<48;q+=4){let s=1,h=1;if(!first&&ACC[q]*a[q]+ACC[q+1]*a[q+1]+ACC[q+2]*a[q+2]+ACC[q+3]*a[q+3]<0)s=-1;if(a[q]*b[q]+a[q+1]*b[q+1]+a[q+2]*b[q+2]+a[q+3]*b[q+3]<0)h=-1;for(let k=0;k<4;k++)ACC[q+k]+=s*w*(a[q+k]*(1-f)+h*b[q+k]*f)}
    for(let q=48;q<51;q++)ACC[q]+=w*(a[q]*(1-f)+b[q]*f);first=false}
  g.J.forEach((j,i)=>j.quaternion.set(ACC[i*4],ACC[i*4+1],ACC[i*4+2],ACC[i*4+3]).normalize());
  const y=(o.air?Math.min(ACC[49],.9):ACC[49])+g.lift;personDetail(g);g.body.position.set(ACC[48],y+.03,ACC[50]);g.J[6].position.set(ACC[48]+g.hips[0],y,ACC[50]);g.J[9].position.set(ACC[48]+g.hips[1],y,ACC[50]);
  if(o.turn)g.body.rotateZ(-o.turn*.09);enliven(g,dt)}
