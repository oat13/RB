import {useState} from 'react'
import {cash,checkLog,duration,estimate,price,viewLog} from './labor.mjs'
import {calculation} from './approval.mjs'

export default function AdjustTime({task,busy,save,cancel}){
 const [logs,setLogs]=useState(task.logs)
 const [error,setError]=useState('')
 const update=(id,key,value)=>{
 setError('')
 setLogs(logs.map(l=>l.id===id?{...l,[key]:value}:l))
 }
 const edited=logs.filter((l,i)=>l!==task.logs[i]&&['start','end','pause'].some(k=>l[k]!==task.logs[i][k]))
 const invalid=edited.some(l=>!l.end||checkLog(l,task))
 const summary=calculation({...task,logs})
 const original=calculation(task)
 async function submit(e){
 e.preventDefault()
 if(busy||invalid||!edited.length)return
 const result=await save(edited.map(viewLog))
 if(result!==true)setError(result||'บันทึกเวลาไม่สำเร็จ')
 }
 return <form className="adjusttime" onSubmit={submit}>
 <h4>แก้ไขเวลารายคน</h4>
 <p>แก้เฉพาะช่วงที่ทำงานไม่พร้อมกัน เมื่อบันทึกแล้วช่วงนี้จะใช้เวลารายบุคคลแทนเวลาทีม</p>
 <fieldset disabled={busy}>
 {summary.members.map(m=><div className="shiftperson" key={m.person}>
 <div className="line"><b>{m.name}</b><b>{duration(m.mins)} · {logs.some(l=>l.person===m.person&&estimate(l).amount===null)?'รอข้อมูลครบ':cash(m.amount)+' บาท'}</b></div>
 {logs.filter(l=>l.person===m.person).map((l,i)=>{
 const changed=edited.includes(l)
 const issue=checkLog(l,task)||(!l.end&&changed?'กรุณาระบุเวลาสิ้นสุด':'')
 const v=estimate(l)
 return <div className="shiftrow" key={l.id}>
 <small>ช่วงที่ {i+1} · {changed?'แก้ไขแล้ว':l.teamKey?'เวลาทีม':'เวลารายบุคคล'} · {price(l.rate)}</small>
 <div className="shiftfields">
 <label>เริ่มงาน<input required type="datetime-local" value={l.start} onChange={e=>update(l.id,'start',e.target.value)}/></label>
 <label>เลิกงาน<input required={changed} type="datetime-local" value={l.end} onChange={e=>update(l.id,'end',e.target.value)}/></label>
 <label>พัก (นาที)<input required type="number" min="0" max="1440" step="1" value={l.pause} onChange={e=>update(l.id,'pause',e.target.value===''?'':Number(e.target.value))}/></label>
 </div>
 {issue?<small className="redtext">{issue}</small>:<small>{l.end?duration(v.mins):'ยังไม่เลิกงาน'}{v.amount!==null?' · '+cash(v.amount)+' บาท':''}</small>}
 </div>})}</div>)}
 <div className="line grand"><span>ค่าแรงรวมเดิม {cash(original.wages)} บาท</span><b>{invalid||summary.missing?'รอตรวจสอบเวลาและอัตรา':'รวมใหม่ '+cash(summary.wages)+' บาท'}</b></div>
 {error&&<p role="alert" className="redtext">{error}</p>}
 <section><button type="button" onClick={cancel}>ยกเลิก</button><button type="submit" className="primary" disabled={busy||invalid||!edited.length}>บันทึกเวลารายคน</button></section>
 </fieldset></form>
}
