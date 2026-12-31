import {add,mul,mad,dot,cross,len,norm,clamp,onPlane,facing} from '../body/vec.js';
import {links,caps,quat} from '../body/tree.js';
export const rules={arm:0.87,leg:0.52,bend:0.78,rest:0.4,open:1.5,wait:0.4,test:1,gain:0.05,calm:3,lying:0.7,pin:20,over:1.7};
const arm=(l,x,z,e)=>({blade:0,upper:quat.exp(x,0,l.s*z),elbow:e/2,palm:[1,0,0,0]}),leg=(l,x,z,k)=>({hip:quat.exp(x,0,l.s*z),knee:k/2,ankle:0,foot:0});
export const star=l=>l.arm?arm(l,0,1.4,0.1):leg(l,0,0.35,0.1);
const main=l=>l.arm?norm(links[l.root+1].at):[0,-1,0];
const off=(p,l)=>{ const s=star(l),a=main(l); return Math.acos(clamp(dot(quat.turn(s.upper??s.hip,a),quat.turn(p.tree.rel[l.root],a)),-1,1)); },bend=(p,l)=>l.arm?p.tree.angle[l.root+1]+p.tree.angle[l.root+2]:2*p.knee(l);
export const far=(p,l)=>Math.max(off(p,l)/(l.arm?rules.arm:rules.leg),bend(p,l)/rules.bend);
const sheath=(p,l)=>{ if (!l.arm){ return leg(l,1.3,0.6,2.6); } const q=p.tree.rel[l.root],u=quat.turn(q,[0,-1,0]),b=bend(p,l),f=quat.turn(q,[0,-Math.cos(b),-Math.sin(b)]),n=norm(mad(u,f,-0.5)),z=mul(onPlane(f,n),-1); if (len(z)<0.05){ return star(l); } const y=mul(n,-1),x=norm(z); return {blade:0,upper:facing(cross(y,x),y,x),elbow:clamp(Math.acos(clamp(dot(n,f),-1,1))/2,0.05,1.25),palm:[1,0,0,0]}; };
const out=(p,l)=>l.arm&&off(p,l)>rules.over?arm(l,1.6,0.3,0.9):star(l);
const all=(p,f)=>p.limbs.map(l=>f(l)),wave=(t,k)=>Math.sin(t*k);
const ways=[
  {long:0.6,force:0.25,go:p=>({limbs:all(p,q=>out(p,q)),spine:[0,0,0]})},
  {long:1.4,force:0.35,go:(p,k,l)=>({limbs:all(p,q=>q!==l||k.t>0.7||off(p,l)>rules.over?out(p,q):sheath(p,l)),spine:[0.4*wave(k.t,6),0,0.6*k.side]})},
  {long:2,force:0.75,go:(p,k,l)=>({limbs:all(p,q=>q===l?k.t<1.1?null:out(p,l):q.s!==k.side?q.arm?arm(q,0,2.6,0.1):leg(q,0,0,0.1):q.arm?arm(q,0.6,0.2,0.4):k.t<0.55?leg(q,k.up?1:1.6,k.up?0.1:0.4,k.up?2.2:1.8):k.up?leg(q,0.3,-0.2,1.3):leg(q,0.9,0,0.8)),spine:[0.2,-0.9*k.side,0]})},
  {long:1.1,force:0.7,go:(p,k)=>({limbs:all(p,q=>q.arm?arm(q,0.9,0.2,2.3):leg(q,1.9,0.2,2.5)),spine:[-0.9,k.t>0.5?0.6*k.side:0,0]})},
];
export const pins=p=>{ const w=p.limbs.map(()=>0); for (const c of p.list){ if (c.kind){ const a=p.own[caps[c.cap].link],b=p.own[caps[c.other].link],F=p.sys.push[c.row]/p.H; if (a!==b){ for (const i of [a,b]){ if (i>=0){ w[i]+=F; } } } } } return w; };
export const tie=p=>{ const k={n:-1,t:0,worst:0,side:1,up:true,done:0,best:0,late:0,pins:[0,0,0,0],loose:0}; next(p,k); return k; };
const next=(p,k)=>{ const x=p.limbs.map(l=>far(p,l)); k.n++; k.t=k.late=k.loose=0; k.best=9; k.worst=x.indexOf(Math.max(...x)); const l=p.limbs[k.worst]; k.side=l.s*(k.n%(2*ways.length)<ways.length?1:-1); k.up=p.tree.dir(0,[0,0,-1])[1]>0; };
export const untie=(p,k,H)=>{
  const w=ways[k.n%ways.length],calm=p.tree.kinetic()<rules.calm&&Math.abs(p.tree.dir(0,[0,1,0])[1])<rules.lying,fine=p.limbs.every(l=>far(p,l)<1); k.t+=H; const free=fine||k.n>0&&k.t>w.long&&p.limbs.every(l=>far(p,l)<1||k.pins[l.i]<rules.pin); k.done=free&&calm?k.done+H:0; if (k.loose&&!k.done){ next(p,k); } k.loose=k.done>rules.rest?k.loose+H:0; if (k.loose>rules.test||k.n>=3*ways.length){ return null; }
  const x=Math.max(...p.limbs.map(l=>far(p,l))); if (k.t<w.long||x<k.best-rules.gain){ k.best=x; k.late=0; } else { k.late+=H; } if (!k.done&&(k.late>rules.wait&&!fine||k.t>w.long+rules.open)){ next(p,k); }
  if (k.loose){ return {limbs:p.limbs.map(()=>null),spine:[0,0,0],force:0}; } const v=ways[k.n%ways.length],go=k.t<v.long&&!fine?v.go(p,k,p.limbs[k.worst]):ways[0].go(p); return {...go,force:Math.min(1,v.force*(1+0.5*Math.floor(k.n/ways.length)))};
};
