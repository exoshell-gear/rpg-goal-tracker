import {acceptedOrigin,cors,rate,tokenKey,open} from '../lib/engine.js';
import {SAMPLE_NARRATION} from '../lib/sample-narration.js';

// Only known model/voice pairs can be requested. User input never controls the model ID or instruction.
const voices={
  'leo':{model:'canopylabs/orpheus-3b-0.1-ft',voice:'leo'},
  'dan':{model:'canopylabs/orpheus-3b-0.1-ft',voice:'dan'},
  'tara':{model:'canopylabs/orpheus-3b-0.1-ft',voice:'tara'},
  'jess':{model:'canopylabs/orpheus-3b-0.1-ft',voice:'jess'},
  'ryan':{model:'Qwen/Qwen3-TTS',voice:'Ryan',instruct:'An engaging English-speaking tabletop dungeon master telling an adventure to a friend. Warm natural conversational delivery, clear diction, expressive but not theatrical, comfortably paced.'},
  'vivian':{model:'Qwen/Qwen3-TTS',voice:'Vivian',instruct:'An engaging English-speaking tabletop dungeon master telling an adventure to a friend. Warm natural conversational delivery, clear diction, expressive but not theatrical, comfortably paced.'},
  'chatterbox':{model:'ResembleAI/chatterbox-turbo',voice:null},
  'am_michael':{model:'hexgrad/Kokoro-82M',voice:'am_michael'},
  'af_heart':{model:'hexgrad/Kokoro-82M',voice:'af_heart'}
};
const previewText='You step into the tavern, and the whole place smells of fresh bread. A man in the corner waves you over. “Well, look who finally made it! Come on, I have something to show you.”';
function audioResponse(res,buf,type,publicPreview=false){
  if(!buf.length)throw Error('Empty audio');
  if(publicPreview){res.removeHeader('Vary');res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Cache-Control','public, max-age=31536000, immutable');res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=31536000');}
  res.setHeader('Content-Type',type||'audio/mpeg');res.setHeader('Content-Length',String(buf.length));return res.status(200).send(buf)
}
export default async function handler(req,res){
  cors(req,res);
  if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});
  if(req.method==='OPTIONS')return res.status(204).end();
  const publicPreview=req.method==='GET';
  let publicBody=null;
  if(publicPreview){
    const q=new URL(req.url,'https://veronium-rpg-api.vercel.app').searchParams,keys=[...q.keys()];
    if(keys.length===1&&q.has('preview')&&Object.hasOwn(voices,q.get('preview')))publicBody={preview:true,voice:q.get('preview')};
    else if(keys.length===2&&q.has('sample')&&q.has('voice')&&Object.hasOwn(voices,q.get('voice'))&&SAMPLE_NARRATION.has(q.get('sample')))publicBody={sample:q.get('sample'),voice:q.get('voice')};
    else return res.status(400).json({error:'Unknown narrator sample.'});
  }
  else if(req.method!=='POST')return res.status(405).json({error:'Use POST for narration or GET for a sample.'});
  if(!tokenKey())return res.status(503).json({error:'Voice service is not configured.'});
  if(!rate(req,'voice',35))return res.status(429).json({error:'Voice rate limit reached.'});
  try{
    const b=publicPreview?publicBody:typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const selected=Object.hasOwn(voices,b.voice)?voices[b.voice]:null;
    if(!selected)return res.status(400).json({error:'Unknown narrator.'});
    let text;
    if(b.preview===true)text=previewText;
    else if(publicPreview&&SAMPLE_NARRATION.has(b.sample))text=b.sample;
    else if(b.ticket){
      const ticket=open(b.ticket);
      if(ticket.kind!=='voice'||!Number.isFinite(ticket.expires)||ticket.expires<Date.now()||typeof ticket.text!=='string'||ticket.text.length>900)throw Error('Invalid narration ticket.');
      text=ticket.text;
    }else{
      const state=open(b.token),turn=Number(b.turn),idx=Number(b.index),record=state.history[turn-1];
      if(!record||!Number.isInteger(idx)||idx<0||idx>=record.narration.length)throw Error('Invalid narration.');
      text=record.narration[idx];
    }
    const headers={Authorization:'Bearer '+tokenKey(),'Content-Type':'application/json'};
    const started=Date.now();
    // The OpenAI-compatible speech endpoint is verified for Orpheus and Qwen.
    // Use the working native Chatterbox/Kokoro requests directly instead of attempting a known rejected input shape.
    const native=selected.model==='ResembleAI/chatterbox-turbo'||selected.model==='hexgrad/Kokoro-82M';
    const endpoint=native?'https://api.deepinfra.com/v1/inference/'+selected.model:'https://api.deepinfra.com/v1/openai/audio/speech';
    const payload=native?{text,response_format:'mp3',...(selected.voice?{voice:selected.voice}:{})}:{model:selected.model,input:text,response_format:'mp3',voice:selected.voice,...(selected.instruct?{instructions:selected.instruct}:{})};
    const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(22000)});
    console.log('RPG timing voice',JSON.stringify({model:selected.model,voice:b.voice,source:publicBody?.sample?'sample':b.preview?'preview':'quest',status:r.status,headersMs:Date.now()-started}));
    if(!r.ok)throw Error('Voice provider returned '+r.status);
    const type=r.headers.get('content-type')||'';
    if(type.includes('json')){
      const data=await r.json(),audio=data.audio;
      if(typeof audio!=='string')throw Error('No audio returned.');
      const [prefix,base64]=audio.includes(',')?audio.split(','):[null,audio];
      const buf=Buffer.from(base64,'base64');console.log('RPG timing voice audio',JSON.stringify({model:selected.model,ms:Date.now()-started,bytes:buf.length}));return audioResponse(res,buf,prefix?.match(/data:([^;]+)/)?.[1]||'audio/mpeg',publicPreview);
    }
    const buf=Buffer.from(await r.arrayBuffer());console.log('RPG timing voice audio',JSON.stringify({model:selected.model,ms:Date.now()-started,bytes:buf.length}));return audioResponse(res,buf,type||'audio/mpeg',publicPreview);
  }catch(e){console.error('RPG voice error',e.message);return res.status(502).json({error:'That voice is unavailable right now. Try another narrator or retry.'})}
}
