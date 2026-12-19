import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
export async function GET(){
 const user=await identity()
 if(user?.level!=='owner')return new Response(null,{status:403})
 const db=env.DB!
 const rows=await db.prepare('SELECT * FROM history ORDER BY id DESC LIMIT 50').all()
 const backup=await db.prepare('SELECT stamp,revision FROM snapshots ORDER BY revision DESC LIMIT 1').first()
 const linked=await db.prepare('SELECT person,binding FROM direct_line WHERE recipient IS NOT NULL').all()
 const raw=await db.prepare('SELECT content FROM board WHERE id=1').first<string>('content')
 const board=raw?JSON.parse(raw):{}
 const people=board.people||[]
 const day=86400000
 const review={
 photos:(board.tasks||[]).filter((t:any)=>t.approval?.approvedAt<Date.now()-365*day&&t.steps?.some((s:any)=>s.photos?.length)).map((t:any)=>t.id),
 slips:(board.payments||[]).filter((p:any)=>p.slip&&p.created<Date.now()-1825*day).map((p:any)=>p.date),
 inactive:people.filter((p:any)=>!p.accountId&&!(board.tasks||[]).some((t:any)=>(t.owners||[t.owner]).includes(p.id))).map((p:any)=>p.name)
 }
 const ids=[]
 for(const row of linked.results){
 const p=people.find((x:any)=>x.id===row.person)
 if(p&&await binding(p)===row.binding)ids.push(p.id)
 }
 return Response.json({events:rows.results,backup,ids,review},{headers:{'Cache-Control':'private, no-store'}})
}
import {binding} from '../line/direct'
import {digest} from '../access/identity'
import {generate} from './check'
export async function POST(req:Request){
 const user=await identity()
 if(user?.level!=='owner'||req.headers.get('x-teamflow')!=='security')return new Response(null,{status:403})
 const {action,person,email}=await req.json() as any
 const db=env.DB!
 if(action==='email'&&typeof email==='string'&&email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){
 const address=email.trim().toLowerCase()
 const otp=await generate('mail:'+await digest(address))
 if(otp)await db.prepare('INSERT INTO history(stamp,actor,action,detail) VALUES(?,?,?,?)').bind(Date.now(),user.email,'ออกโค้ดยืนยันอีเมล',JSON.stringify({address})).run()
 return Response.json({otp})
 }
 const raw=await db.prepare('SELECT content FROM board WHERE id=1').first<string>('content')
 const p=raw&&JSON.parse(raw).people.find((x:any)=>x.id===person)
 if(!p?.phone||!['pair','remove'].includes(action))return new Response(null,{status:400})
 const code='TF-DM-'+crypto.randomUUID().replaceAll('-','')
 const replace=action==='pair'
 await db.batch([
 replace?db.prepare('INSERT OR REPLACE INTO direct_line(person,binding,pair,expires) VALUES(?,?,?,?)').bind(person,await binding(p),await digest(code),Date.now()+600000):
 db.prepare('DELETE FROM direct_line WHERE person=?').bind(person),
 db.prepare('INSERT INTO history(stamp,actor,action,detail) VALUES(?,?,?,?)').bind(Date.now(),user.email,replace?'ขอผูก LINE':'ยกเลิก LINE ส่วนตัว',JSON.stringify({person}))
 ])
 return Response.json({code:replace?code:null})
}
