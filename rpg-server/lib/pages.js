// Cuts a scene into short pieces, so the player reads one small thing at a time. People are not cut off while they speak, unless they talk for too long.
const MAX=330,HARD=380;
const sentences=t=>t.match(/[^.!?]+(?:[.!?]+[”"]?(?=\s|$)|[.!?]+|$)/g)?.map(x=>x.trim()).filter(Boolean)||[t];
function units(t){const out=[];let buf='';const all=sentences(t);for(let i=0;i<all.length;i++){const x=all[i],next=all[i+1];buf=buf?buf+' '+x:x;const open=(buf.match(/“/g)||[]).length>(buf.match(/”/g)||[]).length;if((!open||buf.length>MAX)&&!/^[a-z]/.test(next||'')){out.push(buf);buf='';}}if(buf)out.push(buf);return out;}
export function pages(list){
 const out=[];
 for(const para of list){let cur='';const got=[];for(const u of units(para)){if(cur&&(cur+' '+u).length>MAX){got.push(cur);cur=u;}else cur=cur?cur+' '+u:u;}
  if(cur){if(got.length&&cur.length<45&&(got.at(-1)+' '+cur).length<=HARD)got[got.length-1]+=' '+cur;else got.push(cur);}
  if(out.length&&got.length===1&&!(/”$/.test(out.at(-1))&&/^“/.test(got[0]))&&(out.at(-1)+' '+got[0]).length<=130)out[out.length-1]+=' '+got[0];else out.push(...got);}
 // Short paragraphs share one page.
 return out.reduce((l,t)=>{if(l.length&&(l.at(-1)+t).length<=MAX)l[l.length-1]+='\n'+t;else l.push(t);return l;},[]);
}
