const normal=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const recipes=[
  [/\btortilla (?:de patatas?|espanola)\b/,['Patatas','Huevos','Aceite de oliva']],
  [/\bpollo al horno\b/,['Pollo','Aceite de oliva']],
  [/\bcrema de calabacin\b/,['Calabacín','Patatas','Cebolla','Caldo de verduras']],
  [/\bcrema de verduras\b/,['Verduras para la crema','Patatas','Caldo de verduras']],
  [/\bensalada de tomate\b/,['Tomates','Aceite de oliva']],
  [/\bensalada mixta\b/,['Lechuga','Tomates','Cebolla']],
  [/\bgazpacho\b/,['Tomates','Pepino','Pimiento','Ajo','Aceite de oliva','Vinagre']],
  [/\bsalmorejo\b/,['Tomates','Pan','Ajo','Aceite de oliva']],
  [/\bsopa de fideos\b/,['Fideos','Caldo']],
  [/\barroz con pollo\b/,['Arroz','Pollo']],
  [/\blentejas con verduras\b/,['Lentejas','Zanahorias','Cebolla','Pimiento']],
  [/\bhummus\b/,['Hummus']],
  [/\bcroquetas\b/,['Croquetas']],
  [/\bpizzas? (?:caseras?|variadas?)\b/,['Bases de pizza','Tomate para pizza','Queso para pizza']],
  [/\bsandwich(?:es)?\b/,['Pan de molde']],
  [/\btostadas?\b/,['Pan']],
];
const products=[
  ['Leche sin lactosa','leche sin lactosa'],['Pan sin gluten','pan sin gluten'],['Patatas fritas','patatas fritas'],
  ['Fruta','fruta(?: de temporada)?'],['Frutos secos','frutos secos'],['Aceite de oliva','aceite(?: de oliva)?'],
  ['Pan de molde','pan de molde'],['Caldo de verduras','caldo de verduras'],['Caldo','caldo'],
  ['Patatas','patatas?'],['Tomates','tomates?'],['Huevos','huevos?'],['Cebolla','cebollas?'],
  ['Zanahorias','zanahorias?'],['Calabacín','calabacin(?:es)?'],['Pimiento','pimientos?'],['Pepino','pepinos?'],
  ['Lechuga','lechuga'],['Ajo','ajos?'],['Champiñones','champinones?'],['Verduras','verduras'],
  ['Pollo','pollo'],['Carne picada','carne picada'],['Ternera','ternera'],['Cerdo','cerdo'],
  ['Jamón','jamon'],['Chorizo','chorizo'],['Bacon','bacon|beicon'],['Queso fresco','queso fresco'],['Queso','queso'],
  ['Langostinos','langostinos?'],['Gambas','gambas?'],['Atún','atun'],['Salmón','salmon'],['Merluza','merluza'],['Pulpo','pulpo'],['Bacalao','bacalao'],
  ['Arroz','arroz'],['Pasta','pasta|macarrones|espaguetis'],['Fideos','fideos'],['Lentejas','lentejas'],['Garbanzos','garbanzos'],
  ['Aceitunas','aceitunas|olivas'],['Pan','pan'],['Tostas','tostas'],['Café','cafe'],['Leche','leche'],['Cacao','cacao'],
  ['Mermelada','mermelada'],['Mantequilla','mantequilla'],['Yogures','yogur(?:es)?'],['Bollería','bolleria'],
  ['Turrones','turron(?:es)?'],['Dulces navideños','dulces navidenos'],['Uvas','uvas'],['Manzanas','manzanas?'],['Plátanos','platanos?'],['Naranjas','naranjas?'],
  ['Agua','agua'],['Vino tinto','vino tinto'],['Vino blanco','vino blanco'],['Vino','vino'],['Cerveza','cerveza'],['Cava','cava'],['Sidra','sidra'],['Refrescos','refrescos'],['Zumos','zumos?'],
  ['Sal','sal'],['Vinagre','vinagre'],['Azúcar','azucar'],
];

// Suggestions use dish names, never infer portions or treat an unknown recipe as complete.
export function ingredientsForDish(text){
  const name=normal(text),suggestions=new Set(),recipe=recipes.find(([pattern])=>pattern.test(name));
  if(recipe)recipe[1].forEach(product=>suggestions.add(product));
  let remainder=recipe?name.replace(recipe[0],' '):name;
  const negatives=[...name.matchAll(/\bsin\s+([^,;.]+)/g)].map(match=>match[1]);
  remainder=remainder.replace(/\bsin\s+[^,;.]+/g,'');
  for(const [product,pattern] of products){
    const re=new RegExp(`\\b(?:${pattern})\\b`,'g');
    if(re.test(remainder)){suggestions.add(product);remainder=remainder.replace(re,' ');}
    if(negatives.some(value=>new RegExp(`\\b(?:${pattern})\\b`).test(value)))suggestions.delete(product);
  }
  if(suggestions.has('Leche sin lactosa'))suggestions.delete('Leche');
  if(suggestions.has('Pan sin gluten')||suggestions.has('Pan de molde'))suggestions.delete('Pan');
  const leftover=remainder.replace(/\b(?:y|o|con|de|del|al|la|el|las|los|para|a|un|una|unos|unas|calientes?|fresco|fresca|casero|casera|variados?|variadas?|tostado|tostadas?|horno|temporada)\b/g,'').replace(/[^a-z]/g,'');
  if(/\bleche sin lactosa\b/.test(name)){suggestions.delete('Leche');suggestions.add('Leche sin lactosa');}
  if(/\bpan sin gluten\b/.test(name)){suggestions.delete('Pan');suggestions.add('Pan sin gluten');}
  const needsReview=!suggestions.size||!!leftover||/\bpizzas?\b/.test(name);
  return {products:[...suggestions].sort((a,b)=>a.localeCompare(b,'es')),needsReview};
}

export function courseWinners(meal,course){
  const unique=new Map();
  for(const family of meal.families)for(const item of family.items[course]??[]){
    if(item.excluded||item.votes<=0||!normal(item.text))continue;
    const key=normal(item.text),previous=unique.get(key);
    if(!previous||item.votes>previous.votes)unique.set(key,item);
  }
  const all=[...unique.values()],maximum=Math.max(0,...all.map(item=>item.votes));
  return all.filter(item=>item.votes===maximum).sort((a,b)=>a.text.localeCompare(b.text,'es'));
}

export function shoppingDays(meals,days,choices={}){
  return days.map(day=>{
    const groceries=new Map(),dishes=[],ties=[],review=[];
    let hasVotes=false;
    for(const meal of meals.filter(meal=>meal.day===day.id))for(const course of meal.type==='breakfast'?['breakfast']:['aperitivos','primero','segundo','postre','maridajes']){
      const winners=courseWinners(meal,course);if(!winners.length)continue;hasVotes=true;
      const key=`${meal.id}:${course}`,selected=winners.length===1?winners[0]:winners.find(item=>normal(item.text)===choices[key]);
      if(winners.length>1)ties.push({key,mealId:meal.id,type:meal.type,course,winners,selected:!!selected});
      if(!selected)continue;
      const dish={text:selected.text,type:meal.type,course,votes:selected.votes};dishes.push(dish);
      const ingredients=ingredientsForDish(selected.text);
      if(ingredients.needsReview)review.push(dish);
      for(const name of ingredients.products){
        const productKey=normal(name),entry=groceries.get(productKey)??{name,dishes:[]};
        if(!entry.dishes.includes(dish.text))entry.dishes.push(dish.text);
        groceries.set(productKey,entry);
      }
    }
    return {...day,products:[...groceries.values()].sort((a,b)=>a.name.localeCompare(b.name,'es')),dishes,ties,review,hasVotes};
  });
}

export const shoppingChoice=value=>normal(value);
