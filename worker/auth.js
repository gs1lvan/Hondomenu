import {InputError} from './model.js';
export function normalizeFamilyUsername(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();}
export function familyLoginConfig(env){
  if(!env.FAMILY_LOGIN_CONFIG)return null;
  try{
    const config=JSON.parse(env.FAMILY_LOGIN_CONFIG);
    if(!/^[a-f0-9-]{36}$/.test(config.roomId)||!Array.isArray(config.users)||config.users.length!==4)throw 0;
    const ids=new Set(),names=new Set();
    for(const user of config.users){
      if(!/^f[1-4]$/.test(user.familyId)||typeof user.name!=='string'||!user.name.trim()||typeof user.username!=='string'||!user.username.trim()||typeof user.salt!=='string'||!/^[a-f0-9]{64}$/.test(user.digest))throw 0;
      ids.add(user.familyId);names.add(normalizeFamilyUsername(user.username));
    }
    if(ids.size!==4||names.size!==4)throw 0;return config;
  }catch{throw new InputError('Los accesos de las familias no están disponibles. Inténtalo más tarde.',503);}
}
export async function verifyFamilyPassword(password,account){
  if(!account||typeof password!=='string'||password.length>256)return false;
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(account.salt),iterations:100000},key,256);
  const digest=Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
  let different=0;for(let i=0;i<64;i++)different|=digest.charCodeAt(i)^account.digest.charCodeAt(i);
  return different===0;
}
export async function findFamilyByWord(word,users){
  if(typeof word!=='string'||word.length>256)return null;
  const trimmed=word.trim();
  if(!trimmed||/\s/.test(trimmed))return null;
  const lower=normalizeFamilyUsername(trimmed);
  const candidates=[...new Set([trimmed,lower,lower.charAt(0).toUpperCase()+lower.slice(1)])];
  const matches=await Promise.all(users.map(async account=>{
    const checks=await Promise.all(candidates.map(candidate=>verifyFamilyPassword(candidate,account)));
    return checks.some(Boolean)?account:null;
  }));
  const accounts=matches.filter(Boolean);
  return accounts.length===1?accounts[0]:null;
}
export function useConfiguredNames(state,config){
  if(config)for(const family of state.families){const account=config.users.find(a=>a.familyId===family.id);if(account)family.name=account.name;}
  return state;
}
