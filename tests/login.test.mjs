import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pbkdf2Sync} from 'node:crypto';
import {api} from '../worker/api.js';
import {database} from '../scripts/sqlite-adapter.mjs';
function call(env,path,body,token){return api(new Request(`https://menu.test${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);}
async function fixture(words){
  const DB=database();const owner=await(await call({DB},'/api/groups',{})).json();
  const users=Array.from({length:4},(_,i)=>{const salt=`test-salt-${i}`,password=words?.[i]??`TestOnly-${i+1}`,name=i===0?'Familia de pruebas Á':`Familia de pruebas ${i+1}`;return {familyId:`f${i+1}`,name,username:name,salt,digest:pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')};});
  const env={DB,FAMILY_LOGIN_CONFIG:JSON.stringify({roomId:owner.roomId,users})};
  const login=async i=>call(env,'/api/login',words?{word:words[i]}:{username:users[i].username,password:`TestOnly-${i+1}`});
  return {DB,owner,env,users,login,path:`/api/groups/${owner.roomId}`};
}
test('Los cuatro usuarios entran en su familia y se toleran tildes, espacios y mayúsculas en el usuario',async()=>{
  const {DB,env,owner,users,login}=await fixture();
  for(let i=0;i<4;i++){const response=await login(i);assert.equal(response.status,200);const data=await response.json();assert.equal(data.roomId,owner.roomId);assert.equal(data.familyId,`f${i+1}`);assert.equal(data.state.family.name,users[i].name);assert.equal(data.admin,false);assert.equal(data.state.familyDirectory,undefined);assert.equal(data.state.families,undefined);assert.ok(!JSON.stringify(data).includes(`TestOnly-${i+1}`));}
  const normalized=await call(env,'/api/login',{username:'  FAMILIA   DE PRUEBAS A  ',password:'TestOnly-1'});assert.equal(normalized.status,200);
  assert.equal((await call(env,'/api/login',{username:users[0].username,password:'TestOnly-2'})).status,401);
  assert.equal((await call(env,'/api/login',{username:'Usuario desconocido',password:'TestOnly-1'})).status,401);
  DB.close();
});
test('Cada credencial solo lee y modifica su menú; los enlaces anteriores ya no permiten entrar',async()=>{
  const {DB,owner,env,path,login}=await fixture();const a=await(await login(0)).json(),b=await(await login(1)).json();
  const change={action:{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{aperitivos:'Elección privada de la familia A'}}};
  assert.equal((await call(env,`${path}/actions`,change,a.token)).status,200);
  const own=await(await call(env,path,null,a.token)).json(),other=await(await call(env,path,null,b.token)).json();
  assert.equal(own.state.meals[0].fields.aperitivos,'Elección privada de la familia A');assert.ok(!JSON.stringify(other).includes('Elección privada'));
  assert.equal((await call(env,`${path}/actions`,{action:{...change.action,familyId:'f1'}},b.token)).status,403);
  assert.equal((await call(env,path,null,owner.token)).status,401);
  assert.equal((await call(env,'/api/groups',{})).status,410);
  assert.equal((await call(env,`${path}/access`,{familyId:'f3'},a.token)).status,403);
  DB.close();
});
test('Cerrar sesión invalida el token en el servidor y se puede volver a entrar',async()=>{
  const {DB,env,path,login}=await fixture();const a=await(await login(0)).json();
  assert.equal((await call(env,'/api/logout',{},a.token)).status,200);
  assert.equal((await call(env,path,null,a.token)).status,401);
  const again=await login(0);assert.equal(again.status,200);assert.notEqual((await again.json()).token,a.token);DB.close();
});
test('El login conserva los menús ya escritos y mantiene el nombre vinculado a la credencial',async()=>{
  const {DB,owner,env,path,login}=await fixture();
  await call({DB},`${path}/actions`,{action:{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{aperitivos:'Texto anterior'}}},owner.token);
  const a=await(await login(0)).json();assert.equal(a.state.meals[0].fields.aperitivos,'Texto anterior');
  const profile=await call(env,`${path}/actions`,{action:{type:'family',name:'Otra familia',adults:2,children:1,notes:'Preferencias de prueba',expectedVersion:0}},a.token);
  assert.equal(profile.status,200);const updated=await profile.json();assert.equal(updated.state.family.name,'Familia de pruebas Á');assert.equal(updated.state.family.adults,2);DB.close();
});
test('Configurar cuatro usuarios es obligatorio para activar el login',async()=>{
  const DB=database();assert.equal((await call({DB},'/api/login',{username:'prueba',password:'prueba'})).status,503);
  assert.equal((await call({DB,FAMILY_LOGIN_CONFIG:'{}'},'/api/login',{username:'prueba',password:'prueba'})).status,503);DB.close();
});

test('Una sola palabra abre cada familia, admite mayúsculas y conserva el aislamiento y los menús',async()=>{
  const {DB,owner,env,path}=await fixture(['Bosque','Rio','Monte','Lago']);
  try{
    await call({DB},`${path}/actions`,{action:{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{aperitivos:'Menú ya escrito'}}},owner.token);
    const sessions=[];
    for(const [i,word] of ['  bosque  ','RIO','mOnTe','Lago'].entries()){
      const response=await call(env,'/api/login',{word});assert.equal(response.status,200);
      const data=await response.json();sessions.push(data);assert.equal(data.familyId,`f${i+1}`);
      assert.equal(data.state.families,undefined);assert.equal(data.state.familyDirectory,undefined);
    }
    assert.equal(sessions[0].state.meals[0].fields.aperitivos,'Menú ya escrito');
    assert.ok(!JSON.stringify(sessions[1]).includes('Menú ya escrito'));
    assert.equal((await call(env,`${path}/actions`,{action:{type:'setMeal',familyId:'f1',mealId:'31-dinner',expectedVersion:0,fields:{aperitivos:'Cambio ajeno'}}},sessions[1].token)).status,403);
    for(const word of ['Desconocida','','   ','Bos que',null,123,{},'x'.repeat(257)])assert.equal((await call(env,'/api/login',{word})).status,401);
    assert.equal((await call(env,'/api/logout',{},sessions[0].token)).status,200);
    assert.equal((await call(env,path,null,sessions[0].token)).status,401);
    assert.equal((await call(env,'/api/login',{word:'BOSQUE'})).status,200);
  }finally{DB.close();}
});
test('Una palabra compartida por varias familias se rechaza sin elegir una al azar',async()=>{
  const {DB,env}=await fixture(['Bosque','Rio','Monte','Lago']);
  try{
    const config=JSON.parse(env.FAMILY_LOGIN_CONFIG);
    config.users[1].salt=config.users[0].salt;config.users[1].digest=config.users[0].digest;
    env.FAMILY_LOGIN_CONFIG=JSON.stringify(config);
    assert.equal((await call(env,'/api/login',{word:'bosque'})).status,401);
  }finally{DB.close();}
});

