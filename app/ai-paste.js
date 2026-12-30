import {dayOf, atOf} from './day-reset.js';
import {scanHTML} from './scan-fx.js';
// 3.16.0 AI 입력(붙여넣기): ChatGPT·Gemini·Claude 등 어떤 AI든 아래 지시문을 한 번 주면, 말로 한 기록을 '마이로그 코드'로 답한다.
// 사용자는 그 답을 복사(또는 Android 공유)해 마이로그 'AI 입력'에 붙여넣고, 초안은 AI 검토함으로 간다(확정은 사람이).
// 해석은 너그럽게: 코드 블록·앞뒤 설명·둥근 따옴표·끝 쉼표·한글 키 이름을 받아 준다. 값을 지어내지 않고 모르는 값은 비운다.
import {cleanMeal, cleanWorkout, cleanBody} from './domain.js';
import {foodIssue} from './food-check.js';
import {findExercise, resolveExercise} from './catalog.js';
import {GENERIC_MACHINES, BUILTIN_BRANDS, wantBrands} from './machines-catalog.js';

import {AI_PROMPT} from './ai-prompt.js';
export {AI_PROMPT};

/* 5.18.23 대표님: 하루가 바뀌는 시각(기본 새벽 4시) 전은 전날. AI는 실제 달력 날짜·시각을 쓰고, 앱이 그 시각이 속한 날로 바꾼다 */
const today = () => dayOf();
const whenOf = (r, time) => { const at = dateOk(r.date) && time ? new Date(`${r.date}T${time}:00`) : atOf(dateOk(r.date) ? r.date : today(), time || '12:00'); return {at, date: dateOk(r.date) && !time ? r.date : dayOf(at) || today()}; };
const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };
// 4.25.0 숫자는 처음 나오는 수 하나만 읽는다. 예전엔 글자를 모두 빼고 숫자를 이어 붙여 "1팩(100g)" → 1100, "300~400" → 300400이 됐다.
// "1/2"(분수)·"반"·"한/두/세"도 받는다. "한 팩 반" → 1.5.
const KO_NUM = [[/^(한|하나)/, 1], [/^(두|둘)/, 2], [/^(세|셋)/, 3], [/^(네|넷)/, 4], [/^다섯/, 5]];
export const num = v => {
 if(v==null || v==='') return null;
 if(typeof v==='number') return Number.isFinite(v) ? v : null;
 const s = String(v).replace(/,/g,'').trim();
 const fr = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
 if(fr) return Number(fr[2]) ? Number(fr[1])/Number(fr[2]) : null;
 const m = s.match(/-?\d+(?:\.\d+)?/);
 let n = m ? Number(m[0]) : (KO_NUM.find(([re]) => re.test(s))?.[1] ?? (/^반/.test(s) ? 0.5 : null));
 if(n!=null && n>=1 && /\S\s*반$/.test(s)) n += 0.5;
 return Number.isFinite(n) ? n : null;
};
// 양 칸에 단위가 붙어 오면("2팩", "1 공기") 단위 칸이 비었을 때 그 단위를 쓴다.
export const unitFromQty = v => { const m = String(v??'').trim().match(/^[\d.\/\s]*(?:한|하나|두|둘|세|셋|네|넷|다섯|반)?\s*([가-힣a-zA-Zℓ]+)/); return m && !/^반$/.test(m[1]) ? m[1].replace(/반$/,'') : ''; };
const pick = (o, ...keys) => { for(const k of keys) if(o && o[k]!=null && o[k]!=='') return o[k]; return undefined; };
const norm = t => String(t||'').normalize('NFKC').toLocaleLowerCase('ko').replace(/[\s·()\-_/.,°도]/g,'');
const dateOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v||''));
const timeOk = v => /^\d{1,2}:\d{2}$/.test(String(v||''));
const hm = v => timeOk(v) ? String(v).padStart(5,'0') : null;

// 붙여넣은 글에서 마이로그 코드(JSON)를 찾아낸다.
export function extractCode(text){
 const raw = String(text||'').normalize('NFKC').replace(/[“”„]/g,'"').replace(/[‘’]/g,"'");
 const blocks = [...raw.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)].map(m => m[1]);
 const candidates = blocks.length ? blocks : [raw];
 for(const c of candidates){
  const s = c.indexOf('{'), a = c.indexOf('['), start = s<0 ? a : a<0 ? s : Math.min(s, a);
  if(start<0) continue;
  const end = Math.max(c.lastIndexOf('}'), c.lastIndexOf(']'));
  if(end<=start) continue;
  const body = c.slice(start, end+1).replace(/,\s*([}\]])/g, '$1');
  try{ return JSON.parse(body); }catch{ /* 다음 후보 */ }
 }
 throw Error('AI 답에서 마이로그 코드를 찾지 못했어요. AI 답의 코드 블록을 통째로 복사해 붙여넣어 주세요.');
}

const TYPE = {rest:'rest', 휴식:'rest', '의도적 휴식':'rest', 쉼:'rest', meal:'meal', 식사:'meal', 식단:'meal', food:'meal', workout:'workout', 운동:'workout', exercise:'workout', body:'body', 몸:'body', 수치:'body', 체중:'body', 인바디:'body', inbody:'body'};
const machinesAll = () => { wantBrands(); return [...GENERIC_MACHINES, ...BUILTIN_BRANDS]; };
// 사용자가 말한 머신 이름을 앱의 머신 종류·제조사 모델에 맞춘다(모르면 비워 두고 검토함에서 고른다).
export function matchMachine(name, exercise, ctx = {}){
 const q = norm(name); if(!q) return null;
 /* 5.13.23 내가 헬스장에 등록한 머신부터(그 헬스장 먼저) */
 const mine = (ctx.db?.machines||[]).filter(m => [m.name, ...(m.aliases||[]), m.model!=='모름'?m.model:''].map(norm).filter(Boolean).some(n => n===q || (q.length>=3 && (n.includes(q) || q.includes(n)))));
 const mineHere = mine.filter(m => !ctx.gym || m.location===ctx.gym), pickMine = (mineHere.length ? mineHere : mine).sort((a, b) => (exercise && b.exerciseId===exercise.id) - (exercise && a.exerciseId===exercise.id))[0];
 if(pickMine) return {id:pickMine.id, name:pickMine.name, unit:pickMine.unit, primaryMuscleIds:[], secondaryMuscleIds:[], mine:true};
 const names = m => [m.name, ...(m.aliases||[]), m.model||'', m.manufacturer&&m.model?`${m.manufacturer} ${m.model}`:''].map(norm).filter(Boolean); /* 2026-11-27 보이는 이름이 한글(영문)이 되어도 영문 원래 이름으로 찾는다 */
 const MACHINES = machinesAll(), exact = MACHINES.find(m => names(m).includes(q));
 if(exact) return exact;
 const hits = MACHINES.filter(m => names(m).some(n => n.includes(q) || q.includes(n)));
 const same = exercise ? hits.filter(m => findExercise(m.exercise)?.id===exercise.id) : hits;
 /* 2026-11-27 한글 모델 이름이 생겨 '레그프레스'처럼 짧은 말이 여러 제조사에 걸리면 일반 머신 하나를 고른다 */const gen = (same.length ? same : hits).filter(m => m.generic);
 return (same.length===1 ? same[0] : hits.length===1 ? hits[0] : gen.length===1 ? gen[0] : null);
}

/* 5.13.23 대표님: 이미 등록한 내 음식·운동에 맞추기(AI가 다르게 적어도 앱이 다시 맞춤). 이름은 띄어쓰기·기호를 빼고, 브랜드 표기(" · 브랜드")가 있으면 빼고도 비교 */
const baseName = n => norm(String(n||'').replace(/\s*·.*$/, ''));
function myFoodIndex(db){
 if(!db) return null; const m = new Map(), put = (k, v) => { if(k && !m.has(k)) m.set(k, v); };
 for(const f of db.foods||[]) if(f && f.name){ const v = {name:f.name, unit:f.servingUnit, qty:/^(g|ml)$/i.test(f.servingUnit||'') ? 100 : 1, unitGrams:f.unitGrams, kcal:f.calories, carbs:f.carbs, protein:f.protein, fat:f.fat, sodium:f.sodium}; put(norm(f.name), v); put(baseName(f.name), v); }
 for(const x of [...(db.meals||[])].filter(x => !x.planned).sort((a, b) => String(b.date).localeCompare(String(a.date)))) if(x.name && Number(x.servingQty) > 0){ const v = {name:x.name, unit:x.servingUnit, qty:Number(x.servingQty), unitGrams:x.unitGrams, kcal:x.calories, carbs:x.carbs, protein:x.protein, fat:x.fat, sodium:x.sodium, past:/^ai/.test(x.source||'')}; put(norm(x.name), v); put(baseName(x.name), v); }
 return m;
}
function applyMyFood(item, idx){
 const hit = idx && (idx.get(norm(item.name)) || idx.get(baseName(item.name))); if(!hit) return item;
 const out = {...item, name:hit.name};
 const same = String(hit.unit||'').toLowerCase() === String(item.servingUnit||'').toLowerCase();
 if(same && hit.qty > 0 && hit.kcal != null){ const f = (Number(item.servingQty)||1) / hit.qty, r = v => v == null ? null : Math.round(v * f * 10) / 10; Object.assign(out, {calories:r(hit.kcal), carbs:r(hit.carbs), protein:r(hit.protein), fat:r(hit.fat), ...(hit.sodium != null ? {sodium:r(hit.sodium)} : {}), ...(Number(hit.unitGrams) > 0 && !/^(g|ml)$/i.test(hit.unit||'') ? {unitGrams:hit.unitGrams} : {})}); delete out.aiEstimate; out.fromMine = true; if(hit.past) out.minePast = true;/* 6.18.0 예전에 AI가 어림한 기록 값은 음식 DB 값이 있으면 그쪽이 먼저 */ if(item.calories != null) out.aiVals = {calories:item.calories, carbs:item.carbs, protein:item.protein, fat:item.fat}; } /* 6.6.0 저장한 식사 고치기에서 AI가 고친 값으로 되돌릴 수 있게 잠깐 남김 */
 return out;
}
function myExerciseIndex(db){ const m = new Map(); for(const w of [...(db?.workouts||[])].sort((a, b) => String(b.date).localeCompare(String(a.date)))) for(const e of w.exercises||[]) if(e.name && e.exerciseId && !m.has(norm(e.name))) m.set(norm(e.name), {name:e.name, id:e.exerciseId, part:e.part, kind:e.kind}); return m; }
const LEVEL_UNIT = /단계|level|핀|pin|^단$/i;
function mealDraft(r, said, ctx = {}){
 const time = hm(r.time) || nowHM(), {at, date} = whenOf({...r, date: dateOk(r.date) ? r.date : ''}, hm(r.time) ? time : '');
 const items = (pick(r, 'items', 'foods', '음식') || []).map(it => {
  const est = it.estimate || it.aiEstimate || null;
  const range = k => Array.isArray(est?.[k]) ? est[k].map(num) : [num(est?.[`${k}Min`]), num(est?.[`${k}Max`])];
  const [kMin, kMax] = est ? range('kcal').some(v => v!=null) ? range('kcal') : range('calories') : [null, null];
  const aiEstimate = est ? {estimated:true, caloriesMin:kMin, caloriesMax:kMax, carbsMin:range('carbs')[0], carbsMax:range('carbs')[1], proteinMin:range('protein')[0], proteinMax:range('protein')[1], fatMin:range('fat')[0], fatMax:range('fat')[1], basis:String(est.basis||'AI 추정').slice(0,160)} : null;
  const qRaw = pick(it, 'qty', 'servingQty', 'amount', '양'), unit = String(pick(it, 'unit', 'servingUnit', '단위')||'').trim() || unitFromQty(qRaw) || '회', grams = num(pick(it, 'grams', 'unitGrams', '무게'));
  const item = {date, slot:String(r.slot||'식사'), loggedAt:(hm(r.time) ? at : atOf(date, time)).toISOString(), name:String(pick(it, 'name', '이름')||'').trim(), servingQty:num(qRaw)??1, servingUnit:unit, ...(grams>0 && !/^(g|ml|그램|kg)$/i.test(unit) ? {unitGrams:grams} : {}), calories:num(pick(it, 'kcal', 'calories', '칼로리')), carbs:num(pick(it, 'carbs', 'carb', '탄수화물')), protein:num(pick(it, 'protein', '단백질')), fat:num(pick(it, 'fat', '지방'))};
  if(aiEstimate) item.aiEstimate = aiEstimate;
  const fixed = applyMyFood(item, ctx.foods);
  cleanMeal(fixed);
  /* 5.18.21 대표님: 나눠 먹은 음식(share=인원)·내가 고른 술·음료(mine)·사진만으로 모르는 것의 선택지(options+pick, 값은 내 몫 기준) */
  const share = Math.round(num(it.share) ?? 0); if(share >= 2 && share <= 20){ fixed.share = share; fixed.note = `${share}명이서 나눔`; }
  if(it.mine === true) fixed.mine = true;
  /* 6.18.0 가장 가까운 흔한 음식(near)·양이나 종류를 모름(ask)·사용자가 양을 말함(said) — 값은 앱이 음식 DB에서 찾는다 */
  const near = String(it.near ?? '').trim().slice(0, 20); if(near) fixed.near = near; if(typeof it.ask === 'boolean') fixed.ask = it.ask; if(it.said === true) fixed.qtySaid = true;
  const opts = (Array.isArray(it.options) ? it.options : []).slice(0, 4).map(o => ({label:String(o?.label||'').trim().slice(0, 12), calories:num(o?.kcal ?? o?.calories), carbs:num(o?.carbs), protein:num(o?.protein), fat:num(o?.fat)})).filter(o => o.label && o.calories != null && o.calories >= 0);
  /* 6.9.0 사진 이름표: 음식 위치(spot [x,y,사진 번호], 0~100%)와 헷갈릴 만한 다른 이름(alts). 저장 기록에는 안 들어감(cleanMeal이 거름) */
  const sp = Array.isArray(it.spot) ? it.spot.map(Number) : [];
  if(sp.length >= 2 && sp.slice(0, 2).every(v => Number.isFinite(v) && v >= 0 && v <= 100)) fixed.spot = [Math.round(sp[0]), Math.round(sp[1]), Math.max(1, Math.min(8, Math.round(Number(it.photo) || sp[2] || 1)))];
  /* 6.9.1 대표님: 음식 DB에 없어도 AI 추정값으로 바로 바꿀 수 있게 후보마다 값(이름만 온 예전 답은 값 없이 → 누르면 찾기) */
  const alts = (Array.isArray(it.alts) ? it.alts : []).map(a => { const o = a && typeof a === 'object' ? a : {name:a}, name = String(o.name ?? '').trim().slice(0, 16), kcal = num(o.kcal ?? o.calories); return kcal != null && kcal >= 0 ? {name, calories:kcal, carbs:num(o.carbs), protein:num(o.protein), fat:num(o.fat)} : {name}; }).filter(a => a.name && a.name !== fixed.name).slice(0, 2);
  if(alts.length) fixed.alts = alts;
  if(opts.length >= 2){ fixed.options = opts; const pk = String(it.pick||'').trim(); fixed.pick = opts.some(o => o.label === pk) ? pk : ''; }
  return fixed;
 });
 if(!items.length) throw Error('식사 기록에 음식이 없어요.');
 return {type:'meal', parsedData:{items}, summary:`${date} ${time} ${items.map(i => i.name).join(', ')}`};
}

function workoutDraft(r, ctx = {}){
 const time = hm(r.time), {date} = whenOf(r, time), gymName = String(r.gym||r.gymName||'');
 const exercises = (pick(r, 'exercises', '운동') || []).map(e => {
  const name = String(pick(e, 'name', '이름')||'').trim(), my = ctx.exercises?.get(norm(name)), known = my ? {name:my.name, id:my.id, part:my.part, kind:my.kind, ...(findExercise(my.name)||resolveExercise(my.name)||{}), name:my.name, id:my.id} : (findExercise(name) || resolveExercise(name));
  const minutes = num(pick(e, 'minutes', 'durationMin', '분')), km = num(pick(e, 'km', 'distanceKm'));
  if(known?.kind==='cardio' || (minutes!=null || km!=null) && !e.sets) return {name:known?.name||name, exerciseId:known?.id||null, part:known?.part||'유산소', kind:'cardio', durationMin:minutes, distanceKm:km, sets:[]};
  let sets = pick(e, 'sets', '세트');
  if(!Array.isArray(sets)){ const n = Math.max(1, Math.min(20, num(sets)||1)); sets = Array.from({length:n}, () => ({weight:pick(e, 'weight', '무게'), unit:pick(e, 'unit', '단위'), reps:pick(e, 'reps', '횟수'), warm:e.warm, side:e.side})); }
  /* 5.13.23 한글 키(무게·단위·횟수·웜업·방식)도 */sets = sets.map(x => ({...x, weight:pick(x, 'weight', '무게'), unit:pick(x, 'unit', '단위'), reps:pick(x, 'reps', '횟수'), warm:x.warm===true || x.웜업===true, side:pick(x, 'side', '방식')}));
  const machine = matchMachine(pick(e, 'machine', '머신'), known, {db:ctx.db, gym:gymName||ctx.gym});
  const clean = sets.map(s => { const lb = num(s.lb), kg = num(s.kg), lv = num(pick(s, 'level', 'pin', '단계', '핀')); const u0 = String(s.unit||e.unit||machine?.unit||'kg'); const unit = lv!=null || LEVEL_UNIT.test(u0) ? 'level' : lb!=null ? 'lb' : kg!=null ? 'kg' : (u0.toLowerCase().includes('lb') ? 'lb' : 'kg'); const weight = lv ?? lb ?? kg ?? num(s.weight) ?? 0; return {weight, originalWeight:weight, unit, originalUnit:unit, reps:Math.round(num(s.reps)??0), type:s.warm===true || /웜업|warm/i.test(String(s.type||'')) ? '웜업' : '본세트', .../* 5.13.23 한쪽씩·번갈아 */(sd => sd ? {side:sd} : {})(/^(single|한쪽|한쪽씩|외팔|원암|원레그)$/i.test(String(s.side||e.side||'')) ? 'single' : /^(alt|alternate|번갈아|교대)$/i.test(String(s.side||e.side||'')) ? 'alt' : ''), completed:true, completedAt:time ? (dateOk(r.date) ? new Date(`${r.date}T${time}:00`) : atOf(date, time)).toISOString() : ''}; });
  const ex = {name:known?.name||name, exerciseId:known?.id||null, part:known?.part||String(e.part||'기타'), machineId:machine?.id||null, sets:clean};
  if(known?.weightBasis==='per-hand'){ ex.weightBasis = 'per-hand'; ex.handCount = known.handCount||2; }
  if(machine?.sided==='iso'){ ex.weightBasis = 'per-hand'; ex.handCount = 2; }
  if(machine?.primaryMuscleIds?.length && (!known || machine.primaryMuscleIds.some(m => known.primaryMuscleIds.includes(m)))){ ex.primaryMuscleIds = [...machine.primaryMuscleIds]; ex.secondaryMuscleIds = [...machine.secondaryMuscleIds]; }
  if(!machine && e.machine) ex.note = `AI가 적은 머신: ${String(e.machine).slice(0,60)}`;
  return ex;
 });
 const parsedData = {date, title:String(r.title||'오늘의 운동'), gymName, exercises};
 if(time) parsedData.loggedAtTime = time;
 cleanWorkout(parsedData);
 return {type:'workout', parsedData, summary:`${date} ${parsedData.title} · ${exercises.map(x => x.name).join(', ')}`};
}

// 5.13.23 의도적 휴식: 운동 기록에 '휴식'으로(종목 없이). 확정은 검토함에서
function restDraft(r){
 const date = dateOk(r.date) ? r.date : today(), reason = String(pick(r, 'reason', '이유')||'').slice(0, 60);
 const parsedData = {date, title:'의도적 휴식', rest:true, exercises:[], ...(reason ? {note:reason} : {})};
 cleanWorkout(parsedData);
 return {type:'workout', parsedData, summary:`${date} 의도적 휴식${reason ? ` · ${reason}` : ''}`};
}
function bodyDraft(r){
 const date = dateOk(r.date) ? r.date : today();
 const parsedData = {date, weight:num(pick(r, 'weight', '체중')), bodyFatPct:num(pick(r, 'bodyFat', 'bodyFatPct', '체지방률')), skeletalMuscle:num(pick(r, 'muscle', 'skeletalMuscle', '골격근량')), waistCm:num(pick(r, 'waist', 'waistCm', '허리')), bodyFatMass:num(pick(r, 'bodyFatMass', '체지방량')), bmi:num(r.bmi), score:num(pick(r, 'score', '점수')), visceralFatLevel:num(pick(r, 'visceral', 'visceralFat', 'visceralFatLevel', '내장지방')), bmr:num(pick(r, 'bmr', '기초대사량'))};
 if(!['weight','bodyFatPct','skeletalMuscle','waistCm'].some(k => parsedData[k]!=null)) throw Error('수치 기록에 체중·체지방률·골격근량·허리둘레 중 하나는 있어야 해요.');
 cleanBody(parsedData);
 return {type:'body', parsedData, summary:`${date} 체중 ${parsedData.weight??'-'}kg`};
}

// 붙여넣은 글 → 검토함 초안 목록. 하나라도 틀리면 어느 기록이 왜 틀렸는지 알려 준다.
export function parsePaste(text, {db = null, gym = ''} = {}){
 const code = extractCode(text);
 /* 5.13.23 내 음식·운동·헬스장 머신에 맞추기(헬스장을 안 말하면 가장 최근에 간 곳) */const ctx = {db, gym:gym || [...(db?.workouts||[])].filter(w => w.gymName && !w.planned).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]?.gymName || '', foods:myFoodIndex(db), exercises:db ? myExerciseIndex(db) : null};
 const records = Array.isArray(code) ? code : Array.isArray(code.records) ? code.records : code.type ? [code] : [];
 if(!records.length) throw Error('마이로그 코드에 기록(records)이 없어요.');
 if(records.length>20) throw Error('한 번에 20개까지 넣을 수 있어요. 지난 기록이 많으면 설정 › 다른 곳 기록 가져오기에 붙여 넣어 주세요(개수 제한 없음).');
 const said = String(code.said || code.originalUtterance || '').trim().slice(0, 1000);
 return records.map((r, i) => {
  const type = TYPE[String(r?.type||'').toLocaleLowerCase('ko')];
  if(!type) throw Error(`${i+1}번째 기록의 종류(type)를 모르겠어요. meal·workout·body·rest 중 하나여야 해요.`);
  try{
   const d = type==='meal' ? mealDraft(r, said, ctx) : type==='workout' ? workoutDraft(r, ctx) : type==='rest' ? restDraft(r) : bodyDraft(r);
   return {type:type==='rest' ? 'workout' : type, sourceModel:String(code.model||'붙여넣기').slice(0, 80), originalUtterance:(said || d.summary).slice(0, 4000), parsedData:d.parsedData, uncertainty:{}, evidence:{source:'AI 답 붙여넣기'}, summary:d.summary};
  }catch(error){ throw Error(`${i+1}번째 기록(${type==='meal'?'식사':type==='workout'?'운동':type==='rest'?'휴식':'수치'}): ${error.message}`); }
 });
}

// ── AI 입력 창 ──
const h = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KIND = {meal:'식사', workout:'운동', body:'수치'};
export function aiPreviewHTML(text){
 if(!String(text||'').trim()) return '';
 try{ const d = parsePaste(text); return `<p class="ai-in-ok">✓ ${d.length}개 기록을 찾았어요</p><ul class="ai-in-list">${d.map(x => `<li><span class="ai-tag">${KIND[x.type]}</span>${h(x.summary)}</li>`).join('')}</ul>`; }
 catch(error){ return `<p class="ai-in-err">${h(error.message)}</p>`; }
}
// 4.17.0 사진 기록: AI 추정 범위가 넓은(최대가 최소의 1.6배 이상) 음식은 양을 꼭 확인하도록 이름을 짚어 준다
export function uncertainItems(text){let ds=[];try{ds=parsePaste(text)}catch{return []}const out=[];for(const d of ds)for(const it of d.parsedData?.items||[]){const e=it.aiEstimate||{};if(e.estimated&&e.caloriesMin>0&&e.caloriesMax/e.caloriesMin>=1.6)out.push({name:it.name,min:e.caloriesMin,max:e.caloriesMax})}return out}
// 4.25.0 단위가 이상해 보이는 음식(예: 1g에 177kcal)은 검토함에 넣기 전에 바로 짚어 준다
export function unitIssues(text){let ds=[];try{ds=parsePaste(text)}catch{return []}const out=[];for(const d of ds)for(const it of d.parsedData?.items||[]){const is=foodIssue(it);if(is&&is.code!=='macro')out.push({name:it.name,text:is.text})}return out}
export function unitIssueHTML(text){const u=unitIssues(text);return u.length?`<div class="ai-uncertain ai-unit-issue" role="note"><b>양·단위를 확인해 주세요</b><ul>${u.map(x=>`<li>${h(x.name)} <small>${h(x.text)}</small></li>`).join('')}</ul><p class="hint">팩·봉·개로 먹었는데 g로 적혔을 수 있어요. 검토함에서 단위를 고친 뒤 확정하면 돼요.</p></div>`:''}
export function uncertainHTML(text){const u=uncertainItems(text);return u.length?`<div class="ai-uncertain" role="note"><b>양을 확인해 주세요</b><ul>${u.map(x=>`<li>${h(x.name)} <small>AI 추정 ${Math.round(x.min)}~${Math.round(x.max)}kcal</small></li>`).join('')}</ul><p class="hint">사진만으로는 양이 애매해요. 검토함에서 '반 공기', '1.5인분'처럼 고친 뒤 확정하면 돼요.</p></div>`:''}
export function aiInputHTML(state={}, {pending=0, ready=true, server=false}={}){
 const photos = state.photos||[];
 const say = server ? `<section class="ai-say" aria-label="말로 입력">
  <label class="field ai-say-field">말하듯 적어 주세요<textarea id="ai-say" rows="3" placeholder="예: 점심에 제육덮밥 먹고 콜라 한 캔 / 하체 했어, 레그프레스 100키로 12개 3세트 / 아침 체중 72.4">${h(state.say||'')}</textarea></label>
  <div class="ai-say-tools"><label class="button secondary small ai-photo-btn">사진 넣기<input id="ai-photo" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>${photos.length?`<span class="ai-photo-count">사진 ${photos.length}장</span><button type="button" class="text-button" id="ai-photo-clear">사진 빼기</button>`:''}</div>
  ${photos.length?`${state.asking?scanHTML(photos.map(d=>`data:image/jpeg;base64,${d}`),{alt:'AI가 보는 사진'}):`<div class="ai-photo-thumbs">${photos.slice(0,4).map((d,i)=>`<img src="data:image/jpeg;base64,${h(d)}" alt="넣은 사진 ${i+1}">`).join('')}</div>`}<p class="hint">사진만 보내도 되지만, '반 공기', '둘이 나눠 먹음'처럼 한 줄 적어 주면 양을 훨씬 잘 맞혀요.</p>`:`<p class="hint ai-photo-tip">음식 사진은 <b>위에서 한 장</b>, 밝은 곳에서, 수저나 손이 같이 나오면 양을 더 잘 맞혀요. 여럿이 먹은 상이면 '몇 명이서'를 적어 주세요.</p>`}
  <button type="button" class="button ai-ask" id="ai-ask" ${ready&&!state.asking?'':'disabled'}>${state.asking?'AI가 정리하는 중…':'✦ AI에게 정리 맡기'}</button>
  ${state.left!=null&&!state.plus?`<p class="hint">오늘 AI 정리 ${state.left}번 남았어요.</p>`:''}
  ${ready?'':'<p class="hint">앱 안 AI 정리는 로그인하면 쓸 수 있어요. 그 전에는 아래 ‘다른 AI의 답 붙여넣기’로 기록할 수 있고, 이 기기 검토함에 모여요.</p>'}
 </section>` : '';
 return `<div class="ai-in">${say}${server?`<details class="ai-in-alt" ${state.altOpen?'open':''}><summary>다른 AI(ChatGPT 등)의 답 붙여넣기</summary>`:''}
 <div class="ai-in-how"><p><b>이렇게 쓰세요</b></p><ol>
  <li><b>지시문 복사</b>를 눌러, 평소 쓰는 AI(ChatGPT·Gemini·Claude 등, 무료 버전·휴대폰 앱 모두 괜찮아요) 대화창에 한 번 붙여넣어요.</li>
  <li>그 대화에서 평소 말투로 말하세요. 예: “점심에 제육덮밥 먹고 콜라 한 캔”, “하체 했어. 레그프레스 100키로 12개 3세트”, “아침 체중 72.4”</li>
  <li>AI가 <b>마이로그 코드</b>를 줘요. 코드 블록의 복사 버튼으로 복사해 아래 칸에 붙여넣으면 끝이에요.</li>
 </ol><p class="hint ai-backfill-tip"><b>지난 기록도 돼요.</b> "11월 3일 저녁에 삼겹살", "지난주 화요일 하체 운동"처럼 날짜를 붙여 말하면 그날 기록으로 들어가요. 예전 메모나 다른 앱 기록이 많으면 <b>설정 › 다른 곳 기록 가져오기</b>에서 한 번에 넣을 수 있어요.</p><p class="hint">다음부터는 같은 대화에서 말만 하면 돼요. 붙여넣은 기록은 AI 검토함에서 확인한 뒤 확정돼요.</p><p class="hint">지시문에는 <b>최근 기록한 음식·운동 목록</b>(기록한 날 기준 30일)이 함께 들어가요. AI가 같은 이름과 값을 다시 써서 중복이 줄어요. 가끔 새 대화에서 지시문을 다시 붙여 주면 목록이 최신으로 바뀌어요.</p></div>
 <div class="ai-in-prompt"><button type="button" class="button secondary" id="ai-copy-prompt">지시문 복사</button><details><summary>지시문 내용 보기</summary><pre>${h(state.fullPrompt||AI_PROMPT)}</pre></details></div>
 <label class="field ai-in-field">AI가 준 코드 붙여넣기<textarea id="ai-code" rows="6" placeholder="여기에 AI 답을 붙여넣어요 (설명 글이 같이 붙어도 괜찮아요)" spellcheck="false" autocomplete="off">${h(state.text||'')}</textarea></label>
 <div class="ai-in-tools"><button type="button" class="button secondary small" id="ai-paste-clip">클립보드에서 붙여넣기</button>${state.text?'<button type="button" class="text-button" id="ai-code-clear">지우기</button>':''}</div>
 ${server?'</details>':''}
 <div id="ai-in-preview" aria-live="polite">${aiPreviewHTML(state.text)}${unitIssueHTML(state.text)}${uncertainHTML(state.text)}</div>
 ${state.msg?`<p class="ai-in-msg">${h(state.msg)}</p>`:''}
 ${ready?'':'<p class="ai-in-err">AI 입력은 로그인한 계정에서 쓸 수 있어요.</p>'}
 <div class="actions ai-in-actions"><button type="button" class="button" id="ai-send" ${ready&&!state.busy?'':'disabled'}>${state.busy?'넣는 중…':'검토함에 넣기'}</button><button type="button" class="button secondary" id="ai-go-inbox" data-page="ai-inbox">AI 검토함 열기${pending?` <span class="ai-in-count">${pending}</span>`:''}</button></div>
 <aside class="ai-pc-card" aria-label="PC의 AI와 직접 연결"><div class="ai-pc-glow" aria-hidden="true"></div><span class="ai-pc-tag">✦ 더 간편한 방법</span><b>하지만 이렇게 하면 더 간편해요</b><p>PC에서 Codex·Claude Code 같은 AI 도구를 쓴다면, 복사·붙여넣기 없이 말만 하면 기록이 바로 검토함에 들어와요. 한 번 연결해 두면 위 과정은 필요 없어요.</p><button type="button" class="button ai-pc-btn" data-page="settings" data-scroll-to="ai-connect">PC의 AI와 직접 연결하기 →</button></aside>
</div>`;
}

// 3.16.1 AI에게 내 목록 알려 주기: AI는 마이로그 저장소를 볼 수 없으니, 한 번이라도 기록한 음식(가장 최근 양·값)·직접 등록한 음식·
// 한 번이라도 한 운동(가장 많이 쓴 머신)을 글로 만들어 대화에 한 번 붙여넣게 한다. 많이 쓴 것부터, 음식 300개·운동 150개까지.
// 기록한 날 기준 최근 N일(달력 날짜가 아니라 기록이 있는 날을 센다). 음식은 식사 기록일, 운동은 운동 기록일로 따로 센다.
export const CONTEXT_RECORD_DAYS = 30;
const recentDays = (rows, n) => new Set([...new Set(rows.map(r => String(r.date||'')).filter(Boolean))].sort().reverse().slice(0, n));
export function aiContextText(db={}, {days = CONTEXT_RECORD_DAYS} = {}){
 const mealDays = recentDays(db.meals||[], days), workDays = recentDays(db.workouts||[], days);
 const key = x => `${String(x.name||'').trim().toLocaleLowerCase('ko')}|${String(x.servingUnit||'').toLocaleLowerCase('ko')}`;
 const foods = new Map();
 const add = (x, count, at) => { const k = key(x); if(!String(x.name||'').trim()) return; const cur = foods.get(k); if(!cur) foods.set(k, {x, count, at}); else { cur.count += count; if(at>=cur.at){ cur.x = x; cur.at = at; } } };
 for(const m of (db.meals||[]).filter(m => mealDays.has(String(m.date||'')))) add(m, 1, `${m.date||''}${m.loggedAt||''}${m.updatedAt||''}`);
 for(const f of db.foods||[]) if(!f.catalog && f.source!=='대표값') add({...f, preset:true}, 0, '');
 const num = v => v==null || v==='' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v));
 const per = f => [num(f.calories)!=null?`${num(f.calories)}kcal`:'', num(f.carbs)!=null?`탄${num(f.carbs)}`:'', num(f.protein)!=null?`단${num(f.protein)}`:'', num(f.fat)!=null?`지${num(f.fat)}`:''].filter(Boolean).join(' ');
 // 4.25.0 직접 저장한 음식은 g·ml이면 100당 값이다(예전엔 '1g · 177kcal'로 적혀 AI가 양을 잘못 셌다). 그 밖의 단위는 1단위 값.
 const qty = f => f.preset ? (/^(g|ml)$/i.test(f.servingUnit||'') ? `100${f.servingUnit}` : `1${f.servingUnit||'회'}${Number(f.unitGrams)>0 ? `(${Math.round(f.unitGrams)}g)` : ''}`) : `${Number(f.servingQty)||1}${f.servingUnit||'회'}${Number(f.unitGrams)>0 && !/^(g|ml)$/i.test(f.servingUnit||'') ? `(1${f.servingUnit} ${Math.round(f.unitGrams)}g)` : ''}`;
 const foodRows = [...foods.values()].sort((a, b) => b.count - a.count || String(b.at).localeCompare(String(a.at))).slice(0, 300);
 const ex = new Map();
 for(const w of (db.workouts||[]).filter(w => workDays.has(String(w.date||'')))) for(const e of w.exercises||[]){ const n = String(e.name||'').trim(); if(!n) continue; const cur = ex.get(n) || {n, count:0, machines:new Map()}; cur.count++; if(e.machineId) cur.machines.set(e.machineId, (cur.machines.get(e.machineId)||0) + 1); ex.set(n, cur); }
 const machineName = id => GENERIC_MACHINES.find(m => m.id===id)?.name || BUILTIN_BRANDS.find(m => m.id===id)?.name || (db.machines||[]).find(m => m.id===id)?.name || '';
 const exRows = [...ex.values()].sort((a, b) => b.count - a.count).slice(0, 150).map(e => { const top = [...e.machines].sort((a, b) => b[1] - a[1])[0]; const mn = top ? machineName(top[0]) : ''; return `- ${e.n}${mn ? ` · ${mn}` : ''}`; });
 /* 5.13.23 대표님: 헬스장별 머신까지 — 가장 최근에 간 헬스장에 등록한 머신과 거기서 쓴 머신 */
 const gym = [...(db.workouts||[])].filter(w => w.gymName && !w.planned).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]?.gymName || (db.settings?.gyms||[])[0] || '';
 const gm = new Map();
 if(gym){ for(const m of db.machines||[]) if(m.location===gym) gm.set(m.name, (gm.get(m.name)||0) + 5); for(const w of (db.workouts||[]).filter(w => w.gymName===gym)) for(const e of w.exercises||[]){ const n = e.machineId ? machineName(e.machineId) : ''; if(n) gm.set(n, (gm.get(n)||0) + 1); } }
 const gymRows = [...gm].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([n]) => `- ${n}`);
 return `[내 기록 목록] 마이로그에 이미 있는 내 음식·운동이야(기록한 날 기준 최근 ${days}일과 직접 등록한 음식). 같은 음식·운동이면 아래 이름·단위·값을 그대로 써 줘(양이 다르면 같은 비율로 바꿔서). 목록에 없는 건 새로 적어도 돼.
[내 음식] (이름 · 먹은 양 · 그 양의 값)
${foodRows.length ? foodRows.map(({x}) => `- ${x.name} · ${qty(x)}${per(x) ? ` · ${per(x)}` : ''}`).join(String.fromCharCode(10)) : '- (아직 없음)'}
[내 운동] (이름 · 주로 쓴 머신)
${exRows.length ? exRows.join(String.fromCharCode(10)) : '- (아직 없음)'}${gym ? `
[내 헬스장 머신] ${gym}
${gymRows.length ? gymRows.join(String.fromCharCode(10)) : '- (아직 없음)'}` : ''}`;
}

// '지시문 복사' 한 번으로 지시문과 내 목록을 함께 복사한다(지시문만 붙여넣어도 AI가 내 목록을 알게).
export const fullPrompt = db => `${AI_PROMPT}

${aiContextText(db)}`;
