"use client"
import {apiFetch} from './session'
import {Review} from './receipt'
import {useEffect,useState,useRef} from 'react'
import {CheckCircle2,Wallet,ReceiptText,RefreshCw,Clock3,FileText,FileSpreadsheet} from 'lucide-react'
import {cash,duration,stamp} from './labor.mjs'

const date=v=>v.slice(0,10).split('-').reverse().join('/')
const month=s=>s.slice(0,8)+'01'
function reportFor(d,from,to){
 const rows=[...d.rows].reverse()
 const sum={mins:d.mins,amount:d.received+d.due+d.pending,pending:d.pending,settled:d.received,due:d.due,missing:d.missing,
 status:d.due?(d.received?'รับบางส่วน':'ยังไม่ได้รับ'):d.pending?'รออนุมัติ':d.received?'ได้รับแล้ว':'ไม่มียอดจ่าย'}
 const g={p:{name:d.name},rows,count:new Set(rows.map(l=>l.code)).size,sum}
 return {personal:true,groups:[g],sum,count:rows.length,who:d.name,demo:d.demo,
 from,to,period:date(from)+' – '+date(to)}
}
export default function MyPay({revision}){
 const proofs=useRef(new Map())
 const today=stamp().slice(0,10)
 const [from,F]=useState(null),[to,T]=useState(today)
 const [result,setData]=useState(null),[error,setError]=useState(false),[refresh,reload]=useState(0)
 const [busy,B]=useState(''),[problem,E]=useState('')
 const valid=!!(to&&(from===null||from&&from<=to))
 const key=[from,to,revision,refresh].join('|')
 const data=result?.key===key?result.value:null
 const start=from??data?.rows?.at(-1)?.start.slice(0,10)??month(today)
 const report=data?.linked?reportFor(data,start,to):null
 function range(s){
 if(s==='all'){F(null);T(today)}
 if(s==='month'){F(month(today));T(today)}
 if(s==='last'){const end=new Date(Date.parse(month(today))-86400000).toISOString().slice(0,10);F(month(end));T(end)}
 }
 useEffect(()=>{
 let active=true
 const controller=new AbortController()
 function clear(){if(active)setData(null)}
 function focus(){if(active&&!document.hidden)reload(n=>n+1)}
 function visibility(){if(document.hidden)clear();else focus()}
 clear();setError(false);E('')
 if(valid)apiFetch('/api/my-pay?'+new URLSearchParams({from:from??'',to}),{cache:'no-store',signal:controller.signal})
 .then(r=>{if(!r.ok)throw Error();return r.json()})
 .then(value=>{if(active&&!document.hidden)setData({key,value})})
 .catch(()=>{if(active){clear();setError(true)}})
 window.addEventListener('pageshow',focus)
 document.addEventListener('visibilitychange',visibility)
 return ()=>{active=false;controller.abort();window.removeEventListener('pageshow',focus);document.removeEventListener('visibilitychange',visibility)}
 },[key,valid])
 async function download(type){
 if(!report?.count||busy)return
 B(type);E('')
 try{
 const {exportReport}=await import('./pay-export')
 await exportReport(type,report)
 }catch{E('สร้างไฟล์ไม่ได้ กรุณาลองอีกครั้ง')}finally{B('')}
 }
 return <div className="mypay">
 <div className="line"><b>{data?.name||'สรุปค่าแรงส่วนตัว'}</b><button disabled={!!busy} onClick={()=>reload(n=>n+1)}><RefreshCw size={16}/>อัปเดตยอด</button></div>
 <article className="self-filter">
 <div className="self-dates">
 <label>วันที่เริ่มต้น<input type="date" value={start} disabled={!!busy} onChange={e=>F(e.target.value)}/></label>
 <label>ถึงวันที่<input type="date" value={to} disabled={!!busy} onChange={e=>{if(from===null)F(start);T(e.target.value)}}/></label>
 </div>
 <div className="presets">{[['month','เดือนนี้'],['last','เดือนก่อน'],['all','ทุกช่วงเวลา']].map(([k,v])=><button disabled={!!busy} key={k} onClick={()=>range(k)}>{v}</button>)}</div>
 <small>นับตามวันที่เริ่มงานในไทย รวมวันแรกและวันสุดท้าย</small>
 <div className="self-files">{['PDF','Excel'].map(type=><button key={type} className={type==='PDF'?'primary':'excel'} disabled={!valid||!!busy||!report?.count} onClick={()=>download(type)}>{type==='PDF'?<FileText/>:<FileSpreadsheet/>}{busy===type?'กำลังสร้าง…':type}</button>)}</div>
 {problem&&<p role="alert" className="redtext">{problem}</p>}
 </article>
 {!valid?<p role="alert" className="redtext">กรุณาเลือกวันที่เริ่มต้นไม่เกินวันสิ้นสุด</p>:error?<article role="alert">โหลดข้อมูลค่าแรงไม่ได้ กรุณาลองอีกครั้ง</article>:!data?<p role="status">กำลังตรวจสอบยอด…</p>:!data.linked?<article>ยังไม่มีชื่อผู้รับงานที่ผูกกับบัญชีนี้ กรุณาติดต่อหัวหน้าทีม</article>:!report.count?<article>ไม่พบเวลาทำงานในช่วงที่เลือก ลองเลือก “ทุกช่วงเวลา”</article>:<>
 <div className="myamounts">
 <article className="credited"><span><CheckCircle2 size={18}/>ได้รับแล้ว</span><b>{cash(data.received)} <em>บาท</em></b></article>
 <article className="pendingpay"><span><Clock3 size={18}/>รออนุมัติ</span><b>{cash(data.pending)} <em>บาท</em></b></article>
 <article className="outstanding"><span><Wallet size={18}/>ค้างจ่าย</span><b>{cash(data.due)} <em>บาท</em></b></article>
 </div>
 <div className="line mytotal"><span>ค่าแรงรวมทุกสถานะ</span><b>{cash(report.sum.amount)} บาท</b></div>
 <div className="line mytotal"><span>{report.groups[0].count} งาน · {report.count} ช่วง</span><b>สุทธิ {duration(data.mins)}</b></div>
 {data.missing>0&&<p className="paywarn">ยังไม่รวมค่าแรง {data.missing} ช่วงที่ยังไม่สิ้นสุดหรือยังไม่ได้กำหนดอัตราค่าแรง</p>}
 <article><h3><Clock3 size={20}/>รายละเอียดงาน</h3>
 {data.rows.map((l,i)=><div className="myshift" key={i}>
 <div className="line"><b>{l.name}</b><b>{l.reason||cash(l.amount)+' บาท'}</b></div>
 <small>{[l.code,l.location].filter(Boolean).join(' · ')}</small>
 {l.detail&&<details><summary>รายละเอียดและผลการทำงาน</summary>{l.detail}</details>}
 <div>{date(l.start)} · {l.start.slice(11)} – {l.end?(date(l.start)!==date(l.end)?date(l.end)+' ':'')+l.end.slice(11):'ยังไม่สิ้นสุด'}</div>
 <div className="line"><small>พัก {l.pause} นาที{l.end?' · สุทธิ '+duration(l.mins):''}</small>
 {!l.reason&&l.amount>0&&<span className={'paidmark '+(l.payment?'settled':l.pending?'pendingpay':'owing')}>{l.payment?'รับแล้ว '+date(l.payment.date):l.pending?'รออนุมัติ':'ค้างจ่าย'}</span>}</div>
 </div>)}</article>
 <article><h3><ReceiptText size={20}/>ประวัติรับเงินของงานในช่วงนี้</h3>
 {data.payments.length===0?<p>ยังไม่มีรายการจ่ายเงิน</p>:data.payments.map((p,i)=><div className="mytransfer" key={p.slipId||i}>
 <div className="line"><b>จ่ายวันที่ {date(p.date)}</b><b>{cash(p.portion)} บาท</b></div>
 <small>งวด {date(p.from)} – {date(p.to)}</small>
 {p.portion!==p.amount&&<small>ยอดโอนทั้งรายการ {cash(p.amount)} บาท นับเฉพาะส่วนที่ตรงกับช่วงที่เลือก</small>}
 {p.items?.length>0&&<details className="paidjobs"><summary>ใบงานที่จ่ายในรายการนี้ ({p.items.length})</summary>{p.items.map(j=><small key={j.code}>{j.code} · {j.name} · {cash(j.amount)} บาท</small>)}</details>}
 <Review payment={p} proofs={proofs} onSaved={()=>reload(n=>n+1)}/></div>)}
 </article>
 <small>ยอดได้รับแล้วอ้างอิงรายการที่หัวหน้าบันทึกการจ่ายและยังไม่ถูกยกเลิก</small>
 </>}
 </div>
}
