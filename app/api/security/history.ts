import {env} from 'cloudflare:workers'
export function record(actor:string,action:string,detail:unknown){
 return env.DB!.prepare('INSERT INTO history(stamp,actor,action,detail) SELECT ?,?,?,? WHERE changes()=1')
 .bind(Date.now(),actor,action,JSON.stringify(detail))
}
export function changes(before:any,after:any){
 function collect(b:any){
 const items=new Map<string,unknown>()
 for(const p of b?.people||[])items.set('rate/'+p.id,p.wage??null)
 for(const t of b?.tasks||[]){
 items.set('task/'+t.id,[t.state,t.owners??[t.owner]])
 for(const l of t.logs||[])items.set('time/'+t.id+'/'+l.id,[l.person,l.start,l.end,l.pause,l.rate])
 }
 for(const p of b?.payments||[])items.set('payment/'+p.id,[p.person,p.amount,p.date,p.voidAt,p.confirmedAt,!!p.slip])
 return items
 }
 const a=collect(before),b=collect(after)
 return [...new Set([...a.keys(),...b.keys()])].filter(k=>JSON.stringify(a.get(k))!==JSON.stringify(b.get(k))).map(k=>[k,a.get(k)??null,b.get(k)??null])
}
export async function save(update:D1PreparedStatement,actor:string,action:string,revision:number,before:string|null,after:any,extra:object={},tail:D1PreparedStatement[]=[]){
 const db=env.DB!,now=Date.now()
 const detail={revision:revision+1,...extra,changes:changes(before?JSON.parse(before):null,after)}
 const result=await db.batch([
 db.prepare('INSERT OR IGNORE INTO snapshots SELECT revision,?,content FROM board WHERE id=1 AND revision=? AND NOT EXISTS(SELECT 1 FROM snapshots WHERE stamp>?)').bind(now,revision,now-3600000),
 update,record(actor,action,detail),...tail,
 db.prepare('DELETE FROM snapshots WHERE stamp<? OR revision NOT IN (SELECT revision FROM snapshots ORDER BY revision DESC LIMIT 168)').bind(now-7*86400000),
 db.prepare('DELETE FROM direct_line WHERE (pair IS NOT NULL AND expires<=?) OR NOT EXISTS(SELECT 1 FROM board b,json_each(b.content,\'$.people\') p WHERE json_extract(p.value,\'$.id\')=direct_line.person)').bind(now),
 db.prepare('DELETE FROM challenges WHERE expires<=?').bind(now),
 db.prepare('DELETE FROM job_cards WHERE expires<=?').bind(now),
 db.prepare('DELETE FROM history WHERE stamp<?').bind(now-365*86400000)
 ])
 return result[1]
}
