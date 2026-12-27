import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{hour}=await import('../lib/sim.js'),{begin,turn}=await import('../lib/play.js'),{TRAILS,big}=await import('../lib/trails.js'),{STEPS}=await import('../lib/story.js');
const pick=l=>l[Math.floor(Math.random()*l.length)],PRINT=process.env.PRINT;
const LEVEL={1:['prints','map','drums'],2:['feather','halforc','cliff'],3:['grave','knock','light'],4:['lines','alone']};
test('the quests of every level come in order, every choice works, and then the big thing comes',()=>{
 const seen=new Set();let bigs={};
 for(const [n,l] of Object.entries(LEVEL))for(let g=0;g<(PRINT?1:25);g++){const w=grownWorld(g*17+Number(n));let r=begin({mode:'custom',className:pick(['Warrior','Mage','Rogue']),name:'T'},w);const s0=r.state;s0.first=false;s0.wins=5;s0.hubs=9;s0.player.stage=Number(n);s0.told_stage=9;s0.flew=true;s0.player.xp=STEPS[n-1];
  for(const id of l){let k=0;while(r.state.quest?.id!==id&&k++<400){const a=r.scene.action,o=a.options||[],q=o.find(x=>x.id==='q:'+id);r.state.player.xp=STEPS[n-1];r.state.player.hp=r.state.player.maxHp;if(k%2)hour(w);r.state.recent=r.state.recent.filter(x=>TRAILS[x.id]);
     if(q){r=turn(r.state,{id:q.id},w);if(PRINT)console.log('\n=== '+q.label+'\n'+r.scene.narration.join('\n'));continue;}
     const go=o.find(x=>['decline','go','leave','train'].includes(x.id))||pick(o);r=turn(r.state,a.type==='end'?{id:'return'}:a.type==='roll'?{auto:true}:a.type==='fight'?{id:'m:'+pick(a.moves).id}:{id:go.id},w);}
   assert.equal(r.state.quest?.id,id,'never offered: '+id);r=turn(r.state,{id:'accept'},w);
   for(let t=0;t<90;t++){const s=r.state,a=r.scene.action;s.player.hp=s.player.maxHp;if(!s.quest||a.type==='end')break;const o=(a.options||[]).filter(x=>!['decline','more','buy'].includes(x.id)),c=o.length?pick(o):a.options?.[0];if(a.type==='choice'&&!a.step)seen.add(id+'/'+c.label);
    for(const p of r.scene.narration)assert(p&&!/undefined|NaN|null|\[object/.test(p),p);
    r=turn(s,a.type==='fight'?{id:'m:'+pick(a.moves).id}:a.type==='roll'?{auto:true}:a.type==='pack'?{take:['rope','lamp','meat']}:{id:c.id},w);if(PRINT&&a.type!=='fight'){console.log((c?'> '+c.label:'> roll')+'\n'+r.scene.narration.join('\n'));}}
   if(!r.state.trail?.[id]){ // lost or walked away: it comes back later
    r.state.trail={...r.state.trail,[id]:w.tick-9};r.state.quest=null;}
   else r.state.trail[id]=w.tick-9;
   if(r.scene.action.type==='end')r=turn(r.state,{id:'return'},w);}
  if(n==='1'){assert(big(r.state,1));bigs.siege=(bigs.siege||0)+1;}if(n==='2'&&w.griffins?.cow>w.tick-40)bigs.griffin=1;if(n==='3'&&w.undead>=5)bigs.undead=1;}
 const all=Object.entries(TRAILS).flatMap(([id,q])=>q.stages.flat().map(a=>id+'/'+a.label)),missed=all.filter(x=>!seen.has(x));if(!PRINT){console.log('choices',all.length,'missed',missed.join(', '));assert.equal(missed.length,0);assert(bigs.griffin&&bigs.undead);}
});
