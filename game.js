const $=i=>document.getElementById(i),cv=$('c');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
const SHARP=Math.min(devicePixelRatio,1.75);R.setPixelRatio(SHARP);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
// Curva da pellicola: le alte luci si spengono piano invece di tagliarsi, le ombre restano leggibili.
// Sta nei materiali, senza una passata in più. Cielo e acqua hanno già i colori finali.
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`
  vec3 CustomToneMapping(vec3 c){
    c*=toneMappingExposure;
    c=c*(1.+c*.16)/(1.+c*.62)*1.22;
    float l=dot(c,vec3(.2126,.7152,.0722));
    return clamp(mix(vec3(l),c,.93),0.,1.);
  }`);
R.toneMapping=THREE.CustomToneMapping;R.toneMappingExposure=1.02;
const cam=new THREE.PerspectiveCamera(62,1,.2,900);
// Le misure vengono dalla tela, non da innerHeight: con la tastiera aperta o dentro altre app i due valori
// possono restare diversi, e l'immagine si stirerebbe. Anche i tocchi si contano su queste misure
const tela={w:0,h:0},fit=()=>{const w=cv.clientWidth||innerWidth,h=cv.clientHeight||innerHeight;if(w===tela.w&&h===tela.h)return;tela.w=w;tela.h=h;
  R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?74:60;cam.updateProjectionMatrix();VOLO.redraw()};fit();new ResizeObserver(fit).observe(cv);addEventListener('resize',fit);

/* luce: qui i valori di partenza, poi li muove meteo.js secondo ora.js */
scene.fog=new THREE.Fog('#f3c79a',130,430);
const hemi=new THREE.HemisphereLight('#b9d2f2','#a08a6c',1.32);scene.add(hemi);
const sun=new THREE.DirectionalLight('#ffd9a0',3.7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:1,far:320});sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
// Le trasparenze a due facce three.js le disegna in due passate e ogni volta ricontrolla il programma del materiale.
// Recinzioni, ringhiere, reti e ombre di contatto sono piane: una passata dà la stessa immagine
for(const k in mats)if(mats[k].transparent)mats[k].forceSinglePass=true;
const SUN=new THREE.Vector3(-95,95,60);
const sky=makeSky(SUN,scene.fog);
scene.add(sky);
FOTO.init(R);cv.addEventListener('webglcontextrestored',()=>{FOTO.again();R.shadowMap.needsUpdate=true;VOLO.redraw()});
const vegetation=makeVegetation(scene,treeSites,surfaces,sky.material.uniforms.time,SUN);
FOTO.changed=vegetation.regrow;
motorPool.init(R,sky,SUN);

// Chi gioca sceglie tra due personaggi: velocità a piedi, altezza e distanza della telecamera.
// calm: niente violenza, né fatta né subita (impatto.js); guida, balla e vola come l'altro
const ROLES={verde:{walk:3,run:7.6,eye:1.75,near:1},lilla:{model:'lilla',walk:2.7,run:6.4,eye:1.28,near:.82,calm:true},leo:{model:'leo',walk:2.8,run:6.9,eye:1.5,near:.9,calm:true}}; // lilla è Marty
let role=ROLES.verde;
// il protagonista di partenza: personaggio originale, uno di Cassina a dicembre
let hero=ROLES.verde.body=person({hero:1,skin:'#d3a07c',top:'#3d5a45',quilt:1,sleeve:'#8d9197',hood:'#8d9197',under:'#8d9197',leg:'#34455f',hair:'#2b1c14',beard:'#4a3324',shoe:'#d8d4ca'});

/* grafo stradale per auto e passanti */
const nodes=[],adj=[],nodeGrid=new Map();
const node=p=>{const a=Math.floor(p[0]/2),b=Math.floor(p[1]/2);
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const n of nodeGrid.get((a+i)+','+(b+j))||[])if(Math.hypot(nodes[n][0]-p[0],nodes[n][1]-p[1])<1.2)return n;
  const n=nodes.push(p)-1,k=a+','+b;adj.push([]);if(!nodeGrid.has(k))nodeGrid.set(k,[]);nodeGrid.get(k).push(n);p.ok=inPoly(p[0],p[1],COMUNE_BOUND);return n};
// Un capo di strada che tocca un'altra a metà tratto diventa un incrocio
const ALL_ROADS=[...MAP.roads.filter(r=>!COMUNE_CORE.roads.includes(r)),...COMUNE_ROADS],joints=[];
for(const r of COMUNE_ROADS)if(r.t<4)joints.push(r.p[0],r.p.at(-1));
const withJoints=r=>{if(COMUNE_ROADS.includes(r))return r.p;const out=[r.p[0]];for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i];joints.map(q=>[segNear(q[0],q[1],a,b),q]).filter(([d])=>d[0]<1&&d[3]>.001&&d[3]<.999).sort((u,v)=>u[0][3]-v[0][3]).forEach(([,q])=>out.push(q));out.push(b)}return out};
// foot: tratto solo per chi cammina (controsenso delle strade a senso unico, marciapiedi della rotatoria)
ALL_ROADS.filter(r=>r.t<4&&!androne(r)&&!r.giro).forEach(r=>{const p=withJoints(r);for(let i=1;i<p.length;i++){const a=node(p[i-1]),b=node(p[i]);if(a!=b){adj[a].push({b,w:r.w,bare:r.bare});adj[b].push({b:a,w:r.w,bare:r.bare,foot:r.oneway})}}});
for(const {a,b,...l}of ROTATORIA.lanes)adj[node(a)].push({b:node(b),w:7,bare:true,...l});
for(const p of ROTATORIA.paths)for(let i=1;i<p.length;i++){const a=node(p[i-1]),b=node(p[i]);for(const [u,v]of[[a,b],[b,a]])adj[u].push({b:v,w:-1.6,foot:true})}
const ways=(n,car)=>adj[n].filter(e=>car?!e.foot:!e.bare),starts=(n,car)=>ways(n,car).filter(e=>!e.giro&&e.w>0); // starts: dove si può comparire, mai in rotatoria
const IN=n=>n.ok,START=([x,z])=>Math.abs(x)<285&&z>-222&&z<212;
class Agent{constructor(m,car){this.m=m;this.car=car;this.lane=LANE;this.held=0;this.panic=0;this.sp=car?6.5+rnd()*2.5:1+rnd()*.45;this.v=this.sp;this.side=rnd()<.5?-1:1;let a;do a=Math.floor(rnd()*nodes.length);while(!START(nodes[a])||!starts(a,car).length);this.a=a;this.e=pick(starts(a,car));this.t=rnd()*this.len();const q=this.at();this.x=q[0];this.z=q[1];this.h=q[2]}
  // Chi resta lontano dal giocatore ricompare su una strada vicina, fuori dalla sua vista
  recycle(P,around){
    const d=Math.hypot(this.x-P.x,this.z-P.z),behind=((this.x-P.x)*Math.sin(P.yaw)+(this.z-P.z)*Math.cos(P.yaw))/d<-.2,
      // un'auto bloccata da tempo riparte altrove appena il giocatore non la vede
      far=this.car?this.still>25&&(behind&&d>60||d>170)||this.still>40&&(behind&&d>20||d>90)?d:300:this.dead?105:130;if(d<far)return;
    for(let i=0;i<6&&around.length;i++){const a=around[Math.floor(Math.random()*around.length)],n=nodes[a],dx=n[0]-P.x,dz=n[1]-P.z,l=Math.hypot(dx,dz),front=(dx*Math.sin(P.yaw)+dz*Math.cos(P.yaw))/l>.3;
      if(l<(this.car?front?170:60:front?75:25)||l>(this.car?280:far-20))continue;
      const e=starts(a,this.car).filter(q=>IN(nodes[q.b]));if(!e.length)continue;
      
      const e1=e[Math.floor(Math.random()*e.length)],k=Math.random()*.8,m=nodes[e1.b],X=n[0]+(m[0]-n[0])*k,Z=n[1]+(m[1]-n[1])*k;
      if(this.car&&(cars.some(o=>o!=this&&Math.hypot(o.x-X,o.z-Z)<14)||inTheWay.list.some(o=>Math.hypot(o.x-X,o.z-Z)<19)))continue;
      this.a=a;this.e=e1;this.t=k*this.len();if(this.dead){impact.free(this.m);this.dead=false}this.cross=null;this.lurk=this.fetch=this.phone=false;this.panic=0;this.lane=LANE;if(this.pram)this.pram.loose=false;
      const q=this.at();if(!this.car)this.sway=0;this.x=q[0];this.z=q[1];this.h=q[2];this.v=this.sp;if(this.car){Object.assign(this.m,{x:this.x,z:this.z,h:this.h});damage.repair(this.m);this.halt=this.hug=this.force=this.creep=this.back=this.still=this.saw=this.shaken=this.gave=0;this.m.hazard=0}return}
  }
  len(){const a=nodes[this.a],b=nodes[this.e.b];return Math.hypot(b[0]-a[0],b[1]-a[1])}
  at(){const a=nodes[this.a],b=nodes[this.e.b],l=this.len(),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,f=o=>[a[0]+dx*this.t-dz*o,a[1]+dz*this.t+dx*o];if(this.cross){const [x,z]=f(this.cross.o),s=Math.sign(this.cross.to-this.cross.o)||1,k=this.cross.slip;return[x,z,Math.atan2(dx*k-dz*s,dz*k+dx*s)]}
    const shut=o=>{const [x,z]=f(o);return solidsNear(x,z).some(s=>x>s.bb[0]-.5&&x<s.bb[2]+.5&&z>s.bb[1]-.5&&z<s.bb[3]+.5&&(inPoly(x,z,s.p)||lineNear(x,z,[...s.p,s.p[0]])[0]<.5))};
    let o=this.car?this.lane:this.side*(this.e.w/2+1.1);if(this.pram){ // in carreggiata, girando al largo delle auto ferme
      const g=this.e.w/2-.85,s=this.side;o=g;inTheWay.ahead(this,-1.2,2.6,(f,q,w,l,b)=>{if(!b.soft&&q*s>-.2)o=Math.min(o,q*s-w-.6)});
      while(o>-1&&shut(o*s))o-=.6;o*=s
    }else if(!this.car){
      // sway: quanto si sposta di lato per non attraversare gli altri (passanti.js)
      const own=o+(this.sway||0),s=this.side,g=this.e.w/2,all=[own,o,s*(g-.5),s*(g-1.4),s*(g-2.3),0,-s*(g-1.4),-s*(g+1.1)];
      // i muri attorno si riguardano ogni cinque fotogrammi, cioè ogni dieci centimetri di strada
      if(this.edge!==this.e||!(this.look-->0)){this.edge=this.e;this.look=4;this.way=all.findIndex(o=>!shut(o));if(this.way<0)this.way=2}o=all[this.way]}return[a[0]+dx*this.t-dz*o,a[1]+dz*this.t+dx*o,Math.atan2(dx,dz)]}
  flee(P){
    // Se il giocatore è davanti, inverti la tratta restando sullo stesso marciapiede.
    const a=nodes[this.a],b=nodes[this.e.b];
    if((P.x-this.x)*(b[0]-a[0])+(P.z-this.z)*(b[1]-a[1])>0){
      this.turn();
    }
    this.v=4;
  }
  // Torna sui suoi passi, sullo stesso marciapiede
  turn(){const back=adj[this.e.b].find(e=>e.b===this.a);if(!back)return;this.t=this.len()-this.t;this.a=this.e.b;this.e=back;this.side*=-1}
  step(dt,P){let go=this.sp,hard=1.5;const fx=Math.sin(this.h),fz=Math.cos(this.h);
    if(!this.car){
      this.panic=Math.max(0,this.panic-dt);
      if(this.lurk&&this.panic<=0){this.v=0;this.up=stepUp(this.x,this.z);this.m.position.set(this.x,.12+this.up,this.z);this.m.rotation.y=this.h;return}
      this.lurk=false;if(this.panic>0)go=this.pram?2.3:4.3;
      if(this.pram&&this.pram.loose&&!this.cross){ // corre a riprendere il passeggino
        const g=this.pram,dx=g.x-this.x,dz=g.z-this.z,l=Math.hypot(dx,dz);this.fetch=true;this.v+=((l>PRAM_AHEAD+.1?3.6:0)-this.v)*Math.min(1,dt*5);
        if(l>PRAM_AHEAD+.1){this.x+=dx/l*this.v*dt;this.z+=dz/l*this.v*dt;const w=Math.atan2(dx,dz)-this.h;this.h+=Math.atan2(Math.sin(w),Math.cos(w))*Math.min(1,dt*8)}
        else if(Math.hypot(g.vx,g.vz)<.6){g.loose=this.fetch=false}
        this.up=(this.up||0)+(stepUp(this.x,this.z)-(this.up||0))*Math.min(1,dt*12);this.m.position.set(this.x,.12+this.up,this.z);this.m.rotation.y=this.h;return}
      if(this.cross)jaywalk.step(this,dt);
    }
    if(this.car){const chk=(x,z,r)=>{const dx=x-this.x,dz=z-this.z,f=dx*fx+dz*fz,s=Math.abs(dx*fz-dz*fx);if(f>0&&f<r&&s<1.7)go=0};if(signals.holds(this.x,this.z,fx,fz))go=0;if(D)chk(D.x,D.z,10);for(const o of cars)if(o!=this&&Math.cos(o.h-this.h)>(this.creep>0?.9:.3))chk(o.x,o.z,8);
      const k=overtake(this,dt);if(k<1){go=Math.min(go,this.sp*k);if(this.v>go)hard=Math.max(hard,4)}
      if(damage.hp(this.m)<45)go*=.65;if(this.e.giro)go=Math.min(go,5.5);
      if(driver.junction(this,dt,fx,fz))go=0;
      const danger=driver.brake(this,fx,fz);
      if(danger===2)go=0;else if(danger)go=Math.min(go,1.1);
      this.shaken=Math.max(0,(this.shaken||0)-dt);
      const wait=this.halt>0;if(wait&&(this.halt-=dt)<=0)this.m.hazard=0;
      // davanti a una persona, o dopo un urto, si frena quanto può frenare un'auto vera
      if(driver.people(this,dt,fx,fz)||wait||danger===2||danger&&this.v>1.2){go=0;this.v=Math.max(0,this.v-driver.BRAKE*dt)+1e-9;hard=-1}
      if(driver.giveBack(this,dt,fx,fz)){go=0;this.v=0}
      // dopo dodici secondi fermo dietro un corpo ci passa accanto o sopra, per il tempo che serve
      this.force=this.still>12&&!wait?9:Math.max(0,(this.force||0)-(this.v>.3?dt:0));
      this.still=this.v<.3?(this.still||0)+dt:0}
    if(!this.cross){this.v+=(go-this.v)*Math.min(1,dt*(this.car?(hard<0?0:go>=this.v?1.5:(go?hard:6)):6));this.t+=this.v*dt}
    while(this.t>this.len()){this.t-=this.len();const from=this.a;this.a=this.e.b;const out=this.e;
      // chi esce dalla rotatoria non ci rientra subito dallo stesso ramo
      let c=ways(this.a,this.car).filter(e=>e.b!=from&&IN(nodes[e.b])&&!(e.giro=='entra'&&out.giro=='esce'&&e.arm==out.arm));if(!c.length){c=adj[this.a].filter(e=>e.b==from);this.side*=-1}this.e=pick(c)}
    const q=this.at(),k=1-Math.exp(-dt*(this.car?3.2:this.cross?14:2.5));if(this.car&&this.v>.4)q[2]-=Math.atan2(this.drift||0,Math.max(2,this.v));let mx=(q[0]-this.x)*k,mz=(q[1]-this.z)*k;
    // A piedi si svolta camminando: chi cambia strada raggiunge il nuovo marciapiede al suo passo, e intanto guarda dove va
    if(!this.car&&!this.cross){const l=Math.hypot(mx,mz),far=Math.hypot(q[0]-this.x,q[1]-this.z),most=(Math.max(this.v,.9)*1.3+.2)*dt;
      if(l>most){mx*=most/l;mz*=most/l}
      // il punto d'arrivo lo aspetta; se qualcosa lo tiene fermo riparte da dove si trova, e dopo cinque secondi torna indietro: così non ci si accalca
      if(!this.pin||Math.hypot(this.x-this.pin[0],this.z-this.pin[1])>.6)this.pin=[this.x,this.z,0];else if(this.v>.5)this.pin[2]+=dt;
      const stuck=this.pin[2];
      if(stuck>5&&!this.panic){this.pin=null;this.turn()}
      else if(stuck>1&&stuck-dt<=1){const a=nodes[this.a],b=nodes[this.e.b],l=this.len();this.t=clampN(((this.x-a[0])*(b[0]-a[0])+(this.z-a[1])*(b[1]-a[1]))/l+.6,0,l)}
      else if(far>1.6){if(stuck<1)this.t=Math.max(0,this.t-this.v*dt);q[2]=Math.atan2(mx,mz)}}
    this.x+=mx;this.z+=mz;let d=q[2]-this.h;d=Math.atan2(Math.sin(d),Math.cos(d));this.h+=d*k;if(!this.car){dodge(this,dt);this.up=(this.up||0)+(stepUp(this.x,this.z)-(this.up||0))*Math.min(1,dt*12);this.m.position.set(this.x,.12+this.up,this.z);this.m.rotation.y=this.h}else updateTrafficCar(this,go,dt)}}
const cars=[],peds=[],signals=makeSignals(scene);
const SK=['#e2b08c','#c98d66','#8a5a3c','#f0c8a4'];
const look1=()=>({skin:pick(SK),top:pick(['#3d6fa5','#b9a27c','#5c7d4f','#7a4a6b','#b5752a','#444a57','#a34f4f','#23262e']),leg:pick(['#2c3345','#4b4038','#6a6e76','#1f2430','#3b5272']),hair:pick(['#2a1b14','#5a3a22','#b98f52','#8d8d8d','#17130f']),shoe:pick(['#e9e6df','#3a2c22','#22242a']),w:.88+rnd()*.24,long:rnd()<.35,quilt:rnd()<.4,longhair:rnd()<.4,hat:rnd()<.3&&pick(['#a33b32','#2f4a6b','#3a3f49','#c9a24a']),scarf:rnd()<.3&&pick(['#c7402d','#d9c7a2','#2b5f93']),beard:rnd()<.2&&'#4a3324',bag:rnd()<.2&&pick(['#7a5a3a','#334455'])});
// Una passante ogni sette è una mamma con il passeggino, che cammina in carreggiata
for(let i=0;i<40;i++){const l=look1(),mum=i%7==3;if(mum)Object.assign(l,{model:['marta','elena','sara','mei'][(i-3)/7%4],longhair:true,beard:false,bag:false,w:.9,long:i%2==0});
  const a=new Agent(person(l),false);if(mum){a.pram=makePram(['#2c3e55','#6d7a5c','#8a3f45','#4c4f57','#b08d57','#3f6470'][(i-3)/7]);a.sp=.95+i*.004}peds.push(a)}

// gruppetti che chiacchierano: piazza, stazione, parco
const chat=[];for(let [x,z] of[[73.4,55.3],[92,27],[-66,-121],[-3,-52],[31,38]]){for(let i=0,x0=x,z0=z;i<60&&!free(x,z,.9);i++){x=x0+(rnd()-.5)*(4+i*.3);z=z0+(rnd()-.5)*(4+i*.3)}if(!free(x,z,.9))continue;const a=rnd()*6.3;for(const s of[-1,1]){const g=person(look1());g.position.set(x+Math.cos(a)*s*.55,.1,z+Math.sin(a)*s*.55);g.position.y+=stepUp(g.position.x,g.position.z);g.rotation.y=Math.atan2(-Math.cos(a)*s,-Math.sin(a)*s);g.post=[g.position.x,g.position.z,.3];g.home=g.position.clone();g.home.h=g.rotation.y;posts.push(g.post);chat.push(g)}}
const crowd=peds.map(p=>p.m).concat(chat);
const mirrored=[hero,...crowd],water=makeNaviglio(scene,W,CANAL,sky,SUN,mirrored);

/* treni: bianchi con fascia verde */
function train(T,dir){const g=[];for(let i=0;i<5;i++){const k='tr'+i;box(0,1.75,0,2.7,2.6,16.6,0,'#efece4',k);box(0,3.15,0,2.3,.3,16.4,0,'#8f979c',k);box(0,1.0,0,2.76,.45,16.62,0,'#2f8f57',k);box(0,2.15,0,2.75,.85,15.4,0,'#26384a',k);for(const z of[-4.5,0,4.5])box(0,1.7,z,2.8,2.1,1.5,0,'#d9d5ca',k);for(const z of[-5.5,5.5])box(0,.3,z,2.2,.5,2.6,0,'#2a2c31',k);const m=toMesh(buckets[k],mats.solid);delete buckets[k];m.castShadow=true;scene.add(m);g.push(m)}
  const L=[0];for(let i=1;i<T.length;i++)L.push(L[i-1]+Math.hypot(T[i][0]-T[i-1][0],T[i][1]-T[i-1][1]));return{g,T,L,dir,s:L[4+NW]+86-dir*320,v:16,wait:0,done:false,stop:L[4+NW]+86+dir*36}}
// Il treno arriva da oltre la stazione e prosegue lungo tutta la linea del comune
const longLine=(T,d)=>[...offset(TOWN.RAIL[0],d).slice(0,-1),...T,...offset(TOWN.RAIL[1],d).slice(1)],NW=TOWN.RAIL[0].length-1;
const trains=[train(longLine(TA,1.75),1),train(longLine(TB,-1.75),-1)];
function stepTrain(t,dt){const d=(t.stop-t.s)*t.dir;let v=18;if(!t.done&&d>0)v=Math.min(18,Math.sqrt(2*1.6*Math.max(0,d))+.15);if(!t.done&&d<=.3&&d>-3){v=0;t.wait+=dt;if(t.wait>7)t.done=true}t.v+=(v-t.v)*Math.min(1,dt*(v<t.v?5:.5));t.s+=t.v*t.dir*dt;const E=t.L.at(-1);if((t.s-t.stop)*t.dir>1500){t.s=t.stop-t.dir*1300;t.done=false;t.wait=0;t.v=16}
  t.g.forEach((m,i)=>{const s=t.s-t.dir*i*17.2;m.visible=s>5&&s<E-5;if(!m.visible)return;let j=1;while(j<t.L.length-1&&t.L[j]<s)j++;const a=t.T[j-1],b=t.T[j],k=(s-t.L[j-1])/(t.L[j]-t.L[j-1]);m.position.set(a[0]+(b[0]-a[0])*k,RH-.1,a[1]+(b[1]-a[1])*k);m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1])})}

/* giocatore */
const P={x:-37.5,y:0,z:-117,vy:0,h:.456,v:0,yaw:.456,pitch:.14,dist:4.4,turn:0,dance:false,ask:0};
const riverStart=location.hash==='#naviglio'
  ? {x:-101.8,z:-187.6,h:1.50,yaw:1.50,pitch:.365,dist:3.7} : null;
const keys={};let on=false,touch=false,joy=[0,0],idle=0;
const map={KeyW:'u',ArrowUp:'u',KeyS:'d',ArrowDown:'d',KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r',ShiftLeft:'run',ShiftRight:'run',Space:'jump'};
addEventListener('keydown',e=>{
  if(map[e.code]){keys[map[e.code]]=1;if(on)e.preventDefault()}
  if(on&&!e.repeat){
    if(e.code=='KeyE'||e.code=='KeyF')toggleCar();
    if(e.code=='KeyJ'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)punch.press();
    if(e.code=='KeyB'&&!D&&!punch.active){if(P.dance)P.dance=false;else P.ask=1.5}
    if(e.code=='KeyH'&&D)sound.horn();
    if(e.code=='KeyM'){sound.mute=!sound.mute;say(sound.mute?'Audio spento':'Audio acceso')}
  }
  if(e.code=='Enter'&&!on)begin()
});
addEventListener('keyup',e=>{if(map[e.code])keys[map[e.code]]=0});
// Lascia andare tutti i comandi: chiamate, cambio di scheda, salita in volo. dropStick è della levetta, più sotto
let dropStick=()=>{};
const letGo=()=>{for(const k in keys)keys[k]=0;$('run').style.background='';dropStick();drag=tap=null;punch.cancel()};
addEventListener('blur',letGo);
document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo();sound.away(document.hidden)});
// Safari ignora user-scalable=no: due dita su un pulsante ingrandivano la pagina senza modo di tornare indietro
addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
const look=(dx,dy,s)=>{P.yaw-=dx*s;P.pitch=Math.max(-1.25,Math.min(1.1,P.pitch+dy*s));idle=0};
let drag=null,tap=null;
cv.addEventListener('pointerdown',e=>{
  if(!on)return;
  drag=e.pointerId;P.px=e.clientX;P.py=e.clientY;
  try{cv.setPointerCapture(e.pointerId)}catch{}
  if(e.pointerType=='mouse'){
    if(e.button===0&&!D){
      if(document.pointerLockElement===cv)punch.press();
      else tap={id:e.pointerId,x:e.clientX,y:e.clientY};
    }
    if(document.pointerLockElement!==cv)try{cv.requestPointerLock()?.catch?.(()=>{})}catch{}
  }
});
cv.addEventListener('pointermove',e=>{
  if(!on)return;
  if(tap&&tap.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>6)tap=null;
  if(document.pointerLockElement==cv)look(e.movementX,e.movementY,.0024);
  else if(drag==e.pointerId){look(e.clientX-P.px,e.clientY-P.py,.006);P.px=e.clientX;P.py=e.clientY}
});
for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,e=>{
  if(drag===e.pointerId)drag=null;
  if(tap&&tap.id===e.pointerId){tap=null;if(t==='pointerup')punch.press()}
});
cv.addEventListener('wheel',e=>{P.dist=Math.max(2.6,Math.min(11,P.dist+e.deltaY*.005));e.preventDefault()},{passive:false});
{const j=$('joy'),k=j.firstElementChild,mv=e=>{const r=j.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/50,y=(e.clientY-r.top-r.height/2)/50;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy=[x,y];k.style.transform=`translate(${x*42}px,${y*42}px)`};let id=null;
 j.onpointerdown=e=>{id=e.pointerId;j.setPointerCapture(id);mv(e)};j.onpointermove=e=>{if(e.pointerId==id)mv(e)};dropStick=()=>{id=null;joy=[0,0];k.style.transform=''};j.onpointerup=j.onpointercancel=e=>{if(e.pointerId===id)dropStick()};
 $('run').onpointerdown=()=>{keys.run=!keys.run;$('run').style.background=keys.run?'#c7402d':''};$('jump').onpointerdown=()=>keys.jump=1;$('jump').onpointerup=$('jump').onpointercancel=()=>keys.jump=0;
 // con un dito sulla levetta il telefono non manda il clic del secondo: si ascolta il dito che si alza
 let used=-1e9;$('use').onpointerup=e=>{const r=$('use').getBoundingClientRect();if(e.pointerType==='mouse'||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;used=performance.now();toggleCar()};
 $('use').onclick=()=>{if(performance.now()-used>700)toggleCar()};
 $('punch').onpointerdown=e=>{if(e.button===0)punch.press()};
 $('punch').onclick=e=>{if(e.detail===0)punch.press()}}
const HELP_TEXT=[$('help').textContent,
  'Levetta a sinistra per camminare, trascina per guardarti intorno. Avvicinati a un passante e tocca Pugno. Tocca la minimappa per salire sopra il paese e scendere dove vuoi.',
  'WASD o frecce per camminare, mouse per guardarti intorno, Maiusc per correre, Spazio per saltare. E per salire in auto, B per ballare. V, o la rotella all’indietro, per salire sopra il paese. Nessuno si fa male: le auto si fermano da sole davanti alle persone.',
  'Levetta a sinistra per camminare, trascina per guardarti intorno. Avvicinati a un’auto e tocca Sali. Tocca la minimappa per salire sopra il paese. Nessuno si fa male: le auto si fermano da sole davanti alle persone.'];
if(matchMedia('(pointer:coarse)').matches){touch=true;$('help').textContent=HELP_TEXT[1]}
// Scelta del personaggio, solo nella schermata iniziale. I modelli di Marty e Leo si scaricano quando servono
function choose(name){
  const r=ROLES[name];if(!r||on)return;
  role=r;document.body.classList.toggle('calmo',!!r.calm);$('help').textContent=HELP_TEXT[(r.calm?2:0)+(touch?1:0)];
  for(const i of document.querySelectorAll('#chi input'))i.checked=i.value===name;
  const g=r.body||(r.body=person({hero:1,model:r.model})),s=peopleStore.get(g.who);if(g!==hero)scene.remove(g);
  // fino a quando il modello non è arrivato resta in scena l'altro
  const enter=()=>{if(role!==r||g===hero)return;scene.remove(hero);scene.add(g);g.position.copy(hero.position);g.rotation.y=P.h;hero=mirrored[0]=g};
  s.lod?enter():s.wait.push(enter);
}
for(const i of document.querySelectorAll('#chi input'))i.onchange=()=>{choose(i.value);try{localStorage.setItem('personaggio',i.value)}catch{}};
if(!/[?&]prova/.test(location.search))try{choose(localStorage.getItem('personaggio'))}catch{}
function begin(){on=true;document.body.classList.add('on');$('start').style.display='none';if(touch)document.body.classList.add('t');cv.focus();street=''}
$('go').onclick=begin;
$('alto').onclick=$('map').onclick=()=>VOLO.rise();
// in volo, con i dati accesi e con Marty e Leo i pugni non partono
{const hit=punch.press;punch.press=()=>{if(!VOLO.quiet&&!role.calm)hit()}}

const say=(t=>s=>{
  $('msg').textContent=s;$('msg').style.opacity=1;document.body.classList.add('notice');
  clearTimeout(t);t=setTimeout(()=>{$('msg').style.opacity=0;document.body.classList.remove('notice')},2200);
})();
const townBridge=(x,z)=>COMUNE_ROADS.some(r=>lineNear(x,z,r.p)[0]<r.w/2+.6);
function blockedWater(x,z){return inPoly(x,z,W)&&!isBridge(x,z)||inCanal(x,z)&&!townBridge(x,z)}
// thin: solo muri e recinzioni, i pali li controlla chi chiama
function collide(o,r,thin){for(let n=0;n<3;n++){let hit=false;
  for(const list of[solidsNear(o.x,o.z),RECINTI.near(o.x,o.z)])for(const s of list){if(o.x<s.bb[0]-r||o.x>s.bb[2]+r||o.z<s.bb[1]-r||o.z>s.bb[3]+r||o.y>s.h-.05)continue;const q=[...s.p,s.p[0]],d=lineNear(o.x,o.z,q),ins=inPoly(o.x,o.z,s.p);if(!ins&&d[0]>=r)continue;const l=d[0]||1e-6,k=ins?-(r+d[0]):r-d[0];o.x+=(o.x-d[1])/l*k;o.z+=(o.z-d[2])/l*k;hit=true}
  if(!thin)for(const [x,z,q] of postsNear(o.x,o.z)){let dx=o.x-x;const dz=o.z-z;if(Math.abs(dx)>3||Math.abs(dz)>3)continue;const l=Math.hypot(dx,dz)||1e-6;if(l<r+q){if(l<1e-4)dx=l;o.x+=dx/l*(r+q-l);o.z+=dz/l*(r+q-l);hit=true}}
  if(!hit)break}}
const camHit=(x,y,z)=>y<.25||solidsNear(x,z).some(s=>y<s.h+.3&&x>s.bb[0]-.3&&x<s.bb[2]+.3&&z>s.bb[1]-.3&&z<s.bb[3]+.3&&(inPoly(x,z,s.p)||lineNear(x,z,[...s.p,s.p[0]])[0]<.25));
const C={x:0,y:3,z:0,d:5};

let street='',stT=0,nearT=0;
function where(X=P.x,Z=P.z){let b=null;if(muni&&Math.hypot(X-82,Z-42)<34)return['Piazza Alcide De Gasperi','Municipio'];if(lineNear(X,Z,[V0,V1])[0]<17)return["Stazione Cassina de' Pecchi",'Metropolitana, linea 2'];if(inPoly(X,Z,MAP.green[0].p))return['Il parco','Viale Papa Giovanni XXIII'];
  for(const r of ALL_ROADS){if(r.n<0)continue;const d=lineNear(X,Z,r.p)[0];if(d<14&&(!b||d<b[0]))b=[d,MAP.names[r.n]]}
  let place="Cassina de' Pecchi",pd=START([X,Z])?0:1e9;for(const [n,x,z]of COMUNE.places){const d=Math.hypot(X-x,Z-z)*(n=="Sant'Agata Martesana"?.45:1);if(d<pd&&d<420){pd=d;place=n}}return b?[b[1],place]:null}

let tick=0;
function step(dt){
  let ix=(keys.r?1:0)-(keys.l?1:0)+joy[0],iz=(keys.d?1:0)-(keys.u?1:0)+joy[1];const m=Math.min(1,Math.hypot(ix,iz));if(!on)ix=iz=0;
  let goal=0;impact.guard();if(D)driveStep(dt,ix,iz);else if(P.down)runOver(dt);else{
  goal=on&&m>.12?(keys.run?role.run:role.walk)*m:0;P.v+=(goal-P.v)*(1-Math.exp(-dt*9));if(P.v<.03)P.v=0;
  if(punch.striking)P.v=Math.min(P.v,1.25);
  // B premuto in movimento o in aria: il ballo parte appena il personaggio e' fermo, entro 1,5 s
  if(goal||P.y>0)P.dance=false;else if(P.ask>0&&!punch.active){P.dance=true;P.ask=0}
  if(P.ask>0)P.ask-=dt;
  if(goal&&!punch.striking){const a=P.yaw+Math.atan2(-ix,-iz);let d=a-P.h;d=Math.atan2(Math.sin(d),Math.cos(d));P.h+=d*(1-Math.exp(-dt*11));P.turn+=(Math.max(-1,Math.min(1,d))-P.turn)*Math.min(1,dt*8)}else P.turn=0
  const ox=P.x,oz=P.z;P.x+=Math.sin(P.h)*P.v*dt;P.z+=Math.cos(P.h)*P.v*dt;
  punch.separate();collide(P,.42);
  if(P.y<1.3)for(const c of cars){
    if(c.v>1.8&&P.y<1&&!role.calm)continue; // in corsa non sposta: investe (impatto.js)
    const bump=trafficContact(P.x,P.z,c);
    if(bump){P.x+=bump.x;P.z+=bump.z}
  }
  if(blockedWater(P.x,P.z)){if(!blockedWater(P.x,oz))P.z=oz;else if(!blockedWater(ox,P.z))P.x=ox;else{P.x=ox;P.z=oz}}
  const lim=townLimit(P.x,P.z);if(lim[0]!=P.x||lim[1]!=P.z){P.x=lim[0];P.z=lim[1];say("Qui finisce il comune di Cassina de' Pecchi.")}
  const gr=P.y<=0;if(gr&&keys.jump&&on)P.vy=5.4;P.vy-=15*dt;P.y=Math.max(0,P.y+P.vy*dt);if(P.y==0)P.vy=Math.max(0,P.vy);}
  signals.update(dt);TOWN.update(P.x,P.z);sosta.update(dt,P.x,P.z);inTheWay.update(dt);if(!VOLO.quiet&&!(D&&role.calm))surprise.update(dt);
  if((nearT-=dt)<0){nearT=1.2;const ring=[];nodes.forEach((n,i)=>{if(n.ok&&Math.abs(n[0]-P.x)<300&&Math.abs(n[1]-P.z)<300&&(starts(i,true).length||starts(i).length))ring.push(i)});for(const a of[...cars,...peds])if(!a.m.recoil)a.recycle(P,ring)}
  for(const c of cars)c.step(dt,P);
  driver.update();
  for(const p of peds)if(!p.m.recoil&&!p.dead)p.step(dt,P);
  jostle(dt);makeWay(dt);
  impact.update(dt);damage.update(dt);
  for(const p of peds)if(p.pram)pramStep(p.pram,p,dt);
  punch.step(dt);
  // Il cordolo si sale in pochi fotogrammi; P.y resta l'altezza del salto
  P.up=(P.up||0)+((D?0:stepUp(P.x,P.z))-(P.up||0))*(1-Math.exp(-dt*14));
  if(!P.down){hero.position.set(P.x,P.y+P.up+.12,P.z);hero.rotation.y=P.h;
  pose(hero,P.v*ROLES.verde.body.scale.x/hero.scale.x,dt,{air:P.y>.08,turn:P.turn,act:P.dance?'dance':0});
  punch.animate(hero);}
  tick++;
  for(const [i,p] of peds.entries()){
    p.m.hold=false;if(p.dead)continue;
    // Oltre 90 m la posa è ferma: non serve ricalcolare lo scheletro; su telefono oltre 130 m sono pochi pixel
    const far=Math.hypot(p.x-P.x,p.z-P.z);
    if(!p.m.recoil&&far>=90){p.m.matrixWorldAutoUpdate=p.m.visible=far<(touch?130:260);p.m.hold=(tick+i)%4>0;continue}
    p.m.matrixWorldAutoUpdate=p.m.visible=true;
    // Oltre 30 m lo scheletro si muove a fotogrammi alterni: a quella distanza non si nota
    p.wait=(p.wait||0)+dt;if(far>30&&!p.m.recoil&&(tick+i)%2){p.m.hold=true;continue}
    const dt1=p.wait;p.wait=0;
    p.m.scared=!!p.panic;pose(p.m,p.m.recoil?0:p.v,dt1);
    if(p.pram&&!p.pram.loose&&!p.m.recoil)holdPram(p.m);
    if(p.phone){if(p.cross){p.m.J[1].rotateX(.5);p.m.J[4].rotateX(-.55);p.m.J[5].rotateX(-1.5)}else p.phone=false}
    if(p.cross&&p.cross.hold>0){p.m.J[2].rotateX(-1.1);p.m.J[4].rotateX(-1.1);p.m.J[3].rotateX(-.9);p.m.J[5].rotateX(-.9)}
    if(p.m.recoil){
      punch.react(p.m,dt);
      if(!p.m.recoil)p.flee(P);
    }
  }
  for(const g of chat)if(!g.dead&&(g.recoil||Math.hypot(g.position.x-P.x,g.position.z-P.z)<90)){
    pose(g,0,dt,{act:'talk'});punch.react(g,dt);
  }
  for(const t of trains)stepTrain(t,dt);
  // telecamera dietro la spalla
  if(!on)P.yaw=(riverStart?riverStart.yaw:.456)+Math.sin(performance.now()/6000)*.12;
  idle+=dt;if(on&&!D&&goal&&idle>1.6&&iz<.3){let d=P.h-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));P.yaw+=d*Math.min(1,dt*1.1)}
  const cp=Math.cos(P.pitch),dir=[-Math.sin(P.yaw)*cp,Math.sin(P.pitch),-Math.cos(P.yaw)*cp];
  const offset=D&&touch?0:.5;
  const sx=-Math.cos(P.yaw)*offset,sz=Math.sin(P.yaw)*offset,ty=P.y+P.up+(D?1.9:role.eye);
  const R0=on?P.dist*(D?1.75:role.near)+(D?Math.abs(D.speed)*.05:0):7.5;let free=R0;
  for(let i=1;i<=14;i++){const d=R0*i/14;if(camHit(P.x+sx+dir[0]*d,ty+dir[1]*d,P.z+sz+dir[2]*d)){free=Math.max(.9,R0*(i-1)/14);break}}
  if(on)free=vegetation.clearance(P.x+sx,P.z+sz,dir,free);
  C.d+=(free-C.d)*(free<C.d?1-Math.exp(-dt*22):1-Math.exp(-dt*4));
  cam.position.set(P.x+sx+dir[0]*C.d,Math.max(.4,ty+dir[1]*C.d),P.z+sz+dir[2]*C.d);cam.lookAt(P.x+sx-dir[0]*8,ty-dir[1]*8,P.z+sz-dir[2]*8);
  hero.visible=!D&&C.d>1.1;window.VOLI?.update();window.METEO?.update(dt);sky.update(cam,dt);vegetation.update(cam,P);motorPool.update(cam,dt);
  const gx=Math.round((P.x+Math.sin(P.yaw)*28)/2)*2,gz=Math.round((P.z+Math.cos(P.yaw)*28)/2)*2;sun.target.position.set(gx,0,gz);sun.position.set(gx+SUN.x,SUN.y,gz+SUN.z);
  R.shadowMap.autoUpdate=sun.intensity>0&&!P.noshade; // senza sole né luna le ombre non si ridisegnano
  stT-=dt;if(on&&stT<0){stT=.4;const nc=!D&&nearCar();$('hint').textContent=nc?(touch?'':'E: sali in auto'):D?damage.dead(D)?(touch?'Auto distrutta: scendi':'E: scendi, l’auto è distrutta'):'':nearCar(true)?'Auto distrutta':'';document.body.classList.toggle('near',!!nc);$('use').textContent=D?'Scendi':'Sali';$('jump').textContent=D?'Freno':'Salta';const w=where();if(w&&w[0]!=street){street=w[0];$('via').textContent=w[0];const s=document.createElement('small');s.textContent=w[1];$('via').append(s);$('via').style.opacity=1;clearTimeout(step.t);step.t=setTimeout(()=>$('via').style.opacity=0,4200)}}
}

/* minimappa */
// Il foglio copre circa 320 metri attorno al suo centro e si ridisegna quando ci si allontana
const S=1.7,MM=document.createElement('canvas'),MC=[1e9,0];MM.width=MM.height=1100;
const boxed=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return{p,bb:[a,b,c,d]}};
const SHEET={green:[...MAP.green.map(q=>q.p),...COMUNE_AREAS.filter(a=>a.k!=5&&a.k!=3).map(a=>a.p)].map(boxed),lots:[...MAP.parking,...COMUNE_AREAS.filter(a=>a.k==5).map(a=>a.p)].map(boxed),
  roads:ALL_ROADS.map(r=>({...boxed(r.p),w:r.w,t:r.t})),blocks:[...MAP.buildings.filter(b=>!b.canopy),...COMUNE_BUILDINGS,...RECINTI.all].map(b=>({...boxed(b.p),t:b.t})),
  water:[W,...CANAL.slice(1).map((b,i)=>[CANAL[i],b]).filter(([a,b])=>b[0]-a[0]<20).map(([a,b])=>[[a[0],a[1]],[b[0],b[1]],[b[0],b[2]],[a[0],a[2]]])].map(boxed),rail:[TOWN.RAIL[0],TC,TOWN.RAIL[1]].map(boxed)};
function drawSheet(x,z){
  MC[0]=x;MC[1]=z;const g=MM.getContext('2d'),R=550/S,on=v=>v.bb[0]<x+R&&v.bb[2]>x-R&&v.bb[1]<z+R&&v.bb[3]>z-R;
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#8f9a86';g.fillRect(0,0,1100,1100);g.setTransform(S,0,0,S,550-x*S,550-z*S);g.lineCap=g.lineJoin='round';
  const path=p=>{g.beginPath();p.forEach((a,i)=>i?g.lineTo(...a):g.moveTo(...a))},poly=(v,c)=>{g.fillStyle=c;path(v.p);g.closePath();g.fill()},ln=(v,w,c)=>{g.strokeStyle=c;g.lineWidth=w;path(v.p);g.stroke()};
  for(const v of SHEET.green)if(on(v))poly(v,'#7fae55');for(const v of SHEET.lots)if(on(v))poly(v,'#a9a9ad');for(const v of SHEET.water)if(on(v))poly(v,'#4f9fc4');
  for(const v of SHEET.roads)if(on(v))ln(v,v.w,v.t==6?'#c98a6d':v.t==7?'#b9ab84':'#f4f1e6');for(const v of SHEET.blocks)if(on(v))poly(v,v.t=='M'?'#c7402d':'#4b5060');for(const v of SHEET.rail)ln(v,7,'#2f8f57');
}
const mg=$('map').getContext('2d');
function mini(){const r=176;if(Math.hypot(P.x-MC[0],P.z-MC[1])>180)drawSheet(P.x,P.z);mg.setTransform(1,0,0,1,0,0);mg.fillStyle='#8f9a86';mg.fillRect(0,0,352,352);mg.translate(r,r);mg.rotate(P.yaw+Math.PI);mg.scale(1.25,1.25);mg.drawImage(MM,-550+(MC[0]-P.x)*S,-550+(MC[1]-P.z)*S);mg.setTransform(1,0,0,1,0,0);
  const at=(x,z)=>{const a=P.yaw+Math.PI,dx=(x-P.x)*S*1.25,dz=(z-P.z)*S*1.25;let X=dx*Math.cos(a)-dz*Math.sin(a),Y=dx*Math.sin(a)+dz*Math.cos(a);const l=Math.hypot(X,Y);if(l>150){X*=150/l;Y*=150/l}return[r+X,r+Y]};
  for(const [x,z,t,c] of[[82,42,'C','#c7402d'],[-24,-172,'M','#2f8f57'],[2191,269,'S','#2b5f93']]){const [X,Y]=at(x,z);mg.fillStyle=c;mg.beginPath();mg.arc(X,Y,17,0,7);mg.fill();mg.fillStyle='#fff';mg.font='800 24px "Barlow Condensed",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(t,X,Y+1)}
  window.VOLI?.map(mg,at);
  mg.save();mg.translate(r,r);mg.rotate(P.yaw-P.h);mg.fillStyle='#ffd23f';mg.strokeStyle='#1d2433';mg.lineWidth=4;mg.beginPath();mg.moveTo(0,-17);mg.lineTo(12,13);mg.lineTo(0,7);mg.lineTo(-12,13);mg.closePath();mg.stroke();mg.fill();mg.restore()}

// traffico: le stesse auto, guidate dal computer
for(let i=0;i<9;i++){const a=new Agent(null,true);a.m=addCar(pickType(),a.x,a.z,a.h,CARC[i%7]);a.m.agent=a;cars.push(a)}

// Partenze alternative con #naviglio, #sant-agata, #donatori-di-sangue, #camporicco oppure #x,z
{const goTo={'sant-agata':[2150,250],'donatori-di-sangue':[-226,96],'camporicco':[-45,739]},h=(()=>{try{return decodeURIComponent(location.hash.slice(1))}catch{return''}})(),q=goTo[h]||h.split(',').map(Number);
 if(q.length==2&&q.every(isFinite)&&h){const n=nodes.filter((n,i)=>n.ok&&adj[i].length).sort((a,b)=>Math.hypot(a[0]-q[0],a[1]-q[1])-Math.hypot(b[0]-q[0],b[1]-q[1]))[0];P.x=n[0];P.z=n[1]}
 if(riverStart)Object.assign(P,riverStart);
 TOWN.update(P.x,P.z,150);sosta.plan();sosta.update(0,P.x,P.z,true);collide(P,.42);inTheWay.update(1);
 // chi del traffico partirebbe dentro una fila di auto ferme parte da un'altra strada
 for(const c of cars)for(let i=0;i<40&&inTheWay.list.some(o=>Math.hypot(o.x-c.x,o.z-c.z)<19);i++){let a;do a=Math.floor(Math.random()*nodes.length);while(!START(nodes[a])||!starts(a,true).length);c.a=a;c.e=starts(a,true)[0];c.t=Math.random()*c.len()*.8;const q=c.at();c.x=c.m.x=q[0];c.z=c.m.z=q[1];c.h=c.m.h=q[2]}}
// Se il dispositivo non regge, si abbassa la nitidezza un gradino alla volta; se avanza margine, risale.
// Aprendo il gioco con ?fps in fondo all'indirizzo si leggono fotogrammi al secondo e nitidezza in uso.
const pace=(()=>{
  const LOW=Math.min(1,SHARP),show=/[?&]fps/.test(location.search)&&document.body.appendChild(document.createElement('div'));
  if(show)show.style.cssText='position:fixed;left:14px;top:206px;white-space:pre;padding:4px 10px;background:#000a;color:#fff;font:600 15px system-ui;border-radius:6px;pointer-events:none;z-index:9';
  let n=0,sum=0,slow=0,time=0,ratio=SHARP,calm=0,ceil=SHARP,skip=3,fine=0;
  const set=r=>{ratio=r;R.setPixelRatio(r)};
  const tick=ms=>{
    if(!(ms>0)||ms>400){n=sum=slow=time=tick.js=tick.gl=0;return} // scheda in secondo piano o caricamento
    // uno scatto isolato non dipende dalla nitidezza: si conta tra i lenti ma non la abbassa
    time+=ms;if(ms>25)slow++;if(ms<60){n++;sum+=ms}if(time<1500||!n)return;
    if(skip>0){skip--;n=sum=slow=time=tick.js=tick.gl=0;return} // all'avvio si caricano ancora modelli e texture
    if(sum/n>=17.6)fine=0;else if(++fine>=40){fine=0;ceil=Math.min(SHARP,ceil+.15)} // dopo un minuto fluido si ritenta
    const mean=sum/n;if(show)show.textContent=Math.round(1000/mean)+' fps, '+slow+' lenti, nitidezza '+Math.round(ratio/SHARP*100)+'%\ncalcolo '+(tick.js/n).toFixed(1)+' ms, invio '+(tick.gl/n).toFixed(1)+' ms, '+R.info.render.calls+' oggetti'+(LUCE.amount.x?'':', luce rimbalzata spenta');
    // ultima risorsa, se rallenta già alla nitidezza minima: niente luce rimbalzata. Torna quando c'è di nuovo margine
    if(mean>21&&ratio<=LOW+.01)LUCE.amount.x=0;else if(mean<17.6&&ratio>=Math.min(SHARP,LOW+.3))LUCE.amount.x=1;
    if(mean>21&&ratio>LOW){if(calm<0)ceil=ratio-.15;set(Math.max(LOW,ratio-.2));calm=0}
    else if(mean<17.6&&ratio<ceil-.01){if(++calm>=5){set(Math.min(ceil,ratio+.15));calm=-2}}
    else calm=calm<0?calm+1:0;
    n=sum=slow=time=tick.js=tick.gl=0;
  };
  tick.js=tick.gl=0; // tempo del processore: calcolo del gioco e invio del disegno
  return tick;
})();
let last=0,mt=0;function loop(t){if(window.NOLOOP)return;if(VOLO.frame(t)){last=t;requestAnimationFrame(loop);return}pace(VOLO.flying?0:t-last);const dt=Math.min(.05,(t-last)/1000||.016);last=t;const a=performance.now();step(VOLO.time(dt));VOLO.view(dt);const b=performance.now();R.render(scene,cam);pace.js+=b-a;pace.gl+=performance.now()-b;if((mt=(mt+1)%2)==0)mini();requestAnimationFrame(loop)}
if(!window.NOLOOP)requestAnimationFrame(loop);
if(/[?&]prova/.test(location.search))document.head.append(Object.assign(document.createElement('script'),{src:'prova.js?v=5'}));
// ripresa della posizione quando la pagina si aggiorna
{const h=window.claude&&window.claude.hot;if(h&&h.snapshot){h.snapshot(()=>({x:P.x,z:P.z,yaw:P.yaw,h:P.h,on}));const f=d=>{if(d&&typeof d.x=='number'){Object.assign(P,{x:d.x,z:d.z,yaw:d.yaw,h:d.h});collide(P,.42);if(d.on)begin()}};h.ready?h.ready(f):f(h.data)}}
