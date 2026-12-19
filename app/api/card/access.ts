import {env} from 'cloudflare:workers'
import {digest,identity,sessionKey} from '../access/identity'
import {assignees} from '../../assignees.mjs'
import {phone} from '../../phone.mjs'
export type Card={task:number,code:string,team:string,expires:number}
export function roster(board:any,t:any){
 return assignees(t).map((id:number)=>board.people.find((p:any)=>p.id===id)).filter((p:any)=>p&&phone(p.phone))
}
export async function signature(board:any,t:any){
 return digest(JSON.stringify([board.demo,t.id,t.created,t.name,assignees(t),roster(board,t).map((p:any)=>[p.id,p.name,phone(p.phone)])]))
}
export async function available(code:string){
 if(!/^[0-9a-f]{48}$/.test(code))return null
 const db=env.DB!
 const card=await db.prepare('SELECT * FROM job_cards WHERE code=? AND expires>?').bind(code,Date.now()).first<Card>()
 if(!card)return null
 const raw=await db.prepare('SELECT content FROM board WHERE id=1').first<string>('content')
 if(!raw)return null
 const board=JSON.parse(raw),task=board.tasks.find((t:any)=>t.id===card.task)
 if(!task||task.state===2||card.team!==await signature(board,task))return null
 return {card,task,people:roster(board,task)}
}
// Only the board and evidence endpoints accept a task-scoped session.
export async function fieldIdentity(){
 const token=await sessionKey()
 if(!token.startsWith('card.')){
 const user=await identity()
 return user?{...user,card:null}:null
 }
 if(!/^card\.v3\.[0-9a-f]{64}$/.test(token))return null
 const uid=await env.DB!.prepare('SELECT uid FROM sessions WHERE digest=? AND expires>?').bind(await digest(token),Date.now()).first<string>('uid')
 if(!uid||!uid.startsWith('card:'))return null
 const [,code,id]=uid.split(':')
 const match=await available(code)
 const p=match?.people.find((x:any)=>String(x.id)===id)
 if(!match||!p)return null
 return {uid,level:'member' as const,email:p.name,card:{...match.card,person:p.id}}
}
