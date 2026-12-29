import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,smooth,up} from '../body/vec.js';
import {Tree,links,caps,part,quat,dofs} from '../body/tree.js';
import {Body,joints} from '../body/body.js';
import {Angles,tune} from './angles.js';
import * as armKit from './arm.js';
import * as legKit from './leg.js';
import {Planner,put,kit} from './plan.js';
const {facing}=armKit;
export const rules={effort:0.5,neck:0.78,share:0.8,lead:0.15,rest:0.5,sink:4,fade:1.2,wake:6,trunk:176,throat:50,leg:150,arm:73,tap:0.18,back:0.55,mark:1.1,far:20,strong:0.75,relax:1.5,rise:2,elbow_late:0.2,aside:0.2,reach:0.6,soft:3e-4,cord:120000,deep:0.03,tight:0.003,damp:3000,renew:8,palm:16,fingers:16,thumb:16,stall:0.4,foot:35,toes:16,hip_late:0.6,stride:0.15,sag:0.03,step:0.11,steep:0.77};
export const names=['left hand','right hand','left foot','right foot'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<2.6&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; },most=f=>{ if (f(1)){ return 1; } let a=0,b=1; for (let k=0;k<9;k++){ const m=(a+b)/2; if (f(m)){ a=m; } else { b=m; } } return a; };
for (const q of spine){ q.down=far(q.j,-1,0); q.back=far(q.j,1,0); q.side=far(q.j,0,1); }
const folded=s=>{ const d=quat.turn(s,[0,-1,0]); return Math.atan2(-d[2],-d[1]); };
const hips=['left thigh','right thigh'].map(n=>({i:at(n),j:joints[at(n)]})),deep=Math.min(...hips.map(q=>far(q.j,1,0)));
const sum=(k,f)=>spine.filter(f).reduce((s,q)=>s+q[k],0),necks=q=>q.neck,trunk=q=>!q.neck;
const slack=-9,low=-sum('down',()=>true),high=sum('back',()=>true);
const split=(v,k,first,share)=>{ const N=sum(k,necks),B=sum(k,trunk),a=Math.min(v,first/share)*share,n=clamp(a+Math.max(0,v-a-B),0,N),b=Math.min(v-n,B); return q=>q[k]*(q.neck?n/N:b/B); };
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1); return facing(x,y,cross(x,y)); };
export class Person extends Angles{
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.slice(0,2).map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],keys:['blade','upper','elbow','palm'],wide:rules.aside,corners:[[-0.03,-0.032],[-0.03,0.03],[-0.09,-0.032],[-0.09,0.03]].map(([y,z])=>({at:[x,y,z],out:[x,y-0.021*Math.sign(y===-0.03?-1:1),z+0.021*Math.sign(z)]})),back:[s,0,0]}; }).concat(hips.map((hip,k)=>{ const side=k?'right':'left',s=k?1:-1,j=n=>at(side+' '+n),y=legKit.sole[1]; return {i:2+k,name:names[2+k],arm:false,s,hip,end:part[side+' foot'],root:part[side+' thigh'],shoulder:joints[j('thigh')],bars:{hip:j('thigh'),knee:j('knee'),ankle:j('ankle'),foot:j('foot'),toes:j('toes')},keys:['hip','knee','ankle','foot'],wide:rules.step,mid:legKit.sole,back:[0,1,0]}; }));
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===(l.arm?l.root-1:l.root)); if (l>=0){ return l; } } return -1; }); this.planner=new Planner(this);
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.was.fill(null); this.still=0; this.seen=this.gaze(); this.nod=this.side=0; this.lean=[0,0,0]; this.tense=1; this.strength.fill(0); this.only.fill(null); for (const l of this.limbs){ Object.assign(l,{own:l.arm?null:this.shape(l.shoulder),mode:'open',press:null,how:null,was:null,since:0,fold:slack,tapped:-9,path:null,think:null,pull:null,hold:[],mark:null}); } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  most(f){ return most(f); }
  leaning(v){ return spine.map(q=>[q.i,q.j,mul(v,q.neck?-1/3:1/7)]); }
  legs(){ return this.limbs.filter(l=>!l.arm); }
  turn(x,y){
    this.still=this.t; const [n,s]=this.real(),l=rules.lead,w=sum('side',()=>true),legs=this.legs().map(q=>[q,folded(this.shape(q.shoulder))]),ease=Math.max(...legs.map(([q,a])=>clamp(q.fold-a,0,Math.max(0,y)))),nod=this.nod+y-ease,end=Math.max(n-l,low);
    for (const [q,a] of legs){ if (y>0){ q.fold=q.fold-ease<=a?slack:q.fold-ease; } if (nod<end){ q.fold=Math.min(Math.max(q.fold,a)+end-nod,a+l,deep); } } this.nod=clamp(nod,end,Math.min(n+l,high)); this.side=clamp(this.side+x,Math.max(s-l,-w),Math.min(s+l,w));
  }
  real(){ return spine.reduce(([a,b],{j})=>{ const v=quat.log(this.shape(j)); return [a+v[0],b+v[1]]; },[0,0]); }
  bend(){ const {nod,side}=this,a=split(Math.abs(nod),nod<0?'down':'back',rules.neck,1),b=split(Math.abs(side),'side',9,rules.share); for (const [i,j,v] of this.leaning(this.lean)){ const q=spine.find(q=>q.i===i),s=k=>quat.exp((Math.sign(nod)*a(q)+v[0])*k,(Math.sign(side)*b(q)+v[1])*k,v[2]*k); this.favorite[q.i]=s(most(k=>this.fits(q.j,s(k),1e-3))); } }
  hips(){
    for (const l of this.legs()){ const i=l.bars.hip,far=l.fold-folded(l.own),limp=this.strength[i]===0; this.only[i]=null; this.favorite[i]=l.own; if (far<=0){ continue; } this.favorite[i]=quat.mul(quat.exp(far,0,0),l.own); if (limp){ this.strength[i]=rules.trunk*this.tense; this.only[i]=this.tree.dir(0,[1,0,0]); } }
  }
  look1(H){
    const g=this.gaze(); if (this.t-this.still<=rules.rest){ this.seen=g; } else if (dist(g,this.seen)>rules.sag){ this.still=this.t; }
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=(q.neck?rules.throat:rules.trunk)*this.tense; }
    if (resting){ const [n,s]=this.real(),k=Math.min(1,rules.sink*H); this.nod+=(n-this.nod)*k; this.side+=(s-this.side)*k; this.lean=mul(this.lean,1-k); } this.bend();
  }
  ahead(){ return Math.abs(this.nod)<rules.neck; }
  press(i){ const l=this.limbs[i]; l.was=l.mode; if (!l.arm&&l.mode==='grab'&&this.ahead()){ this.open(l); l.since=this.t; } l.press=this.t; l.how=l.mode==='open'?'aim':'pull'; }
  release(i){ const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; if (held<rules.tap){ this.tap(l); } else if (l.how==='aim'&&l.mark){ this.go(l,l.mark); } else if (l.how==='pull'){ this.keep(l); } l.how=l.mark=l.pull=null; }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=l.pull=null; }
  open(l){ l.mode='open'; l.hold=[]; l.path=l.think=l.pull=l.how=null; }
  tap(l){ l.since=this.t; if (l.was!=='open'){ this.open(l); l.tapped=this.t; return; } const m=this.touching(l); l.path=l.think=null; if (m){ this.grab(l,m); } else { l.mode='close'; this.keep(l); } }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),g=this.soup.nearest(p,0.03),m=g&&dot(b,g.n)>0.7?g:null; if (!l.arm){ return m&&m.n[1]>rules.steep?m:null; } const s=this.soup.strands.nearest(p,0.03); return s&&dot(b,sub(p,s.p))>-0.03&&!(m&&m.d<s.d)?s:m; }
  renew(l,H){ for (const q of l.hold){ const g=q.out&&this.soup.nearest(this.tree.at(l.end,q.out),0.12); if (g){ q.to=lerp(q.to,mad(g.p,g.n,-rules.deep),Math.min(1,rules.renew*H)); } } }
  held(l){ return l.hold.length>0; }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.path=null; this.keep(l); if (!l.arm){ l.hold=[this.nail(l,m)]; return; } if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); const s=m.strand; l.hold=l.corners.map(q=>{ const p=T.at(l.end,q.out),g=s?S.nearest(p,0.12):this.soup.nearest(p,0.12)??m; return {at:q.at,out:s?null:q.out,slack:s?0.02:Math.hypot(dist(q.at,q.out),rules.deep)-rules.tight,to:s?mad(g.p,norm(sub(p,g.p)),g.r):mad(g.p,g.n,-rules.deep)}; });
  }
  bars(h){
    super.bars(h); const {tree:T,sys,H}=this,top=rules.strong*heavy*H,used=(l,i)=>this.spent.get('hand'+l.i+i)??0; for (const l of this.limbs){ if (!l.arm||!this.held(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map((e,i)=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top-used(l,i),rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      l.rows=l.hold.map((q,i)=>{ const p=T.at(l.end,q.at),d=sub(q.to,p),long=len(d),n=mul(d,1/Math.max(long,1e-6)),k=rules.cord,soft=H*k+rules.damp,give=1/(H*soft),row=sys.add(k*(long-q.slack)/soft-give*used(l,i),-used(l,i),top-used(l,i),give); T.linear(sys.J,row*dofs,l.end,...p,...n,1); q.n=n; return [row]; }); }
  }
  contacts(h){ return this.list=super.contacts(h); }
  answer(){ const u=super.answer(); for (const c of this.list){ const i=caps[c.cap].link,l=this.limbs[this.own[i]]; if (!c.kind&&l?.arm&&i>=l.end&&this.held(l)){ l.push+=dot([c.nx,c.ny,c.nz],l.n)*this.sys.push[c.row]; } } for (const l of this.limbs){ l.rows?.forEach((r,i)=>r.forEach((q,k)=>{ const id='hand'+l.i+i; this.spent.set(id,(this.spent.get(id)??0)+this.sys.push[q]); if (l.hold[0].rope){ l.sum[k]+=this.sys.push[q]; } else { l.sum=mad(l.sum,l.hold[i].n,this.sys.push[q]); } })); } return u; }
  feel(H){ for (const l of this.limbs){ if (!l.rows){ continue; } const k=1/H/heavy; let load; if (l.hold[0].rope){ load=Math.max(...l.sum)*k; l.hold[0].to=this.tree.at(l.end,l.mid); } else { const f=mul(l.sum,k),away=mul(l.n,Math.min(0,dot(f,l.n)+l.push*k)); load=len(add(onPlane(f,l.n),away)); } l.load=load; if (load>rules.strong){ this.open(l); } } }
  target(l){
    const T=this.tree,at=T.at(l.end,l.mid),d=this.gaze(),o=mad(this.eye(),norm(cross(d,T.dir(part.head,up))),l.s*l.wide),hit=this.soup.ray(o,d,rules.far),cord=l.arm?this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)):null,v=sub(mad(o,d,cord??hit?.d??rules.far),at),long=len(v),n=mul(v,1/long),go=Math.min(long,-rules.back+rules.mark*(this.t+this.H-l.press-rules.tap)),hip=T.joint(l.root),reach=l.arm?rules.reach:legKit.most+rules.stride,s=sub(at,hip),b=dot(s,n),c=b*b-dot(s,s)+reach**2; return mad(at,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b);
  }
  seat(l,p){
    if (!l.arm){ const m=this.soup.nearest(p,0.09),n=m&&m.n[1]>rules.steep?m.n:norm(sub(this.tree.joint(l.root),p)),d=this.gaze(),f=onPlane(mad(d,this.tree.dir(part.head,up),Math.max(0,-d[1])),n); return {p:m?mad(m.p,n,0.002):p,n,fwd:len(f)>0.2?norm(f):norm(onPlane(this.tree.dir(part.head,up),n)),free:!m}; }
    const T=this.tree,S=this.soup.strands,g=this.soup.nearest(p,0.09),c=S.nearest(p,0.09),s=c&&!(g&&g.d<c.d)?c:null,m=s?null:g,out=norm(sub(p,T.joint(l.root))); if (s){ const n=norm(onPlane(mul(out,-1),s.along)),x=norm(cross(n,s.along)); return {p:mad(s.p,n,s.r+0.004),n,fwd:mul(x,Math.sign(dot(x,cross(up,n)))*l.s||1),cord:true}; }
    if (m){ return {p:mad(m.p,m.n,0.002),n:m.n,fwd:norm(onPlane(out,m.n))}; } return {p,n:T.dir(chest,[l.s,0,0]),fwd:out,free:true};
  }
  now(l){ const T=this.tree; if (!l.arm){ return {hip:T.rel[l.root].slice(),knee:(T.angle[l.root+1]+T.angle[l.root+2])/2,ankle:T.angle[l.end-1],foot:T.angle[l.end]}; } return {blade:T.angle[l.root-1],upper:T.rel[l.root].slice(),elbow:(T.angle[l.root+1]+T.angle[l.root+2])/2,palm:T.rel[l.end].slice()}; }
  chosen(l){ return Object.fromEntries(l.keys.map(k=>[k,this.favorite[l.bars[k]]])); }
  wish(l,s){ for (const k of l.keys){ this.favorite[l.bars[k]]=s[k]; } if (!l.arm){ l.own=s.hip; } }
  keep(l,list=l.keys.map(k=>l.bars[k])){ for (const i of list){ this.favorite[i]=this.shape(joints[i]); if (i===l.bars.hip){ l.own=this.favorite[i]; } } }
  inside(l,g,T=this.tree){ if (!l.arm){ const q=quat.back(T.world[0]); return {p:quat.turn(q,sub(g.p,T.at(0,[0,0,0]))),n:quat.turn(q,g.n),fwd:quat.turn(q,g.fwd)}; } const q=quat.back(T.world[chest]); return {p:quat.turn(q,sub(g.p,T.at(chest,[0,0,0]))),turn:quat.mul(q,g.turn??palmTurn(l,g.n,g.fwd))}; }
  along(g,l,goal){ const {gap,mix}=kit(l),all=[g.from,...g.vias,goal],d=all.slice(1).map((s,i)=>Math.max(0.05,gap(all[i],s))); let x=smooth(0,1,g.u)*d.reduce((a,b)=>a+b),i=0; while (i<d.length-1&&x>d[i]){ x-=d[i++]; } return mix(all[i],all[i+1],Math.min(1,x/d[i]),l); }
  go(l,to){ l.goal=to; l.think=this.planner.plan(l,to); l.path=null; l.mode='open'; }
  time(l,far){ const T=this.tree,S=T.joint(l.root),weight=links.reduce((s,k,i)=>this.own[i]===l.i?s+(k.mass??k.m)*dist(T.joint(i),S)**2:s,0); return Math.max(0.2,1.5*far/tune.pace,Math.sqrt(6*far*weight/((l.arm?rules.arm:rules.leg)*rules.effort))); }
  think(l){
    l.since=this.t; let {value,done}=l.think.next(); if (!done){ ({value,done}=l.think.next()); } if (!done){ return; } l.think=null; const {g}=value,away=value.away.filter(([x])=>x.mode==='open'&&x.press===null&&!x.path&&!x.think),time=(l,g)=>this.time(l,this.planner.long(l,g)),wait=Math.max(0,...away.map(([x,a])=>time(x,a)/2)); for (const [x,a] of away){ x.path={...a,stop:true,u:0,off:false,time:time(x,a)}; } l.path={...g,old:this.lean,done:0,u:-wait/time(l,g),off:false,time:time(l,g)};
  }
  limb(l,H){
    if (l.how==='aim'&&this.t+H-l.press>=rules.tap){ l.mark=this.seat(l,this.target(l)); } this.renew(l,H); if (l.think){ this.think(l); } if (l.path){ this.follow(l,H); } if (l.how==='pull'&&this.t-l.press>rules.tap){ this.stretch(l,H); }
    const m=!l.arm&&l.mode==='open'&&l.press===null&&!l.think&&(!l.path||l.path.off||l.path.u>=1)&&this.ahead()&&this.t-l.tapped>rules.relax?this.touching(l):null; if (m){ this.grab(l,m); }
    const age=l.path||l.pull?-1:this.t-l.since-rules.relax,late={elbow:l.arm?rules.elbow_late:0,palm:rules.elbow_late,fingers:rules.elbow_late,thumb:rules.elbow_late,hip:rules.hip_late}; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(late[k]??0)||!l.arm&&this.held(l)&&/ankle|foot|toes/.test(k); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?0:rules[k]??(l.arm?rules.arm:rules.leg); }
  }
  follow(l,H){
    const g=l.path; g.u+=H/g.time; if (g.lean){ const s=smooth(0,1,g.u); this.lean=mad(this.lean,sub(g.lean,g.old),s-g.done); g.done=s; } g.off||=!this.touching(l); if (g.u<1){ l.since=this.t; } if (!g.stop){ const goal=this.inside(l,g.to),q=[0,-1,1].map(k=>{ const w=g.w+k*tune.pace*H,s=kit(l).solve(l,goal,w,g.b); return {w,s,c:s.miss*20+s.twist}; }).reduce((a,b)=>b.c<a.c-1e-3?b:a); g.w=q.w; g.s=q.s; } this.wish(l,this.along(g,l,g.s)); if (l.arm){ this.favorite[l.bars.fingers]=g.to?.cord?1.2:0.05; this.favorite[l.bars.thumb]=g.to?.cord?0.6:0; } else { this.favorite[l.bars.toes]=0; } g.there||=!!g.to&&dist(this.tree.at(l.end,l.mid),g.to.p)<0.02; if (this.t-l.since>rules.relax){ l.path=null; }
  }
  nail(l,m){
    const T=this.tree,e=l.end,L=links,bend=(q,i,a)=>quat.mul(q,quat.exp(...mul(L[i].hinge,a))),fit=(x,[a,b])=>clamp(x,a,b),back=norm(onPlane(T.dir(e,[0,0,1]),up)),shin=facing(cross(up,back),up,back),u=quat.turn(quat.back(shin),m.n),pitch=fit(Math.atan2(u[2],u[1]),L[e-1].range),q0=bend(shin,e-1,pitch),v=quat.turn(quat.back(q0),m.n),roll=fit(-L[e].hinge[2]*Math.atan2(v[0],v[1]),L[e].range),q=bend(q0,e,roll); let p=sub(m.p,quat.turn(q,l.mid));
    for (let k=0;k<3;k++){ let low=0.003; for (const c of caps){ if (c.link<e||c.link>e+1){ continue; } for (const s of [0,0.5,1]){ const x=add(p,quat.turn(q,add(c.link>e?L[e+1].at:[0,0,0],lerp(c.a,c.b,s)))),g=this.soup.nearest(x,0.1); if (g){ low=Math.min(low,dot(sub(x,g.p),g.n)-c.r); } } } p=mad(p,m.n,0.003-low); }
    return {u:0,from:{p:T.joint(e),q:T.world[e].slice(),turns:[T.angle[e-1],T.angle[e],T.angle[e+1]]},to:{p,q,turns:[pitch,roll,0]}};
  }
  nailed(l,H){
    const T=this.tree,e=l.end,i=l.root+2,g=l.hold[0],real=()=>({p:T.joint(e-1),q:T.world[i].slice(),turns:[e-1,e,e+1].map(k=>[k,T.angle[k]])}); g.at??=real(); if (g.next&&this.off(i,g.next).every(x=>Math.abs(x)<1e-3)){ g.at=g.next; g.u=g.v; } g.next=null; if (g.u<1){ g.v=Math.min(1,g.u+H/rules.rise); g.next=this.shin(l,g,smooth(0,1,g.v)); } return {i,at:g.at,next:g.next};
  }
  shin(l,{from,to},s){
    const e=l.end,L=links,bend=(q,i,a)=>quat.mul(q,quat.exp(...mul(L[i].hinge,a))),turns=from.turns.map((a,k)=>a+(to.turns[k]-a)*s),foot=quat.mul(from.q,quat.exp(...mul(quat.log(quat.mul(quat.back(from.q),to.q)),s))),ankle=bend(foot,e,-turns[1]),q=bend(ankle,e-1,-turns[0]),p=sub(lerp(from.p,to.p,s),quat.turn(ankle,L[e].at)); return {p,q,turns:turns.map((a,k)=>[e-1+k,a])};
  }
  bow(l,H,most,least){ const T=this.tree,a=(T.angle[l.root+1]+T.angle[l.root+2])/2,g=l.pull,lead=rules.lead/2; g.a=clamp(g.a-g.way*tune.pace/2*H,Math.max(least,a-lead),Math.min(most,a+lead)); if (g.way<0){ if (a>(g.best??-9)+0.02){ g.best=a; g.stall=0; } else { g.stall+=H; } if (g.stall>rules.stall){ g.way=1; } } return g.a; }
  stretch(l,H){
    l.since=this.t;
    const T=this.tree,real=(T.angle[l.root+1]+T.angle[l.root+2])/2; if (!l.arm){ l.pull??={a:real,way:-1,stall:0}; const a=this.bow(l,H,legKit.bent,legKit.straight),w=tune.pace*H; this.favorite[l.bars.knee]=a; l.own=quat.mul(quat.exp(clamp(deep*legKit.lean(a)/legKit.lean(legKit.bent)-folded(l.own),-w,w),0,0),l.own); return; }
    const {solve,mix,gap,reach,swivels}=armKit,q=quat.back(T.world[chest]),S=T.joint(l.root),W=T.joint(l.end),d=quat.turn(q,sub(W,S)),turn=T.world[l.end],spot=long=>({p:add(add(S,quat.turn(T.world[chest],mul(l.pull.d,long))),quat.turn(turn,l.mid)),turn}); if (!l.pull){ l.pull={d:norm(d),a:real,way:-1,stall:0}; const b=T.angle[l.root-1]; l.pull.b=b; const mid=this.inside(l,spot(0.3)),now=this.now(l),Q=this.trial,hand=T.at(l.end,l.mid); l.pull.w=swivels.map(w=>{ const s=solve(l,mid,w,b),e=s.elbowAt; Q.load(T.save()); put(Q,l,s); Q.pos=add(Q.pos,sub(hand,Q.at(l.end,l.mid))); Q.place(); return {w,c:(this.planner.free(Q,l,s)?0:9)+s.miss*6+s.twist*1.5+dist(e,[l.s*0.2,-0.2,0.02])*4+gap(now,s)*0.2}; }).sort((a,b)=>a.c-b.c)[0].w; }
    const goal=solve(l,this.inside(l,spot(reach(this.bow(l,H,1.26,0.045)))),l.pull.w,l.pull.b),was=this.chosen(l); this.wish(l,mix(was,goal,Math.min(1,tune.pace*H/Math.max(1e-6,gap(was,goal))),l));
  }
  step(H){ this.look1(H); this.H=H; for (const l of this.limbs){ this.limb(l,H); l.sum=[0,0,0]; l.push=0; } this.hips(); this.frozen=this.legs().filter(l=>this.held(l)).map(l=>this.nailed(l,H)); super.step(H); this.t+=H; this.feel(H); }
}
export {spine};
