import {assignees} from '../../assignees.mjs'
import {estimate} from '../../labor.mjs'
import {approved,paidIndex} from '../../settlement.mjs'

// Resolve one authenticated person on every request, including direct slip links.
export function linkedPerson(board:any,uid:string){
 const matches=board?.people?.filter((p:any)=>p.accountId===uid)
 return matches?.length===1&&Number.isSafeInteger(matches[0].id)?matches[0]:null
}
export function ownPayments(board:any,uid:string){
 const person=linkedPerson(board,uid)
 if(!person)return []
 return (board.payments||[]).filter((p:any)=>p.person===person.id&&!p.voidAt)
}
export function personalSummary(board:any,uid:string,from='',to='9999-12-31'){
 const person=linkedPerson(board,uid)
 if(!person)return {linked:false}
 const active=ownPayments(board,uid),settled=paidIndex(active)
 const rows=[],paidInPeriod=new Map<string,number>()
 let due=0,pending=0,missing=0,received=0,mins=0
 for(const task of board.tasks){
 for(const l of task.logs||[]){
 const day=l.start.slice(0,10)
 if(l.person!==person.id||day<from||day>to)continue
 const a=estimate(l),p=settled.get(l.id)
 mins+=a.mins
 if(a.amount===null)missing++
 else if(p){
 received+=a.amount
 paidInPeriod.set(p.id,(paidInPeriod.get(p.id)||0)+a.amount)
 }else if(approved(task))due+=a.amount
 else pending+=a.amount
 // A former assignee keeps a record of their hours, never the next worker's notes.
 const current=assignees(task).includes(person.id)
 rows.push({pending:!p&&!approved(task),code:'TF-'+String(task.id).padStart(3,'0'),name:task.name,
 location:current?[task.site,task.machine].filter(Boolean).join(' · '):'',
 detail:current?[task.desc,task.note].filter(Boolean).join(' / '):'',
 start:l.start,end:l.end,pause:l.pause,mins:a.mins,amount:a.amount,
 reason:!l.end?'ยังไม่สิ้นสุด':a.amount===null?'รอคำนวณ':'',
 payment:p?{date:p.date,slip:!!p.slip,confirmedAt:p.confirmedAt||null}:null})
 }
 }
 const payments=active.filter((p:any)=>paidInPeriod.has(p.id)).map((p:any)=>({
 items:p.items||[],confirmedAt:p.confirmedAt||null,date:p.date,from:p.from,to:p.to,amount:p.amount,portion:paidInPeriod.get(p.id),slipId:p.slip?p.id:null
 }))
 return {linked:true,name:person.name,received,due,pending,missing,mins,demo:!!board.demo,
 payments:payments.sort((a:any,b:any)=>b.date.localeCompare(a.date)),
 rows:rows.sort((a,b)=>b.start.localeCompare(a.start))}
}
