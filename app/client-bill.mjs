export function lineCents(row){
 return Math.round(Number(row.price)*100)*Number(row.qty)
}
export const billTotal=rows=>rows.reduce((sum,row)=>sum+lineCents(row),0)
export function validateBill(rows){
 if(!Array.isArray(rows)||rows.length>100)throw Error('ใส่รายการค่าจ้างได้สูงสุด 100 รายการ')
 for(const row of rows){
 if(!row||typeof row.name!=='string'||!row.name.trim()||row.name.length>300||typeof row.unit!=='string'||!row.unit.trim()||row.unit.length>32||!Number.isInteger(row.qty)||row.qty<1||row.qty>99999||typeof row.price!=='string'||!/^\d{1,8}(\.\d{1,2})?$/.test(row.price)||!Number.isSafeInteger(lineCents(row)))throw Error('ตรวจสอบรายละเอียด จำนวนเต็ม หน่วย และราคาต่อหน่วยของแต่ละรายการ')
 }
 if(!Number.isSafeInteger(billTotal(rows)))throw Error('ยอดเรียกเก็บสูงเกินกำหนด')
 return rows.map(({name,unit,qty,price})=>({name:name.trim(),unit:unit.trim(),qty,price}))
}
export function billCSV(rows){
 return [['รายละเอียดค่าจ้าง','จำนวน','หน่วย','ราคาต่อหน่วย (บาท)','จำนวนเงิน (บาท)'],...rows.map(row=>[row.name,row.qty,row.unit,row.price,(lineCents(row)/100).toFixed(2)]),['ยอดเรียกเก็บลูกค้า','','','',(billTotal(rows)/100).toFixed(2)]]
}
