"use client"
import {useEffect,useState,useRef} from 'react'
import {Layers,ClipboardCheck} from 'lucide-react'
import {enterCard} from '../session'
import {cardRequest} from '../line-share'
import App from '../page'
export default function Gate(){
 const [info,set]=useState(null),[error,E]=useState(''),[entered,enter]=useState(false),[busy,B]=useState(false)
 const initial=useRef(null)
 useEffect(()=>{
 const params=initial.current??=new URLSearchParams(location.hash.startsWith('#c=')?location.hash.slice(1):location.search)
 const code=params.get('c')
 if(code)history.replaceState(null,'',location.pathname)
 cardRequest({action:'list',code}).then(v=>set({...v,code,submit:params.get('submit')==='1'})).catch(e=>E(e.message))
 },[])
 async function submit(e){
 e.preventDefault()
 if(busy)return
 B(true);E('')
 const f=new FormData(e.currentTarget)
 try{
 if(e.nativeEvent.submitter?.value==='request'){
 await cardRequest({action:'requestOtp',code:info.code,person:Number(f.get('person')),mobile:f.get('mobile')})
 E('ส่งรหัสไปยัง LINE ส่วนตัวแล้ว ตรวจแชตกับบอต Teamflow');return
 }
 const {token}=await cardRequest({action:'enter',code:info.code,person:Number(f.get('person')),mobile:f.get('mobile'),otp:f.get('otp')})
 initial.current=null;set(null);enterCard(token);enter(true)
 }catch(e){E(e.message)}finally{B(false)}
 }
 if(entered)return <App card/>
 return <main className="entrance"><article className="joincard">
 <strong><i><Layers/></i>Teamflow</strong>
 {info&&!info.people.length?<><h1>รอเพิ่มเบอร์มือถือ</h1><p>แจ้งหัวหน้าให้เพิ่มเบอร์มือถือของผู้รับงานใน Teamflow ระบบจะส่งการ์ดใหม่ให้เปิดใบงานได้หลังบันทึกเบอร์</p></>:info?<form onSubmit={submit}>
 <h1>{info.submit?'ส่งงาน':'เปิดใบงาน'} TF-{String(info.id).padStart(3,'0')}</h1>
 <p>เลือกชื่อของคุณ แล้วกรอกเบอร์มือถือที่แจ้งไว้กับหัวหน้า</p>
 <label>ผู้รับงาน<select required name="person" defaultValue=""><option disabled value="">เลือกชื่อของคุณ</option>{info.people.map((p,i)=><option key={p.id} value={p.id}>{p.name}{info.people.filter(x=>x.name===p.name).length>1?' · คนที่ '+(i+1):''}</option>)}</select></label>
 <label>เบอร์มือถือ<input required type="tel" name="mobile" inputMode="tel" autoComplete="tel" placeholder="08X XXX XXXX" maxLength={20}/></label>
 <button type="submit" formNoValidate value="request" disabled={busy}>รับรหัสทาง LINE ส่วนตัว</button>
 <label>รหัสจาก LINE ส่วนตัวหรือหัวหน้า<input type="password" required name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" placeholder="รหัส 8 หลัก ใช้ได้ 10 นาที"/></label>
 <button type="submit" disabled={busy} className="primary"><ClipboardCheck/>{busy?'กำลังตรวจสอบ…':info.submit?'ตรวจสอบและส่งงาน':'เปิดใบงาน'}</button>
 <small>ไม่พบชื่อของคุณ? ให้หัวหน้าตรวจสอบผู้รับงานและเบอร์มือถือ แล้วส่งลิงก์ใหม่</small>
 </form>:!error&&<p>กำลังตรวจสอบลิงก์…</p>}
 {error&&<p role="alert" className="redtext">{error}</p>}
 </article></main>
}
