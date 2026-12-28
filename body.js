import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,up,atan2,asin,acos} from './vec.js';
import {Tree,links,caps,selfPairs,limbs as chains,part,size,quat,dofs} from './tree.js';
import {Touch} from './contact.js';
import {System} from './system.js';
export const names=['left hand','right hand','left foot','right foot'];
const weight=9.81*links.reduce((s,l)=>s+l.mass,0);
export const tune={cord:1000000,click:0.15,out:0.3,splay:0.15,stoop:0.8,sweep:0.8,arms:size.upperArm+size.foreArm+size.palm,legs:size.thigh+size.shin+size.ankle,cloth:0.5,grip:0.9,skin:0.2,arm:600,leg:600,near:0.1,energy:400,gain:0.02,rest:0.2,fold:2.2,knee:2.1,calf:200,bend:0.15,legIn:0.3,hold:800,wrist:20,ankle:150,flat:0.25,close:0.2,fingers:0.04,glue:8000,stiff:20000,push:1500,low:0.46,tall:0.9,pace:0.6,balance:4000,sway:800,upright:1500,torque:400,spine:900,slack:50,strain:250,neck:60,pull:25,turn:[0.06,0.25,0.3],tone:20,stray:0.3,soft:0.25,gentle:0.4,over:[0.35,0.55],lift:0.3};
const damp={spine:6,chest:6,neck:1,head:1,upper:1.5,fore:0.7,hand:0.2,thigh:3,shin:1.5,foot:0.5};
const skin=0.002,hold=new Set(['hand','foot']);
const start=links.map((l,i)=>l.name==='upper'?quat.exp(0.2,0,i===chains[0][0]?-1.05:1.05):[1,0,0,0]);
const frame=(X,Y,Z)=>{ const [a,b,c]=[X[0],Y[1],Z[2]],s=[a+b+c,a-b-c,b-a-c,c-a-b],i=s.indexOf(Math.max(...s)),w=Math.sqrt(1+s[i])*2,x=Y[2]-Z[1],y=Z[0]-X[2],z=X[1]-Y[0],p=X[1]+Y[0],q=X[2]+Z[0],r=Y[2]+Z[1]; return quat.unit([[w/4,x/w,y/w,z/w],[x/w,w/4,p/w,q/w],[y/w,p/w,w/4,r/w],[z/w,q/w,r/w,w/4]][i]); };
const tendons=[[[size.hipSide,0.05,-0.06],[0,-size.thigh,-0.05],0.04,0,2.27],[[0.06,-0.04,0.05],[0,-size.thigh,0.04],-0.03,1.4,0]].map(([a,b,arm,hip,knee])=>[a,b,arm,dist(a,add([size.hipSide,0,0],quat.turn(quat.exp(hip,0,0),b)))+arm*knee]);
export class Body{
  constructor(soup,p,yaw,down,stand){ Object.assign(this,{soup,tree:new Tree(),touch:new Touch(),next:new Touch(),warm:new Map(),t:0}); this.sys=new System(this.tree); this.place(p,yaw,down,stand); }
  start(p,yaw){ const T=this.tree; T.pos=[p[0],p[1]+0.16,p[2]]; T.rel=start.map(q=>q.slice()); T.angle.fill(0.2); T.rel[0]=quat.exp(0,yaw,0); T.V.fill(0); T.W.fill(0); this.view=quat.exp(0,yaw,0); this.bend=1; this.warm.clear();
    this.limbs=chains.map((c,i)=>({i,hand:i<2,side:i%2?1:-1,root:c[0],mid:c[1],end:c[2],base:i<2?part.chest:part.pelvis,state:'loose',press:null,to:null,left:0,still:0,best:9,grab:false,holds:false,pull:false,long:0,way:null,aim:null,flat:null,drop:false,ease:0,face:i<2?[i%2?-1:1,0,0]:[0,-1,0]})); }
  lift(){ const T=this.tree; T.place(); for (let k=0;k<200;k++){ this.look(this.touch,0); if (this.touch.min>0.001 && !this.sunk()){ break; } T.pos[1]+=0.005; T.place(); } this.sense(); }
  place(p,yaw,down,stand){ this.start(p,yaw); if (stand){ const T=this.tree; for (const l of this.limbs){ T.rel[l.root]=l.hand?quat.exp(0,0,l.side*0.12):quat.exp(0.1,0,0); if (!l.hand){ T.rel[l.end]=quat.exp(0.1,0,0); l.grab=true; } } T.pos[1]+=0.7; this.lift(); return; } this.tree.rel[0]=quat.mul(this.tree.rel[0],quat.exp(down?-Math.PI/2:Math.PI/2,0,0)); this.lift(); }
  hang(p,yaw,h,r){ this.start(p,yaw); const T=this.tree,some=k=>quat.exp(r()*k,r()*k,r()*k); T.rel=T.rel.map(q=>quat.mul(q,some(0.1))); for (const l of this.limbs.slice(0,2)){ T.rel[l.root]=quat.mul(quat.exp(0,0,l.side*1.45),some(0.15)); } T.place(); T.pos[1]+=p[1]+h-Math.min(...T.ends.filter((_,i)=>i%3===1))+0.03; T.place(); this.sense(); this.look(this.touch,1/60); }
  sunk(){ const E=this.tree.ends; for (let i=0;i<E.length;i+=3){ if (this.soup.inside(E[i],E[i+1],E[i+2])){ return true; } } return false; }
  get eye(){ return this.tree.at(part.head,[0,0.085,-0.116]); }
  gaze(){ return quat.turn(this.view,[0,0,-1]); }
  ahead(){ const g=this.gaze(); return norm(onPlane(mad(g,quat.turn(this.view,up),-g[1]),up)); }
  turn(x,y){ const k=quat.turn(this.view,up)[1]<0?-1:1,p=asin(this.gaze()[1]); this.view=quat.unit(quat.mul(quat.mul(quat.exp(0,x*k,0),this.view),quat.exp(clamp(p+y,-1.5,1.5)-p,0,0))); }
  tip(l){ return this.tree.at(l.end,l.hand?[0,-size.palm,0]:[0,-size.ankle,-0.05]); }
  sense(){ const m=this.tree.centre(); this.c=m.c; this.v=m.v; for (const l of this.limbs){ l.at=this.tip(l); } }
  aims(l){ const {tree:T}=this,n=l.flat,F=norm(onPlane(l.aim,n)),f=T.dir(l.end,[0,0,-1]),u=T.dir(l.end,up); return mul(add(add(cross(u,n),cross(f,F)),cross(cross(f,u),cross(F,n))),0.5); }
  knee(l){ const {tree:T}=this,o=T.joint(l.root),q=this.soup.nearest(o,0.6),f=T.dir(l.base,[0,0,-1]),n=q&&norm(sub(o,q.p)),into=q?Math.min(0,dot(f,n))*clamp((0.6-dist(o,q.p))/0.3,0,1):0; return mad(q?mad(f,n,-into):f,T.dir(l.base,[l.side,0,0]),tune.splay); }
  press(i){ const l=this.limbs[i]; Object.assign(l,{press:this.t,pull:l.holds}); }
  cancel(i){ const l=this.limbs[i]; l.press=null; if (l.state!=='reach' && l.state!=='lift' && l.state!=='plant'){ l.state='loose'; } }
  release(i){ const l=this.limbs[i],m0=l.pull?null:this.mark(l,this.t-l.press),p=m0?.p,click=this.t-l.press<tune.click; this.cancel(i); if (click){ l.grab=!l.grab; } else if (p){ const o=this.tree.joint(l.root),m=mul(add(l.at,p),0.5); l.aim=this.ahead(); l.flat=m0.n; l.way=l.hand?null:mad(m,norm(sub(o,m)),Math.min(tune.lift,dist(o,m)*0.5)); this.order(l,l.hand?'reach':'lift',p); } }
  order(l,state,to){ Object.assign(l,{state,to,left:tune.energy,still:0,best:9,drop:false}); }
  line(l,held,most){ const hit=this.soup.ray(this.eye,this.gaze(),6),o=this.tree.joint(l.root),d=sub(hit?hit.p:mad(this.eye,this.gaze(),6),o),near=l.hand?0.15:0.3; return {p:mad(o,norm(d),Math.min(len(d),near+tune.sweep*Math.max(0,held-tune.click),most)),n:hit?hit.n:up}; }
  mark(l,held){ const o=this.tree.joint(l.root),m=this.line(l,held,l.hand?tune.arms:9),flat=onPlane(sub(m.p,o),up),floor=!l.hand&&this.soup.ray(o,[0,-1,0],2),most=Math.sqrt((tune.legs-0.04)**2-Math.min(tune.stoop,floor?floor.d:9)**2),q=!l.hand&&this.soup.ray(add(o,mad([0,0.3,0],flat,Math.min(1,most/(len(flat)||1)))),[0,-1,0],2.5); return q&&dist(q.p,o)<tune.legs+0.2?q:this.line(l,held,l.hand?tune.arms:tune.legs); }
  ghost(l){ const held=this.t-l.press; return l.press===null||l.pull||held<tune.click?null:this.mark(l,held); }
  settle(l){ const q=this.soup.nearest(l.at,tune.close); if (!q){ l.state='loose'; l.drop=true; return; } l.drop=false; const n=norm(sub(l.at,q.p)),F=onPlane(l.aim,n); Object.assign(l,{state:'plant',to:mad(q.p,n,l.hand?0.028:0.002),flat:n,ease:0}); if (len(F)<0.2){ l.aim=this.tree.dir(l.end,[0,0,-1]); } }
  goal(l){ return l.state==='reach'||l.state==='plant'?l.to:l.state==='lift'?l.way:l.state==='contract'?mad(this.tree.joint(l.root),this.tree.dir(l.base,[0,0,-1]),l.hand?0:tune.legIn):this.mark(l,9).p; }
  look(touch,h){
    const {tree:T,soup}=this,E=T.ends,grips=new Set(this.limbs.filter(l=>l.grab).map(l=>l.end)); touch.clear(); const fast=caps.map((c,i)=>{ const f=(grips.has(c.link)?tune.fingers:0.012)+T.rush(i)*h*1.3+9.81*h*h; touch.world(soup,i,E,i*6,c.r,f,0); return f; }); touch.fast=fast;
    for (const [a,b] of selfPairs){ touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,fast[a]+fast[b],1); }
  }
  step(dt){ this.t+=dt; for (const l of this.limbs){ if (l.drop && l.state==='loose' && l.press===null && this.soup.nearest(l.at,0.06)){ this.settle(l); } if (l.press===null || !l.pull || this.t-l.press<tune.click){ continue; } if (!l.holds){ l.state='over'; } else if (l.state==='loose'||l.state==='reach'||l.state==='lift'||l.state==='plant'){ this.order(l,'contract',null); } } this.advance(dt); }
  muscles(h){
    const {tree:T,sys}=this; links.forEach((l,i)=>{ for (let d=l.free?dofs:l.dof;d<l.dof+l.n;d++){ sys.A[d*dofs+d]+=h*damp[l.name]; } });
    this.drives=[]; this.stance(h); this.watch(h);
    this.pulls=this.limbs.filter(l=>l.state!=='loose'&&l.state!=='over'&&(l.hand||l.state==='reach'||l.state==='lift'||l.state==='plant')).map(l=>{ const p=l.at,to=this.goal(l),e=sub(to,p),F0=(l.hand?tune.arm:tune.leg)*(l.state==='plant'?tune.soft*l.ease:1),k=F0/Math.max(len(e),tune.near),c=0.2*k,J=[0,1,2].map(a=>{ const r=new Float64Array(dofs); T.linear(r,0,l.end,...p,a===0?1:0,a===1?1:0,a===2?1:0,1); r.fill(0,0,6); return r; }),line=links[l.end].line,m=links[l.mid].dof; if (!l.hand && T.angle[l.mid]>tune.knee && J.reduce((s,r,a)=>s+e[a]*r[m],0)>0){ J.forEach(r=>{ r[m]=0; }); } for (let a=3;a<line.length;a++){ const d=line[a]; for (const [x,r] of J.entries()){ sys.b[d]+=h*k*e[x]*r[d]; } for (let b=3;b<=a;b++){ const q=line[b]; sys.A[d*dofs+q]+=h*(h*k+c)*(J[0][d]*J[0][q]+J[1][d]*J[1][q]+J[2][d]*J[2][q]); } } const d=links[l.mid].dof,a=l.hand?size.upperArm:size.thigh,z=(l.hand?tune.arms:tune.legs)-a,D=dist(to,T.joint(l.root)),gap=Math.min(l.hand?tune.fold:tune.knee,Math.PI-acos(clamp((a*a+z*z-D*D)/(2*a*z),-1,1)))-T.angle[l.mid],s=F0*tune.bend/Math.max(Math.abs(gap),0.3); sys.b[d]+=h*s*gap; sys.A[d*dofs+d]+=h*(h+0.2)*s; const more=[]; if (!l.hand && tune.out>0){ const o=T.joint(l.root),q=T.joint(l.mid),n=norm(sub(to,o)),R=clamp(D,0.05,a+z-0.001),x=clamp((a*a-z*z+R*R)/(2*R),-a,a),y=Math.sqrt(Math.max(0,a*a-x*x)),pole=norm(onPlane(this.knee(l),n)),e2=sub(mad(mad(o,n,x),pole,y),q),k2=F0*tune.out/Math.max(len(e2),0.2),J2=[0,1,2].map(i=>{ const r=new Float64Array(dofs); T.linear(r,0,l.root,...q,i===0?1:0,i===1?1:0,i===2?1:0,1); r.fill(0,0,6); return r; }),row=links[l.root].line; for (let i=3;i<row.length;i++){ const d=row[i]; for (const [x,r] of J2.entries()){ sys.b[d]+=h*k2*e2[x]*r[d]; } for (let j=3;j<=i;j++){ const q=row[j]; sys.A[d*dofs+q]+=h*(h+0.2)*k2*(J2[0][d]*J2[0][q]+J2[1][d]*J2[1][q]+J2[2][d]*J2[2][q]); } } more.push({e:e2,k:k2,J:J2}); } return {l,e,k,c,J,d,gap,s,more}; });
    this.turns=[]; for (const l of this.limbs){ const step=l.state==='plant'||!l.hand&&(l.state==='lift'||l.state==='reach'),s=l.grab&&this.soup.nearest(l.at,tune.close); if (!s&&!step){ continue; } const palm=T.dir(l.end,l.face),n=step?l.flat:norm(sub(l.at,s.p)),x=cross(palm,mul(n,-1)),s1=len(x),a=step&&!l.hand?this.aims(l):mul(x,atan2(s1,-dot(palm,n))/(s1||1)),J=[0,1,2].map(q=>{ const r=new Float64Array(dofs); T.angular(r,0,l.end,q===0?1:0,q===1?1:0,q===2?1:0,1); r.fill(0,0,6); return r; }),line=links[l.end].line; const w=(l.hand?tune.wrist:Math.min(tune.ankle,60/(len(a)||1)))*(l.state==='plant'?0.3+0.7*l.ease:1); this.turns.push({a,J,w}); for (let i=3;i<line.length;i++){ const d=line[i]; for (const [q,r] of J.entries()){ sys.b[d]+=h*w*a[q]*r[d]; } for (let j=3;j<=i;j++){ const o=line[j]; sys.A[d*dofs+o]+=h*w*(h+0.2)*(J[0][d]*J[0][o]+J[1][d]*J[1][o]+J[2][d]*J[2][o]); } } }
  }
  drive(h,r,e,k,c){ const {sys}=this; for (let i=6;i<dofs;i++){ if (r[i]===0){ continue; } sys.b[i]+=h*k*e*r[i]; for (let j=6;j<=i;j++){ sys.A[i*dofs+j]+=h*(h*k+c)*r[i]*r[j]; } } this.drives.push({r,e,k,c}); }
  stance(h){
    const {tree:T}=this,feet=this.limbs.filter(l=>!l.hand&&l.holds); for (const l of this.limbs){ if (!feet.includes(l)){ l.long=0; } } if (!feet.length){ return; }
    const moving=this.limbs.filter(l=>!l.hand&&['lift','reach','plant'].includes(l.state)),spot=mul(feet.reduce((s,l)=>add(s,l.at),[0,0,0]),1/feet.length),off=onPlane(sub(spot,this.c),up),near=clamp((tune.over[1]-len(off))/(tune.over[1]-tune.over[0]),0,1),flat=feet.map(l=>{ const q=this.soup.nearest(l.at,tune.close); return q?clamp(1-acos(clamp(-dot(T.dir(l.end,l.face),norm(sub(l.at,q.p))),-1,1))/tune.flat,0,1):0; }),all=flat.reduce((a,b)=>a+b,0),ahead=norm(onPlane(add(feet.reduce((s,l)=>add(s,T.dir(l.end,[0,0,-1])),[0,0,0]),moving.reduce((s,l)=>add(s,l.aim),[0,0,0])),up)),lean=add(cross(T.dir(0,up),up),mul(up,atan2(dot(cross(T.dir(0,[0,0,-1]),ahead),up),dot(T.dir(0,[0,0,-1]),ahead)))),seat=T.joint(0);
    for (const [i,l] of feet.entries()){
      const w=near*flat[i]/Math.max(1,all);
      const o=T.joint(l.root),a=T.joint(l.end),D=dist(o,a),n=mul(sub(o,a),1/D),slip=tune.push/tune.stiff,carry=weight/(feet.length*tune.stiff),row=(put)=>{ const r=new Float64Array(dofs); put(r); r.fill(0,0,6); return r; }; l.long||=D;
      if (l.state==='contract'){ l.long=Math.max(tune.low,l.long-tune.pace*h); if (l.long<=tune.low&&D<tune.low+0.03){ l.state='extend'; } } if (l.state==='extend'){ l.long=Math.min(tune.tall,l.long+tune.pace*h); if (l.long>=tune.tall){ l.state='over'; } }
      const most=Math.min(...moving.map(m=>{ const q=T.joint(m.root),flat=len(onPlane(sub(m.to,q),up)); return m.to[1]+Math.sqrt(Math.max(0.2,(tune.legs-0.04)**2-flat*flat))-q[1]; })),want=moving.length?Math.max(tune.low,Math.min(l.long,dist(mad(o,up,most),a))):l.long; if (want===l.long){ l.long=clamp(l.long,D-slip,D+slip); } this.drive(h,row(r=>T.linear(r,0,l.end,...o,...n,-1)),clamp(want,D-slip,D+slip)-D+carry*Math.max(0,n[1]),tune.stiff,tune.stiff*0.05);
      if (w>0){ for (const x of [[1,0,0],[0,0,1]]){ this.drive(h,row(r=>T.linear(r,0,l.end,...seat,...x,-1)),dot(off,x),tune.balance*w,tune.sway*w); } const k=Math.min(tune.upright,tune.torque/(len(lean)||1))*w; for (const x of [[1,0,0],up,[0,0,1]]){ this.drive(h,row(r=>T.angular(r,0,l.end,...x,-1)),dot(lean,x),k,k*0.2); } }
    }
  }
  watch(h){
    const {tree:T}=this,g=T.inner(0,this.gaze()),rise=asin(clamp(g[1],-1,1)),y=atan2(-g[0],-g[2]); if (Math.abs(y)<2.6){ this.bend=Math.sign(y)||1; } const round=Math.abs(y)>2.6&&Math.sign(y)!==this.bend?y+this.bend*2*Math.PI:y;
    const v=[rise,clamp(round,-2,2)*Math.min(1,2*Math.hypot(g[0],g[2])),0],firm=this.limbs.some(l=>!l.hand&&l.holds); for (let i=1;i<=part.head;i++){
      const l=links[i],back=i<part.neck,share=tune.turn[Math.max(0,i-part.neck+1)],want=quat.exp(clamp(v[0]*share,back?-0.24:-0.45,back?0.14:0.45),clamp(v[1]*share,l.twist[0]*0.9,l.twist[1]*0.9),0),e=T.dir(l.parent,quat.log(quat.mul(want,quat.back(T.rel[i])))),k=Math.min(back?firm?tune.spine:tune.slack:tune.neck,(back?tune.strain:tune.pull)/(len(e)||1)); this.hinge(h,i,e,k);
    }
    for (const l of this.limbs.slice(2)){ this.hinge(h,l.end,T.dir(l.mid,quat.log(quat.back(T.rel[l.end]))),tune.tone); }
  }
  hinge(h,i,e,k){ const {tree:T}=this; for (const x of [[1,0,0],up,[0,0,1]]){ const r=new Float64Array(dofs); T.angular(r,0,i,...x,1); T.angular(r,0,links[i].parent,...x,-1); this.drive(h,r,dot(e,x),k,k*0.15); } }
  spend(u,h){ for (const {r,e,k,c} of this.drives){ let v=0; for (let d=6;d<dofs;d++){ v+=r[d]*u[d]; } this.work=(this.work||0)+h*(k*e-(h*k+c)*v)*v; } for (const {a,J,w} of this.turns){ const v=J.map(r=>{ let s=0; for (let d=6;d<dofs;d++){ s+=r[d]*u[d]; } return s; }); this.work=(this.work||0)+h*w*dot(sub(a,mul(v,h+0.2)),v); } for (const {l,e,k,c,J,d,gap,s,more} of this.pulls){ const v=J.map(r=>{ let s=0; for (let d=6;d<dofs;d++){ s+=r[d]*u[d]; } return s; }),w=h*(dot(sub(mul(e,k),mul(v,h*k+c)),v)+s*(gap-(h+0.2)*u[d])*u[d]+more.reduce((s,m)=>{ const v=m.J.map(r=>{ let q=0; for (let d=6;d<dofs;d++){ q+=r[d]*u[d]; } return q; }); return s+m.k*dot(sub(m.e,mul(v,h+0.2)),v); },0)); this.work=(this.work||0)+w; if (l.state==='plant'){ l.ease=Math.min(1,l.ease+h/tune.gentle); if (l.holds||len(e)>tune.stray){ l.state='loose'; } continue; } l.left-=w; const next={contract:'extend',extend:'over',lift:'reach',reach:'plant'}[l.state]; if (l.left<0||(next==='plant'&&(len(e)<0.05||l.still+h>=tune.rest))){ if (next==='extend'||next==='over'){ l.state='over'; } else { this.settle(l); } } else if (l.state==='lift' && len(e)<0.15){ l.state='reach'; l.still=0; l.best=9; } else if (len(e)<l.best-tune.gain){ l.best=len(e); l.still=0; } else { l.still+=h; if (l.still>=tune.rest){ l.still=0; l.best=9; l.state=next; } } } }
  contacts(h){
    const {tree:T,sys,touch,warm}=this,out=[],seen=new Map(),grips=new Map(this.limbs.filter(l=>l.grab).map(l=>[l.end,T.dir(l.end,l.face)])); for (const c of touch.list.slice(0,touch.n).sort((a,b)=>a.d-b.d||a.key-b.key)){ const id=c.kind*1e6+c.cap*1e3+c.other+(c.s>0.5?0.5:0)+(c.so>0.5?0.25:0),had=seen.get(id)||[]; if (had.length>4 || had.some(q=>q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } had.push(c); seen.set(id,had); out.push(c); }
    const list=[],near=c=>c.kind===0&&c.d<tune.fingers&&grips.has(caps[c.cap].link)&&caps[c.cap].link,share=out.map(near); for (const l of this.limbs){ l.holds=l.grab&&out.some(c=>near(c)===l.end&&-dot(grips.get(l.end),[c.nx,c.ny,c.nz])>0.3); } for (const c of out){
      if (sys.full()){ break; } list.push(c); const {nx,ny,nz}=c,w=warm.get(c.key),mu=c.kind?tune.skin:hold.has(links[caps[c.cap].link].name)?tune.grip:tune.cloth,n=[nx,ny,nz],x=norm(Math.abs(ny)<0.8?cross(up,n):cross([1,0,0],n)),z=cross(n,x),held=near(c),grip=held?(links[held].name==='foot'?tune.glue:tune.hold)*h*Math.max(0,-dot(grips.get(held),n))/share.filter(x=>x===held).length:0;
      c.row=sys.add(Math.min(0.05,(skin-c.d)/h),-grip,1e9,1e-5,-1,mu,w?w[0]*0.9:0); sys.grip[c.row]=grip; this.pull(c.row,c,n); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[1]*0.9:0),c,x); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[2]*0.9:0),c,z);
    }
    warm.clear(); return list;
  }
  pull(r,c,n){ const {tree:T,sys}=this,o=r*dofs; T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,...n,1); if (c.kind){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,...n,-1); } }
  stops(h){
    const {tree:T,sys}=this; { for (const l of this.limbs.slice(2)){ const fold=T.angle[l.mid]-tune.knee; if (fold>0){ const c=tune.calf*0.2,o=sys.add(-tune.calf*fold/(h*tune.calf+c),-1e9,0,1/(h*(h*tune.calf+c)))*dofs; sys.J[o+links[l.mid].dof]=1; } for (const [a,b,arm,most] of tendons){ const p=T.at(l.base,[l.side*a[0],a[1],a[2]]),q=T.at(l.root,b),long=dist(p,q)+arm*T.angle[l.mid]-most; if (long<0){ continue; } const c=tune.cord*0.05,o=sys.add(-tune.cord*long/(h*tune.cord+c),-1e9,0,1/(h*(h*tune.cord+c)))*dofs,n=norm(sub(q,p)); T.linear(sys.J,o,l.root,...q,...n,1); T.linear(sys.J,o,l.base,...p,...n,-1); sys.J[o+links[l.mid].dof]+=arm; } } }
    const stop=(gap,put)=>put(sys.add(Math.min(0,-gap/h),0,1e9,0.01)*dofs),both=(i,p,gap,v,k)=>stop(gap,o=>{ T.angular(sys.J,o,i,...v,k); T.angular(sys.J,o,p,...v,-k); });
    links.forEach((l,i)=>{
      const p=l.parent; if (l.hinge){ const a=T.angle[i]-l.range[0],b=l.range[1]-T.angle[i]; if (a<0.3){ stop(a,o=>{ sys.J[o+l.dof]=1; }); } if (b<0.3){ stop(b,o=>{ sys.J[o+l.dof]=-1; }); } return; } if (!l.ball){ return; }
      for (const c of l.cones){ const d=T.dir(i,c.of),a=T.dir(p,c.dir),x=cross(d,a),s=len(x),gap=atan2(s,dot(a,d))-c.angle; if (gap<l.near){ both(i,p,gap,mul(x,-1/(s||1)),1); } }
      const axis=T.about(i),{w,k,low,high}=T.twist(i),fold=k>0&&k<1?mul(cross(T.dir(i,up),T.dir(p,up)),-1/0.7):[0,0,0]; if (w-low<l.near){ both(i,p,w-low,mad(axis,fold,-l.more[0]),1); } if (high-w<l.near){ both(i,p,high-w,mad(axis,fold,-l.more[1]),-1); }
    });
  }
  curve(u){
    const w=l=>{ const s=l.free?3:l.dof; return l.hinge?Math.abs(u[l.dof]):len([u[s],u[s+1],u[s+2]]); },S=[],B=[],a=[]; links.forEach((l,i)=>{ const p=l.parent,k=w(l); if (p<0){ S[i]=k; B[i]=0; a[i]=0; return; } S[i]=S[p]+k; B[i]=B[p]+S[p]*k; a[i]=a[p]+(S[p]**2+B[p])*len(l.at); });
    return caps.map(c=>a[c.link]+(S[c.link]**2+B[c.link])*Math.max(len(c.a),len(c.b)));
  }
  until(u,h){
    const {tree:T,touch}=this,E=T.ends,A=this.curve(u),low=skin*0.25,roots=(d,v,a)=>a<1e-12?(v<0?d/-v:1e9):(v+Math.sqrt(v*v+2*a*d))/a; let t=h; this.who=null; const best=new Map(),cut=(x,who)=>{ if (x<t){ t=x; this.who=who; } };
    const end=(i,e)=>[E[i*6+e*3],E[i*6+e*3+1],E[i*6+e*3+2]]; for (let i=0;i<caps.length;i++){ const f=touch.fast[i]; cut(roots(0.9*f,-T.rush(i),A[i])*1,['far',i]); }
    const planes=new Map(),pairs=[]; for (let k=0;k<touch.n;k++){ const c=touch.list[k]; if (c.kind===1){ if (c.key%8===0){ pairs.push(c); } } else if (c.kind===0){ const id=c.cap*1e6+Math.floor(c.key/16)%262144; (planes.get(id)??planes.set(id,[]).get(id)).push([c.nx,c.ny,c.nz]); } }
    for (let i=0;i<caps.length;i++){
      const r=caps[i].r,m=r+touch.fast[i],a=end(i,0),b=end(i,1),lo=[0,1,2].map(k=>Math.min(a[k],b[k])-m),hi=[0,1,2].map(k=>Math.max(a[k],b[k])+m),list=this.soup.close(i,...lo,...hi),va=T.speed(caps[i].link,a),vb=T.speed(caps[i].link,b);
      for (let q=1;q<=list[0];q++){ const z=list[q],L=this.soup.low,H=this.soup.high; if ([0,1,2].some(k=>L[z*3+k]>hi[k]||H[z*3+k]<lo[k])){ continue; } const P=this.soup.pos,N=this.soup.normal,at=k=>[P[z*9+k*3],P[z*9+k*3+1],P[z*9+k*3+2]],tri=[at(0),at(1),at(2)],face=[N[z*3],N[z*3+1],N[z*3+2]];
        let far=-1,gap=0; for (const n of [face,mul(face,-1),...(planes.get(i*1e6+z)||[]),...tri.flatMap((p,k)=>[a,b].map(o=>norm(sub(o,p)))),...tri.map((p,k)=>{ const x=norm(cross(sub(tri[(k+1)%3],p),sub(b,a))); return dot(x,sub(a,p))<0?mul(x,-1):x; }),...tri.flatMap((p,k)=>{ const g=norm(sub(tri[(k+1)%3],p)); return [a,b].map(o=>norm(onPlane(sub(o,p),g))); })]){
          const w=Math.max(...tri.map(p=>dot(n,p))),da=dot(n,a)-w-r,db=dot(n,b)-w-r,d=Math.min(da,db); if (d<-1e-6){ continue; } const g=Math.min(low,Math.max(0,d)*0.5),x=Math.min(roots(Math.max(0,da-g),dot(n,va),A[i]),roots(Math.max(0,db-g),dot(n,vb),A[i])); if (x>far){ far=x; gap=d; } if (far>=t){ break; } }
        if (far<0){ far=0; gap=-1; } cut(far,['ground',i,gap]); } }
    for (const c of pairs){ const n=[c.nx,c.ny,c.nz],a=c.cap,b=c.other; for (let e=0;e<2;e++){ const p=end(a,e),v=dot(n,T.speed(caps[a].link,p)); for (let g=0;g<2;g++){ const q=end(b,g),d=dot(n,p)-dot(n,q)-caps[a].r-caps[b].r; cut(roots(Math.max(d-Math.min(low,c.d*0.5),1e-9),v-dot(n,T.speed(caps[b].link,q)),A[a]+A[b]),['body',a,c.d]); } }
    } return t;
  }
  advance(H){
    const {tree:T,sys,warm}=this; let left=H; this.hits=0; this.part=1;
    while (left>1e-9){
      if (this.hits++>=60){ this.part=1-left/H; T.V.fill(0); T.W.fill(0); break; }
      const h=left,first=this.hits===1; sys.begin(h,first); if (first){ this.muscles(h); } const list=this.contacts(h); this.stops(h); const u=sys.solve().slice(); for (const c of list){ const r=c.row; if (r>=0&&sys.push[r]){ warm.set(c.key,[sys.push[r],sys.push[r+1],sys.push[r+2]]); } }
      if (first){ this.spend(u,h); } T.carry(u); const t=this.until(u,h); T.move(u,t); left-=t; [this.touch,this.next]=[this.next,this.touch]; this.look(this.touch,Math.max(left,H/2)); this.sense();
    }
  }
}
