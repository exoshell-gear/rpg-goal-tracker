import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{hour}=await import('../lib/sim.js'),{begin,turn}=await import('../lib/play.js'),{GONE,QUESTS}=await import('../lib/quests.js'),{ready,STEPS}=await import('../lib/story.js');
const pick=l=>l[Math.floor(Math.random()*l.length)];
test('a new hero never fights or gets a quest about something that comes later',()=>{
 const HIDE=[[2,['griffin','imp']],[3,['undead','spider']],[4,['captain']]];let up=0;
 for(let g=0;g<40;g++){const w=grownWorld(g*17+3);let r=begin({mode:'custom',className:pick(['Warrior','Mage','Rogue']),name:'T'},w);const start=g%4;r.state.player.xp=STEPS[start+1]-80;r.state.player.stage=start+1;r.state.told_stage=start+1;
  for(let i=0;i<220;i++){const s=r.state,a=r.scene.action,o=a.options||[],n=s.player.stage;s.player.hp=s.player.maxHp;if(i%9===0)hour(w);
   if(s.fight&&!s.fight.practice)for(const [k,l] of HIDE)if(n<k)assert(!l.includes(s.fight.boss||s.fight.kind),n+' '+s.fight.kind);
   for(const x of o)if(x.id.startsWith('q:'))assert(ready(s,x.id.slice(2))&&!GONE.has(x.id.slice(2)),x.id);
   if(n<2)assert(!o.some(x=>['mara','hills','field'].includes(x.id))&&!r.scene.town?.smith);if(n<3)assert(!o.some(x=>x.id==='field'));
   if(i)assert.equal(r.scene.character.level,n);if(i)assert(r.scene.character.levelXp>=0&&r.scene.character.levelXp<=r.scene.character.levelNeed);
   r=turn(s,a.type==='fight'?{id:'m:'+pick(a.moves).id}:a.type==='roll'?{auto:true}:a.type==='pack'?{take:['rope','lamp','meat']}:a.type==='end'?{id:'return'}:{id:pick(o.filter(x=>!/^Give up/.test(x.label)).length?o.filter(x=>!/^Give up/.test(x.label)):o).id},w);if(r.state.player.stage>n)up++;}}
 assert(up>3);});
test('a hero from before the levels keeps everything',()=>{const w=grownWorld(5);let r=begin({mode:'custom',className:'Warrior',name:'T'},w);const p=r.state.player;delete p.stage;p.level=9;p.xp=5500;r=turn(r.state,{id:'go'},w);assert.equal(r.scene.character.level,9);for(const id of Object.keys(QUESTS))assert(ready(r.state,id));});
