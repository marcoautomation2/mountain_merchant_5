import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,lerp,smooth,up} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {Body,joints,tune} from './body.js';
import {pair} from './contact.js';
import * as armKit from './arm.js';
import * as legKit from './leg.js';
const {middle,facing,armpit,swivels}=armKit;
export const rules={neck:0.78,share:0.8,lead:0.9,rest:0.5,sink:4,fade:1.2,wake:6,trunk:176,throat:50,leg:150,arm:73,bend:0.3,fold:1,swing:20,tap:0.18,back:0.55,mark:2.2,far:20,strong:0.75,relax:1.5,elbow:0.2,aside:0.2,reach:0.6,near:0.12,soft:3e-4,light:0.2,cord:30000,damp:800,slack:0.02,renew:8,floor:20,ahead:0.5,stuck:0.5,pace:0.3,palm:16,ease:0.45,quick:0.12,full:0.72,finger:16,turn:4.5,pull:0.3,squat:0.5,stall:0.4,sole:90,edge:40,toe:16,hip:0.6,stride:0.15,inner:0.02,heel:2,carry:0.1,sag:0.03,misfit:0.5,dip:0.05,landing:0.75,give:1,over:0.03,late:1.2,step:0.11,steep:0.77};
export const names=['left hand','right hand','left foot','right foot'];
const heavy=links.reduce((s,l)=>s+l.mass,0)*9.81,chest=part['ribs 3'],at=n=>joints.findIndex(j=>j.name===n);
const spine=joints.map((j,i)=>[j,i]).filter(([j])=>j.kind==='ball'&&/belly|ribs|neck|head/.test(j.name)).map(([j,i])=>({j,i,neck:/neck|head/.test(j.name)}));
const far=(j,x,y)=>{ let k=0; while (k<2.6&&Body.prototype.fits(j,quat.exp(x*(k+0.005),y*(k+0.005),0))){ k+=0.005; } return k; };
for (const q of spine){ q.down=far(q.j,-1,0); q.back=far(q.j,1,0); q.side=far(q.j,0,1); }
const folded=s=>{ const d=quat.turn(s,[0,-1,0]); return Math.atan2(-d[2],-d[1]); };
const thigh=s=>quat.turn(s,[0,-1,0]),aside=s=>Math.asin(clamp(thigh(s)[0],-1,1));
const hips=['left thigh','right thigh'].map(n=>({i:at(n),knee:at(n.replace('thigh','knee')),leg:links.flatMap((l,i)=>/thigh|knee|shin|ankle|foot|toes/.test(l.name)&&l.name.split(' ')[0]===n.split(' ')[0]?[i]:[]),j:joints[at(n)],fold:far(joints[at(n)],1,0),open:far(joints[at(n)],-1,0)})),deep=Math.min(...hips.map(q=>q.fold)),flat=-Math.min(...hips.map(q=>q.open));
const trunkLever=links.reduce((s,l)=>/belly|ribs|neck|head|blade|arm/.test(l.name)?s+l.mass*9.81:s,0)/heavy*0.33;
const sum=(k,f)=>spine.filter(f).reduce((s,q)=>s+q[k],0),necks=q=>q.neck,trunk=q=>!q.neck;
const split=(v,k,first,share)=>{ const N=sum(k,necks),B=sum(k,trunk),a=Math.min(v,first/share)*share,n=clamp(a+Math.max(0,v-a-B),0,N),b=Math.min(v-n,B); return q=>q[k]*(q.neck?n/N:b/B); };
const palmTurn=(l,n,fwd)=>{ const f=norm(onPlane(fwd,n)),x=mul(n,l.s),y=mul(f,-1); return facing(x,y,cross(x,y)); };
export class Person extends Body{
  constructor(soup){
    super(soup); this.t=0; this.trial=new Tree(); this.limbs=names.slice(0,2).map((name,i)=>{ const side=i?'right':'left',s=i?1:-1,x=-0.016*s,j=n=>at(side+' '+n); return {i,name,arm:true,s,end:part[side+' palm'],root:part[side+' upper arm'],shoulder:joints[j('upper arm')],wrist:joints[j('palm')],bars:{blade:j('shoulder blade'),upper:j('upper arm'),elbow:j('elbow'),palm:j('palm'),fingers:j('fingers'),thumb:j('thumb')},mid:[x,-0.06,0],keys:['blade','upper','elbow','palm'],slack:0.02,wide:rules.aside,corners:[[-0.03,-0.032],[-0.03,0.03],[-0.09,-0.032],[-0.09,0.03]].map(([y,z])=>({at:[x,y,z],out:[x,y-0.021*Math.sign(y===-0.03?-1:1),z+0.021*Math.sign(z)]})),back:[s,0,0]}; }).concat(hips.map((hip,k)=>{ const side=k?'right':'left',s=k?1:-1,j=n=>at(side+' '+n),y=legKit.sole[1]; return {i:2+k,name:names[2+k],arm:false,s,hip,end:part[side+' foot'],root:part[side+' thigh'],shoulder:joints[j('thigh')],bars:{hip:j('thigh'),knee:j('knee'),ankle:j('ankle'),foot:j('foot'),toes:j('toes')},keys:['hip','knee','ankle','foot'],slack:0.04,wide:rules.step,mid:legKit.sole,corners:[[-0.018,0],[0.018,0],[-0.042,-0.15],[0.042,-0.15]].map(([x,z])=>({at:[x,y,z],out:[x+0.035*Math.sign(x),y,z+0.035*(z<0?-1:1)]})),back:[0,1,0]}; }));
    this.own=links.map((q,i)=>{ for (let k=i;k>=0;k=links[k].parent){ const l=this.limbs.findIndex(l=>k===(l.arm?l.root-1:l.root)); if (l>=0){ return l; } } return -1; });
  }
  start(name,p,yaw){ this.pose(name,p,yaw,0.001); this.t=0; this.still=0; this.seen=this.gaze(); this.nod=this.side=this.ask=0; this.tense=1; for (const l of this.limbs){ for (const i of Object.values(l.bars)){ this.speed[i]=rules.pace; } } this.strength=joints.map((j,i)=>{ const q=spine.find(q=>q.i===i); return q?q.neck?rules.throat:rules.trunk:tune.relax;}); for (const l of this.limbs){ Object.assign(l,{mode:'open',press:null,how:null,since:-9,tapped:-9,path:null,pull:null,hold:[],load:0,mark:null}); const m=!l.arm&&name==='Standing'?this.touching(l):null; if (m){ this.grab(l,m); } } }
  gaze(){ return this.tree.dir(part.head,[0,0,-1]); }
  eye(){ return this.tree.at(part.head,[0,0.13,-0.075]); }
  weight(q){ const T=this.tree,h=T.joint(q.j.low),x=T.dir(0,[1,0,0]); let s=0; for (const i of q.leg){ const c=[T.C[i*3],T.C[i*3+1],T.C[i*3+2]]; s-=links[i].mass*9.81*dot(cross(sub(c,h),up),x); } return Math.max(0,-s); }
  bent(){ return hips.reduce((s,q)=>s+folded(this.shape(q.j)),0)/2; }
  asked(){ return hips.reduce((s,q)=>s+folded(this.favorite[q.i]),0)/2; }
  lean(x){ for (const q of hips){ this.favorite[q.i]=quat.mul(quat.exp(x,0,0),this.favorite[q.i]); } this.ask=Math.max(0,this.ask+x); }
  turn(x,y){ this.still=this.t; const [n,s]=this.real(),l=rules.lead,c=this.bent(),arch=sum('back',()=>true),top=arch-(arch-rules.neck)*Math.min(1,this.ask/0.6),to=y>0?Math.max(this.nod,Math.min(this.nod+y,top)):this.nod+y,more=Math.max(0,-sum('down',()=>true)-to)-(y>0?this.nod+y-to:0); const was=this.asked(),fold=Math.max(-this.ask,more); if (fold!==0){ this.lean(clamp(was+fold,Math.max(flat,c-l),Math.max(flat,Math.min(deep,c+l)))-was); } this.nod=clamp(to,Math.max(n-l,-sum('down',()=>true)),Math.min(n+l,sum('back',()=>true))); this.side=clamp(this.side+x,Math.max(s-l,-sum('side',()=>true)),Math.min(s+l,sum('side',()=>true))); }
  real(){ return spine.reduce(([a,b],{j})=>{ const v=quat.log(this.shape(j)); return [a+v[0],b+v[1]]; },[0,0]); }
  bend(resting){
    const {nod,side}=this,a=split(Math.abs(nod),nod<0?'down':'back',rules.neck,1),b=split(Math.abs(side),'side',9,rules.share); for (const q of spine){ const x=Math.sign(nod)*a(q),y=Math.sign(side)*b(q); let k=1; while (!this.fits(q.j,quat.exp(x*k,y*k,0))){ k-=0.02; } this.favorite[q.i]=quat.exp(x*k,y*k,0); }
    this.legs=Math.min(1,this.ask/0.3);
    for (const q of spine){ this.speed[q.i]=rules.bend; }
  }
  look1(H){
    const g=this.gaze(); if (this.t-this.still<=rules.rest){ this.seen=g; } else if (dist(g,this.seen)>rules.sag){ this.still=this.t; }
    const resting=this.t-this.still>rules.rest&&this.limbs.every(l=>l.press===null&&!l.path&&(l.mode!=='open'||this.t-l.since>rules.relax)); this.tense=resting?this.tense*Math.exp(-rules.fade*H):Math.min(1,this.tense+rules.wake*H); for (const q of spine){ this.strength[q.i]=Math.max(tune.relax,(q.neck?rules.throat:rules.trunk)*this.tense); }
    if (resting){ const [n,s]=this.real(),k=Math.min(1,rules.sink*H); this.nod+=(n-this.nod)*k; this.side+=(s-this.side)*k; if (this.ask>0&&this.limp().length>0){ this.lean((this.bent()-this.asked())*k); } } this.bend(resting);
  }
  ahead(){ return this.ask<0.05&&Math.abs(this.nod)<rules.neck; }
  limp(){ return this.limbs.filter(l=>!l.arm&&l.mode==='open'&&!l.path&&l.press===null&&this.t-l.since>rules.relax+rules.hip); }
  press(i){ const l=this.limbs[i]; if (!l.arm&&l.mode==='grab'&&this.ahead()){ this.open(l); } l.press=this.t; l.how=l.mode==='open'?'aim':'pull'; l.from=this.tree.at(l.end,l.mid); }
  release(i){ const l=this.limbs[i],held=this.t-l.press; if (l.press===null){ return; } l.press=null; l.pull=null; if (held<rules.tap){ this.tap(l); } else if (l.how==='aim'&&l.mark){ this.go(l,l.mark,false); } l.how=l.mark=null; }
  cancel(i){ const l=this.limbs[i]; l.press=l.how=l.mark=l.pull=null; }
  open(l){ l.mode='open'; l.hold=[]; l.path=l.pull=l.how=null; l.since=this.t; }
  tap(l){ if (l.mode!=='open'){ this.open(l); l.tapped=this.t; return; } const T=this.tree,p=T.at(l.end,l.mid),m=(l.arm?this.soup.strands.nearest(p,rules.near):null)??this.soup.nearest(p,rules.near); if (!m||!l.arm&&(m.n[1]<rules.steep||this.misfit(l,m.p)>rules.misfit)){ l.mode='close'; l.path=null; this.keep(l); return; } this.go(l,this.seat(l,m.p),true); }
  misfit(l,p){ const {s}=this.options(l,this.seat(l,p))[0]; return s.miss*5+s.twist; }
  touching(l){ const T=this.tree,p=T.at(l.end,l.mid),b=T.dir(l.end,l.back),s=l.arm?this.soup.strands.nearest(p,0.03):null,m=this.soup.nearest(p,0.03); if (!l.arm&&m&&m.n[1]<rules.steep){ return null; } return s&&dot(b,sub(p,s.p))>-0.03?s:m&&dot(b,m.n)>0.7?m:null; }
  rub(c){ const l=this.limbs[this.own[caps[c.cap].link]]; return !c.kind&&(l?.path||l?.pull&&!this.held(l))?rules.light:super.rub(c); }
  renew(l,H){ for (const q of l.hold){ const g=q.out&&this.soup.nearest(this.tree.at(l.end,q.out),0.12); if (g){ q.to=lerp(q.to,g.p,Math.min(1,rules.renew*H)); } } }
  held(l){ return l.hold.length>0; }
  grips(){ return this.limbs.filter(l=>l.hold[0]?.rope).map(l=>({...l.hold[0].rope,p:this.tree.at(l.end,l.mid)})); }
  grab(l,m){
    const T=this.tree,S=this.soup.strands; l.mode='grab'; l.load=0; l.path=null; this.keep(l); if (m.strand&&m.strand.kind!=='branch'){ const s=m.strand,i=m.k-s.seg,far=s.length[i]+m.t*S.segs[m.k].l; l.n=T.dir(l.end,l.back); l.hold=[{at:l.mid,to:T.at(l.end,l.mid),rope:{k:m.k,t:m.t,ends:[[0,far],[s.n-1,s.length[s.n-1]-far]].filter((e,j)=>s.ends[j]).map(([j,long])=>({p:S.at(s.first+j),long:long+0.02}))}}]; return; }
    l.n=m.n??norm(sub(T.at(l.end,l.mid),m.p)); const s=m.strand; l.hold=l.corners.map(q=>{ const p=T.at(l.end,q.out),g=s?S.nearest(p,0.12):this.soup.nearest(p,0.12)??m; return {at:q.at,out:s?null:q.out,to:s?mad(g.p,norm(sub(p,g.p)),g.r):g.p}; });
  }
  together(){
    const T=this.tree,k=this.tense*this.legs,loose=this.limp(); if (k<0.01||loose.length===0){ return; } const [X,Y,Z]=[[1,0,0],[0,1,0],[0,0,1]].map(v=>T.dir(0,v)),own=q=>[0,1,2].map(d=>links[q.j.low].dof+d),w=rules.swing,row=(id,own,r,far,most)=>{ const q={id:9000+id,own,r,want:clamp(far/tune.zone,-w,w),give:w/(most*this.H)}; this.pushes.push(q); this.muscles.push({list:[q],one:true,most,group:'legs'+id}); },list=loose.map(l=>l.hip),n=list.length,all=list.flatMap(own),at=list.map(q=>folded(this.shape(q.j))),want=list.map(q=>folded(this.favorite[q.i])),off=want.reduce((s,x,i)=>s+x-at[i],0)/n;
    row(0,all,list.flatMap(()=>mul(X,1/n)),off,Math.max(1,list.reduce((s,q)=>s+this.weight(q),0)*k)); if (n===2){ row(1,all,[...X,...mul(X,-1)],want[0]-want[1]-at[0]+at[1],rules.leg*k); }
    list.forEach((q,i)=>{ const now=this.shape(q.j),f=this.favorite[q.i],d=quat.log(quat.mul(quat.mul(quat.exp(at[i]-want[i],0,0),f),quat.back(now))); row(2+i*2,own(q),Y,d[1],rules.leg*k); row(3+i*2,own(q),Z,d[2],rules.leg*k); });
  }
  bars(h){
    super.bars(h); this.together(); const {tree:T,sys,H}=this,top=rules.strong*heavy*H,used=(l,i)=>this.spent.get('hand'+l.i+i)??0; for (const l of this.limbs){ if (!this.held(l)){ l.rows=null; continue; } if (l.hold[0].rope){ const p=T.at(l.end,l.mid); l.rows=l.hold[0].rope.ends.map((e,i)=>{ const d=sub(p,e.p),long=len(d),q=sys.add(clamp((long-e.long)*(long>e.long?3:1/h),-1e9,0.4),0,2*top-used(l,i),rules.soft); T.linear(sys.J,q*dofs,l.end,...p,...mul(d,-1/long),1); return [q]; }); continue; }
      l.rows=l.hold.map((q,i)=>{ const p=T.at(l.end,q.at),d=sub(q.to,p),long=len(d),n=mul(d,1/Math.max(long,1e-6)),k=rules.cord,soft=H*k+rules.damp,give=1/(H*soft),row=sys.add(k*(long-l.slack)/soft-give*used(l,i),-used(l,i),top-used(l,i),give); T.linear(sys.J,row*dofs,l.end,...p,...n,1); q.n=n; return [row]; }); }
  }
  contacts(h){ return this.list=super.contacts(h); }
  answer(){ const u=super.answer(); for (const c of this.list){ const i=caps[c.cap].link,l=this.limbs[this.own[i]]; if (!c.kind&&l&&i>=l.end&&this.held(l)){ l.push+=dot([c.nx,c.ny,c.nz],l.n)*this.sys.push[c.row]; } } for (const l of this.limbs){ l.rows?.forEach((r,i)=>r.forEach((q,k)=>{ const id='hand'+l.i+i; this.spent.set(id,(this.spent.get(id)??0)+this.sys.push[q]); if (l.hold[0].rope){ l.sum[k]+=this.sys.push[q]; } else { l.sum=mad(l.sum,l.hold[i].n,this.sys.push[q]); } })); } return u; }
  feel(H){
    const T=this.tree; for (const l of this.limbs){ if (!this.held(l)||!l.rows){ continue; } if (l.hold[0].rope){ l.load+=(l.sum[0]/H/heavy-l.load)*rules.quick; l.hold[0].to=T.at(l.end,l.mid); if (l.load>rules.strong){ this.open(l); } continue; } const f=l.sum.map(x=>x/H/heavy),away=Math.max(0,-dot(f,l.n)-l.push/H/heavy); l.load+=(Math.max(away,l.arm?len(onPlane(f,l.n)):0)-l.load)*rules.quick; if (l.load>rules.strong){ this.open(l); } }
  }
  target(l){
    const T=this.tree,d=this.gaze(),o=mad(this.eye(),norm(cross(d,T.dir(part.head,up))),l.s*l.wide),hit=this.soup.ray(o,d,rules.far),cord=l.arm?this.soup.strands.ray(o,d,Math.min(4,hit?.d??4)):null,v=sub(mad(o,d,cord??hit?.d??rules.far),l.from),long=len(v),n=mul(v,1/long),go=Math.min(long,-rules.back+rules.mark*(this.t-l.press)),hip=T.joint(l.root),reach=l.arm?rules.reach:legKit.most+(this.limbs.some(q=>!q.arm&&q!==l&&this.held(q))?rules.stride:0),q=mad(l.from,n,go),s=sub(l.from,hip),b=dot(s,n),c=b*b-dot(s,s)+reach**2; if (!hit&&cord===null){ return mad(hip,norm(sub(q,hip)),Math.min(dist(q,hip),reach)); } return mad(l.from,n,c>0?clamp(go,-b-Math.sqrt(c),-b+Math.sqrt(c)):-b);
  }
  seat(l,p){
    if (!l.arm){ const m=this.soup.nearest(p,0.09),n=m&&m.n[1]>rules.steep?m.n:norm(sub(this.tree.joint(l.root),p)),d=this.gaze(),f=onPlane(d,n); return {p:m?mad(m.p,n,0.002):p,n,fwd:len(f)>0.2?norm(f):norm(onPlane(this.tree.dir(part.head,up),n)),free:!m}; }
    const T=this.tree,S=this.soup.strands,s=S.nearest(p,0.09),m=s?null:this.soup.nearest(p,0.09),out=norm(sub(p,T.joint(l.root))); if (s){ const n=norm(onPlane(mul(out,-1),s.along)),x=norm(cross(n,s.along)); return {p:mad(s.p,n,s.r+0.004),n,fwd:mul(x,Math.sign(dot(x,cross(up,n)))*l.s||1),cord:true}; }
    if (m){ return {p:mad(m.p,m.n,0.002),n:m.n,fwd:norm(onPlane(lerp(out,up,Math.abs(m.n[1])<0.6?0.6:0),m.n))}; } return {p,n:T.dir(chest,[l.s,0,0]),fwd:out,free:true};
  }
  now(l){ const T=this.tree; if (!l.arm){ return {hip:T.rel[l.root].slice(),knee:(T.angle[l.root+1]+T.angle[l.root+2])/2,ankle:T.angle[l.end-1],foot:T.angle[l.end]}; } return {blade:T.angle[l.root-1],upper:T.rel[l.root].slice(),elbow:(T.angle[l.root+1]+T.angle[l.root+2])/2,palm:T.rel[l.end].slice()}; }
  chosen(l){ return Object.fromEntries(l.keys.map(k=>[k,this.favorite[l.bars[k]]])); }
  wish(l,s){ for (const k of l.keys){ this.favorite[l.bars[k]]=s[k]; } }
  keep(l,list=l.keys.map(k=>l.bars[k])){ for (const i of list){ this.favorite[i]=this.shape(joints[i]); } }
  inside(l,g){ const T=this.tree; if (!l.arm){ const q=quat.back(T.world[0]); return {p:quat.turn(q,sub(g.p,T.at(0,[0,0,0]))),n:quat.turn(q,g.n),fwd:quat.turn(q,g.fwd)}; } const q=quat.back(T.world[chest]); return {p:quat.turn(q,sub(g.p,T.at(chest,[0,0,0]))),turn:quat.mul(q,g.turn??palmTurn(l,g.n,g.fwd))}; }
  options(l,to){ const {solve,gap}=l.arm?armKit:legKit,now=this.now(l); return (to.free||to.cord?[0]:[0,-0.5,0.5,-1,1,-1.5,1.5]).flatMap(y=>{ const g={...to,fwd:quat.turn(quat.exp(...mul(to.n,y)),to.fwd)},goal=this.inside(l,g); return (l.arm?[0,0.55]:[0]).flatMap(b=>swivels.map(w=>{ const s=solve(l,goal,w,b); return {w,b,s,to:g,cost:Math.abs(y)*0.15+s.miss*6+s.twist*(g.free?0.1:1.5)+gap(now,s)*0.35+b*0.3}; })); }).sort((a,b)=>a.cost-b.cost); }
  clear(Q,l,ground=true){
    const E=Q.ends,at=(i,e)=>[E[i*6+e],E[i*6+e+1],E[i*6+e+2]]; let low=1; for (const [a,b] of pairs){ const x=this.own[caps[a].link]===l.i,y=this.own[caps[b].link]===l.i; if (x===y){ continue; } const i=x?a:b,k=x?b:a; if (l.arm&&caps[i].link<=l.root&&/ribs|neck|belly/.test(links[caps[k].link].name)){ continue; } low=Math.min(low,pair(...at(a,0),...at(a,3),...at(b,0),...at(b,3))-caps[a].r-caps[b].r); }
    if (!ground){ return low; } caps.forEach((c,i)=>{ if (this.own[c.link]!==l.i){ return; } const p=at(i,0),q=at(i,3); for (const k of [0,0.5,1]){ const x=lerp(p,q,k),m=this.soup.nearest(x,0.1); if (m){ low=Math.min(low,(dot(sub(x,m.p),m.n)<0?-m.d:m.d)-c.r); } } }); return low;
  }
  along(g,l,goal){ const {gap,mix}=l.arm?armKit:legKit,all=[g.from,...g.vias,goal],d=all.slice(1).map((s,i)=>Math.max(0.05,gap(all[i],s))); let x=smooth(0,1,Math.min(1,g.u))*d.reduce((a,b)=>a+b),i=0; while (i<d.length-1&&x>d[i]){ x-=d[i++]; } return mix(all[i],all[i+1],Math.min(1,x/d[i]),l); }
  put(Q,l,s){ if (!l.arm){ Q.rel[l.root]=s.hip; Q.angle[l.root+1]=Q.angle[l.root+2]=s.knee; Q.angle[l.end-1]=s.ankle; Q.angle[l.end]=s.foot; Q.place(); return; } Q.angle[l.root-1]=s.blade; Q.rel[l.root]=s.upper; Q.angle[l.root+1]=Q.angle[l.root+2]=s.elbow; Q.rel[l.end]=s.palm; Q.place(); }
  above(l,s,ground){ this.put(this.trial,l,s); return this.clear(this.trial,l,ground); }
  room(l,g,goal){ const all=[g.from,...g.vias,goal]; if (all.slice(1).some((s,i)=>!(l.arm?armKit:legKit).free(l,all[i],s))){ return -1; } const at=s=>this.above(l,s,true),base=Math.min(0,at(g.from),at(goal)); let low=1; for (let k=1;k<6;k++){ low=Math.min(low,at(this.along({...g,u:k/6},l,goal))-base); if (low<-0.1){ break; } } return low; }
  go(l,to,grab){
    const T=this.tree,from=this.now(l),dir=(...v)=>T.dir(chest,v),S=T.joint(l.root),half=lerp(T.at(l.end,l.mid),to.p,0.5),point=p=>({p,n:dir(l.s,0,0),fwd:norm(sub(p,S)),free:true}),lift=(h,out)=>({p:mad(mad(half,up,h),T.dir(0,[l.s,0,0]),out),n:to.n,fwd:to.fwd,free:true}),vias=!l.arm?[...(this.toed(l)?[]:[null]),lift(0.08,0),lift(0.15,0),lift(0.25,0),lift(0.12,0.12),lift(0.25,0.2),lift(0.4,0.1)]:[null,{...from,upper:middle(l),blade:0},mad(half,up,0.3),mad(half,dir(0,0,-1),0.3),mad(half,dir(l.s,0,-1),0.25),add(S,dir(0.3*l.s,0,-0.15)),add(S,dir(0.55*l.s,0.1,-0.05)),add(S,dir(0.4*l.s,0.35,-0.05))]; this.trial.load(T.save()); const near=this.options(l,to).slice(0,12).map(o=>({...o,high:this.above(l,o.s,true)})),top=Math.max(...near.map(o=>Math.min(0,o.high))),list=near.filter(o=>o.high>=top-0.01).slice(0,6); let best=null,low=-9;
    const ways=[...vias.map(v=>({vias:v===null?[]:[v.upper?v:this.options(l,l.arm?point(v):v)[0].s]})),...(l.arm?[{vias:armpit(l)},{vias:armpit(l).reverse()}]:[])],{gap}=l.arm?armKit:legKit; for (const v of ways){ for (const o of list){ const g={from,...v,to:o.to,grab,w:o.w,b:o.b,u:0,wait:0},r=this.room(l,g,o.s); if (r>low){ const all=[from,...v.vias,o.s]; low=r; best={...g,time:Math.max(0.35,all.slice(1).reduce((s,x,i)=>s+gap(all[i],x),0)/rules.turn)}; } if (r>-0.012){ break; } } if (low>-0.012){ break; } } best.room=low; l.path=best; l.since=this.t; l.mode='open';
  }
  limb(l,H){
    const T=this.tree,{solve,gap}=l.arm?armKit:legKit; if (l.how==='aim'){ l.mark=this.seat(l,this.target(l)); } this.renew(l,H);
    if (l.path&&this.loaded(l)){ l.path.late=(l.path.late??0)+H; l.since=this.t; } else if (l.path){ const g=l.path; g.wait=gap(this.now(l),this.chosen(l))>rules.ahead?g.wait+H:0; if (g.wait===0||g.wait>rules.stuck){ g.u+=H/g.time; } this.wish(l,this.along(g,l,solve(l,this.inside(l,g.to),g.w,g.b))); if (l.arm){ this.favorite[l.bars.fingers]=g.to.cord?1.2:0.05; this.favorite[l.bars.thumb]=g.to.cord?0.6:0; } else { this.favorite[l.bars.toes]=0; } l.since=this.t; const on=this.touching(l); g.left||=!on; const m=(l.arm?g.u>0.5&&g.grab:g.left&&g.u>rules.landing&&(g.grab||this.ahead()))?on:null; if (m){ this.grab(l,m); } else if (g.u>(g.grab?2:1.2)){ l.path=null; if (g.grab){ l.mode='close'; this.keep(l); } } }
    if (l.how==='pull'&&this.t-l.press>rules.tap){ this.stretch(l,H); }
    if (!l.arm){ this.leg(l); return; } const firm=this.held(l)?1-smooth(rules.ease,rules.full,l.load):1,age=l.mode==='open'&&!l.path&&l.press===null?this.t-l.since-rules.relax:-1; for (const [k,i] of Object.entries(l.bars)){ const loose=age>(k==='blade'||k==='upper'?0:rules.elbow); if (loose){ this.keep(l,[i]); } this.strength[i]=loose?tune.relax:k==='fingers'||k==='thumb'?rules.finger:Math.max(tune.relax,(k==='palm'?rules.palm:rules.arm)*firm); }
  }
  leg(l){
    const free=l.mode==='open'&&!l.path&&l.press===null,age=free?this.t-l.since-rules.relax:-1,m=free&&this.ahead()&&this.t-l.tapped>rules.relax?this.touching(l):null,on=this.tense*this.legs; if (m){ this.grab(l,m); return; }
    const set=(k,loose,most)=>{ const i=l.bars[k]; if (loose){ this.keep(l,[i]); } this.strength[i]=loose?tune.relax:most; }; const slack=age>rules.hip; if (age>0&&on===0||slack){ if (!(slack&&on>0)){ this.keep(l,[l.bars.hip]); } }
    this.strength[l.bars.hip]=slack?tune.relax:rules.leg; set('knee',age>0&&on===0,age>0?Math.max(tune.relax,rules.leg*on):rules.leg); set('ankle',age>0,rules.sole); set('foot',age>0,rules.edge); set('toes',age>0,rules.toe);
  }
  balance(){
    const T=this.tree,on=this.standing(); if (on.length===0){ return; } const {c,v}=T.centre(),s=mul(on.reduce((s,l)=>add(s,T.at(l.end,l.mid)),mul(T.dir(0,[-1,0,0]),on.length===1?on[0].s*rules.inner:0)),1/on.length),h=Math.max(0.2,c[1]-s[1]),e=sub(mad(c,v,Math.sqrt(h/9.81)),s); const wide=on.length===2?len(onPlane(sub(T.at(on[0].end,on[0].mid),T.at(on[1].end,on[1].mid)),up)):0,tilt=clamp(dot(e,T.dir(0,[1,0,0]))/h,-0.3,0.3)*wide/2; if (h>0.7&&len(onPlane(e,up))<0.5&&this.ahead()&&!this.limbs.some(l=>!l.arm&&l.how==='pull')){ this.statue(e,s); return; } if (h>0.5){ this.shift(e,h); } if (h>0.5){ for (const l of this.limbs.filter(l=>this.leaving(l))){ const i=l.end-1,f=norm(onPlane(T.dir(l.end,[0,0,-1]),up)),gap=onPlane(sub(T.at(l.end,l.mid),s),up),push=dot(e,norm(gap))/h; l.need=push*h; this.favorite[l.bars.ankle]=Math.max(links[i].range[0]+0.03,T.angle[i]-clamp(push*rules.heel,0,0.5)); this.favorite[l.bars.knee]=legKit.fold(clamp(legKit.most+Math.min(0,push)*len(gap)*rules.give,legKit.least,legKit.most)); this.favorite[l.bars.foot]=T.angle[l.end]+l.s*clamp(dot(e,cross(f,up))/h,-0.5,0.5); this.keep(l,[l.bars.toes]); this.strength[l.bars.toes]=tune.relax; } } for (const l of on){ l.tilt=l.s*tilt; const f=norm(onPlane(T.dir(l.end,[0,0,-1]),up)),r=cross(f,up),a=dot(e,f)/h,b=dot(e,r)/h,near=l.how==='pull'?1:1-smooth(0.4,0.8,Math.hypot(a,b)),want=T.angle[l.end-1]-clamp(a,-0.5,0.5),[lo,hi]=links[l.end-1].range,to=clamp(want,lo+0.03,hi-0.03); const more=(want-to)*h/trunkLever,now=this.bent(),go=clamp(now+more*near,Math.max(flat,now-rules.lead),Math.min(deep,now+rules.lead))-this.asked(); if (more*go>0){ this.lean(go/on.length); } l.off=len(onPlane(e,up)); const knee=dot(T.dir(l.end-2,up),r); this.favorite[l.bars.ankle]=T.angle[l.end-1]+(to-T.angle[l.end-1])*near; this.favorite[l.bars.foot]=T.angle[l.end]+l.s*clamp(b*near+knee*(1-near),-0.5,0.5); this.strength[l.bars.ankle]=rules.sole; this.strength[l.bars.foot]=rules.edge; }
  }
  squat(l,H){
    const T=this.tree,real=dist(T.joint(l.end-1),T.joint(l.root)),was=this.favorite[l.bars.knee]; l.pull??={long:legKit.long(was),way:-1}; const g=l.pull,low=legKit.least,high=legKit.most; g.long=clamp(g.long+g.way*rules.squat*H,Math.max(low,real-0.12),Math.max(low,Math.min(high,real+0.12))); this.turned(g,real+(l.off??0),low,H); const a=legKit.fold(clamp(g.long+(l.tilt??0),low,high)); this.favorite[l.bars.knee]=a; this.favorite[l.bars.hip]=quat.mul(this.favorite[l.bars.hip],quat.exp((legKit.lean(a)-legKit.lean(was))*(this.held(l)?1:deep/legKit.lean(legKit.bent)),0,0));
  }
  turned(g,real,low,H){ if (g.way>0){ return; } if (real<(g.best??9)-0.005){ g.best=real; g.stall=0; } else { g.stall+=H; } if (g.stall>rules.stall){ g.way=1; } }
  toed(l){ return !!this.soup.nearest(this.tree.at(l.end+1,[0,0,-0.03]),0.06); }
  leaving(l){ return !l.arm&&!this.held(l)&&(l.how==='aim'||l.path?.u===0)&&this.toed(l); }
  standing(){ const legs=this.limbs.filter(l=>!l.arm),held=legs.filter(l=>this.held(l)); return held.length>0?held:legs.filter(l=>this.leaving(l)); }
  loaded(l){ const g=l.path; if (l.arm||g.u>0||(g.late??0)>rules.late||!this.toed(l)){ return false; } const q=this.limbs.find(q=>!q.arm&&q!==l&&this.held(q)); return (!q||(l.need??0)>rules.over)&&this.tree.joint(l.root)[1]-this.tree.at(l.end,l.mid)[1]>0.5; }
  statue(e,s){
    const T=this.tree,x=norm(onPlane(T.dir(0,[1,0,0]),up)),frame=facing(x,up,cross(x,up)),go=onPlane(e,up),far=len(go),held=this.standing(),all=this.limbs.filter(l=>!l.arm&&(this.held(l)||this.leaving(l))),P=mad(T.at(0,[0,0,0]),go,-Math.min(far,rules.carry)/Math.max(far,1e-6)),hang=l=>quat.turn(frame,links[l.root].at),high=(l,a)=>{ const d=onPlane(sub(add(P,hang(l)),a),up),r=legKit.most-0.01; return a[1]+Math.sqrt(Math.max(0.1,r*r-dot(d,d)))-hang(l)[1]; },tops=held.map(l=>high(l,T.joint(l.end-1))),tall=Math.min(...tops,...this.limbs.filter(l=>!l.arm&&l.path?.u>0&&!l.path.to.free).map(l=>Math.max(Math.min(...tops)-rules.dip*smooth(0.3,1,l.path.u),high(l,mad(l.path.to.p,up,0.1))))); P[1]=tall;
    for (const l of all){ const tip0=T.at(l.end,[0,legKit.sole[1],-0.15]),ground=this.soup.nearest(tip0,0.1),toe=ground?ground.p:tip0,flat=ground?ground.n:up,f=norm(onPlane(T.dir(l.end,[0,0,-1]),flat)),r=cross(f,flat); let best=null; for (let k=0;k<=(this.held(l)?0:0.9);k+=0.1){ const tip=quat.exp(...mul(r,-k)),n=quat.turn(tip,flat),fwd=quat.turn(tip,f),p=mad(toe,fwd,-0.07),back=quat.back(frame),g=legKit.solve(l,{p:quat.turn(back,sub(p,P)),n:quat.turn(back,n),fwd:quat.turn(back,fwd)},0); if (!best||g.miss<best.miss-0.002){ best=g; } if (g.miss<0.003){ break; } } this.wish(l,best); this.keep(l,[l.bars.toes]); this.strength[l.bars.ankle]=rules.sole; this.strength[l.bars.foot]=rules.edge; if (!this.held(l)){ l.need=dot(e,norm(onPlane(sub(T.at(l.end,l.mid),s),up))); } }
  }
  shift(e,h){
    const T=this.tree,b=clamp(dot(e,T.dir(0,[1,0,0]))/h,-0.3,0.3); for (const l of this.limbs){ if (l.arm||!(this.held(l)||this.leaving(l))){ continue; } const i=l.bars.hip,go=aside(this.shape(l.shoulder))+b-aside(this.favorite[i]); if (b*go>0){ this.favorite[i]=quat.mul(quat.exp(...mul(norm(cross(thigh(this.favorite[i]),[1,0,0])),go)),this.favorite[i]); } }
  }
  stretch(l,H){
    if (!l.arm){ this.squat(l,H); return; } const {solve,mix,gap,least,most}=armKit,T=this.tree,q=quat.back(T.world[chest]),S=T.joint(l.root),W=T.joint(l.end),d=quat.turn(q,sub(W,S)),turn=T.world[l.end],spot=long=>({p:add(add(S,quat.turn(T.world[chest],mul(l.pull.d,long))),quat.turn(turn,l.mid)),turn}); if (!l.pull){ l.pull={d:norm(d),long:len(d),way:-1}; const b=T.angle[l.root-1],side=quat.turn(q,[0,0,0]); l.pull.b=b; const mid=this.inside(l,spot(0.3)),now=this.now(l),Q=this.trial,hand=T.at(l.end,l.mid); l.pull.w=swivels.map(w=>{ const s=solve(l,mid,w,b),e=s.elbowAt; Q.load(T.save()); this.put(Q,l,s); Q.pos=add(Q.pos,sub(hand,Q.at(l.end,l.mid))); Q.place(); return {w,c:Math.max(0,-0.01-this.clear(Q,l))*rules.floor+s.miss*6+s.twist*1.5+dist(e,[l.s*0.2,-0.2,0.02])*4+gap(now,s)*0.2}; }).sort((a,b)=>a.c-b.c)[0].w; }
    const g=l.pull,real=len(d); g.long=clamp(g.long+g.way*rules.pull*H,Math.max(least+0.02,real-0.12),Math.min(most-0.005,real+0.12)); this.turned(g,real,least+0.02,H); const goal=solve(l,this.inside(l,spot(g.long)),g.w,g.b),was=this.chosen(l); this.wish(l,mix(was,goal,Math.min(1,rules.turn*H/Math.max(1e-6,gap(was,goal))),l));
  }
  step(H){ this.look1(H); this.H=H; for (const l of this.limbs){ this.limb(l,H); l.sum=[0,0,0]; l.push=0; } this.balance(); super.step(H); this.t+=H; this.feel(H); }
}
export {spine};
