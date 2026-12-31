// Tutto il comune visto da lontano. I palazzi escono dalle stesse funzioni di riquadri.js, con le stesse facciate
// e gli stessi tetti, senza balconi, cornici e arredi: avvicinandosi il riquadro completo prende il loro posto.
// Si prepara la prima volta che si sale e in strada non si disegna.
const LONTANO=(()=>{
  const root=new THREE.Group();root.visible=false;root.matrixAutoUpdate=false;scene.add(root);
  const keys=TOWN.units.filter(u=>!u.key.startsWith('area')).map(u=>u.key),unitOf=new Map(TOWN.units.map(u=>[u.key,u]));
  const NOSHADOW=/^(ground|bank)$/;
  let at=0,raw={},ready=false,parts=[];
  /* ---- preparazione, a pezzi ---- */
  function prepare(ms){
    const t0=performance.now();
    while(at<keys.length){if(performance.now()-t0>ms)return false;
      const key=keys[at++],b=TOWN.distant(key);for(const k in b)(raw[k]||=[]).push([key,b[k]])}
    if(!ready){ready=true;build()}
    return true;
  }
  function build(){
    for(const k in raw){
      const n=raw[k].reduce((s,[,b])=>s+b.p.length/3,0),g=new THREE.BufferGeometry(),spans=[];
      const pos=new Float32Array(3*n),nor=new Int8Array(3*n),uv=new Float32Array(2*n),col=new Uint8Array(3*n),own=new Uint16Array(n);let o=0;
      for(const [key,b]of raw[k]){const m=b.p.length/3;pos.set(b.p,3*o);for(let i=0;i<3*m;i++){nor[3*o+i]=Math.round(b.n[i]*127);col[3*o+i]=Math.round(Math.min(1,b.c[i])*255)}uv.set(b.u,2*o);if(b.o)own.set(b.o,o);spans.push([key,o,m]);o+=m}
      const att=(name,a,s,norm)=>g.setAttribute(name,new THREE.BufferAttribute(a,s,norm));
      att('position',pos,3);att('normal',nor,3,true);att('uv',uv,2);att('color',col,3,true);att('casa',own,1);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(n),1));
      const m=new THREE.Mesh(g,mats[k]);m.name='Lontano '+k;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=!NOSHADOW.test(k);m.matrixAutoUpdate=false;
      root.add(m);parts.push({m,g,spans,sign:null});
    }
    raw=null;
  }
  // Ogni riquadro si vede una volta sola: completo se è caricato, leggero altrimenti
  function sync(){
    if(!ready)return false;let changed=false;
    const full=key=>!!unitOf.get(key).group;
    for(const q of parts){
      const sign=q.spans.map(s=>full(s[0])?1:0).join('');if(sign===q.sign)continue;q.sign=sign;changed=true;
      const a=q.g.index.array;let n=0;for(const [key,o,m]of q.spans)if(!full(key))for(let i=o;i<o+m;i++)a[n++]=i;
      q.g.setDrawRange(0,n);q.m.visible=n>0;q.g.index.addUpdateRange(0,n);q.g.index.needsUpdate=true;
    }
    return changed;
  }
  /* ---- chiome: una palla schiacciata per pianta, dove non arrivano gli alberi completi ---- */
  {
    const g=new THREE.IcosahedronGeometry(1,0),p=g.attributes.position,q=g.attributes.normal,LEAF=new THREE.Color(.21,.27,.11);
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.86+.2*Math.sin(x*5.1+z*3.7)*Math.cos(y*4.3-x*2.9);p.setXYZ(i,x*2.1*k,4+y*2*k,z*2.1*k);q.setXYZ(i,x,y,z)}
    const m=new THREE.MeshLambertMaterial(),far=new Float32Array(treeSites.length),o=new THREE.Object3D(),c=new THREE.Color();
    m.defines={LUCE_VERTICI:''};
    m.onBeforeCompile=s=>{s.uniforms.vicini=vegetation.reach;
      s.vertexShader='uniform float vicini;attribute float soglia;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 lungi=abs(instanceMatrix[3].xz-cameraPosition.xz);if(max(lungi.x,lungi.y)<soglia*vicini)transformed*=0.;`)};
    const trees=new THREE.InstancedMesh(g,m,treeSites.length);
    treeSites.forEach((s,i)=>{o.position.set(s.x,0,s.z);o.rotation.y=s.angle;o.scale.set(s.width,s.height,s.depth).multiplyScalar(s.scale);o.updateMatrix();
      trees.setMatrixAt(i,o.matrix);trees.setColorAt(i,c.copy(s.leaf).multiply(LEAF));far[i]=vegetation.farOf(s.scale)});
    g.setAttribute('soglia',new THREE.InstancedBufferAttribute(far,1));
    trees.name='Chiome lontane';trees.frustumCulled=false;trees.castShadow=trees.receiveShadow=true;root.add(trees);
  }
  // Oltre i riquadri il terreno continua fino alla foschia
  const plain=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:new THREE.Color(.21,.232,.106)}));
  plain.position.set(1000,-7,500);root.add(plain);
  return{prepare,sync,root,get ready(){return ready},get parts(){return parts}};
})();
