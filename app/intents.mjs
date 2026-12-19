import {parseLineOrder} from './line-order.mjs'
export const defaultRules={enabled:true,sensitivity:'normal',rules:[]}
export const categories={5:'ทั่วไป',6:'ตรวจเช็ก',7:'ซ่อมบำรุง',0:'ข้ามข้อความ'}
export function validateRules(value){
 if(typeof value?.enabled!=='boolean'||!['strict','normal','wide'].includes(value.sensitivity)||!Array.isArray(value.rules)||value.rules.length>50)throw Error('ตรวจการตั้งค่าและจำนวนกฎ (สูงสุด 50 กฎ)')
 const rules=value.rules.map((r,i)=>{
 const fail=()=>{throw Error('ตรวจชื่อกฎและคำค้นในกฎที่ '+(i+1))}
 if(!r||typeof r.enabled!=='boolean'||!['any','all','similar'].includes(r.mode)||![0,5,6,7].includes(r.kind)||![0,1,2].includes(r.priority))fail()
 if(typeof r.name!=='string'||!r.name.trim()||r.name.length>80||typeof r.group!=='string'||r.group.length>100)fail()
 if(!Array.isArray(r.terms)||!r.terms.length||r.terms.length>20||r.terms.some(t=>typeof t!=='string'||!normalize(t)||t.length>160))fail()
 return {name:r.name.trim(),terms:r.terms.map(t=>t.trim()),mode:r.mode,kind:r.kind,priority:r.priority,enabled:r.enabled,group:r.group}
 })
 return {enabled:value.enabled,sensitivity:value.sensitivity,rules}
}

const normalize=s=>s.normalize('NFC').toLowerCase().replace(/[\u200B-\u200F\uFEFF]/gu,'').replace(/เช็ค/g,'เช็ก').replace(/ปั้ม/g,'ปั๊ม').replace(/คับ/g,'ครับ').trim()
const compact=s=>normalize(s).replace(/[\s\p{P}\p{S}]+/gu,'')
const examples=[
 [7,'น้ำรั่วตรงข้อต่อช่วยจัดการให้ที|สายพานเครื่องลำเลียงขาด|ปั๊มมีเสียงดังผิดปกติ|แอร์ไม่เย็นเลยครับ|เครื่องจักรสตาร์ทไม่ติด|มอเตอร์ร้อนมาก|ไฟดับทั้งชั้น|ขอช่างเข้าไปแก้ไขด่วน|เครื่องเปิดไม่ขึ้น|ท่อน้ำแตก|ช่วยเปลี่ยนลูกปืนให้หน่อย|ระบบลมมีปัญหา'],
 [6,'ฝากช่างเข้าไปดูเครื่องหน่อย|ช่วยวัดแรงดันให้ที|ขอให้ทีมตรวจสอบระบบไฟ|เข้าไปดูหน้างานให้หน่อย|พรุ่งนี้เข้าเช็กสภาพเครื่องจักร|รบกวนตรวจความเรียบร้อย|ขอคนไปทดสอบระบบ|ตามช่างไปดูให้ที'],
 [5,'ฝากทีมขนของไปส่งที่โรงงาน|ช่วยติดตั้งอุปกรณ์ที่ไซต์งาน|พรุ่งนี้ไปทำความสะอาดพื้นที่|ขอคนช่วยย้ายเครื่องจักร|รบกวนจัดเตรียมอุปกรณ์ให้ด้วย'],
 [0,'ซ่อมเรียบร้อยแล้ว|ขอบคุณที่ช่วยตรวจสอบ|รบกวนส่งรูปให้ที|แจ้งผลการตรวจสอบ|ตรวจเสร็จแล้วครับ|วันนี้ไปกินข้าวกันไหม|งานถึงไหนแล้ว|รออะไหล่อยู่']
]
// Character n-grams tolerate Thai words joined without spaces and spelling variants.
function grams(s){
 const v=compact(s).replace(/ครับ|ค่ะ|นะคะ|ด้วยนะ/g,'')
 const set=new Set()
 for(let i=0;i<v.length-1;i++){
 set.add(v.slice(i,i+2))
 if(i+2<v.length)set.add(v.slice(i,i+3))
 }
 return set
}
function similarity(a,b){
 let shared=0
 for(const token of b)if(a.has(token))shared++
 return shared/Math.sqrt(a.size*b.size||1)
}
const corpus=examples.flatMap(([kind,text])=>text.split('|').map(v=>[kind,grams(v)]))
function classify(text,mode){
 const s=compact(text)
 const maintenance=/ซ่อม|แก้ไข|เปลี่ยน|บำรุง|อุดรอย|แก้งาน|ล้างแอร์|เติมน้ำมัน|แก้ปัญหา|แก้ให้|ซ่อมแซม|เซอร์วิส|overhaul/
 const inspect=/ตรวจ|เช็ก|ทดสอบ|สำรวจ|วัดค่า|วัดแรงดัน|ไปดู|เข้าดู|มาดู|ดูให้|ดูหน่อย|ดูเครื่อง|ดูระบบ|ดูปั๊ม|ดูอาการ|ดูงาน|ตรวจสภาพ|inspection/
 const general=/ติดตั้ง|ทำความสะอาด|ขนของ|ขนย้าย|จัดเตรียม|จัดส่ง|ประกอบ|รื้อถอน|เดินสาย|ย้ายเครื่อง|ส่งของ|เก็บงาน|เตรียมอะไหล่|เก็บตัวอย่าง|จัดทีม|จัดการ|เข้าหน้างาน/
 const asset=/เครื่อง|ปั๊ม|ปั๊มน้ำ|มอเตอร์|ไฟฟ้า|ไฟไม่ติด|ไฟดับ|น้ำไม่ไหล|ฝ้าเพดาน|หลังคา|ก๊อก|ปลั๊ก|ตู้ไฟ|ท่อ|วาล์ว|ระบบ|สายพาน|เกียร์|พัดลม|คอมเพรสเซอร์|ถัง|หม้อแปลง|แอร์|ลิฟต์|ประตู|หลอดไฟ|อุปกรณ์|ลูกปืน|เบรกเกอร์|เซ็นเซอร์|แบริ่ง|ป้ายไฟ|ตู้คอนโทรล|ไฮดรอลิก|pump|motor|conveyor|compressor|chiller|plc/
 const fault=/ไม่ทำงาน|ไม่เดิน|ไม่หมุน|ไม่ติด|ไม่เย็น|เปิดไม่ได้|เสีย(?!ง)|รั่ว|น้ำหยด|ผิดปกติ|เสียงดัง|ดับ|ชำรุด|แตก|หัก|ขาด|ช็อต|ร้อนจัด|ร้อนมาก|สั่นแรง|สะดุด|ค้าง|มีปัญหา|ไม่ขึ้น|ไม่ไหล|ไม่ออก|ไม่จ่าย|แรงดันตก|ไหม้|เออเรอร์|อาการ|alarm|error|trip/
 const request=/รบกวน|ช่วย|ฝาก|วาน|จัดคน|ขอคน|ขอทีม|ขอช่าง|ส่งช่าง|ตามช่าง|ขอให้|ให้ช่าง|ให้ทีม|ให้หน่อย|ให้ที|หน่อย|ด้วยครับ|ด้วยค่ะ|ต้องการ|เข้าไป|เข้ามา|ไปที่|พรุ่งนี้|วันนี้|ด่วน|โปรด|กรุณา|ต้องไป|ต้องทำ/
 const action=maintenance.test(s)||inspect.test(s)||general.test(s)
 const problem=fault.test(s)
 const machine=asset.test(s)||/\b[a-z]{1,5}[- ]?\d{2,}\b/i.test(text)
 const ask=request.test(s)
 const tokens=grams(text.slice(0,320))
 let closest=0,category=0
 for(const [kind,ref] of corpus){
 const score=similarity(tokens,ref)
 if(score>closest){closest=score;category=kind}
 }
 if(!category&&closest>.65)return null
 const reasons=[]
 if(action)reasons.push('การปฏิบัติงาน')
 if(ask)reasons.push('คำขอหรือกำหนดเวลา')
 if(machine)reasons.push('อุปกรณ์')
 if(problem)reasons.push('อาการขัดข้อง')
 const match=mode==='strict'?(ask&&(action||machine&&problem)||action&&machine&&problem):
 (action&&(ask||machine)||problem&&(machine||ask)||/ขอช่าง|ส่งช่าง|จัดช่าง|ขอทีมช่าง/.test(s)||category&&closest>=(mode==='wide'?.43:.63)||
 mode==='wide'&&(ask&&machine||action&&s.length>=6))
 if(!match)return null
 const kind=problem||maintenance.test(s)?7:inspect.test(s)?6:general.test(s)?5:category||5
 return {kind,reason:'NLP · '+(reasons.length?reasons.join(' + '):'คล้ายตัวอย่างคำสั่งงาน')}
}
export function detectOrder(text,settings=defaultRules,group='',received=Date.now()){
 const skip=reason=>({accepted:false,reason,fields:null})
 if(typeof text!=='string'||!text.trim()||text.length>5000)return skip('ข้อความไม่ถูกต้องหรือยาวเกินไป')
 const s=compact(text)
 const explicit=parseLineOrder(text)
 const priority=/เร่งด่วน|ด่วน|ทันที|ฉุกเฉิน|urgent/i.test(s)&&!s.includes('ไม่ด่วน')?2:1
 const accept=(kind,reason,rank=priority)=>{
 const fields=explicit||parseLineOrder('สั่งงาน '+text.trim().slice(0,4980))
 if(!fields)return skip('ไม่พบชื่องาน')
 if(!explicit){
 const machine=text.match(/\b[A-Za-z]{1,8}-\d{1,6}[A-Za-z]?\b/)
 if(!fields.machine&&machine)fields.machine=machine[0]
 const site=text.match(/(?:อาคาร|โซน|ชั้น|ไลน์|ห้อง)\s*(?:[A-Za-z0-9๐-๙]+|ประชุม|เครื่อง|ไฟฟ้า|น้ำ)/)
 if(!fields.site&&site)fields.site=site[0]
 const relative=s.includes('มะรืน')?2:s.includes('พรุ่งนี้')?1:s.includes('วันนี้')?0:null
 if(!fields.due&&relative!==null)fields.due=new Date(received+7*3600000+relative*86400000).toISOString().slice(0,10)
 }
 fields.desc=fields.desc.slice(0,4000)
 return {accepted:true,reason,fields:{...fields,kind,priority:rank}}
 }
 const rules=settings.rules.filter(r=>r.enabled&&(!r.group||r.group===group))
 const normalized=normalize(text)
 const sampleTokens=grams(text.slice(0,400))
 const matches=r=>r.mode==='similar'?r.terms.some(t=>similarity(sampleTokens,grams(t))>=.55):
 r.terms[r.mode==='all'?'every':'some'](term=>normalized.includes(normalize(term)))
 const blocked=rules.find(r=>r.kind===0&&matches(r))
 if(blocked)return skip('กฎยกเว้น · '+blocked.name)
 if(/ไม่ต้อง(ซ่อม|ไป|เข้า|ทำ|ตรวจ|เช็ก|เปลี่ยน|มา)|ยกเลิก(งาน|การ|คำสั่ง|แจ้ง|ซ่อม)|งด(งาน|ซ่อม|ตรวจ)|ยังไม่ต้อง|ไม่ต้องแล้ว|ไม่ต้องส่งช่าง|ไม่ต้องให้|ยังไม่ให้/.test(s))return skip('พบการยกเลิกหรือปฏิเสธงาน')
 if(!explicit&&/เสร็จแล้ว|เสร็จเรียบร้อย|เรียบร้อยแล้ว|ซ่อมแล้ว|ตรวจแล้ว|เช็กแล้ว|ถึงไหนแล้ว|ไปหรือยัง|เสร็จหรือยัง|เสร็จยัง|เสร็จรึยัง|ปิดงานแล้ว|ใช้งานได้แล้ว|ทำงานปกติ|กำลังซ่อม|กำลังตรวจ|ขอบคุณที่|^รายงานผล|^สรุปผล/.test(s)&&!/(อีกครั้ง|รอบใหม่|ยังเสีย|ยังไม่ทำงาน|ยังรั่ว|แต่ยัง|เสียอีก)/.test(s))return skip('แจ้งผลหรือติดตามงานเดิม')
 const rule=rules.find(r=>r.kind!==0&&matches(r))
 if(rule)return accept(rule.kind,'Rulebase · '+rule.name,rule.priority)
 if(explicit)return accept(explicit.kind,'คำสั่งขึ้นต้น')
 if(!settings.enabled)return skip('ปิด NLP อยู่')
 if(/(เช็ก|ตรวจสอบ|ตรวจ)(สลิป|ยอดเงิน|ค่าแรง|บัญชี|เงินโอน)|ส่ง(รูป|ภาพ|รายงาน|เอกสาร)|ขอ(รูป|ภาพ|รายงาน)|^เดี๋ยว.*(ไปดู|เข้าไป|จัดการ|ตรวจ|แก้ให้)|ไม่มีปัญหา|ไม่ได้เสีย|ไม่เสียแล้ว|ไม่มีอาการ|ไม่พบปัญหา|ไม่รั่วแล้ว|^(เมื่อวาน|เมื่อเช้า).{1,150}แล้ว|^กำลัง(ไป|เข้า|ดำเนินการ)/.test(s)&&!/(แต่ยัง|เสียอีก|ยังไม่ทำงาน|ยังรั่ว)/.test(s))return skip('แจ้งผลหรือสนทนาทั่วไป')
 const result=classify(text,settings.sensitivity)
 return result?accept(result.kind,result.reason):skip('ยังไม่พบคำขอทำงานหรืออาการขัดข้องที่ชัดเจน')
}
