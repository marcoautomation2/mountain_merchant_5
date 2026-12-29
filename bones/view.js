import {links,caps} from './tree.js';
import {tendons,pistons} from './body.js';
import {sub,mad,dot,cross,norm,len,clamp} from './vec.js';
const T=THREE,V=a=>new T.Vector3(...a),kinds=['pelvis','belly','ribs','neck','head','shoulder blade','upper arm','elbow','forearm','palm','fingers','thumb','thigh','knee','shin','ankle','foot','toes'];
const tint=(l,i)=>{ const k=kinds.findIndex(k=>l.name.includes(k)),n=+l.name.slice(-1)||0; return new T.Color().setHSL((k*0.382)%1,0.55,0.58+(n%2?0.07:-0.05)); };
export class View{
  constructor(canvas,world){
    this.draw=new T.WebGLRenderer({canvas,antialias:true}); this.draw.setPixelRatio(Math.min(2,devicePixelRatio)); this.draw.shadowMap.enabled=true; this.scene=new T.Scene(); this.scene.background=new T.Color(0x20262b); this.eye=new T.PerspectiveCamera(45,1,0.02,80); this.yaw=0.6; this.pitch=0.2; this.far=3.4; this.at=[0.13,0.9,0.21]; this.clear=false;
    const sun=new T.DirectionalLight(0xffffff,0.85); sun.position.set(3,6,4); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4}); sun.shadow.normalBias=0.01; this.scene.add(sun,new T.HemisphereLight(0xffffff,0x555a60,0.6));
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(new Float32Array(world.soup.pos),3)); g.computeVertexNormals(); const floor=new T.Mesh(g,new T.MeshStandardMaterial({color:0x59626a,roughness:1,side:T.DoubleSide})); floor.receiveShadow=true; this.scene.add(floor,new T.LineSegments(new T.WireframeGeometry(g),new T.LineBasicMaterial({color:0x6d7780})));
    this.bones=links.map((l,i)=>{ const o=new T.Group(); o.matrixAutoUpdate=false; o.userData.link=i; this.scene.add(o); return o; }); this.skins=links.map((l,i)=>new T.MeshStandardMaterial({color:tint(l,i),roughness:0.55}));
    this.solids=caps.map(c=>{ const d=sub(c.b,c.a),m=new T.Mesh(new T.CapsuleGeometry(c.r,len(d),8,20),this.skins[c.link]); m.position.copy(V(mad(c.a,d,0.5))); m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),V(norm(d))); m.castShadow=m.receiveShadow=true; m.userData.link=c.link; this.bones[c.link].add(m); return m; });
    const over=(c)=>new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true}),put=(geo,mat,parent)=>{ const m=new T.Mesh(geo,mat); m.renderOrder=5; parent.add(m); return m; }; this.inside=new T.Group(); this.scene.add(this.inside);
    this.joints=links.map((l,i)=>i?put(l.hinge?new T.CylinderGeometry(0.006,0.006,0.05,10):new T.SphereGeometry(0.011,14,10),over(l.hinge?0xffb03a:0xffffff),this.inside):null); this.lines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(links.length*6),3)),new T.LineBasicMaterial({color:0xffffff,depthTest:false,transparent:true})); this.lines.renderOrder=4; this.lines.frustumCulled=false; this.inside.add(this.lines);
    this.strings=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(tendons.length*6),3)),new T.LineBasicMaterial({color:0xff4d4d,depthTest:false,transparent:true})); this.strings.renderOrder=6; this.strings.frustumCulled=false; this.scene.add(this.strings);
    this.pistons=pistons.map(()=>[0.013,0.008].map((r,k)=>{ const m=new T.Mesh(new T.CylinderGeometry(r,r,1,14),new T.MeshStandardMaterial({color:k?0xffffff:0xff8c1a,roughness:0.35,transparent:true,depthTest:false})); m.renderOrder=6-k; this.scene.add(m); return m; }));
    this.rod=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial({color:0x8ff0c0,depthTest:false,transparent:true})); this.rod.frustumCulled=false; this.rod.renderOrder=7; this.scene.add(this.rod); this.ray=new T.Raycaster();
  }
  size(w,h){ this.draw.setSize(w,h,false); this.eye.aspect=w/h; this.eye.updateProjectionMatrix(); }
  see(clear){ this.clear=clear; for (const m of this.skins){ m.transparent=clear; m.opacity=clear?0.3:1; m.depthWrite=!clear; m.needsUpdate=true; } }
  aim(x,y){ this.ray.setFromCamera({x,y},this.eye); return this.ray; }
  pick(x,y){ const h=this.aim(x,y).intersectObjects(this.solids,false)[0]; return h&&{link:h.object.userData.link,p:h.point.toArray()}; }
  onto(x,y,p){ const r=this.aim(x,y).ray,n=this.eye.getWorldDirection(new T.Vector3()).toArray(),o=r.origin.toArray(),d=r.direction.toArray(); return mad(o,d,dot(sub(p,o),n)/dot(d,n)); }
  frame(b,hot){
    const {R,O}=b.tree,c=Math.cos(this.pitch); this.eye.position.set(this.at[0]+Math.sin(this.yaw)*c*this.far,Math.max(0.05,this.at[1]+Math.sin(this.pitch)*this.far),this.at[2]-Math.cos(this.yaw)*c*this.far); this.eye.lookAt(V(this.at)); this.eye.updateMatrixWorld();
    this.bones.forEach((o,i)=>{ const k=i*9; o.matrix.set(R[k],R[k+1],R[k+2],O[i*3],R[k+3],R[k+4],R[k+5],O[i*3+1],R[k+6],R[k+7],R[k+8],O[i*3+2],0,0,0,1); o.matrixWorldNeedsUpdate=true; this.skins[i].emissive.setHex(i===hot?0x3a3a3a:0); });
    pistons.forEach((p,i)=>{ const a=b.tree.at(p.top,p.a),e=b.tree.at(p.low,p.b),d=sub(e,a),l=len(d),half=Math.min(l,p.least+0.02),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),V(norm(d))); this.pistons[i].forEach((m,k)=>{ const s=k?l:half; m.position.copy(V(mad(a,d,s/l/2))); m.quaternion.copy(q); m.scale.set(1,s,1); m.material.opacity=b.want[i]===null?0.35:1; }); });
    this.inside.visible=this.clear; const L=this.lines.geometry.attributes.position,S=this.strings.geometry.attributes.position; links.forEach((l,i)=>{ if (!i){ return; } const p=b.tree.joint(i),q=b.tree.joint(l.parent); this.joints[i].position.set(...p); if (l.hinge){ this.joints[i].quaternion.setFromUnitVectors(new T.Vector3(0,1,0),V(norm(b.tree.dir(i,l.hinge)))); } L.array.set([...p,...q],i*6); }); L.needsUpdate=true;
    tendons.forEach((t,i)=>S.array.set([...b.tree.at(0,t.a),...b.tree.at(t.thigh,t.b)],i*6)); S.needsUpdate=true; this.rod.visible=!!b.drag; if (b.drag){ const A=this.rod.geometry.attributes.position; A.array.set([...b.tree.at(b.drag.link,b.drag.at),...b.drag.to]); A.needsUpdate=true; } this.draw.render(this.scene,this.eye);
  }
}
