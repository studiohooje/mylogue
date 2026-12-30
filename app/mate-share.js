// 5.0.0 로그메이트: 메이트에게 보여 줄 '읽기 전용 요약'을 내 기록에서 만든다.
// 원본 기록(users/{uid})은 계속 나만 본다. 방에서 공개한 종류(수치·식단·운동)만 이 요약으로 방에 올린다.
// 이 파일은 app.js를 import하지 않는다(순수 함수, 시험 가능).
import {dayScore, dayStatus} from './diet-trends.js';
import {goalsOn} from './macro-plan.js';
import {pickParts} from './workout-name.js';
import {eventHits} from './domain.js';
import {longRestOn} from './rest-rules.js';
import {forecast, slotTitle, actPlan} from './workout-rotation.js';
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? null : Number(v);
const r0 = v => Math.round(v), r1 = v => Math.round(v * 10) / 10;
/* 5.13.21 대표님: 김민규 식사가 00:17처럼 9시간 이르게 — 저장된 시각(UTC, …Z)에서 글자만 잘라 썼다 → 이 기기 시각(한국 시각)으로 */
const hm = s => { const t = String(s || ''); if(!/T\d{2}:\d{2}/.test(t)) return ''; const d = new Date(t); if(isNaN(d)) { const m = t.match(/T(\d{2}):(\d{2})/); return `${m[1]}:${m[2]}`; } return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const real = x => x && x.planned !== true;
const last30 = today => Array.from({length: 30}, (_, i) => addDays(today, i - 29));

export const MATE_KINDS = ['body', 'meal', 'work'];
export const MATE_KIND_LABEL = {body: '수치', meal: '식단', work: '운동'};

export function bodySummary(db, today){
  const list = (db.body || []).filter(real).filter(b => num(b.weight) != null && b.date <= today).sort((a, b) => `${a.date}${a.loggedAt || ''}`.localeCompare(`${b.date}${b.loggedAt || ''}`));
  if(!list.length) return {empty: true};
  const byDay = new Map(); for(const b of list) byDay.set(b.date, b);
  const days = [...byDay.values()], last = days[days.length - 1];
  return {
    kg: r1(num(last.weight)), date: last.date, fat: num(last.bodyFatPct) != null ? r1(num(last.bodyFatPct)) : null,
    trend: days.slice(-14).map(b => r1(num(b.weight))),
    /* 2026-11-29 대시보드: 30일 날짜별 체중(없는 날 null) */w30: last30(today).map(d => byDay.has(d) ? r1(num(byDay.get(d).weight)) : null),
    list: days.slice(-10).reverse().map(b => ({date: b.date, kg: r1(num(b.weight)), fat: num(b.bodyFatPct) != null ? r1(num(b.bodyFatPct)) : null, muscle: num(b.skeletalMuscle) != null ? r1(num(b.skeletalMuscle)) : null})),
  };
}

export function mealSummary(db, today){
  const s = goalsOn(db.settings, today), meals = (db.meals || []).filter(real);
  const on = d => meals.filter(m => m.date === d);
  const sum = (arr, k) => arr.reduce((a, m) => a + (num(m[k]) || 0), 0);
  const t = on(today);
  const days = Array.from({length: 7}, (_, i) => addDays(today, i - 6)).map(d => ({date: d, kcal: r0(sum(on(d), 'calories'))}));
  return {
    date: today, kcal: r0(sum(t, 'calories')), goal: num(s.calorieGoal),
    macros: {carbs: r0(sum(t, 'carbs')), protein: r0(sum(t, 'protein')), fat: r0(sum(t, 'fat'))},
    /* 2026-11-29 대표님: 먹을 예정인 양도 흐리게 */plan: (pl => ({kcal: r0(sum(pl, 'calories')), carbs: r0(sum(pl, 'carbs')), protein: r0(sum(pl, 'protein')), fat: r0(sum(pl, 'fat'))}))((db.meals || []).filter(m => m.planned === true && m.date === today)),
    goals: {carbs: num(s.carbsGoal), protein: num(s.proteinGoal), fat: num(s.fatGoal)},
    meals: t.sort((a, b) => String(a.loggedAt).localeCompare(String(b.loggedAt))).slice(0, 20).map(m => ({slot: String(m.slot || '식사').slice(0, 10), name: String(m.name).slice(0, 40), kcal: num(m.calories) != null ? r0(num(m.calories)) : null, at: hm(m.loggedAt)})),
    days,
    /* 2026-11-29 대시보드: 30일 식단 점수(그날 방식·목표로 고정된 점수) */d30: last30(today).map(d => { /* 5.13.12 안전장치: 끝난 날만 점수, 진행 중 o · 단식 f · 일부만 p · 확인 필요 c */ const x = dayStatus(db, d); return x.k === 'done' || x.k === 'live' ? (x.score?.total ?? null) : ({open: 'o', fasting: 'f', pfast: 'f', partial: 'p', check: 'c'})[x.k] || null; }),
  };
}

/* 5.18.11 대표님: 메이트 대시보드에 다가오는 약속(이름·술 🍺)도 — 식사 약속·D-day·기타만(약·생리·휴관은 안 보냄). 설정 '메이트에게 약속 보이기'로 끔 */
export const MATE_EV_KINDS = ['meal', 'dday', 'etc'];
export function mateEvents(db, date){
  if(db?.settings?.preferences?.mateEvents === false) return [];
  const evs = Array.isArray(db?.settings?.schedule?.events) ? db.settings.schedule.events : [];
  return evs.filter(e => MATE_EV_KINDS.includes(e.kind) && eventHits(e, date))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).slice(0, 8)
    .map(e => ({t: String(e.kind === 'meal' && (!e.title || e.title === '식사 약속') && e.slot ? `${e.slot} 약속` : e.title || '').slice(0, 20), ...(e.kind === 'meal' && e.alcohol ? {a: true} : {})})).filter(e => e.t);
}
const doneSets = ex => (ex.sets || []).filter(x => x && x.completed !== false && x.type !== '웜업').length;
export function workSummary(db, today){
  const ws = (db.workouts || []).filter(real).filter(w => w.date <= today);
  const on = d => ws.filter(w => w.date === d);
  /* 6.17.2 운동 이름과 같은 규칙(많이 한 두 부위). 유산소는 세트가 없어 뒤에 따로 */
  const partsOf = list => { const by = new Map(), etc = new Set(); for(const e of list.flatMap(w => w.exercises || [])){ const p = String(partOf(e) || '').trim(); if(!p) continue; if(e.kind === 'cardio') etc.add(p); else if(doneSets(e)) by.set(p, (by.get(p) || 0) + doneSets(e)); } return [...new Set([...pickParts([...by].sort((a, b) => b[1] - a[1])), ...etc])]; };
  const t = on(today);
  const days = Array.from({length: 7}, (_, i) => addDays(today, i - 6)).map(d => { const p = partsOf(on(d)), did = on(d).some(w => !w.rest); /* 5.13.11 유산소만 한 날도 '한 날'(부위가 없어도) */ return {d: DAYS[new Date(`${d}T12:00:00`).getDay()], date: d, parts: (p.length ? p : did ? ['유산소'] : []).slice(0, 3).join('·'), rest: !did}; });
  const sessions = ws.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(w => ({date: w.date, title: String(w.title || '운동').slice(0, 30), items: (w.exercises || []).slice(0, 12).map(e => ({name: String(e.name || '').slice(0, 40), sets: e.kind === 'cardio' ? null : doneSets(e), min: e.kind === 'cardio' ? num(e.durationMin) : null}))}));
  const muscles = [...new Set(t.flatMap(w => (w.exercises || []).flatMap(e => e.primaryMuscleIds || [])))].slice(0, 12);
  /* 2026-11-29 대시보드: 30일 운동 상태(w 했다, r 의도적 휴식, l 장기 휴식, '' 기록 없음), 최근 7일 많이 쓴 근육 */
  const all = (db.workouts || []).filter(real);
  const d30 = last30(today).map(d => { const x = all.filter(w => w.date === d); return x.some(w => !w.rest) ? 'w' : x.some(w => w.rest) ? 'r' : longRestOn(db, d) ? 'l' : ''; });
  const mc = new Map(), wk = new Set(last30(today).slice(-7)); for(const w of ws) if(wk.has(w.date)) for(const e of w.exercises || []){ const n = doneSets(e); if(!n || e.kind === 'cardio') continue; for(const m of e.primaryMuscleIds || []) mc.set(m, (mc.get(m) || 0) + n); for(const m of e.secondaryMuscleIds || []) mc.set(m, (mc.get(m) || 0) + n / 2); }
  const mx = Math.max(0, ...mc.values()), m7 = [...mc].map(([m, v]) => ({m, s: v >= mx * 0.6 ? 6 : v >= mx * 0.3 ? 3 : 1})); /* 5.13.11 서버(Firestore)는 목록 안의 목록을 못 받아 운동 요약 올리기가 통째로 실패했음 → {m, s} */
  return {date: today, sets: t.reduce((a, w) => a + (w.exercises || []).reduce((b, e) => b + (e.kind === 'cardio' ? 0 : doneSets(e)), 0), 0), rest: !t.length, days, sessions, muscles, d30, m7, lr: !!longRestOn(db, today),
    /* 2026-11-29 운동 미리 입력: 앞으로 4일 차례(메이트 대시보드) */next: ((f, ap) => Array.from({length: 4}, (_, i) => addDays(today, i + 1)).map(d => { const x = f[d], a = (ap[d] || []).map(y => y.title || y.kind); /* 5.13.7 웨이트가 쉬어도 다른 운동이 있으면 그 운동 */ const ev = mateEvents(db, d), o = (!x || x.rest || x.none) && a.length ? {date: d, t: a.join('·'), k: 'p'} : x && !x.none ? {date: d, t: x.off ? '불가' : slotTitle(x.slot), k: x.off ? 'x' : x.rest ? 'r' : 'p'} : {date: d, t: '', k: ''}; return ev.length ? {...o, ev} : o; }))(forecast(db, today, 6), actPlan(db, today, 6))};
}

const MAKERS = {body: bodySummary, meal: mealSummary, work: workSummary};
// 방 공개 범위에서 켜진 종류만 만든다.
export function sharesFor(db, today, scope = {}, live = null){
  const out = {};
  for(const k of MATE_KINDS) if(scope[k] === true) out[k] = MAKERS[k](db, today);
  if(out.work && live) out.work.live = live;
  return out;
}
/* 5.13.65 대표님: 실시간 운동 중이면 운동을 공유한 방에 '운동 중'(시작 시각·헬스장). 끝내면 빠지고, 끝내지 않고 앱을 닫아도 마지막 세트에서 90분 지나면 안 보임 */
export const LIVE_STALE_MIN = 90;
export const liveShown = (live, now = Date.now()) => !!(live && live.since && now - (Number(live.at) || 0) < LIVE_STALE_MIN * 60_000);
// 같은 내용이면 다시 올리지 않으려고 비교용 문자열
export const shareKey = data => JSON.stringify(data);import {partOf} from './body-part.js';

