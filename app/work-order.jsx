"use client"
import {OrderPhotos} from './order-photos'
import {cardRequest} from './line-share'
import {useEffect,useState} from 'react'
import {FileDown,FileText} from 'lucide-react'
import {apiFetch} from './session'
import {restoreReport,reportChanges,totals,hours} from './work-order.mjs'

export default function WorkOrder({task,people,revision,saved,persist}){
 const [o,set]=useState(()=>restoreReport(task,people,saved))
 const [stored,showStored]=useState(false)
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const sum=totals(o)
 const workers=[...new Map(o.groups.map(g=>g.worker).map(p=>[p.id,p])).values()]
 const [pdf,preview]=useState(null),[groups,list]=useState([]),[target,select]=useState(''),[info,note]=useState(''),[sent,mark]=useState([])
 const [client,setClient]=useState(task.workOrder?.customer?.trim()||task.site?.trim()||'')
 const [progress,update]=useState('')
 const delivery=pdf?.deliveries.get(target)
 const customer=delivery?.customer||client.trim()
 const filename='Work Order '+o.number.replace(/[^a-zA-Z0-9ก-๙ _-]/g,'_')+'.pdf'
 const group=groups.find(g=>g.key===target)
 useEffect(()=>()=>{if(pdf)URL.revokeObjectURL(pdf.url)},[pdf])
 useEffect(()=>{
 if(!import.meta.env.VITE_FILES_ENABLED){note('ดาวน์โหลด PDF หรือแชร์ไฟล์จากเครื่องได้ การส่งผ่านบอตต้องเปิดพื้นที่จัดเก็บไฟล์ก่อน');return}
 let active=true
 cardRequest({action:'groups'}).then(v=>{
 if(!active)return
 if(!v.enabled||!v.groups?.length)return note('กรุณาเปิดใช้งาน LINE และจับคู่กลุ่มก่อนส่ง')
 list(v.groups)
 }).catch(()=>{if(active)note('โหลดกลุ่ม LINE ไม่สำเร็จ กรุณาเปิดรายงานใหม่')})
 return ()=>{active=false}
 },[])
 function edit(k,v){showStored(false);preview(null);mark([]);warn('');set(prev=>({...prev,[k]:v}))}
 function input(k,label,type='text',required=false){
 const attrs={value:o[k],required,onChange:e=>edit(k,e.target.value)}
 return <label>{label}{type==='area'?<textarea rows={3} {...attrs}/>:<input type={type} min={type==='number'?0:undefined} maxLength={100} {...attrs}/>}</label>
 }
 async function generate(e){
 e.preventDefault()
 if(busy)return
 if(e.nativeEvent.submitter?.value==='persist'){
 wait(true);warn('')
 try{
 const changes=await reportChanges(task,people,o,async blob=>{
 if(!import.meta.env.VITE_FILES_ENABLED)throw Error('storage')
 const r=await apiFetch('/api/photo',{method:'POST',headers:{'Content-Type':'image/jpeg','x-task-id':String(task.id)},body:blob})
 if(!r.ok)throw Error()
 return (await r.json()).key
 })
 if(!await persist(changes))throw Error()
 set(restoreReport(task,people,changes));showStored(true)
 }catch(e){warn(e.message==='storage'?'รูปที่เพิ่มใช้ได้เฉพาะ PDF ที่ดาวน์โหลด กรุณานำรูปใหม่ออกก่อนบันทึกข้อมูลรายงาน':'ยังไม่ได้บันทึกรายงาน กรุณาตรวจข้อมูลและลองอีกครั้ง')}finally{wait(false)}
 return
 }
 const save=e.nativeEvent.submitter?.value==='download'
 if(pdf){if(save)download(pdf.url);else document.getElementById('wo-preview')?.scrollIntoView();return}
 wait(true);warn('')
 try{
 const [{workOrderPDF},fonts]=await Promise.all([import('./work-order-pdf.mjs'),Promise.all(['Regular','Bold'].map(async w=>{
 const r=await fetch('/payfonts/Sarabun-'+w+'.ttf')
 if(!r.ok)throw Error()
 return r.arrayBuffer()
 }))])
 const file=await workOrderPDF(task,o,fonts,async p=>{
 if(p.blob instanceof Blob)return p.blob.arrayBuffer()
 const r=await apiFetch('/api/photo?id='+encodeURIComponent(p.key))
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/jpeg'))throw Error()
 return r.arrayBuffer()
 },location.origin)
 const url=URL.createObjectURL(file)
 const attachment=new File([file],filename,{type:'application/pdf'})
 let shareable=false
 try{shareable=!!navigator.share&&!!navigator.canShare?.({files:[attachment]})}catch{}
 preview({url,file,attachment,shareable,ids:new Map(),deliveries:new Map()})
 if(save)download(url)
 else requestAnimationFrame(()=>document.getElementById('wo-preview')?.scrollIntoView({block:'nearest'}))
 }catch{warn('สร้าง PDF ไม่สำเร็จ กรุณาตรวจว่ารูปหน้างานโหลดครบและลองใหม่')}finally{wait(false)}
 }
 function download(url){
 const a=document.createElement('a')
 a.href=url;a.download=filename
 document.body.appendChild(a);a.click();a.remove()
 }
 async function sharePDF(){
 if(!pdf||busy)return
 warn('')
 if(!pdf.shareable){download(pdf.url);return}
 wait(true)
 try{await navigator.share({files:[pdf.attachment]})}
 catch(e){if(e.name!=='AbortError')warn('แชร์ไฟล์ไม่ได้ กรุณาดาวน์โหลด PDF แล้วแนบในแชต LINE')}
 finally{wait(false)}
 }
 async function sendImages(){
 if(!pdf||busy||!group||!customer||!confirm('ส่ง Work Order เข้ากลุ่ม “'+group.label+'”\nชื่องาน  '+task.name+'\nลูกค้า  '+customer+'\nทุกคนที่มีลิงก์ดาวน์โหลด PDF ได้ 7 วันโดยไม่ต้องเข้าสู่ระบบ และส่งต่อภาพได้'))return
 const state=delivery||{done:0,customer,introId:Date.now()+'-'+crypto.randomUUID()}
 pdf.deliveries.set(target,state)
 wait(true);warn('');update('กำลังแปลง PDF เป็นรูปภาพ…')
 try{
 const {sendPages}=await import('./work-order-images.mjs')
 await sendPages(pdf.file,state,update,async(body,id,count)=>{
 if(!state.introduced){
 update('กำลังส่งชื่องาน ลูกค้า และลิงก์ PDF…')
 const intro=new URLSearchParams({task:task.id,revision,group:target,label:group.label,id:state.introId,mode:'intro'})
 const result=await apiFetch('/api/work-order?'+intro,{method:'POST',headers:{'x-teamflow':'work-order','Content-Type':'application/pdf','x-work-customer':encodeURIComponent(state.customer)},body:pdf.file})
 const data=await result.json().catch(()=>({}))
 if(!result.ok||!data.sent)throw new Error(data.error||'ยังยืนยันการส่งลิงก์ไม่ได้',{cause:'delivery'})
 state.introduced=true
 update('กำลังส่งรูปภาพ…')
 }
 const params=new URLSearchParams({task:task.id,revision,group:target,label:group.label,id,mode:'images'})
 const res=await apiFetch('/api/work-order?'+params,{method:'POST',headers:{'x-teamflow':'work-order'},body})
 const result=await res.json().catch(()=>({}))
 if(!res.ok||result.count!==count||!result.sent)throw new Error(result.error||'ยังยืนยันผลไม่ได้ กรุณาลองอีกครั้ง',{cause:'delivery'})
 })
 }catch(e){
 warn('กลุ่ม '+group.label+(state.introduced?' · ส่งลิงก์แล้ว':'')+' · ยืนยันแล้ว '+state.done+(state.total?' / '+state.total:'')+' หน้า · '+(e.cause==='delivery'?e.message:'เตรียมหรือส่งภาพไม่สำเร็จ กรุณาลองอีกครั้งจากตัวอย่างเดิม'))
 }finally{wait(false);update('')}
 }
 async function send(){
 if(!pdf||busy||!group||!confirm('ส่งลิงก์ Work Order '+o.number+' พร้อมรูปหน้างานเข้ากลุ่ม “'+group.label+'” ใช่ไหม?'))return
 wait(true);warn('')
 try{
 if(!pdf.ids.has(target))pdf.ids.set(target,Date.now()+'-'+crypto.randomUUID())
 const params=new URLSearchParams({task:task.id,revision,group:target,label:group.label,id:pdf.ids.get(target)})
 const res=await apiFetch('/api/work-order?'+params,{method:'POST',headers:{'x-teamflow':'work-order','Content-Type':'application/pdf'},body:pdf.file})
 const data=await res.json().catch(()=>({}))
 if(!res.ok||!data.sent)return warn(data.error||'ส่งไม่ได้ กรุณาลองอีกครั้ง')
 mark(old=>[...old,target])
 }catch{warn('ยังยืนยันผลไม่ได้ กรุณาลองอีกครั้งด้วยตัวอย่างเดิม')}finally{wait(false)}
 }
 return <form className="wo-form" onSubmit={generate}>
 <fieldset disabled={busy}>
 <div className="wo-title"><div><b><FileText size={18}/> ใบสั่งงาน / Work Order</b><small>A4 · ภาพประกอบรวม 8 รูปต่อหน้า · {hours(sum.total)} Man-hour</small></div>
 <button type="submit" className="primary" value="preview">ดูตัวอย่าง PDF</button><button type="submit" value="download"><FileDown size={18}/>{busy?'กำลังดำเนินการ…':'ดาวน์โหลด Work Order'}</button></div>
 <details><summary>ตั้งค่ารายงานและตรวจเวลา OT</summary>
 <p>กดบันทึกข้อมูลรายงานเพื่อใช้ค่าเดิมเมื่อเปิดครั้งถัดไป การตั้งค่านี้ไม่เปลี่ยนเวลาจริงหรือค่าแรง</p>
 <div className="wo-fields">
 {input('company','บริษัท','text',true)}{input('number','เลขที่ใบงาน','text',true)}{input('date','วันที่','date',true)}{input('type','ประเภทงาน')}
 {input('supervisor','ผู้ควบคุมงาน')}{input('plan','Plan Man (คน)','number',true)}{input('period','Period · ช่วงเวลาตามแผน')}
 </div>
 {workers.length>0&&<><h4>ประเภทผู้ปฏิบัติงาน</h4><div className="wo-fields">{workers.map(p=><label key={p.id}>{p.name}<select value={o.roles[p.id]} onChange={e=>edit('roles',{...o.roles,[p.id]:e.target.value})}>{['Tech','Ta','Weld','อื่น ๆ'].map(v=><option key={v}>{v}</option>)}</select></label>)}</div></>}
 <h4>บันทึกเวลาและกำลังคน</h4>
 {!o.groups.length&&<p>ยังไม่มีช่วงเวลาที่ลงเวลาเสร็จแล้ว</p>}
 <div className="wo-rows">{o.groups.map((g,i)=><label className="wo-shift" key={i}><span><b>{i+1}. {g.worker.name}</b><small>{g.start?<>{g.start.slice(0,10)} · {g.start.slice(11)}–{g.end.slice(11)||"…"} · พัก {g.pause} นาที</>:"ยังไม่ลงเวลา"}</small></span><strong>{hours(g.mins)} ชม.</strong><select disabled={!g.end} aria-label={'ช่วงเวลาที่ '+(i+1)} value={g.shift} onChange={e=>edit('groups',o.groups.map((row,j)=>j===i?{...row,shift:e.target.value}:row))}><option>ปกติ</option><option>OT</option></select></label>)}</div>
 <p>ปกติ {hours(sum.regular)} · OT {hours(sum.ot)} · รวม {hours(sum.total)} Man-hour</p>
 {input('cause','อาการ / สาเหตุที่พบ','area')}{input('action','รายละเอียดการแก้ไข / อะไหล่ที่ใช้','area')}{input('result','ผลการทดสอบ / ข้อเสนอแนะ','area')}
 </details>
 <OrderPhotos steps={task.steps} extras={o.extras||[]} change={v=>edit('extras',v)} wait={wait} warn={warn}/>
 <button type="submit" value="persist">บันทึกข้อมูลรายงาน</button>
 {stored&&<small role="status">บันทึกข้อมูลรายงานและรูปประกอบแล้ว</small>}
 {pdf&&<section id="wo-preview">
 <a href={pdf.url} target="_blank" rel="noopener noreferrer">เปิด PDF เต็มหน้า ↗</a>
 <iframe title="ตัวอย่าง Work Order" src={pdf.url}/>
 {info?<p>{info}</p>:<>
 <label>กลุ่ม LINE ที่รับรายงาน<select value={target} onChange={e=>{select(e.target.value);warn('')}}><option value="">เลือกกลุ่ม LINE</option>{groups.map(g=><option key={g.key} value={g.key}>{g.label}</option>)}</select></label>
 <p><b>ชื่องาน</b> {task.name}</p>
 <label>ชื่อลูกค้าในข้อความ LINE<input maxLength={160} value={delivery?.customer??client} onChange={e=>setClient(e.target.value)} readOnly={!!delivery} placeholder="กรอกชื่อลูกค้าก่อนส่ง"/></label>
 <small>{pdf.file.size>24000000?'ไฟล์เกิน 24 MB กรุณาลดจำนวนรูปหรือดาวน์โหลด PDF':'ส่งชื่องาน ลูกค้า และลิงก์ PDF ก่อนภาพหน้าแรก ทุกคนที่มีลิงก์ดาวน์โหลดได้ 7 วันโดยไม่ต้องล็อกอิน'}</small>
 <button type="button" className="primary" onClick={sendImages} disabled={!group||!customer||pdf.file.size>24000000||!!delivery?.total&&delivery.done===delivery.total}>{progress||(delivery?.total&&delivery.done===delivery.total?'ส่งแล้ว ✓ '+delivery.total+' หน้า · '+group.label:delivery?.id?'ลองส่งภาพที่เหลืออีกครั้ง':'ส่งรูปภาพทุกหน้าเข้า LINE')}</button>
 <small>รูปภาพจะแสดงในแชตทันที ทุกคนในกลุ่มดูและส่งต่อได้โดยไม่ต้องล็อกอิน</small>
 <details><summary>ส่งเฉพาะลิงก์แบบจำกัดสิทธิ์ (ต้องล็อกอิน)</summary>
 <button type="button" className="primary" disabled={!group||sent.includes(target)||pdf.file.size>24000000} onClick={send}>{busy?'กำลังส่ง…':sent.includes(target)?'ส่งแล้ว ✓ '+group.label:'ส่งลิงก์ PDF เข้า LINE'}</button>
 <small>{pdf.file.size>24000000?'ไฟล์เกิน 24 MB กรุณาดาวน์โหลด PDF':'ส่งการ์ดพร้อมลิงก์ PDF นี้ ผู้รับต้องเข้าสู่ระบบด้วยบัญชีหัวหน้าหรือผู้รับงานภายใน 7 วัน'}</small>
 </details></>}
 <button type="button" className="primary" onClick={sharePDF}>{pdf.shareable?'ส่งไฟล์ PDF ผ่าน LINE':'ดาวน์โหลด PDF เพื่อแนบใน LINE'}</button>
 <small>{pdf.shareable?'เลือก LINE แล้วเลือกกลุ่มในเมนูแชร์ของเครื่อง':'เบราว์เซอร์นี้แชร์ไฟล์โดยตรงไม่ได้ ให้ลากไฟล์ที่ดาวน์โหลดลงในกลุ่ม LINE'} · ทุกคนที่ได้ไฟล์เปิดดูและส่งต่อได้</small>
 </section>}
 {error&&<p className="redtext" role="alert">{error}</p>}
 </fieldset></form>
}
