import {atan2,add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,mix,limit,smooth,exp,facing,flat,right,forward,yawOf,wrap,up} from '../body/vec.js';
import {Tree,links,caps,part,quat,dofs} from '../body/tree.js';
import {Body,joints} from '../body/body.js';
import * as foot from '../controls/foot.js';
import {Angles,tune} from '../controls/angles.js';
import * as legKit from '../controls/leg.js';
import * as armKit from '../controls/arm.js';
import {Planner,kit} from '../controls/plan.js';
import {tie,untie,pins} from './untie.js';
tune.pace=7;
export const own=['t','still','seen','curl','lean','stuck','chest','tense','favorite','strength','was','magic','stepped','committed','view','posed','knot'];
export const rules={effort:0.8,over:0.12,elbow_out:0.06,close_hand:0.05,flat:0.6,lag:[0.4,1.2],waits:1,lead:0.15,slow:0.2,level:4,unbend:0.5,rest:0.5,sink:4,fade:1.2,wake:6,trunk:176,throat:50,leg:250,knee:150,arm:73,tap:0.18,short:0.3,stand:0.25,moved:0.15,pair:0.12,lower:1.3,far:20,strong:0.75,slip:0.05,longest:0.9,snap:0.15,relax:1.5,elbow_late:0.2,aside:0.2,reach:0.65,soft:3e-4,cord:120000,deep:0.03,tight:0.003,damp:3000,renew:8,palm:16,fingers:16,thumb:16,stall:0.4,foot:35,ankle:35,toes:16,hip_late:0.6,stride:0.15,sag:0.03,light:0.05,straight:0.97,extend:0.5,near:0.9,settle:1,stiff:4000,wall:0.3,rope:1100,stick:20000,give:0.01,step:0.11,steep:0.77,back:[0.3,0.56],sweep:2.4,carry:{hip:60,knee:15,ankle:10,foot:10,palm:10},ahead:0.1,nod:1,arch:4,face:12,bow:20,bows:[0.3,1.2],ease:2,ahead_most:[0.6,0.05],still:0.5,widest:2.1,under:2.9,follow:3,close:0.6,level_to:[0.5,0.87],exact:0.03,exactly:[0.9,1.5],hang:0.5,frog:1.7,steady:0.13,open:2,splay:1.2,splayed:0.96};
const solve3=(A,b)=>{ const [p,q,r]=A,x=cross(q,r),d=dot(p,x); return [dot(b,x),dot(b,cross(r,p)),dot(b,cross(p,q))].map(v=>v/d); };
export const names=['left hand','right hand','left foot','right foot'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
for (const q of spine){ q.most=[0,1,2].map(k=>{ let u=0; while (Body.prototype.fits(q.j,quat.exp(...[0,1,2].map(i=>i===k?u:0)))){ u+=0.005; } return 0.95*u; }); }
const far=(j,x,y)=>{ let k=0; while (k<2.6&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; },most=f=>{ if (f(1)){ return 1; } let a=0,b=1; for (let k=0;k<9;k++){ const m=(a+b)/2; if (f(m)){ a=m; } else { b=m; } } return a; };
const hips=['left thigh','right thigh'].map(n=>({i:at(n),j:joints[at(n)]})),deep=Math.min(...hips.map(q=>far(q.j,1,0)));
const abs=norm([0,1,0.5]);
const palmPrint=[[-0.03,-0.04],[-0.03,0.04],[0.03,-0.04],[0.03,0.04],[0.115,-0.02],[0.115,0.02],[0,-0.08]];
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1); return facing(x,y,cross(x,y)); };
const star=l=>l.arm?{blade:0,upper:quat.exp(0,0,l.s*1.4),elbow:0.05,palm:[1,0,0,0]}:{hip:quat.exp(0,0,l.s*0.35),knee:0.05,ankle:0,foot:0};
const bring=(a,b)=>{ const n=cross(a,b),s=len(n); return s<1e-6?[1,0,0,0]:quat.exp(...mul(n,atan2(s,dot(a,b))/s)); };
const print=[[-0.042,0],[0.042,0],[0,-0.085]].map(([x,z])=>({link:1,at:[x,-0.018,z],out:[x+0.021*Math.sign(x),-0.018,z-0.021]})),toeTip=0.12;
const grit={stone:[1300,1200],slab:[900,800],wet:[700,600],grass:[700,500],dirt:[700,500],scree:[600,400],bark:[1500,1400],wood:[1350,1300]},slick={wet:5,grass:38};
export class Person extends Angles{
  carry=Infinity;
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.slice(0,2).map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],keys:['blade','upper','elbow','palm'],wide:rules.aside,corners:[[-0.03,-0.032],[-0.03,0.03],[-0.09,-0.032],[-0.09,0.03]].map(([y,z])=>({at:[x,y,z],out:[x,y-0.021*Math.sign(y===-0.03?-1:1),z+0.021*Math.sign(z)]})),back:[s,0,0]}; }).concat(hips.map((hip,k)=>{ const side=k?'right':'left',s=k?1:-1,j=n=>at(side+' '+n),y=legKit.sole[1]; return {i:2+k,name:names[2+k],arm:false,s,hip,end:part[side+' foot'],root:part[side+' thigh'],shoulder:joints[j('thigh')],bars:{hip:j('thigh'),knee:j('knee'),ankle:j('ankle'),foot:j('foot'),toes:j('toes')},keys:['hip','knee','ankle','foot'],wide:rules.step,mid:legKit.sole,corners:[[-0.03,0],[0.03,0],[-0.042,-0.15],[0.042,-0.15]].map(([x,z])=>({at:[x,y,z],out:[x+0.021*Math.sign(x),y,z+(z<0?-0.021:0.021)]})),back:[0,1,0]}; }));
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===(l.arm?l.root-1:l.root)); if (l>=0){ return l; } } return -1; }); this.planner=new Planner(this);
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.magic=foot.fresh(); this.stepped=this.committed=-9; this.was.fill(null); this.still=0; this.seen=this.gaze(); this.view=this.posed=this.knot=null; this.curl=spine.map(()=>[0,0,0]); this.lean=[0,0,0]; this.stuck=[0,1,2].map(()=>({t:0,time:0})); this.chest=null; this.tense=1; this.strength.fill(0); for (const l of this.limbs){ Object.assign(l,{own:l.arm?null:this.shape(l.shoulder),mode:'open',press:null,how:null,since:-9,rest:-9,planted:-9,abs:null,open:null,to:null,path:null,think:null,goal:null,hold:[],mark:null,energy:0,turn:0}); } for (const l of this.legs()){ const m=this.touching(l); if (m){ this.grab(l,m); } } this.magic.legs.on=foot.sits(this)&&this.legs().every(l=>this.held(l)); }
  get reach(){ return rules.reach; }
  get lift(){ return this.magic.legs.on; }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  most(f){ return most(f); }
  leaning(v){ return spine.map(q=>[q.i,q.j,mul(v,q.neck?-1/3:1/7)]); }
  legs(){ return this.limbs.filter(l=>!l.arm); }
  arms(){ return this.limbs.filter(l=>l.arm); }
  turn(x,y){
    if (this.knot){ return; } this.still=this.t; if (this.upheld()){ this.aim(x,y,0); return; } const T=this.tree,V=this.leaning(this.lean).map(q=>q[2]),pelvis=T.world[0],up0=[0,1,0],chain=()=>this.chain(),move=(i,d)=>this.move(i,d),{W,head}=chain(),top=quat.turn(head,up0),ask=add(mul(top,x),mul(quat.turn(head,[1,0,0]),y)),size=len(ask); if (size<1e-9){ return; }
    const lead=(q,v)=>{ const k=dot(v,top); return add(mul(abs,k),quat.turn(quat.back(q),mad(v,top,-k))); },local=(i,w,v)=>spine[i].neck?quat.turn(quat.back(w),v):lead(w,v);
    let e=[0,0,0]; this.curl.forEach((r,i)=>{ const v=norm(local(i,W[i],mul(ask,1/size))),d=mul(mad(r,v,-dot(r,v)),-Math.min(0.1,0.4*size)); e=mad(e,quat.turn(W[i],d),move(i,d)); });
    const task=sub(ask,onPlane(e,quat.turn(head,[0,0,-1]))),way=norm(task),pass=(k,left,lag,speed,give)=>{ const s=this.stuck[k],dt=this.t-s.t; s.time=clamp(s.time+(lag<0.9*rules.lead||speed>rules.slow?-dt:dt),0,rules.stall); s.t=this.t; const go=clamp(rules.lead-lag,0,left),stuck=s.time/rules.stall; return go-give(go)+(left-go)*stuck; }; let left=len(task);
    const busy=this.limbs.some(l=>l.think||l.path&&l.path.u<1),hip=norm(lead(pelvis,way)),legs=this.legs(),turn=quat.turn(pelvis,hip);
    const hold=()=>{ for (const l of legs){ l.abs??={to:this.shape(l.shoulder)}; l.abs.part=1; if (this.held(l)){ l.open??=this.knee(l); } } },lags=()=>legs.map(l=>dot(this.left(l),hip)),pull=a=>{ hold(); for (const l of legs){ l.open??=this.knee(l); } return pass(2,a,Math.min(...lags()),Math.max(...legs.map(l=>-this.speed(l.shoulder,turn))),go=>{ for (const l of legs){ const more=clamp(rules.lead-dot(this.left(l),hip),0,go); this.swing(l,mul(hip,-more)); } return go; }); };
    const spread=(neck,undo)=>{
      const all=left,set=spine.map((q,i)=>i).filter(i=>spine[i].neck===neck),{W}=chain(),lag=set.reduce((s,i)=>s+dot(quat.turn(W[i],sub(add(this.curl[i],V[i]),quat.log(this.shape(spine[i].j)))),way),0),speed=set.reduce((s,i)=>s+this.speed(spine[i].j,way),0);
      left=pass(neck?0:1,all,lag,speed,go=>{ let done=0,open=set; for (let k=0;k<4&&go-done>1e-6&&open.length;k++){ const {W}=chain(),parts=open.map(i=>{ const v=local(i,W[i],way); return {i,v,c:dot(quat.turn(W[i],v),way),x:undo?Math.max(0,-dot(this.curl[i],v)/dot(v,v)):1}; }),all=parts.reduce((s,q)=>s+q.x*q.c,0); if (all<1e-6){ break; } const k=(go-done)/all,f=Math.min(undo?1:go-done,k); open=parts.filter(q=>{ const u=move(q.i,mul(q.v,q.x*f)); done+=u*q.x*f*q.c; return u>0.5; }).map(q=>q.i); } return Math.min(done,go); }); if (undo&&!neck&&left<all/2){ hold(); }
    },straight=()=>{ const p=quat.turn(pelvis,up0),up=atan2(cross(turn,p)[1],p[1]-turn[1]*dot(turn,p)),fold=legs.reduce((s,l)=>s+Math.max(0,quat.log(this.shape(l.shoulder))[0])*hip[0]/2,0),a=clamp(Math.min(up,fold)-(legs.every(l=>l.abs)?Math.min(...lags()):0),0,left); if (a>0){ left+=pull(a)-a; } };
    for (const f of busy?[()=>spread(true,true),()=>spread(true,false)]:[()=>spread(true,true),()=>spread(false,true),()=>spread(true,false),straight,()=>spread(false,false),()=>{ left=pull(left); }]){ if (left>=1e-6){ f(); } }
    for (const l of legs){ const a=this.knee(l),was=l.open??a; if (left>=1e-6&&!busy&&l.mode==='open'){ l.open=Math.min(was,Math.max(legKit.straight,a-rules.lead/2,was-left/2)); } }
    if (!busy){ this.unbend(rules.unbend*size); } const g=quat.turn(chain().head,[0,0,-1]); this.tip(mul(cross(way,g),dot(g,way))); this.upright(rules.level*size,true);
  }
  upheld(){ return this.lift&&this.magic.yaw!==null; }
  aim(x,y,H){
    const w=foot.stance(this),v=this.view??={g:this.gaze(),front:w.mid.yaw,turn:[0,0,0],nod:[0,0,0],rest:this.curl,p:null,moved:this.t},quiet=!this.moves(); v.front+=clamp(wrap(w.mid.yaw-v.front),-rules.follow*H,rules.follow*H); v.rest=v.rest.map(r=>mul(r,exp(-rules.ease*H))); let g=v.g;
    if (x||y){ v.moved=this.t; const h=this.facing(g,v.front); g=quat.turn(quat.exp(...add(mul(quat.turn(h,up),x),mul(quat.turn(h,[1,0,0]),y))),g); } else if (v.p&&quiet){ g=norm(lerp(g,norm(sub(v.p,this.eye())),1-exp(-H/rules.steady))); }
    const f=forward(v.front),n=cross(f,g),past=atan2(len(n),dot(f,g))-mix(rules.widest,rules.under,smooth(0.2,0.8,-this.tree.dir(0,[0,0,-1])[1])*smooth(0,0.3,-g[1])); if (past>0){ g=quat.turn(quat.exp(...mul(norm(n),-past)),g); v.p=null; }
    const far=cross(this.gaze(),g),off=atan2(len(far),dot(this.gaze(),g)); const most=mix(...rules.ahead_most,smooth(0,rules.still,this.t-v.moved)); if (off>most){ g=quat.turn(quat.exp(...mul(norm(far),most-off)),g); v.p=null; }
    const {yaw,bow,left}=this.posture(this.facing(g,v.front),v,'turn',spine.map((q,i)=>i),w); this.magic.look={yaw,bow}; g=quat.turn(quat.exp(...mul(left,-1)),g); this.posed=this.curl.slice();
    this.posture(this.facing(g,v.front),v,'nod',spine.map((q,i)=>i).filter(i=>spine[i].neck)); v.g=norm(g); if (!quiet){ v.p=null; } else if (x||y||!v.p){ v.p=mad(this.eye(),v.g,Math.max(rules.close,this.soup.ray(this.eye(),v.g,rules.far)?.d??rules.far)); }
  }
  facing(g,yaw){ const f=forward(yaw),n=cross(f,g),h=quat.mul(quat.exp(...mul(norm(n),atan2(len(n),dot(f,g)))),quat.exp(0,yaw,0)); return quat.mul(quat.exp(...mul(g,atan2(quat.turn(h,[1,0,0])[1],Math.abs(quat.turn(h,up)[1]))*(1-smooth(...rules.level_to,Math.abs(g[1]))))),h); }
  posture(goal,v,key,list,w=null){
    const V=this.leaning(this.lean).map(q=>q[2]),yaw=v.front,ends=w&&[-1.5,1.5].map(d=>Math.abs(wrap(w.turn(yaw+d)-yaw))),base=(a,b)=>quat.mul(quat.exp(0,a,0),quat.exp(-b,0,0)); let l=v[key],best=null,stiff=0;
    for (let n=0;;n++){
      const A=[[0.02,0,0],[0,0.02,0],[0,0,0.02]],put=(x,y,k)=>{ for (let i=0;i<3;i++){ for (let j=0;j<3;j++){ A[i][j]+=x[i]*y[j]*k; } } }; let q=this.tree.world[chest],a,b;
      if (w){ const one=(x,most)=>{ const u=x/Math.max(most,0.02),s=(1+u**4)**-0.25; return [x*s,s/(1+u**4)]; },t=dot(l,up)/rules.face,[y,dy]=one(t,ends[t<0?0:1]); a=yaw+y; const side=mul(right(a),-1),s=dot(l,side)/rules.bow,[z,dz]=one(s,rules.bows[s<0?0:1]); b=w.mid.bow+z; q=base(a,b); put(up,up,dy/rules.face); put(side,side,dz/rules.bow); }
      for (const i of list){ const {j,neck,most:m}=spine[i],c=neck?rules.nod:rules.arch,k=mul(quat.turn(quat.back(q),l),1/c),u=k.map((x,d)=>x/m[d]),z=len(u)**4,s=(1+z)**-0.25,e=norm(u),r=add(mul(k,s),v.rest[i]),fit=most(x=>this.fits(j,quat.exp(...mad(V[i],r,x)),1e-3)); this.curl[i]=mul(r,fit); const x=[0,1,2].map(d=>quat.turn(q,[d===0?1:0,d===1?1:0,d===2?1:0])); for (let d=0;d<3;d++){ for (let f=0;f<3;f++){ put(x[d],x[f],s/c*((d===f?1:0)-z/(1+z)*e[d]*e[f]*m[d]/m[f])); } } q=quat.mul(q,quat.exp(...add(this.curl[i],V[i]))); }
      const e=quat.log(quat.mul(goal,quat.back(q))),far=len(e); if (!best||far<best.far){ best={far,e,l,q,a,b,A,curl:this.curl.slice()}; stiff/=4; } else { stiff=Math.max(0.5,4*stiff); }
      if (n===7||best.far<1e-3){ v[key]=best.l; this.curl=best.curl; return {yaw:best.a,bow:best.b,left:onPlane(best.e,quat.turn(best.q,[0,0,-1]))}; } l=limit(add(best.l,limit(solve3(best.A[0].map((_,i)=>best.A.map((r,k)=>r[i]+(i===k?stiff:0))),best.e),1)),6);
    }
  }
  settle(){ if (len(this.lean)>0&&!this.limbs.some(l=>l.think||l.path?.u<1)){ this.curl=this.bent(); this.lean=[0,0,0]; } }
  chain(q=this.tree.world[0]){ const V=this.leaning(this.lean); const W=spine.map((s,i)=>{ const w=q; q=quat.mul(q,quat.exp(...add(this.curl[i],V[i][2]))); return w; }); return {W,head:q}; }
  move(i,d){ const r=this.curl[i],v=this.leaning(this.lean)[i][2],u=most(u=>this.fits(spine[i].j,quat.exp(...add(mad(r,d,u),v)),1e-3)); this.curl[i]=mad(r,d,u); return u; }
  upright(far,roll){
    const {head}=this.chain(),axis=k=>quat.turn(head,k),top=axis([0,1,0]),tilt=cross(top,up),side=axis([1,0,0]),turn=roll?mul(axis([0,0,-1]),side[1]):mul(norm(tilt),atan2(len(tilt),top[1])),size=len(turn),go=Math.min(size,far*Math.max(0,top[1])); if (go<1e-6){ return; }
    this.tip(mul(turn,go/size));
  }
  unbend(far){
    const T=this.tree,legs=this.legs(),line=norm(sub(T.joint(spine.find(q=>q.neck).j.low),T.joint(0))),high=Math.max(0,line[1]),bent=(r,i)=>spine[i].neck?0:Math.max(0,r[0]),all=this.curl.reduce((s,r,i)=>s+bent(r,i),0),go=Math.min(all,far*high,rules.lead-Math.max(0,...legs.map(l=>l.abs?this.left(l)[0]:0))); if (!(go>1e-6)){ return; }
    const from=this.chain().head; this.curl=this.curl.map((r,i)=>[r[0]-bent(r,i)*go/all,r[1],r[2]]); const d=quat.turn(quat.back(T.world[0]),quat.log(quat.mul(from,quat.back(this.chain().head))));
    for (const l of legs){ l.abs??={to:this.shape(l.shoulder),part:0}; l.abs.part=Math.max(l.abs.part,high); l.open??=this.knee(l); this.swing(l,mul(d,-1)); }
  }
  swing(l,v){ const q=quat.exp(...v); l.abs.to=quat.mul(q,l.abs.to); const e=this.left(l); l.abs.to=quat.mul(quat.exp(...mul(e,-Math.min(1,rules.lead/Math.max(1e-9,len(e))))),this.shape(l.shoulder)); l.own=quat.mul(q,l.own); }
  tip(v){ const {W}=this.chain(); spine.forEach((q,i)=>{ if (q.neck){ this.move(i,quat.turn(quat.back(W[i]),mul(v,1/3))); } }); }
  speed(j,v){ const d=links[j.low].dof,w=this.tree.V; return w[d]*v[0]+w[d+1]*v[1]+w[d+2]*v[2]; }
  knee(l){ return this.shape(joints[l.bars.knee]); }
  left(l){ return mul(quat.log(quat.mul(l.abs.to,quat.back(this.shape(l.shoulder)))),-1); }
  bent(){ return this.leaning(this.lean).map(([,j,v],n)=>{ const r=add(this.curl[n],v); return mul(r,most(k=>this.fits(j,quat.exp(...mul(r,k)),1e-3))); }); }
  bend(){ this.bent().forEach((r,n)=>{ this.favorite[spine[n].i]=quat.exp(...r); }); }
  hips(){ for (const l of this.legs()){ const i=l.bars.hip,k=l.bars.knee; if (!this.held(l)&&!l.path&&!l.think&&l.press===null&&this.t-Math.max(l.since,l.rest)>rules.relax){ l.abs=l.open=null; this.keep(l); continue; } if (this.lift&&this.held(l)){ l.own=this.shape(l.shoulder); l.abs={to:l.own,part:1}; l.open=null; continue; } if (l.open!==null&&!l.path&&(this.held(l)||l.open<this.favorite[k])){ this.favorite[k]=l.open; this.strength[k]=Math.max(this.strength[k],rules.knee*this.tense*l.abs.part); } this.favorite[i]=l.abs?l.abs.to:l.own; if (l.abs&&this.strength[i]===0){ this.strength[i]=rules.trunk*this.tense*l.abs.part; } } }
  look1(H){
    if (this.upheld()){ this.tense=Math.min(1,this.tense+rules.wake*H); this.still=this.t; this.aim(0,0,H); for (const q of spine){ this.strength[q.i]=(q.neck?rules.throat:rules.trunk)*this.tense; } this.bend(); this.chest=this.tree.world[chest].slice(); this.seen=this.gaze(); return; } this.view=null;
    const now=this.tree.world[chest].slice(),turned=len(quat.log(quat.mul(now,quat.back(this.chest??now)))); this.chest=now; if (this.still<this.t){ this.upright(rules.level/2*turned*this.tense,false); }
    const g=this.gaze(); if (this.t-this.still<=rules.rest){ this.seen=g; } else if (dist(g,this.seen)>rules.sag){ this.still=this.t; }
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=(q.neck?rules.throat:rules.trunk)*this.tense; }
    if (resting){ const k=Math.min(1,rules.sink*H); this.curl=this.curl.map((r,i)=>lerp(r,quat.log(this.shape(spine[i].j)),k)); this.lean=mul(this.lean,1-k); for (const l of this.legs()){ if (this.tense<0.05){ l.abs=l.open=null; } if (l.abs){ l.abs.to=quat.mul(quat.exp(...mul(this.left(l),k)),l.abs.to); } if (l.open!==null){ l.open+=(this.knee(l)-l.open)*k; } } } this.bend();
  }
  part(l){ return l.arm?this.magic.arms:this.magic.legs; }
  press(i){ this.knot=null; const l=this.limbs[i],o=this.limbs[i^1],m=this.part(l); l.press=this.t; l.how='aim'; l.energy=clamp(1-(this.t-this.committed-0.12)/0.6,0,1); if (o.press!==null&&this.t-o.press<rules.pair){ l.how=o.how='pair'; o.mark=null; m.from=m.level; } }
  release(i){ const l=this.limbs[i],o=this.limbs[i^1],m=this.part(l); if (l.press===null){ return; } if (l.how==='pair'){ if (this.t-l.press<rules.short){ if (l.arm||m.on||this.standable()){ m.level=1; m.on||=!l.arm||!this.arms().some(a=>this.held(a)&&this.wall(a)); } else { this.refused=this.t; } } o.press=o.how=null; } else if (l.mark&&!(l.arm&&this.t-l.press<rules.tap)){ this.go(l,l.mark); } else { this.open(l); l.path=null; l.since=this.t; } l.press=l.how=l.mark=null; if (!l.arm){ this.committed=this.t; } }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=null; }
  relax(){ if (this.knot){ return; } this.magic.legs.on=this.magic.arms.on=false; this.lean=[0,0,0]; for (const l of this.limbs){ this.cancel(l.i); this.open(l); l.abs=l.open=l.to=l.path=l.think=null; } this.knot=tie(this); }
  free(H){ const m=untie(this,this.knot,H); if (!m){ this.knot=null; return null; } this.still=this.t; this.curl=spine.map(q=>q.neck?[0,0,0]:q.most.map((x,k)=>x*m.spine[k])); return m; }
  ease(m){ for (const l of this.limbs){ l.since=this.t-rules.relax+0.5; const s=m.limbs[l.i]; if (s){ this.wish(l,s); } else { this.keep(l); } for (const [k,i] of Object.entries(l.bars)){ this.strength[i]=s?(rules[k]??(l.arm?rules.arm:rules.leg))*m.force:0; } } for (const q of spine){ this.strength[q.i]*=m.force; } }
  outside(){ const c=this.tree.centre().c,all=this.legs().flatMap(l=>l.corners.map(q=>this.tree.at(l.end,q.out))); return Math.max(...[...Array(32).keys()].map(k=>{ const d=forward(k*Math.PI/16); return dot(c,d)-Math.max(...all.map(q=>dot(q,d))); })); }
  standable(){ return this.legs().every(l=>this.held(l))&&this.outside()<rules.stand; }
  awake(l){ return l.think||l.path||l.press!==null||this.t-l.since<rules.relax; }
  open(l){ l.mode='open'; l.hold=[]; }
  go(l,to){ if (!l.to){ l.asked=this.t; } l.to=to; }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),g=(l.arm?[p]:[p,...l.corners.map(q=>T.at(l.end,q.out))]).map(q=>this.soup.nearest(q,l.arm?0.05:0.03)).find(q=>q),m=g&&dot(b,g.n)>(l.arm?rules.flat:0.7)?g:null; if (!l.arm){ return l.path?.to?.wall?this.toed(l):m&&m.n[1]>rules.steep?m:null; } const s=this.soup.strands.nearest(p,0.03); return s&&dot(b,sub(p,s.p))>-0.03&&!(m&&m.d<s.d)?s:m; }
  toed(l){ const T=this.tree,g=this.soup.nearest(T.at(l.end+1,[0,-0.018,-0.05]),0.03); return g&&dot(T.dir(l.end+1,up),g.n)>0.7&&print.every(q=>this.soup.nearest(T.at(l.end+1,q.at),0.04))?g:null; }
  renew(l,H){ if (l.arm){ return; } for (const q of l.hold){ const g=q.out&&this.soup.ray(mad(q.to,l.n,0.1),mul(l.n,-1),0.15); if (g){ q.to=mad(q.to,l.n,(0.1-g.d-rules.deep)*Math.min(1,rules.renew*H)); } } }
  held(l){ return l.hold.length>0; }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){ l.abs=l.open=null;
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.line=l.apart=null; l.planted=this.t; l.fwd=norm(flat(l.path?.to?l.goal.fwd:T.dir(l.end,[0,0,-1]))); l.site=l.path?.to?.wall?l.goal:null; l.path=l.think=null; this.keep(l); if (!l.arm){ l.hold=foot.grab(this,l,m); l.mat=m.mat; l.slide=0; return; } if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=T.dir(l.end,l.back); l.felt=null; l.hold=l.corners.map(q=>({at:q.out,to:null}));
  }
  skin(l,p,far=0.06){ const g=this.soup.nearest(p,far),s=this.soup.strands.nearest(p,far,s=>s.kind!=='branch'); if (s&&!(g&&g.d<s.d)){ const n=norm(sub(p,s.p)); return {p:mad(s.p,n,s.r),n,mat:'bark'}; } return g; }
  feels(l){ const T=this.tree,p=T.at(l.end,l.mid); if (l.felt&&dist(p,l.felt)<0.03){ return; } l.felt=p; l.mat=this.skin(l,p,0.1)?.mat; const x=norm(onPlane(Math.abs(l.n[1])<0.9?up:[1,0,0],l.n)),y=cross(l.n,x); l.shape=[l.n]; for (const [far,deep] of [[0.06,0.05],[0.04,0.1]]){ for (let k=0;k<8;k++){ const w=k*Math.PI/4,g=this.soup.nearest(mad(mad(mad(p,x,far*Math.cos(w)),y,far*Math.sin(w)),l.n,-deep),0.09); if (g){ l.shape.push(g.n); } } } }
  holding(l,d){ const g=grit[l.mat]??grit.stone; return g[dot(d,l.n)<-0.5?1:0]+900*Math.max(0,...l.shape.map(n=>dot(n,d))); }
  braced(l){ return l.arm&&this.held(l)&&!this.magic.arms.on; }
  brace(l){
    const T=this.tree,at=q=>T.at(q.end,q.mid),h=at(l),S=T.joint(l.root),P=T.joint(0),o=this.limbs[l.i^1],full=armKit.most*rules.straight; if (!l.line){ const d=sub(h,S),c=dot(norm(d),norm(sub(P,S))),far=dist(S,P); l.line={low:Math.sqrt(full*full+far*far-2*full*far*c)}; } const m=this.magic.legs,to=m.on&&!m.wait&&!this.moves()&&m.x;
    if (!this.held(o)){ l.apart=null; } else { o.apart=l.apart??=o.apart??dist(h,at(o)); }
    return [[l.root,S,to?Math.min(full,dist(h,add(to,this.plan[l.i]))):full],[0,P,to?dist(h,to):l.line.low],...(l.apart&&l.i===0?[[o.end,at(o),l.apart]]:[])].map(([i,p,want])=>({i,p,h,want}));
  }
  outward(aside){ const full=armKit.most*rules.straight*mix(0.4,1,Math.min(1,this.magic.arms.level/0.75)); return Math.sqrt(Math.max((rules.near*full)**2,full*full-aside)); }
  planned(){ const T=this.tree,Q=this.trial,V=this.leaning(this.lean); Q.load(T.save()); Q.rel[0]=foot.pelvis(this); for (const l of this.legs()){ Q.rel[l.root]=quat.mul(quat.back(Q.rel[0]),T.world[l.root]); } spine.forEach(({j},i)=>{ Q.rel[j.low]=quat.exp(...add((this.posed??this.curl)[i],V[i][2])); }); Q.place(); const o=Q.joint(0); return [...this.arms().map(l=>sub(Q.joint(l.root),o)),sub(Q.centre().c,o)]; }
  carried(){ return this.lift&&!this.magic.arms.on&&this.legs().some(l=>this.held(l)); }
  moves(){ return this.t-this.stepped<rules.settle||this.limbs.some(l=>l.path?.u<1.3); }
  slides(){ return this.carried()&&this.moves(); }
  slips(l){ return Math.acos(clamp(l.n[1],-1,1))*180/Math.PI>(slick[l.mat]??90); }
  wall(l,n=l.n){ return Math.hypot(n[0],n[2])>rules.wall; }
  palms(l,used){
    const {tree:T,sys,H}=this,wall=this.wall(l),z=norm(onPlane(wall?up:T.dir(l.end,up),l.n)),x=cross(z,l.n),light=this.slides()?rules.light:1,give=1/(H*rules.stick); this.feels(l); l.ns=[]; return l.hold.flatMap((q,i)=>{ const p=T.at(l.end,q.at),g=this.skin(l,p); if (!g){ return [null,null,null]; } q.to??=g.p; return [[l.n,sub(g.p,p)],[x,sub(q.to,p)],[z,sub(q.to,p)]].map(([n,e],k)=>{ const u=used(l,i*3+k),f=H/l.hold.length,hi=k?this.holding(l,n)*f*(k===2&&wall?1:light):0,lo=this.holding(l,mul(n,-1))*f*(k?light:1),r=sys.add(clamp(dot(e,n)*12,-0.6,0.6)-give*u,-lo-u,hi-u,give); T.linear(sys.J,r*dofs,l.end,...p,...n,1); l.ns[i*3+k]=n; return [r]; }); });
  }
  pays(l,H){
    const r=l.hold[0].rope,S=this.soup.strands,s=S.segs[r.k].strand,all=s.length[s.n-1],[a,b]=[0,s.n-1].map(j=>{ const p=S.at(s.first+j); return r.ends.findIndex(e=>dist(e.p,p)<1e-6); }),pull=i=>i<0?0:l.sum[i]/H,d=pull(a)-pull(b),g0=S.segs[r.k],way=norm(sub(S.at(g0.b),S.at(g0.a))),most=rules.rope*(this.slides()&&way[1]*Math.sign(d)>-rules.wall?rules.light:1); if (Math.abs(d)<=most){ return; }
    const go=clamp((Math.abs(d)-most)/500,0,1.5)*H*Math.sign(d); if (a>=0){ r.ends[a].long+=go; } if (b>=0){ r.ends[b].long-=go; } const left=a>=0?all-r.ends[a].long:r.ends[b].long; if (left<-0.02||a<0&&left>all+0.02){ this.open(l); return; }
    const g=S.nearest(this.tree.at(l.end,l.mid),0.4,q=>q!==s); if (g){ r.k=g.k; r.t=g.t; }
  }
  drag(l){ const T=this.tree,ns=[]; for (const q of l.hold){ const p=T.at(l.end,q.at),g=this.skin(l,p); if (!g){ q.to=null; continue; } ns.push(g.n); const e=sub(q.to??g.p,g.p),z=onPlane(up,g.n),rise=this.wall(l)?mul(z,Math.max(0,e[1])/Math.max(0.1,z[1])):[0,0,0],r=sub(e,rise),far=len(r); q.to=add(g.p,add(rise,mul(r,Math.min(1,rules.give/Math.max(far,1e-9))))); } if (!ns.length){ this.open(l); return; } l.n=norm(lerp(l.n,norm(ns.reduce(add)),0.2)); }
  force(a){ const r=a.hold[0].rope,p=this.tree.at(a.end,a.mid); return mul(r?r.ends.reduce((s,e,i)=>mad(s,norm(sub(e.p,p)),a.sum[i]),[0,0,0]):a.sum,1/this.H); }
  slip(l,H){ if (!this.slips(l)){ l.slide=0; return; } const down=norm(onPlane([0,-1,0],l.n)),k=slick[l.mat]*Math.PI/180; l.slide=Math.max(0,l.slide+9.81*(-down[1]-Math.tan(k)*l.n[1]+this.arms().reduce((s,a)=>s+(this.held(a)&&a.rows?dot(this.force(a),down):0),0)/heavy)*H); for (const q of l.hold){ q.to=mad(q.to,down,l.slide*H); } if (!l.hold.some(q=>this.soup.nearest(this.tree.at(l.end+(q.link??0),q.out),0.05))){ this.open(l); } }
  tie(l,m){
    const T=this.tree,S=this.soup.strands,s=m.strand; l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); return (l.site?print:l.corners).map(q=>{ const p=T.at(l.end+(q.link??0),q.out),g=s?S.nearest(p,0.12):this.soup.nearest(p,0.12)??m; return {link:q.link??0,at:q.at,out:s?null:q.out,slack:s?0.02:Math.hypot(dist(q.at,q.out),rules.deep)-rules.tight,to:s?mad(g.p,norm(sub(p,g.p)),g.r):mad(g.p,g.n,-rules.deep)}; });
  }
  bars(h){
    super.bars(h); this.lifts=foot.lift(this,h); for (const l of this.arms()){ if (this.braced(l)){ this.brace(l).forEach(({i,p,h,want},j)=>{ const {tree:T,sys,H}=this,d=sub(h,p),long=len(d),n=mul(d,1/long),give=1/(H*rules.stiff),top=2*heavy*H,u=l.used[j],r=sys.add(clamp((want-long)*6,-rules.extend,rules.extend)-give*u,-top-u,top-u,give); T.linear(sys.J,r*dofs,l.end,...h,...n,1); T.linear(sys.J,r*dofs,i,...p,...n,-1); this.lifts.push([r,l.used,j]); }); } } const {tree:T,sys,H}=this,top=rules.strong*heavy*H,used=(l,i)=>this.spent.get('hand'+l.i+i)??0; for (const l of this.limbs){ if (!this.held(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map((e,i)=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top-used(l,i),rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      if (l.arm){ l.rows=this.palms(l,used); continue; } l.rows=l.hold.map((q,i)=>{ const e=l.end+(q.link??0),p=T.at(e,q.at),d=sub(q.to,p),long=len(d),n=mul(d,1/Math.max(long,1e-6)),k=rules.cord,soft=H*k+rules.damp,give=1/(H*soft),row=sys.add(k*(long-q.slack)/soft-give*used(l,i),-used(l,i),top/2*foot.sole(this,l,q)-used(l,i),give); T.linear(sys.J,row*dofs,e,...p,...n,1); q.n=n; return [row]; }); }
  }
  rub(c){ const i=caps[c.cap].link,l=this.limbs[this.own[i]]; return !c.kind&&l?.arm&&i>=l.end&&this.held(l)&&!l.hold[0].rope?0:super.rub(c); }
  contacts(h){ return this.list=super.contacts(h); }
  answer(){ const u=super.answer(); for (const [r,used,k] of this.lifts){ used[k]+=this.sys.push[r]; } for (const c of this.list){ const i=caps[c.cap].link,l=this.limbs[this.own[i]]; if (!c.kind&&l&&i>l.root&&this.sys.push[c.row]>0){ l.rest=this.t; } if (!c.kind&&l&&this.held(l)){ l.push+=dot([c.nx,c.ny,c.nz],l.n)*this.sys.push[c.row]; } } for (const l of this.limbs){ l.rows?.forEach((r,i)=>r?.forEach((q,k)=>{ const id='hand'+l.i+i; this.spent.set(id,(this.spent.get(id)??0)+this.sys.push[q]); if (l.hold[0].rope){ l.sum[k]+=this.sys.push[q]; } else { l.sum=mad(l.sum,l.arm?l.ns[i]:l.hold[i].n,this.sys.push[q]); } })); } return u; }
  feel(H){ for (const l of this.limbs){ if (!l.rows){ continue; } const k=1/H/heavy; let load; if (l.hold[0].rope){ load=Math.max(...l.sum)*k; l.hold[0].to=this.tree.at(l.end,l.mid); } else { const f=mul(l.sum,k),away=mul(l.n,Math.min(0,dot(f,l.n)+l.push*k)); load=len(add(onPlane(f,l.n),away)); } l.load=load; if (l.arm){ if (l.hold[0].rope){ this.pays(l,H); } else { this.drag(l); } continue; } if (!l.arm){ this.slip(l,H); if (!this.held(l)){ continue; } } const far=q=>dist(this.tree.at(l.end+(q.link??0),q.at),q.to); if (l.hold.every(q=>far(q)>(q.far??=far(q))+rules.slip)){ this.open(l); } } }
  aside(l){ const o=this.eye(),d=this.gaze(),hit=l.arm?null:this.soup.ray(o,d,rules.far),far=hit?len(flat(sub(hit.p,this.tree.joint(0)))):9; return mad(o,norm(cross(d,this.tree.dir(part.head,up))),l.s*l.wide*(l.arm?1:smooth(...rules.exactly,far))); }
  short(l,g){ const T=this.tree; return !l.arm&&g.from.length===3&&g.u>0.5&&g.u<1.3&&(g.to.wall?g.u>=1&&dist(T.at(l.end,l.mid),g.to.p)>rules.exact:g.u<1&&(dot(norm(flat(T.dir(l.end,[0,0,-1]))),norm(flat(g.to.fwd)))<0.97||dot(norm(flat(T.dir(0,[l.s,0,0]))),norm(flat(g.to.fwd)))>Math.sin(rules.splayed)+0.03||dist(T.joint(l.root),add(g.to.p,sub(T.joint(l.end-1),T.at(l.end,l.mid))))>legKit.most*0.98)); }
  far(l){ return this.soup.ray(this.aside(l),this.gaze(),rules.far); }
  target(l){
    const back=rules.back[l.arm?0:1],T=this.tree,at=T.at(l.end,l.mid),d=this.gaze(),o=this.aside(l),hit=this.soup.ray(o,d,rules.far),cord=l.arm?this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)):null,hip=T.joint(l.root),reach=l.arm?rules.reach+(foot.stoops(this)?foot.stoop:this.carried()?foot.lean:0):legKit.most+rules.stride,e=sub(o,hip),k=dot(e,d),end=-k+Math.sqrt(Math.max(0,k*k-dot(e,e)+reach**2)),v=sub(mad(mad(o,d,Math.min(cord??hit?.d??rules.far,end)),hit&&!l.arm?this.points(l,hit.p):up,hit&&!l.arm?-toeTip:0),at),long=len(v),n=mul(v,1/long),go=Math.min(long,-back+rules.sweep*(this.t+this.H-l.press)),s=sub(at,hip),b=dot(s,n),c=b*b-dot(s,s)+reach**2; const q=mad(at,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b),low=l.arm&&hit&&!cord&&this.soup.ray(q,[0,-1,0],reach); if (!low){ return q; } const side=flat(sub(low.p,hip)),far=reach**2-(low.p[1]-hip[1])**2; return far>0?mad(low.p,side,Math.min(1,Math.sqrt(far)/len(side))-1):q;
  }
  pace(){ return dot(this.magic.cruise,norm(flat(this.ahead()))); }
  ahead(){ const q=this.tree.world[part.head],g=quat.turn(q,[0,0,-1]); return add(g,mul(quat.turn(q,up),Math.max(0,-g[1]))); }
  stride(l){
    const T=this.tree,held=this.t+this.H-l.press,o=this.limbs[l.i^1],hit=this.far(l),hip=T.joint(l.root),spot=l=>T.at(l.end,l.mid),p=spot(l),head=norm(flat(this.ahead())),to=hit?sub(mad(hit.p,this.points(l,hit.p),-toeTip),p):head,near=this.close(l),speed=clamp(this.pace(),-1.2,1.8),dir=norm(lerp(head,norm(to),near)),d=Math.min(mix(-rules.back[1]+0.5*Math.min(0,speed),0.1,smooth(0.25,0.95,speed)*(1-near))+(rules.sweep+1.2*Math.max(0,speed))*held,near>0.5?Math.max(0.02,len(to)):9); let q=mad(p,dir,d);
    const ref=this.held(o)?spot(o):o.goal&&!o.goal.shape&&o.path?o.goal.p:mad(T.joint(o.root),up,-0.9),side=norm(cross(head,up)),off=dot(sub(q,ref),side); q=mad(q,side,(l.s*2*rules.step-off)*clamp(Math.abs(d)/0.3,0,1)*(1-near)); const from=mad(ref,flat(sub(hip,T.joint(o.root))),near),r=flat(sub(q,from)),long=len(r),most=mix(Math.min(rules.longest,0.65+0.25*Math.abs(speed)),2*foot.split,near); if (long>most){ q=[from[0]+r[0]*most/long,q[1],from[2]+r[2]*most/long]; }
    if (near<0.5){ const ys=this.soup.supports(q[0],q[2]).map(s=>s.y).filter(y=>y<ref[1]+0.55&&y>ref[1]-0.6); if (ys.length){ q[1]=ys.reduce((a,b)=>Math.abs(b-ref[1])<Math.abs(a-ref[1])?b:a); } } return {...this.foothold(l,q,near),near};
  }
  close(l){ const h=this.far(l); return h?1-smooth(1.25,1.9,dist(h.p,this.tree.joint(l.root))):0; }
  front(l){ const y=yawOf(flat(this.ahead())); return y+wrap(foot.rest(this,this.magic.face??y)-y)*this.close(l); }
  toes(l,p){ const y=this.front(l),o=this.limbs[l.i^1],near=this.close(l),open=this.held(o)?near*rules.open*Math.max(0,dot(sub(this.tree.at(o.end,o.mid),p),forward(y))):0,front=y-l.s*open,yaw=foot.facing(this,l,front),off=l.s*dot(sub(p,this.tree.joint(0)),right(yaw))-rules.step; return {front,yaw,out:clamp(0.1+rules.splay*off+rules.frog*(1-this.magic.legs.level)*near+open,0,rules.splayed)}; }
  points(l,p){ const {yaw,out}=this.toes(l,p); return forward(yaw-l.s*out); }
  foothold(l,q,near=0){ let best=null,score=9; const {yaw,out}=this.toes(l,q),turns=[0,0.3,-0.3,0.6,-0.6,0.9,1.2].filter(y=>out+y<=foot.outward),n=turns.length; for (const r of [0,0.05,0.1,0.15,0.2]){ for (let k=0;k<(r?8*n:n)&&score>=0.1;k++){ const y=turns[k%n],e=Math.floor(k/n)*Math.PI/4,s=this.seat(l,mad(mad(q,[1,0,0],Math.cos(e)*r),[0,0,1],Math.sin(e)*r),yaw-l.s*(out+y),near); if (s.free||s.wall&&r>0.05){ continue; } const [o,f,u,spots]=s.wall?[s.tip,s.along,s.face,[[-0.04,-0.05],[0.04,-0.05],[0,0.035]]]:[s.p,s.fwd,s.n,[[-0.04,-0.06],[0.04,-0.06],[-0.04,0.08],[0.04,0.08]]],x=cross(u,f),bad=spots.reduce((b,[a,c])=>{ const g=this.soup.ray(mad(mad(mad(o,x,a),f,c),u,0.08),mul(u,-1),0.2); return b+Math.min(0.1,g?Math.abs(g.d-0.08):0.1); },0),c=bad*3+(s.wall?dist(s.tip,mad(q,forward(yaw-l.s*out),toeTip)):dist(s.p,q))+Math.abs(y)*0.1+(s.wall?0.3*this.folds(l,s).c:0); if (c<score){ score=c; best=s; } } if (score<0.1){ break; } } return best??this.seat(l,q,null,near); }
  easy(l,p,n){ const from=onPlane(sub(p,this.tree.joint(l.root)),n),f=norm(len(from)>0.05?from:onPlane(this.tree.dir(chest,up),n)); return [0,1,-1,2,-2,3,-3,4].map(k=>{ const fwd=quat.turn(quat.exp(...mul(n,k*Math.PI/4)),f),goal=this.inside(l,{p,n,fwd}); return {fwd,c:Math.min(...armKit.swivels.filter((_,i)=>i%4===0).map(w=>{ const s=armKit.solve(l,goal,w,0); return len(quat.log(s.palm))+s.twist*3+s.miss*3; }))}; }).reduce((a,b)=>b.c<a.c-0.05?b:a).fwd; }
  handhold(l,q,m){ let best=null,score=9; const fwd=this.easy(l,q,m.n); for (const r of [0,0.03,0.06,0.09]){ for (let k=0;k<(r?8:1);k++){ const x=norm(cross(m.n,fwd)),y=cross(m.n,x),w=k*Math.PI/4,g=r?this.soup.nearest(mad(mad(q,x,Math.cos(w)*r),y,Math.sin(w)*r),rules.snap):m; if (!g){ continue; } const s=this.lay(l,g,fwd),c=s.bad*3+dist(s.p,q)*0.5; if (c<score){ score=c; best=s; } } if (best.bad<0.008){ break; } } return best; }
  lay(l,{p,n},fwd){
    let f,z,h; const under=(a,b)=>{ const g=this.soup.ray(mad(mad(mad(p,f,a),z,b),n,0.08),mul(n,-1),0.16); return g?0.08-g.d:-0.08; }; for (let k=0;k<3;k++){ f=norm(onPlane(fwd,n)); z=mul(cross(n,f),l.s); h=palmPrint.map(([a,b])=>under(a,b)); if (k<2){ const t=clamp((h[2]+h[3]+h[4]+h[5]-2*h[0]-2*h[1])/(2*0.2),-0.5,0.5),u=clamp((h[1]+h[3]-h[0]-h[2])/0.16,-0.5,0.5); n=norm(mad(mad(n,f,-t),z,-u)); } }
    const top=clamp(Math.max(...h),0,0.04); return {p:mad(p,n,top+0.002),n,fwd:f,bad:h.slice(0,4).reduce((s,x)=>s+top-x,0)/4,curl:clamp(atan2(top-(h[4]+h[5])/2,0.07),0.05,1.2)};
  }
  folds(l,goal,T=this.tree){ const g=this.inside(l,goal,T),cost=w=>{ const s=legKit.solve(l,g,w); return {w,c:s.miss*5+s.twist+this.bumps(s.kneeAt,T)}; }; return [0.2,-0.2,-0.6,-1,-1.4,-1.8].map(cost).reduce((a,b)=>b.c<a.c?b:a); }
  hang(l,goal){
    const T=this.tree,o=this.limbs[l.i^1],e=o.end,was=T.at(0,[0,0,0]),side=norm(cross(up,goal.face)),foot={p:T.at(e,o.mid),n:T.dir(e,up),fwd:T.dir(e,[0,0,-1])}; let best=null;
    for (const a of [0,-0.12,0.12,-0.24,0.24]){ for (const b of [0,0.1,0.2]){ for (const roll of [0,-0.35,0.35]){ const x=mad(mad(was,side,a),goal.face,b),to={world:[quat.mul(T.world[0],quat.exp(0,0,roll))],at:(i,v)=>add(x,quat.turn(quat.mul(T.world[0],quat.exp(0,0,roll)),v))},m=this.folds(l,goal,to),c=m.c+(this.held(o)?this.folds(o,foot,to).c:0)+0.6*Math.hypot(a,b)+0.3*Math.abs(roll); if (!best||c<best.c){ best={c,w:m.w,x,roll}; } } } } return best;
  }
  climbs(m,yaw){ const {n,p:tip}=m,along=quat.turn(bring(up,n),forward(yaw)),toes=clamp(0.5*Math.asin(clamp(along[1],-1,1)),0,1),sole=norm(mad(mul(n,Math.cos(toes)),along,Math.sin(toes))),fwd=norm(mad(mul(along,Math.cos(toes)),n,-Math.sin(toes))); return {p:mad(mad(mad(mad(tip,along,-0.05),n,0.02),fwd,-0.07),sole,-0.018),n:sole,fwd,toes,face:n,along,tip,wall:true}; }
  seat(l,p,yaw=null,near=1){
    if (!l.arm){ if (yaw===null){ const t=this.toes(l,p); yaw=t.yaw-l.s*t.out; } const w=near>0.5?this.soup.nearest(mad(p,forward(yaw),toeTip),rules.snap)??this.soup.nearest(p,rules.snap):null; if (w&&w.n[1]<=rules.steep){ return this.climbs(w,yaw); } const m=this.soup.nearest(p,rules.snap),n=m&&m.n[1]>rules.steep?m.n:norm(sub(this.tree.joint(l.root),p)),s=m?norm(lerp(n,up,0.5)):n,f=onPlane(forward(yaw),s),fwd=len(f)>0.2?norm(f):norm(onPlane(this.tree.dir(0,up),s)); const at=m?mad(m.p,n,0.002+0.15*Math.abs(dot(n,fwd))+0.04*Math.abs(dot(n,cross(fwd,s)))):p; return {p:at,n:s,fwd,tip:mad(at,fwd,toeTip),free:!m}; }
    const T=this.tree,S=this.soup.strands,g=this.soup.nearest(p,rules.snap),c=S.nearest(p,0.09),s=c&&!(g&&g.d<c.d)?c:null,m=s?null:g,out=norm(sub(p,T.joint(l.root))); if (s){ const n=norm(onPlane(mul(out,-1),s.along)),x=norm(cross(n,s.along)); return {p:mad(s.p,n,s.r+0.004),n,fwd:mul(x,Math.sign(dot(x,cross(up,n)))*l.s||1),cord:true}; }
    if (m){ return this.handhold(l,p,m); } return {p,n:T.dir(chest,[l.s,0,0]),fwd:out,free:true};
  }
  now(l){ const T=this.tree; if (!l.arm){ return {hip:T.rel[l.root].slice(),knee:(T.angle[l.root+1]+T.angle[l.root+2])/2,ankle:T.angle[l.end-1],foot:T.angle[l.end]}; } return {blade:T.angle[l.root-1],upper:T.rel[l.root].slice(),elbow:(T.angle[l.root+1]+T.angle[l.root+2])/2,palm:T.rel[l.end].slice()}; }
  wish(l,s){ for (const k of l.keys){ this.favorite[l.bars[k]]=s[k]; } if (!l.arm){ l.own=s.hip; if (l.abs){ l.abs.to=s.hip; } } }
  keep(l,list=l.keys.map(k=>l.bars[k])){ for (const i of list){ this.favorite[i]=this.shape(joints[i]); if (i===l.bars.hip){ l.own=this.favorite[i]; } } }
  inside(l,g,T=this.tree){ if (!l.arm){ const q=quat.back(T.world[0]); return {p:quat.turn(q,sub(g.p,T.at(0,[0,0,0]))),n:quat.turn(q,g.n),fwd:quat.turn(q,g.fwd)}; } const q=quat.back(T.world[chest]); return {p:quat.turn(q,sub(g.p,T.at(chest,[0,0,0]))),turn:g.free?null:quat.mul(q,g.turn??palmTurn(l,g.n,g.fwd))}; }
  along(g,l,goal){ const {gap,mix}=kit(l),all=[g.from,...g.vias,goal],d=all.slice(1).map((s,i)=>Math.max(0.05,gap(all[i],s))); let x=smooth(0,1,g.u)*d.reduce((a,b)=>a+b),i=0; while (i<d.length-1&&x>d[i]){ x-=d[i++]; } return mix(all[i],all[i+1],Math.min(1,x/d[i]),l); }
  time(l,far){ const T=this.tree,S=T.joint(l.root),weight=links.reduce((s,k,i)=>this.own[i]===l.i?s+(k.mass??k.m)*dist(T.joint(i),S)**2:s,0); return Math.max(0.2,1.5*far/tune.pace,Math.sqrt(6*far*weight/((l.arm?rules.arm:rules.leg)*rules.effort))); }
  under(l){ const T=this.tree,o=this.limbs[l.i^1],h=mad(T.joint(l.root),flat(T.dir(0,up)),-0.45*Math.abs(T.dir(0,[0,0,-1])[1])),y=this.held(o)?T.at(o.end,o.mid)[1]:this.soup.ray(h,[0,-1,0],1.3)?.p[1]??h[1]; return this.foothold(l,[h[0],y,h[2]]); }
  commands(){ for (const l of this.limbs){ const o=this.limbs[l.i^1]; if (this.lift&&!l.arm&&l.mode==='open'&&l.press===null&&!l.to&&!(l.path?.u<1.3)&&!l.think&&this.held(o)&&(o.to||l.path||this.t-l.since>rules.relax)){ const to=this.under(l); if (!l.path?.to||dist(to.p,l.path.to.p)>rules.moved){ l.to=to; l.asked=o.to?o.asked-1:this.t; } } if (l.to&&(!this.part(l).on||(this.held(o)&&!this.held(l)&&!(l.path?.u<1.3)||!o.think&&!o.path&&!(o.to&&o.asked<l.asked)&&(l.arm||this.held(o)&&this.held(l)||!this.held(o)&&!this.held(l))))){ if (!l.arm){ this.magic.face=this.toes(l,l.to.p??this.tree.at(l.end,l.mid)).front; } l.goal=l.to; l.to=null; foot.wake(this,l); const long=l.arm&&!l.goal.free&&!l.goal.shape&&dist(l.goal.p,this.tree.joint(l.root))>this.reach; l.path=null; if (l.arm?long||this.carried()&&!l.goal.shape:this.lift&&!l.goal.free){ this.fly(l); } else { this.search(l); } } } }
  fly(l){
    const T=this.tree,from=T.at(l.end,l.mid),way=flat(sub(l.goal.p,from)),far=dist(l.goal.p,from),m=this.magic; if (!l.arm){ m.cruise=limit(lerp(m.cruise,mul(way,0.55/clamp(this.t-this.stepped,0.25,1.2)),0.3+0.4*l.energy),1.5); this.stepped=this.t; } this.open(l); l.since=this.t;
    const hips=l.goal.wall?this.hang(l,l.goal):null; l.path={to:l.goal,hips,from,n:T.dir(l.end,l.arm?l.back:up),fwd:T.dir(l.end,l.arm?[0,-1,0]:[0,0,-1]),rise:0.07+0.06*far,w:l.arm?this.swivel(l):hips?.w??0,b:0,u:0,time:0.22+0.24*far};
  }
  swivel(l){ const goal=this.inside(l,l.goal),now=this.now(l); return armKit.swivels.map(w=>{ const s=armKit.solve(l,goal,w,0); return {w,c:s.miss*6+s.twist*1.5+this.sunk(l,s)+armKit.gap(now,s)*0.2}; }).reduce((a,b)=>b.c<a.c?b:a).w; }
  arc(g,l){ const u=clamp(g.u,0,1),k=smooth(0,1,u),q=l.arm?k:smooth(0,0.5,u),n=norm(lerp(g.n,g.to.n,q)),climb=Math.max(0,g.to.p[1]-g.from[1]); return {free:g.to.free,p:mad(lerp(g.from,g.to.p,k),l.arm?g.to.n:g.to.wall?norm(add(up,g.to.face)):up,4*u*(1-u)*g.rise+climb*(smooth(0,0.5,k)-k)),n,fwd:norm(onPlane(lerp(g.fwd,g.to.fwd,q),n))}; }
  search(l){ l.base=this.held(this.limbs[l.i^1]); l.think=this.planner.plan(l,l.goal); }
  think(l){
    l.since=this.t; if (!l.arm&&this.held(this.limbs[l.i^1])!==l.base){ this.search(l); } let r; for (let k=0;k<3;k++){ r=l.think.next(); if (r.done){ break; } } if (!r.done){ return; } l.think=null; const {g}=r.value; if (!g){ return; } const away=r.value.away.filter(([x])=>x.mode==='open'&&x.press===null&&!x.path&&!x.think),time=(l,g)=>this.time(l,this.planner.long(l,g)),wait=Math.max(0,...away.map(([x,a])=>time(x,a)/2)); for (const [x,a] of away){ x.path={...a,stop:true,u:0,time:time(x,a)}; }
    const long=time(l,g); this.open(l); l.path={...g,old:this.lean,done:0,u:-wait/long,time:long};
  }
  solve(l,g,goal,H){ const q=[0,-1,1].map(k=>{ const w=g.w+k*tune.pace*H,s=kit(l).solve(l,goal,w,g.b); return {w,s,c:s.miss*20+s.twist+this.sunk(l,s)}; }).reduce((a,b)=>b.c<a.c-1e-3?b:a); g.w=q.w; return q.s; }
  bumps(knee,T=this.tree){ const p=T.at(0,knee),m=this.soup.nearest(p,0.3); return m?Math.max(0,0.09-dot(sub(p,m.p),m.n))*20:0; }
  sunk(l,s){ if (!l.arm){ return l.path?.to?.wall?this.bumps(s.kneeAt):0; } return Math.max(...s.elbows.map(q=>{ const p=this.tree.at(chest,q),m=this.soup.nearest(p,0.3); return m?Math.max(0,rules.elbow_out-dot(sub(p,m.p),m.n))*20:0; })); }
  limb(l,H){
    if (l.how==='pair'){ const m=this.part(l),long=this.t-l.press-rules.short; if (long>0&&(m.on||l.arm)){ m.level=clamp(m.from-long/rules.lower,0,1); } } else if (l.how==='aim'){ l.mark=!l.arm&&this.lift?this.stride(l):this.seat(l,this.target(l)); }
    this.renew(l,H); if (l.think){ this.think(l); } if (l.path){ this.follow(l,H); if (l.path?.u>0.6&&l.path.to&&(l.path.u>=(l.path.to.wall?1.25:1)||l.goal.free||dist(this.tree.at(l.end,l.mid),l.goal.p)<(l.arm||l.path.to.wall?rules.close_hand:rules.exact))){ const m=this.touching(l); if (m){ this.grab(l,m); } } }
    l.used=[0,0,0]; if (this.held(l)&&l.arm){ this.keep(l); for (const i of Object.values(l.bars)){ this.strength[i]=rules.carry.palm; } return; }
    if (this.held(l)){ const on=this.lift; for (const [k,i] of Object.entries(l.bars)){ this.strength[i]=on?rules.carry[k]??0:0; if (!on||!l.keys.includes(k)){ this.keep(l,[i]); } } if (on){ const T=this.tree,e=l.end,g={w:0,b:0},at={p:mad(T.at(e,l.mid),this.part(l).v,-rules.ahead),n:T.dir(e,up),fwd:T.dir(e,[0,0,-1]),turn:T.world[e]}; this.wish(l,this.solve(l,g,this.inside(l,at),H)); } return; }
    const age=l.path?-1:this.t-l.since-rules.relax,late={elbow:l.arm?rules.elbow_late:0,palm:rules.elbow_late,fingers:rules.elbow_late,thumb:rules.elbow_late,hip:rules.hip_late}; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(late[k]??0); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?0:rules[k]??(l.arm?rules.arm:rules.leg); }
  }
  lag(l){ return Math.max(...[l.shoulder,l.wrist].map((j,k)=>len(quat.log(quat.mul(quat.back(this.tree.rel[j.low]),this.favorite[l.bars[k?'palm':'upper']]))))); }
  follow(l,H){
    const g=l.path,hang=this.short(l,g)&&(g.hung=(g.hung??0)+H)<rules.hang*(g.to.near??0)*(g.to.wall?2:1); const late=l.arm&&g.from.length!==3&&g.u<1&&(g.late??0)<rules.waits?smooth(...rules.lag,this.lag(l)):0; g.late=(g.late??0)+late*H; if (!hang){ g.u+=H/g.time*(1-late); } if (g.from.length===3){ if (g.u<1){ l.since=this.t; } this.wish(l,this.solve(l,g,this.inside(l,this.arc(g,l)),H)); if (l.arm){ this.favorite[l.bars.fingers]=g.to.cord?1.2:g.to.curl??0.05; this.favorite[l.bars.thumb]=g.to.cord?0.6:0; } else { this.favorite[l.bars.toes]=g.to?.toes??0; } if (g.u>1.5){ const near=l.arm&&!g.near?this.seat(l,this.tree.at(l.end,l.mid)):null; l.path=null; if (near&&!near.free){ l.goal=near; this.fly(l); l.path.near=true; } else { this.search(l); } } return; } if (l.arm&&g.stop&&g.to&&g.u>=1){ const w=this.swivel(l),over=armKit.solve(l,this.inside(l,{...g.to,p:mad(g.to.p,g.to.n,rules.over)}),w,0); l.path={...g,stop:false,from:this.now(l),vias:[over],lean:null,w,b:0,u:0,time:0.5}; return; } if (g.lean){ const s=smooth(0,1,g.u); this.lean=add(this.lean,mul(sub(g.lean,g.old),s-g.done)); g.done=s; this.still=this.t; } if (g.u<1){ l.since=this.t; } if (!g.stop){ g.s=this.solve(l,g,this.inside(l,g.to),H); } this.wish(l,this.along(g,l,g.s)); if (l.arm){ this.favorite[l.bars.fingers]=g.to?.cord?1.2:g.to?.curl??0.05; this.favorite[l.bars.thumb]=g.to?.cord?0.6:0; } else { this.favorite[l.bars.toes]=g.to?.toes??0; }
    g.there||=!!g.to&&dist(this.tree.at(l.end,l.mid),g.to.p)<0.02; if (this.t-l.since>rules.relax){ l.path=null; }
  }
  step(H){ const m=this.knot&&this.free(H); this.look1(H); this.H=H; this.commands(); for (const l of this.limbs){ this.limb(l,H); l.sum=[0,0,0]; l.push=0; } this.settle(); this.hips(); if (m){ this.ease(m); } this.plan=this.planned(); foot.step(this,this.legs().filter(l=>this.held(l)),H); super.step(H); if (this.knot){ this.knot.pins=pins(this); } this.t+=H; this.feel(H); }
}
export {spine};
