"use client"
import {apiFetch} from './session'
import {useEffect,useState} from 'react'
import GmailSetup from "./gmail-setup"
import {MailPlus,Send,ChevronDown,X} from 'lucide-react'

const role=level=>level==='lead'?'หัวหน้า':'สมาชิกทั่วไป'
const until=time=>new Date(time).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'})
export default function Invite({refresh,people}){
 const [ready,connected]=useState(false),[person,P]=useState("")
 const [rows,setRows]=useState([]),[open,toggle]=useState(false),[email,setEmail]=useState(''),[level,setLevel]=useState('member'),[busy,lock]=useState(false),[msg,notify]=useState(''),[error,warn]=useState('')
 useEffect(()=>{
 let active=true
 apiFetch('/api/invitations',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(active){setRows(v);warn('')}}).catch(()=>{if(active)warn('โหลดคำเชิญไม่ได้ กรุณาโหลดใหม่')})
 return ()=>{active=false}
 },[refresh])
 async function act(e,row){
 e.preventDefault()
 if(busy)return
 if(row&&!confirm('ยกเลิกคำเชิญของ '+row.email+' หรือไม่? ผู้รับจะใช้คำเชิญนี้ไม่ได้อีก'))return
 if(!row&&level==='lead'&&!confirm('ยืนยันให้ '+email.trim()+' เป็นหัวหน้าและจัดการงานทั้งหมดได้เมื่อเข้าเว็บไซต์ครั้งแรก?'))return
 lock(true);warn('');notify('')
 try{
 const r=await apiFetch('/api/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row?{action:'cancel',id:row.id}:{action:'invite',email,level,person:person!==''?Number(person):null})})
 if(r.status===503)return warn('กรุณาเชื่อมต่อ Gmail ก่อนส่ง')
 if(r.status===422)return warn('ไม่พบชื่อผู้รับงานที่ว่าง กรุณาโหลดใหม่')
 if(r.status===409)return warn('อีเมลหรือชื่อผู้รับงานนี้มีบัญชีหรือคำเชิญอยู่แล้ว')
 if(r.status===400)return warn('โปรดระบุอีเมลของผู้รับให้ถูกต้องและไม่ใช่บัญชีของคุณเอง')
 if(r.status===404){setRows(prev=>prev.filter(a=>a.id!==row.id));return warn('คำเชิญนี้ถูกใช้หรือยกเลิกไปแล้ว กรุณาโหลดบัญชีใหม่')}
 if(!r.ok)throw Error()
 if(row){setRows(prev=>prev.filter(a=>a.id!==row.id));notify('ยกเลิกคำเชิญใน Teamflow แล้ว')}
 else{
 const v=await r.json()
 setRows(prev=>[v,...prev.filter(a=>a.email!==v.email)])
 toggle(false);setEmail('');setLevel('member');P('');if(v.delivery==='sent')notify('ส่งอีเมลเชิญไปที่ '+v.email+' แล้ว');else warn('บันทึกคำเชิญแล้ว แต่ยังยืนยันการส่งไม่ได้ กรุณาตรวจสอบ Gmail ก่อนส่งซ้ำ')
 }
 }catch{warn('บันทึกไม่สำเร็จ กรุณาโหลดใหม่เพื่อตรวจสอบรายการ')}finally{lock(false)}
 }
 return <article className="invites">
 <div className="line"><div><h3>คำเชิญทางอีเมล</h3><small>รอเข้าใช้งาน {rows.filter(r=>r.expires>Date.now()).length} บัญชี</small></div><button className="primary" disabled={busy} onClick={()=>{toggle(!open);warn('');notify('')}}>{open?<X/>:<MailPlus/>}{open?'ปิด':'เชิญสมาชิก'}</button></div>
 <GmailSetup ready={ready} connected={connected}/>
 {open&&<form onSubmit={e=>act(e,null)}>
 <div className="invite-fields"><label>อีเมลผู้รับ<input autoFocus type="email" required maxLength={254} placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>บทบาทเมื่อเข้าครั้งแรก<span className="select"><select value={level} onChange={e=>setLevel(e.target.value)}><option value="member">สมาชิกทั่วไป</option><option value="lead">หัวหน้า</option></select><ChevronDown size={15}/></span></label>
 <button className="primary" disabled={busy||!ready}><Send/>{busy?'กำลังส่ง…':'ส่งคำเชิญ'}</button></div>
 {level==='member'&&<label>ผูกชื่อผู้รับงานเมื่อเข้าใช้ครั้งแรก<span className="select"><select value={person} onChange={e=>P(e.target.value)}><option value="">ผูกภายหลัง</option>{people.filter(p=>!p.accountId).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><ChevronDown size={15}/></span></label>}
 <p className="help">{!ready?'กรุณาตั้งค่า Gmail ด้านบนก่อนส่งคำเชิญ':level==='lead'?'หัวหน้าจะเห็นและจัดการทุกงาน':person?'ผู้รับจะเห็นเฉพาะงานของชื่อที่เลือก':'ผู้รับจะยังไม่เห็นงานจนกว่าจะผูกชื่อผู้รับงาน'}</p>
 <small>ผู้รับต้องลงชื่อเข้าใช้ด้วยอีเมลที่เชิญภายใน 7 วัน</small>
 </form>}
 {error&&<p role="alert" className="redtext">{error}</p>}{msg&&<div role="status" className="feedback">{msg}</div>}

 {rows.map(r=><div className="invite-row" key={r.id}>
 <div><b>{r.email}</b><small>{role(r.level)} · {r.expires>Date.now()?'ใช้ได้ถึง ':'หมดอายุ '}{until(r.expires)}</small></div>
 <div className="invite-actions">
 {r.expires>Date.now()&&<span className="pending">{r.delivery==='sent'?'ส่งแล้ว · รอเข้าใช้':r.delivery?'ยังไม่ยืนยันการส่ง':'รอเข้าใช้'}</span>}
 <button className="redtext" disabled={busy} onClick={e=>act(e,r)}>ลบคำเชิญ</button></div></div>)}
 </article>
}
