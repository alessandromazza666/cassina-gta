// Doppia fila: file di auto accostate a cavallo del marciapiede e, accanto, chi si è fermato
// "solo un minuto" con le quattro frecce. Le posizioni sono inventate ma sempre le stesse:
// nascono dal tratto di strada, si caricano attorno al giocatore e si liberano lontano.
const sosta=(()=>{
  const IN=290,OUT=345,GAP=1,sites=[],active=new Set();
  const hash=n=>{let q=(n*7919+13)%2147483647;return()=>(q=q*16807%2147483647)/2147483647};

  // Un posto per tratto: rettilineo, largo, lontano da incroci, strisce e semafori
  function plan(){
    const stripesAt=[...crossings.map(([x,z])=>[x,z]),...COMUNE_CROSSINGS.map(c=>[c.x,c.z])];
    adj.forEach((list,a)=>{for(const e of list){
      if(e.b<a||e.w<6.5||e.bare)continue;
      const A=nodes[a],B=nodes[e.b];if(!A.ok||!B.ok)continue;
      const l=Math.hypot(B[0]-A[0],B[1]-A[1]),m0=adj[a].length==2?10:16,m1=adj[e.b].length==2?10:16,n=l-m0-m1>18?3:2,len=n*5.3;
      if(l-m0-m1<len+1)continue;
      const r=hash(a*131+e.b);r();if(r()<.25)continue;
      const dx=(B[0]-A[0])/l,dz=(B[1]-A[1])/l,t=m0+len/2+r()*(l-m0-m1-len),x=A[0]+dx*t,z=A[1]+dz*t;
      if(sites.some(s=>Math.hypot(s.x-x,s.z-z)<62))continue;
      if(stripesAt.some(q=>Math.hypot(q[0]-x,q[1]-z)<len/2+9))continue;
      if(signalStops.some(q=>Math.hypot(q.x-x,q.z-z)<30))continue;
      sites.push({a,e,t,x,z,dx,dz,n,side:r()<.5?-1:1,seed:a*131+e.b,cars:null,taken:new Set(),gap:null,lurker:null});
    }});
  }
  const spot=(s,t,o)=>[nodes[s.a][0]+s.dx*t-s.dz*o,nodes[s.a][1]+s.dz*t+s.dx*o];
  const fits=v=>{const q=hull(v,.12);
    if([...q,[v.x,v.z]].some(([x,z])=>RECINTI.hits(x,z,.1)||solids.some(s=>x>s.bb[0]&&x<s.bb[2]&&z>s.bb[1]&&z<s.bb[3]&&inPoly(x,z,s.p))||blockedWater(x,z)))return false;
    if(posts.some(([x,z,r])=>Math.hypot(x-v.x,z-v.z)<4&&(inPoly(x,z,q)||lineNear(x,z,[...q,q[0]])[0]<r)))return false;
    // non davanti a passi carrai, ciclabili e vialetti
    return !ALL_ROADS.some(r=>r.t>=4&&lineNear(v.x,v.z,r.p)[0]<r.w/2+2.3)};
  function open(s){
    const r=hash(s.seed+5),type=()=>{const k=r();return k<.27?'hatch':k<.52?'city':k<.76?'suv':k<.87?'sedan':'van'},w=s.e.w/2,h0=Math.atan2(s.dx,s.dz)+(s.side<0?Math.PI:0);
    s.cars=[];const row=[],types=Array.from({length:s.n},type),wide=Math.floor(r()*(s.n-1));
    let len=0;types.forEach((k,i)=>{len+=SPEC[k].length+(i<s.n-1?GAP+(i==wide?.5:0):0)});
    let t=s.t-len/2;
    const put=(k,id,t,o,tilt)=>{const color=CARC[Math.floor(r()*7)],[x,z]=spot(s,t,o*s.side);if(s.taken.has(k))return null;
      const v=addCar(id,x,z,h0+tilt,color);v.number=(s.seed*5+k*17)%96;
      if(!fits(v)){fleet.splice(fleet.indexOf(v),1);return null}
      park(v);v.site=s;v.slot=k;s.cars.push(v);return v};
    s.gap=null;
    types.forEach((id,i)=>{const L=SPEC[id].length;row.push(t+L/2);put(i,id,t+L/2,w-.45+(r()-.5)*.12,(r()-.5)*.05);t+=L;
      if(i<s.n-1){if(i==wide)s.gap=t+(GAP+.5)/2;t+=GAP+(i==wide?.5:0)}});
    // Dove una casa di fronte entra nella carreggiata la doppia fila chiuderebbe la strada: resta solo la prima
    const facing=o=>{for(let k=s.t-len/2-7;k<=s.t+len/2+7;k++){const [x,z]=spot(s,k,-s.side*o);if(solids.some(q=>!q.auto&&q.h>.5&&x>q.bb[0]&&x<q.bb[2]&&z>q.bb[1]&&z<q.bb[3]&&inPoly(x,z,q.p)))return true}return false};
    if([1.2,1.9,2.6].some(facing)){s.gap=null;active.add(s);return}
    // La seconda fila lascia libero il varco da cui sbuca chi attraversa
    const free=row.map((q,i)=>i).filter(i=>row[i]!==undefined),n=s.n==3&&r()<.35?2:1,first=Math.floor(r()*free.length);
    for(let j=0;j<n;j++){const i=(first+j*(first==0?2:1)+s.n)%s.n,id=type(),d=row[i]<s.gap?-1:1,off=Math.max(Math.abs(row[i]-s.gap)+.1+r()*.4,SPEC[id].length/2+.72),v=put(10+j,id,s.gap+d*off,w-.45-2.02-r()*.06,(r()-.5)*.07);
      if(v){v.hazard=1+r()*3;v.waiting=r()<.4}}
    active.add(s);
  }
  function close(s){
    for(const v of s.cars){if(v.site!==s)continue;unpark(v);const i=fleet.indexOf(v);if(i>=0)fleet.splice(i,1)}
    s.cars=null;s.lurker=null;active.delete(s);
  }
  // Un'auto presa dal giocatore non torna più al suo posto
  function take(v){if(!v.site)return;v.site.taken.add(v.slot);v.site.cars.splice(v.site.cars.indexOf(v),1);v.site=null;v.hazard=0;v.waiting=false}

  /* ---- quattro frecce: bagliore visibile anche da lontano, un solo disegno ---- */
  const MAXP=96,pos=new Float32Array(MAXP*3),geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
  const glow=new THREE.Points(geo,new THREE.PointsMaterial({size:.62,color:'#ff9a1f',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    map:tex(64,64,g=>{const k=g.createRadialGradient(32,32,1,32,32,31);k.addColorStop(0,'#fff');k.addColorStop(.18,'#ffffffb0');k.addColorStop(.5,'#ffffff30');k.addColorStop(1,'#fff0');g.fillStyle=k;g.fillRect(0,0,64,64)})}));
  glow.frustumCulled=false;scene.add(glow);
  let time=0;
  const lit=v=>!!v.hazard&&(time+v.hazard)%.74<.4; // circa 80 lampeggi al minuto
  function flash(){
    let n=0;
    for(const s of active)for(const v of s.cars){if(!lit(v)||n+4>MAXP)continue;
      const q=SPEC[v.id],S=Math.sin(v.h),C=Math.cos(v.h),y=motorPool.level(v.x,v.z);
      for(const [u,f,h]of[[-1,1,.68],[1,1,.68],[-1,-1,.86],[1,-1,.86]]){const a=u*(q.width/2-.2),b=f*(q.length/2+.03);
        pos[n*3]=v.x+S*b+C*a;pos[n*3+1]=y+h;pos[n*3+2]=v.z+C*b-S*a;n++}}
    geo.setDrawRange(0,n);glow.visible=n>0;geo.attributes.position.needsUpdate=true;
  }

  let wait=0;
  function update(dt,x,z,all){
    time+=dt;
    if((wait-=dt)<0||all){wait=.25;let opened=0;
      for(const s of sites){const d=Math.hypot(s.x-x,s.z-z);
        if(s.cars&&d>OUT)close(s);
        else if(!s.cars&&d<IN&&(all||!opened&&!cars.some(c=>Math.hypot(c.x-s.x,c.z-s.z)<30))){open(s);opened++}}}
    flash();
  }
  return{plan,update,take,lit,sites,active,spot};
})();

/* ---- traffico e passeggini attorno agli ostacoli ---- */
// Ingombri fermi o lenti sulla carreggiata, riletti cinque volte al secondo
const inTheWay=(()=>{
  let list=[],wait=0;
  function update(dt){
    if((wait-=dt)>0)return;wait=.2;list=[];
    for(const v of fleet)if(v!==D&&(!v.agent||v.agent.halt>0)&&Math.abs(v.x-P.x)<330&&Math.abs(v.z-P.z)<330)list.push({x:v.x,z:v.z,h:v.h,w:SPEC[v.id].width/2,l:SPEC[v.id].length/2,gap:.38,who:v.agent});
    // chi spinge un passeggino gira attorno anche alle auto in coda; le altre auto invece aspettano
    for(const c of cars)if(c.still>2&&!(c.halt>0))list.push({x:c.x,z:c.z,h:c.h,w:SPEC[c.m.id].width/2,l:SPEC[c.m.id].length/2,gap:.38,who:c,queue:true});
    for(const p of peds)if(p.pram&&!p.dead)list.push({x:p.x,z:p.z,h:0,w:.4,l:.8,gap:.75,who:p,soft:true});
    for(const b of impact.bodies)list.push({x:b.p[0],z:b.p[2],h:0,w:.75,l:.75,gap:.3,soft:true,body:true});
    for(const p of peds)if(p.pram&&p.pram.loose)list.push({x:p.pram.x,z:p.pram.z,h:0,w:.4,l:.5,gap:.6,soft:true});
  }
  // Ostacoli nel riferimento della tratta: f davanti a chi guida, o dalla mezzeria verso la sua destra
  function ahead(ag,near,far,fn){
    const a=nodes[ag.a],b=nodes[ag.e.b],l=ag.len(),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
    for(const s of list){if(s.who===ag)continue;const px=s.x-a[0],pz=s.z-a[1],t=px*dx+pz*dz,f=t-ag.t;
      if(t<-2||t>l+2||f<near-s.l||f>far+s.l)continue;const o=pz*dx-px*dz;if(Math.abs(o)>ag.e.w/2+3)continue;
      const c=Math.abs(Math.sin(s.h)*dx+Math.cos(s.h)*dz),q=Math.sqrt(Math.max(0,1-c*c));
      const w=c*s.w+q*s.l;if(Math.abs(o)-w<ag.e.w/2+.2)fn(f,o,w,c*s.l+q*s.w,s)}
  }
  return{update,ahead,get list(){return list}};
})();
const LANE=1.55,HALFCAR=.95;
// Quanto si può stare a destra prima di un muro o di un palo: nelle vie vecchie qualche casa entra nella carreggiata.
// Si guarda quattro volte al secondo, da poco dietro a quindici metri avanti. ag.tight: metri alla strettoia
function room(ag,dt){
  if((ag.peek=(ag.peek||0)-dt)>0)return ag.room;
  ag.peek=.25;ag.room=9;ag.tight=99;if(ag.e.giro||Math.hypot(ag.x-P.x,ag.z-P.z)>330)return 9;
  const a=nodes[ag.a],b=nodes[ag.e.b],l=ag.len(),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,t0=Math.max(0,ag.t-3),t1=Math.min(l,ag.t+15);let free=9;
  const at=t=>[a[0]+dx*t,a[1]+dz*t],[p,q]=[at(t0),at(t1)],x0=Math.min(p[0],q[0])-3,x1=Math.max(p[0],q[0])+3,z0=Math.min(p[1],q[1])-3,z1=Math.max(p[1],q[1])+3;
  const found=(t,o)=>{free=Math.min(free,o);if(o-HALFCAR-.15<LANE-.3)ag.tight=Math.min(ag.tight,t-ag.t)};
  for(const s of solids){if(s.auto||s.h<.5||s.bb[2]<x0||s.bb[0]>x1||s.bb[3]<z0||s.bb[1]>z1)continue;
    for(let t=t0;t<=t1;t+=1)for(let o=.2;o<2.9;o+=.2){const [x,z]=at(t);if(inPoly(x-dz*o,z+dx*o,s.p)){found(t,o-.1);break}}}
  for(const [x,z,r]of posts){if(x<x0||x>x1||z<z0||z>z1)continue;const u=x-a[0],w=z-a[1],t=u*dx+w*dz,o=w*dx-u*dz;if(t>=t0&&t<=t1&&o>-.3&&o-r<2.9)found(t,o-r)}
  return ag.room=Math.max(free-HALFCAR-.15,-(ag.e.w/2-HALFCAR));
}
// Corsia e velocità di un'auto del traffico: aggira la doppia fila, ma prima dà strada a chi arriva
function overtake(ag,dt){
  const own=Math.min(LANE,room(ag,dt));
  let lane=own,near=own<LANE-.3?ag.tight:99,end=0,go=1,low=-9,cap=own;
  inTheWay.ahead(ag,-3,26,(f,o,w,l,s)=>{
    if(s.queue||s.body&&ag.force>0)return; // ingorgo: si passa comunque, a passo d'uomo
    // un corpo o un passeggino in mezzo alla strada: se a destra ci si passa, si passa a destra
    const keep=o+w+s.gap*.5+HALFCAR;if(s.soft&&o>=-.7&&o<.5&&keep<ag.e.w/2-.25){cap=Math.min(Math.max(cap,keep),ag.room);low=Math.max(low,keep);if(ag.lane<keep-.15)near=Math.min(near,f-l);return}
    if(o<-.7){low=Math.max(low,o+w+s.gap*.6+HALFCAR);if(ag.lane<low)near=Math.min(near,f-l);return}
    const free=o-w-s.gap-HALFCAR;if(free>=lane&&free>=own)return;
    lane=Math.min(lane,free);near=Math.min(near,f-l);end=Math.max(end,f+l)});
  // Occupato anche dall'altro lato: se il varco basta si rientra solo quanto serve,
  // se no si aspetta (di solito è un passeggino che sta girando attorno alla fila)
  const squeeze=lane<own-.3&&lane<low-.15;if(!squeeze&&lane<low)lane=Math.min(cap,low);
  const shut=lane<-(ag.e.w/2-.8);if(shut)lane=-(ag.e.w/2-.95);
  const fx=Math.sin(ag.h),fz=Math.cos(ag.h),passing=ag.lane<.6;ag.passing=passing;
  const other=(x,z,h,his)=>{if(Math.cos(h-ag.h)>-.6)return;const dx=x-ag.x,dz=z-ag.z,f=dx*fx+dz*fz,s=Math.abs(dx*fz-dz*fx);if(f<0||s>4.5)return;
    if(lane<.6&&!passing&&near<19&&f<end+30)go=near<12.5?0:.35;       // sto per invadere l'altra corsia
    if(his&&!passing&&f<24)go=0};                                   // lui è già in mezzo: lo aspetto
  if(ag.held<9){for(const c of cars)if(c!==ag)other(c.x,c.z,c.h,c.passing);if(D)other(D.x,D.z,D.h,false)}
  ag.held=go===0?ag.held+dt:Math.max(0,ag.held-dt*.5);
  // Muso contro muso da qualche secondo: chi può si accosta al suo bordo e ci resta finché l'altro è passato
  if(ag.still>7&&cars.some(c=>{if(c===ag||Math.cos(c.h-ag.h)>-.6)return false;const dx=c.x-ag.x,dz=c.z-ag.z,f=dx*fx+dz*fz;return f>0&&f<7&&Math.abs(dx*fz-dz*fx)<2.1}))ag.hug=6;
  if(ag.hug>0){lane=Math.max(lane,Math.min(ag.room,ag.e.w/2-.95));if(ag.v>.3)ag.hug-=dt}
  const err=lane-ag.lane;
  // chi svolta e si trova subito la fila davanti rallenta finché non è nella corsia giusta
  if(near>-1&&Math.abs(err)>.25)go=Math.min(go,clampN((near-2.6)/(Math.abs(err)/1.6+.4)/ag.sp,.2,1));
  // un passeggino abbandonato non si sposta da solo: dopo l'attesa si passa a passo d'uomo
  if((shut||squeeze&&ag.held<9)&&!(ag.force>0)&&near<12&&near>2)go=0;
  // muso contro muso accanto a un ostacolo: da fermi a lungo ci si stringe a destra manovrando piano
  const rate=Math.min(1.7,Math.max(ag.v*.65,ag.still>12?.35:0)),move=Math.max(-rate*dt,Math.min(rate*dt,err));
  ag.lane+=move;ag.drift=move/dt;
  return go;
}
