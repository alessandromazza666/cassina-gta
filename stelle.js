// Le stelle e i pianeti che ci sono davvero sopra Cassina a quest'ora. Posizioni dal catalogo (stelle-dati.js) girate
// secondo l'ora siderale; pianeti dagli elementi orbitali del JPL, validi fino al 2050. Se ne vedono poche perché attorno
// a Milano il cielo è chiaro: il limite sta in LIMITE. Nuvole, nebbia, luna e crepuscolo ne tolgono altre.
const STELLE=(()=>{
  const LIMITE=4.4,LAT=45.5203*Math.PI/180,LON=9.363051,deg=Math.PI/180;
  const bin=Uint8Array.from(atob(STELLE_VERE),c=>c.charCodeAt(0)),v=new DataView(bin.buffer),n=bin.length/6;
  // L, a, e, i, longitudine del perielio, nodo: valore al 2000 e variazione per secolo
  const PIANETI={Terra:[[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0],[.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0]],
    Mercurio:[[.38709927,.20563593,7.00497902,252.2503235,77.45779628,48.33076593],[.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081],-.4],
    Venere:[[.72333566,.00677672,3.39467605,181.9790995,131.60246718,76.67984255],[.0000039,-.00004107,-.0007889,58517.81538729,.00268329,-.27769418],-4.2],
    Marte:[[1.52371034,.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891],[.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343],-1.52],
    Giove:[[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909],[-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106],-9.4],
    Saturno:[[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448],[-.0012506,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794],-8.7]};
  const helio=(k,T)=>{const [o,d]=PIANETI[k],[a,e,i,L,w,N]=o.map((q,j)=>q+d[j]*T),M=((L-w)%360)*deg;let E=M;for(let j=0;j<8;j++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
    const x=a*(Math.cos(E)-e),y=a*Math.sqrt(1-e*e)*Math.sin(E),p=(w-N)*deg,O=N*deg,I=i*deg,X=x*Math.cos(p)-y*Math.sin(p),Y=x*Math.sin(p)+y*Math.cos(p);
    return[X*Math.cos(O)-Y*Math.sin(O)*Math.cos(I),X*Math.sin(O)+Y*Math.cos(O)*Math.cos(I),Y*Math.sin(I)]};
  const names=Object.keys(PIANETI).slice(1),total=n+names.length,pos=new Float32Array(3*total),mag=new Float32Array(total),tint=new Float32Array(3*total);
  // colore dall'indice B-V: azzurre le calde, arancio le fredde
  const hue=(i,b)=>{const t=Math.max(0,Math.min(1,(b+.3)/1.9));tint.set([.72+.42*t,.86-.02*Math.abs(t-.4)-.12*t,1.12-.55*t],3*i)};
  for(let i=0;i<n;i++){const a=v.getUint16(6*i,true)/65536*2*Math.PI,d=v.getInt16(6*i+2,true)/32767*Math.PI/2;
    pos.set([Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)],3*i);mag[i]=v.getUint8(6*i+4)/32-2;hue(i,v.getUint8(6*i+5)/90-.5)}
  names.forEach((k,j)=>hue(n+j,k==='Marte'?1.4:k==='Saturno'?.9:.75));
  function planets(d){
    const T=d/36525,E=helio('Terra',T),e=23.43928*deg;
    names.forEach((k,j)=>{const p=helio(k,T),r=Math.hypot(...p),q=p.map((x,i)=>x-E[i]),D=Math.hypot(...q),y=q[1]*Math.cos(e)-q[2]*Math.sin(e),z=q[1]*Math.sin(e)+q[2]*Math.cos(e);
      pos.set([q[0]/D,y/D,z/D],3*(n+j));mag[n+j]=k==='Venere'?-4.2:k==='Mercurio'?0:PIANETI[k][2]+5*Math.log10(r*D)});
  }
  // dalle coordinate J2000 al cielo del gioco: x est, y alto, z sud. Comprende la precessione
  const M=new THREE.Matrix4();
  function turn(t){
    const d=t/864e5+2440587.5-2451545,T=d/36525,th=(280.4606+360.9856474*d+LON)%360*deg,a=.6406161*T*deg,b=.556753*T*deg;
    const s=Math.sin(th),c=Math.cos(th),S=Math.sin(LAT),K=Math.cos(LAT);
    M.set(-s,c,0,0, K*c,K*s,S,0, S*c,S*s,-K,0, 0,0,0,1);
    const z=q=>new THREE.Matrix4().makeRotationZ(q);
    M.multiply(z(a)).multiply(new THREE.Matrix4().makeRotationY(-b)).multiply(z(a));return d;
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('mag',new THREE.BufferAttribute(mag,1));g.setAttribute('tint',new THREE.BufferAttribute(tint,3));
  const u={giro:{value:M},limite:{value:LIMITE},forza:{value:0},px:{value:1},tempo:{value:0}};
  function make(sky){
    for(const k of['cloudMap','time','cover','haze','sheet'])u[k]=sky.material.uniforms[k];
    const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`
      uniform mat4 giro;uniform float limite,forza,px,time,cover;uniform sampler2D cloudMap;attribute float mag;attribute vec3 tint;varying vec3 vC;${COLTRE}
      void main(){
        vec3 dir=mat3(giro)*position;float h=max(dir.y,0.);
        // vicino all'orizzonte l'aria ne assorbe la luce
        float m=mag+.28*(1./(h+.025)-1.)*step(0.,dir.y),k=clamp((limite-m)*.9,0.,1.)*step(.02,dir.y);
        // stessa proiezione delle nuvole di sky.js: dove ce n'è una la stella non si vede
        vec2 plane=dir.xz*.1/sqrt(h*h+.004),base=cameraPosition.xz/18500.+vec2(-.00031,.00011)*time+vec2(.312,.466);
        float gap=cover<.42?mix(.3,0.,cover/.42):mix(0.,-.42,(cover-.42)/.58);
        if(sheet<.94)k*=1.-coltre(cloudMap,plane,cameraPosition.xz,time);
        k*=1.-smoothstep(.5,.6,texture2D(cloudMap,base+plane*1.07).r-gap);
        float l=pow(10.,-.4*(m-1.));vC=tint*forza*k*clamp(.34+.75*sqrt(l),0.,2.2)*(1.+.14*sin(time*7.+mag*917.+position.x*331.)*(1.-h));
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(dir*690.,1.)).xyww;gl_PointSize=k>0.?px*clamp(1.5+1.5*pow(l,.33),1.6,6.):0.;
        if(k<=0.)gl_Position=vec4(2.,2.,2.,1.);
      }`,fragmentShader:`varying vec3 vC;void main(){float r=2.*length(gl_PointCoord-.5);if(r>1.)discard;gl_FragColor=vec4(vC*(1.-r*r)*(1.-.5*r),1.);
        #include <colorspace_fragment>
      }`}));
    m.name='Stelle';m.frustumCulled=false;m.renderOrder=1001;sky.add(m);let last=0;
    return o=>{
      m.visible=o.stelle>.01;if(!m.visible)return;const t=ORA.now();if(Math.abs(t-last)>3e3){last=t;planets(turn(t));g.attributes.position.needsUpdate=g.attributes.mag.needsUpdate=true}
      const l=o.veri.luna;u.forza.value=o.stelle;u.limite.value=LIMITE-(l.el>0?1.1*l.luce:0)-3.5*(1-o.stelle);
      u.px.value=R.getPixelRatio()*Math.max(1,R.domElement.height/R.getPixelRatio()/900);
    };
  }
  // dove si trova una stella adesso, per le prove: nome del pianeta o numero nell'elenco, dalla più luminosa
  const where=(k,t)=>{planets(turn(t));const i=typeof k==='string'?n+names.indexOf(k):k,p=new THREE.Vector3().fromArray(pos,3*i).applyMatrix4(M);return{az:(Math.atan2(p.x,-p.z)/deg+360)%360,el:Math.asin(p.y)/deg,mag:mag[i]}};
  return{make,where,count:n};
})();
