import {env} from 'cloudflare:workers'
import {headers} from 'next/headers'
const encoder=new TextEncoder()
export const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join('')
export const digest=async(value:string)=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))
export const sessionKey=async()=> (await headers()).get('x-teamflow-session')||''
export async function identity(){
 const token=await sessionKey()
 if(!/^v[34]\.(?:m\.)?[a-f0-9]{64}$/.test(token))return null
 return env.DB!.prepare(`SELECT s.uid,c.email,CASE WHEN p.uid IS NOT NULL THEN 'owner' WHEN a.level='lead' THEN 'lead' ELSE 'member' END AS level
 FROM sessions s JOIN credentials c ON s.uid=c.uid
 LEFT JOIN principal p ON p.id=1 AND p.uid=s.uid LEFT JOIN accounts a ON a.uid=s.uid
 WHERE c.verified=1 AND s.digest=? AND s.expires>? AND (p.uid IS NOT NULL OR a.uid IS NOT NULL) AND (coalesce(a.level,'member')!='lead' AND p.uid IS NULL OR (?=1 AND EXISTS(SELECT 1 FROM factors f WHERE f.uid=s.uid)) OR ?=1)`)
 .bind(await digest(token),Date.now(),token.startsWith('v3.m.')?1:0,token.startsWith('v4.m.')?1:0).first<{uid:string,email:string,level:'owner'|'lead'|'member'}>()
}
