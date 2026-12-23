// Personaggi: corpi modellati ad anelli, un solo mesh per segmento, colori nei vertici. Fronte = +z
function Part(){this.g=[]}
Part.prototype.add=function(g,color){g=g.index?g.toNonIndexed():g;const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){col.set(typeof color=='function'?color(p.getX(i),p.getY(i),p.getZ(i)):color);c.push(col.r,col.g,col.b)}this.g.push([p.array,g.attributes.normal.array,c]);return this};
// anelli: [y, raggio x, raggio z, centro x, centro z]; q>1 squadra la sezione
Part.prototype.loft=function(color,rings,seg=14,q=1){const v=[],ix=[];rings.forEach(([y,rx,rz,cx=0,cz=0])=>{for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),c=Math.cos(a),f=n=>Math.sign(n)*Math.pow(Math.abs(n),1/q);v.push(cx+f(s)*rx,y,cz+f(c)*rz)}});
  const up=rings.at(-1)[0]>rings[0][0];for(let r=0;r<rings.length-1;r++)for(let i=0;i<seg;i++){const a=r*seg+i,b=r*seg+(i+1)%seg,c=a+seg,d=b+seg;up?ix.push(a,b,d,a,d,c):ix.push(a,d,b,a,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return this.add(g,color)};
Part.prototype.ell=function(color,x,y,z,a,b,c,w=12,h=9){const g=new THREE.SphereGeometry(1,w,h);g.scale(a,b,c);g.translate(x,y,z);return this.add(g,color)};
Part.prototype.box=function(color,x,y,z,a,b,c){const g=new THREE.BoxGeometry(a,b,c);g.translate(x,y,z);return this.add(g,color)};
const bodyMat=new THREE.MeshLambertMaterial({vertexColors:true});
Part.prototype.mesh=function(parent){const n=this.g.reduce((s,a)=>s+a[0].length,0),P=new Float32Array(n),N=new Float32Array(n),K=new Float32Array(n);let o=0;for(const[p,m,c]of this.g){P.set(p,o);N.set(m,o);K.set(c,o);o+=p.length}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(K,3));const m=new THREE.Mesh(g,bodyMat);m.castShadow=m.receiveShadow=true;parent.add(m);return m};
const shade=(c,k)=>'#'+new THREE.Color(c).multiplyScalar(k).getHexString();

function person(o){const g=new THREE.Group(),S=o.hero?1:0,seg=S?20:10,jn=(p,x,y,z=0)=>{const j=new THREE.Group();j.position.set(x,y,z);p.add(j);return j};
  const w=o.w||1,skin=o.skin,leg=o.leg,top=o.top,arm=o.sleeve||top,hem=o.long?-.36:-.07,sh=o.shoe||'#e9e6df';
  const body=jn(g,0,.93);
  const T=new Part();
  T.loft(leg,[[-.16,.03,.03],[-.13,.12,.1],[-.06,.165*w,.118],[.03,.16*w,.112]],seg);
  if(o.under)T.loft(o.under,[[-.085,.158*w,.118],[-.08,.172*w,.13],[-.02,.17*w,.128],[0,.15*w,.11]],seg);
  // busto; il piumino ha le trapunte
  const base=[[hem,.17*w+(o.long?.02:0),.128],[.08,.168*w,.126],[.2,.178*w,.13],[.34,.205*w,.138],[.46,.215*w,.132],[.54,.185*w,.112],[.595,.1,.085],[.61,.06,.06]];
  const at=y=>{let i=1;while(i<base.length-1&&base[i][0]<y)i++;const a=base[i-1],b=base[i],t=(y-a[0])/(b[0]-a[0]);return[a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
  let R=[[hem-.004,.1,.08]];const N=o.quilt?36:12;for(let i=0;i<=N;i++){const y=hem+(.61-hem)*i/N,[a,b]=at(y),k=o.quilt?.016*Math.abs(Math.sin((y-hem)*Math.PI/.085)):0;R.push([y,a+k,b+k])}
  const zip=o.zip||shade(top,.55);T.loft((x,y,z)=>o.quilt&&Math.abs(Math.sin((y-hem)*Math.PI/.085))<.25?shade(top,.72):top,R,seg,1.12);
  T.box(zip,0,(.5+hem)/2,.136+(o.quilt?.012:0),.014,.5-hem-.04,.02);
  if(S)for(const s of[-1,1])T.box(shade(top,.5),s*.105,.1,.137,.075,.01,.02);
  if(o.hood)T.ell(o.hood,0,.575,-.085,.125,.075,.085).loft(o.hood,[[.52,.13,.1],[.57,.105,.095],[.615,.078,.082,0,-.004],[.62,.06,.06]],seg);
  else T.loft(shade(top,.85),[[.56,.1,.09],[.6,.075,.075],[.63,.066,.068],[.632,.05,.05]],seg);
  if(o.scarf)T.loft(o.scarf,[[.56,.09,.085],[.58,.1,.1],[.62,.095,.095],[.65,.07,.07]],seg).box(o.scarf,.05,.44,.15,.07,.26,.03);
  T.loft(skin,[[.55,.055,.058],[.64,.052,.055,0,.004],[.7,.05,.055,0,.008]],10);
  if(o.bag)T.loft(o.bag,[[.1,.05,.03,0,-.2],[.12,.13,.07,0,-.2],[.4,.135,.075,0,-.2],[.48,.09,.05,0,-.19],[.5,.02,.02,0,-.18]],12,1.5);
  T.mesh(body);

  const head=jn(body,0,.775,.012),H=new Part(),hair=o.hair,beard=o.beard;
  H.loft((x,y,z)=>beard&&y<-.03&&z>-.03+Math.max(0,y+.07)*1.4&&!(Math.abs(x)<.03&&y>-.075&&y<-.052)&&!(y>-.05&&Math.abs(x)<.05)?beard:skin,
   [[-.132,.004,.004,0,.045],[-.13,.03,.032,0,.048],[-.115,.05,.055,0,.036],[-.092,.062,.074,0,.024],[-.066,.069,.085,0,.014],[-.042,.073,.091,0,.009],[-.015,.076,.096,0,.004],[.015,.077,.098,0,.001],[.045,.078,.1,0,-.002],[.075,.074,.096,0,-.005],[.1,.062,.082,0,-.008],[.12,.04,.055,0,-.01],[.13,.004,.004,0,-.01]],S?26:12);
  H.loft(shade(skin,.96),[[.022,.008,.006,0,.098],[-.012,.012,.012,0,.106],[-.03,.017,.016,0,.105],[-.036,.006,.006,0,.1]],8);
  H.box(shade(skin,.62),0,-.062,.098,.04,.008,.008);
  for(const s of[-1,1]){H.ell(skin,s*.079,-.005,-.006,.012,.028,.017,7,6);H.ell('#f4f1ea',s*.03,.014,.0895,.0125,.0075,.007,8,6);H.ell('#2a1c14',s*.03,.014,.0945,.006,.0065,.004,6,5);H.box(hair,s*.031,.034,.096,.034,.008,.01)}
  if(o.hat){H.loft(o.hat,[[.03,.083,.105,0,-.006],[.045,.089,.111,0,-.006],[.075,.088,.108,0,-.007],[.12,.07,.085,0,-.01],[.15,.035,.045,0,-.012],[.158,.003,.003,0,-.012]],14).loft(shade(o.hat,.8),[[.028,.084,.106,0,-.004],[.03,.092,.114,0,-.004],[.06,.092,.114,0,-.004],[.062,.084,.105,0,-.004]],14)}
  else H.ell(hair,0,.05,-.026,.087,.096,.1,14,10).ell(hair,0,.108,.012,.07,.036,.08,12,8);
  if(o.longhair)H.loft(hair,[[.06,.08,.07,0,-.04],[-.05,.09,.06,0,-.05],[-.17,.085,.045,0,-.055],[-.2,.02,.02,0,-.055]],12);
  H.mesh(head);

  const A=[],L=[];for(const s of[-1,1]){
    const a=jn(body,s*(.222*w+.012),.49);new Part().loft(arm,[[.065,.004,.004,-s*.02],[.055,.04,.045,-s*.016],[.02,.066,.07],[-.05,.066,.07],[-.17,.057,.06],[-.28,.05,.052],[-.315,.03,.03]],S?14:8).mesh(a);
    const f=jn(a,0,-.285);new Part().loft(arm,[[.03,.03,.03],[.01,.05,.052],[-.08,.049,.051],[-.19,.041,.043],[-.215,.045,.047],[-.235,.044,.046],[-.237,.02,.02]],S?14:8).loft(skin,[[-.23,.028,.024],[-.26,.03,.042,0,.004],[-.31,.026,.044,0,.01],[-.35,.02,.034,0,.016],[-.375,.006,.012,0,.02]],8).ell(skin,-s*.018,-.285,.046,.014,.034,.014,6,5).mesh(f);A.push([a,f]);
    const l=jn(g,s*.092*w,.9);new Part().loft(leg,[[.07,.03,.03],[.04,.075,.09],[-.02,.092,.104],[-.16,.085,.094],[-.32,.068,.074],[-.43,.06,.066],[-.47,.03,.03]],S?14:8).mesh(l);
    const k=jn(l,0,-.43);const F=new Part().loft(leg,[[.045,.03,.03],[.02,.06,.066],[-.08,.061,.07,0,-.008],[-.2,.054,.062,0,-.006],[-.33,.054,.06],[-.385,.06,.07,0,.006],[-.4,.055,.062,0,.006]],S?14:8);
    const sg=new THREE.SphereGeometry(1,12,8);sg.scale(.05,.062,.135);sg.translate(0,-.42,.05);const sp=sg.attributes.position;for(let i=0;i<sp.count;i++)if(sp.getY(i)<-.445)sp.setY(i,-.445);F.add(sg,sh);
    F.loft(o.sole||'#f7f5ef',[[-.47,.02,.06,0,.05],[-.469,.05,.135,0,.05],[-.44,.053,.139,0,.05],[-.438,.02,.06,0,.05]],14,1.2).mesh(k);L.push([l,k])}
  g.A=A;g.L=L;g.body=body;g.head=head;g.ph=rnd()*6;g.lean=0;if(!S)g.scale.setScalar(.94+rnd()*.09);scene.add(g);return g}

function pose(g,v,dt,air,turn=0){const run=Math.max(0,Math.min(1,(v-3)/4.5)),mv=v>.1,now=performance.now()/1000;g.ph+=dt*(mv?3.1+v*1.02:0);const e=1-Math.exp(-dt*14),to=(o,k,x)=>o.rotation[k]+=(x-o.rotation[k])*e,st=mv?Math.min(1,.45+v*.2):0;
  [0,1].forEach(i=>{const s=i?1:-1,a=g.ph+i*Math.PI,p=Math.sin(a),k=Math.max(0,Math.cos(a));let hip=-p*(.44+run*.42)*st-run*.12*st,kn=(k*(.75+run*1.05)+.06)*(mv?1:.4),ar=p*(.38+run*.5)*st,el=-.2-run*1.15-Math.max(0,-p)*.22*st;
    if(air){hip=i?-.75:.25;kn=i?1.1:.7;ar=i?.5:-.7;el=-.8}
    to(g.L[i][0],'x',hip);to(g.L[i][1],'x',kn);to(g.A[i][0],'x',ar);to(g.A[i][0],'z',s*(.13+run*.06));to(g.A[i][1],'x',el);to(g.A[i][1],'y',-s*.25)});
  const p=Math.sin(g.ph);to(g.body,'x',(mv?.035:0)+run*.2);to(g.body,'y',-p*(.1+run*.1)*st);to(g.body,'z',Math.cos(g.ph)*.035*st-turn*.1*(mv?1:0));to(g.head,'y',p*(.08+run*.08)*st+(mv?0:Math.sin(now*.5+g.id)*.28));to(g.head,'x',-run*.12);
  g.body.position.y=.93+(mv?Math.abs(Math.cos(g.ph))*(.022+run*.03)-.015:Math.sin(now*1.7+g.id)*.004);g.body.position.x=mv?Math.cos(g.ph)*.014:0}
