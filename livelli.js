// Livelli di dati sugli stessi palazzi del gioco: classe energetica, abitanti, riscaldamento, piene del Molgora.
// Pannello, ricerca e scheda della vista dall'alto. I dati si caricano la prima volta che si sale.
const LIVELLI=(()=>{
  const el=(tag,props={},html)=>{const e=Object.assign(document.createElement(tag),props);if(html!=null)e.innerHTML=html;return e};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),num=n=>n.toLocaleString('it-IT'),pct=(a,b)=>Math.round(a/b*100);
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/(\d) ([a-z])\b/g,'$1$2').trim();
  const phone=()=>innerWidth<=760;

  /* ---- pagina ---- */
  document.head.append(el('link',{rel:'stylesheet',href:'livelli.css?v=scie'}));
  const root=el('div',{id:'livelli'},`
   <div id="lv-nomi" aria-hidden="true"></div>
   <div id="lv-qui" class="segno" hidden><svg viewBox="-20 -20 40 40"><path d="M0-16 11 12 0 6-11 12z" fill="#ffd23f" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/></svg><b>Sei qui</b></div>
   <div id="lv-meta" class="segno" hidden><svg viewBox="0 0 36 46"><path d="M18 44C18 44 33 27 33 17A15 15 0 1 0 3 17C3 27 18 44 18 44z" fill="#c7402d" stroke="#fff" stroke-width="3"/><circle cx="18" cy="17" r="5.5" fill="#fff"/></svg></div>
   <section id="lv-pan" aria-label="Dati e ricerca">
    <form id="lv-cerca"><input id="lv-q" list="lv-vie" autocomplete="off" enterkeyhint="search" aria-label="Cerca una via o un indirizzo" placeholder="Cerca una via o un civico"><datalist id="lv-vie"></datalist><button>Cerca</button></form>
    <p id="lv-msg" role="status"></p>
    <h2>Colora i palazzi</h2>
    <div class="scelte" id="lv-temi"></div><div class="scelte piccole" id="lv-voci"></div>
    <div id="lv-scala"></div><div id="lv-extra" hidden></div>
    <button type="button" id="lv-altro" aria-expanded="false">Altri dati, piene e fonti</button>
    <div id="lv-resto"><p id="lv-spiega"></p>
     <h2 id="lv-altri-t" hidden>Altri dati</h2><div class="scelte" id="lv-altri"></div>
     <h2>Piene del Molgora</h2><div class="scelte piccole" id="lv-piene"></div><p id="lv-acqua" role="status"></p>
     <details><summary>Come leggere questi dati</summary><ul id="lv-note"></ul></details>
     <details><summary>Fonti</summary><ul>
      <li>Attestati energetici: <a href="https://www.dati.lombardia.it/d/bbky-sde5">CENED+2, Regione Lombardia</a>, CC0.</li>
      <li>Abitanti: <a href="https://www.istat.it/notizia/dati-per-sezioni-di-censimento/">Istat, censimento permanente 2021</a>, CC BY 4.0.</li>
      <li>Impianti termici: <a href="https://www.dati.lombardia.it/">Regione Lombardia, catasto CURIT</a>, CC0.</li>
      <li>Aree allagabili: <a href="https://www.adbpo.it/">Autorità di bacino distrettuale del fiume Po</a>, CC BY 4.0, ritagliate sul comune.</li>
      <li>Foto aerea: <a href="https://geoportale.agea.gov.it/">AGEA 2024</a>, CC BY 4.0, rielaborata.</li>
      <li>Numeri civici: <a href="https://anncsu.open.agenziaentrate.gov.it/">ANNCSU</a> e OpenStreetMap. Controllo delle posizioni: <a href="https://www.agenziaentrate.gov.it/portale/web/guest/schede/fabbricatiterreni/consultazione-cartografia-catastale/servizio-consultazione-cartografia">cartografia catastale, Agenzia delle Entrate</a>, CC BY 4.0, e sezioni di censimento, Istat.</li>
      <li>Edifici e strade: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL. Altezze: <a href="https://www.geoportale.regione.lombardia.it/stato-database-topografici">Regione Lombardia</a>, CC BY 4.0.</li></ul></details></div>
   </section>
   <section id="lv-carta" aria-live="polite" hidden></section>
   <div id="lv-zoom"><button type="button" id="lv-piu" aria-label="Avvicina">+</button><button type="button" id="lv-meno" aria-label="Allontana">−</button><button type="button" id="lv-casa" aria-label="Tutto il comune"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
   <button type="button" id="lv-torna">Torna in strada</button>
   <div id="lv-fonte">© OpenStreetMap · Regione Lombardia · AGEA · Istat · AdB Po</div>`);
  const pill=el('div',{id:'lv-spia',hidden:true});document.body.append(root,pill);
  for(const a of root.querySelectorAll('a'))Object.assign(a,{target:'_blank',rel:'noopener'});

  /* ---- dati ---- */
  const script=src=>new Promise((ok,no)=>document.head.append(el('script',{src,onload:ok,onerror:no})));
  const box2=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return[a,b,c,d]};
  let E=null,S=null,Z=[],of=null,back=[],pins=[],asked=null,failed=false;
  const group=new Map(),few=new Set(),pinned=[];
  function load(){
    return asked||=Promise.all([script('energia/dati.js?v=1'),script('strati/dati.js?v=1')]).then(()=>{setup();ready()},()=>{asked=null;failed=true;$('lv-msg').textContent='I dati non si sono caricati. Controlla la connessione e riprova.'});
  }
  function setup(){
    E=ENERGIA;S=STRATI;Z=S.zone;failed=false;$('lv-msg').textContent='';
    if(S.edifici!=E.edifici.length)console.warn('strati/dati.js va rifatto: energia/dati.js è cambiato');
    // gli edifici dei dati e quelli del gioco vengono da due copie della stessa mappa: si riconoscono dalla pianta
    const shapes=E.edifici.map(([,f])=>{const p=pairs(f);return{p,bb:box2(p)}});of=new Int32Array(CASE.length).fill(-1);back=shapes.map(()=>[]);
    for(let i=2;i<CASE.length;i++){
      if(!CASE[i])continue;const p=CASE[i].p,[a,b,c,d]=box2(p),pts=[];for(let u=0;u<9;u++)for(let v=0;v<9;v++){const x=a+(c-a)*(u+.5)/9,z=b+(d-b)*(v+.5)/9;if(inPoly(x,z,p))pts.push([x,z])}
      let best=-1,most=pts.length*.4;
      shapes.forEach((s,k)=>{if(s.bb[0]>c||s.bb[2]<a||s.bb[1]>d||s.bb[3]<b)return;const n=pts.filter(q=>inPoly(q[0],q[1],s.p)).length;if(n>most){most=n;best=k}});
      of[i]=best;if(best>=0)back[best].push(i)}
    for(const g of E.gruppi)if(g.b!=null)group.set(g.b,g);for(const i of E.pochiEdifici)few.add(i);
    // civici certi con edificio incerto: spilli
    pins=E.gruppi.filter(g=>g.p);const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1);
    const ball=new THREE.InstancedMesh(new THREE.SphereGeometry(4.5,18,12),new THREE.MeshBasicMaterial({toneMapped:false}),pins.length),stem=new THREE.InstancedMesh(new THREE.CylinderGeometry(.5,.5,1,8),new THREE.MeshBasicMaterial({color:'#1d2433',toneMapped:false}),pins.length);
    pins.forEach((g,i)=>{const x=g.p[0]/10,z=g.p[1]/10;ball.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN,z),Q,one));stem.setMatrixAt(i,M.compose(new THREE.Vector3(x,PIN/2,z),Q,new THREE.Vector3(1,PIN,1)))});
    for(const m of[ball,stem]){m.frustumCulled=false;m.visible=false;scene.add(m);pinned.push(m)}
    zones();search();
  }
  const PIN=26;

  /* ---- temi ---- */
  const CL=['A4','A3','A2','A1','B','C','D','E','F','G'],COL=['#0b7a43','#1f9650','#4fae4e','#86c440','#c3d530','#f4dc2c','#f3b229','#ea8427','#dc4f2b','#b3202c'],DARK=i=>i<2||i>7?'#fff':'#1d2a2e';
  const FEW='#7f8a8e',NONE='#e9ebe6',WET='#2f86d6',INK=['#efdcec','#d5aacd','#b374ab','#874083','#561c55'],FIRE=['#fbe3bd','#f6bb72','#ea8a3c','#c55619','#7f2b0c'];
  const share=k=>z=>z.ab>=30?z[k]/z.ab*100:z.ab?null:undefined,heat=f=>z=>z.ris?f(z.ris):z.pochi?null:undefined,all=k=>S.tutti[k],T=()=>S.impianti.comune;
  const TEMI=[
   {id:'',n:'Come sono'},
   {id:'energia',n:'Energia'},
   {id:'abitanti',n:'Abitanti',col:INK,voci:[
    {n:'Quanti',f:z=>z.ab?z.ab/z.ha:undefined,at:[10,40,70,110],u:'',t:()=>'Abitanti per ettaro, cioè su un quadrato di 100 metri di lato.'},
    {n:'65 anni e più',f:share('anz'),at:[15,22,28,35],u:'%',t:()=>`Quota di chi ha almeno 65 anni. In tutto il comune: ${pct(all('anz'),all('ab'))}%.`},
    {n:'Fino a 14 anni',f:share('gio'),at:[8,12,15,19],u:'%',t:()=>`Quota di bambini e ragazzi fino a 14 anni. In tutto il comune: ${pct(all('gio'),all('ab'))}%.`}]},
   {id:'riscaldamento',n:'Riscaldamento',col:FIRE,voci:[
    {n:'Impianti vecchi',f:heat(r=>r.old/r.n*100),at:[25,32,40,50],u:'%',t:()=>`Quota di impianti installati nel ${S.oltre} o prima, quindi con 15 anni o più. In tutto il comune: ${pct(T().old,T().n)}%.`},
    {n:'Caldaie tradizionali',f:heat(r=>r.gas>=S.min?(1-r.cond/r.gas)*100:null),at:[30,45,55,65],u:'%',t:()=>`Quota di caldaie a metano non a condensazione, quelle che sprecano più calore. In tutto il comune: ${100-pct(T().cond,T().gas)}%.`}]}];
  const YEARS=[0,10,100,500],WORD={10:'Piena frequente: 1 probabilità su 10 ogni anno.',100:'Piena media: 1 probabilità su 100 ogni anno.',500:'Piena rara: 1 probabilità su 500 ogni anno.'};
  let theme=0,voice=0,flood=0,only=-1,sel=null,to=null;
  const step=(v,at)=>at.filter(a=>v>=a).length;
  const zoneColour=z=>{const t=TEMI[theme],v=t.voci[voice].f(z);return v===undefined?NONE:v===null?FEW:t.col[step(v,t.voci[voice].at)]};
  function colourOf(i){
    const e=of&&i>1?of[i]:-1;
    if(flood&&e>=0&&S.piena[e]&&S.piena[e]<=flood)return WET;
    if(!theme)return null;
    if(theme===1){const g=group.get(e);if(g)return only>=0&&g.m!==only?NONE:COL[g.m];return few.has(e)&&only<0?FEW:NONE}
    return e<0||S.sez[e]<0?NONE:zoneColour(Z[S.sez[e]]);
  }

  /* ---- zone e acqua a terra: si vedono dall'alto, in strada parlano solo i palazzi ---- */
  const V=new THREE.Vector3();let area=[],lines=null,water={},ring=null;
  function zones(){
    const shape=rings=>{const s=rings.map(r=>new THREE.Shape(pairs(r).map(q=>new THREE.Vector2(q[0],-q[1]))));s[0].holes=s.slice(1);return s[0]};
    const flat=(polys,color,opacity,y,o)=>{const m=new THREE.Mesh(new THREE.ShapeGeometry(polys.map(shape)).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));m.position.y=y;m.renderOrder=o;m.visible=false;scene.add(m);return m};
    const edge=(polys,y,color,opacity)=>{const v=[];for(const p of polys)for(const r of p){const q=pairs(r);q.forEach((a,i)=>{const b=q[(i+1)%q.length];v.push(a[0],y,a[1],b[0],y,b[1])})}
      const m=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false}));m.renderOrder=11;m.visible=false;scene.add(m);return m};
    area=Z.map(z=>flat(z.p,NONE,.4,.6,9));lines=edge(Z.flatMap(z=>z.p),.8,'#1d2433',.6);
    for(const y in S.acqua)water[y]=[flat(S.acqua[y].p,WET,.5,1,10),edge(S.acqua[y].p,1.2,'#0d4f8c',.95)];
    ring=edge([],1.5,'#ffd23f',1);
  }
  const within=(x,z,polys)=>polys.some(p=>inPoly(x,z,pairs(p[0]))&&!p.slice(1).some(r=>inPoly(x,z,pairs(r))));
  const zoneAt=(x,z)=>Z.findIndex(q=>within(x,z,q.p));

  function paint(){
    const lit=theme>0||flood>0,other=extra.find(o=>o.on&&!o.leggero);TINTE.paint(i=>colourOf(i));
    const air=VOLO.k>0,q=TEMI[theme];ground=extra.some(o=>o.on&&o.terra);FOTO.mode.y=(theme||ground?.72:flood?.35:0)*(air?1:.4);
    for(const o of extra)if(o.on)o.vedi?.(air);
    area.forEach((m,i)=>{m.visible=air&&!!q.voci;if(m.visible)m.material.color.set(zoneColour(Z[i]))});if(lines)lines.visible=air&&!!q.voci;
    for(const y in water)for(const m of water[y])m.visible=air&&+y===flood;
    if(ring){const p=sel&&sel.zone>=0&&q.voci?Z[sel.zone].p:null;ring.visible=air&&!!p;if(p){const v=[];for(const g of p)for(const r of g){const w=pairs(r);w.forEach((a,i)=>{const b=w[(i+1)%w.length];v.push(a[0],1.5,a[1],b[0],1.5,b[1])})}ring.geometry.dispose();ring.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3))}}
    const C=new THREE.Color();pinned.forEach(m=>m.visible=theme===1);
    if(theme===1&&pinned.length){pins.forEach((g,i)=>pinned[0].setColorAt(i,C.set(only>=0&&g.m!==only?'#b9c0bd':COL[g.m])));pinned[0].instanceColor.needsUpdate=true}
    pill.hidden=!(lit||other)||VOLO.k>0;
    if(lit)pill.innerHTML=`<span>${theme?esc(q.id==='energia'?'Classe energetica':q.n+': '+q.voci[voice].n.toLowerCase()):'Piena da '+flood+' anni'}</span>${theme?`<i>${(theme===1?COL:q.col).map(c=>`<b style="background:${c}"></b>`).join('')}</i>`:''}<button type="button">Spegni</button>`;
    else if(other)pill.innerHTML=`<span>${esc(other.nome)}</span><button type="button">Spegni</button>`;
    if(lit||other)pill.lastElementChild.onclick=()=>{for(const o of extra)if(o.on)o.set(false);rise(0);choose(0)};
    VOLO.redraw();
  }

  /* ---- pannello ---- */
  const press=(b,k)=>[...b.children].forEach((x,i)=>x.setAttribute('aria-pressed',i==k));
  const row=(b,names,f)=>{b.innerHTML=names.map(n=>`<button type="button">${n}</button>`).join('');[...b.children].forEach((x,i)=>x.onclick=()=>f(i))};
  const badge=i=>`<b class="cl" style="background:${COL[i]};color:${DARK(i)}">${CL[i]}</b>`;
  function choose(t,v=0){
    if(t&&!S){load().then(()=>S&&choose(t,v));$('lv-msg').textContent='Carico i dati…';return}
    if(t)bare();theme=t;voice=v;only=-1;const q=TEMI[t],w=q.voci&&q.voci[v];press($('lv-temi'),t);
    row($('lv-voci'),q.voci?q.voci.map(o=>o.n):[],i=>choose(t,i));press($('lv-voci'),v);
    if(t===1)classes();else $('lv-scala').innerHTML=w?`<div class="fasce">${q.col.map((c,i)=>`<span><i style="background:${c}"></i>${i?i<4?w.at[i-1]+'–'+w.at[i]+w.u:w.at[3]+w.u+'+':'<'+w.at[0]+w.u}</span>`).join('')}</div>`:'';
    $('lv-spiega').innerHTML=t===1?lead():w?w.t()+' In grigio scuro le zone con troppo pochi dati, in chiaro quelle senza.':'Palazzi, tetti e strade come nel gioco. Scegli un dato per colorarli.';
    root.classList.toggle('dati',t>0);if(sel)card();calm();paint();
  }
  // con i dati accesi passanti, traffico e pugni restano fuori anche in strada
  const lit=()=>theme>0||flood>0||extra.some(o=>o.on&&!o.leggero);
  const calm=()=>{if(VOLO.k===0&&!VOLO.flying)VOLO.hush(lit()||api.civic)};
  const lead=()=>{const n=E.validi,c=E.classi;return`<strong>${pct(c[7]+c[8]+c[9],n)} attestati su 100 sono in classe E, F o G</strong>, ${pct(c[0]+c[1]+c[2]+c[3],n)} su 100 in classe A. Il palazzo prende la classe mediana dei suoi attestati.<span class="chiave"><s style="background:${FEW}"></s>Meno di 3 attestati: la classe non si mostra</span><span class="chiave"><s style="background:${NONE}"></s>Nessun attestato abbinato</span><span class="chiave"><s class="tondo" style="background:#e0a21b"></s>Civico certo, palazzo no: colorato il punto</span>`};
  function classes(){
    $('lv-scala').innerHTML=`<div class="classi">${E.classi.map((n,i)=>`<button type="button" aria-pressed="false" aria-label="Classe ${CL[i]}, ${n} attestati: mostra solo questa" style="background:${COL[i]};color:${DARK(i)}">${CL[i]}<small>${n}</small></button>`).join('')}</div>`;
    const b=[...$('lv-scala').querySelectorAll('button')];b.forEach((x,i)=>x.onclick=()=>{only=only===i?-1:i;b.forEach((o,k)=>o.setAttribute('aria-pressed',k===only));const k=E.gruppi.filter(g=>g.m===i).length;$('lv-msg').textContent=only<0?'':k?`${k} ${k==1?'punto ha':'punti hanno'} ${CL[i]} come classe mediana.`:`Nessun punto ha ${CL[i]} come classe mediana.`;paint()});
  }
  function rise(k){
    if(k&&!S){load().then(()=>S&&rise(k));return}
    if(k)bare();flood=YEARS[k];press($('lv-piene'),k);const a=k&&S.acqua[flood];
    $('lv-acqua').innerHTML=a?`${WORD[flood]} Può coprire <strong>${num(Math.round(a.ha))} ettari, il ${pct(a.ha,S.ettari)}% del comune</strong>, ${a.edifici?`e raggiungere <strong>${num(a.edifici)} costruzioni</strong>, in blu: case, capannoni, stalle, vasche.`:'e non raggiunge costruzioni.'}`:'Scegli ogni quanti anni, in media, si ripete la piena.';
    calm();paint();
    if(k&&VOLO.k===1){const q=S.acqua[500].p.flatMap(p=>pairs(p[0])),[a,b,c,d]=box2(q);VOLO.go({x:(a+c)/2,z:(b+d)/2,d:Math.hypot(c-a,d-b)*(phone()?1.2:.8)})}
  }
  row($('lv-temi'),TEMI.map(t=>t.n),i=>choose(i));press($('lv-temi'),0);row($('lv-piene'),['Spento','10 anni','100 anni','500 anni'],rise);press($('lv-piene'),0);
  $('lv-spiega').textContent='Palazzi, tetti e strade come nel gioco. Scegli un dato per colorarli.';$('lv-acqua').textContent='Scegli ogni quanti anni, in media, si ripete la piena.';
  $('lv-altro').onclick=()=>{const u=root.classList.toggle('aperto');$('lv-altro').setAttribute('aria-expanded',u);$('lv-altro').textContent=u?'Chiudi':'Altri dati, piene e fonti'};
  $('lv-piu').onclick=()=>VOLO.zoom(.68);$('lv-meno').onclick=()=>VOLO.zoom(1.47);$('lv-casa').onclick=()=>{close();VOLO.home()};$('lv-torna').onclick=()=>VOLO.fall();

  function ready(){
    const I=S.impianti,F=I.fuori,o=Object.values(E.fuori).reduce((a,b)=>a+b,0),day=t=>new Date(t).toLocaleDateString('it-IT');
    $('lv-note').innerHTML=[`Energia: la Regione pubblica ${num(E.tot)} attestati per Cassina. Tolti quelli rifatti per la stessa unità ne restano ${num(E.validi)}. Sulla mappa ce ne sono ${num(E.mostrati)}: ${E.gruppi.length-pins.length} edifici e ${pins.length} civici. Altri ${num(E.pochi)} stanno in gruppi sotto i ${E.min} e non mostrano la classe. ${num(o)} non hanno un indirizzo collocabile con certezza, fra cui il nuovo complesso di via Mazzini depositato senza numero civico.`,
     'L’attestato si fa quando si vende, si affitta o si ristruttura. Non è un campione di tutte le case: non si può dire che la stessa quota valga per il comune intero.',
     'Il consumo è calcolato dal tecnico su un uso standard, non è la bolletta. Nello stesso palazzo gli appartamenti possono avere classi diverse.',
     'L’abbinamento usa i civici ufficiali, controllati con la strada, la sezione di censimento, le particelle del catasto e la capienza dell’edificio. Qualche errore può restare. L’archivio regionale precedente non riporta l’indirizzo e qui non c’è.',
     `Abitanti e riscaldamento: il colore è della zona di censimento intera, non del singolo palazzo. Sono ${Z.length} zone, ${Z.filter(z=>z.ab).length} con abitanti. Famiglie ed età si mostrano da 30 abitanti in su.`,
     `Il catasto regionale degli impianti ha ${num(I.archivio)} righe per Cassina. Qui contano solo i ${num(I.comune.n)} apparecchi che scaldano e che risultano controllati, o installati, dal ${S.controlli} in poi. Quelli più vecchi senza controlli recenti (${num(F['senza controlli recenti'])}) potrebbero essere già spenti. ${num(F['indirizzo non collocabile'])} non hanno un indirizzo collocabile con certezza. Un impianto può scaldare una casa o un condominio intero.`,
     'Le aree allagabili sono quelle ufficiali del piano alluvioni e riguardano solo il Molgora. Non dicono nulla su fognature, canali e temporali, né quanto sarebbe alta l’acqua. Una costruzione conta come raggiunta se almeno un decimo della sua pianta sta nell’area.',
     'Facciate, balconi e colori sono indicativi quasi ovunque: di vero ci sono pianta, posizione, altezza e, sui tetti, la foto aerea del 2024.',
     `Dati elaborati il ${day(E.fatto)} e il ${day(S.fatto)}.`].map(t=>`<li>${t}</li>`).join('');
  }

  /* ---- livelli aggiunti da altri file ---- */
  // LIVELLI.aggiungi({nome, punti:[{x,z,nome,scheda}], accendi, spegni}): un interruttore nel pannello; acceso, ogni punto
  // ha la sua etichetta sulla città e toccandolo si apre la scheda (HTML già sicuro, o funzione che lo restituisce).
  // Il resto è facoltativo, per chi disegna anche altro nella scena: accendi(riquadro) e spegni(), dove riquadro è lo spazio
  // nel pannello per comandi e legenda; vedi(inVolo) a ogni ridisegno; qui(x,z) aggiunge una riga alla scheda del punto
  // toccato; terra:true se colora il suolo, e allora non sta insieme a temi e piene. Dopo ogni cambiamento VOLO.redraw().
  // leggero:true se non è un dato sulla città: in strada restano passanti e traffico. Un punto con mobile:true si sposta
  // da solo, può avere una quota y e fa da segno al posto dello spillo; quando sparisce, LIVELLI.lost(punto).
  // disegna(flatten) dopo le etichette, a ogni ridisegno in volo.
  // Un livello aggiunto alla volta.
  const extra=[],bare=()=>{for(const o of extra)if(o.on&&o.terra)o.set(false)};
  function aggiungi(q){
    const b=el('button',{type:'button',textContent:q.nome}),box=$('lv-extra');b.setAttribute('aria-pressed',false);$('lv-altri').append(b);$('lv-altri-t').hidden=false;
    const o={...q,punti:q.punti||[],on:false,set(on){
      if(on===o.on)return;
      if(on){for(const p of extra)if(p!==o)p.set(false);if(o.terra){if(theme)choose(0);if(flood)rise(0)}}
      o.on=on;b.setAttribute('aria-pressed',on);for(const p of o.punti)if(p.el)p.el.hidden=true;if(sel&&sel.extra&&!on)close();
      box.innerHTML='';box.hidden=!on;if(on){if(root.classList.contains('aperto'))$('lv-altro').click();o.accendi?.(box);$('lv-pan').scrollTop=0}else o.spegni?.();if(sel)card();calm();paint()}};
    b.onclick=()=>o.set(!o.on);extra.push(o);return o;
  }

  /* ---- scheda del punto toccato ---- */
  const list=a=>'<dl>'+a.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')+'</dl>';
  function energyCard(g,e){
    if(!g)return few.has(e)?'<p>Meno di 3 attestati: la classe corrisponderebbe a una o due case precise, quindi non si mostra.</p>':'<p>Nessun attestato collegabile con certezza. Non vuol dire che consumi poco o tanto.</p>';
    const top=g.c?Math.max(...g.c):0;
    return`<div class="grande">${badge(g.m)}<span>Classe mediana di <strong>${g.n} attestati</strong>${g.ep!=null?`<br><small>Consumo mediano stimato ${num(g.ep)} kWh/m² l’anno, da fonti non rinnovabili</small>`:''}</span></div>`+
    (g.c?`<div class="barre">${g.c.map((n,i)=>`<div>${n||''}<i style="height:${n/top*54}px;background:${COL[i]}"></i>${CL[i]}</div>`).join('')}</div><p><small>Attestati depositati ${g.y[0]==g.y[1]?'nel '+g.y[0]:`tra il ${g.y[0]} e il ${g.y[1]}`}.${g.c[0]+g.c[1]+g.c[2]+g.c[3]>=3&&g.c[8]+g.c[9]>=3?' Classi molto distanti: possono convivere attestati di prima e dopo i lavori.':''}</small></p>`:'<p><small>Con meno di 5 attestati si mostra solo la classe mediana.</small></p>')+
    (g.p?'<p><small>Il civico è certo, ma può servire più palazzi: il colore sta sul punto.</small></p>':'');
  }
  function zoneCard(i){
    if(i<0)return'<p>Fuori dalle zone di censimento del comune.</p>';const q=Z[i],r=q.ris;
    return TEMI[theme].id==='abitanti'?(q.ab?list([['Abitanti della zona, 2021',q.ab<30?'meno di 30':num(q.ab)],...(q.ab>=30?[['Famiglie',num(q.fam)],['Fino a 14 anni',pct(q.gio,q.ab)+'%'],['65 anni e più',pct(q.anz,q.ab)+'%']]:[]),['Per ettaro',q.ab/q.ha<1?'meno di 1':num(Math.round(q.ab/q.ha))]]):'<p>Nessun abitante registrato in questa zona.</p>')
    :r?list([['Impianti controllati nella zona',num(r.n)],[`Installati nel ${S.oltre} o prima`,pct(r.old,r.n)+'%'],['Anno di installazione tipico',r.anno],['Caldaie a metano',num(r.gas)],['di cui a condensazione',num(r.cond)],...(r.legna?[['A legna o pellet',num(r.legna)]]:[]),...(r.pompe?[['Pompe di calore',num(r.pompe)]]:[]),...(r.gasolio?[['A gasolio o GPL',num(r.gasolio)]]:[])]):q.pochi?`<p>Meno di ${S.min} impianti: i numeri non si mostrano, per non indicare case precise.</p>`:'<p>Nessun impianto collocato in questa zona.</p>';
  }
  const facing=()=>Math.atan2(-Math.sin(VOLO.look.az),-Math.cos(VOLO.look.az));
  function card(){
    const c=$('lv-carta'),own=sel&&sel.extra;c.hidden=!sel;root.classList.toggle('scheda',!!sel);to=null;if(!sel)return;
    const {x,z,e,g}=sel;to=own&&own.mobile?null:VOLO.spot(x,z,facing());const w=where(x,z),far=to?Math.hypot(to.x-x,to.z-z):0;
    const y=flood&&S?(e>=0?S.piena[e]:[10,100,500].find(y=>within(x,z,S.acqua[y].p))||0):null;
    c.innerHTML=`<button class="x" type="button" aria-label="Chiudi la scheda">×</button><h2>${esc(own?own.nome:g?g.a:e!==-1||sel.house?(to&&to.name?'Edificio in '+to.name:'Edificio'):w?w[0]:to&&to.name?'Vicino a '+to.name:'Punto scelto')}</h2>`+
     (own?typeof own.scheda=='function'?own.scheda():own.scheda||'':theme===1?energyCard(g,e):theme?zoneCard(sel.zone):'')+(own?'':extra.map(o=>o.on&&o.qui?o.qui(x,z)||'':'').join(''))+(y!==null?`<p class="acqua">${e>=0?'Questo edificio':'Questo punto'} ${y?`può essere raggiunto da una piena del Molgora di quelle che tornano in media ogni ${y} anni.`:'sta fuori dalle aree allagabili del Molgora.'}</p>`:'')+
     (to?`<button type="button" id="lv-scendi">${D?'Vai qui in auto':'Scendi qui'}</button>${far>25?`<p><small>Si arriva a ${num(Math.round(far/5)*5)} metri dal punto scelto${to.name?', in '+esc(to.name):''}.</small></p>`:''}`:'');
    c.scrollTop=0;c.querySelector('.x').onclick=()=>close();const b=$('lv-scendi');if(b)b.onclick=()=>VOLO.fall(to);
  }
  function select(x,z,e=-1,g=null,extra=null,house=false){sel={house,x,z,e,g,extra,zone:S?e>=0&&S.sez[e]>=0?S.sez[e]:zoneAt(x,z):-1};card();paint()}
  function close(){if(!sel)return false;sel=null;card();paint();return true}
  const flatten=(x,y,z)=>{V.set(x,y,z).project(cam);return V.z<1&&V.z>-1?[(V.x+1)/2*tela.w,(1-V.y)/2*tela.h]:null};
  // il raggio scende dalla quota dei tetti a terra: il primo palazzo che incontra è quello toccato
  function tap(X,Y){
    for(const o of extra)if(o.on)for(const p of o.punti){const q=p.at;if(q&&Math.abs(q[0]-X)<Math.max(24,p.nome.length*4)&&Math.abs(q[1]-Y)<(p.moved?13:22))return select(p.x,p.z,-1,null,p)}
    if(theme===1){let b=24,hit=null;for(const g of pins){const q=flatten(g.p[0]/10,PIN,g.p[1]/10);if(!q)continue;const d=Math.hypot(q[0]-X,q[1]-Y);if(d<b){b=d;hit=g}}if(hit)return select(hit.p[0]/10,hit.p[1]/10,-1,hit)}
    const {dir,t,x,z}=VOLO.ground(X,Y),p=cam.position,from=dir.y<0?Math.max(0,(p.y-45)/-dir.y):0;
    for(let s=from;s<t;s+=.8){const a=p.x+dir.x*s,b=p.z+dir.z*s,h=p.y+dir.y*s,q=VOLO.near(a,b).find(q=>h<q.h&&inPoly(a,b,q.p));
      if(q){const e=of?of[q.b.own]:-1;return select(a,b,e,e>=0?group.get(e)||null:null,null,true)}}
    if(!inPoly(x,z,COMUNE_BOUND))return close();select(x,z);
  }

  /* ---- ricerca ---- */
  const ways={},book=[];
  for(const r of ALL_ROADS)if(r.n>=0)(ways[MAP.names[r.n]]??=[]).push(...r.p);
  for(const [n,x,z]of VOLO.places)ways[n]??=[[x,z]];
  const names=()=>{$('lv-vie').innerHTML=[...Object.keys(ways),...book.map(b=>b.k)].sort().map(n=>`<option value="${esc(n)}">`).join('')};names();
  function search(){for(const g of E.gruppi)for(const s of g.a.split('; ')){const m=s.match(/^(.*?) (\d.*)$/);if(m)for(const n of m[2].split(', '))book.push({k:m[1]+' '+n,t:norm(m[1]+' '+n),g})}names()}
  $('lv-cerca').onsubmit=e=>{
    e.preventDefault();const q=norm($('lv-q').value);if(!q)return;$('lv-q').blur();const w=q.split(' '),n=w.find(x=>/^\d/.test(x)),msg=t=>$('lv-msg').textContent=t;
    if(n){const r=book.find(b=>b.t===q)||book.find(b=>{const t=b.t.split(' ');return t.at(-1)===n&&w.every(x=>t.includes(x)||/^(via|viale|vicolo|piazza)$/.test(x))});
      if(r){const g=r.g;msg('');if(theme!==1)choose(1);let x,z;if(g.p)[x,z]=[g.p[0]/10,g.p[1]/10];else{const p=pairs(E.edifici[g.b][1]);[x,z]=centroid(p)}select(x,z,g.b??-1,g);VOLO.go({x,z,d:150});return}}
    const words=w.filter(x=>!/^\d/.test(x)),k=words.length&&Object.keys(ways).filter(k=>{const t=norm(k).split(' ');return words.every(x=>t.includes(x))}).sort((a,b)=>a.length-b.length)[0];
    if(!k)return msg('Non trovo questo posto a Cassina.');
    msg(n?`${k}: per il civico ${n} non c’è un dato energetico da mostrare. Ti porto sulla via.`:'');
    const p=ways[k],c=centroid(p),m=p.reduce((b,q)=>Math.hypot(q[0]-c[0],q[1]-c[1])<Math.hypot(b[0]-c[0],b[1]-c[1])?q:b);select(m[0],m[1]);VOLO.go({x:m[0],z:m[1],d:240});
  };

  /* ---- nomi e segni sopra la scena ---- */
  const tags=[...VOLO.places.map(([t,x,z])=>({t,x,z,c:''})),...Object.entries(ways).filter(([n,p])=>p.length>1&&!VOLO.places.some(q=>q[0]===n)).map(([t])=>{let best=null,most=0;for(const r of ALL_ROADS)if(r.n>=0&&MAP.names[r.n]===t){let l=0;for(let i=1;i<r.p.length;i++)l+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1]);if(l>most){most=l;const i=r.p.length>>1;best=[(r.p[i][0]+r.p[i-1][0])/2,(r.p[i][1]+r.p[i-1][1])/2]}}return{t,l:most,x:best[0],z:best[1],c:'via'}}).sort((a,b)=>b.l-a.l)];
  function draw(){
    const d=VOLO.look.d,used=[],me=flatten(P.x,1,P.z);if(me&&!api.civic)used.push([me[0],me[1]+8,36],[me[0],me[1]+26,36]);
    for(const o of extra)if(o.on)for(const p of o.punti){const q=flatten(p.x,p.y??8,p.z),w=p.nome.length*4+10;
      if(!p.el){p.el=el('span',{className:'punto',textContent:p.nome});$('lv-nomi').append(p.el)}p.el.hidden=!q;p.at=q;p.moved=false;if(q){
        // due etichette vicine: la seconda sale
        for(const r of o.punti){if(r===p)break;if(r.at&&Math.abs(r.at[1]-q[1])<25&&Math.abs(r.at[0]-q[0])<(r.nome.length+p.nome.length)*4+16){q[1]=r.at[1]-26;p.moved=r.moved=true}}
        used.push([q[0],q[1],w]);if(p.mobile)used.push([q[0],q[1]+24,w]);p.el.style.transform=`translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`}}
    for(const n of tags){let yes=n.c?d<750&&d>45:d>200&&d<9000;if(yes){const q=flatten(n.x,n.c?1:14,n.z),w=n.t.length*3.7+8;yes=!!q&&q[0]>w&&q[0]<tela.w-w&&q[1]>10&&q[1]<tela.h-14&&!used.some(u=>Math.abs(u[0]-q[0])<u[2]+w&&Math.abs(u[1]-q[1])<20);
      if(yes){used.push([q[0],q[1],w]);if(!n.el){n.el=el('span',{className:n.c,textContent:n.t});$('lv-nomi').append(n.el)}n.el.style.transform=`translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`}}if(n.el)n.el.hidden=!yes}
    const a=flatten(P.x,1,P.z),b=a&&flatten(P.x+Math.sin(P.h)*4,1,P.z+Math.cos(P.h)*4),h=$('lv-qui');h.hidden=!a||api.civic;if(a){h.style.transform=`translate(${a[0]}px,${a[1]}px)`;if(b)h.firstElementChild.style.transform=`rotate(${Math.atan2(b[0]-a[0],a[1]-b[1])}rad)`}
    if(sel&&sel.extra&&sel.extra.mobile){sel.x=sel.extra.x;sel.z=sel.extra.z}
    const c=sel&&flatten(sel.x,1,sel.z),m=$('lv-meta');m.hidden=!c||!!(sel.extra&&sel.extra.mobile);if(c)m.style.transform=`translate(${c[0]}px,${c[1]}px)`;
    for(const o of extra)if(o.on)o.disegna?.(flatten);
  }
  const show=()=>{root.classList.add('su');paint()},hide=()=>{root.classList.remove('su');sel=null;card();requestAnimationFrame(()=>requestAnimationFrame(paint))};

  const api={load,match:i=>of?of[i]:-1,flood:rise,show,hide,draw,tap,close,choose,paint,civic:false,aggiungi,select,lost(p){if(sel&&sel.extra===p)close()},get lit(){return lit()},get theme(){return TEMI[theme].id}};
  return api;
})();
// Arrivo da un collegamento alla mappa: ?strato=energia, abitanti, riscaldamento o piene. Si parte in volo, con i dati
// accesi, e per tutta la visita restano fuori passanti, traffico e pugni
{const q=new URLSearchParams(location.search).get('strato');
 if(q!==null&&!window.NOLOOP){LIVELLI.civic=true;begin();VOLO.rise(true);LIVELLI.load().then(()=>q==='piene'?LIVELLI.flood(2):LIVELLI.choose(Math.max(0,['','energia','abitanti','riscaldamento'].indexOf(q))))}}
