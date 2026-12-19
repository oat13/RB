import {groups,selected} from './groups'
import {env} from 'cloudflare:workers'
import {assignees} from '../../assignees.mjs'
import {hex,digest} from '../access/identity'
import {roster,signature} from '../card/access'
import {config,unseal,push,type Config} from './client'
function ids(t:any){return [...assignees(t)].sort().join(',')}
export async function deliver(board:any,previous:any,revision:number){
 const prior=new Map<number,any>((previous?.tasks||[]).map((t:any)=>[t.id,t]))
 const db=env.DB!
 const gained=board.people.some((p:any)=>p.phone&&!previous?.people.some((a:any)=>a.id===p.id&&a.phone))
 const waiting=new Set(gained?(await db.prepare("SELECT task FROM line_delivery WHERE status IN ('phone','partial')").all<{task:number}>()).results.map(row=>row.task):[])
 const jobs=board.tasks.filter((t:any)=>{
 if(t.state!==0&&t.state!==1)return false
 if(!assignees(t).some((id:number)=>board.people.some((p:any)=>p.id===id)))return false
 const before=prior.get(t.id)
 if(!before)return !(board.demo&&t.id<=6)
 return t.lineGroup!==before.lineGroup||ids(t)!==ids(before)||waiting.has(t.id)&&roster(board,t).length>roster(previous,before).length
 })
 if(!jobs.length)return ''
 const c=await config(),items=await groups()
 const results=[]
 for(const t of jobs){
 const target=selected(c,items,t)
 const before=prior.get(t.id)
 if(before&&before.lineGroup!==t.lineGroup){
 await db.batch([db.prepare('DELETE FROM job_cards WHERE task=? AND EXISTS(SELECT 1 FROM board WHERE revision=?)').bind(t.id,revision),
 db.prepare('DELETE FROM line_delivery WHERE task=? AND revision<?').bind(t.id,revision)])
 }
 if(!target){
 if(t.lineGroup)results.push('ไม่ได้ส่ง LINE · กรุณาตรวจสอบกลุ่มและการเปิดส่ง')
 continue
 }
 const {token}=await unseal(target.sealed)
 const result=await sendCard(board,t,revision,target,token)
 if(result)results.push(result)
 }
 return results.length?'บันทึกงานแล้ว · '+results.join(' / '):''
}
export const destination=(c:Config)=>digest(JSON.stringify([c.gid,c.label,c.groupKey]))
export async function sendCard(board:any,t:any,revision:number,c:Config,token:string,manual?:{previous:string,code?:string,expires?:number}){
 if(!c.gid)return null
 const db=env.DB!
 const who=roster(board,t)
 const team=await signature(board,t),now=Date.now(),key=crypto.randomUUID()
 const row=await db.prepare(`INSERT INTO line_delivery(task,revision,status,stamp,requestId) VALUES(?,?,?,?,?)
 ON CONFLICT(task) DO UPDATE SET revision=excluded.revision,status=excluded.status,stamp=excluded.stamp,requestId=excluded.requestId
 WHERE line_delivery.revision<excluded.revision OR
 (line_delivery.revision=excluded.revision AND line_delivery.requestId=? AND (line_delivery.status!='sending' OR line_delivery.stamp<?))`).bind(t.id,revision,'sending',now,key,manual?.previous||'',now-30000).run()
 if(!row.meta.changes)return null
 const code=manual?.code||hex(crypto.getRandomValues(new Uint8Array(24)).buffer)
 const issued=await db.prepare(`INSERT OR REPLACE INTO job_cards(task,code,team,expires)
 SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM line_delivery WHERE task=? AND requestId=?)
 AND EXISTS(SELECT 1 FROM line_setup JOIN line_groups ON line_groups.key=? WHERE line_setup.id=1 AND line_groups.gid=? AND enabled=1 AND sealed=?)
 AND EXISTS(SELECT 1 FROM board WHERE id=1 AND revision=?)`).bind(t.id,code,team,manual?.expires||now+7*86400000,t.id,key,c.groupKey,c.gid,c.sealed,revision).run()
 if(!issued.meta.changes){
 await db.prepare("UPDATE line_delivery SET status='stopped' WHERE task=? AND requestId=?").bind(t.id,key).run()
 return null
 }
 const names=assignees(t).map((id:number)=>board.people.find((person:any)=>person.id===id)?.name).filter(Boolean)
 const result=await push(token,c.gid,t,code,key,names)
 await db.prepare('UPDATE line_delivery SET status=?,stamp=? WHERE task=? AND requestId=?').bind(result==='sent'&&who.length<assignees(t).length?'partial':result,Date.now(),t.id,key).run()
 return result==='sent'?'LINE รับการ์ดแล้ว · '+c.label+(!who.length?' · เพิ่มเบอร์มือถือผู้รับงานเพื่อให้เปิดใบงานได้':who.length<assignees(t).length?' · บางคนยังไม่มีเบอร์มือถือ':''):result==='failed'?'ส่ง LINE ไม่สำเร็จ ตรวจสอบบอตและโควตา แล้วแชร์ใบงานอีกครั้ง':'ยังยืนยันผลการส่งไม่ได้ กรุณาตรวจกลุ่ม LINE ก่อนส่งซ้ำ'
}
