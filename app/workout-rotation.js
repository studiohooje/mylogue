// 2026-11-29 대표님(목업 확정): 운동 미리 입력 = 날짜가 아니라 '순서(로테이션)'.
// 그날 차례를 하면 넘어가고, 의도적 휴식·기록 없음이면 차례가 남아 하루씩 밀린다. 차례가 아닌 부위를 하면 실제로 한 것을 따라간다.
// 짜는 방식: order(순서대로) / weekday(요일 고정) / mix(고정 요일 + 나머지 순서). 못 가는 요일, 휴식 규칙, 같은 날 얹기(유산소 주 n회).
// 데이터: settings.schedule.rot. 이 파일은 app.js를 import하지 않는다(순수 함수).
import {setsByPart, chosenParts} from './workout-name.js';
import {REC_HOURS} from './muscle-load.js';

export const PARTS = ['가슴', '등', '어깨', '이두', '삼두', '전완', '하체', '복근', '전신', '유산소', '필라테스', '요가', '스트레칭'];
/* 5.13.6 대표님: 유산소만·필라테스 같은 날도 차례로. 웨이트 부위가 없는 날만 이 이름으로 센다 */
const ACT = e => /필라테스/.test(`${e.name} ${e.part}`) || Array.isArray(e.moves) ? '필라테스' : /요가/.test(e.name) ? '요가' : /스트레칭/.test(e.name) ? '스트레칭' : '유산소';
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
  /* 5.13.25 대표님: 시작할 때 고른 부위(어깨·가슴·팔·하체)까지 '한 부위'로 세서 가슴·삼두 날이 어깨·가슴·삼두 차례를 지웠다 → 실제 세트를 한 부위만, 세트가 없을 때만 고른 부위 */
  const ps = new Set(); for(const w of ws){ const done = setsByPart(w.exercises || []), tot = done.reduce((a, [, n]) => a + n, 0); for(const [p, n] of done) if(n >= tot * 0.2 || p === done[0][0]) ps.add(p); /* 곁들인 몇 세트(페이스 풀 4세트)는 차례를 바꾸지 않음 */ if(!done.length) for(const p of chosenParts(w.targets || [])) for(const x of p === '팔' ? ['이두', '삼두'] : [p]) ps.add(x); }
  if(!ps.size) for(const w of ws) for(const e of w.exercises || []) if(e.kind === 'cardio' || /필라테스|요가|스트레칭/.test(`${e.name} ${e.part}`)) ps.add(ACT(e));
  return {any: ws.length > 0, parts: [...ps], cardio: ws.some(w => (w.exercises || []).some(e => e.kind === 'cardio') || (w.targets || []).some(t => String(t).startsWith('러닝')))};
}
const PART_MUSCLES = {'하체': ['quads', 'hamstrings', 'glutes'], '가슴': ['chest'], '등': ['lats', 'upperBack'], '어깨': ['frontDelt', 'sideDelt', 'rearDelt'], '이두': ['biceps'], '삼두': ['triceps'], '복근': ['abs']};
const overlap = (a = [], b = []) => a.filter(x => b.includes(x)).length;
/* 5.13.25 대표님: 차례는 큰 부위(가슴·등·하체·전신)로 정하고, 어깨는 그날 많이 했을 때만 메인. 이두·삼두·복근·유산소·필라테스 등은 보조 —
   그것만 한 날은 '보너스 운동'(기록은 그대로, 차례·연속 일수는 쉰 날처럼). 단, 그것만으로 된 차례가 순서에 있으면(5분할 팔 날 등) 그 차례로 센다 */
const BIG = new Set(['가슴', '등', '하체', '전신']);
const isMain = p => BIG.has(p) || p === '어깨';
export const slotMain = s => { const p = s?.parts || []; const m = p.filter(isMain); return m.length ? m : p; };
export const mainParts = (dp, r) => { const ps = dp.parts || [], m = ps.filter(isMain); if(m.length) return m; const own = new Set((r?.slots || []).filter(s => !s.rest && !(s.parts || []).some(isMain)).flatMap(s => s.parts || [])); return ps.filter(p => own.has(p)); };
/* 메인이 맞는 차례를 고르고, 그 차례의 메인 중 안 한 게 있으면 감점(가슴 날이 어깨·가슴 차례를 지우지 않게) */
const fit = (s, parts) => { const sm = slotMain(s); if(sm.includes('전신') || parts.includes('전신')) return parts.length ? 1 : -1; const hit = overlap(sm, parts); return hit ? hit * 4 - sm.filter(x => !parts.includes(x)).length : -1; };

// 오늘까지의 기록으로 줄(queue)을 진행하고, 오늘(아직 안 했으면)부터 days일 앞까지 예정을 만든다
export function forecast(db, today, days = 14){
  const r = rotOf(db); if(!r) return {};
  const n = r.slots.length, fixedIds = new Set(Object.values(r.fixed).filter(v => v && v !== 'rest'));
  const cycle = () => r.slots.filter(s => r.mode !== 'mix' || !fixedIds.has(s.id));
  let q = []; const fill = () => { while(q.length < n * 3){ const c = cycle(); if(!c.length) break; q.push(...c); } };
  { const c = cycle(); const i0 = Math.min(r.startIdx, Math.max(0, c.length - 1)); q = [...c.slice(i0), ...c.slice(0, i0)]; fill(); }
  const pend = new Set(); // 한 번 건너뛴 채 줄 앞에 남아 있는 차례
  const take = (parts) => { // 실제로 한 부위를 따라 줄에서 지운다
    if(r.mode === 'weekday') return;
    let best = -1, bs = -Infinity; for(let i = 0; i < Math.min(q.length, n + 1); i++){ const s = q[i]; if(s.rest) continue; const o = fit(s, parts); if(o >= 0 && o > bs){ bs = o; best = i; } }
    if(best < 0) return;
    if(!r.restMust) { while(q[0]?.rest && best > 0){ q.shift(); best--; } }
    /* 5.16.0 대표님: 하체 다음다음 날 또 하체 — 순서와 다르게 한 날마다 건너뛴 차례가 줄 앞에 계속 남아, 묵은 차례가 새 차례 앞에 끼어들었다.
       건너뛴 차례는 한 번만 남기고(하루 바꿔 한 것은 다음 날 이어짐), 한 번 더 건너뛰면 버린다(내가 앞서 간 것). 휴식 차례는 그대로 */
    const keep = []; for(let k = 0; k < best; k++){ const s = q[k]; if(s.rest) keep.push(s); else if(pend.has(s.id)) pend.delete(s.id); else { pend.add(s.id); keep.push(s); } }
    pend.delete(q[best].id); q = [...keep, ...q.slice(best + 1)]; fill();
  };
  let run = 0;
  const todayDone = doneParts(db, today);
  /* 5.13.4 대표님: 오늘 의도적 휴식을 기록했으면 오늘은 끝난 날 — 차례를 오늘에 두지 않고 내일로 */
  const todayClosed = mainParts(todayDone, r).length > 0 || (db.workouts || []).some(w => w.date === today && w.rest && !w.planned);
  const histEnd = todayClosed ? today : addDays(today, -1);
  /* 2026-11-29 대표님: '이번 차례 건너뛰기' — 그날 차례(휴식이 아닌 맨 앞)를 지우고 다음으로 */
  const skip = () => { if(r.mode === 'weekday') return; const i = q.findIndex(s => !s.rest); if(i >= 0){ pend.delete(q[i].id); q.splice(i, 1); fill(); } };
  for(let d = r.start; d <= histEnd; d = addDays(d, 1)){
    const dp = doneParts(db, d), mp = mainParts(dp, r);
    /* 5.13.7 대표님: 계획에 없던 유산소·복근 홈트만 한 날은 웨이트 순서를 건드리지 않는다(웨이트는 쉰 날로) */
    if(!mp.length) for(const x of r.skips) if(x === d) skip();
    if(mp.length){ run++; take(mp); }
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
  const d0 = todayClosed ? today : addDays(today, -1);
  let prevMain = mainParts(doneParts(db, d0), r), gap = prevMain.length ? 0 : 9;
  /* 5.18.10 대표님: "하체를 하고 하루 쉬었으면 하체는 아직 회복이 안 됐는데 왜 또 하체?" — 자동 순서를 회복 계산과 잇는다.
     부위마다 마지막으로 한 날(실제 기록 + 앞서 짠 예정)과 근육 회복 시간(muscle-load REC_HOURS)으로 그날 회복 정도(0~1)를 어림하고,
     순서상 차례가 덜 회복됐으면(90% 미만) 가까운 차례 중 더 회복된 것을 먼저 한다. 모두 절반도 안 풀렸으면 가까운 휴식을 당겨 온다 */
  const last = {}, mark = (parts, d) => { for(const p of parts) for(const x of p === '전신' ? ['하체', '가슴', '등', '어깨'] : [p]) if(!last[x] || last[x] < d) last[x] = d; };
  for(let k = 7; k >= 1; k--){ const x = addDays(from, -k); if(x >= r.start || x <= today) mark(mainParts(doneParts(db, x), r), x); }
  const readiness = (parts, d) => Math.min(1, ...parts.flatMap(p => p === '전신' ? ['하체', '가슴', '등', '어깨'] : [p]).map(p => { if(!last[p]) return 1; const h = Math.max(...(PART_MUSCLES[p] || []).map(m => REC_HOURS[m] || 36), 30), dt = (new Date(`${d}T12:00:00`) - new Date(`${last[p]}T12:00:00`)) / 36e5; return Math.max(0, dt / h); }));
  let prevRest = (db.workouts || []).some(w => w.date === (todayClosed ? today : addDays(today, -1)) && w.rest && !w.planned);
  /* 그날 사용자가 고정한 묶음(그날만 고정·요일 고정)의 큰 부위 */
  const fixedMain = x => { const ov = r.days[x]; if(ov === 'rest' || ov === 'off') return []; if(typeof ov === 'string' && ov.startsWith('x:')) return slotMain({parts: ov.slice(2).split('·')}); const byId = id => r.slots.find(s => s.id === id && !s.rest); if(ov) return byId(ov) ? slotMain(byId(ov)) : []; const fx = r.fixed[wdOf(x)]; return r.mode !== 'order' && fx && fx !== 'rest' && !r.off.includes(wdOf(x)) && byId(fx) ? slotMain(byId(fx)) : []; };
  const useNearest = slot => { const m = slotMain(slot); if(!m.length) return; let i = -1; for(let k = 0; k < Math.min(q.length, n + 1); k++){ if(!q[k].rest && overlap(slotMain(q[k]), m)){ i = k; break; } } if(i >= 0){ q.splice(i, 1); fill(); } };
  for(let i = 0, d = from; i < days; i++, d = addDays(d, 1)){
    const wd = wdOf(d);
    const ov = r.days[d];
    if(r.off.includes(wd) && !ov){ out[d] = {off: true}; run = 0; gap++; prevRest = false; continue; }
    let slot = null;
    const fx = r.fixed[wd];
    /* 5.13.4 대표님: 일정에서 그날만 바꾸기 — 휴식·못 감이면 차례가 그대로 남아 뒤 날이 하루씩 밀리고, 다른 묶음이면 그 묶음을 당겨 온다 */
    if(ov === 'off'){ out[d] = {off: true, ov: true}; run = 0; gap++; prevRest = false; continue; }
    if(ov === 'rest'){ slot = {rest: true, id: 'rest', ov: true}; const k = q.slice(0, n).findIndex(s => s.rest); if(k >= 0){ q.splice(k, 1); fill(); } } /* 그날 쉰 만큼 곧 올 순서의 휴식은 당겨 쓴 것으로 */
    /* 5.13.39 대표님: 루틴에 없는 부위를 그날만(일회성) — 'x:전신', 'x:이두·삼두'. 차례는 쓰지 않아 뒤 날이 하루씩 밀린다 */
    else if(typeof ov === 'string' && ov.startsWith('x:')){ slot = {id: ov, parts: ov.slice(2).split('·').filter(Boolean), items: [], ov: true, once: true}; useNearest(slot); }
    /* 5.13.67 대표님: 목요일을 하체로 고정했더니 금요일에 또 하체 — 고정한 묶음을 뒤에서 당겨 오면서 바로 앞의 '하체·어깨' 차례가 남았다.
       이제 고정한 날은 큰 부위가 겹치는 가장 가까운 차례를 쓴다(그 차례가 없으면 고른 묶음 자체) */
    else if(ov && r.slots.some(s => s.id === ov)){ slot = {...r.slots.find(s => s.id === ov), ov: true}; useNearest(slot); }
    else if(fx === 'rest'){ slot = {rest: true, id: 'rest', fixed: true}; }
    else if(r.mode !== 'order' && fx){ slot = (x => x && {...x, fixed: true})(r.slots.find(s => s.id === fx)); }
    else if(r.mode === 'weekday') slot = null;
    else {
      if(restFull(d)) while(q[0]?.rest){ q.shift(); fill(); }
      if(r.maxRun && run >= r.maxRun && !q[0]?.rest && !restFull(d)) slot = {rest: true, id: 'auto-rest', auto: true};
      else {
        /* 5.13.67 대표님(하체 연속): 순서에서 꺼낼 때 — 어제(한 것·고정·예정)나 내일 고정한 날과 큰 부위가 겹치면 겹치지 않는 가까운 차례를 먼저.
           어제가 휴식이면 순서의 휴식은 넘긴다(휴식 고정이 섞여 휴식이 이틀·사흘 이어지던 것) */
        const d1 = addDays(d, 1), nxRest = r.days[d1] === 'rest' || (!r.days[d1] && r.fixed[wdOf(d1)] === 'rest' && !r.off.includes(wdOf(d1)));
        if((prevRest || nxRest) && !restFull(d)) while(q[0]?.rest){ q.shift(); fill(); }
        const nx = fixedMain(addDays(d, 1)), hard = s => !s.rest && ((gap === 0 && overlap(slotMain(s), prevMain) > 0) || overlap(slotMain(s), nx) > 0), rd = s => readiness(slotMain(s), d);
        let i = 0;
        if(q[0] && !q[0].rest){
          const h0 = hard(q[0]), c0 = rd(q[0]);
          if(h0 || c0 < .9){
            let bi = -1, bv = -1; for(let k = 1; k <= Math.min(n, q.length - 1); k++){ const s = q[k]; if(s.rest || hard(s)) continue; const v = rd(s); if(v > bv + .001){ bv = v; bi = k; } }
            const jr = prevRest ? -1 : q.findIndex((s, k) => k <= n && s.rest);
            if(bi > 0 && (h0 || bv >= c0 + .1) && bv >= .5) i = bi; /* 순서를 지키되 더 회복된 차례를 먼저 */
            else if(jr >= 0 && (h0 || Math.max(c0, bv) < .5)) i = jr; /* 이어서 하거나, 다 덜 풀렸으면 휴식 */
            else if(bi > 0 && h0) i = bi;
          }
        }
        slot = q.splice(i, 1)[0]; fill();
      }
    }
    if(!slot){ out[d] = {none: true}; run = 0; gap++; prevRest = false; continue; }
    out[d] = {slot, rest: !!slot.rest}; run = slot.rest ? 0 : run + 1; if(slot.rest) gap++; else { prevMain = slotMain(slot); gap = 0; mark(prevMain, d); } prevRest = !!slot.rest;
    if(slot.rest){ const k = weekStart(d); rests[k] = (rests[k] || 0) + 1; }
  }
  /* 5.13.7 얹기는 '운동 종류'(actPlan)로 옮김 */
  return out;
}
// 그날 예정(일정·운동 창에서 씀): {title, parts, rest, off, items, addons, from:'rot'}
export function rotPlanFor(db, date, today){
  const f = forecast(db, today, Math.max(14, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5) + 1))[date];
  if(!f || f.none) return null;
  if(f.off) return {title: '못 가요', parts: [], off: true, rest: true, from: 'rot'};
  const s = f.slot;
  return {title: slotTitle(s), parts: s.rest ? [] : [...(s.parts || [])], rest: !!s.rest, items: s.items || [], addons: f.addons || [], from: 'rot', auto: !!s.auto, fixed: !!(s.ov || s.fixed)/* 5.13.67 대표님: 내가 고정한 날은 순서(점선)와 다르게 */};
}
// 다음 차례(설정 화면 요약용)
export function nextSlot(db, today){ const f = forecast(db, today, 14); const d = Object.keys(f).sort().find(k => f[k].slot && !f[k].rest); return d ? {date: d, title: slotTitle(f[d].slot)} : null; }

// 5.13.7 대표님(목업 확정): 운동 종류 여러 개 — 웨이트(위 로테이션) 말고 유산소·필라테스·요가·스트레칭·기타를 따로 계획.
// 종류: {id, kind, title, mode:'week'(주 n회)|'days'(요일 정하기), perWeek, days:[요일], rest:[쉬는 요일], min, items}
// 휴식은 종류마다 따로. 그날 하는 종류가 하나라도 있으면 그 운동이 보이고, 모두 쉬는 날이어야 '휴식'.
export const ACT_KINDS = ['유산소', '필라테스', '요가', '스트레칭', '기타'];
export function actsOf(db){
  const sc = db?.settings?.schedule || {};
  if(Array.isArray(sc.acts)) return sc.acts.filter(a => a && ACT_KINDS.includes(a.kind));
  const r = sc.rot; /* 예전 '같은 날 얹기'는 유산소 종류로 읽는다 */
  return r?.on && Array.isArray(r.addons) ? r.addons.map(a => ({id: a.id, kind: '유산소', title: a.title || '유산소', mode: 'week', perWeek: Number(a.perWeek) || 0, days: [], rest: [], min: Number(a.min) || 0, items: []})) : [];
}
const actDone = (db, d, a) => a.kind !== '기타' && (db.workouts || []).some(w => w.date === d && !w.rest && !w.planned && w.status !== 'planned' && (w.exercises || []).some(e => (e.kind === 'cardio' || /필라테스|요가|스트레칭/.test(`${e.name} ${e.part}`)) && ACT(e) === a.kind));
export function actPlan(db, today, days = 14){
  const acts = actsOf(db), out = {}; if(!acts.length) return out;
  const end = addDays(today, days - 1), ws = s => addDays(s, -((wdOf(s) + 6) % 7)), put = (d, a) => (out[d] ||= []).push(a);
  for(const a of acts){
    if(a.mode === 'days'){ for(let d = today; d <= end; d = addDays(d, 1)) if((a.days || []).map(Number).includes(wdOf(d)) && !(d === today && actDone(db, d, a))) put(d, a); continue; }
    const per = Math.max(0, Math.min(7, Number(a.perWeek) || 0)); if(!per) continue;
    for(let w0 = ws(today); w0 <= end; w0 = addDays(w0, 7)){
      let done = 0; for(let d = w0; d <= today && d < addDays(w0, 7); d = addDays(d, 1)) if(actDone(db, d, a)) done++;
      const cand = []; for(let i = 0; i < 7; i++){ const d = addDays(w0, i); if(d < today || d > end || (d === today && actDone(db, d, a)) || (a.rest || []).map(Number).includes(wdOf(d))) continue; cand.push(d); }
      const left = Math.max(0, per - done); if(!left || !cand.length) continue;
      const step = cand.length / left; for(let k = 0; k < left && k < cand.length; k++) put(cand[Math.floor(k * step)], a);
    }
  }
  /* 5.13.34 대표님: 웨이트 말고 유산소·필라테스 등도 그날만 바꾸기(a.dates: {날짜: 'do'|'rest'}) */
  for(const a of acts) for(const [d, v] of Object.entries(a.dates || {})){
    if(d < today || d > end) continue;
    const has = (out[d] || []).some(x => x.id === a.id);
    if(v === 'rest' && has) out[d] = out[d].filter(x => x.id !== a.id);
    if(v === 'do' && !has && !(d === today && actDone(db, d, a))) put(d, a);
  }
  for(const d of Object.keys(out)) if(!out[d].length) delete out[d];
  return out;
}
