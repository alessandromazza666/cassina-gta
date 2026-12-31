// La foto aerea (AGEA 2024, CC BY 4.0) stesa su terreno, prati, parcheggi e tetti.
// foto/{i}_{j}.webp copre 225 metri di lato, con i = floor(x/225) e j = floor(z/225); la prepara tools/foto/.
// In memoria c'è un solo foglio di 6×6 riquadri che si ripete: camminando, i nuovi prendono il posto dei più lontani,
// già nascosti dalla foschia. Dove la foto manca, o se non arriva, restano i colori disegnati.
const FOTO=(()=>{
  const SIDE=225,N=6,phone=matchMedia('(pointer:coarse)').matches,PX=phone?256:512,MASK=128;
  const HAVE=new Set('-7_-1 -7_0 -7_2 -7_3 -7_4 -7_5 -7_6 -7_7 -7_8 -6_-2 -6_-1 -6_0 -6_1 -6_2 -6_3 -6_4 -6_5 -6_6 -6_7 -6_8 -5_-3 -5_-2 -5_-1 -5_0 -5_1 -5_2 -5_3 -5_4 -5_5 -5_6 -5_7 -5_8 -4_-4 -4_-3 -4_-2 -4_-1 -4_0 -4_1 -4_2 -4_3 -4_4 -4_5 -4_6 -4_7 -4_8 -3_-4 -3_-3 -3_-2 -3_-1 -3_0 -3_1 -3_2 -3_3 -3_4 -3_5 -3_6 -3_7 -3_8 -2_-4 -2_-3 -2_-2 -2_-1 -2_0 -2_1 -2_2 -2_3 -2_4 -2_5 -2_6 -2_7 -2_8 -1_-4 -1_-3 -1_-2 -1_-1 -1_0 -1_1 -1_2 -1_3 -1_4 -1_5 -1_6 -1_7 -1_8 0_-4 0_-3 0_-2 0_-1 0_0 0_1 0_2 0_3 0_4 0_5 0_6 0_7 1_-4 1_-3 1_-2 1_-1 1_0 1_1 1_2 1_3 1_4 1_5 1_6 2_-4 2_-3 2_-2 2_-1 2_0 2_1 2_2 2_3 2_4 2_5 2_6 3_-4 3_-3 3_-2 3_-1 3_0 3_1 3_2 3_3 3_4 3_5 3_6 3_7 4_-4 4_-3 4_-2 4_-1 4_0 4_1 4_2 4_3 4_4 4_5 4_6 4_7 5_-4 5_-3 5_-2 5_-1 5_0 5_1 5_2 5_3 5_4 5_5 5_6 6_-4 6_-3 6_-2 6_-1 6_0 6_1 6_2 6_3 6_4 6_5 7_-4 7_-3 7_-2 7_-1 7_0 7_1 7_2 7_3 7_4 7_5 7_6 7_7 8_-4 8_-3 8_-2 8_-1 8_0 8_1 8_2 8_3 8_4 8_5 8_6 8_7 9_-4 9_-3 9_-2 9_-1 9_0 9_1 9_2 9_3 9_4 9_5 9_6 9_7 9_8 10_-4 10_-3 10_-2 10_-1 10_0 10_1 10_2 10_3 10_4 10_5 10_6 10_7 11_-4 11_-3 11_-2 11_-1 11_0 11_1 11_2 11_3 11_4 11_5 11_6 11_7 12_-4 12_-3 12_-2 12_-1 12_0 12_1 12_2 12_3 12_4 12_5 12_6 12_7 13_-1 13_0 13_1 13_2 13_3 13_4 13_5 13_6 13_7 14_-1 14_0 14_1 14_2 14_3 14_4 14_5 14_6 14_7 15_0 15_1 15_2 15_3 15_4 15_5 15_6 15_7'.split(' '));
  const sheet=new THREE.DataTexture(new Uint8Array(4*(N*PX)**2),N*PX,N*PX);
  Object.assign(sheet,{colorSpace:THREE.SRGBColorSpace,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,magFilter:THREE.LinearFilter,
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,flipY:false,anisotropy:phone?4:8,needsUpdate:true});
  sheet.onUpdate=()=>{sheet.image.data=null}; // sulla scheda grafica c'è già: la copia non serve più
  // Dall'alto si vede tutto il comune: dove il foglio non ha il riquadro giusto si legge la foto intera, più grossolana.
  // fotoModo: x acceso in volo, y quanto si spengono i colori sotto i dati, z la foto intera è arrivata
  const whole={value:null},state=new THREE.DataTexture(new Uint8Array(4*N*N),N,N),mode=new THREE.Vector3();
  whole.value=new THREE.DataTexture(new Uint8Array(4),1,1);whole.value.needsUpdate=state.needsUpdate=true;
  const glsl=`
    uniform sampler2D foto,fotoLarga,fotoRiquadri;uniform vec3 fotoModo;
    // uno dove la foto è verde, zero su asfalto, ghiaia e cemento
    float verde(vec3 c){c=sqrt(c);return smoothstep(.015,.075,(2.*c.g-c.r-c.b)/(c.r+c.g+c.b+.001));}
    // colore visto dall'alto e quanto è affidabile: zero dove il gioco ha un modello suo.
    // Le alte luci si comprimono e dal verde si toglie il velo azzurro del cielo: la luce la mette il gioco
    vec4 dallAlto(vec2 p){vec4 f;
      if(fotoModo.x>.5){
        vec2 dx=dFdx(p),dy=dFdy(p),t=floor(p/${SIDE}.);vec4 s=texelFetch(fotoRiquadri,ivec2(mod(t,${N}.)),0)*255.;
        if(s.z>.5&&abs(s.x-t.x-16.)<.5&&abs(s.y-t.y-16.)<.5)f=textureGrad(foto,p/${SIDE*N}.,dx/${SIDE*N}.,dy/${SIDE*N}.);
        else{vec2 k=vec2(5175.,2925.),q=(p+vec2(1575.,900.))/k;f=textureGrad(fotoLarga,q,dx/k,dy/k);f*=fotoModo.z*smoothstep(.5,.47,abs(q.x-.5))*smoothstep(.5,.455,abs(q.y-.5));
          f=vec4(f.rgb+vec3(.17,.185,.085)*(1.-f.a),1.);} // oltre la foto, il colore medio dei campi
      }else f=texture2D(foto,p/${SIDE*N}.);
      vec3 c=f.rgb/max(f.a,.004);c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.02,1.,.96),fotoModo.y);c.b*=mix(.97,.8,verde(c));
      return vec4(c*1.6/(1.+1.7*dot(c,vec3(.3,.59,.11))),smoothstep(.02,.9,f.a));}`;
  const mod=i=>(i%N+N)%N,masks=new Map(),small=document.createElement('canvas');small.width=small.height=MASK;
  const pen=small.getContext('2d',{willReadFrequently:true});
  let R=null,ox=NaN,oz=NaN,queue=[],ready=[],busy=0,rest=0;
  const slots=new Array(N*N).fill(''),blank={image:{width:PX,height:PX,data:new Uint8Array(4*PX*PX)},isDataTexture:true};
  const wanted=t=>t.i>=ox&&t.i<ox+N&&t.j>=oz&&t.j<oz+N;
  // Dove la foto non è verde l'erba non cresce
  function read(t,image){
    pen.clearRect(0,0,MASK,MASK);pen.drawImage(image,0,0,MASK,MASK);
    const d=pen.getImageData(0,0,MASK,MASK).data,m=new Uint8Array(MASK*MASK);
    for(let k=0;k<m.length;k++){const r=d[4*k],g=d[4*k+1],b=d[4*k+2],s=r+g+b;m[k]=d[4*k+3]>200&&s>130&&(2*g-r-b)/s<.022?1:0}
    masks.set(t.key,m);
  }
  function load(t){
    busy++;
    fetch('foto/'+t.i+'_'+t.j+'.webp').then(r=>{if(!r.ok)throw r.status;return r.blob()})
      .then(b=>createImageBitmap(b,{premultiplyAlpha:'premultiply',colorSpaceConversion:'none',...(phone?{resizeWidth:PX,resizeHeight:PX,resizeQuality:'medium'}:{})}))
      .then(image=>ready.push({...t,image}),()=>ready.push(t)).finally(()=>busy--);
  }
  function show(t){
    const s=mod(t.i)+N*mod(t.j);
    if(!wanted(t)){t.image&&t.image.close();return}
    R.copyTextureToTexture(new THREE.Vector2(mod(t.i)*PX,mod(t.j)*PX),t.image?{image:t.image}:blank,sheet);
    slots[s]=t.key;state.image.data.set([t.i+16,t.j+16,t.image?1:0,255],4*s);state.needsUpdate=true;
    api.news=true;
    if(t.image){read(t,t.image);t.image.close();if(api.changed)api.changed(t.i*SIDE,t.j*SIDE,(t.i+1)*SIDE,(t.j+1)*SIDE)}
  }
  function update(x,z){
    if(!R)return;
    const a=Math.round(x/SIDE)-N/2,b=Math.round(z/SIDE)-N/2;
    if(a!==ox||b!==oz){
      ox=a;oz=b;queue=[];
      for(let i=ox;i<ox+N;i++)for(let j=oz;j<oz+N;j++){
        const key=i+'_'+j;if(slots[mod(i)+N*mod(j)]===key)continue;
        const t={i,j,key,d:Math.hypot((i+.5)*SIDE-x,(j+.5)*SIDE-z)};
        if(HAVE.has(key))queue.push(t);else if(slots[mod(i)+N*mod(j)])ready.push(t);
      }
      queue.sort((p,q)=>q.d-p.d);
      for(const k of[...masks.keys()]){const [i,j]=k.split('_').map(Number);if(!wanted({i,j}))masks.delete(k)}
    }
    while(busy<4&&queue.length)load(queue.pop());
    // un riquadro ogni pochi fotogrammi: la scheda grafica rifà anche le copie ridotte
    if(ready.length&&--rest<0){rest=phone?5:2;show(ready.shift())}
  }
  function bare(x,z){
    const i=Math.floor(x/SIDE),j=Math.floor(z/SIDE),m=masks.get(i+'_'+j);
    return!!m&&m[Math.floor((z/SIDE-j)*MASK)*MASK+Math.floor((x/SIDE-i)*MASK)]===1;
  }
  // La foto intera pesa un megabyte: si chiede la prima volta che si sale
  let asked=false;
  function wide(){
    if(asked)return;asked=true;
    new THREE.TextureLoader().load('strati/foto.webp',t=>{
      // dove la foto non c'è l'immagine ha un grigio di riempimento: si toglie
      const c=document.createElement('canvas'),g=c.getContext('2d'),w=c.width=t.image.width,h=c.height=t.image.height,a=w/23,b=h/13;g.drawImage(t.image,0,0);
      for(let i=0;i<23;i++)for(let j=0;j<13;j++)if(!HAVE.has((i-7)+'_'+(j-4)))g.clearRect(Math.floor(i*a),Math.floor(j*b),Math.ceil(a)+1,Math.ceil(b)+1);
      t.dispose();t=new THREE.CanvasTexture(c);t.premultiplyAlpha=true;t.onUpdate=()=>{c.width=c.height=1};
      t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=phone?4:8;
      whole.value=t;mode.z=1;api.news=true},undefined,()=>{asked=false});
  }
  // Tornando dal secondo piano il telefono può aver svuotato la scheda grafica: i fogli si richiedono da capo
  function again(){slots.fill('');state.image.data.fill(0);state.needsUpdate=true;ox=NaN;queue=[];if(asked){asked=false;mode.z=0;if(mode.x)wide()}}
  const api={again,uniforms:{foto:{value:sheet},fotoLarga:whole,fotoRiquadri:{value:state},fotoModo:{value:mode}},mode,wide,news:false,glsl,update,bare,changed:null,init(r){R=r},done:()=>!busy&&!queue.length&&!ready.length};
  return api;
})();
