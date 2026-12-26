// The story does not start from zero every time. What happened to you, who brought you home, and what people say when they see you again.
import {inVillage} from './places.js';
const STILL={
 herbs:'The witch lost all of her herbs, so she still needs help.',boy:'The boy and the wolf have still not come home.',witch:'The witch has still not come home.',dragon:'Nobody has brought the dragon any food yet.',
 missing:'Nobody knows yet what happened to the missing warriors.',cattle:'The orcs still have the cows.',wounded:'The wounded warriors still need help.',iron:'The blacksmith still has no iron.',wizard:'The wizard is still waiting for the things he needs.',
 patrol:'Nobody knows yet what the orcs are doing.',undead:'The undead still walk around every night.',griffin:'The griffins are still up there, and they still like cows.',spiders:'The spiders are still out there.',
 carried:'The people from the village are still in the orc camp.',digger:'The missing miner has still not come home.',forge:'The blacksmith still has no iron.',mourn:'The crowd is still angry.',horde:'The orc camp is still much too big.',
 hungry:'There is still not enough food for everybody.',family:'The family is still out there.',stormy:'The cows are still out there somewhere.',band:'The new orcs are still on their way.',escort:'The new warriors are still waiting on the road.',
 exes:'The witch and the wizard still do not talk to each other.',father:'The boy’s father is still out there, in his old coat.',uncle:'The boy is still standing on the wall.'
};
// Who found you, and how the thing ended that you were in the middle of.
export function fell(s,c,still,over){
 const with_=String(c.company||''),home=inVillage(s.pos||'Briarwatch');
 const who=c.id==='herbs'?'The witch brought you here.'+(c.fought?' She got away from the orcs.':''):/wolf/.test(with_)||c.id==='father'?'The boy and the wolf brought you here.':c.with?'The miners who were with you carried you here.':/healer/.test(with_)?'The healer who was with you got help, and they carried you here.':home?'Somebody saw you fall and carried you inside.':'Some warriors found you and carried you home.';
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
 exes:w=>w.exes?.from==='witch'?'I need a crystal from the wizard again. Could you ask him for one? He was in a better mood today.':'I need a plant from the witch again. Could you ask her for one? I would go myself, but I am very busy.',
 boy:()=>'The boy is still out there, and so is the wolf. Will you try one more time?',herbs:()=>'I still need the herbs, and the orcs are still there. Will you come with me one more time?',wizard:w=>`I still need ${w.wizard.need}, and I still pay 55 gold. Will you try one more time?`,
 forge:()=>'But I still have no iron. Will you try one more time?',iron:()=>'The iron is still out there. Will you come with me one more time?',cattle:()=>'The orcs still have our cows. Will you try one more time?',stormy:()=>'But the cows are still out there. Will you try one more time?',
 griffin:()=>'But the griffins are still up there, and they are looking at my cows. Will you try one more time?',spiders:w=>w.spiders?.at==='The mine'?'But the spiders are still in our mine. Will you try one more time?':'But the spiders are still out there, and I only have so many cows. Will you try one more time?',
 mine:()=>'But the orcs are still in our mine. Will you try one more time?',digger:()=>'But he is still out there, and he is all alone. Will you try one more time?',father:()=>'My dad is still out there. Will you come with me one more time?',wounded:()=>'The others are not as lucky as you. Will you help us one more time?'
};
// Puts the greeting and the problem together, so that it sounds like one conversation.
export function join(again,text,w,id,same){
 if(same&&RETRY[id])return (/says\.$/.test(again)?again:again+' He looks at you.')+' “'+RETRY[id](w)+'”';
 let t=text.replace(/ ?“You said no to me once,” he says\. “[^”]*”/,'');
 if(/(says\.|”)$/.test(again))t=t.replace(/^(“[^”]*?),” (?:he|she) says\. “/,'$1. ').replace(/^(“[^”]*?[.?!])” (?:he|she) says\. “/,'$1 ');
 return again+' '+t;
}
// When nothing worked, you go back and say so, and somebody answers. A story never just stops.
const GAVE_UP={
 herbs:()=>'You and the witch go home with an empty basket. “We tried,” she says. “Nobody can say that we did not try.”',
 exes:(w,s,c)=>c.from==='witch'?'You go back to the witch and tell her that you do not have the crystal. “Thank you for trying,” she says. “Then I will make a different potion.” She looks out of the window, in the direction of the wizard’s castle.':'You go back to the wizard and tell him that you do not have the plant. “Then I will do it without the plant,” he says. You are already at the door when he asks, “Did she look happy?”',
 boy:()=>'You go back to the blacksmith without the boy. He looks behind you, and then he looks at you. “Thank you for trying,” he says. Then he puts on his boots and goes to look for the boy himself.',
 witch:()=>'You go back to the village without the witch. People are waiting at the gate. They look behind you, but nobody is there.',
 iron:(w,s,c)=>c.company?'You bring the boy and the wolf home, and nobody has any iron. “We will find some another day,” says the boy.':'You go home without any iron. The boy is waiting at the door of the smithy. He looks at your empty bags, and he does not ask.',
 father:()=>'You and the boy walk home. He does not talk for a while. “We will try again,” he says then, and he holds on to the wolf.',
 uncle:()=>'You leave the boy on the wall. In the morning he is so cold that he comes down on his own. He gives the helmet back, and he does not talk to anybody.',
 scared:()=>'“Good night,” says Mara. She walks home very fast, and she does not look back.',
 refuge:()=>'You give up and go to bed. It is his secret, after all.',
 carried:()=>'You go back to the village alone. The families are waiting at the gate. Nobody asks you anything.',
 family:()=>'You go back to the village and tell the warriors about the family. A few of them walk out to help.',
 mourn:()=>'You go back to the village. From there, you can see the torches on the mountain road.',
 siege:()=>'You run back to the village and tell the warriors that the orcs are still coming. They nod, and they climb up to the wall.',
 band:()=>'You go back to the village. That night, you hear drums. The new orcs have reached their camp.'
};
const SORRY={smith:'You tell the blacksmith that it did not work. He nods. “Some days are like that,” he says.',farmer:'You tell the farmer that it did not work. He takes off his hat and looks at it for a while. “Thank you for trying,” he says.',miner:'You tell the miners that it did not work. “At least you came back,” says one of them.',wizard:'You tell the wizard that it did not work. “I thought so,” he says. But he gives you a cup of tea.',healer:'You tell the healer that it did not work. She puts her hand on your arm. “You tried,” she says, and she goes back to work.',mara:'You tell Mara that it did not work. “Then we will think of something else,” she says.',shop:'You tell the shopkeeper that it did not work. “That is fine,” he says. He does not look like it is fine.'};
export const giveUp=(w,s,c,who)=>(GAVE_UP[c.id]?.(w,s,c))||SORRY[who]||'You go back to the village and tell people that it did not work. Nobody is angry. But nobody says much, either.';
const TRIED={witch:'The witch walks up to you. “You tried so hard the last time,” she says.',wizard:'The wizard walks up to you. “It did not work the last time,” he says. “That happens to me every day.”',smith:'The blacksmith stops you. “You tried to help me before,” he says. “I have not forgotten it.”',farmer:'One of the farmers runs up to you. “You tried to help us before,” he says. “Most people do not even do that.”',miner:'One of the miners stops you. “You tried to help us before,” he says.',boy:'The blacksmith’s boy runs up to you, and the wolf is right behind him. “It did not work the last time,” he says. “But I have thought about it.”',healer:'The healer from the healing house finds you. “You tried to help us before,” she says.',mara:'Mara comes to see you. “You tried to help us before,” she says. “That is more than most people do.”',shop:'The shopkeeper waves you over. “You tried the last time,” he whispers. “I saw it.”'};
export function note(s,w,who,how,id){if(who&&HELLO[who])(s.last??={})[who]={how,t:w.tick,id};}
export function hello(s,w,who,id){
 const l=s.last?.[who];if(!l||!s.met.includes(who))return null;delete s.last[who];
 if(w.tick-l.t>(l.how==='lost'?48:l.how==='tried'?600:240)||!['lost','tried'].includes(l.how)&&['boy','witch'].includes(id))return null; // these two stories already remember it on their own
 return {text:l.how==='tried'?TRIED[who]:HELLO[who][l.how],same:['lost','tried'].includes(l.how)&&l.id===id};
}
