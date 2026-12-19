import {useEffect,useState} from 'react'
import {Photo} from './media'
import {shrink} from './field'

export function OrderPhotos({steps,extras,change,wait,warn}){
 const [urls]=useState(()=>new Set())
 useEffect(()=>()=>urls.forEach(url=>URL.revokeObjectURL(url)),[urls])
 async function attach(e){
 const files=Array.from(e.target.files)
 e.target.value=''
 if(!files.length)return
 wait(true);warn('')
 try{
 const added=[]
 for(const file of files){
 const blob=await shrink(file),preview=URL.createObjectURL(blob)
 urls.add(preview);added.push({blob,preview,caption:''})
 }
 change([...extras,...added])
 }catch{warn('เปิดรูปไม่ได้ กรุณาเลือกไฟล์รูปภาพใหม่')}finally{wait(false)}
 }
 const saved=(steps||[]).flatMap(step=>step.photos||[])
 return <details className="order-photos">
 <summary>รูปประกอบทั้งหมด ({saved.length+extras.length} รูป)</summary>
 <div className="order-topic">
 {!import.meta.env.VITE_FILES_ENABLED&&<small>รูปที่เพิ่มใช้สำหรับดาวน์โหลด PDF ครั้งนี้เท่านั้น</small>}
 <label>แนบรูปเพิ่มใน Work Order<input type="file" accept="image/*" multiple onChange={attach}/></label>
 <small>เลือกได้หลายรูปพร้อมกัน กดบันทึกข้อมูลรายงานเพื่อเก็บรูปไว้</small>
 <small>จากหน้างาน {saved.length} รูป · เพิ่มในรายงาน {extras.length} รูป</small>
 <div className="order-thumbs">{saved.map((p,j)=><div key={p.key}><Photo url={'/api/photo?id='+encodeURIComponent(p.key)} alt={'รูปที่ '+(j+1)}/><small>{[p.phase,p.caption].filter(Boolean).join(' · ')}</small></div>)}
 {extras.map((p,j)=><div key={p.preview||p.key}><Photo url={p.preview||'/api/photo?id='+encodeURIComponent(p.key)} alt="รูปเพิ่มเติม"/>
 <input aria-label="คำบรรยายรูปเพิ่มเติม" placeholder="คำบรรยายภาพ" maxLength={180} value={p.caption} onChange={e=>change(extras.map((v,k)=>j===k?{...v,caption:e.target.value}:v))}/>
 <button type="button" onClick={()=>{if(p.preview)URL.revokeObjectURL(p.preview);urls.delete(p.preview);change(extras.filter(v=>v!==p))}}>นำรูปออก</button></div>)}</div>
 </div>
 </details>
}
