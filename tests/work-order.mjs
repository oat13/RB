import fs from 'node:fs'
import assert from 'node:assert/strict'
import {defaults,totals,validateOrder} from '../app/work-order.mjs'
import {workOrderPDF} from '../app/work-order-pdf.mjs'
const people=[{id:1,name:'ช่างหนึ่ง',role:'Tech'},{id:2,name:'ผู้ช่วยสอง',role:'Ta'},{id:3,name:'ผู้ช่วยสาม',role:'Ta'}]
const task={id:10,name:'ตรวจเครื่องจักร',kind:6,state:2,worked:'2026-12-02',owners:[1,2,3],logs:[13,17].flatMap(h=>people.map(({id})=>({person:id,start:'2026-12-02T'+h+':00',end:'2026-12-02T'+(h===13?17:19)+':00'})))}
const workOrder={company:'บริษัททดสอบ',number:'WO-99',date:'2026-12-01',plan:'4',supervisor:'หัวหน้า',type:'Preventive',period:'08:00 – 12:00',cause:'รั่ว'}
validateOrder(workOrder)
assert.throws(()=>validateOrder({...workOrder,date:'2026-02-31'}))
assert.throws(()=>validateOrder({...workOrder,plan:'-1'}))
const saved=defaults({...task,workOrder},people)
for(const [key,value] of Object.entries(workOrder))assert.equal(String(saved[key]),value)
assert.equal(defaults({id:1,owner:0},[{id:0,name:'A'}]).plan,1)
const options=defaults(task,people)
assert.deepEqual(options.groups.map(g=>g.worker.id),[1,2,3,1,2,3])
for(const g of options.groups.slice(3))g.shift='OT'
const waiting=defaults({...task,logs:task.logs.slice(0,1)},people)
assert.deepEqual(waiting.groups.map(g=>g.mins),[240,0,0])
assert.equal(totals(waiting).total,240)
assert.equal(options.number,'00010')
const result=totals(options)
assert.deepEqual([result.total,result.regular,result.ot,result.elapsed,result.duration,result.byRole.Tech,result.byRole.Ta],[1080,720,360,360,240,360,720])
const fonts=['Regular','Bold'].map(w=>fs.readFileSync('public/payfonts/Sarabun-'+w+'.ttf'))
const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
for(const count of [0,4,9]){
 let read=0
 const file=await workOrderPDF({...task,steps:[{photos:Array.from({length:count},()=>({phase:'ตรวจสอบ'}))}]},options,fonts,async()=>{read++;return new Uint8Array(image).buffer},'https://example.org')
 const raw=Buffer.from(await file.arrayBuffer()).toString('latin1')
 assert.equal(raw.match(/\/Type \/Page\b/g).length,count>8?3:2)
 assert.equal(read,count)
}
const ongoing=defaults({...task,logs:[...task.logs,{person:1,start:'2026-12-02T20:00'}]},people)
assert.equal(ongoing.groups.length,7)
assert.equal(totals(ongoing).total,result.total)
const many=await workOrderPDF(task,{...ongoing,groups:Array(5).fill(ongoing.groups).flat()},fonts,async()=>{},'https://example.org')
assert.ok(Buffer.from(await many.arrayBuffer()).toString('latin1').match(/\/Type \/Page\b/g).length>=3)
console.log('OK Work Order totals, ongoing shifts, row pagination and photo pages')

const topics=[0,3,10,1].map((count,i)=>({name:'หัวข้อที่ '+i,photos:Array.from({length:count},(_,j)=>({key:i+'-'+j,caption:'ภาพ '+j}))}))
const seen=[]
const grouped=await workOrderPDF({...task,steps:topics},options,fonts,async p=>{seen.push(p.key);return new Uint8Array(image).buffer},'https://example.org')
assert.deepEqual(seen,topics.flatMap(t=>t.photos.map(p=>p.key)))
assert.equal(Buffer.from(await grouped.arrayBuffer()).toString('latin1').match(/\/Type \/Page\b/g).length,3)
const mixed=[]
const file=await workOrderPDF({...task,steps:topics},{...options,extras:[{key:'A'},{key:'B'},{key:'C'}]},fonts,async p=>{mixed.push(p.key);return new Uint8Array(image).buffer},'https://example.org')
assert.deepEqual(mixed,[...seen,'A','B','C'])
assert.equal(Buffer.from(await file.arrayBuffer()).toString('latin1').match(/\/Type \/Page\b/g).length,4)
console.log('OK combined photos, 14 and 17 photos across multiple pages')
