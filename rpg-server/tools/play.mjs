// Plays like a person and checks what is on the screen. node play.mjs <games> <turns> [print]
process.env.DEEPINFRA_API_KEY='x';const R='../lib/';const {grownWorld}=await import(R+'store.js'),{begin,turn}=await import(R+'play.js'),{hour}=await import(R+'sim.js');
const [G,T,P]=[+process.argv[2]||20,+process.argv[3]||200,process.argv[4]];const pick=l=>l[Math.floor(Math.random()*l.length)],bad={},add=(k,x)=>{(bad[k]??=[]).push(x)};const seen={},forged=[];let turns=0,hubs=0,empty=0;
for(let g=0;g<G;g++){const w=grownWorld(g*31+Date.now()%1000);let r=begin({mode:'custom',className:pick(['Warrior','Mage','Rogue']),name:'T'},w);r.state.player.gold=300;if(g%2)r.state.player.level=9;let prev=[],met=[],done={},last='';
 for(let i=0;i<T;i++){turns++;const s=r.state,sc=r.scene,a=sc.action,o=a.options||[],t=sc.narration.join(' '),night=sc.time==='Night';if(i%7===0)hour(w);
  if(P)console.log(`#${i} ${sc.location} ${sc.time} ${sc.weather} hp${sc.character.hp} ${sc.objective||''} <${last}>${sc.lastRoll?' ROLL'+sc.lastRoll.roll:''}\n   ${sc.narration.join('\n   ')}${sc.note?'\n   NOTE '+sc.note:''}\n   [${a.type}] ${o.map(x=>x.label).join(' | ')}`);
  if(/undefined|NaN|\[object/.test(t))add('broken',t);
  for(const l of sc.narration)if(l.length>45&&prev.slice(-12).includes(l)&&a.type!=='fight')add(sc.note?'old text after item':'same line again',l.slice(0,110));prev.push(...sc.narration.filter(x=>!sc.note));
  if((night||sc.weather!=='clear')&&/see very far|sun is (shining|warm)|blue sky/i.test(t))add('wrong light',sc.time+' '+sc.weather+': '+t.slice(0,130));
  if(!night&&sc.time!=='Evening'&&/snoring|\bthe moon\b|stars are|It is dark outside/i.test(t))add('night words by day',sc.time+': '+t.slice(0,130));
  if(s.pending?.id&&/^[wbze]-/.test(s.pending.id)&&s.pending.type==='step')seen[s.pending.id]=(seen[s.pending.id]||0)+1;if(s.out)seen.steps=(seen.steps||0)+1;if(sc.location==='The village hall')seen.mara=(seen.mara||0)+1;
  if(a.stake?.warn&&!sc.narration.at(-1).endsWith(a.stake.warn))add('warning is not the last sentence',sc.narration.at(-1));
  if(!sc.narration.length&&!sc.note&&!a.village)add('empty screen',sc.location+' '+(sc.objective||''));
  if(sc.note&&/badly hurt/.test(t))add('hurt after healing',t.slice(0,90));
  if(/He is alone/.test(t)&&a.type==='fight'&&/They did/.test(t))add('one is they',t);
  if(/warriors? from the village/.test(t)&&s.out){met.push(i);if(met.filter(x=>i-x<14).length>2)add('warriors again',t.slice(0,80));}
  if(a.type==='end'&&a.status==='completed'&&!sc.note){const h=w.tick;if(done[sc.objective]!==undefined&&h-done[sc.objective]<24)add('quest again too soon',sc.objective+' '+(h-done[sc.objective])+'h');done[sc.objective]=h;if(/That night/.test(sc.narration.at(-1))&&!night&&sc.time!=='Evening')add('that night, but '+sc.time,sc.objective);}
  if(a.village&&a.type==='choice'){hubs++;if(!o.some(x=>x.id.startsWith('q:')))empty++;}
  let inp;const c=sc.town?.consumables?.[0],pot=a.type==='choice'&&c&&sc.character.hp<sc.character.maxHp*.6;
  if(pot){inp={useItem:c.id};last='use '+c.id}else if(a.village&&sc.town?.shop?.[0]?.stock&&!sc.town.shop[0].full&&s.player.gold>20&&Math.random()<.3){inp={shop:'minor',qty:1};last='buy'}
  else if(a.village&&sc.town?.smith?.items.some(x=>x.price&&!x.cold&&x.price<=s.player.gold)&&Math.random()<.5){const x=pick(sc.town.smith.items.filter(x=>x.price&&x.price<=s.player.gold));inp={forge:x.id};last='forge '+x.id;forged.push(g)}
  else if(a.type==='fight'){inp={id:'m:'+pick(a.moves).id};last=inp.id}else if(a.type==='roll'){inp={auto:true};last='roll'}else if(a.type==='pack')inp={take:['rope','lamp','meat']};else if(a.type==='end'){inp={id:'return'};last='return'}
  else{const l=o.filter(x=>!/^Give up|^No, back/.test(x.label)||Math.random()<.08),x=pick(l.length?l:o);inp={id:x.id};last=x.label}
  if(s.player.hp<4&&!pot)s.player.hp=Math.ceil(s.player.maxHp/2);r=turn(s,inp,w);}}
console.log('met',JSON.stringify(seen),'forged',forged.length);console.log('turns',turns,'village',hubs,'without quest',empty);for(const [k,l] of Object.entries(bad)){const n={};l.forEach(x=>n[x]=(n[x]||0)+1);console.log('\n'+k,l.length);for(const [x,c] of Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,9))console.log('  ',c,x)}
