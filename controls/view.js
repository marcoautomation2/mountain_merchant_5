import {add,sub,mul,mad,dot,cross,len,norm,lerp,flat,mix,clamp,up,forward,right,noise} from '../body/vec.js';
import {links,caps,part,quat} from '../body/tree.js';
import {Lawn} from './lawn.js';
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
const colors={linen:[0.83,0.78,0.67],wool:[0.36,0.25,0.18],doublet:[0.42,0.16,0.12],stocking:[0.74,0.70,0.60],leather:[0.26,0.16,0.10],sole:[0.13,0.09,0.07],skin:[0.78,0.57,0.45],canvas:[0.55,0.46,0.31],strap:[0.33,0.20,0.12],brass:[0.72,0.55,0.25],blanket:[0.24,0.32,0.38]};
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
    this.land(); this.sky(); this.person(); this.overlay(); this.lawn=new Lawn(T,this.scene,world,tone); this.cords();
  }
  land(){
    const s=this.world.soup,parts=new Map(); for (let t=0;t<s.mat.length;t++){ const k=Math.floor(s.pos[t*9]/32)*1000+Math.floor(s.pos[t*9+2]/32); if (!parts.has(k)){ parts.set(k,[]); } parts.get(k).push(t); }
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:0.95,flatShading:true}); mat.onBeforeCompile=grain(9,0.16,0.42);
    for (const list of parts.values()){
      const p=new Float32Array(list.length*9),c=new Float32Array(list.length*9); list.forEach((t,i)=>{ for (let k=0;k<9;k++){ p[i*9+k]=s.pos[t*9+k]; c[i*9+k]=Math.pow(clamp(s.color[t*9+k],0,1),2.2); } });
      const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.BufferAttribute(p,3)); geo.setAttribute('color',new T.BufferAttribute(c,3)); geo.computeVertexNormals(); const mesh=new T.Mesh(geo,mat); mesh.castShadow=mesh.receiveShadow=true; this.scene.add(mesh);
    }
    this.posts();
  }
  cords(){
    const S=this.world.strands,leaf=new T.BufferGeometry(),lp=[]; for (let k=0;k<26;k++){ const a=k*2.4,y=1-2*(k+0.5)/26,r=Math.sqrt(1-y*y),o=[Math.cos(a)*r,y,Math.sin(a)*r],u=norm(cross(o,[0.3,1,0.2])),v=cross(o,u),t=0.34; lp.push(...mad(mul(o,0.55),u,-t*0.5),...mad(mul(o,0.55),u,t*0.5),...mad(mul(o,1.05),v,t*0.4)); }
    leaf.setAttribute('position',new T.Float32BufferAttribute(lp,3)); leaf.setAttribute('normal',new T.Float32BufferAttribute(lp.map((x,i)=>x/Math.hypot(...lp.slice(i-i%3,i-i%3+3))),3));
    this.wood=S.all.filter(s=>s.kind!=='grass').map(s=>{
      const n=s.kind==='rope'?7:6,fine=s.kind==='rope'?3:2,rows=(s.n-1)*fine+1,g=new T.BufferGeometry(),idx=[],col=[]; for (let r=0;r<rows;r++){ for (let i=0;i<=n;i++){ const k=s.kind==='rope'?((r+i*2)%3?1.06:0.72):0.92+0.12*(i%2); col.push(...lin(mul(s.color,k))); if (r && i){ const a=r*(n+1)+i; idx.push(a-1,a,a-n-2,a,a-n-1,a-n-2); } } }
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(rows*(n+1)*3),3)); g.setAttribute('normal',new T.BufferAttribute(new Float32Array(rows*(n+1)*3),3)); g.setAttribute('color',new T.Float32BufferAttribute(col,3)); g.setIndex(idx);
      const m=new T.Mesh(g,this.cordMat??=new T.MeshStandardMaterial({vertexColors:true,roughness:0.95})); m.castShadow=m.receiveShadow=true; m.frustumCulled=false; this.scene.add(m); const o={s,m,n,fine,rows}; if (s.data?.leaf){ o.leaf=new T.Mesh(leaf,this.leafMat??=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:0.9,color:tone([0.27,0.37,0.14])})); o.leaf.scale.setScalar(s.data.leaf); o.leaf.rotation.y=s.data.seed*6; o.leaf.castShadow=true; this.scene.add(o.leaf); } this.cord(o); return o;
    });
  }
  cord({s,m,n,fine,rows,leaf}){
    const S=this.world.strands,P=m.geometry.attributes.position.array,N=m.geometry.attributes.normal.array,pt=i=>S.at(s.first+clamp(i,0,s.n-1)); let x=null;
    for (let r=0;r<rows;r++){ const i=Math.min(s.n-2,Math.floor(r/fine)),t=r/fine-i,[a,b,c,d]=[pt(i-1),pt(i),pt(i+1),pt(i+2)],f=k=>0.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t),q=[f(0),f(1),f(2)],y=norm(sub(c,b)),rad=s.kind==='rope'?s.r:s.r*(1-0.62*r/(rows-1)); x=norm(x?sub(x,mul(y,dot(x,y))):cross(y,Math.abs(y[1])<0.9?up:[1,0,0])); const z=cross(x,y); for (let k=0;k<=n;k++){ const w=k/n*6.2832,e=add(mul(x,Math.cos(w)),mul(z,Math.sin(w))),j=(r*(n+1)+k)*3; for (let h=0;h<3;h++){ P[j+h]=q[h]+e[h]*rad; N[j+h]=e[h]; } } }
    m.geometry.attributes.position.needsUpdate=m.geometry.attributes.normal.needsUpdate=true; if (leaf){ leaf.position.set(...pt(s.n-1)); }
  }
  posts(){
    const wood=cloth([0.44,0.32,0.2],0.12),post=(p,h,r)=>{ const m=new T.Mesh(new T.CylinderGeometry(r,r*1.15,h,9),wood); m.position.set(p[0],p[1]+h/2-0.2,p[2]); m.castShadow=true; this.scene.add(m); };
    for (const s of this.world.signs){
      post(s.p,2.5,0.05); s.to.forEach((t,i)=>{
        const c=document.createElement('canvas'),x=c.getContext('2d'); c.width=512; c.height=96; x.fillStyle='#b08a5c'; x.beginPath(); x.moveTo(0,0); x.lineTo(460,0); x.lineTo(512,48); x.lineTo(460,96); x.lineTo(0,96); x.fill(); x.fillStyle='#2a1a0e'; x.font='50px "IM Fell English",Georgia,serif'; x.textBaseline='middle'; const w=x.measureText(t.text).width; x.save(); x.translate(24,50); x.scale(Math.min(1,430/w),1); x.fillText(t.text,0,0); x.restore();
        const back=document.createElement('canvas'),y=back.getContext('2d'); back.width=512; back.height=96; y.translate(512,0); y.fillStyle='#b08a5c'; y.beginPath(); y.moveTo(0,0); y.lineTo(-460,0); y.lineTo(-512,48); y.lineTo(-460,96); y.lineTo(0,96); y.fill(); y.fillStyle='#2a1a0e'; y.font=x.font; y.textBaseline='middle'; y.translate(-24-Math.min(430,w),50); y.scale(Math.min(1,430/w),1); y.fillText(t.text,0,0);
        const d=norm(flat(sub(t.at,s.p))),yaw=Math.atan2(-d[2],d[0]); [c,back].forEach((k,j)=>{ const map=new T.CanvasTexture(k); map.encoding=T.sRGBEncoding; map.anisotropy=8; const m=new T.Mesh(new T.PlaneGeometry(1.15,0.216),new T.MeshStandardMaterial({map,transparent:true,alphaTest:0.5,roughness:0.9})); m.position.set(s.p[0]+d[0]*0.5,s.p[1]+2.12-i*0.25,s.p[2]+d[2]*0.5); m.rotation.y=yaw+(j?Math.PI:0); m.translateZ(0.056); m.castShadow=true; this.scene.add(m); });
      });
    }
    this.banners=this.world.rests.map(r=>{ const f=forward(r.yaw),s=right(r.yaw),p=mad(mad(r.p,f,-0.42),s,0.98); post(p,2,0.022); const g=new T.PlaneGeometry(0.34,0.46,6,6); g.translate(0.17,0,0); const m=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:0.9})); m.position.set(p[0],p[1]+1.5,p[2]); m.castShadow=true; this.scene.add(m); return m; });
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
    const tint=n=>/head|neck|palm|fingers|thumb/.test(n)?[0.78,0.58,0.44]:/ribs|blade/.test(n)?[0.52,0.17,0.12]:/belly/.test(n)?[0.47,0.16,0.12]:/arm|elbow/.test(n)?[0.80,0.74,0.60]:/pelvis|thigh|knee/.test(n)?[0.33,0.29,0.23]:/shin/.test(n)?[0.62,0.56,0.44]:[0.27,0.17,0.10]; this.body=new T.Group(); this.scene.add(this.body); this.bones=links.map(()=>{ const o=new T.Group(); o.matrixAutoUpdate=false; this.body.add(o); return o; }); this.skins=links.map(l=>new T.MeshStandardMaterial({color:tone(tint(l.name)),roughness:0.85}));
    caps.forEach(c=>{ const m=this.tube(c,this.skins[c.link]); m.castShadow=m.receiveShadow=true; this.bones[c.link].add(m); });
  }
  tube(c,mat){ const d=sub(c.b,c.a),m=new T.Mesh(new T.CapsuleGeometry(c.r,len(d),8,18),mat); m.position.set(...mad(c.a,d,0.5)); m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),V(norm(d))); return m; }
  pose(b){ const {R,O}=b.tree; this.bones.forEach((o,i)=>{ const k=i*9; o.matrix.set(R[k],R[k+1],R[k+2],O[i*3],R[k+3],R[k+4],R[k+5],O[i*3+1],R[k+6],R[k+7],R[k+8],O[i*3+2],0,0,0,1); o.matrixWorldNeedsUpdate=true; }); }
  overlay(){
    this.ghosts=['left palm','right palm','left foot','right foot'].map((n,i)=>{ const g=new T.Group(),solid=new T.MeshStandardMaterial({color:0x35c97a,emissive:0x1c7a48,transparent:true,opacity:0.7}),veil=new T.MeshBasicMaterial({color:0x35c97a,transparent:true,opacity:0.22,depthTest:false,depthWrite:false}); g.matrixAutoUpdate=false; const root=part[n]; for (const c of caps){ const l=links[c.link],at=c.link===root?[0,0,0]:l.parent===root?l.at:null; if (at===null){ continue; } const q={a:add(c.a,at),b:add(c.b,at),r:c.r}; g.add(this.tube(q,solid),this.tube(q,veil)); } this.scene.add(g);
      const m=new T.Mesh(new T.CylinderGeometry(0.0045,0.0045,1,8),new T.MeshBasicMaterial({color:0x35c97a,transparent:true,opacity:0.95,depthTest:false,toneMapped:false})); m.renderOrder=6; m.matrixAutoUpdate=false; this.scene.add(m); return {g,rod:m}; });
  }
  rod(m,a,b){ const d=sub(b,a),l=len(d); m.visible=l>0.01; if (!m.visible){ return; } const y=norm(d),x=norm(cross(y,Math.abs(y[1])<0.95?up:[1,0,0])); m.matrix.makeBasis(V(x),V(d),V(cross(x,y))); m.matrix.setPosition(...lerp(a,b,0.5)); m.matrixWorldNeedsUpdate=true; }
  seat(o,l,k){ const n=norm(k.n),f=norm(mad(k.fwd,n,-dot(k.fwd,n))),Y=l.arm?mul(f,-1):n,X=l.arm?mul(n,l.s):cross(mul(n,1),mul(f,-1)),Z=cross(X,Y),p=mad(mad(mad(k.p,X,-l.mid[0]),Y,-l.mid[1]),Z,-l.mid[2]); o.matrix.makeBasis(V(X),V(Y),V(Z)); o.matrix.setPosition(...p); o.matrixWorldNeedsUpdate=true; }
  frame(b,dt){
    this.pose(b); const lens=b.sight(); let eye=lens.p,look=quat.turn(lens.q,[0,0,-1]),top=quat.turn(lens.q,up); if (this.third){ const back=mad(mad(mul(norm(flat(b.gaze())),-2.6),right(Math.atan2(-look[0],-look[2])),0.5),up,0.5),d=len(back),n=norm(back),h=this.world.soup.ray(eye,n,d+0.2); eye=mad(eye,n,h?Math.max(0.2,h.d-0.2):d); look=norm(sub(b.tree.centre().c,eye)); top=up; }
    this.camera.position.set(...eye); this.camera.up.set(...top); this.camera.lookAt(...add(eye,look)); this.dome.position.copy(this.camera.position); const c=b.tree.centre().c; this.sun.position.set(...mad(c,this.sunDir,45)); this.sun.target.position.set(...c);
    b.limbs.forEach((l,i)=>{ const o=this.ghosts[i],q=l.mark??(l.think?l.goal:l.path&&!l.path.there?l.path.to:null),k=q?.p?q:null; o.g.visible=!!k; o.rod.visible=false; if (k){ this.seat(o.g,l,k); if (l.mark){ this.rod(o.rod,b.tree.at(l.end,l.mid),k.tip??k.p); } } for (const x of [l.end,l.end+1]){ this.skins[x].emissive.setHex(l.hold.length?0x1f5a38:0); } });
    const live=new Set(this.world.strands.live); for (const o of this.wood){ if (live.has(o.s)){ this.cord(o); } } this.lawn.frame(b,live);
    this.banners.forEach(m=>{ const p=m.geometry.attributes.position; for (let k=0;k<p.count;k++){ p.setZ(k,0.03*Math.sin(p.getX(k)*14-b.t*3)*p.getX(k)*4); } p.needsUpdate=true; });
    const {width,height}=this.r.domElement,q=this.r.getPixelRatio(),w=width/q,h=height/q; this.r.setViewport(0,0,w,h); this.r.render(this.scene,this.camera); if (this.side&&document.body.classList.contains('playing')){ this.aside(b,this.inset(h)); }
  }
  inset(h){ const e=document.getElementById('side').getBoundingClientRect(); return {x:e.left,y:h-e.bottom,w:e.width,h:e.height}; }
  aside(b,q){
    const c=this.sideCamera,z=b.tree.dir(0,[0,0,-1]),f=norm(add(flat(z),mul(flat(b.tree.dir(0,up)),-z[1]))),out=mul(right(Math.atan2(-f[0],-f[2])),this.side),at=b.tree.centre().c,tall=1.15; c.far=2.1; const wide=tall*q.w/q.h; Object.assign(c,{left:-wide,right:wide,top:tall,bottom:-tall}); c.position.set(...mad(at,out,1.1)); c.up.set(0,1,0); c.lookAt(...at); c.updateProjectionMatrix();
    const fog=this.scene.fog,back=this.scene.background; this.scene.fog=null; this.scene.background=this.paper; this.dome.visible=false; this.r.setScissorTest(true); this.r.setViewport(q.x,q.y,q.w,q.h); this.r.setScissor(q.x,q.y,q.w,q.h); this.r.shadowMap.autoUpdate=false; this.r.render(this.scene,c); this.r.shadowMap.autoUpdate=true; this.scene.background=back; this.dome.visible=true; this.scene.fog=fog; this.r.setScissorTest(false);
  }
  resize(w,h){ this.r.setSize(w,h,false); this.camera.aspect=w/h; this.camera.fov=w<h?92:80; this.camera.updateProjectionMatrix(); }
}
