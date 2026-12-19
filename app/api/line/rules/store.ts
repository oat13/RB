import {env} from 'cloudflare:workers'
import {defaultRules} from '../../../intents.mjs'
export async function readRules(){
 const row=await env.DB!.prepare('SELECT content,revision FROM line_rules WHERE id=1').first<{content:string,revision:number}>()
 return row?{settings:JSON.parse(row.content),revision:row.revision}:{settings:defaultRules,revision:0}
}
