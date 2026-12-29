// The brass bell over the desk of anybody with a job. It hangs still while they work. When they are done it glows and swings until you go and see them.
// main.js decides who has one and which are ringing. The model is packed by source/tools/bell.py into assets/bell.js.
import * as T from 'three'
import {unpack} from './outside.js'
const V=T.Vector3,N=64,UP=3,HANG=2.36,Z=-.12,calm=matchMedia('(prefers-reduced-motion:reduce)').matches
let geo=null
export async function loadBells(){geo=(await unpack('bell')).mesh.bell}
export class Bells{
 constructor(scene){
  this.t=0;this.sets=[];if(!geo)return
  const rod=new T.CylinderGeometry(.007,.007,UP-HANG+.012,8).translate(0,(UP-HANG)/2-.006,0),std=o=>new T.MeshStandardMaterial({metalness:.8,roughness:.3,...o}),put=(g,m)=>{const q=new T.InstancedMesh(g,m,N);q.count=0;q.frustumCulled=false;q.visible=false;q.castShadow=false;scene.add(q);return q}
  const iron=std({color:0x3a3530,roughness:.5});this.rods=put(rod,iron)
  for(const m of [std({color:0xb58a3a}),std({color:0xffc04a,emissive:0xff9d1c,emissiveIntensity:.75})])this.sets.push({bell:put(geo.bell,m),clapper:put(geo.clapper,iron),n:0})
 }
 step(dt,desks,ringing){ // desks: the ones to draw. ringing: says if this one is done
  if(!geo)return;this.t+=dt;let n=0;for(const s of this.sets)s.n=0
  for(const D of desks){
   if(n>=N)break;const on=ringing(D.worker.id),s=this.sets[on?1:0],t=this.t*8.2+D.index*1.7,k=calm?.08:.42*(.55+.45*Math.sin(this.t*1.1+D.index))
   p.set(0,HANG,Z);D.frame.localToWorld(p);D.frame.getWorldQuaternion(q);this.rods.setMatrixAt(n++,m.compose(p,q,one))
   s.bell.setMatrixAt(s.n,m.compose(p,w.copy(q).multiply(r.setFromAxisAngle(ax,on?Math.sin(t)*k:0)),one))
   s.clapper.setMatrixAt(s.n++,m.compose(p,w.copy(q).multiply(r.setFromAxisAngle(ax,on?Math.sin(t-.9)*k*1.25:0)),one))
  }
  const show=(o,c)=>{o.count=c;o.visible=c>0;if(c)o.instanceMatrix.needsUpdate=true};show(this.rods,n);for(const s of this.sets){show(s.bell,s.n);show(s.clapper,s.n)}
 }
}
const p=new V,q=new T.Quaternion,w=new T.Quaternion,r=new T.Quaternion,m=new T.Matrix4,one=new V(1,1,1),ax=new V(0,0,1)
