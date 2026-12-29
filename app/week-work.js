// 6.16.0 한 주 운동: 월~일에 할 운동을 한 화면에서. '일정에 넣기'를 누르면 그날 일정(운동 계획)과 종목이 함께 들어가 달력·홈·운동 시작에 그대로 나온다. app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {addDays, cleanEvent, dayItemsOf, planFor, schedOf, withSched} from './schedule-plan.js';
import {PARTS} from './workout-rotation.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const mondayOf = d => addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const realOn = (db, d) => (db.workouts || []).filter(w => w.date === d && !w.planned && w.status !== 'planned' && !w.rest);
const cleanTitle = t => String(t || '').replace(/웨이트\(([^)]*)\)/g, (_, x) => x.replace(/ /g, '·')).trim() || '운동';

// 한 운동을 계획 모양으로: {title, parts, groups}. 슈퍼세트로 묶은 종목은 한 묶음
export function planOf(ws){
  const groups = [], at = new Map();
  for(const [i, w] of ws.entries()) for(const e of w.exercises || []){ if(!e.name || groups.flat().includes(e.name)) continue;
    const k = e.supersetGroup ? `${i}|${e.supersetGroup}` : ''; if(k && at.has(k) && at.get(k).length < 4) at.get(k).push(e.name); else { const g = [e.name]; groups.push(g); if(k) at.set(k, g); } }
  const title = [...new Set(ws.map(w => cleanTitle(w.title)))].join(' · ').slice(0, 40);
  return {title, parts: PARTS.filter(p => title.includes(p)), groups: groups.slice(0, 20)};
}
// 최근 4주에 한 서로 다른 운동(이름 기준, 최근 것부터 6개)
export function recentPlans(db, today){
  const out = new Map();
  for(const w of [...(db.workouts || [])].filter(w => !w.planned && !w.rest && w.date <= today && w.date >= addDays(today, -28)).sort((a, b) => b.date.localeCompare(a.date))){ const p = planOf([w]); if(!out.has(p.title)) out.set(p.title, p); }
  return [...out.values()].slice(0, 6);
}
const ownOn = (db, d) => !!dayItemsOf(db, d) || schedOf(db).events.some(e => e.kind === 'workout' && e.date === d && e.repeat !== 'week') || (db.workouts || []).some(w => w.date === d && (w.planned || w.status === 'planned'));
// 지난주에 한 운동을 이번 주 같은 요일로. 이미 했거나 직접 잡아 둔 날은 건드리지 않는다
export function lastWeekPlans(db, start, today){
  const out = {};
  for(let i = 0; i < 7; i++){ const d = addDays(start, i), ws = realOn(db, addDays(d, -7)); if(d >= today && ws.length && !realOn(db, d).length && !ownOn(db, d)) out[d] = planOf(ws); }
  return out;
}
// 저장: 그날 잡아 둔 하루짜리 운동 일정이 있으면 이름·부위만 바꾸고(시각·알림·메모·둘째 일정은 그대로), 없으면 새로. 종목은 '운동 미리 등록'에. 매주 반복 일정은 그대로 둔다
export function savePlans(db, draft){
  const days = Object.keys(draft), sc = db.settings?.schedule || {}, items = {...(sc.dayItems || {})};
  let events = schedOf(db).events;
  const mine = d => e => e.kind === 'workout' && e.repeat !== 'week' && e.date === d;
  for(const d of days){ const p = draft[d], old = events.find(mine(d)); delete items[d]; if(!p){ events = events.filter(e => !mine(d)(e)); continue; }
    const ev = cleanEvent({...(old || {kind: 'workout', date: d}), title: p.title, parts: p.parts}); events = old ? events.map(e => e === old ? ev : e) : [...events, ev]; if(p.groups.length) items[d] = p.groups; }
  return withSched(db, {events, dayItems: items});
}

// 되돌리기: 바꾼 날만 예전대로(그 사이 다른 날에 넣은 일정은 건드리지 않는다)
export function undoPlans(db, before, days){
  const out = e => !(e.kind === 'workout' && e.repeat !== 'week' && days.includes(e.date)), items = {...(db.settings?.schedule?.dayItems || {})};
  for(const d of days){ delete items[d]; if(before.dayItems?.[d]) items[d] = before.dayItems[d]; }
  return withSched(db, {events: [...schedOf(db).events.filter(out), ...(before.events || []).filter(e => !out(e))], dayItems: items});
}

export function weekWorkHTML(st){
  const db = $s.db, today = $f.today(), n = Object.keys(st.draft).length, md = d => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`, end = addDays(st.start, 6);
  const txt = (t, k) => `<b>${esc(t)}</b>${k ? `<small>${k}종목</small>` : ''}`, cnt = g => (g || []).flat().length;
  const cell = d => { const real = [...realOn(db, d), ...(db.workouts || []).filter(w => w.date === d && w.date >= today && (w.planned || w.status === 'planned'))], dr = st.draft[d], on = st.open === d;
    if(real.length){ const p = planOf(real); return `<span class="wm-c ww-c">${txt(p.title, cnt(p.groups))}</span>`; }
    if(d < today) return '<span class="wm-c ww-c no">–</span>';
    if(dr) return `<button type="button" class="wm-c ww-c draft" data-ww-un="${d}" aria-label="${md(d)} ${esc(dr.title)} 빼기">${txt(dr.title, cnt(dr.groups))}</button>`;
    const p = planFor(db, d); // null로 비운 날은 아직 저장 전이라 표시만 지움
    return p && !p.rest && dr === undefined ? `<button type="button" class="wm-c ww-c ev${on ? ' sel' : ''}" data-ww-open="${d}" aria-expanded="${on}">${txt(p.title, p.items?.length || 0)}</button>`
      : `<button type="button" class="wm-c ww-c add${on ? ' sel' : ''}" data-ww-open="${d}" aria-expanded="${on}" aria-label="${md(d)} 운동 넣기">${p?.rest ? '<small>휴식</small>' : ''}+</button>`; };
  const pick = d => `<div class="ww-pick"><div class="ad-chips">${recentPlans(db, today).map((p, i) => `<button type="button" data-ww-put="${i}">${esc(p.title)}</button>`).join('')}<button type="button" data-day-items="${d}">종목 고르기</button>${ownOn(db, d) ? `<button type="button" data-ww-clear="${d}">비우기</button>` : ''}</div></div>`;
  const last = !n && Object.keys(lastWeekPlans(db, st.start, today)).length;
  return `<div class="wm"><div class="ad-db"><button type="button" data-ww-wk="-7" aria-label="이전 주">‹</button><span>${md(st.start)} ~ ${st.start.slice(5, 7) === end.slice(5, 7) ? `${Number(end.slice(8))}일` : md(end)}</span><button type="button" data-ww-wk="7" aria-label="다음 주">›</button></div>
 <div class="wm-g ww-g">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(st.start, i); return `<span class="${d === today ? 't' : ''}">${'월화수목금토일'[i]}<small>${Number(d.slice(8))}</small></span>${cell(d)}${st.open === d ? pick(d) : ''}`; }).join('')}</div>
 ${n ? `<button type="button" class="button" data-ww-save>${n}일 일정에 넣기</button>` : last ? '<button type="button" class="text-button wm-last" data-ww-last>지난주 그대로 가져오기</button>' : ''}</div>`;
}
export function weekWorkClick(t){
  const d = t.dataset || {}, today = $f.today();
  if(d.wwStart !== undefined){ $s.ww = {start: mondayOf(addDays(today, 1)), draft: {}, open: ''}; $s.modal = 'week-work'; $f.render(); return true; }
  const st = $s.ww; if(!st || $s.modal !== 'week-work') return false;
  if(d.wwWk) Object.assign(st, {start: addDays(st.start, Number(d.wwWk)), open: ''});
  else if(d.wwOpen) st.open = st.open === d.wwOpen ? '' : d.wwOpen;
  else if(d.wwPut){ const p = recentPlans($s.db, today)[Number(d.wwPut)]; if(p && st.open) st.draft[st.open] = p; st.open = ''; }
  else if(d.wwUn) delete st.draft[d.wwUn];
  else if(d.wwLast !== undefined) st.draft = lastWeekPlans($s.db, st.start, today);
  else if(d.wwSave !== undefined || d.wwClear){ const before = $s.db.settings?.schedule || {}, n = Object.keys(st.draft).length, set = d.wwClear ? {[d.wwClear]: null} : st.draft, days = Object.keys(set);
    $s.db = $f.save(savePlans($s.db, set)); Object.assign(st, d.wwClear ? {open: ''} : {draft: {}, open: ''}); $f.render();
    $f.toastUndo(d.wwClear ? '그날 운동을 비웠어요.' : `${n}일을 일정에 넣었어요.`, () => { $s.db = $f.save(undoPlans($s.db, before, days)); $f.render(); }); return true; }
  else return false;
  $f.render(); return true;
}
