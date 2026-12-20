import {round,number,cleanFoodPreset,unitFactor} from './domain.js';

// Food values require the user's own label or verified source. No fabricated database values.
export const FOOD_PRESETS=Object.freeze([]);
export const NUTRIENT_KEYS=Object.freeze(['calories','carbs','protein','fat']);
// 4.17.0 미량영양소(당류 g·식이섬유 g·포화지방 g·나트륨 mg): 값이 있을 때만 따라간다
export const MICRO_KEYS=Object.freeze(['sugar','fiber','satFat','sodium']);
export function scaleNutrition(perServing,servingQty=1){
 const q=number(servingQty);if(q===null||q<=0)throw Error('섭취량은 0보다 커야 해요.');
 const core=Object.fromEntries(NUTRIENT_KEYS.map(k=>{const n=number(perServing?.[k]);if(n!==null&&n<0)throw Error('영양값은 음수가 될 수 없어요.');return [k,n===null?null:round(n*q)]}));
 for(const k of MICRO_KEYS){const n=number(perServing?.[k]);if(n!==null&&n>=0)core[k]=round(n*q)}
 return core;
}
export function scaleEstimate(estimate,servingQty=1){
 if(!estimate?.estimated)return estimate||null;
 const q=number(servingQty);if(q===null||q<=0)throw Error('추정 영양값의 양을 확인해 주세요.');
 const out={...estimate};
 for(const key of ['calories','carbs','protein','fat'])for(const edge of ['Min','Max']){
  const field=`${key}${edge}`,n=number(estimate[field]);
  out[field]=n===null?null:round(n*q,1);
 }
 return out;
}
// 6.2.0 기록의 양·값을 고치면 추정 범위도 같은 비율로(값만 바뀌고 범위가 남던 것)
export function rescaleEstimate(meal,total){
 const f=Number(total?.calories)/Number(meal?.calories);
 return Number.isFinite(f)&&f>0&&f!==1?scaleEstimate(meal.aiEstimate,f):meal?.aiEstimate;
}
export function toFoodPreset(meal){
 const q=number(meal?.servingQty)??1;if(q<=0)throw Error('섭취량을 확인해 주세요.');
 const factor=unitFactor(q,meal.servingUnit||'회');
 return {name:String(meal.name||'').trim(),servingUnit:String(meal.servingUnit||'회'),aiEstimate:scaleEstimate(meal.aiEstimate,1/factor),aiEvidence:meal.aiEvidence||null,...Object.fromEntries(NUTRIENT_KEYS.map(k=>[k,meal[k]==null?null:round(meal[k]/factor)])),...Object.fromEntries(MICRO_KEYS.filter(k=>meal[k]!=null).map(k=>[k,round(meal[k]/factor)]))};
}
export function recentFoods(meals,limit=12){
 const seen=new Set(),result=[];
 for(const meal of [...(meals||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))){
  if(meal.source==='외식'||meal.once)continue;// 외식 한 끼는 다시 고를 일이 없어 최근·추천에서 뺀다
  const key=String(meal.name||'').trim().toLocaleLowerCase('ko');if(!key||seen.has(key))continue;
  seen.add(key);result.push(toFoodPreset(meal));if(result.length>=limit)break;
 }
 return result;
}
export function upsertFoodPreset(foods,raw){
 const item=cleanFoodPreset(raw),key=`${item.name.toLocaleLowerCase('ko')}|${item.servingUnit.toLocaleLowerCase('ko')}`;
 const current=(foods||[]).find(x=>`${x.name.toLocaleLowerCase('ko')}|${x.servingUnit.toLocaleLowerCase('ko')}`===key);
 if(current)item.id=current.id;
 return [...(foods||[]).filter(x=>x.id!==item.id),item];
}
export function searchFoods(foods,query=''){
 const q=String(query).trim().toLocaleLowerCase('ko');return (foods||[]).filter(x=>!q||x.name.toLocaleLowerCase('ko').includes(q));
}
