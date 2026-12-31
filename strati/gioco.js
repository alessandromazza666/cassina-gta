// La mappa a strati aperta dentro il gioco (volo.js): parte dall'inquadratura del gioco, mostra dove sei
// e fa scegliere dove scendere. Sulla pagina a sé stante questo file non si carica.
import {THREE,$,on,cam,fly,frozen,esc,num} from '../energia/mappa.js?v=volo';
const G=parent.VOLO,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<=760;
document.body.classList.add('gioco');
// i collegamenti si aprono a parte: qui dentro resterebbero chiusi nel gioco
document.head.append(Object.assign(document.createElement('base'),{target:'_blank'}));
$('guida').textContent='Tocca un punto della mappa: vedi i numeri della zona e puoi scendere lì. Qui sotto scegli i dati da colorare.';
$('gioco').hidden=true;$('separa').hidden=true;
const back=Object.assign(document.createElement('button'),{type:'button',id:'torna',textContent:'Torna in strada'});document.body.append(back);
let away=true,me=null,to=null;
const leave=t=>{if(away)return;G.fall(t)};
back.onclick=()=>leave();
addEventListener('keydown',e=>{if(e.target.tagName=='INPUT'||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code=='KeyV'||e.key=='Escape'&&!document.body.classList.contains('card')){e.preventDefault();e.stopImmediatePropagation();leave()}
  else if(e.key=='Escape'){e.stopImmediatePropagation();on.clear()}},true);

/* ---- segni sulla mappa: dove sei e dove scenderesti ---- */
const sign=(id,html)=>{const s=document.createElement('div');s.id=id;s.innerHTML=html;s.hidden=true;document.body.insertBefore(s,$('side'));return s};
const here=sign('qui','<svg viewBox="-20 -20 40 40"><path d="M0-16 11 12 0 6-11 12z" fill="#ffd23f" stroke="#1d2433" stroke-width="3.5" stroke-linejoin="round"/></svg><b>Sei qui</b>');
const goal=sign('meta','<svg viewBox="0 0 36 46"><path d="M18 44C18 44 33 27 33 17A15 15 0 1 0 3 17C3 27 18 44 18 44z" fill="#c7402d" stroke="#fff" stroke-width="3"/><circle cx="18" cy="17" r="5.5" fill="#fff"/></svg>');
const V=new THREE.Vector3(),flat=(x,z)=>{V.set(x,1,z).project(cam);return V.z<1?[(V.x+1)/2*innerWidth,(1-V.y)/2*innerHeight]:null};
on.draw=()=>{
  const a=me&&flat(me.x,me.z),b=a&&flat(me.x+Math.sin(me.h)*4,me.z+Math.cos(me.h)*4);here.hidden=!a||away;
  if(a){here.style.transform=`translate(${a[0]}px,${a[1]}px)`;if(b)here.firstChild.style.transform=`rotate(${Math.atan2(b[0]-a[0],a[1]-b[1])}rad)`}
  const c=to&&flat(to.x,to.z);goal.hidden=!c||away;if(c)goal.style.transform=`translate(${c[0]}px,${c[1]}px)`};

/* ---- scheda: il pulsante per scendere sta in cima, sopra i numeri della zona ---- */
// direzione in cui guarda la mappa: chi scende guarda dalla stessa parte
const facing=()=>{cam.getWorldDirection(V);return Math.atan2(V.x,V.z)};
export function landing(x,z){
  to=G.spot(x,z,facing());if(!to)return'';const d=Math.hypot(to.x-x,to.z-z);
  return `<button type="button" id="scendi">${me.car?'Vai qui in auto':'Scendi qui'}</button><p class="soft arrivo">Punto di arrivo: ${to.name?esc(to.name):'la strada più vicina'}${d>25?`, a ${num(Math.round(d/5)*5)} metri dal punto scelto`:''}.</p>`}
export function wire(){const b=$('scendi');if(b)b.onclick=()=>leave(to)}
export const forget=()=>{to=null};
export const places=G.places;

/* ---- andata e ritorno ---- */
const wide=()=>small()?1050:850;
const VISTA={
  enter(pose,player){
    me=player;away=true;on.clear();$('msg').textContent='';fly({...pose,shift:0},0);
    setTimeout(()=>{away=false;document.body.classList.add('dentro');
      fly({...pose,d:wide(),fov:38,shift:1},calm?0:1500)},calm?0:380);
  },
  async leave(pose){
    away=true;here.hidden=goal.hidden=true;document.body.classList.remove('dentro');document.activeElement?.blur();
    await fly({...pose,shift:0},calm?0:1300);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },
  close(){frozen()}
};
// la foto pesa un megabyte: si aspetta un poco, poi si entra anche senza
export const announce=photo=>Promise.race([photo,new Promise(r=>setTimeout(r,3500))]).then(()=>G.ready(VISTA));
