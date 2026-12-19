import {env} from 'cloudflare:workers'
import {digest} from '../access/identity'
import {config,seal,unseal} from './client'
import {generate} from '../security/check'
import {phone} from '../../phone.mjs'
export const binding=(p:any)=>digest(JSON.stringify([p.id,p.accountId||'',phone(p.phone),p.name]))
export async function receive(e:any){
 if(e.type!=='message'||e.source?.type!=='user'||e.message?.type!=='text'||!/^U[a-f0-9]{32}$/.test(e.source.userId))return
 const code=e.message.text.trim()
 if(!/^TF-DM-[a-f0-9]{32}$/.test(code))return
 const id=e.source.userId
 await env.DB!.prepare('UPDATE OR IGNORE direct_line SET peer=?,recipient=?,pair=NULL,expires=0 WHERE pair=? AND expires>?')
 .bind(await digest(id),await seal('recipient',id),await digest(code),Date.now()).run()
}
export async function sendOtp(p:any,subject:string){
 const row=await env.DB!.prepare('SELECT recipient FROM direct_line WHERE person=? AND binding=?').bind(p.id,await binding(p)).first<string>('recipient')
 const c=await config()
 if(!row||!c?.enabled)return false
 const {secret:to}=await unseal(row)
 if(!/^U[a-f0-9]{32}$/.test(to))return false
 const value=await generate(subject)
 if(!value)return false
 const {token}=await unseal(c.sealed)
 const r=await fetch('https://api.line.me/v2/bot/message/push',{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({to,messages:[{type:'text',text:'รหัสเข้าใบงาน Teamflow '+value+' ใช้ได้ 10 นาที ห้ามส่งต่อ หากไม่ได้ขอรหัสให้แจ้งหัวหน้า'}]})})
 return r.ok
}
