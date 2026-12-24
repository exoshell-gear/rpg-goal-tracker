// The author's own words, loaded from the world database. Never rewritten, never sent to the browser.
let canon={},loaded=0;
export async function loadCanon(client){
 if(Date.now()-loaded<300000&&Object.keys(canon).length)return;
 try{const {rows}=await client.query('SELECT id,original FROM world.canon WHERE original IS NOT NULL');if(rows?.length){canon=Object.fromEntries(rows.map(r=>[r.id,r.original]));loaded=Date.now();}}
 catch(e){console.warn('Canon unavailable',e.code||e.name);}
}
export const setCanon=c=>{canon=c;loaded=Date.now();};
export const canonFor=ids=>Object.fromEntries(ids.filter(k=>canon[k]).map(k=>[k,canon[k]]));
