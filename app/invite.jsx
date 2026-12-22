"use client"
import {apiFetch} from './session'
import {useEffect,useState} from 'react'
import GmailSetup from "./gmail-setup"
import {MailPlus,Send,ChevronDown,X,Link2,Copy} from 'lucide-react'

const role=level=>level==='lead'?'หัวหน้า':'สมาชิกทั่วไป'
const until=time=>new Date(time).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'})
export default function Invite({refresh,people}){
 const [ready,connected]=useState(false),[person,P]=useState("")
 const [rows,setRows]=useState([]),[open,toggle]=useState(false),[email,setEmail]=useState(''),[level,setLevel]=useState('member'),[busy,lock]=useState(false),[msg,notify]=useState(''),[error,warn]=useState('')
 const [share,setShare]=useState(null)
 useEffect(()=>{
 let active=true
 apiFetch('/api/invitations',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(active){setRows(v);warn('')}}).catch(()=>{if(active)warn('โหลดคำเชิญไม่ได้ กรุณาโหลดใหม่')})
 return ()=>{active=false}
 },[refresh])
 function prepareLink(row,link){
 const next={id:row.id,email:row.email,url:new URL(link,location.origin).href}
 setShare(next)
 return next
 }
 async function copyLink(link){
 try{await navigator.clipboard.writeText(link.url);notify('คัดลอกลิงก์เชิญ '+link.email+' แล้ว')}
 catch{notify('เลือกและคัดลอกลิงก์จากช่องด้านล่างเพื่อส่งให้ผู้รับ')}
 }
 async function shareRow(row){
 if(busy)return
 lock(true);warn('');notify('');setShare(null)
 try{
 const r=await apiFetch('/api/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'link',id:row.id})})
 if(r.status===404)return warn('คำเชิญนี้หมดอายุ ถูกใช้ หรือยกเลิกแล้ว กรุณาโหลดใหม่')
 if(!r.ok)throw Error()
 const v=await r.json()
 await copyLink(prepareLink(row,v.link))
 }catch{warn('เปิดลิงก์เชิญไม่สำเร็จ กรุณาลองอีกครั้ง')}finally{lock(false)}
 }
 async function act(e,row){
 e.preventDefault()
 if(busy)return
 if(row&&!confirm('ยกเลิกคำเชิญของ '+row.email+' หรือไม่? ผู้รับจะใช้คำเชิญนี้ไม่ได้อีก'))return
 if(!row&&level==='lead'&&!confirm('ยืนยันให้ '+email.trim()+' เป็นหัวหน้าและจัดการงานทั้งหมดได้เมื่อเข้าเว็บไซต์ครั้งแรก?'))return
 const manual=!row&&e.nativeEvent.submitter?.value!=='email'
 lock(true);warn('');notify('');setShare(null)
 try{
 const r=await apiFetch('/api/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row?{action:'cancel',id:row.id}:{action:'invite',email,level,person:person!==''?Number(person):null,delivery:manual?'link':'email'})})
 if(r.status===503)return warn('กรุณาเชื่อมต่อ Gmail ก่อนส่ง')
 if(r.status===422)return warn('ไม่พบชื่อผู้รับงานที่ว่าง กรุณาโหลดใหม่')
 if(r.status===409)return warn('อีเมลหรือชื่อผู้รับงานนี้มีบัญชีหรือคำเชิญอยู่แล้ว')
 if(r.status===400)return warn('โปรดระบุอีเมลของผู้รับให้ถูกต้องและไม่ใช่บัญชีของคุณเอง')
 if(row&&r.status===404){setRows(prev=>prev.filter(a=>a.id!==row.id));return warn('คำเชิญนี้ถูกใช้หรือยกเลิกไปแล้ว กรุณาโหลดบัญชีใหม่')}
 if(!r.ok)throw Error()
 if(row){setRows(prev=>prev.filter(a=>a.id!==row.id));notify('ยกเลิกคำเชิญใน Teamflow แล้ว')}
 else{
 const {link,...v}=await r.json()
 setRows(prev=>[v,...prev.filter(a=>a.email!==v.email)])
 toggle(false);setEmail('');setLevel('member');P('')
 if(manual){prepareLink(v,link);notify('สร้างลิงก์เชิญแล้ว กรุณาส่งให้ '+v.email)}
 else if(v.delivery==='sent')notify('ส่งอีเมลเชิญไปที่ '+v.email+' แล้ว')
 else warn('บันทึกคำเชิญแล้ว แต่ยังยืนยันการส่งไม่ได้ สามารถคัดลอกลิงก์ส่งให้ผู้รับได้')
 }
 }catch{warn('บันทึกไม่สำเร็จ กรุณาโหลดใหม่เพื่อตรวจสอบรายการ')}finally{lock(false)}
 }
 return <article className="invites">
 <div className="line"><div><h3>คำเชิญสมาชิก</h3><small>รอเข้าใช้งาน {rows.filter(r=>r.expires>Date.now()).length} บัญชี</small></div><button className="primary" disabled={busy} onClick={()=>{toggle(!open);warn('');notify('');setShare(null)}}>{open?<X/>:<MailPlus/>}{open?'ปิด':'เชิญสมาชิก'}</button></div>
 <GmailSetup ready={ready} connected={connected}/>
 {open&&<form onSubmit={e=>act(e,null)}>
 <div className="invite-fields"><label>อีเมลผู้รับ<input autoFocus type="email" required maxLength={254} placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>บทบาทเมื่อเข้าครั้งแรก<span className="select"><select value={level} onChange={e=>setLevel(e.target.value)}><option value="member">สมาชิกทั่วไป</option><option value="lead">หัวหน้า</option></select><ChevronDown size={15}/></span></label>
 <div className="invite-submit"><button type="submit" value="link" className="primary" disabled={busy}><Link2/>{busy?'กำลังบันทึก…':'สร้างลิงก์'}</button><button type="submit" value="email" disabled={busy||!ready}><Send/>ส่งอีเมล</button></div></div>
 {level==='member'&&<label>ผูกชื่อผู้รับงานเมื่อเข้าใช้ครั้งแรก<span className="select"><select value={person} onChange={e=>P(e.target.value)}><option value="">ผูกภายหลัง</option>{people.filter(p=>!p.accountId).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><ChevronDown size={15}/></span></label>}
 <p className="help">{level==='lead'?'หัวหน้าจะเห็นและจัดการทุกงาน':person?'ผู้รับจะเห็นเฉพาะงานของชื่อที่เลือก':'ผู้รับจะยังไม่เห็นงานจนกว่าจะผูกชื่อผู้รับงาน'}</p>
 {!ready&&<small>ตั้งค่า Gmail หากต้องการส่งอีเมลจากระบบ หรือสร้างลิงก์เพื่อส่งด้วยตนเองได้ทันที</small>}
 <small>ผู้รับต้องลงชื่อเข้าใช้ด้วยอีเมลที่เชิญภายใน 7 วัน</small>
 </form>}
 {error&&<p role="alert" className="redtext">{error}</p>}{msg&&<div role="status" className="feedback">{msg}</div>}
 {share&&rows.some(r=>r.id===share.id&&r.expires>Date.now())&&<div className="invite-share">
 <label>ลิงก์สำหรับ {share.email}<input readOnly value={share.url} onFocus={e=>e.target.select()}/></label>
 <button type="button" className="primary" onClick={()=>copyLink(share)}><Copy/>คัดลอกลิงก์</button>
 <small>ส่งลิงก์เป็นการส่วนตัวให้ผู้รับที่ระบุเท่านั้น ใช้ได้ครั้งเดียวก่อนวันหมดอายุ</small>
 </div>}

 {rows.map(r=><div className="invite-row" key={r.id}>
 <div><b>{r.email}</b><small>{role(r.level)} · {r.expires>Date.now()?'ใช้ได้ถึง ':'หมดอายุ '}{until(r.expires)}</small></div>
 <div className="invite-actions">
 {r.expires>Date.now()&&<><span className="pending">{r.delivery==='sent'?'ส่งแล้ว · รอเข้าใช้':r.delivery==='link'?'สร้างลิงก์แล้ว · รอเข้าใช้':r.delivery?'ยังไม่ยืนยันการส่ง':'รอเข้าใช้'}</span>
 <button type="button" disabled={busy} onClick={()=>shareRow(r)}><Copy size={15}/>คัดลอกลิงก์</button></>}
 <button className="redtext" disabled={busy} onClick={e=>act(e,r)}>ลบคำเชิญ</button></div></div>)}
 </article>
}
