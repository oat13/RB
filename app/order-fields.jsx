import {times} from './booking.mjs'
import {assignees} from './assignees.mjs'
import {companyName,orderType,workNumber} from './work-order.mjs'

export function OrderFields({item,next,change}){
 const order=item.workOrder||{}
 const period=order.period||''
 const parsed=times(period)
 const pair=parsed.length?parsed:period.split(' – ')
 function clock(index,label){
  const values=[pair[0]||'',pair[1]||'']
  return <label>{label}<input type="time" value={values[index]} required={!!values[1-index]} onChange={e=>{
   values[index]=e.target.value
   change({...item,workOrder:{...order,period:values.some(Boolean)?values.join(' – '):''}})
  }}/></label>
 }
 function field(key,label,placeholder,type='text'){
 const props={value:order[key]??'',placeholder,maxLength:key==='cause'?4000:100,onChange:e=>change({...item,workOrder:{...order,[key]:e.target.value}})}
 return <label>{label}{type==='area'?<textarea {...props} rows={2}/>:<input {...props} type={type} min={type==='number'?0:undefined} max={type==='number'?9999:undefined}/>}</label>
 }
 return <div className="order-settings">
 <h4>จองเวลาทำงาน</h4>
 {field('bookingDate','วันที่จองงาน','','date')}
 {period&&!parsed.length&&!/^([0-9]{2}:[0-9]{2})? – ([0-9]{2}:[0-9]{2})?$/.test(period)?field('period','ช่วงเวลาตามแผน','08:00 – 17:00'):<div className="wo-fields">{clock(0,'เวลาเริ่ม')}{clock(1,'เวลาสิ้นสุด')}</div>}
 <small>เวลาไทย · เว้นเวลาว่างเพื่อจองทั้งวัน หากเวลาสิ้นสุดไม่เกินเวลาเริ่ม จะนับถึงวันถัดไป</small>
 <h4>ข้อมูล Work Order</h4>
 <small>ใช้ข้อมูลนี้ในรายงานอัตโนมัติ ช่องที่เว้นว่างจะใช้ค่าเริ่มต้นตามใบงาน</small>
 <div className="wo-fields">
 {field('company','บริษัท',companyName)}
 {field('number','เลขที่ใบงาน',workNumber({id:item.id??next}))}
 {field('date','วันที่ใบงาน','', 'date')}
 {field('type','ประเภทงานในรายงาน',orderType(item))}
 {field('supervisor','ผู้ควบคุมงาน','ชื่อผู้ควบคุมงาน')}
 {field('plan','Plan Man (คน)',String(assignees(item).filter(id=>id!=null).length),'number')}
 </div>
 {field('customer','ชื่อลูกค้า','ใช้ใน Work Order และข้อความ LINE')}
 {field('cause','อาการ / สาเหตุที่พบ','ระบุอาการหรือปัญหาที่ต้องตรวจสอบ','area')}
 <small>หากไม่ระบุวันที่ใบงาน จะใช้วันที่ปฏิบัติงาน ส่วนชั่วโมงและ Man-hour คำนวณจากการลงเวลาจริง</small>
 </div>
}
