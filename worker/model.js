export const DAYS = [
  {id:'31',label:'31 de diciembre',short:'DIC',number:'31',meals:[['breakfast',null],['lunch','Comida de recepción'],['dinner','Cena de fin de año']]},
  {id:'1',label:'1 de enero',short:'ENE',number:'01',meals:[['breakfast','Desayuno del 1 de enero'],['lunch','Comida de primero de año'],['dinner','Cena de primero de año']]},
  {id:'2',label:'2 de enero',short:'ENE',number:'02',meals:[['breakfast','Desayuno del 2 de enero'],['lunch','Comida del 2 de enero'],['dinner','Cena del 2 de enero']]},
  {id:'3',label:'3 de enero',short:'ENE',number:'03',meals:[['breakfast','Desayuno de despedida'],['lunch',null],['dinner',null]]},
];
export const COURSES = {breakfast:'Para desayunar',aperitivos:'Aperitivos',primero:'Primero',segundo:'Segundo',postre:'Postre'};
export class InputError extends Error {constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status)=>{throw new InputError(message,status);};
const text=(value,max=180,required=false)=>{if(typeof value!=='string')fail('Revisa los campos de texto.');const v=value.trim();if(v.length>max||required&&!v)fail('Revisa el texto introducido.');return v;};
const count=(value,min=0,max=50)=>{if(!Number.isInteger(value)||value<min||value>max)fail('Revisa las cantidades.');return value;};
export function newGroup(names=[]){
  return {title:'Fin de año en familia',families:Array.from({length:4},(_,i)=>({id:`f${i+1}`,name:text(names[i]??`Familia ${i+1}`,50,true),adults:0,children:0,notes:''})),meals:DAYS.flatMap(d=>d.meals.filter(([,name])=>name).map(([type,name])=>({id:`${d.id}-${type}`,day:d.id,type,name,finalized:false,proposals:[]})))};
}
export function applyAction(state,a,actor,id=()=>crypto.randomUUID()){
  const familyId=actor.admin?(a.asFamily??actor.familyId):actor.familyId;
  if(!state.families.some(f=>f.id===familyId))fail('Selecciona una familia válida.');
  const admin=()=>{if(!actor.admin)fail('Solo la coordinación puede confirmar el menú.',403);};
  if(a.type==='family'){
    const f=state.families.find(f=>f.id===a.familyId)??fail('Familia no encontrada.',404);
    if(!actor.admin&&f.id!==familyId)fail('Puedes editar los datos de tu familia.',403);
    Object.assign(f,{name:text(a.name,50,true),adults:count(a.adults),children:count(a.children),notes:text(a.notes??'',1000)});return state;
  }
  const meal=state.meals.find(x=>x.id===a.mealId)??fail('Ese menú no existe.',404);
  if(a.type==='finalize'){admin();if(!meal.proposals.some(p=>p.confirmed))fail('Elige al menos un plato antes de confirmar el menú.');meal.finalized=!meal.finalized;return state;}
  if(a.type==='add'){
    const valid=meal.type==='breakfast'?['breakfast']:['aperitivos','primero','segundo','postre'];
    if(!valid.includes(a.course))fail('Ese apartado no corresponde al menú.');
    if(meal.proposals.length>=80)fail('Este menú ya tiene muchas propuestas.');
    meal.proposals.push({id:id(),course:a.course,title:text(a.title,120,true),notes:text(a.notes??'',1500),owner:familyId,responsible:a.volunteer?[familyId]:[],rations:null,preparation:'undecided',ingredients:'',status:'pending',votes:[],comments:[],confirmed:false});meal.finalized=false;return state;
  }
  const p=meal.proposals.find(x=>x.id===a.proposalId)??fail('Ese plato ya no está disponible.',404);
  if(a.type==='vote'){p.votes=p.votes.includes(familyId)?p.votes.filter(f=>f!==familyId):[...p.votes,familyId];return state;}
  if(a.type==='comment'){if(p.comments.length>=100)fail('Este plato ya tiene muchos comentarios.');p.comments.push({id:id(),familyId,text:text(a.text,600,true),at:new Date().toISOString()});return state;}
  if(a.type==='confirm'){admin();p.confirmed=!p.confirmed;meal.finalized=false;return state;}
  if(p.owner!==familyId&&!actor.admin&&!p.responsible.includes(familyId))fail('No puedes modificar la propuesta de otra familia.',403);
  if(a.type==='status'){if(!['pending','bought','prepared'].includes(a.status))fail('Estado no válido.');p.status=a.status;return state;}
  if(p.owner!==familyId&&!actor.admin)fail('No puedes modificar la propuesta de otra familia.',403);
  if(a.type==='delete'){meal.proposals=meal.proposals.filter(x=>x.id!==p.id);meal.finalized=false;return state;}
  if(a.type==='edit'){
    if(!Array.isArray(a.responsible)||a.responsible.some(f=>!state.families.some(x=>x.id===f)))fail('Revisa las familias responsables.');
    if(!['undecided','bring','cook'].includes(a.preparation))fail('Revisa cómo se prepara.');
    Object.assign(p,{title:text(a.title,120,true),notes:text(a.notes??'',1500),responsible:[...new Set(a.responsible)],rations:a.rations===null?null:count(a.rations,1,200),preparation:a.preparation,ingredients:text(a.ingredients??'',2000),confirmed:false});meal.finalized=false;return state;
  }
  fail('Acción no reconocida.');
}
