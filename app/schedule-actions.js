// 2026-11-27 일정 1단계: 일정 넣기·고치기·지우기, 요일별 운동 계획 고치기
import {$s, $f} from './app-state.js';
import {cleanEvent, eventsOn, clearFuture, schedOf, withSched, kindOf, addDays, suggestWeekPlan, weekTitle, shiftTime, copyDays} from './schedule-plan.js';
import {defaultRot, slotsOf, forecast, SPLITS, actsOf} from './workout-rotation.js';
import {dayOptions, dayValue} from './plan-sheet.js';
import {shotsOf, shotName, withShot} from './shots.js';
import {emptyQuickMeal} from './quick-entry.js';
import {ensurePush} from './push.js';
import {dayItemsInit, diToggleSS} from './day-plan.js';
const mondayOf = d => addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const sid = () => `s${Math.random().toString(36).slice(2, 9)}`;
function readItems(){ const st = $s.rotEdit; if(!st) return; document.querySelectorAll('[data-rot-items]').forEach(el => { const s = st.slots.find(x => x.id === el.dataset.rotItems); if(s) s.items = el.value.split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, 15); }); }
/* 2026-11-29 운동 미리 입력 창 열기: 저장된 것이 있으면 복사해서, 없으면 3분할+휴식으로 */
function openRot(){
  const cur = $s.db.settings?.schedule?.rot, today = $f.today();
  if(cur?.on && cur.slots?.length){ const f = forecast($s.db, today, 14), first = Object.keys(f).sort().find(k => f[k].slot && !f[k].slot.auto); $s.rotEdit = {...JSON.parse(JSON.stringify(cur)), existing: true, nextId: first ? f[first].slot.id : cur.slots[0].id, open: ''}; }
  else { const r = defaultRot(today); $s.rotEdit = {...r, nextId: r.slots[0].id, open: ''}; }
  $s.modal = 'sched-rot'; $f.render();
}
/* 5.13.7 운동 종류(유산소·필라테스…) 편집 */
function actClick(d){
  const st = $s.actEdit; if(!st) return false;
  const k = Object.keys(d).find(x => x.startsWith('act') && x !== 'actTitle'); if(!k) return false;
  const t = document.querySelector('[data-act-title]'); if(t) st.title = t.value.trim().slice(0, 20);
  const v = d[k], tog = (arr, x) => arr.map(Number).includes(x) ? arr.map(Number).filter(y => y !== x) : [...arr.map(Number), x];
  if(k === 'actMode') st.mode = v === 'days' ? 'days' : 'week';
  else if(k === 'actPer') st.perWeek = Math.max(1, Math.min(7, (Number(st.perWeek) || 0) + Number(v)));
  else if(k === 'actMin') st.min = Math.max(0, Math.min(240, (Number(st.min) || 0) + Number(v) * 10));
  else if(k === 'actRest') st.rest = tog(st.rest || [], Number(v));
  else if(k === 'actDay') st.days = tog(st.days || [], Number(v));
  else if(k === 'actSave' || k === 'actDel'){
    if(k === 'actSave' && st.mode === 'days' && !(st.days || []).length){ $f.toast('하는 요일을 하나 이상 골라 주세요.'); return true; }
    const list = actsOf($s.db).filter(a => a.id !== st.id), a = {id: st.id, kind: st.kind, title: st.title || st.kind, mode: st.mode, perWeek: Number(st.perWeek) || 0, days: st.days || [], rest: st.rest || [], min: Number(st.min) || 0, items: st.items || []};
    const rot = $s.db.settings?.schedule?.rot, sc0 = $s.db.settings?.schedule || {};
    $s.db = $f.save(withSched($s.db, {...(k === 'actDel' ? {weekPlan: {}} : {}), acts: k === 'actSave' ? [...list, a] : list, ...(rot?.addons?.length ? {rot: {...rot, addons: []}} : {})}));
    $s.actEdit = null; $s.modal = 'sched-work'; $f.render(); if(k === 'actSave') $f.toast(`${a.title}을 저장했어요.`); else undoSched(`${a.title} 계획을 지웠어요.`, sc0); return true;
  }
  else return false;
  $f.render(); return true;
}
function rotClick(d){
  const st = $s.rotEdit; if(!st) return false;
  const k = Object.keys(d).find(x => x.startsWith('rot') && x !== 'rotItems' && x !== 'rotItemq'); if(!k) return false;
  readItems();
  const v = d[k], slot = id => st.slots.find(s => s.id === id);
  if(k === 'rotSplitopen') st.splitOpen = !st.splitOpen;
  else if(k === 'rotSplit'){ st.split = v; st.splitOpen = false; if(v !== 'custom'){ st.slots = slotsOf(v); st.nextId = st.slots[0].id; st.fixed = {}; st.open = ''; } }
  else if(k === 'rotDup'){ /* 붙인 뒤 차례를 눌러 조금씩 바꾸면 변형 분할 */ st.slots = [...st.slots, ...st.slots.map(x => ({...x, id: sid(), parts: [...(x.parts || [])], items: [...(x.items || [])]}))]; st.split = 'custom'; st.splitOpen = false; }
  else if(k === 'rotOpen'){ st.open = st.open === v ? '' : v; st.itemQ = ''; }
  else if(k === 'rotItemadd'){ const i = v.indexOf(':'), sl = slot(v.slice(0, i)), name = v.slice(i + 1); if(sl && name && !(sl.items || []).includes(name)) sl.items = [...(sl.items || []), name].slice(0, 15); }
  else if(k === 'rotItemdel'){ const [id, n] = v.split(':'), sl = slot(id); if(sl) sl.items = (sl.items || []).filter((_, i) => i !== Number(n)); }
  else if(k === 'rotItemq') return false;
  else if(k === 'rotPart'){ const [id, p] = v.split(':'), s = slot(id); if(s){ const ps = new Set(s.rest ? [] : s.parts || []); ps.has(p) ? ps.delete(p) : ps.add(p); s.parts = [...ps]; s.rest = false; st.split = 'custom'; } }
  else if(k === 'rotRest'){ const s = slot(v); if(s){ s.rest = !s.rest; if(s.rest) s.parts = []; st.split = 'custom'; } }
  else if(k === 'rotMv'){ const [id, dir] = v.split(':'), i = st.slots.findIndex(s => s.id === id), j = i + Number(dir); if(i >= 0 && j >= 0 && j < st.slots.length){ [st.slots[i], st.slots[j]] = [st.slots[j], st.slots[i]]; st.split = 'custom'; } }
  else if(k === 'rotNext') st.nextId = v;
  else if(k === 'rotDel'){ if(st.slots.length > 1){ st.slots = st.slots.filter(s => s.id !== v); for(const w of Object.keys(st.fixed || {})) if(st.fixed[w] === v) delete st.fixed[w]; if(st.nextId === v) st.nextId = st.slots[0].id; st.split = 'custom'; } }
  else if(k === 'rotAdd'){ const s = {id: sid(), parts: [], items: []}; st.slots.push(s); st.open = s.id; st.split = 'custom'; }
  else if(k === 'rotDay'){ const wd = Number(v); st.dayPick = st.dayPick === wd ? null : wd; }
  else if(k === 'rotDayset'){ const [w, nx] = v.split(':'), wd = Number(w); st.off = (st.off || []).filter(x => x !== wd); st.fixed = {...(st.fixed || {})}; delete st.fixed[wd]; if(nx === 'off') st.off.push(wd); else if(nx) st.fixed[wd] = nx; st.dayPick = null; }
  else if(k === 'rotRestmust') st.restMust = !st.restMust;
  else if(k === 'rotMaxrest') st.maxRest = Math.max(0, Math.min(6, (Number(st.maxRest) || 0) + Number(v)));
  else if(k === 'rotMaxrun') st.maxRun = Math.max(0, Math.min(7, (Number(st.maxRun) || 0) + Number(v)));
  else if(k === 'rotAdadd') st.addons = [...(st.addons || []), {id: sid(), title: '유산소', perWeek: 2, min: 30}];
  else if(k === 'rotAdn' || k === 'rotAdm'){ const [id, dv] = v.split(':'), a = (st.addons || []).find(x => x.id === id); if(a){ if(k === 'rotAdn') a.perWeek = Math.max(1, Math.min(7, a.perWeek + Number(dv))); else a.min = Math.max(10, Math.min(180, a.min + Number(dv))); } }
  else if(k === 'rotAddel') st.addons = (st.addons || []).filter(a => a.id !== v);
  else if(k === 'rotSave'){
    const slots = st.slots.filter(s => s.rest || (s.parts || []).length).map(s => s.rest ? {id: s.id, rest: true} : {id: s.id, parts: s.parts, items: s.items || []});
    if(!slots.some(s => !s.rest)){ $f.toast('운동할 부위를 한 차례 이상 골라 주세요.'); return true; }
    const fixedIds = new Set(Object.values(st.fixed || {}).filter(x => x && x !== 'rest')), cyc = slots.filter(s => !fixedIds.has(s.id));
    const rot = {on: true, mode: 'mix', split: st.split, slots, fixed: st.fixed || {}, off: st.off || [], restMust: st.restMust !== false, maxRun: Number(st.maxRun) || 0, maxRest: Number(st.maxRest) || 0, addons: (st.addons || []).map(({id, title, perWeek, min}) => ({id, title, perWeek, min})), start: $f.today(), startIdx: Math.max(0, cyc.findIndex(s => s.id === st.nextId))};
    const sc0 = $s.db.settings?.schedule || {}; $s.db = $f.save(withSched($s.db, {rot: {...rot, addons: []}, ...(Array.isArray(sc0.acts) ? {} : {acts: actsOf($s.db)})})); $s.modal = 'sched-work'; $s.rotEdit = null; $f.render(); $f.toast('웨이트 계획을 저장했어요.'); return true;
  }
  else if(k === 'rotOff'){ const cur = $s.db.settings?.schedule?.rot; const sc0 = $s.db.settings?.schedule || {}; $s.db = $f.save(withSched($s.db, {rot: {...(cur || {}), on: false}, weekPlan: {}/* 6.15.0 예전 요일 계획이 다시 나타나지 않게 */, ...(Array.isArray(sc0.acts) ? {} : {acts: actsOf($s.db)})})); $s.modal = 'sched-work'; $s.rotEdit = null; $f.render(); undoSched('웨이트 계획을 지웠어요.', sc0); return true; }
  $f.render(); return true;
}

function readForm(){ const f = document.getElementById('sched-form'), st = $s.schedAdd; if(!f || !st) return; for(const k of ['title', 'time', 'note', 'dose', 'until']){ const el = f.querySelector(`[name="${k}"]`); if(el) st[k] = el.value; } }
/* 5.13.34 루틴 종목 찾기: 칠 때마다 결과만 다시(입력 칸은 그대로) */
export function schedInput(t){ if(t?.dataset?.diQ !== undefined && $s.diEdit){ $s.diEdit.q = t.value; clearTimeout($s.rotQT); $s.rotQT = setTimeout(() => $f.patchKeep('di-q'), 120); return true; } if(t?.dataset?.rotItemq === undefined || !$s.rotEdit) return false; $s.rotEdit.itemQ = t.value; clearTimeout($s.rotQT); $s.rotQT = setTimeout(() => $f.patchKeep('rot-itemq'), 120); return true; }
/* 6.15.0 일정 설정을 지우기 전으로 되돌리기 */
const undoSched = (msg, before) => $f.toastUndo(msg, () => { $s.db = $f.save(withSched({...$s.db, settings: {...$s.db.settings, schedule: {}}}, before)); $f.render(); });
/* 반복 일정을 누른 날: 그날에 있으면 그날, 아니면 오늘 뒤 가장 가까운 날 */
function hitDay(e, t){ const near = t.closest?.('[data-calendar]')?.dataset.calendar || $s.schedDay || $s.selectedDate, has = x => eventsOn($s.db, x).some(o => o.id === e.id); if(near && has(near)) return near; for(let i = 0, x = $f.today(); i < 8; i++, x = addDays(x, 1)) if(has(x)) return x; return ''; }
const setShots = shots => { $s.db = $f.save(withSched($s.db, {shots})); $f.render(); };
export function schedClick(t){
  const d = t.dataset || {};
  /* 5.18.16 운동 미리 등록(그날 할 종목·슈퍼세트) — 일정 날짜 창·운동 중 '계획 고치기'에서 */
  if(d.dayItems !== undefined || d.planEdit !== undefined){ const date = d.dayItems || d.planEdit || $s.quickWorkout?.date; if(!date) return true; $s.diEdit = {date, groups: dayItemsInit($s.db, date), q: '', back: $s.modal}; $s.modal = 'day-items'; $f.render(); return true; }
  const di = $s.diEdit;
  if(di && $s.modal === 'day-items'){
    const n = k => Number(d[k]);
    if(d.diAdd){ di.groups = [...di.groups, [d.diAdd]].slice(0, 20); di.q = ''; $f.render(); document.getElementById('di-q')?.focus(); return true; }
    if(d.diDel !== undefined){ di.groups = di.groups.filter((_, i) => i !== n('diDel')); $f.render(); return true; }
    if(d.diMv !== undefined){ const i = n('diMv'), g = [...di.groups]; if(i > 0) [g[i - 1], g[i]] = [g[i], g[i - 1]]; di.groups = g; $f.render(); return true; }
    if(d.diSs !== undefined){ const i = n('diSs'); if(i > 0) di.groups = diToggleSS(di.groups, i); $f.render(); return true; }
    if(d.diClear !== undefined){ di.groups = []; $f.render(); return true; }
    if(d.diSave !== undefined){ const all = {...($s.db.settings?.schedule?.dayItems || {})}; if(di.groups.length) all[di.date] = di.groups; else delete all[di.date];
      const t = $f.today(); for(const k of Object.keys(all)) if(k < addDays(t, -60)) delete all[k]; /* 지난 날 것은 두 달만 */
      const free = di.back === 'week-work' && di.groups.length && !eventsOn($s.db, di.date).some(e => e.kind === 'workout'); /* 6.16.0 한 주 운동에서 종목만 골라도 일정에 */
      $s.db = $f.save(withSched($s.db, {dayItems: all, ...(free ? {events: [...schedOf($s.db).events, cleanEvent({kind: 'workout', date: di.date, title: '운동'})]} : {})})); const q = $s.quickWorkout; if(q && q.date === di.date){ q.planGroups = null; q.planNext = ''; }
      $s.modal = di.back || null; $s.diEdit = null; $f.render(); $f.toast(di.groups.length ? `${Number(di.date.slice(5, 7))}/${Number(di.date.slice(8))} 운동 ${di.groups.length}개를 미리 등록했어요.` : '미리 등록한 운동을 비웠어요.'); return true; }
  }
  if(d.calOff){ /* 5.18.14 일정 필터 */ const k = d.calOff, cur = $s.db.settings?.schedule?.calOff || [], next = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]; $s.db = $f.save(withSched($s.db, {calOff: next})); $f.render(); return true; }
  if(d.schedToday !== undefined){ $s.selectedDate = $f.today(); $s.schedWk = ''; $f.render(); return true; }
  if(d.schedView){ $s.schedView = d.schedView === 'w' ? 'w' : 'm'; try{ localStorage.setItem('mylogue.schedView', $s.schedView); }catch{} $f.render(); return true; }
  if(d.schedWk){ $s.schedWk = addDays(mondayOf($s.schedWk || $s.selectedDate), Number(d.schedWk) * 7); $f.render(); return true; }
  if(d.dayact !== undefined){ const [date, id, v] = d.dayact.split('|'), t = $f.today(), list = actsOf($s.db).map(a => { if(a.id !== id) return a; const dates = Object.fromEntries(Object.entries(a.dates || {}).filter(([k]) => k >= t && k !== date)); if(v) dates[date] = v; return {...a, dates}; }); const sc0 = $s.db.settings?.schedule || {}, rot = sc0.rot; $s.db = $f.save(withSched($s.db, {acts: list, ...(rot?.addons?.length ? {rot: {...rot, addons: []}} : {})})); $f.render(); return true; }
  /* 5.13.40 대표님: 생리 주기 — 타임라인에서 바로 숨기기, 다시 보이기는 설정 › 화면 */
  if(d.periodHide !== undefined){ $s.db = $f.save(withSched($s.db, {hidePeriod: true})); $f.render(); $f.toast('타임라인에서 숨겼어요. 설정 › 화면에서 다시 보이게 할 수 있어요.'); return true; }
  if(d.periodShow !== undefined){ $s.db = $f.save(withSched($s.db, {hidePeriod: !$s.db.settings?.schedule?.hidePeriod})); $f.render(); return true; }
  /* 5.13.39 그날만 부위 고르기 */
  if(d.onceOpen){ const ov = $s.db.settings?.schedule?.rot?.days?.[d.onceOpen] || ''; $s.onceDate = d.onceOpen; $s.onceParts = String(ov).startsWith('x:') ? ov.slice(2).split('·') : []; $f.render(); return true; }
  if(d.oncePart){ const x = d.oncePart, cur = $s.onceParts || []; $s.onceParts = x === '전신' ? (cur.includes('전신') ? [] : ['전신']) : cur.includes(x) ? cur.filter(y => y !== x) : [...cur.filter(y => y !== '전신'), x]; $f.render(); return true; }
  if(d.onceClose !== undefined){ $s.onceDate = ''; $s.onceParts = []; $f.render(); return true; }
  if(d.dshSave){ $s.modal = null; $f.render(); $f.toast('저장했어요.'); return true; }
  if(d.dayplan !== undefined){ $s.onceDate = ''; const [date, v] = d.dayplan.split('|'), cur = $s.db.settings?.schedule?.rot; if(!cur) return true; const t = $f.today(), days = Object.fromEntries(Object.entries(cur.days || {}).filter(([k]) => k >= t && k !== date)); if(v) days[date] = v; $s.db = $f.save(withSched($s.db, {rot: {...cur, days}})); $f.render(); return true; }
  if(d.dayplanMeal){ $s.modal = 'quick-meal'; $s.quickMeal = emptyQuickMeal(d.dayplanMeal, '18:00'); $f.render(); return true; }
  if(d.schedMenu === 'work' || d.workBack !== undefined){ readItems(); $s.rotEdit = null; $s.actEdit = null; $s.modal = 'sched-work'; $f.render(); return true; }
  if(d.workOpen){ if(d.workOpen === 'weight'){ openRot(); return true; } const a = actsOf($s.db).find(x => x.id === d.workOpen); if(!a) return true; $s.actEdit = {...JSON.parse(JSON.stringify(a)), existing: true}; $s.modal = 'sched-act'; $f.render(); return true; }
  if(d.workAdd){ if(d.workAdd === '웨이트'){ openRot(); return true; } const k = d.workAdd; $s.actEdit = {id: sid(), kind: k, title: k === '기타' ? '' : k, mode: 'week', perWeek: k === '유산소' ? 3 : 2, days: [], rest: [], min: k === '유산소' ? 30 : 50, items: []}; $s.modal = 'sched-act'; $f.render(); return true; }
  if($s.modal === 'sched-act' && actClick(d)) return true;
  if(d.schedMenu === 'event'){ const t = $f.today(); $s.schedAdd = {date: $s.selectedDate > t ? $s.selectedDate : t}; $s.modal = 'sched-add'; $f.render(); return true; }
  if($s.modal === 'sched-rot' && rotClick(d)) return true;
  if(d.schedAdd !== undefined){ $s.schedAdd = {date: d.schedAdd || $s.selectedDate}; $s.modal = 'sched-add'; $f.render(); return true; }
  if(d.schedGlp !== undefined){ $s.schedAdd = {date: $f.today(), kind: 'med', title: 'GLP-1 주사', repeat: 'week', color: kindOf('med').color}; $s.modal = 'sched-add'; $f.render(); return true; }
  /* 2026-12-28 주사: '맞았어요' · 고치기 · 맞은 기록 지우기 */
  if(d.shotDone){ const e = schedOf($s.db).events.find(x => x.id === d.shotDone); if(!e) return true; const before = shotsOf($s.db), now = new Date(), at = d.shotDate === $f.today() ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : e.time || '12:00';
    setShots(withShot(before, {date: d.shotDate, at, ev: e.id, title: e.title, dose: e.dose || null})); $f.toastUndo(`${shotName(e)} 맞은 걸로 적었어요 ✓`, () => setShots(before)); return true; }
  if(d.shotMore){ const e = schedOf($s.db).events.find(x => x.id === d.shotMore), x = shotsOf($s.db).find(o => o.ev === d.shotMore && o.date === d.shotDate); if(!e){ const before = shotsOf($s.db); setShots(before.filter(o => o !== x)); $f.toastUndo('맞은 기록을 지웠어요.', () => setShots(before)); return true; } $s.schedAdd = {...e, ...(x ? {dose: x.dose ?? ''} : {}), shotDate: d.shotDate}; $s.modal = 'sched-add'; $f.render(); return true; }
  if(d.shotDel !== undefined && $s.schedAdd){ const {id, shotDate} = $s.schedAdd, before = shotsOf($s.db); $s.modal = null; $s.schedAdd = null; setShots(before.filter(o => !(o.ev === id && o.date === shotDate))); $f.toastUndo('맞은 기록을 지웠어요.', () => setShots(before)); return true; }
  if(d.schedEv){ const e = schedOf($s.db).events.find(x => x.id === d.schedEv); if(!e) return true; $s.schedAdd = {...e, ...(e.repeat === 'week' ? {on: hitDay(e, t)} : {})}; $s.modal = 'sched-add'; $f.render(); return true; }
  if(d.schedKind && $s.schedAdd){ const k = kindOf(d.schedKind); $s.schedAdd = {...$s.schedAdd, kind: k.k, color: k.color}; $f.render(); return true; }
  /* 5.18.10 일정 시각: 칩·앞뒤로·직접 입력 */
  if($s.schedAdd && (d.schedTset !== undefined || d.schedTstep || d.schedTedit !== undefined || d.schedTok !== undefined)){
    readForm(); const a = $s.schedAdd;
    if(d.schedTset !== undefined){ a.time = d.schedTset; a.tEdit = false; }
    else if(d.schedTstep) a.time = shiftTime(a.time || '12:00', Number(d.schedTstep));
    else if(d.schedTedit !== undefined) a.tEdit = true;
    else { const h = Number(document.getElementById('tm-h')?.value), m = Number(document.getElementById('tm-m')?.value || 0); if(!(h >= 0 && h <= 23 && m >= 0 && m <= 59 && Number.isInteger(h) && Number.isInteger(m))){ $f.toast('시는 0~23, 분은 0~59로 적어 주세요.'); return true; } a.time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; a.tEdit = false; }
    $f.render(); return true;
  }
  if(d.schedSet && $s.schedAdd){ readForm(); const [k, ...v] = d.schedSet.split(':'), val = v.join(':'); /* 5.13.67 이름을 안 고쳤으면 끼니를 바꿀 때 이름도 따라(점심 약속 → 저녁 약속) */const a = $s.schedAdd; if(k === 'slot' && a.kind === 'meal' && (!a.title || a.title === '식사 약속' || a.title === `${a.slot || '저녁'} 약속`)) a.title = undefined; $s.schedAdd[k] = k === 'alcohol' ? val === 'yes' : k === 'repeat' ? (val === '매주' ? 'week' : 'none') : val; $f.render(); return true; }
  /* 6.15.0 알림 고르기(허용하지 않으면 없음으로) · 다른 날에도 복사 */
  if(d.schedRemind !== undefined && $s.schedAdd){ readForm(); const a = $s.schedAdd, v = d.schedRemind; a.remind = v === '' ? null : Number(v); $f.render();
    if(v !== '') ensurePush({ask: true}).then(h => { if(!h) throw Error('알림을 허용해야 받을 수 있어요. 휴대폰 설정에서 마이로그 알림을 켜 주세요.'); }).catch(e => { if($s.schedAdd === a){ readForm(); a.remind = null; $f.render(); } $f.toast($s.DEMO || /로그인/.test(e?.message || '') ? '로그인하면 알림을 받을 수 있어요.' : e?.message || '알림을 켜지 못했어요.'); }); return true; }
  if(d.schedCopy && $s.schedAdd){ readForm(); const c = $s.schedAdd.copy || []; $s.schedAdd.copy = c.includes(d.schedCopy) ? c.filter(x => x !== d.schedCopy) : [...c, d.schedCopy].sort(); $f.render(); return true; }
  if(d.schedPart && $s.schedAdd){ readForm(); const ps = new Set($s.schedAdd.parts || []); ps.has(d.schedPart) ? ps.delete(d.schedPart) : ps.add(d.schedPart); $s.schedAdd.parts = [...ps]; $f.render(); return true; }
  if(d.schedDay && $s.schedAdd){ readForm(); $s.schedAdd.date = addDays($s.schedAdd.date, Number(d.schedDay)); $f.render(); return true; }
  if((d.schedSkip || d.schedStop) && $s.schedAdd){ const {id} = $s.schedAdd, day = d.schedSkip || d.schedStop, sc = $s.db.settings?.schedule || {}, m = `${Number(day.slice(5, 7))}/${Number(day.slice(8))}`;
    $s.db = $f.save(withSched($s.db, {events: schedOf($s.db).events.flatMap(e => e.id !== id ? [e] : d.schedSkip ? [{...e, skip: [...(e.skip || []), day].slice(-60), updatedAt: new Date().toISOString()}] : day <= e.date ? [] : [{...e, until: addDays(day, -1), updatedAt: new Date().toISOString()}])}));
    $s.modal = null; $s.schedAdd = null; $f.render(); undoSched(d.schedSkip ? `${m} 일정만 뺐어요.` : `${m}부터 반복을 멈췄어요.`, sc); return true; }
  if(d.schedClear){ const k = d.schedClear;
    if(k === 'open'){ $s.schedAdd = null; $s.schedClr = []; $s.modal = 'sched-clear'; $f.render(); return true; }
    const cur = $s.schedClr || []; if(k !== 'go'){ $s.schedClr = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]; $f.render(); return true; }
    if(!cur.length) return true;
    const sc = $s.db.settings?.schedule || {}, next = clearFuture($s.db, $f.today(), cur), gone = kind => { const keep = new Set((next[kind] || []).map(x => x.id)); return ($s.db[kind] || []).filter(x => !keep.has(x.id)); }, meals = gone('meals'), works = gone('workouts');
    $s.db = $f.save(next); $s.modal = null; $s.schedClr = null; $f.render();
    $f.toastUndo('앞으로 일정을 비웠어요.', () => { $s.db = $f.save(withSched({...$s.db, meals: [...($s.db.meals || []), ...meals], workouts: [...($s.db.workouts || []), ...works], settings: {...$s.db.settings, schedule: {}}}, sc)); $f.render(); }); return true; }
  if(d.schedDel){ const before = schedOf($s.db).events; $s.db = $f.save(withSched($s.db, {events: before.filter(e => e.id !== d.schedDel)})); $s.modal = null; $s.schedAdd = null; $f.render(); $f.toastUndo('일정을 지웠어요.', () => { $s.db = $f.save(withSched($s.db, {events: before})); $f.render(); }); return true; }
  if(d.schedWeek !== undefined){ const wp = schedOf($s.db).weekPlan; $s.schedWeek = Object.keys(wp).length ? JSON.parse(JSON.stringify(wp)) : suggestWeekPlan($s.db, $f.today()); $s.modal = 'sched-week'; $f.render(); return true; }
  if(d.weekPart && $s.schedWeek){ const [wd, part] = d.weekPart.split(':'), p = $s.schedWeek[wd] || {parts: []}, ps = new Set(p.rest ? [] : p.parts || []); ps.has(part) ? ps.delete(part) : ps.add(part); $s.schedWeek[wd] = ps.size ? {parts: [...ps], title: [...ps].join('·')} : {}; $f.render(); return true; }
  if(d.weekRest && $s.schedWeek){ const wd = d.weekRest; $s.schedWeek[wd] = $s.schedWeek[wd]?.rest ? {} : {rest: true, title: '휴식'}; $f.render(); return true; }
  if(d.weekClear !== undefined && $s.schedWeek){ $s.schedWeek = {}; $f.render(); return true; }
  if(d.weekSave !== undefined && $s.schedWeek){ const wp = {}; for(const [k, v] of Object.entries($s.schedWeek)) if(v && (v.rest || (v.parts || []).length)) wp[k] = {...v, title: weekTitle(v)}; $s.db = $f.save(withSched($s.db, {weekPlan: wp})); $s.modal = null; $s.schedWeek = null; $f.render(); $f.toast('요일별 운동 계획을 저장했어요.'); return true; }
  return false;
}
export function schedChange(t){ if(t?.dataset?.schedCopyday === undefined || !$s.schedAdd) return false; if(t.value){ readForm(); $s.schedAdd.copy = [...new Set([...($s.schedAdd.copy || []), t.value])].sort(); $f.render(); } return true; }
export function schedSubmit(form){
  if(form.id !== 'sched-form') return false;
  readForm(); const st = $s.schedAdd || {};
  const list = schedOf($s.db).events, ev = cleanEvent({...st, date: form.querySelector('[name="date"]')?.value || st.date, kind: st.kind}), said = ev.dose || null;
  /* 예전에 맞은 날(그 뒤로 또 맞음)을 고친 것이면 지금 일정의 용량은 그대로 */if(st.shotDate && shotsOf($s.db).some(x => x.ev === ev.id && x.date > st.shotDate)){ const now = list.find(e => e.id === ev.id)?.dose; if(now) ev.dose = now; else delete ev.dose; }
  const more = ev.repeat === 'week' ? [] : copyDays({...st, date: ev.date}).map(date => cleanEvent({...ev, id: undefined, date}));
  $s.db = $f.save(withSched($s.db, {events: [...(list.some(e => e.id === ev.id) ? list.map(e => e.id === ev.id ? ev : e) : [...list, ev]), ...more]}));
  /* 맞은 날 줄에서 고쳤으면 그날 기록의 용량·이름도 같이 */if(st.shotDate) $s.db = $f.save(withSched($s.db, {shots: shotsOf($s.db).map(x => x.ev === ev.id && x.date === st.shotDate ? {...x, title: ev.title, dose: said} : x)}));
  $s.modal = null; $s.schedAdd = null; $s.selectedDate = st.shotDate || ev.date; $f.render(); $f.toast(`${ev.title} 일정을 ${more.length ? `${more.length + 1}일에 넣었어요` : st.id ? '고쳤어요' : '넣었어요'}.`);
  return true;
}
