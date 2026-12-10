// 5.18.16 대표님(목업 plan-2 확정): 운동 미리 등록 — 그날 할 종목(슈퍼세트는 한 묶음)을 실시간·지난 날짜 입력에서 끌어와
// 세트 화면·쉬는 화면에 '오늘 계획' 목록으로. 목록에서 누르면 그게 다음 순서가 되고(한 종목도 다시 고를 수 있음),
// 아래 한 줄은 [🔍 다른 운동] [○○로 넘어가기].
// 이 파일은 app.js를 import하지 않는다.
import {planFor, dayItemsOf} from './schedule-plan.js';
import {resolveExercise, EXERCISE_CATALOG, exSearchScore} from './catalog.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// 받침이 있으면 '으로'(ㄹ 받침은 '로')
const ro = w => { const c = String(w).trim().slice(-1).charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 && c % 28 !== 8 ? '으로' : '로'; };
const keyOfName = n => { const r = resolveExercise(n); return r ? (r.id || r.name) : String(n); };

// 묶음 목록: [{key, ids:[...], names:[...]}] — key는 묶음 첫 종목
export function planGroups(db, s){
  if(Array.isArray(s?.planGroups) && s.planGroups.length) return s.planGroups.map(ids => ({key: ids[0], ids, names: ids.map(id => nameOf(id))}));
  const p = s?.date ? planFor(db, s.date) : null, gs = p?.groups || (p?.items || []).map(n => [n]);
  return gs.map(g => { const ids = g.map(keyOfName); return {key: ids[0], ids, names: g}; }).filter(g => g.key);
}
const nameOf = id => (EXERCISE_CATALOG.find(x => x.id === id)?.name) || id;
// data-q-planlist 값: 묶음은 '|', 슈퍼세트 안은 '+'
export const planListValue = groups => groups.map(g => g.ids.join('+')).join('|');
export const parsePlanList = v => String(v || '').split('|').map(g => g.split('+').filter(Boolean)).filter(g => g.length);

// 보여 줄 순서·한 것·지금·다음
export function planView(s, groups){
  const has = id => (s.sets || []).some(x => x.exerciseId === id);
  const done = new Set(groups.filter(g => g.ids.some(has)).map(g => g.key));
  const cur = groups.find(g => g.ids.includes(s.exerciseId))?.key || '';
  const pick = groups.some(g => g.key === s.planNext) && s.planNext !== cur ? s.planNext : '';
  const next = pick || groups.find(g => g.key !== cur && !done.has(g.key))?.key || '';
  const head = groups.filter(g => g.key === cur || (done.has(g.key) && g.key !== next)), rest = groups.filter(g => !head.includes(g) && g.key !== next);
  const order = [...head, ...groups.filter(g => g.key === next), ...rest];
  return {order, done, cur, next, moved: !!pick};
}

// 목록 + 아래 한 줄. other: 다른 운동 버튼의 속성(쉬는 화면·세트 화면이 다름)
export function planBoxHTML(s, groups, {other = 'id="q-ex-clear"'} = {}){
  if(!groups.length) return '';
  const v = planView(s, groups), nOf = id => (s.sets || []).filter(x => x.exerciseId === id).length;
  const label = g => g.names.map(esc).join(' <i class="pl-ss" aria-label="슈퍼세트">⇄</i> ');
  const rows = v.order.map((g, i) => {
    const isCur = g.key === v.cur, isDone = v.done.has(g.key), isNext = g.key === v.next, n = g.ids.reduce((a, id) => a + nOf(id), 0);
    const mark = isDone ? '<span class="pl-ck" aria-hidden="true">✓</span>' : `<span class="pl-no">${i + 1}</span>`;
    const sub = isCur || isDone ? `<small>${[isCur ? '지금' : '', n ? `${n}세트 했어요` : ''].filter(Boolean).join(' · ')}</small>` : '';
    const tail = isNext ? `<em>${v.moved ? '다음 · 바뀜' : '다음'}</em>` : isCur ? '' : '<span class="pl-go" aria-hidden="true">›</span>';
    return isCur ? `<div class="pl-row cur">${mark}<span class="pl-t"><b>${label(g)}</b>${sub}</span></div>`
      : `<button type="button" class="pl-row${isNext ? ' next' : ''}${isDone ? ' done' : ''}" data-plan-pick="${esc(g.key)}" aria-label="${esc(g.names.join(', '))} 다음에 하기">${mark}<span class="pl-t"><b>${label(g)}</b>${sub}</span>${tail}</button>`;
  }).join('');
  const nx = groups.find(g => g.key === v.next);
  const go = nx ? `<button type="button" class="button pl-next" data-plan-go="${esc(nx.key)}">${esc(nx.names.join(' ⇄ '))}${ro(nx.names.at(-1))} 넘어가기</button>` : '';
  return `<section class="plan-box"><div class="pl-h"><b>오늘 계획</b><small>${v.done.size}/${groups.length}</small><button type="button" class="text-button" data-plan-edit="${esc(s.date || '')}">계획 고치기</button></div><div class="pl-list">${rows}</div><div class="pl-acts${go ? '' : ' one'}"><button type="button" class="button secondary pl-other" ${other}>🔍 다른 운동</button>${go}</div></section>`;
}

// 일정에서 '운동 미리 등록' 창: st = {date, groups:[[이름…]], q, sel:묶을 때 고른 번호}
export function dayItemsInit(db, date){ const own = dayItemsOf(db, date); if(own) return own; const p = planFor(db, date); return (p?.items || []).map(n => [n]); }
export function dayItemsHTML(st){
  const gs = st.groups || [], q = String(st.q || '').trim(), have = new Set(gs.flat());
  const found = q ? EXERCISE_CATALOG.map(x => [x, exSearchScore(q, x)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x).filter(x => !have.has(x.name)).slice(0, 8) : [];
  const rows = gs.map((g, i) => `<li class="di-row"><span class="pl-no">${i + 1}</span><span class="pl-t"><b>${g.map(esc).join(' <i class="pl-ss" aria-label="슈퍼세트">⇄</i> ')}</b></span><span class="di-btns">${i ? `<button type="button" class="q-ord-b" data-di-ss="${i}" aria-label="${esc(g[0])} ${g.length > 1 ? '슈퍼세트 풀기' : '위 종목과 슈퍼세트로 묶기'}">⇄</button><button type="button" class="q-ord-b" data-di-mv="${i}" aria-label="${esc(g[0])} 위로">↑</button>` : ''}<button type="button" class="q-ord-b del" data-di-del="${i}" aria-label="${esc(g.join(', '))} 빼기">✕</button></span></li>`).join('');
  return `<div class="di">${gs.length ? `<ol class="di-list">${rows}</ol>` : ''}<input id="di-q" data-di-q value="${esc(q)}" placeholder="종목·머신 이름으로 찾기" autocomplete="off" aria-label="미리 등록할 종목 찾기"><div class="ps-found">${found.map(x => `<button type="button" data-di-add="${esc(x.name)}">＋ ${esc(x.name)}</button>`).join('') || (q ? '<p class="hint">찾는 종목이 없어요.</p>' : '')}</div><div class="actions"><button type="button" class="button" data-di-save>저장</button>${gs.length ? '<button type="button" class="button secondary" data-di-clear>모두 비우기</button>' : ''}</div></div>`;
}
// ⇄: 위 묶음과 합치기(이미 합쳐져 있으면 마지막 종목을 떼어 내기)
export function diToggleSS(groups, i){
  const g = groups.map(x => [...x]);
  if(g[i].length > 1){ const last = g[i].pop(); g.splice(i + 1, 0, [last]); return g; }
  if(g[i - 1].length >= 4) return g;
  g[i - 1].push(...g[i]); g.splice(i, 1); return g;
}
