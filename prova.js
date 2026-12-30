// Prova di velocità, solo aprendo il gioco con ?prova: l'auto percorre da sola via Mazzini a 100 km/h,
// prima com'è il gioco, poi togliendo una cosa alla volta, e si scrivono fotogrammi e tempi.
setTimeout(async()=>{
  const box=document.body.appendChild(document.createElement('pre'));
  const small='position:fixed;left:8px;right:8px;bottom:8px;margin:0;padding:8px;background:#000a;color:#fff;font:600 13px/1.4 ui-monospace,Menlo,monospace;z-index:99;white-space:pre-wrap;border-radius:6px';
  box.style.cssText=small;box.textContent='Preparo la prova…';
  // se qualcosa va storto si legge qui, invece di restare fermi su un numero
  const stop=e=>{box.style.cssText=small;box.textContent='PROVA INTERROTTA, mandami lo screenshot.\n'+(e&&e.stack||e).toString().slice(0,500)};
  try{
  begin();window.NOLOOP=1;document.body.classList.add('car');
  cv.addEventListener('webglcontextlost',()=>stop('scheda grafica interrotta dal telefono'));
  const A=[-263,4],B=[-68,-97],SPEED=28,h=Math.atan2(B[0]-A[0],B[1]-A[1]),SECONDS=window.PROVA_S||3,FROM=45;
  const at=s=>[A[0]+Math.sin(h)*s-1.6*Math.cos(h),A[1]+Math.cos(h)*s+1.6*Math.sin(h)];
  const v=addCar('sedan',...at(FROM),h,'#c9cbc8');v.loose=true;D=v;
  const put=s=>{const [x,z]=at(s);Object.assign(v,{x,z,h,speed:SPEED,lat:0,hp:100});P.x=x;P.z=z;P.yaw=P.h=h;P.pitch=.12};
  const ratio=Math.min(devicePixelRatio,1.75),gl=R.getContext(),px=new Uint8Array(4),none=()=>{};
  R.setPixelRatio(ratio);put(FROM);TOWN.update(P.x,P.z,470);sosta.update(0,P.x,P.z,true);
  const swap=(o,k,f)=>{const old=o[k];o[k]=f;return()=>{o[k]=old}};
  // sync: aspetta la scheda grafica a ogni fotogramma, così si legge il lavoro vero anche sotto i 16,7 ms
  const run=(seconds,sync)=>new Promise((done,fail)=>{
    let start=0,last=0,n=0,late=0,worst=0,js=0,sent=0,map=0,total=0;
    const frame=t=>{try{
      if(document.hidden||t-last>1500&&last)return done(null); // pagina coperta: questo giro si rifà
      if(!start)start=last=t;
      const gap=t-last;last=t;if(n>5){if(gap>20)late++;worst=Math.max(worst,gap)}
      const s=(t-start)/1000;
      if(s>seconds)return done({fps:(n-1)/(t-start)*1000,late:late/n*100,worst,js:js/n,sent:sent/n,map:map/n,total:total/n});
      put(FROM+s*SPEED);const a=performance.now();step(Math.min(.05,gap/1000||.016));put(FROM+s*SPEED);
      const b=performance.now();R.render(scene,cam);const c=performance.now();if(n%2)mini();const d=performance.now();
      if(sync)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      js+=b-a;sent+=c-b;map+=d-c;total+=performance.now()-a;n++;requestAnimationFrame(frame)}catch(e){fail(e)}};
    requestAnimationFrame(frame)});
  const reload=()=>{for(const u of TOWN.units){const d=Math.hypot(Math.max(u.bb[0]-P.x,0,P.x-u.bb[2]),Math.max(u.bb[1]-P.z,0,P.z-u.bb[3]));if(u.done!==undefined&&d>130)TOWN.close(u)}return none};
  // il telefono scaldandosi rallenta: ogni voce si confronta con il gioco intero misurato subito prima e subito dopo
  const tests=[
    ['luce riflessa',()=>{LUCE.amount.x=0;return()=>{LUCE.amount.x=1}}],
    ['ombre',()=>{R.shadowMap.autoUpdate=false;return()=>{R.shadowMap.autoUpdate=true}}],
    ['persone',()=>{const l=[];scene.traverse(o=>{if(o.isSkinnedMesh&&o.parent!==hero){l.push([o,o.layers.mask]);o.layers.mask=0}});return()=>{for(const [o,m]of l)o.layers.mask=m}}],
    ['metà pixel',()=>{R.setPixelRatio(ratio*.707);return()=>R.setPixelRatio(ratio)}]],same=()=>none;
  const f=(n,w=5)=>n.toFixed(1).padStart(w),real=[],out=[],cost=[],total=2*tests.length+4;let count=0;
  const line=([n,r])=>`${n}${f(r.fps)} fps, in ritardo ${r.late.toFixed(0)}%, peggiore ${r.worst.toFixed(0)} ms\n  calcolo ${f(r.js,3)}  invio ${f(r.sent,3)}  mappa ${f(r.map,3)}`;
  // i risultati si vedono man mano, così anche uno screenshot a metà serve
  const show=end=>{box.textContent=(end?'PROVA FINITA, mandami lo screenshot.':`PROVA IN CORSO, giro ${count} di ${total}. Non toccare.`)+'\n'+real.map(line).join('\n')+
    (out.length?'\nlavoro per fotogramma, ms (limite 16,7)\ntutto '+out.map(f).join(' ')+'\n'+cost.map(([n,v])=>'costo '+n.padEnd(14)+f(v)).join('\n'):'')+
    (end?`\n${R.info.render.calls} oggetti, ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`:'')};
  const go=async(set,sync)=>{
    count++;show();
    for(;;){
      while(document.hidden)await new Promise(r=>setTimeout(r,300));
      put(FROM);const undo=set();let r;
      try{for(let k=0;k<3;k++){step(1/60);R.render(scene,cam);await new Promise(requestAnimationFrame)}
      r=await run(SECONDS,sync)}finally{undo()}
      if(r)return r}};
  await go(same,false); // un giro a vuoto prepara materiali e texture
  real.push(['zone nuove ',await go(reload,false)]);real.push(['già viste  ',await go(same,false)]);
  out.push((await go(same,true)).total);
  for(const [name,set]of tests){const without=(await go(set,true)).total;out.push((await go(same,true)).total);cost.push([name,(out.at(-1)+out.at(-2))/2-without])}
  R.info.autoReset=false;R.info.reset();R.render(scene,cam);show(true);
  window.PROVA=box.textContent;
  }catch(e){stop(e)}
},2500);
