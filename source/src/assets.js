// Every file is delivered as a small script so the office opens both from the
// local server and by double-clicking index.html.
// BUILD is filled in by build.mjs, so a browser never keeps last version's files.
const waiting={},store=window.__office_assets??={}
window.__asset=(name,b64)=>{
 let u;if(Uint8Array.fromBase64)u=Uint8Array.fromBase64(b64);else{const s=atob(b64);u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i)}
 store[name]=u.buffer;waiting[name]?.(u.buffer)
}
export function asset(name){
 if(store[name])return Promise.resolve(store[name])
 return new Promise((ok,no)=>{waiting[name]=ok;const s=document.createElement('script');s.src='assets/'+name+'.js?'+BUILD;s.onerror=()=>no(Error('Missing file: assets/'+name+'.js'));document.head.append(s)})
}
