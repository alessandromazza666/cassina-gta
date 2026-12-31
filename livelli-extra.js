// Altri dati sulla stessa città: uso del suolo dal 1954 al 2024, farmacie e negozi, aria e meteo.
// I dati stanno in livelli-dati.js (tools/build-livelli.py) e si caricano quando si sale; i valori dell'ora si chiedono
// alla Regione solo quando si apre "Aria e meteo".
{
  const num=n=>n.toLocaleString('it-IT'),REG='https://www.dati.lombardia.it/';
  const TIPI={c:['Costruito e strade','#c4553a'],v:['Verde urbano e sport','#9fd060'],a:['Campi','#ecd27c'],b:['Boschi e siepi','#2f7d4a'],w:['Acqua','#3f8fd2']},CHE={c:'costruito o strada',v:'verde urbano o sport',a:'campo',b:'bosco o siepe',w:'acqua'};
  const ANNI=[1954,1999,2012,2024];let anno=2024,L=null,asked=null;const mesh={};
  const load=()=>asked||=new Promise((ok,no)=>document.head.append(Object.assign(document.createElement('script'),{src:'livelli-dati.js?v=1',onload:()=>{L=DATI_LIVELLI;ok()},onerror:()=>{asked=null;no()}})));
  // il riquadro può essere già passato a un altro livello quando i dati arrivano
  const withData=(o,box,f)=>{if(L)return f();box.innerHTML='<p>Carico i dati…</p>';load().then(()=>o.on&&f(),()=>{if(o.on)box.innerHTML='<p>I dati non si sono caricati. Controlla la connessione, spegni e riaccendi.</p>'})};

  /* ---- uso del suolo ---- */
  const ring=r=>{const o=[];for(let i=0;i<r.length;i+=2)o.push([r[i],r[i+1]]);return o};
  function land(y){
    return mesh[y]||=Object.entries(L.suolo[y].p).map(([k,polys])=>{
      const shapes=polys.map(p=>{const s=p.map(r=>new THREE.Shape(ring(r).map(q=>new THREE.Vector2(q[0],-q[1]))));s[0].holes=s.slice(1);return s[0]});
      const m=new THREE.Mesh(new THREE.ShapeGeometry(shapes).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:TIPI[k][1],transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
      m.position.y=.6;m.renderOrder=9;m.visible=false;scene.add(m);return m});
  }
  const kindAt=(y,x,z)=>Object.entries(L.suolo[y].p).find(([,l])=>l.some(p=>inPoly(x,z,ring(p[0]))&&!p.slice(1).some(r=>inPoly(x,z,ring(r)))))?.[0];
  function year(box,y){
    anno=y;const h=L.suolo[y].ha,p=L.suolo[1954].ha;
    box.innerHTML=`<h2>Uso del suolo, ${y}</h2><div class="scelte piccole" id="lx-anni">${ANNI.map(a=>`<button type="button" aria-pressed="${a===y}">${a}</button>`).join('')}</div>
     <dl class="suolo">${Object.entries(TIPI).filter(([k])=>h[k]).map(([k,[n,c]])=>`<dt><s style="background:${c}"></s>${n}</dt><dd>${h[k]<1?'meno di 1':num(Math.round(h[k]))} ha</dd>`).join('')}</dl>
     <p class="solo-pc">${y===1954?'I palazzi sono quelli di oggi: il colore a terra dice che cosa c’era.':`Rispetto al 1954 il costruito è passato da ${num(Math.round(p.c))} a ${num(Math.round(h.c))} ettari, i campi da ${num(Math.round(p.a))} a ${num(Math.round(h.a))}.`} Tocca un punto per la sua storia.</p>
     <p class="solo-pc"><small>Rilevato dalle foto aeree: le aree piccole, sotto i 1.600 m² nel 2024, possono mancare. Le legende cambiano da un’edizione all’altra: differenze di pochi ettari non contano. Fonte: <a href="https://www.geoportale.regione.lombardia.it/" target="_blank" rel="noopener">Regione Lombardia, DUSAF</a>, CC BY 4.0.</small></p>`;
    [...box.querySelector('#lx-anni').children].forEach((b,i)=>b.onclick=()=>year(box,ANNI[i]));
    LIVELLI.paint();
  }
  const suolo=LIVELLI.aggiungi({nome:'Uso del suolo',terra:true,
    accendi(box){withData(suolo,box,()=>year(box,anno))},
    spegni(){for(const y in mesh)for(const m of mesh[y])m.visible=false},
    vedi(air){if(!L)return;if(air)land(anno);for(const y in mesh)for(const m of mesh[y])m.visible=air&&+y===anno},
    qui(x,z){if(!L)return'';const l=ANNI.map(y=>[y,kindAt(y,x,z)]);return l.every(q=>q[1])?`<dl>${l.map(([y,k])=>`<dt>${y}</dt><dd>${CHE[k]}</dd>`).join('')}</dl><p><small>Vale per l’area attorno, non per il singolo palazzo.</small></p>`:''}});

  /* ---- farmacie e negozi ---- */
  const sure=p=>`<p><small>Posizione: ${p.da}. Fonte: Regione Lombardia, ${p.mq?'medie strutture di vendita, ottobre 2026, CC0':'elenco farmacie, dicembre 2026'}.</small></p>`;
  const negozi=LIVELLI.aggiungi({nome:'Farmacie e negozi',
    accendi(box){withData(negozi,box,()=>{
      if(!negozi.punti.length){
        for(const p of L.farmacie)negozi.punti.push({x:p.x,z:p.z,nome:p.n,scheda:`<p>${p.via}</p>${sure(p)}`});
        for(const p of L.negozi)negozi.punti.push({x:p.x,z:p.z,nome:p.n||(p.cibo?'Negozio alimentare':'Negozio non alimentare'),scheda:`<p>${p.via}</p><dl><dt>Superficie di vendita</dt><dd>${num(p.mq)} m²</dd>${p.cibo?`<dt>di cui alimentari</dt><dd>${num(p.cibo)} m²</dd>`:''}</dl>${sure(p)}`})}
      box.innerHTML=`<h2>Farmacie e negozi</h2><p>${L.farmacie.length} farmacie e ${L.negozi.length} medie strutture di vendita. Tocca un’etichetta.</p><p class="solo-pc"><small>I negozi di quartiere più piccoli non sono in questo archivio. Fonti: Regione Lombardia, <a href="${REG}d/f77v-rpny" target="_blank" rel="noopener">farmacie</a> e <a href="${REG}d/2si5-tumt" target="_blank" rel="noopener">medie strutture</a>.</small></p>`;VOLO.redraw()})}});

  /* ---- aria e meteo ---- */
  // gli archivi usano l'ora solare tutto l'anno
  const solar=()=>new Date(Date.now()+36e5).toISOString();let live=null,liveAt=0;
  const ask=async(d,q)=>{const r=await fetch(`${REG}resource/${d}.json?`+new URLSearchParams(q),{signal:AbortSignal.timeout?.(12000)});if(!r.ok)throw Error(r.status);return r.json()};
  const latest=(d,s)=>ask(d,{$where:`idsensore='${s}' and valore>-100`,$order:'data desc',$limit:1}).then(r=>r[0]&&{v:+r[0].valore,t:r[0].data});
  function now(){
    if(live&&Date.now()-liveAt<6e5)return live;liveAt=Date.now();const a=L.aria.ora,m=L.meteo.ora,day=solar().slice(0,10);
    return live=Promise.allSettled([latest('647i-nhxk',m.t),ask('647i-nhxk',{$select:'sum(valore) as v,max(data) as t',$where:`idsensore='${m.pioggia}' and valore>=0 and data>='${day}T00:00:00'`}).then(r=>r[0]&&r[0].t&&{v:+r[0].v,t:r[0].t}),latest('ykhg-b8rs',a.no2),latest('ykhg-b8rs',a.o3)])
      .then(l=>{if(l.some(q=>q.status!=='fulfilled'))live=null;return l.map(q=>q.status==='fulfilled'?q.value:null)});
  }
  const when=t=>{const o=(Date.parse(solar())-Date.parse(t+'Z'))/36e5;return`${o>20?t.slice(8,10)+'/'+t.slice(5,7)+' ':''}ore ${t.slice(11,16)}${o>6?', dato vecchio':''}`};
  const aria=LIVELLI.aggiungi({nome:'Aria e meteo',accendi(box){withData(aria,box,()=>{
    const A=L.aria,Y=Object.entries(A.anni).filter(([,q])=>q.oltre!=null),top=Math.max(...Y.map(q=>q[1].oltre)),[ly,lq]=Y.at(-1);
    box.innerHTML=`<h2>Aria e meteo adesso</h2><p>Misurati fuori Cassina: aria a ${A.nome}, ${num(A.km)} km; meteo a ${L.meteo.nome}, ${num(L.meteo.km)} km.</p><dl id="lx-ora"><dt>Chiedo i valori alla Regione…</dt><dd></dd></dl>
     <div class="solo-pc"><h2>Giorni con troppe polveri sottili</h2><div class="barre pm" style="--lim:${35/top}">${Y.map(([y,q])=>`<div>${q.oltre}<i style="height:${q.oltre/top*62}px"></i>${y.slice(2)}</div>`).join('')}</div>
     <p>Nel ${ly} il PM10 ha superato i 50 µg/m³ in ${lq.oltre} giorni su ${lq.giorni} misurati. La legge ne ammette 35 l’anno, la linea tratteggiata.</p>
     <p><small>Dati misurati da ARPA Lombardia, CC0: <a href="${REG}d/nicp-bhqi" target="_blank" rel="noopener">aria</a>, <a href="${REG}d/647i-nhxk" target="_blank" rel="noopener">meteo</a>. Conteggi scaricati il ${new Date(L.fatto).toLocaleDateString('it-IT')}. I valori dell’ora non sono ancora validati. Ore in ora solare.</small></p></div>`;
    now().then(l=>{const d=aria.on&&box.querySelector('#lx-ora');if(!d)return;
      const k=[['Temperatura','°C',1],['Pioggia di oggi','mm',1],['Biossido di azoto','µg/m³',0],['Ozono','µg/m³',0]];
      d.innerHTML=k.map(([n,u,c],i)=>`<dt>${n}${l[i]?` <small>${when(l[i].t)}</small>`:''}</dt><dd>${l[i]?l[i].v.toLocaleString('it-IT',{maximumFractionDigits:c})+' '+u:'non disponibile'}</dd>`).join('')});
  })}});

  // collegamenti diretti: ?strato=suolo, negozi, aria
  const q={suolo,negozi,aria}[new URLSearchParams(location.search).get('strato')];if(q&&!window.NOLOOP)q.set(true);
}
