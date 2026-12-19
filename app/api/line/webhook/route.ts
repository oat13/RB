import {detectOrder} from '../../../intents.mjs'
import {readRules} from '../rules/store'
import {digest} from '../../access/identity'
import {receive} from '../direct'
import {env} from 'cloudflare:workers'
import {config,unseal,signed} from '../client'
export async function POST(req:Request){
 const c=await config()
 if(!c||!req.headers.has('x-line-signature'))return new Response(null,{status:403})
 const {secret}=await unseal(c.sealed)
 const body=await req.arrayBuffer()
 if(!await signed(secret,body,req.headers.get('x-line-signature')||''))return new Response(null,{status:403})
 const events=JSON.parse(new TextDecoder().decode(body)).events
 let rules
 for(const e of events||[]){
 await receive(e)
 if(e.type!=='message'||e.source?.type!=='group'||typeof e.source.groupId!=='string')continue
 const gid=e.source.groupId,mid=e.message?.id||e.webhookEventId
 const text=e.message?.type==='text'?e.message.text:null
 const source=await env.DB!.prepare('SELECT key FROM line_groups WHERE gid=? AND intake=1').bind(gid).first<string>('key')
 if(!source)continue
 const now=Date.now()
 const status=(result:string)=>env.DB!.prepare('UPDATE line_groups SET lastIntake=?,intakeResult=? WHERE gid=? AND intake=1').bind(now,result,gid)
 if(e.mode==='standby'||!text||!mid){
 await status(e.mode==='standby'?'standby':!text?'media':!mid?'missing':'format').run()
 continue
 }
 rules??=await readRules()
 const received=Number.isSafeInteger(e.timestamp)&&e.timestamp>0&&e.timestamp<now+86400000?e.timestamp:now
 const result=detectOrder(text,rules.settings,source,received)
 if(!result.accepted||!result.fields){
 await status(result.reason.startsWith('กฎยกเว้น')?'excluded':result.reason.startsWith('พบการ')?'cancelled':result.reason.startsWith('แจ้งผล')?'progress':'format').run()
 continue
 }
 const detection=JSON.stringify({reason:result.reason,kind:result.fields.kind,priority:result.fields.priority,site:result.fields.site,machine:result.fields.machine,due:result.fields.due})
 const id=await digest(JSON.stringify([gid,String(mid)]))
 await env.DB!.batch([
 env.DB!.prepare(`INSERT OR IGNORE INTO line_requests(id,source,label,message,received,detection)
 SELECT ?,key,label,?,?,? FROM line_groups WHERE gid=? AND intake=1 AND key=?`).bind(id,text.trim(),received,detection,gid,source),
 env.DB!.prepare("UPDATE line_groups SET lastIntake=?,intakeResult=CASE WHEN changes()=1 THEN 'accepted' ELSE 'duplicate' END WHERE gid=? AND intake=1").bind(now,gid)
 ])
 }
 if(c.pair&&c.until>Date.now()){
 for(const e of events||[]){
 if(e.type!=='message'||e.source?.type!=='group'||e.message?.type!=='text'||e.message.text.trim()!==c.pair)continue
 const gid=e.source.groupId
 if(typeof gid!=='string'||!/^C[a-f0-9]{32}$/.test(gid))continue
 await env.DB!.prepare('UPDATE line_setup SET candidate=?,pair=NULL WHERE id=1 AND pair=? AND until>?').bind(gid,c.pair,Date.now()).run()
 break
 }
 }
 return new Response('OK')
}
