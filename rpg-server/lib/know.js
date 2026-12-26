// What a player has been told so far. Nobody and nothing is mentioned before it has been introduced.
export const FACTS={
 landlady:[/\bLandlady\b/,'People here call the dragon the Landlady. She lives upstairs, she is always in a bad mood, and everybody has to pay her. Nobody says it when she can hear it.'],
 buttercup:[/\bButtercup\b/,'The wizard calls the dragon Buttercup. Nobody else is allowed to do that.'],
 undead:[/\bundead\b/i,'The undead are dead people and dead orcs who got up again. They do not know that they are dead, and they want to go home. Some say that a necromancer wakes them up, a magician who works with the dead. But nobody has ever seen one.'],
 griffin:[/\bgriffins?\b/i,'Griffins live on the cliffs. They are half lion and half eagle, and they are big enough to carry a cow.'],
 spider:[/\bspiders?\b/i,'Giant spiders are as big as dogs, and they never come alone.'],
 imp:[/\bimps?\b/i,'Imps are red, and they are not taller than your knee. They do not want to kill you. They want everything that you have in your pockets.'],
 mara:[/\bMara\b/,'Mara is the woman in charge of this village.'],
 smith:[/\bblacksmith|\bsmithy\b|\bforge\b/i,'The village has an old blacksmith who makes its weapons.'],
 boy:[/(?<!little |Little )\bboy\b(?! with a wooden)/i,'The blacksmith has a helper, a young boy.'],
 king:[/\borc king\b/i,'All of Veronium is at war with the orc king. Nobody here has ever seen him, but he keeps sending more orcs.'],
 wolf:[/(?<!like a |right )\bwolf\b/i,'The blacksmith’s boy has a magical wolf that is as tall as a cow, and the two of them go everywhere together.'],
 witch:[/\bwitch\b/i,'A witch lives in the enchanted forest, right next to the village. She makes healing potions, and nothing evil can get into her forest.'],
 wizard:[/\bwizard\b/i,'A wizard lives in this village. He is over 300 years old, which is still young for a wizard.'],
 elves:[/\bel(?:f|ves)\b/i,'High elves live in the woods. They eat glowing mushrooms, and they believe that this whole world is not real. Everyone thinks that they are crazy.'],
 dragon:[/\bdragon\b/i,'A white dragon lives on the mountain. She leaves the village alone as long as it feeds her.'],
 shop:[/\bshopkeeper\b/i,'There is only one shop here, and everybody knows the shopkeeper.'],
 healer:[/\bhealers?\b|\bhealing house\b/i,'The village has a healing house for people who are hurt.'],
 orcs:[/\borcs?\b/i,'Orcs camp near the village. An orc king sends them. They steal food, and they eat people.']
};
const BOTH='The blacksmith has a helper, a young boy. The boy has a magical wolf that is as tall as a cow, and they go everywhere together.';
export const learn=(s,text)=>{s.known??=[];for(const [k,[re]] of Object.entries(FACTS))if(!s.known.includes(k)&&re.test(text))s.known.push(k);};
export const unknown=(s,text)=>Object.entries(FACTS).filter(([k,[re]])=>!(s.known||[]).includes(k)&&re.test(text)).map(([k])=>k);
const teach=(s,keys)=>{if(keys.includes('wolf')&&!s.known.includes('wolf')&&!s.known.includes('boy')){s.known.push('smith','boy','wolf');return [BOTH,...teach(s,keys.filter(k=>!['smith','boy','wolf'].includes(k)))];}
 const out=[];for(const k of keys){if(s.known.includes(k))continue;if(k==='buttercup'&&!s.known.includes('wizard')){s.known.push('wizard');out.push(FACTS.wizard[1]);}s.known.push(k);out.push(FACTS[k][1]);learn(s,FACTS[k][1]);}return out;};
// Everything new in a few names, explained at once.
export const lesson=(s,labels)=>{s.known??=[];const keys=[...new Set(labels.flatMap(l=>unknown(s,l)))];return keys.length?teach(s,keys):[];};
// The last place before "at" where a new sentence can start without cutting somebody off while they speak.
function gap(text,at){let open=0,last=0;for(let i=0;i<=at&&i<text.length;i++){if(i>0&&!open&&text[i-1]===' '&&/[.!?”]/.test(text[i-2]||''))last=i;if(text[i]==='“')open=1;if(text[i]==='”')open=0;}return last;}
export function introduce(s,para){
 s.known??=[];let text=para.replace(/([.!?])” “/g,'$1 ');
 const keys=unknown(s,text);if(!keys.length)return text;
 // Everything new is explained in one place: before the first new thing, and always before anybody starts to speak.
 const at=Math.min(...keys.map(k=>text.search(FACTS[k][0]))),talk=text.indexOf('“'),i=talk>=0&&talk<at?gap(text,talk):gap(text,at);
 const lines=teach(s,keys.sort((a,b)=>text.search(FACTS[a][0])-text.search(FACTS[b][0])));
 text=text.slice(0,i)+lines.join(' ')+' '+text.slice(i);
 return text;
}
export const fewest=(s,list)=>list.map((o,i)=>[o,i,unknown(s,o.text).length]).sort((a,b)=>a[2]-b[2]||a[1]-b[1]).map(([o])=>o);
// Choices may only use what the player knows. Up to two new things are explained first, and anything beyond that waits.
export function explain(s,action,narration,asking){
 if(action.type!=='choice')return;const keep=[],teachNow=[];s.known??=[];const long=narration.join(' ').split(' ').length>55;let room=long?1:2;
 for(const o of action.options){const u=unknown(s,o.label).filter(k=>!teachNow.includes(k)),cost=u.includes('boy')&&u.includes('wolf')?u.length-1-(u.includes('smith')?1:0):u.length;
  if(!cost)keep.push(o);else if(cost<=room&&!(long&&keep.length>=3)){room-=cost;teachNow.push(...u);keep.push(o);}else if(keep.filter(x=>x.id!=='decline'&&x.id!=='more').length<2){teachNow.push(...u);room=0;keep.push(o);}}
 action.options=keep;
 if(teachNow.length){const lines=teach(s,teachNow);const say=(asking==='quiet'?s.talk?'You ask who else lives here. ':['You talk to a few people in the village, and you learn something new. ','Later, somebody tells you more about this place. ','You keep walking around, and you hear about somebody you have not met yet. '][(s.heardOf=(s.heardOf||0)+1)%3]:asking?(s.asked?'You ask around. ':'You are new here, so you ask around. '):'')+lines.join(' ');if(asking==='quiet'&&/^[^“]*\?$/.test(narration.at(-1)||''))narration.splice(-1,0,say);else narration.push(say);if(asking===true)s.asked=true;}
}
