// The storyteller: a bridge between the player and the world. It invents the scene, the plea and the ideas.
// It never decides what is true, what a plan achieves or how the die lands.
import {seal,callDM,MODEL,FALLBACK_MODEL} from './engine.js';
import {geography} from './geography.js';
import {NAMES,PLACES,PEOPLE} from './names.js';
import {FACTS,troubles,sourcesFor,sourceName,solved,read,say} from './facts.js';
import {findTrouble,openQuest,compileIdea,direct,resolve,remember,helpers,rollDie} from './story-rules.js';
import {newHero} from './player.js';
import {playerScene,playerText,privateMoney} from './player-view.js';
import {townServices,townAction} from './town.js';
import {canonFor} from './canon.js';
export const BUILD='B28',VERSION=5;
const copy=structuredClone;
function sync(s,snap){s.live=true;s.world=geography(snap.state);s.snapshotTick=snap.tick;s.worldDay=snap.worldDay;s.worldHour=snap.worldHour;s.nextWorldAt=snap.nextAt;s.worldEvents=(snap.events||[]).slice(0,10).map(e=>e.summary);return s;}
export function begin(input,snap){const h=newHero(input);return arrive(sync({kind:'living-preview',adventureId:'briarwatch-living',engineVersion:VERSION,turn:0,history:[],location:'village',deeds:[],bonds:{},passed:[],...h},snap));}
// Any older save keeps its hero, gold, gear and journal, and steps into the new game.
function upgrade(s){
 if(s.engineVersion===VERSION)return false;
 const deeds=(s.recentQuests||[]).map(q=>({title:q.title,status:q.status==='completed'?'completed':'abandoned',how:'',tick:0})).slice(-6);
 for(const k of ['recentQuests','rejected','agreement','encounters','intel','alerted','cargo','failed','contact','previousContacts','negotiationFailures','rewardShare','procedural','storyStartTurn'])delete s[k];
 s.player.party=[];s.player.className??=s.identity?.className;Object.assign(s,{engineVersion:VERSION,quest:null,pending:null,location:'village',deeds,bonds:s.bonds||{},passed:[]});if(s.player.hp<=0)s.player.hp=3;return true;
}
function arrive(s,extra={}){
 s.quest=null;s.pending=null;s.location='village';const {worst}=findTrouble(s);
 if(worst)s.quest=openQuest(s,worst.fact);
 return {state:s,context:{event:worst?'arrival':'quiet',...extra}};
}
function finish(s,ctx){remember(s);s.pending={type:'end',status:s.quest.status};return {state:s,context:{event:'end',...ctx}};}
export function turn(existing,input,snap,random=rollDie){
 const s=sync(copy(existing),snap);let worldChanged=false;
 if(s.world.expeditionParties?.[s.liveId]){delete s.world.expeditionParties[s.liveId];worldChanged=true;}
 if(upgrade(s))return arrive(s,{worldChanged});
 if(input.roll!==undefined||input.damageRoll!==undefined)throw Error('Dice are rolled by the game.');
 if(input.tavern===true||input.shop||input.useItem){if(s.pending?.type==='roll'&&!input.useItem)throw Error('Finish what you started first.');return townAction(s,input,random);}
 if(s.quest?.status==='active'&&s.pending?.type!=='end'&&solved(s.world,s.quest,s.snapshotTick)){s.quest.status='resolved';return finish(s,{worldChanged});}
 const p=s.pending;
 if(!p||p.type==='retry')return s.quest?.status==='active'?{state:s,context:{event:s.quest.title?'ideas':'arrival',worldChanged}}:arrive(s,{worldChanged});
 if(p.type==='end'){
  if(input.id==='rest'&&s.player.gold>=4&&s.player.hp<s.player.maxHp){const hp=s.player.hp;s.player.gold-=4;s.world.gold+=4;s.player.hp=s.player.maxHp;return {state:s,context:{event:'service',worldChanged:true,outcome:{message:'You sleep like the dead at the inn, and wake up feeling whole again.'},playerChanges:{healthLost:hp-s.player.hp}}};}
  if(input.id!=='return'&&input.id!=='retry')throw Error('Choose what to do next.');
  if(s.player.hp<=0)s.player.hp=Math.max(3,Math.ceil(s.player.maxHp/4));else if(p.status==='completed')s.player.hp=Math.min(s.player.maxHp,s.player.hp+Math.ceil(s.player.maxHp/8));
  return arrive(s,{worldChanged,after:p.status});
 }
 if(p.type==='roll'){
  if(input.auto!==true)throw Error('Roll the dice first.');
  const o=p.idea;s.pending=null;s.location=o.place;const r=resolve(s,o,random);
  const ctx={idea:o,...r,worldChanged:true,lastRoll:{die:20,roll:r.outcome.die}};
  return s.quest.status==='active'?{state:s,context:{event:'result',...ctx}}:finish(s,ctx);
 }
 if(p.type!=='choice')throw Error('Choose an available action.');
 if(input.id==='more'){if((p.rerolls||0)>=3)throw Error('Those are the best ideas you have right now.');return {state:s,context:{event:'ideas',worldChanged}};}
 if(input.id==='decline'){
  s.passed=[...(s.passed||[]),{fact:s.quest.fact,tick:s.snapshotTick}].slice(-20);
  if(!s.quest.beats.length)return arrive(s,{worldChanged,after:'declined',declined:s.quest.title});
  s.quest.status='abandoned';if(s.quest.who)s.bonds[s.quest.who]=Math.max(-5,(s.bonds[s.quest.who]||0)-1);return finish(s,{worldChanged});
 }
 const pick=p.options.find(o=>o.id===input.id);if(!pick)throw Error('Choose an available action.');
 s.pending={type:'roll',idea:pick.idea};return {state:s,context:{event:'attempt',idea:pick.idea,worldChanged}};
}
const RULES=`You are the storyteller of ${NAMES.world}, an interactive fantasy adventure for someone who has never played an RPG. The world below is a real simulation. Your job is to make the player feel it and to offer clever ways to act on it.
VOICE: second person, present tense. Say it the way you would tell it to a ten-year-old or a grandmother who has never heard of this place. Clarity beats drama, always. Everyday words, full natural sentences that connect to each other (because, so, but). Say things outright: never hint, never leave the listener to work out what something means. If you mention a thing, make clear what it is (not "the stores" but "the food we keep for everyone"). The first time a person appears in a quest, say in a few words who they are. Every sentence must earn its place. No filler, no scenery, no recap.
NEVER SOUND LIKE AN AI WRITER: no clipped dramatic fragments ("One day left. We starve by dawn."), no figures of speech ("bone dry", "a shadow falls"), no stock gestures (pale faces, clenched fists, slammed tables, clutched objects, sighs, whispers), no movie-trailer lines. People talk like ordinary worried, funny or stubborn people. They rarely say the hero's name. Swearing is fine only where a character would, kept mild.
LENGTH: the player is listening, so be brief. Never more than 45 words in total, in 1 or 2 short paragraphs. But a clear sentence is always better than a short puzzling one.
TRUTH: "world" and "result" are facts. Never contradict them, never invent armies, disasters, deaths, items or numbers that are not there. Only groups listed in the world exist: if there are no creatures, goblins or raiders, nobody mentions them attacking or coming. Small human details are yours to invent. Never mention game terms, dice, rolls, odds, risk, points, gold rewards or XP. Never tell the player what they could do: the ideas are shown separately.
PEOPLE: "canon" is the author's own description of the characters. It is for you, never to be read out or summarized to the player. Play each person by it: how they talk, what they want, what they are afraid of. Their past shows in what they do, not in speeches. "trust" says how well each knows the hero. Only a character with trust 4 or more may let ONE small personal truth slip, and only when the moment earns it. Nobody explains the friendship between the wizard and the dragon; nobody knows. Use the given names or, without one, what they are ("the witch"). Do not invent new named characters.
THE HERO is a hero. Never an errand boy.
IDEAS: always return exactly 5 (the weakest is thrown away), wildly different from each other in spirit: think of what a bold fighter, a trickster, a talker and a dreamer would each try. Specific to this exact moment, place and these people. At least one must make the player grin or say "wait, I can do that?", using something unexpected that is really in this world. A grandmother who has never played a game must be able to picture exactly what the hero does and why it might work, from the button alone. Name the real thing, person, place or trick. Good: "Lure the raiders into the flooded ditch", "Offer the dragon a goblin feast instead", "Dress as a trader and let them rob you" (these show the style only: never offer these three). Bad, never write like this: "Channel the storm’s fury", "Bargain with the beyond", "Study the patterns", "Ask for help", "Guard the edge". Each must plainly be a way to deal with the goal. Use what the world really has: enemies' weaknesses, other troubles turned into tools, people's wants. Never repeat anything in "alreadyTried". At most one may be "prepare".
Each idea is {"label": what the button says, 4 to 11 words, starts with a verb, concrete, no poetry, "attempt": one vivid present-tense sentence of the hero starting to do it, ending on the edge of the outcome, max 24 words, "how": "might"|"wits"|"presence", "nerve": "careful"|"solid"|"bold", "place": place id, "changes": which fact it would change (one of "canChange") or "prepare" for scouting, allies or setting something up, "using": only if that fact lists "needs", one of those, "who": id from "canHelp" if that person comes along or is asked for help, otherwise "nobody"}. If a label names a person helping, who must be that person. At least 4 of the 5 must directly change the first fact in canChange or its alternative.`;
const EVENTS={
 arrival:`TROUBLE FINDS THE HERO. The narration is 25 to 45 words, and simple: who comes to the hero, what is wrong, what happens if nobody helps. Say why it happened only if the world says why. Example of the right voice (never copy it): "A farmer named Elsin comes to see you. She looks after the food for the whole village. \"We only have enough food left for one more day,\" she says. \"After that, everyone here goes hungry. Can you help us?\"" Return {"title": 2 to 5 plain words that say what the trouble is, "goal": the problem to solve in plain words, 4 to 9 words, never how to solve it, "who": id of the person it matters to most, from "people", "narration": [...], "ideas": [5]}. Pick up from where the hero is and what just happened; the hero is already in the village and is NOT arriving. Do not describe the village again. That person comes to the hero, or the trouble itself bursts in. By the end the player must know what is wrong, who it hurts and why it cannot wait. Vary how trouble arrives: never two alike. Prefer a different person than last time when it makes sense.`,
 result:`THE DIE HAS BEEN CAST. Return {"facts": "one plain sentence: what changed, what is STILL wrong according to stillTrue, and exactly who the enemy is", "narration": [...], "ideas": [5]}. Everything after "facts" must agree with it. Show what the hero did and exactly what came of it, using result. legendary: people will tell this story for years. cursed: everything that could go wrong did. triumph: better than hoped. success: it works. costly success: it works and it hurts. setback: it fails, show how. disaster: it fails badly. If prepared is true, the plan worked as an opening and nothing more: stillTrue has NOT changed. Show a real advantage won (a guard bribed, a weakness seen, a door left open, trust earned) and why the goal is still just out of reach. Nobody is freed, fed, healed or beaten yet. Include the wound if hurt is not "no". The goal is NOT finished yet: end on what is still wrong or what changes now. The new ideas must grow out of this new moment.`,
 ideas:`Return {"ideas": [5]} only: five new ways, different in spirit from every one in alreadyTried and alreadyOffered.`,
 end:`THE ADVENTURE ENDS. Return {"narration": [...]} only, 30 to 50 words. status completed: show the deciding moment as a direct consequence of the hero's own idea, then what is different now for the people it hurt, with one line of dialogue true to who they are. This must feel earned and satisfying. failed: the hero falls; someone drags them out alive; the trouble is worse. abandoned: the hero walks away; show honestly what that leaves behind. resolved: it was settled by others before the hero could act; show who or how in a sentence.`
};
function brief(s,ctx){
 const w=s.world,t=s.snapshotTick||0,q=s.quest,f=FACTS[q.fact],trouble=troubles(w,t),can=[q.fact,f.or,...trouble.map(x=>x.fact)].filter((k,i,a)=>k&&a.indexOf(k)===i).slice(0,7);
 const o=ctx.outcome;
 return {event:ctx.event,firstEver:s.turn===0||undefined,
  hero:{name:s.identity.name,gender:s.identity.gender,calling:s.identity.className,past:s.identity.backstory||undefined,level:s.player.level,condition:s.player.hp<=s.player.maxHp/4?'badly wounded':s.player.hp<s.player.maxHp*.7?'wounded':'healthy',carries:s.player.equipment},
  problem:{now:say(w,q.fact,t),why:f.about,at:f.at,severity:q.severity>1?'desperate':q.severity>.6?'serious':'growing'},
  stillTrue:ctx.event==='end'?undefined:[say(w,q.fact,t),...(FACTS[q.fact].truth?[FACTS[q.fact].truth]:[])],
  quest:q.title?{title:q.title,goal:q.goal,who:q.who}:undefined,
  result:o?{idea:ctx.idea.label,attempt:ctx.idea.attempt,helper:ctx.idea.who||undefined,grade:o.grade,legendary:o.legendary,cursed:o.cursed,prepared:o.prepared||undefined,whatChanged:o.changed.map(c=>c.before+' → '+c.after),nothingChanged:o.changed.length?undefined:true,hurt:!o.hurt?'no':o.badlyHurt?'badly':'a little',madeWorse:o.extra.length?true:undefined,status:q.status}:ctx.event==='end'?{status:q.status}:undefined,
  heroWasJust:ctx.after?{outcome:ctx.after,...(ctx.declined?{refused:ctx.declined}:{lastDeed:(s.deeds||[]).at(-1)})}:undefined,
  canChange:ctx.event==='end'?undefined:can.map(k=>({fact:k,now:say(w,k,t),at:FACTS[k].at,about:FACTS[k].about,...(FACTS[k].from?{needs:sourcesFor(w,k).map(x=>x+' ('+sourceName(x)+')')}:{})})),
  canHelp:ctx.event==='end'?undefined:helpers(s),alreadyTried:q.tried,alreadyOffered:q.offered,
  world:{weather:w.weather,hour:s.worldHour,atWar:w.relations==='war',villageFree:w.control!=='goblins',otherTroubles:trouble.filter(x=>x.fact!==q.fact).slice(0,4).map(x=>say(w,x.fact,t)),goblins:say(w,'goblinFighters',t),recently:(s.worldEvents||[]).slice(0,6)},
  places:PLACES,people:Object.fromEntries(Object.entries(PEOPLE).map(([k,v])=>[k,{name:NAMES[k],role:v,trust:s.bonds?.[k]||0}])),
  canon:canonFor(['dragon','elves','smith','witch','wizard','shop','tavern']),
  pastDeeds:(s.deeds||[]).slice(-5),storySoFar:(s.history||[]).slice(-5).flatMap(h=>h.narration||[]).slice(-6)};
}
const FIRST=` This is the very first scene of the game. The hero arrived last night and knows nobody. Do not explain the village, the war or the dragon: get straight to the trouble, in words a newcomer understands.`;
// The few mistakes a storyteller makes that would break the world for the player.
function truthful(s,ctx,text){const q=s.quest,w=s.world,t=text.join(' ');counted(s,t,ctx.outcome?.changed.length?0:undefined);
 if(['roadRaiders','missingTravelers'].includes(q.fact)&&/\bgoblins?\b/i.test(t)&&w.goblinFront!=='road')throw Error('The raiders on the East Road are human bandits. There are no goblins in this scene.');
 if(/^goblin|Held$/.test(q.fact)&&/\b(?:bandits?|raiders? (?:from|on) the East Road)\b/i.test(t))throw Error('The enemy here is goblins, not bandits.');
 if(q.status==='active'&&ctx.event==='result'&&read(w,q.fact,s.snapshotTick)>0){
  if(/^(?:missingTravelers|dragonCouriersMissing|apprenticeMissing)$/.test(q.fact)&&!ctx.outcome.changed.length&&/\b(?:(?:is|are|now) (?:free|safe)|sets? (?:him|her|them) free|(?:shoves?|hands?|pushes|releases?|lets?|gives?|frees?|frees) (?:over )?(?:the |him|her|them|your )(?:traveler|prisoner|captive|courier|boy|apprentice)?s?\b[^.]{0,30}\b(?:toward|to you|go|over|free)|you (?:lead|carry|pull|drag|bring|guide) (?:him|her|them|the (?:traveler|prisoner|captive|courier|boy|apprentice)s?)\b[^.]{0,30}\b(?:out|away|home|back|free|safety))/i.test(t))throw Error('Nobody has been freed yet: '+say(w,q.fact,s.snapshotTick)+'. The hero only gained an opening.');
  if(q.fact==='riftPressure'&&!ctx.outcome.changed.length&&/\brift (?:closes|seals|is (?:closed|sealed|gone))\b/i.test(t))throw Error('The rift is not closed yet.');}
 return text;}
// One prisoner is one prisoner, in the scene and on the buttons.
function counted(s,t,v=read(s.world,s.quest.fact,s.snapshotTick)){if(v===1&&s.quest.fact==='missingTravelers'&&/\b(?:both|two|three|all)\b[^.]{0,20}\b(?:travelers|prisoners|captives)\b|\bthe (?:travelers|prisoners|captives)\b/i.test(t))throw Error('There is exactly ONE captive traveler. Write traveler, never travelers.');}
const words=x=>new Set(x.toLowerCase().replace(/[^a-z ]/g,'').split(' ').filter(y=>y.length>3));
const alike=(a,b)=>{const x=words(a),y=words(b),k=[...x].filter(z=>y.has(z)).length;return k/Math.max(1,Math.min(x.size,y.size))>=.75&&k>=2;};
const balanced=p=>(p.match(/["“”]/g)||[]).length%2===0;
function prose(raw,max){let a=raw?.narration;if(typeof a==='string')a=a.split(/\n+/);if(Array.isArray(a)){a=a.filter(x=>typeof x==='string'&&x.trim());if(a.length>2)a=[a[0],a.slice(1).join(' ')];}if(!Array.isArray(a)||!a.length||a.length>3||a.some(x=>typeof x!=='string'||!x.trim()))throw Error('narration must be a list of 1 or 2 paragraphs.');
 const out=a.map(x=>x.replace(/\s+/g,' ').trim()),count=()=>out.join(' ').split(' ').length;while(count()>max){const last=out.at(-1),cut=last.split(/(?<=[.!?…][”"’']?)\s+/);if(cut.length>1){cut.pop();out[out.length-1]=cut.join(' ');}else if(out.length>1)out.pop();else break;}if(count()>max+30)throw Error('Too long. Write at most 40 words.');
 if(out.some(p=>!/[.!?…]["”’']?$/.test(p)||!balanced(p)))throw Error('Finish every sentence and close every quotation.');
 if(/\b(?:dice|d20|roll of|XP|experience points|difficulty class|hit points)\b/i.test(out.join(' '))||out.some(x=>privateMoney.test(x)))throw Error('No game terms and no talk of village money.');
 return out.map(playerText);}
function ideas(s,raw,spare=[],loose=false){
 const list=Array.isArray(raw?.ideas)?raw.ideas:[],good=[],why=[],seen=new Set(loose?[]:[...(s.quest.tried||[]),...(s.quest.offered||[])].map(x=>x.toLowerCase()));
 for(const r of [...list,...spare]){try{const o=r.compiled||compileIdea(s,r);if(!loose)counted(s,o.label+' '+o.attempt);if(seen.has(o.label.toLowerCase())||!loose&&[...seen].some(x=>alike(x,o.label)))throw Error('Already used: '+o.label);if(!direct(s,o)&&good.filter(x=>!direct(s,x)).length>=1)throw Error('At least 3 ideas must directly change '+s.quest.fact+(FACTS[s.quest.fact].or?' or '+FACTS[s.quest.fact].or:'')+'.');seen.add(o.label.toLowerCase());good.push(o);if(good.length===4)break;}catch(e){why.push(e.message);}}
 return {good,why};}
// Only used if the storyteller is unreachable, so a player is never stuck.
function plain(s){const q=s.quest,f=FACTS[q.fact],at=PLACES[f.at],alt=f.or&&!sourcesFor(s.world,q.fact).length?f.or:q.fact,using=sourcesFor(s.world,alt)[0],m=q.beats.length;
 return [['Face the trouble head on at '+at,'might','bold'],['Look for a clever way around it at '+at,'wits','solid'],['Win people over and act together','presence','solid'],['Wait for the right moment, then strike','wits','careful'],['Take the long way and catch it by surprise','wits','solid'],['Stand your ground and refuse to give in','might','solid']].map(([label,how,nerve])=>({label:m?label+(m>1?' once more':' again'):label,attempt:'You take a breath and commit to the plan.',how,nerve,place:f.at,changes:alt,using,who:'nobody'}));}
function setChoices(s,list,rerolls=0){s.quest.offered=[...(s.quest.offered||[]),...list.map(o=>o.label)].slice(-16);s.pending={type:'choice',rerolls,options:list.map((idea,i)=>({id:String.fromCharCode(97+i),label:idea.label,idea}))};}
async function ask(s,ctx,provider,check){
 let err='',best=null;
 for(const [model,ms] of [[MODEL,14000],[FALLBACK_MODEL,14000],[MODEL,14000]]){
  try{const raw=JSON.parse(await provider([{role:'system',content:RULES+'\n\n'+EVENTS[ctx.event]+(ctx.event==='arrival'?(s.turn===0?FIRST:' The hero has lived here a while: never explain the village, the goblins or the dragon.'):'')+'\nReply with JSON only.'},{role:'user',content:JSON.stringify({...brief(s,ctx),fixThis:err||undefined})}],undefined,model,ms,ctx.event==='end'?450:1500));
   const r=check(raw,best);if(r.done)return r;best=r;err=r.why;}
  catch(e){err=(e.message||'Invalid').slice(0,260);}
  console.warn('Storyteller retry',model,ctx.event,err);
 }
 return best;
}
const lower=t=>t.charAt(0).toUpperCase()+t.slice(1);
export async function tell(s,ctx,onNarration,provider=callDM){
 let narration,source='ai';const q=s.quest,t=s.snapshotTick||0;
 if(ctx.event==='quiet'){s.pending={type:'end',status:'quiet'};narration=['For once, nobody needs saving. You take a seat by the fire at the tavern and listen. Sooner or later, someone always comes through that door with trouble.'];source='rules';}
 else if(ctx.event==='service'){narration=[ctx.outcome.message];source='rules';if(!s.pending)s.pending={type:'end',status:'quiet'};}
 else if(ctx.event==='attempt'){narration=[ctx.idea.attempt];source='rules';}
 else if(ctx.event==='end'){
  const r=await ask(s,ctx,provider,raw=>({done:true,narration:prose(raw,65)}));
  if(r)narration=r.narration;else{source='rules';narration=[{completed:'It works. '+lower(say(s.world,q.fact,t))+'. People who had given up this morning are looking at you like they might make it after all.',failed:'Your legs give out. The last thing you feel is someone dragging you away from the danger.',abandoned:'You walk away. Behind you, nothing has changed.',resolved:'By the time you act, it is already over. Others got there first.'}[q.status]];}
 }else{
  const wantsProse=ctx.event!=='ideas';
  const r=await ask(s,ctx,provider,(raw,best)=>{
   if(ctx.event==='arrival'){const title=String(raw.title||'').trim(),goal=String(raw.goal||'').trim();if(!title||!goal||goal.length>90)throw Error('Give a short title and goal.');if(!PEOPLE[raw.who])throw Error('who must be one of: '+Object.keys(PEOPLE).join(', '));q.title=title.slice(0,60);q.goal=goal.replace(/\.$/,'');q.who=raw.who;}
   const text=wantsProse?truthful(s,ctx,prose(raw,ctx.event==='arrival'?54:60)):null,{good,why}=ideas(s,raw,(best?.good||[]).map(compiled=>({compiled})));
   return {done:good.length>=3,narration:text,good,why:'Only '+good.length+' ideas were usable. '+[...new Set(why)].slice(0,3).join(' ')};
  });
  narration=r?.narration;
  if(!q.title){q.title='Trouble in '+NAMES.village;q.goal='Deal with this: '+say(s.world,q.fact,t);q.who='leader';}
  if(wantsProse&&!narration){source='rules';narration=[ctx.event==='arrival'?NAMES.leader+' finds you, out of breath. “I need you. '+lower(say(s.world,q.fact,t))+'. '+FACTS[q.fact].about+'”':ctx.outcome.won?'It works, though it is not over yet. Right now, '+say(s.world,q.fact,t)+'.':'It goes wrong, and you barely get clear. Right now, '+say(s.world,q.fact,t)+'.'];}
  let list=r?.good||[];if(list.length<3)list=ideas(s,{ideas:[]},[...list.map(compiled=>({compiled})),...plain(s)],true).good;
  setChoices(s,list,ctx.event==='ideas'?(s.pending?.rerolls||0)+1:0);
  if(!wantsProse)narration=(s.history||[]).at(-1)?.narration||['You think it over again.'];
 }
 const scene=publicScene(s,ctx,narration,source);scene.narration.forEach((x,i)=>onNarration?.(x,i));return scene;
}
const inventory=p=>[...p.equipment,...(p.className==='Ranger'&&p.ammo?['Arrows × '+p.ammo]:[]),...Object.entries(p.consumables||{}).filter(([,v])=>v>0).map(([k,v])=>({minor:'Healing potion',greater:'Wizard’s superior potion',ration:'Travel ration'}[k]||k)+' × '+v)];
function victory(s,ctx){const q=s.quest;if(ctx.event!=='end'||q.status!=='completed'||!ctx.reward)return undefined;const now=say(s.world,q.fact,s.snapshotTick),alt=FACTS[q.fact].or,after=q.start===now&&alt?say(s.world,alt,s.snapshotTick):now;
 return {title:q.title,goal:q.goal,before:lower(q.start),after:lower(after),gold:ctx.reward.gold,xp:ctx.reward.xp,level:ctx.reward.levels?s.player.level:undefined};}
function publicScene(s,ctx,narration,source){
 const p=s.player,q=s.quest,a=s.pending;s.turn++;
 if(ctx.event!=='ideas')s.history=[...(s.history||[]),{turn:s.turn,location:PLACES[s.location],objective:q?.title||NAMES.village,event:ctx.event,narration}].slice(-60);else s.history=[...s.history.slice(0,-1),{...s.history.at(-1),turn:s.turn}];
 const early=q&&!q.beats.length;
 const action=a.type==='choice'?{type:'choice',options:[...a.options.map(({id,label})=>({id,label})),...((a.rerolls||0)<3?[{id:'more',label:'Other ideas'}]:[]),{id:'decline',label:early?'Not my fight':'Walk away'}]}:a.type==='roll'?{type:'roll',label:a.idea.label}:
  {type:'end',status:a.status,outcome:{completed:'Quest completed',failed:'You have fallen',abandoned:'You walked away',resolved:'Others got there first',quiet:'A quiet moment'}[a.status],canReturn:true,quiet:a.status==='quiet',nextWorldAt:s.nextWorldAt,returnLabel:a.status==='quiet'?'Wait for news':a.status==='failed'?'Wake up':'Continue',...(a.status!=='failed'&&p.hp>0&&p.hp<p.maxHp&&p.gold>=4?{rest:{label:'Rest at the inn (4 gold)'}}:{})};
 if(a.type==='end')s.location='village';
 return playerScene({token:seal(s),adventureId:'briarwatch-living',title:NAMES.village,location:PLACES[a.type==='roll'?a.idea.place:s.location],objective:q&&a.status!=='quiet'?q.title:NAMES.village,objectives:q?.goal&&a.status!=='quiet'?[{label:q.goal,done:q.status==='completed'||q.status==='resolved'}]:[],narration,
  character:{...s.identity,hp:p.hp,maxHp:p.maxHp,gold:p.gold,xp:p.xp,level:p.level,companions:[],inventory:inventory(p)},action,turn:s.turn,narrationSource:source,town:a.type==='end'||a.type==='choice'&&early?townServices(s):a.type!=='roll'&&p.hp<p.maxHp?{shop:null,tavern:false,consumables:townServices(s)?.consumables||[]}:null,lastRoll:ctx.lastRoll,victory:victory(s,ctx),engineVersion:VERSION,build:BUILD});
}
