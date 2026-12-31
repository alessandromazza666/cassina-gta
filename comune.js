// Il resto del comune, da comune-data.js (OpenStreetMap). Il centro, un quadrato di 900 metri attorno
// a 0,0, lo costruisce world.js; qui si preparano i dati e, sotto, i riquadri che si caricano
// attorno al giocatore. Le facciate sono generiche: di vero ci sono pianta, posizione e strade.
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};
const COMUNE_BOUND=pairs(COMUNE.bound),COMUNE_RING=[...COMUNE_BOUND,COMUNE_BOUND[0]],TRACK='#a3936c';
const TILE=225,HALF=450,inCore=(x,z)=>Math.abs(x)<HALF&&Math.abs(z)<HALF,tileKeyOf=(x,z)=>Math.floor(x/TILE)+','+Math.floor(z/TILE);
{const base=MAP.names.length;MAP.names.push(...COMUNE.names);
 for(const r of COMUNE.roads){if(r[1]>=0){const old=MAP.names.indexOf(COMUNE.names[r[1]]);r[1]=old<base?old:r[1]+base}}}
// Taglia una polilinea sui bordi dei riquadri: ogni pezzo sta in uno solo
function cutByTiles(p){
  const out=[];
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],ts=[0,1];
    for(const k of[0,1]){const u=Math.min(a[k],b[k]),v=Math.max(a[k],b[k]);for(let g=Math.ceil(u/TILE)*TILE;g<v;g+=TILE)if(g>u)ts.push((g-a[k])/(b[k]-a[k]))}
    ts.sort((x,y)=>x-y);
    for(let j=1;j<ts.length;j++){if(ts[j]-ts[j-1]<1e-6)continue;const q=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],u=q(ts[j-1]),v=q(ts[j]),m=q((ts[j]+ts[j-1])/2),key=inCore(...m)?'centro':tileKeyOf(...m),last=out.at(-1);
      last&&last.key===key?last.p.push(v):out.push({key,p:[u,v]})}}
  return out;
}
const TOWN_W={1:9,2:7,3:6.5,4:4.5,6:2.6,7:2.8};
const COMUNE_ROADS=COMUNE.roads.map(([k,n,p])=>({t:k%10,n,bare:k>9,w:TOWN_W[k%10],p:pairs(p)}));
// Il vialetto lungo il palazzo a est di via Kennedy correva a filo del muro: passa due metri più in là
for(const r of COMUNE_ROADS)if(r.t==6&&r.p.some(q=>q[0]==353.8&&q[1]==-122.5)&&r.p.some(q=>q[0]==305.9&&q[1]==-100.9))
  r.p=r.p.flatMap(q=>q[0]==302.8?[[301.2,-96.4]]:q[0]==305.9?[[305,-103.1],[327,-112.9]]:[q]);
// L'androne di via Garibaldi: strada privata larga 3,5 metri che passa sotto due corpi di fabbrica
const androne=r=>r.n>=0&&MAP.names[r.n]=='Via Giuseppe Garibaldi'&&r.p.every(q=>q[1]>137);
for(const r of COMUNE_ROADS)if(androne(r))Object.assign(r,{w:3.5,bare:true});
// Il vialetto dietro la casa di via Roma passava attraverso la casa: si ferma al muro
for(const r of COMUNE_ROADS)if(r.t==4){const e=r.p.at(-1);if(e[0]==75.3&&e[1]==156)r.p[r.p.length-1]=[58,163.1]}
const COMUNE_BUILDINGS=COMUNE.buildings.map(([kind,fl,id,p])=>{p=pairs(p);let s=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]});if(s<0)p.reverse();
  // m: altezza misurata dalla Regione, dove c'è; i piani si ricavano da quella
  const m=heightOf(id);if(m&&(kind<2||kind==7))fl=storeys(m).fl;
  return{kind,fl,id,p,m,size:Math.abs(s/2),c:[p.reduce((t,a)=>t+a[0],0)/p.length,p.reduce((t,a)=>t+a[1],0)/p.length]}});
// Ciclabili e vialetti si fermano al muro: i tratti che la mappa fa passare sotto un edificio (portici, passaggi) nel gioco
// finirebbero dentro la muratura
{const next=[];
 for(const r of COMUNE_ROADS){
  if(r.t!=6&&r.t!=4||androne(r)){next.push(r);continue}
  const xs=r.p.map(a=>a[0]),zs=r.p.map(a=>a[1]),bb=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
  const walls=[...COMUNE_BUILDINGS,...MAP.buildings].filter(b=>b.kind!=5&&!b.canopy&&b.p.some(a=>a[0]>=bb[0])&&b.p.some(a=>a[0]<=bb[2])&&b.p.some(a=>a[1]>=bb[1])&&b.p.some(a=>a[1]<=bb[3]));
  if(!walls.length){next.push(r);continue}
  const within=(x,z)=>walls.some(({p})=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!=(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c});
  const parts=[];let run=null,cut=false;
  for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],dx=b[0]-a[0],dz=b[1]-a[1],ts=[0,1];
    for(const {p} of walls)p.forEach((c,k)=>{const d=p[(k+1)%p.length],ex=d[0]-c[0],ez=d[1]-c[1],q=dx*ez-dz*ex;if(Math.abs(q)<1e-9)return;
      const t=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/q,u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/q;if(t>0&&t<1&&u>=0&&u<=1)ts.push(t)});
    ts.sort((x,y)=>x-y);const at=t=>t==0?a:t==1?b:[a[0]+dx*t,a[1]+dz*t];
    for(let k=1;k<ts.length;k++){if(ts[k]-ts[k-1]<1e-6)continue;const m=at((ts[k]+ts[k-1])/2);
      if(within(...m)){run=null;cut=true}else if(run)run.push(at(ts[k]));else parts.push(run=[at(ts[k-1]),at(ts[k])])}}
  if(!cut){next.push(r);continue}
  for(const p of parts){let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(l>1.5)next.push({...r,p})}
 }
 COMUNE_ROADS.splice(0,COMUNE_ROADS.length,...next)}
const COMUNE_TREES=pairs(COMUNE.trees);
const COMUNE_AREAS=COMUNE.areas.map(([k,p])=>{p=pairs(p);const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);return{k,p,bb:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]}});
const COMUNE_CROSSINGS=[];for(let i=0;i<COMUNE.crossings.length;i+=4){const [x,z,a,t]=COMUNE.crossings.slice(i,i+4);COMUNE_CROSSINGS.push({x:x/10,z:z/10,a:a*Math.PI/180,w:TOWN_W[t]})}
const PIECES=new Map(); // riquadro -> tratti di strada
for(const r of COMUNE_ROADS)for(const {key,p} of cutByTiles(r.p)){if(!PIECES.has(key))PIECES.set(key,[]);PIECES.get(key).push({...r,p})}
const COMUNE_CORE={roads:PIECES.get('centro'),buildings:COMUNE_BUILDINGS.filter(b=>inCore(...b.c)&&b.kind!=5).map(b=>({p:b.p,fl:b.fl})),
  parking:COMUNE_AREAS.filter(a=>a.k==5&&inCore((a.bb[0]+a.bb[2])/2,(a.bb[1]+a.bb[3])/2)).map(a=>a.p),crossings:COMUNE_CROSSINGS.filter(c=>inCore(c.x,c.z))};

/* ---- Naviglio ---- */
const CANAL=[];for(let i=0;i<COMUNE.water.length;i+=3)CANAL.push(COMUNE.water.slice(i,i+3).map(v=>v/10));
// Sponda nord e sponda sud a una certa x; null nel tratto centrale, che ha la sua sagoma
function canalAt(x){
  if(x>-316&&x<450||x<CANAL[0][0]||x>CANAL.at(-1)[0])return null;
  let i=1;while(CANAL[i][0]<x)i++;const a=CANAL[i-1],b=CANAL[i],t=(x-a[0])/(b[0]-a[0]);return[a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}
const inCanal=(x,z)=>{const c=canalAt(x);return!!c&&z>c[0]&&z<c[1]};
// Alcuni prati del tratto ovest, semplificati separatamente, sporgono
// di pochi centimetri o metri sopra l'acqua. Fermali dietro il cordolo.
for(const a of COMUNE_AREAS)if(a.k===0&&a.bb[2]<-316){
  for(const p of a.p){
    const c=canalAt(p[0]);
    if(c && p[1]>c[0]-.2 && p[1]<c[0]+2)p[1]=c[0]-.2;
  }
}
// Terreno di un rettangolo, con il canale scavato dove passa
function bankedGround(x0,x1,z0,z1){
  const xs=[x0,...CANAL.map(c=>c[0]).filter(x=>x>x0&&x<x1),x1],soil='#a5a374',at=x=>canalAt(Math.min(Math.max(x,x0+.001),x1-.001)),cl=z=>Math.max(z0,Math.min(z1,z));
  const hit=xs.some(x=>{const c=at(x);return c&&c[1]>z0&&c[0]<z1});
  if(!hit){flat([[x0,z0],[x1,z0],[x1,z1],[x0,z1]],0,soil,'ground',[],1);return}
  // Un taglio anche dove la riva attraversa un bordo orizzontale:
  // limitare solo gli estremi del trapezio coprirebbe l'acqua in curva.
  const cuts=[];
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],A=at(a),B=at(b);
    if(!A||!B)continue;
    for(const k of [0,1])for(const z of [z0,z1]){
      if((A[k]-z)*(B[k]-z)<0)cuts.push(a+(b-a)*(z-A[k])/(B[k]-A[k]));
    }
  }
  xs.push(...cuts);xs.sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],A=at(a),B=at(b);
    if(b-a<1e-6)continue;
    if(!A||!B){flat([[a,z0],[b,z0],[b,z1],[a,z1]],0,soil,'ground',[],1);continue}
    const n=[cl(A[0]),cl(B[0])],s=[cl(A[1]),cl(B[1])];
    if(n[0]>z0||n[1]>z0)flat([[a,z0],[b,z0],[b,n[1]+.001],[a,n[0]+.001]],0,soil,'ground',[],1);
    if(s[0]<z1||s[1]<z1)flat([[a,s[0]-.001],[b,s[1]-.001],[b,z1],[a,z1]],0,soil,'ground',[],1);
  }
  // Il pelo dell'acqua e i due argini proseguono senza tagli in naviglio.js.
}
// Strisce pedonali da OSM: punto, direzione e larghezza della strada
function stripes({x,z,a,w},drops){
  const dx=Math.sin(a),dz=Math.cos(a),n=Math.floor((w-1)/2);
  for(let q=-n;q<=n;q++){const X=x-dz*q,Z=z+dx*q;flat([[X-dx*1.6-dz*.27,Z-dz*1.6+dx*.27],[X+dx*1.6-dz*.27,Z+dz*1.6+dx*.27],[X+dx*1.6+dz*.27,Z+dz*1.6-dx*.27],[X-dx*1.6+dz*.27,Z-dz*1.6-dx*.27]],.155,'#f4f1e6')}
  if(drops)for(const s of[-1,1])drops.push([x-dz*s*(w/2+.4),z+dx*s*(w/2+.4)]);
}
