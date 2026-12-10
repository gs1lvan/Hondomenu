import {newGroup,applyAction,InputError} from './model.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
async function hash(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');}
async function body(r){if(!r.headers.get('content-type')?.includes('application/json'))throw new InputError('Se esperaba un formulario JSON.',415);const raw=await r.text();if(raw.length>16000)throw new InputError('El formulario es demasiado grande.',413);try{const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))throw 0;return b;}catch{throw new InputError('No se pudo leer el formulario.');}}
export async function api(request,env){try{
  if(!env.DB)throw new InputError('La base de datos no está disponible.',503);
  const path=new URL(request.url).pathname,origin=request.headers.get('origin');
  if(request.method!=='GET'&&origin&&origin!==new URL(request.url).origin)throw new InputError('Origen no permitido.',403);
  if(path==='/api/groups'&&request.method==='POST'){
    const b=await body(request),state=newGroup(b.names),roomId=crypto.randomUUID(),key=secret(),token=secret();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO hm_rooms (id, join_hash, data, revision) VALUES (?, ?, ?, 0)').bind(roomId,await hash(key),JSON.stringify(state)),
      env.DB.prepare('INSERT INTO hm_sessions (token_hash, room_id, family_id, is_admin) VALUES (?, ?, ?, 1)').bind(await hash(token),roomId,'f1'),
    ]);return json({roomId,inviteKey:key,token,admin:true,familyId:'f1',state,revision:0},201);
  }
  const m=path.match(/^\/api\/groups\/([a-f0-9-]{36})(?:\/(join|actions))?$/);
  if(!m)return json({error:'Ruta no encontrada.'},404);
  const [,roomId,operation]=m;
  if(operation==='join'&&request.method==='POST'){
    const b=await body(request);if(typeof b.key!=='string'||b.key.length!==64)throw new InputError('Revisa el enlace de invitación.');
    const room=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ? AND join_hash = ?').bind(roomId,await hash(b.key)).first();
    if(!room)throw new InputError('El enlace de invitación no es válido.',403);
    if(b.preview===true)return json({families:JSON.parse(room.data).families.map(({id,name})=>({id,name}))});
    if(!/^f[1-4]$/.test(b.familyId))throw new InputError('Selecciona una familia válida.');
    const token=secret();await env.DB.prepare('INSERT INTO hm_sessions (token_hash, room_id, family_id, is_admin) VALUES (?, ?, ?, 0)').bind(await hash(token),roomId,b.familyId).run();
    return json({roomId,token,admin:false,familyId:b.familyId,state:JSON.parse(room.data),revision:room.revision});
  }
  const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if(!token||!/^[a-f0-9]{64}$/.test(token))throw new InputError('Necesitas un enlace de acceso a este grupo.',401);
  const actor=await env.DB.prepare('SELECT family_id, is_admin FROM hm_sessions WHERE token_hash = ? AND room_id = ?').bind(await hash(token),roomId).first();
  if(!actor)throw new InputError('Este acceso ya no es válido. Abre otra vez la invitación.',401);
  const room=await env.DB.prepare('SELECT data, revision FROM hm_rooms WHERE id = ?').bind(roomId).first();
  if(!room)throw new InputError('Grupo no encontrado.',404);
  if(!operation&&request.method==='GET')return json({state:JSON.parse(room.data),revision:room.revision,admin:!!actor.is_admin,familyId:actor.family_id});
  if(operation!=='actions'||request.method!=='POST')return json({error:'Método no permitido.'},405);
  const b=await body(request);if(b.revision!==room.revision)throw new InputError('Otra familia acaba de hacer un cambio. Hemos actualizado el menú; revisa tu propuesta y vuelve a guardar.',409);
  const state=applyAction(JSON.parse(room.data),b.action??{},{familyId:actor.family_id,admin:!!actor.is_admin});
  const result=await env.DB.prepare('UPDATE hm_rooms SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(JSON.stringify(state),roomId,room.revision).run();
  if(result.meta.changes!==1)throw new InputError('Otra familia acaba de hacer un cambio. Actualiza e inténtalo otra vez.',409);
  return json({state,revision:room.revision+1});
}catch(e){if(e instanceof InputError)return json({error:e.message},e.status);console.error('HondoMenu API:',e.message);return json({error:'No se pudo guardar el cambio. Inténtalo de nuevo.'},500);}}
