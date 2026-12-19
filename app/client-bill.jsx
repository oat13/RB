import {useState} from 'react'
import {billTotal,lineCents} from './client-bill.mjs'
import {cash} from './labor.mjs'
export function ClientBill({rows,busy,save,editing,edit}){
 const [draft,set]=useState([])
 const blank=()=>({name:'',qty:1,unit:'งาน',price:''})
 const update=(i,k,v)=>set(draft.map((r,j)=>i===j?{...r,[k]:v}:r))
 return <div className="clientbill">
 <h4>รายละเอียดค่าจ้างและค่าบริการ</h4>
 {editing?<form onSubmit={async e=>{e.preventDefault();if(await save(draft))edit(false)}}>
 <fieldset disabled={busy}>
 {draft.map((r,i)=><div key={i} className="billrow">
 <label>รายการที่ {i+1}<input value={r.name} placeholder="เช่น ค่าตรวจระบบไฟฟ้า" required maxLength={300} onChange={e=>update(i,'name',e.target.value)}/></label>
 <label>จำนวน<input type="number" required min="1" max="99999" step="1" value={r.qty} onChange={e=>update(i,'qty',e.target.value===''?'':Number(e.target.value))}/></label>
 <label>หน่วย<input required maxLength={32} value={r.unit} onChange={e=>update(i,'unit',e.target.value)}/></label>
 <label>ราคาต่อหน่วย (บาท)<input type="number" required min="0" step=".01" max="99999999.99" value={r.price} onChange={e=>update(i,'price',e.target.value)}/></label>
 <button type="button" className="redtext" onClick={()=>set(draft.filter((_,j)=>j!==i))}>ลบรายการ</button></div>)}
 <button type="button" disabled={draft.length>=100} onClick={()=>set([...draft,blank()])}>+ เพิ่มรายการ</button>
 <b className="sum">รวม {cash(billTotal(draft))} บาท</b>
 <section><button type="button" onClick={()=>edit(false)}>ยกเลิก</button><button className="primary">บันทึกค่าจ้างลูกค้า</button></section>
 </fieldset></form>:<>
 {!rows.length&&<small>ยังไม่ได้ระบุค่าจ้าง</small>}
 {rows.map((r,i)=><div className="billitem" key={i}><span>{i+1}. {r.name}<small>{r.qty} {r.unit} × {cash(Math.round(Number(r.price)*100))} บาท</small></span><b>{cash(lineCents(r))} บาท</b></div>)}
 <b className="sum">ยอดเรียกเก็บลูกค้า {cash(billTotal(rows))} บาท</b>
 <button className="billchange" disabled={busy} onClick={()=>{set(rows.length?rows:[blank()]);edit(true)}}>{rows.length?'แก้ไขค่าจ้างลูกค้า':'+ เพิ่มค่าจ้างลูกค้า'}</button>
 </>}
 </div>
}
