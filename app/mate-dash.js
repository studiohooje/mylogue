// 2026-11-29 대표님(목업 3차 확정): 메이트 방 '대시보드' — 한눈에(멤버 카드) → 모아 보기(체중·식단·운동) → 누르면 자세히.
// 방에서 공개한 종류만 보인다(안 한 종류는 회색 + 이유 한 줄). 운동은 했다·안 했다·의도적 휴식(·장기 휴식)만, 점수·순위 없음.
// 이 파일은 app.js를 import하지 않는다.
import {anatomySvg} from './exercise-ui.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const r1 = v => Math.round(v * 10) / 10;
const pad = n => String(n).padStart(2, '0');
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const WD = '일월화수목금토';
export const COLORS = ['#8ce4e0', '#f2a98a', '#72a8ff', '#f5c84b', '#c9b8ff', '#6fd6a0', '#ff7d8c', '#9fd2ee', '#d4a6dc', '#ffb86b', '#7fd1ff', '#b8e986'];
// 식단 점수 5단계: 90~100 진한 청록, 80~89 연한 청록, 70~79 노랑, 60~69 주황, 60 미만 빨강
export const scoreTone = v => v == null ? '' : v >= 90 ? 's5' : v >= 80 ? 's4' : v >= 70 ? 's3' : v >= 60 ? 's2' : 's1';
// 운동 칸: 했다 / 의도적 휴식 / 장기 휴식 / 지난 날인데 기록 없음(가장 낮은 색) / 오늘 아직
export const workTone = (s, isToday) => s === 'w' ? 'w' : s === 'r' ? 'rs' : s === 'l' ? 'lr' : isToday ? '' : 's1';

// 옛 버전 요약(30일 칸 없음)도 읽히게 맞춘다
export function normalizeShare(sh = {}, today){
  const days = Array.from({length: 30}, (_, i) => addDays(today, i - 29));
  const b = sh.body || {}, m = sh.meal || {}, w = sh.work || {};
  const w30 = Array.isArray(b.w30) ? b.w30 : (() => { const a = Array(30).fill(null), t = b.trend || []; t.forEach((v, i) => { a[30 - t.length + i] = v; }); return a; })();
  const s30 = Array.isArray(m.d30) ? m.d30 : Array(30).fill(null);
  const k30 = Array.isArray(w.d30) ? w.d30 : days.map(d => { const x = (w.days || []).find(y => y.date === d); return x ? (x.rest ? '' : 'w') : ''; });
  return {days, body: b, meal: m, work: w, w30, s30, k30, lock: {body: !!b.locked, meal: !!m.locked, work: !!w.locked}, empty: {body: !!b.empty, meal: !!m.empty, work: !!w.empty}};
}
const chg = (w, n) => { const a = w.slice(-n).filter(v => v != null); if(a.length < 2) return ''; const d = r1(a[a.length - 1] - a[0]); return `<em class="${d < 0 ? 'dn' : d > 0 ? 'up' : ''}">${d < 0 ? '▼' : d > 0 ? '▲' : ''}${Math.abs(d)}</em>`; };
const ini = n => /^[가-힣]{3}$/.test(n) ? n[1] : String(n || '·').slice(0, 1).toUpperCase();
const off = t => `<p class="md-off">${t}</p>`;
// 먹은 양은 진하게, 먹을 예정인 양은 이어서 흐리게(목표 넘으면 막대 끝까지)
const seg = (eat, plan, goal, c) => { const a = goal ? Math.min(100, eat / goal * 100) : 0, b = goal ? Math.min(100 - a, (plan || 0) / goal * 100) : 0; return `<b style="width:${a}%;background:${c}"></b>${b > 0 ? `<b class="pl" style="left:${a}%;width:${b}%;background:${c}"></b>` : ''}`; };
const mbars = m => `<span class="md-mb">${[['carbs', '#f5c84b'], ['protein', '#6fd6a0'], ['fat', '#ff7d8c']].map(([k, c]) => `<span>${seg(m.macros?.[k] || 0, m.plan?.[k], m.goals?.[k], c)}</span>`).join('')}</span>`;
const kbar = m => `<span class="md-kb">${seg(m.kcal || 0, m.plan?.kcal, m.goal, '#59cfe6')}</span>`;
const strip = (arr, f) => `<span class="md-dt">${arr.map(f).join('')}</span>`;

function card(p, n, today, headOnly = false){
  const x = p.x, kg = x.body.kg, tw = x.k30.slice(-7), ts = x.s30.slice(-7);
  const stamps = [!x.lock.body && x.body.date === today, !x.lock.meal && (x.meal.date === today && (x.meal.kcal || 0) > 0), !x.lock.work && ['w', 'r'].includes(x.k30[29])];
  return `<button type="button" class="md-c${p.open ? ' on' : ''}" data-mate-dopen="${esc(p.uid)}" aria-expanded="${!!p.open}">
  <span class="md-ch"><span class="md-av" style="background:${p.color}">${esc(ini(p.name))}</span><b>${esc(p.name)}</b><span class="md-sts" aria-label="오늘 기록">${stamps.map(v => `<i class="${v ? 'on' : ''}"></i>`).join('')}</span></span>
  ${headOnly ? '' : `${x.lock.body ? off('체중 비공개') : kg == null ? off('체중 기록 없음') : `<span class="md-kg"><strong>${kg}<small>kg</small></strong>${chg(x.w30, n)}</span>`}
  ${x.lock.meal ? off('식단 비공개') : `<span class="md-food"><span class="md-kc"><b>${(x.meal.kcal || 0).toLocaleString()}</b>${x.meal.goal ? ` / ${x.meal.goal.toLocaleString()}` : ''}kcal</span>${kbar(x.meal)}${mbars(x.meal)}</span>`}
  <span class="md-strips">${x.lock.meal ? '' : `<span class="md-lb">식단${strip(ts, v => `<s class="${scoreTone(v)}"></s>`)}</span>`}${x.lock.work ? off('운동 비공개') : `<span class="md-lb">운동${strip(tw, (v, i) => `<s class="${workTone(v, i === 6)}"></s>`)}</span>`}</span>`}
  </button>`;
}
function detail(p, today){
  const x = p.x, w = x.w30.filter(v => v != null), W = 300, H = 56, mn = Math.min(...w), mx = Math.max(...w);
  const pts = x.w30.map((v, i) => v == null ? '' : `${(i / 29 * W).toFixed(1)},${(4 + (mx - v) / ((mx - mn) || 1) * (H - 8)).toFixed(1)}`).filter(Boolean).join(' ');
  const s0 = x.work.sessions?.[0], loads = (x.work.m7 || []).map(([muscleId, score]) => ({muscleId, score}));
  const bar = (t, k, c) => `<span class="md-br"><b style="color:${c}">${t}</b><span><b style="width:${x.meal.goals?.[k] ? Math.min(100, (x.meal.macros?.[k] || 0) / x.meal.goals[k] * 100) : 0}%;background:${c}"></b></span><em>${Math.round(x.meal.macros?.[k] || 0)}${x.meal.goals?.[k] ? ` / ${Math.round(x.meal.goals[k])}` : ''}</em></span>`;
  return `<div class="md-det" role="region" aria-label="${esc(p.name)} 자세히">
   <div class="md-two">${x.lock.body ? off('체중 비공개') : `<div><span class="md-kg"><strong>${x.body.kg ?? '–'}<small>kg</small></strong>${chg(x.w30, 30)}<small class="md-per">30일</small></span>${w.length > 1 ? `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${p.color}" stroke-width="2" points="${pts}"/></svg>` : ''}</div>`}
   ${x.lock.meal ? off('식단 비공개') : `<div><span class="md-kc"><b>${(x.meal.kcal || 0).toLocaleString()}</b>${x.meal.goal ? ` / ${x.meal.goal.toLocaleString()}` : ''}kcal</span><span class="md-brs"><span class="md-br"><b style="color:#59cfe6">칼</b><span><b style="width:${x.meal.goal ? Math.min(100, (x.meal.kcal || 0) / x.meal.goal * 100) : 0}%;background:#59cfe6"></b></span><em>${Math.round((x.meal.kcal || 0) / ((x.meal.goal || 1)) * 100)}%</em></span>${bar('탄', 'carbs', '#f5c84b')}${bar('단', 'protein', '#6fd6a0')}${bar('지', 'fat', '#ff7d8c')}</span></div>`}</div>
   ${x.lock.meal || !(x.meal.meals || []).length ? '' : `<h4>오늘 먹은 것</h4><div class="md-ml">${x.meal.meals.slice(0, 8).map(m => `<div><span>${m.at ? `${esc(m.at)} ` : ''}${esc(m.name)}</span><em>${m.kcal != null ? `${m.kcal}kcal` : ''}</em></div>`).join('')}</div>`}
   ${x.lock.work || !s0 ? '' : `<h4>최근 운동 <small>${esc(s0.date.slice(5).replace('-', '/'))} · ${esc(s0.title)}</small></h4><div class="md-two"><div class="md-ml">${s0.items.map(i => `<div><span>${esc(i.name)}</span><em>${i.sets != null ? `${i.sets}세트` : i.min ? `${i.min}분` : ''}</em></div>`).join('')}</div>${loads.length ? `<div class="md-fig">${anatomySvg([], [], {side: 'front', mode: 'load', loads, key: `md-${p.uid}-f`})}${anatomySvg([], [], {side: 'back', mode: 'load', loads, key: `md-${p.uid}-b`})}</div>` : ''}</div>`}
  </div>`;
}
function weightChart(ps, n){
  const W = 520, H = 150, ser = ps.map(p => { const a = p.x.w30.slice(-n), b0 = a.find(v => v != null); return b0 == null ? [] : a.map(v => v == null ? null : v - b0); });
  const all = ser.flat().filter(v => v != null), mn = Math.min(...all, -0.5), mx = Math.max(...all, 0.5), y = v => 8 + (mx - v) / (mx - mn) * (H - 16), xx = i => i / (n - 1) * W;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" role="img" aria-label="${n}일 체중 변화"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#ffffff22" stroke-dasharray="4 4"/>${ser.map((s, k) => s.length ? `<polyline fill="none" stroke="${ps[k].color}" stroke-width="2.2" stroke-linejoin="round" points="${s.map((v, i) => v == null ? '' : `${xx(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean).join(' ')}"/>` : '').join('')}</svg>
  <div class="md-leg">${ps.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)} <b>${p.x.body.kg ?? '–'}kg</b> ${chg(p.x.w30, n)}</span>`).join('')}</div>`;
}
const head = (days, n) => `<div class="md-tr"><span></span><span class="md-cells" style="grid-template-columns:repeat(${n},1fr)">${days.slice(-n).map((d, i) => `<span class="md-hd">${n === 7 ? WD[new Date(`${d}T12:00:00`).getDay()] : (i % 5 === 4 || i === n - 1) ? Number(d.slice(8)) : ''}</span>`).join('')}</span></div>`;
function compare(ps, tab, n, days){
  const by = k => ps.filter(p => !p.x.lock[k]);
  const body = tab === 'body' ? (by('body').length ? weightChart(by('body'), n) : off('이 방은 체중을 공유하지 않아요'))
    : tab === 'meal' ? (by('meal').length ? `<div class="md-tbl">${head(days, n)}${by('meal').map(p => `<div class="md-tr"><span>${esc(p.name)}</span><span class="md-cells" style="grid-template-columns:repeat(${n},1fr)">${p.x.s30.slice(-n).map(v => `<s class="${scoreTone(v)}">${n === 7 && v != null ? v : ''}</s>`).join('')}</span></div>`).join('')}</div>` : off('이 방은 식단을 공유하지 않아요'))
    : (by('work').length ? `<div class="md-tbl">${head(days, n)}${by('work').map(p => `<div class="md-tr"><span>${esc(p.name)}</span><span class="md-cells" style="grid-template-columns:repeat(${n},1fr)">${p.x.k30.slice(-n).map((v, i, a) => `<s class="${workTone(v, i === a.length - 1)}"></s>`).join('')}</span></div>`).join('')}</div>` : off('이 방은 운동을 공유하지 않아요'));
  return `<div class="md-sec"><div class="md-stabs" role="tablist">${[['body', '체중'], ['meal', '식단'], ['work', '운동']].map(([k, l]) => `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-mate-dtab="${k}">${l}</button>`).join('')}</div>${body}</div>`;
}
// members: [{uid, name, color, share}] / opts: {today, n:7|30, tab, open}
export function mateDashHTML(members, {today, n = 7, tab = 'body', open = ''} = {}){
  const ps = members.map(m => ({...m, x: normalizeShare(m.share || {}, today), open: m.uid === open}));
  const days = ps[0]?.x.days || [];
  const cards = ps.map(p => p.open ? `<div class="md-open">${card(p, n, today, true)}${detail(p, today)}</div>` : card(p, n, today)).join('');
  return `<div class="md">
   <div class="md-bar"><span class="md-pers" role="group" aria-label="기간">${[7, 30].map(k => `<button type="button" class="${n === k ? 'on' : ''}" aria-pressed="${n === k}" data-mate-dn="${k}">${k}일</button>`).join('')}</span></div>
   <div class="md-grid">${cards || '<p class="hint">불러오는 중…</p>'}</div>
   ${ps.length ? compare(ps, tab, n, days) : ''}</div>`;
}
