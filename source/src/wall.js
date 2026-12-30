// The big screen in each room: real pictures of the work, who is on it, what they are doing and what has just happened.
// Plain words only. Nothing here is made up: the server sends what the jobs really did, and this only lays it out.
import {fit,HEAD,BODY,GRIM} from './kit.js'
import {LABEL,TINT,ago} from './data.js'

// Pictures are shrunk off to one side as they arrive, so a new one never makes the office stutter.
const cache=new Map;let loading=0
function picture(src,want,done){
 let q=cache.get(src);if(q){q.used=performance.now();return q.im}if(!want||loading>1)return null
 q={used:performance.now()};cache.set(src,q);loading++
 fetch(src).then(r=>r.ok?r.blob():Promise.reject()).then(b=>createImageBitmap(b,{resizeHeight:480,resizeQuality:'medium'})).then(im=>{q.im=im}).catch(()=>{q.bad=true}).finally(()=>{loading--;done()})
 if(cache.size>48){const [k,old]=[...cache].filter(e=>e[1].im||e[1].bad).sort((a,b)=>a[1].used-b[1].used)[0]||[];if(old){old.im?.close();cache.delete(k)}}
 return null
}
const enc=encodeURIComponent
// Every real picture a room has, newest first, and no more than a few from any one person.
export function picturesOf(p,each=3,all=6){
 const L=p.workers.flatMap(w=>{
  if(w.state==='working'&&w.live>(w.roll?.at(-1)?.n||0))return [{src:'live/'+enc(w.id)+'?v='+w.live,who:w.name,id:w.id,text:w.title,at:w.live/1000,live:true},...(w.roll||[]).slice(-each).map(q=>({src:'roll/'+enc(w.id)+'/'+q.n,who:w.name,id:w.id,text:q.text,at:q.n/1000,live:false}))].slice(0,each)
  if(w.roll?.length)return w.roll.slice(-each).map(q=>({src:`roll/${enc(w.id)}/${q.n}`,who:w.name,id:w.id,text:q.text,at:q.n/1000,live:w.state==='working'&&q.n/1000>=(w.began||0)}))
  if(w.state==='working'&&w.live)return [{src:'live/'+enc(w.id)+'?v='+w.live,who:w.name,id:w.id,text:w.title,at:w.live/1000,live:true}]
  return w.shot?[{src:'shot/'+enc(w.id)+'?v='+enc(w.shot),who:w.name,id:w.id,text:w.title,at:w.stamp}]:[]})
 if(p.look)L.push({src:'look/'+p.id.replace(/[^\w-]/g,'')+'?v='+p.look.n,who:'',text:p.look.text,at:p.look.n/1000})
 return L.sort((a,b)=>b.at-a.at).slice(0,all)
}
const n=(k,a,b)=>k+' '+(k===1?a:b)
export const tally=w=>{const d=w.did||{};return [d.changes&&n(d.changes,'change','changes'),d.checks&&n(d.checks,'check','checks'),d.presses&&n(d.presses,'go','goes')+' with the test mouse',d.pictures&&n(d.pictures,'picture','pictures')].filter(Boolean).join(', ')}
export const took=w=>{const s=Math.max(0,Date.now()/1000-(w.began||w.stamp||0));return s<90?'just started':s<5400?Math.round(s/60)+' min so far':(s/3600).toFixed(1)+' h so far'}
const coded=t=>/[{}<>=;`\\|]|\w\(|\w\.(js|py|css|html|json|md|ts)\b/i.test(t||'')
export const nowOf=w=>w.state==='working'?w.steps?.at(-1)?.text||(w.tool==='tour'?w.notes?.at(-1):w.kind==='seen'?'Working in its own window':'')||'Getting started':w.state==='queued'?w.why||'Waiting for a turn':w.say&&!coded(w.say)?'“'+w.say+'”':({ready:'Finished. Go and have a look',stuck:'Needs your help',stopped:'Stopped part way',idle:'Waiting for a job'})[w.state]||'Finished'
const ORDER=['working','stuck','queued','ready','stopped','done','idle']
export const EMPTY='No one is currently working here',nobody=p=>!p.workers.some(w=>w.state==='working')
export const lineUp=p=>[...p.workers].sort((a,b)=>ORDER.indexOf(a.state)-ORDER.indexOf(b.state)||b.stamp-a.stamp)
// ChatGPT stands in when Claude's allowance runs out. The server says so in w.cover, and in G.out who is out and until when.
export const covering=w=>!w.cover?'':w.state==='working'?'ChatGPT is covering for Claude':'ChatGPT did this one'
export const TEAL='#7fd6c2'
export const jobName=w=>w.jobName||(w.role==='checker'?'Checker':w.role==='builder'?'Builder':'')

function lines(c,text,x,y,max,lh,most){
 const words=String(text).split(/\s+/);let line='',k=0
 for(let i=0;i<words.length;i++){const t=line?line+' '+words[i]:words[i];if(c.measureText(t).width<=max||!line){line=t;continue}if(k===most-1){line=t;break}c.fillText(line,x,y+k++*lh);line=words[i]}
 while(line&&c.measureText(line).width>max)line=line.replace(/\s*\S…?$/,'')+'…'
 c.fillText(line,x,y+k*lh);return k+1
}
function count2(c,text,max,most){let k=1,line='';for(const w of String(text).split(/\s+/)){const t=line?line+' '+w:w;if(c.measureText(t).width<=max||!line)line=t;else{if(++k>most)return most;line=w}}return k}
const box=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)}
function within(c,im,x,y,w,h){const k=Math.min(w/im.width,h/im.height),a=im.width*k,b=im.height*k;c.drawImage(im,x+(w-a)/2,y+(h-b)/2,a,b)}
function cover(c,im,x,y,w,h){const k=Math.max(w/im.width,h/im.height),a=w/k,b=h/k;c.drawImage(im,(im.width-a)/2,(im.height-b)/2,a,b,x,y,w,h)}

export function paintWall(s,r,{tour,feed,teamLine,teamTint,outLine}){
 if(s.smashed)return
 const p=r.project,P=picturesOf(p),people=lineUp(p),near=r.near!==false
 if(s.top!==P[0]?.src){s.top=P[0]?.src;s.at=0}                                   // something new has come in, so show that first
 const i=P.length?(s.at||0)%P.length:0,ims=P.map(q=>picture(q.src,near,()=>{s.dirty=true})),im=ims[i],q=P[i]
 if(near&&P.some((x,k)=>!ims[k]&&!cache.get(x.src)?.bad))s.dirty=true
 const key=[p.name,i,outLine,ims.map(x=>+!!x),P.map(x=>x.src+x.live),teamLine,feed.slice(0,8).map(f=>f.at),people.map(w=>[w.id,w.name,w.state,w.title,w.goal,nowOf(w),tally(w),covering(w)]),Math.floor(Date.now()/60000)].join('|');if(s.key===key)return;s.key=key
 const c=s.c,W=c.canvas.width,H=c.canvas.height,L=Math.round(W*.59),top=66;c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#0d1320';c.fillRect(0,0,W,H)
 // the name, and how the room is doing
 c.fillStyle='#151d2c';c.fillRect(0,0,W,top);c.fillStyle=r.css;c.fillRect(0,top-5,W,5)
 const count=k=>p.workers.filter(w=>w.state===k).length,sum=['working','stuck','queued','ready'].filter(count).map(k=>count(k)+' '+LABEL[k].toLowerCase()).join('   ')
 c.font=`600 25px ${BODY}`;const none=nobody(p),sw=Math.min(c.measureText(sum).width,W*(none?.3:.55));c.fillStyle=count('working')?TINT.working:count('stuck')?TINT.stuck:'#c4cfdf';c.fillText(fit(c,sum,W*(none?.3:.55),25,BODY,14),W-sw-22,42)
 c.font=`600 22px ${BODY}`;const ew=none?c.measureText(EMPTY).width+50:0,nm=fit(c,p.name,W-sw-70-ew,44,HEAD,24);c.fillStyle='#fff';c.fillText(nm,22,46)
 if(none){const x=22+c.measureText(nm).width+18;c.fillStyle='#2b364a';box(c,x,13,ew-8,36,18);c.fill();c.fillStyle=TINT.idle;c.beginPath();c.arc(x+18,31,5,0,7);c.fill();c.fillStyle='#e6ebf3';c.font=`600 22px ${BODY}`;c.fillText(EMPTY,x+31,39)} // beside the name, whenever no job is running in this room
 // pictures
 const strip=P.length>1?88:0,cap=62,ph=H-top-cap-strip
 if(P.length){
  c.fillStyle='#05080d';c.fillRect(0,top,L,ph);if(im)within(c,im,0,top,L,ph);else{c.fillStyle='#93a1b6';c.font=`400 24px ${BODY}`;c.fillText('Fetching the picture',26,top+44)}
  const y=top+ph;c.fillStyle='#182133';c.fillRect(0,y,L,cap);c.fillStyle='#fff';const w1=q.live?'Happening now':ago(q.at);c.font=`600 20px ${BODY}`;const tw=c.measureText(w1).width;c.fillStyle=q.live?TINT.working:'#93a1b6';c.fillText(w1,L-tw-18,y+27);c.fillStyle='#fff';c.fillText(fit(c,q.who||p.name,L-tw-60,24,BODY,16),18,y+27);c.fillStyle='#c4cfdf';c.font=`400 21px ${BODY}`;lines(c,q.text||'',18,y+52,L-36,22,1)
  if(strip){const g=8,w=(L-g*(6+1))/6;P.forEach((_,k)=>{const x=g+k*(w+g),yy=y+cap+7,h=strip-15;c.save();box(c,x,yy,w,h,5);c.clip();c.fillStyle='#1b2434';c.fillRect(x,yy,w,h);if(ims[k])cover(c,ims[k],x,yy,w,h);c.restore();if(k===i){c.strokeStyle='#ffb454';c.lineWidth=4;box(c,x,yy,w,h,5);c.stroke()}})}
 }else{
  c.fillStyle=r.css;c.globalAlpha=.16;c.fillRect(0,top,L,H-top);c.globalAlpha=1;c.fillStyle='#fff';c.fillText(fit(c,p.name,L-70,130,HEAD,40),34,top+210);c.fillStyle='#c4cfdf';c.font=`400 26px ${BODY}`;lines(c,tour?'Tour project. On your real ones, pictures of the work show up here.':'No pictures yet. They show up here as soon as somebody works on something you can see.',36,top+268,L-76,34,3)
 }
 // who is on what
 const x=L+20,w=W-x-18;let y=top+18
 if(teamLine){c.fillStyle=teamTint;c.fillText(fit(c,teamLine,w,23,BODY,14),x,y+18);y+=36}
 if(outLine){c.font=`600 18px ${BODY}`;const k=Math.min(2,count2(c,outLine,w-24,2)),h=k*22+14;c.fillStyle='#16332f';box(c,x,y,w,h,8);c.fill();c.fillStyle=TEAL;lines(c,outLine,x+12,y+23,w-24,22,2);y+=h+9}
 const show=people.filter(k=>k.state!=='idle'),cards=show.slice(0,feed.length?(show[1]?.state==='working'||show.length<3?2:3):3)
 for(const k of cards){
  const hot=k.state==='working'||k.state==='stuck',goal=k.goal||k.title||'',did=tally(k),quiet=!feed.length&&!tour,more=hot||quiet,ga=quiet?2:1,na=quiet?3:hot&&!did?2:1
  c.font=`400 20px ${BODY}`;const gl=count2(c,goal,w-34,ga),nl=count2(c,nowOf(k),w-40,na),cv=covering(k),up=cv?24:0,h=38+up+(gl+nl)*23+(more&&did?26:0)+8;if(y+h>H-10)break
  c.fillStyle='#182133';box(c,x,y,w,h,9);c.fill();c.fillStyle=TINT[k.state];c.fillRect(x,y+9,5,h-18)
  const t=k.state==='working'?tour?'Working':took(k):LABEL[k.state],tx=x+18,tm=w-34;c.font=`600 19px ${BODY}`;const tw=c.measureText(t).width;c.fillText(t,x+w-tw-14,y+27)
  c.fillStyle='#fff';const nm=k.name+(jobName(k)?', '+jobName(k).toLowerCase():'');c.fillText(fit(c,nm,tm-tw-14,25,BODY,17),tx,y+28);if(cv){c.fillStyle=TEAL;c.font=`600 18px ${BODY}`;lines(c,cv,tx,y+51,tm,22,1)}
  c.fillStyle='#dbe3ee';c.font=`400 20px ${BODY}`;lines(c,goal,tx,y+54+up,tm,23,ga);c.fillStyle=k.state==='working'?TINT.working:'#a9b6c9';c.font=`${hot?600:400} 20px ${BODY}`;lines(c,nowOf(k),tx,y+54+up+gl*23+2,tm,23,nl)
  if(more&&did){c.fillStyle='#93a1b6';c.fillText(fit(c,did,tm,18,BODY,13),tx,y+h-14)}
  y+=h+9
 }
 const rest=people.filter(k=>!cards.includes(k));if(rest.length&&y+24<H){c.fillStyle='#93a1b6';c.font=`400 18px ${BODY}`;lines(c,(cards.length?'Also here: ':'Here: ')+rest.map(k=>k.name+(k.state==='idle'?' (free)':'')).join(', '),x,y+17,w,22,1);y+=32}
 // what has just happened
 if(feed.length&&y+54<H){
  c.fillStyle='#fff';c.font=`600 22px ${HEAD}`;c.fillText('What just happened',x,y+22);y+=34
  for(const f of feed){if(y+22>H-6)break;c.font=`400 17px ${BODY}`;c.fillStyle='#7f8da3';c.fillText(new Date(f.at*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),x,y+17);c.fillStyle='#dbe3ee';c.font=`400 18px ${BODY}`;lines(c,(p.workers.length>1?f.w.name+': ':'')+f.text,x+54,y+17,w-54,22,1);y+=26}
 }else if(!feed.length&&!tour&&y+60<H){c.fillStyle='#93a1b6';c.font=`400 19px ${BODY}`;lines(c,'When somebody here is working, every step they take shows up here in plain words.',x,y+26,w,25,3)}
 s.t.needsUpdate=true
}
// Four times a second: draws at most one board, in turn, so pictures arriving together cannot pile up in one frame.
// Boards near you also move on to their next picture every few seconds.
let turn=0
export function turnPages(rooms,clock,paint){
 for(let k=0;k<rooms.length;k++){
  const r=rooms[(turn+k)%rooms.length],s=r.screen;if(r.kind!=='team'||!s||s.smashed||!r.near)continue
  const move=r.gap<9&&s.next&&clock>=s.next;if(!s.next)s.next=clock+6;if(!move&&!s.dirty)continue
  if(move){s.next=clock+(s.at?6:9);s.at=(s.at||0)+1}s.dirty=false;turn=(turn+k+1)%rooms.length;return paint(r)
 }
}
