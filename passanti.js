// Passanti imprevedibili: chi attraversa di colpo, chi sbuca tra le auto in doppia fila,
// chi si blocca davanti al cofano, e le mamme che spingono il passeggino in carreggiata.

/* ---- passeggino ---- */
const PRAM_AHEAD=.74;
const prams=[],pramWheels=(()=>{
  const g=new THREE.TorusGeometry(.105,.022,6,14).rotateY(Math.PI/2),spokes=[];
  for(let i=0;i<3;i++)spokes.push(new THREE.BoxGeometry(.012,.2,.014).rotateX(i*Math.PI/3));
  const w=new Part();w.add(g,'#17181b');for(const s of spokes)w.add(s,'#aeb3b8');w.add(new THREE.CylinderGeometry(.022,.022,.05,8).rotateZ(Math.PI/2),'#8b9096');
  const hold=new THREE.Group(),src=w.mesh(hold),m=new THREE.InstancedMesh(src.geometry,bodyMat,6*4);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;scene.add(m);return m;
})();
// Navicella chiusa da capottina e copertina: il bambino non è modellato
function makePram(color){
  const g=new THREE.Group(),T=new Part(),dark=shade(color,.62),tube='#33363b';
  // tubo tra due punti
  const rod=(a,b,r=.011,c=tube)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length(),q=new THREE.CylinderGeometry(r,r,l,7);
    q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));q.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);T.add(q,c)};
  for(const s of[-1,1]){
    rod([s*.23,.12,.36],[s*.235,.62,-.12]);rod([s*.235,.62,-.12],[s*.235,1.0,-.36],.012);
    rod([s*.25,.12,-.3],[s*.235,.56,.16]);
  }
  rod([-.25,.12,.36],[.25,.12,.36]);rod([-.25,.12,-.3],[.25,.12,-.3]);
  rod([-.235,1.0,-.36],[.235,1.0,-.36],.018,'#5b4030'); // impugnatura
  // cestino sotto, con la borsa della spesa
  T.box('#24262a',0,.24,.02,.36,.015,.44);for(const s of[-1,1])T.box('#2c2f34',s*.18,.3,.02,.012,.12,.44);
  T.box('#d8cfba',.05,.33,-.04,.2,.17,.16);
  // navicella: sezione arrotondata, poi copertina gonfia e cuscino
  T.loft(dark,[[.5,.02,.05],[.51,.15,.3],[.56,.185,.36],[.66,.2,.385],[.74,.205,.395],[.755,.2,.39],[.75,.17,.35]],22,1.35);
  T.loft((x,y,z)=>Math.abs(z-.02)<.018||Math.abs(x)<.012&&z>.02?shade(color,1.25):color,[[.735,.195,.24,0,.13],[.775,.18,.225,0,.13],[.8,.13,.17,0,.13],[.806,.02,.03,0,.13]],20,1.3);
  T.ell('#f3efe6',0,.755,-.2,.15,.03,.13,14,8);
  // capottina a spicchi, aperta verso chi spinge
  const hood=new THREE.SphereGeometry(1,20,9,0,Math.PI*2,0,Math.PI*.5),p=hood.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*.212,.73+y*.36,-.17+Math.min(z,.35)*.25+(z>.35?(z-.35)*.09:0))}
  hood.computeVertexNormals();T.add(hood,(x,y,z)=>Math.abs((z+.4)%.095-.047)<.008?dark:color);
  T.box('#1c1e21',0,.79,.075,.33,.012,.012);
  const m=T.mesh(g);m.geometry.computeBoundingSphere();g.rotation.order='YXZ';scene.add(g);
  const o={g,x:0,z:0,h:0,vx:0,vz:0,spin:0,w:0,tilt:0,vt:0,loose:false,n:prams.length};prams.push(o);return o;
}
const pramStep=(()=>{
  const o=new THREE.Object3D(),M=new THREE.Matrix4();
  return function(p,ag,dt){
    if(!p.loose){ // spinto dalle mani
      p.x=ag.x+Math.sin(ag.h)*PRAM_AHEAD;p.z=ag.z+Math.cos(ag.h)*PRAM_AHEAD;p.h=ag.h;p.roll=(p.roll||0)+ag.v*dt;p.tilt=0;
    }else{ // lasciato andare: rotola, rallenta e resta in piedi
      const v=Math.hypot(p.vx,p.vz);if(v>.02){const k=Math.max(0,v-2.4*dt)/v;p.vx*=k;p.vz*=k;p.x+=p.vx*dt;p.z+=p.vz*dt;p.roll+=(p.vx*Math.sin(p.h)+p.vz*Math.cos(p.h))*dt}
      p.h+=p.w*dt;p.w*=Math.exp(-dt*2.4);p.vt+=(-p.tilt*60-p.vt*5)*dt;p.tilt=clampN(p.tilt+p.vt*dt,-.4,.4);
      const q={x:p.x,z:p.z,y:0};collide(q,.36);if(Math.hypot(q.x-p.x,q.z-p.z)>.001){p.vx*=.4;p.vz*=.4}p.x=q.x;p.z=q.z;
      // L'auto lo sposta sempre di lato: non può finirci sopra
      for(const v of D?[D,...cars.map(a=>a.m)]:cars.map(a=>a.m)){if(Math.abs(v.x-p.x)>4||Math.abs(v.z-p.z)>4)continue;const b=trafficContact(p.x,p.z,{x:v.x,z:v.z,h:v.h,m:v});if(b){p.x+=b.x;p.z+=b.z;if(Math.abs(speedOf(v))>.3||v===D)knock(p,v)}}
    }
    const y=SIDEWALK.height(p.x,p.z,.125);p.y=p.y===undefined||Math.abs(p.y-y)>.5?y:p.y+(y-p.y)*Math.min(1,dt*12);
    p.g.position.set(p.x,p.y,p.z);p.g.rotation.set(0,p.h,p.tilt);p.g.updateMatrix();
    let i=p.n*4;for(const z of[.36,-.3])for(const s of[-1,1]){o.position.set(s*.27,.127,z);o.rotation.set(p.roll/.127,0,0);o.updateMatrix();pramWheels.setMatrixAt(i++,M.multiplyMatrices(p.g.matrix,o.matrix))}
    pramWheels.instanceMatrix.needsUpdate=true;
  };
})();
function knock(p,v){
  const s=speedOf(v),cx=Math.sin(v.h)*s,cz=Math.cos(v.h)*s,out=Math.sign((p.x-v.x)*Math.cos(v.h)-(p.z-v.z)*Math.sin(v.h))||1;
  const push=1.2+Math.abs(s)*.16;
  p.vx=cx*.75+Math.cos(v.h)*out*push;p.vz=cz*.75-Math.sin(v.h)*out*push;
  if(!p.loose){p.loose=true;p.w=out*(1+Math.random()*1.6);p.vt=-out*2.2;sound.thud(Math.min(9,Math.abs(s)),true,hush(p.x,p.z))}
}
// Mani sull'impugnatura, qualunque sia la posa del busto
const holdPram=(()=>{const q=new THREE.Quaternion(),r=new THREE.Quaternion(),e=new THREE.Euler();
  return g=>{const J=g.J;g.grip=true;q.copy(J[0].quaternion).invert();
    for(const [i,s]of[[2,-1],[4,1]]){J[i].quaternion.copy(q).multiply(r.setFromEuler(e.set(-.3,0,s*.05)));J[i+1].quaternion.setFromEuler(e.set(-1.0,0,-s*.12))}}})();

/* ---- attraversamenti ---- */
const insideSolid=(x,z,m)=>RECINTI.hits(x,z,m)||solidsNear(x,z).some(s=>x>s.bb[0]-m&&x<s.bb[2]+m&&z>s.bb[1]-m&&z<s.bb[3]+m&&(inPoly(x,z,s.p)||lineNear(x,z,[...s.p,s.p[0]])[0]<m));
const jaywalk={
  // Parte se il tragitto dritto fino all'altro lato è libero
  start(p,v,straight){
    if(p.cross||p.dead||p.m.recoil||p.fetch||p.e.w<0)return false; // w<0: è già su un marciapiede della rotatoria
    const l=p.len();if(p.t<4||p.t>l-5)return false;
    const from=p.pram?p.side*(p.e.w/2-.85):p.side*(p.e.w/2+1.1),to=-from,a=nodes[p.a],b=nodes[p.e.b],dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,slip=straight?0:.22;
    // se l'auto lo ha già spostato, riparte da dove si trova
    const now=(p.z-a[1])*dx-(p.x-a[0])*dz;
    for(let k=0;k<=8;k++){const o=from+(to-from)*k/8,t=p.t+Math.abs(o-from)*slip;if(insideSolid(a[0]+dx*t-dz*o,a[1]+dz*t+dx*o,.2))return false}
    p.cross={o:Math.abs(now-from)<1.6?now:from,to,v:.6,top:v,slip,hold:0,react:0};p.lurk=false;return true;
  },
  step(p,dt){
    const c=p.cross,dir=Math.sign(c.to-c.o);
    if(D&&!c.react){const v=Math.abs(D.speed),s=Math.sign(D.speed)||1,fx=Math.sin(D.h)*s,fz=Math.cos(D.h)*s,dx=p.x-D.x,dz=p.z-D.z,f=dx*fx+dz*fz,l=Math.abs(dx*fz-dz*fx);
      // Davanti al cofano: c'è chi scatta, chi resta di sasso e chi non se ne accorge
      if(v>4&&f>0&&l<2.4&&f-2<v*.85){const k=Math.random();c.react=k<.35?1:k<.72?2:3;if(c.react==1)c.hold=1.1;if(c.react==2)c.top=p.pram?3:5.4}}
    if(c.hold>0){c.hold-=dt;p.v=Math.max(0,p.v-dt*22);c.v=0;return}
    c.v+=clampN(c.top-c.v,-9*dt,7*dt);p.v=c.v;
    c.o+=dir*c.v*dt;p.t=Math.min(p.len()-.5,p.t+c.v*c.slip*dt);
    if((c.to-c.o)*dir<=0){p.side=Math.sign(c.to);p.cross=null}
  }
};
// Regia: quando il giocatore arriva in auto qualcuno, ogni tanto, gli taglia la strada
const surprise=(()=>{
  let wait=5,calm=3;
  // La strada davanti al punto è occupata da un'auto del traffico troppo vicina?
  // Qualcuno, di rado, non guarda: allora dipende dai riflessi di chi guida
  const traffic=p=>cars.some(c=>{const dx=p.x-c.x,dz=p.z-c.z,f=dx*Math.sin(c.h)+dz*Math.cos(c.h);return f>-3&&f<4+c.v*1.7&&Math.abs(dx*Math.cos(c.h)-dz*Math.sin(c.h))<6});
  function stock(){ // qualcuno aspetta sul marciapiede dietro la doppia fila, dove non lo si vede arrivare
    for(const s of sosta.active){
      if(s.lurker&&(s.lurker.dead||!s.lurker.lurk))s.lurker=null;
      if(s.lurker||s.gap===null||s.used>performance.now()-45000)continue;
      const dx=s.x-P.x,dz=s.z-P.z,d=Math.hypot(dx,dz),front=(dx*Math.sin(P.yaw)+dz*Math.cos(P.yaw))/d>.3;
      if(d<(front?85:30)||d>125)continue;
      const o=s.side*(s.e.w/2+1.1),[x,z]=sosta.spot(s,s.gap,o);if(insideSolid(x,z,.35))continue;
      const p=peds.find(p=>!p.dead&&!p.pram&&!p.cross&&!p.lurk&&!p.m.recoil&&!p.panic&&(q=>{const u=p.x-P.x,w=p.z-P.z,l=Math.hypot(u,w);return l>95||l>25&&(u*Math.sin(P.yaw)+w*Math.cos(P.yaw))/l<0})());
      if(!p)return;
      Object.assign(p,{a:s.a,e:s.e,t:s.gap,side:s.side,lurk:true,x,z,h:Math.atan2(s.dz*s.side,-s.dx*s.side),v:0});s.lurker=p;return;
    }
  }
  function update(dt){
    if((wait-=dt)>0)return;wait=.15;calm-=.15;stock();
    if(D&&Math.abs(D.speed)>4){
      const v=Math.abs(D.speed),s=Math.sign(D.speed),fx=Math.sin(D.h)*s,fz=Math.cos(D.h)*s;
      for(const p of peds){if(p.cross||p.dead)continue;
        const dx=p.x-D.x,dz=p.z-D.z,f=dx*fx+dz*fz,l=Math.abs(dx*fz-dz*fx),eta=(f-2)/v;
        if(l>8||f<6||eta<1||eta>(p.lurk?1.9:2.3))continue;
        if(!p.lurk&&(calm>0||Math.random()<.45))continue;
        if(traffic(p)&&(p.pram||Math.random()<.85))continue;
        // chi corre, chi guarda il telefono
        const pace=p.pram?1.5+Math.random()*.5:p.lurk||Math.random()<.65?3.1+Math.random()*1.5:1.5;
        if(jaywalk.start(p,pace,p.lurk)){p.phone=pace<2&&!p.pram;for(const q of sosta.active)if(q.lurker===p){q.used=performance.now();q.lurker=null}calm=3+Math.random()*4;return}
      }
    }else if(calm<0){ // a piedi: la gente attraversa comunque dove capita, e il traffico inchioda
      const p=peds[Math.floor(Math.random()*peds.length)];
      if(Math.hypot(p.x-P.x,p.z-P.z)<70&&(!traffic(p)||!p.pram&&Math.random()<.2)&&jaywalk.start(p,p.pram?1.4:1.5+Math.random()*2.4,p.lurk)){p.phone=!p.pram&&p.cross.top<2;calm=2+Math.random()*4}
    }
  }
  return{update};
})();
// Chi vede arrivare l'auto si sposta con tempi e passo umani, non sempre in tempo
function dodge(p,dt){
  p.scared=Math.max(0,(p.scared||0)-dt);
  if(!D||p.cross)return;const v=Math.abs(D.speed);if(v<2)return;
  const s=Math.sign(D.speed),fx=Math.sin(D.h)*s,fz=Math.cos(D.h)*s,dx=p.x-D.x,dz=p.z-D.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;
  if(f<-1||f>3+v*1.05||Math.abs(l)>1.75)return;
  if(!p.scared)p.nerve=Math.random();p.scared=Math.min(1.5,p.scared+dt*2);
  if(p.scared<.28)return;                       // tempo di reazione
  if(p.nerve>.72){p.v=0;return}                 // resta impietrito
  const k=(l<0?-1:1)*(p.pram?1.9:3.4)*dt;p.x+=fz*k;p.z-=fx*k;p.v=p.pram?2:3.4;
}
// A piedi i passanti sono corpi: ci si urta e ci si scansa, non ci si attraversa.
// Chi viene urtato cede in parte e poi riprende la sua strada; chi mi trova fermo mi gira attorno.
// Sposta il passante di quanto può: contro un muro o un'auto resta dov'è, e a cedere è l'altro
function shove(p,x,z){
  const q={x:p.x+x,z:p.z+z,y:0};collide(q,.3);
  for(const v of fleet)if(v!==D&&Math.abs(v.x-q.x)<4&&Math.abs(v.z-q.z)<4){const b=trafficContact(q.x,q.z,{x:v.x,z:v.z,h:v.h,m:v});if(b)return}
  p.x=q.x;p.z=q.z;p.m.position.x=q.x;p.m.position.z=q.z;
}
const jostle=(()=>{
  const NEAR=.58,PRAM=.66;
  // Mi vede arrivare, o mi trova davanti: fa un passo di lato. Se da quella parte c'è un muro prova dall'altra
  function sidestep(p,dt){
    const S=Math.sin(p.h),C=Math.cos(p.h),dx=P.x-p.x,dz=P.z-p.z,d=Math.hypot(dx,dz),f=dx*S+dz*C,l=dx*C-dz*S;
    const vx=Math.sin(P.h)*P.v-S*p.v,vz=Math.cos(P.h)*P.v-C*p.v,closing=(dx*vx+dz*vz)<0;
    if(d<1.9&&closing&&(f>0||P.v>1)&&Math.abs(dx*vz-dz*vx)<.7*Math.hypot(vx,vz)){if(!(p.aside>0))p.away=l>0?-1:1;p.aside=.5}
    if(!(p.aside>0))return;p.aside-=dt;
    const k=p.away*(p.pram?1.9:2.6)*dt,x=p.x,z=p.z;shove(p,C*k,-S*k);
    if((p.x-x)*C*p.away-(p.z-z)*S*p.away<Math.abs(k)*.3)p.away*=-1;
  }
  return function(dt){
    if(D||P.down)return;
    const ox=P.x,oz=P.z,walking=P.v>.3;let touched=false;
    // cx, cz è ciò che tocco: il busto o il passeggino; p è chi cede
    const push=(cx,cz,r,p,share)=>{
      let dx=P.x-cx,dz=P.z-cz,d=Math.hypot(dx,dz);if(d>=r)return;
      // esattamente sovrapposti: si esce di lato
      const nx=d>.01?dx/d:Math.cos(P.h),nz=d>.01?dz/d:-Math.sin(P.h),e=r-d;
      // di fronte: un filo di lato, così ci si sfila invece di spingersi a vicenda
      const side=.35*((P.v*Math.sin(P.h)*nz-P.v*Math.cos(P.h)*nx)<0?-1:1),x0=p?p.x:0,z0=p?p.z:0;
      if(p&&share)shove(p,-(nx-nz*side)*e*share,-(nz+nx*side)*e*share);
      const mx=p?p.x-x0:0,mz=p?p.z-z0:0;
      // quello che resta tocca a me
      dx=P.x-cx-mx;dz=P.z-cz-mz;d=Math.hypot(dx,dz);
      if(d<r){const k=d>.01;P.x+=(k?dx/d:nx)*(r-d);P.z+=(k?dz/d:nz)*(r-d)}
      if(walking&&-(Math.sin(P.h)*nx+Math.cos(P.h)*nz)>.5)P.v=Math.min(P.v,2.2);
      touched=true;
    };
    for(const p of peds){
      if(Math.abs(p.x-P.x)>2||Math.abs(p.z-P.z)>2)continue;
      if(!p.dead&&!p.m.recoil&&!p.lurk)sidestep(p,dt);
      if(!p.dead&&!p.m.recoil)push(p.x,p.z,NEAR,p,walking?.5:1);
      const g=p.pram;if(!g)continue;
      if(!g.loose&&!p.dead)push(p.x+Math.sin(p.h)*PRAM_AHEAD,p.z+Math.cos(p.h)*PRAM_AHEAD,PRAM,p,walking?.5:1);
    }
    for(const g of prams)if(g.loose&&Math.abs(g.x-P.x)<1&&Math.abs(g.z-P.z)<1)push(g.x,g.z,PRAM,null,0);
    if(!touched)return;
    collide(P,.42);if(blockedWater(P.x,P.z)){P.x=ox;P.z=oz}
  };
})();
// Tra loro i passanti tengono la destra, girano attorno a chi è fermo o più lento e non si compenetrano.
function makeWay(dt){
  const KEEP=.3,GAP=.5,FAR=140,near=[]; // oltre 130 metri i passanti ricompaiono altrove
  for(const p of peds)if(!p.dead&&!p.m.recoil&&Math.abs(p.x-P.x)<FAR&&Math.abs(p.z-P.z)<FAR)near.push({p,x:p.x,z:p.z,v:p.v,h:p.h,free:!p.lurk});
  const all=[...near];for(const g of chat)if(!g.dead&&Math.abs(g.position.x-P.x)<FAR&&Math.abs(g.position.z-P.z)<FAR)all.push({x:g.position.x,z:g.position.z,v:0,h:0});
  // Si toccano: ognuno cede metà, chi è fermo per conto suo non cede. Se da quella parte c'è un muro o un'auto si prova di sbieco
  const part=(a,b)=>{const p=a.p,o=b.p||b,dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,dz),nx=d>.01?dx/d:Math.cos(p.h),nz=d>.01?dz/d:-Math.sin(p.h),k=b.p&&b.free?a.free?.5:0:1;
    for(const turn of[.3,-.3,1.2,-1.2,2.2,-2.2]){const e=GAP+.01-Math.hypot(o.x-p.x,o.z-p.z);if(e<=.02)return;
      const c=Math.cos(turn)*e,s=Math.sin(turn)*e,ux=nx*c-nz*s,uz=nz*c+nx*s;
      if(k)shove(p,-ux*k,-uz*k);if(k<1)shove(b.p,ux*(1-k),uz*(1-k))}};
  near.forEach((a,i)=>{
    const p=a.p,S=Math.sin(p.h),C=Math.cos(p.h);let want=KEEP,first=2.2;
    for(let j=0;j<all.length;j++){const b=all[j];if(b===a)continue;const dx=b.x-p.x,dz=b.z-p.z;if(Math.abs(dx)>2.2||Math.abs(dz)>2.2)continue;
      const d=Math.hypot(dx,dz),f=dx*S+dz*C,r=dz*S-dx*C; // r: metri alla mia destra
      if(f>.05&&f<first&&Math.abs(r)<.62&&b.v*Math.cos(b.h-p.h)<p.v-.05){first=f;want=clampN((p.sway||0)+(r>0?-1:1)*(.7-Math.abs(r)),-.75,.75)}
      if((b.p?j>i:true)&&Math.hypot((b.p||b).x-p.x,(b.p||b).z-p.z)<GAP)part(a,b)}
    if(!p.pram)p.sway=(p.sway||0)+clampN(want-(p.sway||0),-1.4*dt,1.4*dt);
  });
}
