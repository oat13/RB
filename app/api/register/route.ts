import {passwordKey,limited} from '../security/password'
import {endpoint} from '../gmail/mail'
import {emailCheck,second,loginMail} from '../security/check'
import {env} from 'cloudflare:workers'
import {digest,hex,sessionKey} from '../access/identity'
import {legacyIdentity,ownerHash} from '../access/legacy'


const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
const text=(s:unknown)=>typeof s==='string'?s.trim().normalize('NFC'):''
const validName=(s:string)=>s.length<=80&&/\p{L}/u.test(s)&&!/[\p{Cc}\p{Cf}<>]/u.test(s)
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
const denied=()=>fail('อีเมลหรือรหัสผ่านไม่ถูกต้อง',401)
const taken=()=>fail('สมัครด้วยอีเมลนี้ไม่ได้ หากมีบัญชีเดิมให้เข้าสู่ระบบหรือตั้งรหัสผ่านครั้งแรก หากได้รับคำเชิญให้เปิดลิงก์ในอีเมล',409)
async function issue(uid:string,manager:boolean,emailMfa:boolean){
 const token=(emailMfa?'v4.':'v3.')+(manager?'m.':'')+random(),db=env.DB!,now=Date.now()
 await db.batch([
 db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
 db.prepare('DELETE FROM throttles WHERE expires<=?').bind(now),
 db.prepare('INSERT INTO sessions(digest,uid,expires) VALUES(?,?,?)').bind(await digest(token),uid,now+12*3600000)
 ])
 return reply({token})
}
export async function GET(){
 const user=await legacyIdentity()
 if(!user||await env.DB!.prepare('SELECT 1 FROM credentials WHERE uid=?').bind(user.uid).first())return reply({})
 return reply({setupEmail:user.email})
}
export async function POST(req:Request){
 if(req.headers.get('x-teamflow')!=='auth'||!req.headers.get('content-type')?.startsWith('application/json'))return fail('คำขอไม่ถูกต้อง',403)
 const db=env.DB!,body=await req.json().catch(()=>null) as any
 const action=body?.action
 if(action==='logout'){
 await db.prepare('DELETE FROM sessions WHERE digest=?').bind(await digest(await sessionKey())).run()
 return reply({ok:true})
 }
 const email=text(body?.email).toLowerCase(),password=body?.password
 if(!['login','signup','setup'].includes(action)||email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||email.split('@').length!==2||typeof password!=='string'||password.length>128||!password)return fail('กรุณาตรวจสอบอีเมลและรหัสผ่าน')
 const ip=req.headers.get('cf-connecting-ip')||'shared'
 const throttle=await digest('email:'+email)
 if(await limited(await digest('ip:'+ip),100)||await limited(throttle,12))return fail('ลองหลายครั้งเกินไป กรุณารอ 10 นาทีแล้วลองใหม่',429)
 const stored=await db.prepare(`SELECT c.uid,c.salt,c.verifier,c.verified,EXISTS(SELECT 1 FROM principal WHERE uid=c.uid) OR EXISTS(SELECT 1 FROM accounts WHERE uid=c.uid AND level='lead') AS manager FROM credentials c WHERE c.email=?`).bind(email).first<{uid:string,salt:string,verifier:string,verified:number,manager:number}>()
 if(action==='login'){
 const key=await passwordKey(password,stored?.salt||random())
 if(!stored||!(crypto.subtle as SubtleCrypto & {timingSafeEqual(a:Uint8Array,b:Uint8Array):boolean}).timingSafeEqual(key,Uint8Array.from(stored.verifier.match(/../g)!,v=>parseInt(v,16))))return denied()
 const relay=await endpoint()
 if(relay){
 const challenge=await loginMail(relay,stored.uid,email,'login',body.emailCode)
 if(challenge)return reply(challenge,challenge.challenge?403:503)
 if(!stored.verified)await db.prepare('UPDATE credentials SET verified=1 WHERE uid=?').bind(stored.uid).run()
 }else{
 if(!stored.verified){
 const challenge=await emailCheck(email,body.emailCode)
 if(challenge)return reply(challenge,403)
 await db.prepare('UPDATE credentials SET verified=1 WHERE uid=?').bind(stored.uid).run()
 }
 if(stored.manager){
 const challenge=await second(stored.uid,text(body.otp),text(body.ticket))
 if(challenge)return reply(challenge,403)
 }
 }
 await db.prepare('DELETE FROM throttles WHERE key=?').bind(throttle).run()
 return issue(stored.uid,!!stored.manager,!!relay)
 }
 if(stored)return taken()
 if(password.length<12||!password.trim())return fail('กรุณาตั้งรหัสผ่านอย่างน้อย 12 ตัวอักษร')
 const salt=random(),verifier=hex((await passwordKey(password,salt)).buffer)
 if(action==='setup'){
 const old=await legacyIdentity()
 if(!old||old.email.trim().toLowerCase()!==email)return fail('กรุณายืนยันตัวตนด้วยบัญชีเดิมก่อนตั้งรหัสผ่านครั้งแรก',403)
 const insert=await db.prepare('INSERT OR IGNORE INTO credentials(uid,email,salt,verifier,verified) VALUES(?,?,?,?,1)').bind(old.uid,email,salt,verifier).run()
 return insert.meta.changes?reply({login:true}):taken()
 }
 const first=text(body.firstName),last=text(body.lastName)
 if(!validName(first)||!validName(last))return fail('กรุณากรอกชื่อและนามสกุลให้ครบ')
 const hash=await digest(email)
 const uid='local-'+crypto.randomUUID(),invite=text(body.invite),now=Date.now()
 if(!ownerHash())return taken()
 if(hash===ownerHash()){
 // Only a privately provisioned, expiring capability can initialize an empty installation.
 if(!/^bootstrap-[a-f0-9]{64}$/.test(invite))return taken()
 const proof=await digest(invite)
 const created=await db.batch([
 db.prepare(`INSERT OR IGNORE INTO credentials(uid,email,salt,verifier,verified)
 SELECT ?,?,?,?,1 WHERE NOT EXISTS(SELECT 1 FROM principal)
 AND NOT EXISTS(SELECT 1 FROM accounts WHERE lower(trim(email))=?)
 AND EXISTS(SELECT 1 FROM challenges WHERE subject='initial-owner' AND proof=? AND expires>?)`)
 .bind(uid,email,salt,verifier,email,proof,now),
 db.prepare("INSERT INTO principal(id,uid) SELECT 1,uid FROM credentials WHERE uid=?").bind(uid),
 db.prepare("INSERT INTO accounts(uid,email,level,firstName,lastName) SELECT uid,?,'lead',?,? FROM principal WHERE uid=?").bind(email,first,last,uid),
 db.prepare("DELETE FROM challenges WHERE subject='initial-owner' AND EXISTS(SELECT 1 FROM principal WHERE uid=?)").bind(uid)
 ])
 return created[0].meta.changes?reply({login:true}):fail('ลิงก์ตั้งค่าเจ้าของหมดอายุหรือใช้แล้ว',403)
 }
 if(invite.startsWith('bootstrap-'))return fail('กรุณาใช้อีเมลเจ้าของที่กำหนดไว้',403)
 if(invite&&!await db.prepare('SELECT 1 FROM invitations WHERE email=? AND id=? AND expires>?').bind(email,invite,now).first())return fail('คำเชิญหมดอายุหรืออีเมลไม่ตรงกัน กรุณาตรวจสอบคำเชิญอีกครั้ง',403)
 if(!invite){
 const challenge=await emailCheck(email,body.emailCode)
 if(challenge)return reply(challenge,403)
 }
 const result=await db.batch([
 db.prepare(`INSERT OR IGNORE INTO credentials(uid,email,salt,verifier,verified)
 SELECT ?,?,?,?,1
 WHERE NOT EXISTS(SELECT 1 FROM accounts WHERE lower(trim(email))=?)
 AND NOT EXISTS(SELECT 1 FROM invitations WHERE email=? AND expires>? AND id<>?)
 AND (?='' OR EXISTS(SELECT 1 FROM invitations WHERE email=? AND id=? AND expires>?))`).bind(uid,email,salt,verifier,email,email,now,invite,invite,email,invite,now),
 db.prepare(`INSERT INTO accounts(uid,email,level,firstName,lastName)
 SELECT uid,email,coalesce((SELECT level FROM invitations WHERE email=? AND id=? AND expires>?),'member'),?,? FROM credentials WHERE uid=?`).bind(email,invite,now,first,last,uid),
 db.prepare(`UPDATE board SET revision=revision+1,content=json_set(content,
 (SELECT '$.people['||p.key||'].accountId' FROM json_each(board.content,'$.people') p JOIN invitations i ON json_extract(p.value,'$.id')=i.person
 WHERE i.id=? AND i.email=? AND i.expires>? AND coalesce(json_extract(p.value,'$.accountId'),'')='' LIMIT 1),?)
 WHERE id=1 AND EXISTS(SELECT 1 FROM credentials WHERE uid=? AND verified=1)
 AND EXISTS(SELECT 1 FROM json_each(board.content,'$.people') p JOIN invitations i ON json_extract(p.value,'$.id')=i.person
 WHERE i.id=? AND i.email=? AND i.expires>? AND coalesce(json_extract(p.value,'$.accountId'),'')='')`).bind(invite,email,now,uid,uid,invite,email,now),
 db.prepare('DELETE FROM invitations WHERE email=? AND id=? AND EXISTS (SELECT 1 FROM credentials WHERE uid=? AND verified=1)').bind(email,invite,uid)
 ])
 return result[0].meta.changes?reply({login:true}):taken()
}
