import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{hour}=await import('../lib/sim.js'),{begin,turn}=await import('../lib/play.js'),{GONE}=await import('../lib/quests.js');
const pick=l=>l[Math.floor(Math.random()*l.length)];
test('the old quests are never offered, and there is always something to do',()=>{
 const c={};let village=0,none=0,fights=0;
 for(let g=0;g<70;g++){const w=grownWorld(g*17+3);let r=begin({mode:'custom',className:pick(['Warrior','Mage','Rogue']),name:'T'},w);
  for(let i=0;i<150;i++){const s=r.state,a=r.scene.action,o=a.options||[];s.player.hp=s.player.maxHp;if(i%6===0)hour(w);
   for(const t of [...r.scene.narration,...(r.scene.beats||[]).map(b=>b.text)])assert(t&&!/undefined|NaN|\[object|null/.test(t),t);
   if(s.quest&&!(s.quest.id==='stormy'&&s.player.level<4))assert(!GONE.has(s.quest.id),s.quest.id);
   if(a.village&&a.type==='choice'){village++;const q=o.filter(x=>x.id.startsWith('q:'));if(!q.length)none++;for(const x of q)c[x.id]=(c[x.id]||0)+1;assert(o.some(x=>x.id==='explore'),JSON.stringify(a));}
   if(s.fight?.party)fights++;
   r=turn(s,a.type==='fight'?{id:'m:'+pick(a.moves).id}:a.type==='roll'?{auto:true}:a.type==='pack'?{take:['rope','lamp','meat']}:a.type==='end'?{id:'return'}:{id:(o.find(x=>/^Fight/.test(x.label))||pick(o.filter(x=>x.id!=='decline').length?o.filter(x=>x.id!=='decline'):o)).id},w);}}
 console.log('village visits',village,'without a quest',none,JSON.stringify(c),'fights with real groups',fights);
});
