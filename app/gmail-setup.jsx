"use client"
import {apiFetch} from './session'
import {useEffect,useState} from 'react'
export default function GmailSetup({ready,connected}){
 const [code,C]=useState(''),[url,U]=useState(''),[msg,M]=useState(''),[busy,B]=useState(false)
 useEffect(()=>{apiFetch('/api/gmail',{cache:'no-store'}).then(r=>r.json()).then(v=>connected(!!v.connected)).catch(()=>M('ตรวจสอบ Gmail ไม่สำเร็จ'))},[])
 async function run(action){
 B(true);M('');if(action==='connect')U('')
 try{
 const r=await apiFetch('/api/gmail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='connect'?{action,url}:{action})})
 if(!r.ok)throw Error()
 const v=await r.json()
 if(action==='script'){
 try{await navigator.clipboard.writeText(v.code);M('คัดลอกแล้ว วางในโปรเจกต์ส่วนตัวเท่านั้น')}catch{C(v.code);M('เลือกและคัดลอกโค้ดด้านล่าง เก็บไว้เป็นส่วนตัว')}
 }else{connected(true);C('');U('');M('ตรวจสอบการเชื่อมต่อแล้ว พร้อมส่งอีเมล')}
 }catch{M('ตรวจสอบไม่สำเร็จ โปรดตรวจ URL และการอนุญาตของ Google')}finally{B(false)}
 }
 return <details className="gmailSetup"><summary>{ready?'เชื่อมต่อ Gmail แล้ว · ตั้งค่า':'ตั้งค่า Gmail เพื่อส่งทันที'}</summary>
 <ol><li>ใช้บัญชี Gmail ของผู้ส่ง เปิด <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">Google Apps Script</a> และสร้างโปรเจกต์ส่วนตัว</li>
 <li>คัดลอกสคริปต์แล้ววางแทนโค้ดเดิมทั้งหมด กดบันทึก สคริปต์จะตรวจสิทธิ์กับ Teamflow ทุกครั้งโดยไม่เก็บคีย์ในโค้ด
 <button disabled={busy} onClick={()=>run('script')}>คัดลอกสคริปต์</button>{code&&<textarea aria-label="สคริปต์ส่วนตัว" readOnly onFocus={e=>e.target.select()} value={code}/>}</li>
 <li>เลือก Deploy → New deployment → Web app ตั้ง Execute as เป็น Me และ Who has access เป็น Anyone กด Deploy และอนุญาตการส่งอีเมล อนุญาตให้สคริปต์ติดต่อ Teamflow เพื่อตรวจสิทธิ์ก่อนส่ง</li>
 <li>วาง Web app URL ที่ลงท้ายด้วย /exec แล้วกดตรวจสอบ</li></ol>
 <input aria-label="Web app URL" placeholder="https://script.google.com/macros/s/…/exec" type="password" autoComplete="off" value={url} onChange={e=>U(e.target.value)}/><button disabled={!url||busy} onClick={()=>run('connect')}>ตรวจสอบและเชื่อมต่อ</button><div role="status">{msg}</div></details>
}
