// Mappa a strati: abitanti, riscaldamento e piene del Molgora sugli edifici in 3D. I conti sono per zona di censimento.
import {THREE,$,D,pairs,on,scene,town,shapeOf,land,drawn,draw,mid,tintBy,look,start,onTap,card,esc,num,pct,norm} from '../energia/mappa.js?v=volo';
// dentro il gioco si aggiungono il segno "Sei qui" e il pulsante per scendere
const inGame=()=>{try{return parent!==window&&!!parent.VOLO}catch{return false}},GIOCO=inGame()?await import('./gioco.js?v=volo'):null;
const S=STRATI,Z=S.zone,FEW='#8d989a',EMPTY='#e9ebe8',WHITE='#f3f4f1',WET='#2475bd';
if(S.edifici!=D.edifici.length)console.warn('strati/dati.js va rifatto: energia/dati.js è cambiato');

/* ---- temi: valore di una zona, null se non si può mostrare ---- */
const INK=['#efdcec','#d5aacd','#b374ab','#874083','#561c55'],FIRE=['#fbe3bd','#f6bb72','#ea8a3c','#c55619','#7f2b0c'];
const share=k=>z=>z.ab>=30?z[k]/z.ab*100:z.ab?null:undefined;
const heat=f=>z=>z.ris?f(z.ris):z.pochi?null:undefined;
const TEMI=[
 {n:'Abitanti',col:INK,voci:[
  {n:'Quanti',f:z=>z.ab?z.ab/z.ha:undefined,at:[10,40,70,110],u:'',t:'Abitanti per ettaro, cioè su un quadrato di 100 metri di lato.'},
  {n:'65 anni e più',f:share('anz'),at:[15,22,28,35],u:'%',t:()=>`Quota di chi ha almeno 65 anni. In tutto il comune: ${pct(sum('anz'),sum('ab'))}%.`},
  {n:'Fino a 14 anni',f:share('gio'),at:[8,12,15,19],u:'%',t:()=>`Quota di bambini e ragazzi fino a 14 anni. In tutto il comune: ${pct(sum('gio'),sum('ab'))}%.`}]},
 {n:'Riscaldamento',col:FIRE,voci:[
  {n:'Impianti vecchi',f:heat(r=>r.old/r.n*100),at:[25,32,40,50],u:'%',t:()=>`Quota di impianti installati nel ${S.oltre} o prima, quindi con 15 anni o più. In tutto il comune: ${pct(T.old,T.n)}%.`},
  {n:'Caldaie tradizionali',f:heat(r=>r.gas>=S.min?(1-r.cond/r.gas)*100:null),at:[30,45,55,65],u:'%',t:()=>`Quota di caldaie a metano non a condensazione, quelle che sprecano più calore. In tutto il comune: ${100-pct(T.cond,T.gas)}%.`}]},
 {n:'Nessuno'}];
const sum=k=>S.tutti[k],T=S.impianti.comune;
let theme=0,voice=0,flood=0,sel=-1;
const step=(v,at)=>at.filter(a=>v>=a).length;
const colour=z=>{const t=TEMI[theme],v=t.voci&&t.voci[voice].f(z);return !t.voci?WHITE:v===undefined?EMPTY:v===null?FEW:t.col[step(v,t.voci[voice].at)]};

/* ---- zone, confini, acqua ---- */
const holed=rings=>{const [o,...h]=rings.map(pairs),s=shapeOf(o);s.holes=h.map(shapeOf);return s};
const flat=(polys,mat,y,order)=>{const m=new THREE.Mesh(new THREE.ShapeGeometry(polys.map(holed)).rotateX(-Math.PI/2),mat);m.position.y=y;m.renderOrder=order;scene.add(m);return m};
// strati piatti trasparenti, disegnati in ordine e coperti soltanto dagli edifici
const glass=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide});
const edge=(polys,y,color,opacity)=>{const v=[];for(const p of polys)for(const r of p){const q=pairs(r);q.forEach((a,i)=>{const b=q[(i+1)%q.length];v.push(a[0],y,a[1],b[0],y,b[1])})}
  const m=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));m.renderOrder=4;scene.add(m);return m};
const area=Z.map(z=>flat(z.p,glass(WHITE,.4),2,2)),lines=edge(Z.flatMap(z=>z.p),2.4,'#22363b',.55);
const water=Object.fromEntries(Object.entries(S.acqua).map(([y,a])=>[y,[flat(a.p,glass(WET,.55),3,3),edge(a.p,3.2,'#0d4f8c',.95)]]));
const ring=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#0b1c20',side:THREE.DoubleSide}));ring.renderOrder=5;ring.visible=false;scene.add(ring);
let photo=null,roofs=null,seen;const shown=new Promise(r=>seen=r);
function ground(){const yes=$('foto').checked;
  if(yes&&!photo){const drape=g=>{const p=g.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[2*i]=(p.getX(i)+1575)/5175;uv[2*i+1]=1-(p.getZ(i)+900)/2925}return g.setAttribute('uv',new THREE.BufferAttribute(uv,2))},g=drape(land.geometry.clone());
    // senza temi accesi la foto copre anche i tetti
    const a=town.geometry.attributes,top=[];for(let i=0;i<a.position.count;i++)if(a.normal.getY(i))top.push(a.position.getX(i),a.position.getY(i)+.15,a.position.getZ(i));
    roofs=new THREE.Mesh(drape(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(top,3))),new THREE.MeshBasicMaterial({color:'#ffffff',side:THREE.DoubleSide}));roofs.visible=false;scene.add(roofs);
    photo=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#e8ece8'}));photo.position.y=.05;photo.visible=false;scene.add(photo);
    new THREE.TextureLoader().load('foto.webp',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;for(const m of[photo,roofs]){m.material.map=t;m.material.needsUpdate=true}photo.ready=true;ground();seen()},undefined,()=>{$('foto').checked=false;$('foto').disabled=true;ground();seen()})}
  if(photo)photo.visible=yes&&!!photo.ready;drawn.visible=land.visible=!(photo&&photo.visible);bare();draw()}
function bare(){if(roofs)roofs.visible=photo.visible&&!TEMI[theme].voci&&!flood}

const C=new THREE.Color(),rgb=c=>{C.set(c);return[C.r,C.g,C.b]},wet=(i,y)=>S.piena[i]&&S.piena[i]<=y;
function paint(){const cols=Z.map(z=>rgb(colour(z))),none=rgb(EMPTY),blue=rgb(WET),t=TEMI[theme];
  tintBy(i=>wet(i,flood)?blue:S.sez[i]<0?none:cols[S.sez[i]]);
  area.forEach((m,i)=>{m.visible=!!t.voci;m.material.color.set(colour(Z[i]));m.material.opacity=$('foto').checked?.42:.75});lines.visible=!!t.voci;
  bare();
  for(const y in water)for(const m of water[y])m.visible=y==flood;
  ring.visible=sel>=0;if(sel>=0){ring.geometry.dispose();ring.geometry=new THREE.BufferGeometry();const v=[];for(const p of Z[sel].p)for(const r of p){const q=pairs(r);q.forEach((a,i)=>{const b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/l*1.2,dz=(b[1]-a[1])/l*1.2,P=(p,e,w)=>[p[0]+dx*e-dz*w,3.6,p[1]+dz*e+dx*w];v.push(...P(a,-1,1),...P(a,-1,-1),...P(b,1,1),...P(b,1,1),...P(a,-1,-1),...P(b,1,-1))})}ring.geometry.setAttribute('position',new THREE.Float32BufferAttribute(v,3))}
  draw()}

/* ---- pannello ---- */
const press=(box,k)=>[...box.children].forEach((b,i)=>b.setAttribute('aria-pressed',i==k));
const row=(box,names,f)=>{box.innerHTML=names.map(n=>`<button type="button">${n}</button>`).join('');[...box.children].forEach((b,i)=>b.onclick=()=>f(i))};
function choose(t,v=0){theme=t;voice=v;const q=TEMI[t],w=q.voci&&q.voci[v];press($('tema'),t);
  row($('misura'),q.voci?q.voci.map(o=>o.n):[],i=>choose(t,i));press($('misura'),v);
  $('scala').innerHTML=w?q.col.map((c,i)=>`<span><i style="background:${c}"></i>${i?i<4?w.at[i-1]+'–'+w.at[i]+w.u:w.at[3]+w.u+'+':'<'+w.at[0]+w.u}</span>`).join(''):'';
  $('spiega').innerHTML=w?`${typeof w.t=='function'?w.t():w.t} <span style="color:${'#5e696b'}">In grigio scuro le zone con troppo pochi dati, in bianco quelle senza.</span>`:'';paint()}
// dove si vede tutta l'area della piena più ampia
const RIVER=(()=>{const q=S.acqua[500].p.flatMap(p=>pairs(p[0])),e=k=>{const v=q.map(a=>a[k]);return[Math.min(...v),Math.max(...v)]},[a,b]=e(0),[c,d]=e(1);return[(a+b)/2,(c+d)/2,Math.hypot(b-a,d-c)*.95]})();
const YEARS=[0,10,100,500],WORD={10:'Piena frequente: 1 probabilità su 10 ogni anno.',100:'Piena media: 1 probabilità su 100 ogni anno.',500:'Piena rara: 1 probabilità su 500 ogni anno.'};
function rise(k){flood=YEARS[k];press($('piena'),k);const a=S.acqua[flood];
  $('acqua').innerHTML=a?`${WORD[flood]} Può coprire <strong>${num(Math.round(a.ha))} ettari, il ${pct(a.ha,S.ettari)}% del comune</strong>, ${a.edifici?`e raggiungere <strong>${num(a.edifici)} costruzioni</strong>, in blu sulla mappa: case, capannoni, stalle, vasche.`:'e non raggiunge costruzioni.'}`:'Scegli ogni quanti anni, in media, si ripete la piena.';paint()}
row($('tema'),TEMI.map(t=>t.n),i=>choose(i));row($('piena'),['Spento','10 anni','100 anni','500 anni'],k=>{rise(k);if(k)look(RIVER[0],RIVER[1],RIVER[2]*(innerWidth<=760?1.5:1))});
$('foto').onchange=()=>{ground();paint()};

/* ---- scheda della zona toccata ---- */
const inside=(x,z,r)=>{let k=false;const p=pairs(r);for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!=p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])k=!k;return k};
const within=(x,z,polys)=>polys.some(p=>inside(x,z,p[0])&&!p.slice(1).some(r=>inside(x,z,r)));
// una zona prende il nome dalla strada che ne ha di più dentro o sul bordo
function title(i){const l={};for(const [k,n,c] of D.strade){if(!n||k>2)continue;const p=pairs(c);for(let j=1;j<p.length;j++){const [a,b]=[p[j-1],p[j]],w=Math.hypot(b[0]-a[0],b[1]-a[1]);if(within((a[0]+b[0])/2,(a[1]+b[1])/2,Z[i].p))l[n]=(l[n]||0)+w}}
  const n=Object.entries(l).sort((a,b)=>b[1]-a[1]).slice(0,2).map(e=>e[0]);return n.length?'Zona di '+n.join(' e '):'Zona senza strade con un nome'}
const list=a=>'<dl>'+a.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')+'</dl>';
function pick(i,house=-1,x,z){sel=i;const go=GIOCO&&x!=null?GIOCO.landing(x,z):'';if(GIOCO&&x==null)GIOCO.forget();paint();if(i<0){card(go&&'<h2>Punto scelto</h2>'+go);return GIOCO&&GIOCO.wire()}const q=Z[i],r=q.ris;
  const y=house>=0?S.piena[house]:[10,100,500].find(y=>within(x,z,S.acqua[y].p))||0,what=house>=0?'Questo edificio':'Questo punto';
  card(`<h2>${esc(title(i))}</h2>${go}<p class="${y?'acqua':'soft'}">${what} ${y?`può essere raggiunto da una piena del Molgora di quelle che tornano in media ogni ${y} anni.`:'sta fuori dalle aree allagabili del Molgora.'}</p>`+
  `<h3>Abitanti, 2021</h3>`+(q.ab?list([['Abitanti',q.ab<30?'meno di 30':num(q.ab)],...(q.ab>=30?[['Famiglie',num(q.fam)],['Fino a 14 anni',pct(q.gio,q.ab)+'%'],['65 anni e più',pct(q.anz,q.ab)+'%']]:[]),['Per ettaro',q.ab/q.ha<1?'meno di 1':num(Math.round(q.ab/q.ha))]]):'<p class="soft">Nessun abitante registrato.</p>')+
  `<h3>Riscaldamento</h3>`+(r?list([['Impianti controllati',num(r.n)],[`Installati nel ${S.oltre} o prima`,pct(r.old,r.n)+'%'],['Anno di installazione tipico',r.anno],['Caldaie a metano',num(r.gas)],['di cui a condensazione',num(r.cond)],...(r.legna?[['A legna o pellet',num(r.legna)]]:[]),...(r.pompe?[['Pompe di calore',num(r.pompe)]]:[]),...(r.gasolio?[['A gasolio o GPL',num(r.gasolio)]]:[])]):q.pochi?`<p class="soft">Meno di ${S.min} impianti: i numeri non si mostrano, per non indicare case precise.</p>`:'<p class="soft">Nessun impianto collocato qui.</p>'));if(GIOCO)GIOCO.wire()}
const zone=(x,z)=>Z.findIndex(q=>within(x,z,q.p));
on.clear=()=>pick(-1);
onTap((e,house,p)=>{if(!p)return pick(-1);const i=house>=0&&S.sez[house]>=0?S.sez[house]:zone(p.x,p.z);pick(i,house,p.x,p.z)});

/* ---- ricerca di una via ---- */
const ways={};for(const [k,n,c] of D.strade)if(n)(ways[n]??=[]).push(...pairs(c));
// nel gioco si cercano anche frazioni, cascine, municipio e stazione
if(GIOCO){for(const[n,x,z]of GIOCO.places)ways[n]??=[[x,z]];$('q').placeholder='Es. Camporicco'}
$('vie').innerHTML=Object.keys(ways).sort().map(n=>`<option value="${esc(n)}">`).join('');
$('find').onsubmit=e=>{e.preventDefault();const w=norm($('q').value).split(' ').filter(x=>x&&!/^\d/.test(x)),n=w.length&&Object.keys(ways).filter(n=>{const t=norm(n).split(' ');return w.every(x=>t.includes(x))}).sort((a,b)=>a.length-b.length)[0];
  $('q').blur();$('msg').textContent=n?n:GIOCO?'Non trovo questo posto a Cassina.':'Non trovo questa via a Cassina.';if(!n)return;const p=ways[n],c=[0,1].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length),m=p.reduce((b,q)=>Math.hypot(q[0]-c[0],q[1]-c[1])<Math.hypot(b[0]-c[0],b[1]-c[1])?q:b);on.clear();look(m[0],m[1],420);if(GIOCO)pick(zone(m[0],m[1]),-1,m[0],m[1])};

const I=S.impianti,F=I.fuori,has=Z.filter(z=>z.ab);
$('note').innerHTML=[`Le zone sono le sezioni di censimento, i pezzi più piccoli per cui l’Istat pubblica i dati: ${Z.length} a Cassina, ${has.length} con abitanti. Il colore è della zona intera, non del singolo palazzo.`,
 `Gli abitanti sono quelli del censimento 2021: ${num(sum('ab'))}. Famiglie ed età si mostrano da 30 abitanti in su.`,
 `Il catasto regionale degli impianti ha ${num(I.archivio)} righe per Cassina. Qui contano solo i ${num(T.n)} apparecchi che scaldano e che risultano controllati, o installati, dal ${S.controlli} in poi. Quelli più vecchi senza controlli recenti (${num(F['senza controlli recenti'])}) potrebbero essere già spenti.`,
 `${num(F['indirizzo non collocabile'])} impianti non hanno un indirizzo collocabile con certezza: stanno nel totale del comune, non nelle zone. Le zone con meno di ${S.min} impianti non mostrano numeri.`,
 'Un impianto può scaldare una casa o un condominio intero: il numero di impianti non è il numero di case.',
 'Le aree allagabili sono quelle ufficiali del piano alluvioni e riguardano solo il Molgora. Non dicono nulla su fognature, canali e temporali, né quanto sarebbe alta l’acqua.',
 'Una costruzione conta come raggiunta se almeno un decimo della sua pianta sta nell’area. Box e baracche sotto i 45 metri quadri non sono contati. Una quindicina sono vasche e silos rotondi, non case.',
 `Dati elaborati il ${new Date(S.fatto).toLocaleDateString('it-IT')}. Le altezze degli edifici vengono da un rilievo del 2009; dove mancano, l’edificio è disegnato basso.`].map(t=>`<li>${t}</li>`).join('');
start();ground();choose(GIOCO?2:0);rise(0); // dal gioco si arriva sulla foto, senza colori sopra
if(GIOCO)GIOCO.announce(shown);
