// 2026-11-27 대표님(일정 1단계, TimeTree 벤치마킹 보고서): 일정 = '계획하고, 지켰는지 보는 곳'.
// - 맨 위 달력(월): 칸 위쪽은 일정(한 운동 민트·휴식 보라·계획 노란 점선·하루 종일 일정은 진한 막대), 아래 점 3개는 실제 기록(몸·식단·운동).
// - 그날 보기 → 다가오는 일(7일) → 요일별 운동 계획(매주 반복).
// - 일정 종류: 운동 계획·식사 약속(술)·약·주사·센터 휴관·인바디·눈바디·D-day·생리 주기(여성 설정만)·기타. 색·이름은 바꿀 수 있고 처음엔 추천 색.
// - 이모지 반응·여러 달력 겹치기는 넣지 않음(대표님 결정). 데이터는 settings.schedule(계정 설정과 함께 동기화).
import {dayTone} from './kr-holidays.js';
import {mealTotals, eventHits} from './domain.js';
import {daySummary, mealGroups, evTitle, slotAbout, shortParts} from './timeline-view.js';
import {setsByPart} from './workout-name.js';
import {isInbody} from './body-series.js';
import {rotOf, rotPlanFor, nextSlot, forecast, slotTitle, actsOf, actPlan} from './workout-rotation.js';
import {weekName} from './date-bar.js';
import {PG_ICON} from './page-more.js';
import {cleanDose, shotsOf} from './shots.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const WD = '일월화수목금토';
const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const uid = () => (globalThis.crypto?.randomUUID?.() || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

// 종류(추천 이름·색). 사용자가 일정마다 이름·색을 바꿀 수 있다.
export const KINDS = [
  {k: 'workout', name: '운동 계획', icon: '🏋', color: '#b8aaf2'},
  {k: 'meal', name: '식사 약속', icon: '🍽', color: '#8ce4e0'},
  {k: 'med', name: '약·주사', icon: '💉', color: '#b8aaf2'},
  {k: 'closed', name: '센터 휴관', icon: '🚪', color: '#9aa7b8'},
  {k: 'measure', name: '인바디·눈바디', icon: '📏', color: '#f2a98a'},
  {k: 'dday', name: 'D-day', icon: '🎯', color: '#b8aaf2'},
  {k: 'period', name: '생리 주기', icon: '🌙', color: '#f28a9b', female: true},
  {k: 'etc', name: '기타', icon: '＋', color: '#9aa7b8'},
  {k: 'coach', name: '코치 루틴', icon: '🏋', color: '#ff9466', hidden: true}, // 5.13.67 F: 내 코치 '일정에 넣기'로만 생김
];
export const COLORS = ['#8ce4e0', '#8fc9f2', '#b8aaf2', '#f2a98a', '#f7c270', '#f28a9b', '#9aa7b8'];
export const kindOf = k => KINDS.find(x => x.k === k) || KINDS.find(x => x.k === 'etc');
export const isFemale = db => db?.settings?.nutritionProfile?.sex === 'female';
export const kindsFor = db => KINDS.filter(x => !x.hidden && (!x.female || isFemale(db)));

export function schedOf(db) {
  const s = db?.settings?.schedule || {};
  return {events: Array.isArray(s.events) ? s.events : [], weekPlan: s.weekPlan && typeof s.weekPlan === 'object' ? s.weekPlan : {}, periodLen: Number(s.periodLen) || 5, periodCycle: Number(s.periodCycle) || 28};
}
export function withSched(db, patch) { return {...db, settings: {...db.settings, schedule: {...(db.settings?.schedule || {}), ...patch}}}; }

// 좁은 달력 칸: 띄어쓰기 없는 4~6글자 낱말은 가운데서 줄바꿈(필라테/스 → 필라/테스)
export const calLabel = t => String(t).split(' ').map(w => { const a = [...w]; return w.includes('·') ? w.split('·').map(esc).join('·<wbr>')/* 5.13.44 전수검사: '가슴·…'으로 잘리던 분할 이름을 ·에서 두 줄로 */ : a.length < 4 || a.length > 6 ? esc(w) : `${esc(a.slice(0, a.length >> 1).join(''))}<wbr>${esc(a.slice(a.length >> 1).join(''))}`; }).join(' ');

export {shortParts};
export function cleanEvent(raw = {}) {
  const kind = kindOf(raw.kind).k, date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? raw.date : null;
  if (!date) throw Error('날짜를 확인해 주세요.');
  const title = String(raw.title || kindOf(kind).name).trim().slice(0, 40) || kindOf(kind).name;
  const time = /^\d{2}:\d{2}$/.test(String(raw.time || '')) ? raw.time : '';
  const repeat = ['week', 'none'].includes(raw.repeat) ? raw.repeat : 'none';
  const color = COLORS.includes(raw.color) ? raw.color : kindOf(kind).color;
  const out = {id: raw.id || uid(), kind, date, title, time, repeat, color, note: String(raw.note || '').trim().slice(0, 120), updatedAt: new Date().toISOString()};
  if (kind === 'meal') { out.slot = ['아침', '점심', '저녁', '야식'].includes(raw.slot) ? raw.slot : '저녁'; out.alcohol = raw.alcohol === true || raw.alcohol === 'yes'; }
  if (kind === 'med') { const dose = cleanDose(raw.dose); if (dose) out.dose = dose; }
  if (repeat === 'week') { /* 6.15.0 끝나는 날·하루만 뺀 날 */ if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw.until || '')) && raw.until >= date) out.until = raw.until; const skip = (Array.isArray(raw.skip) ? raw.skip : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d))).slice(-60); if (skip.length) out.skip = skip; }
  /* 6.15.0 알림: 시각이 있는 일정만, 몇 분 전(0·60·1440) */ if (time && kind !== 'period' && [0, 60, 1440].includes(raw.remind)) out.remind = raw.remind;
  if (kind === 'coach') out.routineId = String(raw.routineId || '').slice(0, 40);
  if (kind === 'workout') out.parts = (Array.isArray(raw.parts) ? raw.parts : []).map(String).filter(Boolean).slice(0, 6);
  return out;
}

// 그 날짜의 일정(반복 포함). 생리 주기는 시작일부터 periodLen일 동안, 다음 주기 예상은 periodCycle일 뒤(여성 설정일 때만).
export function eventsOn(db, date) {
  const {events, periodLen, periodCycle} = schedOf(db), out = [];
  for (const e of events) {
    if (e.kind === 'period') {
      if (!isFemale(db)) continue;
      const g = Math.round((new Date(`${date}T12:00:00`) - new Date(`${e.date}T12:00:00`)) / 86400000);
      if (g >= 0 && g < periodLen) out.push({...e, day: g + 1});
      else if (g >= periodCycle && (g % periodCycle) < periodLen && g < periodCycle * 3 && !events.some(x => x.kind === 'period' && x.date > e.date && x.date <= date)) out.push({...e, predicted: true, day: (g % periodCycle) + 1});
      continue;
    }
    if (eventHits(e, date)) out.push(e.date === date ? e : {...e, repeated: true});
  }
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

// 요일별 운동 계획: weekPlan[0~6] = {title, parts:[], rest?}
const realWorkouts = (db, date) => (db.workouts || []).filter(w => w.date === date && !w.planned && w.status !== 'planned' && !w.rest);
export function weekPlanFor(db, date) { const p = schedOf(db).weekPlan[new Date(`${date}T12:00:00`).getDay()]; return p && (p.rest || p.title) ? p : null; }
// 그날의 운동 계획: 직접 넣은 예정 운동 > 운동 계획 일정 > 요일 계획. 센터 휴관이면 요일 계획은 '휴관'으로 표시.
/* 5.18.16 대표님(운동 미리 등록): 그날 할 종목을 날짜마다 미리 — settings.schedule.dayItems[date] = [['스쿼트'], ['레그 익스텐션','라잉 레그 컬'](슈퍼세트), …] */
export const dayItemsOf = (db, date) => { const g = db?.settings?.schedule?.dayItems?.[date]; return Array.isArray(g) ? g.map(x => (Array.isArray(x) ? x : [x]).map(String).filter(Boolean).slice(0, 4)).filter(x => x.length).slice(0, 20) : null; };
export function planFor(db, date) {
  const p = planForBase(db, date), own = dayItemsOf(db, date);
  if (!own) return p;
  return {...(p && !p.rest ? p : {title: '운동', parts: [], from: 'day'}), rest: false, items: own.flat(), groups: own};
}
function planForBase(db, date) {
  const pw = (db.workouts || []).find(w => w.date === date && (w.planned || w.status === 'planned'));
  if (pw) return {title: pw.title || '운동', parts: (pw.targets || []).filter(t => String(t).startsWith('웨이트:')).map(t => t.slice(4)), from: 'plan'};
  const evs = eventsOn(db, date).filter(e => e.kind === 'workout'), ev = evs.find(e => e.repeat !== 'week') || evs[0]; /* 6.16.0 그날만 잡은 계획이 매주 반복보다 먼저 */
  if (ev) return {title: ev.title, parts: ev.parts || [], from: 'event'};
  /* 2026-11-29 운동 미리 입력(로테이션)이 켜져 있으면 그것이 요일 계획을 대신한다 */
  if (rotOf(db) || actsOf(db).length) {
    const today = ymd(new Date()); if (date < today) return null;
    const span = Math.max(14, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5) + 1), acts = actPlan(db, today, span)[date] || [], p = rotOf(db) ? rotPlanFor(db, date, today) : null;
    /* 5.13.7 종류마다 휴식이 따로 — 웨이트가 쉬어도 다른 운동이 있으면 휴식이 아니다. 모든 종류가 쉬어야 '휴식' */
    if (p) return {...p, addons: acts};
    return acts.length ? {title: acts.map(a => a.title).join('·'), parts: [], rest: true, actOnly: true, from: 'act', addons: acts} : {title: '휴식', parts: [], rest: true, from: 'act', addons: []};
  }
  const wp = weekPlanFor(db, date);
  if (!wp) return null;
  if (eventsOn(db, date).some(e => e.kind === 'closed') && !wp.rest) return {title: wp.title, parts: wp.parts || [], from: 'week', closed: true};
  return {title: wp.rest ? '휴식' : wp.title, parts: wp.parts || [], rest: !!wp.rest, from: 'week'};
}
// 계획을 했는지: 계획 부위가 그날 실제 기록에 들어갔으면(부위가 없으면 운동이 하나라도 있으면) 한 것
export function planDone(db, date, plan = planFor(db, date)) {
  if (!plan || plan.rest) return false;
  const real = realWorkouts(db, date); if (!real.length) return false;
  if (!plan.parts?.length) return true;
  const done = new Set(setsByPart(real.flatMap(w => w.exercises || [])).map(([p]) => p));
  return plan.parts.some(p => done.has(p));
}

// 지난 4주 기록으로 요일 계획 처음 칸 채우기(요일마다 가장 많이 한 이름)
export function suggestWeekPlan(db, today) {
  const by = {};
  for (let i = 1; i <= 28; i++) {
    const d = addDays(today, -i), wd = new Date(`${d}T12:00:00`).getDay(), ws = (db.workouts || []).filter(w => w.date === d && !w.planned);
    const real = ws.filter(w => !w.rest);
    const t = real.length ? String(real[0].title || '').replace(/^웨이트\((.*)\)$/, '$1').replace(/ /g, '·') : ws.some(w => w.rest) ? '휴식' : '';
    if (!t) continue;
    (by[wd] ||= {})[t] = (by[wd][t] || 0) + 1;
  }
  const plan = {};
  for (const [wd, m] of Object.entries(by)) {
    const [t, n] = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    if (n >= 2) plan[wd] = t === '휴식' ? {rest: true, title: '휴식'} : {title: t, parts: t.split('·').filter(x => ['가슴', '등', '어깨', '하체', '이두', '삼두', '전완', '복근', '전신'].includes(x))};
  }
  return plan;
}

// ── 화면 ──
function dots(db, date) {
  const b = (db.body || []).some(x => x.date === date), m = (db.meals || []).some(x => x.date === date && !x.planned), w = realWorkouts(db, date).length > 0;
  return {b, m, w, full: b && m && w};
}
/* 5.18.14 대표님: 일정 필터 — 달력(월·주)에 보일 것. 끈 것만 저장(settings.schedule.calOff), 처음엔 다 보임. 영양제(매일)는 일정이 아니라 넣지 않음 */
export const CAL_GROUPS = [['운동', [['done', '한 운동'], ['plan', '운동 예정'], ['coach', '코치 수업']]], ['몸', [['inbody', '인바디'], ['period', '생리 주기']]], ['일정', [['meal', '식사 약속'], ['med', '약·주사'], ['closed', '센터 휴관'], ['dday', 'D-day'], ['etc', '기타']]]];
export const calOff = db => new Set(Array.isArray(db?.settings?.schedule?.calOff) ? db.settings.schedule.calOff : []);
export function calFilterHTML(db){ const off = calOff(db);
  return `<div class="xs-body">${CAL_GROUPS.map(([g, list]) => `<h4>${g}</h4><div class="xs-chips">${list.filter(([k]) => k !== 'period' || isFemale(db)).map(([k, t]) => `<button type="button" class="${off.has(k) ? '' : 'on'}" data-cal-off="${k}" aria-pressed="${!off.has(k)}">${t}</button>`).join('')}</div>`).join('')}</div>`; }
const evKey = e => e.kind === 'measure' ? 'inbody' : ['meal', 'med', 'closed', 'dday', 'period'].includes(e.kind) ? e.kind : 'etc';
function cellLines(db, date, today) {
  const off = calOff(db), all = cellLinesAll(db, date, today);
  return off.size ? all.filter(l => !off.has(l.key)) : all;
}
function cellLinesAll(db, date, today) {
  const lines = [], real = realWorkouts(db, date), tag = (k, l) => { l.key = k; return l; };
  /* 2026-11-29 리모델링: 한 것은 채운 칸(w·r), 예정은 점선 칸(p·pr·x·c·pm) */
  if (real.length) lines.push(tag('done', ['w', (real.map(w => w.title).filter(Boolean).join(' ') || daySummary(real)).replace(/웨이트\(([^)]*)\)/g, '$1').replace(/ \+ /g, ' '), '', '', `${real.reduce((a, w) => a + (w.exercises || []).length, 0)}종목`]));
  else if ((db.workouts || []).some(w => w.date === date && w.rest) || (db.settings?.restDates || []).includes(date)) lines.push(tag('done', ['r', '휴식', '', '', '의도적 휴식']));
  else if (date >= today) { const p = planFor(db, date); if (p) { if (!(p.rest && (p.addons || []).length)) lines.push(tag('plan', [(p.off ? 'x' : p.rest ? 'pr' : 'p') + (p.fixed || p.from === 'event' || p.from === 'plan' ? ' fx' : ''), p.off ? '못 가요' : p.closed ? `${p.title}·휴관` : p.title, '', '', p.off || p.rest ? '' : p.items?.length ? `루틴 ${p.items.length}종목` : ''/* 5.13.41 '부위만'은 뜻을 알기 어려워 뺌(종목을 정한 날만 '루틴 n종목') */])); for (const a of p.addons || []) lines.push(tag('plan', ['c', a.title || a.kind || '유산소', ACT_COLOR[a.kind] || ACT_COLOR['유산소'], '', a.min ? `${a.min}분` : ''])); } }
  /* 5.18.10 대표님: 달력에는 약속만 — 식단 미리 입력(식사 예정)은 일정에 넣지 않는다(식단 화면에서만) */
  /* 5.13.67 F: 코치 수업·코치 루틴은 주황 점선(예정) */try { lines.push(...(globalThis.__mylogueCoachLines?.(date) || []).map(l => tag('coach', l))); } catch {}
  /* 5.18.14 인바디를 잰 날(수치 기록)은 그날 칸에 '인바디' — 같은 날 인바디 예정 일정이 있으면 그것 하나만 */
  const evs = eventsOn(db, date);
  if ((db.body || []).some(b => b.date === date && isInbody(b)) && !evs.some(e => e.kind === 'measure')) lines.push(tag('inbody', ['e', '인바디', '#f2a98a', true, '', '']));
  for (const e of evs) if (e.kind !== 'workout' && e.kind !== 'coach') lines.push(tag(evKey(e), ['e', e.kind === 'meal' && e.alcohol ? `${evTitle(e)}🍺` : e.kind === 'period' ? '생리' : evTitle(e), e.color, !e.time && !(e.kind === 'meal' && e.slot), e.time || (e.kind === 'meal' && e.slot ? slotAbout(e.slot) : ''), e.id]));
  return lines;
}
export function monthCalendarHTML(db, selected, today, month) {
  const base = new Date(`${(month || selected).slice(0, 7)}-01T12:00:00`), y = base.getFullYear(), m = base.getMonth(), first = new Date(y, m, 1).getDay(), count = new Date(y, m + 1, 0).getDate();
  let cells = [...WD].map((x, i) => `<i${i === 0 ? ' class="sun"' : i === 6 ? ' class="sat"' : ''}>${x}</i>`).join('');
  /* 6.12.0 대표님: 첫 주·마지막 주에 걸친 앞뒤 달 날짜도 흐리게(기록·일정 그대로) */
  for (let i = 1 - first, end = Math.ceil((first + count) / 7) * 7 - first; i <= end; i++) {
    const at = new Date(y, m, i, 12), n = at.getDate(), out = i < 1 || i > count, date = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(n)}`, d = dots(db, date), ls = cellLines(db, date, today);
    cells += `<button type="button" class="c${out ? ' out' : ''}${(t => t ? ' ' + t : '')(dayTone(date))}${d.full ? ' full' : ''}${date === today ? ' today' : ''}${date === selected ? ' sel' : ''}${date > today ? ' fut' : ''}" data-calendar="${date}" aria-label="${date}"><span class="cd"><b>${n}</b><span class="dots" aria-hidden="true"><s class="${d.b ? 'b' : ''}"></s><s class="${d.m ? 'm' : ''}"></s><s class="${d.w ? 'w' : ''}"></s></span></span>${/* 5.13.7 대표님: 한 칸은 날짜 포함 최대 5줄 — 넘치면 +n, 누르면 그날 창에서 다 */(ls.length > 4 ? ls.slice(0, 3) : ls).map(([k, t, c, allDay]) => `<span class="e ${k}${k === 'e' ? (date >= today ? ' pe' : ' bar') : ''}${k !== 'e' ? ' one' : ''}"${(k === 'e' || k === 'c') && c ? ` style="--c:${c}"` : ''}${k !== 'e' && shortParts(t) !== t ? ` data-tip="${esc(t)}"` : ''}>${k === 'e' ? calLabel(t) : shortParts(t) === t ? esc(t) : `<span class="lf">${esc(t)}</span><span class="ls">${esc(shortParts(t))}</span>`}</span>`).join('')}${ls.length > 4 ? `<span class="more">+${ls.length - 3}</span>` : ''}</button>`;
  }
  return `<section class="section mc-sec"><div class="section-title mc-head"><span class="mc-arw"><button type="button" data-month="-1" aria-label="이전 달">‹</button><b>${y}년 ${m + 1}월</b><button type="button" data-month="1" aria-label="다음 달">›</button></span>${month && month.slice(0, 7) !== today.slice(0, 7) ? '<button type="button" class="text-button mc-today" data-sched-today>오늘</button>' : ''}</div><div class="card mc"><div class="mc-cal">${cells}</div></div></section>`;
}

export const ACT_COLOR = {'유산소': '#f7a35c', '필라테스': '#c39bf2', '요가': '#7fd6a0', '스트레칭': '#8fc9f2', '기타': '#d4a6dc'};
const ICON = {b: ['⚖', '#f2b49b'], w: ['🏋', '#b8aaf2'], m: ['🍴', '#8ce4e0']};
const row = (ic, title, sub, right = '', cls = '', attr = '') => `<div class="sk-row ${cls}" ${attr}><span class="sk-ic" style="background:${ic[1]}22;color:${ic[1]}">${ic[0]}</span><span class="t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}</div>`;
export function dayViewHTML(db, date, today, o = {}) {
  const wd = WD[new Date(`${date}T12:00:00`).getDay()], rel = date === today ? ' · 오늘' : date === addDays(today, 1) ? ' · 내일' : date === addDays(today, -1) ? ' · 어제' : '';
  const out = [], body = (db.body || []).filter(x => x.date === date), meals = (db.meals || []).filter(m => m.date === date), real = realWorkouts(db, date);
  if (body.length) { const b = body.at(-1); out.push(row(ICON.b, `체중 ${(Math.round(b.weight * 10) / 10).toFixed(1)}kg${body.some(x => x.measure === 'inbody') ? ' · 인바디' : ''}`, '', '<span class="ok">✓</span>')); }
  for (const w of real) { const n = (w.exercises || []).length, s = (w.exercises || []).reduce((a, e) => a + (e.sets || []).length, 0); out.push(row(ICON.w, esc(w.title || '운동'), [n ? `${n}종목` : '', s ? `${s}세트` : ''].filter(Boolean).join(' · '), '<span class="ok">✓</span>')); }
  const ate = meals.filter(m => !m.planned); if (ate.length) out.push(row(ICON.m, `식사 · ${Math.round(mealTotals(ate).calories).toLocaleString('ko-KR')}kcal`, '', '<span class="ok">✓</span>'));
  /* 5.18.10 대표님: 식사 예정은 일정에 넣지 않는다(식단 화면에서 확인·먹었어요) */
  const plan = planFor(db, date);
  if (plan && !real.length && date >= today && !o.sheet) out.push(row(['🏋', '#f7c270'], plan.rest ? '휴식' : `${esc(plan.title)}${plan.closed ? ' · 센터 휴관이에요' : ''}`, plan.from === 'week' ? '요일 계획' : '계획', '', 'sk-plan'));
  else if (plan && !plan.rest && real.length && planDone(db, date, plan)) {/* 계획대로 함 — 위 운동 줄로 충분 */}
  for (const e of eventsOn(db, date)) if (!(e.kind === 'workout' && real.length)) out.push(row([kindOf(e.kind).icon, e.color], esc(e.kind === 'period' ? `${e.predicted ? '생리 예상' : '생리'} ${e.day}일째` : evTitle(e)) + (e.kind === 'meal' ? ` · ${e.alcohol ? '술 마셔요' : '술 안 마셔요'}` : ''), [e.time || (e.kind === 'meal' && e.slot ? slotAbout(e.slot) : ''), e.note ? esc(e.note) : ''].filter(Boolean).join(' · '), '<span class="chev">›</span>', 'sk-ev', `data-sched-ev="${esc(e.id)}" role="button" tabindex="0"`));
  if (o.sheet) return out.join('');
  return `<section class="section sk-sec"><div class="section-title"><h3>${md(date)} ${wd}${rel}</h3></div><div class="card sk">${out.join('') || '<p class="hint" style="margin:4px 0 0">기록이나 일정이 없어요.</p>'}<button type="button" class="sk-add" data-sched-add="${date}">＋ 일정 넣기</button></div></section>`;
}
export function upcoming(db, today, days = 7) {
  const out = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(today, i), p = planFor(db, d);
    if (p && !p.rest) out.push({date: d, title: p.closed ? `${p.title} · 센터 휴관` : p.title, sub: p.from === 'week' ? '요일 계획' : '계획'});
    for (const e of eventsOn(db, d)) if (e.kind !== 'workout' || !p) out.push({date: d, title: e.kind === 'period' ? '생리 예상' : `${evTitle(e)}${e.kind === 'meal' && e.alcohol ? ' · 술 마셔요' : ''}`, sub: e.time || '', id: e.id});
  }
  const last = (db.body || []).filter(b => b.measure === 'inbody').map(b => b.date).sort().at(-1);
  if (last) { const next = addDays(last, 14); if (next > today) out.push({date: next, title: '인바디 다시 재기', sub: `마지막 ${md(last)}`, soft: true}); }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
}
export function upcomingHTML(db, today) {
  const list = upcoming(db, today);
  if (!list.length) return '';
  return `<section class="section sk-sec"><div class="section-title"><h3>다가오는 일</h3></div><div class="card sk">${list.map(u => `<div class="sk-row sk-up"${u.id ? ` data-sched-ev="${esc(u.id)}" role="button" tabindex="0"` : ''}><span class="d">${u.soft ? `${md(u.date)}쯤` : `${WD[new Date(`${u.date}T12:00:00`).getDay()]} ${md(u.date)}`}</span><span class="t"><b>${esc(u.title)}</b>${u.sub ? `<small>${esc(u.sub)}</small>` : ''}</span></div>`).join('')}</div></section>`;
}
export function weekPlanHTML(db, today) {
  const wp = schedOf(db).weekPlan, order = [1, 2, 3, 4, 5, 6, 0], empty = !Object.keys(wp).length;
  return `<section class="section sk-sec"><div class="section-title"><h3>요일별 운동 계획</h3><span class="st-r"><i class="i-tip" tabindex="0" title="정해 두면 매주 그 요일에 계획으로 보이고, 실시간 입력을 누르면 '계획대로 시작할까요?'로 이어져요">ⓘ</i><button type="button" class="goal-btn" data-sched-week>${empty ? '정하기' : '바꾸기'}</button></span></div><div class="card sk"><div class="sk-rt">${order.map(d => { const p = wp[d]; return `<div><i>${WD[d]}</i><span class="${p?.rest ? 'rest' : p?.title ? '' : 'none'}">${esc(p?.rest ? '휴식' : p?.title || '—')}</span></div>`; }).join('')}</div></div></section>`;
}
// 2026-11-29 대표님(리모델링 목업 확정): 위 '월|주' 전환, 메뉴 세 줄(식단 미리 입력·운동 미리 입력·일정 넣기), 아래 달력
export function schedMenuHTML(db, today) {
  const pm = (db.meals || []).filter(m => m.planned && m.date >= today), n = new Set(pm.map(m => `${m.date}|${m.mealGroupId || m.slot}`)).size;
  const r = rotOf(db), nx = r ? nextSlot(db, today) : null;
  /* 5.13.6 대표님: 상자 말고 다른 화면 '더 보기'와 같은 타일(그라데이션 아이콘 조각) */
  const it = (ic, i, k, t, sub) => `<button type="button" class="set-tile" data-sched-menu="${k}" style="--i:${i}"><b class="set-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${PG_ICON[ic]}</svg></b><span class="set-txt"><strong>${t}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  return `<div class="set-grid pg-tiles sc-menu">${it('bowl', 0, 'meal', '식단 미리 입력', n ? `다가오는 예정 ${n}끼` : '')}${it('gym', 1, 'work', '운동 계획', nx ? `다음 ${nx.title}` : '')}${it('cal', 2, 'event', '일정 넣기', '약속 · 약 · 인바디 · D-day')}</div>`;
}
const mondayOf = d => addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
export function weekViewHTML(db, start, today) {
  const s0 = mondayOf(start), e0 = addDays(s0, 6); /* 5.13.41 대표님(전수검사): '주' 보기는 한 주(월~일). 다음 주는 › 로 */
  let rows = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(s0, i), dt = new Date(`${d}T12:00:00`), wd = dt.getDay(), ls = cellLines(db, d, today), tone = dayTone(d);
    rows += `<div class="wk2-r${d === today ? ' t' : ''}${d > today ? ' f' : ''}${tone ? ' ' + tone : ''}" data-calendar="${d}" role="button" tabindex="0"><span class="dt"><small>${WD[wd]}</small><b>${dt.getDate()}</b></span><span class="ln">${ls.length ? (ls.length > 4 ? ls.slice(0, 3) : ls).map(([k, t, c, , sub, id]) => `<span class="it"${id ? ` data-sched-ev="${esc(id)}" role="button" tabindex="0"` : ''}><span class="k2 ${k}${k === 'e' ? (d >= today ? ' pe' : ' done') : ''}"${(k === 'e' || k === 'c') && c ? ` style="--c:${c}"` : ''}>${esc(t)}</span>${sub ? `<em>${esc(sub)}</em>` : ''}</span>`).join('') + (ls.length > 4 ? `<span class="it"><em>+${ls.length - 3}</em></span>` : '') : '<span class="it"><em>—</em></span>'}</span></div>`;
  }
  return `<section class="section sc-cal"><div class="section-title mc-head"><span class="mc-arw"><button type="button" data-sched-wk="-1" aria-label="이전 주">‹</button><b>${weekName(s0)}</b><button type="button" data-sched-wk="1" aria-label="다음 주">›</button></span>${today < s0 || today > e0 ? '<button type="button" class="text-button mc-today" data-sched-today>오늘</button>' : ''}</div>${legend}<div class="wk2">${rows}</div></section>`;
}
const legend = '<div class="sc-leg"><span class="lg-dots"><s class="b"></s>체중<s class="m"></s>식사<s class="w"></s>운동</span><span><i class="lg-d"></i>한 것</span><span><i class="lg-f"></i>고정</span><span><i class="lg-p"></i>예정</span></div>';/* 5.13.44 전수검사: 날짜 옆 점 뜻 */
export function schedulePageHTML(db, selected, today, {coachHTML = '', view = 'm', weekStart = ''} = {}) {
  const glp = db.settings?.preferences?.glp1 && !schedOf(db).events.some(e => e.kind === 'med') ? `<section class="section card sk-ask"><span>💉 GLP-1 주사일을 일정에도 등록할까요?</span><button type="button" class="sk-btn" data-sched-glp>등록</button></section>` : '';
  const tools = `<span class="sc-tools"><button type="button" class="tl-filter sc-find" data-rf-open aria-label="기록 찾기"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button><button type="button" class="tl-filter${calOff(db).size ? ' on' : ''}" data-modal="cal-filter" aria-label="일정에 보일 것 고르기"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>필터</button><span class="sc-seg" role="group" aria-label="보기">${[['m', '월'], ['w', '주']].map(([k, l]) => `<button type="button" class="${view === k ? 'on' : ''}" aria-pressed="${view === k}" data-sched-view="${k}">${l}</button>`).join('')}</span></span>`;
  const cal = view === 'w' ? weekViewHTML(db, weekStart || selected, today) : monthCalendarHTML(db, selected, today, selected).replace('<div class="card mc">', `${legend}<div class="card mc">`);
  return `${glp}<div class="sc-body"><div class="sc-side">${schedMenuHTML(db, today)}${coachHTML}</div><div class="sc-main">${cal.replace(/(<div class="section-title mc-head">.*?)<\/div>/s, (_, a) => `${a}${tools}</div>`)}</div></div>`;
}

// ── 일정 넣기·고치기 창 ──
/* 5.18.10 대표님: 시계판은 불편 — 칩으로 고르고 ±30분·1시간으로 옮기고, 정확한 시각은 시각을 눌러 숫자로. 값은 그대로 name="time"(HH:MM, 비우면 없음) */
export const TIME_CHIPS = {meal: [['아침', '08:00'], ['점심', '12:00'], ['저녁', '19:00'], ['야식', '22:00']], etc: [['오전', '09:00'], ['낮', '12:00'], ['오후', '15:00'], ['저녁', '19:00']]};
export const shiftTime = (t, m) => { const [h, mi] = String(t || '12:00').split(':').map(Number), x = ((h * 60 + mi + m) % 1440 + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
const ampm = t => { const [h, m] = t.split(':').map(Number); return `<small>${h < 12 ? '오전' : '오후'}</small>${h % 12 || 12}:${pad(m)}`; };
function schedTimeHTML(e){
  const t = /^\d{2}:\d{2}$/.test(e.time || '') ? e.time : '', chips = TIME_CHIPS[e.kind === 'meal' ? 'meal' : 'etc'];
  const [hh, mm] = (t || '12:00').split(':');
  const now = e.tEdit ? `<span class="tm-in"><input id="tm-h" inputmode="numeric" maxlength="2" value="${hh}" aria-label="시(0~23)"><b>:</b><input id="tm-m" inputmode="numeric" maxlength="2" value="${mm}" aria-label="분"><button type="button" data-sched-tok>확인</button></span>`
    : `<button type="button" class="tm-big${t ? '' : ' none'}" data-sched-tedit aria-label="시각 직접 입력">${t ? ampm(t) : '시각 없음'}</button>${t ? '<button type="button" class="tm-x" data-sched-tset="">없음</button>' : ''}`;
  return `<div class="tm"><input type="hidden" name="time" value="${t}"><div class="tm-top"><span class="lab">시각</span><span class="tm-now">${now}</span></div>
 <div class="tm-row">${chips.map(([l, v]) => `<button type="button" class="${t === v ? 'on' : ''}" data-sched-tset="${v}">${l} ${ampm(v).replace(/<[^>]+>/g, '').replace(/^(오전|오후)/, '')}</button>`).join('')}</div>
 ${t ? `<div class="tm-row step">${[[-60, '−1시간'], [-30, '−30분'], [30, '+30분'], [60, '+1시간']].map(([m, l]) => `<button type="button" data-sched-tstep="${m}">${l}</button>`).join('')}</div>` : ''}</div>`;
}
export const REMIND = [['없음', null], ['정각', 0], ['1시간 전', 60], ['하루 전', 1440]];
export const copyDays = e => (e.copy || []).filter(d => d !== e.date);
const DAYS_KO = ['', '하루', '두 날', '세 날', '네 날', '다섯 날', '여섯 날', '일곱 날'];
// 6.15.0 이 일정이 앞으로 울릴 시각들(ms, 최대 8번). shortcut: 60일 안까지만 맡긴다 — 앱을 두 달 넘게 안 열면 매주 알림이 멈춤
export function remindTimes(db, e, now = Date.now()) {
  if (e.remind == null || !e.time) return [];
  const out = [], shots = shotsOf(db).filter(x => x.ev === e.id).map(x => x.date);
  for (let i = 0, d = ymd(new Date(now)); i <= 60 && out.length < 8; i++, d = addDays(d, 1)) if (eventHits(e, d) && !shots.includes(d)) { const at = new Date(`${d}T${e.time}:00`).getTime() - e.remind * 60000; if (at > now + 5000) out.push(at); }
  return out;
}
export const remindList = (db, now) => schedOf(db).events.filter(e => e.remind != null).map(e => ({id: e.id, ats: remindTimes(db, e, now), body: `${e.remind === 1440 ? `내일 ${e.time} ` : e.remind === 60 ? `1시간 뒤 ` : ''}${evTitle(e)}`})).filter(x => x.ats.length);
export function addSheetHTML(db, st = {}) {
  if (!st.kind) return `<div class="ad-grid">${kindsFor(db).filter(x => x.k !== 'workout').map(x => `<button type="button" class="ad-t" data-sched-kind="${x.k}"><i style="background:${x.color}22;color:${x.color}">${x.icon}</i>${x.k === 'med' && db.settings?.preferences?.glp1 ? 'GLP-1·약' : x.name}</button>`).join('')}</div>${futureCounts(db, today0()).length ? '<button type="button" class="text-button sched-clear-open" data-sched-clear="open">앞으로 일정 비우기</button>' : ''}`;
  const e = st, k = kindOf(e.kind), today = ymd(new Date()), d = new Date(`${e.date}T12:00:00`), g = Math.round((d - new Date(`${today}T12:00:00`)) / 86400000), rel = g === 0 ? '오늘' : g === 1 ? '내일' : g === -1 ? '어제' : g > 0 ? `${g}일 뒤` : `${-g}일 전`;
  const chips = (name, opts, cur) => `<div class="ad-chips">${opts.map(o => `<button type="button" class="${o === cur ? 'on' : ''}" data-sched-set="${name}:${o}">${o}</button>`).join('')}</div>`;
  const parts = ['하체', '가슴', '등', '어깨', '이두', '삼두', '전완', '복근', '전신'];
  return `<form id="sched-form" class="ad-f"><input type="hidden" name="kind" value="${e.kind}"><input type="hidden" name="date" value="${e.date}">
 <div class="ad-db"><button type="button" data-sched-day="-1">‹</button><span>${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})<em>${rel}</em></span><button type="button" data-sched-day="1">›</button></div>
 ${e.kind === 'period' ? '' : `<label class="field">이름<input name="title" maxlength="40" value="${esc(e.kind === 'meal' && (!e.title || e.title === '식사 약속') ? `${e.slot || '저녁'} 약속` : e.title ?? (e.kind === 'med' && db.settings?.preferences?.glp1 ? 'GLP-1 주사' : k.name))}"></label>`}
 ${e.kind === 'med' ? `<label class="field">용량(mg)<input name="dose" inputmode="decimal" maxlength="8" autocomplete="off" value="${esc(e.dose ?? '')}"></label>` : ''}
 ${e.kind === 'workout' ? `<div><div class="lab">부위</div><div class="ad-chips">${parts.map(p => `<button type="button" class="${(e.parts || []).includes(p) ? 'on' : ''}" data-sched-part="${p}">${p}</button>`).join('')}</div></div>` : ''}
 ${e.kind === 'meal' ? `<div><div class="lab">끼니</div>${chips('slot', ['아침', '점심', '저녁', '야식'], e.slot || '저녁')}</div><div><div class="lab">술</div><div class="ad-seg"><button type="button" class="${e.alcohol ? 'on' : ''}" data-sched-set="alcohol:yes">🍺 마셔요</button><button type="button" class="${e.alcohol ? '' : 'on'}" data-sched-set="alcohol:no">안 마셔요</button></div></div>` : ''}
 ${['period', 'closed', 'dday'].includes(e.kind) ? '' : schedTimeHTML(e)}
 ${['med', 'closed', 'workout', 'etc'].includes(e.kind) ? `<div><div class="lab">반복</div>${chips('repeat', ['한 번', '매주'], e.repeat === 'week' ? '매주' : '한 번')}</div>${e.repeat === 'week' ? `<label class="field">끝나는 날 (비우면 계속)<input type="date" name="until" min="${esc(e.date)}" value="${esc(e.until || '')}"></label>` : ''}` : ''}
 ${['period', 'closed', 'dday'].includes(e.kind) ? '' : `<div class="sc-rem"><div class="lab">알림</div><div class="ad-chips">${REMIND.map(([t, v]) => `<button type="button" class="${(e.time ? e.remind ?? null : null) === v ? 'on' : ''}" data-sched-remind="${v ?? ''}"${e.time ? '' : ' disabled'}>${t}</button>`).join('')}</div>${e.time ? '' : '<p class="hint">시각을 정하면 고를 수 있어요.</p>'}</div>`}
 ${e.kind === 'period' ? `<p class="hint" style="margin:0">시작한 날을 넣으면 ${schedOf(db).periodLen}일 동안 표시하고, 다음 예상일도 보여 줘요.</p>` : `<label class="field">메모 (선택)<input name="note" maxlength="120" value="${esc(e.note || '')}" placeholder="${e.kind === 'meal' ? '어디서 · 누구와' : ''}"></label>`}
 <div class="ad-col"><span>색${(e.color || k.color) === k.color ? ' · 추천' : ''}</span><span class="sw">${COLORS.map(c => `<button type="button" class="${(e.color || k.color) === c ? 'on' : ''}" style="background:${c}" data-sched-set="color:${c}" aria-label="색 ${c}"></button>`).join('')}</span></div>
 ${['period', 'coach'].includes(e.kind) || e.repeat === 'week' ? '' : (cp => { const near = [1, 2, 3, 4].map(n => addDays(e.date, n)), chip = x => `<button type="button" class="${cp.includes(x) ? 'on' : ''}" aria-pressed="${cp.includes(x)}" data-sched-copy="${x}">${WD[new Date(`${x}T12:00:00`).getDay()]} ${cp.includes(x) && !near.includes(x) ? md(x) : Number(x.slice(8))}</button>`; return `<div><div class="lab">다른 날에도 복사</div><div class="ad-chips">${[...near, ...cp.filter(x => !near.includes(x))].map(chip).join('')}<label class="sc-pick">날짜 고르기<input type="date" data-no-when data-sched-copyday aria-label="복사할 날짜 고르기"></label></div></div>`; })(copyDays(e))}
 <button class="button">${(n => n ? `${e.id ? '저장하고' : '넣고'} ${n === 1 ? '하루 더' : `${DAYS_KO[n] || `${n}일`}에`} 복사` : e.id ? '저장' : '일정에 넣기')(e.repeat === 'week' ? 0 : copyDays(e).length)}</button>${e.id ? `${e.on ? `<div class="ad-del"><button type="button" class="text-button sched-del" data-sched-skip="${esc(e.on)}">${md(e.on)}만 빼기</button><button type="button" class="text-button sched-del" data-sched-stop="${esc(e.on)}">${md(e.on)}부터 그만</button></div>` : ''}<button type="button" class="text-button sched-del" data-sched-del="${esc(e.id)}">${e.on ? '모두 지우기' : '이 일정 지우기'}</button>` : ''}${e.shotDate && shotsOf(db).some(x => x.date === e.shotDate && x.ev === e.id) ? `<button type="button" class="text-button sched-del" data-shot-del>${md(e.shotDate)} 맞은 기록 지우기</button>` : ''}</form>`;
}
export function weekSheetHTML(st = {}) {
  const order = [1, 2, 3, 4, 5, 6, 0], parts = ['하체', '가슴', '등', '어깨', '이두', '삼두', '전완', '복근', '전신'];
  return `<div class="wk-ed">${order.map(d => { const p = st[d] || {}; return `<div class="wk-r"><b>${WD[d]}</b><div class="ad-chips">${parts.map(x => `<button type="button" class="${(p.parts || []).includes(x) ? 'on' : ''}" data-week-part="${d}:${x}">${x}</button>`).join('')}<button type="button" class="${p.rest ? 'on rest' : ''}" data-week-rest="${d}">휴식</button></div></div>`; }).join('')}<div class="actions"><button type="button" class="button" data-week-save>저장</button><button type="button" class="button secondary" data-week-clear>모두 비우기</button></div></div>`;
}
// 6.15.0 앞으로 일정 비우기(대표님·테스터 요청): 고른 종류의 오늘부터 예정만 지운다. 지난 기록·지난 일정은 그대로
const today0 = () => ymd(new Date());
const CLEAR = [['work', '운동 계획'], ['items', '미리 등록한 운동'], ['food', '식단 예정'], ['meal', '식사 약속'], ['med', '약·주사'], ['inbody', '인바디'], ['closed', '센터 휴관'], ['dday', 'D-day'], ['etc', '기타']];
const clearKey = e => e.kind === 'workout' ? 'work' : ['period', 'coach'].includes(e.kind) ? '' : evKey(e);
const ahead = (e, today) => e.date >= today || (e.repeat === 'week' && (!e.until || e.until >= today));
const isPlanW = (w, today) => (w.planned || w.status === 'planned') && w.date >= today;
export function futureCounts(db, today) {
  const n = {}, add = (k, c = 1) => { if (k && c) n[k] = (n[k] || 0) + c; };
  add('work', (rotOf(db) ? 1 : 0) + actsOf(db).length + (Object.keys(schedOf(db).weekPlan).length ? 1 : 0) + (db.workouts || []).filter(w => isPlanW(w, today)).length);
  add('items', Object.keys(db.settings?.schedule?.dayItems || {}).filter(d => d >= today).length);
  add('food', new Set((db.meals || []).filter(m => m.planned && m.date >= today).map(m => `${m.date}|${m.mealGroupId || m.slot}`)).size);
  for (const e of schedOf(db).events) if (ahead(e, today)) add(clearKey(e));
  return CLEAR.filter(([k]) => n[k]).map(([k, t]) => [k, t, n[k]]);
}
export function clearFuture(db, today, keys) {
  const on = new Set(keys), sc = db.settings?.schedule || {}, patch = {};
  if (on.has('work')) Object.assign(patch, {acts: [], weekPlan: {}, ...(sc.rot ? {rot: {...sc.rot, on: false, days: {}}} : {})});
  if (on.has('items')) patch.dayItems = Object.fromEntries(Object.entries(sc.dayItems || {}).filter(([d]) => d < today));
  patch.events = schedOf(db).events.flatMap(e => !on.has(clearKey(e)) || !ahead(e, today) ? [e] : e.date >= today ? [] : [{...e, until: addDays(today, -1), updatedAt: new Date().toISOString()}]);
  const out = withSched(db, patch);
  if (on.has('work')) out.workouts = (db.workouts || []).filter(w => !isPlanW(w, today));
  if (on.has('food')) out.meals = (db.meals || []).filter(m => !(m.planned && m.date >= today));
  return out;
}
export function clearSheetHTML(db, today, picked = []) {
  return `<div class="xs-body"><div class="xs-chips">${futureCounts(db, today).map(([k, t, n]) => `<button type="button" class="${picked.includes(k) ? 'on' : ''}" aria-pressed="${picked.includes(k)}" data-sched-clear="${k}">${t}${k === 'work' ? '' : ` ${n}`}</button>`).join('')}</div><button type="button" class="button" data-sched-clear="go"${picked.length ? '' : ' disabled'}>${md(today)}부터 비우기</button><p class="hint">지난 기록은 그대로 남아요.</p></div>`;
}
export const weekTitle = p => p?.rest ? '휴식' : (p?.parts || []).join('·');

// 5.13.4 대표님: 일정에서 날짜를 누르면 그날 예정을 골라 고치기. 운동(미리 입력)은 그날만 바꾸면 뒤 날이 차례대로 밀린다
export const ONCE_PARTS = ['하체', '가슴', '등', '어깨', '이두', '삼두', '전완', '복근', '전신'];
export function daySheetHTML(db, date, today, ui = {}) {
  const r = rotOf(db), real = realWorkouts(db, date), parts = [];
  if (r && date >= today && !real.length) {
    const f = forecast(db, today, Math.max(14, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5) + 1))[date] || {};
    const ov = r.days[date] || '', cur = ov || (f.off ? 'off' : f.slot?.rest ? 'rest' : f.slot?.id || '');
    const once = String(ov).startsWith('x:') ? ov : '', opts = [...r.slots.filter(s => !s.rest).map(s => [s.id, slotTitle(s)]), ...(once ? [[once, once.slice(2)]] : []), ['rest', '휴식'], ['off', '못 가요']];
    /* 5.13.39 대표님: 루틴에 없는 부위도 ＋로 그날만 넣기 */
    const pick = ui.onceDate === date ? ONCE_PARTS.filter(x => (ui.onceParts || []).includes(x)) : null;
    const onceRow = pick ? `<div class="pk-sub dsh-once"><div class="pk-q">${ONCE_PARTS.map(x => `<button type="button" class="pk-p${pick.includes(x) ? ' nx on' : ''}" aria-pressed="${pick.includes(x)}" data-once-part="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="dsh-once-a"><button type="button" class="button" data-dayplan="${date}|x:${esc(pick.join('·'))}"${pick.length ? '' : ' disabled'}>그날만 넣기</button><button type="button" class="button secondary" data-once-close>그만두기</button></div></div>` : '';
    parts.push(`<div class="pk-row top dsh-w"><span class="pk-l">운동</span><div class="pk-q">${opts.map(([k, t]) => `<button type="button" class="pk-p${k === 'rest' ? ' r' : ''}${cur === k ? ' nx on' : ''}" aria-pressed="${cur === k}" data-dayplan="${date}|${esc(k)}">${ov && cur === k ? '<i class="fx-pin">고정</i>' : ''}${esc(t)}</button>`).join('')}${pick ? '' : `<button type="button" class="pk-p add" data-once-open="${date}" aria-label="루틴에 없는 부위 그날만 넣기">＋</button>`}${ov ? `<button type="button" class="pk-p add dsh-re" data-dayplan="${date}|">원래대로</button>` : ''}</div></div>${onceRow}`);
  }
  /* 5.13.34 웨이트 말고 다른 운동도 그날만 하기/쉬기 */
  if (date >= today) { const all = actsOf(db), planned = (actPlan(db, today, Math.max(14, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 864e5) + 1))[date] || []).map(a => a.id);
    for (const a of all) { const ov = (a.dates || {})[date] || '', on = planned.includes(a.id); parts.push(`<div class="pk-row top dsh-w"><span class="pk-l">${esc(a.title || a.kind)}</span><div class="pk-q"><button type="button" class="pk-p${on ? ' nx on' : ''}" aria-pressed="${on}" data-dayact="${date}|${esc(a.id)}|do">하기</button><button type="button" class="pk-p r${!on ? ' nx on' : ''}" aria-pressed="${!on}" data-dayact="${date}|${esc(a.id)}|rest">쉬기</button>${ov ? `<button type="button" class="pk-p add dsh-re" data-dayact="${date}|${esc(a.id)}|">원래대로</button>` : ''}</div></div>`); } }
  const canPick = parts.length > 0, rows = dayViewHTML(db, date, today, {sheet: true});
  if (rows) parts.push(`<div class="card sk dsh-sk">${rows}</div>`);
  const di = dayItemsOf(db, date), acts = [date >= today ? `<button type="button" class="sk-add" data-day-items="${date}">${di ? `운동 미리 등록 · ${di.length}개 ›` : '＋ 운동 미리 등록'}</button>` : '', date >= today ? `<button type="button" class="sk-add" data-dayplan-meal="${date}">＋ 식단 미리 입력</button>` : '', `<button type="button" class="sk-add" data-sched-add="${date}">＋ 일정 넣기</button>`].join('');
  return `<div class="ps pk dsh">${parts.join('')}<div class="dsh-a">${acts}</div>${/* 6.12.0 대표님: ✕가 저장이라는 걸 모름 → 저장 버튼(누를 때마다 이미 저장되고, 이 버튼은 알려 주며 닫기). '그날만 넣기'가 떠 있는 동안은 숨김 */canPick && ui.onceDate !== date ? `<button type="button" class="button dsh-save" data-dsh-save="${date}">저장</button>` : ''}</div>`;
}
