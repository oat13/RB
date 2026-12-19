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
 for(const e of events||[])await receive(e)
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
