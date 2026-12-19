import {validateOrder,workNumber} from './work-order.mjs'
const kinds=['ตรวจเช็กเครื่องจักร / ระบบ','ซ่อมบำรุง','ทั่วไป']
const priorities=['ต่ำ','ปานกลาง','สูง']
export const results=['รอตรวจ','กำลังตรวจ','ปกติ','พบปัญหา','รอซ่อม','กำลังซ่อม','ซ่อมแล้ว','รออะไหล่','ผ่านการทดสอบ','ไม่ผ่านการทดสอบ']
const orders=['เลขที่ใบงาน *','ชื่องาน *','ผู้รับผิดชอบ *','กำหนดส่ง *','ประเภทงาน','ความสำคัญ','บริษัท','ชื่อลูกค้า','พื้นที่ / จุดปฏิบัติงาน','เครื่องจักร / รหัสระบบ','วันที่ใบงาน','ประเภทในรายงาน','ผู้ควบคุมงาน','Plan Man (คน)','ช่วงเวลาตามแผน','อาการ / สาเหตุ','รายละเอียด / อะไหล่','วันที่ปฏิบัติงาน','ผลทดสอบ / ข้อเสนอแนะ']
const steps=['เลขที่ใบงาน *','หัวข้อปฏิบัติงาน *','สถานะรายการ','ผลตรวจ / วิธีแก้ไข']
const book=async()=>new (await import('exceljs/dist/exceljs.min.js')).default.Workbook()
export async function template(people=[]){
 const wb=await book()
 function sheet(name,title,hint,headers,widths,count){
 const s=wb.addWorksheet(name)
 s.views=[{state:'frozen',xSplit:2,ySplit:5,showGridLines:false}]
 s.getColumn(1).width=2
 const row=(i,text,size,color,bg)=>{
 s.mergeCells(i,2,i,Math.min(6,headers.length+1))
 const c=s.getCell(i,2)
 c.value=text;c.font={name:'Sarabun',size,bold:i===2,color:{argb:color}}
 c.fill={type:'pattern',pattern:'solid',fgColor:{argb:bg}}
 c.alignment={vertical:'middle',wrapText:true};s.getRow(i).height=i===4?42:26
 }
 row(2,title,14,'FFFFFFFF','FF102D52')
 row(3,name,11,'FF16487D','FFE4EFF9')
 row(4,hint,11,'FF294B70','FFF3F7FC')
 headers.forEach((h,j)=>{
 const col=s.getColumn(j+2)
 col.width=widths[j]
 const c=s.getCell(5,j+2)
 c.value=h;c.font={name:'Sarabun',size:11,bold:true,color:{argb:'FFFFFFFF'}}
 c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF22517D'}}
 c.alignment={vertical:'middle',wrapText:true}
 for(let r=6;r<6+count;r++){
 const cell=s.getCell(r,j+2)
 cell.numFmt='@'
 cell.alignment={vertical:'middle',wrapText:true}
 cell.font={name:'Sarabun',size:11,color:{argb:'FF145BA5'}}
 if(r%2===0)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F6FC'}}
 }
 })
 s.getRow(5).height=32
 return s
 }
 const a=sheet('ใบงาน','Teamflow  /  สร้าง Work Order','เริ่มแถว 6 · ต้องกรอกช่อง * · วันที่ใช้ YYYY-MM-DD (ค.ศ.) · ผู้รับผิดชอบหลายคนคั่นด้วย ; เช่น สมชาย;สมศรี',orders,[20,36,36,20,32,18,32,30,30,30,20,24,28,18,26,36,44,21,44],100)
 const b=sheet('รายการงาน','Teamflow  /  หัวข้อและผลตรวจ','หนึ่งแถวต่อหัวข้อ ใช้เลขที่เดียวกับชีตใบงานซ้ำได้หลายแถว แนบรูปแยกตามหัวข้อใน Teamflow',steps,[20,48,26,54],500)
 for(const [s,range,values] of [[a,'F6:F105',kinds],[a,'G6:G105',priorities],[b,'D6:D505',results]]){
 s.dataValidations.add(range,{type:'list',allowBlank:true,formulae:['"'+values.join(',')+'"'],showErrorMessage:true,error:'เลือกค่าจากรายการ'})
 }
 const team=sheet('รายชื่อ','Teamflow  /  ผู้รับผิดชอบ','คัดลอกชื่อหรือรหัสไปใส่ในช่องผู้รับผิดชอบ หากชื่อซ้ำให้ใช้รหัส เช่น #12;#15', ['รหัสสมาชิก','ชื่อสมาชิก','ตำแหน่ง'],[22,47,48],people.length)
 people.forEach((p,i)=>{team.getCell(i+6,2).value='#'+p.id;team.getCell(i+6,3).value=p.name;team.getCell(i+6,4).value=p.role||''})
 return wb.xlsx.writeBuffer()
}
function checkArchive(bytes){
 if(bytes.byteLength>5000000||bytes.byteLength<22)throw Error('เลือกไฟล์ .xlsx ไม่เกิน 5 MB')
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const u32=i=>view.getUint32(i,true),u16=i=>view.getUint16(i,true)
 const end=bytes.length-22
 if(u32(0)!==0x04034b50||u32(end)!==0x06054b50||u16(end+10)>250)throw Error('กรุณาใช้ไฟล์ .xlsx จากแม่แบบ')
 let pos=u32(end+16),size=0
 for(let i=0;i<u16(end+10);i++){
 if(pos+46>end||u32(pos)!==0x02014b50||u16(pos+8)&1)throw Error('ไม่รองรับไฟล์ที่เข้ารหัสหรือเสียหาย')
 size+=u32(pos+24)
 const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+u16(pos+28)))
 if(size>24000000||/vbaProject|externalLinks|embeddings|\.\.\//i.test(name))throw Error('ไฟล์ใหญ่เกินไปหรือมีเนื้อหาที่ไม่รองรับ')
 pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32)
 }
}
export async function parseOrders(buffer,people,tasks){
 const bytes=new Uint8Array(buffer)
 checkArchive(bytes)
 const wb=await book()
 try{await wb.xlsx.load(bytes)}catch{throw Error('อ่าน Excel ไม่ได้ กรุณาดาวน์โหลดแม่แบบใหม่')}
 const map=new Map(),existing=new Set(tasks.map(t=>(t.workOrder?.number?.trim()||workNumber(t)).toLowerCase()))
 function rows(name,headers,limit,visit){
 const s=wb.getWorksheet(name)
 if(!s||headers.some((h,i)=>s.getCell(5,i+2).value!==h))throw Error('ตรวจสอบชื่อชีตและหัวคอลัมน์ '+name+' แถว 5')
 s.eachRow((r,n)=>{
 if(n<6)return
 const fail=msg=>{throw Error(name+' แถว '+n+' · '+msg)}
 if(n>limit+5)fail('เกินจำนวน '+limit+' แถว')
 r.eachCell((cell,i)=>{if((i===1||i>headers.length+1)&&cell.value!=null&&cell.value!=='')fail('พบข้อมูลนอกตาราง')})
 const fields=headers.map((h,i)=>{
 const v=r.getCell(i+2).value
 if(v==null)return ''
 if(v instanceof Date)return v.toISOString().slice(0,10)
 if(typeof v==='object'&&Array.isArray(v.richText))return v.richText.map(x=>x.text).join('').trim()
 if(!['string','number'].includes(typeof v))fail(h+' กรุณาใส่ค่าโดยตรง ไม่ใช้สูตรหรือลิงก์')
 return String(v).trim()
 })
 if(!fields.some(Boolean))return
 headers.forEach((h,i)=>{if(h.endsWith('*')&&!fields[i])fail('ขาด '+h)})
 visit(fields,fail)
 })
 }
 function date(v,fail){
 if(!v)return ''
 const m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
 if(m)v=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')
 if(!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||+v.slice(0,4)>2400)fail('วันที่ไม่ถูกต้อง ใช้ YYYY-MM-DD ค.ศ.')
 return v
 }
 rows('ใบงาน',orders,100,([number,name,who,due,category,priority,company,customer,site,machine,when,type,supervisor,plan,period,cause,desc,worked,note],fail)=>{
 const key=number.toLowerCase()
 if(existing.has(key)||map.has(key))fail('เลขที่ใบงานซ้ำ '+number)
 const owners=who.split(/[;,\n]/).map(v=>{
 const label=v.trim()
 const matches=people.filter(p=>label.startsWith('#')?'#'+p.id===label:p.name.trim()===label)
 if(matches.length!==1)fail('ตรวจสอบชื่อหรือใช้รหัสสมาชิก '+label)
 return matches[0].id
 })
 if(new Set(owners).size!==owners.length)fail('ผู้รับผิดชอบซ้ำ')
 const kind=[6,7,5][kinds.indexOf(category||kinds[0])],rank=priorities.indexOf(priority||priorities[1])
 if(!kind||rank<0)fail('ตรวจสอบประเภทงานและความสำคัญ')
 if(name.length>100||site.length>160||machine.length>160||desc.length>4000||note.length>4000)fail('ข้อความยาวเกินกำหนด')
 const workOrder={number,company,customer,date:date(when,fail),type,supervisor,plan,period,cause}
 try{validateOrder(workOrder)}catch(e){fail(e.message)}
 map.set(key,{name,owners,owner:owners[0],state:0,kind,priority:rank,site,machine,due:date(due,fail),worked:date(worked,fail),desc,note,workOrder,steps:[],logs:[],costs:[],lineGroup:''})
 })
 if(!map.size)throw Error('ยังไม่มีข้อมูลในชีตใบงาน เริ่มกรอกที่แถว 6')
 rows('รายการงาน',steps,500,([number,name,status,note],fail)=>{
 const t=map.get(number.toLowerCase())
 if(!t)fail('ไม่พบเลขที่ใบงาน '+number)
 if(name.length>200||note.length>1000||status&&!results.includes(status))fail('ตรวจสอบหัวข้อ สถานะ หรือผลตรวจ')
 t.steps.push({id:crypto.randomUUID(),name,result:status||(t.kind===7?'รอซ่อม':'รอตรวจ'),note,photos:[]})
 })
 for(const t of map.values())if(!t.steps.length)throw Error('กรุณาเพิ่มหัวข้อในชีตรายการงานสำหรับ '+t.workOrder.number)
 return [...map.values()]
}
