import {add,sub,mul,mad,dist,dot,cross,norm,clamp,onPlane,lerp,facing,up} from './vec.js';
import {links,caps,quat} from './tree.js';
import {ties} from './body.js';
const rise=1.5,start=2,pace=0.5,swing=0.6,full=2.4,most=full-Math.PI/2,between=ties.find(j=>j.name==='knee to knee'),bend=(q,i,a)=>quat.mul(q,quat.exp(...mul(links[i].hinge,a)));
export const tilt=most/full,quick=a=>1.5*a/swing+swing/start;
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
export const nailed=(b,legs,H)=>{
  const list=legs.map(([l,g])=>plan(b,l,g,H)),tilt=closer(b,list); return list.map(({g,...x},k)=>{ const to=shin(x,tilt[k]); if (g.u<1||Math.abs(g.goal-g.lean)>1e-5){ g.next=g.goes=to; } else { g.at=to; } return g; });
};
const plan=(b,{end:e,root},g,H)=>{
  const T=b.tree,i=root+2; g.i=i; g.at??=b.here(i); if (g.goes){ if (b.off(i,g.goes).every(x=>Math.abs(x)<1e-3)){ g.at=g.goes; g.u=g.v; g.lean=g.goal; } else { g.w=g.s=0; } g.goes=g.next=null; }
  const lean=most*(T.angle[i-1]+T.angle[i])/full+(g.lead??0); g.lean??=lean; g.s=Math.min(swing,(g.s??0)+start*H); g.goal=g.lean+clamp((lean-g.lean)*0.2,-g.s*H,g.s*H); g.v=g.u; if (g.u<1){ g.w=Math.min(1,g.w+start*H,Math.sqrt(2*start*(1-g.u)*g.time)+0.01); g.v=Math.min(1,g.u+g.w*H/g.time); }
  const {from,to,n,goal}=g,down=Math.min(1,g.v/g.land),s=Math.max(0,(g.v-g.land)/(1-g.land)),turns=from.turns.map((a,k)=>a+((k===0?clamp(to.turns[0]+goal,...links[e-1].range):to.turns[k])-a)*s),held=quat.mul(from.q,quat.exp(...mul(quat.log(quat.mul(quat.back(from.q),to.q)),s))),d=quat.mul(T.world[e],quat.back(held)),foot=quat.mul(quat.exp(0,2*Math.atan2(d[2],d[0]),0),held);
  return {g,e,foot,turns,at:clear(b.soup,e,s>0?lerp(from.low,to.p,s):lerp(from.p,from.low,down),foot,turns[2],n)};
};
const shin=({e,foot,turns,at},tilt)=>{
  const all=turns.map((a,k)=>k<2?clamp(a+tilt[k],Math.min(a,links[e-1+k].range[0]),Math.max(a,links[e-1+k].range[1])):a),ankle=bend(foot,e,-all[1]); return {p:sub(at,quat.turn(ankle,links[e].at)),q:bend(ankle,e-1,-all[0]),turns:all.map((a,k)=>[e-1+k,a])};
};
const knee=({tree:T},x,tilt)=>{ const {p,q}=shin(x,tilt),i=x.e-2; return add(sub(p,quat.turn(q,links[i+1].at)),quat.turn(bend(q,i,-T.angle[i]),sub(between.bars[0].b,links[i].at))); };
const closer=(b,list)=>{
  const tilt=list.map(()=>[0,0]); if (list.length<2){ return tilt; }
  const over=t=>dist(...list.map((x,k)=>knee(b,x,t[k])))-between.bars[0].most+0.002;
  for (let n=0;n<4;n++){ const far=over(tilt); if (far<=0){ break; } const slope=tilt.map((t,k)=>t.map((_,a)=>{ const near=tilt.map(v=>v.slice()); near[k][a]+=1e-4; return (over(near)-far)/1e-4; })),size=slope.flat().reduce((s,x)=>s+x*x,0); tilt.forEach((t,k)=>t.forEach((_,a)=>{ t[a]-=far*slope[k][a]/size; })); } return tilt;
};
