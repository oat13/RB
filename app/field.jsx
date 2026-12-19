"use client"
import {Photo} from './media'
import {apiFetch} from './session'
import {TimeEditor} from "./worktime"

import {useState,useEffect} from 'react'
import {Camera,ImagePlus,Plus,X,Printer,ClipboardCheck,ReceiptText} from 'lucide-react'
export const kinds=['ออกแบบ','พัฒนา','การตลาด','วิเคราะห์','นำเสนอ','ทั่วไป','ตรวจเช็กเครื่องจักร / ระบบ','ซ่อมบำรุง']
const outcomes=['รอตรวจ','กำลังตรวจ','ปกติ','พบปัญหา','รอซ่อม','กำลังซ่อม','ซ่อมแล้ว','รออะไหล่','ผ่านการทดสอบ','ไม่ผ่านการทดสอบ']
const phases=['ขณะตรวจ','ก่อนซ่อม','ระหว่างซ่อม','หลังซ่อม','ใบเสร็จ','อื่น ๆ']
const money=n=>(n/100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})
const cents=a=>Math.round(Number(a.amount||0)*100)
const total=rows=>money(rows.reduce((n,a)=>n+cents(a),0))
const src=p=>p.preview||'/api/photo?id='+p.key
const uid=()=>crypto.randomUUID()
export function step(kind,name=''){return {id:uid(),name,result:kind===7?'รอซ่อม':'รอตรวจ',note:'',photos:[]}}
export async function shrink(file){
 const image=await createImageBitmap(file,{imageOrientation:'from-image'})
 const c=document.createElement('canvas'),ratio=Math.min(1,1920/Math.max(image.width,image.height))
 c.width=Math.max(1,Math.round(image.width*ratio));c.height=Math.max(1,Math.round(image.height*ratio))
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);image.close()
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.88))
 if(!blob||blob.size>5000000)throw Error()
 return blob
}
export async function upload(t){
 const steps=[]
 for(const s of t.steps||[]){
 const photos=[]
 for(const p of s.photos){
 if(!p.key){const r=await apiFetch('/api/photo',{method:'POST',body:p.blob,headers:{'Content-Type':'image/jpeg','x-task-id':String(t.id)}});if(!r.ok)throw Error();p.key=(await r.json()).key}
 photos.push({key:p.key,phase:p.phase,caption:p.caption})
 }
 steps.push({...s,photos})
 }
 return {...t,steps}
}
function Choices({values,value,onChange}){return <select value={value} onChange={e=>onChange(e.target.value)}>{values.map(v=><option key={v}>{v}</option>)}</select>}
export function Field({card,preferred,people,lead,original,item,change,lock,error,busy}){
 const {steps=[],costs=[],kind}=item
 const update=(i,patch)=>change({...item,steps:steps.map((s,n)=>i===n?{...s,...patch}:s)})
 const [urls]=useState(()=>new Set())
 useEffect(()=>()=>urls.forEach(u=>URL.revokeObjectURL(u)),[])
 async function attach(e,i){
 const files=Array.from(e.target.files);e.target.value=''
 if(!files.length)return
 lock(true);error('')
 try{
 let photos=[...steps[i].photos]
 for(const f of files){const blob=await shrink(f),preview=URL.createObjectURL(blob);urls.add(preview);photos.push({blob,preview,phase:kind===7?'ก่อนซ่อม':'ขณะตรวจ',caption:''})}
 update(i,{photos})
 }catch{error('เปิดรูปไม่ได้ กรุณาเลือกรูป JPEG หรือ PNG แล้วลองอีกครั้ง')}finally{lock(false)}
 }
 function cost(i,k,v){change({...item,costs:costs.map((c,n)=>i===n?{...c,[k]:v}:c)})}
 return <><div className="details"><label>พื้นที่ / จุดปฏิบัติงาน<input readOnly={!lead} name="site" defaultValue={item.site} placeholder="เช่น อาคาร A ชั้น 1" maxLength={160}/></label><label>เครื่องจักร / รหัสระบบ<input readOnly={!lead} name="machine" defaultValue={item.machine} placeholder="เช่น PUMP-01" maxLength={160}/></label></div>
 <label>วันที่ปฏิบัติงาน<input type="date" name="worked" defaultValue={item.worked}/></label>
 <TimeEditor preferred={preferred} item={item} change={change} lead={lead} people={people} original={original}/><h4 className="group"><ClipboardCheck/>รายการปฏิบัติงาน ({steps.length})</h4>
 {steps.map((s,i)=><div className="job" key={s.id}>
 <div className="line"><b>รายการที่ {i+1}</b>{(lead)&&<button type="button" aria-label="ลบรายการ" onClick={()=>{if(!s.photos.length||confirm('ลบรายการพร้อมรูปทั้งหมดเมื่อบันทึกหรือไม่?'))change({...item,steps:steps.filter(x=>x!==s)})}}><X/></button>}</div>
 <input readOnly={!lead} aria-label="รายการปฏิบัติงาน" required pattern=".*\S.*" maxLength={200} placeholder="ระบุงาน เช่น ตรวจการรั่วซึม" value={s.name} onChange={e=>update(i,{name:e.target.value})}/>
 <label>สถานะรายการ<Choices values={outcomes} value={s.result} onChange={result=>update(i,{result})}/></label>
 <input aria-label="ผลตรวจ" placeholder="ผลตรวจ / ค่าที่วัดได้ / วิธีแก้ไข" maxLength={1000} value={s.note} onChange={e=>update(i,{note:e.target.value})}/>
 {s.photos.map((p,j)=>{const edit=patch=>update(i,{photos:s.photos.map((x,k)=>j===k?{...x,...patch}:x)});return <div className="photoedit" key={p.preview||p.key}><Photo url={src(p)} alt={'ภาพที่ '+(j+1)}/><div><Choices values={phases} value={p.phase} onChange={phase=>edit({phase})}/><input aria-label="คำบรรยายภาพ" placeholder="คำบรรยายภาพ" value={p.caption} maxLength={180} onChange={e=>edit({caption:e.target.value})}/></div>{(lead||p.preview)&&<button type="button" aria-label="ลบรูป" onClick={()=>update(i,{photos:s.photos.filter(x=>x!==p)})}><X/></button>}</div>})}
 <small>ภาพประกอบ Work Order · หัวข้อที่ {i+1} · {s.photos.length} รูป</small>
 {import.meta.env.VITE_FILES_ENABLED?<div className="attach"><label><Camera/>ถ่ายรูป<input type="file" accept="image/*" capture="environment" onChange={e=>attach(e,i)}/></label><label><ImagePlus/>เลือกรูป<input type="file" accept="image/*" multiple onChange={e=>attach(e,i)}/></label></div>:<small>ยังไม่เปิดรับรูปภาพ บันทึกผลการทำงานได้โดยไม่ต้องแนบรูป</small>}
 </div>)}
 {lead&&<button type="button" className="more" onClick={()=>change({...item,steps:[...steps,step(kind)]})}><Plus/>เพิ่มรายการปฏิบัติงาน</button>}
 {!card&&<><h4 className="group"><ReceiptText/>ค่าใช้จ่ายอื่น (ไม่รวมค่าแรง)</h4>
 {costs.map((c,i)=><div className="cost" key={c.id}><input required pattern=".*\S.*" maxLength={160} placeholder="รายการค่าใช้จ่าย" value={c.name} onChange={e=>cost(i,'name',e.target.value)}/><input type="number" required min=".01" max="99999999" step=".01" placeholder="จำนวนเงิน" value={c.amount} onChange={e=>cost(i,'amount',e.target.value)}/>{(lead||!original?.costs?.some(o=>o.id===c.id))&&<button type="button" aria-label="ลบค่าใช้จ่าย" onClick={()=>change({...item,costs:costs.filter(x=>x!==c)})}><X/></button>}</div>)}
 <button type="button" className="more" onClick={()=>change({...item,costs:[...costs,{id:uid(),name:'',amount:''}]})}><Plus/>เพิ่มค่าใช้จ่าย</button>
 {costs.length>0&&<b className="sum">รวมค่าใช้จ่ายอื่น {total(costs)} บาท</b>}</>}</>
}
export function Evidence({t,fmt,children}){
 return <>{t.steps?.map((s,i)=><div className="evidence" key={s.id}><div className="stephead"><b>{i+1}. {s.name}</b><span>{s.result}</span></div>{s.note&&<p>{s.note}</p>}<div className="pics">{s.photos.map((p,j)=><figure key={p.key}><Photo url={src(p)} alt={'ภาพที่ '+(j+1)}/><figcaption>{i+1}.{j+1} · {p.phase} {p.caption}</figcaption></figure>)}</div>{!s.photos.length&&<small>ไม่มีรูปแนบ</small>}</div>)}
 {children}
 <div className="sign"><span>ผู้ปฏิบัติงาน</span><span>ผู้ตรวจรับ</span><span>ผู้ว่าจ้าง</span></div></>
}
export function Print(){
 const [waiting,W]=useState(false)
 async function print(){W(true);try{await Promise.all(Array.from(document.querySelectorAll('.pics img')).map(img=>img.decode()));await document.fonts.ready;window.print()}catch{alert('โหลดรูปไม่ครบ กรุณาตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง')}finally{W(false)}}
 return <button className="primary" disabled={waiting} onClick={print}><Printer/>{waiting?'กำลังโหลดรูป':'พิมพ์รายงานค่าบริการ'}</button>
}
