import {add,sub,mul,mad,dot,len,norm,dist,cross,clamp,mix,atan2,up,cos,sin} from '../body/vec.js';
import {part} from '../body/tree.js';
const pace=0.03,pairs=[[0,3],[1,2]];
export class Climber{
  constructor(b,act,turn,arch,rnd,noise=0.03){ Object.assign(this,{b,act,turn,arch,rnd,noise,spot:null,way:0,pair:0,steps:0,says:()=>{},seen:()=>{}}); this.play=this.run(); }
  step(){ this.play.next(); }
  jitter(k=this.noise){ return (this.rnd()+this.rnd()+this.rnd()-1.5)*k*1.4; }
  at(l){ return l.arm?this.b.tree.at(l.end,l.mid):this.b.tree.at(l.end+1,[0,-0.018,-0.05]); }
  *wait(s,until=()=>false){ for (let i=0;i<s*60&&!until();i++){ this.look(); yield; } }
  look(){
    const {b}=this,T=b.tree,g=b.looks(),w=norm(sub(this.spot?.p??this.front(),b.sight().p)),c=cross(g,w),size=len(c),angle=atan2(size,dot(g,w)),go=Math.min(pace,angle*0.12)/Math.max(size,1e-6); this.off=angle;
    if (angle>0.01){ this.turn(dot(c,T.dir(part.head,up))*go,dot(c,T.dir(part.head,[1,0,0]))*go); }
  }
  here(){
    const {walls,size}=this.arch,c=this.b.tree.joint(0); let best=null; walls.forEach((w,k)=>{ const d=sub(c,w.p),v=dot(d,w.y),e=Math.max(0,-v,v-size)+Math.abs(dot(d,w.n)); if (!best||e<best.e){ best={e,k,w,v,u:dot(d,w.x),q:mad(c,w.n,-dot(d,w.n))}; } }); return best;
  }
  on(p,n){ const h=this.b.soup.ray(mad(p,n,0.8),mul(n,-1),1.8); return h?h.p:p; }
  axes(){ const {w,v,u,q}=this.here(),c=norm(add(w.y,mul(w.x,-1/3-(u+v/3-0.5)*0.5))),h=norm(add(mul(c,cos(this.way)),mul(cross(c,w.n),-sin(this.way)))); return {w,q,c,h,s:cross(h,w.n)}; }
  front(){ const {w,q,h}=this.axes(); return this.on(mad(q,h,this.far??(w.angle>40?1.1:1.7)),w.n); }
  goal(l){
    const {w,q,c,h,s}=this.axes(); return this.on(mad(mad(mad(q,h,(l.arm?this.hands??(w.angle>40?0.6:0.8):-(this.feet??0.2+0.45*clamp((w.angle-30)/30,0,1)))+this.jitter()),s,l.s*(l.arm?0.24:0.18)+this.jitter()),c,this.ahead??0.25),w.n);
  }
  trace(...x){ this.log?.(...x); }
  *move(i){
    const l=this.b.limbs[i],p=this.goal(l); if (Math.abs(this.here().w.angle)>40){ this.spot={p,l}; } yield* this.wait(this.spot?1.2:0.8,()=>this.off<(this.spot?0.03:0.1)); const t0=this.b.t; this.act('press',i); let near=9; yield* this.wait(1.2,()=>{ const e=l.mark?.p?dist(l.mark.tip??l.mark.p,p):9; if (e>near+0.02){ return true; } near=Math.min(near,e); return e<0.04; }); yield* this.wait(0.04*this.rnd()); this.act('release',i); this.trace('limb',i,'off',this.off,'want from limb',dot(sub(p,this.at(l)),this.axes().c),'held',this.b.t-t0,'mark off',near); if (this.spot){ yield* this.wait(1.2,()=>this.b.held(l)); this.spot=null; } return near;
  }
  *level(a,b,want){ const l=this.b.limbs[a],m=this.b.part(l); if (want>m.level+0.1){ this.act('press',a); this.act('press',b); yield* this.wait(0.1); this.act('release',a); this.act('release',b); yield* this.wait(0.3); } if (want<m.level-0.08){ this.act('press',a); this.act('press',b); yield* this.wait(1.8,()=>m.level<=want); this.act('release',a); this.act('release',b); yield* this.wait(0.3); } }
  *tour(){ for (const i of [0,1,2,3]){ const l=this.b.limbs[i]; this.spot={p:this.at(l)}; yield* this.wait(1); this.spot.p=this.at(l); yield* this.wait(0.6); this.seen(i,this.off); } this.spot=null; }
  *run(){
    for (;;){
      const {w,v}=this.here(),back=w.angle<(v>0?-20:-25)&&this.reverse!==false?Math.PI:0; this.way+=clamp(back-this.way,-0.45,0.45); yield* this.level(0,1,this.arms??(w.angle>40?0.75:1)); yield* this.level(2,3,this.b.arms().some(l=>this.b.held(l))?this.legs??(w.angle>40?1:0.8):w.angle>40?1:0.5);
      const ids=pairs[this.pair^=1],l=ids.map(i=>this.b.limbs[i]),miss=[]; for (const i of ids){ const l=this.b.limbs[i]; if (!l.arm&&this.b.held(l)&&dot(sub(this.goal(l),this.at(l)),this.axes().c)<0.05){ continue; } miss.push(yield* this.move(i)); } yield* this.wait(1.5,()=>l.every(l=>!l.to&&!l.think&&(!l.path||l.path.u>=1))); this.says(ids,l,miss); if (++this.steps%8===0){ yield* this.tour(); }
    }
  }
}
