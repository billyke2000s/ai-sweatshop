// Listening: takes the microphone, sends it to the listener on this PC (ears.py, through office.py) a bit at a time,
// and hands back all the words so far, over and over, while you are still talking.
const RATE=16000,MOST=RATE*4 // office.py takes at most 200 KB at once, which is about 4 seconds
const TAP='registerProcessor("tap",class extends AudioWorkletProcessor{process([i]){if(i[0])this.port.postMessage(i[0].slice());return true}})'
export const canHear=()=>!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode)
export const FAULTS={NotAllowedError:'The browser has blocked the microphone. Click the icon at the left end of the address bar, allow the microphone, then press Say it again.',NotFoundError:'I cannot find a microphone on this PC.',NotReadableError:'Windows would not hand over that microphone. Another program may be using it. Try picking a different one.'}
const b64=a=>{const b=new Uint8Array(a.buffer);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
export async function mics(){return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default'&&d.deviceId!=='communications'&&d.deviceId)}
const take=id=>navigator.mediaDevices.getUserMedia({audio:{...(id?{deviceId:{exact:id}}:{}),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
// send(body) asks the office. words(text), level(0 to 1) and fault(error) are told as it goes
export async function listen({mic,send,words,level,fault}){
 const stream=await take(mic).catch(e=>{if(mic&&/Overconstrained|NotFound/.test(e.name))return take();throw e}),ac=new AudioContext({sampleRate:RATE}),id=Math.random().toString(36).slice(2,12)
 let parts=[],have=0,busy=false,ending=false,over=false,done;const finished=new Promise(r=>done=r)
 const release=()=>{for(const t of stream.getTracks())t.stop();ac.close().catch(()=>{})},shut=()=>{if(over)return;over=true;release();done()}
 const pump=async()=>{
  if(busy||over||(!ending&&have<RATE*.3))return
  busy=true;const all=new Int16Array(have);let o=0;for(const p of parts){all.set(p,o);o+=p.length}
  const now=all.slice(0,MOST),left=all.slice(MOST),more=left.length>0,end=ending&&!more;parts=more?[left]:[];have=left.length
  try{const r=await send({op:'listen',id,pcm:b64(now),more,end});if(!over&&!more)words(r.text);if(end)shut()}catch(e){if(!over){shut();fault(e)}}
  busy=false;pump()}
 try{
  const url=URL.createObjectURL(new Blob([TAP],{type:'text/javascript'}));await ac.audioWorklet.addModule(url);URL.revokeObjectURL(url);await ac.resume()
  const tap=new AudioWorkletNode(ac,'tap',{numberOfOutputs:0});ac.createMediaStreamSource(stream).connect(tap)
  tap.port.onmessage=({data})=>{if(ending||over)return;const p=new Int16Array(data.length);let top=0;for(let i=0;i<p.length;i++){const v=Math.max(-1,Math.min(1,data[i]));top=Math.max(top,Math.abs(v));p[i]=v*32767}parts.push(p);have+=p.length;level(top);pump()}
 }catch(e){shut();throw e}
 stream.getAudioTracks()[0].onended=()=>{if(!ending&&!over){shut();fault(Error('The microphone was unplugged or turned off.'))}}
 return {name:stream.getAudioTracks()[0].label,device:stream.getAudioTracks()[0].getSettings().deviceId,
  stop(){if(!ending&&!over){ending=true;release();pump()}return finished}, // hears the last words first
  drop:shut}
}
// The browser's own service, for when the listener has not been fetched. It sends sound to Google or Microsoft and only
// ever hears the microphone Windows has as its default, so it is second best
const WHY={'not-allowed':FAULTS.NotAllowedError,'service-not-allowed':'This browser has its speech service turned off.','audio-capture':FAULTS.NotFoundError,network:'This browser could not reach its speech service.','no-speech':'The browser heard nothing. It only listens to the microphone Windows has as its default.'},ADD=' For listening that works on this PC, double-click "Add listening" in the Obskyra Studio folder.'
export function online(S,{words,fault}){return new Promise((yes,no)=>{
 const on=new S;let live=false,over=false,done;const finished=new Promise(r=>done=r),bad=e=>{if(over)return;over=true;done();const x=Error((WHY[e]||'The browser stopped listening.')+(e==='not-allowed'?'':ADD));live?fault(x):no(x)}
 on.lang='en-GB';on.interimResults=true;on.continuous=true;on.onresult=e=>{if(!over)words([...e.results].map(r=>r[0].transcript.trim()).join(' '))}
 on.onerror=e=>bad(e.error);on.onend=()=>{if(ending){over=true;done()}else bad('')};let ending=false
 on.onstart=()=>{live=true;yes({stop(){ending=true;on.stop();setTimeout(()=>{over=true;done()},2500);return finished},drop(){over=true;on.abort();done()}})};on.start()})}
