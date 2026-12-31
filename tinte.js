// Colore di ogni edificio secondo i dati. Ogni vertice porta il numero del suo edificio (world.js); qui sta la tabella
// numero -> colore, letta dai materiali: accendere un livello cambia solo la tabella. Va caricato prima di game.js.
const TINTE=(()=>{
  const W=64,H=Math.ceil((CASE.length+8)/W),map=new THREE.DataTexture(new Uint8Array(4*W*H),W,H);
  map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;map.clone=()=>map;
  const L=THREE.ShaderLib.lambert;L.uniforms.casaMap={value:map};
  for(const k in mats)if(mats[k].isMeshLambertMaterial&&!/^(ground|lawn|bank|walk|curb|rail|net|bars.*)$/.test(k))(mats[k].defines||={}).TINTA='';
  const put=(s,at,code)=>{if(!L[s].includes(at))throw new Error('livelli: shader diverso dal previsto');L[s]=L[s].replace(at,at+'\n#ifdef TINTA\n'+code+'\n#endif\n')};
  put('vertexShader','#include <common>','attribute float casa;uniform sampler2D casaMap;varying vec4 vTinta;');
  put('vertexShader','#include <color_vertex>',`int nc=int(casa+.5);vTinta=nc>0?texelFetch(casaMap,ivec2(nc%${W},nc/${W}),0):vec4(0.);`);
  put('fragmentShader','#include <common>','varying vec4 vTinta;');
  // finestre, balconi e coppi restano leggibili sotto il colore: del disegno si tiene il chiaro, che schiarisce anche i
  // colori più cupi, lo scuro e un po' della tinta vera.
  // Metà del colore non dipende dal sole, così la stessa classe si riconosce anche sul lato in ombra
  put('fragmentShader','#include <emissivemap_fragment>',`if(vTinta.a>.01){
    float lume=dot(diffuseColor.rgb,vec3(.3,.59,.11)),segno=mix(.22,1.,smoothstep(.01,.22,lume)),luce=smoothstep(.14,.6,lume);
    vec3 dato=mix(vTinta.rgb*segno,vec3(.5),luce*.2)+(diffuseColor.rgb-lume)*.18;
    diffuseColor.rgb=mix(diffuseColor.rgb,max(dato,0.)*.72,vTinta.a);
    totalEmissiveRadiance=mix(totalEmissiveRadiance,max(dato,0.)*.26,vTinta.a);}`);
  const C=new THREE.Color();
  // f(numero) restituisce un colore, oppure niente per lasciare l'edificio com'è
  function paint(f){for(let i=1;i<CASE.length;i++){const c=f(i);if(c)C.set(c);
    const q=4*i,d=map.image.data;if(c){const h=C.getHex(THREE.SRGBColorSpace);d[q]=h>>16;d[q+1]=h>>8&255;d[q+2]=h&255;d[q+3]=242}else d[q]=d[q+1]=d[q+2]=d[q+3]=0}map.needsUpdate=true}
  return{paint};
})();
