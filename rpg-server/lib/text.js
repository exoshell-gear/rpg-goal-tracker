// Small helpers for words and for luck.
const N=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty','twenty-one','twenty-two','twenty-three','twenty-four','twenty-five','twenty-six','twenty-seven','twenty-eight','twenty-nine','thirty'];
export const num=n=>N[n]??String(n);
export const cap=t=>t[0].toUpperCase()+t.slice(1);
// Two sentences stay together. An empty line on the card is a real pause, and so is every break in a longer text.
// One screen, one thing. What comes after this line is on the next screen.
export const SEP='\n---\n';
export const flow=t=>t.includes(SEP)?t.split(SEP).map(flow).join(SEP):/\n\s*\n/.test(t)?t.replace(/\n\s*\n/g,'\n'):t.split('\n').filter(x=>x.trim()).length===2?t.split('\n').map(x=>x.trim()).filter(Boolean).join(' '):t;
export const R=n=>Math.floor(Math.random()*n);
export const pick=l=>l[R(l.length)];
export const mix=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=R(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
export const an=t=>(/^(?!one\b)[aeiou]/i.test(t)?'an ':'a ')+t;
export const list=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
