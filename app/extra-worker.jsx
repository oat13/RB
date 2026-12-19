import {useState} from 'react'
import {attendanceOptions} from './attendance.mjs'
import {calculation} from './approval.mjs'
import {cash,checkLog,duration,price,totals} from './labor.mjs'

const blank=()=>({start:'',end:'',pause:0})
export default function ExtraWorker({task,people,busy,save,cancel}){
 const available=people.filter(p=>!attendanceOptions(task).includes(p.id))
 const [id,select]=useState(available.length?'':'new'),[name,rename]=useState('')
 const [unit,setUnit]=useState('hour'),[amount,setAmount]=useState(''),[hours,setHours]=useState('8')
 const [shifts,set]=useState([blank()]),[error,show]=useState('')
 const worker=available.find(p=>String(p.id)===id)
 const rate=worker?.wage||(amount!==''?{unit,cents:Math.round(Number(amount)*100),dayMinutes:unit==='day'?Math.round(Number(hours)*60):480}:null)
 const trouble=shifts.map((l,i)=>!l.start||!l.end?'':checkLog(l,task)||(shifts.slice(0,i).some(x=>x.start<l.end&&l.start<x.end)?'ช่วงเวลาซ้อนกัน':''))
 const valid=!!rate&&rate.dayMinutes>0&&shifts.every((l,i)=>l.start&&l.end&&!trouble[i])
 const summary=valid?totals(shifts,{wage:rate}):null
 const current=calculation(task)
 function update(i,key,value){show('');set(shifts.map((l,j)=>i===j?{...l,[key]:value}:l))}
 async function submit(e){
 e.preventDefault()
 if(!valid||busy)return
 const result=await save({person:worker?.id??null,name,rate,shifts})
 if(result!==true)show(result||'เพิ่มผู้ปฏิบัติงานไม่สำเร็จ')
 }
 return <form className="adjusttime extraworker" onSubmit={submit}>
 <h4>เพิ่มผู้ปฏิบัติงานและลงเวลา</h4>
 <fieldset disabled={busy}>
 <label>ผู้ปฏิบัติงาน<select required value={id} onChange={e=>{select(e.target.value);show('');setAmount('');setUnit('hour');setHours('8')}}>
 <option disabled value="">เลือกสมาชิกทีม</option>
 {available.map(p=><option key={p.id} value={p.id}>{p.name}{p.role?' · '+p.role:''}</option>)}
 <option value="new">+ เพิ่มชื่อใหม่ในทีม</option>
 </select></label>
 {id==='new'&&<><label>ชื่อและนามสกุล<input required maxLength={100} value={name} onChange={e=>rename(e.target.value)}/></label>
 <small>บันทึกชื่อและอัตราค่าแรงในสมาชิกทีม โดยยังไม่สร้างบัญชีเข้าใช้งาน</small></>}
 {!!task.absences?.length&&<small>หากเคยตัดชื่อออก ให้คืนชื่อในเมนู “เลือกคนที่ไม่ได้ไปทำงาน”</small>}
 {worker?.wage?<p>อัตราค่าแรง · {price(worker.wage)}</p>:id&&<>
 <div className="shiftfields">
 <label>วิธีคิดค่าแรง<select value={unit} onChange={e=>setUnit(e.target.value)}><option value="hour">รายชั่วโมง</option><option value="day">รายวัน</option></select></label>
 <label>บาทต่อ{unit==='day'?'วัน':'ชั่วโมง'}<input required type="number" step="0.01" min="0" max="9999999.99" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
 {unit==='day'&&<label>ชม. ต่อวัน<input required type="number" step="0.25" min="0.25" max="24" value={hours} onChange={e=>setHours(e.target.value)}/></label>}
 </div>
 <small>{worker?'อัตรานี้ใช้เฉพาะช่วงเวลาที่เพิ่มในใบงานนี้ ':''}{unit==='day'&&'ค่าแรงรายวันคิดตามสัดส่วนชั่วโมงสุทธิ'}</small></>}
 {shifts.map((l,i)=><div className="shiftrow" key={i}>
 <div className="line"><b>ช่วงที่ {i+1}</b>{shifts.length>1&&<button type="button" className="redtext" onClick={()=>set(shifts.filter((_,j)=>i!==j))}>ลบช่วงเวลา</button>}</div>
 <div className="shiftfields">
 <label>เริ่มงาน<input type="datetime-local" required value={l.start} onChange={e=>update(i,'start',e.target.value)}/></label>
 <label>เลิกงาน<input type="datetime-local" required value={l.end} onChange={e=>update(i,'end',e.target.value)}/></label>
 <label>พัก (นาที)<input type="number" min="0" max="1440" required value={l.pause} onChange={e=>update(i,'pause',e.target.value===''?'':Number(e.target.value))}/></label>
 </div>
 {trouble[i]&&<small className="redtext">{trouble[i]}</small>}</div>)}
 <button type="button" onClick={()=>set([...shifts,blank()])}>+ เพิ่มช่วงเวลา</button>
 {summary&&<><div className="line grand"><b>{duration(summary.mins)}</b><b>ค่าแรงเพิ่ม {cash(summary.amount)} บาท</b></div>
 <div className="line"><span>ค่าแรงรวมทั้งใบงาน{current.missing?' (เฉพาะที่คำนวณได้)':''}</span><b>{cash(current.wages+summary.amount)} บาท</b></div></>}
 {error&&<p className="redtext" role="alert">{error}</p>}
 <section><button type="button" onClick={cancel}>ยกเลิก</button><button className="primary" disabled={!id||!valid||busy}>บันทึกผู้ปฏิบัติงาน</button></section>
 </fieldset></form>
}
