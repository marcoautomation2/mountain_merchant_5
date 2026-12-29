import {clamp} from './vec.js';
import {part,quat} from './tree.js';
import {Body,joints,tune} from './body.js';
export const rules={neck:0.78,share:0.8,lead:0.6,rest:0.5,sink:4,fade:1.2,wake:6,strength:1500};
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<1&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; };
for (const q of spine){ q.down=far(q.j,-1,0); q.back=far(q.j,1,0); q.side=far(q.j,0,1); }
const sum=(k,f)=>spine.filter(f).reduce((s,q)=>s+q[k],0),necks=q=>q.neck,trunk=q=>!q.neck;
const split=(v,k,first,share)=>{ const N=sum(k,necks),B=sum(k,trunk),a=Math.min(v,first/share)*share,n=clamp(a+Math.max(0,v-a-B),0,N),b=Math.min(v-n,B); return q=>q[k]*(q.neck?n/N:b/B); };
export class Person extends Body{
  constructor(soup){ super(soup); this.t=0; }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.still=0; this.nod=this.side=0; this.tense=1; this.strength=joints.map((j,i)=>spine.some(q=>q.i===i)?rules.strength:tune.relax); }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  turn(x,y){ this.still=this.t; const [n,s]=this.real(),l=rules.lead; this.nod=clamp(this.nod+y,Math.max(n-l,-sum('down',()=>true)),Math.min(n+l,sum('back',()=>true))); this.side=clamp(this.side+x,Math.max(s-l,-sum('side',()=>true)),Math.min(s+l,sum('side',()=>true))); }
  real(){ return spine.reduce(([a,b],{j})=>{ const v=quat.log(this.shape(j)); return [a+v[0],b+v[1]]; },[0,0]); }
  bend(){
    const {nod,side}=this,a=split(Math.abs(nod),nod<0?'down':'back',rules.neck,1),b=split(Math.abs(side),'side',9,rules.share); for (const q of spine){ const x=Math.sign(nod)*a(q),y=Math.sign(side)*b(q); let k=1; while (!this.fits(q.j,quat.exp(x*k,y*k,0))){ k-=0.02; } this.favorite[q.i]=quat.exp(x*k,y*k,0); }
  }
  step(H){ const resting=this.t-this.still>rules.rest; this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=Math.max(tune.relax,rules.strength*this.tense); }
    if (resting){ const [n,s]=this.real(),k=Math.min(1,rules.sink*H); this.nod+=(n-this.nod)*k; this.side+=(s-this.side)*k; } this.bend(); super.step(H); this.t+=H; }
}
export {spine};
