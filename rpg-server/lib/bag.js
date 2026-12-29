// Gold, things and health. What you find on a trip is only yours when you are back in the village.
export const slots=p=>2+Math.floor((p.level-1)/3)+(p.bag||0);
export const GREAT=2;
export const room=(p,k)=>k==='greater'?GREAT-(p.items.greater||0):slots(p)-(p.items.minor||0);
export function gold(s,n){const p=s.player;n=Math.max(n,-p.gold);p.gold+=n;if(s.trip)s.trip.gold=Math.max(0,s.trip.gold+n);}
export const owns=(s,k)=>(s.things?.[k]||0)+(s.trip?.things[k]||0)>0;
// “White flower” gives you one, and “-White flower” takes one away.
export function thing(s,t){
 const away=/^\s*[-−–]/.test(t),k=t.replace(/^\s*[-−–]\s*/,'').trim();if(!k)return;
 const bag=s.trip?.things,home=s.things;
 if(!away){const b=bag||home;b[k]=(b[k]||0)+1;return;}
 const b=bag?.[k]>0?bag:home;if(b[k]>0&&!--b[k])delete b[k];
}
export function health(s,part){const p=s.player;p.hp=Math.max(1,Math.min(p.maxHp,p.hp+Math.sign(part)*Math.ceil(p.maxHp*Math.abs(part)/100)));}
export const atLeast=(s,part)=>{const p=s.player;p.hp=Math.max(p.hp,Math.ceil(p.maxHp*part));};
export function keep(s){const t=s.trip;if(!t)return {gold:0,things:[]};const got=Object.entries(t.things);for(const [k,n] of got)s.things[k]=(s.things[k]||0)+n;s.trip=null;return {gold:t.gold,things:got};}
export function lose(s){const t=s.trip;if(!t)return;s.player.gold=Math.max(0,s.player.gold-t.gold);t.gold=0;t.things={};t.lost=true;s.player.hp=s.player.maxHp;}
