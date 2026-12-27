// Small helpers for words and for luck.
const N=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty','twenty-one','twenty-two','twenty-three','twenty-four','twenty-five','twenty-six','twenty-seven','twenty-eight','twenty-nine','thirty'];
export const num=n=>N[n]??String(n);
export const cap=t=>t[0].toUpperCase()+t.slice(1);
export const R=n=>Math.floor(Math.random()*n);
export const pick=l=>l[R(l.length)];
export const mix=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=R(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
export const an=t=>(/^[aeiou]/i.test(t)?'an ':'a ')+t;
export const list=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
