const key='teamflow.session.v2'
let fieldKey=''
export function enterCard(token){fieldKey=token}
const isCard=()=>location.pathname.split('/')[1]==='line'
export function remember(token){
 sessionStorage.setItem(key,token)
 sessionStorage.removeItem('teamflow.signup.v1')
}
export function forget(){if(isCard()){fieldKey="";return}try{sessionStorage.removeItem(key)}catch{}}
export function apiFetch(path,options={}){
 if(typeof path!=='string'||!path.startsWith('/api/')||new URL(path,location.href).origin!==location.origin)throw Error('Invalid API path')
 const headers=new Headers(options.headers)
 let token
 try{token=isCard()?fieldKey:sessionStorage.getItem(key)}catch{}
 if(token)headers.set('x-teamflow-session',token)
 return fetch(path,{...options,headers,cache:'no-store',redirect:'error'})
}
export async function logout(){
 try{await apiFetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json','x-teamflow':'auth'},body:JSON.stringify({action:'logout'})})}
 finally{forget();if(isCard())location.reload();else location.replace('/')}
}
