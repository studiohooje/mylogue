import {atOf} from './day-reset.js';
// 3.10.0 쉬운 수정: 기록 카드에서 바로 여는 짧은 수정 화면.
// 식사 = 한 끼 전체(시각·끼니·날짜, 음식별 양 −/+, 음식 빼기). 양을 바꾸면 영양값은 같은 비율로 바뀐다.
// 운동 = 종목별 세트(무게·횟수·완료)만 바로 고치고, 세트 추가·삭제. 머신·컨디션 등은 '자세히 수정'(기존 화면).
import {cleanMeal, cleanWorkout, isFuture, MASS, MEAL_UNITS, unitFactor, setWeightKg, setVolume,feelText} from './domain.js';
import {mealGroups} from './timeline-view.js';
import {foodIssue} from './food-check.js';
import {portionOf} from './portion-dict.js';
import {rescaleEstimate} from './nutrition.js';

const h = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (n, d=0) => Number(n||0).toLocaleString('ko-KR', {maximumFractionDigits:d});
const r1 = v => Math.round(v*10)/10;
const pad = n => String(n).padStart(2, '0');
const hhmm = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '12:00' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const SLOTS = ['아침','점심','저녁','간식','보충제','식사'];
// 4.2.1 단위 바로잡기(예: 1 mL로 잘못 저장된 '1회'). 단위만 바꾸고 영양값은 그대로다.
export const UNITS = MEAL_UNITS;
const NUT = ['calories','carbs','protein','fat'], MICRO = ['sugar','fiber','satFat','sodium'];

// 2026-11-27 대표님(목업 승인): 날짜는 체중 창과 같은 ‹ 날짜 › 한 줄(오늘까지만), 시각은 지금·−30분·−1시간
const WD = '일월화수목금토', ymdL = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function qeDateBar(date){ const today = ymdL(new Date()), d = new Date(`${date}T12:00:00`), g = Math.round((d - new Date(`${today}T12:00:00`))/86400000), rel = g===0?'오늘':g===-1?'어제':g===-2?'그저께':g<0?`${-g}일 전`:`${g}일 뒤`; return `<div class="db-wrap db-mini${g?' other':''}"><div class="datebar"><button type="button" class="db-arrow" data-qm-day="-1" aria-label="하루 전">‹</button><span class="db-mid">${d.getMonth()+1}월 ${d.getDate()}일 (${WD[d.getDay()]})<span class="db-rel">${rel}</span></span><button type="button" class="db-arrow" data-qm-day="1" aria-label="다음 날" ${date>=today?'disabled':''}>›</button></div></div>`; }
// ── 식사 ──
export function quickMealState(db, date, key){
 const g = mealGroups((db.meals||[]).filter(m => m.date===date)).find(x => x.key===key);
 if(!g) return null;
 const first = g.items[0];
 return {key, date, newDate:date, slot:first.slot||'식사', name:(db.settings?.mealNames||{})[key]||'', time:hhmm(g.at), origTime:hhmm(g.at), rows:g.items.map(m => ({id:m.id, name:m.name, unit:m.servingUnit||'회', origUnit:m.servingUnit||'회', alt:altUnits(db, m), qty:m.servingQty, base:{qty:m.servingQty, ...Object.fromEntries(NUT.map(k=>[k, m[k]])), ...Object.fromEntries(MICRO.filter(k=>m[k]!=null).map(k=>[k, m[k]]))}, removed:false}))};
}
export const stepFor = unit => MASS.has(unit) ? 10 : 0.5;
// 4.26.0 대표님 지시: 식사 수정의 단위 칸에는 '그 음식에 실제로 맞는 단위'만. 무게를 알 때만 g ↔ 팩처럼 바꾸고 양도 함께 환산한다.
// (잘못 적힌 단위를 바로잡는 일은 식단 화면 '정리할 값'에서 한다.)
export function altUnits(db, m){
 const u = m.servingUnit||'회', g = Number(m.unitGrams) > 0 ? Number(m.unitGrams) : null;
 if(!MASS.has(u)) return g ? [{unit:'g', grams:g, from:u}] : [];
 const hit = x => x.name===m.name && !MASS.has(x.servingUnit||'회') && Number(x.unitGrams) > 0, f = (db.foods||[]).find(hit) || (db.meals||[]).findLast(hit);/* 5.22.3 한 번 알려 준 '1팩 = 몇 g'은 지난 기록에서 다시 쓴다 */
 return f ? [{unit:f.servingUnit, grams:Number(f.unitGrams), to:true}] : [];
}
export const unitChoices = row => [...new Set([row.origUnit, ...(row.alt||[]).map(a => a.unit), ...(row.alt||[]).filter(a => a.from).map(a => a.from)])];
// 단위 사이 양 환산(무게를 아는 경우). 못 바꾸면 null.
const tidy = (v, d) => v >= 1 ? Math.round(v*10**d)/10**d : Number(v.toPrecision(3)); // 작은 양이 0으로 반올림되지 않게
export function convertQty(row, qty, from, to, raw = false){
 if(from === to) return Number(qty);
 if(MASS.has(from) && MASS.has(to)) return Number(qty);
 for(const a of row.alt||[]){
  const grams = Number(a.grams), unitName = a.to ? a.unit : a.from, base = x => a.base ? x===a.base : MASS.has(x); if(!(grams>0)) continue;
  if(base(from) && to === unitName) return raw ? Number(qty)/grams : tidy(Number(qty)/grams, 2);
  if(from === unitName && base(to)) return raw ? Number(qty)*grams : tidy(Number(qty)*grams, 1);
 }
 return null;
}
// 5.22.3 대표님: 양 고치기에서 단위도 고른다. 무게를 모르는 단위면 '1팩은 몇 g'을 묻는다(사전에 흔한 무게가 있으면 미리 채움, 고칠 수 있음)
// alt.asked = 이 창에서 물어본 환산. base = g이 아닌 원래 단위를 기준으로 물은 것(1팩 = 6개)
export const askedOf = row => row.unit===row.origUnit ? null : (row.alt||[]).find(a => a.asked && (a.to ? a.unit===row.unit : MASS.has(row.unit))) || null;
export function pickUnit(row, u){
 const o = row.origUnit, oq = row.oq ?? convertQty(row, row.qty, row.unit, o) ?? row.base.qty;
 if(u!==o && convertQty(row, 1, o, u)==null && !(row.alt||[]).some(a => a.asked && (a.to ? a.unit===u : MASS.has(u)))){
  const g = n => portionOf(row.name, n)?.grams || '';
  row.alt = [...(row.alt||[]), MASS.has(u) ? {unit:u, grams:g(o), from:o, asked:true} : MASS.has(o) ? {unit:u, grams:g(u), to:true, asked:true} : {unit:u, grams:'', to:true, base:o, asked:true}];
 }
 row.unit = u; row.oq = oq; row.qty = convertQty(row, oq, o, u) ?? '';
}
// 4.4.1 점검 D-2: 단위를 바꾸면 같은 양을 다른 단위로 적은 것으로 보고 영양값은 그대로 둔다(양 비율은 같은 단위일 때만).
export function rowTotals(row){ const unitChanged = row.origUnit && row.unit && row.unit!==row.origUnit, conv = unitChanged ? convertQty(row, row.base.qty, row.origUnit, row.unit, true) : null; const f = unitChanged ? (!(conv>0) || Number(row.qty)===convertQty(row, row.base.qty, row.origUnit, row.unit) ? 1 : Number(row.qty)/conv) : row.base.qty>0 ? Number(row.qty)/row.base.qty : 0; return Object.fromEntries([...NUT, ...MICRO.filter(k => row.base[k]!=null)].map(k => [k, row.base[k]==null ? null : r1(row.base[k]*f)])); }
export function readQuickMeal(st, root){
 if(!root) return st;
 const v = id => root.querySelector('#'+id)?.value;
 st.newDate = v('qm-date') || st.newDate; st.time = v('qm-time') || st.time; const nm = root.querySelector('#qm-name'); if(nm) st.name = nm.value;
 st.rows.forEach((r, i) => { const q = Number(v(`qm-qty-${i}`)), u = v(`qm-unit-${i}`), prev = r.qty; if(u && u!==r.unit){ const c = convertQty(r, r.qty, r.unit, u); r.unit = u; if(c!=null) r.qty = c; } if(Number.isFinite(q) && q>0 && q!==Number(prev)) r.qty = q; });
 return st;
}
// 4.3.0 저장하면 무엇이 바뀌는지(개선안: 끼니 바구니)
export function mealDiff(st){ const q = st.rows.filter(r => !r.removed && Number(r.qty)!==Number(r.base.qty)).length, u = st.rows.filter(r => !r.removed && r.origUnit && r.unit!==r.origUnit).length, x = st.rows.filter(r => r.removed).length; const p = []; if(q) p.push(`${q}개 양 바꿈`); if(u) p.push(`${u}개 단위 바꿈`); if(x) p.push(`${x}개 뺌`); if(st.newDate!==st.date || (st.origTime!==undefined && st.time!==st.origTime)) p.push('날짜·시각 바꿈'); return p.join(' · ') || '바뀐 것 없음'; }
export function quickMealHTML(st){
 const live = st.rows.filter(r => !r.removed), tot = live.reduce((s, r) => { const t = rowTotals(r); for(const k of NUT) s[k] += t[k]||0; return s; }, {calories:0,carbs:0,protein:0,fat:0});
 return `<div class="qe"><div class="qe-meta qe-when">${qeDateBar(st.newDate)}<input id="qm-date" type="hidden" value="${h(st.newDate)}"><div class="qe-time-row" role="group" aria-label="먹은 시각">${(n => `<button type="button" class="chip" data-qm-shift="now">지금 ${n}</button><button type="button" class="chip" data-qm-shift="top">정각 ${n.slice(0, 2)}:00</button>`)(new Date().toTimeString().slice(0, 5))}<button type="button" class="chip" data-qm-shift="-10">−10분</button><button type="button" class="chip" data-qm-shift="-30">−30분</button><button type="button" class="chip" data-qm-shift="-60">−1시간</button><button type="button" class="chip" data-qm-shift="10">+10분</button><button type="button" class="chip" data-qm-shift="30">+30분</button><button type="button" class="chip" data-qm-shift="60">+1시간</button><input id="qm-time" class="qe-time" type="time" data-no-when value="${h(st.time)}" aria-label="먹은 시각 직접 입력"></div></div>
<div class="qe-name-row" role="group" aria-label="이 식사 이름"><input type="hidden" id="qm-name" value="${h(st.name||'')}">${[['', '시각대로'], ['아침', '아침'], ['점심', '점심'], ['간식', '간식'], ['저녁', '저녁'], ['야식', '야식']].map(([v, l]) => `<button type="button" class="chip${(st.name||'')===v ? ' active' : ''}" data-qm-name="${v}" aria-pressed="${(st.name||'')===v}">${l}</button>`).join('')}</div>
<ul class="qe-rows">${st.rows.map((r, i) => { const t = rowTotals(r); return `<li class="qe-row${r.removed?' removed':''}">${r.removed ? `<span class="qe-name"><s>${h(r.name)}</s> <small>빼기로 함</small></span><button type="button" class="text-button" data-qm-undo="${i}">되돌리기</button>` : /* 2026-12 화면 통일(큰 변경 4): 식사 기록의 이번 식사 줄과 같은 부품. 가운데 값을 누르면 양·단위·영양값 고치기 */`<div class="quick-picked-row"><div><strong>${h(r.name)}</strong><small>${fmt(t.calories)}kcal</small>${(() => { const is = foodIssue({servingQty:r.qty, servingUnit:r.unit, ...t}); return is ? `<small class="qe-warn">⚠ ${h(is.text)}</small>` : ''; })()}${unitChoices(r).length>1?`<select id="qm-unit-${i}" class="qe-unit-sel" aria-label="${h(r.name)} 단위">${unitChoices(r).map(u => `<option value="${h(u)}" ${u===r.unit?'selected':''}>${h(u)}</option>`).join('')}</select>`:''}</div><div class="quick-picked-actions"><span class="qp-qty"><button type="button" class="qp-step" data-qm-step="${i}" data-d="-1" aria-label="${h(r.name)} 줄이기">−</button><button type="button" class="qp-val" data-meal-edit="${h(r.id)}" aria-label="${h(r.name)} 양·영양값 고치기">${fmt(r.qty,2)}${h(r.unit)}</button><button type="button" class="qp-step" data-qm-step="${i}" data-d="1" aria-label="${h(r.name)} 늘리기">+</button></span><button type="button" data-qm-remove="${i}" aria-label="${h(r.name)} 빼기">×</button></div></div>`}</li>`; }).join('')}</ul>
<p class="qe-total">이 식사 <b>${fmt(tot.calories)}kcal</b> · 탄${fmt(tot.carbs)}g 단${fmt(tot.protein)}g 지${fmt(tot.fat)}g<i class="i-tip" tabindex="0" title="양을 바꾸면 칼로리·탄단지도 같은 비율로 바뀌어요. 단위는 무게를 아는 음식만 바꿀 수 있어요. 음식 이름이나 영양값 자체는 '영양값 고치기'에서 고쳐요.">ⓘ</i></p>
<div class="actions qe-actions"><button type="button" class="button qm-save-btn" id="qm-save">저장</button><button type="button" class="button secondary" id="qm-add">음식 추가</button><button type="button" class="text-button qe-del" id="qm-delete-all">이 식사 지우기</button></div></div>`;
}
// 5.22.3 대표님: 기록한 음식은 대부분 양만 고친다 → 양만 묻는 창이 먼저, 영양값은 그 안에서
export const qtyLine = r => { const t = rowTotals(r); return `${fmt(t.calories)}kcal · 탄 ${fmt(t.carbs,1)}g · 단 ${fmt(t.protein,1)}g · 지 ${fmt(t.fat,1)}g`; };
export function mealQtyHTML(r, {grams = [100,200,210,250,300], usual = []} = {}){
 const u = r.unit, st = stepFor(u), list = [...new Set([...(MASS.has(u) ? grams : [0.5,1,1.5,2,3]), ...(u===r.origUnit ? [...usual, Number(r.base.qty)] : [])])].sort((a, b) => a-b);
 const ask = askedOf(r), units = [...new Set([...unitChoices(r), ...MEAL_UNITS])], one = ask && (ask.to ? ask.unit : ask.from);
 return `<div class="quick-overlay mq"><h3>${h(r.name)}</h3><div class="chip-row" role="group" aria-label="양 단위">${units.map(x => `<button type="button" class="chip ${x===u?'active':''}" data-mq-unit="${h(x)}" aria-pressed="${x===u}">${h(x)}</button>`).join('')}</div>${ask ? `<label class="mq-per"><span>1${h(one)}</span><span aria-hidden="true">=</span><input id="mq-per" type="number" inputmode="decimal" min="0.01" step="any" value="${h(ask.grams)}" aria-label="1${h(one)}의 양"><span>${h(ask.to ? ask.base||r.origUnit : u)}</span></label>` : ''}<div class="chip-row">${list.map(q => `<button type="button" class="chip ${q===Number(r.qty)?'active':''}" data-mq-set="${q}">${fmt(q,2)}${h(u)}</button>`).join('')}</div><div class="qs-steppers q-qty-box"><div class="qs-field"><span class="qs-label">먹은 양 · ${h(u)}</span><div class="qs-row"><button type="button" class="qs-btn" data-mq-step="-${st}" aria-label="줄이기">−</button><input id="mq-qty" type="number" inputmode="decimal" min="0.01" step="any" value="${h(r.qty)}" aria-label="먹은 양"><button type="button" class="qs-btn" data-mq-step="${st}" aria-label="늘리기">+</button></div></div></div><p class="quick-food-macro" id="mq-macro" aria-live="polite">${qtyLine(r)}</p><button type="button" class="text-button q-food-fix" data-meal-full="${h(r.id)}">이름·영양값 고치기</button><button type="button" class="button" id="mq-save">저장</button></div>`;
}
export function applyQuickMeal(db, st){
 const ids = new Set(st.rows.map(r => r.id)), byId = new Map((db.meals||[]).map(m => [m.id, m]));
 if(!/^\d{2}:\d{2}$/.test(st.time)) throw Error('먹은 시각을 확인해 주세요.');
 const at = atOf(st.newDate, st.time); if(Number.isNaN(at.getTime())) throw Error('날짜를 확인해 주세요.');
 // 4.4.3 끼니 칸을 없앴다(화면은 식사N + 시각). 묶음 번호 없는 예전 기록은 고친 이 식사에만 번호를 붙여 한 식사로 유지한다.
 const gid = String(st.key||'').startsWith('legacy:') ? `g-${st.date}-${String(st.key).slice(7)}-${Date.now().toString(36)}` : '';
 /* 2026-12-18 대표님: 한 끼는 통째로 — 예정 음식이 하나라도 있으면 이 끼니 전체가 예정(먹었어요로 함께 확정) */const groupPlanned = st.rows.some(r => byId.get(r.id)?.planned === true);
 const kept = st.rows.filter(r => !r.removed).map(r => { const m = byId.get(r.id); if(!m) return null; const t = rowTotals(r); return cleanMeal({...m, ...(st.only ? {} : {planned:groupPlanned||isFuture(at), date:st.newDate, slot:m.slot||'식사', mealGroupId:m.mealGroupId||gid, loggedAt:at.toISOString()}), servingQty:r.qty, servingUnit:r.unit||m.servingUnit, ...(r.unit && !MASS.has(r.unit) && r.unit!==r.origUnit ? (a => a ? {unitGrams:a.base ? a.grams*Number(m.unitGrams||0) : a.grams} : {})((r.alt||[]).find(x => x.to && x.unit===r.unit)) : {}), ...t, aiEstimate:rescaleEstimate(m, t), updatedAt:new Date().toISOString()}); }).filter(Boolean);
 // 단위를 바로잡았으면 같은 이름·옛 단위의 저장된 음식도 함께 바로잡는다(다음에 또 잘못 나오지 않게)
 // 4.4.1 점검 D-2: 값도 새 단위 기준(1단위당·100당)으로 바꿔 넣는다. 같은 이름·새 단위가 이미 있으면 하나로.
 const fixes = st.rows.filter(r => !r.removed && r.unit && byId.get(r.id) && (byId.get(r.id).servingUnit||'회')!==r.unit && convertQty(r, 1, r.origUnit, r.unit)==null).map(r => { const t = rowTotals(r), fac = unitFactor(r.qty, r.unit) || 1; return {name:byId.get(r.id).name, from:byId.get(r.id).servingUnit||'회', to:r.unit, replace:Number(r.qty)===Number(byId.get(r.id).servingQty||1), per:Object.fromEntries(Object.keys(t).map(k => [k, t[k]==null ? null : Math.round(t[k]/fac*10)/10]))}; }).filter(z => NUT.some(k => z.per[k]!=null)); /* 4.27.0 DAT-01: 영양값이 모두 빈 기록으로는 내 음식을 덮어쓰지 않는다(그러면 저장이 잠겼다) */
 let foods = db.foods;
 // 4.11.0 점검 R-6: 양은 그대로 두고 단위만 바꿨으면 '잘못 적은 단위 바로잡기'로 보고 저장된 음식을 고친다.
 // 양까지 함께 바꿨으면 뜻이 애매하므로 원래 음식은 그대로 두고 새 단위 음식만 없을 때 하나 더 만든다.
 if(fixes.length){ const now = new Date().toISOString(), fixR = fixes.filter(z => z.replace), fixA = fixes.filter(z => !z.replace);
  foods = (db.foods||[]).filter(f => !fixR.some(z => z.name===f.name && z.to===(f.servingUnit||'회'))).map(f => { const x = fixR.find(z => z.name===f.name && z.from===(f.servingUnit||'회')); if(!x) return f; const {unitGrams, ...rest} = f; return {...rest, servingUnit:x.to, ...x.per, updatedAt:now}; });
  for(const x of fixA){ const src = foods.find(f => f.name===x.name && (f.servingUnit||'회')===x.from); if(!src || foods.some(f => f.name===x.name && (f.servingUnit||'회')===x.to)) continue; const {unitGrams, id, ...rest} = src; foods = [...foods, {...rest, id:`f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`, servingQty:1, servingUnit:x.to, ...x.per, createdAt:now, updatedAt:now}]; } }
 if(st.only) return {...db, foods, meals:(db.meals||[]).map(m => kept.find(k => k.id===m.id) || m)}; // 양 고치기: 이 음식만, 같은 끼니의 시각·예정·묶음은 그대로
 const finalKey = kept[0]?.mealGroupId || st.key, names = {...(db.settings?.mealNames||{})}; delete names[st.key]; if(st.name && finalKey) names[finalKey] = st.name; else delete names[finalKey];
 return {...db, foods, meals:[...(db.meals||[]).filter(m => !ids.has(m.id)), ...kept], settings:{...db.settings, mealNames:names}};
}

// ── 운동 ──
export function quickWorkoutState(w, gyms=[]){
 if(!w) return null;
 const at = new Date(w.loggedAt||w.createdAt||''); return {id:w.id, date:w.date, title:w.title||'', gym:w.gymName||'', gyms:[...new Set([...(gyms||[]), ...(w.gymName?[w.gymName]:[])])], time:Number.isNaN(at.getTime())?'':hhmm(at.toISOString()), duration:w.duration??'', ex:(w.exercises||[]).map(e => ({id:e.id, name:e.name, kind:e.kind, weightBasis:e.weightBasis, handCount:e.handCount, repBasis:e.repBasis, removed:false, sets:(e.sets||[]).map(s => ({id:s.id, weight:s.originalWeight??s.weight, unit:s.originalUnit||s.unit||'kg', reps:s.reps, completed:s.completed!==false, removed:false, ...(s.easy?{feel:feelText(s.rpe)}:{})})), durationMin:e.durationMin, distanceKm:e.distanceKm}))};
}
export function readQuickWorkout(st, root){
 if(!root) return st;
 const v = id => root.querySelector('#'+id);
 st.date = v('qw-date')?.value || st.date; st.title = v('qw-title')?.value ?? st.title; const gc = v('qw-gym-custom'); if(gc && gc.value.trim()) st.gym = gc.value.trim(); st.time = v('qw-time')?.value ?? st.time; const du = v('qw-duration'); if(du) st.duration = du.value;
 st.ex.forEach((e, i) => { if(e.kind==='cardio'){ const d=v(`qw-${i}-dur`), k=v(`qw-${i}-km`); if(d) e.durationMin = d.value===''?null:Number(d.value); if(k) e.distanceKm = k.value===''?null:Number(k.value); return; }
  e.sets.forEach((s, j) => { const w = v(`qw-${i}-${j}-w`), r = v(`qw-${i}-${j}-r`), c = v(`qw-${i}-${j}-c`); if(w) s.weight = w.value===''?null:Number(w.value); if(r) s.reps = r.value===''?null:Number(r.value); if(c) s.completed = c.checked; }); });
 return st;
}
export function quickWorkoutHTML(st){
 const vol = st.ex.filter(e=>!e.removed&&e.kind!=='cardio').reduce((s, e) => { return s + e.sets.filter(x=>!x.removed&&x.completed).reduce((a, x) => a + setVolume(e, {...x, weight:Number(x.weight)||0, unit:x.unit||e.unit||'kg', reps:Number(x.reps)||0, side:x.side}), 0); }, 0);
 const sets = st.ex.filter(e=>!e.removed).reduce((s, e) => s + e.sets.filter(x=>!x.removed&&x.completed&&x.type!=='웜업').length, 0);
 return `<div class="qe"><div class="qe-meta"><label class="field">날짜<input id="qw-date" type="date" value="${h(st.date)}"></label><label class="field">운동한 시각<input id="qw-time" type="time" value="${h(st.time)}"></label><label class="field">운동 시간(분)<input id="qw-duration" type="number" inputmode="numeric" min="0" step="1" value="${h(st.duration)}" placeholder="예: 60"></label></div><label class="field">운동 이름<input id="qw-title" value="${h(st.title)}" placeholder="예: 하체"></label><div class="field qe-gym"><span>헬스장</span><div class="chips">${(st.gyms||[]).map(g => `<button type="button" class="chip${g===st.gym?' active':''}" data-qw-gym="${h(g)}" aria-pressed="${g===st.gym}">${h(g)}</button>`).join('')}<button type="button" class="chip${st.gym?'':' active'}" data-qw-gym="" aria-pressed="${!st.gym}">없음</button></div><input id="qw-gym-custom" aria-label="헬스장 이름" placeholder="다른 곳이면 이름 입력" value=""></div>
${st.ex.map((e, i) => e.removed ? `<div class="qe-ex removed"><span><s>${h(e.name)}</s> <small>종목 빼기로 함</small></span><button type="button" class="text-button" data-qw-exundo="${i}">되돌리기</button></div>` : `<div class="qe-ex"><div class="qe-ex-head"><b>${h(e.name)}</b><button type="button" class="text-button qe-del" data-qw-exremove="${i}">종목 빼기</button></div>${e.kind==='cardio' ? `<div class="qe-cardio"><label class="field">시간 분<input id="qw-${i}-dur" type="number" inputmode="decimal" min="0" step="any" value="${h(e.durationMin??'')}"></label><label class="field">거리 km<input id="qw-${i}-km" type="number" inputmode="decimal" min="0" step="any" value="${h(e.distanceKm??'')}"></label></div>` : `<div class="qe-sets"><div class="qe-set qe-set-head" aria-hidden="true"><span>세트</span><span>무게</span><span>횟수</span><span>완료</span><span></span></div>${e.sets.map((s, j) => s.removed ? '' : `<div class="qe-set"><span class="qe-n">${e.sets.slice(0, j+1).filter(x=>!x.removed).length}</span><label class="qe-in"><input id="qw-${i}-${j}-w" type="number" inputmode="decimal" min="0" step="any" value="${h(s.weight??'')}"${s.feel&&s.weight==null?` placeholder="${h(s.feel)}"`:''} aria-label="${h(e.name)} 세트 무게"><small>${h(s.unit)}</small></label><label class="qe-in"><input id="qw-${i}-${j}-r" type="number" inputmode="numeric" min="0" step="1" value="${h(s.reps??'')}" aria-label="${h(e.name)} 세트 횟수"><small>회</small></label><label class="qe-check"><input id="qw-${i}-${j}-c" type="checkbox" ${s.completed?'checked':''} aria-label="완료"></label><button type="button" class="qe-x" data-qw-setremove="${i}:${j}" aria-label="이 세트 지우기">×</button></div>`).join('')}</div><button type="button" class="text-button qe-add" data-qw-setadd="${i}">＋ 세트 추가</button>`}</div>`).join('')}
<p class="qe-total">완료 <b>${sets}세트</b>${vol||!st.ex.some(e=>e.sets.some(x=>x.feel&&x.weight==null))?` · 볼륨 ${fmt(vol)}kg`:''}</p>
<div class="actions qe-actions"><button type="button" class="button" id="qw-save">저장</button><button type="button" class="button secondary" data-work-edit="${h(st.id)}">자세히 고치기</button><button type="button" class="text-button qe-del" id="qw-delete">이 운동 지우기</button></div></div>`;
}
export function applyQuickWorkout(db, st){
 const w = (db.workouts||[]).find(x => x.id===st.id); if(!w) throw Error('운동 기록을 찾지 못했어요.');
 const exById = new Map(w.exercises.map(e => [e.id, e]));
 const exercises = st.ex.filter(e => !e.removed).map(e => { const orig = exById.get(e.id) || {}; if(e.kind==='cardio') return {...orig, durationMin:e.durationMin, distanceKm:e.distanceKm};
  const setById = new Map((orig.sets||[]).map(s => [s.id, s]));
  const easyEx = (orig.sets||[]).some(x => x.easy); const sets = e.sets.filter(s => !s.removed).map(s => { const o = setById.get(s.id) || (easyEx && (s.weight===null || s.reps===null) ? {easy:true} : {}); if((s.weight===null || s.reps===null) && !o.easy) throw Error(`${e.name}: 무게와 횟수를 모두 넣어 주세요.`); return {...o, id:o.id||s.id, weight:s.weight, originalWeight:s.weight, unit:s.unit, originalUnit:s.unit, reps:s.reps, completed:s.completed}; });
  if(!sets.length) throw Error(`${e.name}: 세트가 하나도 없으면 ‘종목 빼기’를 눌러 주세요.`);
  return {...orig, sets}; });
 if(!exercises.length) throw Error('남은 종목이 없어요. 운동을 지우려면 ‘이 운동 지우기’를 눌러 주세요.');
 const next = cleanWorkout({...w, planned:w.planned===true||(st.time?isFuture(`${st.date}T${st.time}:00`):false), date:st.date, title:st.title, gymName:st.gym||'', exercises, ...(st.time?{loggedAtTime:st.time}:{}), duration:st.duration===''||st.duration==null?null:Number(st.duration), updatedAt:new Date().toISOString()});
 return {...db, workouts:db.workouts.map(x => x.id===w.id ? next : x)};
}
