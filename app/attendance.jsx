import {useState} from 'react'
import {attendanceOptions,previewAttendance} from './attendance.mjs'
import {cash} from './labor.mjs'

export default function Attendance({task,people,busy,save,cancel}){
 const original=(task.absences||[]).map(x=>x.person)
 const [ids,set]=useState(original),[error,show]=useState('')
 const all=attendanceOptions(task)
 const totals=previewAttendance(task,ids)
 const changed=all.some(id=>ids.includes(id)!==original.includes(id))
 async function submit(e){
 e.preventDefault()
 if(!changed||busy||ids.length===all.length)return
 const result=await save(ids)
 if(result!==true)show(result||'บันทึกไม่สำเร็จ')
 }
 return <form className="attendance" onSubmit={submit}>
 <h4>เลือกคนที่ไม่ได้ไปทำงาน</h4>
 <p>ติ๊กชื่อเพื่อเอาออกจากใบงานนี้ เวลาทำงานและค่าแรงของคนที่เลือกจะเป็นศูนย์ เอาเครื่องหมายออกเพื่อคืนชื่อและเวลาเดิมก่อนอนุมัติ</p>
 <fieldset disabled={busy}>
 {all.map(id=>{
 const checked=ids.includes(id)
 const member=totals.members.find(m=>m.person===id)
 const name=people.find(p=>p.id===id)?.name||task.absences?.find(a=>a.person===id)?.name
 const missing=(task.logs||[]).concat((task.absences||[]).flatMap(a=>a.logs)).some(l=>l.person===id&&(!l.rate||!l.end))
 return <label key={id} className={checked?'excluded':''}>
 <input type="checkbox" checked={checked} aria-label={'ไม่ได้ไปทำงาน '+name} onChange={()=>{show('');set(checked?ids.filter(x=>x!==id):[...ids,id])}}/>
 <span>{name}<small>{checked?'ไม่ได้ไปทำงาน':'ผู้ปฏิบัติงาน'}</small></span>
 <b>{!checked&&missing?'รอข้อมูลครบ':cash(member?.amount||0)+' บาท'}</b></label>
 })}
 <div className="line grand"><span>ผู้ปฏิบัติงาน {all.length-ids.length} คน</span><b>ค่าแรงรวม {cash(totals.wages)} บาท</b></div>
 {totals.missing>0&&<small>ยอดนี้รวมเฉพาะช่วงที่ลงเวลาและตั้งค่าแรงครบแล้ว</small>}
 {ids.length===all.length&&<p className="redtext">กรุณาเหลือผู้ปฏิบัติงานอย่างน้อย 1 คน</p>}
 {error&&<p role="alert" className="redtext">{error}</p>}
 <section><button type="button" onClick={cancel}>ยกเลิก</button><button className="primary" disabled={busy||!changed||ids.length===all.length}>บันทึกรายชื่อ</button></section>
 </fieldset></form>
}
