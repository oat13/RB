import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../../chatgpt-auth'
export const ownerHash=()=>env.OWNER_EMAIL_HASH

// An existing, authenticated Sites identity can enroll its own password once.
// Neither an email string nor a new sign-up can claim a pre-existing uid.
export async function legacyIdentity(){
 const user=await getChatGPTUser()
 if(!user)return null
 const row=await env.DB!.prepare(`SELECT uid FROM principal WHERE id=1 AND uid=?
 UNION SELECT uid FROM accounts WHERE uid=? AND lower(trim(email))=?`)
 .bind(user.userId,user.userId,user.email.trim().toLowerCase()).first<{uid:string}>()
 return row?{uid:row.uid,email:user.email}:null
}
