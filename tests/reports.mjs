import {exportReport} from '../app/pay-export.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const sum={mins:60,amount:10000,pending:0,due:10000,settled:0,missing:0,status:'ค้างจ่าย'}
const rows=[{code:'TF-001',name:'ทดสอบ',location:'ไซต์งาน',detail:'ตรวจเครื่อง',start:'2026-01-01T10:00',end:'2026-01-01T11:00',pause:0,mins:60,amount:10000,rate:{unit:'hour',cents:10000}}]
const r={sum,count:1,who:'ทีม',period:'มกราคม',from:'2026-01-01',to:'2026-01-31',groups:[{p:{name:'ทีม'},sum,count:1,rows}]}
globalThis.fetch=async path=>new Response(fs.readFileSync('public'+path))
let blob
URL.createObjectURL=b=>{blob=b;return 'blob:test'}
globalThis.document={createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}}
const timer=setTimeout
globalThis.setTimeout=(fn,n,...args)=>n===30000?null:timer(fn,n,...args)
for(const personal of [true,false])for(const type of ['PDF','Excel']){
 await exportReport(type,{...r,personal})
 const b=Buffer.from(await blob.arrayBuffer())
 assert.equal(b.subarray(0,2).toString(),type==='PDF'?'%P':'PK')
 if(type==='Excel'){
 const Excel=(await import('exceljs/dist/exceljs.min.js')).default
 const book=await new Excel.Workbook().xlsx.load(b)
 assert.equal(book.worksheets.length,2)
 assert.equal(book.worksheets[0].getCell('G6').result,100)
 }
 console.log(type,personal?'member':'team',b.length)
}
