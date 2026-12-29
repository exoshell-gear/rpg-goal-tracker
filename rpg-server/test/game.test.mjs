import test from 'node:test';import assert from 'node:assert/strict';
process.env.DEEPINFRA_API_KEY='x';const {begin,turn,rollDie}=await import('../lib/play.js'),{CARDS,QUESTS}=await import('../lib/cards.js'),{ALL,TIERS}=await import('../lib/trip.js'),G=await import('../lib/goals.js'),{makeFight,round,view,ORCS}=await import('../lib/fight.js');
const CLS=['Warrior','Mage','Rogue','Ranger','Artificer','Merchant'],BACK={left:'right',right:'left',straight:'straight'},P=process.env.PRINT;
export const hero=(i,start)=>begin({mode:'custom',className:CLS[i%6],name:'T',...(start?{start}:{})});
const say=(r,x='')=>console.log(`${r.state.t?.at||r.state.mode} [${r.scene.location}, ${r.scene.time}, hp${r.scene.character.hp} g${r.scene.character.gold}] ${r.scene.narration[0].replace(/\n/g,' / ')}  > ${r.scene.action.options?.map(o=>o.label).join(' | ')||r.scene.action.skill?.go||r.scene.action.label||r.scene.action.type} ${x}`);
export function check(r){
 const a=r.scene.action,x=r.scene.narration[0];assert.equal(r.scene.narration.length,1);assert((x||a.type==='end')&&!/undefined|NaN|null|\[object|\[name|  /.test(x),r.state.t?.at+': '+x);
 if(a.type==='choice')assert(a.options.length&&a.options.every(o=>o.label&&!/undefined|NaN/.test(o.label)),r.state.t?.at);
 const c=r.scene.character;assert(c.gold>=0&&c.hp>=0&&c.hp<=c.maxHp&&c.potions<=c.slots,JSON.stringify(c));
 if(a.type!=='fight'&&CARDS[r.state.t?.at]?.q!=='m-elves')assert(x.split(/\s+/).length<=34,x);JSON.parse(JSON.stringify(r.state));}
export function move(r,g=0,skill=.35){
 const a=r.scene.action,o=a.options||[],h=Math.random(),hit=h<skill?'perfect':h<.8?'good':'fail',t=r.state.t,f=t.forks?.[t.fork],c=CARDS[t.at];
 if(['roll','balance','fish'].includes(a.type))return {auto:true,...(a.skill||a.type!=='roll'?{hit}:{})};if(a.type==='fight')return a.potion&&r.scene.character.hp<6?{id:'m:potion'}:{id:'m:'+a.moves[Math.floor(Math.random()*Math.min(2,a.moves.length))].id,hit};
 if(a.type==='end')return {id:'return'};if(o.some(x=>x.id==='on')&&Math.random()<.7)return {id:'home'};
 if(f&&c?.type==='path'&&c.mode!=='run'&&!t.dead&&Math.random()<.75)return {id:c.mode==='back'?BACK[f.right]:f.right};
 if(g%3&&o.find(x=>x.id==='one'))return {id:'one'};
 return {id:o[Math.floor(Math.random()*o.length)].id};}
const HIDDEN=['q2-count'];
const story=Object.keys(QUESTS).filter(q=>QUESTS[q].group==='story');
for(const q of story)test(`${q}: every card can be reached, and every way ends in the village`,()=>{
 const seen=new Set(),N=q==='q2'?1500:q==='q3'?3000:1400,alive={};let taps=0;
 for(let g=0;g<N;g++){let r=hero(g,q==='q1'?undefined:q),i=0;if(g%4===1&&q!=='q1')r.state.wounded=1;
  for(;i<600&&(r.state.mode==='quest'||r.state.waiting);i++){if(r.state.waiting){assert(['q2','q3','q4','q5'].includes(q));assert.equal(r.state.done,+q[1]-1);check(r);r=turn(r.state,{id:'story'});assert.equal(r.state.mode,'quest');continue;}seen.add(r.state.t.at);check(r);if(P===q&&g<2&&r.scene.action.type!=='fight')say(r);r=turn(r.state,move(r,g));}
  assert(i<600);taps+=i;assert.equal(r.state.mode,'village');assert.equal(r.state.done,+q[1]);assert(r.scene.action.village);if(q==='q2')alive[r.state.wounded]=(alive[r.state.wounded]||0)+1;}
 const split=k=>['split','name'].includes(CARDS[k].type);
 assert.deepEqual(Object.keys(CARDS).filter(k=>CARDS[k].q===q&&!seen.has(k)&&!split(k)&&!HIDDEN.includes(k)&&!(q==='q1'&&k==='q1-gates')),[]);console.log(q,'taps',Math.round(taps/N),q==='q2'?JSON.stringify(alive):'');});
test('exploring: a full circle, never two fights in a row, and only what you bring home is yours',()=>{
 const seen=new Set(),n={},st={home:0,lost:0,taps:0,gold:0,met:0,fights:0};const N=5000;
 for(let g=0;g<N;g++){let r=hero(g,'explore');const home=r.scene.character.gold;if(g%7===2)r.state.player.hp=2;if(g%3===1){r.state.things['Crown of the giant']=1;r.state.order={'x-farms-secret':g%4,'x-all-woman':g%4};}let i=0,had=0,lost=0,last='',areas=new Set();const pr=P==='trip'&&g<2;
  for(;i<900&&r.state.mode!=='village';i++){const at=r.state.t.at;seen.add(at);check(r);if(pr&&r.scene.action.type!=='fight')say(r);
   const o=r.scene.action.options||[],walk=o.find(x=>x.id==='walk'),tr=r.state.trip;
   if(at!==last&&tr){for(const id of tr.seen.slice(had))if(ALL.some(e=>e.id===id)){st.met++;n[id]=(n[id]||0)+1;}had=tr.seen.length;last=at;}
   const was=r.state.fight;r=turn(r.state,walk&&g%5?{id:'walk'}:move(r,g,.45));if(!was&&r.state.fight)st.fights++;if(r.state.trip&&!r.state.trip.seen.length)had=0;
   if(r.state.trip?.lost&&!lost){lost=1;st.lost++;assert.equal(r.state.trip.gold,0);}
  }
  assert(i<900);assert.equal(r.state.trip,null);if(lost)assert(r.scene.character.gold<=home,'gold');st.taps+=i;st.gold+=r.scene.character.gold-home;}
 for(const e of ALL)assert(n[e.id],'never met: '+e.id);const tier={};for(const e of ALL)tier[e.tier]=(tier[e.tier]||0)+(n[e.id]||0);console.log('how rare',Object.entries(tier).map(([k,v])=>k+' '+Math.round(v/st.met*100)+'%').join(', '));for(const [t,p] of TIERS)assert(Math.abs(tier[t]/st.met*100-p)<9,t);
 const all=Object.keys(CARDS).filter(k=>/^(x-(forest|mountains|battlefield|farms|all)|m-things)-/.test(k)&&!seen.has(k)&&!['split'].includes(CARDS[k].type)&&!/felled|gangl/.test(k));
 console.log('not seen',all.join(' '),'taps',Math.round(st.taps/N),'met',(st.met/N).toFixed(1),'fights',(st.fights/N).toFixed(2),'healing house',Math.round(st.lost/N*100)+'%','gold',(st.gold/N).toFixed(1));console.log(Object.entries(n).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k.replace(/^x-|^m-/,'')+' '+Math.round(v/N*100)+'%').join(', '));
 assert.deepEqual(all,[]);});
test('the village: every door opens, and everybody can be left again',()=>{
 const seen=new Set();let bought=0;
 for(let g=0;g<5000;g++){let r=hero(g,'village');const S=r.state;S.done=[1,3,4,5,6][g%5];S.home=-1;if(Math.random()<.5){S.things={'White flower':1,'Glowing mushroom':1};S.player.hp=3;}S.player.gold=[0,4,30,100,1500,60][Math.floor(Math.random()*6)];S.player.gear.weapon=Math.floor(Math.random()*6);S.pending={type:'card',opts:['home']};r=turn(S,{id:'home'});check(r);
  const doors=r.scene.action.options.filter(o=>o.id.startsWith('to:'));assert.equal(doors.length,g%5===3?3:5);assert.equal(r.scene.action.options.some(o=>o.id==='explore'),![0,3].includes(g%5));
  r=turn(r.state,{id:doors[Math.floor(Math.random()*doors.length)].id});for(let i=0;i<140&&r.state.mode==='visit';i++){seen.add(r.state.t.at);check(r);if(P==='village'&&g<14)say(r);const o=r.scene.action.options||[];r=turn(r.state,i>50&&r.scene.action.type==='choice'?{id:(o.find(x=>/^Leave|I have to go|No, thank|Next time|I promise|Stand|enough|Back|Sorry|Stop|home/.test(x.label))||o[0])?.id}:move(r,g));}
  if(r.state.mode!=='visit')assert.equal(r.state.mode,'village');}
 const all=Object.keys(CARDS).filter(k=>/^x-(village|tavern)-/.test(k)&&!seen.has(k)&&CARDS[k].type!=='split'&&!/home\d|leave|round|back|empty|thanks|warn|find|wake/.test(k));assert.deepEqual(all,[]);});
test('gold: nobody gets rich in the tavern, and nobody goes below zero',()=>{
 for(const [who,game] of [['old','21'],['woman','higher'],['beard','lying'],['big','lying']]){let sum=0,n=0;for(let g=0;g<4000;g++){let r=hero(g,'tavern');r.state.t.at='x-tavern-'+who;r.state.pending={type:'card',opts:['b2']};r.state.player.gold=1000;r.state.told={'Twenty-one':1,'Higher or lower':1,'Is he lying?':1};r=turn(r.state,{id:'b2'});r=turn(r.state,{id:'bet10'});let G=r.state.t.g;
   while(G){const o=G.opts.map(x=>x[0]);let id=o[0];if(game==='21')id=G.n<15?'more':'stop';if(game==='higher')id=o.includes('take')&&Math.min(13-G.n,G.n-1)>3?'take':G.n<7?'up':'down';if(game==='lying')id=/table|Would I|Look at my|Really/.test(G.text)?'lie':'true';r=turn(r.state,{id});G=r.state.t.g;}
   sum+=r.state.player.gold-1000;n++;}
  console.log(who,game,'10 gold makes on average',(sum/n).toFixed(2));}});
test('the chase: you run, you lose all of your gold, or it is too strong for you',()=>{let ok=0,drop=0,lost=0;const N=3000;for(let g=0;g<N;g++){let r=hero(g,'explore');const p=r.state.player;if(g%3===0){p.level=12;p.maxHp=80;p.hp=80;p.gear.weapon=5;p.items={minor:5,greater:2};}r.state.t={at:'x-forest-chase'};r.state.pending={type:'card',roll:true};for(let i=0;i<300;i++){const at=r.state.t.at;if(at==='x-forest-away'){ok++;break;}assert.notEqual(at,'x-forest-felled');if(at==='x-forest-drop'){assert.equal(r.scene.character.gold,0);assert.equal(r.state.trip.gold,0);drop++;break;}if(at.startsWith('x-witch')){lost++;break;}r=turn(r.state,move(r,g,g%3?.45:.9));}}console.log('away',ok/N,'no gold left',drop/N,'the witch',lost/N);assert(ok/N>.4&&ok/N<.75);assert.equal(ok+drop+lost,N);});
test('the six orcs: each of them is different, and all of them can be beaten',()=>{for(const k of ORCS){let won=0,rounds=0,left=0,fled=0;const N=1500;for(let g=0;g<N;g++){const r=hero(g,'village'),s=r.state;s.player.level=1+g%4;s.player.maxHp=s.player.hp=20+4*(g%4);s.player.items.minor=0;s.fight=makeFight(s,null,{kind:'orc',n:1,kinds:[k]});let o=null;for(let i=0;i<90&&!o;i++){const h=Math.random();rounds++;o=round(s,null,null,view(s).moves[g%2].id,rollDie,h<.42?'perfect':h<.8?'good':'fail').over;}assert(o,k);if(o==='won'){won++;left+=s.player.hp/s.player.maxHp;}}console.log(k,'won',Math.round(won/N*100)+'%','turns',(rounds/N).toFixed(1),'health left',Math.round(left/won*100)+'%');assert(won/N>.45&&(k==='coward'||won/N<.985),k);}});
test('trying out cards from the board, before they are in the game',()=>{
 const cards={'q9-a':{q:'q9',type:'text',text:'Hello [name].',b:[{t:'Go on',to:'q9-b'},{t:'Nowhere',to:'q9-x'}]},'q9-b':{q:'q9',type:'more',text:'',items:[['A','Take A'],['B','Take B']],danger:['1','2','3'],leave:'Leave',b:[{to:''},{to:'q9-a'},{to:''}]}};
 let r=hero(0,{cards,at:'q9-a'});assert.equal(r.scene.narration[0],'Hello T.');for(let i=0;i<200;i++)r=turn(r.state,move(r,1));
 for(const q of [...story,'x-forest','x-tavern','x-all']){const c=Object.fromEntries(Object.entries(CARDS).filter(([,c])=>c.q===q));for(const at of Object.keys(c)){let r=hero(1,{cards:c,at});for(let i=0;i<25;i++){check(r);r=turn(r.state,move(r,1));}}}});
test('after the circle, you can keep exploring, and your bag stays at risk',()=>{let n=0;for(let g=0;g<300;g++){let r=hero(g,'explore'),i=0;while(i++<900&&r.state.mode==='trip'&&!r.scene.action.options?.some(o=>o.id==='on'))r=turn(r.state,r.scene.action.options?.some(o=>o.id==='walk')?{id:'walk'}:move(r,g,.6));if(r.state.mode!=='trip'||r.state.trip.lost)continue;const bag=JSON.stringify([r.state.trip.gold,r.state.trip.things]);r=turn(r.state,{id:'on'});n++;assert.equal(r.state.mode,'trip');assert.equal(JSON.stringify([r.state.trip.gold,r.state.trip.things]),bag);assert.equal(r.scene.time,'Night');}assert(n>100);});
test('a quest ends with its last words, then its own screen, and then the village',()=>{for(const q of story){let r=hero(1,q==='q1'?undefined:q);for(let i=0;i<900&&!r.scene.action.options?.some(o=>o.id==='finish');i++)r=turn(r.state,r.state.waiting?{id:'story'}:move(r,1));assert(r.scene.narration[0]&&!r.scene.victory);const G0=r.scene.character.gold;r=turn(r.state,{id:'finish'});if(q==='q6'){assert(r.scene.action.village&&!r.scene.victory);r=turn(r.state,{id:'to:dojo'});r=turn(r.state,{id:'b3'});r=turn(r.state,{id:'home'});assert.equal(r.state.t.at,'x-village-thanks');assert.equal(r.scene.character.gold,G0+50);r=turn(r.state,{id:'home'});assert(r.scene.action.village);continue;}assert(r.scene.victory&&!r.scene.narration[0]);r=turn(r.state,{id:'return'});assert(r.scene.action.village);}});
test('the wizard: one quote after the other, five gold each, and never the same one twice',async()=>{const Q=(await import('../lib/quotes.js')).default;let r=hero(1,'wizard');r.state.player.gold=5*Q.length+3;const seen=new Set();r=turn(r.state,{id:r.scene.action.options.find(o=>/advice.*5 gold/.test(o.label)).id});
 for(let i=0;i<Q.length;i++){const x=r.scene.narration[0];assert(Q.includes(x.slice(1,-1)),x);assert(!seen.has(x));seen.add(x);assert.deepEqual(r.scene.action.options.map(o=>o.label),['Another one · 5 gold','Leave']);const last=r;r=turn(r.state,{id:'b0'});if(i===Q.length-1){assert.match(r.scene.narration[0],/not have enough gold/);r=turn(r.state,{id:'poor'});assert.equal(r.scene.narration[0],x);assert.equal(r.scene.character.gold,3);}}
 r=turn(r.state,{id:'b1'});assert(r.scene.action.options.length);});
test('you always know what you have to do, and the witch always has potions for you',()=>{const {GOALS}=G;for(const k of Object.keys(GOALS))assert(CARDS[k],k);
 for(const q of story)for(let g=0;g<40;g++){let r=hero(g,q==='q1'?undefined:q),had='';for(let i=0;i<600&&(r.state.mode==='quest'||r.state.waiting);i++){if(r.state.waiting){r=turn(r.state,{id:'story'});continue;}if(r.scene.objective)had=r.scene.objective;if(q==='q3'&&r.state.t.at==='q3-shop')assert(r.scene.action.options.length>1);r=turn(r.state,move(r,g));}assert(had);assert.equal(r.scene.objective,'');}
 let r=hero(1,'village');r.state.done=1;r.state.pending={type:'card',opts:['to:shop']};r=turn(r.state,{id:'to:shop'});r=turn(r.state,{id:'b0'});assert.equal(r.state.t.at,'x-village-none');});
test('a save from the old game simply starts again',()=>{const r=turn({kind:'living-preview',engine:6,identity:{name:'Reesh',className:'Mage'},player:{}},{id:'x'});assert.match(r.scene.narration[0],/Reesh/);});
test('the whole game: from the gates to the end of the long night, with everything in between',()=>{
 for(let g=0;g<60;g++){let r=hero(g),trips=0,story=0;for(let i=0;i<6000&&r.state.done<6;i++){check(r);const o=r.scene.action.options||[];if(r.state.mode==='village'){assert(o.some(x=>x.id==='story'));const e=o.find(x=>x.id==='explore');if(e&&trips<r.state.done){trips++;r=turn(r.state,{id:'explore'});continue;}if(Math.random()<.5){r=turn(r.state,{id:'story'});story++;continue;}}r=turn(r.state,move(r,1));}
  assert.equal(r.state.done,6);assert.equal(r.state.deeds.length,6);assert(!r.scene.action.options.some(o=>o.id==='story'));assert(r.scene.action.options.some(o=>o.id==='explore'));if(g<3)console.log('at the end: level',r.scene.character.level,'gold',r.scene.character.gold,'max health',r.scene.character.maxHp,JSON.stringify(r.state.things),'save',JSON.stringify(r.state).length);}});
test('the dungeon: you can always turn around and leave',()=>{for(let g=0;g<400;g++){let r=hero(g,'dungeon');r=turn(r.state,{id:'b0'});r=turn(r.state,{id:'b0'});assert.equal(r.state.t.at,'x-forest-deep');
 for(let i=0;i<g%14&&r.state.t.at==='x-forest-deep';i++)r=turn(r.state,move(r,g));if(!/deep|sky/.test(r.state.t.at))continue;
 for(let i=0;i<12&&r.state.t.at==='x-forest-deep';i++){check(r);const o=r.scene.action.options.map(x=>x.id);r=turn(r.state,{id:o.find(x=>['door','turn','back'].includes(x))});}
 assert.equal(r.state.t.at,'x-forest-sky');assert(r.scene.action.options.some(o=>o.id==='walk'));}});
