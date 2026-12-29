// 6.15.0 기록 찾기: 음식·운동·일정·메모를 낱말로. 누르면 그날로 간다. 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {actualDB} from './domain.js';
import {mealLabel} from './meal-rank.js';
import {schedOf, kindOf} from './schedule-plan.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = v => String(v ?? '').replace(/\s+/g, '').toLowerCase();
const KINDS = [['', '전체'], ['meal', '식사'], ['work', '운동'], ['sched', '일정·메모']], SHOW = 30;

export function findRecords(db, q){
  const k = norm(q), has = v => norm(v).includes(k), out = {meal: [], work: [], sched: []};
  if(!k) return out;
  const A = actualDB(db), g = new Map();
  for(const m of A.meals || []){ const id = `${m.date}|${m.mealGroupId || m.slot}`; g.set(id, [...(g.get(id) || []), m]); }
  for(const ms of g.values()){ if(!ms.some(m => has(m.name) || has(m.note))) continue;
    const names = [...ms].sort((a, b) => has(b.name) - has(a.name)).map(m => m.name), kcal = ms.reduce((a, m) => a + (Number(m.calories) || 0), 0);
    out.meal.push({date: ms[0].date, title: names.join(' · '), sub: ms[0].loggedAt ? mealLabel(ms[0].loggedAt) : '', val: kcal ? `${Math.round(kcal).toLocaleString('ko-KR')}kcal` : ''}); }
  for(const w of A.workouts || []){ if(w.rest && !has(w.note)) continue;
    const ex = (w.exercises || []).filter(e => has(e.name) || has(e.note) || (e.sets || []).some(s => has(s.note)));
    if(!ex.length && !has(w.title) && !has(w.gymName) && !has(w.note)) continue;
    const memo = ex.flatMap(e => (e.sets || []).map(s => s.note)).find(n => n && has(n)) || (has(w.note) ? w.note : ''), top = ex[0]?.sets?.reduce((a, s) => (Number(s.weight) || 0) > (Number(a?.weight) || 0) ? s : a, null);
    out.work.push({date: w.date, title: ex.map(e => e.name).join(' · ') || w.title || '운동', sub: memo || [w.title, w.gymName].filter(Boolean).join(' · '), val: ex.length === 1 && top ? `${top.weight}${top.unit === 'level' ? '단계' : top.unit || 'kg'}` : ''}); }
  for(const e of schedOf(db).events) if(has(e.title) || has(e.note)) out.sched.push({date: e.date, title: e.title || kindOf(e.kind).name, sub: [e.note, e.repeat === 'week' ? '매주' : ''].filter(Boolean).join(' · '), val: e.time || ''});
  for(const b of A.body || []) if(has(b.note)) out.sched.push({date: b.date, title: b.note, sub: '체중 메모', val: b.weight ? `${b.weight}kg` : ''});
  for(const x of Object.values(out)) x.sort((a, b) => b.date.localeCompare(a.date));
  return out;
}
const md = d => `${d.slice(0, 4) === $f.today().slice(0, 4) ? '' : `${d.slice(2, 4)}/`}${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
export function findListHTML(st){
  if(!norm(st.q)) return '';
  const r = findRecords($s.db, st.q), secs = KINDS.slice(1).filter(([k]) => (!st.kind || st.kind === k) && r[k].length);
  return secs.map(([k, t]) => { const n = st.more === k ? 500 : SHOW; return `<div class="rf-h"><b>${t}</b><small>${r[k].length}번</small></div>${r[k].slice(0, n).map(x => `<button type="button" class="rf-row" data-rf-go="${k}|${esc(x.date)}"><small>${md(x.date)}</small><span><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span><em>${esc(x.val)}</em></button>`).join('')}${r[k].length > n ? `<button type="button" class="text-button rf-more" data-rf-more="${k}">더 보기</button>` : ''}`; }).join('') || '<p class="hint">찾는 기록이 없어요.</p>';
}
export const findHTML = (st = {}) => `<div class="rf"><input type="search" id="rf-q" class="xs-input" autocomplete="off" placeholder="음식 · 운동 · 일정 · 메모" aria-label="기록 찾기" value="${esc(st.q || '')}"><div class="ad-chips">${KINDS.map(([k, t]) => `<button type="button" class="${(st.kind || '') === k ? 'on' : ''}" aria-pressed="${(st.kind || '') === k}" data-rf-kind="${k}">${t}</button>`).join('')}</div><div id="rf-list">${findListHTML(st)}</div></div>`;
export function findClick(t){
  const d = t.dataset || {}, st = $s.rf ||= {};
  if(d.rfOpen !== undefined){ $s.rf = {}; $s.modal = 'rec-find'; $f.render(); document.getElementById('rf-q')?.focus(); return true; }
  if(d.rfKind !== undefined){ st.kind = d.rfKind; $f.render(); return true; }
  if(d.rfMore){ st.more = d.rfMore; $f.render(); return true; }
  if(d.rfGo){ const [k, date] = d.rfGo.split('|'); $s.modal = null; $s.selectedDate = date; $s.schedWk = ''; $s.page = k === 'meal' ? 'food' : k === 'work' ? 'workout' : 'calendar'; $f.render(); globalThis.scrollTo?.(0, 0); return true; }
  return false;
}
export function findInput(t){ if(t?.id !== 'rf-q') return false; const st = $s.rf ||= {}; st.q = t.value; st.more = ''; const l = document.getElementById('rf-list'); if(l) l.innerHTML = findListHTML(st); return true; }
