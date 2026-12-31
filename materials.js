// Materiali fotografici (Poly Haven, CC0) sopra i colori del gioco.
// Ogni immagine in textures/ è una variazione di tono: il grigio medio lascia il colore com'è.
// Nei file *-n.jpg il rosso è la radice del tono, verde e blu il rilievo: una lettura per tutto.
// Finché un'immagine non è arrivata, o se manca, il gioco resta con i colori pieni.
(()=>{
  const blank=new THREE.DataTexture(new Uint8Array([186,186,186,255]),1,1);
  blank.colorSpace=THREE.SRGBColorSpace;blank.needsUpdate=true;
  const small=matchMedia('(pointer:coarse)').matches;
  const photo={},loader=new THREE.TextureLoader();
  const flat=new THREE.DataTexture(new Uint8Array([180,128,128,255]),1,1);flat.needsUpdate=true;
  for(const name of['asphalt','soil','paving','plaster','brick','roof']){
    const relief=name!=='soil',u=photo[name]={value:relief?flat:blank};
    loader.load('textures/'+name+(relief?'-n':'')+'.jpg',t=>{if(!relief)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=small?2:4;u.value=t});
  }
  // Rumore procedurale, calcolato una volta: rosso macchie larghe, verde medie, blu aloni, alfa grana.
  // Letto in metri del mondo su misure diverse dalle foto, così due tratti di muro o di strada non sono mai uguali.
  const noise={value:(()=>{
    const N=256,out=new Uint8Array(4*N*N);let seed=20261231;const rand=()=>(seed=seed*16807%2147483647)/2147483647;
    const layer=n=>{const g=Float32Array.from({length:n*n},rand),k=N/n;return(x,y)=>{
      const u=x/k,v=y/k,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b),at=(p,q)=>g[(q%n)*n+p%n];
      return(at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t}};
    const sum=(...ns)=>{const l=ns.map(layer);return(x,y)=>l.reduce((s,f,i)=>s+f(x,y)*.55**i,0)};
    const large=sum(4,8,16,32,64),mid=sum(16,32,64,128),dust=sum(64,128,256);
    // aloni: distanza dal centro più vicino, su una griglia con centri spostati e bordi mossi
    const C=9,pts=Array.from({length:C*C},()=>[rand(),rand(),.35+rand()*.65]),warp=sum(12,24,48);
    const spots=(x,y)=>{const u=x/N*C+(warp(x,y)-.9)*.9,v=y/N*C+(warp(y,x)-.9)*.9,i=Math.floor(u),j=Math.floor(v);let m=0;
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const p=pts[((j+b+C)%C)*C+(i+a+C)%C],d=Math.hypot(i+a+p[0]-u,j+b+p[1]-v);m=Math.max(m,1-d/p[2])}return m};
    [large,mid,spots,dust].forEach((f,c)=>{const v=new Float32Array(N*N);let s=0,q=0;
      for(let y=0;y<N;y++)for(let x=0;x<N;x++)s+=v[y*N+x]=f(x,y);s/=N*N;for(const a of v)q+=(a-s)**2;const k=.18/Math.sqrt(q/N/N);
      for(let i=0;i<N*N;i++)out[4*i+c]=Math.max(0,Math.min(255,(.5+(v[i]-s)*k)*255))});
    const t=new THREE.DataTexture(out,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})()};
  // Un secondo campione molto più largo rompe la ripetizione; su telefono si risparmia
  const grain=ORA.glsl+`
    varying vec3 dPos;varying vec3 dNor;
    vec2 facing(){
      if(abs(dNor.y)>.7)return dPos.xz;
      vec2 n=normalize(dNor.xz+vec2(1e-5));return vec2(dot(dPos.xz,vec2(n.y,-n.x)),dPos.y);
    }
    uniform sampler2D noise;vec3 bumped=vec3(0.);
    // tono e rilievo insieme; il rilievo sposta la normale che riceve la luce
    vec3 carve(sampler2D t,vec2 p,float size,float depth){
      vec3 s=texture2D(t,p/size).rgb;vec2 b=(s.gb-.502)*2.*depth;
      vec3 T=abs(dNor.y)>.95?vec3(1.,0.,0.):normalize(vec3(dNor.z+1e-5,0.,-dNor.x));
      bumped=T*b.x+(abs(dNor.y)>.95?vec3(0.,0.,1.):cross(dNor,T))*b.y;
      return vec3(s.r*s.r*2.);
    }
    vec3 grain(sampler2D t,vec2 p,float size,float wide){
      return texture2D(t,p/size).rgb*2.${small?'':'*mix(1.,texture2D(t,p.yx*.137/size+.31).g*2.,wide)'};
    }`;
  // Alla base dei muri arriva meno luce e resta lo sporco degli schizzi
  const ROOTED=new Set(['mattoni','intonaco','cemento']);
  const SOIL='if(abs(dNor.y)<.5)diffuseColor.rgb*=1.-.42*exp(-max(dPos.y,0.)*3.2)-.14*exp(-max(dPos.y,0.)*.55);';
  function patch(m,key,uniforms,head,body){
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms,{noise},ORA.u);
      s.vertexShader='varying vec3 dPos;varying vec3 dNor;varying float dKind;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ndPos=position;dNor=normal;dKind=uv.x;');
      s.fragmentShader=s.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float dKind;\n'+head+grain)
        .replace('#include <color_fragment>','#include <color_fragment>\n{'+body+(ROOTED.has(key)?SOIL:'')+'}')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*bumped);');
    };
    m.customProgramCacheKey=()=>'materiali-'+key;m.needsUpdate=true;
  }

  // Suolo: flat() scrive nella coordinata u il tipo di superficie
  patch(mats.ground,'suolo',{asphalt:photo.asphalt,soil:photo.soil,paving:photo.paving,...FOTO.uniforms},
    'uniform sampler2D asphalt,soil,paving;'+FOTO.glsl,`
    vec3 d;vec4 n=texture2D(noise,dPos.xz/61.);
    // la foto dà il colore, le immagini da vicino la grana: erba dove è verde, asfalto dove è grigia
    vec4 alto=dKind>.5&&(dKind<1.5||dKind>2.5)?dallAlto(dPos.xz+(n.ga-.5)*.5):vec4(0.);
    if(dKind>1.5&&dKind<2.5)d=carve(paving,dPos.xz,1.8,1.)*(.86+.28*n.g);
    else if(dKind>.5&&dKind<1.5){ // terreno: erba a chiazze, più verde o più secca
      d=grain(soil,dPos.xz,2.6,.75);float patchy=smoothstep(.3,.72,n.r*.6+n.g*.4);
      d*=mix(vec3(.62,.86,.47),vec3(.9,.92,.72),patchy);d=mix(d,d.ggg*vec3(1.,.86,.66),.6*smoothstep(.72,.9,n.b)*n.a*2.);}
    else{
      d=carve(asphalt,dPos.xz,3.6,1.);
      // Strada vissuta: chiazze, rappezzi, crepe e macchie d'olio dallo stesso campione sfocato.
      // La vernice bianca si consuma e lascia vedere l'asfalto.
      vec2 q=dPos.xz;float tone=dot(diffuseColor.rgb,vec3(.33)),dark=1.-smoothstep(.12,.3,tone),paint=smoothstep(.55,.75,tone);
      float wide=.5+(n.r-.5)*.2,mid=texture2D(asphalt,q.yx/19.+wide*.4,4.5).r;mid*=mid;float fine=d.g*.5;
      float age=clamp((wide-.5)*7.+(mid-.5)*4.,-1.,1.);
      d*=mix(vec3(1.),vec3(1.1,1.05,.95)*(1.+.24*age),dark);
      float vein=abs(mid-.49+(fine-.5)*.035),crack=(1.-smoothstep(.0012,.0045+fwidth(mid),vein))*smoothstep(.15,.6,age);
      d*=1.-.34*dark*crack;
      vec2 cell=floor(q/vec2(9.,7.)),at=fract(q/vec2(9.,7.));float pick=fract(sin(dot(cell,vec2(12.99,78.23)))*4375.85);
      vec2 rim=smoothstep(vec2(.0),vec2(.012),at-vec2(.2,.3))*smoothstep(vec2(.0),vec2(.012),vec2(.2+.5*pick*4.-.0,.62)-at);
      if(pick<.12)d*=1.-dark*.26*rim.x*rim.y;
      float worn=smoothstep(.52,.72,fine+(mid-.5)*2.6);
      d=mix(d,vec3(.2,.2,.21)/max(tone,.1)*fine*1.6,paint*worn*.75);
    }
    if(alto.a>0.){
      vec3 a=texture2D(asphalt,dPos.xz/3.6).rgb,s=texture2D(soil,dPos.xz/2.6).rgb;
      vec3 vera=alto.rgb*mix(vec3(a.r*a.r*1.45),mix(vec3(1.),s*2.,.8),verde(alto.rgb));
      diffuseColor.rgb=mix(diffuseColor.rgb*d,vera,alto.a);d=vec3(1.);
    }
    diffuseColor.rgb*=d;
    if(oBagnato>0.){ // strada bagnata: più scura, con il cielo nelle pozze guardandola di taglio
      float duro=dKind>.5&&dKind<1.5?.25:1.,pozza=smoothstep(.5,.72,n.g)*duro,g=1.-clamp(normalize(cameraPosition-dPos).y,0.,1.);
      diffuseColor.rgb*=1.-oBagnato*(.38+.2*pozza)*max(duro,.5);
      totalEmissiveRadiance+=oBasso*oBagnato*duro*(.3+.7*pozza)*(.02+.6*pow(g,5.));}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88),oManto*step(.6,dNor.y)*smoothstep(.62,.38,n.g-oManto*.35+.1));`);
  patch(mats.walk,'marciapiede',{asphalt:photo.asphalt},'uniform sampler2D asphalt;',
    `vec4 n=texture2D(noise,dPos.xz/23.);
     diffuseColor.rgb*=carve(asphalt,dPos.xz,2.7,.9)*mix(vec3(.76,.77,.8),vec3(1.18,1.16,1.11),n.r)*(1.-.2*smoothstep(.62,.85,n.b)*n.g*2.)*(1.-.35*oBagnato);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88),oManto*step(.6,dNor.y)*smoothstep(.62,.38,n.g-oManto*.35+.1));`);
  for(const k of['solid','curb'])patch(mats[k],'cemento',{plaster:photo.plaster},'uniform sampler2D plaster;',
    `vec4 n=texture2D(noise,facing()/19.+dPos.y*.013);
     diffuseColor.rgb*=carve(plaster,facing(),3.1,.6)*mix(vec3(.88,.89,.9),vec3(1.1,1.09,1.07),n.g);`);
  // Tetti piani: guaina, ghiaia, lamiere e pannelli sono quelli della foto
  patch(mats.tetto,'tetto',{plaster:photo.plaster,...FOTO.uniforms},'uniform sampler2D plaster;'+FOTO.glsl,
    `vec4 n=texture2D(noise,dPos.xz/19.),alto=dallAlto(dPos.xz);vec3 d=carve(plaster,dPos.xz,3.1,.6);
     diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(.88,.89,.9),vec3(1.1,1.09,1.07),n.g),alto.rgb,alto.a)*d;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88),oManto*step(.6,dNor.y)*smoothstep(.62,.38,n.g-oManto*.35+.1));`);
  patch(mats.roof,'coppi',{roof:photo.roof,...FOTO.uniforms},'uniform sampler2D roof;'+FOTO.glsl,
    `vec4 n=texture2D(noise,dPos.xz/29.+dPos.y*.07);
     // coppi più chiari e più cotti, colature scure e licheni a chiazze
     vec3 d=carve(roof,vMapUv*2.,2.5,.9);d*=d.g>1.?1.:d.g*.4+.6;d*=mix(vec3(.5,.62,.74),vec3(1.05,1.16,1.18),clamp(n.r+(n.a-.5)*.9,0.,1.));
     d=mix(d,d.ggg*vec3(.62,1.25,1.5),.75*smoothstep(.55,.85,n.g)*smoothstep(.4,.7,n.a+n.r-.5));
     diffuseColor.rgb*=d*(1.-.3*smoothstep(.7,.9,n.b));
     // colore vero dalla foto; il rilievo dei coppi resta pieno dove il tetto è rosso, leggero su lamiere e pannelli
     vec4 alto=dallAlto(dPos.xz);float cotto=smoothstep(.02,.12,alto.r-alto.b);float t=texture2D(roof,vMapUv*2./2.5).r;t*=t*2.;
     diffuseColor.rgb=mix(diffuseColor.rgb,alto.rgb*mix(1.,t,.25+.6*cotto),alto.a);bumped*=mix(1.,.3+.7*cotto,alto.a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88),oManto*step(.3,dNor.y)*smoothstep(.62,.38,n.g-oManto*.35+.1));`);

  // Finestre incassate. Il raggio entra nel muro fino al vetro: se prima incontra lo stipite si vede
  // quello, altrimenti si legge l'infisso spostato. Poi l'ombra del bordo e il riflesso del cielo.
  const REVEAL=`
    vec3 wNor=normalize(dNor+vec3(1e-5,0.,0.));float hole=1.-smoothstep(.62,.88,texture2D(map,vMapUv).a),pane=0.;
    if(hole>.5&&abs(wNor.y)<.3){
      vec3 V=cameraPosition-dPos;float far=length(V);V/=far;
      vec2 T=vec2(wNor.z,-wNor.x);vec2 m=vec2(dot(dPos.xz,T),dPos.y),mx=dFdx(m),my=dFdy(m),ux=dFdx(vMapUv),uy=dFdy(vMapUv);
      vec2 perM=vec2(abs(mx.x)>abs(my.x)?ux.x/mx.x:uy.x/my.x,abs(mx.y)>abs(my.y)?ux.y/mx.y:uy.y/my.y);
      float deep=.16*(1.-smoothstep(45.,80.,far)),nv=max(dot(V,wNor),.12);
      vec2 at=vMapUv-perM*vec2(dot(V.xz,T),V.y)/nv*deep;
      vec4 back=textureGrad(map,at,ux,uy);
      if(back.a>.75){diffuseColor.rgb=vec3(.5,.47,.42)*(.55+.45*step(0.,vMapUv.y-at.y));hole=2.;}
      else{
        diffuseColor.rgb=back.rgb;
        vec3 S=oSole;float ns=dot(S,wNor);
        if(ns>.05&&oForza>.1)diffuseColor.rgb*=1.-.55*smoothstep(.6,.88,textureGrad(map,at+perM*vec2(dot(S.xz,T),S.y)/ns*deep,ux,uy).a);
        else diffuseColor.rgb*=.8;
        pane=smoothstep(.01,.06,back.b-back.r);
        if(pane>.0){
          vec2 id=floor(vMapUv)+vec2(step(.5,fract(vMapUv.x))*.37,floor(wNor.x*8.+.5));
          float h=fract(sin(dot(id,vec2(12.99,78.23)))*4375.85),h2=fract(h*57.3);
          vec3 r=reflect(-V,normalize(wNor+vec3(h-.5,(h2-.5)*.6,.5-h2)*.035));
          float az=atan(r.x,r.z)*3.4,block=floor(az),skyline=.1+.2*fract(sin(block*91.7)*437.5)*step(.12,fract(az));
          vec3 sky=mix(vec3(.66,.74,.84),vec3(.1,.27,.62),smoothstep(0.,.7,r.y));
          sky=mix(sky,vec3(.6,.64,.69),smoothstep(.45,1.,oNubi));sky=mix(sky,vec3(.95,.92,.88),(1.-smoothstep(.6,1.,oNubi))*.7*smoothstep(.25,.7,sin(az*2.3+r.y*9.)*sin(r.y*17.-az)));
          sky=sky*oGiorno+vec3(1.,.72,.4)*pow(max(dot(r,S),0.),40.)*1.6*oForza;
          vec3 seen=mix(vec3(.2,.165,.13)*(.6+.8*fract(block*.37))*oGiorno,sky,smoothstep(skyline-.006,skyline+.006,r.y));
          float fold=.75+.25*sin((m.x+h)*38.+sin(m.y*2.)*.6);
          vec3 inside=h<.42?vec3(.34,.32,.28)*fold:vec3(.028,.03,.034)*(1.+h2);
          float F=.17+.83*pow(1.-nv,4.);
          diffuseColor.rgb=mix(diffuseColor.rgb,inside*(1.-F),pane);
          // quante stanze e vetrine hanno la luce accesa lo dice l'ora (ora.js)
          float lit=oStanze.z*step(m.y<3.6?oStanze.x:oStanze.y,h2)*(.55+.45*smoothstep(.0,3.,mod(m.y,3.1)));
          totalEmissiveRadiance+=(seen*F+vec3(.3,.2,.1)*lit*(h<.42?.9:.5)*fold)*pane;
        }
      }
    }`;
  // Colature di pioggia: strisce verticali, da un campione stirato
  const STREAKS='float run=texture2D(TEX,vec2(facing().x/1.9,facing().y/23.)).r;run*=run*2.;diffuseColor.rgb*=mix(1.,clamp(run,.55,1.15),.45*(1.-min(hole,1.)));';

  const AGED=`
        // l'intonaco invecchia a zone: toni diversi, aloni d'umidità dal basso, rappezzi appena più chiari
        vec4 n=texture2D(noise,facing()/27.+dNor.xz*.37);float bare=(1.-min(hole,1.));
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.76,.78,.82),vec3(1.17,1.13,1.06),n.r)*(1.-.3*smoothstep(.0,.5,n.g*2.6-max(dPos.y,0.)*.9-.4)),bare);`;

  // Muri: l'intonaco evita i vetri, i mattoni coprono solo il colore di fondo della facciata
  const BRICKS=[...PAL.brick,'#b2553a'];
  for(const k in mats){
    const [,style,color]=k.match(/^(\w+)(#\w{6})$/)||[];
    const curvy=k==='curvyLong'||k==='curvyEnd'||k.startsWith('casa');
    if(!curvy&&(!style||style==='glass'))continue;
    if(style==='brick'||style==='muni'||style==='door'&&BRICKS.includes(color))
      patch(mats[k],'mattoni',{brick:photo.brick,base:{value:new THREE.Color(color)}},'uniform sampler2D brick;uniform vec3 base;',REVEAL+'float wall=(1.-smoothstep(.05,.16,distance(diffuseColor.rgb,base)))*step(hole,.5);'+STREAKS.replace('TEX','brick').replace('.45*','.2*')+AGED+`
        diffuseColor.rgb*=mix(vec3(1.),carve(brick,facing(),2.6,1.2)*mix(vec3(.94,.97,1.03),vec3(1.06,1.02,.95),n.g),wall);bumped*=wall;`);
    else patch(mats[k],'intonaco',{plaster:photo.plaster},'uniform sampler2D plaster;',REVEAL+STREAKS.replace('TEX','plaster')+AGED+`
        if(hole<.5)pane=smoothstep(.01,.06,diffuseColor.b-diffuseColor.r);
        diffuseColor.rgb*=mix(carve(plaster,facing(),4.,.6)*(1.+.1*smoothstep(.62,.66,n.b)),vec3(1.),pane);bumped*=step(hole,.5)*(1.-pane);`);
  }
})();
