// The office's own details: its name, and the employee of the month.
// The frame is in assets/boss.js. The photo that came with the office is in assets/portrait.js: take that file away and nobody's face is included.
import * as T from 'three'
import {M,GRIM,Sign,canvas,HEAD} from './kit.js'
import {unpack} from './outside.js'
import {asset} from './assets.js'
let frame=null,given=null,shown='';const W=468,H=600,board=canvas(W,H)
export const office={name:'',award:null,winner:''}
export const officeName=()=>office.name||(GRIM?'Obskyra Sweatshop':'Obskyra Studio')
export const winnerName=()=>office.winner||given?.name||'The boss',hasAward=()=>office.award??!!given,portrait=()=>board.canvas,cameWithPhoto=()=>!!given
export async function loadBoss(){
 const {mesh,tex}=await unpack('boss'),std=o=>new T.MeshStandardMaterial({vertexColors:true,...o});M.gilt=std({map:tex.gilt,normalMap:tex.gilt_n,roughness:.42,metalness:.35})
 const t=new T.CanvasTexture(board.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;M.photo=std({map:t,roughness:1,envMapIntensity:.3,emissive:0xffffff,emissiveMap:t,emissiveIntensity:GRIM?.32:.12});frame=mesh.frame
 try{given=JSON.parse(new TextDecoder().decode(await asset('portrait')))}catch{given=null}await paint(given?.photo)
}
const picture=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(Error('I could not open that picture. Try a JPG or PNG.'));i.src=src})
export function fill(c,i){const w=c.canvas.width,h=c.canvas.height,k=Math.max(w/i.width,h/i.height);c.fillStyle='#fff';c.fillRect(0,0,w,h);c.imageSmoothingQuality='high';c.drawImage(i,(w-i.width*k)/2,(h-i.height*k)*.35,i.width*k,i.height*k)} // crops to the frame, a touch high because faces are
async function paint(src){
 if(src===shown&&src)return;if(src){fill(board,await picture(src));shown=src}else{board.fillStyle='#6d5a3d';board.fillRect(0,0,W,H);board.fillStyle='#e9d9b0';board.textAlign='center';board.textBaseline='middle';board.font=`600 330px ${HEAD}`;board.fillText((winnerName()[0]||'?').toUpperCase(),W/2,H/2);shown=''}
 if(M.photo)M.photo.map.needsUpdate=true
}
export async function setOffice(d,src){Object.assign(office,{name:d.name||'',award:d.award??null,winner:d.winner||''});await paint(src||given?.photo).catch(e=>console.warn(e))}
export async function readPhoto(file){const url=URL.createObjectURL(file);try{const i=await picture(url),c=canvas(W,H);fill(c,i);return c.canvas.toDataURL('image/jpeg',.86)}finally{URL.revokeObjectURL(url)}}
const MONTH=n=>{const d=new Date;d.setDate(1);d.setMonth(d.getMonth()-n);return d.toLocaleDateString('en-GB',{month:'long'})}
function hang(b,g,signs,x,y,z,ry,k,title,sub,w){ // on a hook, so you can knock it off. It hangs itself back up.
 b.at(x,y,z,ry,()=>b.loose({n:'Employee of the month',kg:5,stuck:3,snd:'wood',price:950},()=>{for(const m in frame)b.geo(frame[m],0,0,0,k,k,k,0xffffff,m)}))
 const s=new Sign(g,x+Math.sin(ry)*.012,y-.385*k-.15,z+Math.cos(ry)*.012,w,.2,ry,{px:420});s.set(title,sub,'#d9a84a','#2a1d10');signs.push(s)
}
export function hallOfFame(b,g,signs,x0,x1){if(!frame||!hasAward())return;const n=winnerName()
 hang(b,g,signs,x0+3.6,1.9,4.485,Math.PI,1.55,'Employee of the month',MONTH(0)+': '+n,1.15)
 hang(b,g,signs,x0+2.35,1.82,4.485,Math.PI,1,MONTH(1),n,.72)
 hang(b,g,signs,x0+4.85,1.82,4.485,Math.PI,1,MONTH(2),'Also '+n.split(',')[0],.72)
}
