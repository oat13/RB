"use client"
import {useEffect,useState} from 'react'
import {MessageCircle,Copy,Link2} from 'lucide-react'
import {assignees} from './assignees.mjs'
import {phone} from './phone.mjs'
import {useTemporaryCopy} from './private-copy'
import {apiFetch} from './session'
export async function cardRequest(body){
 const r=await apiFetch('/api/card',{method:'POST',headers:{'x-teamflow':'card','Content-Type':'application/json'},body:JSON.stringify(body)})
 const v=await r.json().catch(()=>({error:'โหลดข้อมูลไม่ได้ กรุณาลองอีกครั้ง'}))
 if(!r.ok)throw Error(v.error||'ดำเนินการไม่สำเร็จ กรุณาลองใหม่')
 return v
}
export function LineShare({task,people}){
 const [card,set]=useState(null),[busy,B]=useState(true),[notice,N]=useState('')
 const [other,chooseOther]=useState(false)
 const [privateCopy,offer]=useTemporaryCopy()
 async function issue(p){
 offer(null)
 B(true);N('')
 try{const v=await cardRequest({action:'otp',id:task.id,person:p.id})
 offer({value:v.otp,label:'คัดลอกรหัสส่วนตัวสำหรับ '+p.name+' · ห้ามส่งลงกลุ่ม'})
 }catch(e){N(e.message)}finally{B(false)}
 }
 const members=people.filter(p=>assignees(task).includes(p.id))
 const missing=members.filter(p=>!phone(p.phone))
 async function run(action){
 if(action==='revoke'&&!confirm('ยกเลิกลิงก์นี้และสิทธิ์ของคนที่กำลังใช้งานผ่านลิงก์หรือไม่?'))return
 if(action==='send'&&!confirm('ส่งการ์ดใบงาน TF-'+String(task.id).padStart(3,'0')+' ที่บันทึกไว้เข้ากลุ่ม “'+card.group.label+'” ตอนนี้หรือไม่?'))return
 B(true);N(action==='send'?'กำลังส่งการ์ด…':'')
 try{
 if(action!=='status'){
 const result=await cardRequest({action,id:task.id,target:card?.group?.key,version:card?.version})
 N(result.message||(action==='revoke'?'ยกเลิกลิงก์แล้ว':'สร้างลิงก์แล้ว'))
 }
 set(await cardRequest({action:'status',id:task.id}))
 }
 catch(e){N(e.message);if(action==='send')set(null)}finally{B(false)}
 }
 useEffect(()=>{run('status')},[task.id])
 const url=card?.code?location.origin+'/line#c='+card.code:''
 const label='TF-'+String(task.id).padStart(3,'0')
 const due=task.due.split('-').reverse().join('/')
 const text=['📋 Teamflow · '+label,task.name,'กำหนดส่ง '+due,'กดลิงก์ เลือกชื่อ และกรอกเบอร์มือถือและรหัสจากหัวหน้าเพื่อบันทึกงาน',url].join('\n')
 async function copy(){
 try{await navigator.clipboard.writeText(url);N('คัดลอกลิงก์แล้ว')}catch{N('โปรดอนุญาตการใช้คลิปบอร์ดแล้วลองใหม่')}
 }
 return <details className="lineshare">
 <summary><MessageCircle size={18}/>ส่งการ์ดใบงานผ่าน LINE</summary>
 {card?.delivery&&<small>การส่งล่าสุด · {({sent:'LINE รับการ์ดแล้ว',partial:'ส่งแล้ว บางคนยังไม่มีเบอร์',stopped:'หยุดส่งแล้ว',failed:'ส่งไม่สำเร็จ',phone:'ไม่มีเบอร์ผู้รับงาน',sending:'กำลังส่ง',unknown:'ยังไม่ทราบผล'})[card.delivery.status]} · {new Date(card.delivery.stamp).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})}</small>}
 <div className="linepreview"><small>{label} · กำหนดส่ง {due}</small><b>{task.name}</b>
 <small>ผู้รับผิดชอบ · {members.map(p=>p.name).join(' • ')}</small>
 <small>สถานที่ทำงาน · {task.site||'ไม่ได้ระบุ'}</small>
 <small style={{whiteSpace:'pre-line'}}>รายละเอียดงาน · {[task.desc,...(task.steps||[]).map((s,i)=>(i+1)+'. '+s.name)].filter(Boolean).join('\n')||'ไม่ได้ระบุ'}</small>
 <small>ใช้ข้อมูลล่าสุดที่บันทึกไว้ ผู้มีลิงก์จะเห็นชื่อผู้รับงานที่มีเบอร์มือถือ</small></div>
 {missing.length>0&&<p>ยังเปิดผ่านลิงก์ไม่ได้ · {missing.map(p=>p.name).join(', ')} กรุณาเพิ่มเบอร์ในเมนูสมาชิกทีม</p>}
 {card&&<label>เลือกกลุ่ม LINE<select disabled={busy} value={other||!card.group?'other':'bot'} onChange={e=>{chooseOther(e.target.value==='other');N('')}}>
 {card.group&&<option value="bot">{card.group.label} · ส่งการ์ดผ่าน LINE OA</option>}
 <option value="other">กลุ่มอื่น · แชร์ลิงก์ผ่าน LINE</option></select></label>}
 {card&&!card.group&&<small>เลือกกลุ่มในหน้าแก้ไขงานและบันทึกก่อนส่ง หรือให้เจ้าของตรวจสอบการเปิดส่ง</small>}
 {card?.group&&!other&&<button type="button" className="makecard" disabled={busy||!members.length} onClick={()=>run('send')}><MessageCircle size={18}/>ส่งการ์ดเข้ากลุ่ม {card.group.label}</button>}
 {!card&&!busy&&<button type="button" onClick={()=>run('status')}>โหลดข้อมูลใหม่</button>}
 {privateCopy}
 {notice&&<p role="status">{notice}</p>}
 {url&&<div><small>แจ้งรหัสให้ผู้รับงานเป็นการส่วนตัว หลังตรวจสอบตัวตนแล้ว</small>{members.filter(p=>phone(p.phone)).map(p=><button key={p.id} disabled={busy} type="button" onClick={()=>issue(p)}>ออกรหัสให้ {p.name}</button>)}</div>}
 {url?<><div className="lineactions">{(other||!card.group)&&<a href={'https://line.me/R/share?text='+encodeURIComponent(text)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/>เปิด LINE เพื่อแชร์ลิงก์</a>}
 <button type="button" onClick={copy}><Copy/>คัดลอกลิงก์</button>
 <button type="button" className="redtext" disabled={busy} onClick={()=>run('revoke')}>ยกเลิกลิงก์</button></div>
 <small>หมดอายุ {new Date(card.expires).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'})} น. · แชร์เฉพาะในกลุ่มที่ไว้ใจได้</small></>:card&&(other||!card.group)&&<button type="button" className="makecard" disabled={busy||members.length===missing.length} onClick={()=>run('create')}><Link2/>สร้างลิงก์อายุ 7 วัน</button>}
 {other&&<small>ถ้า LINE ไม่เปิด ให้คัดลอกลิงก์ไปวางในแชตที่ต้องการ</small>}
 </details>
}

export function TeamSend({task,status,notify,refresh}){
 const [busy,setBusy]=useState(false),[error,showError]=useState('')
 const sent=status==='sent'||status==='partial'
 async function send(e){
 e.stopPropagation()
 if(busy||sent||task.state===2)return
 setBusy(true);showError('')
 try{
 const v=await cardRequest({action:'status',id:task.id})
 if(['sent','partial'].includes(v.delivery?.status))return
 if(!v.group)throw Error('กรุณาเลือกกลุ่ม LINE ในหน้าแก้ไขงาน และตรวจสอบการเปิดส่ง')
 if(!confirm('ส่งการ์ด “'+task.name+'” เข้ากลุ่ม '+v.group.label+' พร้อมชื่อผู้รับผิดชอบ สถานที่ และรายละเอียดงานหรือไม่?'))return
 const result=await cardRequest({action:'send',id:task.id,target:v.group.key,version:v.version})
 notify(result.message)
 }catch(e){showError(e.message);notify(e.message)}
 finally{await refresh();setBusy(false)}
 }
 const caption=busy||status==='sending'?'กำลังส่ง…':sent?'✓ ส่งแล้ว':task.state===2?'ปิดงาน':status==='failed'?'ลองส่งใหม่':status==='unknown'?'ตรวจสอบผล':'ส่ง LINE'
 return <div className="teamsend" onClick={e=>e.stopPropagation()}>
 <button type="button" aria-label={caption+' '+task.name} className={sent?'delivered':''} disabled={busy||sent||status==='sending'||task.state===2} onClick={send}>{!sent&&<MessageCircle size={15}/>}{caption}</button>
 {error&&<small role="alert">{error}</small>}
 </div>
}

export function TaskGroup({task}){
 const [settings,set]=useState(null),[failed,fail]=useState(false),[value,choose]=useState(null)
 function load(){fail(false);cardRequest({action:'groups'}).then(set).catch(()=>fail(true))}
 useEffect(()=>{load()},[])
 if(!settings)return <div className="taskgroup"><small>{failed?'โหลดกลุ่ม LINE ไม่สำเร็จ':'กำลังโหลดกลุ่ม LINE…'}</small>{failed&&<button type="button" onClick={load}>ลองอีกครั้ง</button>}<input type="hidden" name="lineGroup" value={task.lineGroup??(task.id?'__keep':'')}/></div>
 const {groups,primary,legacy,enabled,connected}=settings
 const saved=task.id?(task.lineGroup??legacy):(task.lineGroup??(enabled?primary:''))
 const removed=saved&&!groups.some(g=>g.key===saved)
 const current=value??(removed?'__keep':saved)
 return <div className="taskgroup"><label><span><MessageCircle size={17}/> กลุ่ม LINE สำหรับใบงานนี้</span>
 {task.id&&task.lineGroup===undefined&&current===saved&&<input type="hidden" name="lineGroup" value="__keep"/>}
 <select name={task.id&&task.lineGroup===undefined&&current===saved?undefined:'lineGroup'} aria-label="กลุ่ม LINE สำหรับใบงานนี้" value={current} onChange={e=>choose(e.target.value)}>
 <option value="">ไม่ส่งเข้า LINE</option>
 {removed&&<option value="__keep" disabled>กลุ่มเดิมถูกยกเลิก · หยุดส่ง</option>}
 {groups.map(g=><option value={g.key} key={g.key}>{g.label}{groups.filter(x=>x.label===g.label).length>1?' · '+g.key.slice(-5):''}{primary===g.key?' (ค่าเริ่มต้น)':''}</option>)}
 </select></label>
 <small>{!connected?'เจ้าของสามารถเชื่อมต่อ LINE OA ได้ในเมนูจัดการสิทธิ์':!groups.length?'ยังไม่มีกลุ่ม ให้เจ้าของเพิ่มกลุ่มในเมนูจัดการสิทธิ์':!enabled?'ปิดส่งอัตโนมัติอยู่ · บันทึกกลุ่มไว้ได้':current==='__keep'?'เลือกกลุ่มใหม่เพื่อส่งการ์ด':!current?'ไม่ส่งการ์ดสำหรับใบงานนี้ บัญชี LINE OA ยังเชื่อมต่ออยู่':task.id&&current!==saved?'เมื่อบันทึก ระบบจะส่งการ์ดไปยังกลุ่มใหม่และยกเลิกลิงก์เดิม':'ส่งการ์ดเมื่อสร้างงานหรือเปลี่ยนผู้รับผิดชอบ'}</small>
 </div>
}
