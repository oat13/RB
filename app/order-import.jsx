"use client"
import {useState,useRef} from 'react'
import {FileSpreadsheet,Download} from 'lucide-react'

export default function OrderImport({people,tasks,busy,fill,commit,error}){
 const [rows,setRows]=useState([]),[notice,show]=useState(''),[loading,setLoading]=useState(false)
 const picker=useRef(null)
 async function run(file){
 if(loading||busy)return
 setLoading(true);show('')
 try{
 const {template,parseOrders}=await import('./order-excel.mjs')
 if(!file){
 const url=URL.createObjectURL(new Blob([await template(people)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 const a=document.createElement('a')
 a.href=url;a.download='Teamflow-Work-Order.xlsx';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 return
 }
 setRows([])
 if(!/\.xlsx$/i.test(file.name)||file.size>5000000)throw Error('เลือกไฟล์ .xlsx ขนาดไม่เกิน 5 MB')
 setRows(await parseOrders(await file.arrayBuffer(),people,tasks))
 }catch(e){show(e.message||'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง')}finally{setLoading(false)}
 }
 return <div className="order-import">
 <b>นำเข้าใบงานจาก Excel</b>
 <div className="excel-actions">
 <button disabled={loading||busy} type="button" onClick={()=>run()}><Download size={17}/>ดาวน์โหลด Template</button>
 <button disabled={loading||busy} type="button" onClick={()=>picker.current.click()}><FileSpreadsheet size={17}/>อัปโหลด Excel</button>
 <input type="file" ref={picker} hidden accept=".xlsx" onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)run(file)}}/>
 </div>
 <small>กรอกตั้งแต่แถว 6 ในชีตใบงานและรายการงาน ใช้เลขที่ใบงานเดียวกัน · สูงสุด 100 ใบงาน 500 รายการ</small>
 {loading&&<p role="status">กำลังประมวลผล Excel…</p>}
 {notice&&<p role="alert" className="redtext">{notice}</p>}
 {!!rows.length&&<>
 <h4>ตรวจสอบก่อนบันทึก · {rows.length} ใบงาน</h4>
 <div className="excel-rows">{rows.map(t=><details key={t.workOrder.number}>
 <summary>{t.workOrder.number} · {t.name} · {t.steps.length} รายการ</summary>
 <p>{t.workOrder.customer} · {t.site} · {t.machine}</p>
 <p>กำหนดส่ง {t.due} · {t.owners.map(id=>people.find(p=>p.id===id)?.name).join(', ')}</p>
 <ol>{t.steps.map(s=><li key={s.id}>{s.name}</li>)}</ol>
 </details>)}</div>
 <small>{rows.length===1?'เปิดในฟอร์มเพื่อตรวจแก้ เลือกกลุ่ม LINE และแนบรูปก่อนบันทึก':'การบันทึกหลายใบจะสร้างงานใหม่ทั้งหมดโดยไม่ส่ง LINE เลือกกลุ่มภายหลังได้ในแต่ละงาน'}</small>
 <div className="excel-actions">
 <button type="button" className="primary" disabled={busy} onClick={()=>{
 if(rows.length===1){
 if(!confirm('นำข้อมูล Excel มาแทนข้อมูลที่ยังไม่ได้บันทึกในฟอร์มนี้หรือไม่?'))return
 const {lineGroup,...task}=rows[0]
 fill(task);setRows([])
 }else if(confirm('สร้าง '+rows.length+' ใบงานจาก Excel โดยไม่ส่ง LINE หรือไม่? ข้อมูลที่กรอกเองในฟอร์มจะไม่ถูกบันทึก'))commit(rows)
 }}>{rows.length===1?'นำข้อมูลเข้าฟอร์ม':'บันทึกทั้งหมด '+rows.length+' ใบงาน'}</button>
 <button type="button" disabled={busy} onClick={()=>setRows([])}>ยกเลิกนำเข้า</button>
 </div>
 {error&&<p role="alert" className="redtext">{error}</p>}
 </>}
 </div>
}
