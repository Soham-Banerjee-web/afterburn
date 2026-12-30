import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root));
const sri=data=>'sha384-'+createHash('sha384').update(data).digest('base64');
const html=read('index.html').toString();
const old=html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1];
const map=JSON.parse(old);
map.integrity={};
for(const path of Object.values(map.imports)){
 assert.match(path,/^\.\/[\w.]+\.js\?v=\d+$/);
 map.integrity[path]=sri(read(path));
}
const body='\n'+JSON.stringify(map,null,2)+'\n';
const updated=html.replace(old,body)
 .replace(/(script-src 'self' ')sha384-[^']+/,(_,pre)=>pre+sri(body))
 .replace(/((style\.css|game\.js)\?v=\d+" integrity=")[^"]+/g,(_,pre,file)=>pre+sri(read(file)));
if(process.argv.includes('--write'))writeFileSync(new URL('index.html',root),updated);
else assert.equal(html,updated,'Stale integrity metadata');
