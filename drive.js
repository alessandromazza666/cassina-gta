// Auto guidabili. Fisica (stepDrive) e suono del motore adattati da mini-gta-open-city, licenza MIT:
// https://github.com/mail457/mini-gta-open-city - testo in vendor/mini-gta/LICENSE
// Convenzione: avanti = (sin h, cos h), come il resto del gioco.
const SPEC={
  sedan:{id:'sedan',maxSpeed:32,maxReverse:8,accel:12,brake:24,steerRate:1.5,grip:.84,length:4.4,width:1.8,height:1.46},
  hatch:{id:'hatch',maxSpeed:26,maxReverse:8,accel:10,brake:22,steerRate:1.7,grip:.87,length:3.87,width:1.76,height:1.5},
  van:{id:'van',maxSpeed:21,maxReverse:6,accel:7,brake:24,steerRate:1.25,grip:.93,length:4.92,width:1.96,height:2.07}};
const FEEL={rolling:1.6,drag:.0016,drift:.42,steerResponse:20,hbDrift:.82,lateralDamp:7,hbDecel:16,lowSteer:.55,fullSpeed:2.5,stability:.55,subStep:.5,radius:.95,wallSlide:.35,hbYaw:1.5};
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---- modelli: uniti in due mesh (vernice, resto) e disegnati a istanze ---- */
const CAP=90,paintMat=new THREE.MeshLambertMaterial(),restMat=new THREE.MeshLambertMaterial({vertexColors:true});
function bake(id){const m=carParts(id),L=[m.body,...m.hubs.map(h=>m.wheel.clone().translate(h.x,h.y,h.z))],F=new THREE.BufferGeometry();
  for(const k of['position','normal','color']){const n=L.reduce((s,g)=>s+g.attributes[k].array.length,0),a=new Float32Array(n);let o=0;for(const g of L){a.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}F.setAttribute(k,new THREE.BufferAttribute(a,3))}
  return{...m,full:F}}
const MODEL={},POOL={};
for(const id in SPEC){const m=MODEL[id]=bake(id);m.paint.deleteAttribute('color');const a=new THREE.InstancedMesh(m.paint,paintMat,CAP),b=new THREE.InstancedMesh(m.full,restMat,CAP);for(const q of[a,b]){q.count=0;q.castShadow=q.receiveShadow=true;q.frustumCulled=false;scene.add(q)}POOL[id]={a,b,n:0}}
const fleet=[],dm=new THREE.Object3D();
function place(v,hide){dm.position.set(v.x,v.y,v.z);dm.rotation.set(0,v.h,0);dm.scale.setScalar(hide?0:1);dm.updateMatrix();const p=POOL[v.id];for(const q of[p.a,p.b]){q.setMatrixAt(v.slot,dm.matrix);q.instanceMatrix.needsUpdate=true}}
function addCar(id,x,z,h,color){const p=POOL[id],v={id,x,y:.12,z,h,color,slot:p.n++,speed:0,lat:0,solid:null,agent:null};p.a.count=p.b.count=p.n;p.a.setColorAt(v.slot,col.set(color));p.a.instanceColor.needsUpdate=true;place(v);fleet.push(v);return v}
const hull=(v,m=0)=>{const s=SPEC[v.id],a=s.width/2+m,b=s.length/2+m,S=Math.sin(v.h),C=Math.cos(v.h);return[[-a,-b],[a,-b],[a,b],[-a,b]].map(([p,q])=>[v.x+S*q+C*p,v.z+C*q-S*p])};
function park(v){v.speed=v.lat=0;v.y=.06;addSolid(hull(v),SPEC[v.id].height);v.solid=solids.at(-1);place(v)}
const unpark=v=>{const i=solids.indexOf(v.solid);if(i>=0)solids.splice(i,1);v.solid=null};
const pickType=()=>{const r=rnd();return r<.6?'hatch':r<.85?'sedan':'van'};
PARKED.forEach(([x,z,h])=>park(addCar(pickType(),x,z,h,pick(CARC))));

/* ---- auto del giocatore: carrozzeria che rolla, ruote che girano ---- */
const rig=new THREE.Group();rig.visible=false;scene.add(rig);const rigBody=new THREE.Group();rig.add(rigBody);
let D=null;const vis={roll:0,pitch:0,steer:0,spin:0,prev:0,acc:0};
const stopMat=new THREE.MeshBasicMaterial({color:'#ff3a2a'}),stops=[-1,1].map(s=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.32,.09,.04),stopMat);m.userData.s=s;return m});
function setRig(v){rigBody.clear();rig.clear();rig.add(rigBody);const m=MODEL[v.id];for(const q of[new THREE.Mesh(m.paint,new THREE.MeshLambertMaterial({color:v.color})),new THREE.Mesh(m.body,restMat)]){q.castShadow=q.receiveShadow=true;rigBody.add(q)}
  rig.userData.w=m.hubs.map(h=>{const s=new THREE.Group(),w=new THREE.Mesh(m.wheel,restMat);s.position.set(h.x,h.y,h.z);const k=new THREE.Group();k.rotation.y=h.x<0?Math.PI:0;k.add(w);s.add(k);w.castShadow=true;rig.add(s);return{s,w,h}});
  const S=SPEC[v.id];for(const s of stops){s.position.set(s.userData.s*S.width*.33,v.id=='van'?1.0:.8,-S.length/2-.015);rigBody.add(s)}}

/* ---- guida ---- */
let steerState=0;
function stepDrive(v,thr,steer,hb,dt){const S=SPEC[v.id],F=FEEL;let s=v.speed;
  if(thr>.01)s=s<-1e-6?Math.min(0,s+S.brake*thr*dt):s+S.accel*thr*(.25+.75*clampN(1-s/S.maxSpeed,0,1))*dt;
  else if(thr<-.01)s=s>1e-6?Math.max(0,s+S.brake*thr*dt):s-S.accel*.7*-thr*(.3+.7*clampN(1+s/S.maxReverse,0,1))*dt;
  else s=Math.sign(s)*Math.max(Math.abs(s)-(F.rolling+F.drag*s*s)*dt,0);
  if(hb)s=Math.sign(s)*Math.max(Math.abs(s)-F.hbDecel*dt,0);s=clampN(s,-S.maxReverse,S.maxSpeed);
  const a=Math.abs(s),low=a<.15?0:F.lowSteer+(1-F.lowSteer)*clampN(a/F.fullSpeed,0,1),top=a/S.maxSpeed,high=1-(1-F.stability)*top*top;
  steerState+=(steer-steerState)*(1-Math.exp(-F.steerResponse*dt));
  const dy=-steerState*S.steerRate*low*high*(hb?F.hbYaw:1)*(s<-.3?-1:1)*(Math.abs(thr)>.05?1:.8)*(S.grip>.9?.6:1)*dt;v.h+=dy;
  const fx=Math.sin(v.h),fz=Math.cos(v.h),lx=fz,lz=-fx;
  let lat=(-s*Math.sin(dy)+v.lat*Math.cos(dy))*(hb?F.hbDrift:F.drift)*Math.exp(-F.lateralDamp*S.grip*(hb?.3:1)*dt);
  v.speed=s;v.lat=lat;const vx=fx*s+lx*lat,vz=fz*s+lz*lat,n=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/F.subStep)),r=S.width/2*F.radius,sp=S.length/2-r;let hit=0;
  for(let i=0;i<n;i++){const ox=v.x,oz=v.z,oh=v.h;v.x+=vx*dt/n;v.z+=vz*dt/n;let px=0,pz=0,wet=false;
    for(let q=0;q<2;q++)for(const d of[-sp,0,sp]){const o={x:v.x+Math.sin(v.h)*d,z:v.z+Math.cos(v.h)*d,y:0},cx=o.x,cz=o.z;collide(o,r);if(blockedWater(o.x,o.z))wet=true;const mx=o.x-cx,mz=o.z-cz;v.x+=mx;v.z+=mz;px+=mx;pz+=mz}
    for(const c of cars){const dx=v.x-c.x,dz=v.z-c.z,l=Math.hypot(dx,dz)||1;if(l<2.9){v.x+=dx/l*(2.9-l);v.z+=dz/l*(2.9-l);px+=dx/l;pz+=dz/l;c.v=0}}
    if(wet){v.x=ox;v.z=oz;v.h=oh;hit=a;break}
    const L=Math.hypot(px,pz);if(L>1e-4){const into=-(vx*px+vz*pz)/L;if(into>.4){hit=Math.max(hit,into);const cr=fz*px-fx*pz;v.h+=Math.sign(cr)*clampN(into*dt/n*.8,0,.03);break}}}
  if(hit){const k=clampN(hit/(a||1),0,1);v.speed*=1-k*(1-F.wallSlide);v.lat*=.5;if(hit>4)sound.crash(hit)}
  v.x=clampN(v.x,-280,280);v.z=clampN(v.z,-220,208)}
function drawRig(v,thr,steer,hb,dt){const S=SPEC[v.id];rig.position.set(v.x,.13,v.z);rig.rotation.y=v.h;
  vis.acc+=((v.speed-vis.prev)/dt-vis.acc)*Math.min(1,dt*8);vis.prev=v.speed;const br=hb||thr<-.1&&v.speed>.5||thr>.1&&v.speed<-.5;
  vis.pitch+=(clampN(-vis.acc*.006,-.06,.05)+(br?.02:0)-vis.pitch)*Math.min(1,dt*10);vis.roll+=(clampN(-steerState*Math.abs(v.speed)/S.maxSpeed*.07,-.08,.08)-vis.roll)*Math.min(1,dt*8);rigBody.rotation.set(vis.pitch,0,-vis.roll);
  vis.steer+=(-steer*.5*(1-clampN(Math.abs(v.speed)/60,0,.6))-vis.steer)*Math.min(1,dt*12);
  for(const{s,w,h}of rig.userData.w){vis.spin+=v.speed/h.r*dt/4;w.rotation.x=vis.spin*(h.x<0?-1:1);if(h.front)s.rotation.y=vis.steer}for(const s of stops)s.visible=br}

/* ---- salire e scendere ---- */
function nearCar(){let b=null;for(const v of fleet){if(v==D)continue;const d=lineNear(P.x,P.z,(q=>[...q,q[0]])(hull(v)))[0];if(d<2.2&&(!b||d<b[0]))b=[d,v]}return b&&b[1]}
function toggleCar(){if(!on)return;
  if(D){if(Math.abs(D.speed)>6){say('Rallenta prima di scendere.');return}
    const s=SPEC[D.id];let ok=null;for(const[a,b]of[[1,0],[-1,0],[0,-1],[0,1]]){const k=a?s.width/2+.65:s.length/2+.7,q={x:D.x+(Math.cos(D.h)*a+Math.sin(D.h)*b)*k,z:D.z+(-Math.sin(D.h)*a+Math.cos(D.h)*b)*k,y:0},t={...q};collide(t,.42);if(Math.hypot(t.x-q.x,t.z-q.z)<.05&&!blockedWater(q.x,q.z)){ok=q;break}}
    if(!ok){say('Qui non riesci ad aprire la portiera.');return}
    const v=D;D=null;rig.visible=false;park(v);P.x=ok.x;P.z=ok.z;P.y=P.vy=P.v=0;P.h=v.h;document.body.classList.remove('car');sound.engine(0,false);$('kmh').textContent='';return}
  const v=nearCar();if(!v)return;
  if(v.agent){cars.splice(cars.indexOf(v.agent),1);v.speed=v.agent.v;v.agent=null}else unpark(v);
  D=v;v.lat=0;steerState=0;vis.prev=v.speed;setRig(v);rig.visible=true;place(v,true);P.y=P.vy=P.v=P.ask=0;P.dance=false;P.yaw=v.h;P.pitch=.16;keys.jump=0;document.body.classList.add('car');say(touch?'Levetta per guidare, Freno per il freno a mano.':'W e S per guidare, Spazio freno a mano, H clacson, E per scendere.')}
function driveStep(dt,ix,iz){const thr=clampN(-iz,-1,1),st=clampN(ix,-1,1),hb=!!keys.jump;stepDrive(D,thr,st,hb,dt);drawRig(D,thr,st,hb,dt);P.x=D.x;P.z=D.z;P.h=D.h;P.v=0;P.y=0;
  if(idle>.9){let d=(D.speed<-1?D.h:D.h)-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));P.yaw+=d*(1-Math.exp(-dt*3.2));P.pitch+=(.16-P.pitch)*(1-Math.exp(-dt*2))}
  sound.engine(Math.abs(D.speed)/SPEC[D.id].maxSpeed,true);$('kmh').textContent=Math.round(Math.abs(D.speed)*3.6)+' km/h'}
// i passanti si scansano dall'auto in arrivo
function dodge(p,dt){if(!D||Math.abs(D.speed)<2)return;const s=Math.sign(D.speed),fx=Math.sin(D.h)*s,fz=Math.cos(D.h)*s,dx=p.x-D.x,dz=p.z-D.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx,v=Math.abs(D.speed);if(f>-3&&f<3+v*.7&&Math.abs(l)<2.1){const k=(l<0?-1:1)*Math.max(5,v*.9)*dt;p.x+=fz*k;p.z-=fx*k;p.v=4}}

/* ---- suoni sintetizzati ---- */
const sound={ctx:null,mute:false,
  get(){if(!this.ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A||!on)return null;try{const c=this.ctx=new A();this.out=c.createGain();this.out.gain.value=.5;this.out.connect(c.destination)}catch{return null}}if(this.ctx.state=='suspended')this.ctx.resume().catch(()=>{});return this.ctx},
  engine(rpm,play){const c=play||this.g?this.get():null;if(!c)return;if(!this.g){this.g=c.createGain();this.g.gain.value=0;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=520;this.o=c.createOscillator();this.o.type='sawtooth';this.o2=c.createOscillator();this.o2.type='square';this.o.connect(f);this.o2.connect(f);f.connect(this.g).connect(this.out);this.o.start();this.o2.start()}
    const t=c.currentTime,gear=play?(rpm*4)%1*.45+rpm*.75:0,q=50+gear*150;this.g.gain.setTargetAtTime(play&&!this.mute?.06+rpm*.06:0,t,.1);this.o.frequency.setTargetAtTime(q,t,.06);this.o2.frequency.setTargetAtTime(q*.5,t,.06)},
  horn(){const c=this.get();if(!c||this.mute)return;for(const f of[392,494]){const o=c.createOscillator(),g=c.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.07,c.currentTime);g.gain.setTargetAtTime(0,c.currentTime+.32,.03);o.connect(g).connect(this.out);o.start();o.stop(c.currentTime+.6)}},
  crash(v){const c=this.get();if(!c||this.mute||c.currentTime<(this.last||0)+.25)return;this.last=c.currentTime;const b=c.createBuffer(1,c.sampleRate*.3,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=900;g.gain.value=Math.min(.6,v*.03);s.connect(f).connect(g).connect(this.out);s.start()}};
