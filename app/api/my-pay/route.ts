import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
import {personalSummary} from './personal'

export async function GET(request:Request){
 const user=await identity()
 const headers={'Cache-Control':'private, no-store'}
 if(user?.level!=='member')return new Response(null,{status:403,headers})
 const query=new URL(request.url).searchParams
 const from=query.get('from')??'',to=query.get('to')??'9999-12-31'
 const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
 if((from&&!valid(from))||!valid(to)||from>to)return new Response(null,{status:400,headers})
 const raw=await env.DB!.prepare('select content from board where id=1').first<string>('content')
 return Response.json(personalSummary(raw?JSON.parse(raw):null,user.uid,from,to),{headers})
}
