// Carrozzerie originali: utilitaria, berlina, furgone. Fronte = +z, sinistra = +x
Part.prototype.skin=function(color,rings,cap=true){const n=rings[0].length,v=[],ix=[];let c=[0,0,0],m=0;for(const r of rings)for(const p of r){v.push(...p);for(let k=0;k<3;k++)c[k]+=p[k];m++}c=c.map(a=>a/m);
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){const a=r*n+i,b=r*n+(i+1)%n;ix.push(a,b,b+n,a,b+n,a+n)}
  if(cap)for(const r of[0,rings.length-1]){const o=v.length/3,q=rings[r],e=[0,1,2].map(k=>q.reduce((s,p)=>s+p[k],0)/n);v.push(...e);for(const p of q)v.push(...p);for(let i=0;i<n;i++)r?ix.push(o,o+1+i,o+1+(i+1)%n):ix.push(o,o+1+(i+1)%n,o+1+i)}
  let d=0;for(let i=0;i<ix.length;i+=3){const[a,b,q]=[0,1,2].map(k=>new THREE.Vector3().fromArray(v,ix[i+k]*3)),N=b.clone().sub(a).cross(q.clone().sub(a));d+=N.dot(a.sub(new THREE.Vector3(...c)))}if(d<0)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return this.add(g,color)};
// rettangolo arrotondato: a, b sono i due assi della sezione
const rrect=(a0,a1,b0,b1,r,f)=>{const o=[];[[a1-r,b1-r,0],[a0+r,b1-r,1],[a0+r,b0+r,2],[a1-r,b0+r,3]].forEach(([a,b,q])=>{for(let i=0;i<4;i++){const t=(q+i/3)*Math.PI/2;o.push(f(a+Math.cos(t)*r,b+Math.sin(t)*r))}});return o};
const DARK='#23262c',GLASS='#30485a';
function carParts(id){const paint=new Part(),rest=new Part(),wheel=new Part(),van=id=='van',hatch=id=='hatch',C='#ffffff';
  const S=van?[[2.42,.7,.42,.8],[2.36,.86,.32,.95],[2.1,.95,.26,1.06],[1.5,.98,.24,1.18],[-2.2,.98,.24,1.18],[-2.42,.95,.28,1.16],[-2.46,.86,.36,1.08]]
    :hatch?[[1.95,.58,.4,.62],[1.9,.76,.3,.7],[1.62,.85,.24,.79],[.98,.87,.22,.91],[-1.2,.88,.22,.95],[-1.72,.86,.26,.96],[-1.88,.8,.32,.92],[-1.92,.66,.4,.84]]
    :[[2.2,.58,.4,.6],[2.15,.78,.3,.69],[1.8,.87,.24,.78],[1.0,.89,.22,.89],[-1.3,.9,.22,.93],[-1.95,.88,.26,.93],[-2.16,.8,.34,.88],[-2.2,.66,.42,.8]];
  paint.skin(C,S.map(([z,w,a,b])=>rrect(-w,w,a,b,Math.min(.13,(b-a)/2-.01),(x,y)=>[x,y,z])));
  const G=van?[1.12,2.02,-2.4,1.6,-2.34,.78,.93,.82]:hatch?[.9,1.45,-1.8,1.02,-1.36,.22,.79,.61]:[.88,1.42,-1.62,1.0,-1.0,.16,.8,.6];const[y0,y1,b0,b1,t0,t1,w0,w1]=G,ring=(k,g=0)=>{const l=(a,b)=>a+(b-a)*k;return rrect(-l(w0,w1)-g,l(w0,w1)+g,l(b0,t0)-g,l(b1,t1)+g,.1,(x,z)=>[x,l(y0,y1),z])};
  (van?paint:rest).skin(van?C:GLASS,[ring(0),ring(.35),ring(.7),ring(.96)],false);
  const roof=(w,a,b,y,r)=>rrect(-w,w,a,b,r,(x,z)=>[x,y,z]);paint.skin(C,[roof(w1+.035,t0-.05,t1+.05,y1-.06,.12),roof(w1+.03,t0-.045,t1+.045,y1-.01,.12),roof(w1-.05,t0+.05,t1-.06,y1+.035,.1),roof(w1-.25,t0+.3,t1-.3,y1+.045,.1)]);
  // montanti
  const bar=(P,c,a,b,w,d)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),g=new THREE.BoxGeometry(w,A.distanceTo(B),d);g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize()),new THREE.Vector3(1,1,1)));P.add(g,c)};
  const pane=(...q)=>{const g=new THREE.BufferGeometry();const[a,b,c,d]=q;g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();rest.add(g,GLASS)};
  for(const s of[-1,1]){
    if(!van){bar(paint,C,[s*(w0-.035),y0-.03,b1-.05],[s*(w1-.02),y1-.03,t1-.02],.07,.07);bar(paint,C,[s*(w0-.03),y0-.03,b0+.08],[s*(w1-.02),y1-.03,t0+.04],.07,hatch?.26:.16);bar(rest,DARK,[s*(w0+.006),y0,-.32],[s*(w1+.012),y1-.05,-.34],.03,.08)}
    else{const k=.2,q=.86,X=k=>s*(w0+(w1-w0)*k+.012),Y=k=>y0+(y1-y0)*k,Z=k=>b1+(t1-b1)*k-.16,a=[X(k),Y(k),Z(k)],b=[X(q),Y(q),Z(q)],c=[X(q),Y(q),-.05],d=[X(k),Y(k),-.05];s>0?pane(a,d,c,b):pane(a,b,c,d);rest.box(DARK,s*.985,.98,-1.1,.02,.03,2.3)}
    rest.box(DARK,s*(van?.985:.885),van?.42:.34,0,.03,.12,van?2.3:1.75);
    for(const z of van?[.95,-.12]:[.72,-.34,-1.12])rest.box(DARK,s*(van?.982:.884),van?.78:.62,z,.012,van?.7:.46,.014);
    rest.box('#b9bec4',s*(van?.99:.892),van?1.0:.8,van?.05:-.18,.02,.03,.16);
    bar(paint,C,[s*(w0+.02),y0+.02,b1-.34],[s*(w0+.17),y0+.07,b1-.36],.05,.07);paint.ell(C,s*(w0+.2),y0+.1,b1-.37,.09,.075,.055,8,6);
    const f=S[1],r=S.at(-2),fz=S[1][0],rz=r[0];rest.ell('#fff4d6',s*(f[1]-.17),f[3]-.13,fz-.03,.17,.075,.1,10,6);
    van?rest.box('#b8261f',s*.88,1.0,rz-.035,.12,.42,.06):rest.ell('#b8261f',s*(r[1]-.13),r[3]-.12,rz+.02,.16,.075,.07,10,6)}
  if(van){const w=k=>w0+(w1-w0)*k-.1,z=k=>b1+(t1-b1)*k+.012,y=k=>y0+(y1-y0)*k;pane([-w(.1),y(.1),z(.1)],[w(.1),y(.1),z(.1)],[w(.88),y(.88),z(.88)],[-w(.88),y(.88),z(.88)]);for(const s of[-1,1])pane([s*.42+.32,1.35,-2.405],[s*.42-.32,1.35,-2.405],[s*.42-.3,1.8,-2.385],[s*.42+.3,1.8,-2.385]);rest.box(DARK,0,1.1,-2.45,.015,1.6,.03)}
  const f=S[0],r=S.at(-1);rest.box(DARK,0,f[2]+.02,f[0]-.01,f[1]*1.7,.13,.08);rest.box(DARK,0,r[2]-.02,r[0]+.02,r[1]*1.9,.13,.1);rest.box('#f3f3ee',0,f[2]+.03,f[0]+.035,.5,.1,.02);rest.box('#f3f3ee',0,r[2]+(van?.2:.2),r[0]-.015,.5,.1,.02);if(!van)rest.box(DARK,0,f[3]-.05,f[0]+.0,f[1]*1.1,.05,.03);
  const R=van?.35:.32,ax=van?[1.52,-1.5]:hatch?[1.28,-1.22]:[1.4,-1.32],X=van?.86:.78,cyl=(P,c,r,w,x,z,y)=>{const g=new THREE.CylinderGeometry(r,r,w,18);g.rotateZ(Math.PI/2);g.translate(x,y,z);P.add(g,c)};
  const hubs=[];for(const z of ax)for(const s of[1,-1]){cyl(rest,'#15171b',R+.065,.06,s*(van?.962:.862),z,R+.02);hubs.push({x:s*X,y:R,z,front:z>0,r:R})}
  cyl(wheel,'#1b1c20',R,.23,0,0,0);cyl(wheel,'#aeb4bb',R*.62,.236,0,0,0);cyl(wheel,'#3b3f46',R*.5,.24,0,0,0);for(let i=0;i<5;i++){const g=new THREE.BoxGeometry(.25,R*1.1,.055);g.translate(0,0,0);g.rotateX(i*Math.PI/5);wheel.add(g,'#c3c8ce')}
  const T=new THREE.Group(),geo=p=>p.mesh(T).geometry;return{paint:geo(paint),body:geo(rest),wheel:geo(wheel),hubs}}
