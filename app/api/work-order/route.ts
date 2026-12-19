import {sendImages} from './images'
import {env} from 'cloudflare:workers'
import {identity,digest,hex} from '../access/identity'
import {config,unseal,pushMessages} from '../line/client'
import {groups} from '../line/groups'
import {mediaType} from '../security/upload.mjs'
import {assignees} from '../../assignees.mjs'

const fail=(status:number,error:string)=>Response.json({error},{status})
const day=86400000
const prefix='work-orders/'
const valid=/^\d{13}-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
async function boardData(){
 const row=await env.DB!.prepare('SELECT content,revision FROM board WHERE id=1').first<{content:string,revision:number}>()
 return row?{...JSON.parse(row.content),revision:row.revision}:null
}
async function clean(){
 const {objects}=await env.BUCKET!.list({prefix,limit:50})
 const stale=objects.filter(o=>Number(o.key.slice(prefix.length,prefix.length+13))+7*day<Date.now())
 if(stale.length)await env.BUCKET!.delete(stale.map(o=>o.key))
}
async function download(ticket:string){
 const missing=()=>new Response(null,{status:404})
 if(!/^\d{13}-[a-f0-9]{64}\.pdf$/.test(ticket)||Number(ticket.slice(0,13))+7*day<=Date.now())return missing()
 const file=await env.BUCKET!.get(prefix+ticket)
 const meta=file?.customMetadata
 if(!file||meta?.access!=='line-download')return missing()
 const board=await boardData()
 if(!board?.tasks.some((t:any)=>String(t.id)===meta.task))return missing()
 return new Response(file.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Work-Order-'+meta.task.padStart(5,'0')+'.pdf"','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"sandbox; default-src 'none'"}})
}
export async function GET(req:Request){
 if(!env.BUCKET)return fail(503,'ยังไม่เปิดพื้นที่จัดเก็บรายงาน กรุณาดาวน์โหลด PDF')
 const ticket=new URL(req.url).searchParams.get('download')
 if(ticket!==null)return download(ticket)
 const user=await identity()
 if(!user)return new Response(null,{status:401})
 const id=new URL(req.url).searchParams.get('id')||''
 const gone=()=>new Response(null,{status:404})
 if(!valid.test(id)||Number(id.slice(0,13))+7*day<Date.now())return gone()
 const file=await env.BUCKET!.get(prefix+id)
 const meta=file?.customMetadata
 if(!file||!meta)return gone()
 const board=await boardData()
 const task=board?.tasks.find((t:any)=>String(t.id)===meta.task)
 if(!task||user.level==='member'&&!board.people.some((p:any)=>p.accountId===user.uid&&assignees(task).includes(p.id)&&JSON.parse(meta.people).includes(p.id)))return gone()
 return new Response(file.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Work-Order-'+task.id+'.pdf"','Cache-Control':'private, no-store'}})
}
export async function POST(req:Request){
 if(!env.BUCKET)return fail(503,'ยังไม่เปิดพื้นที่จัดเก็บรายงาน กรุณาดาวน์โหลด PDF')
 const user=await identity()
 if(!user||user.level==='member'||req.headers.get('x-teamflow')!=='work-order')return fail(403,'ไม่มีสิทธิ์ส่งรายงาน')
 const params=new URL(req.url).searchParams,id=params.get('id')||''
 const age=Date.now()-Number(id.slice(0,13))
 if(!valid.test(id)||age< -300000||age>day)return fail(400,'กรุณาสร้างตัวอย่างใหม่และตรวจเวลาของอุปกรณ์')
 const board=await boardData()
 const task=board?.tasks.find((t:any)=>String(t.id)===params.get('task'))
 if(!task||String(board.revision)!==params.get('revision'))return fail(409,'ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่และตรวจตัวอย่างอีกครั้ง')
 const c=await config(),group=(await groups()).find(g=>g.key===params.get('group')&&g.label===params.get('label'))
 if(!c?.enabled||!group)return fail(409,'กลุ่มหรือการตั้งค่า LINE เปลี่ยนแล้ว กรุณาเปิดรายงานใหม่')
 if(params.get('mode')==='images')return sendImages(req,id,group,c.sealed)
 const size=Number(req.headers.get('content-length'))
 if(req.headers.get('content-type')!=='application/pdf'||!size||size>24000000)return fail(413,'ส่งได้เฉพาะ PDF ไม่เกิน 24 MB')
 const bytes=new Uint8Array(await req.arrayBuffer())
 if(bytes.length!==size||mediaType(bytes)!=='application/pdf')return fail(400,'กรุณาตรวจไฟล์ PDF')
 const {token}=await unseal(c.sealed)
 const fingerprint=await digest(JSON.stringify([user.uid,group.gid,task.id,hex(await crypto.subtle.digest('SHA-256',bytes))]))
 if(params.get('mode')==='intro'){
 let customer=''
 try{customer=decodeURIComponent(req.headers.get('x-work-customer')||'').trim()}catch{}
 if(!customer||customer.length>160||/[\u0000-\u001f\u007f]/.test(customer))return fail(400,'กรุณาระบุชื่อลูกค้า')
 const signingKey=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.INVITE_SIGNING_KEY!),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const proof=hex(await crypto.subtle.sign('HMAC',signingKey,new TextEncoder().encode(JSON.stringify(['work-order-download',id,fingerprint,customer]))))
 const ticket=id.slice(0,14)+proof+'.pdf'
 await env.BUCKET!.put(prefix+ticket,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{access:'line-download',task:String(task.id)}})
 const url='https://rb.oat-anuchai13.workers.dev/api/work-order?download='+ticket
 const text=['Work Order','ชื่องาน  '+task.name,'ลูกค้า  '+customer,'','ดาวน์โหลด PDF ได้โดยไม่ต้องเข้าสู่ระบบ (7 วัน)',url].join('\n')
 const status=await pushMessages(token,group.gid,[{type:'text',text}],id.slice(14))
 await clean().catch(()=>{})
 if(status!=='sent')return fail(502,status==='unknown'?'ยังยืนยันการส่งลิงก์ไม่ได้ กรุณาลองอีกครั้งด้วยตัวอย่างเดิม':'LINE ไม่รับข้อความ กรุณาตรวจสอบบอตและกลุ่ม')
 return Response.json({sent:true})
 }
 const key=prefix+id
 const stored=await env.BUCKET!.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{task:String(task.id),people:JSON.stringify(assignees(task)),fingerprint}})
 if(!stored&&(await env.BUCKET!.head(key))?.customMetadata?.fingerprint!==fingerprint)return fail(409,'กรุณาตรวจตัวอย่างใหม่')
 const uri='https://rb.oat-anuchai13.workers.dev/work-order-view#'+id
 const msg={type:'flex',altText:'Work Order · '+task.name.slice(0,100),contents:{type:'bubble',body:{type:'box',layout:'vertical',spacing:'md',contents:[
 {type:'text',text:'WORK ORDER  /  PDF',weight:'bold',size:'sm',color:'#105988'},
 {type:'text',text:task.name,weight:'bold',wrap:true,color:'#142F56',size:'xl'},
 {type:'text',text:'สำหรับหัวหน้าและผู้รับงาน • เข้าสู่ระบบเพื่อเปิดภายใน 7 วัน',wrap:true,size:'sm',color:'#526784'},
 {type:'button',style:'primary',color:'#105988',action:{type:'uri',label:'เปิด Work Order',uri}}]}}}
 const status=await pushMessages(token,group.gid,[msg],id.slice(14))
 if(status!=='sent')return fail(502,status==='unknown'?'ยังยืนยันผลไม่ได้ ลองส่งซ้ำด้วยตัวอย่างเดิม':'LINE ไม่รับข้อความ กรุณาตรวจสอบบอตและกลุ่ม')
 await clean().catch(()=>{})
 return Response.json({sent:true})
}
