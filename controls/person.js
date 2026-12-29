import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,smooth,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {Body,joints,tune} from './body.js';
import {pair} from './contact.js';
import {solve,mix,gap,free,middle,facing,armpit,swivels,least,most} from './arm.js';
export const rules={neck:0.78,share:0.8,lead:0.9,rest:0.5,sink:4,fade:1.2,wake:6,trunk:176,throat:50,leg:150,arm:73,bend:0.3,fold:1,swing:20,tap:0.18,back:0.55,mark:2.2,far:20,strong:0.75,relax:1.5,elbow:0.2,aside:0.2,reach:0.6,near:0.12,soft:3e-4,light:0.2,cord:30000,damp:800,slack:0.02,renew:8,floor:20,ahead:0.5,stuck:0.5,pace:0.3,palm:16,ease:0.45,quick:0.12,full:0.72,finger:16,turn:4.5,pull:0.3};
export const names=['left hand','right hand'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<2.6&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; };
for (const q of spine){ q.down=far(q.j,-1,0); q.back=far(q.j,1,0); q.side=far(q.j,0,1); }
const folded=s=>{ const d=quat.turn(s,[0,-1,0]); return Math.atan2(-d[2],-d[1]); };
const hips=['left thigh','right thigh'].map(n=>({i:at(n),knee:at(n.replace('thigh','knee')),leg:links.flatMap((l,i)=>/thigh|knee|shin|ankle|foot|toes/.test(l.name)&&l.name.split(' ')[0]===n.split(' ')[0]?[i]:[]),j:joints[at(n)],fold:far(joints[at(n)],1,0),open:far(joints[at(n)],-1,0)})),deep=Math.min(...hips.map(q=>q.fold)),flat=-Math.min(...hips.map(q=>q.open));
const sum=(k,f)=>spine.filter(f).reduce((s,q)=>s+q[k],0),necks=q=>q.neck,trunk=q=>!q.neck;
const split=(v,k,first,share)=>{ const N=sum(k,necks),B=sum(k,trunk),a=Math.min(v,first/share)*share,n=clamp(a+Math.max(0,v-a-B),0,N),b=Math.min(v-n,B); return q=>q[k]*(q.neck?n/N:b/B); };
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1); return facing(x,y,cross(x,y)); };
export class Person extends Body{
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],corners:[[-0.03,-0.032],[-0.03,0.03],[-0.09,-0.032],[-0.09,0.03]].map(([y,z])=>({at:[x,y,z],out:[x,y-0.021*Math.sign(y===-0.03?-1:1),z+0.021*Math.sign(z)]})),back:[s,0,0]}; });
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===l.root-1); if (l>=0){ return l; } } return -1; });
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.still=0; this.nod=this.side=0; this.fold=flat; this.tense=1; for (const l of this.limbs){ for (const i of Object.values(l.bars)){ this.speed[i]=rules.pace; } } this.strength=joints.map((j,i)=>{ const q=spine.find(q=>q.i===i); return q?q.neck?rules.throat:rules.trunk:tune.relax;}); for (const l of this.limbs){ Object.assign(l,{mode:'open',press:null,how:null,since:-9,path:null,pull:null,hold:[],load:0,mark:null}); } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  weight(q){ const T=this.tree,h=T.joint(q.j.low),x=T.dir(0,[1,0,0]); let s=0; for (const i of q.leg){ const c=[T.C[i*3],T.C[i*3+1],T.C[i*3+2]]; s-=links[i].mass*9.81*dot(cross(sub(c,h),up),x); } return Math.max(0,-s); }
  bent(){ return hips.reduce((s,q)=>s+folded(this.shape(q.j)),0)/2; }
  turn(x,y){ this.still=this.t; const [n,s]=this.real(),l=rules.lead,c=this.bent(),arch=sum('back',()=>true),top=arch-(arch-rules.neck)*Math.min(1,(this.fold-flat)/0.6),to=y>0?Math.max(this.nod,Math.min(this.nod+y,top)):this.nod+y,more=Math.max(0,-sum('down',()=>true)-to)-(y>0?this.nod+y-to:0); this.fold=clamp(this.fold+more*rules.fold,Math.max(flat,c-l),Math.max(flat,Math.min(deep,c+l))); this.nod=clamp(to,Math.max(n-l,-sum('down',()=>true)),Math.min(n+l,sum('back',()=>true))); this.side=clamp(this.side+x,Math.max(s-l,-sum('side',()=>true)),Math.min(s+l,sum('side',()=>true))); }
  real(){ return spine.reduce(([a,b],{j})=>{ const v=quat.log(this.shape(j)); return [a+v[0],b+v[1]]; },[0,0]); }
  bend(resting){
    const {nod,side}=this,a=split(Math.abs(nod),nod<0?'down':'back',rules.neck,1),b=split(Math.abs(side),'side',9,rules.share); for (const q of spine){ const x=Math.sign(nod)*a(q),y=Math.sign(side)*b(q); let k=1; while (!this.fits(q.j,quat.exp(x*k,y*k,0))){ k-=0.02; } this.favorite[q.i]=quat.exp(x*k,y*k,0); }
    const on=this.legs=Math.min(1,(this.fold-flat)/0.3); for (const q of hips){ this.strength[q.i]=tune.relax; if (on===0||resting){ this.keep(null,[q.i]); } if (on===0){ this.keep(null,[q.knee]); } this.strength[q.knee]=Math.max(tune.relax,rules.leg*this.tense*on); }
    for (const q of spine){ this.speed[q.i]=rules.bend; }
  }
  look1(H){
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null&&!l.path); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=Math.max(tune.relax,(q.neck?rules.throat:rules.trunk)*this.tense); }
    if (resting){ const [n,s]=this.real(),k=Math.min(1,rules.sink*H); this.nod+=(n-this.nod)*k; this.side+=(s-this.side)*k; this.fold+=(clamp(this.bent(),flat,deep)-this.fold)*k*(this.fold>flat?1:0); } this.bend(resting);
  }
  press(i){ const l=this.limbs[i]; l.press=this.t; l.how=l.mode==='open'?'aim':'pull'; l.from=this.tree.at(l.end,l.mid); }
  release(i){ const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; l.pull=null; if (held<rules.tap){ this.tap(l); } else if (l.how==='aim'&&l.mark){ this.go(l,l.mark,false); } l.how=l.mark=null; }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=l.pull=null; }
  open(l){ l.mode='open'; l.hold=[]; l.path=l.pull=null; l.since=this.t; }
  tap(l){ if (l.mode!=='open'){ this.open(l); return; } const T=this.tree,p=T.at(l.end,l.mid),m=this.soup.strands.nearest(p,rules.near)??this.soup.nearest(p,rules.near); if (!m){ l.mode='close'; l.path=null; return; } this.go(l,this.seat(l,m.p),true); }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),s=this.soup.strands.nearest(p,0.03),m=this.soup.nearest(p,0.03); return s&&dot(b,sub(p,s.p))>-0.03?s:m&&dot(b,m.n)>0.7?m:null; }
  rub(c){ const l=this.limbs[this.own[caps[c.cap].link]]; return !c.kind&&l?.path?rules.light:super.rub(c); }
  renew(l,H){ for (const q of l.hold){ const g=q.out&&this.soup.nearest(this.tree.at(l.end,q.out),0.12); if (g){ q.to=lerp(q.to,g.p,Math.min(1,rules.renew*H)); } } }
  held(l){ return l.hold.length>0; }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.load=0; l.path=null; this.keep(l); if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); const s=m.strand; l.hold=l.corners.map(q=>{ const p=T.at(l.end,q.out),g=s?S.nearest(p,0.12):this.soup.nearest(p,0.12)??m; return {at:q.at,out:s?null:q.out,to:s?mad(g.p,norm(sub(p,g.p)),g.r):g.p}; });
  }
  together(){
    const T=this.tree,k=this.tense*this.legs; if (k<0.01){ return; } const [X,Y,Z]=[[1,0,0],[0,1,0],[0,0,1]].map(v=>T.dir(0,v)),own=q=>[0,1,2].map(d=>links[q.j.low].dof+d),w=rules.swing,row=(id,own,r,far,most)=>{ const q={id:9000+id,own,r,want:clamp(far/tune.zone,-w,w),give:w/(most*this.H)}; this.pushes.push(q); this.muscles.push({list:[q],one:true,most,group:'legs'+id}); },[l,r]=hips,both=[...own(l),...own(r)],[a,b]=hips.map(q=>folded(this.shape(q.j)));
    row(0,both,[...mul(X,0.5),...mul(X,0.5)],this.fold-(a+b)/2,Math.max(1,(this.weight(l)+this.weight(r))*k)); row(1,both,[...X,...mul(X,-1)],b-a,rules.leg*k);
    hips.forEach((q,i)=>{ const now=this.shape(q.j),f=this.favorite[q.i],d=quat.log(quat.mul(quat.mul(quat.exp([a,b][i]-folded(f),0,0),f),quat.back(now))); row(2+i*2,own(q),Y,d[1],rules.leg*k); row(3+i*2,own(q),Z,d[2],rules.leg*k); });
  }
  bars(h){
    super.bars(h); this.together(); const {tree:T,sys,H}=this,top=rules.strong*heavy*H,used=(l,i)=>this.spent.get('hand'+l.i+i)??0; for (const l of this.limbs){ if (!this.held(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map((e,i)=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top-used(l,i),rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      l.rows=l.hold.map((q,i)=>{ const p=T.at(l.end,q.at),d=sub(q.to,p),long=len(d),n=mul(d,1/Math.max(long,1e-6)),k=rules.cord,soft=H*k+rules.damp,give=1/(H*soft),row=sys.add(k*(long-rules.slack)/soft-give*used(l,i),-used(l,i),top-used(l,i),give); T.linear(sys.J,row*dofs,l.end,...p,...n,1); q.n=n; return [row]; }); }
  }
  answer(){ const u=super.answer(); for (const l of this.limbs){ l.rows?.forEach((r,i)=>r.forEach((q,k)=>{ const id='hand'+l.i+i; this.spent.set(id,(this.spent.get(id)??0)+this.sys.push[q]); if (l.hold[0].rope){ l.sum[k]+=this.sys.push[q]; } else { l.sum=mad(l.sum,l.hold[i].n,this.sys.push[q]); } })); } return u; }
  feel(H){
    const T=this.tree; for (const l of this.limbs){ if (!this.held(l)||!l.rows){ continue; } if (l.hold[0].rope){ l.load+=(l.sum[0]/H/heavy-l.load)*rules.quick; l.hold[0].to=T.at(l.end,l.mid); if (l.load>rules.strong){ this.open(l); } continue; } const f=l.sum.map(x=>x/H/heavy),away=-dot(f,l.n); l.load+=(Math.max(away,len(onPlane(f,l.n)))-l.load)*rules.quick; if (l.load>rules.strong){ this.open(l); } }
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
  clear(Q,l,ground=true){
    const E=Q.ends,at=(i,e)=>[E[i*6+e],E[i*6+e+1],E[i*6+e+2]]; let low=1; for (const [a,b] of pairs){ const x=this.own[caps[a].link]===l.i,y=this.own[caps[b].link]===l.i; if (x===y){ continue; } const i=x?a:b,k=x?b:a; if (caps[i].link<=l.root&&/ribs|neck|belly/.test(links[caps[k].link].name)){ continue; } low=Math.min(low,pair(...at(a,0),...at(a,3),...at(b,0),...at(b,3))-caps[a].r-caps[b].r); }
    if (!ground){ return low; } caps.forEach((c,i)=>{ if (this.own[c.link]!==l.i){ return; } const p=at(i,0),q=at(i,3); for (const k of [0,0.5,1]){ const x=lerp(p,q,k),m=this.soup.nearest(x,0.1); if (m){ low=Math.min(low,(dot(sub(x,m.p),m.n)<0?-m.d:m.d)-c.r); } } }); return low;
  }
  along(g,l,goal){ const all=[g.from,...g.vias,goal],d=all.slice(1).map((s,i)=>Math.max(0.05,gap(all[i],s))); let x=smooth(0,1,Math.min(1,g.u))*d.reduce((a,b)=>a+b),i=0; while (i<d.length-1&&x>d[i]){ x-=d[i++]; } return mix(all[i],all[i+1],Math.min(1,x/d[i]),l); }
  put(Q,l,s){ Q.angle[l.root-1]=s.blade; Q.rel[l.root]=s.upper; Q.angle[l.root+1]=Q.angle[l.root+2]=s.elbow; Q.rel[l.end]=s.palm; Q.place(); }
  above(l,s,ground){ this.put(this.trial,l,s); return this.clear(this.trial,l,ground); }
  room(l,g,goal){ const all=[g.from,...g.vias,goal]; if (all.slice(1).some((s,i)=>!free(l,all[i],s))){ return -1; } const at=s=>this.above(l,s,true),base=Math.min(0,at(g.from),at(goal)); let low=1; for (let k=1;k<6;k++){ low=Math.min(low,at(this.along({...g,u:k/6},l,goal))-base); if (low<-0.1){ break; } } return low; }
  go(l,to,grab){
    const T=this.tree,from=this.now(l),dir=(...v)=>T.dir(chest,v),S=T.joint(l.root),half=lerp(T.at(l.end,l.mid),to.p,0.5),point=p=>({p,n:dir(l.s,0,0),fwd:norm(sub(p,S)),free:true}),vias=[null,{...from,upper:middle(l),blade:0},mad(half,up,0.3),mad(half,dir(0,0,-1),0.3),mad(half,dir(l.s,0,-1),0.25),add(S,dir(0.3*l.s,0,-0.15)),add(S,dir(0.55*l.s,0.1,-0.05)),add(S,dir(0.4*l.s,0.35,-0.05))]; this.trial.load(T.save()); const near=this.options(l,to).slice(0,12).map(o=>({...o,high:this.above(l,o.s,true)})),top=Math.max(...near.map(o=>Math.min(0,o.high))),list=near.filter(o=>o.high>=top-0.01).slice(0,6); let best=null,low=-9;
    const ways=[...vias.map(v=>({vias:v===null?[]:[v.upper?v:this.options(l,point(v))[0].s]})),{vias:armpit(l)},{vias:armpit(l).reverse()}]; for (const v of ways){ for (const o of list){ const g={from,...v,to:o.to,grab,w:o.w,b:o.b,u:0,wait:0},r=this.room(l,g,o.s); if (r>low){ const all=[from,...v.vias,o.s]; low=r; best={...g,time:Math.max(0.35,all.slice(1).reduce((s,x,i)=>s+gap(all[i],x),0)/rules.turn)}; } if (r>-0.012){ break; } } if (low>-0.012){ break; } } best.room=low; l.path=best; l.since=this.t; l.mode='open';
  }
  arm(l,H){
    const T=this.tree; if (l.how==='aim'){ l.mark=this.seat(l,this.target(l)); } this.renew(l,H);
    if (l.path){ const g=l.path; g.wait=gap(this.now(l),this.chosen(l))>rules.ahead?g.wait+H:0; if (g.wait===0||g.wait>rules.stuck){ g.u+=H/g.time; } this.wish(l,this.along(g,l,solve(l,this.inside(l,g.to),g.w,g.b))); this.favorite[l.bars.fingers]=g.to.cord?1.2:0.05; this.favorite[l.bars.thumb]=g.to.cord?0.6:0; l.since=this.t; const m=g.u>0.5&&g.grab?this.touching(l):null; if (m){ this.grab(l,m); } else if (g.u>(g.grab?2:1.2)){ l.path=null; if (g.grab){ l.mode='close'; this.keep(l); } } }
    if (l.how==='pull'&&this.t-l.press>rules.tap){ this.stretch(l,H); }
    const firm=this.held(l)?1-smooth(rules.ease,rules.full,l.load):1,age=l.mode==='open'&&!l.path&&l.press===null?this.t-l.since-rules.relax:-1; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(k==='blade'||k==='upper'?0:rules.elbow); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?tune.relax:k==='fingers'||k==='thumb'?rules.finger:Math.max(tune.relax,(k==='palm'?rules.palm:rules.arm)*firm); }
  }
  stretch(l,H){
    const T=this.tree,q=quat.back(T.world[chest]),S=T.joint(l.root),W=T.joint(l.end),d=quat.turn(q,sub(W,S)),turn=T.world[l.end],spot=long=>({p:add(add(S,quat.turn(T.world[chest],mul(l.pull.d,long))),quat.turn(turn,l.mid)),turn}); if (!l.pull){ l.pull={d:norm(d),long:len(d),way:-1}; const b=T.angle[l.root-1],side=quat.turn(q,[0,0,0]); l.pull.b=b; const mid=this.inside(l,spot(0.3)),now=this.now(l),Q=this.trial,hand=T.at(l.end,l.mid); l.pull.w=swivels.map(w=>{ const s=solve(l,mid,w,b),e=s.elbowAt; Q.load(T.save()); this.put(Q,l,s); Q.pos=add(Q.pos,sub(hand,Q.at(l.end,l.mid))); Q.place(); return {w,c:Math.max(0,-0.01-this.clear(Q,l))*rules.floor+s.miss*6+s.twist*1.5+dist(e,[l.s*0.2,-0.2,0.02])*4+gap(now,s)*0.2}; }).sort((a,b)=>a.c-b.c)[0].w; }
    const g=l.pull,real=len(d); g.long=clamp(g.long+g.way*rules.pull*H,Math.max(least+0.02,real-0.12),Math.min(most-0.005,real+0.12)); if (g.way<0&&g.long<=least+0.021){ g.way=1; } const goal=solve(l,this.inside(l,spot(g.long)),g.w,g.b),was=this.chosen(l); this.wish(l,mix(was,goal,Math.min(1,rules.turn*H/Math.max(1e-6,gap(was,goal))),l));
  }
  step(H){ this.look1(H); for (const l of this.limbs){ this.arm(l,H); l.sum=[0,0,0]; } super.step(H); this.t+=H; this.feel(H); }
}
export {spine};
