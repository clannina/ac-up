// Quantità riconosciute conservate senza indovinare i valori mancanti.
const units = {g:"g",gr:"g",kg:"kg",ml:"ml",l:"l",cl:"cl",pz:"pz",pezzi:"pz",pezzo:"pz",cucchiaio:"cucchiaio",cucchiai:"cucchiaio",cucchiaino:"cucchiaino",cucchiaini:"cucchiaino",pizzico:"pizzico",pizzichi:"pizzico"};
function numberValue(value) {
  const part=value.replace(",",".");
  if(part.includes("/")){const [a,b]=part.split("/").map(Number);return b? a/b:NaN;}
  return Number(part);
}
export function parseIngredientLines(text) {
  return String(text||"").split(/\r?\n/).map(line=>line.trim().replace(/^[-•*]\s*/,"")).filter(Boolean).map(line=>{
    const match=line.match(/^(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)\s+(.+)$/);
    if(!match) return {name:line,quantity:null,unit:"",raw:line};
    const amount=numberValue(match[1].replace(/\s/g,""));
    let rest=match[2].trim();
    const [first,...words]=rest.split(/\s+/);
    let unit=units[first.toLowerCase()]||"pz";
    let name=units[first.toLowerCase()]?words.join(" ").replace(/^di\s+/i,""):rest;
    if(!name||!Number.isFinite(amount)||amount<=0||/^(?:[-–]|e\s+mezzo|a\s+mezzo|\/)/i.test(rest))return {name:line,quantity:null,unit:"",raw:line};
    if(unit==="kg"){unit="g";return {name,quantity:amount*1000,unit,raw:line};}
    if(unit==="l"){unit="ml";return {name,quantity:amount*1000,unit,raw:line};}
    if(unit==="cl"){unit="ml";return {name,quantity:amount*10,unit,raw:line};}
    return {name,quantity:amount,unit,raw:line};
  });
}
export function cleanLink(value) {
  try { const u=new URL(String(value||"").trim());return u.protocol==="https:"&&!u.username&&!u.password?u.href:""; } catch {return "";}
}
export function portionRatio(base,selected) {
  const b=Number(base),s=Number(selected);return Number.isFinite(b)&&b>0&&Number.isFinite(s)&&s>0?s/b:1;
}
export function formatAmount(quantity,unit) {
  if(quantity==null)return "q.tà non indicata";
  const n=Number(quantity);if(!Number.isFinite(n))return "q.tà non indicata";
  if(unit==="g"&&n>=1000)return (Math.round(n/10)/100).toLocaleString("it-IT")+" kg";
  if(unit==="ml"&&n>=1000)return (Math.round(n/10)/100).toLocaleString("it-IT")+" l";
  return (Math.round(n*100)/100).toLocaleString("it-IT")+(unit?" "+unit:"");
}
export function buildShoppingItems(plan, links) {
  const ratios = new Map(), personal=new Map(), totals=new Map();
  for(const p of plan||[]) {
    const id=String(p.recipe_id); const r=p.recipes;
    if(!p.recipe_id)continue;
    const ratio=portionRatio(r?.servings,p.servings_override);
    ratios.set(id,(ratios.get(id)||0)+ratio);
    if(r?.owner_id&&Array.isArray(r.personal_ingredients))personal.set(id,r.personal_ingredients);
  }
  function add(name,category,quantity,unit,sourceKey=""){
    if(!name)return; const key=[name.trim().toLocaleLowerCase("it-IT"),unit,category,quantity==null?sourceKey:""].join("|");
    const amount=quantity==null?null:Number(quantity);
    if(amount!==null&&!Number.isFinite(amount))return;
    if(totals.has(key)&&amount!==null)totals.get(key).quantity+=amount;
    else if(!totals.has(key))totals.set(key,{key,name,category,quantity:amount,unit});
  }
  for(const row of links||[]) {
    if(personal.has(String(row.recipe_id)))continue;
    add(row.ingredients?.name,row.ingredients?.supermarket_category||"Dispensa",Number(row.grams)*(ratios.get(String(row.recipe_id))||0),"g");
  }
  for(const [id,ingredients] of personal)for(const item of ingredients){
    add(item.name,"Ricette personali",item.quantity==null?null:Number(item.quantity)*(ratios.get(id)||0),item.unit||"",id);
  }
  return [...totals.values()];
}

// Estrae solo sezioni esplicitamente marcate in un testo già ricevuto.
// La bozza resta modificabile e non viene salvata automaticamente.
export function splitRecipeCaption(text) {
  const lines=String(text||"").split(/\r?\n/);const ingredients=[],steps=[];let section="";
  for(const raw of lines){
    const line=raw.trim(); if(!line)continue;
    const ingredientHeading=line.match(/^(?:[\s🥣📝🍴]*)ingredienti\s*[:：]?\s*(.*)$/i);
    const stepHeading=line.match(/^(?:[\s🥣📝🍴]*)(?:procedimento|preparazione|istruzioni)\s*[:：]?\s*(.*)$/i);
    if(ingredientHeading){section="ingredients";if(ingredientHeading[1])ingredients.push(ingredientHeading[1]);continue;}
    if(stepHeading){section="steps";if(stepHeading[1])steps.push(stepHeading[1]);continue;}
    if(/^https?:\/\/|^#|^@/.test(line))continue;
    if(section==="ingredients")ingredients.push(line);
    if(section==="steps")steps.push(line);
  }
  return {ingredients:ingredients.join("\n"),steps:steps.join("\n")};
}
