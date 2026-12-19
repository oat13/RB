import {receiptText} from './receipt-status.mjs'
import {price,cash,duration} from './labor.mjs'
const date=s=>s?s.slice(0,10).split('-').reverse().join('/')+' '+s.slice(11):'—'
const note='ใช้วันที่เริ่มงานตามเวลาไทย รวมวันแรกและวันสุดท้าย คิดค่าแรงตามเวลาสุทธิหลังหักพัก ปัดเศษเป็นสตางค์ต่อช่วง'
const warning=r=>r.sum.missing?'ไม่รวมค่าแรง '+r.sum.missing+' ช่วงที่ยังไม่สิ้นสุดหรือยังไม่มีอัตรา':'ยอดรวมเฉพาะค่าแรง ไม่รวมค่าใช้จ่ายอื่น'
const title=r=>(r.demo?'[ข้อมูลตัวอย่าง] ':'')+(r.personal?'รายงานค่าแรงของฉัน':'รายงานสรุปค่าแรง')
const wrap=(s,n)=>Array.from(String(s||'').split('\n')).reduce((v,t)=>v+Math.max(1,Math.ceil(t.length/n)),0)
const amountFormat='#,##0.00;[Red](#,##0.00);0.00'
async function excel(r){
 const Excel=(await import('exceljs/dist/exceljs.min.js')).default
 const wb=new Excel.Workbook()
 wb.creator='Teamflow'
 const summary=wb.addWorksheet('สรุปค่าแรง'),detail=wb.addWorksheet('รายละเอียดงาน')
 function style(row,color,bg,bold=false){
 row.eachCell({includeEmpty:true},cell=>{
 cell.font={name:'Sarabun',size:11,color:{argb:'FF'+color},bold}
 if(bg)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+bg}}
 cell.alignment={vertical:'middle',wrapText:true,horizontal:typeof cell.value==='number'||cell.type===6?'right':'left'}
 })
 }
 function prepare(sheet,widths,headers){
 sheet.columns=widths.map(width=>({width}))
 sheet.views=[{state:'frozen',ySplit:5,xSplit:1,showGridLines:false}]
 sheet.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:5'}
 const lines=[title(r)+'  |  '+sheet.name,r.who+'   ·   '+r.period,note,warning(r)]
 lines.forEach((s,i)=>{
 sheet.mergeCells(i+1,1,i+1,widths.length)
 const row=sheet.getRow(i+1);row.getCell(1).value=s;row.height=i===0?32:i===1?29:24
 style(row,i===0?'FFFFFF':'213852',i===0?'163970':i===3&&r.sum.missing?'FFF1CD':'EFF5FB',i<2)
 if(i===0)row.getCell(1).font={name:'Sarabun',size:15,bold:true,color:{argb:'FFFFFFFF'}}
 })
 const head=sheet.addRow(headers);head.height=34;style(head,'FFFFFF','285B9B',true)
 }
 prepare(summary,[27,13,13,15,17,16,18,18,18,18,20],['สมาชิก','จำนวนงาน','ช่วงทำงาน','พัก (นาที)','สุทธิ (ชม. นาที)','รอคำนวณ (ช่วง)','ค่าแรงรวม (บาท)',r.personal?'ได้รับแล้ว (บาท)':'จ่ายแล้ว (บาท)','ค้างจ่าย (บาท)','รออนุมัติ (บาท)','สถานะการจ่าย'])
 if(r.personal)prepare(detail,[16,28,27,42,23,23,12,17,18,20,18,18,18,16,42,18],['ใบงาน','ชื่องาน','สถานที่ / เครื่อง','รายละเอียดและผลการทำงาน','เริ่มงาน','สิ้นสุด','พัก (นาที)','สุทธิ (ชม. นาที)','ค่าแรง (บาท)','สถานะ','วันที่จ่าย','ได้รับแล้ว (บาท)','ค้างจ่าย (บาท)','สลิป','การยืนยันรับเงิน (เวลาไทย)','รออนุมัติ (บาท)'])
 else prepare(detail,[23,14,33,28,46,22,22,12,16,16,15,16,18,22,18,18,18,18,42,18],['สมาชิก','ใบงาน','ชื่องาน','สถานที่ / เครื่อง','รายละเอียดและผลการทำงาน','เริ่มงาน','สิ้นสุด','พัก (นาที)','สุทธิ (ชม. นาที)','อัตรา (บาท)','หน่วย','ชั่วโมงต่อวัน','ค่าแรง (บาท)','สถานะ','วันที่จ่าย','จ่ายแล้ว (บาท)','ค้างจ่าย (บาท)','สลิป','การยืนยันรับเงิน (เวลาไทย)','รออนุมัติ (บาท)'])
 const formula=(formula,result)=>({formula,result})
 const num=(row,i,format)=>{row.getCell(i).numFmt=format}
 for(const g of r.groups){
 const start=detail.rowCount+1
 for(const l of g.rows){
 const i=detail.rowCount+1,day=l.rate?.unit==='day'
 if(r.personal){
 const row=detail.addRow([l.code,l.name,l.location,l.detail,new Date(l.start+':00Z'),l.end?new Date(l.end+':00Z'):null,l.pause,
 formula('IF(F'+i+'="",0,ROUND((F'+i+'-E'+i+')*1440-G'+i+',0)/1440)',l.mins/1440),
 l.amount===null?null:l.amount/100,l.reason||(l.payment?'ได้รับแล้ว':l.amount?(l.pending?'รออนุมัติ':'ค้างจ่าย'):'ไม่มียอดจ่าย'),l.payment?new Date(l.payment.date+'T00:00:00Z'):null,
 formula('IF(ISNUMBER(K'+i+'),I'+i+',0)',l.payment?l.amount/100:0),
 formula('IF(ISNUMBER(I'+i+'),I'+i+'-L'+i+'-P'+i+',0)',l.payment||l.pending?0:(l.amount||0)/100),l.payment?(l.payment.slip?'แนบแล้ว':'ไม่ได้แนบ'):'',receiptText(l.payment),formula('IF(AND('+(r.personal?'J':'N')+i+'="รออนุมัติ",NOT(ISNUMBER('+(r.personal?'K':'O')+i+'))),'+(r.personal?'I':'M')+i+',0)',l.pending?(l.amount||0)/100:0)])
 row.height=Math.min(400,Math.max(32,18*Math.max(wrap(l.name,22),wrap(l.location,21),wrap(l.detail,34))+8))
 style(row,'233A50',i%2?'F3F7FD':'FFFFFF')
 for(const x of [5,6])num(row,x,'dd/mm/yyyy hh:mm')
 num(row,8,'[h]:mm');num(row,11,'dd/mm/yyyy')
 for(const x of [9,12,13,16])num(row,x,amountFormat)
 continue
 }
 const row=detail.addRow([g.p.name,l.code,l.name,l.location,l.detail,new Date(l.start+':00Z'),l.end?new Date(l.end+':00Z'):null,l.pause,
 formula('IF(G'+i+'="",0,ROUND((G'+i+'-F'+i+')*1440-H'+i+',0)/1440)',l.mins/1440),
 l.rate?l.rate.cents/100:null,l.rate?(day?'วัน':'ชั่วโมง'):'',day?l.rate.dayMinutes/60:null,
 formula('IF(OR(G'+i+'="",J'+i+'=""),"",ROUND(I'+i+'*24*J'+i+'/IF(K'+i+'="วัน",L'+i+',1),2))',l.amount===null?'':l.amount/100),l.reason||(l.payment?'จ่ายแล้ว':l.amount?(l.pending?'รออนุมัติ':'ค้างจ่าย'):'ไม่มียอดจ่าย'),l.payment?new Date(l.payment.date+'T00:00:00Z'):null,
 formula('IF(ISNUMBER(O'+i+'),M'+i+',0)',l.payment?l.amount/100:0),formula('IF(ISNUMBER(M'+i+'),M'+i+'-P'+i+'-T'+i+',0)',l.payment||l.pending?0:(l.amount||0)/100),l.payment?(l.payment.slip?'แนบแล้ว':'ไม่ได้แนบ'):'',receiptText(l.payment),formula('IF(AND('+(r.personal?'J':'N')+i+'="รออนุมัติ",NOT(ISNUMBER('+(r.personal?'K':'O')+i+'))),'+(r.personal?'I':'M')+i+',0)',l.pending?(l.amount||0)/100:0)])
 row.height=Math.min(400,Math.max(32,17*Math.max(wrap(l.name,26),wrap(l.location,22),wrap(l.detail,38),wrap(g.p.name,18))+8))
 style(row,'233A50',i%2?'F3F7FD':'FFFFFF')
 for(const x of [6,7])num(row,x,'dd/mm/yyyy hh:mm')
 num(row,9,'[h]:mm');num(row,10,amountFormat);num(row,13,amountFormat);num(row,15,"dd/mm/yyyy");num(row,16,amountFormat);num(row,17,amountFormat);num(row,20,amountFormat)
 }
 const end=detail.rowCount
 const sum=(c,n)=>{const col=r.personal?({H:'G',I:'H',M:'I',P:'L',Q:'M',T:'P'})[c]:c;return start>end?0:formula("SUM('รายละเอียดงาน'!"+col+start+':'+col+end+')',n)}
 const row=summary.addRow([g.p.name,g.count,g.rows.length,sum('H',g.rows.reduce((n,l)=>n+l.pause,0)),sum('I',g.sum.mins/1440),g.sum.missing,sum('M',g.sum.amount/100),sum('P',g.sum.settled/100),sum('Q',g.sum.due/100),sum('T',g.sum.pending/100),g.sum.status])
 style(row,'1E354C',row.number%2?'F4F8FD':'FFFFFF');row.height=Math.max(30,wrap(g.p.name,25)*17+8);num(row,5,'[h]:mm');num(row,7,amountFormat);num(row,8,amountFormat);num(row,9,amountFormat);num(row,10,amountFormat)
 }
 const last=summary.rowCount
 const all=r.groups.flatMap(g=>g.rows)
 const totals=[r.groups.reduce((n,g)=>n+g.count,0),r.count,all.reduce((n,l)=>n+l.pause,0),r.sum.mins/1440,r.sum.missing,r.sum.amount/100,r.sum.settled/100,r.sum.due/100,r.sum.pending/100]
 const grand=summary.addRow([r.personal?'รวมในช่วงนี้':'รวมทุกคน',...totals.map((v,i)=>formula('SUM('+'BCDEFGHIJ'[i]+'6:'+'BCDEFGHIJ'[i]+last+')',v))])
 style(grand,'143E79','DDEBFF',true);grand.height=33;num(grand,5,'[h]:mm');num(grand,7,amountFormat);num(grand,8,amountFormat);num(grand,9,amountFormat);num(grand,10,amountFormat)
 detail.autoFilter=(r.personal?'A5:P':'A5:T')+detail.rowCount
 return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
async function pdf(r){
 const pdfMake=(await import('pdfmake/build/pdfmake.min.js')).default
 const vfs={}
 await Promise.all(['Regular','Bold'].map(async weight=>{
 const key='Sarabun-'+weight+'.ttf',response=await fetch('/payfonts/'+key)
 if(!response.ok)throw Error('font')
 const buf=new Uint8Array(await response.arrayBuffer())
 let str=''
 for(let i=0;i<buf.length;i+=8192)str+=String.fromCharCode(...buf.subarray(i,i+8192))
 vfs[key]=btoa(str)
 }))
 const fonts={Sarabun:{normal:'Sarabun-Regular.ttf',bold:'Sarabun-Bold.ttf'}}
 const blue='#173B69',grey='#4E6580'
 const cell=(text,more={})=>({text:String(text),...more})
 const head=arr=>arr.map(text=>cell(text,{bold:true,color:'white',fillColor:blue}))
 const amount=text=>cell(text,{alignment:'right',bold:true})
 const layout={hLineWidth:()=>.5,vLineWidth:()=>0,hLineColor:()=>'#DBE5EF',paddingTop:()=>5,paddingBottom:()=>5,paddingLeft:()=>6,paddingRight:()=>6}
 const summary=[head(['สมาชิก','งาน','เวลาสุทธิ','รอคำนวณ','ค่าแรง (บาท)',r.personal?'ได้รับแล้ว':'จ่ายแล้ว','ค้างจ่าย','รออนุมัติ','สถานะ'])]
 for(const g of r.groups)summary.push([g.p.name,String(g.count),duration(g.sum.mins),String(g.sum.missing),amount(cash(g.sum.amount)),amount(cash(g.sum.settled)),amount(cash(g.sum.due)),amount(cash(g.sum.pending)),g.sum.status])
 const content=[cell(title(r),{fontSize:20,bold:true,color:blue}),cell(r.who+'   |   '+r.period,{fontSize:13,margin:[0,2,0,8]}),cell(note+'   ·   '+warning(r),{fontSize:9,color:grey,margin:[0,0,0,10]}),
 {table:{widths:['*',23,78,50,78,75,75,75,70],headerRows:1,dontBreakRows:true,body:summary},layout},
 cell('เวลาสุทธิ '+duration(r.sum.mins)+'     ค่าแรงรวม '+cash(r.sum.amount)+(r.personal?'     ได้รับแล้ว ':'     จ่ายแล้ว ')+cash(r.sum.settled)+'     ค้างจ่าย '+cash(r.sum.due)+'     รออนุมัติ '+cash(r.sum.pending)+' บาท',{fontSize:12,bold:true,alignment:'right',color:blue,margin:[0,8,0,13]})]
 for(const g of r.groups){
 if(!g.rows.length)continue
 const rows=[[{text:g.p.name+'    ·    '+g.count+' งาน    ·    '+duration(g.sum.mins)+'    ·    '+cash(g.sum.amount)+' บาท',bold:true,fontSize:12,fillColor:'#E5EFFC',color:blue,colSpan:6},'','','','',''],head(['ใบงานและรายละเอียด','เริ่มงาน / สิ้นสุด','พัก','เวลาสุทธิ',r.personal?'สถานะและวันที่จ่าย':'อัตราค่าแรง','ค่าแรง (บาท)'])]
 for(const l of g.rows){
 const full=[l.code+'   '+l.name,l.location,l.detail,receiptText(l.payment)].filter(Boolean).join('\n')
 const parts=full.replace(/\n{3,}/g,'\n\n').match(/(?:[^\n]{1,45}\n?|\n)/gu)||[]
 for(let i=0;i<parts.length;i+=12){
 const text=parts.slice(i,i+12).join('')
 rows.push(i?[{text:l.code+' (ต่อ)\n'+text,colSpan:6},'','','','','']:[text,date(l.start)+'\n'+date(l.end),l.pause+' นาที',l.end?duration(l.mins):'—',r.personal?(l.reason||(l.payment?'ได้รับแล้ว '+date(l.payment.date).trim():l.amount?(l.pending?'รออนุมัติ':'ค้างจ่าย'):'ไม่มียอดจ่าย')):price(l.rate),r.personal?amount(l.amount===null?'—':cash(l.amount)):amount(l.reason||(cash(l.amount)+'\n'+(l.payment?'จ่าย '+date(l.payment.date).trim():l.amount?(l.pending?'รออนุมัติ':'ค้างจ่าย'):'ไม่มียอดจ่าย')))])
 }
 }
 content.push({table:{headerRows:2,keepWithHeaderRows:1,dontBreakRows:true,widths:['*',102,50,76,120,93],body:rows},layout,margin:[0,0,0,12]})
 }
 const doc={pageSize:'A4',pageOrientation:'landscape',pageMargins:[32,37,32,38],defaultStyle:{font:'Sarabun',fontSize:10,color:'#1D344D'},content,
 header:()=>cell('Teamflow     /     '+r.period,{margin:[32,12],fontSize:9,color:grey}),
 footer:(n,total)=>cell('หน้า '+n+' / '+total,{alignment:'right',margin:[32,6],fontSize:9,color:grey})}
 return new Promise((resolve,reject)=>{try{pdfMake.createPdf(doc,null,fonts,vfs).getBlob(resolve)}catch(e){reject(e)}})
}
export async function exportReport(type,r){
 const isPDF=type==='PDF',blob=await (isPDF?pdf(r):excel(r))
 const a=document.createElement('a');a.href=URL.createObjectURL(blob)
 a.download='Teamflow-ค่าแรง-'+r.who.replace(/[\\/:*?"<>|]/g,'-')+'-'+r.from+'_'+r.to+(isPDF?'.pdf':'.xlsx')
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
