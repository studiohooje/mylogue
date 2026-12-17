// 5.21.0 대표님: '먹었어요'를 예정 시각과 많이 다르게 눌렀으면 "언제 드셨어요?"로 실제 먹은 시각을 고른다.
// 예정 ±30분 안이거나 예정보다 일찍 누르면 묻지 않고 지금 시각. 늦게(30분 넘게) 누르거나 지난 날이면 창을 띄운다.
// 고른 시각은 기록 시각(loggedAt)이 되어 단식 계산에도 그대로 쓰인다. 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {planAltTime} from './plan-alts.js';

const p2 = n => String(n).padStart(2, '0');
export const nowHM = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const mins = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
const hmOf = n => `${p2(Math.floor(n / 60))}:${p2(n % 60)}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const say = hm => { const h = Math.floor(mins(hm) / 60), m = hm.slice(3); return `${h < 6 ? '새벽' : h < 12 ? '오전' : h < 14 ? '낮' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'} ${h < 6 ? h : h % 12 || 12}:${m}`; };

// 묻지 않을 때 쓸 시각('' = 예정 시각 그대로). now는 시험용
export function eatDecide(date, planned, today, now = nowHM()){
 if(!planned || date > today) return {ask: false, at: ''};
 if(date < today) return {ask: true};
 const d = mins(now) - mins(planned);
 return d <= 30 ? {ask: false, at: now} : {ask: true};
}
// 시각 후보: 예정 ±2시간(정시 단위, 지금보다 늦은 시각은 뺌)
export function eatChoices(planned, isToday, now = nowHM()){
 const base = mins(planned);
 return [-120, -60, 0, 60, 120].map(o => base + o).filter(n => n >= 0 && n < 1440 && (!isToday || n <= mins(now))).map(hmOf);
}
const groupOf = (db, ref) => { const key = ref.slice(5); return (db.meals || []).filter(m => m.planned && (m.mealGroupId ? m.mealGroupId === key : (m.id === key || (`legacy:${m.slot}` === key && m.date === $s.selectedDate)))); };
export function eatAutoAt(db, ref, today){ const ms = groupOf(db, ref); return ms.length ? eatDecide(ms[0].date, planAltTime(ms[0]), today).at || '' : ''; }
export function eatWhenAsk(db, ref, today){
 const ms = groupOf(db, ref); if(!ms.length) return false;
 const planned = planAltTime(ms[0]); if(!eatDecide(ms[0].date, planned, today).ask) return false;
 openEat({what: 'meal', ref, date: ms[0].date, planned, label: `${ms[0].slot || '식사'}${ms.length ? `(${ms.map(m => m.name).filter(Boolean).slice(0, 2).join(' · ')})` : ''}`});
 return true;
}
export function openEat(x){ $s.xs = {kind: 'eatwhen', ...x}; $s.inputOpen = false; $s.modal = 'xs'; $f.render(); }

export function eatSheetHTML(x, today){
 const isToday = x.date === today, now = nowHM(), ch = eatChoices(x.planned, isToday, now);
 return `<div class="xs-body eat-when"><p class="hint">${esc(x.planned)}에 ${x.what === 'supp' ? '먹으려던' : '먹으려고 적어 둔'} ${x.what === 'supp' ? '영양제' : '식사'}예요.${isToday ? ` 지금은 ${say(now)}이에요.` : ''}</p>
<div class="ew-big"><button type="button" class="pri" data-xs-eat="${x.planned}">예정대로 ${say(x.planned)}<small>먹을 때 못 눌렀어요</small></button>${isToday ? `<button type="button" data-xs-eat="${now}">방금 ${say(now)}<small>지금 먹었어요</small></button>` : ''}</div>
${ch.length > 1 ? `<h4>조금 다르게 먹었으면</h4><div class="ew-chips">${ch.map(t => `<button type="button" class="${t === x.planned ? 'on' : ''}" data-xs-eat="${t}">${t}</button>`).join('')}</div>` : ''}
<h4>다른 시각</h4><div class="ew-other"><input type="time" id="xs-eat-time" class="xs-input" data-no-when value="${x.planned}"${isToday ? ` max="${now}"` : ''}><button type="button" class="button secondary" data-xs-eat-custom>이 시각으로</button></div></div>`;
}
export const eatTitle = x => `${x.label || '식사'} 언제 드셨어요?`;
