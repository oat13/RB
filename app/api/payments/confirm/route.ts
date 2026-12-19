import {save} from '../../security/history'
import {env} from 'cloudflare:workers'
import {identity} from '../../access/identity'
import {ownPayments} from '../../my-pay/personal'
import {proof} from '../review'
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(request:Request){
 const user=await identity()
 if(user?.level!=='member'||request.headers.get('x-teamflow')!=='confirm-receipt'||!request.headers.get('content-type')?.startsWith('application/json'))return json({},403)
 const body=await request.json().catch(()=>null) as any
 if(!body||typeof body.id!=='string'||body.accepted!==true||typeof body.proof!=='string')return json({},400)
 for(let attempt=0;attempt<3;attempt++){
 const row=await env.DB!.prepare('select revision,content from board where id=1').first<{revision:number,content:string}>()
 if(!row)return json({},404)
 const board=JSON.parse(row.content)
 const payment=ownPayments(board,user.uid).find((p:any)=>p.id===body.id)
 if(!payment?.slip)return json({},404)
 if(body.amount!==payment.amount||body.proof!==await proof(user.uid,payment))return json({},403)
 if(payment.confirmedAt)return json({confirmedAt:payment.confirmedAt})
 if(!env.BUCKET)return json({error:'ยังไม่ได้เปิดใช้งานพื้นที่จัดเก็บสลิป'},503)
 if(!await env.BUCKET!.head('payroll/'+payment.slip))return json({},404)
 payment.confirmedAt=Date.now()
 payment.confirmedBy=user.uid
 const content=JSON.stringify(board)
 if(new TextEncoder().encode(content).length>1800000)return json({},413)
 const saved=await save(env.DB!.prepare('update board set content=?,revision=revision+1 where id=1 and revision=?').bind(content,row.revision),user.email,'ยืนยันรับเงิน',row.revision,row.content,board,{id:body.id})
 if(saved.meta.changes)return json({confirmedAt:payment.confirmedAt})
 }
 return json({},409)
}
