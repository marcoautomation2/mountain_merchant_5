import {names} from './person.js';
const fixed=new Set(['i','name','arm','side','s','end','root','fold','first','then','tips','mid','pads','back','ahead','rows','sum']),f=v=>v.toFixed(2),copy=x=>JSON.parse(JSON.stringify(x)),own=['t','aimed','crown','still','path','eyes','sure','goals'];
export const rate=60;
export const photo=(b,n)=>({n,tree:b.tree.save(),plan:b.pose1.tree.save(),V:Array.from(b.tree.V),W:Array.from(b.tree.W),warm:[...b.warm],kept:[...b.kept],own:copy(Object.fromEntries(own.map(k=>[k,b[k]??null]))),limbs:b.limbs.map(l=>copy(Object.fromEntries(Object.entries(l).filter(([k])=>!fixed.has(k)))))});
export const show=(b,s)=>{ s=copy(s); const T=b.tree; T.load(s.tree); T.V.set(s.V); T.W.set(s.W); b.pose1.tree.load(s.plan); b.warm=new Map(s.warm); b.kept=new Map(s.kept); Object.assign(b,s.own); b.limbs.forEach((l,i)=>{ for (const k of Object.keys(l)){ if (!fixed.has(k)){ delete l[k]; } } Object.assign(l,s.limbs[i]); }); b.look(b.touch,1/rate); return s.n; };
export class Record{
  constructor(b){ this.b=b; this.n=0; this.restart(); }
  restart(){ this.pages=[]; this.page(); }
  page(){ const p=this.pages; if (p.length>20){ p.shift(); } const s=photo(this.b,this.n); show(this.b,s); p.push({photo:s,acts:[]}); }
  add(...a){ this.pages.at(-1).acts.push([this.n,...a]); }
  turn(x,y){ x=Math.round(x*1e4)/1e4; y=Math.round(y*1e4)/1e4; this.add('turn',x,y); this.b.turn(x,y); }
  act(kind,i){ if (kind!=='press'&&this.b.limbs[i].press===null){ return; } this.add(kind,i); this.b[kind](i); }
  step(){ this.b.step(1/rate); this.n++; if (this.n%rate===0){ this.page(); } }
  async text(){
    const b=this.b,acts=this.pages.flatMap(p=>p.acts),bytes=new Uint8Array(await new Response(new Blob([JSON.stringify({start:this.pages[0].photo,acts,end:photo(b,this.n)})]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return ['controls state, release '+globalThis.release,'body '+b.tree.centre().c.map(f)+', looking '+b.gaze().map(f),...b.limbs.map(l=>l.name+' '+l.mode+' at '+b.tree.at(l.end,l.mid).map(f)),'keys '+acts.filter(a=>a[1]!=='turn').slice(-16).map(([n,k,i])=>f((n-this.n)/rate)+' '+k+' '+names[i]).join(', '),b.text(),'begin',btoa(Array.from(bytes,c=>String.fromCharCode(c)).join('')),'end'].join('\n');
  }
}
export const read=async text=>{ const bytes=Uint8Array.from(atob(text.match(/begin\s+([A-Za-z0-9+/=\s]+?)\s+end/)[1].replace(/\s/g,'')),c=>c.charCodeAt(0)); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const replay=(b,{start,acts,end},each=()=>{})=>{ let n=show(b,start),i=0; for (;;){ while (acts[i]?.[0]===n){ const [,k,x,y]=acts[i++]; b[k](x,y); } if (n===end.n){ return; } b.step(1/rate); n++; if (n%rate===0){ show(b,photo(b,n)); } each(n); } };
