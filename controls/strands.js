import {dist,add,sub,mad,norm,dot} from './vec.js';
import {pair,share} from './contact.js';
const g=9.81;
export class Strands{
  constructor(){ this.all=[]; this.p=[]; this.rest=[]; this.m=[]; this.stiff=[]; this.segs=[]; }
  add(kind,pts,{r=0.015,taper=0,mass=0.1,stiff=0,ends=[true,false],color,mat='rope',data}={}){
    const first=this.m.length,s={kind,first,n:pts.length,r,mat,color,data,seg:this.segs.length,ends,awake:0,box:null,id:this.all.length};
    pts.forEach((q,i)=>{ const k=i/(pts.length-1),fixed=i===0&&ends[0]||i===pts.length-1&&ends[1]; this.p.push(...q); this.rest.push(...q); this.m.push(fixed?0:mass*(1-taper*k)); this.stiff.push(stiff*(1-taper*k)**2/Math.max(0.3,k*k*4)); if (i){ this.segs.push({a:first+i-1,b:first+i,l:dist(pts[i-1],q),r:r*(1-taper*(k-0.5/(pts.length-1))),strand:s,i:i-1}); } });
    this.all.push(s); return s;
  }
  build(){
    const n=this.m.length; for (const k of ['p','rest','m','stiff']){ this[k]=Float64Array.from(this[k]); } this.v=new Float64Array(n*3); this.U=new Float64Array(n*3); this.w=new Float64Array(n); this.E=new Float64Array(this.segs.length*6); this.start=this.p.slice(); this.keep=this.p.slice(); this.live=[];
    for (const s of this.all){ let r=0; const c=this.at(s.first+(s.n>>1)); for (let i=0;i<s.n;i++){ r=Math.max(r,dist(c,this.at(s.first+i))); } s.mid=c; s.reach=s.kind==='rope'?this.segs.slice(s.seg,s.seg+s.n-1).reduce((a,q)=>a+q.l,0):r; s.length=[0]; for (let i=1;i<s.n;i++){ s.length.push(s.length[i-1]+this.segs[s.seg+i-1].l); } } return this;
  }
  at(i){ return [this.p[i*3],this.p[i*3+1],this.p[i*3+2]]; }
  along(k,t,far,way){ let s=this.segs[k],left=far*Math.sign(dot(sub(this.at(s.b),this.at(s.a)),way)||1); for (;;){ const x=t+left/s.l,step=x<0?-1:1,next=this.segs[k+step]; if (x>=0&&x<=1 || next?.strand!==s.strand){ return {k,t:Math.max(0,Math.min(1,x))}; } left-=((step>0?1:0)-t)*s.l; k+=step; t=step>0?0:1; s=next; } }
  on(k,t){ const s=this.segs[k],a=s.a*3,b=s.b*3,p=this.p; return [0,1,2].map(i=>p[a+i]+(p[b+i]-p[a+i])*t); }
  swing(h,c,grips,soup){
    const {p,v,m,rest,segs}=this,held=new Set(grips.map(q=>segs[q.k].strand)); this.live=this.all.filter(s=>{ if (dist(c,s.mid)<s.reach+1.3||held.has(s)){ s.awake=2; } else { s.awake-=h; } return s.awake>0; });
    for (const s of this.live){
      const cord=s.kind==='rope',a=s.first*3,z=a+s.n*3,was=p.slice(a,z); for (let j=a;j<z;j++){ if (m[j/3|0]===0){ continue; } v[j]=v[j]*(cord?0.99:0.8)-(cord&&j%3===1?g*h:0)+(cord?0:(rest[j]-p[j])*60*h); p[j]+=v[j]*h; }
      const mine=grips.filter(q=>segs[q.k].strand===s); for (let round=0;round<14;round++){
        for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=segs[k],x=q.a*3,y=q.b*3,d=[p[y]-p[x],p[y+1]-p[x+1],p[y+2]-p[x+2]],l=Math.hypot(...d),wa=m[q.a]>0?1:0,wb=m[q.b]>0?1:0; if (wa+wb===0||l<1e-6){ continue; } const e=(l-q.l)/l/(wa+wb); for (let n=0;n<3;n++){ p[x+n]+=d[n]*e*wa; p[y+n]-=d[n]*e*wb; } }
        for (const q of mine){ const {a:x,b:y}=segs[q.k],t=q.t,at=this.on(q.k,t),wa=m[x]>0?1-t:0,wb=m[y]>0?t:0,w=wa*(1-t)+wb*t; if (w<1e-3){ continue; } for (let n=0;n<3;n++){ const e=(q.p[n]-at[n])/w; p[x*3+n]+=e*wa; p[y*3+n]+=e*wb; } }
        if (cord&&round%7===6){ for (let k=s.first;k<s.first+s.n;k++){ if (m[k]===0){ continue; } const q=this.at(k),n=soup.nearest(q,s.r+0.05); if (n){ const away=dot(sub(q,n.p),n.n),deep=s.r-away; if (deep>0){ for (let b=0;b<3;b++){ p[k*3+b]+=n.n[b]*deep; } } } } }
      }
      for (let j=a;j<z;j++){ v[j]=m[j/3|0]===0?0:Math.max(-8,Math.min(8,(p[j]-was[j-a])/h)); }
    }
  }
  ray(o,d,max){
    let far=max; for (const s of this.all){ if (dist(o,s.mid)>s.reach+max){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const q=this.segs[k],m=pair(...o,...mad(o,d,max),...this.at(q.a),...this.at(q.b)),t=share[0]*max; if (m<q.r+(s.kind==='grass'?0.05:0.012)+t*0.012 && t>0.12 && t<far){ far=t; } } }
    return far<max?far:null;
  }
  nearest(q,r,skip=()=>false){
    let best=null,d=r; for (const s of this.all){ if (skip(s) || dist(q,s.mid)>s.reach+r){ continue; } for (let k=s.seg;k<s.seg+s.n-1;k++){ const a=this.at(this.segs[k].a),b=this.at(this.segs[k].b),e=sub(b,a),l=e[0]**2+e[1]**2+e[2]**2,t=Math.max(0,Math.min(1,((q[0]-a[0])*e[0]+(q[1]-a[1])*e[1]+(q[2]-a[2])*e[2])/l)),c=mad(a,e,t),m=dist(c,q)-this.segs[k].r; if (m<d && !(s.kind==='grass'&&k===s.seg&&t<0.3)){ d=m; best={k,t,p:c,d:m,along:norm(e),strand:s,r:this.segs[k].r,mat:s.mat}; } } }
    return best;
  }
}
