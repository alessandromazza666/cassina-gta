// Via Roma, chiesa e torri di via Kennedy, ricostruite guardando le foto di Mapillary (CC BY-SA 4.0):
// via Roma da adirricor (2020), via Kennedy da giubar (2020), alzaia del Naviglio da marcuscalabresus (2020).
// Nessuna foto è inclusa nel gioco. Piani, colori e posizioni sono letti a occhio.

// I due tratti che l'estratto OSM non aveva: dal cartello di Cassina a est al distributore a ovest
const ROMA_EAST=[[456,-70],[400,-43.5],[359,-24],[318,-5],[276,16],[256,26],[228,42],[212,53.5]];
const ROMA_WEST=[[9.5,156.5],[-15,160.5],[-45,166],[-84,175],[-120,183.5],[-161,192],[-207,201],[-242,208.5],[-300,220],[-354,232.5],[-409,244.5],[-455,254.5]];
// a est la strada finisce dove comincia la rotatoria di via Trieste
for(const p of[ROMA_WEST,[...ROMA_EAST.slice(0,6),ROTATORIA.EAST]])MAP.roads.push({t:1,n:MAP.names.indexOf('Via Roma'),p});
const ROMA_AXIS=[...ROMA_EAST,[186,64.5],[135.5,93.5],[69.5,131],[35.5,147.5],...ROMA_WEST];
// Fin dove si può andare: il centro del paese, più una fascia lungo via Roma
function townLimit(x,z){
  if(inPoly(x,z,COMUNE_BOUND))return[x,z];
  const inTown=[Math.max(-280,Math.min(280,x)),Math.max(-220,Math.min(208,z))];
  const X=Math.max(-450,Math.min(450,x)),[d,px,pz]=lineNear(X,z,ROMA_AXIS),k=Math.min(1,34/(d||1)),along=[px+(X-px)*k,pz+(z-pz)*k];
  const far=q=>Math.hypot(q[0]-x,q[1]-z);
  const [,bx,bz]=lineNear(x,z,COMUNE_RING);
  return [inTown,along,[bx,bz]].sort((a,b)=>far(a)-far(b))[0];
}
// Punto accanto all'asse, a o metri (positivo verso nord). La x è quella dell'asse solo per o piccoli:
// lo scarto cresce con o e con la pendenza della via, e le posizioni lette dalle foto ne tengono conto.
// Con base il punto parte da lì e si allontana dalla via ad angolo retto.
function romaAt(x,o,base=o){
  let i=1;while(i<ROMA_AXIS.length-1&&ROMA_AXIS[i][0]>x)i++;
  const a=ROMA_AXIS[i-1],b=ROMA_AXIS[i],t=(x-a[0])/(b[0]-a[0]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
  return[x+dz*base-dz*(o-base),a[1]+(b[1]-a[1])*t+dx*base+dx*(o-base)];
}
// Lotto rettangolare: il lato verso la via (o quello alla distanza base) fa da allineamento
function romaLot(x0,x1,o0,o1,base=Math.abs(o0)<Math.abs(o1)?o0:o1){
  const a=romaAt(x0,base),b=romaAt(x1,base),l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=x1<x0?1:-1,nx=-(b[1]-a[1])/l*k,nz=(b[0]-a[0])/l*k,P=(q,o)=>[q[0]+nx*(o-base),q[1]+nz*(o-base)];
  return[P(a,o0),P(b,o0),P(b,o1),P(a,o1)];
}

/* ---- facciate: due atlanti, una cella per tipo di campata ---- */
const CASA_N=10; // celle per lato
const casa={cells:new Map(),g:[]};
const casaQuad=(a,b,c,d,color,uv)=>quad(uv.sheet,a,b,c,d,color,uv);
function casaCell(key,draw){
  let n=casa.cells.get(key);const fresh=n===undefined;
  if(fresh){n=casa.cells.size;casa.cells.set(key,n)}
  const page=Math.floor(n/CASA_N**2),sheet='casa'+page;n%=CASA_N**2;
  if(!mats[sheet])mats[sheet]=new THREE.MeshLambertMaterial({map:tex(2048,2048,g=>{casa.g[page]=g;g.fillStyle='#cbb';g.fillRect(0,0,2048,2048)})});
  if(fresh){
    const g=casa.g[page];g.save();g.scale(8/CASA_N,8/CASA_N);g.translate(n%CASA_N*256,Math.floor(n/CASA_N)*256);g.beginPath();g.rect(0,0,256,256);g.clip();cutOut(g,draw);g.restore();
  }
  const e=4/2048,k=1/CASA_N,u=n%CASA_N*k,v=1-Math.floor(n/CASA_N)*k;
  return Object.assign([[u+e,v-k+e],[u+k-e,v-k+e],[u+k-e,v-e],[u+e,v-e]],{sheet});
}
const rect=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
const slats=(g,x,y,w,h)=>{for(let i=y+5;i<y+h-3;i+=7)rect(g,'#0004',x+4,i,w-8,3)};
// Piani alti: finestra con persiane, aperte, chiuse o a tapparella
function upperCell(wall,shut,mode){return casaCell(['u',wall,shut,mode].join(),g=>{
  rect(g,wall,0,0,256,256);
  if(mode=='blind'){rect(g,'#c9bfae',72,62,112,128);rect(g,shut,80,70,96,112);slats(g,76,70,104,112);rect(g,'#b9b1a2',66,190,124,9);return}
  rect(g,'#e9e0cd',82,54,92,142);
  if(mode=='open'){glass(g,90,62,76,128);rect(g,'#f4efe4',125,62,6,128);for(const x of[36,174]){rect(g,shut,x,58,46,134);slats(g,x,58,46,134)}}
  else{rect(g,shut,88,60,80,132);slats(g,86,60,42,132);slats(g,128,60,42,132);rect(g,'#0006',126,60,3,132)}
  rect(g,'#bdb3a0',76,196,104,8)})}
// Piano terra: w finestra con inferriata, d portone, s serranda, v vetrina, a androne ad arco, p portico, b muro
function groundCell(low,type,accent){if(!'sv'.includes(type))accent='';return casaCell(['g',low,type,accent||''].join(),g=>{
  rect(g,low,0,0,256,256);if(type!='p')rect(g,'#8f8b82',0,216,256,40);
  if(type=='w'){rect(g,'#e3dccd',74,66,108,112);glass(g,82,74,92,96);g.strokeStyle='#2d2c2b';g.lineWidth=3;for(let i=0;i<6;i++){g.beginPath();g.moveTo(90+i*15,74);g.lineTo(90+i*15,170);g.stroke()}}
  if(type=='d'){rect(g,'#d6cebd',78,52,100,204);rect(g,'#4c3a2e',88,62,80,194);for(const y of[74,134,194])rect(g,'#5e4a3b',96,y,64,48)}
  if(type=='s'){rect(g,'#cfc8ba',34,46,188,210);rect(g,'#6b6058',44,58,168,198);for(let y=62;y<256;y+=8)rect(g,'#0003',44,y,168,3);if(accent)rect(g,accent,34,28,188,28)}
  if(type=='v'){rect(g,'#a9a49a',20,46,216,210);glass(g,30,56,196,176);rect(g,'#2a2c30',124,56,6,176);rect(g,accent||'#5b5a57',16,22,224,32)}
  if(type=='a'){g.fillStyle='#b8b1a2';g.beginPath();g.arc(128,120,92,Math.PI,0);g.lineTo(220,256);g.lineTo(36,256);g.fill();const k=g.createLinearGradient(0,40,0,256);k.addColorStop(0,'#1c1a19');k.addColorStop(1,'#4a443e');g.fillStyle=k;g.beginPath();g.arc(128,122,78,Math.PI,0);g.lineTo(206,256);g.lineTo(50,256);g.fill()}
  if(type=='p'){rect(g,'#26262a',30,30,226,226);glass(g,70,84,150,130);const k=g.createLinearGradient(0,30,0,150);k.addColorStop(0,'#000a');k.addColorStop(1,'#0000');g.fillStyle=k;g.fillRect(30,30,226,120);rect(g,low,0,0,34,256);rect(g,'#0002',28,30,6,226)}
})}
function ironRail(){if(!mats.iron)mats.iron=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,transparent:true,alphaTest:.3,map:tex(128,128,g=>{g.clearRect(0,0,128,128);rect(g,'#3a3633',0,0,128,14);rect(g,'#3a3633',0,112,128,10);for(let x=3;x<128;x+=16)rect(g,'#3a3633',x,0,6,128)})});return'iron'}

// Una casa. Le facciate su strada seguono i tratti da est a ovest:
// [lunghezza, muro, zoccolo, campate del piano terra, persiane, insegna, balconi]
// Passaggio ad arco lungo la retta a-b: pass={a,b,half,top}. o è la distanza con segno dall'asse, l quella lungo l'asse
const passAt=({a,b},[x,z])=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;return{o:(z-a[1])*dx-(x-a[0])*dz,l:(x-a[0])*dx+(z-a[1])*dz}};
const archY=(k,o)=>{const u=Math.abs(o)/k.half;return u>=1?0:k.top-1.1+1.1*Math.sqrt(1-u*u)};
// Parte del poligono dove f è positiva, con f lineare
function clipTo(p,f){const out=[];p.forEach((a,i)=>{const c=p[(i+1)%p.length],u=f(a),v=f(c);if(u>=0)out.push(a);if(u>=0!=v>=0){const t=u/(u-v);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])}});return out}
// Pareti, volta e ostacoli di un passaggio che attraversa p in uno o più corpi
function passage(p,k,H,color){
  const cross=[];p.forEach((a,i)=>{const c=p[(i+1)%p.length],u=passAt(k,a),v=passAt(k,c);if(u.o>=0!=v.o>=0)cross.push(u.l+(v.l-u.l)*u.o/(u.o-v.o))});cross.sort((x,y)=>x-y);
  // taglia a metà di ogni cortile, così ogni pezzo resta un poligono semplice
  const cuts=[-1e6];for(let i=1;i+1<cross.length;i+=2)cuts.push((cross[i]+cross[i+1])/2);cuts.push(1e6);
  for(let i=1;i<cuts.length;i++){
    const slice=clipTo(clipTo(p,q=>passAt(k,q).l-cuts[i-1]),q=>cuts[i]-passAt(k,q).l);
    for(const s of[-1,1]){const part=clipTo(slice,q=>passAt(k,q).o*s-k.half);if(part.length<3)continue;addSolid(part,H);
      const e=part.map(q=>passAt(k,q)).filter(q=>Math.abs(q.o*s-k.half)<.01).map(q=>q.l);if(e.length<2)continue;
      const l=Math.hypot(k.b[0]-k.a[0],k.b[1]-k.a[1]),dx=(k.b[0]-k.a[0])/l,dz=(k.b[1]-k.a[1])/l,at=t=>[k.a[0]+dx*t-dz*k.half*s,k.a[1]+dz*t+dx*k.half*s],A=at(Math.min(...e)),C=at(Math.max(...e)),w=[[A[0],0,A[1]],[C[0],0,C[1]],[C[0],k.top,C[1]],[A[0],k.top,A[1]]];
      quad('solid',...(s>0?[w[1],w[0],w[3],w[2]]:w),color)}
    const roof=clipTo(clipTo(slice,q=>k.half-passAt(k,q).o),q=>k.half+passAt(k,q).o);if(roof.length<3)continue;
    for(const f of THREE.ShapeUtils.triangulateShape(roof.map(q=>new THREE.Vector2(...q)),[])){const [a,b,c]=f.map(n=>[roof[n][0],k.top,roof[n][1]]),up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0;up?tri('solid',a,c,b,color):tri('solid',a,b,c,color)}
  }
}
const house=s=>numbered(s,()=>buildHouse(s));
function buildHouse(s){
  let p=s.p;if(area(p)<0)p=p.slice().reverse();
  const fl=s.fl||2,G=s.gh||3.6,FH=s.fh||3,H=s.h??=G+(fl-1)*FH,shut=s.shut||'#4a3730';
  const pass=s.pass;if(pass)passage(p,pass,H,'#b5a88f');else addSolid(p,H);
  p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)return;
    const dx=(c[0]-a[0])/l,dz=(c[1]-a[1])/l,nx=dz,nz=-dx,ry=-Math.atan2(dz,dx),m=[(a[0]+c[0])/2,(a[1]+c[1])/2],r=lineNear(...m,ROMA_AXIS);
    const front=r[0]<(s.reach||24)&&(nx*(r[1]-m[0])+nz*(r[2]-m[1]))/r[0]>.8;
    const segs=front&&l>8&&(s.byEdge?s.byEdge(l):s.segs)||[[1,s.wall,s.low||s.wall,front?s.bays||'wdw':'bwb',shut,s.accent,front&&s.balcony]];
    // t cresce da est a ovest: in pianta basta partire dal vertice con la x maggiore
    const east=a[0]>c[0],P=t=>east?[a[0]+dx*t,a[1]+dz*t]:[c[0]-dx*t,c[1]-dz*t],sum=segs.reduce((q,v)=>q+v[0],0);
    const Q=(t0,t1,y0,y1,uv)=>{const A=P(t0),C=P(t1);east?casaQuad([C[0],y0,C[1]],[A[0],y0,A[1]],[A[0],y1,A[1]],[C[0],y1,C[1]],'#fff',uv):casaQuad([A[0],y0,A[1]],[C[0],y0,C[1]],[C[0],y1,C[1]],[A[0],y1,A[1]],'#fff',uv)};
    let t=0,k=0;
    for(const [w,wall,low,bays,sh,accent,balcony]of segs){
      const L=w/sum*l,n=Math.max(1,Math.round(L/3.5)),bw=L/n;
      for(let q=0;q<n;q++,k++){const t0=t+q*bw,t1=t0+bw;
        const cell=groundCell(low,bays[q%bays.length],accent);
        const o0=pass&&passAt(pass,P(t0)).o,o1=pass&&passAt(pass,P(t1)).o;
        if(pass&&Math.min(o0,o1)<pass.half&&Math.max(o0,o1)>-pass.half){ // la campata è tagliata dall'arco
          const N=24,plain=groundCell(low,'b'),[u0,v0]=plain[0],[u1,v1]=plain[2];
          for(let i=0;i<N;i++){const f=i/N,h=(i+1)/N,A=P(t0+bw*f),C=P(t0+bw*h),ya=archY(pass,o0+(o1-o0)*f),yc=archY(pass,o0+(o1-o0)*h);
            const U=(f,y)=>[u0+(u1-u0)*f,v0+(v1-v0)*y/G],uv=Object.assign(east?[U(h,yc),U(f,ya),U(f,G),U(h,G)]:[U(f,ya),U(h,yc),U(h,G),U(f,G)],{sheet:plain.sheet});
            const a0=[A[0],ya,A[1]],a1=[A[0],G,A[1]],c0=[C[0],yc,C[1]],c1=[C[0],G,C[1]];east?casaQuad(c0,a0,a1,c1,'#fff',uv):casaQuad(a0,c0,c1,a1,'#fff',uv)}
        }else Q(t0,t1,0,G,cell);
        for(let f=1;f<fl;f++){
          Q(t0,t1,G+(f-1)*FH,G+f*FH,upperCell(wall,sh||shut,s.blind?'blind':(k*7+f*5+j)%4?'open':'shut'));
          if(balcony&&(k+f)%2==0){const [x,z]=P(t0+bw/2),y=G+(f-1)*FH+.1,d=.95,W=bw*.42;
            box(x+nx*d/2,y,z+nz*d/2,W*2,.16,d,ry,'#b9b2a6');
            const at=(u,o)=>[x+dx*u+nx*o,z+dz*u+nz*o];
            for(const [e,g]of[[at(-W,0),at(-W,d)],[at(-W,d),at(W,d)],[at(W,d),at(W,0)]]){const v=Math.hypot(e[0]-g[0],e[1]-g[1]);
              quad(ironRail(),[e[0],y,e[1]],[g[0],y,g[1]],[g[0],y+1.05,g[1]],[e[0],y+1.05,e[1]],'#fff',[[0,0],[v,0],[v,1],[0,1]])}}
        }}
      // pluviale fra una casa e l'altra
      if(t>0){const [x,z]=P(t),y=pass&&archY(pass,passAt(pass,[x,z]).o)?G:0;box(x+nx*.08,(y+H)/2,z+nz*.08,.12,H-y,.12,ry,'#5a4a42')}
      t+=L}
    if(fl>2||s.band)box(m[0]+nx*.05,G,m[1]+nz*.05,l,.16,.16,ry,'#d9d0bd');
    if(s.roof=='flat')box(m[0]+nx*.3,H+.12,m[1]+nz*.3,l+.6,.3,.9,ry,'#6d645b');
    edges.push(a[0],pass?archY(pass,passAt(pass,a).o):0,a[1],a[0],H,a[1]);
  });
  roofOver(p,H,s);b2(s,p,fl,H);
  return H;
}
// Registra la casa fra gli edifici, così marciapiedi e insegne la vedono
function b2(s,p,fl,H){MAP.buildings.push({l:fl,c:'',t:'',p,fl,h:H,shops:true,roma:true})}
function roofOver(p,H,s){
  const c=s.tile||'#a4583a',o=.75;
  if(s.roof=='flat'){flat(p,H+.26,'#8b8780','tetto');return}
  if(p.length==4&&!s.strip){ // due falde con il colmo sul lato lungo
    const d=(m,n)=>Math.hypot(p[m][0]-p[n][0],p[m][1]-p[n][1]),k=d(0,1)>=d(1,2)?0:1,q=[0,1,2,3].map(i=>p[(i+k)%4]);
    pitched(q[0],q[1],q[2],q[3],H,Math.min(2.6,Math.min(d(0,1),d(1,2))*.22),o,c,s.wall);return}
  flat(p,H+.02,'#8a5a45','solid');
  p.forEach((a,j)=>{const b=p[(j+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<14)return;
    // la falda non deve uscire dalla pianta: dove il corpo è stretto si riduce, o si salta
    const ix=-(b[1]-a[1])/l,iz=(b[0]-a[0])/l,fits=D=>[.12,.5,.88].every(t=>inPoly(a[0]+(b[0]-a[0])*t+ix*D,a[1]+(b[1]-a[1])*t+iz*D,p));
    let D=s.depth||8;while(D>=4&&!fits(D-.3))D-=.5;if(D<4)return;
    const nx=-ix*D,nz=-iz*D;pitched(a,b,[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz],H,1.7,o,c,s.wall)});
}
// plain: tetto di rimesse e serre, senza comignolo
function pitched(a,b,c,d,H,rise,o,color,wall,plain,skin='roof'){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),w=Math.hypot(d[0]-a[0],d[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=[(d[0]-a[0])/w,(d[1]-a[1])/w];
  const P=(s,t,y)=>[a[0]+u[0]*s+v[0]*t,y,a[1]+u[1]*s+v[1]*t],e=.35,y0=H+.05-rise*o/(w/2),r=H+rise+.05,U=[[0,0],[l/2,0],[l/2,2.2],[0,2.2]];
  const both=(k,q,color,uv)=>{quad(k,...q,color,uv);quad(k,...q.slice().reverse(),k=='roof'?'#6b4a3a':color,uv&&uv.slice().reverse())};
  both(skin,[P(l+e,-o,y0),P(-e,-o,y0),P(-e,w/2,r),P(l+e,w/2,r)],color,U);
  both(skin,[P(-e,w+o,y0),P(l+e,w+o,y0),P(l+e,w/2,r),P(-e,w/2,r)],color,U);
  for(const s of[0,l]){const q=[P(s,0,H),P(s,w,H),P(s,w/2,H+rise)];tri('solid',...q,wall);tri('solid',...q.reverse(),wall)}
  if(plain)return;
  const m=P(l*.3,w*.42,r+.3);box(m[0],m[1],m[2],.7,1.5,.7,-Math.atan2(u[1],u[0]),'#8f6a55');
}

/* ---- edifici che in OSM hanno già una pianta (chiave: primo vertice) ---- */
const CREAM='#e6d7b0',BROWN='#4b3630';
const ROMA_REAL={ // passano dal generatore comune, con i dati veri
  '134.5,25.5':{fl:5,style:'condo',color:'#bd6239',rail:'#54504c',top:'#8a7a68'},
  '198,18':{fl:3,style:'condo',color:'#ddd2a4',rail:'#e9e4d6',top:'#7d7468',awning:'#3f9ccf'},
  '148,52.5':{fl:2,style:'villa',color:'#8d6450'},
  '198.5,2.5':{fl:2,style:'villa',color:'#e4dabd'},
  '68.5,107.5':{fl:2,style:'villa',color:'#cbd8c2'}
};
const SIGN_BLUE='#2492d1';
const ROMA_HOUSES={
  '79,99.5':b=>[{p:b.p,fl:2,wall:'#4a3532',low:'#4a3532',shut:'#c79a4b',blind:true,bays:'wdww',fh:3.2}],
  '78.5,143.5':b=>[{p:b.p,fl:3,wall:'#d3ccbb',low:'#a4654c',bays:'vsvd',balcony:true}],
  '102.5,130.5':b=>[{p:b.p,fl:3,wall:'#cfc8b8',low:'#a4654c',bays:'svvd',balcony:true}],
  '53,149':b=>[{p:b.p,fl:3,wall:CREAM,low:CREAM,shut:BROWN,bays:'sdws',strip:true,fh:2.9,band:true}],
  '39.5,155':b=>[{p:b.p,fl:2,wall:CREAM,low:CREAM,shut:'#5b6a6e',bays:'vvv',balcony:true,band:true}],
  '-13.5,152':()=>[
    // palazzo d'angolo con via Matteotti
    {p:[[46.5,114],[58,109],[63,120],[42,129],[39,124],[49,119]],fl:5,wall:'#dcbd8e',low:'#b87a52',shut:'#6b6a62',blind:true,bays:'vvvd',balcony:true,roof:'flat',accent:'#26302f'},
    {p:[[33.5,102.5],[39,124],[42,129],[45,135.5],[33,127.5],[27,104.5]],fl:2,wall:'#e6d282',low:'#d9cfae',strip:true,depth:5},
    // cortina lungo la via: gialla, rosa, crema
    {p:[[45,135.5],[23,147],[-13.5,152],[-16,140.5],[12.5,135],[21.5,134],[33,127.5]],fl:2,wall:'#e8d078',low:'#bdb8aa',strip:true,depth:9,shut:BROWN,
      byEdge:e=>e>30?[[10,'#e8c8be','#c9c2b6','dv',BROWN,'#8d8a84'],[18,'#dfcb92','#d9cda6','vpv','#5a3a2c','#dfe3e2'],[9,'#e3d08c','#d8c790','aw','#4b3630']]
        :[[25,'#edd36c','#b9b5a9','vavvdvv',BROWN,'#8d8a84']]},
    {p:[[-12.5,140],[-14,128.5],[-1.5,126],[-2.5,119],[-1,107],[-15.5,108],[-17.5,96.5],[15,90],[24,91.5],[26.5,102.5],[16.5,103.5],[12.5,135]],fl:3,wall:'#d9c08f',strip:true,depth:9}],
  // il fianco verso l'androne arretra di poco: la strada privata passa accanto
  '-60.5,137.5':b=>[{p:b.p.map(q=>({'-60.5,137.5':[-59,137.6],'-61.5,132':[-59.7,131.8],'-60,143':[-58.2,143.1]})[q.join()]||q),fl:2,wall:'#d8bd8a',strip:true,depth:8,shut:'#8b8a80',
    segs:[[12,'#cbc8bd','#8b867c','wdwd','#8b8f88'],[6,'#dcb88a','#efcd48','vv','#c9c2b2',SIGN_BLUE],[6,'#dcb88a','#8e959c','wd','#a9aaa2']]}],
  '-93,119.5':b=>[{p:b.p.map(q=>({'-60.5,137.5':[-58.6,137.2],'-59.5,147.5':[-57.2,147.1]})[q.join()]||q),pass:{a:[-57.4,169],b:[-61.4,137.7],half:2.2,top:3.3},fl:2,wall:'#d9b469',strip:true,depth:9,
    segs:[[9,'#d2a54e','#a7a39a','ww',BROWN],[10,'#e0b064','#d9ab62','ssd',BROWN,'#ece8de'],[10,'#db953f','#d18d3c','sv',BROWN,'#dfe3e2'],[10,'#aecb9b','#c3cbb2','sa','#3f4a43','#d8dcd0']]}]
};
// L'ala del Municipio lungo la via: intonaco bruno, due file di finestre con tapparelle gialle
const MUNI_WING=['140,66.5','145,75','108.5,96','98.5,79'];
function muniWing(a,c,H){
  if(!MUNI_WING.includes(a.join())||!MUNI_WING.includes(c.join()))return false;
  const wall='#54403b',l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.round(l/3.6),P=t=>[a[0]+(c[0]-a[0])*t/n,a[1]+(c[1]-a[1])*t/n];
  for(let q=0;q<n;q++){const A=P(q),C=P(q+1);
    for(const [y0,y1,uv]of[[0,1.4,groundCell(wall,'b')],[1.4,1.4+(H-1.4)/2,upperCell(wall,'#cf9f4c','blind')],[1.4+(H-1.4)/2,H,upperCell(wall,'#cf9f4c','blind')]])
      casaQuad([C[0],y0,C[1]],[A[0],y0,A[1]],[A[0],y1,A[1]],[C[0],y1,C[1]],'#fff',uv)}
  return true;
}

/* ---- edifici visti nelle foto ma assenti dall'estratto OSM ---- */
function romaExtras(){
  // lato nord
  house({p:romaLot(-104.8,-139,7,16),fl:2,wall:'#ecd98c',low:'#e8d9a0',shut:'#2f5a49',segs:[[12,'#ecd77f','#ead688','vda','#2f5a49','#b9483c'],[12,'#e9d793','#e2d4a4','sdv','#2f5a49','#22406e'],[10,'#e6d596','#dfd2a2','wdw','#2f5a49']]});
  house({p:romaLot(-143,-152,9,16),fl:1,wall:'#e4d9ae',low:'#e4d9ae',bays:'vv',accent:'#d8dadb',roof:'flat'});
  // lato sud
  house({p:romaLot(37,20,-11,-20),fl:2,wall:'#d9c49c',low:'#cdb78e',shut:'#6a5b4e',bays:'ppp'});
  house({p:romaLot(8,-12,-7.5,-17),fl:3,wall:'#ebd382',low:'#e6cc7a',shut:'#6e3f31',bays:'wwdw',fh:2.8});
  house({p:romaLot(-13,-27,-7.5,-19),fl:4,wall:'#e09470',low:'#d9d2c4',shut:'#3c6a58',bays:'pp',balcony:true});
  brickOffice(romaLot(-49,-72,-9.5,-22));
  house({p:romaLot(-74,-96,-8.5,-19),fl:3,wall:'#e2c489',low:'#dcc08a',shut:'#6a4a3a',bays:'dvwv',accent:'#33302e',fh:2.9});
  terraces(romaLot(-104,-123,-14,-25));
  house({p:romaLot(-143,-163,-17,-30),fl:6,wall:'#dc8f6b',low:'#e4ddd0',shut:'#e6e0d2',blind:true,bays:'v',accent:'#7a2432',balcony:true,roof:'flat',reach:30,
    segs:[[5,'#dc8f6b','#e4ddd0','v','#e6e0d2','#7a2432'],[10,'#a9553a','#e4ddd0','v','#e6e0d2','#7a2432',1],[5,'#dc8f6b','#e4ddd0','v','#e6e0d2','#7a2432']]});
  church();
  romaEnds();
  // muretto e pilastrini del giardino con il cedro
  for(const [x0,x1]of[[-29,-37],[-39.5,-47]]){const a=romaAt(x0,-8.2),b=romaAt(x1,-8.2),l=Math.hypot(b[0]-a[0],b[1]-a[1]),r=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    box((a[0]+b[0])/2,.45,(a[1]+b[1])/2,l,.9,.35,r,'#b5ada0');for(const q of[a,b])box(q[0],.75,q[1],.5,1.5,.5,r,'#c9c1b2');addSolid([romaAt(x0,-8),romaAt(x1,-8),romaAt(x1,-8.4),romaAt(x0,-8.4)],1)}
}
// Palazzina in mattoni con travi nere e copertura molto sporgente
function brickOffice(p){
  if(area(p)<0)p=p.slice().reverse();
  const H=11,[cx,cz]=centroid(p),big=k=>p.map(a=>[cx+(a[0]-cx)*k,cz+(a[1]-cz)*k]);addSolid(p,H);
  const wall=casaCell('uffici',g=>{rect(g,'#a5533b',0,0,256,256);for(let y=0;y<256;y+=7)rect(g,'#0001',0,y,256,2);glass(g,14,18,228,58);for(const x of[36,108,180]){rect(g,'#5f2f25',x-5,118,50,112);glass(g,x,122,40,104)}rect(g,'#2a2829',0,0,10,256);rect(g,'#2a2829',0,244,256,12)});
  const low=casaCell('ufficiBasso',g=>{rect(g,'#242326',0,0,256,256);glass(g,16,60,224,160);rect(g,'#e3b62c',20,40,90,26);rect(g,'#2a2829',0,0,10,256)});
  p.forEach((a,j)=>{const c=p[(j+1)%4],l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.round(l/4.2);
    for(let q=0;q<n;q++){const P=t=>[a[0]+(c[0]-a[0])*t/n,a[1]+(c[1]-a[1])*t/n],A=P(q),C=P(q+1);
      for(const [y0,y1,uv]of[[0,3.6,low],[3.6,7.3,wall],[7.3,H,wall]])casaQuad([C[0],y0,C[1]],[A[0],y0,A[1]],[A[0],y1,A[1]],[C[0],y1,C[1]],'#fff',uv)}});
  slab(big(1.19),H,H+.35,'#33302f');slab(big(1.03),H+.35,H+1,'#4a4644');
  b2({},p,3,H);
}
// Condominio chiaro con terrazze continue color crema
function terraces(p,fl=4,wall='#ead9cf'){
  if(area(p)<0)p=p.slice().reverse();
  const [cx,cz]=centroid(p),big=(kx)=>p.map(a=>{const l=Math.hypot(a[0]-cx,a[1]-cz);return[a[0]+(a[0]-cx)/l*kx,a[1]+(a[1]-cz)/l*kx]});
  const s={p,fl,wall,low:'#d9cfb0',shut:'#5a4a40',bays:'pvpv',tile:'#8a4f3a',fh:3};const out=big(2.3);house(s);
  for(let f=1;f<fl;f++){const y=3.6+(f-1)*3;slab(out,y-.15,y+.1,'#e8dfae');
    out.forEach((a,j)=>{const c=out[(j+1)%4],l=Math.hypot(c[0]-a[0],c[1]-a[1]);box((a[0]+c[0])/2,y+.55,(a[1]+c[1])/2,l,.95,.14,-Math.atan2(c[1]-a[1],c[0]-a[0]),'#ece2a9')})}
}
/* ---- i due estremi della via ---- */
function hedge(x0,x1,o,h=1.5,w=1.1){
  if(!mats.hedge)mats.hedge=new THREE.MeshLambertMaterial({map:tex(256,256,g=>{rect(g,'#3f5a2c',0,0,256,256);let s=91;const r=()=>(s=s*16807%2147483647)/2147483647;
    for(let i=0;i<5200;i++){g.fillStyle=['#2c4320','#4f7034','#66883f','#385128'][Math.floor(r()*4)];g.beginPath();g.ellipse(r()*256,r()*256,3.5,2,r()*3,0,7);g.fill()}})});
  const n=Math.max(1,Math.round((x0-x1)/10));
  const onPath=x=>{const q=romaAt(x,o+w/2);return PATHS.some(r=>lineNear(...q,r.p)[0]<1.4+w/2)};
  const PATHS=[...MAP.roads,...COMUNE_ROADS].filter(r=>r.t==6);
  for(let i=0;i<n;i++){let a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n;const s=Math.sign(b-a);
    while((b-a)*s>.5&&onPath(a))a+=s*.5;while((b-a)*s>.5&&onPath(b))b-=s*.5; // la siepe finisce prima della ciclabile
    if((b-a)*s<1)continue;
    let p=[romaAt(a,o),romaAt(b,o),romaAt(b,o+w),romaAt(a,o+w)];if(area(p)<0)p.reverse();
    if([0,.5,1].some(t=>{const q=romaAt(a+(b-a)*t,o+w/2);return MAP.roads.some(r=>r.t<5&&lineNear(...q,r.p)[0]<(r.t==1?5.2:4.4))}))continue;
    p.forEach((q,j)=>{const c=p[(j+1)%4],l=Math.hypot(c[0]-q[0],c[1]-q[1])/2;quad('hedge',[c[0],0,c[1]],[q[0],0,q[1]],[q[0],h,q[1]],[c[0],h,c[1]],'#fff',[[l,0],[0,0],[0,h/2],[l,h/2]])});
    const y=p.map(q=>[q[0],h,q[1]]),l=(a-b)/2;quad('hedge',y[0],y[3],y[2],y[1],'#fff',[[0,0],[0,.5],[l,.5],[l,0]]);addSolid(p,h)}
}
// Recinzioni basse: legno a croci oppure guardrail
function lowFence(x0,x1,o,rail){
  const n=Math.round((x0-x1)/2.5);
  for(let i=0;i<n;i++){const a=romaAt(x0+(x1-x0)*i/n,o),b=romaAt(x0+(x1-x0)*(i+1)/n,o),l=Math.hypot(b[0]-a[0],b[1]-a[1]),ry=-Math.atan2(b[1]-a[1],b[0]-a[0]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    if([a,m,b].some(q=>[...MAP.roads,...COMUNE_ROADS].some(r=>r.t<5&&lineNear(q[0],q[1],r.p)[0]<Math.min(3.5,r.w/2+.3))))continue; // varco dove sbocca una strada
    if(rail){box(a[0],.4,a[1],.12,.8,.12,ry,'#7d8488');box(m[0],.68,m[1],l,.32,.08,ry,'#b9bfc2');railing(a,b,.9);continue}
    box(a[0],.55,a[1],.13,1.1,.13,ry,'#6e5138');box(m[0],1.02,m[1],l,.11,.11,ry,'#7b5c40');railing(a,b);
    for(const [u,v]of[[a,b],[b,a]])for(const s of[1,-1]){const q=[[u[0],.15,u[1]],[v[0],.9,v[1]],[v[0],1,v[1]],[u[0],.25,u[1]]];quad('solid',...(s>0?q:q.reverse()),'#7b5c40')}}
}
// Distributore: pensilina, pilastri, colonnine e chiosco
function fuel(x0,x1,o0,o1,stripe){
  const p=romaLot(x0,x1,o0,o1),grow=k=>{const c=centroid(p);return p.map(a=>[c[0]+(a[0]-c[0])*k,c[1]+(a[1]-c[1])*k])};
  flat(grow(1.45),.09,'#6f6f73');slab(p,4.7,5.6,'#eceded');slab(grow(1.012),4.95,5.2,stripe);
  const m=(o0+o1)/2,near=Math.abs(o0)<Math.abs(o1)?o0:o1,ry=-Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]);
  for(const t of[.22,.78]){const x=x0+(x1-x0)*t,[cx,cz]=romaAt(x,m,near);box(cx,2.4,cz,.5,4.8,.5,ry,'#d5d7d8');posts.push([cx,cz,.5]);
    for(const d of[-2.4,2.4]){const [px,pz]=romaAt(x+d,m,near);box(px,.12,pz,1.6,.2,1.1,ry,'#c9c6bd');box(px,1,pz,.75,1.7,.55,ry,'#e6e7e7');box(px,1.45,pz,.6,.5,.6,ry,'#2a3540');box(px,1.95,pz,.8,.2,.6,ry,stripe);posts.push([px,pz,.6])}}
}
function romaEnds(){
  // --- est, lato nord
  hedge(400,346,7);lowFence(338,305,6.6,true);
  hedge(287,221,8,1.4);
  // --- est, lato sud
  hedge(455,428,-8,2);hedge(396,330,-8.4,1.6);
  flat(romaLot(425,400,-8,-24),.07,'#77767c');
  flat(romaLot(256,216,-13,-29),.07,'#77767c');
  fuel(153,139,-11,-20,'#2b5fb0');
  // cartello di inizio paese, per chi arriva da est
  {const [x,z]=romaAt(438,-9),a=romaAt(440,0),b=romaAt(436,0),ry=Math.atan2(a[0]-b[0],a[1]-b[1]);
    for(const s of[-1,1])box(x+Math.cos(ry)*s,1.2,z-Math.sin(ry)*s,.09,2.4,.09,ry,'#8a8f93');
    box(x,2.3,z,2.6,1.1,.06,ry,'#8a8f93');SIGNS.push([x+Math.sin(ry)*.05,2.3,z+Math.cos(ry)*.05,ry,2.5,1,"CASSINA DE' PECCHI"]);posts.push([x,z,1])}
  // --- ovest, lato nord
  hedge(-185,-203,7.6,1.7);hedge(-226,-338,7,1.5);hedge(-356,-393,7,1.5);
  {const a=romaAt(-340,10),b=romaAt(-354,10),l=Math.hypot(b[0]-a[0],b[1]-a[1]),ry=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    box((a[0]+b[0])/2,1.6,(a[1]+b[1])/2,l,3.2,.4,ry,'#a39d92');addSolid(romaLot(-340,-354,9.7,10.3,10),3);
    ['#2f8f57','#2b5fb0','#e8e4da','#2f8f57'].forEach((c,i)=>{const [x,z]=romaAt(-342-i*3.4,11.2);box(x,4.2,z,.1,8.4,.1,ry,'#b5483a');posts.push([x,z,.15]);box(x-.55,7.6,z,1.1,.8,.04,ry,c)})}
  fuel(-400,-420,9,21,'#e8b51f');
  // --- ovest, lato sud
  hedge(-222,-296,-8.4,1.7);
  lowFence(-300,-452,-7);
  // campo sportivo con le reti alte
  flat(romaLot(-302,-392,-13,-62,-12),.05,'#5c7a40');
  for(const [a,b,c,d]of[[-304,-390,-15,-15.2],[-304,-390,-60,-60.2],[-304,-304.2,-15,-60],[-389.8,-390,-15,-60],[-346.9,-347.1,-15,-60]])flat(romaLot(a,b,c,d,-12),.09,'#eef0e6');
  if(!mats.net)mats.net=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.5,map:tex(128,128,g=>{g.clearRect(0,0,128,128);g.strokeStyle='#3f5a4a';g.lineWidth=2;for(let i=0;i<=128;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i,128);g.moveTo(0,i);g.lineTo(128,i);g.stroke()}})});
  for(let x=-302;x>-392;x-=10){const a=romaAt(x,-12),b=romaAt(x-10,-12);box(a[0],4.5,a[1],.12,9,.12,0,'#8b9499');posts.push([a[0],a[1],.2]);quad('net',[a[0],.1,a[1]],[b[0],.1,b[1]],[b[0],9,b[1]],[a[0],9,a[1]],'#fff',[[0,0],[5,0],[5,4.5],[0,4.5]])}
  addSolid(romaLot(-302,-392,-11.8,-12.2,-12),4);
  for(const x of[-318,-376]){const [X,Z]=romaAt(x,-64,-12);box(X,9,Z,.35,18,.35,0,'#8b9499');posts.push([X,Z,.25]);box(X,18,Z,3.4,1.2,.4,.2,'#d9dde0')}
}
const SIGNS=[]; // cartelli posati da world.js quando le scritte sono pronte

// Chiesa: facciata chiara con timpano, navata e campanile con orologio
function church(){
  const F=romaLot(-94.5,-104.4,8.5,27),W='#d9d3c4',H=9;addSolid(F,H);
  const q=area(F)<0?F.slice().reverse():F;slab(q,0,H,W);b2({},q,2,H);
  const [a,b,c,d]=F;
  // navata: colmo perpendicolare alla via
  pitched(b,c,d,a,H,3,.45,'#a4583a',W);
  const face=(x,o)=>romaAt(x,o),u=[(b[0]-a[0]),(b[1]-a[1])],l=Math.hypot(...u),ry=-Math.atan2(u[1],u[0]),mx=-99.45;
  for(const [y,h,w,t]of[[H+.1,.45,10.6,.7],[5.4,.3,10.2,.4]]){const m=face(mx,8.5+.0);box(m[0],y,m[1],w,h,t,ry,'#e8e3d6')}
  for(const x of[-95,-98,-101,-103.9]){const m=face(x,8.4);box(m[0],4.5,m[1],.7,9,.35,ry,'#e6e0d2')}
  {const m=face(mx,8.35);box(m[0],1.9,m[1],2.2,3.8,.3,ry,'#c9c1b0');box(m[0],1.7,m[1],1.6,3.4,.42,ry,'#4d3628');box(m[0],4,m[1],2.8,.35,.6,ry,'#e8e3d6');box(m[0],6.9,m[1],1.7,1.9,.3,ry,'#e8e3d6');box(m[0],6.9,m[1],1.2,1.4,.38,ry,'#3b4f63')}
  // campanile
  const t=romaAt(-91.6,13,8.5),S=4.4,Y=16.5,tower=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>[t[0]+(Math.cos(ry)*i+Math.sin(ry)*k)*S/2,t[1]+(-Math.sin(ry)*i+Math.cos(ry)*k)*S/2]);
  addSolid(tower,24);box(t[0],Y/2,t[1],S,Y,S,ry,'#cbc4b4');
  for(const [y,k,h]of[[11.2,.35,.3],[Y,.9,.5],[Y+4.6,1,.6]])box(t[0],y,t[1],S+k,h,S+k,ry,'#ddd7c8');
  const bell=casaCell('cella',g=>{rect(g,'#cfc8b8',0,0,256,256);for(const x of[70,186]){g.fillStyle='#262322';g.beginPath();g.arc(x,104,36,Math.PI,0);g.lineTo(x+36,230);g.lineTo(x-36,230);g.fill()}rect(g,'#e4decf',118,50,20,206)});
  const clock=casaCell('orologio',g=>{rect(g,'#cbc4b4',0,0,256,256);g.fillStyle='#8f887a';g.beginPath();g.arc(128,128,92,0,7);g.fill();g.fillStyle='#f1ecdf';g.beginPath();g.arc(128,128,80,0,7);g.fill();g.strokeStyle='#2b2826';g.lineWidth=9;g.beginPath();g.moveTo(128,72);g.lineTo(128,128);g.lineTo(168,150);g.stroke();g.lineWidth=5;for(let i=0;i<12;i++){const r=i*Math.PI/6;g.beginPath();g.moveTo(128+66*Math.cos(r),128+66*Math.sin(r));g.lineTo(128+76*Math.cos(r),128+76*Math.sin(r));g.stroke()}});
  const T=area(tower)<0?tower.slice().reverse():tower;
  T.forEach((a,j)=>{const c=T[(j+1)%4],nx=(c[1]-a[1])/S,nz=-(c[0]-a[0])/S;
    const side=(o,i,y0,y1,uv)=>{const p=[a[0]+(c[0]-a[0])*i+nx*o,a[1]+(c[1]-a[1])*i+nz*o],q=[c[0]-(c[0]-a[0])*i+nx*o,c[1]-(c[1]-a[1])*i+nz*o];casaQuad([q[0],y0,q[1]],[p[0],y0,p[1]],[p[0],y1,p[1]],[q[0],y1,q[1]],'#fff',uv)};
    side(0,0,Y+.2,Y+4.4,bell);side(.03,.2,12.2,14.9,clock)});
  // lanterna e cupolino
  const ring=(r,y)=>Array.from({length:8},(_,i)=>[t[0]+r*Math.cos(i*Math.PI/4+.39),y,t[1]+r*Math.sin(i*Math.PI/4+.39)]);
  const rings=[ring(1.9,Y+4.9),ring(1.75,Y+6.2),ring(1.95,Y+6.3),ring(1.5,Y+7.2),ring(.7,Y+7.8),ring(.05,Y+8.2)];
  for(let i=1;i<rings.length;i++)for(let k=0;k<8;k++){const n=(k+1)%8;quad('solid',rings[i-1][n],rings[i-1][k],rings[i][k],rings[i][n],i<3?'#d5cfc0':'#8d9189')}
  box(t[0],Y+9,t[1],.08,1.8,.08,0,'#3a3633');box(t[0],Y+9.4,t[1],.7,.08,.08,ry,'#3a3633');
}

/* ---- torri di via Kennedy: rivestimento bruno, balconi bianchi con le teste curve ---- */
const TOWERS={'94.5,-152.5':1,'143,-151':1,'194,-150.5':1};
function kennedyTower(b){
  let p=b.p;if(area(p)<0)p=p.slice().reverse();
  const FL=b.fl=7,G=3.1,FH=3,H=b.h=G+(FL-1)*FH;b.shops=false;addSolid(p,H);
  const clad=casaCell('torre',g=>{rect(g,'#5f4a47',0,0,256,256);for(let y=0;y<256;y+=8)rect(g,'#ffffff0c',0,y,256,1);rect(g,'#cfc6b6',80,66,96,116);rect(g,'#c98d74',86,72,84,104);for(let y=78;y<174;y+=8)rect(g,'#0002',86,y,84,2)});
  const lodge=casaCell('loggia',g=>{rect(g,'#cbbd9f',0,0,256,256);rect(g,'#efe8da',62,50,132,206);rect(g,'#bf8a74',70,58,116,120);for(let y=64;y<178;y+=8)rect(g,'#0002',70,y,116,2);rect(g,'#6f625a',70,178,116,78);rect(g,'#efe8da',125,58,6,198)});
  if(!mats.rail)throw new Error('manca il parapetto dei balconi');
  p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/l,uz=(c[1]-a[1])/l,nx=uz,nz=-ux,n=Math.max(1,Math.round(l/4));
    const sunny=Math.abs(nx)>.7&&l>7;
    for(let q=0;q<n;q++)for(let f=0;f<FL;f++){const A=[a[0]+ux*l*q/n,a[1]+uz*l*q/n],C=[a[0]+ux*l*(q+1)/n,a[1]+uz*l*(q+1)/n],y0=f?G+(f-1)*FH:0,y1=G+f*FH;
      casaQuad([C[0],y0,C[1]],[A[0],y0,A[1]],[A[0],y1,A[1]],[C[0],y1,C[1]],'#fff',sunny?lodge:clad)}
    if(!sunny)return;
    // balcone continuo; la testa verso nord gira l'angolo in curva
    const north=uz<0?1:-1,at=(u,o)=>[a[0]+ux*u+nx*o,a[1]+uz*u+nz*o],D=1.6,row=[];
    const head=s=>Array.from({length:7},(_,i)=>{const t=i*Math.PI/12;return[s>0?l-.4+Math.sin(t)*1.9:.4-Math.sin(t)*1.9,Math.cos(t)*D]});
    if(north>0)row.push([.3,0],[.3,D],...head(1),[l+1.5,-2.2],[l,-2.2],[l,0]);else row.push([l-.3,0],[l-.3,D],...head(-1),[-1.5,-2.2],[0,-2.2],[0,0]);
    const o=row.map(q=>at(...q));
    for(let f=1;f<=FL;f++){const y=G+(f-1)*FH;slab(o,y-.12,y+(f==FL?.2:.1),'#e9e3d6');if(f==FL)break;
      for(let i=1;i<o.length-2;i++){const e=o[i-1],g=o[i],v=Math.max(.2,Math.hypot(e[0]-g[0],e[1]-g[1]));quad('rail',[e[0],y+.1,e[1]],[g[0],y+.1,g[1]],[g[0],y+1.05,g[1]],[e[0],y+1.05,e[1]],'#fff',[[0,0],[v,0],[v,1],[0,1]])}}
    for(const i of[1,5]){const [x,z]=o[i];box(x,H/2,z,.07,H,.07,0,'#efe9de');posts.push([x,z,.12])}
  });
  slab(p,H,H+.35,'#e6dfd1');const [x,z]=centroid(p);box(x,H+1.5,z,4,2.4,4,-.4,'#8a7468');box(x,H+2.8,z,4.5,.2,4.5,-.4,'#e6dfd1');
}

/* ---- alzaia del Naviglio: parapetto a croci e mezzeria della ciclabile ---- */
function towpath(W){
  const fence=[[268,-168.15],[-86,-175.7]],[a,b]=fence,l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,ry=-Math.atan2(uz,ux),K='#2c2b2c';
  const P=(t,y)=>[a[0]+ux*t,y,a[1]+uz*t+.55];
  let from=null;const shut=t=>{if(from===null)return;const u=P(from,0),v=P(t,0);railing([u[0],u[2]],[v[0],v[2]],1.2);from=null};
  for(let t=0;t<l-2;t+=2.4){const m=P(t+1.2,0);if(MAP.roads.some(r=>r.t<6&&lineNear(m[0],m[2],r.p)[0]<r.w/2+1.4)){shut(t);continue}
    if(from===null)from=t;if(t+2.4>=l-2)shut(t+2.4);
    const p=P(t,0);box(p[0],.62,p[2],.1,1.25,.1,ry,K);box(m[0],1.2,m[2],2.4,.09,.12,ry,'#4a423c');box(m[0],.2,m[2],2.4,.05,.05,ry,K);
    for(const s of[0,1]){const A=P(t+(s?2.35:.05),.22),B=P(t+(s?.05:2.35),1.15),d=.03;
      for(const q of[1,-1])quad('solid',...(q>0?[[A[0],A[1]-d,A[2]],[B[0],B[1]-d,B[2]],[B[0],B[1]+d,B[2]],[A[0],A[1]+d,A[2]]]:[[A[0],A[1]+d,A[2]],[B[0],B[1]+d,B[2]],[B[0],B[1]-d,B[2]],[A[0],A[1]-d,A[2]]]),K)}
  }
}
// Platani e ippocastani a sud, prugni davanti al portico, cedro del giardino: [x, distanza dall'asse, scala, modello, tinta]
const PLUM=[.62,.3,.42],GREEN=[.85,.9,.8],PINE=[.9,.95,.95];
const ROMA_TREES=[[34,-8.3,.62,2,PLUM],[27,-8.3,.66,4,PLUM],[20,-8.3,.6,1,PLUM],[-37,-15,1,8,[1,1,1]],[-166,-12,1.05,3,GREEN],[-215,-12,1.2,0,GREEN],[-224,-12,1.15,5,GREEN],[-234,-12,1.2,2,GREEN],
  // verso ovest: pini, aceri lungo la siepe, macchia dopo il campo
  [-245,13,1.2,8,PINE],[-256,12,1.1,3,GREEN],[-270,11,1,1,GREEN],[-288,11,1.15,6,GREEN],[-306,11,1.1,4,GREEN],[-322,11,1,2,GREEN],[-362,11,1.1,5,GREEN],[-374,11,1.2,0,GREEN],[-386,11,1.05,7,GREEN],
  [-298,-15,1.1,8,PINE],[-400,-14,1,3,GREEN],[-411,-13,1.1,6,GREEN],[-422,-14,1,1,GREEN],[-434,-13,1.1,4,GREEN],[-446,-14,1.05,2,GREEN],
  // verso est: cedri a nord, ippocastani e prato a sud
  [396,13,1.25,8,PINE],[385,12,1.35,8,PINE],[373,13,1.2,3,GREEN],[362,12,1.3,8,PINE],[351,13,1.2,6,GREEN],[341,12,1.15,8,PINE],[322.5,13,1.1,8,PINE],[284,11.5,.8,5,GREEN],
  [450,-14,1.2,8,PINE],[430,-13,1.3,8,PINE],[394,-18,1.1,8,PINE],[384,-17,1.1,5,GREEN],[320,-15,1.2,0,GREEN],[311,-17,1.15,3,GREEN],[292,-19,1,1,GREEN],[281,-15,1,4,GREEN],[270,-20,1.1,2,GREEN],[262,-13,.9,7,GREEN], // qui le foto del 2020 mostravano un altro cedro: oggi c'è la rotatoria
  [226,-33,1.1,8,PINE],[205,-15,1,5,GREEN]]
  .map(([x,o,s,m,c])=>[...romaAt(x,o),s,m,c]);
