import {links,dofs as nd} from './tree.js';
const most=800,g=9.81,gentle=0.3,broken=5e-4,wide=24,above=[];
for (const l of links){ for (let d=l.dof;d<l.dof+l.n;d++){ above[d]=l.line.filter(k=>k<d); } }
const along=(A,a,B,b,n)=>{ let s=0,t=0,u=0,v=0,k=0; for (;k+3<n;k+=4){ s+=A[a+k]*B[b+k]; t+=A[a+k+1]*B[b+k+1]; u+=A[a+k+2]*B[b+k+2]; v+=A[a+k+3]*B[b+k+3]; } for (;k<n;k++){ s+=A[a+k]*B[b+k]; } return s+t+u+v; };
export class System{
  constructor(tree){
    this.tree=tree; this.A=new Float64Array(nd*nd); this.b=new Float64Array(nd); this.y=new Float64Array(nd); this.u=new Float64Array(nd); this.jv=new Float64Array(nd*3); this.d=new Float64Array(nd); this.J=new Float64Array(most*nd);
    for (const k of ['lo','hi','want','give','size','push','mu','s','x','grip']){ this[k]=new Float64Array(most); } this.lead=new Int32Array(most); this.free=new Int32Array(most); this.had=new Int32Array(most); this.open=new Uint8Array(most); this.same=0; this.tie=new Float64Array(most*wide); this.base=new Float64Array(most); this.G=new Float64Array(most*(most+1)/2); this.M=new Float64Array(most*(most+1)/2);
  }
  begin(h,falls=true){
    const {A,b,tree,jv:JV}=this,{V,W,C,axis,from}=tree; this.h=h; this.n=0; this.firm=[]; A.fill(0); b.fill(0);
    for (let i=0;i<links.length;i++){
      const o=i*3,m=tree.mass[i],I=m*links[i].gyr**2,line=links[i].line,vx=V[o],vy=V[o+1]-(falls?g*h:0),vz=V[o+2],wx=W[o],wy=W[o+1],wz=W[o+2];
      for (let j=3;j<line.length;j++){ const e=line[j]*3,x=C[o]-from[e],y=C[o+1]-from[e+1],z=C[o+2]-from[e+2]; JV[e]=axis[e+1]*z-axis[e+2]*y; JV[e+1]=axis[e+2]*x-axis[e]*z; JV[e+2]=axis[e]*y-axis[e+1]*x; }
      for (let j=0;j<line.length;j++){
        const d=line[j],e=d*3; if (d<3){ A[d*nd+d]+=m; b[d]+=m*(d===0?vx:d===1?vy:vz); continue; }
        const x=JV[e],y=JV[e+1],z=JV[e+2],ax=axis[e],ay=axis[e+1],az=axis[e+2]; b[d]+=m*(x*vx+y*vy+z*vz)+I*(ax*wx+ay*wy+az*wz); A[d*nd]+=m*x; A[d*nd+1]+=m*y; A[d*nd+2]+=m*z;
        for (let k=3;k<=j;k++){ const q=line[k]*3; A[d*nd+line[k]]+=m*(x*JV[q]+y*JV[q+1]+z*JV[q+2])+I*(ax*axis[q]+ay*axis[q+1]+az*axis[q+2]); }
      }
    }
  }
  add(want,lo,hi,give=0,lead=-1,mu=0,start=0){ const i=this.n++; this.want[i]=want; this.lo[i]=lo; this.hi[i]=hi; this.give[i]=give; this.lead[i]=lead; this.mu[i]=mu; this.push[i]=start; this.grip[i]=0; this.J.fill(0,i*nd,i*nd+nd); return i; }
  full(){ return this.n>most-60; }
  lower(v,o){ const {A}=this; for (let i=nd-1;i>=0;i--){ let s=v[o+i]; if (s===0){ continue; } const a=i*nd,U=above[i]; s/=A[a+i]; v[o+i]=s; for (let k=0;k<U.length;k++){ v[o+U[k]]-=A[a+U[k]]*s; } } }
  factor(){
    const {A}=this,up=above;
    for (let i=nd-1;i>=0;i--){ const a=i*nd,U=up[i],d=A[a+i]=Math.sqrt(A[a+i]); for (let k=0;k<U.length;k++){ A[a+U[k]]/=d; } for (let k=0;k<U.length;k++){ const c=A[a+U[k]],o=U[k]*nd; if (c!==0){ for (let m=0;m<=k;m++){ A[o+U[m]]-=c*A[a+U[m]]; } } } }
  }
  solve(){
    const {b,J,y,n,size,push,give}=this; this.factor(); y.set(b); this.lower(y,0); this.rounds=0;
    for (let r=0;r<n;r++){ const o=r*nd; this.lower(J,o); let z=0; for (let i=0;i<nd;i++){ z+=J[o+i]*J[o+i]; } size[r]=give[r]+z; } this.G.fill(NaN,0,n*(n+1)/2); this.same=0;
    this.fix(); for (let r=0;r<n;r++){ this.apply(r,push[r]); }
    if (!this.firm.length){ this.moved=[]; return this.finish(); }
    const first=push.slice(0,n),all=[...new Set(this.firm.filter(x=>x.go!==null).map(x=>x.leg))]; for (const on of [...all.length>1?[all]:[],...all.map(x=>[x]),[],null]){ const heavy=this.aim(on); if (on?.length&&heavy){ continue; } for (let r=0;r<n;r++){ this.apply(r,first[r]-push[r]); push[r]=first[r]; } this.trial=!!on; this.again(); this.trial=false; if (!on||this.good()){ this.moved=on; break; } } return this.u;
  }
  fix(){
    const {J,n,want,base,tie,size,give,push,firm}=this,along=(r,o)=>{ let c=0; for (let i=0;i<nd;i++){ c+=J[r*nd+i]*J[o+i]; } return c; },own=new Set(firm.map(x=>x.r)); base.set(want.subarray(0,n)); if (!firm.length){ return; }
    const clean=(r,most)=>{ const o=r*nd,z=size[r]-give[r]; for (let k=0;k<most;k++){ const q=firm[k],c=tie[r*wide+k]=q.scale?along(q.r,o):0; if (c!==0){ for (let i=0;i<nd;i++){ J[o+i]-=c*J[q.r*nd+i]; } } } const left=along(r,o); if (left>1e-7*z){ size[r]=give[r]+left; return left; } J.fill(0,o,o+nd); size[r]=0; return 0; };
    firm.forEach((x,k)=>{ const z=clean(x.r,k); x.now=0; x.scale=z>0?1/Math.sqrt(z):0; for (let i=0;i<nd;i++){ J[x.r*nd+i]*=x.scale; } }); for (let r=0;r<n;r++){ if (!own.has(r)){ clean(r,firm.length); } } for (const x of firm){ size[x.r]=push[x.r]=0; const {y}=this; let c=0; for (let i=0;i<nd;i++){ c+=J[x.r*nd+i]*y[i]; } this.apply(x.r,-c); }
  }
  aim(on){
    const {n,want,base,tie,firm}=this; let work=0; firm.forEach((x,k)=>{ const moves=!!on?.includes(x.leg)&&x.go!==null,o=x.r*wide; let a=moves?x.go:0,b=moves||!on?0:x.stay; for (let j=0;j<k;j++){ a-=tie[o+j]*firm[j].a; b-=tie[o+j]*firm[j].b; } x.a=a*x.scale; b*=x.scale; x.b=Math.abs(b)>gentle?0:b; work+=x.a*x.a/2; });
    for (const x of firm){ const to=x.a+x.b; this.apply(x.r,to-x.now); x.now=to; } for (let r=0;r<n;r++){ let w=base[r]; for (let k=0;k<firm.length;k++){ w-=tie[r*wide+k]*firm[k].now; } want[r]=w; } for (const x of firm){ want[x.r]=0; } return work>1.5;
  }
  hard(r){ return this.lead[r]<0&&this.lo[r]===0&&this.hi[r]>=1e9; }
  absurd(){ const {n,give,push}=this; for (let r=0;r<n;r++){ if (this.hard(r)&&give[r]*push[r]>broken){ return true; } } return false; }
  good(){ const {n,give,push}=this,own=new Set(this.firm.map(x=>x.r)); for (let r=0;r<n;r++){ if (this.hard(r)&&!own.has(r)&&this.need(r)+give[r]*push[r]>broken){ return false; } } return true; }
  again(){ const {n,push,lo,hi}=this; for (let r=0;r<n;r++){ const q=Math.min(hi[r],Math.max(lo[r],push[r])); this.apply(r,q-push[r]); push[r]=q; } return this.finish(); }
  finish(){
    const {A,y,u}=this; for (let pass=0;pass<2;pass++){ this.cones(); this.settle(); }
    for (let i=0;i<nd;i++){ let s=y[i]; const a=i*nd,U=above[i]; for (let k=0;k<U.length;k++){ s-=A[a+U[k]]*u[U[k]]; } u[i]=s/A[a+i]; }
    return u;
  }
  apply(r,q){ if (q===0){ return; } const {J,y}=this,o=r*nd; for (let i=0;i<nd;i++){ y[i]+=J[o+i]*q; } }
  need(r){ return this.want[r]-this.give[r]*this.push[r]-along(this.J,r*nd,this.y,0,nd); }
  worth(){ const {J,d,n,push,give}=this; let w=0; d.fill(0); for (let r=0;r<n;r++){ const p=push[r]; if (p!==0){ w+=give[r]*p*p/2-this.need(r)*p-give[r]*p*p; for (let i=0;i<nd;i++){ d[i]+=J[r*nd+i]*p; } } } for (let i=0;i<nd;i++){ w-=d[i]*d[i]/2; } return w; }
  cones(){ const {n,lead,mu,push,lo,hi,grip}=this; for (let r=0;r<n;r++){ if (lead[r]>=0){ const c=mu[r]*(push[lead[r]]+grip[lead[r]]),p=push[r],q=p>c?c:p<-c?-c:p; hi[r]=c; lo[r]=-c; push[r]=q; this.apply(r,q-p); } } if (this.worth()>0){ for (let r=0;r<n;r++){ this.apply(r,-push[r]); push[r]=0; } } }
  settle(){
    const {n,push,lo,hi,size}=this; for (let it=0;it<100;it++){
      this.rounds++; let off=0; for (let r=0;r<n;r++){ if (size[r]<1e-12){ continue; } const p=push[r],q=Math.min(hi[r],Math.max(lo[r],p+this.need(r)/size[r])),s=q-p; if (s!==0){ push[r]=q; this.apply(r,s); off=Math.max(off,s*s*size[r]); } }
      if (off<1e-9||this.trial&&this.absurd()){ return; } this.leap();
    }
  }
  drop(q,m){
    const {M,x:w,had}=this,at=j=>j*(j+1)/2; for (let j=q+1;j<m;j++){ w[j]=M[at(j)+q]; }
    for (let k=q+1;k<m;k++){ const d=at(k)+k,a=M[d],r=Math.hypot(a,w[k]),c=r/a,s=w[k]/a; M[d]=r; for (let j=k+1,e=at(j)+k;j<m;e+=++j){ M[e]=(M[e]+s*w[j])/c; w[j]=c*w[j]-s*M[e]; } }
    for (let j=q+1;j<m;j++){ const a=at(j),b=at(j-1); for (let k=0;k<q;k++){ M[b+k]=M[a+k]; } for (let k=q;k<j;k++){ M[b+k]=M[a+k+1]; } had[j-1]=had[j]; }
  }
  leap(){
    const {n,J,G,M,free,had,x,push,lo,hi,give,size}=this; const {open}=this; for (let r=0;r<n;r++){ open[r]=push[r]>lo[r] && push[r]<hi[r] && size[r]>1e-12?1:0; } for (let i=this.same-1;i>=0;i--){ if (!open[had[i]]){ this.drop(i,this.same--); } } let m=this.same; for (let i=0;i<m;i++){ free[i]=had[i]; open[had[i]]=0; } for (let r=0;r<n;r++){ if (open[r]){ free[m++]=r; } }
    while (m>0){
      let same=0; while (same<Math.min(m,this.same)&&had[same]===free[same]){ same++; } this.same=m; had.set(free.subarray(0,m));
      for (let i=0,a=0;i<m;i++){ const r=free[i]; let v=this.need(r); if (i<same){ for (let j=0;j<i;j++){ v-=M[a+j]*x[j]; } x[i]=v/M[a+i]; a+=i+1; continue; } for (let j=0,b=0;j<=i;j++){ const q=free[j],e=r>q?r*(r+1)/2+q:q*(q+1)/2+r; let t=G[e]; if (t!==t){ t=G[e]=along(J,r*nd,J,q*nd,nd); } if (i===j){ t+=give[r]+size[r]*1e-6; } t-=along(M,a,M,b,j); if (i===j){ M[a+i]=Math.sqrt(Math.max(t,size[r]*1e-9)); } else { M[a+j]=t/M[b+j]; v-=M[a+j]*x[j]; } b+=j+1; } x[i]=v/M[a+i]; a+=i+1; }
      for (let i=m-1,a=m*(m-1)/2;i>=0;i--){ const q=x[i]/=M[a+i]; for (let k=0;k<i;k++){ x[k]-=M[a+k]*q; } a-=i; }
      let k=1; for (let i=0;i<m;i++){ const r=free[i],q=push[r]+x[i]; if (q>hi[r]){ k=Math.min(k,(hi[r]-push[r])/x[i]); } else if (q<lo[r]){ k=Math.min(k,(lo[r]-push[r])/x[i]); } }
      let left=0; for (let i=0;i<m;i++){ const r=free[i],to=push[r]+x[i]*k,e=1e-9*(1+Math.abs(to)),q=k<1&&to>=hi[r]-e&&x[i]>0?hi[r]:k<1&&to<=lo[r]+e&&x[i]<0?lo[r]:to; this.apply(r,q-push[r]); push[r]=q; if (q>lo[r] && q<hi[r]){ free[left++]=r; } }
      if (k===1 || left===m){ return; } for (let i=m-1,j=left-1;i>=0;i--){ if (j>=0&&had[i]===free[j]){ j--; } else { this.drop(i,this.same--); } } m=left;
    }
  }
}
