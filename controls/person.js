import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,flat,lerp,smooth,sin,cos,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {Body,joints,tune} from './body.js';
import {Pose} from './pose.js';
import {pair} from './contact.js';
Object.assign(tune,{turn:12,force:3000,speed:1.5});
export const rules={tap:0.18,back:0.55,mark:2.2,far:20,strong:0.75,relax:1.5,wait:1.5,elbow:0.2,hip:0.7,arm:0.2,leg:0.11,firm:2,edge:0.12,trust:0.05,droop:0.02,straight:3,edge0:0.08,edge1:0.25,settle:0.2,lean:200,near:0.08,palm:2,gentle:400,hold:1e6,rest:0.03,tall:0.965,spring:8,legs:100,knee:0.2,bent:0.13,sink:0.5,lead:0.035,lost:0.7,stride:0.03,catch:0.2,soft:3e-4,pelvis:5,heel:300};
const all=links.reduce((s,l)=>s+l.mass,0),heavy=all*9.81,names=['left hand','right hand','left foot','right foot'];
const sole=[[0,-0.018,0.012],[0.042,-0.018,-0.15],[-0.042,-0.018,-0.15]];
const which=n=>joints.map((j,i)=>[j,i]).filter(([j])=>n.some(k=>j.name===k)).map(x=>x[1]),of=(s,list)=>which(list.map(n=>s+' '+n)),under=(i,r)=>{ while (i>r){ i=links[i].parent; } return i===r; };
const spun=(v,axis,a)=>quat.turn(quat.exp(...mul(axis,a)),v);
const inside=(points,p)=>{
  const s=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),turn=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=l=>{ const h=[]; for (const q of l){ while (h.length>1&&turn(h.at(-2),h.at(-1),q)<=0){ h.pop(); } h.push(q); } h.pop(); return h; },h=[...half(s),...half([...s].reverse())]; let best=null,near=Infinity,out=false;
  h.forEach((a,i)=>{ const b=h[(i+1)%h.length],x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y; if (turn(a,b,p)<0){ out=true; } const k=l<1e-9?0:clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/l,0,1),q=[a[0]+x*k,a[1]+y*k],d=Math.hypot(q[0]-p[0],q[1]-p[1]); if (d<near){ near=d; best=q; } }); return out?best:p;
};
export {names};
export class Person extends Body{
  constructor(soup){
    super(soup); this.t=0; this.pose1=new Pose(); this.aimed=[0,0,-1]; this.crown=up; this.limbs=names.map((name,i)=>{ const side=i%2?'right':'left',arm=i<2; return {i,name,arm,side,s:i%2?1:-1,end:part[side+(arm?' palm':' foot')],root:part[side+(arm?' upper arm':' thigh')],fold:side+(arm?' elbow':' knee'),first:of(side,arm?['shoulder blade','upper arm']:['knee','shin','ankle','foot']),then:of(side,arm?['elbow','forearm']:['thigh']),tips:of(side,arm?['palm','fingers','thumb']:['toes']),mid:arm?[side==='left'?0.016:-0.016,-0.06,0]:[0,-0.018,-0.07],pads:arm?[[0.018,-0.04],[-0.024,-0.04],[0,-0.09]].map(([z,y])=>[side==='left'?0.016:-0.016,y,z]):sole,back:arm?[side==='left'?-1:1,0,0]:up,ahead:arm?[0,-1,0]:[0,0,-1],mode:'open',press:null,how:null,since:0,long:0,way:null,path:null,hold:[],load:0,bar:0,mark:null}; });
    this.spine=[1,2,3,4,5,6,7,8,9,10]; this.own=links.map((l,i)=>this.limbs.findIndex(q=>{ const r=part[q.side+(q.arm?' shoulder blade':' thigh')]; return i>=r&&i<r+(q.arm?7:6)&&under(i,r)||i===part[q.side+' fingers']&&q.arm||i===part[q.side+' thumb']&&q.arm; })); this.want=links.map(()=>null);
  }
  start(name,p,yaw){ this.full=true; this.pose(name,p,yaw,0.001); this.t=0; this.pose1.tree.load(this.tree.save()); this.path=null; this.eyes=null; this.aimed=[-sin(yaw),0,-cos(yaw)]; this.crown=up; this.still=0; for (const l of this.limbs){ Object.assign(l,{mode:!l.arm&&name==='Standing'?'grab':'open',press:null,how:null,since:-9,path:null,hold:[],bar:0,mark:null,load:0}); if (!l.arm&&name==='Standing'){ this.grab(l); l.long=rules.tall; } } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  sight(){ return this.aimed; }
  turn(x,y){ this.still=this.t; this.swing(x,y); }
  swing(x,y){ const level=1-this.aimed[1]**2,k=this.crown[1]*level,axis=norm(add(mul(this.crown,1-Math.abs(k)),[0,k,0])),d=spun(this.aimed,axis,x),c=spun(this.crown,axis,x),r=norm(cross(d,c)); this.aimed=norm(spun(d,r,y)); this.crown=norm(onPlane(spun(c,r,y),this.aimed)); }
  righten(H){ const flatUp=onPlane(up,this.aimed),k=len(flatUp); if (k>0.05){ this.crown=norm(onPlane(lerp(this.crown,mul(flatUp,1/k),(1-Math.exp(-3*H))*k*k),this.aimed)); } }
  length(T,l){ return dist(T.joint(l.root),T.at(l.end,[0,0,0])); }
  reach1(l){ return l.arm?0.6:0.99; }
  ground(p,r=0.09){ return this.soup.nearest(p,r); }
  grab(l,m=this.ground(this.tree.at(l.end,l.mid),0.2)){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.load=0; if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); l.hold=l.pads.map(q=>{ const p=T.at(l.end,q); return {at:q,to:p,goal:mad(p,l.n,(m.r??0)+0.002-dot(sub(p,m.p),l.n))}; });
  }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  forward(){ return Math.abs(this.aimed[1])<0.72&&this.crown[1]>0.4&&Math.abs(dot(this.aimed,this.tree.dir(0,up)))<0.72; }
  bars(h){
    super.bars(h); const {tree:T,sys}=this; for (const l of this.limbs){ if (!this.held(l)){ l.rows=null; continue; } const most=rules.strong*heavy*h; if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map(e=>{ const d=sub(p,e.p),long=len(d),n=mul(d,-1/long),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*most,rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...n,1); return [q]; }); continue; } l.rows=l.hold.filter((q,k)=>l.arm||k>0||!this.up(l)).map(q=>{ const p=T.at(l.end,q.at),e=sub(q.to,p),side=norm(Math.abs(l.n[1])<0.9?cross(up,l.n):cross([1,0,0],l.n)),other=cross(l.n,side); return [l.n,side,other].map((n,k)=>{ const r=sys.add(q.goal?clamp(dot(e,n)/h*0.5,-0.3,0.3):k===0?clamp(dot(e,n)*3,-0.1,0.1):0,-most/3,k===0?1e9:most/3,rules.soft); T.linear(sys.J,r*dofs,l.end,...p,...n,1); return r; }); }); }
  }
  answer(){ const u=super.answer(); for (const l of this.limbs){ l.rows?.forEach(r=>r.forEach((q,k)=>{ l.sum[k]+=this.sys.push[q]; })); } return u; }
  step(H){ this.think(H); for (const l of this.limbs){ l.sum=[0,0,0]; } super.step(H); this.t+=H; this.feel(H); }
  feel(H){
    const {sys,tree:T}=this; for (const l of this.limbs){ if (!this.held(l)||!l.rows){ continue; } if (l.hold[0].rope){ l.load+=(l.sum[0]/H/heavy-l.load)*0.12; l.hold[0].to=T.at(l.end,l.mid); if (l.load>rules.strong){ this.open(l); l.lost=this.t; l.press=null; } continue; } const f=l.sum.map(x=>x/H/heavy),away=Math.max(0,-f[0]),aside=Math.hypot(f[1],f[2]); l.load+=(Math.max(away,l.arm?aside:0)-l.load)*0.12; l.force=f;
      if (l.load>rules.strong*0.95){ this.open(l); l.lost=this.t; l.press=null; } else { for (const q of l.hold){ if (q.goal){ const d=sub(q.goal,q.to),m=len(d); if (m<rules.settle*H){ q.to=q.goal; q.goal=null; } else { q.to=mad(q.to,d,rules.settle*H/m); } continue; } const p=T.at(l.end,q.at),e=onPlane(sub(p,q.to),l.n); q.to=add(q.to,e); } } }
  }
  open(l){ l.mode='open'; l.hold=[]; l.rows=null; l.since=this.t; l.how=null; }
  press(i){ const l=this.limbs[i]; l.press=this.t; l.how=l.mode==='open'?'aim':!l.arm&&l.mode==='grab'&&this.forward()?'step':'pull'; l.way='in'; if (l.how==='pull'){ l.long=this.length(this.pose1.tree,l); } l.from=this.tree.at(l.end,[0,0,-0.07]); }
  release(i){
    const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; if (held<rules.tap){ this.tap(l); l.mark=null; l.how=null; return; } if (l.how==='pull'){ l.since=this.t; l.how=null; return; } if (l.mark){ this.go(l); } l.how=null;
  }
  cancel(i){ const l=this.limbs[i]; l.press=null; l.how=null; l.mark=null; }
  tap(l){ if (l.arm){ l.path=null; } if (l.mode!=='open'){ this.open(l); l.asked=this.t; return; } const m=this.touching(l,l.arm?rules.near:0.007); if (m){ this.grab(l,m); l.long=this.length(this.tree,l); } else { l.mode='close'; } }
  touching(l,r=l.arm?0.035:0.007){
    const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),m=this.ground(p,r); if (!l.arm){ return m&&m.n[1]>0.76&&dot(b,m.n)>0.8?m:null; }
    const s=this.soup.strands.nearest(p,r+0.015); return s&&dot(b,sub(p,s.p))>-0.03?s:m&&dot(b,m.n)>0.4?m:null;
  }
  target(l){
    const eye=this.eye(),d=this.gaze(),r=norm(cross(d,this.tree.dir(part.head,up))),o=mad(eye,r,l.s*(l.arm?rules.arm:rules.leg)),hit=this.soup.ray(o,d,rules.far),cord=l.arm?this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)):null,far=mad(o,d,cord??hit?.d??rules.far),from=l.from,v=sub(far,from),long=len(v),n=mul(v,1/long),go=Math.min(long,-rules.back+rules.mark*(this.t-l.press)),hip=this.tree.joint(l.root); const s=sub(from,hip),b=dot(s,n),most=this.reach1(l)+(l.arm?0.25:rules.stride),c=b*b-dot(s,s)+most*most,sky=!hit&&cord===null&&(l.arm||this.aimed[1]>0.72),q=mad(from,n,go),p=sky?mad(hip,norm(sub(q,hip)),Math.min(dist(q,hip),l.arm?most-0.25:most)):mad(from,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b); return {p,n,sky};
  }
  seat(l,p,n,sky){
    if (l.arm){
      const S=this.soup.strands,shoulder=this.tree.joint(l.root),s=S.nearest(p,0.09),m=s?null:this.ground(p,0.09),far=norm(sub(p,shoulder)); if (s){ const a=s.along,b=norm(onPlane(mul(far,-1),a)),x=norm(cross(b,a)),f=mul(x,Math.sign(dot(x,cross(up,b)))*l.s||1); return {p:mad(s.p,b,s.r+0.004),n:b,fwd:f,cord:true}; }
      if (m){ const o=onPlane(lerp(far,up,Math.abs(m.n[1])<0.6?0.6:0),m.n); return {p:mad(m.p,m.n,0.002),n:m.n,fwd:norm(o)}; } return {p,n:mul(this.tree.dir(part['ribs 3'],[l.s,0,0]),1),fwd:far,free:true};
    }
    if (sky){ const d=norm(sub(p,this.tree.joint(l.root))),down=this.tree.dir(0,[0,-1,0]),axis=cross(down,d),s=len(axis); return {p,n:mul(d,-1),fwd:s<1e-3?this.tree.dir(0,[0,0,-1]):spun(this.tree.dir(0,[0,0,-1]),mul(axis,1/s),Math.atan2(s,dot(down,d))),free:true,sky}; }
    const top=this.soup.ray(add(p,[0,0.35,0]),[0,-1,0],0.8),fwd=norm(onPlane(n,up)); if (!top||top.n[1]<0.76||p[1]>top.p[1]+0.22){ return {p,n:up,fwd,free:true}; } return {p:mad(top.p,top.n,0.001),n:top.n,fwd:norm(onPlane(fwd,top.n))};
  }
  clear(Q,l){
    const E=Q.ends,at=(i,e)=>[E[i*6+e],E[i*6+e+1],E[i*6+e+2]]; let low=1; for (const [a,b] of pairs){ const x=this.own[caps[a].link]===l.i,y=this.own[caps[b].link]===l.i; if (x===y||links[caps[b].link].parent===links[caps[a].link].parent){ continue; } const i=x?a:b,k=x?b:a; if (caps[i].link<=l.root&&/ribs|neck|belly/.test(links[caps[k].link].name)){ continue; } low=Math.min(low,pair(...at(a,0),...at(a,3),...at(b,0),...at(b,3))-caps[a].r-caps[b].r); }
    caps.forEach((c,i)=>{ if (this.own[c.link]!==l.i){ return; } const p=at(i,0),q=at(i,3); for (const k of [0,0.5,1]){ const x=lerp(p,q,k),m=this.soup.nearest(x,0.1); if (m){ low=Math.min(low,(dot(sub(x,m.p),m.n)<0?-m.d:m.d)-c.r); } } }); return low;
  }
  tryout(l,path){
    const P=this.trial??=new Pose(),Q=P.tree; Q.load(this.pose1.tree.save()); let low=1; for (let k=1;k<=6;k++){ for (let pass=0;pass<3;pass++){ P.begin(); P.root(Q.pos,1e4); links.forEach((q,i)=>{ if (i===0){ P.keep(0,Q.rel[0],1e4); return; } const o=this.own[i]; P.keep(i,q.hinge?Q.angle[i]:Q.rel[i],o===l.i?2:o<0?40:1e4); if (o===l.i&&i>part[l.side+' shoulder blade']){ P.keep(i,this.rest(l,i),0.3); } }); this.track(P,l,path,k/6); const before=Q.save(),x=P.solve(); for (let d=3;d<dofs;d++){ x[d]=clamp(x[d],-0.25,0.25); } const own=this.pose1; Q.move(x,1); this.pose1=P; this.limit(before); this.pose1=own; } low=Math.min(low,this.clear(Q,l)); if (low<-0.03){ break; } } return low;
  }
  ways(l,from,to){ const T=this.tree,c=part['ribs 2'],front=T.dir(c,[0,0,-1]),out=T.dir(c,[l.s,0,0]),head=T.dir(c,up),half=lerp(from,to,0.5); return [[0,0,0],mul(front,0.2),mul(up,0.25),mul(add(front,head),0.2),mul(add(front,out),0.2),mul(out,0.3),sub(add(T.joint(l.root),mul(add(out,front),0.25)),half)]; }
  track(P,l,g,x){
    const Q=P.tree,w=Math.min(1,x),u=smooth(0,1,w),p=mad(lerp(g.from,g.to.p,u),g.off,16*w*w*(1-w)*(1-w)); if (!l.arm&&!g.to.sky){ p[1]-=Math.max(0,x-1)*0.2; } const at=Q.at(l.end,l.mid),hip=Q.joint(l.root),far=sub(p,add(hip,sub(at,Q.joint(l.end)))),most=Math.max(l.arm?0.56:0.975,(g.far??0)-(l.arm?0.1:0.3)*x*g.time); P.point(l.end,at,len(far)>most?mad(p,far,most/len(far)-1):p,2e4); if (l.arm&&len(far)>most){ P.point(links[l.root].parent,hip,mad(hip,far,Math.min(0.03,len(far)-most)/len(far)),rules.lean); }
    for (const q of l.arm?[]:[[0,-0.018,0.012],[0,-0.018,-0.15],[0,-0.016,-0.235]]){ const x=Q.at(l.end,q),floor=this.soup.ray(add(x,[0,0.3,0]),[0,-1,0],0.6); if (floor&&x[1]<floor.p[1]+0.004){ P.point(l.end,x,[x[0],floor.p[1]+0.004,x[2]],4e4,[up]); } } const flatten=smooth(l.arm?0.3:0.15,l.arm?0.95:0.75,x)*(g.to.free&&l.arm?0.05:1); P.face(l.end,Q.dir(l.end,l.back),g.to.n,(l.arm?rules.palm:30)*flatten,l.arm?0.1:9); P.face(l.end,Q.dir(l.end,l.ahead),g.to.fwd,(l.arm?rules.palm*0.3:15)*flatten,l.arm?0.1:9);
  }
  go(l){ const T=this.tree,from=T.at(l.end,l.mid),to=l.mark,d=dist(from,to.p); l.mode='open'; l.hold=l.arm?[]:l.hold; if (l.arm){ const g={from,to,wait:0,u:0,time:0.3+0.45*d,far:this.length(T,l)}; let best=-9; for (const off of this.ways(l,from,to.p)){ const c=this.tryout(l,{...g,off}); if (c>best){ best=c; g.off=off; } if (c>-0.012){ break; } } g.room=best; l.path=g; l.mark=null; return; } let high=0; for (let k=1;k<8;k++){ const q=lerp(from,to.p,k/8),g=this.soup.ray(add(q,[0,0.5,0]),[0,-1,0],0.5); if (g){ high=Math.max(high,g.p[1]-q[1]); } } l.path={from,to,wait:this.t,u:0,time:0.26+0.32*d,off:[0,Math.max(0.07,(high+0.05)*1.5),0]}; l.mark=null; }
  think(H){
    const {tree:T,pose1:P}=this,Q=P.tree; for (const l of this.limbs){
      if (l.press!==null&&l.how!=='pull'){ const {p,n,sky}=this.target(l); l.mark=this.seat(l,p,n,sky); if (l.how==='step'&&this.t-l.press>rules.tap&&l.mode==='grab'){ l.mode='open'; } l.since=this.t; }
      if (l.press!==null&&l.how==='pull'&&this.t-l.press>rules.tap){ const least=l.arm?0.2:0.33,most=l.arm?0.56:rules.tall,top=0.55*(l.way==='in'?-1:l.long>most-0.04?Math.max(0.05,(most-l.long)/0.04):1); l.v=clamp(top*(l.arm?1-smooth(0.4,0.62,l.load):1),(l.v??0)-4*H,(l.v??0)+4*H); if (l.way==='out'||this.length(T,l)<l.long+0.12){ l.long=Math.min(Math.max(most,l.long),l.long+l.v*H); } if (l.long<least){ l.way='out'; } } else { l.v=0; }
      if (l.path?.wait){ if (this.ready(l)||this.t-l.path.wait>1){ l.path.wait=0; l.hold=[]; l.path.from=T.at(l.end,l.mid); l.path.far=this.length(T,l); } } else if (l.path?.done){ l.path.u=1; if (this.t-l.since>rules.relax){ l.path=null; } } else if (l.path){ l.path.u+=H/l.path.time; if (!l.arm){ this.catch(l); } if (l.arm&&(l.path.u>=1.15||l.path.u>0.5&&!l.path.to.free&&this.touching(l))){ const p=T.at(l.end,l.mid); l.path={...l.path,done:true,u:1,from:p,to:{...l.path.to,p},far:this.length(T,l)}; l.since=this.t; } else if (l.path.u>=2){ l.path=null; l.since=this.t; } }
      if (!l.arm&&l.mode==='open'&&(!l.path||l.path.u>0.55)&&l.press===null&&this.forward()&&this.t-(l.asked??-9)>rules.wait&&this.touching(l)){ l.path=null; this.grab(l); l.long=clamp(this.length(T,l),0.6,rules.tall); }
    }
    this.righten(H); if (this.t-this.still>0.5&&this.limbs.every(l=>l.press===null)){ this.swing(0,-rules.droop*H*Math.max(0,this.crown[1])); } this.find(H); const seen=this.pose1.tree.dir(part.head,[0,0,-1]),off=Math.acos(clamp(dot(seen,this.aimed),-1,1)); if (off>rules.lost){ this.aimed=norm(lerp(this.aimed,seen,Math.min(1,(off-rules.lost)/off))); this.crown=norm(onPlane(this.crown,this.aimed)); }
  }
  loose(l){ return l.mode==='open'&&!l.path&&l.press===null?this.t-l.since-rules.relax:-1; }
  xi(){ const {c,v}=this.tree.centre(),feet=this.limbs.filter(l=>this.held(l)),low=feet.length?Math.min(...feet.map(l=>l.hold[0].to[1])):c[1]-1,w=Math.sqrt(9.81/Math.max(0.25,c[1]-low)); return [c[0]+v[0]/w,c[1],c[2]+v[2]/w]; }
  lift(l){ return smooth(-0.03,0.1,dot(sub(this.xi(),this.tree.at(l.end,[0,0,-0.15])),norm(flat(this.tree.dir(l.end,[0,0,-1]))))); }
  up(l){ const q=l.hold[0]; return this.tree.at(l.end,q.at)[1]>q.to[1]+0.008; }
  catch(l){
    const g=l.path,other=this.limbs[5-l.i]; if (g.u>0.85||g.u<0.15||!this.held(other)||g.to.free){ return; } g.goal??=g.to.p; const xi=this.xi(),a=this.middle(other),w=Math.sqrt(9.81/Math.max(0.3,xi[1]-a[1])),d=flat(sub(g.goal,a)),n=norm(d),side=[-n[2],0,n[0]],grow=Math.exp(w*(1-g.u)*g.time),e=mul(flat(sub(xi,a)),1),far=Math.max(0,dot(e,n)-0.08)*grow+0.08-len(d),s=dot(e,side),wide=s-Math.sign(s)*Math.min(Math.abs(s),0.05),push=mad(mul(n,clamp(far,0,rules.catch)),side,clamp(wide*grow,-rules.catch,rules.catch)),to=add(g.goal,push);
    const next=lerp(g.to.p,to,0.2),top=this.soup.ray(add(next,[0,0.35,0]),[0,-1,0],0.7); if (top&&top.n[1]>0.76){ g.to={...g.to,p:mad(top.p,top.n,0.001),n:top.n}; }
  }
  middle(l){ return this.tree.at(l.end,[0,0,-0.075]); }
  support(){
    const feet=this.limbs.filter(l=>!l.arm&&this.held(l)); if (feet.length===0){ return null; } const go=this.limbs.find(l=>!l.arm&&(l.path||l.mark&&this.t-l.press>rules.tap)),other=go&&this.limbs[5-go.i];
    if (!go&&feet.length===1){ return this.middle(feet[0]); } if (go&&!this.held(other)){ return this.middle(feet[0]); }
    const a=this.middle(go?other:feet[0]),b=go?(go.path?go.path.to.p:go.mark.p):this.middle(feet[1]),d=flat(sub(b,a)),l2=dot(d,d),k=go?(go.path&&!go.path.wait?0.25+0.45*Math.min(1,go.path.u):Math.min(0.12,rules.lead/Math.sqrt(l2))):0.5; if (l2<0.09){ return mad(a,d,go&&!go.path?0:k); }
    const at=dot(sub(this.xi(),a),d)/l2; return mad(a,d,clamp(k,at-0.2,at+0.2));
  }
  ready(l){ const other=this.limbs[5-l.i]; if (l.arm||!this.held(l)||!this.held(other)){ return true; } const a=this.middle(other),e=flat(sub(this.xi(),a)),d=norm(flat(sub(l.path.to.p,a))),side=norm(flat(sub(this.middle(l),a))); return dot(e,d)>-0.05&&dot(e,side)>-0.05&&dot(e,side)<0.075; }
  strength(j){ const l=this.limbs[this.own[j.low]]; return l&&l.arm&&!this.held(l)?rules.gentle:tune.force; }
  borne(c){ const o=this.own[caps[c.cap].link]; return c.kind===0&&o>1&&this.held(this.limbs[o])&&caps[c.cap].link===this.limbs[o].end&&!this.up(this.limbs[o])&&c.d>0.0008; }
  held(l){ return l.hold.length>0; }
  balance(H){
    const at=this.support(); if (!at){ this.path=null; return null; } const real=this.tree.centre(),had=this.path&&dist(flat(this.path.c),flat(real.c))<0.05?this.path:real,mix=rules.trust,c=lerp(had.c,real.c,mix),v=lerp(had.v,real.v,mix),soles=this.limbs.filter(l=>this.held(l)).flatMap(l=>l.hold.filter((q,k)=>l.arm||k>0||!this.up(l)).map(q=>l.arm?[q.to[0],at[1],q.to[2]]:q.to)),mean=mul(soles.reduce(add,[0,0,0]),1/soles.length),pts=[...soles.map(q=>mad(q,sub(q,mean),rules.edge*soles.length)),...this.limbs.filter(l=>l.arm&&this.held(l)).map(l=>{ const e=flat(sub(l.hold[0].to,at)); return mad(at,e,-0.4); })],low=pts.reduce((s,p)=>s+p[1],0)/pts.length,w=Math.sqrt(9.81/Math.max(0.25,c[1]-low)),k=rules.firm;
    const xi=[c[0]+v[0]/w,c[2]+v[2]/w],hull=pts.map(q=>[q[0],q[2]]),edge=inside(hull,xi),far=Math.hypot(edge[0]-xi[0],edge[1]-xi[1]); this.sure=1-smooth(rules.edge0,rules.edge1,far); if (this.sure===0){ this.path=null; return null; } const p=inside(hull,[xi[0]+k*(xi[0]-at[0]),xi[1]+k*(xi[1]-at[2])]),a=[w*w*(c[0]-p[0]),w*w*(c[2]-p[1])]; this.seen={at,xi,p,w}; const T=this.tree,held=this.limbs.filter(l=>!l.arm&&this.held(l)),push=held.filter(l=>!this.up(l)),rise=Math.min(1,...(push.length?push:held).map(l=>{ const d=norm(sub(T.joint(l.root),T.joint(l.end))),rate=clamp((l.v??0)+(l.long-this.length(T,l))*rules.spring,-0.9,0.6); return clamp((rate-d[0]*v[0]-d[2]*v[2])/Math.max(0.3,d[1]),-1.5,0.8); })),go=this.limbs.find(l=>!l.arm&&l.path&&!l.path.wait&&l.path.u>0.4),slack=go?(rules.tall-0.025-len(sub(add(go.path.to.p,[0,0.02,0]),T.joint(go.root))))*5:9,n=[v[0]+a[0]*H,clamp(Math.min(rise,slack),had.v[1]-7*H,had.v[1]+5*H),v[2]+a[1]*H]; this.path={c:[c[0]+n[0]*H,(had.c[1]+(real.c[1]-had.c[1])*rules.sink)+n[1]*H,c[2]+n[2]*H],v:n}; return this.path.c;
  }
  find(H){
    const {tree:T,pose1:P}=this,Q=P.tree,before=Q.save(); Q.pos=T.pos.slice(); Q.rel[0]=T.rel[0].slice(); const loose=links.map((l,i)=>{ const o=this.own[i]; if (o<0){ return false; } const q=this.limbs[o],late=this.loose(q); if (late<=0){ return false; } const first=q.arm?i<=q.root:i>q.root; return first||late>(q.arm?rules.elbow:rules.hip); }); this.free=loose; this.tight=new Set();
    links.forEach((l,i)=>{ if (loose[i]){ if (l.hinge){ Q.angle[i]=T.angle[i]; } else { Q.rel[i]=T.rel[i].slice(); } } }); Q.place();
    const grabs=this.limbs.filter(l=>this.held(l)),lean=this.balance(H),_=grabs.forEach(l=>{ l.now=this.length(T,l); }),want=this.eyes=norm(lerp(this.eyes??this.gaze(),this.sight(),1-Math.exp(-H*9)));
    const begun=Q.save(); let pinned=new Set(); for (let pass=0;pass<4;pass++){
      P.begin(); const sure=lean?this.sure:0,held=sure>0,down=(1-sure)**2; P.root(T.pos,1+(grabs.length>0?300:1e6)*down); P.keep(0,T.rel[0],3+(grabs.length>0?300:1e6)*down);
      links.forEach((l,i)=>{ if (i===0){ return; } const o=this.own[i],q=this.limbs[o],now=l.hinge?begun.angle[i]:begun.rel[i]; if (loose[i]){ P.keep(i,now,1e6); return; } if (o<0){ const neck=i>7; P.keep(i,[1,0,0,0],neck?0.6:rules.straight); P.keep(i,now,neck?2:6); return; }
        const busy=q.path&&!q.path.wait||q.how==='pull'; const live=busy||this.held(q); P.keep(i,now,live?2:200); if (live){ P.keep(i,this.rest(q,i),q.arm?rules.rest:0.3); } if (l.hinge&&/shin|forearm/.test(l.name)){ P.row[l.dof]=1; P.row[links[l.parent].dof]=-1; P.put(Q.angle[l.parent]-Q.angle[i],50); } });
      joints.forEach(j=>{ if (loose[j.low]){ return; } if (j.kind==='ball'){ if (pinned.has(j)){ P.keep(j.low,Q.rel[j.low],3e4); } return; } for (const i of j.kind==='pair'?[j.low-1,j.low]:[j.low]){ const q=this.limbs[this.own[i]],[a,b]=q&&!q.arm&&/knee|shin/.test(links[i].name)&&(this.held(q)||q.path)?[rules.bent-0.03,links[i].range[1]]:links[i].range,s=Q.angle[i],g=0.03; if (s<a+g||s>b-g){ P.keep(i,clamp(s,a+g,b-g),3e4); } } });
      for (const l of this.limbs.filter(l=>!this.held(l)&&l.how==='pull'&&l.v)){ P.apart(l.end,Q.at(l.end,[0,0,0]),links[l.root].parent,Q.joint(l.root),clamp(l.long,this.length(T,l)-0.7*H,this.length(T,l)+0.7*H),2e3); }
      const pulls=grabs.some(l=>l.arm&&l.how==='pull'&&l.v); for (const l of grabs){ l.hold.forEach((q,k)=>P.point(l.end,Q.at(l.end,q.at),q.to,!l.arm&&k===0?rules.heel+rules.hold*(1-this.lift(l))**4:rules.hold)); P.apart(l.end,Q.at(l.end,[0,0,0]),links[l.root].parent,Q.joint(l.root),clamp(l.long,l.now-0.7*H,l.now+0.5*H),pulls&&l.arm?2e3:rules.legs); }
      if (lean){ P.weight(lean,(pulls?200:6e4)*sure); } if (held){ P.face(0,Q.dir(0,up),up,rules.pelvis*sure); const y=flat(this.aimed),f=norm(flat(Q.dir(0,[0,0,-1]))),turn=clamp(Math.atan2(cross(f,y)[1],dot(f,y)),-0.6,0.6)*len(y); T.angular.call(Q,P.row,0,0,0,1,0,1); P.put(turn,rules.pelvis*0.5*sure); } P.face(part.head,Q.dir(part.head,[0,0,-1]),want,20); { const r=norm(cross(want,this.crown)); P.face(part.head,Q.dir(part.head,[1,0,0]),r,6); }
      for (const l of this.limbs){ if (l.path&&!l.path.wait){ this.track(P,l,l.path,l.path.u); } }
      const x=P.solve(); for (let d=3;d<dofs;d++){ x[d]=clamp(x[d],-0.05,0.05); } Q.move(x,1); pinned=this.limit(before);
    }
    joints.forEach((j,i)=>{ const loose1=loose[j.low]||/toes|fingers|thumb/.test(j.name)&&this.own[j.low]>=0&&this.limbs[this.own[j.low]].mode==='open'&&this.loose(this.limbs[this.own[j.low]])>0||/toes/.test(j.name); if (loose1){ this.goals[i]=null; return; } const s=j.kind==='ball'?Q.rel[j.low].slice():j.kind==='pair'?(Q.angle[j.low]+Q.angle[j.low-1])/2:Q.angle[j.low]; if (this.goals[i]===null){ this.goals[i]=this.shape(j); } this.ask(i,s); });
  }
  rest(q,i){ const n=links[i].name,s=q.s; if (n.endsWith('thigh')){ return quat.exp(0.55*(1-clamp((q.long-0.5)/0.45,0,1))*2.4+0.05,-0.12*s,0.06*s); } if (n.endsWith('upper arm')){ return quat.exp(0.05,0,0.14*s); } return links[i].hinge?/knee|shin/.test(n)?rules.knee:/elbow|forearm/.test(n)?0.15:this.pose1.tree.angle[i]*0.5:[1,0,0,0]; }
  limit(before){
    const Q=this.pose1.tree; let moved=false; const hit=new Set(); joints.forEach(j=>{ if (j.kind==='pair'){ for (const i of [j.low-1,j.low]){ const [a,b]=links[i].range,x=clamp(Q.angle[i],a+0.002,b-0.002); if (x!==Q.angle[i]){ Q.angle[i]=x; moved=true; } } return; } const i=j.low,s=j.kind==='ball'?Q.rel[i]:Q.angle[i]; if (this.fits(j,s,-1e-5)){ return; } moved=true; this.tight.add(j.name); hit.add(j); if (j.kind==='hinge'){ const [a,b]=links[i].range; Q.angle[i]=clamp(s,a+0.002,b-0.002); return; } const v=quat.log(quat.mul(s,quat.back(before.rel[i]))); let lo=0,hi=1; for (let k=0;k<7;k++){ const m=(lo+hi)/2; if (this.fits(j,quat.mul(quat.exp(...mul(v,m)),before.rel[i]),-1e-5)){ lo=m; } else { hi=m; } } Q.rel[i]=quat.mul(quat.exp(...mul(v,lo)),before.rel[i]); }); if (moved){ Q.place(); } return hit;
  }
}
