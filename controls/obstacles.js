import {add,mul,mad,mix,clamp,tan,cos,sin,forward,right} from '../body/vec.js';
import {rock,pole,tree,rope,post,palette,shade} from './props.js';
const degrees=Math.PI/180;
export const profile=keys=>s=>{
  let i=keys.findIndex(k=>k.s>=s); i=i<0?keys.length-1:clamp(i,1,keys.length-1);
  const a=keys[i-1],b=keys[i],t=clamp((s-a.s)/(b.s-a.s),0,1),e=t*t*(3-2*t),m=f=>mix(a[f]||0,b[f]||0,e);
  return {s,y:mix(a.y,b.y,t),w:m('w'),inner:m('inner'),outer:m('outer'),rough:m('rough'),up:m('up'),out:m('out'),bank:tan(m('bank')*degrees),mat:t<0.5?a.mat:b.mat};
};
const brown=[0.35,0.26,0.18];
export const stones=({at,put,kit:{soup,rnd,seeds}},s0,n,y)=>{ for (let i=0;i<n;i++){ const s=s0+i*0.66,r=0.27+rnd()*0.08; rock(soup,put(s,(i%2?0.16:-0.16)+(rnd()-0.5)*0.12,y),[r*1.1,0.42,r],seeds.next++,'stone',0.85); } };
export const boulders=({ground,kit:{soup,rnd,seeds}},s0,n)=>{
  for (let i=0;i<n;i++){ const c=ground(s0+i*0.56,(rnd()-0.5)*0.5),rise=[0,0.16,0.3][i%3]+rnd()*0.1; rock(soup,[c[0],c[1]+rise-0.12,c[2]],[0.75+rnd()*0.35,0.4,0.42+rnd()*0.1],seeds.next++); }
};
export const holds=({at,put,kit:{soup,rnd,seeds}},s0,s1,rails,level=s=>at(s).y)=>{
  for (let s=s0;s<s1;s+=0.27){
    for (const y of [0.8,1.15]){
      const w=at(s),r=0.075+rnd()*0.035,h=y+(rnd()-0.5)*0.2; rock(soup,put(s,w.w+h*cos(w.inner*degrees)+0.015,level(s)+w.w*w.bank+h,-(rnd()-0.5)*0.12),[r,r*0.75,r*1.6],seeds.next++);
    }
  }
  for (const [a0,a1,h] of rails){
    const on=(s,k)=>{ const w=at(s),y=h+0.07*sin(s*5); return put(s,w.w+y*cos(w.inner*degrees)-0.045-k,level(s)+w.w*w.bank+y); };
    let a=on(a0-0.15,-0.12); for (let s=a0;s<=a1+0.01;s+=0.2){ const b=on(s,s>a1-0.1?-0.12:0); pole(soup,a,b,0.034,0.032,'bark',[0.36,0.25,0.16]); a=b; }
  }
};
export const wall=({put,kit:{soup,rnd,seeds}},s0,y0,high=2.45)=>{
  for (let y=0.3;y<high;y+=0.33){
    for (let x=-1.35;x<1.4;x+=0.4){ const r=0.075+rnd()*0.045,jx=x+(rnd()-0.5)*0.2,jy=y+(rnd()-0.5)*0.12; rock(soup,put(s0+0.1*jy,jx,y0+jy,-0.02),[r*1.5,r*0.8,r*1.15],seeds.next++,'stone',1.08); }
  }
};
const tuft=({ground,kit:{soup,seeds}},s,x,r)=>{ const c=ground(s,x),h=0.2+r*1.5; soup.strands.add('grass',[0,1,2,3].map(i=>[c[0],c[1]-0.02+h*i/3,c[2]]),{r:0.03,taper:0.4,mass:0.05,stiff:60,mat:'tuft',data:{wide:r,high:h,seed:seeds.next++}}); };
const sapling=({ground,kit:{soup,rnd}},s,x)=>tree(soup,ground(s,x),5+rnd()*2.5,rnd,{slim:0.35,low:0.55});
const root=({ground,kit:{soup,rnd}},s,x,l)=>{ let a=ground(s,x); for (let k=0;k<4;k++){ const b=ground(s+(k+1)*l/4,x+(rnd()-0.5)*0.3); pole(soup,mad(a,[0,1,0],k%2?0.05:-0.02),mad(b,[0,1,0],k%2?-0.02:0.05),0.045,0.04,'bark',[0.33,0.23,0.15]); a=b; } };
export const scramble=(f,s0,s1,w)=>{
  const {ground,kit:{soup,rnd,seeds}}=f;
  for (let s=s0,side=1;s<s1;s+=0.21,side=-side){
    for (const [x,wide,r] of [[0.19*side,0.12,[0.19,0.07,0.17]],[-0.68*side,0.4,[0.13,0.08,0.1]]]){ const c=ground(s+rnd()*0.04,x+(rnd()-0.5)*wide),k=0.9+rnd()*0.25; rock(soup,[c[0],c[1]+0.01,c[2]],r.map(q=>q*k),seeds.next++,'stone',1.1); }
    tuft(f,s+rnd()*0.1,-w*(0.45+0.5*rnd()),0.09+rnd()*0.05); if (rnd()<0.6){ tuft(f,s,-w*(0.45+0.5*rnd()),0.08+rnd()*0.05); }
  }
  for (let s=s0;s<s1-0.9;s+=0.42){ root(f,s,w*(0.5+0.4*rnd()),0.9); if (rnd()<0.5){ sapling(f,s+0.2,w*(0.45+0.5*rnd())); } }
};
export const traverse=(f,s0,s1)=>{ const {rnd}=f.kit; for (let s=s0;s<s1;s+=0.55){ tuft(f,s,0.35+rnd()*0.5,0.1+rnd()*0.05); tuft(f,s+0.25,-0.5+rnd()*0.7,0.08+rnd()*0.05); if (Math.round(s/0.55)%2){ sapling(f,s,0.55+rnd()*0.2); } } };
export const bridge=({ground,put,kit:{soup}},s0,s1,y)=>{
  const span=(x,h,r1,r2,a,b)=>pole(soup,put(a,x,h),put(b,x,h+0.08),r1,r2,'bark',brown,10); span(-0.1,y,0.21,0.17,s0,s1); span(0.42,y+0.89,0.075,0.05,s0+0.3,s1-0.2);
  for (const s of [s0+0.3,s1-0.2]){ const c=ground(s,0.42); pole(soup,mad(c,[0,1,0],-0.3),[c[0],y+0.98,c[2]],0.06,0.05,'bark',brown); }
};
export const meadow=(f,s0,s1,w)=>{ const {rnd}=f.kit; for (let s=s0;s<s1;s+=0.3){ for (let k=0;k<2;k++){ tuft(f,s+rnd()*0.2,(rnd()*2-1)*w,0.08+rnd()*0.06); } } };
export const rubble=({ground,kit:{soup,rnd,seeds}},s0,s1,w)=>{ for (let s=s0;s<s1;s+=0.13){ const r=0.07+rnd()*rnd()*0.26,c=ground(s,(rnd()*2-1)*w); rock(soup,[c[0],c[1]-r*0.03,c[2]],[r*(1+rnd()*0.5),r*0.7,r],seeds.next++); } };
export const trunk=({ground,kit:{soup}},s,x,r,h=7)=>{ const c=ground(s,x); pole(soup,mad(c,[0,1,0],-0.5),mad(c,[0,1,0],h),r,r*0.85,'bark',brown,11); };
export const slung=({put,y,kit:{soup}},s,x,from)=>{ const top=y(s),a=put(s,x,top+0.75); post(soup,put(s,x,top-0.3),put(s,x,top+0.85),0.06); rope(soup,a,put(from,x,y(from)+0.2)); };
export const rail=({put,y,kit:{soup}},s0,s1,x,h=0.95)=>{ for (const s of [s0,s1]){ const g=y(s); post(soup,put(s,x,g-0.3),put(s,x,g+h+0.1),0.05); } rope(soup,put(s0,x,y(s0)+h),put(s1,x,y(s1)+h),1.012,[true,true]); };
export const gibbet=({put,y,kit:{soup}},s0,s1,s,h=4.2)=>{ const g=y(s0); for (const k of [s0,s1]){ post(soup,put(k,1.15,g-0.3),put(k,1.15,g+h),0.08); } post(soup,put(s0-0.15,1.15,g+h),put(s1+0.15,1.15,g+h),0.07); post(soup,put(s,1.3,g+h),put(s,-0.25,g+h+0.05),0.06); rope(soup,put(s,-0.1,g+h-0.03),put(s,-0.1,g+0.35)); };
const plate=(soup,o,x,y,n,a,b,mat)=>{
  const deep=0.5,at=(i,j,k)=>mad(mad(mad(o,x,i),y,j),n,-k),quad=(p,q,r,t,c)=>{ soup.tri(p,q,r,mat,c); soup.tri(p,r,t,mat,c); },cell=0.25,tone=k=>shade(palette[mat],k),side=tone(0.7);
  for (let i=0;i<a/cell;i++){ for (let j=0;j<b/cell;j++){ const u=i*cell-a/2,v=j*cell,big=(Math.floor(i/4)+Math.floor(j/4))%2; quad(at(u,v,0),at(u+cell,v,0),at(u+cell,v+cell,0),at(u,v+cell,0),tone((big?1.06:0.94)*((i+j)%2?1.03:0.97))); } }
  const c=[[-a/2,0],[a/2,0],[a/2,b],[-a/2,b]]; c.forEach(([u,v],i)=>{ const [p,q]=c[(i+1)%4]; quad(at(p,q,0),at(u,v,0),at(u,v,deep),at(p,q,deep),side); }); quad(at(...c[3],deep),at(...c[2],deep),at(...c[1],deep),at(...c[0],deep),side);
};
export const arch=(soup,o,yaw,first=0)=>{
  const d=forward(yaw),x=right(yaw),up=[0,1,0],size=3,walls=[]; plate(soup,mad(mad(o,d,-5),up,0),x,d,up,6,5,'dirt'); let p=o;
  for (let k=first;k<37;k++){ const a=(90-5*k)*degrees,y=add(mul(d,cos(a)),mul(up,sin(a))),n=add(mul(up,cos(a)),mul(d,-sin(a))); plate(soup,p,x,y,n,size,size,'stone'); walls.push({p,x,y,n,angle:90-5*k}); p=mad(mad(p,y,size),x,-1); }
  plate(soup,mad(p,x,1),x,d,up,6,5,'dirt'); return {walls,size,yaw,start:mad(o,d,-1)};
};
