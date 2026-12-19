"use client"
import {LineShare,TeamSend,cardRequest,TaskGroup} from './line-share'
import {apiFetch,logout,forget} from './session'
import Entrance from './entrance'
import {ClientBill} from './client-bill'
import {billCSV} from './client-bill.mjs'
import {Approval} from './approval.jsx'
import {thaiTime} from './receipt-status.mjs'
import {cash} from './labor.mjs'
import {calculation} from './approval.mjs'
import {assignees} from './assignees.mjs'
import Rulebase from './rulebase'
import {ListFilter} from 'lucide-react'
import LineInbox from './line-inbox'
import OrderImport from './order-import'
import Sidebar from "./sidebar"
import {Dashboard,Availability,useSchedule} from './dashboard'
import {slot,busyPeople} from './booking.mjs'
import {OrderFields} from './order-fields'
import Assignees from './assignees.jsx'
import MyPay from './my-pay'
import {Wallet} from 'lucide-react'
import WorkOrder from './work-order'
import PayReport from "./pay-report"
import {Summary,RateFields,TimeBadge} from "./worktime"
import {Field,Evidence,Print,upload,kinds,step} from "./field"
import AccessPanel from "./access-panel"
import {approved} from './settlement.mjs'
import {Wrench,ClipboardCheck,ShieldCheck,Trophy} from "lucide-react"
import {useEffect,useState} from "react"
import {Layers,ClipboardList,Users,FileText,Plus,CalendarDays,Clock3,CircleCheck,TriangleAlert,Search,Flag,List,Columns3,Palette,Code2,Megaphone,ChartColumn,Presentation,Folder,Printer,X,Trash2,Pencil,ChevronDown,UserRound,Check,Download} from "lucide-react"
const states=['รอดำเนินการ','กำลังดำเนินการ','เสร็จสิ้น','รออนุมัติ'],priority=['ต่ำ','ปานกลาง','สูง'],tabs=['งานของทีม','สมาชิกทีม','รายงาน','จัดการสิทธิ์','ความสำเร็จ','Rulebase','Dashboard'],icons=[Palette,Code2,Megaphone,ChartColumn,Presentation,Folder,ClipboardCheck,Wrench],colors=['purple','blue','orange','green','pink','cyan','blue','orange']
const day=(n=0)=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10)
const fmt=(s,long=false)=>new Date(s+'T12:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:long?'long':'short',year:'numeric',timeZone:'Asia/Bangkok'})
const late=t=>t.state!==2&&t.due<day()
const code=t=>'TF-'+String(t.id).padStart(3,'0')
function demo(){
 const people=['พิมพ์ชนก','ธนกร','ณัฐวดี','กิตติพงศ์','ศิริพร'].map((name,id)=>({name,id,role:['ช่างเครื่องกล','ช่างไฟฟ้า','ช่างเทคนิค','วิศวกร','หัวหน้าช่าง'][id]}))
 const tasks=['ตรวจเช็กปั๊มน้ำหล่อเย็น','ซ่อมสายพานลำเลียง','ตรวจระบบไฟฟ้าตู้ควบคุม','เปลี่ยนไส้กรองเครื่องอัดอากาศ','ตรวจระบบระบายอากาศ','บำรุงรักษามอเตอร์'].map((name,i)=>{
 const kind=i%2?7:6,state=[1,1,0,2,1,0][i]
 return {name,id:6-i,owner:i%5,kind,state,priority:[2,2,1,1,2,0][i],due:day([2,1,3,-2,-1,4][i]),created:day(-5),updated:day(),worked:state?day(): '',site:i<3?'โรงงาน A':'โรงงาน B',machine:['P-01','CV-02','MDB-01','AC-03','FAN-02','M-04'][i],desc:'',note:'',steps:[['ตรวจการรั่วซึม','ตรวจแรงดันน้ำ'],['ตรวจสภาพสายพาน','เปลี่ยนสายพาน'],['ตรวจสภาพตู้'],['เปลี่ยนไส้กรอง','ทดสอบหลังซ่อม'],['ตรวจการทำงานของพัดลม'],['ตรวจลูกปืน']][i].map((n,j)=>({...step(kind,n),result:[['ปกติ','กำลังตรวจ'],['พบปัญหา','รออะไหล่'],['รอตรวจ'],['ซ่อมแล้ว','ผ่านการทดสอบ'],['กำลังตรวจ'],['รอซ่อม']][i][j]})),costs:i===3?[{id:'a',name:'ไส้กรองอากาศ (ตัวอย่าง)',amount:'850'}]:[]}
 })
 return {people,tasks,next:7,demo:true}
}
function Select({children,...props}){return <span className="select"><select {...props}>{children}</select><ChevronDown size={15}/></span>}
function Avatar({p}){return <b className={'avatar '+colors[p.id%6]}>{p.name[0]}</b>}
function Status({t}){return <span className={'badge '+['gray','blue','green','orange'][t.state]}>{states[t.state]}</span>}
export default function App({card=false}){
 const [formVersion,refreshForm]=useState(0)
 const [billing,editBill]=useState(false)
 const [lineNotice,notifyLine]=useState('')
 const [saved,savedAt]=useState('')
 const [personal,setPersonal]=useState(false)
 const [pay,showPay]=useState(false),[selectedPay,selectPay]=useState('')
 const [preferred,prefer]=useState(null)
 const [directory,D]=useState([]),[account,A]=useState({}),lead=account.level==='owner'||account.level==='lead'

 const schedule=useSchedule()
 const [data,set]=useState(null),[rev,R]=useState(0),[tab,T]=useState(6),[view,V]=useState(0),[search,Q]=useState(''),[status,S]=useState(''),[owner,O]=useState(''),[modal,M]=useState(''),[item,I]=useState({}),[error,E]=useState(''),[busy,B]=useState(false)
 const [deliveries,setDeliveries]=useState({})
 async function loadSent(){try{setDeliveries(await cardRequest({action:'deliveries'}))}catch{}}
 useEffect(()=>{
 if(!lead||tab!==0||modal)return
 loadSent()
 window.addEventListener('focus',loadSent)
 const timer=setInterval(loadSent,30000)
 return ()=>{clearInterval(timer);window.removeEventListener('focus',loadSent)}
 },[lead,tab,modal,rev])
 const teamSend=t=>lead&&tab===0&&<TeamSend task={t} status={deliveries[t.id]} notify={notifyLine} refresh={loadSent}/>
 async function read(){try{let res=await apiFetch('/api/board',{cache:'no-store'});if(res.status===401){forget();return E('signin')};if(!res.ok)throw Error();let v=await res.json();if(card){const task=JSON.parse(v.content||'{}').tasks?.[0];if(!task)return E('ลิงก์นี้ใช้ไม่ได้แล้ว');if(task.state!==3)open('task',task)}
 if(!card&&v.level==='member'&&location.pathname!=='/jobs')history.replaceState(null,'','/jobs')
 try{sessionStorage.removeItem('teamflow.signup.v1')}catch{}
 if(location.search==='?register=1')history.replaceState(null,'',location.pathname)
 const target=location.hash.match(/^#work-order=(\d+)$/)
 if(target&&!card&&v.content){
 const selected=JSON.parse(v.content).tasks.find(t=>String(t.id)===target[1])
 history.replaceState(null,'',location.pathname)
 if(selected&&v.level!=='member'){I(selected);M('report');T(2)}
 else if(selected){I(selected);M('task')}
 else notifyLine('ไม่พบใบงานหรือบัญชีนี้ไม่มีสิทธิ์เปิด')
 }
 A({level:v.level,email:v.email});set(v.content?JSON.parse(v.content):v.level==='member'?{tasks:[],people:[],next:1}:demo());R(v.revision);E('')}catch{E('โหลดข้อมูลไม่สำเร็จ กรุณาโหลดหน้าใหม่')}}
 useEffect(()=>{read()},[])
 useEffect(()=>{
 if(!lead||tab!==1&&modal!=='member')return
 let active=true
 apiFetch('/api/access',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{if(active)D(rows)}).catch(()=>{if(active)E('โหลดรายชื่อบัญชีไม่สำเร็จ กรุณาโหลดหน้าใหม่')})
 return ()=>{active=false}
 },[lead,tab,modal])
 useEffect(()=>{
 if(!data||busy)return
 let active=true
 async function refresh(){
 if(document.hidden)return
 try{
 const r=await apiFetch('/api/board',{cache:'no-store'})
 if(!active)return
 if(r.status===401){location.reload();return}
 if(!r.ok)return
 const v=await r.json()
 if(!active)return
 if(v.level!==account.level||v.email!==account.email){location.reload();return}
 if(v.revision<=rev||!v.content)return
 const fresh=JSON.parse(v.content)
 if(modal){
 if(!lead&&!fresh.tasks.some(t=>t.id===item.id)){M('');I({});set(fresh);R(v.revision);E('ใบงานนี้ไม่ได้มอบหมายให้คุณแล้ว')}
 return
 }
 set(fresh);R(v.revision)
 }catch{}
 }
 const timer=setInterval(refresh,30000)
 window.addEventListener('focus',refresh)
 return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[data,busy,modal,rev,account,lead,item.id])
 useEffect(()=>{if(modal){let f=e=>{if(e.key==='Escape'&&!busy&&modal!=='task')M('')};window.addEventListener('keydown',f);return()=>window.removeEventListener('keydown',f)}},[modal,busy])
 function reset(){Q('');S('');O('')}
 async function saveBill(rows,action='bill'){
 B(true);E('')
 try{
 const r=await apiFetch('/api/approval',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'approval'},body:JSON.stringify({action,rows,id:item.id,revision:rev})})
 const v=await r.json()
 if(!r.ok){E(v.error);return false}
 set(v.board);R(v.revision);return true
 }catch{E('บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่');return false}finally{B(false)}
 }
 async function review(t,action,reason){
 if(busy)return
 if(action==='submit'&&!confirm('ส่งใบงาน “'+t.name+'” ที่บันทึกล่าสุดให้หัวหน้าอนุมัติหรือไม่? ระหว่างรออนุมัติทุกคนจะหยุดแก้ไขงานนี้'))return
 if(card&&action==='submit')return save(data,rev,false,t.id)
 if(action==='approve'&&!confirm((assignees(t).some(id=>!t.logs?.some(l=>l.person===id))?'มีผู้รับผิดชอบที่ไม่ได้ลงเวลาและจะไม่มีค่าแรงในใบงานนี้\n':'')+'อนุมัติจบงาน “'+t.name+'” รวม '+cash(calculation(t).total)+' บาทหรือไม่? หลังอนุมัติจะล็อกใบงาน การจ่ายค่าแรงต้องบันทึกแยกต่างหาก'))return
 B(true);E('')
 try{
 const r=await apiFetch('/api/approval',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'approval'},body:JSON.stringify({action,id:t.id,revision:rev,...(['adjustTime','attendance','addWorker'].includes(action)?{rows:reason}:{reason})})})
 const v=await r.json()
 if(!r.ok){if(['adjustTime','attendance','addWorker'].includes(action))return v.error;E(v.error);return}
 set(v.board);R(v.revision);reset();if(action==='approve'&&tab===0)notifyLine('อนุมัติแล้ว · ย้าย '+code(t)+' ไปที่เมนูความสำเร็จแล้ว')
 if(lead&&action!=='return'){I(v.board.tasks.find(x=>x.id===t.id));M('report')}
 else{M('');I({})}
 return true
 }catch{E('ตรวจสอบผลไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบสถานะ')}finally{B(false)}
 }
 function open(type,v={},worker=null){editBill(false);prefer(worker);if(lead&&type==='task'&&(v.state===3||v.approval?.approvedAt))type='report';if(!lead&&(type==='member'||type==='delete'||type==='clear'||(type==='task'&&!v.id)))return;I(v);M(type);E('')}
 async function save(d,version=rev,retry=true,submitId=undefined,requestId=undefined){B(true);try{let r=await apiFetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope:lead?'all':'assigned',revision:version,submitId,requestId,content:JSON.stringify(d)})});if(r.status===422){E((await r.json()).error);return}if(r.status===403){E('ไม่มีสิทธิ์แก้ไขข้อมูลส่วนนี้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบสิทธิ์');return}if(r.status===409){
 if(requestId){E('ข้อมูลเปลี่ยนหรือคำสั่งนี้ถูกดำเนินการแล้ว กรุณาปิดฟอร์มและโหลดหน้าใหม่');return}
 const current=await (await apiFetch('/api/board',{cache:'no-store'})).json()
 if(current.level!==account.level||current.email!==account.email){location.reload();return}
 const latest=JSON.parse(current.content)
 if(!lead&&!latest.tasks.some(t=>t.id===item.id)){set(latest);R(current.revision);M('');I({});E('ใบงานนี้ไม่ได้มอบหมายให้คุณแล้ว');return}
 if(retry&&modal==='task'&&assignees(item.id?d.tasks.find(t=>t.id===item.id):d.tasks[0]).every(id=>latest.people.some(p=>p.id===id))&&data.demo===latest.demo){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const fresh=latest.tasks.find(t=>t.id===item.id)
 if(item.id&&fresh&&same(fresh,data.tasks.find(t=>t.id===item.id))){
 const edited=d.tasks.find(t=>t.id===item.id)
 return await save({...latest,tasks:latest.tasks.map(t=>t.id===item.id?edited:t)},current.revision,false,submitId)
 }
 if(!item.id&&!data.demo)return await save({...latest,next:latest.next+1,tasks:[{...d.tasks[0],id:latest.next},...latest.tasks]},current.revision,false)
 }
 E('ข้อมูลมีการเปลี่ยนแปลง ยังไม่ได้บันทึก กรุณาคัดลอกข้อมูลที่แก้ไขไว้แล้วโหลดหน้าใหม่');return
 }if(!r.ok)throw Error();const result=await r.json();set(result.board);notifyLine((requestId?'อนุมัติและสร้างใบงานแล้ว · '+code(d.tasks[0])+' ':'')+(result.line||''));R(version+1);if(card)savedAt((submitId!==undefined?'ส่งงานให้หัวหน้าแล้ว · ':'บันทึกงานแล้ว · ')+new Date().toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'}));M('');E('');reset();return true}catch{E('บันทึกไม่ได้ กรุณาตรวจสอบการเชื่อมต่อหรือขนาดข้อมูล')}finally{B(false)}}
 if(!data&&card)return <main className="entrance"><article>{error?<><p>สิทธิ์เปิดใบงานหมดอายุ กรุณาเปิดลิงก์อีกครั้ง</p><button onClick={()=>location.reload()}>เปิดอีกครั้ง</button></>:'กำลังเปิดใบงาน…'}</article></main>
 if(!data)return <Entrance error={error} retry={()=>location.reload()}/>
 const {people,tasks}=data
 const slots=lead&&(tab===6||tab===1)?tasks.map(slot).filter(Boolean):[]
 const occupied=busyPeople(slots,schedule.date+'T'+schedule.time,schedule.now)
 const completed=tasks.filter(approved).sort((a,b)=>b.approval.approvedAt-a.approval.approvedAt)
 const current=tasks.filter(t=>!approved(t))
 const source=tab===4?completed:tab===0?current:tasks
 const person=t=>people.find(p=>p.id===t.owner),names=t=>assignees(t).map(id=>people.find(p=>p.id===id)?.name).join(', '),list=source.filter(t=>(t.name+code(t)+names(t)+(t.machine||'')+(t.site||'')).toLowerCase().includes(search.trim().toLowerCase())&&(owner===''||assignees(t).includes(+owner))&&(status===''||(status==='late'?late(t):t.state===+status)))
 function add(){people.length?open('task',{owner:people[0].id,state:0,priority:1,due:tab===6?schedule.date:day(3),workOrder:tab===6?{bookingDate:schedule.date}:{},kind:6,steps:[step(6)],costs:[]}):open('first')}
 function reviewRequest(row,draft,group){
 if(!people.length||!rev){open('first');return}
 const {topics,...fields}=draft
 open('task',{...fields,due:fields.due||day(3),owners:[],state:0,priority:fields.priority??1,steps:topics.map(name=>step(fields.kind,name)),costs:[],lineGroup:group,intakeRequest:row})
 }
 async function submit(e){e.preventDefault()
 const submitting=!lead&&modal==='task'&&e.nativeEvent.submitter?.value==='submitJob'
 if(submitting&&!confirm('บันทึกผลและส่งงานนี้ให้หัวหน้าอนุมัติแทนทีมใช่ไหม? ระหว่างรออนุมัติทุกคนจะหยุดแก้ไขใบงานนี้'))return
 let f=Object.fromEntries(new FormData(e.currentTarget));f.name=(lead?f.name:item.name).trim();if(!f.name)return E('กรุณาระบุชื่อ')
 if(modal==='task'){if(f.lineGroup==='__keep')delete f.lineGroup;if(!assignees(item).length)return E('กรุณาเลือกผู้รับผิดชอบอย่างน้อย 1 คน');for(let k of ['state','priority','kind','owner'])f[k]=+(f[k]??item[k]);let t=lead?{created:day(),id:data.next,...item,...f,updated:day()}:{...item,state:f.state,note:f.note,worked:f.worked,updated:day()};B(true);E('')
 if(item.intakeRequest){
 if(!confirm('อนุมัติคำสั่งงานและสร้างใบงานให้ทีมที่เลือกตอนนี้หรือไม่?')){B(false);return}
 delete t.intakeRequest
 }
 try{t=await upload(t)}catch{B(false);E('ส่งรูปไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วกดบันทึกอีกครั้ง');return}
 save({...data,next:data.next+(!item.id?1:0),tasks:item.id?tasks.map(x=>x.id===item.id?t:x):[t,...tasks]},rev,!item.intakeRequest,submitting?item.id:undefined,item.intakeRequest?.id)}
 else{const {payRate,payMode,payHours,...fields}=f
 const wage=payRate===''?null:{unit:payMode,cents:Math.round(Number(payRate)*100),dayMinutes:Math.round(Number(payHours||8)*60)}
 let p={id:Date.now(),...item,...fields,wage};if((item.accountId||'')!==p.accountId&&tasks.some(t=>assignees(t).includes(item.id))&&!confirm('การเปลี่ยนบัญชีจะเปลี่ยนสิทธิ์ดูงานและรูปทั้งหมดของ '+p.name+' ยืนยันหรือไม่?'))return;save({...data,people:item.id!=null?people.map(x=>x.id===item.id?p:x):[...people,p]})}}
 const labels=lead?tabs:['งานของฉัน','','รายงานของฉัน']
 const options=a=>a.map((v,i)=><option key={i} value={i}>{v}</option>),members=people.map(p=><option key={p.id} value={p.id}>{p.name}{lead&&!p.accountId?' · ยังไม่ผูกบัญชี':''}</option>)
 const who=t=><span className="who"><Avatar p={person(t)}/>{names(t)}</span>,due=t=><span className={late(t)?'redtext':''}>{fmt(t.due)}{late(t)&&' · เกินกำหนด'}</span>,prio=t=><span className={'prio p'+t.priority}><Flag size={15} fill="currentColor"/>{priority[t.priority]}</span>
 function title(t){let Icon=icons[t.kind];return <span className="title"><i className={colors[t.kind]}><Icon size={20}/></i><span>{t.name}<small>{code(t)}{t.machine?' · '+t.machine:''}{t.steps?.length?' · '+t.steps.length+' รายการ · '+t.steps.reduce((n,s)=>n+s.photos.length,0)+' รูป':''}</small>{t.approval?.approvedAt&&<small>อนุมัติแล้ว · {cash(t.approval.summary.total)} บาท</small>}{t.approval?.reason&&<small>ส่งกลับให้แก้ไข</small>}</span></span>}
 function csv(){let t=item;let rows=[['รหัสงาน','ชื่องาน','ผู้รับผิดชอบ','สถานะ','ความสำคัญ','วันที่สร้าง','กำหนดส่ง','แก้ไขล่าสุด','รายละเอียด','ผลการดำเนินงาน'],[code(t),t.name,names(t),states[t.state],priority[t.priority],t.created,t.due,t.updated,t.desc,t.note],['ประเภทงาน','สถานที่','เครื่องจักร','วันที่ปฏิบัติงาน'],[kinds[t.kind],t.site||'',t.machine||'',t.worked||''],['รายการ','สถานะ','ผลตรวจ','จำนวนรูป'],...(t.steps||[]).map(s=>[s.name,s.result,s.note,s.photos.length]),...billCSV(data.clientBills?.[t.id]||[])];let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=code(t)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 const menus=lead?[[CalendarDays,6],[ClipboardList,0],[Trophy,4],[Users,1],[FileText,2],[ShieldCheck,3],[ListFilter,5]].map(([icon,i])=>[icon,i,labels[i]]):[[ClipboardList,false,'งานของฉัน'],[Trophy,'done','ความสำเร็จ'],[Wallet,true,'ค่าแรงของฉัน']]
 function navigate(i){
  if(!lead)return setPersonal(i)
  T(i);notifyLine('');showPay(false);selectPay('');reset();E('')
 }
 return <><Sidebar card={card} account={account} items={menus} current={lead?tab:personal} select={navigate} busy={busy}>
 {!lead?<main className="myjobs">{card&&<strong><i><Layers/></i>Teamflow</strong>}<div className="line"><h1>{personal==='done'?'ความสำเร็จ':personal?'ค่าแรงของฉัน':'งานที่ต้องทำ'}</h1>{card&&<button className="logoutlink" onClick={logout}>ออกจากระบบ</button>}</div>{card&&<small>{account.email}</small>}
 {error&&!modal&&<p className="redtext">{error}</p>}
 {card?<p className="teamhint" role="status">{saved||"เปิดจากลิงก์ใบงาน · บันทึกผลและส่งงานได้จากใบงานนี้"}</p>:null}
 {personal==='done'?<div className="mycompleted">{!data.completed?.length&&<article>ยังไม่มีงานที่อนุมัติแล้ว</article>}{data.completed?.map(t=><article key={t.id}><small><CircleCheck size={16}/> {code(t)} · อนุมัติแล้ว</small><h3>{t.name}</h3>{t.site&&<p>{t.site}</p>}<small>{thaiTime(t.approvedAt)}</small></article>)}</div>:personal?<MyPay revision={rev}/>:<>
 {!tasks.some(t=>t.state!==2)&&<article>{people.length?'ไม่มีงานค้างในขณะนี้':'รอหัวหน้าผูกบัญชีกับชื่อผู้รับงาน'}</article>}
 {tasks.filter(t=>t.state!==2).sort((a,b)=>a.due.localeCompare(b.due)).map(t=><article key={t.id}><div className="line">{title(t)}<Status t={t}/></div>{t.teamSize>1&&<small>งานร่วมกัน {t.teamSize} คน</small>}<TimeBadge task={t}/>{t.workOrder?.bookingDate&&<p>จองวันที่ {t.workOrder.bookingDate} · {t.workOrder.period||'ทั้งวัน'}</p>}<p>{[t.site,t.machine].filter(Boolean).join(' · ')}</p><div className="line"><span>กำหนดส่ง {due(t)}</span>{prio(t)}</div>{t.state===3?<p className="teamhint">ส่งให้หัวหน้าแล้ว · {thaiTime(t.approval.sentAt)}</p>:<>{t.approval?.reason&&<p className="teamhint">หัวหน้าส่งกลับให้แก้ไข · {t.approval.reason}</p>}<button className="primary" onClick={()=>open('task',t)}><ClipboardCheck/>เปิดใบงาน</button><button className="sendjob" disabled={busy} onClick={()=>review(t,'submit')}>ส่งงานให้หัวหน้าอนุมัติ</button></>}</article>)}</>}</main>:<>
 <main><div className="heading"><h1>{labels[tab]}{tab===4&&<span className="donecount">{completed.length} งาน</span>}</h1>{lead&&(tab===0||tab===1||tab===6)&&<button className="primary" onClick={()=>tab===1?open('member'):add()}><Plus/>{tab===1?'เพิ่มสมาชิก':tab===6?'จองงาน':'สร้างงานใหม่'}</button>}</div>
 {error&&!modal&&<p className="redtext">{error}</p>}
 {lineNotice&&<div className="feedback line" role="status">{lineNotice}<button aria-label="ปิดข้อความ" onClick={()=>notifyLine('')}><X/></button></div>}
 {tab===0&&lead&&<LineInbox owner={account.level==='owner'} paused={!!modal} review={reviewRequest} openRules={()=>T(5)}/>}
 {tab===0&&tasks.some(t=>t.state===3)&&<button className="queue" onClick={()=>{reset();S(status==='3'?'':'3')}}><ClipboardCheck/>รออนุมัติจบงาน {tasks.filter(t=>t.state===3).length} งาน · {status==='3'?'แสดงทุกงาน':'ดูรายการ'}</button>}
 {tab===6&&<div className="stats">{[ClipboardList,Clock3,CircleCheck,TriangleAlert].map((Icon,i)=>{let c=['blue','orange','green','red'][i],filter=['','1','done','late'][i];return <button key={i} className={status===filter&&status?'chosen':''} onClick={()=>{reset();if(i===2){T(4);notifyLine('')}else {T(0);S(filter)}}}><i className={c}><Icon size={23}/></i><span>{['งานในทีม','กำลังดำเนินการ','อนุมัติแล้ว','เกินกำหนด'][i]}<b>{[current.length,current.filter(t=>t.state===1).length,completed.length,current.filter(late).length][i]}</b></span><svg viewBox="0 0 100 46" className={c} aria-hidden="true"><defs><linearGradient id={c} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".23"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs><path d={['M0 34 Q9 32 16 24 T32 23 T49 19 T67 15 T83 13 L99 2','M0 34 Q9 19 17 24 T33 24 T49 14 T67 19 T85 17 L99 8','M0 36 Q10 36 18 27 T34 25 T50 22 T66 14 T84 12 L99 1','M0 33 Q11 34 19 28 T36 27 T52 26 T68 21 T84 23 L99 15'][i]+' V46 H0 Z'} fill={'url(#'+c+')'}/><path d={['M0 34 Q9 32 16 24 T32 23 T49 19 T67 15 T83 13 L99 2','M0 34 Q9 19 17 24 T33 24 T49 14 T67 19 T85 17 L99 8','M0 36 Q10 36 18 27 T34 25 T50 22 T66 14 T84 12 L99 1','M0 33 Q11 34 19 28 T36 27 T52 26 T68 21 T84 23 L99 15'][i]} stroke="currentColor" fill="none" strokeWidth="2.4"/></svg></button>})}</div>}
 {tab===2&&lead&&<div className="paytabs"><button aria-pressed={!pay} onClick={()=>showPay(false)}><FileText/>รายงานใบงาน</button><button aria-pressed={pay} onClick={()=>showPay(true)}><Clock3/>สรุปค่าแรง</button></div>}
 {tab===6&&lead?<Dashboard schedule={schedule} slots={slots} names={names} edit={t=>open("task",t)} members={()=>{reset();T(1)}}/>:tab===5&&lead?<Rulebase owner={account.level==='owner'}/>:tab===2&&lead&&pay?<PayReport open={open} data={data} initial={selectedPay} revision={rev} commit={result=>{set(result.board);R(result.revision)}}/>:tab===3&&lead?<AccessPanel refreshBoard={read} account={account} data={data} save={save} busy={busy}/>:tab===1?<><Availability schedule={schedule} busy={people.filter(p=>occupied.has(p.id)).length} total={people.length}/><div className="people">{people.map(p=><article key={p.id} className={occupied.has(p.id)?'unavailable':'available'}><span className="presence" aria-label={occupied.has(p.id)?'ไม่ว่าง':'ว่าง'}/><Avatar p={p}/><div className="busy-detail">{occupied.has(p.id)?'ไม่ว่าง · '+occupied.get(p.id).join(', '):'ว่าง'}</div><h3>{p.name}</h3><p>{p.role}</p><small className="binding">{p.accountId?(directory.find(a=>a.uid===p.accountId)?.email||'ผูกบัญชีแล้ว'):'ยังไม่ได้ผูกบัญชี'}</small><Summary payments={data.payments} p={p} tasks={tasks} open={()=>open('member',p)}/><button onClick={()=>{selectPay(String(p.id));showPay(true);T(2);reset()}}><FileText/>สรุปค่าแรง</button><button onClick={()=>{O(String(p.id));T(0)}}>ดูงาน ({tasks.filter(t=>assignees(t).includes(p.id)).length})</button>{lead&&<button onClick={()=>open('member',p)}><Pencil/>แก้ไข</button>}</article>)}{!people.length&&<p>ยังไม่มีสมาชิกทีม</p>}</div></>:
 <div className="panel"><div className="tools"><label className="search"><Search/><input value={search} onChange={e=>Q(e.target.value)} placeholder="ค้นหางาน..."/></label>{tab!==4&&<Select aria-label="สถานะ" value={status} onChange={e=>S(e.target.value)}><option value="">ทุกสถานะ</option>{states.map((v,i)=>i===2&&tab===0&&!current.some(t=>t.state===2)?null:<option key={i} value={i}>{i===2&&tab===0?'งานเดิมที่ยังไม่อนุมัติ':v}</option>)}<option value="late">เกินกำหนด</option></Select>}{lead&&<Select aria-label="ผู้รับผิดชอบ" value={owner} onChange={e=>O(e.target.value)}><option value="">ผู้รับผิดชอบทั้งหมด</option>{members}</Select>}{tab===0&&<div className="switch">{[List,Columns3].map((Icon,i)=><button key={i} title={i?'บอร์ด':'รายการ'} className={view===i?'on':''} onClick={()=>V(i)}><Icon/></button>)}</div>}</div>
 {tab===4?<div className="donejobs">
 {!list.length?<center><Trophy size={34}/><h3>{completed.length?'ไม่พบงานตามตัวกรอง':'ยังไม่มีงานที่อนุมัติแล้ว'}</h3>{completed.length?<button onClick={reset}>ล้างตัวกรอง</button>:<p>เมื่อหัวหน้าอนุมัติจบงาน ใบงานจะย้ายมาอยู่ที่นี่</p>}</center>:list.map(t=><button className="donejob" key={t.id} onClick={()=>open('report',t)}>
 <i><CircleCheck/></i><span><small>{code(t)}{t.site?' · '+t.site:''}</small><b>{t.name}</b><span>{names(t)}</span></span>
 <span className="donewhen"><small>อนุมัติจบงาน</small>{thaiTime(t.approval.approvedAt)}</span>
 <span className="donereport"><FileText size={17}/>เปิดรายงาน</span></button>)}
 </div>:!list.length?<center>{!lead&&!people.length?'บัญชีนี้ยังไม่ได้ผูกกับรายชื่อสมาชิก กรุณาแจ้งหัวหน้าให้ผูกบัญชี '+account.email:!lead&&!tasks.length?'ยังไม่มีงานที่มอบหมายให้คุณ':<>ไม่พบงาน <button onClick={reset}>ล้างตัวกรอง</button></>}</center>:view&&tab===0?<div className={current.some(t=>t.state===2)?'board':'board activeboard'}>{[0,1,3,2].filter(i=>i!==2||current.some(t=>t.state===2)).map(i=><div key={i}><h3>{i===2?'งานเดิมที่ยังไม่อนุมัติ':states[i]}</h3>{list.filter(t=>t.state===i).map(t=><div className="boardjob" key={t.id}><button onClick={()=>open('task',t)}>{title(t)}{who(t)}{due(t)}</button>{teamSend(t)}</div>)}</div>)}</div>:<div className={lead&&tab===0?'table teamtable':'table'}><div className="row head">{['ชื่องาน','ผู้รับผิดชอบ','สถานะ','ความสำคัญ','กำหนดส่ง','รายงาน',...(lead&&tab===0?['LINE']:[])].map(s=><span key={s}>{s}</span>)}</div>{list.map(t=><div className="row" key={t.id} onClick={()=>open(tab?'report':'task',t)}><button className="name">{title(t)}</button>{who(t)}<Status t={t}/>{prio(t)}{due(t)}<button className="report" title={'ออกรายงาน '+t.name} onClick={e=>{e.stopPropagation();open('report',t)}}><FileText/>{tab?'เปิดรายงาน':''}</button>{teamSend(t)}</div>)}</div>}</div>}
 {lead&&tab!==3&&tab!==5&&data.demo&&<footer>ข้อมูลตัวอย่าง <button onClick={()=>open('clear')}>ล้างข้อมูลทั้งหมดเพื่อเริ่มใช้งานจริง</button></footer>}</main>
</>}</Sidebar>
 {modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy&&modal!=='task')M('')}}><article key={modal} className={modal==='report'?'paper':modal==='task'?'editor':''} role="dialog"  aria-modal="true"><button className="close" disabled={busy} onClick={()=>{if(modal!=='task'||confirm('ปิดโดยไม่บันทึกการแก้ไขหรือไม่?'))M('')}} aria-label="ปิด"><X/></button>
 {modal==='report'?<><small>Teamflow / {code(item)} · ออกรายงานวันที่ {fmt(day())}</small><h2>รายงานผลการปฏิบัติงานและค่าบริการ</h2><h3>{item.name}</h3>{lead&&<WorkOrder saved={data.orderReports?.[item.id]} persist={rows=>saveBill(rows,'report')} revision={rev} key={item.id} task={item} people={people}/>}{lead&&item.state!==2&&<LineShare task={item} people={people}/>}<p>{kinds[item.kind]}<br/>สถานที่ {item.site||'—'} · เครื่องจักร / ระบบ {item.machine||'—'}<br/>วันที่ปฏิบัติงาน {item.worked?fmt(item.worked,true):'ยังไม่ระบุ'}</p><div className="details">{['ผู้รับผิดชอบ','สถานะ','ความสำคัญ','กำหนดส่ง','วันที่สร้างงาน','แก้ไขล่าสุด'].map((s,i)=><div key={s}><small>{s}</small>{[names(item),<Status t={item}/>,prio(item),due(item),fmt(item.created),fmt(item.updated)][i]}</div>)}</div>{item.desc&&<><h4>รายละเอียดงาน</h4><p>{item.desc}</p></>}<h4>สรุปผลการดำเนินงาน</h4><p>{item.note||'ยังไม่ได้บันทึก'}</p><h4>รายการปฏิบัติงานและภาพประกอบ</h4>{!item.steps?.length&&<p>ยังไม่มีรายการย่อย</p>}<Evidence t={item} fmt={fmt}><ClientBill key={item.id} rows={data.clientBills?.[item.id]||[]} editing={billing} edit={editBill} save={saveBill} busy={busy}/></Evidence>
 {!billing&&<details className="internalReview"><summary>{item.state===3?'รออนุมัติ · ตรวจรายชื่อ เวลา และอนุมัติจบงาน':item.state===2?'การอนุมัติจบงาน · สำหรับหัวหน้า':'ตรวจรายชื่อ แก้ไขเวลารายคน และส่งอนุมัติ'}</summary><Approval open={open} key={item.id} task={item} people={people} act={review} busy={busy}/></details>}
 {!billing&&<section>{item.state!==3&&!item.approval?.approvedAt&&<button onClick={()=>open('task',item)}>{lead?'แก้ไขงาน':'อัปเดตงาน'}</button>}<button onClick={csv}><Download/>CSV</button><Print/></section>}</>:['clear','delete','first'].includes(modal)?<><h2>{modal==='first'?'เพิ่มสมาชิกก่อนสร้างงาน':modal==='clear'?'ล้างข้อมูลทั้งหมด?':'ลบรายการนี้?'}</h2><p>{modal==='first'?'กรุณาเพิ่มผู้รับผิดชอบงานอย่างน้อยหนึ่งคน':modal==='clear'?'งานและสมาชิกทั้งหมด รวมถึงรายการที่เพิ่มเองจะถูกลบถาวร':item.name}</p><button className="primary" disabled={busy} onClick={()=>modal==='first'?open('member'):save(modal==='clear'?{people:[],tasks:[],next:1,demo:false}:item.kind!=null?{...data,tasks:tasks.filter(t=>t.id!==item.id)}:{...data,people:people.filter(p=>p.id!==item.id)})}>{modal==='first'?'เพิ่มสมาชิก':'ยืนยันการลบ'}</button></>:<div><h2>{modal==='task'?item.id?(lead?'แก้ไขงาน · ':'อัปเดตงาน · ')+code(item):'สร้างงานใหม่':item.id!=null?'แก้ไขสมาชิก':'เพิ่มสมาชิก'}</h2>
 {modal==='task'&&item.intakeRequest&&<div className="line-request"><b>รออนุมัติจากกลุ่ม {item.intakeRequest.label}</b><pre>{item.intakeRequest.message}</pre><small>เลือกผู้รับผิดชอบและตรวจกลุ่มปลายทางก่อนอนุมัติ ปิดฟอร์มเพื่อเก็บไว้ในคิว</small></div>}
 {modal==='task'&&lead&&!item.id&&!item.intakeRequest&&<OrderImport people={people} tasks={tasks} busy={busy} error={error}
 fill={task=>{I(task);refreshForm(n=>n+1);E('')}}
 commit={rows=>{const created=day();const batch=rows.map((t,i)=>({...t,id:data.next+i,created,updated:created}));return save({...data,next:data.next+batch.length,tasks:[...batch,...tasks]},rev,false)}}/>}
 <form key={formVersion} onSubmit={submit}><fieldset disabled={busy}>
 {modal==='task'&&lead&&item.id&&item.state!==2&&<LineShare task={tasks.find(t=>t.id===item.id)} people={people}/>}
 <label>{modal==='task'?'ชื่องาน':'ชื่อสมาชิก'}<input readOnly={!lead} name="name" required maxLength={100} defaultValue={item.name}/></label>
 {modal==='task'?<>{lead?<><Assignees item={item} people={people} change={I}/><TaskGroup task={item}/></>:item.teamSize>1&&<p className="teamhint">งานร่วมกัน {item.teamSize} คน · คนใดคนหนึ่งบันทึกผลและส่งงานแทนทีมได้ เวลาที่เพิ่มใหม่จะบันทึกให้ทั้งทีม</p>}{!lead&&item.workOrder?.bookingDate&&<p>จองวันที่ {item.workOrder.bookingDate} · {item.workOrder.period||'ทั้งวัน'}</p>}<div className="details"><label>กำหนดส่ง<input type="date" required readOnly={!lead} name="due" defaultValue={item.due}/></label><label>สถานะ<Select name="state" defaultValue={item.state}>{options(states.slice(0,item.state===2?3:2))}</Select></label><label>ความสำคัญ<Select disabled={!lead} name="priority" defaultValue={item.priority}>{options(priority)}</Select></label></div><label>ประเภทงาน<Select disabled={!lead} name="kind" value={item.kind} onChange={e=>{let kind=+e.target.value;I({...item,kind,steps:item.steps?.map(s=>!s.name&&!s.photos.length&&!s.note?step(kind):s)})}}>{[6,7,5,...(item.kind<5?[item.kind]:[])].map(i=><option key={i} value={i}>{kinds[i]}</option>)}</Select></label>{lead&&<OrderFields item={item} next={data.next} change={I}/>}<Field card={card} preferred={preferred} people={people} lead={lead} original={tasks.find(x=>x.id===item.id)} item={item} change={I} lock={B} error={E} busy={busy}/>{['desc','note'].map((k,i)=><label key={k}>{i?'ผลการทดสอบ / ข้อเสนอแนะ':'รายละเอียดงาน / การแก้ไข / อะไหล่ที่ใช้'}<textarea readOnly={!lead&&i===0} name={k} maxLength={4000} defaultValue={item[k]}/></label>)}</>:<><label>ตำแหน่ง<input name="role" defaultValue={item.role} maxLength={80}/></label>
 <label>เบอร์มือถือสำหรับเปิดงานจาก LINE<input name="phone" type="tel" inputMode="tel" autoComplete="off" maxLength={20} placeholder="08X XXX XXXX" defaultValue={item.phone||''}/><small>ใช้ตรวจเบอร์ของผู้รับงานเมื่อเปิดการ์ดในกลุ่ม LINE</small></label>
 <RateFields p={item}/><label>บัญชีที่ใช้รับงาน<Select name="accountId" defaultValue={item.accountId||''}><option value="">ยังไม่ผูกบัญชี</option>{item.accountId&&!directory.some(a=>a.uid===item.accountId)&&<option value={item.accountId}>บัญชีเดิม</option>}{directory.map(a=><option key={a.uid} value={a.uid} disabled={people.some(p=>p.id!==item.id&&p.accountId===a.uid)}>{a.firstName?a.firstName+' '+a.lastName+' · ':''}{a.email}{people.some(p=>p.id!==item.id&&p.accountId===a.uid)?' (ผูกแล้ว)':''}</option>)}</Select></label><p className="help">เลือกบัญชีที่ลงชื่อเข้าใช้แล้วเพื่อให้สมาชิกเห็นงานของตน หากยังไม่ผูกบัญชี เฉพาะหัวหน้าจะเห็นงานของชื่อนี้</p></>}
 {error&&<p className="redtext">{error}</p>}<section>{lead&&item.id!=null&&<button className="redtext" type="button" disabled={modal==='member'&&tasks.some(t=>assignees(t).includes(item.id)||t.absences?.some(a=>a.person===item.id)||t.logs?.some(l=>l.person===item.id))} title="ไม่สามารถลบสมาชิกที่มีงานหรือประวัติเวลาทำงาน" onClick={()=>open('delete',item)}><Trash2/>ลบ</button>}{lead&&modal==='task'&&item.id&&<button type="button" onClick={()=>{if(confirm('เปิดรายงานฉบับล่าสุดที่บันทึกไว้และละทิ้งการแก้ไขหรือไม่?'))open('report',tasks.find(x=>x.id===item.id))}}>ดูรายงาน / ส่งอนุมัติ</button>}<button disabled={busy} className={lead?'primary':''}><Check/>{item.intakeRequest?'อนุมัติและแจกงาน':'บันทึก'}</button>{!lead&&modal==='task'&&<button type="submit" value="submitJob" disabled={busy} className="primary"><ClipboardCheck/>บันทึกและส่งงาน</button>}</section></fieldset>{busy&&<p>กำลังประมวลผล กรุณารอสักครู่…</p>}</form></div>}{error&&!["task","member"].includes(modal)&&<p className="redtext">{error}</p>}</article></div>}</>
}
