// Converte tools/map-raw.txt (estratto OpenStreetMap, unità 0,5 m, delta) in map.js (metri, coordinate assolute)
const fs=require('fs'),L=fs.readFileSync(__dirname+'/map-raw.txt','utf8').trimEnd();
let h=0;for(const c of L)h=(h*31+c.charCodeAt(0))>>>0;
console.log('len',L.length,'hash',h,h===1524970601?'OK':'DIVERSO');
const [n,...rows]=L.split('\n');const names=n.split(';');
const M={names,trees:[],roads:[],rails:[],buildings:[],green:[],water:[],parking:[],platforms:[]};
for(const r of rows){const i=r.indexOf(':'),k=r.slice(0,i),a=r.slice(i+1).split(' ').map(Number);let x=0,y=0,p=[];
 for(let j=0;j<a.length;j+=2){x+=a[j];y+=a[j+1];p.push([x/2,y/2])}
 const c=k[0];const near=q=>Math.abs(q[0])<460&&Math.abs(q[1])<460;
 if(c=='T')M.trees=p;
 else if(c=='B'){const [l,col,t]=k.slice(1).split('|');if(p.length>3)p.pop();M.buildings.push({l:+l||0,c:col,t,p})}
 else if(c=='H'){const [t,ni]=k.slice(1).split('|');if(t=='5'&&p.length>9)M.plaza=p;else if(p.some(near))M.roads.push({t:+t,n:ni===''?-1:+ni,p})}
 else if(c=='R'){if(p.length>1)M.rails.push({b:k=='Rb',p})}
 else if(c=='F')M.platforms.push(p);
 else if(c=='G')M.green.push({t:k.slice(1),p});
 else if(c=='K')M.parking.push(p);
 else if(c=='W'&&p.length>60&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<30){
  // poligono del Naviglio: taglio a |x|<450
  let q=p;for(const [s,lim] of [[1,450],[-1,450]]){const o=[];for(let j=0;j<q.length;j++){const A=q[j],B=q[(j+1)%q.length],ia=A[0]*s<=lim,ib=B[0]*s<=lim;if(ia)o.push(A);if(ia!=ib){const t=(lim*s-A[0])/(B[0]-A[0]);o.push([lim*s,A[1]+(B[1]-A[1])*t])}}q=o}
  M.water.push(q.map(v=>v.map(z=>Math.round(z*10)/10)))}
}
fs.writeFileSync(__dirname+'/../map.js','// Generato da tools/build-map.js. Dati © OpenStreetMap contributors, licenza ODbL\nconst MAP='+JSON.stringify(M).replace(/\},\{/g,'},\n{')+';\n');
console.log(Object.entries(M).map(([k,v])=>k+':'+v.length).join(' '),'\nwater',JSON.stringify(M.water));
