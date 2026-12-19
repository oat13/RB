import {assignees} from './assignees.mjs'

export function shift(date,days){
 const d=new Date(date+'T00:00Z')
 d.setUTCDate(d.getUTCDate()+days)
 return d.toISOString().slice(0,10)
}
export function monthDays(date){
 const first=date.slice(0,7)+'-01'
 const offset=(new Date(first).getUTCDay()+6)%7
 const size=new Date(Date.UTC(+first.slice(0,4),+first.slice(5,7),0)).getUTCDate()
 return Array.from({length:Math.ceil((offset+size)/7)*7},(_,i)=>shift(first,i-offset))
}
export function times(period=''){
 const match=period.match(/^\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:น\.?\s*)?(?:[-–—]|ถึง)\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:น\.?)?\s*$/)
 return match?[match[1].padStart(2,'0')+':'+match[2],match[3].padStart(2,'0')+':'+match[4]]:[]
}
export function slot(t){
 const w=t.workOrder||{}
 const date=[w.bookingDate,t.worked,w.date,t.logs?.[0]?.start?.slice(0,10),t.due,t.created]
  .find(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d)))
 if(!date)return null
 const [from,to]=times(w.period)
 const overnight=from&&to<=from
 const endDate=!from||overnight?shift(date,1):date
 return {task:t,date,start:date+'T'+(from||'00:00'),end:endDate+'T'+(to||'00:00'),
 label:from?from+'–'+to+(overnight?' (+1 วัน)':''):w.period||'ทั้งวัน'}
}
export function daily(slots,date){
 return slots.filter(s=>s.start<=date+'T23:59'&&s.end>date+'T00:00').sort((a,b)=>a.start.localeCompare(b.start))
}
export function busyPeople(slots,at,now){
 const busy=new Map()
 for(const {task:t,start,end} of slots){
  if(t.state===2||t.state===3||t.approval?.approvedAt)continue
  for(const id of assignees(t)){
   const planned=start<=at&&(at<end||at<=now)
   const actual=t.logs?.some(l=>(l.person??t.owner)===id&&l.start<=at&&(l.end?at<l.end:at<=now))
   if(!planned&&!actual)continue
   if(!busy.has(id))busy.set(id,[])
   busy.get(id).push(t.name)
  }
 }
 return busy
}
