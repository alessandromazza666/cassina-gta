// Mappa 3D comune alle pagine energia/ e strati/: sfondo, edifici, telecamera e nomi. Si ridisegna solo quando qualcosa cambia.
import * as THREE from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';
const $=id=>document.getElementById(id),D=ENERGIA;
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};
const on={clear(){},draw(){}}; // cosa fare quando si chiude la scheda e dopo ogni disegno, lo decide la pagina

/* ---- scena ---- */
const box=$('map'),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,5,9000);
let gl;try{gl=new THREE.WebGLRenderer({antialias:true});box.append(gl.domElement)}catch(e){box.innerHTML='<p id="err">Questo browser non riesce a disegnare la mappa 3D. La ricerca per indirizzo funziona lo stesso.</p>'}
scene.background=new THREE.Color('#d5dddb');
scene.add(new THREE.HemisphereLight('#ffffff','#b9c2bd',2.1));const sun=new THREE.DirectionalLight('#fff4e2',1.7);sun.position.set(-500,900,350);scene.add(sun);
// sfondo disegnato: prati, strade, acqua e binari, da nascondere tutti insieme sotto una foto
const drawn=new THREE.Group();scene.add(drawn);
let want=false;const draw=()=>{if(!want&&gl){want=true;requestAnimationFrame(()=>{want=false;ctl.update();gl.render(scene,cam);place();on.draw()})}};
const shapeOf=p=>new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],-q[1])));
function flatMesh(polys,color,y){const g=new THREE.ShapeGeometry(polys.map(shapeOf));g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color}));m.position.y=y;drawn.add(m)}
const land=new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(pairs(D.bound))).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#e6ebe6'}));scene.add(land);flatMesh(D.verde.map(pairs),'#cfdfc6',.3);
function ribbons(list,w,color,y){const v=[],ix=[];for(const p of list)for(let i=1;i<p.length;i++){const [a,b]=[p[i-1],p[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const dx=(b[0]-a[0])/l*w/2,dz=(b[1]-a[1])/l*w/2,n=v.length/3;
  v.push(a[0]-dz-dx*.4,y,a[1]+dx-dz*.4,a[0]+dz-dx*.4,y,a[1]-dx-dz*.4,b[0]-dz+dx*.4,y,b[1]+dx+dz*.4,b[0]+dz+dx*.4,y,b[1]-dx+dz*.4);ix.push(n,n+2,n+1,n+1,n+2,n+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);drawn.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide})))}
[[3,3.5],[2,6.5],[1,8],[0,11]].forEach(([k,w],i)=>ribbons(D.strade.filter(r=>r[0]==k).map(r=>pairs(r[2])),w,'#ffffff',.6+i*.15));
ribbons(D.acqua.map(pairs),11,'#8fbccb',1.3);ribbons(D.binari.map(pairs),3,'#8b9699',1.6);

/* ---- edifici in una mesh sola, colore per vertice ---- */
const pos=[],nor=[],own=[],mid=[];
D.edifici.forEach(([h,f],i)=>{const p=pairs(f),H=h/10||4,cw=p.reduce((s,a,k)=>{const b=p[(k+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)<0?p:[...p].reverse();
  const put=(x,y,z,a,b,c)=>{pos.push(x,y,z);nor.push(a,b,c);own.push(i)};
  cw.forEach((a,k)=>{const b=cw[(k+1)%cw.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
    for(const [q,y] of[[a,0],[b,0],[b,H],[a,0],[b,H],[a,H]])put(q[0],y,q[1],nx,0,nz)});
  const pts=p.map(q=>new THREE.Vector2(q[0],-q[1])),rev=THREE.ShapeUtils.isClockWise(pts);if(rev)pts.reverse();
  for(const t of THREE.ShapeUtils.triangulateShape(pts,[]))for(const k of t)put(pts[k].x,H,-pts[k].y,0,1,0);
  mid.push([p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length,H])});
const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
const tint=new THREE.Float32BufferAttribute(new Float32Array(pos.length),3);geo.setAttribute('color',tint);
const town=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));scene.add(town);
// un colore per edificio: f(i) restituisce [r,g,b]
function tintBy(f){const cols=D.edifici.map((_,i)=>f(i));own.forEach((o,k)=>tint.array.set(cols[o],k*3));tint.needsUpdate=true;draw()}

/* ---- telecamera ---- */
const ctl=new MapControls(cam,box);Object.assign(ctl,{enableDamping:false,minDistance:90,maxDistance:4800,maxPolarAngle:1.25,screenSpacePanning:false,zoomToCursor:true});
const bb=pairs(D.bound).reduce((b,q)=>[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])],[1e9,1e9,-1e9,-1e9]);
ctl.addEventListener('change',()=>{const t=ctl.target,x=Math.min(bb[2],Math.max(bb[0],t.x))-t.x,z=Math.min(bb[3],Math.max(bb[1],t.z))-t.z;if(x||z){t.x+=x;t.z+=z;cam.position.x+=x;cam.position.z+=z}draw()});
const phone=()=>innerWidth<=760;
let shift=1; // il centro si sposta per lasciare posto al pannello: 0 al centro dello schermo, 1 di lato
const view=()=>cam.setViewOffset(innerWidth,innerHeight,phone()?0:-182*shift,phone()?innerHeight*.08*shift:0,innerWidth,innerHeight);
function look(x,z,d){ctl.target.set(x,0,z);cam.position.set(x-d*.12,d*.72,z+d*.68);view();draw()}
const home=()=>look(60,120,phone()?1500:1250);
function size(){if(!gl)return;gl.setPixelRatio(Math.min(devicePixelRatio,2));gl.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;view();cam.updateProjectionMatrix();draw()}
const zoom=k=>{const v=cam.position.clone().sub(ctl.target),l=Math.min(4800,Math.max(90,v.length()*k));cam.position.copy(ctl.target).add(v.setLength(l));draw()};
// volo fino a un'altra posa: centro x,z, distanza d, angoli polar e az, campo visivo fov, shift
let trip=0;
function fly(to,ms){
  const v=new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)),a={x:ctl.target.x,z:ctl.target.z,d:v.radius,polar:v.phi,az:v.theta,fov:cam.fov,shift};
  const turn=Math.atan2(Math.sin(to.az-a.az),Math.cos(to.az-a.az)),mix=(p,q,t)=>p+(q-p)*t,id=++trip;
  const put=t=>{const d=a.d*(to.d/a.d)**t;ctl.target.set(mix(a.x,to.x,t),0,mix(a.z,to.z,t));shift=mix(a.shift,to.shift,t);
    cam.position.setFromSphericalCoords(d,mix(a.polar,to.polar,t),a.az+turn*t).add(ctl.target);cam.fov=mix(a.fov,to.fov,t);view();draw()};
  if(!ms){put(1);return Promise.resolve()}
  ctl.enabled=false;
  return new Promise(done=>{const t0=performance.now(),tick=()=>{if(id!=trip)return done();const t=Math.min(1,(performance.now()-t0)/ms);put(t*t*(3-2*t));if(t<1)requestAnimationFrame(tick);else{ctl.enabled=true;done()}};tick()})}
const frozen=()=>{if(gl){gl.dispose();gl.forceContextLoss()}}; // libera la scheda grafica
$('in').onclick=()=>zoom(.7);$('out').onclick=()=>zoom(1.4);$('home').onclick=()=>{on.clear();home()};
box.addEventListener('keydown',e=>{const s=cam.position.distanceTo(ctl.target)*.08,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(m){for(const v of[ctl.target,cam.position]){v.x+=m[0];v.z+=m[1]}draw();e.preventDefault()}else if(e.key=='+')zoom(.8);else if(e.key=='-')zoom(1.25);else if(e.key=='Escape')on.clear()});

/* ---- nomi: luoghi sempre, vie solo da vicino ---- */
const names=[...D.luoghi.filter(l=>l[0]!="Ponte"&&l[0]!='Sito').map(l=>({t:l[0],x:l[1]/10,z:l[2]/10,c:''})),...(()=>{const best={};for(const [k,n,c] of D.strade){if(!n||k>2)continue;const p=pairs(c);let l=0;p.forEach((q,i)=>i&&(l+=Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])));if(!best[n]||best[n].l<l){const m=p[p.length>>1],a=p[(p.length>>1)-1];best[n]={t:n,l,x:(m[0]+a[0])/2,z:(m[1]+a[1])/2,c:'via'}}}return Object.values(best).sort((a,b)=>b.l-a.l)})()];
const V=new THREE.Vector3();
function place(){const far=cam.position.distanceTo(ctl.target),used=[];for(const n of names){let on=!n.c||far<750;if(on){V.set(n.x,8,n.z).project(cam);const x=(V.x+1)/2*innerWidth,y=(1-V.y)/2*innerHeight,w=n.t.length*3.6+8;on=V.z<1&&x>w&&x<innerWidth-w&&y>10&&y<innerHeight-14&&!used.some(u=>Math.abs(u[0]-x)<u[2]+w&&Math.abs(u[1]-y)<19);
    if(on){used.push([x,y,w]);if(!n.el){n.el=document.createElement('span');n.el.textContent=n.t;n.el.className=n.c;$('names').append(n.el)}n.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}}
  if(n.el)n.el.hidden=!on}}

/* ---- tocco: indice dell'edificio, oppure punto sul terreno ---- */
const ray=new THREE.Raycaster();let down=null;
function onTap(f){box.addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null});
  box.addEventListener('pointerup',e=>{if(!down||!gl||Math.hypot(e.clientX-down[0],e.clientY-down[1])>7)return;down=null;
    ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const h=ray.intersectObjects([town,land])[0];
    f(e,h&&h.object==town?own[h.face.a]:-1,h&&h.point)})}
const start=()=>{size();home()};addEventListener('resize',size);
const esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),num=n=>n.toLocaleString('it-IT'),pct=(a,b)=>Math.round(a/b*100);
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/(\d) ([a-z])\b/g,'$1$2').trim();
function card(html){$('card').innerHTML=html?'<button class="x" type="button" aria-label="Chiudi la scheda">×</button>'+html:'';$('card').style.display=html?'block':'none';document.body.classList.toggle('card',!!html);if(html)$('card').querySelector('.x').onclick=()=>on.clear()}
$('open').onclick=()=>{const u=$('side').classList.toggle('up');$('open').setAttribute('aria-expanded',u)};
export {THREE,$,D,pairs,on,scene,cam,fly,frozen,town,draw,shapeOf,land,drawn,mid,tintBy,look,start,onTap,card,esc,num,pct,norm};
