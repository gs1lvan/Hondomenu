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
