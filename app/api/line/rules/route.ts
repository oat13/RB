import {env} from 'cloudflare:workers'
import {identity} from '../../access/identity'
import {validateRules} from '../../../intents.mjs'
import {readRules} from './store'
import {groups,publicGroups} from '../groups'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
 const user=await identity()
 if(!user||user.level==='member')return reply({},403)
 return reply({...await readRules(),groups:publicGroups(await groups())})
}
export async function POST(req:Request){
 const user=await identity()
 if(user?.level!=='owner'||req.headers.get('x-teamflow')!=='rules'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
 const data=await req.json().catch(()=>null) as any
 if(!Number.isSafeInteger(data?.revision)||data.revision<0)return reply({},400)
 let settings
 try{settings=validateRules(data.settings)}catch(e){return reply({error:e instanceof Error?e.message:'ตรวจสอบกฎอีกครั้ง'},422)}
 const active=await groups()
 if(settings.rules.some((r:any)=>r.enabled&&r.group&&!active.some(g=>g.key===r.group)))return reply({error:'กรุณาเลือกกลุ่มที่ยังเชื่อมต่ออยู่ หรือปิดกฎของกลุ่มที่ยกเลิก'},422)
 const db=env.DB!,content=JSON.stringify(settings)
 const op=data.revision===0?db.prepare('INSERT OR IGNORE INTO line_rules(id,content,revision) VALUES(1,?,1)').bind(content):
 db.prepare('UPDATE line_rules SET content=?,revision=revision+1 WHERE id=1 AND revision=?').bind(content,data.revision)
 const [result]=await db.batch([op,db.prepare("INSERT INTO history(stamp,actor,action,detail) SELECT ?,?,'แก้ไข Rulebase',? WHERE changes()=1").bind(Date.now(),user.email,JSON.stringify({count:settings.rules.length,revision:data.revision+1}))])
 return result.meta.changes?reply({revision:data.revision+1,settings,groups:publicGroups(active)}):reply({error:'มีการเปลี่ยนกฎแล้ว กรุณาโหลดใหม่ก่อนแก้ไข'},409)
}
