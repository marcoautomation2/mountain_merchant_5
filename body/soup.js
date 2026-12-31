import {sub,cross,dot,norm,dist,mad,hypot} from './vec.js';
const closest=(p,a,b,c)=>{
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);
  if (d1<=0 && d2<=0){ return a; }
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);
  if (d3>=0 && d4<=d3){ return b; }
  const vc=d1*d4-d3*d2;
  if (vc<=0 && d1>=0 && d3<=0){ return mad(a,ab,d1/(d1-d3)); }
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);
  if (d6>=0 && d5<=d6){ return c; }
  const vb=d5*d2-d1*d6;
  if (vb<=0 && d2>=0 && d6<=0){ return mad(a,ac,d2/(d2-d6)); }
  const va=d3*d6-d5*d4;
  if (va<=0 && d4>=d3 && d5>=d6){ return mad(b,sub(c,b),(d4-d3)/((d4-d3)+(d5-d6))); }
  const k=1/(va+vb+vc);
  return mad(mad(a,ab,vb*k),ac,vc*k);
};
export class Soup{
  constructor(cell=0.25){ this.cell=cell; this.pos=[]; this.color=[]; this.mat=[]; this.solid=[]; this.poles=[]; }
  tri(a,b,c,mat,color,solid=true){
    this.pos.push(...a,...b,...c); this.mat.push(mat); this.solid.push(solid);
    this.color.push(...(color.length===3?[...color,...color,...color]:color));
  }
  build(){
    const n=this.mat.length;
    this.pos=new Float64Array(this.pos);
    this.normal=new Float64Array(n*3);
    this.x0=1e9; this.z0=1e9; let x1=-1e9,z1=-1e9;
    for (let i=0;i<n*9;i+=3){
      this.x0=Math.min(this.x0,this.pos[i]); x1=Math.max(x1,this.pos[i]);
      this.z0=Math.min(this.z0,this.pos[i+2]); z1=Math.max(z1,this.pos[i+2]);
    }
    this.w=Math.floor((x1-this.x0)/this.cell)+1; this.h=Math.floor((z1-this.z0)/this.cell)+1;
    const start=new Int32Array(this.w*this.h+1);
    for (let t=0;t<n;t++){
      const [a,b,c]=this.corners(t);
      this.normal.set(norm(cross(sub(b,a),sub(c,a))),t*3);
      if (this.solid[t]){ this.cells(t,k=>{ start[k+1]++; }); }
    }
    for (let i=0;i<this.w*this.h;i++){ start[i+1]+=start[i]; }
    const fill=start.slice(); this.items=new Int32Array(start[this.w*this.h]);
    for (let t=0;t<n;t++){ if (this.solid[t]){ this.cells(t,k=>{ this.items[fill[k]++]=t; }); } }
    this.start=start; this.seen=new Int32Array(n); this.stamp=0; this.found=new Int32Array(n); this.held=[]; this.edges();
    return this;
  }
  edges(){
    const n=this.mat.length,p=this.pos,N=this.normal,ids=new Map(),v=new Int32Array(n*3),sides=new Map(); this.low=new Float32Array(n*3); this.high=new Float32Array(n*3); this.mate=new Float32Array(n*9); this.joined=new Int8Array(n*3);
    for (let t=0;t<n;t++){ for (let a=0;a<3;a++){ this.low[t*3+a]=Math.min(p[t*9+a],p[t*9+a+3],p[t*9+a+6])-1e-4; this.high[t*3+a]=Math.max(p[t*9+a],p[t*9+a+3],p[t*9+a+6])+1e-4; } }
    for (let i=0;i<n*3;i++){ const k=Math.round(p[i*3]*2e4)+','+Math.round(p[i*3+1]*2e4)+','+Math.round(p[i*3+2]*2e4); let d=ids.get(k); if (d===undefined){ d=ids.size; ids.set(k,d); } v[i]=d; }
    const total=ids.size+1; for (let t=0;t<n;t++){ for (let e=0;e<3;e++){ const q=v[t*3+e]*total+v[t*3+(e+1)%3]; sides.set(q,sides.has(q)?-1:t*3+e); } }
    for (let t=0;t<n;t++){ for (let e=0;e<3;e++){
      const here=v[t*3+e]*total+v[t*3+(e+1)%3],o=sides.get(v[t*3+(e+1)%3]*total+v[t*3+e]); if (o===undefined||o<0||sides.get(here)<0){ continue; }
      const k=(o/3)|0,a=t*9+e*3,b=t*9+(e+1)%3*3,ex=p[b]-p[a],ey=p[b+1]-p[a+1],ez=p[b+2]-p[a+2],l=hypot(ex,ey,ez)||1,x=N[k*3],y=N[k*3+1],z=N[k*3+2],m=[-(y*ez-z*ey)/l,-(z*ex-x*ez)/l,-(x*ey-y*ex)/l].map(q=>-q);
      const inward=[-m[0],-m[1],-m[2]]; this.mate.set(inward,t*9+e*3); const bend=-(inward[0]*N[t*3]+inward[1]*N[t*3+1]+inward[2]*N[t*3+2]); this.joined[t*3+e]=bend>0.003||x*N[t*3]+y*N[t*3+1]+z*N[t*3+2]<0&&bend>-0.003?1:2;
    } }
  }
  gather(x0,y0,z0,x1,y1,z1,out){
    const c=this.cell,a=Math.max(0,Math.floor((x0-this.x0)/c)),b=Math.min(this.w-1,Math.floor((x1-this.x0)/c)),e=Math.max(0,Math.floor((z0-this.z0)/c)),f=Math.min(this.h-1,Math.floor((z1-this.z0)/c)),{low,high,seen,items,start}=this,stamp=++this.stamp; let n=0;
    for (let z=e;z<=f;z++){ for (let x=a;x<=b;x++){ const k=z*this.w+x; for (let i=start[k];i<start[k+1];i++){ const t=items[i],j=t*3; if (low[j+1]>y1||high[j+1]<y0||low[j]>x1||high[j]<x0||low[j+2]>z1||high[j+2]<z0||seen[t]===stamp){ continue; } seen[t]=stamp; out[n++]=t; } } }
    return n;
  }
  close(k,x0,y0,z0,x1,y1,z1){
    const h=this.held[k]??={x0:1,x1:0,y0:0,y1:0,z0:0,z1:0,list:new Int32Array(65)}; if (x0>=h.x0&&x1<=h.x1&&y0>=h.y0&&y1<=h.y1&&z0>=h.z0&&z1<=h.z1){ return h.list; }
    const m=k<1000?0.06:0.04,n=this.gather(h.x0=x0-m,h.y0=y0-m,h.z0=z0-m,h.x1=x1+m,h.y1=y1+m,h.z1=z1+m,this.found); if (n>=h.list.length){ h.list=new Int32Array(n*2); } for (let i=0;i<n;i++){ h.list[i+1]=this.found[i]; } h.list.subarray(1,n+1).sort(); h.list[0]=n; return h.list;
  }
  corners(t){ const p=this.pos,i=t*9; return [[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]]; }
  n(t){ const n=this.normal,i=t*3; return [n[i],n[i+1],n[i+2]]; }
  cells(t,f){
    const p=this.pos,i=t*9,c=this.cell;
    const xa=Math.floor((Math.min(p[i],p[i+3],p[i+6])-this.x0)/c),xb=Math.floor((Math.max(p[i],p[i+3],p[i+6])-this.x0)/c);
    const za=Math.floor((Math.min(p[i+2],p[i+5],p[i+8])-this.z0)/c),zb=Math.floor((Math.max(p[i+2],p[i+5],p[i+8])-this.z0)/c);
    for (let z=za;z<=zb;z++){ for (let x=xa;x<=xb;x++){ f(z*this.w+x); } }
  }
  each(ix,iz,f){
    if (ix<0 || iz<0 || ix>=this.w || iz>=this.h){ return; }
    const k=iz*this.w+ix;
    for (let i=this.start[k];i<this.start[k+1];i++){ f(this.items[i]); }
  }
  ray(o,d,max){
    const c=this.cell; let ix=Math.floor((o[0]-this.x0)/c),iz=Math.floor((o[2]-this.z0)/c);
    const sx=Math.sign(d[0]),sz=Math.sign(d[2]),dx=Math.abs(c/d[0]),dz=Math.abs(c/d[2]);
    let tx=sx===0?Infinity:(this.x0+(ix+(sx>0?1:0))*c-o[0])/d[0],tz=sz===0?Infinity:(this.z0+(iz+(sz>0?1:0))*c-o[2])/d[2];
    let best=max,hit=-1; const p=this.pos;
    const test=t=>{
      const i=t*9,ax=p[i],ay=p[i+1],az=p[i+2];
      const e1x=p[i+3]-ax,e1y=p[i+4]-ay,e1z=p[i+5]-az,e2x=p[i+6]-ax,e2y=p[i+7]-ay,e2z=p[i+8]-az;
      const px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;
      if (det<1e-12){ return; }
      const sx=o[0]-ax,sy=o[1]-ay,sz=o[2]-az,u=(sx*px+sy*py+sz*pz)/det;
      if (u<0 || u>1){ return; }
      const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;
      if (v<0 || u+v>1){ return; }
      const r=(e2x*qx+e2y*qy+e2z*qz)/det;
      if (r>=0 && r<best){ best=r; hit=t; }
    };
    let entered=0;
    while (entered<=best){
      this.each(ix,iz,test);
      if (tx<tz){ entered=tx; tx+=dx; ix+=sx; } else { entered=tz; tz+=dz; iz+=sz; }
    }
    return hit<0?null:{d:best,p:mad(o,d,best),n:this.n(hit),mat:this.mat[hit]};
  }
  nearest(p,r){
    const c=this.cell,x0=Math.floor((p[0]-r-this.x0)/c),x1=Math.floor((p[0]+r-this.x0)/c);
    const z0=Math.floor((p[2]-r-this.z0)/c),z1=Math.floor((p[2]+r-this.z0)/c),q=this.pos,stamp=++this.stamp;
    let best=r,at=null,tri=-1;
    const test=t=>{
      if (this.seen[t]===stamp){ return; }
      this.seen[t]=stamp; const i=t*9;
      for (let a=0;a<3;a++){ if (Math.min(q[i+a],q[i+a+3],q[i+a+6])>p[a]+best || Math.max(q[i+a],q[i+a+3],q[i+a+6])<p[a]-best){ return; } }
      const k=closest(p,...this.corners(t)),d=dist(k,p);
      if (d<best){ best=d; at=k; tri=t; }
    };
    for (let z=z0;z<=z1;z++){ for (let x=x0;x<=x1;x++){ this.each(x,z,test); } }
    return at && {p:at,d:best,n:this.n(tri),mat:this.mat[tri]};
  }
  column(x,z){
    const p=this.pos,out=[];
    this.each(Math.floor((x-this.x0)/this.cell),Math.floor((z-this.z0)/this.cell),t=>{
      const i=t*9,ny=this.normal[t*3+1];
      if (Math.abs(ny)<0.02){ return; }
      const ax=p[i],az=p[i+2],bx=p[i+3]-ax,bz=p[i+5]-az,cx=p[i+6]-ax,cz=p[i+8]-az,det=bx*cz-cx*bz;
      if (Math.abs(det)<1e-14){ return; }
      const u=((x-ax)*cz-cx*(z-az))/det,v=(bx*(z-az)-(x-ax)*bz)/det;
      if (u<-1e-9 || v<-1e-9 || u+v>1+1e-9){ return; }
      out.push({y:p[i+1]+u*(p[i+4]-p[i+1])+v*(p[i+7]-p[i+1]),t,up:ny>0});
    });
    return out.sort((a,b)=>a.y-b.y);
  }
  supports(x,z){
    const all=this.column(x,z);
    return all.filter((h,i)=>h.up && !all.slice(i+1).find(k=>k.y>h.y+1e-6)?.up).map(h=>({y:h.y,n:this.n(h.t),mat:this.mat[h.t]}));
  }
  inside(x,y,z){ const above=this.column(x,z).find(h=>h.y>y); return !!above && above.up; }
}
