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
  function patch(m,key,uniforms,head,body){
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader='varying vec3 dPos;varying vec3 dNor;varying float dKind;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ndPos=position;dNor=normal;dKind=uv.x;');
      s.fragmentShader=s.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float dKind;\n'+head+grain)
        .replace('#include <color_fragment>','#include <color_fragment>\n{'+body+'}');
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
    else d=grain(asphalt,dPos.xz,3.6,.55);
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
