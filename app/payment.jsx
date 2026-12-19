"use client"
import {Slip} from './media'
import {apiFetch} from './session'
import {ConfirmationStatus,ReceiptSummary} from './receipt'
import {useState} from 'react'
import {Paperclip,ReceiptText,Check,X,Wallet} from 'lucide-react'
import {cash,stamp,duration} from './labor.mjs'
const fmt=s=>s.split('-').reverse().join('/')
export function StatusPay({sum}){
 return <span className={'paidmark '+(sum.due?'owing':sum.pending?'pendingpay':sum.settled?'settled':'neutral')}>{sum.status}</span>
}
export function Payment({group:g,report,revision,commit,history}){
 const [edit,show]=useState(null),[busy,lock]=useState(false),[error,E]=useState(''),[notice,N]=useState('')
 const [chosen,select]=useState([])
 const dueIds=new Set(g.sum.ids),byTask=new Map()
 for(const l of g.rows){
 if(!dueIds.has(l.id))continue
 const day=l.start.slice(0,10)
 const job=byTask.get(l.taskId)||{id:l.taskId,code:l.code,name:l.name,first:day,amount:0,mins:0}
 job.amount+=l.amount
 job.mins+=l.mins
 job.last=day
 byTask.set(job.id,job)
 }
 const jobs=[...byTask.values()],selected=new Set(chosen)
 const amount=jobs.reduce((sum,j)=>sum+(selected.has(j.id)?j.amount:0),0)
 const today=stamp().slice(0,10)
 const ids=new Set(g.rows.map(l=>l.id))
 const records=history.filter(p=>p.person===g.p.id&&p.logs.some(id=>ids.has(id)))
 function begin(action,p){
 E('');N('');select([])
 show({action,id:p?.id||'',revision,person:g.p.id,from:report.from,to:report.to})
 }
 async function submit(e){
 e.preventDefault()
 if(busy)return
 const fd=new FormData(e.currentTarget)
 if(edit.action==='pay'){
 if(!amount||!chosen.length||edit.revision!==revision)return E('กรุณาตรวจสอบใบงานและยอดที่เลือก')
 fd.set('taskIds',JSON.stringify(chosen))
 fd.set('amount',String(amount))
 }
 const file=fd.get('file')
 if(file&&!file.name)fd.delete('file')
 if(file?.size>8388608)return E('ขนาดสลิปต้องไม่เกิน 8 MB')
 Object.entries(edit).forEach(([k,v])=>fd.set(k,String(v)))
 lock(true);E('')
 try{
 const res=await apiFetch('/api/payments',{method:'POST',headers:{'x-teamflow':'payment'},body:fd})
 const result=await res.json()
 if(!res.ok){E(result.error||'บันทึกไม่สำเร็จ');return}
 commit(result)
 N(edit.action==='pay'?'บันทึกการจ่าย '+chosen.length+' ใบงาน รวม '+cash(amount)+' บาทแล้ว':edit.action==='void'?'ยกเลิกการจ่ายแล้ว ยอดกลับมาเป็นยอดค้างจ่าย':'บันทึกสลิปแล้ว')
 show(null)
 }catch{E('ยังยืนยันผลไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบก่อนลองอีกครั้ง')}finally{lock(false)}
 }
 return <div className="payment">
 <div className="settlebar"><StatusPay sum={g.sum}/><span>จ่ายแล้ว <b>{cash(g.sum.settled)} บาท</b></span><span className="pendingpay">รออนุมัติ <b>{cash(g.sum.pending)} บาท</b></span><span className={g.sum.due?'debt':''}>ค้างจ่าย <b>{cash(g.sum.due)} บาท</b></span>
 {g.sum.due>0&&<button className="primary" onClick={()=>begin('pay')}><Wallet/>เลือกใบงานและจ่าย</button>}</div>
 <ReceiptSummary payments={records}/>
 {notice&&<small role="status" className="savedpay">{notice}</small>}
 {records.length>0&&<details className="transactions"><summary>ประวัติการจ่ายและสลิป ({records.length})</summary>
 {records.map(p=><div className="transaction" key={p.id}><div><b>{fmt(p.date)} · {cash(p.amount)} บาท {p.voidAt?' · ยกเลิกแล้ว':''}</b><small>ยอดทั้งรายการ · งวด {fmt(p.from)} – {fmt(p.to)}</small>{p.items?.length>0&&<details className="paidjobs"><summary>ใบงานที่จ่าย ({p.items.length})</summary>{p.items.map(j=><small key={j.code}>{j.code} · {j.name} · {cash(j.amount)} บาท</small>)}</details>}<ConfirmationStatus payment={p}/></div>
 {p.slip?<Slip url={'/api/payments?id='+p.id}><ReceiptText size={17}/>ดูสลิป</Slip>:import.meta.env.VITE_FILES_ENABLED&&!p.voidAt&&<button onClick={()=>begin('attach',p)}><Paperclip/>แนบสลิป</button>}
 {!p.voidAt&&<button className="redtext" onClick={()=>begin('void',p)}>ยกเลิกการจ่าย</button>}</div>)}</details>}
 {edit&&<div className="overlay"><article role="dialog" aria-modal="true" aria-label="บันทึกค่าแรง"><button className="close" disabled={busy} onClick={()=>show(null)} aria-label="ปิด"><X/></button>
 <form onSubmit={submit}><fieldset disabled={busy}>
 <h2>{edit.action==='pay'?'บันทึกการจ่ายค่าแรง':edit.action==='attach'?'แนบสลิปโอนเงิน':'ยกเลิกการจ่าย?'}</h2><h3>{g.p.name}</h3>
 {edit.action==='pay'?<><p>งวด {report.period}</p>
 <small>เลือกได้หลายใบงาน คิดเฉพาะเวลาที่อนุมัติแล้วและยังค้างจ่ายในช่วงวันที่นี้</small>
 <div className="line pickhead"><b>เลือก {chosen.length} จาก {jobs.length} ใบงาน</b><button type="button" onClick={()=>select(chosen.length===jobs.length?[]:jobs.map(j=>j.id))}>{chosen.length===jobs.length?'ล้างที่เลือก':'เลือกทั้งหมด'}</button></div>
 <div className="jobchoices">{jobs.map(j=><label key={j.id}>
 <input type="checkbox" checked={selected.has(j.id)} onChange={e=>select(e.target.checked?[...chosen,j.id]:chosen.filter(id=>id!==j.id))}/>
 <span><b>{j.code} · {j.name}</b><small>{fmt(j.first)}{j.last!==j.first?' – '+fmt(j.last):''} · {duration(j.mins)}</small></span>
 <b>{cash(j.amount)} บาท</b></label>)}</div>
 <div className="payconfirm" aria-live="polite"><span>ยอดที่เลือกจ่าย</span><strong>{cash(amount)} บาท</strong></div>
 <div className="line payleft"><span>คงค้างในงวดหลังจ่าย</span><b>{cash(g.sum.due-amount)} บาท</b></div>
 <label>วันที่จ่าย<input type="date" name="date" required max={today} defaultValue={today}/></label>
 <p className="help">บันทึกเมื่อโอนเงินจริงแล้วเท่านั้น ระบบหักเฉพาะยอดที่เลือกและไม่ได้โอนเงินจริงจากแอป</p></>:records.filter(p=>p.id===edit.id).map(p=><p key={p.id}>รายการวันที่ {fmt(p.date)} จำนวน {cash(p.amount)} บาท<br/>{edit.action==='void'?'ยอดทั้งรายการจะกลับไปค้างจ่ายหรือรออนุมัติตามสถานะใบงาน รวมถึงส่วนที่อยู่นอกช่วงที่เลือก ประวัติและสลิปจะยังอยู่':''}</p>)}
 <label>ยืนยันรหัสผ่านของคุณ<input type="password" name="password" autoComplete="current-password" required maxLength={128}/></label>
 {edit.action==='void'&&<label>เหตุผลยกเลิกการจ่าย<input name="reason" required maxLength={300}/></label>}
 {edit.action!=='void'&&!import.meta.env.VITE_FILES_ENABLED&&<small>ยังไม่เปิดรับสลิป บันทึกการจ่ายเงินได้โดยไม่ต้องแนบไฟล์</small>}
 {edit.action!=='void'&&import.meta.env.VITE_FILES_ENABLED&&<label>สลิปโอนเงิน {edit.action==='pay'?'(แนบภายหลังได้)':''}<input type="file" name="file" accept="image/jpeg,image/png,application/pdf" required={edit.action==='attach'}/><small>JPG, PNG หรือ PDF ไม่เกิน 8 MB</small></label>}
 {edit.revision!==revision&&<p className="redtext">มีข้อมูลใหม่ กรุณาปิดหน้าต่างนี้แล้วตรวจยอดอีกครั้ง</p>}
 {error&&<p role="alert" className="redtext">{error}</p>}
 <section><button type="button" onClick={()=>show(null)}>ปิด</button><button className="primary" disabled={edit.revision!==revision||edit.action==='pay'&&!amount}><Check/>{busy?'กำลังบันทึก…':edit.action==='pay'?'ยืนยันว่าจ่ายแล้ว':edit.action==='void'?'ยืนยันการยกเลิก':'บันทึกสลิป'}</button></section>
 </fieldset></form></article></div>}
 </div>
}
