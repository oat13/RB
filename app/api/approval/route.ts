import {checkReport} from '../../work-order.mjs'
import {save} from '../security/history'
import {addWorker} from '../../extra-worker.mjs'
import {changeAttendance} from '../../attendance.mjs'
import {signature} from '../card/access'
import {validateBill} from '../../client-bill.mjs'
import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
import {assigned} from '../board/scope'
import {calculation} from '../../approval.mjs'
import {paidIndex} from '../../settlement.mjs'
import {stamp,checkLog} from '../../labor.mjs'
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=422)=>reply({error},status)
const conflict=()=>fail('ข้อมูลเปลี่ยนแปลง กรุณาโหลดหน้าใหม่แล้วตรวจสอบใบงานอีกครั้ง',409)
export async function POST(request:Request){
 const user=await identity()
 if(!user||request.headers.get('x-teamflow')!=='approval'||!request.headers.get('content-type')?.startsWith('application/json'))return fail('ไม่มีสิทธิ์',403)
 const {id,revision,action,reason,rows}=await request.json().catch(()=>null) as any||{}
 const member=user.level==='member'
 if(!['submit','approve','return','bill','report','adjustTime','attendance','addWorker'].includes(action)||!Number.isSafeInteger(id)||!Number.isSafeInteger(revision))return fail('ข้อมูลไม่ถูกต้อง',400)
 if(member&&action!=='submit')return fail('เฉพาะหัวหน้าที่อนุมัติได้',403)
 const db=env.DB!
 const raw=await db.prepare('select content from board where id=1 and revision=?').bind(revision).first<string>('content')
 if(!raw)return conflict()
 const board=JSON.parse(raw),t=board.tasks.find((x:any)=>x.id===id)
 if(!t||member&&!assigned(board,user.uid).tasks.some((x:any)=>x.id===id))return fail('ไม่พบใบงาน',404)
 const now=Date.now()
 let oldTeam=''
 if(action==='addWorker'){
 if(![0,1,3].includes(t.state)||t.approval?.approvedAt)return fail('ใบงานที่อนุมัติแล้วเพิ่มผู้ปฏิบัติงานไม่ได้',409)
 oldTeam=await signature(board,t)
 try{addWorker(board,t,rows)}catch(e){return fail(e instanceof Error?e.message:'เพิ่มผู้ปฏิบัติงานไม่สำเร็จ')}
 }else if(action==='attendance'){
 if(![0,1,3].includes(t.state)||t.approval?.approvedAt)return fail('ใบงานที่อนุมัติแล้วเปลี่ยนรายชื่อไม่ได้',409)
 oldTeam=await signature(board,t)
 try{changeAttendance(board,t,rows)}catch(e){return fail(e instanceof Error?e.message:'บันทึกรายชื่อไม่สำเร็จ')}
 }else if(action==='adjustTime'){
 if(![0,1,3].includes(t.state)||t.approval?.approvedAt)return fail('ใบงานที่อนุมัติแล้วแก้ไขเวลาไม่ได้',409)
 if(!Array.isArray(rows)||!rows.length||rows.length>(t.logs?.length||0))return fail('กรุณาเลือกช่วงเวลาที่ต้องการแก้ไข')
 const changed=new Set<string>(),paid=paidIndex(board.payments)
 for(const row of rows){
 const log=t.logs.find((l:any)=>l.id===row?.id)
 if(!log||changed.has(log.id)||paid.has(log.id)||Object.keys(row).some(k=>!['id','start','end','pause'].includes(k)))return fail('แก้ไขช่วงเวลานี้ไม่ได้')
 const error=checkLog(row,t)
 if(error||!row.end)return fail(error||'กรุณาระบุเวลาสิ้นสุด')
 if(log.start===row.start&&log.end===row.end&&log.pause===row.pause)continue
 changed.add(log.id)
 Object.assign(log,{start:row.start,end:row.end,pause:row.pause,individual:true})
 delete log.teamKey
 }
 if(!changed.size)return fail('ยังไม่มีการเปลี่ยนเวลา')
 const all=board.tasks.flatMap((job:any)=>job.logs||[])
 for(const log of t.logs)if(changed.has(log.id)&&all.some((x:any)=>x.id!==log.id&&x.person===log.person&&x.start<log.end&&(!x.end||x.end>log.start)))
 return fail('เวลาของ '+log.worker+' ซ้อนกับช่วงทำงานอื่น กรุณาตรวจสอบเวลาอีกครั้ง')
 }else if(action==='report'){
 try{
 const report=checkReport(t,board.people,rows)
 const known=new Set((board.orderReports?.[id]?.photos||[]).flatMap((g:any)=>g.items.map((p:any)=>p.key)))
 for(const g of report.photos)for(const p of g.items){
 if(known.has(p.key))continue
 const meta=(await env.BUCKET?.head('evidence/'+p.key))?.customMetadata
 if(meta?.task!==String(id)||meta.uploader!==user.uid)return fail('กรุณาแนบรูปของใบงานนี้อีกครั้ง')
 }
 board.orderReports={...board.orderReports,[id]:report}
 }catch{return fail('ตรวจสอบข้อมูลรายงานและรูปแนบอีกครั้ง')}
 }else if(action==='bill'){
 try{board.clientBills={...board.clientBills,[id]:validateBill(rows)}}catch(e){return fail(e instanceof Error?e.message:'ข้อมูลไม่ถูกต้อง')}
 }else if(action==='submit'){
 if(![0,1].includes(t.state)&&(member||t.state!==2||t.approval?.approvedAt))return conflict()
 if(t.logs?.some((l:any)=>!l.end))return fail('ยังมีคนลงเวลาไม่ครบ กรุณาบันทึกเวลาสิ้นสุดของทุกคนก่อนส่ง')
 t.approval={sentAt:now,sender:user.email}
 t.state=3
 }else{
 if(t.state!==3||!t.approval?.sentAt)return conflict()
 if(action==='return'){
 if(typeof reason!=='string'||!reason.trim()||reason.length>500)return fail('กรุณาระบุสิ่งที่ต้องแก้ไขไม่เกิน 500 ตัวอักษร')
 t.approval={...t.approval,returnedAt:now,reviewer:user.email,reason:reason.trim()}
 t.state=1
 }else{
 const summary=calculation(t)
 if(summary.missing||!Number.isSafeInteger(summary.total)||summary.total<0)return fail('ตรวจสอบเวลาทำงาน อัตราค่าแรง และค่าใช้จ่ายให้ครบก่อนอนุมัติ')
 t.approval={...t.approval,approvedAt:now,reviewer:user.email,summary}
 t.state=2
 }
 }
 if(action!=='bill'&&action!=='report')t.updated=stamp().slice(0,10)
 const content=JSON.stringify(board)
 if(new TextEncoder().encode(content).length>1800000)return fail('ข้อมูลเกินพื้นที่จัดเก็บ',413)
 const update=db.prepare('update board set content=?, revision=revision+1 where id=1 and revision=?').bind(content,revision)
 // Update only the current card, in the same transaction as the attendance change.
 const result=await save(update,user.email,action,revision,raw,board,{id},oldTeam?[db.prepare('UPDATE job_cards SET team=? WHERE task=? AND team=? AND changes()=1').bind(await signature(board,t),id,oldTeam)]:[])
 if(!result.meta.changes)return conflict()
 return reply({board:member?assigned(board,user.uid):board,revision:revision+1})
}
