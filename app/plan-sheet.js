// 2026-11-29 대표님(목업 확정): '운동 미리 입력' 창 — 짜는 방식·분할·순서(차례마다 부위·종목)·요일·휴식·같은 날 얹기.
// 상태 st = 편집 중인 rot 복사본 + {open: 펼친 차례 id, nextId: 다음 차례 id}. 저장은 schedule-actions에서.
import {SPLITS, PARTS, slotsOf, slotTitle} from './workout-rotation.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const WD = '일월화수목금토', ORDER = [1, 2, 3, 4, 5, 6, 0];
// 2026-11-29 대표님: 짜는 방식 세 개를 없앰 — 늘 순서대로 돌리고, 요일 칸만 순서→휴식→불가→각 묶음으로 고정
export function dayOptions(st){ return ['', 'rest', 'off', ...st.slots.filter(s => !s.rest).map(s => s.id)]; }
export function dayValue(st, wd){ return (st.off || []).includes(wd) ? 'off' : st.fixed?.[wd] || ''; }
const dayLabel = (st, v) => v === 'off' ? '불가' : v === 'rest' ? '휴식' : v ? slotTitle(st.slots.find(s => s.id === v)) || '—' : '순서';
export function planSheetHTML(st){
  const sp = st.split === 'custom' ? '직접' : SPLITS.find(x => x.k === st.split)?.name || '직접';
  const splitRow = `<div class="pk-row"><span class="pk-l">분할</span><button type="button" class="pk-sel" data-rot-splitopen aria-expanded="${!!st.splitOpen}">${esc(sp)} <i aria-hidden="true">${st.splitOpen ? '▴' : '▾'}</i></button></div>${st.splitOpen ? `<div class="pk-sub"><div class="ps-chips">${SPLITS.map(x => `<button type="button" class="${st.split === x.k ? 'on' : ''}" data-rot-split="${x.k}">${x.name}</button>`).join('')}<button type="button" class="${st.split === 'custom' ? 'on' : ''}" data-rot-dup>지금 순서 한 번 더 붙이기</button></div></div>` : ''}`;
  const chips = st.slots.map((s, i) => `<button type="button" class="pk-p${s.rest ? ' r' : ''}${st.nextId === s.id ? ' nx' : ''}${st.open === s.id ? ' on' : ''}" data-rot-open="${s.id}" aria-expanded="${st.open === s.id}"><b>${i + 1}</b>${esc(slotTitle(s) || '부위 고르기')}${(s.items || []).length ? `<small>${s.items.length}종목</small>` : ''}</button>`).join('');
  const os = st.slots.find(s => s.id === st.open), oi = st.slots.indexOf(os);
  const ed = os ? `<div class="pk-sub ps-ed"><div class="ps-chips">${PARTS.map(p => `<button type="button" class="${!os.rest && (os.parts || []).includes(p) ? 'on' : ''}" data-rot-part="${os.id}:${p}">${p}</button>`).join('')}<button type="button" class="r${os.rest ? ' on' : ''}" data-rot-rest="${os.id}">휴식</button></div>
      ${os.rest ? '' : `<label class="ps-items"><span>종목 (선택)</span><input data-rot-items="${os.id}" value="${esc((os.items || []).join(', '))}" placeholder="예: 벤치프레스, 펙덱 플라이" autocomplete="off"></label>`}
      <div class="ps-ed-a"><button type="button" data-rot-mv="${os.id}:-1" ${oi ? '' : 'disabled'} aria-label="앞으로">←</button><button type="button" data-rot-mv="${os.id}:1" ${oi < st.slots.length - 1 ? '' : 'disabled'} aria-label="뒤로">→</button><button type="button" class="${st.nextId === os.id ? 'on' : ''}" data-rot-next="${os.id}">${st.nextId === os.id ? '✓ 다음 차례' : '다음 차례로'}</button><button type="button" class="del" data-rot-del="${os.id}" ${st.slots.length > 1 ? '' : 'disabled'}>지우기</button></div></div>` : '';
  const days = ORDER.map(wd => { const v = dayValue(st, wd); return `<button type="button" class="pk-d${v === 'off' ? ' x' : v === 'rest' ? ' r' : v ? ' f' : ''}" data-rot-day="${wd}"><b>${WD[wd]}</b>${esc(dayLabel(st, v))}</button>`; }).join('');
  const addons = (st.addons || []).map(a => `<div class="ps-ad"><span class="tg">${esc(a.title || '유산소')}</span><span class="ps-step"><button type="button" data-rot-adn="${a.id}:-1" aria-label="줄이기">−</button><b>주 ${a.perWeek}회</b><button type="button" data-rot-adn="${a.id}:1" aria-label="늘리기">+</button></span><span class="ps-step"><button type="button" data-rot-adm="${a.id}:-10" aria-label="줄이기">−</button><b>${a.min}분</b><button type="button" data-rot-adm="${a.id}:10" aria-label="늘리기">+</button></span><button type="button" class="x" data-rot-addel="${a.id}" aria-label="빼기">✕</button></div>`).join('');
  return `<div class="ps pk">
  ${splitRow}
  <div class="pk-row top"><span class="pk-l">순서</span><div class="pk-q">${chips}<button type="button" class="pk-p add" data-rot-add aria-label="차례 더하기">+</button></div></div>${ed}
  <div class="pk-row top"><span class="pk-l">요일</span><div class="pk-wk">${days}</div></div>
  <div class="pk-row"><span class="pk-l">휴식</span><button type="button" class="pk-t" data-rot-restmust><span>순서의 휴식은 꼭 쉬기</span><span class="ps-sw${st.restMust ? '' : ' off'}" aria-hidden="true"></span></button></div>
  <div class="pk-row"><span class="pk-l"></span><div class="pk-t"><span>운동이 이어지면 쉬기</span><span class="ps-step"><button type="button" data-rot-maxrun="-1" aria-label="줄이기">−</button><b>${st.maxRun ? `${st.maxRun}일` : '안 함'}</b><button type="button" data-rot-maxrun="1" aria-label="늘리기">+</button></span></div></div>
  <div class="pk-row"><span class="pk-l"></span><div class="pk-t"><span>한 주 최대 휴식</span><span class="ps-step"><button type="button" data-rot-maxrest="-1" aria-label="줄이기">−</button><b>${st.maxRest ? `${st.maxRest}일` : '안 함'}</b><button type="button" data-rot-maxrest="1" aria-label="늘리기">+</button></span></div></div>
  <div class="pk-row top"><span class="pk-l">얹기</span><div class="pk-ads">${addons}<button type="button" class="pk-p add" data-rot-adadd aria-label="얹을 운동 더하기">+</button></div></div>
  <button type="button" class="button ps-save" data-rot-save>저장</button>${st.existing ? '<button type="button" class="text-button ps-offbtn" data-rot-off>운동 미리 입력 끄기</button>' : ''}
  </div>`;
}
export const newSlots = slotsOf;
