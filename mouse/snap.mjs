// Takes one picture of a page in a hidden browser:  node snap.mjs chrome|msedge <address> <file.png>
import {createRequire} from 'module'
const need=createRequire(import.meta.url),{chromium}=need(need.resolve('playwright-core',{paths:[need.resolve('@playwright/mcp/package.json')]}))
const [,,channel,url,to]=process.argv,b=await chromium.launch({channel,headless:true})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}});p.on('dialog',d=>d.dismiss().catch(()=>{}))
 await p.goto(url,{waitUntil:'load',timeout:25000});await p.waitForTimeout(2500);await p.screenshot({path:to,timeout:20000})
}finally{await b.close()}
