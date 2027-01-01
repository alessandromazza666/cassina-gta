// Vegetazione di Cassina. Le forme sono costruite una volta, in metri.
// I programmi grafici condividono l'orologio del cielo, anche a moto ridotto.
function makeVegetation(scene,sites,surfaces,time,sun){
  const PI=Math.PI,TAU=2*PI,V=THREE.Vector3;
  const random=seed=>()=>((seed=seed*16807%2147483647)/2147483647);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const light=ORA.u.oSole.value; // si muove con l'ora

  // Trame periodiche. Le ottave fini creano fili tagliati e crepe nella corteccia.
  function textures(){
    const n=512,rand=random(4286),grid=Float32Array.from({length:n*n},rand);
    const grass=new Uint8ClampedArray(n*n*4),bark=new Uint8ClampedArray(n*n*4);
    function noise(x,y,w,h=w){
      const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
      const i=a&(w-1),j=(a+1)&(w-1),r=(b&(h-1))*n,s=((b+1)&(h-1))*n;
      const f=u*u*(3-2*u);
      return mix(mix(grid[r+i],grid[r+j],f),mix(grid[s+i],grid[s+j],f),v*v*(3-2*v));
    }
    for(let i=0;i<n*n;i++){
      const u=(i%n)/n,v=Math.floor(i/n)/n;
      const large=noise(8*u,8*v,8)-.5,patch=noise(32*u,32*v,32)-.5;
      const fibre=noise(256*u+6*patch,128*v,256,128)-.5;
      const dry=clamp(1.7*large+.72*patch+.14);
      const tone=48*large+40*patch+76*fibre+58*(rand()-.5);
      grass.set([86+tone+34*dry,126+tone+10*dry,59+.61*tone+7*dry,120+101*large+65*patch],4*i);

      const warp=u+.039*large+.012*patch+.004*fibre;
      const furrow=noise(warp*64,v*8,64,8);
      const scale=noise(128*warp,32*v,128,32);
      const split=clamp((.25-Math.abs(furrow-.46)) * 5.4 - .79*scale);
      const value=49*scale+24*patch+25*fibre+32*rand()-69*split+17*large;
      const moss=clamp(large*2.4+patch*.65-.36);
      bark.set([66+value-12*moss,52+value+10*moss,41+.93*value-9*moss,255],4*i);
    }
    // Fili di pochi centimetri sulla trama del suolo, visibili anche quando
    // si guarda il prato dall'alto. L'alfa conserva il tono della zolla.
    for(let i=0;i<32000;i++){
      const x=rand()*n,y=rand()*n;
      const a=rand()*TAU+2.7*noise(x/32,y/32,16);
      const c=Math.cos(a),s=Math.sin(a),curve=rand()*6-3;
      const len=4+Math.floor(rand()*16),dry=rand()<.064;
      const base=rand()*37-58;
      for(let j=0;j<len;j++){
        const f=j/len,bend=curve*f*f;
        const u=Math.floor(x+c*j-s*bend)&(n-1),v=Math.floor(y+s*j+c*bend)&(n-1);
        const index=(v*n+u)*4,shade=base+76*f;
        grass[index]+=shade+(dry?46:-4);
        grass[index+1]+=shade+(dry?13:0);
        grass[index+2]+=shade*.55+(dry?6:-4);
      }
    }
    function map(bytes){
      const t=new THREE.DataTexture(new Uint8Array(bytes.buffer),n,n);
      t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
      t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;
      return t;
    }
    return {grass:map(grass),bark:map(bark)};
  }
  const maps=textures();

  // Le raffiche viaggiano nella stessa direzione dei cumuli, verso est/nord-est.
  const wind=`
    uniform float airTime,oVento;
    const vec2 east=vec2(.9424,-.3344);
    const vec2 across=vec2(.3344,.9424);
    vec2 breeze(vec2 p){
      float a=dot(p,east),b=dot(p,across);
      float front=sin(.37*a-1.66*airTime+.89*sin(.26*b+.66*airTime));
      float gust=smoothstep(-.4,1.,front+.37*sin(.53*b+.81*a-3.1*airTime));
      float eddy=sin(.82*b+.24*a-2.27*airTime);
      return oVento*(east*(.21+.85*gust+.16*eddy)+across*(.16*eddy+.12*sin(.7*airTime-.15*a)));
    }
  `;
  function animate(material,key,edit){
    material.customProgramCacheKey=()=>key;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{airTime:time},ORA.u);
      shader.vertexShader=wind+shader.vertexShader;
      edit(shader);
    };
    return material;
  }
  const field=surfaces.lawn.material;
  field.map=maps.grass;
  animate(field,'prato',shader=>{
    Object.assign(shader.uniforms,FOTO.uniforms);
    shader.vertexShader='varying vec2 pianta;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npianta=position.xz;').replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv=position.xz+position.y*vec2(.31,1.05); // segue il pendio
    `);
    shader.fragmentShader='varying vec2 pianta;\n'+FOTO.glsl+wind+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vMapUv;
      vec3 fine=texture2D(map,p*.46).rgb;
      vec3 mediumGrass=texture2D(map,mat2(.8,.6,-.6,.8)*p*.067+vec2(.34,.59)).rgb;
      float large=texture2D(map,p*.009+mediumGrass.gr*.085).a;
      float ripple=dot(breeze(p),east);
      float dist=distance(p,cameraPosition.xz);
      float open=smoothstep(3.,21.,dist);
      diffuseColor.rgb*=mix(fine,mediumGrass,.22+.18*open)*(.32+.07*open+.55*large+.24*ripple);
      diffuseColor.r+=max(0.,large-.57)*.082;
      // da lontano si schiarisce verso il verde del terreno intorno: niente gradino sul bordo del prato
      diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.25,.65,.1))*vec3(1.62,1.72,.72),.6*smoothstep(8.,40.,dist));
      // tinta vera del prato dalla foto aerea, con la trama dell'erba sopra
      vec4 alto=dallAlto(pianta);
      diffuseColor.rgb=mix(diffuseColor.rgb,alto.rgb*clamp(dot(diffuseColor.rgb,vec3(.25,.65,.1))/.13,.6,1.5),alto.a*.85);
    `);
  });

  // Quattro diverse fronde ritagliate. Ogni foglia ha picciolo, nervatura,
  // una metà in ombra e un bordo che raccoglie la luce.
  function sprigs(){
    const rand=random(97531),size=512;
    const map=tex(2*size,2*size,g=>{
      function twig(x,y,X,Y,r){
        g.strokeStyle='#645033';g.lineWidth=r;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
      }
      function leaf(x,y,angle,length,width,k){
        g.save();g.translate(x,y);g.rotate(angle);g.scale(length,width);
        const hue=68+rand()*34,lit=21+rand()*21+k*10;
        const tint=l=>'hsl('+hue+', '+(34+rand()*23)+'%, '+l+'%)';
        const grad=g.createLinearGradient(0,-1,.18,1);
        grad.addColorStop(0,tint(lit+6));grad.addColorStop(.46,tint(lit+2));
        grad.addColorStop(.53,tint(lit-8));grad.addColorStop(1,tint(lit-2));
        g.fillStyle=grad;g.beginPath();g.moveTo(0,0);
        g.bezierCurveTo(.13,-1.05,.52,-1.24,1,-.12);
        g.bezierCurveTo(.72,.19,.53,1.18,.18,.61);
        g.quadraticCurveTo(.03,.46,0,0);g.fill();
        g.strokeStyle='rgba(220,227,126,.38)';g.lineWidth=.032;
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.54,.02,.92,-.10);g.stroke();
        g.strokeStyle='rgba(200,218,122,.24)';g.lineWidth=.016;
        for(const t of [.22,.36,.52,.67]){
          g.beginPath();g.moveTo(t,0);g.lineTo(t+.12,-.63*(1-t));g.stroke();
          g.beginPath();g.moveTo(t,0);g.lineTo(t+.13,.59*(1-t));g.stroke();
        }
        g.restore();
      }
      for(let variant=0;variant<4;variant++){
        g.save();g.translate((variant%2)*size,(variant>>1)*size);
        g.beginPath();g.rect(3,3,size-6,size-6);g.clip();
        const leaves=[],skew=(rand()-.5)*68;
        let x=256,y=500;
        for(let j=0;j<10;j++){
          const t=j/10,X=256+skew*t+17*Math.sin(5*t),Y=439-37*j;
          twig(x,y,X,Y,5.6-4.9*t);x=X;y=Y;
          for(const side of [-1,1]){
            const reach=Math.min((.7+rand()*.47)*Math.sin(.64+t*2.37)*192,side>0?462-X:X-50);
            const fall=Math.min(Y-57,27+rand()*124);
            let a=x,b=y;
            for(let f=1;f<=5;f++){
              const s=f/5,c=x+side*reach*s,d=y-fall*s*s+(rand()-.5)*32;
              twig(a,b,c,d,3.2-2.5*s);a=c;b=d;
              for(const sign of [-1,1]){
                const angle=(side<0?PI:0)+side*(-.55+sign*(.39+rand()*.95));
                const len=24+rand()*31,wide=variant%2 ? .27 : .36;
                leaves.push([a,b,angle,len,len*(wide+rand()*.13),s]);
              }
            }
          }
        }
        leaves.sort((a,b)=>a[5]-b[5]).forEach(q=>leaf(...q));
        g.restore();
      }
    });
    map.anisotropy=2;
    return map;
  }

  // Chioma, corteccia e profondità usano la stessa deformazione. L'origine
  // resta fissa, i rami esterni flettono e le punte delle fronde vibrano.
  const focus=new V();
  function sway(material,foliage){
    return animate(material,foliage?'fronde':'rami',shader=>{
      shader.vertexShader=(foliage?'#define FRONDS\nattribute float flex;\n':'')+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 q=(instanceMatrix*vec4(position,1.)).xyz;
          vec2 force=breeze(mix(instanceMatrix[3].xz,q.xz,.39));
          float bend=max(position.y-.50,0.);
          vec2 shift=force*(.0057*bend*bend+.006*dot(position.xz,position.xz)*min(bend,1.));
          float drop=0.;
          #ifdef FRONDS
            float flutter=sin(dot(q,vec3(3.7,1.45,-1.7))-airTime*7.7);
            float roll=sin(airTime*4.8+q.z*1.83-q.x*1.06);
            shift+=flex*(force*(.11+.045*roll)+across*flutter*.036);
            drop=flex*(.042*flutter+.056*roll-.033*length(force));
            #if defined(LAMBERT) && !defined(FLAT_SHADED)
              // La fronda ruota leggermente mentre si piega, anche nella luce.
              vec3 tilt=vec3(.21*flutter-.13*force.x,.17*roll,.11*roll-.16*force.y);
              vNormal=normalize(vNormal+mat3(viewMatrix)*tilt*flex);
            #endif
          #endif
          vec3 offset=vec3(shift.x,drop,shift.y);
          // La matrice contiene orientamento e scala non uniforme dell'esemplare.
          mat3 axes=mat3(instanceMatrix);
          transformed+=(offset*axes)/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        `);
      if(!foliage||material.isMeshDepthMaterial)return;
      shader.uniforms.leafSun={value:light};
      shader.uniforms.leafFocus={value:focus};
      shader.fragmentShader='uniform float oForza,oGiorno;uniform vec3 leafSun,leafFocus;\n'+shader.fragmentShader
        .replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          diffuseColor.rgb/=max(.36,diffuseColor.a);
          diffuseColor.a=smoothstep(alphaTest,.81,diffuseColor.a);
          // Fra camera e personaggio sfumano solo le foglie che coprono la visuale.
          if(leafFocus.z<0. && vViewPosition.z < .4-leafFocus.z){
            float alongRay=clamp(-vViewPosition.z/leafFocus.z,0.,1.);
            vec3 delta=vViewPosition+alongRay*leafFocus;
            delta.y*=.63;
            float clear=smoothstep(.57,1.34,length(delta));
            diffuseColor.a*=clear*smoothstep(.38,1.18,vViewPosition.z);
            if(diffuseColor.a<.09)discard;
          }
        `)
        .replace('#include <normal_fragment_begin>',`
          #include <normal_fragment_begin>
          normal*=faceDirection;
        `)
        .replace('#include <opaque_fragment>',`
          // Una parte della luce attraversa la foglia in controluce.
          vec3 toSun=mat3(viewMatrix)*leafSun,eye=normalize(vViewPosition);
          float back=max(0.,-dot(eye,toSun));
          outgoingLight+=diffuseColor.rgb*vec3(1.,.87,.32)*(.068*oGiorno+.46*pow(back,4.)*oForza);
          float shine=pow(max(0.,dot(eye,reflect(-toSun,normal))),11.);
          outgoingLight+=oForza*vec3(.035,.038,.019)*shine*min(1.,7.*reflectedLight.directDiffuse.g);
          gl_FragColor=vec4(outgoingLight,diffuseColor.a);
        `);
    });
  }
  const leaves=sprigs();
  const wood=sway(new THREE.MeshPhongMaterial({map:maps.bark,bumpMap:maps.bark,
    bumpScale:.026,specular:0x10100d,shininess:6,vertexColors:true}),false);
  const canopy=sway(new THREE.MeshLambertMaterial({map:leaves,vertexColors:true,
    side:THREE.DoubleSide,alphaTest:.29,alphaToCoverage:true}),true);
  const trunkDepth=sway(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),false);
  const leafDepth=sway(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,
    map:leaves,alphaTest:canopy.alphaTest,side:THREE.DoubleSide}),true);

  function geometry(data){
    const g=new THREE.BufferGeometry();
    for(const [key,n] of Object.entries({position:3,normal:3,uv:2,color:3,flex:1}))
      if(data[key])g.setAttribute(key,new THREE.Float32BufferAttribute(data[key],n));
    // Lo stesso buffer contiene in coda la versione leggera: stessi vertici, meno triangoli
    g.setIndex(data.light?[...data.index,...data.light]:data.index);
    if(data.light)g.full=[0,data.index.length],g.light=[data.index.length,data.light.length];
    return g;
  }
  function tree(model){
    const rand=random(8923+model*7147); // stessa pianta a ogni avvio
    const branch={position:[],normal:[],uv:[],color:[],index:[],light:[]};
    const crown={position:[],normal:[],uv:[],color:[],flex:[],index:[],light:[]};
    const [spread,height,lift,shade]=[
      [1.26,4.79,.94,0xcedcaa],[1.09,5.23,1.02,0xaeceac],
      [.67,6.66,1.16,0xd4e6cc],[1.12,4.72,.96,0xe3e5a8]
    ][model%4];
    const rgb=new THREE.Color(shade);
    const radial=(angle,r,y)=>new V(Math.cos(angle)*r,y,Math.sin(angle)*r);
    const up=new V(0,1,0);

    // Anelli lungo una spezzata irregolare. La sezione si assottiglia
    // verso le punte e si allarga in contrafforti in prossimità delle radici.
    function limb(path,radii,sides){
      let side=new V(1,0,0),length=rand();
      const around=Math.max(.24,Math.round(radii[0]*5.6));
      const base=branch.position.length/3,few=sides>7?7:3,rows=path.map((_,j)=>j).filter(j=>sides>4||j!==1);
      for(let r=1;r<rows.length;r++)for(let i=0;i<few;i++){
        const u=Math.round(i*sides/few),v=Math.round((i+1)*sides/few),a=base+rows[r-1]*(sides+1),b=base+rows[r]*(sides+1);
        branch.light.push(a+u,a+v,b+v,b+v,b+u,a+u);
      }
      path.forEach((p,j)=>{
        const tangent=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(j-1,0)]).normalize();
        side.addScaledVector(tangent,-tangent.dot(side)).normalize();
        const other=new V().crossVectors(tangent,side);
        if(j)length+=path[j-1].distanceTo(p);
        const start=branch.position.length/3,brightness=.62+.38*clamp(p.y*1.2);
        for(let i=0;i<=sides;i++){
          const a=i/sides*TAU;
          const normal=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a));
          const root=.21*Math.cos(5*a)*clamp(1-p.y*1.3);
          const radius=radii[j]*(1+root+.059*Math.sin(3*a+j*.36));
          const point=p.clone().addScaledVector(normal,radius);
          branch.position.push(...point.toArray());branch.normal.push(...normal.toArray());
          branch.uv.push(i/sides*around,length*.73);
          const moss=clamp(.65-p.y+.16*Math.cos(a*4));
          branch.color.push(brightness-.15*moss,brightness+.1*moss,brightness-.1*moss);
          if(i&&j){
            const b=start+i,a=b-sides-1;
            branch.index.push(a-1,a,b,b,b-1,a-1);
          }
        }
      });
    }
    const buds=[];
    function frond(base,angle,tilt,len,width){
      const dir=radial(angle,Math.cos(tilt),Math.sin(tilt));
      const span=radial(angle+PI/2,1,0).applyAxisAngle(dir,(rand()-.5)*2.65);
      const variant=Math.floor(rand()*2)*2+(model%2),u=variant%2,v=variant>>1;
      const brightness=.7+rand()*.65,droop=.12+rand()*.37;
      const normal=new V().crossVectors(dir,span);
      const start=crown.position.length/3;
      for(let j=0;j<=2;j++){
        const t=j/2;
        for(const s of [-1,0,1]){
          const p=base.clone().addScaledVector(dir,len*(t-.055)).addScaledVector(span,width*s);
          p.addScaledVector(normal,(.1+.19*t)*s*s);
          p.y-=droop*t*t+.115*s*s;
          const norm=new V(p.x/spread,p.y-height*.78,p.z/spread).normalize();
          // Occlusione locale precalcolata nei vertici, più scura e fredda
          // all'interno. Tiene conto dei rami vicini anche quando il sole è basso.
          let cover=0;
          for(const bud of buds){
            if(bud.y<p.y-.4)continue;
            const dx=p.x-bud.x,dz=p.z-bud.z;
            cover+=Math.max(0,1-(dx*dx+dz*dz)*.48)*clamp(bud.y-p.y+.55);
          }
          const skyLight=1/(1+.43*cover);
          const k=brightness*(.24+1.02*skyLight)*(.79+.21*t);
          norm.addScaledVector(dir,.52).addScaledVector(up,.17).addScaledVector(span,s*.62).normalize();
          crown.position.push(...p.toArray());crown.normal.push(...norm.toArray());
          crown.uv.push((u+.5+.497*s)*.5,(v+.003+t*.994)*.5);
          crown.color.push(rgb.r*k,rgb.g*k,rgb.b*k*(1.71-.71*skyLight));crown.flex.push(t*t);
        }
      }
      for(const i of [start,start+1,start+3,start+4])crown.index.push(i,i+1,i+3,i+1,i+4,i+3);
      crown.light.push(start,start+2,start+6,start+2,start+8,start+6);
    }
    if(model===8){
      // Cedro: fusto dritto, palchi quasi orizzontali che si accorciano verso la punta
      rgb.setRGB(.42,.4,.62); // verde scuro tendente all'azzurro
      const top=14.5;
      limb([-.1,.5,3,7,11,top].map(y=>new V(0,y,0)),[.55,.42,.36,.25,.12,.02],12);
      for(let i=0;i<78;i++){
        const y=2.3+11.6*i/77,a=i*2.39996+rand()*.4;
        const reach=(.5+4.9*Math.pow(1-(y-2.3)/12.4,.8))*(.8+rand()*.35);
        const base=new V(0,y,0),mid=radial(a,reach*.55,y+.28),end=radial(a+.1,reach,y-.12*reach);
        limb([base,mid,end],[.1,.06,.015],4);
        const steps=Math.max(1,Math.round(reach/1.1));
        for(let k=1;k<=steps;k++){
          const p=k/steps<.55?base.clone().lerp(mid,k/steps/.55):mid.clone().lerp(end,(k/steps-.55)/.45);
          for(const d of [-.95,0,.95])frond(p,a+d+(rand()-.5)*.4,-.06-rand()*.24,.95+rand()*.5,.55+rand()*.2);
        }
      }
      for(let i=0;i<14;i++)frond(new V(0,top-1.6+i*.11,0),i*2.4,.1+i*.07,.75,.4);
      return [geometry(branch),geometry(crown)];
    }
    const lean=radial(rand()*TAU,.18+rand()*.39,0);
    const trunk=[-.1,.11,.44,1.12,1.85,2.38,3.01,3.72,4.51,5.15].map((y,i)=>{
      const p=lean.clone().multiplyScalar(y/5);
      p.y=y<1.85?y:1.85+(y-1.85)*(height-1.85)/3.3;
      return p.add(radial(i*1.58,.025+Math.max(0,y-1.85)*.055,0));
    });
    limb(trunk,[.36,.305,.236,.195,.179,.147,.117,.086,.055,.014],14);
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      limb([trunk[2],radial(a,.265,.133),radial(a+.14,.45+rand()*.37,-.049)],[.092,.106,.019],6);
    }
    for(let i=0;i<12;i++){
      const t=i/11,angle=i*2.39996+rand()*.55;
      const base=trunk[4+Math.floor(i*.41)];
      const reach=spread*(1.09+rand()*.61)*(.9+.28*Math.sin(t*PI)-.23*t*t);
      const tip=base.clone().add(radial(angle,reach,(.86+rand()*.77)*(1-.55*t)*lift));
      const elbow=base.clone().lerp(tip,.46).add(radial(angle+.94,.17,-.14+rand()*.35));
      const collar=base.clone().lerp(elbow,.34).addScaledVector(up,.098);
      limb([base,collar,elbow,tip],[.116-.057*t,.088-.049*t,.06-.03*t,.017],7);
      for(let k=0;k<4;k++){
        const a=angle+(k-1.5)*1.03+rand()*.53;
        const joint=elbow.clone().lerp(tip,.18+.27*k);
        const end=joint.clone().add(radial(a,spread*(.26+rand()*.48),(-.19+rand()*.99)*lift));
        const fork=joint.clone().lerp(end,.55).add(radial(a+.83,.135,.077));
        limb([joint,fork,end],[.036,.022,.006],4);
        buds.push(end);
      }
    }
    for(const end of buds){
      const a=Math.atan2(end.z,end.x);
      for(let f=0;f<6;f++){
        const elevation=-.52+rand()*2.06+(lift-.94)*.62;
        frond(end,a+f*2.39996+.5*rand(),elevation,.73+rand()*.64,(.47+rand()*.31)*Math.sqrt(spread));
      }
    }
    return [geometry(branch),geometry(crown)];
  }

  // Otto sagome condivise, più il cedro. La sfera include la proiezione dell'ombra, così
  // un albero appena fuori campo può ancora fare ombra nel fotogramma.
  const phone=matchMedia('(pointer:coarse)').matches;
  const api={reach:{value:1},farOf:scale=>Math.min(400,(170+130*scale)*(phone?.75:1))};
  const groups=[],view=new THREE.Frustum(),pv=new THREE.Matrix4();
  for(let i=0;i<9;i++){
    const batch=sites.filter(s=>s.model===i);
    if(!batch.length)continue;
    const [branch,crown]=tree(i),o=new THREE.Object3D();
    // Vicino la pianta intera, oltre FULL metri la versione leggera; le ombre usano sempre quella leggera
    const pair=(suffix,range,far)=>{
      const trunks=new THREE.InstancedMesh(branch,wood,batch.length);
      const crowns=new THREE.InstancedMesh(crown,canopy,batch.length);
      crowns.instanceMatrix=trunks.instanceMatrix; // stesse piante, un invio solo
      trunks.name='Tronco'+suffix;crowns.name='Chioma'+suffix;
      trunks.customDepthMaterial=trunkDepth;crowns.customDepthMaterial=leafDepth;
      for(const mesh of [trunks,crowns]){
        const g=mesh.geometry;
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.frustumCulled=false;mesh.visible=false;mesh.casting=0;
        mesh.onBeforeRender=()=>g.setDrawRange(...g[range]);
        mesh.onBeforeShadow=()=>{g.setDrawRange(...g.light);mesh.shown=mesh.count;mesh.count=mesh.casting};
        mesh.onAfterShadow=()=>{mesh.count=mesh.shown};
        scene.add(mesh);
      }
      return {trunks,crowns,far,count:0};
    };
    const sets=[pair('','full',false),pair(' lontano','light',true)];
    const items=batch.map(s=>{
      o.position.set(s.x,0,s.z);o.rotation.y=s.angle;
      o.scale.set(s.width,s.height,s.depth).multiplyScalar(s.scale);o.updateMatrix();
      return {matrix:o.matrix.clone(),bound:new THREE.Sphere(new V(s.x,3.5*s.scale,s.z),12*s.scale),scale:s.scale,
        wood:s.wood,leaf:s.leaf,x:s.x,z:s.z,state:0,
        far:api.farOf(s.scale)}; // le piante piccole spariscono prima nella foschia
    });
    groups.push({items,sets});
  }
  // La sfera che decide se una pianta è in vista comprende l'ombra: si rifà quando il sole si è spostato
  const lastSun=new V();
  function sunMoved(dir){
    if(lastSun.dot(dir)>.9995)return;lastSun.copy(dir);
    const reach=Math.min(9,3.6/dir.y),grow=12+Math.max(0,reach-3.6);
    for(const g of groups)for(const s of g.items){s.bound.center.set(s.x-dir.x*reach*s.scale,3.5*s.scale,s.z-dir.z*reach*s.scale);s.bound.radius=grow*s.scale}
  }
  sunMoved(sun.clone().normalize());
  const FULL=phone?24:45,CAST=125,MANY=phone?12:26,SHADED=phone?45:90;
  // Nei boschi le piante intere e le ombre si fermano più vicino: il numero resta quello di un viale
  let full=FULL,cast=CAST;const seen={x:1e9,z:0};
  function updateTrees(cam){
    cam.updateMatrixWorld();
    view.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const X=cam.position.x,Z=cam.position.z,Y=Math.max(0,cam.position.y-4);let whole=0,shaded=0;
    // Salendo le piante intere lasciano il posto alle chiome leggere di lontano.js, che coprono tutto il comune
    const reach=api.reach.value=Math.max(0,Math.min(1,1-(Y-40)/220));
    // Le undicimila piante si scorrono tutte solo ogni otto metri di strada; in mezzo bastano quelle che possono arrivare in vista
    if(Math.abs(X-seen.x)>8||Math.abs(Z-seen.z)>8){
      seen.x=X;seen.z=Z;
      for(const g of groups)g.near=g.items.filter(s=>{
        if(Math.abs(s.x-X)<s.far+9&&Math.abs(s.z-Z)<s.far+9)return true;
        if(s.state){s.state=0;g.left=true}return false});
    }
    for(const g of groups){
      const {near:items,sets}=g;
      // state: 0 fuori campo, 1 intero, 2 leggero con ombra, 3 leggero oltre il raggio delle ombre
      let changed=!!g.left;g.left=false;
      for(const s of items){
        const c=s.bound.center;let state=0;
        if(Math.abs(s.x-X)<s.far*reach&&Math.abs(s.z-Z)<s.far*reach&&view.intersectsSphere(s.bound)){ // oltre c'è la foschia
          const d=Math.hypot(s.x-X,s.z-Z,Y);
          state=d<full+(s.state===1?2:0)?1:d<cast+(s.state===2?4:0)?2:3;
          if(state===1)whole++;else if(state===2)shaded++;
        }
        if(state!==s.state){changed=true;s.state=state}
      }
      if(!changed)continue;
      for(const {trunks,crowns,far} of sets){
        let count=0,casting=0;
        for(const want of far?[2,3]:[1]){
          for(const s of items)if(s.state===want){
            trunks.setMatrixAt(count,s.matrix);
            trunks.setColorAt(count,s.wood);crowns.setColorAt(count++,s.leaf);
          }
          if(want<3)casting=count;
        }
        if(count){trunks.instanceMatrix.addUpdateRange(0,16*count);trunks.instanceMatrix.needsUpdate=true}
        for(const m of [trunks,crowns]){
          m.visible=count>0;m.count=count;m.casting=casting;m.castShadow=casting>0;
          if(!count)continue;
          m.instanceColor.addUpdateRange(0,3*count);m.instanceColor.needsUpdate=true;
        }
      }
    }
    if(whole>MANY)full=Math.max(14,full-1);else if(whole<MANY*.8)full=Math.min(FULL,full+.5);
    if(shaded>SHADED)cast=Math.max(45,cast-2);else if(shaded<SHADED*.8)cast=Math.min(CAST,cast+1);
  }

  // Erba fine in ciuffi incrociati e incurvati. Il ritaglio comprende piccole
  // spighe e margherite sparse, con la stessa ombra e lo stesso vento del prato.
  function meadow(){
    const rand=random(46573);
    const t=tex(1024,512,g=>{
      const oval=(x,y,w,h,angle,color)=>{
        g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,angle,0,TAU);g.fill();
      };
      for(let k=0;k<8;k++){
        g.save();g.translate((k%4)*256,(k>>2)*256);
        g.beginPath();g.rect(2,2,252,252);g.clip();
        for(let i=0;i<64;i++){
          const x=25+rand()*206,lean=(rand()-.5)*95;
          const h=(46+rand()*123)*(.67+.33*Math.sin(x*PI/256));
          const endX=x+lean,endY=256-h;
          const w=.93+1.95*rand(),l=22+rand()*19;
          const hue=rand()<.053?46:80+rand()*25;
          const color=g.createLinearGradient(x,256,endX,endY);
          color.addColorStop(0,'hsl('+hue+',39%,'+(.71*l)+'%)');
          color.addColorStop(.64,'hsl('+hue+',51%,'+l+'%)');
          color.addColorStop(1,'hsl('+hue+',57%,'+(l+12)+'%)');
          const root=254-17*rand();
          g.fillStyle=color;g.beginPath();g.moveTo(x-w,root);
          g.quadraticCurveTo(x-w,256-h*.69,endX,endY);
          g.quadraticCurveTo(x+w*1.35,256-h*.63,x+w,root);g.fill();
        }
        // Infiorescenze più alte e leggere.
        if(k===4||k===5)for(let f=0;f<3;f++){
          const x=60+55*f,y=36+78*rand(),lean=rand()*65-32;
          g.strokeStyle='#859143';g.lineWidth=1.2;g.beginPath();g.moveTo(x,256);
          g.quadraticCurveTo(x,132,x+lean,y);g.stroke();
          for(let j=0;j<13;j++){
            const s=j%2?1:-1;
            oval(x+lean+s*2.7-lean*j*.014,y+j*2.4,1.8,5.1,s*.57,j%3?'#daca84':'#b0a65e');
          }
        }
        if(k>=6)for(let f=0;f<2;f++){
          const x=60+rand()*136,y=38+rand()*69;
          g.strokeStyle='#657f38';g.lineWidth=1.8;g.beginPath();g.moveTo(x-15,256);
          g.quadraticCurveTo(x-32,143,x,y);g.stroke();
          for(let j=0;j<13;j++){
            const a=j*TAU/13;
            oval(x+Math.cos(a)*7,y+Math.sin(a)*5,6.6,2.1,a,k===6?'#fff9e4':'#fbe172');
          }
          oval(x,y,4.7,3.8,0,'#e9a326');
        }
        g.restore();
      }
    });
    t.anisotropy=2;
    return t;
  }
  const blades=animate(new THREE.MeshLambertMaterial({map:meadow(),vertexColors:true,
    side:THREE.DoubleSide,alphaTest:.21,alphaToCoverage:true}),'fili',shader=>{
    shader.vertexShader=`
      attribute vec4 sprout;
      attribute vec3 growth;
      attribute vec2 slope;
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float sn=sin(sprout.w),cs=cos(sprout.w);
        mat2 spin=mat2(cs,sn,-sn,cs);
        vec2 flow=breeze(sprout.xz);
        float h=uv.y;
        float flick=sin(dot(sprout.xz,vec2(4.5,2.4))+sprout.w+uv.x-6.9*airTime);
        flow+=.18*flick*across+.24*vec2(sn,cs);
        objectNormal.xz=spin*normal.xz-flow*(h*.22)-slope*.52;
        vColor*=mix(vec3(.69,.78,.85),vec3(1.34,1.17,1.05),growth.y);
        vColor*=1.+h*(.22*dot(flow,east)+flick*.071);
        if(uv.x<0.)vMapUv=vec2(-1.);
        else{
          float pick=fract(sprout.w*2.872+normal.x*1.45);
          float slot=pick<.008?6.+floor(pick*250.):pick<.038?4.+floor((pick-.008)*66.):floor(pick*4.);
          vMapUv=(vec2(mod(slot,4.),1.-floor(slot/4.))+.006+.988*uv)*vec2(.25,.5);
        }
      `)
      .replace('#include <begin_vertex>',`
        float dist=distance(cameraPosition.xz,sprout.xz);
        float reach=growth.z;
        float fade=1.-smoothstep(.66*reach,reach,dist);
        if(uv.x<0.)fade*=1.-smoothstep(9.,14.,dist);
        float scale=growth.x*fade;
        vec3 transformed=sprout.xyz;
        // Allinea la base del ciuffo alla pendenza reale della scarpata.
        vec2 foot=spin*position.xz*min(1.,fade*2.);
        transformed.y+=dot(2.*slope,foot);
        transformed.xz+=foot+(flow*(.46*h)-slope*.57)*position.y*scale;
        transformed.y+=position.y*scale*(1.-.115*h*dot(flow,flow))-.012;
      `);
    shader.fragmentShader='uniform float oManto;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 fineGrass=texture2D(map,vMapUv);
        if(vMapUv.x>=0.)diffuseColor*=fineGrass;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.83,.88)*diffuseColor.a,oManto*.75);
      `)
      .replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        diffuseColor.rgb/=max(.35,diffuseColor.a);
        diffuseColor.a=smoothstep(alphaTest,.8,diffuseColor.a);
      `)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
      .replace('#include <opaque_fragment>','gl_FragColor=vec4(outgoingLight,diffuseColor.a);');
  });
  function tuft(){
    const rand=random(7301),data={position:[],normal:[],uv:[],color:[],index:[]};
    for(let i=0;i<2;i++){
      const start=data.position.length/3;
      for(const h of [0,.48,1])for(const s of [-1,1]){
        const bend=.115*h*h;
        data.position.push(i?bend:s*.267,.294*h,i?s*.277:-bend);
        data.normal.push(i?.12:-.1,.98,i?.13:-.09);
        data.color.push(1,1,1);data.uv.push(.5+s*.5,h);
      }
      for(const j of [start,start+2])data.index.push(j,j+1,j+2,j+1,j+3,j+2);
    }
    // I fili più lunghi hanno una sagoma 3D indipendente anche visti dall'alto.
    for(let i=0;i<8;i++){
      const angle=TAU*rand(),x=.24*(rand()-.5),z=.24*(rand()-.5);
      const h=.13+.154*rand(),width=.003+.005*rand(),curve=h*(.17+.67*rand());
      const a=angle+(rand()-.5)*1.69,c=Math.cos(angle),s=Math.sin(angle);
      const tint=new THREE.Color(rand()<.09?'#c3b271':rand()<.52?'#8fbd50':'#65a345');
      const start=data.position.length/3,brightness=.67+.49*rand();
      for(const [t,dx] of [[0,-1],[0,1],[.55,-.56],[.55,.56],[1,0]]){
        data.position.push(x+c*curve*t*t+Math.sin(a)*width*dx,t*h,z+s*curve*t*t-Math.cos(a)*width*dx);
        data.normal.push(-c*.35,.96,-s*.35);data.uv.push(-1-angle,t);
        const lum=brightness*(.13+1.07*t);
        data.color.push(tint.r*lum,tint.g*lum,tint.b*lum);
      }
      data.index.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4);
    }
    return geometry(data);
  }

  // Indicizziamo i triangoli effettivi della città, inclusi marciapiedi,
  // parcheggi e scarpate. La quota si interpola nello stesso punto della mesh.
  // Ogni blocco di mappa (il centro, poi i riquadri che si caricano) ha la sua fonte.
  const cell=8,sources=new Map(),tileKey=(x,z)=>Math.floor(x/cell)*4096+Math.floor(z/cell);
  function indexSurface(tiles,mesh,kind){
    if(!mesh)return;
    const p=mesh.geometry.attributes.position.array,uv=mesh.geometry.attributes.uv.array;
    for(let i=0,n=0;i<p.length;i+=9,n+=6){
      // nel suolo la coordinata u dice il tipo: 1 è terreno, il resto è pavimentato
      const wild=kind==='ground'&&uv[n]>.5&&uv[n]<1.5,hard=kind==='walk'||kind==='ground'&&!wild,bank=kind==='bank';
      const x=p[i],z=p[i+2],x1=p[i+3],z1=p[i+5],x2=p[i+6],z2=p[i+8];
      const det=(x1-x)*(z2-z)-(x2-x)*(z1-z);
      if(Math.abs(det)<.000001)continue;
      const a=(z2-z)/det,b=(x-x2)/det,c=(z-z1)/det,d=(x1-x)/det;
      const y=p[i+1],u=p[i+4]-y,v=p[i+7]-y;
      const surface={x,z,a,b,c,d,y,bank,wild,sx:a*u+c*v,sz:b*u+d*v};
      const minX=Math.floor(Math.min(x,x1,x2)/cell),maxX=Math.floor(Math.max(x,x1,x2)/cell);
      const minZ=Math.floor(Math.min(z,z1,z2)/cell),maxZ=Math.floor(Math.max(z,z1,z2)/cell);
      for(let j=minX;j<=maxX;j++)for(let k=minZ;k<=maxZ;k++){
        const X=(j+.5)*cell,Z=(k+.5)*cell,dx=X-x,dz=Z-z;
        const f=a*dx+b*dz,g=c*dx+d*dz;
        if(f+cell*.5*(Math.abs(a)+Math.abs(b))<0||g+cell*.5*(Math.abs(c)+Math.abs(d))<0||
          f+g-cell*.5*(Math.abs(a+c)+Math.abs(b+d))>1)continue;
        const key=j*4096+k;let tile=tiles.get(key);
        if(!tile)tiles.set(key,tile={grass:[],paving:[]});
        (hard?tile.paving:tile.grass).push(surface);
      }
    }
  }
  function addTurf(name,meshes){
    const tiles=new Map();for(const k of['lawn','bank','ground','walk'])indexSurface(tiles,meshes[k],k);
    sources.set(name,tiles);for(const key of tiles.keys())if(patches.has(key))dropPatch(key);
  }
  function dropTurf(name){sources.delete(name)}
  function tileAt(key){
    const out={grass:[],paving:[]};
    for(const t of sources.values()){const q=t.get(key);if(q){out.grass.push(...q.grass);out.paving.push(...q.paving)}}
    return out;
  }
  const patches=new Map();
  // Piante per quadrati di 24 metri: chi cerca le vicine non le scorre tutte
  const plots=new Map(),plot=(i,j)=>i*4096+j;
  for(const s of sites){const k=plot(Math.floor(s.x/24),Math.floor(s.z/24));plots.has(k)?plots.get(k).push(s):plots.set(k,[s])}
  function around(x,z){const I=Math.floor(x/24),J=Math.floor(z/24),out=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const q=plots.get(plot(I+i,J+j));if(q)out.push(...q)}return out}
  addTurf('centro',surfaces);
  const heightAt=(s,x,z)=>s?s.y+s.sx*(x-s.x)+s.sz*(z-s.z):-1;
  function topAt(x,z,list){
    let top=null;
    for(const s of list){
      const dx=x-s.x,dz=z-s.z,f=s.a*dx+s.b*dz,g=s.c*dx+s.d*dz;
      if(f>=0&&g>=0&&f+g<=1&&heightAt(s,x,z)>heightAt(top,x,z))top=s;
    }
    return top;
  }

  // Piccola ombra di contatto, indipendente dall'ombra direzionale del sole.
  const shade=tex(128,128,g=>{
    const radial=g.createRadialGradient(64,64,5,64,64,64);
    radial.addColorStop(0,'rgba(28,19,10,.89)');
    radial.addColorStop(.24,'rgba(41,32,14,.60)');
    radial.addColorStop(.54,'rgba(45,34,13,.29)');
    radial.addColorStop(1,'rgba(48,41,20,0)');
    g.fillStyle=radial;g.fillRect(0,0,128,128);
  });
  const bases=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-PI/2),
    new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),sites.length);
  const origin=new THREE.Object3D();
  sites.forEach(({x,z,scale,angle},i)=>{
    const {grass,paving}=tileAt(tileKey(x,z));
    const turf=heightAt(topAt(x,z,grass),x,z),street=heightAt(topAt(x,z,paving),x,z);
    origin.position.set(x,Math.max(0,turf,street)+.003,z);origin.rotation.y=angle;
    origin.scale.set(2.5,1,2.1).multiplyScalar(scale*(street>turf ? .72 : 1));
    origin.updateMatrix();bases.setMatrixAt(i,origin.matrix);
  });
  bases.name='Radici';scene.add(bases);

  // Le celle condividono un ciuffo. Solo quelle vicine alla telecamera
  // inviano istanze alla GPU, in ordine di distanza massima decrescente.
  const shape=tuft();
  const compact = matchMedia('(pointer:coarse)').matches||innerWidth<700;
  const samples=cell*cell*(compact?14:23),near=7,range=33;
  function buildPatch(key,X,Z){
    const {grass,paving}=tileAt(key);
    if(!grass.length){patches.set(key,null);return}
    const attempts=grass.some(s=>s.bank)?2*samples:samples;
    const blocks=solids.filter(({bb})=>X+cell/2>bb[0]&&X-cell/2<bb[2]&&Z+cell/2>bb[1]&&Z-cell/2<bb[3]);
    const poles=posts.filter(([x,z])=>Math.abs(X-x)<cell/2+1&&Math.abs(Z-z)<cell/2+1);
    const roots=around(X,Z).filter(({x,z})=>Math.abs(X-x)<cell/2+2&&Math.abs(Z-z)<cell/2+2);
    const rand=random(517169+key*7),origins=[],growth=[],slopes=[];
    const startX=rand(),startZ=rand();
    let low=Infinity,high=-Infinity;
    for(let i=0;i<attempts;i++){
      // Sequenza a bassa discrepanza con un piccolo scarto casuale. Anche
      // riducendo il numero di istanze restano coperte tutte le parti del prato.
      const x=X+cell*((i*.754877666+startX+.026*rand())%1-.5);
      const z=Z+cell*((i*.569840296+startZ+.026*rand())%1-.5);
      const face=topAt(x,z,grass);
      // fuori dai prati curati l'erba è più rada e più bassa
      if(!face||(!face.bank&&i>=samples))continue;
      const y=heightAt(face,x,z);
      if(heightAt(topAt(x,z,paving),x,z)>=y)continue;
      if(!face.bank&&(blocks.some(s=>inPoly(x,z,s.p))||inPoly(x,z,W)||inCanal(x,z)))continue;
      if(!face.bank&&FOTO.bare(x,z))continue;
      if(poles.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r))continue;
      low=Math.min(low,y);high=Math.max(high,y);
      const patch=Math.sin(.69*x+.27*z+Math.sin(.81*z))*Math.sin(.57*z-.22*x);
      if(face.wild&&rand()>.8+.25*patch)continue;
      const dry=.19*patch+.18*Math.sin(.28*x+.13*z);
      origins.push(x,y,z,rand()*TAU);
      // Vicino alle radici il prato è più basso e meno fitto.
      let room=1;
      for(const s of roots){
        const d2=(x-s.x)**2+(z-s.z)**2;
        room=Math.min(room,.22+.62*d2/(s.scale*s.scale));
      }
      const rough=face.wild?.8+.2*patch:1;
      growth.push((.81+.52*rand()+.18*patch)*room*rough,clamp((face.wild?.32:.05)+.76*rand()+dry),0);
      slopes.push(Math.round(63.5*face.sx),Math.round(63.5*face.sz));
    }
    const n=origins.length/4;
    if(!n){patches.set(key,null);return}
    for(let i=0;i<n;i++)growth[3*i+2]=near+range*Math.pow(1-i/n,4);
    const g=new THREE.InstancedBufferGeometry();
    g.setIndex(shape.index);
    for(const [k,v] of Object.entries(shape.attributes))g.setAttribute(k,v);
    g.setAttribute('sprout',new THREE.InstancedBufferAttribute(new Float32Array(origins),4));
    g.setAttribute('growth',new THREE.InstancedBufferAttribute(new Float32Array(growth),3));
    g.setAttribute('slope',new THREE.InstancedBufferAttribute(new Int8Array(slopes),2,true));
    g.boundingSphere=new THREE.Sphere(new V(X,(low+high)*.5,Z),Math.hypot(cell*.72,(high-low)*.5)+1);
    blades.defines||={LUCE_VERTICI:''}; // luce rimbalzata letta per vertice (luce.js)
    const mesh=new THREE.Mesh(g,blades);
    mesh.name='Erba';mesh.receiveShadow=true;mesh.visible=false;
    patches.set(key,{mesh,X,Z,n});scene.add(mesh);
  }
  function dropPatch(key){const p=patches.get(key);patches.delete(key);if(p){const g=p.mesh.geometry;scene.remove(p.mesh);g.index=null;for(const k in shape.attributes)g.deleteAttribute(k);g.dispose()}}
  // I ciuffi nascono poco prima di entrare in vista e spariscono alle spalle
  const reachCells=Math.ceil((near+range+6)/cell),ring=[];
  for(let i=-reachCells;i<=reachCells;i++)for(let j=-reachCells;j<=reachCells;j++){const d=Math.hypot(i,j)*cell;if(d<near+range+10)ring.push([i,j,d])}
  ring.sort((a,b)=>a[2]-b[2]);
  let clean=0;
  function sow(x,z){
    const I=Math.floor(x/cell),J=Math.floor(z/cell);let made=0;
    for(const [i,j,d]of ring){
      const key=(I+i)*4096+J+j;if(patches.has(key))continue;
      buildPatch(key,(I+i+.5)*cell,(J+j+.5)*cell);
      if(patches.get(key)&&++made>=(d<14?8:2))break;
    }
    if(++clean%30)return;
    for(const key of[...patches.keys()]){const k=((key%4096)+4096+2048)%4096-2048,i=(key-k)/4096;if(Math.hypot(i-I,k-J)*cell>near+range+26)dropPatch(key)}
  }

  // Il braccio della telecamera si accorcia davanti al tronco. Usiamo la
  // distanza continua perché una serie di campioni può saltare un fusto sottile.
  function clearance(x,z,dir,length){
    const dx=dir[0],dz=dir[2],d2=dx*dx+dz*dz;
    if(d2<.0001)return length;
    for(const s of around(x,z)){
      const vx=s.x-x,vz=s.z-z;
      if(Math.abs(vx)>length+1||Math.abs(vz)>length+1)continue;
      const t=(vx*dx+vz*dz)/d2;
      if(t<=0)continue;
      const remaining=(.32*s.scale+.34)**2-(vx*dz-vz*dx)**2/d2;
      if(remaining>0)length=Math.min(length,Math.max(.9,t-Math.sqrt(remaining/d2)));
    }
    return length;
  }

  function update(cam,player){
    updateTrees(cam);
    if(player)focus.set(player.x,player.y+1.15,player.z).applyMatrix4(cam.matrixWorldInverse);
    else focus.set(0,0,0);
    if(cam.position.y<30)sow(cam.position.x,cam.position.z);
    for(const patch of patches.values()){
      if(!patch)continue;const {mesh,X,Z,n}=patch;
      const x=Math.max(0,Math.abs(cam.position.x-X)-cell*.5);
      const z=Math.max(0,Math.abs(cam.position.z-Z)-cell*.5);
      const d2=x*x+z*z;
      mesh.visible=cam.position.y<30&&d2<(near+range)**2;
      if(mesh.visible){
        const fraction=1-Math.pow(Math.max(0,(Math.sqrt(d2)-near)/range),.25);
        mesh.geometry.instanceCount=Math.ceil(fraction*n);
        // Oltre i 14 metri restano solo i due ciuffi già visibili da vicino.
        mesh.geometry.setDrawRange(0,d2<14*14?shape.index.count:24);
      }
    }
  }
  // Arrivata la foto di un riquadro, i ciuffi già nati lì si rifanno: niente erba dove c'è cemento
  function regrow(x0,z0,x1,z1){for(const [key,p]of[...patches])if(!p||p.X>x0-cell&&p.X<x1+cell&&p.Z>z0-cell&&p.Z<z1+cell)dropPatch(key)}
  return Object.assign(api,{sun:sunMoved,update,clearance,addTurf,dropTurf,regrow});
}
