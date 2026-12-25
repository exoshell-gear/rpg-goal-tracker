import {playTurn} from '../lib/store.js';
import {BUILD} from '../lib/play.js';
import {acceptedOrigin,cors,rate,tokenKey,open,seal} from '../lib/engine.js';
const ID='briarwatch-living';
export default async function handler(req,res){
  cors(req,res);if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method==='GET')return res.status(200).json({ready:!!tokenKey(),build:BUILD,adventures:[ID]});
  if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});if(!tokenKey())return res.status(503).json({error:'The storyteller is not configured yet.'});
  let streaming=false;
  try{
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    if(!rate(req,'game',30))return res.status(429).json({error:'Too many turns in a short time. Please wait a moment and try again.'});
    const existing=b.token?open(b.token):null;
    if(!(existing?existing.kind==='living-preview'&&existing.adventureId===ID:b.adventureId===ID))return res.status(410).json({error:'This adventure has been retired. Start a new journey instead.'});
    if(b.input?.roll!==undefined||b.input?.damageRoll!==undefined)throw Error('Dice are rolled by the game.');
    const args={existing,token:b.token,input:b.input||{},identity:b.character};
    // A new character keeps the trophies of the old one.
    if(!existing&&b.replaceToken)try{args.old=open(b.replaceToken)}catch{}
    if(b.stream!==true)return res.status(200).json(await playTurn(args));
    streaming=true;res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();
    const send=event=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(event)+'\n')};
    send({type:'start'});
    const scene=await playTurn(args);if(scene.lastRoll?.roll)send({type:'roll',roll:scene.lastRoll.roll});
    scene.narration.forEach((text,index)=>send({type:'narration',turn:scene.turn,index,text,ticket:seal({kind:'voice',text,expires:Date.now()+300000})}));
    send({type:'turn',scene});return res.end();
  }catch(e){console.error('RPG turn error',e.message);if(streaming){if(!res.destroyed&&!res.writableEnded){res.write(JSON.stringify({type:'error',error:e.message||'Could not continue the adventure.'})+'\n');return res.end()}return}return res.status(400).json({error:e.message||'Could not continue the adventure.'})}
}
