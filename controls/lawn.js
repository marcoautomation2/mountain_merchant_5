import {noise,random} from '../body/vec.js';
import {caps,part} from '../body/tree.js';
const toes=['left foot','right foot'].flatMap(k=>caps.flatMap((c,i)=>c.link===part[k]?[i]:[]).slice(0,2));
export class Lawn{
  constructor(T,scene,world,tone){
    this.T=T; const rnd=random(5),S=world.strands,held=this.held=S.all.filter(s=>s.kind==='grass'),rows=[]; held.forEach((s,i)=>{ s.row=i+1; });
    const blade=(x,y,z,h,w,lean,row,c)=>rows.push([x,y,z,rnd()*6.283,h,lean,w,row,c]);
    for (const s of held){ const [x,y,z]=S.at(s.first),{wide,high}=s.data,n=34; for (let k=0;k<n;k++){ const a=k*2.4,r=wide*0.55*Math.sqrt(k/n),far=Math.sqrt(k/n); rows.push([x+Math.cos(a)*r,y,z+Math.sin(a)*r,-a+(rnd()-0.5)*0.9,high*(1.12-0.4*far*rnd()),0.12+0.75*far*(0.6+0.6*rnd()),0.0065+0.003*rnd(),s.row,[0.27+0.12*rnd(),0.40+0.09*rnd(),0.13]]); } }
    for (const [x,y,z,k] of world.tufts){ const lush=noise(x*0.5,3,z*0.5),n=12; for (let i=0;i<n;i++){ const a=rnd()*6.283,r=0.2*Math.sqrt(rnd()); blade(x+Math.cos(a)*r,y-0.01,z+Math.sin(a)*r,(0.05+0.09*rnd())*(1+0.5*lush),0.004+0.002*rnd(),0.2+0.7*rnd(),0,[0.33+0.13*k+0.06*lush,0.42+0.08*rnd(),0.16]); } }
    const g=new T.InstancedBufferGeometry(),p=[],idx=[],steps=5; for (let k=0;k<=steps;k++){ const t=k/steps,w=(1-t*t*0.92)*(0.7+0.6*Math.min(1,t*3)); p.push(-w,t,0,w,t,0); if (k){ const a=k*2; idx.push(a-2,a-1,a,a-1,a+1,a); } }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===2?1:0),3)); g.setIndex(idx); g.instanceCount=rows.length;
    const put=(name,n,f)=>{ const a=new Float32Array(rows.length*n); rows.forEach((r,i)=>f(r).forEach((v,k)=>{ a[i*n+k]=v; })); g.setAttribute(name,new T.InstancedBufferAttribute(a,n)); }; put('root',4,r=>[r[0],r[1],r[2],r[7]]); put('shape',4,r=>[r[3],r[4],r[5],r[6]]); put('tint',3,r=>{ const c=tone(r[8]); return [c.r,c.g,c.b]; });
    this.size=held.length+1; this.data=new Float32Array(this.size*2*4); this.tex=new T.DataTexture(this.data,this.size,2,T.RGBAFormat,T.FloatType); this.tex.needsUpdate=true; this.u={bent:{value:this.tex},many:{value:this.size},time:{value:0},toes:{value:Array.from({length:4},()=>new T.Vector4(0,-99,0,0.05))}};
    const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:0.85}); m.onBeforeCompile=s=>{ Object.assign(s.uniforms,this.u); s.vertexShader='attribute vec4 root; attribute vec4 shape; attribute vec3 tint; varying vec3 vTint; uniform sampler2D bent; uniform float many; uniform float time; uniform vec4 toes[4];\n'+s.vertexShader.replace('#include <beginnormal_vertex>',`float t=position.y; vec2 d=vec2(cos(shape.x),sin(shape.x)); vec3 objectNormal=normalize(vec3(-d.x*.35,1.,-d.y*.35)+vec3(-d.y,0.,d.x)*position.x*.5);`).replace('#include <begin_vertex>',`
      float lean=shape.z,h=shape.y; float a=lean*1.5*t; vec3 transformed=root.xyz+vec3(d.x,0.,d.y)*h*(1.-cos(a))/max(lean*1.5,.01)+vec3(0.,1.,0.)*h*sin(a)/max(lean*1.5,.01);
      float wave=sin(time*1.7+root.x*1.3+root.z*.9)*.6+sin(time*3.1+root.x*4.)*.25; transformed.xz+=wave*.035*h*4.*t*t;
      if (root.w>.5){ float x=(root.w+.5)/many; vec4 mid=texture2D(bent,vec2(x,.25)),tip=texture2D(bent,vec2(x,.75)); float k=max(tip.w,0.); vec3 push=mid.xyz*4.*t*(1.-t)+tip.xyz*t*(2.*t-1.); transformed.xz=mix(transformed.xz,root.xz,k*smoothstep(0.,.5,t)*.75); transformed+=push; }
      else { for (int i=0;i<4;i++){ vec2 o=transformed.xz-toes[i].xz; float l=length(o),r=toes[i].w+.05,k=max(0.,1.-l/r)*step(toes[i].y-.12,root.y)*step(root.y,toes[i].y+.12); transformed.xz+=o/max(l,.01)*k*.05*t; transformed.y-=k*h*t*.85; } }
      transformed+=vec3(-d.y,0.,d.x)*position.x*shape.w; vTint=tint*(.42+.75*t);`); s.fragmentShader='varying vec3 vTint;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=vTint;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 geometryNormal=normal;'); };
    const mesh=this.mesh=new T.Mesh(g,m); mesh.frustumCulled=false; mesh.receiveShadow=true; scene.add(mesh);
  }
  frame(b,live){
    this.u.time.value=b.t; toes.forEach((c,i)=>{ const E=b.tree.ends,k=c*6; this.u.toes.value[i].set((E[k]+E[k+3])/2,Math.min(E[k+1],E[k+4])-0.028,(E[k+2]+E[k+5])/2,0.07); }); const S=b.soup.strands,d=this.data,grips=new Set(b.grips().map(q=>S.segs[q.k].strand)); let any=false;
    for (const s of this.held){ if (!live.has(s)){ continue; } any=true; for (const [row,i] of [[0,1.5],[1,3]]){ const a=s.first+Math.floor(i),e=s.first+Math.ceil(i),o=(row*this.size+s.row)*4; for (let k=0;k<3;k++){ d[o+k]=(S.p[a*3+k]-S.start[a*3+k]+S.p[e*3+k]-S.start[e*3+k])/2; } d[o+3]=grips.has(s)?1:0; } } if (any){ this.tex.needsUpdate=true; }
  }
}
