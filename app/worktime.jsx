"use client"
import {assignees} from './assignees.mjs'
import {ReceiptSummary} from './receipt'
import {approved,balance,paidIndex} from './settlement.mjs'
import {StatusPay} from './payment'
import {useState,useEffect} from 'react'
import {Clock3,Plus,X,ChevronDown,Timer} from 'lucide-react'
import {cash,checkLog,duration,estimate,expenses,price,stamp,time,totals} from './labor.mjs'
const date=s=>s.slice(0,10).split('-').reverse().join('/')+' '+s.slice(11)
const span=l=>date(l.start)+' – '+(!l.end?'กำลังทำงาน':l.end.slice(0,10)===l.start.slice(0,10)?l.end.slice(11):date(l.end))
function Live({log}){
 const [now,setNow]=useState(stamp)
 useEffect(()=>{const timer=setInterval(()=>setNow(stamp()),15000);return()=>clearInterval(timer)},[])
 return <span className="live"><Timer size={16}/>กำลังทำงาน · {duration(Math.max(0,(time(now)-time(log.start))/60000-Number(log.pause||0)))}</span>
}
export function RateFields({p}){
 const [mode,choose]=useState(p.wage?.unit||'hour')
 return <div className="ratebox"><h4>อัตราค่าแรง</h4><div className="details">
 <label>วิธีคิดค่าแรง<span className="select"><select name="payMode" value={mode} onChange={e=>choose(e.target.value)}><option value="hour">รายชั่วโมง</option><option value="day">รายวัน</option></select><ChevronDown size={16}/></span></label>
 <label>บาทต่อ{mode==='day'?'วัน':'ชั่วโมง'}<input type="number" name="payRate" min="0" step="0.01" max="9999999.99" placeholder="ยังไม่กำหนด" defaultValue={p.wage?p.wage.cents/100:''}/></label></div>
 {mode==='day'&&<label>ชั่วโมงต่อวัน<input type="number" name="payHours" min="0.25" max="24" required step="0.25" defaultValue={p.wage?p.wage.dayMinutes/60:8}/></label>}
 <small>{mode==='day'?'คิดตามสัดส่วนชั่วโมงสุทธิของวันทำงาน ':''}อัตราใหม่ใช้กับช่วงเวลาใหม่และรายการที่ยังไม่มีอัตรา รายการที่คิดเงินแล้วคงอัตราเดิม</small></div>
}
export function TimeEditor({preferred,item,change,lead,people,original}){
 const logs=item.logs||[],ids=assignees(item)
 const count=lead?ids.length:item.teamSize||1
 const team=count>1
 const visible=logs.filter((l,i)=>!l.teamKey||logs.findIndex(x=>x.teamKey===l.teamKey)===i)
 const linked=(x,l)=>x===l||!!l.teamKey&&x.teamKey===l.teamKey
 const edit=(l,fields)=>change({...item,logs:logs.map(x=>linked(x,l)?{...x,...fields}:x)})
 const add=()=>change({...item,logs:[...logs,{id:crypto.randomUUID(),start:stamp(),end:'',pause:0}]})
 return <div className="timebox"><h4 className="group"><Clock3/>{team?'เวลาทำงานของทีม':'เวลาทำงาน'}</h4>
 {team?<div className="teamhint">ลงเวลาครั้งเดียวสำหรับผู้รับงานทั้ง {count} คน{lead?' · '+people.filter(p=>ids.includes(p.id)).map(p=>p.name).join(' • '):''}<small>ช่วงที่เพิ่มใหม่ใช้เวลาร่วมกัน หัวหน้าปรับเวลาแยกรายคนได้ในรายงานก่อนอนุมัติ</small></div>:lead&&<small className="wagehint">{people.find(p=>p.id===item.owner)?.name} · {price(people.find(p=>p.id===item.owner)?.wage)}</small>}
 {!logs.length&&<small>กด “เริ่มงาน / เพิ่มเวลา” แล้วระบุเวลาเริ่มและสิ้นสุดเพื่อคำนวณค่าแรง</small>}
 {visible.map((l,i)=>{
 const locked=!lead&&item.individualTimes?.includes(l.id)
 const shared=l.teamKey||item.sharedTimes?.includes(l.id)||team&&!original?.logs?.some(x=>x.id===l.id)
 const group=l.teamKey?logs.filter(x=>x.teamKey===l.teamKey).map(x=>x.person):ids
 const p=people.find(x=>x.id===(l.person??item.owner)),a=estimate(l,p),problem=checkLog(l,item)
 return <div className="job" key={l.id}><div className="line"><b>{shared?'เวลาทีม · ':lead?(l.worker||p?.name)+' · ':locked?'เวลาที่หัวหน้าปรับ · ':team?'เวลาเดิมของคุณ · ':''}ช่วงที่ {i+1}</b>{(lead||!original?.logs?.some(x=>x.id===l.id))&&<button type="button" aria-label="ลบช่วงเวลา" onClick={()=>change({...item,logs:logs.filter(x=>!linked(x,l))})}><X/></button>}</div>
 <div className="details">{['start','end'].map(k=><label key={k}>{k==='start'?'เริ่มงาน':'สิ้นสุด'}<input readOnly={locked} aria-label={k==='start'?'เวลาเริ่ม':'เวลาสิ้นสุด'} type="datetime-local" required={k==='start'} value={l[k]} onChange={e=>edit(l,{[k]:e.target.value})}/></label>)}</div>
 <div className="line"><label>พัก (นาที)<input readOnly={locked} aria-label="เวลาพัก" type="number" value={l.pause} min="0" max="1440" onChange={e=>edit(l,{pause:e.target.value===''?'':Number(e.target.value)})} onBlur={()=>{if(l.pause==='')edit(l,{pause:0})}}/></label><button type="button" disabled={locked} className="stopclock" onClick={()=>edit(l,{end:stamp()})}>สิ้นสุดตอนนี้</button></div>
 {problem?<small className="redtext">{problem}</small>:!l.end?<Live log={l}/>:<div className="line timeprice"><b>{duration(a.mins)}</b>{lead&&!shared&&<span>{price(a.rate)}{a.amount!==null?' · '+cash(a.amount)+' บาท':''}</span>}</div>}
 {lead&&shared&&group.map(id=>{
 const worker=people.find(x=>x.id===id),entry=logs.find(x=>l.teamKey&&x.teamKey===l.teamKey&&x.person===id)||l
 const value=estimate(entry,worker)
 return <small className="wagehint" key={id}>{worker?.name} · {price(value.rate)}{value.amount!==null?' · '+cash(value.amount)+' บาท':''}</small>
 })}</div>
 })}
 <button type="button" disabled={!ids.length} className="more" onClick={add}><Plus/>{team?(logs.length?'เพิ่มช่วงเวลาทีม':'เริ่มงาน / เพิ่มเวลาทีม'):logs.length?'เพิ่มช่วงเวลาทำงาน':'เริ่มงาน / เพิ่มเวลา'}</button>
 <small>เวลาไทย · หักเวลาพักออกอัตโนมัติ กดบันทึกเพื่อเก็บเวลาเริ่ม หรือกรอกเวลาย้อนหลังได้</small></div>
}
export function Summary({p,tasks,open,payments}){
 const entries=tasks.flatMap(t=>(t.logs||[]).filter(l=>l.person===p.id).map(l=>({...l,task:t.name,approved:approved(t)}))).sort((a,b)=>b.start.localeCompare(a.start))
 const paid=paidIndex(payments),payment=balance(entries,paid),s=totals(entries),active=entries.find(l=>!l.end)
 return <div className="payroll"><button onClick={open}>{price(p.wage)} · ตั้งค่า</button>
 <div className="paypair"><div><small>เวลาสุทธิสะสม</small><b>{duration(s.mins)}</b></div><div><small>ค่าแรงสะสม (บาท)</small><b>{cash(s.amount)}</b></div></div>
 <div className="paycard"><StatusPay sum={payment}/><b className="pendingpay">รออนุมัติ {cash(payment.pending)} บาท</b><b>ค้างจ่าย {cash(payment.due)} บาท</b></div>
 <ReceiptSummary payments={(payments||[]).filter(x=>x.person===p.id)}/>
 {active&&<Live log={active}/>}
 {s.missing>0&&<small>ยังไม่รวม {s.missing} ช่วงที่ไม่มีอัตราหรือยังไม่สิ้นสุด</small>}
 {!!entries.length&&<details><summary>ประวัติการทำงาน ({entries.length})</summary>{entries.map(l=><div key={l.id}><b>{l.task}</b>{estimate(l).amount>0&&<small>{paid.has(l.id)?'จ่ายแล้ว':l.approved?'ค้างจ่าย':'รออนุมัติ'}</small>}<small>{span(l)} · พัก {l.pause} นาที</small><small>{duration(estimate(l).mins)} · {price(l.rate)} {estimate(l).amount!==null?' · '+cash(estimate(l).amount)+' บาท':''}</small></div>)}</details>}</div>
}
export function LaborReport({t}){
 const s=totals(t.logs)
 if(!t.logs?.length)return null
 return <div className="laborreport"><h4>เวลาทำงานและค่าแรง</h4>{t.logs.map(l=>{
 const a=estimate(l)
 return <div key={l.id}><div className="line"><b>{l.worker} · {duration(a.mins)}</b><b>{a.amount===null?'ยังไม่คิดค่าแรง':cash(a.amount)+' บาท'}</b></div><small>{span(l)} · พัก {l.pause} นาที · {price(l.rate)}</small></div>
 })}<div className="line"><b>เวลาสุทธิ {duration(s.mins)}</b><b>ค่าแรง {cash(s.amount)} บาท</b></div>{s.missing>0&&<small className="redtext">ยังไม่รวม {s.missing} ช่วงที่ไม่มีอัตราหรือยังไม่สิ้นสุด</small>}</div>
}
export function wageRows(t){
 const s=totals(t.logs)
 return [['ผู้ปฏิบัติงาน','เริ่มงาน','สิ้นสุด','พัก (นาที)','นาทีสุทธิ','อัตราค่าแรง','ค่าแรง (บาท)'],...(t.logs||[]).map(l=>[l.worker,l.start,l.end,l.pause,estimate(l).mins,price(l.rate),estimate(l).amount===null?'รอคำนวณ':estimate(l).amount/100]),['รวมเวลาสุทธิ (นาที)',s.mins],['รวมค่าแรง',s.amount/100],['ค่าใช้จ่ายอื่น',expenses(t)/100],['รวมเงินขอเบิก',(s.amount+expenses(t))/100],['จำนวนช่วงที่ยังไม่คิดค่าแรง',s.missing]]
}
export function TimeBadge({task}){
 const active=task.logs?.find(l=>!l.end)
 return active?<Live log={active}/>:task.logs?.length?<small>เวลาทำงาน {duration(totals(task.logs).mins)}</small>:null
}
