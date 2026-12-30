import {nail,nailed} from '../body/nail.js';
export const tied=false;
export const grab=(p,l,m)=>[nail(p,l,m)];
export const step=(p,legs,H)=>{ p.frozen=nailed(p,legs.map(l=>[l,l.hold[0]]),H); };
export const sway=()=>0;
export const magic=false;
export const lift=()=>[],shift=()=>[0,0,0];
