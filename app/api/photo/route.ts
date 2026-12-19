import {mediaType} from '../security/upload.mjs'
import {myTasks} from '../board/scope'
import {fieldIdentity} from '../card/access'
import {env} from 'cloudflare:workers'
export async function POST(request:Request){
 const user=await fieldIdentity()
 if(!user)return new Response(null,{status:401})
 if(!env.BUCKET)return Response.json({error:"ยังไม่ได้เปิดใช้งานพื้นที่จัดเก็บรูป"},{status:503})
 if(request.headers.get('content-type')!=='image/jpeg'||Number(request.headers.get('content-length'))>5000000)return new Response(null,{status:415})
 const task=request.headers.get('x-task-id')||''
 if(user.level==='member'&&!(await myTasks(user.uid,user.card)).some((t:any)=>String(t.id)===task))return new Response(null,{status:403})
 const bytes=new Uint8Array(await request.arrayBuffer())
 if(bytes.length>5000000||mediaType(bytes)!=='image/jpeg')return new Response(null,{status:400})
 const key=crypto.randomUUID()
 await env.BUCKET!.put('evidence/'+key,bytes,{customMetadata:{uploader:user.uid,task},httpMetadata:{contentType:'image/jpeg'}})
 return Response.json({key})
}
export async function GET(request:Request){
 const user=await fieldIdentity()
 if(!user)return new Response(null,{status:401})
 if(!env.BUCKET)return Response.json({error:"ยังไม่ได้เปิดใช้งานพื้นที่จัดเก็บรูป"},{status:503})
 const key=new URL(request.url).searchParams.get('id')
 if(!key||!/^[a-f0-9-]{36}$/.test(key))return new Response(null,{status:400})
 if(user.level==='member'){
 const tasks=await myTasks(user.uid,user.card)
 if(!tasks.some((t:any)=>t.steps?.some((s:any)=>s.photos?.some((p:any)=>p.key===key))))return new Response(null,{status:404})
 }
 const file=await env.BUCKET!.get('evidence/'+key)
 if(!file)return new Response(null,{status:404})
 return new Response(file.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
