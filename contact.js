import {sub,cross} from './vec.js';
const w=new Float64Array(3);
export class Touch{
  constructor(){ this.n=0; this.list=[]; this.min=1; this.soft=0; this.low=new Float64Array(5000).fill(1); }
  clear(){ this.n=0; this.min=1; this.low.fill(1); }
  mark(){ this.kept=this.n; this.least=this.min; this.first=this.worst; }
  back(){ this.n=this.kept; this.min=this.least; this.worst=this.first; this.low.fill(1); }
  add(d,cap,s,other,so,nx,ny,nz,px,py,pz,mat,key,kind){
    if (kind===2){ if (d<this.low[cap]){ this.low[cap]=d; } } else if (d+(kind===3?this.soft:0)<this.min){ this.min=d+(kind===3?this.soft:0); this.worst=[kind,cap,other]; }
    const c=this.list[this.n]??={}; this.n++; c.d=d; c.cap=cap; c.s=s; c.other=other; c.so=so; c.nx=nx; c.ny=ny; c.nz=nz; c.px=px; c.py=py; c.pz=pz; c.mat=mat; c.key=key; c.kind=kind;
  }
  end(soup,t,cap,s,x,y,z,r,reach,kind){
    const P=soup.pos,i=t*9,ax=P[i],ay=P[i+1],az=P[i+2],bx=P[i+3],by=P[i+4],bz=P[i+5],cx=P[i+6],cy=P[i+7],cz=P[i+8];
    const abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az,apx=x-ax,apy=y-ay,apz=z-az,d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz; let qx,qy,qz,e=-1,f=-1;
    const bpx=x-bx,bpy=y-by,bpz=z-bz,d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz,cpx=x-cx,cpy=y-cy,cpz=z-cz,d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz,vc=d1*d4-d3*d2,vb=d5*d2-d1*d6,va=d3*d6-d5*d4;
    if (d1<=0 && d2<=0){ qx=ax; qy=ay; qz=az; e=0; f=2; } else if (d3>=0 && d4<=d3){ qx=bx; qy=by; qz=bz; e=0; f=1; } else if (d6>=0 && d5<=d6){ qx=cx; qy=cy; qz=cz; e=1; f=2; }
    else if (vc<=0 && d1>=0 && d3<=0){ const k=d1/(d1-d3); qx=ax+abx*k; qy=ay+aby*k; qz=az+abz*k; e=0; } else if (vb<=0 && d2>=0 && d6<=0){ const k=d2/(d2-d6); qx=ax+acx*k; qy=ay+acy*k; qz=az+acz*k; e=2; }
    else if (va<=0 && d4>=d3 && d5>=d6){ const k=(d4-d3)/((d4-d3)+(d5-d6)); qx=bx+(cx-bx)*k; qy=by+(cy-by)*k; qz=bz+(cz-bz)*k; e=1; } else { const k=1/(va+vb+vc),v=vb*k,u=vc*k; qx=ax+abx*v+acx*u; qy=ay+aby*v+acy*u; qz=az+abz*v+acz*u; }
    const nx=x-qx,ny=y-qy,nz=z-qz,l=Math.sqrt(nx*nx+ny*ny+nz*nz); if (l-r>reach || l<1e-9){ return; }
    if (e<0){ const N=soup.normal,k=t*3; if (nx*N[k]+ny*N[k+1]+nz*N[k+2]<0){ return; } }
    for (const g of [e,f]){ if (g>=0 && soup.joined[t*3+g]){ const M=soup.mate,k=t*9+g*3; if (nx*M[k]+ny*M[k+1]+nz*M[k+2]>1e-7*l){ return; } } }
    this.add(l-r,cap,s,-1,0,nx/l,ny/l,nz/l,qx,qy,qz,t,(kind*256+cap)*4194304+t*16+(s>0.5?1:0),kind);
  }
  side(soup,t,cap,E,o,r,reach,kind){
    const P=soup.pos; for (let g=0;g<3;g++){ if (soup.joined[t*3+g]===2){ continue; }
      const i=t*9+g*3,j=t*9+(g+1)%3*3; if (P[i]*7+P[i+1]*3+P[i+2]>P[j]*7+P[j+1]*3+P[j+2] && soup.joined[t*3+g]){ continue; }
      if (pair(E[o],E[o+1],E[o+2],E[o+3],E[o+4],E[o+5],P[i],P[i+1],P[i+2],P[j],P[j+1],P[j+2])-r>reach){ continue; } const s0=w[0],k0=w[1],all=w[2]<0.06?3:1;
      for (let m=0;m<all;m++){
        const k=m===0?k0:m-1; if (m && Math.abs(k-k0)<0.02){ continue; } const qx=P[i]+(P[j]-P[i])*k,qy=P[i+1]+(P[j+1]-P[i+1])*k,qz=P[i+2]+(P[j+2]-P[i+2])*k,s=m===0?s0:along(E,o,qx,qy,qz); if (s<=0.001 || s>=0.999){ continue; }
        const nx=E[o]+(E[o+3]-E[o])*s-qx,ny=E[o+1]+(E[o+4]-E[o+1])*s-qy,nz=E[o+2]+(E[o+5]-E[o+2])*s-qz,l=Math.sqrt(nx*nx+ny*ny+nz*nz); if (l-r>reach || l<1e-9){ continue; }
        this.add(l-r,cap,s,-1,k,nx/l,ny/l,nz/l,qx,qy,qz,t,(kind*256+cap)*4194304+t*16+2+g+m*3,kind);
      }
    }
  }
  world(soup,cap,E,o,r,reach,kind){
    const m=r+reach,ax=E[o],ay=E[o+1],az=E[o+2],bx=E[o+3],by=E[o+4],bz=E[o+5],x0=Math.min(ax,bx)-m,y0=Math.min(ay,by)-m,z0=Math.min(az,bz)-m,x1=Math.max(ax,bx)+m,y1=Math.max(ay,by)+m,z1=Math.max(az,bz)+m,list=soup.close(kind*1000+cap,x0,y0,z0,x1,y1,z1),n=list[0],{low,high,normal:N,pos:P}=soup,far=m+1e-6;
    for (let i=1;i<=n;i++){
      const t=list[i],j=t*3; if (low[j+1]>y1||high[j+1]<y0||low[j]>x1||high[j]<x0||low[j+2]>z1||high[j+2]<z0){ continue; }
      const k=t*9,x=N[j],y=N[j+1],z=N[j+2],w=x*P[k]+y*P[k+1]+z*P[k+2],a=ax*x+ay*y+az*z-w,b=bx*x+by*y+bz*z-w; if (a>far&&b>far||a<-far&&b<-far){ continue; }
      this.end(soup,t,cap,0,ax,ay,az,r,reach,kind); this.end(soup,t,cap,1,bx,by,bz,r,reach,kind); this.side(soup,t,cap,E,o,r,reach,kind);
    }
  }
  both(a,A,i,ra,b,B,j,rb,reach,kind){
    const R=ra+rb; if (pair(A[i],A[i+1],A[i+2],A[i+3],A[i+4],A[i+5],B[j],B[j+1],B[j+2],B[j+3],B[j+4],B[j+5])-R>reach){ return; } const s0=w[0],t0=w[1],all=w[2]<0.12?5:1;
    for (let m=0;m<all;m++){
      const e=(m-1&1)*3,s=m===0?s0:m<3?m-1:along(A,i,B[j+e],B[j+e+1],B[j+e+2]),t=m===0?t0:m<3?along(B,j,A[i+e],A[i+e+1],A[i+e+2]):m-3; if (m && Math.abs(s-s0)<0.03 && Math.abs(t-t0)<0.03){ continue; }
      const qx=B[j]+(B[j+3]-B[j])*t,qy=B[j+1]+(B[j+4]-B[j+1])*t,qz=B[j+2]+(B[j+5]-B[j+2])*t; let nx=A[i]+(A[i+3]-A[i])*s-qx,ny=A[i+1]+(A[i+4]-A[i+1])*s-qy,nz=A[i+2]+(A[i+5]-A[i+2])*s-qz; const l=Math.sqrt(nx*nx+ny*ny+nz*nz); if (l-R>reach){ continue; } nx/=l; ny/=l; nz/=l;
      this.add(l-R,a,s,b,t,nx,ny,nz,qx+nx*rb,qy+ny*rb,qz+nz*rb,'body',(kind*256+a)*4194304+b*8+m,kind);
    }
  }
}
const along=(E,o,x,y,z)=>{ const a=E[o+3]-E[o],b=E[o+4]-E[o+1],c=E[o+5]-E[o+2],k=((x-E[o])*a+(y-E[o+1])*b+(z-E[o+2])*c)/(a*a+b*b+c*c); return k<0?0:k>1?1:k; };
export const share=w;
export const clear=(a,b,c,d,gap)=>{
  const e=sub(b,a),g=sub(d,c),w=sub(c,a),k=cross(e,g)[1],t=cross(w,g)[1]/k,u=cross(w,e)[1]/k;
  return Math.max(0,gap-(t>=0&&t<=1&&u>=0&&u<=1?a[1]+e[1]*t-c[1]-g[1]*u:pair(...a,...b,...c,...d)));
};
export const pair=(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz)=>{
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=dx-cx,vy=dy-cy,vz=dz-cz,rx=ax-cx,ry=ay-cy,rz=az-cz,a=ux*ux+uy*uy+uz*uz,e=vx*vx+vy*vy+vz*vz,f=vx*rx+vy*ry+vz*rz,c=ux*rx+uy*ry+uz*rz,b=ux*vx+uy*vy+uz*vz,den=a*e-b*b;
  let s=den>1e-12*a*e?(b*f-c*e)/den:0.5; s=s<0?0:s>1?1:s; let t=(b*s+f)/e; if (t<0){ t=0; s=-c/a; } else if (t>1){ t=1; s=(b-c)/a; } s=s<0?0:s>1?1:s; w[0]=s; w[1]=t; w[2]=den/(a*e);
  return Math.sqrt((rx+ux*s-vx*t)**2+(ry+uy*s-vy*t)**2+(rz+uz*s-vz*t)**2);
};
