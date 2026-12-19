const command=/^(#งาน|#?(?:คำสั่งงาน|สั่งงาน|แจ้งงาน|แจ้งซ่อม|ตรวจเช็ก|ตรวจเช็ค|รับงาน|สร้างงาน|ใบสั่งงาน|งานซ่อม|work[ -]?order))(?:[\s:：–—-]+)([\s\S]+)$/iu
export function parseLineOrder(text){
 if(typeof text!=='string'||text.length>5000)return null
 const clean=text.normalize('NFC').replace(/[\u200b-\u200f\u2060\ufeff]/gu,'').trim()
 .replace(/^(?:@[^\r\n]{1,60}?\s+)?[\p{Extended_Pictographic}\ufe0f\s*•📋]*(?=#?(?:งาน|คำสั่งงาน|สั่งงาน|แจ้ง|ตรวจ|รับงาน|สร้างงาน|ใบสั่งงาน|work))/iu,'')
 .replace(/^#\s+/,'#')
 const match=clean.match(command)
 if(!match||!match[2].trim())return null
 const [title,...lines]=match[2].replace(/^(?:ชื่องาน|หัวข้อ)\s*[:：]\s*/,'').trim().split(/\r?\n/)
 if(!title.trim())return null
 const kind=/^#?(แจ้งซ่อม|งานซ่อม)/.test(clean)?7:/^#?ตรวจเช็[กค]/.test(clean)?6:5
 const fields={site:undefined,machine:undefined,due:undefined,name:Array.from(title.trim()).slice(0,100).join(''),kind,workOrder:{},topics:[]}
 const details=title.length>100?[title]:[]
 for(const line of lines){
 const parts=line.match(/^\s*(ลูกค้า|สถานที่|พื้นที่|เครื่องจักร|กำหนดส่ง|รายการ|งานย่อย|รายละเอียด)\s*[:：]\s*(.+)$/)
 if(!parts){details.push(line);continue}
 const [,label,raw]=parts,v=raw.trim()
 if(label==='ลูกค้า'&&v.length<=100&&!fields.workOrder.customer)fields.workOrder.customer=v
 else if(['สถานที่','พื้นที่'].includes(label)&&v.length<=160&&!fields.site)fields.site=v
 else if(label==='เครื่องจักร'&&v.length<=160&&!fields.machine)fields.machine=v
 else if(label==='กำหนดส่ง'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v)fields.due=v
 else if(['รายการ','งานย่อย'].includes(label)&&v.length<=200&&v)fields.topics.push(v)
 else details.push(label==='รายละเอียด'?v:line)
 }
 fields.desc=details.join('\n').trim()
 if(!fields.topics.length)fields.topics.push(fields.name)
 return fields
}
