// The background: the real time of day, the real weather and the place where you are. Never anything else.
// Where nothing special is known (the start, the setup, inside a house) it stays the green of style.css.
const NIGHTFALL={Morning:'linear-gradient(#36546c,#6b5a66 55%,#e09a63)',Afternoon:'linear-gradient(#28607c,#2f7f8e 60%,#5fb6a8)',Evening:'linear-gradient(#251d40,#5e2c44 55%,#e0702c)',Night:'linear-gradient(#060918,#0c1630 60%,#1d3f66)'};
const WEATHER={rain:'linear-gradient(#1a2830c4,#121c22b0)',storm:'linear-gradient(#0a1017e6,#101a22cc)',fog:'linear-gradient(#7f918c55,#8fa39c66)'};
const OUTSIDE={forest:'radial-gradient(90% 45% at 50% 100%,#1f7a5acc,#0000),linear-gradient(#04181ae0,#07302ad9)',camp:'radial-gradient(120% 42% at 50% 104%,#b5301acc,#5a141099 45%,#0000 80%),linear-gradient(#0a0607b0,#0a060780)',mountain:'linear-gradient(#5d7a90aa,#8ba6b566 60%,#c7d8df88)'};
const UNDER={mine:'linear-gradient(#070605 0%,#07060500 78%),radial-gradient(130% 46% at 50% 112%,#d58a35 0%,#7d4718 30%,#2c190b 62%,#070605 100%)',dungeon:'linear-gradient(#050708 0%,#05070800 80%),radial-gradient(70% 44% at -6% 104%,#c0652a 0%,#5a2a14 40%,#0000 100%),radial-gradient(70% 44% at 106% 104%,#c0652a 0%,#5a2a14 40%,#0000 100%),linear-gradient(#050708,#10181b)'};
// Everything has to stay easy to read, also at noon and in the snow.
const DARK='linear-gradient(#0b0f0cf2 0%,#0b0f0cd9 42%,#0b0f0ca6 74%,#0b0f0c40 100%)';
export function spot(place=''){return /dungeon/i.test(place)?'dungeon':/\bmine\b/i.test(place)?'mine':/forest|woods/i.test(place)?'forest':/orc camp/i.test(place)?'camp':/^the mountains?$/i.test(place)?'mountain':/smithy|blacksmith|shop|tavern|healing house|wizard|hall/i.test(place)?'house':'open'}
const calm=matchMedia('(prefers-reduced-motion: reduce)'),box=document.createElement('div');box.id='sky';box.setAttribute('aria-hidden','true');box.innerHTML='<div></div><div></div><canvas></canvas>';document.body.prepend(box);
const [under,over,cv]=box.children,cx=cv.getContext('2d');let now='',dots=[],run=0,storm=false,flash=0,next=200,S=1;
export function setSky(scene){
 const at=scene?spot(scene.location):'house',t=scene?.time,w=scene?.weather,key=at==='house'?at:UNDER[at]?at:[at,t,w].join();if(key===now)return;const first=!now;now=key;
 const bg=at==='house'||!UNDER[at]&&!NIGHTFALL[t]?'':UNDER[at]||[DARK,OUTSIDE[at],WEATHER[w],NIGHTFALL[t]].filter(Boolean).join(',');
 under.style.background=over.style.background;under.style.opacity=over.style.background?1:0;over.style.transition='none';over.style.opacity=first?1:0;over.style.background=bg;void over.offsetWidth;over.style.transition='';over.style.opacity=1;
 // Back to the green: the old sky fades out instead of being covered.
 if(!bg)under.style.opacity=0;
 over.className=UNDER[at]?'fire':'';seed(at,t,w);
}
function seed(at,t,w){
 S=Math.min(2,devicePixelRatio||1);const W=cv.width=innerWidth*S,H=cv.height=innerHeight*S,R=Math.random,wide=Math.min(2.4,innerWidth/390),add=(n,k,f)=>{for(let i=0;i<n*wide;i++)dots.push({k,x:R()*W,y:R()*H,...f()})};dots=[];flash=0;const out=at!=='house'&&!UNDER[at],snow=at==='mountain'&&w!=='rain'&&w!=='storm';storm=out&&w==='storm';
 if(UNDER[at])add(26,'dust',()=>({y:H*.45+R()*H*.55,r:.5+R()*.9,a:R()*6,s:.08+R()*.17}));
 if(out){
  if(t==='Night'&&w==='clear')add(90,'star',()=>({y:R()*H*.62,r:R()*1.1+.4,a:R()*6}));
  if(w==='rain'&&!snow)add(90,'rain',()=>({s:11+R()*5,l:17+R()*13,w:.075}));if(storm&&!snow)add(180,'rain',()=>({s:17+R()*8,l:25+R()*20,w:.175}));
  if(w==='fog')add(7,'fog',()=>({r:130+R()*120,s:.25+R()*.35}));
  if(at==='forest')add(26,'mote',()=>({r:1+R()*1.5,a:R()*6,s:.15+R()*.25}));if(at==='camp')add(34,'ember',()=>({r:.75+R()*1.25,s:.5+R()*1.1,a:R()*6}));if(snow)add(100,'snow',()=>({r:.75+R()*1.5,s:.8+R()*1.3,a:R()*6}))}
 const id=++run;let last=0;if(!dots.length&&!storm){cx.clearRect(0,0,W,H);return}
 const frame=n=>{if(id!==run)return;const d=last?Math.min(3,(n-last)/16.7):1;last=n;draw(n/16.7,d,W,H);if(!calm.matches)requestAnimationFrame(frame)};requestAnimationFrame(frame);
}
const COLOR={dust:'255,205,140',mote:'150,255,200',ember:'255,140,70',snow:'235,245,250'};
function draw(n,d,W,H){
 cx.clearRect(0,0,W,H);const dotAt=(x,y,r)=>{cx.beginPath();cx.arc(x,y,r*S,0,7);cx.fill()};
 cx.strokeStyle='rgba(190,215,225,.26)';cx.lineWidth=S;cx.beginPath();for(const p of dots)if(p.k==='rain'){cx.moveTo(p.x,p.y);cx.lineTo(p.x-p.w*p.l*S,p.y+p.l*S);p.y+=p.s*S*d;p.x-=p.w*p.s*S*d;if(p.y>H){p.y=-60*S;p.x=Math.random()*W*1.2}}cx.stroke();
 for(const p of dots){if(p.k==='rain')continue;
  if(p.k==='star'){cx.fillStyle='rgba(231,244,236,'+(.45+.35*Math.sin(n/50+p.a))+')';dotAt(p.x,p.y,p.r);continue}
  if(p.k==='fog'){const r=p.r*S,g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,'rgba(205,220,214,.15)');g.addColorStop(1,'rgba(205,220,214,0)');cx.fillStyle=g;cx.fillRect(p.x-r,p.y-r,r*2,r*2);p.x+=p.s*S*d;if(p.x-r>W)p.x=-r;continue}
  const snow=p.k==='snow';cx.fillStyle='rgba('+COLOR[p.k]+','+(snow?.55:.35+.35*Math.sin(n/26+p.a))+')';dotAt(p.x+Math.sin(n/40+p.a)*6*S,p.y,p.r);p.y+=(snow?p.s:-p.s)*S*d;if(snow)p.x-=.8*S*d;if(p.y<-8)p.y=H+8;if(p.y>H+8)p.y=-8;if(p.x<-8)p.x=W+8}
 // Lightning is soft and rare, so it never hurts your eyes.
 if(storm&&!calm.matches){next-=d;if(next<0){flash=1;next=420+Math.random()*600}if(flash>0){cx.fillStyle='rgba(200,222,240,'+flash*.3+')';cx.fillRect(0,0,W,H);flash-=.04*d}}
}
let wait=0;addEventListener('resize',()=>{clearTimeout(wait);wait=setTimeout(()=>{if(Math.abs(cv.width-innerWidth*S)<2&&innerHeight*S<=cv.height)return;const [at,t,w]=now.split(',');if(at)seed(at,t,w)},200)});
document.addEventListener('visibilitychange',()=>{next=400});
