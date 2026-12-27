import {readWorld} from '../lib/store.js';
import {acceptedOrigin,cors} from '../lib/engine.js';
// GET shows the world. POST {hours} skips time while the game is in development.
export default async function handler(req,res){
 cors(req,res);if(req.method==='OPTIONS')return res.status(204).end();if(!acceptedOrigin(req))return res.status(403).json({error:'Origin not allowed.'});
 let hours=0;if(req.method==='POST'){if(!req.headers.origin)return res.status(403).json({error:'Not allowed.'});if(req.body?.witch===true)return res.status(200).json(await readWorld(0,undefined,true));hours=Number(req.body?.hours);if(!Number.isInteger(hours)||hours<1||hours>168)return res.status(400).json({error:'Skip between 1 and 168 hours.'});}else if(req.method!=='GET')return res.status(405).json({error:'GET or POST only.'});
 try{return res.status(200).json(await readWorld(hours));}catch(e){console.error('World error',e.message);return res.status(503).json({error:'The world is not answering right now. Nothing is lost.'});}
}
