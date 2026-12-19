import {useEffect,useState} from 'react'
import {ChevronLeft,ChevronRight,CalendarDays,Users,Clock3} from 'lucide-react'
import {stamp} from './labor.mjs'
import {daily,shift,monthDays} from './booking.mjs'

const thai=(date,options)=>new Date(date+'T00:00Z').toLocaleDateString('th-TH',{...options,timeZone:'UTC'})
export function useSchedule(){
 const [now,tick]=useState(stamp)
 const [date,select]=useState(''),[time,setTime]=useState('')
 useEffect(()=>{
  const timer=setInterval(()=>tick(stamp()),15000)
  return ()=>clearInterval(timer)
 },[])
 return {now,date:date||now.slice(0,10),time:time||now.slice(11),select,setTime,
 today:()=>{tick(stamp());select('');setTime('')}}
}
export function Availability({schedule:s,busy,total}){
 return <div className="availability">
 <strong>ว่าง {total-busy} คน · ไม่ว่าง {busy} คน</strong>
 <label>วันที่<input type="date" value={s.date} onChange={e=>s.select(e.target.value)}/></label>
 <label>เวลาไทย<input type="time" value={s.time} onChange={e=>s.setTime(e.target.value)}/></label>
 <button onClick={s.today}><Clock3 size={16}/>ขณะนี้</button>
 </div>
}
export function Dashboard({schedule:s,slots,names,edit,members}){
 const first=s.date.slice(0,7)+'-01'
 const selected=daily(slots,s.date)
 const move=n=>s.select(shift(first,n).slice(0,7)+'-01')
 return <div className="booking">
 <section className="calendar">
 <div className="bookbar">
 <h2><CalendarDays size={21}/>{thai(first,{month:'long',year:'numeric'})}</h2>
 <button onClick={s.today}>วันนี้</button>
 <button aria-label="เดือนก่อนหน้า" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
 <button aria-label="เดือนถัดไป" onClick={()=>move(31)}><ChevronRight size={18}/></button>
 </div>
 <div className="monthgrid">
 {['จ.','อ.','พ.','พฤ.','ศ.','ส.','อา.'].map(d=><b key={d}>{d}</b>)}
 {monthDays(first).map(date=>{
 const rows=daily(slots,date)
 return <button key={date} aria-label={date+' · '+rows.length+' งาน'} aria-pressed={date===s.date} className={date.slice(0,7)===first.slice(0,7)?'':'outside'} onClick={()=>s.select(date)}>
 <strong className={date===s.now.slice(0,10)?'currentday':''}>{+date.slice(-2)}</strong>
 {!!rows.length&&<small>{rows.length}</small>}
 {rows.slice(0,2).map(({task:t,label,date:start})=><span key={t.id} className={'slot state'+t.state} title={t.name}>{start!==date?'ต่อเนื่อง':label.slice(0,5)} {t.name}</span>)}
 {rows.length>2&&<span className="extra">+{rows.length-2} งาน</span>}
 </button>})}
 </div>
 </section>
 <section className="agenda">
 <h2>{thai(s.date,{weekday:'long',day:'numeric',month:'long'})}</h2>
 <p>งานที่มอบหมาย {selected.length} งาน · เวลาไทย</p>
 <button className="availability-link" onClick={members}><Users size={16}/>ตรวจสอบเวลาว่างของทีม</button>
 {!selected.length&&<p className="emptyday">ยังไม่มีงานที่จองในวันนี้</p>}
 {selected.map(({task:t,label,date})=><button className="agenda-entry" key={t.id} onClick={()=>edit(t)}>
 <span className={'slot state'+t.state}>{date!==s.date?'ต่อเนื่อง · ':''}{label} · {['รอดำเนินการ','กำลังทำ','เสร็จสิ้น','ส่งงานแล้ว'][t.state]}</span>
 <strong>{t.name}</strong>
 <span>{[t.site,t.machine].filter(Boolean).join(' · ')}</span>
 <span>{names(t)}</span>
 </button>)}
 </section></div>
}
