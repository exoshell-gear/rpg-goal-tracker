// The games in the tavern. They are all played with words. Everybody has only a little gold to lose, and then he has to go home.
import {num,cap,an,pick,mix,R,SEP} from './text.js';
export const PURSE=6;
const D10=r=>r(10),card=()=>1+R(13),NAME=n=>num(n);
const RULE={'Twenty-one':'Roll until you are close to twenty-one.'+SEP+'Over twenty-one, you lose.'+SEP+'The closest one wins.','Higher or lower':'Is the next card higher or lower?'+SEP+'The cards go from one to thirteen.','Is he lying?':'He tells you what he has.'+SEP+'Is he lying?'};
export const GAMES=Object.keys(RULE);
// Your first card or your first question. x: {bet,who}
export const bets=(s,left)=>[1,2,4].filter(b=>b<=s.player.gold&&b<=left);
export const rule=g=>RULE[g];
export const GROW=1.22;
export function start(game,x,r){
 const g={game,...x};
 if(game==='Twenty-one'){g.n=D10(r);const a=g.n;g.n+=D10(r);return {g,text:`You roll ${an(num(a))} and ${an(num(g.n-a))}. That is ${num(g.n)}.`,opts:[['more','Roll again'],['stop',`Stop at ${num(g.n)}`]]};}
 if(game==='Higher or lower'){g.n=2+R(11);g.pot=g.raw=g.bet;return {g,text:`The card is ${an(NAME(g.n))}.`,opts:[['up','Higher'],['down','Lower']]};}
 const real=2+R(9),lie=R(2)===0;g.real=real;g.said=lie?Math.min(12,real+1+R(12-real)):real;g.lie=g.said!==real;
 // You can see it when he lies. Most of the time.
 const tell=R(100)<57?g.lie:!g.lie,n=num(g.said);
 const text=x.who==='big'?`He holds up ${n} fingers${g.said>10?', and he needs one of yours':''}.\n${tell?'He looks at the table.':'He looks right at you.'}`:tell?pick([`“I have ${an(n)}!” he says. “Would I lie to you?”`,`“${cap(an(n))}!” he says. “Look at my face!”`,`“You will not believe this! I have ${an(n)}!”`]):pick([`“I have ${an(n)},” he says.`,`“${cap(an(n))},” he says.`]);
 return {g,text,opts:[['lie','He is lying'],['true','I believe him']]};
}
export function play(g,id,r){
 if(g.game==='Twenty-one'){
  if(id==='more'){const d=D10(r);g.n+=d;if(g.n>21)return {won:false,text:`You roll ${an(num(d))}. ${cap(num(g.n))} is too much!`};if(g.n<21)return {text:`You roll ${an(num(d))}. That is ${num(g.n)}.`,opts:[['more','Roll again'],['stop',`Stop at ${num(g.n)}`]]};g.exact=d;}
  let h=0;while(h<17)h+=D10(r);const first=g.exact?`You roll ${an(num(g.exact))}. Twenty-one!`:'';
  if(h>21)return {won:true,text:[first,`You: ${num(g.n)}. He: ${num(h)}. That is too much!`].filter(Boolean).join(SEP)};
  return {won:g.n>h,text:[first,`You: ${num(g.n)}. He: ${num(h)}. ${g.n>h?'You win!':'You lose!'}`].filter(Boolean).join(SEP)};}
 if(g.game==='Higher or lower'){
  if(id==='take')return {won:true,gold:g.pot-g.bet,text:''};
  let n=card();while(n===g.n)n=card();const ok=id==='up'?n>g.n:n<g.n;g.n=n;if(!ok)return {won:false,text:`It is ${an(NAME(n))}. You lose!`};
  g.raw*=GROW;g.pot=Math.min(g.bet+g.left,Math.round(g.raw));if(g.pot>=g.bet+g.left)return {won:true,gold:g.pot-g.bet,text:`It is ${an(NAME(n))}. You have won everything.`};
  return {text:`It is ${an(NAME(n))}. You are right!`,opts:[['up','Higher'],['down','Lower'],['take',g.pot>g.bet?`Take ${g.pot} gold`:'Take my gold back']]};}
 const ok=(id==='lie')===g.lie;return {won:ok,text:`It is ${g.lie?'only':'really'} ${an(num(g.real))}. ${ok?'You win!':'You lose!'}`};
}
// Rock, paper, scissors, as they play it here. Everybody knows how it works.
export const RPS=[['stone','Stone','the stone'],['cloak','Cloak','the cloak'],['dagger','Dagger','the dagger']],BEATS={stone:'dagger',dagger:'cloak',cloak:'stone'};
// Where the wizard is. Mara says one place, the healer says that this is wrong, and the shopkeeper says no to one of the two. Exactly one of them is right.
export const WHERE={castle:{b:'Castle',in:'in his castle',it:'his castle',say:'the castle of the wizard',to:'the castle',place:'The castle',light:'window'},mine:{b:'Mine',in:'in the mine',it:'the mine',say:'the mine',to:'the mine',place:'The mine',light:'door'},tower:{b:'Watchtower',in:'in the watchtower',it:'the watchtower',say:'the watchtower',to:'the watchtower',place:'The old watchtower',light:'window'}};
export function puzzle(){const way=mix(Object.keys(WHERE)),deny=way[R(2)];return {way,deny,right:deny,tried:[]};}
