import {add,sub,mul,mad,dot,cross,len,norm,lerp,flat,mix,clamp,up,right,noise} from './vec.js';
import {links,part,size,limbs as chains} from './tree.js';
export const lensShift=0.36;
const T=window.THREE,V=a=>new T.Vector3(a[0],a[1],a[2]);
const lin=c=>c.map(x=>Math.pow(clamp(x,0,1),2.2)),tone=c=>new T.Color(...lin(c));
const grain=(scale,bump,color)=>shader=>{
  shader.vertexShader='varying vec3 vWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','vWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
  shader.fragmentShader=`varying vec3 vWorld;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x),f=clamp(x-i,0.,1.); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float grain(vec3 p){ return n3(p)*.5+n3(p*2.7)*.3+n3(p*7.3)*.2; }
`+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      float away=1.-smoothstep(6.,45.,length(vViewPosition)); float g0=grain(vWorld*${scale.toFixed(1)});
      diffuseColor.rgb*=mix(1.,${(1-color).toFixed(2)}+${(2*color).toFixed(2)}*g0,.35+.65*away);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      { vec2 e=vec2(.02,0.); vec3 q=vWorld*${scale.toFixed(1)}; vec3 d=vec3(grain(q+e.xyy),grain(q+e.yxy),grain(q+e.yyx))-g0;
        normal=normalize(normal-(viewMatrix*vec4(clamp(d/.02,-3.,3.),0.)).xyz*${bump.toFixed(2)}*away); }`);
};
const cloth=(c,bump=0.12,extra={})=>{ const m=new T.MeshStandardMaterial({color:tone(c),roughness:0.92,...extra}); m.onBeforeCompile=grain(38,bump,0.22); m.customProgramCacheKey=()=>'cloth'+bump; return m; };
const colors={linen:[0.83,0.78,0.67],wool:[0.36,0.25,0.18],doublet:[0.42,0.16,0.12],stocking:[0.74,0.70,0.60],leather:[0.26,0.16,0.10],sole:[0.13,0.09,0.07],skin:[0.78,0.57,0.45],strap:[0.33,0.20,0.12],brass:[0.72,0.55,0.25]};
const shadow=m=>{ m.traverse(o=>{ if (o.isMesh){ o.castShadow=true; o.receiveShadow=true; } }); return m; };
const outline=[[0,0.15],[0.028,0.143],[0.044,0.115],[0.05,0.07],[0.042,0],[0.036,-0.07],[0.03,-0.108],[0,-0.12],[-0.03,-0.108],[-0.036,-0.07],[-0.04,0],[-0.043,0.07],[-0.036,0.115],[-0.02,0.143]];
const footShape=k=>{ const s=new T.Shape(); s.splineThru; const p=outline.map(a=>new T.Vector2(a[0]*k,a[1])); s.moveTo(p[0].x,p[0].y); s.splineThru([...p.slice(1),p[0]]); return s; };
const makeFoot=(side,ghost)=>{
  const g=new T.Group(),m=c=>ghost||cloth(c,0.06,{roughness:0.62}),flip=side;
  const sole=new T.Mesh(new T.ExtrudeGeometry(footShape(flip),{depth:0.018,bevelEnabled:true,bevelSize:0.003,bevelThickness:0.003,bevelSegments:2,curveSegments:5}),m(colors.sole));
  sole.rotation.x=-Math.PI/2; sole.position.y=0.003; g.add(sole);
  const heel=new T.Mesh(new T.CylinderGeometry(0.034,0.036,0.02,14),m(colors.sole)); heel.position.set(0,0.012,0.078); g.add(heel);
  const upper=new T.BufferGeometry(),rows=[[0.018,1,0],[0.035,1.02,0],[0.05,0.93,0.004],[0.064,0.78,0.016],[0.078,0.62,0.034],[0.095,0.60,0.046],[0.115,0.62,0.052]],pts=[],idx=[],n=outline.length;
  rows.forEach(([y,k,back])=>outline.forEach(([x,z])=>{ const front=Math.max(0,z),drop=y>0.03?front*clamp((y-0.03)*12,0,1):0; pts.push(x*k*flip,y-(y>0.05?front*0.12:0),-(z*k-drop*0.75)+back*0.5); }));
  for (let r=0;r<rows.length-1;r++){ for (let i=0;i<n;i++){ const a=r*n+i,b=r*n+(i+1)%n; idx.push(...(flip>0?[a,a+n,b,b,a+n,b+n]:[a,b,a+n,b,b+n,a+n])); } }
  upper.setAttribute('position',new T.Float32BufferAttribute(pts,3)); upper.setIndex(idx); upper.computeVertexNormals();
  g.add(new T.Mesh(upper,ghost||cloth(colors.leather,0.06,{roughness:0.6,side:T.DoubleSide})));
  const buckle=new T.Mesh(new T.TorusGeometry(0.014,0.0032,6,4),m(colors.brass)); buckle.rotation.set(-0.95,0,Math.PI/4); buckle.position.set(0,0.071,-0.034); g.add(buckle);
  const strap=new T.Mesh(new T.BoxGeometry(0.074,0.005,0.022),m(colors.strap)); strap.rotation.x=0.55; strap.position.set(0,0.066,-0.03); g.add(strap);
  return shadow(g);
};
const makeHand=(side,ghost)=>{
  const g=new T.Group(),skin=ghost||cloth(colors.skin,0.04,{roughness:0.7}),fingers=[];
  const palm=new T.Mesh(new T.SphereGeometry(1,16,12),skin); palm.scale.set(0.046,0.019,0.056); palm.position.set(0,0.018,0.012); g.add(palm);
  const rays=[],bone=(parent,l,r)=>{ const m=new T.Mesh(new T.CapsuleGeometry(r,l,4,8),skin); m.rotation.x=Math.PI/2; m.position.z=-l/2; parent.add(m); const end=new T.Group(); end.position.z=-l; parent.add(end); return end; };
  for (let k=0;k<4;k++){
    const root=new T.Group(),l=[0.88,1,0.95,0.78][k]; root.position.set((k-1.5)*0.0195*side*-1,0.018,-0.034); root.rotation.order='YXZ'; root.rotation.y=(1.5-k)*0.07*side; g.add(root);
    const a=bone(root,0.036*l,0.0088),b=bone(a,0.026*l,0.0081); bone(b,0.018*l,0.0074); fingers.push([root,a,b]); rays.push({at:[(k-1.5)*0.0195*side*-1,0.018,-0.034],yaw:(1.5-k)*0.07*side,l:[0.036*l,0.026*l,0.018*l],r:0.0085});
  }
  const thumb=new T.Group(); thumb.position.set(-side*0.034,0.0165,0.012); thumb.rotation.y=side*0.75; g.add(thumb); const t=bone(thumb,0.034,0.0102); bone(t,0.026,0.009);
  thumb.rotation.order='YXZ'; fingers.push([thumb,t]); rays.push({at:[-side*0.034,0.0165,0.012],yaw:side*1.05,l:[0.034,0.026],r:0.01});
  g.bend=a=>fingers.forEach((f,i)=>{ f[0].rotation.y=rays[i].yaw; f.forEach((j,k)=>{ j.rotation.x=-a[i][k]; }); });
  g.wrap=gap=>rays.map(({at,yaw,l,r})=>{ let p=at,sum=0; return l.map((d,k)=>{ const tip=a=>mad(p,[-Math.sin(yaw)*Math.cos(sum+a),-Math.sin(sum+a),-Math.cos(yaw)*Math.cos(sum+a)],d),free=a=>gap(tip(a))>r && gap(lerp(p,tip(a),0.5))>r; let a=k?0:-0.6; const most=[1.35,1.75,1.1][k]; while (a<most && free(a+0.06)){ a+=0.06; } if (a>=most){ a=most*0.75; } p=tip(a); sum+=a; return a; }); });
  g.rest=rays.map(r=>r.l.map((d,k)=>[0.22,0.32,0.22][k])); g.bend(g.rest);
  return shadow(g);
};
const pipe=(rows,mat,squash=1)=>{ const m=new T.Mesh(new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(Math.max(r,1e-4),y)),20),mat); m.scale.z=squash; m.castShadow=m.receiveShadow=true; return m; };
const limb=(r1,r2,l,mat,bulge=0,squash=1)=>{ const rows=[]; for (let k=0;k<=6;k++){ const a=-Math.PI/2+k/6*Math.PI/2; rows.push([Math.cos(a)*r2,Math.sin(a)*r2-l]); } for (let k=1;k<8;k++){ rows.push([r2+(r1-r2)*k/8+bulge*Math.sin(k/8*Math.PI),-l+l*k/8]); } for (let k=0;k<=6;k++){ const a=k/6*Math.PI/2; rows.push([Math.cos(a)*r1,Math.sin(a)*r1]); } return pipe(rows,mat,squash); };
const block=(rows,mat,n=24)=>{ const p=[],idx=[]; for (const [y,w,d,z] of rows){ for (let i=0;i<n;i++){ const a=i/n*6.2832,c=Math.cos(a),s=Math.sin(a),k=1/Math.pow(Math.abs(c)**2.6+Math.abs(s)**2.6,1/2.6); p.push(c*k*w,y,s*k*d+z); } } for (let r=0;r<rows.length-1;r++){ for (let i=0;i<n;i++){ const a=r*n+i,b=r*n+(i+1)%n; idx.push(a,a+n,b,b,a+n,b+n); } } const top=p.length/3; for (const [r,o] of [[0,0],[rows.length-1,1]]){ const c=p.length/3; p.push(0,rows[r][0],rows[r][3]); for (let i=0;i<n;i++){ const a=r*n+i,b=r*n+(i+1)%n; idx.push(...(o?[a,c,b]:[a,b,c])); } } const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setIndex(idx); g.computeVertexNormals(); const m=new T.Mesh(g,mat); m.castShadow=m.receiveShadow=true; return m; };
const rise=[0]; for (let i=1;i<=part.chest;i++){ rise[i]=rise[i-1]+links[i].at[1]; }
const seat=(g,p,n,fwd)=>{ const z=mul(norm(sub(fwd,mul(n,dot(fwd,n)))),-1),x=norm(cross(n,z)); g.matrixAutoUpdate=false; g.matrix.makeBasis(V(x),V(n),V(z)); g.matrix.setPosition(...p); g.matrixWorldNeedsUpdate=true; };
export class View{
  constructor(canvas){
    this.third=false; this.physics=false; this.side=1; this.only=null; this.paper=tone([0.74,0.80,0.84]); this.sideCamera=new T.OrthographicCamera(-1,1,1,-1,0.01,60);
    const r=this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}); r.setPixelRatio(Math.min(devicePixelRatio,1.5));
    r.outputEncoding=T.sRGBEncoding; r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=1.05; r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap;
    this.camera=new T.PerspectiveCamera(74,1,0.011,900);
  }
  enter(world){
    this.world=world; this.scene=new T.Scene(); this.scene.fog=new T.Fog(tone([0.80,0.82,0.82]),35,330);
    this.sun=new T.DirectionalLight(tone([1,0.90,0.74]),2.7); this.sunDir=norm([-0.62,0.62,0.42]); const c=this.sun.shadow.camera; c.left=c.bottom=-14; c.right=c.top=14; c.near=1; c.far=90;
    this.sun.castShadow=true; this.sun.shadow.mapSize.set(2048,2048); this.sun.shadow.bias=-0.0004; this.sun.shadow.normalBias=0.012; this.scene.add(this.sun,this.sun.target,new T.HemisphereLight(tone([0.66,0.78,0.92]),tone([0.45,0.38,0.30]),0.85));
    this.land(); this.sky(); this.person(); this.overlay();
  }
  land(){
    const s=this.world.soup,parts=new Map(); for (let t=0;t<s.mat.length;t++){ const k=Math.floor(s.pos[t*9]/32)*1000+Math.floor(s.pos[t*9+2]/32); if (!parts.has(k)){ parts.set(k,[]); } parts.get(k).push(t); }
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:0.95,flatShading:true}); mat.onBeforeCompile=grain(9,0.16,0.42);
    for (const list of parts.values()){
      const p=new Float32Array(list.length*9),c=new Float32Array(list.length*9); list.forEach((t,i)=>{ for (let k=0;k<9;k++){ p[i*9+k]=s.pos[t*9+k]; c[i*9+k]=Math.pow(clamp(s.color[t*9+k],0,1),2.2); } });
      const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.BufferAttribute(p,3)); geo.setAttribute('color',new T.BufferAttribute(c,3)); geo.computeVertexNormals(); const mesh=new T.Mesh(geo,mat); mesh.castShadow=mesh.receiveShadow=true; this.scene.add(mesh);
    }
  }
  sky(){
    const dome=new T.Mesh(new T.SphereGeometry(800,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:V(this.sunDir)}},vertexShader:'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`varying vec3 d; uniform vec3 sun; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.90,.86,.78),vec3(.42,.61,.80),smoothstep(0.,.35,y)); c=mix(c,vec3(.22,.42,.68),smoothstep(.3,1.,y));
      vec2 p=v.xz/(y+.12)*1.4; float k=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08; c=mix(c,vec3(.98,.96,.92),smoothstep(.52,.8,k)*smoothstep(.02,.25,y)*.8);
      float s=max(dot(v,sun),0.); c+=vec3(1.,.8,.5)*(pow(s,900.)*3.+pow(s,14.)*.16); gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
      #include <encodings_fragment>
      }`})); dome.frustumCulled=false; this.dome=dome; this.scene.add(dome);
    [[680,150,[0.66,0.72,0.79],1],[520,95,[0.52,0.60,0.66],5],[390,48,[0.40,0.49,0.50],9]].forEach(([R,H,c,seed])=>{
      const p=[],k=[],n=150,peak=i=>{ const a=i/n*6.2832,x=Math.cos(a)*4,z=Math.sin(a)*4; return H*(0.45+0.5*noise(x+seed,seed,z)+0.28*noise(x*3,seed,z*3)+0.13*noise(x*9,seed,z*9)); },at=(i,y)=>[Math.cos(i/n*6.2832)*R,y,Math.sin(i/n*6.2832)*R-70];
      const haze=lerp(c,[0.84,0.85,0.83],0.55),snow=[0.88,0.90,0.92],cut=0.68;
      for (let i=0;i<n;i++){ const t0=peak(i),t1=peak((i+1)%n),lit=1+0.13*noise(i*0.9,seed,1),band=(y0,y1,z0,z1,q0,q1)=>{ p.push(...at(i,y0),...at(i,z0),...at(i+1,y1),...at(i+1,y1),...at(i,z0),...at(i+1,z1)); for (const q of [q0,q1,q0,q0,q1,q1]){ k.push(...lin(mul(q,lit))); } };
        const m0=Math.min(t0,H*cut+8*noise(i*1.3,seed,3)),m1=Math.min(t1,H*cut+8*noise(((i+1)%n)*1.3,seed,3)); band(-120,-120,m0,m1,haze,c); band(m0,m1,t0,t1,snow,snow); }
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); g.setAttribute('color',new T.Float32BufferAttribute(k,3)); const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,toneMapped:false})); m.frustumCulled=false; this.scene.add(m);
    });
    const ground=new T.Mesh(new T.CircleGeometry(400,40),new T.MeshStandardMaterial({color:tone([0.40,0.45,0.30]),roughness:1})); ground.rotation.x=-Math.PI/2; ground.position.set(0,-45,-70); this.scene.add(ground);
  }
  person(){
    const g=this.body=new T.Group(); this.scene.add(g); this.bones=links.map(()=>{ const o=new T.Group(); o.matrixAutoUpdate=false; g.add(o); return o; }); this.mats=[];
    const red=cloth(colors.doublet,0.14),wool=cloth(colors.wool,0.16),leather=cloth(colors.leather,0.05),strap=cloth(colors.strap,0.05),skin=cloth(colors.skin),B=this.bones,shadowed=o=>{ o.castShadow=o.receiveShadow=true; return o; };
    B[0].add(block([[-0.075,0.05,0.05,0.01],[-0.05,0.115,0.085,0.015],[0,0.15,0.1,0.018],[0.06,0.148,0.1,0.014],[0.11,0.135,0.094,0.008],[0.15,0.125,0.09,0.005]],wool)); const belt=block([[0.085,0.146,0.103,0.01],[0.1,0.149,0.106,0.009],[0.125,0.145,0.103,0.008]],leather); B[0].add(belt);
    this.coat=block([[0.09,0.13,0.092,0.004],[0.115,0.131,0.093,0.004],[0.14,0.133,0.094,0.003],[0.17,0.135,0.096,0.003],[0.2,0.138,0.098,0.003],[0.23,0.142,0.1,0.002],[0.26,0.146,0.102,0.002],[0.29,0.149,0.104,0.002],[0.32,0.152,0.106,0.002],[0.35,0.155,0.108,0.002],[0.38,0.158,0.109,0.002],[0.41,0.157,0.107,0.002],[0.44,0.155,0.104,0.003],[0.465,0.147,0.097,0.004],[0.485,0.135,0.088,0.006],[0.505,0.112,0.077,0.008],[0.52,0.085,0.066,0.01],[0.54,0.055,0.05,0.008]],red); this.coat.frustumCulled=false; g.add(this.coat); this.cloth=this.coat.geometry.attributes.position.array.slice();
    this.buttons=[0.14,0.21,0.28,0.35,0.42].map(y=>{ const m=shadowed(new T.Mesh(new T.SphereGeometry(0.0085,10,8),cloth(colors.brass,0.01,{metalness:0.6,roughness:0.4}))); g.add(m); return {m,p:[0,y,y<0.3?-0.093-(y-0.14)*0.07:-0.105]}; });
    const neck=limb(0.046,0.05,0.09,skin); neck.position.y=0.07; B[part.neck].add(neck); const h=this.head=new T.Group(); h.position.set(0,0.075,-0.015); B[part.head].add(h);
    const put=(geo,mat,x,y,z,f)=>{ const m=shadowed(new T.Mesh(geo,mat)); m.position.set(x,y,z); f?.(m); h.add(m); return m; },hair=cloth([0.30,0.20,0.13]); put(new T.SphereGeometry(0.098,20,16),skin,0,0,0,m=>m.scale.set(0.84,1.1,0.97)); put(new T.TorusGeometry(0.1,0.015,10,32),wool,0,0.045,0,m=>{ m.rotation.x=Math.PI/2+0.12; }); put(new T.SphereGeometry(0.108,24,12,0,Math.PI*2,0,1.25),wool,0,0.006,0); put(new T.SphereGeometry(0.052,14,10),hair,0,-0.072,-0.034); put(new T.SphereGeometry(0.014,10,8),skin,0,-0.028,-0.096); put(new T.SphereGeometry(0.099,20,14,0,Math.PI),hair,0,0,0.008,m=>m.scale.set(0.9,1.06,0.95));
    chains.forEach(([a,m,e],i)=>{
      const side=i%2?1:-1,m1=cloth(i<2?colors.linen:colors.wool,0.13),m2=cloth(i<2?colors.linen:colors.stocking); this.mats.push([m1,m2]);
      if (i<2){ B[a].add(limb(0.052,0.043,size.upperArm,m1,0.004)); B[m].add(limb(0.043,0.03,size.foreArm-0.02,m2,0.003)); const cuff=limb(0.038,0.036,0.035,cloth(colors.doublet)); cuff.position.y=-0.2; B[m].add(cuff); const hand=makeHand(side),q=new T.Group(); q.rotation.set(0,0,0); hand.matrixAutoUpdate=false; hand.matrix.makeBasis(V([0,0,side]),V([side,0,0]),V([0,1,0])); hand.matrix.setPosition(-side*0.018,-0.075,0); q.add(hand); B[e].add(q); this.hands??=[]; this.hands[i]={hand,cuff}; return; }
      B[a].add(limb(0.082,0.06,size.thigh,m1,0.002)); B[m].add(limb(0.056,0.037,size.shin,m2,0.006)); const cuff=limb(0.063,0.058,0.05,cloth(colors.strap,0.06)); cuff.position.y=-0.045; B[m].add(cuff); const foot=makeFoot(side); foot.position.set(0,-size.ankle-0.001,-0.036); B[e].add(foot);
    });
  }
  pose(b){ const {R,O}=b.tree; this.bones.forEach((o,i)=>{ const k=i*9; o.matrix.set(R[k],R[k+1],R[k+2],O[i*3],R[k+3],R[k+4],R[k+5],O[i*3+1],R[k+6],R[k+7],R[k+8],O[i*3+2],0,0,0,1); o.matrixWorldNeedsUpdate=true; }); const A=this.coat.geometry.attributes.position,q=this.cloth; for (let i=0;i<q.length;i+=3){ A.array.set(this.skin(b.tree,[q[i],q[i+1],q[i+2]]),i); } A.needsUpdate=true; this.coat.geometry.computeVertexNormals(); this.buttons.forEach(({m,p})=>m.position.set(...this.skin(b.tree,p))); }
  skin(T,p){ const last=part.chest; let i=0; while (i<last && p[1]>(rise[i]+rise[i+1])/2){ i++; } const on=k=>T.at(k,[p[0],p[1]-rise[k],p[2]]); if (i===0||p[1]>=(rise[last]+rise[last-1])/2+0.03){ return on(i); } const a=i-1,lo=(rise[a]+rise[i])/2,hi=i<last?(rise[i]+rise[i+1])/2:lo+0.03,k=(p[1]-lo)/(hi-lo),c=i<last&&k>0.5?i+1:a,w=Math.abs(k-0.5); return lerp(on(i),on(c),w); }
  overlay(){
    this.ghosts=[0,1,2,3].map(i=>{
      const solid=new T.MeshStandardMaterial({transparent:true,opacity:0.7,roughness:0.8,toneMapped:false}),veil=new T.MeshBasicMaterial({transparent:true,opacity:0.22,depthTest:false,depthWrite:false,toneMapped:false}),make=i<2?makeHand:makeFoot,side=i%2?1:-1,g=new T.Group(),a=make(side,solid),b=make(side,veil);
      g.add(a,b); g.traverse(o=>{ o.castShadow=o.receiveShadow=false; o.renderOrder=5; }); g.matrixAutoUpdate=false; this.scene.add(g); const m=new T.Mesh(new T.CylinderGeometry(0.0045,0.0045,1,8),new T.MeshBasicMaterial({transparent:true,opacity:0.95,depthTest:false,toneMapped:false})); m.renderOrder=6; m.matrixAutoUpdate=false; this.scene.add(m); return {g,solid,veil,rod:m};
    });
    this.arrows=Array.from({length:16},()=>{ const m=new T.Mesh(new T.CylinderGeometry(0.004,0.016,1,8),new T.MeshBasicMaterial({color:0xffd23c,depthTest:false,transparent:true,opacity:0.95,toneMapped:false})); m.renderOrder=8; m.matrixAutoUpdate=false; this.scene.add(m); return m; });
    const ball=(r,c)=>{ const m=new T.Mesh(new T.SphereGeometry(r,14,10),new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true,opacity:0.9,toneMapped:false})); m.renderOrder=9; this.scene.add(m); return m; }; this.com=ball(0.035,0xffffff);
  }
  rod(m,a,b){ const d=sub(b,a),l=len(d); m.visible=l>0.01; if (!m.visible){ return; } const y=norm(d),x=norm(cross(y,Math.abs(y[1])<0.95?up:[1,0,0])); m.matrix.makeBasis(V(x),V(d),V(cross(x,y))); m.matrix.setPosition(...lerp(a,b,0.5)); m.matrixWorldNeedsUpdate=true; }
  frame(b,dt){
    this.pose(b); const look=b.gaze(); let eye=b.eye;
    if (this.third){ const side=mad(mad(mul(look,-2.6),cross(b.ahead(),up),0.5),up,0.25),d=len(side),n=norm(side),h=this.world.soup.ray(eye,n,d+0.2); eye=mad(eye,n,h?Math.max(0.2,h.d-0.2):d); }
    this.camera.position.set(...eye); this.camera.quaternion.set(b.view[1],b.view[2],b.view[3],b.view[0]); this.dome.position.copy(this.camera.position); this.sun.position.set(...mad(b.c,this.sunDir,45)); this.sun.target.position.set(...b.c);
    b.limbs.forEach((l,i)=>{ const o=this.ghosts[i],k=b.ghost(l),aim=!!k; o.g.visible=!!k; o.rod.visible=false; if (!k){ return; } const c=aim?0x8ff0c0:0xffd75e,w=sub(k.p,b.tree.joint(l.root)),g=mad(w,k.n,-dot(w,k.n)); seat(o.g,k.p,k.n,l.hand&&len(g)>0.05?g:b.ahead()); o.solid.color.set(c); o.solid.emissive.set(c).multiplyScalar(0.45); o.veil.color.set(c); o.solid.opacity=aim?0.8:0.25; o.veil.opacity=aim?0.22:0.08; o.rod.material.color.set(c); if (aim){ this.rod(o.rod,l.at,mad(k.p,k.n,0.03)); } });
    b.limbs.slice(0,2).forEach((l,i)=>{ const g=this.hands[i].hand; g.bend(l.grab?g.wrap(p=>{ const w=V(p).applyMatrix4(g.matrixWorld); return this.world.soup.nearest([w.x,w.y,w.z],0.1)?.d??1; }):g.rest); });
    this.com.visible=this.physics; this.arrows.forEach(a=>{ a.visible=false; });
    if (this.physics){ let i=0; for (let k=0;k<b.touch.n&&i<12;k++){ const c=b.touch.list[k],w=b.warm.get(c.key); if (w&&w[0]>0.05){ const p=[c.px,c.py,c.pz]; this.rod(this.arrows[i++],p,mad(p,[c.nx,c.ny,c.nz],w[0]*0.15)); } } this.com.position.set(...b.c); }
    this.mats.forEach((m,i)=>m.forEach(x=>{ x.emissive.setRGB(0,['loose','over','plant'].includes(b.limbs[i].state)?0:0.22,0); }));
    const {width,height}=this.r.domElement,wide=width/this.r.getPixelRatio(),high=height/this.r.getPixelRatio(),full=this.only==='side'; this.r.setViewport(0,0,wide,high); this.r.shadowMap.autoUpdate=true;
    if (!full){ const head=this.bones[part.head]; head.visible=this.third; this.r.render(this.scene,this.camera); head.visible=true; }
    if (this.side && document.body.classList.contains('playing') || full){ this.aside(b,full?{x:0,y:0,w:wide,h:high}:this.inset(wide,high),full); }
  }
  inset(w,h){ const s=clamp(w*0.3,150,420),t=Math.min(s*0.8,h*0.4); return {x:14,y:h-14-t,w:s,h:t}; }
  aside(b,q,full){
    const c=this.sideCamera,s=this.side||1,along=flat(b.tree.dir(1,up)),lie=len(along)>0.4,out=mul(lie?norm(cross(along,up)):cross(b.ahead(),up),s),tall=1.05,wide=tall*q.w/q.h,at=mad(b.tree.joint(0),along,0.1); Object.assign(c,{left:-wide,right:wide,top:tall,bottom:-tall}); c.position.set(...mad(at,out,6)); c.up.set(0,1,0); c.lookAt(...at); c.updateProjectionMatrix();
    const fog=this.scene.fog; this.scene.fog=null; this.r.setScissorTest(true); this.r.setViewport(q.x,q.y,q.w,q.h); this.r.setScissor(q.x,q.y,q.w,q.h); this.r.shadowMap.autoUpdate=full; const back=this.scene.background; this.scene.background=this.paper; this.dome.visible=false; this.r.render(this.scene,c); this.scene.background=back; this.dome.visible=true; this.scene.fog=fog; this.r.setScissorTest(false);
  }
  resize(w,h){ this.r.setSize(w,h,false); this.camera.aspect=w/h; this.camera.fov=w<h?92:80; this.camera.updateProjectionMatrix(); this.camera.projectionMatrix.elements[9]=-lensShift; this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert(); }
}
