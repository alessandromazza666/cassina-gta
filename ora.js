// L'ora, la luce e il meteo veri di Cassina. Il sole e la luna stanno dove sono adesso, calcolati da data, ora e
// posizione; nebbia, pioggia, neve e nubi basse vengono dalle osservazioni dell'aeroporto di Linate (10 km), le nuvole
// medie e alte dalla previsione di MET Norway corretta con quello che vede il satellite Meteosat. Se le fonti tacciono il cielo resta sereno ed è scritto: non si inventa il tempo.
// Per guardare un altro momento: ?ora=2026-06-21T18:30 (o solo ?ora=18:30) e &meteo=sereno, velato, nuvoloso, coperto, nebbia, pioggia, neve.
// Qui stanno i conti e i valori; li leggono luci, cielo, materiali, acqua, piante e auto. Va caricato prima di materials.js.
const ORA=(()=>{
  const LAT=45.5203,LON=9.363051,deg=Math.PI/180,V=(...a)=>new THREE.Vector3(...a),lim=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
  const soft=(a,b,v)=>{const t=lim((v-a)/(b-a));return t*t*(3-2*t)};
  const ask=new URLSearchParams(location.search);

  /* ---- che ora è ---- */
  const inRome=(t,o)=>new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',...o}).format(t);
  // un'ora scritta senza fuso è l'ora di Cassina, anche se chi gioca è altrove
  function rome(s){
    const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome'}).format(Date.now()),u=Date.parse((s.includes('T')?s:day+'T'+s.padStart(5,'0'))+(s.length>16?'':':00')+'Z');
    if(!isFinite(u))return NaN;const p=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',dateStyle:'short',timeStyle:'medium'}).format(u);
    return u-(Date.parse(p.replace(' ','T')+'Z')-u);
  }
  const wanted=ask.get('ora')?rome(ask.get('ora')):NaN,shift=isFinite(wanted)?wanted-Date.now():0,now=()=>Date.now()+shift;
  const hour=t=>{const [h,m]=inRome(t,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).split(':').map(Number);return h+m/60};

  /* ---- sole e luna: formule astronomiche a bassa precisione, errore di pochi centesimi di grado per il sole ---- */
  // az: gradi da nord in senso orario; el: altezza sull'orizzonte, con la rifrazione dell'aria
  const days=t=>t/864e5+2440587.5-2451545,OBL=23.4397*deg;
  function place(d,ra,dec){
    const H=(280.4606+360.9856474*d+LON)*deg-ra,f=LAT*deg,sinEl=Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(H);
    let el=Math.asin(sinEl)/deg;if(el>-1)el+=1.02/Math.tan((el+10.3/(el+5.11))*deg)/60;
    return{el,az:(Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(f)-Math.tan(dec)*Math.cos(f))/deg+540)%360};
  }
  const equator=(l,b)=>[Math.atan2(Math.sin(l)*Math.cos(OBL)-Math.tan(b)*Math.sin(OBL),Math.cos(l)),Math.asin(Math.sin(b)*Math.cos(OBL)+Math.cos(b)*Math.sin(OBL)*Math.sin(l))];
  function sunAt(t){const d=days(t),M=(357.529+.98560028*d)*deg,l=(280.459+.98564736*d+1.915*Math.sin(M)+.02*Math.sin(2*M))*deg;return{...place(d,...equator(l,0)),l}}
  function moonAt(t){
    const d=days(t),M=(134.963+13.064993*d)*deg,F=(93.272+13.22935*d)*deg,s=sunAt(t),D=(218.316+13.176396*d)*deg-s.l,Ms=(357.529+.98560028*d)*deg;
    const l=(218.316+13.176396*d+6.289*Math.sin(M)+1.274*Math.sin(2*D-M)+.658*Math.sin(2*D)-.186*Math.sin(Ms))*deg,b=5.128*Math.sin(F)*deg,p=place(d,...equator(l,b));
    return{...p,el:p.el-.95*Math.cos(p.el*deg),luce:(1-Math.cos(b)*Math.cos(l-s.l))/2};
  }
  // nel gioco x va a est e z a sud
  const toward=(p,o=V())=>o.set(Math.sin(p.az*deg)*Math.cos(p.el*deg),Math.sin(p.el*deg),-Math.cos(p.az*deg)*Math.cos(p.el*deg));
  // alba e tramonto del giorno, cercati sul bordo superiore del sole
  function edges(t){
    const start=t-hour(t)*36e5,out=[],up=t=>sunAt(t).el>-.27;
    for(let k=1;k<=48;k++){let a=start+(k-1)*18e5,b=a+18e5;const was=up(a);if(was===up(b))continue;while(b-a>5e3){const m=(a+b)/2;up(m)===was?a=m:b=m}out.push(b)}
    return out;
  }

  /* ---- meteo ---- */
  const CLEAR={basse:0,medie:0,alte:0,vista:1e4,pioggia:0,neve:0,bagnato:0,manto:0,vento:1.5,da:270,temp:null,nome:'sereno'};
  const FINTI={sereno:{},velato:{alte:1,nome:'velato'},nuvoloso:{basse:.35,medie:.6,alte:.5,nome:'nuvoloso'},coperto:{basse:1,nome:'coperto'},nebbia:{basse:.3,vista:180,nome:'nebbia'},pioggia:{basse:1,vista:6e3,pioggia:.65,bagnato:1,vento:4,nome:'pioggia'},neve:{basse:1,vista:2500,neve:.6,manto:.8,vento:1,nome:'neve'}};
  const fake=FINTI[ask.get('meteo')];
  let W={...CLEAR,...fake},known=!!fake||shift?'finto':'',C=null,M=null,S=null;
  const get=async(u,f)=>{const r=await fetch(u,{signal:AbortSignal.timeout?.(15000)});if(!r.ok)throw Error(r.status);return r[f]()};
  // bollettino di aeroporto: si legge solo l'osservazione, non la tendenza che segue
  function metar(line){
    const [,when,text]=line.split(','),t=Date.parse(when.replace(' ','T')+'Z'),s=(text||'').split(/ (?:TEMPO|BECMG|NOSIG|RMK)\b/)[0].split(' ').slice(2),o={t,vista:null,basse:null,medie:0,pioggia:0,neve:0,tuono:false,drizzle:false};
    if(!isFinite(t)||s.includes('NIL')||!s.length)return null;
    for(const w of s){let m;
      if(w==='CAVOK'){o.vista=1e4;o.chiaro=true}
      else if(/^(NSC|NCD|SKC|CLR)$/.test(w))o.chiaro=true;
      else if(o.vista==null&&/^\d{4}(NDV)?$/.test(w))o.vista=w.startsWith('9999')?1e4:+w.slice(0,4);
      else if(m=w.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/)/)){const n=+m[2]>65?'medie':'basse';o[n]=Math.max(o[n]||0,{FEW:.2,SCT:.42,BKN:.75,OVC:1,VV:1}[m[1]])} // quota in centinaia di piedi
      else if(m=w.match(/^(\d{3}|VRB)(\d\d)(?:G\d\d)?KT$/)){o.vento=+m[2]*.514;if(m[1]!=='VRB')o.da=+m[1]}
      else if(m=w.match(/^(-|\+)?((?:MI|BC|PR|DR|BL|SH|TS|FZ)*)((?:DZ|RA|SN|SG|PL|GR|GS)+)$/)){
        const k=(m[1]==='-'?.35:m[1]?1:.65)*(/^DZ$/.test(m[3])?.5:1);if(/SN|SG|PL/.test(m[3]))o.neve=k;if(/DZ|RA|GR|GS/.test(m[3]))o.pioggia=k;o.drizzle=m[3]==='DZ';if(/TS/.test(m[2]))o.tuono=true}
      else if(w==='TS')o.tuono=true;
    }
    return o.vista==null?null:o;
  }
  const NORD='https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=45.52&lon=9.363'; // il browser la tiene fino alla scadenza data dalla fonte
  const LINATE='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=LIML&data=metar&hours=6&tz=UTC&format=onlycomma&report_type=3&report_type=4';
  // Satellite Meteosat, ogni 15 minuti, anche di notte: quanta parte del cielo attorno a Cassina (18 km) è coperta e a che
  // quota sta la cima delle nuvole. Il colore della quota si legge con la scala della loro legenda.
  const SAT=(l,t)=>`https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.1.1&request=GetMap&layers=msg_fes:${l}&styles=&srs=EPSG:4326&bbox=9.25,45.44,9.48,45.6&width=12&height=12&format=image/png&time=${new Date(t).toISOString().slice(0,19)}Z`;
  const QUOTE=[[320,0,0,0],[800,53,23,0],[1280,105,45,5],[1990,153,21,108],[2535,192,0,192],[3210,96,0,224],[3755,4,1,253],[4720,0,92,255],[5455,0,169,255],[6195,0,244,255],[6450,0,248,226],[6930,0,224,128],[7445,0,198,27],[8150,60,206,0],[8860,125,223,0],[9565,190,238,0],[10110,254,251,0],[11105,254,152,0],[12070,254,53,0],[12580,254,3,0],[13200,204,84,84],[14000,169,169,169],[15500,243,243,243]];
  async function pixels(u){const b=await createImageBitmap(await get(u,'blob')),c=document.createElement('canvas');c.width=b.width;c.height=b.height;const g=c.getContext('2d');g.drawImage(b,0,0);return g.getImageData(0,0,b.width,b.height).data}
  function sky(mask,top){
    let si=0,no=0;const q=[];
    for(let i=0;i<mask.length;i+=4){const [r,g,b]=mask.subarray(i,i+3);if(r>200&&g>200&&b>200){si++;
        if(top&&top[i+3]>200)q.push(QUOTE.reduce((m,s)=>{const d=Math.hypot(s[1]-top[i],s[2]-top[i+1],s[3]-top[i+2]);return d<m[0]?[d,s[0]]:m},[1e9,0])[1])}
      else if(r<60&&(g>150||b>200))no++}
    if((si+no)*8<mask.length)return null; // meno di metà dell'area letta: non vale
    return{coperto:si/(si+no),quota:q.length?q.sort((a,b)=>a-b)[q.length>>1]:null};
  }
  async function satellite(){
    const t=Math.floor((Date.now()-15e5)/9e5)*9e5;if(S?.t===t)return S;
    const [a,b]=await Promise.allSettled([pixels(SAT('clm',t)),pixels(SAT('cth',t))]);if(a.status!=='fulfilled')return null;
    const s=sky(a.value,b.value);return s&&{...s,t};
  }
  // f: parte coperta vista dal satellite. Corregge la previsione nello strato della quota vista; sulle basse decide Linate, se c'è
  function correct(w,s,low){
    const f=s.coperto,tot=1-(1-w.basse)*(1-w.medie)*(1-w.alte);
    if(tot<f-.1){if(s.quota==null||s.quota>6500)w.alte=Math.max(w.alte,f);else if(s.quota>2000)w.medie=Math.max(w.medie,f);else w.basse=Math.max(w.basse,low==null?f:Math.min(f,low+.15))}
    else if(tot>f+.15){w.medie=Math.min(w.medie,f);w.alte=Math.min(w.alte,f+.15);if(low==null)w.basse=Math.min(w.basse,f+.1)} // i veli sottili dal satellite possono sfuggire
  }
  async function refresh(){
    const [a,b,c]=await Promise.allSettled([get(NORD,'json'),get(LINATE,'text'),satellite()]);if(c.value)S=c.value;
    if(a.status==='fulfilled')M=a.value.properties.timeseries;
    if(b.status==='fulfilled'){const l=b.value.trim().split('\n').slice(1).map(metar).filter(Boolean).sort((p,q)=>q.t-p.t);if(l.length)C=l}
    blend();
  }
  function blend(){
    const t=Date.now(),w={...CLEAR};let src='';
    const i=M?M.findLastIndex(q=>Date.parse(q.time)<=t):-1;
    if(i>=0&&t-Date.parse(M[i].time)<36e5&&M[i+1]){
      const p=M[i].data,A=p.instant.details,B=M[i+1].data.instant.details,k=(t-Date.parse(M[i].time))/36e5,v=n=>mix(A[n]??0,B[n]??A[n]??0,k),mm=p.next_1_hours?.details?.precipitation_amount||0,sym=p.next_1_hours?.summary?.symbol_code||'';
      w.basse=v('cloud_area_fraction_low')/100;w.medie=v('cloud_area_fraction_medium')/100;w.alte=v('cloud_area_fraction_high')/100;
      w.vista=v('fog_area_fraction')>50?300:1e4;w.temp=v('air_temperature');w.vento=v('wind_speed');w.da=A.wind_from_direction??270;
      const q=mm>.05?lim(.25+mm*.25):0;if(/snow|sleet/.test(sym))w.neve=q;else w.pioggia=q;w.tuono=/thunder/.test(sym);src='previsto'}
    // quello che si vede da Linate vale più della previsione
    const o=C&&t-C[0].t<75*6e4?C[0]:null;let low=null;
    if(o){
      w.vista=o.vista;w.pioggia=o.pioggia;w.neve=o.neve;w.tuono=o.tuono;w.drizzle=o.drizzle;if(o.vento!=null)w.vento=o.vento;if(o.da!=null)w.da=o.da;
      if(o.basse!=null)w.basse=o.basse>=.75?Math.max(w.basse,o.basse):lim(w.basse,o.basse-.1,o.basse+.15);
      // "nessuna nube" vuol dire sotto i 1500 metri: delle nuvole più alte il bollettino tace, e non vanno tolte
      else if(o.chiaro||o.medie)w.basse=Math.min(w.basse,.1);
      w.medie=Math.max(w.medie,o.medie);if(o.basse!=null||o.chiaro||o.medie)low=w.basse;src='osservato'}
    if(S&&t-S.t<75*6e4&&src)correct(w,S,low);
    if(C){const l=C.filter(q=>t-q.t<2.2*36e5),n=C.filter(q=>t-q.t<6*36e5);w.bagnato=lim(Math.max(...l.map(q=>q.pioggia>0?1-(t-q.t)/36e5/3:0),0));w.manto=(w.temp??2)<1.5?lim(n.filter(q=>q.neve>0).length/6):0}
    if(w.pioggia)w.bagnato=1;
    if(w.pioggia||w.neve)w.basse=Math.max(w.basse,.85);
    const tot=1-(1-w.basse)*(1-w.medie);
    w.nome=w.tuono?'temporale':w.neve?'neve':w.pioggia?w.drizzle?'pioviggine':w.pioggia<.45?'pioggia debole':w.pioggia>.9?'pioggia forte':'pioggia':w.vista<1000?'nebbia':w.vista<5000?'foschia':tot>.88?'coperto':tot>.55?'nuvoloso':w.alte>.6?'velato':tot>.2||w.alte>.3?'poco nuvoloso':'sereno';
    known=src;W=src?w:{...CLEAR};
  }

  /* ---- dalla posizione del sole e dal tempo ai valori della luce ---- */
  const col=h=>new THREE.Color(h),lin=(...a)=>new THREE.Color(...a);
  // altezza del sole: colore e forza del sole, del cielo che illumina, dell'orizzonte; moltiplicatore dell'aria; nuvole; alone; quantità di giorno
  const KEYS=[
    [-16,'#ff8436',0,'#8fa6dc',.28,'#10182b',[.06,.036,.032],[.03,.03,.042],0,.035],
    [-8,'#ff8436',0,'#7f97d6',.36,'#2a3654',[.16,.125,.2],[.07,.07,.11],.12,.12],
    [-3,'#ff8436',0,'#a3b0da',.64,'#94727c',[.5,.4,.5],[.42,.27,.3],.55,.38],
    [0,'#ff8436',.45,'#b2bede',.86,'#d8957a',[.82,.68,.7],[.92,.54,.42],.95,.6],
    [4,'#ffa45c',1.9,'#b6c8ea',1.08,'#efb48c',[1,.9,.9],[1,.8,.64],1,.84],
    [12,'#ffc98c',3.1,'#b9d0f0',1.24,'#ebcdaf',[1,.98,.98],[1,.94,.86],1,.97],
    [25,'#ffe2b8',3.6,'#bcd5f5',1.36,'#d3dde6',[1,1,1],[1,1,1.02],1,1],
    [60,'#fff2dc',3.9,'#bfd8f7',1.45,'#c4daee',[1,1,1],[1,1.02,1.06],1,1]].map(([el,s,si,h,hi,f,a,n,g,d])=>({el,sole:col(s),soleI:si,cielo:col(h),cieloI:hi,basso:col(f),aria:lin(...a),nube:lin(...n),alone:g,giorno:d}));
  // La luce di prima, fine pomeriggio sereno: resta per la vista dall'alto e i dati sui palazzi, che al buio non si leggono
  const REF={dir:V(-95,95,60).normalize(),sole:col('#ffd9a0'),soleI:3.7,cielo:col('#b9d2f2'),cieloI:1.32,terra:col('#a08a6c'),basso:col('#f3c79a'),aria:lin(1,1,1),nube:lin(1,1,1),scura:lin(1,1,1),alone:1,giorno:1,
    near:130,far:430,forza:1,coperto:.42,medie:0,velo:.25,veloGiu:0,grigio:0,foschia:0,lampioni:0,stelle:0,luna:0,bagnato:0,manto:0,pioggia:0,neve:0,stanzaT:.45,stanzaS:.8,stanzaL:1};
  const REAL={dir:V(),sole:col(0),cielo:col(0),terra:col(0),basso:col(0),aria:lin(),nube:lin(),scura:lin()},NOW={dir:V(),sole:col(0),cielo:col(0),terra:col(0),basso:col(0),aria:lin(),nube:lin(),scura:lin()};
  // Le soglie del disegno per coprire davvero una certa parte di cielo, misurate sulla trama di sky.js
  const table=(l,x)=>{const i=lim(l.findIndex(p=>p[0]>=x),1,l.length-1),[a,p]=l[i-1],[b,q]=l[i];return mix(p,q,lim((x-a)/(b-a)))};
  const CUMULI=[[0,0],[.02,.168],[.08,.252],[.2,.336],[.28,.378],[.376,.42],[.474,.461],[.578,.503],[.675,.544],[.767,.586],[.853,.627],[.91,.669],[.95,.71],[1,1]];
  const STRATI=[[0,.95],[.02,.75],[.1,.657],[.2,.603],[.3,.562],[.4,.53],[.5,.499],[.6,.469],[.7,.436],[.8,.397],[.9,.344],[.98,.263],[1,.05]];
  const grey=lin(),MOON=col('#a9bfe8'),GLOW=lin(.047,.037,.027);
  function real(t,w,o){
    const s=sunAt(t),m=moonAt(t),i=lim(KEYS.findIndex(k=>k.el>=s.el),1,KEYS.length-1),K=s.el>=60?[KEYS.at(-1),KEYS.at(-1)]:[KEYS[i-1],KEYS[i]],k=s.el>=60?0:lim((s.el-K[0].el)/(K[1].el-K[0].el));
    for(const n of['sole','cielo','basso','aria','nube'])o[n].copy(K[0][n]).lerp(K[1][n],k);
    for(const n of['soleI','cieloI','alone','giorno'])o[n]=mix(K[0][n],K[1][n],k);
    const tl=soft(.35,1,w.basse),tm=soft(.3,1,w.medie),thick=1-(1-tl)*(1-.8*tm)*(1-.15*soft(.5,1,w.alte)),fog=1-soft(500,3500,w.vista),veil=Math.max(thick,fog),d=o.giorno;
    o.veri={sole:s,luna:m};o.forza=(1-.97*tl)*(1-.88*tm)*(1-.95*fog)*(1-.35*w.alte);
    o.lampioni=1-soft(-3,1+2*veil,s.el);
    // sotto i 3 gradi le ombre non si allungano più: attraverserebbero mezzo paese
    toward({az:s.az,el:Math.max(s.el,3)},o.dir);
    if(s.el<-5&&m.el>2){toward({az:m.az,el:Math.max(m.el,8)},o.dir);o.sole.copy(MOON);o.soleI=.34*m.luce*soft(-5,-10,s.el)*soft(2,12,m.el)}
    o.soleI*=o.forza;o.luna=m.el>-1?1-soft(.1,.8,d)*.75:0;o.stelle=(1-soft(.05,.3,d))*(1-tl)*(1-fog)*(1-.6*w.alte);
    // il grigio delle nuvole e della nebbia; di notte ci si riflettono i lampioni
    grey.setRGB(.56,.6,.65).multiplyScalar(d*(1-.3*(w.pioggia>.5)*thick)).add(lin(GLOW.r,GLOW.g,GLOW.b).multiplyScalar(o.lampioni));
    o.basso.lerp(grey,Math.max(.92*thick,fog));o.cielo.lerp(lin(.72,.77,.83),.85*veil);o.cieloI*=1+.12*veil-.25*(w.pioggia>.5);
    o.nube.multiplyScalar(1-.42*thick);o.scura.copy(o.nube).multiplyScalar(1-.1*thick);if(d<.6)o.nube.lerp(o.scura,.5);
    o.terra.setRGB(.352,.254,.15).multiplyScalar(1);
    o.coperto=table(CUMULI,w.basse);o.medie=w.medie;o.velo=.5*soft(0,.9,w.alte);o.veloGiu=Math.min(.3,.6-table(STRATI,w.alte));o.grigio=soft(.8,1,w.basse);o.foschia=1-soft(700,6000,w.vista);
    o.far=Math.min(430,Math.max(80,w.vista*.68));o.near=w.vista>4000?130*soft(2000,1e4,w.vista)+30:o.far*.02;
    for(const n of['bagnato','manto','pioggia','neve'])o[n]=w[n];
    // finestre e vetrine accese secondo l'ora: di sera molte, di notte quasi nessuna (quali, è inventato)
    const h=hour(t),at=l=>{let q=0;while(l[q+1]&&l[q+1][0]<=h)q++;const [a,p]=l[q],[b,r]=l[q+1]||[24,l[0][1]];return mix(p,r,(h-a)/(b-a))},dark=1-soft(.3,1,d*(1-.35*veil));
    o.stanzaS=mix(.97,at([[0,.8],[1.5,.96],[5.5,.94],[7,.62],[9,.7],[17,.6],[19,.42],[22,.5],[23,.64]]),dark);
    o.stanzaT=mix(.6,at([[0,.86],[6,.86],[8,.5],[19.5,.45],[21,.75]]),.5+.5*dark);o.stanzaL=mix(.8,1.7,dark);
  }

  /* ---- valori condivisi con i materiali: sempre gli stessi oggetti ---- */
  const u={oSole:{value:REF.dir.clone()},oForza:{value:1},oGiorno:{value:1},oNubi:{value:.42},oBasso:{value:REF.basso.clone()},oBagnato:{value:0},oManto:{value:0},oStanze:{value:V(.45,.8,1)},oVento:{value:1}};
  const glsl='uniform vec3 oSole,oBasso,oStanze;uniform float oForza,oGiorno,oNubi,oBagnato,oManto;\n';
  const cur={...W},lights=[];let q=0,fixed=false,wait=0,told=0,first=true,next=0,stepped=0,air=0;
  try{fixed=localStorage.getItem('luce-fissa')==='1'&&!shift&&!fake}catch{}
  const NUM=['soleI','cieloI','alone','giorno','near','far','forza','coperto','medie','velo','veloGiu','grigio','foschia','lampioni','stelle','luna','bagnato','manto','pioggia','neve','stanzaT','stanzaS','stanzaL'],COL=['sole','cielo','terra','basso','aria','nube','scura'];
  function apply(){
    const k=fixed?1:q;real(now(),cur,REAL);
    for(const n of NUM)NOW[n]=mix(REAL[n],REF[n],k);for(const n of COL)NOW[n].copy(REAL[n]).lerp(REF[n],k);NOW.dir.copy(REAL.dir).lerp(REF.dir,k).normalize();NOW.veri=REAL.veri;NOW.fisso=k;
    u.oSole.value.copy(NOW.dir);u.oForza.value=NOW.forza*soft(0,1.5,NOW.soleI);u.oGiorno.value=NOW.giorno;u.oNubi.value=mix(Math.max(NOW.coperto,NOW.medie),1,NOW.foschia);u.oBasso.value.copy(NOW.basso);
    u.oBagnato.value=NOW.bagnato;u.oManto.value=NOW.manto;u.oStanze.value.set(NOW.stanzaT,NOW.stanzaS,NOW.stanzaL);u.oVento.value=mix(lim(.35+cur.vento*.2,.35,1.8),1,k);
    for(const f of api.ascolta)f(NOW,cur);
  }
  // dt: tempo del gioco, che in volo è fermo. Il tempo nuovo arriva in una ventina di secondi, non di colpo
  function tick(dt){
    const t=performance.now();if(!fake&&!shift&&t>next&&!document.hidden&&!window.NOLOOP){next=t+6e5;refresh().catch(()=>{next=t+12e4})}
    if((air+=dt)<.25)return;const e=air;air=0;let off=0;
    for(const n of['basse','medie','alte','pioggia','neve','bagnato','manto','vento']){const d=W[n]-cur[n];cur[n]=first?W[n]:cur[n]+d*(1-Math.exp(-e/7));off+=Math.abs(d)}
    const a=Math.log(cur.vista),b=Math.log(W.vista);cur.vista=first?W.vista:Math.exp(a+(b-a)*(1-Math.exp(-e/7)));off+=Math.abs(a-b);cur.temp=W.temp;cur.nome=W.nome;cur.da=W.da;
    if(first&&known)first=false; // il primo dato vale subito
    if(off>.004||t-stepped>8e3){stepped=t;apply()}label();
  }
  // salendo in volo, o con un livello di dati acceso, torna la luce di prima
  function volo(k){if(k===q)return;q=k;apply()}
  const words=()=>fixed?'Luce fissa':`${inRome(now(),{hour:'2-digit',minute:'2-digit'})}${known?` · ${W.nome}${W.temp!=null?` · ${Math.round(W.temp)} °C`:''}`:' · meteo non disponibile'}`;
  let shown='';
  function label(){const b=document.getElementById('ora'),s=words();if(b&&s!==shown){shown=b.textContent=s}}
  function toggle(){
    fixed=!fixed;try{localStorage.setItem('luce-fissa',fixed?'1':'0')}catch{}apply();label();
    if(fixed)return'Luce fissa di fine pomeriggio. Tocca ancora per l’ora e il meteo veri.';
    const e=edges(now()).map(t=>inRome(t,{hour:'2-digit',minute:'2-digit'}));
    return`Ora e meteo veri: alba ${e[0]}, tramonto ${e[1]}. ${known==='osservato'?S?'Tempo osservato a Linate, nuvole dal satellite.':'Tempo osservato a Linate, 10 km.':known==='previsto'?'Tempo previsto da MET Norway.':known?'':'Le fonti del meteo non rispondono.'}`;
  }
  /* ---- lampioni: chi li costruisce li segna qui, luce.js ne disegna l'alone a terra e meteo.js il bulbo ---- */
  const lamps=new Map(),lamp=(x,y,z)=>{const k=Math.round(x)+','+Math.round(z);if(lamps.has(k))return;const l=[x,y,z];lamps.set(k,l);api.stampa?.(l)};
  const api={u,glsl,REF,ORA:NOW,now,sunAt,moonAt,edges,metar,toward,tick,apply,refresh,volo,toggle,lamp,lamps,ascolta:[],cur,get W(){return W},get known(){return known},get fonti(){return{linate:C?.[0],satellite:S}},table,STRATI,correct,get fixed(){return fixed},get dirty(){return first},
    prova(w){W={...CLEAR,...w};first=true;known='finto';air=1;tick(0)}}; // per le prove
  real(now(),cur,REAL);return api;
})();
