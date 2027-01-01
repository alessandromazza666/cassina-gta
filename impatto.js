// Investimenti. Il corpo è una catena di 13 punti con peso e attrito: a ogni urto si simula
// contro la sagoma dell'auto (paraurti, cofano, parabrezza, tetto), l'asfalto e i muri.
// Niente animazioni registrate: dove cade dipende da velocità, modello d'auto e punto d'urto.
const impact=(()=>{
  const H=1/120,G=9.81,bodies=[];
  // 0,1 anche; 2,3 spalle; 4 testa; 5 gomito, 6 mano, 7 gomito, 8 mano; 9 ginocchio, 10 caviglia, 11, 12 (prima destra, poi sinistra)
  const RAD=[.115,.115,.1,.1,.105,.05,.045,.05,.045,.062,.06,.062,.06];
  const JOINT=[6,9,2,4,1,3,-3,5,-5,7,8,10,11];
  const STICK=[[0,1],[0,2],[1,3],[0,3],[1,2],[2,3],[2,4],[3,4],[2,5],[5,6],[3,7],[7,8],[0,9],[9,10],[1,11],[11,12]];
  // distanze minime: gomiti e ginocchia non si ripiegano su sé stessi, gli arti non si compenetrano
  const APART=[[0,10,.36],[1,12,.36],[2,6,.2],[3,8,.2],[9,11,.13],[10,12,.13],[0,4,.62],[1,4,.62],[5,0,.2],[7,1,.2],[6,1,.14],[8,0,.14],[9,2,.3],[11,3,.3],[4,9,.4],[4,11,.4]];
  // segmenti che una ruota può schiacciare: estremi, giunto che porta la mesh
  const PART=[[[0,1],[2,3],0],[[4],[2,3],1],[[2],[5],2],[[5],[6],3],[[3],[7],4],[[7],[8],5],[[0],[9],6],[[9],[10],7],[[1],[11],9],[[11],[12],10]];
  // Profilo laterale dell'auto dal muso (1) alla coda (-1): quota della lamiera.
  // Ogni modello di SPEC vuole il suo; chi manca usa quello della berlina corta
  const SHAPE={hatch:[[1,.66],[.9,.84],[.42,1.0],[.05,1.42],[-.2,1.5],[-.72,1.44],[-1,.95]],
    sedan:[[1,.64],[.9,.8],[.36,.98],[.02,1.38],[-.2,1.46],[-.5,1.38],[-.72,1.05],[-1,.98]],
    city:[[1,.72],[.9,.9],[.6,1.07],[.15,1.53],[-.2,1.58],[-.85,1.52],[-1,.98]],
    suv:[[1,.82],[.9,.97],[.55,1.1],[.15,1.57],[-.2,1.67],[-.72,1.62],[-1,1.1]],
    van:[[1,.8],[.94,1.02],[.74,1.22],[.42,1.95],[.2,2.07],[-1,2.03]]};
  const profile=(id,k)=>{const s=SHAPE[id]||SHAPE.hatch;if(k>=1)return[s[0][1],0];for(let i=1;i<s.length;i++)if(k>=s[i][0]){const a=s[i],b=s[i-1],m=(b[1]-a[1])/(b[0]-a[0]);return[a[1]+m*(k-a[0]),m]}return[s.at(-1)[1],0]};
  const V=()=>new THREE.Vector3(),tmp=V(),tm2=V();
  const ground=(x,z)=>SIDEWALK.height(x,z,.125);

  function strike(g,vx,vz,agent){
    g.updateMatrixWorld(true);
    const p=new Float64Array(39),q=new Float64Array(39);
    JOINT.forEach((j,i)=>{if(j<0)g.J[-j].localToWorld(tmp.set(0,-.3,0));else g.J[j].getWorldPosition(tmp);p[i*3]=tmp.x;p[i*3+1]=tmp.y;p[i*3+2]=tmp.z});
    for(let i=0;i<13;i++){q[i*3]=p[i*3]-vx*H;q[i*3+1]=p[i*3+1];q[i*3+2]=p[i*3+2]-vz*H}
    const len=STICK.map(([a,b])=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]));
    const b={g,agent,p,q,len,sc:g.scale.x,flat:new Float32Array(PART.length),goal:new Float32Array(PART.length),age:0,still:0,asleep:false,left:0,bled:0,fall:0,floor:ground(p[0],p[2]),hit:true};
    g.dead=true;g.recoil=null;bodies.push(b);return b;
  }

  /* ---- auto contro corpo ---- */
  // Tutte le auto in movimento vicine: quella del giocatore e il traffico
  let car=null,movers=[],tick=0;
  function touch(b,i,r){
    const {p,q}=b,k=i*3,S=Math.sin(car.h),C=Math.cos(car.h),dx=p[k]-car.x,dz=p[k+2]-car.z,s=SPEC[car.id],W=s.width/2,L=s.length/2;
    const f=dx*S+dz*C,u=dx*C-dz*S;if(Math.abs(f)>L+r||Math.abs(u)>W+r)return false;
    const y=p[k+1]-b.floor,[top,m]=profile(car.id,f/L);
    if(y+r*.5<.24||y>top+r)return false;           // sotto il pianale oppure già sopra
    const slope=m/L,n=Math.hypot(slope,1),up=(top+r-y)/n,front=L+r-f,back=L+r+f,side=W+r-Math.abs(u);
    let nx,ny=0,nz,d;const min=Math.min(up,front,back,side);
    if(min===up){d=up;ny=1/n;const a=-slope/n;nx=S*a;nz=C*a}
    else if(min===side){d=side;const a=Math.sign(u);nx=C*a;nz=-S*a}
    else{d=min;const a=min===front?1:-1;nx=S*a;nz=C*a}
    // velocità relativa alla carrozzeria: si annulla quella in entrata, l'attrito trascina il resto
    let vx=(p[k]-q[k])/H-car.vx,vy=(p[k+1]-q[k+1])/H,vz=(p[k+2]-q[k+2])/H-car.vz;
    const vn=vx*nx+vy*ny+vz*nz;if(vn<0){const e=1.12;vx-=vn*nx*e;vy-=vn*ny*e;vz-=vn*nz*e}
    const mu=.965;vx=vx*mu+car.vx;vy*=mu;vz=vz*mu+car.vz;
    const lift=Math.min(d,.09);p[k]+=nx*lift;p[k+1]+=ny*lift;p[k+2]+=nz*lift;
    q[k]=p[k]-vx*H;q[k+1]=p[k+1]-vy*H;q[k+2]=p[k+2]-vz*H;return true;
  }
  function sub(b,close){
    const {p,q}=b;
    for(let i=0;i<39;i+=3){let vx=p[i]-q[i],vy=p[i+1]-q[i+1],vz=p[i+2]-q[i+2];const v=Math.hypot(vx,vy,vz)/H,k=v>34?34/v:1;
      vx*=k*.9995;vy*=k*.9995;vz*=k*.9995;q[i]=p[i];q[i+1]=p[i+1];q[i+2]=p[i+2];p[i]+=vx;p[i+1]+=vy-G*H*H;p[i+2]+=vz}
    const pull=(a,c,l,s)=>{a*=3;c*=3;const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2],d=Math.hypot(x,y,z)||1e-6,k=(d-l)/d*s;p[a]+=x*k;p[a+1]+=y*k;p[a+2]+=z*k;p[c]-=x*k;p[c+1]-=y*k;p[c+2]-=z*k;return d};
    for(let n=0;n<7;n++){
      for(let j=0;j<STICK.length;j++)pull(STICK[j][0],STICK[j][1],b.len[j],.5);
      for(const [a,c,l]of APART){const x=p[a*3]-p[c*3],y=p[a*3+1]-p[c*3+1],z=p[a*3+2]-p[c*3+2];if(x*x+y*y+z*z<l*l*b.sc*b.sc)pull(a,c,l*b.sc,.3)}
      hinge(p,0,9,10,1);hinge(p,1,11,12,1);hinge(p,2,5,6,-1);hinge(p,3,7,8,-1);
    }
    for(let i=0;i<13;i++){const k=i*3,r=RAD[i]*(1-.5*b.flat[i<2||i==2||i==3?0:i==4?1:i<7?3:i<9?5:i<11?7:9]);
      for(const m of close){car=m;if(touch(b,i,r))b.hit=true}
      const y=b.floor+r;
      if(p[k+1]<y){let vx=p[k]-q[k],vy=p[k+1]-q[k+1],vz=p[k+2]-q[k+2];
        if(-vy/H>3.2&&i<5&&b.fall<=0){sound.thud(Math.min(8,-vy/H),false,hush(p[k],p[k+2]));b.fall=.25;if(i==4||b.age>.2)splat(p[k],p[k+2],.16+Math.min(.3,-vy/H*.03))}
        p[k+1]=y;vy=vy<0?-vy*.12:vy;const v=Math.hypot(vx,vz),drop=.62*(G*H*H*1.6+Math.max(0,vy*2)),s=v>drop?(v-drop)/v:0;q[k]=p[k]-vx*s;q[k+1]=y-vy;q[k+2]=p[k+2]-vz*s}
    }
  }
  // Il ginocchio piega in avanti e il gomito indietro rispetto al busto
  function hinge(p,a,m,c,way){
    const X=p[9]-p[6]+p[3]-p[0],Y=p[10]-p[7]+p[4]-p[1],Z=p[11]-p[8]+p[5]-p[2],U=p[6]+p[9]-p[0]-p[3],T=p[7]+p[10]-p[1]-p[4],W=p[8]+p[11]-p[2]-p[5];
    let x=Y*W-Z*T,y=Z*U-X*W,z=X*T-Y*U;const l=Math.hypot(x,y,z)||1;x*=way/l;y*=way/l;z*=way/l;a*=3;m*=3;c*=3;
    const d=(p[m]-(p[a]+p[c])/2)*x+(p[m+1]-(p[a+1]+p[c+1])/2)*y+(p[m+2]-(p[a+2]+p[c+2])/2)*z;
    if(d<0){const k=-d*.25;p[m]+=x*k;p[m+1]+=y*k;p[m+2]+=z*k;for(const e of[a,c]){p[e]-=x*k*.5;p[e+1]-=y*k*.5;p[e+2]-=z*k*.5}}
  }

  /* ---- dal corpo simulato al modello ---- */
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Qi=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),ex=V(),ey=V(),ez=V(),dn=V(),org=V();
  const at=(p,i,v)=>v.set(p[i*3],p[i*3+1],p[i*3+2]);
  function draw(b){
    const {g,p,sc}=b,J=g.J,hip=at(p,0,V()).add(at(p,1,tmp)).multiplyScalar(.5),sh=at(p,2,V()).add(at(p,3,tmp)).multiplyScalar(.5);
    ey.copy(sh).sub(hip).normalize();ex.set(p[9]-p[6]+(p[3]-p[0]),p[10]-p[7]+(p[4]-p[1]),p[11]-p[8]+(p[5]-p[2]));ex.addScaledVector(ey,-ex.dot(ey)).normalize();ez.crossVectors(ex,ey);
    Q.setFromRotationMatrix(M.makeBasis(ex,ey,ez));Qi.copy(Q).invert();
    g.position.copy(hip);g.rotation.set(0,0,0);J[0].quaternion.copy(Q);J[0].position.copy(org.copy(sh).addScaledVector(ey,-.49*sc).sub(hip).divideScalar(sc));
    // testa, senza torcere il collo oltre il possibile
    dn.copy(at(p,4,tmp)).sub(sh).normalize().applyQuaternion(Qi);J[1].quaternion.slerpQuaternions(q3.identity(),q2.setFromUnitVectors(ey.set(0,1,0),dn),.7);
    const limb=(j,a,c,parent)=>{dn.copy(at(p,c,tmp)).sub(at(p,a,tm2)).normalize().applyQuaternion(Qi);const w=new THREE.Quaternion().setFromUnitVectors(ey.set(0,-1,0),dn).premultiply(Q);J[j].quaternion.copy(parent).invert().multiply(w);return w};
    let w=limb(2,2,5,Q.clone());limb(3,5,6,w.clone());w=limb(4,3,7,Q.clone());limb(5,7,8,w.clone());
    const I=new THREE.Quaternion();
    for(const [j,a,k,c]of[[6,0,9,10],[9,1,11,12]]){w=limb(j,a,k,I.clone());J[j].position.copy(at(p,a,tmp)).sub(hip).divideScalar(sc);limb(j+1,k,c,w.clone());J[j+2].quaternion.setFromEuler(new THREE.Euler(.55,0,0))}
    g.updateMatrixWorld(true);
    PART.forEach(([,,j],i)=>{const m=J[j].children.find(c=>c.isMesh),k=b.flat[i];if(!k||!m)return;
      J[j].getWorldQuaternion(q2).invert();dn.set(0,1,0).applyQuaternion(q2);const deep=i==1?.34:.6;
      const wide=1+.34*k,thin=1-deep*k;Math.abs(dn.z)>Math.abs(dn.x)?m.scale.set(wide,1,thin):m.scale.set(thin,1,wide)});
  }

  /* ---- ruote ---- */
  const mid=(p,l)=>{let x=0,y=0,z=0;for(const i of l){x+=p[i*3];y+=p[i*3+1];z+=p[i*3+2]}return[x/l.length,y/l.length,z/l.length]};
  function wheels(c,dt){
    const pace=speedOf(c),v=Math.abs(pace);if(v<.2)return;const S=Math.sin(c.h),C=Math.cos(c.h);
    const WHEEL=c.tread||(c.tread=[0,0,0,0].map(()=>({wet:0,run:0,on:false})));
    motorPool.hubs(c.id).forEach((h,n)=>{const x=c.x+C*h.x+S*h.z,z=c.z-S*h.x+C*h.z,w=WHEEL[n];let on=false;
      for(const b of bodies){if(Math.abs(b.p[0]-x)>2.2||Math.abs(b.p[2]-z)>2.2)continue;
        PART.forEach(([a,c],i)=>{const A=mid(b.p,a),B=mid(b.p,c);if(Math.min(A[1],B[1])-b.floor>.3)return;
          if(segNear(x,z,[A[0],A[2]],[B[0],B[2]])[0]>(i<1?.3:.2))return;
          on=true;b.asleep=false;b.still=0;if(b.goal[i]<1){b.goal[i]=1;if(i<2){w.wet=7;splat(A[0],A[2],i?.3:.42)}else w.wet=Math.max(w.wet,2.5)}
          // la gomma trascina un poco quello su cui passa
          for(const j of[...a,...c]){b.q[j*3]-=S*pace*.05*H;b.q[j*3+2]-=C*pace*.05*H}});}
      if(on&&!w.on){sound.thud(4+v*.2,false,hush(x,z));slow(c,.97)}w.on=on;
      if(w.wet>0){w.wet-=v*dt;w.run+=v*dt;if(w.run>.34){w.run=0;stain(x,z,c.h,.15*Math.min(1,.35+w.wet/6),.46,0)}}
    });
  }
  // Quanto si alza una ruota che passa sopra un corpo
  function lift(x,z){let h=0;for(const b of bodies){if(Math.abs(b.p[0]-x)>1.6||Math.abs(b.p[2]-z)>1.6)continue;
    PART.forEach(([a,c],i)=>{const A=mid(b.p,a),B=mid(b.p,c);if(Math.min(A[1],B[1])-b.floor>.3)return;const d=segNear(x,z,[A[0],A[2]],[B[0],B[2]])[0],r=i<2?.36:.22;if(d<r)h=Math.max(h,(i<2?.15:.07)*(1-.45*b.flat[i])*Math.cos(d/r*Math.PI/2))})}return h}

  /* ---- sangue a terra: un solo disegno per tutte le macchie ---- */
  const N=150,blot=tex(256,256,g=>{let s=31;const r=()=>(s=s*16807%2147483647)/2147483647;g.fillStyle='#fff';
      g.beginPath();for(let i=0;i<=60;i++){const a=i/60*Math.PI*2,k=78+13*Math.sin(a*3+1)+9*Math.sin(a*5+.4)+6*Math.sin(a*9);g.lineTo(128+k*Math.cos(a),128+k*Math.sin(a))}g.fill();
      for(let i=0;i<26;i++){const a=r()*6.28,d=84+r()*36;g.beginPath();g.arc(128+d*Math.cos(a),128+d*Math.sin(a),1.5+r()*5,0,7);g.fill()}});
  const stains=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.MeshPhongMaterial({map:blot,alphaTest:.02,transparent:true,opacity:.9,depthWrite:false,specular:'#6b5148',shininess:70,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),N);
  stains.name='Sangue';stains.count=0;stains.frustumCulled=false;stains.receiveShadow=true;stains.renderOrder=-1;scene.add(stains);
  const spots=[],o=new THREE.Object3D(),red=new THREE.Color();let next=0,dirty=false;
  function stain(x,z,h,w,l,grow){
    const i=next++%N,s=spots[i]={x,z,y:ground(x,z)+.034+(i%12)*.0006,h,w,l,k:grow?.12:1,grow};stains.count=Math.min(N,next);
    stains.setColorAt(i,red.set(['#4a0505','#560707','#3f0404'][i%3]));stains.instanceColor.needsUpdate=true;place(i,s);return s}
  function place(i,s){o.position.set(s.x,s.y,s.z);o.rotation.set(0,s.h,0);o.scale.set(s.w*s.k,1,s.l*s.k);o.updateMatrix();stains.setMatrixAt(i,o.matrix);dirty=true}
  const splat=(x,z,r)=>stain(x,z,Math.random()*6.3,r,r*(.7+Math.random()*.5),0);

  /* ---- contatti con le auto in movimento ---- */
  const slow=(c,k)=>{if(c===D)c.speed*=k;else if(c.agent)c.agent.v*=k};
  function near(c,x,z){ // davanti o dentro la sagoma?
    const dx=x-c.x,dz=z-c.z;if(dx*dx+dz*dz>16)return false;const s=SPEC[c.id],S=Math.sin(c.h),C=Math.cos(c.h);
    return Math.abs(dx*C-dz*S)<s.width/2+.2&&Math.abs(dx*S+dz*C)<s.length/2+.24;
  }
  function kill(g,agent,c){
    const pace=speedOf(c),v=Math.abs(pace),b=strike(g,Math.sin(g.rotation.y)*(agent?agent.v:0),Math.cos(g.rotation.y)*(agent?agent.v:0),agent);
    if(agent){agent.dead=true;agent.cross=null;agent.lurk=false;agent.v=0;agent.fetch=false;if(agent.pram&&!agent.pram.loose){const p=agent.pram;knock(p,c)}}
    else if(g!==hero){const i=posts.indexOf(g.post);if(i>=0)posts.splice(i,1)}
    damage.hit(c,Math.min(6,v*.32),Math.sin(c.h)*Math.sign(pace),Math.cos(c.h)*Math.sign(pace));slow(c,.93);c.pitch+=.012;sound.thud(3+v*.45,true,hush(c.x,c.z));
    if(c.agent)driver.stop(c.agent,9+Math.random()*7); // chi investe si ferma
    for(const p of peds)if(!p.dead&&Math.hypot(p.x-g.position.x,p.z-g.position.z)<30){p.panic=5+Math.random()*5;if(!p.cross&&!p.lurk)p.flee({x:g.position.x,z:g.position.z})}
    return b;
  }
  function contacts(c){
    const pace=speedOf(c),v=Math.abs(pace),S=Math.sin(c.h),C=Math.cos(c.h),box={x:c.x,z:c.z,h:c.h,m:c};
    if(gentle()){ // nessuno si fa male: chi tocca la lamiera viene solo scostato
      for(const p of peds){if(p.dead||Math.abs(p.x-c.x)>5||Math.abs(p.z-c.z)>5)continue;
        const b=trafficContact(p.x,p.z,box);if(b)shove(p,b.x,b.z);
        if(p.pram&&!p.pram.loose){const g=trafficContact(p.x+Math.sin(p.h)*PRAM_AHEAD,p.z+Math.cos(p.h)*PRAM_AHEAD,box);if(g)shove(p,g.x,g.z)}}
      return}
    if(c!==D&&!D&&!P.down&&P.y<1&&v>1.8&&near(c,P.x,P.z)){punch.cancel();hero.position.set(P.x,P.y+(P.up||0)+.12,P.z);P.down={b:kill(hero,null,c),t:0};P.down.b.hero=true;say('Ti hanno investito.')}
    for(const p of peds){if(p.dead||Math.abs(p.x-c.x)>4||Math.abs(p.z-c.z)>4)continue;
      if(v>1.8&&near(c,p.x,p.z))kill(p.m,p,c);else{const b=trafficContact(p.x,p.z,box);if(b){p.x+=b.x;p.z+=b.z}}}
    if(!VOLO.quiet)for(const p of prams)if(!p.loose&&(c===D||v>.6)){const b=trafficContact(p.x,p.z,box);if(b){knock(p,c);if(c.agent)driver.stop(c.agent,4)}}
    // i gruppetti fermi sono ostacoli solidi: a velocità d'urto si toglie l'ostacolo prima che fermi l'auto
    if(v>2)for(const g of chat){if(g.dead)continue;const dx=g.position.x-c.x,dz=g.position.z-c.z,s=Math.sign(pace),f=(dx*S+dz*C)*s,u=Math.abs(dx*C-dz*S);
      if(u<SPEC[c.id].width/2+.25&&f>-1&&f<SPEC[c.id].length/2+.45+(c===D?v*.05:0))kill(g,null,c)}
  }

  // Con il personaggio in lilla, e prima di cominciare, non ci sono investimenti: ogni auto, anche quella di chi gioca,
  // arriva davanti a una persona già ferma. Frena da sola quanto basta per lo spazio che resta
  const gentle=()=>role.calm||!on;
  let told=-1e9;
  function guard(){
    if(!gentle())return;
    for(const c of D?[D,...cars.map(a=>a.m)]:cars.map(a=>a.m)){
      const pace=speedOf(c),v=Math.abs(pace);if(v<.05)continue;
      const s=Math.sign(pace),S=Math.sin(c.h)*s,C=Math.cos(c.h)*s,W=SPEC[c.id].width/2+(c===D?.4:.25),L=SPEC[c.id].length/2+.7;let most=v;
      const see=(x,z)=>{const dx=x-c.x,dz=z-c.z,f=dx*S+dz*C;if(f>0&&f<60&&Math.abs(dx*C-dz*S)<W)most=Math.min(most,Math.sqrt(18*Math.max(0,f-L)))};
      for(const p of peds){if(p.dead||p.lurk)continue;see(p.x,p.z);if(p.pram&&!p.pram.loose)see(p.x+Math.sin(p.h)*1.1,p.z+Math.cos(p.h)*1.1)}
      for(const g of chat)if(!g.dead)see(g.position.x,g.position.z);
      if(!D)see(P.x,P.z);
      if(most>=v)continue;
      if(c===D){if(v>3&&performance.now()-told>12000){told=performance.now();say('C’è qualcuno davanti: l’auto frena da sola.')}c.speed=s*most;c.braking=true}
      else c.agent.v=most;
    }
  }

  let left=0;
  function update(dt){
    tick++;movers.length=0;
    for(const v of D?[D,...cars.map(a=>a.m)]:cars.map(a=>a.m)){
      if(v!==D&&!driver.near(v))continue;
      const p=v.pre,ok=p&&p.tick===tick-1&&Math.hypot(v.x-p.x,v.z-p.z)<4;
      movers.push({v,id:v.id,x:v.x,z:v.z,h:v.h,vx:0,vz:0,fx:ok?p.x:v.x,fz:ok?p.z:v.z,fh:ok?p.h:v.h});
      v.pre={x:v.x,z:v.z,h:v.h,tick};contacts(v);if(bodies.length)wheels(v,dt);
    }
    left=Math.min(left+dt,.06);const steps=Math.floor(left/H);left-=steps*H;
    if(steps)for(const m of movers){m.vx=(m.v.x-m.fx)/(steps*H);m.vz=(m.v.z-m.fz)/(steps*H);m.turn=Math.atan2(Math.sin(m.v.h-m.fh),Math.cos(m.v.h-m.fh))}
    for(const b of bodies){
      b.age+=dt;b.fall-=dt;
      let busy=false;PART.forEach((_,i)=>{if(b.flat[i]<b.goal[i]){b.flat[i]=Math.min(b.goal[i],b.flat[i]+dt*9);busy=true}});
      const close=movers.filter(m=>Math.abs(b.p[0]-m.v.x)<7&&Math.abs(b.p[2]-m.v.z)<7);
      const by=close.some(m=>Math.hypot(b.p[0]-m.v.x,b.p[2]-m.v.z)<5&&Math.abs(speedOf(m.v))>.3);
      if(!b.asleep){
        b.floor=ground(b.p[0],b.p[2]);
        for(let n=1;n<=steps;n++){const k=n/steps;for(const m of close){m.x=m.fx+(m.v.x-m.fx)*k;m.z=m.fz+(m.v.z-m.fz)*k;m.h=m.fh+m.turn*k}sub(b,close)}
        // muri, alberi, auto in sosta
        for(const i of[0,1,4,10,12]){const k=i*3,c={x:b.p[k],z:b.p[k+2],y:b.p[k+1]};if(c.y-b.floor<.2&&b.age>1)continue;collide(c,RAD[i]);const X=c.x-b.p[k],Z=c.z-b.p[k+2];if(X||Z){const l=Math.min(1,.25/(Math.hypot(X,Z)||1));b.p[k]+=X*l;b.p[k+2]+=Z*l;b.q[k]=b.p[k];b.q[k+2]=b.p[k+2]}}
        let v=0;for(let i=0;i<39;i++)v=Math.max(v,Math.abs(b.p[i]-b.q[i])/H);
        b.still=v<.35&&!by?b.still+dt:0;if(b.still>.5||b.age>14&&!by)b.asleep=true;
        draw(b);
      }else if(busy)draw(b);
      // la pozza si allarga da ferma, sotto busto e testa
      if(!b.pool&&!b.hero&&b.age>.7&&(b.still>.12||b.asleep)){const h=mid(b.p,[2,3]),t=mid(b.p,[4]);b.pool=[stain(h[0],h[2],Math.random()*6,1.05,.82,1),stain(t[0],t[2],Math.random()*6,.72,.6,1)]}
    }
    spots.forEach((s,i)=>{if(s.grow&&s.k<1){s.k=Math.min(1,s.k+(1.02-s.k)*dt*.16);place(i,s)}});
    if(dirty){stains.instanceMatrix.needsUpdate=true;dirty=false}
    // i gruppetti tornano solo quando il giocatore è lontano
    for(const g of chat)if(g.dead&&Math.hypot(g.post[0]-P.x,g.post[1]-P.z)>170){free(g);g.position.copy(g.home);g.rotation.set(0,g.home.h,0);posts.push(g.post)}
  }
  // Rimette in piedi il modello, per riusarlo altrove
  function free(g){const i=bodies.findIndex(b=>b.g===g);if(i>=0)bodies.splice(i,1);g.dead=false;g.rotation.set(0,0,0);
    for(const j of g.J)for(const c of j.children)if(c.isMesh)c.scale.set(1,1,1)}
  return{update,guard,gentle,lift,free,bodies};
})();
sound.thud=function(v,metal,vol=1){if(vol<.04)return;const c=this.get();if(!c||this.mute)return;const t=c.currentTime,k=Math.min(1,v/9);
  const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(118,t);o.frequency.exponentialRampToValueAtTime(38,t+.16);g.gain.setValueAtTime((.25+.6*k)*vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g).connect(this.out);o.start(t);o.stop(t+.26);
  const n=Math.floor(c.sampleRate*.12),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4);
  const s=c.createBufferSource(),f=c.createBiquadFilter(),q=c.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=metal?1500:420;q.gain.value=(metal?.3:.5)*(.3+.7*k)*vol;s.connect(f).connect(q).connect(this.out);s.start(t)};
