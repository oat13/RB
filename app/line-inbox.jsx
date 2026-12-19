"use client"
import {useEffect,useRef,useState} from 'react'
import {MessageCircle} from 'lucide-react'
import {apiFetch} from './session'
import {thaiTime} from './receipt-status.mjs'
import {parseLineOrder} from './line-order.mjs'

const reasons={accepted:'สร้างงานรออนุมัติแล้ว',duplicate:'ข้อความซ้ำ มีรายการเดิมแล้ว',standby:'บอตอยู่ในโหมดพัก',media:'รับเฉพาะข้อความตัวอักษร',missing:'ไม่พบรหัสข้อความ',format:'ยังไม่พบเจตนาสั่งงาน ลองทดสอบข้อความใน Rulebase',excluded:'ข้ามตามกฎยกเว้น',cancelled:'พบคำยกเลิกงาน',progress:'แจ้งผลหรือติดตามงานเดิม'}
function draft(row){
 const parsed=parseLineOrder(row.message)||parseLineOrder('สั่งงาน '+row.message.slice(0,4980))
 const saved=JSON.parse(row.detection||'{}')
 return {...parsed,site:saved.site??parsed.site,machine:saved.machine??parsed.machine,due:saved.due??parsed.due,kind:saved.kind??parsed.kind,priority:saved.priority??1,desc:parsed.desc.slice(0,4000)}
}
export default function LineInbox({owner,paused,review,openRules}){
 const [expanded,expand]=useState(false)
 const [queue,set]=useState(null),[busy,lock]=useState(false),[error,warn]=useState('')
 const seq=useRef(0)
 async function load(action){
 const ticket=++seq.current
 if(action)lock(true)
 try{
 if(action){
 const res=await apiFetch('/api/line/inbox',{method:'POST',headers:{'x-teamflow':'intake','Content-Type':'application/json'},body:JSON.stringify(action)})
 if(!res.ok)throw Error((await res.json()).error||'ไม่มีสิทธิ์เปลี่ยนรายการ')
 }
 const r=await apiFetch('/api/line/inbox')
 if(!r.ok)throw Error('โหลดคำสั่งงานไม่ได้')
 const data=await r.json()
 if(ticket===seq.current){set(data);warn('')}
 }catch(e){if(ticket===seq.current)warn(e.message||'กรุณาลองอีกครั้ง')}
 finally{if(action)lock(false)}
 }
 useEffect(()=>{
 if(paused||busy)return
 load()
 const timer=setInterval(()=>{if(!document.hidden)load()},expanded?6000:30000)
 return ()=>clearInterval(timer)
 },[paused,busy,expanded])
 const groups=queue?.groups||[]
 const rows=queue?.rows||[]
 return <details className="line-inbox" onToggle={e=>expand(e.currentTarget.open)}>
 <summary><MessageCircle size={18}/> คำสั่งงานจาก LINE <b>รออนุมัติ {queue?.count??'…'} งาน</b></summary>
 <div className="line"><span>ตรวจสอบก่อนสร้างใบงานและแจกงานให้ทีม</span><button disabled={busy} onClick={()=>load()}>รีเฟรช</button></div>
 {error&&<p className="redtext" role="alert">{error}</p>}
 {groups.filter(g=>g.intake).map(g=><div className="line-request" key={g.key}>
 <strong>รับงานจาก {g.label}</strong>
 <div>{g.lastIntake?thaiTime(g.lastIntake)+' · '+reasons[g.intakeResult]:'รอข้อความใหม่จากกลุ่มนี้'}</div>
 </div>)}
 <small>พิมพ์ภาษาปกติ เช่น “ปั๊มน้ำไม่ทำงาน ช่วยมาดูหน่อย” หรือลองข้อความใน Rulebase · อัปเดตทุก 6 วินาที</small>
 <button onClick={openRules}>ตั้งค่าและทดสอบ Rulebase</button>
 <details className="line-sources"  open={groups.length>0&&!groups.some(g=>g.intake)}>
 <summary>กลุ่มที่รับคำสั่งงาน · เปิด {groups.filter(g=>g.intake).length} กลุ่ม</summary>
 {!groups.length&&<p>ให้เจ้าของจับคู่กลุ่มในเมนูจัดการสิทธิ์ → LINE Official Account</p>}
 {groups.map(g=><label key={g.key}><input type="checkbox" disabled={busy||!owner} checked={!!g.intake} onChange={e=>load({action:'toggle',key:g.key,enabled:e.target.checked})}/>{g.label}{groups.filter(x=>x.label===g.label).length>1?' · '+g.key.slice(-5):''}</label>)}
 <small>{owner?'เลือกเฉพาะกลุ่มที่ต้องการรับงาน':'เจ้าของระบบเป็นผู้เลือกกลุ่ม'} · เปิด Use webhook ของบอตใน LINE Developers</small>
 <p>หากต้องการระบุคำสั่งชัดเจน ให้ขึ้นต้นด้วย สั่งงาน, แจ้งงาน, แจ้งซ่อม, ตรวจเช็ก หรือ #งาน ตามด้วยเว้นวรรคและชื่องาน เพิ่มรายละเอียดได้ทีละบรรทัด</p>
 <pre>{'แจ้งซ่อม ปั๊มน้ำไม่ทำงาน\nลูกค้า: โรงงาน A\nสถานที่: อาคาร 2\nเครื่องจักร: P-01\nกำหนดส่ง: 2027-01-15\nรายการ: ตรวจมอเตอร์\nรายการ: ทดสอบเดินเครื่อง'}</pre>
 </details>
 {queue&&!queue.enabled&&<p>ปิดส่งการ์ดอัตโนมัติอยู่ ยังรับคำสั่งงานได้จากกลุ่มที่เลือก</p>}
 {!rows.length&&queue&&<p>ยังไม่มีคำสั่งงานรออนุมัติ</p>}
 {rows.map(row=><div className="line-request" key={row.id}>
 <small>{row.label} · {thaiTime(row.received)}</small>
 <pre>{row.message}</pre>
 {row.detection&&<small>ตรวจพบจาก {JSON.parse(row.detection).reason}</small>}
 <div className="line">
 <button disabled={busy} onClick={()=>{if(confirm('ปฏิเสธคำสั่งนี้โดยไม่สร้างงานหรือไม่?'))load({action:'reject',id:row.id})}}>ปฏิเสธ</button>
 <button className="primary" disabled={busy} onClick={()=>review(row,draft(row),groups.some(g=>g.key===row.source)?row.source:'')}>ตรวจและมอบหมาย</button>
 </div></div>)}
 {queue?.count>rows.length&&<small>แสดง 100 งานแรก เมื่อดำเนินการแล้วรายการถัดไปจะปรากฏ</small>}
 </details>
}
