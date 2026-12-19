import Gate from './gate'
export const metadata={
 title:'ใบงานหน้างาน | Teamflow',
 description:'เลือกชื่อผู้รับงานและกรอกเบอร์มือถือเพื่อเปิดใบงาน',
 robots:{index:false,follow:false},referrer:'no-referrer',
 openGraph:{type:'website',title:'Teamflow · เปิดใบงานของคุณ',description:'เลือกชื่อและกรอกเบอร์มือถือเพื่อบันทึกงานและส่งรูปหน้างาน',images:[{url:'https://teamflow-th-87125.sappy-vine-6441.chatgpt.site/line-job.png',width:1200,height:630}]}
}
export default function LinePage(){return <Gate/>}
