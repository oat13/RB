import {env} from 'cloudflare:workers'
const encoder=new TextEncoder()
export async function passwordKey(password:string,salt:string){
 // Workers caps each PBKDF2 call at 100,000 iterations. Chain six serial stages.
 let key=encoder.encode(password)
 for(let i=0;i<6;i++){
 const base=await crypto.subtle.importKey('raw',key,'PBKDF2',false,['deriveBits'])
 key=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:encoder.encode('teamflow-v1:'+salt+':'+i)},base,256))
 }
 return key
}
export async function limited(key:string,max:number){
 const now=Date.now()
 const row=await env.DB!.prepare(`INSERT INTO throttles(key,count,expires) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
 expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count`)
 .bind(key,now+600000,now,now).first<number>('count')
 return !row||row>max
}

export async function recheck(uid:string,password:string){
 if(!password||password.length>128||await limited('pay:'+uid,6))return false
 const c=await env.DB!.prepare('SELECT salt,verifier FROM credentials WHERE uid=?').bind(uid).first<{salt:string,verifier:string}>()
 const ok=!!c&&(crypto.subtle as SubtleCrypto & {timingSafeEqual(a:Uint8Array,b:Uint8Array):boolean}).timingSafeEqual(await passwordKey(password,c.salt),Uint8Array.from(c.verifier.match(/../g)!,v=>parseInt(v,16)))
 if(ok)await env.DB!.prepare('DELETE FROM throttles WHERE key=?').bind('pay:'+uid).run()
 return ok
}
