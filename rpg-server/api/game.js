import {liveTurn} from '../lib/live-world.js';
import {beginProcedural,proceduralTransition,proceduralScene,migrateProcedural} from '../lib/procedural-living.js';
import {LIVING_ID,livingTransition,livingScene} from '../lib/living.js';
import {acceptedOrigin,cors,rate,tokenKey,open,seal,MODEL} from '../lib/engine.js';
export default async function handler(req,res){
  cors(req,res);if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method==='GET')return res.status(200).json({ready:!!tokenKey(),model:MODEL,fastTurns:false,build:"B15",adventures:[LIVING_ID]});
  if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});if(!tokenKey())return res.status(503).json({error:'The AI narrator is not configured yet.'});
  
  let streaming=false;
  try{
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const speculative=b.prefetch===true||typeof b.prepareRoll==='string';
    if(!rate(req,speculative?'prefetch':'game',speculative?14:12))return res.status(429).json({error:'Too many turns in a short time. Please wait up to one minute and try again.'});
    // Living-world saves are a separate server-sealed mode. No speculative actions or AI-owned mechanics.
    const existing=b.token?open(b.token):null;
    if((existing?.kind==='living-preview'&&existing.adventureId===LIVING_ID)||(!existing&&b.adventureId===LIVING_ID)){
      if(speculative||b.preparedRoll)throw Error('Living-world turns cannot be prepared speculatively.');
      // Live is the normal game. A server-only test flag can isolate fresh sessions.
      if(existing?.live||process.env.RPG_TEST_MODE!=='true'){
        streaming=b.stream===true;
        if(b.input?.roll!==undefined||b.input?.damageRoll!==undefined)throw Error("Dice are rolled by the game.");
        const args={existing,token:b.token,input:b.input||{},identity:b.character,replaceToken:b.replaceToken};
        if(streaming){
          res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();
          const send=event=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
          send({type:'start'});
          const scene=await liveTurn(args,(text,index)=>send({type:'narration',turn:(existing?.turn??0)+1,index,text,ticket:seal({kind:'voice',text,expires:Date.now()+120000})}));
          send({type:'turn',scene});return res.end();
        }
        return res.status(200).json(await liveTurn(args));
      }
      const modern=!existing||existing.procedural||existing.quest?.id==='peace'||['negotiate','negotiate_terms','barter'].includes(existing.pending?.attempt)||['negotiate','negotiate_terms','barter'].includes(existing.pending?.options?.find(o=>o.id===b.input?.id)?.value)||existing.pending?.type==='end'&&b.input?.id==='return'||existing.pending?.type==='choice'&&!existing.quest;
      const {state,context}=modern?(existing?(existing.procedural?proceduralTransition(existing,b.input||{}):migrateProcedural(existing)):await beginProcedural(b.character)):livingTransition(existing,b.input||{});
      const render=modern?proceduralScene:livingScene;
      streaming=b.stream===true;
      if(streaming){
        res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();
        const send=event=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
        send({type:'start'});
        const scene=await render(state,context,(text,index)=>send({type:'narration',turn:state.turn,index,text,ticket:seal({kind:'voice',text,expires:Date.now()+120000})}));
        send({type:'turn',scene});return res.end();
      }
      return res.status(200).json(await render(state,context));
    }
    return res.status(410).json({error:'This adventure has been retired. Start a Briarwatch journey instead.'});
  }catch(e){console.error('RPG turn error',e.message);if(streaming){if(!res.destroyed&&!res.writableEnded){res.write(JSON.stringify({type:'error',error:e.message||'Could not continue the adventure.'})+'\n');return res.end()}return}return res.status(400).json({error:e.message||'Could not continue the adventure.'})}
}
