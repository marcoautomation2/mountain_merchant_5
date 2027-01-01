import {atan2,add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,smooth,facing,up} from '../body/vec.js';
import {Tree,links,caps,part,quat,dofs} from '../body/tree.js';
import {Body,joints} from '../body/body.js';
import {tilt,quick} from '../body/nail.js';
import * as foot from './foot.js';
import {Angles,tune} from './angles.js';
import * as armKit from './arm.js';
import * as legKit from './leg.js';
import {Planner,put,kit} from './plan.js';
export const own=['t','still','seen','curl','lean','stuck','chest','tense','favorite','strength','was','lift'];
export const rules={effort:0.5,lead:0.15,slow:0.2,level:4,unbend:0.5,rest:0.5,sink:4,fade:1.2,wake:6,trunk:176,throat:50,leg:150,knee:300,bears:0.75,arm:73,tap:0.18,near:0.1,back:0.55,mark:1.1,far:20,strong:0.75,relax:1.5,elbow_late:0.2,aside:0.2,reach:0.65,soft:3e-4,cord:120000,deep:0.03,tight:0.003,damp:3000,renew:8,palm:16,fingers:16,thumb:16,stall:0.4,sweep:1.5,foot:35,toes:16,hip_late:0.6,stride:0.15,sag:0.03,step:0.11,steep:0.77};
export const names=['left hand','right hand','left foot','right foot'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<2.6&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; },most=f=>{ if (f(1)){ return 1; } let a=0,b=1; for (let k=0;k<9;k++){ const m=(a+b)/2; if (f(m)){ a=m; } else { b=m; } } return a; };
const folded=s=>{ const d=quat.turn(s,[0,-1,0]); return Math.atan2(-d[2],-d[1]); };
const hips=['left thigh','right thigh'].map(n=>({i:at(n),j:joints[at(n)]})),deep=Math.min(...hips.map(q=>far(q.j,1,0)));
const abs=norm([0,1,0.5]),flat=(v,g)=>mad(v,g,-dot(v,g));
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1); return facing(x,y,cross(x,y)); };
export class Person extends Angles{
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.slice(0,2).map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],keys:['blade','upper','elbow','palm'],wide:rules.aside,corners:[[-0.03,-0.032],[-0.03,0.03],[-0.09,-0.032],[-0.09,0.03]].map(([y,z])=>({at:[x,y,z],out:[x,y-0.021*Math.sign(y===-0.03?-1:1),z+0.021*Math.sign(z)]})),back:[s,0,0]}; }).concat(hips.map((hip,k)=>{ const side=k?'right':'left',s=k?1:-1,j=n=>at(side+' '+n),y=legKit.sole[1]; return {i:2+k,name:names[2+k],arm:false,s,hip,end:part[side+' foot'],root:part[side+' thigh'],shoulder:joints[j('thigh')],bars:{hip:j('thigh'),knee:j('knee'),ankle:j('ankle'),foot:j('foot'),toes:j('toes')},keys:['hip','knee','ankle','foot'],wide:rules.step,mid:legKit.sole,corners:[[-0.03,0],[0.03,0],[-0.042,-0.15],[0.042,-0.15]].map(([x,z])=>({at:[x,y,z],out:[x+0.021*Math.sign(x),y,z+(z<0?-0.021:0.021)]})),back:[0,1,0]}; }));
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===(l.arm?l.root-1:l.root)); if (l>=0){ return l; } } return -1; }); this.planner=new Planner(this);
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.lift=null; this.was.fill(null); this.still=0; this.seen=this.gaze(); this.curl=spine.map(()=>[0,0,0]); this.lean=[0,0,0]; this.stuck=[0,1,2].map(()=>({t:0,time:0})); this.chest=null; this.tense=1; this.strength.fill(0); for (const l of this.limbs){ Object.assign(l,{own:l.arm?null:this.shape(l.shoulder),mode:'open',press:null,how:null,was:null,since:0,abs:null,open:null,path:null,think:null,pull:null,hold:[],mark:null}); } for (const l of this.legs()){ const m=this.touching(l); if (m){ this.grab(l,m); l.abs={to:this.shape(l.shoulder),part:1}; l.open=this.knee(l); } } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  most(f){ return most(f); }
  get carry(){ return rules.knee*rules.bears; }
  leaning(v){ return spine.map(q=>[q.i,q.j,mul(v,q.neck?-1/3:1/7)]); }
  legs(){ return this.limbs.filter(l=>!l.arm); }
  turn(x,y){
    this.still=this.t; const T=this.tree,V=this.leaning(this.lean).map(q=>q[2]),pelvis=T.world[0],up0=[0,1,0],chain=()=>this.chain(),move=(i,d)=>this.move(i,d),{W,head}=chain(),top=quat.turn(head,up0),ask=add(mul(top,x),mul(quat.turn(head,[1,0,0]),y)),size=len(ask); if (size<1e-9){ return; }
    const lead=(q,v)=>{ const k=dot(v,top); return add(mul(abs,k),quat.turn(quat.back(q),mad(v,top,-k))); },local=(i,w,v)=>spine[i].neck?quat.turn(quat.back(w),v):lead(w,v);
    let e=[0,0,0]; this.curl.forEach((r,i)=>{ const v=norm(local(i,W[i],mul(ask,1/size))),d=mul(mad(r,v,-dot(r,v)),-Math.min(0.1,0.4*size)); e=mad(e,quat.turn(W[i],d),move(i,d)); });
    const task=sub(ask,flat(e,quat.turn(head,[0,0,-1]))),way=norm(task),pass=(k,left,lag,speed,give)=>{ const s=this.stuck[k],dt=this.t-s.t; s.time=clamp(s.time+(lag<0.9*rules.lead||speed>rules.slow?-dt:dt),0,rules.stall); s.t=this.t; const go=clamp(rules.lead-lag,0,left),stuck=s.time/rules.stall; return go-give(go)+(left-go)*stuck; }; let left=len(task);
    const busy=this.limbs.some(l=>l.think||l.path&&(l.path.u<1||l.take)||l.pull&&this.t-l.since<rules.stall),hip=norm(lead(pelvis,way)),legs=this.legs(),turn=quat.turn(pelvis,hip);
    const hold=()=>{ for (const l of legs){ l.abs??={to:this.shape(l.shoulder)}; l.abs.part=1; } },lags=()=>legs.map(l=>dot(this.left(l),hip)),pull=a=>{ hold(); for (const l of legs){ l.open??=this.knee(l); } return pass(2,a,Math.min(...lags()),Math.max(...legs.map(l=>-this.speed(l.shoulder,turn))),go=>{ for (const l of legs){ const more=clamp(rules.lead-dot(this.left(l),hip),0,go); this.swing(l,mul(hip,-more)); } return go; }); };
    const spread=(neck,undo)=>{
      const all=left,set=spine.map((q,i)=>i).filter(i=>spine[i].neck===neck),{W}=chain(),lag=set.reduce((s,i)=>s+dot(quat.turn(W[i],sub(add(this.curl[i],V[i]),quat.log(this.shape(spine[i].j)))),way),0),speed=set.reduce((s,i)=>s+this.speed(spine[i].j,way),0);
      left=pass(neck?0:1,all,lag,speed,go=>{ let done=0,open=set; for (let k=0;k<4&&go-done>1e-6&&open.length;k++){ const {W}=chain(),parts=open.map(i=>{ const v=local(i,W[i],way); return {i,v,c:dot(quat.turn(W[i],v),way),x:undo?Math.max(0,-dot(this.curl[i],v)/dot(v,v)):1}; }),all=parts.reduce((s,q)=>s+q.x*q.c,0); if (all<1e-6){ break; } const k=(go-done)/all,f=Math.min(undo?1:go-done,k); open=parts.filter(q=>{ const u=move(q.i,mul(q.v,q.x*f)); done+=u*q.x*f*q.c; return u>0.5; }).map(q=>q.i); } return Math.min(done,go); }); if (undo&&!neck&&left<all/2){ hold(); }
    },straight=()=>{ const p=quat.turn(pelvis,up0),up=atan2(cross(turn,p)[1],p[1]-turn[1]*dot(turn,p)),fold=legs.reduce((s,l)=>s+Math.max(0,quat.log(this.shape(l.shoulder))[0])*hip[0]/2,0),a=clamp(Math.min(up,fold)-(legs.every(l=>l.abs)?Math.min(...lags()):0),0,left); if (a>0){ left+=pull(a)-a; } };
    for (const f of busy?[()=>spread(true,true),()=>spread(true,false)]:[()=>spread(true,true),()=>spread(false,true),()=>spread(true,false),straight,()=>spread(false,false),()=>{ left=pull(left); }]){ if (left>=1e-6){ f(); } }
    for (const l of legs){ const a=this.knee(l),was=l.open??a; if (left>=1e-6&&!busy&&l.mode==='open'){ l.open=Math.min(was,Math.max(legKit.straight,a-rules.lead/2,was-left/2)); } }
    if (!busy){ this.unbend(rules.unbend*size); } const g=quat.turn(chain().head,[0,0,-1]); this.tip(mul(cross(way,g),dot(g,way))); this.level(rules.level*size,true);
  }
  settle(){ if (len(this.lean)>0&&!this.limbs.some(l=>l.think||l.path?.u<1)){ this.curl=this.bent(); this.lean=[0,0,0]; } }
  chain(){ const V=this.leaning(this.lean); let q=this.tree.world[0]; const W=spine.map((s,i)=>{ const w=q; q=quat.mul(q,quat.exp(...add(this.curl[i],V[i][2]))); return w; }); return {W,head:q}; }
  move(i,d){ const r=this.curl[i],v=this.leaning(this.lean)[i][2],u=most(u=>this.fits(spine[i].j,quat.exp(...add(mad(r,d,u),v)),1e-3)); this.curl[i]=mad(r,d,u); return u; }
  level(far,roll){
    const {head}=this.chain(),axis=k=>quat.turn(head,k),top=axis([0,1,0]),tilt=cross(top,up),side=axis([1,0,0]),turn=roll?mul(axis([0,0,-1]),side[1]):mul(norm(tilt),atan2(len(tilt),top[1])),size=len(turn),go=Math.min(size,far*Math.max(0,top[1])); if (go<1e-6){ return; }
    this.tip(mul(turn,go/size));
  }
  unbend(far){
    const T=this.tree,legs=this.legs(),line=norm(sub(T.joint(spine.find(q=>q.neck).j.low),T.joint(0))),high=Math.max(0,line[1]),bent=(r,i)=>spine[i].neck?0:Math.max(0,r[0]),all=this.curl.reduce((s,r,i)=>s+bent(r,i),0),go=Math.min(all,far*high,rules.lead-Math.max(0,...legs.map(l=>l.abs?this.left(l)[0]:0))); if (!(go>1e-6)){ return; }
    const from=this.chain().head; this.curl=this.curl.map((r,i)=>[r[0]-bent(r,i)*go/all,r[1],r[2]]); const d=quat.turn(quat.back(T.world[0]),quat.log(quat.mul(from,quat.back(this.chain().head))));
    for (const l of legs){ l.abs??={to:this.shape(l.shoulder),part:0}; l.abs.part=Math.max(l.abs.part,high); l.open??=this.knee(l); this.swing(l,mul(d,-1)); }
  }
  swing(l,v){ if (this.lift&&this.held(l)){ this.lift.mouse+=v[0]/this.legs().filter(l=>this.held(l)).length; } const q=quat.exp(...v); l.abs.to=quat.mul(q,l.abs.to); const e=this.left(l); l.abs.to=quat.mul(quat.exp(...mul(e,-Math.min(1,rules.lead/Math.max(1e-9,len(e))))),this.shape(l.shoulder)); l.own=quat.mul(q,l.own); }
  tip(v){ const {W}=this.chain(); spine.forEach((q,i)=>{ if (q.neck){ this.move(i,quat.turn(quat.back(W[i]),mul(v,1/3))); } }); }
  speed(j,v){ const d=links[j.low].dof,w=this.tree.V; return w[d]*v[0]+w[d+1]*v[1]+w[d+2]*v[2]; }
  knee(l){ return this.shape(joints[l.bars.knee]); }
  left(l){ return mul(quat.log(quat.mul(l.abs.to,quat.back(this.shape(l.shoulder)))),-1); }
  bent(){ return this.leaning(this.lean).map(([,j,v],n)=>{ const r=add(this.curl[n],v); return mul(r,most(k=>this.fits(j,quat.exp(...mul(r,k)),1e-3))); }); }
  bend(){ this.bent().forEach((r,n)=>{ this.favorite[spine[n].i]=quat.exp(...r); }); }
  hips(){
    const led=l=>this.limbs.some(q=>q.path?.stand?.i===l.i);
    for (const l of this.legs()){ const k=l.bars.knee,low=led(l); if (l.mode!=='open'){ if (low&&l.open!==null){ this.favorite[k]=l.open; } } else if (l.open!==null&&!l.path&&!l.pull&&(l.open<this.favorite[k]||low)){ this.favorite[k]=l.open; if (this.strength[k]===0){ this.strength[k]=rules.knee*this.tense*l.abs.part; } } }
    for (const l of this.legs()){ const i=l.bars.hip; this.favorite[i]=l.abs?l.abs.to:l.own; const bar=l.mode!=='open'; if (l.abs&&(bar||this.strength[i]===0||led(l))){ this.strength[i]=Math.max(bar?rules.leg:0,rules.trunk*this.tense*l.abs.part); } }
  }
  look1(H){
    const now=this.tree.world[chest].slice(),turned=len(quat.log(quat.mul(now,quat.back(this.chest??now)))); this.chest=now; if (this.still<this.t){ this.level(rules.level/2*turned*this.tense,false); }
    const g=this.gaze(); if (this.t-this.still<=rules.rest){ this.seen=g; } else if (dist(g,this.seen)>rules.sag){ this.still=this.t; }
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=(q.neck?rules.throat:rules.trunk)*this.tense; }
    if (resting){ const k=Math.min(1,rules.sink*H); this.curl=this.curl.map((r,i)=>lerp(r,quat.log(this.shape(spine[i].j)),k)); this.lean=mul(this.lean,1-k); for (const l of this.legs()){ if (this.tense<0.05){ l.own=l.mode!=='open'&&l.abs?l.abs.to:l.own; l.abs=l.open=null; } if (l.abs&&l.mode==='open'){ l.abs.to=quat.mul(quat.exp(...mul(this.left(l),k)),l.abs.to); } if (l.open!==null){ l.open+=(this.knee(l)-l.open)*k; } } } this.bend();
  }
  press(i){ const l=this.limbs[i]; l.was=l.mode; l.press=this.t; l.how=l.mode==='open'?'aim':'pull'; l.from=l.level; }
  release(i){ const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; if (held<rules.tap){ this.tap(l); } else if (l.how==='aim'&&l.mark){ this.go(l,l.mark); } else if (l.how==='pull'){ this.extend(l,l.level,true); } l.how=l.mark=null; }
  real(l){ return (this.tree.angle[l.root+1]+this.tree.angle[l.root+2])/2; }
  level(l,a=this.real(l)){ const {long,least,most}=kit(l); return clamp((long(a)-least)/(most-least),0,1); }
  extend(l,level,whole=false){ const {fold,least,most}=kit(l),a=this.real(l); l.since=this.t; l.level=level; l.pull={to:fold(least+(most-least)*level),a,best:9,whole,turn:quat.mul(quat.back(this.tree.world[chest]),this.tree.world[l.end])}; if (l.arm){ this.swivel(l); } else if (whole&&this.held(l)){ l.hold[0].lead=0; } }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=null; }
  open(l){ l.mode='open'; l.hold=[]; l.path=l.think=l.pull=l.how=null; }
  tap(l){ l.since=this.t; if (l.was!=='open'){ this.open(l); return; } const m=this.touching(l),g=m??this.around(l); l.path=l.think=null; if (m){ this.grab(l,m); } else if (g){ this.take(l,g.p,0); } else { l.mode='close'; this.keep(l); this.extend(l,this.level(l)); } }
  around(l){ const p=this.tree.at(l.end,l.mid),g=this.soup.nearest(p,rules.near),s=l.arm?this.soup.strands.nearest(p,rules.near):null; return s&&!(g&&g.d<s.d)?s:g&&(l.arm||g.n[1]>rules.steep)?g:null; }
  take(l,p,n){ const d=sub(this.tree.joint(l.root),p),way=norm([d[0],0,d[2]]); this.go(l,this.seat(l,mad(p,way,0.05*n))); l.take={p,n}; }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),g=this.soup.nearest(p,0.03),m=g&&dot(b,g.n)>0.7?g:null; if (!l.arm){ return m&&m.n[1]>rules.steep?m:null; } const s=this.soup.strands.nearest(p,0.03); return s&&dot(b,sub(p,s.p))>-0.03&&!(m&&m.d<s.d)?s:m; }
  renew(l,H){ for (const q of l.hold){ const g=q.out&&this.soup.nearest(this.tree.at(l.end,q.out),0.12); if (g){ q.to=lerp(q.to,mad(g.p,g.n,-rules.deep),Math.min(1,rules.renew*H)); } } }
  held(l){ return l.hold.length>0; }
  tied(l){ return this.held(l)&&(l.arm||foot.tied); }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.take=null; l.path=l.think=null; this.keep(l); this.extend(l,this.level(l)); if (!l.arm){ l.hold=foot.grab(this,l,m); return; } if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.hold=this.tie(l,m);
  }
  tie(l,m){
    const T=this.tree,S=this.soup.strands,s=m.strand; l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); return l.corners.map(q=>{ const p=T.at(l.end,q.out),g=s?S.nearest(p,0.12):this.soup.nearest(p,0.12)??m; return {at:q.at,out:s?null:q.out,slack:s?0.02:Math.hypot(dist(q.at,q.out),rules.deep)-rules.tight,to:s?mad(g.p,norm(sub(p,g.p)),g.r):mad(g.p,g.n,-rules.deep)}; });
  }
  bars(h){
    super.bars(h); this.lifts=foot.lift(this,h); const {tree:T,sys,H}=this,top=rules.strong*heavy*H,used=(l,i)=>this.spent.get('hand'+l.i+i)??0; for (const l of this.limbs){ if (!this.tied(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map((e,i)=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top-used(l,i),rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      l.rows=l.hold.map((q,i)=>{ const p=T.at(l.end,q.at),d=sub(q.to,p),long=len(d),n=mul(d,1/Math.max(long,1e-6)),k=rules.cord,soft=H*k+rules.damp,give=1/(H*soft),row=sys.add(k*(long-q.slack)/soft-give*used(l,i),-used(l,i),top-used(l,i),give); T.linear(sys.J,row*dofs,l.end,...p,...n,1); q.n=n; return [row]; }); }
  }
  contacts(h){ return this.list=super.contacts(h); }
  answer(){ const u=super.answer(); this.lifts.forEach((r,k)=>{ this.spentLift[k]+=this.sys.push[r]; }); for (const c of this.list){ const i=caps[c.cap].link,l=this.limbs[this.own[i]]; if (!c.kind&&l&&this.tied(l)){ l.push+=dot([c.nx,c.ny,c.nz],l.n)*this.sys.push[c.row]; } } for (const l of this.limbs){ l.rows?.forEach((r,i)=>r.forEach((q,k)=>{ const id='hand'+l.i+i; this.spent.set(id,(this.spent.get(id)??0)+this.sys.push[q]); if (l.hold[0].rope){ l.sum[k]+=this.sys.push[q]; } else { l.sum=mad(l.sum,l.hold[i].n,this.sys.push[q]); } })); } return u; }
  feel(H){ for (const l of this.limbs){ if (!l.rows){ continue; } const k=1/H/heavy; let load; if (l.hold[0].rope){ load=Math.max(...l.sum)*k; l.hold[0].to=this.tree.at(l.end,l.mid); } else { const f=mul(l.sum,k),away=mul(l.n,Math.min(0,dot(f,l.n)+l.push*k)); load=len(add(onPlane(f,l.n),away)); } l.load=load; if (l.arm&&load>rules.strong){ this.open(l); } } }
  target(l){
    const T=this.tree,at=T.at(l.end,l.mid),d=this.gaze(),o=mad(this.eye(),norm(cross(d,T.dir(part.head,up))),l.s*l.wide),hit=this.soup.ray(o,d,rules.far),cord=l.arm?this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)):null,hip=T.joint(l.root),reach=l.arm?rules.reach:legKit.most+rules.stride,e=sub(o,hip),k=dot(e,d),end=-k+Math.sqrt(Math.max(0,k*k-dot(e,e)+reach**2)),v=sub(mad(o,d,Math.min(cord??hit?.d??rules.far,l.arm?end:rules.far)),at),long=len(v),n=mul(v,1/long),go=Math.min(long,-rules.back+rules.mark*(this.t+this.H-l.press-rules.tap)),s=sub(at,hip),b=dot(s,n),c=b*b-dot(s,s)+reach**2; return mad(at,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b);
  }
  seat(l,p){
    if (!l.arm){ const m=this.soup.nearest(p,0.09),n=m&&m.n[1]>rules.steep?m.n:norm(sub(this.tree.joint(l.root),p)),d=this.gaze(),f=onPlane(mad(d,this.tree.dir(part.head,up),Math.max(0,-d[1])),n); return {p:m?mad(m.p,n,0.002):p,n,fwd:len(f)>0.2?norm(f):norm(onPlane(this.tree.dir(part.head,up),n)),free:!m}; }
    const T=this.tree,S=this.soup.strands,g=this.soup.nearest(p,0.09),c=S.nearest(p,0.09),s=c&&!(g&&g.d<c.d)?c:null,m=s?null:g,out=norm(sub(p,T.joint(l.root))); if (s){ const n=norm(onPlane(mul(out,-1),s.along)),x=norm(cross(n,s.along)); return {p:mad(s.p,n,s.r+0.004),n,fwd:mul(x,Math.sign(dot(x,cross(up,n)))*l.s||1),cord:true}; }
    if (m){ return {p:mad(m.p,m.n,0.002),n:m.n,fwd:norm(onPlane(out,m.n))}; } return {p,n:T.dir(chest,[l.s,0,0]),fwd:out,free:true};
  }
  now(l){ const T=this.tree; if (!l.arm){ return {hip:T.rel[l.root].slice(),knee:(T.angle[l.root+1]+T.angle[l.root+2])/2,ankle:T.angle[l.end-1],foot:T.angle[l.end]}; } return {blade:T.angle[l.root-1],upper:T.rel[l.root].slice(),elbow:(T.angle[l.root+1]+T.angle[l.root+2])/2,palm:T.rel[l.end].slice()}; }
  chosen(l){ return Object.fromEntries(l.keys.map(k=>[k,this.favorite[l.bars[k]]])); }
  wish(l,s){ for (const k of l.keys){ this.favorite[l.bars[k]]=s[k]; } if (!l.arm){ l.own=s.hip; if (l.abs){ l.abs.to=s.hip; } } }
  keep(l,list=l.keys.map(k=>l.bars[k])){ for (const i of list){ this.favorite[i]=this.shape(joints[i]); if (i===l.bars.hip){ l.own=this.favorite[i]; if (l.abs&&l.mode!=='open'){ l.abs.to=l.own; } } } }
  inside(l,g,T=this.tree){ if (!l.arm){ const q=quat.back(T.world[0]); return {p:quat.turn(q,sub(g.p,T.at(0,[0,0,0]))),n:quat.turn(q,g.n),fwd:quat.turn(q,g.fwd)}; } const q=quat.back(T.world[chest]); return {p:quat.turn(q,sub(g.p,T.at(chest,[0,0,0]))),turn:quat.mul(q,g.turn??palmTurn(l,g.n,g.fwd))}; }
  along(g,l,goal){ const {gap,mix}=kit(l),all=[g.from,...g.vias,goal],d=all.slice(1).map((s,i)=>Math.max(0.05,gap(all[i],s))); let x=smooth(0,1,g.u)*d.reduce((a,b)=>a+b),i=0; while (i<d.length-1&&x>d[i]){ x-=d[i++]; } return mix(all[i],all[i+1],Math.min(1,x/d[i]),l); }
  go(l,to){ l.goal=to; l.think=this.planner.plan(l,to); l.path=null; l.take=null; l.mode='open'; }
  time(l,far){ const T=this.tree,S=T.joint(l.root),weight=links.reduce((s,k,i)=>this.own[i]===l.i?s+(k.mass??k.m)*dist(T.joint(i),S)**2:s,0); return Math.max(0.2,1.5*far/tune.pace,Math.sqrt(6*far*weight/((l.arm?rules.arm:rules.leg)*rules.effort))); }
  think(l){
    l.since=this.t; let {value,done}=l.think.next(); if (!done){ ({value,done}=l.think.next()); } if (!done){ return; } l.think=null; const {g}=value; if (l.take&&l.take.n<4&&(!g||g.stop||g.s.miss>0.02)){ this.take(l,l.take.p,l.take.n+1); return; } if (!g){ return; } const away=value.away.filter(([x])=>x.mode==='open'&&x.press===null&&!x.path&&!x.think),time=(l,g)=>this.time(l,this.planner.long(l,g)),wait=Math.max(0,...away.map(([x,a])=>time(x,a)/2)); for (const [x,a] of away){ x.path={...a,stop:true,u:0,time:time(x,a)}; } const o=l.arm?null:this.legs().find(o=>o!==l&&this.held(o)),low=o&&g.low,shift=low?Math.abs(low.lead-(o.hold[0].lead??0)+2*(low.knee-this.knee(o))*tilt):0,long=Math.max(time(l,g),shift>0.01?quick(shift):0); l.path={...g,old:this.lean,done:0,stand:o&&{i:o.i,from:o.abs?.to??this.shape(o.shoulder),hip:this.planner.pose(this.trial,l,g.lean,g.low).rel[o.root].slice(),open:o.open??this.knee(o),low:g.low,lead:o.hold[0].lead??0},u:-wait/long,time:long};
  }
  limb(l,H){
    if (l.how&&this.t-l.since<=rules.relax){ l.since=this.t; } if (l.how==='aim'&&this.t+H-l.press>=rules.tap){ l.mark=this.seat(l,this.target(l)); } this.renew(l,H); if (l.think){ this.think(l); } if (l.path){ this.follow(l,H); } if (l.take){ const m=this.touching(l); if (m){ this.grab(l,m); } if (!l.path&&!l.think){ l.take=null; } } if (l.how==='pull'&&this.t-l.press>rules.tap){ l.level=(1-Math.cos(Math.acos(1-2*l.from)+Math.PI*(this.t-l.press-rules.tap)/rules.sweep))/2; } if (l.pull){ this.stretch(l,H); }
    const age=l.path||l.mode!=='open'?-1:this.t-l.since-rules.relax,late={elbow:l.arm?rules.elbow_late:0,palm:rules.elbow_late,fingers:rules.elbow_late,thumb:rules.elbow_late,hip:rules.hip_late}; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(late[k]??0)||!l.arm&&this.held(l)&&/ankle|foot|toes/.test(k); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?0:rules[k]??(l.arm?rules.arm:rules.leg); }
  }
  follow(l,H){
    const g=l.path; g.u+=H/g.time; if (g.lean){ const s=smooth(0,1,g.u); const by=mul(sub(g.lean,g.old),s-g.done); this.lean=add(this.lean,by); g.done=s; this.still=this.t; const w=g.stand,o=w&&this.limbs[w.i]; if (o&&this.held(o)){ o.abs={to:quat.mul(w.from,quat.exp(...mul(quat.log(quat.mul(quat.back(w.from),w.hip)),s))),part:1}; o.open??=w.open; if (w.low){ o.open=w.open+(w.low.knee-w.open)*s; this.extend(o,this.level(o,o.open)); } o.hold[0].lead=w.lead+((w.low?.lead??0)-w.lead)*s; } } if (g.u<1){ l.since=this.t; } if (!g.stop){ const goal=this.inside(l,g.to),q=[0,-1,1].map(k=>{ const w=g.w+k*tune.pace*H,s=kit(l).solve(l,goal,w,g.b); return {w,s,c:s.miss*20+s.twist}; }).reduce((a,b)=>b.c<a.c-1e-3?b:a); g.w=q.w; g.s=q.s; } this.wish(l,this.along(g,l,g.s)); if (l.arm){ this.favorite[l.bars.fingers]=g.to?.cord?1.2:0.05; this.favorite[l.bars.thumb]=g.to?.cord?0.6:0; } else { this.favorite[l.bars.toes]=0; } g.there||=!!g.to&&dist(this.tree.at(l.end,l.mid),g.to.p)<0.02; if (this.t-l.since>rules.relax){ l.path=null; }
  }
  bow(l,H){ const a=this.real(l),g=l.pull,lead=rules.lead/2,w=tune.pace/(l.arm?2:4)*H,far=Math.abs(g.to-a); if (far<g.best-0.02){ g.best=far; l.since=this.t; } return g.a=clamp(g.a+clamp(g.to-g.a,-w,w),a-lead,a+lead); }
  spot(l,d,long){ const T=this.tree,turn=this.held(l)?T.world[l.end]:quat.mul(T.world[chest],l.pull.turn); return {p:add(add(T.joint(l.root),quat.turn(T.world[chest],mul(d,long))),quat.turn(turn,l.mid)),turn}; }
  swivel(l){
    const {solve,gap,swivels}=armKit,T=this.tree,g=l.pull,q=quat.back(T.world[chest]),b=T.angle[l.root-1],d=norm(quat.turn(q,sub(T.joint(l.end),T.joint(l.root)))),mid=this.inside(l,this.spot(l,d,0.3)),now=this.now(l),Q=this.trial,hand=T.at(l.end,l.mid); g.d=d; g.b=b;
    g.w=swivels.map(w=>{ const s=solve(l,mid,w,b),e=s.elbows[0]; Q.load(T.save()); put(Q,l,s); Q.pos=add(Q.pos,sub(hand,Q.at(l.end,l.mid))); Q.place(); return {w,c:(this.planner.free(Q,l,s)?0:9)+s.miss*6+s.twist*1.5+dist(e,[l.s*0.2,-0.2,0.02])*4+gap(now,s)*0.2}; }).sort((a,b)=>a.c-b.c)[0].w;
  }
  stretch(l,H){
    const g=l.pull,a=this.bow(l,H),w=tune.pace*H; if (!l.arm){ this.favorite[l.bars.knee]=a; if (g.whole&&this.t-l.since<rules.stall){ const more=quat.log(quat.mul(quat.exp(deep*legKit.lean(a)/legKit.lean(legKit.bent),0,0),quat.back(l.own))),size=len(more); if (size>0.05){ l.since=this.t; } l.own=quat.mul(quat.exp(...mul(more,Math.min(1,w/Math.max(size,1e-6)))),l.own); if (l.abs||this.held(l)){ l.abs={to:l.own,part:1}; } } return; }
    const {solve,mix,gap,long}=armKit; g.b+=clamp((g.whole?links[l.root-1].range[1]*l.level:g.b)-g.b,-w,w); const goal=solve(l,this.inside(l,this.spot(l,g.d,long(a))),g.w,g.b),was=this.chosen(l); this.wish(l,mix(was,goal,Math.min(1,w/Math.max(1e-6,gap(was,goal))),l));
  }
  step(H){ this.look1(H); this.H=H; for (const l of this.limbs){ this.limb(l,H); l.sum=[0,0,0]; l.push=0; } this.settle(); this.hips(); foot.step(this,this.legs().filter(l=>this.held(l)),H); super.step(H); this.t+=H; this.feel(H); }
}
export {spine};
