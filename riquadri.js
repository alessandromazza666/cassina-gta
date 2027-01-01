// Riquadri del comune: si costruiscono attorno al giocatore, un passo per fotogramma, e si liberano
// quando la foschia li ha già coperti.
const TOWN=(()=>{
  /* ---- facciate in più e tinte ---- */
  Object.assign(STY,{
    shed(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#00000012';for(let x=0;x<256;x+=16)g.fillRect(x,0,3,256);g.fillStyle='#0002';g.fillRect(0,238,256,18);
      glass(g,0,34,256,38);g.fillStyle='#e8e6df';for(let x=0;x<256;x+=64)g.fillRect(x,32,4,42);g.fillStyle='#7d858c';g.fillRect(146,112,88,144);g.fillStyle='#0002';for(let y=116;y<256;y+=12)g.fillRect(146,y,88,3)},
    cascina(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#0000001a';g.fillRect(0,222,256,34);
      for(const x of[34,168]){g.fillStyle='#ece2cb';g.fillRect(x-5,36,64,72);glass(g,x,42,54,60);g.fillStyle='#5d4a36';g.fillRect(x-4,38,14,68);g.fillRect(x+44,38,14,68)}
      g.fillStyle='#4c3a2c';g.beginPath();g.moveTo(26,256);g.lineTo(26,176);g.arc(66,176,40,Math.PI,0);g.lineTo(106,256);g.fill();g.fillStyle='#ece2cb';g.fillRect(166,164,58,66);glass(g,172,170,46,54)},
    chiesa(g,c){g.fillStyle=c;g.fillRect(0,0,256,256);g.fillStyle='#ffffff50';g.fillRect(0,0,26,256);g.fillRect(0,0,256,16);g.fillStyle='#0002';g.fillRect(0,232,256,24);
      g.fillStyle='#efe8d8';g.beginPath();g.arc(140,92,44,Math.PI,0);g.lineTo(184,190);g.lineTo(96,190);g.fill();g.fillStyle='#33475a';g.beginPath();g.arc(140,92,34,Math.PI,0);g.lineTo(174,182);g.lineTo(106,182);g.fill()}
  });
  const HOME=PAL.villa,FLATS=[...PAL.condo.map(c=>['condo',c]),...PAL.brick.map(c=>['brick',c])],SHED=['#c9ccca','#b9bfc4','#d8d3c6'],FARM=['#d9c39a','#c98a62','#e0d3b4'],CHURCH='#ddd3bd',TILES=['#a4583a','#b5532f','#97492f'];
  // Edifici visti nelle foto Mapillary o nei video: colori e piani letti lì (chiave: id OSM)
  const SEEN={371737612:[3,'condo','#d09642'],371737620:[3,'villa','#cf9848'],371737616:[2,'villa','#e7e0cc'],371737608:[3,'brick','#b5654a'],371737617:[1,'brick','#aa5a42'],
    167577947:[4,'brick','#bb6b4d'],965542954:[3,'brick','#bb6b4d'],965542953:[5,'brick','#bb6b4d'],965154412:[2,'villa','#e2b39c'],965154413:[2,'villa','#cd9470'],965154414:[3,'villa','#d98f8b'],
    591409096:[4,'condo','#e6d48c'],591409097:[4,'condo','#e6d48c'],591409098:[3,'condo','#e6d48c'],591409103:[4,'condo','#e6d48c']};
  // Le tinte si preparano ora, così materials.js può metterci intonaco e mattoni
  for(const c of HOME){fac('villa',c);fac('door',c)}
  for(const [s,c]of FLATS){fac(s,c);fac('door',c)}
  for(const [,s,c]of Object.values(SEEN)){fac(s,c);fac('door',c)}
  const BLUE=731069917; // capannone bianco con fascia blu, visto in fondo a via Roma
  fac('shed','#e6e8ea');for(const c of SHED)fac('shed',c);for(const c of FARM)fac('cascina',c);fac('chiesa',CHURCH);

  /* ---- edifici ---- */
  function hall(p,H,k,step){
    p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)return;const n=Math.max(1,Math.round(l/step));
      quad(k,[c[0],0,c[1]],[a[0],0,a[1]],[a[0],H,a[1]],[c[0],H,c[1]],'#fff',[[0,0],[n,0],[n,1],[0,1]]);edges.push(a[0],0,a[1],a[0],H,a[1])});
    addSolid(p,H);
  }
  const roofed=(p,H,wall,tile,depth)=>roofOver(p,H,{strip:p.length!=4,depth,tile,wall});
  for(const b of COMUNE_BUILDINGS)numbered(b,()=>{}); // il numero serve anche a chi non è ancora disegnato
  const building=b=>numbered(b,()=>draw(b));
  function draw(b){
    // Altezza misurata dalla Regione dove c'è (b.m). I piani letti nelle foto restano, se tornano con la misura
    const {p,kind,id}=b,s=id%9973,real=SEEN[id],of=a=>a[s%a.length];
    if(real||kind==0||kind==1||kind==7||kind==8&&b.m>4.5){
      const meas=storeys(b.m,real&&real[0]);
      const [fl,style,color]=real||(kind==8?[meas.fl,'villa',of(HOME)]:kind==0&&b.fl<4?[b.fl,'villa',of(HOME)]:kind==7?[b.fl,...FLATS[5+s%3]]:[b.fl,...of(FLATS)]);
      raise({p,t:''},0,{fl,style,color,own:true,seed:s+1,rail:style=='brick'?'#d9cdb8':['#a65f3f','#54504c','#e9e4d6'][s%3],pitch:TILES[s%3]},meas);return}
    if(kind==2){const H=b.m||5.5+s%3*1.2;hall(p,H,'shed'+(id==BLUE?'#e6e8ea':of(SHED)),8);flat(p,H+.02,'#a7a8a4','tetto');
      p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);box((a[0]+c[0])/2,H+.1,(a[1]+c[1])/2,l+.3,id==BLUE?2.4:.6,.3,-Math.atan2(c[1]-a[1],c[0]-a[0]),id==BLUE?'#2860a8':'#8d9397')});return}
    if(kind==3){const H=b.m||6.2,c=of(FARM);hall(p,H,'cascina'+c,7);roofed(p,H,c,TILES[s%3],9);return}
    if(kind==4){const H=b.m||(b.size>250?11:6);hall(p,H,'chiesa'+CHURCH,6);roofed(p,H,CHURCH,TILES[0],14);return}
    if(kind==5){slab(p,4.4,4.8,'#d5d7d6');p.forEach(a=>{const x=a[0]+(b.c[0]-a[0])*.08,z=a[1]+(b.c[1]-a[1])*.08;box(x,2.2,z,.3,4.4,.3,0,'#9aa0a3');tilePosts.push([x,z,.3])});return}
    if(kind==6){const r=Math.sqrt(b.size/Math.PI),q=[];for(let i=0;i<14;i++)q.push([b.c[0]+r*Math.cos(i*Math.PI/7),b.c[1]+r*Math.sin(i*Math.PI/7)]);slab(q,0,9,'#cfd3d4');addSolid(q,9);return}
    const H=b.m||2.6;hall(p,H,'door'+of(HOME),4.5);flat(p,H+.05,'#8b8780','tetto');
  }

  /* ---- ferrovia oltre il tratto della stazione: terrapieno, aperto dove passa una strada ---- */
  const RAIL=[pairs(COMUNE.rail[0]).reverse(),pairs(COMUNE.rail[1])],banks=[];
  for(const line of RAIL)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),holes=[];
    for(const r of COMUNE_ROADS)for(let j=1;j<r.p.length;j++){const u=r.p[j-1],v=r.p[j],dx=b[0]-a[0],dz=b[1]-a[1],ex=v[0]-u[0],ez=v[1]-u[1],k=dx*ez-dz*ex;if(!k)continue;
      const t=((u[0]-a[0])*ez-(u[1]-a[1])*ex)/k,q=((u[0]-a[0])*dz-(u[1]-a[1])*dx)/k;if(q<0||q>1||t<-.02||t>1.02)continue;
      const m=(r.w/2+1.6+8*Math.abs((dx*ex+dz*ez)/k*1))/l;if(Math.abs((dx*ex+dz*ez)/(l*Math.hypot(ex,ez)))<.9)holes.push([Math.max(0,t-Math.min(m,14/l)),Math.min(1,t+Math.min(m,14/l))])}
    holes.sort((x,y)=>x[0]-y[0]);let t=0;const add=(t0,t1,open)=>{if((t1-t0)*l>.4)banks.push({a:lerp2(a,b,t0),b:lerp2(a,b,t1),open,from:t0==0&&i>1&&!open,line})};
    for(const [u,v]of holes){if(v<=t)continue;if(u>t)add(t,u,false);add(Math.max(u,t),v,true);t=v}add(t,1,false);
  }
  function railPiece({a,b,open}){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,ry=-Math.atan2(dz,dx),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],at=(q,o,e=0)=>[q[0]-dz*o+dx*e,q[1]+dx*o+dz*e];
    if(open){box(m[0],RH-.8,m[1],l+.4,.8,9.6,ry,'#b7b0a4');for(const o of[-4.9,4.9]){const q=at(m,o);box(q[0],RH-.3,q[1],l+.4,1.2,.25,ry,'#c9c2b5')}}
    else{const e=.35,[A,B,C,E]=[-8,-4.6,4.6,8].map(o=>[at(a,o,-e),at(b,o,e)]),v=(q,y)=>[q[0],y,q[1]],T=RH-.4;
      quad('bank',v(A[1],0),v(A[0],0),v(B[0],T),v(B[1],T),'#e1dcbd');quad('bank',v(E[0],0),v(E[1],0),v(C[1],T),v(C[0],T),'#ebebca');quad('solid',v(C[0],T),v(C[1],T),v(B[1],T),v(B[0],T),'#8d857a');
      quad('solid',v(E[0],0),v(A[0],0),v(B[0],T),v(C[0],T),'#a8a196');quad('solid',v(A[1],0),v(E[1],0),v(C[1],T),v(B[1],T),'#a8a196');
      addSolid([A[0],A[1],E[1],E[0]],RH)}
    for(const o of[-2.47,-1.03,1.03,2.47]){const q=at(m,o);box(q[0],RH-.2,q[1],l+.3,.16,.1,ry,'#5b4a42')}
  }

  /* ---- un riquadro ---- */
  const AREA=[['#fff','lawn',.03],['#8f8a5c','ground',.03,1],['#dfe8c4','lawn',.035],['#9d9a62','ground',.012,1],['#c9e0b4','lawn',.045],['#77767c','ground',.06,3]];
  function areaMesh(a,i){const [c,k,y,kind]=AREA[a.k];flat(a.p,y+i%9*.0015,a.k==3&&i%2?'#8c9358':c,k,[],kind||0)}
  const signs=new Map(),signFor=n=>{if(!signs.has(n)){const w=Math.max(1.8,MAP.names[n].length*.115);signs.set(n,[w,label(MAP.names[n],w,.42,'#f6f3ea','#1f3f86',56)])}return signs.get(n)};
  let tilePosts=[],plates=[];
  const byTile=(list,at)=>{const m=new Map();for(const v of list){const k=tileKeyOf(...at(v));if(!m.has(k))m.set(k,[]);m.get(k).push(v)}return m};
  const BUILD=byTile(COMUNE_BUILDINGS,b=>b.c),BANK=byTile(banks,b=>[(b.a[0]+b.b[0])/2,(b.a[1]+b.b[1])/2]);
  const small=COMUNE_AREAS.filter(a=>Math.max(a.bb[2]-a.bb[0],a.bb[3]-a.bb[1])<=TILE),AREAS=byTile(small,a=>[(a.bb[0]+a.bb[2])/2,(a.bb[1]+a.bb[3])/2]);
  const DASH='#f4f1e6';
  function surface(i,j,key){
    const x0=i*TILE,z0=j*TILE,core=inCore(x0+1,z0+1),roads=core?[]:PIECES.get(key)||[];
    if(!core)bankedGround(x0,x0+TILE,z0,z0+TILE);
    (AREAS.get(key)||[]).forEach((a,n)=>areaMesh(a,n));(BANK.get(key)||[]).forEach(railPiece);
    for(const r of roads){const [y,c]=r.t==7?[.095,TRACK]:r.t==6?[.105,'#b5694f']:r.t==4?[.115,'#6a6a72']:[.125,'#565862'];ribbon(r.p,r.w,y,c);
      if(r.t<3)along(r.p,7,0,(x,z,ry,dx,dz)=>flat([[x-dx*1.5-dz*.08,z-dz*1.5+dx*.08],[x+dx*1.5-dz*.08,z+dz*1.5+dx*.08],[x+dx*1.5+dz*.08,z+dz*1.5-dx*.08],[x-dx*1.5+dz*.08,z-dz*1.5-dx*.08]],.15,DASH))}
  }
  const around=(x0,z0,m,bb)=>bb[0]<x0+TILE+m&&bb[2]>x0-m&&bb[1]<z0+TILE+m&&bb[3]>z0-m;
  const bbOf=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return[a,b,c,d]};
  const clear=(x,z,roads)=>!roads.some(r=>r.t<5&&lineNear(x,z,r.p)[0]<r.w/2+.3)&&!solids.some(s=>inPoly(x,z,s.p));
  function kerbs(i,j,key,unit){
    const x0=i*TILE,z0=j*TILE;if(inCore(x0+1,z0+1))return;
    const near=[];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)near.push([i+a,j+b]);
    const roads=[...near.flatMap(([a,b])=>PIECES.get(a+','+b)||[]),...MAP.roads].filter(r=>around(x0,z0,14,bbOf(r.p)));
    if(!roads.some(r=>r.t<4&&!r.bare))return;
    const drops=[];for(const c of COMUNE_CROSSINGS)if(around(x0,z0,10,[c.x,c.z,c.x,c.z]))tileKeyOf(c.x,c.z)==key?stripes(c,drops):(muted=true,stripes(c,drops),muted=false);
    const B=[...near.flatMap(([a,b])=>BUILD.get(a+','+b)||[]).filter(b=>b.kind!=5),...near.flatMap(([a,b])=>RECINTI.plans(a+','+b)),...MAP.buildings].filter(b=>around(x0,z0,8,bbOf(b.p)));
    const laying=SIDEWALK.build(key,x0,z0,TILE,roads,B,COMUNE_AREAS.filter(a=>a.k==5&&around(x0,z0,4,a.bb)).map(a=>a.p),drops);
    unit.steps.splice(unit.done,0,...laying);unit.laying=laying.length;
    // lampioni e targhe delle vie
    const named=new Set();
    (PIECES.get(key)||[]).forEach((r,n)=>{if(r.t>3)return;
      if(!r.bare)along(r.p,30,(n%2?1:-1)*(r.w/2+1.9),(X,Z,ry,dx,dz)=>{const s=n%2?1:-1,at=offPath(X,Z,dx,dz,-dz*s,dx*s,roads,(x,z)=>clear(x,z,roads));if(!at)return;const [x,z]=at;box(x,2.9,z,.13,5.8,.13,0,'#4a5059');box(x+dz*s*.6,5.8,z-dx*s*.6,1.5,.1,.14,Math.atan2(dx,dz),'#4a5059');ORA.lamp(x+dz*s*1.2,5.7,z-dx*s*1.2);tilePosts.push([x,z,.18])});
      if(r.n<0||named.has(r.n)||named.size>7)return;const [a,b]=r.p,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<12)return;
      const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,o=r.w/2+1.7,at=offPath(a[0]+dx*9-dz*o,a[1]+dz*9+dx*o,dx,dz,-dz,dx,roads,(x,z)=>clear(x,z,roads));if(!at)return;const [x,z]=at;named.add(r.n);
      const [w,m]=signFor(r.n),ry=Math.atan2(dx,dz);box(x,1.45,z,.1,2.9,.1,0,'#6b7078');tilePosts.push([x,z,.15]);
      for(const s of[1,-1]){const q=new THREE.Mesh(new THREE.PlaneGeometry(w,.42),m);q.position.set(x+dx*.07*s,2.7,z+dz*.07*s);q.rotation.y=ry+(s<0?Math.PI:0);plates.push(q)}});
  }

  /* ---- caricamento ---- */
  const units=[],xs=COMUNE_BOUND.map(a=>a[0]),zs=COMUNE_BOUND.map(a=>a[1]),FAR=430;
  for(let i=Math.floor((Math.min(...xs)-FAR)/TILE);i*TILE<Math.max(...xs)+FAR;i++)for(let j=Math.floor((Math.min(...zs)-FAR)/TILE);j*TILE<Math.max(...zs)+FAR;j++){
    const key=i+','+j,list=BUILD.get(key)||[],steps=[()=>surface(i,j,key),u=>kerbs(i,j,key,u)];
    for(const b of list)steps.push(()=>building(b));
    steps.push(...RECINTI.steps(key,building,()=>tilePosts));
    units.push({key,steps,bb:[i*TILE,j*TILE,(i+1)*TILE,(j+1)*TILE]})}
  COMUNE_AREAS.forEach((a,n)=>{if(!small.includes(a))units.push({key:'area'+n,steps:[()=>areaMesh(a,n)],bb:a.bb})});
  const dist=(u,x,z)=>Math.hypot(Math.max(u.bb[0]-x,0,x-u.bb[2]),Math.max(u.bb[1]-z,0,z-u.bb[3]));
  const NOSHADOW=/^(contact|ground|lawn|bank|rail|iron|net|bars.*|walk|curb|acqua)$/;
  // Ogni passo lavora su contenitori puliti e mette da parte quello che ha prodotto
  function run(u){
    if(u.part)return finish(u);
    const s0=solids.length,e0=edges.length;tilePosts=[];plates=[];
    const kept={};for(const k in buckets){kept[k]=buckets[k];delete buckets[k]}
    Object.assign(buckets,u.b);u.steps[u.done++](u);
    u.b={...buckets};for(const k in buckets)delete buckets[k];Object.assign(buckets,kept);
    u.solids.push(...solids.slice(s0));u.edges.push(...edges.splice(e0));u.posts.push(...tilePosts);posts.push(...tilePosts);u.plates.push(...plates);
    if(u.done<u.steps.length)return;
    u.part=new THREE.Group();u.part.matrixAutoUpdate=false;scene.add(u.part);u.turf={};u.casters=[];u.shade=false;u.left=Object.keys(u.b);
  }
  // Le superfici finite entrano in scena poche per fotogramma: la scheda grafica le riceve senza scatti
  function finish(u){
    const g=u.part;let n=0;
    while(u.left.length&&n<9000){const k=u.left.pop(),m=u.turf[k]=toMesh(u.b[k],mats[k]);n+=u.b[k].p.length/3;m.receiveShadow=true;if(!NOSHADOW.test(k))u.casters.push(m);m.matrixAutoUpdate=false;g.add(m)}
    if(u.left.length)return;
    for(const q of u.plates){q.matrixAutoUpdate=false;q.updateMatrix();g.add(q)}
    u.group=g;vegetation.addTurf(u.key,u.turf);u.part=u.turf=u.left=u.b=u.edges=u.plates=null;
  }
  const open=u=>Object.assign(u,{done:0,b:{},solids:[],posts:[],edges:[],plates:[],group:null});
  function close(u){
    const gone=new Set([...u.solids,...u.posts]);for(const a of[solids,posts])for(let i=a.length-1;i>=0;i--)if(gone.has(a[i]))a.splice(i,1);
    const g=u.group||u.part;u.part=u.turf=u.left=null;
    if(g){scene.remove(g);g.traverse(m=>m.geometry&&m.geometry.dispose())}
    SIDEWALK.drop(u.key);vegetation.dropTurf(u.key);if(u.laying){u.steps.splice(2,u.laying);u.laying=0}u.done=undefined;u.group=u.b=u.solids=u.posts=null;
  }
  const IN=340,OUT=470;let SHADE=70; // metri dal giocatore: si carica, si libera, fa ombra
  // all: costruisce subito tutto quello che è entro radius (avvio e spostamenti lontani)
  let turn=false;
  // air, dall'alto: millisecondi di lavoro per fotogramma e raggio in cui servono le ombre; restituisce se la scena è cambiata
  let grown=false;
  function update(x,z,radius=0,air){
    plantPosts(x,z);FOTO.update(x,z);
    if(air){
      SHADE=air.shade;grown=false;const t0=performance.now();
      while(performance.now()-t0<air.ms&&!pass(x,z,0,air.reach,true));
      return grown}
    SHADE=70;return pass(x,z,radius,IN);
  }
  function pass(x,z,radius,IN,air){
    let best=null,bd=IN;
    for(const u of units){const d=dist(u,x,z);
      if(u.done!==undefined&&d>OUT){close(u);grown=true;continue}
      if(u.group&&u.shade!=(d<SHADE)){u.shade=d<SHADE;grown=true;for(const m of u.casters)m.castShadow=u.shade}
      if(d>=IN||u.group)continue;
      if(d<=radius){if(u.done===undefined)open(u);while(!u.group)run(u);grown=true;continue}
      const rank=d-(u.done!==undefined?60:0);if(rank<bd){bd=rank;best=u}}
    // un fotogramma sì e uno no, finché la zona da costruire non è vicina
    if(best&&(air||bd<100||(turn=!turn))){if(best.done===undefined)open(best);
      // un palazzo grande riempie il fotogramma da solo, i piccoli si fanno insieme finché c'è tempo
      const t0=performance.now();do run(best);while(!air&&!best.part&&!best.group&&performance.now()-t0<1.5);
      if(best.group)grown=true}
    return!best;
  }
  const loaded=()=>units.filter(u=>u.group).length;
  // La versione leggera di un riquadro: gli stessi muri e tetti, senza balconi, cornici e arredi.
  // Terreno compreso: tiene il canale scavato, e la foto aerea ci disegna sopra strade e prati
  function distant(key){
    const [i,j]=key.split(',').map(Number),s0=solids.length,e0=edges.length,kept={};
    for(const k in buckets){kept[k]=buckets[k];delete buckets[k]}
    const old=tilePosts;tilePosts=[];
    if(!inCore(i*TILE+1,j*TILE+1))bankedGround(i*TILE,(i+1)*TILE,j*TILE,(j+1)*TILE);
    (BANK.get(key)||[]).forEach(railPiece);
    for(const b of BUILD.get(key)||[]){lite=b.kind==5||b.kind==6?1:2;building(b)}
    lite=1;for(const f of RECINTI.sheds(key,building))f();lite=0;
    solids.splice(s0);edges.length=e0;tilePosts=old;
    const out={...buckets};for(const k in buckets)delete buckets[k];Object.assign(buckets,kept);return out;
  }
  return{update,loaded,units,RAIL,close,distant};
})();
