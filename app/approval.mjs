import {assignees} from './assignees.mjs'
import {estimate,expenses} from './labor.mjs'
export function calculation(task){
 const members=new Map()
 let wages=0,missing=0
 for(const l of task.logs||[]){
 const {mins,amount}=estimate(l)
 const row=members.get(l.person)||{person:l.person,name:l.worker,mins:0,amount:0}
 row.mins+=mins
 if(amount===null)missing++
 else{row.amount+=amount;wages+=amount}
 members.set(l.person,row)
 }
 const costs=expenses(task)
 return {members:[...members.values()],missing,wages,costs,total:wages+costs}
}

export function enforceReview(board,old){
 const prior=new Map((old?.tasks||[]).map(t=>[t.id,t]))
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const ids=new Set()
 for(const t of board.tasks){
 if(ids.has(t.id))throw Error('เลขใบงานซ้ำ')
 ids.add(t.id)
 const prev=prior.get(t.id)
 if(!same(t.absences,prev?.absences)||t.absences?.some(a=>assignees(t).includes(a.person)||t.logs?.some(l=>l.person===a.person)||!board.people.some(p=>p.id===a.person)))throw Error('กรุณาเปลี่ยนรายชื่อผู้ไม่ได้ไปทำงานในหน้าตรวจสอบก่อนอนุมัติ')
 if(!same(t.approval,prev?.approval))throw Error('กรุณาดำเนินการผ่านเมนูอนุมัติจบงาน')
 if(prev?.state===3||prev?.approval?.approvedAt){
 if(!same(t,prev))throw Error('แก้ไขใบงานที่รออนุมัติหรืออนุมัติแล้วไม่ได้')
 }else if(![0,1].includes(t.state)&&!(t.state===2&&(prev?.state===2||(!old&&board.demo))))throw Error('กรุณาส่งใบงานให้หัวหน้าอนุมัติก่อนจบงาน')
 }
 if(old?.demo===true&&board.demo===false&&!board.people.length&&!board.tasks.length)return
 for(const t of prior.values())if((t.state===3||t.approval?.approvedAt)&&!ids.has(t.id))throw Error('ลบงานที่รออนุมัติหรืออนุมัติแล้วไม่ได้')
}
