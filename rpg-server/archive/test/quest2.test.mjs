import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js'),{QUESTS}=await import('../lib/board.js');
const HIDDEN={2:['count']},HOME={left:'right',right:'left',straight:'straight'},P=process.env.PRINT;
for(const q of [2,3,4,5,6])test(`quest ${q} of the story: every card can be reached, every way ends, and the shared world does not change`,()=>{
 const w=grownWorld(5),before=JSON.stringify(w),seen=new Set(),n={},N=q===2?1500:900;let taps=0,end=0,prev='';
 for(let g=0;g<N;g++){let r=begin({mode:'custom',className:['Warrior','Mage','Rogue','Ranger','Artificer','Merchant'][g%6],name:'T',story:q},w),i=0;if(g%4===1)r.state.wounded=1;
  for(;i<600;i++){const a=r.scene.action,t=r.state.tale,x=r.scene.narration[0];if(t.board!==q)break;seen.add(t.at);assert(x&&!/undefined|NaN|null|\[object|\[name/.test(x),t.at+': '+x);assert(a.type==='fight'||x.split(/\s+/).length<=36,x);
   if(P===String(q)&&g<2&&a.type!=='fight')console.log(`${t.at} [${r.scene.location}, ${r.scene.time}, ${r.scene.character.hp}] ${x.replace(/\n/g,' / ')}  > ${a.options?.map(o=>o.label).join(' | ')||a.skill?.go||a.label||a.type}`);
   if(a.type==='end'){end++;if(QUESTS[q].last)break;}
   JSON.parse(JSON.stringify(r.state));const o=a.options||[],h=Math.random(),hit=h<.35?'perfect':h<.8?'good':'fail';let id=o[Math.floor(Math.random()*o.length)]?.id;
   const f=t.forks?.[t.fork];if(f&&QUESTS[q].cards[t.at].type==='path'&&!t.dead&&Math.random()<.75)id=QUESTS[q].cards[t.at].mode==='there'?f.right:HOME[f.right];
   if(g%3&&o.find(x=>x.id==='one'))id='one';if(a.type==='end')id='return';
   r=turn(r.state,a.type==='roll'?{auto:true,...(a.skill?{hit}:{})}:a.type==='fight'?{id:'m:'+a.moves[Math.floor(Math.random()*2)].id,hit}:{id},w);}
  assert(i<600);taps+=i;if(q===2)n[r.state.wounded]=(n[r.state.wounded]||0)+1;}
 assert.equal(end,N);assert.equal(JSON.stringify(w),before);assert.deepEqual(Object.keys(QUESTS[q].cards).filter(k=>!seen.has(k)&&!HIDDEN[q]?.includes(k)),[]);console.log('quest',q,'taps',Math.round(taps/N),q===2?JSON.stringify(n):'');
});
test('the wizard: exactly one of the three is right, and that is only possible for one place',()=>{
 const w=grownWorld(5),seen=new Set();for(let g=0;g<200;g++){let r=begin({mode:'custom',className:'Warrior',name:'T',story:6},w);for(let i=0;r.state.tale.at!=='where'&&i<200;i++){const a=r.scene.action,o=a.options||[];r=turn(r.state,a.type==='fight'?{id:'m:'+a.moves[0].id,hit:'good'}:{id:o.at(-1).id},w);}
  const p=r.state.tale.puzzle,places={castle:'in his castle',mine:'in the mine',tower:'in the watchtower'};seen.add(p.right);
  const ok=Object.entries(places).filter(([,at])=>p.lines.filter(l=>l.includes('not')?!l.includes(at):l.includes(at)).length===1).map(([k])=>k);assert.deepEqual(ok,[p.right]);}
 assert.equal(seen.size,3);
});
