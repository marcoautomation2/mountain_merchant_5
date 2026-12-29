import {sub,mul,len,dist,norm,clamp,up} from '../body/vec.js';
import {Tree,links,part,quat,dofs} from '../body/tree.js';
import {nail,nailed,sole} from '../body/nail.js';
import {Body,joints,ties,poses,span} from '../body/body.js';
const tune={force:6000,speed:0.4,turn:1.5,pull:1600};
export const feet=['left ','right '].map(n=>({name:n+'foot',end:part[n+'foot'],root:part[n+'thigh']}));
export class Statue extends Body{
  constructor(soup){ super(soup); Object.assign(this,{drag:null,pin:null,full:true}); this.goals=joints.map(()=>null); }
  pose(...at){
    super.pose(...at); const T=this.tree; this.drag=this.pin=null; this.nails=feet.map(()=>poses[at[0]].frozen?{u:1}:null); if (poses[at[0]].frozen){ this.full=false; }
    this.goals=joints.map(j=>this.full?this.shape(j):null);
  }
  read(t){ const [word,pos,...rest]=t.split(/\s+/),v=[pos,...rest].map(x=>(x||'').split(',').map(Number)); if (word!=='bones'||v.length!==links.length+1||v.some((x,i)=>x.length!==(i>1&&links[i-1].hinge?1:3)||!x.every(isFinite))){ return null; } const T=new Tree(); T.pos=v[0]; links.forEach((l,i)=>{ if (l.hinge){ T.angle[i]=v[i+1][0]; } else { T.rel[i]=quat.exp(...v[i+1]); } }); T.place(); const wrong=[...joints.filter(j=>!this.fits(j,j.kind==='ball'?T.rel[j.low]:T.angle[j.low],5e-4)),...ties.filter(j=>dist(T.at(j.top,j.bars[0].a),T.at(j.low,j.bars[0].b))>j.bars[0].most+5e-4)].map(j=>j.name); if (wrong.length>0){ return wrong; } const own=Object.assign(this.tree,{pos:T.pos,rel:T.rel,angle:T.angle}); own.V.fill(0); own.W.fill(0); own.place(); this.warm.clear(); this.kept.clear(); this.drag=this.pin=null; this.frozen=[]; this.nails=feet.map(()=>null); this.look(this.touch,1/60); this.full=true; this.goals=joints.map(j=>this.shape(j)); return wrong; }
  hang(k){ const l=feet[k]; this.nails[k]=this.nails[k]?null:nail(this,l,this.soup.nearest(this.tree.at(l.end,sole),9)); this.loosen(); }
  loosen(){ this.full=false; this.goals=joints.map(()=>null); }
  step(H){ this.frozen=feet.flatMap((l,k)=>this.nails[k]?[nailed(this,l,this.nails[k],H)]:[]); super.step(H); }
  reach(h,i,p,to,most){
    const {tree:T,sys}=this,e=sub(to,p),k=most/Math.max(len(e),0.1),c=0.15*k,line=links[i].line,J=[[1,0,0],up,[0,0,1]].map(n=>{ const r=new Float64Array(dofs); T.linear(r,0,i,...p,...n,1); return r; });
    for (let a=0;a<line.length;a++){ const d=line[a]; for (const [x,r] of J.entries()){ sys.b[d]+=h*k*e[x]*r[d]; } for (let b=0;b<=a;b++){ const q=line[b]; sys.A[d*dofs+q]+=h*(h*k+c)*(J[0][d]*J[0][q]+J[1][d]*J[1][q]+J[2][d]*J[2][q]); } }
  }
  forces(h){
    super.forces(h); this.aim(h); const T=this.tree;
    if (this.pin){ this.reach(h,this.pin.link,T.at(this.pin.link,this.pin.at),this.pin.to,3000); } if (this.drag){ this.reach(h,this.drag.link,T.at(this.drag.link,this.drag.at),this.drag.to,tune.pull); }
  }
  ask(i,goal){ const j=joints[i],ball=j.kind==='ball',from=this.goals[i]??this.shape(j),v=ball?quat.log(quat.mul(quat.back(from),goal)):goal-from,at=k=>ball?quat.mul(from,quat.exp(...mul(v,k))):from+v*k; let k=1; while (k>0.01 && !this.fits(j,at(k))){ k-=0.02; } this.goals[i]=k>0.01?at(k):from; return k===1; }
  long1(j,b){ const T=this.tree; return dist(T.at(j.top,b.a),T.at(j.low,b.b)); }
  answer(){
    const {sys}=this,give=1e-7,A=sys.A.slice(),b=sys.b.slice(); let bonds=this.bonds,J=sys.J.slice(0,sys.n*dofs);
    while (true){
      for (const {own,r,want} of bonds){ own.forEach((d,x)=>{ sys.b[d]+=r[x]*want/give; for (let y=0;y<=x;y++){ sys.A[d*dofs+own[y]]+=r[x]*r[y]/give; } }); }
      const w=sys.solve(),over=new Set(bonds.filter(q=>Math.abs(q.want-q.own.reduce((s,d,x)=>s+q.r[x]*w[d],0))/give>q.most).map(q=>q.joint)); if (over.size===0){ return w.slice(); }
      sys.A.set(A); sys.b.set(b); sys.J.set(J); for (const q of bonds){ if (over.has(q.joint)){ const o=sys.add(q.want,-q.most,q.most,give)*dofs; q.own.forEach((d,x)=>{ sys.J[o+d]=q.r[x]; }); } } bonds=bonds.filter(q=>!over.has(q.joint)); J=sys.J.slice(0,sys.n*dofs);
    }
  }
  aim(H){ this.steps=joints.map((j,i)=>{ const goal=this.goals[i],now=this.shape(j); if (goal===null){ return null; } let s; if (j.kind==='ball'){ const v=quat.log(quat.mul(quat.back(now),goal)),l=len(v); s=l<tune.turn*H?goal:quat.mul(now,quat.exp(...mul(v,tune.turn*H/l))); } else { s=now+clamp(goal-now,-tune.turn*H/(j.kind==='pair'?2:1),tune.turn*H/(j.kind==='pair'?2:1)); } return j.bars.map(b=>span(j,s,b)); }); }
  bars(h){
    super.bars(h); this.bonds=[]; const {tree:T}=this;
    joints.forEach((j,i)=>{
      if (!this.steps[i]){ return; } const all=j.bars.map(b=>{ const x=T.at(j.top,b.a),y=T.at(j.low,b.b),d=sub(y,x),long=len(d); return {x,y,n:mul(d,1/long),long}; });
      const v=all.map((q,k)=>(this.steps[i][k]-q.long)/h),fast=Math.max(1,Math.max(...v.map(Math.abs))/tune.speed); const own=[]; for (let k=j.top+1;k<=j.low;k++){ const o=links[k]; if (k===j.low||j.kind==='pair'){ for (let d=0;d<o.n;d++){ own.push(o.dof+d); } } } all.forEach((q,k)=>{ const r=new Float64Array(dofs); T.linear(r,0,j.low,...q.y,...q.n,1); T.linear(r,0,j.top,...q.x,...q.n,-1); this.bonds.push({own,r:own.map(d=>r[d]),want:v[k]/fast,most:tune.force*h,joint:i}); });
    });
  }
}
