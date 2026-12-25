// The griffins. There are only a few of them, and each one is as big as a house. They come from above, they carry things away, and they do it for their young.
import {log,mood,kill} from './sim.js';
import {partOf,walk,inVillage} from './places.js';
const front=(c,f)=>{c.front=f;c.did=[];c.stage=['face','air'].includes(f)?'danger':'live';},over=(c,e)=>{c.ending=e;};
const S=(id,label,at,win,x={})=>({id,label,how:'wits',tier:0,at,go:'',win,sure:true,...x}),R=(id,label,how,tier,at,go,win,lose,x={})=>({id,label,how,tier,at,go,win,lose,...x});
const NEST='The mountain';
const face=(c,t)=>{front(c,'face');return [t,'The griffin is standing right in front of you. It is a lion with the head of an eagle, and you could sleep under one of its wings.'];};
const nest=(w,c)=>{front(c,'nest');c.know=true;c.big=partOf(w)==='Night'?'home':'out';c.goal='Stop the griffins from taking more cows';
 return ['You are standing in front of a nest as big as a house. Two young griffins are in it, and each of them is as big as a horse. They look at you and open their beaks. They think that you have brought them something to eat.',c.big==='home'?'Their mother is asleep behind them.':'Their mother is not here. She is out looking for the next cow.'];};
export function skyActions(w,s,c){
 const here=s.pos||'Briarwatch',f=c.front||'none',l=[],did=c.did||[],away=!inVillage(here);
 if(f==='none'){
  if(!c.know){
   l.push(R('feather','Follow the griffin’s feathers up the mountain','wits',0,NEST,'There are feathers on the rocks, and each one is as long as your arm. You follow them higher and higher.',()=>nest(w,c),()=>face(c,'You look at the ground and not at the sky. Something lands behind you, and you fall over from the wind.')));
   if(w.cattle>0)l.push(R('bait','Hide under a cow skin and wait','presence',0,'The farms','You put a cow skin over your back and stand between the cows. You try to look tasty.',()=>{front(c,'air');return 'A shadow falls on you. Then your feet are not on the ground anymore. The griffin has picked you, and the farms are getting very small.';},()=>{front(c,'air');return 'The griffin takes the cow next to you. You grab her leg without thinking, and now all three of you are flying.';}));
  }else l.push(S('goto','Climb back up to the nest',NEST,()=>nest(w,c)));
  if(!c.meat)l.push(R('meat','Hunt a deer to feed the griffins','might',0,'The woods','You follow fresh tracks between the trees, and you try not to breathe.',()=>{c.meat=true;return 'You get a big one. You tie it to your back, and you walk like a very old man.';},()=>'The deer looks at you, and then it is gone. You can hear it laugh, or maybe that is what deer sound like.'));
 }
 if(f==='air'){
  l.push(S('hold','Hold on until it lands',here,()=>{walk(s,w,NEST);return ['It is cold, and it is loud, and you can see the whole land. Then it drops you.',...nest(w,c)];}));
  l.push(R('bite','Hit its foot until it lets go','might',0,here,'You hit the big yellow foot with everything you have.',()=>{walk(s,w,'The river');front(c,'none');c.know=true;return ['It lets go. Luckily, there is a river under you.','You climb out of the water. But you have seen where it was flying: to the cliffs, high up on the mountain.'];},()=>{walk(s,w,NEST);return ['It does not even notice.',...nest(w,c)];}));
 }
 if(f==='face'){
  l.push(S('fight','Fight the griffin',here,'',{fight:()=>({kind:'griffin',n:1})}));
  if(!did.includes('low'))l.push(R('low','Crawl under a big rock','wits',0,here,'You throw yourself under the nearest rock and pull in your legs.',()=>{c.know=true;return ['A beak as long as your arm comes in after you, but it cannot reach you. After a while, the griffin gets bored and flies up to the cliffs. You climb after it.',...nest(w,c)];},()=>{c.did.push('low');return 'You have forgotten one leg. The griffin pulls you out again and looks at you.';},{harm:1}));
  l.push(R('leg','Grab its leg when it flies away','might',0,here,'You wait until it opens its wings, and then you jump.',()=>{walk(s,w,NEST);return ['It does not like that, but it is already in the air. It shakes its leg all the way home.',...nest(w,c)];},()=>{c.did.push('leg');return 'It kicks you off before you can hold on, and it lands in front of you again.';},{harm:1,hide:did.includes('leg')}));
  if(c.meat)l.push(S('give','Throw it the deer',here,()=>{c.meat=false;over(c,'fed');return ['It looks at the deer, and then it looks at you. It takes the deer very carefully and flies up to the cliffs.','You can hear the young ones scream, and then you can hear them eat. For a long time after that, no griffin looks at a cow.'];}));
 }
 if(f==='nest'){
  if(c.meat)l.push(S('feed','Give the deer to the young griffins',here,()=>{c.meat=false;over(c,'fed');return ['There is a lot of noise, and then the deer is gone. One of them falls asleep on your foot.',c.big==='home'?'Their mother has opened one eye. She has seen everything, and she closes it again.':'Their mother comes back with empty claws. She looks at her young ones, and she looks at you. Then she lies down and turns her back to you, and you are allowed to go.'];}));
  l.push(R('roar','Roar like the dragon','presence',1,here,'Griffins are afraid of only one thing. You climb into a cave above the nest, take a deep breath, and roar.',()=>{over(c,'scared');return 'The cave makes it ten times louder. '+(c.big==='home'?'Their mother jumps up':'Their mother comes back at once')+', takes one of the young ones in each foot, and flies away over the mountains. She does not look back.';},()=>face(c,'It sounds like a sick goat. '+(c.big==='home'?'Their mother opens her eyes.':'Their mother has heard it too, and she comes to see what it is.'))));
  if(c.big==='out'&&!did.includes('trap'))l.push(R('trap','Hang a net over the nest and wait','wits',1,here,'You find an old net in the nest, and there is still a piece of a boat in it. You hang it between the rocks.',()=>{over(c,'net');return 'She flies right into it. It takes her until the evening to get out. After that, she never wants to see this mountain again, and she takes her young ones with her.';},()=>face(c,'She lands next to the net and looks at it. Then she looks at you.')));
  l.push(S('mother',c.big==='home'?'Wake up their mother and fight her':'Wait for their mother and fight her',here,'',{fight:()=>({kind:'griffin',n:1})}));
 }
 return l.filter(a=>!a.hide);
}
export function skyFought(w,s,c){over(c,'beat');return ['It has had enough of you. It flies up to its young ones, and all of them leave the mountain together.'];}
export const SKYQ={who:'farmer',title:'Cows can fly',goal:'Stop the griffins from taking more cows',gold:35,xp:85,live:true,noLeave:['danger'],stages:{},actions:skyActions,fought:skyFought,
 when:w=>!!w.griffins&&w.tick-w.griffins.cow<40,weight:()=>6.3,ask:['Stop the griffins','“A griffin took one of my cows!” says a farmer.'],still:()=>true,
 start:(w,s,c)=>{c.live=1;c.front='none';c.stage='live';c.did=[];c.who='farmer';c.know=false;},
 open:(w,s,c)=>[['“A griffin came out of the sky, took my best cow, and flew away,” he says. “I could still hear her above the clouds. It will come back for the others. I will give you 35 gold if you can stop it.”','“I know how to stop orcs,” he says. “You build a fence. But how do I build a fence against griffins? They already took one cow. Please help me. I have 35 gold.”'][c.seed%2]],
 before:'coming down for every cow',after:(w,s,c)=>c.ending==='fed'?'not hungry anymore':'gone over the mountains',
 fail:w=>{if(w.cattle<5)return '';w.cattle--;w.griffins.cow=w.tick;log(w,'bad','A griffin came down from the sky and flew away with a cow.');return 'The next day, a shadow falls on the farms, and another cow is gone.';},
 done:(w,s,c)=>{if(c.ending!=='fed')w.griffins.n=Math.max(1,w.griffins.n-3);w.griffins.cow=-999;w.griffins.fed=c.ending==='fed'?w.tick:0;mood(w,4);log(w,'good',c.ending==='fed'?'A stranger fed the young griffins on the mountain. The griffins leave the cows alone for now.':'A stranger drove a family of griffins away from the mountain.');},
 end:(w,s,c)=>c.ending==='fed'?'“You did what?” asks the farmer. “You fed them?” He thinks about it for a while. “I have four children,” he says then. “I understand that.”':['The farmer looks at the sky all evening. In the end he says, “Nothing,” and he goes to bed with a smile.','The next day, all of the cows are still there. The farmer gives you the biggest feather you have ever seen.'][c.seed%2],
 over:'The griffins have found something else to eat.'};
