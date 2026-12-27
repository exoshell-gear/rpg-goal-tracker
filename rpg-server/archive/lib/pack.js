// What do you take? Before a long trip you may carry three things. What you will need comes from the real place, the weather and the hour.
import {partOf} from './places.js';
export const KIT={rope:'Rope',lamp:'Lamp',meat:'Meat',blanket:'Blanket',shovel:'Shovel',bell:'Bell'};
const deep=p=>/mine/i.test(p),high=p=>/mountain|hills/i.test(p),wet=w=>['rain','storm'].includes(w.weather);
// When it can happen, what people say about it, and how it goes with the thing and without it.
const E={
 rope:[(w,p)=>deep(p)||high(p)||/tower/.test(p),p=>deep(p)?'The ladders up there are broken.':/tower/.test(p)?'The bridge on the way there has fallen into the river.':'A part of the path has fallen down the hill.','You come to a place where the path is gone. You climb down on your rope.','You come to a place where the path is gone. You jump, and you land badly.'],
 lamp:[(w,p)=>deep(p)||['Evening','Night'].includes(partOf(w)),p=>deep(p)?'Nobody has put new lamps up there for years.':'There is no moon tonight.','It gets so dark that you cannot see your own hands. You light your lamp and walk on.','It gets so dark that you cannot see your own hands. You find the next rock with your head.'],
 meat:[()=>true,()=>'I heard a bear in that direction last night.','A hungry bear is standing on the path. You throw it your meat, and it forgets about you.','A hungry bear is standing on the path. It scratches your leg before you can chase it away.'],
 blanket:[(w,p)=>high(p)||wet(w)||partOf(w)==='Night',(p,w)=>wet(w)?'This cold rain is not going to stop.':'It is much colder up there than you think.','The wind is as cold as ice. You put the blanket around you, and you do not mind it.','The wind is as cold as ice. After an hour, you cannot feel your hands anymore, and they hurt for a long time.'],
 shovel:[(w,p)=>deep(p)||wet(w),(p,w)=>wet(w)?'The rain has washed half of the hill onto the path.':'There is a lot of loose sand up there.','Sand and stones are lying across the path. You take your shovel and dig a way through.','Sand and stones are lying across the path. You dig with your hands until they bleed.'],
 bell:[(w,p)=>deep(p)||/tower/.test(p)||partOf(w)==='Night',()=>'There are a lot of bats up there.','Hundreds of bats come flying at you. You ring the bell, and they all turn around.','Hundreds of bats come flying at you, and most of them fly right into your face.']
};
const LONG=/^(The mine|The old mine shaft|The hills|The old watchtower|The mountain|The mountain road)$/;
export const packs=(s,w,c,from,to)=>!c.trouble&&!c.packed&&!c.went&&from&&LONG.test(to)&&!['dragon','boy'].includes(c.id)&&(s.turn||0)-(s.packedAt??-99)>45;
export function trip(w,to,r=Math.random){const l=Object.keys(E).filter(k=>E[k][0](w,to)).map(k=>[r(),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).slice(0,3);while(l.length<3)l.push(Object.keys(E).find(k=>!l.includes(k)&&k!=='bell'&&k!=='lamp'));return l;}
export const ask=(w,to,l)=>['The guard at the gate opens a big box for you. You can carry three things.',`“${E[l[0]][1](to,w)}” says the guard. “And ${E[l[1]][1](to,w).replace(/^(The|There|This|It|After|A|Nobody)\b/,m=>m.toLowerCase())}”`.replace(/\.” says/,',” says')];
export function result(s,l,take){
 // What went wrong is always told. What went well only fills up to two lines.
 const bad=l.filter(k=>!take.includes(k)),told=[...bad,...l.filter(k=>take.includes(k)).slice(0,Math.max(0,(bad.length?2:1)-bad.length))],text=l.filter(k=>told.includes(k)).map(k=>E[k][take.includes(k)?2:3]),good=l.filter(k=>take.includes(k)).length,hit=Math.max(1,Math.round(s.player.maxHp*.08));
 s.player.hp=Math.max(1,s.player.hp-hit*(3-good));
 if(good===3)text.push('You took exactly the right things, and you are still full of energy.');
 return {text,good};
}
