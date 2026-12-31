// Vista energia: gli edifici colorati per classe energetica.
import {THREE,$,D,on,scene,cam,draw,mid,tintBy,look,start,onTap,card,esc,num,pct,norm} from './mappa.js?v=volo';
const CL=['A4','A3','A2','A1','B','C','D','E','F','G'];
const COL=['#0b7a43','#1f9650','#4fae4e','#86c440','#c3d530','#f4dc2c','#f3b229','#ea8427','#dc4f2b','#b3202c'],DARK=i=>i<2||i>7?'#fff':'#1d2a2e';
const NONE='#f3f4f1',FEW='#8d989a';

const of=new Map(D.gruppi.filter(g=>g.b!=null).map(g=>[g.b,g])),few=new Set(D.pochiEdifici);
/* ---- civici certi con edificio incerto: spilli ---- */
const pins=D.gruppi.filter(g=>g.p),ball=new THREE.InstancedMesh(new THREE.SphereGeometry(6,20,14),new THREE.MeshLambertMaterial(),pins.length),stem=new THREE.InstancedMesh(new THREE.CylinderGeometry(.8,.8,1,8),new THREE.MeshLambertMaterial({color:'#33474c'}),pins.length);
const PIN=26,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1);
pins.forEach((g,i)=>{const x=g.p[0]/10,z=g.p[1]/10;ball.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN,z),Q,one));stem.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN/2,z),Q,new THREE.Vector3(1,PIN,1)))});
ball.frustumCulled=stem.frustumCulled=false;scene.add(ball,stem);

let only=-1,sel=null;const C=new THREE.Color();
function paint(){tintBy(i=>{const g=of.get(i),dim=only>=0&&(!g||g.m!=only);C.set(g?COL[g.m]:few.has(i)&&only<0?FEW:NONE);if(dim)C.set('#eceeea');if(g&&g==sel)C.multiplyScalar(.86);return[C.r,C.g,C.b]});
  pins.forEach((g,i)=>{C.set(only>=0&&g.m!=only?'#d9dedb':COL[g.m]);if(g==sel)C.multiplyScalar(.86);ball.setColorAt(i,C)});if(ball.instanceColor)ball.instanceColor.needsUpdate=true;draw()}

/* ---- scheda ---- */
const V=new THREE.Vector3(),badge=i=>`<b style="background:${COL[i]};color:${DARK(i)}">${CL[i]}</b>`;
on.clear=()=>pick(null);
function pick(g){sel=g;paint();if(!g)return card('');
  const top=g.c?Math.max(...g.c):0;card(`<h2>${esc(g.a)}</h2><div class="big">${badge(g.m)}<span>Classe mediana di <strong>${g.n} attestati</strong>${g.ep!=null?`<br><span class="soft">Consumo mediano stimato ${num(g.ep)} kWh/m² l’anno, da fonti non rinnovabili</span>`:''}</span></div>`+
  (g.c?`<div id="bars">${g.c.map((n,i)=>`<div>${n||''}<i style="height:${n/top*60}px;background:${COL[i]}"></i>${CL[i]}</div>`).join('')}</div><p class="soft">Attestati depositati ${g.y[0]==g.y[1]?'nel '+g.y[0]:`tra il ${g.y[0]} e il ${g.y[1]}`}.${g.c[0]+g.c[1]+g.c[2]+g.c[3]>=3&&g.c[8]+g.c[9]>=3?' Classi molto distanti: possono convivere attestati di prima e dopo i lavori.':''}</p>`:`<p class="soft">Con meno di 5 attestati si mostra solo la classe mediana.</p>`)+
  (g.p?'<p class="soft">Il civico è certo, ma può servire più palazzi: il colore sta sul punto.</p>':''))}
onTap((e,i)=>{
  // gli spilli sono piccoli: vale il più vicino entro 22 pixel dal dito
  let b=22,hit=null;pins.forEach(g=>{V.set(g.p[0]/10,PIN,g.p[1]/10).project(cam);const d=Math.hypot((V.x+1)/2*innerWidth-e.clientX,(1-V.y)/2*innerHeight-e.clientY);if(V.z<1&&d<b){b=d;hit=g}});
  if(hit)return pick(hit);
  if(i<0)return pick(null);
  const g=of.get(i);if(g)return pick(g);sel=null;paint();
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
const book=D.gruppi.flatMap(keys).map(([k,g])=>[norm(k),g]);
$('find').onsubmit=e=>{e.preventDefault();const q=norm($('q').value);if(!q)return;const w=q.split(' '),n=w.find(x=>/^\d/.test(x)),r=book.find(b=>b[0]==q)||n&&book.find(b=>{const t=b[0].split(' ');return t.at(-1)==n&&w.every(x=>t.includes(x)||/^(via|viale|vicolo|piazza)$/.test(x))});
  $('q').blur();if(!r){$('msg').textContent=n?'Nessuna classe da mostrare per questo indirizzo: meno di 3 attestati, oppure civico non collocato.':'Aggiungi il numero civico.';return}
  $('msg').textContent='';only=-1;[...$('scala').children].forEach(o=>o.setAttribute('aria-pressed',false));const g=r[1],[x,z]=g.p?[g.p[0]/10,g.p[1]/10]:mid[g.b];pick(g);look(x,z,330)};
start();paint();
