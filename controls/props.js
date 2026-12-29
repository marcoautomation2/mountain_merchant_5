import {add,sub,mul,mad,cross,dot,norm,clamp,noise,cos,sin,hypot} from '../body/vec.js';
export const palette={grass:[0.33,0.40,0.19],dirt:[0.43,0.33,0.23],scree:[0.47,0.44,0.40],stone:[0.50,0.48,0.45],wet:[0.24,0.25,0.25],cliff:[0.52,0.49,0.45]};
export const shade=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const gem=(()=>{
  const g=(1+Math.sqrt(5))/2,v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(norm);
  return [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(t=>t.map(i=>v[i]));
})();
export const ico=(()=>{
  const split=([a,b,c])=>{ const ab=norm(add(a,b)),bc=norm(add(b,c)),ca=norm(add(c,a)); return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]]; };
  return gem.flatMap(split);
})();
export const rock=(soup,c,r,seed,mat='stone',tone=1)=>{
  const turn=seed*2.4,cs=cos(turn),sn=sin(turn);
  const move=d=>{
    const k=1+0.2*noise(d[0]*1.7+seed*7,d[1]*1.7,d[2]*1.7),x=d[0]*k*r[0],y=clamp(d[1]*k,-1,0.62+0.05*d[0])*r[1],z=d[2]*k*r[2];
    return [c[0]+x*cs+z*sn,c[1]+y,c[2]-x*sn+z*cs];
  };
  const base=shade(palette[{wet:'scree',tuft:'grass'}[mat]||'stone'],tone*(0.92+0.2*(seed*0.618%1)));
  for (const [a,b,d] of ico){ soup.tri(move(a),move(b),move(d),mat,shade(base,1+0.08*noise(a[0]*9+seed,a[1]*9,a[2]*9))); }
};
export const box=(soup,c,size,yaw,color,mat='wood',solid=true,taper=1)=>{
  const cs=cos(yaw),sn=sin(yaw),v=(x,y,z)=>{
    const k=y>0?taper:1,a=x*size[0]/2*k,b=z*size[2]/2*k; return [c[0]+a*cs+b*sn,c[1]+y*size[1]/2,c[2]-a*sn+b*cs];
  };
  const quad=(a,b,d,e,k)=>{ soup.tri(a,b,d,mat,shade(color,k),solid); soup.tri(a,d,e,mat,shade(color,k),solid); };
  quad(v(-1,1,1),v(1,1,1),v(1,1,-1),v(-1,1,-1),1.06); quad(v(-1,-1,-1),v(1,-1,-1),v(1,-1,1),v(-1,-1,1),0.8);
  quad(v(-1,-1,1),v(1,-1,1),v(1,1,1),v(-1,1,1),1); quad(v(1,-1,-1),v(-1,-1,-1),v(-1,1,-1),v(1,1,-1),1);
  quad(v(1,-1,1),v(1,-1,-1),v(1,1,-1),v(1,1,1),0.94); quad(v(-1,-1,-1),v(-1,-1,1),v(-1,1,1),v(-1,1,-1),0.94);
};
export const pole=(soup,a,b,r1,r2,mat,color,n=7,ends=true)=>{
  soup.poles.push([a,b,r1,r2]);
  const y=norm(sub(b,a)),x=norm(cross(y,Math.abs(y[1])<0.9?[0,1,0]:[1,0,0])),z=cross(x,y),ring=(c,r)=>Array.from({length:n},(_,i)=>{ const t=i/n*6.283; return mad(mad(c,x,cos(t)*r),z,sin(t)*r); });
  const p=ring(a,r1),q=ring(b,r2),face=(u,v,w,out,k)=>{ const good=dot(cross(sub(v,u),sub(w,u)),out)>0; soup.tri(u,good?v:w,good?w:v,mat,shade(color,k)); };
  for (let i=0;i<n;i++){ const j=(i+1)%n,out=sub(p[i],a),k=0.9+0.2*(i%2); face(p[i],p[j],q[j],out,k); face(p[i],q[j],q[i],out,k); if (!ends){ continue; } face(a,p[i],p[j],mul(y,-1),0.8); face(b,q[i],q[j],y,1.2); }
};
export const house=(soup,c,w,h,d,yaw,rnd)=>{
  const cs=cos(yaw),sn=sin(yaw),g=(x,y,z)=>[c[0]+x*cs+z*sn,c[1]+y,c[2]-x*sn+z*cs];
  const plaster=shade([0.74,0.67,0.54],0.88+rnd()*0.2),timber=[0.24,0.16,0.10],stone=[0.47,0.45,0.41];
  box(soup,g(0,0.2,0),[w+0.2,1.6,d+0.2],yaw,stone,'wall');
  box(soup,g(0,0.6+h/2,0),[w,h,d],yaw,plaster,'wall');
  const top=0.6+h,ridge=top+d*0.42,o=0.45,tile=shade([0.40,0.20,0.13],0.85+rnd()*0.3);
  const tri=(a,b,e,k,m)=>soup.tri(a,b,e,'wood',shade(k,m));
  const e1=g(-w/2-o,top-0.18,d/2+o),e2=g(w/2+o,top-0.18,d/2+o),e3=g(w/2+o,top-0.18,-d/2-o),e4=g(-w/2-o,top-0.18,-d/2-o),r1=g(-w/2-o,ridge,0),r2=g(w/2+o,ridge,0);
  tri(e1,e2,r2,tile,1); tri(e1,r2,r1,tile,1); tri(e3,e4,r1,tile,0.8); tri(e3,r1,r2,tile,0.8);
  tri(e2,e1,e4,timber,0.8); tri(e2,e4,e3,timber,0.8); tri(e2,e3,r2,plaster,0.9); tri(e4,e1,r1,plaster,0.9);
  for (const x of [-1,-0.33,0.33,1]){ box(soup,g(x*(w/2-0.08),0.6+h/2,d/2+0.02),[0.16,h,0.08],yaw,timber,'wood',false); }
  for (const y of [1.05,0.6+h*0.62,top-0.2]){ box(soup,g(0,y,d/2+0.02),[w,0.14,0.07],yaw,timber,'wood',false); }
  box(soup,g(0,1.35,d/2+0.09),[0.95,1.9,0.1],yaw,[0.30,0.17,0.09],'wood',false);
  for (const x of [-w*0.33,w*0.33]){ box(soup,g(x,2.1,d/2+0.04),[0.7,0.75,0.08],yaw,[0.10,0.11,0.13],'wood',false); box(soup,g(x,1.68,d/2+0.12),[0.9,0.08,0.2],yaw,timber,'wood',false); }
};
export const stall=(soup,c,yaw,cloth)=>{
  const cs=cos(yaw),sn=sin(yaw),g=(x,y,z)=>[c[0]+x*cs+z*sn,c[1]+y,c[2]-x*sn+z*cs],wood=[0.42,0.28,0.17];
  box(soup,g(0,0.82,0),[2.4,0.08,0.9],yaw,wood);
  for (const [x,z] of [[-1.1,-0.35],[1.1,-0.35],[-1.1,0.35],[1.1,0.35]]){ box(soup,g(x,0.4,z),[0.09,0.8,0.09],yaw,wood); }
  for (const x of [-1.15,1.15]){ box(soup,g(x,1.25,-0.42),[0.08,2.5,0.08],yaw,wood); box(soup,g(x,1.1,0.55),[0.07,2.2,0.07],yaw,wood); }
  for (let i=0;i<8;i++){
    const a=-1.3+i*0.325,b=a+0.325,k=i%2?cloth:[0.80,0.74,0.62];
    for (const [p,q,r] of [[g(a,2.5,-0.6),g(a,2.15,0.8),g(b,2.15,0.8)],[g(a,2.5,-0.6),g(b,2.15,0.8),g(b,2.5,-0.6)]]){ soup.tri(p,q,r,'wood',k,false); soup.tri(p,r,q,'wood',shade(k,0.7),false); }
  }
  const tones=[[0.86,0.72,0.35],[0.80,0.80,0.78],[0.36,0.44,0.62],[0.35,0.34,0.36]];
  for (let i=0;i<10;i++){ box(soup,g(-1+i*0.22,0.95,(i%3-1)*0.24),[0.18,0.18,0.18],yaw+i,tones[i%4],'wood',false,0.8); }
  box(soup,g(-1.7,0.28,0.1),[0.6,0.56,0.6],yaw+0.2,wood); box(soup,g(1.75,0.22,-0.1),[0.5,0.44,0.7],yaw-0.3,wood);
};
export const tree=(soup,c,h,rnd,{slim=1,toward=rnd()*6.283,low=1.15}={})=>{
  const pine=rnd()<0.55,bx=(rnd()-0.5)*0.7,bz=(rnd()-0.5)*0.7,at=t=>[c[0]+bx*t*t,c[1]+h*t,c[2]+bz*t*t],R=(0.09+h*0.011)*slim,thick=t=>R*(1-0.8*t);
  const bark=shade(pine?[0.37,0.25,0.17]:[0.36,0.32,0.26],0.85+rnd()*0.3),bare=Math.max(low+1.7,h*0.34),cuts=[-0.4/h,0.12,0.4,0.96];
  for (let k=0;k<3;k++){ pole(soup,at(cuts[k]),at(cuts[k+1]),thick(cuts[k])*(k?1:1.25),thick(cuts[k+1]),'bark',shade(bark,1-0.08*k),7,false); }
  const green=shade(pine?[0.12,0.22,0.13]:[0.23,0.33,0.12],0.8+rnd()*0.5);
  const leaves=(q,r,flat,k,shape=ico)=>{ const m=rnd()*9,move=d=>{ const s=r*(1+0.22*noise(d[0]*1.9+m,d[1]*1.9,d[2]*1.9)); return [q[0]+d[0]*s,q[1]+d[1]*s*flat,q[2]+d[2]*s]; }; for (const [a,b,d] of shape){ soup.tri(move(a),move(b),move(d),'wood',shade(green,k*(0.8+0.22*a[1]+0.1*noise(a[0]*7+m,a[1]*7,a[2]*7))),false); } };
  for (let y=low,k=0;y<bare+0.5;y+=0.36+rnd()*0.12,k++){
    const a=k<2?toward+(k?0.45:-0.3):toward+k*2.4,l=(0.7+0.13*k)*(0.6+0.4*slim)*(0.9+rnd()*0.3),o=[cos(a),0,-sin(a)],s=mad(at(y/h),o,thick(y/h)*0.93),n=Math.max(4,Math.round(l/0.2)),pts=Array.from({length:n+1},(_,i)=>mad(mad(s,o,l*i/n),[0,1,0],l*0.38*(i/n)**1.6));
    soup.strands.add('branch',pts,{r:0.03,taper:0.62,mass:0.35,stiff:9000,mat:'bark',color:bark,data:{green,leaf:y>low+0.6?0.2+0.08*slim:0.13,seed:rnd()}});
  }
  const wide=(0.75+h*0.13)*(0.35+0.65*slim);
  if (!pine){ for (let k=0;k<4;k++){ const t=(bare+(h-bare)*(0.32+0.21*k))/h,a=k*2.4+toward,o=k<3?wide*0.5:0,q=at(t); leaves([q[0]+cos(a)*o,q[1],q[2]-sin(a)*o],wide*(k<3?0.95:0.85),0.72,0.9+0.07*k); } return; }
  for (let k=0;k<5;k++){
    const y=bare+(h-bare)*k*0.19,r=wide*(1.05-k*0.18),q=at(y/h),t=at(Math.min(1.02,(y+(h-bare)*0.34)/h)),u=mad(q,[0,1,0],0.25),ring=Array.from({length:9},(_,i)=>{ const a=i/9*6.283+k,s=r*(i%2?1:0.8); return [q[0]+cos(a)*s,q[1]-(i%2?0.22:0),q[2]-sin(a)*s]; });
    ring.forEach((p,i)=>{ const n=ring[(i+1)%9],s=0.8+0.1*k+(i%2)*0.12; soup.tri(p,n,t,'wood',shade(green,s),false); soup.tri(n,p,u,'wood',shade(green,0.5),false); });
  }
};
export const post=(soup,a,b,r,color=[0.36,0.26,0.17])=>pole(soup,a,b,r,r*0.9,'bark',color,9);
export const rope=(soup,a,b,slack=1,ends=[true,false])=>{ const l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*slack,n=Math.max(3,Math.round(l/0.16)),sag=ends[1]?Math.sqrt(Math.max(0,3/8*(slack-1)))*l/slack:0; soup.strands.add('rope',Array.from({length:n+1},(_,i)=>{ const t=i/n; return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t]; }),{r:0.016,mass:0.12,ends,mat:'rope',color:[0.62,0.50,0.32]}); };
export const bench=(soup,c,yaw)=>{
  const at=(k,y)=>[c[0]+cos(yaw)*k,c[1]+y,c[2]-sin(yaw)*k],wood=[0.40,0.27,0.17];
  box(soup,at(0,0.44),[1.5,0.06,0.4],yaw,wood); for (const k of [-0.6,0.6]){ box(soup,at(k,0.2),[0.1,0.44,0.34],yaw,mul(wood,0.8)); }
};
export const log=(soup,c,yaw)=>{
  const f=[cos(yaw),0,-sin(yaw)],at=(k,y)=>[c[0]+f[0]*k,c[1]+y,c[2]+f[2]*k];
  pole(soup,at(-0.75,0.19),at(0.75,0.19),0.215,0.2,'bark',[0.34,0.25,0.17],12); box(soup,at(0,0.39),[1.46,0.06,0.33],yaw,[0.66,0.50,0.31]);
};
