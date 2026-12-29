// Turns motion-captured people getting off the floor into movements for the office's own people.
// Usage: node source/tools/getup.mjs <folder with 140_01.bvh and the others>       Writes assets/getup.js
// The recordings are subject 140 of the Carnegie Mellon database, free to use. The .bvh versions are Bruce Hahne's:
// https://github.com/una-dinosauria/cmu-mocap/tree/master/data/140
import {readFileSync,writeFileSync} from 'fs';import * as T from 'three'
const from=process.argv[2],home=new URL('../../assets/',import.meta.url),V=T.Vector3,Q=T.Quaternion,D=Math.PI/180
// which recording, the seconds worth keeping, and how much quicker to play it
// each stops at its tallest, before the actor crouches ready for the next take
const TAKES={back_1:['140_08',.4,5.65,1],back_2:['140_09',.3,4.95,1],front_1:['140_01',1.5,5,.9],front_2:['140_02',.9,5.55,1],side_1:['140_03',.7,6.3,1.05],side_2:['140_04',1.4,7.1,1.05]},FPS=20
function readBvh(f){
 const t=readFileSync(f,'utf8').split(/\s+/),joints=[];let i=0,up=[],j=null
 while(t[i]!=='MOTION'){
  const w=t[i++];if(w==='ROOT'||w==='JOINT'){j={n:t[i++],up:up.at(-1),ch:[]};joints.push(j)}else if(w==='End'){j={n:'end',end:true,up:up.at(-1)};i++}
  else if(w==='{')up.push(j);else if(w==='}')up.pop();else if(w==='OFFSET'){j.o=new V(+t[i],+t[i+1],+t[i+2]);i+=3}else if(w==='CHANNELS'){const n=+t[i++];j.ch=t.slice(i,i+n);i+=n}}
 const n=+t[i+2],dt=+t[i+5];i+=6;const width=joints.reduce((s,q)=>s+q.ch.length,0),all=t.slice(i,i+n*width).map(Number)
 return {n,dt,pose(f){let k=f*width;const P={};for(const q of joints){const p=q.o.clone(),r=new Q;for(const c of q.ch){const v=all[k++];if(c[1]==='p')p['XYZ'.includes(c[0])?c[0].toLowerCase():'x']=v;else r.multiply(new Q().setFromAxisAngle(new V(+(c[0]==='X'),+(c[0]==='Y'),+(c[0]==='Z')),v*D))}
  const u=q.up&&P[q.up.n];P[q.n]=u?{p:p.applyQuaternion(u.r).add(u.p),r:u.r.clone().multiply(r)}:{p,r}}return P}}
}
function readBody(model){
 const b=Buffer.from(readFileSync(new URL(model+'.js',home),'utf8').match(/__asset\("[^"]+","([^"]+)"/)[1],'base64'),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())
 const o=j.nodes.map(n=>{const g=new T.Object3D;g.name=n.name;if(n.translation)g.position.fromArray(n.translation);if(n.rotation)g.quaternion.fromArray(n.rotation).normalize();if(n.scale)g.scale.fromArray(n.scale);return g})
 j.nodes.forEach((n,i)=>n.children?.forEach(c=>o[i].add(o[c])));const root=new T.Object3D;for(const i of j.scenes[0].nodes)root.add(o[i]);root.updateMatrixWorld(true);return {root,b:n=>o.find(x=>x.name===(n?'Bip01 '+n:'Bip01'))}
}
// ours, theirs, and for arms and legs the next joint along on each, to line the two resting poses up
const MAP=[['','Hips'],['Spine','LowerBack'],['Spine1','Spine'],['Spine2','Spine1'],['Neck','Neck1'],['Head','Head']]
for(const [a,b] of [['L','Left'],['R','Right']])MAP.push([a+' Clavicle',b+'Shoulder'],[a+' UpperArm',b+'Arm',a+' Forearm',b+'ForeArm'],[a+' Forearm',b+'ForeArm',a+' Hand',b+'Hand'],[a+' Hand',b+'Hand',a+' Finger2',b+'HandIndex1'],
 [a+' Thigh',b+'UpLeg',a+' Calf',b+'Leg'],[a+' Calf',b+'Leg',a+' Foot',b+'Foot'],[a+' Foot',b+'Foot'],[a+' Toe0',b+'ToeBase'])
const TOUCH=[['',.1],['Spine2',.12],['Head',.09],['L Foot',.085],['R Foot',.085],['L Toe0',.005],['R Toe0',.005],['L Hand',.03],['R Hand',.03],['L Finger2',.02],['R Finger2',.02],['L Calf',.055],['R Calf',.055],['L Forearm',.045],['R Forearm',.045],['L UpperArm',.07],['R UpperArm',.07]]
const wp=o=>o.getWorldPosition(new V),wq=o=>o.getWorldQuaternion(new Q)
export function convert(file,model,[t0,t1,quick]){
 const S=readBvh(file),B=readBody(model),rest=S.pose(0),k=wp(B.b('')).y/(rest.Hips.p.y-Math.min(rest.LeftToeBase.p.y,rest.RightToeBase.p.y)+.3)
 const bones=MAP.map(([n,m,n2,m2])=>{const o=B.b(n),q=wq(o);if(n2)q.premultiply(new Q().setFromUnitVectors(wp(B.b(n2)).sub(wp(o)).normalize(),rest[m2].p.clone().sub(rest[m].p).normalize()));return {o,m,n,q,back:rest[m].r.clone().invert()}})
 const a=Math.max(1,Math.round(t0/S.dt)),z=Math.min(S.n-1,Math.round(t1/S.dt)),len=(z-a)*S.dt/quick,N=Math.round(len*FPS)+1
 const end=S.pose(z),f=new V(0,0,1).applyQuaternion(end.Hips.r.clone().multiply(rest.Hips.r.clone().invert())),yaw=new Q().setFromAxisAngle(new V(0,1,0),-Math.atan2(f.x,f.z)),mid=end.Hips.p.clone().setY(0)
 const rows=[],lifts=[]
 for(let i=0;i<N;i++){
  const P=S.pose(Math.round(a+(z-a)*i/(N-1)));for(const b of bones){const w=yaw.clone().multiply(P[b.m].r).multiply(b.back).multiply(b.q);if(!b.n){b.o.position.copy(P.Hips.p).sub(mid).applyQuaternion(yaw).multiplyScalar(k)}
   b.o.quaternion.copy(wq(b.o.parent).invert().multiply(w));b.o.updateMatrixWorld(true)}
  lifts.push(Math.min(...TOUCH.map(([n,r])=>wp(B.b(n)).y-r)));rows.push(bones.map(b=>b.o.quaternion.clone()).concat(B.b('').position.clone()))
 }
 // nothing goes through the floor and nothing floats
 lifts.forEach((_,i)=>{const w=lifts.slice(Math.max(0,i-2),i+3);rows[i].at(-1).y-=w.reduce((s,x)=>s+x,0)/w.length})
 return {len,N,bones,rows,lifts,B}
}
const out={},data=[];let at=0
for(const [sex,model] of [['m','Male_Adult_04'],['f','Female_Adult_05']])for(const key in TAKES){
 const C=convert(from+'/'+TAKES[key][0]+'.bvh',model,TAKES[key].slice(1)),put=v=>{for(const x of v)data.push(Math.round(x*32767));const s=at;at+=v.length;return s}
 if(process.argv[3])console.log(sex,key,C.len.toFixed(2),'hip height each half second',C.rows.filter((_,i)=>i%10===0).map(r=>r.at(-1).y.toFixed(2)).join(' '),'| moved',Math.hypot(C.rows[0].at(-1).x,C.rows[0].at(-1).z).toFixed(2),'| lift',Math.min(...C.lifts).toFixed(2),Math.max(...C.lifts).toFixed(2))
 const t=[];C.bones.forEach((b,i)=>{let was=null;t.push(['Bip01'+(b.n&&' '+b.n),'q',C.N,1,put(C.rows.flatMap(r=>{const q=r[i];if(was&&was.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);was=q;return q.toArray()}))])})
 t.push(['Bip01','p',C.N,4,put(C.rows.flatMap(r=>r.at(-1).toArray().map(x=>x/4)))]);out[sex+'_up_'+key]={d:C.len,n:C.N,t}
}
let head=JSON.stringify(out);while(Buffer.byteLength(head)%4)head+=' '
const h=Buffer.from(head),size=Buffer.alloc(4);size.writeUInt32LE(h.length);writeFileSync(new URL('getup.js',home),`__asset("getup","${Buffer.concat([size,h,Buffer.from(new Int16Array(data).buffer)]).toString('base64')}")`)
