import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,smooth,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {Body,joints,tune} from './body.js';
import {pair} from './contact.js';
import {solve,mix,gap,free,middle,swivels,least,most} from './arm.js';
export const rules={neck:0.78,share:0.8,lead:0.6,rest:0.5,sink:4,fade:1.2,wake:6,strength:1500,tap:0.18,back:0.55,mark:2.2,far:20,strong:0.75,relax:1.5,elbow:0.2,aside:0.2,reach:0.6,near:0.12,settle:0.2,soft:3e-4,hold:3000,still:1000,floor:20,ahead:0.5,stuck:0.5,pace:0.3,palm:60,shoulder:1000,ease:0.3,quick:0.12,full:0.6,finger:40,move:900,turn:4.5,pull:0.5};
export const names=['left hand','right hand'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<1&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; };
for (const q of spine){ q.down=far(q.j,-1,0); q.back=far(q.j,1,0); q.side=far(q.j,0,1); }
const sum=(k,f)=>spine.filter(f).reduce((s,q)=>s+q[k],0),necks=q=>q.neck,trunk=q=>!q.neck;
const split=(v,k,first,share)=>{ const N=sum(k,necks),B=sum(k,trunk),a=Math.min(v,first/share)*share,n=clamp(a+Math.max(0,v-a-B),0,N),b=Math.min(v-n,B); return q=>q[k]*(q.neck?n/N:b/B); };
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1),z=cross(x,y),t=x[0]+y[1]+z[2]; if (t>0){ const s=Math.sqrt(t+1)*2; return quat.unit([s/4,(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s]); } if (x[0]>y[1]&&x[0]>z[2]){ const s=Math.sqrt(1+x[0]-y[1]-z[2])*2; return quat.unit([(y[2]-z[1])/s,s/4,(y[0]+x[1])/s,(z[0]+x[2])/s]); } if (y[1]>z[2]){ const s=Math.sqrt(1+y[1]-x[0]-z[2])*2; return quat.unit([(z[0]-x[2])/s,(y[0]+x[1])/s,s/4,(z[1]+y[2])/s]); } const s=Math.sqrt(1+z[2]-x[0]-y[1])*2; return quat.unit([(x[1]-y[0])/s,(z[0]+x[2])/s,(z[1]+y[2])/s,s/4]); };
export class Person extends Body{
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],pads:[[0.018,-0.04],[-0.024,-0.04],[0,-0.09]].map(([z,y])=>[x,y,z]),back:[s,0,0]}; });
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===l.root-1); if (l>=0){ return l; } } return -1; });
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.still=0; this.nod=this.side=0; this.tense=1; for (const l of this.limbs){ for (const i of Object.values(l.bars)){ this.speed[i]=rules.pace; } } this.strength=joints.map((j,i)=>spine.some(q=>q.i===i)?rules.strength:tune.relax); for (const l of this.limbs){ Object.assign(l,{mode:'open',press:null,how:null,since:-9,path:null,pull:null,hold:[],load:0,mark:null}); } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  turn(x,y){ this.still=this.t; const [n,s]=this.real(),l=rules.lead; this.nod=clamp(this.nod+y,Math.max(n-l,-sum('down',()=>true)),Math.min(n+l,sum('back',()=>true))); this.side=clamp(this.side+x,Math.max(s-l,-sum('side',()=>true)),Math.min(s+l,sum('side',()=>true))); }
  real(){ return spine.reduce(([a,b],{j})=>{ const v=quat.log(this.shape(j)); return [a+v[0],b+v[1]]; },[0,0]); }
  bend(){
    const {nod,side}=this,a=split(Math.abs(nod),nod<0?'down':'back',rules.neck,1),b=split(Math.abs(side),'side',9,rules.share); for (const q of spine){ const x=Math.sign(nod)*a(q),y=Math.sign(side)*b(q); let k=1; while (!this.fits(q.j,quat.exp(x*k,y*k,0))){ k-=0.02; } this.favorite[q.i]=quat.exp(x*k,y*k,0); }
  }
  look1(H){
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null&&!l.path); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=Math.max(tune.relax,rules.strength*this.tense); }
    if (resting){ const [n,s]=this.real(),k=Math.min(1,rules.sink*H); this.nod+=(n-this.nod)*k; this.side+=(s-this.side)*k; } this.bend();
  }
  press(i){ const l=this.limbs[i]; l.press=this.t; l.how=l.mode==='open'?'aim':'pull'; l.from=this.tree.at(l.end,l.mid); }
  release(i){ const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; l.pull=null; if (held<rules.tap){ this.tap(l); } else if (l.how==='aim'&&l.mark){ this.go(l,l.mark,false); } l.how=l.mark=null; }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=l.pull=null; }
  open(l){ l.mode='open'; l.hold=[]; l.path=l.pull=null; l.since=this.t; }
  tap(l){ if (l.mode!=='open'){ this.open(l); return; } const T=this.tree,p=T.at(l.end,l.mid),m=this.soup.strands.nearest(p,rules.near)??this.soup.nearest(p,rules.near); if (!m){ l.mode='close'; l.path=null; return; } this.go(l,this.seat(l,m.p),true); }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),s=this.soup.strands.nearest(p,0.03),m=this.soup.nearest(p,0.03); return s&&dot(b,sub(p,s.p))>-0.03?s:m&&dot(b,m.n)>0.7?m:null; }
  held(l){ return l.hold.length>0; }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.load=0; l.path=null; this.keep(l); if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); l.hold=l.pads.map(q=>{ const p=T.at(l.end,q); return {at:q,to:p,goal:mad(p,l.n,(m.r??0)+0.002-dot(sub(p,m.p),l.n))}; });
  }
  bars(h){
    super.bars(h); const {tree:T,sys}=this,top=rules.strong*heavy*h; for (const l of this.limbs){ if (!this.held(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map(e=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top,rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      const side=norm(Math.abs(l.n[1])<0.9?cross(up,l.n):cross([1,0,0],l.n)),other=cross(l.n,side); l.rows=l.hold.map(q=>{ const p=T.at(l.end,q.at),e=sub(q.to,p); return [l.n,side,other].map((n,k)=>{ const r=sys.add(q.goal?clamp(dot(e,n)/h*0.5,-0.3,0.3):k===0?clamp(dot(e,n)*3,-0.1,0.1):0,-top/3,k===0?1e9:top/3,rules.soft); T.linear(sys.J,r*dofs,l.end,...p,...n,1); return r; }); }); }
  }
  answer(){ const u=super.answer(); for (const l of this.limbs){ l.rows?.forEach(r=>r.forEach((q,k)=>{ l.sum[k]+=this.sys.push[q]; })); } return u; }
  feel(H){
    const T=this.tree; for (const l of this.limbs){ if (!this.held(l)||!l.rows){ continue; } if (l.hold[0].rope){ l.load+=(l.sum[0]/H/heavy-l.load)*rules.quick; l.hold[0].to=T.at(l.end,l.mid); if (l.load>rules.strong){ this.open(l); } continue; } const f=l.sum.map(x=>x/H/heavy); l.load+=(Math.max(-f[0],Math.hypot(f[1],f[2]))-l.load)*rules.quick; if (l.load>rules.strong*0.95){ this.open(l); continue; }
      for (const q of l.hold){ if (q.goal){ const d=sub(q.goal,q.to),m=len(d); if (m<rules.settle*H){ q.to=q.goal; q.goal=null; } else { q.to=mad(q.to,d,rules.settle*H/m); } continue; } q.to=add(q.to,onPlane(sub(T.at(l.end,q.at),q.to),l.n)); } }
  }
  target(l){
    const T=this.tree,d=this.gaze(),o=mad(this.eye(),norm(cross(d,T.dir(part.head,up))),l.s*rules.aside),hit=this.soup.ray(o,d,rules.far),cord=this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)),v=sub(mad(o,d,cord??hit?.d??rules.far),l.from),long=len(v),n=mul(v,1/long),go=Math.min(long,-rules.back+rules.mark*(this.t-l.press)),hip=T.joint(l.root),q=mad(l.from,n,go),s=sub(l.from,hip),b=dot(s,n),c=b*b-dot(s,s)+rules.reach**2; if (!hit&&cord===null){ return mad(hip,norm(sub(q,hip)),Math.min(dist(q,hip),rules.reach)); } return mad(l.from,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b);
  }
  seat(l,p){
    const T=this.tree,S=this.soup.strands,s=S.nearest(p,0.09),m=s?null:this.soup.nearest(p,0.09),out=norm(sub(p,T.joint(l.root))); if (s){ const n=norm(onPlane(mul(out,-1),s.along)),x=norm(cross(n,s.along)); return {p:mad(s.p,n,s.r+0.004),n,fwd:mul(x,Math.sign(dot(x,cross(up,n)))*l.s||1),cord:true}; }
    if (m){ return {p:mad(m.p,m.n,0.002),n:m.n,fwd:norm(onPlane(lerp(out,up,Math.abs(m.n[1])<0.6?0.6:0),m.n))}; } return {p,n:T.dir(chest,[l.s,0,0]),fwd:out,free:true};
  }
  now(l){ const T=this.tree; return {blade:T.angle[l.root-1],upper:T.rel[l.root].slice(),elbow:(T.angle[l.root+1]+T.angle[l.root+2])/2,palm:T.rel[l.end].slice()}; }
  chosen(l){ const f=this.favorite,b=l.bars; return {blade:f[b.blade],upper:f[b.upper],elbow:f[b.elbow],palm:f[b.palm]}; }
  wish(l,s){ for (const k of ['blade','upper','elbow','palm']){ this.favorite[l.bars[k]]=s[k]; } }
  keep(l,list=['blade','upper','elbow','palm'].map(k=>l.bars[k])){ for (const i of list){ this.favorite[i]=this.shape(joints[i]); } }
  inside(l,g){ const T=this.tree,q=quat.back(T.world[chest]); return {p:quat.turn(q,sub(g.p,T.at(chest,[0,0,0]))),turn:quat.mul(q,g.turn??palmTurn(l,g.n,g.fwd))}; }
  options(l,to){ const now=this.now(l); return (to.free||to.cord?[0]:[0,-0.5,0.5,-1,1,-1.5,1.5]).flatMap(y=>{ const g={...to,fwd:quat.turn(quat.exp(...mul(to.n,y)),to.fwd)},goal=this.inside(l,g); return [0,0.55].flatMap(b=>swivels.map(w=>{ const s=solve(l,goal,w,b); return {w,b,s,to:g,cost:Math.abs(y)*0.15+s.miss*6+s.twist*(g.free?0.1:1.5)+gap(now,s)*0.35+b*0.3}; })); }).sort((a,b)=>a.cost-b.cost); }
  clear(Q,l){
    const E=Q.ends,at=(i,e)=>[E[i*6+e],E[i*6+e+1],E[i*6+e+2]]; let low=1; for (const [a,b] of pairs){ const x=this.own[caps[a].link]===l.i,y=this.own[caps[b].link]===l.i; if (x===y){ continue; } const i=x?a:b,k=x?b:a; if (caps[i].link<=l.root&&/ribs|neck|belly/.test(links[caps[k].link].name)){ continue; } low=Math.min(low,pair(...at(a,0),...at(a,3),...at(b,0),...at(b,3))-caps[a].r-caps[b].r); }
    caps.forEach((c,i)=>{ if (this.own[c.link]!==l.i){ return; } const p=at(i,0),q=at(i,3); for (const k of [0,0.5,1]){ const x=lerp(p,q,k),m=this.soup.nearest(x,0.1); if (m){ low=Math.min(low,(dot(sub(x,m.p),m.n)<0?-m.d:m.d)-c.r); } } }); return low;
  }
  along(g,l,goal){ const u=smooth(0,1,Math.min(1,g.u)); return !g.via?mix(g.from,goal,u,l):u<0.5?mix(g.from,g.via,u*2,l):mix(g.via,goal,u*2-1,l); }
  put(Q,l,s){ Q.angle[l.root-1]=s.blade; Q.rel[l.root]=s.upper; Q.angle[l.root+1]=Q.angle[l.root+2]=s.elbow; Q.rel[l.end]=s.palm; Q.place(); }
  room(l,g,goal){ if (g.via?!free(l,g.from,g.via)||!free(l,g.via,goal):!free(l,g.from,goal)){ return -1; } const Q=this.trial; let low=1; for (let k=1;k<7;k++){ const s=this.along({...g,u:k/6},l,goal); this.put(Q,l,s); low=Math.min(low,this.clear(Q,l)); if (low<-0.05){ break; } } return low; }
  go(l,to,grab){
    const T=this.tree,from=this.now(l),list=this.options(l,to).slice(0,6),dir=(...v)=>T.dir(chest,v),S=T.joint(l.root),half=lerp(T.at(l.end,l.mid),to.p,0.5),point=p=>({p,n:dir(l.s,0,0),fwd:norm(sub(p,S)),free:true}),vias=[null,{...from,upper:middle(l),blade:0},mad(half,up,0.3),mad(half,dir(0,0,-1),0.3),mad(half,dir(l.s,0,-1),0.25),add(S,dir(0.3*l.s,0,-0.15)),add(S,dir(0.55*l.s,0.1,-0.05)),add(S,dir(0.4*l.s,0.35,-0.05))]; this.trial.load(T.save()); let best=null,low=-9;
    for (const v of vias){ const via=v&&(v.upper?v:this.options(l,point(v))[0].s); for (const o of list){ const g={from,via,to:o.to,grab,w:o.w,b:o.b,u:0,wait:0},r=this.room(l,g,o.s); if (r>low){ low=r; best={...g,time:Math.max(0.35,(via?gap(from,via)+gap(via,o.s):gap(from,o.s))/rules.turn)}; } if (r>-0.012){ break; } } if (low>-0.012){ break; } } best.room=low; l.path=best; l.since=this.t; l.mode='open';
  }
  arm(l,H){
    const T=this.tree; if (l.how==='aim'){ l.mark=this.seat(l,this.target(l)); }
    if (l.path){ const g=l.path; g.wait=gap(this.now(l),this.chosen(l))>rules.ahead?g.wait+H:0; if (g.wait===0||g.wait>rules.stuck){ g.u+=H/g.time; } this.wish(l,this.along(g,l,solve(l,this.inside(l,g.to),g.w,g.b))); this.favorite[l.bars.fingers]=g.to.cord?1.2:0.05; this.favorite[l.bars.thumb]=g.to.cord?0.6:0; l.since=this.t; const m=g.u>0.5&&g.grab?this.touching(l):null; if (m){ this.grab(l,m); } else if (g.u>(g.grab?2:1.2)){ l.path=null; if (g.grab){ l.mode='close'; this.keep(l); } } }
    if (l.hold.some(q=>q.goal)){ this.keep(l); } else if (l.how==='pull'&&this.t-l.press>rules.tap){ this.stretch(l,H); }
    const firm=this.held(l)?1-smooth(rules.ease,rules.full,l.load):1,age=l.mode==='open'&&!l.path&&l.press===null?this.t-l.since-rules.relax:-1; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(k==='blade'||k==='upper'?0:rules.elbow); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?tune.relax:k==='fingers'||k==='thumb'?rules.finger:l.path?rules.move:Math.max(tune.relax,(l.pull?k==='elbow'?rules.hold:k==='palm'?rules.palm:rules.shoulder:k==='palm'?rules.palm:rules.still)*firm); }
  }
  stretch(l,H){
    const T=this.tree,q=quat.back(T.world[chest]),S=T.joint(l.root),W=T.joint(l.end),d=quat.turn(q,sub(W,S)),turn=T.world[l.end],spot=long=>({p:add(add(S,quat.turn(T.world[chest],mul(l.pull.d,long))),quat.turn(turn,l.mid)),turn}); if (!l.pull){ l.pull={d:norm(d),long:len(d),way:-1}; const b=T.angle[l.root-1],side=quat.turn(q,[0,0,0]); l.pull.b=b; const mid=this.inside(l,spot(0.3)),now=this.now(l),Q=this.trial,hand=T.at(l.end,l.mid); l.pull.w=swivels.map(w=>{ const s=solve(l,mid,w,b),e=s.elbowAt; Q.load(T.save()); this.put(Q,l,s); Q.pos=add(Q.pos,sub(hand,Q.at(l.end,l.mid))); Q.place(); return {w,c:Math.max(0,-0.01-this.clear(Q,l))*rules.floor+s.miss*6+s.twist*1.5+dist(e,[l.s*0.2,-0.2,0.02])*4+gap(now,s)*0.2}; }).sort((a,b)=>a.c-b.c)[0].w; }
    const g=l.pull,real=len(d); g.long=clamp(g.long+g.way*rules.pull*H,Math.max(least+0.02,real-0.12),Math.min(most-0.005,real+0.12)); if (g.way<0&&g.long<=least+0.021){ g.way=1; } const goal=solve(l,this.inside(l,spot(g.long)),g.w,g.b),was=this.chosen(l); this.wish(l,mix(was,goal,Math.min(1,rules.turn*H/Math.max(1e-6,gap(was,goal))),l));
  }
  step(H){ this.look1(H); for (const l of this.limbs){ this.arm(l,H); l.sum=[0,0,0]; } super.step(H); this.t+=H; this.feel(H); }
}
export {spine};
