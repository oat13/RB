import {env} from 'cloudflare:workers'
const same=(a:any,b:any)=>JSON.stringify(a)===JSON.stringify(b)
const text=(s:any,n:number)=>typeof s==='string'&&s.length<=n
function fixed(a:any,b:any,allowed:string[]){
 const strip=(v:any)=>Object.fromEntries(Object.entries(v).filter(([k])=>!allowed.includes(k)).sort(([a],[b])=>a.localeCompare(b)))
 return same(strip(a),strip(b))
}
export async function mayUpdate(before:any,after:any,uid:string){
 if(!fixed(before,after,['tasks'])||!Array.isArray(after.tasks)||before.tasks.length!==after.tasks.length)return false
 let changed=0
 for(const [i,t] of after.tasks.entries()){
 const old=before.tasks[i]
 if(same(t,old))continue
 if(++changed>1||!fixed(old,t,['state','steps','note','worked','costs','updated','logs']))return false
 if(old.state===3||![0,1].includes(t.state)||!text(t.note,4000)||!/^\d{4}-\d{2}-\d{2}$/.test(t.updated)||!text(t.worked,10)||(t.worked&&!/^\d{4}-\d{2}-\d{2}$/.test(t.worked)))return false
 if(!Array.isArray(t.logs)||t.logs.some((l:any)=>!l||Object.keys(l).some(k=>!['id','start','end','pause'].includes(k))))return false
 if(old.logs.some((l:any)=>!t.logs.some((n:any)=>n.id===l.id)))return false
 const costs=t.costs??[]
 if(!Array.isArray(costs)||costs.length<(old.costs||[]).length)return false
 for(const [j,c] of costs.entries()){
 if(!text(c.id,64)||!text(c.name,160)||!c.name.trim()||!text(c.amount,16)||!Number.isFinite(Number(c.amount))||Number(c.amount)<=0||Number(c.amount)>99999999||Object.keys(c).length!==3)return false
 if(old.costs?.[j]&&old.costs[j].id!==c.id)return false
 }
 if(!Array.isArray(t.steps)||t.steps.length!==(old.steps||[]).length)return false
 for(const [j,s] of t.steps.entries()){
 const prev=old.steps[j]
 if(!fixed(prev,s,['note','result','photos'])||!text(s.note,1000)||!['รอตรวจ','กำลังตรวจ','ปกติ','พบปัญหา','รอซ่อม','กำลังซ่อม','ซ่อมแล้ว','รออะไหล่','ผ่านการทดสอบ','ไม่ผ่านการทดสอบ'].includes(s.result))return false
 if(!Array.isArray(s.photos)||s.photos.length<prev.photos.length)return false
 for(const [k,p] of s.photos.entries()){
 if(!text(p.caption,180)||!['ขณะตรวจ','ก่อนซ่อม','ระหว่างซ่อม','หลังซ่อม','ใบเสร็จ','อื่น ๆ'].includes(p.phase)||!text(p.key,36)||!/^[a-f0-9-]{36}$/.test(p.key)||Object.keys(p).length!==3)return false
 if(k<prev.photos.length){if(prev.photos[k].key!==p.key)return false}
 else {
 const meta=(await env.BUCKET?.head('evidence/'+p.key))?.customMetadata
 if(meta?.uploader!==uid||meta?.task!==String(old.id))return false
 }
 }
 }
 }
 return changed===1
}
