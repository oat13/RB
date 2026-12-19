"use client"
import {useEffect,useState} from 'react'
import {apiFetch} from '../session'
import Entrance from '../entrance'
export default function Shared(){
 const [url,set]=useState(''),[status,show]=useState('กำลังเปิด Work Order…')
 useEffect(()=>{
 let active=true,link
 async function open(){
 const r=await apiFetch('/api/work-order?id='+encodeURIComponent(location.hash.slice(1)))
 if(!active)return
 if(r.status===401)return show('signin')
 if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))return show('ลิงก์หมดอายุ หรือบัญชีนี้ไม่มีสิทธิ์เปิดรายงาน')
 const file=await r.blob()
 if(active){link=URL.createObjectURL(file);set(link)}
 }
 open().catch(()=>show('เปิดรายงานไม่ได้ กรุณาโหลดหน้าใหม่'))
 return ()=>{active=false;if(link)URL.revokeObjectURL(link)}
 },[])
 if(status==='signin')return <Entrance error="signin"/>
 return <main className="wo-reader"><h2>Work Order</h2>{url?<><a href={url} download="Work Order.pdf">ดาวน์โหลด PDF</a><iframe title="Work Order" src={url}/></>:<p>{status}</p>}<a href="/">กลับ Teamflow</a></main>
}
