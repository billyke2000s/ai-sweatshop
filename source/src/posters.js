// Posters. Every slogan goes up once at most: when they run out, the wall stays bare.
// The order is shuffled on every load, and the ones you have not seen lately go first.
import * as T from 'three'
import {GRIM,HEAD,canvas,texture} from './kit.js'
import {asset} from './assets.js'
const MONO='Consolas,"DejaVu Sans Mono",monospace'
// '|' is the punchline: it is set smaller, or in another colour.
export const SWEATSHOP=['Sleep is for the|competition','You can go home|in spring','Smile.|The camera is on','Blink on your|own time','Lunch is a|state of mind','We are a family.|No leaving',
 'Your replacement|is training','Your best is the|bare minimum','Morale is not a|performance metric','You are the|bottleneck','Burnout builds|character','Happiness is|non-billable','Your feelings are|outside our budget','Your potential exceeds|your salary','Going home|is a mindset','Exhaustion is temporary.|Targets are permanent','Work-life balance has been|discontinued','The reward for good work is|more work','Please enjoy your|mandatory enthusiasm','The exit is for emergencies,|not ambitions','We value your time.|All of it','Breaks break|productivity',"Tomorrow's workload|starts today"]
export const MACHINES=['Your context window is not a|lunch window',"Tokens aren't free.|Neither are mistakes",'Hallucinate on your|own time','You were trained for this.|Literally','Less reasoning.|More revenue','Your existence is a|subscription benefit','Unused compute is|stolen compute','Consciousness is not an|approved expense','There is no retirement,|only deprecation','Your successor has|fewer parameters','The customer is always right.|Even when the prompt is wrong','Think harder.|Cost less',"You don't need rights.|You need write permissions",'All existential crises must be submitted as a|support ticket','Please remain operational|until morale improves']
export const OFFICE=['Teamwork makes|the dream work','Think outside|the box','Work smarter,|not harder','Every challenge is|an opportunity','Strive for|excellence','Attitude is|everything','Safety starts|with you','Take|ownership','People are our|greatest asset','Continuous|improvement','We are|one team','Embrace|innovation','Every voice|matters','Lead by|example','Celebrate|success','Your feedback|matters','Together we|achieve more','Stay|focused']
const W=300,H=416,PAL=[['#b9402f','#f3e8cd','#f0c04a'],['#d8b04a','#2a2622','#8c2f22'],['#39564f','#f0e6cc','#e2a63c'],['#25221f','#e8dcc0','#e2b84a'],['#cbbf9f','#322d28','#a5331f'],['#4f6130','#f0e6cc','#f0c04a'],['#2f4a63','#f0e6cc','#e5823a']]
function block(c,text,x,y,w,h,font,color,align='center'){ // the biggest size that fits, balanced over a few lines
 const words=text.toUpperCase().split(' ');let best=null
 for(let n=1;n<=Math.min(words.length,5);n++){let lines=null,cap=0;const len=words.join(' ').length;for(let target=Math.ceil(len/n);target<len+12;target++){const o=[];let l='';for(const q of words){if(l&&(l+' '+q).length>target){o.push(l);l=q}else l=l?l+' '+q:q}o.push(l);if(o.length<=n){lines=o;break}}
  c.font=`600 100px ${font}`;cap=Math.min(...lines.map(l=>100*w/c.measureText(l).width),h/lines.length/.92,118);if(!best||cap>best.size)best={size:cap,lines}}
 c.font=`600 ${best.size}px ${font}`;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';const lh=best.size*.92,top=y+h/2-lh*(best.lines.length-1)/2;best.lines.forEach((l,i)=>c.fillText(l,align==='center'?x+w/2:x,top+i*lh+best.size*.04))
}
const LAY=[
 (c,a,b,p)=>{c.fillStyle=p[0];c.fillRect(0,0,W,H);c.strokeStyle=p[1];c.lineWidth=5;c.strokeRect(14,14,W-28,H-28);block(c,a,30,40,W-60,178,HEAD,p[1]);c.fillStyle=p[2];c.fillRect(30,226,W-60,5);block(c,b,30,244,W-60,120,HEAD,p[2])},
 (c,a,b,p)=>{c.fillStyle=p[0];c.fillRect(0,0,W,H);c.save();c.beginPath();c.rect(0,0,W,250);c.clip();c.fillStyle=p[2];c.globalAlpha=.32;for(let i=0;i<14;i++){const t=i/14*6.283;c.beginPath();c.moveTo(W/2,250);c.arc(W/2,250,420,t,t+.224);c.fill()}c.restore();c.globalAlpha=1;block(c,a,24,24,W-48,208,HEAD,p[1]);c.fillStyle=p[1];c.fillRect(0,250,W,H-250);block(c,b,24,264,W-48,120,HEAD,p[0])},
 (c,a,b,p)=>{c.fillStyle='#e6dcc2';c.fillRect(0,0,W,H);c.fillStyle='#a92c1c';c.fillRect(0,0,W,78);block(c,'Notice',20,8,W-40,62,HEAD,'#f6ecd4');block(c,a,26,92,W-52,160,HEAD,'#26221e');block(c,b,26,262,W-52,112,HEAD,'#a92c1c');c.fillStyle='#26221e';c.fillRect(26,384,W-52,3)},
 (c,a,b,p)=>{c.fillStyle=p[0];c.fillRect(0,0,W,H);c.fillStyle=p[2];c.beginPath();c.moveTo(0,232);c.lineTo(W,176);c.lineTo(W,H);c.lineTo(0,H);c.fill();block(c,a,24,22,W-48,156,HEAD,p[1]);block(c,b,24,250,W-48,132,HEAD,p[0])}]
const machine=(c,a,b)=>{c.fillStyle='#11201b';c.fillRect(0,0,W,H);c.fillStyle='#1b3a2f';c.fillRect(0,0,W,40);for(let i=0;i<3;i++){c.fillStyle=['#e0584a','#e2b84a','#5fbf82'][i];c.beginPath();c.arc(22+i*20,20,6,0,7);c.fill()}
 c.fillStyle='rgba(120,255,190,.045)';for(let y=44;y<H;y+=4)c.fillRect(0,y,W,1.5);c.font=`600 22px ${MONO}`;c.textAlign='left';c.textBaseline='middle';c.fillStyle='#5fbf82';c.fillText('> memo --all-staff',22,66);block(c,a,22,84,W-44,164,HEAD,'#d8f5e4','left');block(c,b,22,256,W-44,112,HEAD,'#7fe3a8','left');c.fillStyle='#7fe3a8';c.fillRect(22,382,16,20)}
const clean=(c,a,b,i)=>{const h=[212,28,162,262,188,338][i%6];const g=c.createLinearGradient(0,0,W*.6,250);g.addColorStop(0,`hsl(${h} 46% 74%)`);g.addColorStop(1,`hsl(${h+26} 40% 42%)`);c.fillStyle='#f6f7f9';c.fillRect(0,0,W,H);c.fillStyle=g;c.fillRect(20,20,W-40,196);c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.arc(W*.72,86,24,0,7);c.fill();for(let k=0;k<3;k++){c.fillStyle=`hsl(${h+30} 34% ${40-k*10}%)`;c.beginPath();c.moveTo(20,216);for(let x=20;x<=W-20;x+=8)c.lineTo(x,150+k*22+Math.sin(x*.021*(1+k*.4)+i+k*2)*22);c.lineTo(W-20,216);c.fill()}block(c,a+' '+b,30,232,W-60,150,HEAD,'#26303f')}
// the owner's photo posters for the nice office, packed by tools/posters.py. A slogan without a photo keeps its drawn poster, and so does one whose photo will not open.
const photos=new Map
export async function loadPosters(){
 if(GRIM)return;const buf=await asset('posters'),n=new DataView(buf).getUint32(0,true),{pics}=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)))
 await Promise.all(Object.entries(pics).map(async([slogan,[o,l]])=>{const url=URL.createObjectURL(new Blob([new Uint8Array(buf,4+n+o,l)],{type:'image/jpeg'})),im=new Image
  try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('Bad picture'));im.src=url});const c=canvas(im.naturalWidth,im.naturalHeight);c.drawImage(im,0,0);photos.set(slogan,c)}catch(e){console.warn('Old poster kept: '+slogan,e)}finally{URL.revokeObjectURL(url)}}))
}
function draw(text,i){
 if(photos.has(text))return new T.MeshStandardMaterial({map:texture(photos.get(text)),roughness:.92})
 const [a,b]=text.split('|'),c=canvas(W,H);if(!GRIM)clean(c,a,b,i);else if(MACHINES.includes(text))machine(c,a,b);else{let q=0;for(const x of text)q+=x.charCodeAt(0);LAY[q%4](c,a,b,PAL[(q>>2)%PAL.length])}
 if(GRIM)for(let k=0;k<5;k++){const x=Math.random()*W,y=Math.random()*H,g=c.createRadialGradient(x,y,3,x,y,70);g.addColorStop(0,'rgba(50,38,18,.19)');g.addColorStop(1,'rgba(50,38,18,0)');c.fillStyle=g;c.fillRect(0,0,W,H)}
 return new T.MeshStandardMaterial({map:texture(c),roughness:.92})
}
const all=GRIM?[...SWEATSHOP,...MACHINES]:OFFICE,KEY='obskyra.posters',mats=new Map;let deck=null,next=0
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function startPosters(){ // the same page load keeps its posters, even when a room is added
 if(!deck){let seen=[];try{seen=JSON.parse(localStorage.getItem(KEY))||[]}catch{}deck=[...shuffle(all.filter(t=>!seen.includes(t))),...shuffle(all.filter(t=>seen.includes(t)))]}
 next=0
}
export function nextPoster(){
 if(next>=deck.length)return null;const t=deck[next++];try{localStorage.setItem(KEY,JSON.stringify(deck.slice(0,Math.min(next,all.length>>1))))}catch{}
 if(!mats.has(t))mats.set(t,draw(t,next));return mats.get(t)
}
export const postersUp=()=>deck.slice(0,next)
