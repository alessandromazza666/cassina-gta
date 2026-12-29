// Materiali fotografici (Poly Haven, CC0) sopra i colori del gioco.
// Ogni immagine in textures/ è una variazione di tono: il grigio medio lascia il colore com'è.
// Finché un'immagine non è arrivata, o se manca, il gioco resta con i colori pieni.
(()=>{
  const blank=new THREE.DataTexture(new Uint8Array([186,186,186,255]),1,1);
  blank.colorSpace=THREE.SRGBColorSpace;blank.needsUpdate=true;
  const small=matchMedia('(pointer:coarse)').matches;
  const photo={},loader=new THREE.TextureLoader();
  for(const name of['asphalt','soil','paving','plaster','brick','roof']){
    const u=photo[name]={value:blank};
    loader.load('textures/'+name+'.jpg',t=>{t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=small?2:4;u.value=t});
  }
  // Un secondo campione molto più largo rompe la ripetizione; su telefono si risparmia
  const grain=`
    varying vec3 dPos;varying vec3 dNor;
    vec2 facing(){
      if(abs(dNor.y)>.7)return dPos.xz;
      vec2 n=normalize(dNor.xz+vec2(1e-5));return vec2(dot(dPos.xz,vec2(n.y,-n.x)),dPos.y);
    }
    vec3 grain(sampler2D t,vec2 p,float size,float wide){
      return texture2D(t,p/size).rgb*2.${small?'':'*mix(1.,texture2D(t,p.yx*.137/size+.31).g*2.,wide)'};
    }`;
  // Alla base dei muri arriva meno luce e resta lo sporco degli schizzi
  const ROOTED=new Set(['mattoni','intonaco','cemento']);
  const SOIL='if(abs(dNor.y)<.5)diffuseColor.rgb*=1.-.42*exp(-max(dPos.y,0.)*3.2)-.14*exp(-max(dPos.y,0.)*.55);';
  function patch(m,key,uniforms,head,body){
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader='varying vec3 dPos;varying vec3 dNor;varying float dKind;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ndPos=position;dNor=normal;dKind=uv.x;');
      s.fragmentShader=s.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float dKind;\n'+head+grain)
        .replace('#include <color_fragment>','#include <color_fragment>\n{'+body+(ROOTED.has(key)?SOIL:'')+'}');
    };
    m.customProgramCacheKey=()=>'materiali-'+key;m.needsUpdate=true;
  }

  // Suolo: flat() scrive nella coordinata u il tipo di superficie
  patch(mats.ground,'suolo',{asphalt:photo.asphalt,soil:photo.soil,paving:photo.paving},
    'uniform sampler2D asphalt,soil,paving;',`
    vec3 d;
    if(dKind>1.5)d=grain(paving,dPos.xz,1.8,.35);
    else if(dKind>.5){ // terreno: erba a chiazze, più verde o più secca
      d=grain(soil,dPos.xz,2.6,.75);float patchy=smoothstep(.36,.6,texture2D(soil,dPos.xz/41.).g*.6+texture2D(soil,dPos.zx/13.7).g*.4);
      d*=mix(vec3(.62,.86,.47),vec3(.9,.92,.72),patchy);}
    else{
      d=grain(asphalt,dPos.xz,3.6,.55);
      // Strada vissuta: chiazze, rappezzi, crepe e macchie d'olio dallo stesso campione sfocato.
      // La vernice bianca si consuma e lascia vedere l'asfalto.
      vec2 q=dPos.xz;float tone=dot(diffuseColor.rgb,vec3(.33)),dark=1.-smoothstep(.12,.3,tone),paint=smoothstep(.55,.75,tone);
      float wide=texture2D(asphalt,q/47.,5.).g,mid=texture2D(asphalt,q.yx/19.+wide*.4,4.5).g,fine=d.g*.5;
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
    diffuseColor.rgb*=d;`);
  patch(mats.walk,'marciapiede',{asphalt:photo.asphalt},'uniform sampler2D asphalt;',
    'diffuseColor.rgb*=grain(asphalt,dPos.xz,2.7,.4);');
  for(const k of['solid','curb'])patch(mats[k],'cemento',{plaster:photo.plaster},'uniform sampler2D plaster;',
    'diffuseColor.rgb*=grain(plaster,facing(),3.1,.4);');
  patch(mats.roof,'coppi',{roof:photo.roof},'uniform sampler2D roof;',
    'diffuseColor.rgb*=grain(roof,vMapUv*2.,2.5,0.);');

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
        vec3 S=vec3(-.6456,.6456,.4077);float ns=dot(S,wNor);
        if(ns>.05)diffuseColor.rgb*=1.-.55*smoothstep(.6,.88,textureGrad(map,at+perM*vec2(dot(S.xz,T),S.y)/ns*deep,ux,uy).a);
        else diffuseColor.rgb*=.8;
        pane=smoothstep(.01,.06,back.b-back.r);
        if(pane>.0){
          vec2 id=floor(vMapUv)+vec2(step(.5,fract(vMapUv.x))*.37,floor(wNor.x*8.+.5));
          float h=fract(sin(dot(id,vec2(12.99,78.23)))*4375.85),h2=fract(h*57.3);
          vec3 r=reflect(-V,normalize(wNor+vec3(h-.5,(h2-.5)*.6,.5-h2)*.035));
          float az=atan(r.x,r.z)*3.4,block=floor(az),skyline=.1+.2*fract(sin(block*91.7)*437.5)*step(.12,fract(az));
          vec3 sky=mix(vec3(.66,.74,.84),vec3(.1,.27,.62),smoothstep(0.,.7,r.y));
          sky=mix(sky,vec3(.95,.92,.88),.7*smoothstep(.25,.7,sin(az*2.3+r.y*9.)*sin(r.y*17.-az)));
          sky+=vec3(1.,.72,.4)*pow(max(dot(r,S),0.),40.)*1.6;
          vec3 seen=mix(vec3(.2,.165,.13)*(.6+.8*fract(block*.37)),sky,smoothstep(skyline-.006,skyline+.006,r.y));
          float fold=.75+.25*sin((m.x+h)*38.+sin(m.y*2.)*.6);
          vec3 inside=h<.42?vec3(.34,.32,.28)*fold:vec3(.028,.03,.034)*(1.+h2);
          float F=.17+.83*pow(1.-nv,4.);
          diffuseColor.rgb=mix(diffuseColor.rgb,inside*(1.-F),pane);
          // fine pomeriggio: qualche stanza e molte vetrine hanno già la luce accesa
          float lit=step(m.y<3.6?.45:.8,h2)*(.55+.45*smoothstep(.0,3.,mod(m.y,3.1)));
          totalEmissiveRadiance+=(seen*F+vec3(.3,.2,.1)*lit*(h<.42?.9:.5)*fold)*pane;
        }
      }
    }`;
  // Colature di pioggia: strisce verticali, da un campione stirato
  const STREAKS='float run=texture2D(TEX,vec2(facing().x/1.9,facing().y/23.)).g*2.;diffuseColor.rgb*=mix(1.,clamp(run,.55,1.15),.45*(1.-min(hole,1.)));';

  // Muri: l'intonaco evita i vetri, i mattoni coprono solo il colore di fondo della facciata
  const BRICKS=[...PAL.brick,'#b2553a'];
  for(const k in mats){
    const [,style,color]=k.match(/^(\w+)(#\w{6})$/)||[];
    const curvy=k==='curvyLong'||k==='curvyEnd'||k.startsWith('casa');
    if(!curvy&&(!style||style==='glass'))continue;
    if(style==='brick'||style==='muni'||style==='door'&&BRICKS.includes(color))
      patch(mats[k],'mattoni',{brick:photo.brick,base:{value:new THREE.Color(color)}},'uniform sampler2D brick;uniform vec3 base;',REVEAL+STREAKS.replace('TEX','brick').replace('.45*','.2*')+`
        float wall=(1.-smoothstep(.05,.16,distance(diffuseColor.rgb,base)))*step(hole,.5);
        diffuseColor.rgb*=mix(vec3(1.),grain(brick,facing(),2.6,.3),wall);`);
    else patch(mats[k],'intonaco',{plaster:photo.plaster},'uniform sampler2D plaster;',REVEAL+STREAKS.replace('TEX','plaster')+`
        if(hole<.5)pane=smoothstep(.01,.06,diffuseColor.b-diffuseColor.r);
        diffuseColor.rgb*=mix(grain(plaster,facing(),4.,.5),vec3(1.),pane);`);
  }
})();
