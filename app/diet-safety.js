// 5.13.36 대표님(목업 확정): 식단 점수 안전장치 2·3차 — 점수보다 '기록했느냐'를 먼저, 애매하면 묻고, 너무 적게 먹은 날이 이어지면 부드럽게.
// G 자동 추정(어제가 평소보다 2끼 이상 적고 목표 절반 아래면 '일부만'을 먼저 권함) · F 이번 주 기록(기록 없는 날만 빨강)·연속 기록
// I 사흘째 목표 40% 아래면 '몸은 괜찮으세요?' · E 평소 식사 시각(최근 3주 중앙값) · H 하루 바뀌는 시각은 prefs.resetHour 그대로.
// 순수 함수만(app.js를 import하지 않는다).
import {dayStatus} from './diet-trends.js';
import {mealTotals} from './domain.js';
import {goalsOn} from './macro-plan.js';

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const mealsOf = (db, date) => (db.meals || []).filter(m => m.date === date && !m.planned);
// 한 끼 = 같은 묶음(mealGroupId) 또는 같은 시각
export const mealCount = (db, date) => new Set(mealsOf(db, date).map(m => m.mealGroupId || `${m.slot || ''}|${m.loggedAt || ''}`)).size;
const median = a => { if(!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// 최근 21일(그날 제외) 식사가 있는 날의 끼니 수 중앙값
export function usualMeals(db, date){ const out = []; for(let i = 1; i <= 21; i++){ const d = addDays(date, -i), n = mealCount(db, d); if(n) out.push(n); } return out.length >= 5 ? median(out) : null; }

// G: 확인이 필요한 날 중 '일부만'일 가능성이 큰 날
export function likelyPartial(db, date, now = new Date()){
  if(dayStatus(db, date, now).k !== 'check') return false;
  const u = usualMeals(db, date), n = mealCount(db, date), g = Number(goalsOn(db.settings, date).calorieGoal) || 0;
  return !!(u && n <= u - 2 && g && mealTotals(mealsOf(db, date)).calories < g * 0.5);
}

// F: 이번 주(월~일) 칸 상태 — ok·part·fast·none(지난 날인데 기록 없음)·today·future
// 5.13.38 대표님: 다른 날로 옮기면 사라졌다 → anchor(보고 있는 날)가 든 주를, 오늘 기준으로 표시
export function weekStrip(db, anchor, today = anchor){
  const wd = (new Date(`${anchor}T12:00:00`).getDay() + 6) % 7, mon = addDays(anchor, -wd), out = [];
  /* 5.13.38 대표님(출시 검토 A): 처음 쓰는 날보다 앞선 날은 '기록 없음'(빨강)이 아니라 빈칸 */
  const first = (db.meals || []).filter(m => !m.planned && m.date).reduce((a, m) => !a || m.date < a ? m.date : a, '') || today;
  for(let i = 0; i < 7; i++){
    const d = addDays(mon, i), st = db.dayStates?.[d], has = mealsOf(db, d).length > 0;
    let k;
    if(d > today) k = 'future';
    else if(st === 'fasting') k = 'fast';
    else if(st === 'partial' && db.settings?.dietMarks?.[d] === 'partial') k = 'part';
    else if(d === today) k = has ? 'ok' : 'today';
    else if(d < first && !has) k = 'pre';
    else k = has ? 'ok' : 'none';
    out.push({date: d, k});
  }
  return out;
}
// F: 연속 기록 일수(오늘 기록이 있으면 오늘부터, 없으면 어제부터 거꾸로). 단식 표시도 기록으로 센다
export function recordStreak(db, today){
  const rec = d => mealsOf(db, d).length > 0 || db.dayStates?.[d] === 'fasting';
  let d = rec(today) ? today : addDays(today, -1), n = 0;
  while(rec(d) && n < 999){ n++; d = addDays(d, -1); }
  return n;
}

// I: 끝난 날 사흘 연속, 식사가 있는데 목표 40% 아래(단식·일부만으로 고른 날은 빼고). 맞으면 그 날짜들
export function lowIntakeRun(db, today, now = new Date()){
  if(!Number(db.settings?.calorieGoal)) return null;
  const days = [1, 2, 3].map(i => addDays(today, -i));
  for(const d of days){
    const st = db.dayStates?.[d], meals = mealsOf(db, d);
    if(!meals.length || st === 'fasting' || (st === 'partial' && db.settings?.dietMarks?.[d] === 'partial')) return null;
    if(mealTotals(meals).calories >= Number(goalsOn(db.settings, d).calorieGoal) * 0.4) return null;
    if(['open', 'live'].includes(dayStatus(db, d, now).k)) return null;
  }
  return days;
}

// E: 평소 식사 시각(분) — 아침 4~10시·점심 10~15시·저녁 15~22시 첫 끼, 최근 21일 중 5번 이상일 때만
export const MEAL_SLOTS = [['breakfast', '아침', 4, 10], ['lunch', '점심', 10, 15], ['dinner', '저녁', 15, 22]];
const minOf = m => { const d = new Date(m.loggedAt || ''); return Number.isNaN(d.getTime()) ? null : d.getHours() * 60 + d.getMinutes(); }; /* loggedAt은 UTC(Z)일 수도 있어 시각으로 바꿔 읽는다 */
export function usualMealTimes(db, today){
  const by = {breakfast: [], lunch: [], dinner: []};
  for(let i = 1; i <= 21; i++){
    const d = addDays(today, -i), firsts = {};
    for(const m of mealsOf(db, d)){ const t = minOf(m); if(t == null) continue; for(const [k, , a, b] of MEAL_SLOTS) if(t >= a * 60 && t < b * 60 && (firsts[k] == null || t < firsts[k])) firsts[k] = t; }
    for(const [k, v] of Object.entries(firsts)) by[k].push(v);
  }
  return Object.fromEntries(MEAL_SLOTS.map(([k]) => [k, by[k].length >= 5 ? median(by[k]) : null]));
}
export const hhmm = m => m == null ? '' : `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
// 그 끼니 기록이 오늘 이미 있나
export const slotDone = (db, date, slot) => { const s = MEAL_SLOTS.find(x => x[0] === slot); return !!s && mealsOf(db, date).some(m => { const t = minOf(m); return t != null && t >= s[2] * 60 && t < s[3] * 60; }); };
// 다음 알림 시각(ms): 평소 시각 + 1시간. 오늘 이미 지났거나 그 끼니를 적었으면 내일
export function nextMealReminder(db, slot, now = new Date()){
  const today = ymd(now), base = usualMealTimes(db, today)[slot]; if(base == null) return null;
  const at = d => { const x = new Date(`${d}T00:00:00`); x.setMinutes(base + 60); return x.getTime(); };
  return at(today) > now.getTime() + 60_000 && !slotDone(db, today, slot) ? at(today) : at(addDays(today, 1));
}
