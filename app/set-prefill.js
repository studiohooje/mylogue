// 5.1.0 미리 채우기 두 갈래(대표님 2026-11-26)
// - 일반 세트: 그 머신(프리웨이트는 기준 운동)에서 '웜업이 아닌' 마지막 세트의 중량·횟수
// - 웜업을 켜면: 그 머신에서 마지막 '웜업' 세트의 중량·횟수
// - 그날 첫 세트는 지난 기록, 그다음부터는 방금 한 세트
// - 단위: 그 머신(프리웨이트는 기준 운동)에서 마지막에 쓴 단위
import {isBlankSet} from './domain.js';
export const isWarm=x=>x?.type==='웜업';
export const unitKey=s=>s.machineId?`m:${s.machineId}`:`e:${s.exerciseId}`;
export const rememberedUnit=(db,s)=>(db?.settings?.unitMemory||{})[unitKey(s)]||'';
// 2026-11-28 대표님: 한쪽씩·양쪽 함께·번갈아는 무게를 따로 기억(한쪽씩 25kg 하다가 양쪽 60kg이 뜨던 문제)
// 순서: 오늘 같은 방식 → 지난 기록 같은 방식 → (같은 방식 기록이 아예 없을 때만) 오늘·지난 기록의 다른 방식
export const sideOf=x=>x?.side||'both';
/* 5.17.0 머신·케이블 방식(그립·각도 등): 방식마다 무게를 따로 기억한다.
   지금 방식 = 이번 운동에서 고른 것 → 오늘 그 종목·머신의 마지막 세트 → 지난 기록에서 그 종목·머신으로 마지막에 한 방식 */
export const variantKey=s=>`${s.exerciseId||''}|${s.machineId||''}`;
export function variantNow(s,db){
 if(!s?.exerciseId)return '';
 if(s.editIndex>=0&&s.editVariant!==undefined)return s.editVariant||''; /* 2026-12-14 이미 한 세트를 고치는 중이면 그 세트의 방식 */
 const k=variantKey(s);if(s.variants&&k in s.variants)return s.variants[k]||'';
 const t=[...(s.sets||[])].reverse().find(x=>x.exerciseId===s.exerciseId&&(x.machineId||'')===(s.machineId||'')&&!x.timed);if(t)return t.variant||'';
 const ws=[...(db?.workouts||[])].filter(w=>!w.planned&&!w.rest&&w.id!==s.workoutId).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.loggedAt||'').localeCompare(String(a.loggedAt||'')));
 for(const w of ws)for(const e of w.exercises||[])if(e.exerciseId===s.exerciseId&&(e.machineId||'')===(s.machineId||''))return e.variant||'';
 return '';
}
export function prefillFor(s,db,{warm=false,lastSession,machineUnit='',side=s.side||'both'}={}){
 const v=variantNow(s,db),here=(s.sets||[]).filter(x=>x.exerciseId===s.exerciseId&&x.machineId===s.machineId&&!x.timed&&!isBlankSet(x)&&(x.variant||'')===v);
 const past=(lastSession?.(db,s)?.sets||[]).filter(x=>x.completed!==false);
 const find=(list,same)=>[...list].reverse().find(x=>isWarm(x)===warm&&(!same||sideOf(x)===side));
 for(const same of [true,false]){
  const today=find(here,same);
  if(today)return {weight:today.weight,reps:today.reps,unit:today.unit,from:'today',sameSide:same};
  const p=find(past,same);
  if(p)return {weight:p.weight,reps:p.reps,unit:p.unit||rememberedUnit(db,s)||machineUnit||'kg',from:'past',sameSide:same};
 }
 // 웜업 기록이 없으면 일반 세트 값을 그대로(웜업은 직접 낮춰서), 아무 기록도 없으면 단위만
 if(warm){const any=[...here].reverse().find(x=>sideOf(x)===side)||[...past].reverse().find(x=>sideOf(x)===side)||[...here].reverse()[0]||[...past].reverse()[0];if(any)return {weight:any.weight,reps:any.reps,unit:any.unit,from:'fallback'}}
 return {weight:null,reps:null,unit:rememberedUnit(db,s)||machineUnit||'kg',from:'none'};
}
export const withUnitMemory=(db,s,unit)=>unit&&['kg','lb','level'].includes(unit)?{...db,settings:{...db.settings,unitMemory:{...(db.settings?.unitMemory||{}),[unitKey(s)]:unit}}}:db;
// 5.13.38 대표님: kg·lb·단계(핀)는 환산하지 말고 단위마다 따로 기억 — 그 머신(프리웨이트는 그 운동)에서 그 단위로 마지막에 쓴 무게.
// 순서: 오늘 이번 운동의 세트 → 지난 기록(최근 것부터). 웜업 여부·방식(한쪽씩 등)이 같은 것을 먼저, 없으면 아무 것이나. 없으면 null(그때만 환산).
export function lastInUnit(db, s, unit, {warm = false, side = s.side || 'both'} = {}){
  const v = variantNow(s, db), same = x => x.exerciseId === s.exerciseId && (x.machineId || '') === (s.machineId || '') && (x.variant || '') === v;
  const ok = x => x.completed !== false && Number(x.weight) > 0 && (x.unit || 'kg') === unit;
  const here = (s.sets || []).filter(x => same(x) && !x.timed && ok(x));
  const past = [];
  for(const w of [...(db.workouts || [])].filter(w => !w.planned && !w.rest && w.id !== s.workoutId).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.loggedAt || '').localeCompare(String(a.loggedAt || ''))))
    for(const e of w.exercises || []) if(e.exerciseId === s.exerciseId && (e.machineId || '') === (s.machineId || '') && (e.variant || '') === v) for(const x of [...(e.sets || [])].reverse()) if(ok(x)) past.push({...x, side: x.side || e.side});
  const pick = list => [...list].reverse().find(x => isWarm(x) === warm && sideOf(x) === side) || [...list].reverse().find(x => isWarm(x) === warm) || [...list].reverse()[0];
  const hit = here.length ? pick(here) : null;
  if(hit) return {weight: hit.weight, reps: hit.reps};
  const p = past.find(x => isWarm(x) === warm && sideOf(x) === side) || past.find(x => isWarm(x) === warm) || past[0];
  return p ? {weight: p.weight, reps: p.reps} : null;
}
