import {dist,onPlane,add,sub,mul,mad,dot,cross,len,norm,clamp,atan2,exp,smooth,lerp,mix,limit,forward,yawOf,wrap,flat,up} from '../body/vec.js';
import {links,part,quat,dofs} from '../body/tree.js';
import {kit} from '../controls/plan.js';
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],mean=a=>mul(a.reduce(add),1/a.length);
const soft=4000,strong=2,firm=250,twist=300,spring=6,rush=9,turning=6,spin=3,sit=0.4,bow=0.7,near=0.3,kneel=0.28,drag=0.3,heel=0.06,tall=0.975,ease=2,prone=-0.5,bent=0.58,trunk=0.42,shin=len(links[part['left ankle']].at),knees=0.3,spare=0.1,upright=0.85,level_back=1.3,rounds=[0.3,0.9],deep=0.03;
export const stoop=0.6,lean=0.25,split=0.42,squat=0.5;
export const grab=(p,l,m)=>p.tie(l,m),sway=()=>0;
const lying=T=>{ const f=T.dir(0,[0,0,-1]); return yawOf(add(flat(f),mul(flat(T.dir(0,up)),-f[1]))); },inward=0.5,grade=[0.15,0.5],level=0.3;
export const outward=1.2;
const walls=p=>p.arms().filter(a=>p.held(a)).map((a,i,all)=>{ const w=flat(a.n),steep=len(w),side=steep<0.01?0:-dot(norm(w),norm(flat(sub(p.tree.at(a.end,a.mid),p.tree.joint(0))))); return {yaw:yawOf(mul(w,-Math.sign(side)||1)),k:smooth(...grade,steep)*smooth(0,level,Math.abs(side))/2}; });
export const hugs=p=>walls(p).reduce((s,{k})=>s+k,0),rest=(p,y)=>y+walls(p).reduce((s,{yaw,k})=>s+wrap(yaw-y)*k,0);
const toward=(p,y)=>p.moves()?y:rest(p,y);
export const facing=(p,l,to)=>{ const y=p.magic.yaw??lying(p.tree); return p.legs().filter(o=>o!==l&&p.held(o)).reduce((a,o)=>{ const f=yawOf(o.fwd); return f+o.s*clamp(o.s*wrap(a-f),-inward,outward); },p.magic.yaw===null?y:y+wrap(to-y)); };
const slope=g=>g.mid+g.bow;
const settled=(p,y)=>facing(p,null,toward(p,y));
export const stance=p=>{ const g=p.magic,T=p.tree,u=T.dir(0,up),yaw=lying(T),f=forward(yaw),to=y=>facing(p,null,y); return {yaw,bow:atan2(dot(u,f),u[1]),mid:{yaw:settled(p,g.face??yaw),bow:g.mid,round:g.round},turn:y=>{ const t=wrap(to(y)-y); return Math.abs(t)<1e-6?y:y+t; }}; };
export const pelvis=({magic:g})=>quat.mul(quat.exp(0,g.yaw,0),quat.mul(quat.exp(-slope(g)-g.start,0,0),quat.exp(0,0,g.roll)));
const part0=level=>({on:false,level,v:[0,0,0],used:[0,0,0]});
export const fresh=()=>({legs:part0(1),arms:part0(0.75),turned:[0,0,0],twist:[0,0,0],lent:false,tall:1,mid:0,round:0,bow:0,start:0,roll:0,yaw:null,face:null,look:null,cruise:[0,0,0]});
export const sits=({tree:T})=>dot(norm(sub(mean(['left upper arm','right upper arm'].map(n=>T.joint(part[n]))),T.joint(0))),up)>sit;
const flatly=({p,n,fwd},back)=>{ const s=norm(lerp(n,up,0.5)),f=onPlane(fwd,s); return mad(mad(p,s,0.095),f,-back/Math.max(0.2,len(f))); };
const off=({p,n,fwd},back)=>mad(mad(p,n,0.095),fwd,-back),edge=l=>mad(mean(l.hold.slice(0,2).map(q=>q.to)),l.n,deep);
const ankle=l=>l.site?off({...l.site,p:edge(l)},0.121):flatly({p:mad(mean(l.hold.map(q=>q.to)),l.n,deep),n:l.n,fwd:l.fwd},0.025),spot=l=>l.site?mad(edge(l),l.site.fwd,-0.096):mean(l.hold.map(q=>q.to));
const over=(p,l)=>smooth(0.22,0.32,dot(sub(p.tree.joint(l.root),p.tree.joint(l.end-1)),l.fwd));
export const sole=(p,l,q)=>q.link||q.at[2]<-0.1?1:(1-over(p,l))*(1-smooth(kit(l).most*tall,kit(l).most,dist(p.tree.joint(l.root),ankle(l))));
const holds=(p,all,level)=>{
  const T=p.tree,held=all.filter(l=>p.held(l)); if (held.length){ return held.map(l=>({l,p:l.arm?T.joint(l.end):ankle(l),long:kit(l).least+(kit(l).most*tall-kit(l).least)*level,firm:true})); }
  const o=T.joint(all[0].arm?chest:0),long=kneel*Math.min(1,2*level),g=p.limbs.some(l=>p.awake(l))&&!p.legs().some(l=>p.held(l))&&p.soup.ray(o,[0,-1,0],long+near); return g?[{y:g.p[1]+long,firm:false}]:[];
};
const aim=l=>{ const g=l.path?l.path.to:l.think?l.goal:null; return g&&g.p&&!g.free?g:null; };
const under=(p,o,s,h,long,x)=>s[1]+Math.sqrt(Math.max(0.01,long*long-(x[0]+h[0]-s[0])**2-(x[2]+h[2]-s[2])**2))-h[1];
export const lower=(p,l,g,x)=>{ const o=p.tree.joint(0); return [x[0],clamp(under(p,o,(g.wall?off:flatly)(g,0.03),sub(p.tree.joint(l.root),o),kit(l).most*tall,x),x[1]-squat,x[1]),x[2]]; };
const g2=p=>p.magic.arms;
const stand=(p,l=null)=>{
  const T=p.tree,g=p.magic,o=T.joint(0),legs=p.legs(),on=holds(p,legs.filter(q=>q!==l),g.legs.level),hip=l=>sub(T.joint(l.root),o); if (!on[0].firm){ return {x:[o[0],on[0].y,o[2]],firm:false}; }
  const feet=on.map(s=>s.l),swing=l??legs.find(l=>!p.held(l)&&aim(l)),k=l?1:clamp(swing?.path?.u??0,0,1); let b=mean(feet.map(spot));
  if (feet.length===1&&swing){ b=lerp(b,aim(swing).p,mix(0.12,0.5,k)); }
  b=mad(b,g.cruise,0.16); let x=sub(b,p.plan[2]); const walls=p.arms().map(a=>p.held(a)?!a.hold[0].rope&&{a,p:T.at(a.end,a.mid),n:a.n}:aim(a)&&!aim(a).cord&&{a,...aim(a)}).filter(w=>w&&p.wall(w.a,w.n)); for (const {a,p:h,n} of walls){ const s=norm(flat(n)); const d=add(sub([x[0],o[1],x[2]],h),p.plan[a.i]),out=dot(d,s); x=mad(x,s,(p.outward(dot(d,d)-out*out)-out)/walls.length); } const top=()=>Math.min(...on.map(s=>under(p,o,s.p,hip(s.l),s.long+(swing?heel:0)*smooth(0,0.4,Math.hypot(x[0]+hip(s.l)[0]-s.p[0],x[2]+hip(s.l)[2]-s.p[2])),x))); let low=0; x[1]=top(); for (const a of p.arms().filter(a=>slab(p,a))){ const d=sub(T.at(a.end,a.mid),x),n=len(d); x=mad(x,flat(d),Math.max(0,n-len(p.plan[a.i])-kit(a).most*0.95+spare)/n); } for (const a of p.arms()){ const g=!p.held(a)&&aim(a); if (g){ const d=sub(g.p,add(T.joint(a.root),sub(x,o))),far=len(d),k=clamp(far-p.reach,0,lean)/far; x=mad(x,flat(d),k); low=Math.min(low,d[1]*k); } } if (g2(p).on){ const d=flat(sub(g2(p).x??T.joint(chest),x)),n=len(d),ahead=Math.max(n-trunk,Math.min(shin,n-0.2)*(1-smooth(knees,0.6,g.legs.level))); if (ahead>0){ x=mad(x,d,ahead/n); } } const late=on.map(s=>{ const d=flat(sub(add(x,hip(s.l)),s.p)),n=len(d); if (n>split){ x=mad(x,d,split/n-1); } const now=flat(sub(add(o,hip(s.l)),s.p)); return smooth(split*0.7,split,dot(now,norm(g.cruise))); }); x[1]=top()+low;
  if (swing){ const a=(aim(swing).wall?off:flatly)(aim(swing),0.03); x[1]=mix(x[1],Math.min(x[1],under(p,o,a,hip(swing),kit(swing).most*tall,x)),smooth(0,0.65,k)); const h=swing.path?.hips; if (h){ x=lerp(x,h.x,smooth(0,0.3,k)); } } return {x,firm:true,wish:mul(g.cruise,1-Math.max(...late))};
};
const far=(p,a)=>{ const g=!p.held(a)&&aim(a); return g&&dist(g.p,p.tree.joint(a.root))>bent?g:null; };
const body=p=>p.arms().find(a=>!p.held(a)&&a.path?.body)?.path.body;
const raise=(p,l=null)=>{
  const b=body(p); if (b){ return {x:b.x,firm:true}; }
  const T=p.tree,m=p.magic.arms,o=T.joint(chest),on=holds(p,p.arms(),m.level).filter((s,i,all)=>s.l!==l||all.length===1),h=l=>sub(T.joint(l.root),o); const reach=x=>p.arms().reduce((x,a)=>{ const g=far(p,a); if (!g){ return x; } const d=sub(g.p,add(h(a),x)),n=len(d); return mad(x,d,clamp(n-bent,0,stoop)/n); },x),go=p.arms().some(a=>far(p,a)); if (!on[0]?.firm){ return {x:reach([o[0],on[0]?.y??o[1],o[2]]),firm:go}; }
  const hands=mean(on.map(s=>s.p)),mid=mean(on.map(s=>h(s.l))),x=[hands[0]-mid[0],0,hands[2]-mid[2]],y=on.map(s=>s.p[1]-h(s.l)[1]+(2*m.level-1)*kit(s.l).most*0.95); x[1]=Math.min(...y); if (go){ x[0]=o[0]; x[2]=o[2]; } return {x:on.filter(s=>s.l).reduce((x,s)=>{ const d=sub(add(h(s.l),x),s.p),n=len(d); return mad(x,d,Math.min(0,kit(s.l).most*0.95/n-1)); },reach(x)),firm:true};
};
export const shift=(p,l)=>aim(l)&&holds(p,p.legs().filter(q=>q!==l),1).length?sub(stand(p,l).x,p.tree.joint(0)):[0,0,0];
const run=(m,{x,firm,wish=[0,0,0]},o,H)=>{ m.x=x; const a=limit(sub(mul(sub(x,o),spring**2),mul(sub(m.v,wish),2*spring)),rush); m.v=mad(m.v,a,H); m.firm=firm; };
export const stoops=p=>p.legs().every(q=>p.held(q))&&(!p.magic.legs.on||p.magic.legs.level<0.6);
export const wake=(p,l)=>{ const {legs,arms}=p.magic; if (l.arm&&!arms.on&&stoops(p)&&l.goal.p&&!l.goal.free&&!p.wall(l,l.goal.n)&&dist(l.goal.p,p.tree.joint(l.root))>p.reach){ legs.level=legs.on?legs.level:knees; arms.level||=0.75; legs.on=arms.on=true; } if (p.tree.dir(0,[0,0,-1])[1]<prone){ legs.on=true; legs.level||=1; arms.level||=0.75; arms.on=!p.arms().some(a=>p.held(a)&&p.wall(a)); } };
export const slab=(p,a)=>p.held(a)&&!a.hold[0].rope&&len(flat(a.n))<upright;
const reached=(p,x)=>{
  const g=p.magic,f=forward(g.yaw??0),to=p.arms().filter(a=>slab(p,a)).map(a=>{ const s=p.plan[a.i],d=sub(p.tree.at(a.end,a.mid),x),s1=[dot(s,f),s[1]],d1=[dot(d,f),d[1]],l=Math.hypot(...s1),n=Math.hypot(...d1),side=dot(sub(s,d),norm(cross(f,up))),r=Math.sqrt(Math.max(0.01,(kit(a).most*0.95)**2-side*side)); const lean=Math.min(level_back,atan2(...d1)-Math.acos(clamp((l*l+n*n-r*r)/(2*l*n),-1,1))); return [lean-atan2(...s1),lean]; }); return {mid:g.mid+Math.max(-9,...to.map(q=>q[0])),lean:Math.max(0,...to.map(q=>q[1]))};
};
export const step=(p,legs,H)=>{
  const T=p.tree,g=p.magic,u=T.dir(0,up),front=T.dir(0,[0,0,-1]),arms=p.arms(); g.turned=[0,0,0]; g.twist=[0,0,0]; g.tall=mix(g.legs.level,g.tall,exp(-turning*H)); { const a=g.legs.on&&g.legs.firm&&g.arms.on&&g.arms.firm,d=a?sub(g.arms.x,g.legs.x):null; const r=!a&&g.legs.on&&g.legs.x?reached(p,g.legs.x):{mid:0,lean:0}; g.mid=mix(a?clamp(atan2(dot(d,forward(g.yaw??0)),d[1]),0,1.9):clamp(r.mid,bow*(1-g.tall),1.9),g.mid,exp(-3*H)); g.round=mix(smooth(...rounds,r.lean),g.round,exp(-3*H)); } for (const m of [g.legs,g.arms]){ m.used=[0,0,0]; }
  for (const [m,all,i] of [[g.legs,p.legs(),0],[g.arms,arms,chest]]){ const none=!(m===g.arms&&body(p))&&!holds(p,all,m.level).length&&!all.some(a=>a.arm&&far(p,a)); m.wait=none&&all.some(l=>l.path?.u<1.3); if (m.on&&!m.wait&&(none||m.level===0&&(m!==g.arms||!g.legs.on))){ m.on=false; } if (!m.on||m.wait){ m.v=T.speed(i,T.joint(i)); } }
  { const b=!!body(p); if (g.lent&&!b&&T.dir(chest,[0,0,-1])[1]>prone){ g.arms.on=false; } g.lent=b||g.lent&&g.arms.on; } if (g.arms.on&&!g.arms.wait){ run(g.arms,raise(p),T.joint(chest),H); } if (!g.legs.on){ g.yaw=g.look=g.face=null; return; } if (g.legs.wait){ return; }
  g.roll=mix(p.legs().find(l=>!p.held(l)&&l.path?.hips)?.path.hips.roll??0,g.roll,exp(-turning*H)); if (p.t-p.stepped>0.6){ g.cruise=mul(g.cruise,exp(-H/0.2)); } run(g.legs,stand(p),T.joint(0),H);
  const lean=()=>slope(g),pitch=()=>{ const f=forward(g.yaw); return atan2(dot(u,f),u[1]); }; if (g.yaw===null){ g.yaw=lying(T); g.face??=g.yaw; g.bow=0; g.start=pitch()-lean(); } if (g.legs.firm){ g.start*=exp(-ease*H); }
  if (g.look){ g.bow=g.look.bow-g.mid; } const to=g.look?.yaw??settled(p,g.face); if (legs.length){ const by=clamp(wrap(to-g.yaw)*4,-spin,spin)*H; g.yaw+=by; }
};
export const lift=(p,h)=>{
  const {tree:T,sys,H,magic:g}=p,out=[],row=(i,at,k,want,lo,hi,used,give)=>{ const r=sys.add(want-give*used[k],lo-used[k],hi-used[k],give); T.linear(sys.J,r*dofs,i,...at,...[0,1,2].map(q=>q===k?1:0),1); out.push([r,used,k]); },share=g.legs.on&&g.arms.on?0.5:1,top=strong*heavy*H,give=1/(H*soft);
  for (const [m,i] of [[g.legs,0],[g.arms,chest]]){ if (m.on&&!m.wait){ for (const k of [0,1,2]){ const most=m.firm||k===1?top:drag*heavy*H; row(i,T.joint(i),k,k===1?m.v[k]+share*heavy/soft:m.firm?m.v[k]:0,m.firm||k!==1?-most:0,most,m.used,give); } } }
  if (g.legs.on&&!g.legs.wait){ const w=limit(mul(quat.log(quat.mul(pelvis(p),quat.back(T.world[0]))),turning),spin),soft=1/(H*firm); w.forEach((x,k)=>{ const u=g.turned[k],r=sys.add(x-soft*u,-twist*H-u,twist*H-u,soft); sys.J[r*dofs+3+k]=1; out.push([r,g.turned,k]); }); }
  const b=g.arms.on&&!g.arms.wait&&body(p); if (b){ const w=limit(mul(quat.log(quat.mul(b.turn,quat.back(T.world[chest]))),turning),spin),soft=1/(H*firm),d=links[chest].dof; w.forEach((x,k)=>{ const u=g.twist[k],r=sys.add(x-soft*u,-twist*H-u,twist*H-u,soft); T.angular(sys.J,r*dofs,chest,...[0,1,2].map(q=>q===k?1:0),1); out.push([r,g.twist,k]); }); }
  return out;
};
