import PDFDocument from 'pdfkit/js/pdfkit.standalone.js'
import qrcode from 'qrcode-generator'
import {hours,totals} from './work-order.mjs'

const blue='#105988',line='#8795a6',pale='#e8edf4',ink='#111820'
const states=['Pending','In Progress','Complete','Pending Approval']
const thaiDate=d=>new Date(d+'T12:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'})
const short=d=>d.slice(8,10)+'/'+d.slice(5,7)
export async function workOrderPDF(t,o,fonts,readPhoto,origin){
 const doc=new PDFDocument({size:'A4',margin:0,autoFirstPage:false,bufferPages:true,font:null,info:{Title:'Work Order '+o.number}})
 const chunks=[]
 const finished=new Promise((resolve,reject)=>{
 doc.on('data',c=>chunks.push(c));doc.on('error',reject)
 doc.on('end',()=>resolve(new Blob(chunks,{type:'application/pdf'})))
 })
 doc.registerFont('R',fonts[0]);doc.registerFont('B',fonts[1])
 const font=(size,bold=false)=>doc.font(bold?'B':'R').fontSize(size)
 const text=(s,x,y,width,size=10,bold=false,align='left',color=ink)=>{
 const v=String(s??'')
 font(size,bold)
 const w=doc.widthOfString(v)
 if(w>width)font(size*width/w,bold)
 const offset=width-doc.widthOfString(v)
 doc.fillColor(color).text(v,x+(align==='right'?offset:align==='center'?offset/2:0),y,{lineBreak:false})
 }
 const box=(x,y,w,h,fill=false)=>{
 doc.lineWidth(.75).rect(x,y,w,h)
 if(fill)doc.fillAndStroke(pale,line)
 else doc.stroke(line)
 }
 const wrap=(s,width,size=10)=>{
 font(size)
 const result=[]
 for(const paragraph of String(s||'').split('\n')){
 let row=''
 for(const {segment} of new Intl.Segmenter('th',{granularity:'word'}).segment(paragraph)){
 if(doc.widthOfString(row+segment)<=width){row+=segment;continue}
 if(row.trim())result.push(row.trimEnd())
 row=segment.trimStart()
 if(doc.widthOfString(row)>width){
 const parts=new Intl.Segmenter('th',{granularity:'grapheme'})
 let piece=''
 for(const part of parts.segment(row)){
 if(doc.widthOfString(piece+part.segment)>width){result.push(piece);piece=''}
 piece+=part.segment
 }
 row=piece
 }
 }
 result.push(row)
 }
 return result
 }
 const heading=(title,first=false)=>{
 doc.addPage()
 text(o.company,30,first?44:27,370,11.5,true,'left',blue)
 text(title,30,first?59:41,350,18,true)
 const end=first?500:565
 text('เลขที่: '+o.number,end-162,first?49:32,162,10,true,'right')
 text(first?'วันที่: '+thaiDate(o.date):t.name,end-200,first?67:49,200,10,first,'right')
 const y=first?90:73
 doc.moveTo(30,y).lineTo(565,y).lineWidth(2).stroke(blue)
 if(first){
 const qr=qrcode(0,'M')
 qr.addData(origin+'/#work-order='+encodeURIComponent(t.id),'Byte');qr.make()
 const n=qr.getModuleCount(),unit=53/n
 doc.fillColor('#000000')
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))doc.rect(511+c*unit,28+r*unit,unit+.02,unit+.02)
 doc.fill()
 }
 }
 const sum=totals(o)
 heading('ใบสั่งงาน / Work Order',true)
 let y=100
 const info=(cells)=>{
 let x=30
 for(const [w,v,label,strong] of cells){
 box(x,y,w,20.7,label)
 text(v||'—',x+5,y+3,w-10,10,label||strong)
 x+=w
 }
 y+=20.7
 }
 info([[91,'ชื่องาน',true],[444,t.name,false,true]])
 info([[91,'เครื่องจักร',true],[240,t.machine],[75,'ประเภทงาน',true],[129,o.type]])
 info([[91,'พื้นที่ / ลูกค้า',true],[240,[...new Set([t.workOrder?.customer?.trim(),t.site].filter(Boolean))].join(' / ')],[75,'สถานะ',true],[129,states[t.state],false,true]])
 info([[91,'ผู้ควบคุมงาน',true],[240,o.supervisor],[75,'Man-hour รวม',true],[129,hours(sum.total),false,true]])
 info([[91,'Plan Man',true],[240,o.plan+' คน'],[75,'Duration',true],[129,hours(sum.duration)+' ชม.']])
 info([[91,'Period',true],[444,o.period]])
 const continuation=()=>{heading('ใบสั่งงาน / Work Order (ต่อ)');y=84}
 const widths=[80,155,43,43,43,48,69,54]
 function shiftRow(values,height,header=false,sizes=widths){
 let x=30
 values.forEach((value,i)=>{
 const w=sizes[i],lines=Array.isArray(value)?value:[value]
 box(x,y,w,height,header)
 lines.forEach((v,k)=>text(v,x+5,y+(height-lines.length*13)/2-1+k*13,w-10,9.7,header,(sizes===widths?i===1:i===0)?'left':'center'))
 x+=w
 })
 y+=height
 }
 function shiftHeader(){
 text('บันทึกเวลาและกำลังคน',30,y+6,535,10,true,'left',blue);y+=23
 shiftRow(['เวลา','ช่างผู้ปฏิบัติงาน','Tech','Ta','Weld','ชม.','Man-hour','ช่วง'],20.7,true)
 }
 shiftHeader()
 const dateLabel=d=>short(d)+'/'+d.slice(2,4)
 const showDates=o.groups.some(g=>[g.start,g.end].some(d=>d&&d.slice(0,10)!==o.date))
 o.groups.forEach((g,i)=>{
 const role=o.roles[g.worker.id]
 const names=wrap(g.worker.name+(role==='อื่น ๆ'?' (อื่น ๆ)':''),144,9.7)
 const times=[]
 if(showDates&&g.start)times.push(dateLabel(g.start))
 times.push(g.start?g.start.slice(11)+'–'+(g.end.slice(11)||'…'):'ยังไม่ลงเวลา')
 if(g.end&&g.start.slice(0,10)!==g.end.slice(0,10))times.push(dateLabel(g.end))
 if(g.pause)times.push('พัก '+g.pause+' นาที')
 const height=Math.max(names.length,times.length)*13+7.7
 if(y+height+(i===o.groups.length-1?42:0)>800){continuation();shiftHeader()}
 const counts=['Tech','Ta','Weld'].map(v=>v===role?'1':'')
 shiftRow([times,names,...counts,hours(g.mins),hours(g.mins),g.end?g.shift:'—'],height)
 })
 if(!o.groups.length)shiftRow(['—','ยังไม่ได้มอบหมาย','','','','0','0','—'],20.7)
 shiftRow(['รวม (ปกติ '+hours(sum.regular)+' + OT '+hours(sum.ot)+' Man-hour)',hours(sum.elapsed),hours(sum.total),''],20.7,true,[364,48,69,54])
 shiftRow(['Man-hour แยกประเภท: '+Object.entries(sum.byRole).filter(([role,n])=>n||role!=='อื่น ๆ').map(([role,n])=>role+' '+hours(n)).join(' · ')],20.7,true,[535])
 const sections=[['อาการ / สาเหตุที่พบ',o.cause],['รายละเอียดการแก้ไข / อะไหล่ที่ใช้',o.action],['ผลการทดสอบ / ข้อเสนอแนะ',o.result]]
 const base=Math.max(60,Math.min(90,(702-y)/3-24))
 for(const [label,value] of sections){
 const lines=wrap(value,520)
 let next=false
 do{
 if(y+24+base>811)continuation()
 text(label+(next?' (ต่อ)':''),30,y+7,535,10,true,'left',blue);y+=24
 const fit=Math.max(1,Math.floor((810-y-10)/14)),part=lines.splice(0,fit)
 const h=Math.max(base,part.length*14+10)
 box(30,y,535,h)
 part.forEach((l,i)=>text(l,36,y+4+i*14,522,10))
 y+=h;next=true
 }while(lines.length)
 }
 if(y>705)continuation()
 const top=Math.max(y+8,704)
 ;['ผู้รับเหมา','ลูกค้า SUPERVISOR','ลูกค้า MANAGER'].forEach((label,i)=>{
 const x=30+i*181.5
 box(x,top,172,102)
 ;['ลงชื่อ ............................................','( ......................................... )',label,'วันที่ ........./........./.........'].forEach((v,j)=>text(v,x+4,top+26+17*j,164,10,j===2,'center'))
 })
 const photos=[...(t.steps||[]).flatMap(s=>s.photos||[]),...(o.extras||[])]
 for(let offset=0;offset<Math.max(1,photos.length);offset+=8){
 heading('ภาพประกอบงาน')
 for(let i=0;i<8;i++){
 const x=30+i%2*271.5,py=82+Math.floor(i/2)*183.5,p=photos[offset+i]
 doc.save().dash(3,{space:2}).lineWidth(.65).rect(x,py,263.5,175).stroke('#96a7bc').restore()
 if(!p){text('ติดรูปที่นี่',x,py+81,263,10,false,'center','#7a899d');continue}
 const image=await readPhoto(p)
 const caption=[p.phase,p.caption].filter(Boolean).join(' · ')
 doc.image(image,x+2,py+2,{fit:[259.5,caption?155:171],align:'center',valign:'center'})
 if(caption)text(caption,x+4,py+158,255.5,9,false,'center')
 }
 }
 const count=doc.bufferedPageRange().count
 for(let i=0;i<count;i++){
 doc.switchToPage(i);text('หน้า '+(i+1)+'/'+count,460,812,105,8.5,false,'right','#53667b')
 }
 doc.end()
 return finished
}
