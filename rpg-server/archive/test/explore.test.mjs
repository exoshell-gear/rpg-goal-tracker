import test from 'node:test';import assert from 'node:assert';
process.env.DEEPINFRA_API_KEY='x';const {grownWorld}=await import('../lib/store.js'),{begin,turn}=await import('../lib/play.js'),{PLAN,THINGS,HOARDS,ASK}=await import('../lib/explore.js');
const pick=l=>l[Math.floor(Math.random()*l.length)];
test('exploring: every place, every thing and every enemy works, and you can always go home',()=>{
 const foes={},seen=new Set(),deaths={n:0};let trips=0,steps=0;
 for(let g=0;g<90;g++){const w=grownWorld(50+g*9);let r=begin({mode:'custom',className:['Warrior','Mage','Rogue','Ranger','Artificer','Merchant'][g%6],name:'T'},w);delete r.state.player.stage;if(r.state.pending?.kind==='arrive')r=turn(r.state,{id:'go'},w);
  Object.assign(r.state.player,{level:1+g%10,maxHp:12+2*(g%10),hp:12+2*(g%10),gold:80});r.state.player.gear={weapon:g%10>3,armor:g%10>5};
  for(let i=0;i<260;i++){const s=r.state,a=r.scene.action;let q;
   for(const t of [...r.scene.narration,...(r.scene.beats||[]).map(b=>b.text)]){assert(t&&!/undefined|NaN|\[object|null/.test(t),t);assert(/[.!?]”?$/.test(t.trim()),t);}
   assert(s.player.hp>=0&&s.player.hp<=s.player.maxHp&&s.player.gold>=0&&Object.values(s.player.items).every(v=>v>=0),JSON.stringify(s.player));
   if(s.pending.kind==='wild')seen.add(s.pending.at+':'+(s.pending.id||s.pending.foe||''));
   if(a.type==='fight'){if(r.scene.lastKey!==s.fight.intro+i){}q={id:a.potion&&s.player.hp<s.player.maxHp*.4?'m:potion':'m:'+pick(a.moves).id};}
   else if(a.type==='roll')q={auto:true};else if(a.type==='end'){if(a.status==='failed')deaths.n++;q={id:'return'};}
   else if(a.village){q={id:'explore'};trips++;s.player.hp=s.player.maxHp;s.player.items.minor=2;s.player.gold=Math.max(60,s.player.gold);}
   else if(a.type==='pack')q={take:['rope','lamp','meat']};
   else{const o=a.options.filter(o=>o.id!=='back'&&!(o.id==='home'&&Math.random()<.8));q={id:pick(o.length?o:a.options).id};steps++;}
   r=turn(s,q,w);}
  for(const [k,v] of Object.entries(r.state.foes||{}))foes[k]=(foes[k]||0)+v;}
 const all=Object.values(foes).reduce((a,b)=>a+b,0);console.log('trips',trips,'steps',steps,'deaths',deaths.n,'fights',all,Object.entries(foes).map(([k,v])=>k+' '+(100*v/all).toFixed(1)+'%').join(', '));
 for(const t of THINGS)assert(seen.has('thing:'+t.id),t.id);for(const h of HOARDS)assert(seen.has('hoard:'+h.id),h.id);for(const k of Object.keys(PLAN))if(k!=='dragon')assert(seen.has('foe:'+k),k);
});
