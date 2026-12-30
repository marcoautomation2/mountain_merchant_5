import {mad,lerp,clamp} from '../body/vec.js';
import {links} from '../body/tree.js';
import {nail,tilt} from '../body/nail.js';
const strong=150,pace=0.6;
export const tied=true,magic=false;
export const lift=()=>[],shift=()=>[0,0,0];
export const grab=(p,l,m)=>{ const {to}=nail(p,l,m),T=p.tree,hold=p.tie(l,m); Object.assign(hold[0],{turns:to.turns,now:[T.angle[l.end-1],T.angle[l.end]]}); return hold; };
export const step=(p,legs,H)=>{
  for (const l of legs){ const h=l.hold[0],to=[h.turns[0]+tilt*2*p.knee(l)+(h.lead??0),h.turns[1]]; h.now=h.now.map((a,k)=>a+clamp(clamp(to[k],...links[l.end-1+k].range)-a,-pace*H,pace*H)); [l.bars.ankle,l.bars.foot].forEach((i,k)=>{ p.favorite[i]=h.now[k]; p.strength[i]=strong; }); }
};
export const sway=(Q,l,o,to)=>{
  let m=0,c=[0,0,0]; links.forEach((k,i)=>{ const leg=i>=l.root&&i<=l.end+1; m+=k.mass; c=mad(c,leg?lerp(Q.joint(l.root),to,0.5):Q.at(i,k.com??[0,0,0]),k.mass); }); const s=Q.at(o.end,o.mid); return 25*Math.max(0,Math.hypot(c[0]/m-s[0],c[2]/m-s[2])-0.02);
};
