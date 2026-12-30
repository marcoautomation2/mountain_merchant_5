import {add,sub,mul,mad,dot,cross,norm,clamp,onPlane,lerp,facing,up} from './vec.js';
import {links,caps,quat} from './tree.js';
import {sole} from './body.js';
export {sole};
const rise=1.5,start=2,pace=0.5,bend=(q,i,a)=>quat.mul(q,quat.exp(...mul(links[i].hinge,a)));
export const nail=({tree:T,soup},{end:e},m)=>{
  const fit=(x,[a,b])=>clamp(x,a,b),back=norm(onPlane(T.dir(e,[0,0,1]),up)),shin=facing(cross(up,back),up,back),u=quat.turn(quat.back(shin),m.n),pitch=fit(Math.atan2(u[2],u[1]),links[e-1].range),q0=bend(shin,e-1,pitch),v=quat.turn(quat.back(q0),m.n),roll=fit(-links[e].hinge[2]*Math.atan2(v[0],v[1]),links[e].range),q=bend(q0,e,roll); let p=sub(m.p,quat.turn(q,sole));
  p=clear(soup,e,p,q,0,m.n);
  let gap=9; for (const c of caps){ if (c.link<e-2||c.link>e+1){ continue; } for (const s of [0,0.5,1]){ const g=soup.nearest(T.at(c.link,lerp(c.a,c.b,s)),9); gap=Math.min(gap,g.d-c.r); } }
  const fall=Math.max(0,gap-0.004),land=fall/pace+0.01; return {u:0,w:0,time:land+rise,land:land/(land+rise),from:{p:T.joint(e),low:mad(T.joint(e),m.n,-fall),q:T.world[e].slice(),toe:T.angle[e+1]},to:{p,q},n:m.n};
};
const clear=(soup,e,p,q,toe,n)=>{
  const tip=bend(q,e+1,toe); for (let k=0;k<3;k++){ let low=0.003; for (const c of caps){ if (c.link<e||c.link>e+1){ continue; } for (const s of [0,0.5,1]){ const y=lerp(c.a,c.b,s),x=add(p,c.link>e?add(quat.turn(q,links[e+1].at),quat.turn(tip,y)):quat.turn(q,y)),g=soup.nearest(x,0.1); if (g){ low=Math.min(low,dot(sub(x,g.p),g.n)-c.r); } } } p=mad(p,n,0.003-low); } return p;
};
export const nailed=(b,legs,H)=>legs.map(([{end:e},g])=>{
  const T=b.tree; g.i=e; g.at??=b.here(e); if (g.goes){ if (b.off(e,g.goes).every(x=>Math.abs(x)<1e-3)){ g.at=g.goes; g.u=g.v; } else { g.w=0; } g.goes=g.next=null; }
  g.v=g.u; if (g.u<1){ g.w=Math.min(1,g.w+start*H,Math.sqrt(2*start*(1-g.u)*g.time)+0.01); g.v=Math.min(1,g.u+g.w*H/g.time); }
  const {from,to,n}=g,down=Math.min(1,g.v/g.land),s=Math.max(0,(g.v-g.land)/(1-g.land)),toe=from.toe*(1-s),held=quat.mul(from.q,quat.exp(...mul(quat.log(quat.mul(quat.back(from.q),to.q)),s))),d=quat.mul(T.world[e],quat.back(held)),q=quat.mul(quat.exp(0,2*Math.atan2(d[2],d[0]),0),held),x={p:clear(b.soup,e,s>0?lerp(from.low,to.p,s):lerp(from.p,from.low,down),q,toe,n),q,toe};
  if (g.u<1){ g.next=g.goes=x; } else { g.at=x; } return g;
});
