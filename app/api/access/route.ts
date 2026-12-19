import {record} from '../security/history'
import {env} from 'cloudflare:workers'
import {identity} from './identity'
export async function GET(){
 const user=await identity()
 if(!user||user.level==='member')return new Response(null,{status:403})
 const accounts=await env.DB!.prepare('select a.uid,a.email,a.level,a.firstName,a.lastName,c.verified from accounts a left join credentials c on a.uid=c.uid order by a.email').all()
 return Response.json(accounts.results,{headers:{'Cache-Control':'no-store'}})
}
export async function POST(r:Request){
 const user=await identity()
 if(user?.level!=='owner'||!r.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403})
 const {uid,level,action}=await r.json() as any
 if(action==='remove'){
 if(typeof uid!=='string'||!uid||uid===user.uid)return new Response(null,{status:403})
 const db=env.DB!
 const target=await db.prepare('SELECT email FROM accounts WHERE uid=? AND uid NOT IN (SELECT uid FROM principal)').bind(uid).first<{email:string}>()
 if(!target)return new Response(null,{status:404})
 const row=await db.prepare('SELECT revision,content FROM board WHERE id=1').first<{revision:number,content:string}>()
 const board=row?JSON.parse(row.content):null
 const person=board?.people.find((p:any)=>p.accountId===uid)
 // Every destructive statement checks the same board revision inside this transaction.
 const check=' AND COALESCE((SELECT revision FROM board WHERE id=1),0)=?'
 const rev=row?.revision||0
 const actions=[
 db.prepare('DELETE FROM accounts WHERE uid=? AND email=?'+check).bind(uid,target.email,rev),
 record(user.email,'ลบบัญชี',{uid}),
 db.prepare('DELETE FROM factors WHERE uid=?'+check).bind(uid,rev),
 db.prepare('DELETE FROM sessions WHERE uid=?'+check).bind(uid,rev),
 db.prepare('DELETE FROM credentials WHERE uid=?'+check).bind(uid,rev),
 db.prepare('DELETE FROM invitations WHERE lower(trim(email))=lower(trim(?))'+check).bind(target.email,rev)
 ]
 if(person){
 actions.push(db.prepare('DELETE FROM direct_line WHERE person=?'+check).bind(person.id,rev))
 person.accountId=''
 person.phone=''
 actions.push(db.prepare(`DELETE FROM job_cards WHERE task IN
 (SELECT json_extract(t.value,'$.id') FROM board b,json_each(b.content,'$.tasks') t
 WHERE b.id=1 AND (json_extract(t.value,'$.owner')=? OR EXISTS(SELECT 1 FROM json_each(t.value,'$.owners') a WHERE a.value=?)))`+check).bind(person.id,person.id,rev))
 actions.push(db.prepare('UPDATE board SET revision=revision+1,content=? WHERE id=1 AND revision=?').bind(JSON.stringify(board),rev))
 }
 const result=await db.batch(actions)
 return Response.json({ok:!!result[0].meta.changes},{status:result[0].meta.changes?200:409})
 }
 if(typeof uid!=='string'||uid===user.uid||!['lead','member'].includes(level))return new Response(null,{status:400})
 const db=env.DB!
 const [result]=await db.batch([db.prepare('update accounts set level=? where uid=? AND uid NOT IN (SELECT uid FROM principal)').bind(level,uid),record(user.email,'เปลี่ยนสิทธิ์',{uid,level}),db.prepare('DELETE FROM sessions WHERE uid=?').bind(uid)])
 return Response.json({ok:true},{status:result.meta.changes?200:404})
}
