// 6.15.0 한 주 식단: 월~일 × 아침·점심·저녁. 끼니를 눌러 들고 빈칸에 놓고, '이 주에 넣기'로 한꺼번에 예정으로. app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {addDays, eventsOn} from './schedule-plan.js';
import {mealLabel} from './meal-rank.js';
import {emptyQuickMeal, mealToRow, quickMealRecords} from './quick-entry.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const SLOTS = [['아침', '08:00'], ['점심', '12:00'], ['저녁', '18:30']];
const slotOf = m => ({'아점': '아침', '간식': '점심', '야식': '저녁'}[m.loggedAt ? mealLabel(m.loggedAt) : m.slot] || (m.loggedAt ? mealLabel(m.loggedAt) : m.slot));
const mondayOf = d => addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));

// 그 주의 칸: {'날짜|끼니': 음식 기록[]}
export function weekCells(db, start){
  const end = addDays(start, 6), out = {};
  for(const m of db.meals || []) if(m.date >= start && m.date <= end){ const k = `${m.date}|${slotOf(m)}`; (out[k] ||= []).push(m); }
  return out;
}
export function lastWeekDraft(db, start, today){
  const cur = weekCells(db, start), prev = weekCells(db, addDays(start, -7)), out = {};
  for(const [k, ms] of Object.entries(prev)){ const [d, s] = k.split('|'), day = addDays(d, 7), to = `${day}|${s}`; if(day >= today && !cur[to]) out[to] = ms; }
  return out;
}
export const draftMeals = draft => Object.entries(draft).flatMap(([k, ms]) => { const [date, s] = k.split('|'); return quickMealRecords({rows: ms.map(mealToRow), date, time: SLOTS.find(x => x[0] === s)?.[1] || '12:00', slot: '식사', joinPlanned: true}); });

export function weekMealsHTML(st){
  const today = $f.today(), cells = weekCells($s.db, st.start), dn = Object.keys(st.draft).length, md = d => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`, end = addDays(st.start, 6);
  const names = ms => { const n = [...new Set(ms.map(m => m.name))]; return `${esc(n[0])}${n.length > 1 ? `<small>외 ${n.length - 1}</small>` : ''}`; };
  const cell = (d, s) => { const k = `${d}|${s}`, ms = cells[k], dr = st.draft[k], ev = eventsOn($s.db, d).find(e => e.kind === 'meal' && (e.slot || '저녁') === s);
    if(ms) return `<button type="button" class="wm-c${st.sel === k ? ' sel' : ''}" data-wm-pick="${k}" aria-pressed="${st.sel === k}">${names(ms)}</button>`;
    if(dr) return `<button type="button" class="wm-c draft" data-wm-un="${k}" aria-label="${s} 빼기">${names(dr)}</button>`;
    if(ev) return `<button type="button" class="wm-c ev" data-sched-ev="${esc(ev.id)}">${esc(ev.title)}</button>`;
    return d < today ? '<span class="wm-c no">–</span>' : `<button type="button" class="wm-c add" data-wm-add="${k}" aria-label="${md(d)} ${s} 넣기">+</button>`; };
  const last = !dn && Object.keys(lastWeekDraft($s.db, st.start, today)).length;
  return `<div class="wm"><div class="ad-db"><button type="button" data-wm-wk="-7" aria-label="이전 주">‹</button><span>${md(st.start)} ~ ${st.start.slice(5, 7) === end.slice(5, 7) ? `${Number(end.slice(8))}일` : md(end)}</span><button type="button" data-wm-wk="7" aria-label="다음 주">›</button></div>
 <div class="wm-g"><span></span>${SLOTS.map(([s]) => `<span>${s}</span>`).join('')}${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(st.start, i); return `<span class="${d === today ? 't' : ''}">${'월화수목금토일'[i]}<small>${Number(d.slice(8))}</small></span>${SLOTS.map(([s]) => cell(d, s)).join('')}`; }).join('')}</div>
 ${st.sel ? '<p class="hint">같은 식단을 넣을 빈칸을 누르세요.</p>' : ''}${dn ? `<button type="button" class="button" data-wm-save>${dn}끼 이 주에 넣기</button>` : last ? '<button type="button" class="text-button wm-last" data-wm-last>지난주 그대로 가져오기</button>' : ''}</div>`;
}
export function weekMealsClick(t){
  const d = t.dataset || {};
  if(d.schedMenu === 'meal'){ $s.wm = {start: mondayOf(addDays($f.today(), 1)), draft: {}, sel: ''}; $s.modal = 'week-meals'; $f.render(); return true; }
  const st = $s.wm; if(!st || $s.modal !== 'week-meals') return false;
  if(d.wmWk){ st.start = addDays(st.start, Number(d.wmWk)); $f.render(); return true; }
  if(d.wmPick){ st.sel = st.sel === d.wmPick ? '' : d.wmPick; st.held = st.sel ? weekCells($s.db, st.start)[st.sel] : null; $f.render(); return true; }
  if(d.wmUn){ delete st.draft[d.wmUn]; $f.render(); return true; }
  if(d.wmLast !== undefined){ st.draft = lastWeekDraft($s.db, st.start, $f.today()); $f.render(); return true; }
  if(d.wmAdd){ const [date, s] = d.wmAdd.split('|'); if(st.held){ st.draft[d.wmAdd] = st.held; $f.render(); return true; }
    $s.quickMeal = {...emptyQuickMeal(date, '12:00'), time: SLOTS.find(x => x[0] === s)[1], backWeek: true}; $s.modal = 'quick-meal'; $f.render(); return true; }
  if(d.wmSave !== undefined){ const rows = draftMeals(st.draft), ids = new Set(rows.map(m => m.id)), n = Object.keys(st.draft).length; $s.db = $f.save({...$s.db, meals: [...($s.db.meals || []), ...rows]}); Object.assign(st, {draft: {}, sel: '', held: null}); $f.render(); $f.toastUndo(`${n}끼를 예정으로 넣었어요.`, () => { $s.db = $f.save({...$s.db, meals: $s.db.meals.filter(m => !ids.has(m.id))}); $f.render(); }); return true; }
  return false;
}
