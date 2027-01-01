// Costruisce la città a partire da MAP (metri; x = est, z = sud)
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(4711);
const pick=a=>a[Math.floor(rnd()*a.length)];
const area=p=>{let s=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]});return s/2};
const inPoly=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const segNear=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;const px=a[0]+dx*t,pz=a[1]+dz*t;return[Math.hypot(x-px,z-pz),px,pz,t]};
const lineNear=(x,z,p)=>{let m=[1e9];for(let i=1;i<p.length;i++){const d=segNear(x,z,p[i-1],p[i]);if(d[0]<m[0])m=[...d,i]}return m};
const centroid=p=>[p.reduce((s,a)=>s+a[0],0)/p.length,p.reduce((s,a)=>s+a[1],0)/p.length];

const scene=new THREE.Scene();
const solids=[];            // {p, h, bb}: ostacoli per giocatore e telecamera
const posts=[];             // cerchi [x,z,r]
// Chi cerca un ostacolo guarda solo quelli attorno al punto, nello stesso ordine dell'elenco intero. L'indice nasce alla prima
// domanda e poi segue push e splice: per accorciare un elenco usare splice, non length (o chiamare redo)
function nearby(list,box){
  const CELL=8,none=[],{push,splice}=Array.prototype;let grid=null;
  const cells=(v,f)=>{const [a,b,c,d]=box(v);for(let i=Math.floor(a/CELL);i*CELL<=c;i++)for(let j=Math.floor(b/CELL);j*CELL<=d;j++)f(i*4096+j)};
  const put=v=>cells(v,k=>{const g=grid.get(k);g?g.push(v):grid.set(k,[v])}),take=v=>cells(v,k=>{const g=grid.get(k),i=g?g.indexOf(v):-1;if(i>=0)g.splice(i,1)});
  list.push=(...a)=>{const n=push.apply(list,a);if(grid)a.forEach(put);return n};
  list.splice=(...a)=>{const out=splice.apply(list,a);if(grid){if(a.length>2)grid=null;else out.forEach(take)}return out};
  return Object.assign((x,z)=>{if(!grid){grid=new Map();list.forEach(put)}return grid.get(Math.floor(x/CELL)*4096+Math.floor(z/CELL))||none},{redo(){grid=null}});
}
const solidsNear=nearby(solids,({bb})=>[bb[0]-1.5,bb[1]-1.5,bb[2]+1.5,bb[3]+1.5]); // fino a 1,5 metri dal muro
const postsNear=nearby(posts,([x,z])=>[x-5,z-5,x+5,z+5]);                            // fino a 5 metri dal palo
const addSolid=(p,h)=>{if(h>2.4&&p.length>2)grounded(p);solids.push({p,h,bb:[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))]});};

// Ringhiere e staccionate: si aggiungono ai solidi a città finita, così non spostano alberi e parcheggi
const rails=[];
const railing=(a,b,h=1.1,w=.08)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[1]-a[1])/l*w,z=-(b[0]-a[0])/l*w;rails.push([[[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]],h])};

/* ---- geometrie unite per materiale ---- */
const buckets={};
const B=k=>buckets[k]||(buckets[k]={p:[],n:[],u:[],c:[]});
const col=new THREE.Color(),tints=new Map();
let muted=false; // vero mentre si ripetono solo le estrazioni casuali di un edificio
// Ogni edificio ha un numero, scritto nei suoi vertici: i livelli (livelli.js) lo colorano senza rifare la geometria.
// 0 è tutto il resto, 1 sono baracche e capanni
const CASE=[null,null];let owner=0;
const numbered=(b,f)=>{if(!b.own){b.own=CASE.length;CASE.push(b)}owner=b.own;try{return f()}finally{owner=0}};
// lite: solo muri e tetti, per la città vista da lontano (lontano.js). 2 lascia fuori anche le parti piene
let lite=0;
function tri(k,a,b,c,color,ua=[0,0],ub=[0,0],uc=[0,0]){
  if(muted||lite&&(k==='contact'||k==='iron'||lite===2&&k==='solid'))return;
  const g=B(k),x1=b[0]-a[0],y1=b[1]-a[1],z1=b[2]-a[2],x2=c[0]-a[0],y2=c[1]-a[1],z2=c[2]-a[2];
  let X=y1*z2-z1*y2,Y=z1*x2-x1*z2,Z=x1*y2-y1*x2;const l=Math.sqrt(X*X+Y*Y+Z*Z)||1;X/=l;Y/=l;Z/=l;
  // una voce alla volta: qui passano mezzo milione di triangoli all'avvio, e gli elenchi aperti con ... costavano il triplo
  g.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);g.n.push(X,Y,Z,X,Y,Z,X,Y,Z);g.u.push(ua[0],ua[1],ub[0],ub[1],uc[0],uc[1]);
  let q=tints.get(color);if(!q){col.set(color);tints.set(color,q=[col.r,col.g,col.b])}const r=q[0],s=q[1],t=q[2];g.c.push(r,s,t,r,s,t,r,s,t);
  if(owner||g.o){g.o||=new Array(g.p.length/3-3).fill(0);g.o.push(owner,owner,owner)}
}
const quad=(k,a,b,c,d,color,u)=>{u=u||[[0,0],[1,0],[1,1],[0,1]];tri(k,a,b,c,color,u[0],u[1],u[2]);tri(k,a,c,d,color,u[0],u[2],u[3])};
function box(x,y,z,sx,sy,sz,ry,color,k='solid'){
  if(lite)return;
  const c=Math.cos(ry),s=Math.sin(ry),P=(a,b,d)=>[x+a*sx/2*c+d*sz/2*s,y+b*sy/2,z-a*sx/2*s+d*sz/2*c];
  const v=[P(-1,-1,-1),P(1,-1,-1),P(1,1,-1),P(-1,1,-1),P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1)];
  for(const f of[[4,5,6,7],[1,0,3,2],[5,1,2,6],[0,4,7,3],[7,6,2,3],[0,1,5,4]])quad(k,v[f[0]],v[f[1]],v[f[2]],v[f[3]],color);
}
// kind: 0 asfalto, 1 terreno, 2 lastricato, 3 parcheggio (terreno e parcheggi prendono la foto aerea; materials.js sceglie l'immagine)
function flat(p,y,color,k='ground',holes=[],kind=0){
  const u=[kind,0];
  const V=a=>a.map(q=>new THREE.Vector2(q[0],q[1]));let q=p.slice();if(q.length>3&&q[0][0]==q.at(-1)[0]&&q[0][1]==q.at(-1)[1])q.pop();if(area(q)<0)q.reverse();
  const all=[...q,...holes.flat()];
  for(const f of THREE.ShapeUtils.triangulateShape(V(q),holes.map(V))){const [a,b,c]=f.map(i=>all[i]);const s=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
    s>0?tri(k,[a[0],y,a[1]],[c[0],y,c[1]],[b[0],y,b[1]],color,u,u,u):tri(k,[a[0],y,a[1]],[b[0],y,b[1]],[c[0],y,c[1]],color,u,u,u)}
}
const disc=(x,z,r,y,color)=>{const p=[];for(let i=0;i<14;i++)p.push([x+r*Math.cos(i*Math.PI/7),z+r*Math.sin(i*Math.PI/7)]);flat(p,y,color)};
function ribbon(p,w,y,color){
  for(let i=1;i<p.length;i++){const [a,b]=[p[i-1],p[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const nx=-(b[1]-a[1])/l*w/2,nz=(b[0]-a[0])/l*w/2;
    flat([[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],y,color)}
  p.forEach(a=>disc(a[0],a[1],w/2,y,color));
}
const along=(p,step,off,fn,start=step/2)=>{let d=start;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;while(d<l){fn(a[0]+dx*d-dz*off,a[1]+dz*d+dx*off,Math.atan2(dx,dz),dx,dz);d+=step}d-=l}};

/* ---- texture delle facciate ---- */
const mats={};
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
const glass=(g,x,y,w,h)=>{if(g.holes)g.holes.push([x,y,w,h]);const k=g.createLinearGradient(x,y,x+w,y+h);k.addColorStop(0,'#5d86a3');k.addColorStop(.5,'#2c4a63');k.addColorStop(1,'#1f3448');g.fillStyle=k;g.fillRect(x,y,w,h);g.fillStyle='#ffffff30';g.beginPath();g.moveTo(x+w*.15,y);g.lineTo(x+w*.4,y);g.lineTo(x+w*.1,y+h);g.lineTo(x,y+h);g.lineTo(x,y+h*.4);g.fill()};
const bricks=(g,c)=>{g.fillStyle=c;g.fillRect(0,0,256,256)}; // i corsi arrivano da materials.js
const STY={
  // finestre con tapparelle, a due campate diverse
  condo(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#ffffff40';g.fillRect(0,236,256,20);g.fillStyle='#0000001c';g.fillRect(0,232,256,4);
    [[26,70,.35],[154,70,.7]].forEach(([x,w,s])=>{g.fillStyle='#f4efe6';g.fillRect(x-7,57,w+14,132);glass(g,x,64,w,118);g.fillStyle='#8a5a3b';g.fillRect(x,64,w,118*s);g.fillStyle='#0003';for(let y=64;y<64+118*s;y+=8)g.fillRect(x,y,w,2);g.fillStyle='#f4efe6';g.fillRect(x+w/2-2,64+118*s,4,118*(1-s));g.fillStyle='#cfc8bb';g.fillRect(x-10,186,w+20,9)})},
  villa(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#f6efe2';g.fillRect(82,56,92,132);glass(g,90,64,76,116);g.fillStyle='#f6efe2';g.fillRect(125,64,6,116);g.fillRect(90,118,76,5);
    for(const x of[42,176]){g.fillStyle='#3f6b4f';g.fillRect(x,60,38,124);g.fillStyle='#0003';for(let y=66;y<180;y+=8)g.fillRect(x+4,y,30,3)}g.fillStyle='#d8cfbf';g.fillRect(76,186,104,9)},
  brick(g,c){bricks(g,c);g.fillStyle='#d9d2c4';g.fillRect(0,232,256,24);[[30,196]].forEach(([x,w])=>{g.fillStyle='#e9e3d6';g.fillRect(x-8,62,w+16,122);glass(g,x,70,w,106);g.fillStyle='#e9e3d6';for(let i=1;i<4;i++)g.fillRect(x+w*i/4-3,70,6,106)})},
  muni(g,c){bricks(g,c);g.fillStyle='#e6dfd0';g.fillRect(0,226,256,30);g.fillRect(0,0,16,256);g.fillStyle='#f3eee2';g.fillRect(56,34,160,176);glass(g,66,44,140,156);g.fillStyle='#f3eee2';g.fillRect(132,44,8,156);g.fillRect(66,96,140,6)},
  shop(g,c){g.fillStyle='#d8cdbb';g.fillRect(0,0,256,256);g.fillStyle='#6d6459';g.fillRect(0,232,256,24);glass(g,18,84,220,150);g.fillStyle='#30353f';g.fillRect(14,80,228,7);g.fillRect(125,84,6,150);g.fillRect(14,230,228,8);
    for(let i=0;i<8;i++){g.fillStyle=i%2?'#fff7e6':c;g.fillRect(8+i*30,44,30,44)}},
  door(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#8d8578';g.fillRect(0,212,256,44);g.fillStyle='#efe8da';g.fillRect(28,66,92,190);g.fillStyle='#5b3b28';g.fillRect(36,74,76,182);glass(g,46,86,56,70);g.fillStyle='#f4efe6';g.fillRect(150,76,82,92);glass(g,156,82,70,80);g.strokeStyle='#30353f';g.lineWidth=3;for(let i=1;i<6;i++){g.beginPath();g.moveTo(156+i*12,82);g.lineTo(156+i*12,162);g.stroke()}},
  slits(g,c){slits(g,c,'#a8492f')},
  greenSlits(g,c){slits(g,c,'#3f8f68')},
  glass(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);glass(g,12,20,108,200);glass(g,136,20,108,200)}
};
// Le aperture restano segnate nell'alfa: materials.js le incassa nel muro e ci mette il riflesso
const cutOut=(g,draw)=>{g.holes=[];draw(g);g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.5)';for(const h of g.holes)g.fillRect(...h);g.globalCompositeOperation='source-over';g.holes=null};
const FAC=matchMedia('(pointer:coarse)').matches?256:512; // su telefono metà lato: un quarto della memoria
function fac(style,color){const k=style+color;if(!mats[k])mats[k]=new THREE.MeshLambertMaterial({map:tex(FAC,FAC,g=>{g.scale(FAC/256,FAC/256);cutOut(g,g=>STY[style](g,color))})});return k}
mats.solid=new THREE.MeshLambertMaterial({vertexColors:true});
mats.ground=new THREE.MeshLambertMaterial({vertexColors:true});
mats.tetto=new THREE.MeshLambertMaterial({vertexColors:true}); // tetti piani, con la foto aerea (materials.js)
mats.roof=new THREE.MeshLambertMaterial({vertexColors:true,map:tex(4,4,g=>{g.fillStyle='#fff';g.fillRect(0,0,4,4)})});

/* Ombra di contatto: una fascia scura e sfumata attorno a ogni edificio, dove il cielo arriva meno */
mats.contact=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
  map:tex(4,64,g=>{const d=g.createLinearGradient(0,64,0,0);[[0,.6],[.12,.42],[.35,.19],[.7,.05],[1,0]].forEach(([t,a])=>d.addColorStop(t,`rgba(9,11,18,${a})`));g.clearRect(0,0,4,64);g.fillStyle=d;g.fillRect(0,0,4,64)})});
function grounded(p){
  const s=area(p)<0?-1:1,n=p.length,r=1.7,y=.172;
  const side=i=>{const a=p[i],b=p[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l*s,-(b[0]-a[0])/l*s]};
  const out=p.map((a,i)=>{const u=side((i+n-1)%n),v=side(i),k=Math.max(.45,1+u[0]*v[0]+u[1]*v[1]);return[a[0]+(u[0]+v[0])/k*r,a[1]+(u[1]+v[1])/k*r]});
  p.forEach((a,i)=>{const j=(i+1)%n,b=p[j],q=[[b[0],y,b[1]],[a[0],y,a[1]],[out[i][0],y,out[i][1]],[out[j][0],y,out[j][1]]],u=[[1,0],[0,0],[0,1],[1,1]];
    if(s<0){q.reverse();u.reverse()}quad('contact',...q,'#fff',u)});
}

/* ---- edifici ---- */
const PAL={condo:['#e0b98a','#d9c7a2','#c98f63','#e6d3b3','#b9b3a4'],villa:['#f0d08a','#eeb98a','#f3e3c3','#e59f7a','#dfe0cf'],brick:['#b4583c','#a94f38','#c06a48']};
const edges=[];const line=(a,b)=>edges.push(...a,...b);
const seen=new Set();
MAP.buildings=MAP.buildings.filter(b=>{const k=centroid(b.p).map(v=>Math.round(v/2)).join();if(seen.has(k))return false;seen.add(k);return true});
const rnd0=rnd;
// meas: piani e altezze misurati (altezze.js). Colore e stile restano quelli già estratti per l'edificio.
function raise(b,i,real,meas){
  let p=b.p;if(area(p)<0)p=b.p=p.slice().reverse();
  const A=area(p),L=Math.max(...p.map((a,j)=>Math.hypot(a[0]-p[(j+1)%p.length][0],a[1]-p[(j+1)%p.length][1]))),[cx,cz]=centroid(p);
  // edifici della stazione: pensiline sopra il viadotto, biglietteria sotto
  b.station=cx>-112&&cx<60&&cz<-135&&cz>-206&&b.l>0;
  if(b.station&&L>100){b.canopy=true;return}
  // Consuma le estrazioni che faceva prima, così il resto della città non cambia
  if(isCurvy(b)){for(let k=0;k<CURVY_DRAWS;k++)rnd0();curvyCondo(b);return}
  // Le case riprese dal vero usano estrazioni proprie; due restano consumate come prima
  const look=!real&&meas&&b.look;
  let rnd=rnd0;if(look){let q=211+i;rnd=()=>(q=q*16807%2147483647)/2147483647}
  if(real){if(!real.own){rnd0();rnd0()}let q=real.seed||97;rnd=()=>(q=q*16807%2147483647)/2147483647}
  const pick=a=>a[Math.floor(rnd()*a.length)];
  // Dettagli scelti dalla posizione, senza toccare le estrazioni casuali della città
  const odd=k=>{const v=Math.sin(cx*12.9898+cz*78.233+k*37.719)*43758.5453;return v-Math.floor(v)};
  // I piani noti vengono da OSM; gli altri sono stimati dalla pianta
  const fl=b.fl=look?meas.fl:real?real.fl:b.t=='M'?3:b.t=='C'?3:b.station?1:b.l||(L>70?6:A>420?4:A>230?3:2);
  const style=look?(fl>=4&&look.style=='villa'?'condo':look.style):real?real.style:b.t=='M'?'muni':b.station?'glass':b.t=='C'?'brick':L>70?(i%2?'condo':'brick'):fl>=4?'condo':fl==3?pick(['condo','brick']):'villa';
  const color=look?look.color:real?real.color:b.t=='M'?'#b9654a':b.t=='C'?'#c98a62':b.station?'#8f979c':pick(PAL[style]);
  b.tint=color;
  const shops=look?look.shops:real?!!real.awning:!b.station&&!b.t&&(L>70||fl>=3&&A>300);b.shops=shops;
  const gh=meas?meas.gh:b.station?4.2:3.8,fh=meas?meas.fh:3.1,H=b.h=gh+(fl-1)*fh;addSolid(p,H);
  const up=fac(style,color),lo=b.station?up:b.t?up:fac(shops?'shop':'door',b.sign=look?b.sign:real?real.awning||color:shops?pick(['#c7402d','#2f7d5b','#2b5f93','#d98a1f']):color);
  if(!real&&!look)b.look={style,color,shops};
  p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)return;const n=Math.max(1,Math.round(l/(style=='condo'?6.4:3.8))),ng=Math.max(1,Math.round(l/4.2));
    const w=(k,y0,y1,n,v)=>quad(k,[c[0],y0,c[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[c[0],y1,c[1]],'#fff',[[0,0],[n,0],[n,v],[0,v]]);
    const dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l,nx=dz,nz=-dx,ry=-Math.atan2(dz,dx);
    const blind=real&&real.blind&&real.blind(nx),face=blind?fac(...real.side):up;
    const wing=b.t=='M'&&(muniWing(a,c,H)||PIAZZA.facade(a,c,H));
    if(!wing){w(blind?face:lo,0,gh,blind?3:ng,1);if(fl>1)w(face,gh,H,blind?3:n,fl-1)}
    if(real&&real.awning&&nz>.5)awnings(a,c,real.awning);
    // marcapiano e cornicione
    box((a[0]+c[0])/2+nx*.12,H+.1,(a[1]+c[1])/2+nz*.12,l+.4,real&&fl>6?1.3:.5,.5,ry,real&&real.top||(fl>=3?'#efe6d4':'#c9a27e'));
    if(fl>=3&&!wing)box((a[0]+c[0])/2+nx*.08,gh,(a[1]+c[1])/2+nz*.08,l+.2,.22,.3,ry,'#efe6d4');
    line([a[0],0,a[1]],[a[0],H,a[1]]);
    // pluviale: dalla gronda a terra, vicino allo spigolo
    if(l>7&&!wing&&!b.station){const pipe=['#8a5a3c','#8f938f','#6d5a4c'][Math.floor(odd(2)*3)],px=a[0]+dx*.35+nx*.09,pz=a[1]+dz*.35+nz*.09;box(px,H/2,pz,.11,H,.11,ry,pipe)}
    // balconi
    if(!b.t&&!b.station&&!blind&&fl>=3&&l>(real?9:11)){const bw=l/n;for(let f=1;f<fl;f++)for(let q=0;q<n;q++){if((q+j)%3==2)continue;const t=(q+.5)*bw,y=gh+(f-1)*fh+.12,x=a[0]+dx*t,z=a[1]+dz*t,s=bw*.86;
      box(x+nx*.6,y,z+nz*.6,s,.16,1.2,ry,'#efe6d4');
      const rail=real?real.rail:style=='brick'?'#d9cdb8':'#a65f3f',iron=odd(1)<.4&&fl<6;
      if(iron){ // ringhiera a barre su tre lati, con corrimano
        const k=ironRail(),A=(e,o)=>[x+dx*e+nx*o,z+dz*e+nz*o],bar=(u,v,m)=>quad(k,[u[0],y+.08,u[1]],[v[0],y+.08,v[1]],[v[0],y+1.05,v[1]],[u[0],y+1.05,u[1]],'#fff',[[0,0],[m,0],[m,1],[0,1]]);
        bar(A(-s/2+.04,1.15),A(s/2-.04,1.15),s*.95);bar(A(-s/2+.04,0),A(-s/2+.04,1.15),1.1);bar(A(s/2-.04,1.15),A(s/2-.04,0),1.1);
        box(x+nx*1.15,y+1.06,z+nz*1.15,s-.04,.05,.06,ry,'#3a3633');
      }else{ // parapetto pieno con i fianchi e la copertina
        box(x+nx*1.15,y+.52,z+nz*1.15,s,.9,.1,ry,rail);
        for(const e of[-1,1])box(x+dx*e*(s/2-.05)+nx*.55,y+.52,z+dz*e*(s/2-.05)+nz*.55,.1,.9,1.1,ry,rail);
        box(x+nx*1.15,y+.99,z+nz*1.15,s+.06,.05,.17,ry,'#cfc8ba');
      }
      // qualche condizionatore appeso al muro del balcone
      if(odd(j*31+f*7+q)<.22){const e=s*.34;box(x+dx*e+nx*.2,y+1.95,z+dz*e+nz*.2,.8,.56,.3,ry,'#dcdad4');box(x+dx*(e-.1)+nx*.36,y+1.95,z+dz*(e-.1)+nz*.36,.46,.44,.02,ry,'#5a5d60')}
      // fioriera appoggiata sulla copertina: cassetta e verde
      if(rnd()<.35){const e=(rnd()-.5)*s*.6;rnd();const c=pick(['#4f8f4a','#d14b5a','#5fa052']),X=x+nx*1.15+dx*e,Z=z+nz*1.15+dz*e;
        box(X,y+1.11,Z,.8,.18,.2,ry,'#8a5a40');box(X,y+1.26,Z,.86,.16,.27,ry,c)}}}
  });
  // tetto: falde in coppi se la pianta lo permette, altrimenti piano
  const star=p.every((a,j)=>{const c=p[(j+1)%p.length];return (c[0]-a[0])*(cz-a[1])-(c[1]-a[1])*(cx-a[0])>.8});
  if(!b.station&&star&&L<60&&(fl<=3||b.t)){
    let rid=null;const rh=Math.min(3.2,Math.sqrt(A)*.2),c=pick(['#b5532f','#a84a2c','#c0623a']);
    const O=p.map(a=>{const l=Math.hypot(a[0]-cx,a[1]-cz);return[a[0]+(a[0]-cx)/l*.8,a[1]+(a[1]-cz)/l*.8]});
    if(p.length==4){const e=(m,n)=>[(p[m][0]+p[n][0])/2,(p[m][1]+p[n][1])/2],d=(m,n)=>Math.hypot(p[m][0]-p[n][0],p[m][1]-p[n][1]),s=d(0,1)>=d(1,2)?0:1;
      const m1=e((s+1)%4,(s+2)%4),m0=e((s+3)%4,s),ll=Math.hypot(m1[0]-m0[0],m1[1]-m0[1]),k=Math.min(.42,d((s+1)%4,(s+2)%4)/2/ll),lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,H+rh,a[1]+(b[1]-a[1])*t];
      const R0=lerp(m0,m1,k),R1=lerp(m1,m0,k);rid=[R0,R1];const q=O.map(a=>[a[0],H+.25,a[1]]),I=n=>q[(s+n)%4],U=[[0,0],[ll/2,0],[ll/2,2.5],[0,2.5]];
      quad('roof',I(1),I(0),R0,R1,c,U);tri('roof',I(2),I(1),R1,c,[0,0],[3,0],[1.5,2.5]);quad('roof',I(3),I(2),R1,R0,c,U);tri('roof',I(0),I(3),R0,c,[0,0],[3,0],[1.5,2.5])}
    else O.forEach((a,j)=>{const d=O[(j+1)%O.length],l=Math.hypot(d[0]-a[0],d[1]-a[1]);tri('roof',[d[0],H+.25,d[1]],[a[0],H+.25,a[1]],[cx,H+rh,cz],c,[0,0],[l/2,0],[l/4,3])});
    // sottogronda, canale di gronda e, sui tetti a quattro lati, la fila di coppi sul colmo
    const gut=odd(2)<.33?'#8a5a3c':'#7f8482';
    O.forEach((a,j)=>{const d=O[(j+1)%O.length],u=p[j],v=p[(j+1)%p.length],l=Math.hypot(d[0]-a[0],d[1]-a[1])||1,y=H+.23;
      quad('solid',[u[0],y,u[1]],[v[0],y,v[1]],[d[0],y,d[1]],[a[0],y,a[1]],'#b79c7c');quad('solid',[a[0],y,a[1]],[d[0],y,d[1]],[v[0],y,v[1]],[u[0],y,u[1]],'#b79c7c');
      box((a[0]+d[0])/2,H+.2,(a[1]+d[1])/2,l+.1,.14,.16,-Math.atan2(d[1]-a[1],d[0]-a[0]),gut)});
    if(rid)box((rid[0][0]+rid[1][0])/2,H+rh+.03,(rid[0][2]+rid[1][2])/2,Math.hypot(rid[1][0]-rid[0][0],rid[1][2]-rid[0][2])+.3,.16,.3,-Math.atan2(rid[1][2]-rid[0][2],rid[1][0]-rid[0][0]),c);
    box(cx+1,H+rh,cz+1,.8,1.6,.8,0,'#9c5a40');box(cx+1,H+rh+.86,cz+1,1,.1,1,0,'#8b8780');box(cx+1,H+rh+1.02,cz+1,.5,.24,.5,0,'#6b4a3a');
    if(odd(3)<.6){box(cx-1,H+rh+.9,cz-.6,.05,2.2,.05,0,'#6a6d70');for(const e of[0,.22,.44])box(cx-1,H+rh+1.45+e,cz-.6,1.1-e,.025,.025,.6,'#6a6d70')}
  }else if(real&&real.pitch&&fl<=3)roofOver(p,H,{strip:true,depth:7,tile:real.pitch,wall:color});
  else{flat(p,H+.2,fl<=3&&!b.station?'#b05a38':'#8b8780',b.station?'solid':'tetto');
    if(fl>3)for(let q=0;q<Math.min(5,L/14);q++){const e=p[0],f=p[1],t=.15+q*.19,x=cx+(f[0]-e[0])*(t-.5)*.8,z=cz+(f[1]-e[1])*(t-.5)*.8;if(inPoly(x,z,p)){box(x,H+1.3,z,3,2.4,3,-Math.atan2(f[1]-e[1],f[0]-e[0]),'#cfc3ae');box(x+1,H+3.4,z,.08,2.6,.08,0,'#444')}}}
}
// Gli edifici ricostruiti dalle foto ripetono prima, senza disegnare, le estrazioni di quello
// generico: così il resto della città resta com'era.
const rebuilt=[];
MAP.buildings.forEach((b,i)=>numbered(b,()=>{
  const key=b.p[0].join(),real=ROMA_REAL[key],made=ROMA_HOUSES[key];
  const tall=heightOf(key),seen=VIA_MAZZINI[key];
  if(!real&&!made&&!TOWERS[key]){
    // Con una misura della Regione l'edificio si rifà alla sua altezza; la prima passata, muta, consuma
    // le stesse estrazioni di prima. Restano com'erano stazione, Municipio, chiesa e palazzo curvo.
    const [x,z]=centroid(b.p),metro=x>-112&&x<60&&z<-135&&z>-206&&b.l>0;
    if(seen||!tall||b.t||metro||isCurvy(b)){raise(b,i,seen,seen&&storeys(tall,seen.fl));return}
    const s=solids.length,e=edges.length;muted=true;raise(b,i);muted=false;solids.splice(s);edges.length=e;
    raise(b,i,null,storeys(tall,b.l)||storeys(tall));return}
  const s=solids.length,e=edges.length;muted=true;raise(b,i);muted=false;solids.splice(s);edges.length=e;
  rebuilt.push(()=>numbered(b,()=>{if(real)raise(b,i,{...real,own:true},storeys(tall,real.fl));else if(TOWERS[key])kennedyTower(b);else{MAP.buildings.splice(MAP.buildings.indexOf(b),1);CASE[b.own]=null; // al posto del blocco unico, una casa per volta
    made(b).forEach(house)}}));
}));
rebuilt.forEach(f=>f());romaExtras();

/* ---- suolo, strade, verde ---- */
// Il centro è un quadrato di 900 metri; il resto del comune arriva a riquadri (comune.js)
const W=MAP.water[0].slice(0,-1);W[1]=[-316,W[1][1]];
{const north=W.slice(1).filter((a,i)=>i<5),south=[W[0],...W.slice(6).reverse()];
 flat([[-316,-450],[450,-450],...north.slice().reverse()],0,'#a5a374','ground',[],1);
 flat([[-316,450],[450,450],...south.slice().reverse()],0,'#a5a374','ground',[],1);
 bankedGround(-450,-316,-450,450)}
mats.lawn=mats.bank=new THREE.MeshLambertMaterial({vertexColors:true});
MAP.green.forEach((g,i)=>PIAZZA.inside(...g.p[0])||flat(g.p,.03+i*.0015,i%2?'#f1f5df':'#fff','lawn')); // l'aiuola della piazza la disegna piazza.js
MAP.parking.forEach((g,i)=>flat(g,.06+i*.0015,'#77767c','ground',[],3));
const RW={1:9,2:7,3:6.5,4:4.5,5:6,6:2.6,7:2.8};
MAP.roads.push(...COMUNE_CORE.roads);
MAP.roads=MAP.roads.filter((r,i)=>!MAP.roads.some((q,j)=>j<i&&JSON.stringify(q.p)==JSON.stringify(r.p)));
MAP.roads.forEach(r=>{r.w=MAP.names[r.n]=='Viale Papa Giovanni XXIII'?5:androne(r)?3.5:r.size||RW[r.t];if(androne(r))r.bare=true});
// la piazza: lastricato chiaro attorno al Municipio e all'aiuola
const muni=MAP.buildings.find(b=>b.t=='M');
flat([[52,64],[104,40],[116,62],[62,90]],.085,'#d9b79a','ground',[],2);
MAP.roads.filter(r=>r.t==7).forEach(r=>ribbon(r.p,r.w,.095,TRACK));
MAP.roads.filter(r=>r.t==6).forEach(r=>ribbon(r.p,r.w,.105,'#b5694f'));
MAP.roads.filter(r=>r.t==4).forEach(r=>ribbon(r.p,r.w,.115,'#6a6a72'));
MAP.roads.filter(r=>r.t<4).forEach(r=>ribbon(r.p,r.w,.125,'#565862'));
MAP.roads.filter(r=>r.t<3&&!r.giro).forEach(r=>along(r.p,7,0,(x,z,ry)=>{const c=Math.sin(ry),s=Math.cos(ry);flat([[x-c*1.5-s*.08,z-s*1.5+c*.08],[x+c*1.5-s*.08,z+s*1.5+c*.08],[x+c*1.5+s*.08,z+s*1.5-c*.08],[x-c*1.5+s*.08,z-s*1.5-c*.08]],.15,'#f4f1e6')}));
// strisce pedonali alle due estremità del viale
const viale=MAP.roads.filter(r=>MAP.names[r.n]=='Viale Papa Giovanni XXIII');
const crossings=[]; // punti in cui il cordolo scende al livello della strada
function zebra(r,t){
  const a=r.p[0],b=r.p.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,n=Math.floor((r.w-1)/2),d=t<0?l+t:t;
  for(let q=-n;q<=n;q++){const x=a[0]+dx*d-dz*q,z=a[1]+dz*d+dx*q;flat([[x-dx*1.6-dz*.27,z-dz*1.6+dx*.27],[x+dx*1.6-dz*.27,z+dz*1.6+dx*.27],[x+dx*1.6+dz*.27,z+dz*1.6-dx*.27],[x-dx*1.6+dz*.27,z-dz*1.6-dx*.27]],.155,'#f4f1e6')}
  for(const s of[-1,1])crossings.push([a[0]+dx*d-dz*s*(r.w/2+.4),a[1]+dz*d+dx*s*(r.w/2+.4)]);
}
viale.forEach(r=>{zebra(r,9);zebra(r,-9)});
for(const t of PIAZZA.zebras)zebra(PIAZZA.north,t);
// via Mazzini: le due strisce che si vedono nel video
const mazzini=MAP.roads.find(r=>r.p[0][0]==-263&&r.p[0][1]==4);zebra(mazzini,118);zebra(mazzini,205);
// via Roma: strisce viste nelle foto, su tratti rettilinei
for(const [r,i,t]of[[ROMA_WEST,3,10],[ROMA_WEST,5,37],[ROMA_EAST,4,24]])zebra({w:RW[1],p:[r[i-1],r[i]]},t);
// quella sotto il palazzo d'angolo con via Matteotti e i due passaggi ciclabili
zebra({w:RW[1],p:[[35.5,147.5],[69.5,131]]},25);redCrossing(65,crossings);redCrossing(-160,crossings);
towpath(W);
mats.walk=new THREE.MeshLambertMaterial({map:tex(256,256,g=>{g.fillStyle='#a09d98';g.fillRect(0,0,256,256);
  let s=77;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<5200;i++){g.fillStyle=r()<.5?'#0000001c':'#ffffff1f';g.fillRect(r()*256,r()*256,2,2)}})});
mats.curb=new THREE.MeshLambertMaterial({vertexColors:true});
for(const c of COMUNE_CORE.crossings)stripes(c,crossings);
SIDEWALK.build('centro',-450,-450,900,MAP.roads,[...MAP.buildings,...COMUNE_CORE.buildings],[...MAP.parking,...COMUNE_CORE.parking,PIAZZA.bays],crossings,[ROTATORIA.island,PIAZZA.block,PIAZZA.pavement]).forEach(f=>f());

/* ---- metropolitana: viadotto, terrapieni, stazione ---- */
const TA=[[-342.5,-76.5],[-285.5,-87],[-227.5,-101],[-173,-117.5],[-104,-141.5],[57.5,-200],[444,-338.5]];
const TB=[[-342.5,-80],[-286.5,-90.5],[-228.5,-104.5],[-174,-121],[-105.5,-145],[56.5,-203],[443,-342]];
const TC=TA.map((a,i)=>[(a[0]+TB[i][0])/2,(a[1]+TB[i][1])/2]),RH=6;
function offset(p,d){return p.map((a,i)=>{const u=p[Math.max(0,i-1)],v=p[Math.min(p.length-1,i+1)],l=Math.hypot(v[0]-u[0],v[1]-u[1]);return[a[0]-(v[1]-u[1])/l*d,a[1]+(v[0]-u[0])/l*d]})}
const lerp2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const west=[TC[0],TC[1],TC[2],TC[3],lerp2(TC[3],TC[4],.84)],east=[lerp2(TC[5],TC[6],.01),TC[6]];
for(const e of[west,east]){const [a,b,c,d]=[offset(e,-8),offset(e,-4.6),offset(e,4.6),offset(e,8)];
  for(let i=1;i<e.length;i++){const v=(p,j,y)=>[p[j][0],y,p[j][1]];
    quad('bank',v(a,i,0),v(a,i-1,0),v(b,i-1,RH-.4),v(b,i,RH-.4),'#e1dcbd');quad('bank',v(d,i-1,0),v(d,i,0),v(c,i,RH-.4),v(c,i-1,RH-.4),'#ebebca');quad('solid',v(c,i-1,RH-.4),v(c,i,RH-.4),v(b,i,RH-.4),v(b,i-1,RH-.4),'#8d857a')}
  for(const i of[0,e.length-1])for(const s of[0,1]){const q=[[a[i][0],0,a[i][1]],[d[i][0],0,d[i][1]],[c[i][0],RH-.4,c[i][1]],[b[i][0],RH-.4,b[i][1]]];s?quad('solid',q[0],q[1],q[2],q[3],'#a8a196'):quad('solid',q[1],q[0],q[3],q[2],'#a8a196')}
  addSolid([...a,...d.slice().reverse()],RH)}
const V0=west.at(-1),V1=east[0],Vl=Math.hypot(V1[0]-V0[0],V1[1]-V0[1]),Vd=[(V1[0]-V0[0])/Vl,(V1[1]-V0[1])/Vl],Vr=-Math.atan2(Vd[1],Vd[0]);
const VP=(t,o)=>[V0[0]+Vd[0]*t-Vd[1]*o,V0[1]+Vd[1]*t+Vd[0]*o];
{const m=VP(Vl/2,0);box(m[0],RH-.8,m[1],Vl,.8,9.6,Vr,'#b7b0a4');for(const o of[-4.9,4.9]){const q=VP(Vl/2,o);box(q[0],RH-.3,q[1],Vl,1.2,.25,Vr,'#c9c2b5')}}
const nearRoad=(x,z,m,t=5)=>MAP.roads.some(r=>r.t<t&&lineNear(x,z,r.p)[0]<r.w/2+m);
const underway=(x,z)=>nearRoad(x,z,.9)||inPoly(x,z,W);
for(const T of[TA,TB])for(let i=1;i<T.length;i++){const [a,b]=[T[i-1],T[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;for(const o of[-.72,.72])box((a[0]+b[0])/2-dz*o,RH-.2,(a[1]+b[1])/2+dx*o,l,.16,.1,-Math.atan2(dz,dx),'#5b4a42')}
MAP.platforms.forEach(p=>{const c=centroid(p.slice(0,-1)),[,qx,qz]=segNear(c[0],c[1],V0,V1),s=Math.sign((c[0]-qx)*-Vd[1]+(c[1]-qz)*Vd[0]),t=(c[0]-V0[0])*Vd[0]+(c[1]-V0[1])*Vd[1],[x,z]=VP(t,s*6.6);
  box(x,RH-.1,z,118,1.5,3.6,Vr,'#cfc8bb');box(x,RH+.68,z,118,.06,3.6,Vr,'#8f8a84');const e=VP(t,s*5);box(e[0],RH+.72,e[1],118,.05,.35,Vr,'#ffd23f');
  stationSide(VP,t-59,t+59,s,RH,underway);if(s>0)stationMasts(VP,t-59,t+59,RH,Vr)});
// parapetti del ponte sul Naviglio
const isBridge=(x,z)=>MAP.roads.some(r=>r.t!=6&&lineNear(x,z,r.p)[0]<r.w/2+2);
// L'impalcato chiude la parte inferiore dei ponti. Tienilo separato dagli
// edifici del centro, così il loro ingombro non si estende a Sant'Agata.
mats.deck=mats.solid;
function bridgeDeck(r,overWater,margin) {
  for(let i=1;i<r.p.length;i++){
    const [a,b]=r.p[i-1],[x,z]=r.p[i],cx=(a+x)/2,cz=(b+z)/2;
    const ry=Math.atan2(x-a,z-b),length=Math.hypot(x-a,z-b);
    if(!overWater(cx,cz)&&!(length<12&&(overWater(a,b)||overWater(x,z))))continue;
    box(cx,-.073,cz,r.w+margin,.306,length+.6,ry,'#80786e','deck');
    box(cx,-.245,cz,r.w+margin-.73,.094,length+.64,ry,'#706c61','deck');
  }
}
for(const r of MAP.roads)if(r.t===2||r.t===7)bridgeDeck(r,(x,z)=>inPoly(x,z,W),r.t===2?4.18:.1);
for(const r of COMUNE_ROADS)if(r.t<4)bridgeDeck(r,inCanal,.1);
MAP.roads.filter(r=>r.t==2).forEach(r=>{for(const s of[-1,1])along(r.p,1.5,s*(r.w/2+2),(x,z,ry)=>{if(inPoly(x,z,W)){box(x,.65,z,.18,1.1,1.6,ry,'#3f6b4f');const u=Math.sin(ry)*.8,v=Math.cos(ry)*.8;railing([x-u,z-v],[x+u,z+v],1.2,.1)}},.2)});

// Un palo non sta in mezzo a una ciclabile: si sposta di qualche passo lungo la strada, o verso il cordolo.
// dx,dz: verso della strada; ox,oz: verso l'esterno; ok: altri vincoli del posto
function offPath(x,z,dx,dz,ox,oz,roads,ok){
  for(const [k,s]of[[0,0],[2.5,0],[-2.5,0],[0,-1.2],[5,0],[-5,0]]){const X=x+dx*k+ox*s,Z=z+dz*k+oz*s;
    if(!roads.some(r=>r.t==6&&lineNear(X,Z,r.p)[0]<r.w/2+.25)&&ok(X,Z))return[X,Z]}
  return null;
}
/* ---- scritte ---- */
const label=(t,w,h,bg,fg,px=120)=>new THREE.MeshLambertMaterial({map:tex(Math.round(px*w/h),px,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=px*.04;g.strokeRect(px*.05,px*.05,W-px*.1,H-px*.1);g.fillStyle=fg;let s=px*.62;do{g.font=`800 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`;s*=.94}while(g.measureText(t).width>W*.9);g.textAlign='center';g.textBaseline='middle';g.fillText(t,W/2,H/2+px*.03)})});
function plate(x,y,z,ry,w,h,m){const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);q.position.set(x,y,z);q.rotation.y=ry;scene.add(q)}
function wallSign(x,z,t,w,h,y,bg,fg,only){let best=null;for(const b of only?[only]:MAP.buildings){if(b.canopy||!b.h||b.t&&!only)continue;b.p.forEach((a,j)=>{const c=b.p[(j+1)%b.p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<w)return;const d=segNear(x,z,a,c);if(!best||d[0]<best.d)best={d:d[0],a,c,l,t:d[3],b}})}
  if(!best||best.d>25)return;const {a,c,l}=best,tt=Math.max((w/2+.2)/l,Math.min(1-(w/2+.2)/l,best.t)),dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l,nx=dz,nz=-dx,X=a[0]+dx*l*tt,Z=a[1]+dz*l*tt;
  box(X+nx*.16,y,Z+nz*.16,w+.15,h+.15,.28,-Math.atan2(dz,dx),'#2a2f3a');plate(X+nx*.32,y,Z+nz*.32,Math.atan2(nx,nz),w,h,label(t,w,h,bg,fg))}
// attività presenti su OSM, con insegne generiche (niente marchi)
for(const [x,z,t,bg] of[[-44,-97,'GELATERIA','#e2688a'],[-97,-90,'PANETTERIA','#b9772d'],[88,3,'BAR','#c7402d'],[62,123,'BAR','#2b5f93'],[215,31,'PUB','#2f5d3a'],[187,46,'PIZZERIA','#c7402d'],[40,76,'MACELLERIA','#a33131'],[47,92,'PANIFICIO','#b9772d'],[59,65,'BANCA','#23557a'],[53,101,'EDICOLA','#d98a1f'],[49,152,'FRUTTA E VERDURA','#3f8b4a'],[-193,138,'POSTE','#d9b21f'],[-88,-148,'TABACCHI','#23365e']])wallSign(x,z,t,4,.75,3.35,bg,'#fff');
// targhe delle vie
const done={};MAP.roads.forEach(r=>{if(r.n<0||r.t>3||r.giro)return;const nm=MAP.names[r.n];for(const e of[0,1]){const a=e?r.p.at(-1):r.p[0],b=e?r.p.at(-2):r.p[1];if((done[nm]||0)>=3||Math.abs(a[0])>290||Math.abs(a[1])>225)continue;const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<14)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,o=r.w/2+1.7;const at=offPath(a[0]+dx*9-dz*o,a[1]+dz*9+dx*o,dx,dz,-dz,dx,MAP.roads,(x,z)=>!nearRoad(x,z,.3)&&!PIAZZA.inside(x,z)&&!solids.some(s=>inPoly(x,z,s.p)));if(!at)continue;const [x,z]=at;done[nm]=(done[nm]||0)+1;
  box(x,1.45,z,.1,2.9,.1,0,'#6b7078');posts.push([x,z,.15]);const w=Math.max(1.8,nm.length*.115),ry=Math.atan2(dx,dz),m=label(nm,w,.42,'#f6f3ea','#1f3f86',96);plate(x+dx*.07,2.7,z+dz*.07,ry,w,.42,m);plate(x-dx*.07,2.7,z-dz*.07,ry+Math.PI,w,.42,m)}});
for(const [x,y,z,ry,w,h,t]of SIGNS)plate(x,y,z,ry,w,h,label(t,w,h,'#f4f2ea','#23282d'));
// totem e insegna della metro
{const [x,z]=[-69,-128];box(x,2.6,z,.35,5.2,.35,0,'#40464f');box(x,4.6,z,1.7,1.7,.3,.5,'#c7402d');const m=label('METRO',1.6,1.6,'#c7402d','#fff');for(const s of[0,Math.PI])plate(x+Math.sin(.5+s)*.17,4.6,z+Math.cos(.5+s)*.17,.5+s,1.6,1.6,m);posts.push([x,z,.4]);
 const c=VP(Vl/2-6,9.3),d=Math.atan2(-Vd[1],Vd[0]);plate(c[0],RH+.55,c[1],d,11,.95,label("CASSINA DE' PECCHI",11,.95,'#2f8f57','#fff'));const c2=VP(Vl/2+10,-9.3);plate(c2[0],RH+.55,c2[1],d+Math.PI,11,.95,label("CASSINA DE' PECCHI",11,.95,'#2f8f57','#fff'))}

/* ---- alberi, lampioni, panchine, auto in sosta ---- */
const free=(x,z,m)=>!nearRoad(x,z,m,7)&&!inPoly(x,z,W)&&!solids.some(s=>x>s.bb[0]-m&&x<s.bb[2]+m&&z>s.bb[1]-m&&z<s.bb[3]+m&&(inPoly(x,z,s.p)||lineNear(x,z,[...s.p,s.p[0]])[0]<m));
const trees=MAP.trees.filter(t=>free(t[0],t[1],.8));
MAP.green.forEach(g=>{if(g.t=='p')return;const xs=g.p.map(a=>a[0]),zs=g.p.map(a=>a[1]),n=Math.min(60,Math.abs(area(g.p))/95);for(let i=0;i<n;i++){const x=Math.min(...xs)+rnd()*(Math.max(...xs)-Math.min(...xs)),z=Math.min(...zs)+rnd()*(Math.max(...zs)-Math.min(...zs));if(Math.abs(x)<330&&Math.abs(z)<250&&inPoly(x,z,g.p)&&free(x,z,1.6)&&!trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<5))trees.push([x,z])}});
viale.forEach(r=>along(r.p,11,r.w/2+3.6,(x,z)=>{if(free(x,z,1.2)&&!trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<5))trees.push([x,z])}));
// Gli alberi inventati e quelli della vecchia mappa non si piantano più, ma le loro undici estrazioni restano,
// così auto in sosta, traffico e passanti mantengono le stesse posizioni.
trees.forEach(()=>{for(let i=0;i<11;i++)rnd()});
// Le piante messe a mano lungo via Roma e via Mazzini lasciano libera la ciclabile
for(const t of[...ROMA_TREES,...MAZZINI_TREES])for(const r of MAP.roads){if(r.t!=6)continue;
  const near=lineNear(t[0],t[1],r.p),gap=r.w/2+.55-near[0];if(gap<=0)continue;
  const a=r.p[near.at(-1)-1],b=r.p[near.at(-1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,s=(t[0]-a[0])*nx+(t[1]-a[1])*nz<0?-1:1;
  for(const k of[s*gap,-s*(gap+2*near[0])]){const x=t[0]+nx*k,z=t[1]+nz*k;if(!nearRoad(x,z,.6)&&!solids.some(q=>inPoly(x,z,q.p))){t[0]=x;t[1]=z;break}}}
// Alberi veri (alberi.js): posizione, altezza e tinta dalla foto aerea e dalla mappa delle chiome.
// Dove le piante sono già state messe a mano dalle fotografie restano quelle.
const REAL_TREES=(()=>{
  const bin=atob(ALBERI_VERI),view=new DataView(Uint8Array.from(bin,c=>c.charCodeAt(0)).buffer),out=[];
  const near=[...ROMA_TREES,...MAZZINI_TREES,...CEDARS,...PIAZZA.trees],[rx,rz]=ROTATORIA.C;
  for(let i=0,n=view.byteLength/8;i<n;i++){
    const x=view.getInt16(8*i,true)/5,z=view.getInt16(8*i+2,true)/5,h=view.getUint8(8*i+4)/10;
    if(PIAZZA.inside(x,z)||Math.hypot(x-rx,z-rz)<26.4||near.some(t=>Math.abs(t[0]-x)<4&&Math.abs(t[1]-z)<4))continue;
    const k=(i*7919)%97/97,q=(i*5737)%89/89,scale=(h/5.7)**.8,c=j=>view.getUint8(8*i+j)/150*.95;
    out.push({x,z,scale,model:i%8,angle:i*2.4,width:.9+k*.2,depth:.9+q*.2,height:h/(5.7*scale),
      leaf:new THREE.Color().setRGB(c(5),c(6),c(7)),wood:new THREE.Color(.84+k*.24,.95,.82+q*.2)});
  }
  return out;
})();
// I tronchi fermano persone e auto solo vicino al giocatore: undicimila insieme rallenterebbero ogni urto
const trunkPosts=REAL_TREES.map(t=>[t.x,t.z,.16+.1*t.scale]);
let plantedAt=null,planted=new Set();
function plantPosts(x,z){
  if(plantedAt&&Math.hypot(plantedAt[0]-x,plantedAt[1]-z)<60)return;
  plantedAt=[x,z];let n=0;for(const p of posts)if(!planted.has(p))posts[n++]=p;posts.length=n;postsNear.redo();
  planted=new Set(trunkPosts.filter(p=>Math.abs(p[0]-x)<330&&Math.abs(p[1]-z)<330));posts.push(...planted);
}
plantPosts(0,0);
const underTree=(x,z)=>REAL_TREES.some(t=>Math.abs(t.x-x)<1.6&&Math.abs(t.z-z)<1.6);
const treeSites=[...REAL_TREES,
...[...ROMA_TREES,...MAZZINI_TREES].map(([x,z,scale,model,c],i)=>{
  posts.push([x,z,.35]);
  return {x,z,scale,model,angle:i*1.7,width:1,depth:1,height:1,
    leaf:new THREE.Color(...c),wood:new THREE.Color(.8,.78,.76)};
}),
...CEDARS.map(([x,z,scale],i)=>{
  posts.push([x,z,.6]);
  return {x,z,scale,model:8,angle:i*2.1,width:1,depth:1,height:1,
    leaf:new THREE.Color(1,1,1),wood:new THREE.Color(.8,.78,.76)};
}),
...PIAZZA.trees.map(([x,z,scale,model,c=[1,1,1]],i)=>{
  posts.push([x,z,model==8?.6:.35]);
  return {x,z,scale,model,angle:i*2.3,width:1,depth:1,height:1,
    leaf:new THREE.Color(...c),wood:new THREE.Color(.8,.78,.76)};
})];
MAP.roads.filter(r=>r.t<4&&!r.bare&&!r.giro).forEach((r,i)=>along(r.p,30,(i%2?1:-1)*(r.w/2+1.9),(X,Z,ry,dx,dz)=>{const e=i%2?1:-1,at=offPath(X,Z,dx,dz,-dz*e,dx*e,MAP.roads,(x,z)=>!(Math.abs(x)>450||Math.abs(z)>262||nearRoad(x,z,.2)||PIAZZA.inside(x,z)||inPoly(x,z,W)||solids.some(s=>inPoly(x,z,s.p))));if(!at)return;const [x,z]=at;box(x,2.9,z,.13,5.8,.13,0,'#4a5059');box(x+dz*e*.6,5.8,z-dx*e*.6,1.5,.1,.14,ry,'#4a5059');ORA.lamp(x+dz*e*1.2,5.7,z-dx*e*1.2);posts.push([x,z,.18])}));
for(let i=0;i<7;i++){const t=(i+.5)/7,x=-31.5+t*63+3.4,z=-114.5+t*126.5-1.6;if(free(x,z,.6)){box(x,.48,z,.5,.08,1.8,.456,'#9a6a42');box(x+.25,.8,z-.1,.07,.45,1.8,.456,'#9a6a42');posts.push([x,z,.6])}}
const CARC=['#a3201f','#eceeed','#27476f','#1b1d21','#8d9297','#e4e5e2','#565b61'];
const PARKED=[],vacantBays=[]; // i modelli delle auto vengono scelti in drive.js
MAP.parking.forEach(p=>{const q=p.slice();let bi=0,bl=0;for(let i=1;i<q.length;i++){const l=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);if(l>bl){bl=l;bi=i}}const e=[q[bi-1],q[bi]],s=area(p)>0?1:-1;
  along(e,2.9,s*3.1,(x,z,ry,dx,dz)=>{const c=[x,z],r=ry+Math.PI/2;if(!underTree(x,z))for(const m of[-1.35,1.35])flat([[x+dx*m-dz*2.3-dx*.06,z+dz*m+dx*2.3-dz*.06],[x+dx*m-dz*2.3+dx*.06,z+dz*m+dx*2.3+dz*.06],[x+dx*m+dz*2.3+dx*.06,z+dz*m-dx*2.3+dz*.06],[x+dx*m+dz*2.3-dx*.06,z+dz*m-dx*2.3-dz*.06]],.1,'#e9e6dc');
    const taken=rnd()<.55;
    if(Math.abs(x)<310&&inPoly(x,z,p)&&free(x,z,1.6)&&!underTree(x,z)){
      if(taken)PARKED.push([x,z,r+(rnd()<.5?Math.PI:0)]);
      else vacantBays.push({x,z,lot:p});
    }
  });
});

/* ---- mesh finali ---- */
const toMesh=(b,m)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));if(b.o)g.setAttribute('casa',new THREE.Uint16BufferAttribute(b.o,1));return new THREE.Mesh(g,m)};
furnishMazzini();placeSignals();furnishSigns();ROTATORIA.furnish();PIAZZA.furnish();
for(const [p,h]of rails){addSolid(p,h);solids.at(-1).yard=true}
const surfaces={};
// Le superfici più pesanti si dividono in riquadri, così fuori campo e fuori dall'ombra non si disegnano
function cells(b,size){
  const out=new Map(),n=b.p.length/9,p=b.p;
  for(let t=0,i=0;t<n;t++,i+=9){
    const key=Math.floor((p[i]+p[i+3]+p[i+6])/3/size)+','+Math.floor((p[i+2]+p[i+5]+p[i+8])/3/size),c=out.get(key);
    c?c.push(t):out.set(key,[t]);
  }
  const copy=(from,list,k,to)=>{let j=0;for(const t of list)for(let i=t*k,e=i+k;i<e;i++)to[j++]=from[i];return to};
  return [...out.values()].map(l=>({p:copy(p,l,9,new Float32Array(9*l.length)),n:copy(b.n,l,9,new Float32Array(9*l.length)),u:copy(b.u,l,6,new Float32Array(6*l.length)),
    c:copy(b.c,l,9,new Float32Array(9*l.length)),...(b.o?{o:copy(b.o,l,3,new Uint16Array(3*l.length))}:{})}));
}
for(const k in buckets){
  if(k==='solid'||k==='walk'||k==='curb'){
    for(const c of cells(buckets[k],k==='solid'?100:140)){const m=toMesh(c,mats[k]);m.receiveShadow=true;m.castShadow=k==='solid';scene.add(m)}
    delete buckets[k];continue;
  }
  const m=toMesh(buckets[k],mats[k]);
  if(k==='lawn'||k==='bank'||k==='ground')surfaces[k]=m;
  m.receiveShadow=true;m.castShadow=k!=='ground'&&k!=='lawn'&&k!=='rail'&&k!=='iron'&&k!=='net'&&!k.startsWith('bars')&&k!=='contact';
  scene.add(m);delete buckets[k];
}
// La città costruita fin qui non si muove: three.js non deve ricalcolarne la posizione a ogni fotogramma
scene.traverse(o=>{if(o.isMesh){o.updateMatrix();o.matrixAutoUpdate=false}});
