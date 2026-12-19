import {Miniflare} from 'miniflare'
import {TOTP} from 'otpauth'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHmac,createHash,createCipheriv,randomBytes} from 'node:crypto'
import {mediaType} from '../app/api/security/upload.mjs'
const modules=Object.fromEntries(fs.readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).map(f=>[f,{type:'esm',contents:fs.readFileSync('dist/server/'+f,'utf8')}]))
const fixtureKey=crypto.randomUUID()
const mf=new Miniflare({workers:[{config:{name:'test',manifest:{mainModule:'index.js',modules},compatibilityDate:'2026-12-10',compatibilityFlags:['nodejs_compat'],env:{DB:{type:'d1',id:'test-db'},BUCKET:{type:'r2',name:'test-bucket'},OWNER_EMAIL_HASH:{type:'text',value:createHash('sha256').update('manager@example.org').digest('hex')},INVITE_SIGNING_KEY:{type:'text',value:fixtureKey}}}}]})
try{
const db=await mf.getD1Database('DB')
for(const file of fs.readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort()){
 for(const sql of fs.readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint'))if(sql.trim())await db.prepare(sql).run()
}
const call=async(route,token='',body,kind='',status=200)=>{
 const payload=body instanceof FormData?new Response(body):null
 const r=await mf.dispatchFetch('https://example.org/api/'+route,{method:body?'POST':'GET',headers:{'x-teamflow-session':token,'x-teamflow':kind,...(payload?{'content-type':payload.headers.get('content-type')}:body?{'content-type':'application/json'}:{})},body:payload?new Uint8Array(await payload.arrayBuffer()):JSON.stringify(body)})
 const raw=await r.text()
 assert.equal(r.status,status,route+' '+r.status)
 assert.match(r.headers.get('cache-control')||'',/no-store/)
 return raw&&JSON.parse(raw)
}
const home=await mf.dispatchFetch('https://example.org/')
assert.equal(home.status,200)
assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/)
await home.text()
await call('board','',undefined,'',401)
const password=crypto.randomUUID()
async function account(name,level){
 const email=name+'@example.org',invite=crypto.randomUUID()
 if(level==='member')await db.prepare('INSERT INTO invitations(email,id,level,created,expires) VALUES(?,?,?,?,?)').bind(email,invite,level,Date.now(),Date.now()+600000).run()
 const auth=(body,status)=>call('register','',{action:'login',password,email,...body},'auth',status)
 const signup={action:'signup',invite,firstName:name,lastName:'Test'}
 if(level==='lead'){
  signup.invite='bootstrap-'+randomBytes(32).toString('hex')
  const proof=createHash('sha256').update(signup.invite).digest('hex')
  await db.prepare("INSERT INTO challenges VALUES('initial-owner',?,?,0)").bind(proof,Date.now()-1).run()
  await auth(signup,403)
  await db.prepare("UPDATE challenges SET expires=? WHERE subject='initial-owner'").bind(Date.now()+60000).run()
  await auth({...signup,email:'other@example.org'},403)
  await auth({...signup,invite:'bootstrap-'+randomBytes(32).toString('hex')},403)
 }
 await auth(signup)
 if(level==='lead'){
  await auth(signup,409)
  assert.equal(await db.prepare("SELECT count(*) AS n FROM challenges WHERE subject='initial-owner'").first('n'),0)
 }
 const uid=await db.prepare('select uid from credentials where email=?').bind(email).first('uid')
 if(level==='member')return {uid,token:(await auth({})).token}
 assert.equal(await db.prepare('SELECT uid FROM principal WHERE id=1').first('uid'),uid)
 const setup=await auth({},403)
 assert.ok(setup.secret&&setup.recovery)
 const otp=new TOTP({secret:setup.secret}).generate()
 const v=await auth({otp,ticket:setup.ticket})
 await auth({otp},403)
 return {uid,token:v.token}
}
const boss=await account('manager','lead'),worker=await account('worker','member'),other=await account('other','member')
console.log('OK signup, MFA enrollment, replay rejection, member login')
const sample=await call('gmail',boss.token,{action:'script'})
const hmac=(key,msg)=>createHmac('sha256',key).update(msg).digest('hex')
const mailKey=hmac(fixtureKey,'Teamflow Gmail relay v2')
assert.ok(!sample.code.includes(fixtureKey)&&!sample.code.includes(mailKey)&&!sample.code.includes(hmac(fixtureKey,'Teamflow Gmail relay v1')))
assert.ok(sample.code.includes('/api/gmail/verify'))
const payload=JSON.stringify({time:Date.now(),nonce:crypto.randomUUID()})
const signature=hmac(mailKey,payload)
await db.prepare('insert into challenges values(?,?,?,0)').bind('gmail:'+createHash('sha256').update(signature).digest('hex'),'',Date.now()+60000).run()
const verified=await call('gmail/verify','',{payload,signature})
assert.ok(verified.proof===hmac(mailKey,'ack:'+signature))
await call('gmail/verify','',{payload,signature},'',403)
const inviteId=crypto.randomUUID()
await db.prepare('insert into invitations(email,id,level,created,expires) values(?,?,?,?,?)').bind('invite@example.org',inviteId,'member',Date.now(),Date.now()+60000).run()
const pending=await call('invitations',boss.token)
assert.ok(pending.length===1&&!JSON.stringify(pending).includes(inviteId))
await call('invitations',boss.token,{action:'cancel',id:pending[0].id})
assert.equal((await call('invitations',boss.token)).length,0)
console.log('OK key-free Gmail template, one-time verification and redacted invitations')
const email='new@example.org'
const registration={action:'signup',email,password,firstName:'Test',lastName:'User'}
assert.equal((await call('register','',registration,'auth',403)).challenge,'email')
const check=await call('security',boss.token,{action:'email',email},'security')
await call('register','',{...registration,emailCode:check.otp},'auth')
console.log('OK headers, verification required, email code')
const board={demo:false,next:3,people:[{id:1,accountId:worker.uid,name:'A',phone:'0800000000',wage:{unit:'hour',cents:10000,dayMinutes:480}},{id:2,accountId:other.uid,name:'B'}],tasks:[{id:1,owner:1,name:'Test',state:1,steps:[],logs:[{id:crypto.randomUUID(),person:1,worker:'A',start:'2026-01-01T09:00',end:'2026-01-01T10:00',pause:0,rate:{unit:'hour',cents:10000}}]},{id:2,owner:2,name:'Other',state:1,logs:[],steps:[]}]}
await db.prepare('insert into board(id,revision,content) values(1,1,?)').bind(JSON.stringify(board)).run()
assert.equal(JSON.parse((await call('board',worker.token)).content).tasks.length,1)
const pair=await call('security',boss.token,{action:'pair',person:1},'security')

const iv=randomBytes(12),key=createHash('sha256').update('teamflow-line-v1:'+fixtureKey).digest()
const cipher=createCipheriv('aes-256-gcm',key,iv),secret=crypto.randomUUID()
const sealed=iv.toString('base64')+'.'+Buffer.concat([cipher.update(JSON.stringify({token:'mock',secret})),cipher.final(),cipher.getAuthTag()]).toString('base64')
await db.prepare('insert into line_setup(id,bot,sealed,enabled) values(1,?,?,0)').bind('test',sealed).run()
const pairCode=crypto.randomUUID()
await db.prepare('update line_setup set pair=?,until=? where id=1').bind(pairCode,Date.now()+60000).run()
const status=await call('line',boss.token)
assert.ok(status.pair===true&&!JSON.stringify(status).includes(pairCode))
assert.ok((await call('line',boss.token,{action:'copyPair'},'line')).code===pairCode)
const body=JSON.stringify({events:[{type:'message',source:{type:'user',userId:'U'+'a'.repeat(32)},message:{type:'text',text:pair.code}}]})
const hook=await mf.dispatchFetch('https://example.org/api/line/webhook',{method:'POST',headers:{'x-line-signature':createHmac('sha256',secret).update(body).digest('base64')},body})
assert.equal(hook.status,200)
assert.deepEqual((await call('security',boss.token)).ids,[1])
await call('security',boss.token,{action:'remove',person:1},'security')
assert.deepEqual((await call('security',boss.token)).ids,[])
console.log('OK signed LINE direct binding and revocation')
const card=(token,body,status)=>call('card',token,body,'card',status)
const {code}=await card(boss.token,{action:'create',id:1})
const {otp}=await card(boss.token,{action:'otp',id:1,person:1})
const login={action:'enter',code,person:1,mobile:'0800000000',otp}
const field=await card('',login)
await card('',login,403)
assert.equal(JSON.parse((await call('board',field.token)).content).tasks.length,1)
await call('my-pay',field.token,undefined,'',403)
console.log('OK task scope and single-use field code')
await call('approval',worker.token,{id:1,action:'approve',revision:1},'approval',403)
await call('approval',worker.token,{id:1,action:'submit',revision:1},'approval')
await call('approval',boss.token,{id:1,action:'approve',revision:2},'approval')
assert.equal((await call('my-pay',worker.token)).due,10000)
assert.equal((await call('my-pay',other.token)).due,0)
const payment=async(data,status)=>{
 const f=new FormData()
 for(const [k,v] of Object.entries(data))f.set(k,v)
 return call('payments',boss.token,f,'payment',status)
}
const pay={action:'pay',revision:3,person:1,taskIds:'[1]',date:'2026-01-02',from:'2026-01-01',to:'2026-01-01',amount:10000}
await payment(pay,403)
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
const paid=await payment({...pay,password,file:new File([png],'receipt.png',{type:'image/png'})})
const slip='https://example.org/api/payments?id='+paid.board.payments[0].id
const open=token=>mf.dispatchFetch(slip,{headers:{'x-teamflow-session':token,'x-teamflow':'review-slip'}})
assert.equal((await open(other.token)).status,404)
const receipt=await open(worker.token)
assert.deepEqual(Buffer.from(await receipt.arrayBuffer()),png)
const proof=receipt.headers.get('x-review-proof')
await call('payments/confirm',worker.token,{accepted:true,id:paid.board.payments[0].id,proof,amount:10000},'confirm-receipt')
console.log('OK private slip and receipt confirmation')
assert.equal((await call('my-pay',worker.token)).received,10000)
const cancel={action:'void',id:paid.board.payments[0].id,revision:5,password}
await payment(cancel,400)
await payment({...cancel,reason:'test correction'})
assert.equal((await call('my-pay',worker.token)).due,10000)
await call('security',worker.token,undefined,'',403)
const audit=await call('security',boss.token)
assert.equal(audit.events[0].action,'void')
assert.equal(audit.events[0].actor,'manager@example.org')
assert.ok(audit.backup)
const backup=await db.prepare('select content from snapshots where revision=1').first('content')
await db.prepare('insert into board values(2,1,?)').bind(backup).run()
assert.deepEqual(JSON.parse(await db.prepare('select content from board where id=2').first('content')),board)
assert.equal(mediaType(new Uint8Array([255,216,255])),'')
const current=await call('board',boss.token)
const changed=JSON.parse(current.content)
changed.people[0].wage.cents=12000
await call('board',boss.token,{revision:current.revision,scope:'all',content:JSON.stringify(changed)})
const saved=await call('security',boss.token)
const change=JSON.parse(saved.events[0].detail).changes.find(x=>x[0]==='rate/1')
assert.equal(change[1].cents,10000)
assert.equal(change[2].cents,12000)
console.log('OK board save and before/after rate history')
console.log('OK approvals, wages, payment recheck, reversal, audit, snapshot restore')
}finally{await mf.dispose()}
