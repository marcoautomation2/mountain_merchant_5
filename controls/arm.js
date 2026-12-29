import {add,mad,sub,mul,cross,len,norm,dist,clamp,sin,cos} from './vec.js';
import {links,quat} from './tree.js';
import {Body} from './body.js';
const fits=Body.prototype.fits,far=q=>len(quat.log(q)),mixq=(a,b,u)=>quat.mul(a,quat.exp(...mul(quat.log(quat.mul(quat.back(a),b)),u)));
const lower=links.findIndex(l=>l.name==='left upper arm'),[A,B,C]=[1,2,3].map(k=>-links[lower+k].at[1]);
const wrist=a=>[0,-A-B*cos(a)-C*cos(2*a),-B*sin(a)-C*sin(2*a)];
const fold=d=>{ let lo=0.02,hi=1.3; for (let k=0;k<20;k++){ const m=(lo+hi)/2; if (len(wrist(m))>d){ lo=m; } else { hi=m; } } return (lo+hi)/2; };
const onto=(a,b)=>{ const n=cross(a,b),s=len(n); return s<1e-6?[1,0,0,0]:quat.exp(...mul(n,Math.atan2(s,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/s)); };
const within=(j,q,middle)=>{ if (fits(j,q)){ return q; } let lo=0,hi=1; for (let k=0;k<9;k++){ const m=(lo+hi)/2; if (fits(j,mixq(middle,q,m))){ lo=m; } else { hi=m; } } return mixq(middle,q,lo); };
export const facing=(x,y,z)=>{ const v=[1+x[0]+y[1]+z[2],1+x[0]-y[1]-z[2],1+y[1]-x[0]-z[2],1+z[2]-x[0]-y[1]],k=v.indexOf(Math.max(...v)),s=Math.sqrt(v[k])*2,a=(y[2]-z[1])/s,b=(z[0]-x[2])/s,c=(x[1]-y[0])/s,d=(y[0]+x[1])/s,e=(z[0]+x[2])/s,f=(z[1]+y[2])/s; return [[s/4,a,b,c],[a,s/4,d,e],[b,d,s/4,f],[c,e,f,s/4]][k]; };
export const pit={up:0.35,elbow:1.25};
export const armpit=l=>[-70,0,85].map((roll,k)=>{ const r=roll*Math.PI/180,d=norm([l.s,[-0.35,-0.25,0][k],pit.up]),f0=norm(mad([0,0,-1],d,d[2])),e0=cross(d,f0),e=mul(e0,Math.sign(e0[1])),f=add(mul(f0,cos(r)),mul(e,sin(r))),y=mul(d,-1),z=mul(f,-1); return {blade:0,upper:within(l.shoulder,facing(cross(y,z),y,z),middle(l)),elbow:pit.elbow,palm:[1,0,0,0]}; });
export const middle=l=>quat.exp(0.4,0,l.s*0.4);
export const free=(l,a,b)=>[1,2,3,4,5,6,7,8,9].every(k=>fits(l.shoulder,mixq(a.upper,b.upper,k/10),2e-3));
export const least=len(wrist(1.28)),most=len(wrist(0.04));
export const solve=(l,{p,turn},swivel,blade)=>{
  const b=links[l.root-1],qb=quat.exp(...mul(b.hinge,blade)),S=add(b.at,quat.turn(qb,links[l.root].at)); let W=sub(p,quat.turn(turn,l.mid)),out=null;
  for (let k=0;k<3;k++){ const d=sub(W,S),a=fold(len(d)),D=norm(d),w=norm(wrist(a)),qu=quat.mul(quat.exp(...mul(D,swivel)),onto(w,D)),want=quat.mul(quat.back(qb),qu),upper=within(l.shoulder,want,middle(l)),q2=quat.mul(quat.mul(quat.mul(qb,upper),quat.exp(a,0,0)),quat.exp(a,0,0)),bend=quat.mul(quat.back(q2),turn),palm=within(l.wrist,bend,[1,0,0,0]); out={blade,upper,elbow:a,palm,miss:far(quat.mul(quat.back(upper),want)),twist:far(quat.mul(quat.back(palm),bend)),elbowAt:add(S,quat.turn(quat.mul(qb,upper),[0,-A,0]))}; W=sub(p,quat.turn(quat.mul(q2,palm),l.mid)); }
  return out;
};
export const mix=(a,b,u,l)=>({blade:a.blade+(b.blade-a.blade)*u,upper:within(l.shoulder,mixq(a.upper,b.upper,u),b.upper),elbow:a.elbow+(b.elbow-a.elbow)*u,palm:within(l.wrist,mixq(a.palm,b.palm,u),b.palm)});
export const gap=(a,b)=>Math.max(Math.abs(a.blade-b.blade),far(quat.mul(quat.back(a.upper),b.upper)),2*Math.abs(a.elbow-b.elbow),far(quat.mul(quat.back(a.palm),b.palm))*0.6);
export const swivels=Array.from({length:24},(_,k)=>k*Math.PI/12);
