import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as model from '../worker/model.js';
const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replace(/^init\(\);setInterval.*$/m,'init()');
async function boot(fetch){
 const app={setAttribute(){},removeAttribute(){}};
 const env={...model,fetch,AbortController,API_BASE:'',clearTimeout,
  setTimeout:(fn,delay)=>setTimeout(fn,delay===8000?10:0),
  localStorage:{getItem:()=>JSON.stringify({token:'test',roomId:'demo'}),removeItem(){throw Error('session lost')}},
  location:{hash:''},window:{addEventListener(){}},
  document:{querySelector:q=>q==='#app'?app:q==='#modal'?{open:false}:null,querySelectorAll:()=>[],addEventListener(){},documentElement:{classList:{remove(){}}}},
  createMenuTutorial:()=>({start(){}})};
 await runInNewContext(source,env);
 assert.equal(app.inert,false);
 return app.innerHTML;
}
test('Arranca con sesión guardada',async()=>{
 const state=model.familySnapshot(model.newGroup(),{familyId:'f1'});
 const html=await boot(async()=>Response.json({state,revision:1,familyId:'f1'}));
 assert.match(html,/meal-form/);
});
test('Una sesión sin respuesta ofrece reintento y conserva el acceso',async()=>{
 const html=await boot((url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error()))));
 assert.match(html,/Reintentar/);
});

test('Los iconos de instalación y las rutas antiguas comparten la casita kawaii',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const manifest=JSON.parse(await readFile(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'));
 assert.doesNotMatch(html,/icon-casa-v1-/);
 assert.ok(manifest.icons.every(icon=>icon.src.startsWith('./icon-kawaii-v2-')));
 for(const [suffix,size] of [['48',48],['180',180],['192',192],['512',512],['maskable-512',512]]){
   const current=await readFile(new URL(`../public/icon-kawaii-v2-${suffix}.png`,import.meta.url));
   const legacy=await readFile(new URL(`../public/icon-casa-v1-${suffix}.png`,import.meta.url));
   assert.equal(current.readUInt32BE(16),size);assert.equal(current.readUInt32BE(20),size);
   assert.deepEqual(legacy,current,'Una pantalla antigua tampoco debe mostrar la ilustración anterior.');
 }
 assert.equal(manifest.id,'./');
 assert.equal(manifest.background_color,'#fff8ec');
});
