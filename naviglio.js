// Naviglio della Martesana. X verso est, Z verso sud. Unità in metri e secondi.
function makeNaviglio(scene, core, outer, sky, sun, people) {
  const level = -.75, small = matchMedia('(pointer:coarse)').matches;
  const time = sky.material.uniforms.time;
  // Seme locale per non spostare alberi, persone o auto al ricaricamento.
  let seed = 937;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const clamp = x => Math.min(1, Math.max(0, x));
  const size = 256, mask = size - 1;
  function texture(pixels) {
    const t = new THREE.DataTexture(pixels, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }

  // Due campi di pendenze indipendenti. Ogni coppia di canali contiene le
  // derivate di un profilo ondoso periodico con lunghezze e direzioni diverse.
  function spectrum() {
    const slopes = new Float32Array(size * size * 4);
    const cosine = Float32Array.from({length:size}, (_,i) => Math.cos(i * 2 * Math.PI / size));
    for (let k=0; k<2; k++) {
      let sum = 0;
      for (let j=0; j<58; j++) {
        const a = (k ? 1.17 : -.21) + (random() + random() - 1) * (k ? 1.95 : 1.15);
        const f = 4 + 30 * Math.pow(random(), 1.6);
        const dx = Math.round(f*Math.cos(a)), dz = Math.round(f*Math.sin(a));
        const phase = Math.floor(random()*size), weight = 1 / Math.sqrt(f);
        const u = weight*Math.cos(a), v = weight*Math.sin(a);
        sum += weight*weight*.5;
        let i = k*2;
        for (let y=0; y<size; y++) {
          let p = phase + y*dz;
          for (let x=0; x<size; x++, i+=4, p+=dx) {
            const c = cosine[p & mask];
            slopes[i] += c*u;
            slopes[i+1] += c*v;
          }
        }
      }
      const scale = 45 / Math.sqrt(sum);
      for (let i=k*2; i<slopes.length; i+=4) {
        slopes[i] *= scale;
        slopes[i+1] *= scale;
      }
    }
    const bytes = Uint8ClampedArray.from(slopes, v=>128+v);
    return texture(new Uint8Array(bytes.buffer));
  }

  // In una trama sola: macchie lente, grana fine, ciottoli sul fondo e
  // la rete di luce che si muove sul ghiaietto. Campioni periodici ai bordi.
  function riverbed() {
    const n = size*size, out = new Uint8Array(n*4);
    const waves = new Float32Array(n), grit = new Float32Array(n);
    const cubic = x => x*x*(3-2*x);
    for (let f=4; f<=size; f*=2) {
      const lattice = Float32Array.from({length:f*f},random);
      const ix = Math.log2(f)-2;
      const low = [.54,.23,.13,.06,.04,0,0][ix], high = [0,0,.15,.23,.21,.18,.23][ix];
      let i=0;
      for (let y=0; y<size; y++) {
        const z = f*y/size, a = Math.floor(z)*f, b = (a+f)%(f*f), w = cubic(z%1);
        for (let x=0; x<size; x++, i++) {
          const u = f*x/size, c = Math.floor(u), d = (c+1)%f, r = cubic(u%1);
          const v = (1-w)*((1-r)*lattice[a+c]+r*lattice[a+d]) +
                          w*((1-r)*lattice[b+c]+r*lattice[b+d]);
          waves[i] += low*v;grit[i] += high*v;
        }
      }
    }
    const cells = 24;
    const stones = Float32Array.from({length:cells*cells*3}, random);
    for (let i=0; i<n; i++) {
      const x = (i%size)*cells/size, z = Math.floor(i/size)*cells/size;
      let first=4, second=4, tone=0, light=0;
      for (let j=-1; j<=1; j++) for (let k=-1; k<=1; k++) {
        const a=Math.floor(x)+k, b=Math.floor(z)+j;
        const id=3*((a+cells)%cells+((b+cells)%cells)*cells);
        const dx=x-a-.12-.76*stones[id], dz=z-b-.12-.76*stones[id+1];
        const d=dx*dx+dz*dz;
        if(d<first) {
          second=first; first=d; tone=stones[id+2]; light=dx*.36-dz*.19;
        } else second=Math.min(second,d);
      }
      const gap=Math.sqrt(second)-Math.sqrt(first);
      const edge=cubic(clamp(5*gap))*cubic(clamp((.55-first)*4));
      out[i*4]   = 255*waves[i];
      out[i*4+1] = 255*grit[i];
      out[i*4+2] = 255*clamp(.05+.35*grit[i]+edge*(.12+.44*tone+light));
      out[i*4+3] = 255*Math.exp(-52*gap*gap);
    }
    return texture(out);
  }
  const waves = spectrum(), bed = riverbed();

  // Un solo tracciato anche dove si incontrano il centro e i riquadri
  // esterni. Tutte le sezioni sono ordinate da ovest a est.
  function section(x) {
    const zs=[];
    core.forEach((a,i)=>{
      const b=core[(i+1)%core.length];
      if (x===a[0]) zs.push(a[1]);
      if ((x-a[0])*(x-b[0])<0)
        zs.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
    });
    return [x,Math.min(...zs),Math.max(...zs)];
  }
  const joins=Array.from(new Set(core.map(p=>p[0]))).sort((a,b)=>a-b);
  const stations=[
    ...outer.filter(p=>p[0]<joins[0]),...joins.map(section),
    ...outer.filter(p=>p[0]>joins.at(-1))
  ];
  const outline=stations.map(([x,n])=>[x,n]).concat(
    stations.map(([x,n,s])=>[x,s]).reverse());
  const spans=[];
  function sheet() {
    // L'ascissa segue la lunghezza reale delle curve. La stessa coordinata
    // guida onde, venature sul fondo e foglie a cavallo di due riquadri.
    const center=q=>(q[1]+q[2])*.5;
    const steps=stations.map((b,i)=>{
      const a=stations[i-1];
      if(!a)return 0;
      const len=Math.hypot(b[0]-a[0],center(b)-center(a));
      return Math.ceil(len/(small?1.65:1.13));
    });
    const across=small?7:9, cols=1+steps.reduce((a,b)=>a+b), count=cols*(across+1);
    const pos=new Float32Array(count*3),shore=new Float32Array(count*2),flow=new Float32Array(count*3);
    const Index=count>65535?Uint32Array:Uint16Array;
    const indices=new Index((cols-1)*across*6);
    const tangent=stations.map((q,i)=>{
      const a=stations[i-1]||q,b=stations[i+1]||q;
      return Math.atan2(center(b)-center(a),b[0]-a[0]);
    });
    let distance=joins[0], v=0, idx=0;
    for(let i=1;stations[i][0]<=joins[0];i++){
      const a=stations[i-1],b=stations[i];
      distance-=Math.hypot(b[0]-a[0],center(b)-center(a));
    }
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1],b=stations[i],dx=b[0]-a[0];
      const len=Math.hypot(dx,center(b)-center(a));
      let first=idx,left=a;
      for(let j=i===1?0:1;j<=steps[i];j++) {
        const f=j/steps[i], x=a[0]+f*dx;
        const north=a[1]+f*(b[1]-a[1]),south=a[2]+f*(b[2]-a[2]);
        const angle=tangent[i-1]+f*(tangent[i]-tangent[i-1]);
        const c=Math.cos(angle),s=Math.sin(angle),width=south-north;
        for(let k=0;k<=across;k++,v++) {
          const d=width*k/across;
          pos[3*v]=x;pos[3*v+1]=level;pos[3*v+2]=north+d;
          shore[2*v]=d;shore[2*v+1]=width-d;
          flow[3*v]=distance+f*len;flow[3*v+1]=c;flow[3*v+2]=s;
          if(v>across&&k>0){
            const u=v-across-2;
            indices[idx++]=u;indices[idx++]=u+1;indices[idx++]=v-1;
            indices[idx++]=v-1;indices[idx++]=u+1;indices[idx++]=v;
          }
        }
        if(x-left[0]>=11 || j===steps[i]) {
          const box=new THREE.Box3(
            new THREE.Vector3(left[0],level-.04,Math.min(left[1],north)),
            new THREE.Vector3(x,level+.04,Math.max(left[2],south)));
          spans.push({box,first,end:idx});
          left=[x,north,south];first=idx;
        }
      }
      distance+=len;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('shore',new THREE.BufferAttribute(shore,2));
    g.setAttribute('flow',new THREE.BufferAttribute(flow,3));
    g.setIndex(new THREE.BufferAttribute(indices,1));
    return g;
  }

  // Muratura dell'alzaia. La scossalina segue le svolte della mappa senza
  // fessure. La fascia più scura segna la parte costantemente bagnata.
  function embankment() {
    const pos=[],uv=[],indices=[];
    const normals=outline.map(([x,z],i)=>{
      const [u,v]=outline[(i+1)%outline.length], l=Math.hypot(u-x,v-z);
      return [(z-v)/l,(u-x)/l];
    });
    const miters=normals.map(([dx,dz],i)=>{
      const [a,b]=normals[(i+normals.length-1)%normals.length];
      const m=Math.max(.35,1+a*dx+b*dz);
      return [(a+dx)/m,(b+dz)/m];
    });
    const profile=[
      [.075,level-.12,-.12],[0,-.078,.672],[.024,-.067,.69],
      [.024,.038,.795],[.005,.052,.819],[-.20,.052,1.024],[-.20,-.009,1.085]
    ];
    let offset=0;
    for(let i=0;i<outline.length;i++) {
      const j=(i+1)%outline.length;
      const length=Math.hypot(outline[i][0]-outline[j][0],outline[i][1]-outline[j][1]);
      function vertex(k,d,p) {
        const [inset,y,h]=profile[p];
        pos.push(outline[k][0]+inset*miters[k][0],y,outline[k][1]+inset*miters[k][1]);
        uv.push(offset+d,h);
      }
      for(let p=1;p<profile.length;p++) {
        const n=pos.length/3;
        vertex(i,0,p-1);vertex(j,length,p-1);vertex(j,length,p);vertex(i,0,p);
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      offset+=length;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    const m=new THREE.MeshLambertMaterial({color:0xffffff});
    m.customProgramCacheKey=()=> 'argine-naviglio';
    m.onBeforeCompile=s=>{
      s.uniforms.silt={value:bed};
      s.vertexShader='varying vec3 vBank;\n'+s.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vBank=vec3(uv,position.y);');
      s.fragmentShader='varying vec3 vBank;uniform sampler2D silt;\n'+s.fragmentShader.replace(
        '#include <color_fragment>',`
          vec2 uvStone=vBank.xy;
          vec4 n=texture2D(silt,uvStone*vec2(.24,.47));
          vec4 grain=texture2D(silt,uvStone*vec2(.97,1.45));
          float damp=texture2D(silt,uvStone*vec2(.071,.23)).r;
          float cap=step(.685,uvStone.y);
          vec2 cell=uvStone+vec2(grain.g-.5,n.g-.5)*.021;
          cell.y=(cell.y-.68)/.255;
          cell.x=cell.x*mix(1.48,.93,cap)+.45*floor(cell.y)*(1.-cap);
          vec2 mortar=abs(fract(cell+.5)-.5);
          float seam=min(mortar.x*.65,mix(mortar.y*.25,.3,cap));
          float k=fract(sin(dot(mod(floor(cell),67.),vec2(16.7,84.67)))*2381.73);
          float joint=smoothstep(.002,.016,seam);
          vec3 stone=mix(vec3(.216,.187,.142),vec3(.317,.306,.258),k);
          stone=mix(stone,vec3(.37,.35,.313),cap*.62);
          stone*=.74+.37*(grain.g-.4)+.42*n.r+.25*(grain.b-.42);
          stone*=mix(.45,1.,joint);
          float wet=vBank.z+.75+.087*(grain.r-.5)+.22*(n.r-.5);
          float moss=1.-smoothstep(.04,.19+.33*damp,wet+.33*(n.g-.5));
          stone=mix(stone,vec3(.039,.062,.024)*(.5+grain.b),moss*.87);
          stone*=.43+.57*smoothstep(-.02,.16+.18*n.r,wet);
          stone*=.78+.22*smoothstep(.15,.55,abs(damp-.59)+.3*grain.g);
          diffuseColor.rgb*=stone;
        `);
    };
    const wall=new THREE.Mesh(g,m);
    wall.name='Argini del Naviglio';
    wall.castShadow=wall.receiveShadow=true;
    scene.add(wall);
  }
  embankment();

  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    waveMap:{value:waves},silt:{value:bed},clockRiver:time,
    sunDir:ORA.u.oSole,oGiorno:ORA.u.oGiorno,oForza:ORA.u.oForza,oNubi:ORA.u.oNubi,
    mirrored:{value:null},mirrorVP:{value:new THREE.Matrix4()},reliability:{value:0}
  };
  const vertexShader=`
    #include <common>
    #include <shadowmap_pars_vertex>
    #include <fog_pars_vertex>
    attribute vec2 shore;
    attribute vec3 flow;
    varying vec2 vBanks;
    varying vec3 vFlow;
    varying vec3 vSurface;
    uniform float clockRiver;
    void main() {
      vBanks=shore;
      vFlow=flow;
      float t=clockRiver;
      vec3 p=position;
      p.y+=.008*sin(1.14*p.x-.72*p.z+1.06*t)+.006*sin(.78*p.x+1.21*p.z-1.42*t);
      vec4 worldPosition=modelMatrix*vec4(p,1.);
      vSurface=worldPosition.xyz;
      vec4 mvPosition=viewMatrix*worldPosition;
      gl_Position=projectionMatrix*mvPosition;
      vec3 transformedNormal=normalMatrix*vec3(0.,1.,0.);
      #include <shadowmap_vertex>
      #include <fog_vertex>
    }
  `;
  const fragmentShader=`
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    #include <fog_pars_fragment>
    #include <dithering_pars_fragment>
    uniform sampler2D waveMap,silt,mirrored;
    uniform mat4 mirrorVP;
    uniform vec3 sunDir;uniform float oGiorno,oForza,oNubi;
    uniform float clockRiver,reliability;
    varying vec2 vBanks;
    varying vec3 vFlow;
    varying vec3 vSurface;

    vec3 seeds(vec2 id) {
      vec3 a=fract(vec3(id.xyx)*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.xxy+a.yzz)*a.zyx);
    }

    // Piccoli cerchi irregolari che si allargano e si spengono in corrente.
    // Agiscono solo sull'inclinazione dell'acqua, senza anelli disegnati.
    vec2 eddies(vec2 adv,float t) {
      vec2 grid=adv/vec2(4.8,4.2);
      vec3 rnd=seeds(floor(grid));
      float age=fract(.084*t+rnd.z);
      if(age>.16)return vec2(0.);
      vec2 p=(fract(grid)-.23-.54*rnd.xy)*vec2(4.8,4.2);
      float r=length(p);
      float d=r-.035-3.63*age;
      float amp=smoothstep(.0,.012,age)*(1.-smoothstep(.02,.16,age));
      return p/max(.02,r)*.058*amp*sin(59.*d)*exp(-17.*abs(d));
    }

    // Poche foglie alla deriva. Quattro fasce seguono le curve dell'alzaia
    // senza generare oggetti e senza far attraversare alle foglie la riva.
    vec3 drift(vec3 water,float x,float t,float dist,float light) {
      float width=max(.01,vBanks.x+vBanks.y);
      float lane=4.*vBanks.x/width;
      float speed=lane<1.||lane>=3. ? .27 : .49;
      vec2 grid=vec2((x+speed*t)/3.45,lane);
      vec3 rnd=seeds(floor(grid)+vec2(42.,163.));
      if(rnd.z>.39)return water;
      vec2 p=(fract(grid)-.13-.74*rnd.xy)*vec2(3.45,.25*width);
      if(dot(p,p)>.14)return water;
      float turn=6.28*rnd.x+.62*sin(t*.83+17.*rnd.y);
      p-=vec2(.068*sin(.92*t+turn),.095*cos(.58*t+turn));
      p=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p/(.057+.058*rnd.y);
      float side=p.y-.082*sin(3.*p.x);
      float edge=abs(side)-.466*(1.-p.x*p.x)*(.97-.19*p.x);
      float aa=.012+.017*dist;
      float alpha=1.-smoothstep(-aa,aa,edge);
      vec3 hue=mix(vec3(.32,.107,.021),vec3(.79,.523,.065),fract(11.*rnd.z));
      hue*=side>0. ? .77 : 1.;
      hue+=.147*(1.-smoothstep(0.,.057+aa,abs(side)));
      float fade=1.-smoothstep(9.,22.,dist);
      water*=1.-.33*fade*(1.-smoothstep(.0,.19+aa,edge));
      return mix(water,hue*oGiorno*(.44+.56*light*oForza),fade*alpha);
    }

    // Corrente verso ovest. Le onde minute sollevate dalla brezza incrociano
    // quelle lunghe. La deriva rallenta e si increspa accanto alla pietra.
    void main() {
      float t=clockRiver;
      vec3 toEye=cameraPosition-vSurface;
      float dist=length(toEye);
      vec3 eye=toEye/dist;
      vec2 axis=normalize(vFlow.yz),across=vec2(-axis.y,axis.x);
      vec2 p=vec2(vFlow.x,.5*(vBanks.x-vBanks.y)-183.);
      float bank=max(0.,min(vBanks.x,vBanks.y)-.07);
      float openWater=smoothstep(.0,1.7,bank);
      float detail=1.-smoothstep(15.,84.,dist);
      float sunlit=getShadowMask();
      vec2 adv=p+vec2(.47*t,0.);
      vec2 wind=p+vec2(-.39,.12)*t;
      vec2 swirl=texture2D(silt,adv*.083).rg-.5;
      vec2 bend=.72*swirl+vec2(.1,.04)*sin(.87*p.y+.24*p.x+.63*t);
      vec4 a=texture2D(waveMap,(adv+bend*.28)*vec2(.108,.083))-.5;
      vec4 slow=texture2D(waveMap,(p+vec2(.21*t,.0)+bend*.35)*vec2(.14,.11))-.5;
      a=mix(slow,a,openWater);
      vec4 b=texture2D(waveMap,(wind+swirl*.37)*vec2(.257,.189))-.5;
      vec4 c=texture2D(waveMap,(adv-.09*t+swirl*.12)*vec2(.61,.43))-.5;
      vec2 slope=.136*a.rg+.10*a.ba+.088*b.rg+.074*b.ba+.056*c.rg+.042*c.ba;
      float gust=smoothstep(.18,.83,texture2D(silt,wind*vec2(.041,.107)).r);
      slope*=mix(.47,1.,openWater)*(.62+.52*gust)*(.56+.44*detail);
      slope.y+=.015*sin(10.*bank-t*2.+4.*p.x+swirl.x*6.)*exp(-bank*1.6);
      if(dist<24.)slope+=eddies(adv,t)*(1.-smoothstep(10.,24.,dist));
      slope=axis*slope.x+across*slope.y;
      vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
      float cosine=clamp(dot(N,eye),0.,1.);
      vec3 bounce=reflect(-eye,N);
      // Proiezione dal punto di vista speculare. Vicino alla parete si
      // riduce lo scarto: l'oggetto riflesso dista pochi cm dalla superficie.
      vec4 flatRay=mirrorVP*vec4(vSurface,1.);
      vec4 bentRay=mirrorVP*vec4(bounce,0.);
      vec2 base=flatRay.xy/max(.01,flatRay.w);
      vec2 rippled=bentRay.xy/max(.01,bentRay.w);
      vec2 coord=.5+.5*mix(base,rippled,(.22+.43*openWater)*(.52+.48*detail));
      vec3 reflected=texture2D(mirrored,clamp(coord,.002,.998)).rgb;
      vec3 haze=mix(vec3(.58,.58,.54),vec3(.22,.41,.61),smoothstep(0.,.57,bounce.y));
      haze=mix(haze,vec3(dot(haze,vec3(.33))),oNubi*oNubi)*oGiorno;
      reflected=mix(haze,reflected,reliability);
      // Rifrazione e assorbimento. Il fondo ghiaioso scompare gradualmente
      // nella parte più profonda, con una tinta verde azzurra sotto il cielo.
      vec3 down=refract(-eye,N,.7502);
      float depth=.31+.40*smoothstep(.0,.79,bank)+
                  (1.29+.41*swirl.x)*smoothstep(.37,3.8,bank);
      vec2 bedPoint=p+vec2(dot(down.xz,axis),dot(down.xz,across))*(depth/max(.6,-down.y));
      vec4 sand=texture2D(silt,bedPoint*vec2(.37,.51));
      vec4 gravel=texture2D(silt,bedPoint.yx*.889);
      vec3 floorTint=mix(vec3(.063,.057,.032),vec3(.41,.364,.256),sand.b);
      floorTint*=.48+.65*gravel.b+.44*sand.r;
      float ca=texture2D(silt,(bedPoint+bend*.72+vec2(.12*t,.015*t))*.31).a;
      float cb=texture2D(silt,(bedPoint.yx+swirl*.33-.071*t)*.46).a;
      floorTint*=.89+.52*max(ca,cb);
      vec3 scatter=mix(vec3(.017,.068,.064),vec3(.035,.155,.132),.28+.58*swirl.x+.24*sand.r);
      vec3 clarity=exp(-vec3(3.35,1.86,2.4)*depth/max(.58,-down.y));
      vec3 body=mix(scatter,floorTint,clarity);
      body*=mix(vec3(.46,.60,.71),vec3(1.),sunlit*oForza)*oGiorno;
      float facing=clamp(mix(eye.y,cosine,.79),0.,1.);
      float fresnel=.044+.916*pow(1.-facing,4.35);
      // I riflessi restano leggibili anche sotto il viadotto.
      vec3 result=mix(body,reflected*vec3(.87,.947,.992),fresnel);
      float contact=smoothstep(.0,.47,bank);
      result*=.55+.45*contact;
      float hot=max(dot(bounce,sunDir),0.);
      float sparkle=.066*pow(hot,52.)+.42*pow(hot,490.)+1.55*pow(hot,3150.);
      result+=vec3(1.,.839,.575)*sparkle*sunlit*oForza*(.64+.36*contact);
      if(dist<22.)result=drift(result,p.x,t,dist,sunlit);
      gl_FragColor=vec4(result,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
      #include <dithering_fragment>
    }
  `;
  const material=new THREE.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,lights:true,fog:true,dithering:true
  });
  const mesh=new THREE.Mesh(sheet(),material);
  mesh.name='Naviglio';
  mesh.receiveShadow=true;
  mesh.renderOrder=8; // dopo le rive e gli oggetti opachi, prima del cielo
  scene.add(mesh);

  // Vista speculare del canale. L'acqua non è campionata dallo schermo:
  // anche il treno e la parte di cielo dietro l'inquadratura si riflettono.
  const virtual=new THREE.PerspectiveCamera();
  const target=new THREE.WebGLRenderTarget(1,1,{
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false
  });
  const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
  const plane=new THREE.Plane(),clip=new THREE.Vector4(),q=new THREE.Vector4();
  const sizePx=new THREE.Vector2(),skyPos=new THREE.Vector3();
  const lastEye=new THREE.Vector3(), lastTurn=new THREE.Quaternion();
  const lastProjection=new THREE.Matrix4();
  // Dal basso il suolo e la superficie dei marciapiedi sono di taglio
  // o coperti dalle sponde. Evitiamo di ridisegnarne tutti i triangoli.
  const omitFlat=m=>m.isLineSegments||m.material===mats.ground||
    m.material===mats.lawn||m.material===mats.walk||m.material===mats.curb;
  const omit=scene.children.filter(m=>m.name==='Erba'||m.name==='Radici'||
    m.name==='Ombra auto'||omitFlat(m));
  let north,south;
  const hidden=[];
  let lastFrame=-Infinity,previous=false;

  function hide(o){
    if(o.visible){hidden.push(o);o.visible=false}
  }
  // Riutilizziamo geometrie, colori e animazione degli alberi della scena.
  // La matrice separata evita di cambiare l'elenco della vista principale.
  const trees=new THREE.Group(), matrix=new THREE.Matrix4(), tint=new THREE.Color();
  const copies=[];
  for(const original of scene.children){
    if(!original.isInstancedMesh||!/^(Tronco|Chioma)/.test(original.name))continue;
    const copy=new THREE.InstancedMesh(original.geometry,original.material,original.instanceMatrix.count);
    copy.frustumCulled=false;copy.receiveShadow=true;
    copy.onBeforeRender=()=>original.geometry.setDrawRange(...original.geometry.light);
    trees.add(copy);copies.push([original,copy]);
  }
  trees.visible=false;
  scene.add(trees);
  function reflectNearby(eye) {
    const limit=small?108:156;
    for(const [src,dst] of copies){
      let n=0;
      if(src.visible){
        for(let i=0;i<src.count;i++){
          src.getMatrixAt(i,matrix);
          const a=matrix.elements;
          if((a[12]-eye.x)**2+(a[14]-eye.z)**2>limit*limit)continue;
          src.getColorAt(i,tint);
          dst.setMatrixAt(n,matrix);dst.setColorAt(n++,tint);
        }
        hide(src);
      }
      dst.count=n;dst.visible=n>0;
      if(n){dst.instanceMatrix.needsUpdate=true;dst.instanceColor.needsUpdate=true}
    }
    trees.visible=true;
    // I riquadri possono essere liberati: nessun riferimento viene
    // conservato dopo il passaggio speculare.
    for(const u of TOWN.units)if(u.group){
      const [x0,z0,x1,z1]=u.bb;
      if(eye.x<x0-limit||eye.x>x1+limit||eye.z<z0-limit||eye.z>z1+limit)hide(u.group);
      else for(const child of u.group.children)if(omitFlat(child))hide(child);
    }
  }

  function canReflect(person,eye) {
    // Intersezioni dei raggi verso testa e piedi col piano del canale.
    // Non servono le decine di parti di un passante se entrambe cadono a terra.
    const p=person.position, h=eye.y-level, dz=p.z-eye.z;
    const feet=eye.z+dz*h/(h+p.y-level);
    const head=eye.z+dz*h/(h+p.y-level+2.25);
    return Math.max(feet,head)>north && Math.min(feet,head)<south &&
           (p.x-eye.x)**2+dz*dz<(small?44:68)**2;
  }

  function mirror(camera) {
    // Con asse verticale Y, la riflessione inverte l'inclinazione e il rollio.
    virtual.position.copy(camera.position);
    virtual.position.y=2*level-camera.position.y;
    const r=camera.quaternion;
    virtual.quaternion.set(-r.x,r.y,-r.z,r.w);
    virtual.updateMatrixWorld();
    virtual.near=camera.near;virtual.far=camera.far;
    const proj=virtual.projectionMatrix.copy(camera.projectionMatrix);
    const e=proj.elements;
    // Un piccolo margine conserva l'immagine anche nelle onde ai bordi.
    e[0]*=.86;e[5]*=.86;
    // Piano obliquo di taglio al pelo dell'acqua: il tratto sommerso
    // dell'argine fra camera e canale non deve oscurare il riflesso.
    plane.setComponents(0,1,0,-level+.006).applyMatrix4(virtual.matrixWorldInverse);
    const n=plane.normal;
    clip.set(n.x,n.y,n.z,plane.constant);
    q.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(virtual.projectionMatrixInverse.copy(proj).invert());
    clip.multiplyScalar(2/clip.dot(q));
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    virtual.projectionMatrixInverse.copy(proj).invert();
    uniforms.mirrorVP.value.multiplyMatrices(proj,virtual.matrixWorldInverse);
  }

  mesh.onBeforeRender=(renderer,world,camera)=>{
    if(camera===virtual || renderer.getRenderTarget())return;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    const eye=camera.position;
    let distance=Infinity;
    // Solo i tratti visibili fino alla foschia, anche molto lontano dal
    // centro. Nessuna nuova geometria quando il comune carica un riquadro.
    let first=-1,end=0;
    north=Infinity;south=-Infinity;
    for(const span of spans){
      const box=span.box;
      if(box.max.x<eye.x-475)continue;
      if(box.min.x>eye.x+475)break;
      if(!frustum.intersectsBox(box))continue;
      const d=box.distanceToPoint(eye);
      if(d>475)continue;
      if(first<0)first=span.first;
      end=span.end;
      distance=Math.min(distance,d);
      if(d<80){
        north=Math.min(north,box.min.z-3);
        south=Math.max(south,box.max.z+3);
      }
    }
    mesh.geometry.setDrawRange(first<0?0:first,first<0?0:end-first);
    // Dalla strada l'argine nasconde l'acqua già a poche decine di metri.
    const range=Math.min(92,Math.max(28,eye.y*20+5));
    const weight=clamp((range-distance)/12);
    uniforms.reliability.value=weight*weight*(3-2*weight);
    if(!weight || eye.y<=level) {
      previous=false;
      uniforms.mirrored.value=bed;
      uniforms.reliability.value=0;
      return;
    }
    const now=performance.now();
    // Per minimi spostamenti riproiettiamo l'immagine precedente usando
    // la sua matrice. Onde e rifrazione restano animate a ogni fotogramma.
    if(previous && now-lastFrame<(small?68:46) &&
       lastEye.distanceToSquared(eye)<.0144 &&
       Math.abs(lastTurn.dot(camera.quaternion))>.99955 &&
       lastProjection.equals(camera.projectionMatrix))return;
    previous=true;lastFrame=now;
    lastEye.copy(eye);lastTurn.copy(camera.quaternion);
    lastProjection.copy(camera.projectionMatrix);
    mirror(camera);
    renderer.getDrawingBufferSize(sizePx);
    const scale=Math.min(small ? .4 : .58,(small?588:896)/Math.max(sizePx.x,sizePx.y));
    target.setSize(Math.max(2,Math.round(scale*sizePx.x)),Math.max(2,Math.round(scale*sizePx.y)));
    // Il passaggio principale ha già aggiornato matrici e mappa delle ombre.
    const shadows=renderer.shadowMap.autoUpdate, matrices=world.matrixWorldAutoUpdate;
    skyPos.copy(sky.position);
    try {
      mesh.visible=false;
      for(const obj of omit)hide(obj);
      for(const obj of people)if(obj.visible&&!canReflect(obj,eye))hide(obj);
      reflectNearby(eye);
      renderer.shadowMap.autoUpdate=false;
      world.matrixWorldAutoUpdate=false;
      sky.position.copy(virtual.position);sky.updateMatrixWorld();
      renderer.setRenderTarget(target);
      renderer.render(world,virtual);
    } finally {
      renderer.setRenderTarget(null);
      sky.position.copy(skyPos);sky.updateMatrixWorld();
      renderer.shadowMap.autoUpdate=shadows;
      world.matrixWorldAutoUpdate=matrices;
      for(const obj of hidden)obj.visible=true;
      hidden.length=0;trees.visible=false;mesh.visible=true;
    }
    uniforms.mirrored.value=target.texture;
  };
  return mesh;
}
