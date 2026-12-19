import {phone} from './phone.mjs'
import {assignees} from './assignees.mjs'
export const stamp=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,16)
export const time=s=>Date.parse(s+':00+07:00')
export const minutes=l=>l.end?Math.max(0,(time(l.end)-time(l.start))/60000-Number(l.pause||0))||0:0
export const duration=m=>Math.floor(m/60)+' ชม. '+(m%60)+' นาที'
export const cash=s=>(s/100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})
export const unit=r=>r?.unit==='day'?'วัน':'ชั่วโมง'
export const price=r=>r?cash(r.cents)+' บาท/'+unit(r)+(r.unit==='day'?' ('+r.dayMinutes/60+' ชม.)':''):'ยังไม่ตั้งค่าแรง'
export function estimate(l,p){
 const rate=l.rate||p?.wage
 const mins=minutes(l),denom=rate?.unit==='day'?rate.dayMinutes:60
 return {mins,rate,amount:rate&&l.end?Math.round(mins*rate.cents/denom):null}
}
export function totals(logs=[],person){
 let mins=0,amount=0,missing=0
 for(const l of logs){
 const a=estimate(l,person)
 mins+=a.mins;amount+=a.amount||0;if(a.amount===null)missing++
 }
 return {mins,amount,missing}
}
export const expenses=t=>(t.costs||[]).reduce((n,c)=>n+Math.round(Number(c.amount)*100),0)
export const viewLog=({id,start,end,pause})=>({id,start,end,pause})
const valid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)&&Number.isFinite(time(s))&&new Date(time(s)+7*3600000).toISOString().slice(0,16)===s
export function checkLog(l,task){
 if(!valid(l.start)||l.start>stamp())return 'เวลาเริ่มต้องไม่อยู่ในอนาคต'
 if(!l.end&&task.state===2)return 'กรุณาลงเวลาสิ้นสุดก่อนปิดงาน'
 if(l.end&&(!valid(l.end)||l.end<=l.start||l.end>stamp()))return 'เวลาสิ้นสุดต้องหลังเวลาเริ่มและไม่อยู่ในอนาคต'
 if(!Number.isInteger(l.pause)||l.pause<0||l.pause>1440||l.end&&!minutes(l))return 'เวลาพักต้องน้อยกว่าระยะเวลาทำงาน'
 return ''
}
// The server owns group membership. Each pay record keeps its own ID and rate.
function teamTimes(logs,saved,ids){
 const same=(a,b)=>a.start===b.start&&a.end===b.end&&a.pause===b.pause
 const batches=new Map(),changed=new Map(),counts=new Map()
 for(const prev of saved.values())if(prev.teamKey){
   counts.set(prev.teamKey,(counts.get(prev.teamKey)||0)+1)
 }
 const rows=[]
 for(const log of logs){
   const prev=saved.get(log.id)
   if(!prev&&ids.length>1){
     const teamKey=crypto.randomUUID()
     const first=log.person??ids[0]
     if(!ids.includes(first))throw Error('กรุณาตรวจสอบรายชื่อผู้รับผิดชอบ')
     for(const person of ids)rows.push({...viewLog(log),id:person===first?log.id:crypto.randomUUID(),person,teamKey})
     continue
   }
   const row={...viewLog(log),person:prev?.person??log.person}
   rows.push(row)
   if(!prev?.teamKey)continue
   const key=prev.teamKey
   row.teamKey=key
   if(!batches.has(key))batches.set(key,[])
   batches.get(key).push(row)
   if(!same(log,prev)){
     if(changed.has(key)&&!same(changed.get(key),log))throw Error('ช่วงเวลาเดียวกันของทีมต้องตรงกัน')
     changed.set(key,log)
   }
 }
 for(const [key,batch] of batches){
   if(batch.length!==counts.get(key))throw Error('กรุณาแก้ไขหรือลบเวลาร่วมกันทั้งช่วง')
   const edit=changed.get(key)
   if(edit)for(const row of batch)Object.assign(row,{start:edit.start,end:edit.end,pause:edit.pause})
 }
 return rows
}
export function normalize(board,previous){
 const workers=new Map(board.people.map(p=>[p.id,p])),byPerson=new Map(),seen=new Set()
 for(const p of board.people){
 if(p.phone&&!phone(p.phone))throw Error('กรุณาระบุเบอร์มือถือไทย 10 หลัก')
 if(p.phone)p.phone=phone(p.phone)
 const w=p.wage
 if(w&&(!['hour','day'].includes(w.unit)||!Number.isSafeInteger(w.cents)||w.cents<0||w.cents>999999999||!Number.isInteger(w.dayMinutes)||w.dayMinutes<15||w.dayMinutes>1440))throw Error('กรุณาตรวจสอบอัตราค่าแรงและชั่วโมงต่อวัน')
 }
 const old=new Map((previous?.tasks||[]).map(t=>[t.id,t]))
 for(const t of board.tasks){
 const ids=assignees(t)
 if(!Array.isArray(ids)||!ids.length||ids[0]!==t.owner||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||!workers.has(id)))throw Error('กรุณาตรวจสอบรายชื่อผู้รับผิดชอบ')
 if(!t.logs)continue
 const saved=new Map((old.get(t.id)?.logs||[]).map(l=>[l.id,l]))
 t.logs=teamTimes(t.logs,saved,ids).map(l=>{
 if(typeof l.id!=='string'||!/^[a-f0-9-]{36}$/.test(l.id)||seen.has(l.id)||typeof l.end!=='string')throw Error('รูปแบบเวลาทำงานไม่ถูกต้อง')
 seen.add(l.id)
 const error=checkLog(l,t)
 if(error)throw Error(error)
 const prev=saved.get(l.id),person=prev?.person??l.person??t.owner,p=workers.get(person)
 if(!prev&&!ids.includes(person))throw Error('ผู้ลงเวลาต้องอยู่ในรายชื่อผู้รับผิดชอบ')
 if(!l.end&&!ids.includes(person)&&assignees(old.get(t.id)||{}).includes(person))throw Error('กรุณาลงเวลาสิ้นสุดก่อนนำสมาชิกออกจากงาน')
 if(!p)throw Error('สมาชิกยังมีประวัติเวลาทำงานอยู่')
 const row={...viewLog(l),person,worker:prev?.worker||p.name,rate:prev?.rate||p.wage||null}
 if(l.teamKey)row.teamKey=l.teamKey
 if(prev?.individual)row.individual=true
 if(!byPerson.has(person))byPerson.set(person,[])
 byPerson.get(person).push(row)
 return row
 })
 }
 for(const logs of byPerson.values()){
 logs.sort((a,b)=>a.start.localeCompare(b.start))
 for(let i=1;i<logs.length;i++)if(!logs[i-1].end||logs[i].start<logs[i-1].end)throw Error('เวลาของผู้รับงานซ้อนกับช่วงที่บันทึกไว้ กรุณาตรวจสอบช่วงเวลาและงานอื่นของทีม')
 }
 return board
}
