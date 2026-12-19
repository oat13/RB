import {assignees} from './assignees.mjs'
import {attendanceOptions} from './attendance.mjs'
import {checkLog,estimate} from './labor.mjs'

export function workerRate(rate){
 if(!rate||!['hour','day'].includes(rate.unit)||!Number.isSafeInteger(rate.cents)||rate.cents<0||rate.cents>999999999||!Number.isInteger(rate.dayMinutes)||rate.dayMinutes<15||rate.dayMinutes>1440)throw Error('กรุณาตรวจสอบอัตราค่าแรงและชั่วโมงต่อวัน')
 return {unit:rate.unit,cents:rate.cents,dayMinutes:rate.dayMinutes}
}

export function addWorker(board,task,input){
 if(![0,1,3].includes(task.state)||task.approval?.approvedAt)throw Error('ใบงานที่อนุมัติแล้วเพิ่มผู้ปฏิบัติงานไม่ได้')
 if(!Array.isArray(input?.shifts)||!input.shifts.length)throw Error('กรุณาระบุเวลาทำงาน')
 const fresh=input.person===null
 let worker=board.people.find(p=>p.id===input.person)
 if(fresh){
 const name=typeof input.name==='string'?input.name.trim():''
 if(!name||name.length>100)throw Error('กรุณาระบุชื่อผู้ปฏิบัติงาน')
 if(board.people.some(p=>p.name.trim().normalize()===name.normalize()))throw Error('มีชื่อนี้ในทีมแล้ว กรุณาเลือกจากรายชื่อเดิมหรือตั้งชื่อให้แตกต่างกัน')
 let id=Date.now()
 while(board.people.some(p=>p.id===id))id++
 worker={id,name,role:'',accountId:'',phone:'',wage:workerRate(input.rate)}
 }
 if(!worker||attendanceOptions(task).includes(worker.id))throw Error('ไม่พบสมาชิก หรือมีชื่ออยู่ในใบงานแล้ว')
 const rate=workerRate(worker.wage||input.rate)
 const existing=board.tasks.flatMap(t=>(t.logs||[]).filter(l=>l.person===worker.id))
 const added=[]
 for(const shift of input.shifts){
 if(!shift||!shift.end)throw Error('กรุณาระบุเวลาเริ่มและเลิกงาน')
 const {start,end,pause}=shift
 const error=checkLog({start,end,pause},task)
 if(error)throw Error(error)
 if(existing.some(l=>l.start<end&&(!l.end||l.end>start)))throw Error('เวลาของ '+worker.name+' ซ้อนกับช่วงทำงานอื่น กรุณาตรวจสอบเวลาอีกครั้ง')
 const log={id:crypto.randomUUID(),person:worker.id,worker:worker.name,rate,start,end,pause,individual:true}
 if(!Number.isSafeInteger(estimate(log).amount))throw Error('กรุณาตรวจสอบเวลาและอัตราค่าแรง')
 added.push(log)
 existing.push(log)
 }
 if(fresh)board.people.push(worker)
 task.owners=[...assignees(task),worker.id]
 task.logs=[...(task.logs||[]),...added]
}
