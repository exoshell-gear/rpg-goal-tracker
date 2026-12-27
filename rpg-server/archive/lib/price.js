// Most people in the village do not talk about money when they need help. Whatever they can give, they give afterwards.
const parts=t=>t.match(/[^.!?]+(?:[.!?]+[”"]?(?=\s|$)|[.!?]+|$)/g)?.map(x=>x.trim()).filter(Boolean)||[t];
export function plain(text){
 const l=parts(text),out=[];let open=false,carry=false;
 for(const p of l){
  const starts=p.includes('“'),ends=/”/.test(p),amount=Number(p.match(/(\d+) gold/)?.[1]||0),money=amount>5;
  if(!money){out.push(carry&&!p.startsWith('“')?'“'+p:p);carry=false;open=(p.match(/“/g)||[]).length>(p.match(/”/g)||[]).length?true:ends?false:open;continue;}
  // The sentence goes, but the quotation marks have to stay in order.
  if(open&&ends&&!starts){if(out.length)out[out.length-1]+='”';open=false;}
  else if(!open&&starts&&!ends){carry=true;open=true;}
 }
 const s=out.join(' ').replace(/ “”/g,'');return s||text;
}
