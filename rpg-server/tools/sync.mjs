// Brings the quest board into the game: node tools/sync.mjs board.json
// board.json holds {cards, quests} from the board. Notes and positions stay on the board, and they are never published.
import {readFileSync,writeFileSync} from 'node:fs';
const {cards,quests}=JSON.parse(readFileSync(process.argv[2],'utf8')),out={},bad=[];
const PLACE={'The forest':'The dark forest','The woods':'The dark forest','The bridge':'The old bridge'};
for(const [id,c] of Object.entries(cards)){
 if(!c||c.gone||c.type==='note'||!quests[c.q]||quests[c.q].group==='lore')continue;
 const y={};for(const [k,v] of Object.entries(c))if(!['x','y'].includes(k)&&v!==''&&v!==null&&v!==false&&!(k==='dead'&&!v.length))y[k]=v;
 if(y.place)y.place=PLACE[y.place]||y.place;y.b=(c.b||[]).map(b=>({...(b.t?{t:b.t}:{}),...(b.to?{to:b.to}:{})}));out[id]=y;
}
for(const [id,c] of Object.entries(out)){for(const b of c.b)if(b.to&&!out[b.to]){bad.push(`${id} → ${b.to} is gone`);delete b.to;}if(!c.text&&c.type!=='more')bad.push(id+' has no text');}
const q=Object.fromEntries(Object.entries(quests).filter(([,x])=>x.group!=='lore').sort((a,b)=>(a[1].order||0)-(b[1].order||0)).map(([k,x])=>[k,{name:x.name,group:x.group||'story',order:x.order,start:x.start}]));
writeFileSync(new URL('../lib/cards.js',import.meta.url),`// Everything that you can read and choose in the game. This file comes from the quest board (tools/sync.mjs), so change it there.\nexport const QUESTS={\n${Object.entries(q).map(([k,v])=>` ${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n};\nexport const CARDS={\n${Object.keys(out).sort().map(k=>` ${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',\n')}\n};\n`);
console.log(Object.keys(out).length,'cards',bad.length?'\n'+bad.join('\n'):'no problems');
