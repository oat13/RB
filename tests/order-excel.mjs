import assert from 'node:assert/strict'
import Excel from 'exceljs'
import {template,parseOrders} from '../app/order-excel.mjs'
import {defaults} from '../app/work-order.mjs'
const people=[{id:1,name:'ช่างหนึ่ง'},{id:2,name:'ช่างสอง'}]
const wb=new Excel.Workbook()
await wb.xlsx.load(await template(people))
const a=wb.getWorksheet('ใบงาน'),b=wb.getWorksheet('รายการงาน')
assert.equal(wb.getWorksheet('รายชื่อ').getCell('B6').value,'#1')
a.getRow(6).values=[null,'0012','ตรวจเกียร์','#1;ช่างสอง','2026-12-25','ซ่อมบำรุง','สูง','บริษัท ก','ลูกค้า ข','อาคาร 1','GB-1','2026-12-20','PM','หัวหน้า ก','2','08:00–16:00','เสียงดัง','เปลี่ยนน้ำมัน','2026-12-21','เรียบร้อย']
b.getRow(6).values=[null,'0012','วัดระดับ','ปกติ','10']
b.getRow(7).values=[null,'0012','เปลี่ยนน้ำมัน']
const read=async(tasks=[])=>parseOrders(await wb.xlsx.writeBuffer(),people,tasks)
const [task]=await read()
assert.deepEqual(task.owners,[1,2])
assert.equal(task.steps.length,2)
assert.equal(task.kind,7)
assert.equal(task.lineGroup,'')
assert.equal(task.workOrder.customer,'ลูกค้า ข')
const o=defaults(task,people)
assert.equal(o.number,'0012')
assert.equal(o.date,'2026-12-20')
assert.equal(o.supervisor,'หัวหน้า ก')
assert.match(o.action,/เปลี่ยนน้ำมัน/)
assert.match(o.result,/เรียบร้อย/)
await assert.rejects(read([task]),/ซ้ำ/)
a.getRow(7).values=[null,'0013','งานสอง','#2',new Date('2026-12-29T00:00:00Z')]
await assert.rejects(read(),/0013/)
b.getRow(8).values=[null,'0013','ตรวจปั๊ม']
assert.equal((await read())[1].due,'2026-12-29')
a.getCell('D7').value='Unknown'
await assert.rejects(read(),/แถว 7/)
a.getCell('D7').value='#2'
a.getCell('E7').value='2026-02-31'
await assert.rejects(read(),/วันที่/)
a.getCell('E7').value={formula:'1+1',result:2}
await assert.rejects(read(),/สูตร/)
console.log('OK XLSX template, report fields, worker mapping, batch import, duplicates and invalid rows')
const {reportChanges,restoreReport,checkReport}=await import('../app/work-order.mjs')
task.logs=[{id:'shift',person:1,start:'2026-01-01T10:00',end:'2026-01-01T11:00'}]
const draft=defaults(task,people)
draft.roles[1]='Tech'
draft.groups[0].shift='OT'
draft.supervisor='เปลี่ยนชื่อ'
draft.extras=[{blob:{},caption:'หลังตรวจ'}]
const updates=await reportChanges(task,people,draft,async()=>crypto.randomUUID())
const reopened=restoreReport(task,people,checkReport(task,people,updates))
assert.equal(reopened.groups[0].shift,'OT')
assert.equal(reopened.supervisor,'เปลี่ยนชื่อ')
assert.equal(reopened.extras[0].caption,'หลังตรวจ')
assert.equal(reopened.roles[1],'Tech')
assert.equal(updates.photos[0].step,null)
const older={...updates,photos:task.steps.map(step=>({step:step.id,items:[{key:crypto.randomUUID(),caption:step.name}]}))}
const merged=restoreReport(task,people,older)
assert.deepEqual(merged.extras.map(p=>p.caption),task.steps.map(s=>s.name))
const noSteps={...task,steps:[]}
const resaved=checkReport(noSteps,people,await reportChanges(noSteps,people,merged,()=>assert.fail('unexpected upload')))
assert.deepEqual(restoreReport(noSteps,people,resaved).extras,merged.extras)
console.log('OK report settings, roles, overtime, shared and legacy photos restored')
