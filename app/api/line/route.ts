import {settings,newKey} from './groups'
import {env} from 'cloudflare:workers'
import {identity,hex} from '../access/identity'
import {config,seal,unseal,info,group,LineError} from './client'
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function state(){
 const c=await config()
 return reply(c?{...await settings(),bot:c.bot,label:c.label,enabled:!!c.enabled,pending:!!c.candidate||!!c.gid&&!c.label,pair:!!c.pair&&c.until>Date.now()}:{})
}
export async function GET(){
 if((await identity())?.level!=='owner')return reply({},403)
 return state()
}
export async function POST(req:Request){
 if((await identity())?.level!=='owner'||req.headers.get('x-teamflow')!=='line'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},403)
 const v=await req.json().catch(()=>null) as any,db=env.DB!
 if(v?.action==='copyPair'){
 const c=await config()
 return c?.pair&&c.until>Date.now()?reply({code:c.pair}):reply({},410)
 }
 if(v?.action==='disconnect'){
 if(v.forgetBot!==true)return reply({error:'กรุณาโหลดหน้าใหม่เพื่อเลือกยกเลิกเฉพาะกลุ่มหรือยกเลิกบอต'},409)
 await db.batch([db.prepare('DELETE FROM line_groups'),db.prepare('DELETE FROM line_setup WHERE id=1'),db.prepare("UPDATE line_delivery SET status='stopped' WHERE status IN ('phone','partial')")])
 return state()
 }
 if(v?.action==='toggle'&&typeof v.enabled==='boolean'){
 const result=await db.prepare('UPDATE line_setup SET enabled=? WHERE id=1 AND EXISTS(SELECT 1 FROM line_groups)').bind(v.enabled?1:0).run()
 if(!result.meta.changes)return reply({error:'กรุณาเพิ่มกลุ่มก่อนเปิดส่ง'},409)
 return state()
 }
 if(v?.action==='primary'||v?.action==='remove'){
 const g=await db.prepare('SELECT gid,label FROM line_groups WHERE key=?').bind(String(v.key)).first<{gid:string,label:string}>()
 if(!g)return reply({error:'ไม่พบกลุ่ม กรุณาโหลดใหม่'},409)
 if(v.action==='primary')await db.prepare('UPDATE line_setup SET gid=?,label=? WHERE id=1 AND EXISTS(SELECT 1 FROM line_groups WHERE key=?)').bind(g.gid,g.label,v.key).run()
 else await db.batch([
 db.prepare('DELETE FROM line_groups WHERE key=?').bind(v.key),
 db.prepare('UPDATE line_setup SET gid=NULL,label=NULL WHERE gid=?').bind(g.gid),
 db.prepare('UPDATE line_setup SET enabled=0 WHERE NOT EXISTS(SELECT 1 FROM line_groups)')])
 return state()
 }
 if(v?.action==='pair'||v?.action==='cancelPair'){
 const c=await config()
 if(!c)return reply({error:'กรุณาเชื่อมต่อบอตก่อน'},409)
 if(v.action==='pair'&&!(await unseal(c.sealed)).secret)return reply({error:'บอตนี้ตั้งค่าด้วย Group ID กรุณาเพิ่มกลุ่มด้วย Group ID'},422)
 const pair=v.action==='pair'?'TF-'+hex(crypto.getRandomValues(new Uint8Array(8)).buffer).toUpperCase():null
 await db.prepare('UPDATE line_setup SET pair=?,until=?,candidate=NULL WHERE id=1 AND sealed=?').bind(pair,Date.now()+900000,c.sealed).run()
 return state()
 }
 if(v?.action==='check'||v?.action==='addGroup'){
 const c=await config()
 if(!c)return reply({error:'กรุณาเชื่อมต่อบอตก่อน'},409)
 const gid=v.action==='addGroup'?String(v.gid||'').trim():c.candidate||(!c.label&&c.gid)
 if(!gid&&v.action==='check')return state()
 if(!gid||!/^C[a-f0-9]{32}$/.test(gid))return reply({error:'กรุณาตรวจสอบ Group ID'},400)
 try{
 const {token}=await unseal(c.sealed)
 const label=await group(token,gid)
 const guard=v.action==='check'?' AND (candidate=? OR (gid=? AND label IS NULL))':''
 const args=guard?[gid,gid]:[]
 await db.batch([
 db.prepare('INSERT INTO line_groups(gid,key,label) SELECT ?,?,? FROM line_setup WHERE id=1 AND sealed=?'+guard+' ON CONFLICT(gid) DO UPDATE SET label=excluded.label').bind(gid,newKey(),label,c.sealed,...args),
 db.prepare('UPDATE line_setup SET gid=COALESCE(gid,?),label=CASE WHEN gid IS NULL OR gid=? THEN ? ELSE label END,candidate=NULL,pair=NULL WHERE id=1 AND sealed=?'+guard).bind(gid,gid,label,c.sealed,...args)])
 return state()
 }catch(e){return failure(e,'group')}
 }
 if(v?.action!=='connect')return reply({},400)
 const token=String(v.token||'').trim().replace(/^Bearer\s+/i,'').replace(/\s/g,''),secret=String(v.secret||'').trim(),gid=String(v.gid||'').trim()
 if('gid' in v&&!/^C[a-f0-9]{32}$/.test(gid))return reply({error:'Group ID ต้องขึ้นต้นด้วย C ตามด้วยเลขฐานสิบหก 32 ตัว หากมี Channel secret ให้เลือก “จับคู่ด้วยรหัสในกลุ่ม” อย่าเติม C เอง'},400)
 if(!gid&&!/^[a-f0-9]{32}$/i.test(secret))return reply({error:'ตรวจสอบ Channel secret 32 ตัวในแท็บ Basic settings ของช่อง Messaging API เดียวกัน'},400)
 if(!token||token.length>4096||/[^!-~]/.test(token)||/^[a-f0-9]{32}$/i.test(token))return reply({error:'คัดลอก Channel access token จากแท็บ Messaging API อีกครั้ง'},400)
 let step='bot'
 try{
 let name=''
 try{
 const bot=await info(token,'info')
 name=bot?.displayName||''
 }catch(e){
 if(gid||e instanceof LineError&&e.status<500)throw e
 }
 step='group'
 const label=gid?await group(token,gid):null
 step='save'
 const pair=gid?null:'TF-'+hex(crypto.getRandomValues(new Uint8Array(8)).buffer).toUpperCase()
 const encrypted=await seal(token,gid?'':secret)
 const insert=db.prepare('INSERT OR IGNORE INTO line_setup(id,sealed,bot,gid,label,pair,until,enabled) VALUES(1,?,?,?,?,?,?,0)').bind(encrypted,name,gid||null,label,pair,Date.now()+900000)
 if(gid)await db.batch([insert,db.prepare('INSERT INTO line_groups(gid,key,label) SELECT ?,?,? FROM line_setup WHERE sealed=?').bind(gid,newKey(),label,encrypted)])
 else await insert.run()
 return state()
 }catch(e){return failure(e,step)}
}
function failure(e:unknown,step:string){
 if(step==='save')return reply({error:'บันทึกการตั้งค่าไม่ได้ กรุณาโหลดสถานะใหม่แล้วลองอีกครั้ง'},500)
 if(e instanceof LineError){
 if(e.status===429)return reply({error:'LINE จำกัดจำนวนคำขอชั่วคราว กรุณารอสักครู่แล้วลองใหม่'},429)
 if(e.status===401||step==='bot'&&e.status>=400&&e.status<500)return reply({error:'LINE ปฏิเสธการเข้าถึงบอต ('+e.status+') ตรวจสอบ Channel access token ในแท็บ Messaging API และสิทธิ์ของช่อง'},422)
 if(step==='group'&&e.status<500)return reply({error:'LINE อ่านข้อมูลกลุ่มไม่ได้ ('+e.status+') ตรวจสอบ Group ID และเชิญบอตเข้ากลุ่มนั้นก่อน'},422)
 }
 return reply({error:'ติดต่อ LINE เพื่ออ่านข้อมูล'+(step==='bot'?'บอต':'กลุ่ม')+'ไม่สำเร็จ กรุณาลองอีกครั้ง'},502)
 }
