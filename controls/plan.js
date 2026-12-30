import {add,sub,mul,mad,dot,cross,len,dist,norm,onPlane,clamp,lerp,facing,random,up} from '../body/vec.js';
import {Tree,links,caps,pairs,part,quat} from '../body/tree.js';
import {Body} from '../body/body.js';
import {pair} from '../body/contact.js';
import {tilt} from '../body/nail.js';
import * as armKit from './arm.js';
import * as legKit from './leg.js';
import * as foot from './foot.js';
const chest=part['ribs 3'],size=200,near=10,fine=0.15,touch=0.004,lift=0.005,clear=0.04,rise=0.7,around=0.6,none=new Set(),fits=Body.prototype.fits,spots=caps.map(c=>dist(c.a,c.b)/2+c.r);
export const kit=l=>l.arm?armKit:legKit;
export const put=(Q,l,s)=>{ if (!l.arm){ Q.rel[l.root]=s.hip; Q.angle[l.root+1]=Q.angle[l.root+2]=s.knee; Q.angle[l.end-1]=s.ankle; Q.angle[l.end]=s.foot; Q.place(); return; } Q.angle[l.root-1]=s.blade; Q.rel[l.root]=s.upper; Q.angle[l.root+1]=Q.angle[l.root+2]=s.elbow; Q.rel[l.end]=s.palm; Q.place(); };
const nearest=(list,s,gap,k)=>list.map((q,i)=>[i,gap(s,q)]).sort((a,b)=>a[1]-b[1]).slice(0,k);
const atlas=l=>{
  const next=random(5),flat=()=>{ const a=any(-0.4,Math.PI),r=any(-0.5,0.5)+(next()<0.5?Math.PI:0),d=norm([l.s*Math.sin(a),-Math.cos(a),any(-0.3,0.3)]),out=norm(cross([0,0,1],d)),side=mul(out,Math.cos(r)),f=norm(onPlane(add(side,[0,0,Math.sin(r)]),d)),y=mul(d,-1),z=mul(f,-1); return facing(cross(y,z),y,z); },{gap,free}=kit(l),nodes=[],any=(a,b)=>a+(b-a)*next(),turn=()=>quat.exp(any(-2.6,2.6),l.s*any(-1.6,1.6),l.s*any(-1.6,2.6));
  while (nodes.length<size){ const q=l.arm&&nodes.length<size/2?flat():turn(),s=l.arm?{blade:any(0,0.6),upper:q,elbow:any(0.03,1.28),palm:[1,0,0,0]}:{hip:q,knee:any(0.03,1.33),ankle:0,foot:0}; if (fits(l.shoulder,q)&&(l.arm||legKit.held(l,s))){ nodes.push(s); } }
  return nodes;
};
export class Planner{
  constructor(p){ this.p=p; this.maps=p.limbs.map(atlas); this.Q=[0,1,2,3].map(()=>new Tree()); this.mine=p.limbs.map(l=>caps.map((c,i)=>i).filter(i=>p.own[caps[i].link]===l.i)); this.pairs=p.limbs.map(l=>pairs.map(([a,b])=>[p.own[caps[a].link],p.own[caps[b].link],a,b]).filter(([x,y])=>(x===l.i)!==(y===l.i)).map(([x,y,a,b])=>x===l.i?[a,b]:[b,a])); }
  pose(Q,l,lean,low=null,u=1){
    const {p}=this,T=p.tree; Q.load(T.save()); if (p.lift&&!l.arm&&p.legs().some(q=>q!==l&&p.held(q))){ Q.pos=mad(Q.pos,foot.shift(p,l),u); Q.place(); return Q; } const other=l.arm?null:p.limbs.find(q=>!q.arm&&q!==l&&p.held(q)),all=sub(lean,p.lean),more=other&&low?2*(low.knee-p.knee(other)):0,ankle=other&&T.angle[other.end-1],bow=other&&low?Math.min(links[other.end-1].range[1],ankle+more*tilt+low.lead-(other.hold[0]?.lead??0))-ankle:0,back=other&&quat.exp(more-bow,0,0),thigh=other&&quat.mul(T.rel[other.root],back),by=other?mul(all,p.most(k=>fits(other.shoulder,quat.mul(quat.exp(...mul(all,k)),thigh),1e-3))):all; if (len(by)<1e-9&&!low){ return Q; } p.leaning(by).forEach(([i,j,v])=>{ const s=k=>quat.mul(quat.exp(...mul(v,k)),T.rel[j.low]); Q.rel[j.low]=s(p.most(k=>fits(j,s(k),1e-3))); }); Q.place(); if (l.arm){ return Q; }
    const at=T.at(chest,[0,0,0]); Q.rel[0]=quat.unit(quat.mul(quat.mul(T.world[chest],quat.back(Q.world[chest])),Q.rel[0])); if (other){ Q.rel[other.root]=quat.mul(quat.back(Q.rel[0]),quat.mul(T.world[other.root],back)); if (low){ Q.angle[other.root+1]=Q.angle[other.root+2]=low.knee; Q.angle[other.end-1]=ankle+bow; } } Q.place(); Q.pos=add(Q.pos,other?sub(T.joint(other.end-1),Q.joint(other.end-1)):sub(at,Q.at(chest,[0,0,0]))); Q.place(); return Q;
  }
  bears(Q,o){ let m=0,c=[0,0,0]; links.forEach((k,i)=>{ if (i<o.root+2||i>o.end+1){ m+=k.mass; c=mad(c,Q.at(i,k.com??[0,0,0]),k.mass); } }); const d=sub(mul(c,1/m),Q.joint(o.root+1)); return m*9.81*Math.hypot(d[0],d[2])<this.p.carry; }
  free(Q,l,s,skip=none,ground=true,up=-touch){
    const {soup,own}=this.p; put(Q,l,s); const E=Q.ends,air=typeof up==='number'?up:up(Q.at(l.end,l.mid)),mid=i=>[(E[i*6]+E[i*6+3])/2,(E[i*6+1]+E[i*6+4])/2,(E[i*6+2]+E[i*6+5])/2]; for (const [a,b] of this.pairs[l.i]){ if (skip.has(own[caps[b].link])){ continue; } if (dist(mid(a),mid(b))>spots[a]+spots[b]){ continue; } const i=a*6,j=b*6; if (pair(E[i],E[i+1],E[i+2],E[i+3],E[i+4],E[i+5],E[j],E[j+1],E[j+2],E[j+3],E[j+4],E[j+5])<caps[a].r+caps[b].r-touch){ return false; } }
    if (ground){ for (const i of this.mine[l.i]){ const a=[E[i*6],E[i*6+1],E[i*6+2]],b=[E[i*6+3],E[i*6+4],E[i*6+5]]; for (const k of [0,0.5,1]){ const x=lerp(a,b,k),m=soup.nearest(x,0.12); if (m&&(dot(sub(x,m.p),m.n)<0?-m.d:m.d)<caps[i].r+(caps[i].link>=l.end?air:-touch)){ return false; } } } } return true;
  }
  *goals(l,to,skip,known={}){
    const {p}=this,{solve,gap}=kit(l),now=p.now(l),turns=to.free||to.cord?[0]:[0,-0.5,0.5,-1,1,-1.5,1.5],spins=k=>armKit.swivels.filter((w,i)=>i%k===0);
    const other=l.arm?null:p.limbs.find(q=>!q.arm&&q!==l&&p.held(q)),stand=other?p.knee(other):0,list=(lean,ys,ws,low=null)=>{ const Q=this.pose(this.Q[0],l,lean,low),sway=other?foot.sway(Q,l,other,to.p):0; return ys.flatMap(y=>{ const g={...to,fwd:quat.turn(quat.exp(...mul(to.n,y)),to.fwd)},goal=p.inside(l,g,Q); return (l.arm?[0,0.4]:[0]).flatMap(b=>ws.map(w=>{ const s=solve(l,goal,w,b),bent=l.arm?s.elbow:s.knee; return {s,w,b,lean,low,to:g,cost:sway+(low?Math.abs(low.knee-stand)+Math.abs(low.lead)*0.6:0)+s.miss*20+s.twist*(g.free?0.1:1)+Math.abs(y)*0.2+b*0.3+Math.max(0,0.3-bent)*(l.arm?3:0.5)+dist(lean,p.lean)*0.8+len(lean)*0.2+gap(now,s)*0.1}; })); }).sort((a,b)=>a.cost-b.cost); };
    const some=(list,n)=>{ const out=[]; for (const g of list.slice(0,n)){ if (out.length>=5){ break; } if (out.some(q=>gap(q.s,g.s)<0.25&&dist(q.lean,g.lean)<0.1&&q.low===g.low)){ continue; } if (this.free(this.pose(this.Q[3],l,g.lean,g.low),l,g.s,skip)){ out.push(g); } } return out; };
    const best=list(p.lean,turns,spins(1)); yield; let out=some(best,60); yield; if ((out[0]?.cost??9)>0.4&&!(p.lift&&other)){ const leans=[-0.8,-0.4,0,0.4].flatMap(x=>[-0.7,-0.35,0,0.35,0.7].flatMap(y=>[-0.4,0,0.4].map(z=>[x,y,z]))),rough=known.rough??=[]; for (const v of leans.slice(rough.length)){ rough.push({v,c:list(v,[0],spins(4))[0].cost}); if (rough.length%4===0){ yield; } } const top=rough.sort((a,b)=>a.c-b.c).slice(0,4); if (other&&!known.low){ known.low=[]; for (const v of [p.lean,...top.map(q=>q.v)]){ for (const lead of [-0.15,0,0.15,0.3]){ for (const more of [0,0.15,0.3,0.5]){ const low={knee:Math.min(legKit.bent,stand+more),lead}; if ((lead||more)&&this.bears(this.pose(this.Q[0],l,v,low),other)){ known.low.push({v,low,c:list(v,[0],spins(4),low)[0].cost}); } } yield; } } } for (const q of [...top,...known.low??[]].sort((a,b)=>a.c-b.c).slice(0,4)){ out.push(...some(list(q.v,turns,spins(2),q.low),20)); yield; } out=out.sort((a,b)=>a.cost-b.cost).slice(0,5); } if ((out[0]?.cost??9)>1){ yield; out=[...out,...this.close(l,to,skip,6,out[0]?.lean,out[0]?.low)].sort((a,b)=>a.cost-b.cost).slice(0,8); } return out;
  }
  close(l,to,skip,most=6,lean=this.p.lean,low=null){ const {p}=this,Q=this.pose(this.Q[3],l,lean,low),{gap}=kit(l),now=p.now(l),down=l.arm?-1:1,rank=s=>{ put(Q,l,s); return dist(Q.at(l.end,l.mid),to.p)*20+Math.sqrt(Math.max(0,2-2*down*dot(Q.dir(l.end,[0,1,0]),to.n)))*0.5+gap(now,s)*0.1; }; const out=[]; for (const s of [...this.maps[l.i],now].map(s=>({s,cost:rank(s)})).sort((a,b)=>a.cost-b.cost)){ if (out.length<most&&this.free(Q,l,s.s,skip)){ out.push({...s,lean,low,to,stop:true}); } } return out; }
  arcs(l,a,b){ const {mix}=kit(l),m=mix(a,b,0.5,l),more=(s,d)=>{ const t=l.arm?{...s,elbow:clamp(s.elbow+d/2,0.03,1.28)}:{...s,hip:quat.mul(quat.exp(d/2,0,0),s.hip),knee:clamp(s.knee+d/2,0.03,1.33),ankle:0.35}; return l.arm||fits(l.shoulder,t.hip)?[t]:[]; }; return [0.09,0.25,0.5,0.9,1.4].flatMap(d=>[...more(m,d),...more(mix(a,b,0.15,l),d),...more(mix(a,b,0.85,l),d)]); }
  *step(l,goals,skip){
    const {p}=this,{gap,mix,free,solve}=kit(l),o=p.legs().find(o=>o!==l&&p.held(o)),from=p.now(l),a=p.tree.at(l.end,l.mid),fwd=p.tree.dir(l.end,[0,0,-1]),air=g=>x=>Math.min(clear,...[a,g.to.p].map(q=>Math.hypot(x[0]-q[0],x[2]-q[2])*rise))-touch;
    for (const high of [0.06,0.1,0.16,0.25]){ for (const g of goals.filter(g=>!g.stop)){ yield; const way=[[0,0.7],[0.25,1],[0.5,1],[0.75,1],[1,0.7]],tree=u=>this.pose(this.Q[2],l,lerp(p.lean,g.lean,u),g.low&&{knee:p.knee(o)+(g.low.knee-p.knee(o))*u,lead:(o.hold[0].lead??0)+(g.low.lead-(o.hold[0].lead??0))*u},u);
      let us=[0.25,0.4,0.5,0.6,0.75],vias; for (let n=0;n<2;n++){ vias=way.map(([k,h],i)=>solve(l,p.inside(l,{p:mad(lerp(a,g.to.p,k),up,h*high),n:g.to.n,fwd:norm(onPlane(lerp(fwd,g.to.fwd,k),g.to.n))},tree(us[i])),g.w,0)); const d=[from,...vias,g.s].map((s,i,all)=>i?gap(all[i-1],s):0),sum=d.reduce((x,y)=>x+y); us=way.map((w,i)=>d.slice(0,i+2).reduce((x,y)=>x+y)/sum); }
      const all=[from,...vias,g.s],at=[0,...us,1]; if (vias.every(s=>s.miss<0.02)&&all.slice(1).every((s,i)=>free(l,all[i],s)&&[0.25,0.5,0.75,1].every(k=>i===all.length-2&&k===1||this.free(tree(at[i]+(at[i+1]-at[i])*k),l,mix(all[i],s,k,l),skip,true,air(g))))){ return {...g,vias,from,rounds:0}; } } } return null;
  }
  *way(l,goals,skip){ const over=l.arm?null:yield* this.step(l,goals,skip); if (over){ return over; } const apart=(a,b)=>a.stop!==b.stop||a.low!==b.low||dist(a.lean,b.lean)>1e-6; for (let rest=goals;rest.length;rest=rest.filter(g=>apart(g,rest[0]))){ const w=yield* this.route(l,rest.filter(g=>!apart(g,rest[0])),skip); if (w){ return w; } } return null; }
  *route(l,goals,skip){
    const {p}=this,{gap,mix,free}=kit(l),other=p.limbs.find(q=>!q.arm&&q!==l&&p.held(q)),from=p.now(l),nodes=this.maps[l.i],extra=this.arcs(l,from,goals[0].s),all=[...nodes,...extra,...goals.map(g=>g.s),from],N=nodes.length,G=N+extra.length,start=all.length-1,links=all.map(()=>[]),good=new Map(),fit=new Map(),trees=new Map(),lean=[0,1,2,3,4,5,6,7,8,9].map(k=>lerp(p.lean,goals[0].lean,k/9));
    const key=(a,b)=>a<b?a*4096+b:b*4096+a,tree=u=>{ const k=Math.round(u*9); if (!trees.has(k)){ trees.set(k,this.pose(new Tree(),l,lean[k],goals[0].low&&(([knee,lead])=>({knee,lead}))(lerp([p.knee(other),other.hold[0]?.lead??0,0],[goals[0].low.knee,goals[0].low.lead,0],k/9)),k/9)); } return trees.get(k); },ok=(s,u)=>this.free(tree(u),l,s,skip,true,((l.arm?lift:clear)+touch)*Math.min(1,3*u,3-3*u)-touch);
    const join=(i,j,d)=>{ if (j!==i&&!links[i].some(r=>r[0]===j)){ links[i].push([j,d]); links[j].push([i,d]); } };
    for (let i=0;i<G;i++){ if (i%40===0){ yield; } fit.set(i,ok(all[i],0.5)); }
    const open=all.map((s,i)=>i).filter(i=>i>=G||fit.get(i)); for (const i of open){ for (const [k,d] of nearest(open.map(j=>all[j]),all[i],gap,near+1)){ join(i,open[k],d); } }
    for (let i=N;i<G;i++){ if (fit.get(i)){ for (let j=G;j<all.length;j++){ join(i,j,gap(all[i],all[j])); } } }
    yield; for (let round=0;round<120;round++){ if (round%3===2){ yield; }
      const cost=all.map(()=>1e9),back=all.map(()=>-1),done=all.map(()=>false); cost[start]=0; let end=-1; for (;;){ let i=-1; for (let k=0;k<all.length;k++){ if (!done[k]&&cost[k]<1e8&&(i<0||cost[k]<cost[i])){ i=k; } } if (i<0){ break; } done[i]=true; if (i>=G&&i<start){ continue; } for (const [j,d] of links[i]){ if (good.get(key(i,j))===false){ continue; } const c=cost[i]+d+(j<N?around:0.05); if (c<cost[j]){ cost[j]=c; back[j]=i; } } }
      for (let k=0;k<goals.length;k++){ if (cost[G+k]<1e8&&(end<0||cost[G+k]+goals[k].cost<cost[G+end]+goals[end].cost)){ end=k; } } if (end<0){ return null; }
      const line=[]; for (let i=G+end;i>=0;i=back[i]){ line.unshift(i); } const total=cost[G+end]; let bad=false;
      for (let k=1;k<line.length&&!bad;k++){ const a=line[k-1],b=line[k],id=key(a,b); if (good.get(id)){ continue; } const n=Math.ceil(gap(all[a],all[b])/fine); let fine2=free(l,all[a],all[b]); for (let q=1;q<n&&fine2;q++){ fine2=ok(mix(all[a],all[b],q/n,l),(cost[a]+(cost[b]-cost[a])*q/n)/total); } good.set(id,fine2); bad=!fine2; } if (bad){ continue; }
      const g=goals[end],clean=(a,b,u,w)=>{ const n=Math.ceil(gap(a,b)/fine); if (!free(l,a,b)){ return false; } for (let q=1;q<=n;q++){ if (!ok(mix(a,b,q/n,l),u+(w-u)*q/n)){ return false; } } return true; };
      let vias=line.slice(1,-1).map(i=>all[i]); for (let turn=0;turn<2;turn++){ yield; for (let i=0;i<vias.length;i++){ const a=i?vias[i-1]:from,b=vias[i+1]??g.s,mid=mix(a,b,0.5,l),u=i/(vias.length+1),w=(i+2)/(vias.length+1); for (const k of [1,0.6,0.3]){ const s=mix(vias[i],mid,k,l); if (clean(a,s,u,(u+w)/2)&&clean(s,b,(u+w)/2,w)){ vias[i]=s; break; } } } } return {...g,vias,from,rounds:round+1};
    } return null;
  }
  long(l,g){ const {gap}=kit(l),all=[g.from,...g.vias,g.s]; return all.slice(1).reduce((s,x,i)=>s+gap(all[i],x),0); }
  aside(l,g,x){
    const {p}=this,{gap,mix,free}=kit(x),Q=this.pose(this.Q[1],l,p.lean),solid=[],line=[g.from,...g.vias,g.s]; for (let i=1;i<line.length;i++){ for (let k=0;k<=6;k++){ put(Q,l,kit(l).mix(line[i-1],line[i],k/6,l)); for (const c of this.mine[l.i]){ solid.push([caps[c].r,...Q.ends.slice(c*6,c*6+6)]); } } } Q.load(p.tree.save());
    const from=p.now(x),apart=()=>this.mine[x.i].every(c=>solid.every(([r,...e])=>pair(...Q.ends.slice(c*6,c*6+6),...e)>r+caps[c].r)); for (const [i] of nearest(this.maps[x.i],from,gap,60)){ const s=this.maps[x.i][i]; if (!free(x,from,s)||!this.free(Q,x,s)||!apart()){ continue; } if ([0.25,0.5,0.75].every(k=>this.free(Q,x,mix(from,s,k,x)))){ return {from,vias:[],s}; } } return null;
  }
  met(l,g,idle){ const Q=this.pose(this.Q[1],l,this.p.lean),{mix}=kit(l),line=[g.from,...g.vias,g.s]; return idle.filter(x=>{ const rest=new Set(this.p.limbs.map(q=>q.i).filter(i=>i!==x.i)); return line.slice(1).some((b,i)=>[0.2,0.4,0.6,0.8,1].some(u=>!this.free(Q,l,mix(line[i],b,u,l),rest,false))); }); }
  *plan(l,to){
    if (to.shape){ return {g:yield* this.way(l,[{s:to.shape,stop:true,lean:this.p.lean,low:null,cost:0}],none),away:[]}; }
    const {p}=this,known={},cost=g=>this.long(l,g)+g.cost,idle=p.limbs.filter(x=>x!==l&&x.mode==='open'&&x.press===null&&!x.path&&!x.think),open=new Set(idle.map(x=>x.i)),g=yield* this.way(l,yield* this.goals(l,to,open,known),open),met=g?this.met(l,g,idle):[]; if (g&&!met.length){ return {g,away:[]}; }
    const h=yield* this.way(l,yield* this.goals(l,to,none,known),none); if (h&&(!g||cost(h)<cost(g)+met.length)){ return {g:h,away:[]}; } if (g){ const away=met.map(x=>[x,this.aside(l,g,x)]); return h&&away.some(([x,a])=>!a)?{g:h,away:[]}:{g,away:away.filter(([x,a])=>a)}; }
    return {g:yield* this.way(l,this.close(l,to,open,99),open),away:[]};
  }
}
