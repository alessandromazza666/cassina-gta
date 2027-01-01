// Porta nel mondo i valori di ora.js: luci, foschia, pioggia, neve, bulbi dei lampioni, fari, rumore della pioggia.
// Va caricato dopo game.js.
const METEO=window.METEO=(()=>{
  const phone=matchMedia('(pointer:coarse)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const u={ora:{value:0},vento:{value:new THREE.Vector2()},quanto:{value:0},tinta:{value:new THREE.Color()},occhio:{value:new THREE.Vector3()},px:{value:1}};

  /* ---- pioggia e neve: una scatola di gocce che segue la telecamera ---- */
  const BOX='vec3(26.,15.,26.)',FALL=`
    uniform float ora,quanto;uniform vec2 vento;uniform vec3 occhio;attribute float capo;varying float vA;
    vec3 goccia(vec3 seme,vec3 corsa){vec3 c=occhio-${BOX}*.5;return c+mod(seme*${BOX}+corsa*ora-c,${BOX});}`;
  const seeds=(n,ends)=>{let s=77;const r=()=>(s=s*16807%2147483647)/2147483647,p=[],c=[];for(let i=0;i<n;i++){const q=[r(),r(),r()];for(let e=0;e<ends;e++){p.push(...q);c.push(ends>1?e:i/n)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('capo',new THREE.Float32BufferAttribute(c,1));return g};
  const paint=(vertexShader,fragmentShader)=>new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader,fragmentShader});
  const rain=new THREE.LineSegments(seeds(phone?1500:3600,2),paint(FALL+`
    void main(){
      vec3 corsa=vec3(vento.x,-9.5-2.*position.x,vento.y),p=goccia(position,corsa);float d=distance(p,occhio);
      vA=step(fract(position.x*91.+position.z*37.),quanto)*step(.0,p.y)*smoothstep(.8,2.5,d)*(1.-smoothstep(8.,13.,d))*(1.-.7*capo);
      gl_Position=projectionMatrix*viewMatrix*vec4(p-corsa*.032*capo,1.);
    }`,`uniform vec3 tinta;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(tinta,vA*.42);
      #include <colorspace_fragment>
    }`));
  const snow=new THREE.Points(seeds(phone?1800:4500,1),paint(FALL+`
    uniform float px;
    void main(){
      vec3 p=goccia(position,vec3(vento.x*.6,-1.1-.5*position.y,vento.y*.6));p.xz+=.25*vec2(sin(ora*1.3+position.x*40.),cos(ora*1.1+position.z*40.));float d=distance(p,occhio);
      vA=step(capo,quanto)*step(.0,p.y)*smoothstep(.6,1.6,d)*(1.-smoothstep(9.,13.,d));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=max(1.5,px*(.022+.02*position.x)/gl_Position.w);
    }`,`uniform vec3 tinta;varying float vA;void main(){float r=length(gl_PointCoord-.5);if(vA<.01||r>.5)discard;gl_FragColor=vec4(tinta,vA*.9*(1.-smoothstep(.2,.5,r)));
      #include <colorspace_fragment>
    }`));
  rain.name='Pioggia';snow.name='Neve';

  /* ---- bulbi dei lampioni: un punto luminoso, con l'alone più largo nella nebbia ---- */
  const MAX=4096,bg=new THREE.BufferGeometry(),bp=new THREE.BufferAttribute(new Float32Array(3*MAX),3);bg.setAttribute('position',bp);bg.setDrawRange(0,0);
  const bu={luce:{value:0},nebbia:{value:0},far:{value:430},px:u.px};
  const bulbs=new THREE.Points(bg,new THREE.ShaderMaterial({uniforms:bu,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float px,nebbia,far;varying float vF;void main(){vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float d=-v.z;
      vF=d>.5?1.-smoothstep(far*.25,far*1.15,d):0.;gl_PointSize=vF>0.?clamp(px*mix(1.5,3.6,nebbia)/max(d,1.),3.,260.):0.;}`,
    fragmentShader:`uniform float luce,nebbia;varying float vF;void main(){float r=2.*length(gl_PointCoord-.5);if(r>1.||vF<=0.)discard;
      float a=exp(-r*r*mix(60.,220.,nebbia))*1.6+exp(-r*mix(7.,4.2,nebbia))*(1.-r)*mix(.5,.42,nebbia);gl_FragColor=vec4(vec3(1.,.83,.6)*a*luce*vF,1.);}`}));
  bulbs.name='Lampioni accesi';let placed=0;
  for(const m of[rain,snow,bulbs]){m.frustumCulled=false;m.visible=false;m.renderOrder=1200;scene.add(m)}

  /* ---- luci ---- */
  ORA.ascolta.push(o=>{
    SUN.copy(o.dir).multiplyScalar(147);sun.color.copy(o.sole);sun.intensity=o.soleI>.02?o.soleI:0;hemi.color.copy(o.cielo);hemi.groundColor.copy(o.terra);hemi.intensity=o.cieloI;
    scene.fog.color.copy(o.basso);if(!VOLO.flying){scene.fog.near=o.near;scene.fog.far=o.far}
    const [s,h]=ORA.specchio||[];if(s){s.position.copy(SUN);s.color.copy(o.sole);s.intensity=o.soleI*.89;h.color.copy(o.cielo);h.groundColor.copy(o.terra);h.intensity=o.cieloI}
    sky.set(o);vegetation.sun(o.dir);
    // la luce rimbalzata è calcolata una volta per il sole di riferimento: qui se ne scala colore e forza
    const y=Math.max(0,o.dir.y),f=(k)=>(.62*o.soleI*o.sole[k]*y/(3.7*ORA.REF.sole[k]*.6456)+.38*o.cieloI*o.cielo[k]/(1.32*ORA.REF.cielo[k]));
    LUCE.tinta.set(f('r'),f('g'),f('b'));LUCE.lampioni.set(1,.8,.56).multiplyScalar(4.8*o.lampioni);
    u.tinta.value.setRGB(.8,.86,.95).multiplyScalar(.12+.88*o.giorno).lerp(o.basso,.25);
    rain.visible=o.pioggia>.02;snow.visible=o.neve>.02;bulbs.visible=o.lampioni>.02;bu.luce.value=o.lampioni;bu.nebbia.value=o.foschia;bu.far.value=o.far;
    u.quanto.value=Math.max(o.pioggia,o.neve);
    const v=ORA.cur,a=v.da*Math.PI/180;u.vento.value.set(-Math.sin(a),Math.cos(a)).multiplyScalar(Math.min(7,v.vento));
    window.VOLI?.luce?.(o.giorno);hiss(o.pioggia);
  });

  /* ---- fari: l'auto guidata e le tre più vicine illuminano la strada; il conto è in luce.js ---- */
  const near=[];
  function beams(){
    const on=Math.max(ORA.ORA.lampioni,ORA.ORA.foschia*.6,ORA.ORA.pioggia>.02?.5:0),L=LUCE.fari;let n=0;
    if(on>.02){
      if(D)L[n++].set(D.x,D.z,Math.sin(D.h),Math.cos(D.h));
      near.length=0;for(const c of cars){const d=(c.x-cam.position.x)**2+(c.z-cam.position.z)**2;if(d<6400&&!damage.dead(c.m))near.push([d,c])}
      near.sort((a,b)=>a[0]-b[0]);for(const [,c]of near){if(n>=4)break;L[n++].set(c.x,c.z,Math.sin(c.h),Math.cos(c.h))}
    }
    for(let i=n;i<4;i++)L[i].set(0,0,0,0);LUCE.amount.y=n?on*5:0;
  }

  /* ---- rumore della pioggia ---- */
  let gain=null,level=0;
  function hiss(k){level=k}
  function wet(){
    const want=level>.02&&!sound.mute&&on?level:0;if(!want&&!gain)return;
    const c=sound.ctx||(want?sound.get():null);if(!c)return;
    if(!gain){const b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.6+(Math.random()*2-1)*.4;d[i]=l}
      const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=b;s.loop=true;f.type='highpass';f.frequency.value=900;gain=c.createGain();gain.gain.value=0;s.connect(f).connect(gain).connect(sound.out);s.start()}
    if(Math.abs((gain.was||0)-want)>.01){gain.was=want;gain.gain.setTargetAtTime(want*.28,c.currentTime,.6)}
  }
  function update(dt){
    ORA.tick(dt);beams();wet();u.occhio.value.copy(cam.position);u.ora.value=(u.ora.value+(calm?dt*.25:dt))%5e3;
    u.px.value=R.domElement.height/(2*Math.tan(cam.fov*Math.PI/360));
    if(placed<ORA.lamps.size&&placed<MAX){let i=0;for(const l of ORA.lamps.values()){if(i>=MAX)break;if(i>=placed)bp.setXYZ(i,...l);i++}placed=i;bp.needsUpdate=true;bg.setDrawRange(0,placed)}
    LUCE.stampaOra();
  }
  const b=document.getElementById('ora');b.onclick=()=>{say(ORA.toggle());b.blur()};
  ORA.apply();ORA.tick(1);
  return{update,rain,snow,bulbs};
})();
