import recordings from './recordings.js'
import files from './foley.js'

const groups={footstep_concrete:'step',impact_wood_medium:'wood',impact_generic_light:'plastic',
 impact_plate_light:'china',impact_glass_light:'glass',impact_metal_light:'metal',impact_tin_medium:'can',
 impact_soft_medium:'soft',impact_punch_medium:'jab',impact_punch_heavy:'heavy'}
const bank=new Map()
let active=[]
async function prepare(ctx){
 bank.clear()
 active=[]
 eng=wind=hum=null
 streetLevel=0
 lastBell=lastHit=-Infinity
 for(const [id,data] of Object.entries(recordings)){
  const kind=id.replace(/\d+$/,'')
  const raw=atob(data),b=ctx.createBuffer(1,raw.length/2,22050),d=b.getChannelData(0)
  for(let i=0;i<d.length;i++){
   const sample=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8)
   d[i]=(sample<<16)/2147483648
  }
  if(!bank.has(kind))bank.set(kind,{items:[],last:-Infinity,index:-1})
  bank.get(kind).items.push({b,scale:1})
 }
 for(const [name,data] of Object.entries(files)){
  if(ctx!==ac)return
  const kind=groups[name.slice(0,-8)]
  try{
   const b=await ctx.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt()).buffer)
   if(ctx!==ac)return
   const d=b.getChannelData(0)
   let energy=0
   for(const x of d)energy+=x*x
   const rms=Math.sqrt(energy/d.length)
   if(!bank.has(kind))bank.set(kind,{items:[],last:-Infinity,index:-1})
   bank.get(kind).items.push({b,scale:Math.min(1.3,.09/rms)})
  }catch{} // Keep the original effect for unsupported formats.
 }
}
// Limit overlapping effects and repeated sounds.
function play(kind,level,gap=.08){
 const group=bank.get(kind)
 if(!ac||!group||!(level>0))return false
 const t=ac.currentTime
 active=active.filter(end=>end>t)
 if(t-group.last<gap)return true
 // Reserve room for the job bell even during a pile-up.
 if(kind!=='bell'&&active.length>=(kind==='key'?2:4))return true
 group.last=t
 group.index=(group.index+1)%group.items.length
 const {b,scale}=group.items[group.index],s=ac.createBufferSource(),g=ac.createGain()
 s.buffer=b
 s.playbackRate.value=.96+Math.random()*.08
 g.gain.value=level*scale
 s.connect(g).connect(master)
 s.start(t)
 active.push(t+b.duration/s.playbackRate.value)
 return true
}
let ac,master,hum;export const sound={volume:.7,voice:true}
export function wake(){
 if(ac){if(ac.state==='suspended')ac.resume();return}
 const A=window.AudioContext||window.webkitAudioContext;if(!A)return
 ac=new A;master=ac.createGain();master.gain.value=sound.volume;master.connect(ac.destination)
 prepare(ac)
 hum=loop('room')
 hum.level(.014)
 for(let k=0;k<clips.length;k++)ready(k)
}
function loop(kind){
 const s=ac.createBufferSource(),g=ac.createGain()
 s.buffer=bank.get(kind).items[0].b
 s.loop=true
 g.gain.value=0
 s.connect(g).connect(master)
 s.start()
 return {
  level(v){g.gain.setTargetAtTime(v,ac.currentTime,.08)},
  rate(v){s.playbackRate.setTargetAtTime(v,ac.currentTime,.06)},
  stop(){this.level(0);s.stop(ac.currentTime+.4)}
 }
}
export function setVolume(v){sound.volume=v;if(master)master.gain.value=v}
export const useContext=(c,out)=>{ac=c;master=out||c.destination;return prepare(c)} // for checking sounds without speakers
const clips=[];export function loadClips(buf){const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));h.clips.forEach(([o,l],i)=>clips[i]={raw:buf.slice(4+n+o,4+n+o+l)})}
const ready=i=>{const c=clips[i];if(c&&ac&&!c.asked){c.asked=true;ac.decodeAudioData(c.raw.slice(0),b=>c.b=b,()=>{})}return c?.b}
let streetLevel=0,eng=null,lastHit=0,wind=null
// Group finishes within five seconds into one soft chime.
let lastBell=-Infinity
export const sfx={
 recording(i){if(!ac)return null;for(let k=0;k<clips.length;k++)ready(k);const b=ready(i);if(!b)return null;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=0;s.connect(g).connect(master);s.start();return {length:b.duration,volume:v=>g.gain.setTargetAtTime(v*.8,ac.currentTime,.06),stop:()=>{try{s.stop()}catch{}}}},

 hit(kind,v){
  if(!ac||v<.02||ac.currentTime-lastHit<.02)return
  lastHit=ac.currentTime
  const type=kind==='rubber'?'soft':kind
  play(bank.has(type)?type:'card',Math.min(.6,v)*.38)
 },
 smash(big){play(big?'window':'smash',big?.33:.27)},
 zap(){play('zap',.13,.15)},
 shock(v=1){play('shock',.17*v,1.5)},
 splash(k=1){play('splash',.27*k,.15)},
 rip(){play('rip',.16)},
 heave(){play('heave',.15)},
 outdoors(k){
  if(!ac)return
  if(!wind&&k>0)wind=loop('street')
  if(k===streetLevel)return
  streetLevel=k
  wind?.level(k*.048)
  hum?.level(.014*(1-k*.85))
 },
 car(p){play('shunt',Math.min(.26,.09+p*.025))},
 alarm(v,on){if(on&&v>0)play('toot',.22*v,.4)},
 engine(on,revs=0,load=0,slip=0){
  if(!ac)return
  if(!on){
   if(eng){eng.idle.stop();eng.rev.stop();eng=null}
   return
  }
  if(!eng){
   eng={idle:loop('idle'),rev:loop('rev')}
   play('starter',.12)
  }
  const mix=Math.min(1,revs*1.4),level=.115+.04*load
  eng.idle.rate(.94+revs*.65)
  eng.rev.rate(.72+revs*.55)
  eng.idle.level(level*(1-mix))
  eng.rev.level(level*mix)
  if(slip>1.6)play('skid',Math.min(.19,(slip-1.6)*.08),.33)
 },
 stall(){play('stall',.16);play('hiss',.07)},
 cough(){play('cough',.2,.18)},
 starter(){play('starter',.17,1)},
 hiss(){play('hiss',.08)},
 toot(){play('toot',.24,.38)},
 crash(k){play('crash',.12+.21*Math.min(1,k/9),.32)},
 clunk(){play('clunk',.19)},
 pin(k=1){play('pin',.12*k)},
 bar(){play('bar',.14)},
 step(){play('step',.052)},
 swing(){play('swing',.14)},
 jab(big){play(big?'heavy':'jab',big?.36:.23)},
 thud(){play('thud',.24)},
 crack(){play('crack',.27)},
 bonk(){play('bonk',.21)},
 squeak(k=1){play('squeak',.24*k,.38)},
 door(){play('door',.085,.3)},
 pick(){play('pick',.10)},
 bell(){
  if(!ac||ac.currentTime-lastBell<5)return
  lastBell=ac.currentTime
  play('bell',.095)
 },
 ding(){play('ding',.135,.5)},
 stamp(){play('stamp',.2)},
 horn(){play('horn',.27,.96)},
 drip(v){play('drip',.08*v)},
 buzz(v){play('buzz',.04*v,1.5)},
 shred(){play('shred',.15,1)},
 snore(v){play('snore',.07*v,2.5)},
 key(v){play('key',.038*v,.19)},
 pour(){play('pour',.13)}
}
// ---- speech ----
// Fixed lines are recordings (assets/voice_*.js, made by tools/voices.py). Anything made up on the spot, or with a name in it, is spoken by voice.py on this PC.
// The browser's own robot voice is only the last resort.
export const BOSS='bm_george',HRV='bf_emma',MEN=['bm_fable','am_michael','am_puck','am_fenrir'],WOMEN=['af_heart','bf_isabella','af_bella','af_sarah']
export const voiceOf=(id,sex,seed)=>id==='hr'?HRV:id==='boss'?BOSS:(sex==='m'?MEN:WOMEN)[Math.abs(seed|0)%4]
const packs={},made=new Map;let now=null,turn=0,live=null,over=null;export const heard=[]
export const liveVoice=f=>live=f,warm=()=>live?.('Hello.',BOSS).catch(()=>{})
export async function loadVoices(names,get){for(const n of names){if(packs[n])continue;packs[n]={lines:{}};try{const b=await get('voice_'+n),k=new DataView(b).getUint32(0,true);packs[n]={lines:JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,k))).lines,b,o:4+k}}catch(e){console.warn('No recordings for',n)}await new Promise(r=>setTimeout(r,150))}}
const unpack=b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))
// Ask for a made-up line early, so that it is there when it is needed
export function ready4(text,v){
 text=text.slice(0,300);if(!sound.voice||!live||packs[v]?.lines[text])return null;const k=v+'|'+text;let p=made.get(k)
 if(!p){made.set(k,p=live(text,v));p.catch(()=>made.delete(k));if(made.size>40)made.delete(made.keys().next().value)}return p
}
function quiet(){turn++;if(now){try{now.g.gain.setTargetAtTime(0,ac.currentTime,.02);now.s.stop(ac.currentTime+.1)}catch{}now=null}window.speechSynthesis?.cancel();const f=over;over=null;f?.()}
export const hush=quiet
// Returns how many seconds it takes if that is known already. begin(seconds): the sound really starts. end(): it is over, or was cut off.
// mute(seconds): there is no sound to wait for. Only the Floor in hush.js should call this, or two people talk at once.
export function speak(text,v,{begin,end,mute}={}){
 quiet();const me=turn,rec=packs[v]?.lines[text];if(!sound.voice||!ac){mute?.(rec?.[2]);return rec?.[2]}
 const done=()=>{if(me===turn){over=null;end?.()}},fail=()=>me===turn&&robot(text,v,{begin,done,mute});over=end
 const play=(b,how)=>{if(me!==turn)return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=1.2;s.connect(g).connect(master);s.onended=()=>{if(now?.s===s)now=null;done()};s.start();now={s,g};heard.push([how,v,text,b.duration]);if(heard.length>50)heard.shift();begin?.(b.duration)}
 if(rec){const {b,o}=packs[v];unpack(b.slice(o+rec[0],o+rec[0]+rec[1])).then(b=>play(b,'recording')).catch(fail);return rec[2]}
 const p=ready4(text,v);if(!p){fail();return}
 p.then(b=>unpack(b.slice(0))).then(b=>play(b,'live')).catch(fail)
}
let voices=[];const load=()=>voices=window.speechSynthesis?.getVoices?.()||[];if(window.speechSynthesis){load();speechSynthesis.onvoiceschanged=load}
const F=/female|zira|hazel|susan|libby|sonia|maisie|aria|jenny|michelle|samantha|karen|moira|tessa|fiona|serena|kate/i,Mx=/\bmale|david|mark|george|ryan|thomas|guy|daniel|oliver|alex|arthur/i
function robot(text,v,{begin,done,mute}){
 heard.push(['robot',v,text,0]);if(!window.speechSynthesis||!voices.length)return mute?.()
 const f=v[1]==='f',en=voices.filter(v=>/^en/i.test(v.lang)),want=f?F:Mx,pool=[en.filter(v=>want.test(v.name)&&/natural/i.test(v.name)),en.filter(v=>want.test(v.name)&&/GB/i.test(v.lang)),en.filter(v=>want.test(v.name)&&(f||!F.test(v.name))),en].find(p=>p.length)||voices
 const u=new SpeechSynthesisUtterance(text.slice(0,260));u.voice=pool[v.charCodeAt(4)%pool.length];u.lang=u.voice?.lang||'en-GB';u.volume=Math.min(1,sound.volume*1.3);u.onstart=()=>begin?.(text.length*.085+2);u.onend=u.onerror=done;speechSynthesis.speak(u)
}
