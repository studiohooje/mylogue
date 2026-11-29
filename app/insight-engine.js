// 5.13.5 대표님: 인사이트 개편 — "누구나 할 수 있는 말" 대신 내 기록으로 계산한 숫자.
// 여섯 줄: 다음 운동 · 몸 구성 · 부위 균형 · 종목 성장 · 식단 · 체중 반응. 계산은 전부 여기서(앱), 말은 한 줄 결론 + 근거 숫자 한 줄.
// 기록이 모자라면 그 줄은 빼거나 '몇 주 더'를 붙인다. 추측을 사실처럼 말하지 않는다.
import {mealTotals, actualDB} from './domain.js';
import {recoveryLeft} from './timeline-view.js';
import {scaleRecords, inbodyRecords} from './body-series.js';
import {rotOf, forecast, slotTitle} from './workout-rotation.js';

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const wdOf = s => new Date(`${s}T12:00:00`).getDay();
const r1 = v => Math.round(v * 10) / 10;
const fx = v => { const x = r1(Math.abs(v)); return Number.isInteger(x) ? String(x) : x.toFixed(1); };
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fx(v);
const avg = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
// 받침 있으면 a(이·은), 없으면 b(가·는)
const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
const MAIN = ['가슴', '등', '하체', '어깨'];
export const REC_PART = {quads: '하체', glutes: '하체', hamstrings: '하체', adductors: '하체', calves: '하체', chest: '가슴', back: '등', lats: '등', traps: '등', erectors: '등', shoulders: '어깨', biceps: '이두', triceps: '삼두'};
const partOf = e => e.part === '팔' ? '팔' : e.part || '';
const strength = w => (w.exercises || []).filter(e => e.kind !== 'cardio');
const doneSets = e => (e.sets || []).filter(s => s.completed !== false && Number(s.weight) > 0);
const topW = e => Math.max(0, ...doneSets(e).map(s => Number(s.weight)));
const shortName = n => { const w = String(n).split(/\s+/).filter(x => !['머신', '레이즈'].includes(x)); return w.slice(-2).join(' ') || n; };
const lastWord = n => String(n).split(/\s+/).at(-1);

function realWorkouts(db, from, to){ return (db.workouts || []).filter(w => !w.rest && !w.planned && w.status !== 'planned' && w.date >= from && w.date <= to).sort((a, b) => a.date.localeCompare(b.date)); }
function weekSets(db, today){
  const w0 = add(today, -((wdOf(today) + 6) % 7)), ws = realWorkouts(db, w0, today), use = ws.length >= 2 ? ws : realWorkouts(db, add(today, -6), today), m = {};
  for(const w of use) for(const e of strength(w)){ const p = partOf(e); if(p) m[p] = (m[p] || 0) + (e.sets || []).filter(s => s.completed !== false).length; }
  return {m, week: ws.length >= 2};
}
function tiredParts(db, today){ return [...new Set(Object.entries(recoveryLeft(db, today)).filter(([, v]) => v >= 0.25).sort((a, b) => b[1] - a[1]).map(([id]) => REC_PART[id]).filter(Boolean))]; }

// 종목별 처음 → 마지막 최고 무게(최근 28일, 2번 이상 한 종목)
function growthRows(db, today){
  const m = new Map();
  for(const w of realWorkouts(db, add(today, -27), today)) for(const e of strength(w)){ const t = topW(e); if(!t) continue; const k = e.exerciseId || e.name; const g = m.get(k) || {name: e.name, part: partOf(e), xs: []}; g.xs.push({date: w.date, w: t}); m.set(k, g); }
  return [...m.values()].filter(g => new Set(g.xs.map(x => x.date)).size >= 2).map(g => { const a = g.xs[0].w, b = g.xs.at(-1).w; return {...g, a, b, pct: (b - a) / a, days: Math.round((new Date(`${g.xs.at(-1).date}T12:00:00`) - new Date(`${g.xs[0].date}T12:00:00`)) / 864e5)}; });
}

// 1. 다음 운동: 운동 미리 입력의 차례(없으면 이번 주 가장 적게 한 회복된 부위) + 지난번 그 부위 종목으로 다음 세트 목표
export function nextWorkout(db, today){
  let title = '', parts = [];
  if(rotOf(db)){ const f = forecast(db, today, 14), d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest); if(d){ title = slotTitle(f[d].slot); parts = f[d].slot.parts || []; } }
  const tired = tiredParts(db, today), {m} = weekSets(db, today);
  if(!title){ const p = MAIN.filter(x => !tired.includes(x)).sort((a, b) => (m[a] || 0) - (m[b] || 0))[0]; if(!p) return null; title = p; parts = [p]; }
  const want = new Set(parts.flatMap(p => p === '이두' || p === '삼두' ? [p, '팔'] : [p]));
  const last = new Map();
  for(const w of realWorkouts(db, add(today, -42), today)) for(const e of strength(w)) if(want.has(partOf(e)) && topW(e)) last.set(e.exerciseId || e.name, {e, date: w.date});
  const plan = [...last.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map(({e}) => {
    const t = topW(e), top = doneSets(e).filter(s => Number(s.weight) === t), reps = Math.max(...top.map(s => Number(s.reps) || 0)), hit = top.every(s => (Number(s.reps) || 0) >= 12);
    const step = t >= 40 ? 5 : 2.5, nw = hit ? t + step : t, sets = Math.max(3, top.length);
    return {name: e.name, line: `${fx(nw)}kg × ${hit ? '10~12' : Math.min(12, reps + 1)} · ${sets}세트`, up: hit};
  });
  const g = growthRows(db, today).filter(x => want.has(x.part) && x.pct <= -0.1 && x.pct > -0.6).sort((a, b) => a.pct - b.pct)[0];
  const head = g ? `${title} — ${shortName(g.name)}${josa(shortName(g.name), '을', '를')} 다시 올릴 차례` : plan.some(x => x.up) ? `${title} — ${shortName(plan.find(x => x.up).name)} 무게 올릴 차례` : title;
  const low = MAIN.filter(x => m[x] != null).sort((a, b) => m[a] - m[b])[0];
  const why = [tired.length ? `${tired.slice(0, 2).join('·')}${josa(tired[Math.min(1, tired.length - 1)], '은', '는')} 회복 중` : '', low && parts.includes(low) ? `${low}${josa(low, '이', '가')} 이번 주 가장 적어요(${m[low]}세트)` : ''].filter(Boolean).join(' · ');
  return {k: 'next', label: '다음 운동', title: head, sub: why, detail: plan.map(x => [x.name, x.line])};
}

// 2. 몸 구성: 인바디 처음(최근 6개월) → 마지막, 측정 오차(근육 ±0.5, 지방 ±0.7kg) 안이면 '지켰어요'
export function bodyComp(db, today){
  const ib = inbodyRecords(db).filter(b => b.date >= add(today, -183) && Number(b.skeletalMuscle) > 0 && Number(b.bodyFatMass) > 0);
  if(ib.length < 3) return null;
  const a = ib[0], b = ib.at(-1); if((new Date(`${b.date}T12:00:00`) - new Date(`${a.date}T12:00:00`)) / 864e5 < 28) return null;
  const dw = Number(b.weight) - Number(a.weight), dm = Number(b.skeletalMuscle) - Number(a.skeletalMuscle), df = Number(b.bodyFatMass) - Number(a.bodyFatMass), keep = Math.abs(dm) <= 0.5, since = `${Number(a.date.slice(5, 7))}월부터`;
  let title;
  if(dw <= -1 && df < -0.7) title = keep ? `${since} 뺀 ${fx(dw)}kg 중 <b class="ins-n">${fx(df)}kg이 지방</b>, 근육은 지켰어요` : dm < 0 ? `${since} 뺀 ${fx(dw)}kg 중 지방 ${fx(df)}kg, <b class="ins-w">근육도 ${fx(dm)}kg</b>` : `${since} 지방 ${fx(df)}kg 빠지고 <b class="ins-n">근육 ${sign(dm)}kg</b>`;
  else if(dm > 0.5 && df <= 0.7) title = `${since} <b class="ins-n">근육 ${sign(dm)}kg</b>, 지방은 ${Math.abs(df) <= 0.7 ? '그대로' : `${sign(df)}kg`}`;
  else title = `${since} 근육 ${keep ? '그대로' : `${sign(dm)}kg`}, 지방 ${Math.abs(df) <= 0.7 ? '그대로' : `${sign(df)}kg`}`;
  return {k: 'body', label: '몸 구성', title, sub: `인바디 ${ib.length}번 · 골격근 ${fx(a.skeletalMuscle)} → ${fx(b.skeletalMuscle)}kg${keep ? '(측정 오차 안)' : ''} · 체지방 ${fx(a.bodyFatMass)} → ${fx(b.bodyFatMass)}kg`, html: true};
}

// 3. 부위 균형: 이번 주(월~) 부위별 세트
export function partBalance(db, today){
  const {m, week} = weekSets(db, today), main = MAIN.filter(p => m[p] != null);
  if(main.length < 2) return null;
  const s = [...main].sort((a, b) => m[b] - m[a]), lo = s.at(-1), top2 = s.slice(0, 2), ref = avg(top2.map(p => m[p])), r = m[lo] / ref;
  const title = r <= 0.38 ? `${top2.join('·')}${josa(top2[1], '은', '는')} 넉넉, <b class="ins-w">${lo}${josa(lo, '이', '가')} 3분의 1</b>` : r <= 0.55 ? `${top2.join('·')}${josa(top2[1], '은', '는')} 넉넉, <b class="ins-w">${lo}${josa(lo, '이', '가')} 절반</b>` : '부위를 고르게 했어요';
  return {k: 'bal', label: '부위 균형', title, sub: `${week ? '이번 주' : '최근 7일'} 세트 · ${Object.entries(m).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(' · ')}`, html: true};
}

// 4. 종목 성장: 가장 많이 오른 것, 다음 운동 부위에서 내려간 것(60% 넘게 떨어지면 다른 기구로 보고 뺌)
export function exGrowth(db, today, focus = []){
  const g = growthRows(db, today); if(!g.length) return null;
  const up = g.filter(x => x.pct >= 0.05 && x.pct <= 1)  /* 두 배 넘게 오르면 첫날 가볍게·다른 기구로 보고 뺌 */.sort((a, b) => b.pct - a.pct), down = g.filter(x => x.pct <= -0.1 && x.pct > -0.6).sort((a, b) => (focus.includes(b.part) - focus.includes(a.part)) || a.pct - b.pct);
  if(!up.length && !down.length) return {k: 'grow', label: '종목 성장', title: '무게가 그대로예요', sub: `${g.length}종목 · 최근 4주`};
  const u = up[0], d = down[0], wk = Math.max(1, Math.round(Math.max(...g.map(x => x.days)) / 7));
  const title = [u ? `${shortName(u.name)} +${Math.round(u.pct * 100)}%` : '', d ? `${shortName(d.name)}${josa(shortName(d.name), '은', '는')} <b class="ins-w">내려갔어요</b>` : ''].filter(Boolean).join(', ');
  const ex = [...up.slice(0, 2), ...(d ? [d] : [])].map(x => `${shortName(x.name)} ${fx(x.a)} → ${fx(x.b)}kg`);
  return {k: 'grow', label: '종목 성장', title, sub: `${wk}주 · ${ex.join(' · ')}`, html: true};
}

// 5. 식단: 최근 10일(기록한 날) 평균 vs 목표, 넘친 것의 주범 음식
export function dietCause(db, today){
  const s = db.settings || {}, goal = {kcal: Number(s.calorieGoal) || 0, c: Number(s.carbsGoal) || 0, p: Number(s.proteinGoal) || 0, f: Number(s.fatGoal) || 0};
  const meals = (db.meals || []).filter(m => !m.planned && m.date <= today && m.date >= add(today, -13)), days = [...new Set(meals.map(m => m.date))].sort().slice(-10);
  if(days.length < 5 || !goal.f) return null;
  const ms = meals.filter(m => days.includes(m.date)), t = mealTotals(ms), n = days.length, a = {kcal: t.calories / n, c: t.carbs / n, p: t.protein / n, f: t.fat / n};
  const over = [['지방', a.f, goal.f, 'fat'], ['탄수', a.c, goal.c, 'carbs'], ['칼로리', a.kcal, goal.kcal, 'calories']].filter(([, v, g]) => g && v > g * 1.1).sort((x, y) => y[1] / y[2] - x[1] / x[2])[0];
  let title;
  if(over){
    const by = {}; for(const m of ms) by[lastWord(m.name)] = (by[lastWord(m.name)] || 0) + (Number(m[over[3]]) || 0);
    const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => k), unit = over[3] === 'calories' ? 'kcal' : 'g';
    title = `${over[0]}${josa(over[0], '이', '가')} 목표보다 하루 ${Math.round(over[1] - over[2])}${unit} 많아요 — 가장 큰 몫은 ${top.join('·')}`;
  } else if(goal.p && a.p < goal.p * 0.85) title = `단백질이 목표보다 하루 ${Math.round(goal.p - a.p)}g 적어요`;
  else title = '탄단지가 목표 안이에요';
  return {k: 'diet', label: '식단', title, sub: `${n}일 평균 · 지방 ${Math.round(a.f)} / ${Math.round(goal.f)}g · 단백질 ${Math.round(a.p)} / ${Math.round(goal.p)}g · 탄수 ${Math.round(a.c)} / ${Math.round(goal.c)}g`};
}

// 6. 체중 반응: 탄수 많은 날·짠 날의 다음 날 아침 체중 변화를 다른 날과 비교(3주 안 되면 '더 쌓이면')
export function weightReaction(db, today){
  const sc = scaleRecords(db), first = new Map(); for(const b of sc) if(!first.has(b.date)) first.set(b.date, Number(b.weight));
  const meals = (db.meals || []).filter(m => !m.planned && m.date < today && m.date >= add(today, -42)), days = [...new Set(meals.map(m => m.date))].sort();
  const rows = days.map(d => { const t = mealTotals(meals.filter(m => m.date === d)), w0 = first.get(d), w1 = first.get(add(d, 1)); return w0 != null && w1 != null ? {c: t.carbs || 0, na: t.sodium || 0, dw: w1 - w0} : null; }).filter(Boolean);
  if(rows.length < 6) return null;
  const cs = rows.map(r => r.c).sort((a, b) => a - b), thr = Math.round(cs[Math.floor(cs.length * 0.6)] / 10) * 10;
  const hi = rows.filter(r => r.c >= thr), lo = rows.filter(r => r.c < thr), salt = rows.filter(r => r.na >= 2000), rest = rows.filter(r => r.na < 2000);
  if(hi.length < 2 || lo.length < 2) return null;
  const dh = avg(hi.map(r => r.dw)), dl = avg(lo.map(r => r.dw)), diff = dh - dl;
  const title = diff >= 0.3 ? `탄수 많은 날 다음 날 <b class="ins-w">${sign(dh)}kg</b> — 살이 아니라 물 무게예요` : dh <= 0 ? '탄수 많은 날 다음 날에도 체중이 빠졌어요' : '탄수를 많이 먹어도 다음 날 체중은 비슷했어요';
  const saltTxt = salt.length >= 2 && rest.length >= 2 ? (avg(salt.map(r => r.dw)) - avg(rest.map(r => r.dw)) >= 0.3 ? `짠 날 ${salt.length}번 다음 날 ${sign(avg(salt.map(r => r.dw)))}kg` : `짠 날 ${salt.length}번도 오르지 않음`) : '';
  const more = rows.length < 21 ? `${Math.ceil((21 - rows.length) / 7)}주 더 쌓이면 확실해져요` : '';
  return {k: 'react', label: '체중 반응', title, sub: [`${rows.length}일`, `탄수 ${thr}g↑ ${hi.length}번 다음 날 ${sign(dh)}kg`, saltTxt, more].filter(Boolean).join(' · '), html: true};
}

export function insights(db, today){
  const A = actualDB(db), r = rotOf(A), f = r ? forecast(A, today, 14) : {}, d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest);
  const parts = d ? (f[d].slot.parts || []).flatMap(p => p === '이두' || p === '삼두' ? [p, '팔'] : [p]) : [];
  return [nextWorkout(A, today), bodyComp(A, today), partBalance(A, today), exGrowth(A, today, parts), dietCause(A, today), weightReaction(A, today)].filter(Boolean);
}
