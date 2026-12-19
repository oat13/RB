import {validateOrder} from '../../work-order.mjs'
import {save} from '../security/history'
import {validateGroups} from '../line/groups'
import {deliver} from '../line/deliver'
import {enforceReview} from '../../approval.mjs'
import {assignees} from '../../assignees.mjs'
import {protect} from '../../settlement.mjs'
import {normalize} from '../../labor.mjs'
import {assigned} from './scope'
import {fieldIdentity} from '../card/access'
import {mayUpdate} from './permissions'
import {env} from 'cloudflare:workers'
export async function GET(){
 const user=await fieldIdentity()
 if(!user)return new Response(null,{status:401})
 const row=await env.DB!.prepare("select revision,content from board where id=1").first<{revision:number,content:string}>()
 if(row&&user.level==='member')row.content=JSON.stringify(assigned(JSON.parse(row.content),user.uid,user.card))
 return Response.json({...(row||{revision:0}),level:user.level,email:user.email},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(r:Request){
 const user=await fieldIdentity()
 if(!user)return new Response(null,{status:401})
 if(!r.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:415})
 let {revision,content,scope,submitId,requestId}=await r.json() as any
 if(requestId!==undefined&&(user.level==='member'||typeof requestId!=='string'||!/^[a-f0-9]{64}$/.test(requestId)))return new Response(null,{status:403})
 if(scope!==(user.level==='member'?'assigned':'all'))return new Response(null,{status:403})
 if(!Number.isInteger(revision)||typeof content!=='string'||new TextEncoder().encode(content).length>1800000) return new Response(null,{status:400})
 const keys=(value:string):Set<string>=>new Set(JSON.parse(value).tasks.flatMap((t:any)=>(t.steps||[]).flatMap((s:any)=>s.photos.map((p:any)=>p.key))))

 const old=revision?await env.DB!.prepare("select content from board where id=1 and revision=?").bind(revision).first<string>('content'):null
 if(revision&&!old)return new Response(null,{status:409})
 if(submitId!==undefined&&(user.level!=='member'||!Number.isSafeInteger(submitId)))return new Response(null,{status:403})
 if(user.level==='member'){
 try{
 if(!old)return new Response(null,{status:403})
 const full=JSON.parse(old),visible=assigned(full,user.uid,user.card),incoming=JSON.parse(content)
 if(submitId!==undefined&&JSON.stringify(visible)===JSON.stringify(incoming)){
 if(!visible.tasks.some((t:any)=>t.id===submitId))return new Response(null,{status:403})
 content=old
 }else{
 if(!await mayUpdate(visible,incoming,user.uid))return new Response(null,{status:403})
 // Restore the server's complete board, replacing only the authorized task.
 const index=visible.tasks.findIndex((t:any,i:number)=>JSON.stringify(t)!==JSON.stringify(incoming.tasks[i]))
 const position=full.tasks.findIndex((t:any)=>t.id===visible.tasks[index].id&&assignees(t).includes(visible.tasks[index].owner))
 if(position<0||submitId!==undefined&&visible.tasks[index].id!==submitId)return new Response(null,{status:403})
 const previous=full.tasks[position]
 if(user.card&&incoming.tasks[index].costs?.length)return new Response(null,{status:403})
 const retained=(previous.logs||[]).filter((l:any)=>l.person!==visible.tasks[index].owner)
 if(retained.some((l:any)=>incoming.tasks[index].logs.some((x:any)=>x.id===l.id)))return new Response(null,{status:403})
 const {teamSize,sharedTimes,individualTimes,owner,logs,approval,...fields}=incoming.tasks[index]
 for(const l of previous.logs||[])if(l.individual&&l.person===visible.tasks[index].owner){
 const next=logs.find((x:any)=>x.id===l.id)
 if(!next||next.start!==l.start||next.end!==l.end||next.pause!==l.pause)return Response.json({error:'ช่วงเวลานี้หัวหน้าแก้ไขรายบุคคลแล้ว'}, {status:422})
 }
 full.tasks[position]={...previous,...fields,...(user.card?{costs:previous.costs||[]}:{}),logs:[...retained,...logs.map((l:any)=>({...l,person:visible.tasks[index].owner}))]}
 content=JSON.stringify(full)
 }
 if(new TextEncoder().encode(content).length>1800000)return new Response(null,{status:413})
 }catch{return new Response(null,{status:403})}
 }
 let board
 try{const prior=old?JSON.parse(old):null;board=JSON.parse(content);for(const t of board.tasks)validateOrder(t.workOrder);enforceReview(board,prior);if(user.level!=='member')await validateGroups(board,prior);board=normalize(board,prior);protect(board,prior)
 // Customer charges are managed separately from work logs and approval totals.
 delete board.orderReports
 if(prior?.orderReports)board.orderReports=Object.fromEntries(board.tasks.filter((t:any)=>prior.orderReports[t.id]).map((t:any)=>[t.id,prior.orderReports[t.id]]))
 delete board.clientBills
 if(prior?.clientBills)board.clientBills=Object.fromEntries(board.tasks.filter((t:any)=>prior.clientBills[t.id]).map((t:any)=>[t.id,prior.clientBills[t.id]]))
 if(submitId!==undefined){
 const task=board.tasks.find((t:any)=>t.id===submitId)
 if(!task||![0,1].includes(task.state))throw Error('ใบงานนี้ส่งแล้วหรือปิดงานแล้ว')
 if(task.logs?.some((l:any)=>!l.end))throw Error('ยังมีช่วงเวลาที่ไม่ได้กดสิ้นสุด กรุณาบันทึกเวลาสิ้นสุดก่อนส่งงาน')
 task.state=3
 task.approval={sentAt:Date.now(),sender:user.email}
 }
 content=JSON.stringify(board)}
 catch(e){return Response.json({error:e instanceof Error?e.message:'ตรวจสอบเวลาทำงานอีกครั้ง'},{status:422})}
 if(new TextEncoder().encode(content).length>1800000)return new Response(null,{status:413})
 const links=board.people.map((p:any)=>p.accountId).filter(Boolean)
 if(new Set(links).size!==links.length)return new Response(null,{status:400})
 const keep=keys(content)
 const db=env.DB!
 let update=user.card?env.DB!.prepare('update board set content=?,revision=revision+1 where id=1 and revision=? and exists(select 1 from job_cards where task=? and code=? and expires>?)').bind(content,revision,user.card.task,user.card.code,Date.now()):revision===0?env.DB!.prepare("insert or ignore into board values(1,1,?)").bind(content):env.DB!.prepare("update board set content=?,revision=revision+1 where id=1 and revision=?").bind(content,revision)
 const tail:D1PreparedStatement[]=[]
 if(requestId){
 const prior=old?JSON.parse(old):null
 const task=board.tasks[0]
 if(!prior||!task||task.id!==prior.next||board.next!==prior.next+1||board.tasks.length!==prior.tasks.length+1||!task.name?.trim()||!task.steps?.length||!task.due||![0,1].includes(task.state))return Response.json({error:'กรุณาตรวจสอบใบงานและข้อมูลทีมก่อนอนุมัติ'},{status:422})
 update=db.prepare("UPDATE board SET content=?,revision=revision+1 WHERE id=1 AND revision=? AND EXISTS(SELECT 1 FROM line_requests WHERE id=? AND status='pending')").bind(content,revision,requestId)
 tail.push(db.prepare("UPDATE line_requests SET status='approved',task=?,actor=?,decided=? WHERE id=? AND status='pending' AND changes()=1").bind(task.id,user.email,Date.now(),requestId))
 }
 const result=await save(update,user.card?'LINE #'+user.card.person:user.email,requestId?'อนุมัติคำสั่งงาน LINE':submitId?'ส่งงาน':'บันทึกงาน',revision,old,board,requestId?{requestId,task:board.tasks[0].id}:{},tail)
 if(result.meta.changes&&old){
 if(board.demo===false&&JSON.parse(old).demo===true&&!board.tasks.length&&!board.people.length){
 const slips=(JSON.parse(old).payments||[]).filter((p:any)=>p.slip).map((p:any)=>'payroll/'+p.slip)
 if(slips.length)await env.BUCKET?.delete(slips).catch(()=>console.error('Slip cleanup failed'))
 }
 const removed=[...keys(old)].filter(key=>!keep.has(key)&&/^[a-f0-9-]{36}$/.test(key)).map(key=>'evidence/'+key)
 for(let i=0;i<removed.length;i+=500)await env.BUCKET?.delete(removed.slice(i,i+500)).catch(()=>console.error('Evidence cleanup failed'))
 }
 if(!result.meta.changes)return new Response(null,{status:409})
 const line=user.level==='member'?'':await deliver(board,old?JSON.parse(old):null,revision+1).catch(()=>'บันทึกงานแล้ว · ตรวจสอบการส่งในกลุ่ม LINE')
 return Response.json({line,board:user.level==='member'?assigned(board,user.uid,user.card):board},{headers:{'Cache-Control':'private, no-store'}})
}
