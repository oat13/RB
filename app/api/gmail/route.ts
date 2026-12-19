import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
import {loginMail} from '../security/check'
import {limited,recheck} from '../security/password'
import {endpoint,script} from './mail'
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
 if((await identity())?.level!=='owner')return json({},403)
 return json({connected:!!await endpoint()})
}
export async function POST(req:Request){
 const user=await identity()
 if(user?.level!=='owner'||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
 const body=await req.json().catch(()=>null) as any
 if(body?.action==='script')return json({code:await script()})
 if(body?.action!=='connect'||typeof body.url!=='string'||typeof body.password!=='string')return json({},400)
 const url=body.url.trim()
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{15,240}\/exec$/.test(url))return json({error:'ตรวจสอบ Web app URL ที่ลงท้ายด้วย /exec'},400)
 if(await limited('mail-setup:'+user.uid,15))return json({error:'ลองหลายครั้งเกินไป กรุณารอ 10 นาที'},429)
 if(!await recheck(user.uid,body.password))return json({error:'ตรวจสอบรหัสผ่านบัญชี Teamflow ของคุณ'},403)
 const result=await loginMail(url,user.uid,user.email,'activate',body.emailCode)
 if(result)return json(result,result.challenge?202:503)
 const db=env.DB!
 await db.batch([
 db.prepare('INSERT OR REPLACE INTO gmail(id,endpoint) VALUES(1,?)').bind(url),
 db.prepare('INSERT INTO history(stamp,actor,action,detail) VALUES(?,?,?,?)').bind(Date.now(),user.email,'เปิดการยืนยันเข้าสู่ระบบทางอีเมล','{}')
 ])
 return json({connected:true})
}
