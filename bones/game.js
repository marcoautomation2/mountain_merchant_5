import {makeField} from './field.js';
import {Body,poses,pistons} from './body.js';
import {links} from './tree.js';
import {View} from './view.js';
import {sub,clamp} from './vec.js';
const $=id=>document.getElementById(id),canvas=$('scene'),world=makeField(),b=new Body(world.soup),view=new View(canvas,world),places={Flat:[0.13,0,0.21,0],'10 degrees':[0.13,0,-8.8,0],'25 degrees':[8.8,0,0.21,-Math.PI/2]};
let pose='Standing',place='Flat',lift=0,free=false,slow=1,left=0,last=0,mouse=null,hot=-1;
const state=()=>{ $('free').textContent=free?'Stop time':'Let go'; $('weight').textContent=b.heavy?'Weight: on':'Weight: off'; $('pin').textContent=b.pin?'Hips: held':'Hips: free'; $('clear').textContent=view.clear?'Joints: shown':'Joints: hidden'; $('slow').textContent=slow===1?'Speed: normal':'Speed: slow'; for (const o of document.querySelectorAll('[data-pose]')){ o.ariaPressed=o.dataset.pose===pose; } for (const o of document.querySelectorAll('[data-place]')){ o.ariaPressed=o.dataset.place===place; } };
const start=()=>{ const [x,y,z,yaw]=places[place]; b.pose(pose,[x,y,z],yaw,lift); free=false; view.at=b.tree.centre().c.slice(); state(); };
const make=(id,names,data,act)=>{ $(id).innerHTML=names.map(n=>`<button data-${data}="${n}">${n}</button>`).join(''); $(id).onclick=e=>{ const n=e.target.dataset[data]; if (n){ act(n); start(); } }; };
make('poses',Object.keys(poses),'pose',n=>{ pose=n; }); make('places',Object.keys(places),'place',n=>{ place=n; });
$('lift').oninput=()=>{ lift=+$('lift').value; $('high').textContent=Math.round(lift*100)+' cm'; start(); };
const bars=pistons.map((p,i)=>{ const o=$('bar'+i); o.min=p.least; o.max=p.most; o.step=0.001; o.oninput=()=>{ b.want[i]=+o.value; free=true; state(); }; return o; });
const acts={loose:()=>{ b.want=[null,null]; },free:()=>{ free=!free; },weight:()=>{ b.heavy=!b.heavy; },pin:()=>{ b.pin=b.pin?null:{link:0,at:[0,0,0],to:b.tree.joint(0)}; },clear:()=>view.see(!view.clear),slow:()=>{ slow=slow===1?0.2:1; },again:start}; for (const [k,f] of Object.entries(acts)){ $(k).onclick=()=>{ f(); state(); }; }
const keys={Space:'free',KeyG:'weight',KeyH:'pin',KeyX:'clear',KeyT:'slow',KeyR:'again'}; addEventListener('keydown',e=>{ if (keys[e.code]&&!e.repeat&&!e.ctrlKey&&!e.metaKey){ e.preventDefault(); $(keys[e.code]).click(); } });
const at=e=>{ const r=canvas.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2]; };
canvas.addEventListener('pointerdown',e=>{ canvas.setPointerCapture(e.pointerId); const p=at(e),h=e.button===0&&view.pick(...p); if (h){ b.drag={link:h.link,at:b.tree.inner(h.link,sub(h.p,b.tree.joint(h.link))),to:h.p}; free=true; state(); } mouse={x:e.clientX,y:e.clientY,p,move:e.button!==0||e.shiftKey}; });
canvas.addEventListener('pointermove',e=>{ const p=at(e); if (!mouse){ hot=view.pick(...p)?.link??-1; $('name').textContent=hot<0?'':links[hot].name; return; } const dx=e.clientX-mouse.x,dy=e.clientY-mouse.y; mouse.x=e.clientX; mouse.y=e.clientY; if (b.drag){ b.drag.to=view.onto(...p,b.drag.to); return; } if (mouse.move){ const k=view.far*0.0012,c=Math.cos(view.yaw),s=Math.sin(view.yaw); view.at[0]+=dx*k*c; view.at[2]+=dx*k*s; view.at[1]+=dy*k; return; } view.yaw+=dx*0.007; view.pitch=clamp(view.pitch+dy*0.007,-0.3,1.5); });
for (const n of ['pointerup','pointercancel']){ canvas.addEventListener(n,()=>{ mouse=b.drag=null; }); }
canvas.addEventListener('wheel',e=>{ e.preventDefault(); view.far=clamp(view.far*Math.exp(e.deltaY*0.001),0.25,9); },{passive:false}); canvas.addEventListener('contextmenu',e=>e.preventDefault());
const size=()=>view.size(innerWidth,innerHeight); addEventListener('resize',size); size();
const loop=now=>{ requestAnimationFrame(loop); const dt=Math.min(0.05,(now-last)/1000||0); last=now; if (free){ left+=dt*slow; let n=0; while (left>=1/60){ left-=1/60; if (n++<2){ b.step(1/60); } } } bars.forEach((o,i)=>{ if (b.want[i]===null){ o.value=b.size(pistons[i]); } $('long'+i).textContent=(b.size(pistons[i])*100).toFixed(0)+' cm'+(b.want[i]===null?', loose':''); }); view.frame(b,hot); };
start(); requestAnimationFrame(loop); window.game={b,view,world,links,start};
