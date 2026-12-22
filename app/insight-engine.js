// 5.13.5 대표님: 인사이트 개편 — "누구나 할 수 있는 말" 대신 내 기록으로 계산한 숫자.
// 여섯 줄: 다음 운동 · 몸 구성 · 부위 균형 · 종목 성장 · 식단 · 체중 반응. 계산은 전부 여기서(앱), 말은 한 줄 결론 + 근거 숫자 한 줄.
// 기록이 모자라면 그 줄은 빼거나 '몇 주 더'를 붙인다. 추측을 사실처럼 말하지 않는다.
import {mealTotals, actualDB, isAssisted, isBlankSet} from './domain.js';
import {recoveryLeft} from './timeline-view.js';
import {scaleRecords, inbodyRecords} from './body-series.js';
import {rotOf, forecast, slotTitle} from './workout-rotation.js';
import {kg1} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const wdOf = s => new Date(`${s}T12:00:00`).getDay();
const r1 = v => Math.round(v * 10) / 10;
const fx = v => kg1(Math.abs(v));
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fx(v);
const avg = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
// 받침 있으면 a(이·은), 없으면 b(가·는)
const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
const MAIN = ['가슴', '등', '하체', '어깨'];
export const REC_PART = {quads: '하체', glutes: '하체', hamstrings: '하체', adductors: '하체', calves: '하체', chest: '가슴', back: '등', lats: '등', traps: '등', erectors: '등', shoulders: '어깨', biceps: '이두', triceps: '삼두'};
const partOf = e => e.part === '팔' ? '팔' : e.part || '';
const strength = w => (w.exercises || []).filter(e => e.kind !== 'cardio');
const doneSets = e => (e.sets || []).filter(s => s.completed !== false && !isBlankSet(s) && Number(s.weight) > 0);
const topW = e => Math.max(0, ...doneSets(e).map(s => Number(s.weight)));
const shortName = n => { const w = String(n).split(/\s+/).filter(x => !['머신', '레이즈'].includes(x)); return w.slice(-2).join(' ') || n; };
export const foodKey = n => String(n || '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s+/g, ' ').trim();

function realWorkouts(db, from, to){ return (db.workouts || []).filter(w => !w.rest && !w.planned && w.status !== 'planned' && w.date >= from && w.date <= to).sort((a, b) => a.date.localeCompare(b.date)); }
function weekSets(db, today){
  const w0 = add(today, -((wdOf(today) + 6) % 7)), ws = realWorkouts(db, w0, today), use = ws.length >= 2 ? ws : realWorkouts(db, add(today, -6), today), m = {};
  for(const w of use) for(const e of strength(w)){ const p = partOf(e); if(p) m[p] = (m[p] || 0) + (e.sets || []).filter(s => s.completed !== false && s.type !== '웜업').length; }
  return {m, week: ws.length >= 2};
}
function tiredParts(db, today){ return [...new Set(Object.entries(recoveryLeft(db, today)).filter(([, v]) => v >= 0.25).sort((a, b) => b[1] - a[1]).map(([id]) => REC_PART[id]).filter(Boolean))]; }

// 한 번에 올리는 무게(대표님 2026-12-22: "기구마다 올리는 단위가 다르니 잘 해야 해"):
// 그 종목·그 기구에서 실제로 써 본 무게들의 가장 작은 차이를 그 기구의 한 칸으로 본다(60→62.5 → 2.5).
// 써 본 무게가 하나뿐이면 모른다(null) → 숫자를 지어내지 않고 '한 칸 올려 보세요'라고만 한다.
export function learnStep(weights, unit = 'kg'){
  if(unit === 'level') return 1;
  const w = [...new Set(weights.map(Number).filter(v => v > 0).map(v => Math.round(v * 100) / 100))].sort((a, b) => a - b);
  const min = unit === 'lb' ? 1 : 0.5;
  let step = null; for(let i = 1; i < w.length; i++){ const g = Math.round((w[i] - w[i - 1]) * 100) / 100; if(g >= min && (step == null || g < step)) step = g; }
  return step;
}
// 이 종목(같은 기구·같은 단위)에서 써 본 무게 → 한 칸
export function stepFor(db, {exerciseId, name, machineId = null, unit = 'kg'}){
  const same = e => (exerciseId ? e.exerciseId === exerciseId : e.name === name) && (e.machineId || null) === (machineId || null);
  const ws = []; for(const w of db.workouts || []) if(!w.planned && !w.rest) for(const e of w.exercises || []) if(same(e)) for(const s of e.sets || []) if(s.type !== '웜업' && (s.unit || 'kg') === unit && s.completed !== false && Number(s.weight) > 0) ws.push(s.weight);
  return learnStep(ws, unit);
}
// 다음 세트 목표: 가장 무거운 세트를 모두 12회 채웠으면 한 칸 올리고, 아니면 같은 무게로 한 번 더. 어시스트는 보조 무게를 줄이는 게 올리는 것
// step을 모르면(null) weight도 null(화면은 '한 칸 올려서'). 단계(level)는 늘 1칸.
export function nextSetGoal(sets, {assisted = false, hold = false, step = null} = {}){
  const t = assisted ? Math.min(...sets.map(s => Number(s.weight))) : Math.max(...sets.map(s => Number(s.weight))), top = sets.filter(s => Number(s.weight) === t), unit = top[0].unit || 'kg';
  const lastReps = top.map(s => Number(s.reps) || 0), up = !hold && lastReps.every(r => r >= 12), st = unit === 'level' ? 1 : step > 0 && step <= Math.max(unit === 'lb' ? 5 : 2.5, t * 0.12) ? step : null; /* 한 번 크게 뛴 기록(40→60)을 한 칸으로 보지 않게 */
  const upW = st == null ? null : Math.round((assisted ? Math.max(0, t - st) : t + st) * 100) / 100;
  return {up, unit, step: st, lastWeight: t, lastReps, sets: Math.max(3, top.length), weight: up ? upW : t, reps: up ? 10 : hold ? Math.max(...lastReps) : Math.min(12, Math.max(...lastReps) + 1)};
}

// 1. 다음 운동: 운동 미리 입력의 차례(없으면 이번 주 가장 적게 한 회복된 부위) + 지난번 그 부위 종목으로 다음 세트 목표
export function nextWorkout(db, today){
  /* 5.13.39 운동 기록도 분할도 없으면 근거 없는 추천을 하지 않는다 */
  if(!rotOf(db) && !(db.workouts || []).some(w => !w.planned && !w.rest && (w.exercises || []).length)) return null;
  let title = '', parts = [];
  if(rotOf(db)){ const f = forecast(db, today, 14), d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest); if(d){ title = slotTitle(f[d].slot); parts = f[d].slot.parts || []; } }
  const tired = tiredParts(db, today), {m} = weekSets(db, today);
  if(!title){ const p = MAIN.filter(x => !tired.includes(x)).sort((a, b) => (m[a] || 0) - (m[b] || 0))[0]; if(!p) return null; title = p; parts = [p]; }
  const want = new Set(parts.flatMap(p => p === '이두' || p === '삼두' || p === '전완' ? [p, '팔'] : [p]));
  const last = new Map();
  for(const w of realWorkouts(db, add(today, -42), today)) for(const e of strength(w)) if(want.has(partOf(e)) && topW(e)) last.set(e.exerciseId || e.name, {e, date: w.date});
  const plan = [...last.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map(({e}) => {
    const ds = doneSets(e), g = nextSetGoal(ds, {assisted: isAssisted(e), step: stepFor(db, {exerciseId: e.exerciseId, name: e.name, machineId: e.machineId, unit: ds[0]?.unit || 'kg'})}), u = g.unit === 'level' ? '단계' : g.unit;
    return {name: e.name, line: `${g.weight == null ? `${fx(g.lastWeight)}${u}에서 한 칸 위` : `${fx(g.weight)}${u}`} × ${g.up ? '10~12' : g.reps} · ${g.sets}세트`, up: g.up};
  });
  const g = strengthTrend(db, today).filter(x => want.has(x.part) && x.pct <= -0.05 && x.pct > -0.5).sort((a, b) => a.pct - b.pct)[0]; /* 5.13.38 성장과 같은 계산 */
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

// 4. 종목 성장 — 5.13.38 대표님(플러스 점검 B): '처음 vs 마지막 최고 무게'는 횟수를 무시해 틀렸다(85kg×5 → 80kg×12를 '내려갔다').
// 세션마다 추정 최대 무게(Epley: 무게×(1+횟수/30), 12회까지만 셈)를 내고, 4주 동안 3번 이상 한 종목의 추세(최소제곱)로 판단. 추세 변화가 ±3% 안이면 '그대로'.
export const e1rm = (w, r) => Number(w) * (1 + Math.min(12, Math.max(1, Number(r) || 1)) / 30);
export function strengthTrend(db, today){
  const m = new Map();
  for(const w of realWorkouts(db, add(today, -27), today)) for(const e of strength(w)){
    const best = Math.max(0, ...doneSets(e).map(x => e1rm(x.weight, x.reps))); if(!(best > 0)) continue;
    const k = e.exerciseId || e.name, g = m.get(k) || {name: e.name, part: partOf(e), xs: []}; const prev = g.xs.find(x => x.date === w.date);
    if(prev) prev.v = Math.max(prev.v, best); else g.xs.push({date: w.date, v: best}); m.set(k, g);
  }
  return [...m.values()].filter(g => g.xs.length >= 3).map(g => {
    const t0 = new Date(`${g.xs[0].date}T12:00:00`).getTime(), xs = g.xs.map(x => (new Date(`${x.date}T12:00:00`).getTime() - t0) / 864e5), ys = g.xs.map(x => x.v);
    const mx = avg(xs), my = avg(ys), sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), slope = sxx ? xs.reduce((a, x, k) => a + (x - mx) * (ys[k] - my), 0) / sxx : 0;
    const span = xs.at(-1), from = my - slope * (mx), to = my + slope * (span - mx);
    return {...g, from, to, pct: from > 0 ? (to - from) / from : 0, n: g.xs.length, days: span};
  });
}
export function exGrowth(db, today, focus = []){
  const g = strengthTrend(db, today); if(!g.length) return null;
  const up = g.filter(x => x.pct >= 0.03 && x.pct <= 0.6).sort((a, b) => b.pct - a.pct), down = g.filter(x => x.pct <= -0.05 && x.pct > -0.5).sort((a, b) => (focus.includes(b.part) - focus.includes(a.part)) || a.pct - b.pct);
  const wk = Math.max(1, Math.round(Math.max(...g.map(x => x.days)) / 7));
  if(!up.length && !down.length) return {k: 'grow', label: '종목 성장', title: `${g.length}종목 모두 힘이 그대로예요`, sub: `${wk}주 · 추정 최대 무게(무게×횟수) 추세 · 3번 이상 한 종목`};
  const u = up[0], d = down[0];
  const title = [u ? `${shortName(u.name)} 힘 +${Math.round(u.pct * 100)}%` : '', d ? `${shortName(d.name)}${josa(shortName(d.name), '은', '는')} <b class="ins-w">${Math.round(d.pct * 100)}%</b>` : ''].filter(Boolean).join(', ');
  const rows = [...up.slice(0, 3), ...down.slice(0, 2)].map(x => [x.name, `추정 최대 ${fx(x.from)} → ${fx(x.to)}kg · ${x.n}번`]);
  return {k: 'grow', label: '종목 성장', title, sub: `${wk}주 · 무게와 횟수를 함께 본 추정 최대 무게의 흐름`, detail: rows, html: true};
}

// 5. 식단: 최근 10일(기록한 날) 평균 vs 목표, 넘친 것의 주범 음식
export function dietCause(db, today){
  const s = db.settings || {}, goal = {kcal: Number(s.calorieGoal) || 0, c: Number(s.carbsGoal) || 0, p: Number(s.proteinGoal) || 0, f: Number(s.fatGoal) || 0};
  const meals = (db.meals || []).filter(m => !m.planned && m.date <= today && m.date >= add(today, -13)), days = [...new Set(meals.map(m => m.date))].sort().slice(-10);
  if(days.length < 5 || !goal.f) return null;
  const ms = meals.filter(m => days.includes(m.date)), t = mealTotals(ms), n = days.length, a = {kcal: t.calories / n, c: t.carbs / n, p: t.protein / n, f: t.fat / n};
  const over = [['지방', a.f, goal.f, 'fat'], ['탄수', a.c, goal.c, 'carbs'], ['칼로리', a.kcal, goal.kcal, 'calories']].filter(([, v, g]) => g && v > g * 1.1).sort((x, y) => y[1] / y[2] - x[1] / x[2])[0];
  let title, detail = null;
  if(over){
    /* 5.13.38 플러스 점검 A: '고구마 (찐 것)'이 '것)'이 되던 마지막 단어 묶기 → 괄호·브랜드 뺀 음식 이름으로 */const by = {}; for(const m of ms){ const k = foodKey(m.name); if(k) by[k] = (by[k] || 0) + (Number(m[over[3]]) || 0); }
    const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => k), unit = over[3] === 'calories' ? 'kcal' : 'g';
    title = `${over[0]}${josa(over[0], '이', '가')} 목표보다 하루 ${Math.round(over[1] - over[2])}${unit} 많아요 — 가장 큰 몫은 ${top.join('·')}`;
    /* 5.13.38 플러스 점검 B: 결론을 행동으로 — 가장 큰 몫 음식을 3분의 1 줄였을 때 하루 얼마, 그리고 지난주 대비 흐름 */
    const share = Math.round((by[top[0]] || 0) / n / 3);
    const wk = k => { const ds = days.filter(d => k ? d > add(today, -7) : d <= add(today, -7)); if(ds.length < 3) return null; return mealTotals(ms.filter(m => ds.includes(m.date)))[over[3]] / ds.length - over[2]; };
    const nowW = wk(true), prevW = wk(false);
    detail = [['줄여 보기', share >= (unit === 'kcal' ? 50 : 5) ? `${top[0]} 양을 3분의 1 줄이면 하루 약 ${share}${unit} 줄어요` : `${top[0]}${josa(top[0], '을', '를')} 한 끼만 다른 걸로 바꿔 보세요`]];
    if(nowW != null && prevW != null) detail.push(['지난주와 비교', `목표보다 ${prevW > 0 ? '+' : ''}${Math.round(prevW)}${unit} → 이번 주 ${nowW > 0 ? '+' : ''}${Math.round(nowW)}${unit}${nowW < prevW - (unit === 'kcal' ? 50 : 5) ? ' · 줄고 있어요' : nowW > prevW + (unit === 'kcal' ? 50 : 5) ? ' · 늘었어요' : ''}`]);
  } else if(goal.p && a.p < goal.p * 0.85) title = `단백질이 목표보다 하루 ${Math.round(goal.p - a.p)}g 적어요`;
  else title = '탄단지가 목표 안이에요';
  return {k: 'diet', label: '식단', title, detail, m: over ? {key: over[3], label: over[0], diff: over[1] - over[2], unit: over[3] === 'calories' ? 'kcal' : 'g', food: Object.entries((() => { const b = {}; for(const x of ms){ const k = foodKey(x.name); if(k) b[k] = (b[k] || 0) + (Number(x[over[3]]) || 0); } return b; })()).sort((x, y) => y[1] - x[1])[0]?.[0] || ''} : null, sub: `${n}일 평균 · 지방 ${Math.round(a.f)} / ${Math.round(goal.f)}g · 단백질 ${Math.round(a.p)} / ${Math.round(goal.p)}g · 탄수 ${Math.round(a.c)} / ${Math.round(goal.c)}g`};
}

// 6. 체중 반응: 탄수 많은 날·짠 날의 다음 날 아침 체중 변화를 다른 날과 비교(3주 안 되면 '더 쌓이면')
export function weightReaction(db, today){
  const sc = scaleRecords(db), first = new Map(); for(const b of sc) if(!first.has(b.date)) first.set(b.date, Number(b.weight));
  const meals = (db.meals || []).filter(m => !m.planned && m.date < today && m.date >= add(today, -42)), days = [...new Set(meals.map(m => m.date))].sort();
  const rows = days.map(d => { const t = mealTotals(meals.filter(m => m.date === d)), w0 = first.get(d), w1 = first.get(add(d, 1)); return w0 != null && w1 != null ? {c: t.carbs || 0, na: t.sodium || 0, dw: w1 - w0} : null; }).filter(Boolean);
  if(rows.length < 6) return null;
  const cs = rows.map(r => r.c).sort((a, b) => a - b), thr = Math.round(cs[Math.floor(cs.length * 0.6)] / 10) * 10;
  const hi = rows.filter(r => r.c >= thr), lo = rows.filter(r => r.c < thr), salt = rows.filter(r => r.na >= 2000), rest = rows.filter(r => r.na < 2000);
  /* 5.13.38 플러스 점검 B: 표본이 적으면 단정하지 않는다 — 양쪽 각 8일 이상일 때만, '같이 나타났다'로 */
  if(hi.length < 8 || lo.length < 8) return {k: 'react', label: '체중 반응', title: '탄수와 다음 날 체중은 아직 판단하기 일러요', sub: `탄수 많은 날 ${hi.length}일 · 적은 날 ${lo.length}일 — 각 8일이 넘으면 알려 드려요`};
  const dh = avg(hi.map(r => r.dw)), dl = avg(lo.map(r => r.dw)), diff = dh - dl;
  const title = diff >= 0.3 ? `탄수 많은 날 다음 날 아침이 다른 날보다 <b class="ins-w">${sign(diff)}kg</b> 높았어요` : diff <= -0.3 ? `탄수 많은 날 다음 날 아침이 오히려 ${sign(diff)}kg 낮았어요` : '탄수를 많이 먹은 날과 다음 날 체중은 거의 관계가 없었어요';
  const saltTxt = salt.length >= 2 && rest.length >= 2 ? (avg(salt.map(r => r.dw)) - avg(rest.map(r => r.dw)) >= 0.3 ? `짠 날 ${salt.length}번 다음 날 ${sign(avg(salt.map(r => r.dw)))}kg` : `짠 날 ${salt.length}번도 오르지 않음`) : '';
  const more = rows.length < 21 ? `${Math.ceil((21 - rows.length) / 7)}주 더 쌓이면 확실해져요` : '';
  return {k: 'react', label: '체중 반응', title, sub: [`${rows.length}일`, `탄수 ${thr}g 넘은 날 ${hi.length}일 ${sign(dh)}kg · 아닌 날 ${lo.length}일 ${sign(dl)}kg`, saltTxt, more].filter(Boolean).join(' · '), detail: [['읽는 법', '같이 나타난 것이라 원인이라고 단정할 수 없어요. 탄수·소금이 많은 날 뒤 체중은 대개 물·음식 무게라 며칠 안에 돌아와요.']], html: true};
}

/* 5.13.41 대표님(플러스 점검 B '지난주 제안 → 이번 주 결과'): 지난 두 주 기록만으로 정해지는 '한 주 한 가지'.
   제안(그 주) = 그 전 주 기록에서 가장 키울 만한 한 가지(식사 기록한 날·단백질 채운 날·운동한 날·밤 9시 넘어 먹은 날), 결과 = 그 주 실제 숫자.
   따로 저장하지 않아도 같은 기록이면 늘 같은 제안 — 기기·동기화와 상관없이 같다. 점수 말고 해낸 것만 칭찬 */
const monOf = d => add(d, -((wdOf(d) + 6) % 7));
export function weekStats(db, from){
  const to = add(from, 6), meals = (db.meals || []).filter(m => !m.planned && m.date >= from && m.date <= to), byDay = {};
  for(const m of meals) (byDay[m.date] ||= []).push(m);
  const pg = Number(db.settings?.proteinGoal) || 0;
  return {
    meal: Object.keys(byDay).length,
    protein: pg ? Object.values(byDay).filter(ms => mealTotals(ms).protein >= pg * 0.95).length : null,
    work: new Set(realWorkouts(db, from, to).filter(w => (w.exercises || []).length).map(w => w.date)).size,
    late: Object.values(byDay).filter(ms => ms.some(m => Number(String(m.loggedAt || '').slice(11, 13)) >= 21)).length,
  };
}
const FOCUS = {meal: '식사 기록한 날', protein: '단백질 목표 채운 날', work: '운동한 날', late: '밤 9시 넘어 먹은 날'};
export function focusFrom(s){
  if(!s) return null;
  if(s.meal < 5) return {key: 'meal', base: s.meal, target: Math.min(7, s.meal + 2)};
  if(s.protein != null && s.protein < 5) return {key: 'protein', base: s.protein, target: Math.min(7, s.protein + 2)};
  if(s.work < 3) return {key: 'work', base: s.work, target: s.work + 1};
  if(s.late >= 3) return {key: 'late', base: s.late, target: s.late - 1};
  if(s.work < 5) return {key: 'work', base: s.work, target: s.work + 1};
  return null;
}
const focusText = f => f ? `${FOCUS[f.key]} ${f.base}일 → ${f.target}일` : '';
const metFocus = (f, v) => f.key === 'late' ? v <= f.target : v >= f.target;
export function weekFocus(db, today){
  const cur = monOf(today), prev = add(cur, -7), prev2 = add(cur, -14);
  const s2 = weekStats(db, prev2), s1 = weekStats(db, prev);
  if(!s2.meal && !s2.work && !s1.meal && !s1.work) return null;
  const was = focusFrom(s2), now = focusFrom(s1), detail = [];
  let title;
  if(was){ const v = s1[was.key] ?? 0, met = metFocus(was, v);
    title = met ? `지난주 한 가지를 해냈어요 — ${FOCUS[was.key]} ${v}일` : `지난주 ${FOCUS[was.key]} ${v}일 · 해 보려던 건 ${was.target}일`;
    detail.push(['지난주 한 가지', focusText(was)], ['지난주 결과', `${v}일${met ? ' · 해냈어요' : ''}`]);
  } else title = now ? `이번 주 한 가지 — ${focusText(now)}` : '지난주 리듬이 좋아요';
  if(now) detail.push(['이번 주 한 가지', focusText(now)]);
  return {k: 'focus', label: '한 주 한 가지', title, detail};
}
export function insights(db, today){
  const A = actualDB(db), r = rotOf(A), f = r ? forecast(A, today, 14) : {}, d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest);
  const parts = d ? (f[d].slot.parts || []).flatMap(p => p === '이두' || p === '삼두' || p === '전완' ? [p, '팔'] : [p]) : [];
  return [nextWorkout(A, today), bodyComp(A, today), partBalance(A, today), exGrowth(A, today, parts), dietCause(A, today), weightReaction(A, today)].filter(Boolean);
}

// 6.3.1 대표님: 운동 입력(자세히·간편) 안 마일로 한 줄 — 그 종목 첫 세트 전에, 지난번(같은 기구·같은 방식)을 보고 오늘 목표. 숫자는 앱이 계산
export function goalLine(db, s, last){
  const sets = (last?.sets || []).filter(x => x.type !== '웜업' && Number(x.weight) > 0); if(!sets.length) return '';
  const unit = sets[0].unit || 'kg', u = unit === 'level' ? '단계' : unit, f = v => String(Math.round(Number(v) * 10) / 10);
  const pain = !!db.checkins?.[s.date]?.pain, g = nextSetGoal(sets, {assisted: isAssisted({name: s.name || '', exerciseId: s.exerciseId}), hold: pain, step: stepFor(db, {exerciseId: s.exerciseId, machineId: s.machineId || null, unit})});
  if(pain) return '오늘은 통증이 있어 무게는 그대로 가요';
  if(g.up) return g.weight == null ? `${f(g.lastWeight)}${u} 12회를 다 채웠어요 · 한 칸 올려 볼까요` : `오늘은 ${f(g.weight)}${u}로 10~12회 해 볼까요`;
  return `같은 ${f(g.weight)}${u}로 ${g.reps}회 해 볼까요`;
}
