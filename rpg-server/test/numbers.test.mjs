import test from 'node:test';import assert from 'node:assert';
process.env.DEEPINFRA_API_KEY='x';const {howManyOrcs,danger}=await import('../lib/trouble.js'),{grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js'),{atlas}=await import('../lib/atlas.js');
test('the story and the fight agree about how many there are',()=>{
 assert.equal(howManyOrcs('Two orcs hear the goat.'),2);assert.equal(howManyOrcs('The old orc is stronger than he looks.'),1);for(const n of [1,2,3])assert(danger(n,0)&&danger(n,1));
 const c={};let seen=0;for(let i=1;i<=60;i++){const w=grownWorld(i*3);let r=begin({mode:'custom',className:'Warrior',name:'T'},w);r.state.first=false;r=turn(r.state,{id:'go'},w);r.state.player.level=9;r.state.player.maxHp=r.state.player.hp=28;
  for(let t=0;t<80;t++){const s=r.state,a=r.scene.action,p=s.pending;s.player.hp=28;const two=p.at==='foe'&&['orc','undead'].includes(p.foe)?/another one behind him|There are (two|three|four|five) of them/.test(r.scene.narration.join(' '))?2:1:0,n=p.n;
   const o=a.options||[];r=turn(s,a.type==='fight'?{id:'m:'+a.moves[0].id}:a.type==='roll'?{auto:true}:a.type==='end'?{id:'return'}:a.village?{id:'explore'}:a.type==='pack'?{take:['rope','lamp','meat']}:{id:(o.find(x=>x.id==='fight')||o.filter(x=>x.id!=='back'&&x.id!=='home')[Math.floor(Math.random()*o.filter(x=>x.id!=='back'&&x.id!=='home').length)]||o[0]).id},w);
   if(two&&r.scene.action.type==='fight'){seen++;assert.equal(n>1?2:1,two);assert.equal(r.state.fight.n,n);c[p.foe+n]=(c[p.foe+n]||0)+1;}}}
 console.log('fights checked',seen,c);assert(seen>50);});
test('the map knows every quest and every place',()=>{const a=atlas(grownWorld(5));assert.equal(a.places.length,15);assert(a.quests.every(q=>q.name&&q.places.length),JSON.stringify(a.quests.filter(q=>!q.places.length)));});
