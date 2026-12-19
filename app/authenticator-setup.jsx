"use client"
import {useEffect,useRef,useState} from 'react'
import {authenticatorPixels} from './authenticator-qr.mjs'
import PrivateCopy from './private-copy'

export default function AuthenticatorSetup({challenge}){
 const canvas=useRef(null)
 const [hidden,hide]=useState(false)
 const [failed,fail]=useState(false)
 useEffect(()=>{
 const conceal=()=>{if(document.hidden)hide(true)}
 document.addEventListener('visibilitychange',conceal)
 return ()=>document.removeEventListener('visibilitychange',conceal)
 },[])
 useEffect(()=>{
 if(hidden||failed)return
 const target=canvas.current
 try{
 const {size,pixels}=authenticatorPixels(challenge.address,challenge.secret)
 target.width=target.height=size
 target.getContext('2d').putImageData(new ImageData(pixels,size,size),0,0)
 pixels.fill(0)
 }catch{fail(true)}
 return ()=>{target.width=target.height=0}
 },[challenge.secret,challenge.address,hidden,failed])
 return <section className="totp-setup">
 <p>เปิดแอป Authenticator แตะ <b>+</b> แล้วเลือก <b>สแกน QR Code</b> เพื่อเพิ่มบัญชี Teamflow</p>
 {!failed&&<div className="totp-scan">
 {!hidden&&<canvas ref={canvas} role="img" aria-label="QR Code สำหรับตั้งค่า Authenticator ของคุณ"/>}
 <button type="button" onClick={()=>hide(!hidden)}>{hidden?'แสดง QR Code':'ซ่อน QR Code'}</button>
 </div>}
 <small>ใช้ตั้งค่าภายใน 10 นาที ห้ามส่งต่อหรือแชร์ภาพหน้าจอ</small>
 <details open={failed||undefined}><summary>ใช้มือถือเครื่องเดียวหรือสแกนไม่ได้</summary>
 <p>เลือกป้อนคีย์ในแอป เลือกแบบอิงเวลา แล้ววางคีย์ที่คัดลอก</p>
 <PrivateCopy value={challenge.secret} label="คัดลอกคีย์ตั้งค่า"/>
 </details>
 <div className="totp-recovery">เก็บรหัสกู้คืนไว้ในที่ปลอดภัยก่อนยืนยัน เผื่อเข้าถึงแอปไม่ได้
 <PrivateCopy value={challenge.recovery} label="คัดลอกรหัสกู้คืนใช้ครั้งเดียว"/></div>
 </section>
}
