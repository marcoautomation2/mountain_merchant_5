import {hypot,sin,cos,atan2,acos} from './vec.js';
export const size={thigh:0.46,shin:0.455,ankle:0.095,hipSide:0.1,shoulderSide:0.185,shoulderUp:0.47,upperArm:0.3,foreArm:0.27,palm:0.085};
const deg=Math.PI/180,cone=(dir,angle,of=[0,-1,0])=>{ const l=hypot(...dir); return {dir:dir.map(x=>x/l),angle:angle*deg,of}; };
const bends=(front,back,side)=>[cone([0,0,1],90-front),cone([0,0,-1],90-back),cone([1,0,0],90-side),cone([-1,0,0],90-side)];
const spine=(rise,mass,caps=[])=>({name:'spine',at:[0,rise,0],mass,com:[0,0.02,0],gyr:0.1,caps,cones:bends(15,9,9),twist:[-0.13,0.13],near:0.06,rest:3});
const arm=s=>[
  {name:'upper',parent:6,at:[s*size.shoulderSide,0.17,0],mass:2.6,com:[0,-0.14,0],gyr:0.1,caps:[[[0,-0.03,0],[0,-0.3,0],0.044]],cones:[cone([0,0.25,1],42),cone([-s,0.1,0.75],48),cone([-s,1,0.2],25)],twist:[-1.7,1.7],rest:0.6},
  {name:'fore',hinge:1,at:[0,-size.upperArm,0],mass:1.5,com:[0,-0.13,0],gyr:0.08,caps:[[[0,0,0],[0,-0.25,0],0.036]],range:[0.06,2.6],rest:0.4},
  {name:'hand',at:[0,-size.foreArm,0],mass:0.6,com:[0,-0.08,0],gyr:0.05,caps:[[[0,-0.045,0],[0,-0.135,0],0.026]],cones:[cone([0,-1,0],60,[0,0,1]),cone([0,-1,0],54,[0,0,-1]),cone([0,-1,0],88,[0,1,0])],twist:[-1.5,1.5],rest:0.5},
];
const leg=s=>[
  {name:'thigh',parent:0,at:[s*size.hipSide,0,0],mass:8,com:[0,-0.2,0],gyr:0.14,caps:[[[0,-0.06,0],[0,-0.44,0],0.066]],cones:[cone([0,0,1],62),cone([-s,0,0.1],75),cone([0,1,0],40),cone([s,0.55,0.75],50),cone([-s,2,0.1],42)],twist:s>0?[-0.7,0.17]:[-0.17,0.7],more:s>0?[-1.1,0]:[0,1.1],rest:1},
  {name:'shin',hinge:-1,at:[0,-size.thigh,0],mass:3.6,com:[0,-0.2,0],gyr:0.13,caps:[[[0,0,0],[0,-0.4,0],0.05]],range:[0.04,2.75],rest:0.6},
  {name:'foot',at:[0,-size.shin,0],mass:1.3,com:[0,-0.05,-0.05],gyr:0.08,caps:[[[-0.022,-0.067,0.045],[-0.018,-0.067,-0.15],0.028],[[0.022,-0.067,0.045],[0.018,-0.067,-0.15],0.028]],cones:[cone([0,0,1],40),cone([0,0,-1],45),cone([s,0,0],58),cone([-s,0,0],48),cone([0,1,0],120)],twist:[-0.6,0.6],rest:1.2},
];
export const links=[
  {name:'pelvis',parent:-1,at:[0,0,0],mass:12,com:[0,0.03,0.02],gyr:0.12,caps:[[[-0.055,0.035,0.02],[0.055,0.035,0.02],0.1]]},
  spine(0.07,2.4),spine(0.05,2.4,[[[-0.05,0.04,0.005],[0.05,0.04,0.005],0.105]]),spine(0.045,2.4),spine(0.045,2.4,[[[-0.055,0.04,0.003],[0.055,0.04,0.003],0.108]]),spine(0.045,2.4),
  {...spine(0.045,15,[[[-0.07,0.08,0],[0.07,0.08,0],0.115]]),name:'chest',com:[0,0.1,0],gyr:0.15},
  {name:'neck',at:[0,0.24,0],mass:1,com:[0,0.035,0],gyr:0.05,caps:[],cones:bends(28,28,20),twist:[-0.5,0.5],rest:1},
  {name:'head',at:[0,0.07,0],mass:4,com:[0,0.03,-0.02],gyr:0.09,caps:[[[0,0.05,-0.01],[0,0.1,-0.02],0.098],[[-0.012,0.08,-0.075],[0.012,0.08,-0.075],0.064]],cones:bends(28,28,18),twist:[-0.75,0.75],rest:1},
  ...arm(-1),...arm(1),...leg(-1),...leg(1),
];
links.forEach((l,i)=>{ l.parent??=i-1; l.more??=[0,0]; l.near??=0.3; l.free=i===0; l.ball=!l.free && !l.hinge && !l.weld; });
const count=links.length; let nd=0; for (const l of links){ l.dof=nd; l.n=l.free?6:l.ball?3:l.hinge?1:0; nd+=l.n; }
links.forEach((l,i)=>{ l.line=[]; for (let k=i;k>=0;k=links[k].parent){ for (let d=0;d<links[k].n;d++){ l.line.push(links[k].dof+d); } } l.line=Int32Array.from(l.line).sort(); });
export const dofs=nd,part=Object.fromEntries(['pelvis','chest','neck','head'].map(n=>[n,links.findIndex(l=>l.name===n)])),limbs=links.flatMap((l,i)=>l.name==='upper'||l.name==='thigh'?[[i,i+1,i+2]]:[]);
export const caps=links.flatMap((l,i)=>l.caps.map(([a,b,r],k)=>({link:i,a,b,r,k})));
const near=(i,j)=>{ const up=k=>links[k].weld?links[k].parent:k; i=up(i); j=up(j); return i===j || links[i].parent===j || links[j].parent===i; };
const trunk=new Set([0,1,2,3,4,5,6]),thick=new Set(['upper','thigh']);
export const selfPairs=caps.flatMap((a,i)=>caps.slice(i+1).map((b,k)=>[i,i+1+k]).filter(([i,j])=>{ const p=caps[i].link,q=caps[j].link; return !near(p,q) && !(trunk.has(p)&&trunk.has(q)) && !(thick.has(links[p].name)&&links[q].name==='spine') && !(thick.has(links[q].name)&&links[p].name==='spine'); }));
export const quat={
  mul:(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]],
  back:a=>[a[0],-a[1],-a[2],-a[3]],
  exp:(x,y,z)=>{ const l=Math.sqrt(x*x+y*y+z*z),k=l<1e-9?0.5:sin(l/2)/l; return [cos(l/2),x*k,y*k,z*k]; },
  log:q=>{ const s=q[0]<0?-1:1,l=Math.sqrt(q[1]*q[1]+q[2]*q[2]+q[3]*q[3]),k=l<1e-9?2*s:2*atan2(l,Math.abs(q[0]))/l*s; return [q[1]*k,q[2]*k,q[3]*k]; },
  unit:q=>{ const k=1/Math.sqrt(q[0]*q[0]+q[1]*q[1]+q[2]*q[2]+q[3]*q[3]); return [q[0]*k,q[1]*k,q[2]*k,q[3]*k]; },
  turn:(q,v)=>{ const [w,x,y,z]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]); return [v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a]; },
};
const matrix=(q,R,k)=>{ const w=q[0],x=q[1],y=q[2],z=q[3]; R[k]=1-2*(y*y+z*z); R[k+1]=2*(x*y-w*z); R[k+2]=2*(x*z+w*y); R[k+3]=2*(x*y+w*z); R[k+4]=1-2*(x*x+z*z); R[k+5]=2*(y*z-w*x); R[k+6]=2*(x*z-w*y); R[k+7]=2*(y*z+w*x); R[k+8]=1-2*(x*x+y*y); };
const tips=Float64Array.from(caps.flatMap(c=>[...c.a,...c.b])),owner=Int32Array.from(caps.flatMap(c=>[c.link,c.link])),spin=links.map(l=>l.gyr**2);
const set=(R,O,i,q,out,k)=>{ const r=i*9,o=i*3,x=q[0],y=q[1],z=q[2]; out[k]=O[o]+R[r]*x+R[r+1]*y+R[r+2]*z; out[k+1]=O[o+1]+R[r+3]*x+R[r+4]*y+R[r+5]*z; out[k+2]=O[o+2]+R[r+6]*x+R[r+7]*y+R[r+8]*z; };
export class Tree{
  constructor(){
    this.pos=[0,1.01,0]; this.rel=links.map(()=>[1,0,0,0]); this.angle=new Float64Array(count);
    this.world=links.map(()=>[1,0,0,0]); this.R=new Float64Array(count*9); this.O=new Float64Array(count*3); this.C=new Float64Array(count*3);
    this.axis=new Float64Array(nd*3); this.from=new Float64Array(nd*3); this.V=new Float64Array(count*3); this.W=new Float64Array(count*3);
    this.ends=new Float64Array(caps.length*6); this.mass=links.map(l=>l.mass); this.place();
  }
  place(){
    const {R,O,C,world,rel,axis,from,ends,pos}=this;
    for (let i=0;i<count;i++){
      const l=links[i],p=l.parent,o=i*3; if (l.hinge){ const t=this.angle[i]*l.hinge/2; rel[i]=[cos(t),sin(t),0,0]; }
      if (p<0){ world[i]=rel[i]; O[0]=pos[0]; O[1]=pos[1]; O[2]=pos[2]; } else { world[i]=quat.unit(quat.mul(world[p],rel[i])); set(R,O,p,l.at,O,o); }
      const k=i*9; matrix(world[i],R,k); set(R,O,i,l.com,C,o); if (l.weld){ continue; }
      const e=l.dof*3; if (l.hinge){ axis[e]=R[k]*l.hinge; axis[e+1]=R[k+3]*l.hinge; axis[e+2]=R[k+6]*l.hinge; from[e]=O[o]; from[e+1]=O[o+1]; from[e+2]=O[o+2]; continue; }
      for (let d=0,s=l.free?e+9:e;d<3;d++,s+=3){ axis[s+d]=1; from[s]=O[o]; from[s+1]=O[o+1]; from[s+2]=O[o+2]; }
    }
    for (let k=0;k<owner.length;k++){ const e=k*3,i=owner[k],r=i*9,o=i*3,x=tips[e],y=tips[e+1],z=tips[e+2]; ends[e]=O[o]+R[r]*x+R[r+1]*y+R[r+2]*z; ends[e+1]=O[o+1]+R[r+3]*x+R[r+4]*y+R[r+5]*z; ends[e+2]=O[o+2]+R[r+6]*x+R[r+7]*y+R[r+8]*z; }
  }
  at(i,q){ const out=[0,0,0]; set(this.R,this.O,i,q,out,0); return out; }
  dir(i,q){ const R=this.R,k=i*9,x=q[0],y=q[1],z=q[2]; return [R[k]*x+R[k+1]*y+R[k+2]*z,R[k+3]*x+R[k+4]*y+R[k+5]*z,R[k+6]*x+R[k+7]*y+R[k+8]*z]; }
  inner(i,v){ const R=this.R,k=i*9,x=v[0],y=v[1],z=v[2]; return [R[k]*x+R[k+3]*y+R[k+6]*z,R[k+1]*x+R[k+4]*y+R[k+7]*z,R[k+2]*x+R[k+5]*y+R[k+8]*z]; }
  bent(i){ return Math.min(1,Math.max(0,(1+this.inner(links[i].parent,this.dir(i,[0,-1,0]))[1])/0.7)); }
  room(i){ const l=links[i]; if (l.hinge){ return l.range[1]-this.angle[i]; } const {w,low,high}=this.twist(i); return Math.min(w-low,high-w,...l.cones.map(c=>{ const a=this.dir(i,c.of),b=this.dir(l.parent,c.dir); return acos(Math.min(1,Math.max(-1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))-c.angle; })); }
  about(i){ const v=this.dir(i,[0,1,0]),t=links[i].name==='upper'||links[i].name==='thigh'?0.9:0,u=this.dir(links[i].parent,[0,cos(t),sin(t)]),k=1/Math.max(0.02,1+v[0]*u[0]+v[1]*u[1]+v[2]*u[2]); return v.map((x,a)=>(x+u[a])*k); }
  twist(i){ const l=links[i],k=this.bent(i),q=l.name==='upper'||l.name==='thigh'?quat.mul(quat.exp(-0.9,0,0),this.rel[i]):this.rel[i],a=2*atan2(q[2],q[0]),w=a-2*Math.PI*Math.round(a/(2*Math.PI)); return {w,k,low:l.twist[0]+l.more[0]*k,high:l.twist[1]+l.more[1]*k}; }
  joint(i){ return [this.O[i*3],this.O[i*3+1],this.O[i*3+2]]; }
  speed(i,p){ const {V,W,C}=this,o=i*3,x=p[0]-C[o],y=p[1]-C[o+1],z=p[2]-C[o+2]; return [V[o]+W[o+1]*z-W[o+2]*y,V[o+1]+W[o+2]*x-W[o]*z,V[o+2]+W[o]*y-W[o+1]*x]; }
  spin(i){ return [this.W[i*3],this.W[i*3+1],this.W[i*3+2]]; }
  rush(k){ const {V,W,C,ends:E}=this; let most=0; for (let e=k*6;e<k*6+6;e+=3){ const o=caps[k].link*3,x=E[e]-C[o],y=E[e+1]-C[o+1],z=E[e+2]-C[o+2]; most=Math.max(most,(V[o]+W[o+1]*z-W[o+2]*y)**2+(V[o+1]+W[o+2]*x-W[o]*z)**2+(V[o+2]+W[o]*y-W[o+1]*x)**2); } return Math.sqrt(most); }
  linear(row,s,i,px,py,pz,nx,ny,nz,k){
    const {axis,from}=this,line=links[i].line; row[s]+=k*nx; row[s+1]+=k*ny; row[s+2]+=k*nz;
    for (let j=3;j<line.length;j++){ const d=line[j],e=d*3,x=px-from[e],y=py-from[e+1],z=pz-from[e+2]; row[s+d]+=k*(axis[e]*(y*nz-z*ny)+axis[e+1]*(z*nx-x*nz)+axis[e+2]*(x*ny-y*nx)); }
  }
  angular(row,s,i,nx,ny,nz,k){ const {axis}=this,line=links[i].line; for (let j=3;j<line.length;j++){ const d=line[j],e=d*3; row[s+d]+=k*(axis[e]*nx+axis[e+1]*ny+axis[e+2]*nz); } }
  move(u,h){
    const {pos,world,rel}=this,old=world.slice(); for (let a=0;a<3;a++){ pos[a]+=u[a]*h; }
    for (let i=0;i<count;i++){
      const l=links[i]; if (l.hinge){ this.angle[i]+=u[l.dof]*h; continue; } if (l.weld){ continue; }
      const s=l.free?3:l.dof,w=[u[s]*h,u[s+1]*h,u[s+2]*h],v=l.free?w:quat.turn(quat.back(old[l.parent]),w); rel[i]=quat.unit(quat.mul(quat.exp(v[0],v[1],v[2]),rel[i]));
    }
    this.place();
  }
  carry(u){
    const {V,W,C,O,axis}=this;
    for (let i=0;i<count;i++){
      const l=links[i],o=i*3,p=l.parent*3; let vx=u[0],vy=u[1],vz=u[2],a=0,b=0,c=0; if (p>=0){ a=W[p]; b=W[p+1]; c=W[p+2]; const x=O[o]-C[p],y=O[o+1]-C[p+1],z=O[o+2]-C[p+2]; vx=V[p]+b*z-c*y; vy=V[p+1]+c*x-a*z; vz=V[p+2]+a*y-b*x; }
      for (let d=l.free?3:l.dof;d<l.dof+l.n;d++){ const e=d*3,k=u[d]; a+=axis[e]*k; b+=axis[e+1]*k; c+=axis[e+2]*k; }
      const x=C[o]-O[o],y=C[o+1]-O[o+1],z=C[o+2]-O[o+2]; W[o]=a; W[o+1]=b; W[o+2]=c; V[o]=vx+b*z-c*y; V[o+1]=vy+c*x-a*z; V[o+2]=vz+a*y-b*x;
    }
  }
  kinetic(){ const {V,W,mass}=this; let e=0; for (let i=0;i<count;i++){ const o=i*3; e+=0.5*mass[i]*(V[o]**2+V[o+1]**2+V[o+2]**2+spin[i]*(W[o]**2+W[o+1]**2+W[o+2]**2)); } return e; }
  centre(){ const {C,V,mass}=this,c=[0,0,0],v=[0,0,0]; let m=0; for (let i=0;i<count;i++){ const k=mass[i],o=i*3; m+=k; for (let a=0;a<3;a++){ c[a]+=k*C[o+a]; v[a]+=k*V[o+a]; } } for (let a=0;a<3;a++){ c[a]/=m; v[a]/=m; } return {c,v,m}; }
  save(){ return {pos:this.pos.slice(),rel:this.rel.map(q=>q.slice()),angle:Array.from(this.angle)}; }
  load(s){ this.pos=s.pos.slice(); this.rel=s.rel.map(q=>q.slice()); this.angle.set(s.angle); this.place(); }
}
