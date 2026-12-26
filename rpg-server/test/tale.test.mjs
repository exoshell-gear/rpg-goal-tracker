import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js');
test('quest 1 of the story: every way through it ends, and the shared world does not change',()=>{
 const w=grownWorld(5),before=JSON.stringify(w),seen={},n={win:0,lose:0,turns:0,first:0};let printed=0;const N=600;
 for(let g=0;g<N;g++){let r=begin({mode:'custom',className:['Warrior','Mage','Rogue','Ranger','Artificer','Merchant'][g%6],name:'T',story:true},w);const smart=g%2;let last='',t=0,lost=0,blocked=0;const know=()=>{const T=r.state.tale,R=T.forks?.[T.fork]?.right;return T.at==='there'?R:T.at==='back'?({left:'right',right:'left',straight:'straight'})[R]:0;};
  const P=process.env.PRINT&&g<3;
  for(;t<400;t++){const a=r.scene.action,txt=r.scene.narration.join('\n');assert.equal(r.scene.narration.length,1);assert(txt&&!/undefined|NaN|null|\[object/.test(txt),txt);if(r.state.tale.at==='wake')lost=1;if(/^An orc blocks/.test(txt)){blocked++;assert(blocked<2,'the orc comes back');}assert(txt.length<=165||a.type==='fight',txt.length+' '+txt);if(a.type!=='fight'||!r.scene.beats){seen[txt]=1;if(P)console.log(`[${r.scene.location} hp${r.scene.character.hp}] ${txt}\n    > ${a.options?.map(o=>o.label).join(' | ')||a.type}`);}
   if(a.type==='end'){assert(r.scene.victory.gold>=20);n[lost?'lose':'win']++;break;}
   JSON.parse(JSON.stringify(r.state));
   const o=a.options||[];let i;if(a.type==='roll')i={auto:true};else if(a.type==='fight'){const h=Math.random();i={id:'m:'+a.moves[Math.floor(Math.random()*2)].id,hit:h<.3?'perfect':h<.75?'good':'fail'};}else i={id:(smart&&o.find(x=>x.id===know())||o[Math.floor(Math.random()*o.length)]).id};
   r=turn(r.state,i,w);}
  n.turns+=t;r=turn(r.state,{id:'return'},w);assert.match(r.scene.narration[0],/looking for adventure/);}
 assert.equal(JSON.stringify(w),before);console.log(n,'screens',Object.keys(seen).length,'taps',Math.round(n.turns/N));assert(n.win&&n.lose);
});
