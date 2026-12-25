// The story does not start from zero every time. What happened to you, who brought you home, and what people say when they see you again.
import {inVillage} from './places.js';
const STILL={
 herbs:'The witch lost all of her herbs, so she still needs help.',boy:'The boy and the wolf have still not come home.',witch:'The witch has still not come home.',dragon:'Nobody has brought the dragon any food yet.',
 missing:'Nobody knows yet what happened to the missing warriors.',cattle:'The orcs still have the cows.',wounded:'The wounded warriors still need help.',iron:'The blacksmith still has no iron.',wizard:'The wizard is still waiting for the things he needs.',
 patrol:'Nobody knows yet what the orcs are doing.',undead:'The undead still walk around every night.',griffin:'The griffins are still up there, and they still like cows.',spiders:'The spiders are still in the woods next to the farms.',
 carried:'The people from the village are still in the orc camp.',digger:'The missing miner has still not come home.',forge:'The blacksmith still has no iron.',mourn:'The crowd is still angry.',horde:'The orc camp is still much too big.',
 hungry:'There is still not enough food for everybody.',family:'The family is still out there.',stormy:'The cows are still out there somewhere.',band:'The new orcs are still on their way.',escort:'The new warriors are still waiting on the road.',
 exes:'The witch and the wizard still do not talk to each other.',father:'The boy’s father is still out there, in his old coat.',uncle:'The boy is still standing on the wall.'
};
// Who found you, and how the thing ended that you were in the middle of.
export function fell(s,c,still,over){
 const with_=String(c.company||''),home=inVillage(s.pos||'Briarwatch');
 const who=c.id==='herbs'?'The witch brought you here.'+(c.fought?' She got away from the orcs.':''):/wolf/.test(with_)||['iron','father'].includes(c.id)?'The boy and the wolf brought you here.':c.with?'The miners who were with you carried you here.':/healer/.test(with_)?'The healer who was with you got help, and they carried you here.':home?'Somebody saw you fall and carried you inside.':'Some warriors found you and carried you home.';
 return who+(still?' '+(STILL[c.id]||'Nobody has solved the problem yet.'):over?' '+over:'');
}
const HELLO={
 witch:{lost:'The witch is waiting for you in front of the healing house. “You look better,” she says. “Thank you for trying to help me.”',won:'The witch walks up to you with a friendly smile. “You helped me so much the last time,” she says.',left:'The witch walks up to you, a bit slower than usual. “I know that you had no time for me before,” she says.'},
 wizard:{lost:'The wizard walks up to you and looks at your bandages. “So that did not go well,” he says.',won:'The wizard walks up to you. “You did good work the last time,” he says. “I do not say that often.”',left:'The wizard walks up to you. “You had no time for me before,” he says. “I am giving you a second chance.”'},
 smith:{lost:'The blacksmith looks at your bandages for a while. “I should not have sent you alone,” he says.',won:'The blacksmith stops you. “You helped me before,” he says. “I have not forgotten it.”',left:'The blacksmith stops you. He waits for a moment before he says anything. “I know that you could not help me before,” he says.'},
 farmer:{lost:'A farmer comes to see how you are. “I am sorry that you got hurt because of us,” he says.',won:'One of the farmers runs up to you. “You helped us the last time, so I came straight to you,” he says.',left:'One of the farmers runs up to you. “I know that you could not help us before,” he says. “But I do not know who else to ask.”'},
 miner:{lost:'One of the miners comes to see how you are, and he has brought you some bread. “This is for trying,” he says.',won:'One of the miners stops you. “You helped us before,” he says. “Everybody in the mine still talks about it.”',left:'One of the miners stops you. “You could not help us before,” he says. “So I hope that you can today.”'},
 boy:{lost:'The blacksmith’s boy runs up to you, and the wolf sniffs at your bandages. “You are awake!” he says.',won:'The blacksmith’s boy runs up to you, but the wolf gets there first. It has not forgotten that you helped them.',left:'The blacksmith’s boy walks up to you with the wolf. “I know that you had no time before,” he says.'},
 healer:{lost:'The healer checks your bandages one more time. “Good,” she says. “You can walk again.”',won:'The healer from the healing house finds you. “You helped us before,” she says. “So I hoped that you were still here.”',left:'The healer from the healing house finds you. “You had no time before,” she says. “I hope that you have time now.”'},
 mara:{lost:'Mara comes to see how you are. “I am glad that you are awake,” she says.',won:'Mara comes to see you. “You have helped us before,” she says. “I would not ask you again if I did not have to.”',left:'Mara comes to see you. “I know that you could not help before,” she says. “I have to ask you again.”'},
 shop:{lost:'The shopkeeper waves you over. He looks at your bandages, and his face turns white. “Does it hurt?” he asks. You say yes. He has to sit down.',won:'The shopkeeper waves you over. “You are the one who helps people,” he whispers. “I tell everybody. Very quietly.”',left:'The shopkeeper waves you over. “You had no time before,” he says. “That is fine! I was only a little bit scared.”'}
};
// When you have just tried to help, nobody tells you the whole story a second time.
const RETRY={
 boy:()=>'The boy is still out there, and so is the wolf. Will you try one more time?',herbs:()=>'I still need the herbs, and the orcs are still there. Will you come with me one more time?',wizard:w=>`I still need ${w.wizard.need}, and I still pay 55 gold. Will you try one more time?`,
 forge:()=>'But I still have no iron. Will you try one more time?',iron:()=>'The iron is still out there. Will you come with me one more time?',cattle:()=>'The orcs still have our cows. Will you try one more time?',stormy:()=>'But the cows are still out there. Will you try one more time?',
 griffin:()=>'But the griffins are still up there, and they are looking at my cows. Will you try one more time?',spiders:()=>'But the spiders are still out there, and I only have so many cows. Will you try one more time?',
 mine:()=>'But the orcs are still in our mine. Will you try one more time?',digger:()=>'But he is still out there, and he is all alone. Will you try one more time?',father:()=>'My dad is still out there. Will you come with me one more time?',wounded:()=>'The others are not as lucky as you. Will you help us one more time?'
};
// Puts the greeting and the problem together, so that it sounds like one conversation.
export function join(again,text,w,id,same){
 if(same&&RETRY[id])return (/says\.$/.test(again)?again:again+' He looks at you.')+' “'+RETRY[id](w)+'”';
 let t=text.replace(/ ?“You said no to me once,” he says\. “[^”]*”/,'');
 if(/(says\.|”)$/.test(again))t=t.replace(/^(“[^”]*?),” (?:he|she) says\. “/,'$1. ').replace(/^(“[^”]*?[.?!])” (?:he|she) says\. “/,'$1 ');
 return again+' '+t;
}
export function note(s,w,who,how,id){if(who&&HELLO[who])(s.last??={})[who]={how,t:w.tick,id};}
export function hello(s,w,who,id){
 const l=s.last?.[who];if(!l||!s.met.includes(who))return null;delete s.last[who];
 if(w.tick-l.t>(l.how==='lost'?48:240)||l.how!=='lost'&&['boy','witch'].includes(id))return null; // these two stories already remember it on their own
 return {text:HELLO[who][l.how],same:l.how==='lost'&&l.id===id};
}
