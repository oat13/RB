"use client"
import {useEffect,useState} from 'react'
import {Layers,ArrowRight,ShieldCheck,Eye,EyeOff} from 'lucide-react'
import {remember,apiFetch} from './session'
export default function Entrance({error,retry}){
 const [mode,change]=useState('login'),[busy,B]=useState(false),[message,M]=useState(''),[visible,V]=useState(false)
 const [legacy,L]=useState(''),[invite,I]=useState('')
 const join=mode==='signup',setup=mode==='setup'
 useEffect(()=>{
 const id=new URLSearchParams(location.hash.slice(1)).get('invite')
 if(id){I(id);change('signup')}
 let active=true
 apiFetch('/api/register').then(r=>r.json()).then(v=>{
 if(!active)return
 if(v.setupEmail){L(v.setupEmail);if(!id)change('setup')}
 else if(location.search==='?setup=1'&&!id)M('ไม่พบบัญชีเดิมที่ต้องตั้งรหัสผ่าน กรุณาเข้าสู่ระบบหรือสมัครใหม่')
 }).catch(()=>{})
 return ()=>{active=false}
 },[])
 async function submit(e){
 e.preventDefault()
 if(busy)return
 const values=Object.fromEntries(new FormData(e.currentTarget))
 if(mode!=='login'&&values.password!==values.confirm)return M('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
 delete values.confirm
 B(true);M('')
 try{
 const res=await apiFetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'auth'},body:JSON.stringify({...values,action:mode,invite})})
 const result=await res.json()
 if(!res.ok||!result.token){M(result.error||'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง');return}
 try{remember(result.token)}catch{return M('โปรดอนุญาตให้เบราว์เซอร์จัดเก็บข้อมูลของเว็บไซต์นี้')}
 location.replace('/')
 }catch{M('เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง')}finally{B(false)}
 }
 function switchMode(mode){change(mode);M('');V(false)}
 return <main className="entrance"><article className="joincard">
 <strong><i><Layers/></i>Teamflow</strong>
 {!error?<p role="status">กำลังตรวจสอบบัญชี…</p>:error!=='signin'?<><p>{error}</p><button onClick={retry}>ลองอีกครั้ง</button></>:<>
 <div className="joinmodes">{[['login','เข้าสู่ระบบ'],['signup','สร้างบัญชีใหม่']].map(([key,label])=><button disabled={busy} key={key} aria-pressed={mode===key} onClick={()=>switchMode(key)}>{label}</button>)}</div>
 <form key={mode} onSubmit={submit}>
 <h1>{setup?'ตั้งรหัสผ่านครั้งแรก':join?'สมัครสมาชิก':'เข้าสู่ระบบ'}</h1>
 {setup&&<p>ตั้งรหัสผ่านสำหรับบัญชีเดิมเพื่อใช้อีเมลเข้าสู่ระบบครั้งถัดไป งานและสิทธิ์เดิมจะยังอยู่ครบ</p>}
 {join&&invite&&<p>ใช้อีเมลที่ได้รับคำเชิญเพื่อรับสิทธิ์ที่หัวหน้ากำหนด</p>}
 {join&&<div className="joinnames"><label>ชื่อ<input name="firstName" autoComplete="given-name" required maxLength={80}/></label><label>นามสกุล<input name="lastName" autoComplete="family-name" required maxLength={80}/></label></div>}
 <label>อีเมล<input name="email" type="email" autoComplete="username" required maxLength={254} readOnly={setup} defaultValue={setup?legacy:''} placeholder="name@example.com"/></label>
 <label>รหัสผ่าน<span className="passfield"><input name="password" type={visible?'text':'password'} required minLength={mode==='login'?1:12} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='login'?'กรอกรหัสผ่าน':'อย่างน้อย 12 ตัวอักษร'}/><button type="button" aria-label={visible?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน'} aria-pressed={visible} onClick={()=>V(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></span></label>
 {mode!=='login'&&<label>ยืนยันรหัสผ่าน<input name="confirm" type={visible?'text':'password'} autoComplete="new-password" required minLength={12} maxLength={128}/></label>}
 {message&&<p role="alert" className="redtext">{message}</p>}
 <button type="submit" className="primary" disabled={busy}>{busy?'กำลังตรวจสอบ…':join?'สร้างบัญชีและเข้าใช้งาน':setup?'บันทึกรหัสผ่านและเข้าใช้งาน':'เข้าสู่ระบบ'}<ArrowRight/></button>
 </form>
 {!setup&&(legacy?<button className="legacysetup" onClick={()=>switchMode('setup')}>ตั้งรหัสผ่านให้บัญชีเดิม</button>:<details className="legacysetup"><summary>มีบัญชีเดิมแต่ยังไม่มีรหัสผ่าน</summary><p>ยืนยันด้วยบัญชีเดิมครั้งเดียวก่อนตั้งรหัสผ่าน เพื่อรักษางานและสิทธิ์ของคุณ</p><a target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fsetup%3D1">ยืนยันบัญชีเดิมผ่าน ChatGPT</a></details>)}
 <small><ShieldCheck size={18}/>สมาชิกเห็นเฉพาะงานที่ได้รับมอบหมายและค่าแรงของตนเอง</small>
 </>}
 </article></main>
}
