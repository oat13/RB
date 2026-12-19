import {estimate} from './labor.mjs'
export function paidIndex(payments=[]){
 const map=new Map()
 for(const payment of payments)if(!payment.voidAt)for(const id of payment.logs)map.set(id,payment)
 return map
}
// Only the server-issued approval qualifies unpaid time for settlement.
export const approved=t=>t.state===2&&Number.isSafeInteger(t.approval?.approvedAt)&&t.approval.approvedAt>0
export function balance(rows,paid){
 let settled=0,due=0,pending=0
 const ids=[]
 for(const l of rows){
 const value=estimate(l).amount
 if(!value)continue
 if(paid.has(l.id))settled+=value
 else if(l.approved!==true)pending+=value
 else{due+=value;ids.push(l.id)}
 }
 return {settled,due,pending,ids,status:due?(settled?'จ่ายบางส่วน':'ค้างจ่าย'):pending?'รออนุมัติ':settled?'จ่ายแล้ว':'ไม่มียอดจ่าย'}
}
export function protect(board,old){
 const reset=old?.demo===true&&board.demo===false&&!board.tasks.length&&!board.people.length
 if(reset)return
 if(JSON.stringify(board.payments||[])!==JSON.stringify(old?.payments||[]))throw Error('กรุณาบันทึกการจ่ายจากหน้าสรุปค่าแรง')
 const paid=paidIndex(old?.payments)
 if(!paid.size)return
 function signatures(d){
 const out=new Map()
 for(const t of d.tasks)for(const l of t.logs||[])if(paid.has(l.id))out.set(l.id,JSON.stringify([t.id,l.person,l.start,l.end,l.pause,l.rate]))
 return out
 }
 const before=signatures(old),after=signatures(board)
 for(const [id,key] of before)if(after.get(id)!==key)throw Error('ไม่สามารถลบหรือแก้ไขช่วงเวลาที่จ่ายแล้ว หากบันทึกผิดให้ยกเลิกการจ่ายในสรุปค่าแรงก่อน')
}
