import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js'),{QUESTS}=await import('../lib/board.js');
test('quest 2: every card can be reached, every way ends, and the shared world does not change',()=>{
 const w=grownWorld(5),before=JSON.stringify(w),seen=new Set(),lived={},P=+process.env.PRINT||0;let taps=0;const N=1500;
 for(let g=0;g<N;g++){let r=begin({mode:'custom',className:['Warrior','Mage','Rogue','Ranger','Artificer','Merchant'][g%6],name:'T',story:2},w),i=0;
  for(;i<300;i++){const a=r.scene.action,x=r.scene.narration[0];seen.add(r.state.tale.at);assert(x&&!/undefined|NaN|\[object|\[name/.test(x),x);assert(r.scene.character.hp>0||a.type==='fight'||r.scene.beats);
   if(g<P&&a.type!=='fight')console.log(`${r.state.tale.at} [${r.scene.location}, ${r.scene.time}, ${r.scene.character.hp}] ${x.replace(/\n/g,' / ')}  > ${a.options?.map(o=>o.label).join(' | ')||a.label||a.type}`);
   if(a.type==='end')break;JSON.parse(JSON.stringify(r.state));const o=a.options||[],h=Math.random(),hit=h<.35?'perfect':h<.8?'good':'fail';
   r=turn(r.state,a.type==='roll'?{auto:true,...(a.skill?{hit}:{})}:a.type==='fight'?{id:'m:'+a.moves[Math.floor(Math.random()*2)].id,hit}:{id:(g%3&&o.find(x=>x.id==='one')||o[Math.floor(Math.random()*o.length)]).id},w);}
  assert(i<300);taps+=i;lived[r.state.wounded]=(lived[r.state.wounded]||0)+1;assert(r.state.wounded>=1&&r.state.wounded<=6);if(g<P)console.log('lived',r.state.wounded,'\n');}
 assert.equal(JSON.stringify(w),before);const all=Object.keys(QUESTS[2].cards).filter(k=>k!=='count');assert.deepEqual(all.filter(k=>!seen.has(k)),[]);console.log('lived',lived,'taps',Math.round(taps/N));
});
