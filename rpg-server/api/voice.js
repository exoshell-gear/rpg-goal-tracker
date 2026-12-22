import {acceptedOrigin,cors,rate,tokenKey,open} from '../lib/engine.js';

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
function audioResponse(res,buf,type){if(!buf.length)throw Error('Empty audio');res.setHeader('Content-Type',type||'audio/mpeg');res.setHeader('Content-Length',String(buf.length));return res.status(200).send(buf)}
export default async function handler(req,res){
  cors(req,res);
  if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
  if(!tokenKey())return res.status(503).json({error:'Voice service is not configured.'});
  if(!rate(req,'voice',35))return res.status(429).json({error:'Voice rate limit reached.'});
  try{
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const selected=voices[b.voice];
    if(!selected)return res.status(400).json({error:'Unknown narrator.'});
    let text;
    if(b.preview===true)text=previewText;
    else{
      const state=open(b.token),turn=Number(b.turn),idx=Number(b.index),record=state.history[turn-1];
      if(!record||!Number.isInteger(idx)||idx<0||idx>=record.narration.length)throw Error('Invalid narration.');
      text=record.narration[idx];
    }
    const headers={Authorization:'Bearer '+tokenKey(),'Content-Type':'application/json'};
    // Native API accepts model-specific speech parameters and returns a data URL.
    // MP3 keeps downloads small; the browser reveals subtitles only when audio plays.
    const nativeBody={text,response_format:'mp3',...(selected.voice?{voice:selected.voice}:{}),...(selected.instruct?{instruct:selected.instruct,language:'English'}:{})};
    let r=await fetch('https://api.deepinfra.com/v1/inference/'+selected.model,{method:'POST',headers,body:JSON.stringify(nativeBody),signal:AbortSignal.timeout(45000)});
    if(!r.ok){
      const detail=(await r.text()).slice(0,300);
      console.error('TTS upstream rejected',selected.model,r.status,detail);
      // Some models only expose their OpenAI-compatible speech interface.
      if(r.status===400||r.status===422||r.status===404){
        const payload={model:selected.model,input:text,response_format:'mp3',...(selected.voice?{voice:selected.voice}:{voice:'default'}),...(selected.instruct?{instructions:selected.instruct}:{})};
        r=await fetch('https://api.deepinfra.com/v1/openai/audio/speech',{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(40000)});
      }
    }
    if(!r.ok)throw Error('Voice provider returned '+r.status);
    const type=r.headers.get('content-type')||'';
    if(type.includes('json')){
      const data=await r.json(),audio=data.audio;
      if(typeof audio!=='string')throw Error('No audio returned.');
      const [prefix,base64]=audio.includes(',')?audio.split(','):[null,audio];
      return audioResponse(res,Buffer.from(base64,'base64'),prefix?.match(/data:([^;]+)/)?.[1]||'audio/mpeg');
    }
    return audioResponse(res,Buffer.from(await r.arrayBuffer()),type||'audio/mpeg');
  }catch(e){console.error('RPG voice error',e.message);return res.status(502).json({error:'That voice is unavailable right now. Try another narrator or retry.'})}
}
