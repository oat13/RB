"use client"
import {assignees} from './assignees.mjs'
import {approved,balance,paidIndex} from './settlement.mjs'
import {Payment} from './payment'
import {useState} from 'react'
import {CalendarDays,ChevronDown,FileSpreadsheet,FileText,Clock3,Wallet,Users} from 'lucide-react'
import {stamp,cash,duration,estimate,totals,price} from './labor.mjs'

export const displayDate=s=>s.slice(0,10).split('-').reverse().join('/')
const first=s=>s.slice(0,8)+'01'
function collect(data,id,from,to){
 const paid=paidIndex(data.payments)
 const groups=data.people.filter(p=>!id||String(p.id)===id).map(p=>({p,rows:[]}))
 const index=new Map(groups.map(g=>[g.p.id,g]))
 for(const task of data.tasks)for(const l of task.logs||[]){
 const g=index.get(l.person),day=l.start.slice(0,10)
 if(!g||day<from||day>to)continue
 const a=estimate(l)
 g.rows.push({...l,...a,taskId:task.id,approved:approved(task),pending:!approved(task)&&!paid.has(l.id),payment:paid.get(l.id),code:'TF-'+String(task.id).padStart(3,'0'),name:task.name,location:[task.site,task.machine].filter(Boolean).join(' · '),detail:[task.desc,task.note].filter(Boolean).join(' / '),reason:!l.end?'ยังไม่สิ้นสุด':!l.rate?'ยังไม่ตั้งค่าแรง':''})
 }
 for(const g of groups){
 g.rows.sort((a,b)=>a.start.localeCompare(b.start))
 g.sum={...totals(g.rows),...balance(g.rows,paid)}
 g.count=new Set(g.rows.map(l=>l.code)).size
 }
 const rows=groups.flatMap(g=>g.rows)
 return {groups,from,to,period:displayDate(from)+' – '+displayDate(to),sum:{...totals(rows),...balance(rows,paid)},count:rows.length,who:id?groups[0]?.p.name:'สมาชิกทุกคน',demo:data.demo}
}
export default function PayReport({open,data,initial='',revision,commit}){
 const today=stamp().slice(0,10)
 const [id,choose]=useState(initial),[from,F]=useState(()=>initial?data.tasks.flatMap(t=>(t.logs||[]).filter(l=>String(l.person)===initial).map(l=>l.start.slice(0,10))).sort()[0]||first(today):first(today)),[to,T]=useState(today),[busy,B]=useState(''),[error,E]=useState('')
 const valid=from&&to&&from<=to
 const report=collect(data,id,from,to),{groups,sum,count}=report
 const outside=groups.reduce((sum,g)=>{
 const logs=data.tasks.filter(approved).flatMap(t=>(t.logs||[]).filter(l=>l.person===g.p.id&&(l.start.slice(0,10)<from||l.start.slice(0,10)>to)).map(l=>({...l,approved:true})))
 return sum+balance(logs,paidIndex(data.payments)).due
 },0)
 function range(kind){
 if(kind==='month'){F(first(today));T(today)}
 if(kind==='last'){const end=new Date(Date.parse(first(today))-86400000).toISOString().slice(0,10);F(first(end));T(end)}
 if(kind==='all'){const dates=data.tasks.flatMap(t=>(t.logs||[]).map(l=>l.start.slice(0,10))).sort();F(dates[0]||first(today));T(today)}
 }
 async function download(type){
 B(type);E('')
 try{
 const {exportReport}=await import('./pay-export')
 await exportReport(type,report)
 }catch(e){console.error(e);E('สร้างไฟล์ไม่สำเร็จ กรุณาลองใหม่')}finally{B('')}
 }
 return <div className="payreport">
 <article className="payfilter">
 <div className="paycontrols"><label>สมาชิก<span className="select"><select value={id} onChange={e=>choose(e.target.value)}><option value="">สมาชิกทุกคน</option>{data.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><ChevronDown size={16}/></span></label>
 <label>วันที่เริ่มต้น<input type="date" value={from} onChange={e=>F(e.target.value)}/></label>
 <label>ถึงวันที่<input type="date" value={to} onChange={e=>T(e.target.value)}/></label>
 <div className="payactions">{['PDF','Excel'].map(type=><button key={type} disabled={!!busy||!valid||!count} className={type==='PDF'?'primary':'excel'} onClick={()=>download(type)}>{type==='PDF'?<FileText/>:<FileSpreadsheet/>}{busy===type?'กำลังสร้าง…':type}</button>)}</div></div>
 <div className="presets"><CalendarDays size={17}/><button onClick={()=>range('month')}>เดือนนี้</button><button onClick={()=>range('last')}>เดือนก่อน</button><button onClick={()=>range('all')}>ทุกช่วงเวลา</button></div>
 <small>รวมวันแรกและวันสุดท้ายตามเวลาไทย งานข้ามคืนนับทั้งช่วงตามวันที่เริ่มงาน หักเวลาพักแล้ว · ค้างจ่ายเฉพาะงานที่อนุมัติจบงานแล้ว</small>
 {(!valid||error)&&<p role="alert" className="redtext">{!valid?'กรุณาระบุช่วงวันที่ให้ถูกต้อง วันที่เริ่มต้นต้องไม่เกินวันสิ้นสุด':error}</p>}</article>
 {valid&&<><div className="rolelist paystats">{[[Clock3,'เวลาทำงานสุทธิ',duration(sum.mins),'purple'],[Wallet,'ค่าแรงรวม',cash(sum.amount)+' บาท','blue'],[FileText,'จ่ายแล้ว',cash(sum.settled)+' บาท','green'],[Clock3,'รออนุมัติ',cash(sum.pending)+' บาท','purple'],[Wallet,'ค้างจ่าย',cash(sum.due)+' บาท','orange']].map(([Icon,label,value,color])=><article key={label}><i className={color}><Icon/></i><div><small>{label}</small><b>{value}</b></div></article>)}</div>
 {sum.missing>0&&<p className="paywarn">ยังไม่รวมค่าแรง {sum.missing} ช่วงที่ยังไม่สิ้นสุดหรือไม่มีอัตรา กรุณาตรวจสอบก่อนจ่าย</p>}
 {outside>0&&<div className="paywarn">มียอดค้างจ่ายนอกช่วงวันที่ {cash(outside)} บาท <button onClick={()=>range('all')}>ดูทุกช่วงเวลา</button></div>}
 {!count&&<p className="paywarn">ยังไม่พบเวลาทำงานในช่วงนี้ กรุณาตรวจสอบช่วงวันที่ อัตราค่าแรง และเวลาเริ่ม–สิ้นสุดของสมาชิก</p>}
 {groups.map(g=><article className="paymember" key={g.p.id}>
 <div className="line"><div><h3>{g.p.name}</h3><small>{g.count} งาน · {g.rows.length} ช่วง · {duration(g.sum.mins)}</small></div><b>{cash(g.sum.amount)} บาท</b></div>
 <WageSetup group={g} tasks={data.tasks} open={open} from={from} to={to}/>
 <Payment key={g.p.id+'-'+from+'-'+to} group={g} report={report} history={data.payments||[]} revision={revision} commit={commit}/>
 {g.rows.length?<table><thead><tr>{['วันที่และเวลา','รายละเอียดงาน','พัก','เวลาสุทธิ','อัตราค่าแรง','ค่าแรง (บาท)'].map(v=><th key={v}>{v}</th>)}</tr></thead>
 <tbody>{g.rows.map(l=><tr key={l.id}><td>{displayDate(l.start)}<small>{l.start.slice(11)} – {l.end?(l.start.slice(0,10)===l.end.slice(0,10)?'':displayDate(l.end)+' ')+l.end.slice(11):'ยังไม่สิ้นสุด'}</small></td><td><b>{l.name}</b><small>{[l.code,l.location].filter(Boolean).join(' · ')}</small>{l.detail&&<details><summary>รายละเอียดและผลการทำงาน</summary>{l.detail}</details>}</td><td data-label="พัก">{l.pause} นาที</td><td data-label="เวลาสุทธิ">{l.end?duration(l.mins):'—'}</td><td data-label="อัตรา">{price(l.rate)}</td><td data-label="ค่าแรง">{l.reason?<span className="redtext">{l.reason}</span>:<span>{cash(l.amount)}<small>{l.payment?'จ่ายแล้ว '+displayDate(l.payment.date):l.amount?(l.pending?'รออนุมัติ':'ค้างจ่าย'):'ไม่มียอดจ่าย'}</small></span>}</td></tr>)}</tbody></table>:<small className="norows">ไม่มีเวลาทำงานในช่วงที่เลือก</small>}</article>)}</>}
 </div>
}

function WageSetup({group:g,tasks,open,from,to}){
 const p=g.p,rows=new Set(g.rows.map(l=>l.taskId))
 const jobs=tasks.filter(t=>!approved(t)&&(rows.has(t.id)||assignees(t).includes(p.id)&&!(t.logs||[]).some(l=>l.person===p.id)&&(!t.worked||t.worked>=from&&t.worked<=to)))
 return <div className="fixperson">
 <div className="line"><span>{price(p.wage)}</span><button onClick={()=>open('member',p)}>{p.wage?'แก้ไขอัตรา':'ตั้งค่าแรง'}</button></div>
 {jobs.map(t=>{
 const mine=(t.logs||[]).filter(l=>l.person===p.id)
 const missing=!mine.length,active=mine.some(l=>!l.end),review=t.state===3
 const reason=missing?'ยังไม่มีเวลาทำงาน':active?'ยังไม่ลงเวลาสิ้นสุด':mine.some(l=>!l.rate)?'ยังไม่ตั้งค่าแรง':review?'รอหัวหน้าอนุมัติ':'ยังไม่อนุมัติจบงาน'
 const edit=!review&&(missing||active)
 return <div className="line" key={t.id}><span>TF-{String(t.id).padStart(3,'0')} · {t.name}<small>{reason}</small></span>
 <button onClick={()=>open(edit?'task':'report',t,p.id)}>{edit?(active?'ลงเวลาสิ้นสุด':'ลงเวลาทำงาน'):review?'ตรวจและอนุมัติ':'ดูใบงาน / ส่งอนุมัติ'}</button></div>
 })}
 {g.sum.pending>0&&<small>เลือกจ่ายได้เมื่อหัวหน้าอนุมัติจบงานแล้ว</small>}
 </div>
}
