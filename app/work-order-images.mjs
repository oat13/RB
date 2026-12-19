import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
GlobalWorkerOptions.workerSrc=workerUrl

async function jpeg(page){
 const canvas=document.createElement('canvas')
 try{
 const viewport=page.getViewport({scale:2.6})
 canvas.width=Math.ceil(viewport.width)
 canvas.height=Math.ceil(viewport.height)
 await page.render({canvas,viewport,background:'#ffffff'}).promise
 for(const quality of [.93,.83,.7,.55,.4,.25]){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
 if(blob?.type==='image/jpeg'&&blob.size<=950000)return blob
 }
 throw Error('ไม่สามารถลดขนาดภาพได้')
 }finally{canvas.width=canvas.height=0;page.cleanup()}
}
export async function sendPages(file,state,progress,deliver){
 const loader=getDocument({data:await file.arrayBuffer(),disableWorkerRendering:true,useWasm:false,isEvalSupported:false})
 try{
 const doc=await loader.promise
 state.total=doc.numPages
 while(state.done<doc.numPages){
 const end=Math.min(state.done+5,doc.numPages)
 const body=new FormData()
 for(let n=state.done+1;n<=end;n++){
 progress('เตรียมภาพหน้า '+n+' / '+doc.numPages)
 body.append('pages',await jpeg(await doc.getPage(n)),n+'.jpg')
 }
 state.id??=Date.now()+'-'+crypto.randomUUID()
 progress('กำลังส่งหน้า '+(state.done+1)+'–'+end+' / '+doc.numPages)
 await deliver(body,state.id,end-state.done)
 state.done=end
 state.id=null
 }
 }finally{await loader.destroy()}
}
