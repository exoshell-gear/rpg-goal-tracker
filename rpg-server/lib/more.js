import {DEADQ} from './dead.js';
import {SKYQ} from './sky.js';
import {NEST} from './nest.js';
// More quests from situations the simulation found. Every line is written by hand. A list means: one of these, chosen per quest.
import {kill,log,mood,num,orcDays,foodDays,hurtWarriors} from './sim.js';
import {T,A} from './pieces.js';
const n=x=>num(x).toLowerCase(),wolfHere=w=>w.boy.at==='forge';
const ago=(x,w,h)=>!!x&&w.tick-x.since<h;
export const MORE={
 undead:DEADQ,
 griffin:SKYQ,
 spiders:NEST,
 carried:{who:'mara',title:'Carried off',goal:'Bring the people back before the orcs eat them',gold:60,xp:120,shuffle:true,
  when:w=>ago(w.prisoners,w,60),weight:()=>10.5,ask:['Free the people the orcs took','“Orcs have our people, and they will eat them,” says Mara.'],
  open:(w,s,c)=>T([`“They broke in last night and took ${n(w.prisoners.n)} of us,” she says. “Orcs eat people, so we have two days, maybe less. I have 60 gold, and you can have all of it.”`,`“${num(w.prisoners.n)} people are gone,” she says. Her voice is very quiet. “One of them is our baker. The orcs took them last night, and orcs eat people. Bring them back, please. I will give you 60 gold.”`],'o')(w,s,c),
  before:'waiting to be eaten',after:'home with their families',
  stages:[[
   A('drag','Follow the orcs’ trail through the mud','wits',0,'The woods',['It is not hard to follow. Somebody dropped a button every few steps.','A long trail goes through the wet grass, straight into the hills.'],['The buttons lead to a cage made of branches, behind the orc camp. They are all alive. One of them sees you and quickly looks away, so that the orcs do not notice.','It ends at the orc camp. The people are in a cage, and one of them is singing very quietly to keep the others calm.'],['You lose the trail at the river. While you look for it, two orcs find you and hit you.'],{next:1}),
   A('wolfn','Ask the boy to bring the wolf','presence',0,'Briarwatch','You run to the smithy. You ask the boy if the wolf can find the missing people.',(w,s,c)=>{c.wolf=true;return ['The wolf runs so fast that you have to hold on to its neck. It stops above the orc camp. Down there is a cage, and there are people in it.'];},'The old blacksmith stands in the door. “The boy is not going to an orc camp,” he says. He will not change his mind.',{ok:wolfHere,harm:0,next:1}),
   A('smoke','Look for the smoke of the orcs’ fire','wits',1,'The hills','Orcs cook what they catch. You climb the highest hill and look for smoke.',['You see it at once, and you wish you had not. A big fire, a very big pot, and a cage with your people in it.'],'There is smoke, but it is only a charcoal burner. He did not see anybody. On the way out, his dog bites you.',{next:1}),
   A('raise','Ask the families to come with you','presence',1,'Briarwatch','You stand in the square and say the names of the missing people, one after the other.',(w,s,c)=>{c.wolf=true;return ['At the third name, the first door opens. In the end, twenty people walk behind you with axes and kitchen knives. You find the orc camp before sunset, and you can see your people in a cage.'];},'They want to come, but they cannot stop crying, so you send them home. You go alone.',{harm:0,next:1})
  ],[
   A('lock','Open the cage while it is dark','wits',1,'The orc camp','You wait for the clouds to cover the moon. Then you crawl to the cage.',['The door is tied with a rope. You cut the rope, and they come out one by one.','Nobody says a word. You count them as they come out, and you count again. All of them.'],'There is a bell on the cage door, and it rings when you touch it. An orc wakes up and hits you.'),
   A('pot','Turn over the orcs’ pot of hot water','might',1,'The orc camp','There is a big pot of boiling water in the middle of the camp. You put your shoulder against it and push.',['The pot goes over, and the hot water runs through the whole camp. The orcs jump, dance and scream. You kick the cage open while they are busy.'],'The pot is a lot hotter than you thought. You burn your shoulder, and it does not move at all.',{fx:w=>kill(w,3)}),
   A('cook','Tell the orcs that these people are sick','presence',1,'The orc camp','You walk into the camp with a cloth over your mouth. “Do not eat those!” you shout. “Did nobody tell you?”',['The people in the cage understand your plan, and they all start to cough. The orcs open the cage themselves and push them out with long sticks.'],'The oldest orc smells them. “They are not sick,” he says. Then the orcs hit you.'),
   A('storm','Attack the orcs with everything you have','might',1,'The orc camp','You run down the hill, and you scream so that they look at you and not at the cage.',['It is the longest fight of your life. When you look up, the cage is open, and the people you came to save are fighting next to you.'],'There are too many of them. You get close enough to touch the cage, and then they carry you out by your legs and throw you down the hill.',{fx:w=>kill(w,5)})
  ]],
  done:w=>{w.folk+=w.prisoners?.n||1;w.prisoners=null;mood(w,14);log(w,'good','A stranger brought home the people who had been carried off by orcs.');},
  end:T(['The whole village is waiting at the gate. For a while there is so much noise that you cannot hear a single word. Mara stands at the side and counts them, again and again.','A little girl runs past you into somebody’s arms. The baker gives you a loaf of bread every single day after that, even when you tell him to stop.'],'e'),
  over:'You are too late. The fire in the camp is cold. You carry home what you can find, so that there is something to bury.'},
 digger:{who:'miner',title:'One of us is missing',goal:'Find the missing miner',gold:35,xp:85,shuffle:true,
  when:w=>ago(w.digger,w,48),weight:()=>8,ask:['Look for the missing miner','“Orcs came to our mine, and now one of us is missing,” says one of the miners.'],
  open:T(['“Orcs came into the mine and took my brother,” he says. “I could not stop them. Please find him. We collected 35 gold for you.”','“When the orcs came, we all ran,” he says. “At the bottom of the hill we counted, and there was one man missing. The orcs must have him. He is my best friend. Please find him. We have 35 gold for you.”'],'pair'),
  before:'missing',after:'alive and back with the other miners',
  stages:[[
   A('down','Go down into the dark mine','wits',0,'The mine','There is blood on the first ladder, but not much. You go down.',['The orcs do not have him. He got away and hid in the mine, but a wall fell down in front of him. You can hear him knock on the rock.','You hear a voice in the dark. It is the miner. He got away from the orcs, but now he is stuck behind a wall of fallen rock.'],'The old ladder breaks, and you fall down with it.',{next:1}),
   A('knock','Knock on the rock of the mine and listen','wits',1,'The mine','You put your ear on the cold rock, knock three times, and wait.',['Three knocks come back. He is alive. He got away from the orcs, but the roof came down between him and the way out.'],'An orc hears you knock. He comes up behind you and hits you.',{next:1}),
   A('tracks','Follow the orcs who took the miner','wits',0,'The woods','You follow the footprints of six orcs and one man who is being pulled.',['After a while there are only six pairs of feet. The man got away. His tracks go back to the mine. He is inside, stuck behind a wall of fallen rock.'],'You find the six orcs, but the miner is not with them. They see you, and one of them hits you.',{next:1})
  ],[
   A('dig','Dig through the rocks with your hands','might',0,'The mine','The rocks are heavy and sharp. You take the first one, and then the next one.',['After two hours, a hand comes through the hole and takes yours. It does not let go until the rest of him is out.'],'You pull out the wrong rock, and ten others come down on your legs. You have to dig yourself out first.'),
   A('beam','Hold up the roof for the miner','might',1,'The mine','A broken beam holds up the roof above him. You get under it and push up with your back. “Now,” you say. “Please, now.”',['He crawls between your feet and out into the light. You let go, you jump, and the mine closes behind you like a mouth.'],'The beam is too heavy, and it falls on your shoulder. The miner pulls his head back just in time.'),
   A('goat','Find another way to the miner','wits',1,'The hills','Old mines always have more than one door. You look for a cold wind that comes out of the ground.',['You find a small hole in the hill. Ten minutes later the miner climbs out of it.'],'You find a hole, but a bear lives in it. It scratches you, and you run.')
  ]],
  done:w=>{w.miners++;w.digger=null;mood(w,5);log(w,'good','A stranger found the missing miner alive.');},
  end:T(['His brother runs to him and holds him for a long time. Then he hits him on the arm and says, “Never scare me like that again.”','He has not seen the sun in two days. He sits down in the grass, takes off his boots, and just looks up. The other miners bring him a beer and leave him alone.'],'pair'),
  over:'The miners have stopped looking. They put his helmet on a post next to the mine, and every one of them touches it on the way in.'},
 forge:{who:'smith',title:'The cold forge',goal:'Get iron so the blacksmith can work again',gold:30,xp:75,shuffle:true,
  when:w=>!!w.smith.idle&&w.boy.at==='forge',weight:()=>6.8,ask:['Find iron for the blacksmith','“My fire is out, and the warriors need swords,” says the blacksmith.'],
  open:T(['“I have no iron left,” he says. “Without iron I cannot make swords, and our warriors need them. Bring me some, and I will give you 30 gold.”','“My fire is out, because I have no iron to work with,” he says. “Nobody gets a new sword until I have some. Can you find me iron? I have 30 gold for you.”'],'o'),
  before:'a cold forge',after:'the hammer is ringing again',
  stages:[[
   A('nails','Ask every house for old iron','presence',0,'Briarwatch','You knock on every door in the village and ask for old pots, nails and anything that is made of iron.',['People give you nine pans, a gate and a big bag of nails. It is enough to fill a wagon.'],'You knock on every door, and all you get is one spoon. People need the iron they have.',{harm:0}),
   A('field','Collect broken weapons from a battle','wits',0,'The battlefield','The last fight was not long ago. You walk over the field with a big bag.',['Nobody needs these swords anymore. You fill the bag, and you try not to look at the names on the handles.'],'An orc is here too, and he also collects iron. He hits you and takes your bag.'),
   A('wagon','Pull a wagon of iron out of the river','might',1,'The river','Everyone knows about the wagon that fell into the river years ago. It was full of iron.',['You tie a rope around it, and three cows do the rest. The iron is rusty, but the blacksmith can still use it.'],'The rope breaks, and you fall into the cold river and hit a rock.'),
   A('camp','Steal the orcs’ own weapons','wits',2,'The orc camp','Orcs sleep next to their weapons. You take off your boots and walk between them.',['You carry away eleven axes, and not one orc wakes up.'],'You drop the axes, and the noise wakes up the orcs. One of them hits you.',{fx:w=>{w.orcs.food=Math.max(0,w.orcs.food-5);}})
  ]],
  done:w=>{w.smith.iron+=10;w.smith.idle=false;log(w,'good','A stranger found iron, and the blacksmith is working again.');},
  end:T(['You bring the iron to the blacksmith. He lights the fire and picks up his hammer. “Thank you,” he says. By the evening, the first new sword is done.','You bring the iron to the blacksmith. That night you can hear his hammer until very late. Nobody in the village complains.'],'e'),
  over:'You hear it before you get there: the hammer. Somebody else brought him iron.'},
 mourn:{who:'mara',title:'They want to kill the dragon',goal:'Stop the angry crowd before they reach the dragon',gold:40,xp:100,shuffle:true,
  when:w=>ago(w.mourn,w,48),weight:()=>9.5,ask:['Stop the crowd that wants to kill the dragon','“They are going up the mountain to kill her, and she will burn them all,” says Mara.'],
  open:T(w=>[`“The dragon killed ${n(w.mourn.d)} of us,” Mara says. “Now thirty people with pitchforks want to go up there and kill her. They will all die, and then she will come for the rest of us. Stop them. I will pay you 40 gold.”`,'“The dragon killed people from our village,” Mara says. “Now their families want to climb the mountain and kill her. But they are farmers, and she will burn them all. I will give you 40 gold if you can stop them.”'],'o'),
  before:'on the way to a dragon',after:'alive, and still angry',
  stages:[[
   A('talk','Stand in the road and talk to the crowd','presence',1,'The mountain road','You stand in the middle of the road. They do not stop until the first pitchfork almost touches you.',['“Who feeds your children tomorrow, if you go up there today?” you ask. Nobody answers. After a long time, one man puts his pitchfork down. Then the woman next to him.','You do not tell them that they are wrong. You ask them for the names of the dead, and you listen to all of them. When they are done, it is dark, and nobody wants to climb anymore.'],'“You are not from here!” somebody shouts. A stone hits you on the head. They walk around you.'),
   A('wiz','Ask the wizard to speak to the crowd','presence',1,'Briarwatch','The dragon is his best friend. You ask him to come with you anyway.',['He stands in front of them and does not defend her. “She was a child when humans killed her mother, for fun,” he says. “That does not make it right. Nothing makes it right.” They hate him for it. But they stop.'],'“She is my friend, and I will not talk to people who want to kill her,” he says. He closes the door.',{ok:(w,s,c)=>w.wizard.home&&c.giver!=='wizard',harm:0}),
   A('bridge','Take the bridge apart to stop the crowd','wits',0,'The mountain road','There is only one bridge on the way up. You get there first, with a saw.',['When they arrive, the bridge is in the river. They shout at you for an hour. That is all right. You cannot shout when you are dead.'],'You slip while you are cutting, and you fall into the river. The bridge is still standing.'),
   A('lead','Show the crowd how big the dragon is','might',1,'The mountain','“All right,” you say. “But I go first.” You lead them up to where you can see her sleep.',['She fills the whole valley. She breathes out, and a tree falls over. She does not even wake up. Thirty people turn around very, very quietly.'],'She is not asleep. She breathes a little fire to warn you, and it burns your arm.')
  ],],
  done:w=>{w.mourn=null;mood(w,8);log(w,'good','A stranger stopped the villagers from attacking the dragon.');},
  end:T(['The next day they bury their dead. The people who were so angry at you come and thank you.','Somebody has painted a small dragon on the wall of the village hall, with a big red X over it. Nobody washes it off. They are still angry, but they are alive.'],'e'),
  over:'The anger is gone, and only the sadness is left. Nobody is going up the mountain today.'},
 hope:{who:'mara',title:'Nobody sings anymore',goal:'Cheer up the village',gold:25,xp:70,shuffle:true,
  when:w=>w.mood<36,weight:()=>5.8,ask:['Give the people some hope','“They have stopped talking to each other,” says Mara.'],
  open:T(['“People are packing their things,” she says. “They do not say it, but I see it. I cannot win this war for them this week. But maybe you can give them one good day. I have 25 gold for that.”','“When I was young, there was music here,” she says. “Now you only hear doors. Do something. Anything. I will pay 25 gold for one evening without fear.”'],'o'),
  before:'without hope',after:'singing again',
  stages:[[
   A('feast','Cook one big meal for everybody','presence',0,'Briarwatch','Everybody has a little food, and nobody has enough. You put one big pot in the middle of the village.',['Everybody brings something small. By sunset the pot is full, and the whole village sits down and eats together.'],'You burn it. All of it. A dog eats it and is sick. At least somebody laughs.',{harm:0,ok:w=>w.food>60,fx:w=>{w.food-=15;}}),
   A('kids','Teach the children to fight like heroes','might',0,'Briarwatch','You give every child a wooden spoon and tell them that you are a terrible orc.',['They “kill” you eleven times, and you fall down louder every time. Soon the whole street is laughing.'],'The children hit much harder than you thought. One of them has a metal spoon, and you have to stop.'),
   A('elfband','Ask the high elves to play music','presence',1,'Briarwatch','You run to the high elves. “We need music tonight,” you tell them. They look at each other for a very long time.',['They play until the sun comes up, on instruments that nobody has seen before. One of them says that this is the good part, before the next chapter. People dance anyway.'],'They come, and they play one single note, for three hours. “Did you hear it change?” one of them asks. Nobody did.',{harm:0}),
   A('wolfp','Bring the wolf to the village square','presence',0,'Briarwatch','You ask the boy if the wolf would like to meet some people.',['The wolf lies down in the square. At first one child climbs on it, then six, then a grandmother. It does not move for four hours. It is the most patient animal in the world.'],'The wolf sees a cat and runs after it. It knocks over half of the market, and people are angry.',{ok:wolfHere,harm:0})
  ]],
  done:w=>{mood(w,24);log(w,'good','A stranger gave the village one good evening.');},
  end:T(['The next morning, two families unpack their bags again. Mara watches them, and then she puts one more log on the fire.','For one evening, nobody looked at the mountain or at the woods. In the morning the war is still there. But somebody is whistling.'],'e'),
  over:'You hear laughter from the square. They did not need you for this after all.'},
 recruits:{who:'mara',title:'Not enough swords',goal:'Turn villagers into warriors',gold:35,xp:80,shuffle:true,
  when:w=>w.warriors<9&&w.folk>12,weight:()=>7.2,ask:['Find new warriors for the village','“I have almost nobody left who can hold a sword,” says Mara.'],
  open:T(w=>[`“I have ${n(w.warriors)} warriors left,” she says. “The next attack will be the last one. I need people who can hold a sword, even if they hold it badly. Help me, and I will pay you 35 gold.”`,'“The wall is long, and I have more wall than warriors,” she says. “Talk to the people. Train them. I do not care how. I will give you 35 gold.”'],'o'),
  before:'a wall without warriors',after:'new faces on the wall',
  stages:[[
   A('speech','Give a speech in the village square','presence',1,'Briarwatch','You climb onto a barrel. Everybody looks at you, and you forget everything you wanted to say.',['So you tell them the truth. “I am scared too,” you say. That is the whole speech. Five people step forward.'],'The barrel breaks in the middle of your best sentence.',{next:1}),
   A('arm','Arm wrestle the strongest farmer','might',1,'The farms','The young farmers all listen to one man. His arms are as thick as your legs. You sit down at his table.',['It takes ten minutes, and the table does not survive. “All right,” he says, and laughs. “If you go, I go.” Four others stand up behind him.'],'He beats you in one second, and your arm hurts for the rest of the day. He will not come with you.',{next:1}),
   A('widow','Talk to people who lost somebody','presence',0,'Briarwatch','You do not make a speech. You sit down with the people who have an empty chair at their table.',['A woman puts her husband’s sword on the table. “It is too long for me,” she says. “Teach me anyway.” She brings four others.'],'Not tonight. Some of them only want to be left alone, and you understand that.',{harm:0,next:1})
  ],[
   A('drill','Train the new warriors very hard','might',0,'Briarwatch','“Again,” you say. It is raining, and it is the fortieth time.',['On the third day, nobody drops the sword anymore. On the fifth day, one of them hits you, and you are proud of it.'],'One of them closes his eyes when he swings, and he hits you on the ear.'),
   A('wits','Teach the new warriors how orcs think','wits',0,'Briarwatch','You draw an orc in the sand. “He is stronger than you,” you say. “So what do you do?”',['“We cheat,” says the smallest one. By the evening they know how to build traps, and how to fight in pairs.'],'You show them how to build a trap, and then you step into it yourself. You hang upside down from a tree until they cut you loose.')
  ]],
  done:w=>{const k=Math.min(5,w.folk-8);w.folk-=k;w.warriors+=k;log(w,'good','A stranger trained new warriors for the village.');},
  end:T(['That night there are new faces on the wall. One of them holds her sword the wrong way around. The old warrior next to her turns it without a word.','Mara gives each of them a shield. She knows all of their names. She says them slowly, as if she wanted to be sure that she will not forget them.'],'e'),
  over:'Others have picked up the swords. The wall is not empty anymore.'},
 horde:{who:'mara',title:'Too many fires',goal:'Make the orc camp smaller',gold:55,xp:110,shuffle:true,
  when:w=>w.orcs.n>=38,weight:()=>7.8,ask:['Do something about the huge orc camp','“There are more orcs every day,” says Mara.'],
  open:T(w=>[`“Last month I could count their fires,” she says. “Now I have stopped. There must be ${Math.round(w.orcs.n/5)*5} of them, and more come every day. We cannot fight that many. Think of something. I will pay you 55 gold.”`],'o'),
  before:'a camp too big to fight',after:'a smaller camp, and an angry one',
  stages:[[
   A('ask','Find out why more orcs keep coming','presence',1,'The woods','You wait at the edge of the woods until an old orc sits down alone. You sit down too, not too close.',['He could kill you, but he is too tired. “The king sends us,” he says. “We take food, or we do not eat. He never asks how many come back.” Then he gets up and walks away. Now you know that not all of them want to be here.'],'The old orc is stronger than he looks. He hits you before you can say a word.',{next:1}),
   A('spy','Count the tents in the orc camp','wits',0,'The orc camp','You lie on a hill for a whole night and count.',['It is not one camp. It is two groups of orcs, right next to each other, and they do not like each other at all. Now you know how to get rid of some of them.'],'An orc finds you while you are counting. He hits you from behind.',{next:1})
  ],[
   A('fake','Make the orcs fight each other','wits',1,'The orc camp','There are two groups of orcs in the camp, and they do not like each other. At night you steal food from one group and hide it in the tents of the other group.',['In the morning they find it, and the two groups fight each other all day. A lot of the tents are empty after that.'],'They catch you with the food in your hands. An orc hits you.',{fx:w=>kill(w,12)}),
   A('show','Tell the orcs about an empty valley','presence',2,'The orc camp','You walk in with a map and open hands. “There are deer here,” you say, and you point. “And no dragon.”',['They talk about it all night. In the morning, a long line of orcs walks away over the hills, with children on their shoulders. You did not know that they had children.'],'“It is a trap,” says the biggest orc, and he hits you.',{fx:w=>{w.orcs.n=Math.max(12,w.orcs.n-16);}}),
   A('flood','Break the old dam above the orc camp','might',1,'The hills','There is an old dam in the hills, right above the camp. You bring the biggest hammer in the village.',['First it is only a little water. Then it is a lake, and it is in a hurry. The camp is gone in a minute.'],'The dam is stronger than you thought. A big stone falls on your foot, and you have to stop.',{fx:w=>{kill(w,8);w.orcs.food*=.5;}})
  ]],
  done:w=>{log(w,'good','A stranger made the orc camp a lot smaller.');},
  end:T(['Mara looks at the dark hills for a long time. There are fewer fires tonight. “It is a start,” she says. Then she smiles, for the first time in days.'],'e'),
  over:'The camp is already smaller than it was. Something else must have happened out there.'},
 hungry:{who:'mara',title:'One day of bread',goal:'Find food for the whole village',gold:40,xp:90,shuffle:true,
  when:w=>foodDays(w)<1.4,weight:()=>9.2,ask:['Find food for the village','“Tomorrow there is no bread,” says Mara.'],
  open:T(['“I counted the bread twice,” she says. “We have enough for one more day. After that, I have to decide who eats. Please help me find food. I will pay you 40 gold.”'],'o'),
  before:'one day away from hunger',after:'food on every table',
  stages:[[
   A('fish','Fish with everybody who can hold a net','wits',0,'The river','You tie every sheet and curtain in the village together. It makes one very ugly net.',['The first pull is empty. The second one is not. It is so full of fish that ten people have to pull it out.'],'You catch no fish. The net pulls you into the river, and you hit a rock.'),
   A('hunt','Hunt the giant boar','might',2,'The woods','A giant boar lives in the woods, and even the hunters are afraid of it. You find its tracks. They are as big as plates.',['It takes the whole day, two spears and one tree. It also feeds the whole village for a week.'],'The boar sees you first. It runs at you and knocks you down.'),
   A('raid','Take food back from the orcs','wits',1,'The orc camp','The orcs have a cave full of stolen food. You bring a small cart with quiet wheels.',['Two bags of flour have the name of the village on them. It was your food anyway.'],'A stolen chicken starts to scream when you pick it up. The orcs wake up, and one of them hits you.',{ok:w=>w.orcs.food>40,fx:w=>{w.orcs.food=Math.max(0,w.orcs.food-45);}}),
   A('shopk','Ask the shopkeeper what is in his cellar','presence',1,'Briarwatch','“How are you, my friend?” says the shopkeeper. He is standing in front of a door that you have never seen before.',['“It is empty!” he says. You look at him. You look at the hungry people in the street. He looks left and right, and then he opens the door. There are forty bags of flour. “You found this,” he whispers. “In the woods. I was never here.”'],'“There is no food in my cellar,” he says, and he will not open the door.',{harm:0})
  ]],
  done:w=>{w.food+=150;mood(w,8);log(w,'good','A stranger found food when the village had almost none left.');},
  end:T(['In the evening everybody in the village has something to eat. Mara waits until all the others have had some, and only then she eats too.'],'e'),
  over:'There is food again. Not much, but enough for tomorrow.'},
 family:{who:null,title:'The people on the road',goal:'Help the family get to Briarwatch',gold:15,xp:70,shuffle:true,
  when:w=>ago(w.newcomers,w,30),weight:()=>4.8,
  open:T(['On the road to the village you find a wagon with a broken wheel. A family is sitting next to it: a mother, a father, four children, and a goat. “Is it true that there is a village that a dragon protects?” the father asks.','A little boy stands in the middle of the road and holds up a wooden sword. “Are you an orc?” he asks. Behind him, his mother, his father, three other children and a goat are standing around a wagon that is stuck in the mud. They want to live in Briarwatch.'],'o'),
  startAt:'The south road',before:'stuck on the road',after:'new neighbors in Briarwatch',
  stages:[[
   A('push','Push the wagon out of the mud yourself','might',0,'The south road','You put your shoulder against the wagon. The goat watches you.',['The wagon comes out with a loud noise, and you fall into the mud where it was. All four children think that it is the best thing they have ever seen.'],'The wagon rolls backward, right over your foot.'),
   A('honest','Tell the family the truth','presence',0,'The south road','You sit down with them and tell them everything: the orcs, the dragon, the hungry weeks.',['The mother listens until the end. “Where we come from, nobody told us the truth,” she says. “We are coming.” It takes ten minutes to fix the wheel.'],'The father goes very white. They talk about it for hours, and it gets dark, and it starts to rain. They are still sitting there when you leave them to think.',{harm:0}),
   A('guardn','Walk with the family and keep watch','wits',1,'The south road','It is still a long way, and the sun is going down. You walk ahead with a light.',['You see the two orcs early enough to lead the wagon around them. You tell the children that it is a shortcut, so that they are not afraid. Before dark, you reach the village.'],'Two orcs hear the goat. You chase them away, but one of them cuts your arm.')
  ]],
  done:w=>{w.newcomers=null;w.folk+=2;mood(w,4);log(w,'good','A stranger helped a family that wanted to live in Briarwatch.');},
  end:T(['They only have 15 gold, and they want you to take it. A week later there is a new curtain in a window that was dark for a long time.','The little boy gives you his wooden sword. “You need it more than me,” he says. The next day you see the goat on the roof of the village hall.'],'e'),
  over:'The road is empty. There are fresh wheel tracks, and they lead to the village. They made it without you.'},
 stormy:{who:'farmer',title:'After the storm',goal:'Find the cows that ran away in the storm',gold:25,xp:65,shuffle:true,
  when:w=>!!w.strays,weight:()=>5.6,ask:['Find the cattle that ran from the storm','“The thunder broke the fence, and the cows are gone!” says a farmer.'],
  open:T(['It is raining so hard that you can hardly see him. “The lightning hit the big tree, and the tree hit the fence,” he says. “Now my cows are everywhere. If the orcs find them first, we can forget them. I will pay you 25 gold.”','“The storm broke my fence!” he shouts over the wind. “All of my cows ran away. Help me find them before the orcs do. I will give you 25 gold!”'],'o'),
  before:'lost in the storm',after:'dry and safe in the barn',
  stages:[[
   A('bell','Listen for the cow bells','wits',0,'The farms','You cannot see your own hand in this rain. So you close your eyes and listen.',['You hear bells near the river and behind the hill. You follow them, and one by one you find all of the cows.'],'You follow a bell for half an hour. It is on a goat, and the goat has horns.'),
   A('bull','Catch the bull, the cows will follow','might',1,'The farms','The bull is standing on the hill in the lightning, as if he had ordered the storm himself. You walk up to him with a rope.',['You look at each other for a long time. Then he puts his head down and walks home behind you, and every cow in the valley follows him.'],'The bull runs at you and throws you into the mud.'),
   A('barn','Light the lamps and call the cows','presence',0,'The farms','The sky is black, and the rain is very loud. You open the big doors, light every lamp you can find, and call for the cows.',['They come out of the rain one by one, wet and offended. The last one brings a small deer. Nobody has the heart to send it away.'],'An orc sees the light too. He comes into the barn and hits you.')
  ]],
  done:w=>{w.cattle+=(w.strays?.n||0)+1;w.strays=null;mood(w,3);log(w,'good','A stranger brought back the cattle that ran away in the storm.');},
  end:T(['The farmer gives you a dry shirt and something very strong to drink. All of the cows are back in the barn.','He counts the cows, and there is one more than before. “That one is not mine,” he says. “But she can stay.”'],'e'),
  over:'It is too late. A few of the cows came home on their own, and the orcs found the others.'}
};
// Small things that happen between quests. Only shown when they are true.
const night=w=>w.tick%24>=21||w.tick%24<5,day=w=>w.tick%24>=7&&w.tick%24<19;
export const MOMENTS=[
 [w=>w.orcs.n>=16&&w.orcs.food/w.orcs.n<2.5,'A hunter has watched the orcs from far away. “There is one who always eats first,” he says. “The others wait until he is done. They are afraid of him.”'],
 [w=>w.dragon.full<55,'A woman stops in the middle of a sentence. A shadow goes over the village, from one end to the other. It takes a long time. Nobody breathes until it is gone.'],
 [w=>w.wizard.home&&w.dragon.full>=55,'“Buttercup! Dinner!” the wizard shouts up the mountain. Mothers pull their children into the houses, and all of the doors close. He is the only one in the street, and he is smiling.'],
 [w=>w.wizard.home,'The wizard walks through the village. Half of his coat is gone, and the other half is still burning. “She was only playing,” he says. Nobody laughs.'],
 [w=>w.boy.at==='forge'&&w.warriors>=6&&day(w),'The blacksmith’s boy is training with the warriors. He falls down, he gets up, and he falls down again. “Better, little man,” says one of them. He calls all of them uncle.'],
 [w=>w.boy.at==='forge','The giant wolf is trying to sleep in a basket. It is the basket that it had when it was a puppy. One of its paws fits. The old blacksmith will not throw the basket away.'],
 [w=>w.wounded>=1,'The two healers are fighting about how to make soup. They are sisters, and they have had this fight every day for thirty years. The patients are taking sides.'],
 [w=>true,'You hear a loud scream from the shop. It was a mouse. The shopkeeper is standing on his table, and he asks you to tell people that it was a very big mouse.'],
 [w=>w.newcomers&&w.tick-w.newcomers.since<72,'The shopkeeper gives a new family their change, and it is more than they paid. “I am very bad with numbers,” he says loudly. He is not bad with numbers at all.'],
 [w=>w.undead>=2,'“It is a necromancer,” an old man says to his friend. “Somebody has to wake them up.” His friend shakes his head. “My cousin says that too,” he says. “My cousin also says that the moon is a cheese.”'],
 [w=>w.undead>=3,'Somebody has drawn a face on a wall, with a big black hood. Under it are the words: “Have you seen this man?” Nobody has. Nobody knows who drew it, either.'],
 [w=>w.undead>=2&&w.wizard.home&&night(w),'The wizard is standing on the road at night and looking at the woods. “Good evening,” he says to nobody. He waits. Nobody answers. He looks almost disappointed.'],
 [w=>w.news?.bad&&w.tick-w.news.since<72,'People are standing around a messenger, and nobody is talking. A town has fallen to the orc king. Somebody asks which one. Then somebody sits down on the ground.'],
 [w=>w.news&&!w.news.bad&&w.tick-w.news.since<72,'Bells are ringing. A town somewhere in Veronium has beaten the orc king’s army. People who do not even like each other are hugging in the street.'],
 [w=>w.witch.at==='home'&&w.orcs.n>8,'An orc is standing next to the path to the enchanted forest. He does not move, and a bird is sitting on his head. “He shouted at me,” says the witch. “He may go home tomorrow.”'],
 [w=>w.witch.at==='home','The witch carries a tree through the village. It is a whole tree, and she uses one finger. “It was in the way,” she says, and she smiles at everybody.'],
 [w=>w.war<30,'A man has put a map of Veronium on the wall of the village hall, and he paints a town red when the orcs have taken it. He has bought a second pot of red paint.'],
 [w=>w.war>70,'“They are losing!” a child shouts, and runs through the street with a wooden sword. For once, it might be true. The orc king has had a bad month.'],
 [(w,s)=>!s.saw&&(s.turn||0)>40&&w.wizard.home&&w.witch.at==='home','The witch and the wizard come around the same corner. They stop. “Hello,” she says. “Yes,” he says. Then both of them turn around and go back the way they came.'],
 [w=>w.undead>=2&&w.undead<5&&night(w),'At night, somebody walks along the wall. The guard says good evening. Then he sees that it is somebody he buried last week.'],
 [w=>(w.griffins?.n||0)>=6&&day(w),'A griffin flies over the village with something big in its claws. It is a cow, and she looks very surprised.'],
 [w=>w.dragon.full<50,'The dragon is sitting on the edge of the mountain, white as snow, and she stares at the village with her blue eyes. She does this when she is getting hungry. Everybody walks a little faster.'],
 [w=>w.dragon.full>=60&&w.wizard.home,'High up on the mountain, you see the wizard. He is standing between the teeth of the dragon, and he is cleaning them with a broom. From down here, he looks like a crumb.'],
 [w=>w.weather==='storm','Thunder rolls over Briarwatch. Somebody has forgotten a goat outside, and it is screaming.'],
 [w=>w.weather==='fog','The fog is so thick that two warriors on the wall have been guarding each other since the morning.'],
 [w=>w.weather==='rain'&&w.boy.at==='forge','It is raining. The wolf comes out of the smithy, looks at the sky, and goes back inside.'],
 [w=>w.elves.mushrooms<=1,'A high elf is standing in the road and staring at his hands. “Everything looks so normal,” he says. “I hate it.” The elves must be out of glowing mushrooms.'],
 [w=>w.boy.bold>=3&&w.boy.at==='forge','The boy walks past you with a bag that is much too heavy. “It is only laundry,” he says. But you can hear iron in the bag. He has been to the battlefield again, and he is not allowed to go there.'],
 [w=>w.wounded>=3&&day(w)&&w.weather==='clear','A row of wounded warriors is sitting in the sun in front of the healing house. They are betting on which one can stand up first.'],
 [w=>w.wizard.home,'There is a loud bang in the wizard’s house, and purple smoke comes out of the window. “That one was on purpose!” he shouts.'],
 [w=>!w.wizard.home,'The wizard’s house is dark. There is a note on the door: “Back soon. Do not touch the frog.”'],
 [w=>w.dragon.full>=70&&day(w),'A huge shadow goes over the farms. All of the cows lie down at the same time, and they do not get up again until the evening.'],
 [w=>w.dragon.full<40,'You hear a long, deep growl from the mountain. All over the village, people stop talking for a moment.'],
 [w=>w.witch.guard>0,'The witch walks to the woods with her basket, and a big warrior walks behind her. He is there to protect her, but right now he is picking flowers.'],
 [w=>w.mood>=75,'Somebody is playing music by an open window, not very well. Nobody closes the window.']
];
