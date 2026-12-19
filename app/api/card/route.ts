import {settings,selected,groups} from '../line/groups'
import {config,unseal} from '../line/client'
import {destination,sendCard} from '../line/deliver'
import {assignees} from '../../assignees.mjs'
import {env} from 'cloudflare:workers'
import {digest,hex,identity} from '../access/identity'
import {sendOtp} from '../line/direct'
import {generate,consume} from '../security/check'
import {available,roster,signature,type Card} from './access'
import {phone} from '../../phone.mjs'
const random=(size:number)=>hex(crypto.getRandomValues(new Uint8Array(size)).buffer)
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
const gone=()=>reply({error:'ลิงก์หมดอายุ งานปิดแล้ว หรือมีการเปลี่ยนผู้รับงาน กรุณาขอลิงก์ใหม่จากหัวหน้า'},410)
export async function POST(req:Request){
 if(req.headers.get('x-teamflow')!=='card'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
 const {action,id,code,person,mobile,target,version,otp}=await req.json().catch(()=>null) as any||{}
 const db=env.DB!,now=Date.now()
 if(action==='list'||action==='enter'||action==='requestOtp'){
 if(typeof code!=='string')return gone()
 const info=await available(code)
 if(!info)return gone()
 if(action==='list')return reply({id:info.card.task,people:info.people.map((p:any)=>({id:p.id,name:p.name}))})
 const who=info.people.find((p:any)=>p.id===person)
 if(!who)return reply({error:'กรุณาเลือกชื่อผู้รับงาน'},403)
 const key=(action==='requestOtp'?'send:':'line:')+await digest(code+':'+who.id)
 const tries=await db.prepare(`INSERT INTO throttles(key,count,expires) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
 expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count`)
 .bind(key,now+600000,now,now).first<number>('count')
 if(!tries||tries>5)return reply({error:'ลองหลายครั้งเกินไป กรุณารอ 10 นาที'},429)
 if(!phone(mobile)||phone(mobile)!==phone(who.phone))return reply({error:'ชื่อและเบอร์โทรไม่ตรงกับที่หัวหน้าบันทึกไว้'},403)
 if(action==='requestOtp'){
 const sent=await sendOtp(who,'field:'+await digest(code+':'+person)).catch(()=>false)
 return sent?reply({sent:true}):reply({error:'ส่งรหัสไม่ได้ กรุณารอ 1 นาที หรือติดต่อหัวหน้าเพื่อรับรหัสส่วนตัว'},422)
 }
 if(!await consume('field:'+await digest(code+':'+person),otp))return reply({error:'รหัสใช้ครั้งเดียวไม่ถูกต้องหรือหมดอายุ ขอรหัสใหม่จากหัวหน้า'},403)
 const token='card.v3.'+random(32)
 await db.batch([
 db.prepare('DELETE FROM throttles WHERE key=? OR expires<=?').bind(key,now),
 db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
 db.prepare('INSERT INTO sessions(digest,uid,expires) VALUES(?,?,?)').bind(await digest(token),'card:'+code+':'+person,Math.min(info.card.expires,now+2*3600000))
 ])
 return reply({token})
 }
 const user=await identity()
 if(!user||user.level==='member')return reply({},403)
 if(action==='groups')return reply(await settings())
 if(action==='deliveries'){
 const rows=await db.prepare('SELECT task,status FROM line_delivery').all<{task:number,status:string}>()
 return reply(Object.fromEntries(rows.results.map(row=>[row.task,row.status])))
 }
 if(!Number.isSafeInteger(id))return reply({},403)
 if(action==='revoke'){
 await db.prepare('DELETE FROM job_cards WHERE task=?').bind(id).run()
 return reply({ok:true})
 }
 if(!['create','status','send','otp'].includes(action))return reply({},400)
 const record=await db.prepare('SELECT content,revision FROM board WHERE id=1').first<{content:string,revision:number}>()
 const raw=record?.content
 if(!raw||!record)return gone()
 const board=JSON.parse(raw),task=board.tasks.find((t:any)=>t.id===id)
 if(!task||task.state===2)return gone()
 const team=await signature(board,task)
 const current=await db.prepare('SELECT * FROM job_cards WHERE task=? AND team=? AND expires>?').bind(id,team,now).first<Card>()
 if(action==='otp'){
 if(!current||!roster(board,task).some((p:any)=>p.id===person))return gone()
 const value=await generate('field:'+await digest(current.code+':'+person))
 if(!value)return reply({error:'รอ 1 นาทีก่อนออกรหัสใหม่'},429)
 await db.prepare('INSERT INTO history(stamp,actor,action,detail) VALUES(?,?,?,?)').bind(now,user.email,'ออกรหัสหน้างาน',JSON.stringify({id,person})).run()
 return reply({otp:value})
 }
 const c=selected(await config(),await groups(),task)
 const delivery=await db.prepare('SELECT status,stamp,requestId FROM line_delivery WHERE task=?').bind(id).first<{status:string,stamp:number,requestId:string}>()
 const group=c?.enabled&&c.label&&c.gid?{label:c.label,key:await destination(c)}:null
 const stamp=await digest(JSON.stringify([record.revision,team,delivery?.requestId,current?.code]))
 const meta={group,version:stamp,delivery:delivery?{stamp:delivery.stamp,status:delivery.status}:null}

 if(action==='send'){
 const c=selected(await config(),await groups(),task)
 if(!c?.enabled||!c.gid||!c.label||target!==await destination(c)||target!==meta.group?.key||version!==meta.version)return reply({error:'ข้อมูลกลุ่มหรือใบงานเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนส่ง'},409)
 if(!assignees(task).some((uid:number)=>board.people.some((p:any)=>p.id===uid)))return reply({error:'กรุณามอบหมายงานและบันทึกก่อนส่ง'},422)
 const last=delivery?.requestId

 const {token}=await unseal(c.sealed)
 const message=await sendCard(board,task,record.revision,c,token,{previous:last||'',code:current?.code,expires:current?.expires})
 if(!message)return reply({error:'กำลังส่งหรือมีการเปลี่ยนข้อมูล กรุณาโหลดใหม่ก่อนส่งซ้ำ'},409)
 return reply({message})
 }
 if(current)return reply({code:current.code,expires:current.expires,...meta})
 if(action==='status')return reply(meta)
 if(!roster(board,task).length)return reply({error:'กรุณาบันทึกเบอร์โทรของผู้รับงานในเมนูสมาชิกทีมก่อน'},422)
 const token=random(24),expires=now+7*86400000
 await db.prepare('INSERT OR REPLACE INTO job_cards(task,code,team,expires) VALUES(?,?,?,?)').bind(id,token,team,expires).run()
 return reply({code:token,expires})
}
