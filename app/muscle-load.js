// 5.17.0 근육 부하·회복 계산(대표님 2026-12-08: "최대한 과학적이고 합리적으로, 아예 새로").
// 한 곳에서만 계산한다 — 홈·운동 탭·코치·인사이트가 모두 이 파일을 쓴다. 이 파일은 app.js를 import하지 않는다.
// 계산 순서: ① 종목(+방식) → 근육별 개입 비율 ② 세트마다 '얼마나 힘든 세트였나'(0~1) ③ 근육별 부하 = Σ 세트 강도 × 비율
//           ④ 근육마다 다른 회복 시간 × 그날 양 × 사람(성별·나이) → 지금 남은 피로 ⑤ 화면용 단계(오늘 씀·회복 중·준비됨)
// 화면에는 숫자·퍼센트를 내지 않는다(단계만). 개인차가 커서 정답이 아니라 근거 있는 어림이다.
import {MUSCLE_SHARES} from './muscle-shares-data.js';
import {EXERCISE_META} from './exercise-meta.js';
import {EXERCISE_CATALOG} from './catalog.js';
import {PILATES_DICT} from './pilates-moves-data.js';
import {familyOfExercise} from './exercise-family.js';

export const MUSCLES = ['chest', 'lats', 'upperBack', 'traps', 'erectors', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'];
export const MUSCLE_NAMES = {chest: '가슴', lats: '광배', upperBack: '상부 등', traps: '승모근', erectors: '척추기립근', shoulders: '어깨', biceps: '이두', triceps: '삼두', forearms: '전완', abs: '복근', obliques: '옆구리', glutes: '둔근', quads: '앞 허벅지', hamstrings: '뒤 허벅지', adductors: '내전근', calves: '종아리'};
// 예전 근육 이름 'back'(등 하나) → 광배·상부 등
export const expandIds = ids => [...new Set((ids || []).flatMap(id => id === 'back' ? ['lats', 'upperBack'] : [id]))].filter(id => MUSCLES.includes(id));

// ── ① 방식(머신·케이블·스미스) ─────────────────────────────────────────────
// 한 묶음(dim) 안에서는 하나만 고른다. 값은 근육 비율에 곱하는 배수(근전도 연구의 방향·크기를 따른 어림).
const O = (id, label, mult) => ({id, label, mult});
const GRIP_W = pat => ({dim: '그립 너비', options: pat === 'pullV' ? [O('narrow', '좁게', {biceps: 1.15, upperBack: .9}), O('wide', '넓게', {lats: 1.05, upperBack: 1.1, biceps: .8})] : pat === 'pullH' ? [O('narrow', '좁게', {lats: 1.15, upperBack: .9}), O('wide', '넓게', {upperBack: 1.15, shoulders: 1.2, lats: .8, biceps: .9})] : pat === 'pushV' ? [O('narrow', '좁게', {triceps: 1.15}), O('wide', '넓게', {triceps: .85})] : [O('narrow', '좁게', {triceps: 1.3, chest: .85}), O('wide', '넓게', {chest: 1.05, triceps: .8})]});
const HOLD = pat => ({dim: '잡는 법', options: pat === 'curl' ? [O('neutral', '뉴트럴(해머)', {forearms: 1.6, biceps: .85}), O('over', '오버그립', {forearms: 2, biceps: .7})] : pat === 'pushV' ? [O('neutral', '뉴트럴', {triceps: 1.1, chest: 1.25})] : [O('under', '언더그립', pat === 'pullV' ? {biceps: 1.3, upperBack: .85} : {biceps: 1.3, lats: 1.1}), O('neutral', '뉴트럴', {biceps: 1.15, forearms: 1.15})]});
const VARIANT_SETS = {
 pullV: [GRIP_W('pullV'), HOLD('pullV')],
 pullH: [GRIP_W('pullH'), HOLD('pullH'), {dim: '당기는 높이', options: [O('high', '높게(가슴 위)', {upperBack: 1.15, shoulders: 1.25, traps: 1.25, lats: .75}), O('low', '낮게(배 쪽)', {lats: 1.2, upperBack: .9})]}],
 pushH: [GRIP_W('pushH'), {dim: '각도', options: [O('incline', '인클라인', {shoulders: 1.3, chest: .95}), O('decline', '디클라인', {shoulders: .75, triceps: 1.05})]}],
 fly: [{dim: '방향', options: [O('hiLo', '위에서 아래로', {shoulders: .8}), O('loHi', '아래에서 위로', {shoulders: 1.35})]}],
 pushV: [GRIP_W('pushV'), HOLD('pushV')],
 legs: [{dim: '발 위치', options: [O('feetHigh', '발 높게', {glutes: 1.25, hamstrings: 1.3, quads: .85}), O('feetLow', '발 낮게', {quads: 1.1, glutes: .8, calves: 1.25})]}, {dim: '발 너비', options: [O('feetNarrow', '좁게', {quads: 1.05, adductors: .7}), O('feetWide', '넓게', {adductors: 1.4, glutes: 1.1})]}],
 curl: [HOLD('curl')]
};
const catById = id => id ? EXERCISE_CATALOG.find(x => x.id === id) || null : null;
function variantKind(ex){
 const cat = catById(ex?.exerciseId || ex?.id) || catById(ex?.baseExerciseId) || ex;
 if (!cat || !/^(머신|케이블|스미스)$/.test(cat.equipment || '')) return '';
 const m = EXERCISE_META[cat.id] || {};
 if (m.p === '수직 당기기') return 'pullV';
 if (m.p === '수평 당기기' && m.f === '당기기') return 'pullH';
 if (m.p === '수평 밀기' && m.f === '가슴 밀기') return 'pushH';
 if (m.p === '고립' && m.f === '가슴 모으기') return 'fly';
 if (m.p === '수직 밀기') return 'pushV';
 if (m.p === '스쿼트') return 'legs';
 if (m.p === '고립' && m.f === '이두') return 'curl';
 return '';
}
/** 이 종목에서 고를 수 있는 방식 묶음. 없으면 빈 배열(프리웨이트는 방식이 따로 된 종목으로 이미 있다). */
// 같은 것을 두 번 고르게 하지 않는다: 이미 '방식'(따로 된 종목 묶음)에 그립·각도가 있으면 그 묶음은 뺀다
const FAM_GRIP = /그립|와이드|클로즈|내로우|언더|뉴트럴|패럴렐|해머|리버스|로프/, FAM_ANGLE = /인클라인|디클라인|하이|로우|높|낮/;
export function variantGroups(ex){
 const cat = catById(ex?.exerciseId || ex?.id) || catById(ex?.baseExerciseId) || ex, labels = `${cat?.name || ''} ${(familyOfExercise(cat?.id)?.items || []).map(x => x[0]).join(' ')}`;
 return (VARIANT_SETS[variantKind(ex)] || []).filter(g => !(/그립|잡는/.test(g.dim) && FAM_GRIP.test(labels)) && !(/각도|높이|방향/.test(g.dim) && FAM_ANGLE.test(labels)));
}
/** 저장용 방식 글자('wide+under'). 이 종목에 없는 값·같은 묶음 중복은 버린다. */
export function cleanVariant(v, ex){
 const want = String(v || '').split('+').filter(Boolean), out = [];
 for (const g of variantGroups(ex)) { const hit = g.options.find(o => want.includes(o.id)); if (hit) out.push(hit.id); }
 return out.join('+');
}
export const variantLabel = (v, ex) => { const ids = String(v || '').split('+'); return variantGroups(ex).flatMap(g => g.options.filter(o => ids.includes(o.id)).map(o => o.label)).join(' · '); };

// ── ① 종목 → 근육 비율 ─────────────────────────────────────────────────────
const round2 = x => Math.round(x * 100) / 100;
function fromIds(primary, secondary, name = ''){
 const out = {}, pull = /풀|랫|친업|pull|lat/i.test(name);
 const put = (id, v) => { if (id === 'back') { out.lats = Math.max(out.lats || 0, pull ? v : v * .8); out.upperBack = Math.max(out.upperBack || 0, pull ? v * .5 : v); } else if (MUSCLES.includes(id)) out[id] = Math.max(out[id] || 0, v); };
 (primary || []).forEach((id, i) => put(id, i ? .8 : 1));
 (secondary || []).forEach(id => { if (!(primary || []).includes(id)) put(id, .4); });
 return out;
}
const PART_IDS = {'가슴': ['chest'], '등': ['back'], '하체': ['quads', 'glutes', 'hamstrings'], '어깨': ['shoulders'], '팔': ['biceps', 'triceps'], '이두': ['biceps'], '삼두': ['triceps'], '복근': ['abs', 'obliques'], '전신': ['quads', 'glutes', 'back', 'shoulders']};
const sameSet = (a = [], b = []) => a.length === b.length && a.every(x => b.includes(x));
/** 종목(기록의 한 종목 또는 도감 종목)의 근육 비율 {근육: 0~1}. variant는 'wide+under' 꼴. */
export function sharesOf(ex, variant = ex?.variant || '', {single = false} = {}){
 if (!ex) return {};
 const cat = catById(ex.exerciseId || ex.id) || catById(ex.baseExerciseId);
 const table = cat && MUSCLE_SHARES[cat.id];
 // 머신 등록 때 타깃을 손으로 바꿨으면(도감과 다르면) 그 값을 따른다
 const custom = ex.primaryMuscleIds?.length && cat && !sameSet(ex.primaryMuscleIds, cat.primaryMuscleIds);
 const partIds = PART_IDS[ex.part] || [];// 타깃 정보가 없는 옛 기록은 부위 이름으로
 let s = {...(table && !custom ? table : fromIds(ex.primaryMuscleIds?.length ? ex.primaryMuscleIds : cat?.primaryMuscleIds || partIds, ex.secondaryMuscleIds?.length || ex.primaryMuscleIds?.length ? ex.secondaryMuscleIds : cat?.secondaryMuscleIds, ex.name || cat?.name))};
 const ids = String(variant || '').split('+');
 for (const g of variantGroups(ex)) for (const o of g.options) if (ids.includes(o.id)) for (const [m, k] of Object.entries(o.mult)) { if (s[m]) s[m] *= k; else if (k >= 1.25) s[m] = .2; }
 // 한쪽씩 하면 몸통이 돌아가지 않게 버티는 일이 는다
 if (single) s.obliques = Math.max(s.obliques || 0, .2);
 const max = Math.max(0, ...Object.values(s));
 if (!max) return {};
 for (const k of Object.keys(s)) { s[k] = round2(Math.min(1, s[k] / max)); if (s[k] < .12) delete s[k]; }
 return s;
}
/** 그림용: 주 타깃(0.6 이상)·보조 타깃 */
export function targetsOf(ex, variant){ const s = sharesOf(ex, variant), e = Object.entries(s).sort((a, b) => b[1] - a[1]); return {primary: e.filter(x => x[1] >= .6).map(x => x[0]), secondary: e.filter(x => x[1] < .6).map(x => x[0])}; }

// ── ② 세트 강도 ───────────────────────────────────────────────────────────
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const e1rm = s => (Number(s.weight) || 0) * (1 + (Number(s.reps) || 0) / 30);// Epley
export const exKey = e => `${e.exerciseId || e.name || ''}|${e.machineId || ''}|${e.variant || ''}`;
const isWarm = s => s.type === '웜업';
/** 한 세트가 '한계에 얼마나 가까웠나'를 0.15~1.1로. RPE가 있으면 그것, 없으면 내 최근 최고 기록(추정 1RM) 대비. */
export function setDose(s, best = 0){
 if (s.completed === false) return 0;
 if (isWarm(s)) return .15;
 if (s.rpe != null && s.rpe > 0) return clamp((s.rpe - 3) / 6, .35, 1.1);
 const v = e1rm(s);
 if (!v || !best) return v ? .85 : .75;// 처음 하는 종목·맨몸
 return clamp(.35 + (v / best - .6) / .35 * .65, .35, 1);
}

// ── ③ 한 번의 운동 → 근육별 부하 ───────────────────────────────────────────
const PILATES_FOCUS = [[/코어|복부|굴곡/, 'abs'], [/측면|측굴|회전|옆구리/, 'obliques'], [/둔근|골반|고관절|후면 사슬/, 'glutes'], [/신전|등 위쪽|자세/, 'erectors'], [/햄스트링/, 'hamstrings'], [/내전근/, 'adductors'], [/어깨|견갑/, 'shoulders'], [/하체|하지/, 'quads'], [/광배/, 'lats'], [/삼두|팔|상체 근력/, 'triceps'], [/가슴/, 'chest'], [/종아리|발목/, 'calves']];
const isPilates = e => e.kind === 'cardio' && (e.part === '필라테스' || /필라테스/.test(e.name || '') || (e.moves || []).length > 0);
function pilatesMuscles(e){
 const hit = new Map();
 for (const mv of e.moves || []) { const row = PILATES_DICT.find(r => r[0] === (mv.name || mv)); for (const f of row?.[5] || []) for (const [re, id] of PILATES_FOCUS) if (re.test(f)) hit.set(id, (hit.get(id) || 0) + 1); }
 if (!hit.size) return ['abs', 'obliques', 'glutes', 'erectors'];
 const top = Math.max(...hit.values());
 return [...hit.entries()].filter(([, n]) => n >= top * .4).map(([id]) => id);
}
/** 운동 한 건의 근육별 부하. bestOf(key) = 그 종목·머신·방식의 최근 최고 추정 1RM. 필라테스는 light로 따로 돌려준다. */
export function workoutDoses(w, bestOf = () => 0){
 const dose = {}, items = {}, light = new Set();
 for (const e of w.exercises || []) {
  if (isPilates(e)) { for (const id of pilatesMuscles(e)) light.add(id); continue; }
  if (e.kind === 'cardio') continue;
  const sets = (e.sets || []).filter(s => s.completed !== false), best = bestOf(exKey(e));
  if (!sets.length) continue;
  const single = sets.some(s => s.side === 'single' || s.side === 'alt'), sh = sharesOf(e, e.variant, {single});
  const d = sets.reduce((a, s) => a + setDose(s, best), 0), n = sets.filter(s => !isWarm(s)).length;
  for (const [m, k] of Object.entries(sh)) { dose[m] = (dose[m] || 0) + d * k; (items[m] = items[m] || []).push({name: e.name, sets: n, share: k}); }
 }
 return {dose, items, light: [...light].filter(id => !dose[id])};
}

// ── ④ 회복 ────────────────────────────────────────────────────────────────
// 근육별 기본 회복 시간(시간): 큰 근육·늘어나며 힘쓰는 근육일수록 길다. '보통 양'(힘든 세트 8개)을 했을 때 기준.
export const REC_HOURS = {quads: 72, hamstrings: 72, glutes: 72, adductors: 72, chest: 60, lats: 60, erectors: 60, upperBack: 54, traps: 48, shoulders: 48, biceps: 42, triceps: 42, calves: 36, forearms: 30, abs: 30, obliques: 30};
const REF_DOSE = 8;
/** 사람 보정: 나이가 들수록 조금 길게, 여성은 조금 짧게(연구가 엇갈려 보정 폭을 작게 둔다). 값이 없으면 1. */
export function personFactor(profile = {}, year = new Date().getFullYear()){
 // 나이: 영양 프로필의 나이 → 없으면 가입 때 고른 나이대(가운데 값)
 const age = Number(profile.age) > 0 ? Number(profile.age) : Number(profile.ageBand) > 0 ? Number(profile.ageBand) + 5 : Number(profile.birthYear) > 1900 ? year - Number(profile.birthYear) : 0;
 const a = !age ? 1 : age < 30 ? 1 : age < 40 ? 1.05 : age < 50 ? 1.12 : age < 60 ? 1.2 : 1.3;
 return a * (profile.sex === 'female' || profile.sex === 'f' ? .92 : 1);
}
const localDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const endOf = w => { const t = w.loggedAt ? new Date(w.loggedAt) : null; return t && !Number.isNaN(t.getTime()) && localDay(t) === w.date ? t : new Date(`${w.date}T19:00:00`); };

/** 그 날짜의 근육 상태.
 *  반환: {state:{근육:'use1'|'use2'|'rec1'|'rec2'|'ready'}, used[], recovering[], ready[], fatigue{}, info{근육:{date,items[]}}, hasHistory} */
export function muscleState(db, date, now = null){
 const ws = (db.workouts || []).filter(w => !w.rest && !w.planned && w.date <= date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
 const t0 = now ? new Date(now).getTime() : date === localDay(new Date()) ? Date.now() : new Date(`${date}T21:00:00`).getTime();
 // 종목·머신·방식별 최근 90일 최고 추정 1RM
 const best = new Map();
 for (const w of ws) { if ((t0 - new Date(`${w.date}T12:00:00`)) / 864e5 > 90) continue; for (const e of w.exercises || []) if (e.kind !== 'cardio') { const k = exKey(e); for (const s of e.sets || []) if (s.completed !== false && !isWarm(s)) best.set(k, Math.max(best.get(k) || 0, e1rm(s))); } }
 const pf = personFactor({...(db.settings?.nutritionProfile || {}), ageBand: db.settings?.preferences?.ageBand}, new Date(t0).getFullYear());
 const fatigue = {}, info = {}, infoToday = {}, today = {}, todayLight = new Set(), seen = new Set();
 for (const w of ws) {
  const r = workoutDoses(w, k => best.get(k) || 0), h = (t0 - endOf(w).getTime()) / 36e5;
  if (w.date === date) { for (const [m, d] of Object.entries(r.dose)) today[m] = (today[m] || 0) + d; r.light.forEach(m => todayLight.add(m)); }
  if ((t0 - new Date(`${w.date}T12:00:00`)) / 864e5 <= 45) [...Object.keys(r.dose), ...r.light].forEach(m => seen.add(m));
  for (const [m, d] of Object.entries(r.dose)) {
   { const box = w.date === date ? infoToday : info; if (d >= .5 && (!box[m] || box[m].date <= w.date)) box[m] = {date: w.date, items: [...(box[m]?.date === w.date ? box[m].items : []), ...r.items[m]].sort((a, b) => b.share * b.sets - a.share * a.sets).slice(0, 3)}; }
   if (w.date === date || h < 0 || h > 144) continue;
   const ratio = Math.min(1.5, d / REF_DOSE), T = REC_HOURS[m] * clamp(.5 + .5 * ratio, .5, 1.25) * pf;
   fatigue[m] = (fatigue[m] || 0) + ratio * Math.max(0, 1 - h / T);
  }
  // 필라테스(대표님 '가'): 한 날은 연한 주황, 다음 날 하루만 연한 파랑
  if (Math.round((new Date(`${date}T12:00:00`) - new Date(`${w.date}T12:00:00`)) / 864e5) === 1) for (const m of r.light) { fatigue[m] = Math.max(fatigue[m] || 0, .3); if (!info[m] || info[m].date < w.date) info[m] = {date: w.date, items: [{name: '필라테스', sets: 0, share: .5}]}; }
 }
 const state = {}, top = Math.max(0, ...Object.values(today));
 for (const m of MUSCLES) {
  const d = today[m] || 0;
  if (d && d >= top * .6) state[m] = 'use1';
  else if ((d >= .5 && d >= top * .12) || todayLight.has(m)) state[m] = 'use2';
  else if ((fatigue[m] || 0) >= .5) state[m] = 'rec1';
  else if ((fatigue[m] || 0) >= .12) state[m] = 'rec2';
  else if (seen.has(m)) state[m] = 'ready';
 }
 // 근거: 오늘 쓴 근육은 오늘 종목, 나머지는 그 전 마지막 종목
 for (const m of MUSCLES) if (/^use/.test(state[m] || '') && infoToday[m]) info[m] = infoToday[m]; else if (todayLight.has(m) && state[m] === 'use2') info[m] = {date, items: [{name: '필라테스', sets: 0, share: .5}]};
 const by = (...k) => MUSCLES.filter(m => k.includes(state[m]));
 return {state, used: by('use1', 'use2').sort((a, b) => (today[b] || 0) - (today[a] || 0)), recovering: by('rec1', 'rec2').sort((a, b) => fatigue[b] - fatigue[a]), ready: by('ready'), fatigue, info, hasHistory: seen.size > 0};
}
/** 예전 이름 그대로(코치·인사이트가 쓴다): {근육: 남은 피로}. 'back'은 광배·상부 등 중 큰 값. */
export function recoveryLeft(db, date, now = null){
 const f = {...muscleState(db, date, now).fatigue};
 if (f.lats || f.upperBack) f.back = Math.max(f.lats || 0, f.upperBack || 0);
 return f;
}
// 글로 나열할 때: 비슷한 근육을 묶어 짧게(광배+상부 등 → 등, 허벅지·둔근 등 셋 이상 → 하체)
const GROUPS = [['등', ['lats', 'upperBack']], ['하체', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']], ['코어', ['abs', 'obliques']], ['팔', ['biceps', 'triceps', 'forearms']]];
export function muscleWords(ids = []){
 let rest = [...ids]; const out = [];
 for (const m of ids) {
  if (!rest.includes(m)) continue;
  const g = GROUPS.find(([, list]) => list.includes(m)), mine = g ? g[1].filter(x => rest.includes(x)) : [];
  if (g && (mine.length === g[1].length || mine.length >= 3)) { out.push(g[0]); rest = rest.filter(x => !mine.includes(x)); }
  else { out.push(MUSCLE_NAMES[m]); rest = rest.filter(x => x !== m); }
 }
 return out;
}
