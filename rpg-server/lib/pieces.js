// Small helpers to write a quest from pieces. A list means: one of these, chosen per quest.
const hash=t=>{let h=7;for(const x of t)h=(h*31+x.charCodeAt(0))>>>0;return h;};
export const T=(t,k)=>(w,s,c)=>{const v=typeof t==='function'?t(w,s,c):t;return Array.isArray(v)?v[((c.seed||0)+hash(k))%v.length]:v;};
export const A=(id,label,how,tier,at,go,win,lose,o={})=>({id,label,how,tier,at,go:T(go,id+'g'),win:(w,s,c)=>{o.fx?.(w,s,c);return T(win,id+'w')(w,s,c);},lose:T(lose,id+'l'),...o});
