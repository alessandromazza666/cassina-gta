// Vista energia: tutto il comune in poche mesh, ridisegnate solo quando qualcosa cambia.
import * as THREE from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';
const $=id=>document.getElementById(id),D=ENERGIA,CL=['A4','A3','A2','A1','B','C','D','E','F','G'];
const COL=['#0b7a43','#1f9650','#4fae4e','#86c440','#c3d530','#f4dc2c','#f3b229','#ea8427','#dc4f2b','#b3202c'],DARK=i=>i<2||i>7?'#fff':'#1d2a2e';
const NONE='#f3f4f1',FEW='#8d989a',num=n=>n.toLocaleString('it-IT'),pct=(a,b)=>Math.round(a/b*100);
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};

/* ---- scena ---- */
const box=$('map'),scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,5,9000);
let gl;try{gl=new THREE.WebGLRenderer({antialias:true});box.append(gl.domElement)}catch(e){box.innerHTML='<p id="err">Questo browser non riesce a disegnare la mappa 3D. La ricerca per indirizzo funziona lo stesso.</p>'}
scene.background=new THREE.Color('#d5dddb');
scene.add(new THREE.HemisphereLight('#ffffff','#b9c2bd',2.1));const sun=new THREE.DirectionalLight('#fff4e2',1.7);sun.position.set(-500,900,350);scene.add(sun);
let want=false;const draw=()=>{if(!want&&gl){want=true;requestAnimationFrame(()=>{want=false;ctl.update();gl.render(scene,cam);place()})}};
const shapeOf=p=>new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],-q[1])));
function flatMesh(polys,color,y){const g=new THREE.ShapeGeometry(polys.map(shapeOf));g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color}));m.position.y=y;scene.add(m)}
flatMesh([pairs(D.bound)],'#e6ebe6',0);flatMesh(D.verde.map(pairs),'#cfdfc6',.3);
function ribbons(list,w,color,y){const v=[],ix=[];for(const p of list)for(let i=1;i<p.length;i++){const [a,b]=[p[i-1],p[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const dx=(b[0]-a[0])/l*w/2,dz=(b[1]-a[1])/l*w/2,n=v.length/3;
  v.push(a[0]-dz-dx*.4,y,a[1]+dx-dz*.4,a[0]+dz-dx*.4,y,a[1]-dx-dz*.4,b[0]-dz+dx*.4,y,b[1]+dx+dz*.4,b[0]+dz+dx*.4,y,b[1]-dx+dz*.4);ix.push(n,n+2,n+1,n+1,n+2,n+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide})))}
[[3,3.5],[2,6.5],[1,8],[0,11]].forEach(([k,w],i)=>ribbons(D.strade.filter(r=>r[0]==k).map(r=>pairs(r[2])),w,'#ffffff',.6+i*.15));
ribbons(D.acqua.map(pairs),11,'#8fbccb',1.3);ribbons(D.binari.map(pairs),3,'#8b9699',1.6);

/* ---- edifici in una mesh sola, colore per vertice ---- */
const of=new Map(D.gruppi.filter(g=>g.b!=null).map(g=>[g.b,g])),few=new Set(D.pochiEdifici),pos=[],nor=[],own=[],mid=[];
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
/* ---- civici certi con edificio incerto: spilli ---- */
const pins=D.gruppi.filter(g=>g.p),ball=new THREE.InstancedMesh(new THREE.SphereGeometry(6,20,14),new THREE.MeshLambertMaterial(),pins.length),stem=new THREE.InstancedMesh(new THREE.CylinderGeometry(.8,.8,1,8),new THREE.MeshLambertMaterial({color:'#33474c'}),pins.length);
const PIN=26,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1);
pins.forEach((g,i)=>{const x=g.p[0]/10,z=g.p[1]/10;ball.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN,z),Q,one));stem.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN/2,z),Q,new THREE.Vector3(1,PIN,1)))});
ball.frustumCulled=stem.frustumCulled=false;scene.add(ball,stem);

let only=-1,sel=null;const C=new THREE.Color();
function paint(){const cols=D.edifici.map((_,i)=>{const g=of.get(i),dim=only>=0&&(!g||g.m!=only);C.set(g?COL[g.m]:few.has(i)&&only<0?FEW:NONE);if(dim)C.set('#eceeea');if(g&&g==sel)C.multiplyScalar(.86);return[C.r,C.g,C.b]});
  own.forEach((o,k)=>tint.array.set(cols[o],k*3));tint.needsUpdate=true;
  pins.forEach((g,i)=>{C.set(only>=0&&g.m!=only?'#d9dedb':COL[g.m]);if(g==sel)C.multiplyScalar(.86);ball.setColorAt(i,C)});if(ball.instanceColor)ball.instanceColor.needsUpdate=true;draw()}

/* ---- telecamera ---- */
const ctl=new MapControls(cam,box);Object.assign(ctl,{enableDamping:false,minDistance:90,maxDistance:4800,maxPolarAngle:1.25,screenSpacePanning:false,zoomToCursor:true});
const bb=pairs(D.bound).reduce((b,q)=>[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])],[1e9,1e9,-1e9,-1e9]);
ctl.addEventListener('change',()=>{const t=ctl.target,x=Math.min(bb[2],Math.max(bb[0],t.x))-t.x,z=Math.min(bb[3],Math.max(bb[1],t.z))-t.z;if(x||z){t.x+=x;t.z+=z;cam.position.x+=x;cam.position.z+=z}draw()});
const phone=()=>innerWidth<=760;
function look(x,z,d){ctl.target.set(x,0,z);cam.position.set(x-d*.12,d*.72,z+d*.68);const s=phone()?0:182;cam.setViewOffset(innerWidth,innerHeight,-s,phone()?innerHeight*.08:0,innerWidth,innerHeight);draw()}
const home=()=>look(60,120,phone()?1500:1250);
function size(){if(!gl)return;gl.setPixelRatio(Math.min(devicePixelRatio,2));gl.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.setViewOffset(innerWidth,innerHeight,phone()?0:-182,phone()?innerHeight*.08:0,innerWidth,innerHeight);cam.updateProjectionMatrix();draw()}
const zoom=k=>{const v=cam.position.clone().sub(ctl.target),l=Math.min(4800,Math.max(90,v.length()*k));cam.position.copy(ctl.target).add(v.setLength(l));draw()};
$('in').onclick=()=>zoom(.7);$('out').onclick=()=>zoom(1.4);$('home').onclick=()=>{pick(null);home()};
box.addEventListener('keydown',e=>{const s=cam.position.distanceTo(ctl.target)*.08,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(m){for(const v of[ctl.target,cam.position]){v.x+=m[0];v.z+=m[1]}draw();e.preventDefault()}else if(e.key=='+')zoom(.8);else if(e.key=='-')zoom(1.25);else if(e.key=='Escape')pick(null)});

/* ---- nomi: luoghi sempre, vie solo da vicino ---- */
const names=[...D.luoghi.filter(l=>l[0]!="Ponte"&&l[0]!='Sito').map(l=>({t:l[0],x:l[1]/10,z:l[2]/10,c:''})),...(()=>{const best={};for(const [k,n,c] of D.strade){if(!n||k>2)continue;const p=pairs(c);let l=0;p.forEach((q,i)=>i&&(l+=Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])));if(!best[n]||best[n].l<l){const m=p[p.length>>1],a=p[(p.length>>1)-1];best[n]={t:n,l,x:(m[0]+a[0])/2,z:(m[1]+a[1])/2,c:'via'}}}return Object.values(best).sort((a,b)=>b.l-a.l)})()];
const V=new THREE.Vector3();
function place(){const far=cam.position.distanceTo(ctl.target),used=[];for(const n of names){let on=!n.c||far<750;if(on){V.set(n.x,8,n.z).project(cam);const x=(V.x+1)/2*innerWidth,y=(1-V.y)/2*innerHeight,w=n.t.length*3.6+8;on=V.z<1&&x>w&&x<innerWidth-w&&y>10&&y<innerHeight-14&&!used.some(u=>Math.abs(u[0]-x)<u[2]+w&&Math.abs(u[1]-y)<19);
    if(on){used.push([x,y,w]);if(!n.el){n.el=document.createElement('span');n.el.textContent=n.t;n.el.className=n.c;$('names').append(n.el)}n.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}}
  if(n.el)n.el.hidden=!on}}

/* ---- scheda ---- */
const esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),badge=i=>`<b style="background:${COL[i]};color:${DARK(i)}">${CL[i]}</b>`;
function card(html){$('card').innerHTML=html?'<button class="x" type="button" aria-label="Chiudi la scheda">×</button>'+html:'';$('card').style.display=html?'block':'none';document.body.classList.toggle('card',!!html);if(html)$('card').querySelector('.x').onclick=()=>pick(null)}
function pick(g){sel=g;paint();if(!g)return card('');
  const top=g.c?Math.max(...g.c):0;card(`<h2>${esc(g.a)}</h2><div class="big">${badge(g.m)}<span>Classe mediana di <strong>${g.n} attestati</strong>${g.ep!=null?`<br><span class="soft">Consumo mediano stimato ${num(g.ep)} kWh/m² l’anno, da fonti non rinnovabili</span>`:''}</span></div>`+
  (g.c?`<div id="bars">${g.c.map((n,i)=>`<div>${n||''}<i style="height:${n/top*60}px;background:${COL[i]}"></i>${CL[i]}</div>`).join('')}</div><p class="soft">Attestati depositati ${g.y[0]==g.y[1]?'nel '+g.y[0]:`tra il ${g.y[0]} e il ${g.y[1]}`}.${g.c[0]+g.c[1]+g.c[2]+g.c[3]>=3&&g.c[8]+g.c[9]>=3?' Classi molto distanti: possono convivere attestati di prima e dopo i lavori.':''}</p>`:`<p class="soft">Con meno di 5 attestati si mostra solo la classe mediana.</p>`)+
  (g.p?'<p class="soft">Il civico è certo, ma può servire più palazzi: il colore sta sul punto.</p>':''))}
const ray=new THREE.Raycaster();let down=null;
box.addEventListener('pointerdown',e=>{down=e.isPrimary?[e.clientX,e.clientY]:null});
box.addEventListener('pointerup',e=>{if(!down||!gl||Math.hypot(e.clientX-down[0],e.clientY-down[1])>7)return;down=null;
  // gli spilli sono piccoli: vale il più vicino entro 22 pixel dal dito
  let b=22,hit=null;pins.forEach(g=>{V.set(g.p[0]/10,PIN,g.p[1]/10).project(cam);const d=Math.hypot((V.x+1)/2*innerWidth-e.clientX,(1-V.y)/2*innerHeight-e.clientY);if(V.z<1&&d<b){b=d;hit=g}});
  if(hit)return pick(hit);
  ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const h=ray.intersectObject(town)[0];if(!h)return pick(null);
  const i=own[h.face.a],g=of.get(i);if(g)return pick(g);sel=null;paint();
  card(few.has(i)?'<h2>Meno di 3 attestati</h2><p>Qui la classe corrisponderebbe a una o due case precise, quindi non si mostra.</p>':'<h2>Nessun attestato abbinato</h2><p>Per questo edificio non c’è un dato collegabile con certezza. Non è una stima e non vuol dire che consumi poco o tanto.</p>')});

/* ---- pannello ---- */
const tot=D.validi,bad=D.classi[7]+D.classi[8]+D.classi[9],good=D.classi.slice(0,4).reduce((a,b)=>a+b),max=Math.max(...D.classi);
$('lead').innerHTML=`<strong>${pct(bad,tot)} attestati su 100 sono in classe E, F o G.</strong> In classe A sono ${pct(good,tot)} su 100.`;
$('scala').innerHTML=D.classi.map((n,i)=>`<button type="button" aria-pressed="false" aria-label="Classe ${CL[i]}, ${n} attestati">${badge(i)}<i style="width:${n/max*100}%;background:${COL[i]}"></i><em>${n}</em></button>`).join('');
[...$('scala').children].forEach((b,i)=>b.onclick=()=>{only=only==i?-1:i;[...$('scala').children].forEach((o,k)=>o.setAttribute('aria-pressed',k==only));const k=D.gruppi.filter(g=>g.m==i).length;$('msg').textContent=only<0?'':k?`${k} ${k==1?'punto della mappa ha':'punti della mappa hanno'} ${CL[i]} come classe mediana.`:`Nessun punto della mappa ha ${CL[i]} come classe mediana.`;pick(null)});
const out=Object.values(D.fuori).reduce((a,b)=>a+b,0),nb=D.gruppi.length-pins.length;
$('note').innerHTML=[`La Regione pubblica ${num(D.tot)} attestati per Cassina. Tolti quelli rifatti per la stessa unità ne restano ${num(tot)}.`,
 `Sulla mappa ce ne sono ${num(D.mostrati)}: ${nb} edifici e ${pins.length} civici. Altri ${num(D.pochi)} stanno in gruppi sotto i ${D.min} e non mostrano la classe. ${num(out)} non hanno un indirizzo collocabile con certezza, fra cui il nuovo complesso di via Mazzini depositato senza numero civico.`,
 'L’attestato si fa quando si vende, si affitta o si ristruttura. Non è un campione di tutte le case: non si può dire che la stessa quota valga per il comune intero.',
 'Il consumo è calcolato dal tecnico su un uso standard. Non è la bolletta.',
 'Il colore è la classe mediana. Nello stesso palazzo gli appartamenti possono avere classi diverse.',
 'L’abbinamento usa i civici ufficiali, controllati con la strada, la sezione di censimento, le particelle del catasto e la capienza dell’edificio. Qualche errore può restare.',
 'L’archivio regionale precedente non riporta l’indirizzo e qui non c’è.',`Dati elaborati il ${new Date(D.fatto).toLocaleDateString('it-IT')}. Le altezze vengono da un rilievo del 2009; dove mancano, l’edificio è disegnato basso.`].map(t=>`<li>${t}</li>`).join('');
$('vie').innerHTML=D.gruppi.flatMap(g=>keys(g)).map(k=>`<option value="${esc(k[0])}">`).join('');
function keys(g){return g.a.split('; ').flatMap(s=>{const m=s.match(/^(.*?) (\d.*)$/);return m[2].split(', ').map(n=>[m[1]+' '+n,g])})}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/(\d) ([a-z])\b/g,'$1$2').trim();
const book=D.gruppi.flatMap(keys).map(([k,g])=>[norm(k),g]);
$('find').onsubmit=e=>{e.preventDefault();const q=norm($('q').value);if(!q)return;const w=q.split(' '),n=w.find(x=>/^\d/.test(x)),r=book.find(b=>b[0]==q)||n&&book.find(b=>{const t=b[0].split(' ');return t.at(-1)==n&&w.every(x=>t.includes(x)||/^(via|viale|vicolo|piazza)$/.test(x))});
  $('q').blur();if(!r){$('msg').textContent=n?'Nessuna classe da mostrare per questo indirizzo: meno di 3 attestati, oppure civico non collocato.':'Aggiungi il numero civico.';return}
  $('msg').textContent='';only=-1;[...$('scala').children].forEach(o=>o.setAttribute('aria-pressed',false));const g=r[1],[x,z]=g.p?[g.p[0]/10,g.p[1]/10]:mid[g.b];pick(g);look(x,z,330)};
$('open').onclick=()=>{const u=$('side').classList.toggle('up');$('open').setAttribute('aria-expanded',u)};
addEventListener('resize',size);size();home();paint();
