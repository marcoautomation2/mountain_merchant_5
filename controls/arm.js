import {add,mad,sub,mul,cross,len,norm,dist,clamp,facing,sin,cos} from '../body/vec.js';
import {links,quat} from '../body/tree.js';
import {Body} from '../body/body.js';
const fits=Body.prototype.fits,far=q=>len(quat.log(q)),mixq=(a,b,u)=>quat.mul(a,quat.exp(...mul(quat.log(quat.mul(quat.back(a),b)),u)));
const lower=links.findIndex(l=>l.name==='left upper arm'),[A,B,C]=[1,2,3].map(k=>-links[lower+k].at[1]);
const wrist=a=>[0,-A-B*cos(a)-C*cos(2*a),-B*sin(a)-C*sin(2*a)];
export const long=a=>len(wrist(a));
export const bent=1.26,straight=0.045;
export const fold=d=>{ let lo=0.02,hi=1.3; for (let k=0;k<20;k++){ const m=(lo+hi)/2; if (len(wrist(m))>d){ lo=m; } else { hi=m; } } return (lo+hi)/2; };
const onto=(a,b)=>{ const n=cross(a,b),s=len(n); return s<1e-6?[1,0,0,0]:quat.exp(...mul(n,Math.atan2(s,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/s)); };
const within=(j,q,middle)=>{ if (fits(j,q)){ return q; } let lo=0,hi=1; for (let k=0;k<9;k++){ const m=(lo+hi)/2; if (fits(j,mixq(middle,q,m))){ lo=m; } else { hi=m; } } return mixq(middle,q,lo); };
export const middle=l=>quat.exp(0.4,0,l.s*0.4);
export const free=(l,a,b)=>[1,2,3,4,5,6,7,8,9].every(k=>fits(l.shoulder,mixq(a.upper,b.upper,k/10),2e-3));
export const least=long(bent),most=long(straight);
export const solve=(l,{p,turn},swivel,blade)=>{
  const b=links[l.root-1],qb=quat.exp(...mul(b.hinge,blade)),S=add(b.at,quat.turn(qb,links[l.root].at)); let W=turn?sub(p,quat.turn(turn,l.mid)):p,out=null;
  for (let k=0;k<3;k++){ const d=sub(W,S),a=fold(len(d)),D=norm(d),w=norm(wrist(a)),qu=quat.mul(quat.exp(...mul(D,swivel)),onto(w,D)),want=quat.mul(quat.back(qb),qu),upper=within(l.shoulder,want,middle(l)),q2=quat.mul(quat.mul(quat.mul(qb,upper),quat.exp(a,0,0)),quat.exp(a,0,0)),bend=turn?quat.mul(quat.back(q2),turn):[1,0,0,0],palm=within(l.wrist,bend,[1,0,0,0]); out={blade,upper,elbow:a,palm,miss:far(quat.mul(quat.back(upper),want)),twist:far(quat.mul(quat.back(palm),bend)),elbows:[[0,-A,0],[0,-A-B*cos(a),-B*sin(a)]].map(q=>add(S,quat.turn(quat.mul(qb,upper),q)))}; W=sub(p,quat.turn(quat.mul(q2,palm),l.mid)); }
  return out;
};
export const mix=(a,b,u,l)=>({blade:a.blade+(b.blade-a.blade)*u,upper:within(l.shoulder,mixq(a.upper,b.upper,u),b.upper),elbow:a.elbow+(b.elbow-a.elbow)*u,palm:within(l.wrist,mixq(a.palm,b.palm,u),b.palm)});
export const gap=(a,b)=>Math.max(Math.abs(a.blade-b.blade),far(quat.mul(quat.back(a.upper),b.upper)),2*Math.abs(a.elbow-b.elbow),far(quat.mul(quat.back(a.palm),b.palm))*0.6);
export const swivels=Array.from({length:24},(_,k)=>k*Math.PI/12);
