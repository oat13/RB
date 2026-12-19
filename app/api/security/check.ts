import {env} from 'cloudflare:workers'
import {Secret,TOTP} from 'otpauth'
import {seal,unseal} from '../line/client'
import {digest,hex} from '../access/identity'
import {endpoint,invoke} from '../gmail/mail'
const db=()=>env.DB!
const now=()=>Date.now()
async function proof(subject:string,value:string){
 if(!env.INVITE_SIGNING_KEY)throw Error('Missing signing key')
 return digest(JSON.stringify(['otp-v1',subject,value,env.INVITE_SIGNING_KEY]))
}
export async function generate(subject:string){
 const value=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
 const result=await db().prepare(`INSERT INTO challenges VALUES(?,?,?,0) ON CONFLICT(subject) DO UPDATE SET proof=excluded.proof,expires=excluded.expires,tries=0 WHERE challenges.expires<=?`).bind(subject,await proof(subject,value),now()+600000,now()+540000).run()
 return result.meta.changes?value:null
}
export async function consume(subject:string,value:unknown){
 if(typeof value!=='string'||!/^\d{8}$/.test(value))return false
 const result=await db().batch([
 db().prepare('UPDATE challenges SET tries=tries+1 WHERE subject=? AND expires>? AND tries<5').bind(subject,now()),
 db().prepare('DELETE FROM challenges WHERE subject=? AND proof=? AND changes()=1').bind(subject,await proof(subject,value))
 ])
 return !!result[1].meta.changes
}
export async function emailCheck(email:string,code:unknown){
 const subject='mail:'+await digest(email)
 if(code)return await consume(subject,code)?null:{challenge:'email',error:'รหัสไม่ถูกต้องหรือหมดอายุ'}
 const url=await endpoint()
 if(!url)return {challenge:'email',error:'ยังไม่ได้เชื่อม Gmail โปรดให้เจ้าของระบบส่งรหัสไปยังอีเมลที่สมัคร'}
 const otp=await generate(subject)
 if(!otp)return {challenge:'email',error:'ใช้รหัสที่ได้รับ หรือรอ 1 นาทีก่อนขอใหม่'}
 const ok=await invoke(url,{email,id:'verify',level:'member',otp}).catch(()=>false)
 return ok?{challenge:'email'}:{error:'ส่งรหัสไม่สำเร็จ กรุณาตรวจการเชื่อมต่อ Gmail'}
}
type Factor={sealed:string,step:number,recovery:string}
export async function second(uid:string,code:string,ticket:string){
 const row=await db().prepare('SELECT * FROM factors WHERE uid=?').bind(uid).first<Factor>()
 if(!row&&!ticket){
 const secret=new Secret({size:20}).base32
 const recovery=hex(crypto.getRandomValues(new Uint8Array(16)).buffer)
 return {challenge:'totp',secret,recovery,ticket:await seal('factor:'+uid,JSON.stringify({secret,recovery,until:now()+600000}))}
 }
 const error={challenge:'totp',error:'รหัสไม่ถูกต้อง ใช้แล้ว หรือหมดอายุ กรุณาลองรหัสถัดไป'}
 if(!code)return {challenge:'totp'}
 if(row&&/^[a-f0-9]{32}$/.test(code)){
 const result=await db().prepare('DELETE FROM factors WHERE uid=? AND recovery=?').bind(uid,await digest(code)).run()
 if(result.meta.changes){
 await db().prepare('DELETE FROM sessions WHERE uid=?').bind(uid).run()
 return second(uid,'','')
 }
 return error
 }
 if(!/^\d{6}$/.test(code))return error
 const data=await unseal(row?.sealed||ticket).catch(()=>null)
 if(!data||data.token!=='factor:'+uid)return {error:'กรุณาเริ่มเข้าสู่ระบบใหม่'}
 const entry=JSON.parse(data.secret)
 if(!row&&entry.until<now())return second(uid,'','')
 const timestamp=now()
 const delta=new TOTP({secret:Secret.fromBase32(entry.secret)}).validate({token:code,window:1,timestamp})
 if(delta===null)return error
 const step=Math.floor(timestamp/30000)+delta
 const saved=await (row?db().prepare('UPDATE factors SET step=? WHERE uid=? AND step<? AND sealed=?').bind(step,uid,step,row.sealed):
 db().prepare('INSERT OR IGNORE INTO factors VALUES(?,?,?,?)').bind(uid,await seal('factor:'+uid,JSON.stringify({secret:entry.secret})),step,await digest(entry.recovery))).run()
 return saved.meta.changes?null:error
}

// Login proofs are never interchangeable with sign-up codes, LINE or manual verification.
export async function loginMail(url:string,uid:string,email:string,purpose:'login'|'activate',code:unknown){
 const subject='mfa:'+await digest(JSON.stringify([purpose,uid,email,url]))
 if(code!==undefined){
 if(await consume(subject,code))return null
 return {challenge:'loginEmail',error:'รหัสไม่ถูกต้อง หมดอายุ หรือถูกใช้แล้ว กรุณาตรวจอีเมลฉบับล่าสุด'}
 }
 const otp=await generate(subject)
 if(!otp){
 const expires=await db().prepare('SELECT expires FROM challenges WHERE subject=?').bind(subject).first<number>('expires')
 return {challenge:'loginEmail',retry:Math.max(1,Math.ceil(((expires||now())-540000-now())/1000)),error:'กรุณาใช้รหัสล่าสุดที่ส่งไปแล้ว หรือรอก่อนขอรหัสใหม่'}
 }
 const ok=await invoke(url,{email,id:purpose,level:'member',otp}).catch(()=>false)
 if(!ok){
 await db().prepare('DELETE FROM challenges WHERE subject=? AND proof=?').bind(subject,await proof(subject,otp)).run()
 return {error:'ส่งรหัสทางอีเมลไม่สำเร็จ กรุณาลองอีกครั้งหรือติดต่อเจ้าของระบบ'}
 }
 return {challenge:'loginEmail',retry:60}
}
