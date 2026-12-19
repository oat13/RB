import assert from 'node:assert/strict'
import {defaultRules,detectOrder,validateRules} from '../app/intents.mjs'
for(const [s,k] of [['แอร์ห้องประชุมไม่เย็น',7],['แจ้งซ่อม ปั๊มเสีย',7],['ช่วยเช็คเกียร์ทีครับ',6],['พรุ่งนี้ไปดูระบบหน่อย',6],['สายพานขาดอีกแล้ว',7],['รบกวนย้ายเครื่องจักรพรุ่งนี้',5],['สั่งงาน ทดสอบระบบ Teamflow',5],['น้ำหยดจากฝ้าเพดาน',7],['ไฟไม่ติดที่ห้องน้ำ',7]])assert.equal(detectOrder(s).fields?.kind,k,s)
for(const s of ['ปั๊มไม่ได้เสีย','ซ่อมเรียบร้อยแล้ว','ไม่ต้องไปเช็กแล้ว','ขอบคุณครับ','ส่งรูปหลังซ่อมให้ที','ช่วยตรวจสอบสลิปหน่อย','วันนี้เครื่องไม่มีปัญหา','เดี๋ยวไปดูให้ครับ','เมื่อวานเปลี่ยนมอเตอร์แล้ว','สวัสดีครับ'])assert.equal(detectOrder(s).accepted,false,s)
const test=detectOrder('พรุ่งนี้ช่วยตรวจปั๊ม P-20 ชั้น 3 ด่วน',defaultRules,'',Date.parse('2026-12-19T18:00Z'))
assert.deepEqual([test.fields.due,test.fields.site,test.fields.machine,test.fields.priority],['2026-12-21','ชั้น 3','P-20',2])
const match={name:'รอบเย็น',enabled:true,terms:['สาย A','รอบเย็น'],mode:'all',group:'A',kind:6,priority:2}
const opts=validateRules({...defaultRules,rules:[match,{...match,mode:'any',kind:0,terms:['ข้าม']}]})
assert.equal(detectOrder('สาย A รอบเย็น',opts,'A').fields.kind,6)
assert.equal(detectOrder('สาย A รอบเย็น',opts,'B').accepted,false)
assert.equal(detectOrder('ข้าม สาย A รอบเย็น',opts,'A').accepted,false)
assert.equal(detectOrder('สาย A',opts,'A').accepted,false)
assert.equal(detectOrder('รอบเย็นสาย A ครับ',{...opts,rules:[{...match,mode:'similar',terms:['รอบเย็นสาย A']}]},'A').fields.kind,6)
assert.throws(()=>validateRules({...opts,rules:[{...match,terms:[]}]}))
console.log('OK Thai intent examples, exclusions, rule scope, matching and relative dates')
