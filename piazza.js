// Piazza Alcide De Gasperi e la facciata del Municipio che la guarda.
// Dal computo metrico del Comune (delibera 97/2023): aiuola di 29,9 × 21,2 metri con cordolo in granito di 12 cm,
// vialetti in asfalto di 4, strisce verdi di 3 lunghe 29,7 e 24,8, marciapiedi da 0,9 a 1,5, stalli di 5 metri.
// Dalle foto dei lavori finiti (novembre 2024 e 2025): ciottoli bianchi, bordura e quattro archi di viole
// dentro lamiera corten, monumento, cedri, panchine, lampioni e facciata. Il progetto del 2023 era diverso.
// A occhio: tutte le altezze, le misure del monumento e degli archi, il posto di arredi e alberi, le auto in sosta.
// Va caricato prima di comune.js: sposta nei dati la strada davanti al Municipio.
const PIAZZA=(()=>{
  // Assi della piazza: u verso est, v verso sud, in metri dal centro
  const C=[61.6,27.25],U=[.910,-.414],V=[.414,.910],RY=-Math.atan2(U[1],U[0]);
  const at=(u,v)=>[C[0]+U[0]*u+V[0]*v,C[1]+U[1]*u+V[1]*v];
  const local=(x,z)=>[(x-C[0])*U[0]+(z-C[1])*U[1],(x-C[0])*V[0]+(z-C[1])*V[1]];
  const rect4=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],world=p=>p.map(q=>at(...q));

  /* ---- la strada davanti al Municipio ---- */
  // OpenStreetMap la segna in mezzo a tutto l'asfalto; si passa invece accanto ai ciottoli, con gli stalli a sud
  const road=MAP.roads.find(r=>JSON.stringify(r.p)=='[[44,63],[97,37.5],[80,-0.5]]');
  if(!road)throw new Error('piazza.js: nei dati non trovo più la strada davanti al Municipio');
  road.p=[at(-31,19),at(28.2,19),[80,-.5]];road.size=6.4;

  const EDGE=[-28.2,-14.55,24.85,15.75],BAY=[-18.6,22,25.4,27.3],PITCH=2.6;
  const block=world(rect4(EDGE[0]-1,EDGE[1]-1,EDGE[2]+1,EDGE[3]+1)),bays=world(rect4(...BAY)),pavement=world(rect4(-20.5,26.5,31,33.5));
  const within=(q,b)=>q[0]>b[0]&&q[0]<b[2]&&q[1]>b[1]&&q[1]<b[3];
  const inside=(x,z)=>{const q=local(x,z);return within(q,EDGE)||within(q,BAY)};
  // strisce sul lato nord: strada e distanza dal suo inizio
  const north={w:6.5,p:[[27.5,23],[80,-.5]]},zebras=[10.7,47.9];

  // u, v, scala, modello (8: cedro), tinta delle foglie: a dicembre quelle rimaste sono color ruggine
  const RUST=[2.3,.8,.5],trees=[[-9,-3,1.05,8],[-5.3,-4.3,1.12,8],[-1.9,-4.3,1,8],
    [-4,-11.5,.86,1,RUST],[.9,-11.6,.95,4,RUST],[6.2,-11.5,1,2,RUST],[12.2,-11.5,.98,5,RUST],
    [20.5,-6,.95,3,RUST],[20.4,1.5,1,6,RUST],[20.5,9,.92,1,RUST],[-20.5,-6,.96,5,RUST],[-20.4,1.5,.9,2,RUST],[-20.5,9,1,4,RUST]]
    .map(([u,v,...t])=>[...at(u,v),...t]);

  // Stalli occupati: numero dello stallo, modello, colore, muso verso il Municipio
  const bay=i=>BAY[0]+PITCH*(i+.5)+.2;
  const cars=[[0,'suv','#3b3f45',1],[1,'hatch','#eceeed',1],[3,'city','#8d9297',0],[4,'sedan','#1b1d21',1],[6,'hatch','#565b61',1],[7,'suv','#c9ccce',0],[9,'city','#a3201f',1],[10,'hatch','#27476f',1],[12,'sedan','#e4e5e2',1],[13,'suv','#1b1d21',0],[15,'city','#eceeed',1]]
    .map(([i,id,color,nose])=>[...at(bay(i),24.75),RY+(nose?0:Math.PI),id,color]);

  /* ---- pezzi: li chiama furnish, quando world.js è pronto ---- */
  const lbox=(u,y,v,su,sy,sv,color,turn=0)=>{const [x,z]=at(u,v);box(x,y,z,su,sy,sv,RY+turn,color)};
  const post=(u,v,r)=>posts.push([...at(u,v),r]);
  const P3=(u,y,v)=>{const [x,z]=at(u,v);return[x,y,z]};
  // Asta a sezione quadrata fra due punti qualsiasi
  function stick(p,q,w,color){
    const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize(),s=new THREE.Vector3(...(Math.abs(d.y)>.9?[1,0,0]:[0,1,0])).cross(d).normalize(),t=d.clone().cross(s);
    const c=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>[0,1,2].map(i=>(s.getComponent(i)*a+t.getComponent(i)*b)*w/2)),add=(e,k)=>e.map((n,i)=>n+k[i]);
    c.forEach((k,i)=>{const m=c[(i+1)%4];quad('solid',add(p,k),add(p,m),add(q,m),add(q,k),color)});
  }
  // Solido tornito attorno alla verticale: [quota, raggio] dal basso
  function lathe(x,z,ring,color,n=12){
    for(let i=1;i<ring.length;i++)for(let k=0;k<n;k++){const [a,b]=[k,k+1].map(q=>q/n*2*Math.PI),e=(r,t)=>[x+r[1]*Math.cos(t),r[0],z+r[1]*Math.sin(t)];
      quad('solid',e(ring[i-1],a),e(ring[i],a),e(ring[i],b),e(ring[i-1],b),color)}
  }
  const rounded=(u0,v0,u1,v1,r)=>[[u1-r,v1-r,0],[u0+r,v1-r,1],[u0+r,v0+r,2],[u1-r,v0+r,3]].flatMap(([u,v,k])=>[0,1,2,3,4,5].map(i=>{const a=(k+i/5)*Math.PI/2;return[u+r*Math.cos(a),v+r*Math.sin(a)]}));
  // Superficie con trama: size metri per ripetizione
  function sheet(k,p,y,size,holes=[]){
    const T=a=>a.map(q=>new THREE.Vector2(...q)),q=area(p)<0?p.slice().reverse():p,all=[...q,...holes.flat()];
    for(const f of THREE.ShapeUtils.triangulateShape(T(q),holes.map(T))){const [a,b,c]=f.map(i=>all[i]),up=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0?[a,c,b]:[a,b,c];
      tri(k,...up.map(e=>P3(e[0],y,e[1])),'#fff',...up.map(e=>[e[0]/size,e[1]/size]))}
  }
  // Bordo di lamiera corten lungo un contorno
  const rim=(p,y0,h)=>p.forEach((a,i)=>{const b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>.01)lbox((a[0]+b[0])/2,y0+h/2,(a[1]+b[1])/2,l+.02,h,.035,'#7a4629',-Math.atan2(b[1]-a[1],b[0]-a[0]))});

  function textures(){
    let s=4243;const r=()=>(s=s*16807%2147483647)/2147483647;
    const FLOWERS=['#f2c21c','#f2c21c','#f6d23a','#f5f3ec','#f5f3ec','#5b2a86','#6f3fa3','#8fa3dc','#e8902a'];
    const viola=(g,x,y,d,c)=>{g.fillStyle=c;for(const [a,b]of[[-.32,-.3],[.32,-.3],[-.38,.12],[.38,.12],[0,.36]]){g.beginPath();g.ellipse(x+a*d,y+b*d,d*.36,d*.32,0,0,7);g.fill()}
      g.fillStyle=c=='#5b2a86'?'#f2c21c':'#3a2145';g.beginPath();g.ellipse(x,y+d*.08,d*.17,d*.13,0,0,7);g.fill()};
    const leaf=(g,x,y,d,a)=>{g.fillStyle=`hsl(${98+r()*26},${28+r()*18}%,${22+r()*20}%)`;g.beginPath();g.ellipse(x+Math.cos(a)*d*.55,y+Math.sin(a)*d*.55,d*.55,d*.24,a,0,7);g.fill()};
    // le aiuole viste dall'alto: terriccio, rosette di foglie, fiori (2 metri di lato)
    mats.viole=new THREE.MeshLambertMaterial({map:tex(1024,1024,g=>{rect(g,'#2a201a',0,0,1024,1024);
      for(let i=0;i<9000;i++){g.fillStyle=r()<.5?'#00000055':'#6b523f55';g.fillRect(r()*1024,r()*1024,2+r()*5,2+r()*4)}
      const spots=[];for(let i=0;i<8;i++)for(let j=0;j<8;j++)spots.push([64+i*128+(r()-.5)*46+(j%2?32:-32),64+j*128+(r()-.5)*46]);
      const wrap=(x,y,fn)=>{for(const a of[-1024,0,1024])for(const b of[-1024,0,1024])if(x+a>-90&&x+a<1114&&y+b>-90&&y+b<1114)fn(x+a,y+b)};
      for(const [x,y]of spots){const s0=s;let end=s;wrap(x,y,(X,Y)=>{s=s0;for(let k=0;k<13;k++)leaf(g,X,Y,34+r()*26,r()*6.3);const c=FLOWERS[Math.floor(r()*FLOWERS.length)];for(let k=0,n=1+Math.floor(r()*3);k<n;k++)viola(g,X+(r()-.5)*62,Y+(r()-.5)*62,25+r()*9,c);end=s});s=end}})});
    // le stesse piante di profilo: quattro cespi in fila
    mats['bars-viole']=new THREE.MeshLambertMaterial({alphaTest:.45,map:tex(1024,128,g=>{g.clearRect(0,0,1024,128);
      for(let q=0;q<4;q++){const x=128+q*256;g.save();g.beginPath();g.rect(q*256+2,0,252,128);g.clip();
        for(let k=0;k<44;k++)leaf(g,x+(r()-.5)*190,126-r()*48,18+r()*20,-Math.PI/2+(r()-.5)*2.4);
        for(let k=0;k<4+q%2;k++)viola(g,x+(r()-.5)*190,28+r()*46,26+r()*8,FLOWERS[Math.floor(r()*FLOWERS.length)]);g.restore()}})});
    mats.ciottoli=new THREE.MeshLambertMaterial({map:tex(512,512,g=>{rect(g,'#b4b0a8',0,0,512,512);
      for(let i=0;i<2600;i++){const x=r()*512,y=r()*512,a=r()*3.2,d=6+r()*7,c=214+r()*41;for(const X of[x,x-512,x+512])for(const Y of[y,y-512,y+512]){if(X<-16||X>528||Y<-16||Y>528)continue;
        g.fillStyle='#0003';g.beginPath();g.ellipse(X+1.5,Y+2,d,d*.72,a,0,7);g.fill();g.fillStyle=`rgb(${c},${c-2},${c-8})`;g.beginPath();g.ellipse(X,Y,d,d*.7,a,0,7);g.fill()}}})});
    // cartello del divieto di sosta con l'orario riservato, sui ciottoli
    mats['bars-sosta']=new THREE.MeshLambertMaterial({map:tex(128,192,g=>{rect(g,'#f3f3ef',0,0,128,192);g.fillStyle='#c5231f';g.beginPath();g.arc(64,62,48,0,7);g.fill();g.fillStyle='#1d56a8';g.beginPath();g.arc(64,62,37,0,7);g.fill();
      g.strokeStyle='#c5231f';g.lineWidth=11;g.beginPath();g.moveTo(37,35);g.lineTo(91,89);g.stroke();rect(g,'#1d56a8',14,124,44,54);g.fillStyle='#fff';g.font='800 46px sans-serif';g.textAlign='center';g.fillText('P',36,168);for(const y of[132,146,160])rect(g,'#33363a',68,y,46,5)})});
  }
  // Cespi di viole in piedi, a passo quasi regolare: due piani incrociati, luce come sul terreno
  function plant(p,y,holes=[]){
    let s=917;const r=()=>(s=s*16807%2147483647)/2147483647,us=p.map(q=>q[0]),vs=p.map(q=>q[1]),K='bars-viole';
    for(let u=Math.min(...us)+.25;u<Math.max(...us);u+=.5)for(let v=Math.min(...vs)+.25;v<Math.max(...vs);v+=.5){
      const a=u+(r()-.5)*.24,b=v+(r()-.5)*.24,t=r()*3.1,k=Math.floor(r()*4),h=.17+r()*.07,ring=q=>lineNear(a,b,[...q,q[0]])[0];
      if(!inPoly(a,b,p)||ring(p)<.2||holes.some(q=>inPoly(a,b,q)||ring(q)<.2))continue;
      for(const e of[t,t+Math.PI/2]){const c=Math.cos(e)*.29,d=Math.sin(e)*.29,A=P3(a-c,y,b-d),D=P3(a+c,y,b+d),up=q=>[q[0],y+h,q[2]],uv=[[k/4,0],[(k+1)/4,0],[(k+1)/4,1],[k/4,1]];
        quad(K,A,D,up(D),up(A),'#fff',uv);quad(K,D,A,up(A),up(D),'#fff',[uv[1],uv[0],uv[3],uv[2]]);
        const n=B(K).n;for(let i=n.length-36;i<n.length;i+=3){n[i]=n[i+2]=0;n[i+1]=1}}}
  }

  const Y=.284; // appena sopra il marciapiede, 0,275
  function garden(){
    const GRANITE='#b7b3aa',LAWN='#e4efcf';
    // strisce verdi sui tre lati, con il cordolo a raso
    for(const s of[[-14.85,-13.05,14.85,-10.05],[18.95,-9.65,21.95,15.15],[-21.95,-9.65,-18.95,15.15]]){
      flat(world(rect4(...s)),Y,GRANITE);flat(world(rect4(s[0]+.12,s[1]+.12,s[2]-.12,s[3]-.12)),Y+.012,'#e0d7a6','lawn')}
    // aiuola centrale, da fuori a dentro: granito, ciottoli, bordura di viole, prato
    const kerb=rounded(-14.95,-6.05,14.95,15.15,2),stones=rounded(-14.83,-5.93,14.83,15.03,1.9),outer=rounded(-13.85,-4.95,13.85,13.45,1.1),inner=rounded(-12.65,-3.75,12.65,12.25,.5);
    flat(world(kerb),Y,GRANITE,'ground',[world(outer)]);
    sheet('ciottoli',stones,Y+.012,1.6,[outer]);
    flat(world(inner),Y+.012,LAWN,'lawn');
    flat(world(outer),Y+.018,'#2a201a','ground',[world(inner)]); // sotto le viole: qui non cresce l'erba
    sheet('viole',outer,Y+.03,2,[inner]);rim(outer,.25,.13);rim(inner,.25,.13);plant(outer,Y+.02,[inner]);
    // quattro archi di viole attorno al monumento, separati da passaggi stretti
    const O=[-1.8,4.25],GAP=.45,oval=(a,b,back)=>{const t0=Math.asin(GAP/b),t1=Math.acos(GAP/a),p=[];for(let i=0;i<=12;i++){const t=t0+(t1-t0)*(back?12-i:i)/12;p.push([a*Math.cos(t),b*Math.sin(t)])}return p};
    for(const [i,j]of[[1,1],[-1,1],[-1,-1],[1,-1]]){
      const p=[...oval(8.8,6.4),...oval(7.1,4.7,true)].map(([u,v])=>[O[0]+u*i,O[1]+v*j]);if(i*j<0)p.reverse();
      flat(world(p),Y+.024,'#2a201a');sheet('viole',p,Y+.036,2);rim(p,.27,.12);plant(p,Y+.026)}
    // passi in pietra sul prato, verso est
    for(const v of[.6,2.6,4.6,6.6])lbox(8.75,Y+.01,v,.75,.07,.42,'#bdb7aa');
  }
  function monument(){
    const u=-1.5,v=3.2,top=.36,SLAB='#8d7a6d',PALE='#d8cdbb';
    lbox(u,top-.05,v,5.6,.1,4,SLAB);
    // la vela: dritta a ovest, si apre verso est e finisce in una punta sopra la pietra
    const w=.6,S=[[0,0],[.02,3.5],[.12,7],[.46,7],[.52,5.6],[.64,4.4],[.84,3.3],[1.12,2.4],[1.5,1.72],[1.95,1.25],[2.35,1.02],[2.35,.8],[1.98,.7],[1.66,.45],[1.5,0]].map(([a,y])=>[u-1.65+a,top+y]);
    for(const f of THREE.ShapeUtils.triangulateShape(S.map(q=>new THREE.Vector2(...q)),[])){
      const [a,b,c]=f.map(i=>S[i]),ccw=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0,q=ccw?[a,b,c]:[a,c,b],e=(p,k)=>P3(p[0],p[1],v+k);
      tri('solid',e(q[0],w/2),e(q[1],w/2),e(q[2],w/2),PALE);tri('solid',e(q[0],-w/2),e(q[2],-w/2),e(q[1],-w/2),PALE)}
    S.forEach((a,i)=>{const b=S[(i+1)%S.length];quad('solid',P3(a[0],a[1],v-w/2),P3(a[0],a[1],v+w/2),P3(b[0],b[1],v+w/2),P3(b[0],b[1],v-w/2),PALE)});
    // il masso, sbozzato: tre blocchi appena ruotati
    for(const [a,h,b,l,t,c]of[[0,1.18,-.85,1,.05,'#8b8983'],[.05,1.26,.05,1.05,-.04,'#97958e'],[-.02,1.12,.92,.95,.07,'#85837d']])lbox(u+1.35+a,top+h/2,v+.25+b,1.12,h,l,c,t);
    // il tripode con il braciere
    const F=[u+2.35,v-1.45],[fx,fz]=at(...F);for(let i=0;i<3;i++){const a=i*2.1+.4;stick(P3(F[0]+.3*Math.cos(a),top,F[1]+.3*Math.sin(a)),P3(F[0]+.08*Math.cos(a),top+1.5,F[1]+.08*Math.sin(a)),.035,'#4b3d35')}
    lathe(fx,fz,[[top+1.42,.05],[top+1.5,.2],[top+1.62,.27],[top+1.6,.2],[top+1.55,.02]],'#6a4330');
    addSolid(world(rect4(u-1.65,v-w/2,u+.2,v+w/2)),7);addSolid(world(rect4(u+.75,v-1.15,u+1.95,v+1.7)),1.5);post(...F,.3);
  }
  function furniture(){
    const IRON='#232527',WOOD='#7b5a3e',y=.275;
    // panchine: assi di legno su fianchi in ferro; face è il verso in cui si guarda
    const bench=(u,v,face)=>{const c=Math.cos(face),s=Math.sin(face),o=(a,d)=>[u-s*a+c*d,v+c*a+s*d],turn=Math.PI/2-face;
      for(const d of[-.14,0,.14]){const [a,b]=o(0,d);lbox(a,y+.45,b,1.75,.04,.11,WOOD,-turn+Math.PI)}
      for(const [d,h]of[[-.27,.62],[-.31,.76],[-.35,.9]]){const [a,b]=o(0,d);lbox(a,y+h,b,1.75,.1,.035,WOOD,-turn+Math.PI)}
      for(const a of[-.72,.72]){const p=(d,h)=>P3(...(q=>[q[0],y+h,q[1]])(o(a,d)));stick(p(.24,0),p(.18,.43),.045,IRON);stick(p(-.34,0),p(-.2,.43),.045,IRON);stick(p(-.2,.43),p(.2,.43),.045,IRON);stick(p(-.2,.43),p(-.37,.97),.045,IRON);stick(p(-.22,.66),p(.2,.64),.04,IRON);stick(p(.2,.64),p(.18,.43),.04,IRON)}
      for(const a of[-.5,0,.5])post(...o(a,-.05),.34)};
    for(const v of[-3.6,.6,4.8,9])bench(15.55,v,0);for(const v of[-1.6,5.4,11.4])bench(18.35,v,Math.PI);
    for(const u of[-8.6,-.8,7.4])bench(u,-9.45,Math.PI/2);for(const v of[-2.4,4.4,10.4])bench(-18.35,v,0);
    // lampioni neri a campana: dritto alto o con il braccio curvo
    const bell=(x,z,h)=>lathe(x,z,[[h-.02,.2],[h+.03,.27],[h+.14,.2],[h+.3,.12],[h+.42,.07],[h+.5,.03]],IRON);
    const tall=(u,v,h)=>{const [x,z]=at(u,v);lathe(x,z,[[y,.13],[y+.7,.12],[y+.75,.07],[h+.5,.055]],IRON,8);bell(x,z,h);ORA.lamp(x,h-.05,z);lathe(x,z,[[h+.5,.02],[h+1,.012]],IRON,6);post(u,v,.17)};
    const crook=(u,v,a)=>{const [x,z]=at(u,v),c=Math.cos(a),s=Math.sin(a),e=(d,h)=>P3(u+c*d,h,v+s*d);lathe(x,z,[[y,.14],[y+.8,.12],[y+.85,.065],[4.5,.05]],IRON,8);
      const arc=[[0,4.45],[.05,4.75],[.22,4.98],[.48,5.06],[.74,4.98],[.88,4.74]];for(let i=1;i<arc.length;i++)stick(e(...arc[i-1]),e(...arc[i]),.055,IRON);
      const [X,,Z]=e(.88,0);bell(X,Z,4.25);ORA.lamp(X,4.1,Z);lathe(X,Z,[[4.12,.05],[4.25,.13]],'#e9e4d2',8);post(u,v,.17)};
    tall(11.2,14.3,6.6);tall(-12.6,14.3,6.6);tall(3.6,-5.5,6.2);
    crook(14.35,-4.6,-.6);crook(14.35,6.2,0);crook(-14.35,-3.4,Math.PI);crook(-14.35,7,Math.PI);
    // telecamera e cartello sul palo a sud-est
    lbox(11.2,4.1,14.08,.3,.34,.3,'#e8e8e4');lbox(11.45,3.55,14.25,.7,.24,.04,'#f1f1ee');
    // cartello della sosta
    {const [u,v]=[-7,14.4],q=(a,h,d)=>P3(u+a,h,v+d);lbox(u,1.3,v,.06,2.1,.06,'#8d9397');quad('bars-sosta',q(-.24,1.72,.04),q(.24,1.72,.04),q(.24,2.44,.04),q(-.24,2.44,.04),'#fff');lbox(u,2.08,v+.01,.48,.72,.03,'#8d9397');post(u,v,.13)}
    // cassetta rossa dello scambio libri, cestini, dissuasori
    {const [u,v]=[2.4,-6.35];lbox(u,.68,v,.08,.85,.08,IRON);lbox(u,1.38,v,.52,.58,.36,'#b8261f');lbox(u,1.7,v,.6,.05,.44,'#8f1c17');lbox(u,1.4,v-.185,.4,.42,.01,'#5d6f7c');post(u,v,.3)}
    for(const [u,v]of[[14.6,-9.3],[-14.6,-9.3],[18.4,-8.6],[-16.4,14.6]]){const [x,z]=at(u,v);lathe(x,z,[[y+.25,.2],[y+.85,.23],[y+.9,.25],[y+1,.16],[y+1.02,.02]],'#2f5a3a');lbox(u,y+.3,v+.25,.06,.6,.06,IRON);post(u,v,.27)}
    const bollard=(u,v)=>{const [x,z]=at(u,v);if(MAP.roads.some(r=>r.t==6&&lineNear(x,z,r.p)[0]<.8))return; // in mezzo alla ciclabile no
      lathe(x,z,[[y-.1,.06],[y+.72,.05],[y+.74,.07],[y+.8,.07],[y+.82,.05],[y+.9,.02]],IRON,8);post(u,v,.1)};
    for(const u of[13.2,14.7,22.4,23.9,-14.7,-13.2,-22.4,-24,-25.6])bollard(u,-14);for(const v of[-12.4,-10.8,-9.2])for(const u of[24.4,-27.75])bollard(u,v);for(const v of[13.4,15.2])for(const u of[24.4,-27.75])bollard(u,v);
  }
  function parking(){
    flat(world(rect4(BAY[0]-.4,21.9,BAY[2]+.4,BAY[3]+.2)),.119,'#53555e');
    for(let i=0;i<=16;i++){const u=bay(i)-PITCH/2;flat(world(rect4(u-.06,22.4,u+.06,27.2)),.134,'#d9b437')}
  }

  /* ---- facciata del Municipio: la chiama world.js al posto di quella generica ---- */
  const W=[57.5,64.5],E=[109,40],SHOPS=12;
  function facade(a,c,H){
    const has=p=>a.join()==p.join()||c.join()==p.join();if(!has(W)||!has(E))return false;
    const l=Math.hypot(E[0]-W[0],E[1]-W[1]),d=[(E[0]-W[0])/l,(E[1]-W[1])/l],n=[d[1],-d[0]],ry=-Math.atan2(d[1],d[0]);
    // t da ovest a est, o in fuori verso la piazza
    const Q=(t,o)=>[W[0]+d[0]*t+n[0]*o,W[1]+d[1]*t+n[1]*o],F=(t,y,o)=>{const [x,z]=Q(t,o);return[x,y,z]};
    const face=(t0,t1,y0,y1,o,cell)=>casaQuad(F(t1,y0,o),F(t0,y0,o),F(t0,y1,o),F(t1,y1,o),'#fff',cell);
    const slab=(t0,t1,y0,y1,o0,o1,color)=>{const [x,z]=Q((t0+t1)/2,(o0+o1)/2);box(x,(y0+y1)/2,z,t1-t0,y1-y0,o1-o0,ry,color)};
    const PALE='#d5d0c3',FRAME='#e6e3da',G=4.3,OUT=.55,N=10,bw=(l-SHOPS)/N;
    const RED='#7c1c22',bars=(g,x,y,w,h)=>{rect(g,'#dfe0dc',x-5,y-5,w+10,h+10);glass(g,x,y,w,h);g.strokeStyle='#eef0ec';g.lineWidth=2.5;for(let i=6;i<w;i+=9){g.beginPath();g.moveTo(x+i,y);g.lineTo(x+i,y+h);g.stroke()}rect(g,'#eef0ec',x,y+h*.42,w,4)};
    const door=(g,x,w)=>{rect(g,'#dfe0dc',x-5,100,w+10,156);glass(g,x,106,w,30);glass(g,x,144,w/2-3,104);glass(g,x+w/2+3,144,w/2-3,104)};
    const low=[g=>{bars(g,26,106,90,86);bars(g,146,106,84,86)},g=>{bars(g,20,106,76,86);door(g,126,104)},g=>{door(g,40,176)}].map((draw,i)=>casaCell('comune'+i,g=>{rect(g,RED,0,0,256,256);const k=g.createLinearGradient(0,0,0,70);k.addColorStop(0,'#0009');k.addColorStop(1,'#0000');g.fillStyle=k;g.fillRect(0,0,256,70);draw(g);rect(g,'#6f6a63',0,246,256,10)}));
    const pane=[0,1].map(i=>casaCell('vetrata'+i,g=>{glass(g,0,0,256,256);const k=g.createLinearGradient(0,0,0,256);k.addColorStop(0,'#c9dbe855');k.addColorStop(.55,'#c9dbe810');k.addColorStop(1,'#1a241c88');g.fillStyle=k;g.fillRect(0,0,256,256);if(i)rect(g,'#b9a98f66',30,214,120,42)}));
    for(let i=0;i<N;i++){const t=SHOPS+i*bw,e=t+bw,m=e-bw*.47; // da fuori l'est è a sinistra
      face(t,e,0,G,0,low[i==4?2:[0,1,0][i%3]]);
      slab(t,e,G-.12,G,0,OUT,'#a8a398'); // sotto l'aggetto
      slab(t,m,G,G+.5,0,OUT,PALE);slab(t,m,G+.5,G+.6,0,OUT+.06,FRAME);
      face(t,m,G+.6,H-.45,OUT-.04,pane[1]);face(m,e,G+1.35,H-.45,OUT-.04,pane[0]);
      slab(m,e,G-.4,G+1.25,0,OUT+.1,i%2?'#a39c93':'#aaa399');slab(m,e,G+1.25,G+1.36,0,OUT+.06,FRAME); // lastra di pietra
      slab(m,e,G+3.1,G+3.2,OUT-.05,OUT+.03,FRAME);slab(m-.06,m+.06,G+.6,H-.45,OUT-.05,OUT+.05,FRAME);
      slab(t,e,H-.45,H+.12,0,OUT+.06,PALE)}
    for(let i=0;i<=N;i++){const t=SHOPS+i*bw+(i?i==N?-.18:0:.18);slab(t-.18,t+.18,0,H+.6,.12,OUT+.32,'#cdc8bb');posts.push([...Q(t,OUT-.05),.35])}
    // stemma e bandiere sulla quinta campata
    const s=SHOPS+5*bw-bw*.24,y=G+.45,o=OUT+.13;for(let i=0;i<16;i++){const [p,q]=[i,i+1].map(k=>k*Math.PI/8);tri('solid',F(s,y,o),F(s+.42*Math.cos(q),y+.58*Math.sin(q),o),F(s+.42*Math.cos(p),y+.58*Math.sin(p),o),'#2c2b2d')}
    for(const [k,cols]of[[1,['#2f8f57','#f2f0ea','#c7402d']],[-1,['#23479a','#23479a','#23479a']]]){
      const b=F(s+k*.62,G+.5,OUT+.1),q=F(s+k*1.75,G+2.6,OUT+.85);stick(b,q,.045,'#4a4038');
      cols.forEach((color,j)=>{const g=(f,h)=>[b[0]+(q[0]-b[0])*f,b[1]+(q[1]-b[1])*f-h,b[2]+(q[2]-b[2])*f],f0=.97-j*.17,f1=f0-.17,A=g(f0,0),D=g(f1,0),h=1.25;
        quad('solid',D,A,[A[0],A[1]-h,A[2]],[D[0],D[1]-h,D[2]],color);quad('solid',A,D,[D[0],D[1]-h,D[2]],[A[0],A[1]-h,A[2]],color)})}
    // i primi dodici metri sono un altro palazzo: negozi, intonaco grigio, un piano in più
    const GREY='#96928a',shop=casaCell('comune-negozio',g=>{rect(g,'#a9c3cf',0,0,256,256);rect(g,'#2f6d70',14,58,228,190);glass(g,24,68,100,170);glass(g,132,68,100,170);rect(g,'#6f6a63',0,246,256,10)}),up=H+3.1,R=(H-G)/2;
    for(let q=0;q<3;q++){const t0=q*4,t1=t0+4;face(t0,t1,0,G,.02,shop);
      for(const [y0,y1,k]of[[G,G+R,0],[G+R,H,1],[H,up,2]])face(t0,t1,y0,y1,.02,q==2?groundCell(GREY,'b'):upperCell(GREY,'#6b3a2e',(q+k)%2?'open':'shut'))}
    {const [x,z]=Q(SHOPS/2,-5);box(x,H+1.55,z,SHOPS,3.1,10,ry,GREY);box(x,up+.1,z,SHOPS+.5,.25,10.5,ry,'#c9c4b8')}
    for(const y of[G,G+R,H]){slab(8.2,11.8,y,y+.16,0,1.1,'#c9c4b8');slab(8.2,11.8,y+.16,y+1.05,1.02,1.1,'#a9bdc2');slab(9.2,10.6,y+.16,y+2.3,.02,.06,'#34424c')}
    return true;
  }

  function furnish(){textures();garden();monument();furniture();parking()}
  return{C,at,local,block,bays,pavement,inside,north,zebras,trees,cars,facade,furnish};
})();
