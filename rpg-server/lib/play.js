// One player's turn. The world decides what is wrong, the player decides what to do, the die decides how it goes.
import {randomInt} from 'node:crypto';
import {QUESTS,meet} from './quests.js';
import {pass,log,dragonMood} from './sim.js';
import {newHero,gainXp} from './player.js';
import {seal} from './engine.js';
export const BUILD='B31',ENGINE=6,ID='briarwatch-living';
export const rollDie=n=>randomInt(1,n+1);
const say=(v,...a)=>typeof v==='function'?v(...a):v;
const num=v=>Math.max(0,Math.round(v));
export function begin(identity,w){const s={kind:'living-preview',adventureId:ID,engine:ENGINE,turn:0,history:[],met:[],recent:[],...newHero(identity)};s.player.gold=10;outfit(s);return arrive(s,w,[]);}
function outfit(s){const p=s.player;p.items={minor:0,greater:0,ration:0,...(p.consumables||{}),...(p.items||{})};delete p.consumables;p.mushrooms??=0;p.gear??={weapon:!!p.equipment?.includes('Tempered weapon'),armor:!!p.equipment?.includes('Forged armor')};}
// A character saved by the old game keeps everything they earned.
export function upgrade(s){if(s.engine===ENGINE)return s;const n={kind:s.kind,adventureId:ID,engine:ENGINE,turn:s.turn,history:s.history||[],met:[],recent:[],identity:s.identity,player:s.player,liveId:s.liveId,moved:true};if(n.player.hp<=0)n.player.hp=n.player.maxHp;outfit(n);return n;}
function arrive(s,w,before){
 const list=Object.entries(QUESTS).filter(([id,q])=>q.when(w,s)&&!s.recent.some(r=>r.id===id&&w.tick-r.t<r.wait)).sort((a,b)=>b[1].weight(w)-a[1].weight(w));
 if(!list.length)return quiet(s,w,before);
 const [id,q]=list[0];s.quest={id,stage:0,tried:[],goal:say(q.goal,w),title:q.title};
 if(q.captive)s.quest.captive=q.captive;
 return show(s,w,[...before,meet(s,q.who)+' '+q.open(w)[0]],{fresh:true});
}
const ELVES=['Two high elves are sitting on the village wall and laughing. “Did you feel that?” one of them asks you. “All those hours, gone in one second. Somebody pressed a button.”','A high elf is lying in the middle of the road, looking at the sky. “Do not worry,” he tells you. “They only keep going while you are watching.” Everyone walks around him.','“You again,” says a high elf with very big eyes. “I liked your last face better.” The people nearby shake their heads.'];
const CALM=['For now, nobody needs you. The hammer of the blacksmith rings through the village, and the giant wolf is asleep in the sun. Children are using it as a pillow.','It is a quiet day in Briarwatch. The shopkeeper is sweeping in front of his door, and he nods when he sees you.','Nothing is wrong right now. You sit on the wall and look at the mountain. The dragon is up there somewhere, and she is quiet too.'];
function quiet(s,w,before){s.quest=null;s.calm=(s.calm||0)+1;return show(s,w,[...before,s.calm%4===2?ELVES[Math.floor(s.calm/4)%ELVES.length]:CALM[s.calm%CALM.length]],{end:'quiet'});}
const stageOf=s=>QUESTS[s.quest.id].stages[s.quest.stage];
function options(s,w){
 const c=s.quest,open=stageOf(s).filter(a=>!c.tried.includes(c.stage+a.id)&&(!a.ok||a.ok(w,s,c)));return open;
}
export function need(s,a){const p=s.player;return Math.max(2,Math.min(17,[9,12,15][a.tier]-(p.skills[a.how]||0)-Math.min(4,Math.floor(p.level/5))-(a.how==='might'&&p.gear.weapon?2:0)-(s.quest.escort?2:0)));}
export function turn(s,input,w,random=rollDie){
 s=upgrade(s);
 if(s.moved){delete s.moved;return arrive(s,w,[]);}
 if(input.shop||input.useItem||input.heal)return service(s,input,w);
 const a=s.pending;
 if(a.type==='end'){
  if(input.id!=='return')throw Error('Choose an available action.');
  if(a.status==='failed')return wake(s,w);
  if(a.status==='quiet'){for(let i=0;i<24;i++){pass(w,1);if(i>=5&&Object.entries(QUESTS).some(([id,q])=>id!=='patrol'&&q.when(w,s)&&!s.recent.some(r=>r.id===id&&w.tick-r.t<r.wait)))break;}return arrive(s,w,[]);}
  pass(w,3);return arrive(s,w,[]);
 }
 if(a.type==='roll'&&!stageOf(s)?.some(o=>o.id===a.act))return arrive(s,w,[]);
 const q=QUESTS[s.quest.id],c=s.quest;
 // The world moves on without the player.
 if(!q.when(w,s)&&!(a.type==='roll'&&c.stage>0)&&!c.meal){s.recent.push({id:c.id,t:w.tick,wait:6});return show(s,w,[say(q.over,w,s)],{end:'resolved'});}
 if(a.type==='roll')return act(s,w,random);
 if(input.id==='decline'){s.recent.push({id:c.id,t:w.tick,wait:c.tried.length?18:12});if(!c.tried.length)return arrive(s,w,['You say no and walk on.']);return show(s,w,['You turn around and walk away. The problem is still there, and now everyone knows that you are not going to fix it.'],{end:'abandoned'});}
 if(input.id==='more'){c.page=(c.page||0)+1;return show(s,w,s.history.at(-1).narration,{again:true});}
 const pick=options(s,w).find(o=>o.id===input.id);if(!pick){if(!stageOf(s).some(o=>o.id===input.id))throw Error('Choose an available action.');return show(s,w,['Things have changed while you were thinking, and that is not possible anymore.']);}
 s.pending={type:'roll',act:pick.id};pick.cost?.(s,w);
 if(pick.sure){s.pending=null;const r=act(s,w,random,pick,[say(pick.go,w,s,c)]);return r;}
 return show(s,w,[say(pick.go,w,s,c)],{roll:pick});
}
function act(s,w,random,sure,lead=[]){
 const q=QUESTS[s.quest.id],c=s.quest,a=sure||stageOf(s).find(x=>x.id===s.pending.act),die=sure?null:random(20),n=sure?0:need(s,a),won=sure||die===20||die!==1&&die>=n;
 const lastRoll=die?{roll:die}:undefined;c.tried.push(c.stage+a.id);c.rolls=(c.rolls||0)+1;
 const text=[...lead];let place=a.at;
 if(won){
  const next=a.next===undefined?null:say(a.next,w,s,c);
  text.push(say(a.win,w,s,c));
  if(q.heal&&s.player.hp<s.player.maxHp&&c.id==='herbs')s.player.hp=Math.min(s.player.maxHp,s.player.hp+1);
  if(next!==null){c.stage=next;return show(s,w,text,{lastRoll,place});}
  return complete(s,w,text,{lastRoll,best:die===20});
 }
 text.push(say(a.lose,w,s,c));
 const harm=a.harm??(die===1?5+random(3):2+random(3));if(harm)s.player.hp=Math.max(0,s.player.hp-Math.max(1,harm-(s.player.gear.armor?1:0)));
 if(s.player.hp<=0){s.recent.push({id:c.id,t:w.tick,wait:0});return show(s,w,[...text,'You try to stand up, but your legs do not listen anymore. Then everything goes dark.'],{lastRoll,place,end:'failed'});}
 if(!options(s,w).length){s.recent.push({id:c.id,t:w.tick,wait:24});return show(s,w,[...text,'You have tried everything you can think of. This time you have to go back with empty hands.'],{lastRoll,place,end:'abandoned'});}
 return show(s,w,text,{lastRoll,place});
}
function complete(s,w,text,x){
 const q=QUESTS[s.quest.id],p=s.player;q.done(w,s);const gold=q.gold+(x.best?10:0),xp=q.xp;p.gold+=gold;const up=gainXp(p,xp);if(q.heal)p.hp=Math.min(p.maxHp,p.hp+q.heal);
 s.recent=s.recent.filter(r=>w.tick-r.t<100);s.recent.push({id:s.quest.id,t:w.tick,wait:{patrol:96,wizard:30}[s.quest.id]||8});
 return show(s,w,[...text,say(q.end,w,s)],{...x,end:'completed',victory:{title:q.title,goal:s.quest.goal,before:q.before,after:q.after,gold,xp,level:up?p.level:undefined}});
}
function wake(s,w){
 const p=s.player,bill=Math.floor(p.gold/4);p.gold-=bill;p.hp=p.maxHp;pass(w,24);log(w,'info','A stranger was carried into the healing house and woke up a day later.');
 return arrive(s,w,[`You wake up in the healing house. A whole day has passed, and the village did not wait for you.${bill?` The healers take ${bill} gold for their work.`:' You have no gold, so the healers let you go for free.'}`]);
}
const GOODS=[['minor','potion','Healing potion',8,'Made by the witch. Heals some of your wounds.'],['greater','great','Wizard’s potion',60,'Made by the wizard. Heals all of your wounds.'],['ration','food','Food',4,'Heals a little. Orcs like it too.'],['weapon','weapon','Better weapon',40,'Made by the blacksmith. Helps in every fight.'],['armor','armor','Armor',50,'Made by the blacksmith. You get hurt less.']];
const healPrice=s=>Math.max(2,Math.ceil((s.player.maxHp-s.player.hp)*.8));
export function town(s,w){
 const a=s.pending,p=s.player;if(a?.type==='roll'||a?.status==='failed')return null;const home=a?.type==='end'||!s.quest?.tried.length,hurt=p.hp<p.maxHp;
 return {shop:home?GOODS.map(([id,k,name,price,description])=>({id,name,description,price:w.shop[k]<=1&&['minor','ration'].includes(id)?Math.ceil(price*1.5):price,stock:w.shop[k]>0?1:0,kind:p.gear[id]===undefined?'consumable':'gear',owned:p.gear[id]===undefined?p.items[id]:p.gear[id]})):null,heal:home&&hurt?{price:healPrice(s)}:null,
  consumables:hurt?GOODS.filter(([id])=>p.items[id]>0).map(([id,,name,,description])=>({id,name,description,owned:p.items[id]})):[]};
}
function service(s,input,w){
 const t=town(s,w),p=s.player;if(!t)throw Error('Finish what you are doing first.');let text;
 if(input.shop){const g=t.shop?.find(x=>x.id===input.shop),[,k]=GOODS.find(x=>x[0]===input.shop)||[];if(!g||!g.stock||p.gold<g.price||g.kind==='gear'&&g.owned)return show(s,w,['The shopkeeper shakes his head. Someone else was faster, or it costs more now.'],{keep:true});p.gold-=g.price;w.shop[k]--;if(g.kind==='gear')p.gear[g.id]=true;else p.items[g.id]++;text=`The shopkeeper takes ${g.price} gold and puts it on the counter for you: ${g.name.toLowerCase()}.${w.shop[k]<=0?' It was the last one he had.':''}`;}
 else if(input.useItem){const g=t.consumables.find(x=>x.id===input.useItem);if(!g)throw Error('You cannot use that right now.');p.items[g.id]--;p.hp=g.id==='greater'?p.maxHp:Math.min(p.maxHp,p.hp+(g.id==='minor'?6:2));text=g.id==='greater'?'You drink the wizard’s potion. A second later, it is as if you were never hurt.':g.id==='minor'?'You drink the witch’s potion. It tastes like grass, but you feel better.':'You sit down and eat something. It helps a little.';}
 else{if(!t.heal||p.gold<t.heal.price)throw Error('You cannot do that right now.');p.gold-=t.heal.price;p.hp=p.maxHp;pass(w,3);text='You lie down in the healing house. The healers clean your wounds and make you rest for a few hours. When you get up, you feel like new.';}
 return show(s,w,[text],{keep:true});
}
function show(s,w,narration,x={}){
 const p=s.player,q=s.quest;let action;s.turn++;
 if(x.roll)action={type:'roll',label:x.roll.label};
 else if(x.end){s.pending={type:'end',status:x.end,victory:x.victory};action=endAction(x.end);}
 else if(x.keep){action=s.pending.type==='end'?endAction(s.pending.status):choices(s,w);if(s.pending.victory)x.victory=s.pending.victory;}
 else action=choices(s,w);
 if(x.again)s.history[s.history.length-1]={...s.history.at(-1),turn:s.turn};else s.history=[...s.history,{turn:s.turn,narration}].slice(-40);
 const status=x.end||(s.pending?.type==='end'?s.pending.status:null),done=['completed','resolved'].includes(status);
 const place=x.roll?.at||x.place||(s.quest?.tried.length&&!status?s.place:null)||'Briarwatch';s.place=place;
 return {state:s,lastRoll:x.lastRoll,scene:{adventureId:ID,title:'Briarwatch',location:place,objective:q&&status!=='quiet'?q.title:'Briarwatch',objectives:q&&status!=='quiet'?[{label:q.goal,done}]:[],narration,
  character:{...s.identity,hp:num(p.hp),maxHp:p.maxHp,gold:p.gold,xp:p.xp,level:p.level,companions:[],inventory:bag(s)},action,turn:s.turn,town:town(s,w),lastRoll:x.lastRoll,victory:x.victory,build:BUILD}};
}
const endAction=status=>({type:'end',status,quiet:status==='quiet',outcome:{failed:'You have fallen',abandoned:'You walked away',resolved:'Others got there first',quiet:'A quiet moment',completed:'Quest completed'}[status],canReturn:true,returnLabel:status==='quiet'?'Wait until something happens':status==='failed'?'Wake up':'Continue'});
function choices(s,w){
 s.pending={type:'choice'};const all=options(s,w),n=all.length,start=n>4?((s.quest.page||0)*4)%n:0,list=n>4?Array.from({length:4},(_,i)=>all[(start+i)%n]):all;
 return {type:'choice',options:[...list.map(a=>({id:a.id,label:a.label})),...(n>4?[{id:'more',label:'Other ideas'}]:[]),{id:'decline',label:s.quest.tried.length?'Walk away':'Not my fight'}]};
}
function bag(s){const p=s.player,base=(s.identity.inventory||[]).slice(0,5);return [...base,...(p.gear.weapon?['Better weapon']:[]),...(p.gear.armor?['Armor']:[]),...(p.mushrooms?['Glowing mushrooms × '+p.mushrooms]:[]),...GOODS.filter(([id])=>p.items[id]>0).map(([id,,name])=>name+' × '+p.items[id])];}
export const sealed=r=>({...r.scene,token:seal(r.state)});
