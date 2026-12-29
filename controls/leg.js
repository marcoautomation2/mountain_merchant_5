import {add,mad,sub,mul,dot,cross,len,norm,dist,clamp,onPlane,facing,sin,cos,atan2,asin} from '../body/vec.js';
import {links,quat} from '../body/tree.js';
import {Body,ties} from '../body/body.js';
import {sole} from '../body/nail.js';
const fits=Body.prototype.fits,far=q=>len(quat.log(q)),mixq=(a,b,u)=>quat.mul(a,quat.exp(...mul(quat.log(quat.mul(quat.back(a),b)),u)));
const upper=links.findIndex(l=>l.name==='left thigh'),[A,B,C]=[1,2,3].map(k=>-links[upper+k].at[1]),foot=links[upper+4].at,within2=(x,[a,b])=>clamp(x,a,b);
export {sole};
export const bent=1.34,straight=0.03;
const ankle=a=>[0,-A-B*cos(a)-C*cos(2*a),B*sin(a)+C*sin(2*a)];
export const long=a=>len(ankle(a)),lean=a=>{ const w=ankle(a); return atan2(w[2],-w[1]); };
export const fold=d=>{ let lo=straight,hi=bent; for (let k=0;k<20;k++){ const m=(lo+hi)/2; if (long(m)>d){ lo=m; } else { hi=m; } } return (lo+hi)/2; };
const onto=(a,b)=>{ const n=cross(a,b),s=len(n); return s<1e-6?[1,0,0,0]:quat.exp(...mul(n,atan2(s,dot(a,b))/s)); };
const rest=l=>quat.exp(0.6,0,l.s*0.15);
const within=(l,q)=>{ if (fits(l.shoulder,q)){ return q; } let lo=0,hi=1; for (let k=0;k<9;k++){ const m=(lo+hi)/2; if (fits(l.shoulder,mixq(rest(l),q,m))){ lo=m; } else { hi=m; } } return mixq(rest(l),q,lo); };
const over=(l,hip,q1,q2)=>{ const H=links[l.root].at,K=add(H,quat.turn(hip,[0,-A,0])),S=add(K,quat.turn(q1,[0,-B,0])),at={thigh:v=>add(H,quat.turn(hip,v)),shin:v=>add(S,quat.turn(q2,v))}; return ties.filter(t=>t.top===0&&(t.low===l.root||t.low===l.root+2)).reduce((s,t)=>{ const b=t.bars[0]; return Math.max(s,dist(b.a,(t.low===l.root?at.thigh:at.shin)(b.b))-b.most); },0); };
export const solve=(l,{p,n,fwd},swivel)=>{
  const H=links[l.root].at,back=mul(norm(onPlane(fwd,n)),-1),flat=facing(cross(n,back),n,back); let W=sub(p,quat.turn(flat,add(foot,sole))),out=null;
  for (let k=0;k<4;k++){
    const d=sub(W,H),a=fold(len(d)),D=norm(d),w=norm(ankle(a)),hip=within(l,quat.mul(quat.exp(...mul(D,swivel)),onto(w,D))),q1=quat.mul(hip,quat.exp(-a,0,0)),q2=quat.mul(q1,quat.exp(-a,0,0)),u=quat.turn(quat.back(q2),n),roll=within2(l.s*asin(clamp(u[0],-1,1)),links[l.end].range),pitch=within2(atan2(u[2],u[1]),links[l.end-1].range);
    const qa=quat.mul(q2,quat.exp(pitch,0,0)),qf=quat.mul(qa,quat.exp(0,0,-l.s*roll)),off=add(quat.turn(qa,foot),quat.turn(qf,sole)),at=add(add(H,quat.turn(hip,ankle(a))),off),y=quat.turn(qf,[0,1,0]),z=norm(onPlane(quat.turn(qf,[0,0,1]),n));
    out={hip,knee:a,ankle:pitch,foot:roll,miss:dist(at,p)+Math.max(0,over(l,hip,q1,q2)-0.004)*4,twist:Math.sqrt(Math.max(0,2-2*dot(y,n)))+Math.sqrt(Math.max(0,2-2*dot(z,back)))*0.4,kneeAt:add(H,quat.turn(hip,[0,-A,0]))}; W=sub(p,off);
  } return out;
};
export const mix=(a,b,u,l)=>({hip:within(l,mixq(a.hip,b.hip,u)),knee:a.knee+(b.knee-a.knee)*u,ankle:a.ankle+(b.ankle-a.ankle)*u,foot:a.foot+(b.foot-a.foot)*u});
export const gap=(a,b)=>Math.max(far(quat.mul(quat.back(a.hip),b.hip)),2*Math.abs(a.knee-b.knee),0.6*Math.abs(a.ankle-b.ankle),0.6*Math.abs(a.foot-b.foot));
export const free=(l,a,b)=>[1,2,3,4,5,6,7,8,9].every(k=>fits(l.shoulder,mixq(a.hip,b.hip,k/10),2e-3));
export const least=long(bent),most=long(straight);
export const held=(l,s)=>{ const q1=quat.mul(s.hip,quat.exp(-s.knee,0,0)); return over(l,s.hip,q1,quat.mul(q1,quat.exp(-s.knee,0,0)))<0.004; };
