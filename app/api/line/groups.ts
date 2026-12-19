import {env} from 'cloudflare:workers'
import {config,type Config} from './client'

export type Group={key:string,gid:string,label:string,legacy:number}
export const groups=async()=> (await env.DB!.prepare('SELECT * FROM line_groups ORDER BY label,key').all<Group>()).results
export const newKey=()=>crypto.randomUUID().replaceAll('-','')
export const publicGroups=(items:Group[])=>items.map(({key,label})=>({key,label}))
export async function settings(){
 const c=await config(),items=c?await groups():[]
 return {connected:!!c,enabled:!!c?.enabled,groups:publicGroups(items),primary:items.find(x=>x.gid===c?.gid)?.key||'',legacy:items.find(x=>x.legacy)?.key||''}
}
export function selected(c:Config|null,items:Group[],task:any){
 if(!c?.enabled)return null
 const match=items.find(x=>task.lineGroup===undefined?x.legacy:x.key===task.lineGroup)
 return match?{...c,label:match.label,gid:match.gid,groupKey:match.key}:null
}
export async function validateGroups(board:any,previous:any){
 const prior=new Map<number,any>((previous?.tasks||[]).map((t:any)=>[t.id,t]))
 const changed=board.tasks.filter((t:any)=>!prior.has(t.id)||t.lineGroup!==prior.get(t.id)?.lineGroup)
 if(!changed.length)return
 const {groups,primary,enabled}=await settings()
 for(const t of changed){
 if(t.lineGroup===undefined){
 if(prior.has(t.id))throw Error('กรุณาเลือกกลุ่ม LINE อีกครั้ง')
 t.lineGroup=enabled?primary:''
 }
 if(t.lineGroup!==''&&!groups.some(x=>x.key===t.lineGroup))throw Error('กลุ่ม LINE ถูกยกเลิกแล้ว กรุณาเลือกกลุ่มอื่นหรือเลือกไม่ส่ง')
 }
}
