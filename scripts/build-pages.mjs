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
  const name=names[i],dot=name.lastIndexOf('.');
  const versioned=name.slice(0,dot)+'.'+version+name.slice(dot);
  let content=contents[i];
  if(name==='app.js')content=content.replace("'./model.js'","'./model."+version+".js'").replace("'./config.js'","'./config."+version+".js'").replace("'./arrival.js'","'./arrival."+version+".js'").replace("'./tutorial.js'","'./tutorial."+version+".js'").replace("'./shopping.js'","'./shopping."+version+".js'");
  if(name==='arrival.js')content=content.replaceAll("'./arrival-motion.js'","'./arrival-motion."+version+".js'");
  await writeFile(resolve(out,versioned),content);
  html=html.replaceAll('./'+name,'./'+versioned);
}
await writeFile(resolve(out,'index.html'),html);
if(/(?:src|href)=["']\//.test(html))throw new Error('Las rutas de Pages deben ser relativas.');
console.log('GitHub Pages preparado en pages-dist/');
