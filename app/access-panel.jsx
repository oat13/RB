"use client"
import Security from './security'
import LineSetup from './line-setup'
import {apiFetch} from './session'
import {assignees} from './assignees.mjs'
import Invite from "./invite"
import {useEffect,useState} from 'react'
import {ShieldCheck,UserRound,LockKeyhole,RefreshCw,Search,ChevronDown,Info} from 'lucide-react'

const titles={owner:'เจ้าของระบบ',lead:'หัวหน้า',member:'สมาชิกทั่วไป'}
const permissions={owner:'จัดการทุกงานและกำหนดบทบาทบัญชี',lead:'ดู สร้าง มอบหมาย และจัดการทุกงาน',member:'ดูและอัปเดตเฉพาะงานที่ได้รับมอบหมาย'}
function Pick({children,...props}){
 return <span className="select"><select {...props}>{children}</select><ChevronDown size={15}/></span>
}
export default function AccessPanel({account,data,save,busy,refreshBoard}){
 const owner=account.level==='owner'
 const [rows,setRows]=useState([]),[query,search]=useState(''),[filter,choose]=useState(''),[msg,notify]=useState(''),[loading,lock]=useState(true)
 async function load(){
 lock(true);notify('')
 try{
 const r=await apiFetch('/api/access',{cache:'no-store'})
 if(!r.ok)throw Error()
 setRows(await r.json())
 }catch{notify('โหลดบัญชีไม่สำเร็จ กรุณาลองอีกครั้ง')}finally{lock(false)}
 }
 useEffect(()=>{load()},[])
 const person=row=>data.people.find(p=>p.accountId===row.uid)
 const list=owner?[{uid:'',email:account.email,level:'owner'},...rows]:rows
 const shown=list.filter(r=>(!filter||filter===r.level)&&[r.email,[r.firstName,r.lastName].join(' '),r.level!=='owner'&&person(r)?.name].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 async function remove(row){
 if(!confirm('ลบบัญชี '+row.email+' และออกจากระบบทุกอุปกรณ์หรือไม่?'+(person(row)?' เบอร์มือถือที่ผูกไว้จะถูกล้างและลิงก์ใบงานที่เกี่ยวข้องจะหมดสิทธิ์ทั้งทีม':'')+' ประวัติงาน เวลา และค่าแรงจะยังอยู่'))return
 lock(true);notify('')
 try{
 const r=await apiFetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'remove',uid:row.uid})})
 if(!r.ok)throw Error()
 await refreshBoard()
 await load()
 notify('ลบบัญชี '+row.email+' แล้ว')
 }catch{notify('ยังลบไม่ได้ กรุณาโหลดข้อมูลใหม่แล้วตรวจสอบอีกครั้ง')}finally{lock(false)}
 }
 async function grant(row,level){
 const warning=level==='lead'?'บัญชีนี้จะเห็นและจัดการงานทุกใบ รวมถึงรูปและค่าใช้จ่าย':'บัญชีนี้จะเห็นเฉพาะงานที่ผูกไว้กับชื่อผู้รับงาน'
 if(!confirm('เปลี่ยน '+row.email+' เป็น'+titles[level]+' หรือไม่?\n'+permissions[level]+'\n'+warning))return
 lock(true);notify('')
 try{
 const r=await apiFetch('/api/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:row.uid,level})})
 if(!r.ok)throw Error()
 setRows(prev=>prev.map(a=>a.uid===row.uid?{...a,level}:a))
 notify('เปลี่ยนสิทธิ์ของ '+row.email+' เป็น'+titles[level]+' แล้ว')
 }catch{notify('เปลี่ยนสิทธิ์ไม่สำเร็จ กรุณาโหลดบัญชีใหม่')}finally{lock(false)}
 }
 async function bind(row,value){
 const before=person(row),next=data.people.find(p=>String(p.id)===value)
 if(next?.accountId&&next.accountId!==row.uid)return
 const action=next?'ผูก '+row.email+' กับ '+next.name:'ยกเลิกการผูก '+row.email+' กับ '+before?.name
 if(!confirm(action+' หรือไม่?\nการเปลี่ยนนี้มีผลกับงานและรูปภาพทั้งหมดของชื่อที่เลือก'))return
 notify('')
 const people=data.people.map(p=>p===next?{...p,accountId:row.uid}:p===before?{...p,accountId:''}:p)
 if(await save({...data,people}))notify(next?'ผูกบัญชีกับ '+next.name+' แล้ว':'ยกเลิกการผูกบัญชีแล้ว')
 }
 return <div className="permissions">
 {owner&&<Security people={data.people}/>}
 {owner&&<LineSetup/>}
 {owner&&<Invite refresh={rows} people={data.demo?[]:data.people}/>}
 <div className="panel">
 <div className="line access-title"><h3>บัญชีผู้ใช้ ({list.length})</h3><button onClick={load} disabled={loading||busy}><RefreshCw/>โหลดใหม่</button></div>
 <details className="role-help"><summary>ตั้งค่าสิทธิ์ · ดูรายละเอียดแต่ละบทบาท</summary>
 <div className="rolelist">{[LockKeyhole,ShieldCheck,UserRound].map((Icon,i)=>{
 const key=['owner','lead','member'][i]
 return <article key={key}><i className={['purple','blue','green'][i]}><Icon size={21}/></i><div><b>{titles[key]}</b><p>{permissions[key]}</p></div></article>
 })}</div>
 </details>
 <div className="tools"><label className="search"><Search/><input type="search" aria-label="ค้นหาบัญชี" placeholder="ค้นหาชื่อหรืออีเมล" value={query} onChange={e=>search(e.target.value)}/></label><Pick aria-label="กรองบทบาท" value={filter} onChange={e=>choose(e.target.value)}><option value="">ทุกบทบาท</option>{Object.entries(titles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Pick></div>
 {msg&&<div className="feedback" role="status">{msg}</div>}
 <div className="accessrow head"><span>บัญชีเข้าใช้งาน</span><span>บทบาท</span><span>ชื่อผู้รับงาน</span><span>งานที่เข้าถึงได้</span></div>
 {shown.map(row=>{
 const root=row.level==='owner',p=root?null:person(row)
 const count=p?data.tasks.filter(t=>assignees(t).includes(p.id)).length:0
 return <div className="accessrow" key={row.uid||'owner'}>
 <div className="who"><b className={'avatar '+(root?'purple':row.level==='lead'?'blue':'green')}>{row.email[0].toUpperCase()}</b><div>{row.firstName&&<b className="registeredname">{row.firstName} {row.lastName}</b>}{row.email}{row.verified===0&&<small className="redtext">สมัครเอง · ตรวจสอบตัวตนก่อนผูกงานหรือให้สิทธิ์</small>}{row.email===account.email&&<small>บัญชีของคุณ</small>}</div></div>
 <div><small>บทบาท</small>{root||!owner?<b className="fixed-role">{root&&<LockKeyhole size={15}/>}{titles[row.level]}</b>:<Pick aria-label={'บทบาทของ '+row.email} disabled={loading||busy} value={row.level} onChange={e=>grant(row,e.target.value)}><option value="member">สมาชิกทั่วไป</option><option value="lead">หัวหน้า</option></Pick>}</div>
 <div><small>ชื่อผู้รับงาน</small>{root?'ไม่ต้องผูกบัญชี':<Pick aria-label={'ผู้รับงานของ '+row.email} value={p?.id??''} disabled={loading||busy} onChange={e=>bind(row,e.target.value)}><option value="">ยังไม่ผูกบัญชี</option>{data.people.map(x=><option key={x.id} value={x.id} disabled={!!x.accountId&&x!==p}>{x.name}{x.accountId&&x!==p?' (ผูกแล้ว)':''}</option>)}</Pick>}</div>
 <div><small>งานที่เข้าถึงได้</small>{row.level==='member'?count+' งาน':'ทุกงาน'}{owner&&!root&&<button className="redtext removeaccount" onClick={()=>remove(row)} disabled={loading||busy}>ลบบัญชี</button>}</div></div>
 })}
 {!shown.length&&<center>{loading?'กำลังโหลดบัญชี…':'ไม่พบบัญชีที่ตรงกับการค้นหา'}</center>}
 <div className="access-note"><Info size={19}/><div>บัญชีที่ได้รับเชิญจะปรากฏหลังลงชื่อเข้าใช้ครั้งแรก หัวหน้าผูกบัญชีกับชื่อในเมนูสมาชิกทีมได้ เฉพาะเจ้าของระบบเท่านั้นที่เปลี่ยนบทบาทได้</div></div>
 </div></div>
}
