// Vista dall'alto: la telecamera sale sopra il giocatore e lascia il posto alla mappa a strati (strati/),
// aperta dentro il gioco dalla stessa inquadratura. Da lì si torna giù nello stesso punto o in un altro.
// Il gioco disegna solo i dintorni del giocatore: tutto il comune insieme lo sa disegnare solo la mappa.
const VOLO=window.VOLO=(()=>{
  const HIGH=150,TILT=Math.atan2(.68,.72),UP=1.25,DOWN=1.2,WAIT=20000;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,ease=t=>t*t*(3-2*t),body=document.body;
  // k: 0 in strada, 1 in quota; way: verso del moto; still: gioco fermo dietro la mappa
  let k=0,way=0,still=false,open=false,box=null,map=null,late=0,drop=0;
  const eye=new THREE.PerspectiveCamera(),from=new THREE.Vector3();
  /* ---- telecamera ---- */
  // La stessa posa la usano gioco e mappa, così il passaggio dall'uno all'altra non si vede
  const pose=(s=P)=>({x:s.x,z:s.z,d:HIGH,polar:TILT,az:Math.atan2(-Math.sin(s.yaw),-Math.cos(s.yaw)),fov:cam.fov});
  const time=dt=>k?Math.max(1e-4,dt*(1-ease(k))):dt; // salendo il gioco rallenta fino a fermarsi, scendendo riparte
  function view(dt){
    if(!way&&!k)return;
    k=Math.min(1,Math.max(0,k+way*dt/(way>0?UP:DOWN)));if(calm&&way)k=way>0?1:0;
    const e=ease(k),q=pose(),r=HIGH*Math.sin(TILT);
    from.set(q.x+r*Math.sin(q.az),HIGH*Math.cos(TILT),q.z+r*Math.cos(q.az));eye.position.copy(from);eye.lookAt(q.x,0,q.z);
    // prima in alto e poi indietro: non si attraversano i palazzi alle spalle
    cam.position.set(cam.position.x+(from.x-cam.position.x)*e*e,cam.position.y+(from.y-cam.position.y)*e,cam.position.z+(from.z-cam.position.z)*e*e);
    cam.quaternion.slerp(eye.quaternion,e);cam.updateMatrixWorld();
    scene.fog.near=130+110*e;hero.visible=!D&&(k>0||hero.visible);
    if(way<0&&!k){way=0;body.classList.remove('volo')}
    if(way>0&&k==1){way=0;meet()}
  }
  /* ---- mappa: si carica la prima volta che serve ---- */
  function load(){
    clearTimeout(drop);if(box)return;
    box=document.createElement('iframe');box.id='alta';box.title="Cassina dall'alto";box.src='strati/?v=volo';body.append(box);
    late=setTimeout(()=>{if(!map){fail()}},WAIT);box.onerror=fail;
  }
  function fail(){clearTimeout(late);if(map)return;unload();if(!open)return;open=false;way=-1;say("La vista dall'alto non si è caricata. Controlla la connessione e riprova.")}
  function unload(){if(!box)return;try{map&&map.close()}catch{}box.remove();box=map=null}
  const ready=m=>{clearTimeout(late);map=m;meet()};
  function meet(){
    if(!open||k<1||way)return;
    if(!map){say("Carico la vista dall'alto…");return}
    map.enter(pose(),{x:P.x,z:P.z,h:P.h,car:!!D});box.classList.add('su');box.contentWindow.focus();
    setTimeout(()=>{if(open){still=true;sound.ctx&&sound.ctx.suspend().catch(()=>{})}},450);
  }
  /* ---- comandi ---- */
  const hush=()=>{for(const n in keys)keys[n]=0;$('run').style.background='';joy=[0,0];drag=tap=null;punch.cancel()};
  function rise(){
    if(!on||open||way||k||window.NOLOOP)return;
    if(P.down){say('Prima rialzati.');return}
    open=true;way=1;hush();sound.engine(0,false);body.classList.add('volo');
    if(document.pointerLockElement)document.exitPointerLock();load();
  }
  // to: dove scendere, come lo restituisce spot(); senza, si torna dov'eri
  let busy=false;
  async function fall(to){
    if(!open||busy)return;
    if(!still&&k<1){open=false;way=-1;return} // ci ha ripensato mentre saliva
    busy=true;
    if(map)await map.leave(pose(to?{x:to.x,z:to.z,yaw:to.h}:P));
    if(to)move(to);
    // il gioco riparte dietro la mappa, qualche fotogramma perché la scena sia completa
    if(still){still=false;requestAnimationFrame(loop)}
    for(let i=0;i<(to?24:4);i++)await new Promise(requestAnimationFrame);
    box.classList.remove('su');cv.focus();
    setTimeout(()=>{open=busy=false;way=-1;if(to&&to.name)street=''},calm?0:300);
    // sui telefoni la memoria è poca: la mappa non usata si chiude
    if(touch)drop=setTimeout(()=>{if(!open)unload()},60000);
  }
  addEventListener('keydown',e=>{
    if(open||way>0){e.stopImmediatePropagation();if(!e.repeat&&(e.code=='KeyV'||e.code=='Escape'))fall()}
    else if(e.code=='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)rise();
  },true);

  /* ---- dove si può scendere ---- */
  const built=(x,z)=>SHEET.blocks.some(b=>x>b.bb[0]-.5&&x<b.bb[2]+.5&&z>b.bb[1]-.5&&z<b.bb[3]+.5&&(inPoly(x,z,b.p)||lineNear(x,z,[...b.p,b.p[0]])[0]<.5));
  const rails=(x,z)=>[TOWN.RAIL[0],TC,TOWN.RAIL[1]].some(p=>lineNear(x,z,p)[0]<6);
  const clear=(x,z)=>inPoly(x,z,COMUNE_BOUND)&&!built(x,z)&&!RECINTI.hits(x,z,.5)&&!blockedWater(x,z)&&!rails(x,z);
  // sulla carreggiata di una strada qualsiasi: agli incroci il bordo di una può essere il mezzo dell'altra
  const lane=(x,z)=>ALL_ROADS.some(r=>r.t<4&&lineNear(x,z,r.p)[0]<r.w/2+.4);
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
    if(free&&b.d>b.r.w/2&&!lane(x,z))return{x,z,h:yaw,name,here:true};
    // altrimenti sul bordo della strada più vicina, dal lato del punto toccato e girati verso quello
    const side=(x-b.x)*-b.dz+(z-b.z)*b.dx<0?-1:1,o=b.r.t<4?b.r.w/2+1.1:0;
    for(const strict of[true,false])for(const t of[0,3,-3,6,-6,10,-10,16,-16,24,-24,40,-40,60,-60,90,-90,130,-130])for(const s of[side,-side]){
      const X=b.x+b.dx*t-b.dz*o*s,Z=b.z+b.dz*t+b.dx*o*s;if(!clear(X,Z)||strict&&lane(X,Z))continue;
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
  return{places,rise,fall,spot,ready,view,time,get still(){return still},get flying(){return k>0||way!=0},get open(){return open},get k(){return k}};
})();
