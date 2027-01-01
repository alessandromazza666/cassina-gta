// Auto guidabili. Fisica (stepDrive) e suono del motore adattati da mini-gta-open-city, licenza MIT:
// https://github.com/mail457/mini-gta-open-city - testo in vendor/mini-gta/LICENSE
// Convenzione: avanti = (sin h, cos h), come il resto del gioco.
const SPEC={
  sedan:{id:'sedan',maxSpeed:32,maxReverse:8,accel:12,brake:24,steerRate:1.5,grip:.84,length:4.4,width:1.8,height:1.46},
  hatch:{id:'hatch',maxSpeed:26,maxReverse:8,accel:10,brake:22,steerRate:1.7,grip:.87,length:3.87,width:1.76,height:1.5},
  van:{id:'van',maxSpeed:21,maxReverse:6,accel:7,brake:24,steerRate:1.25,grip:.93,length:4.92,width:1.96,height:2.07},
  city:{id:'city',maxSpeed:24,maxReverse:8,accel:9,brake:22,steerRate:1.8,grip:.87,length:3.62,width:1.66,height:1.56},
  suv:{id:'suv',maxSpeed:29,maxReverse:8,accel:10.5,brake:23,steerRate:1.45,grip:.86,length:4.32,width:1.83,height:1.65}};
const FEEL={rolling:1.6,drag:.0016,drift:.42,steerResponse:20,hbDrift:.82,lateralDamp:7,hbDecel:16,lowSteer:.55,fullSpeed:2.5,stability:.55,subStep:.5,radius:.95,wallSlide:.35,hbYaw:1.5};
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));

/* Le auto mantengono lo stesso identificativo e la stessa targa anche
   quando passano dal parcheggio o dal traffico alla guida del giocatore. */
const fleet=[],motorPool=makeMotorPool(scene,fleet,SPEC);
function addCar(id,x,z,h,color){
  const v={id,x,z,h,color,number:fleet.length,speed:0,lat:0,solid:null,agent:null,
    spin:0,differential:0,turn:0,roll:0,pitch:0,acc:0,braking:false};
  fleet.push(v);return v;
}
function updateTrafficCar(agent,goal,dt){
  const v=agent.m,dx=agent.x-v.x,dz=agent.z-v.z;
  const path=dx*Math.sin(agent.h)+dz*Math.cos(agent.h);
  const delta=agent.h-v.h;
  const yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
  const turn=clampN(Math.atan2(CarModels.wheelbase(v.id)*yaw,Math.max(.05,path)),-.5,.5);
  v.differential+=yaw/CarModels.radius(v.id);
  v.spin=(v.spin+path/CarModels.radius(v.id))%(2*Math.PI);
  v.turn+=(turn-v.turn)*Math.min(1,dt*9);
  v.braking=goal===0;
  const dive=v.braking?Math.min(.021,agent.v*.004):0;
  v.pitch+=(dive-v.pitch)*Math.min(1,dt*7);
  v.roll=-v.turn*.044;
  v.x=agent.x;v.z=agent.z;v.h=agent.h;
}
const hull=(v,m=0)=>{const s=SPEC[v.id],a=s.width/2+m,b=s.length/2+m,S=Math.sin(v.h),C=Math.cos(v.h);return[[-a,-b],[a,-b],[a,b],[-a,b]].map(([p,q])=>[v.x+S*q+C*p,v.z+C*q-S*p])};
function park(v){v.speed=v.lat=v.roll=v.pitch=v.acc=v.turn=0;v.braking=false;addSolid(hull(v),SPEC[v.id].height);v.solid=solids.at(-1);v.solid.auto=true}
const unpark=v=>{const i=solids.indexOf(v.solid);if(i>=0)solids.splice(i,1);v.solid=null};
const pickType=()=>{const r=rnd();return r<.27?'hatch':r<.52?'city':r<.76?'suv':r<.88?'sedan':'van'};
// I posti sono disegnati prima di conoscere il modello. Se il suo ingombro
// taglia un albero o un lampione, passa allo stallo libero più vicino nella
// stessa fila. Nessuna nuova estrazione casuale per passanti e traffico.
function parkInBay(v){
  const c=Math.cos(v.h),s=Math.sin(v.h),spec=SPEC[v.id];
  const obstructed=(x,z)=>posts.some(([a,b,r])=>
    Math.abs(c*(a-x)-s*(b-z))<spec.width/2+r+.06&&
    Math.abs(s*(a-x)+c*(b-z))<spec.length/2+r+.06);
  if(obstructed(v.x,v.z)){
    let best=-1,nearest=Infinity;
    for(let i=0;i<vacantBays.length;i++){
      const {x,z,lot}=vacantBays[i],d=Math.hypot(x-v.x,z-v.z);
      if(d<nearest&&inPoly(v.x,v.z,lot)&&!obstructed(x,z)){
        best=i;nearest=d;
      }
    }
    if(best>=0){
      const [spot]=vacantBays.splice(best,1);
      v.x=spot.x;v.z=spot.z;
    }
  }
  park(v);
}
PARKED.forEach(([x,z,h])=>parkInBay(addCar(pickType(),x,z,h,pick(CARC))));
PIAZZA.cars.forEach(([x,z,h,id,color])=>park(addCar(id,x,z,h,color))); // davanti al Municipio, fuori dal sorteggio

let D=null;

/* ---- guida ---- */
// Le auto del traffico non sono nei solidi della città. Usa i loro assi
// e l'ingombro del modello: un furgone è lungo, ma non largo cinque metri.
function trafficContact(x,z,c,vehicle=null){
  const dx=x-c.x,dz=z-c.z;
  if(dx*dx+dz*dz>(vehicle?36:12))return null;
  const other=SPEC[c.m.id],w=other.width*.5,l=other.length*.5;
  const a=Math.cos(c.h),b=Math.sin(c.h);
  let min=Infinity,nx=0,nz=0;
  function axis(ux,uz,reach){
    const proj=dx*ux+dz*uz,d=reach-Math.abs(proj);
    if(d<=0)return false;
    if(d<min){
      min=d;
      const sign=proj<0?-1:1;
      nx=ux*sign;nz=uz*sign;
    }
    return true;
  }
  if(vehicle){
    // Teorema degli assi separatori per due rettangoli orientati.
    const size=SPEC[vehicle.id],W=size.width*.5,L=size.length*.5;
    const A=Math.cos(vehicle.h),B=Math.sin(vehicle.h);
    const along=Math.abs(a*A+b*B),across=Math.abs(a*B-b*A);
    if(!axis(a,-b,w+W*along+L*across)||!axis(b,a,l+W*across+L*along)||
       !axis(A,-B,W+w*along+l*across)||!axis(B,A,L+w*across+l*along))return null;
  }else{
    const r=.42;
    if(!axis(a,-b,w+r)||!axis(b,a,l+r))return null;
    // Arco di contatto attorno a ciascuno spigolo quando si passa a piedi.
    const u=dx*a-dz*b,f=dx*b+dz*a;
    if(Math.abs(u)>w&&Math.abs(f)>l){
      const p=u-clampN(u,-w,w),q=f-clampN(f,-l,l),d=Math.hypot(p,q);
      if(d>=r)return null;
      nx=(p*a+q*b)/d;nz=(q*a-p*b)/d;min=r-d;
    }
  }
  return {x:nx*min,z:nz*min,nx,nz};
}
// Pali, alberi e cartelli contro la sagoma vera dell'auto, spigoli compresi: i tre cerchi
// usati per i muri lasciavano passare un palo negli angoli del cofano.
function postContact(v){
  const s=SPEC[v.id],W=s.width/2,L=s.length/2,S=Math.sin(v.h),C=Math.cos(v.h);let X=0,Z=0;
  for(const [x,z,r]of postsNear(v.x,v.z)){
    const dx=x-v.x-X,dz=z-v.z-Z;if(Math.abs(dx)>4||Math.abs(dz)>4)continue;
    const u=dx*C-dz*S,f=dx*S+dz*C,cu=clampN(u,-W,W),cf=clampN(f,-L,L);let nu=u-cu,nf=f-cf,d=Math.hypot(nu,nf),k;
    if(d>=r)continue;
    if(d>1e-6){k=r-d;nu/=d;nf/=d}
    else if(W-Math.abs(u)<L-Math.abs(f)){nu=Math.sign(u)||1;nf=0;k=W-Math.abs(u)+r}
    else{nu=0;nf=Math.sign(f)||1;k=L-Math.abs(f)+r}
    X-=(C*nu+S*nf)*k;Z-=(C*nf-S*nu)*k;
  }
  return X||Z?[X,Z]:null;
}
let steerState=0;
function stepDrive(v,thr,steer,hb,dt){const S=damage.spec(v),F=FEEL;let s=v.speed;
  if(thr>.01)s=s<-1e-6?Math.min(0,s+S.brake*thr*dt):s+S.accel*thr*(.25+.75*clampN(1-s/S.maxSpeed,0,1))*dt;
  else if(thr<-.01)s=s>1e-6?Math.max(0,s+S.brake*thr*dt):s-S.accel*.7*-thr*(.3+.7*clampN(1+s/S.maxReverse,0,1))*dt;
  else s=Math.sign(s)*Math.max(Math.abs(s)-(F.rolling+F.drag*s*s)*dt,0);
  if(hb)s=Math.sign(s)*Math.max(Math.abs(s)-F.hbDecel*dt,0);s=clampN(s,-S.maxReverse,S.maxSpeed);
  const a=Math.abs(s),low=a<.15?0:F.lowSteer+(1-F.lowSteer)*clampN(a/F.fullSpeed,0,1),top=a/S.maxSpeed,high=1-(1-F.stability)*top*top;
  steerState+=(steer-steerState)*(1-Math.exp(-F.steerResponse*dt));
  const dy=-steerState*S.steerRate*low*high*(hb?F.hbYaw:1)*(s<-.3?-1:1)*(Math.abs(thr)>.05?1:.8)*(S.grip>.9?.6:1)*dt;v.h+=dy;
  const fx=Math.sin(v.h),fz=Math.cos(v.h),lx=fz,lz=-fx;
  let lat=(-s*Math.sin(dy)+v.lat*Math.cos(dy))*(hb?F.hbDrift:F.drift)*Math.exp(-F.lateralDamp*S.grip*(hb?.3:1)*dt);
  v.speed=s;v.lat=lat;const vx=fx*s+lx*lat,vz=fz*s+lz*lat,n=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/F.subStep)),r=S.width/2*F.radius,sp=S.length/2-r;let hit=0,crash=0,cx=0,cz=0,struck=null;
  for(let i=0;i<n;i++){const ox=v.x,oz=v.z,oh=v.h;v.x+=vx*dt/n;v.z+=vz*dt/n;let px=0,pz=0,wet=false,other=null,ov=0;
    for(let q=0;q<2;q++)for(const d of[-sp,0,sp]){const o={x:v.x+Math.sin(v.h)*d,z:v.z+Math.cos(v.h)*d,y:0},cx=o.x,cz=o.z;collide(o,r,true);if(blockedWater(o.x,o.z))wet=true;const mx=o.x-cx,mz=o.z-cz;v.x+=mx;v.z+=mz;px+=mx;pz+=mz}
    // spigoli contro muretti e recinzioni
    for(const a of[-1,1])for(const b of[-1,1]){const U=a*(S.width/2-.15),K=b*(S.length/2-.15),o={x:v.x+Math.sin(v.h)*K+Math.cos(v.h)*U,z:v.z+Math.cos(v.h)*K-Math.sin(v.h)*U,y:0},x=o.x,z=o.z;collide(o,.13,true);const mx=o.x-x,mz=o.z-z;v.x+=mx;v.z+=mz;px+=mx;pz+=mz}
    const pole=postContact(v);if(pole){v.x+=pole[0];v.z+=pole[1];px+=pole[0];pz+=pole[1]}
    for(const c of cars){
      const bump=trafficContact(v.x,v.z,c,v);
      if(!bump)continue;
      v.x+=bump.x;v.z+=bump.z;px+=bump.nx;pz+=bump.nz;other=c;ov=c.v;c.v=0;
    }
    if(wet){v.x=ox;v.z=oz;v.h=oh;hit=crash=a;cx=fx*Math.sign(s);cz=fz*Math.sign(s);break}
    const L=Math.hypot(px,pz);if(L>1e-4){const into=-(vx*px+vz*pz)/L;
      // per i danni conta anche la velocità dell'altra auto
      const rel=into+(other?Math.max(0,(Math.sin(other.h)*px+Math.cos(other.h)*pz)/L*ov):0);
      if(rel>.4&&rel>crash){crash=rel;cx=-px/L;cz=-pz/L;struck=other}
      if(into>.4){hit=Math.max(hit,into);const cr=fz*px-fx*pz;v.h+=Math.sign(cr)*clampN(into*dt/n*.8,0,.03);break}}}
  if(hit){const k=clampN(hit/(a||1),0,1);v.speed*=1-k*(1-F.wallSlide);v.lat*=.5;if(hit>4)sound.crash(hit)}
  if(crash)damage.crash(v,crash,cx,cz,struck);
  [v.x,v.z]=townLimit(v.x,v.z)}
function drawRig(v,thr,steer,hb,dt,previous,heading){
  const moving=Math.abs(v.speed)/SPEC[v.id].maxSpeed;
  v.braking=hb||(thr<-.1&&v.speed>.1)||(thr>.1&&v.speed<-.1);
  v.acc+=((v.speed-previous)/Math.max(dt,.001)-v.acc)*Math.min(1,dt*8);
  const pitch=clampN(-v.acc*.0019,-.022,.026);
  v.pitch+=(pitch-v.pitch)*Math.min(1,dt*10);
  v.roll+=(steerState*moving*.036-v.roll)*Math.min(1,dt*8);
  v.turn+=(-steer*.46*(1-.46*moving)-v.turn)*Math.min(1,dt*12);
  v.differential+=(v.h-heading)/CarModels.radius(v.id);
  v.spin=(v.spin+v.speed*dt/CarModels.radius(v.id))%(2*Math.PI);
}

/* ---- salire e scendere ---- */
function nearCar(wreck=false){let b=null;for(const v of fleet){if(v==D||damage.dead(v)!==wreck)continue;const d=lineNear(P.x,P.z,(q=>[...q,q[0]])(hull(v)))[0];if(d<2.2&&(!b||d<b[0]))b=[d,v]}return b&&b[1]}
function toggleCar(){if(!on||P.down)return;
  if(D){if(Math.abs(D.speed)>6){say('Rallenta prima di scendere.');return}
    const s=SPEC[D.id],W=s.width/2+.65,L=s.length/2+.7,doors=[[W,0],[-W,0],[0,-L],[0,L]];let ok=null;
    // Un'auto distrutta non si sposta più: si esce da qualunque varco attorno
    if(damage.dead(D))for(let m=0;m<2.5;m+=.6)for(const k of[.4,-.4,.8,-.8])doors.push([W+m,k*L],[-W-m,k*L],[k*W,-L-m],[k*W,L+m]);
    for(const[a,b]of doors){const q={x:D.x+Math.cos(D.h)*a+Math.sin(D.h)*b,z:D.z-Math.sin(D.h)*a+Math.cos(D.h)*b,y:0},t={...q};collide(t,.42);if(Math.hypot(t.x-q.x,t.z-q.z)<.05&&!blockedWater(q.x,q.z)){ok=q;break}}
    if(!ok){say('Qui non riesci ad aprire la portiera.');return}
    const v=D;D=null;v.loose=true;park(v);P.x=ok.x;P.z=ok.z;P.y=P.vy=P.v=0;P.h=v.h;document.body.classList.remove('car');sound.engine(0,false);$('kmh').textContent='';return}
  const v=nearCar();if(!v){if(nearCar(true))say('Quest’auto è distrutta. Cercane un’altra.');return}
  if(v.agent){cars.splice(cars.indexOf(v.agent),1);v.speed=v.agent.v;v.agent=null;v.hazard=0}else{sosta.take(v);unpark(v)}
  sound.get();D=v;v.lat=0;steerState=0;v.acc=0;P.y=P.vy=P.v=P.ask=0;P.dance=false;P.yaw=v.h;P.pitch=.16;keys.jump=0;document.body.classList.add('car');say(touch?'Levetta per guidare, Freno per il freno a mano.':'W e S per guidare, Spazio freno a mano, H clacson, E per scendere.')}
function driveStep(dt,ix,iz){const thr=damage.throttle(D,clampN(-iz,-1,1)),st=damage.steer(D,clampN(ix,-1,1)),hb=!!keys.jump,previous=D.speed,heading=D.h;
  stepDrive(D,thr,st,hb,dt);drawRig(D,thr,st,hb,dt,previous,heading);
  P.x=D.x;P.z=D.z;P.h=D.h;P.v=0;P.y=0;
  if(idle>.9){let d=D.h-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));P.yaw+=d*(1-Math.exp(-dt*3.2));P.pitch+=(.16-P.pitch)*(1-Math.exp(-dt*2))}
  sound.engine(Math.abs(D.speed)/SPEC[D.id].maxSpeed,!damage.dead(D));$('kmh').textContent=Math.round(Math.abs(D.speed)*3.6)+' km/h'}
/* ---- suoni sintetizzati ---- */
const sound={ctx:null,mute:false,
  get(){if(!this.ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A||!on)return null;try{const c=this.ctx=new A();this.out=c.createGain();this.out.gain.value=.5;this.out.connect(c.destination)}catch{return null}}this.wake();return this.ctx},
  // su iPhone una telefonata lascia l'audio 'interrupted', non 'suspended'
  wake(){if(this.ctx&&this.ctx.state!='running'&&!document.hidden&&!VOLO.flying)this.ctx.resume().catch(()=>{})},
  // in secondo piano il motore continuava a suonare
  away(hidden){if(!this.ctx)return;if(hidden)this.ctx.suspend().catch(()=>{});else this.wake()},
  engine(rpm,play){const c=play||this.g?this.get():null;if(!c)return;if(!this.g){this.g=c.createGain();this.g.gain.value=0;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=520;this.o=c.createOscillator();this.o.type='sawtooth';this.o2=c.createOscillator();this.o2.type='square';this.o.connect(f);this.o2.connect(f);f.connect(this.g).connect(this.out);this.o.start();this.o2.start()}
    const t=c.currentTime,gear=play?(rpm*4)%1*.45+rpm*.75:0,q=50+gear*150;this.g.gain.setTargetAtTime(play&&!this.mute?.06+rpm*.06:0,t,.1);this.o.frequency.setTargetAtTime(q,t,.06);this.o2.frequency.setTargetAtTime(q*.5,t,.06)},
  horn(){const c=this.get();if(!c||this.mute)return;for(const f of[392,494]){const o=c.createOscillator(),g=c.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.07,c.currentTime);g.gain.setTargetAtTime(0,c.currentTime+.32,.03);o.connect(g).connect(this.out);o.start();o.stop(c.currentTime+.6)}},
  crash(v,vol=1){if(vol<.04)return;const c=this.get();if(!c||this.mute||c.currentTime<(this.last||0)+.25)return;this.last=c.currentTime;const b=c.createBuffer(1,c.sampleRate*.3,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=900;g.gain.value=Math.min(.6,v*.03)*vol;s.connect(f).connect(g).connect(this.out);s.start()}};
// Il telefono accende l'audio solo durante un tocco: se è fermo si riprova a ogni tocco
for(const n of['pointerup','touchend','keydown'])addEventListener(n,()=>sound.wake(),{passive:true});
