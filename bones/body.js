import {add,sub,mul,mad,dot,cross,len,dist,norm,clamp,onPlane,up,atan2} from './vec.js';
import {Tree,links,caps,pairs,part,quat,dofs} from './tree.js';
import {Touch} from './contact.js';
import {System} from './system.js';
import {height} from './field.js';
export const tune={ground:0.7,bone:0.2,ball:0.4,hinge:0.15,force:6000,speed:0.15,pull:300,near:0.004,margin:0.003,ahead:1.2};
const skin=0.002;
export const tendons=['left ','right '].flatMap((n,i)=>{ const s=i?1:-1,t=part[n+'thigh'],k=part[n+'knee']; return [[[s*0.11,0.05,-0.06],[0,-0.41,-0.05],0.04,0,2.27],[[s*0.06,-0.04,0.05],[0,-0.41,0.04],-0.03,1.4,0]].map(([a,b,arm,hip,knee])=>({a,b,arm,thigh:t,knee:k,most:dist(a,add([s*0.11,0,0],quat.turn(quat.exp(hip,0,0),b)))+arm*knee})); });
export const pistons=['left ','right '].map(n=>({name:n+'knee',top:part[n+'thigh'],low:part[n+'shin'],a:[0,-0.29,0.04],b:[0,-0.1,0.04],most:0.33,least:0.06}));
const legs=(x,k)=>Object.fromEntries(['left ','right '].flatMap((n,i)=>x(n,i?1:-1)));
export const poses={
  Standing:{turn:[0,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.12]]])},
  'T pose':{turn:[0,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*1.4]],[n+'thigh',[0,0,s*0.15]]])},
  'Belly up':{turn:[Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  'Belly down':{turn:[-Math.PI/2,0,0],joints:legs((n,s)=>[[n+'upper arm',[0,0,s*0.9]],[n+'thigh',[0,0,s*0.2]]])},
  Folded:{turn:[0,0,0],joints:legs((n,s)=>[[n+'upper arm',[0.5,0,s*0.35]],[n+'elbow',1.1],[n+'forearm',1.1],[n+'thigh',[1.75,0,s*0.12]],[n+'knee',1.3],[n+'shin',1.3],[n+'fingers',1],[n+'toes',0.4]])},
};
export class Body{
  constructor(soup){ Object.assign(this,{soup,tree:new Tree(),touch:new Touch(),next:new Touch(),warm:new Map(),kept:new Map(),drag:null,pin:null,heavy:true,want:[null,null]}); this.sys=new System(this.tree); }
  pose(name,p,yaw,lift){
    const T=this.tree,{turn,joints}=poses[name]; T.pos=[p[0],p[1],p[2]]; T.rel=links.map(()=>[1,0,0,0]); T.angle.fill(0.03); T.V.fill(0); T.W.fill(0); this.warm.clear(); this.kept.clear(); this.drag=this.pin=null; this.want=[null,null];
    T.rel[0]=quat.mul(quat.exp(0,yaw,0),quat.exp(...turn)); for (const [n,v] of Object.entries(joints)){ if (Array.isArray(v)){ T.rel[part[n]]=quat.exp(...v); } else { T.angle[part[n]]=v; } } T.place(); T.pos[1]+=height(p[0],p[2])+2; T.place();
    while (this.near()>lift+0.004){ T.pos[1]-=0.002; T.place(); } this.look(this.touch,1/60);
  }
  near(){ const E=this.tree.ends; let low=9; caps.forEach((c,i)=>{ for (const e of [0,3]){ const q=this.soup.nearest([E[i*6+e],E[i*6+e+1],E[i*6+e+2]],2.5); if (q){ low=Math.min(low,q.d-c.r); } } }); return low; }
  look(touch,h){
    const {tree:T,soup}=this,E=T.ends; touch.clear(); touch.fast=caps.map((c,i)=>{ const f=tune.near+T.rush(i)*h*1.3+9.81*h*h; touch.world(soup,i,E,i*6,c.r,f,0); return f; });
    for (const [a,b] of pairs){ touch.both(a,E,a*6,caps[a].r,b,E,b*6,caps[b].r,touch.fast[a]+touch.fast[b],1); }
  }
  reach(h,i,p,to,most){
    const {tree:T,sys}=this,e=sub(to,p),k=most/Math.max(len(e),0.1),c=0.15*k,line=links[i].line,J=[[1,0,0],up,[0,0,1]].map(n=>{ const r=new Float64Array(dofs); T.linear(r,0,i,...p,...n,1); return r; });
    for (let a=0;a<line.length;a++){ const d=line[a]; for (const [x,r] of J.entries()){ sys.b[d]+=h*k*e[x]*r[d]; } for (let b=0;b<=a;b++){ const q=line[b]; sys.A[d*dofs+q]+=h*(h*k+c)*(J[0][d]*J[0][q]+J[1][d]*J[1][q]+J[2][d]*J[2][q]); } }
  }
  forces(h){
    const {tree:T,sys}=this; links.forEach(l=>{ for (let d=l.free?dofs:l.dof;d<l.dof+l.n;d++){ sys.A[d*dofs+d]+=h*(l.ball?tune.ball:tune.hinge)*Math.min(1,l.mass/2); } });
    if (this.pin){ this.reach(h,this.pin.link,T.at(this.pin.link,this.pin.at),this.pin.to,3000); } if (this.drag){ this.reach(h,this.drag.link,T.at(this.drag.link,this.drag.at),this.drag.to,tune.pull); }
  }
  closing(c){ const T=this.tree,p=[c.px,c.py,c.pz],n=[c.nx,c.ny,c.nz]; return -dot(n,T.speed(caps[c.cap].link,p))+(c.kind?dot(n,T.speed(caps[c.other].link,p)):0); }
  contacts(h){
    const {tree:T,sys,touch,warm}=this,out=[],seen=new Map(),place=new Map(); for (const c of touch.list.slice(0,touch.n).sort((a,b)=>a.d-b.d||a.key-b.key)){ if (c.d>skin+tune.margin+h*(tune.ahead*Math.max(0,this.closing(c))+9.81*h)){ continue; } const id=c.kind*1e6+c.cap*1e3+c.other+(c.s>0.5?0.5:0)+(c.so>0.5?0.25:0),had=seen.get(id)||[]; if (had.length>4 || had.some(q=>q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } had.push(c); seen.set(id,had); const g=caps[c.cap].link*100+(c.kind?caps[c.other].link:99),twin=place.get(g)??place.set(g,[]).get(g); if (twin.some(q=>Math.abs(q.px-c.px)+Math.abs(q.py-c.py)+Math.abs(q.pz-c.pz)<0.004&&q.nx*c.nx+q.ny*c.ny+q.nz*c.nz>0.985)){ continue; } twin.push(c); out.push(c); }
    const list=[]; for (const c of out){
      if (sys.full()){ break; } list.push(c); const n=[c.nx,c.ny,c.nz],w=warm.get(c.key),mu=c.kind?tune.bone:tune.ground,x=norm(Math.abs(n[1])<0.8?cross(up,n):cross([1,0,0],n)),z=cross(n,x);
      c.row=sys.add(clamp((skin-c.d)/h,-1e9,0.05),0,1e9,1e-5,-1,mu,w?w[0]*0.9:0); this.pull(c.row,c,n); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[1]*0.9:0),c,x); this.pull(sys.add(0,0,1e9,0,c.row,mu,w?w[2]*0.9:0),c,z);
    }
    warm.clear(); return list;
  }
  pull(r,c,n){ const {tree:T,sys}=this,o=r*dofs; T.linear(sys.J,o,caps[c.cap].link,c.px,c.py,c.pz,...n,1); if (c.kind){ T.linear(sys.J,o,caps[c.other].link,c.px,c.py,c.pz,...n,-1); } }
  long(t){ const T=this.tree; return dist(T.at(0,t.a),T.at(t.thigh,t.b))+t.arm*(T.angle[t.knee]+T.angle[t.knee+1]); }
  size(p){ const T=this.tree; return dist(T.at(p.top,p.a),T.at(p.low,p.b)); }
  grow(h){
    const {tree:T,sys}=this; pistons.forEach((p,i)=>{ if (this.want[i]===null){ return; } const a=T.at(p.top,p.a),b=T.at(p.low,p.b),n=norm(sub(b,a)),most=tune.force*h,o=sys.add(clamp((this.want[i]-dist(a,b))/h,-tune.speed,tune.speed),-most,most,1e-7)*dofs; T.linear(sys.J,o,p.low,...b,...n,1); T.linear(sys.J,o,p.top,...a,...n,-1); });
  }
  stops(h){
    const {tree:T,sys}=this,had=this.kept,now=this.kept=new Map(),add=(key,want,lo,give)=>{ const q=sys.add(want,lo,1e9,give,-1,0,had.get(key)||0); now.set(key,q); return q*dofs; },stop=(key,gap,put)=>put(add(key,Math.min(0,-gap/h),0,1e-6)),both=(key,i,p,gap,v,k)=>stop(key,gap,o=>{ T.angular(sys.J,o,i,...v,k); T.angular(sys.J,o,p,...v,-k); });
    tendons.forEach((t,j)=>{ const gap=t.most-this.long(t); if (gap<0.03){ stop(j,gap,o=>{ const p=T.at(0,t.a),q=T.at(t.thigh,t.b),n=norm(sub(q,p)); T.linear(sys.J,o,t.thigh,...q,...n,-1); T.linear(sys.J,o,0,...p,...n,1); sys.J[o+links[t.knee].dof]-=t.arm; sys.J[o+links[t.knee+1].dof]-=t.arm; }); } });
    links.forEach((l,i)=>{
      const p=l.parent,id=i*16,W=T.W,soon=l.free?0:0.06+1.2*h*len([0,1,2].map(k=>W[i*3+k]-W[p*3+k])); if (l.twin){ const o=add(id+15,(T.angle[p]-T.angle[i])*0.3/h,-1e9,1e-6); sys.J[o+l.dof]=1; sys.J[o+links[p].dof]=-1; }
      if (l.hinge){ const a=T.angle[i]-l.range[0],b=l.range[1]-T.angle[i]; if (a<soon){ stop(id,a,o=>{ sys.J[o+l.dof]=1; }); } if (b<soon){ stop(id+1,b,o=>{ sys.J[o+l.dof]=-1; }); } return; } if (!l.ball){ return; }
      l.cones.forEach((c,j)=>{ const d=T.dir(i,c.of),a=T.dir(p,c.dir),x=cross(d,a),s=len(x),gap=atan2(s,dot(a,d))-c.angle; if (gap<soon){ both(id+j,i,p,gap,mul(x,-1/(s||1)),1); } });
      const axis=T.about(i),{w,k,low,high}=T.twist(i),fold=k>0&&k<1?mul(cross(T.dir(i,up),T.dir(p,up)),-1/0.7):[0,0,0]; if (w-low<soon){ both(id+8,i,p,w-low,mad(axis,fold,-l.more[0]),1); } if (high-w<soon){ both(id+9,i,p,high-w,mad(axis,fold,-l.more[1]),-1); }
    });
  }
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
        let far=-1,gap=0; for (const n of [face,mul(face,-1),...(planes.get(i*1e6+z)||[]),...tri.flatMap((p,k)=>[a,b].map(o=>norm(sub(o,p)))),...tri.map((p,k)=>{ const x=norm(cross(sub(tri[(k+1)%3],p),sub(b,a))); return dot(x,sub(a,p))<0?mul(x,-1):x; }),...tri.flatMap((p,k)=>{ const g=norm(sub(tri[(k+1)%3],p)); return [a,b].map(o=>norm(onPlane(sub(o,p),g))); })]){
          const w=Math.max(...tri.map(p=>dot(n,p))),da=dot(n,a)-w-r,db=dot(n,b)-w-r,d=Math.min(da,db); if (d<-1e-6){ continue; } const g=Math.min(low,Math.max(0,d)*0.5),x=Math.min(roots(Math.max(0,da-g),dot(n,va),A[i]),roots(Math.max(0,db-g),dot(n,vb),A[i])); if (x>far){ far=x; gap=d; } if (far>=t){ break; } }
        if (far<0){ far=0; gap=-1; } cut(far,['ground',i,gap]); } }
    for (const c of pairs){ const n=[c.nx,c.ny,c.nz],a=c.cap,b=c.other; for (let e=0;e<2;e++){ const p=end(a,e),v=dot(n,T.speed(caps[a].link,p)); for (let g=0;g<2;g++){ const q=end(b,g),d=dot(n,p)-dot(n,q)-caps[a].r-caps[b].r; cut(roots(Math.max(d-Math.min(low,c.d*0.5),1e-9),v-dot(n,T.speed(caps[b].link,q)),A[a]+A[b]),['body',a,c.d]); } }
    } return t;
  }
  step(H){
    const {tree:T,sys,warm}=this; let left=H; this.hits=0; this.cut=0;
    while (left>1e-9){
      if (this.hits++>=60){ this.cut=left/H; T.V.fill(0); T.W.fill(0); break; }
      const h=left,first=this.hits===1; sys.begin(h,first&&this.heavy); if (first){ this.forces(h); } const list=this.contacts(h); this.grow(h); this.stops(h); this.rows=sys.n; const u=sys.solve().slice();
      for (const c of list){ const r=c.row; if (sys.push[r]){ warm.set(c.key,[sys.push[r],sys.push[r+1],sys.push[r+2]]); } }
      for (const [k,q] of this.kept){ this.kept.set(k,sys.push[q]*0.9); }
      T.carry(u); const t=this.until(u,h); T.move(u,t); left-=t; [this.touch,this.next]=[this.next,this.touch]; this.look(this.touch,Math.max(left,H/2));
    }
  }
}
