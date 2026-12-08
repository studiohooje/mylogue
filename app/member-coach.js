// 5.13.67 대표님(목업 A~F 확정, 2026-12-07): 코치를 받은 회원 — 코치가 준 것(루틴·식단 제안·받은 수업·장부)을
// '내 코치' 화면 한곳에서 보고, 쓰는 자리(운동·식사 창 맨 위)에서 바로 쓴다. 코치 쪽은 보낸 것이 쓰였는지 본다.
// 아래 메뉴 칸은 늘리지 않는다(홈 카드 → 내 코치). 코치에게서 온 것은 회원 화면에서도 코치로그 색(주황)으로 표시한다.
// 이 파일은 app.js를 import하지 않는다.
import {coachPick} from './coach-diet.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const md = d => { const s = String(d || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}` : ''; };
const n0 = v => { const n = Number(v); return Number.isFinite(n) ? (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')) : ''; };

export const activeLinks = links => (links || []).filter(l => l.memberMine && l.status === 'active');
// 루틴·식단 제안은 최근에 받은 것이 위
const byNew = (a, b) => String(b.createdAt || b.sentAt || '').localeCompare(String(a.createdAt || a.sentAt || ''));
export const routinesOf = links => activeLinks(links).flatMap(l => (l.routines || []).map(r => ({...r, linkId: l.id, trainerName: l.trainerName, log: (l.routineLog || {})[r.id] || []}))).sort(byNew);
export const plansOf = links => activeLinks(links).flatMap(l => (l.mealPlans || []).map(p => ({...p, linkId: l.id, trainerName: l.trainerName}))).sort(byNew);
export const trainerDrafts = drafts => (drafts || []).filter(d => d.sourceModel === 'trainer' && (!d.status || d.status === 'pending'));

// 새로 온 것: 이 기기에서 본 것 + 다른 기기에서 본 것(연동 문서 seen)을 빼고 남은 것
export function newIds(links, seen = {}) {
  const all = {...seen}; for (const l of activeLinks(links)) Object.assign(all, l.seen || {});
  return {routines: routinesOf(links).filter(r => !all[r.id]).map(r => r.id), plans: plansOf(links).filter(p => !all[p.id]).map(p => p.id)};
}

// 운동 한 종목 한 줄: 32.5kg × 12회 × 3세트 / 20분
export function itemLine(it = {}) {
  const arr = Array.isArray(it.sets) ? it.sets : null, s0 = arr?.[0] || {};
  const w = it.weight ?? s0.weight, r = it.reps ?? s0.reps, n = arr ? arr.length : Number(it.sets) || 0;
  const parts = [Number(w) > 0 ? `${n0(w)}kg` : '', r !== '' && r != null ? `${esc(r)}회` : '', n ? `${n}세트` : ''].filter(Boolean);
  return parts.length ? parts.join(' × ') : Number(it.min) > 0 ? `${n0(it.min)}분` : '';
}
export const setCount = r => (r.items || []).reduce((a, it) => a + (Array.isArray(it.sets) ? it.sets.length : Number(it.sets) || 0), 0);
export const routineSub = r => { const names = (r.items || []).map(x => x.name).filter(Boolean), sc = setCount(r); return `${names.slice(0, 3).join(' · ')}${names.length > 3 ? ` 외 ${names.length - 3}` : ''}${sc ? ` · ${sc}세트` : ''}`; };

// 오늘 운동 창 맨 위에 띄울 루틴: 오늘 일정에 넣은 것 → 아직 안 해 본 최근 것 → 가장 최근 것
export function routineForToday(links, events = [], date = '') {
  const rs = routinesOf(links); if (!rs.length) return null;
  const sch = events.find(e => e.kind === 'coach' && e.date === date && e.routineId && rs.some(r => r.id === e.routineId));
  return (sch && rs.find(r => r.id === sch.routineId)) || rs.find(r => !r.log.length) || rs[0];
}
// 지금 끼니에 맞는 식단 제안 하나(없으면 null): 하루 식단표는 그 끼니 칸, 조합은 그 끼니 첫 조합, 한 끼 제안은 끼니가 맞거나 끼니를 안 정한 것
export const slotOfTime = t => { const h = Number(String(t || '12:00').slice(0, 2)); return h < 10 ? '아침' : h < 15 ? '점심' : h < 17 ? '간식' : '저녁'; };
export function planForNow(links, time = '12:00') {
  const now = slotOfTime(time);
  for (const p of plansOf(links)) {
    if (p.mode === 'day') { const i = (p.slots || []).findIndex(s => s.slot === now && (s.items || []).length); if (i >= 0) return {key: `${p.id}~s~${i}`, slot: now, plan: p}; }
    else if (p.mode === 'combo') { if (p.until && new Date(p.until) < new Date()) continue; if ((p.combos?.[now] || []).length) return {key: `${p.id}~c~${now}~0`, slot: now, plan: p}; }
    else if ((p.items || []).length && (!p.slot || p.slot === now)) return {key: `${p.id}~x`, slot: p.slot || now, plan: p};
  }
  return null;
}
const sumOf = (items, k) => Math.round((items || []).reduce((a, x) => a + (Number(x[k]) || 0), 0));

// ── B. 운동·식사 창 맨 위 한 줄 ──
export function routineStripHTML(r, {isNew = false} = {}) {
  if (!r) return '';
  return `<div class="mc-strip"><span class="mc-ico" aria-hidden="true">🏋</span><span class="mc-txt"><small>${(r.trainerName&&r.trainerName!=='코치')?esc(r.trainerName)+' ':''}코치 루틴${isNew ? '<em class="mc-new">새로</em>' : ''}</small><b>${esc(r.title || '코치 루틴')}</b><span class="mc-sub">${esc(routineSub(r))}</span></span><span class="mc-acts"><button type="button" class="mc-go" data-mc-start="${esc(r.id)}">이대로 시작</button></span></div>`;
}
export function mealStripHTML(pick, {isNew = false} = {}) {
  if (!pick) return '';
  const got = coachPick([pick.plan], pick.key); if (!got?.items?.length) return '';
  const items = got.items, names = items.map(x => x.name).filter(Boolean), kcal = sumOf(items, 'calories'), prot = sumOf(items, 'protein');
  return `<div class="mc-strip"><span class="mc-ico" aria-hidden="true">🍽</span><span class="mc-txt"><small>${(pick.plan.trainerName&&pick.plan.trainerName!=='코치')?esc(pick.plan.trainerName)+' ':''}코치 제안 · ${esc(pick.slot)}${isNew ? '<em class="mc-new">새로</em>' : ''}</small><b>${esc(names.slice(0, 3).join(' · '))}${names.length > 3 ? ` 외 ${names.length - 3}` : ''}</b><span class="mc-sub">${kcal.toLocaleString('ko-KR')}kcal${prot ? ` · 단백질 ${prot}g` : ''}</span></span><span class="mc-acts mc-col"><button type="button" class="mc-go" data-q-coach-save="${esc(pick.key)}">통째로 기록</button><button type="button" class="mc-line" data-q-coach-meal="${esc(pick.key)}">양 고치기</button></span></div>`;
}

// ── D. 홈 카드 아래 칩 한 줄 + 내 코치 › ──
export function homeChipsHTML({routines = 0, plans = 0, newR = 0, newP = 0, pending = 0} = {}) {
  const chip = (tab, label, n, dot) => n ? `<button type="button" class="mc-chip" data-mc-tab="${tab}">${label} <b>${n}</b>${dot ? '<i class="mc-dot" aria-label="새로 온 것 있음"></i>' : ''}</button>` : '';
  const chips = [chip('rt', '루틴', routines, newR), chip('meal', '식단 제안', plans, newP), chip('cls', '확인 전 수업', pending, 0)].join('');
  return `${chips ? `<div class="mc-chips">${chips}</div>` : ''}<button type="button" class="cl-ghost mc-open" data-mc-tab="">내 코치 ›</button>`;
}

// ── A·C. 내 코치 화면 ──
const TABS0 = [['rt', '루틴'], ['meal', '식단 제안'], ['cls', '받은 수업'], ['led', '내 장부']];
export function firstTab({newR = 0, newP = 0, pending = 0} = {}) { return pending ? 'cls' : newR ? 'rt' : newP ? 'meal' : 'rt'; }

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const dayLabel = (d, i) => i === 0 ? '오늘' : i === 1 ? '내일' : `${WD[new Date(`${d}T12:00:00`).getDay()]} ${md(d)}`;
function routineCard(r, open, isNew, {schedFor = '', days = []} = {}) {
  const last = r.log.at(-1);
  const sub = [`${md(r.createdAt) || md(r.sentAt)} 받음`, r.log.length ? `따라 함 ${r.log.length}번` : ''].filter(Boolean).join(' · ');
  return `<details class="section card cl-card mc-card${isNew ? ' is-new' : ''}"${open ? ' open' : ''}><summary><span class="mc-h"><b>${esc(r.title || '코치 루틴')}</b>${isNew ? '<em class="mc-new">새로</em>' : ''}</span><small>${esc(sub)}</small></summary>
<div class="mc-body"><ul class="mc-ex">${(r.items || []).map(it => `<li><span>${esc(it.name)}</span><b>${itemLine(it)}</b></li>`).join('')}</ul>${r.note ? `<p class="mc-note">“${esc(r.note)}”</p>` : ''}${last ? `<p class="mc-meta">마지막 ${md(last.date)} · ${Number(last.done) || 0}/${Number(last.total) || (r.items || []).length}종목</p>` : ''}
<div class="mc-acts"><button type="button" class="mc-go" data-mc-start="${esc(r.id)}">이대로 시작</button><button type="button" class="cl-ghost${schedFor === r.id ? ' on' : ''}" data-mc-sched="${esc(r.id)}" aria-expanded="${schedFor === r.id}">일정에 넣기</button></div>${schedFor === r.id ? `<div class="mc-days" role="group" aria-label="넣을 날짜">${days.map((d, i) => `<button type="button" class="mc-chip" data-mc-sched-on="${esc(r.id)}|${d}">${dayLabel(d, i)}</button>`).join('')}</div>` : ''}</div></details>`;
}
function classCard(d) {
  const p = d.parsedData || {}, e = d.evidence || {}, ex = p.exercises || [];
  const sets = ex.reduce((a, x) => a + (x.sets || []).length, 0);
  const rows = ex.map(x => { const ws = (x.sets || []).filter(s => s.type !== '웜업'), top = ws.at(-1) || {}; return `<li><span>${esc(x.name)}</span><b>${x.moves?.length ? `${x.moves.length}동작` : ws.length ? [Number(top.weight) > 0 ? `${n0(top.weight)}kg` : '', top.reps ? `${esc(top.reps)}회` : '', `${ws.length}세트`].filter(Boolean).join(' × ') : x.durationMin ? `${n0(x.durationMin)}분` : ''}</b></li>`; }).join('');
  const pt = e.ptDeduct === false ? '이 수업은 PT 회차를 쓰지 않았어요.' : 'PT 1회는 코치님이 수업을 끝낼 때 차감됐어요.';
  return `<section class="section card cl-card mc-card is-new"><h3><span class="mc-h"><b>${md(p.date)} ${esc(p.title || '수업')}</b><span class="cl-pill warn">확인 전</span></span><small>${ex.length}종목${sets ? ` · ${sets}세트` : ''}</small></h3>
<ul class="mc-ex">${rows}</ul>${e.memberNote ? `<p class="mc-note">“${esc(e.memberNote)}”</p>` : ''}<p class="mc-meta">${pt} 확인하면 내 운동 기록에 들어가요.</p>
<div class="mc-acts"><button type="button" class="mc-go" data-ai-quick="${esc(d.id)}">확인</button><button type="button" class="cl-ghost" data-ai-reject="${esc(d.id)}">이의 있어요</button></div></section>`;
}
function ledgerTab(links) {
  const out = activeLinks(links).map(l => { const ps = l.pt?.passes || [], show = !l.pt?.v2 || l.pt.showLeft !== false;
    if (!show || !ps.length) return `<section class="section card cl-card mc-card"><h3><span class="mc-h"><b>${(l.trainerName&&l.trainerName!=='코치')?esc(l.trainerName)+' ':''}코치</b></span></h3><p class="mc-meta">${l.pt?.ledger === 'center' ? '이 장소의 회차는 센터에서 관리해요.' : '코치님이 아직 수강권을 보내지 않았어요.'}</p></section>`;
    const rows = ps.flatMap(p => (p.log || []).map(e => ({...e, pn: ps.length > 1 ? p.name : ''}))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 30);
    return `<section class="section card cl-card mc-card"><h3><span class="mc-h"><b>${esc(ps.map(p => `${p.name} ${p.left}회 남음`).join(' · '))}</b></span>${l.pt.ledger === 'center' ? '<small>코치 기록 기준</small>' : ''}</h3>${rows.map(e => `<div class="c2-lrow"><span>${md(e.at)}</span><span>${esc(e.reason)}${e.pn ? ` · ${esc(e.pn)}` : ''}${e.note ? ` · ${esc(e.note)}` : ''}</span><b>${e.delta > 0 ? `+${e.delta}` : e.delta < 0 ? `−${-e.delta}` : '0'}</b></div>`).join('') || '<p class="mc-meta">아직 기록이 없어요.</p>'}<p class="mc-meta">차감이 이상하면 받은 수업에서 '이의 있어요'로 알려요.</p></section>`; }).join('');
  return out;
}
const empty = t => `<p class="mc-empty">${t}</p>`;
// 식단 제안 탭: 루틴 카드와 같은 목록 모양(음식 · 양), 지금 끼니가 맨 위
const qtyOf = x => { const n = Number(x.servingQty); return `${Number.isFinite(n) && x.servingQty !== '' && x.servingQty != null ? n0(n) : ''}${esc(x.servingUnit || '')}`; };
function mealPicks(p) {
  if (p.mode === 'day') return (p.slots || []).map((x, i) => ({key: `${p.id}~s~${i}`, slot: x.slot, items: x.items || [], title: x.slot}));
  if (p.mode === 'combo') return Object.entries(p.combos || {}).flatMap(([slot, arr]) => (arr || []).map((x, i) => ({key: `${p.id}~c~${slot}~${i}`, slot, items: x.items || [], title: `${slot}${arr.length > 1 ? ` · 조합 ${i + 1}` : ''}`})));
  return [{key: `${p.id}~x`, slot: p.slot || '', items: p.items || [], title: p.title || p.slot || '식단 제안'}];
}
function mealCard(pk, p, isNew) {
  const kcal = sumOf(pk.items, 'calories'), prot = sumOf(pk.items, 'protein');
  return `<section class="section card cl-card mc-card${isNew ? ' is-new' : ''}"><h3><span class="mc-h"><b>${esc(pk.title)}</b>${isNew ? '<em class="mc-new">새로</em>' : ''}</span><small>${kcal.toLocaleString('ko-KR')}kcal${prot ? ` · 단백질 ${prot}g` : ''}</small></h3>
<div class="mc-body"><ul class="mc-ex">${pk.items.map(x => `<li><span>${esc(x.name)}</span><b>${qtyOf(x)}</b></li>`).join('')}</ul>${p.note ? `<p class="mc-note">“${esc(p.note)}”</p>` : ''}
<div class="mc-acts"><button type="button" class="mc-go" data-q-coach-save="${esc(pk.key)}">통째로 기록</button><button type="button" class="cl-ghost" data-q-coach-meal="${esc(pk.key)}">양 고치기</button></div></div></section>`;
}
function mealTab(ps, snap, time) {
  const now = slotOfTime(time), cards = ps.flatMap(p => mealPicks(p).filter(pk => pk.items.length).map(pk => ({pk, p})));
  cards.sort((a, b) => (b.pk.slot === now) - (a.pk.slot === now));
  return cards.map(({pk, p}) => mealCard(pk, p, snap.plans.includes(p.id))).join('');
}

// ── 5.16.1 대표님: 연결을 끊어도 코치가 줬던 루틴·식단 제안은 보관함에 남는다(내 기록 settings.coachArchive, 읽기 전용) ──
export function withArchives(list = [], links = []) {
  let out = list;
  for (const l of links || []) {
    if (!l.memberMine || l.status !== 'ended') continue;
    const key = `${l.id}|${l.inviteCode || ''}`, rs = l.routines || [], ps = l.mealPlans || [];
    if (out.some(a => a.key === key) || (!rs.length && !ps.length)) continue;
    out = [...out, {key, trainerName: String(l.trainerName || '코치').slice(0, 20), from: String(l.createdAt || '').slice(0, 10), endedAt: String(l.endedAt || l.updatedAt || '').slice(0, 10), routines: rs.slice(0, 12), mealPlans: ps.slice(0, 12)}].slice(-6);
  }
  return out;
}
function archiveTab(list) {
  return [...list].reverse().map(a => `<section class="section card cl-card mc-card"><h3><span class="mc-h"><b>${esc(a.trainerName)} 코치</b></span><small>${[md(a.from), md(a.endedAt)].filter(Boolean).join(' ~ ')}</small></h3></section>
${(a.routines || []).map(r => `<details class="section card cl-card mc-card"><summary><span class="mc-h"><b>${esc(r.title || '코치 루틴')}</b></span><small>루틴 · ${esc(routineSub(r))}</small></summary><div class="mc-body"><ul class="mc-ex">${(r.items || []).map(it => `<li><span>${esc(it.name)}</span><b>${itemLine(it)}</b></li>`).join('')}</ul>${r.note ? `<p class="mc-note">“${esc(r.note)}”</p>` : ''}</div></details>`).join('')}
${(a.mealPlans || []).flatMap(p => mealPicks(p).filter(pk => pk.items.length).map(pk => `<details class="section card cl-card mc-card"><summary><span class="mc-h"><b>${esc(pk.title)}</b></span><small>식단 · ${sumOf(pk.items, 'calories').toLocaleString('ko-KR')}kcal</small></summary><div class="mc-body"><ul class="mc-ex">${pk.items.map(x => `<li><span>${esc(x.name)}</span><b>${qtyOf(x)}</b></li>`).join('')}</ul>${p.note ? `<p class="mc-note">“${esc(p.note)}”</p>` : ''}</div></details>`)).join('')}`).join('');
}
export function myCoachPageHTML(links, {drafts = [], tab = '', snap = {routines: [], plans: []}, time = '12:00', headHTML = '', schedFor = '', days = [], archive = []} = {}) {
  const ls = activeLinks(links), rs = routinesOf(links), ps = plansOf(links), cls = trainerDrafts(drafts);
  const dotR = snap.routines.length, dotP = snap.plans.length, t = tab === 'arc' && !archive.length ? 'rt' : tab || (!ls.length && archive.length ? 'arc' : firstTab({newR: dotR, newP: dotP, pending: cls.length}));
  const TABS = archive.length ? [...TABS0, ['arc', '보관함']] : TABS0;
  const tabs = `<div class="cl-tabs mc-tabs" role="tablist">${TABS.map(([k, l]) => { const n = k === 'cls' && cls.length ? ` ${cls.length}` : '', dot = (k === 'rt' && dotR) || (k === 'meal' && dotP); return `<button type="button" role="tab" aria-selected="${t === k}" class="${t === k ? 'on' : ''}" data-mc-tab="${k}">${l}${n}${dot ? '<i class="mc-dot" aria-label="새로 온 것 있음"></i>' : ''}</button>`; }).join('')}</div>`;
  let body = '';
  if (t === 'rt') body = rs.length ? rs.map((r, i) => routineCard(r, i === 0 || snap.routines.includes(r.id) || schedFor === r.id, snap.routines.includes(r.id), {schedFor, days})).join('') : empty('코치님이 혼자 할 운동 루틴을 보내면 여기에 모여요.');
  else if (t === 'meal') body = ps.length ? mealTab(ps, snap, time) : empty('코치님이 식단을 제안하면 여기에 모여요.');
  else if (t === 'cls') body = cls.length ? cls.map(classCard).join('') : empty('확인할 수업 기록이 없어요. 코치님이 수업을 끝내면 여기로 와요.');
  else if (t === 'arc') body = archiveTab(archive);
  else body = ledgerTab(links) || empty('연결된 코치가 없어요.');
  const top = `<div class="coach-head2 mcp-head"><button type="button" class="cl-ib" data-page="home" aria-label="홈으로">‹</button><div style="flex:1;min-width:0"><h2>내 코치</h2></div><button type="button" class="cl-ghost" data-set-sec="coach">연결·공유</button></div>`;
  return `<div class="mc-page">${top}${ls.length ? headHTML : '<section class="section card cl-card"><p class="mc-meta">연결된 코치가 없어요. 코치님께 받은 초대 코드를 \'연결·공유\'에서 넣어요.</p></section>'}${ls.length || cls.length || archive.length ? tabs + body : ''}</div>`;
}

// ── F. 일정(주·달력)에 코치 수업·루틴: [줄 종류, 이름, 색, 시각 없음, 보조글] ──
export function coachLinesOn(links, events = [], date = '') {
  const out = [];
  for (const l of activeLinks(links)) for (const x of l.schedule || []) if (x.status !== 'canceled' && String(x.startAt).slice(0, 10) === date) out.push(['co', `PT ${x.title || '수업'}`, '', false, `${String(x.startAt).slice(11, 16)} · ${l.trainerName || '코치'}`]);
  const rs = routinesOf(links);
  for (const e of events) if (e.kind === 'coach' && e.date === date) { const r = rs.find(x => x.id === e.routineId); out.push(['co', '코치 루틴', '', true, `${r?.title || e.title || '루틴'}${r ? ` · ${(r.items || []).length}종목` : ''}`]); }
  return out;
}

// ── E. 코치 쪽: 보낸 것이 쓰였는지 ──
export function sentHTML(c, link, {canSend = true} = {}) {
  const seen = link?.seen || {}, rlog = link?.routineLog || {}, plog = link?.planLog || {};
  const tag = (t, k = '') => `<span class="mc-tag${k ? ' ' + k : ''}">${esc(t)}</span>`;
  const rows = [
    ...(c.routines || []).map(r => ({at: r.createdAt || '', ico: '🏋', t: `루틴 · ${r.title || '개인 운동'}`, tags: (() => { const lg = rlog[r.id] || [], last = lg.at(-1); return [seen[r.id] || lg.length ? tag(`봤음${seen[r.id] ? ` ${md(seen[r.id])}` : ''}`) : tag('아직 안 봄', 'dim'), lg.length ? tag(`따라 함 ${lg.length}번 · ${lg.slice(-3).map(x => md(x.date)).join(' · ')}`, 'ok') : tag('아직 안 함', 'dim'), last && last.total ? tag(`마지막 ${last.done}/${last.total}종목`, 'dim') : ''].join(''); })()})),
    ...(c.mealPlans || []).map(p => ({at: p.sentAt || p.createdAt || '', ico: '🍽', t: `식단 · ${p.title || '식단 제안'}`, tags: (() => { const lg = plog[p.id] || [], ed = lg.filter(x => x.edited).length; return [seen[p.id] || lg.length ? tag(`봤음${seen[p.id] ? ` ${md(seen[p.id])}` : ''}`) : tag('아직 안 봄', 'dim'), lg.length ? tag(`${lg.length}번 기록${ed ? ` · ${ed}번은 양 고침` : ''}`, 'ok') : tag('아직 기록 안 함', 'dim')].join(''); })()})),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6);
  const acts = canSend ? `<div class="mc-acts"><button type="button" class="cl-ghost" data-coach-routine-new="${esc(c.id)}">＋ 루틴 보내기</button><button type="button" class="cl-ghost" data-coach-meal-new="${esc(c.id)}">＋ 식단 제안</button></div>` : '';
  return `<section class="section card cl-card mc-sent"><h3><span>보낸 것</span>${c.linked ? '' : '<small>연동되면 회원에게 가요</small>'}</h3>${rows.map(x => `<div class="mc-srow"><span class="mc-ico" aria-hidden="true">${x.ico}</span><div class="mc-stxt"><b>${esc(x.t)}</b><small>${md(x.at)} 보냄</small><div class="mc-tags">${c.linked ? x.tags : ''}</div></div></div>`).join('')}${acts}</section>`;
}
