import {env} from 'cloudflare:workers'
import {identity} from '../access/identity'
import {endpoint,invoke,script} from './mail'
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
export async function GET(){
 if((await identity())?.level!=='owner')return json({},403)
 return json({connected:!!await endpoint()})
}
export async function POST(req:Request){
 if((await identity())?.level!=='owner'||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
 const body=await req.json() as any
 if(body.action==='script')return json({code:await script()})
 if(body.action==='connect'&&typeof body.url==='string'){
 const url=body.url.trim()
 if(!await invoke(url).catch(()=>false))return json({},422)
 await env.DB!.prepare('INSERT OR REPLACE INTO gmail(id,endpoint) VALUES(1,?)').bind(url).run()
 return json({connected:true})
 }
 return json({},400)
}
