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

  // Muri: l'intonaco evita i vetri, i mattoni coprono solo il colore di fondo della facciata
  const BRICKS=[...PAL.brick,'#b2553a'];
  for(const k in mats){
    const [,style,color]=k.match(/^(\w+)(#\w{6})$/)||[];
    const curvy=k==='curvyLong'||k==='curvyEnd'||k.startsWith('casa');
    if(!curvy&&(!style||style==='glass'))continue;
    if(style==='brick'||style==='muni'||style==='door'&&BRICKS.includes(color))
      patch(mats[k],'mattoni',{brick:photo.brick,base:{value:new THREE.Color(color)}},'uniform sampler2D brick;uniform vec3 base;',`
        float wall=1.-smoothstep(.05,.16,distance(diffuseColor.rgb,base));
        diffuseColor.rgb*=mix(vec3(1.),grain(brick,facing(),2.6,.3),wall);`);
    else patch(mats[k],'intonaco',{plaster:photo.plaster},'uniform sampler2D plaster;',`
        float pane=smoothstep(.01,.06,diffuseColor.b-diffuseColor.r);
        diffuseColor.rgb*=mix(grain(plaster,facing(),4.,.5),vec3(1.),pane);`);
  }
})();
