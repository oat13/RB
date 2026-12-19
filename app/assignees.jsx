import {assignees} from './assignees.mjs'
export default function Assignees({item,people,change}){
 const ids=assignees(item)
 function toggle(id){
 const next=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]
 change({...item,owners:next,owner:next[0]})
 }
 return <fieldset className="assignbox">
 <legend>ผู้รับผิดชอบ · เลือกแล้ว {ids.length} คน</legend>
 <div>{people.filter(p=>!item.absences?.some(a=>a.person===p.id)).map(p=><label key={p.id}><input type="checkbox" checked={ids.includes(p.id)} onChange={()=>toggle(p.id)}/><span>{p.name}{!p.accountId&&<small>ยังไม่ผูกบัญชี</small>}</span></label>)}</div>
 <small>{!ids.length?'เลือกอย่างน้อย 1 คน':'เลือกได้หลายคน ใช้สถานะและรูปภาพร่วมกัน ลงเวลาครั้งเดียวทั้งทีม'}</small>
 {!!item.absences?.length&&<small>ไม่ได้ไปทำงาน · {item.absences.map(a=>a.name).join(', ')} เปลี่ยนได้จากรายงานก่อนอนุมัติ</small>}
 </fieldset>
}
