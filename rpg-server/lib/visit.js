// Quiet days: go and see people. What they say depends on the world and on what you two have been through.
import {foodDays,orcDays,witchGone} from './sim.js';
const m=(s,k)=>s.mem?.[k]||{helped:0,refused:0};
export const VISITS={
 smith:{label:'Visit the blacksmith',ok:w=>true,lines:[
  [(w,s)=>w.boy.at!=='forge','The old man is standing at the door and looking at the road. The fire behind him is out. You stand next to him for a while. He lets you.'],
  [(w,s)=>w.smith.idle,'He is sitting in front of a cold fire and cleaning tools that are already clean. “No iron,” he says. It is the longest conversation you have today.'],
  [(w,s)=>m(s,'smith').teach,'The boy and the old man are fighting with wooden swords. “You are late,” the old man says to you, and he throws you a third one. You lose against both of them.'],
  [(w,s)=>m(s,'smith').trust,'He puts a second chair next to the fire. He has never done that before. “I was a captain once,” he says after a while. “I was good at it.” He does not say more, and you do not ask.'],
  [(w,s)=>m(s,'boy').cover,'“You are a bad liar,” he says, without looking up from his work. Then he gives you something to drink. “But he came home. So.”'],
  [(w,s)=>m(s,'smith').refused>m(s,'smith').helped,'He sees you and keeps hammering. You wait. He keeps hammering. After a while, you understand, and you go.'],
  [(w,s)=>m(s,'smith').helped>0,'“Your sword is not sharp,” he says, before you can say hello. He takes it, he fixes it, and he gives it back. That is how he says that he likes you.'],
  [()=>true,'He looks at your hands first and then at your face. “You have done some fighting,” he says. “Do not start to like it.” Then he goes back to work.'],
  [()=>true,'He is making a very small horseshoe. You ask him who it is for. “The boy found a hurt goat,” he says, and he sighs.']]},
 wolf:{label:'Pet the wolf',ok:w=>w.boy.at==='forge',heal:1,lines:[
  [(w,s)=>m(s,'boy').trust,'The wolf sees you from the other end of the street. You have about two seconds. Then you are lying on your back, and it is licking your whole head. The boy is laughing so much that he cannot help you.'],
  [(w,s)=>w.weather==='storm'||w.weather==='rain','The wolf is wet. It waits until you are standing right next to it, and then it shakes itself. You could not be more wet if you had fallen into the river.'],
  [()=>true,'You scratch the wolf behind the ear, and you need both hands for one ear. Its back leg starts to kick, and a barrel falls over.'],
  [()=>true,'The wolf puts its head on your shoulder. It is like carrying a small tree. You stay like that for a while, and nothing hurts as much as before.'],
  [()=>true,'“You can sit on it, if it likes you,” says the boy. You sit on it. It likes you. You go once around the village, and people bow, because they are not sure what else to do.']]},
 witch:{label:'Visit the witch',ok:w=>!witchGone(w)&&w.witch.at==='home',lines:[
  [(w,s)=>m(s,'witch').promise&&!s.gift,'“Wait,” she says, and she runs back into the house. She comes back with a small bottle. “I made too many,” she says. She did not make too many. She made one, and it has your name on it.',s=>{s.gift=true;s.player.items.minor++;}],
  [(w,s)=>m(s,'witch').truth,'She opens the door, sees that it is you, and stops smiling. It is a good sign. “I am so tired today,” she says. You sit down in her kitchen, and nobody has to be nice for an hour.'],
  [(w,s)=>w.witch.wary>0,'“Come in, come in! I am very well!” she says. All of the windows are closed, and there is a chair in front of the back door. You drink your tea and do not say anything about the chair.'],
  [(w,s)=>w.witch.afraid,'She talks to you through the window. “I would love to let you in, but it is so messy,” she says. Behind her, everything is perfectly clean.'],
  [(w,s)=>orcDays(w)<1.6,'You ask her if the woods are safe today. “Oh, you will be fine!” she says. Then she gives you a bandage. Then she gives you another one.'],
  [(w,s)=>m(s,'witch').helped>0,'She tells everybody in the street that you saved her life. When they are gone, she says, “I almost had it under control, you know.” You both know.'],
  [()=>true,'“You look wonderful,” she says. You have mud in your hair and one shoe. You like her, but you decide not to ask her for advice about clothes.'],
  [()=>true,'She is talking to her plants in a language that you do not know. When she sees you, she stops and says that it is only a recipe. It did not sound like a recipe. It sounded like a song.']]},
 mara:{label:'See how Mara is doing',ok:()=>true,lines:[
  [(w,s)=>w.dragon.full<40,'She is looking at the mountain. “Do you know what I ask myself every morning?” she says. “If she is hungry. I do not ask how I slept. I ask if she is hungry.”'],
  [(w,s)=>w.orcs.n>=38,'There is a map on her table with small stones on it. The stones are orcs. She needs a second bag of stones, and she does not think that it is funny.'],
  [(w,s)=>foodDays(w)<2,'She offers you half of her bread. You say that you are not hungry. She says that she is not hungry either. The bread lies on the table between you.'],
  [(w,s)=>w.warriors<10,'She is putting on armor. It does not fit her. “It belonged to somebody taller,” she says. “We are running out of tall people.”'],
  [(w,s)=>m(s,'mara').helped>=3,'“Sit,” she says. “Eat something.” For ten minutes she does not talk about orcs. She talks about a dog she had when she was little. Then somebody knocks, and she is Mara again.'],
  [(w,s)=>m(s,'mara').refused>m(s,'mara').helped,'She is friendly, but she does not put down her pen. “If you ever want to help, you know where I am,” she says.'],
  [(w,s)=>w.mood>=70,'She is standing in the street and doing nothing at all. “Listen,” she says. Somebody is laughing in a house nearby. “That is all I wanted,” she says.'],
  [()=>true,'She is counting. She is always counting: people, bread, arrows. “One more,” she says when she sees you. It takes you a moment to understand that this was a kind thing to say.']]},
 wizard:{label:'Knock on the wizard’s door',ok:w=>w.wizard.home,lines:[
  [(w,s)=>w.dragon.full<30,'He opens the door with his coat already on and a big bag of meat in his hand. “Not now,” he says. “She has not eaten.” You have never seen him worry about anything before.'],
  [(w,s)=>!!w.wizard.need,'“Are you here about the job?” he asks. You say no. “Then you are here about nothing,” he says, and he closes the door. After a second he opens it again. “It pays well,” he says.'],
  [(w,s)=>m(s,'wizard').helped>=2,'He shows you his newest potion. It is blue, and it hums. “What does it do?” you ask. “I am three hundred years old,” he says, “and I have absolutely no idea.” He has never looked happier.'],
  [()=>true,'You ask him how he became friends with a dragon. He looks out of the window at the mountain and smiles. “She started it,” he says. That is all you get.'],
  [()=>true,'The door opens by itself. “Do not step on the third stone!” he shouts from the cellar. You are standing on the third stone. For the rest of the day, everything tastes like apples.'],
  [()=>true,'“Good, hold this,” he says, and he gives you a rope. He goes into the next room. An hour later you understand that he has forgotten you. You never find out what the rope was for.']]},
 elves:{label:'Sit down with the high elves',ok:()=>true,lines:[
  [(w,s)=>w.elves.mushrooms<=0,'“Go away,” says the high elf. “Everything is real today.” He pulls a blanket over his head. They must be out of mushrooms.'],
  [(w,s)=>(s.turn||0)>60,'“You have been here for more than sixty turns,” one of them says to you. “Drink some water.” The others nod. You are actually thirsty.'],
  [(w,s)=>w.tick%24<6||w.tick%24>20,'They are looking at the stars. “They only make the ones that you can see from here,” one of them explains. “It saves work.”'],
  [()=>true,'You ask one of them what the meaning of life is. He thinks about it for a long time. “Up, up, down, down,” he says.'],
  [()=>true,'“The old man with the hammer,” one of them says, “has the saddest story. Somebody was not kind when they wrote that.” For a moment, none of them laughs.'],
  [()=>true,'“If you walk into that wall for long enough, you can get through,” one of them says. You do not try it. Later that night you do try it. It does not work, but you hear somebody giggle.']]}
};
export function visitOptions(s,w){return Object.entries(VISITS).filter(([id,v])=>v.ok(w)&&!(s.visited||[]).includes(id)).map(([id,v])=>({id:'v:'+id,label:v.label}));}
export function visit(s,w,id){
 const v=VISITS[id],heard=s.heard??=[];(s.visited??=[]).push(id);
 const l=v.lines.map((x,i)=>[x,id+i]).filter(([x])=>x[0](w,s)),fresh=l.filter(([,k])=>!heard.includes(k)),[x,k]=(fresh.length?fresh:l)[fresh.length?0:Math.floor(Math.random()*l.length)];
 heard.push(k);if(heard.length>30)heard.shift();x[2]?.(s,w);if(v.heal)s.player.hp=Math.min(s.player.maxHp,s.player.hp+v.heal);return x[1];
}
