import {add,sub,mul,dot,cross,len,dist,norm,clamp,onPlane,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {bars as ends} from './bars.js';
import {Touch} from './contact.js';
import {System} from './system.js';
export const tune={ground:0.7,bone:0.2,pace:3,all:800,give:0.02,ease:0.2,near:0.004,margin:0.003,ahead:1.2};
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
  Upright:{turn:[-0.03,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.12]],...sole(n,0)])},
  'T pose':{turn:[-0.03,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*1.4]],[n+'thigh',[0,0,s*0.15]],...sole(n,0.15)])},
  'Belly up':{turn:[Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  'Belly down':{turn:[-Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  Folded:{turn:[0,0,0],joints:legs((n,s)=>[[n+'upper arm',[0.5,0,s*0.35]],[n+'elbow',1.1],[n+'forearm',1.1],[n+'thigh',[1.75,0,s*0.12]],[n+'knee',1.3],[n+'shin',1.3],[n+'fingers',1],[n+'toes',0.4]])},
};
export class Body{
  constructor(soup){ Object.assign(this,{soup,tree:new Tree(),touch:new Touch(),next:new Touch(),warm:new Map(),kept:new Map(),favorite:joints.map(()=>null),strength:joints.map(()=>0),only:joints.map(()=>null),flow:joints.map(()=>null),was:joints.map(()=>null)}); this.sys=new System(this.tree); }
  pose(name,p,yaw,lift){
    const T=this.tree,{turn,joints:put}=poses[name]; T.pos=[p[0],p[1],p[2]]; T.rel=links.map(()=>[1,0,0,0]); T.angle.fill(0.03); T.V.fill(0); T.W.fill(0); this.warm.clear(); this.kept.clear();
    T.rel[0]=quat.mul(quat.exp(0,yaw,0),quat.exp(...turn)); for (const [n,v] of Object.entries(put)){ if (Array.isArray(v)){ T.rel[part[n]]=quat.exp(...v); } else { T.angle[part[n]]=v; } } T.place(); T.pos[1]+=2; T.place();
    for (let d;(d=this.near()-lift)>0.004;){ T.pos[1]-=Math.max(0.002,d*0.9); T.place(); } this.look(this.touch,1/60); this.favorite=joints.map(j=>this.shape(j));
  }
  text(){ const T=this.tree,n=v=>v.map(x=>+x.toFixed(4)).join(','); return 'bones '+[n(T.pos),n(quat.log(T.rel[0])),...links.slice(1).map((l,i)=>l.hinge?n([T.angle[i+1]]):n(quat.log(T.rel[i+1])))].join(' '); }
  near(){ const E=this.tree.ends; let low=9; caps.forEach((c,i)=>{ for (const e of [0,3]){ const q=this.soup.nearest([E[i*6+e],E[i*6+e+1],E[i*6+e+2]],2.5); if (q){ low=Math.min(low,q.d-c.r); } } }); return low; }
  look(touch,h){
    const {tree:T,soup}=this,E=T.ends; touch.clear(); touch.fast=caps.map((c,i)=>{ const f=tune.near+T.rush(i)*h*1.3+9.81*h*h; touch.world(soup,i,E,i*6,c.r,f,0); return f; });
    for (const [a,b] of pairs){ touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,touch.fast[a]+touch.fast[b],1); }
  }
  closing(c){ const T=this.tree,p=[c.px,c.py,c.pz],n=[c.nx,c.ny,c.nz]; return -dot(n,T.speed(caps[c.cap].link,p))+(c.kind?dot(n,T.speed(caps[c.other].link,p)):0); }
  rub(c){ return c.kind?tune.bone:tune.ground; }
  contacts(h){
    const {tree:T,sys,touch,warm}=this,out=[],seen=new Map(),place=new Map(); for (const c of touch.list.slice(0,touch.n).sort((a,b)=>a.d-b.d||a.key-b.key)){ if (c.d>skin+tune.margin+h*(tune.ahead*Math.max(0,this.closing(c))+9.81*h)){ continue; } const id=c.kind*1e6+c.cap*1e3+c.other,all=seen.get(id)??seen.set(id,[]).get(id),had=all.filter(q=>Math.abs(q.s-c.s)<0.499&&(c.kind===0||Math.abs(q.so-c.so)<0.499)); if (had.length>4 || had.some(q=>q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } all.push(c); const g=caps[c.cap].link*100+(c.kind?caps[c.other].link:99),twin=place.get(g)??place.set(g,[]).get(g); if (twin.some(q=>Math.abs(q.px-c.px)+Math.abs(q.py-c.py)+Math.abs(q.pz-c.pz)<0.004&&q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } twin.push(c); out.push(c); }
    const list=[]; for (const c of out){
      if (sys.full()){ break; } list.push(c); const n=[c.nx,c.ny,c.nz],w=warm.get(c.key),mu=this.rub(c),x=norm(Math.abs(n[1])<0.8?cross(up,n):cross([1,0,0],n)),z=cross(n,x);
      c.row=sys.add(clamp((skin-c.d)*0.2/h,-1e9,0.05),0,1e9,0.002,-1,mu,w?w[0]*0.9:0); this.pull(c.row,c,n); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[1]*0.9:0),c,x); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[2]*0.9:0),c,z);
    }
    warm.clear(); return list;
  }
  pull(r,c,n){ const {tree:T,sys}=this,o=r*dofs; T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,...n,1); if (c.kind){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,...n,-1); } }
  shape(j){ return j.kind==='ball'?this.tree.rel[j.low].slice():this.tree.angle[j.low]; }
  fits(j,s,slack=1e-6){ return j.bars.every(b=>{ const l=span(j,s,b); return l>b.least-slack&&l<b.most+slack; }); }
  answer(){
    const {sys,spent,motors,H}=this,load=m=>len([0,1,2].map(k=>k<m.rows.length?(sys.push[m.rows[k]]+m.had[k])/H:0)),hold=(m,x)=>m.rows.forEach((q,d)=>{ const s=m.had[d],top=Math.abs(sys.push[q]+s)*x; sys.lo[q]=-top-s; sys.hi[q]=top-s; }); let u=sys.solve();
    const over=motors.filter(m=>load(m)>m.most*1.001); if (over.length){ over.forEach(m=>hold(m,m.most/load(m))); u=sys.again(); }
    const top={}; motors.forEach(m=>{ top[m.group]=Math.max(top[m.group]||0,load(m)); }); const all=Object.values(top).reduce((a,b)=>a+b,0); if (all>tune.all*1.001){ motors.forEach(m=>hold(m,tune.all/all)); u=sys.again(); }
    this.torque=joints.map(()=>0); motors.forEach(m=>{ this.torque[m.i]=load(m); m.rows.forEach((q,d)=>spent.set(m.i*3+d,m.had[d]+sys.push[q])); }); return u;
  }
  bars(h){
    this.motors=[]; const {tree:T,sys}=this,had=this.kept,now=this.kept=new Map(),row=(key,want,lo,hi,give)=>{ const q=sys.add(want,lo,hi,give,-1,0,had.get(key)||0); now.set(key,q); return q*dofs; };
    joints.forEach((j,i)=>{
      const id=100+i*100,l=links[j.low],p=l.parent,twin=j.kind==='pair'; if (twin){ const o=row(id+99,(T.angle[p]-T.angle[j.low])*0.3/this.H,-1e9,1e9,1e-6); sys.J[o+l.dof]=1; sys.J[o+links[p].dof]=-1; }
      const most=this.strength[i],only=this.only[i]; if (most===0){ return; } const turn=j.kind==='ball'?quat.turn(T.world[j.top],quat.log(quat.mul(this.favorite[i],quat.back(T.rel[j.low])))):[twin?2*this.favorite[i]-T.angle[j.low]-T.angle[p]:this.favorite[i]-T.angle[j.low]],f=this.flow[i]?(j.kind==='ball'?quat.turn(T.world[j.top],this.flow[i]):this.flow[i]):[0,0,0],full=turn.map((x,d)=>x/Math.max(h,tune.ease)+f[d]),go=only?[dot(full,only)]:full,rate=Math.min(1,tune.pace/Math.max(Math.sqrt(go.reduce((s,x)=>s+x*x,0)),1e-9)),had=go.map((x,d)=>this.spent.get(i*3+d)??0);
      const rows=go.map((x,d)=>{ const o=row(id+60+d,x*rate,-most*this.H-had[d],most*this.H-had[d],tune.give); if (only){ only.forEach((v,k)=>{ sys.J[o+l.dof+k]=v; }); } else { sys.J[o+l.dof+d]=1; } if (twin){ sys.J[o+links[p].dof]=1; } return o/dofs; }); this.motors.push({i,rows,had,most,group:/belly|ribs/.test(j.name)?'belly':/neck|head/.test(j.name)?'neck':j.name});
    });
    ties.forEach((j,i)=>{ const q=j.bars[0],x=T.at(j.top,q.a),y=T.at(j.low,q.b),d=sub(y,x),long=len(d),n=mul(d,1/long),high=q.most-long; if (high<0.03){ const o=row(i,Math.min(0,-high/h),0,1e9,1e-6); T.linear(sys.J,o,j.low,...y,...n,-1); T.linear(sys.J,o,j.top,...x,...n,1); } });
    joints.forEach((j,i)=>{
      const id=100+i*100,W=T.W,spin=len([0,1,2].map(k=>W[j.low*3+k]-W[j.top*3+k])); j.bars.forEach((b,k)=>{ const x=T.at(j.top,b.a),y=T.at(j.low,b.b),d=sub(y,x),long=len(d),soon=0.004+1.2*h*spin*len(b.b),low=long-b.least,high=b.most-long,put=(key,room,s)=>{ const o=row(key,Math.min(0,-room/h),0,1e9,1e-6),n=mul(d,s/long); T.linear(sys.J,o,j.low,...y,...n,1); T.linear(sys.J,o,j.top,...x,...n,-1); }; if (low<soon){ put(id+20+k,low,1); } if (high<soon){ put(id+40+k,high,-1); } });
    });
  }
  flows(H){ joints.forEach((j,i)=>{ const a=this.was[i],b=this.favorite[i],k=j.kind==='pair'?2:1,v=a===null?null:j.kind==='ball'?mul(quat.log(quat.mul(b,quat.back(a))),1/H):[k*(b-a)/H]; this.flow[i]=v&&Math.sqrt(v.reduce((s,x)=>s+x*x,0))<tune.pace*1.05?v:null; this.was[i]=b; }); }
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
        let far=-1,gap=0; for (const n of [face,mul(face,-1),...(planes.get(i*1e6+z)||[]),...tri.flatMap((p,k)=>[a,b].map(o=>norm(sub(o,p)))),...tri.map(p=>norm(onPlane(sub(a,p),norm(sub(b,a))))),...tri.map((p,k)=>{ const x=norm(cross(sub(tri[(k+1)%3],p),sub(b,a))); return dot(x,sub(a,p))<0?mul(x,-1):x; }),...tri.flatMap((p,k)=>{ const g=norm(sub(tri[(k+1)%3],p)); return [a,b].map(o=>norm(onPlane(sub(o,p),g))); })]){
          const w=Math.max(...tri.map(p=>dot(n,p))),da=dot(n,a)-w-r,db=dot(n,b)-w-r,d=Math.min(da,db); if (d<-1e-6){ continue; } const g=Math.min(low,Math.max(0,d)*0.5),x=Math.min(roots(Math.max(0,da-g),dot(n,va),A[i]),roots(Math.max(0,db-g),dot(n,vb),A[i])); if (x>far){ far=x; gap=d; } if (far>=t){ break; } }
        if (far<0){ far=0; gap=-1; } cut(far,['ground',i,gap]); } }
    for (const c of pairs){ const n=[c.nx,c.ny,c.nz],a=c.cap,b=c.other; for (let e=0;e<2;e++){ const p=end(a,e),v=dot(n,T.speed(caps[a].link,p)); for (let g=0;g<2;g++){ const q=end(b,g),d=dot(n,p)-dot(n,q)-caps[a].r-caps[b].r; cut(roots(Math.max(d-Math.min(low,c.d*0.5),1e-9),v-dot(n,T.speed(caps[b].link,q)),A[a]+A[b]),['body',a,c.d]); } }
    } return t;
  }
  step(H){
    const {tree:T,sys,warm}=this; let left=H; this.H=H; this.flows(H); this.spent=new Map(); this.hits=0; this.cut=0;
    while (left>1e-9){
      if (this.hits++>=60){ this.cut=left/H; T.V.fill(0); T.W.fill(0); break; }
      const h=left,first=this.hits===1; sys.begin(h,first); this.bars(h); const list=this.contacts(h); this.rows=sys.n; const u=this.answer();
      for (const c of list){ const r=c.row; if (sys.push[r]){ warm.set(c.key,[sys.push[r],sys.push[r+1],sys.push[r+2]]); } }
      for (const [k,q] of this.kept){ this.kept.set(k,sys.push[q]*0.9); }
      T.carry(u); const t=this.until(u,h); T.move(u,t); left-=t; [this.touch,this.next]=[this.next,this.touch]; this.look(this.touch,Math.max(left,H/2));
    }
  }
}
