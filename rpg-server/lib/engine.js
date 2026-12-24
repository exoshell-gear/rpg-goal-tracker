import {createHash, createCipheriv, createDecipheriv, randomBytes, randomInt} from 'node:crypto';
export const MODEL=process.env.DEEPINFRA_MODEL||'deepseek-ai/DeepSeek-V4-Flash-0731';
export const FALLBACK_MODEL=process.env.DEEPINFRA_FALLBACK_MODEL||'google/gemma-4-31B-it-turbo';
export const tokenKey=()=>process.env.DEEPINFRA_API_KEY||process.env.DEEPINFRA_API_TOKEN;
export const cors=(req,res)=>{const origin=req.headers.origin; if(['https://veronium.com','https://www.veronium.com','https://veronium-rpg-api.vercel.app'].includes(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')}res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS, GET');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Cache-Control','no-store');};
export const acceptedOrigin=req=>!req.headers.origin||['https://veronium.com','https://www.veronium.com','https://veronium-rpg-api.vercel.app'].includes(req.headers.origin);
const requests=new Map();
export function rate(req,scope,max){const ip=(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();const key=scope+':'+ip;const now=Date.now();if(requests.size>3000)for(const [k,v] of requests)if(now-v.start>60000)requests.delete(k);let v=requests.get(key);if(!v||now-v.start>60000){v={start:now,count:0};requests.set(key,v)}return ++v.count<=max}
const key=()=>createHash('sha256').update('veronium-rpg-v1:'+tokenKey()).digest();
export function seal(s){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);const cipher=Buffer.concat([c.update(JSON.stringify(s),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),cipher]).toString('base64url')}
export function open(t){if(typeof t!=='string'||t.length>700000)throw Error('Invalid save.');const b=Buffer.from(t,'base64url'),d=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8'))}
export const clean=(v,n=120)=>String(v??'').trim().slice(0,n);
const origins={Warrior:{might:3,agility:1,intellect:1,presence:2,spirit:1},Ranger:{might:1,agility:3,intellect:2,presence:1,spirit:1},Artificer:{might:2,agility:1,intellect:3,presence:2,spirit:1},Mage:{might:0,agility:1,intellect:3,presence:1,spirit:3},Rogue:{might:1,agility:3,intellect:2,presence:2,spirit:0},Merchant:{might:1,agility:1,intellect:2,presence:3,spirit:1}};
export const character=(p)=>{const classes=Object.keys(origins),gender=['Male','Female','Nonbinary'].includes(p.gender)?p.gender:'Nonbinary';const generated=p.mode!=='custom';let cls=generated?classes[randomInt(classes.length)]:classes.includes(p.className)?p.className:'Warrior';const names=gender==='Male'?['Rowan','Bram','Alden','Ronan','Finn']:gender==='Female'?['Mira','Elara','Lyra','Tessa','Nora']:['Ash','Wren','Sage','River','Ari'];return {name:generated?names[randomInt(names.length)]:clean(p.name,40)||names[0],gender,className:cls,backstory:generated?'An independent '+cls.toLowerCase()+' seeking adventure and independence.':clean(p.backstory,400),attributes:origins[cls],hp:20,maxHp:20,gold:50,potions:2,inventory:[cls==='Mage'?'Oak staff':cls==='Ranger'?'Longbow':'Steel sword','Traveling cloak','Rope','Lantern',cls==='Artificer'?'Engineering toolkit':'Travel supplies']}};
export function completedNarration(json){
  const match=/"narration"\s*:\s*\[/.exec(json);
  if(!match)return [];
  let cursor=match.index+match[0].length,parts=[];
  while(parts.length<3){
    while(cursor<json.length&&/[\s,]/.test(json[cursor]))cursor++;
    if(json[cursor]!== '"')break;
    const re=/"(?:[^"\\]|\\.)*"/y;re.lastIndex=cursor;
    const item=re.exec(json);if(!item)break;
    try{const val=clean(JSON.parse(item[0]),900);if(!val)break;parts.push(val)}catch{break}
    cursor=re.lastIndex;
  }
  return parts;
}
// The model sometimes keeps writing after its answer is complete. This finds the end of the first whole JSON object.
export function wholeObject(text){const from=text.indexOf('{');if(from<0)return '';let depth=0,quoted=false;for(let i=from;i<text.length;i++){const c=text[i];if(quoted){if(c==='\\')i++;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{'||c==='[')depth++;else if((c==='}'||c===']')&&--depth===0)return text.slice(from,i+1);}return '';}
export async function callDM(messages,onNarration,model,timeout,maxTokens=1500){
  const started=Date.now();let first=0,content='',seen=0;
  const res=await fetch('https://api.deepinfra.com/v1/openai/chat/completions',{
    method:'POST',headers:{Authorization:'Bearer '+tokenKey(),'Content-Type':'application/json'},
    body:JSON.stringify({model,messages,temperature:0.9,max_tokens:maxTokens,...(model.startsWith('deepseek-ai/')?{reasoning_effort:'none'}:{}),stream:true,response_format:{type:'json_object'}}),
    signal:AbortSignal.timeout(timeout)
  });
  if(!res.ok){const err=Error('The AI service returned '+res.status+'. Please try again.');err.status=res.status;throw err;}
  const emit=()=>{const parts=completedNarration(content);while(seen<parts.length){onNarration?.(parts[seen],seen);seen++}};
  if((res.headers?.get('content-type')||'').includes('text/event-stream')&&res.body){
    const reader=res.body.getReader(),decoder=new TextDecoder();let buffer='';
    const handle=line=>{if(!line.startsWith('data:'))return;const payload=line.slice(5).trim();if(!payload||payload==='[DONE]')return;let obj;try{obj=JSON.parse(payload)}catch{return}const token=obj.choices?.[0]?.delta?.content;if(typeof token==='string'&&token){if(!first)first=Date.now()-started;content+=token;emit()}};
    while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let n;while((n=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,n).trim();buffer=buffer.slice(n+1);handle(line)}}
    buffer+=decoder.decode();if(buffer.trim())handle(buffer.trim());
  }else{
    const obj=await res.json();content=obj.choices?.[0]?.message?.content||'';first=Date.now()-started;emit();
  }
  console.log('RPG timing DM',JSON.stringify({model,firstTokenMs:first,totalMs:Date.now()-started,chars:content.length}));
  return wholeObject(content)||content;
}
