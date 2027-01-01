// Pugni a piedi. Tempi in secondi, distanze in metri. Come in game.js, avanti = +z.
const punch=(()=>{
  const contact=.14, duration=.46, buffer=.12, reach=1.32;
  const normalReach=1.04; // braccio disteso, proiezione della spalla e spessore del busto
  const assist=reach+.22, cone=.55;
  let time=duration, side=1, queued=false, aim=null, heading=0, distance=normalReach;

  function clearPath(g){
    const b=g.position, dx=b.x-P.x, dz=b.z-P.z;
    // camHit tiene già conto di muri e auto parcheggiate, con un margine di 25 cm.
    for(const k of [.25,.5,.75])if(camHit(P.x+dx*k,1.25,P.z+dz*k))return false;
    const from=[P.x,P.z], to=[b.x,b.z];
    for(const post of postsNear(P.x,P.z)){
      if(post===g.post)continue;
      const [x,z,r]=post;
      if(Math.abs(x-P.x)<3&&Math.abs(z-P.z)<3&&segNear(x,z,from,to)[0]<r)return false;
    }
    return true;
  }

  function nearest(range,cone){
    const fx=Math.sin(P.h),fz=Math.cos(P.h);
    let best=null, dist=range;
    for(const g of crowd){
      if(g.dead)continue;
      const dx=g.position.x-P.x,dz=g.position.z-P.z,d=Math.hypot(dx,dz);
      if(d<.001||d>dist||dx*fx+dz*fz<cone*d||!clearPath(g))continue;
      best=g;dist=d;
    }
    return best;
  }

  function start(){
    time=0;side=-side;queued=false;P.dance=false;P.ask=0;distance=normalReach;
    heading=P.h;aim=nearest(assist,cone);
  }
  function press(){
    if(!on||D||P.down||P.y>0||keys.jump||time<duration-buffer)return;
    if(!sound.mute)sound.get(); // sblocca l'audio durante il gesto dell'utente
    if(time>=duration)start();else queued=true;
  }
  function cancel(){time=duration;queued=false;aim=null}

  // I gruppetti sono già solidi. Evita di attraversare un passante mentre lo si colpisce.
  function separate(){
    for(const p of peds){
      if(p.m!==aim&&!p.m.recoil)continue;
      const dx=P.x-p.x,dz=P.z-p.z,d=Math.hypot(dx,dz);
      if(d<.001||d>=.72)continue;
      P.x=p.x+.72*dx/d;P.z=p.z+.72*dz/d;
      P.v=0;
    }
  }

  function step(dt){
    if(time>=duration)return;
    if(!on||D||P.y>0){cancel();return}
    const prev=time;
    time+=dt;
    if(prev<contact&&aim){
      const dx=aim.position.x-P.x,dz=aim.position.z-P.z;
      const a=Math.atan2(dx,dz),d=Math.hypot(dx,dz);
      if(d>assist||Math.cos(a-heading)<cone)aim=null;
      else{
        const turn=Math.atan2(Math.sin(a-P.h),Math.cos(a-P.h));
        P.h+=turn*Math.min(1,dt/(contact-prev));
        distance=Math.min(reach,d);
      }
    }
    // Si verifica la portata soltanto quando il pugno è disteso, una volta per colpo.
    if(prev<contact&&time>=contact){
      const g=nearest(reach,.88);
      if(g){
        const dx=g.position.x-P.x,dz=g.position.z-P.z;
        distance=Math.hypot(dx,dz);
        const a=Math.atan2(dx,dz)-g.rotation.y;
        // react aggiunge dt anche in questo fotogramma. Conta solo il tempo dopo il contatto.
        g.recoil={time:prev-contact,x:Math.sin(a),z:Math.cos(a)};
        impactSound();
      }
      aim=null;
    }
    if(time>=duration&&queued)start();
  }

  // Le rotazioni si sovrappongono alla posa corrente, senza sostituire il passo.
  const angles=new THREE.Euler(), target=new THREE.Quaternion();
  function bend(j,w,x,y,z){
    j.quaternion.slerp(target.setFromEuler(angles.set(x,y,z,'YXZ')),w);
  }
  function ease(t,a,b){
    const k=clampN((t-a)/(b-a),0,1);
    return k*k*(3-2*k);
  }
  function animate(g){
    const j=g.J;
    if(time>=duration){
      j[3].hand.scale.setScalar(1);j[5].hand.scale.setScalar(1);
      return;
    }
    const w=ease(time,0,.07)*(1-ease(time,.30,duration));
    // Da vicino il gomito resta piegato. Al limite della portata si avanza con il piede opposto.
    const close=clampN((normalReach-distance)/.32,0,1);
    const extend=ease(time,.055,contact)*(1-ease(time,.19,.34));
    const twist=side*(.18-(.72-.18*close)*extend);
    bend(j[0],w,.06+(.18-.11*close)*extend,twist,side*.045);
    bend(j[1],w,.06-.16*extend,-twist*.85,0);
    for(const s of [-1,1]){
      const i=s<0?2:4, k=s===side?extend*(1-.79*close):0;
      bend(j[i],w,-.42-1.27*k,s*.29*k,s*(.26-.23*k));
      bend(j[i+1],w,-2.04+1.85*k,0,-s*.2*(1-k));
      const hand=j[i+1].hand;
      hand.scale.set(1+.55*w,1-.34*w,1+.32*w);
    }
    const stride=ease(time,0,contact)*(1-ease(time,.19,.41));
    const shift=(.105+Math.max(0,distance-normalReach)-.055*close)*stride;
    for(const i of [0,6,9]){
      j[i].position.z+=shift;
      j[i].position.y-=.5*shift*shift;
    }
    const rear=side<0?6:9,front=side<0?9:6;
    j[rear].rotateX(shift/.85);
    j[front].rotateX(-shift);j[front+1].rotateX(2*shift);j[front+2].rotateX(-shift);
  }
  function react(g,dt){
    const hit=g.recoil;
    if(!hit)return;
    const t=hit.time+=dt;
    if(t>=.62){g.recoil=null;return}
    const snap=ease(t,0,.075)*(1-ease(t,.095,.35));
    const step=ease(t,0,.16)*(1-ease(t,.28,.62));
    const j=g.J;
    for(const i of [0,6,9]){
      j[i].position.x+=.2*hit.x*step;
      j[i].position.z+=.2*hit.z*step;
    }
    j[0].rotateX(.42*hit.z*snap);
    j[0].rotateZ(-.42*hit.x*snap);
    j[1].rotateX(.19*hit.z*snap);
    j[1].rotateZ(-.19*hit.x*snap);
    for(const i of [2,4]){
      bend(j[i],step,-.62,0,i===2?-.38:.38);
      bend(j[i+1],step,-1.84,0,0);
    }
  }
  function impactSound(){
    if(sound.mute)return;
    const c=sound.get();
    if(!c)return;
    const t=c.currentTime,o=c.createOscillator(),gain=c.createGain();
    o.type='triangle';
    o.frequency.setValueAtTime(215,t);
    o.frequency.exponentialRampToValueAtTime(54,t+.09);
    gain.gain.setValueAtTime(.42,t);
    gain.gain.exponentialRampToValueAtTime(.001,t+.14);
    o.connect(gain).connect(sound.out);o.start(t);o.stop(t+.15);
  }
  return {press,cancel,separate,step,animate,react,
    get active(){return time<duration},
    get striking(){return time<.2}
  };
})();
