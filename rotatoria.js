// Rotatoria fra via Roma e via Trieste, finita nell'ottobre 2026.
// Dal certificato di regolare esecuzione del Comune: diametro 30 metri, anello di 7, ingressi di 5,
// uscite di almeno 4, tre attraversamenti illuminati, isole spartitraffico in calcestruzzo rosso
// (71 m² in tutto), 17 lampioni. Centro, verso di marcia, strisce e via Verdi in sola uscita: OpenStreetMap.
// A occhio: sagoma esatta delle isole, posto di lampioni e cartelli, prato al centro.
// Va caricato prima di comune.js: toglie dai dati il vecchio bivio e mette i rami al suo posto.
const ROTATORIA=(()=>{
  const C=[221.55,57.25],R=15,INNER=8,MID=11.5,IN_W=5,OUT_W=4;
  const LANE_X=1.55,DRIVE=MID-LANE_X; // le auto stanno 1,55 m a destra della loro linea: LANE in sosta.js
  const OPEN=26.4,FLARE=18,JOIN=40*Math.PI/180; // dove si apre l'isola, dove l'auto comincia a girare, dove si immette
  const polar=(r,a)=>[C[0]+r*Math.cos(a),C[1]+r*Math.sin(a)];

  /* ---- via il vecchio bivio ---- */
  const same=(p,q)=>JSON.stringify(p)==JSON.stringify(q),lost=what=>{throw new Error('rotatoria.js: nei dati non trovo più '+what)};
  const take=(list,p,of,what)=>{const i=list.findIndex(r=>same(of(r),p));if(i<0)lost(what);return i};
  const town=r=>r.p,dm=r=>r[2];
  for(const p of[[[186,64.5],[206.5,61],[212.5,62]],[[212,53.5],[186,64.5]]])MAP.roads.splice(take(MAP.roads,p,town,'il bivio di via Roma'),1);
  for(const p of[[2284,757,2281,701,2286,644,2125,620],[2125,620,2210,673,2284,757]])COMUNE.roads.splice(take(COMUNE.roads,p,dm,'il bivio di via Trieste'),1);
  const WEST=[186,64.5],EAST=[248,31.5],SOUTH=[231.4,82.5],CROSS_S=[233.4,88.3],VERDI=[212.2,41.2];
  COMUNE.roads[take(COMUNE.roads,[3028,3060,2314,825,2284,757],dm,'via Trieste')][2]=[3028,3060,2334,883,2314,825];
  Object.assign(MAP.roads[take(MAP.roads,[[216,49],[170.5,-44.5]],town,'via Verdi')],{p:[VERDI,[170.5,-44.5]],oneway:true});
  // l'angolo del parcheggio a sud-ovest arretra per lasciare posto all'ingresso e al marciapiede
  const lot=MAP.parking.find(p=>p.some(q=>same(q,[205.5,66.5])))||lost('il parcheggio');
  lot.splice(lot.findIndex(q=>same(q,[200,68])),5,[200,70],[205,72.5],[211.5,74]);if(same(lot.at(-1),[211.5,71]))lot[lot.length-1]=lot[0]=[211.5,74];
  // strisce su via Roma e via Verdi; quelle di via Trieste ci sono già (gradi, poi tipo di strada)
  COMUNE.crossings.push(1860,645,112,1,2122,412,-154,3);

  /* ---- rami ---- */
  // off: metri a destra dell'asse per chi entra; negativo dalla parte di chi esce
  const lerp=(a,b,t)=>a+(b-a)*t;
  const arms=[['Via Roma',WEST],['Via Trieste',SOUTH],['Via Roma',EAST]].map(([name,S])=>{
    const x=S[0]-C[0],z=S[1]-C[1],far=Math.hypot(x,z),u=[x/far,z/far];
    return{name,S,far,u,a:Math.atan2(z,x),at:(r,off)=>[C[0]+u[0]*r+u[1]*off,C[1]+u[1]*r-u[0]*off]}});
  const wide=(r,w)=>lerp(2.25,2.25+w/2,Math.max(0,Math.min(1,(OPEN-r)/(OPEN-R))));
  const curve=(p,t,q,s,k)=>{const o=[];for(let i=1;i<=6;i++){const v=i/6,m=1-v,b=[m*m*m,3*m*m*v,3*m*v*v,v*v*v],p1=[p[0]+t[0]*k,p[1]+t[1]*k],p2=[q[0]-s[0]*k,q[1]-s[1]*k];
    o.push([0,1].map(j=>b[0]*p[j]+b[1]*p1[j]+b[2]*p2[j]+b[3]*q[j]))}return o};
  // Si gira in senso antiorario, cioè con l'angolo che cala (z cresce verso sud)
  const tangent=a=>[Math.sin(a),-Math.cos(a)];
  const names=MAP.names,roads=[],lanes=[],paths=[];
  const paint=(name,w,p)=>roads.push({t:1,n:names.indexOf(name),p,size:w,giro:true});
  paint('Via Roma',R-INNER,Array.from({length:25},(_,i)=>polar(MID,-i*Math.PI/12)));
  for(const m of arms){
    const toC=[-m.u[0],-m.u[1]],r0=Math.min(OPEN,m.far-.5),aIn=m.a-JOIN,aOut=m.a+JOIN;
    m.enter=[m.at(m.far,2.25),m.at(r0,2.25),m.at(FLARE,wide(FLARE,5)),...curve(m.at(FLARE,wide(FLARE,5)),toC,polar(MID,aIn),tangent(aIn),4)];
    m.leave=[m.at(m.far,-2.25),m.at(r0,-2.25),m.at(FLARE,-wide(FLARE,4)),...curve(m.at(FLARE,-wide(FLARE,4)),toC,polar(MID,aOut),tangent(aOut).map(v=>-v),4)];
    paint(m.name,IN_W,m.enter);paint(m.name,OUT_W,m.leave);
  }
  const vd=[170.5-VERDI[0],-44.5-VERDI[1]],vl=Math.hypot(...vd),V=[vd[0]/vl,vd[1]/vl],aV=-100*Math.PI/180;
  const exitV=[polar(MID,aV),...curve(polar(MID,aV),tangent(aV),VERDI,V,4)];paint('Via Giuseppe Verdi',5,exitV);

  /* ---- linee di guida, a senso unico ---- */
  const norm=a=>((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI),stops=[aV,...arms.flatMap(m=>[m.a-JOIN,m.a+JOIN])].map(norm).sort((a,b)=>b-a),ring=[];
  stops.forEach((a,i)=>{const next=i+1<stops.length?stops[i+1]:stops[0]-2*Math.PI,n=Math.ceil((a-next)/(25*Math.PI/180));for(let k=0;k<n;k++)ring.push(polar(DRIVE,a+(next-a)*k/n))});
  const lane=(p,giro,arm)=>{for(let i=1;i<p.length;i++)lanes.push({a:p[i-1],b:p[i],giro,arm,from:i==1,to:i==p.length-1})};
  // in ingresso e verso via Verdi si curva a destra: la linea sta larga, così le ruote non salgono sul marciapiede
  const loose=(p,i)=>{const [a,b]=[p[i-1],p[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[p[i][0]+(b[1]-a[1])/l*LANE_X,p[i][1]-(b[0]-a[0])/l*LANE_X]};
  lane([...ring,ring[0]],'dentro',-1);
  arms.forEach((m,i)=>{
    lane([m.S,m.at(21,wide(21,5)-LANE_X),loose(m.enter,4),loose(m.enter,6),polar(DRIVE,m.a-JOIN)],'entra',i);
    lane([polar(DRIVE,m.a+JOIN),m.at(16.5,LANE_X-wide(16.5,4)),m.at(21,LANE_X-wide(21,4)),m.S],'esce',i)});
  lane([polar(DRIVE,aV),loose(exitV,2),loose(exitV,4),VERDI],'esce',3);

  /* ---- a piedi, attorno e sulle strisce ---- */
  const D=Math.PI/180,F=R+1.2,[W,S,E]=arms,side=(p,d,o)=>[p[0]-d[1]*o,p[1]+d[0]*o],st=[-.31,-.951];
  const kerb=(m,s)=>[34,27,17.5].filter(r=>r<m.far-1).map(r=>m.at(r,s*(r>FLARE?(r>30?5.7:s>0?wide(r,5)+3.5:wide(r,4)+3):s>0?8.4:7.9)));
  paths.push([W.S,...kerb(W,-1),polar(F,W.a+34*D),polar(F,W.a+48*D),side(VERDI,V,-4.4),VERDI,side(VERDI,V,4.4),polar(F,E.a-46*D),polar(F,E.a-36*D),...kerb(E,1).reverse(),E.S]);
  paths.push([W.S,...kerb(W,1),polar(F,W.a-36*D),polar(F,W.a-50*D),polar(F,S.a+34*D),S.at(17.5,-7.9),side(CROSS_S,st,-4.4),CROSS_S,side(CROSS_S,st,4.4),S.at(17.5,8.4),polar(F,S.a-36*D),polar(F,S.a-52*D),polar(F,E.a+48*D),polar(F,E.a+34*D),...kerb(E,-1).reverse(),E.S]);

  MAP.roads.push(...roads);
  const island=Array.from({length:48},(_,i)=>polar(INNER,i*Math.PI/24));

  // Chi entra dà la precedenza: vero se nell'anello sta arrivando qualcuno da sinistra
  const angle=(x,z)=>Math.atan2(z-C[1],x-C[0]),dist=(x,z)=>Math.hypot(x-C[0],z-C[1]);
  function busy(arm,x,z,reach=R-.5){if(dist(x,z)>reach||dist(x,z)<INNER-1)return false;const d=norm(angle(x,z)-(arms[arm].a-JOIN)+.25);return d<100*D+.25}

  /* ---- segnaletica, isole, lampioni: li chiama world.js ---- */
  function furnish(){
    const [red,white]=['#a5553f','#f4f1e6'];
    // prato al centro
    flat(Array.from({length:40},(_,i)=>polar(INNER-.35,i*Math.PI/20)),.284,'#eef3da','lawn');
    flat(Array.from({length:48},(_,i)=>polar(R+1.2,i*Math.PI/24)),.118,'#565862'); // niente erba negli spigoli fra anello e isole
    for(const m of arms){
      ribbon([m.at(OPEN,0),m.at(R+2.5,0)],4.8,.12,'#565862'); // asfalto sotto la punta dell'isola, troppo stretta per il cordolo
      // isola: fra il bordo interno dell'ingresso e quello dell'uscita, dentro il cordolo
      const edge=(p,w,s)=>{const o=[];for(let i=1;i<p.length;i++)for(let k=0;k<4;k++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=k/4,q=[a[0]+(b[0]-a[0])*t+(b[1]-a[1])/l*s*(w/2+.32),a[1]+(b[1]-a[1])*t-(b[0]-a[0])/l*s*(w/2+.32)];
        const r=dist(...q),e=[(q[0]-C[0])*m.u[1]-(q[1]-C[1])*m.u[0]];if(r>R+.34&&r<OPEN&&s*e[0]>.02)o.push(q)}return o};
      const a=edge(m.enter,IN_W,1),b=edge(m.leave,OUT_W,-1),cap=[a.at(-1),b.at(-1)].map(q=>angle(...q)),turn=Math.atan2(Math.sin(cap[1]-cap[0]),Math.cos(cap[1]-cap[0]));
      flat([...a,...[0,1,2,3,4].map(i=>polar(R+.34,cap[0]+turn*i/4)),...b.reverse()],.284,red);
      // linea del dare precedenza: triangoli bianchi con la punta verso chi arriva
      const o=wide(R,5);for(let q=-1.9;q<=2.3;q+=.85){const s=Math.asin((o+q)/(R+.55)),p=r=>k=>polar(r,m.a-s-k/R),B=p(R+.35),T=p(R+1.05);flat([B(-.3),B(.3),T(0)],.156,white)}
      const d=[-m.u[0],-m.u[1]],put=(r,off,kind,k=1)=>roadSign(...m.at(r,off),d[0]*k,d[1]*k,kind);
      put(17.8,8.1,'yield');put(21.5,wide(21.5,5)+3.1,'rot');put(23.6,(wide(23.6,5)-wide(23.6,4))/2-.25,'right');
      // delineatore bianco e nero sulla punta dell'isola
      {const [x,z]=m.at(24.3,-.2);box(x,.62,z,.3,.8,.12,Math.atan2(d[0],d[1]),'#1d1f22');box(x,.72,z,.32,.18,.13,Math.atan2(d[0],d[1]),white);posts.push([x,z,.18])}
    }
    // al centro, le frecce davanti a ogni ingresso
    for(const m of arms){const a=m.a-10*D;roadSign(...polar(INNER-1,a),-Math.cos(a),-Math.sin(a),'chevron')}
    const lamp=(p,h,dir,arm)=>{const [x,z]=p,ry=Math.atan2(dir[0],dir[1]);box(x,h/2,z,.16,h,.16,ry,'#4a5059');posts.push([x,z,.2]);
      for(let i=0;i<arm.length;i++){const [t,y,l]=arm[i];box(x+dir[0]*t,y,z+dir[1]*t,.12,.12,l,ry,'#4a5059')}
      const [t,y,l]=arm.at(-1);box(x+dir[0]*(t+l/2),y-.04,z+dir[1]*(t+l/2),.34,.12,.7,ry,'#c9ccc8');ORA.lamp(x+dir[0]*(t+l/2),y-.14,z+dir[1]*(t+l/2))};
    // 5 curvi da 9 metri al centro
    for(let i=0;i<5;i++){const a=.3+i*Math.PI*.4;lamp(polar(5.2,a),8.4,[Math.cos(a),Math.sin(a)],[[.2,8.44,.6],[.65,8.55,.6],[1.1,8.65,.6],[1.55,8.73,.6],[2.1,8.79,.8]])}
    // 6 dritti da 9 metri attorno
    for(const p of[polar(17.6,W.a+44*D),polar(17.6,E.a-41*D),polar(17.6,E.a+62*D),polar(17.6,W.a-46*D),W.at(30,-6.7),E.at(31,6.9)]){const l=dist(...p);lamp(p,9,[(C[0]-p[0])/l,(C[1]-p[1])/l],[[.6,8.95,1.2]])}
    // 2 per ognuno dei 3 attraversamenti, 6 metri
    for(const [p,d,o]of[[W.S,[.93,-.37],5.9],[VERDI,V,4.9],[CROSS_S,st,4.9]])for(const s of[-1,1])lamp(side([p[0]+d[0]*2.4*s,p[1]+d[1]*2.4*s],d,o*s),6,[d[1]*s,-d[0]*s],[[.7,5.95,1.4]]);
  }
  return{C,R,INNER,EAST,arms,lanes,paths,island,busy,dist,furnish};
})();
