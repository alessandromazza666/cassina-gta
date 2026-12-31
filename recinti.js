// Quello che sta attorno alle case: baracche, rimesse, serre, muretti, recinzioni, piscine e tralicci.
// Pianta e posizione vengono da manufatti.js; altezze di muretti e recinzioni, colori e porte sono indicativi.
// Le recinzioni non entrano in solids: sono migliaia, e chi deve scontrarle le cerca per vicinanza con near().
const RECINTI=(()=>{
  const at=(x,z)=>Math.floor(x/TILE)+','+Math.floor(z/TILE);
  const open=a=>{const o=[[a[0]/10,a[1]/10]];let x=a[0],z=a[1];for(let i=2;i<a.length;i+=2)o.push([(x+=a[i])/10,(z+=a[i+1])/10]);return o};
  const dice=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v)};
  const tiles=new Map(),tile=(x,z)=>{const k=at(x,z);if(!tiles.has(k))tiles.set(k,{houses:[],walls:[],pools:[],pylons:[]});return tiles.get(k)};
  const ccw=p=>area(p)<0?p.reverse():p;

  /* ---- dati ---- */
  for(const [kind,h,roof,a]of MANUFATTI.costruzioni){const p=ccw(open(a)),c=centroid(p);tile(...c).houses.push({kind,h:h/10,roof:MANUFATTI.tetti[roof],tiled:roof==0,p,c})}
  for(const [cover,a]of MANUFATTI.piscine){const p=ccw(open(a)),c=centroid(p);tile(...c).pools.push({cover,p,c})}
  const PYLON=MANUFATTI.tralicci.map(([x,z,base])=>({x,z,w:Math.sqrt(base),h:base>60?40:28,dx:1,dz:0}));
  for(const p of PYLON)tile(p.x,p.z).pylons.push(p);
  const LOW=['#c9c3b6','#b9b4a9','#d8d0bf','#a9a49a','#cbb79c'],WALL=['#cfc8ba','#b8b3a8','#ded4c0','#a8a39a','#c7ab8c'];
  const BARS=['#5f645f','#6a4f40','#4d6a55','#45484a'];
  // sbarre chiare in trasparenza: da lontano velano, invece di diventare una striscia piena
  mats.barsrecinto=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,alphaTest:.02,map:tex(128,128,g=>{g.clearRect(0,0,128,128);g.fillStyle='#fff';g.fillRect(0,4,128,8);g.fillRect(0,108,128,8);for(let x=5;x<128;x+=16)g.fillRect(x,0,6,128)})});
  const CELL=12,grid=new Map(),none=[];
  for(const [kind,a]of MANUFATTI.recinti){
    const p=open(a),r=dice(...p[0]),s=dice(...p[0],1);
    const look=kind==2?{h:.75+r*.4,color:WALL[Math.floor(s*5)]}:kind==3?{h:.4,color:WALL[1]}:{low:kind==1?.12:.35+Math.round(r*3)*.1,h:1.35+Math.round(s*4)*.1,color:LOW[Math.floor(r*5)],bars:BARS[Math.floor(s*4)]};
    for(let i=1;i<p.length;i++){
      const [A,B]=[p[i-1],p[i]],l=Math.hypot(B[0]-A[0],B[1]-A[1]);if(l<.2)continue;
      const u=(B[0]-A[0])/l,v=(B[1]-A[1])/l,m=[(A[0]+B[0])/2,(A[1]+B[1])/2],e=.12;
      tile(...m).walls.push({kind,A,B,l,u,v,look,first:i==1,last:i==p.length-1});
      const q=[[A[0]-v*e,A[1]+u*e],[B[0]-v*e,B[1]+u*e],[B[0]+v*e,B[1]-u*e],[A[0]+v*e,A[1]-u*e]];
      const o={p:q,h:look.h,yard:true,bb:[Math.min(A[0],B[0])-e,Math.min(A[1],B[1])-e,Math.max(A[0],B[0])+e,Math.max(A[1],B[1])+e]};
      for(let X=Math.floor((o.bb[0]-2)/CELL);X*CELL<o.bb[2]+2;X++)for(let Z=Math.floor((o.bb[1]-2)/CELL);Z*CELL<o.bb[3]+2;Z++){
        // solo le celle che il tratto tocca davvero
        const cx=(X+.5)*CELL,cz=(Z+.5)*CELL;if(lineNear(cx,cz,[A,B])[0]>CELL*.71+2)continue;
        const k=X*4096+Z;let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(o)}
    }
  }
  // recinzioni e muretti entro due metri dal punto
  const near=(x,z)=>grid.get(Math.floor(x/CELL)*4096+Math.floor(z/CELL))||none;
  const hits=(x,z,m)=>near(x,z).some(s=>x>s.bb[0]-m&&x<s.bb[2]+m&&z>s.bb[1]-m&&z<s.bb[3]+m&&(inPoly(x,z,s.p)||lineNear(x,z,[...s.p,s.p[0]])[0]<m));

  /* ---- disegno ---- */
  function wall({kind,A,B,l,u,v,look,first,last}){
    const top=look.low||look.h,t=kind==3?.08:.11,color=look.color;
    const P=(q,o,y,s)=>[q[0]-v*o+u*s,y,q[1]+u*o+v*s],a=(o,y)=>P(A,o,y,-t),b=(o,y)=>P(B,o,y,t);
    quad('solid',a(t,0),b(t,0),b(t,top),a(t,top),color);quad('solid',b(-t,0),a(-t,0),a(-t,top),b(-t,top),color);
    quad('solid',a(t,top),b(t,top),b(-t,top),a(-t,top),color);
    if(first)quad('solid',a(-t,0),a(t,0),a(t,top),a(-t,top),color);if(last)quad('solid',b(t,0),b(-t,0),b(-t,top),b(t,top),color);
    if(!look.low)return;
    if(kind==1){quad('net',[A[0],top,A[1]],[B[0],top,B[1]],[B[0],look.h,B[1]],[A[0],look.h,A[1]],'#fff',[[0,0],[l,0],[l,1],[0,1]]);return}
    quad('barsrecinto',[A[0],top,A[1]],[B[0],top,B[1]],[B[0],look.h,B[1]],[A[0],look.h,A[1]],look.bars,[[0,0],[l/1.4,0],[l/1.4,1],[0,1]]);
  }
  const grow=(p,c,d)=>p.map(a=>{const x=a[0]-c[0],z=a[1]-c[1],l=Math.hypot(x,z)||1;return[a[0]+x/l*d,a[1]+z/l*d]});
  function sides(p,H,color){p.forEach((a,j)=>{const c=p[(j+1)%p.length];quad('solid',[c[0],0,c[1]],[a[0],0,a[1]],[a[0],H,a[1]],[c[0],H,c[1]],color)});addSolid(p,H)}
  const SHED=['#8a6a4c','#c9bfa8','#a39c90','#76604a','#b4b6b0','#d6cbb2'];
  // porta scura sul lato più lungo
  function door(p,H,w,color){let b=0,k=0;p.forEach((a,j)=>{const c=p[(j+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l>b){b=l;k=j}});if(b<w+.4)return;
    const a=p[k],c=p[(k+1)%p.length],u=(c[0]-a[0])/b,v=(c[1]-a[1])/b,D=(s,y)=>[a[0]+u*s+v*.03,y,a[1]+v*s-u*.03],m=b/2,h=Math.min(2.05,H-.3);
    quad('solid',D(m+w/2,0),D(m-w/2,0),D(m-w/2,h),D(m+w/2,h),color)}
  const shed=(b,building)=>{owner=1;house(b,building);owner=0};
  function house(b,building){
    const {kind,h:H,p,c,roof,tiled}=b,r=dice(...c);
    if(kind==1||kind==6){building({own:1,p,kind:kind==6?1:0,id:1e6+Math.floor(r*9973),m:H,fl:storeys(H).fl,size:area(p)/2,c});return}
    if(kind==4){sides(p,H,'#c4c6c2');flat(p,H,'#d7d9d5','solid');slab(p.map(a=>[c[0]+(a[0]-c[0])*.55,c[1]+(a[1]-c[1])*.55]),H,H+.7,'#b9bcb8');return}
    if(kind==3){sides(p,H*.7,'#dfe8e3');if(p.length==4)pitched(...along4(p),H*.7,H*.35,.1,'#e4ece8','#dfe8e3',true,'solid');else flat(p,H*.7+.02,'#e4ece8','solid');return}
    const color=kind==5?['#cfc9bd','#bdb6a9'][r<.5?0:1]:kind==2?['#d9cdb4','#cfc4ae','#d7b98c','#c9c7c0'][Math.floor(r*4)]:SHED[Math.floor(r*6)];
    sides(p,H,color);
    if(tiled&&p.length==4&&kind!=5)pitched(...along4(p),H,Math.min(1.1,area(p)*.02+.3),.3,roof,color,true);
    else slab(grow(p,c,.18),H,H+.14,roof);
    if(kind==2)door(p,H,2.4,'#77706a');else door(p,H,.95,kind==5?'#5d5a55':'#4f4136');
  }
  // il colmo corre sul lato lungo
  const along4=p=>{const d=(m,n)=>Math.hypot(p[m][0]-p[n][0],p[m][1]-p[n][1]),k=d(0,1)>=d(1,2)?0:1;return[0,1,2,3].map(i=>p[(i+k)%4])};
  function pool({cover,p,c}){
    flat(grow(p,c,.9),.085,'#d8cfbd');flat(p,.1,cover?'#2e4a42':'#3fb0c8','solid');
    addSolid(p,.35);
  }
  // Traliccio: quattro montanti che si stringono, traversi incrociati e tre bracci perpendicolari alla linea
  const ARMS=[.7,.82,.94],REACH=[5.2,4.6,3.8];
  function beam(a,b,t,color){
    const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),n=Math.abs(d[1])>.9*l?[1,0,0]:[0,1,0],x=cross(d,n),lx=Math.hypot(...x),X=x.map(v=>v/lx*t),y=cross(d,X),ly=Math.hypot(...y),Y=y.map(v=>v/ly*t);
    const P=(q,i,j)=>[0,1,2].map(k=>q[k]+X[k]*i+Y[k]*j),C=[[1,1],[-1,1],[-1,-1],[1,-1]];
    for(let i=0;i<4;i++){const [m,n]=[C[i],C[(i+1)%4]];quad('solid',P(a,...m),P(a,...n),P(b,...n),P(b,...m),color)}
  }
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function pylon({x,z,w,h,dx,dz},posts){
    const IRON='#8b9296',half=y=>w/2*(1-.86*Math.min(1,y/(h*.68)))*(y>h*.68?1-.5*(y/h-.68)/.32:1),K=[[1,1],[-1,1],[-1,-1],[1,-1]];
    const Q=(i,y)=>{const s=half(y);return[x+(K[i][0]*dx-K[i][1]*dz)*s,y,z+(K[i][0]*dz+K[i][1]*dx)*s]},levels=[0,.2,.36,.49,.6,.7,.82,.94,1].map(v=>v*h);
    for(let n=1;n<levels.length;n++)for(let i=0;i<4;i++){const a=levels[n-1],b=levels[n],j=(i+1)%4,t=n<4?.11:.08;
      beam(Q(i,a),Q(i,b),t,IRON);beam(Q(i,a),Q(j,b),.05,IRON);beam(Q(j,a),Q(i,b),.05,IRON);beam(Q(i,b),Q(j,b),.05,IRON)}
    ARMS.forEach((f,n)=>{for(const s of[-1,1]){const e=[x-dz*s*REACH[n],f*h,z+dx*s*REACH[n]];for(const i of s>0?[0,1]:[2,3]){beam(Q(i,f*h),e,.06,IRON);beam(Q(i,Math.min(h,f*h+1.4)),e,.05,IRON)}}});
    for(let i=0;i<4;i++){const q=Q(i,0);posts.push([q[0],q[2],.3])}
  }
  /* ---- cavi: un solo oggetto per tutto il comune ---- */
  function cables(){
    for(const [i,j,x0,z0,x1,z1]of MANUFATTI.campate){const l=Math.hypot(x1-x0,z1-z0);for(const k of[i,j])if(k>=0){const p=PYLON[k];if(!p.set||l>p.set){p.set=l;p.dx=(x1-x0)/l;p.dz=(z1-z0)/l}}}
    const v=[],fade=[];
    for(const [i,j,x0,z0,x1,z1]of MANUFATTI.campate){
      const l=Math.hypot(x1-x0,z1-z0),u=(x1-x0)/l,w=(z1-z0)/l,A=PYLON[i],B=PYLON[j],h0=(A||B).h,h1=(B||A).h;
      const end=(P,x,z,h,n,s)=>{if(!P)return[x-w*s*REACH[n],h*ARMS[n]-.9,z+u*s*REACH[n]];const g=P.dx*u+P.dz*w<0?-s:s;return[P.x-P.dz*g*REACH[n],h*ARMS[n]-.9,P.z+P.dx*g*REACH[n]]};
      for(let n=0;n<3;n++)for(const s of[-1,1]){const a=end(A,x0,z0,h0,n,s),b=end(B,x1,z1,h1,n,s),N=14,sag=Math.min(7,l*l*.00009+.4),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
        for(let k=0;k<N;k++){v.push(...at(k/N),...at((k+1)/N));for(const t of[k/N,(k+1)/N])fade.push(1,1,1,!A?t:!B?1-t:1)}}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(fade,4));
    const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#3d4347',vertexColors:true,transparent:true,opacity:.75}));m.matrixAutoUpdate=false;m.name='Cavi';scene.add(m);
  }
  cables();
  // I passi di un riquadro, da eseguire dopo suolo, marciapiedi ed edifici
  function steps(key,building,posts){
    const t=tiles.get(key);if(!t)return[];const o=[],cut=(list,n,fn)=>{for(let k=0;k<list.length;k+=n)o.push(()=>list.slice(k,k+n).forEach(fn))};
    cut(t.houses,6,b=>shed(b,building));cut(t.pools,20,pool);cut(t.walls,90,wall);cut(t.pylons,1,p=>pylon(p,posts()));
    return o;
  }
  const sheds=(key,building)=>(tiles.get(key)||{houses:[]}).houses.map(b=>()=>shed(b,building));
  const all=[...tiles.values()].flatMap(t=>t.houses);
  // la chioma vista dall'alto può coprire una baracca: l'albero al centro del tetto si toglie
  for(let i=treeSites.length;i--;){const t=treeSites[i];if(all.some(b=>Math.abs(b.c[0]-t.x)<60&&Math.abs(b.c[1]-t.z)<60&&inPoly(t.x,t.z,b.p)))treeSites.splice(i,1)}
  const plans=key=>(tiles.get(key)||{houses:[]}).houses;
  return{sheds,steps,near,hits,plans,all,PYLON};
})();
