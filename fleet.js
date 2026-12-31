// Vernice, dettagli, riflessi e disegno delle auto. I cinque modelli condividono
// le stesse mappe e i materiali. Tutte le texture nascono qui nel browser.
function makeMotorPool(scene,fleet,specs){
  const small=matchMedia('(pointer:coarse)').matches||innerWidth<700;
  const {finish}=CarModels;
  const plates=tex(2048,1024,g=>{
    const letters='ABCDEFGHJKLMNPRSTVWXYZ';
    for(let i=0;i<96;i++){
      const n=(i*173+247)%1000;
      const title=letters[5+i%3]+letters[(i*13+2)%22]+' '+String(n).padStart(3,'0')+' '+
        letters[(i+7)%22]+letters[(i*7+4)%22];
      g.save();g.translate((i%8)*256,Math.floor(i/8)*64);
      g.fillStyle='#f8f6e8';g.fillRect(0,0,256,64);
      g.strokeStyle='#696b68';g.lineWidth=2;g.strokeRect(1,1,254,62);
      g.fillStyle='#10377a';g.fillRect(2,2,23,60);g.fillRect(231,2,23,60);
      g.textAlign='center';g.textBaseline='middle';
      g.font='bold 45px Arial';g.fillStyle='#10141a';g.fillText(title,128,34,194);
      g.font='bold 18px Arial';g.fillStyle='#fff';g.fillText('I',13,45);
      g.font='bold 12px Arial';g.fillText('MI',243,47);
      g.fillStyle='#f3c73c';
      for(let j=0;j<12;j++)g.fillRect(12+7*Math.cos(j*Math.PI/6),16+7*Math.sin(j*Math.PI/6),2,2);
      g.beginPath();g.arc(242.5,17,7,0,Math.PI*2);g.fill();
      g.fillStyle='#343d52';g.font='bold 9px Arial';g.fillText('24',242,17);
      g.restore();
    }
  });
  const honeycomb=tex(512,256,g=>{
    g.fillStyle='#090c0f';g.fillRect(0,0,512,256);
    for(let j=-1;j<17;j++)for(let i=-1;i<22;i++){
      const x=i*24+(j&1)*12,y=j*16;
      g.beginPath();
      for(let k=0;k<6;k++){
        const a=(k+.5)*Math.PI/3;g.lineTo(x+12*Math.cos(a),y+9.5*Math.sin(a));
      }
      g.closePath();g.strokeStyle='#353b42';g.lineWidth=2;g.stroke();
      g.strokeStyle='#1b1e22';g.lineWidth=2;
      g.beginPath();g.moveTo(x-9,y+4);g.lineTo(x,y+9);g.lineTo(x+9,y+4);g.stroke();
    }
  });
  const tread=tex(2048,512,g=>{
    g.fillStyle='#202125';g.fillRect(0,0,2048,512);
    for(const y of [163,213,303,351]){
      g.fillStyle='#0a0c0e';g.fillRect(0,y,2048,7);
      g.fillStyle='#36383c';g.fillRect(0,y+7,2048,2);
    }
    for(let i=-1;i<=64;i++)for(const d of [-1,1]){
      const x=i*32+(d===-1?11:0);
      g.beginPath();g.moveTo(x-10,256+d*127);g.lineTo(x+2,256+d*88);
      g.lineTo(x+6,256+d*60);g.lineTo(x+22,256+d*31);
      g.strokeStyle='#0d0e10';g.lineWidth=4;g.stroke();
      g.translate(3,0);g.strokeStyle='#35363b';g.lineWidth=1;g.stroke();g.translate(-3,0);
    }
    g.font='bold 23px Arial';g.textBaseline='middle';
    for(const x of [25,1049]){
      g.fillStyle='#121416';g.fillText('STRADA   •   RADIAL    94 W',x,60);
      g.fillStyle='#3b3c40';g.fillText('STRADA   •   RADIAL    94 W',x,58);
      g.fillText('TUBELESS     M+S',x+583,58);
      g.fillStyle='#282a30';for(let j=0;j<18;j++)g.fillRect(x+372+j*6,42,3,28);
    }
  });
  const uniforms={
    registrationMap:{value:plates},grilleMap:{value:honeycomb},rubberMap:{value:tread},
    streetA:{value:null},streetB:{value:null},originA:{value:new THREE.Vector3()},
    originB:{value:new THREE.Vector3()},transition:{value:0}
  };
  const names=Object.entries(finish).map(([k,v])=>'#define CAR_'+k.toUpperCase()+' '+v+'.0').join('\n')+'\n';
  const carInputs=`
    // Sulla carrozzeria carState contiene freno, retromarcia, targa e sterzo.
    // Sulle ruote indica il coseno e il seno della rotazione e il lato.
    attribute vec4 carState;
    attribute float coat;
    varying vec4 vMode;
    varying vec2 vDetail;
    varying vec3 vSurface;
    varying float vTorn,vShock;
    vec2 brakeLocal(vec2 yz){
      yz.y*=carState.z;
      return mat2(carState.x,-carState.y,carState.y,carState.x)*yz;
    }
  `;
  // Lamiera accartocciata. dents: tipo di auto * 2 + muso, coda, lato +x, lato -x (0-1).
  // La stessa funzione muove carrozzeria, vetri e ombra, che restano allineati.
  const crumple=`
    attribute vec4 dents;
    vec3 crush(vec3 p,float seed,out float torn,out float shock){
      torn=shock=0.;
      float kind=floor(dents.x*.5+.001),nose=dents.x-2.*kind;
      if(nose+dents.y+dents.z+dents.w<.004)return p;
      vec2 size=kind<.5?vec2(.88,1.935):kind<1.5?vec2(.9,2.2):kind<2.5?vec2(.98,2.46):kind<3.5?vec2(.83,1.81):vec2(.915,2.16);
      vec3 q=p*vec3(5.3,6.7,5.9)+seed*1.7;
      float a=sin(q.x+1.3*sin(q.y))*sin(q.y+q.z*.6),b=sin(q.x*2.7+q.z*2.1)*sin(q.y*2.9-q.z*1.7);
      float n=.62*a+.38*b,high=smoothstep(.35,1.,p.y);
      float f=clamp((p.z-size.y+1.15)/1.15,0.,1.),r=clamp((-p.z-size.y+.95)/.95,0.,1.);
      // un urto non è mai simmetrico: un angolo cede più dell'altro
      float lean=1.+.35*sin(seed*2.3)*p.x/size.x;
      float F=nose*f,B=dents.y*r;
      p.z-=F*f*(.4+.17*n)*lean;p.z+=B*r*(.34+.15*n)*lean;
      p.y+=high*(nose*.17*sin(f*3.1416)*(1.+.5*n)-.1*F*f)+high*.08*dents.y*sin(r*3.1416);
      p.x+=.07*(F+B)*b;p.y+=.045*(F+B)*a;
      float side=p.x>0.?dents.z:dents.w,s=clamp((abs(p.x)/size.x-.35)/.55,0.,1.)*side;
      float along=exp(-p.z*p.z*.55);
      s*=.14+.86*along;// ondulazione uguale per lamiera e rivestimento, che così non spunta fuori
      float wave=sin(p.y*6.1+p.z*2.3+seed)*sin(p.z*4.7-p.y*2.+seed*1.3);
      p.x-=sign(p.x)*s*(.19+.08*wave);
      torn=clamp(max(max(F,B)*1.15,s),0.,1.);
      shock=clamp(max(max(nose,dents.y*.8),side)*1.3-.35,0.,1.);
      return p;
    }
  `;
  const carVertex=`
    #include <begin_vertex>
    if(coat==CAR_CALIPER)transformed.yz=brakeLocal(transformed.yz);
    if(coat==CAR_HANDS || coat==CAR_STEERING){
      float a=carState.w>.5?(carState.w-2.)*1.7:0.;
      float c=cos(a), s=sin(a);
      vec2 change=mat2(c,-s,s,c)*uv-uv;
      transformed+=vec3(change.x,.936*change.y,.353*change.y);
    }
    if((coat==CAR_DRIVER || coat==CAR_HANDS) && carState.w<.5)transformed=vec3(0.,.5,0.);
    #ifndef CAR_WHEELS
      // i pannelli interni delle porte hanno solo i vertici alle estremità: si spostano di più
      float lined=step(coat,.5)*step(.6,abs(transformed.x))*step(abs(transformed.x),.92)*step(abs(transformed.z),1.75);
      float shove=sign(transformed.x)*lined*.17*(transformed.x>0.?dents.z:dents.w);
      transformed=crush(transformed,carState.z,vTorn,vShock);transformed.x-=shove;
    #else
      vTorn=vShock=0.;
    #endif
  `;
  const formula=`
    uniform samplerCube streetA,streetB;
    uniform sampler2D registrationMap,grilleMap,rubberMap;
    uniform vec3 originA,originB;
    uniform float transition,oGiorno;
    varying vec4 vMode;
    varying vec2 vDetail;
    varying vec3 vSurface;
    varying float vTorn,vShock;
    float speckle(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*4375.85);}
    float grit(vec2 p){
      vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
      return mix(mix(speckle(i),speckle(i+vec2(1.,0.)),f.x),mix(speckle(i+vec2(0.,1.)),speckle(i+1.),f.x),f.y);
    }
    // La correzione di parallasse è massima sui muri e nulla allo zenit.
    vec3 street(vec3 ray,vec3 worldPos,float blur){
      float k=.064*(1.-abs(ray.y));
      vec3 a=clamp(worldPos-originA,vec3(-7.),vec3(7.))*k;
      vec3 b=clamp(worldPos-originB,vec3(-7.),vec3(7.))*k;
      vec3 oldMap=textureCube(streetA,ray+a,blur).rgb;
      if(transition<=.001)return oldMap;
      return mix(oldMap,textureCube(streetB,ray+b,blur).rgb,transition);
    }
    vec3 reflectedStreet(vec3 n,float bias){
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),n),viewMatrix);
      vec3 offset=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
      return street(r,cameraPosition+offset,bias);
    }
  `;
  function material(glazed=false,distant=false,wheels=false){
    const m=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
      transparent:glazed&&!distant,depthWrite:!glazed||distant});
    m.customProgramCacheKey=()=>wheels?'ruote':glazed?(distant?'cristallo-lontano':'cristallo'):'smalto';
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms,{oGiorno:ORA.u.oGiorno});
      shader.vertexShader=(wheels?'#define CAR_WHEELS\n':'')+names+carInputs+(wheels?'':crumple)+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          if(coat==CAR_CALIPER)objectNormal.yz=brakeLocal(objectNormal.yz);
        `)
        .replace('#include <begin_vertex>',carVertex+`
          vSurface=position;
          #ifndef USE_INSTANCING_COLOR
            vSurface.y=(mat3(instanceMatrix)*transformed).y;
          #endif
        `)
        .replace('#include <color_vertex>',`
          vColor=color;
          #ifdef USE_INSTANCING_COLOR
            if(coat==CAR_PAINT)vColor*=instanceColor;
          #endif
          // 2 al posto del freno: lampeggio delle quattro frecce
          vMode=vec4(coat,carState.x>1.5?0.:carState.x,carState.y,step(.5,carState.w)+(carState.x>1.5?2.:0.));
          vDetail=uv;
          if(coat==CAR_PLATE){
            vec2 tile=vec2(mod(carState.z,8.),15.-floor(carState.z/8.));
            vDetail=(tile+.008+.984*uv)/vec2(8.,16.);
          }
        `);
      shader.fragmentShader=(wheels?'#define CAR_WHEELS\n':'')+names+shader.fragmentShader
        .replace('#include <lights_phong_pars_fragment>','#include <lights_phong_pars_fragment>\n'+formula)
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          float typeId=floor(vMode.x+.5);
          float whole=1.-step(.38,vTorn); // un faro schiacciato non si accende più
          float blink=step(1.5,vMode.w)*whole,lampOn=(vMode.w-2.*step(1.5,vMode.w))*whole;
          float scrape=0.;
          if(vTorn>.05){
            // graffi lunghi e sottili a chiazze, più fitti dove la lamiera ha ceduto
            vec2 c=vec2(vSurface.z+vSurface.x,vSurface.y+.12*vSurface.x);
            float patchy=grit(c*vec2(2.3,5.)+7.),fine=grit(c*vec2(3.1,74.))*.6+grit(c*vec2(9.,151.))*.4;
            scrape=smoothstep(.73,.86,fine+(patchy-.5)*.55+(vTorn-.5)*.24);
          }
          if(typeId==CAR_PAINT)diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.25*vTorn),vec3(.2,.195,.19),scrape*.75);
          if(typeId==CAR_PLATE)diffuseColor.rgb=texture2D(registrationMap,vDetail).rgb;
          if(typeId==CAR_TYRE)diffuseColor.rgb=texture2D(rubberMap,vDetail).rgb;
          if(typeId==CAR_MESH)diffuseColor.rgb=texture2D(grilleMap,vDetail).rgb;
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          // Pieghe della lamiera: la normale segue le facce deformate
          if(vTorn>.03){
            vec3 fold=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
            if(dot(fold,normal)<0.)fold=-fold;
            vec3 c=vSurface*vec3(17.,21.,19.);
            vec3 dent=vec3(sin(c.y+2.*sin(c.z)),sin(c.z+1.7*sin(c.x)),sin(c.x+1.9*sin(c.y)));
            normal=normalize(mix(normal,fold,min(.7,vTorn*1.4))+dent*.24*min(1.,vTorn*1.6));
          }
        `)
        .replace('#include <lights_phong_fragment>',`
          #include <lights_phong_fragment>
          float gloss=typeId==CAR_METAL?.21:typeId==CAR_PAINT?.075:
            typeId==CAR_MIRROR?.16:typeId==CAR_BLACK||typeId==CAR_LENS?.065:.006;
          material.specularColor=vec3(gloss);
          material.specularShininess=typeId==CAR_PAINT?178.:typeId==CAR_METAL?69.:gloss>.02?120.:14.;
        `)
        .replace('#include <envmap_fragment>',glazed?`
          float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
          vec3 env=reflectedStreet(normal,-.35);
          float rear=step(CAR_PRIVACY-.25,typeId);
          float viewFactor=.25+grazing*.61;
          outgoingLight=vec3(.007,.017,.024)+env*vec3(.83,.934,1.)*viewFactor
            +reflectedLight.directSpecular*.7;
          diffuseColor.a=clamp(.457+.226*rear+.385*grazing+.12*smoothstep(.72,1.,vDetail.y),.0,.982);
          if(vShock>.02){ // vetro incrinato: raggi e cerchi attorno al punto d'urto
            vec2 w=vSurface.xy*vec2(1.,1.3)+vec2(abs(vSurface.x)>.6?vSurface.z:0.,0.);
            vec2 e=w-vec2(.22,1.52);float d=length(e),t=atan(e.y,e.x);
            float jag=.22*sin(d*19.)+.12*sin(d*47.+t*3.);
            float ray=abs(fract((t+jag*.25)*2.55)-.5)*d/2.55*2.;
            float ring=abs(fract(d*6.5+.09*sin(t*8.))-.5)/6.5;
            float px=max(fwidth(w.x),fwidth(w.y))*.55+.0008;
            float crack=max(1.-smoothstep(px,px*2.2,ray),.6*(1.-smoothstep(px*.6,px*1.6,ring))*step(.35,speckle(floor(vec2(t*2.55+jag*.6,d*6.5)))));
            crack*=smoothstep(0.,.25,vShock*1.1-d*.95);
            float frost=vShock*(1.-smoothstep(.0,.2,d))*.3;
            outgoingLight=mix(outgoingLight,vec3(.78,.84,.86),clamp(crack*.6+frost,0.,.8));
            diffuseColor.a=max(diffuseColor.a,clamp(crack*.85+frost,0.,.95));
          }
        `:`
          float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          if(typeId==CAR_PAINT){
            // Metalizzato e trasparente. Il cielo illumina le superfici rivolte
            // verso l'alto, mentre la parte inferiore della portiera riflette la strada.
            // Sotto il trasparente la vernice è opaca: solo una parte del colore è metallica
            // e riflette la strada sfocata. Il trasparente riflette poco di fronte, molto di taglio.
            float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float coatF=.045+.955*pow(1.-facing,5.);
            vec3 env=reflectedStreet(normal,.2),soft=reflectedStreet(normal,3.6);
            vec3 base=diffuseColor.rgb;
            float face=clamp((vec4(normal,0.)*viewMatrix).y*.55+.54,.05,1.);
            float low=smoothstep(.12,.7,vSurface.y),pearl=smoothstep(.5,.996,face);
            float flake=.42*(1.-.75*smoothstep(.45,.8,min(base.r,min(base.g,base.b))));
            // polvere di strada: più chiara e opaca in basso, a chiazze
            float dust=(1.-smoothstep(.2,.62,vSurface.y))*(.35+.65*grit(vSurface.zy*vec2(3.,7.)))*.34;
            outgoingLight=(outgoingLight-reflectedLight.directSpecular)*(.8-.3*flake)+base*soft*(.1+flake*(.7+.5*facing));
            outgoingLight*=.62+.38*low;
            outgoingLight=mix(outgoingLight,vec3(.44,.4,.34)*(.35+.65*face),dust);
            outgoingLight+=env*coatF*(1.-.8*dust)*(1.-.6*vTorn)+reflectedLight.directSpecular*(1.-dust*2.);
            // Punti metallici rari nella vernice visibili solo a distanza ravvicinata.
            float nearPaint=1.-smoothstep(.72,2.95,length(vViewPosition));
            if(nearPaint>0.){
              vec3 grain=fract(floor(vSurface*683.)*vec3(.1071,.1099,.11369));
              grain+=dot(grain,grain.zyx+31.37);
              float speck=fract((grain.x+grain.y)*grain.z);
              outgoingLight+=oGiorno*nearPaint*(.8*pearl+.2)*(speck*speck*speck-.23)*.034;
            }
          }else if(typeId==CAR_METAL){
            vec3 env=reflectedStreet(normal,1.3);
            env=mix(env,vec3(dot(env,vec3(.3,.59,.11))),.55); // l'alluminio è neutro, non prende il giallo della strada
            outgoingLight=outgoingLight*vec3(.3,.31,.33)+env*(.12+.42*diffuseColor.rgb+.19*grazing);
          }else if(typeId==CAR_BLACK||typeId==CAR_LENS||typeId==CAR_MIRROR){
            vec3 env=reflectedStreet(normal,-.15);
            float strength=typeId==CAR_MIRROR?.83:typeId==CAR_BLACK?.073:.18;
            outgoingLight=mix(outgoingLight,env,min(.94,strength+.46*grazing));
          }else if(typeId==CAR_TAIL){
            vec3 env=reflectedStreet(normal,.05);
            outgoingLight=outgoingLight*vec3(.78,.32,.32)+env*vec3(.163,.035,.04);
            outgoingLight+=vec3(.076,.0008,.0012)*(1.+2.*vMode.y+lampOn);
            outgoingLight=mix(outgoingLight,vec3(1.,.36,.02),.8*blink);
          }else if(typeId==CAR_STOP || typeId==CAR_THIRD){
            float lit=typeId==CAR_THIRD?.04:(.21+.49*lampOn)*(.3+.7*whole);
            float core=1.-smoothstep(.05,.46,abs(vDetail.y-.5));
            outgoingLight=vec3(.91,.006,.008)*lit*max(oGiorno,.35+.65*lampOn)+
              vec3(1.7,.065+.067*core,.024)*vMode.y*whole+reflectedLight.directSpecular;
          }else if(typeId==CAR_REVERSE){
            outgoingLight=outgoingLight*.34+vec3(.021,.031,.048)*oGiorno+vec3(1.,.982,.886)*vMode.z;
          }else if(typeId==CAR_DAYLIGHT){
            outgoingLight=mix(outgoingLight*.35,vec3(.46,.61,.85)*max(oGiorno,lampOn)+vec3(.59,.62,.55)*lampOn+outgoingLight*.22,whole);
            outgoingLight=mix(outgoingLight,vec3(1.,.42,.03),.92*blink);
          }else if(typeId==CAR_DRIVER || typeId==CAR_HANDS){
            outgoingLight*=.75;
          }else if(typeId==CAR_PLATE){
            outgoingLight+=diffuseColor.rgb*.14*oGiorno;
          }
          #ifdef CAR_WHEELS
            // Parafango sopra la ruota e zona piatta in ombra vicino all'asfalto.
            float archOcclusion=1.-.49*smoothstep(.046,.318,vSurface.y);
            float floorOcclusion=.36+.64*smoothstep(-.348,-.1,vSurface.y);
            outgoingLight*=archOcclusion*floorOcclusion;
          #endif
        `);
    };
    return m;
  }
  const opaque=material(),alloy=material(false,false,true),glass=material(true),farGlass=material(true,true);
  const cast=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  cast.customProgramCacheKey=()=>'ombra-ammaccata';
  cast.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 carState;\n'+crumple+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfloat t0,t1;transformed=crush(transformed,carState.z,t0,t1);');
  };
  // Solo i primi indici del modello definiscono la sagoma che proietta l'ombra.
  function shadowPass(mesh){
    const g=mesh.geometry;
    mesh.onBeforeShadow=()=>g.setDrawRange(0,g.userData.shadowEnd);
    mesh.onAfterShadow=()=>g.setDrawRange(0,Infinity);
  }

  // Due cubemap del quartiere, condivise da tutta la flotta. Escludiamo le
  // auto stesse, le persone e i singoli fili d'erba. In movimento si ridisegna
  // una faccia per fotogramma, poi si sfumano i due panorami.
  const buildings=scene.children.filter(m=>m.isMesh&&m.geometry.attributes.position.count>=24);
  let reflections;
  function init(renderer,sky,sun){
    const street=new THREE.Scene();
    street.fog=scene.fog;
    for(const mesh of buildings){
      const o=mesh.clone();
      o.receiveShadow=o.castShadow=false;street.add(o);
    }
    const skyCopy=sky.clone(),light=new THREE.DirectionalLight('#ffd9a0',3.3),dome=new THREE.HemisphereLight('#b9d2f2','#a08a6c',1.32);ORA.specchio=[light,dome];
    light.position.copy(sun);
    street.add(skyCopy,light,light.target,dome);
    // Volumi economici per includere nel riflesso anche il verde dietro l'auto.
    const treeGeo=new THREE.IcosahedronGeometry(1,1);
    const treeBatch=new THREE.InstancedMesh(treeGeo,new THREE.MeshLambertMaterial({color:'#437032'}),treeSites.length*3);
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.11,.25,3.8,6),
      new THREE.MeshLambertMaterial({color:'#5c4835'}),treeSites.length);
    const tr=new THREE.Object3D();
    // Nel riflesso entrano solo gli alberi vicini, riscelti a ogni nuovo panorama
    const plant=(x,z)=>{let i=0;for(const t of treeSites){
      if((t.x-x)**2+(t.z-z)**2>110**2)continue;
      const r=t.scale;
      tr.position.set(t.x,1.9*r*t.height,t.z);
      tr.scale.set(t.width,t.height,t.depth).multiplyScalar(r);
      tr.rotation.set(0,t.angle,0);tr.updateMatrix();
      trunks.setMatrixAt(i,tr.matrix);trunks.setColorAt(i,t.wood);
      for(let k=-1;k<=1;k++){
        tr.position.set(t.x+r*k*.89, r*(4.68-.79*Math.abs(k))*t.height,t.z+.53*k*r);
        tr.scale.set(1.59*t.width,1.87*t.height,1.62*t.depth).multiplyScalar(r);
        tr.rotation.set(0,t.angle,.12*k);tr.updateMatrix();
        treeBatch.setMatrixAt(i*3+k+1,tr.matrix);treeBatch.setColorAt(i*3+k+1,t.leaf);
      }
      i++;
    }
    trunks.count=i;treeBatch.count=i*3;
    for(const m of [trunks,treeBatch]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}};
    trunks.frustumCulled=treeBatch.frustumCulled=false;
    street.add(trunks,treeBatch);
    const make=()=>new THREE.WebGLCubeRenderTarget(small?128:256,
      {generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
    let a=make(),b=make(),face=-1,ready=false,odd=false,blending=false,cloudTime=0;
    const lens=new THREE.CubeCamera(.32,small?260:650,a);
    const origin=uniforms.originA.value,next=uniforms.originB.value;
    const strength=uniforms.transition;
    // Un cambio di quartiere o di auto richiede subito un riflesso corretto.
    function reset(x,z){
      origin.set(x,1.31,z);next.copy(origin);plant(x,z);
      lens.position.copy(origin);skyCopy.position.copy(origin);
      lens.renderTarget=a;lens.update(renderer,street);
      uniforms.streetA.value=uniforms.streetB.value=a.texture;
      ready=true;face=-1;blending=false;strength.value=0;
      cloudTime=sky.material.uniforms.time.value;
    }
    reflections=(x,z,dt,nearby)=>{
      const time=sky.material.uniforms.time.value;
      const newSky=nearby&&time-cloudTime>(small?6:3);
      const distance2=(x-origin.x)**2+(z-origin.z)**2;
      if(!ready||distance2>39**2){reset(x,z);return}
      if(blending){
        strength.value=Math.min(1,strength.value+dt*4);
        if(strength.value>=1){
          const old=a;a=b;b=old;
          origin.copy(next);uniforms.streetA.value=uniforms.streetB.value=a.texture;
          blending=false;strength.value=0;
        }
      }else if(face>=0||newSky||distance2>(small?9:5)**2){
        if(face<0){
          next.set(x,1.31,z);plant(x,z);lens.position.copy(next);skyCopy.position.copy(next);
          lens.updateMatrixWorld();face=0;cloudTime=time;
        }
        // Su telefono una faccia ogni due fotogrammi, alternata al caricamento delle zone
        if(small&&(odd=!odd))return;
        const target=renderer.getRenderTarget();
        // Genera le versioni sfocate una volta sola a panorama completo.
        b.texture.generateMipmaps=face===5;
        renderer.setRenderTarget(b,face);
        renderer.render(street,lens.children[face]);
        renderer.setRenderTarget(target);
        if(++face===6){
          uniforms.streetB.value=b.texture;face=-1;blending=true;
        }
      }
    };
  }

  // Solo lo strato superiore di asfalto, parcheggio o prato regola l'altezza:
  // una striscia di vernice non deve sollevare una ruota di tre centimetri.
  const ground=new Map(),cell=8;
  function indexSurface(surface){
    const p=surface.geometry.attributes.position;
    for(let i=0;i<p.count;i+=3){
      const y=p.getY(i);
      if(y<=.001||y>.13||Math.abs(y-.1)<.00001||p.getY(i+1)!==y||p.getY(i+2)!==y)continue;
      const x=p.getX(i),z=p.getZ(i),x1=p.getX(i+1),z1=p.getZ(i+1),x2=p.getX(i+2),z2=p.getZ(i+2);
      const a=x1-x,b=z1-z,c=x2-x,d=z2-z,det=a*d-b*c;
      if(Math.abs(det)<.00001)continue;
      const tri={x,z,y,a:a/det,b:b/det,c:c/det,d:d/det};
      for(let j=Math.floor(Math.min(x,x1,x2)/cell);j<=Math.floor(Math.max(x,x1,x2)/cell);j++){
        for(let k=Math.floor(Math.min(z,z1,z2)/cell);k<=Math.floor(Math.max(z,z1,z2)/cell);k++){
          const key=j*1024+k;
          if(!ground.has(key))ground.set(key,[]);
          ground.get(key).push(tri);
        }
      }
    }
  }
  indexSurface(surfaces.ground);indexSurface(surfaces.lawn);
  function level(x,z){
    const list=ground.get(Math.floor(x/cell)*1024+Math.floor(z/cell));
    let highest=0;
    if(list)for(const t of list){
      if(t.y<=highest)continue;
      const dx=x-t.x,dz=z-t.z,s=t.d*dx-t.c*dz,q=t.a*dz-t.b*dx;
      if(s>=-.00001&&q>=-.00001&&s+q<=1.00001)highest=t.y;
    }
    return SIDEWALK.height(x,z,highest);
  }
  // Ombra morbida sotto il telaio e zone di contatto degli pneumatici.
  const shadeGeometry=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI*.5);
  const shadeMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      varying vec2 side;
      void main(){
        side=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 side;
      void main(){
        vec2 p=abs(side);
        float body=length(max(vec2(0.),p-vec2(.52,.573))*vec2(2.65,2.66));
        float footprint=length((p-vec2(.593,.524))*vec2(5.2,8.35));
        float alpha=min(.92,.711*(1.-smoothstep(.0,1.,body))+.39*(1.-smoothstep(.16,1.,footprint)));
        gl_FragColor=vec4(.003,.004,.006,alpha);
        #include <colorspace_fragment>
      }
    `
  });
  // Alla scheda grafica va solo il tratto cambiato: riscrivere ogni volta tutto l'elenco delle auto,
  // quasi tutte ferme, la costringeva ad aspettare
  function send(attr,n){
    const now=attr.array,end=n*attr.itemSize,old=attr.sent||(attr.sent=new Float32Array(now.length).fill(NaN));
    let a=0,b=end-1;while(a<end&&now[a]===old[a])a++;
    if(a===end)return;
    while(b>a&&now[b]===old[b])b--;
    old.set(now.subarray(a,b+1),a);attr.addUpdateRange(a,b-a+1);attr.needsUpdate=true;
  }
  const capacity=PARKED.length+PIAZZA.cars.length+80;
  function batch(g,m,n,name){
    const o=new THREE.InstancedMesh(g,m,n);
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    o.name=name;o.count=0;o.visible=false;o.frustumCulled=false;scene.add(o);return o;
  }
  const shade=batch(shadeGeometry,shadeMat,capacity,'Ombra auto');
  shade.renderOrder=-2;
  const pools=[],groups={};
  for(const id in specs){
    groups[id]=[];
    for(let detail=0;detail<=2;detail++){
      const model=CarModels.build(specs[id],detail);
      const state=new THREE.InstancedBufferAttribute(new Float32Array(4*capacity),4);
      state.setUsage(THREE.DynamicDrawUsage);
      const dents=new THREE.InstancedBufferAttribute(new Float32Array(4*capacity),4);
      dents.setUsage(THREE.DynamicDrawUsage);
      const parts=[];
      for(const key of ['body','glass','wheel']){
        const wheels=key==='wheel';
        const m=wheels?alloy:key==='glass'?(detail?glass:farGlass):opaque;
        const data=wheels?new THREE.InstancedBufferAttribute(new Float32Array(4*capacity*4),4):state;
        if(wheels)data.setUsage(THREE.DynamicDrawUsage);
        model[key].setAttribute('carState',data);
        if(!wheels)model[key].setAttribute('dents',dents);
        const mesh=batch(model[key],m,capacity*(wheels?4:1),id+' '+key+' '+detail);
        mesh.castShadow=key!=='glass';mesh.receiveShadow=key!=='glass';
        if(key==='body')mesh.customDepthMaterial=cast;
        if(mesh.castShadow)shadowPass(mesh);
        parts.push(mesh);
      }
      const [body,pane,wheels]=parts;pane.instanceMatrix=body.instanceMatrix; // stesse posizioni, un invio solo
      const item={body,pane,wheels,parts,state,dents,kind:2*['hatch','sedan','van','city','suv'].indexOf(id),hubs:model.hubs,span:CarModels.wheelbase(id),n:0};
      groups[id].push(item);pools.push(item);
    }
  }
  const base=new THREE.Object3D(),local=new THREE.Object3D(),mat=new THREE.Matrix4();
  const bounds=new THREE.Sphere(new THREE.Vector3(),5);
  const frustum=new THREE.Frustum(),pv=new THREE.Matrix4();
  const paint=new THREE.Color(),contact=new Float32Array(4);
  function update(cam,dt=1/30){
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(const pool of pools)pool.n=0;
    let shadows=0,nearest=null,closest=Infinity;
    for(const v of fleet){
      const driven=D===v,rolling=driven||!!v.agent||!!v.waiting;
      const dist=(cam.position.x-v.x)**2+(cam.position.z-v.z)**2;
      if(dist>302**2)continue;
      bounds.center.set(v.x,1,v.z);
      if(!driven&&!frustum.intersectsSphere(bounds))continue;
      if(driven||dist<closest){nearest=v;closest=driven?-1:dist}
      const high=small?8.5:11.5,mid=small?27:38;
      // Un margine evita salti ripetuti tra due livelli di dettaglio.
      const detail=driven||dist<(high+(v.detail===2?2:0))**2?2:
        dist<(mid+(v.detail>0?4:0))**2?1:0;
      v.detail=detail;
      const p=groups[v.id][detail],k=p.n++,s=specs[v.id],hurt=v.dents;
      // Quattro appoggi indipendenti tengono le ruote sul terreno anche
      // quando il furgone sale a metà sul marciapiede.
      const groundY=level(v.x,v.z);
      if(detail){
        const c=Math.cos(v.h),sn=Math.sin(v.h);
        for(let j=0;j<4;j++){
          const hub=p.hubs[j];
          const hx=v.x+c*hub.x+sn*hub.z,hz=v.z-sn*hub.x+c*hub.z;
          contact[j]=level(hx,hz);
          if(driven||v.agent)contact[j]+=impact.lift(hx,hz);
        }
      }else contact.fill(groundY);
      const y=(contact[0]+contact[1]+contact[2]+contact[3])*.25;
      const slope=(contact[0]+contact[1]-contact[2]-contact[3])/(2*p.span);
      const bank=(contact[1]+contact[3]-contact[0]-contact[2])/(4*p.hubs[1].x);
      base.position.set(v.x,y,v.z);base.rotation.set(0,v.h,0);base.updateMatrix();
      local.position.set(0,0,0);local.scale.setScalar(1);
      local.rotation.set(v.pitch+slope+(hurt?.022*(hurt[0]-hurt[1]):0),0,v.roll+bank+(hurt?.02*(hurt[3]-hurt[2]):0),'XYZ');local.updateMatrix();
      mat.multiplyMatrices(base.matrix,local.matrix);
      p.body.setMatrixAt(k,mat);
      p.body.setColorAt(k,paint.set(v.color));
      p.state.setXYZW(k,sosta.lit(v)?2:v.braking?1:0,driven&&v.speed<-.1?1:0,v.number,rolling?2+v.turn:0);
      if(hurt)p.dents.setXYZW(k,p.kind+Math.min(.999,hurt[0]),hurt[1],hurt[2],hurt[3]);else p.dents.setXYZW(k,p.kind,0,0,0);
      const wheelState=p.wheels.geometry.attributes.carState;
      for(let j=0;j<4;j++){
        const hub=p.hubs[j],mirror=hub.x<0,sign=mirror?-1:1;
        // La ruota interna percorre meno strada e sterza di più in curva.
        const toe=hub.front&&hurt&&mirror===!!(v.number%2)?sign*.2*Math.max(0,hurt[0]-.4):0; // ruota storta
        const turn=toe+(hub.front?Math.atan2(Math.sin(v.turn),Math.cos(v.turn)-Math.sin(v.turn)*hub.x/p.span):0);
        const spin=sign*(v.spin-v.differential*hub.x);
        local.position.set(hub.x,hub.y+contact[j]-y,hub.z);
        local.rotation.set(spin,(mirror?Math.PI:0)+turn,0,'YXZ');
        local.updateMatrix();mat.multiplyMatrices(base.matrix,local.matrix);
        p.wheels.setMatrixAt(4*k+j,mat);
        wheelState.setXYZW(4*k+j,Math.cos(spin),Math.sin(spin),sign,0);
      }
      if(detail){
        local.rotation.set(0,0,0);
        local.position.set(0,groundY-y+.009,0);
        local.scale.set(s.width*1.436,1,s.length*1.19);local.updateMatrix();
        mat.multiplyMatrices(base.matrix,local.matrix);
        shade.setMatrixAt(shadows++,mat);
      }
    }
    for(const p of pools){
      for(const m of p.parts){m.count=m===p.wheels?4*p.n:p.n;m.visible=p.n>0}
      if(!p.n)continue;
      send(p.body.instanceMatrix,p.n);send(p.body.instanceColor,p.n);send(p.state,p.n);send(p.dents,p.n);
      send(p.wheels.instanceMatrix,4*p.n);send(p.wheels.geometry.attributes.carState,4*p.n);
    }
    shade.visible=shadows>0;shade.count=shadows;
    if(shadows)send(shade.instanceMatrix,shadows);
    if(nearest&&reflections&&pool.mirror){
      // Quando si gira la visuale la sonda non deve saltare da un isolato
      // all'altro solo perché è comparsa un'auto lontana.
      const k=closest>12*12?12/Math.sqrt(closest):1;
      const x=cam.position.x+(nearest.x-cam.position.x)*k;
      const z=cam.position.z+(nearest.z-cam.position.z)*k;
      reflections(x,z,dt,closest<24*24);
    }
  }
  const pool={init,update,level,mirror:true,hubs:id=>groups[id][2].hubs};
  return pool;
}
