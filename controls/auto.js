import * as foot from './foot.js';
import {add,sub,mul,mad,dot,len,norm,dist,cross,clamp,atan2,up} from '../body/vec.js';
import {part} from '../body/tree.js';
const tied=foot.tied&&!foot.magic,pace=0.04,tap=4,ahead=-0.6,[stride,far,close]=tied?[0.15,0.7,0.45]:[0.25,2,0.8],wide=0.11,bend=0.15,reach=1.045;
export class Auto{
  constructor(b,act,turn,say){ Object.assign(this,{b,act,turn,say,next:null,busy:false,idle:0,last:3,spot:null,lift:ahead}); this.play=this.run(); }
  up(){ const T=this.b.tree,h=T.joint(0)[1]; return this.b.legs().some(l=>l.mode==='grab'&&h-this.foot(l)[1]>0.7); }
  ask(way){ this.next=way; }
  step(){ this.play.next(); }
  *wait(s,until=()=>false){ for (let i=0;i<s*60&&!until();i++){ this.look(); yield; } }
  look(){ const T=this.b.tree,g=this.b.gaze(),w=this.spot?.()??this.way(this.lift),c=cross(g,w),size=len(c),angle=atan2(size,dot(g,w)),go=Math.min(pace,angle*0.15)/Math.max(size,1e-6); this.off=angle; this.turn(dot(c,T.dir(part.head,up))*go,dot(c,T.dir(part.head,[1,0,0]))*go||1e-4); }
  way(lift){ return [-Math.sin(this.yaw)*Math.cos(lift),Math.sin(lift),-Math.cos(this.yaw)*Math.cos(lift)]; }
  foot(l){ return this.b.tree.at(l.end,l.mid); }
  *tap(...ids){ this.say('tap',ids); for (const i of ids){ this.act('press',i); } yield* this.wait(tap/60); for (const i of ids){ this.act('release',i); } yield* this.wait(0.05); }
  *push(...ids){ yield* this.bar(1,...ids); }
  *straight(...ids){ const {lift}=this,ok=()=>this.b.tree.dir(part['ribs 3'],up)[1]>0.95; if (!ok()){ this.lift=1.2; yield* this.wait(1.8,ok); this.lift=lift; yield* this.wait(1); if (!ok()){ yield* this.push(...ids); } } }
  face(){ const T=this.b.tree,u=T.dir(0,up),v=u[1]>0.7?T.dir(0,[0,0,-1]):mul(u,-1); this.yaw=atan2(-v[0],-v[2]); }
  *run(){
    this.face();    if (!this.up()){ this.next='rise'; } for (;;){ if (!this.next){ this.idle+=1/60; const s=k=>Math.sin(this.idle*k),grow=Math.min(1,this.idle/2),yaw=this.yaw,lift=this.lift; this.yaw+=grow*(0.3*s(0.6)+0.15*s(0.23)); this.lift+=grow*(0.15+0.15*s(0.43)); this.look(); this.yaw=yaw; this.lift=lift; yield; continue; } this.idle=0; const way=this.next; this.next=null; this.busy=true; for (let k=0;k<6&&!this.up();k++){ if (k>0){ yield* this.flat(); } yield* this.rise(); } if (way!=='rise'&&this.up()){ yield* this.walk(way); } this.busy=false; }
  }
  goal(l,o,long){ const h=this.way(0),side=norm(cross(h,up)),hip=this.b.tree.joint(l.root),at=k=>mad(mad(this.foot(o),h,long*k),side,l.s*2*wide); let k=1; while (k>-0.5&&dist(at(k),hip)>reach){ k-=0.05; } return at(k); }
  aim(l,to){ const {b}=this,f=this.foot(l),h=this.way(0),d=sub(to,f),flat=norm([d[0],0,d[2]]),way=mul(flat,Math.sign(dot(flat,h))||1),long=len([d[0],0,d[2]])+0.1,eye=b.eye(),at=k=>mad(f,way,k),ahead=k=>{ const v=sub(at(k),eye); return Math.hypot(v[0],v[2]); }; let k=dot(flat,way)<0?far:Math.max(long,far*dot(way,h)**2); while (k<4&&ahead(k)<close){ k+=0.1; } const p=at(k),T=b.tree,g=b.gaze(),o=mad(b.eye(),norm(cross(g,T.dir(part.head,up))),l.s*l.wide); return norm(sub(p,o)); }
  *place(ids,to,mark){
    const l=ids.map(i=>this.b.limbs[i]),open=l.filter(l=>l.mode!=='open').map(l=>l.i); if (open.length){ yield* this.tap(...open); } this.spot=()=>norm(sub(to,this.b.eye())); yield* this.wait(1.5,()=>this.off<0.2); for (const i of ids){ this.act('press',i); }
    const best=ids.map(()=>9); let rest=l; yield* this.wait(3,()=>{ rest=rest.filter(l=>{ const k=ids.indexOf(l.i),e=l.mark?dist(l.mark.p,mark(l)):9,done=e<0.03||best[k]<0.3&&e>best[k]+0.02; best[k]=Math.min(best[k],e); if (done){ this.act('release',l.i); } return !done; }); return !rest.length; }); for (const q of rest){ this.act('release',q.i); }
    yield* this.wait(0.05); yield* this.wait(3,()=>l.every(l=>!l.think&&(!l.path||l.path.u>=1))); const low=()=>l.filter(l=>this.low(l)); yield* this.wait(2,()=>low().length===l.length); const down=low().map(l=>l.i); if (!down.length){ return; } yield* this.tap(...down); yield* this.wait(1.2,()=>down.every(i=>this.b.limbs[i].mode==='grab'));
  }
  *bar(level,...ids){ this.say('bar'+level+':',ids); for (const i of ids){ this.act('press',i); } yield* this.wait(0.2); const was={}; for (let rest=ids,n=0;rest.length&&n<240;n++){ rest=rest.filter(i=>{ const e=Math.abs(this.b.limbs[i].level-level),done=e<0.004||e<0.1&&e>was[i]; was[i]=e; if (done){ this.act('release',i); } return !done; }); this.look(); yield; } }
  low(l){ const f=this.foot(l),g=this.b.soup.ray([f[0],f[1]+0.3,f[2]],[0,-1,0],1); return !!g&&f[1]-g.p[1]<0.08; }
  *flat(){ this.say('flat',[]); const ids=this.b.legs().filter(l=>l.mode!=='open').map(l=>l.i); if (ids.length){ yield* this.tap(...ids); } for (let i=0;i<240;i++){ yield; } }
  bad(){ const T=this.b.tree,side=norm(cross(this.way(0),up)); return Math.abs(dot(T.dir(part['ribs 3'],up),side))>0.6; }
  *rise(){
    const front=()=>this.b.tree.dir(part['ribs 3'],[0,0,-1])[1]; if (front()<-0.2){ this.say('roll',[]); this.spot=()=>[0,1,0]; yield* this.wait(2.5); for (let k=0;k<4&&front()<0.7;k++){ const T=this.b.tree,s=Math.sign(T.dir(0,[1,0,0])[1])||1,ids=this.b.limbs.filter(l=>l.s===s).map(l=>l.i); for (const i of ids){ if (this.b.limbs[i].mode!=='open'){ yield* this.tap(i); } } for (const i of ids){ this.act('press',i); } yield* this.wait(1.1); for (const i of ids){ this.act('release',i); } this.say('front'+front().toFixed(2)+':',ids); yield* this.wait(2,()=>front()>0.7); } this.spot=null; } this.face(); const {b}=this,T=b.tree,[L,R]=b.legs(),h=this.way(0),side=norm(cross(h,up)),ground=p=>b.soup.ray([p[0],p[1]+1,p[2]],[0,-1,0],4).p,spot=()=>ground(mad(T.joint(0),h,0.4)),mark=l=>ground(mad(spot(),side,l.s*wide));
    this.lift=-0.6; for (let k=0;k<3;k++){ const ids=[L,R].filter(l=>l.mode!=='grab'||dist(this.foot(l),mark(l))>0.2).map(l=>l.i); if (!ids.length||b.lift){ break; } if (k>0&&this.bad()){ return; } yield* this.place(ids,spot(),mark); this.spot=null; this.say('placed '+[L,R].map(l=>l.mode+(dist(this.foot(l),mark(l))*100).toFixed(0)),[]); }
    this.spot=null; this.lift=-0.6; yield* this.wait(0.2); this.say('hip'+(T.joint(0)[1]-this.foot(L)[1]).toFixed(2),[]); if (b.lift){ this.lift=0; yield* this.wait(3,()=>T.joint(0)[1]-this.foot(L)[1]>0.93); yield* this.wait(1); yield* this.straight(2,3); this.lift=ahead; return; } if (this.bad()||[L,R].some(l=>l.mode!=='grab')){ return; } yield* this.bar(0,2,3); yield* this.wait(0.3); this.say('hip'+(T.joint(0)[1]-this.foot(L)[1]).toFixed(2),[]); yield* this.bar(1,2,3); this.lift=0; yield* this.wait(1.5); yield* this.straight(2,3); this.lift=ahead;
  }
  *shift(l,o){
    const side=norm(cross(this.way(0),up)),off=()=>dot(sub(this.b.tree.centre().c,this.foot(o)),side)*-o.s; this.lift=-1.3; if (l.mode==='grab'&&l.level<0.99){ yield* this.push(l.i); } let level=Math.min(o.level,0.99); for (let k=0;k<6;k++){ yield* this.wait(0.5); const e=off()-0.02; this.say('off'+(e*100).toFixed(0)+' ',[]); if (Math.abs(e)<0.02){ break; } level=Math.max(0.8,Math.min(1,level-e*0.15)); yield* this.bar(level,o.i); }
  }
  *walk(way){
    const {b}=this,[L,R]=b.legs(),back=way==='back'; this.yaw+=way==='left'?bend:way==='right'?-bend:0; yield* this.wait(1,()=>this.off<0.05); const h=this.way(0),along=l=>dot(this.foot(l),h),d=along(L)-along(R),l=Math.abs(d)<0.08?(way==='left'?L:way==='right'?R:this.last===2?R:L):(d<0)!==back?L:R,o=l===L?R:L; this.last=l.i;
    const {lift}=this; if (tied&&o.mode==='grab'){ yield* this.shift(l,o); } for (let k=0;k<4&&(l.mode!=='grab'||k===0);k++){
      if (l.mode!=='open'){ yield* this.tap(l.i); } const to=this.goal(l,o,k>0?0:(back?-1:1)*stride); this.spot=()=>this.aim(l,to); this.say('hold',[l.i]); yield* this.wait(1,()=>this.off<0.03); this.act('press',l.i);
      let near=9; yield* this.wait(2.5,()=>{ const e=l.mark?dist(l.mark.p,to):9; if (near<0.25&&e>near+0.05){ return true; } near=Math.min(near,e); return e<0.015; }); this.act('release',l.i); this.spot=null; this.say('wait'+(near*100).toFixed(0)+':',[l.i]);
      yield* this.wait(0.05); yield* this.wait(3,()=>!l.think&&(!l.path||l.path.u>=1)); yield* this.wait(0.1); this.say('miss'+(dist(this.foot(l),to)*100).toFixed(0)+':',[l.i]); yield* this.tap(l.i); yield* this.wait(1.2,()=>l.mode==='grab'||!l.path&&!l.think&&!l.take);
    } if (l.mode==='grab'){ yield* this.push(l.i); } this.lift=lift; yield* this.wait(0.5); yield* this.straight(...b.legs().filter(l=>l.mode==='grab').map(l=>l.i));
  }
}
