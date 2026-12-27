// The seams between quests: you always hear how you got home, and nobody forgets that they just met you.
import test from 'node:test';import assert from 'node:assert';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn:raw}=await import('../lib/play.js');
const turn=(...a)=>{let r=raw(...a);for(;;){const p=r.state.pending;if(r.scene.action.type==='pack')r=raw(r.state,{take:['rope','lamp','meat']},...a.slice(2));else if(p?.type==='offer')r=raw(r.state,{id:'accept'},...a.slice(2));else return r;}};
test('after a lost fight you hear who brought you home, and nobody starts from zero',()=>{let n=0;
 for(let g=0;g<150;g++){const w=grownWorld(40+g*7);let r=begin({mode:'custom',className:['Warrior','Mage'][g%2],name:'A'},w),s=r.state;
  for(let i=0;i<90;i++){const a=r.scene.action,q=s.quest,lost=a.type==='end'&&a.status==='failed',who=q?.who;if(a.type==='choice'&&s.player.hp>4)s.player.hp=4;
   const p=a.type==='roll'?{auto:true}:a.type==='fight'?{id:'m:'+a.moves[1].id}:a.type==='end'?{id:'return'}:{id:(a.options.find(o=>o.id==='go')||a.options[0]).id};
   r=turn(s,p,w);s=r.state;if(lost){n++;const t=r.scene.narration.join(' ');assert.match(t,/wake up in the healing house/);if(q&&q.id!=='mine'&&q.id!=='siege'&&q.id!=='band')assert.match(t,/brought you here|carried you|got help/,q.id+': '+t);}}}
 assert.ok(n>20);});
