// Modelli originali in metri. +z è il muso, +x il lato del conducente.
// Ogni superficie usa lo stesso profilo per lamiera, cornici, guarnizioni e vetri.
const CarModels=(()=>{
  const {sin,cos,sqrt,PI,abs,max,min,pow}=Math,TAU=PI*2;
  const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>max(0,min(x,1));
  const ease=t=>t*t*(3-2*t);
  const smooth=(a,b,t)=>ease(clamp((t-a)/(b-a)));
  const seq=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
  const sides=[-1,1];
  const finish={matte:0,paint:1,metal:2,black:3,mirror:4,plate:5,
    daylight:6,stop:7,reverse:8,glass:9,privacy:10,driver:11,tyre:12,mesh:13,lens:14,
    caliper:15,third:16,tail:17,steering:18,hands:19};
  const ink=new Map();
  function layer(c,f=finish.matte){
    const id=c+'-'+f;
    if(!ink.has(id))ink.set(id,[...new THREE.Color(c).toArray(),f]);
    return ink.get(id);
  }
  const paint=layer('#ffffff',finish.paint),mould=layer('#24272c'),rubber=layer('#101217');
  const black=layer('#0d1017',finish.black),voids=layer('#06080b'),shut=layer('#161820');
  const alu=layer('#90959e',finish.metal),chrome=layer('#d3d9e2',finish.metal),steel=layer('#545b66',finish.metal);
  const pane=layer('#203945',finish.glass),privacy=layer('#132630',finish.privacy);
  const lens=layer('#344455',finish.lens),ruby=layer('#880519',finish.tail);
  const centreStop=layer('#a70715',finish.third);
  const red=layer('#df1318',finish.stop),white=layer('#eafaff',finish.daylight);
  const clear=layer('#bccbd5',finish.reverse),plate=layer('#ffffff',finish.plate);
  const grille=layer('#ffffff',finish.mesh);
  const blackTyre=layer('#ffffff',finish.tyre);
  const accent=layer('#777d86'),cloth=layer('#35373b');

  // Le superfici condividono i vertici al loro interno. I bordi tra pannelli
  // restano indipendenti, per conservare lo spigolo vivo della lamiera.
  class Panels{
    constructor(){
      this.pos=[];this.color=[];this.coat=[];this.uv=[];this.index=[];
    }
    point(p,c,u=0,v=0){
      this.pos.push(...p);this.color.push(c[0],c[1],c[2]);this.coat.push(c[3]);this.uv.push(u,v);
    }
    grid(c,X,Y,at,loop=false){
      if(typeof X==='number')X=seq(X);
      if(typeof Y==='number')Y=seq(Y);
      const n=X.length,start=this.coat.length;
      for(let j=0;j<Y.length;j++)for(let i=0;i<n;i++){
        this.point(at(X[i],Y[j]),c,X[i],Y[j]);
        if(!j||(!i&&!loop))continue;
        const b=start+(j-1)*n+i,a=i?b-1:b+n-1;
        this.index.push(a,b,b+n,a,b+n,a+n);
      }
    }
    // Fasce sottili per giunti, bordi e profili aderenti alla superficie.
    band(c,n,path){
      this.grid(c,n,1,path);
    }
    box(c,x,y,z,w,h,d){
      const o=[x,y,z],r=[w*.5,h*.5,d*.5];
      for(let a=0;a<3;a++)for(const s of sides){
        this.grid(c,1,1,(u,v)=>{
          const p=o.slice(),b=(a+1)%3,k=(a+2)%3;
          p[a]+=s*r[a];p[b]+=s*(2*u-1)*r[b];p[k]+=(2*v-1)*r[k];return p;
        });
      }
    }
    oval(c,x,y,z,w,h,d,n=10,m=6){
      this.grid(c,seq(n,0,TAU).slice(0,-1),seq(m,-PI/2,PI/2),
        (a,b)=>[x+w*cos(a)*cos(b),y+h*sin(b),z+d*sin(a)*cos(b)],true);
    }
    // Tubo lungo una polilinea. Trasporta la normale da un anello al successivo.
    tube(c,line,r,n=5){
      const points=line.map(q=>new THREE.Vector3(...q)),last=points.length-1;
      const frame=[],u=new THREE.Vector3(),v=new THREE.Vector3();
      for(let i=0;i<=last;i++){
        const d=points[min(last,i+1)].clone().sub(points[max(0,i-1)]).normalize();
        if(!i)u.set(...(abs(d.y)>.9?[1,0,0]:[0,1,0]));
        v.crossVectors(d,u).normalize();u.crossVectors(v,d).normalize();
        frame.push([u.clone().multiplyScalar(r),v.clone().multiplyScalar(r)]);
      }
      this.grid(c,seq(n,0,TAU).slice(0,-1),points.map((_,i)=>i),(a,i)=>
        points[i].clone().addScaledVector(frame[i][0],cos(a)).addScaledVector(frame[i][1],sin(a)).toArray(),true);
    }
    bake(shadowEnd){
      const g=new THREE.BufferGeometry();
      for(const [name,data,size] of [['position',this.pos,3],['color',this.color,3],['coat',this.coat,1],['uv',this.uv,2]])
        g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
      g.setIndex(this.index);g.computeVertexNormals();g.computeBoundingSphere();
      if(shadowEnd)g.userData.shadowEnd=shadowEnd;
      return g;
    }
  }

  // Proporzioni, assi e profilo della cintura, dal portellone al cofano.
  const shapes={
    sedan:{axles:[-1.31,1.38],radius:.334,track:.766,tyre:.222,
      glass:[-1.627,.943],roof:[-.846,.108],pillar:-.24,roofWidth:.664,
      back:.967,front:.743,cowl:.927,rearDeck:1.003,corner:.233},
    hatch:{axles:[-1.204,1.237],radius:.317,track:.753,tyre:.21,
      glass:[-1.697,1.046],roof:[-1.235,.277],pillar:-.236,roofWidth:.652,
      back:.988,front:.762,cowl:.947,rearDeck:1.006,corner:.197},
    van:{axles:[-1.55,1.557],radius:.351,track:.835,tyre:.221,
      glass:[-2.332,1.644],roof:[-2.262,.846],pillar:-.065,roofWidth:.86,
      back:1.148,front:.928,cowl:1.13,rearDeck:1.148,corner:.114},
    // citycar alta e corta, e SUV compatto: stessa costruzione a due volumi della hatch
    city:{axles:[-1.105,1.165],radius:.297,track:.713,tyre:.186,
      glass:[-1.6,1.03],roof:[-1.43,.3],pillar:-.2,roofWidth:.655,
      back:.975,front:.79,cowl:.957,rearDeck:.99,corner:.165},
    suv:{axles:[-1.27,1.345],radius:.358,track:.782,tyre:.236,foot:.222,
      glass:[-1.93,.93],roof:[-1.52,.16],pillar:-.3,roofWidth:.7,
      back:1.08,front:.873,cowl:1.045,rearDeck:1.1,corner:.2}
  };
  function build(spec,detail){
    const id=spec.id,van=id==='van',hatch=id==='hatch'||id==='city'||id==='suv',rugged=van||id==='suv',sedan=id==='sedan';
    const high=detail===2,mid=detail>0,N=(a,b,c=1)=>high?a:mid?b:c;
    const shape=shapes[id],{axles,radius:R,track,tyre}=shape;
    const len=spec.length/2,wide=spec.width/2,H=spec.height;
    const shell=new Panels(),windows=new Panels(),wheel=new Panels();
    const [rear,front]=shape.glass,[rearTop,frontTop]=shape.roof;
    const end=len-shape.corner,foot=shape.foot||(van?.211:.166),arch=R+(van?.061:.051);
    const rearOverhang=-axles[0]+arch;
    const floor=z=>foot+(van?.067:.073)*smooth(rearOverhang-.014,end+.02,-z);
    const roofPaint=id==='hatch'?black:paint;
    const top=z=>{
      if(z>front)return mix(shape.cowl,shape.front,pow((z-front)/(end-front),1.48));
      if(z<rear)return mix(shape.rearDeck,shape.back,pow((rear-z)/(end+rear),1.42));
      const t=(z-rear)/(front-rear);
      return mix(shape.rearDeck,shape.cowl,t)-.009*sin(t*PI);
    };
    const fender=z=>min(abs(z-axles[0]),abs(z-axles[1]));
    function width(z,y){
      const d=max(0,top(z)-y),low=1-smooth(foot,foot+.27,y);
      const haunch=1-smooth(.16,.71,fender(z)),corner=smooth(end-.53,end,abs(z));
      const roll=.049*(1-smooth(-.018,.083,d));
      const shoulder=.012*smooth(.0,.053,d)*(1-smooth(.047,.154,d));
      const crease=.012*smooth(.074,.131,d)*(1-smooth(.131,.222,d));
      return wide-.014-(van?.03:.054)*corner-.042*low-roll-crease+shoulder+
        .016*haunch+.011*smooth(.08,.38,d)*(1-smooth(.38,.57,d));
    }
    const side=(s,z,y,out=0)=>[s*(width(z,y)+out),y,z];
    const dome=u=>(1-u*u)*.034;
    const wrap=u=>shape.corner*(.15*u*u+.48*u**4+.37*(1-sqrt(max(0,1-u**6))));
    function face(e,u,y,out=0){
      const z=e*end,below=top(z)+dome(u)-y;
      const ab=y-floor(z);
      const waist=(e<0?.038:.021)*smooth(.21,.32,ab)*(1-smooth(.29,.55,ab));
      const inset=.063*(1-smooth(-.01,.16,ab))+.04*(1-smooth(0,.098,below))+waist;
      return [u*width(z,y-dome(u)),y,e*(len-wrap(u)-inset*(1-u*u)+out)];
    }
    const baseZ=(e,u)=>e>0?front+(1-u*u)*(van?.069:.115):rear-(1-u*u)*(van?.044:.083);
    const roofArc=q=>H-.06-(van?.014:.054)*(q*2-1)**2;
    const sideStart=(q,t)=>mix(mix(rear,front,q),mix(rearTop,frontTop,q),t);
    const frame=(u,q,t,lift=0)=>{
      const zb=mix(rear,front,q);
      const x0=width(zb,top(zb)),x1=shape.roofWidth+.029*sin(q*PI);
      const x=u*(mix(x0,x1,t)+(van?.015:.033)*4*t*(1-t));
      const y=mix(top(zb)+dome(u),roofArc(q)+.06*(1-u*u),t);
      const crown=1-u*u;
      const z=sideStart(q,t)+mix(mix(baseZ(-1,u)-rear,baseZ(1,u)-front,q),
        crown*(q-.5)*(van?.056:.161),t)+(q-.5)*t*(1-t)*(van?.162:.39);
      return [x,y+lift,z];
    };
    const gap=z=>{const d=fender(z);return d>=arch?floor(z):R+sqrt(arch**2-d*d)};
    const row=(height,bottom)=>{
      const m=height-bottom,edge=min(high?.202:.163,m*.87);
      const steps=high?[0,.091,.18,.27,.361,.45,.54,.65,.76,.88,1]:mid?[0,.39,1]:[0,1];
      return [...steps.map(t=>height-edge*t),...(high?[.26,.52,.78,.92,1]:mid?[.64,1]:[1]).map(t=>mix(height-edge,bottom,t))];
    };
    const Y=row(1,0).map((_,i)=>i);
    const Z=seq(N(36,8,4),-end,end);
    for(const z of axles){
      Z.push(z-arch-.006,z+arch+.006);
      for(const a of seq(N(24,11,6),0,PI))Z.push(z+cos(a)*(arch-.00001));
    }
    Z.push(front,rear);Z.sort((a,b)=>a-b);
    const levels=Z.map(z=>row(top(z),gap(z)));
    const columns=Z.map((_,i)=>i);
    const sidePanels=[];
    for(const s of sides){
      sidePanels.push({s,start:shell.coat.length});
      shell.grid(paint,columns,Y,(i,j)=>side(s,Z[i],levels[i][j]));
      for(const z of axles){
        const edge=[[z-arch,foot],...seq(N(24,11,6),PI,0).map(a=>[z+arch*cos(a),R+arch*sin(a)]),[z+arch,foot]];
        const lip=(i,k)=>{
          const [q,y]=edge[i],a=PI*(1-clamp((i-1)/(edge.length-3)));
          return side(s,q+cos(a)*k,y+sin(a)*k,.006);
        };
        const path=edge.map((_,i)=>i);
        // Il passaruota è aperto fino al pianale, con un rivestimento interno.
        shell.grid(voids,path,1,(i,t)=>{const a=lip(i,0);a[0]=mix(a[0],s*(track-.207),t);return a});
        shell.grid(voids,path,1,(i,t)=>[s*(track-.206),mix(foot,edge[i][1],t),edge[i][0]]);
        if(mid){
          shell.grid(rugged?mould:paint,path,1,(i,t)=>lip(i,t*(van?.031:rugged?.052:.024)));
          shell.grid(shut,path,1,(i,t)=>{const p=lip(i,0);p[0]-=s*.016*t;p[1]-=.008*t;return p});
          if(high)shell.tube(rugged?mould:paint,path.map(i=>lip(i,rugged&&!van?.05:.022)),.005,4);
        }
      }
      const a=axles[0]+arch,b=axles[1]-arch;
      shell.grid(rugged?mould:black,5,1,(t,k)=>side(s,mix(a,b,t),foot+k*(rugged?.125:.062),.009));
      if(mid)shell.band(sedan?alu:paint,8,(t,k)=>side(s,mix(a,b,t),foot+.038+.014*k+.018*(1-t)**3,.016));
    }
    shell.box(voids,0,foot+.027,0,2*(track-.18),.066,2*end-.054);
    for(const e of sides){
      const y0=top(e*end);
      const U=seq(N(34,14,7),-1,1).map(t=>sin(t*PI/2));
      const lip=floor(e*end);
      const panel=u=>row(y0+dome(u),lip);
      shell.grid(paint,U,Y,(u,j)=>face(e,u,panel(u)[j]));
      // Fondoscocca opaco fra paraurti e telaio, visibile nelle riprese basse.
      shell.grid(voids,U,1,(u,t)=>{
        const p=face(e,u,lip);
        return [mix(p[0],u*(track-.18),t),mix(lip,foot,t),mix(p[2],e*(end-.04),t)];
      });
      const lid=(u,t)=>{
        const start=frame(u,e===1?1:0,0),last=face(e,u,y0+dome(u));
        const zz=mix(e===1?front:rear,e*end,t);
        const ridge=e>0?.019*Math.exp(-(((abs(u)-.73)/.109)**2))*sin(PI*t):0;
        return [u*width(zz,top(zz)),top(zz)+dome(u)+ridge,mix(start[2],last[2],t)];
      };
      // Il bordo del cofano passa esattamente sui vertici del parafango.
      const startZ=e>0?front:rear;
      const lidRows=high?Z.filter(z=>e*(z-startZ)>=0)
        .map(z=>(z-startZ)/(e*end-startZ)).sort((a,b)=>a-b):N(10,4,2);
      shell.grid(paint,U,lidRows,lid);
      if(mid){
        for(const s of sides){
          const k=e>0?.807:.858;
          shell.band(shut,N(14,7),(t,v)=>{
            const p=lid(s*(mix(k,.737,t)+v*.011),t);p[1]+=.004;return p;
          });
        }
        shell.band(shut,N(20,10),(a,b)=>{
          const p=lid((a*2-1)*.745,.969+b*.018);p[1]+=.004;return p;
        });
      }
    }

    // Padiglione. Le fasce attorno ai cristalli chiudono il vano senza un
    // secondo volume opaco: tra i montanti si possono vedere sedili e volante.
    const centerQ=t=>(shape.pillar-.038*t-mix(rear,rearTop,t))/
      (mix(front,frontTop,t)-mix(rear,rearTop,t));
    const qdist=t=>mix(front-rear,frontTop-rearTop,t);
    const T=high?[0,.043,.09,.16,.28,.44,.63,.77,.834,.873,.90,1]:[0,.05,.22,.52,.79,.91,1];
    const t0=.043,t1=high?.90:.91;
    const corner=t=>.012*(1-smooth(t0,t0+.085,t))+.044*smooth(t1-.12,t1,t);
    const backEdge=t=>van?0:(hatch?.115:.064)+corner(t)+.031*t;
    const frontEdge=t=>1-(van?.052:.055)-corner(t)*.84;
    const midEdge=(t,k)=>centerQ(t)+k*(van?.083:.064)/qdist(t);
    const parts=high?8:mid?4:2;
    const ts=high?T.slice(1,-1):mid?[t0,.28,.59,t1]:[t0,.53,t1];
    const barShade=van?paint:black;
    for(const s of sides){
      const onSide=(q,t,out=0)=>{
        const p=frame(s,q,t);p[0]+=s*out;return p;
      };
      const patch=(g,c,left,right,rows=ts,n=parts,lift=0)=>{
        g.grid(c,n,rows,(u,t)=>onSide(mix(left(t),right(t),u),t,lift));
      };
      const frontB=t=>midEdge(t,1),rearB=t=>midEdge(t,-1);
      const full=(c,from,to)=>patch(shell,c,()=>0,()=>1,[from,to],N(18,9,5));
      full(paint,0,t0);full(roofPaint,t1,1);
      patch(shell,paint,()=>0,van?rearB:backEdge,ts,van?parts:2);
      patch(shell,barShade,rearB,frontB,ts,2);
      patch(shell,paint,frontEdge,()=>1,ts,2);
      for(const [lo,hi,isBack] of [[frontB,frontEdge,false],[backEdge,rearB,true]]){
        if(van&&isBack)continue;
        patch(windows,isBack?privacy:pane,lo,hi);
        if(!mid)continue;
        for(const [edge,d] of [[lo,1],[hi,-1]]){
          patch(shell,black,edge,t=>edge(t)+d*.018/qdist(t),ts,1,.005);
          if(high&&sedan&&(edge===frontEdge||edge===backEdge))
            patch(shell,alu,edge,t=>edge(t)-d*.012/qdist(t),ts,1,.007);
        }
        for(const [a,b] of [[t0,t0+.026],[t1-.035,t1]]){
          patch(shell,black,lo,hi,[a,b],parts,.006);
        }
        if(high&&isBack){
          const quarter=t=>lo(t)+.215*(hi(t)-lo(t));
          patch(shell,black,quarter,t=>quarter(t)+.014,ts,1,.005);
        }
      }
      if(high&&id==='suv')shell.tube(alu,seq(8).map(k=>{const p=onSide(mix(.12,.86,k),.985,-.03);p[1]+=.05*sin(PI*k)**.35-.005;return p}),.014,5);
      if(mid){
        const edgeC=sedan?chrome:black;
        patch(shell,edgeC,van?frontB:backEdge,frontEdge,[.024,.049],N(18,8),.009);
        patch(shell,edgeC,van?frontB:backEdge,frontEdge,[t1,t1+.021],N(16,7),.009);
        if(high)patch(shell,shut,centerQ,t=>centerQ(t)+.0027,T,1,.007);
        if(van){
          // Pannello di carico incassato e guida della porta scorrevole.
          const cargo=(u,t,lift)=>onSide(mix(.043,rearB(t)-.028,u),t,lift);
          for(const y of [.123,.826]){
            shell.band(shut,12,(q,r)=>cargo(q,y+.014*r,.007));
            shell.band(paint,12,(q,r)=>cargo(q,y+.014+.023*r,.012));
          }
          for(const a of [0,1])shell.band(mould,7,(t,d)=>cargo(a+.004*d,.123+.713*t,.009));
          const slide=t=>(mix(rear,front,.278)-mix(rear,rearTop,t))/qdist(t);
          patch(shell,shut,slide,t=>slide(t)+.0025,T,1,.013);
          shell.band(mould,12,(u,v)=>side(s,mix(-2.2,-.68,u),1.01+.047*v,.016));
          shell.band(alu,12,(u,v)=>side(s,mix(-2.16,-.73,u),1.026+.014*v,.022));
        }
      }
    }
    function windscreen(e){
      const frontGlass=e>0,split=van&&!frontGlass;
      const glassAt=(u,t,out=0)=>{
        const p=frame(u,frontGlass?1:0,t);p[2]+=e*out;p[1]+=out*(van?.32:.68);return p;
      };
      const lim=t=>(split?.85:frontGlass?.922:van?.90:hatch?.87:.899)-corner(t)*1.46;
      const n=N(20,9,5),l=split?.107:t0,h=split?.823:t1;
      const rows=split?[l,.14,.212,.48,.65,.783,h]:ts;
      const whole=(c,a,b)=>shell.grid(c,n,1,(u,t)=>glassAt(2*u-1,mix(a,b,t)));
      whole(black,0,l);whole(frontGlass?roofPaint:paint,h,1);
      for(const s of sides){
        shell.grid(paint,2,rows,(u,t)=>glassAt(s*mix(lim(t),1,u),t));
        if(mid)shell.grid(black,1,rows,(u,t)=>glassAt(s*(lim(t)-.037*u),t,.004));
      }
      windows.grid(frontGlass?pane:privacy,n,rows,(u,t)=>glassAt((2*u-1)*lim(t),t));
      if(!mid)return;
      for(const t of [l,h])shell.band(black,n,(u,d)=>
        glassAt((2*u-1)*lim(t),t+(t===l?.034:-.041)*d,.006));
      if(split){
        shell.band(black,10,(q,r)=>glassAt((q*2-1)*.24,.878+.061*r,.011));
        shell.band(centreStop,10,(q,r)=>glassAt((q*2-1)*.22,.891+.032*r,.016));
        shell.band(paint,rows,(t,k)=>glassAt((k*2-1)*.059,t,.009));
        shell.band(shut,12,(t,k)=>glassAt((k*2-1)*.009,t,.016));
      }
      if(high&&frontGlass)for(const s of sides){
        const start=s<0?-.63:.22;
        shell.tube(rubber,seq(9).map(q=>glassAt(start-.201+q*.752,.117+q*.038,.016)),.009,5);
        shell.tube(mould,[glassAt(start+.369,.026,.014),glassAt(start+.152,.095,.023),glassAt(start+.097,.137,.025)],.01);
      }
      if(!frontGlass&&!van){
        const centerTop=h-(hatch?.076:.044);
        shell.band(black,12,(q,r)=>glassAt((q*2-1)*.27,centerTop-.009+.055*r,.009));
        shell.band(centreStop,12,(q,r)=>glassAt((q*2-1)*.254,centerTop+.034*r,.016));
        if(high)for(let k=0;k<8;k++)shell.band(layer('#664a3e'),18,(q,r)=>
          glassAt((q*2-1)*.802,.206+.076*k+.0028*r,-.003));
        if(high&&hatch){
          shell.tube(rubber,seq(7).map(q=>glassAt(-.55+q*.72,.16-.06*q,.014)),.012);
          shell.oval(black,0,glassAt(0,.098)[1],glassAt(0,.098)[2]-.015,.04,.031,.023);
        }
      }
    }
    for(const e of sides)windscreen(e);
    const roof=(u,q,delta=0)=>frame(u,q,1,delta);
    shell.grid(roofPaint,N(14,8,4),N(12,6,3),(u,q)=>roof(2*u-1,q));
    if(mid){
      for(const s of sides){
        shell.band(black,N(13,7),(q,t)=>roof(s*(.931+.017*t),q,.0035));
        if(van)for(const x of [.21,.51,.802])
          shell.band(paint,7,(q,t)=>roof(s*(x+.073*t),.04+.916*q,.014));
      }
      if(sedan){
        shell.grid(black,12,8,(u,t)=>roof((u*2-1)*.76,.42+.425*t,.006));
        shell.grid(lens,12,8,(u,t)=>roof((u*2-1)*.727,.44+.384*t,.01));
      }
      if(hatch){
        for(const n of [0,1])shell.grid(black,18,3,(u,k)=>{
          const p=roof(u*2-1,.052*k);
          p[1]+=.019-.046*n-.009*(1-k);p[2]-=.164*(1-k);return p;
        });
        shell.band(black,18,(u,k)=>{const p=roof(u*2-1,0);p[2]-=.164;p[1]+=.01-.046*k;return p});
      }
      if(!van){
        const [x,y,z]=roof(0,.164);
        shell.oval(black,x,y+.007,z,.047,.021,.114,9,4);
        shell.grid(black,7,3,(t,k)=>[.03*cos(t*TAU)*(1-.83*k),y+.078*k,z+.082*sin(t*TAU)*(1-.86*k)-.06*k]);
      }
    }

    // Fughe delle porte, maniglie, giunti e specchietti.
    for(const s of sides){
      const sill=foot+.07;
      const cuts=[shape.pillar,front-.095,van?mix(rear,front,.278):mix(rear,front,backEdge(t0)+.025)];
      if(mid)for(const [i,z] of cuts.entries()){
        const line=seq(N(22,10)).map(t=>{
          const dz=i===1?-.10*smooth(.0,.4,t):i===2&&!van?.36*smooth(0,.8,t):-.022*t;
          const q=z+dz,y=mix(top(z),sill,t);
          return side(s,q,max(y,gap(q)+.007),.0045);
        });
        shell.tube(shut,line,high?.0034:.005,4);
      }
      if(mid){
        for(const z of [shape.pillar+.18,van?-.26:mix(rear,front,backEdge(t0)+.14)]){
          const y=top(z)-(van?.155:.123);
          const x=s*width(z,y);
          shell.oval(shut,x+s*.009,y,z,.014,.033,.107,N(14,6),N(7,3));
          shell.oval(sedan?chrome:van?mould:paint,x+s*.028,y+.009,z,.023,.023,.105,N(16,6),N(7,3));
          if(high)shell.oval(sedan?alu:black,x+s*.049,y+.006,z-.071,.003,.006,.009,6,3);
        }
        if(!van&&s<0&&high){
          const z=axles[0]-(hatch?.252:.304),y=top(z)-.172;
          shell.tube(shut,seq(28,0,TAU).map(a=>side(s,z+.081*cos(a),y+.081*sin(a),.007)),.0035,4);
        }
        if(van)shell.band(mould,9,(u,t)=>side(s,mix(-end+.04,end-.04,u),.791+.07*t,.014));
      }
      // Calotta bicolore, supporto, specchio e ripetitore.
      const z=front-(van?.407:.377),y=top(z)+(van?.213:.112),x=wide+(van?.118:.108);
      const highMirror=van?.161:.079;
      shell.tube(black,[side(s,z+.008,top(z)-.016),[s*(x-.066),y-.049,z-.014]],van?.047:.031,N(8,5,4));
      shell.oval(black,s*x,y-.018,z,.133,highMirror,.081,N(16,7,5),N(8,4,3));
      shell.oval(van?mould:paint,s*x,y+.009,z+.007,.132,highMirror*.896,.082,N(16,7,5),N(8,4,3));
      if(mid){
        shell.oval(layer('#889daa',finish.mirror),s*x,y-.005,z-.065,.108,highMirror*.81,.017,N(14,6),N(7,3));
        shell.band(layer('#9b9e9d',finish.lens),10,(a,t)=>[s*(x-.03+.155*a),y-.016+.011*t,z+.091-.049*a*a]);
      }
    }

    // Il cofano, le porte e il tetto bastano per l'ombra a terra. Non occorre
    // disegnare una seconda volta i sedili, la strumentazione e i singoli LED.
    const bodyShadow=shell.index.length;
    // Abitacolo scuro, con sedili sagomati e poggiatesta separati. Il conducente
    // è un passeggero del modello: appare solo nel traffico e quando si guida.
    if(mid){
      const upright=van?.24:0,cx=van?.442:.393;
      const dash=front-(van?.57:.486),zSeat=dash-.584;
      const skin=layer('#d3a07c',finish.driver),hair=layer('#2b1c14',finish.driver);
      const shirt=layer('#3d5a45',finish.driver),shirtShade=layer('#344b41',finish.driver);
      const sat=y=>y+upright;
      const backHeight=van?1.528:hatch?1.211:1.168;
      const backBase=van?-1.758:hatch?-.957:-.931;
      shell.box(rubber,0,.446,0,wide*1.52,.083,end*1.51);
      shell.box(mould,0,shape.cowl-.112,front-.201,wide*1.76,.211,.557);
      if(high)shell.oval(cloth,0,shape.cowl-.01,front-.192,wide*.851,.054,.316,16,5);
      shell.box(mould,0,shape.rearDeck-.078,rear+.219,wide*1.7,.157,.56);
      if(van)shell.box(mould,0,.996,-.354,1.77,1.451,.074);
      for(const s of sides){
        // Rivestimento interno a filo del finestrino.
        shell.box(mould,s*(wide-.122),.763+.45*upright,(front+rear)*.5,.098,.37+upright,front-rear);
        for(const a of van?[0]:[0,1]){
          const x=s*cx,z=a?backBase:zSeat,base=a?.015:0;
          const y=sat(.807)+base,head=a?backHeight-.069:backHeight;
          if(high)shell.oval(cloth,x,y,z-.126,.228,.299,.11,14,10);
          else shell.box(cloth,x,y,z-.126,.43,.527,.15);
          if(high)for(const d of sides){
            shell.oval(mould,x+d*.168,y,z-.047,.068,.246,.086);
            shell.box(steel,x+d*.064,head-.117,z-.15,.012,.144,.012);
          }
          if(high)shell.oval(cloth,x,head,z-.158,.144,.118,.074,12,8);
          shell.box(cloth,x,head,z-.158,.212,.118,.115);
        }
      }
      const y=sat(.873);
      const orbit=(a,r=.167)=>[cx+r*cos(a),y+r*.936*sin(a),dash+.059*sin(a)*r/.167];
      // Le uv memorizzano gli scarti dal perno del volante. Per gli avambracci
      // l'influenza cresce dal gomito alla mano, che resta in presa nella curva.
      function steeringUV(first,grip=false){
        for(let i=first;i<shell.coat.length;i++){
          const [x0,y0,z0]=shell.pos.slice(i*3,i*3+3);
          const weight=grip?smooth(zSeat+.18,dash-.083,z0):1;
          shell.uv[2*i]=(x0-cx)*weight;
          shell.uv[2*i+1]=((y0-y)*.936+(z0-dash)*.353)*weight;
        }
      }
      const hubTrim=layer('#25272b',finish.steering),first=shell.coat.length;
      shell.tube(layer('#111318',finish.steering),seq(N(28,12),0,TAU).map(a=>orbit(a)),.017,N(6,4));
      shell.oval(hubTrim,cx,y,dash,.078,.069,.037,N(10,6),N(6,3));
      for(const a of [0,PI,PI*1.5])shell.tube(hubTrim,[orbit(a,.039),orbit(a,.156)],.024,N(6,4));
      if(high){
        shell.box(layer('#989897',finish.steering),cx,y,dash-.039,.024,.016,.005);
        for(const s of sides)shell.box(layer('#55585e',finish.steering),cx+.114*s,y+.002,dash-.019,.028,.018,.012);
      }
      steeringUV(first);
      if(high){
        shell.box(mould,0,shape.cowl+.015,dash+.137,.321,.18,.051);
        shell.box(layer('#162b39',finish.lens),0,shape.cowl+.017,dash+.107,.301,.157,.014);
        shell.oval(black,cx,y+.067,dash+.221,.242,.11,.14);
        const mirror=frame(0,1,.807);mirror[2]-=.12;
        shell.box(black,...mirror,.246,.071,.032);
        shell.box(steel,0,mirror[1],mirror[2]-.018,.219,.054,.009);
        shell.tube(black,[mirror,frame(0,1,.91)],.012);
        shell.box(mould,0,.624+upright,.041,.203,.264,.865);
      }
      const head=sat(1.186)+(van?.138:0);
      shell.oval(shirt,cx,y,zSeat,.209,.258,.139,N(16,6),N(8,4));
      if(high)shell.oval(shirtShade,cx,y+.068,zSeat-.017,.221,.169,.138,N(12,9),6);
      if(high)shell.oval(skin,cx,head-.114,zSeat+.016,.069,.099,.063);
      shell.oval(skin,cx,head,zSeat+.019,.096,.137,.107,N(17,7),N(11,4));
      shell.oval(hair,cx,head+.046,zSeat-.009,.105,.111,.111,N(16,7),N(9,3));
      if(high){
        // Profilo del protagonista e cintura a tre punti sopra la giacca.
        shell.oval(hair,cx-.009,head+.104,zSeat+.049,.084,.047,.079,14,7);
        shell.oval(skin,cx,head-.017,zSeat+.122,.017,.024,.021);
        shell.oval(layer('#754937',finish.driver),cx,head-.058,zSeat+.116,.021,.004,.004,9,4);
        const belt=layer('#14181b',finish.driver);
        const anchors=[
          [cx+.294,head-.048,zSeat-.15],[cx+.185,y+.185,zSeat+.043],
          [cx+.143,y+.152,zSeat+.108],[cx+.06,y+.089,zSeat+.152],
          [cx-.106,y-.044,zSeat+.141],[cx-.219,y-.179,zSeat+.039]
        ];
        shell.band(belt,anchors.map((_,i)=>i),(i,t)=>{
          const [x,a,z]=anchors[i];return [x-.026*(t-.5),a+.035*(t-.5),z];
        });
        for(const s of sides){
          shell.oval(hair,cx+s*.035,head+.004,zSeat+.119,.011,.006,.004,7,5);
          shell.box(hair,cx+s*.035,head+.027,zSeat+.116,.032,.006,.004);
          shell.oval(skin,cx+s*.096,head-.009,zSeat+.009,.016,.027,.014);
        }
      }
      for(const s of sides){
        const hand=orbit(s>0?.51:PI-.51);
        const first=shell.coat.length;
        const sleeve=layer('#8d9197',finish.hands),grip=layer('#d3a07c',finish.hands);
        shell.tube(sleeve,[[cx+s*.158,y+.103,zSeat],[cx+s*.223,y-.041,zSeat+.193],hand],.051,N(7,4));
        shell.oval(grip,...hand,.044,.054,.043,N(9,5),N(6,3));
        if(high)shell.oval(grip,hand[0]-s*.032,hand[1]+.016,hand[2]-.014,.019,.027,.02,6,4);
        steeringUV(first,true);
      }
    }else{
      // Il vetro lontano è opaco per evitare di disegnare l'interno a pochi pixel.
      shell.box(mould,0,shape.cowl-.058,(rear+front)/2,wide*1.61,.12,front-rear);
    }

    // Paraurti e gruppi ottici seguono la curvatura del frontale e della coda.
    // Le coordinate delle maschere sono frazioni della larghezza e metri in altezza.
    function fascia(e){
      const f=e===1;
      const at=(u,y,lift)=>face(e,u,y,lift);
      // Collegamento fra il bordo del gruppo ottico e la lamiera.
      function surround(unit,l,r,b,t,d){
        if(!mid)return;
        for(const y of [b,t])shell.band(mould,N(13,6),(u,k)=>unit(mix(l,r,u),y,mix(-.003,d,k)));
        for(const x of [l,r])shell.band(mould,N(6,3),(u,k)=>unit(x,mix(b,t,u),mix(-.003,d,k)));
      }
      const sheet=(c,a,b,lo,hi,lift,n=N(22,10,5),m=N(5,3,1),bevel=.014,lean=0)=>{
        shell.grid(c,n,m,(u,v)=>{
          const edge=bevel*pow(abs(2*v-1),5);
          const x=mix(a,b,u)+Math.sign(b-a)*((1-2*u)*edge+lean*(v-.5));
          return at(x,mix(lo,hi,v),lift);
        });
      };
      const trim=(c,x0,x1,y0,y1,width,lift,n=N(12,6,2))=>
        shell.band(c,n,(u,t)=>at(mix(x0,x1,u),mix(y0,y1,u)+t*width,lift));
      const badge=(y,lift,scale)=>{
        const x=scale*.069,h=scale*.041;
        shell.grid(black,N(12,8,5),1,(u,k)=>at(x*cos(TAU*u)*k,y+h*sin(TAU*u)*k,lift));
        if(mid){
          shell.band(chrome,N(24,12),(u,t)=>at((1-.126*t)*x*cos(TAU*u),y+(1-.16*t)*h*sin(TAU*u),lift+.006));
          for(const s of sides)trim(chrome,0,s*x*.69,y-h*.39,y+h*.19,.01,lift+.009,3);
        }
      };
      const plateY=f?(van?.53:hatch?.422:.438):van?.639:hatch?.485:.62;
      const pw=f?.183:.26, height=f?.051:.057;
      const depth=f?.057:.033;
      function registration(){
        const z=at(0,plateY,depth)[2];
        if(mid){
          const ext=f?.028:.024;
          shell.box(mould,0,plateY,z-e*ext,2*pw+.026,2*height+.021,2*ext);
          if(high)for(const s of sides)for(const t of sides){
            shell.oval(steel,(pw-.063)*s,plateY+(height-.009)*t,z+e*.003,.004,.004,.002,5,3);
          }
        }
        shell.grid(plate,1,1,(u,t)=>[e*(2*u-1)*pw,plateY+(2*t-1)*height,z+e*.002]);
      }
      const lip=floor(e*end);
      sheet(van?mould:black,-.98,.98,lip-.003,van?(f?.586:.442):f?.262:.402,.015,N(30,14,7),N(5,3,1),.056);
      if(f){
        // Prese d’aria inferiori e mascherina centrale.
        const lower=van?.36:hatch?.259:.27,upper=van?.573:hatch?.557:.704;
        const w=van?.629:hatch?.64:.515,flare=sedan?.101:hatch?-.087:-.035;
        const opening=(c,W,a,b,z,curve)=>{
          shell.grid(c,N(23,9,5),N(9,4,2),(u,v)=>{
            const k=u*2-1;
            const x=k*(W+flare*(v-.5)-curve*pow(abs(2*v-1),5));
            return at(x,mix(a,b,v)+k*k*.018,z+.003*(1-k*k));
          });
        };
        opening(sedan?chrome:mould,w+.027,lower-.017,upper+.015,.02,.078);
        if(mid)opening(black,w+.011,lower-.007,upper+.006,.026,.072);
        opening(grille,w,lower,upper,.029,.074);
        if(hatch||van){
          const a=van?.62:.592,b=van?.859:.693;
          sheet(black,-.587,.587,a,b,.018,N(16,8,4),N(5,3,1),.052);
          if(mid)sheet(grille,-.56,.56,a+.019,b-.011,.021,N(16,8),N(4,2),.058);
          for(const q of van?[.69,.794]:[.644])trim(van?alu:chrome,-.527,.527,q,q,van?.018:.012,.03);
          badge(van?.737:.642,.04,van?1.19:1.04);
        }else badge(.604,.045,1.14);
        if(mid){
          if(sedan)for(let k=-8;k<=8;k++){
            const x=k/17,y1=lower+.023+Math.max(0,abs(k)-6)*.035;
            shell.band(steel,5,(u,t)=>at(x*(.93+.131*u)+t*.01,mix(y1,upper-.009,u),.035));
          }
          else for(let j=0;j<3;j++)trim(mould,-w+.031,w-.031,lower+.066+j*.065,lower+.066+j*.065,.012,.038);
          for(const s of sides){
            if(!van){
              const air=(c,a,b,l,h,d)=>shell.grid(c,N(8,4),N(6,3),(u,t)=>{
                const x=mix(a,b,u)+.044*t+.025*(1-2*u)*pow(abs(t*2-1),5);
                return at(s*x,mix(l,h,t)+.039*u*t,d);
              });
              air(mould,hatch?.659:.566,.941,.248,.497,.026);
              air(black,hatch?.685:.601,.912,.279,.469,.032);
              for(let j=0;j<3;j++)trim(j===2?steel:mould,s*(hatch?.705:.626),s*.924,.304+.052*j,.322+.058*j,.012,.041,6);
              trim(sedan?chrome:alu,s*(hatch?.682:.577),s*.944,.246,.26,.014,.033,9);
            }else{
              sheet(black,s*.714,s*.943,.331,.503,.023,7,4,.04);
              trim(lens,s*.774,s*.9,.4,.405,.048,.03,4);
            }
          }
        }
        // Un lampo bianco continuo sovrasta i due proiettori separati.
        for(const s of sides){
          const x0=van?.489:hatch?.435:.475,x1=.979;
          const unit=(u,v,d)=>{
            const edge=pow(abs(v*2-1),4);
            const x=mix(x0,x1,u)+(v-.52)*.042+.03*edge*(1-2*u);
            const y=van?.647+.037*u+v*(.184+.021*u):hatch?
              .576+.049*u+v*(.105+.052*u):.571+.05*u+v*(.094+.034*u);
            return at(s*x,y,d);
          };
          const bezel=(c,l,r,b,t,d,n=N(13,7,4))=>
            shell.grid(c,n,N(6,3,1),(u,v)=>unit(mix(l,r,u),mix(b,t,v),d));
          surround(unit,-.023,1.005,-.056,1.071,.027);
          bezel(black,-.023,1.005,-.056,1.071,.026);
          bezel(lens,.007,.988,.017,.967,.033);
          if(mid){
            for(const q of [.263,.625]){
              const bulb=(c,r,h,lift)=>{
                shell.grid(c,N(17,7),1,(u,v)=>unit(q+v*r*cos(TAU*u),.454+h*v*sin(TAU*u),lift+.003*(1-v)));
              };
              bulb(alu,.169,.365,.039);bulb(black,.137,.321,.046);
              bulb(layer('#6d859d',finish.mirror),.108,.264,.05);
              bulb(layer('#b6d2e7',finish.lens),.072,.187,.055);
              if(high)bezel(white,q-.049,q+.046,.485,.553,.06,3);
            }
            bezel(layer('#d88722',finish.lens),.887,.939,.18,.66,.048,2);
          }
          shell.band(white,N(15,9,4),(u,t)=>unit(.034+u*.927,.782+.139*t+.056*sin(PI*u),.056));
          shell.band(white,5,(u,t)=>unit(.038+.068*u+.042*t,.858-.419*u,.057));
          if(mid)shell.band(alu,9,(u,t)=>unit(.052+.79*u,.053+.052*t,.047));
        }
      }else{
        const y=van?.9:hatch?.822:.837;
        if(!van){
          const lo=lip+.039;
          sheet(black,-.972,.972,lip+.007,.38,.021,N(26,12,6),N(4,2,1),.047);
          if(sedan)sheet(black,-.955,.955,y-.07,y+.066,.018,N(22,12,5),N(4,2,1),.053);
          else sheet(black,-.497,.497,y-.018,y+.059,.021,N(14,7,3),N(3,2,1),.025);
          for(const s of sides){
            const unit=(q,t,lift)=>{
              const x=mix(hatch?.425:.362,.977,q)+.034*(t-.5)+.028*pow(abs(t*2-1),4)*(1-2*q);
              return at(s*x,y-.062-.018*q+(.119+.024*q)*t+.027*q*q,lift);
            };
            const strip=(c,a,b,l,h,z)=>{
              shell.grid(c,N(14,7,4),N(6,3,1),(u,v)=>unit(mix(a,b,u),mix(l,h,v),z));
            };
            surround(unit,-.015,1.002,-.067,1.065,.025);
            strip(black,-.015,1.002,-.067,1.065,.024);
            strip(ruby,0,.98,.014,.956,.032);
            strip(red,.025,.944,.651,.873,.039);
            strip(red,hatch?.4:.135,.93,.091,.239,.04);
            strip(clear,.074,.536,.32,.479,.039);
            strip(red,.829,.934,.198,.74,.042);
            if(high)for(let j=0;j<5;j++)shell.band(layer('#ef3d29',finish.lens),1,(u,v)=>unit(.566+.051*j+.013*u,.313+.242*v,.043));
            trim(black,s*.668,s*.932,.393,.419,.038,.023,N(9,5,3));
            trim(ruby,s*.688,s*.917,.401,.427,.022,.03,N(9,5,3));
            if(mid){
              // Uscite incassate e inserto inferiore diffusore.
              const x=sedan?.727:.69;
              if(sedan||s<0){
                sheet(alu,s*(x-.128),s*(x+.124),lo-.015,lo+.073,.033,9,5,.035);
                sheet(voids,s*(x-.109),s*(x+.109),lo,lo+.056,.04,9,5,.028);
              }
              trim(steel,s*.127,s*.562,lip+.077,lip+.096,.012,.03);
              for(let i=0;i<2;i++)sheet(mould,s*(.168+.179*i),s*(.192+.181*i),lip-.013,lip+.087,.045,1,2,0);
            }
          }
          if(sedan)trim(ruby,-.44,.44,y+.027,y+.027,.022,.035,18);
          badge(y+.005,.046,1.05);
          if(mid){
            trim(black,-.274,.274,plateY+.091,plateY+.091,.021,.029,9);
            for(const s of sides){
              shell.band(shut,13,(u,t)=>at(s*(.611+.19*u+.008*t),.438+u*.325,.018));
              shell.band(shut,9,(u,t)=>at(s*.614*u,.426+.011*u+.008*t,.018));
            }
          }
        }else{
          sheet(black,-.006,.006,.438,1.174,.014,1,4,0);
          if(mid){
            sheet(mould,-.84,.84,.334,.385,.026,14,3,.037);
            sheet(black,-.68,.68,.421,.449,.022,14,1,.013);
            for(const q of [-1,1]){
              trim(ruby,q*.709,q*.905,.354,.36,.027,.039);
              shell.band(shut,8,(u,t)=>at(q*(.698+.008*t),.451+.696*u,.015));
              for(let j=0;j<2;j++)sheet(mould,q*.721,q*.809,.488+j*.51,.541+j*.51,.04,4,2,.014);
            }
          }
          for(const s of sides){
            sheet(black,s*.776,s*.973,.549,1.119,.018,N(7,4,2),N(9,4,2),.043);
            sheet(ruby,s*.793,s*.962,.571,1.103,.026,N(7,4,2),N(9,4,2),.038);
            for(const h of [.635,.912,.992])sheet(red,s*.817,s*.943,h,h+.055,.032,5,3,.009);
            sheet(clear,s*.815,s*.946,.748,.815,.034,5,3,.011);
            if(mid)sheet(mould,s*.331,s*.546,.883,.946,.027,6,3,.009);
          }
          badge(1.026,.028,1.18);
        }
      }
      registration();
    }
    for(const e of sides)fascia(e);

    // Pneumatico a sezione arrotondata, canale e razze torniti sull'asse X.
    // Una sola geometria per le quattro ruote. Sul lato destro viene ruotata di π.
    const half=tyre*.5,rim=van?.595:sedan?.701:.677,segments=N(44,18,10);
    const polar=(x,r,a)=>[x,r*R*cos(a),r*R*sin(a)];
    function lathe(c,profile,n=segments){
      const samples=seq(n,0,TAU).slice(0,-1);
      wheel.grid(c,samples,profile.map((_,i)=>i),(a,i)=>polar(profile[i][0],profile[i][1],a),true);
    }
    const ring=(c,x,inner,outer,n)=>lathe(c,[[x,inner],[x,outer]],n);
    const profile=high?[
      [-.9,.51],[-1.01,.77],[-1,.87],[-.926,.947],[-.808,.986],[-.68,1],
      [-.43,1],[-.24,1],[.24,1],[.43,1],[.68,1],[.806,.987],[.933,.948],[.99,.89],
      [1.01,.801],[1,.74],[.97,rim]
    ]:mid?[[-.98,.52],[-.89,.971],[0,1],[.81,.98],[1,.866],[.96,rim]]:[[-.85,1],[.91,1],[.99,rim]];
    const start=wheel.coat.length;
    wheel.grid(high?blackTyre:mould,segments,profile.map((_,i)=>i),
      (u,i)=>polar(half*profile[i][0],profile[i][1],u*TAU));
    for(let i=start;i<wheel.coat.length;i++)wheel.uv[2*i+1]/=profile.length-1;
    if(mid)ring(rubber,-half*.86,0,.84,N(32,12));
    if(mid)lathe(steel,[[-half*.8,rim-.02],[half*.84,rim-.02],[half*.955,rim]]);
    const hub=half*.953;
    ring(black,half*.204,0,rim);
    if(high)lathe(van?steel:alu,[[hub-.011,rim],[hub,rim+.008],[hub+.003,rim-.012],[hub-.006,rim-.047]]);
    else ring(alu,hub,rim-.076,rim);
    const wheelShadow=wheel.index.length;
    if(mid&&!high)ring(steel,half*.48,.163,rim-.123,13);
    if(high){
      lathe(mould,[[half*.994,rim+.041],[half*1.022,rim+.047],[half,rim+.055]]);
      lathe(rubber,[[half*.954,.935],[half*.97,.932],[half*.951,.941]]);
      const disk=half*.498;
      ring(steel,disk,.165,rim-.113);
      ring(alu,disk+.003,.285,rim-.151);
      for(const r of [.301,.37,.45])ring(steel,disk+.004,r,r+.006,36);
      for(let k=0;k<16&&!van;k++){
        wheel.grid(mould,6,1,(q,r)=>{
          const [x,y,z]=polar(disk+.005,rim-.191,k*PI/8);
          return [x,y+.004*r*cos(TAU*q),z+.004*r*sin(TAU*q)];
        });
      }
    }
    const spokeCount=van?12:sedan?10:5;
    const spoke=(a,first,last,w0,w1,bend)=>{
      const point=(u,t,depth)=>{
        const r=mix(first,last,t),width=mix(w0,w1,t)/r;
        return polar(hub-.018*(1-t)**2-.006*t+depth,r,a+bend*t+width*(2*u-1));
      };
      if(high){
        wheel.grid(steel,1,3,(u,t)=>point(u,t,-.006));
        for(const s of [0,1])wheel.grid(steel,1,3,(u,t)=>point(s,t,-.027+.024*u));
      }
      wheel.grid(van?accent:chrome,high?2:1,N(4,2,1),(u,t)=>point(.086+.828*u,t,.002-abs(u-.5)*.009));
    };
    for(let i=0;i<spokeCount;i++){
      const a=i*TAU/spokeCount;
      if(hatch){
        spoke(a,.147,.359,.081,.082,-.022);
        for(const s of sides)spoke(a+s*.089-.022,.32,rim-.019,.051,.035,s*.162);
      }else if(sedan)spoke(a,.131,rim-.02,.046,.039,.127);
      else spoke(a,.182,rim-.036,.054,.04,.019);
    }
    if(mid&&van)lathe(alu,[[hub-.005,.391],[hub-.009,.437],[hub-.01,.478]]);
    if(mid)lathe(steel,[[hub-.03,.19],[hub-.004,.18],[hub-.001,0]],N(24,12,8));
    if(mid)ring(black,hub,.001,.111,N(20,12));
    else ring(steel,hub,0,.208,9);
    if(high)ring(alu,hub+.001,.087,.108,20);
    if(high){
      for(let k=0;k<5;k++){
        const a=k*TAU/5;
        wheel.oval(rubber,...polar(hub,.144,a),.006,.014,.014,7,3);
        wheel.oval(chrome,...polar(hub+.004,.144,a),.006,.009,.009,6,3);
      }
      wheel.box(alu,hub+.002,.001,0,.003,.008,.031);
    }
    if(mid&&!van){
      // La pinza segue l'angolo di sterzo ma non ruota con il disco.
      const fixed=layer(hatch?'#992115':'#403e3e',finish.caliper);
      wheel.oval(fixed,hub-.044,0,-.146,.017,.067,.028,N(10,6),N(6,3));
      if(high)wheel.box(fixed,hub-.04,0,-.157,.027,.096,.037);
      if(high)wheel.box(layer('#9e9e9b',finish.caliper),hub-.026,0,-.155,.003,.039,.006);
    }
    const hubs=[];
    for(const z of axles)for(const s of sides){
      hubs.push({x:s*track,y:R,z,front:z>0,r:R});
    }
    const body=shell.bake(bodyShadow);
    if(high){
      // La griglia si infittisce attorno ai passaruota. Calcolando la normale
      // dal profilo della lamiera, il riflesso scorre anche tra celle diseguali.
      const d=.016,n=new THREE.Vector3();
      for(const {s,start} of sidePanels)for(let k=start;k<start+Z.length*Y.length;k++){
        const y=shell.pos[3*k+1],z=shell.pos[3*k+2];
        n.set(2*d,s*(width(z,y-d)-width(z,y+d)),s*(width(z-d,y)-width(z+d,y))).normalize();
        body.attributes.normal.setXYZ(k,n.x,n.y,n.z);
      }
    }
    return {body,glass:windows.bake(),wheel:wheel.bake(wheelShadow),hubs};
  }
  return {build,finish,radius:id=>shapes[id].radius,
    wheelbase:id=>shapes[id].axles[1]-shapes[id].axles[0]};
})();
