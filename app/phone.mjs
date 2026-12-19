export function phone(value){
 if(typeof value!=='string')return ''
 const digits=value.replace(/[\s()-]/g,'').replace(/^\+66/,'0')
 return /^0[689]\d{8}$/.test(digits)?digits:''
}
