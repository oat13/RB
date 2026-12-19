"use client"
import {useState} from 'react'
import {useTemporaryCopy} from './private-copy'
import {apiFetch} from './session'
export default function Security({people}){
 const [privateCopy,offer]=useTemporaryCopy()
 const [data,set]=useState(null)
 async function load(){
 try{const r=await apiFetch('/api/security');if(!r.ok)throw Error();set(await r.json())}catch{set({error:true})}
 }
 const [note,N]=useState(''),[busy,B]=useState(false)
 async function request(action,person,email){
 if(busy)return
 B(true);N('');offer(null)
 try{
 const r=await apiFetch('/api/security',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'security'},body:JSON.stringify({action,person,email})})
 if(!r.ok)throw Error()
 const v=await r.json()
 if(action==='email'){if(v.otp)offer({value:v.otp,label:'คัดลอกรหัสเพื่อส่งทางอีเมลให้ '+email+' เท่านั้น'})
 else N('กรุณารอ 1 นาทีแล้วลองอีกครั้ง')}
 else if(v.code)offer({value:v.code,label:'คัดลอกรหัสผูก LINE สำหรับ '+people.find(p=>p.id===person)?.name+' · ให้ส่งแชตส่วนตัวถึงบอตภายใน 10 นาที'})
 await load()
 }catch{N('ทำรายการไม่สำเร็จ')}finally{B(false)}
 }
 return <details className="lineshare" onToggle={e=>{if(e.currentTarget.open)load()}}><summary>ยืนยันตัวตน · ประวัติความปลอดภัยและสำเนาข้อมูล</summary>
 <p>ผูก LINE ส่วนตัวเพื่อรับรหัสเข้าใบงาน ให้สมาชิกเพิ่มบอตเป็นเพื่อนก่อน ขอรหัสทีละคนและส่งให้เจ้าตัวเท่านั้น</p>
 {people.filter(p=>p.phone).map(p=><p key={p.id}>{p.name} · {data?.ids?.includes(p.id)?'ผูกแล้ว':'ยังไม่ผูก'} <button type="button" disabled={busy||!data?.ids} onClick={()=>request(data.ids.includes(p.id)?'remove':'pair',p.id)}>{data?.ids?.includes(p.id)?'ยกเลิกการผูก':'สร้างรหัสผูก LINE'}</button></p>)}
 <button type="button" disabled={busy} onClick={()=>{const email=window.prompt('อีเมลที่ต้องการยืนยัน กรณีไม่ได้ตั้งค่า Gmail อัตโนมัติ');if(email)request('email',null,email.trim())}}>ออกรหัสเพื่อส่งทางอีเมลด้วยตนเอง</button>
 {privateCopy}
 {note&&<p>{note}</p>}
 <p>แสดง 50 รายการล่าสุด เก็บประวัติ 365 วัน สำเนาใบงานก่อนแก้ไขเก็บสูงสุด 7 วัน ไม่รวมไฟล์แนบ</p>
 {data?.review&&<details><summary>ทบทวนอายุการเก็บข้อมูล</summary>
 <p>รูปงานที่อนุมัติแล้วเกิน 365 วัน · {data.review.photos.map(id=>'TF-'+id).join(', ')||'ไม่มี'}</p>
 <p>สลิปที่บันทึกเกิน 1,825 วัน · {data.review.slips.join(', ')||'ไม่มี'}</p>
 <p>รายชื่อที่ไม่มีบัญชีและไม่มีงาน · {data.review.inactive.join(', ')||'ไม่มี'}</p>
 <small>กำหนดเพื่อให้เจ้าของตรวจสอบก่อนลบ ระบบไม่ลบหลักฐานทางการเงินอัตโนมัติ</small></details>}
 {data?.backup&&<p>สำเนาล่าสุด {new Date(data.backup.stamp).toLocaleString('th-TH')} · รุ่น {data.backup.revision}</p>}
 <button type="button" onClick={load}>โหลดใหม่</button>
 {data?.error&&<p>โหลดประวัติไม่สำเร็จ</p>}
 {data?.events?.map(e=><details key={e.id}><summary>{new Date(e.stamp).toLocaleString('th-TH')} · {e.actor} · {e.action}</summary><p>รายการเปลี่ยนแปลงเรียงตามหัวข้อ ค่าเดิม และค่าใหม่</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(JSON.parse(e.detail),null,2)}</pre></details>)}</details>
}
