// 3.19.0 탄단지 목표를 영양소마다 다른 방식으로 정한다(대표님 요청).
// 방식: ratio(목표 칼로리의 %), perKg(최근 체중 × g), grams(고정 g), rest(나머지 칼로리를 비율로 나눠 가짐)
// 결과는 기존과 같은 settings.calorieGoal·carbsGoal·proteinGoal·fatGoal(g)로 저장해 다른 화면은 그대로 동작한다.
// 체중 대비 방식은 체중이 바뀌면 다시 계산한다(refreshMacroGoals).
const esc = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const KCAL = {carbs:4, protein:4, fat:9};
export const MACROS = [['carbs','탄수화물','탄'], ['protein','단백질','단'], ['fat','지방','지']];
export const MODES = [['ratio','비율 %'], ['perKg','체중 × g'], ['grams','고정 g'], ['rest','나머지']];
const r1 = v => Math.round(v*10)/10;
const n0 = v => Math.round(Number(v)||0).toLocaleString('ko-KR');

// 2026-12-28 대표님(목업 확정): 요일마다 다른 목표. calorieGoal은 하루 평균 그대로 두고 settings.dayGoals={days:[요일], plus}만 더한다.
// 운동하는 날 = 평균+plus, 쉬는 날 = 한 주 평균이 그대로이게 뺀 값. 바뀌는 것은 탄수화물뿐(단백질·지방은 그대로).
const r10 = v => Math.round(v/10)*10;
const cleanDays = d => [...new Set((Array.isArray(d)?d:[]).map(Number))].filter(x => Number.isInteger(x) && x>=0 && x<=6).sort();
// 쉬는 날이 800kcal 아래로, 탄수화물이 0 아래로 내려가지 않는 가장 큰 plus
const maxPlus = (avg, carbs, n) => Math.max(0, Math.floor(Math.min(avg-800, carbs>0?carbs*4:avg)*(7-n)/n/10)*10);
export function dayGoalInfo(s={}){
 const avg = Math.round(Number(s.calorieGoal)||0), days = cleanDays(s.dayGoals?.days), n = days.length;
 if(!s.dayGoals || !avg || !n || n>6) return null;
 const max = maxPlus(avg, Number(s.carbsGoal)||0, n), plus = Math.max(0, Math.min(max, Number(s.dayGoals.plus)||0));
 return {days, plus, max, avg, train:avg+plus, rest:Math.round(avg-plus*n/(7-n))};
}
// 그날의 목표로 바꾼 설정. 요일마다 다르게를 안 쓰면 받은 그대로 돌려준다(두 번 불러도 같음)
export function goalsOn(s, date){
 const d = dayGoalInfo(s||{}); if(!d) return s||{};
 const train = d.days.includes(new Date(`${date}T12:00:00`).getDay()), kcal = train ? d.train : d.rest;
 return {...s, calorieGoal:kcal, ...(Number(s.carbsGoal)>0?{carbsGoal:Math.max(0, r1(Number(s.carbsGoal)+(kcal-d.avg)/4))}:{}), dayGoals:null, dayKind:train?'운동하는 날':'쉬는 날'};
}
export const newDayGoals = (avg, days) => { const d = cleanDays(days); return {days:d.length&&d.length<7?d:[1,3,5], plus:r10((Number(avg)||2000)*0.115)}; };

// 지금 저장된 목표에서 계획을 만든다(처음 열 때)
export function planFromSettings(s={}){ const p = basePlan(s); return s.dayGoals ? {...p, dayGoals:structuredClone(s.dayGoals)} : p; }
function basePlan(s){
 if(s.goalMode==='plan' && s.macroPlan?.rules) return structuredClone(s.macroPlan);
 if(s.goalMode==='ratio') return {calorieGoal:Number(s.calorieGoal)||2000, rules:{carbs:{mode:'ratio', value:Number(s.carbsPctGoal)||40}, protein:{mode:'ratio', value:Number(s.proteinPctGoal)||30}, fat:{mode:'ratio', value:Number(s.fatPctGoal)||30}}};
 if(Number(s.carbsGoal) || Number(s.proteinGoal) || Number(s.fatGoal)) return {calorieGoal:Number(s.calorieGoal)||2000, rules:{carbs:{mode:'grams', value:Number(s.carbsGoal)||0}, protein:{mode:'grams', value:Number(s.proteinGoal)||0}, fat:{mode:'grams', value:Number(s.fatGoal)||0}}};
 return {calorieGoal:Number(s.calorieGoal)||2000, rules:{carbs:{mode:'ratio', value:40}, protein:{mode:'ratio', value:30}, fat:{mode:'ratio', value:30}}};
}

// 빠른 선택(초보자도 고르기 쉽게)
// 2026-11-27 대표님(목업 승인): 빠른 선택은 짧은 이름, 자세한 식은 올리기·누르기(title)
const SHORT = {balance:'균형 40·30·30', balance2:'균형 50·20·30', balance3:'균형 45·25·30', protein:'고단백', muscle:'고단백·고탄수', lowcarb:'저탄수'};
export const PRESETS = [
 {id:'balance', label:'균형1 40·30·30', rules:{carbs:{mode:'ratio', value:40}, protein:{mode:'ratio', value:30}, fat:{mode:'ratio', value:30}}},
 {id:'balance2', label:'균형2 50·20·30', rules:{carbs:{mode:'ratio', value:50}, protein:{mode:'ratio', value:20}, fat:{mode:'ratio', value:30}}},
 {id:'balance3', label:'균형3 45·25·30', rules:{carbs:{mode:'ratio', value:45}, protein:{mode:'ratio', value:25}, fat:{mode:'ratio', value:30}}},
 {id:'protein', label:'단백질 체중×2 · 지방 25% · 나머지 탄수', rules:{protein:{mode:'perKg', value:2}, fat:{mode:'ratio', value:25}, carbs:{mode:'rest', value:1}}},
 {id:'muscle', label:'단백질 체중×1.8 · 탄수 체중×4 · 나머지 지방', rules:{protein:{mode:'perKg', value:1.8}, carbs:{mode:'perKg', value:4}, fat:{mode:'rest', value:1}}},
 {id:'lowcarb', label:'저탄수 · 탄수 체중×1 · 단백질 체중×1.6 · 나머지 지방', rules:{carbs:{mode:'perKg', value:1}, protein:{mode:'perKg', value:1.6}, fat:{mode:'rest', value:1}}},
];

// 계획 → g·kcal·%. weight가 없는데 체중 대비 방식이면 error.
export function computeMacroPlan(plan, weight){
 const kcal = Math.max(0, Number(plan?.calorieGoal)||0), rules = plan?.rules||{}, g = {}, err = [];
 let used = 0;
 for(const [k, label] of MACROS){
  const r = rules[k]||{mode:'rest', value:1}, v = Math.max(0, Number(r.value)||0);
  if(r.mode==='rest') continue;
  if(r.mode==='perKg' && !(weight>0)){ err.push(`${label}을 체중 대비로 계산하려면 체중 기록이 필요해요.`); g[k] = 0; continue; }
  g[k] = r.mode==='ratio' ? kcal*v/100/KCAL[k] : r.mode==='perKg' ? v*weight : v;
  used += g[k]*KCAL[k];
 }
 const rest = MACROS.map(([k]) => k).filter(k => (rules[k]||{mode:'rest'}).mode==='rest');
 const remaining = kcal - used;
 if(rest.length){
  if(remaining<0) err.push(`정해 둔 영양소만으로 목표 칼로리를 ${n0(-remaining)} kcal 넘어요. 값을 줄이거나 칼로리를 올려 주세요.`);
  const w = rest.map(k => Math.max(0, Number(rules[k]?.value)||1)), sum = w.reduce((a, b) => a+b, 0)||1;
  rest.forEach((k, i) => { g[k] = Math.max(0, remaining)*w[i]/sum/KCAL[k]; });
 }
 for(const [k] of MACROS) g[k] = r1(g[k]||0);
 const kc = Object.fromEntries(MACROS.map(([k]) => [k, g[k]*KCAL[k]]));
 const total = kc.carbs + kc.protein + kc.fat;
 const pct = Object.fromEntries(MACROS.map(([k]) => [k, total ? Math.round(kc[k]/total*100) : 0]));
 const diff = Math.round(total - kcal);
 if(!rest.length && Math.abs(diff)>Math.max(30, kcal*0.03)) err.push(`탄단지 합계가 ${n0(total)} kcal로 목표(${n0(kcal)} kcal)와 ${diff>0?'+':''}${n0(diff)} kcal 차이 나요. '나머지'를 하나 두면 자동으로 맞춰져요.`);
 const ratioSum = MACROS.filter(([k]) => rules[k]?.mode==='ratio').reduce((a, [k]) => a+(Number(rules[k].value)||0), 0);
 if(MACROS.every(([k]) => rules[k]?.mode==='ratio') && Math.abs(ratioSum-100)>0.5) err.push(`비율 합계가 ${r1(ratioSum)}%예요. 100%로 맞춰 주세요.`);
 return {g, kcal:kc, pct, total:Math.round(total), goal:kcal, diff, errors:err};
}

// 4.1.0 목표 대비 지금 몇 %인지, 얼마나 남았는지, 한 번에 맞추는 방법(대표님 요청)
const r1p = v => Math.round(v*10)/10;
export function planStatus(plan, weight){
 const c = computeMacroPlan(plan, weight), goal = c.goal||0, rules = plan?.rules||{};
 const mode = k => rules[k]?.mode||'rest';
 const pctOf = k => goal ? c.kcal[k]/goal*100 : 0;
 const fixed = MACROS.filter(([k]) => ['perKg','grams'].includes(mode(k)));
 const ratio = MACROS.filter(([k]) => mode(k)==='ratio');
 const rest = MACROS.filter(([k]) => mode(k)==='rest');
 const fixedPct = fixed.reduce((a, [k]) => a + pctOf(k), 0);
 const ratioSum = ratio.reduce((a, [k]) => a + (Number(rules[k].value)||0), 0);
 const left = r1p(100 - fixedPct - ratioSum);
 const fixes = [];
 if(!rest.length && Math.abs(left) >= 0.5 && goal){
  for(const [k, label] of ratio){ const v = r1p((Number(rules[k].value)||0) + left); if(v > 0) fixes.push({kind:'value', k, v, label:`${label}을 ${v}%로 맞추기`}); }
  for(const [k, label] of (ratio.length ? ratio : fixed)) fixes.push({kind:'rest', k, label:`${label}을 나머지로(자동)`});
  if(!ratio.length) fixes.push({kind:'kcal', v:Math.round(c.total), label:`목표 칼로리를 ${n0(c.total)} kcal로`});
 }
 return {c, goal, fixed, ratio, rest, fixedPct:r1p(fixedPct), ratioSum:r1p(ratioSum), left, pctOf, fixes};
}
export function planStatusHTML(st){
 const {c, goal, fixed, ratio, rest, fixedPct, left, pctOf, fixes} = st;
 const lines = [];
 if(fixed.length) lines.push(`${fixed.map(([k, label]) => `${label} ${n0(c.g[k])}g`).join(' · ')}이 목표의 <b>${Math.round(fixedPct)}%</b>예요.${fixedPct < 99 ? ` 남은 <b>${Math.round(100 - fixedPct)}%</b>(${n0(goal*(100 - fixedPct)/100)} kcal)를 나머지 영양소가 나눠요.` : ''}`);
 if(rest.length){
  if(left < -1.5) lines.push(`<span class="mp-bad">정해 둔 값만으로 목표를 <b>${Math.round(-left)}%</b> 넘어요. 값을 줄이거나 목표 칼로리를 올려 주세요.</span>`);
  else lines.push(`${rest.map(([, l]) => l).join('·')}(나머지)가 남은 <b>${Math.round(rest.reduce((a, [k]) => a + pctOf(k), 0))}%</b>를 자동으로 채워요. <span class="mp-ok">✓ 합계가 목표와 맞아요</span>`);
 } else if(ratio.length || fixed.length){
  const sumTxt = ratio.length ? `${ratio.map(([k, l]) => `${l} ${Math.round(pctOf(k))}%`).join(' + ')} = <b>${Math.round(st.ratioSum)}%</b>` : '';
  if(Math.abs(left) < 1.5) lines.push(`${sumTxt} <span class="mp-ok">✓ 합계가 목표와 딱 맞아요</span>`);
  else lines.push(`${sumTxt}${sumTxt?' → ':''}<span class="mp-bad">${left>0 ? `<b>${Math.round(left)}%</b> 남아요` : `<b>${Math.round(-left)}%</b> 넘어요`}</span> · 아래 버튼으로 한 번에 맞출 수 있어요.`);
 }
 /* 2026-11-27: 맞을 땐 설명 없이(합계 줄의 ✓로), 넘치거나 모자랄 때만 이유 */
 const bad = lines.some(l => l.includes('mp-bad')) ? lines : [];/* 문제가 있을 땐 이유와 함께 전부 */
 return `<div class="mp-status" aria-live="polite">${bad.map(l => `<p>${l}</p>`).join('')}${fixes.length?`<div class="mp-fixes">${fixes.map(f => `<button type="button" class="chip mp-fix" data-mp-fix="${f.kind}:${f.k||''}:${f.v??''}">${esc(f.label)}</button>`).join('')}</div>`:''}</div>`;
}
// 체중×g·고정 g로 바꿨는데 '나머지'가 없으면, 비율로 남은 것 하나를 자동으로 '나머지'로(탄수 → 지방 → 단백질 순)
export function autoRest(plan, changed){
 const rules = plan.rules||{}, has = MACROS.some(([k]) => (rules[k]?.mode||'rest')==='rest');
 if(has || !['perKg','grams'].includes(rules[changed]?.mode)) return plan;
 const pick = ['carbs','fat','protein'].find(k => k!==changed && rules[k]?.mode==='ratio');
 if(pick) rules[pick] = {mode:'rest', value:1};
 return plan;
}
export function applyFix(plan, code){
 const [kind, k, v] = String(code).split(':');
 if(kind==='value') plan.rules[k] = {mode:'ratio', value:Number(v)};
 else if(kind==='rest') plan.rules[k] = {mode:'rest', value:1};
 else if(kind==='kcal') plan.calorieGoal = Number(v);
 return plan;
}

export const ruleLabel = (r, weight) => r?.mode==='ratio' ? '비율' : r?.mode==='perKg' ? `체중 × ${r1(r.value)}${weight?'':''}` : r?.mode==='grams' ? '고정' : '나머지';

// 계획을 저장 형식으로
export function applyMacroPlan(settings={}, plan, weight){
 const c = computeMacroPlan(plan, weight);
 if(c.errors.length) throw Error(c.errors[0]);
 if(c.goal > 0 && c.goal < 800) throw Error('하루 목표 칼로리는 800kcal 이상으로 정해 주세요. 더 낮은 목표는 의료진과 상의해 주세요.'); // 4.27.0 전수검사 C-10
 const {dayGoals, ...rules} = structuredClone(plan);
 return {...settings, ...('dayGoals' in plan ? {dayGoals:dayGoals||null} : {}), goalMode:'plan', macroPlan:{...rules, weightUsed:weight||null}, calorieGoal:c.goal, carbsGoal:c.g.carbs, proteinGoal:c.g.protein, fatGoal:c.g.fat, carbsPctGoal:c.pct.carbs, proteinPctGoal:c.pct.protein, fatPctGoal:c.pct.fat};
}
// 체중 대비 방식이면 최근 체중으로 다시 계산(체중이 바뀌었을 때만). 바뀌지 않으면 같은 객체를 돌려준다.
export function refreshMacroGoals(settings={}, weight){
 const p = settings.macroPlan;
 if(!p?.rules || !(weight>0) || !Object.values(p.rules).some(r => r.mode==='perKg') || p.weightUsed===weight) return settings;
 try{ return applyMacroPlan(settings, p, weight); }catch{ return settings; }
}

// 식단 화면 목표 카드(탄단지 고유 색, 방식 표시, 수정·제안 버튼)
export function macroPlanCardHTML(settings={}, weight){
 const has = Number(settings.calorieGoal)>0;
 const plan = planFromSettings(settings), c = computeMacroPlan(plan, weight);
 const g = has ? {carbs:Number(settings.carbsGoal)||0, protein:Number(settings.proteinGoal)||0, fat:Number(settings.fatGoal)||0} : c.g;
 const tot = g.carbs*4 + g.protein*4 + g.fat*9 || 1;
 const pct = k => Math.round(g[k]*KCAL[k]/tot*100);
 return `<div class="mplan-card"><div class="mplan-head"><div><small>${dayGoalInfo(settings)?'하루 평균':'목표 칼로리'}</small><b>${has?n0(settings.calorieGoal):'—'}<span> kcal</span></b></div><div class="mplan-actions"><button type="button" class="button small" data-modal="macro-plan">고치기</button></div></div>${has?`<div class="mplan-bar" aria-hidden="true">${MACROS.map(([k]) => `<i class="m-${k}" style="width:${pct(k)}%"></i>`).join('')}</div><div class="mplan-list">${MACROS.map(([k, label]) => `<div class="mplan-item m-${k}"><span class="dot"></span><span class="mplan-name">${label}</span><b>${n0(g[k])}g</b><small>${pct(k)}% · ${esc(plan.rules?.[k] ? ruleLabel(plan.rules[k]) : '')}</small></div>`).join('')}</div>${plan.rules&&Object.values(plan.rules).some(r => r.mode==='perKg')?`<p class="hint mplan-note">체중 대비 값은 최근 체중 ${weight?`${r1(weight)}kg`:'(기록 없음)'} 기준이며, 체중이 바뀌면 자동으로 다시 계산돼요.</p>`:''}`:'<p class="hint">아직 목표가 없어요. ‘목표 고치기’에서 AI 제안을 받거나 직접 정해요.</p>'}</div>`;
}

// 요일마다 다르게(수정 창 안)
export function dayGoalHTML(plan, carbs){
 const d = dayGoalInfo({calorieGoal:plan.calorieGoal, carbsGoal:carbs, dayGoals:plan.dayGoals}), days = cleanDays(plan.dayGoals?.days); if(!plan.dayGoals) return '<div class="mp-days"></div>';
 return `<div class="mp-days"><div class="mp-wd" role="group" aria-label="운동하는 요일">${[1,2,3,4,5,6,0].map(w => `<button type="button" class="${days.includes(w)?'on':''}" data-mp-wd="${w}" aria-pressed="${days.includes(w)}">${'일월화수목금토'[w]}</button>`).join('')}</div>${d?`<div class="mp-dl"><span><i class="d"></i>운동하는 날</span><span><button type="button" class="s" data-mp-plus="-50" aria-label="50 줄이기"${d.plus<=0?' disabled':''}>−</button><b>${n0(d.train)}</b><button type="button" class="s" data-mp-plus="50" aria-label="50 늘리기"${d.plus>=d.max?' disabled':''}>＋</button></span></div><div class="mp-dl"><span><i class="d r"></i>쉬는 날</span><span><b>${n0(d.rest)}</b><em>자동</em></span></div>`:'<p class="mp-err">운동하는 요일을 하루에서 엿새까지 골라 주세요.</p>'}</div>`;
}
// 수정 창
export function macroPlanFormHTML(plan, weight){
 const c = computeMacroPlan(plan, weight), st = planStatus(plan, weight), gp = k => Math.round(st.pctOf(k));
 const row = ([k, label]) => { const r = plan.rules?.[k]||{mode:'rest', value:1}; const unit = r.mode==='ratio' ? '%' : r.mode==='perKg' ? 'g/kg' : r.mode==='grams' ? 'g' : '몫'; return `<div class="mp-row m-${k}"><div class="mp-row-head"><span class="dot"></span><b>${label}</b><span class="mp-result">${n0(c.g[k])}g · ${gp(k)}%</span></div><div class="seg mp-modes" role="group" aria-label="${label} 정하는 방식">${MODES.map(([m, ml]) => `<button type="button" class="${r.mode===m?'active':''}" data-mp-mode="${k}:${m}" aria-pressed="${r.mode===m}">${ml}</button>`).join('')}</div>${r.mode==='rest'&&MACROS.filter(([x]) => (plan.rules?.[x]?.mode||'rest')==='rest').length<2?'':`<label class="mp-val"><input type="number" inputmode="decimal" step="0.1" min="0" data-mp-value="${k}" value="${esc(r.value)}" aria-label="${label} 값"><span>${unit}</span></label>`}${r.mode==='perKg'&&!weight?'<small class="hint">체중 기록이 필요해요</small>':''}</div>`; };
 return `<form id="macro-plan-form" class="mp-form"><button type="button" class="button secondary mp-suggest" id="gw-open">추천받아 정하기</button><div class="q-seg mp-same" role="group" aria-label="요일별 목표"><button type="button" class="${plan.dayGoals?'':'on'}" data-mp-days="same" aria-pressed="${!plan.dayGoals}">매일 같게</button><button type="button" class="${plan.dayGoals?'on':''}" data-mp-days="diff" aria-pressed="${!!plan.dayGoals}">요일마다 다르게</button></div><label class="field">${plan.dayGoals?'하루 평균(kcal)':'목표 칼로리(kcal)'}<input type="number" inputmode="numeric" min="800" max="6000" step="10" data-mp-kcal value="${esc(plan.calorieGoal)}"></label>${dayGoalHTML(plan, c.g.carbs)}
 <div class="mp-presets"><small>빠른 선택</small>${PRESETS.map(p => { const need = !(weight>0) && Object.values(p.rules).some(r => r.mode==='perKg'); return `<button type="button" class="chip" data-mp-preset="${p.id}" title="${esc(p.label)}"${need?' disabled':''}>${esc(SHORT[p.id]||p.label)}</button>`; }).join('')}${!(weight>0) ? '<small class="mp-need">고단백·저탄수는 체중을 한 번 남기면 쓸 수 있어요.</small>' : ''}</div>
 ${MACROS.map(row).join('')}
 <div class="mp-sum"><div class="mplan-bar" aria-hidden="true">${MACROS.map(([k]) => `<i class="m-${k}" style="width:${c.pct[k]}%"></i>`).join('')}</div><p>합계 <b>${n0(c.total)} kcal</b> · 목표 ${n0(c.goal)} kcal${c.errors.length || Math.abs(c.total - c.goal) > 5 ? '' : ' <b class="mp-ok">✓</b>'}</p>${planStatusHTML(st)}${c.errors.filter(e => !/^탄단지 합계|^비율 합계|^정해 둔 영양소만으로/.test(e)).map(e => `<p class="mp-err">${esc(e)}</p>`).join('')}</div>
 <div class="actions"><button class="button" type="submit">이 목표로 저장</button></div>${c.errors.length?'<p class="hint mp-why">위 빨간 줄을 맞추면 저장돼요. 버튼 하나로 맞출 수 있어요.</p>':''}</form>`;
}
