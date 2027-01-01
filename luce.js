// Luce che rimbalza. Il sole che batte su prati, asfalto e muri rischiara ciò che ha intorno con il
// loro colore; nei vicoli arriva meno cielo. Si calcola una volta all'avvio, vista dall'alto, in
// un'immagine del comune: ai materiali resta una lettura sola per pixel.
const LUCE=(()=>{
  const CELL=3,xs=COMUNE_BOUND.map(a=>a[0]),zs=COMUNE_BOUND.map(a=>a[1]);
  const X0=Math.min(...xs)-60,Z0=Math.min(...zs)-60,W=Math.ceil((Math.max(...xs)+60-X0)/CELL),H=Math.ceil((Math.max(...zs)+60-Z0)/CELL);
  const FULL=1.5; // irradianza rappresentata dal bianco
  // Il sole dell'ora in cui si apre il gioco, mai sotto i 25 gradi; di notte quello di riferimento. Forza e colore li scala tinta
  const real=ORA.sunAt(ORA.now()),d0=real.el>0?ORA.toward({az:real.az,el:Math.max(25,real.el)}):ORA.REF.dir,sun=[d0.x,d0.y,d0.z],warm=[1,.694,.352],sky=[.64,.86,1.17],E=3.7*.6456;
  const lin=c=>{const q=new THREE.Color(c);return[q.r,q.g,q.b]},css=c=>`rgb(${c.map(v=>Math.round(Math.min(1,v)*255)).join()})`;
  const sheet=fill=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
    g.fillStyle=fill;g.fillRect(0,0,W,H);g.setTransform(1/CELL,0,0,1/CELL,-X0/CELL,-Z0/CELL);g.lineCap=g.lineJoin='round';return g};
  function bake(){
    // suolo: riflettanza; velo: rosso = sole che arriva, verde = cielo visibile; muri: luce resa dalle facciate
    const suolo=sheet(css([.16,.165,.1])),velo=sheet('#fff'),muri=sheet('#000');
    const trace=(g,p)=>{g.beginPath();p.forEach((a,i)=>i?g.lineTo(a[0],a[1]):g.moveTo(a[0],a[1]))};
    const poly=(g,p,c)=>{g.fillStyle=c;trace(g,p);g.closePath();g.fill()};
    const grey=css([.19,.18,.17]),red=css([.3,.15,.1]),lane=css([.13,.13,.14]),path=css([.3,.25,.17]),pave=css([.33,.31,.28]);
    for(const a of COMUNE_AREAS)if(a.k==5)poly(suolo,a.p,grey);
    for(const p of MAP.parking)poly(suolo,p,grey);
    for(const wide of[true,false])for(const r of [...MAP.roads,...COMUNE_ROADS]){if(wide&&(r.t>3||r.bare))continue;
      suolo.strokeStyle=wide?pave:r.t==6?red:r.t==7?path:lane;suolo.lineWidth=r.w+(wide?4.4:0);trace(suolo,r.p);suolo.stroke()}
    const blocks=[];
    for(const b of MAP.buildings)if(!b.canopy&&!b.station)blocks.push([b.p,b.h||7,b.tint||'#d9b98f']);
    for(const b of RECINTI.all)blocks.push([b.p,b.h,'#cfc4ae']);
    const FLAT=[...PAL.condo,...PAL.brick],of=(a,b)=>a[b.id%9973%a.length];
    for(const b of COMUNE_BUILDINGS){if(b.kind==5||inCore(...b.c))continue;
      blocks.push([b.p,b.m?b.m:b.kind==0||b.kind==1||b.kind==7?3.8+3.1*((b.fl||2)-1):b.kind==2?6.5:6,b.kind==0?of(PAL.villa,b):b.kind==1||b.kind==7?of(FLAT,b):b.kind==2?'#c9ccca':'#d9c39a'])}
    velo.globalCompositeOperation='multiply';muri.globalCompositeOperation='lighter';
    for(const t of treeSites){velo.fillStyle='rgb(120,215,255)';const r=2.2*t.scale;velo.beginPath();velo.arc(t.x+3.5*t.scale,t.z-2.2*t.scale,r,0,7);velo.fill()}
    for(const [p0,h,tint]of blocks){
      const p=area(p0)<0?p0.slice().reverse():p0,dx=-sun[0]/sun[1]*h,dz=-sun[2]/sun[1]*h,c=lin(tint);
      // ombra portata: la pianta trascinata lungo la direzione del sole, in un tracciato solo
      velo.fillStyle='rgb(14,255,255)';velo.beginPath();
      const add=q=>{if(area(q)<0)q.reverse();q.forEach((a,i)=>i?velo.lineTo(a[0],a[1]):velo.moveTo(a[0],a[1]));velo.closePath()};
      add(p.slice());add(p.map(a=>[a[0]+dx,a[1]+dz]));
      p.forEach((a,j)=>{const b=p[(j+1)%p.length];add([a,b,[b[0]+dx,b[1]+dz],[a[0]+dx,a[1]+dz]])});velo.fill();
      p.forEach((a,j)=>{const b=p[(j+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<2)return;
        const nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l,mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,strip=(g,d,from,to)=>{
          const G=g.createLinearGradient(mx,mz,mx+nx*d,mz+nz*d);G.addColorStop(0,from);G.addColorStop(1,to);g.fillStyle=G;
          g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(b[0]+nx*d,b[1]+nz*d);g.lineTo(a[0]+nx*d,a[1]+nz*d);g.fill()};
        const shut=Math.round(255*(1-.5*Math.min(1,l/8)));strip(velo,Math.min(18,h*1.3),`rgb(255,${shut},255)`,'#fff');
        const lit=nx*sun[0]+nz*sun[2];if(lit>.08)strip(muri,Math.min(14,h),css(c.map((v,i)=>v*3.7*lit*warm[i]*.45/FULL)),'#000')});
    }
    const S=suolo.getImageData(0,0,W,H).data,V=velo.getImageData(0,0,W,H).data,M=muri.getImageData(0,0,W,H).data;
    // dentro i palazzi non c'è suolo: peso zero, così il valore arriva da fuori
    const pieni=sheet('#fff');for(const [p]of blocks)poly(pieni,p,'#000');
    const K=pieni.getImageData(0,0,W,H).data,n=W*H,out=new Uint8Array(4*n),w=new Float32Array(n),ch=new Float32Array(n),tmp=new Float32Array(n);
    // media mobile su due direzioni: la luce resa da ogni metro si spande intorno
    const sums=new Float64Array(W),R1=2,blur=a=>{for(let pass=0;pass<2;pass++){
      for(let j=0;j<H;j++){let s=0;const o=j*W;for(let i=-R1;i<W;i++){if(i+R1<W)s+=a[o+i+R1];if(i-R1-1>=0)s-=a[o+i-R1-1];if(i>=0)tmp[o+i]=s}}
      // in verticale si procede per righe, una somma per colonna: stesso conto, ma la memoria si legge in fila
      sums.fill(0);for(let j=-R1;j<H;j++){const p=(j+R1)*W,m=(j-R1-1)*W,o=j*W;
        if(j+R1<H)for(let i=0;i<W;i++)sums[i]+=tmp[p+i];if(m>=0)for(let i=0;i<W;i++)sums[i]-=tmp[m+i];if(j>=0)for(let i=0;i<W;i++)a[o+i]=sums[i]/25}}};
    for(let i=0;i<n;i++)w[i]=K[4*i]/255+.002;
    const w0=w.slice();blur(w);
    for(let c=0;c<4;c++){
      for(let i=0;i<n;i++){const k=4*i,on=V[k]/255,open=V[k+1]/255;
        ch[i]=w0[i]*(c==3?open:S[k+c]/255*(E*warm[c]*on+sky[c]*open)/FULL+M[k+c]/255*(.4+.6*on))}
      blur(ch);for(let i=0;i<n;i++)out[4*i+c]=Math.min(255,ch[i]/Math.max(w[i],1e-4)*255+.5);
    }
    return out;
  }
  const t0=performance.now(),map=new THREE.DataTexture(bake(),W,H);
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
  const amount=new THREE.Vector2(1,0);
  // Gli stessi oggetti per tutti i materiali: three.js di norma copia i valori per ciascuno
  // Lampioni: un'altra immagine, solo intensità, dove ognuno lascia il suo cerchio di luce quando il suo riquadro si costruisce
  const lampi=new Uint8Array(W*H),lampMap=new THREE.DataTexture(lampi,W,H,THREE.RedFormat);let sporca=false,quando=0;
  lampMap.magFilter=lampMap.minFilter=THREE.LinearFilter;lampMap.generateMipmaps=false;lampMap.unpackAlignment=1;lampMap.needsUpdate=true;
  const stampa=([x,y,z])=>{const r=Math.min(32,y*4.6),i0=Math.floor((x-r-X0)/CELL),j0=Math.floor((z-r-Z0)/CELL),n=Math.ceil(2*r/CELL)+1;
    for(let j=Math.max(0,j0);j<Math.min(H,j0+n);j++)for(let i=Math.max(0,i0);i<Math.min(W,i0+n);i++){
      const d2=(X0+(i+.5)*CELL-x)**2+(Z0+(j+.5)*CELL-z)**2,q=1+d2/y/y,k=Math.max(0,1-Math.sqrt(d2)/r)**.5/q**1.15; // più disteso del vero cono, come le ottiche stradali
      lampi[j*W+i]=Math.min(255,lampi[j*W+i]+k*170)}sporca=true};
  for(const l of ORA.lamps.values())stampa(l);ORA.stampa=stampa;
  const stampaOra=()=>{if(sporca&&lampioni.x>.02&&performance.now()-quando>700){sporca=false;quando=performance.now();lampMap.needsUpdate=true}};
  const tinta=new THREE.Vector3(1,1,1),lampioni=new THREE.Vector3(),fari=Array.from({length:4},()=>new THREE.Vector4());
  map.clone=()=>map;lampMap.clone=()=>lampMap;amount.clone=()=>amount;tinta.clone=()=>tinta;lampioni.clone=()=>lampioni;for(const f of fari)f.clone=()=>f;
  for(const k of['lambert','phong','standard','physical'])Object.assign(THREE.ShaderLib[k].uniforms,{luceMap:{value:map},luceOn:{value:amount},lampMap:{value:lampMap},luceTinta:{value:tinta},luceLampi:{value:lampioni},fari:{value:fari}});
  const f=v=>v.toFixed(6),C=THREE.ShaderChunk,HEMI='irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
  if(!C.lights_fragment_begin.includes(HEMI))throw new Error('luce: shader diverso dal previsto');
  // Auto, persone, erba e alberi sono piccoli e fitti: basta una lettura per vertice. Muri e strade, una per pixel.
  const FINE='defined(USE_INSTANCING)||defined(USE_SKINNING)||defined(LUCE_VERTICI)',UV=p=>`(${p}.xz-vec2(${f(X0)},${f(Z0)}))*vec2(${f(1/CELL/W)},${f(1/CELL/H)})`;
  C.shadowmap_pars_vertex+=`\n#if ${FINE}\nuniform sampler2D luceMap,lampMap;uniform vec2 luceOn;uniform vec3 luceLampi;varying vec4 vLuce;varying float vLampo;\n#endif\n`;
  C.shadowmap_vertex+=`\n#if ${FINE}\nvLampo=0.;if(luceLampi.x>0.){vec3 lp=cameraPosition+mvPosition.xyz*mat3(viewMatrix);vLampo=texture2D(lampMap,${UV('lp')}).r*(1.-smoothstep(4.5,9.,lp.y));}if(luceOn.x>0.){vec3 lp=cameraPosition+mvPosition.xyz*mat3(viewMatrix);vLuce=texture2D(luceMap,${UV('lp')});vLuce.a=mix(vLuce.a,1.,clamp(lp.y*.06,0.,1.));}else vLuce=vec4(0.);\n#endif\n`;
  C.lights_pars_begin+=`
uniform vec2 luceOn;uniform vec3 luceTinta,luceLampi;uniform vec4 fari[4];
#if ${FINE}
varying vec4 vLuce;varying float vLampo;
#else
uniform sampler2D luceMap,lampMap;
#endif
// Fari: due coni bassi davanti all'auto, senza ombre
float luceFari(vec3 p,vec3 n){float s=0.;for(int i=0;i<4;i++){vec4 f=fari[i];if(dot(f.zw,f.zw)<.5)continue;
  vec2 r=p.xz-f.xy;float a=dot(r,f.zw)-1.9,b=abs(r.x*f.w-r.y*f.z);if(a<0.||a>45.)continue;
  s+=smoothstep(0.,4.,a)*exp(-a*.075)*(1.-smoothstep(.12*a+.7,.42*a+1.5,b))*(1.-smoothstep(.5+.02*a,1.3+.05*a,p.y))*max(0.,.12+dot(n,vec3(-f.z,.45,-f.w)));}return s;}
`;
  // L'ombra del sole costa molte letture: si chiede solo dove il sole c'è e la superficie lo guarda. Altrove il risultato era già zero
  const OMBRA='( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap';
  if(!C.lights_fragment_begin.includes(OMBRA))throw new Error('luce: ombre diverse dal previsto');
  C.lights_fragment_begin=C.lights_fragment_begin.replace(OMBRA,'( directLight.visible && receiveShadow && directLight.color.g > 0. && dot( geometryNormal, directLight.direction ) > 0. ) ? getShadow( directionalShadowMap');
  C.lights_fragment_begin=C.lights_fragment_begin.replace(HEMI,`
      if(luceLampi.x>0.||luceOn.y>0.){
        vec3 lw=(vec4(geometryNormal,0.)*viewMatrix).xyz,lq=cameraPosition-vViewPosition*mat3(viewMatrix);
        #if ${FINE}
          float lampo=vLampo;
        #else
          float lampo=texture2D(lampMap,${UV('lq')}).r*(1.-smoothstep(4.5,9.,lq.y));
        #endif
        irradiance+=luceLampi*(lampo*(.42+.58*lw.y*step(0.,lw.y)));
        if(luceOn.y>0.)irradiance+=vec3(1.,.95,.86)*(luceOn.y*luceFari(lq,lw));
      }
      if(luceOn.x>0.){
        float up=.5+.5*dot(geometryNormal,viewMatrix[1].xyz);
        #if ${FINE}
          vec4 lb=vLuce;
        #else
          vec3 lp=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec4 lb=texture2D(luceMap,${UV('lp')});lb.a=mix(lb.a,1.,clamp(lp.y*.06,0.,1.));
        #endif
        irradiance+=hemisphereLights[i].skyColor*(up*(.36+.64*lb.a))+luceTinta*lb.rgb*(${f(FULL*1.25)}*(1.65-up-.65*lb.a));
      }else ${HEMI}`);
  return{map,amount,tinta,lampioni,fari,stampaOra,size:[W,H],ms:performance.now()-t0,at:(x,z)=>{const i=4*(Math.floor((z-Z0)/CELL)*W+Math.floor((x-X0)/CELL));return[...map.image.data.slice(i,i+4)]}};
})();
