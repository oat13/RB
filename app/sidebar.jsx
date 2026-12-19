import {useState,useEffect,useRef} from 'react'
import {Layers,PanelLeftClose,Menu,LogOut} from 'lucide-react'
import {logout} from './session'

export default function Sidebar({card,account,items,current,select,busy,children}){
 const [hidden,hide]=useState(false)
 const [mobile,setMobile]=useState(false)
 const drawer=useRef(null)
 const opener=useRef(null)
 useEffect(()=>{
  if(card)return
  const media=window.matchMedia('(max-width: 1050px)')
  const resize=()=>setMobile(media.matches)
  resize()
  media.addEventListener('change',resize)
  try{hide(localStorage.getItem('teamflow.menu.hidden')==='1')}catch{}
  return ()=>media.removeEventListener('change',resize)
 },[card])
 if(card)return children
 function toggle(value){
  if(mobile){
   if(value)drawer.current.close()
   else drawer.current.showModal()
   return
  }
  hide(value)
  try{localStorage.setItem('teamflow.menu.hidden',value?'1':'0')}catch{}
  requestAnimationFrame(()=>value?opener.current?.focus():document.getElementById('hide-menu')?.focus())
 }
 const role=account.level==='owner'?'หัวหน้า · เจ้าของ':account.level==='member'?'สมาชิกทั่วไป':'หัวหน้า'
 const menu=<nav className="team-nav" id="team-menu" aria-label="เมนูหลัก">
  <div className="team-brand"><Layers size={23}/>Teamflow<button id="hide-menu" aria-label="ซ่อนเมนู" title="ซ่อนเมนู" onClick={()=>toggle(true)}><PanelLeftClose size={21}/></button></div>
  <div className="team-links">{items.map(([Icon,key,label])=>
   <button key={String(key)} aria-current={current===key?'page':undefined} disabled={busy} onClick={()=>{
    select(key)
    if(mobile)toggle(true)
    window.scrollTo(0,0)
   }}><Icon size={20}/>{label}</button>)}</div>
  <div className="team-profile"><b>{role}</b><small>{account.email}</small>
   <button onClick={logout}><LogOut size={18}/>ออกจากระบบ</button>
  </div>
 </nav>
 return <div className={'team-layout'+(mobile||hidden?' compact':'')}>
  {mobile?<dialog ref={drawer} className="team-drawer" aria-label="เมนูหลัก" onClick={e=>{if(e.target===e.currentTarget)toggle(true)}}>{menu}</dialog>:!hidden&&menu}
  {(mobile||hidden)&&<div className="team-strip"><button ref={opener} onClick={()=>toggle(false)} aria-label="เปิดเมนู" title="เปิดเมนู" aria-haspopup={mobile?'dialog':undefined}><Menu size={23}/></button>Teamflow</div>}
  {children}
 </div>
}
