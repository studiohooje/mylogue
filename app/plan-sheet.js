// 2026-11-29 대표님(목업 확정): '운동 미리 입력' 창 — 짜는 방식·분할·순서(차례마다 부위·종목)·요일·휴식·같은 날 얹기.
// 상태 st = 편집 중인 rot 복사본 + {open: 펼친 차례 id, nextId: 다음 차례 id}. 저장은 schedule-actions에서.
import {SPLITS, PARTS, slotsOf, slotTitle} from './workout-rotation.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const WD = '일월화수목금토', ORDER = [1, 2, 3, 4, 5, 6, 0];
// 요일 칸 값: order는 순서/불가, weekday는 차례·휴식·불가·없음, mix는 순서·차례·휴식·불가
export function dayOptions(st){
  const slots = st.slots.filter(s => !s.rest).map(s => s.id);
  return st.mode === 'order' ? ['', 'rest', 'off'] : st.mode === 'weekday' ? [...slots, 'rest', 'off', ''] : ['', ...slots, 'rest', 'off'];
}
export function dayValue(st, wd){ return (st.off || []).includes(wd) ? 'off' : st.fixed?.[wd] || ''; }
const dayLabel = (st, v) => v === 'off' ? '불가' : v === 'rest' ? '휴식' : v ? slotTitle(st.slots.find(s => s.id === v)) || '—' : st.mode === 'weekday' ? '—' : '순서';
export function planSheetHTML(st){
  const seg = (name, opts, cur) => `<div class="ps-seg" role="group">${opts.map(([k, l]) => `<button type="button" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" data-rot-${name}="${k}">${l}</button>`).join('')}</div>`;
  const slots = st.slots.map((s, i) => {
    const open = st.open === s.id, next = st.nextId === s.id;
    const sub = s.rest ? '' : (s.items || []).length ? `루틴 ${(s.items || []).length}종목` : '부위만';
    const ed = open ? `<div class="ps-ed"><div class="ps-chips">${PARTS.map(p => `<button type="button" class="${!s.rest && (s.parts || []).includes(p) ? 'on' : ''}" data-rot-part="${s.id}:${p}">${p}</button>`).join('')}<button type="button" class="r${s.rest ? ' on' : ''}" data-rot-rest="${s.id}">휴식</button></div>
      ${s.rest ? '' : `<label class="ps-items"><span>종목 (선택)</span><input data-rot-items="${s.id}" value="${esc((s.items || []).join(', '))}" placeholder="예: 벤치프레스, 펙덱 플라이" autocomplete="off"></label>`}
      <div class="ps-ed-a"><button type="button" data-rot-mv="${s.id}:-1" ${i ? '' : 'disabled'} aria-label="위로">↑</button><button type="button" data-rot-mv="${s.id}:1" ${i < st.slots.length - 1 ? '' : 'disabled'} aria-label="아래로">↓</button><button type="button" class="${next ? 'on' : ''}" data-rot-next="${s.id}">${next ? '✓ 다음 차례' : '다음 차례로'}</button><button type="button" class="del" data-rot-del="${s.id}" ${st.slots.length > 1 ? '' : 'disabled'}>지우기</button></div></div>` : '';
    return `<div class="ps-it${open ? ' open' : ''}"><button type="button" class="ps-row" data-rot-open="${s.id}" aria-expanded="${open}"><span class="n">${i + 1}</span><span class="p">${s.rest ? '<i class="r">휴식</i>' : (s.parts || []).map(p => `<i>${esc(p)}</i>`).join('')}${next ? '<em>다음</em>' : ''}</span><span class="rt">${sub}</span><span class="h" aria-hidden="true">${open ? '⌃' : '⌄'}</span></button>${ed}</div>`;
  }).join('');
  const days = ORDER.map(wd => { const v = dayValue(st, wd); return `<button type="button" class="${v === 'off' ? 'x' : v && v !== '' ? 'f' : ''}" data-rot-day="${wd}"><b>${WD[wd]}</b>${esc(dayLabel(st, v))}</button>`; }).join('');
  const addons = (st.addons || []).map(a => `<div class="ps-ad"><span class="tg">${esc(a.title || '유산소')}</span><span class="ps-step"><button type="button" data-rot-adn="${a.id}:-1" aria-label="줄이기">−</button><b>주 ${a.perWeek}회</b><button type="button" data-rot-adn="${a.id}:1" aria-label="늘리기">+</button></span><span class="ps-step"><button type="button" data-rot-adm="${a.id}:-10" aria-label="줄이기">−</button><b>${a.min}분</b><button type="button" data-rot-adm="${a.id}:10" aria-label="늘리기">+</button></span><button type="button" class="x" data-rot-addel="${a.id}" aria-label="빼기">✕</button></div>`).join('');
  return `<div class="ps">
  <div class="ps-card"><b>짜는 방식</b>${seg('mode', [['order', '순서대로'], ['weekday', '요일 고정'], ['mix', '섞기']], st.mode)}</div>
  ${st.mode === 'weekday' ? '' : `<div class="ps-card"><b>분할</b><div class="ps-chips">${SPLITS.map(x => `<button type="button" class="${st.split === x.k ? 'on' : ''}" data-rot-split="${x.k}">${x.name}</button>`).join('')}<button type="button" class="${st.split === 'custom' ? 'on' : ''}" data-rot-split="custom">직접</button></div></div>`}
  <div class="ps-card"><b>${st.mode === 'weekday' ? '묶음' : '순서'}</b><div class="ps-list">${slots}</div><button type="button" class="ps-add" data-rot-add>+ ${st.mode === 'weekday' ? '묶음' : '차례'} 더하기</button></div>
  <div class="ps-card"><b>요일</b><div class="ps-wk">${days}</div></div>
  ${st.mode === 'weekday' ? '' : `<div class="ps-card"><b>휴식</b><button type="button" class="ps-opt" data-rot-restmust><span>순서의 휴식은 꼭 쉬기</span><span class="ps-sw${st.restMust ? '' : ' off'}" aria-hidden="true"></span></button><div class="ps-opt"><span>운동이 이어지면 쉬기</span><span class="ps-step"><button type="button" data-rot-maxrun="-1" aria-label="줄이기">−</button><b>${st.maxRun ? `${st.maxRun}일` : '안 함'}</b><button type="button" data-rot-maxrun="1" aria-label="늘리기">+</button></span></div></div>`}
  <div class="ps-card"><b>같은 날 얹기</b>${addons}<button type="button" class="ps-add" data-rot-adadd>+ 얹을 운동</button></div>
  <button type="button" class="button ps-save" data-rot-save>저장</button>${st.existing ? '<button type="button" class="text-button ps-offbtn" data-rot-off>운동 미리 입력 끄기</button>' : ''}
  </div>`;
}
export const newSlots = slotsOf;
