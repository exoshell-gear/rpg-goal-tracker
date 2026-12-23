import {newPlayer,goals,start,actions,resolve,achieved} from './quest-engine.mjs?v=4';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b};
let live=null,lab=null,selected=null,error='';
const KEY='veronium.quest-lab.v1';
try{lab=JSON.parse(localStorage.getItem(KEY))||null}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(lab))}catch{}}
export function syncQuestLab(snapshot){live=snapshot;render()}
function reset(){if(!live)return;lab={state:structuredClone(live.state),initial:structuredClone(live.state),tick:live.tick,player:newPlayer(),quest:null};selected=null;error='';save();render()}
function run(f){try{f();error='';save()}catch(e){error=e.message}render()}
function render(){
 const root=$('questLab');if(!root)return;
 root.replaceChildren();
 const top=node('div',undefined,'panel-head');top.append(node('h2','Quest engine lab'),node('span','Isolated test','pill'));root.append(top,node('p','Play on a private copy of the live world. Your dice and actions change this copy, never the public world. No AI calls.'));
 if(!lab){root.append(button('Start testing from current world',reset));return}
 const {state:s,player:p,quest:q}=lab;
 const tools=node('div',undefined,'lab-tools');tools.append(node('small','Snapshot tick '+lab.tick+' · HP '+p.hp+'/'+p.maxHp+' · Level '+p.level+' · XP '+p.xp+' · Gold '+p.gold),button('Reset from live world',()=>{if(confirm('Replace this test journey and character with a fresh copy of the live world?'))reset()}));root.append(tools);
 if(error)root.append(node('p',error,'lab-error'));
 if(q?.status==='active'){
  root.append(node('h3',q.title),node('p','Objective: '+objective(q)+' · Turn '+q.turn+'/'+q.limit+' · Reward up to '+q.reward+' gold from treasury'));
  const possible=actions(s,p,q);
  if(achieved(s,q)){root.append(button('Resolve changed objective',()=>act('abandon',null)));return}
  const grid=node('div',undefined,'lab-actions');
  for(const a of possible){const b=button(a.label,()=>{selected=a.id;render()});if(selected===a.id)b.classList.add('selected');grid.append(b)}
  root.append(grid);
  const action=possible.find(a=>a.id===selected);
  if(action){root.append(node('h3','Roll a D20'),node('small','Rule check: '+action.skill+' · target '+action.dc+' · fail risk '+action.risk+' HP','muted'));const dice=node('div',undefined,'lab-dice');for(let n=1;n<=20;n++)dice.append(button(String(n),()=>act(action.id,n)));root.append(dice,button("I don't have dice. Roll for me",()=>act(action.id,1+Math.floor(Math.random()*20))))}
  root.append(button('Abandon quest',()=>act('abandon',null)));
 }else{
  if(q)root.append(node('h3',q.title+' · '+q.status),node('p',q.last));
  if(p.hp<p.maxHp)root.append(button('Rest at Briarwatch',()=>run(()=>{lab.player.hp=lab.player.maxHp})));
  root.append(node('h3','Available objectives'));
  const g=goals(s);let count=0;
  for(const goal of g){try{start(s,p,goal.id)}catch{continue}count++;const row=node('div',undefined,'opportunity');row.append(node('strong',goal.title),node('p',objective(goal)),button('Accept quest',()=>run(()=>{lab.quest=start(s,p,goal.id);selected=null})));root.append(row)}
  if(!count)root.append(node('p','No actionable objectives in this snapshot. Rest if injured, or load the latest world.'));
 }
 if(q?.history?.length){const h=node('div',undefined,'lab-history');h.append(node('h3','Action log'));for(const i of [...q.history].reverse()){h.append(node('p',(i.dice?'D20 '+i.dice.roll+' + '+i.dice.modifier+' vs '+i.dice.dc+' · ':'')+i.message))}root.append(h)}
 const delta=Object.entries(s).filter(([k,v])=>typeof v!=='object'&&v!==lab.initial[k]);
 const changes=node('div',undefined,'lab-history');changes.append(node('h3','World changes in this test'));if(!delta.length)changes.append(node('p','No changes yet.'));for(const [k,v] of delta)changes.append(node('p',k+': '+lab.initial[k]+' → '+v));root.append(changes);
}
function objective(q){return ({forest:'Reduce the forest pack to '+q.target+' or fewer',road:'Disperse the band to '+q.target+' or fewer raiders',rift:'Reduce magical instability to '+q.target,rescue:'Free all captive travelers',farm:'Restore village control of the farm',mine:'Restore village control of the mine',peace:'End hostilities and restore village autonomy',dragon:'Reduce hunger to '+q.target+' or less and reach nonnegative favor',medicine:'Reduce wounded warriors to '+q.target+' or less',gear:'Reach '+q.target+' equipment'})[q.id]||'Reach '+q.target+' '+q.id}
function act(id,roll){run(()=>{const result=resolve(lab.state,lab.player,lab.quest,id,roll);Object.assign(lab,result);selected=null})}
