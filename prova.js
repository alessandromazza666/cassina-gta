// Prova di velocità, solo aprendo il gioco con ?prova: l'auto percorre da sola via Mazzini a 100 km/h,
// prima com'è il gioco, poi togliendo una cosa alla volta, e si scrivono fotogrammi e tempi.
setTimeout(async()=>{
  const box=document.body.appendChild(document.createElement('pre'));
  const small='position:fixed;left:8px;right:8px;bottom:8px;margin:0;padding:8px;background:#000a;color:#fff;font:600 13px/1.4 ui-monospace,Menlo,monospace;z-index:99;white-space:pre-wrap;border-radius:6px';
  box.style.cssText=small;box.textContent='Preparo la prova…';
  begin();window.NOLOOP=1;
  const A=[-263,4],B=[-68,-97],SPEED=28,h=Math.atan2(B[0]-A[0],B[1]-A[1]),SECONDS=window.PROVA_S||4,FROM=45;
  const at=s=>[A[0]+Math.sin(h)*s-1.6*Math.cos(h),A[1]+Math.cos(h)*s+1.6*Math.sin(h)];
  const v=addCar('sedan',...at(FROM),h,'#c9cbc8');v.loose=true;D=v;
  const put=s=>{const [x,z]=at(s);Object.assign(v,{x,z,h,speed:SPEED,lat:0,hp:100});P.x=x;P.z=z;P.yaw=P.h=h;P.pitch=.12};
  const ratio=Math.min(devicePixelRatio,1.75),gl=R.getContext(),px=new Uint8Array(4),none=()=>{};
  R.setPixelRatio(ratio);put(FROM);TOWN.update(P.x,P.z,470);sosta.update(0,P.x,P.z,true);
  const swap=(o,k,f)=>{const old=o[k];o[k]=f;return()=>{o[k]=old}};
  // sync: aspetta la scheda grafica a ogni fotogramma, così si legge il lavoro vero anche sotto i 16,7 ms
  const run=(seconds,sync)=>new Promise(done=>{
    let start=0,last=0,n=0,late=0,worst=0,js=0,sent=0,map=0,total=0;
    const frame=t=>{
      if(!start)start=last=t;
      const gap=t-last;last=t;if(n>5){if(gap>20)late++;worst=Math.max(worst,gap)}
      const s=(t-start)/1000;
      if(s>seconds)return done({fps:(n-1)/(t-start)*1000,late:late/n*100,worst,js:js/n,sent:sent/n,map:map/n,total:total/n});
      put(FROM+s*SPEED);const a=performance.now();step(Math.min(.05,gap/1000||.016));put(FROM+s*SPEED);
      const b=performance.now();R.render(scene,cam);const c=performance.now();if(n%2&&!window.MINI_OFF)mini();const d=performance.now();
      if(sync)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      js+=b-a;sent+=c-b;map+=d-c;total+=performance.now()-a;n++;requestAnimationFrame(frame)};
    requestAnimationFrame(frame)});
  const reload=()=>{for(const u of TOWN.units){const d=Math.hypot(Math.max(u.bb[0]-P.x,0,P.x-u.bb[2]),Math.max(u.bb[1]-P.z,0,P.z-u.bb[3]));if(u.done!==undefined&&d>130)TOWN.close(u)}return none};
  const tests=[
    ['tutto',()=>none],
    ['+ zone nuove',reload],
    ['- riflessi',()=>{motorPool.mirror=false;return()=>{motorPool.mirror=true}}],
    ['- ombre',()=>{R.shadowMap.autoUpdate=false;return()=>{R.shadowMap.autoUpdate=true}}],
    ['- persone',()=>{const l=[];scene.traverse(o=>{if(o.isSkinnedMesh&&o.parent!==hero){l.push([o,o.layers.mask]);o.layers.mask=0}});return()=>{for(const [o,m]of l)o.layers.mask=m}}],
    ['- erba nuova',()=>swap(vegetation,'update',none)],
    ['- minimappa',()=>swap(window,'MINI_OFF',true)],
    ['metà pixel',()=>{R.setPixelRatio(ratio*.707);return()=>R.setPixelRatio(ratio)}],
    ['tutto, fine',()=>none]];
  const f=(n,w=5)=>n.toFixed(1).padStart(w),go=async(name,set,sync,i)=>{
    put(FROM);const undo=set();box.textContent=`Prova ${i} di ${tests.length+2}: l'auto guida da sola, non toccare`;
    for(let k=0;k<3;k++){step(1/60);R.render(scene,cam);await new Promise(requestAnimationFrame)}
    const r=await run(SECONDS,sync);undo();return r};
  await go('',tests[0][1],false,0); // un giro a vuoto prepara materiali e texture
  const real=await go('',reload,false,1),still=await go('',tests[0][1],false,2),out=[];
  for(const [name,set]of tests)out.push([name,await go(name,set,true,out.length+3)]);
  const line=(n,r)=>`${n}${f(r.fps)} fps, in ritardo ${r.late.toFixed(0)}%, peggiore ${r.worst.toFixed(0)} ms\n  calcolo ${f(r.js,3)}  invio ${f(r.sent,3)}  mappa ${f(r.map,3)}`;
  R.info.autoReset=false;R.info.reset();R.render(scene,cam);
  box.style.cssText=small+';top:0;left:0;right:0;bottom:0;border-radius:0;background:#111e;padding:max(14px,env(safe-area-inset-top)) 12px';
  box.textContent=`PROVA IN MOVIMENTO, VIA MAZZINI A 100 KM/H\nMandami lo screenshot di questa pagina.\n\n${line('zone nuove ',real)}\n${line('gia viste  ',still)}\n${R.info.render.calls} oggetti, ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}\n\nlavoro per fotogramma, ms (limite 16,7)\n`+
    out.map(([n,r])=>n.padEnd(14)+f(r.total)+'  calcolo'+f(r.js)+'  max'+f(r.worst,6)).join('\n');
  window.PROVA=box.textContent;
},2500);
