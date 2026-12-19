"use client"
import {useEffect,useState} from 'react'

export default function EmailStep({address,seconds=60,busy,children}){
 const [wait,setWait]=useState(seconds)
 useEffect(()=>{
 const until=Date.now()+seconds*1000
 setWait(seconds)
 const timer=setInterval(()=>{
 const left=Math.max(0,Math.ceil((until-Date.now())/1000))
 setWait(left)
 if(!left)clearInterval(timer)
 },1000)
 return ()=>clearInterval(timer)
 },[seconds])
 return <div className="email-step">
 <p>ตรวจกล่องจดหมายและจดหมายขยะของ <b>{address}</b> ใช้รหัสล่าสุดภายใน 10 นาที</p>
 <label>รหัสยืนยันทางอีเมล 8 หลัก<input type="password" name="emailCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} placeholder="••••••••" required autoFocus/></label>
 {children}
 <button type="submit" name="intent" value="resend" formNoValidate disabled={busy||wait>0}>{wait?'ส่งรหัสใหม่ได้ใน '+wait+' วินาที':'ส่งรหัสใหม่'}</button>
 </div>
}
