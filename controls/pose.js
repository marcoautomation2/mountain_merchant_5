import {Tree,links,quat,dofs as nd} from './tree.js';
import {cross,len} from './vec.js';
const axes=[[1,0,0],[0,1,0],[0,0,1]],mass=links.reduce((s,l)=>s+l.mass,0);
export class Pose{
  constructor(){ this.tree=new Tree(); this.A=new Float64Array(nd*nd); this.b=new Float64Array(nd); this.row=new Float64Array(nd); this.on=new Int32Array(nd); }
  begin(){ this.A.fill(0); this.b.fill(0); }
  put(e,w){ const {A,b,row,on}=this; let n=0; for (let d=0;d<nd;d++){ if (row[d]!==0){ on[n++]=d; } } for (let i=0;i<n;i++){ const d=on[i],x=row[d]*w; b[d]+=x*e; for (let j=0;j<=i;j++){ A[d*nd+on[j]]+=x*row[on[j]]; } } row.fill(0); }
  point(link,p,to,w,n=axes){ for (const a of n){ this.tree.linear(this.row,0,link,...p,...a,1); this.put((to[0]-p[0])*a[0]+(to[1]-p[1])*a[1]+(to[2]-p[2])*a[2],w); } }
  apart(i,p,j,q,long,w){ const d=[p[0]-q[0],p[1]-q[1],p[2]-q[2]],l=len(d),n=d.map(x=>x/l); this.tree.linear(this.row,0,i,...p,...n,1); this.tree.linear(this.row,0,j,...q,...n,-1); this.put(long-l,w); }
  face(link,from,to,w,most=9){ const e=cross(from,to),s=len(e),a=Math.atan2(s,from[0]*to[0]+from[1]*to[1]+from[2]*to[2]),k=s<1e-6?0:Math.min(a,most)/s; for (let i=0;i<3;i++){ this.tree.angular(this.row,0,link,...axes[i],1); this.put(e[i]*k,w); } }
  weight(to,w){ const T=this.tree,{c}=T.centre(); for (const [a,k] of [[axes[0],0],[axes[1],1],[axes[2],2]]){ links.forEach((l,i)=>T.linear(this.row,0,i,T.C[i*3],T.C[i*3+1],T.C[i*3+2],...a,l.mass/mass)); this.put(to[k]-c[k],k===1?w*0.05:w); } }
  keep(i,shape,w){ const T=this.tree,l=links[i],{A,b}=this; if (l.hinge){ const d=l.dof; A[d*nd+d]+=w; b[d]+=w*(shape-T.angle[i]); return; } const v=quat.log(quat.mul(shape,quat.back(T.rel[i]))),e=l.free?v:quat.turn(T.world[l.parent],v),s=l.free?3:l.dof; for (let a=0;a<3;a++){ A[(s+a)*nd+s+a]+=w; b[s+a]+=w*e[a]; } }
  root(p,w){ for (let a=0;a<3;a++){ this.A[a*nd+a]+=w; this.b[a]+=w*(p[a]-this.tree.pos[a]); } }
  solve(){
    const {A,b}=this; for (let i=0;i<nd;i++){ const a=i*nd; A[a+i]+=1e-6; for (let j=0;j<=i;j++){ const c=j*nd; let s=A[a+j]; for (let k=0;k<j;k++){ s-=A[a+k]*A[c+k]; } A[a+j]=i===j?Math.sqrt(s):s/A[c+j]; } let s=b[i]; for (let k=0;k<i;k++){ s-=A[a+k]*b[k]; } b[i]=s/A[a+i]; }
    for (let i=nd-1;i>=0;i--){ const q=b[i]/=A[i*nd+i]; for (let k=0;k<i;k++){ b[k]-=A[i*nd+k]*q; } } return b;
  }
}
