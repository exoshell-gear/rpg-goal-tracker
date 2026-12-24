// The narrator may dramatize a resolved action, but never overrule it.
// contradiction() returns feedback for a retry; groundNarration() guarantees the
// player always learns what actually happened.
const HOSTILE='(?:raiders?|bandits?|goblins?|goblin fighters?|fighters|monsters?|creatures?|beasts?|enem(?:y|ies)|foes?)';
const NUMBERS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16};
const NAMES=Object.keys(NUMBERS);
const word=n=>NAMES[n-1]||String(n);
const capital=t=>t.charAt(0).toUpperCase()+t.slice(1);
export const plural=(name,n)=>n===1?name.replace(/s$/,''):name;
const NEGATED=/\b(?:no|not|never|nobody|none|cannot|without|refuses? to|won['’]t|can['’]t|don['’]t|doesn['’]t|didn['’]t|isn['’]t|aren['’]t|hasn['’]t|haven['’]t|until|before|if|almost|nearly|fails? to|try to|tries to|trying to)\b[^.!?]{0,28}$/i;
// True when the text asserts a claim, ignoring "they will not join you".
function asserts(text,pattern){
 const re=new RegExp(pattern,'gi');let m;
 while((m=re.exec(text))){if(!NEGATED.test(text.slice(0,m.index)))return true;if(re.lastIndex===m.index)re.lastIndex++;}
 return false;
}
// The blow itself. Net health also includes healing from a level gained.
const wound=ctx=>Math.max(0,ctx.lastRoll?.injury??ctx.playerChanges?.healthLost??0);
const withoutSpeech=t=>t.replace(/["“][^"”]*["”]/g,' ').replace(/(^|[\s:—(])['‘](?=\S).*?[.!?,]['’](?=$|[\s.!?,;:])/g,'$1 ');
const hasSpeech=t=>withoutSpeech(t).trim()!==t.trim();
const JOINS=String.raw`\b(?:joins? you|joined you|falls? in (?:beside|behind|with|alongside)|agrees?|agreed|accepts? (?:your|the|these)|(?:have|got|you've got) backup|we're in\b|we’re in\b|count (?:us|me) in|you have a deal|you['’]ve got a deal|it['’]s a deal|will come with you|at your (?:side|back) now)`;
const REFUSES=String.raw`\b(?:refuses?|refused|turns? you down|no deal|not interested|declines?|shakes? (?:his|her|their) heads?)\b`;
const ROUTED=HOSTILE+String.raw`\b[^.!?]{0,24}\b(?:flee|flees|fled|scatter|scatters|scattered|retreat|retreats|run off|runs off|are (?:gone|defeated|beaten|driven)|is (?:gone|defeated|beaten))\b`;
const CLEARED=String.raw`\b(?:all clear|no (?:more )?`+HOSTILE+String.raw` (?:remain|are left|left)|(?:road|camp|area|woods|farm|mine) is (?:clear|safe|yours|ours)|last of the `+HOSTILE+String.raw` (?:falls?|flees?|is gone))`;
const WOUNDED=String.raw`\b(?:gash|wound|cut|bruise|burn)s? (?:on|in|across|along) your\b|\byour (?:wounds?|injur(?:y|ies))\b|\b(?:cuts?|slices?|stabs?|pierces?|bites?|gash(?:es)?|tears?|rips?|slams?|grazes?|catches|nicks?) (?:hard )?(?:into |through |across )?your (?:arm|leg|side|shoulder|thigh|hand|chest|ribs|back|flesh|skin|cheek|forearm)\b|\byou(?:['’]re| are) (?:wounded|bleeding|hurt)\b`;
export function contradiction(s,ctx,prose){
 const o=ctx.outcome||{},a=ctx.attempt||{},dice=o.dice,lost=wound(ctx);
 if(!dice)return null;
 const plain=withoutSpeech(prose);
 if(a.verb==='recruit'){
  if(!dice.success&&asserts(prose,JOINS))return 'The offer was REFUSED. They do not join, agree or accept. Show the refusal.';
  if(dice.success&&asserts(prose,REFUSES))return 'The offer was ACCEPTED. Show the agreement, not a refusal.';
 }else if(!dice.success){
  if(asserts(plain,ROUTED)||asserts(plain,String.raw`\byou (?:defeat|free|rescue|seal|shatter|break|secure|drive (?:back|off)) (?:the|all|them|a)\b`)||asserts(plain,CLEARED))return 'The action FAILED. Nothing was won, freed, sealed or driven away. Show how it goes wrong.';
 }
 const e=o.encounter;
 if(e){
  if(e.remaining>0){
   if(asserts(plain,CLEARED))return 'Exactly '+e.remaining+' enemies REMAIN. The area is not clear.';
   if(e.remaining>1&&asserts(plain,String.raw`\b(?:the|a|one) (?:last|lone|final|only) (?:remaining |surviving )?`+HOSTILE.replace(/ies/,'')+String.raw`\b(?! of)`)&&!/\blast (?:two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i.test(plain))return 'Exactly '+e.remaining+' enemies remain, not one.';
   const re=new RegExp(String.raw`\b(\d+|`+NAMES.join('|')+String.raw`) (?:(?:remaining|surviving|other|more|last) (?:`+HOSTILE+String.raw`)?|`+HOSTILE+String.raw`\s+(?:still\s+)?(?:remain|are left|left|still|hold))`,'gi');
   let m;while((m=re.exec(plain))){const n=NUMBERS[m[1].toLowerCase()]??Number(m[1]);if(n!==e.remaining)return 'Exactly '+e.remaining+' enemies remain. Do not state another number.';}
  }else if(asserts(plain,HOSTILE+String.raw`\s+(?:still\s+)?(?:remain|remains|hold their ground|regroup)\b`))return 'No enemies from this group remain.';
 }
 if(a.verb==='act'&&s.quest?.goals?.some(g=>g.kind==='magic')&&Number(s.world?.riftPressure||0)>0&&asserts(plain,String.raw`\b(?:rift|tear) (?:is |has )?(?:seals?|sealed|closes?|closed|gone|vanishes)\b(?! (?:slightly|a little|partly))`))return 'The rift is weaker but still OPEN.';
 if(lost>0&&/\b(?:unharmed|unhurt|without a scratch|unscathed)\b/i.test(plain))return 'The hero was HURT. Show what caused the injury.';
 if(!lost&&asserts(plain,WOUNDED))return 'The hero was NOT hurt in this action.';
 return null;
}
// Quality notes are worth one retry, but never worth losing a truthful scene.
export function styleNote(ctx,prose){
 if(!opensWithHero(prose))return 'Open with the hero ("you") performing the chosen action, then show the outcome.';
 if((withoutSpeech(prose).match(/\byou (?:\w+ly )?(?:[a-z]+ed|swung|drove|threw|ran|fell|struck|leapt|broke|took|held|caught|came|went|felt|kept|stood)\b/gi)||[]).length>=2)return 'Write in the PRESENT tense: "you lunge", not "you lunged".';
 return null;
}
const HARM=/\b(?:pain|blood|bleed\w*|wound\w*|gash\w*|cuts?|slash\w*|claws? (?:rake|catch|tear)\w*|rak(?:e|es|ing)|bit(?:e|es|ing|ten)|stab\w*|bruis\w*|burn\w*|sear\w*|sting\w*|slam\w*|blow|hits? you|strikes? you|knock\w*|ribs|gouge\w*|tears? (?:into|through))\b/i;
// A resolved action should open with the hero acting, not with the aftermath.
export const opensWithHero=prose=>/\byou(?:r|['’]\w+)?\b/i.test(withoutSpeech(prose).split(/(?<=[.!?])\s+/).slice(0,2).join(' '));
// Plain facts handed to the narrator so it does not have to infer them.
export function lockedFacts(s,ctx){
 const o=ctx.outcome||{},dice=o.dice,lost=wound(ctx);if(!dice)return undefined;
 const facts=[ctx.attempt?.verb==='recruit'?(dice.success?'The offer was ACCEPTED.':'The offer was REFUSED. Nobody joins.'):dice.success?'The action SUCCEEDED.':'The action FAILED.',o.message];
 if(dice.roll===20)facts.push('It went brilliantly: give the hero a standout moment.');
 if(dice.roll===1)facts.push('It went badly wrong in a memorable way.');
 if(o.encounter)facts.push(o.encounter.removed+' enemies are out of the fight. '+(o.encounter.remaining?'Exactly '+o.encounter.remaining+' remain.':'None remain.'));
 facts.push(lost?'The hero lost '+lost+' health. Show exactly what hurt them.':'The hero was not hurt.');
 if(s.player.party?.length)facts.push('Fighting beside the hero, show them acting: '+s.player.party.map(x=>x.name).join(', ')+'.');
 return facts.filter(Boolean);
}
const tokens=t=>new Set(t.toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean));
function repeated(sentence,prior){
 const a=tokens(sentence);if(a.size<4)return false;
 return prior.some(old=>{const b=tokens(old),same=[...a].filter(w=>b.has(w)).length;return same/Math.max(a.size,b.size)>=0.72;});
}
export function groundNarration(s,ctx,parts,source){
 const o=ctx.outcome||{},message=o.message,ending=ctx.event==='end',lost=wound(ctx);
 let story=parts;
 if(source==='ai'){
  const prior=(s.history||[]).slice(-3).flatMap(x=>x.narration||[]).flatMap(p=>p.split(/(?<=[.!?])\s+/));
  // Quotations stay whole: a cut quotation is worse than a repeated one.
  story=parts.map(p=>hasSpeech(p)?p:p.split(/(?<=[.!?])\s+/).filter(x=>!repeated(x,prior)).join(' ').trim()).filter(Boolean);
  // The narrator sometimes copies the engine's report above its own scene.
  const report=(message||'').split(/(?<=[.!?])\s+/),scene=story.filter(p=>p!==message&&!p.split(/(?<=[.!?])\s+/).every(x=>report.includes(x)));
  if(scene.length)story=scene;
  // Scenery alone never answers "what happened when I did that?"
  if(!/\b(?:you|your)\b/i.test(withoutSpeech(story.join(' '))))story=[message,...story.filter(p=>ending||!hasSpeech(p))];
 }else story=[message];
 const text=story.join(' '),facts=[];
 const e=o.encounter,name=e?.name;
 if(e&&e.remaining>0&&!text.includes(message)&&!new RegExp(String.raw`\b(?:`+e.remaining+'|'+word(e.remaining)+(e.remaining===1?'|last|lone':'')+String.raw`)\b`,'i').test(text))facts.push(capital(word(e.remaining))+' '+plural(name||'enemies',e.remaining)+(e.remaining===1?' remains.':' remain.'));
 if(lost&&!/\blose \d+ health\b/i.test(text))facts.push(HARM.test(text)?'You lose '+lost+' health.':'You take a hit before you can pull clear, and lose '+lost+' health.');
 return [...story,...(facts.length?[facts.join(' ')]:[])];
}
