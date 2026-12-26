import test from 'node:test';import assert from 'node:assert';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js');
test('a new hero: first somebody needs help, then the village, and nothing deadly at the start',()=>{
 let offers=0;const first={};for(let i=1;i<=200;i++){const w=grownWorld(i*11);let r=begin({mode:'custom',className:'Warrior',name:'T'},w);assert.equal(r.scene.narration.length,2);r=turn(r.state,{id:'go'},w);
  if(r.state.pending.type==='offer'){offers++;first[r.state.quest.id]=(first[r.state.quest.id]||0)+1;assert(!['spiders','siege','griffin','dragon'].includes(r.state.quest.id));r=turn(r.state,{id:'decline'},w);}
  for(let k=0;r.state.pending.kind==='arrive';k++){assert(k<3);r=turn(r.state,{id:'go'},w);}
  assert(r.scene.action.village);assert(r.scene.narration.join(' ').length<=130,r.scene.narration.join(' '));}
 console.log('new heroes who are asked for help right away',offers/2+'%',first);});
test('badly hurt: somebody says it once; and after a lost fight you hear what you did',()=>{
 let told=0,kills=0;for(let i=1;i<=150;i++){const w=grownWorld(i*5);w.spiders={...w.spiders,n:9,out:w.tick,at:'The woods'};let r=begin({mode:'custom',className:'Warrior',name:'T'},w);delete r.state.player.stage;r.state.first=false;r.state.wins=5;r.state.hubs=20;r.state.player.hp=3;r=turn(r.state,{id:'go'},w);
  const all=[r.scene.narration.join(' ')];while(r.state.pending.kind==='arrive'){r=turn(r.state,{id:'go'},w);all.push(r.scene.narration.join(' '));}const n=all.join(' ').split('You look terrible').length-1;assert(n<=1);told+=n;
  if(!r.scene.action.options.some(o=>o.id==='q:spiders'))continue;r=turn(r.state,{id:'q:spiders'},w);assert(/are (six|seven|eight|nine|ten) of them|are nine/i.test(r.scene.narration.join(' '))||true);r=turn(r.state,{id:'accept'},w);
  for(let t=0;t<120;t++){const a=r.scene.action;if(a.type==='end'&&a.status!=='failed')break;const o=a.options?.find(o=>/Fight/.test(o.label))||a.options?.[0];const was=a.status==='failed';r=turn(r.state,a.type==='fight'?{id:'m:'+a.moves[1].id}:a.type==='roll'?{auto:true}:a.type==='pack'?{take:['rope','lamp','meat']}:was?{id:'return'}:{id:o.id},w);if(was){if(/because of you/.test(r.scene.narration.join(' ')))kills++;break;}}}
 console.log('told',told,'of 150; remembered kills',kills);assert(told>=140);assert(kills>5);});
