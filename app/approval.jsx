import ExtraWorker from './extra-worker'
import Attendance from './attendance'
import AdjustTime from './adjust-time'
import {assignees} from './assignees.mjs'
import {useState} from 'react'
import {calculation} from './approval.mjs'
import {cash,duration} from './labor.mjs'
import {thaiTime} from './receipt-status.mjs'
export function Approval({task:t,act,busy,people,open}){
 const [adding,add]=useState(false)
 const [choosing,choose]=useState(false)
 const [editing,edit]=useState(false),[saved,mark]=useState(false)
 const [returning,toggle]=useState(false),[reason,write]=useState('')
 const a=t.approval,s=a?.summary||calculation(t)
 const absent=people.filter(p=>assignees(t).includes(p.id)&&!s.members.some(m=>m.person===p.id))
 if(adding)return <div className="approval"><ExtraWorker task={t} people={people} busy={busy} cancel={()=>add(false)} save={async input=>{
 const result=await act(t,'addWorker',input)
 if(result===true)add(false)
 return result
 }}/></div>
 if(choosing)return <div className="approval"><Attendance task={t} people={people} busy={busy} cancel={()=>choose(false)} save={async ids=>{
 const result=await act(t,'attendance',ids)
 if(result===true)choose(false)
 return result
 }}/></div>
 if(editing)return <div className="approval"><AdjustTime task={t} busy={busy} cancel={()=>edit(false)} save={async rows=>{
 const result=await act(t,'adjustTime',rows)
 if(result===true){edit(false);mark(true)}
 return result
 }}/></div>
 return <div className="approval">
 {!a?.approvedAt&&t.state!==2&&<section><button type="button" className="timechange" disabled={busy} onClick={()=>{mark(false);add(true)}}>+ เพิ่มผู้ปฏิบัติงาน</button></section>}
 {!a?.approvedAt&&t.state!==2&&(assignees(t).length>1||!!t.absences?.length)&&<section><button className="timechange" disabled={busy} onClick={()=>{mark(false);choose(true)}}>เลือกคนที่ไม่ได้ไปทำงาน</button></section>}
 {t.absences?.map(x=><div className="line omitted" key={x.person}><span>{x.name} · ไม่ได้ไปทำงาน</span><b>0.00 บาท</b></div>)}
 {!a?.approvedAt&&t.state!==2&&!!t.logs?.length&&<section><button type="button" className="timechange" disabled={busy} onClick={()=>{mark(false);edit(true)}}>แก้ไขเวลารายคน</button>{saved&&<small role="status">บันทึกเวลาและคำนวณค่าแรงใหม่แล้ว</small>}</section>}
 <h4>{a?.approvedAt?'ยอดอนุมัติจบงาน':t.state===2?'สรุปยอดใบงาน':'ตรวจสอบยอดก่อนจบงาน'}</h4>
 {a?.sentAt&&<small>ส่งโดย {a.sender} · {thaiTime(a.sentAt)}</small>}
 {a?.approvedAt&&<small>อนุมัติโดย {a.reviewer} · {thaiTime(a.approvedAt)}</small>}
 {a?.reason&&<p>ส่งกลับให้แก้ไข · {a.reason}</p>}
 {people.filter(p=>!p.wage&&(assignees(t).includes(p.id)||t.logs?.some(l=>l.person===p.id&&!l.rate))&&!a?.approvedAt).map(p=><section key={p.id}><button onClick={()=>open('member',p)}>ตั้งค่าแรง · {p.name}</button></section>)}
 {s.members.map(m=><div className="line" key={m.person}><span>{m.name} · {duration(m.mins)}</span><b>{t.logs.some(l=>l.person===m.person&&(!l.rate||!l.end))?'รอข้อมูลครบ':cash(m.amount)+' บาท'}</b></div>)}
 {absent.length>0&&<p className="redtext">ไม่มีบันทึกเวลา จึงคิดค่าแรง 0 บาทสำหรับ {absent.map(p=>p.name).join(', ')}</p>}
 <div className="line"><span>รวมค่าแรง</span><b>{cash(s.wages)} บาท</b></div>
 <div className="line"><span>ค่าใช้จ่ายอื่น</span><b>{cash(s.costs)} บาท</b></div>
 {s.missing?<p className="redtext">ยังคำนวณไม่ครบ {s.missing} ช่วง กรุณาตรวจสอบเวลาสิ้นสุดและตั้งค่าแรงในเมนูสมาชิกทีม</p>:<div className="line grand"><b>รวมเงินขอเบิก</b><b>{cash(s.total)} บาท</b></div>}
 {t.state===2&&!a?.approvedAt&&<p>งานเดิมยังไม่มีการอนุมัติ ค่าแรงที่ยังไม่จ่ายจะอยู่ในยอดรออนุมัติ</p>}
 {!a?.approvedAt&&<section>
 {t.state!==3?<button disabled={busy} className="primary" onClick={()=>act(t,'submit')}>ส่งให้หัวหน้าอนุมัติ</button>:returning?<><label>สิ่งที่ต้องแก้ไข<textarea value={reason} onChange={e=>write(e.target.value)} maxLength={500}/></label><button disabled={busy} onClick={()=>toggle(false)}>ยกเลิก</button><button className="primary" disabled={busy||!reason.trim()} onClick={()=>act(t,'return',reason)}>ยืนยันส่งกลับ</button></>:<>
 <button disabled={busy} onClick={()=>toggle(true)}>ส่งกลับให้แก้ไข</button>
 <button className="primary" disabled={busy||!!s.missing} onClick={()=>act(t,'approve')}>อนุมัติจบงาน · {cash(s.total)} บาท</button></>}
 </section>}
 </div>
}
