// 5.4.7 한 달 리캡(대표님 확정 3+4안): 위 = 헤일로로 그린 실존 별자리, 아래 = 몸 · 운동 · 식단 + 이달의 업적 · 마일스톤.
// 점수·등급은 사용자에게 보이지 않는다(별자리로만). 칭찬만, 숫자는 그달 기록으로만 계산.
// 이 모듈은 app.js를 import하지 않는다.
import {TIERS, STARS, haloSky} from './recap-stars.js';
import {dayRecords} from './halo.js';
import {prefsOf} from './prefs.js';
import {workoutTotals} from './domain.js';
import {dayScore, dayStatus} from './diet-trends.js';
import {tracksOn} from './rest-rules.js';
import {kg1,volTxt} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)
export const GOOD_SCORE = 75;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const p2 = n => String(n).padStart(2, '0');
const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const n1 = v => kg1(v);
const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + n1(Math.abs(v));
const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const pace = (km, min) => { if(!(km > 0 && min > 0)) return null; const s = Math.round(min * 60 / km); return {sec: s, text: `${Math.floor(s / 60)}:${p2(s % 60)}`}; };
const isCardio = e => e.kind === 'cardio' || e.part === '유산소';
const isPilates = e => e.part === '필라테스' || /필라테스/.test(e.name || '');
const doneSets = e => (e.sets || []).filter(s => s.completed !== false);
const exKey = e => e.exerciseId || e.name;
const real = w => !w.planned && !w.rest;

// 내부 점수(0~100): 운동 50 + 식단 50 → 같은 구간 안 1·2·3등급(보이지 않음)
export function monthScore({workoutDays = 0, prCount = 0, recordDays = 1, calorieOkDays = 0, proteinOkDays = 0} = {}){
  const r = (a, b) => Math.max(0, Math.min(1, b ? a / b : 0));
  return Math.round(r(workoutDays, 16) * 30 + r(prCount, 5) * 20 + r(calorieOkDays, recordDays) * 30 + r(proteinOkDays, recordDays) * 20);
}
export function pickStar(halos, facts){
  if(!(halos >= 1)) return null;
  const t = halos >= 26 ? 4 : halos >= 21 ? 3 : halos >= 16 ? 2 : halos >= 11 ? 1 : 0, s = monthScore(facts);
  return TIERS[t].ids[s >= 70 ? 0 : s >= 45 ? 1 : 2];
}

export function buildRecap(db, today){
  const ym = today.slice(0, 7), endDay = lastDay(ym), todayDay = Number(today.slice(8, 10)), days = [];
  for(let d = 1; d <= todayDay; d++) days.push(`${ym}-${p2(d)}`);
  const inMonth = x => String(x.date || '').startsWith(ym) && x.date <= today;
  const tracks = prefsOf(db).tracks || ['workout', 'meal', 'body'];
  // 헤일로: 고른 기록을 모두 채운 날
  let halos = 0, streak = 0, best = 0; const streakDays = {};
  for(const d of days){ const kinds = new Set(dayRecords(db, d).map(r => r.kind)); if(tracksOn(db, d, tracks).every(k => kinds.has(k))){ halos++; streak++; best = Math.max(best, streak); if([7, 15, 21].includes(streak) && !streakDays[streak]) streakDays[streak] = d; } else streak = 0; }
  // 운동
  const ws = (db.workouts || []).filter(w => inMonth(w) && real(w)).sort((a, b) => a.date.localeCompare(b.date));
  const before = (db.workouts || []).filter(w => real(w) && String(w.date) < `${ym}-01`);
  let sets = 0, volume = 0, pilMin = 0; const weeks = [0, 0, 0, 0, 0];
  for(const w of ws){ const t = workoutTotals(w); sets += t.sets; volume += t.volume; weeks[Math.min(4, Math.floor((Number(w.date.slice(8, 10)) - 1) / 7))] += t.volume; for(const e of w.exercises || []) if(isPilates(e)) pilMin += Number(e.durationMin) || 0; }
  const workoutDays = new Set(ws.map(w => w.date)).size, restDays = (db.workouts || []).filter(w => inMonth(w) && w.rest).length;
  const prevMax = new Map(); for(const w of before) for(const e of w.exercises || []){ if(isCardio(e) || isPilates(e)) continue; const m = Math.max(0, ...doneSets(e).map(s => Number(s.weight) || 0)); if(m > 0) prevMax.set(exKey(e), Math.max(prevMax.get(exKey(e)) || 0, m)); }
  const ex = new Map();
  for(const w of ws) for(const e of w.exercises || []){
    if(isCardio(e) || isPilates(e)) continue;
    const m = Math.max(0, ...doneSets(e).map(s => Number(s.weight) || 0)); if(!(m > 0)) continue;
    const k = exKey(e), x = ex.get(k) || {name: e.name, first: m, last: m, max: m, maxDate: w.date};
    x.last = m; if(m > x.max){ x.max = m; x.maxDate = w.date; } ex.set(k, x);
  }
  const growth = [...ex.values()].filter(x => x.last > x.first).map(x => ({...x, pct: Math.round((x.last - x.first) / x.first * 100)})).sort((a, b) => b.pct - a.pct).slice(0, 6);
  const prs = [...ex.entries()].map(([k, x]) => ({...x, prev: prevMax.get(k) || 0})).filter(x => x.prev ? x.max > x.prev : x.max > x.first).map(x => ({...x, gain: x.max - (x.prev || x.first)})).sort((a, b) => b.gain - a.gain);
  // 러닝 페이스
  const runs = []; for(const w of ws) for(const e of w.exercises || []) if(isCardio(e)){ const p = pace(Number(e.distanceKm), Number(e.durationMin)); if(p) runs.push({date: w.date, km: Number(e.distanceKm), min: Number(e.durationMin), ...p}); }
  const bestRun = runs.slice().sort((a, b) => a.sec - b.sec)[0] || null, firstRun = runs[0] || null;
  // 몸
  const scale = (db.body || []).filter(b => inMonth(b) && Number(b.weight) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const w0 = scale[0], w1 = scale.at(-1), wMin = scale.slice().sort((a, b) => a.weight - b.weight)[0];
  const inb = (db.body || []).filter(b => inMonth(b) && (Number(b.bodyFatPct) > 0 || Number(b.skeletalMuscle) > 0)).sort((a, b) => a.date.localeCompare(b.date));
  const fat = inb.filter(b => Number(b.bodyFatPct) > 0), mus = inb.filter(b => Number(b.skeletalMuscle) > 0);
  // 식단
  const s = db.settings || {}, kGoal = Number(s.calorieGoal) || 0, pGoal = Number(s.proteinGoal) || 0, byDay = new Map(); let foods = 0; const groups = new Set();
  for(const m of (db.meals || [])){ if(!inMonth(m) || m.planned) continue; foods++; groups.add(m.mealGroupId || `${m.date}|${m.slot}`); const d = byDay.get(m.date) || {k: 0, p: 0, c: 0, f: 0}; d.k += Number(m.calories) || 0; d.p += Number(m.protein) || 0; d.c += Number(m.carbs) || 0; d.f += Number(m.fat) || 0; byDay.set(m.date, d); }
  // 2026-11-27 대표님: 파랑·주황은 칼로리 1kcal 초과가 아니라 식단 점수(칼로리·단백질·탄수·지방 100점)로 넉넉하게 — 75점('좋아요') 이상이면 파랑. 점수를 못 내면(목표 없음) 목표 칼로리 +10%까지 파랑
  const goodDay = (x, date) => { const st = dayStatus(db, date); if(st.k === 'fasting' || st.k === 'pfast' || st.k === 'partial') return null; /* 5.13.12 단식·일부만은 좋은 날도 나쁜 날도 아님 */ const sc = st.score?.total; /* 5.11.0 그날 고정된 기준으로 */ return sc != null ? sc >= GOOD_SCORE : !kGoal || x.k <= kGoal * 1.1; };
  const mealDays = byDay.size, kcalOk = [...byDay.entries()].filter(([date, d]) => d.k > 0 && goodDay(d, date)).length, pOk = pGoal ? [...byDay.values()].filter(d => d.p >= pGoal).length : 0;
  const maxP = [...byDay.entries()].sort((a, b) => b[1].p - a[1].p)[0];
  const dietDots = days.map(d => { const x = byDay.get(d), g = x ? goodDay(x, d) : null; return !x || g === null ? 'none' : g ? 'ok' : 'over'; });
  // 마일스톤(날짜순, 그달 처음 해낸 것 · 가장 높이 간 것)
  const ms = [];
  const firstOf = (test, label, sub) => { const hadBefore = before.some(w => (w.exercises || []).some(test)); if(hadBefore) return; const w = ws.find(w => (w.exercises || []).some(test)); if(w) ms.push({date: w.date, title: label, sub}); };
  firstOf(isCardio, '첫 유산소 기록', firstRun ? `${n1(firstRun.km)}km · ${firstRun.min}분` : '');
  firstOf(isPilates, '첫 필라테스', '');
  if(streakDays[7]) ms.push({date: streakDays[7], title: '헤일로 7일 연속', sub: '일주일 내내 빠짐없이'});
  if(streakDays[15]) ms.push({date: streakDays[15], title: '보름 연속 헤일로', sub: '반달 동안 하루도 안 빠졌어요'});
  if(prs[0]) ms.push({date: prs[0].maxDate, title: `${prs[0].name} ${n1(prs[0].max)}kg`, sub: '이달 가장 크게 늘어난 무게'});
  if(bestRun && runs.length > 1 && bestRun.sec < firstRun.sec) ms.push({date: bestRun.date, title: `가장 빠른 러닝 ${bestRun.text}/km`, sub: `${n1(bestRun.km)}km`});
  if(wMin && w0 && wMin.weight < w0.weight) ms.push({date: wMin.date, title: `가장 가벼운 날 ${n1(wMin.weight)}kg`, sub: `${md(w0.date)}보다 ${sign(wMin.weight - w0.weight)}kg`});
  ms.sort((a, b) => a.date.localeCompare(b.date));
  const facts = {workoutDays, prCount: prs.length, recordDays: Math.max(1, mealDays), calorieOkDays: kcalOk, proteinOkDays: pOk};
  return {ym, month: Number(ym.slice(5, 7)), endDay, todayDay, done: todayDay >= endDay, days, halos, bestStreak: best, star: pickStar(halos, facts),
    workoutDays, restDays, sets, volume, weeks: weeks.slice(0, Math.ceil(todayDay / 7)), growth, prs: prs.slice(0, 6), pilMin, bestRun, firstRun,
    weight: w0 && w1 ? {from: w0.weight, to: w1.weight, series: scale.map(b => b.weight)} : null, wMin,
    fat: fat.length > 1 ? {from: fat[0].bodyFatPct, to: fat.at(-1).bodyFatPct} : null, mus: mus.length > 1 ? {from: mus[0].skeletalMuscle, to: mus.at(-1).skeletalMuscle} : null,
    foods, meals: groups.size, mealDays, kGoal, kcalOk, pGoal, pOk, maxP: maxP ? {date: maxP[0], p: Math.round(maxP[1].p)} : null, dietDots, milestones: ms.slice(-6)};
}

const spark = vals => { if(vals.length < 2) return ''; const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1; return `<svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true"><polyline points="${vals.map((v, i) => `${Math.round(i / (vals.length - 1) * 200)},${Math.round(6 + (hi - v) / r * 38)}`).join(' ')}" fill="none" stroke="#8ce4e0" stroke-width="2"/></svg>`; };

export function recapHTML(r){
  if(!r) return '';
  const tons = volTxt;
  const c = r.star ? STARS[r.star] : null;
  const top = c ? `<div class="mr-top"><div class="mr-sky">${haloSky(r.star, {halos: r.halos, w: 176, h: 176, pad: 10})}</div><div>${r.done ? '' : `<small>${r.month}월 ${r.endDay}일(말일)에 완성돼요 · 지금까지 ${r.todayDay}일</small>`}<h3>${esc(c.ko)}${r.done ? '를<br><em>완성했어요</em>' : '를<br><em>그리는 중이에요</em>'}</h3><p>${esc(c.story)}<i class="i-tip" tabindex="0" title="별 하나 = 헤일로 하나. 헤일로는 고른 기록(몸·식사·운동)을 그날 모두 남긴 날이에요.">ⓘ</i></p></div></div>`
    : `<div class="mr-top mr-empty"><p>헤일로를 하나 채우면 이달의 첫 별이 떠요.<i class="i-tip" tabindex="0" title="헤일로는 고른 기록(몸·식사·운동)을 그날 모두 남긴 날이에요. 홈 위쪽 고리가 다 채워지면 하나예요.">ⓘ</i></p></div>`;
  const fat = r.fat && r.fat.to !== r.fat.from ? r.fat : null, mus = r.mus && r.mus.to !== r.mus.from ? r.mus : null;/* 5.13.55 변화 없는 인바디(한 번 잰 달)는 '0' 대신 안 보임 */
  const body = r.weight ? `<div class="mr-card"><h4>몸 <span>${r.fat || r.mus ? '체중 · 인바디' : '체중'}</span></h4><div class="mr-row"><div class="mr-kpi">${(r.weight.series || []).filter(v => v != null).length < 2 /* 5.13.55 전수검사: 한 번 잰 달은 '0kg 78.2→78.2' 대신 그 값만 */ ? `<b>${n1(r.weight.to)}<small>kg</small></b>` : `<b>${sign(r.weight.to - r.weight.from)}<small>kg</small></b><small>${n1(r.weight.from)}<i class="mr-ar">→</i>${n1(r.weight.to)}kg</small>`}</div>${spark(r.weight.series)}</div>${fat || mus ? `<p>${fat ? `체지방률 <b>${sign(fat.to - fat.from)}%p</b>` : ''}${fat && mus ? ', ' : ''}${mus ? `골격근 <b>${sign(mus.to - mus.from)}kg</b>` : ''}</p>` : ''}</div>` : '';
  const maxW = Math.max(1, ...r.weeks);
  const work = r.workoutDays ? `<div class="mr-card"><h4>운동 <span>${r.workoutDays}번 · ${r.sets}세트 · ${tons(r.volume)}</span></h4>${r.growth.length ? `<div class="mr-bars">${r.growth.map(g => `<div class="mr-g"><span class="mr-gn">${esc(g.name)}</span><span class="mr-gt"><i style="width:${Math.max(12, Math.round(g.pct / r.growth[0].pct * 100))}%"></i></span><span class="mr-gp">+${g.pct}%</span></div>`).join('')}</div>` : ''}${r.weeks.length > 1 ? `<div class="mr-wv">${r.weeks.map((v, i) => `<div><b>${tons(v)}</b><i style="height:${Math.max(4, Math.round(v / maxW * 48))}px"></i>${i + 1}주</div>`).join('')}</div>` : ''}<p>${[r.bestRun && r.firstRun && r.bestRun.sec < r.firstRun.sec ? `러닝 페이스 <b>${r.firstRun.text}<i class="mr-ar">→</i>${r.bestRun.text}/km</b>` : '', r.pilMin ? `필라테스 <b>${r.pilMin}분</b>` : '', r.restDays ? `쉬어 준 날 <b>${r.restDays}일</b>` : ''].filter(Boolean).join(', ') || '꾸준히 움직였어요.'}</p></div>` : '';
  const diet = r.mealDays ? `<div class="mr-card"><h4>식단 <span>${r.foods}개 음식 · ${r.meals}끼</span></h4><div class="mr-dots">${r.dietDots.map(x => `<i class="${x}"></i>`).join('')}</div><p>${r.kGoal ? `${r.mealDays}일 중 <b>${r.kcalOk}일</b> 잘 맞춰 먹은 날.` : `${r.mealDays}일 식사를 남겼어요.`}${r.maxP ? ` 단백질은 ${md(r.maxP.date)}에 <b>${r.maxP.p}g</b>으로 이달 최고.` : ''}</p></div>` : '';
  const prs = r.prs.length ? `<section class="mr-ach"><h4>이달의 업적</h4><div class="mr-pr">${r.prs.map(x => `<div><i aria-hidden="true">🥇</i><span><b>${esc(x.name)} ${n1(x.max)}kg</b><small>${md(x.maxDate)}</small></span><strong>+${n1(x.gain)}kg<span>${x.prev ? '이전 최고보다' : '이달 처음보다'}</span></strong></div>`).join('')}${r.bestRun ? `<div><i aria-hidden="true">🏃</i><span><b>${n1(r.bestRun.km)}km · ${r.bestRun.min}분</b><small>${md(r.bestRun.date)} · 가장 빠른 러닝</small></span><strong>${r.bestRun.text}<span>/km</span></strong></div>` : ''}</div></section>` : '';
  const ms = r.milestones.length ? `<section class="mr-ach"><h4>이달의 마일스톤</h4><div class="mr-ms">${r.milestones.map(m => `<div><span class="d">${md(m.date)}</span><b>${esc(m.title)}</b>${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</div>`).join('')}</div></section>` : '';
  const end = r.done ? `<p class="mr-end"><b>${r.month}월의 나, 정말 잘했어요.</b></p>` : '';
  return `<section class="section card mr" aria-label="${r.month}월 리캡">${/* 5.13.44 전수검사(4번 중16): 접힌 버튼이 이미 'N월 리캡·별자리·헤일로'라 안쪽 제목 줄은 뺌 */c ? '' : `<div class="mr-head"><b>${r.month}월 리캡</b><span class="mr-due">${r.done ? '완성' : `${r.month}월 ${r.endDay}일(말일)에 완성돼요 · 지금까지 ${r.todayDay}일`}</span></div>`}${top}<div class="mr-cols"><div class="mr-col">${body}${diet}</div><div class="mr-col">${work}</div></div>${prs || ms ? `<div class="mr-cols"><div class="mr-col">${prs}</div><div class="mr-col">${ms}</div></div>` : ''}${end}</section>`;
}

// 2026-11-28 대표님: 분석의 접힌 리캡 버튼 — 별자리 대신 한 달 동안 차오르는 달(말일에 보름달), 제목은 'N월 리캡'이 주인공
export const moonPath = f => { const x = Math.max(0, Math.min(1, f)), rx = Math.abs(22 * (2 * x - 1)).toFixed(1); return `M32 10A22 22 0 0 1 32 54A${rx} 22 0 0 ${x >= .5 ? 1 : 0} 32 10Z`; };
export function recapFoldHTML(r, open){
  const c = r.star ? STARS[r.star] : null;
  const moon = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="mr-mg" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#e9d79a"/></radialGradient><filter id="mr-gl"><feGaussianBlur stdDeviation="3"/></filter></defs><circle cx="32" cy="32" r="22" fill="#f3e3a3" opacity="${(.12 + .25 * r.todayDay / r.endDay).toFixed(2)}" filter="url(#mr-gl)"/><circle cx="32" cy="32" r="22" fill="#2a3158"/><path d="${moonPath(r.todayDay / r.endDay)}" fill="url(#mr-mg)"/></svg>`;
  const line1 = c ? `${esc(c.ko)}${r.done ? ' 완성' : '를 그리는 중'}` : '';
  const line2 = `헤일로 ${r.halos}개`;
  return `<button type="button" class="mr-fold" data-recap-open aria-expanded="${!!open}"><span class="mr-moon">${moon}</span><span class="mr-ft"><b>${r.month}월 리캡</b>${line1 ? `<small>${line1}</small>` : ''}<small class="mr-f2">${line2}</small></span><em>${open ? '접기 ⌃' : '열어 보기 ›'}</em></button>`;
}

// 5.13.38 대표님: 12/1이 되자마자 11월 리캡이 사라졌다 — 지난 달도 보고, 15일 전까지는 지난 달이 메인
const ymOf = d => String(d || '').slice(0, 7);
const shiftYm = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
const recordedYms = db => { const s = new Set(); for(const x of [...(db.meals || []).filter(m => !m.planned), ...(db.workouts || []).filter(w => !w.planned && !w.rest), ...(db.body || [])]) if(x?.date) s.add(ymOf(x.date)); return s; };
// 볼 수 있는 달: 처음 기록한 달 ~ 이번 달
export function recapMonths(db, today){
  const cur = ymOf(today), first = [...recordedYms(db)].filter(x => x <= cur).sort()[0] || cur, out = [];
  for(let ym = first; ym <= cur && out.length < 240; ym = shiftYm(ym, 1)) out.push(ym);
  return out;
}
// 처음 보여 줄 달: 15일 전이고 지난 달에 기록이 있으면 지난 달, 아니면 이번 달
export function defaultRecapYm(db, today){
  const cur = ymOf(today), prev = shiftYm(cur, -1);
  return Number(today.slice(8, 10)) < 15 && recordedYms(db).has(prev) ? prev : cur;
}
// 그 달 리캡을 만들 기준 날: 이번 달이면 오늘, 지난 달이면 말일(완성)
export const recapDay = (ym, today) => ym === ymOf(today) ? today : `${ym}-${p2(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate())}`;
export const recapShift = (months, ym, n) => { const i = months.indexOf(ym), j = Math.max(0, Math.min(months.length - 1, (i < 0 ? months.length - 1 : i) + n)); return months[j]; };
