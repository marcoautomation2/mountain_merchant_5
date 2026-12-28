import {names} from './body.js';
const limb=['state','press','to','left','still','best','kind','freed','near','done','load','bears','keep','tucked','holds','pull','long','way','aim','flat','ease','drop','firm','ready','bow','since','waits','low'],f=v=>v.toFixed(2);
export const rate=60;
export const photo=(b,n)=>{ const T=b.tree; return {n,t:b.t,want:b.want,mode:b.mode,spine:b.spine,looked:b.looked,best:b.best,still:b.still,tree:T.save(),V:Array.from(T.V),W:Array.from(T.W),warm:[...b.warm],limbs:b.limbs.map(l=>Object.fromEntries(limb.map(k=>[k,l[k]])))}; };
export const show=(b,s)=>{ s=JSON.parse(JSON.stringify(s)); const T=b.tree; b.t=s.t; for (const k of ['want','mode','spine','looked','best','still']){ b[k]=s[k]; } T.load(s.tree); T.V.set(s.V); T.W.set(s.W); b.warm=new Map(s.warm); b.limbs.forEach((l,i)=>Object.assign(l,s.limbs[i])); b.sense(); b.look(b.touch,1/rate); return s.n; };
export class Record{
  constructor(b){ this.b=b; this.n=0; this.restart(); }
  restart(){ this.pages=[]; this.page(); }
  page(){ const p=this.pages; if (p.length>20){ p.shift(); } const s=photo(this.b,this.n); show(this.b,s); p.push({photo:s,acts:[]}); }
  add(...a){ this.pages.at(-1).acts.push([this.n,...a]); }
  turn(x,y){ x=Math.round(x*1e4)/1e4; y=Math.round(y*1e4)/1e4; this.add('turn',x,y); this.b.turn(x,y); }
  act(kind,i){ if (kind!=='press' && kind!=='swap' && this.b.limbs[i].press===null){ return; } this.add(kind,i); this.b[kind](i); }
  step(){ this.b.step(1/rate); this.n++; if (this.n%rate===0){ this.page(); } }
  async text(){
    const b=this.b,acts=this.pages.flatMap(p=>p.acts),bytes=new Uint8Array(await new Response(new Blob([JSON.stringify({start:this.pages[0].photo,acts,end:photo(b,this.n)})]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    return [`mountain merchant 5 state, release ${globalThis.release}`,`${b.mode}, body ${b.c.map(f)}, looking ${b.gaze().map(f)}`,...b.limbs.map(l=>`${names[l.i]} ${l.kind} ${l.state} at ${l.at.map(f)}`),'keys '+acts.filter(a=>a[1]!=='turn').slice(-16).map(([n,k,i])=>`${f((n-this.n)/rate)} ${k} ${names[i]??''}`).join(', '),'begin',btoa(Array.from(bytes,c=>String.fromCharCode(c)).join('')),'end'].join('\n');
  }
}
export const read=async text=>{ const bytes=Uint8Array.from(atob(text.match(/begin\s+([A-Za-z0-9+/=\s]+?)\s+end/)[1].replace(/\s/g,'')),c=>c.charCodeAt(0)); return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); };
export const replay=(b,{start,acts,end},each=()=>{})=>{ let n=show(b,start),i=0; for (;;){ while (acts[i]?.[0]===n){ const [,k,x,y]=acts[i++]; b[k](x,y); } if (n===end.n){ return; } b.step(1/rate); n++; if (n%rate===0){ show(b,photo(b,n)); } each(n); } };
