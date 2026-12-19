import {env} from 'cloudflare:workers'

const origin='https://teamflow-th-87125.sappy-vine-6441.chatgpt.site'
const enc=new TextEncoder()
async function sign(key:string,data:string){
 const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(data))),b=>b.toString(16).padStart(2,'0')).join('')
}
async function relayKey(){
 if(!env.INVITE_SIGNING_KEY)throw Error('missing configuration')
 return sign(env.INVITE_SIGNING_KEY,'Teamflow Gmail relay v1')
}
export async function endpoint(){
 return env.DB!.prepare('SELECT endpoint FROM gmail WHERE id=1').first<string>('endpoint')
}
export async function invoke(url:string,invitation?:{email:string,level:string,id:string,otp?:string}){
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{15,240}\/exec$/.test(url))return false
 const payload=JSON.stringify({time:Date.now(),nonce:crypto.randomUUID(),...invitation})
 const signature=await sign(await relayKey(),payload)
 const signal=AbortSignal.timeout(25000)
 let response=await fetch(url,{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,signature}),signal})
 if(response.status===302||response.status===303){
 const next=new URL(response.headers.get('Location')||'')
 if(next.origin!=='https://script.googleusercontent.com')return false
 response=await fetch(next.href,{redirect:'error',signal})
 }
 if(!response.ok)return false
 const result=await response.json() as any
 return result?.ok===true&&result.proof===await sign(await relayKey(),'ack:'+signature)
}
export async function script(){
 return `// Teamflow — เก็บสคริปต์นี้เป็นส่วนตัว ห้ามแชร์สิทธิ์แก้ไข
function doPost(e) {
  const key = "${await relayKey()}";
  function mac(s) {
    return Utilities.computeHmacSha256Signature(s,key,Utilities.Charset.UTF_8)
      .map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2)}).join('');
  }
  const request=JSON.parse(e.postData.contents);
  if(mac(request.payload)!==request.signature) throw Error('Invalid signature');
  const data=JSON.parse(request.payload);
  if(Math.abs(Date.now()-data.time)>120000) throw Error('Expired');
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const cache=CacheService.getScriptCache();
    if(cache.get(data.nonce)) throw Error('Already processed');
    cache.put(data.nonce,'1',300);
    if(data.email && data.otp){
      MailApp.sendEmail({to:data.email,subject:'ยืนยันอีเมล Teamflow',body:'รหัสยืนยันของคุณ '+data.otp+' ใช้ได้ 10 นาที ห้ามส่งต่อรหัสนี้',name:'Teamflow'});
    } else if(data.email){
      const lead=data.level==='lead';
      const link='${origin}'+(lead?'/':'/jobs')+'#invite='+encodeURIComponent(data.id);
      const lines=['สวัสดีครับ','คุณได้รับเชิญเข้าร่วม Teamflow ในฐานะ'+(lead?'หัวหน้า':'สมาชิกทั่วไป'),
        lead?'เปิดระบบจัดการงานทีม':'เปิดหน้าปฏิบัติงานของคุณ',link,
        'ลงชื่อเข้าใช้ด้วย '+data.email+' ภายใน 7 วัน หากได้รับอีเมลนี้โดยไม่คาดหมาย โปรดละเว้น'];
      MailApp.sendEmail({to:data.email,subject:lead?'คำเชิญเข้าจัดการทีมใน Teamflow':'คำเชิญเปิดงานที่ได้รับมอบหมายใน Teamflow',body:lines.join('\\n\\n'),name:'Teamflow'});
    } else { MailApp.getRemainingDailyQuota(); }
    return ContentService.createTextOutput(JSON.stringify({ok:true,proof:mac('ack:'+request.signature)})).setMimeType(ContentService.MimeType.JSON);
  } finally {lock.releaseLock()}
}`
}
