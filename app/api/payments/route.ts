import {mediaType} from '../security/upload.mjs'
import {save} from '../security/history'
import {recheck} from '../security/password'
import {proof} from './review'
import {ownPayments} from '../my-pay/personal'
import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
import {approved,balance,paidIndex} from '../../settlement.mjs'
import {stamp} from '../../labor.mjs'
const fail=(error:string,status=400)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}})
const valid=(v:string)=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const conflict=()=>fail('ข้อมูลเปลี่ยนแปลง กรุณาโหลดหน้าใหม่และตรวจยอดก่อนบันทึกอีกครั้ง',409)
export async function GET(r:Request){
 const user=await identity()
 if(!user)return fail('ไม่มีสิทธิ์เปิดสลิป',403)
 const id=new URL(r.url).searchParams.get('id')
 if(!id||!/^[0-9a-f-]{36}$/.test(id))return fail('ไม่พบสลิป',404)
 const raw=await env.DB!.prepare('select content from board where id=1').first<string>('content')
 const board=raw?JSON.parse(raw):null
 const allowed=user.level==='member'?ownPayments(board,user.uid):['owner','lead'].includes(user.level)?board?.payments||[]:[]
 const payment=allowed.find((p:any)=>p.id===id)
 if(!payment?.slip)return fail('ไม่พบสลิป',404)
 if(!env.BUCKET)return fail('ยังไม่ได้เปิดใช้งานพื้นที่จัดเก็บสลิป',503)
 const file=await env.BUCKET!.get('payroll/'+payment.slip)
 if(!file)return fail('ไม่พบสลิป',404)
 const review=user.level==='member'&&r.headers.get('x-teamflow')==='review-slip'?await proof(user.uid,payment):''
 return new Response(file.body,{headers:{...(review?{'X-Review-Proof':review}:{}),'Content-Type':file.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','Content-Security-Policy':"sandbox; default-src 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
}
export async function POST(r:Request){
 const user=await identity()
 if(!user||user.level==='member')return fail('ไม่มีสิทธิ์บันทึกการจ่าย',403)
 if(r.headers.get('x-teamflow')!=='payment'||!r.headers.get('content-type')?.startsWith('multipart/form-data'))return fail('รูปแบบไม่ถูกต้อง')
 if(Number(r.headers.get('content-length'))>8500000)return fail('สลิปต้องไม่เกิน 8 MB')
 const form=await r.formData()
 const field=(k:string)=>String(form.get(k)??'')
 if(!await recheck(user.uid,field('password')))return fail('รหัสผ่านไม่ถูกต้องหรือยืนยันบ่อยเกินไป กรุณาลองใหม่ภายหลัง',403)
 const reason=field('reason').trim()
 if(field('action')==='void'&&(!reason||reason.length>300))return fail('กรุณาระบุเหตุผลยกเลิกการจ่าย')
 const revision=Number(field('revision')),db=env.DB!
 const raw=await db.prepare('select content from board where id=1 and revision=?').bind(revision).first<string>('content')
 if(!raw)return conflict()
 const board=JSON.parse(raw),action=field('action'),today=stamp().slice(0,10)
 const payments=board.payments??=[]
 let entry=payments.find((p:any)=>p.id===field('id')&&!p.voidAt)
 if(action==='pay'){
 const from=field('from'),to=field('to'),date=field('date'),person=Number(field('person'))
 if(!valid(from)||!valid(to)||from>to||!valid(date)||date>today)return fail('กรุณาตรวจสอบงวดและวันที่จ่าย')
 let selection
 try{selection=JSON.parse(field('taskIds'))}catch{return fail('กรุณาเลือกใบงานที่ต้องการจ่าย')}
 if(!Array.isArray(selection)||!selection.length||!selection.every(Number.isSafeInteger)||new Set(selection).size!==selection.length)return fail('กรุณาตรวจสอบใบงานที่เลือก')
 const tasks=new Map<number,any>(board.tasks.map((t:any)=>[t.id,t]))
 const paid=paidIndex(payments),ids:string[]=[],items=[]
 let due=0
 for(const id of selection){
 const t=tasks.get(id)
 if(!t||!approved(t))return conflict()
 const rows=(t.logs||[]).filter((l:any)=>l.person===person&&l.start.slice(0,10)>=from&&l.start.slice(0,10)<=to).map((l:any)=>({...l,approved:true}))
 const part=balance(rows,paid)
 if(!part.due)return conflict()
 ids.push(...part.ids)
 due+=part.due
 items.push({code:'TF-'+String(id).padStart(3,'0'),name:t.name,amount:part.due})
 }
 if(!Number.isSafeInteger(due)||due<=0||due!==Number(field('amount')))return conflict()
 entry={id:crypto.randomUUID(),person,date,from,to,amount:due,items,logs:ids,created:Date.now()}
 payments.unshift(entry)
 }else if(!entry)return conflict()
 else if(action==='void')entry.voidAt=Date.now()
 else if(action!=='attach'||entry.slip)return fail('ไม่สามารถแก้ไขรายการนี้ได้')
 const file=form.get('file')
 let key=''
 if(action==='attach'&&!(file instanceof File))return fail('กรุณาเลือกสลิป')
 if(file instanceof File&&action!=='void'){
 if(!env.BUCKET)return fail('ยังไม่ได้เปิดใช้งานพื้นที่จัดเก็บสลิป',503)
 if(!file.size||file.size>8388608)return fail('ขนาดสลิปต้องไม่เกิน 8 MB')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const type=mediaType(bytes)
 if(!type)return fail('รองรับสลิป JPG, PNG หรือ PDF')
 entry.slip=crypto.randomUUID()
 key='payroll/'+entry.slip
 await env.BUCKET!.put(key,bytes,{httpMetadata:{contentType:type}})
 }
 const content=JSON.stringify(board)
 if(new TextEncoder().encode(content).length>1800000){if(key)await env.BUCKET!.delete(key);return fail('ข้อมูลเกินขนาดที่บันทึกได้')}
 const result=await save(db.prepare('update board set content=?,revision=revision+1 where id=1 and revision=?').bind(content,revision),user.email,action,revision,raw,board,{id:entry.id,reason:action==='void'?reason:''})
 if(!result.meta.changes){if(key)await env.BUCKET!.delete(key);return conflict()}
 return Response.json({board,revision:revision+1},{headers:{'Cache-Control':'private, no-store'}})
}
