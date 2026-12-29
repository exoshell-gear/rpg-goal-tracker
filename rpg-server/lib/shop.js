// The shop. One basket, one price, and everything on the shelf really works outside.
// Sales, sold-out things and new things are his doing. They change when you have been away, and never because of a clock.
import {R,mix,pick} from './text.js';
import {gold,room,slots} from './bag.js';
// name: icon, what it does, price
export const GOODS={
 Potion:['flask','Some health back',2],Bread:['bread','A little health',1],Torch:['flame','One trip into the dungeon',2],Rope:['lasso','Saves you from a fall',3],'Smoke bomb':['bomb','Gets you out of one fight',4],
 'Hot cider':['coffee','A little health',1],'Lucky coin':['coin','Roll again, once',5],'Strong potion':['flask','All of your health',6],'Bigger bag':['tote','Room for one more potion',16]};
// If you take these together, he gives you a better price. Nobody has to know why.
const DEALS=[[{Potion:2,Torch:1},1],[{Rope:1,'Smoke bomb':1},1],[{Bread:5,'Hot cider':1},1]];
export const FOOD={Bread:3,'Hot cider':5};
const POTION={Potion:'minor','Strong potion':'greater'},WINTER=[10,11,0,1],MAX=9;
export const has=(s,k)=>POTION[k]?s.player.items[POTION[k]]||0:k==='Bigger bag'?s.player.bag||0:s.things?.[k]||0;
// He buys what you find out there, but only two things a day.
export const SELL={'Golden feather':2,'Silver spoon':1,'Silver spoons':3,Earring:1,'Gold tooth':1,Ring:2,'Silver ring':2,'Troll tooth':3};
export const wanted=s=>Object.entries(SELL).filter(([k])=>s.things?.[k]>0);
export function use(s,k){const b=s.trip?.things;if(b?.[k]>0){if(!--b[k])delete b[k];return true;}if(!(s.things?.[k]>0))return false;if(!--s.things[k])delete s.things[k];return true;}
const fits=(s,k)=>POTION[k]?Math.max(0,room(s.player,POTION[k])):k==='Bigger bag'?(s.player.bag?0:1):Math.max(0,MAX-has(s,k));
// A new shelf. Potions and bread are always in the same place.
function stock(s){
 const winter=WINTER.includes(new Date().getMonth()),known=s.shop?.known||[],all=Object.keys(GOODS).filter(k=>!['Potion','Bread'].includes(k)&&(k!=='Hot cider'||winter)&&(k!=='Strong potion'||s.done>=3)&&!(k==='Bigger bag'&&(s.player.bag||s.done<3)));
 const l=mix(all.filter(k=>k!=='Torch')).slice(0,3);if(R(4)<3)l.unshift('Torch');const shelf=[{k:'Potion',out:s.done<3},{k:'Bread'},...l.map(k=>({k}))],others=shelf.slice(2);
 for(const x of others)if(!known.includes(x.k)&&s.shop)x.tag='New';
 const dear=others.filter(x=>GOODS[x.k][2]>1);if(R(2)&&dear.length){const x=pick(dear);x.sale=Math.max(1,Math.round(GOODS[x.k][2]*.7));}
 if(R(3)===0){const x=pick(others.filter(x=>!x.sale&&x.k!=='Torch')||[]);if(x){x.out=true;delete x.tag;}}
 s.shop={shelf,known:[...new Set([...known,...shelf.map(x=>x.k)])],hi:s.shop?.hi||[]};
}
export const restock=s=>{if(s.shop)s.shop.old=true;};
const price=(s,k)=>{const x=s.shop.shelf.find(x=>x.k===k&&!x.out);return x?x.sale||GOODS[k][2]:null;};
const deals=s=>DEALS.filter(([need])=>Object.entries(need).every(([k,n])=>price(s,k)!=null&&fits(s,k)>=n));
const off=(s,b)=>deals(s).reduce((sum,[need,save])=>sum+save*Math.min(...Object.entries(need).map(([k,n])=>Math.floor((b[k]||0)/n))),0);
export function shop(s,lines){
 if(!s.shop||s.shop.old){stock(s);let left=lines.map((_,i)=>i).filter(i=>!s.shop.hi.includes(i));if(!left.length){s.shop.hi=[];left=lines.map((_,i)=>i);}s.shop.line=pick(left);s.shop.hi=[...s.shop.hi,s.shop.line];}
 return {say:lines[s.shop.line]||lines[0]||'',items:s.shop.shelf.map(x=>({name:x.k,icon:GOODS[x.k][0],what:GOODS[x.k][1],price:x.sale||GOODS[x.k][2],was:x.sale?GOODS[x.k][2]:0,tag:x.sale?'Sale':x.tag||'',out:!!x.out,own:has(s,x.k),room:fits(s,x.k)})),deals:deals(s).map(([need,save])=>({need,save}))};
}
// He counts it himself. What the page says does not matter.
export function pay(s,basket){
 const b={};for(const [k,n] of Object.entries(basket&&typeof basket==='object'?basket:{})){if(!GOODS[k]||!Number.isInteger(n)||n<0||n>MAX)throw Error('Choose something from the shelf.');if(n)b[k]=n;}
 if(!Object.keys(b).length)throw Error('Your basket is empty.');let sum=-off(s,b);
 for(const [k,n] of Object.entries(b)){const p=price(s,k);if(p==null)throw Error(k+' is sold out.');if(n>fits(s,k))throw Error('Your bag has no room for that.');sum+=p*n;}
 if(sum>s.player.gold)throw Error('You do not have enough gold.');gold(s,-sum);
 for(const [k,n] of Object.entries(b)){if(POTION[k])s.player.items[POTION[k]]=(s.player.items[POTION[k]]||0)+n;else if(k==='Bigger bag')s.player.bag=1;else s.things[k]=(s.things[k]||0)+n;}
 return sum;
}
