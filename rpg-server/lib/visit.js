// Quiet days: go and see people. What they say depends on the world and on what you two have been through.
import {foodDays,orcDays,witchGone} from './sim.js';
const m=(s,k)=>s.mem?.[k]||{helped:0,refused:0};
export const VISITS={
 smith:{label:'Visit the blacksmith',go:'You go to see the old blacksmith.',ok:w=>true,lines:[
  [(w,s)=>w.boy.at!=='forge','He is standing at the door and looking at the road. His helper, the boy, is not home yet, and he is worried.'],
  [(w,s)=>w.smith.idle,'His fire is out. “I have no iron, so I cannot work,” he says. He does not want to talk today.'],
  [(w,s)=>m(s,'smith').teach,'He is teaching the boy to fight with a wooden sword, like you asked him to. He gives you one too. You fight against both of them, and you lose.'],
  [(w,s)=>m(s,'smith').trust,'He trusts you now, and he asks you to sit down by the fire. “I was a captain in the army once,” he says. “I was good at it.” Then he is quiet again.'],
  [(w,s)=>m(s,'boy').cover,'“I know that you lied to me about the boy,” he says. “But you brought him home, so I am not angry.” He gives you something to drink.'],
  [(w,s)=>m(s,'smith').refused>m(s,'smith').helped,'He asked you for help before, and you said no. He has not forgotten it. He keeps working and does not talk to you.'],
  [(w,s)=>m(s,'smith').helped>0,'He is happy to see you, because you helped him before. He takes your weapon, makes it sharp again, and does not want any money for it.'],
  [()=>true,'He looks at the scars on your hands. “You have been in a few fights,” he says. “Be careful out there.” Then he goes back to work.'],
  [(w,s)=>w.boy.at==='forge','You ask him where he found the wolf. “It was this small,” he says, and he holds up one hand. “Somebody had left it in the snow.” He looks at the wolf, which is as tall as a cow. “I thought that it was a dog,” he says.'],
  [()=>true,'He is making a very small horseshoe. “The boy found a hurt goat,” he explains. “Now he wants shoes for it.” He shakes his head, but he keeps working on it.']]},
 wolf:{label:'Pet the wolf',go:'You go to the smithy to pet the giant wolf.',ok:w=>w.boy.at==='forge',heal:1,lines:[
  [(w,s)=>m(s,'boy').trust,'The wolf knows you well now. It runs to you, knocks you over, and licks your whole face. The boy laughs so much that he cannot help you.'],
  [(w,s)=>w.weather==='storm'||w.weather==='rain','It is raining, and the wolf is very wet. When you are standing right next to it, it shakes itself. Now you are very wet too.'],
  [()=>true,'You scratch it behind the ear. It likes that so much that it kicks with its back leg and knocks over a barrel.'],
  [()=>true,'It puts its heavy head on your shoulder. You stand there together for a while, and you feel a little better.'],
  [()=>true,'“You can ride it if you want,” says the boy. You climb onto its back and ride around the village once. People stop and wave at you.']]},
 witch:{label:'Visit the witch',go:'You walk into the enchanted forest, where nothing evil can get in, and knock on the door of the witch.',ok:w=>!witchGone(w)&&w.witch.at==='home',lines:[
  [(w,s)=>s.known?.includes('wizard'),'You ask her why she and the wizard are not together anymore. She puts down her cup and smiles at you in a very friendly way. “Nunya,” she says. You ask her who Nunya is. “Nunya business,” she says.'],
  [(w,s)=>m(s,'witch').promise&&!s.gift,'She is happy that you promised to go into the woods with her. “I made something for you,” she says, and she gives you a healing potion.',s=>{s.gift=true;s.player.items.minor++;}],
  [(w,s)=>m(s,'witch').truth,'She smiles at everybody, even when she is sad. But she told you the truth once, so with you she does not have to pretend. “I am tired today,” she says. You drink tea in her kitchen and talk.'],
  [(w,s)=>w.witch.wary>0,'“Come in! I am very well!” she says. But she has locked all of her windows, and there is a chair in front of the back door. She is still scared after what happened in the woods.'],
  [(w,s)=>w.witch.afraid,'She does not open. “I cannot let you in, my house is a mess,” she calls through the window. The house looks clean. You think that she is afraid of the orcs out there, even though they cannot get into her forest.'],
  [(w,s)=>s.mem?.exes&&w.wizard.home,'“Did you see the wizard today?” she asks, and she looks at her plants. You say yes. “Oh,” she says. “I was not really asking.” She gives you a cookie, and then she asks what he was wearing.'],
  [(w,s)=>w.undead>=2,'She has heard about the undead. “The wizard says that it is a necromancer,” she says. “We do not agree on much, he and I. But somebody is waking them up.” She checks the lock on her door, for the first time since you know her.'],
  [(w,s)=>orcDays(w)<1.6,'You ask her if the woods are safe today. “Oh yes, you will be fine!” she says. Then she gives you a bandage to take with you, so maybe it is not that safe.'],
  [(w,s)=>m(s,'witch').helped>0,'She has told everybody how you helped her. “Thank you again,” she says, and she makes you a cup of tea.'],
  [()=>true,'She opens and smiles at you. “You look wonderful today,” she says. There is mud all over your face. She is just being nice.'],
  [()=>true,'Nobody opens, so you look into the garden. She is singing to her plants. “It helps them grow,” she says, and her face turns a little red.']]},
 mara:{label:'See how Mara is doing',go:'You go to see Mara.',ok:()=>true,lines:[
  [(w,s)=>w.dragon.full<40,'She is looking at the mountain. “The dragon is getting hungry again,” she says. “When she is too hungry, she comes down here. I think about that every morning.”'],
  [(w,s)=>w.orcs.n>=38,'There is a map on her table, and every small stone on it is an orc. “I am running out of stones,” she says. She looks worried.'],
  [(w,s)=>foodDays(w)<2,'There is not much food left in the village. She still offers you half of her bread. You tell her that you are not hungry, so that she will eat it.'],
  [(w,s)=>w.warriors<10,'She is putting on armor. “We do not have enough warriors,” she says. “So tonight I am going to stand on the wall too.”'],
  [(w,s)=>m(s,'mara').secret,'She is talking to six people at the same time, and she sounds very sure about everything. When they are gone, she looks at you and holds up her hand. It is shaking only a little. “Better today,” she says.'],
  [(w,s)=>m(s,'mara').helped>=3,'“You have helped us so much,” she says. “Sit down and eat with me.” She tells you about the dog she had when she was little. For a few minutes, she does not think about orcs.'],
  [(w,s)=>m(s,'mara').refused>m(s,'mara').helped,'She is friendly, but she has a lot of work. “If you ever want to help us, you know where I am,” she says.'],
  [(w,s)=>w.mood>=70,'She is standing in the street and listening. Somebody is laughing in a house nearby. “I have not heard that in a long time,” she says, and she smiles.'],
  [()=>true,'She is counting how much food and how many arrows the village has left. “It is enough for now,” she says. “But I count again every day.”']]},
 wizard:{label:'Knock on the wizard’s door',go:'You go to the wizard’s house and knock on the door.',ok:w=>w.wizard.home,lines:[
  [(w,s)=>s.known?.includes('witch'),'You ask him why he and the witch are not together anymore. He does not look up from his book. “Nunya,” he says. You wait. “Nunya business,” he says, and he turns the page.'],
  [(w,s)=>w.dragon.full>=50,'“Buttercup made this for me,” he says, and he shows you a rock. It is burned on one side. It looks like every other rock on the mountain. He has put it on a small pillow.'],
  [(w,s)=>w.news&&w.tick-w.news.since<96,(w,s)=>w.news.bad?'He has just come back from a long trip, and he has not unpacked. “A town has fallen to the orc king,” he says. “I sold them potions last month. They were good people.” He does not want to talk about anything else.':'He is in a very good mood. “The orc king has lost a big battle,” he says. “I sold them the potions for it.” He tells you the story three times, and every time he sells more potions.'],
  [(w,s)=>w.undead>=2,'There are maps all over his floor. “It is a necromancer,” he says. “Nobody believes me. Only the witch does, and she hates to agree with me.” You ask if he has ever seen this necromancer. “No,” he says. “That is what worries me.”'],
  [(w,s)=>s.mem?.exes&&w.witch.at==='home','He is cooking. He has never cooked before. “Does the witch still like carrots?” he asks. You do not know. “It does not matter,” he says. “I was only asking about carrots.”'],
  [(w,s)=>w.dragon.full<30,'He comes out with a big bag of meat. “I have no time for you,” he says. “The dragon is my friend, and she is hungry.”'],
  [(w,s)=>!!w.wizard.need,'“Do you want to work for me?” he asks. You tell him that you only came to say hello. “Then come back when you want to work,” he says, and he closes the door.'],
  [(w,s)=>m(s,'wizard').helped>=2,'You have helped him a few times, so he lets you in and shows you his newest potion. It is bright blue. “What does it do?” you ask. “I have no idea!” he says. He looks very happy.'],
  [()=>true,'He is friends with the dragon on the mountain, and you ask him how that happened. He only smiles. “That is a long story,” he says, and he does not tell it.'],
  [()=>true,'“Do not touch anything!” he shouts from inside. It is too late. You have already touched the door, and for the rest of the day everything you eat tastes like apples.'],
  [()=>true,'“Good, you can help me. Hold this,” he says, and he gives you a rope. Then he goes into the next room. After an hour you understand that he has forgotten you, and you go home.']]},
 elves:{label:'Sit down with the high elves',go:'You walk into the woods and sit down with the high elves.',ok:()=>true,lines:[
  [(w,s)=>(s.turn||0)>25,'You ask one of them why they eat the mushrooms all day. For a moment, his eyes are completely clear. “There is a door somewhere,” he says. “Every time, I get a little closer to it.” Then he laughs and tries to pet a tree.'],
  [(w,s)=>w.elves.mushrooms<=0,'They have no glowing mushrooms left, and they are in a bad mood. “Go away,” one of them says. “Everything looks real today.”'],
  [(w,s)=>(s.turn||0)>60,'“You have been here for more than sixty turns,” one of them says to you. “Drink some water.” The others nod. You are actually thirsty.'],
  [(w,s)=>w.tick%24<6||w.tick%24>20,'They are looking at the stars. “They only make the ones that you can see from here,” one of them explains. “It saves work.”'],
  [()=>true,'You ask one of them what the meaning of life is. He thinks about it for a long time. “Up, up, down, down,” he says.'],
  [()=>true,'“The old blacksmith has the saddest story of all,” one of them says. “Somebody was not kind when they wrote that.” For a moment, none of them laughs.'],
  [()=>true,'“If you walk into that rock for long enough, you can get through it,” one of them says. You try it. It does not work, and all of them laugh.']]}
,
 shop:{label:'Talk to the shopkeeper',go:'You walk into the shop, and a little bell rings.',ok:()=>true,lines:[
  [(w,s)=>!!m(s,'shop').secret,'The shopkeeper screams. Then he sees that it is you. “Oh, it is only you,” he says, and he puts down the broom. He gives you a chair. Nobody else gets a chair.'],
  [()=>true,'The shopkeeper screams. “Do not do that!” he says. You ask him what you did. “You came in,” he says. He is short, he is round, and he is already smiling again.'],
  [()=>true,'The shopkeeper is standing on a box behind the counter, so that he can look over it. “Welcome, welcome!” he says. The box makes a cracking sound. Both of you pretend that you did not hear it.']]},
 healer:{label:'Visit the healers',go:'You go to the healing house, where two sisters take care of everybody who is hurt.',ok:()=>true,lines:[
  [(w,s)=>w.wounded>=4,'All of the beds are full. One of the sisters runs past you with a bucket. “If you are not bleeding, hold this,” says the other one. You are holding a foot.'],
  [()=>true,'You can hear them before you open the door. They are fighting about a spoon. “Come in!” they both shout, and then they fight about who said it first.'],
  [()=>true,'It smells of herbs and soup. The older sister looks at you from top to bottom. “You are not hurt,” she says. She sounds almost disappointed. “Sit down anyway.”']]}
};
export function visitOptions(s,w){return Object.entries(VISITS).filter(([id,v])=>v.ok(w)&&!(s.visited||[]).includes(id)).map(([id,v])=>({id:'v:'+id,label:v.label}));}
export function visit(s,w,id){
 const v=VISITS[id],heard=s.heard??=[];(s.visited??=[]).push(id);
 const l=v.lines.map((x,i)=>[x,id+i]).filter(([x])=>x[0](w,s)),fresh=l.filter(([,k])=>!heard.includes(k)),[x,k]=(fresh.length?fresh:l)[fresh.length?0:Math.floor(Math.random()*l.length)];
 heard.push(k);if(heard.length>30)heard.shift();x[2]?.(s,w);if(v.heal)s.player.hp=Math.min(s.player.maxHp,s.player.hp+v.heal);return v.go+' '+(typeof x[1]==='function'?x[1](w,s):x[1]);
}
