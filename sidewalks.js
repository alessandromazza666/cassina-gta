// Marciapiedi rialzati. Un campo di distanze (positivo dove si cammina) su una griglia
// dà bordi continui anche negli incroci, che poi seguiamo per posare il cordolo.
const SIDEWALK=(()=>{
  const STEP=.75,X0=-460,Z0=-420,NX=1228,NZ=1121,WIDTH=2.2;
  const TOP=.275,ROAD=.125,LOW=.15; // quote: marciapiede, asfalto, scivolo alle strisce
  let field=null,drops=[];
  const at=(i,j)=>field[j*NX+i];

  // Distanza con segno da un poligono, positiva all'interno
  const inside=(x,z,p)=>{let m=1e9;for(let i=0;i<p.length;i++)m=Math.min(m,segNear(x,z,p[i],p[(i+1)%p.length])[0]);return inPoly(x,z,p)?m:-m};
  function nodes(x0,x1,z0,z1,fn){
    const a=Math.max(0,Math.ceil((x0-X0)/STEP)),b=Math.min(NX-1,Math.floor((x1-X0)/STEP));
    const c=Math.max(0,Math.ceil((z0-Z0)/STEP)),d=Math.min(NZ-1,Math.floor((z1-Z0)/STEP));
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)fn(j*NX+i,X0+i*STEP,Z0+j*STEP);
  }
  const box2=(p,m,fn)=>{const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);nodes(Math.min(...xs)-m,Math.max(...xs)+m,Math.min(...zs)-m,Math.max(...zs)+m,fn)};

  function build(roads,buildings,parking,crossings){
    drops=crossings;
    const car=new Float32Array(NX*NZ).fill(99),out=new Float32Array(NX*NZ).fill(-99),wall=new Float32Array(NX*NZ).fill(99);
    for(const r of roads){if(r.t==5)continue;
      for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;if(!l2)continue;
        box2([a,b],r.w/2+8,(n,x,z)=>{
          const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)-r.w/2;
          if(d<car[n])car[n]=d;
          if(r.t<4&&WIDTH-d>out[n])out[n]=WIDTH-d})}}
    // Dove un palazzo è vicino alla strada il marciapiede arriva fino al muro
    for(const b of buildings){if(b.station||b.canopy||b.fl<3&&!b.shops)continue;
      box2(b.p,7,(n,x,z)=>{if(out[n]<-7)return;const d=Math.max(0,-inside(x,z,b.p));if(d<wall[n])wall[n]=d})}
    field=new Float32Array(NX*NZ);
    for(let n=0;n<field.length;n++)field[n]=Math.min(car[n],Math.max(out[n],6-car[n]-wall[n]));
    for(const p of parking)box2(p,3,(n,x,z)=>{field[n]=Math.min(field[n],-inside(x,z,p))});
    // Chiudi i buchi di una cella dove si incontrano strada, muro e larghezza minima
    for(let pass=0;pass<2;pass++){const fill=[];
      for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const n=j*NX+i;if(field[n]>0||car[n]<.6||car[n]>9)continue;
        let c=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(field[n+b*NX+a]>0)c++;if(c>5)fill.push(n)}
      for(const n of fill)field[n]=.3}
    mesh(car);
  }

  const top=(x,z)=>{let h=TOP;for(const [a,b] of drops){const d=Math.hypot(x-a,z-b);if(d<4){const k=Math.max(0,Math.min(1,(d-2)/1.6));h=Math.min(h,LOW+(TOP-LOW)*k*k*(3-2*k))}}return h};
  const nearDrop=(x,z)=>drops.some(([a,b])=>Math.hypot(x-a,z-b)<5);

  function mesh(car){
    const up=(a,b,c)=>{const s=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]),q=s>0?[a,c,b]:[a,b,c];
      tri('walk',...q.map(v=>[v[0],top(v[0],v[1]),v[1]]),'#fff',...q.map(v=>[v[0]/3,v[1]/3]))};
    for(let j=0;j<NZ-1;j++)for(let i=0;i<NX-1;i++){
      const v=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)],n=v.filter(a=>a>0).length;if(!n)continue;
      const x=X0+i*STEP,z=Z0+j*STEP;
      if(n==4){ // tratto pieno: unisci le celle consecutive
        let k=i+1;if(!nearDrop(x,z))while(k<NX-1&&at(k,j)>0&&at(k+1,j)>0&&at(k,j+1)>0&&at(k+1,j+1)>0&&!nearDrop(X0+k*STEP,z))k++;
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
  function height(x,z,fallback){
    const u=(x-X0)/STEP,w=(z-Z0)/STEP,i=Math.floor(u),j=Math.floor(w);if(!field||i<0||j<0||i>=NX-1||j>=NZ-1)return fallback;
    const s=u-i,t=w-j,f=(at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t;
    return f>0?top(x,z):fallback;
  }
  return {build,height,ROAD};
})();
// Quanto sollevare chi cammina rispetto alla quota di base delle persone (0,12)
const stepUp=(x,z)=>SIDEWALK.height(x,z,SIDEWALK.ROAD)-SIDEWALK.ROAD;
