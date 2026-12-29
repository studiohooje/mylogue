import {helpOptionsHTML} from './input-sources.js';
import {PG_ICON} from './page-more.js';
import {memberCoachMealsHTML} from './coach-diet.js';
// 4.26.0 대표님 지시: 식단도 운동의 '많이 쓴 머신'처럼, 자주 먹은 것과 평소 이 시간쯤 먹던 것을 위로.
// 지난 식사 그대로는 어제 하나가 아니라 며칠 치를 작은 칩으로(지금 시각에 가까운 끼니 먼저).
// 이 파일은 app.js를 import하지 않는다(이중 로딩 방지).

const DAY = 86400000;
const pad = n => String(n).padStart(2, '0');
const noon = d => new Date(`${d}T12:00:00`).getTime();
const minsOf = iso => { const t = new Date(iso); return Number.isNaN(t.getTime()) ? null : t.getHours()*60 + t.getMinutes(); };
const hmMins = hm => { const [h, m] = String(hm || '12:00').split(':').map(Number); return (Number.isFinite(h) ? h : 12)*60 + (Number.isFinite(m) ? m : 0); };
// 하루를 원으로 본 두 시각의 차(분). 23:30과 00:30은 60분.
export const clockGap = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };
export const usageKey = x => `${String(x?.name || '').toLocaleLowerCase('ko')}|${x?.servingUnit || 'g'}`;

// 음식별 점수: 최근일수록(반감기 21일) 크고, 지금 시각과 비슷한 때 먹었으면 더 크다. 그날 이전·실제로 먹은 기록만.
export function foodUsage(meals = [], date = '', time = '12:00', {days = 60, halfLife = 21, width = 75} = {}){
 const out = new Map(), target = hmMins(time), d0 = date ? noon(date) : Date.now();
 for (const m of meals) {
  if (m.planned || !m.name || !m.date || (date && m.date > date)) continue;
  const age = (d0 - noon(m.date)) / DAY; if (age < 0 || age > days) continue;
  const w = Math.pow(0.5, age / halfLife), at = minsOf(m.loggedAt), tm = at == null ? 0 : Math.exp(-Math.pow(clockGap(at, target) / width, 2));
  const k = usageKey(m), v = out.get(k) || {score: 0, timeScore: 0, count: 0, days: 0, seen: new Set()};
  v.score += w * (1 + 2*tm); v.timeScore += w * tm; v.count++; v.seen.add(m.date); v.days = v.seen.size; out.set(k, v);
 }
 return out;
}
// '이 시간에 자주': 이 시간대에 최근 여러 번 먹은 음식
export const isTimeHabit = u => !!u && u.days >= 2 && u.timeScore >= 1.2; // 6.15.0 하루에 두 번 적은 것은 습관이 아니다
// 5.15.0 대표님: 딱 하루 먹은(이벤트성) 음식이 어제 이 시간에 먹었다는 이유로 맨 앞에 오지 않게, 여러 날 먹은 것을 먼저.
export const isRepeat = u => !!u && u.days >= 2;
// 이 시간에 자주 먹은 것 먼저, 그다음 여러 날 먹은 것, 그다음 기록 점수 순, 기록 없는 건 원래 순서대로 뒤에.
// (예전 주석) 기록이 있는 음식을 점수 순으로 앞에, 나머지는 원래 순서 그대로 뒤에.
export function rankByUsage(list = [], usage = new Map()){
 return list.map((x, i) => { const u = usage.get(usageKey(x)); return {x, i, h: isTimeHabit(u) ? 2 : isRepeat(u) ? 1 : 0, s: u?.score || 0}; }).sort((a, b) => (b.h - a.h) || (b.s - a.s) || (a.i - b.i)).map(r => r.x);
}

// 끼니 이름: 기록 시각으로(05~10 아침, 10~11 아점, 11~15 점심, 15~17 간식, 17~21 저녁, 그 밖 야식)
export function mealLabel(iso){ const m = minsOf(iso); if (m == null) return '식사'; const h = m / 60; return h >= 5 && h < 10 ? '아침' : h < 11 && h >= 10 ? '아점' : h >= 11 && h < 15 ? '점심' : h >= 15 && h < 17 ? '간식' : h >= 17 && h < 21 ? '저녁' : '야식'; }
export function dayLabel(d, today){ const n = Math.round((noon(today) - noon(d)) / DAY); return n === 1 ? '어제' : n > 1 && n <= 6 ? `${n}일 전` : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`; }

// 지난 식사 그대로: 오늘 이전 N일의 끼니 묶음. 같은 구성은 가장 최근 하나만.
// 6.15.0 대표님: 딱 한 번 먹은 것이 자리를 차지해 자주 먹던 것이 안 보임 — 7일만 보던 것을 60일로 넓히고,
// ① 자주 먹던 음식 끼니(이미 위에 나온 음식뿐이면 뒤로) → ② 하루만 먹은 끼니(최근 7일 것만) 순.
export function pastMeals(meals = [], date, time = '12:00', {days = 60, onceDays = 7, limit = 8} = {}){
 const d0 = noon(date), target = hmMins(time), groups = new Map(), usage = foodUsage(meals, date, time);
 for (const m of meals) {
  if (m.planned || !m.date || m.date >= date) continue;
  const age = (d0 - noon(m.date)) / DAY; if (age > days) continue;
  const k = m.mealGroupId || `${m.date}|${m.slot}`;
  if (!groups.has(k)) groups.set(k, {key: k, date: m.date, at: m.loggedAt || `${m.date}T12:00:00`, items: []});
  groups.get(k).items.push(m);
 }
 const seen = new Set(), list = [], use = x => usage.get(usageKey(x));
 for (const g of [...groups.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)))) {
  const sig = g.items.map(x => x.name).sort().join('|'); if (!g.items.length || seen.has(sig)) continue; seen.add(sig);
  const at = minsOf(g.at), gap = at == null ? 720 : clockGap(at, target), age = (d0 - noon(g.date)) / DAY;
  const often = g.items.filter(x => isRepeat(use(x))).length * 2 >= g.items.length ? 1 : 0; // 절반 이상이 여러 날 먹던 음식인 끼니
  if (!often && age > onceDays) continue;
  const habit = g.items.reduce((a, x) => a + (isRepeat(use(x)) ? Math.log2(1 + use(x).score) : 0), 0) / g.items.length; // 한 번 먹은 음식은 0점
  list.push({...g, often, label: `${dayLabel(g.date, date)} ${mealLabel(g.at)}`, kcal: g.items.reduce((a, x) => a + (Number(x.calories) || 0), 0), score: Math.exp(-Math.pow(gap / 120, 2)) * 2 + (often ? habit : Math.pow(0.5, age / 3))});
 }
 list.sort((a, b) => b.often - a.often || b.score - a.score || String(b.at).localeCompare(String(a.at)));
 const shown = new Set(), fresh = [], same = [], once = [];
 for (const g of list) {
  if (!g.often) { once.push(g); continue; }
  const news = g.items.filter(x => isRepeat(use(x)) && !shown.has(usageKey(x)));
  (news.length ? fresh : same).push(g); news.forEach(x => shown.add(usageKey(x)));
 }
 return [...fresh, ...same, ...once].slice(0, limit);
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 5.1.0 대표님(식사 창 목업 확정): '지난 식사에서 · 메잇로그에서 · 직접 입력하기' 세 갈래, 지난 식사는 좁은 카드(한 줄에 한 음식 · 앞부분… + 양, 3개 + 외 N, 총 칼로리)
const CAM_ICON = '<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/>';
export function mealSourceHTML(db, s, plans = [], photo = {limit: 3, left: 3}){
 /* 5.4.0 D16: 연동된 코치가 식단 제안을 한 번이라도 보냈으면 '코치 제안' 갈래 */
 const list = pastMeals(db.meals || [], s.date, s.time), src = s.src || (list.length && !String(s.query || '').trim() ? 'past' : 'self');
 const q = x => `${Number(x.servingQty) % 1 ? Number(x.servingQty).toFixed(1) : (x.servingQty ?? '')}${esc(x.servingUnit || '')}`;
 /* 5.4.0 대표님: 지난 식사 · 도움받기(코치 제안·메잇로그·AI 사진) · 직접 입력 세 갈래 */
 /* 5.20.0 대표님: 사진을 맨 앞에 — '도움받기'의 사진 두 갈래를 '사진' 탭으로, 코치 제안은 받은 적 있을 때만 탭으로 */
 const tab = src === 'help' || src === 'mate' ? 'photo' : src;
 const usual = Array.isArray(db.settings?.preferences?.usualFoods) ? db.settings.preferences.usualFoods.slice(0, 5) : [];
 const tabs = [['photo', 'camera', '사진', ''], ['past', 'past', '지난 식사에서', ''], ['self', 'pen', '직접 입력', '']].concat(plans.length ? [['coach', 'spark', '코치 제안', '']] : []);
 const card = g => { const rest = g.items.slice(3); return `<div class="mv-card"><div class="mv-top"><b class="mv-h">${esc(g.label)}</b><span class="mv-kcal">${Math.round(g.kcal).toLocaleString('ko-KR')}<small>kcal</small></span></div><ul>${/* 5.13.41 대표님: 투트랙 — 통째로도, 한 가지만도(＋) */g.items.slice(0, 3).map((x, i) => `<li title="${esc(x.name)} ${q(x)}"><span class="mv-name">${esc(x.name)}</span><span class="mv-qty">${q(x)}</span>${(on => `<button type="button" class="mv-one${on ? ' on' : ''}" data-q-again-item="${esc(g.key)}|${i}" aria-pressed="${on}" aria-label="${esc(x.name)} ${on ? '빼기' : '만 담기'}">${on ? '✓' : '＋'}</button>`)((s.rows || []).some(r => r.againRef === `${g.key}|${i}`))}</li>`).join('')}${rest.length ? `<li class="mv-more"><button type="button" class="mv-morebtn">… 외 ${rest.length}개</button><span class="mv-tip" role="tooltip">${rest.map(x => `<span>${esc(x.name)} <b>${q(x)}</b></span>`).join('')}</span></li>` : ''}</ul><div class="mv-acts">${/* 5.18.6 담는 중이면 '통째로 담기'(바로 저장하면 담은 게 빠짐) */s.keepSrc && (s.rows || []).length ? `<button type="button" class="mv-go" data-q-again-all="${esc(g.key)}">통째로 담기</button>` : `<button type="button" class="mv-go" data-q-again-save="${esc(g.key)}">통째로 기록</button>`}<button type="button" class="mv-edit" data-q-again-meal="${esc(g.key)}">세부 고치기</button></div></div>`; };
 const pcard = p => { const items = p.items || [], rest = items.slice(3), kcal = items.reduce((a, x) => a + (Number(x.calories) || 0), 0); return `<div class="mv-card mv-coach"><div class="mv-top"><b class="mv-h">${esc(p.title || p.slot || '식단 제안')}</b><span class="mv-kcal">${Math.round(kcal).toLocaleString('ko-KR')}<small>kcal</small></span></div><ul>${items.slice(0, 3).map(x => `<li title="${esc(x.name)} ${q(x)}"><span class="mv-name">${esc(x.name)}</span><span class="mv-qty">${q(x)}</span></li>`).join('')}${rest.length ? `<li class="mv-more"><button type="button" class="mv-morebtn">… 외 ${rest.length}개</button><span class="mv-tip" role="tooltip">${rest.map(x => `<span>${esc(x.name)} <b>${q(x)}</b></span>`).join('')}</span></li>` : ''}</ul>${p.note ? `<p class="mv-note">“${esc(p.note)}”</p>` : ''}<small class="mv-by">${(p.trainerName&&p.trainerName!=='코치')?esc(p.trainerName)+' ':''}코치님 제안</small><div class="mv-acts"><button type="button" class="mv-go" data-q-coach-save="${esc(p.id)}">통째로 기록</button><button type="button" class="mv-edit" data-q-coach-meal="${esc(p.id)}">세부 고치기</button></div></div>`; };
 const photoBody = helpOptionsHTML([
  {ico: '📷', title: '찍어서 기록', sub: '앱 안에서 찍으면 AI가 음식·양을 정리해요', attr: 'data-q-ai-photo', off: photo.left <= 0, why: `오늘 ${photo.limit}번을 다 썼어요 · 내일 다시 열려요`, badge: photo.left > 0 ? `오늘 ${photo.left}/${photo.limit}번` : ''},
  {ico: '🖼', title: '메잇로그 사진에서', sub: '메이트 방에 올린 내 식사 사진으로 AI 초안', attr: 'data-mate-picker'},
 ]);
 const body = tab === 'photo' ? photoBody : src === 'coach' ? `<p class="hint mi-coach-h">꼭 이대로 먹을 필요는 없어요. 담은 뒤 양을 바꿔도 돼요.</p>${memberCoachMealsHTML(plans.map(p => p.mode ? p : {...p, mode: 'single'}), {time: s.time})}` : src === 'past' ? (list.length ? `<div class="mv1">${list.map(card).join('')}</div>` : (usual.length ? `<p class="hint mi-empty">평소 자주 먹는 것에서 골라요.</p><div class="mi-usual">${usual.map(f => `<button type="button" class="chip" data-q-usual="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : '<p class="hint mi-empty">아직 지난 식사가 없어요. 직접 입력하기로 첫 끼니를 남겨 보세요.</p>')/* 5.20.0 첫 문답에서 고른 '자주 먹는 것' */) : src === 'mate' ? `<div class="mi-mate"><p>메이트 방에 올린 <b>내 식사 사진</b>을 골라 AI가 음식·양을 정리해요. 정리된 초안은 고친 뒤 담아요.</p><button type="button" class="button quick-primary" data-mate-picker>메잇로그 사진 고르기</button></div>` : '';
 /* 5.13.67 B: 지금 끼니에 맞는 코치 제안 하나를 맨 위 한 줄로(코치 제안 갈래를 보고 있을 땐 겹치니 안 띄움) */const strip = src === 'coach' ? '' : (() => { try { return globalThis.__mylogueCoachMealStrip?.(s.time) || ''; } catch { return ''; } })();
 return {src, html: `${strip}<section class="mi-src"><div class="mi-tabs" role="tablist" aria-label="식사 넣는 방법">${tabs.map(([k, ic, t, sub]) => `<button type="button" role="tab" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}" data-q-src="${k}"><i aria-hidden="true"><svg viewBox="0 0 24 24">${ic === 'camera' ? CAM_ICON : PG_ICON[ic]||''}</svg></i><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>${body}</section>`};
}
export function pastMealsHTML(db, s){
 const list = pastMeals(db.meals || [], s.date, s.time); if (!list.length) return '';
 const names = g => { const n = g.items.map(x => x.name); return n.length > 1 ? `${n[0]} 외 ${n.length - 1}` : n[0]; };
 return `<section class="quick-again compact" aria-label="지난 식사 그대로"><div class="qa-head"><span class="qa-ico" aria-hidden="true">↻</span><b>지난 식사 그대로</b><small>누르면 통째로 담겨요 · 양은 담은 뒤 바꿔요</small></div><div class="qa-scroll">${list.map(g => `<button type="button" class="qa-chip" data-q-again-meal="${esc(g.key)}" title="${esc(g.items.map(x => x.name).join(', '))}"><b>${esc(g.label)}</b><small>${esc(names(g))} · ${Math.round(g.kcal).toLocaleString('ko-KR')}kcal</small></button>`).join('')}</div></section>`;
}
