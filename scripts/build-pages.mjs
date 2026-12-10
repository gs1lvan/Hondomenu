import {cp,copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'pages-dist');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(resolve(root,'public'),out,{recursive:true});
await copyFile(resolve(root,'worker/model.js'),resolve(out,'model.js'));
await writeFile(resolve(out,'config.js'),"export const API_BASE = 'https://hondomenu.berrybook1025.chatgpt.site';\n");
await writeFile(resolve(out,'.nojekyll'),'');
// Catch root-relative links that would break at /Hondomenu/ on GitHub Pages.
const html=await readFile(resolve(out,'index.html'),'utf8');
if(/(?:src|href)=["']\//.test(html))throw new Error('Las rutas de Pages deben ser relativas.');
console.log('GitHub Pages preparado en pages-dist/');
