// The games in the tavern. They are all played with words. Everybody has only a little gold to lose, and then he has to go home.
import {num,cap,an,pick,mix,R} from './text.js';
export const PURSE=6;
const D10=r=>r(10),card=()=>1+R(13),NAME=n=>num(n);
const RULE={'Twenty-one':'Get as close to twenty-one as you can, but not over it.','Higher or lower':'Every time you are right, you can win more.\nIf you are wrong, your gold is gone.','Is he lying?':'He tells you what he has.\nYou only have to know if it is true.'};
export const GAMES=Object.keys(RULE);
// Your first card or your first question. x: {bet,who}
export const bets=(s,left)=>[1,2,4].filter(b=>b<=s.player.gold&&b<=left);
export const rule=g=>RULE[g];
export const GROW=1.22;
export function start(game,x,r){
 const g={game,...x};
 if(game==='Twenty-one'){g.n=D10(r);const a=g.n;g.n+=D10(r);return {g,text:`You roll ${an(num(a))}, and then ${an(num(g.n-a))}.\nThat makes ${num(g.n)}.`,opts:[['more','Roll again'],['stop','Stop']]};}
 if(game==='Higher or lower'){g.n=2+R(11);g.pot=g.raw=g.bet;return {g,text:`The card is ${an(NAME(g.n))}.`,opts:[['up','Higher'],['down','Lower']]};}
 const real=2+R(9),lie=R(2)===0;g.real=real;g.said=lie?Math.min(12,real+1+R(12-real)):real;g.lie=g.said!==real;
 // You can see it when he lies. Most of the time.
 const tell=R(100)<57?g.lie:!g.lie,n=num(g.said);
 const text=x.who==='big'?`He holds up ${n} fingers${g.said>10?', and he needs one of yours':''}.\n${tell?'He looks at the table.':'He looks right at you.'}`:tell?pick([`“I have ${an(n)}!” he says. “${cap(an(n))}! Would I lie to you?”`,`“${cap(an(n))}!” he says. “Look at my face! This is the face of a man with ${an(n)}!”`,`“You will not believe this,” he says. “I have ${an(n)}! Really!”`]).replace(' “','\n“'):pick([`“I have ${an(n)},” he says.`,`“${cap(an(n))},” he says.`]);
 return {g,text,opts:[['lie','He is lying'],['true','I believe him']]};
}
export function play(g,id,r){
 if(g.game==='Twenty-one'){
  if(id==='more'){const d=D10(r);g.n+=d;if(g.n>21)return {won:false,text:`You roll ${an(num(d))}.\nThat makes ${num(g.n)}, and that is too much.`};if(g.n<21)return {text:`You roll ${an(num(d))}.\nThat makes ${num(g.n)}.`,opts:[['more','Roll again'],['stop','Stop']]};g.exact=d;}
  let h=0;while(h<17)h+=D10(r);const first=g.exact?`You roll ${an(num(g.exact))}. Twenty-one!`:'';
  if(h>21)return {won:true,text:[first,`He rolls until he has ${num(h)}. That is too much.`].filter(Boolean).join('\n')};
  return {won:g.n>h,text:[first,g.n===h?`He has ${num(h)} too, so he wins.`:`He rolls until he has ${num(h)}.`].filter(Boolean).join('\n')};}
 if(g.game==='Higher or lower'){
  if(id==='take')return {won:true,gold:g.pot-g.bet,text:''};
  let n=card();while(n===g.n)n=card();const ok=id==='up'?n>g.n:n<g.n;g.n=n;if(!ok)return {won:false,text:`It is ${an(NAME(n))}.`};
  g.raw*=GROW;g.pot=Math.min(g.bet+g.left,Math.round(g.raw));if(g.pot>=g.bet+g.left)return {won:true,gold:g.pot-g.bet,text:`It is ${an(NAME(n))}. You have won everything.`};
  return {text:`It is ${an(NAME(n))}. You are right!\nYou can take ${g.pot} gold now.`,opts:[['up','Higher'],['down','Lower'],['take','Take the gold']]};}
 const ok=(id==='lie')===g.lie;return {won:ok,text:g.lie?`It is only ${an(num(g.real))}.`:`It is really ${an(num(g.real))}.`};
}
// Rock, paper, scissors, as they play it here. Everybody knows how it works.
export const RPS=[['stone','Stone','the stone'],['cloak','Cloak','the cloak'],['dagger','Dagger','the dagger']],BEATS={stone:'dagger',dagger:'cloak',cloak:'stone'};
// Where the wizard is. Three people say something, and exactly one of them is right. That can only be true for one place.
export const WHERE=[['castle','in his castle','Castle','The castle','You get to the castle of the wizard.\nThere is light behind the window, and you knock.'],['mine','in the mine','Mine','The mine','You get to the mine.\nThere is light behind a door, and you knock.'],['tower','in the watchtower','Watchtower','The old watchtower','You get to the old watchtower.\nThere is light behind the window, and you knock.']];
export function puzzle(){const [x,y]=mix(WHERE),who=mix(['the healer','a guard','the shopkeeper']);return {right:y[0],lines:mix([`He is ${x[1]}`,`He is not ${x[1]}`,`He is not ${y[1]}`]).map((l,i)=>`“${l},” says ${who[i]}.`)};}
