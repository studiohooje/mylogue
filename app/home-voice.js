// 4.17.0 홈 한마디 다시 만들기(대표님: "너무 미미한 존재감"). 홈 맨 위 큰 글씨 자리에, 내 기록에서 나온 한마디를 둔다.
// 우선순위: 페이즈 제안 > 이어지는 흐름(연속 운동·기록) > 어제 일(짠 식사·늦은 저녁 → 오늘 아침 체중 설명) > 오늘 할 일(시간대) > 일반 문장.
// 원칙: 칭찬과 설명, 재촉·꾸짖음·끊김 말 없음. 같은 말이 연달아 나오지 않게 날마다 돌린다.
import {phaseStatus, phaseAdvice, progressLine} from './phase.js';
import {todayLine} from './motivation.js';
import {longRestOn} from './rest-rules.js';
import {planFor} from './schedule-plan.js';
import {setsByPart} from './workout-name.js';
import {yesterdayMeal} from './quick-entry.js';
import {kg1} from './domain.js'; // 5.13.53 몸 수치는 늘 소수 한 자리(83.0)

const DAY = 86400000;
const toD = s => new Date(String(s).slice(0, 10) + 'T12:00:00');
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => ymd(new Date(toD(s).getTime() + n * DAY));
const r1 = n => Math.round(n * 10) / 10;
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const seedOf = s => [...String(s)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);

function streak(dates, today, skip = () => false) {
  let n = 0, d = dates.has(today) || skip(today) ? today : addDays(today, -1);
  while (dates.has(d) || skip(d)) { if (dates.has(d)) n++; d = addDays(d, -1); }
  return n;
}
export function voiceCandidates(db, today, now = new Date()) {
  const out = [], add = (kind, title, sub = '', action = null, weight = 1) => out.push({kind, title, sub, action, weight});
  const ph = phaseStatus(db, today), adv = ph ? phaseAdvice(db, today) : [];
  if (ph && adv.length) add('phase', adv[0].text.split(/(?<=[.요])\s/)[0], adv[0].text.split(/(?<=[.요])\s/).slice(1).join(' ') || progressLine(ph), null, 5); /* 5.20.4 대표님: 큰 '페이즈 보기' 버튼은 빼고, 맨 위 페이즈 표시를 눌러 보기·바꾸기 */
  const wDates = new Set((db.workouts || []).filter(w => !w.planned && !w.rest).map(w => w.date));
  const ws = streak(wDates, today, d => !!longRestOn(db, d)); /* 2026-11-29 장기 휴식 기간은 운동 연속을 끊지 않음 */
  if (ws >= 2) add('streak', pick([`운동 ${ws}일째 이어지고 있어요.`, `${ws}일 연속으로 움직였어요.`], seedOf(today)), ws >= 4 ? '몸이 무거우면 오늘은 가볍게 쉬어 가도 흐름은 그대로예요.' : '오늘도 하면 좋고, 쉬어도 괜찮아요.', null, 4);
  const recDates = new Set([...(db.meals || []).filter(m => !m.planned).map(m => m.date), ...(db.body || []).map(b => b.date), ...wDates]);
  const rs = streak(recDates, today);
  if (rs >= 3) add('record', `${rs}일째 기록을 남기고 있어요.`, rs >= 7 ? '한 주가 넘었어요. 이제 내 평균이 보이기 시작해요.' : '짧게라도 이어지면 흐름이 보여요.', null, 3);
  // 어제 일 → 오늘 아침 체중 설명
  const y = addDays(today, -1), ym = (db.meals || []).filter(m => m.date === y && !m.planned);
  const sodium = ym.reduce((s, m) => s + (Number(m.sodium) || 0), 0), late = ym.some(m => { const t = m.loggedAt ? new Date(m.loggedAt) : null; return t && !Number.isNaN(t.getTime()) && ymd(t) === y && t.getHours() >= 21; });
  const bw = id => (db.body || []).find(b => b.date === id && Number(b.weight) > 0);
  const wt = bw(today), wy = bw(y);
  if (wt && wy && wt.weight - wy.weight >= 0.4 && (sodium >= 3000 || late)) add('water', `어제보다 ${kg1(wt.weight - wy.weight)}kg 늘었지만 물 무게일 가능성이 커요.`, sodium >= 3000 ? `어제 나트륨이 ${Math.round(sodium).toLocaleString('ko-KR')}mg이었어요. 보통 2~3일이면 돌아와요.` : '어제 늦게 먹은 음식 무게가 아직 남아 있을 수 있어요.', null, 5);
  else if (!wt && sodium >= 3000 && now.getHours() < 12) add('water', '오늘 아침 체중은 조금 높게 나와도 괜찮아요.', `어제 나트륨이 ${Math.round(sodium).toLocaleString('ko-KR')}mg이라 물이 잠깐 머물 수 있어요.`, {modal: 'body', label: '체중 남기기'}, 3);
  // 5.20.0 대표님(필라이즈 비교 B5): 어제 단백질이 목표보다 15g 넘게 모자랐으면 먼저 한마디(꾸짖지 않고 작은 행동 하나)
  const pg = Number(db.settings?.proteinGoal) || 0, yp = ym.reduce((s, m) => s + (Number(m.protein) || 0), 0);
  if (pg && ym.length && pg - yp >= 15) add('protein', `어제 단백질이 ${Math.round(pg - yp)}g 모자랐어요.`, '오늘 한 끼에 단백질 한 가지만 더해도 채워져요.', {modal: 'batch', label: '식사 남기기'}, 3);
  // 7일 평균 흐름
  const avg = (end) => { const w = (db.body || []).filter(b => Number(b.weight) > 0 && b.date <= end && (toD(end) - toD(b.date)) / DAY < 7).map(b => Number(b.weight)); return w.length >= 3 ? w.reduce((s, x) => s + x, 0) / w.length : null; };
  const a1 = avg(today), a0 = avg(addDays(today, -7));
  if (a1 != null && a0 != null && Math.abs(a1 - a0) >= 0.3) {
    const goalUp = ph && ['leanbulk', 'bulk'].includes(ph.type.id), good = goalUp ? a1 > a0 : a1 < a0;
    if (good) add('trend', `한 주 평균 체중이 ${r1(Math.abs(a1 - a0))}kg ${a1 < a0 ? '내려왔어요' : '올라왔어요'}.`, '하루하루보다 이 흐름이 진짜예요.', null, 3);
  }
  // 오늘 할 일(시간대)
  const todayMeals = (db.meals || []).filter(m => m.date === today && !m.planned).length, h = now.getHours();
  if (!todayMeals && !wt && h >= 5 && h < 11) add('morning', '좋은 아침이에요. 체중 한 번이면 오늘 기록은 시작이에요.', '재고 나서 숫자는 흘려 봐도 돼요. 흐름은 앱이 볼게요.', {modal: 'body', label: '체중 남기기'}, 2);
  if (!todayMeals && h >= 19) add('evening', '오늘 먹은 것 중 기억나는 것만 남겨 볼까요?', '다 채우지 않아도 흐름은 이어져요.', {modal: 'batch', label: '식사 남기기'}, 2);
  // 일반 문장(항상 후보)
  const l = todayLine(now); add('general', l.text, ph ? `${ph.type.name} 페이즈 ${ph.over ? '마무리' : `${ph.week}주차`}` : '', null, 1);
  return out;
}
// 하루 동안은 같은 한마디(새로고침마다 바뀌지 않게), 날마다 가중치 순서 안에서 돌린다.
/* 6.8.0 대표님: 마일로가 떠다니며 말한다. 조언(단백질·물 무게·아침·저녁 할 일)은 마일로 말풍선으로, 홈 한 줄은 그 밖의 말 */
export const MILO_KINDS = new Set(['protein', 'water', 'morning', 'evening']);
export function miloNote(db, today, now = new Date()) {
  const c = voiceCandidates(db, today, now).filter(x => MILO_KINDS.has(x.kind));
  return c.length ? c.reduce((a, b) => b.weight > a.weight ? b : a) : null;
}
export function homeVoice(db, today, now = new Date(), skipKind = '') {
  const c = voiceCandidates(db, today, now).filter(x => x.kind !== skipKind);
  const top = Math.max(...c.map(x => x.weight)), best = c.filter(x => x.weight >= top - 1);
  return pick(best.length ? best : c, seedOf(today + best.length));
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
export function voiceHTML(v, badgeHTML = '') {
  if (!v) return '';
  return `<div class="home-voice v-${esc(v.kind)}">${badgeHTML}<p class="hv-title">${esc(v.title)}</p>${v.sub ? `<p class="hv-sub">${esc(v.sub)}</p>` : ''}</div>`; /* 5.20.4 대표님: 히어로의 큰 버튼('식사 남기기'·'페이즈 보기' 등)은 아래 기록 버튼과 겹쳐 뺌 */
}

// 6.13.0 대표님: 떠다니는 마일로가 때에 맞춰 말하고, 말마다·얼굴을 누를 때마다 바로 할 수 있는 버튼을 준다.
// db는 예정까지 든 전체 기록, tracks는 기록하기로 고른 것(장기 휴식이면 운동은 빠져 들어온다).
const MEALS = [['아침', 5, 10.5, 7.5, '08:00'], ['점심', 10.5, 16, 12.5, '12:30'], ['저녁', 17, 22, 18.5, '19:00']]; // 이름, 먹은 걸로 보는 시간대, 묻기 시작하는 시각, 가운데 시각
const hourOf = d => d.getHours() + d.getMinutes() / 60;
const inMeal = (m, [name, from, to]) => { const d = new Date(m.loggedAt || NaN); return Number.isNaN(d.getTime()) ? m.slot === name : hourOf(d) >= from && hourOf(d) < to; };
const foodName = items => { const n = String(items[0].name || '').replace(/\s*\(.*?\)\s*/g, '').trim(), s = n.length > 9 ? `${n.slice(0, 9)}…` : n; return items.length > 1 ? `${s} 외 ${items.length - 1}` : s; };
const did = (db, today) => (db.workouts || []).some(w => w.date === today && !w.planned && w.status !== 'planned') || (db.settings?.restDates || []).includes(today);
export function todayPlanName(db, today) {
  const p = planFor(db, today); if (!p || p.rest || p.closed) return '';
  return (p.parts?.length ? p.parts.slice(0, 2).join('·') : String(p.title || '').replace(/\s*(데이|운동|하는 날)$/, '')).slice(0, 14);
}
const startLabel = name => !name ? '운동 시작' : /필라테스|요가|러닝|유산소|스트레칭/.test(name) ? `${name} 시작` : `${name} 운동 시작`;
export function mealNow(db, today, now = new Date()) {
  const h = hourOf(now), list = db.meals || [], cur = MEALS.find(m => h >= m[1] && h < m[2]) || null;
  const eaten = !!cur && list.some(m => m.date === today && inMeal(m, cur)); // 예정 식사도 '이미 정한 끼니'로 본다
  const y = cur && !eaten ? yesterdayMeal(list, today, cur[4]) : null;
  const next = cur && !eaten ? cur[0] : MEALS.find(m => h < m[1])?.[0] || (h < 17 ? '저녁' : '간식');
  return {cur, eaten, next, again: y && inMeal(y.items[0], cur) ? y : null};
}
// 지금 할 말(급한 것부터). left: 오늘 남은 단백질(목표가 없으면 null)
export function miloMoments(db, today, now = new Date(), {tracks = ['workout', 'meal', 'body'], left = null, live = false} = {}) {
  const out = [], h = hourOf(now), {cur, eaten, next, again} = mealNow(db, today, now);
  if (tracks.includes('workout')) {
    const w = (db.workouts || []).filter(x => x.date === today && x.finishedAt && !x.rest && !x.planned).sort((a, b) => String(b.finishedAt).localeCompare(String(a.finishedAt)))[0], ago = w ? now - new Date(w.finishedAt) : -1;
    if (ago >= 0 && ago < 90 * 6e4) {
      const parts = setsByPart(w.exercises || []), n = parts.reduce((s, p) => s + p[1], 0), p = Math.round(left || 0), eat = tracks.includes('meal');
      const tail = !eat || p < 10 ? '' : next === '저녁' && p <= 60 ? ` 저녁에 단백질 ${p}g이면 딱 좋아요.` : ` 오늘 단백질은 ${p}g 남았어요.`;
      out.push({id: `done-${w.id}`, title: `${n ? `${parts.slice(0, 2).map(x => x[0]).join('·')} ${n}세트` : String(w.title || '운동').slice(0, 14)}, 잘 해냈어요!${tail}`, acts: eat ? [{k: 'eat', label: `${next} 추천받기`}] : []});
    }
  }
  if (tracks.includes('meal') && cur && !eaten && h >= cur[3]) {
    // 그 끼니를 챙겨 적던 사람에게만 묻는다(아침을 거르는 사람에게 날마다 묻지 않게): 지난 7일에 이틀 이상
    const from = addDays(today, -7), days = new Set((db.meals || []).filter(m => !m.planned && m.date >= from && m.date < today && inMeal(m, cur)).map(m => m.date));
    if (days.size >= 2) out.push({id: `meal-${cur[0]}`, title: `${cur[0]} 드셨어요?`, acts: again ? [{k: 'again', label: `어제처럼 ${foodName(again.items)}`}, {k: 'meal', label: '다른 걸 먹었어요'}] : [{k: 'meal', label: '식사 남기기'}]});
  }
  if (tracks.includes('workout') && !live && h >= 11 && h < 22 && !did(db, today)) {
    const name = todayPlanName(db, today);
    if (planFor(db, today) && name) out.push({id: 'workout', title: `오늘은 ${name} 하는 날이에요.`, acts: [{k: 'workout', label: '운동 시작'}, {k: 'rest', label: '오늘은 쉴래요'}]});
  }
  return out;
}
// 얼굴을 누르면 여는 할 일: 때에 맞는 것 둘 + 늘 있는 셋
export function miloMenu(db, today, now = new Date(), {tracks = ['workout', 'meal', 'body'], live = false} = {}) {
  const top = [], {cur, next, again} = mealNow(db, today, now), wt = (db.body || []).some(b => b.date === today && Number(b.weight) > 0), body = tracks.includes('body') && !wt && {k: 'body', label: '체중 남기기'};
  if (live) top.push({k: 'workout', label: '하던 운동 이어 하기'});
  if (body && now.getHours() < 11) top.push(body);
  if (!live && tracks.includes('workout') && !did(db, today)) top.push({k: 'workout', label: startLabel(todayPlanName(db, today))});
  if (again && tracks.includes('meal')) top.push({k: 'again', label: `어제 ${cur[0]} 그대로 기록`});
  if (body && now.getHours() >= 11) top.push(body);
  return [...top.slice(0, 2), ...(tracks.includes('meal') ? [{k: 'voice', label: '말로 기록'}, {k: 'eat', label: `${next} 뭐 먹지`}] : []), {k: 'ask', label: '마일로에게 묻기'}];
}
