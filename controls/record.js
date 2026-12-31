import {names,own} from './person.js';
const fixed=new Set(['i','name','arm','s','end','root','shoulder','wrist','bars','keys','hip','slack','wide','mid','corners','back','rows','sum','load']),f=v=>v.toFixed(2),copy=x=>JSON.parse(JSON.stringify(x)),round=x=>JSON.parse(JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toPrecision(7):v));
export const rate=60;
export const photo=(b,n)=>round({n,tree:b.tree.save(),V:Array.from(b.tree.V),W:Array.from(b.tree.W),warm:[...b.warm],kept:[...b.kept],own:Object.fromEntries(own.map(k=>[k,b[k]])),limbs:b.limbs.map(l=>copy(Object.fromEntries(Object.entries(l).filter(([k])=>!fixed.has(k)))))});
export const show=(b,s)=>{ s=copy(s); const T=b.tree; T.load(s.tree); T.V.set(s.V); T.W.set(s.W); b.warm=new Map(s.warm); b.kept=new Map(s.kept); Object.assign(b,s.own); b.limbs.forEach((l,i)=>{ Object.assign(l,s.limbs[i]); if (l.think){ l.think=b.planner.plan(l,l.goal); } }); b.look(b.touch,1/rate); return s.n; };
export class Record{
  constructor(b){ this.b=b; this.n=0; this.restart(); }
  restart(){ this.pages=[]; this.page(); }
  page(){ const p=this.pages; if (p.length>20){ p.shift(); } const s=photo(this.b,this.n); show(this.b,s); p.push({photo:s,acts:[]}); }
  add(...a){ this.pages.at(-1).acts.push([this.n,...a]); }
  turn(x,y){ x=Math.round(x*1e4)/1e4; y=Math.round(y*1e4)/1e4; this.add('turn',x,y); this.b.turn(x,y); }
  act(kind,i){ if ((kind==='release'||kind==='cancel')&&this.b.limbs[i].press===null){ return; } this.add(kind,i); this.b[kind](i); }
  step(){ this.b.step(1/rate); this.n++; if (this.n%rate===0){ this.page(); } }
  async text(last=20){
    const b=this.b,pages=this.pages.slice(-last-1),acts=pages.flatMap(p=>p.acts),bytes=new Uint8Array(await new Response(new Blob([JSON.stringify({start:pages[0].photo,acts,end:last<20?{n:this.n}:photo(b,this.n)})]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return ['controls state, release '+globalThis.release,'body '+b.tree.centre().c.map(f)+', looking '+b.gaze().map(f),...b.limbs.map(l=>l.name+' '+l.mode+' at '+b.tree.at(l.end,l.mid).map(f)),'keys '+acts.filter(a=>a[1]!=='turn').slice(-16).map(([n,k,i])=>f((n-this.n)/rate)+' '+k+' '+(names[i]??'')).join(', '),b.text(),'begin',btoa(Array.from(bytes,c=>String.fromCharCode(c)).join('')),'end'].join('\n');
  }
}
export const read=async text=>{ const bytes=Uint8Array.from(atob(text.match(/begin\s+([A-Za-z0-9+/=\s]+?)\s+end/)[1].replace(/\s/g,'')),c=>c.charCodeAt(0)); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const replay=(b,{start,acts,end},each=()=>{})=>{ let n=show(b,start),i=0; for (;;){ while (acts[i]?.[0]===n){ const [,k,x,y]=acts[i++]; b[k](x,y); } if (n===end.n){ return; } b.step(1/rate); n++; if (n%rate===0){ show(b,photo(b,n)); } each(n); } };
