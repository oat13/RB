"use client"
import {useEffect,useState} from 'react'
import {MessageCircle,Copy} from 'lucide-react'
import {apiFetch} from './session'
export default function LineSetup(){
 const [state,S]=useState(null),[busy,B]=useState(false),[err,E]=useState(''),[manual,M]=useState(false),[copied,C]=useState('')
 const [notice,N]=useState('')
 async function run(action,values={}){
 if(action==='disconnect'&&!confirm('ลบการเชื่อมต่อ LINE OA และทุกกลุ่มใช่ไหม? ถ้าต้องการเปลี่ยนกลุ่ม ให้กดยกเลิกแล้วเลือก “ยกเลิกกลุ่ม” ข้างชื่อกลุ่มแทน'))return
 if(action==='toggle'&&!state.enabled&&!confirm('เปิดส่งการ์ดอัตโนมัติไปยังกลุ่มที่เลือกในแต่ละใบงานหรือไม่? ทุกคนในกลุ่มจะเห็นชื่องาน ผู้รับผิดชอบ สถานที่ รายละเอียดงาน กำหนดส่ง และลิงก์เปิดใบงาน'))return
 if(action==='remove'&&!confirm('ยกเลิกกลุ่ม “'+values.label+'” ใน Teamflow ใช่ไหม? งานที่เลือกกลุ่มนี้จะหยุดส่ง บอตยังเชื่อมต่ออยู่'))return
 E('');N('');C('');B(true)
 try{
 const r=await apiFetch('/api/line',{signal:AbortSignal.timeout(18000),...action?{method:'POST',headers:{'x-teamflow':'line','Content-Type':'application/json'},body:JSON.stringify({action,...values})}:{}})
 if(r.status===403)throw Error('กรุณาเข้าสู่ระบบด้วยบัญชีเจ้าของอีกครั้ง')
 const data=await r.json().catch(()=>null)
 if(!data)throw Error('โหลดข้อมูลไม่ได้ กรุณาลองอีกครั้ง ('+r.status+')')
 if(!r.ok)throw Error(data.error||'ตรวจสอบการเชื่อมต่อไม่ได้')
 if(action==='check'&&state?.pair&&data.pair)N('ยังไม่พบรหัส ตรวจสอบว่าเปิด Use webhook และส่งรหัสในกลุ่มที่มีบอตแล้ว')
 if(action==='remove')N('ยกเลิกกลุ่มแล้ว · LINE OA ยังเชื่อมต่ออยู่')
 if(action==='check'&&!data.pair&&!data.pending||action==='addGroup')N('ตรวจสอบกลุ่มแล้ว เลือกกลุ่มในใบงานได้เลย')
 S(data)
 }catch(e){E(e.name==='TimeoutError'||e.name==='TypeError'?'ติดต่อ Teamflow ไม่สำเร็จ กรุณาลองอีกครั้ง':e.message)}finally{B(false)}
 }
 useEffect(()=>{run()},[])
 async function pairCode(){
 C('');E('')
 try{
 const response=await apiFetch('/api/line',{method:'POST',headers:{'x-teamflow':'line','Content-Type':'application/json'},body:JSON.stringify({action:'copyPair'})})
 if(!response.ok)throw Error()
 const {code}=await response.json()
 await navigator.clipboard.writeText(code)
 C('pair')
 }catch{E('คัดลอกไม่ได้ กรุณาตรวจสิทธิ์คลิปบอร์ดและอายุรหัส')}
 }
 async function copy(text){
 try{await navigator.clipboard.writeText(text);C(text)}catch{E('โปรดอนุญาตการใช้คลิปบอร์ดแล้วลองใหม่')}
 }
 const webhook='https://teamflow-th-87125.sappy-vine-6441.chatgpt.site/api/line/webhook'
 return <article className="invites autobot">
 <div className="line"><h3><MessageCircle size={19}/> ส่งใบงานเข้า LINE อัตโนมัติ</h3><b className={state?.enabled?'settled':'neutral'}>{state?.enabled?'เปิดใช้งาน':'ยังไม่เปิด'}</b></div>
 {state?.connected?<div className="groupconfig">
 <p>เชื่อมต่อ LINE OA แล้ว · {state.bot||'รอตรวจสอบชื่อบอต'}</p>
 <h4>กลุ่มที่เลือกได้ในใบงาน</h4>
 {!state.groups.length&&<small>ยังไม่มีกลุ่ม กรุณาเชิญบอตเข้ากลุ่มแล้วจับคู่ด้วยรหัส</small>}
 {state.groups.map(g=><div className="groupentry" key={g.key}>
 <b>{g.label}{state.groups.filter(x=>x.label===g.label).length>1?' · '+g.key.slice(-5):''}</b>
 {state.primary===g.key?<small>ค่าเริ่มต้น</small>:<button type="button" disabled={busy} onClick={()=>run('primary',{key:g.key})}>ตั้งเป็นค่าเริ่มต้น</button>}
 <button type="button" className="redtext" disabled={busy} onClick={()=>run('remove',g)}>ยกเลิกกลุ่ม</button>
 </div>)}
 {state.groups.length>0&&<button type="button" className="primary" disabled={busy} onClick={()=>run('toggle',{enabled:!state.enabled})}>{state.enabled?'หยุดส่งอัตโนมัติ':'เปิดส่งอัตโนมัติ'}</button>}
 {state.pending||state.pair?<div className="linepair">
 {state.pair?<><p>เชิญบอตเข้ากลุ่มใหม่ เปิด Use webhook แล้วส่งรหัสนี้ในกลุ่มภายใน 15 นาที</p>
 <button type="button" onClick={pairCode}><Copy/>คัดลอกรหัสจับคู่ {copied==='pair'&&' · คัดลอกแล้ว'}</button>
 <details open={!state.groups.length}><summary>ตั้งค่า Webhook ครั้งแรก</summary>
 <small>ใน LINE Developers เลือก Messaging API → Webhook URL → Update → Verify → เปิด Use webhook</small>
 <button type="button" onClick={()=>copy(webhook)}><Copy/>{copied===webhook?'คัดลอกแล้ว':'คัดลอก Webhook URL'}</button><small>{webhook}</small></details></>:<p>ได้รับรหัสจากกลุ่มแล้ว กดตรวจสอบเพื่อเพิ่มกลุ่ม</p>}
 <div className="lineactions"><button type="button" className="primary" disabled={busy} onClick={()=>run('check')}>ตรวจสอบกลุ่ม</button><button type="button" disabled={busy} onClick={()=>run('cancelPair')}>ยกเลิกการจับคู่ครั้งนี้</button></div>
 </div>:<><button type="button" disabled={busy} className="timechange" onClick={()=>run('pair')}>+ เพิ่มกลุ่ม LINE ด้วยรหัส</button>
 <details><summary>เพิ่มด้วย Group ID</summary><form onSubmit={e=>{e.preventDefault();run('addGroup',{gid:e.currentTarget.elements.gid.value});e.currentTarget.reset()}}><label>Group ID<input name="gid" type="password" required autoComplete="off" placeholder="C…"/></label><button disabled={busy}>เพิ่มกลุ่ม</button></form></details></>}
 <small>กลุ่มเริ่มต้นใช้กับงานใหม่เท่านั้น การยกเลิกกลุ่มจะหยุดส่งไปกลุ่มนั้น โดยไม่เปลี่ยนปลายทางของงานเดิม</small>
 <details><summary>จัดการการเชื่อมต่อบอต</summary><small>ตัดการเชื่อมต่อเมื่อต้องการเปลี่ยนบัญชี LINE OA เท่านั้น ระบบจะลบการตั้งค่าบอตและทุกกลุ่ม</small><button type="button" disabled={busy} className="redtext" onClick={()=>run('disconnect',{forgetBot:true})}>ตัดการเชื่อมต่อ LINE OA ทั้งหมด</button></details>
 </div>:
 <details open={!!state?.pair}>
 <summary>ตั้งค่า LINE Official Account</summary>
 <ol><li>เปิด Messaging API และอนุญาตให้บอตเข้ากลุ่มใน <a href="https://developers.line.biz/console/" target="_blank" rel="noreferrer">LINE Developers</a> แล้วเชิญบอตเข้ากลุ่มเป้าหมาย</li>
 {!state?.pair&&<li>{manual?'ใช้ Group ID จากเหตุการณ์ในกลุ่ม ไม่ต้องตั้ง Webhook หรือกด Verify ใน LINE':'เลือกจับคู่ด้วยรหัส กรอกข้อมูลทั้งสองช่องแล้วกดเชื่อมต่อบอตก่อนกด Verify ใน LINE'}</li>}
 </ol>
 <form autoComplete="off" onSubmit={e=>{e.preventDefault();run('connect',Object.fromEntries(new FormData(e.currentTarget)));e.currentTarget.reset()}}>
 <label>Channel access token · แท็บ Messaging API<input type="password" autoComplete="off" name="token" required/></label>
 <label>วิธีระบุกลุ่ม<select value={manual?'id':'pair'} onChange={e=>{M(e.target.value==='id');E('')}}><option value="pair">จับคู่ด้วยรหัสในกลุ่ม</option><option value="id">กรอก Group ID ที่มีอยู่แล้ว</option></select></label>
 {manual?<label key="gid">Group ID · ขึ้นต้นด้วย C รวม 33 ตัว<input type="password" name="gid" placeholder="C…" required/><small>หากมี Channel secret ให้เลือกจับคู่ด้วยรหัสในกลุ่ม ห้ามเติม C เอง</small></label>:<label key="secret">Channel secret · แท็บ Basic settings<input type="password" autoComplete="off" name="secret" required/><small>หากใช้งาน Webhook กับระบบอื่นอยู่ ให้เลือกกรอก Group ID เพื่อคง Webhook เดิม</small></label>}
 <button disabled={!state||busy} className="primary">{busy?'กำลังตรวจสอบ…':'เชื่อมต่อบอต'}</button>
 </form>
 </details>}
 {notice&&<p role="status">{notice}</p>}
 {!state&&!busy&&<button onClick={()=>run()}>โหลดสถานะใหม่</button>}
 <small>ตรวจชื่อกลุ่มก่อนส่ง ระบบจะส่งเมื่องานใหม่ถูกมอบหมาย หรือเปลี่ยนผู้รับงานหรือกลุ่ม ถ้าขาดเบอร์ผู้รับงาน ระบบจะส่งการ์ดใหม่เมื่อเพิ่มเบอร์ให้ครบ</small>
 {err&&<p className="redtext" role="alert">{err}</p>}
 </article>
}
