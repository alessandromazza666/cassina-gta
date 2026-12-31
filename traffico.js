// Chi guida le auto del traffico. Vede pedoni e auto, frena con tempi umani e a volte tardi;
// se non basta, l'urto ha le stesse conseguenze di quelli del giocatore (danni.js, impatto.js).
const speedOf=v=>v===D?v.speed:v.agent?v.agent.v:0;
// Volume degli urti lontani dal giocatore
const hush=(x,z)=>clampN(1.1-Math.hypot(x-P.x,z-P.z)/75,0,1);
const driver=(()=>{
  const REACH=150,BRAKE=8.5; // oltre questa distanza nessuno vede: le auto non si compenetrano, ma niente danni né rumore

  /* ---- occhi ---- */
  function person(ag,x,z,h,v,wide,fx,fz){
    const dx=x-ag.x,dz=z-ag.z,f=dx*fx+dz*fz;if(f<.8||f>4+ag.v*1.8)return false;
    const s=dx*fz-dz*fx;if(Math.abs(s)<wide)return true;
    // non è ancora davanti, ma ci sarà quando arrivo io
    const later=s+(Math.sin(h)*fz-Math.cos(h)*fx)*v*Math.min(2,(f-1.5)/Math.max(2.5,ag.v));
    return Math.abs(s)<5&&Math.abs(later)<1.3;
  }
  const direct=(ag,p,fx,fz)=>{const dx=p.x-ag.x,dz=p.z-ag.z,f=dx*fx+dz*fz;return f>.8&&f<6&&Math.abs(dx*fz-dz*fx)<1.2};
  function people(ag,dt,fx,fz){
    let seen=false;
    if(!D&&!P.down&&P.y<2)seen=person(ag,P.x,P.z,P.h,P.v,1.6,fx,fz);
    for(const p of peds){if(seen)break;if(!p.dead&&!p.lurk&&Math.abs(p.x-ag.x)<22&&Math.abs(p.z-ag.z)<22)seen=person(ag,p.x,p.z,p.h,p.v,p.cross?2.3:1.25,fx,fz)}
    // dopo una lunga attesa si passa piano accanto a chi è fermo, se non è proprio davanti
    if(seen&&ag.saw>7&&!D&&!P.down&&Math.hypot(P.x-ag.x,P.z-ag.z)<9)return true;
    if(seen&&ag.saw>7&&!peds.some(p=>!p.dead&&Math.abs(p.x-ag.x)<9&&Math.abs(p.z-ag.z)<9&&direct(ag,p,fx,fz))){ag.v=Math.min(ag.v,1.6);return false}
    if(!seen){ag.lost=(ag.lost||0)+dt;if(ag.lost>.5)ag.saw=0;return false}
    // uno su otto è distratto e se ne accorge tardi
    if(!ag.saw)ag.react=Math.random()<.125?.8+Math.random()*.5:.18+Math.random()*.22;
    ag.lost=0;ag.saw=(ag.saw||0)+dt;return ag.saw>ag.react;
  }
  // Agli incroci: se le due traiettorie si toccano entro due secondi, precedenza a destra
  function junction(ag,dt,fx,fz){
    // In rotatoria vale un'altra regola: chi è dentro passa, chi entra aspetta alla linea
    if(ag.e.giro){const d=ROTATORIA.dist(ag.x,ag.z),late=ag.gave>15; // dopo una lunga attesa non si aspetta più chi nell'anello è fermo
      const wait=ag.e.giro=='entra'&&d>16.5&&d<20.5&&(cars.some(o=>o!==ag&&o.e.giro!='esce'&&!(late&&o.v<.5)&&ROTATORIA.busy(ag.e.arm,o.x,o.z,o.e.giro=='entra'?16.5:undefined))||D&&!(late&&Math.abs(D.speed)<.5)&&ROTATORIA.busy(ag.e.arm,D.x,D.z));
      ag.gave=wait?Math.max(0,ag.gave||0)+dt:0;return wait}
    let give=false;const v=Math.max(ag.v,ag.sp*.55);
    for(const o of cars){
      if(o===ag)continue;const rx=o.x-ag.x,rz=o.z-ag.z;if(rx*rx+rz*rz>324)continue;
      const f=rx*fx+rz*fz,c=Math.cos(o.h-ag.h);if(f<-1||c>.75)continue;
      if(o.halt>0||o.v<.25){if(f>0&&f<7.5&&Math.abs(rx*fz-rz*fx)<1.9&&(o.halt>0||o.gave===undefined||o.gave<=0))give=true;continue}
      const wx=Math.sin(o.h)*o.v-fx*v,wz=Math.cos(o.h)*o.v-fz*v,w=wx*wx+wz*wz;if(w<1)continue;
      const t=clampN(-(rx*wx+rz*wz)/w,0,2.1);if(t<.05||Math.hypot(rx+wx*t,rz+wz*t)>(c<-.8?1.9:3.4))continue;
      const right=rz*fx-rx*fz>0;
      if(c<-.6?cars.indexOf(ag)>cars.indexOf(o):right)give=true;
    }
    ag.gave=give?Math.max(0,ag.gave||0)+dt:Math.max(-3,Math.min(0,ag.gave||0)-dt);
    return give&&ag.gave<6; // dopo un po' qualcuno si muove comunque
  }

  // Qualcosa di solido entro lo spazio di frenata. 2: ci si ferma, 1: si rallenta e si gira attorno
  function brake(ag,fx,fz){
    const room=ag.v*ag.v/12+ag.v*.12,half=SPEC[ag.m.id].length/2;
    // Fermi da un po' a guardarsi: si avanza a passo d'uomo finché davanti c'è davvero un metro
    const inch=ag.still>6||ag.creep>0;
    if(inch){
      const x=ag.x+fx*1.1,z=ag.z+fz*1.1;
      if(cars.some(o=>o!==ag&&(o.x-x)*fx+(o.z-z)*fz>0&&trafficContact(x,z,o,ag.m))){ag.creep=0;return 2}
      ag.creep=ag.still>6?2.5:ag.creep-1/60;ag.v=Math.min(ag.v,1.4);
    }else for(const o of cars){if(o===ag)continue;const dx=o.x-ag.x,dz=o.z-ag.z,f=dx*fx+dz*fz;
      if(f<=0||f>18||Math.abs(dx*fz-dz*fx)>1.95||Math.cos(o.h-ag.h)>.75&&o.v>ag.v)continue;
      const c=Math.abs(Math.cos(o.h-ag.h)),reach=half+c*SPEC[o.m.id].length/2+(1-c)*.95,closing=c>.7&&Math.cos(o.h-ag.h)<0?o.v*o.v/12:0;
      if(f-reach<room+closing+.7)return 2}
    let hit=0;
    inTheWay.ahead(ag,0,12,(f,o,w,l,s)=>{if(!s.queue&&!s.who&&Math.abs(ag.lane-o)<w+.93&&f>0&&f-l-half<room+.5)hit=1});
    return hit;
  }
  // Muso contro muso in una strettoia: uno dei due torna indietro finché l'altro non passa
  function giveBack(ag,dt,fx,fz){
    const front=(o,far)=>{const dx=o.x-ag.x,dz=o.z-ag.z,f=dx*fx+dz*fz;return f>0&&f<far&&Math.abs(dx*fz-dz*fx)<2.1};
    const tail=o=>{const dx=o.x-ag.x,dz=o.z-ag.z,f=dx*fx+dz*fz;return f<0&&f>-7&&Math.abs(dx*fz-dz*fx)<2};
    const blocked=cars.some(o=>o!==ag&&tail(o))||D&&tail(D)||[.8,2.2].some(k=>{const x=ag.x-fx*k,z=ag.z-fz*k;return fleet.some(v=>v.solid&&Math.abs(v.x-x)<6&&Math.abs(v.z-z)<6&&trafficContact(x,z,{x:v.x,z:v.z,h:v.h,m:v},ag.m))})||peds.some(p=>!p.dead&&tail(p))||!D&&tail(P)||ag.t<.6||ag.e.giro;
    if(ag.back>0){ag.back-=dt;if(blocked)ag.back=0;else ag.t-=1.9*dt;ag.lane+=clampN(Math.min(LANE,ag.room??LANE)-ag.lane,-.5*dt,.5*dt);return true}
    if(ag.still>4&&!blocked&&!(ag.halt>0)){
      const o=cars.find(o=>o!==ag&&o.still>1.5&&!(o.back>0)&&!(o.halt>0)&&Math.cos(o.h-ag.h)<(ag.still>12?.75:-.6)&&front(o,12));
      // cede chi non sta già sorpassando; a parità, chi aspetta da più tempo
      if(o&&(ag.lane>o.lane+.3||ag.still>9))ag.back=5.5;
    }
    return false;
  }

  /* ---- incidenti ---- */
  // Sposta l'auto restando sulla sua tratta: avanti e indietro lungo la strada, di lato nella corsia
  function push(ag,x,z){
    const a=nodes[ag.a],b=nodes[ag.e.b],l=ag.len(),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
    ag.x+=x;ag.z+=z;ag.m.x=ag.x;ag.m.z=ag.z;
    ag.t=clampN(ag.t+x*dx+z*dz,0,l-.01);ag.lane=clampN(ag.lane+z*dx-x*dz,-6,6);
  }
  function stop(ag,s){ag.halt=Math.max(ag.halt||0,s);ag.m.hazard=1+Math.random()}
  function bang(ag,v){ag.v*=.15;ag.shaken=3;stop(ag,5+Math.random()*4+v*.3)}
  const near=ag=>Math.hypot(ag.x-P.x,ag.z-P.z)<REACH;
  const discs=[-1.3,0,1.3];
  let frame=0;
  function update(){
    frame++;const list=[...cars];
    list.forEach((a,i)=>{
      if(a.m.agent!==a)return;const seen=near(a);
      for(let j=i+1;j<list.length;j++){
        const o=list[j];if(o.m.agent!==o||a.m.agent!==a)continue;
        const b=trafficContact(a.x,a.z,o,a.m);if(!b)continue;
        const v=(Math.sin(o.h)*o.v-Math.sin(a.h)*a.v)*b.nx+(Math.cos(o.h)*o.v-Math.cos(a.h)*a.v)*b.nz;
        push(a,b.x*.5,b.z*.5);push(o,-b.x*.5,-b.z*.5);
        if(v>3.5&&seen){sound.crash(v,hush(a.x,a.z));bang(a,v);bang(o,v)}
        else if(v>0){const w=a.v>o.v?a:o;w.v*=.5}
        if(v>.4&&seen){damage.hit(a.m,v,-b.nx,-b.nz);damage.hit(o.m,v,b.nx,b.nz)}
      }
      if(a.m.agent!==a)return;
      // auto in sosta, in doppia fila, relitti
      for(const w of fleet){
        if(!w.solid||Math.abs(w.x-a.x)>6||Math.abs(w.z-a.z)>6)continue;
        const b=trafficContact(a.x,a.z,{x:w.x,z:w.z,h:w.h,m:w},a.m);if(!b)continue;
        const v=-(Math.sin(a.h)*b.nx+Math.cos(a.h)*b.nz)*a.v;push(a,b.x,b.z);
        if(v>3.5&&seen){sound.crash(v,hush(a.x,a.z));bang(a,v)}else if(v>1)a.v*=.5;
        if(v>.4&&seen){damage.hit(w,v,b.nx,b.nz);damage.hit(a.m,v,-b.nx,-b.nz);if(a.m.agent!==a)return}
      }
      // Muri e pali: chi guida bene li sfiora e corregge, chi è appena stato urtato ci finisce contro
      if(!(a.shaken>0)&&(frame+i)%3)return;
      for(const d of discs){const x=a.x+Math.sin(a.h)*d,z=a.z+Math.cos(a.h)*d,q={x,z,y:0};collide(q,.78);
        const X=q.x-x,Z=q.z-z,l=Math.hypot(X,Z);if(l<.005)continue;
        const v=-(Math.sin(a.h)*X+Math.cos(a.h)*Z)/l*a.v,k=Math.min(1,.3/l);push(a,X*k,Z*k);
        if(seen&&a.shaken>0&&v>2){sound.crash(v,hush(a.x,a.z));damage.hit(a.m,v,-X/l,-Z/l);if(a.m.agent!==a)return;bang(a,v)}}
    });
  }
  return{people,junction,brake,giveBack,update,stop,near,BRAKE};
})();
// Il giocatore investito a piedi: cade come gli altri, poi si rialza
function runOver(dt){
  const w=P.down;w.t+=dt;const p=w.b.p;
  P.x=(p[0]+p[3])/2;P.z=(p[2]+p[5])/2;P.v=P.y=P.vy=0;P.dance=false;P.ask=0;
  if(w.t<2.6||!w.b.asleep&&w.t<6)return;
  impact.free(hero);P.down=null;collide(P,.42);
}
