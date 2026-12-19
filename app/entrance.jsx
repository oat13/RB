"use client"
import {useEffect,useState,useRef} from 'react'
import {Layers,ArrowRight,ShieldCheck} from 'lucide-react'
import PrivateCopy from './private-copy'
import {remember,apiFetch} from './session'
export default function Entrance({error,retry}){
 const [mode,change]=useState('login'),[busy,B]=useState(false),[message,M]=useState('')
 const [legacy,L]=useState(''),[invite,I]=useState('')
 const [challenge,C]=useState(null)
 const initial=useRef(null)
 const join=mode==='signup',setup=mode==='setup'
 useEffect(()=>{
 const id=initial.current??=new URLSearchParams(location.hash.slice(1)).get('invite')
 if(id)history.replaceState(null,'',location.pathname+location.search)
 if(id?.startsWith('verify-')){M('กรุณากรอกรหัสจากอีเมลในหน้าเดิม');return}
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
 const res=await apiFetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'auth'},body:JSON.stringify({...values,action:mode,invite,ticket:challenge?.ticket})})
 const result=await res.json()
 if(result.login){switchMode('login');I('');history.replaceState(null,'',location.pathname);M('บันทึกแล้ว กรุณาเข้าสู่ระบบเพื่อยืนยันตัวตน');return}
 if(result.challenge){C(prev=>result.ticket?result:{...prev,...result});M(result.error||'');return}
 if(!res.ok||!result.token){M(result.error||'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง');return}
 try{remember(result.token)}catch{return M('โปรดอนุญาตให้เบราว์เซอร์จัดเก็บข้อมูลของเว็บไซต์นี้')}
 location.replace('/')
 }catch{M('เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง')}finally{B(false)}
 }
 function switchMode(mode){C(null);change(mode);M('')}
 return <main className="entrance"><article className="joincard">
 <strong><i><Layers/></i>Teamflow</strong>
 {!error?<p role="status">กำลังตรวจสอบบัญชี…</p>:error!=='signin'?<><p>{error}</p><button onClick={retry}>ลองอีกครั้ง</button></>:<>
 <div className="joinmodes">{[['login','เข้าสู่ระบบ'],['signup','สร้างบัญชีใหม่']].map(([key,label])=><button disabled={busy} key={key} aria-pressed={mode===key} onClick={()=>switchMode(key)}>{label}</button>)}</div>
 <form key={mode} onSubmit={submit}>
 <h1>{setup?'ตั้งรหัสผ่านครั้งแรก':join?'สมัครสมาชิก':'เข้าสู่ระบบ'}</h1>
 {setup&&<p>ตั้งรหัสผ่านสำหรับบัญชีเดิมเพื่อใช้อีเมลเข้าสู่ระบบครั้งถัดไป งานและสิทธิ์เดิมจะยังอยู่ครบ</p>}
 {join&&invite?.startsWith("bootstrap-")?<p>ตั้งค่าบัญชีเจ้าของครั้งแรก · ใช้อีเมลเจ้าของที่กำหนดไว้ เมื่อบันทึกแล้วให้เข้าสู่ระบบเพื่อตั้งค่า Authenticator</p>:join&&invite&&<p>ใช้อีเมลที่ได้รับคำเชิญเพื่อรับสิทธิ์ที่หัวหน้ากำหนด</p>}
 {join&&<div className="joinnames"><label>ชื่อ<input name="firstName" autoComplete="given-name" required maxLength={80}/></label><label>นามสกุล<input name="lastName" autoComplete="family-name" required maxLength={80}/></label></div>}
 <label>อีเมล<input name="email" type="email" autoComplete="username" required maxLength={254} readOnly={setup} defaultValue={setup?legacy:''} placeholder="name@example.com"/></label>
 <label>รหัสผ่าน<span className="passfield"><input name="password" type="password" required minLength={mode==='login'?1:12} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='login'?'กรอกรหัสผ่าน':'อย่างน้อย 12 ตัวอักษร'}/></span></label>
 {mode!=='login'&&<label>ยืนยันรหัสผ่าน<input name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>}
 {challenge?.challenge==='email'&&<label>กรอกรหัส 8 หลักจากอีเมลภายใน 10 นาที<input type="password" name="emailCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" required/></label>}
 {challenge?.challenge==='totp'&&<>{challenge.secret&&<section style={{overflowWrap:'anywhere'}}><p>เพิ่มบัญชี Teamflow ในแอป Authenticator เลือกป้อนคีย์แบบอิงเวลา แล้วเก็บรหัสกู้คืนไว้ในที่ปลอดภัย</p><PrivateCopy value={challenge.secret} label="คัดลอกคีย์ไปยัง Authenticator"/><PrivateCopy value={challenge.recovery} label="คัดลอกรหัสกู้คืนใช้ครั้งเดียว"/></section>}<label>รหัส Authenticator 6 หลัก{!challenge.secret?' หรือรหัสกู้คืน':''}<input type="password" name="otp" required autoComplete="one-time-code" maxLength={32}/></label></>}
 {challenge&&<button type="button" onClick={()=>switchMode(mode)}>เริ่มใหม่</button>}
 {message&&<p role="alert" className="redtext">{message}</p>}
 <button type="submit" className="primary" disabled={busy}>{busy?'กำลังตรวจสอบ…':join?'สร้างบัญชีและเข้าใช้งาน':setup?'บันทึกรหัสผ่านและเข้าใช้งาน':'เข้าสู่ระบบ'}<ArrowRight/></button>
 </form>
 {!setup&&(legacy?<button className="legacysetup" onClick={()=>switchMode('setup')}>ตั้งรหัสผ่านให้บัญชีเดิม</button>:<details className="legacysetup"><summary>มีบัญชีเดิมแต่ยังไม่มีรหัสผ่าน</summary><p>ยืนยันด้วยบัญชีเดิมครั้งเดียวก่อนตั้งรหัสผ่าน เพื่อรักษางานและสิทธิ์ของคุณ</p><a target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fsetup%3D1">ยืนยันบัญชีเดิมผ่าน ChatGPT</a></details>)}
 <small><ShieldCheck size={18}/>สมาชิกเห็นเฉพาะงานที่ได้รับมอบหมายและค่าแรงของตนเอง</small>
 </>}
 </article></main>
}
