// The speech bubble over somebody's head: "On it, boss!", then "I'm working" with dots that bounce and keys that go down.
// It is only ever shown for a job that is really running. main.js decides that.
import * as T from 'three'
import {HEAD} from './kit.js'
const W=512,H=232,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,v=new T.Vector3
export class Bubble{
 constructor(scene){
  this.c=document.createElement('canvas');this.c.width=W;this.c.height=H;this.x=this.c.getContext('2d');this.t=new T.CanvasTexture(this.c);this.t.colorSpace=T.SRGBColorSpace
  this.s=new T.Sprite(new T.SpriteMaterial({map:this.t,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));this.s.center.set(.5,0);this.s.renderOrder=5;this.age=0;this.pop=0;scene.add(this.s)
 }
 say(text,busy){if(this.text!==text||this.busy!==busy){this.text=text;this.busy=busy;this.age=0;this.drawn=-1}}
 draw(){
  const x=this.x,t=calm?.25:this.age;x.clearRect(0,0,W,H);x.fillStyle='#f6f2e8';x.shadowColor='#0009';x.shadowBlur=12;x.shadowOffsetY=4
  x.beginPath();x.roundRect(16,12,W-32,168,40);x.moveTo(W/2-26,178);x.lineTo(W/2,222);x.lineTo(W/2+26,178);x.fill();x.shadowColor='transparent'
  x.fillStyle='#1a2130';x.textBaseline='middle';x.textAlign='left';let z=74;const dots=this.busy?84:0;do x.font=`600 ${z}px ${HEAD}`;while(x.measureText(this.text).width+dots>W-84&&(z-=2)>30)
  const w=x.measureText(this.text).width,l=(W-w-dots)/2,y=this.busy?72:98;x.fillText(this.text,l,y)
  if(!this.busy)return
  for(let i=0;i<3;i++){const u=Math.max(0,Math.sin(t*6.5-i*.75));x.fillStyle=u>.35?'#e0851a':'#1a2130';x.beginPath();x.arc(l+w+24+i*25,y+20-u*24,8.5,0,7);x.fill()}
  for(let i=0;i<9;i++){const d=Math.max(0,Math.sin(t*(8+i*1.3)+i*2.4))>.72;x.fillStyle=d?'#e0851a':'#c9c1ae';x.beginPath();x.roundRect(W/2-9*19+i*38+4,122+(d?7:0),30,d?23:30,7);x.fill()}
 }
 place(head,cam,dt,on,right){ // right: how much of the picture, from the left, is not covered by a panel
  this.age+=dt;this.pop+=((on?1:0)-this.pop)*Math.min(1,dt*(on?11:9));const n=Math.floor(this.age*24);if(n!==this.drawn&&(this.busy||this.drawn===-1)){this.drawn=n;this.draw();this.t.needsUpdate=true}
  const d=Math.max(.5,head.distanceTo(cam.position)),h=T.MathUtils.clamp(d*.15,.15,.55)*(calm?1:this.pop*(1+.22*Math.sin(Math.min(1,this.age/.38)*Math.PI)));this.s.scale.set(h*W/H,h,1);this.s.position.copy(head);this.s.position.y+=.19+(calm?0:.008*Math.sin(this.age*3))
  // standing close, their head can be near the edge of the picture. Slide the bubble back into view.
  v.copy(this.s.position).project(cam);if(v.z<1&&Math.abs(v.x)<1.25&&Math.abs(v.y)<1.6){const k=1/(d*Math.tan(cam.fov*Math.PI/360)),hw=h*W/H/2*k/cam.aspect,top=.86-h*k,a=T.MathUtils.clamp(v.x,-.97+hw,Math.max(-.97+hw,right*2-1.03-hw)),b=T.MathUtils.clamp(v.y,-.8,Math.max(-.8,top));if(a!==v.x||b!==v.y)this.s.position.set(a,b,v.z).unproject(cam)}
  this.s.visible=this.pop>.03;return on||this.pop>.03
 }
 dispose(){this.s.removeFromParent();this.s.material.dispose();this.t.dispose()}
}
