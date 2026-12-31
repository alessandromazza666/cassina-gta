// piante, alberi, zone e strade in metri del gioco, da map.js e comune-data.js
import fs from 'fs';const R=process.argv[2],S=fs.readFileSync(R+'/map.js','utf8')+fs.readFileSync(R+'/comune-data.js','utf8');
const [M,C]=new Function(S+';return[MAP,COMUNE]')();const P=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};
fs.writeFileSync(process.argv[3],JSON.stringify({b:[...M.buildings.map(b=>b.p),...C.buildings.map(b=>P(b[3]))],t:[...M.trees,...P(C.trees)],areas:[...M.green.map(g=>[g.t,g.p]),...C.areas.map(a=>[a[0],P(a[1])])],park:M.parking,roads:[...M.roads.map(r=>[r.t,r.p]),...C.roads.map(r=>[r[0]%10,P(r[2])])],bound:P(C.bound),water:M.water,canal:C.water,cross:C.crossings}));
console.log(M.buildings.length,C.buildings.length,M.trees.length,C.trees.length/2,M.green.map(g=>g.t).join(' ').slice(0,200),Object.entries(C.areas.reduce((o,a)=>(o[a[0]]=(o[a[0]]||0)+1,o),{})));
