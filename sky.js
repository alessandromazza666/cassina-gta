// Cielo: colori, copertura, sole e luna arrivano da ora.js. Un solo materiale e una trama periodica generata all'avvio.
function cloudTexture(sun){
  // Rumore indipendente dal seme che distribuisce auto e passanti in paese.
  const size=512, pixels=new Uint8Array(size*size*4);
  let seed=437;
  const levels=[];
  for(let n=4;n<=256;n*=2){
    const grid=Float32Array.from({length:n*n},()=>((seed=seed*16807%2147483647)/2147483647));
    const level=new Float32Array(size*size);
    const scale=n/size,mask=n-1;
    for(let y=0;y<size;y++){
      const row=Math.floor(y*scale),a=row*n,b=((row+1)&mask)*n;
      const v=y*scale-row,fy=v*v*(3-2*v);
      for(let x=0;x<size;x++){
        const i=Math.floor(x*scale),j=(i+1)&mask;
        const u=x*scale-i,fx=u*u*(3-2*u);
        const top=grid[a+i]+(grid[a+j]-grid[a+i])*fx;
        const bottom=grid[b+i]+(grid[b+j]-grid[b+i])*fx;
        level[y*size+x]=top+(bottom-top)*fy;
      }
    }
    levels.push(level);
  }
  const [a,b,c,d,e,f,g]=levels;
  for(let i=0;i<size*size;i++){
    pixels[4*i]=255*(.26*a[i]+.32*b[i]+.21*c[i]+.11*d[i]+.06*e[i]+.03*f[i]+.01*g[i]);
    pixels[4*i+1]=255*(.45*d[i]+.3*e[i]+.16*f[i]+.09*g[i]);
    pixels[4*i+2]=255*(.5*e[i]+.3*f[i]+.2*g[i]);
  }

  // Calcoliamo una volta, per il sole dell'avvio, la copertura verso la luce e la
  // conserviamo nel quarto canale, insieme alla densità e ai due dettagli.
  const mask=size-1;
  for(const [distance,weight] of [[5,.4],[12,.6]]){
    const dx=Math.round(distance*sun.x/sun.y),dy=Math.round(distance*sun.z/sun.y);
    for(let y=0;y<size;y++){
      const row=((y+dy)&mask)*size;
      for(let x=0;x<size;x++)
        pixels[4*(y*size+x)+3]+=weight*pixels[4*(row+((x+dx)&mask))];
    }
  }
  const noise=new THREE.DataTexture(pixels,size,size);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=THREE.LinearFilter;
  noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;
  noise.needsUpdate=true;
  return noise;
}

// Nuvole medie: una coltre più o meno chiusa. La usa anche stelle.js, perché una stella dietro non si deve vedere.
const COLTRE=`
  uniform float sheet;
  float coltre(sampler2D map,vec2 plane,vec2 at,float time){
    vec2 p=plane*1.55+at/30000.+vec2(-.00022,.00008)*time+vec2(.71,.13);
    vec3 n=texture2D(map,p).rgb;
    return smoothstep(sheet-.05,sheet+.05,n.r+.22*(n.g-.5)+.1*(n.b-.5));
  }`;
function makeSky(sun,fog){
  const time={value:0},s0=ORA.sunAt(ORA.now()),start=s0.el>0?ORA.toward({az:s0.az,el:Math.max(24,s0.el)}):sun;
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,dithering:true,
    uniforms:{cloudMap:{value:cloudTexture(start)},lightDir:{value:sun.clone().normalize()},horizon:{value:fog.color},time,
      moonDir:{value:new THREE.Vector3(0,-1,0)},airTint:{value:new THREE.Color(1,1,1)},cloudLit:{value:new THREE.Color(1,1,1)},cloudDark:{value:new THREE.Color(1,1,1)},
      glow:{value:1},cover:{value:.42},veils:{value:.25},veilDrop:{value:0},sheet:{value:.95},grey:{value:0},haze:{value:0},moon:{value:0},dusk:{value:0}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
      }
    `,
    fragmentShader:`
      #include <common>
      #include <dithering_pars_fragment>
      varying vec3 ray;
      uniform sampler2D cloudMap;
      uniform vec3 lightDir, horizon, moonDir, airTint, cloudLit, cloudDark;
      uniform float glow, cover, veils, veilDrop, grey, haze, moon, dusk;
      uniform float time;
      ${COLTRE}

      // Integrazione dalla base alla cima dei cumuli. La piccola variazione
      // tra pixel adiacenti evita di vedere gli strati come bande parallele.
      vec4 cumulus(vec2 plane,vec2 origin,float h,float facing){
        vec3 shadow=vec3(.29,.355,.49)*cloudDark;
        // .42 è la copertura del disegno originale: sotto si aprono, sopra si chiudono
        float gap=cover<.42?mix(.3,0.,cover/.42):mix(0.,-.42,(cover-.42)/.58);
        vec3 bright=vec3(1.05,.966,.846)+vec3(.36,.245,.115)*pow(facing,8.)*glow;bright*=cloudLit;
        vec4 cloud=vec4(0.);
        vec2 face=plane*1.075+origin;
        vec2 rough=texture2D(cloudMap,face*1.9).gb-.5;
        vec2 fine=texture2D(cloudMap,face*8.6+rough*.05).gb-.5;
        float shape=dot(rough,vec2(.103,.061))+dot(fine,vec2(.075,.035));
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        const int steps=10;
        for(int i=0;i<steps;i++){
          float t=(float(i)+.25+.5*jitter)/float(steps);
          vec2 uv=origin+plane*(1.+.157*t)+.014*rough+.004*fine;
          vec4 n=texture2D(cloudMap,uv);
          float d=n.r+dot(n.gb-.5,vec2(.092,.034))+shape;
          float edge=.53+.19*t*t+gap;
          float alpha=smoothstep(edge-.023,edge+.08,d)*(.585-.21*h);
          float cover=mix(n.a,n.r,t);
          float lit=1.-smoothstep(.498,.69,cover-.12*t+shape*.14);
          lit=clamp(-.13+.81*lit+.44*t+.19*(1.-alpha)+.28*rough.x+.105*fine.x,0.,1.);
          vec3 color=mix(shadow,bright,lit);
          cloud+=(1.-cloud.a)*alpha*vec4(color,1.);
        }
        return cloud;
      }

      void main(){
        vec3 dir=normalize(ray);
        float h=max(dir.y,0.);
        // nella nebbia fitta il cielo è solo il suo chiarore: niente conto delle nuvole
        if(haze>=1.)gl_FragColor=vec4(horizon*(1.+.1*h),1.);else{
        float facing=max(dot(dir,lightDir),0.);
        // Foschia calda in basso e aria più limpida allo zenit.
        vec3 air=mix(vec3(.47,.79,1.04),vec3(.026,.13,.365),1.-exp(-3.25*h))*airTint;
        air+=vec3(.155,.103,.057)*pow(facing,5.)*glow;
        air+=vec3(.62,.2,.045)*dusk*exp(-5.5*h)*pow(facing,2.5); // rosso basso attorno al sole che nasce o tramonta
        vec3 color=mix(horizon,air,1.-exp(-10.*h));
        if(h>.012){
          float fade=smoothstep(.012,.19,h);
          float angle=length(dir-lightDir);
          vec3 sunlight=vec3(1.,.78,.44);
          if(moon>0.){ // disco con la parte illuminata rivolta verso il sole vero
            vec3 o=(dir-moonDir)/.0125;float r=length(o);
            if(r<1.){vec3 n=o-moonDir*sqrt(1.-r*r);float lit=smoothstep(-.04,.16,dot(n,lightDir));
              float mare=texture2D(cloudMap,o.xy*.09+.3).g;color=mix(color,vec3(.93,.92,.86)*(.62+.6*mare),lit*moon*smoothstep(1.,.9,r));}
            color+=vec3(.05,.058,.075)*moon*exp(-9.*length(dir-moonDir))*max(0.,.5-.5*dot(moonDir,lightDir));
          }
          color+=sunlight*glow*(1.-grey)*fade*(.13*exp(-3.*angle)+.41*exp(-12.*angle)+.82*exp(-50.*angle));
          color+=vec3(1.7,1.58,1.42)*(1.-grey)*(1.-smoothstep(.011,.013,angle));

          // Proiezione in coordinate del mondo, con due strati a quote diverse.
          vec2 plane=dir.xz*.1/sqrt(h*h+.004);
          vec2 wind=vec2(-.00031,.00011)*time;
          vec2 base=cameraPosition.xz/18500.+wind+vec2(.312,.466);
          vec2 high=plane+wind*.53+cameraPosition.xz/61000.;
          high.y=high.y*2.85+.22*high.x+texture2D(cloudMap,high*.5).g*.038;
          vec3 wisp=texture2D(cloudMap,high).rgb;
          float mist=smoothstep(.5-veilDrop,.8-veilDrop,wisp.r+.22*(wisp.g-.5)+.1*(wisp.b-.5));
          color=mix(color,vec3(1.,.955,.86)*cloudLit,mist*veils*fade);
          if(sheet<.94){
            float a=coltre(cloudMap,plane,cameraPosition.xz,time),n=texture2D(cloudMap,plane*.9+.37).r-.5;
            vec3 tone=mix(horizon,vec3(1.,.97,.93)*cloudLit,.35)*(.95+.45*n)+sunlight*glow*.22*exp(-5.*angle)*(1.-grey);
            color=mix(color,tone,a*.92*fade);
          }
          vec4 cloud=cumulus(plane,base,h,facing);
          color=mix(color,color*(1.-cloud.a)+cloud.rgb,fade*.95);
        }
        // coperto: un soffitto grigio con appena un disegno; nebbia: del cielo resta solo un chiarore
        if(grey>0.)color=mix(color,horizon*(.93+.3*(texture2D(cloudMap,dir.xz*.05/sqrt(h*h+.02)+time*.0003).r-.5)),grey*.86);
        color=mix(color,horizon*(1.+.1*h),haze*(1.-.45*smoothstep(.15,.9,h)*(1.-haze)));
        gl_FragColor=vec4(color,1.);}
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }
    `
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(700,24,16),material);
  dome.renderOrder=1000; // il test di profondità esclude le parti nascoste dagli edifici
  const w=material.uniforms;
  dome.set=o=>{
    const s=o.veri.sole,k=o.fisso; // k: luce fissa
    ORA.toward(s,w.lightDir.value).lerp(ORA.REF.dir,k).normalize();ORA.toward(o.veri.luna,w.moonDir.value);
    w.airTint.value.copy(o.aria);w.cloudLit.value.copy(o.nube);w.cloudDark.value.copy(o.scura);w.glow.value=o.alone;w.cover.value=o.coperto;w.veils.value=o.velo;w.veilDrop.value=o.veloGiu;w.sheet.value=ORA.table(ORA.STRATI,o.medie);
    w.grey.value=o.grigio;w.haze.value=o.foschia;starry(o);w.moon.value=o.luna*(1-o.grigio)*(1-.5*o.medie);w.dusk.value=(1-k)*Math.max(0,1-Math.abs(s.el+1)/9);
  };
  const starry=STELLE.make(dome); // le stelle vere stanno in stelle.js
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  dome.update=(cam,dt)=>{
    dome.position.copy(cam.position);
    if(!calm.matches)time.value+=dt;
  };
  return dome;
}
