export const thaiTime=ms=>new Intl.DateTimeFormat('th-TH-u-ca-buddhist',{timeZone:'Asia/Bangkok',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(ms))+' น.'
export const receiptText=p=>!p?'':p.confirmedAt?'ยืนยันแล้ว · '+thaiTime(p.confirmedAt):p.slip||p.slipId?'รอยืนยันรับเงิน':'รอแนบสลิป'
