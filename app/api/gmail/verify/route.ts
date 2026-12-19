import {claim} from '../mail'
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>8192)return new Response(null,{status:400})
 const proof=await claim(await req.json().catch(()=>null))
 return proof?Response.json({proof}):new Response(null,{status:403})
}
