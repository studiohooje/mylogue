// 4.3.0 식단 흐름(대표님 요청): 식단 점수·칼로리·탄수·단백질·지방을 색깔별 그래프로. 예정 식사는 넣지 않는다.
// 4.4.0 탭 대신 한눈에 보는 대시보드(목표 띠형): 위층 점수·칼로리(큰 카드), 아래층 탄수·단백질·지방. 좁은 폭에서는 탄단지가 한 카드 안 목록.
// 식단 점수(100점) — 목표 칼로리와 목표 탄단지 기준
//  · 칼로리 40점: 목표 ±5% 안이면 만점, ±50% 벗어나면 0점(그 사이 직선)
//  · 단백질 25점: 모자라면 더 크게 깎고(목표의 40%면 0점), 넘치는 건 130%까지 괜찮다
//  · 탄수 20점·지방 15점: ±10% 안이면 만점, ±60% 벗어나면 0점
//  탄단지 목표가 없으면 칼로리만으로 100점 환산.
import {plannedToggle} from './nutrition-goals.js';
import {mealTotals} from './domain.js';
import {prefsOf, resetHour} from './prefs.js';
import {scoreBasis, isGainPhase} from './score-lock.js';
import {lineChart, hoverButton} from './band-chart.js';
import {goalsOn} from './macro-plan.js';

const esc = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const clamp = v => Math.max(0, Math.min(1, v));
const band = (d, full, zero) => d<=full ? 1 : d>=zero ? 0 : 1 - (d-full)/(zero-full);
const CW = () => Math.max(320, Math.min(760, ((globalThis.innerWidth||700) > 760 ? 760 : (globalThis.innerWidth||700) - 56)));
const n0 = v => Math.round(Number(v)||0).toLocaleString('ko-KR');

export const METRICS = [
 ['score','식단 점수','점','#b8aaf2'],
 ['calories','칼로리','kcal','#8ce4e0'],
 ['carbs','탄수화물','g','#f0d466'],
 ['protein','단백질','g','#6fd6a3'],
 ['fat','지방','g','#ff7b93'],
];

// 5.0.4 대표님: 증량(벌크업) 중이 아니면 조금 덜 먹은 날은 깎지 않는다 — 칼로리·탄수·지방의 '괜찮은 범위'를 아래쪽으로 넓게.
//  칼로리: 목표의 75%~110%면 만점(아래로 35%에서 0점), 넘치는 쪽은 그대로(+10% 만점, +60% 0점)
//  탄수·지방: 목표의 70%~115%면 만점(아래로 30%에서 0점). 단백질은 모자라면 회복에 안 좋아 그대로.
//  증량 중(페이즈 벌크·린벌크 또는 목표 '증량')이면 예전처럼 위아래 같은 폭.
export {isGainPhase} from './score-lock.js';
// 2026-12-21 대표님: 점수 숫자 색은 Warcraft Logs 등급 색 그대로(공식 애드온 ArchonTooltip의 Private.Colors·구간)
export const PARSE_TIERS = [[100, 'p-art', '100'], [99, 'p-ast', '99'], [95, 'p-leg', '95~98'], [75, 'p-epi', '75~94'], [50, 'p-rar', '50~74'], [25, 'p-unc', '25~49'], [0, 'p-com', '0~24']];
export const parseTone = v => v == null || !isFinite(v) ? '' : PARSE_TIERS.find(([min]) => Number(v) >= min)?.[1] || 'p-com';
// 2026-12-21 대표님: 범례는 숨겨 두고 PC는 마우스를 올릴 때, 폰은 누를 때만(.p-tip 안에 넣어 :hover·:focus로 보임)
export const parseLegendHTML = () => `<span class="p-legend" role="tooltip">${PARSE_TIERS.map(([, c, t]) => `<span class="${c}">${t}</span>`).join('')}</span>`;
export const RANGE = (s = {}) => isGainPhase(s)
 ? {calories:[0.9, 1.1], carbs:[0.85, 1.15], fat:[0.85, 1.15], protein:[0.9, 1.35]}
 : {calories:[0.75, 1.1], carbs:[0.7, 1.15], fat:[0.7, 1.15], protein:[0.9, 1.35]};
const side = (r, [lo, hi], loZero, hiZero) => r < lo ? clamp(1 - (lo - r) / (lo - loZero)) : r > hi ? clamp(1 - (r - hi) / (hiZero - hi)) : 1;
// 1판(2026-11-28까지): 칼로리 40·단백질 25·탄수 20·지방 15를 따로
function scoreV1(t, b){
 const goal = b.calorieGoal, gain = b.gain;
 const cal = side(t.calories/goal, gain ? [0.9, 1.1] : [0.75, 1.1], gain ? 0.4 : 0.35, 1.6);
 if(!b.carbsGoal || !b.proteinGoal || !b.fatGoal) return {total:Math.round(cal*100), parts:{calories:Math.round(cal*100)}};
 const pm = t.protein/b.proteinGoal, mr = gain ? [0.85, 1.15] : [0.7, 1.15];
 const pro = clamp(1 - Math.max(0, 0.95-pm)/0.65 - Math.max(0, pm-1.35)/1.0);
 const carb = side(t.carbs/b.carbsGoal, mr, 0.3, 1.7), fat = side(t.fat/b.fatGoal, mr, 0.3, 1.7);
 const parts = {calories:Math.round(cal*40), protein:Math.round(pro*25), carbs:Math.round(carb*20), fat:Math.round(fat*15)};
 return {total:parts.calories + parts.protein + parts.carbs + parts.fat, parts};
}
// 2판(2026-11-29~, 대표님): 칼로리 40·단백질 25·탄지 35
//  · 탄지: 탄수×4+지방×9 합계를 목표 합계와 비교 — 지방이 넘친 만큼 탄수를 줄였으면 안 깎는다
//    바닥선: 지방이 그날 칼로리의 20% 미만이면, 운동한 날 탄수가 목표의 절반 미만이면 그만큼 깎는다
//  · 단백질: 목표의 90%면 만점
//  · 의도적 커팅(단백질 90% 이상): 칼로리·탄지 만점 하한을 기초대사량까지(목표의 60~75% 사이). 없으면 60%
//  · 만회: 어제 목표보다 넘친 양의 절반만큼 오늘 만점 하한을 내림(60%까지, 어제 하루만)
//  · 증량 중이면 커팅·만회 없이 위아래 같은 폭
function scoreV2(t, b, {yCal, workout} = {}){
 const goal = b.calorieGoal, gain = b.gain, pm = b.proteinGoal ? t.protein/b.proteinGoal : null;
 let L = gain ? 0.9 : 0.75;
 if(!gain){
  if(pm != null && pm >= 0.9) L = Math.min(L, b.bmr ? Math.max(0.6, Math.min(0.75, b.bmr/goal)) : 0.6);
  if(yCal > goal) L = Math.max(0.6, Math.min(L, 0.75 - (yCal/goal - 1)/2));
 }
 const gap = gain ? 0.5 : 0.4;
 const cal = side(t.calories/goal, [L, 1.1], L - gap, 1.6);
 if(!b.carbsGoal || !b.proteinGoal || !b.fatGoal) return {total:Math.round(cal*100), parts:{calories:Math.round(cal*100)}};
 const pro = clamp(1 - Math.max(0, 0.9-pm)/0.6 - Math.max(0, pm-1.35)/1.0);
 const Lm = gain ? 0.85 : Math.min(0.7, L);
 let mix = side((t.carbs*4 + t.fat*9)/(b.carbsGoal*4 + b.fatGoal*9), [Lm, 1.15], Lm - 0.4, 1.7);
 const fatShare = t.calories > 0 ? t.fat*9/t.calories : 1;
 if(fatShare < 0.2) mix *= clamp(fatShare/0.2);
 if(workout && t.carbs/b.carbsGoal < 0.5) mix *= clamp(t.carbs/b.carbsGoal/0.5);
 const parts = {calories:Math.round(cal*40), protein:Math.round(pro*25), mix:Math.round(mix*35)};
 return {total:parts.calories + parts.protein + parts.mix, parts};
}
export const overCut = r => r <= 1.4 ? 1 : clamp(1 - (r - 1.4) / 1.2);
// 3판(2026-12-06~, 대표님): 칼로리 35·단백질 25·탄지 균형 25·지방 15 (저탄고지면 지방 15 대신 탄수 15)
//  · 지방 15점: 목표의 50~110%면 만점(덜 먹은 건 너그럽게, 25% 아래면 0). 넘치면 — 130%까지 조금(0.8), 160%까지 많이(0.4), 200%면 거의 0
//  · 탄지 균형 25점: 2판처럼 탄수×4+지방×9 합계로 보되, 지방이 130%를 넘으면 균형도 깎고(200%면 절반), 탄수가 140%를 넘어도 깎는다
//  · 칼로리·단백질·만회·의도적 커팅은 2판과 같다
const lerp = (r, x0, x1, y0, y1) => y0 + (y1 - y0) * (r - x0) / (x1 - x0);
export const fatPart = r => r < 0.5 ? clamp((r - 0.25) / 0.25) : r <= 1.1 ? 1 : r <= 1.3 ? lerp(r, 1.1, 1.3, 1, 0.8) : r <= 1.6 ? lerp(r, 1.3, 1.6, 0.8, 0.4) : r <= 2 ? lerp(r, 1.6, 2, 0.4, 0.05) : clamp(lerp(r, 2, 2.5, 0.05, 0));
export const fatBalanceCut = r => r <= 1.3 ? 1 : Math.max(0.5, lerp(r, 1.3, 2, 1, 0.5));
function scoreV3(t, b, ctx = {}){
 const base = scoreV2(t, b, ctx);
 if(!b.carbsGoal || !b.proteinGoal || !b.fatGoal) return base;
 const cal = base.parts.calories / 40, pro = base.parts.protein / 25;
 const gain = b.gain, pm = t.protein / b.proteinGoal; let L = gain ? 0.9 : 0.75;
 if(!gain){ if(pm >= 0.9) L = Math.min(L, b.bmr ? Math.max(0.6, Math.min(0.75, b.bmr/b.calorieGoal)) : 0.6); if(ctx.yCal > b.calorieGoal) L = Math.max(0.6, Math.min(L, 0.75 - (ctx.yCal/b.calorieGoal - 1)/2)); }
 const Lm = gain ? 0.85 : Math.min(0.7, L), fr = t.fat / b.fatGoal, cr = t.carbs / b.carbsGoal;
 let bal = side((t.carbs*4 + t.fat*9)/(b.carbsGoal*4 + b.fatGoal*9), [Lm, 1.15], Lm - 0.4, 1.7);
 /* 저탄고지: 지방 대신 탄수 넘침을 본다(탄수는 덜 먹을수록 괜찮고, 운동일 탄수 바닥선도 없음). 지방은 140% 넘어야 조금 */
 if(b.lowCarb){ bal *= fatBalanceCut(cr) * overCut(fr); const parts = {calories:Math.round(cal*35), protein:Math.round(pro*25), mix:Math.round(bal*25), carbs:Math.round((cr <= 1.1 ? 1 : fatPart(cr))*15)}; return {total:parts.calories + parts.protein + parts.mix + parts.carbs, parts}; }
 if(ctx.workout && cr < 0.5) bal *= clamp(cr/0.5);
 bal *= fatBalanceCut(fr) * overCut(cr);
 const parts = {calories:Math.round(cal*35), protein:Math.round(pro*25), mix:Math.round(bal*25), fat:Math.round(fatPart(fr)*15)};
 return {total:parts.calories + parts.protein + parts.mix + parts.fat, parts};
}
// b: 그날 기준(scoreBasis) 또는 설정, ctx: {yCal 어제 칼로리, workout 운동한 날}
export function dietScore(t, b = {}, ctx = {}){
 if(b.v == null) b = {v:3, calorieGoal:Number(b.calorieGoal)||0, carbsGoal:Number(b.carbsGoal)||0, proteinGoal:Number(b.proteinGoal)||0, fatGoal:Number(b.fatGoal)||0, gain:isGainPhase(b), bmr:b.bmr||null};
 if(!t || !b.calorieGoal || !(t.calories>0)) return null;
 return b.v === 1 ? scoreV1(t, b) : b.v >= 3 ? scoreV3(t, b, ctx) : scoreV2(t, b, ctx);
}
const dayMeals = (db, date) => (db.meals||[]).filter(m => m.date===date && !m.planned);
const prevDay = date => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate()-1); return ymd(d); };
// 그날 점수(고정된 기준 사용). 식사가 없으면 null
export function dayScore(db, date){
 const meals = dayMeals(db, date); if(!meals.length) return null;
 const y = dayMeals(db, prevDay(date)), yCal = y.length ? mealTotals(y).calories : 0;
 const workout = (db.workouts||[]).some(w => w.date===date && !w.planned);
 return dietScore(mealTotals(meals), scoreBasis(db, date), {yCal, workout});
}

// 5.13.12 대표님(안전장치 1차): 점수는 하루가 끝났을 때만. 끝났는지는 그 사람의 '하루가 바뀌는 시각'(생활 패턴)으로.
// k: none(식사 없음) · open(진행 중) · fasting(단식) · partial(일부만) · check(끝났는데 목표 60% 미만, 상태 안 고름 → 물어봄) · done(점수)
export function dayStatus(db, date, now = new Date()){
 const st = db.dayStates?.[date], meals = dayMeals(db, date);
 if(st === 'fasting') return {k: meals.length ? 'pfast' : 'fasting'}; /* 5.13.12 공식 이름: 의도적 단식(안 먹음)·부분 단식(일부러 덜 먹음) */
 if(!meals.length) return {k: 'none'};
 /* 5.13.19 식사를 저장하면 앱이 '일부 기록'을 자동으로 붙여 왔다(=하루 완료를 아직 안 누름). 대표님이 직접 '일부만 적었어요'를 고른 날만 점수에서 뺀다 */
 if(st === 'partial' && db.settings?.dietMarks?.[date] === 'partial') return {k: 'partial'};
 const sc = dayScore(db, date), rh = resetHour(prefsOf(db)), end = new Date(`${date}T00:00:00`); end.setDate(end.getDate() + 1); end.setHours(rh, 0, 0, 0);
 if(st === 'complete') return {k: 'done', score: sc};
 /* 5.13.24 대표님: 다 먹었는데 밤까지 점수가 안 보임 → 하루가 안 끝났어도 목표의 60% 이상이면 지금 점수(live)를 보여 줌. 그보다 적으면 '진행 중' */
 if(now < end){ const g0 = Number(goalsOn(db.settings, date).calorieGoal) || 0; return g0 && mealTotals(meals).calories >= g0 * 0.6 ? {k: 'live', score: sc} : {k: 'open', score: sc}; }
 const g = Number(goalsOn(db.settings, date).calorieGoal) || 0;
 if(g && mealTotals(meals).calories < g * 0.6) return {k: 'check', score: sc};
 return {k: 'done', score: sc};
}
// 5.13.19 대표님: 화면·리포트에 쓰는 하루 상태 — 직접 고른 것(하루 완료·단식·미기록·일부만) 우선, 아니면 하루가 끝났고 확인이 필요 없으면 자동으로 '하루 완료', 아직이면 ''(정하지 않음)
export function effectiveDietState(db, date, now = new Date()){
 const st = db.dayStates?.[date], has = dayMeals(db, date).length > 0;
 if(st === 'fasting' || st === 'complete') return has || st === 'fasting' ? st : 'unrecorded';
 if(st === 'partial' && db.settings?.dietMarks?.[date] === 'partial') return 'partial';
 if(!has) return 'unrecorded';
 return dayStatus(db, date, now).k === 'done' ? 'complete' : '';
}
export const finalScore = (db, date, now) => { const x = dayStatus(db, date, now); return x.k === 'done' ? x.score?.total ?? null : null; };
export const STATUS_WORD = {open: '진행 중', fasting: '의도적 단식', pfast: '부분 단식', partial: '일부만 기록', check: '확인 필요'};
export const scoreWord = v => v==null ? '' : v>=90 ? '아주 좋아요' : v>=75 ? '좋아요' : v>=60 ? '보통' : '아쉬워요';

// 날짜별 값(예정 제외). end까지 days일.
// plan: 보는 날(end)만 먹을 예정인 식사까지 넣어 계산(저장·공유하는 점수는 늘 실제로 먹은 것만)
export function dietSeries(db, {days = 30, end, plan = false} = {}){
 const e = new Date(`${end||ymd(new Date())}T12:00:00`), out = [], s = db.settings||{};
 for(let i=days-1; i>=0; i--){
  const d = new Date(e); d.setDate(e.getDate()-i); const date = ymd(d);
  const ate = dayMeals(db, date).length > 0, use = plan && i===0 ? {...db, meals:(db.meals||[]).map(m => m.date===date && m.planned ? {...m, planned:false} : m)} : db;
  const meals = dayMeals(use, date);
  if(!meals.length){ out.push({date, calories:null, carbs:null, protein:null, fat:null, score:null}); continue; }
  const t = mealTotals(meals), ds = dayStatus(use, date), sc = ds.k === 'done' || ds.k === 'live' ? ds.score : null;
  out.push({date, calories:t.calories, carbs:t.carbs, protein:t.protein, fat:t.fat, score:sc?.total ?? null, parts:sc?.parts||null, status:ds.k, ate});
 }
 return out;
}

const md = d => `${Number(d.slice(5,7))}/${Number(d.slice(8,10))}`;
const PARTS1 = [['calories','칼로리',40],['protein','단백질',25],['carbs','탄수',20],['fat','지방',15]], PARTS2 = [['calories','칼로리',40],['protein','단백질',25],['mix','탄지',35]];
const partsOf = p => p?.mix==null ? PARTS1 : p.fat!=null ? [['calories','칼로리',35],['protein','단백질',25],['mix','탄지 균형',25],['fat','지방',15]] : p.carbs!=null ? [['calories','칼로리',35],['protein','단백질',25],['mix','탄지 균형',25],['carbs','탄수',15]] : PARTS2; // 5.13.64 3판은 네 칸
const color = k => k==='mix' ? '#f6a984' : METRICS.find(m => m[0]===k)[3];

// 5.18.9 대표님: 오늘 점수에서 가장 많이 깎인 항목 하나를 쉬운 말로. 진행 중인 날 모자란 건 '아직'
export function scoreWhy(day, s = {}){
 const parts = day?.parts, list = partsOf(parts);
 if(!parts || !list.length) return {text:'', cut:0};
 const [k, , mx] = list.reduce((a, b) => (b[2]-(parts[b[0]]??b[2])) > (a[2]-(parts[a[0]]??a[2])) ? b : a), cut = mx - (parts[k] ?? mx);
 if(cut <= 0) return {text:'깎인 점수가 없어요', cut:0};
 const g = key => Number(s[key]) || null, over = (val, goal) => goal && val != null ? val > goal : null, live = day.status === 'live', bit = cut <= 3 ? '조금 ' : '';
 const under = w => `${live ? '아직 ' : ''}${w} ${bit}모자라요`;
 const text = k === 'calories' ? (over(day.calories, g('calorieGoal')) ? `칼로리가 ${bit}넘었어요` : `${live ? '아직 ' : ''}${bit}덜 먹었어요`)
  : k === 'protein' ? (over(day.protein, g('proteinGoal')*1.35) ? '단백질이 많아요' : under('단백질이'))
  : k === 'fat' ? (over(day.fat, g('fatGoal')) ? `지방이 ${bit}많아요` : under('지방이'))
  : k === 'carbs' ? (over(day.carbs, g('carbsGoal')) ? `탄수가 ${bit}많아요` : under('탄수가'))
  : (over(day.fat, g('fatGoal')) ? `지방이 ${bit}많아요` : over(day.carbs, g('carbsGoal')) ? `탄수가 ${bit}많아요` : '탄수·지방이 한쪽으로 기울었어요');
 return {text, cut};
}

function tile(series, k, s, big, toggle = ''){
 const [, label, unit, c] = METRICS.find(m => m[0]===k);
 const goal = k==='score' ? null : k==='calories' ? Number(s.calorieGoal)||null : Number(s[`${k}Goal`])||null;
 const rg = RANGE(s)[k], lo = k==='score' ? 80 : goal ? goal*rg[0] : null, hi = k==='score' ? 100 : goal ? goal*rg[1] : null;
 const vals = series.map(x => x[k]), rec = vals.filter(v => v!=null), last = series.at(-1), v = last[k], n = series.length;
 const live = last.date===ymd(new Date()) && new Date().getHours()<21, done = live ? series.slice(0, -1).map(x => x[k]).filter(v => v!=null) : rec;
 const hit = lo!=null ? done.filter(x => x>=lo && x<=hi).length : null;
 const tips = series.map(x => x[k]==null ? `<span class="d">${md(x.date)}</span><b>기록 없음</b>` : `<span class="d">${md(x.date)}</span><b${k==='score'?` class="${parseTone(x[k])}"`:''}>${n0(x[k])}${unit}</b>${lo!=null?`<span class="s">${x[k]<lo?'범위보다 아래':x[k]>hi?'범위보다 위':'범위 안'}</span>`:''}${k==='score'&&x.parts?.protein!=null?`<span class="d">${partsOf(x.parts).map(([pk, pl]) => `${pl} ${x.parts[pk]}`).join(' · ')}</span>`:goal?`<span class="d">목표의 ${Math.round(x[k]/goal*100)}%</span>`:''}`);
 const wk = Math.round(n/7), dateL = n<=7 ? md(series[0].date) : `${wk}주 전`, dateR = n<=7 ? '이 날' : '이번 주';
 const chart = rec.length ? lineChart({vals, lo, hi, color:c, h:big ? (k==='score' ? 96 : 124) : 70, tips, dateL:big?dateL:'', dateR:big?dateR:'', label:`${label} ${n}일 그래프`}) : k==='score' ? (live ? '<p class="hint df-empty">하루가 끝나면 점수가 쌓여요.</p>' : '') : '<p class="hint df-empty">이 기간에는 기록이 없어요.</p>';
 /* 5.13.44 대표님(목업 확정): 식단은 점수보다 '기록했느냐' — 기록한 날을 크게, 점수는 작은 한 줄 */
 const recDays = series.filter(x => x.ate).length, span = n<=7 ? '이번 주' : n<=31 ? '최근 한 달' : '최근 석 달';
 const head = `<div class="df-tt"><span class="df-nm"><i></i>${k==='score'?(v==null?'식단 기록':'식단 점수'):label}</span>${goal?`<span class="df-goal">목표 ${n0(goal)}${unit}</span>`:''}${toggle}</div>`;
 const value = k==='score'
  ? (v==null
   ? `<div class="df-rec"><b>${recDays}일</b><small>${span} 중 기록한 날</small><p>${STATUS_WORD[last.status] || (Number(s.calorieGoal) ? '이 날 점수 없음' : '목표 칼로리를 정하면 점수가 나와요')}</p></div>`
   : /* 5.18.9 대표님(목업 A 확정): 점수를 크게, 깎인 이유 한 줄. 기록한 날 수는 작게 */(()=>{const w = scoreWhy(last, goalsOn(s, last.date)), lv = last.status==='live';return `<div class="df-rec df-score"><b class="${parseTone(v)} p-tip" tabindex="0" aria-label="${v}점 · 눌러서 색 범례 보기">${v}<small>점</small>${parseLegendHTML()}</b>${lv?'<span class="df-live">진행 중</span>':''}<p class="df-why">${w.text}${w.cut?`<i>−${w.cut}</i>`:''}</p><p>${span==='이번 주'?'이번 주':span==='최근 한 달'?'한 달':'석 달'} 중 ${recDays}일 기록</p></div>`})())
  : (()=>{/* 5.3.0 전수 검사: 오늘 숫자는 위 '하루 누적'에 있으니 여기선 기간 평균 */const base=(done&&done.length?done:rec).filter(x=>x!=null),av=base.length?base.reduce((a,b)=>a+b,0)/base.length:null;return `<div class="df-tv"><b>${av==null?'—':n0(av)}</b><small>${unit} · 평균${av!=null&&goal?` · 목표의 ${Math.round(av/goal*100)}%`:''}</small></div>`})();
 const parts = k==='score' && last.parts?.protein!=null ? `<div class="df-parts" aria-label="이 날 점수 구성">${partsOf(last.parts).map(([pk]) => `<i style="width:${last.parts[pk]}%;background:${color(pk)}"></i>`).join('')}</div><div class="df-pl">${partsOf(last.parts).map(([pk, pl, mx]) => `<span style="--pc:${color(pk)}">${pl} ${last.parts[pk]}/${mx}</span>`).join('')}</div>` : '';
 const hitRow = k!=='score' && hit!=null && done.length ? `<div class="df-hit"><span>${k==='score'?'80점 이상':'범위 안'} ${hit}/${done.length}일${live?'':''}</span><span class="df-hbar"><i style="width:${Math.round(hit/done.length*100)}%"></i></span></div>` : '';
 return `<div class="df-tile${big?' big':''}" style="--c:${c}">${head}${value}${parts}${chart}${hitRow}</div>`;
}

// 2026-11-27 대표님: 칼로리·탄단지 그래프 4개 대신 평균 작은 칸(값·목표 대비 %). 그래프는 위 '하루 누적'의 줄을 눌러서
const AVG = [['calories','칼로리','kcal','calorieGoal','#5fd0e8'],['carbs','탄수','g','carbsGoal','#f0d466'],['protein','단백질','g','proteinGoal','#6fd6a3'],['fat','지방','g','fatGoal','#ff7b93']];
function avgChips(series, s){
 const today = ymd(new Date()), days = series.filter(x => x.calories != null && x.date !== today);
 if(!days.length) return '';
 return `<div class="df-avg">${AVG.map(([k, l, u, gk, c]) => { const v = days.reduce((a, x) => a + (Number(x[k]) || 0), 0) / days.length, g = Number(s[gk]) || 0; return `<div><span><i style="background:${c}"></i>${l}</span><b>${Math.round(v).toLocaleString('ko-KR')}<small>${u}</small></b>${g ? `<em>${Math.round(v / g * 100)}%</em>` : ''}</div>`; }).join('')}</div>`;
}
export function dietFlowHTML(db, {period = 30, end, plannedCount = 0, showPlanned = false} = {}){
 const s = db.settings||{}, series = dietSeries(db, {days:period, end, plan:showPlanned && plannedCount > 0});
 return `<section class="section diet-flow-sec"><div class="section-title df-head"><h3>식단 흐름</h3><div class="df-tools"><div class="df-period" role="group" aria-label="기간">${[[7,'1주'],[30,'1달'],[90,'3달']].map(([d, l]) => `<button type="button" class="${d===period?'on':''}" data-df-period="${d}" aria-pressed="${d===period}">${l}</button>`).join('')}</div>${hoverButton()}</div></div><div class="card diet-flow">
 <div class="gc-legend"><span><i class="lb"></i>목표 범위</span><span><i class="ld"></i>범위 안</span><span><i class="lr"></i>범위 밖</span><span>큰 점 = ${end && end!==ymd(new Date()) ? '보는 날' : '오늘'}</span></div>
 <div class="df-grid">${tile(series, 'score', s, true, plannedToggle(plannedCount, showPlanned))}</div>${avgChips(series, s)}
 <details class="df-how" hidden><summary>점수는 이렇게 매겨요</summary><p>칼로리 40점·단백질 25점·탄지 35점이에요. 탄지는 탄수와 지방을 칼로리로 합쳐서 봐요 — 지방을 많이 먹은 날 탄수를 줄였으면 깎지 않아요. 증량 중이 아니면 조금 덜 먹은 날도 깎지 않아요(목표의 75%까지 만점). 단백질을 목표의 90% 이상 채운 날은 일부러 줄인 날로 보고 기초대사량까지 만점이에요. 어제 많이 먹었으면 오늘 덜 먹은 만큼 인정해요. 지방이 너무 적거나 운동한 날 탄수가 너무 적으면 조금 깎아요. 지난 날 점수는 그날 기준으로 굳어요 — 그날 기록을 고치면 그 기준으로 다시 계산돼요.</p></details>
 </div></section>`;
}
