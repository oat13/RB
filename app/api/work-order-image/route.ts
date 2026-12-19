import {env} from 'cloudflare:workers'
export async function GET(req:Request){
 const name=new URL(req.url).searchParams.get('page')||''
 const missing=()=>new Response(null,{status:404})
 if(!env.BUCKET)return missing()
 if(!/^\d{13}-[a-f0-9]{64}\.jpg$/.test(name))return missing()
 const key='line-pages/'+name
 if(Number(name.slice(0,13))<=Date.now())return missing()
 const image=await env.BUCKET!.get(key)
 if(!image)return missing()
 return new Response(image.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})
}
