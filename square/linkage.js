export class Linkage{
  constructor(points,bars){ this.points=points.map(p=>p.slice()); this.bars=bars.map(([a,b,loose])=>({a,b,loose:!!loose})); }
  long(i,P=this.points){ const {a,b}=this.bars[i]; return Math.hypot(P[b][0]-P[a][0],P[b][1]-P[a][1]); }
  lengths(P=this.points){ return this.bars.map((_,i)=>this.long(i,P)); }
  near(want,weight){
    const P=this.points.map(p=>p.slice()),n=P.length*2,rows=this.bars.map((b,i)=>i).filter(i=>!this.bars[i].loose);
    for (let step=0;step<25;step++){
      const e=rows.map(i=>(want[i]-this.long(i,P))*weight(i)),J=rows.map(i=>{ const {a,b}=this.bars[i],l=this.long(i,P),r=new Array(n).fill(0),x=(P[b][0]-P[a][0])/l,y=(P[b][1]-P[a][1])/l; r[a*2]=-x; r[a*2+1]=-y; r[b*2]=x; r[b*2+1]=y; return r.map(v=>v*weight(i)); });
            const A=Array.from({length:n},(_,i)=>[...Array.from({length:n},(_,j)=>J.reduce((s,r)=>s+r[i]*r[j],i===j?1e-9:0)),J.reduce((s,r,k)=>s+r[i]*e[k],0)]);
      for (let c=0;c<n;c++){ let p=c; for (let r=c+1;r<n;r++){ if (Math.abs(A[r][c])>Math.abs(A[p][c])){ p=r; } } [A[c],A[p]]=[A[p],A[c]]; for (let r=0;r<n;r++){ if (r===c){ continue; } const k=A[r][c]/A[c][c]; for (let q=c;q<=n;q++){ A[r][q]-=k*A[c][q]; } } }
      P.forEach((p,i)=>{ p[0]+=A[i*2][n]/A[i*2][i*2]; p[1]+=A[i*2+1][n]/A[i*2+1][i*2+1]; });
    }
    return P;
  }
  set(change){
    const from=this.lengths(),walk=new Linkage(this.points,this.bars.map(b=>[b.a,b.b,b.loose])),parts=20,want=k=>from.map((l,i)=>i in change?l+(change[i]-l)*k:l);
    for (let k=1;k<=parts;k++){ walk.points=walk.near(want(k/parts),i=>i in change?0.01:1); }
    walk.points=walk.near(want(1),()=>1); const last=want(1); if (this.bars.some((b,i)=>!b.loose&&Math.abs(walk.long(i)-last[i])>1e-6)){ return false; }
    this.points=walk.points; return true;
  }
}
export const square=s=>new Linkage([[0,0],[s,0],[s,s],[0,s]],[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]]);
