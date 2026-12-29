// Luoghi ricostruiti dai video girati a Cassina il 24 dicembre 2026.
// Le funzioni usano gli strumenti di world.js, che le chiama mentre costruisce la città.

// Volume con pianta p (x, z) fra due quote, chiuso anche sotto: serve a tutto ciò che si guarda dalla strada.
function slab(p,y0,y1,color,k='solid'){
  if(area(p)<0)p=p.slice().reverse();
  p.forEach((a,i)=>{const c=p[(i+1)%p.length];quad(k,[c[0],y0,c[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[c[0],y1,c[1]],color)});
  flat(p,y1,color,k);
  for(const f of THREE.ShapeUtils.triangulateShape(p.map(a=>new THREE.Vector2(a[0],a[1])),[])){
    const [a,b,c]=f.map(i=>p[i]),s=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]),q=s>0?[a,b,c]:[a,c,b];
    tri(k,...q.map(v=>[v[0],y0,v[1]]),color)}
}

/* ---- stazione: scatola in cemento marrone, costole sporgenti e vetrate a otto campi ---- */
function stationSide(VP,t0,t1,s,RH,blocked){
  const BROWN='#8f6f5c',DARK='#6d5548',PALE='#b39a88',OUT=8.6;
  if(!mats.metro)mats.metro=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:tex(512,192,(g,w,h)=>{
    g.fillStyle='#352d2a';g.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){const x=8+i*62.3;
      const k=g.createLinearGradient(0,8,0,112);k.addColorStop(0,'#aebccb');k.addColorStop(1,'#e2e6e8');
      g.fillStyle=k;g.fillRect(x,8,55,100);g.fillStyle='#8fa5a3';g.fillRect(x,116,55,68);
      g.fillStyle='#ffffff26';g.fillRect(x,116,55,12)}})});
  const at=(t,o,y)=>{const q=VP(t,s*o);return[q[0],y,q[1]]};
  // Sezione (distanza dall'asse, quota) estrusa lungo i binari
  const run=(sec,a,b,color)=>{
    if((area(sec)>0)!==(s>0))sec=sec.slice().reverse();
    sec.forEach((p,i)=>{const q=sec[(i+1)%sec.length];quad('solid',at(a,...p),at(b,...p),at(b,...q),at(a,...q),color)});
    for(const f of THREE.ShapeUtils.triangulateShape(sec.map(p=>new THREE.Vector2(...p)),[])){
      let q=f.map(i=>sec[i]);if((area(q)>0)!==(s>0))q.reverse();
      tri('solid',...q.map(p=>at(a,...p)),color);tri('solid',...q.reverse().map(p=>at(b,...p)),color)}
  };
  const n=Math.round((t1-t0)/6),w=(t1-t0)/n;
  // fondo inclinato, fasce sopra e sotto le vetrate, copertura, trave di bordo
  run([[5,RH-1.5],[OUT,RH-.5],[OUT,RH-.2],[5,RH-.2]],t0,t1,DARK);
  run([[OUT-.25,RH-.2],[OUT,RH-.2],[OUT,RH+1.3],[OUT-.25,RH+1.3]],t0,t1,PALE);
  run([[OUT-.25,RH+3.7],[OUT,RH+3.7],[OUT,RH+4.4],[OUT-.25,RH+4.4]],t0,t1,PALE);
  run([[4.3,RH+4.4],[OUT+.2,RH+4.4],[OUT+.2,RH+4.8],[4.3,RH+4.8]],t0,t1,BROWN);
  run([[4.7,RH-1.9],[5.3,RH-1.9],[5.3,RH-1],[4.7,RH-1]],t0-4,t1+4,DARK);
  for(let i=0;i<=n;i++){const t=t0+i*w;
    run([[5.1,RH-2],[5.9,RH-2],[OUT+.55,RH-.7],[OUT+.55,RH+5.1],[OUT-.1,RH+5.1],[OUT-.1,RH-.4],[5.1,RH-1.3]],t-.28,t+.28,BROWN);
    if(i==n)break;
    const a=t+.28,b=t+w-.28,o=OUT-.1,y0=RH+1.3,y1=RH+3.7;
    for(const [u,v]of[[a,a+.35],[b-.35,b]])run([[OUT-.25,y0],[OUT,y0],[OUT,y1],[OUT-.25,y1]],u,v,PALE);
    quad('metro',at(a+.35,o,y0),at(b-.35,o,y0),at(b-.35,o,y1),at(a+.35,o,y1),'#fff');
  }
  // setti chiari a terra, saltati dove passano strade o acqua
  for(let t=t0+6;t<t1;t+=22){
    const p=[[t-2.8,3.8],[t+2.8,3.8],[t+2.8,4.9],[t-2.8,4.9]].map(q=>VP(q[0],s*q[1]));
    if([...p,VP(t,s*4.3)].some(q=>blocked(q[0],q[1])))continue;
    slab(p,0,RH-1.2,'#d3c6ae');addSolid(p,RH-1.2);
  }
}
// pali della linea elettrica che spuntano dal tetto
function stationMasts(VP,t0,t1,RH,ry){
  for(let t=t0+14;t<t1;t+=36){const [x,z]=VP(t,0),[ax,az]=VP(t,0);
    box(x,RH+5,z,.26,10,.26,ry,'#8b949b');
    for(const y of[6.1,6.9])box(ax,RH+y,az,.1,.1,11,ry,'#a7b0b6');
    for(let i=-5;i<5;i++){const q=VP(t,i+.5);box(q[0],RH+6.5,q[1],.07,.8,.07,ry,'#a7b0b6')}}
}

/* ---- palazzo coi balconi curvi accanto al parcheggio della metro ---- */
// Riconosciuto dalla pianta OSM, che ha il vertice ovest in questo punto.
const isCurvy=b=>b.p.some(a=>a[0]==32.5&&a[1]==-132.5)&&b.p.length==4;
function curvyCondo(b){
  const A=[32.5,-132.5],E=[67.5,-149.5],L=Math.hypot(E[0]-A[0],E[1]-A[1]),ux=(E[0]-A[0])/L,uz=(E[1]-A[1])/L;
  const at=(u,v)=>[A[0]+ux*u+uz*v,A[1]+uz*u-ux*v]; // u lungo la facciata, v verso il parcheggio
  const FL=6,G=3.3,FH=3.1,H=b.h=G+(FL-1)*FH;b.fl=FL;b.shops=false;addSolid(b.p,H);
  const wall=(bg,tile)=>new THREE.MeshLambertMaterial({map:tex(256,256,g=>{
    g.fillStyle=bg;g.fillRect(0,0,256,256);g.fillStyle=tile;
    for(let y=0;y<256;y+=8)g.fillRect(0,y,256,1);for(let x=0;x<256;x+=16)g.fillRect(x,0,1,256);
    g.fillStyle='#ece4d6';g.fillRect(74,52,108,204);g.fillStyle='#b9683a';g.fillRect(82,60,92,130);
    g.fillStyle='#0002';for(let y=66;y<190;y+=8)g.fillRect(82,y,92,2);glass(g,82,190,92,66)})});
  mats.curvyLong=wall('#8b7470','#ffffff1c');mats.curvyEnd=wall('#c3a77f','#ffffff30');
  if(!mats.rail)mats.rail=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,map:tex(128,128,g=>{
    g.fillStyle='#f1ede4';g.fillRect(0,0,128,12);g.fillRect(0,112,128,8);g.fillStyle='#f1ede4d0';for(let x=4;x<128;x+=16)g.fillRect(x,0,6,128)})});
  b.p.forEach((a,j)=>{const c=b.p[(j+1)%4],l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.round(l/3.6);
    quad(l>20?'curvyLong':'curvyEnd',[c[0],0,c[1]],[a[0],0,a[1]],[a[0],H,a[1]],[c[0],H,c[1]],'#fff',[[0,0],[n,0],[n,FL],[0,FL]])});
  // Tre corpi: i due estremi girano l'angolo in curva, quello centrale è dritto
  const D=1.7,arc=(cu,s)=>Array.from({length:9},(_,i)=>{const a=i*Math.PI/16;return[cu-s*Math.sin(a)*2.3,-.6+Math.cos(a)*2.3]});
  const near=[[12.4,0],[12.4,D],...arc(.6,1),[-D,-6.5],[0,-6.5]];
  const rows=[near,[[25.6,0],[25.6,D],[13.4,D],[13.4,0]],near.map(([u,v])=>[L-u,v])];
  for(const row of rows){const p=row.map(q=>at(...q));
    for(let f=1;f<FL;f++){const y=G+(f-1)*FH;
      slab(p,y-.12,y+.12,'#e6dfd2');
      for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],n=Math.max(.2,Math.hypot(c[0]-a[0],c[1]-a[1]));
        quad('rail',[a[0],y+.12,a[1]],[c[0],y+.12,c[1]],[c[0],y+1.1,c[1]],[a[0],y+1.1,a[1]],'#fff',[[0,0],[n,0],[n,1],[0,1]])}}
    slab(p,H-.15,H+.3,'#eee8dc');
    // montanti sottili a tutta altezza
    for(const i of[1,2,p.length-2]){const [x,z]=p[i];box(x,H/2,z,.07,H,.07,0,'#efe9de');posts.push([x,z,.12])}
  }
  slab(b.p,H,H+.35,'#eee8dc');
  for(const u of[9,22,34]){const [x,z]=at(u,-5);box(x,H+1.5,z,4,2.4,4,-Math.atan2(uz,ux),'#cdbb9e');box(x,H+2.8,z,4.5,.2,4.5,-Math.atan2(uz,ux),'#eee8dc')}
}

// Cedri tra il parcheggio e il parco; larghezza e altezza in proporzione al modello
// Estrazioni casuali che il palazzo usava quando era generico
const CURVY_DRAWS=83;
const CEDARS=[[-19,-112,.95],[-9,-119,1.08],[12,-126,1.02],[17,-117,.85]];

/* ---- via Giuseppe Mazzini, dal video del 24 dicembre 2026 ---- */
// Chiave: primo vertice della pianta OSM. Piani e colori sono letti a occhio dai fotogrammi.
// «blind» sceglie le facciate laterali senza balconi, in base alla direzione in cui guardano.
const VIA_MAZZINI={
  '-45.5,-95.5':{fl:10,style:'condo',color:'#a4573f',rail:'#8c4a3a',top:'#d9793f',blind:nx=>Math.abs(nx)>.7,side:['slits','#efce58']},
  '-114,-100':{fl:7,style:'condo',color:'#dcd0b2',rail:'#6f6257',top:'#8a7a68',blind:nx=>nx<-.7,side:['greenSlits','#dcd0b2'],awning:'#eeb21f'},
  '-88.5,-97':{fl:3,style:'brick',color:'#b2553a',rail:'#cfc9bf',top:'#e6dccb'},
  '-134.5,-88.5':{fl:2,style:'villa',color:'#e9bd78'},
  '-87,-81.5':{fl:2,style:'villa',color:'#eceae4'},
  '-160,-68.5':{fl:2,style:'villa',color:'#e39a72'},
  '-126.5,-57':{fl:4,style:'condo',color:'#b7b2ab',rail:'#d8d4cc',top:'#8f8a84'}
};
// Finestrelle strette su tre colonne; la seconda versione ha persiane verdi
const slits=(g,c,shutter)=>{g.fillStyle=c;g.fillRect(0,0,256,256);
  g.fillStyle='#f3ead2';g.fillRect(98,72,60,112);g.fillStyle=shutter;g.fillRect(104,78,48,62);glass(g,104,140,48,38)};
function awnings(a,c,color){ // tende curve sopra le vetrine, dal vertice a al vertice c
  const l=Math.hypot(c[0]-a[0],c[1]-a[1]),dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l,n=Math.max(1,Math.round(l/3)),w=l/n;
  const at=(t,o,y)=>[a[0]+dx*t+dz*o,y,a[1]+dz*t-dx*o];
  const both=(p,q,r,s,k)=>{quad('solid',p,q,r,s,k);quad('solid',s,r,q,p,k)};
  const curve=[[.05,3.75],[.75,3.6],[1.3,3.2],[1.55,2.75],[1.55,2.5]];
  for(let i=0;i<n;i++){const u=i*w+.06,v=(i+1)*w-.06;
    for(let j=1;j<curve.length;j++){const [o0,y0]=curve[j-1],[o1,y1]=curve[j];
      both(at(v,o1,y1),at(u,o1,y1),at(u,o0,y0),at(v,o0,y0),j==4?'#d99a12':color);
      for(const t of[u,v])both(at(t,.05,2.75),at(t,o1,Math.max(2.75,y1)),at(t,o0,y0),at(t,.05,2.75),color)}}
}
