"use client"
import EmailStep from './email-step'
import {apiFetch} from './session'
import {useEffect,useState} from 'react'
export default function GmailSetup({ready,connected}){
 const [challenge,set]=useState(null)
 const [code,C]=useState(''),[url,U]=useState(''),[msg,M]=useState(''),[busy,B]=useState(false)
 useEffect(()=>{apiFetch('/api/gmail',{cache:'no-store'}).then(r=>r.json()).then(v=>connected(!!v.connected)).catch(()=>M('ตรวจสอบ Gmail ไม่สำเร็จ'))},[])
 async function run(action,values={}){
 if(busy)return
 B(true);M('')
 try{
 const r=await apiFetch('/api/gmail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='connect'?{action,url,...values}:{action})})
 const v=await r.json()
 if(v.challenge){if(challenge&&values.emailCode&&v.error){M(v.error);return}set(prev=>({...v,attempt:(prev?.attempt||0)+1}));M(v.error||'');return}
 if(!r.ok){M(v.error||'ตรวจสอบการตั้งค่าไม่สำเร็จ');return}
 if(action==='script'){
 try{await navigator.clipboard.writeText(v.code);M('คัดลอกแล้ว วางในโปรเจกต์ส่วนตัวเท่านั้น')}catch{C(v.code);M('เลือกและคัดลอกโค้ดด้านล่าง เก็บไว้เป็นส่วนตัว')}
 }else if(v.connected){connected(true);C('');U('');set(null);M('เปิดการยืนยันทางอีเมลแล้วสำหรับทุกบัญชีในการเข้าสู่ระบบครั้งถัดไป')}
 }catch{M('ตรวจสอบไม่สำเร็จ โปรดตรวจ URL และการอนุญาตของ Google')}finally{B(false)}
 }
 return <details className="gmailSetup"><summary>{ready?'Gmail · ยืนยันการเข้าสู่ระบบทางอีเมลแล้ว':'ตั้งค่า Gmail สำหรับรหัสเข้าสู่ระบบและคำเชิญ'}</summary>
 <p>เมื่อยืนยันรหัสทดสอบสำเร็จ ทุกบัญชีจะใช้รหัสผ่านและรหัสทางอีเมลในการเข้าสู่ระบบครั้งถัดไป แทนการใช้ Authenticator การเข้าใบงานทาง LINE ยังใช้วิธีเดิม</p>
 <ol><li>ใช้บัญชี Gmail ของผู้ส่ง เปิด <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">Google Apps Script</a> และสร้างโปรเจกต์ส่วนตัว</li>
 <li>คัดลอกสคริปต์แล้ววางแทนโค้ดเดิมทั้งหมด กดบันทึก สคริปต์จะตรวจสิทธิ์กับ Teamflow ทุกครั้งโดยไม่เก็บคีย์ในโค้ด
 <button disabled={busy} onClick={()=>run('script')}>คัดลอกสคริปต์</button>{code&&<textarea aria-label="สคริปต์ส่วนตัว" readOnly onFocus={e=>e.target.select()} value={code}/>}</li>
 <li>เลือก Deploy → New deployment → Web app ตั้ง Execute as เป็น Me และ Who has access เป็น Anyone กด Deploy และอนุญาตการส่งอีเมล อนุญาตให้สคริปต์ติดต่อ Teamflow เพื่อตรวจสิทธิ์ก่อนส่ง</li>
 <li>วาง Web app URL ที่ลงท้ายด้วย /exec แล้วส่งรหัสทดสอบ ตรวจอีเมลเจ้าของและกรอกรหัสเพื่อเปิดใช้งาน</li></ol>
 <form key={ready?'configured':'initial'} onSubmit={e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.currentTarget))
 if(e.nativeEvent.submitter?.value==='resend')delete values.emailCode
 run('connect',values)
 }}>
 <div hidden={!!challenge}>
 <label>Web app URL<input aria-label="Web app URL" placeholder="https://script.google.com/macros/s/…/exec" type="password" required autoComplete="off" value={url} onChange={e=>U(e.target.value)}/></label>
 <label>รหัสผ่าน Teamflow ของเจ้าของระบบ<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label></div>
 {challenge&&<EmailStep key={challenge.attempt} address="บัญชีเจ้าของระบบ" seconds={challenge.retry??0} busy={busy}>
 <button type="submit" className="primary" disabled={busy}>{busy?'กำลังตรวจสอบ…':'ยืนยันและเปิดใช้กับทุกบัญชี'}</button>
 </EmailStep>}
 {!challenge&&<button type="submit" disabled={!url||busy}>{busy?'กำลังตรวจสอบ…':'ส่งรหัสทดสอบไปยังอีเมลเจ้าของ'}</button>}
 {challenge&&<button type="button" disabled={busy} onClick={()=>{set(null);M('')}}>กลับไปแก้ไข</button>}
 </form><div role="status">{msg}</div></details>
}
