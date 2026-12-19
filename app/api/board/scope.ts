import {assignees} from '../../assignees.mjs'
import {approved} from '../../settlement.mjs'
import {viewLog} from '../../labor.mjs'
import {env} from 'cloudflare:workers'

// Unlinked names never grant access. Only a signed-in account ID can match.
export function assigned(board:any,uid:string,card?:{task:number,person:number}|null){
 const people=board.people.filter((p:any)=>card?p.id===card.person:p.accountId===uid).map(({id,name,role}:any)=>({id,name,role}))
 const owners=new Set(people.map((p:any)=>p.id))
 const completed=card?[]:board.tasks.filter((t:any)=>approved(t)&&assignees(t).some((id:number)=>owners.has(id)))
 .map((t:any)=>({id:t.id,name:t.name,site:t.site,approvedAt:t.approval.approvedAt}))
 .sort((a:any,b:any)=>b.approvedAt-a.approvedAt)
 return {people,...(card?{}:{completed}),tasks:board.tasks.flatMap((t:any)=>{
 const ids=assignees(t),self=ids.find((id:number)=>owners.has(id))
 if(self===undefined||t.state===2||card&&t.id!==card.task)return []
 const {owners:privateIds,approval,absences,lineGroup,...task}=t
 return [{...task,...(card?{costs:[]}:{}),...(approval?{approval:{sentAt:approval.sentAt,reason:approval.reason}}:{}),owner:self,teamSize:ids.length,individualTimes:(t.logs||[]).filter((l:any)=>l.person===self&&l.individual).map((l:any)=>l.id),sharedTimes:(t.logs||[]).filter((l:any)=>l.person===self&&l.teamKey).map((l:any)=>l.id),logs:(t.logs||[]).filter((l:any)=>l.person===self).map(viewLog)}]
 }),next:1}
}
export async function myTasks(uid:string,card?:{task:number,person:number}|null){
 const content=await env.DB!.prepare('select content from board where id=1').first<string>('content')
 return content?assigned(JSON.parse(content),uid,card).tasks:[]
}
