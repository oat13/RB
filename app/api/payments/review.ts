import {env} from 'cloudflare:workers'
const encoder=new TextEncoder()
export async function proof(uid:string,p:any){
 if(!env.INVITE_SIGNING_KEY)throw Error('Missing signing key')
 const key=await crypto.subtle.importKey('raw',encoder.encode(env.INVITE_SIGNING_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const message=JSON.stringify(['receipt-v1',uid,p.person,p.id,p.slip,p.amount,p.date])
 const bytes=await crypto.subtle.sign('HMAC',key,encoder.encode(message))
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
