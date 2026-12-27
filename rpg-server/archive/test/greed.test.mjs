import test from 'node:test';import assert from 'node:assert';
import {turn,begin} from '../lib/play.js';import {newWorld} from '../lib/sim.js';import {GREED} from '../lib/greed.js';import {QUESTS} from '../lib/quests.js';import {nest} from '../lib/nest.js';import {trip,ask,result} from '../lib/pack.js';
const start=(id,stage)=>{const w=newWorld(5),r=begin({mode:'custom',className:'Warrior',name:'T'},w),s=r.state;s.quest={id,stage,tried:[],failed:[],seed:3,title:QUESTS[id].title,goal:'x',type:'lost'};s.pending={type:'choice'};s.hub=false;return {s,w};};
const sane=r=>{for(const t of [...r.scene.narration,...(r.scene.beats||[]).map(b=>b.text)])assert(!/undefined|NaN|\[object|null/.test(t),t);};
test('one more: you can always stop, and staying too long goes wrong',()=>{
 const seen={};
 for(const key of Object.keys(GREED)){const [id,act]=key.split('/'),st=Object.entries(QUESTS[id].stages).find(([,l])=>Array.isArray(l)&&l.some(a=>a.id===act));assert(st,key);
  for(const stop of [0,1,3,99])for(let k=0;k<12;k++){const {s,w}=start(id,isNaN(st[0])?st[0]:Number(st[0]));if(id==='wizard')w.wizard.need='crystals from the mine';if(id==='hungry')w.orcs.food=90;const a=st[1].find(x=>x.id===act);s.pos=typeof a.at==='function'?a.at(w,s,s.quest):a.at;s.quest.went=true;
   let r=turn(s,{id:act},w),n=0;sane(r);assert.equal(r.state.pending.kind,'greed',key+JSON.stringify(r.scene.narration));
   while(r.state.pending?.kind==='greed'&&n<40){r=turn(r.state,{id:n<stop?'one':'stop'},w);sane(r);n++;}
   if(stop===99)assert(r.scene.action.type==='fight'||['wizard','cliff'].includes(id),key);const e=r.scene.action.type==='fight'?'caught':'fine';seen[key+' '+e]=1;
   for(let t=0;t<60&&r.scene.action.type==='fight';t++){r=turn(r.state,{id:'m:'+r.scene.action.moves[0].id},w);sane(r);}
   assert(r.state.pending?.status==='failed'||!r.state.quest?.greed,key);}}
 assert(Object.keys(seen).length>=10);
});
test('one more in the spider nest: everybody you cut free is out of the web',()=>{
 for(let k=0;k<40;k++){const {s,w}=start('spiders','live');const g=nest(w);g.at='The mine';g.n=6;g.prey={k:'miner',n:3,since:w.tick};QUESTS.spiders.start(w,s,s.quest);s.quest.front='nest';s.quest.near=6;s.pos='The mine';s.quest.went=true;
  let r=turn(s,{id:'free'},w);sane(r);for(let i=0;i<6&&r.state.pending?.kind==='greed';i++){r=turn(r.state,{id:k%4===3?'stop':'one'},w);sane(r);}
  assert(['nest','awake'].includes(r.state.quest.front));assert(!g.prey||g.prey.n<=2);}
});
test('the box at the gate: three things, two hints, and nobody dies of it',()=>{
 for(const to of ['The mine','The hills','The old watchtower','The mountain road','The old mine shaft'])for(let i=0;i<30;i++){const w=newWorld(i+1);w.weather=['clear','rain','storm','fog'][i%4];const l=trip(w,to);assert.equal(new Set(l).size,3,to+l);const q=ask(w,to,l);assert(/says the guard/.test(q[1]),q[1]);if(i<2)console.log(q[1]);
  const s={player:{hp:2,maxHp:20}};assert.equal(result(s,l,l).good,3);assert.equal(s.player.hp,2);result(s,l,[]);assert.equal(s.player.hp,1);}
});
