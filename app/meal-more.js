// 2026-12-21 대표님: 홈 타임라인 식사의 ⋯ → 바로 고치기 창 대신 운동 ⋯과 같은 메뉴(workout-menu.js의 .wmenu 모양).
// 고치기·후보 추가는 원래 단추(data-qm·data-plan-alt-add)로 넘기고, 지우기·보내기는 '식사 고치기' 창을 그린 뒤 그 창의 단추를 누른다(같은 처리·되돌리기).
// 이 파일은 app.js를 import하지 않는다.
import {$s, $f} from './app-state.js';
import {quickMealState} from './quick-edit.js';
import {mealGroups} from './timeline-view.js';
import {qmMateClick} from './mate-meal.js';
import {emptyQuickMeal} from './quick-entry.js';
import {cleanMeal, isFuture, uid} from './domain.js';
import {atOf} from './day-reset.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const nextDay = date => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const groupOf = (db, date, key) => mealGroups((db.meals || []).filter(m => m.date === date)).find(g => g.key === key) || null;
const hasMateRoom = () => ($s.mate?.rooms || []).some(r => r && r.type !== 'coach' && (r.memberIds || []).length > 1);

const timeOf = m => { const t = new Date(m?.loggedAt || ''); return Number.isNaN(t.getTime()) ? '12:00' : `${pad(t.getHours())}:${pad(t.getMinutes())}`; };
// 2026-12-21 대표님: 한 끼의 시간만 고치기(같은 날 안에서, 묶음 전체를 같은 시각으로)
export function retimeMealGroup(db, date, key, time){
 const g = groupOf(db, date, key);
 if(!g) throw Error('식사를 찾지 못했어요.');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) throw Error('시간을 골라 주세요.');
 const at = atOf(date, time).toISOString(), ids = new Set(g.items.map(m => m.id)), now = new Date().toISOString();
 return {...db, meals:db.meals.map(m => ids.has(m.id) ? cleanMeal({...m, loggedAt:at, updatedAt:now}) : m)};
}
// 한 끼를 다른 날 같은 시각으로 복사(새 끼니 묶음). 앞날이면 예정으로.
export function copyMealGroup(db, date, key, toDate){
 const g = groupOf(db, date, key);
 if(!g) throw Error('식사를 찾지 못했어요.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(toDate || '')) throw Error('복사할 날짜를 골라 주세요.');
 if(toDate === date) throw Error('다른 날짜를 골라 주세요.');
 const first = new Date(g.items[0].loggedAt || ''), time = Number.isNaN(first.getTime()) ? '12:00' : `${pad(first.getHours())}:${pad(first.getMinutes())}`;
 const at = atOf(toDate, time), gid = `g-${uid()}`, now = new Date().toISOString();
 const items = g.items.map(({id, createdAt, updatedAt, copyKey, mate, importBatch, ...m}) => cleanMeal({...m, id:uid(), date:toDate, mealGroupId:gid, loggedAt:at.toISOString(), planned:isFuture(at), createdAt:now, updatedAt:now}));
 return {...db, meals:[...db.meals, ...items], dayStates:{...db.dayStates, [toDate]:db.dayStates?.[toDate] === 'complete' ? 'complete' : 'partial'}};
}

// 타임라인 식사 카드의 ⋯ 자리
export function mealMenuHTML(g, date, label){
 const open = $s.mmenu === `${date}|${g.key}`, k = esc(g.key), d = esc(date);
 const btn = `<button type="button" class="tl-more" data-mmenu="${d}|${k}" aria-expanded="${open}" aria-label="${esc(label)} 메뉴">⋯</button>`;
 if(!open) return `<span class="wmenu-wrap">${btn}</span>`;
 const items = $s.mmTime
  ? `<span class="mm-copy"><label for="mm-time">먹은 시간</label><input id="mm-time" type="time" value="${esc(timeOf(g.items[0]))}"><button type="button" class="mm-go" data-mm-time="go">이 시간으로</button></span>`
  : $s.mmCopy
  ? `<span class="mm-copy"><label for="mm-date">복사할 날짜</label><input id="mm-date" type="date" value="${esc(nextDay(date))}"><button type="button" class="mm-go" data-mm-copy="go">이 날로 복사</button></span>`
  : `<button type="button" role="menuitem" data-qm="${k}" data-qm-date="${d}">음식 수정</button>${g.planned ? '' : `<button type="button" role="menuitem" data-milo-fix="${k}" data-qm-date="${d}">마일로 코치가 수정</button>`}<button type="button" role="menuitem" data-mm-time="open">시간 고치기</button><button type="button" role="menuitem" data-mm="add">음식 추가</button><button type="button" role="menuitem" data-mm-copy="open">다른 날로 복사</button>${g.planned ? `<button type="button" role="menuitem" data-plan-alt-add="${k}">예정 식사 후보 추가</button>` : ''}${hasMateRoom() ? '<button type="button" role="menuitem" data-mm="mate">메이트에게 보내기</button>' : '<button type="button" role="menuitem" disabled>메이트에게 보내기<small>메이트 방이 없어요</small></button>'}<button type="button" role="menuitem" class="r" data-mm="delete">이 식사 통째로 지우기</button>`;
 return `<span class="wmenu-wrap">${btn}<span class="wmenu" role="menu">${items}</span></span>`;
}

const close = () => { $s.mmenu = null; $s.mmCopy = false; $s.mmTime = false; };
export function mealMenuClick(t){
 const d = t.dataset || {};
 if(d.mmenu !== undefined){ const same = $s.mmenu === d.mmenu; close(); if(!same) $s.mmenu = d.mmenu; $f.render(); return true; }
 if(!$s.mmenu) return false;
 const [date, key] = $s.mmenu.split('|');
 if(!t.closest?.('.wmenu-wrap')){ close(); return false; }
 if(d.qm !== undefined || d.planAltAdd !== undefined || d.miloFix !== undefined){ close(); return false; } // 원래 처리로
 if(d.mmTime === 'open'){ $s.mmTime = true; $f.render(); document.getElementById('mm-time')?.focus?.(); return true; }
 if(d.mmTime === 'go'){
  const time = document.getElementById('mm-time')?.value || '', before = $s.db;
  $s.db = $f.save(retimeMealGroup($s.db, date, key, time));
  close(); $f.render(); $f.toastUndo(`${time}으로 고쳤어요.`, () => { $s.db = $f.save(before); $f.render(); }); return true;
 }
 if(d.mmCopy === 'open'){ $s.mmCopy = true; $f.render(); document.getElementById('mm-date')?.focus?.(); return true; }
 if(d.mmCopy === 'go'){
  const to = document.getElementById('mm-date')?.value || '';
  $s.db = $f.save(copyMealGroup($s.db, date, key, to)); // 오류는 바깥에서 알림으로
  close(); $f.render(); $f.toast(`${Number(to.slice(5, 7))}월 ${Number(to.slice(8))}일에 복사했어요.`); return true;
 }
 if(!d.mm) return true; // 메뉴 안 빈 곳·안내 줄
 close();
 const st = quickMealState($s.db, date, key);
 if(!st){ $f.render(); $f.toast('식사를 찾지 못했어요.'); return true; }
 if(d.mm === 'add'){ // '식사 고치기 › 음식 추가'와 같은 상태(고친 것이 없으니 저장은 건너뜀)
  const q = emptyQuickMeal(st.date, st.time); q.groupId = String(key).startsWith('legacy:') ? '' : key;
  q.joinPlanned = ($s.db.meals || []).some(m => m.mealGroupId && m.mealGroupId === q.groupId && m.planned); q.slot = st.slot; q.joinLabel = true; q.when = 'fixed';
  $s.selectedDate = st.date; $s.quickMeal = q; $s.modal = 'quick-meal'; $f.render(); return true;
 }
 $s.qmSend = null; $s.qm = st; $s.modal = 'quick-meal-edit';
 $f.render();
 if(d.mm === 'delete') document.getElementById('qm-delete-all')?.click();
 else qmMateClick({closest:() => ({dataset:{qmsend:''}})}); // mate
 return true;
}
