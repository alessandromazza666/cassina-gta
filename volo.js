// Vista dall'alto. È la stessa scena del gioco: la telecamera si stacca dal giocatore, sale sopra il paese e scende
// fino alla strada senza cambiare mondo. Vicino al punto inquadrato ci sono i riquadri completi, oltre c'è la
// versione leggera di lontano.js. Quando niente si muove non si ridisegna.
const VOLO=window.VOLO=(()=>{
  let MAX=4300; // gli aerei lo alzano: VOLO.reach
  const MIN=16,RISE=230,UP=1.3,DOWN=1.4,NEAR=340,DETAIL=950; // metri dal punto inquadrato, secondi
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,ease=t=>t*t*(3-2*t),body=document.body,mix=(a,b,t)=>a+(b-a)*t;
  const $c=document.getElementById('c'),lim=(v,a,b)=>Math.min(b,Math.max(a,v));
  // k: 0 in strada, 1 in volo; way: verso del moto
  let k=0,way=0,open=false,busy=false,dirty=0,down=DOWN;
  // F: dove si guarda adesso; G: dove si sta andando. d distanza, az direzione, tilt correzione data a mano all'inclinazione
  const F={x:0,z:0,d:RISE,az:0,tilt:0},G={...F},eye=new THREE.PerspectiveCamera(),bb=[1e9,1e9,-1e9,-1e9];
  for(const q of COMUNE_BOUND){bb[0]=Math.min(bb[0],q[0]);bb[1]=Math.min(bb[1],q[1]);bb[2]=Math.max(bb[2],q[0]);bb[3]=Math.max(bb[3],q[1])}

  /* ---- telecamera ---- */
  // Più si scende più lo sguardo si alza verso le facciate: 0 a terra, 1 da millecinquecento metri in su
  const height=d=>lim(Math.log(d/MIN)/Math.log(1500/MIN),0,1);
  const polar=s=>lim(1.3-.72*height(s.d)+s.tilt,.04,1.42);
  let lift=0;
  function aim(o,s,rest){
    const h=height(s.d),p=polar(s),r=s.d*Math.sin(p),y=mix(5,0,Math.min(1,h*2)),x=s.x+r*Math.sin(s.az),z=s.z+r*Math.cos(s.az);
    // mai dentro un palazzo: se la telecamera ci finisce, si alza sopra il tetto
    let up=Math.max(2,y+s.d*Math.cos(p)),top=up;if(up<100)for(const b of near(x,z))if(up<b.h+3&&inPoly(x,z,b.p))top=Math.max(top,b.h+3);
    lift=rest?top-up:lift+(top-up-lift)*.18;if(Math.abs(top-up-lift)>.05)dirty=Math.max(dirty,2);
    o.position.set(x,up+lift,z);o.lookAt(s.x,y,s.z);o.updateMatrixWorld();
  }
  const grid=new Map();let filled=false;
  function near(x,z){
    if(!filled){filled=true;for(const b of CASE)if(b&&b.p){const h=b.h||b.m||12,q=boxed(b.p).bb;for(let i=Math.floor((q[0]-2)/40);i*40<q[2]+2;i++)for(let j=Math.floor((q[1]-2)/40);j*40<q[3]+2;j++){const g=i+','+j;grid.has(g)||grid.set(g,[]);grid.get(g).push({p:b.p,h,b})}}}
    return grid.get(Math.floor(x/40)+','+Math.floor(z/40))||[];
  }
  // foschia, profondità e ombre crescono con la quota; e: quanto si è in volo
  function air(d,e){
    ORA.volo(Math.max(e,api.quiet?1:0));scene.fog.near=mix(ORA.ORA.near,130+d*1.15,e);scene.fog.far=mix(ORA.ORA.far,900+d*5,e);
    cam.near=mix(.2,Math.max(.3,d*.02),e);cam.far=mix(900,scene.fog.far+300,e);cam.updateProjectionMatrix();
  }
  const shade={x:1e9,z:0,s:70,t:0};
  function shadows(x,z,s){
    const q=sun.shadow.camera,l=SUN.length(),far=s*1.6+120;
    Object.assign(q,{left:-s,right:s,top:s,bottom:-s,near:1,far:2*far});q.updateProjectionMatrix();
    sun.shadow.normalBias=Math.max(.06,s/1024*.8);sun.target.position.set(x,0,z);sun.position.set(x+SUN.x/l*far,SUN.y/l*far,z+SUN.z/l*far);
    Object.assign(shade,{x,z,s,t:performance.now()});R.shadowMap.needsUpdate=true;
  }
  function landed(){ // tutto come lo vuole il gioco
    air(0,0);if(cables)cables.visible=true;FOTO.mode.x=0;LONTANO.root.visible=false;R.shadowMap.autoUpdate=true;
    Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:1,far:320});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.06;
  }
  const time=dt=>k?Math.max(1e-4,dt*(1-ease(k))):dt; // salendo il gioco rallenta fino a fermarsi, scendendo riparte
  // Passaggio fra la telecamera del gioco e quella in volo: si chiama dopo il gioco, a ogni fotogramma
  function view(dt){
    if(!way&&!k)return;
    k=lim(k+way*dt/(way>0?UP:down),0,1);if(calm&&way)k=way>0?1:0;
    if(way>0)LONTANO.prepare(9);
    const e=ease(k);aim(eye,F,true);
    // prima in alto e poi indietro: non si attraversano i palazzi alle spalle
    const p=cam.position,q=eye.position;p.set(mix(p.x,q.x,e*e),mix(p.y,q.y,e),mix(p.z,q.z,e*e));
    cam.quaternion.slerp(eye.quaternion,e);cam.updateMatrixWorld();air(F.d,e);hero.visible=!D&&(k>0||hero.visible);
    vegetation.update(cam,P);LONTANO.sync();
    if(way<0&&!k){way=0;body.classList.remove('volo');landed();calmDown(!!(LIVELLI.lit||LIVELLI.civic));LIVELLI.paint()}
    if(way>0&&k===1)arrive();
  }
  function arrive(){
    way=0;LONTANO.prepare(1e9);LONTANO.sync();calmDown(true);R.shadowMap.autoUpdate=false;shade.x=1e9;dirty=3;body.classList.add('alto');
    sound.ctx&&sound.ctx.suspend().catch(()=>{});LIVELLI.show();
  }

  /* ---- fotogrammi in volo ---- */
  let last=0,parked=[1e9,0],trip=null,slow=0,soft=false,rested=true;const held=new Set();
  // vero se il fotogramma è suo; il gioco intanto sta fermo
  function frame(t){
    if(k<1||way)return false;
    const dt=Math.min(.05,(t-last)/1000||.016),gap=t-last;last=t;
    if(held.size&&!typing()){
      const on=(...c)=>c.some(q=>held.has(q))?1:0,s=G.d*.9*dt,f=on('KeyW','ArrowUp')-on('KeyS','ArrowDown'),r=on('KeyD','ArrowRight')-on('KeyA','ArrowLeft');
      G.x+=(-Math.sin(G.az)*f+Math.cos(G.az)*r)*s;G.z+=(-Math.cos(G.az)*f-Math.sin(G.az)*r)*s;G.az+=(on('KeyQ')-on('KeyE'))*dt*1.3;
      if(on('Equal','NumpadAdd','BracketRight'))zoom(1-dt*1.6);if(on('Minus','NumpadSubtract','Slash'))zoom(1+dt*1.6);
    }
    if(trip){const u=lim((t-trip.t0)/trip.ms,0,1),e=ease(u),a=trip.from,b=trip.to;
      F.x=mix(a.x,b.x,e);F.z=mix(a.z,b.z,e);F.d=a.d*(b.d/a.d)**e*(1+trip.hop*Math.sin(Math.PI*e));F.az=mix(a.az,b.az,e);F.tilt=mix(a.tilt,b.tilt,e);Object.assign(G,b);dirty=2;
      if(u===1){Object.assign(F,b);const f=trip.done;trip=null;f()}}
    else{
      G.x=lim(G.x,bb[0],bb[2]);G.z=lim(G.z,bb[1],bb[3]);const c=calm?1:1-Math.exp(-dt*11);let off=0;
      for(const q of['x','z','az','tilt']){const v=G[q]-F[q];F[q]+=v*c;off+=Math.abs(v)/(q=='x'||q=='z'?F.d*.0008:.0008)}
      const v=Math.log(G.d/F.d);F.d*=Math.exp(v*c);off+=Math.abs(v)/.0008;if(off>1)dirty=Math.max(dirty,2);else Object.assign(F,G)}
    const moving=dirty>0;
    aim(cam,F);air(F.d,1);FOTO.mode.x=1;LONTANO.root.visible=true;
    const s=lim(F.d*.95,90,2700),grown=TOWN.update(F.x,F.z,0,{ms:moving?5:11,reach:F.d<DETAIL?NEAR:0,shade:s});
    if(grown){LONTANO.sync();dirty=Math.max(dirty,1)}
    if(FOTO.news){FOTO.news=false;dirty=Math.max(dirty,1)}
    if(F.d<700&&Math.hypot(F.x-parked[0],F.z-parked[1])>25){parked=[F.x,F.z];sosta.update(0,F.x,F.z,true)}
    if(!dirty){if(!rested){rested=true;if(soft){soft=false;R.setPixelRatio(SHARP)}shadows(F.x,F.z,s);paint()}return true}
    dirty--;rested=false;
    // le ombre si rifanno quando ci si è spostati abbastanza, non a ogni fotogramma
    if(shade.x>1e8||t-shade.t>220&&(Math.hypot(F.x-shade.x,F.z-shade.z)>shade.s*.22||s/shade.s>1.3||s/shade.s<.72))shadows(F.x,F.z,s);
    // se il telefono non regge, mentre ci si muove si abbassa la nitidezza; da fermi torna piena
    if(gap<200)slow=slow*.9+gap*.1;if(slow>24&&!soft){soft=true;R.setPixelRatio(SHARP*.68)}
    paint();return true;
  }
  let cables=null;
  function paint(){(cables||=scene.getObjectByName('Cavi')).visible=F.d<600;sky.update(cam,0);vegetation.update(cam);motorPool.mirror=false;motorPool.update(cam,0);motorPool.mirror=true;R.render(scene,cam);LIVELLI.draw()}

  /* ---- spostamenti ---- */
  // vola fino a un punto; hop: quanto ci si alza a metà strada
  function go(to,ms){
    const b={x:lim(to.x??F.x,bb[0],bb[2]),z:lim(to.z??F.z,bb[1],bb[3]),d:lim(to.d??F.d,MIN,MAX),az:to.az??F.az,tilt:to.tilt??0};
    b.az=F.az+Math.atan2(Math.sin(b.az-F.az),Math.cos(b.az-F.az));if(trip)trip.done();
    const way=Math.hypot(b.x-F.x,b.z-F.z);ms??=lim(500+way*.6+Math.abs(Math.log(b.d/F.d))*350,500,2200);
    return new Promise(done=>{trip={t0:performance.now(),ms:calm?1:ms,from:{...F},to:b,hop:Math.min(1.2,way/Math.max(F.d,b.d)*.18),done};last=performance.now()});
  }
  const wide=()=>innerWidth<=760?1900:1450;
  const home=ms=>go({x:380,z:330,d:wide(),az:0},ms);
  let push=0;
  function zoom(q,at){
    trip&&trip.done();trip=null;
    // già in basso e si continua ad avvicinare: si scende in strada
    if(q<1&&G.d<=MIN*1.01){push+=1-q;if(push>.45){push=0;fall(spot(F.x,F.z,facing()))}return}
    push=0;const d=lim(G.d*q,MIN,MAX),r=d/G.d;if(at){G.x=at.x+(G.x-at.x)*r;G.z=at.z+(G.z-at.z)*r}G.d=d;G.tilt*=.96;dirty=Math.max(dirty,2);
  }
  const facing=()=>Math.atan2(-Math.sin(F.az),-Math.cos(F.az));

  /* ---- salire e scendere ---- */
  function hush(){letGo()}
  // now: senza salita, per chi arriva da un collegamento alla mappa
  function rise(now){
    if(!on||open||way||k||window.NOLOOP||typeof LIVELLI==='undefined')return;
    if(P.down){say('Prima rialzati.');return}
    open=true;hush();sound.engine(0,false);body.classList.add('volo');if(document.pointerLockElement)document.exitPointerLock();
    LIVELLI.load();FOTO.wide();FOTO.mode.x=1;LONTANO.root.visible=LONTANO.ready;
    Object.assign(F,{x:P.x,z:P.z,d:RISE,az:Math.atan2(-Math.sin(P.yaw),-Math.cos(P.yaw)),tilt:0});Object.assign(G,F);parked=[1e9,0];
    if(now===true){k=1;Object.assign(F,{x:380,z:330,d:wide(),az:0});Object.assign(G,F);arrive()}else way=1;
  }
  // to: dove scendere, come lo restituisce spot(); senza, si torna dov'eri
  async function fall(to){
    if(!open||busy)return;
    if(k<1){open=false;way=-1;down=DOWN;return} // ci ha ripensato mentre saliva
    busy=true;const p=to||P,yaw=to?to.h:P.yaw,az=Math.atan2(-Math.sin(yaw),-Math.cos(yaw)),there=Math.hypot(p.x-F.x,p.z-F.z);
    LIVELLI.hide();
    if(there>30||F.d>90)await go({x:p.x,z:p.z,d:Math.min(F.d,70),az});
    // si aspetta che i palazzi attorno siano completi, senza bloccare il telefono
    for(const t0=performance.now();performance.now()-t0<4000&&TOWN.units.some(u=>!u.group&&p.x>u.bb[0]-120&&p.x<u.bb[2]+120&&p.z>u.bb[1]-120&&p.z<u.bb[3]+120);)await new Promise(requestAnimationFrame);
    if(to)move(to);else{TOWN.update(P.x,P.z,120);sosta.update(0,P.x,P.z,true)}
    if(!LIVELLI.lit&&!LIVELLI.civic)calmDown(false);
    if(soft){soft=false;R.setPixelRatio(SHARP)}
    const x=F.x,z=F.z,d=F.d,a=F.az,tl=F.tilt;landed();Object.assign(F,{x,z,d,az:a,tilt:tl});FOTO.mode.x=1;LONTANO.root.visible=true;air(F.d,1);
    body.classList.remove('alto');sound.ctx&&sound.ctx.resume().catch(()=>{});cv.focus();held.clear();down=DOWN;way=-1;open=busy=false;
  }

  /* ---- niente violenza con i dati accesi o in volo: passanti e traffico escono di scena, i pugni non partono ---- */
  let away=null;
  function calmDown(yes){
    if(yes===!!away)return;api.quiet=yes;if(!k)ORA.volo(yes?1:0);body.classList.toggle('quieto',yes);
    if(yes){
      punch.cancel();away={cars:cars.splice(0),peds:peds.splice(0),chat:chat.splice(0),shown:[]};
      // chi non si vede non deve nemmeno fermare chi passa: fuori anche ostacoli, corpi a terra e ruote dei passeggini
      const still=new Set(away.chat.map(g=>g.post));away.posts=posts.filter(p=>still.has(p));for(let i=posts.length;i--;)if(still.has(posts[i]))posts.splice(i,1);
      away.bodies=impact.bodies.filter(b=>!b.hero);for(const b of away.bodies)impact.bodies.splice(impact.bodies.indexOf(b),1);pramWheels.visible=false;
      for(const c of away.cars){const i=fleet.indexOf(c.m);if(i>=0)fleet.splice(i,1)}
      scene.traverse(o=>{if((crowd.includes(o)||prams.some(p=>p.g===o)||o.name==='Sangue')&&o.visible){o.visible=false;away.shown.push(o)}});
    }else{
      cars.push(...away.cars);peds.push(...away.peds);chat.push(...away.chat);fleet.push(...away.cars.map(c=>c.m));posts.push(...away.posts);impact.bodies.push(...away.bodies);pramWheels.visible=true;for(const o of away.shown)o.visible=true;away=null;
    }
  }

  /* ---- comandi in volo ---- */
  const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');
  const ray=new THREE.Vector3();
  // punto a terra sotto un punto dello schermo; verso l'orizzonte ci si ferma a una distanza ragionevole
  function ground(X,Y){
    ray.set(X/tela.w*2-1,1-Y/tela.h*2,.5).unproject(cam).sub(cam.position).normalize();
    const p=cam.position,t=ray.y<-.02?Math.min(-p.y/ray.y,F.d*4):F.d*4;return{x:p.x+ray.x*t,z:p.z+ray.z*t,dir:ray.clone(),t};
  }
  const fingers=new Map();let grab=null,turning=false,moved=0,pinch=null;
  const shift=(dx,dz)=>{for(const q of[F,G]){q.x=lim(q.x+dx,bb[0],bb[2]);q.z=lim(q.z+dz,bb[1],bb[3])}dirty=2};
  const pair=()=>{const [a,b]=[...fingers.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,l:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x)}};
  const mine=e=>e.target===$c&&(open||k>0),stop=e=>{e.stopImmediatePropagation();e.preventDefault()};
  addEventListener('pointerdown',e=>{
    if(!mine(e))return;stop(e);if(k<1||way||busy)return;if(typing())document.activeElement.blur();
    trip&&trip.done();trip=null;Object.assign(G,F);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});try{$c.setPointerCapture(e.pointerId)}catch{}
    if(fingers.size===1){moved=0;turning=e.button===2||e.shiftKey||e.ctrlKey;grab=ground(e.clientX,e.clientY)}else{moved=99;pinch=pair()}
  },true);
  addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId);if(!f)return;stop(e);if(busy||k<1)return;const dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;moved+=Math.hypot(dx,dy);
    if(fingers.size===1){if(moved<6)return;
      if(turning){G.az=F.az-=dx*.006;G.tilt=F.tilt=lim(F.tilt-dy*.005,-1.2,1);dirty=2;return}
      const g=ground(f.x,f.y);shift(grab.x-g.x,grab.z-g.z);aim(cam,F);
    }else if(fingers.size===2){
      const q=pair(),a=ground(pinch.x,pinch.y),turn=Math.atan2(Math.sin(q.a-pinch.a),Math.cos(q.a-pinch.a));
      zoom(pinch.l/Math.max(20,q.l),a);if(busy)return;F.d=G.d;F.x=G.x;F.z=G.z;G.az=F.az+=turn;aim(cam,F);
      const b=ground(q.x,q.y),c=ground(pinch.x,pinch.y);shift(c.x-b.x,c.z-b.z);aim(cam,F);pinch=q}
  },true);
  for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{
    if(!fingers.delete(e.pointerId))return;stop(e);
    if(n==='pointerup'&&!fingers.size&&moved<6&&!turning&&!busy&&k===1)LIVELLI.tap(e.clientX,e.clientY);
    if(fingers.size===1){const [f]=fingers.values();grab=ground(f.x,f.y)}
  },true);
  addEventListener('contextmenu',e=>{if(mine(e))e.preventDefault()});
  let outward=0;
  addEventListener('wheel',e=>{
    if(mine(e)){stop(e);if(k<1||way||busy)return;const y=e.deltaY*(e.deltaMode===1?30:1);zoom(Math.exp(lim(y,-160,160)*(e.ctrlKey?.008:.0019)),ground(e.clientX,e.clientY));return}
    // in strada: oltre la distanza massima la rotella porta sopra il paese
    if(e.target!==$c||!on)return;outward=e.deltaY>0&&P.dist>=11?outward+e.deltaY:0;if(outward>260){outward=0;stop(e);P.dist=5;rise()}
  },{capture:true,passive:false});
  addEventListener('keydown',e=>{
    if(open||way>0){e.stopImmediatePropagation();
      if(typing()){if(e.code=='Escape')document.activeElement.blur();return}
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(!e.repeat&&(e.code=='KeyV'||e.code=='Escape'&&!LIVELLI.close()))return void fall();
      if(k===1&&!/BUTTON|SUMMARY|A/.test(document.activeElement.tagName)&&/^(Key[WASDQE]|Arrow|Equal|Minus|Numpad(Add|Sub)|BracketRight|Slash)/.test(e.code)){held.add(e.code);e.preventDefault()}
    }else if(e.code=='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)rise();
  },true);
  addEventListener('keyup',e=>held.delete(e.code),true);addEventListener('blur',()=>{held.clear();fingers.clear()});
  addEventListener('resize',()=>{dirty=3});

  /* ---- dove si può scendere ---- */
  const built=(x,z)=>SHEET.blocks.some(b=>x>b.bb[0]-.5&&x<b.bb[2]+.5&&z>b.bb[1]-.5&&z<b.bb[3]+.5&&(inPoly(x,z,b.p)||lineNear(x,z,[...b.p,b.p[0]])[0]<.5));
  const rails=(x,z)=>[TOWN.RAIL[0],TC,TOWN.RAIL[1]].some(p=>lineNear(x,z,p)[0]<6);
  const clear=(x,z)=>inPoly(x,z,COMUNE_BOUND)&&!built(x,z)&&!RECINTI.hits(x,z,.5)&&!blockedWater(x,z)&&!rails(x,z);
  const canDrive=r=>r.t<4&&!androne(r)&&!r.giro&&r.w>3;
  // il punto di strada più vicino, dentro il comune
  function road(x,z,ok){
    let b=null;
    for(const r of ALL_ROADS){if(!ok(r))continue;for(let i=1;i<r.p.length;i++){const p=r.p[i-1],q=r.p[i],[d,X,Z]=segNear(x,z,p,q);
      if(b&&d>=b.d||!inPoly(X,Z,COMUNE_BOUND))continue;const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l)b={d,x:X,z:Z,dx:(q[0]-p[0])/l,dz:(q[1]-p[1])/l,r}}}
    return b;
  }
  const label=r=>r&&r.n>=0?MAP.names[r.n]:'';
  // yaw: verso in cui guarda la mappa. Restituisce null se lì attorno non si può arrivare
  function spot(x,z,yaw=P.yaw){
    const s=place(x,z,yaw),w=s&&where(s.x,s.z);if(w)s.name=w[0]; // lo stesso nome che il gioco mostra all'arrivo
    return s;
  }
  function place(x,z,yaw){
    const named=road(x,z,r=>r.n>=0),name=named&&named.d<60?label(named.r):'';
    if(D){
      const b=road(x,z,canDrive);if(!b)return null;
      const s=b.r.oneway||b.dx*Math.sin(yaw)+b.dz*Math.cos(yaw)>=0?1:-1,dx=b.dx*s,dz=b.dz*s,o=b.r.oneway?0:Math.min(LANE,b.r.w/4);
      return{x:b.x-dz*o,z:b.z+dx*o,h:Math.atan2(dx,dz),name:label(b.r)||name,dx,dz,car:true};
    }
    const b=road(x,z,r=>!androne(r));if(!b)return null;
    // da lì si raggiunge la strada a piedi, senza muri né recinzioni in mezzo: si scende proprio lì
    const n=Math.ceil(b.d/.7);let free=b.d<400;for(let i=0;i<=n&&free;i++)free=clear(x+(b.x-x)*i/n||x,z+(b.z-z)*i/n||z);
    if(free&&b.d>b.r.w/2)return{x,z,h:yaw,name,here:true};
    // altrimenti sul bordo della strada più vicina, dal lato del punto toccato e girati verso quello
    const side=(x-b.x)*-b.dz+(z-b.z)*b.dx<0?-1:1,o=b.r.t<4?b.r.w/2+1.1:0;
    for(const t of[0,3,-3,6,-6,10,-10,16,-16,24,-24])for(const s of[side,-side]){
      const X=b.x+b.dx*t-b.dz*o*s,Z=b.z+b.dz*t+b.dx*o*s;if(!clear(X,Z))continue;
      const far=Math.hypot(x-X,z-Z);return{x:X,z:Z,h:far>4?Math.atan2(x-X,z-Z):yaw,name:label(b.r)||name}}
    return{x:b.x,z:b.z,h:yaw,name:label(b.r)||name};
  }
  const roomy=(x,z,h)=>{const v={...D,x,z,h},s=SPEC[D.id],r=s.width/2,l=s.length/2-r;
    return[-l,0,l].every(d=>{const X=x+Math.sin(h)*d,Z=z+Math.cos(h)*d,o={x:X,z:Z,y:0};collide(o,r,true);return Math.hypot(o.x-X,o.z-Z)<.01&&!blockedWater(X,Z)})&&!postContact(v)&&!cars.some(c=>trafficContact(x,z,c,v))};
  function move(s){
    Object.assign(P,{x:s.x,z:s.z,h:s.h,yaw:s.h,y:0,vy:0,v:0,up:0,turn:0,ask:0,pitch:.14,dance:false});
    TOWN.update(P.x,P.z,200);sosta.update(0,P.x,P.z,true);inTheWay.update(1);
    if(D){
      const t=[0,7,-7,14,-14,21,-21,30,-30,40,-40].find(t=>roomy(s.x+s.dx*t,s.z+s.dz*t,s.h))||0;
      Object.assign(D,{x:s.x+s.dx*t,z:s.z+s.dz*t,h:s.h,speed:0,lat:0,roll:0,pitch:0,acc:0,turn:0});P.x=D.x;P.z=D.z;steerState=0;
    }else collide(P,.42);
    nearT=0;street='';C.d=1.5; // passanti e traffico ricompaiono qui attorno
  }
  const places=[...COMUNE.places.filter(p=>inPoly(p[1],p[2],COMUNE_BOUND)),['Municipio',82,42],['Stazione metro',(V0[0]+V1[0])/2,(V0[1]+V1[1])/2]];
  const api={places,near,rise,fall,spot,view,time,frame,go,home,zoom,look:F,ground,quiet:false,hush:calmDown,redraw(){dirty=3},
    // quanto ci si può allontanare; se si restringe, si torna sopra il comune
    reach(m=4300){MAX=m;if(k===1&&!busy&&Math.max(G.d,F.d)>MAX)home()},get flying(){return k>0||way!=0},get open(){return open},get k(){return k}};
  return api;
})();
