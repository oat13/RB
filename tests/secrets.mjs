// Never print matched values, including in CI.
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs'
const checks=[
 ['private key',/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
 ['credential',/\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{40,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35}|xox[baprs]-[\w-]{20,}|sk-(?:proj-)?[\w-]{36,})/],
 ['credential URL',/https?:\/\/[^\s/:@]+:[^\s/@]+@[^\s/]+/],
 ['embedded sensitive literal',/\b(?:api[_-]?key|password|secret|access[_-]?token|channelSecret|clientSecret|ownerHash|privateKey|signingKey|refresh_token)\b\s*[:=]\s*['"][a-zA-Z0-9_.+\/=\-]{16,}['"]/i],
 ['session or invite',/\b(?:v[34]\.(?:m\.)?[a-f0-9]{64}|(?:gmail|invite)-[a-f0-9-]{36}|TF-DM-[a-f0-9]{32}|TF-[A-F0-9]{16})\b/],
 ['bearer literal',/Bearer [A-Za-z0-9_.+=/-]{28,}/],
 ['private deployment',/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{20,}\/exec/]
]
const files=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard']).toString().split('\0').filter(Boolean)
const client=existsSync('dist/client')?readdirSync('dist/client',{recursive:true}).map(p=>'dist/client/'+p).filter(p=>statSync(p).isFile()):[]
let count=0
for(const path of [...files,...client]){
 if(!existsSync(path))continue
 const data=readFileSync(path)
 if(/(?:^|\/)(?:\.env(?:\..*)?|\.dev\.vars.*|.*\.(?:pem|p12|pfx|sqlite|db|key))$/.test(path)||path.startsWith('dist/client/')&&path.endsWith('.map')){console.error('Unexpected private file or source map',path);count++}
 if(data.includes(0))continue
 const source=data.toString('utf8')
 for(const [type,regex] of checks)if(regex.test(source)){console.error(path,type);count++}
 if(path.startsWith('dist/client/')&&/INVITE_SIGNING_KEY|OWNER_EMAIL_HASH|Teamflow Gmail relay v2/.test(source)){console.error(path,'server code');count++}
}
console.log('Secret checks:',files.length,'repository files,',client.length,'browser assets,',count,'flags')
if(count)process.exitCode=1
