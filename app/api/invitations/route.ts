import {endpoint,invoke} from '../gmail/mail'
import {env} from 'cloudflare:workers'
import {identity,digest} from '../access/identity'

const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
 if((await identity())?.level!=='owner')return json({},403)
 const rows=await env.DB!.prepare('SELECT * FROM invitations ORDER BY created DESC').all()
 return json(await Promise.all(rows.results.map(async row=>({...row,id:await digest(String(row.id))}))))
}
export async function POST(request:Request){
 const user=await identity()
 if(user?.level!=='owner')return json({},403)
 if(!request.headers.get('content-type')?.startsWith('application/json'))return json({},415)
 const body=await request.json().catch(()=>null) as any
 const db=env.DB!
 if(body?.action==='cancel'&&typeof body.id==='string'){
 const rows=await db.prepare('SELECT id FROM invitations').all<{id:string}>()
 const matches=await Promise.all(rows.results.map(async row=>await digest(row.id)===body.id?row.id:null))
 const id=matches.find(Boolean)
 if(!id)return json({},404)
 const r=await db.prepare('DELETE FROM invitations WHERE id=?').bind(id).run()
 return json({},r.meta.changes?200:404)
 }
 const email=typeof body?.email==='string'?body.email.trim().toLowerCase():''
 if(body?.action!=='invite'||!['member','lead'].includes(body.level)||email.length>254||!/^[a-z0-9_+.-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)||email.includes('..')||email===user.email.trim().toLowerCase())return json({error:'invalid'},400)
 const url=await endpoint()
 if(!url)return json({error:'setup'},503)
 const person=body.level==='member'&&Number.isSafeInteger(body.person)?body.person:null
 if(person!==null){
 const content=await db.prepare('SELECT content FROM board WHERE id=1').first<string>('content')
 if(!content||!JSON.parse(content).people.some((p:any)=>p.id===person&&!p.accountId))return json({error:'person'},422)
 }
 const created=Date.now(),id='gmail-'+crypto.randomUUID(),expires=created+7*86400000
 const r=await db.prepare(`INSERT INTO invitations(email,id,level,created,expires,person,delivery)
 SELECT ?,?,?,?,?,?,'sending' WHERE NOT EXISTS(SELECT 1 FROM invitations WHERE person=? AND expires>?) AND NOT EXISTS(SELECT 1 FROM accounts WHERE lower(trim(email))=?)
 ON CONFLICT(email) DO UPDATE SET id=excluded.id,level=excluded.level,created=excluded.created,expires=excluded.expires,person=excluded.person,delivery=excluded.delivery
 WHERE invitations.expires<=excluded.created`).bind(email,id,body.level,created,expires,person,person,created,email).run()
 if(!r.meta.changes)return json({error:'duplicate'},409)
 const ok=await invoke(url,{id,email,level:body.level}).catch(()=>false)
 const delivery=ok?'sent':'unknown'
 await db.prepare('UPDATE invitations SET delivery=? WHERE id=?').bind(delivery,id).run()
 return json({id:await digest(id),email,level:body.level,created,expires,person,delivery},ok?201:202)
}
