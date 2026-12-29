import {add,sub,mul,dot,cross,len,dist,norm,clamp,onPlane,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {bars as ends} from './bars.js';
import {Touch} from './contact.js';
import {System} from './system.js';
export const tune={soft:3e-4,give:1e-7,ground:0.7,bone:0.2,ball:0.4,hinge:0.15,force:6000,speed:0.4,turn:1.5,pull:300,near:0.004,margin:0.003,ahead:1.2};
const skin=0.002;
const spot=(j,s,b)=>{ const l=links[j.low]; if (j.kind==='ball'){ return add(l.at,quat.turn(s,b)); } const q=quat.exp(...mul(l.hinge,s)),p=add(l.at,quat.turn(q,b)); return j.kind==='hinge'?p:add(links[j.low-1].at,quat.turn(q,p)); };
const span=(j,s,b)=>dist(b.a,spot(j,s,b.b));
const folds=[['left elbow',2],['right elbow',2],['left knee',0],['right knee',0]].map(([name,k])=>{ const low=part[name]+1,j={name,low,top:low-2,kind:'pair'},b=k?{a:[0,-0.19,-0.035],b:[0,-0.08,-0.035]}:{a:[0,-0.29,0.04],b:[0,-0.1,0.04]},x=links[low].range.map(s=>span(j,s,b)); return {...j,bars:[{...b,least:Math.min(...x),most:Math.max(...x)}]}; });
export const joints=[...Object.entries(ends).map(([name,list])=>{ const low=part[name],l=links[low]; return {name,low,top:l.parent,kind:l.hinge?'hinge':'ball',bars:list.map(([a,b,least,most])=>({a:add(l.at,a),b,least,most}))}; }),...folds].sort((a,b)=>a.low-b.low);
const tie=(name,top,a,low,b,most)=>({name,top:part[top],low:part[low],bars:[{a,b,least:0,most}]});
export const ties=[...[['left ',-1],['right ',1]].flatMap(([n,s])=>[tie(n+'pelvis to shin','pelvis',[0.11*s,-0.07,0],n+'shin',[0,-0.06,0],0.5671),tie(n+'pelvis to thigh','pelvis',[0.11*s,-0.07,0],n+'thigh',[0,-0.35,0],0.3897),tie(n+'inner thigh','pelvis',[0,0,0],n+'thigh',[0,-0.3,0],0.394)]),tie('knee to knee','left knee',[0,-0.05,0],'right knee',[0,-0.05,0],0.82)];
const legs=(x,k)=>Object.fromEntries(['left ','right '].flatMap((n,i)=>x(n,i?1:-1)));
const sole=(n,out)=>[[n+'ankle',0.09],[n+'foot',out],[n+'toes',0]];
export const poses={
  Standing:{turn:[-0.03,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.12]],...sole(n,0)])},
  'T pose':{turn:[-0.03,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*1.4]],[n+'thigh',[0,0,s*0.15]],...sole(n,0.15)])},
  'Belly up':{turn:[Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  'Belly down':{turn:[-Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  Folded:{turn:[0,0,0],joints:legs((n,s)=>[[n+'upper arm',[0.5,0,s*0.35]],[n+'elbow',1.1],[n+'forearm',1.1],[n+'thigh',[1.75,0,s*0.12]],[n+'knee',1.3],[n+'shin',1.3],[n+'fingers',1],[n+'toes',0.4]])},
};
export class Body{
  constructor(soup){ Object.assign(this,{soup,tree:new Tree(),touch:new Touch(),next:new Touch(),warm:new Map(),kept:new Map(),drag:null,pin:null,heavy:true,goals:joints.map(()=>null),steps:joints.map(()=>null),full:true}); this.sys=new System(this.tree); }
  pose(name,p,yaw,lift){
    const T=this.tree,{turn,joints:put}=poses[name]; T.pos=[p[0],p[1],p[2]]; T.rel=links.map(()=>[1,0,0,0]); T.angle.fill(0.03); T.V.fill(0); T.W.fill(0); this.warm.clear(); this.kept.clear(); this.drag=this.pin=null;
    T.rel[0]=quat.mul(quat.exp(0,yaw,0),quat.exp(...turn)); for (const [n,v] of Object.entries(put)){ if (Array.isArray(v)){ T.rel[part[n]]=quat.exp(...v); } else { T.angle[part[n]]=v; } } T.place(); T.pos[1]+=2; T.place();
    while (this.near()>lift+0.004){ T.pos[1]-=0.002; T.place(); } this.look(this.touch,1/60); this.goals=joints.map(j=>this.full?this.shape(j):null);
  }
  text(){ const T=this.tree,n=v=>v.map(x=>+x.toFixed(4)).join(','); return 'bones '+[n(T.pos),n(quat.log(T.rel[0])),...links.slice(1).map((l,i)=>l.hinge?n([T.angle[i+1]]):n(quat.log(T.rel[i+1])))].join(' '); }
  read(t){ const [word,pos,...rest]=t.split(/\s+/),v=[pos,...rest].map(x=>(x||'').split(',').map(Number)); if (word!=='bones'||v.length!==links.length+1||v.some((x,i)=>x.length!==(i>1&&links[i-1].hinge?1:3)||!x.every(isFinite))){ return null; } const T=new Tree(); T.pos=v[0]; links.forEach((l,i)=>{ if (l.hinge){ T.angle[i]=v[i+1][0]; } else { T.rel[i]=quat.exp(...v[i+1]); } }); T.place(); const wrong=[...joints.filter(j=>!this.fits(j,j.kind==='ball'?T.rel[j.low]:T.angle[j.low],5e-4)),...ties.filter(j=>dist(T.at(j.top,j.bars[0].a),T.at(j.low,j.bars[0].b))>j.bars[0].most+5e-4)].map(j=>j.name); if (wrong.length>0){ return wrong; } const own=Object.assign(this.tree,{pos:T.pos,rel:T.rel,angle:T.angle}); own.V.fill(0); own.W.fill(0); own.place(); this.warm.clear(); this.kept.clear(); this.drag=this.pin=null; this.look(this.touch,1/60); this.full=true; this.goals=joints.map(j=>this.shape(j)); return wrong; }
  near(){ const E=this.tree.ends; let low=9; caps.forEach((c,i)=>{ for (const e of [0,3]){ const q=this.soup.nearest([E[i*6+e],E[i*6+e+1],E[i*6+e+2]],2.5); if (q){ low=Math.min(low,q.d-c.r); } } }); return low; }
  look(touch,h){
    const {tree:T,soup}=this,E=T.ends; touch.clear(); touch.fast=caps.map((c,i)=>{ const f=tune.near+T.rush(i)*h*1.3+9.81*h*h; touch.world(soup,i,E,i*6,c.r,f,0); return f; });
    for (const [a,b] of pairs){ touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,touch.fast[a]+touch.fast[b],1); }
  }
  reach(h,i,p,to,most){
    const {tree:T,sys}=this,e=sub(to,p),k=most/Math.max(len(e),0.1),c=0.15*k,line=links[i].line,J=[[1,0,0],up,[0,0,1]].map(n=>{ const r=new Float64Array(dofs); T.linear(r,0,i,...p,...n,1); return r; });
    for (let a=0;a<line.length;a++){ const d=line[a]; for (const [x,r] of J.entries()){ sys.b[d]+=h*k*e[x]*r[d]; } for (let b=0;b<=a;b++){ const q=line[b]; sys.A[d*dofs+q]+=h*(h*k+c)*(J[0][d]*J[0][q]+J[1][d]*J[1][q]+J[2][d]*J[2][q]); } }
  }
  forces(h){
    const {tree:T,sys}=this; links.forEach(l=>{ for (let d=l.free?dofs:l.dof;d<l.dof+l.n;d++){ sys.A[d*dofs+d]+=h*(l.ball?tune.ball:tune.hinge)*Math.min(1,l.mass/2); } });
    if (this.pin){ this.reach(h,this.pin.link,T.at(this.pin.link,this.pin.at),this.pin.to,3000); } if (this.drag){ this.reach(h,this.drag.link,T.at(this.drag.link,this.drag.at),this.drag.to,tune.pull); }
  }
  closing(c){ const T=this.tree,p=[c.px,c.py,c.pz],n=[c.nx,c.ny,c.nz]; return -dot(n,T.speed(caps[c.cap].link,p))+(c.kind?dot(n,T.speed(caps[c.other].link,p)):0); }
  strength(j){ return tune.force; }
  borne(c){ return false; }
  contacts(h){
    const {tree:T,sys,touch,warm}=this,out=[],seen=new Map(),place=new Map(); for (const c of touch.list.slice(0,touch.n).sort((a,b)=>a.d-b.d||a.key-b.key)){ if (this.borne(c)){ continue; } if (c.d>skin+tune.margin+h*(tune.ahead*Math.max(0,this.closing(c))+9.81*h)){ continue; } const id=c.kind*1e6+c.cap*1e3+c.other+(c.s>0.5?0.5:0)+(c.so>0.5?0.25:0),had=seen.get(id)||[]; if (had.length>4 || had.some(q=>q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } had.push(c); seen.set(id,had); const g=caps[c.cap].link*100+(c.kind?caps[c.other].link:99),twin=place.get(g)??place.set(g,[]).get(g); if (twin.some(q=>Math.abs(q.px-c.px)+Math.abs(q.py-c.py)+Math.abs(q.pz-c.pz)<0.004&&q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } twin.push(c); out.push(c); }
    const list=[]; for (const c of out){
      if (sys.full()){ break; } list.push(c); const n=[c.nx,c.ny,c.nz],w=warm.get(c.key),mu=c.kind?tune.bone:tune.ground,x=norm(Math.abs(n[1])<0.8?cross(up,n):cross([1,0,0],n)),z=cross(n,x);
      c.row=sys.add(clamp((skin-c.d)/h,-1e9,0.05),0,1e9,1e-5,-1,mu,w?w[0]*0.9:0); this.pull(c.row,c,n); this.pull(sys.add(0,0,1e9,tune.soft,c.row,mu,w?w[1]*0.9:0),c,x); this.pull(sys.add(0,0,1e9,tune.soft,c.row,mu,w?w[2]*0.9:0),c,z);
    }
    warm.clear(); return list;
  }
  pull(r,c,n){ const {tree:T,sys}=this,o=r*dofs; T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,...n,1); if (c.kind){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,...n,-1); } }
  shape(j){ return j.kind==='ball'?this.tree.rel[j.low].slice():this.tree.angle[j.low]; }
  fits(j,s,slack=1e-6){ return j.bars.every(b=>{ const l=span(j,s,b); return l>b.least-slack&&l<b.most+slack; }); }
  ask(i,goal){ const j=joints[i],ball=j.kind==='ball',from=this.goals[i]??this.shape(j),v=ball?quat.log(quat.mul(quat.back(from),goal)):goal-from,at=k=>ball?quat.mul(from,quat.exp(...mul(v,k))):from+v*k; let k=1; while (k>0.01 && !this.fits(j,at(k))){ k-=0.02; } this.goals[i]=k>0.01?at(k):from; return k===1; }
  long1(j,b){ const T=this.tree; return dist(T.at(j.top,b.a),T.at(j.low,b.b)); }
  answer(){
    const {sys,bonds}=this,A=sys.A.slice(),b=sys.b.slice(),soft=new Map(); let J=sys.J.slice(0,sys.n*dofs);
    for (let turn=0;;turn++){
      for (const {own,r,want,joint} of bonds){ const give=tune.give*(soft.get(joint)??1); own.forEach((d,x)=>{ sys.b[d]+=r[x]*want/give; for (let y=0;y<=x;y++){ sys.A[d*dofs+own[y]]+=r[x]*r[y]/give; } }); }
      const w=sys.solve(),load=new Map(); for (const q of bonds){ const f=Math.abs(q.want-q.own.reduce((s,d,x)=>s+q.r[x]*w[d],0))/(tune.give*(soft.get(q.joint)??1)*q.most); if (f>(load.get(q.joint)??1.05)){ load.set(q.joint,f); } } this.turns=turn; if (load.size===0||turn>11){ return w.slice(); }
      sys.A.set(A); sys.b.set(b); sys.J.set(J); for (const q of this.spare){ if (load.has(q.joint)&&!soft.has(q.joint)){ sys.J.set(q.r,sys.add(q.want,0,1e9,1e-6)*dofs); } } J=sys.J.slice(0,sys.n*dofs); for (const [k,f] of load){ soft.set(k,(soft.get(k)??1)*f*1.1); }
    }
  }
  aim(H){ this.steps=joints.map((j,i)=>{ const goal=this.goals[i],now=this.shape(j); if (goal===null){ return null; } let s; if (j.kind==='ball'){ const v=quat.log(quat.mul(quat.back(now),goal)),l=len(v); s=l<tune.turn*H?goal:quat.mul(now,quat.exp(...mul(v,tune.turn*H/l))); } else { s=now+clamp(goal-now,-tune.turn*H/(j.kind==='pair'?2:1),tune.turn*H/(j.kind==='pair'?2:1)); } return j.bars.map(b=>span(j,s,b)); }); }
  bars(h){
    this.bonds=[]; this.spare=[]; const {tree:T,sys}=this,had=this.kept,now=this.kept=new Map(),row=(key,want,lo,hi,give)=>{ const q=sys.add(want,lo,hi,give,-1,0,had.get(key)||0); now.set(key,q); return q*dofs; };
    ties.forEach((j,i)=>{ const q=j.bars[0],x=T.at(j.top,q.a),y=T.at(j.low,q.b),d=sub(y,x),long=len(d),n=mul(d,1/long),high=q.most-long; if (high<0.03){ const o=row(i,Math.min(0,-high/h),0,1e9,1e-6); T.linear(sys.J,o,j.low,...y,...n,-1); T.linear(sys.J,o,j.top,...x,...n,1); } });
    joints.forEach((j,i)=>{
      const id=100+i*100,l=links[j.low],p=l.parent,W=T.W; if (j.kind==='pair'){ const o=row(id+99,(T.angle[p]-T.angle[j.low])*0.3/h,-1e9,1e9,1e-6); sys.J[o+l.dof]=1; sys.J[o+links[p].dof]=-1; }
      const spin=len([0,1,2].map(k=>W[j.low*3+k]-W[j.top*3+k])),all=j.bars.map((b,k)=>{ const x=T.at(j.top,b.a),y=T.at(j.low,b.b),d=sub(y,x),long=len(d); return {b,k,x,y,n:mul(d,1/long),long}; }),put=(o,q,s)=>{ T.linear(sys.J,o,j.low,...q.y,...q.n,s); T.linear(sys.J,o,j.top,...q.x,...q.n,-s); };
      if (this.steps[i]){ const v=all.map((q,k)=>(this.steps[i][k]-q.long)/h),fast=Math.max(1,Math.max(...v.map(Math.abs))/tune.speed); const own=[]; for (let k=j.top+1;k<=j.low;k++){ const o=links[k]; if (k===j.low||j.kind==='pair'){ for (let d=0;d<o.n;d++){ own.push(o.dof+d); } } } all.forEach((q,k)=>{ const r=new Float64Array(dofs); T.linear(r,0,j.low,...q.y,...q.n,1); T.linear(r,0,j.top,...q.x,...q.n,-1); this.bonds.push({own,r:own.map(d=>r[d]),want:v[k]/fast,most:this.strength(j)*h,joint:i}); }); }
      for (const q of all){ const soon=0.004+1.2*h*spin*len(q.b.b),low=q.long-q.b.least,high=q.b.most-q.long; if (this.steps[i]){ for (const [d,s] of [[low,1],[high,-1]]){ if (d<soon+0.01){ const r=new Float64Array(dofs); T.linear(r,0,j.low,...q.y,...q.n,s); T.linear(r,0,j.top,...q.x,...q.n,-s); this.spare.push({joint:i,r,want:Math.min(0,-d/h)}); } } continue; } if (low<soon){ put(row(id+20+q.k,Math.min(0,-low/h),0,1e9,1e-6),q,1); } if (high<soon){ put(row(id+40+q.k,Math.min(0,-high/h),0,1e9,1e-6),q,-1); } }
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
  step(H){
    const {tree:T,sys,warm}=this; let left=H; this.hits=0; this.cut=0;
    while (left>1e-9){
      if (this.hits++>=60){ this.cut=left/H; T.V.fill(0); T.W.fill(0); break; }
      const h=left,first=this.hits===1; sys.begin(h,first&&this.heavy); if (first){ this.forces(h); this.aim(H); } this.bars(h); const list=this.contacts(h); this.rows=sys.n; const u=this.answer();
      for (const c of list){ const r=c.row; if (sys.push[r]){ warm.set(c.key,[sys.push[r],sys.push[r+1],sys.push[r+2]]); } }
      for (const [k,q] of this.kept){ this.kept.set(k,sys.push[q]*0.9); }
      T.carry(u); const t=this.until(u,h); T.move(u,t); left-=t; [this.touch,this.next]=[this.next,this.touch]; this.look(this.touch,Math.max(left,H/2));
    }
  }
}
