// Aerei veri sopra Cassina, in tempo reale. I dati vengono da adsb.fi attraverso supabase/functions/voli.
// Direzione, altezza nel cielo e grandezza sono quelle vere: un aereo di linea in crociera è di pochi pixel, e a dire
// dove guardare c'è l'etichetta. Fra un dato e l'altro si prosegue con rotta e velocità trasmesse.
// Se la fonte tace, dopo GONE secondi gli aerei spariscono: non se ne inventano.
const VOLI=window.VOLI=(()=>{
  const URL_VOLI=window.VOLI_URL??'https://kljkpoiukbdakbauwxac.supabase.co/functions/v1/voli',EVERY=1e4,GONE=45,FAR=600,MAX=24,LABELS=5,GROUND=130,GEOID=45;
  const M=new Map(),now=()=>performance.now(),deg=Math.PI/180,num=n=>n.toLocaleString('it-IT');
  const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
  let state='attesa',busy=false,next=0,VOLI_LUCE;

  /* ---- nomi ---- */
  const LINEE={ITY:'ITA Airways',RYR:'Ryanair',RUK:'Ryanair UK',EZY:'easyJet',EJU:'easyJet',EZS:'easyJet',WZZ:'Wizz Air',WMT:'Wizz Air',NOS:'Neos',DLA:'Air Dolomiti',DLH:'Lufthansa',AFR:'Air France',BAW:'British Airways',KLM:'KLM',SWR:'Swiss',AUA:'Austrian',VLG:'Vueling',IBE:'Iberia',TAP:'TAP',THY:'Turkish Airlines',ETD:'Etihad',UAE:'Emirates',QTR:'Qatar Airways',SAS:'SAS',AEE:'Aegean',LOT:'LOT',EIN:'Aer Lingus',FIN:'Finnair',BEL:'Brussels Airlines',DAL:'Delta',UAL:'United',AAL:'American Airlines',FDX:'FedEx',UPS:'UPS',BCS:'DHL',DHK:'DHL'};
  const line=a=>/^[A-Z]{3}\d/.test(a.volo)?LINEE[a.volo.slice(0,3)]||'':'';
  const kind=a=>a.tipo?a.tipo.toLowerCase().replace(/(^|[\s(/-])([a-z])/g,(m,p,c)=>p+c.toUpperCase()).replace(/\bA-(\d)/,'A$1').replace(/Neo\b/,'neo'):a.cat==='A7'?'Elicottero':'Tipo non trasmesso';
  const name=a=>a.volo||'Senza nome';
  const WIND=['nord','nord-est','est','sud-est','sud','sud-ovest','ovest','nord-ovest'],toward=(dx,dz)=>WIND[Math.round(Math.atan2(dx,-dz)/deg/45+8)%8];
  // apertura alare e lunghezza in metri: quelle del modello (voli-misure.js), o tipiche della categoria se non si conosce
  const TIPICHE={A1:[11,8],A2:[20,20],A3:[35.8,38],A4:[38,47],A5:[62,65],A7:[11,12]},known=a=>VOLI_MISURE[a.sigla],size=a=>known(a)||TIPICHE[a.cat]||[30,30];

  /* ---- posizione ---- */
  const X=lon=>(lon-9.363051)*78003+4,Z=lat=>(45.5203-lat)*111195;
  function put(a,t){
    const s=(t-a.t)/1000,g=(a.rotta+a.gira*Math.min(s,12)/2)*deg,k=a.nodi*.514444*s,e=Math.exp(-Math.max(0,t-a.got)/1500);
    a.x=a.x0+Math.sin(g)*k+a.ex*e;a.z=a.z0-Math.cos(g)*k+a.ez*e;a.h=g+a.gira*Math.min(s,12)/2*deg;
    a.y=Math.max(60,a.piedi*.3048-(a.gps?GEOID:0)+a.sale*.00508*Math.min(s,20)-GROUND);
  }
  const height=a=>Math.round((a.y+GROUND)/50)*50;
  function read(d){
    const t=now();
    for(const v of d.voli){
      const o=M.get(v.id),a=o||{id:v.id};if(o)put(o,t);const px=a.x,pz=a.z;
      Object.assign(a,v,{x0:X(v.lon),z0:Z(v.lat),t:t-d.eta-v.eta,got:t,ex:0,ez:0});put(a,t);
      // il nuovo dato corregge la posizione senza scatti, se lo scarto è piccolo
      if(o&&Math.hypot(px-a.x,pz-a.z)<1500){a.ex=px-a.x;a.ez=pz-a.z}
      // la scia: dove è stato davvero, un punto per ogni dato ricevuto, fino a venti minuti
      const w=a.scia||=[],l=w.at(-1);if(!l||a.t-l.t>2e3){w.push({x:a.x0,y:a.y,z:a.z0,t:a.t});if(w.length>120)w.shift()}
      M.set(v.id,a)}
  }
  async function ask(){
    busy=true;
    try{const r=await fetch(URL_VOLI,{signal:AbortSignal.timeout?.(12000)});if(!r.ok)throw Error(r.status);read(await r.json());state='ok';next=now()+EVERY}
    catch{state='muta';next=now()+3e4}
    busy=false;
  }
  function refresh(){
    const t=now();if(URL_VOLI&&!busy&&!document.hidden&&t>next)ask();
    for(const [id,a]of M)if(t-a.t>GONE*1000){M.delete(id);drop(a)}else put(a,t);
  }

  /* ---- in cielo ---- */
  // sagome lunghe un metro, muso verso -z come il nord
  function build(parts){
    const p=[],n=[],c=[],q=new THREE.Color();
    for(let [g,col]of parts){g=g.toNonIndexed();g.computeVertexNormals();q.set(col);p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)c.push(q.r,q.g,q.b)}
    const g=new THREE.BufferGeometry();for(const [k,v]of[['position',p],['normal',n],['color',c]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,3));return g;
  }
  const flat=(pts,h)=>new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(q=>new THREE.Vector2(...q))),{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2);
  const W='#f4f5f7',B='#2b4a7a',N='#9aa3b0';
  const mirror=p=>[...p,...p.slice().reverse().map(([x,y])=>[-x,y])];
  const plane=build([
    [new THREE.CylinderGeometry(.052,.052,.7,10).rotateX(Math.PI/2).translate(0,0,-.03),W],
    [new THREE.SphereGeometry(.052,10,6).scale(1,1,2.2).translate(0,0,-.38),W],
    [new THREE.CylinderGeometry(.052,.014,.2,10).rotateX(-Math.PI/2).translate(0,.012,.42),W],
    [flat(mirror([[0,.14],[.05,.13],[.5,-.13],[.5,-.17],[.05,-.03],[0,-.03]]),.012).translate(0,-.03,0),N],
    [flat(mirror([[0,-.37],[.19,-.46],[.19,-.5],[0,-.47]]),.01).translate(0,.03,0),N],
    [new THREE.ExtrudeGeometry(new THREE.Shape([[.3,.03],[.44,.2],[.5,.2],[.48,.03]].map(q=>new THREE.Vector2(...q))),{depth:.012,bevelEnabled:false}).rotateY(-Math.PI/2).translate(.006,0,0),B],
    ...[-.17,.17].map(x=>[new THREE.CylinderGeometry(.03,.024,.12,8).rotateX(-Math.PI/2).translate(x,-.055,-.08),N])]);
  const heli=build([
    [new THREE.SphereGeometry(.14,10,8).scale(.8,.9,1.5).translate(0,0,-.18),W],[new THREE.CylinderGeometry(.03,.02,.5,6).rotateX(Math.PI/2).translate(0,.04,.24),W],
    [flat([[-.5,.02],[.5,.02],[.5,-.02],[-.5,-.02]],.006).translate(0,.16,-.18),N],[flat([[-.02,.5],[.02,.5],[.02,-.5],[-.02,-.5]],.006).translate(0,.16,-.18),N],
    [new THREE.BoxGeometry(.012,.17,.06).translate(0,.08,.47),B]]);
  const paint=new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false});
  // luce fissa nei colori: pancia più scura, così la sagoma si legge contro il cielo
  for(const g of[plane,heli]){const n=g.attributes.normal,c=g.attributes.color;for(let i=0;i<n.count;i++){const l=.74+.3*Math.max(-.6,n.getY(i)*.8-n.getX(i)*.3);c.setXYZ(i,c.getX(i)*l,c.getY(i)*l,c.getZ(i)*l)}}
  VOLI_LUCE=k=>paint.color.setScalar(Math.max(.14,k));
  const pool=[plane,heli].map(g=>{const m=new THREE.InstancedMesh(g,paint,MAX);m.frustumCulled=false;m.count=0;m.visible=false;m.name='Aerei';scene.add(m);return m});
  const tags=[...Array(LABELS)].map(()=>{
    const c=Object.assign(document.createElement('canvas'),{width:384,height:96}),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,fog:false,toneMapped:false}));s.visible=false;s.userData={c,t,text:''};scene.add(s);return s});
  function write(s,a){
    const {c,t}=s.userData,l=[name(a)+(line(a)?', '+line(a):''),num(height(a))+' m'],k=l.join('|');if(s.userData.text===k)return;s.userData.text=k;
    const g=c.getContext('2d');g.clearRect(0,0,384,96);g.textAlign='center';g.lineJoin='round';g.strokeStyle='#1d2433';g.lineWidth=7;
    l.forEach((v,i)=>{g.font=(i?'600 32px':'800 38px')+' "Barlow Condensed","Arial Narrow",sans-serif';g.fillStyle=i?'#ffe08a':'#fff';g.strokeText(v,192,38+i*42,376);g.fillText(v,192,38+i*42,376)});t.needsUpdate=true;
  }
  const O=new THREE.Object3D(),dir=new THREE.Vector3();O.rotation.order='YXZ';
  let near=[],told=new Set(),quietUntil=0;
  const above=a=>Math.atan2(a.y,Math.hypot(a.x-P.x,a.z-P.z));
  // a ogni fotogramma in strada, dopo la telecamera
  function update(){
    refresh();const street=VOLO.k===0,n=[0,0];for(const m of pool)m.visible=false;for(const s of tags)s.visible=false;
    if(!M.size)near=[];if(!street||!M.size)return;
    near=[...M.values()].filter(a=>above(a)>.05).sort((a,b)=>above(b)-above(a)).slice(0,MAX);
    const px=cam.fov*deg/tela.h,up=P.pitch<.02;let shown=0;
    for(const a of near){
      dir.set(a.x,a.y,a.z).sub(cam.position);const R=dir.length(),r=Math.min(R,FAR),heli=a.cat==='A7'?1:0,[wide,long]=size(a),k=r/R;
      O.position.copy(cam.position).addScaledVector(dir,r/R);O.rotation.set(0,-a.h,0);O.scale.set(wide*k,long*k,long*k);O.updateMatrix();pool[heli].setMatrixAt(n[heli]++,O.matrix);
      if(up&&shown<LABELS){const s=tags[shown++];write(s,a);s.position.copy(O.position);s.center.set(.5,1+(Math.max(wide,long)/R/px/2+5)/38);const w=152*px*r;s.scale.set(w,w/4,1);s.visible=true}
    }
    pool.forEach((m,i)=>{m.count=n[i];m.visible=n[i]>0;m.instanceMatrix.needsUpdate=true});
    // un avviso quando uno passa quasi sopra la testa, una volta per volo
    const a=near[0],t=now();
    if(on&&!D&&a&&above(a)>.75&&!told.has(a.id)&&t>quietUntil&&!document.body.classList.contains('notice')){told.add(a.id);quietUntil=t+9e4;say(`Aereo vero sopra di te: ${name(a)}, ${num(height(a))} m. Guarda in alto, verso ${toward(a.x-P.x,a.z-P.z)}.`)}
  }
  // sulla minimappa stanno sul bordo, nella direzione in cui guardare
  function map(g,at){
    for(const a of near.slice(0,6)){const [x,y]=at(a.x,a.z);g.save();g.translate(x,y);g.rotate(P.yaw+Math.PI+a.h);g.fillStyle='#fff';g.strokeStyle='#1d2433';g.lineWidth=3;g.stroke(ICON);g.fill(ICON);g.restore()}
  }
  const PATH='M0-14 2.5-9 2.5-3 13 4 13 7 2.5 4 2 9 5 12 5 14 0 13-5 14-5 12-2 9-2.5 4-13 7-13 4-2.5-3-2.5-9z',ICON=new Path2D(PATH);

  /* ---- dall'alto ---- */
  // Posizione e traiettoria sono vere in pianta. La quota è vera solo da molto in alto: più in basso si schiaccia,
  // altrimenti un aereo a 11 km starebbe alle spalle di chi guarda. Si disegna su una tela a parte: la città sta ferma.
  const WIDE=()=>innerWidth<=760?72e3:46e3,AHEAD=90,SMALL=15,low=()=>Math.min(1,cam.position.y*.5/12000),lift=(y,f)=>Math.max(12,y*f);
  const LUOGHI=[["Cassina de' Pecchi",45.5203,9.363],['Milano',45.4642,9.19],['Linate',45.4451,9.2767],['Orio al Serio',45.6689,9.7003],['Monza',45.5845,9.2744],['Lodi',45.3142,9.5034],['Treviglio',45.5214,9.5929],['Malpensa',45.6306,8.7281],['Lecco',45.8566,9.3977],['Crema',45.3626,9.6861]].map(([n,a,o])=>[n,X(o),Z(a)]);
  const OUT=PATH.slice(1,-1).trim().replace(/(\d)-/g,'$1 -').split(/\s+/).map(Number).reduce((l,v,i)=>(i%2?l.at(-1).push(v/28):l.push([v/28]),l),[]);
  const sheet=Object.assign(document.createElement('canvas'),{id:'lv-voli'});document.getElementById('lv-nomi').before(sheet);
  const pen=sheet.getContext('2d');
  function draw(flatten){
    const q=Math.min(devicePixelRatio||1,2),w=Math.round(tela.w*q),h=Math.round(tela.h*q);if(sheet.width!==w||sheet.height!==h){sheet.width=w;sheet.height=h}
    pen.setTransform(q,0,0,q,0,0);pen.clearRect(0,0,tela.w,tela.h);pen.lineJoin=pen.lineCap='round';pen.textAlign='center';
    const f=low(),far=VOLO.look.d>9000,veil=Math.max(0,Math.min(1,(VOLO.look.d-5e3)/6e3));
    const path=(pts,shut)=>{pen.beginPath();let go=false;for(const p of pts){const s=p&&flatten(...p);if(s){go?pen.lineTo(...s):pen.moveTo(...s);go=true}else go=false}if(shut)pen.closePath()};
    const ink=(c,l,dash=[])=>{pen.setLineDash(dash);pen.strokeStyle=c;pen.lineWidth=l;pen.stroke()};
    // linee lunghe a pezzi corti: quelle che passano alle spalle della vista si interrompono solo lì
    const dense=l=>l.flatMap((p,i)=>{const b=l[i-1];if(!b)return[p];const n=Math.min(60,Math.ceil(Math.hypot(p[0]-b[0],p[2]-b[2])/(far?2e3:120)));return[...Array(n)].map((_,j)=>b.map((v,c)=>v+(p[c]-v)*(j+1)/n))});
    // fuori dal comune il gioco non ha terreno: da lontano un fondo unito, con il paese vero in mezzo
    if(veil){path(COMUNE_BOUND.map(p=>[p[0],0,p[1]]),true);pen.rect(0,0,tela.w,tela.h);pen.globalAlpha=veil;pen.fillStyle='#33443f';pen.fill('evenodd');pen.globalAlpha=1}
    if(far){
      for(const km of[10,20,40]){path([...Array(73)].map((_,i)=>[Math.sin(i*5*deg)*km*1e3,0,-Math.cos(i*5*deg)*km*1e3]));ink('#ffffff40',1.2);const s=flatten(0,0,km*1e3);if(s){pen.font='600 14px "Barlow Condensed","Arial Narrow",sans-serif';pen.fillStyle='#ffffffb0';pen.fillText(km+' km',s[0],s[1]-4)}}
      path(COMUNE_BOUND.map(p=>[p[0],0,p[1]]),true);ink('#ffd23f',2);
      pen.font='700 16px "Barlow Condensed","Arial Narrow",sans-serif';
      for(const [n,x,z]of LUOGHI){const s=flatten(x,0,z);if(!s)continue;pen.beginPath();pen.arc(s[0],s[1],3,0,7);pen.fillStyle='#e8ebf2';pen.fill();ink('#1d2433',4);pen.strokeText(n,s[0],s[1]+18);pen.fillText(n,s[0],s[1]+18)}
    }
    for(const a of M.values()){
      const y=lift(a.y,f),me=[a.x,y,a.z],s=flatten(...me),v=a.nodi*.514444;
      // davanti: dove arriverebbe in un minuto e mezzo senza cambiare rotta né velocità
      path(dense([me,...[1,2,3].map(i=>[a.x+Math.sin(a.h)*v*AHEAD*i/3,lift(Math.max(60,a.y+a.sale*.00508*AHEAD*i/3),f),a.z-Math.cos(a.h)*v*AHEAD*i/3])]));ink('#1d2433a0',4,[1,9]);ink('#fff',2.4,[1,9]);
      // dietro: i punti ricevuti
      path(dense([...a.scia.map(p=>[p.x,lift(p.y,f),p.z]),me]));ink('#1d2433b0',6);ink('#ffd23f',3);
      if(!s)continue;
      const g=flatten(a.x,0,a.z);if(g){pen.beginPath();pen.moveTo(...g);pen.lineTo(...s);ink('#ffffff90',1.2);pen.beginPath();pen.ellipse(g[0],g[1],4,2.4,0,0,7);pen.fillStyle='#1d2433b0';pen.fill()}
      // sagoma nella prospettiva della vista, in scala con le case; mai sotto SMALL pixel di raggio, dove diventa un simbolo
      const [wide,long]=size(a),e=flatten(a.x+Math.cos(VOLO.look.az)*50,y,a.z-Math.sin(VOLO.look.az)*50);if(!e)continue;
      const m=Math.hypot(e[0]-s[0],e[1]-s[1])/50,k=Math.max(1,SMALL*2/(long*m)),c=Math.cos(a.h),n=Math.sin(a.h);a.px=Math.max(SMALL,long*m/2);
      path(OUT.map(([i,j])=>{const u=i*wide*k*1.08,o=j*long*k;return[a.x+u*c-o*n,y,a.z+u*n+o*c]}),true);pen.fillStyle='#fff';pen.setLineDash([]);pen.strokeStyle='#1d2433';pen.lineWidth=3;pen.stroke();pen.fill();
    }
  }
  const look=a=>{if(a)P.yaw=Math.atan2(a.x-P.x,a.z-P.z);VOLO.fall().then(()=>{if(a)P.pitch=Math.max(-1.2,.12-above(a))})};
  const info=a=>[kind(a),`${num(height(a))} m di quota`,`${num(Math.round(a.nodi*1.852/10)*10)} km/h`],FONTE='<a href="https://adsb.fi" target="_blank" rel="noopener">adsb.fi</a>';
  const card=a=>`<p>${esc([line(a),kind(a)].filter(Boolean).join(', '))}</p><dl><dt>Quota sul mare</dt><dd>${num(height(a))} m</dd><dt>Velocità</dt><dd>${num(Math.round(a.nodi*1.852/10)*10)} km/h</dd>${known(a)?`<dt>Apertura e lunghezza</dt><dd>${known(a).map(num).join(' × ')} m</dd>`:''}<dt>Va verso</dt><dd>${toward(Math.sin(a.h),-Math.cos(a.h))}</dd></dl><button type="button" class="sole" data-volo="${esc(a.id)}">Guardalo dalla strada</button><p><small>Partenza e arrivo non sono nei dati. Fonte: ${FONTE}.</small></p>`;
  document.getElementById('lv-carta').addEventListener('click',e=>{const id=e.target.dataset?.volo;if(id)look(M.get(id))});
  const everyone=()=>VOLO.go({x:0,z:0,d:WIDE(),az:0});
  const layer=LIVELLI.aggiungi({nome:'Aerei adesso',leggero:true,disegna:draw,
    accendi(b){
      b.innerHTML=`<h2>Aerei adesso</h2><dl id="lx-voli"></dl><div class="scelte"><button type="button" id="lx-tutti">Vedili tutti</button><button type="button" id="lx-su">Dalla strada</button></div>
       <p id="lx-segni"><span><i></i>percorso fatto</span><span><i></i>rotta stimata, 90 secondi</span></p>
       <p class="solo-pc"><small>Entro 46 km, distanze da dove sei nel gioco. Il percorso parte da quando il gioco riceve i dati. La stima suppone rotta e velocità costanti. Da vicino la quota è schiacciata per farli stare nella vista e la sagoma è in scala; da lontano è un simbolo. In strada è tutto a grandezza vera. Mancano gli aerei che non trasmettono la posizione. Dati: ${FONTE}.</small></p>`;
      b.querySelector('#lx-su').onclick=()=>look([...M.values()].sort((p,q)=>above(q)-above(p))[0]);
      b.querySelector('#lx-tutti').onclick=everyone;
      VOLO.reach(9e4);if(VOLO.k===1)everyone();beat()},
    spegni(){for(const a of M.values())drop(a);pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,sheet.width,sheet.height);VOLO.reach()}});
  function drop(a){if(!a.dot)return;const i=layer.punti.indexOf(a.dot);if(i>=0)layer.punti.splice(i,1);a.dot.el.remove();LIVELLI.lost(a.dot);a.dot=null}
  let turn=0;
  function beat(){
    // arrivando subito in volo da un collegamento, in cielo può restare l'ultimo disegno fatto in strada
    if(VOLO.k===1){let left=false;for(const o of[...pool,...tags])if(o.visible){o.visible=false;left=true}if(left)VOLO.redraw()}
    if(!layer.on||VOLO.k<1)return;refresh();
    for(const a of M.values()){
      if(!a.dot){const e=document.createElement('span');e.className='punto aereo';e.innerHTML='<b></b>';$('lv-nomi').append(e);a.dot={el:e,mobile:true,scheda:()=>card(a)};layer.punti.push(a.dot)}
      Object.assign(a.dot,{x:a.x,y:lift(a.y,low()),z:a.z,nome:name(a)});a.dot.el.lastChild.textContent=a.dot.nome;a.dot.el.style.paddingTop=2*(a.px||SMALL)+16+'px'}
    LIVELLI.draw();if(turn++%8)return;
    const b=document.getElementById('lx-voli');if(!b)return;
    const l=[...M.values()].map(a=>[Math.hypot(a.x-P.x,a.z-P.z),a]).sort((a,b)=>a[0]-b[0]),h=!l.length?`<dt>${!URL_VOLI||state==='muta'?'La fonte dei voli non risponde. Riprovo da solo.':state==='ok'?'Nessun aereo in questo momento.':'Chiedo i voli…'}</dt><dd></dd>`:
      l.slice(0,innerWidth<=760?3:7).map(([d,a])=>`<dt>${esc(name(a))}${line(a)?', '+line(a):''}<br><small>${esc(info(a).join(', '))}</small></dt><dd>${num(Math.round(d/1000))} km<br><small>${toward(a.x-P.x,a.z-P.z)}</small></dd>`).join('');
    if(b.dataset.h!==h){b.dataset.h=h;b.innerHTML=h}
  }
  setInterval(beat,120);
  if(new URLSearchParams(location.search).get('strato')==='aerei'&&!window.NOLOOP)layer.set(true);
  return{update,map,luce:k=>VOLI_LUCE(k),all:M,get state(){return state}};
})();
