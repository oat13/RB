// Bound image dimensions as well as encoded size. Files are served as inert media.
export function mediaType(b) {
 const match=(at,...v)=>v.every((x,i)=>b[at+i]===x)
 const size=(w,h)=>w>0&&h>0&&w<=16384&&h<=16384&&w*h<=48000000
 if(b.length<32)return ''
 const view=new DataView(b.buffer,b.byteOffset,b.byteLength)
 if(match(0,137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82)&&match(b.length-12,0,0,0,0,73,69,78,68,174,66,96,130)
 &&size(view.getUint32(16),view.getUint32(20))){
 for(let i=8;i+12<=b.length;){
 const n=view.getUint32(i)
 if(n>b.length-i-12)return ''
 if(match(i+4,73,68,65,84)&&n)return 'image/png'
 i+=12+n
 }
 }
 if(match(0,255,216,255)&&match(b.length-2,255,217)){
 let valid=false
 for(let i=2;i+4<b.length;){
 if(b[i++]!==255)return ''
 while(b[i]===255)i++
 const tag=b[i++]
 if(i+2>b.length)return ''
 const len=view.getUint16(i)
 if(len<2||i+len>b.length)return ''
 if([192,193,194].includes(tag)&&len>=8)valid=size(view.getUint16(i+5),view.getUint16(i+3))
 if(tag===218)return valid?'image/jpeg':''
 i+=len
 }
 }
 if(match(0,37,80,68,70,45)){
 const s=new TextDecoder('latin1').decode(b)
 if(/^%PDF-[12]\.\d/.test(s)&&/startxref\s+\d+\s+%%EOF\s*$/.test(s)&&!/\/(?:JavaScript|JS|OpenAction|AA|Launch|EmbeddedFile|RichMedia|XFA)\b/i.test(s))return 'application/pdf'
 }
 return ''
}
