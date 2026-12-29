import {add,sub,mul,mad,dot,cross,norm,clamp,onPlane,lerp,facing,up} from './vec.js';
import {links,caps,quat} from './tree.js';
const rise=1.5,start=2,pace=0.5,bend=(q,i,a)=>quat.mul(q,quat.exp(...mul(links[i].hinge,a)));
export const sole=[0,-0.018,-0.08];
export const nail=({tree:T,soup},{end:e},m)=>{
  const fit=(x,[a,b])=>clamp(x,a,b),back=norm(onPlane(T.dir(e,[0,0,1]),up)),shin=facing(cross(up,back),up,back),u=quat.turn(quat.back(shin),m.n),pitch=fit(Math.atan2(u[2],u[1]),links[e-1].range),q0=bend(shin,e-1,pitch),v=quat.turn(quat.back(q0),m.n),roll=fit(-links[e].hinge[2]*Math.atan2(v[0],v[1]),links[e].range),q=bend(q0,e,roll); let p=sub(m.p,quat.turn(q,sole));
  p=clear(soup,e,p,q,0,m.n);
  let gap=9; for (const c of caps){ if (c.link<e-2||c.link>e+1){ continue; } for (const s of [0,0.5,1]){ const g=soup.nearest(T.at(c.link,lerp(c.a,c.b,s)),9); gap=Math.min(gap,g.d-c.r); } }
  const fall=Math.max(0,gap-0.004),land=fall/pace+0.01; return {u:0,w:0,time:land+rise,land:land/(land+rise),from:{p:T.joint(e),low:mad(T.joint(e),m.n,-fall),q:T.world[e].slice(),turns:[T.angle[e-1],T.angle[e],T.angle[e+1]]},to:{p,q,turns:[pitch,roll,0]},n:m.n};
};
const clear=(soup,e,p,q,toe,n)=>{
  const tip=bend(q,e+1,toe); for (let k=0;k<3;k++){ let low=0.003; for (const c of caps){ if (c.link<e||c.link>e+1){ continue; } for (const s of [0,0.5,1]){ const y=lerp(c.a,c.b,s),x=add(p,c.link>e?add(quat.turn(q,links[e+1].at),quat.turn(tip,y)):quat.turn(q,y)),g=soup.nearest(x,0.1); if (g){ low=Math.min(low,dot(sub(x,g.p),g.n)-c.r); } } } p=mad(p,n,0.003-low); } return p;
};
export const nailed=(b,{end:e,root},g,H)=>{
  const T=b.tree,i=root+2; g.at??={p:T.joint(e-1),q:T.world[i].slice(),turns:[e-1,e,e+1].map(k=>[k,T.angle[k]])}; if (g.next){ if (b.off(i,g.next).every(x=>Math.abs(x)<1e-3)){ g.at=g.next; g.u=g.v; } else { g.w=0; } }
  g.next=null; if (g.u<1){ g.w=Math.min(1,g.w+start*H,Math.sqrt(2*start*(1-g.u)*g.time)+0.01); g.v=Math.min(1,g.u+g.w*H/g.time); g.next=shin(b,e,g,Math.min(1,g.v/g.land),Math.max(0,(g.v-g.land)/(1-g.land))); } else { g.at=shin(b,e,g,1,1); } return {i,at:g.at,next:g.next};
};
const shin=({tree:T,soup},e,{from,to,n},down,s)=>{
  const turns=from.turns.map((a,k)=>a+(to.turns[k]-a)*s),held=quat.mul(from.q,quat.exp(...mul(quat.log(quat.mul(quat.back(from.q),to.q)),s))),d=quat.mul(T.world[e],quat.back(held)),foot=quat.mul(quat.exp(0,2*Math.atan2(d[2],d[0]),0),held),ankle=bend(foot,e,-turns[1]),q=bend(ankle,e-1,-turns[0]),p=sub(clear(soup,e,s>0?lerp(from.low,to.p,s):lerp(from.p,from.low,down),foot,turns[2],n),quat.turn(ankle,links[e].at)); return {p,q,turns:turns.map((a,k)=>[e-1+k,a])};
};
