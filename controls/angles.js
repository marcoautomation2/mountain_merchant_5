import {dot,len,mul} from '../body/vec.js';
import {links,quat,dofs,part as id} from '../body/tree.js';
import {Body,joints} from '../body/body.js';
export const tune={pace:3,all:1300,give:0.02,turn:0.8,edge:0.003,ease:0.2};
const middle=joints.map(j=>{ const s=/^left/.test(j.name)?-1:1; return /upper arm/.test(j.name)?quat.exp(0.85,s*0.2,s*0.8):/thigh/.test(j.name)?quat.exp(1.13,-s*0.35,s*0.42):[1,0,0,0]; }),part=(a,b,u)=>quat.mul(a,quat.exp(...mul(quat.log(quat.mul(quat.back(a),b)),u)));
export class Angles extends Body{
  constructor(soup){ super(soup); for (const k of ['favorite','flow','was']){ this[k]=joints.map(()=>null); } this.strength=joints.map(()=>0); }
  pose(...at){ super.pose(...at); this.favorite=joints.map(j=>this.shape(j)); }
  answer(){
    const {sys,spent,motors,H}=this,load=m=>len([0,1,2].map(k=>k<m.rows.length?(sys.push[m.rows[k]]+m.had[k])/H:0)),hold=(m,x)=>m.rows.forEach((q,d)=>{ const s=m.had[d],top=Math.abs(sys.push[q]+s)*x; sys.lo[q]=-top-s; sys.hi[q]=top-s; }); let u=sys.solve();
    const over=motors.filter(m=>load(m)>m.most*1.001); if (over.length){ over.forEach(m=>hold(m,m.most/load(m))); u=sys.again(); }
    const top={}; motors.forEach(m=>{ top[m.group]=Math.max(top[m.group]||0,load(m)); }); const all=Object.values(top).reduce((a,b)=>a+b,0); if (all>tune.all*1.001){ motors.forEach(m=>hold(m,tune.all/all)); u=sys.again(); }
    this.torque=joints.map(()=>0); motors.forEach(m=>{ this.torque[m.i]=load(m); m.rows.forEach((q,d)=>spent.set(m.i*3+d,m.had[d]+sys.push[q])); }); return u;
  }
  clear(j,a,b){ return [0.15,0.3,0.45,0.6,0.75,0.9].every(u=>this.fits(j,part(a,b,u),tune.edge)); }
  toward(i){ const j=joints[i],a=this.tree.rel[j.low],b=this.favorite[i]; if (len(quat.log(quat.mul(quat.back(a),b)))<tune.turn||this.clear(j,a,b)){ return b; } const u=[0.75,0.5,0.25,0].find(u=>this.clear(j,a,part(middle[i],b,u))); return u===undefined?b:part(middle[i],b,u); }
  bars(h){
    super.bars(h); this.motors=[]; const {tree:T,sys}=this;
    joints.forEach((j,i)=>{
      const id=100+i*100,l=links[j.low],p=l.parent,twin=j.kind==='pair';
      const most=this.strength[i]; if (most===0){ return; }
      const to=j.kind==='ball'?this.toward(i):this.favorite[i],turn=j.kind==='ball'?quat.turn(T.world[j.top],quat.log(quat.mul(to,quat.back(T.rel[j.low])))):[twin?2*this.favorite[i]-T.angle[j.low]-T.angle[p]:this.favorite[i]-T.angle[j.low]],f=this.flow[i]&&to===this.favorite[i]?(j.kind==='ball'?quat.turn(T.world[j.top],this.flow[i]):this.flow[i]):[0,0,0],full=turn.map((x,d)=>x/Math.max(h,tune.ease)+f[d]),rate=Math.min(1,tune.pace/Math.max(Math.sqrt(full.reduce((s,x)=>s+x*x,0)),1e-9)),had=full.map((x,d)=>this.spent.get(i*3+d)??0);
      const rows=full.map((x,d)=>{ const o=this.row(id+60+d,x*rate,-most*this.H-had[d],most*this.H-had[d],tune.give); sys.J[o+l.dof+d]=1; if (twin){ sys.J[o+links[p].dof]=1; } return o/dofs; }); this.motors.push({i,rows,had,most,group:/belly|ribs/.test(j.name)?'belly':/neck|head/.test(j.name)?'neck':j.name});
    });
  }
  flows(H){ joints.forEach((j,i)=>{ const a=this.was[i],b=this.favorite[i],k=j.kind==='pair'?2:1,v=a===null?null:j.kind==='ball'?mul(quat.log(quat.mul(b,quat.back(a))),1/H):[k*(b-a)/H]; this.flow[i]=v&&Math.sqrt(v.reduce((s,x)=>s+x*x,0))<tune.pace*1.05?v:null; this.was[i]=b; }); }
  sight(){ return {p:this.eye(),q:this.tree.world[id.head]}; }
  step(H){ this.H=H; this.flows(H); this.spent=new Map(); super.step(H); }
}
