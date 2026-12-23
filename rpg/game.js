const API='https://veronium-rpg-api.vercel.app/api';
const $=id=>document.getElementById(id);
const views=['home','adventures','setup','game'];
const STORE='veronium-rpg-v1',SAMPLE_STORE='veronium-rpg-sample-v1',VOICE_STORE='veronium-rpg-voice-v2',TROLL_STORE='veronium-rpg-troll-v1',TROLL_ID='troll-in-the-woods',LIVING_ID='briarwatch-living',LIVING_STORE='veronium-rpg-briarwatch-v1';
function readSave(key){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value?.game?.action?value:null}catch{return null}}
function isSampleSave(value){return value?.game?.token==='sample'||(!value?.game?.token&&value?.demo===true)}
let saved=readSave(STORE),sampleSaved=readSave(SAMPLE_STORE),trollSaved=readSave(TROLL_STORE),livingSaved=readSave(LIVING_STORE);
// Migrate legacy sample saves without ever deleting or replacing a real campaign.
if(isSampleSave(saved)){if(!sampleSaved){sampleSaved=saved;try{localStorage.setItem(SAMPLE_STORE,JSON.stringify(sampleSaved))}catch{}}saved=null}
if(sampleSaved&&!isSampleSave(sampleSaved))sampleSaved=null;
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
const preferred=localStorage.getItem(VOICE_STORE)||saved?.voice||sampleSaved?.voice||trollSaved?.voice||livingSaved?.voice;
const migrateVoice=v=>VOICES.some(x=>x.id===v)?v:DEFAULT_VOICE;
let game=null,journal=[],mode='generate',gender='Male',voice=migrateVoice(preferred||DEFAULT_VOICE),demo=false,adventureId=null,busy=false,lastRequest=null,playVersion=0,currentAudio=null,speechPaused=false,playing=false,activeScene=null,mediaCancel=null,previewStop=null,dialogResume=null;
const audioCache=new Map();
let fastTurns=localStorage.getItem("veronium-rpg-fast-turns")!=="off",warmState=null;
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
function show(id){if(id==='home')warmState=null;for(const v of views)$(v).classList.toggle('hidden',v!==id);$('topActions').classList.toggle('hidden',id!=='game');if(id==='game')startMusic();else stopMusic();window.scrollTo(0,0)}
function persist(){
  if(!game)return;
  const sample=game.token==='sample',value={game,journal,demo:sample,voice};
  const authored=game.adventureId===TROLL_ID,living=game.adventureId===LIVING_ID;
  if(sample)sampleSaved=value;else if(living)livingSaved=value;else if(authored)trollSaved=value;else saved=value;
  try{localStorage.setItem(sample?SAMPLE_STORE:living?LIVING_STORE:authored?TROLL_STORE:STORE,JSON.stringify(value))}catch{}
  updateResume();
}
function voiceName(id){return VOICES.find(x=>x.id===id)?.name||'Hearth'}
function chooseVoice(v){voice=migrateVoice(v);try{localStorage.setItem(VOICE_STORE,voice)}catch{}$('setupVoiceName').textContent=voiceName(voice);$('narratorBtn').textContent='Voice: '+voiceName(voice)}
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
  const sample=!preview&&(scene.token==='sample'||(demo&&!scene.token&&!ticket));
  const key=(preview?'preview':(sample?'sample:':'quest:')+scene.turn+':'+scene.narration[index])+':'+v;
  if(audioCache.has(key))return audioCache.get(key);
  const body=ticket?{voice:v,ticket}:{voice:v,token:scene.token||game?.token,turn:scene.turn,index};
  const request=preview?fetch(API+'/voice?preview='+encodeURIComponent(v)):sample?fetch(API+'/voice?'+new URLSearchParams({sample:scene.narration[index],voice:v})):fetch(API+'/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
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
function storyParagraphs(scene,index,all=false){$('storyText').replaceChildren(...scene.narration.map((p,i)=>el('p',p,all?'':i<index?'past':i>index?'future':'')))}
function finishNarration(scene,full=true){hideLoading();if(full)storyParagraphs(scene,scene.narration.length,true);playing=false;$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.add('hidden');$('readVoice').classList.add('hidden');$('voiceNotice').classList.add('hidden');if(scene===game)renderAction();else {activeScene=game;storyParagraphs(game,game.narration.length,true);renderAction()}}
function narrationError(scene,e){hideLoading();playing=false;$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.remove('hidden');$('readVoice').classList.remove('hidden');$('voiceNotice').textContent=voiceName(voice)+' could not play. Retry, choose another narrator, or read instead.';$('voiceNotice').classList.remove('hidden');$('retryVoice').onclick=()=>narrate(scene);$('readVoice').onclick=()=>{chooseVoice('off');stopAudio();finishNarration(scene,true)}}
async function narrate(scene){
  stopAudio();const v=playVersion;activeScene=scene;$('actionArea').classList.add('hidden');$('voiceNotice').classList.add('hidden');
  if(voice==='off'){finishNarration(scene,true);return}
  const selected=voice,useDevice=selected==='browser';
  playing=true;loadingAudio('Preparing '+voiceName(useDevice?'browser':selected)+'…');$('pause').classList.remove('hidden');$('skip').classList.remove('hidden');
  const prefetch=useDevice?[]:scene.narration.map((_,i)=>getAudio(scene,i,selected).then(url=>({url}),error=>({error})));
  for(let i=0;i<scene.narration.length;i++){
    if(v!==playVersion)return;
    const text=scene.narration[i];let a=null;
    try{
      if(!useDevice){a=await prefetch[i];if(v!==playVersion)return;if(a.error)throw a.error}
      while(speechPaused&&v===playVersion)await sleep(100);if(v!==playVersion)return;
      const onStart=()=>{if(v===playVersion)progressText(text,0)};
      const onProgress=ratio=>{if(v===playVersion)progressText(text,ratio)};
      if(useDevice)await speakDevice(text,v,onStart,onProgress);else await playUrl(a.url,v,text,onStart,onProgress);
    }catch(e){if(v!==playVersion)return;narrationError(scene,e);return}
    if(v!==playVersion)return;
    if(i<scene.narration.length-1){await sleep(650);if(v!==playVersion)return}
  }
  if(v===playVersion)finishNarration(scene,false)
}
function renderGame(scene,play=true){show('game');$('location').textContent=(demo?'Sample quest · ':scene.adventureId===LIVING_ID&&scene.worldPreview?'Playtest · ':'')+scene.location;$('quest').textContent=scene.objective;$('health').textContent='♥ '+scene.character.hp+'/'+scene.character.maxHp+(scene.character.hp<=3?' · Critical':'');$('health').classList.toggle('critical',scene.character.hp<=3);renderTurnFeedback(scene);document.title=scene.title+' — Veronium';$('thinking').classList.add('hidden');$('errorBox').classList.add('hidden');$('replay').disabled=false;activeScene=scene;prepareNext(scene);if(play)narrate(scene);else finishNarration(scene)}
function renderTurnFeedback(scene){
 const box=$('turnFeedback');box.replaceChildren();const r=scene.lastRoll,c=scene.playerChanges;
 if(r){const result=el('span','D'+r.die+': '+r.roll+(r.target?' / need '+r.target:'')+' · '+(r.success?'Success':'Failed'),'feedback-tag '+(r.success?'positive':'negative'));box.append(result)}
 if(c){if(c.healthLost)box.append(el('span',(c.healthLost>0?'−'+c.healthLost:'+'+(-c.healthLost))+' HP','feedback-tag '+(c.healthLost>0?'negative':'positive')));if(c.goldEarned)box.append(el('span',(c.goldEarned>0?'+':'−')+Math.abs(c.goldEarned)+' gold','feedback-tag'));if(c.xpEarned)box.append(el('span','+'+c.xpEarned+' XP','feedback-tag positive'));if(c.levelsGained)box.append(el('span','Level '+scene.character.level+' · +'+(2*c.levelsGained)+' max HP','feedback-tag positive'));if(c.knockedOut)box.append(el('span','Knocked out · Lost half your gold','feedback-tag negative'));}
 for(const f of scene.worldFeedback||[])box.append(el('span',f.label,'feedback-tag '+(f.kind||'')));
 box.classList.toggle('hidden',!box.childElementCount);
}
function renderAction(){if(!game)return;const a=game.action,area=$('actionArea');area.replaceChildren();area.classList.remove('hidden');
if(a.type==='choice'){if(game.questReward)area.append(el('p','Reward: '+game.questReward.gold+' gold · '+game.questReward.xp+' XP','action-title'));area.append(el('p','What do you do?','action-title'));for(const o of a.options){if(o.id==='rest'){const b=el('button',o.label,'secondary inn-action');b.onclick=()=>advance({id:o.id});area.append(b);continue}const b=el('button',null,'choice');const label=el('span',o.label,'choice-label');if(o.target)label.append(el('small','Roll '+o.target+'+ · −'+o.risk+' HP on failure','choice-detail'));if(o.details?.length)label.append(el('small','On success: '+o.details.join(' · '),'choice-detail'));b.append(el('span',o.id.toUpperCase(),'key'),label,el('span','→','arrow'));b.onclick=()=>advance({id:o.id});area.append(b)}if(!demo&&game.adventureId!==LIVING_ID){const f=el('form',null,'custom-row'),i=el('input'),b=el('button','Do it','secondary');i.placeholder='Or try something else…';i.maxLength=240;i.setAttribute('aria-label','Custom action');f.append(i,b);f.onsubmit=e=>{e.preventDefault();if(i.value.trim())advance({custom:i.value.trim()})};area.append(f)}}else if(a.type==='roll'){const rollHead=el('div',null,'roll-heading');rollHead.append(el('h2','Roll a D'+a.die),el('p',a.reason),el('p','Tap the number you rolled.','roll-instruction'));if(Number.isInteger(a.target)){rollHead.append(el('p','Roll '+a.target+'+ (bonus included)'+' · '+({might:'Strength',wits:'Wits',presence:'Presence'}[a.skill]||'Skill')+' +'+a.modifier+(a.levelBonus?' (includes level +'+a.levelBonus+')':''),'roll-target'));rollHead.append(el('p','On failure: −'+a.risk+' HP'+(game.character.hp<=a.risk?' · Knocked out; lose half your gold.':''),'roll-risk'));}if(a.details?.length)rollHead.append(el('p','On success: '+a.details.join(' · '),'roll-instruction'));area.append(rollHead);const grid=el('div',null,'dice-grid');if(a.die===6)grid.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';for(let i=1;i<=a.die;i++){const b=el('button',i,'die');b.onclick=()=>advance({roll:i});b.setAttribute('aria-label','Rolled '+i);grid.append(b)}area.append(grid);const b=el('button','I don’t have dice. Roll for me','secondary roll-for-me');b.onclick=()=>advance({auto:true});area.append(b)}else if(a.type==='end'){area.append(el('p',a.outcome,'end-title'));if(game.adventureId===LIVING_ID&&a.rest){const b=el('button',a.rest.label,'secondary');b.onclick=()=>advance({id:'rest'});area.append(b)}if(a.quiet&&a.nextWorldAt){const countdown=el('p','','action-title');const update=()=>{if(!countdown.isConnected)return;const secs=Math.max(0,Math.ceil((Date.parse(a.nextWorldAt)-Date.now())/1000));countdown.textContent=secs?'Next world change in '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'):'The world may have changed. Check again.';if(secs)setTimeout(update,1000)};area.append(countdown);update()}if(game.adventureId===LIVING_ID&&a.canReturn){const r=el('button',game.character.hp===0?'Recover and return to Mara':a.quiet?'Check for new adventures':'Return to Mara','primary');r.onclick=()=>advance({id:'return'});area.append(r)}const b=el('button',game.adventureId===LIVING_ID?'Return home':'Start another adventure','secondary');b.onclick=()=>{stopAudio();show('home')};area.append(b)}}
async function gameRequest(body,prefetch=false){
  const selectedVoice=voice;
  const r=await fetch(API+'/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,stream:!prefetch,prefetch})});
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
    if(e.type==='turn')scene=e.scene;
    if(e.type==='narration'&&!prefetch&&selectedVoice!=='off'&&selectedVoice!=='browser'&&!demo){
      const narration=[];narration[e.index]=e.text;
      getAudio({turn:e.turn,narration},e.index,selectedVoice,false,e.ticket).catch(()=>{});
    }
  };
  while(true){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let i;while((i=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);handle(line)}}
  buffer+=decoder.decode();if(buffer.trim())handle(buffer);
  if(!scene)throw Error('The narrator did not finish the turn. Please retry.');return scene;
}
function prepareNext(scene){
  if(!fastTurns||demo||scene?.adventureId===LIVING_ID||!scene?.token||scene.action.type==='end'){warmState=null;return}
  if(warmState?.token===scene.token)return;
  const cache={token:scene.token,choices:new Map(),rolls:[]};warmState=cache;
  if(scene.action.type==='choice'){
    for(const option of scene.action.options){
      const promise=gameRequest({token:scene.token,input:{id:option.id}},true).then(next=>{
        // Warm only the first spoken paragraph, and only while this decision is still relevant.
        if(warmState===cache&&voice!=='off'&&voice!=='browser'&&next.narration?.length)getAudio(next,0,voice).catch(()=>{});
        return next
      }).catch(()=>null);
      cache.choices.set(option.id,promise);
    }
  }else if(scene.action.type==='roll'){
    cache.rolls=['success','failure'].map(outcome=>gameRequest({token:scene.token,prepareRoll:outcome},true).then(x=>x.prepared||null).catch(()=>null));
  }
}
async function obtainTurn(body,first){
  const pre=fastTurns&&!first&&warmState?.token===body.token?warmState:null;
  if(pre&&body.input?.id&&pre.choices.has(body.input.id)){
    const next=await pre.choices.get(body.input.id);
    if(next?.token){return next}
    pre.choices.delete(body.input.id);
  }
  if(pre&&pre.rolls.length>0&&(body.input?.auto===true||Number.isInteger(body.input?.roll))){
    const prepared=(await Promise.all(pre.rolls)).filter(Boolean);
    if(prepared.length)return gameRequest({...body,preparedRoll:prepared});
  }
  return gameRequest(body);
}
function record(scene){if(!(scene.action?.quiet&&game?.action?.quiet))journal.push({turn:scene.turn,narration:scene.narration,location:scene.location,objective:scene.objective,title:scene.title});game=scene;persist()}
async function dispatch(body,first=false){if(busy)return;busy=true;if(first)startMusic();lastRequest={body,first};stopAudio();$('actionArea').classList.add('hidden');$('errorBox').classList.add('hidden');$('thinking').classList.remove('hidden');$('beginBtn').disabled=true;$('narratorBtn').disabled=true;$('beginBtn').textContent=first?'Preparing your adventure…':'Begin adventure';try{const scene=demo?demoTurn(first?null:game,body.input||{},body.character):await obtainTurn(body,first);if(first&&body.adventureId&&scene.adventureId!==body.adventureId)throw Error('This adventure is not available yet. Please refresh and retry.');record(scene);renderGame(scene);lastRequest=null}catch(e){if(first){show('setup');$('setupError').textContent=e.message}else{$('thinking').classList.add('hidden');$('errorText').textContent=e.message;$('errorBox').classList.remove('hidden');renderAction()}}finally{busy=false;$('beginBtn').disabled=false;$('narratorBtn').disabled=false;$('beginBtn').textContent='Begin adventure →';$('thinking').classList.add('hidden')}}
function advance(input){if(busy||playing)return;dispatch({token:game.token,input})}
function setupAdventure(id,sample=false){if(busy)return;demo=sample;adventureId=id;$('setupAdventure').textContent=sample?'Sample quest':id===TROLL_ID?'A Troll in the Woods':id===LIVING_ID?'Briarwatch · Living world':'Into the Unknown';$('setupError').textContent=id===LIVING_ID&&livingSaved?.game?'Starting a new character will replace your saved Briarwatch journey.':'';show('setup')}
$('startBtn').onclick=()=>{if(!busy)show('adventures')};$('backAdventureHome').onclick=()=>show('home');
$('livingBtn').onclick=()=>setupAdventure(LIVING_ID);$('trollBtn').onclick=()=>setupAdventure(TROLL_ID);$('originalBtn').onclick=()=>setupAdventure(null);$('demoBtn').onclick=()=>setupAdventure(null,true);$('backHome').onclick=()=>{if(busy)return;stopAudio();show(demo?'home':'adventures')};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x===b));$('customFields').classList.toggle('hidden',mode!=='custom')};
for(const b of document.querySelectorAll('[data-gender]'))b.onclick=()=>{gender=b.dataset.gender;document.querySelectorAll('[data-gender]').forEach(x=>x.classList.toggle('selected',x===b))};
$('voiceChooser').onclick=()=>openNarrator();
$('narratorBtn').onclick=()=>openNarrator();
$('characterForm').onsubmit=e=>{e.preventDefault();if(busy)return;if(mode==='custom'&&!$('name').value.trim()){$('setupError').textContent='Give your character a name.';return}const existing=demo?sampleSaved:adventureId===TROLL_ID?trollSaved:adventureId===LIVING_ID?livingSaved:saved;if(existing?.game&&(adventureId===LIVING_ID||existing.game.action?.type!=='end')&&!confirm(demo?'Replace your saved sample quest? Your main adventure is safe.':adventureId===TROLL_ID?'Replace your saved A Troll in the Woods quest? Your other adventures are safe.':adventureId===LIVING_ID?'Replace your saved Briarwatch journey? Your other adventures are safe.':'Replace your saved adventure with a new one?'))return;game=null;journal=[];warmState=null;$('setupError').textContent='';dispatch({adventureId,...(adventureId===LIVING_ID&&existing?.game?.token?{replaceToken:existing.game.token}:{}),character:{mode,gender,name:$('name').value,className:$('className').value,backstory:$('backstory').value}},true)};
$('retryBtn').onclick=()=>{if(lastRequest)dispatch(lastRequest.body,lastRequest.first)};
$('replay').onclick=()=>{if(!busy&&activeScene)narrate(activeScene)};
$('skip').onclick=()=>{const scene=activeScene;chooseVoice('off');stopAudio();if(scene)finishNarration(scene)};
$('pause').onclick=()=>{if(!playing)return;speechPaused=!speechPaused;$('pause').textContent=speechPaused?'Resume':'Pause';if(currentAudio){if(speechPaused)currentAudio.pause();else currentAudio.play().catch(()=>{})}if('speechSynthesis'in window){if(speechPaused)speechSynthesis.pause();else speechSynthesis.resume()}};
function updateResume(){
  $('resumeBtn').classList.toggle('hidden',!saved?.game||saved.game.action.type==='end');
  $('resumeLivingBtn').classList.toggle('hidden',!livingSaved?.game);
  $('resumeTrollBtn').classList.toggle('hidden',!trollSaved?.game||trollSaved.game.action.type==='end');
  $('resumeSampleBtn').classList.toggle('hidden',!sampleSaved?.game||sampleSaved.game.action.type==='end');
}
function resumeAdventure(value){
  if(!value?.game||busy)return;
  stopAudio();warmState=null;game=value.game;journal=value.journal||[];demo=isSampleSave(value);adventureId=game.adventureId||null;
  chooseVoice(localStorage.getItem(VOICE_STORE)||value.voice||DEFAULT_VOICE);renderGame(game,false);
}
updateResume();
$('resumeBtn').onclick=()=>resumeAdventure(saved);
$('resumeSampleBtn').onclick=()=>resumeAdventure(sampleSaved);
$('resumeTrollBtn').onclick=()=>resumeAdventure(trollSaved);$('resumeLivingBtn').onclick=()=>resumeAdventure(livingSaved);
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
          const sample='You step into the tavern, and the whole place smells of fresh bread. A man in the corner waves you over. Well, look who finally made it! Come on, I have something to show you.';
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
  if(demo)body.append(el('p','The sample uses your selected narrator. Its story and progress are separate from your main adventure.','voice-intro'));
}
$('closePanel').onclick=()=>$('panel').close();$('panel').addEventListener('click',e=>{if(e.target===$('panel'))$('panel').close()});
$('panel').addEventListener('close',()=>{stopPreview();const resume=dialogResume;dialogResume=null;if(resume&&!busy){if(resume.wasPlaying)narrate(resume.scene);else finishNarration(game,true)}});
$('statsBtn').onclick=()=>{if(!game)return;const c=game.character,p=panel(c.name);p.append(el('p',c.gender+' · '+c.className),el('p',c.backstory));const g=el('div',null,'stat-grid');for(const [k,v] of Object.entries((game.adventureId===LIVING_ID?{Health:c.hp+'/'+c.maxHp,Gold:c.gold,Level:c.level,XP:c.xp,Strength:c.attributes?.might??0,Wits:Math.max(c.attributes?.intellect??0,c.attributes?.agility??0),Presence:c.attributes?.presence??0}:{Health:c.hp+'/'+c.maxHp,Gold:c.gold,Potions:c.potions}))){const stat=el('div',null,'stat');stat.append(el('small',k),el('strong',v));g.append(stat)}p.append(g,el('h3','Inventory'));const ul=el('ul');for(const item of c.inventory)ul.append(el('li',item));p.append(ul)};
$('journalBtn').onclick=()=>{const p=panel('Adventure journal');for(const s of [...journal].reverse()){const item=el('div',null,'journal-entry');item.append(el('strong',s.location),el('p',s.narration.join(' ')));const b=el('button','▶ Replay this passage','text-btn');b.onclick=()=>{$('panel').close();stopAudio();activeScene=s;narrate(s)};item.append(b);p.append(item)}};
$('settingsBtn').onclick=()=>{const p=panel('Settings');const voiceButton=el('button','Change narrator · '+voiceName(voice),'secondary');voiceButton.onclick=()=>openNarrator();const readButton=el('button',voice==='off'?'Text only · On':'Switch to text only','secondary');readButton.onclick=()=>{chooseVoice('off');stopAudio();if(game)finishNarration(game);readButton.textContent='Text only · On'};p.append(voiceButton,readButton,el('p','Progress is saved on this device automatically.'));
  const perf=el('div',null,'fast-setting'),toggle=el('input');toggle.type='checkbox';toggle.checked=fastTurns;toggle.id='fastTurns';toggle.onchange=()=>{fastTurns=toggle.checked;try{localStorage.setItem('veronium-rpg-fast-turns',fastTurns?'on':'off')}catch{}if(fastTurns&&game)prepareNext(game);else warmState=null};const perfLabel=el('label','Fast turns');perfLabel.htmlFor='fastTurns';perf.append(toggle,perfLabel,el('p','Prepares possible choices while you listen so the next scene can load faster.'));p.append(perf);const b=el('button','Return to home','secondary');b.onclick=()=>{$('panel').close();stopAudio();persist();updateResume();show('home')};p.append(b)};
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||$('panel').open||$('game').classList.contains('hidden')||playing||busy||!game)return;if(game.action.type==='choice'&&['a','b','c','d'].includes(e.key.toLowerCase())&&game.action.options.some(o=>o.id===e.key.toLowerCase()))advance({id:e.key.toLowerCase()})});
window.addEventListener('pagehide',()=>{stopAudio();stopMusic()});
window.addEventListener('pageshow',()=>{if(!$('game').classList.contains('hidden'))startMusic()});
// A small explicitly labeled, fully playable offline sample, separate from generated AI adventures.
const demoOptions=(...labels)=>({type:'choice',options:labels.map((label,i)=>({id:'abcd'[i],label}))});
function demoTurn(prev,input,p){let c=prev?structuredClone(prev.character):{name:p?.mode==='custom'?p.name:(p?.gender==='Female'?'Mira':p?.gender==='Male'?'Rowan':'Ash'),gender:p?.gender||'Nonbinary',className:p?.mode==='custom'?p.className:'Artificer',backstory:p?.backstory||'An independent traveler looking for an honest reward.',hp:20,maxHp:20,gold:50,potions:2,inventory:['Steel sword','Rope','Lantern']};let location='Pinebrook',objective='Recover the missing guild chest',narration,action,node='intro',lastRoll=null;const roll=(die,reason)=>({type:'roll',die,reason});const win=outcome=>({type:'end',outcome});
if(!prev){narration=['You reach Pinebrook just as the local market opens. A merchant is waving at you from beside a broken cart.','“My chest fell into the old mine,” she says. “Bring it back unopened and I’ll pay you forty gold. The mine’s not far, but there’s trouble down there.”'];action=demoOptions('Take the job','Negotiate the reward','Keep walking')}
else{let id=input.id,old=prev.node;let r=input.auto?crypto.getRandomValues(new Uint32Array(1))[0]%prev.action.die+1:Number(input.roll);if(prev.action.type==='roll'){const target=prev.action.die===6?4:10;lastRoll={roll:r,die:prev.action.die,success:r>=target}}
if(old==='intro'){if(id==='b'){node='bargain';narration=['You ask for more gold. The merchant smiles. “If you can convince me, I’ll make it worth your time.”'];action=roll(20,'Negotiate the reward')}else if(id==='c'){node='end';narration=['You leave the merchant to her problem. A warm bakery catches your eye instead. You spend the morning enjoying the village.'];action=win('You chose your own path.')}else{node='mine';location='Old mine';narration=['You agree to the job. A short walk takes you to an old mine. There’s a sturdy ladder down into the darkness, and a narrow path around the cliff.','You can hear something moving below.'];action=demoOptions('Climb down the ladder','Take the cliff path','Go back to town')}}
else if(old==='bargain'){c.reward=lastRoll.success?65:40;node='mine';location='Old mine';narration=[lastRoll.success?'“Fine. Sixty-five gold,” she says. “You drive a hard bargain.”':'“Forty is all I can afford,” she says. You agree to the original price.','At the mine, you spot a ladder and a narrow cliff path. Something is moving in the dark below.'];action=demoOptions('Climb down the ladder','Take the cliff path','Go back to town')}
else if(old==='mine'){location='Old mine';if(id==='c'){node='end';narration=['You decide the risk isn’t worth it and return empty-handed. The merchant is disappointed, but you still have your health and your gold.'];action=win('Quest abandoned')}else if(id==='b'){node='cliff';narration=['You follow the cliff path. Halfway along, a section of loose rock gives way. You grab for a branch.'];action=roll(20,'Keep your footing')}else{node='ladder';narration=['You climb the ladder. Near the bottom, a rung suddenly snaps under your boot.'];action=roll(20,'Catch the ladder')}}
else if(old==='cliff'||old==='ladder'){location='Mine chamber';node='chamber';if(!lastRoll.success)c.hp-=4;narration=[lastRoll.success?'You catch yourself and reach the bottom safely.':'You fall the last few feet and land hard. Your arm hurts, but you can still move.','There’s a wooden chest in the middle of the chamber. A giant badger is sleeping next to it. It looks well fed, and very protective of its spot.'];action=demoOptions('Sneak past the badger','Distract it with food','Leave the chest')}
else if(old==='chamber'){location='Mine chamber';if(id==='c'){node='end';narration=['You leave the badger alone and climb out. The chest remains in the mine. Some days, living to try again is enough.'];action=win('Quest abandoned')}else{node='badger';c.tactic=id==='a'?'sneak':'distract';narration=[id==='a'?'You step carefully around the badger, trying not to wake it.':'You toss a piece of food toward the far side of the chamber. The badger lifts its head.'];action=roll(6,'Get past the badger')}}
else if(old==='badger'){if(lastRoll.success){node='return';c.inventory.push('Guild chest');location='Mine entrance';narration=['The badger moves away, just long enough for you to grab the chest. You hurry back to the entrance.','The chest rattles as you carry it. You remember promising not to open it.'];action=demoOptions('Return it unopened','Open the chest','Keep the chest')}else{node='end';c.hp-=6;narration=['The badger charges. You drop the chest and scramble back up the ladder. You escape, but it takes a painful bite out of your leg.','The merchant will have to find another way to recover it.'];action=win('Quest failed. You survived.')}}
else if(old==='return'){node='end';if(id==='a'){c.gold+=c.reward||40;c.inventory=c.inventory.filter(x=>x!=='Guild chest');narration=['The merchant can hardly believe her eyes. She counts out your reward and gives you a fresh loaf of bread.','“If you ever need work again, you know where to find me.” You leave Pinebrook a little richer, with a new friend.'];action=win('Job completed')}else if(id==='b'){c.gold+=15;c.inventory=c.inventory.filter(x=>x!=='Guild chest');narration=['Inside are fifteen gold coins and a bundle of personal letters. You take the money. When the merchant discovers the broken seal, she refuses to pay you.','Word spreads through the village. Your next job might be harder to find.'];action=win('You broke your promise.')}else{narration=['You carry the chest out of Pinebrook without returning it. The merchant never gets it back, and you never receive the reward.'];action=win('You kept the chest.')}}
else{narration=['Your journey has ended.'];action=win('Adventure complete')}}
return {token:'sample',node,turn:(prev?.turn||0)+1,title:'The Pinebrook Chest',location,objective,narration,character:c,action,lastRoll}}
