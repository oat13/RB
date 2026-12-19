"use client"
import {useState,useEffect} from 'react'
export default function PrivateCopy({value,label}){
 const [status,set]=useState('')
 useEffect(()=>{set('')},[value])
 async function copy(){
 try{
 await navigator.clipboard.writeText(value)
 set('คัดลอกแล้ว · วางในที่ปลอดภัย แล้วล้างคลิปบอร์ด')
 }catch{set('คัดลอกไม่ได้ โปรดอนุญาตการใช้คลิปบอร์ดในเบราว์เซอร์')}
 }
 return <span style={{display:'block',marginBlock:8}}><button type="button" onClick={copy}>{label}</button>{status&&<small role="status" style={{display:'block'}}>{status}</small>}</span>
}
export function useTemporaryCopy(){
 const [item,set]=useState(null)
 useEffect(()=>{
 if(!item)return
 const clear=()=>set(null)
 const timer=setTimeout(clear,60000)
 const hide=()=>{if(document.hidden)clear()}
 document.addEventListener('visibilitychange',hide)
 return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)}
 },[item])
 return [item&&<PrivateCopy {...item}/>,set]
}
