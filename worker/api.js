import {newGroup,upgradeState,familySnapshot,statisticsSnapshot,applyAction,normalizedDish,DEFAULT_MENUS,itemsFromText,InputError} from './model.js';
import {normalizeFamilyUsername,familyLoginConfig,verifyFamilyPassword,findFamilyByWord,useConfiguredNames} from './auth.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
async function hash(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
async function body(r){if(!r.headers.get('content-type')?.includes('application/json'))throw new InputError('Se esperaba un formulario JSON.',415);const raw=await r.text();if(raw.length>40000)throw new InputError('El formulario es demasiado grande.',413);try{const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))throw 0;return b;}catch{throw new InputError('No se pudo leer el formulario.');}}
const envelope=(row,actor,config=null)=>({state:familySnapshot(useConfiguredNames(upgradeState(JSON.parse(row.data)),config),actor),revision:row.revision,admin:actor.admin,familyId:actor.familyId});
export function prepareTestData(state,env){
  if(!env.FAMILY_TEST_DATA)return state;
  let seed;try{seed=JSON.parse(env.FAMILY_TEST_DATA);}catch{throw new InputError('La carga de prueba no es válida.',503);}
  if(seed?.mode!==undefined&&seed.mode!=='remove')throw new InputError('La operación de prueba no es válida.',503);
  if(!seed||typeof seed.id!=='string'||!/^demo-[a-z0-9-]{1,60}$/.test(seed.id)||!seed.families||typeof seed.families!=='object')throw new InputError('La carga de prueba no es válida.',503);
  if(state.testDataRuns?.includes(seed.id))return state;
  upgradeState(state);
  for(const [familyId,menus] of Object.entries(seed.families)){
    if(!state.families.some(f=>f.id===familyId)||!menus||typeof menus!=='object')throw new InputError('La familia de prueba no es válida.',503);
    for(const [mealId,additions] of Object.entries(menus)){
      const meal=state.meals.find(m=>m.id===mealId),saved=state.preferences[familyId][mealId];
      if(!meal||!saved)throw new InputError('El turno de prueba no es válido.',503);
      const items=structuredClone(saved.items);
      for(const [course,values] of Object.entries(additions)){
        if(!Array.isArray(items[course])||!Array.isArray(values)||values.length>10)throw new InputError('Los platos de prueba no son válidos.',503);
        if(seed.mode==='remove'){
          const targets=values.map((value,index)=>typeof value==='string'&&typeof seed.sourceId==='string'&&/^demo-[a-z0-9-]{1,60}$/.test(seed.sourceId)?{id:`${seed.sourceId}-${course}-${index}`,text:value}:value);
          if(targets.some(value=>!value||typeof value.id!=='string'||typeof value.text!=='string'))throw new InputError('Los ejemplos que se van a retirar no son válidos.',503);
          if(seed.removeDefaults===true)targets.push(...itemsFromText(DEFAULT_MENUS[mealId]?.[course]??'',course));
          items[course]=items[course].filter(item=>!targets.some(value=>value.id===item.id&&normalizedDish(value.text)===normalizedDish(item.text)));
        }else values.forEach((value,index)=>{const id=`${seed.id}-${course}-${index}`;if(!items[course].some(item=>item.id===id))items[course].push({id,text:value,excluded:false});});
      }
      if(JSON.stringify(items)!==JSON.stringify(saved.items))applyAction(state,{type:'setMeal',mealId,expectedVersion:saved.version,fields:saved.fields,items},{familyId,admin:false});
    }
  }
  state.testDataRuns??=[];state.testDataRuns.push(seed.id);return state;
}
async function handleApi(request,env){try{
  if(!env.DB)throw new InputError('La base de datos no está disponible.',503);
  const path=new URL(request.url).pathname,origin=request.headers.get('origin'),config=familyLoginConfig(env);
  if(request.method!=='GET'&&origin&&origin!==new URL(request.url).origin&&origin!=='https://gs1lvan.github.io')throw new InputError('Origen no permitido.',403);
  if(path==='/api/login'&&request.method==='POST'){
    if(!config)throw new InputError('Los accesos de las familias aún no están preparados.',503);
    const b=await body(request);
    let account;
    if(Object.hasOwn(b,'word')){
      account=await findFamilyByWord(b.word,config.users);
    }else{
      // Keep older open clients working while the new single-field form rolls out.
      if(typeof b.username!=='string'||b.username.length>120||typeof b.password!=='string')throw new InputError('Palabra de acceso incorrecta.',401);
      const previous=config.users.find(u=>normalizeFamilyUsername(u.username)===normalizeFamilyUsername(b.username));
      if(await verifyFamilyPassword(b.password,previous))account=previous;
    }
    if(!account)throw new InputError('Palabra de acceso incorrecta.',401);
    let row=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ?').bind(config.roomId).first();
    if(!row)throw new InputError('El menú de las familias no está disponible.',503);
    for(let attempt=0;attempt<4;attempt++){
      const state=JSON.parse(row.data),renamed=prepareTestData(useConfiguredNames(structuredClone(state),config),env);
      if(JSON.stringify(renamed)===JSON.stringify(state))break;
      const result=await env.DB.prepare('UPDATE hm_rooms SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(JSON.stringify(renamed),config.roomId,row.revision).run();
      if(result.meta.changes===1){row={data:JSON.stringify(renamed),revision:row.revision+1};break;}
      row=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ?').bind(config.roomId).first();
    }
    const token=secret(),actor={familyId:account.familyId,admin:false};
    await env.DB.prepare('INSERT INTO hm_sessions (token_hash, room_id, family_id, is_admin, access_version) VALUES (?, ?, ?, 0, 3)').bind(await hash(token),config.roomId,account.familyId).run();
    return json({roomId:config.roomId,token,...envelope(row,actor,config)});
  }
  if(path==='/api/logout'&&request.method==='POST'){
    const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
    if(!token||!/^[a-f0-9]{64}$/.test(token))throw new InputError('La sesión ya está cerrada.',401);
    await env.DB.prepare('DELETE FROM hm_sessions WHERE token_hash = ?').bind(await hash(token)).run();
    return json({ok:true});
  }
  if(path==='/api/groups'&&request.method==='POST'){
    if(config)throw new InputError('Las cuatro familias ya están preparadas. Entra con tu palabra de acceso.',410);
    const b=await body(request),state=newGroup(b.names),roomId=crypto.randomUUID(),token=secret();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO hm_rooms (id, join_hash, data, revision) VALUES (?, ?, ?, 0)').bind(roomId,await hash(secret()),JSON.stringify(state)),
      env.DB.prepare('INSERT INTO hm_sessions (token_hash, room_id, family_id, is_admin, access_version) VALUES (?, ?, ?, 1, 2)').bind(await hash(token),roomId,'f1'),
    ]);return json({roomId,token,...envelope({data:JSON.stringify(state),revision:0},{familyId:'f1',admin:true})},201);
  }
  const match=path.match(/^\/api\/groups\/([a-f0-9-]{36})(?:\/(join|actions|access|statistics))?$/);
  if(!match)return json({error:'Ruta no encontrada.'},404);
  const [,roomId,operation]=match;
  if(operation==='join')throw new InputError('El enlace general ya no da acceso a las familias. Pide tu enlace individual a quien creó el grupo.',410);
  const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if(!token||!/^[a-f0-9]{64}$/.test(token))throw new InputError('Entra con la palabra de acceso de tu familia.',401);
  const session=await env.DB.prepare('SELECT family_id, is_admin, access_version FROM hm_sessions WHERE token_hash = ? AND room_id = ?').bind(await hash(token),roomId).first();
  if(!session||session.access_version<2&&!session.is_admin||config&&(roomId!==config.roomId||session.access_version!==3||!config.users.some(u=>u.familyId===session.family_id)))throw new InputError('Entra con la palabra de acceso de tu familia.',401);
  const actor={familyId:session.family_id,admin:!!session.is_admin};
  const row=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ?').bind(roomId).first();
  if(!row)throw new InputError('Grupo no encontrado.',404);
  if(operation==='statistics'&&request.method==='GET')return json({statistics:statisticsSnapshot(useConfiguredNames(upgradeState(JSON.parse(row.data)),config),actor),revision:row.revision});
  if(!operation&&request.method==='GET')return json(envelope(row,actor,config));
  if(request.method!=='POST')return json({error:'Método no permitido.'},405);
  const b=await body(request);
  if(operation==='access'){
    if(config)throw new InputError('Cada familia entra con su palabra de acceso.',403);
    if(!actor.admin)throw new InputError('Solo quien creó el grupo puede preparar los accesos.',403);
    const target=JSON.parse(row.data).families.find(f=>f.id===b.familyId);if(!target)throw new InputError('Familia no encontrada.',404);
    if(target.id===actor.familyId)throw new InputError('Tu enlace está en «Mi acceso».');
    const familyToken=secret();
    await env.DB.prepare('INSERT INTO hm_sessions (token_hash, room_id, family_id, is_admin, access_version) VALUES (?, ?, ?, 0, 2)').bind(await hash(familyToken),roomId,target.id).run();
    return json({roomId,familyId:target.id,name:target.name,token:familyToken},201);
  }
  if(operation!=='actions')return json({error:'Ruta no encontrada.'},404);
  // Retry only when an independent family/menu changed the room. A change to this
  // exact family/menu still fails its own expectedVersion check with HTTP 409.
  let current=row;
  for(let attempt=0;attempt<4;attempt++){
    const action=config&&b.action?.type==='family'?{...b.action,name:config.users.find(u=>u.familyId===actor.familyId).name}:b.action;
    const state=applyAction(upgradeState(JSON.parse(current.data)),action,actor);
    const result=await env.DB.prepare('UPDATE hm_rooms SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(JSON.stringify(state),roomId,current.revision).run();
    if(result.meta.changes===1)return json({...envelope({data:JSON.stringify(state),revision:current.revision+1},actor,config),...(['voteDish','classifyFood'].includes(action.type)?{statistics:statisticsSnapshot(useConfiguredNames(state,config),actor)}:{})});
    current=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ?').bind(roomId).first();
  }
  throw new InputError('Hay varios cambios a la vez. Tus textos siguen aquí: vuelve a guardar.',409);
}catch(e){if(e instanceof InputError)return json({error:e.message,mealId:e.mealId},e.status);console.error('HondoMenu API:',e.message);return json({error:'No se pudo guardar el menú. Inténtalo otra vez.'},500);}}

// Pages serves the UI; the API keeps authenticating each family with its token.
export async function api(request,env){
  const origin=request.headers.get('origin');
  const allowed=!origin||origin===new URL(request.url).origin||origin==='https://gs1lvan.github.io';
  if(!allowed)return json({error:'Origen no permitido.'},403);
  if(request.method==='OPTIONS'){
    if(!origin)return new Response(null,{status:204});
    return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
  }
  const response=await handleApi(request,env);
  if(!origin)return response;
  const headers=new Headers(response.headers);headers.set('Access-Control-Allow-Origin',origin);headers.set('Vary','Origin');
  return new Response(response.body,{status:response.status,headers});
}
