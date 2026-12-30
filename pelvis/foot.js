import {add,sub,mul,mad,dot,len,norm,clamp,atan2,smooth,up} from '../body/vec.js';
import {links,part,quat,dofs} from '../body/tree.js';
import {kit} from '../controls/plan.js';
import * as free from '../no_nails/foot.js';
export {tied,grab,sway} from '../no_nails/foot.js';
export const magic=true;
const soft=4000,heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,strong=1.5,fast=0.7,quick=3,near=5,upright=0.4,bow=0.7,ease=2,swing=1.5,toward=(a,b,most)=>{ const d=sub(b,a),n=len(d); return n>most?mad(a,d,most/n):b; };
const flat=v=>norm([v[0],0,v[2]]),yaw=v=>atan2(-v[0],-v[2]),mean=a=>mul(a.reduce(add),1/a.length);
const sits=({tree:T})=>dot(norm(sub(mean(['left upper arm','right upper arm'].map(n=>T.joint(part[n]))),T.joint(0))),up)>upright;
const place=(p,legs,whole)=>{
  const T=p.tree,o=T.joint(0),c=T.centre().c,s=mean(legs.map(l=>T.at(l.end,l.mid))),x=o[0]+s[0]-c[0],z=o[2]+s[2]-c[2],high=(l,sole,long)=>{ const h=sub(T.joint(l.root),o),ankle=add(sole,sub(T.joint(legs[0].end-1),T.at(legs[0].end,legs[0].mid))); return ankle[1]+Math.sqrt(Math.max(0.01,long*long-(x+h[0]-ankle[0])**2-(z+h[2]-ankle[2])**2))-h[1]; };
  const high0=Math.min(...legs.map(l=>{ const {least,most}=kit(l); return high(l,T.at(l.end,l.mid),least+(most*0.995-least)*l.hold[0].level); })); return [x,Math.min(high0,...p.legs().filter(l=>(l.think||l.path)&&!l.goal.free).map(l=>high0+(Math.min(high0,high(l,l.goal.p,kit(l).most*0.98))-high0)*(whole?1:smooth(0,1,l.path?.u??0)))),z];
};
export const shift=p=>p.lift?sub(place(p,p.legs().filter(l=>p.held(l)),true),p.tree.joint(0)):[0,0,0];
export const step=(p,legs,H)=>{
  const T=p.tree,pitch=()=>{ const f=flat(T.dir(0,[0,0,-1])),u=T.dir(0,up); return atan2(dot(u,f),u[1]); }; p.spentLift=[0,0,0];
  if (!legs.length){ p.lift=null; } else if (!p.lift&&legs.length===2&&sits(p)){ p.lift={v:[0,0,0],mouse:0,both:false,yaw:yaw(T.dir(0,[0,0,-1])),start:null}; } const g=p.lift; if (!g){ free.step(p,legs,H); return; }
  if (legs.length===2&&!g.both){ for (const l of legs){ l.level=1; } } g.both=legs.length===2;
  for (const l of legs){ if (l.how!=='pull'){ l.hold[0].level=l.level; } l.pull=null; }
  const o=T.joint(0),x=place(p,legs,false);
  g.v=toward(g.v,toward([0,0,0],mul(sub(x,o),near),fast),quick*H);
  const lean=bow*(1-mean(legs.map(l=>[p.level(l),0,0]))[0]); g.start=(g.start??pitch()-lean)*Math.exp(-ease*H); const turn=yaw(mean(legs.map(l=>flat(T.dir(l.end,[0,0,-1])))))-g.yaw; g.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-swing*H,swing*H);
  const to=quat.mul(quat.exp(0,g.yaw,0),quat.exp(-(g.mouse+lean+g.start),0,0)); for (const l of legs){ const {hip,knee,ankle,foot,toes}=l.bars; l.own=quat.mul(quat.back(to),T.world[l.root]); if (l.abs){ l.abs.to=l.own; } p.favorite[hip]=l.own; p.strength[hip]=Math.max(150,p.strength[hip]); p.keep(l,[knee,ankle,toes]); for (const i of [knee,ankle,toes]){ p.strength[i]=0; } p.favorite[foot]=l.hold[0].turns[1]; p.strength[foot]=35; }
};
export const lift=(p,h)=>{ const {tree:T,sys,H,lift:g}=p,top=strong*heavy*H,give=1/(H*soft); return g?[0,1,2].map(k=>{ const u=p.spentLift[k],r=sys.add(g.v[k]+(k===1?heavy/soft:0)-give*u,-top-u,top-u,give); T.linear(sys.J,r*dofs,0,...T.joint(0),...[0,1,2].map(q=>q===k?1:0),1); return r; }):[]; };
