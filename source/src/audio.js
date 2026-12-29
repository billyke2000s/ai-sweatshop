let ac,master,hum;export const sound={volume:.7,voice:true}
export function wake(){
 if(ac){if(ac.state==='suspended')ac.resume();return}
 const A=window.AudioContext||window.webkitAudioContext;if(!A)return
 ac=new A;master=ac.createGain();master.gain.value=sound.volume;master.connect(ac.destination)
 // air conditioning
 const n=noise(2,true),f=ac.createBiquadFilter(),g=ac.createGain();f.type='lowpass';f.frequency.value=210;g.gain.value=.035;n.connect(f).connect(g).connect(master);n.start();hum=g;for(let k=0;k<clips.length;k++)ready(k)
}
export function setVolume(v){sound.volume=v;if(master)master.gain.value=v}
function noise(sec,loop){const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource();s.buffer=b;s.loop=!!loop;return s}
function burst(freq,q,dur,vol,type='bandpass',when=0){if(!ac)return;const t=ac.currentTime+when,n=noise(Math.max(.05,dur)),f=ac.createBiquadFilter(),g=ac.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(f).connect(g).connect(master);n.start(t);n.stop(t+dur)}
// A squeaky toy: air forced through a reed. Rough, nasal and a bit unsteady, pushed out on the squeeze and sucked back in after.
function reed(curve,dur,vol,when=0,breath=.5){
 if(!ac)return;const t=ac.currentTime+when,n=64,f=new Float32Array(n),a=new Float32Array(n);let w=0
 for(let i=0;i<n;i++){const u=i/(n-1),k=u*(curve.length-1),j=Math.min(curve.length-2,Math.floor(k));w=w*.7+(Math.random()-.5)*.05;f[i]=(curve[j]+(curve[j+1]-curve[j])*(k-j))*(1+w+.018*Math.sin(u*dur*2*Math.PI*17));a[i]=Math.max(.0001,Math.min(1,u*14)*Math.min(1,(1-u)*5)*(.8+.2*Math.sin(u*dur*2*Math.PI*31)))}
 const out=ac.createGain();out.gain.setValueAtTime(0,t);out.gain.setValueCurveAtTime(a.map(x=>x*vol),t,dur)
 const mix=ac.createGain(),drive=ac.createWaveShaper(),c=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;c[i]=Math.tanh(x*3.2+.35)-.336}drive.curve=c
 for(const [type,r,g] of [['sawtooth',1,.6],['square',1.004,.28],['sine',2.01,.25]]){const o=ac.createOscillator(),q=ac.createGain();o.type=type;o.frequency.setValueAtTime(curve[0]*r,t);o.frequency.setValueCurveAtTime(f.map(x=>x*r),t,dur);q.gain.value=g;o.connect(q).connect(mix);o.start(t);o.stop(t+dur+.02)}
 mix.connect(drive);for(const [fr,q,g] of [[1350,3.5,1],[2650,5,.8],[4300,4,.3]]){const b=ac.createBiquadFilter(),k=ac.createGain();b.type='bandpass';b.frequency.value=fr;b.Q.value=q;k.gain.value=g;drive.connect(b).connect(k).connect(out)}
 {const l=ac.createBiquadFilter(),k=ac.createGain();l.type='lowpass';l.frequency.value=1300;k.gain.value=.55;drive.connect(l).connect(k).connect(out)}
 const h=noise(dur+.05),hb=ac.createBiquadFilter(),hg=ac.createGain();hb.type='bandpass';hb.frequency.value=3000;hb.Q.value=.9;hg.gain.value=breath;h.connect(hb).connect(hg).connect(out);h.start(t);h.stop(t+dur)
 out.connect(master)
}
export const useContext=(c,out)=>{ac=c;master=out||c.destination} // for checking sounds without speakers
function tone(a,b,dur,vol,type='sine',when=0){if(!ac)return;const t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(master);o.start(t);o.stop(t+dur)}
 // what things sound like when they land
const HIT={wood:[190,95,.13,'triangle',620],metal:[540,330,.24,'square',2600],plastic:[330,190,.07,'triangle',1500],paper:[0,0,.09,'',900],card:[120,70,.1,'sine',420],china:[1150,900,.09,'triangle',3200],glass:[1700,1350,.12,'sine',4200],can:[900,620,.13,'square',3000],soft:[85,55,.1,'sine',240],rubber:[210,120,.12,'sine',520]}
const clips=[];export function loadClips(buf){const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));h.clips.forEach(([o,l],i)=>clips[i]={raw:buf.slice(4+n+o,4+n+o+l)})}
const ready=i=>{const c=clips[i];if(c&&ac&&!c.asked){c.asked=true;ac.decodeAudioData(c.raw.slice(0),b=>c.b=b,()=>{})}return c?.b}
let eng=null,lastHit=0,wind=null,windK=0
export const sfx={
 hit(kind,v){if(!ac||v<.02||ac.currentTime-lastHit<.012)return;lastHit=ac.currentTime;const h=HIT[kind]||HIT.wood,j=.88+Math.random()*.26,sq=h[3]==='square'?.16:.5;if(h[0])tone(h[0]*j,h[1]*j,h[2],Math.min(.6,v)*sq,h[3]);burst(h[4]*j,.9,h[2]*.6,Math.min(.5,v)*.6)},
 smash(big){if(!ac)return;const n=big?11:6;burst(5200,.6,big?.5:.28,big?.5:.32,'highpass');for(let i=0;i<n;i++)tone(1700+Math.random()*3400,1200+Math.random()*1800,.05+Math.random()*.12,.09,'sine',.02+Math.random()*(big?.5:.24))},
 zap(){if(!ac)return;for(let i=0;i<5;i++)burst(2400+Math.random()*3600,3,.03+Math.random()*.05,.35,'bandpass',i*.045+Math.random()*.03)},splash(k=1){burst(620,.7,.2+.16*k,.34*k);burst(1700,1,.16,.2*k,'bandpass',.04);for(let i=0;i<Math.ceil(6*k);i++){const f=500+Math.random()*900;tone(f,f*1.7,.05,.06*k,'sine',.06+Math.random()*.34)}},rip(){burst(2600,.8,.2,.3)},heave(){burst(240,.9,.18,.25,'lowpass')},
 shock(v=1){if(!ac)return;for(let i=0;i<15;i++){tone(98+Math.random()*24,88,.13,.2*v,'sawtooth',i*.1);burst(2600+Math.random()*3400,3,.05,.28*v,'bandpass',i*.1+Math.random()*.05)}}, // a second and a half of somebody being electrocuted
 // the street: wind and far-off traffic, and in the nice office a bird or two
 outdoors(k){if(!ac)return;if(!wind){const n=noise(3,true),f=ac.createBiquadFilter(),l=ac.createOscillator(),q=ac.createGain();wind=ac.createGain();wind.gain.value=0;f.type='lowpass';f.frequency.value=420;l.frequency.value=.11;q.gain.value=170;l.connect(q).connect(f.frequency);l.start();n.connect(f).connect(wind).connect(master);n.start()}
  if(Math.abs(k-windK)<.01)return;windK=k;wind.gain.setTargetAtTime(k*.085,ac.currentTime,.25);hum?.gain.setTargetAtTime(.035*(1-k*.85),ac.currentTime,.25)},
 // a real recording that keeps going, and gets quieter as you walk off
 recording(i){if(!ac)return null;for(let k=0;k<clips.length;k++)ready(k);const b=ready(i);if(!b)return null;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=0;s.connect(g).connect(master);s.start();return {length:b.duration,volume:v=>g.gain.setTargetAtTime(v*.8,ac.currentTime,.06),stop:()=>{try{s.stop()}catch{}}}},
 car(p){tone(120,58,.16,Math.min(.8,.3+p*.07),'triangle');burst(900,.8,.09,Math.min(.6,.2+p*.05));tone(410,250,.2,.08,'square')},alarm(v,on){if(!ac||v<=0)return;const t=ac.currentTime;for(const f of on?[880,1320]:[660,990]){const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.055*v,t+.015);g.gain.setValueAtTime(.055*v,t+.42);g.gain.linearRampToValueAtTime(.0001,t+.46);o.connect(g).connect(master);o.start(t);o.stop(t+.48)}},
 // an engine: two rough notes and a bit of rattle, faster and brighter as the revs go up
 engine(on,revs=0,load=0,slip=0){if(!ac)return;const t=ac.currentTime;if(on&&!eng){const g=ac.createGain(),lp=ac.createBiquadFilter(),sh=ac.createWaveShaper(),c=new Float32Array(257);for(let i=0;i<257;i++)c[i]=Math.tanh((i/128-1)*2.6);sh.curve=c;lp.type='lowpass';lp.Q.value=1.4;g.gain.value=0;const o=[[1,.5,'sawtooth'],[.5,.55,'square'],[1.51,.18,'sawtooth']].map(([r,v,k])=>{const q=ac.createOscillator(),a=ac.createGain();q.type=k;a.gain.value=v;q.connect(a).connect(sh);q.start();return [q,r]});const n=noise(2,true),nf=ac.createBiquadFilter(),ng=ac.createGain();nf.type='bandpass';nf.frequency.value=900;nf.Q.value=.6;ng.gain.value=.05;n.connect(nf).connect(ng).connect(g);n.start();const s=noise(2,true),sf=ac.createBiquadFilter(),sg=ac.createGain();sf.type='bandpass';sf.frequency.value=2300;sf.Q.value=5;sg.gain.value=0;s.connect(sf).connect(sg).connect(master);s.start();sh.connect(lp).connect(g).connect(master);eng={g,lp,o,n,s,sg,ng};burst(300,1.2,.5,.3);for(let i=0;i<4;i++)tone(95,70,.08,.3,'sawtooth',i*.11)}
  if(!eng)return;if(!on){const e=eng;eng=null;e.g.gain.setTargetAtTime(0,t,.12);e.sg.gain.setTargetAtTime(0,t,.05);setTimeout(()=>{for(const q of [...e.o.map(x=>x[0]),e.n,e.s])try{q.stop()}catch{}e.g.disconnect();e.sg.disconnect()},900);return}
  const f=34+revs*92;for(const [q,r] of eng.o)q.frequency.setTargetAtTime(f*r,t,.04);eng.lp.frequency.setTargetAtTime(240+revs*900+load*700,t,.05);eng.g.gain.setTargetAtTime(.075+revs*.06+load*.05,t,.08);eng.sg.gain.setTargetAtTime(Math.min(.2,Math.max(0,slip-1.6)*.07),t,.05)},
 // the engine giving up: slower and slower knocks, then a hiss
 stall(){if(!ac)return;for(let i=0;i<7;i++){const w=.05+i*i*.022;tone(88-i*7,46,.09,.42-.03*i,'sawtooth',w);burst(420,1.1,.06,.3,'bandpass',w)}burst(3600,.7,1.9,.16,'highpass',.5);tone(300,120,.3,.12,'square',1.2)},
 cough(){if(!ac)return;tone(130,48,.1,.5,'sawtooth');burst(650,.9,.09,.45)},
 starter(){if(!ac)return;for(let i=0;i<8;i++){tone(150+(i%2)*26,118,.075,.2,'sawtooth',i*.105);burst(1100,1.6,.05,.13,'bandpass',i*.105)}tone(120,62,.22,.2,'sawtooth',.86)},
 hiss(){if(!ac)return;burst(4200,.6,1.3,.1,'highpass')},
 toot(){if(!ac)return;for(const f of [415,522]){tone(f,f*.99,.42,.16,'square');tone(f*2,f*1.98,.42,.05,'sawtooth')}},crash(k){const v=Math.min(1,k/9);tone(92,34,.3,.5+.4*v,'triangle');burst(700,.6,.22,.4+.5*v,'lowpass');burst(2600,.9,.12,.25*v+.08);if(v>.45)for(let i=0;i<5;i++)tone(1500+Math.random()*2600,1100,.06,.07,'sine',.03+Math.random()*.25);tone(430,240,.24,.1,'square')},clunk(){tone(180,80,.1,.6,'triangle');burst(1300,1.4,.05,.4);burst(500,1,.12,.3,'lowpass',.03)},
 pin(k=1){tone(2900+Math.random()*900,1500,.022,.2*k,'triangle');burst(5200,2.5,.018,.26*k);burst(2100,1.6,.03,.12*k,'bandpass',.012)},
 bar(){burst(1800,1.6,.05,.4);tone(260,120,.12,.35,'triangle');burst(420,.7,.4,.16,'lowpass',.05)},
 step(){burst(260+Math.random()*120,1.2,.07,.12,'lowpass')},swing(){burst(900,.8,.16,.22)},
 jab(big){tone(big?170:210+Math.random()*50,big?42:75,big?.2:.09,big?.85:.5);burst(big?1500:2100+Math.random()*700,.8,big?.09:.04,big?.6:.38);burst(420,.8,big?.12:.06,.5,'lowpass');if(big)burst(260,.7,.3,.3,'lowpass',.03)},
 thud(){tone(150,48,.17,.7);burst(700,.7,.06,.5,'lowpass')},crack(){tone(320,70,.12,.6,'triangle');burst(2400,.8,.05,.6)},
 bonk(){tone(230,90,.22,.8);tone(520,300,.1,.25,'triangle')},squeak(k=1){const j=.92+Math.random()*.18;if(k>.7){reed([560*j,930*j,1080*j,1010*j,900*j,640*j],.46+Math.random()*.12,.42,0,.13);reed([420*j,610*j,540*j,390*j],.3,.13,.6,.35)}else{reed([700*j,1120*j,1000*j],.13,.3*k+.08,0,.13);reed([760*j,560*j],.12,.1,.17,.35)}},
 door(){burst(500,.6,.32,.1,'lowpass')},pick(){tone(420,640,.09,.18,'triangle')},bell(){for(const [at,v] of [[0,1],[.34,.7],[.68,.85]])for(const [k,d,g] of [[.5,1.5,.05],[1,1.3,.13],[1.19,.9,.07],[1.5,.7,.05],[2,.8,.08],[2.74,.4,.05],[4.1,.18,.04]])tone(660*k,658*k,d,g*v,'sine',at)},ding(){tone(880,880,.35,.18);tone(1320,1320,.45,.14,'sine',.11)},stamp(){tone(110,60,.12,.8);burst(500,.6,.06,.4,'lowpass')},
 horn(){if(!ac)return;const t=ac.currentTime,D=.95,out=ac.createGain(),sh=ac.createWaveShaper(),c=new Float32Array(257);for(let i=0;i<257;i++)c[i]=Math.tanh((i/128-1)*4.5);sh.curve=c
  const lp=ac.createBiquadFilter(),pk=ac.createBiquadFilter(),hp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(900,t);lp.frequency.exponentialRampToValueAtTime(5200,t+.05);pk.type='peaking';pk.frequency.value=1700;pk.Q.value=1.1;pk.gain.value=8;hp.type='highpass';hp.frequency.value=260
  for(const [f,g] of [[437,.5],[440.5,.4],[554,.32],[874,.16]]){const o=ac.createOscillator(),q=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f*.86,t);o.frequency.exponentialRampToValueAtTime(f,t+.045);o.frequency.setValueAtTime(f,t+D-.1);o.frequency.exponentialRampToValueAtTime(f*.8,t+D+.08);q.gain.value=g;o.connect(q).connect(sh);o.start(t);o.stop(t+D+.1)}
  out.gain.setValueAtTime(.0001,t);out.gain.exponentialRampToValueAtTime(.2,t+.018);out.gain.setValueAtTime(.2,t+D-.03);out.gain.exponentialRampToValueAtTime(.0001,t+D+.09)
  sh.connect(lp).connect(pk).connect(hp).connect(out);out.connect(master);for(const [d,g] of [[.061,.3],[.137,.19],[.235,.12],[.36,.07]]){const e=ac.createDelay(.5),k=ac.createGain(),l=ac.createBiquadFilter();e.delayTime.value=d;k.gain.value=g;l.type='lowpass';l.frequency.value=2400;out.connect(e).connect(l).connect(k).connect(master)}
  burst(6200,.5,.12,.22,'highpass');burst(5200,.5,.34,.13,'highpass',D+.02)},drip(v){tone(760,1900,.045,.13*v);tone(1250,2300,.03,.05*v,'sine',.05)},buzz(v){tone(118,120,.5,.03*v,'sawtooth')},shred(){burst(1900,.7,1.1,.2)},snore(v){burst(170,3,.9,.32*v)},
 key(v){burst(2600+Math.random()*1400,2.5,.022,.05*v)},pour(){burst(1500,1.6,1.1,.12)}}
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
