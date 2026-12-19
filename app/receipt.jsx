"use client"
import {Slip} from './media'
import {apiFetch} from './session'
import {useState,useEffect} from 'react'
import {CheckCircle2,ReceiptText,Clock3,ExternalLink} from 'lucide-react'
import {cash} from './labor.mjs'
import {receiptText,thaiTime} from './receipt-status.mjs'

export function ConfirmationStatus({payment}){
 if(!payment||payment.voidAt)return null
 const Icon=payment.confirmedAt?CheckCircle2:Clock3
 return <span className={'receiptstate '+(payment.confirmedAt?'settled':'owing')}><Icon size={16}/>{receiptText(payment)}</span>
}

export function ReceiptSummary({payments}){
 const active=payments.filter(p=>!p.voidAt)
 if(!active.length)return null
 const confirmed=active.filter(p=>p.confirmedAt)
 const latest=Math.max(0,...confirmed.map(p=>p.confirmedAt))
 const pending=active.length-confirmed.length
 return <div className="receiptsum"><b>{pending?'ยังไม่ยืนยัน '+pending+' รายการ':'ยืนยันรับเงินครบแล้ว'}</b>
 <small>ยืนยันแล้ว {confirmed.length} จาก {active.length} รายการ{latest?' · ล่าสุด '+thaiTime(latest):''}</small></div>
}

export function Review({payment:p,onSaved,proofs}){
 const [preview,setPreview]=useState(null),[busy,B]=useState(false),[error,E]=useState(''),[checked,C]=useState(false)
 const id=p.slipId,url='/api/payments?id='+encodeURIComponent(id)
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.src)},[preview])
 async function review(){
 B(true);E('');C(false)
 try{
 const res=await apiFetch(url,{cache:'no-store',headers:{'x-teamflow':'review-slip'}})
 if(!res.ok)throw Error()
 const proof=res.headers.get('x-review-proof'),blob=await res.blob()
 if(!proof||!blob.size)throw Error()
 const src=URL.createObjectURL(blob)
 const pdf=blob.type==='application/pdf'
 if(!pdf){
 const img=new Image();img.src=src
 try{await img.decode()}catch{URL.revokeObjectURL(src);throw Error()}
 }
 proofs.current.set(id,proof)
 setPreview({src,pdf})
 }catch{E('เปิดสลิปไม่ได้ กรุณาอัปเดตยอดแล้วลองอีกครั้ง')}finally{B(false)}
 }
 async function confirmReceipt(){
 if(!checked||busy||!proofs.current.has(id))return
 B(true);E('')
 try{
 const r=await apiFetch('/api/payments/confirm',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'confirm-receipt'},body:JSON.stringify({id,amount:p.amount,accepted:true,proof:proofs.current.get(id)})})
 if(!r.ok)throw Error()
 const result=await r.json()
 proofs.current.delete(id)
 onSaved(result.confirmedAt)
 }catch{E('ยังยืนยันผลไม่ได้ กรุณาอัปเดตยอดและตรวจสอบรายการอีกครั้ง')}finally{B(false)}
 }
 return <div className="reviewpay">
 <ConfirmationStatus payment={p}/>
 {!id?<small>หัวหน้ายังไม่ได้แนบสลิป</small>:p.confirmedAt?<Slip url={url}><ReceiptText size={17}/>ดูสลิปโอนเงิน</Slip>:<>
 <button className="reviewbtn" disabled={busy} onClick={review}><ReceiptText size={17}/>{preview?'โหลดสลิปใหม่':'ตรวจสอบสลิป'}</button>
 {preview&&<div className="slipview">
 {preview.pdf?<iframe title="สลิปโอนเงิน PDF" src={preview.src}/>:<img src={preview.src} alt="สลิปโอนเงิน"/>}
 <a href={preview.src} target="_blank" rel="noreferrer"><ExternalLink size={16}/>เปิดสลิปเต็มหน้า</a></div>}
 {proofs.current.has(id)&&<div className="acceptpay">
 <label><input type="checkbox" disabled={busy} checked={checked} onChange={e=>C(e.target.checked)}/><span>ฉันตรวจสลิปและได้รับเงินเข้าบัญชีครบ <b>{cash(p.amount)} บาท</b> แล้ว</span></label>
 <small>ยืนยันยอดโอนทั้งรายการ เมื่อยืนยันแล้วจะแก้ไขเองไม่ได้</small>
 <button disabled={!checked||busy} className="primary" onClick={confirmReceipt}><CheckCircle2/>{busy?'กำลังตรวจสอบ…':'ยืนยันว่าได้รับเงินแล้ว'}</button>
 </div>}
 </>}
 {error&&<p className="redtext" role="alert">{error}</p>}
 </div>
}
