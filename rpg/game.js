const API='https://veronium-rpg-api.vercel.app/api';
const $=id=>document.getElementById(id);
const views=['home','setup','game'];
const VOICE_STORE='veronium-rpg-voice-v2',LIVING_ID='briarwatch-living',LIVING_STORE='veronium-rpg-briarwatch-v1';
function cleanScene(scene){return scene}
function readSave(){try{const value=JSON.parse(localStorage.getItem(LIVING_STORE)||'null');if(value?.game?.action&&value.game.adventureId===LIVING_ID){cleanScene(value.game);return value}return null}catch{return null}}
let livingSaved=readSave();
const VOICES=[
 {id:'af_heart',name:'Hearth',description:'Female · warm'},
 {id:'am_michael',name:'Aldric',description:'Male · calm'},
 {id:'leo',name:'Leoric',description:'Male'},
 {id:'dan',name:'Dain',description:'Male'},
 {id:'tara',name:'Taryn',description:'Female'},
 {id:'jess',name:'Jessara',description:'Female'},
 {id:'ryan',name:'Rylan',description:'Male · expressive'},
 {id:'vivian',name:'Vivienne',description:'Female · expressive'},
 {id:'chatterbox',name:'Bramble',description:'Expressive alternative'},
 {id:'browser',name:'Device voice',description:'Uses your device'},
 {id:'off',name:'Text only',description:'Read without narration'}
];
const DEFAULT_VOICE='af_heart';
const QUICK_VOICES=new Set(['af_heart','am_michael']);
const preferred=localStorage.getItem(VOICE_STORE)||livingSaved?.voice;
const migrateVoice=v=>VOICES.some(x=>x.id===v)?v:DEFAULT_VOICE;
let game=null,journal=[],mode='generate',gender='Male',voice=migrateVoice(preferred||DEFAULT_VOICE),busy=false,lastRequest=null,playVersion=0,currentAudio=null,speechPaused=false,playing=false,activeScene=null,mediaCancel=null,previewStop=null,dialogResume=null;
const audioCache=new Map();
let voiceVolume=Math.min(2,Math.max(.5,Number(localStorage.getItem('veronium-rpg-volume'))||1.4)),audioContext=null,currentGain=null;
function unlockAudio(){
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!audioContext)audioContext=new C();if(audioContext.state!=='running')audioContext.resume().catch(()=>{})}catch{}
}
document.addEventListener('pointerdown',unlockAudio,{capture:true,passive:true});
document.addEventListener('keydown',unlockAudio,{capture:true,passive:true});
function setVolume(v){voiceVolume=Math.min(2,Math.max(.5,v));try{localStorage.setItem('veronium-rpg-volume',String(voiceVolume))}catch{}if(currentGain)currentGain.gain.value=voiceVolume;else if(currentAudio)currentAudio.volume=Math.min(1,voiceVolume)}
function attachGain(audio){
  audio.volume=Math.min(1,voiceVolume);
  if(!audioContext||audioContext.state!=='running')return ()=>{};
  let source,gain,limiter;
  try{source=audioContext.createMediaElementSource(audio);gain=audioContext.createGain();limiter=audioContext.createDynamicsCompressor();gain.gain.value=voiceVolume;limiter.threshold.value=-3;limiter.knee.value=3;limiter.ratio.value=15;limiter.attack.value=.003;limiter.release.value=.15;audio.volume=1;source.connect(gain);gain.connect(limiter);limiter.connect(audioContext.destination);currentGain=gain;return ()=>{if(currentGain===gain)currentGain=null;try{source.disconnect();gain.disconnect();limiter.disconnect()}catch{}}}catch{return ()=>{}}
}
// Ambient soundtrack is a separate static audio stream, never mixed into AI narration requests.
const music = new Audio(new URL('./assets/ambient.webm',import.meta.url).href);
music.loop=true;music.preload='none';
let musicVolume=12,musicMuted=false,musicWanted=false,musicGain=null,musicSource=null;
try{
  const value=localStorage.getItem('veronium-rpg-music-volume');
  if(value!==null&&Number.isFinite(Number(value)))musicVolume=Math.max(0,Math.min(100,Math.round(Number(value))));
  musicMuted=localStorage.getItem('veronium-rpg-music-muted')==='true';
}catch{}
function syncMusic(){
  const silent=musicMuted||musicVolume===0;
  if(musicGain){musicGain.gain.value=silent?0:musicVolume/100;music.volume=1;}else music.volume=silent?0:musicVolume/100;
  $('musicVolume').value=String(musicVolume);$('musicPercent').textContent=musicVolume+'%';
  const button=$('musicToggle'),paused=silent||music.paused;
  button.setAttribute('aria-pressed',String(paused));button.setAttribute('aria-label',paused?'Play music':'Mute music');
  button.title=paused?'Play music':'Mute music';button.textContent=paused?'♫̸':'♫';
  try{localStorage.setItem('veronium-rpg-music-volume',String(musicVolume));localStorage.setItem('veronium-rpg-music-muted',String(musicMuted))}catch{}
}
function startMusic(){
  musicWanted=true;$('musicControls').classList.remove('hidden');
  // Use a distinct gain node on browsers with Web Audio (including those that ignore media-element volume).
  if(!musicSource&&audioContext?.state==='running'){
    try{const gain=audioContext.createGain();gain.gain.value=musicMuted?0:musicVolume/100;gain.connect(audioContext.destination);musicSource=audioContext.createMediaElementSource(music);musicSource.connect(gain);musicGain=gain;}catch{}
  }
  syncMusic();
  if(!musicMuted&&musicVolume>0&&music.paused)music.play().then(()=>{if(!musicWanted)music.pause();syncMusic()}).catch(()=>syncMusic());
}
function stopMusic(){musicWanted=false;music.pause();$('musicControls').classList.add('hidden');syncMusic()}
$('musicVolume').addEventListener('input',()=>{musicVolume=Number($('musicVolume').value);musicMuted=musicVolume===0;if(musicMuted)music.pause();syncMusic();if(!musicMuted&&musicWanted)startMusic()});
$('musicToggle').onclick=()=>{if(musicMuted||musicVolume===0||music.paused){if(!musicVolume)musicVolume=12;musicMuted=false;startMusic()}else{musicMuted=true;music.pause();syncMusic()}};
music.addEventListener('play',syncMusic);music.addEventListener('pause',syncMusic);
music.addEventListener('error',()=>{syncMusic();$('musicToggle').title='Music could not load. Tap to retry.'});
syncMusic();
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
function show(id){for(const v of views)$(v).classList.toggle('hidden',v!==id);$('topActions').classList.toggle('hidden',id!=='game');if(id==='game')startMusic();else stopMusic();window.scrollTo(0,0)}
function persist(){
  if(!game)return;
  const value={game,journal,voice};
  livingSaved=value;
  try{localStorage.setItem(LIVING_STORE,JSON.stringify(value))}catch{}
  updateResume();
}
function voiceName(id){return VOICES.find(x=>x.id===id)?.name||'Hearth'}
function chooseVoice(v){voice=migrateVoice(v);$('replay').textContent=voice==='off'?'↻ Read again':'↻ Replay';if(game&&!$('game').classList.contains('hidden'))startMusic();try{localStorage.setItem(VOICE_STORE,voice)}catch{}$('setupVoiceName').textContent=voiceName(voice);$('narratorBtn').textContent='Voice: '+voiceName(voice)}
chooseVoice(voice);
function stopAudio(){playVersion++;playing=false;speechPaused=false;if(mediaCancel){const cancel=mediaCancel;mediaCancel=null;cancel()}if(currentAudio){currentAudio.pause();currentAudio=null}if('speechSynthesis'in window)speechSynthesis.cancel();$('pause').textContent='Pause';$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.add('hidden');$('readVoice').classList.add('hidden');$('audioStatus').classList.add('hidden')}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function loadingAudio(label){$('storyText').replaceChildren();$('audioStatusText').textContent=label||'Preparing narration…';$('audioStatus').classList.remove('hidden')}
function hideLoading(){$('audioStatus').classList.add('hidden')}
function chunks(text){
  const words=text.trim().split(/\s+/),result=[];let part=[];
  for(const word of words){part.push(word);if(part.length>=12||(part.length>=4&&/[.!?;:]["”’)]?$/.test(word))){result.push(part.join(' '));part=[]}}
  if(part.length)result.push(part.join(' '));
  return result.length?result:[''];
}
function subtitle(text){hideLoading();const p=el('p',text,'reading');$('storyText').replaceChildren(p)}
function progressText(text,ratio){
  const parts=chunks(text),weights=parts.map(s=>Math.max(6,s.length)+(/[.!?]["”’)]?$/.test(s)?12:0)),total=weights.reduce((a,b)=>a+b,0);
  const point=Math.max(0,Math.min(.99999,ratio))*total;
  let sum=0,i=0;for(;i<weights.length-1;i++){sum+=weights[i];if(point<sum)break}
  const current=parts[i];if($('storyText').textContent!==current)subtitle(current);
}
async function getAudio(scene,index,v,preview=false,ticket=null){
  const key=(preview?'preview':'quest:'+scene.turn+':'+scene.narration[index])+':'+v;
  if(audioCache.has(key))return audioCache.get(key);
  const body=ticket?{voice:v,ticket}:{voice:v,token:scene.token||game?.token,turn:scene.turn,index};
  const request=preview?fetch(API+'/voice?preview='+encodeURIComponent(v)):fetch(API+'/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const p=request.then(async r=>{
    if(!r.ok){let message='Voice unavailable';try{message=(await r.json()).error||message}catch{}throw Error(message)}
    const blob=await r.blob();if(!blob.size||!blob.type.startsWith('audio/'))throw Error('No playable audio returned');
    return URL.createObjectURL(blob)
  });
  audioCache.set(key,p);try{return await p}catch(e){audioCache.delete(key);throw e}
}
function playUrl(url,v,text='',onStart=()=>{},onProgress=()=>{}){
  return new Promise((resolve,reject)=>{
    if(v!==playVersion){resolve(false);return}
    const a=new Audio(url);currentAudio=a;const releaseGain=attachGain(a);let ended=false,raf=0,started=false;
    const finish=(err,ok=true)=>{if(ended)return;ended=true;cancelAnimationFrame(raf);releaseGain();a.onplaying=a.ontimeupdate=a.onended=a.onerror=null;if(currentAudio===a)currentAudio=null;if(mediaCancel===cancel)mediaCancel=null;err?reject(err):resolve(ok)};
    const cancel=()=>{a.pause();finish(null,false)};
    mediaCancel=cancel;
    const tick=()=>{if(ended)return;if(v!==playVersion){cancel();return}if(started&&Number.isFinite(a.duration)&&a.duration>0)onProgress(a.currentTime/a.duration);raf=requestAnimationFrame(tick)};
    a.onplaying=()=>{if(!started){started=true;onStart();onProgress(0);tick()}};
    a.onended=()=>{onProgress(1);finish(null,true)};
    a.onerror=()=>finish(Error('Audio could not play'));
    a.play().catch(e=>finish(e));
  })
}
function speakDevice(text,v,onStart=()=>{},onProgress=()=>{}){
  return new Promise((resolve,reject)=>{
    if(!('speechSynthesis'in window)){reject(Error('Device voice unavailable'));return}
    const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.94;u.volume=Math.min(1,voiceVolume);
    const list=speechSynthesis.getVoices().filter(x=>x.lang.startsWith('en'));u.voice=list.find(x=>/natural|premium|enhanced/i.test(x.name))||list[0]||null;
    let ended=false,started=false,raf=0,start=0,pausedAt=0,pausedTotal=0,hasBoundary=false;
    const finish=(err,ok=true)=>{if(ended)return;ended=true;cancelAnimationFrame(raf);if(mediaCancel===cancel)mediaCancel=null;err?reject(err):resolve(ok)};
    const cancel=()=>{speechSynthesis.cancel();finish(null,false)};
    mediaCancel=cancel;
    const tick=()=>{if(ended)return;if(v!==playVersion){cancel();return}if(!hasBoundary&&started){const now=performance.now();if(speechPaused&&!pausedAt)pausedAt=now;if(!speechPaused&&pausedAt){pausedTotal+=now-pausedAt;pausedAt=0}const elapsed=(pausedAt||now)-start-pausedTotal;onProgress(Math.min(.95,elapsed/(Math.max(1,text.trim().split(/\s+/).length)*420)))}raf=requestAnimationFrame(tick)};
    u.onstart=()=>{started=true;start=performance.now();onStart();onProgress(0);tick()};
    u.onboundary=e=>{if(e.name==='word'){hasBoundary=true;onProgress(e.charIndex/Math.max(1,text.length))}};
    u.onend=()=>{onProgress(1);finish(null,true)};u.onerror=()=>finish(Error('Device narration unavailable'));
    speechSynthesis.speak(u)
  })
}
// One short piece at a time. The piece before it is gone, so choices and rewards sit right below the last one.
let pageAt=0;
function showPage(scene,i){pageAt=Math.max(0,Math.min(i,scene.narration.length-1));$('storyText').replaceChildren(el('p',scene.narration[pageAt]))}
function readPages(scene,from=0){
  hideLoading();playing=false;for(const id of ['pause','skip','retryVoice','readVoice','voiceNotice'])$(id).classList.add('hidden');
  activeScene=scene;showPage(scene,from);
  if(pageAt>=scene.narration.length-1){finishNarration(scene);return}
  const area=$('actionArea'),b=el('button','Continue','secondary next-page');b.onclick=()=>readPages(scene,pageAt+1);
  area.replaceChildren(b);area.classList.remove('hidden');b.focus({preventScroll:true});
}
function finishNarration(scene,full=true){hideLoading();if(full)showPage(scene,scene.narration.length-1);playing=false;$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.add('hidden');$('readVoice').classList.add('hidden');$('voiceNotice').classList.add('hidden');if(scene===game)renderAction();else {activeScene=game;showPage(game,game.narration.length-1);renderAction()}}
// Combat. The round is played line by line, with the dice of every line, and then it is your turn.
let fightTarget=0,fightRun=0;
function dieChip(d){const c=el('span',null,'chip d'+d.d+(d.d===20&&d.v===20?' best':d.d===20&&d.v===1?' worst':''));c.append(el('small','d'+d.d),el('b',String(d.v)));c.setAttribute('aria-label','d'+d.d+': '+d.v);return c}
function beatLine(b){const p=el('div',null,'beat '+b.side+(b.big?' big':''));if(b.dice?.length){const row=el('div',null,'chips');row.append(...b.dice.map(dieChip));p.append(row)}p.append(el('p',b.text));return p}
function setHealth(hp,max){$('health').textContent='♥ '+hp+'/'+max+(hp<=3?' · Critical':'');$('health').classList.toggle('critical',hp<=3)}
async function playBeats(scene,done){
 const run=++fightRun,box=el('div',null,'beats');stopAudio();hideLoading();$('storyText').replaceChildren(box);const area=$('actionArea');area.replaceChildren();area.classList.remove('hidden');
 let hurry=false;const skip=el('button','Faster','secondary');skip.onclick=()=>{hurry=true;skip.remove()};area.append(skip);
 for(const b of scene.beats){if(run!==fightRun)return;const line=beatLine(b),chips=[...line.querySelectorAll('.chip b')],real=chips.map(c=>c.textContent),text=line.querySelector('p');box.append(line);
  if(chips.length&&!hurry){text.style.visibility='hidden';line.classList.add('rolling');const sizes=b.dice.map(d=>d.d);for(let i=0;i<6&&!hurry;i++){chips.forEach((c,j)=>c.textContent=1+Math.floor(Math.random()*sizes[j]));await sleep(70)}chips.forEach((c,j)=>c.textContent=real[j]);line.classList.remove('rolling');text.style.visibility=''}
  if(run!==fightRun)return;setHealth(b.hp,scene.character.maxHp);if(b.shake&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const g=$('game');g.classList.remove('shake');void g.offsetWidth;g.classList.add('shake')}
  if(!hurry)await sleep(550+b.text.length*16)}
 skip.remove();box.classList.add('done');if(run===fightRun)done();
}
function renderFight(a,area){
 const foes=el('div',null,'foes');if(!a.foes.some(f=>f.i===fightTarget))fightTarget=a.foes[0].i;
 const draw=()=>{foes.replaceChildren(...a.foes.map(f=>{const b=el('button',null,'foe'+(f.i===fightTarget?' picked':'')+(f.danger?' danger':''));b.setAttribute('aria-pressed',String(f.i===fightTarget));const top=el('span',null,'foe-top');top.append(el('strong',f.name),el('small',f.state+(f.marked?' · weak spot':'')));b.append(top,el('span',f.plan,'foe-plan'));b.onclick=()=>{fightTarget=f.i;draw()};return b}))};draw();area.append(foes);
 for(const f of a.friends)area.append(el('p','With you: '+f.name+' · '+f.state,'pal'));
 const moves=el('div',null,'moves');for(const m of a.moves){const b=el('button',null,'move'),t=el('span',null,'move-top');t.append(el('strong',m.label));if(m.die)t.append(el('small',m.die,'move-die'));b.append(t,el('span',m.wait||m.note,'move-note'));b.disabled=!!m.wait;b.onclick=()=>advance({id:'m:'+m.id+':'+fightTarget});moves.append(b)}area.append(moves);
 const extra=el('div',null,'choice-extra');for(const i of a.items){const b=el('button',i.label,'secondary');b.onclick=()=>advance({id:'m:i:'+i.id});extra.append(b)}const f=el('button',a.flee,'secondary');f.onclick=()=>{if(f.dataset.sure)return advance({id:'flee'});f.dataset.sure='1';f.textContent='Really run? The mission will fail'};extra.append(f);area.append(extra);
}
function narrationError(scene,e){hideLoading();playing=false;$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.remove('hidden');$('readVoice').classList.remove('hidden');$('voiceNotice').textContent=voiceName(voice)+' could not play. Retry, choose another narrator, or read instead.';$('voiceNotice').classList.remove('hidden');$('retryVoice').onclick=()=>narrate(scene);$('readVoice').onclick=()=>{chooseVoice('off');stopAudio();readPages(scene,pageAt)}}
async function narrate(scene){
  stopAudio();const v=playVersion;activeScene=scene;$('actionArea').classList.add('hidden');$('voiceNotice').classList.add('hidden');
  pageAt=0;if(voice==='off'){readPages(scene,0);return}
  const selected=voice,useDevice=selected==='browser';
  playing=true;loadingAudio('Preparing '+voiceName(useDevice?'browser':selected)+'…');$('pause').classList.remove('hidden');$('skip').classList.remove('hidden');
  const prefetch=useDevice?[]:scene.narration.map((_,i)=>getAudio(scene,i,selected).then(url=>({url}),error=>({error})));
  for(let i=0;i<scene.narration.length;i++){
    if(v!==playVersion)return;
    const text=scene.narration[i];let a=null;
    try{
      if(!useDevice){a=await prefetch[i];if(v!==playVersion)return;if(a.error)throw a.error}
      while(speechPaused&&v===playVersion)await sleep(100);if(v!==playVersion)return;
      const onStart=()=>{if(v===playVersion){hideLoading();showPage(scene,i)}},onProgress=()=>{};
      if(useDevice)await speakDevice(text,v,onStart,onProgress);else await playUrl(a.url,v,text,onStart,onProgress);
    }catch(e){if(v!==playVersion)return;narrationError(scene,e);return}
    if(v!==playVersion)return;
    if(i<scene.narration.length-1){await sleep(650);if(v!==playVersion)return}
  }
  if(v===playVersion)finishNarration(scene,true)
}
function renderGame(scene,play=true){show('game');$('location').textContent=scene.location+(scene.time?' · '+scene.time:'');$('quest').textContent=scene.objective;const goals=$('questGoals');goals.replaceChildren(...(scene.objectives||[]).map(g=>el('div',(g.done?'✓ ':'')+g.label,g.done?'goal-done':'')));const won=!!scene.victory;goals.classList.toggle('hidden',won||!scene.objectives?.length);$('quest').classList.toggle('hidden',won);$('health').textContent='♥ '+scene.character.hp+'/'+scene.character.maxHp+(scene.character.hp<=3?' · Critical':'');$('health').classList.toggle('critical',scene.character.hp<=3);document.title=scene.title+' — Veronium';$('thinking').classList.add('hidden');$('errorBox').classList.add('hidden');$('replay').disabled=false;activeScene=scene;readyRoll(scene);$('replay').classList.toggle('hidden',scene.action.type==='fight');if(scene.beats?.length){if(!play){setHealth(scene.character.hp,scene.character.maxHp);if(scene.action.type==='fight'){const box=el('div',null,'beats done');box.append(...scene.beats.map(beatLine));$('storyText').replaceChildren(box);$('actionArea').classList.remove('hidden');renderAction();return}finishNarration(scene);return}playBeats(scene,()=>{if(scene.action.type==='fight'){renderAction();return}const b=el('button','Continue','primary');b.onclick=()=>narrate(scene);$('actionArea').replaceChildren(b)});return}fightRun++;if(play)narrate(scene);else finishNarration(scene)}
// The player rolls. The server decides where the die lands, and the story says what it meant.
const D20='<svg viewBox="0 0 100 100" aria-hidden="true"><path class="d-body" d="M50 4 91 27v46L50 96 9 73V27z"/><path class="d-line" d="M50 4 26 36h48zM26 36 9 27M74 36l17-9M26 36l24 40 24-40M26 36 9 73l41 3 41-3-17-37M50 76v20"/></svg>';
function dieFace(text,cls=''){const d=el('div',null,'die '+cls);d.innerHTML=D20;d.append(el('span',text,'die-number'));return d}
function renderDice(area){const b=el('button',null,'roll-button');b.setAttribute('aria-label','Roll the dice');b.append(dieFace('20'),el('strong','Roll the dice'));b.onclick=()=>advance({auto:true},true);area.append(b);b.focus({preventScroll:true})}
let tumble=0,prepared=null;
// While the player reads what they are about to do, the server throws the die and the story of it gets written.
function readyRoll(scene){
  if(scene.action?.type!=='roll'||prepared?.token===scene.token)return prepared;
  const p={token:scene.token,roll:0,waiting:[]};
  p.known=new Promise(resolve=>{p.request=gameRequest({token:scene.token,input:{auto:true}},roll=>{p.roll=roll;resolve(roll)}).then(x=>{resolve(x.lastRoll?.roll||0);return x})});
  p.request.catch(()=>{if(prepared===p)prepared=null});
  return prepared=p;
}
function startTumble(){const area=$('actionArea');area.classList.remove('hidden');const d=dieFace('?','tumbling');area.replaceChildren(d);$('thinking').classList.add('hidden');clearInterval(tumble);tumble=setInterval(()=>{d.querySelector('.die-number').textContent=1+Math.floor(Math.random()*20)},90)}
async function landDie(roll){clearInterval(tumble);if(!roll)return;const area=$('actionArea');const d=dieFace(String(roll),'landed'+(roll===20?' best':roll===1?' worst':''));d.setAttribute('role','status');d.setAttribute('aria-label','You rolled '+roll);area.replaceChildren(d);await sleep(1100)}
async function rollRequest(body){
  const p=readyRoll(game),started=Date.now();
  try{const roll=await Promise.race([p.known,p.request.then(x=>x.lastRoll?.roll||0)]);await sleep(Math.max(0,800-(Date.now()-started)));await landDie(roll);return await p.request}
  catch{prepared=null;const scene=await gameRequest(body);await landDie(scene.lastRoll?.roll);return scene}
}
function victoryCard(v){const c=el('section',null,'victory');c.append(el('p','Quest completed','victory-tag'),el('h3',v.title));
 const change=el('div',null,'victory-change');change.append(el('span',v.before,'was'),el('span','→','arrow'),el('span',v.after,'now'));c.append(change);
 const gains=el('div',null,'victory-gains');if(v.gold)gains.append(el('strong','+'+v.gold+' gold'));gains.append(el('strong','+'+v.xp+' XP'));c.append(gains);
 if(v.level)c.append(el('p','You reached level '+v.level,'victory-level'));return c}
function renderAction(){
 if(!game)return;const a=game.action,area=$('actionArea');area.replaceChildren();area.classList.remove('hidden');
 if(a.type==='choice'){
  if(!a.step)area.append(el('p','What do you do?','action-title'));const extra=el('div',null,'choice-extra');
  for(const o of a.options){
   if(o.id==='go'){const b=el('button',o.label,'primary');b.onclick=()=>advance({id:o.id});area.append(b);continue}
   if(o.id==='more'||o.id==='decline'||o.id==='village'){const b=el('button',o.label,'secondary');b.onclick=()=>advance({id:o.id});extra.append(b);continue}
   const b=el('button',null,'choice');b.append(el('span',o.label,'choice-label'),el('span','→','arrow'));b.onclick=()=>advance({id:o.id});area.append(b)}
  if(extra.childNodes.length)area.append(extra);
 }else if(a.type==='fight')renderFight(a,area);
 else if(a.type==='roll')renderDice(area);
 else if(a.type==='end'){
  if(game.victory)area.append(victoryCard(game.victory));else area.append(el('p',a.outcome,'end-title'));
  if(a.canReturn){const r=el('button',a.returnLabel||'Continue','primary');r.onclick=()=>advance({id:'return'});area.append(r)}
  if(a.village){const v=el('button','Stay in the village for a while','secondary');v.onclick=()=>advance({id:'village'});area.append(v)}
  const b=el('button','Main menu','secondary');b.onclick=()=>{stopAudio();show('home')};area.append(b)}
 renderServices(area)}
function renderServices(area){
 const t=game?.town;if(!t)return;
 if(t.shop||t.heal||t.consumables?.length){const row=el('div',null,'town-actions');
 if(t.shop){const b=el('button','Village shop','secondary');b.onclick=openShop;row.append(b)}
 if(t.heal){const b=el('button','Healing house · '+t.heal.price+' gold','secondary');b.disabled=game.character.gold<t.heal.price;b.onclick=()=>advance({heal:true});row.append(b)}
 for(const item of t.consumables||[]){const b=el('button','Use '+item.name+' · '+item.owned+' left','secondary');b.onclick=()=>advance({useItem:item.id});row.append(b)}
 area.append(row);}
}
function openShop(){
 const p=panel('Village shop');p.append(el('p','Your gold: '+game.character.gold,'action-title'));
 for(const g of game.town.shop||[]){const item=el('div',null,'shop-item');const info=el('div');info.append(el('strong',g.name),el('small',g.description));
 const b=el('button',g.kind==='gear'&&g.owned?'Owned':g.stock?g.price+' gold':'Sold out','secondary');b.disabled=!g.stock||game.character.gold<g.price||g.kind==='gear'&&!!g.owned;b.onclick=()=>{$('panel').close();advance({shop:g.id})};item.append(info,b);p.append(item);}
}
async function gameRequest(body,onRoll){
  const selectedVoice=voice;
  const r=await fetch(API+'/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,stream:true})});
  if(!r.ok){let data;try{data=await r.json()}catch{}throw Error(data?.error||'The game could not continue.')}
  if(!(r.headers.get('content-type')||'').includes('application/x-ndjson')){
    let data;try{data=await r.json()}catch{throw Error('The game server is unavailable. Please try again.')}return data;
  }
  // The backend emits authorized narration fragments before the full turn is ready.
  // Audio starts generating early, but the player sees nothing until the complete turn is validated.
  const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='',scene=null;
  const handle=line=>{
    if(!line.trim())return;let e;try{e=JSON.parse(line)}catch{return}
    if(e.type==='error')throw Error(e.error);
    if(e.type==='roll')onRoll?.(e.roll);
    if(e.type==='turn')scene=e.scene;
    if(e.type==='narration'&&selectedVoice!=='off'&&selectedVoice!=='browser'){
      const narration=[];narration[e.index]=e.text;
      getAudio({turn:e.turn,narration},e.index,selectedVoice,false,e.ticket).catch(()=>{});
    }
  };
  while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let i;while((i=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);handle(line)}}
  buffer+=decoder.decode();if(buffer.trim())handle(buffer);
  if(!scene)throw Error('The narrator did not finish the turn. Please retry.');return scene;
}
function record(scene){cleanScene(scene);if(!(scene.action?.quiet&&game?.action?.quiet))journal.push({turn:scene.turn,narration:scene.narration,location:scene.location,objective:scene.objective,title:scene.title});game=scene;persist()}
async function dispatch(body,first=false,rolling=false){if(busy)return;busy=true;if(first)startMusic();lastRequest={body,first,rolling};stopAudio();$('actionArea').classList.add('hidden');$('errorBox').classList.add('hidden');$('thinking').classList.remove('hidden');if(rolling)startTumble();$('beginBtn').disabled=true;$('narratorBtn').disabled=true;$('beginBtn').textContent=first?'Preparing your adventure…':'Begin adventure';try{const scene=await(rolling?rollRequest(body):gameRequest(body));if(first&&body.adventureId&&scene.adventureId!==body.adventureId)throw Error('This adventure is not available yet. Please refresh and retry.');record(scene);prepared=null;renderGame(scene);lastRequest=null}catch(e){clearInterval(tumble);if(first){show('setup');$('setupError').textContent=e.message}else{$('thinking').classList.add('hidden');$('errorText').textContent=e.message;$('errorBox').classList.remove('hidden');renderAction()}}finally{busy=false;$('beginBtn').disabled=false;$('narratorBtn').disabled=false;$('beginBtn').textContent='Begin adventure →';$('thinking').classList.add('hidden')}}
function advance(input,rolling=false){if(busy||playing)return;dispatch({token:game.token,input},false,rolling)}
function setupAdventure(){if(busy)return;$('setupAdventure').textContent='Briarwatch · Living world';$('setupError').textContent=livingSaved?.game?'Starting a new character will replace your saved Briarwatch journey.':'';show('setup')}
$('startBtn').onclick=setupAdventure;$('backHome').onclick=()=>{if(busy)return;stopAudio();show('home')};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x===b));$('customFields').classList.toggle('hidden',mode!=='custom')};
for(const b of document.querySelectorAll('[data-gender]'))b.onclick=()=>{gender=b.dataset.gender;document.querySelectorAll('[data-gender]').forEach(x=>x.classList.toggle('selected',x===b))};
const CLASS_INFO={Warrior:'The best fighter. Gets hurt less than everybody else. Not much of a thinker.',Ranger:'Clever and strong, but not a big talker. Orcs always lose you in the woods.',Artificer:'A clever builder. When a plan fails, you can fix it and try again, once in every quest.',Mage:'The smartest of all, but weak in a fight. Once in every quest, you can cast a spell that always works.',Rogue:'Clever and charming. When something goes wrong, nobody can catch you.',Merchant:'The best talker, but no fighter. You earn more gold, and once in every quest you can pay somebody to help you.'};
const classInfo=()=>{$('classInfo').textContent=CLASS_INFO[$('className').value]||''};$('className').onchange=classInfo;classInfo();
$('voiceChooser').onclick=()=>openNarrator();
$('narratorBtn').onclick=()=>openNarrator();
$('characterForm').onsubmit=e=>{e.preventDefault();if(busy)return;if(mode==='custom'&&!$('name').value.trim()){$('setupError').textContent='Give your character a name.';return}if(livingSaved?.game&&!confirm('Replace your saved Briarwatch journey with a new character?'))return;const replaceToken=livingSaved?.game?.token;game=null;journal=[];$('setupError').textContent='';dispatch({adventureId:LIVING_ID,...(replaceToken?{replaceToken}:{}),character:{mode,gender,name:$('name').value,className:$('className').value,backstory:$('backstory').value}},true)};

$('retryBtn').onclick=()=>{if(lastRequest)dispatch(lastRequest.body,lastRequest.first,lastRequest.rolling)};
$('replay').onclick=()=>{if(!busy&&activeScene){if(activeScene===game&&game.beats?.length&&game.action.type==='fight')renderGame(game);else narrate(activeScene)}};
$('skip').onclick=()=>{const scene=activeScene;chooseVoice('off');stopAudio();if(scene)readPages(scene,pageAt)};
$('pause').onclick=()=>{if(!playing)return;speechPaused=!speechPaused;$('pause').textContent=speechPaused?'Resume':'Pause';if(currentAudio){if(speechPaused)currentAudio.pause();else currentAudio.play().catch(()=>{})}if('speechSynthesis'in window){if(speechPaused)speechSynthesis.pause();else speechSynthesis.resume()}};
function updateResume(){const saved=!!livingSaved?.game;const resume=$('resumeLivingBtn'),start=$('startBtn');resume.classList.toggle('hidden',!saved);resume.classList.toggle('primary',saved);resume.classList.toggle('secondary',!saved);start.classList.toggle('primary',!saved);start.classList.toggle('secondary',saved);if(saved)start.before(resume)}
function resumeAdventure(value){
  if(!value?.game||busy)return;
  stopAudio();game=value.game;journal=value.journal||[];
  chooseVoice(localStorage.getItem(VOICE_STORE)||value.voice||DEFAULT_VOICE);renderGame(game,false);
}
updateResume();
$('resumeLivingBtn').onclick=()=>resumeAdventure(livingSaved);
function panel(title){$('panelTitle').textContent=title;$('panelBody').replaceChildren();if(!$('panel').open)$('panel').showModal();return $('panelBody')}
function stopPreview(){if(previewStop){const cancel=previewStop;previewStop=null;cancel()}}
function openNarrator(){
  const inGame=!$('game').classList.contains('hidden')&&!!game;
  dialogResume=inGame?{scene:activeScene||game,wasPlaying:playing||$('actionArea').classList.contains('hidden')}:null;
  if(inGame&&!busy)stopAudio();
  const body=panel('Choose your narrator');
  body.append(el('p','Listen to a sample and choose a voice. You can switch anytime.','voice-intro'));
  const volumeRow=el('div',null,'volume-row'),volumeLabel=el('label','Narration volume'),volumeValue=el('strong',Math.round(voiceVolume*100)+'%'),volumeSlider=el('input');
  volumeSlider.type='range';volumeSlider.min='50';volumeSlider.max='200';volumeSlider.step='5';volumeSlider.value=String(Math.round(voiceVolume*100));volumeSlider.setAttribute('aria-label','Narration volume');volumeSlider.oninput=()=>{setVolume(Number(volumeSlider.value)/100);volumeValue.textContent=volumeSlider.value+'%'};
  volumeRow.append(volumeLabel,volumeValue,volumeSlider);body.append(volumeRow);
  const list=el('div',null,'voice-list'),more=el('details',null,'more-voices'),moreList=el('div',null,'voice-list'),otherList=el('div',null,'voice-list voice-other'),status=el('p','','voice-preview-status');
  more.append(el('summary','More voices'),moreList);body.append(list,more,otherList,status);
  let previewGeneration=0,activeButton=null;
  const resetButton=()=>{if(activeButton){activeButton.textContent='▶ Listen';activeButton=null}};
  for(const item of VOICES){
    const card=el('div',null,'voice-card'+(item.id===voice?' selected':''));
    const info=el('div');info.append(el('strong',item.name),el('small',item.description));card.append(info);
    const listen=el('button','▶ Listen','preview-button');listen.type='button';
    if(item.id==='off'){listen.disabled=true;listen.textContent='—'}else listen.onclick=async()=>{
      const same=activeButton===listen;++previewGeneration;stopPreview();resetButton();if(same){status.textContent='';return}
      const version=previewGeneration;activeButton=listen;listen.textContent='Stop';status.textContent='Preparing '+item.name+'…';
      try{
        if(item.id==='browser'){
          const sample='You step into the shop, and the whole place smells of fresh bread. A man in the corner waves you over. Well, look who finally made it! Come on, I have something to show you.';
          await new Promise((resolve,reject)=>{if(!('speechSynthesis'in window)){reject(Error('Device voice unavailable'));return}const u=new SpeechSynthesisUtterance(sample);u.lang='en-US';u.rate=.94;u.volume=Math.min(1,voiceVolume);u.onstart=()=>{if(version===previewGeneration)status.textContent='Playing '+item.name+'…'};u.onend=resolve;u.onerror=reject;previewStop=()=>{speechSynthesis.cancel();resolve()};speechSynthesis.speak(u)})
        }else{
          const url=await getAudio({},0,item.id,true);
          if(version!==previewGeneration||!$('panel').open||!list.isConnected)return;
          await new Promise((resolve,reject)=>{const a=new Audio(url);currentAudio=a;const release=attachGain(a);a.onplaying=()=>{if(version===previewGeneration)status.textContent='Playing '+item.name+'…'};a.onended=()=>{release();if(currentAudio===a)currentAudio=null;resolve()};a.onerror=()=>{release();reject(Error('Audio could not play'))};previewStop=()=>{a.pause();release();if(currentAudio===a)currentAudio=null;resolve()};a.play().catch(e=>{release();reject(e)})})
        }
        if(version===previewGeneration)status.textContent='Preview finished.';
      }catch(e){if(version===previewGeneration)status.textContent='Could not play '+item.name+'. Try another voice or listen again.'}
      finally{if(version===previewGeneration){previewStop=null;resetButton()}}
    };
    const use=el('button',item.id===voice?'Selected':'Use','use-voice');use.type='button';use.disabled=item.id===voice;use.onclick=()=>{++previewGeneration;stopPreview();chooseVoice(item.id);if(inGame&&game){persist();dialogResume={scene:game,wasPlaying:true}}$('panel').close()};
    card.append(listen,use);if(item.id==='browser'||item.id==='off')otherList.append(card);else if(QUICK_VOICES.has(item.id)||item.id===voice)list.append(card);else moreList.append(card);
  }
}
$('closePanel').onclick=()=>$('panel').close();$('panel').addEventListener('click',e=>{if(e.target===$('panel'))$('panel').close()});
$('panel').addEventListener('close',()=>{stopPreview();const resume=dialogResume;dialogResume=null;if(resume&&!busy){if(resume.wasPlaying)narrate(resume.scene);else readPages(game,game===activeScene?pageAt:0)}});
$('statsBtn').onclick=()=>{if(!game)return;const c=game.character,p=panel(c.name);p.append(el('p',c.gender+' · '+c.className),el('p',CLASS_INFO[c.className]||''),el('p',c.backstory));const g=el('div',null,'stat-grid');for(const [k,v] of Object.entries(({Health:c.hp+'/'+c.maxHp,Gold:c.gold,Level:c.level}))){const stat=el('div',null,'stat');stat.append(el('small',k),el('strong',v));g.append(stat)}p.append(g,el('h3','Inventory'));const ul=el('ul');for(const item of c.inventory)ul.append(el('li',item));p.append(ul);if(c.companions?.length){p.append(el('h3','Companions'));for(const name of c.companions)p.append(el('p',name));}};
$('journalBtn').onclick=()=>{const p=panel('Adventure journal');for(const s of [...journal].filter(x=>!x.narration?.every(t=>/You (pause|consider your options again)/i.test(t))).reverse()){const item=el('div',null,'journal-entry');item.append(el('strong',s.location),el('p',s.narration.join(' ')));const b=el('button','▶ Replay this passage','text-btn');b.onclick=()=>{$('panel').close();stopAudio();activeScene=s;narrate(s)};item.append(b);p.append(item)}};
$('settingsBtn').onclick=()=>{const p=panel('Settings');const voiceButton=el('button','Change narrator · '+voiceName(voice),'secondary');voiceButton.onclick=()=>openNarrator();const readButton=el('button',voice==='off'?'Text only · On':'Switch to text only','secondary');readButton.onclick=()=>{const reading=playing;chooseVoice('off');stopAudio();if(game&&reading)readPages(game,pageAt);readButton.textContent='Text only · On'};const row=el('div',null,'volume-row'),slider=el('input'),shown=el('strong',musicVolume+'%');slider.type='range';slider.min=0;slider.max=100;slider.value=musicVolume;slider.setAttribute('aria-label','Music volume');slider.oninput=()=>{const m=$('musicVolume');m.value=slider.value;m.dispatchEvent(new Event('input'));shown.textContent=slider.value+'%'};row.append(el('label','Music volume'),slider,shown);p.append(row,voiceButton,readButton,el('p','Progress is saved on this device automatically.'));
  const b=el('button','Return to home','secondary');b.onclick=()=>{$('panel').close();stopAudio();persist();updateResume();show('home')};p.append(b)};
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||$('panel').open||$('game').classList.contains('hidden')||playing||busy||!game)return;if(game.action.type==='choice'&&['a','b','c','d'].includes(e.key.toLowerCase())&&game.action.options.some(o=>o.id===e.key.toLowerCase()))advance({id:e.key.toLowerCase()})});
window.addEventListener('pagehide',()=>{stopAudio();stopMusic()});
window.addEventListener('pageshow',()=>{if(!$('game').classList.contains('hidden'))startMusic()});
