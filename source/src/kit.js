// Materials, textures and a small builder that merges static shapes per room.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export const COL={wall:0xdfe3e9,wall2:0xd5dae3,ink:0x232a37,steel:0x4a566c,pale:0xb9c3d1,cubicle:0x64748b,cubicle2:0x7b8a9f,oak:0xc79a6b,walnut:0x6d4a34,black:0x14171d,white:0xf5f6f8,sky:0x9ab3d6}
// Working conditions. The nice office is still here: switch it in the menu.
let mood='sweatshop';try{mood=JSON.parse(localStorage.getItem('obskyra.mood'))||mood}catch{}
export const GRIM=mood!=='nice'
if(GRIM)Object.assign(COL,{wall:0xa39c86,wall2:0x7d7664,ink:0x2b2825,steel:0x5e584e,pale:0x8a8473,cubicle:0x7a6548,cubicle2:0x8a7455,oak:0x8d7350,walnut:0x57432f,white:0xaea792})
export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
let aniso=4;export const setAniso=v=>aniso=v
export function texture(ctx,repeat){const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping}return t}
function rnd(seed){let s=seed;return()=>(s=(s*16807)%2147483647)/2147483647}
function noisy(w,h,base,amp,seed=7,extra){
 const c=canvas(w,h),r=rnd(seed);c.fillStyle=base;c.fillRect(0,0,w,h);extra?.(c,r)
 const im=c.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){const n=(r()-.5)*amp;im.data[i]+=n;im.data[i+1]+=n;im.data[i+2]+=n}
 c.putImageData(im,0,0);return c
}
const std=o=>new T.MeshStandardMaterial(o)
export const M={}
// Glass writes its depth on purpose: shade.js reads it, and without it the corner shading behind a window is painted on top of the window.
export function makeMaterials(){
 const vinyl=noisy(512,512,'#c9ced6',9,11,(c,r)=>{for(let i=0;i<1400;i++){c.fillStyle=['#adb5c0','#dde1e6','#b9c0ca'][i%3];c.fillRect(r()*512,r()*512,1+r()*2.5,1+r()*2.5)}c.strokeStyle='#a3abb8';c.lineWidth=1.5;for(let i=0;i<=2;i++){c.strokeRect(i*256,-2,256,520);c.strokeRect(-2,i*256,520,256)}})
 const carpet=(a,b,s)=>noisy(512,512,a,34,s,(c,r)=>{for(let y=0;y<2;y++)for(let x=0;x<2;x++){c.fillStyle=(x+y)%2?a:b;c.fillRect(x*256,y*256,256,256)}c.globalAlpha=.16;for(let i=0;i<900;i++){c.fillStyle=i%2?'#000':'#fff';const v=r()>.5;c.fillRect(r()*512,r()*512,v?2:18,v?18:2)}c.globalAlpha=1})
 const wood=noisy(512,512,'#a87b54',10,5,(c,r)=>{for(let i=0;i<8;i++){const l=44+r()*13;c.fillStyle=`hsl(27 34% ${l}%)`;c.fillRect(0,i*64,512,64);c.globalAlpha=.14;for(let k=0;k<26;k++){c.fillStyle=k%2?'#3b2413':'#e6c39b';c.fillRect(r()*400-60,i*64+r()*62,120+r()*320,1+r()*1.4)}c.globalAlpha=1;c.fillStyle='#4a3020';c.fillRect(0,i*64,512,1.5);c.fillRect((i*197)%512,i*64,1.5,64)}})
 const rubber=noisy(256,256,'#3c434d',14,3,(c,r)=>{for(let i=0;i<500;i++){c.fillStyle=['#56606d','#2b3038','#7b8794'][i%3];c.beginPath();c.arc(r()*256,r()*256,1+r()*2,0,7);c.fill()}})
 const tile=noisy(256,256,'#e8ebef',8,9,(c,r)=>{for(let i=0;i<700;i++){c.fillStyle='#cdd3da';c.fillRect(r()*256,r()*256,1.6,1.6)}c.strokeStyle='#aab3bf';c.lineWidth=5;c.strokeRect(0,0,256,256);c.strokeStyle='#f6f8fa';c.lineWidth=1.5;c.strokeRect(4,4,248,248)})
 const cloth=noisy(128,128,'#ffffff',26,13)
 const map=(c,x)=>{const t=texture(c,true);t.userData={size:x};return t}
 const grime=(c,r,w,h,n)=>{for(let i=0;i<n;i++){const x=r()*w,y=r()*h,q=30+r()*w*.27,g=c.createRadialGradient(x,y,q*.2,x,y,q),k=['60,42,20','35,34,28','78,66,30'][i%3];g.addColorStop(0,`rgba(${k},${.08+r()*.13})`);g.addColorStop(.6,`rgba(${k},${.05+r()*.07})`);g.addColorStop(1,`rgba(${k},0)`);c.fillStyle=g;c.fillRect(0,0,w,h)}}
 const concrete=(a,sd)=>noisy(512,512,a,24,sd,(c,r)=>{grime(c,r,512,512,16);c.strokeStyle='rgba(20,18,14,.5)';for(let i=0;i<7;i++){c.lineWidth=.6+r()*1.3;c.beginPath();let x=r()*512,y=r()*512;c.moveTo(x,y);for(let k=0;k<9;k++){x+=(r()-.5)*70;y+=(r()-.3)*50;c.lineTo(x,y)}c.stroke()}})
 const plaster=noisy(512,512,'#e6e2d6',18,31,(c,r)=>{grime(c,r,512,512,12);for(let i=0;i<16;i++){const x=r()*512,l=40+r()*170,g=c.createLinearGradient(0,222,0,222+l);g.addColorStop(0,'rgba(70,50,20,.34)');g.addColorStop(1,'rgba(70,50,20,0)');c.fillStyle=g;c.fillRect(x,222,2+r()*9,l)}for(let i=0;i<5;i++){const x=r()*512,y=r()*512;c.fillStyle=`rgba(${i%2?'150,142,126':'214,208,193'},.55)`;for(let k=0;k<26;k++){const a=r()*7,q=r()*r()*34;c.beginPath();c.ellipse(x+Math.cos(a)*q*1.5,y+Math.sin(a)*q,2+r()*9,1+r()*6,r()*3,0,7);c.fill()}}})
 const badtile=noisy(512,512,'#a29b87',14,33,(c,r)=>{for(let y=0;y<2;y++)for(let x=0;x<2;x++){c.fillStyle=['#a59e8a','#98917d','#aaa28c','#8d8571'][x+2*y];c.fillRect(x*256,y*256,256,256)}grime(c,r,512,512,9);c.strokeStyle='#5d574a';c.lineWidth=7;for(let y=0;y<2;y++)for(let x=0;x<2;x++)c.strokeRect(x*256,y*256,256,256)})
 Object.assign(M,{
  matte:std({vertexColors:true,roughness:.88}),satin:std({vertexColors:true,roughness:.5}),gloss:std({vertexColors:true,roughness:.22}),
  metal:std({vertexColors:true,roughness:.34,metalness:.75}),cloth:std({vertexColors:true,roughness:.96,map:map(cloth,.35)}),
  skin:std({vertexColors:true,roughness:.36,bumpMap:map(noisy(128,128,'#808080',4,17,(c,r)=>{for(let i=0;i<150;i++){const x=r()*128,y=r()*128,q=c.createRadialGradient(x,y,.4,x,y,3.4);q.addColorStop(0,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(x-4,y-4,8,8)}}),0),bumpScale:1.1}),
  glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  vinyl:std({map:map(vinyl,1.2),roughness:.36,envMapIntensity:.8}),wood:std({map:map(wood,1.6),roughness:.5}),rubber:std({map:map(rubber,.9),roughness:.85}),
  carpetA:std({map:map(carpet('#59636f','#525c69',21),1),roughness:1}),carpetB:std({map:map(carpet('#6b6478','#645d72',22),1),roughness:1}),carpetC:std({map:map(carpet('#54706e','#4d6967',23),1),roughness:1}),carpetD:std({map:map(carpet('#746a5e','#6d6357',24),1),roughness:1}),
  tile:std({map:map(tile,.6),roughness:.95,emissive:0xdfe6f0,emissiveIntensity:.24}),
  glass:new T.MeshPhysicalMaterial({color:0xcfe0ee,transparent:true,opacity:.13,roughness:.04,metalness:0,envMapIntensity:1.6,side:T.DoubleSide}),
  plaster:std({vertexColors:true,map:map(plaster,5.3),roughness:.95}),glowA:new T.MeshBasicMaterial({color:0xfff0c4}),glowB:new T.MeshBasicMaterial({color:0xfff0c4}),
  frost:std({color:0xeaf2fb,transparent:true,opacity:.75,roughness:.5})})
 if(GRIM){
  M.vinyl=std({map:map(concrete('#6f6b61',41),4.3),roughness:.8});M.wood=std({map:map(concrete('#5d574d',42),4.1),roughness:.9});M.rubber=std({map:map(concrete('#59564f',43),3.7),roughness:.9})
  ;['#67604f','#5f5c54','#5c6156','#665a4b'].forEach((c,i)=>M['carpet'+'ABCD'[i]]=std({map:map(concrete(c,44+i),4.7),roughness:.97}))
  M.tile=std({map:map(badtile,1.2),roughness:1,emissive:0x3a3426,emissiveIntensity:.35});M.glass.color.set(0xb3ab8c);M.glass.opacity=.24;M.glass.roughness=.35;M.frost.color.set(0x8d8770)
 }
 const sh=canvas(128,128),g=sh.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(8,12,24,.62)');g.addColorStop(.5,'rgba(8,12,24,.3)');g.addColorStop(1,'rgba(8,12,24,0)');sh.fillStyle=g;sh.fillRect(0,0,128,128)
 M.shade=new T.MeshBasicMaterial({map:texture(sh),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
const keep=g=>{g.userData.keep=true;return g},cache={},U=new T.BoxGeometry,cyl=n=>cache['c'+n]??=new T.CylinderGeometry(.5,.5,1,n),ball=cache.ball=new T.SphereGeometry(.5,14,10)
export class Builder{
 constructor(parent){this.g=new T.Group;parent?.add(this.g);this.bins={};this.m=new T.Matrix4;this.stack=[];this.dummy=new T.Object3D}
 at(x,y,z,ry,fn){this.stack.push(this.m.clone());this.m.multiply(new T.Matrix4().makeRotationY(ry||0).setPosition(x,y,z));fn();this.m=this.stack.pop()}
 geo(geo,x,y,z,sx,sy,sz,color,mat='matte',rx=0,ry=0,rz=0){
  const o=this.dummy;o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix()
  let q=geo.index?geo.toNonIndexed():geo.clone();q.applyMatrix4(o.matrix).applyMatrix4(this.m)
  const n=q.attributes.position.count,c=new Float32Array(n*3),k=new T.Color(color??0xffffff);for(let i=0;i<n;i++){c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}
  q.setAttribute('color',new T.BufferAttribute(c,3));for(const a in q.attributes)if(!['position','normal','uv','color'].includes(a))q.deleteAttribute(a)
  const size=M[mat].map?.userData?.size;if(size)project(q,size)
  ;(this.bins[mat]??=[]).push(q)
 }
 // Draw something that is not fixed down. Whatever fn draws becomes one object
 // with its own weight. The physics engine takes it from there.
 loose(o,fn){
  const keepBins=this.bins,keepM=this.m,keepStack=this.stack;this.bins={};this.m=new T.Matrix4;this.stack=[];this.inLoose=true;fn?.();const mine=this.bins;this.bins=keepBins;this.m=keepM;this.stack=keepStack;this.inLoose=false
  const box=new T.Box3;if(o.box){const [x,y,z,w,h,d]=o.box;box.setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,d))}else for(const k in mine)for(const g of mine[k]){g.computeBoundingBox();box.union(g.boundingBox)}
  const c=box.getCenter(new T.Vector3),size=box.getSize(new T.Vector3)
  const parts=Object.entries(mine).map(([mat,gs])=>{const geo=mergeGeometries(gs);gs.forEach(g=>g.dispose());geo.translate(-c.x,-c.y,-c.z);const a=geo.attributes.position.array,q=geo.attributes.color.array;let h=0;for(let i=0;i<a.length;i+=3)h+=a[i]*1.7+a[i+1]*a[i+1]*3.1+a[i+2]*a[i]*5.3+q[i]*.7+q[i+1]*1.3+q[i+2]*2.9;return {mat,geo,key:a.length+':'+h.toFixed(1)}})
  const p={...o,c,size,parts,local:this.m.clone().multiply(new T.Matrix4().makeTranslation(c.x,c.y,c.z))};(this.props??=[]).push(p);return p
 }
 box(x,y,z,w,h,d,color,mat,rx,ry,rz){this.geo(U,x,y,z,w,h,d,color,mat,rx,ry,rz)}
 soft(x,y,z,w,h,d,color,mat='satin',r=.02,rx=0,ry=0,rz=0){const k=[w,h,d,r].map(v=>v.toFixed(3)).join();this.geo(cache[k]??=new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.01,h/2.01,d/2.01)),x,y,z,1,1,1,color,mat,rx,ry,rz)}
 cyl(x,y,z,d,h,color,mat='satin',rx=0,ry=0,rz=0,n=18,d2){if(d2!==undefined){const k='t'+[d,d2,n].join();this.geo(cache[k]??=new T.CylinderGeometry(d2/2,d/2,1,n),x,y,z,1,h,1,color,mat,rx,ry,rz)}else this.geo(cyl(n),x,y,z,d,h,d,color,mat,rx,ry,rz)}
 ball(x,y,z,w,h,d,color,mat='satin',rx=0,ry=0,rz=0){this.geo(ball,x,y,z,w,h,d,color,mat,rx,ry,rz)}
 rod(p,q,w,color,mat='metal'){const u=new T.Vector3(...p),v=new T.Vector3(...q).sub(u),e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));u.addScaledVector(v,.5);this.geo(cyl(10),u.x,u.y,u.z,w,v.length(),w,color,mat,e.x,e.y,e.z)}
 shade(x,z,w,d,y=.006){if(this.inLoose)return;const m=new T.Mesh(cache.pl??=keep(new T.PlaneGeometry().rotateX(-Math.PI/2)),M.shade);m.matrixAutoUpdate=false;const o=this.dummy;o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.set(w,1,d);o.updateMatrix();m.matrix.multiplyMatrices(this.m,o.matrix);m.renderOrder=1;this.g.add(m)}
 done(shadows=true){for(const k in this.bins){const geo=mergeGeometries(this.bins[k]);this.bins[k].forEach(b=>b.dispose());const m=new T.Mesh(geo,M[k]);const light=['glow','glowA','glowB','glass','frost'].includes(k);m.castShadow=shadows&&!light&&k!=='tile';m.receiveShadow=!light;if(k==='glass')m.renderOrder=3;m.matrixAutoUpdate=false;this.g.add(m)}this.bins={};return this.g}
}
function project(g,size){ // box-projected texture coordinates in metres
 const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv
 for(let i=0;i<p.count;i++){const X=Math.abs(n.getX(i)),Y=Math.abs(n.getY(i)),Z=Math.abs(n.getZ(i));if(Y>=X&&Y>=Z)u.setXY(i,p.getX(i)/size,p.getZ(i)/size);else if(X>Z)u.setXY(i,p.getZ(i)/size,p.getY(i)/size);else u.setXY(i,p.getX(i)/size,p.getY(i)/size)}
}
export const HEAD='"Barlow Condensed",sans-serif',BODY='Barlow,sans-serif'
export function fit(c,text,max,size,font,min=12){text=String(text);do{c.font=`600 ${size}px ${font}`;if(c.measureText(text).width<=max)return text;size-=2}while(size>min);while(text.length>1&&c.measureText(text+'…').width>max)text=text.slice(0,-1);return text.trimEnd()+'…'}
export class Sign{ // a flat panel whose text can change
 constructor(parent,x,y,z,w,h,ry=0,opt={}){
  this.w=w;this.h=h;this.opt=opt;this.px=opt.px||320;this.c=canvas(Math.round(w*this.px),Math.round(h*this.px));this.t=texture(this.c)
  this.mesh=new T.Mesh(cache.sign??=keep(new T.PlaneGeometry()),opt.lit?new T.MeshStandardMaterial({map:this.t,roughness:.6}):new T.MeshBasicMaterial({map:this.t,toneMapped:false}))
  this.mesh.position.set(x,y,z);this.mesh.rotation.y=ry;this.mesh.scale.set(w,h,1);parent.add(this.mesh)
 }
 set(line,sub='',color=GRIM?'#d99a3c':'#ffb454',bg=GRIM?'#24211d':'#202734'){
  const key=[line,sub,color,bg].join('|');if(key===this.key)return;this.key=key
  const c=this.c,W=c.canvas.width,H=c.canvas.height;c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=color;c.fillRect(0,0,Math.max(4,H*.05),H)
  if(this.opt.mid){c.fillStyle=bg;c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';line=fit(c,line,W*.9,H*.62,HEAD);c.fillText(line,W/2,H*.54);this.t.needsUpdate=true;return}
  c.textAlign='left';c.textBaseline='middle';const pad=H*.17,max=W-pad*1.8
  if(sub){c.fillStyle='#fff';line=fit(c,line,max,H*.46,HEAD);c.fillText(line,pad,H*.35);c.fillStyle='#c4cfdf';sub=fit(c,sub,max,H*.27,BODY,H*.13);c.fillText(sub,pad,H*.74)}
  else{c.fillStyle='#fff';line=fit(c,line,max,H*.62,HEAD);c.fillText(line,pad,H*.54)}
  this.t.needsUpdate=true
 }
 dispose(){this.t.dispose();this.mesh.material.dispose()}
}
