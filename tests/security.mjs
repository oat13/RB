import {Miniflare} from 'miniflare'
import {URI} from 'otpauth'
import jsQR from 'jsqr'
import {authenticatorPixels} from '../app/authenticator-qr.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHmac,createHash,createCipheriv,randomBytes} from 'node:crypto'
import {mediaType} from '../app/api/security/upload.mjs'
const modules=Object.fromEntries(fs.readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).map(f=>[f,{type:'esm',contents:fs.readFileSync('dist/server/'+f,'utf8')}]))
const fixtureKey=crypto.randomUUID()
const inbox=[]
let deliveryFails=false
const pushes=[]
const relay=async request=>{
 if(request.url==='https://api.line.me/v2/bot/message/push'){
 pushes.push(await request.json())
 return Response.json({})
 }
 if(deliveryFails||new URL(request.url).hostname!=='script.google.com')return new Response(null,{status:503})
 const signed=await request.json()
 const check=await mf.dispatchFetch('https://example.org/api/gmail/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(signed)})
 if(!check.ok)return new Response(null,{status:403})
 inbox.push(JSON.parse(signed.payload))
 return Response.json({ok:true,proof:(await check.json()).proof})
}
const mf=new Miniflare({workers:[{dev:{outboundService:{type:'fetcher',handler:relay}},config:{name:'test',manifest:{mainModule:'index.js',modules},compatibilityDate:'2026-12-10',compatibilityFlags:['nodejs_compat'],env:{DB:{type:'d1',id:'test-db'},BUCKET:{type:'r2',name:'test-bucket'},OWNER_EMAIL_HASH:{type:'text',value:createHash('sha256').update('manager@example.org').digest('hex')},INVITE_SIGNING_KEY:{type:'text',value:fixtureKey}}}}]})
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
 const {pixels,size}=authenticatorPixels(email,setup.secret)
 const scan=jsQR(pixels,size,size)
 assert.ok(scan,'Cannot read enrollment QR')
 const authenticator=URI.parse(scan.data)
 assert.ok(authenticator.issuer==='Teamflow'&&authenticator.label===email)
 assert.ok(authenticator.period===30&&authenticator.digits===6&&authenticator.algorithm==='SHA1')
 const otp=authenticator.generate()
 const v=await auth({otp,ticket:setup.ticket})
 const repeat=await auth({otp},403)
 assert.ok(!repeat.secret&&!repeat.recovery&&!repeat.token)
 const next=await auth({},403)
 assert.ok(next.challenge==='totp'&&!next.secret&&!next.recovery)
 console.log('OK QR scan, account label, TOTP enrollment and no repeat disclosure')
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
const manualEmail='manual@example.org'
const manualRequest={action:'invite',email:manualEmail,level:'member',delivery:'link'}
await call('invitations',boss.token,{...manualRequest,delivery:'email'},'',503)
await call('invitations',worker.token,manualRequest,'',403)
const manual=await call('invitations',boss.token,manualRequest,'',201)
assert.equal(manual.delivery,'link')
assert.ok(manual.link.startsWith('/jobs#invite='))
const manualId=new URLSearchParams(manual.link.split('#')[1]).get('invite')
assert.equal((await call('invitations',boss.token,{action:'link',id:manual.id})).link,manual.link)
assert.ok(!JSON.stringify(await call('invitations',boss.token)).includes(manualId))
await call('invitations',worker.token,{action:'link',id:manual.id},'',403)
await call('invitations',boss.token,manualRequest,'',409)
const manualSignup={action:'signup',email:manualEmail,password,firstName:'Manual',lastName:'User',invite:manualId}
await call('register','',{...manualSignup,email:'wrong@example.org'},'auth',403)
await call('register','',manualSignup,'auth')
assert.equal(await db.prepare('SELECT level FROM accounts WHERE email=?').bind(manualEmail).first('level'),'member')
await call('invitations',boss.token,{action:'link',id:manual.id},'',404)
await call('register','',manualSignup,'auth',409)
const leadInvite=await call('invitations',boss.token,{...manualRequest,email:'newlead@example.org',level:'lead'},'',201)
assert.ok(leadInvite.link.startsWith('/#invite='))
await db.prepare('UPDATE invitations SET expires=? WHERE email=?').bind(Date.now()-1,leadInvite.email).run()
await call('invitations',boss.token,{action:'link',id:leadInvite.id},'',404)
const renewed=await call('invitations',boss.token,{...manualRequest,email:leadInvite.email,level:'lead'},'',201)
assert.notEqual(renewed.link,leadInvite.link)
await call('invitations',boss.token,{action:'cancel',id:renewed.id})
await call('invitations',boss.token,{action:'link',id:renewed.id},'',404)
assert.equal(inbox.length,0)
console.log('OK manual invitations without Gmail, role paths, copy, redaction, expiry, cancellation and one-time signup')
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
{
 const id=Date.now()+'-'+crypto.randomUUID()
 const endpoint='https://example.org/api/work-order?id='+id
 const pdf=new TextEncoder().encode('%PDF-1.3\nTest document for local verification\nstartxref\n12\n%%EOF')
 const send=(token,group='second')=>mf.dispatchFetch(endpoint+'&revision=1&task=1&group='+group+'&label=B',{method:'POST',body:pdf,headers:{'x-teamflow-session':token,'x-teamflow':'work-order','Content-Type':'application/pdf'}})
 const read=token=>mf.dispatchFetch(endpoint,{headers:{'x-teamflow-session':token}})
 await db.prepare("insert into line_groups(gid,key,label) values('g1','first','A'),('g2','second','B')").run()
 assert.equal((await send(boss.token)).status,409)
 await db.prepare("update line_setup set enabled=1 where id=1").run()
 assert.equal((await send(worker.token)).status,403)
 assert.equal((await send(boss.token,'first')).status,409)
 assert.equal(pushes.length,0)
 const res=await send(boss.token)
 assert.equal(res.status,200,await res.text())
 assert.equal(pushes.length,1)
 assert.equal(pushes[0].to,'g2')
 const link=pushes[0].messages[0].contents.body.contents.at(-1).action.uri
 assert.ok(link.endsWith('/work-order-view#'+id))
 assert.equal((await mf.dispatchFetch(link)).status,200)
 assert.equal((await read('')).status,401)
 assert.equal((await read(other.token)).status,404)
 assert.deepEqual(new Uint8Array(await (await read(worker.token)).arrayBuffer()),pdf)
 const imageEndpoint=endpoint.replace(id,Date.now()+'-'+crypto.randomUUID())+'&revision=1&task=1&group=second&label=B&mode=images'
 const images=async(token,count)=>{
 const data=new FormData()
 for(let i=0;i<count;i++){
 const jpeg=Uint8Array.from([255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,218,0,8,1,1,0,0,63,0,0,0,0,0,i,255,217])
 data.append('pages',new Blob([jpeg],{type:'image/jpeg'}),i+'.jpg')
 }
 const body=new Response(data)
 return mf.dispatchFetch(imageEndpoint,{method:'POST',headers:{'x-teamflow-session':token,'x-teamflow':'work-order','Content-Type':body.headers.get('content-type')},body:new Uint8Array(await body.arrayBuffer())})
 }
 assert.equal((await images(worker.token,2)).status,403)
 assert.equal((await images(boss.token,6)).status,400)
 const result=await images(boss.token,5)
 assert.equal(result.status,200,await result.text())
 assert.equal(pushes.length,2)
 assert.equal(pushes[1].to,'g2')
 assert.equal(pushes[1].messages.length,5)
 for(const [index,message] of pushes[1].messages.entries()){
 assert.equal(message.type,'image')
 assert.equal(message.previewImageUrl,message.originalContentUrl)
 const photo=await mf.dispatchFetch(message.originalContentUrl)
 assert.equal(photo.status,200)
 assert.equal(photo.headers.get('content-type'),'image/jpeg')
 assert.equal(new Uint8Array(await photo.arrayBuffer()).at(-3),index)
 const expired=message.originalContentUrl.replace(/page=\d{13}/,'page=1000000000000')
 assert.equal((await mf.dispatchFetch(expired)).status,404)
 }
 const introEndpoint=endpoint.replace(id,Date.now()+'-'+crypto.randomUUID())+'&revision=1&task=1&group=second&label=B&mode=intro'
 const intro=(token,customer)=>mf.dispatchFetch(introEndpoint,{method:'POST',body:pdf,headers:{'x-teamflow-session':token,'x-teamflow':'work-order','Content-Type':'application/pdf','x-work-customer':encodeURIComponent(customer)}})
 assert.equal((await intro(worker.token,'ลูกค้า')).status,403)
 assert.equal((await intro(boss.token,'  ')).status,400)
 assert.equal((await intro(boss.token,'โรงงานตัวอย่าง')).status,200)
 const message=pushes[2].messages[0]
 assert.equal(message.type,'text')
 assert.equal(pushes[2].to,'g2')
 assert.match(message.text,/ชื่องาน +Test\nลูกค้า +โรงงานตัวอย่าง/)
 const download=message.text.split('\n').at(-1)
 const attachment=await mf.dispatchFetch(download)
 assert.equal(attachment.status,200)
 assert.match(attachment.headers.get('content-disposition'),/attachment/)
 assert.match(attachment.headers.get('cache-control'),/no-store/)
 assert.deepEqual(new Uint8Array(await attachment.arrayBuffer()),pdf)
 assert.equal((await mf.dispatchFetch(download.replace(/download=\d{13}/,'download=1000000000000'))).status,404)
 assert.equal((await mf.dispatchFetch(download.replace(/-[a-f0-9]{64}/,'-'+'0'.repeat(64)))).status,404)
 assert.equal((await mf.dispatchFetch(endpoint.replace('?id=','?download='))).status,404)
 console.log('OK customer intro and exact public PDF, expired and invalid tickets rejected')
 console.log('OK LINE image messages, ordered anonymous JPEG access, expiry and sender restrictions')
 await db.prepare("update line_setup set enabled=0 where id=1").run()
 await db.prepare('delete from line_groups').run()
 console.log('OK Work Order selected group, authenticated link, exact PDF and member isolation')
}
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
{
 const snapshot=await call('board',boss.token)
 const before=JSON.parse(snapshot.content)
 const rows={fields:{number:'NEW-08',cause:'test'},roles:{1:'Tech'},ot:[before.tasks[0].logs[0].id],photos:[]}
 const data={revision:snapshot.revision,id:1,action:'report',rows}
 await call('approval',worker.token,data,'approval',403)
 await call('approval',boss.token,{...data,rows:{...rows,ot:['wrong']}},'approval',422)
 await call('approval',boss.token,data,'approval')
 const after=JSON.parse((await call('board',boss.token)).content)
 assert.deepEqual(after.orderReports[1],rows)
 assert.deepEqual(after.tasks,before.tasks)
 assert.deepEqual(after.payments,before.payments)
 assert.ok(!JSON.parse((await call('board',worker.token)).content).orderReports)
 await call('approval',boss.token,data,'approval',409)
 console.log('OK saved report overrides, isolation and unchanged approval and payroll')
}
{
 const groupId='C'+'1'.repeat(32)
 const count=pushes.length
 await db.prepare("insert into line_groups(gid,key,label) values(?,'queue','Group A')").bind(groupId).run()
 await db.prepare('update line_setup set enabled=1 where id=1').run()
 const route='line/inbox'
 const queue=()=>call(route,boss.token)
 const sendEvent=async(id,text,gid=groupId,good=true)=>{
 const body=JSON.stringify({events:[{type:'message',source:{type:'group',groupId:gid},message:{type:'text',id,text}}]})
 const r=await mf.dispatchFetch('https://example.org/api/line/webhook',{method:'POST',headers:{'x-line-signature':createHmac('sha256',good?secret:'bad').update(body).digest('base64')},body})
 assert.equal(r.status,good?200:403)
 }
 const text='แจ้งซ่อม ปั๊มเสีย\nลูกค้า: A\nรายการ: ตรวจระบบ'
 await sendEvent('before',text)
 await call(route,worker.token,undefined,'',403)
 await call(route,worker.token,{action:'toggle',key:'queue',enabled:true},'intake',403)
 await call(route,boss.token,{action:'toggle',key:'queue',enabled:true},'intake')
 await sendEvent('ignored','สวัสดี')
 assert.equal((await queue()).groups.find(g=>g.key==='queue').intakeResult,'format')
 await sendEvent('different',text,'C'+'2'.repeat(32))
 await sendEvent('bad',text,groupId,false)
 assert.equal((await queue()).count,0)
 await sendEvent('a','📋 คำสั่งงาน： ปั๊มเสีย')
 assert.equal((await queue()).groups.find(g=>g.key==='queue').intakeResult,'accepted')
 await sendEvent('a',text)
 assert.equal((await queue()).groups.find(g=>g.key==='queue').intakeResult,'duplicate')
 const pending=await queue()
 assert.equal(pending.count,1)
 assert.equal(pending.rows[0].label,'Group A')
 const requestId=pending.rows[0].id
 assert.equal(pushes.length,count)
 const make=async()=>{
 const v=await call('board',boss.token)
 const b=JSON.parse(v.content)
 b.tasks.unshift({id:b.next++,name:'ปั๊มเสีย',owner:1,owners:[1],state:0,kind:7,steps:[{id:crypto.randomUUID(),name:'ตรวจระบบ',photos:[]}],lineGroup:'queue',due:'2027-01-01',created:'2026-12-20',logs:[]})
 return {scope:'all',revision:v.revision,content:JSON.stringify(b),requestId}
 }
 const data=await make()
 await call('board',worker.token,data,'',403)
 await call('board',boss.token,data)
 assert.equal((await queue()).count,0)
 assert.equal(pushes.length,count+1)
 assert.equal(pushes.at(-1).to,groupId)
 assert.equal(pushes.at(-1).messages[0].type,'flex')
 await call('board',boss.token,await make(),'',409)
 await sendEvent('a',text)
 assert.equal((await queue()).count,0)
 await sendEvent('b',text)
 const rejected=(await queue()).rows[0].id
 await call(route,boss.token,{action:'reject',id:rejected},'intake')
 await call('board',boss.token,{...await make(),requestId:rejected},'',409)
 assert.equal(pushes.length,count+1)
 assert.equal((await queue()).count,0)
 const rulesPath='line/rules'
 await call(rulesPath,worker.token,undefined,'',403)
 const original=await call(rulesPath,boss.token)
 await sendEvent('natural','พรุ่งนี้มอเตอร์ M-12 อาคาร 2 ไม่หมุน ช่วยไปดูด่วนครับ')
 const next=await queue()
 assert.equal(next.count,1)
 const recognized=JSON.parse(next.rows[0].detection)
 assert.equal(recognized.kind,7)
 assert.equal(recognized.priority,2)
 assert.equal(recognized.machine,'M-12')
 assert.equal(recognized.site,'อาคาร 2')
 const rules=[{name:'งานทดสอบ',mode:'all',terms:['เตรียม','อะไหล่'],kind:5,priority:1,enabled:true,group:'queue'}]
 const update={...original,settings:{enabled:false,sensitivity:'normal',rules}}
 await call(rulesPath,worker.token,update,'rules',403)
 await call(rulesPath,boss.token,update,'rules')
 await call(rulesPath,boss.token,update,'rules',409)
 await sendEvent('custom','เตรียมอะไหล่ให้หน้างาน')
 await sendEvent('off','มอเตอร์ไม่หมุน')
 await sendEvent('custom','เตรียมอะไหล่ให้หน้างาน')
 const updated=await queue()
 assert.equal(updated.count,2)
 assert.ok(updated.rows.some(r=>JSON.parse(r.detection).reason.includes('งานทดสอบ')))
 assert.equal(pushes.length,count+1)
 console.log('OK free Thai text, machine, location, priority, custom rule, version and disabled NLP')
 console.log('OK selected LINE group, signed webhook, deduplication, reject, approval and exactly one assignment card')
}
const url='https://script.google.com/macros/s/'+crypto.randomUUID()+'/exec'
const enable=(emailCode,status)=>call('gmail',boss.token,{action:'connect',url,password,emailCode},'',status)
const start=await enable(undefined,202)
assert.equal(start.challenge,'loginEmail')
assert.equal(inbox.length,1)
assert.equal(inbox[0].email,'manager@example.org')
assert.equal((await call('gmail',boss.token)).connected,false)
await enable('bad',202)
assert.equal((await call('gmail',boss.token)).connected,false)
await enable(inbox[0].otp,200)
assert.equal((await call('gmail',boss.token)).connected,true)
const loginMailTest=(name,emailCode,status=403,pass=password)=>call('register','',{action:'login',email:name+'@example.org',password:pass,emailCode},'auth',status)
await loginMailTest('worker',undefined,401,crypto.randomUUID())
assert.equal(inbox.length,1)
await db.prepare('DELETE FROM factors WHERE uid=?').bind(boss.uid).run()
await db.prepare("UPDATE accounts SET level='lead' WHERE uid=?").bind(other.uid).run()
for(const name of ['manager','worker','other']){
 const before=inbox.length
 const step=await loginMailTest(name)
 assert.ok(step.challenge==='loginEmail'&&!step.token&&!step.otp)
 const msg=inbox.at(-1)
 assert.equal(msg.email,name+'@example.org')
 assert.ok(/^\d{8}$/.test(msg.otp)&&!JSON.stringify(step).includes(msg.otp))
 await loginMailTest(name)
 assert.equal(inbox.length,before+1)
 const session=await loginMailTest(name,msg.otp,200)
 const who=await call('board',session.token)
 assert.equal(who.level,name==='manager'?'owner':name==='other'?'lead':'member')
 await loginMailTest(name,msg.otp)
}
await loginMailTest('worker')
const expired=inbox.at(-1).otp
await db.prepare("update challenges set expires=0 where subject like 'mfa:%'").run()
await loginMailTest('worker',expired)
deliveryFails=true
assert.ok(!(await loginMailTest('worker',undefined,503)).token)
deliveryFails=false
await loginMailTest('worker')
const last=inbox.at(-1).otp
for(let attempt=0;attempt<5;attempt++)await loginMailTest('worker',last==='00000000'?'11111111':'00000000')
await loginMailTest('worker',last)
console.log('OK email MFA activation, delivery, resend limit, role checks, expiry, replay, failures and attempt limit')
}finally{await mf.dispose()}
