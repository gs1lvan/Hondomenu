import {cp,copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'pages-dist');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(resolve(root,'public'),out,{recursive:true});
await copyFile(resolve(root,'worker/model.js'),resolve(out,'model.js'));
await writeFile(resolve(out,'config.js'),"export const API_BASE = 'https://hondomenu.berrybook1025.chatgpt.site';\n");
await writeFile(resolve(out,'.nojekyll'),'');
// Catch root-relative links that would break at /Hondomenu/ on GitHub Pages.
let html=await readFile(resolve(out,'index.html'),'utf8');
// Version asset names so a browser cannot combine new HTML with old cached JS/CSS.
const names=['app.js','model.js','config.js','style.css','arrival.js','arrival.css','arrival-motion.js','tutorial.js','shopping.js'];
const contents=await Promise.all(names.map(name=>readFile(resolve(out,name),'utf8')));
const version=createHash('sha256').update(contents.join('\n')).digest('hex').slice(0,12);
for(let i=0;i<names.length;i++){
  const name=names[i];
  let content=contents[i];
  // Stable paths remain available when a phone still has the previous HTML.
  for(const file of names){
    if(file.endsWith('.js'))content=content.replaceAll("'./"+file+"'","'./"+file+"?v="+version+"'");
  }
  await writeFile(resolve(out,name),content);
  html=html.replaceAll('./'+name,'./'+name+'?v='+version);
  // Keep the entry points referenced by existing installations working.
  for(const old of ['6b9c14b9958c','2a7f26f0dacb','b394c11f12cf','641a2b73fe2d','e5f405305ecc','0a701ad2af8d']){
    const dot=name.lastIndexOf('.');
    await writeFile(resolve(out,name.slice(0,dot)+'.'+old+name.slice(dot)),content);
  }
}
await writeFile(resolve(out,'index.html'),html);
if(/(?:src|href)=["']\//.test(html))throw new Error('Las rutas de Pages deben ser relativas.');
console.log('GitHub Pages preparado en pages-dist/');
