import {env} from 'cloudflare:workers'
import {identity} from '../../access/identity'
import {config} from '../client'
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
 const user=await identity()
 if(!user||user.level==='member')return reply({},403)
 const db=env.DB!
 const [groups,c,rows,count]=await Promise.all([
 db.prepare('SELECT key,label,intake,lastIntake,intakeResult FROM line_groups ORDER BY label,key').all().then(r=>r.results),config(),
 db.prepare("SELECT id,source,label,message,received,detection FROM line_requests WHERE status='pending' ORDER BY received,id LIMIT 100").all(),
 db.prepare("SELECT count(*) AS n FROM line_requests WHERE status='pending'").first<number>('n')
 ])
 return reply({groups,enabled:!!c?.enabled,rows:rows.results,count})
}
export async function POST(req:Request){
 const user=await identity()
 if(!user||user.level==='member'||req.headers.get('x-teamflow')!=='intake'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
 const v=await req.json().catch(()=>null) as any
 const db=env.DB!
 if(v?.action==='toggle'&&typeof v.key==='string'&&typeof v.enabled==='boolean'){
 if(user.level!=='owner')return reply({},403)
 const result=await db.prepare('UPDATE line_groups SET intake=?,lastIntake=NULL,intakeResult=NULL WHERE key=?').bind(v.enabled?1:0,v.key).run()
 return result.meta.changes?reply({ok:true}):reply({error:'กลุ่มนี้ถูกยกเลิกแล้ว'},409)
 }
 if(v?.action==='reject'&&typeof v.id==='string'){
 const result=await db.prepare("UPDATE line_requests SET status='rejected',message='',actor=?,decided=? WHERE id=? AND status='pending'").bind(user.email,Date.now(),v.id).run()
 return result.meta.changes?reply({ok:true}):reply({error:'คำขอนี้ถูกดำเนินการแล้ว'},409)
 }
 return reply({},400)
}
