import {env} from 'cloudflare:workers'
const utf=new TextEncoder()
const b64=(v:Uint8Array)=>btoa(String.fromCharCode(...v))
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function key(){
 if(!env.INVITE_SIGNING_KEY)throw Error('Missing key')
 const raw=await crypto.subtle.digest('SHA-256',utf.encode('teamflow-line-v1:'+env.INVITE_SIGNING_KEY))
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
export async function seal(token:string,secret:string){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const value=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),utf.encode(JSON.stringify({token,secret})))
 return b64(iv)+'.'+b64(new Uint8Array(value))
}
export async function unseal(s:string):Promise<{token:string,secret:string}>{
 const [iv,v]=s.split('.')
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},await key(),bytes(v))))
}
export async function signed(secret:string,body:ArrayBuffer,signature:string){
 if(!secret||!signature)return false
 const sk=await crypto.subtle.importKey('raw',utf.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 try{return await crypto.subtle.verify('HMAC',sk,bytes(signature),body)}catch{return false}
}
export type Config={candidate:string|null,groupKey?:string,sealed:string,bot:string,gid:string|null,label:string|null,enabled:number,pair:string|null,until:number}
export const config=()=>env.DB!.prepare('SELECT * FROM line_setup WHERE id=1').first<Config>()
const base='https://api.line.me/v2/bot/'
export class LineError extends Error {
 constructor(public status:number){super('LINE')}
}
export async function info(token:string,path:string){
 const r=await fetch(base+path,{headers:{Authorization:'Bearer '+token},redirect:'manual',signal:AbortSignal.timeout(6000)})
 if(!r.ok)throw new LineError(r.status)
 return await r.json() as any
}
export async function group(token:string,gid:string){
 if(!/^C[a-f0-9]{32}$/i.test(gid))throw Error('Group')
 const data=await info(token,'group/'+gid+'/summary')
 if(data.groupId!==gid||!data.groupName)throw Error('Group')
 return data.groupName
}
export async function push(token:string,to:string,task:any,code:string,key:string,names:string[]){
 const label='TF-'+String(task.id).padStart(3,'0')
 const uri='https://rb.oat-anuchai13.workers.dev/line#c='+code
 const field=(title:string,value:string)=>({type:'box',layout:'vertical',spacing:'xs',contents:[
 {type:'text',text:title,size:'xs',weight:'bold',color:'#087B50'},
 {type:'text',text:value||'ไม่ได้ระบุ',size:'sm',wrap:true,color:'#142F56'}]})
 const steps=(task.steps||[]).map((s:any)=>s.name?.trim()).filter(Boolean).map((s:string,i:number)=>(i+1)+'. '+s)
 const description=[task.desc?.trim(),...steps].filter(Boolean).join('\n')
 const fields=[field('ผู้รับผิดชอบ',names.join(' • ')),field('สถานที่ทำงาน',task.site?.trim()),field('รายละเอียดงาน',description)]
 const bubble={type:'bubble',
 header:{type:'box',layout:'vertical',backgroundColor:'#163970',contents:[{type:'text',text:'Teamflow   /   '+label,weight:'bold',color:'#FFFFFF'}]},
 body:{type:'box',layout:'vertical',spacing:'md',contents:[
 {type:'text',text:task.name,wrap:true,weight:'bold',size:'xl',color:'#142F56'},
 {type:'text',text:'กำหนดส่ง '+task.due.split('-').reverse().join('/'),size:'sm',color:'#3F536B'},
 {type:'separator',color:'#DBE5EF'},...fields]},
 footer:{type:'box',layout:'vertical',contents:[{type:'button',style:'primary',color:'#087B50',action:{type:'uri',label:'เปิดใบงาน',uri}},{type:'button',style:'link',color:'#087B50',action:{type:'uri',label:'ส่งงาน',uri:uri+'&submit=1'}}]}}
 const messages:any[]=[{type:'flex',altText:('ใบงาน '+label+' · '+task.name).slice(0,380),contents:bubble}]
 // Keep the Flex bubble small and continue lengthy job details in the same push.
 for(const f of [...fields].reverse()){
 if(utf.encode(JSON.stringify(bubble)).length<=11500)break
 const text=f.contents[1].text
 if(text.length<220)continue
 f.contents[1].text=Array.from(text).slice(0,170).join('')+'… ดูต่อในใบงาน'
 const parts=Array.from(label+' · '+f.contents[0].text+'\n'+text)
 while(parts.length&&messages.length<5)messages.push({type:'text',text:parts.splice(0,2400).join('')})
 }
 return pushMessages(token,to,messages,key)
}
export async function pushMessages(token:string,to:string,messages:unknown[],key:string){
 const payload=JSON.stringify({to,messages})
 for(let i=0;i<2;i++){
 try{
 const r=await fetch(base+'message/push',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(4500),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-Line-Retry-Key':key},body:payload})
 if(r.ok||r.status===409&&r.headers.has('x-line-accepted-request-id'))return 'sent'
 if(r.status<500)return 'failed'
 }catch{}
 }
 return 'unknown'
}
