"use client"
import {useState,useEffect} from 'react'
import {apiFetch} from './session'

export function Photo({url,alt}){
 const [src,set]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>{
 if(!url.startsWith('/api/'))return
 let active=true,local
 apiFetch(url).then(async r=>{
 if(!r.ok||r.headers.get('content-type')!=='image/jpeg')throw Error()
 const blob=await r.blob()
 if(active){local=URL.createObjectURL(blob);set(local)}
 }).catch(()=>{if(active)fail(true)})
 return ()=>{active=false;if(local)URL.revokeObjectURL(local)}
 },[url])
 const current=url.startsWith('/api/')?src:url
 if(failed)return <small role="alert">โหลดรูปไม่ได้</small>
 return <a href={current||undefined} target="_blank" rel="noreferrer"><img src={current||undefined} alt={alt}/></a>
}
export function Slip({url,children}){
 const [error,show]=useState(false)
 async function view(){
 const tab=window.open('about:blank','_blank')
 if(tab)tab.opener=null
 try{
 const res=await apiFetch(url)
 if(!res.ok)throw Error()
 const blob=await res.blob()
 if(!['application/pdf','image/jpeg','image/png'].includes(blob.type))throw Error()
 const src=URL.createObjectURL(blob)
 if(tab)tab.location.replace(src)
 else{const a=document.createElement('a');a.href=src;a.download='Teamflow-slip.'+blob.type.split('/')[1];a.click()}
 setTimeout(()=>URL.revokeObjectURL(src),120000)
 show(false)
 }catch{tab?.close();show(true)}
 }
 return <><button type="button" className="slipopen" onClick={view}>{children}</button>{error&&<small>เปิดสลิปไม่ได้ กรุณาเข้าสู่ระบบใหม่</small>}</>
}
