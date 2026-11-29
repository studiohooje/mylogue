// 2026-11-29 대표님(목업 확정): 운동 미리 입력 = 날짜가 아니라 '순서(로테이션)'.
// 그날 차례를 하면 넘어가고, 의도적 휴식·기록 없음이면 차례가 남아 하루씩 밀린다. 차례가 아닌 부위를 하면 실제로 한 것을 따라간다.
// 짜는 방식: order(순서대로) / weekday(요일 고정) / mix(고정 요일 + 나머지 순서). 못 가는 요일, 휴식 규칙, 같은 날 얹기(유산소 주 n회).
// 데이터: settings.schedule.rot. 이 파일은 app.js를 import하지 않는다(순수 함수).
import {setsByPart, chosenParts} from './workout-name.js';

export const PARTS = ['가슴', '등', '어깨', '이두', '삼두', '하체', '복근', '전신'];
/* 5.13.4 대표님: 변형 분할(3분할+휴식을 조금 바꿔 두 번 등)도 고를 수 있게 선택지를 늘림. k는 저장값이라 바꾸지 않는다 */
export const SPLITS = [
  {k: 'full', name: '전신', slots: [['전신'], 'rest']},
  {k: '2', name: '2분할', slots: [['가슴', '등', '어깨', '이두', '삼두'], ['하체', '복근']]},
  {k: '2r', name: '2분할+휴식', slots: [['가슴', '등', '어깨', '이두', '삼두'], ['하체', '복근'], 'rest']},
  {k: 'ppl', name: '밀기·당기기·하체', slots: [['가슴', '어깨', '삼두'], ['등', '이두'], ['하체', '복근']]},
  {k: 'pplr', name: '밀기·당기기·하체+휴식', slots: [['가슴', '어깨', '삼두'], ['등', '이두'], ['하체', '복근'], 'rest']},
  {k: '3', name: '3분할', slots: [['가슴', '삼두'], ['등', '이두'], ['하체', '어깨']]},
  {k: '3r', name: '3분할+휴식', slots: [['가슴', '삼두'], ['등', '이두'], ['하체', '어깨'], 'rest']},
  {k: '3x2', name: '3분할 두 번(변형)', slots: [['가슴', '삼두'], ['등', '이두'], ['하체'], ['어깨', '가슴', '삼두'], ['등', '이두'], ['하체', '어깨']]},
  {k: '3x2r', name: '3분할+휴식 두 번(변형)', slots: [['가슴', '삼두'], ['등', '이두'], ['하체'], 'rest', ['어깨', '가슴', '삼두'], ['등', '이두'], ['하체', '어깨'], 'rest']},
  {k: '4', name: '4분할', slots: [['가슴'], ['등'], ['하체'], ['어깨', '이두', '삼두']]},
  {k: '4r', name: '4분할+휴식', slots: [['가슴'], ['등'], ['하체'], ['어깨', '이두', '삼두'], 'rest']},
  {k: '5', name: '5분할', slots: [['가슴'], ['등'], ['하체'], ['어깨'], ['이두', '삼두']]},
  {k: '6', name: '6분할', slots: [['가슴'], ['등'], ['하체'], ['어깨'], ['이두', '삼두'], ['복근']]},
];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const wdOf = s => new Date(`${s}T12:00:00`).getDay();
const uid = () => `s${Math.random().toString(36).slice(2, 9)}`;
export const slotTitle = s => !s ? '' : s.rest ? '휴식' : (s.parts || []).join('·') || s.title || '운동';

export function slotsOf(splitKey){ const sp = SPLITS.find(x => x.k === splitKey) || SPLITS.find(x => x.k === '3r'); return sp.slots.map(p => p === 'rest' ? {id: uid(), rest: true} : {id: uid(), parts: [...p], items: []}); }
export function defaultRot(today){ return {on: true, mode: 'mix', split: '3r', slots: slotsOf('3r'), fixed: {}, off: [], restMust: true, maxRun: 0, maxRest: 0, addons: [], start: today, startIdx: 0}; }
export function rotOf(db){
  const r = db?.settings?.schedule?.rot;
  if(!r || !r.on || !Array.isArray(r.slots) || !r.slots.length) return null;
  return {mode: ['order', 'weekday', 'mix'].includes(r.mode) ? r.mode : 'order', slots: r.slots.filter(s => s && (s.rest || (s.parts || []).length)), fixed: r.fixed && typeof r.fixed === 'object' ? r.fixed : {}, off: Array.isArray(r.off) ? r.off.map(Number) : [], restMust: r.restMust !== false, maxRun: Number(r.maxRun) || 0, maxRest: Number(r.maxRest) || 0, addons: Array.isArray(r.addons) ? r.addons : [], start: r.start || '1970-01-01', startIdx: Number(r.startIdx) || 0, split: r.split, skips: Array.isArray(r.skips) ? r.skips.map(String) : [], days: r.days && typeof r.days === 'object' ? r.days : {}};
}
// 그날 실제로 한 웨이트 부위
export function doneParts(db, date){
  const ws = (db.workouts || []).filter(w => w.date === date && !w.planned && w.status !== 'planned' && !w.rest);
  const ps = new Set(); for(const w of ws){ for(const [p] of setsByPart(w.exercises || [])) ps.add(p); for(const p of chosenParts(w.targets || [])) ps.add(p); }
  return {any: ws.length > 0, parts: [...ps], cardio: ws.some(w => (w.exercises || []).some(e => e.kind === 'cardio') || (w.targets || []).some(t => String(t).startsWith('러닝')))};
}
const overlap = (a = [], b = []) => a.filter(x => b.includes(x)).length;

// 오늘까지의 기록으로 줄(queue)을 진행하고, 오늘(아직 안 했으면)부터 days일 앞까지 예정을 만든다
export function forecast(db, today, days = 14){
  const r = rotOf(db); if(!r) return {};
  const n = r.slots.length, fixedIds = new Set(Object.values(r.fixed).filter(v => v && v !== 'rest'));
  const cycle = () => r.slots.filter(s => r.mode !== 'mix' || !fixedIds.has(s.id));
  let q = []; const fill = () => { while(q.length < n * 3){ const c = cycle(); if(!c.length) break; q.push(...c); } };
  { const c = cycle(); const i0 = Math.min(r.startIdx, Math.max(0, c.length - 1)); q = [...c.slice(i0), ...c.slice(0, i0)]; fill(); }
  const take = (parts) => { // 실제로 한 부위를 따라 줄에서 지운다
    if(r.mode === 'weekday') return;
    let best = -1, bs = 0; for(let i = 0; i < Math.min(q.length, n + 1); i++){ const s = q[i]; if(s.rest) continue; const o = overlap(s.parts, parts); if(o > bs){ bs = o; best = i; } }
    if(best < 0) return;
    if(q[0]?.rest && best > 0 && r.restMust) { q.splice(best, 1); fill(); return; }
    if(!r.restMust) { while(q[0]?.rest && best > 0){ q.shift(); best--; } }
    q.splice(best, 1); fill();
  };
  let run = 0;
  const todayDone = doneParts(db, today);
  /* 5.13.4 대표님: 오늘 의도적 휴식을 기록했으면 오늘은 끝난 날 — 차례를 오늘에 두지 않고 내일로 */
  const todayClosed = todayDone.any || (db.workouts || []).some(w => w.date === today && w.rest && !w.planned);
  const histEnd = todayClosed ? today : addDays(today, -1);
  /* 2026-11-29 대표님: '이번 차례 건너뛰기' — 그날 차례(휴식이 아닌 맨 앞)를 지우고 다음으로 */
  const skip = () => { if(r.mode === 'weekday') return; const i = q.findIndex(s => !s.rest); if(i >= 0){ q.splice(i, 1); fill(); } };
  for(let d = r.start; d <= histEnd; d = addDays(d, 1)){
    const dp = doneParts(db, d);
    if(!dp.any) for(const x of r.skips) if(x === d) skip();
    if(dp.any){ run++; if(dp.parts.length) take(dp.parts); }
    else { run = 0; if(r.mode !== 'weekday' && q[0]?.rest && r.fixed[wdOf(d)] !== 'rest'){ q.shift(); fill(); } }
    if(d > today) break;
  }
  if(!todayClosed) for(const x of r.skips) if(x === today) skip(); /* 같은 날 여러 번 누르면 그만큼 넘어감 */
  // 얹기: 주(월요일 시작)마다 n회, 이번 주 이미 한 횟수는 빼고 운동하는 날에 고르게
  const out = {};
  const weekStart = s => addDays(s, -((wdOf(s) + 6) % 7));
  const from = todayClosed ? addDays(today, 1) : today;
  /* 5.13.5 대표님: 한 주(월~일) 최대 휴식 — 고정 휴식·그날 휴식·기록한 휴식을 세고, 남은 고정 휴식까지 치면 넘칠 때 순서의 휴식 차례는 건너뛴다. 못 가요·불가는 세지 않음 */
  const rests = {};
  if(r.maxRest){ const w0 = weekStart(from); rests[w0] = (db.workouts || []).filter(w => w.rest && !w.planned && w.date >= w0 && w.date < from).length; }
  const restAhead = d => { let n = 0; for(let x = addDays(d, 1); wdOf(x) !== 1; x = addDays(x, 1)){ if(r.days[x] === 'rest' || (!r.days[x] && r.fixed[wdOf(x)] === 'rest' && !r.off.includes(wdOf(x)))) n++; } return n; };
  const restFull = d => r.maxRest && (rests[weekStart(d)] || 0) + restAhead(d) >= r.maxRest;
  for(let i = 0, d = from; i < days; i++, d = addDays(d, 1)){
    const wd = wdOf(d);
    const ov = r.days[d];
    if(r.off.includes(wd) && !ov){ out[d] = {off: true}; run = 0; continue; }
    let slot = null;
    const fx = r.fixed[wd];
    /* 5.13.4 대표님: 일정에서 그날만 바꾸기 — 휴식·못 감이면 차례가 그대로 남아 뒤 날이 하루씩 밀리고, 다른 묶음이면 그 묶음을 당겨 온다 */
    if(ov === 'off'){ out[d] = {off: true, ov: true}; run = 0; continue; }
    if(ov === 'rest'){ slot = {rest: true, id: 'rest', ov: true}; if(q[0]?.rest){ q.shift(); fill(); } }
    else if(ov && r.slots.some(s => s.id === ov)){ const i = q.findIndex(s => s.id === ov); slot = i >= 0 ? q.splice(i, 1)[0] : r.slots.find(s => s.id === ov); fill(); slot = {...slot, ov: true}; }
    else if(fx === 'rest'){ slot = {rest: true, id: 'rest', fixed: true}; }
    else if(r.mode !== 'order' && fx){ slot = r.slots.find(s => s.id === fx) || null; }
    else if(r.mode === 'weekday') slot = null;
    else {
      if(restFull(d)) while(q[0]?.rest){ q.shift(); fill(); }
      if(r.maxRun && run >= r.maxRun && !q[0]?.rest && !restFull(d)) slot = {rest: true, id: 'auto-rest', auto: true};
      else { slot = q.shift(); fill(); }
    }
    if(!slot){ out[d] = {none: true}; run = 0; continue; }
    out[d] = {slot, rest: !!slot.rest}; run = slot.rest ? 0 : run + 1;
    if(slot.rest){ const k = weekStart(d); rests[k] = (rests[k] || 0) + 1; }
  }
  for(const a of r.addons){
    const per = Math.max(0, Math.min(7, Number(a.perWeek) || 0)); if(!per) continue;
    const weeks = {};
    for(const d of Object.keys(out)) (weeks[weekStart(d)] ||= []).push(d);
    for(const [ws, ds] of Object.entries(weeks)){
      let done = 0; for(let d = ws; d < from; d = addDays(d, 1)) if(doneParts(db, d).cardio) done++;
      const cand = ds.filter(d => out[d].slot && !out[d].rest), left = Math.max(0, per - done);
      if(!left || !cand.length) continue;
      const step = cand.length / left; for(let k = 0; k < left && k < cand.length; k++){ const d = cand[Math.floor(k * step)]; (out[d].addons ||= []).push(a); }
    }
  }
  return out;
}
// 그날 예정(일정·운동 창에서 씀): {title, parts, rest, off, items, addons, from:'rot'}
export function rotPlanFor(db, date, today){
  const f = forecast(db, today, Math.max(14, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5) + 1))[date];
  if(!f || f.none) return null;
  if(f.off) return {title: '불가', parts: [], off: true, rest: true, from: 'rot'};
  const s = f.slot;
  return {title: slotTitle(s), parts: s.rest ? [] : [...(s.parts || [])], rest: !!s.rest, items: s.items || [], addons: f.addons || [], from: 'rot', auto: !!s.auto};
}
// 다음 차례(설정 화면 요약용)
export function nextSlot(db, today){ const f = forecast(db, today, 14); const d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest); return d ? {date: d, title: slotTitle(f[d].slot)} : null; }
