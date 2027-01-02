import {add,mad,mul,norm,dist,random,noise,forward,right,hypot,cos,sin} from '../body/vec.js';
import {Soup} from '../body/soup.js';
import {Strands} from './strands.js';
import {palette,shade,bench,log,tree,pole} from './props.js';
import {profile,stones,boulders,holds,wall,scramble,traverse,bridge,meadow,rubble,trunk,slung,rail,gibbet,arch} from './obstacles.js';
const degrees=Math.PI/180,high=60,rim=12,flatPart=(s,y,w=1.5,mat='dirt')=>({s,y,w,rough:0.03,mat});
const slope=(rise,run,w,mat,rough)=>[[flatPart(0,0),flatPart(1.6,0,w),{s:1.7,y:0.05,w,rough,mat},{s:1.7+run,y:rise,w,rough,mat},flatPart(1.8+run,rise,w),flatPart(5+run,rise,1.6)]];
const cliff=(...tops)=>{ const keys=[flatPart(0,0),flatPart(2.5,0,1.6),flatPart(2.51,0.02,1.6,'stone')]; let y=0; for (const [i,h] of tops.entries()){ const s=2.76+i*1.25; y+=h; keys.push(flatPart(s,y,1.6,'stone'),flatPart(s+(i<tops.length-1?0.99:0.8),y+0.02,1.6,'stone')); if (i<tops.length-1){ keys.push(flatPart(s+1,y+0.03,1.6,'stone')); } } keys.push(flatPart(keys.at(-1).s+0.4,y+0.05),flatPart(keys.at(-1).s+3.4,y+0.05,1.6)); return [keys]; };
const ledge=(s,w,bank=0)=>({s,y:0,w,rough:0.015,mat:'wet',bank,inner:97,up:2.4}),dry=(s,out=2)=>({s,y:0,w:0.3,rough:0,mat:'dirt',bank:0,inner:90,up:2.4,out}),glide=s=>({s,y:0,w:0.3,rough:0,mat:'wet',bank:38,inner:90,up:2.4}),bankOf=(s,w,bank,a)=>({s,y:0,w,rough:0.06,mat:'grass',bank,inner:a,outer:a,up:2,out:1.6});
const beam=({put,y,kit:{soup}},s0,s1)=>{ for (const x of [-0.09,0.09]){ pole(soup,put(s0,x,y(s0)+0.03),put(s1,x,y(s1)+0.03),0.1,0.09,'bark',[0.4,0.3,0.2],9); } };
const courses=[
  {name:'Tall trunks',parts:[[flatPart(0,0),flatPart(4,0,1.4),flatPart(5,0,0.62),flatPart(6,0,0.62),flatPart(7.4,0,1.1),flatPart(8.4,0,0.5),flatPart(9.4,0,0.5),flatPart(11,0,1.5),flatPart(14.5,0,1.6)]],build:f=>{ for (const [s,r] of [[2.8,0.2],[5.5,0.17],[8.9,0.15]]){ trunk(f,s,0,r); } }},
  {name:'Stepping stones',parts:[[flatPart(0,0),flatPart(2.4,0,1.5)],[flatPart(8.4,0),flatPart(11.6,0,1.6)]],build:f=>stones(f,2.75,9,f.y(0)-0.1)},
  {name:'Boulders',parts:[[flatPart(0,0),{s:2,y:0,w:1.2,rough:0.08,mat:'scree'},{s:11,y:0,w:1.2,rough:0.08,mat:'scree'},flatPart(11.6,0),flatPart(14.6,0,1.6)]],build:f=>boulders(f,2.2,16)},
  {name:'Narrow ledge',parts:[[flatPart(0,0),flatPart(1.8,0,1.2),ledge(2.4,0.3,38),ledge(9.4,0.26,42),flatPart(10,0,1.2),flatPart(13.2,0,1.6)]],build:f=>holds(f,2.3,9.7,[[3.4,5.4,1.02],[6.8,8.6,1.05]])},
  {name:'Slippery ledge',parts:[[flatPart(0,0),flatPart(1.6,0,1.2),dry(2),dry(10),dry(10.2,0),glide(10.6),glide(15.8),dry(16.2,0),dry(17.2,0),flatPart(17.6,0,1.2),flatPart(20.4,0,1.6)]],build:()=>{},stand:[7,-0.25]},
  {name:'Rope wall',both:true,parts:slope(3.2,1.9,1.5,'slab',0.05),build:f=>slung(f,4.3,0.3,1.6)},
  {name:'Rope slope',both:true,parts:slope(5.2,4.6,1.5,'slab',0.05),build:f=>slung(f,6.9,0.3,1.6)},
  {name:'Rope bridge',parts:[[flatPart(0,0),flatPart(2.4,0,1.5)],[flatPart(7.6,0),flatPart(10.8,0,1.6)]],build:f=>{ beam(f,1.9,8.1); rail(f,2.1,7.9,0.55); rail(f,2.1,7.9,-0.55); }},
  {name:'Rope swing',parts:[[flatPart(0,0),flatPart(2.4,0,1.5)],[flatPart(3.6,0),flatPart(7,0,1.6)]],build:f=>gibbet(f,2.1,4.1,2.85)},
  {name:'Fallen trunk',parts:[[flatPart(0,0),flatPart(2.4,0,1.5)],[flatPart(7.6,0),flatPart(10.8,0,1.6)]],build:f=>bridge(f,1.9,8.1,f.y(0)+0.14)},
  {name:'Grass traverse',parts:[[flatPart(0,0),flatPart(1.8,0,1.2),bankOf(3,0.9,40,46),bankOf(10,0.9,42,46),flatPart(11.2,0,1.2),flatPart(14.4,0,1.6)]],build:f=>traverse(f,3,10)},
  {name:'Rock wall',both:true,parts:cliff(2.5),build:f=>wall(f,2.51,f.y(0))},
  {name:'High wall',both:true,parts:cliff(3.1,3.1),build:f=>{ wall(f,2.51,f.y(0),3.05); wall(f,3.76,f.y(3.6),3.05); }},
  {name:'Scramble',both:true,parts:slope(7.4,5.2,2.2,'slab',0.09),build:f=>scramble(f,1.8,6.8,2)},
  {name:'Steep grass',both:true,parts:slope(5.4,8,1.8,'grass',0.07),build:f=>meadow(f,1.8,9.6,1.5)},
  {name:'Rubble',both:true,parts:slope(3.6,8,1.4,'scree',0.11),build:f=>rubble(f,1.8,9.6,1.2)},
];
const ground=(mat,k,s)=>{ const e=k+0.25*noise(k*2,s*0.7,3); return mat!=='slab'?mat:e<-0.36?'grass':e>0.38?'dirt':'stone'; };
const tinted=(p,mat)=>shade(palette[mat],1+0.16*noise(p[0]*0.7,p[1]*0.7,p[2]*0.7)+0.1*noise(p[0]*3,p[1]*3,p[2]*3));
const skin=(soup,rows)=>{ for (let i=1;i<rows.length;i++){ for (let j=1;j<rows[i].length;j++){ const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j-1],d=rows[i][j],tri=(x,y,z)=>{ if (Math.min(dist(x.p,y.p),dist(y.p,z.p),dist(z.p,x.p))>1e-6){ soup.tri(x.p,y.p,z.p,x.mat,[x,y,z].flatMap(v=>tinted(v.p,x.mat))); } }; if ((i+j)%2){ tri(a,b,c); tri(b,d,c); } else { tri(a,b,d); tri(a,d,c); } } } };
const slab=(soup,keys,at,put)=>{
  const rows=[]; for (let i=1;i<keys.length;i++){ const a=keys[i-1],b=keys[i],n=Math.max(1,Math.ceil(hypot(b.s-a.s,b.y-a.y)/0.2)); for (let k=i===1?0:1;k<=n;k++){ rows.push(at(a.s+(b.s-a.s)*k/n)); } }
  const grid=rows.map((r,i)=>{
    const q=rows[Math.min(i+1,rows.length-1)],p=rows[Math.max(i-1,0)],l=hypot(q.s-p.s,q.y-p.y),tilt=[(q.s-p.s)/l,(q.y-p.y)/l],cells=[];
    const cell=(x,y,amp,mat)=>{ const c=put(r.s,x,y),n=amp*(noise(c[0]*1.9,c[1]*1.9,c[2]*1.9)*0.65+noise(c[0]*5.3,c[1]*5.3,c[2]*5.3)*0.35); cells.push({p:put(r.s-tilt[1]*n,x,y+tilt[0]*n),mat}); };
    const lift=r.w*r.bank,o=r.outer*degrees,a=r.inner*degrees,under=0.9+0.35*noise(r.s*0.6,2,7),low=-r.w-r.out*cos(o),base=r.y-lift-r.out*sin(o);
    cell(0,Math.min(r.y,base)-under-0.5,0.2,'stone'); cell(low*0.7,base-under,0.2,'stone'); cell(low-0.05,base-0.3,0.08,'stone');
    for (let k=0;k<6;k++){ cell(-r.w-r.out*cos(o)*(1-k/6),r.y-lift-r.out*sin(o)*(1-k/6),r.rough,r.out>0.1?r.mat:'stone'); }
    for (let j=0;j<=14;j++){ const k=j/14*2-1; cell(k*r.w,r.y+k*lift,r.rough*(1-0.6*Math.max(0,Math.abs(k)*5-4)),ground(r.mat,k,r.s)); }
    for (let k=1;k<=10;k++){ cell(r.w+r.up*cos(a)*k/10,r.y+lift+r.up*sin(a)*k/10,r.rough,r.up>0.1&&r.inner<60?r.mat:'stone'); }
    const w=r.w+r.up*cos(a)+0.45*Math.min(1,r.up); cell(w,r.y+lift+r.up*sin(a)+0.02,r.rough,'stone'); cell(w+0.05,r.y-0.3,0.08,'stone'); cell(r.w*0.7,r.y-under,0.2,'stone'); cells.push(cells[0]); return cells;
  });
  skin(soup,grid); for (const [g,back] of [[grid[0],false],[grid.at(-1),true]]){ const m={p:mul(g.reduce((s,c)=>add(s,c.p),[0,0,0]),1/g.length),mat:'stone'}; for (let j=1;j<g.length;j++){ const [a,b]=back?[g[j-1],g[j]]:[g[j],g[j-1]]; soup.tri(m.p,a.p,b.p,'stone',[m,a,b].flatMap(v=>tinted(v.p,'stone'))); } }
};
const island=soup=>{
  const n=64,rows=[]; for (let i=0;i<=n;i++){
    const a=-i/n*2*Math.PI,at=(r,y,mat,amp=0.05)=>{ const p=[cos(a)*r,high+y,sin(a)*r]; p[1]+=amp*(r>rim-1?0:1)*noise(p[0]*1.3,1,p[2]*1.3); return {p,mat}; };
    rows.push([...[0,1,2,3,4,5,6,7,8,9,10,11,rim].map(r=>at(r,0,r>4&&r<10.5?'grass':'dirt')),at(rim+0.05,-0.6,'stone'),at(9.5,-2.4,'stone',0.6),at(5,-4.6,'stone',0.8),at(0,-7,'stone')]);
  }
  skin(soup,rows);
};
export const makeSky=()=>{
  const soup=new Soup(),strands=soup.strands=new Strands(),rnd=random(77),seeds={next:9000},clumps=[],rests=[],signs=[],places=[],tufts=[]; island(soup);
  bench(soup,[0,high,2.6],0); rests.push({p:[0,high,2.2],yaw:0}); places.push({name:'Middle',p:[0,high,0],yaw:0});
  const lanes=courses.flatMap(c=>c.both?[{...c,name:c.name+', up'},{...c,name:c.name+', down',turned:true}]:[c]);
  lanes.forEach((c,i)=>{
    const yaw=-i/lanes.length*2*Math.PI,d=forward(yaw),r=right(yaw),keys=c.parts.flat(),end=keys.at(-1),k=c.turned?-1:1,at=profile(keys);
    const put=(s,x,y,on=0)=>{ const l=c.turned?end.s-s-on:s+on; return add(add(mul(d,rim-0.12+l),mul(r,k*x)),[0,y,0]); },lift=high-0.015-(c.turned?end.y:0),level=s=>({...at(s),y:at(s).y+lift});
    const f={wall:2.55,at:level,y:s=>level(s).y,put,ground:(s,x=0)=>{ const q=level(s); return put(s,x,q.y+Math.max(-q.w,Math.min(q.w,x))*q.bank); },kit:{soup,rnd,seeds,clumps}}; for (const p of c.parts){ slab(soup,p,level,put); } c.build(f);
    const far=c.turned?0.7:end.s-0.7,seat=f.ground(far),toward=yaw+Math.PI; log(soup,seat,yaw); rests.push({p:mad(seat,d,-0.4),yaw:toward});
    const gate=add(mul(d,rim-0.9),[0,high,0]); signs.push({p:mad(gate,r,-1.35),to:[{text:c.name,at:gate}]}); places.push(c.stand?{name:c.name,p:f.ground(...c.stand),yaw:yaw-Math.PI/2,lie:{p:f.ground(c.stand[0],c.stand[1]-0.6),yaw}}:{name:c.name,p:add(mul(d,rim-1.6),[0,high,0]),yaw});
  });
  const alone=[0.9,high,-2.2]; trunk({ground:()=>alone,kit:{soup}},0,0,0.18,9);
  for (let i=0;i<5;i++){ const a=1+i*1.23; tree(soup,[cos(a)*8.3,high,-sin(a)*8.3],8+rnd()*3,rnd); }
  for (let i=0;i<900;i++){ const a=rnd()*6.283,r=4.4+rnd()*5.8; tufts.push([cos(a)*r,high+0.01,sin(a)*r,rnd()]); }
  const wide=s=>({s,y:0,w:2.5,rough:0,mat:'dirt',bank:0,inner:90,up:2.6}),plain=[wide(0),wide(16)],flatAt=profile(plain); slab(soup,plain,s=>({...flatAt(s),y:high}),(s,x,y)=>[8-s,y,44-x]); places.push({name:'Wide wall',p:[0,high,43],yaw:0}); rests.push({p:[-6,high,45],yaw:0});
  const bend=arch(soup,[70,high,0],0); for (const [name,k] of [['Arch',-1],['Arch, 15 degrees up',15],['Arch, top',18],['Arch, 15 degrees down',21]]){ const w=bend.walls[k]; places.push({name,p:w?mad(w.p,w.y,1):add(bend.start,[0,0,-0.45]),yaw:0,pose:'Upright'}); rests.push({p:[70,high,3],yaw:0}); }
  const cut=arch(soup,[130,high+30,0],0,12); places.push({name:'Cut arch',p:cut.start,yaw:0,pose:'Upright',first:true}); rests.push({p:[130,high+30,4],yaw:0});
  const chart={box:[-34,-41,68],land:rim,rivers:[],roads:places.slice(1).map((p,i)=>({half:1.6,pts:[p.p,rests[i+1].p]})),towns:places.slice(1).map((p,i)=>({name:p.name,p:mad(rests[i+1].p,norm([rests[i+1].p[0],0,rests[i+1].p[2]]),1.5)}))};
  soup.build(); strands.build(); return {soup,strands,tufts,clumps,folk:[],rests,signs,places,arches:[bend,cut],chart,low:high-22,first:places.findIndex(p=>p.first)};
};
