import {assignees} from './assignees.mjs'
import {paidIndex} from './settlement.mjs'
import {calculation} from './approval.mjs'

// Keep excluded shifts outside active logs so reports and payments use the same roster.
export function attendanceOptions(t){
 return [...new Set([...assignees(t),...(t.absences||[]).map(x=>x.person)])]
}
export function previewAttendance(t,ids){
 const excluded=new Set(ids)
 const logs=[...(t.logs||[]),...(t.absences||[]).flatMap(x=>x.logs)]
 return calculation({...t,logs:logs.filter(l=>!excluded.has(l.person))})
}
export function changeAttendance(board,t,ids){
 const all=attendanceOptions(t)
 if(!Array.isArray(ids)||ids.some(id=>!all.includes(id))||new Set(ids).size!==ids.length)throw Error('กรุณาตรวจสอบรายชื่อผู้รับงาน')
 const active=all.filter(id=>!ids.includes(id))
 if(!active.length)throw Error('กรุณาเหลือผู้ปฏิบัติงานอย่างน้อย 1 คน')
 const paid=paidIndex(board.payments)
 const old=new Map((t.absences||[]).map(x=>[x.person,x]))
 const logs=t.logs||[]
 const excluded=ids.map(person=>{
 const worker=board.people.find(p=>p.id===person)
 if(!worker)throw Error('ไม่พบสมาชิกในทีม')
 const shifts=old.get(person)?.logs||logs.filter(l=>l.person===person)
 if(shifts.some(l=>paid.has(l.id)))throw Error('ไม่สามารถตัดเวลาที่จ่ายเงินแล้ว')
 return {person,name:worker.name,logs:shifts}
 })
 const remaining=logs.filter(l=>!ids.includes(l.person))
 const others=board.tasks.filter(job=>job.id!==t.id).flatMap(job=>job.logs||[])
 for(const person of active){
 if(!old.has(person))continue
 if(!board.people.some(p=>p.id===person))throw Error('ไม่พบสมาชิกที่จะคืนในทีม')
 for(const stored of old.get(person).logs){
 const row={...stored}
 const team=row.teamKey&&remaining.find(l=>l.teamKey===row.teamKey)
 if(team&&(team.start!==row.start||team.end!==row.end||team.pause!==row.pause))delete row.teamKey
 if(t.state===3&&!row.end)throw Error('ส่งใบงานกลับให้แก้ไขก่อนคืนช่วงเวลาที่ยังไม่สิ้นสุด')
 const clashes=l=>l.id===row.id||l.person===person&&(!row.end||l.start<row.end)&&(!l.end||l.end>row.start)
 if(others.some(clashes)||remaining.some(clashes))throw Error('เวลาเดิมของ '+row.worker+' ซ้อนกับงานอื่น กรุณาตรวจสอบก่อนคืนชื่อ')
 remaining.push(row)
 }
 }
 t.owner=active[0]
 t.owners=active
 t.logs=remaining
 t.absences=excluded
}
