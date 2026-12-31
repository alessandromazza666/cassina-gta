// Arredo delle strade: recinzioni, siepi e archetti di via Mazzini (dal video del 24 dicembre 2026),
// semafori e attraversamenti ciclabili di via Roma (dalle foto Mapillary di adirricor, 2020).
// Posizioni lette a occhio.

/* ---- via Giuseppe Mazzini ---- */
// t: metri da ovest lungo la via; o: distanza dall'asse, positiva verso sud
const mazziniAt=(t,o)=>[-263+.8873*t+.4608*o,4-.4608*t+.8873*o];
function barMat(color){
  const k='bars'+color;
  if(!mats[k])mats[k]=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,alphaTest:.35,map:tex(128,128,g=>{g.clearRect(0,0,128,128);g.fillStyle=color;g.fillRect(0,4,128,9);g.fillRect(0,106,128,9);for(let x=5;x<128;x+=16)g.fillRect(x,0,7,128)})});
  return k;
}
// Un pezzo si salta se cade su un'altra strada o dentro un palazzo
function clearFor(q,own){return !solids.some(s=>!s.yard&&inPoly(...q,s.p))&&!MAP.roads.some(r=>r.t<5&&r!==own&&lineNear(...q,r.p)[0]<r.w/2+1)}
function yard(t0,t1,o,{base='#c9c3b6',low=.5,bars,h=1.6,hedge,pier}){
  const own=MAP.roads.find(r=>r.p[0][0]==-263&&r.p[0][1]==4),n=Math.max(1,Math.round((t1-t0)/2.2)),ry=Math.atan2(.4608,.8873);
  for(let i=0;i<n;i++){const a=t0+(t1-t0)*i/n,b=t0+(t1-t0)*(i+1)/n,A=mazziniAt(a,o),B=mazziniAt(b,o),m=mazziniAt((a+b)/2,o),l=b-a;
    if(![A,m,B].every(q=>clearFor(q,own)))continue;
    if(low)box(m[0],low/2,m[1],l,low,.24,ry,base);
    if(bars){quad(barMat(bars),[A[0],low,A[1]],[B[0],low,B[1]],[B[0],h,B[1]],[A[0],h,A[1]],'#fff',[[0,0],[l,0],[l,1],[0,1]]);if(!pier)box(A[0],h/2,A[1],.07,h,.07,ry,bars)}
    if(pier&&i%3==0)box(A[0],(h+.15)/2,A[1],.34,h+.15,.34,ry,pier);
    if(hedge){const s=o>0?.5:-.5,c=mazziniAt((a+b)/2,o+s);foliage(c,l,hedge,.8,ry)}
    addSolid([mazziniAt(a,o-.15),mazziniAt(b,o-.15),mazziniAt(b,o+.15),mazziniAt(a,o+.15)],h);solids.at(-1).yard=true;
  }
}
// Blocco di siepe: riusa il fogliame di via Roma
function foliage([x,z],l,h,w,ry){
  if(!mats.hedge)throw new Error('manca il fogliame delle siepi');
  const c=Math.cos(ry),s=Math.sin(ry),P=(a,y,d)=>[x+a*l/2*c+d*w/2*s,y,z-a*l/2*s+d*w/2*c],U=(u,v)=>[[0,0],[u/2,0],[u/2,v/2],[0,v/2]];
  quad('hedge',P(-1,0,1),P(1,0,1),P(1,h,1),P(-1,h,1),'#fff',U(l,h));quad('hedge',P(1,0,-1),P(-1,0,-1),P(-1,h,-1),P(1,h,-1),'#fff',U(l,h));
  quad('hedge',P(1,0,1),P(1,0,-1),P(1,h,-1),P(1,h,1),'#fff',U(w,h));quad('hedge',P(-1,0,-1),P(-1,0,1),P(-1,h,1),P(-1,h,-1),'#fff',U(w,h));
  quad('hedge',P(-1,h,1),P(1,h,1),P(1,h,-1),P(-1,h,-1),'#fff',U(l,w));
}
// Ingresso pedonale: due pilastri, tettuccio e cancelletto
function porch(t,o,wall,gate){
  const ry=Math.atan2(.4608,.8873),m=mazziniAt(t,o);if(!clearFor(m,MAP.roads.find(r=>r.p[0][0]==-263)))return;
  for(const d of[-.8,.8]){const [x,z]=mazziniAt(t+d,o);box(x,1.15,z,.45,2.3,.5,ry,wall)}
  box(m[0],2.4,m[1],2.5,.18,1.1,ry,'#6f6a63');box(m[0],1.05,m[1],1.15,2.1,.08,ry,gate);
  addSolid([mazziniAt(t-1.1,o-.25),mazziniAt(t+1.1,o-.25),mazziniAt(t+1.1,o+.25),mazziniAt(t-1.1,o+.25)],2.4);solids.at(-1).yard=true;
}
function bikeStands(t0,t1,o){
  if(!mats.barsBici)mats.barsBici=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,alphaTest:.4,vertexColors:true,map:tex(256,160,g=>{
    g.clearRect(0,0,256,160);g.lineCap='round';g.strokeStyle='#1d1e20';g.lineWidth=9;for(const x of[52,204]){g.beginPath();g.arc(x,108,44,0,7);g.stroke()}
    g.strokeStyle='#8d9296';g.lineWidth=2;for(const x of[52,204])for(let a=0;a<6.28;a+=.52){g.beginPath();g.moveTo(x,108);g.lineTo(x+40*Math.cos(a),108+40*Math.sin(a));g.stroke()}
    g.strokeStyle='#fff';g.lineWidth=9;g.beginPath();g.moveTo(52,108);g.lineTo(86,48);g.lineTo(176,48);g.lineTo(118,108);g.lineTo(52,108);g.moveTo(118,108);g.lineTo(80,34);g.moveTo(204,108);g.lineTo(170,26);g.stroke();
    g.strokeStyle='#1d1e20';g.lineWidth=10;g.beginPath();g.moveTo(62,30);g.lineTo(100,30);g.moveTo(158,20);g.lineTo(184,24);g.stroke()})});
  const ry=Math.atan2(.4608,.8873),own=MAP.roads.find(r=>r.p[0][0]==-263);let n=0;
  for(let t=t0;t<=t1;t+=1.5){const [x,z]=mazziniAt(t,o);if(!clearFor([x,z],own))continue;const y0=SIDEWALK.height(x,z,.1);
    for(const d of[-.36,.36]){const p=mazziniAt(t,o+d);box(p[0],y0+.38,p[1],.05,.76,.05,ry,'#c3c8cb')}
    box(x,y0+.78,z,.05,.05,.77,ry,'#c3c8cb');posts.push([x,z,.3]);
    if(n++%3==1){const a=mazziniAt(t+.16,o-.85),b=mazziniAt(t+.16,o+.85),c=['#b8342c','#2b5f93','#e2ded2','#3f7a55'][n%4];quad('barsBici',[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y0+1.06,b[1]],[a[0],y0+1.06,a[1]],c)}}
}
function furnishMazzini(){
  // lato nord: villa arancio, villetta gialla coi balconi, vetrine con le tende
  yard(98,131,-6.1,{base:'#e7e2d6',bars:'#5b3f36'});
  yard(141,169,-6.1,{base:'#bdb8ae',low:.35,bars:'#c9ccca',h:1.45});
  yard(203,212,-6.4,{base:'#c9c3b6',low:.3,bars:'#8f9698',h:1.4});
  bikeStands(178,199,-6.6);
  // lato sud: muro scuro, siepe, ingresso crema, cedro, pilastri bianchi
  porch(113,6.3,'#e1ddd2','#3b3532');
  yard(99,111,6.2,{base:'#8f8a80',low:.7,bars:'#453431',h:1.8});yard(115,128,6.2,{base:'#8f8a80',low:.7,bars:'#453431',h:1.8});
  yard(129,146,6.2,{base:'#a39d91',low:.8,h:.9,hedge:1.8});
  porch(164,6.3,'#e6d9b0','#4a3a33');
  yard(151,162,6.2,{base:'#a39d91',low:.6,h:.7,hedge:1.7});yard(166,177,6.2,{base:'#c7bfa8',low:.6,h:.7,hedge:1.7});
  yard(178,192,6.2,{base:'#b9b4a9',low:.4,bars:'#4b3029',pier:'#eceae4'});
}
const MAZZINI_TREES=[[137,9,.62,3,[.6,.72,.6]],[148.5,8.4,.72,5,[.6,.72,.6]],[171,9,.62,8,[.8,.9,.95]],[172,-8.3,.4,2,[.75,.3,.28]],[143,-8.4,.3,6,[.7,.8,.65]]]
  .map(([t,o,s,m,c])=>[...mazziniAt(t,o),s,m,c]);

// Come romaAt, ma l'offset è perpendicolare alla via: romaAt inclina i lotti, sulla segnaletica si vedrebbe
function romaSquare(x,o){const [X,Z]=romaAt(x,0),n=romaAt(x,1);return[X-(n[0]-X)*o,Z+(n[1]-Z)*o]}
const squareLot=(x0,x1,o0,o1)=>[romaSquare(x0,o0),romaSquare(x1,o0),romaSquare(x1,o1),romaSquare(x0,o1)];

/* ---- via Roma: attraversamento ciclabile rosso con i quadrotti bianchi ---- */
function redCrossing(x,crossings){
  const w=1.4;flat(squareLot(x+w,x-w,-4.5,4.5),.157,'#b0343c');
  for(const s of[-1,1])for(let o=-4;o<=4;o+=1)flat(squareLot(x+s*(w+.32)+.22,x+s*(w+.32)-.22,o-.25,o+.25),.16,'#f1eee4');
  for(const s of[-1,1])crossings.push(romaSquare(x,s*4.9));
}

/* ---- semafori ---- */
// Ogni impianto: linee d'arresto della via principale e, dove c'è, delle strade laterali.
// arm: braccio sopra la corsia. Il gruppo laterale ha il verde quando la via è rossa.
const SIGNALS=[
  {offset:0,east:79,west:54.5,side:[[[63.5,107.5],[69.5,122]],[[74,152.7],[70.2,143.4]]]},
  {offset:9,east:-151.5,west:-186,side:[[[-200.2,139.4],[-180.5,180.5]]]},
  {offset:17,east:-203,west:-220},
  {offset:5,east:313,west:290,arm:true}
];
const signalHeads=[],signalStops=[];
function placeSignals(){
  const head=(x,z,y,dx,dz,plant,side)=>{ // dx,dz: verso di marcia di chi guarda il semaforo
    const ry=Math.atan2(-dx,-dz);box(x,y,z,.36,1.05,.26,ry,'#1f3a2c');box(x,y+.56,z,.42,.06,.34,ry,'#17291f');
    signalHeads.push({x:x-dx*.145,z:z-dz*.145,y,ry,plant,side})};
  const pole=(x,z,dx,dz,plant,side,arm)=>{
    if(solids.some(s=>inPoly(x,z,s.p)))throw new Error('semaforo dentro un muro');
    const ry=Math.atan2(-dx,-dz),H=arm?5.9:3.1;box(x,H/2,z,.13,H,.13,ry,'#5b6166');posts.push([x,z,.2]);head(x,z,2.6,dx,dz,plant,side);
    if(arm){const q=[x+dz*4,z-dx*4];box((x+q[0])/2,5.8,(z+q[1])/2,4,.12,.12,ry,'#5b6166');head(q[0],q[1],5.3,dx,dz,plant,side)}};
  SIGNALS.forEach((s,i)=>{
    // da est si marcia sul lato nord (o positivo), da ovest sul lato sud
    for(const [x,k]of[[s.east,1],[s.west,-1]]){
      const a=romaSquare(x+k,0),b=romaSquare(x-k,0),l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,c=romaSquare(x,k*2.2),p=romaSquare(x-k*.6,k*5.9);
      flat(squareLot(x+.2,x-.2,k>0?.2:-4.3,k>0?4.3:-.2),.156,'#f1eee4');
      pole(...p,dx,dz,i,false,s.arm);signalStops.push({x:c[0],z:c[1],dx,dz,plant:i,side:false})}
    for(const [a,b]of s.side||[]){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,O=(f,r)=>[b[0]+dx*f-dz*r,b[1]+dz*f+dx*r];
      flat([O(-.2,.2),O(-.2,3),O(.2,3),O(.2,.2)],.156,'#f1eee4');
      // se lì passa la ciclabile il palo si pianta accanto
      const open=q=>!MAP.roads.some(r=>r.t==6&&lineNear(...q,r.p)[0]<r.w/2+.25)&&!solids.some(s=>inPoly(...q,s.p));
      pole(...([[0,4.6],[-1.8,4.6],[1.8,4.6],[0,6.2],[0,3.6]].map(q=>O(...q)).find(open)||O(0,4.6)),dx,dz,i,true);const c=O(0,1.6);signalStops.push({x:c[0],z:c[1],dx,dz,plant:i,side:true})}
  });
}
// Ciclo di 26 s: verde 13, giallo 3, rosso 10; la laterale sta dentro il rosso
function signalState(plant,side,t){const k=(t+SIGNALS[plant].offset)%26;return side?(k>=17&&k<21.5?'g':k>=21.5&&k<24.5?'y':'r'):k<13?'g':k<16?'y':'r'}
function makeSignals(scene){
  const lamps=new THREE.InstancedMesh(new THREE.CircleGeometry(.115,14),new THREE.MeshBasicMaterial(),signalHeads.length*3);
  const o=new THREE.Object3D(),c=new THREE.Color(),LIT={r:'#ff2a1c',y:'#ffb31a',g:'#25f08a'},OFF={r:'#3a0f0c',y:'#3a2a0c',g:'#0c3322'};
  signalHeads.forEach((h,i)=>['r','y','g'].forEach((_,j)=>{o.position.set(h.x,h.y+.33-j*.33,h.z);o.rotation.y=h.ry;o.updateMatrix();lamps.setMatrixAt(i*3+j,o.matrix)}));
  lamps.frustumCulled=false;scene.add(lamps);let time=0,shown='';
  const paint=()=>{const now=signalHeads.map(h=>signalState(h.plant,h.side,time)).join('');if(now===shown)return;shown=now;
    [...now].forEach((s,i)=>['r','y','g'].forEach((k,j)=>lamps.setColorAt(i*3+j,c.set((k===s?LIT:OFF)[k]))));lamps.instanceColor.needsUpdate=true};
  paint();
  return{update(dt){time+=dt;paint()},
    // Vero se l'auto deve fermarsi: linea d'arresto davanti e luce non verde.
    // Col giallo si ferma solo chi ha ancora spazio per frenare.
    holds(x,z,fx,fz){for(const s of signalStops){if(fx*s.dx+fz*s.dz<.75)continue;const X=s.x-x,Z=s.z-z,f=X*s.dx+Z*s.dz;if(f<2||f>9||Math.abs(X*s.dz-Z*s.dx)>2.6)continue;const k=signalState(s.plant,s.side,time);if(k==='r'||k==='y'&&f>5)return true}return false},
    state:(p,s)=>signalState(p,s,time)};
}

/* ---- cartelli ---- */
function roadSign(x,z,dx,dz,kind){
  const k='bars-'+kind;if(!mats[k])mats[k]=new THREE.MeshLambertMaterial({alphaTest:.5,map:tex(128,128,g=>{g.clearRect(0,0,128,128);
    if(kind=='ped'){g.fillStyle='#1d56a8';g.fillRect(4,4,120,120);g.fillStyle='#fff';g.beginPath();g.moveTo(64,18);g.lineTo(114,108);g.lineTo(14,108);g.fill();g.fillStyle='#111';g.beginPath();g.arc(66,46,7,0,7);g.fill();g.strokeStyle='#111';g.lineWidth=8;g.lineCap='round';g.beginPath();g.moveTo(64,58);g.lineTo(62,78);g.lineTo(48,98);g.moveTo(62,78);g.lineTo(80,98);g.moveTo(48,70);g.lineTo(64,60);g.lineTo(80,72);g.stroke()}
    else if(kind=='yield'){const t=(m,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(4+m*1.75,10+m);g.lineTo(124-m*1.75,10+m);g.lineTo(64,116-m*2);g.fill()};t(0,'#c5231f');t(13,'#fff')}
    else if(kind=='chevron'){g.fillStyle='#17191c';g.fillRect(0,14,128,100);g.fillStyle='#fff';for(const x of[8,50,92]){g.beginPath();g.moveTo(x,22);g.lineTo(x+14,22);g.lineTo(x+32,64);g.lineTo(x+14,106);g.lineTo(x,106);g.lineTo(x+18,64);g.fill()}}
    else if(kind=='rot'||kind=='right'){g.fillStyle='#1d56a8';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.strokeStyle=g.fillStyle='#fff';g.lineWidth=11;
      const tip=(x,y,a)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(20,0);g.lineTo(-6,-17);g.lineTo(-6,17);g.fill();g.restore()};
      if(kind=='right'){g.beginPath();g.moveTo(36,36);g.lineTo(80,80);g.stroke();tip(82,82,Math.PI/4)}
      else for(let i=0;i<3;i++){const a=-i*Math.PI*2/3;g.beginPath();g.arc(64,64,32,a,a-1.25,true);g.stroke();const e=a-1.3;tip(64+32*Math.cos(e),64+32*Math.sin(e),e-Math.PI/2)}}
    else{g.fillStyle=kind=='bike'?'#1d56a8':'#c5231f';g.beginPath();g.arc(64,64,60,0,7);g.fill();if(kind=='stop'){g.fillStyle='#fff';g.fillRect(20,52,88,24)}else{g.strokeStyle='#fff';g.lineWidth=6;for(const q of[38,90]){g.beginPath();g.arc(q,76,17,0,7);g.stroke()}g.beginPath();g.moveTo(38,76);g.lineTo(54,48);g.lineTo(80,48);g.lineTo(62,76);g.lineTo(38,76);g.moveTo(90,76);g.lineTo(76,38);g.stroke()}}})});
  const ry=Math.atan2(-dx,-dz),c=Math.cos(ry)*.34,s=Math.sin(ry)*.34;box(x,1.35,z,.07,2.7,.07,ry,'#8d9397');posts.push([x,z,.15]);
  for(const [e,back]of[[.06,0],[-.045,1]]){const X=x-dx*e,Z=z-dz*e;if(back)box(X,2.4,Z,.5,.5,.02,ry,'#8d9397');else quad(k,[X-c,2.06,Z+s],[X+c,2.06,Z-s],[X+c,2.74,Z-s],[X-c,2.74,Z+s],'#fff')}
}
function furnishSigns(){
  const D=[.8873,-.4608];
  roadSign(...mazziniAt(115.5,5.2),...D,'ped');roadSign(...mazziniAt(120.5,-5.2),-D[0],-D[1],'ped');
  roadSign(...mazziniAt(202.5,5.2),...D,'ped');roadSign(...mazziniAt(207.5,-5.2),-D[0],-D[1],'ped');
  for(const [x,kind]of[[-49,'ped'],[-157.5,'bike'],[66.8,'bike'],[300,'ped']])for(const k of[1,-1]){
    const a=romaSquare(x+k,0),b=romaSquare(x-k,0),l=Math.hypot(b[0]-a[0],b[1]-a[1]),p=romaSquare(x+k*3.4,k*5.4);if(solids.some(s=>inPoly(...p,s.p))||MAP.roads.some(r=>lineNear(...p,r.p)[0]<r.w/2))continue;roadSign(...p,(b[0]-a[0])/l,(b[1]-a[1])/l,kind)}
}
