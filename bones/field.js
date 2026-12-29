import {Soup} from '../body/soup.js';
import {tan} from '../body/vec.js';
const past=(v,k)=>Math.max(0,Math.abs(v)-4)*tan(k*Math.PI/180)*Math.sign(v),half=15;
export const height=(x,z)=>past(x,25)-past(z,10);
export const makeField=()=>{
  const soup=new Soup(); for (let x=-half;x<half;x++){ for (let z=-half;z<half;z++){
    const p=(a,b)=>[a,height(a,b),b],steep=Math.abs(x+0.5)>4,easy=Math.abs(z+0.5)>4,k=(x+z)%2?0.96:1.04,c=(steep?easy?[0.44,0.42,0.33]:[0.52,0.42,0.30]:easy?[0.47,0.49,0.29]:[0.38,0.46,0.25]).map(v=>v*k);
    soup.tri(p(x,z),p(x,z+1),p(x+1,z),'dirt',c); soup.tri(p(x+1,z),p(x,z+1),p(x+1,z+1),'dirt',c);
  } }
  const at=(name,x,z,yaw,down,stand)=>({name,p:[x,height(x,z),z],yaw,down,stand});
  return {soup:soup.build(),places:[at('Standing',0.13,0.21,0,false,true),at('Belly down',0.13,0.21,0,true),at('Belly up',0.13,0.21,0),at('10 degrees, belly up',0.13,-8.8,0),at('10 degrees, belly down',0.13,-8.8,0,true),at('25 degrees, belly up',8.8,0.21,-Math.PI/2),at('25 degrees, belly down',8.8,0.21,-Math.PI/2,true),at('25 degrees, sideways',8.8,0.21,0,true)]};
};
