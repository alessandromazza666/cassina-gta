// Prova di velocità, solo aprendo il gioco con ?prova: disegna via Mazzini togliendo una cosa alla volta
// e misura quanto si risparmia. readPixels aspetta la scheda grafica, quindi il tempo è quello vero.
setTimeout(async()=>{
  const box=document.body.appendChild(document.createElement('pre'));
  box.style.cssText='position:fixed;inset:0;margin:0;padding:max(14px,env(safe-area-inset-top)) 14px;background:#111d;color:#fff;font:600 14px/1.45 ui-monospace,Menlo,monospace;z-index:99;white-space:pre-wrap';
  box.textContent='Prova in corso, circa 30 secondi.\nLascia il telefono fermo…';
  const pause=ms=>new Promise(r=>setTimeout(r,ms)),gl=R.getContext(),px=new Uint8Array(4);
  begin();window.NOLOOP=1;
  const at={x:-100.9,z:-70.5,h:2.28+Math.PI};
  Object.assign(P,{x:at.x,z:at.z});TOWN.update(P.x,P.z,300);sosta.update(0,P.x,P.z,true);
  const v=addCar('sedan',P.x,P.z,at.h,'#c9cbc8');v.loose=true;P.x-=1.4*Math.cos(v.h);P.z+=1.4*Math.sin(v.h);toggleCar();P.yaw=P.h=v.h;P.pitch=.12;
  for(let i=0;i<60;i++){step(1/60);if(i%4==0){R.render(scene,cam);await pause(0)}}
  const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
  const draw=()=>{const a=performance.now();R.render(scene,cam);const b=performance.now();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return[b-a,performance.now()-a]};
  async function measure(n=24){const cpu=[],all=[];for(let i=0;i<4;i++)draw();for(let i=0;i<n;i++){const d=draw();cpu.push(d[0]);all.push(d[1]);if(i%6==5)await pause(0)}return[med(cpu),med(all)]}
  const hide=test=>{const list=[];scene.traverse(o=>{if(o.visible&&o!==scene&&test(o)){o.visible=false;list.push(o)}});return()=>{for(const o of list)o.visible=true}};
  const mat=re=>{const set=new Set(Object.keys(mats).filter(k=>re.test(k)).map(k=>mats[k]));return o=>o.isMesh&&set.has(o.material)};
  const ratio=R.getPixelRatio(),size=r=>()=>{R.setPixelRatio(r);return()=>R.setPixelRatio(ratio)};
  const tests=[
    ['senza ombre',()=>{R.shadowMap.autoUpdate=false;return()=>{R.shadowMap.autoUpdate=true}}],
    ['senza persone',()=>hide(o=>o.isSkinnedMesh)],
    ['senza auto',()=>hide(o=>o.isInstancedMesh&&/ (body|wheel|glass|trim|lamp)|^Ombra auto/.test(o.name))],
    ['senza alberi',()=>hide(o=>/^(Tronco|Chioma)/.test(o.name))],
    ['senza erba',()=>hide(o=>o.name==='Erba')],
    ['senza facciate',()=>hide(mat(/^(villa|condo|brick|door|shop|muni|shed|cascina|chiesa|casa)/))],
    ['senza dettagli',()=>hide(mat(/^(solid|iron|roof|curb|bars|net)/))],
    ['senza cielo',()=>hide(o=>o===sky)],
    ['metà pixel',size(ratio*.707)],
    ['pochi pixel',size(ratio*.1)]];
  const steps=[];for(let i=0;i<40;i++){const a=performance.now();step(1/60);steps.push(performance.now()-a)}
  R.info.autoReset=false;R.info.reset();R.render(scene,cam);const {calls,triangles}=R.info.render;
  const base=await measure(40),out=[];
  for(const [name,go]of tests){const undo=go();await pause(50);const m=await measure();undo();out.push([name,m]);box.textContent=`Prova in corso: ${out.length} di ${tests.length}`}
  const again=await measure(40),f=n=>n.toFixed(1).padStart(5);
  box.textContent=`PROVA VIA MAZZINI\nMandami lo screenshot di questa pagina.\n\ncalcolo  ${f(med(steps))} ms\ndisegno  ${f(base[1])} ms (invio ${f(base[0])})\nalla fine${f(again[1])} ms\n${calls} oggetti, ${(triangles/1e6).toFixed(2)} M triangoli\n${gl.drawingBufferWidth}×${gl.drawingBufferHeight}\n\nquanto si risparmia\n`+
    out.map(([n,m])=>n.padEnd(15)+f((base[1]+again[1])/2-m[1])+' ms (invio'+f((base[0]+again[0])/2-m[0])+')').join('\n');
  window.PROVA=box.textContent;
},2500);
