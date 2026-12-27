import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../api/game.js';
import voice from '../api/voice.js';
import {seal} from '../lib/engine.js';
import {readFileSync} from 'node:fs';
process.env.DEEPINFRA_API_KEY='local-only-test';
function response(){
 return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;},end(){}};
}
async function request(handler,method,body,url='/api/game'){const res=response();await handler({method,body,url,headers:{},socket:{remoteAddress:'test-retirement'}},res);return res;}
test('only Briarwatch is advertised; retired starts and sealed saves are refused',async()=>{
 const info=await request(game,'GET');
 assert.deepEqual(info.body.adventures,['briarwatch-living']);
 for(const body of [{adventureId:'troll-in-the-woods'},{adventureId:null},{token:seal({adventureId:'troll-in-the-woods',history:[]})},{token:seal({adventureId:null,history:[]})}]){
  assert.equal((await request(game,'POST',body)).statusCode,410);
 }
});
test('sample narration endpoint is removed; retired save cannot authorize voice',async()=>{
 assert.equal((await request(voice,'GET',undefined,'/api/voice?sample=hello&voice=af_heart')).statusCode,400);
 assert.equal((await request(voice,'POST',{voice:'af_heart',token:seal({adventureId:'troll-in-the-woods',history:[{narration:['hello']}]}),turn:1,index:0},'/api/voice')).statusCode,502);
});
test('frontend retains only Briarwatch and its save slot',()=>{
 const html=readFileSync(new URL('../../rpg/index.html',import.meta.url),'utf8'),js=readFileSync(new URL('../../rpg/game.js',import.meta.url),'utf8');
 assert(!/id="(?:adventures|trollBtn|originalBtn|demoBtn|resumeSampleBtn|resumeTrollBtn)"/.test(html));
 assert.match(js,/veronium-rpg-briarwatch-v1/);
 assert.match(js,/\$\('startBtn'\)\.onclick=setupAdventure/);
 assert(!/demoTurn|troll-in-the-woods|prepareRoll|Into the Unknown/.test(js));
});
