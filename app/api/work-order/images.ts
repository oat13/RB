import {env} from 'cloudflare:workers'
import {digest,hex} from '../access/identity'
import {mediaType} from '../security/upload.mjs'
import {pushMessages,unseal} from '../line/client'
import type {Group} from '../line/groups'

async function cleanup(){
 const bucket=env.BUCKET!
 const list=await bucket.list({prefix:'line-pages/',limit:50})
 const old=list.objects.filter(o=>Number(o.key.split('/')[1].slice(0,13))<=Date.now())
 if(old.length)await bucket.delete(old.map(o=>o.key))
}
export async function sendImages(req:Request,id:string,group:Group,sealed:string){
 const fail=(status:number,error:string)=>Response.json({error},{status})
 const size=Number(req.headers.get('content-length'))
 if(!size||size>5100000||!req.headers.get('content-type')?.startsWith('multipart/form-data;'))return fail(413,'ขนาดชุดภาพไม่ถูกต้อง')
 const data=await req.formData().catch(()=>null)
 const pages=data?.getAll('pages')||[]
 if(!pages.length||pages.length>5)return fail(400,'ส่งได้ครั้งละ 1–5 หน้า')
 const files=[]
 for(const page of pages){
 if(typeof page==='string'||page.type!=='image/jpeg'||page.size>950000)return fail(400,'ขนาดหรือชนิดภาพไม่ถูกต้อง')
 const bytes=new Uint8Array(await page.arrayBuffer())
 if(mediaType(bytes)!=='image/jpeg')return fail(400,'ไฟล์รูปภาพไม่ถูกต้อง')
 files.push(bytes)
 }
 const {token}=await unseal(sealed)
 const messages=[]
 const expires=Number(id.slice(0,13))+86400000
 if(expires<Date.now()+60000)return fail(409,'กรุณาสร้างตัวอย่างใหม่')
 for(const [i,file] of files.entries()){
 const hash=hex(await crypto.subtle.digest('SHA-256',file))
 const secret=await digest(JSON.stringify([env.INVITE_SIGNING_KEY,'line-page',id,group.gid,i,hash]))
 const name=expires+'-'+secret+'.jpg'
 await env.BUCKET!.put('line-pages/'+name,file,{httpMetadata:{contentType:'image/jpeg'}})
 const url='https://rb.oat-anuchai13.workers.dev/api/work-order-image?page='+name
 messages.push({type:'image',originalContentUrl:url,previewImageUrl:url})
 }
 const status=await pushMessages(token,group.gid,messages,id.slice(14))
 await cleanup().catch(()=>{})
 if(status!=='sent')return fail(502,status==='unknown'?'ยังยืนยันผลไม่ได้ ลองส่งซ้ำด้วยตัวอย่างเดิม':'LINE ไม่รับภาพ กรุณาตรวจสอบบอตและกลุ่ม')
 return Response.json({sent:true,count:messages.length})
}
