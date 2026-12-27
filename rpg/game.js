import {icon} from './icons.js?v=4';
import {big} from './words.js?v=2';
import {setSky} from './sky.js?v=2';
const API='https://veronium-rpg-api.vercel.app/api';
const $=id=>document.getElementById(id);
const views=['home','setup','game'];if(/[?&]story\b/.test(location.search))document.body.classList.add('story');
const VOICE_STORE='veronium-rpg-voice-v2',LIVING_ID='briarwatch-living',STORY=/[?&]story\b/.test(location.search),QUEST=+(location.search.match(/[?&]story=([2-6])\b/)?.[1]||1),LIVING_STORE=STORY?'veronium-rpg-story-v2'+(QUEST>1?'-q'+QUEST:''):'veronium-rpg-briarwatch-v1';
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
const DEFAULT_VOICE='off';
const QUICK_VOICES=new Set(['af_heart','am_michael']);
const preferred=localStorage.getItem(VOICE_STORE)||livingSaved?.voice;
const migrateVoice=v=>VOICES.some(x=>x.id===v)?v:DEFAULT_VOICE;
let game=null,journal=[],className='Warrior',voiceBroken=false,voice=migrateVoice(preferred||DEFAULT_VOICE),busy=false,lastRequest=null,playVersion=0,currentAudio=null,speechPaused=false,playing=false,activeScene=null,mediaCancel=null,previewStop=null,dialogResume=null;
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
  button.title=paused?'Play music':'Mute music';button.textContent='♫';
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
function show(id){for(const v of views)$(v).classList.toggle('hidden',v!==id);document.body.classList.toggle('playing',id==='game');if(id==='game')startMusic();else{stopMusic();setSky(null);document.body.dataset.heat=''}window.scrollTo(0,0)}
function persist(){
  if(!game)return;
  const value={game,journal,voice};
  livingSaved=value;
  try{localStorage.setItem(LIVING_STORE,JSON.stringify(value))}catch{}
  updateResume();
}
function voiceName(id){return VOICES.find(x=>x.id===id)?.name||'Hearth'}
function chooseVoice(v){voice=migrateVoice(v);voiceBroken=false;syncBack();if(game&&!$('game').classList.contains('hidden'))startMusic();try{localStorage.setItem(VOICE_STORE,voice)}catch{}$('setupVoiceName').textContent=voiceName(voice);$('narratorBtn').textContent='Voice: '+voiceName(voice)}
chooseVoice(voice);
// Without a voice you can go one page back. With a voice you can hear it again.
function syncBack(){const b=$('replay'),text=voice==='off'||voiceBroken;if(text){b.className='ghost back-page';b.removeAttribute('aria-label');b.removeAttribute('title');b.textContent='‹ Back';b.classList.toggle('hidden',!activeScene||pageAt<1||isVillage(activeScene)||isPeople(activeScene))}else{b.className='ghost';only(b,'arrow-counter-clockwise','Hear it again')}}
function stopAudio(){playVersion++;playing=false;speechPaused=false;if(mediaCancel){const cancel=mediaCancel;mediaCancel=null;cancel()}if(currentAudio){currentAudio.pause();currentAudio=null}if('speechSynthesis'in window)speechSynthesis.cancel();only($('pause'),'pause','Pause');$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.add('hidden');$('readVoice').classList.add('hidden');$('audioStatus').classList.add('hidden')}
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
const isVillage=s=>s.action?.type==='choice'&&!!s.action.village,isPeople=s=>s.action?.type==='choice'&&!!s.action.options?.some(o=>o.id.startsWith('v:'));
function showPage(scene,i){const flat=isVillage(scene)||isPeople(scene);pageAt=Math.max(0,Math.min(flat?99:i,scene.narration.length-1));const text=flat?scene.narration.join('\n').replace('Who do you want to talk to?','').trim():scene.narration[pageAt]||'',box=$('storyText');box.replaceChildren(...text.split('\n').filter(Boolean).map(t=>el('p',t)));if(scene.note&&pageAt===scene.narration.length-1||scene.note&&!text)box.append(el('p',scene.note,'note'));syncBack()}
function readPages(scene,from=0){
  hideLoading();playing=false;for(const id of ['pause','skip','retryVoice','readVoice','voiceNotice'])$(id).classList.add('hidden');
  activeScene=scene;showPage(scene,from);
  if(pageAt>=scene.narration.length-1){finishNarration(scene);return}
  const area=$('actionArea'),b=el('button',big('page'),'secondary next-page');b.onclick=()=>readPages(scene,pageAt+1);
  area.replaceChildren(b);area.classList.remove('hidden');b.focus({preventScroll:true});
}
function finishNarration(scene,full=true){hideLoading();if(full)showPage(scene,scene.narration.length-1);playing=false;$('pause').classList.add('hidden');$('skip').classList.add('hidden');$('retryVoice').classList.add('hidden');$('readVoice').classList.add('hidden');$('voiceNotice').classList.add('hidden');if(scene===game)renderAction();else {activeScene=game;showPage(game,game.narration.length-1);renderAction()}}
// A new page just appeared under your finger. That tap was meant for the page before.
let freshAt=0;new MutationObserver(()=>{freshAt=performance.now()}).observe($('actionArea'),{childList:true});
for(const type of ['click','pointerdown'])$('actionArea').addEventListener(type,e=>{if(e.isTrusted&&performance.now()-freshAt<320){e.stopPropagation();e.preventDefault()}},true);
// Combat, like a Pokemon battle: two health bars, one short line at a time, and then your attacks.
let fightRun=0;
function setHealth(hp,max){stat('health','full-heart',hp+'/'+max,'Health');$('health').classList.toggle('critical',hp<=3)}
function fightBars(foe,hp,max){
 const box=el('div',null,'bars'),make=()=>{const r=el('div',null,'bar-row'),n=el('strong'),t=el('div',null,'bar'),f=el('span');t.append(f);const c=el('small'),top=el('div',null,'bar-top');top.append(n,c);r.append(top,t);box.append(r);return {n,f,c}},a=make(),b=make();a.f.className='foe';b.n.textContent='You';
 const set=(w,v,m)=>{const p=Math.max(0,Math.min(1,v/m));w.f.style.width=p*100+'%';w.f.classList.toggle('t2',p<=.55&&p>.25);w.f.classList.toggle('t1',p<=.25)};
 box.update=(foe,hp)=>{a.n.textContent=foe.name;a.c.textContent=foe.of||'';a.f.classList.toggle('boss',!!foe.boss);set(a,foe.hp,foe.max);set(b,hp,max);setHealth(hp,max)};box.update(foe,hp);return box;
}
async function playBeats(scene,done){
 const run=++fightRun,story=$('storyText'),max=scene.character.maxHp,line=el('p','','fight-line'),turn=el('strong','','whose-turn');stopAudio();hideLoading();$('actionArea').replaceChildren();
 const before=story.querySelector('.bars'),first=scene.beats[0],bars=before||fightBars(first.foe,first.hp,max);story.replaceChildren(bars,turn,line);
 for(const b of scene.beats){if(turn.textContent!==(b.turn||'')){turn.textContent=b.turn||'';turn.classList.toggle('foe',!!b.turn&&b.turn!=='Your turn')}line.textContent=b.text;bars.update(b.foe,b.hp);
  if((b.shake||b.hit)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const g=b.shake?$('game'):bars.firstChild;g.classList.remove('shake');void g.offsetWidth;g.classList.add('shake')}
  await sleep(560+b.text.length*10);if(run!==fightRun)return}
 done();
}
function renderFight(a,area){
 const story=$('storyText');if(!story.querySelector('.bars'))story.prepend(fightBars(a.foe,game.character.hp,game.character.maxHp));
 if(game.beats?.length)story.querySelector('p').textContent='What do you do?';let turn=story.querySelector('.whose-turn');if(!turn){turn=el('strong','','whose-turn');story.querySelector('.bars').after(turn)}turn.textContent='Your turn';turn.classList.remove('foe');
 // He attacks, and you have to stop it. There is nothing to choose, so the light starts right away.
 if(a.defend){turn.textContent='His turn';turn.classList.add('foe');story.querySelector('p').textContent=a.defend;renderLight(a.moves[0].skill,area,hit=>advance({id:'m:'+a.moves[0].id,hit}));return}
 for(const m of a.moves){const b=el('button',m.label,'choice');b.onclick=()=>{if(busy||playing)return;if(!m.skill){advance({id:'m:'+m.id});return}
  // You have chosen, so now it is only about the right moment. The light starts right away.
  area.replaceChildren();story.querySelector('p').textContent=m.skill.lesson||m.label+'!';renderLight(m.skill,area,hit=>advance({id:'m:'+m.id,hit}))};area.append(b)}
 const extra=el('div',null,'choice-extra');if(a.potion){extra.append(small(a.potion.label,()=>advance({id:'m:potion'})))}
 if(a.flee){extra.append(small(a.flee,()=>advance({id:'flee'})))}if(extra.childNodes.length)area.append(extra);
}
// If the voice does not work, you read. The story never stops for it.
function narrationError(scene,e){voiceBroken=true;hideLoading();playing=false;stopAudio();readPages(scene,Math.min(pageAt,scene.narration.length-1));$('voiceNotice').textContent='The voice is not working right now, so here is the text.';$('voiceNotice').classList.remove('hidden')}
async function narrate(scene){
  stopAudio();const v=playVersion;activeScene=scene;$('actionArea').classList.add('hidden');$('voiceNotice').classList.add('hidden');
  pageAt=0;if(voice==='off'||voiceBroken){readPages(scene,0);return}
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
function renderGame(scene,play=true){show('game');document.body.classList.remove('gate');$('game').classList.toggle('long-page',!!scene.story&&(scene.narration[0]||'').split('\n').length>3);setSky(scene);document.body.dataset.heat='';$('game').classList.toggle('fighting',scene.action.type==='fight'||!!scene.beats?.length);document.body.classList.toggle('fallen',scene.action.type==='end'&&scene.action.status==='failed');const V=isVillage(scene),who=isPeople(scene);$('game').classList.toggle('in-village',V||who);$('villageTitle').classList.toggle('hidden',!V&&!who);$('villageTitle').textContent=V?scene.location:'Who do you want to talk to?';$('villageTitle').classList.toggle('ask',who);$('location').classList.toggle('hidden',who);$('location').replaceChildren(...(V?[]:[el('strong',scene.location)]),scene.time+({rain:', rain',storm:', storm',fog:', fog'}[scene.weather]||'')+'.');$('potions').classList.toggle('hidden',scene.character.slots===undefined);stat('potions','full-flask',(scene.character.potions||0)+'/'+scene.character.slots,'Potions');const U=scene.undead,D=$('undead'),inside=/Briarwatch|village|training yard|smithy|shop|healing house/i.test(scene.location);D.classList.toggle('hidden',!U||!inside||!U.n&&!!scene.objective||scene.action.type==='fight');if(U){D.textContent=U.n?'Undead near the village: '+U.n:'No undead near the village';D.dataset.level=U.level}$('quest').textContent=scene.objective;const goals=$('questGoals');const line=scene.line??(scene.objective?'Your quest: '+scene.objective:'');goals.replaceChildren(...(line?[el('div',line)]:[]));const won=!!scene.victory;goals.classList.toggle('hidden',won||!line);$('quest').classList.add('hidden');stat('gold','full-coins',String(scene.character.gold||0),'Gold');setHealth(scene.character.hp,scene.character.maxHp);document.title=scene.title+' — Veronium';$('thinking').classList.add('hidden');$('errorBox').classList.add('hidden');$('replay').disabled=false;activeScene=scene;readyRoll(scene);if(scene.action.type==='fight')$('replay').classList.add('hidden');if(scene.beats?.length){if(!play){setHealth(scene.character.hp,scene.character.maxHp);finishNarration(scene);return}playBeats(scene,()=>{if(scene.action.type==='fight'){$('actionArea').replaceChildren();renderAction();return}if(scene.action.status==='failed'){setTimeout(()=>{if(activeScene===scene)narrate(scene)},900);return}const b=el('button','Continue','primary');b.onclick=()=>{if(scene.story)$('game').classList.remove('fighting');narrate(scene)};$('actionArea').replaceChildren(b);$('actionArea').classList.remove('hidden')});return}fightRun++;if(play)narrate(scene);else finishNarration(scene)}
// Icons instead of words, wherever everybody understands them. The word is still there for screen readers.
function only(b,name,label){b.replaceChildren(icon(name));b.classList.add('icon-btn');b.setAttribute('aria-label',label);b.title=label;return b}
const stat=(id,name,value,word)=>{$(id).replaceChildren(icon(name),el('strong',value));$(id).setAttribute('aria-label',word+' '+value)};
const small=(label,run)=>{const b=el('button',label,'secondary');b.onclick=run;return b};
// The player rolls. The server decides where the die lands, and the story says what it meant.
const D20='<svg viewBox="0 0 100 100" aria-hidden="true"><path class="d-body" d="M50 4 91 27v46L50 96 9 73V27z"/><path class="d-line" d="M50 4 26 36h48zM26 36 9 27M74 36l17-9M26 36l24 40 24-40M26 36 9 73l41 3 41-3-17-37M50 76v20"/></svg>';
function dieFace(text,cls=''){const d=el('div',null,'die '+cls);d.innerHTML=D20;d.append(el('span',text,'die-number'));return d}
function renderDice(area){if(game.story)area.append(el('p',game.action.label,'dice-label'));const b=el('button',null,'roll-button');b.setAttribute('aria-label','Roll the dice');b.append(dieFace('20'));b.onclick=()=>advance({auto:true},true);area.append(b);b.focus({preventScroll:true})}
// If it is up to the player, there is no die. A light moves over five words, and the player stops it.
function renderLight(skill,area,after){
 const row=el('div',null,'light-row'),LIGHT={fail:'skull',good:'check-fat',perfect:'target'},words=(skill.words||['fail','good','perfect','good','fail']).map(w=>{const e=icon(LIGHT[w]);e.dataset.k=w;if(skill.lesson)e.append(el('small',{fail:'Miss',good:'Hit',perfect:'Perfect'}[w]));row.append(e);return e}),dot=el('i',null,'light-dot'),b=el('button',null,'primary light-stop'),say=el('p',null,'sr-only'),goal=skill.stake?el('p',skill.stake,'stake'):null;b.textContent='Start';if(!after&&skill.lesson)area.append(el('p',skill.lesson,'lesson'));if(goal)area.append(goal);if(skill.lesson)row.classList.add('named');row.setAttribute('aria-hidden','true');say.setAttribute('aria-live','polite');row.append(dot);area.append(row,b,say);
 let run=false,done=false,t0=0,last=0,pos=0;const wide=()=>row.clientWidth-12;
 const near=()=>{const x=pos*wide()+6;return words.map(e=>[e,Math.max(0,Math.abs(e.offsetLeft+e.offsetWidth/2-x)-e.offsetWidth/2)]).sort((p,q)=>p[1]-q[1])[0][0]};
 const pace=after?skill.speed*(.9+Math.random()*.2):skill.speed,WORD={fail:'Missed',good:'Good',perfect:'Perfect!'};
 const calc=n=>{const x=(Math.max(0,n-t0)/1000*pace)%2;pos=x<1?x:2-x},draw=()=>{dot.style.transform='translateX('+pos*wide()+'px)';const n=near();words.forEach(e=>e.classList.toggle('lit',e===n))};
 const frame=n=>{if(!run||!row.isConnected)return;if(after&&!(skill.lesson&&game.story)&&(n-t0)/1000*pace>=6){press(true);return}calc(n);draw();requestAnimationFrame(frame)};
 const press=async late=>{const n=performance.now();if(done||n-last<150)return;last=n;
  if(!run){run=true;t0=n;$('replay').classList.add('hidden');b.textContent=skill.go||'Now!';requestAnimationFrame(frame);return}
  run=false;done=true;calc(n);draw();const e=near(),hit=late===true?'fail':e.dataset.k;words.forEach(x=>x.classList.remove('lit'));e.classList.add('stop');row.classList.add('stopped');say.textContent=hit;if(after){b.textContent=late===true?'Too slow!':WORD[hit];b.classList.add('done');await sleep(550);after(hit);return}b.style.visibility='hidden';await sleep(850);advance({auto:true,hit})};
 b.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();press()});b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();press()}});b.addEventListener('click',e=>{if(!e.detail&&!run&&!done&&performance.now()-last>150)press()});b.focus({preventScroll:true});if(after?!skill.lesson||game.story:game.story)press();
}
let tumble=0,prepared=null;
// While the player reads what they are about to do, the server throws the die and the story of it gets written.
function readyRoll(scene){
  if(scene.action?.type!=='roll'||scene.action.skill||prepared?.token===scene.token)return prepared;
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
// How far it is to the next level.
function levelBar(c){const box=el('div',null,'level-bar'),t=el('div',null,'bar'),f=el('span');f.style.width=Math.min(100,100*c.levelXp/c.levelNeed)+'%';t.append(f);const left=Math.max(0,c.levelNeed-c.levelXp);box.append(el('p','Level '+c.level),t,el('p',left+' experience until level '+(c.level+1)));return box}
function victoryCard(v){const c=el('section',null,'victory');c.append(el('p','Quest completed','victory-tag'),el('h3',v.title));
 const gains=el('div',null,'victory-gains');if(v.gold)gains.append(el('strong','+'+v.gold+' gold'));gains.append(el('strong','+'+v.xp+' experience'));c.append(gains);
 if(v.level)c.append(el('p','You reached level '+v.level,'victory-level'));if(game?.character?.levelNeed)c.append(levelBar(game.character));return c}
// One more? You always see what you have, what you can lose, and how close the trouble is.
function renderPack(a,area){
 const took=new Set(),grid=el('div',null,'pack'),go=el('button',null,'primary');
 const draw=()=>{const left=a.count-took.size;go.textContent=left?'Take '+['','one','two','three'][left]+(left<a.count?' more':' things'):'Close the box and go';go.disabled=left>0};
 for(const i of a.items){const b=el('button',i.name,'choice');b.setAttribute('aria-pressed','false');b.onclick=()=>{if(took.has(i.id))took.delete(i.id);else if(took.size<a.count)took.add(i.id);else return;b.classList.toggle('took',took.has(i.id));b.setAttribute('aria-pressed',String(took.has(i.id)));draw()};grid.append(b)}
 go.onclick=()=>advance({take:[...took]});draw();area.append(grid,go)}
function renderAction(){
 if(!game)return;const a=game.action,area=$('actionArea');area.replaceChildren();area.classList.remove('hidden');if(a.type==='gate')return renderGate(a,area);
 if(a.type==='choice'){
  if(a.village)renderVillage(a,area);
  else if(isPeople(game)){const grid=el('div',null,'places');area.append(grid);for(const o of a.options){const back=o.id==='decline',b=el('button',o.label,'choice'+(back?' way-out':''));b.onclick=()=>advance({id:o.id});(back?area:grid).append(b)}}
  else{for(const o of a.options){const go=['go','accept'].includes(o.id),b=el('button',o.id==='go'?big(o.label):o.label,go&&(a.options.length===1||o.id==='accept')||game.story&&a.options.length===1?'primary':'choice'+(['decline','leave','back','home'].concat(a.options.length>1?['go']:[]).includes(o.id)&&!/^Tell/.test(o.label)?' way-out':''));if(a.stake&&o.id==='one')b.classList.add('risk',['calm','calm','near','now','now'][a.stake.heat]||'calm');b.onclick=()=>advance({id:o.id});area.append(b)}}
 }else if(a.type==='pack')renderPack(a,area);
 else if(a.type==='fight')renderFight(a,area);
 else if(a.type==='roll')a.skill?renderLight(a.skill,area):renderDice(area);
 else if(a.type==='end'){
  if(game.victory)area.append(victoryCard(game.victory));else if(a.status!=='failed')area.append(el('p',a.outcome,'end-title'));
  if(a.canReturn){const r=el('button',game.story?a.returnLabel:big(a.status),a.status==='failed'?'secondary':'primary');if(game.story)r.classList.add('centered');r.onclick=()=>game.story&&!a.next&&QUEST===1?gate(0):advance({id:'return'});area.append(r)}}
 if(a.type!=='pack')renderServices(area)}
// The village: quests, places and people, always in the same spot.
function renderVillage(a,area){
 const by=id=>a.options.find(o=>o.id===id),quests=a.options.filter(o=>o.id.startsWith('q:')),t=game.town||{},grid=el('div',null,'places');
 const place=(name,label,run)=>{const b=el('button',null,'choice');if(name)b.append(icon(name));b.append(el('span',label));b.onclick=run;grid.append(b)};
 area.append(el('p',quests.length?'Quests you can take':'Quests','group'));
 for(const q of quests){const b=el('button',q.label,'choice');b.onclick=()=>advance({id:q.id});area.append(b)}
 if(!quests.length)area.append(el('p','Nobody needs your help right now. New problems come by themselves.','quiet'));
 const out=by('explore');if(out){area.append(el('p','Outside','group'));const b=el('button',out.label,quests.length?'choice':'primary');b.onclick=()=>advance({id:'explore'});area.append(b)}
 area.append(el('p','In the village','group'));
 if(t.smith)place('','Blacksmith',openSmith);place('','Shop',openShop);if(by('mara'))place('','Mara',()=>advance({id:'mara'}));if(by('train'))place('','Practice fighting',()=>advance({id:'train'}));
 place('',t.heal?'Healing house · '+t.heal.price+' gold':'Healing house',()=>{const say=!t.heal?'You are not hurt.':game.character.gold<t.heal.price?'You do not have enough gold for the healers.':'';if(say){hint.textContent=say;return}advance({heal:true})});
 const hint=el('p','','quiet');hint.setAttribute('aria-live','polite');area.append(grid,hint)}
// What you carry can be used at any time.
function renderServices(area){
 const l=game?.town?.consumables||[];if(!l.length)return;const row=el('div',null,'carry');
 for(const item of l){const b=el('button',null,'secondary');b.append(icon(item.id==='ration'?'full-bread':'full-flask'),el('span',String(item.owned)));b.className='secondary '+item.id;b.setAttribute('aria-label',{minor:'Drink a potion',greater:'Drink the wizard’s potion',ration:'Eat something'}[item.id]+', '+item.owned+' left');b.title=item.name;b.onclick=()=>advance({useItem:item.id});row.append(b)}
 area.append(row)}
// The blacksmith: better weapons and better armor, one step at a time.
function openSmith(){
 const p=panel('Blacksmith'),c=game.character,purse=el('p',null,'purse');purse.append(el('span',c.gold+' gold'));p.append(purse,el('p',game.town.smith.line,'smith-line'));
 for(const g of game.town.smith.items){const item=el('div',null,'shop-item'),info=el('div',null,'shop-info');info.append(el('strong',g.name+(g.level?', level '+g.level:'')),el('small',g.level?g.does:'You do not have any yet. '+g.does));item.append(info);p.append(item);
  if(!g.price){item.append(el('small','It cannot get any better.','shop-note'));continue}
  if(g.cold||c.gold<g.price){item.append(el('small',g.cold?'Not possible right now.':g.price+' gold. You need '+(g.price-c.gold)+' more.','shop-note'));continue}
  const b=el('button',(g.level?'Make it better · ':'Buy · ')+g.price+' gold','secondary');b.onclick=()=>{$('panel').close();advance({forge:g.id})};item.append(b)}
}
function openShop(){
 const p=panel('Village shop'),c=game.character,purse=el('p',null,'purse');purse.append(el('span',c.gold+' gold'),el('span','Potions '+(c.potions||0)+'/'+c.slots));p.append(purse);
 for(const g of game.town.shop||[]){const item=el('div',null,'shop-item'),info=el('div',null,'shop-info');info.append(el('strong',g.name),el('small',g.description));item.append(info);
  const buy=el('button',null,'secondary'),gear=g.kind==='gear',max=gear?1:(g.prices||[]).filter(v=>v<=c.gold).length;let n=1;
  const none=!g.stock||g.full;const draw=()=>{if(gear&&g.owned){buy.textContent='Owned';buy.disabled=true;return}const cost=gear?g.price:(g.prices?.[n-1]??g.price);buy.textContent='Buy · '+cost+' gold';buy.setAttribute('aria-label','Buy '+(gear?'':n+' ')+g.name+' for '+cost+' gold');buy.disabled=!g.stock||g.full||c.gold<cost};
  if(!gear&&none){item.append(el('small',g.full?'You cannot carry any more potions.':'Sold out.','shop-note'));p.append(item);continue}
  if(!(gear&&g.owned)&&c.gold<g.price){item.append(el('small',(g.price)+' gold. You need '+(g.price-c.gold)+' more.','shop-note'));p.append(item);continue}
  if(!gear){const box=el('div',null,'stepper'),less=only(el('button'),'minus','Less'),count=el('strong','1'),plus=only(el('button'),'plus','More');count.setAttribute('aria-live','polite');const step=d=>{n=Math.max(1,Math.min(Math.max(1,max),n+d));count.textContent=n;less.disabled=n<=1;plus.disabled=n>=max;draw()};less.onclick=()=>step(-1);plus.onclick=()=>step(1);box.append(less,count,plus);item.append(box);step(0)}else draw();
  buy.onclick=()=>{$('panel').close();advance({shop:g.id,qty:n})};item.append(buy);p.append(item);}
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
// The button you pressed stays lit until the next page is there. Only if that takes long, we say so.
let pressed=null;$('actionArea').addEventListener('click',e=>{pressed=e.target.closest('button');setTimeout(()=>{pressed=null})},true);
async function dispatch(body,first=false,rolling=false){if(busy)return;busy=true;const area=$('actionArea'),lit=(!first||STORY)&&!rolling&&pressed?.isConnected&&!$('panel').open?pressed:null;pressed=null;let slow=0;const loading=()=>{area.classList.add('hidden');$('thinking').classList.remove('hidden')};if(first)startMusic();lastRequest={body,first,rolling};stopAudio();$('replay').classList.add('hidden');$('errorBox').classList.add('hidden');if(lit){lit.classList.add('chosen');area.classList.add('waiting');slow=setTimeout(loading,1500)}else loading();if(rolling)startTumble();$('beginBtn').disabled=true;$('narratorBtn').disabled=true;$('beginBtn').textContent=first?'Preparing your adventure…':'Start playing';try{const scene=await(rolling?rollRequest(body):gameRequest(body));if(first&&body.adventureId&&scene.adventureId!==body.adventureId)throw Error('This adventure is not available yet. Please refresh and retry.');record(scene);prepared=null;renderGame(scene);lastRequest=null}catch(e){clearInterval(tumble);if(/fetch|network|load failed|connection/i.test(e.message))e={message:first?'No connection. Please try again.':'No connection. Nothing is lost.'};if(first&&STORY)gate(1,e.message);else if(first){show('setup');$('setupError').textContent=e.message}else{$('thinking').classList.add('hidden');$('errorText').textContent=e.message;$('errorBox').classList.remove('hidden');renderAction()}}finally{clearTimeout(slow);area.classList.remove('waiting');busy=false;$('beginBtn').disabled=false;$('narratorBtn').disabled=false;$('beginBtn').textContent='Start playing';$('thinking').classList.add('hidden')}}
function advance(input,rolling=false){if(busy||playing)return;dispatch({token:game.token,input},false,rolling)}
// The story starts at the gates, before there is a character. You say who you are, and that is how you choose your name and your class.
let myName='';
function gate(step,error=''){game={story:true,title:'Briarwatch',location:'Briarwatch',time:'Night',weather:'clear',line:'',narration:[step?'“Who are you?” she asks.':'You arrive at the gates of Briarwatch.\nA woman is waiting there, but not for you.'],character:{hp:1,maxHp:1,gold:0},action:{type:'gate',step,error}};renderGame(game,false);document.body.classList.add('gate')}
function renderGate(a,area){
 const next=el('button','Next','primary');
 if(!a.step){next.onclick=()=>gate(1);area.append(next);return}
 const line=el('p'),name=el('input'),cls=el('span',className,'my-class'),grid=el('div',null,'places'),err=el('p',a.error,'error');
 name.value=myName;name.maxLength=16;name.placeholder='name';name.autocomplete='off';name.setAttribute('aria-label','Your name');err.setAttribute('role','alert');cls.setAttribute('aria-live','polite');name.oninput=()=>{myName=name.value;err.textContent=''};
 line.append('“I am ',name,' the ',cls,'.”');$('storyText').append(line);
 for(const c of Object.keys(CLASS_INFO)){const b=el('button',c,'choice my-pick');b.setAttribute('aria-pressed',String(c===className));b.onclick=()=>{className=c;cls.textContent=c;for(const x of grid.children)x.setAttribute('aria-pressed',String(x===b))};grid.append(b)}
 const go=()=>{if(busy)return;if(!myName.trim()){err.textContent='What is your name?';name.focus();return}const replaceToken=livingSaved?.game?.token;journal=[];dispatch({adventureId:LIVING_ID,...(replaceToken?{replaceToken}:{}),character:{mode:'custom',name:myName.trim(),className,story:QUEST>1?QUEST:true}},true)};
 next.className='primary';next.onclick=go;name.onkeydown=e=>{if(e.key==='Enter')name.blur()};area.append(grid,err,next)}
function setupAdventure(){if(busy)return;if(STORY){if(!livingSaved?.game||livingSaved.game.action?.type==='end'||confirm('Start again from the beginning?'))gate(QUEST>1?1:0);return}$('setupError').textContent=livingSaved?.game?'Starting a new character will replace your saved Briarwatch journey.':'';show('setup')}
$('startBtn').textContent='Start a new adventure';$('resumeLivingBtn').textContent='Continue your adventure';$('beginBtn').textContent='Start playing';only($('backHome'),'arrow-left','Back');only($('menuBtn'),'backpack','Your bag and the menu');
$('startBtn').onclick=setupAdventure;$('backHome').onclick=()=>{if(busy)return;stopAudio();show('home')};
const CLASS_INFO={Warrior:'The best fighter. Gets hurt less than everybody else. Not much of a thinker.',Ranger:'Clever and strong, but not a big talker. Orcs always lose you in the woods.',Artificer:'A clever builder. When a plan fails, you can fix it and try again, once in every quest.',Mage:'The smartest of all, but weak in a fight. Once in every quest, you can cast a spell that always works.',Rogue:'Clever and charming. When something goes wrong, nobody can catch you.',Merchant:'The best talker, but no fighter. You earn more gold, and once in every quest you can pay somebody to help you.'};
for(const b of document.querySelectorAll('[data-class]'))b.onclick=()=>{className=b.dataset.class;document.querySelectorAll('[data-class]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))};
$('voiceChooser').onclick=()=>openNarrator();
$('narratorBtn').onclick=()=>openNarrator();
$('characterForm').onsubmit=e=>{e.preventDefault();if(busy)return;if(livingSaved?.game&&!confirm('Replace your saved Briarwatch journey with a new character?'))return;const replaceToken=livingSaved?.game?.token;game=null;journal=[];$('setupError').textContent='';dispatch({adventureId:LIVING_ID,...(replaceToken?{replaceToken}:{}),character:{mode:'custom',name:$('name').value,className,...(STORY?{story:true}:{})}},true)};

$('retryBtn').onclick=()=>{if(lastRequest)dispatch(lastRequest.body,lastRequest.first,lastRequest.rolling)};
$('replay').onclick=()=>{if(!busy&&activeScene){if(voice==='off'||voiceBroken){readPages(activeScene,Math.max(0,pageAt-1));return}if(activeScene===game&&game.beats?.length&&game.action.type==='fight')renderGame(game);else narrate(activeScene)}};
$('skip').onclick=()=>{const scene=activeScene;chooseVoice('off');stopAudio();if(scene)readPages(scene,pageAt)};
$('pause').onclick=()=>{if(!playing)return;speechPaused=!speechPaused;only($('pause'),speechPaused?'play':'pause',speechPaused?'Resume':'Pause');if(currentAudio){if(speechPaused)currentAudio.pause();else currentAudio.play().catch(()=>{})}if('speechSynthesis'in window){if(speechPaused)speechSynthesis.pause();else speechSynthesis.resume()}};
function updateResume(){const saved=!!livingSaved?.game;const resume=$('resumeLivingBtn'),start=$('startBtn');resume.classList.toggle('hidden',!saved);resume.classList.toggle('primary',saved);resume.classList.toggle('secondary',!saved);start.classList.toggle('primary',!saved);start.classList.toggle('secondary',saved);if(saved)start.before(resume)}
function resumeAdventure(value){
  if(!value?.game||busy)return;
  stopAudio();game=value.game;journal=value.journal||[];
  chooseVoice(localStorage.getItem(VOICE_STORE)||value.voice||DEFAULT_VOICE);renderGame(game,false);
}
updateResume();
$('resumeLivingBtn').onclick=()=>resumeAdventure(livingSaved);
function panel(title){$('panelTitle').textContent=title;$('panelBody').replaceChildren();$('panelBody').className='';if(!$('panel').open)$('panel').showModal();return $('panelBody')}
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
  const resetButton=()=>{if(activeButton){activeButton.textContent='Listen';activeButton=null}};
  for(const item of VOICES){
    const card=el('div',null,'voice-card'+(item.id===voice?' selected':''));
    const info=el('div');info.append(el('strong',item.name),el('small',item.description));card.append(info);
    const listen=el('button','Listen','preview-button');listen.type='button';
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
$('statsBtn').onclick=()=>{if(!game)return;const c=game.character,p=panel(c.name);p.append(el('p',c.gender+' · '+c.className),el('p',CLASS_INFO[c.className]||''),el('p',c.backstory));const g=el('div',null,'stat-grid');if(c.levelNeed)p.append(levelBar(c));for(const [k,v] of Object.entries(({Health:c.hp+'/'+c.maxHp,Gold:c.gold,Level:c.level}))){const stat=el('div',null,'stat');stat.append(el('small',k),el('strong',v));g.append(stat)}p.append(g,el('h3','Inventory'));const ul=el('ul');for(const item of c.inventory)ul.append(el('li',item));p.append(ul);if(c.trophies?.length){p.append(el('h3','Trophies'));for(const t of c.trophies){const d=el('div',null,'trophy');d.append(el('strong',t.name),el('p',t.text));p.append(d)}}if(c.companions?.length){p.append(el('h3','Companions'));for(const name of c.companions)p.append(el('p',name));}};
$('journalBtn').onclick=()=>{const p=panel('Journal'),c=game?.character||{},list=(title,items,none)=>{p.append(el('p',title,'group'));if(!items.length){p.append(el('p',none,'quiet'));return}const ul=el('ul',null,'bag');for(const [a,b] of items){const li=el('li',a);if(b)li.append(el('small',b));ul.append(li)}p.append(ul)};
 p.className='journal-list';list('Quests you finished',[...(c.deeds||[])].reverse().map(d=>[d.title,d.goal]),'None yet.');list('People you know',(c.people||[]).map(n=>[n]),'Nobody yet.');list('Trophies',(c.trophies||[]).map(t=>[t.name,t.text]),'None yet.');
 const old=el('details'),sum=el('summary','Read the last pages again');old.append(sum);for(const s of journal.slice(-12).reverse()){const t=(s.narration||[]).join(' ').trim();if(t){const d=el('div',null,'journal-entry');d.append(el('strong',s.location),el('p',t));old.append(d)}}p.append(old)};
// Everything you do not need while you are reading lives in one menu.
$('menuBtn').onclick=()=>{
  if(!game)return;const p=panel('Your bag'),c=game.character;p.className='menu-list';
  // First your things, and then the settings.
  p.append(el('p',c.name+' · '+c.className,'who'));if(c.levelNeed)p.append(levelBar(c));p.append(el('p','What you carry','group'));const ul=el('ul',null,'bag');for(const i of c.inventory)ul.append(el('li',i));p.append(ul);
  if(c.trophies?.length){p.append(el('p','Trophies','group'));const tl=el('ul',null,'bag');for(const t of c.trophies){const li=el('li',t.name);li.append(el('small',t.text));tl.append(li)}p.append(tl)}
  p.append(el('p','Menu','group'));const item=(label,run)=>{const b=el('button',label,'secondary');b.onclick=()=>run(b);p.append(b);return b};
  item('Journal',()=>$('journalBtn').click());item('Voice: '+voiceName(voice),()=>openNarrator());
  const quiet=()=>musicMuted||musicVolume===0||music.paused,label=()=>'Music: '+(quiet()?'off':'on');
  item(label(),b=>{$('musicToggle').click();setTimeout(()=>{b.textContent=label()},120)});
  const row=el('div',null,'volume-row'),slider=el('input'),shown=el('strong',musicVolume+'%');slider.type='range';slider.min=0;slider.max=100;slider.value=musicVolume;slider.setAttribute('aria-label','Music volume');slider.oninput=()=>{const m=$('musicVolume');m.value=slider.value;m.dispatchEvent(new Event('input'));shown.textContent=slider.value+'%'};row.append(el('label','Music volume'),shown,slider);p.append(row);
  item('Back to the start screen',()=>{$('panel').close();stopAudio();persist();updateResume();show('home')});
};
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||$('panel').open||$('game').classList.contains('hidden')||playing||busy||!game)return;if(game.action.type==='choice'&&['a','b','c','d'].includes(e.key.toLowerCase())&&game.action.options.some(o=>o.id===e.key.toLowerCase()))advance({id:e.key.toLowerCase()})});
window.addEventListener('pagehide',()=>{stopAudio();stopMusic()});
window.addEventListener('pageshow',()=>{if(!$('game').classList.contains('hidden'))startMusic()});
