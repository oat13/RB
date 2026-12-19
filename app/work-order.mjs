import {minutes,stamp} from './labor.mjs'
import {assignees} from './assignees.mjs'
export const hours=m=>String(Number((m/60).toFixed(2)))
export const workNumber=t=>String(t.id).padStart(5,'0')
export const companyName='West Coast Engineering Co., Ltd.'
export const orderType=t=>t.kind===7?'Corrective':t.kind===6?'Inspection':'Work Order'
export function validateOrder(order){
 if(order===undefined)return
 const keys=['customer','company','number','date','bookingDate','type','supervisor','plan','period','cause']
 if(!order||typeof order!=='object'||Array.isArray(order)||Object.entries(order).some(([k,v])=>!keys.includes(k)||typeof v!=='string'||v.length>(k==='cause'?4000:100))||
 order.plan&&!/^\d{1,4}$/.test(order.plan)||[order.date,order.bookingDate].some(d=>d&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)))throw Error('กรุณาตรวจสอบข้อมูล Work Order')
}
export function defaults(t,people){
 const wo=t.workOrder||{}
 const logs=(t.logs||[]).filter(l=>l.end&&minutes(l)>0).sort((a,b)=>a.start.localeCompare(b.start))
 const groups=[],roles={}
 const assigned=assignees(t).filter(id=>id!=null)
 const active=(t.logs||[]).filter(l=>l.start&&!l.end&&assigned.includes(l.person)).map(l=>({...l,end:''}))
 const shifts=[...logs,...active].sort((a,b)=>a.start.localeCompare(b.start))
 const pending=assigned.filter(id=>!shifts.some(l=>l.person===id)).map(person=>({person,start:'',end:''}))
 for(const log of [...shifts,...pending]){
 const person=people.find(p=>p.id===log.person)
 const role=person?.role||''
 roles[log.person]=/เชื่อม|weld/i.test(role)?'Weld':/ผู้ช่วย|ลูกมือ|^ta$/i.test(role)?'Ta':/ช่าง|tech/i.test(role)?'Tech':'อื่น ๆ'
 groups.push({logId:log.id,start:log.start,end:log.end,pause:Number(log.pause||0),mins:log.end?minutes(log):0,worker:{id:log.person,name:log.worker||person?.name||'—'},shift:'ปกติ'})
 }
 return {company:wo.company?.trim()||companyName,number:wo.number?.trim()||workNumber(t),date:wo.date||t.worked||wo.bookingDate||logs[0]?.start.slice(0,10)||stamp().slice(0,10),
 supervisor:wo.supervisor||'',type:wo.type?.trim()||orderType(t),plan:wo.plan?Number(wo.plan):new Set(assigned).size,
 period:wo.period?.trim()||(logs.length?logs[0].start.slice(11)+' – '+logs.map(l=>l.end).sort().at(-1).slice(11)+' น.':''),
 cause:wo.cause||'',action:[t.desc,...(t.steps||[]).map((s,i)=>[String(i+1)+'. '+s.name,s.note].filter(Boolean).join(' — '))].filter(Boolean).join('\n'),
 result:[t.note,...(t.steps||[]).map(s=>s.result?s.name+' · '+s.result:'')].filter(Boolean).join('\n'),
 roles,groups}
}
export function totals(o){
 const byRole={Tech:0,Ta:0,Weld:0,'อื่น ๆ':0}
 let regular=0,ot=0
 const spans=[]
 for(const g of o.groups){
 if(!g.mins)continue
 const value=g.mins
 if(g.shift==='OT')ot+=value
 else regular+=value
 byRole[o.roles[g.worker.id]]+=g.mins
 // For overlapping shifts count each minute only once in elapsed hours.
 const start=Date.parse(g.start+':00+07:00')/60000,end=Date.parse(g.end+':00+07:00')/60000
 spans.push({start,end,ratio:g.mins/(end-start),regular:g.shift!=='OT'})
 }
 const points=[...new Set(spans.flatMap(s=>[s.start,s.end]))].sort((a,b)=>a-b)
 let elapsed=0,duration=0
 for(let i=1;i<points.length;i++){
 const active=spans.filter(s=>s.start<points[i]&&s.end>points[i-1])
 const diff=points[i]-points[i-1]
 elapsed+=diff*Math.max(0,...active.map(s=>s.ratio))
 duration+=diff*Math.max(0,...active.filter(s=>s.regular).map(s=>s.ratio))
 }
 return {byRole,regular,ot,total:regular+ot,elapsed,duration}
}

const editable=['company','number','date','type','supervisor','plan','period','cause','action','result']
export function restoreReport(task,people,saved){
 const o=defaults(task,people)
 if(!saved)return o
 for(const key of editable)if(saved.fields[key]!=null)o[key]=saved.fields[key]
 for(const g of o.groups){
 if(saved.roles[g.worker.id])o.roles[g.worker.id]=saved.roles[g.worker.id]
 if(g.logId&&saved.ot.includes(g.logId))g.shift='OT'
 }
 // Read both older per-step attachments and the shared gallery in saved order.
 o.extras=saved.photos.flatMap(group=>group.items)
 return o
}
export async function reportChanges(task,people,o,upload){
 const base=defaults(task,people)
 const fields=Object.fromEntries(editable.filter(k=>String(o[k])!==String(base[k])).map(k=>[k,String(o[k])]))
 const roles=Object.fromEntries(Object.entries(o.roles).filter(([id,role])=>base.roles[id]!==role))
 const ot=o.groups.filter(g=>g.shift==='OT'&&g.logId).map(g=>g.logId)
 const items=[]
 for(const p of o.extras||[])items.push({key:p.key||await upload(p.blob),caption:p.caption||''})
 const photos=items.length?[{step:null,items}]:[]
 return {fields,roles,ot,photos}
}
export function checkReport(task,people,value){
 const {fields,roles,ot,photos}=value
 if([fields,roles].some(x=>!x||typeof x!=='object'||Array.isArray(x))||!Array.isArray(ot)||!Array.isArray(photos))throw Error()
 const base=defaults(task,people)
 const {action,result,...header}=fields
 validateOrder(header)
 for(const [k,v] of Object.entries(fields))if(!editable.includes(k)||typeof v!=='string'||v.length>50000||(['number','company','date','plan'].includes(k)&&!v.trim()))throw Error()
 for(const [id,role] of Object.entries(roles))if(!Object.hasOwn(base.roles,id)||!['Tech','Ta','Weld','อื่น ๆ'].includes(role))throw Error()
 if(ot.some(id=>typeof id!=='string'||!base.groups.some(g=>g.logId===id&&g.mins)))throw Error()
 for(const group of photos){
 if((group.step!==null&&!task.steps?.some(s=>s.id===group.step))||!Array.isArray(group.items))throw Error()
 for(const p of group.items)if(!/^[a-f0-9-]{36}$/.test(p.key)||typeof p.caption!=='string'||p.caption.length>180)throw Error()
 }
 return {fields,roles,ot,photos}
}
