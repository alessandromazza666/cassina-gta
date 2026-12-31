// Danni alle auto. Conta la velocità con cui la lamiera entra nell'ostacolo, non quella sul
// tachimetro: strisciare un muro costa poco, prenderlo di muso costa caro. Ogni auto ha
// una riserva (hp, da 100 a 0) e quattro zone ammaccate: muso, coda, lato +x, lato -x.
const damage=(()=>{
  const FREE=2,SPARE=9; // sotto i 7 km/h il paraurti assorbe tutto; auto nel traffico
  let time=0,chores=0;
  const loss=v=>v>FREE?Math.pow(v-FREE,1.35):0; // 30 km/h: 12 punti, 50: 28, 80: 58, 110: 92
  const hp=v=>v.hp===undefined?100:v.hp;

  /* ---- urti ---- */
  // (dx,dz) punta dall'auto verso l'ostacolo. Un impatto dura più fotogrammi: vale il picco.
  function hit(v,speed,dx,dz){
    if(time-(v.hitAt??-9)>.5)v.peak=0;
    v.hitAt=time;if(speed<=(v.peak||0))return;
    const cost=loss(speed)-loss(v.peak||0);v.peak=speed;if(cost<=0)return;
    const S=Math.sin(v.h),C=Math.cos(v.h),f=dx*S+dz*C,u=dx*C-dz*S,d=v.dents||(v.dents=[0,0,0,0]);
    [f,-f,u,-u].forEach((k,i)=>{if(k>.2)d[i]=Math.min(1,d[i]+k*k*cost/42)});
    shards(v,f,u,cost);
    if(hp(v)<=0)return;
    v.hp=Math.max(0,hp(v)-cost*(f>.6?1:.8)); // davanti c'è il motore
    const k=v.hp/70,p=v.hp>=70?1:.45+.55*k,s=SPEC[v.id];
    v.worn=p<1?{...s,maxSpeed:s.maxSpeed*p,accel:s.accel*p}:null;
    if(v.hp<=0)wreck(v);
    else if(v===D&&v.hp<25)say('Il motore sta per cedere.');
  }
  function wreck(v){
    v.deadAt=time;
    if(v===D){sound.engine(0,false);say(touch?'Auto distrutta. Tocca Scendi e cercane un’altra.':'Auto distrutta. Premi E per scendere e cercane un’altra.')}
    else if(v.agent){ // un'auto del traffico resta dov'è e fa da ostacolo
      const i=cars.indexOf(v.agent);if(i>=0)cars.splice(i,1);
      v.agent=null;v.loose=v.towed=true;v.hazard=0;park(v);
    }
  }
  function repair(v){v.hp=100;v.dents=v.worn=null;v.peak=0;v.deadAt=undefined}
  // Dopo stepDrive: danneggia l'auto guidata e quello che ha colpito, se è un'auto
  function crash(v,speed,nx,nz,agent){
    hit(v,speed,nx,nz);
    if(agent){hit(agent.m,speed,-nx,-nz);return}
    if(speed<=FREE)return;
    const x=v.x+nx*.25,z=v.z+nz*.25;
    for(const w of fleet)if(w!==v&&w.solid&&trafficContact(x,z,{x:w.x,z:w.z,h:w.h,m:w},v)){hit(w,speed,-nx,-nz);return}
  }

  /* ---- guida ---- */
  const spec=v=>v.worn||SPEC[v.id];
  function throttle(v,thr){
    if(hp(v)<=0)return v.speed>.2?Math.min(0,thr):v.speed<-.2?Math.max(0,thr):0; // restano i freni
    if(thr>0&&hp(v)<30&&Math.sin(time*7)+Math.sin(time*11.3)>.9)return thr*.1;     // perde colpi
    return thr;
  }
  // Avantreno storto: l'auto tira da un lato e va corretta
  const bent=v=>v.dents&&hp(v)<60?(v.dents[3]-v.dents[2])*.1+(v.number%2?1:-1)*v.dents[0]*.07:0;
  const steer=(v,st)=>clampN(st+bent(v)*Math.min(1,Math.abs(v.speed)/8),-1,1);

  /* ---- fumo: un solo disegno ---- */
  const small=matchMedia('(pointer:coarse)').matches,MAX=small?54:110,puffs=[];
  const at=new Float32Array(MAX*3),look=new Float32Array(MAX*3),geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(at,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('look',new THREE.BufferAttribute(look,3).setUsage(THREE.DynamicDrawUsage));
  const smoke=new THREE.Points(geo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:800}},
    vertexShader:`attribute vec3 look;uniform float scale;varying vec3 vLook;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);vLook=vec3(look.y*smoothstep(1.,3.5,-p.z),look.z,position.x*3.+position.z);
        gl_PointSize=min(look.x*scale/max(.5,-p.z),420.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 vLook;
      void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        r+=.13*sin(p.x*5.+vLook.z)*sin(p.y*6.+vLook.z*1.7)+.06*sin(p.x*13.-p.y*11.+vLook.z);
        float a=1.-smoothstep(.15,.92,r);if(a<=.01)discard;
        gl_FragColor=vec4(vec3(vLook.y)*vec3(1.03,1.,.96)*(1.-.18*p.y),a*vLook.x);}`}));
  smoke.frustumCulled=false;smoke.visible=false;smoke.renderOrder=3;scene.add(smoke);
  function fume(dt){
    for(const v of fleet){
      const h=hp(v);if(h>=45||Math.abs(v.x-P.x)>90||Math.abs(v.z-P.z)>90)continue;
      const cold=h<=0?Math.max(0,1-Math.max(0,time-v.deadAt-40)/80):1,rate=(h<=0?13:h<20?10:5)*cold*(small?.6:1);
      v.puff=(v.puff||0)+rate*dt;if(v.puff<1)continue;v.puff=Math.min(1,v.puff-1);if(puffs.length>=MAX)continue;
      const s=SPEC[v.id],f=s.length/2-.6,u=(Math.random()-.5)*.8,S=Math.sin(v.h),C=Math.cos(v.h),t=v.speed*.35;
      puffs.push({x:v.x+S*f+C*u,y:motorPool.level(v.x,v.z)+(v.id=='van'?1.05:.86),z:v.z+C*f-S*u,vx:S*t+.35+Math.random()*.3,vy:1+Math.random()*.5,vz:C*t+(Math.random()-.5)*.3,
        age:0,life:1.9+Math.random()*1.1,tone:h<=0?.1:h<20?.24:.72,thick:h<=0?.62:h<20?.5:.3});
    }
    let n=0;
    for(let i=puffs.length;i--;){const p=puffs[i];if((p.age+=dt)>p.life){puffs.splice(i,1);continue}
      const k=p.age/p.life,slow=Math.exp(-dt*.9);p.vx=(p.vx-.45)*slow+.45;p.vz*=slow;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      at[n*3]=p.x;at[n*3+1]=p.y;at[n*3+2]=p.z;look[n*3]=.45+1.5*k;look[n*3+1]=p.thick*Math.min(1,k*7)*(1-k);look[n*3+2]=p.tone+.12*k;n++}
    smoke.visible=n>0;if(!n)return;
    smoke.material.uniforms.scale.value=R.domElement.height/(2*Math.tan(cam.fov*Math.PI/360));
    geo.setDrawRange(0,n);geo.attributes.position.needsUpdate=geo.attributes.look.needsUpdate=true;
  }

  /* ---- schegge di vetro e plastica ---- */
  const BITS=60,bits=[],o=new THREE.Object3D(),ink=new THREE.Color();
  const chips=new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.05).scale(1,.35,1.3),new THREE.MeshLambertMaterial(),BITS);
  chips.instanceMatrix.setUsage(THREE.DynamicDrawUsage);chips.frustumCulled=false;chips.count=0;chips.setColorAt(0,ink);scene.add(chips);
  let next=0;
  function shards(v,f,u,cost){
    if(cost<4||Math.hypot(v.x-P.x,v.z-P.z)>60)return;
    const s=SPEC[v.id],S=Math.sin(v.h),C=Math.cos(v.h),k=1/Math.max(Math.abs(f)/(s.length/2),Math.abs(u)/(s.width/2),.01);
    for(let i=Math.min(22,4+Math.floor(cost*.4));i--;){
      const a=f*k*.97+(Math.abs(u)>.6?(Math.random()-.5)*1.6:0),b=u*k*.97+(Math.abs(f)>.6?(Math.random()-.5)*1.5:0),j=next++%BITS;
      const out=.5+Math.random()*2.6,x=v.x+S*a+C*b,z=v.z+C*a-S*b,w=Math.random()*6.3;
      bits[j]={x,z,y:.45+Math.random()*.5,vx:Math.sin(w)*out-(S*f+C*u)*1.5,vz:Math.cos(w)*out-(C*f-S*u)*1.5,vy:1+Math.random()*2.6,r:w,s:.5+Math.random()*1.1,age:0};
      const q=Math.random();chips.setColorAt(j,ink.set(q<.4?'#cfe0e6':q<.6?'#a01518':q<.8?'#1b1d20':v.color));
    }
    chips.count=bits.length;chips.instanceColor.needsUpdate=true;
  }
  function scatter(dt){
    let moved=false;
    bits.forEach((b,j)=>{if(b.done)return;moved=true;b.age+=dt;
      const floor=motorPool.level(b.x,b.z)+.012;
      if(!b.rest){b.vy-=9.8*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.r+=dt*9;
        if(b.y<floor){b.y=floor;b.vy*=-.25;b.vx*=.5;b.vz*=.5;if(b.vy<.4)b.rest=true}}
      else if(b.age>14){b.s=0;b.done=true}
      o.position.set(b.x,b.y,b.z);o.rotation.set(b.rest?0:b.r,b.r,0);o.scale.setScalar(b.s);o.updateMatrix();chips.setMatrixAt(j,o.matrix)});
    if(moved)chips.instanceMatrix.needsUpdate=true;
    chips.visible=moved;
  }

  /* ---- indicatore e pulizia ---- */
  let shown=-1;
  function gauge(){
    const n=D?Math.ceil(hp(D)):-1;if(n===shown)return;shown=n;if(n<0)return;
    $('dmg').firstElementChild.style.cssText=`width:${n}%;background:${n>60?'#8fd06a':n>25?'#ffb52e':'#ff5038'}`;
    $('dmg').setAttribute('aria-valuenow',n);
  }
  function tidy(){
    // Auto abbandonate lontano: si tolgono, altrimenti la flotta cresce senza fine
    const loose=fleet.filter(v=>v.loose&&v!==D&&!v.agent).map(v=>[Math.hypot(v.x-P.x,v.z-P.z),v]).sort((a,b)=>b[0]-a[0]);
    // I relitti del traffico si portano via dopo un minuto, quando nessuno guarda
    const hidden=(d,v)=>d>170||d>60&&((v.x-P.x)*Math.sin(P.yaw)+(v.z-P.z)*Math.cos(P.yaw))/d<-.2;
    loose.forEach(([d,v],i)=>{if(d>330||v.towed&&time-v.deadAt>60&&hidden(d,v)||d>120&&loose.length-i>24){unpark(v);fleet.splice(fleet.indexOf(v),1)}});
    // Il traffico si rimpiazza, sempre fuori vista
    if(!VOLO.quiet&&cars.length<SPARE)for(let i=0;i<25;i++){
      const a=new Agent(null,true);
      if(Math.hypot(a.x-P.x,a.z-P.z)<170||cars.some(c=>Math.hypot(c.x-a.x,c.z-a.z)<16)||fleet.some(v=>!v.agent&&Math.hypot(v.x-a.x,v.z-a.z)<8))continue;
      a.m=addCar(pickType(),a.x,a.z,a.h,CARC[Math.floor(Math.random()*7)]);a.m.number%=96;a.m.agent=a;cars.push(a);break;
    }
  }
  function update(dt){time+=dt;fume(dt);scatter(dt);gauge();if((chores-=dt)<0){chores=1;tidy()}}
  return{hit,crash,repair,update,hp,spec,throttle,steer,dead:v=>hp(v)<=0};
})();
