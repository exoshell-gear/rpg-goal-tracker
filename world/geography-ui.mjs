import {geography,signals,legalActions} from './adventure-rules.mjs?v=6';
const el=(tag,t,cls)=>{const node=document.createElement(tag);if(t!==undefined)node.textContent=t;if(cls)node.className=cls;return node};
const NS='http://www.w3.org/2000/svg';
export function renderGeography(snapshot){
 const root=document.getElementById('worldMap'),rules=document.getElementById('questLab');if(!root)return;
 const state=geography(snapshot.state),map=snapshot.state.map||state.map;
 root.replaceChildren();
 const grid=el('div',undefined,'geo-map'),svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 500 400');svg.setAttribute('preserveAspectRatio','none');svg.classList.add('geo-lines');svg.setAttribute('aria-hidden','true');
 const byId=new Map(map.nodes.map(n=>[n.id,n]));
 for(const [from,to] of map.links){const a=byId.get(from),b=byId.get(to);if(!a||!b)continue;const line=document.createElementNS(NS,'line');line.setAttribute('x1',a.x*100+50);line.setAttribute('y1',a.y*100+50);line.setAttribute('x2',b.x*100+50);line.setAttribute('y2',b.y*100+50);line.setAttribute('stroke',to==='road'||from==='road'?(map.roadBlocked?'#f0a5a5':'#97cf9e'):'#53695a');line.setAttribute('stroke-width','2');svg.append(line)}
 grid.append(svg);
 for(const n of map.nodes){const card=el('div',undefined,'geo-node');card.style.gridColumn=String(n.x+1);card.style.gridRow=String(n.y+1);card.append(el('strong',n.name),el('small',n.control));const units=map.units.filter(u=>u.at===n.id&&u.count>0);for(const u of units)card.append(el('span',u.count+' '+u.faction,'geo-units'));if(n.id==='road')card.append(el('span',map.roadBlocked?'Route blocked':'Route open',map.roadBlocked?'geo-danger':'geo-safe'));if(n.id==='rift')card.append(el('span','Instability '+state.riftPressure,'geo-danger'));if(n.id==='farm')card.append(el('span','Blight '+state.farmBlight));grid.append(card)}
 const wrap=el('div',undefined,'geo-scroll');wrap.append(grid);root.append(wrap);
 if(rules){rules.replaceChildren(el('h2','Adventure rulebook'),el('p','The AI composes its own objectives from these current circumstances and legal actions. The world never publishes a quest catalogue.'));const actions=legalActions(state,{skills:{might:1,wits:1,presence:1},level:1},'village');for(const a of actions){const row=el('div',undefined,'opportunity');row.append(el('strong',a.meaning),el('small',Object.entries(a.effect).map(([k,v])=>k+': '+v.before+' → '+v.after).join(' · ')));rules.append(row)}if(!actions.length)rules.append(el('p','No legal intervention from this location right now.'))}
}
