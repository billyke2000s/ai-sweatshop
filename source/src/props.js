// the owner's own models: the ramen, the football and the coffee machine. assets-in/props.py shrinks and packs them.
import * as T from 'three'
import {asset} from './assets.js'
import {M,GRIM} from './kit.js'
const V=T.Vector3,Q=T.Quaternion,PI=Math.PI,geos={};let rows,FPS
const keep=g=>{g.userData.keep=true;return g}
// Plain shapes in the same places, for a copy of the office that comes without the packed models.
function plain(){
 const cyl=(r,q,h,y,n=28)=>new T.CylinderGeometry(r,q,h,n).translate(0,y,0),box=(x0,y0,z0,x1,y1,z1)=>new T.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
 Object.assign(geos,{ramen_ramen:{CaseWrapper:new T.CylinderGeometry(.049,.037,.066,28,1,true).translate(0,.033,0),'LID-BOTTOM':cyl(.036,.036,.003,.002)},ramen_lid:{'LID-TOP':cyl(.048,.048,.001,.0695),'LID-SIDE':cyl(.05,.05,.003,.0675),'LID-BOTTOM':cyl(.047,.047,.001,.065)},ball:{ball:new T.IcosahedronGeometry(.115,4)},
  coffee_body:{B_3:box(-.12,0,.05,.075,.045,.31),W_3:box(-.12,.045,.05,.075,.345,.125),S_3:cyl(.055,.055,.004,.047).translate(-.028,0,.19),S_2:box(-.1,.25,.125,.055,.345,.26),R_2:box(.04,.02,.31,.05,.03,.312)},coffee_lid:{B_3:box(-.12,.345,.05,.075,.365,.26)},
  coffee_pot:{s:cyl(.056,.056,.008,.054).translate(-.028,0,.19),b:box(.02,.07,.18,.05,.15,.2),Glass:new T.CylinderGeometry(.045,.055,.11,24).translate(-.028,.112,.19)},coffee_plug:{'Material.007':box(.21,.36,-.3,.243,.388,-.296),'Material.005':box(.217,.366,-.3,.236,.382,-.283)}})
 for(const k in geos)for(const m in geos[k])keep(geos[k][m])
 const cord=Array.from({length:16},(_,i)=>{const u=i/15;return [-.1+.326*u,.015+.36*u*u*(3-2*u),.06-.343*u]}).flat();FPS=24
 rows=Array.from({length:131},(_,f)=>{const t=f/24,y=t<1.42?Math.max(0,.82-.41*t*t):.05*Math.max(0,Math.sin((t-1.42)*9))*Math.exp(-(t-1.42)*4),tip=.12*Math.sin(t*14)*Math.exp(-t*1.6)*(1-f/130),part=[0,y,0,0,0,Math.sin(tip/2),Math.cos(tip/2)];return [...part,0,0,0,0,0,0,1,0,0,0,0,0,0,1,...cord.map((v,i)=>i%3===1?v+y*(1-Math.floor(i/3)/15):v)]})
 const std=(color,roughness)=>new T.MeshStandardMaterial({vertexColors:true,color,roughness});M.ramenCase=std(0xc4452d,.45);M.ramenTop=std(0xe9ddc4,.4);M.ball=std(0xf1f1ec,.6)
}
export async function loadProps(){
 const buf=await asset('props').catch(()=>null);if(!buf)return plain()
 const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),at=4+n;rows=h.coffee.rows;FPS=h.coffee.fps
 for(const k in h.mesh){geos[k]={};for(const m in h.mesh[k]){const [o,v,i]=h.mesh[k][m],s=at+o,g=new T.BufferGeometry,take=(C,off,len)=>new C(buf.slice(s+off,s+off+len*C.BYTES_PER_ELEMENT)),nn=take(Int16Array,v*20,v*3)
  g.setAttribute('position',new T.BufferAttribute(take(Float32Array,0,v*3),3));g.setAttribute('uv',new T.BufferAttribute(take(Float32Array,v*12,v*2),2));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(nn,x=>x/32767),3));g.setIndex(new T.BufferAttribute(take(Uint16Array,v*26,i),1));geos[k][m]=keep(g)}}
 const tex={};await Promise.all(Object.entries(h.tex).map(async([k,[o,l]])=>{const url=URL.createObjectURL(new Blob([new Uint8Array(buf,at+o,l)],{type:'image/jpeg'})),im=new Image;await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('Bad picture: '+k));im.src=url});URL.revokeObjectURL(url);const t=tex[k]=new T.Texture(im);t.anisotropy=8;if(!/_/.test(k)||k==='ramen_case'||k==='ramen_top')t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true}))
 const std=o=>new T.MeshStandardMaterial(o)
 M.ramenCase=std({vertexColors:true,map:tex.ramen_case,normalMap:tex.ramen_case_n,roughness:.38});M.ramenTop=std({vertexColors:true,map:tex.ramen_top,roughness:.34});M.ball=std({vertexColors:true,map:tex.ball,normalMap:tex.ball_n,roughnessMap:tex.ball_orm,roughness:1})
}
const NOODLE=[0xf1d58a,0xe8c674,0xf6e0a0]
export function ramen(b,x,y,z,k,open){ // a cup of Shin, sealed or being eaten
 b.at(x,y,z,k*2.4,()=>{const R=geos.ramen_ramen,L=geos.ramen_lid,put=(g,mat,c=0xffffff)=>b.geo(g,0,0,0,1,1,1,c,mat)
  put(R.CaseWrapper,'ramenCase');put(R['LID-BOTTOM'],'satin',open?0xe9e2d2:0x8f1113)
  if(!open){put(L['LID-TOP'],'ramenTop');put(L['LID-SIDE'],'satin',0xb5181a);put(L['LID-BOTTOM'],'satin',0x8f1113);return}
  b.cyl(0,.052,0,.088,.003,0xb4491d,'gloss',0,0,0,24);for(let i=0;i<9;i++){const a=i*2.3,q=.004+i%4*.005;b.geo(cache['n'+i%3]??=keep(new T.TorusGeometry(.016+i%3*.006,.0028,5,16)),Math.cos(a)*q,.0545+i%3*.0016,Math.sin(a)*q,1,1,1,NOODLE[i%3],'gloss',PI/2+Math.sin(i*5)*.16,Math.cos(i*3)*.14)}
  for(let i=0;i<7;i++)b.box(Math.cos(i*1.9)*.026,.0588,Math.sin(i*1.9)*.026,.007,.002,.007,i%3?0x4f8a3a:0xd9572b,'satin',0,i)
  for(const s of [0,1])b.rod([-.012+s*.012,.05,.004],[.062+s*.016,.158,-.052-s*.004],.0055,0xb98f55,'satin')})
}
const cache={}
export function football(b,x,y,z){b.geo(Object.values(geos.ball)[0],x,y,z,1,1,1,0xffffff,'ball')}

// ---------- the coffee machine ----------
const SEG=16,LIFT=1.25,PRE=.6,END=130;export const COFFEE={h:.4,box:[-.115,.2,.05,.2,.4,.3]}
let mats
export class Coffee{ // at rest it is an ordinary thing you can knock about. Its lead really is plugged in.
 constructor(room,b,x,y,z,ry,counter){
  mats??=(()=>{const s=o=>new T.MeshStandardMaterial(o),blk=s({color:0x15171a,roughness:.42}),steel=s({color:GRIM?0xb9b4a6:0xd3d7dc,roughness:.3,metalness:.72}),dk=s({color:0x08090a,roughness:.6});return {B_3:blk,W_3:steel,S_3:dk,S_2:s({color:0x7d8288,roughness:.35,metalness:.6}),R_2:s({color:0xff2a1c,emissive:0xff2a1c,emissiveIntensity:1.6}),s:blk,b:blk,Glass:s({color:0x2a1509,roughness:.06,transparent:true,opacity:.82}),plug:blk,plate:s({color:0xe6e2d6,roughness:.5}),cord:s({color:0x1b1c1f,roughness:.6})}})()
  this.counter=counter;this.outer=new T.Group;this.body=new T.Group;this.lid=new T.Group;this.pot=new T.Group;this.outer.add(this.body);this.body.add(this.lid,this.pot)
  const add=(to,k)=>{for(const m in geos[k]){const q=new T.Mesh(geos[k][m],mats[m]);q.castShadow=q.receiveShadow=m!=='Glass';to.add(q)}};add(this.body,'coffee_body');add(this.lid,'coffee_lid');add(this.pot,'coffee_pot')
  // the lead, the plug and the socket belong to the wall, not to the machine
  this.wall=new T.Group;this.wall.position.set(x,y,z);this.wall.rotation.y=ry;room.add(this.wall);const pg=geos.coffee_plug,plate=new T.Mesh(pg['Material.007'],mats.plate);this.plug=new T.Group;this.plugIn=new T.Mesh(pg['Material.005'],mats.plug);this.plug.add(this.plugIn);this.wall.add(plate,this.plug)
  const E=rows[END];this.rest=Array.from({length:SEG},(_,i)=>new V(E[21+i*3],E[22+i*3],E[23+i*3]));this.home0=this.rest[0].clone();this.socket=this.rest[SEG-1].clone();this.plugIn.position.copy(this.socket).negate();this.len=this.rest.slice(1).map((p,i)=>p.distanceTo(this.rest[i])*1.04);this.full=this.len.reduce((a,v)=>a+v,0)
  this.p=this.rest.map(v=>v.clone());this.o=this.rest.map(v=>v.clone());this.plugged=true;this.still=9
  this.N=34;this.S=6;const g=this.geo=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.N*this.S*3),3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.N*this.S*3),3).setUsage(T.DynamicDrawUsage))
  const ix=[];for(let i=0;i<this.N-1;i++)for(let j=0;j<this.S;j++){const a=i*this.S+j,c=i*this.S+(j+1)%this.S;ix.push(a,c,a+this.S,c,c+this.S,a+this.S)}g.setIndex(ix);this.cord=new T.Mesh(g,mats.cord);this.cord.castShadow=true;this.cord.frustumCulled=false;this.wall.add(this.cord);this.curve=new T.CatmullRomCurve3(this.p);this.pose(END);this.drawCord()
 }
 pose(f){ // a frame of the drop
  const i=Math.min(END-1,Math.floor(f)),u=Math.min(1,f-i),A=rows[i],B=rows[i+1],L=k=>A[k]+(B[k]-A[k])*u
  ;[this.body,this.lid,this.pot].forEach((g,n)=>{const k=n*7;g.position.set(L(k),L(k+1),L(k+2));g.quaternion.set(A[k+3],A[k+4],A[k+5],A[k+6]).slerp(q0.set(B[k+3],B[k+4],B[k+5],B[k+6]),u)});return j=>w0.set(L(21+j*3),L(22+j*3),L(23+j*3))
 }
 deliver(sound){this.t=-PRE;this.plugged=true;this.plug.position.copy(this.socket);this.plug.quaternion.identity();this.sound=sound;this.hit=0}
 fall(dt){ // lowered through the ceiling on its lead, then dropped the way the owner's animation drops it. True once it has settled.
  this.t+=dt;const f=Math.max(0,this.t)*FPS*1.12,at=this.pose(Math.min(END,f)),k=this.t<0?-this.t/PRE:0,up=LIFT*k*k;this.body.position.y+=up
  for(let i=0;i<SEG;i++){this.p[i].copy(at(i));this.p[i].y+=up*(1-i/(SEG-1))**1.6;this.o[i].copy(this.p[i])}
  for(const [n,when,kind] of [[1,34,'land'],[2,41,'lid'],[3,119,'settle']])if(this.hit<n&&f>=when){this.hit=n;this.sound?.(kind)}
  this.drawCord();return f>=END
 }
 reset(){this.pose(END);this.plugged=true;this.still=9;for(let i=0;i<SEG;i++){this.p[i].copy(this.rest[i]);this.o[i].copy(this.rest[i])}this.plug.position.copy(this.socket);this.plug.quaternion.identity();this.drawCord()}
 lead(dt,moved,popped){ // knocked about: the lead swings, goes tight, and in the end the plug comes out
  this.outer.updateWorldMatrix(true,false);const s=this.wall.worldToLocal(this.outer.localToWorld(w1.copy(this.home0)));if(!moved&&this.still>2.5)return;const far=s.distanceTo(this.p[0]);this.still=far>.0015||!moved&&this.plugged?0:this.still+dt;if(moved&&this.still>2.5)return
  const h=Math.min(.02,dt)
  for(let i=1;i<SEG;i++){const p=this.p[i],o=this.o[i];w0.subVectors(p,o).multiplyScalar(.975);o.copy(p);p.add(w0);p.y-=9.8*h*h}
  if(this.plugged&&s.distanceTo(this.socket)>this.full*.985){this.plugged=false;popped(this.wall.localToWorld(w2.copy(this.socket)))}
  const [x0,x1,z1,drop]=this.counter
  for(let n=0;n<14;n++){this.p[0].copy(s);if(this.plugged)this.p[SEG-1].copy(this.socket)
   for(let i=0;i<SEG-1;i++){const a=this.p[i],b=this.p[i+1],d=w0.subVectors(b,a),l=d.length()||1e-5;d.multiplyScalar((l-this.len[i])/l*.5);if(i)a.add(d);else b.addScaledVector(d,-1);if(i<SEG-2||!this.plugged)b.sub(d)}
   for(let i=1;i<SEG;i++){const p=this.p[i],on=p.x>x0&&p.x<x1&&p.z<z1,fl=on&&p.y>-.12?.004:.004-drop;if(p.y<fl){p.y=fl;this.o[i].x+=(p.x-this.o[i].x)*.3;this.o[i].z+=(p.z-this.o[i].z)*.3}if(p.z<-.312)p.z=-.312}}
  if(!this.plugged){const e=this.p[SEG-1];this.plug.position.copy(e);w0.subVectors(e,this.p[SEG-2]).normalize();this.plug.quaternion.setFromUnitVectors(w2.set(0,0,-1),w0)}
  this.drawCord()
 }
 drawCord(){const P=this.geo.attributes.position,N=this.geo.attributes.normal,n=this.N,S=this.S;let u=w3.set(0,1,0)
  for(let i=0;i<n;i++){this.curve.getPoint(i/(n-1),c0);this.curve.getTangent(i/(n-1),c1);u.addScaledVector(c1,-u.dot(c1));if(u.lengthSq()<1e-5)u.set(1,0,0).addScaledVector(c1,-c1.x);u.normalize();c2.crossVectors(c1,u);for(let j=0;j<S;j++){const a=j/S*2*PI,x=Math.cos(a),y=Math.sin(a),k=i*S+j,nx=u.x*x+c2.x*y,ny=u.y*x+c2.y*y,nz=u.z*x+c2.z*y;N.setXYZ(k,nx,ny,nz);P.setXYZ(k,c0.x+nx*.0042,c0.y+ny*.0042,c0.z+nz*.0042)}}P.needsUpdate=N.needsUpdate=true}
}
const q0=new Q,w0=new V,w1=new V,w2=new V,w3=new V,c0=new V,c1=new V,c2=new V
