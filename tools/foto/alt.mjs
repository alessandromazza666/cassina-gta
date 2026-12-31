// altezza e pianta di ogni edificio in metri del gioco
import fs from 'fs';const R=process.argv[2];const S=['map.js','comune-data.js','altezze.js'].map(f=>fs.readFileSync(R+'/'+f,'utf8')).join(';');
const [M,C,h]=new Function(S+';return[MAP,COMUNE,heightOf]')();const P=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};
fs.writeFileSync(process.argv[3],JSON.stringify([...M.buildings.map(b=>[h(b.p[0].join()),b.p,b.p[0].join(),b.l||0]),...C.buildings.map(b=>[h(b[2]),P(b[3]),b[2],b[1]])]));
