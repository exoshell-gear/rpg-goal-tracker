import {liveTurn} from '../lib/live-world.js';
import {beginProcedural,proceduralTransition,proceduralScene,migrateProcedural} from '../lib/procedural-living.js';
import {LIVING_ID,beginLiving,livingTransition,livingScene} from '../lib/living.js';
import {adventureFor,adventureIds} from '../lib/adventures/index.js';
import {acceptedOrigin,cors,rate,tokenKey,character,open,seal,nextTurn,prepareRoll,finalizePreparedRoll,MODEL} from '../lib/engine.js';
export default async function handler(req,res){
  cors(req,res);if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method==='GET')return res.status(200).json({ready:!!tokenKey(),model:MODEL,fastTurns:true,adventures:[LIVING_ID,...adventureIds]});
  if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});if(!tokenKey())return res.status(503).json({error:'The AI narrator is not configured yet. You can play the sample quest in the meantime.'});
  
  let streaming=false;const started=Date.now();
  try{
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const speculative=b.prefetch===true||typeof b.prepareRoll==='string';
    if(!rate(req,speculative?'prefetch':'game',speculative?14:12))return res.status(429).json({error:'Slow down for a moment and try again.'});
    // Living-world saves are a separate server-sealed mode. No speculative actions or AI-owned mechanics.
    const existing=b.token?open(b.token):null;
    if(existing?.kind==='living-preview'||(!existing&&b.adventureId===LIVING_ID)){
      if(speculative||b.preparedRoll)throw Error('Living-world turns cannot be prepared speculatively.');
      // Live is the normal game. A server-only test flag can isolate fresh sessions.
      if(existing?.live||process.env.RPG_TEST_MODE!=='true'){
        streaming=b.stream===true;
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
    if(b.prepareRoll==='success'||b.prepareRoll==='failure'){
      const prepared=await prepareRoll(b.token,b.prepareRoll==='success');return res.status(200).json(prepared);
    }
    let input=b.input||{};
    if(Array.isArray(b.preparedRoll)&&b.token){
      const finalized=finalizePreparedRoll(b.token,b.preparedRoll.slice(0,2),input);
      if(finalized.scene){console.log('RPG timing prepared roll hit',Date.now()-started);return res.status(200).json(finalized.scene)}
      input=finalized.resolvedInput;
    }
    const state=existing||{character:character(b.character||{}),turn:0,title:'',world:'',history:[],pending:null,adventureId:adventureFor(b.adventureId)?.id||null};
    if(state.kind)throw Error('Invalid game save.');
    const turn=state.turn+1;streaming=b.stream===true;
    if(streaming){
      res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();
      // First completed narrative paragraphs authorize only exact, short AI-generated audio.
      const send=(event)=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
      send({type:'start'});
      const result=await nextTurn(state,input,(text,index)=>{send({type:'narration',turn,index,text,ticket:seal({kind:'voice',text,expires:Date.now()+120000})})});
      send({type:'turn',scene:result});console.log('RPG timing turn',JSON.stringify({turn,totalMs:Date.now()-started}));return res.end();
    }
    const result=await nextTurn(state,input);console.log('RPG timing turn',JSON.stringify({turn,totalMs:Date.now()-started}));return res.status(200).json(result);
  }catch(e){console.error('RPG turn error',e.message);if(streaming){if(!res.destroyed&&!res.writableEnded){res.write(JSON.stringify({type:'error',error:e.message||'Could not continue the adventure.'})+'\n');return res.end()}return}return res.status(400).json({error:e.message||'Could not continue the adventure.'})}
}
