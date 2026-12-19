"use client"
import {useState,useEffect} from 'react'
import {apiFetch} from './session'
import {categories,detectOrder,validateRules} from './intents.mjs'
const priorities=['ต่ำ','ปานกลาง','สูง']
const samples=['ปั๊ม P-01 อาคาร 2 ไม่ทำงาน ช่วยไปดูด่วนครับ','พรุ่งนี้รบกวนเข้าไปเช็กตู้ไฟหน่อย','ซ่อมปั๊มเรียบร้อยแล้วครับ']
export default function Rulebase({owner}){
 const [doc,set]=useState(null),[busy,lock]=useState(false),[notice,note]=useState(''),[dirty,mark]=useState(false)
 const [sample,test]=useState(samples[0]),[group,select]=useState('')
 async function load(save=false){
 lock(true);note('')
 try{
 const options=save?{method:'POST',headers:{'x-teamflow':'rules','Content-Type':'application/json'},body:JSON.stringify({settings:validateRules(doc.settings),revision:doc.revision})}:{}
 const r=await apiFetch('/api/line/rules',options)
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'โหลดการตั้งค่าไม่ได้')
 set(data);mark(false);if(save)note('บันทึกแล้ว · ใช้กับข้อความใหม่ในกลุ่มที่เปิดรับงาน')
 }catch(e){note(e.message)}finally{lock(false)}
 }
 useEffect(()=>{load()},[])
 if(!doc)return <p>{notice||'กำลังโหลดกฎ…'} {notice&&<button onClick={()=>load()}>ลองใหม่</button>}</p>
 const {settings,groups}=doc
 const rules=settings.rules
 function edit(patch){set({...doc,settings:{...settings,...patch}});mark(true);note('')}
 function patch(i,v){edit({rules:rules.map((r,j)=>i===j?{...r,...v}:r)})}
 function move(i,j){const list=[...rules];list.splice(j,0,...list.splice(i,1));edit({rules:list})}
 const opts=groups.map(g=><option key={g.key} value={g.key}>{g.label}{groups.filter(x=>x.label===g.label).length>1?' · '+g.key.slice(-5):''}</option>)
 let verdict
 try{verdict=detectOrder(sample,validateRules(settings),group)}catch(e){verdict={reason:e.message}}
 return <div className="rulebase">
 <div className="rule-controls">
 <article>
 <h3>ตรวจจับคำสั่งงานภาษาไทย</h3>
 <p>วิเคราะห์ภายใน Teamflow เฉพาะกลุ่มที่เปิดรับงาน ข้อความที่ผ่านจะรอหัวหน้าอนุมัติเสมอ</p>
 <fieldset disabled={!owner||busy}>
 <label className="rule-toggle"><input type="checkbox" checked={settings.enabled} onChange={e=>edit({enabled:e.target.checked})}/>ใช้ NLP กับข้อความที่ไม่มีคำขึ้นต้น</label>
 <label>ระดับการตรวจจับ<select disabled={!settings.enabled} value={settings.sensitivity} onChange={e=>edit({sensitivity:e.target.value})}><option value="strict">เข้มงวด · เน้นคำขอชัดเจน</option><option value="normal">ปกติ · รวมการแจ้งอาการเสีย</option><option value="wide">กว้าง · รวมข้อความสั้นและคำใกล้เคียง</option></select></label>
 </fieldset>
 <small>กฎยกเว้นและการยกเลิกงานมาก่อน จากนั้นตรวจตามลำดับกฎ คำขึ้นต้น และ NLP</small>
 </article>
 <article>
 <h3>กฎกำหนดเอง ({rules.length})</h3>
 <p>ใส่คำหรือประโยคตัวอย่างหนึ่งรายการต่อบรรทัด กฎที่ตรงข้อแรกจะกำหนดประเภทและความสำคัญ</p>
 <fieldset disabled={!owner||busy}>
 {rules.map((r,i)=><div className="rule-card" key={i}>
 <div className="line"><b>กฎที่ {i+1}</b><label className="rule-toggle"><input type="checkbox" checked={r.enabled} onChange={e=>patch(i,{enabled:e.target.checked})}/>เปิดใช้</label></div>
 <label>ชื่อกฎ<input value={r.name} maxLength={80} placeholder="เช่น งานระบบลม" onChange={e=>patch(i,{name:e.target.value})}/></label>
 <label>กลุ่ม LINE<select value={r.group} onChange={e=>patch(i,{group:e.target.value})}><option value="">ทุกกลุ่มที่เปิดรับ</option>{r.group&&!groups.some(g=>g.key===r.group)&&<option disabled value={r.group}>กลุ่มที่ถูกยกเลิก</option>}{opts}</select></label>
 <label>วิธีจับคู่<select value={r.mode} onChange={e=>patch(i,{mode:e.target.value})}><option value="any">พบอย่างน้อยหนึ่งคำ</option><option value="all">พบครบทุกคำ</option><option value="similar">ประโยคคล้ายตัวอย่าง</option></select></label>
 <label>คำหรือประโยคตัวอย่าง<textarea rows={3} placeholder={'ลมตก\nแรงดันต่ำ'} value={r.terms.join('\n')} onChange={e=>patch(i,{terms:e.target.value.split('\n')})}/></label>
 <div className="wo-fields">
 <label>ผลการตรวจจับ<select value={r.kind} onChange={e=>patch(i,{kind:Number(e.target.value)})}>{[7,6,5,0].map(k=><option key={k} value={k}>{categories[k]}</option>)}</select></label>
 {r.kind!==0&&<label>ความสำคัญ<select value={r.priority} onChange={e=>patch(i,{priority:Number(e.target.value)})}>{priorities.map((p,n)=><option value={n} key={n}>{p}</option>)}</select></label>}
 </div>
 <div className="rule-buttons"><button disabled={!i} onClick={()=>move(i,i-1)}>เลื่อนขึ้น</button><button disabled={i===rules.length-1} onClick={()=>move(i,i+1)}>เลื่อนลง</button><button onClick={()=>edit({rules:rules.filter((_,j)=>j!==i)})}>ลบกฎ</button></div>
 </div>)}
 <button disabled={rules.length>=50} onClick={()=>edit({rules:[...rules,{name:'',terms:[],group:'',mode:'any',kind:7,priority:1,enabled:true}]})}>+ เพิ่มกฎ</button>
 </fieldset>
 {owner?<div className="rule-buttons"><button className="primary" disabled={!dirty||busy} onClick={()=>load(true)}>บันทึก Rulebase</button><button disabled={busy} onClick={()=>{if(!dirty||confirm('ละทิ้งการเปลี่ยนแปลงและโหลดกฎที่บันทึกไว้?'))load()}}>โหลดใหม่</button></div>:<small>เจ้าของระบบเท่านั้นที่บันทึกกฎได้</small>}
 <p role="status">{notice||(dirty?'ยังไม่ได้บันทึก':'')}</p>
 </article>
 </div>
 <article className="rule-test">
 <h3>ทดลองข้อความ</h3>
 <small>ใช้กฎที่กำลังแก้ไข ไม่สร้างงานและไม่ส่งข้อความเข้า LINE</small>
 <label>จำลองกลุ่ม<select value={group} onChange={e=>select(e.target.value)}><option value="">เฉพาะกฎที่ใช้ทุกกลุ่ม</option>{opts}</select></label>
 <label>ข้อความจาก LINE<textarea rows={5} maxLength={5000} value={sample} onChange={e=>test(e.target.value)}/></label>
 <div className="rule-buttons">{['แจ้งปัญหา','ขอตรวจเช็ก','แจ้งจบงาน'].map((v,i)=><button key={v} onClick={()=>test(samples[i])}>{v}</button>)}</div>
 <div className="rule-card" role="status"><b>{verdict.accepted?'เข้าคิวรออนุมัติ':'ไม่เข้าคิว'}</b>
 <p>{verdict.reason}</p>
 {verdict.fields&&<><strong>{verdict.fields.name}</strong><p>{categories[verdict.fields.kind]} · ความสำคัญ{priorities[verdict.fields.priority]}</p><small>{[verdict.fields.machine,verdict.fields.site,verdict.fields.due&&'กำหนดส่ง '+verdict.fields.due].filter(Boolean).join(' · ')}</small></>}
 </div>
 </article>
 </div>
}
