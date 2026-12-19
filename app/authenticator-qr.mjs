import qrcode from 'qrcode-generator'

// Keep provisioning data in memory. Never send the URI to a QR image service.
export function authenticatorPixels(email,secret){
 const label=encodeURIComponent(email.trim().toLowerCase())
 const uri='otpauth://totp/Teamflow:'+label+'?secret='+encodeURIComponent(secret)+'&issuer=Teamflow&algorithm=SHA1&digits=6&period=30'
 const matrix=qrcode(0,'M')
 matrix.addData(uri,'Byte')
 matrix.make()
 const count=matrix.getModuleCount(),margin=4,scale=8
 const size=(count+2*margin)*scale
 const pixels=new Uint8ClampedArray(size*size*4).fill(255)
 for(let row=0;row<count;row++)for(let col=0;col<count;col++){
 if(!matrix.isDark(row,col))continue
 for(let y=0;y<scale;y++){
 let pos=(((row+margin)*scale+y)*size+(col+margin)*scale)*4
 for(let x=0;x<scale;x++,pos+=4)pixels[pos]=pixels[pos+1]=pixels[pos+2]=0
 }
 }
 return {size,pixels}
}
