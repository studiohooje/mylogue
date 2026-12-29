// 2026-11-29 대표님(목업 확정): '운동 미리 입력' 창 — 짜는 방식·분할·순서(차례마다 부위·종목)·요일·휴식·같은 날 얹기.
// 상태 st = 편집 중인 rot 복사본 + {open: 펼친 차례 id, nextId: 다음 차례 id}. 저장은 schedule-actions에서.
import {SPLITS, PARTS, slotsOf, slotTitle, rotOf, nextSlot, actsOf, ACT_KINDS} from './workout-rotation.js';
import {PG_ICON} from './page-more.js';
import {EXERCISE_CATALOG, exSearchScore} from './catalog.js';
/* 5.13.34 대표님: 루틴 종목을 쉼표로 적지 않고 찾아서 눌러 담기(담은 것은 눌러서 빼기). 검색어가 없으면 이 차례 부위의 종목을 먼저 */
const PART_OF = x => x.part === '팔' ? '' : x.part;
export function itemPickerHTML(os, st){
  const items = os.items || [], q = String(st.itemQ || '').trim(), have = new Set(items);
  const found = (q ? EXERCISE_CATALOG.map(x => [x, exSearchScore(q, x)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x) : EXERCISE_CATALOG.filter(x => (os.parts || []).includes(PART_OF(x)) && x.kind !== 'cardio')).filter(x => !have.has(x.name)).slice(0, 8);
  return `<div class="ps-items"><span>종목 (선택) · 이 순서로 보여요</span>${items.length ? `<div class="ps-picked">${items.map((n, i) => `<button type="button" data-rot-itemdel="${os.id}:${i}" aria-label="${esc(n)} 빼기">${i + 1}. ${esc(n)} <b aria-hidden="true">×</b></button>`).join('')}</div>` : ''}<input id="rot-itemq" data-rot-itemq="${os.id}" value="${esc(q)}" placeholder="종목·머신 이름으로 찾기" autocomplete="off" aria-label="루틴에 넣을 종목 찾기"><div class="ps-found">${found.map(x => `<button type="button" data-rot-itemadd="${os.id}:${esc(x.name)}">＋ ${esc(x.name)}</button>`).join('') || (q ? '<p class="hint">찾는 종목이 없어요.</p>' : '')}</div></div>`;
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const WD = '일월화수목금토', ORDER = [1, 2, 3, 4, 5, 6, 0];
// 2026-11-29 대표님: 짜는 방식 세 개를 없앰 — 늘 순서대로 돌리고, 요일 칸만 순서→휴식→불가→각 묶음으로 고정
export function dayOptions(st){ return ['', 'rest', 'off', ...st.slots.filter(s => !s.rest).map(s => s.id)]; }
export function dayValue(st, wd){ return (st.off || []).includes(wd) ? 'off' : st.fixed?.[wd] || ''; }
const dayLabel = (st, v) => v === 'off' ? '못 가요' : v === 'rest' ? '휴식' : v ? slotTitle(st.slots.find(s => s.id === v)) || '—' : '차례대로'; // 5.13.44 전수검사(운동 중17): '순서'만으론 뜻을 모름
export function planSheetHTML(st){
  const sp = st.split === 'custom' ? '직접' : SPLITS.find(x => x.k === st.split)?.name || '직접';
  const splitRow = `<div class="pk-row"><span class="pk-l">분할</span><button type="button" class="pk-sel" data-rot-splitopen aria-expanded="${!!st.splitOpen}">${esc(sp)} <i aria-hidden="true">${st.splitOpen ? '▴' : '▾'}</i></button></div>${st.splitOpen ? `<div class="pk-sub"><div class="ps-chips">${SPLITS.map(x => `<button type="button" class="${st.split === x.k ? 'on' : ''}" data-rot-split="${x.k}">${x.name}</button>`).join('')}<button type="button" class="${st.split === 'custom' ? 'on' : ''}" data-rot-dup>지금 순서 한 번 더 붙이기</button></div></div>` : ''}`;
  const chips = st.slots.map((s, i) => `<button type="button" class="pk-p${s.rest ? ' r' : ''}${st.nextId === s.id ? ' nx' : ''}${st.open === s.id ? ' on' : ''}" data-rot-open="${s.id}" aria-expanded="${st.open === s.id}"><b>${i + 1}</b>${esc(slotTitle(s) || '부위 고르기')}${(s.items || []).length ? `<small>${s.items.length}종목</small>` : ''}</button>`).join('');
  const os = st.slots.find(s => s.id === st.open), oi = st.slots.indexOf(os);
  const ed = os ? `<div class="pk-sub ps-ed"><div class="ps-chips">${PARTS.map(p => `<button type="button" class="${!os.rest && (os.parts || []).includes(p) ? 'on' : ''}" data-rot-part="${os.id}:${p}">${p}</button>`).join('')}<button type="button" class="r${os.rest ? ' on' : ''}" data-rot-rest="${os.id}">휴식</button></div>
      ${os.rest ? '' : itemPickerHTML(os, st)}
      <div class="ps-ed-a"><button type="button" data-rot-mv="${os.id}:-1" ${oi ? '' : 'disabled'} aria-label="앞으로">←</button><button type="button" data-rot-mv="${os.id}:1" ${oi < st.slots.length - 1 ? '' : 'disabled'} aria-label="뒤로">→</button><button type="button" class="${st.nextId === os.id ? 'on' : ''}" data-rot-next="${os.id}">${st.nextId === os.id ? '✓ 다음 차례' : '다음 차례로'}</button><button type="button" class="del" data-rot-del="${os.id}" ${st.slots.length > 1 ? '' : 'disabled'}>지우기</button></div></div>` : '';
  const days = ORDER.map(wd => { const v = dayValue(st, wd); return `<button type="button" class="pk-d${v === 'off' ? ' x' : v === 'rest' ? ' r' : v ? ' f' : ''}${st.dayPick === wd ? ' on' : ''}" data-rot-day="${wd}" aria-expanded="${st.dayPick === wd}"><b>${WD[wd]}</b>${esc(dayLabel(st, v))}</button>`; }).join('');
  /* 5.13.6 대표님: 누를 때마다 바뀌면 묶음이 많을 때 여러 번 눌러야 함 → 누르면 고르는 칸이 열림 */
  const pickRow = st.dayPick != null && st.dayPick !== '' ? `<div class="pk-sub"><div class="ps-chips">${dayOptions(st).map(v => `<button type="button" class="${dayValue(st, Number(st.dayPick)) === v ? 'on' : ''}${v === 'rest' ? ' r' : ''}" data-rot-dayset="${st.dayPick}:${v}">${esc(v === '' ? '순서대로' : v === 'off' ? '못 가요' : dayLabel(st, v))}</button>`).join('')}</div></div>` : '';
  return `<div class="ps pk">${BACK}
  ${splitRow}
  <div class="pk-row top"><span class="pk-l">순서</span><div class="pk-q">${chips}<button type="button" class="pk-p add" data-rot-add aria-label="차례 더하기">+</button></div></div>${ed}
  <div class="pk-row top"><span class="pk-l">요일</span><div class="pk-wk">${days}</div></div>${pickRow}
  <div class="pk-row"><span class="pk-l">휴식</span><button type="button" class="pk-t" data-rot-restmust><span>순서의 휴식은 꼭 쉬기</span><span class="ps-sw${st.restMust ? '' : ' off'}" aria-hidden="true"></span></button></div>
  <div class="pk-row"><span class="pk-l"></span><div class="pk-t"><span>운동이 이어지면 쉬기</span><span class="ps-step"><button type="button" data-rot-maxrun="-1" aria-label="줄이기">−</button><b>${st.maxRun ? `${st.maxRun}일` : '안 함'}</b><button type="button" data-rot-maxrun="1" aria-label="늘리기">+</button></span></div></div>
  <div class="pk-row"><span class="pk-l"></span><div class="pk-t"><span>한 주 최대 휴식</span><span class="ps-step"><button type="button" data-rot-maxrest="-1" aria-label="줄이기">−</button><b>${st.maxRest ? `${st.maxRest}일` : '안 함'}</b><button type="button" data-rot-maxrest="1" aria-label="늘리기">+</button></span></div></div>
  <button type="button" class="button ps-save" data-rot-save>저장</button>${st.existing ? '<button type="button" class="text-button ps-offbtn" data-rot-off>이 운동 지우기</button>' : ''}
  </div>`;
}
export const newSlots = slotsOf;

// 5.13.7 대표님(목업 확정): '운동 계획' = 운동 종류 목록(웨이트·유산소·필라테스…). 누르면 그 종류 편집, 뒤로 오면 다른 종류 추가.
const BACK = '<button type="button" class="text-button pk-back" data-work-back>‹ 운동 계획</button>';
const WDN = d => [...d].map(Number).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(x => WD[x]).join('·');
const ACT_ICON = {'유산소': 'heart', '필라테스': 'compass', '요가': 'spark', '스트레칭': 'sliders', '기타': 'list'};
export function workListHTML(db, today){
  const r = rotOf(db), nx = r ? nextSlot(db, today) : null, acts = actsOf(db);
  const row = (key, ic, i, t, sub) => `<button type="button" class="wl-it" data-work-open="${esc(key)}"><b class="set-ic" style="--i:${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${PG_ICON[ic] || PG_ICON.list}</svg></b><span class="set-txt"><strong>${esc(t)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="pg-chev" aria-hidden="true">›</span></button>`;
  const rests = r ? Object.entries(r.fixed || {}).filter(([, v]) => v === 'rest').map(([k]) => k) : [];
  const rows = [r ? row('weight', 'gym', 0, '웨이트', [SPLITS.find(x => x.k === r.split)?.name || '직접', nx ? `다음 ${nx.title}` : '', rests.length ? `쉬는 날 ${WDN(rests)}` : ''].filter(Boolean).join(' · ')) : '',
    ...acts.map((a, i) => row(a.id, ACT_ICON[a.kind], i + 1, a.title || a.kind, [a.mode === 'days' ? WDN(a.days || []) || '요일 없음' : `주 ${a.perWeek}회`, a.min ? `${a.min}분` : '', a.mode !== 'days' && (a.rest || []).length ? `쉬는 날 ${WDN(a.rest)}` : ''].filter(Boolean).join(' · ')))].join('');
  return `<div class="ps pk wl"><div class="wl-l"><button type="button" class="wl-it" data-ww-start><b class="set-ic" style="--i:5"><svg viewBox="0 0 24 24" aria-hidden="true">${PG_ICON.cal}</svg></b><span class="set-txt"><strong>한 주 운동</strong></span><span class="pg-chev" aria-hidden="true">›</span></button>${rows}</div><div class="pk-row top"><span class="pk-l">추가</span><div class="ps-chips">${r ? '' : '<button type="button" data-work-add="웨이트">+ 웨이트</button>'}${ACT_KINDS.map(k => `<button type="button" data-work-add="${k}">+ ${k}</button>`).join('')}</div></div></div>`;
}
export function actSheetHTML(st){
  const seg = (name, opts, cur) => `<div class="ps-seg" role="group">${opts.map(([k, l]) => `<button type="button" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" data-act-${name}="${k}">${l}</button>`).join('')}</div>`;
  const step = (name, v, unit) => `<span class="ps-step"><button type="button" data-act-${name}="-1" aria-label="줄이기">−</button><b>${v}${unit}</b><button type="button" data-act-${name}="1" aria-label="늘리기">+</button></span>`;
  const wk = (name, on, onTxt) => `<div class="pk-wk">${ORDER.map(wd => { const y = (on || []).map(Number).includes(wd); return `<button type="button" class="pk-d${y ? (name === 'rest' ? ' r' : ' c') : ''}" data-act-${name}="${wd}" aria-pressed="${y}"><b>${WD[wd]}</b>${y ? onTxt : '—'}</button>`; }).join('')}</div>`;
  return `<div class="ps pk">${BACK}
  ${st.kind === '기타' ? `<div class="pk-row"><span class="pk-l">이름</span><input class="pk-in" data-act-title value="${esc(st.title || '')}" placeholder="예: 수영" maxlength="20" autocomplete="off"></div>` : ''}
  <div class="pk-row"><span class="pk-l">방식</span>${seg('mode', [['week', '주 몇 회'], ['days', '요일 정하기']], st.mode)}</div>
  ${st.mode === 'days' ? `<div class="pk-row top"><span class="pk-l">요일</span>${wk('day', st.days, '함')}</div>` : `<div class="pk-row"><span class="pk-l">횟수</span><div class="pk-t"><span>한 주에</span>${step('per', `${st.perWeek}`, '회')}</div></div><div class="pk-row top"><span class="pk-l">휴식</span>${wk('rest', st.rest, '휴식')}</div>`}
  <div class="pk-row"><span class="pk-l">시간</span><div class="pk-t"><span>한 번에</span>${step('min', st.min || 0, '분')}</div></div>
  <button type="button" class="button ps-save" data-act-save>저장</button>${st.existing ? '<button type="button" class="text-button ps-offbtn" data-act-del>이 운동 지우기</button>' : ''}
  </div>`;
}
