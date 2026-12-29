// The rubber chicken, the lock pick set and the view from the nice office's window.
// Real models and a real photo made by other people (see LICENCES.txt). assets-in/gear.py shrinks and packs them.
import * as T from 'three'
import {unpack} from './outside.js'
import {GRIM,canvas,texture} from './kit.js'
const V=T.Vector3,NECK=.243,HEAD=.372,mats={};let geo={},view
export async function loadGear(){
 const {mesh,tex}=await unpack('gear',k=>k!=='view'||!GRIM);geo=mesh;view=tex.view
 mats.chick=new T.MeshPhysicalMaterial({map:tex.chick,roughness:.42,clearcoat:.35,clearcoatRoughness:.4,envMapIntensity:.9});mats.picks=new T.MeshStandardMaterial({color:0x5a0f0f,roughness:.45});mats.steel=new T.MeshStandardMaterial({map:tex.picks,roughness:.27,metalness:.85,envMapIntensity:2.2})
 // the neck and the head each follow their own joint, blended so that the rubber bends instead of folding
 const g=geo.chicken.chick,p=g.attributes.position,ix=new Uint16Array(p.count*4),w=new Float32Array(p.count*4),ss=T.MathUtils.smoothstep
 for(let i=0;i<p.count;i++){const y=p.getY(i),n=ss(y,NECK-.03,NECK+.05),h=ss(y,HEAD-.035,HEAD+.04);ix.set([0,1,2,0],i*4);w.set([1-n,n*(1-h),n*h,0],i*4)}
 g.setAttribute('skinIndex',new T.BufferAttribute(ix,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4))
}
// the owner's bat and mallet. The mallet has its author's own colours. The bat came with none, so it is painted here: pale wood, a black grip, and rings to match the mallet.
let clubs
export async function loadClubs(){
 const {mesh}=await unpack('bats');for(const k of ['bat','mallet'])for(const m in mesh[k])mesh[k][m].computeBoundingSphere()
 const c=canvas(256,1024),y=u=>1024*(1-u);c.fillStyle='#c99a62';c.fillRect(0,0,256,1024)
 for(let i=0;i<70;i++){c.strokeStyle=i%3?'#a9793f38':'#e8c79440';c.lineWidth=1+i%4;const x=(i*37)%256;c.beginPath();c.moveTo(x,0);for(let j=0;j<=1024;j+=64)c.lineTo(x+Math.sin(j*.006+i)*5,j);c.stroke()}
 const band=(a,b,f)=>{c.fillStyle=f;c.fillRect(0,y(b),256,y(a)-y(b))};band(0,.3,'#17191d');for(let i=0;i<13;i++)band(.045+i*.0195,.05+i*.0195,'#33373f');band(.3,.312,'#c4161f');band(.62,.65,'#c4161f');band(.655,.685,'#1d4fd0')
 const std=o=>new T.MeshStandardMaterial({side:T.DoubleSide,...o});clubs={mesh,mats:{wood:std({map:texture(c),roughness:.42}),red:std({color:0xc2121c,roughness:.5}),blue:std({color:0x1c48c8,roughness:.45}),black:std({color:0x17191d,roughness:.6})}}
}
export function makeClub(k){if(!clubs)return null;const g=new T.Group;for(const m in clubs.mesh[k]){const o=new T.Mesh(clubs.mesh[k][m],clubs.mats[m]);o.castShadow=true;g.add(o)}return g}
export function makeChicken(){ // held by the legs. The neck and head hang loose.
 const g=new T.Group,root=new T.Bone,neck=new T.Bone,head=new T.Bone;neck.position.y=NECK;head.position.y=HEAD-NECK;root.add(neck);neck.add(head);g.add(root);g.userData={neck,head,body:g};if(!geo.chicken)return g
 const m=new T.SkinnedMesh(geo.chicken.chick,mats.chick);m.castShadow=true;m.frustumCulled=false;g.add(m);g.updateMatrixWorld(true);m.bind(new T.Skeleton([root,neck,head]));return g
}
export const stillChicken=()=>{const g=new T.Group;if(geo.chicken){const m=new T.Mesh(geo.chicken.chick,mats.chick);m.castShadow=true;g.add(m)}return g}
export function makeTool(k){const g=new T.Group;for(const m in geo[k]||{})g.add(new T.Mesh(geo[k][m],mats[m]));return g}
export function windowView(x){ // the photo, wrapped round the inside of a half ball, so it is right from wherever you stand
 if(!view)return null;const g=new T.SphereGeometry(9,48,32,0,Math.PI,Math.PI/6,Math.PI*2/3),m=new T.Mesh(g,new T.MeshBasicMaterial({map:view,side:T.BackSide,fog:false,toneMapped:false}));view.wrapS=view.wrapT=T.ClampToEdgeWrapping
 {const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,1-u.getX(i))}m.rotation.y=Math.PI/2;m.position.set(x,1.62,0);m.name='view';return m
}
