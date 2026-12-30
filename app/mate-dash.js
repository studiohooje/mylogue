// 2026-11-29 대표님(목업 3차 확정): 메이트 방 '대시보드' — 한눈에(멤버 카드) → 모아 보기(체중·식단·운동) → 누르면 자세히.
// 방에서 공개한 종류만 보인다(안 한 종류는 회색 + 이유 한 줄). 운동은 했다·안 했다·의도적 휴식(·장기 휴식)만, 점수·순위 없음.
// 이 파일은 app.js를 import하지 않는다.
import {faceHTML} from './profile.js';
import {tagHTML} from './mate-cloud.js';
import {anatomySvg} from './exercise-ui.js';
import {kg1} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const r1 = v => Math.round(v * 10) / 10;
const pad = n => String(n).padStart(2, '0');
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
import {parseTone, parseLegendHTML} from './diet-trends.js';
const WD = '일월화수목금토';
export const COLORS = ['#8ce4e0', '#f2a98a', '#72a8ff', '#f5c84b', '#c9b8ff', '#6fd6a0', '#ff7d8c', '#9fd2ee', '#d4a6dc', '#ffb86b', '#7fd1ff', '#b8e986'];
// 2026-12-21 대표님: 식단 점수 칸도 Warcraft Logs 등급 색(식단 흐름 점수 숫자와 같은 구간)
export const scoreTone = v => v == null ? '' : typeof v === 'string' ? ({o: 'so', f: 'sf', p: 'sp', c: 'sc'})[v] || '' : `s-${parseTone(v)}`;
// 운동 칸: 했다 / 의도적 휴식 / 장기 휴식 / 지난 날인데 기록 없음(가장 낮은 색) / 오늘 아직
export const workTone = (s, isToday) => s === 'w' ? 'w' : s === 'r' ? 'rs' : s === 'l' ? 'lr' : ''; // 5.13.39 안 한 날은 빨강 대신 빈칸(점수 말고 칭찬)

// 옛 버전 요약(30일 칸 없음)도 읽히게 맞춘다
/* 6.10.6 대표님: 대시보드 기준 날짜 — 메이트 요약(오늘로 끝나는 30일)을 고른 날로 끝나게 옮긴다. 30일보다 이전·앞날은 빈칸, 그날 값을 모르는 칸(끼니 목록·부위 부하·예정)은 비움 */
export function shiftShare(sh, today, base){
  const g = Math.round((new Date(`${base}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
  if(!sh || !g) return sh;
  const sl = a => Array.isArray(a) ? Array.from({length: 30}, (_, i) => a[i + g] ?? null) : a, days = Array.from({length: 30}, (_, i) => addDays(base, i - 29));
  const out = {...sh}, b = sh.body, m = sh.meal, w = sh.work;
  if(b && !b.locked && !b.empty){ const w30 = sl(b.w30 || []), i = w30.findLastIndex(v => v != null); out.body = {...b, w30, trend: undefined, kg: i < 0 ? null : w30[i], date: i < 0 ? '' : days[i], list: (b.list || []).filter(x => x.date <= base)}; }
  if(m && !m.locked && !m.empty){ const k = (m.days || []).find(x => x.date === base)?.kcal; out.meal = {...m, d30: sl(m.d30), date: base, kcal: k ?? null, macros: {}, plan: null, meals: []}; }
  if(w && !w.locked && !w.empty){ const d30 = sl(w.d30 || days.map(() => '')); out.work = {...w, d30, date: base, days: [], sessions: (w.sessions || []).filter(x => x.date <= base), next: [], m7: []}; }
  return out;
}
export function normalizeShare(sh = {}, today){
  const days = Array.from({length: 30}, (_, i) => addDays(today, i - 29));
  const b = sh.body || {}, m = sh.meal || {}, w = sh.work || {};
  const w30 = Array.isArray(b.w30) ? b.w30 : (() => { const a = Array(30).fill(null), t = b.trend || []; t.forEach((v, i) => { a[30 - t.length + i] = v; }); return a; })();
  const s30 = Array.isArray(m.d30) ? m.d30 : Array(30).fill(null);
  const k30 = Array.isArray(w.d30) ? w.d30 : days.map(d => { const x = (w.days || []).find(y => y.date === d), ss = (w.sessions || []).filter(y => y.date === d); /* 예전 요약: 유산소만 한 날은 부위가 비어 '쉼'으로 적혔음 → 그날 운동 기록이 있으면 한 날 */ return ss.some(y => y.title !== '의도적 휴식') ? 'w' : ss.some(y => y.title === '의도적 휴식') ? 'r' : x && !x.rest ? 'w' : ''; });
  return {days, body: b, meal: m, work: w, w30, s30, k30, lock: {body: !!b.locked, meal: !!m.locked, work: !!w.locked}, empty: {body: !!b.empty, meal: !!m.empty, work: !!w.empty}};
}
const chg = (w, n) => { const a = w.slice(-n).filter(v => v != null); if(a.length < 2) return ''; const d = r1(a[a.length - 1] - a[0]); return `<em class="${d < 0 ? 'dn' : d > 0 ? 'up' : ''}">${d < 0 ? '▼' : d > 0 ? '▲' : ''}${kg1(Math.abs(d))}</em>`; };
const ini = n => String(n || '·').slice(0, 1).toUpperCase(); // 5.13.39 대화 칸과 같은 첫 글자
const off = t => `<p class="md-off">${t}</p>`;
// 먹은 양은 진하게, 먹을 예정인 양은 이어서 흐리게(목표 넘으면 막대 끝까지)
const seg = (eat, plan, goal, c) => { const a = goal ? Math.min(100, eat / goal * 100) : 0, b = goal ? Math.min(100 - a, (plan || 0) / goal * 100) : 0; return `<b style="width:${a}%;background:${c}"></b>${b > 0 ? `<b class="pl" style="left:${a}%;width:${b}%;background:${c}"></b>` : ''}`; };
const mbars = m => `<span class="md-mb">${[['carbs', '#f5c84b'], ['protein', '#6fd6a0'], ['fat', '#ff7d8c']].map(([k, c]) => `<span>${seg(m.macros?.[k] || 0, m.plan?.[k], m.goals?.[k], c)}</span>`).join('')}</span>`;
const kbar = m => `<span class="md-kb">${seg(m.kcal || 0, m.plan?.kcal, m.goal, '#59cfe6')}</span>`;
const strip = (arr, f) => `<span class="md-dt">${arr.map(f).join('')}</span>`;

/* 5.18.11 대표님: '내일' 한 칸 → 1일 뒤·2일 뒤·3일 뒤 세 칸, 칸마다 예정 운동 + 약속(🍺) 한 줄씩. 카드는 하루 3개까지, 펼친 창은 전부 */
const WDS = ['일', '월', '화', '수', '목', '금', '토'];
/* 7.0.0 대표님: 카드 칸에 부위가 1~2개면 그대로, 3개면 글자를 줄여서라도 다 넣고, 4개부터는 두 개 + '…'(펼친 창엔 전부) */
export function partFit(t, card = true){
  const ps = String(t || '').split('·');
  if(!card || ps.length <= 2) return {text: t, cls: ''};
  const text = ps.length === 3 ? t : `${ps.slice(0, 2).join('·')}…`;
  // 글자 폭 어림(em): 한글 1, 가운뎃점 0.35, 줄임표 1 → CSS가 칸 폭에 맞춰 글자 크기를 정함
  const em = [...text].reduce((a, c) => a + (c === '·' ? .35 : c === '…' ? 1 : /[\u3131-\uD79D]/.test(c) ? 1 : .6), 0);
  return {text, cls: 'fit', em: +em.toFixed(2)};
}
const partChip = (x, card) => { const f = partFit(x.t, card); return `<span class="u ${x.k === 'r' ? 'r' : x.k === 'x' ? 'x' : ''} ${f.cls}"${f.em ? ` style="--em:${f.em}"` : ''}${f.text !== x.t ? ` title="${esc(x.t)}"` : ''}>${esc(f.text)}</span>`; };
function upcoming(next = [], max = 99, wd = false){
  const ds = next.slice(0, 3);
  if(!ds.some(x => x.t || (x.ev || []).length)) return '';
  return `<span class="md-up">${ds.map((x, i) => { const items = [...(x.t ? [partChip(x, max < 99)] : []), ...(x.ev || []).map(e => `<span class="u e"><span class="n">${esc(e.t)}</span>${e.a ? '<span class="b">🍺</span>' : ''}</span>`)];
    return `<span class="c"><span class="d">${i + 1}일 뒤${wd && x.date ? ` · ${WDS[new Date(`${x.date}T12:00:00`).getDay()]}` : ''}</span>${items.slice(0, max).join('')}</span>`; }).join('')}</span>`;
}
function card(p, n, today, headOnly = false){
  const x = p.x, kg = x.body.kg, tw = x.k30.slice(-7), ts = x.s30.slice(-7);
  const stamps = [!x.lock.body && x.body.date === today, !x.lock.meal && (x.meal.date === today && (x.meal.kcal || 0) > 0), !x.lock.work && ['w', 'r'].includes(x.k30[29])];
  return `<button type="button" class="md-c${p.open ? ' on' : ''}" data-mate-dopen="${esc(p.uid)}" aria-expanded="${!!p.open}">
  <span class="md-ch"><span class="md-av" style="background:${p.color}">${faceHTML(p.face, p.name)}</span><b>${esc(p.nick || p.name)}${tagHTML(p.tag)}</b><span class="md-sts" aria-label="오늘 기록">${stamps.map(v => `<i class="${v ? 'on' : ''}"></i>`).join('')}</span></span>
  ${headOnly ? '' : `${x.lock.body ? off('체중 비공개') : kg == null ? off('체중 기록 없음') : `<span class="md-kg"><strong>${kg1(kg)}<small>kg</small></strong>${chg(x.w30, n)}</span>`}
  ${x.lock.meal ? off('식단 비공개') : `<span class="md-food"><span class="md-kc"><b>${x.meal.kcal == null ? '–' : x.meal.kcal.toLocaleString()}</b>${x.meal.goal ? ` / ${x.meal.goal.toLocaleString()}` : ''}kcal</span>${kbar(x.meal)}${mbars(x.meal)}</span>`}
  <span class="md-strips">${x.lock.meal ? '' : `<span class="md-lb">식단${strip(ts, v => `<s class="${scoreTone(v)}"></s>`)}</span>`}${x.lock.work ? off('운동 비공개') : `<span class="md-lb">운동${strip(tw, (v, i) => `<s class="${workTone(v, i === 6)}"></s>`)}</span>${upcoming(x.work.next, 3)}`}</span>`}
  </button>`;
}
function detail(p, today, now = today){
  const x = p.x, w = x.w30.filter(v => v != null), W = 300, H = 56, mn = Math.min(...w), mx = Math.max(...w);
  const pts = x.w30.map((v, i) => v == null ? '' : `${(i / 29 * W).toFixed(1)},${(4 + (mx - v) / ((mx - mn) || 1) * (H - 8)).toFixed(1)}`).filter(Boolean).join(' ');
  const s0 = x.work.sessions?.[0], loads = (x.work.m7 || []).map(v => Array.isArray(v) ? {muscleId: v[0], score: v[1]} : {muscleId: v.m, score: v.s});
  const bar = (t, k, c) => `<span class="md-br"><b style="color:${c}">${t}</b><span><b style="width:${x.meal.goals?.[k] ? Math.min(100, (x.meal.macros?.[k] || 0) / x.meal.goals[k] * 100) : 0}%;background:${c}"></b></span><em>${Math.round(x.meal.macros?.[k] || 0)}${x.meal.goals?.[k] ? ` / ${Math.round(x.meal.goals[k])}` : ''}</em></span>`;
  return `<div class="md-det" role="region" aria-label="${esc(p.name)} 자세히">
   <div class="md-two">${x.lock.body ? off('체중 비공개') : `<div><span class="md-kg"><strong>${x.body.kg == null ? '–' : kg1(x.body.kg)}<small>kg</small></strong>${chg(x.w30, 30)}<small class="md-per">30일</small></span>${w.length > 1 ? `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${p.color}" stroke-width="2" points="${pts}"/></svg>` : ''}</div>`}
   ${x.lock.meal ? off('식단 비공개') : `<div><span class="md-kc"><b>${(x.meal.kcal || 0).toLocaleString()}</b>${x.meal.goal ? ` / ${x.meal.goal.toLocaleString()}` : ''}kcal</span><span class="md-brs"><span class="md-br"><b style="color:#59cfe6">칼</b><span><b style="width:${x.meal.goal ? Math.min(100, (x.meal.kcal || 0) / x.meal.goal * 100) : 0}%;background:#59cfe6"></b></span><em>${Math.round((x.meal.kcal || 0) / ((x.meal.goal || 1)) * 100)}%</em></span>${bar('탄', 'carbs', '#f5c84b')}${bar('단', 'protein', '#6fd6a0')}${bar('지', 'fat', '#ff7d8c')}</span></div>`}</div>
   ${x.lock.meal || !(x.meal.meals || []).length ? '' : `<h4>${today === now ? '오늘' : '그날'} 먹은 것</h4><div class="md-ml">${mealRowsHTML(x.meal.meals)}</div>`}
   ${x.lock.work || !s0 ? '' : `<h4>최근 운동 <small>${esc(s0.date.slice(5).replace('-', '/'))} · ${esc(s0.title)}</small></h4><div class="md-two"><div class="md-ml">${s0.items.map(i => `<div><span>${esc(i.name)}</span><em>${i.sets != null ? `${i.sets}세트` : i.min ? `${i.min}분` : ''}</em></div>`).join('')}</div>${loads.length ? `<div class="md-fig">${anatomySvg([], [], {side: 'front', mode: 'load', loads, key: `md-${p.uid}-f`})}${anatomySvg([], [], {side: 'back', mode: 'load', loads, key: `md-${p.uid}-b`})}</div>` : ''}</div>`}
   ${x.lock.work ? '' : (u => u ? `<h4>다가오는 일정</h4>${u.replace('class="md-up"', 'class="md-up full"')}` : '')(upcoming(x.work.next, 99, true))}
  </div>`;
}
// 2026-11-29 대표님(시안 D 확정): 부드러운 곡선 + kg 눈금·날짜(요일) + 점, '변화|체중' 눌러 바꾸기(마지막 고른 것 기억)
const smooth = pts => pts.length < 2 ? '' : pts.slice(1).reduce((d, [x1, y1], i) => { const [x0, y0] = pts[i], cx = ((x0 + x1) / 2).toFixed(1); return `${d} C${cx},${y0.toFixed(1)} ${cx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }, `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`);
function weightChart(ps, n, days, mode = 'change'){
  const abs = mode === 'abs', ser = ps.map(p => { const a = p.x.w30.slice(-n), b0 = a.find(v => v != null); return b0 == null ? [] : a.map(v => v == null ? null : abs ? v : v - b0); });
  const all = ser.flat().filter(v => v != null); if(!all.length) return off('아직 체중 기록이 없어요');
  const st = abs ? 5 : (Math.max(...all, 1) - Math.min(...all, -1) > 4 ? 2 : 1), lo = Math.floor(Math.min(...all, abs ? Infinity : -1) / st) * st, hi = Math.ceil(Math.max(...all, abs ? -Infinity : 1) / st) * st || st;
  const W = 340, H = 220, L = 40, R = 8, T = 20, B = 40, y = v => T + (hi - v) / ((hi - lo) || 1) * (H - T - B), x = i => L + i / (n - 1) * (W - L - R), ticks = [];
  for(let t = lo; t <= hi; t += st) ticks.push(t);
  const ds = days.slice(-n), lab = (d, i) => n === 7 ? `<text x="${x(i)}" y="${H - B + 17}" font-size="11" fill="#9fb0c8" text-anchor="middle">${Number(d.slice(8))}</text><text x="${x(i)}" y="${H - B + 31}" font-size="10" fill="#6f7f98" text-anchor="middle">${WD[new Date(`${d}T12:00:00`).getDay()]}</text>` : (i % 5 === 4 || i === n - 1) ? `<text x="${x(i)}" y="${H - B + 17}" font-size="11" fill="#9fb0c8" text-anchor="${i === n - 1 ? 'end' : 'middle'}">${Number(d.slice(5, 7))}/${Number(d.slice(8))}</text>` : '';
  const lines = ser.map((s, k) => { const pts = s.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean); if(!pts.length) return ''; const d = smooth(pts), c = ps[k].color, lp = pts[pts.length - 1];
    return `${d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="7" opacity=".28" filter="url(#md-glw)"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.4"/>` : ''}${n === 7 ? pts.map(q => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="2.8" fill="#141c2b" stroke="${c}" stroke-width="1.6"/>`).join('') : `<circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="3.2" fill="${c}"/>`}`; }).join('');
  return `<svg class="md-wchart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${n}일 ${abs ? '체중' : '체중 변화'}"><defs><filter id="md-glw" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3"/></filter></defs><text x="${L - 6}" y="10" font-size="10" fill="#6f7f98" text-anchor="end">kg</text>${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="${!abs && t === 0 ? '#ffffff40' : '#ffffff12'}"${!abs && t === 0 ? ' stroke-dasharray="3 4"' : ''}/><text x="${L - 6}" y="${(y(t) + 4).toFixed(1)}" font-size="11" fill="${!abs && t === 0 ? '#cfe3f1' : '#7f8eab'}" text-anchor="end">${abs ? kg1(t) : t === 0 ? '0' : `${t > 0 ? '+' : '−'}${kg1(Math.abs(t))}`}</text>`).join('')}<line x1="${L}" x2="${L}" y1="${T - 6}" y2="${H - B}" stroke="#ffffff1a"/>${lines}${ds.map(lab).join('')}</svg>
  <div class="md-leg">${ps.map(p => `<span><i style="background:${p.color}"></i>${esc(p.name)} <b>${p.x.body.kg == null ? '–' : kg1(p.x.body.kg)}kg</b> ${chg(p.x.w30, n)}</span>`).join('')}</div>`;
}
const head = (days, n) => `<div class="md-tr"><span></span><span class="md-cells" style="grid-template-columns:repeat(${n},1fr)">${days.slice(-n).map((d, i) => `<span class="md-hd">${n === 7 ? WD[new Date(`${d}T12:00:00`).getDay()] : (i % 5 === 4 || i === n - 1) ? Number(d.slice(8)) : ''}</span>`).join('')}</span></div>`;
// 운동 모아 보기: 지난 n일 + 앞으로 4일 예정(점선, 차례 첫 글자) — 예정을 올린 사람이 있을 때만
function workTable(ps, n, days){
  const fut = ps.some(p => (p.x.work.next || []).some(x => x.t)), m = n + (fut ? 4 : 0), nd = fut ? (ps.find(p => p.x.work.next?.length)?.x.work.next || []).map(x => x.date) : [];
  const hd = `<div class="md-tr"><span></span><span class="md-cells" style="grid-template-columns:repeat(${m},1fr)">${days.slice(-n).map((d, i) => `<span class="md-hd">${n === 7 ? WD[new Date(`${d}T12:00:00`).getDay()] : (i % 5 === 4 || i === n - 1) ? Number(d.slice(8)) : ''}</span>`).join('')}${nd.map(d => `<span class="md-hd nx">${Number(d.slice(8))}</span>`).join('')}</span></div>`;
  return `<div class="md-tbl">${hd}${ps.map(p => `<div class="md-tr"><span>${esc(p.name)}</span><span class="md-cells" style="grid-template-columns:repeat(${m},1fr)">${p.x.k30.slice(-n).map((v, i, a) => `<s class="${workTone(v, i === a.length - 1)}"></s>`).join('')}${fut ? (p.x.work.next || Array(4).fill({})).map(x => `<s class="nx ${x.k || ''}">${x.k === 'p' && n === 7 ? esc(String(x.t).slice(0, 1)) : ''}</s>`).join('') : ''}</span></div>`).join('')}</div>`;
}
function compare(ps, tab, n, days, wmode){
  const by = k => ps.filter(p => !p.x.lock[k]);
  const body = tab === 'body' ? (by('body').length ? weightChart(by('body'), n, days, wmode) : off('이 방은 체중을 공유하지 않아요'))
    : tab === 'meal' ? (by('meal').length ? `<div class="md-tbl p-tip" tabindex="0" aria-label="식단 점수 표 · 눌러서 색 범례 보기">${parseLegendHTML()}${head(days, n)}${by('meal').map(p => `<div class="md-tr"><span>${esc(p.name)}</span><span class="md-cells" style="grid-template-columns:repeat(${n},1fr)">${p.x.s30.slice(-n).map(v => `<s class="${scoreTone(v)}">${n === 7 && v != null ? (typeof v === 'string' ? ({o: '', f: '단식', p: '일부', c: '?'})[v] ?? '' : v) : ''}</s>`).join('')}</span></div>`).join('')}</div>` : off('이 방은 식단을 공유하지 않아요'))
    : (by('work').length ? workTable(by('work'), n, days) : off('이 방은 운동을 공유하지 않아요'));
  return `<div class="md-sec"><div class="md-stabs" role="tablist">${[['body', '체중'], ['meal', '식단'], ['work', '운동']].map(([k, l]) => `<button type="button" role="tab" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}" data-mate-dtab="${k}">${l}</button>`).join('')}${tab === 'body' ? `<span class="md-wm" role="group" aria-label="체중 보기">${[['change', '변화'], ['abs', '체중']].map(([k, l]) => `<button type="button" class="${(wmode || 'change') === k ? 'on' : ''}" aria-pressed="${(wmode || 'change') === k}" data-mate-wmode="${k}">${l}</button>`).join('')}</span>` : ''}</div>${body}</div>`;
}
// members: [{uid, name, color, share}] / opts: {today, n:7|30, tab, open}
export function mateDashHTML(members, {today, n = 7, tab = 'body', open = '', wmode = 'change', bar = '', now = today} = {}){
  const ps = members.map(m => ({...m, x: normalizeShare(m.share || {}, today), open: m.uid === open}));
  const days = ps[0]?.x.days || [];
  /* 2026-12-10 대표님(목업 A 확정): 누른 카드는 제자리, 그 줄 바로 아래에 자세히(다른 사람 자리는 그대로). 한 줄 칸 수가 폭마다 달라(2칸·700~999px 4칸) 두 자리에 그리고 CSS로 하나만 보인다 */
  const oi = ps.findIndex(p => p.open), pan = c => { const end = Math.min(ps.length - 1, Math.floor(oi / c) * c + c - 1); return {end, html: `<div class="md-pan c${c}"><span class="md-nub" style="left:${((oi % c) + 0.5) / c * 100}%"></span>${detail(ps[oi], today, now)}</div>`}; };
  const pans = oi < 0 ? [] : [pan(2), pan(4)];
  const cards = ps.map((p, i) => card(p, n, today) + pans.filter(x => x.end === i).map(x => x.html).join('')).join('');
  return `<div class="md">
   ${bar}<div class="md-bar"><span class="md-pers" role="group" aria-label="기간">${[7, 30].map(k => `<button type="button" class="${n === k ? 'on' : ''}" aria-pressed="${n === k}" data-mate-dn="${k}">${k}일</button>`).join('')}</span></div>
   <div class="md-grid">${cards || '<p class="hint">불러오는 중…</p>'}</div>
   ${ps.length ? compare(ps, /* 5.13.39 고른 탭이 아무도 공유 안 하면 공유하는 첫 탭으로 */ps.some(p => !p.x.lock[tab === 'work' ? 'work' : tab]) ? tab : (['work', 'meal', 'body'].find(k => ps.some(p => !p.x.lock[k])) || tab), n, days, wmode) : ''}</div>`;
}

/* 5.18.8 대표님: 한 끼(같은 시각·끼니)는 한 줄로 — '⋯'를 누르면 음식별로 펼침 */
export function mealRowsHTML(meals = []){
 const g = [];
 for (const m of meals) { const k = `${m.at || ''}|${m.slot || ''}`, last = g.at(-1); if (last && last.k === k) last.items.push(m); else g.push({k, at: m.at, items: [m]}); }
 const kc = ms => ms.some(m => m.kcal != null) ? `${ms.reduce((a, m) => a + (m.kcal || 0), 0).toLocaleString()}kcal` : '';
 return g.slice(0, 8).map(({at, items}) => items.length < 2
  ? `<div><span>${at ? `${esc(at)} ` : ''}${esc(items[0].name)}</span><em>${kc(items)}</em></div>`
  : `<details><summary><span>${at ? `${esc(at)} ` : ''}${esc(items[0].name)} 외 ${items.length - 1}개</span><em>${kc(items)}</em><b class="md-more" aria-label="세부 보기">⋯</b></summary>${items.map(m => `<div class="md-sub"><span>${esc(m.name)}</span><em>${kc([m])}</em></div>`).join('')}</details>`).join('');
}
