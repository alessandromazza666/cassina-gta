// Marciapiedi rialzati. Un campo di distanze (positivo dove si cammina) su una griglia
// dà bordi continui anche negli incroci, che poi seguiamo per posare il cordolo.
const SIDEWALK=(()=>{
  const STEP=.75,EDGE=12,WIDTH=2.2; // EDGE: celle oltre il bordo, così i riquadri vicini combaciano
  let X0,Z0,NX,NZ;
  const TOP=.275,ROAD=.125,LOW=.15; // quote: marciapiede, asfalto, scivolo alle strisce
  let field=null,all=[];const NONE=[];
  const fields=new Map(),CORE=450,TILE=225;
  const at=(i,j)=>field[j*NX+i];

  // Distanza con segno da un poligono, positiva all'interno
  const inside=(x,z,p)=>{let m=1e9;for(let i=0;i<p.length;i++)m=Math.min(m,segNear(x,z,p[i],p[(i+1)%p.length])[0]);return inPoly(x,z,p)?m:-m};
  function nodes(x0,x1,z0,z1,fn){
    const a=Math.max(0,Math.ceil((x0-X0)/STEP)),b=Math.min(NX-1,Math.floor((x1-X0)/STEP));
    const c=Math.max(0,Math.ceil((z0-Z0)/STEP)),d=Math.min(NZ-1,Math.floor((z1-Z0)/STEP));
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)fn(j*NX+i,X0+i*STEP,Z0+j*STEP);
  }
  const box2=(p,m,fn)=>{const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);nodes(Math.min(...xs)-m,Math.max(...xs)+m,Math.min(...zs)-m,Math.max(...zs)+m,fn)};

  // Quadrato di lato size con l'angolo in x, z. Rende i passi che posano la superficie: chi carica
  // un riquadro li esegue uno per fotogramma, il centro tutti insieme.
  // raised: isole da rialzare per intero, anche dove sono più larghe di un marciapiede.
  function build(key,x,z,size,roads,buildings,parking,crossings,raised=[]){
    X0=x-EDGE*STEP;Z0=z-EDGE*STEP;NX=NZ=Math.round(size/STEP)+2*EDGE+1;all=crossings;
    const car=new Float32Array(NX*NZ).fill(99),out=new Float32Array(NX*NZ).fill(-99),wall=new Float32Array(NX*NZ).fill(99);
    // Il campo si calcola a gruppi di strade e di edifici, un gruppo per fotogramma
    const steps=[],G={X0,Z0,NX,NZ,all},step=fn=>steps.push(()=>{({X0,Z0,NX,NZ,all}=G);fn()});
    const groups=(list,n,fn)=>{for(let i=0;i<list.length;i+=n)step(()=>list.slice(i,i+n).forEach(fn))};
    groups(roads,10,r=>{if(r.t==5)return;
      for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;if(!l2)continue;
        box2([a,b],r.w/2+8,(n,x,z)=>{
          const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),ex=x-a[0]-dx*t,ez=z-a[1]-dz*t,d=Math.sqrt(ex*ex+ez*ez)-r.w/2;
          if(d<car[n])car[n]=d;
          if(r.t<4&&!r.bare&&WIDTH-d>out[n])out[n]=WIDTH-d})}});
    // Dove un palazzo è vicino alla strada il marciapiede arriva fino al muro
    groups(buildings,12,b=>{if(b.station||b.canopy||b.fl<3&&!b.shops)return;
      box2(b.p,7,(n,x,z)=>{if(out[n]<-7)return;const d=Math.max(0,-inside(x,z,b.p));if(d<wall[n])wall[n]=d})});
    step(()=>{field=new Float32Array(NX*NZ);
    for(let n=0;n<field.length;n++)field[n]=Math.min(car[n],Math.max(out[n],6-car[n]-wall[n]));
    for(const p of raised)box2(p,1,(n,x,z)=>{if(inPoly(x,z,p))field[n]=car[n]});
    for(const p of parking)box2(p,3,(n,x,z)=>{field[n]=Math.min(field[n],-inside(x,z,p))});
    // Chiudi i buchi di una cella dove si incontrano strada, muro e larghezza minima
    for(let pass=0;pass<2;pass++){const fill=[];
      for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const n=j*NX+i;if(field[n]>0||car[n]<.6||car[n]>9)continue;
        let c=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(field[n+b*NX+a]>0)c++;if(c>5)fill.push(n)}
      for(const n of fill)field[n]=car[n]}
      G.field=field});
    step(()=>{field=G.field;pockets(car,parking)});
    step(()=>{field=G.field;bridge(car,parking)});
    step(()=>{field=G.field;chips(car);fields.set(key,G)});
    const BANDS=10,rows=NZ-1-2*EDGE;
    for(let k=0;k<BANDS;k++)step(()=>{field=G.field;mesh(car,EDGE+Math.round(rows*k/BANDS),EDGE+Math.round(rows*(k+1)/BANDS))});
    return steps;
  }

  // Ritagli chiusi fra marciapiede e ciclabile: piccoli, o lunghi e stretti, diventano marciapiede anche loro,
  // altrimenti agli incroci restano buche e lastre staccate. Quelli a cavallo di due riquadri restano com'erano
  function pockets(car,parking){
    const seen=new Uint8Array(NX*NZ),park=new Uint8Array(NX*NZ);
    for(const p of parking)box2(p,1,(n,x,z)=>{if(inPoly(x,z,p))park[n]=1});
    for(let s=0;s<field.length;s++){if(seen[s]||field[s]>0||car[s]<=0)continue;
      const list=[s];let ok=true,deep=0;seen[s]=1;
      for(let q=0;q<list.length;q++){const n=list[q],i=n%NX,j=(n-i)/NX;
        if(i<=EDGE||j<=EDGE||i>=NX-1-EDGE||j>=NZ-1-EDGE||park[n])ok=false;deep=Math.min(deep,field[n]);
        for(const m of[i&&n-1,i<NX-1&&n+1,j&&n-NX,j<NZ-1&&n+NX])if(m&&!seen[m]&&field[m]<=0&&car[m]>0){seen[m]=1;list.push(m)}}
      const area=list.length*STEP*STEP;if(ok&&(area<40||area<400&&deep>-1.3))for(const n of list)field[n]=car[n]}
  }

  // Distanza in metri dalla cella buona più vicina (a passi dritti e in diagonale), fino a un massimo
  function reach(ok){
    const D=new Float32Array(NX*NZ),a=STEP,b=STEP*1.414;for(let n=0;n<D.length;n++)D[n]=ok(n)?0:9;
    for(let j=1;j<NZ-1;j++)for(let i=1,n=j*NX+1;i<NX-1;i++,n++)if(D[n])D[n]=Math.min(D[n],D[n-1]+a,D[n-NX]+a,D[n-NX-1]+b,D[n-NX+1]+b);
    for(let j=NZ-2;j>0;j--)for(let i=NX-2,n=j*NX+i;i>0;i--,n--)if(D[n])D[n]=Math.min(D[n],D[n+1]+a,D[n+NX]+a,D[n+NX+1]+b,D[n+NX-1]+b);
    return D;
  }
  // Strisce strette fra il marciapiede e una ciclabile o un vialetto, anche aperte in fondo: si pavimentano
  function bridge(car,parking){
    const R=1.6,walk=reach(n=>field[n]>0),near=reach(n=>field[n]>0||car[n]<=0),far=reach(n=>near[n]>R),park=new Uint8Array(NX*NZ);
    for(const p of parking)box2(p,1,(n,x,z)=>{if(inPoly(x,z,p))park[n]=1});
    for(let n=0;n<field.length;n++)if(field[n]<=0&&car[n]>0&&far[n]>R&&walk[n]<=2*R&&!park[n])field[n]=Math.min(car[n],.8);
  }
  // Schegge: lastre isolate più strette di un passo, senza un marciapiede attorno
  function chips(car){
    const seen=new Uint8Array(NX*NZ);
    for(let s=0;s<field.length;s++){if(seen[s]||field[s]<=0)continue;
      const list=[s];let wide=0,edge=false;seen[s]=1;
      for(let q=0;q<list.length;q++){const n=list[q],i=n%NX;wide=Math.max(wide,field[n]);if(!i||i==NX-1||n<NX||n>=NX*(NZ-1))edge=true;
        for(const m of[n-1,n+1,n-NX,n+NX])if(m>=0&&m<field.length&&!seen[m]&&field[m]>0){seen[m]=1;list.push(m)}}
      if(!edge&&(wide<.45&&list.length<40||list.length<5))for(const n of list)field[n]=-.05}
  }

  // Gli abbassamenti alle strisce si cercano per quadrati di 8 metri, non tutti a ogni vertice
  const DROP=8,lists=new WeakMap(),dropKey=(x,z)=>Math.floor(x/DROP)*4096+Math.floor(z/DROP);
  function here(x,z){
    let g=lists.get(all);
    if(!g||g.n!==all.length){lists.set(all,g={n:all.length,m:new Map()});
      for(const d of all)for(let i=Math.floor((d[0]-5)/DROP);i*DROP<=d[0]+5;i++)for(let j=Math.floor((d[1]-5)/DROP);j*DROP<=d[1]+5;j++){const k=i*4096+j,l=g.m.get(k);l?l.push(d):g.m.set(k,[d])}}
    return g.m.get(dropKey(x,z))||NONE}
  const top=(x,z)=>{let h=TOP;const drops=here(x,z);for(let i=0;i<drops.length;i++){const u=x-drops[i][0],w=z-drops[i][1];if(u>4||u<-4||w>4||w<-4)continue;const d=Math.sqrt(u*u+w*w);if(d<4){const k=Math.max(0,Math.min(1,(d-2)/1.6));h=Math.min(h,LOW+(TOP-LOW)*k*k*(3-2*k))}}return h};
  const nearDrop=(x,z)=>{const drops=here(x,z);for(let i=0;i<drops.length;i++){const u=x-drops[i][0],w=z-drops[i][1];if(u<5&&u>-5&&w<5&&w>-5&&u*u+w*w<25)return true}return false};

  function mesh(car,from,to){
    const up=(a,b,c)=>{const s=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]),q=s>0?[a,c,b]:[a,b,c];
      tri('walk',...q.map(v=>[v[0],top(v[0],v[1]),v[1]]),'#fff',...q.map(v=>[v[0]/3,v[1]/3]))};
    for(let j=from;j<to;j++)for(let i=EDGE;i<NX-1-EDGE;i++){
      const v=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)],n=v.filter(a=>a>0).length;if(!n)continue;
      const x=X0+i*STEP,z=Z0+j*STEP;
      if(n==4){ // tratto pieno: unisci le celle consecutive
        let k=i+1;if(!nearDrop(x,z))while(k<NX-1-EDGE&&at(k,j)>0&&at(k+1,j)>0&&at(k,j+1)>0&&at(k+1,j+1)>0&&!nearDrop(X0+k*STEP,z))k++;
        const X=X0+k*STEP;up([x,z],[X,z],[X,z+STEP]);up([x,z],[X,z+STEP],[x,z+STEP]);i=k-1;continue}
      const c=[[x,z],[x+STEP,z],[x+STEP,z+STEP],[x,z+STEP]],poly=[],cuts=[];
      for(let a=0;a<4;a++){const b=(a+1)%4;if(v[a]>0)poly.push(c[a]);
        if(v[a]>0!=v[b]>0){const t=v[a]/(v[a]-v[b]),p=[c[a][0]+(c[b][0]-c[a][0])*t,c[a][1]+(c[b][1]-c[a][1])*t];poly.push(p);cuts.push(p)}}
      for(let a=2;a<poly.length;a++)up(poly[0],poly[a-1],poly[a]);
      if(cuts.length!=2)continue;
      // verso l'esterno: direzione in cui il campo diminuisce
      const gx=v[1]+v[2]-v[0]-v[3],gz=v[2]+v[3]-v[0]-v[1],gl=Math.hypot(gx,gz)||1,ox=-gx/gl,oz=-gz/gl;
      let [p,q]=cuts;if((q[0]-p[0])*oz-(q[1]-p[1])*ox>0)[p,q]=[q,p];
      const road=car[j*NX+i]<1.2,color=road?'#c6c1b6':'#8d8a84',hp=top(...p),hq=top(...q),base=road?ROAD-.03:0;
      quad('curb',[q[0],base,q[1]],[p[0],base,p[1]],[p[0],hp,p[1]],[q[0],hq,q[1]],color);
      if(road){const W=.2,e=.004,a=[p[0]-ox*W,p[1]-oz*W],b=[q[0]-ox*W,q[1]-oz*W];
        quad('curb',[q[0],hq+e,q[1]],[p[0],hp+e,p[1]],[a[0],hp+e,a[1]],[b[0],hq+e,b[1]],color)}
    }
  }

  // Quota della superficie sotto un punto; fallback è quella fuori dal marciapiede
  const keyAt=(x,z)=>Math.abs(x)<CORE&&Math.abs(z)<CORE?'centro':Math.floor(x/TILE)+','+Math.floor(z/TILE);
  function height(x,z,fallback){
    const f0=fields.get(keyAt(x,z));if(!f0)return fallback;
    ({field,X0,Z0,NX,NZ,all}=f0);
    const u=(x-X0)/STEP,w=(z-Z0)/STEP,i=Math.floor(u),j=Math.floor(w);if(!field||i<0||j<0||i>=NX-1||j>=NZ-1)return fallback;
    const s=u-i,t=w-j,f=(at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t;
    return f>0?top(x,z):fallback;
  }
  return {build,height,ROAD,drop:key=>fields.delete(key)};
})();
// Quanto sollevare chi cammina rispetto alla quota di base delle persone (0,12)
const stepUp=(x,z)=>SIDEWALK.height(x,z,SIDEWALK.ROAD)-SIDEWALK.ROAD;
