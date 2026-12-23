// 4.26.0 대표님 지시: 식사도 운동처럼 처음에 '언제 먹은 것인지'를 고른다.
// 방금 먹은 것(지금 · 정각 · −10분·−30분·−1시간) / 전에 먹은 것(오늘·어제·그제 + 시각 칩) / 앞으로 먹을 것 미리(예정 → 하루 칼로리·탄단지 미리 계산).
// 이 파일은 app.js를 import하지 않는다.
import {PG_ICON} from './page-more.js';
import {scopedKey, onStorageScopeChange} from './storage-scope.js';
import {dayOf, dayMin, nowDayMin, resetHourNow} from './day-reset.js';
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/* 5.18.23 하루가 바뀌는 시각 전(새벽)은 아직 어제. 분 비교도 그 하루 기준(00:44 → 24:44) */
export const todayStr = (now = new Date()) => dayOf(now);
export const nowHM = (now = new Date()) => `${pad(now.getHours())}:${pad(now.getMinutes())}`;
export const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const toMin = hm => { const [h, m] = String(hm || '0:0').split(':').map(Number); return (h || 0)*60 + (m || 0); };
const toHM = m => `${pad(Math.floor((m % 1440)/60))}:${pad(m%60)}`;
// 시각을 분만큼 옮긴다(자정을 넘으면 날짜도)
export function shiftWhen(date, time, mins){
 const base = resetHourNow()*60; let t = dayMin(time) + mins, d = date; // 날짜는 자정 말고 하루가 바뀌는 시각에서 넘어간다
 while (t < base) { t += 1440; d = addDays(d, -1); }
 while (t >= base + 1440) { t -= 1440; d = addDays(d, 1); }
 return {date: d, time: toHM(t)};
}
export const MEAL_HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
// 고를 수 있는 시각 칩: 오늘이면 전에 먹은 것은 지금 이전, 미리는 지금 이후만
export function hourChips(mode, date, now = new Date()){
 const today = todayStr(now), cur = nowDayMin(now);
 /* 2026-11-28 대표님: 13시에 13:30 예정을 넣고 싶음 → 미리는 지금 시도 남은 10분 칸(13:10~13:50)이 있으면 보인다 */return MEAL_HOURS.map(h => h*60).filter(m => date !== today || (mode === 'plan' ? m + 50 > cur : m <= cur)).map(toHM);
}
// 처음 고를 때 기본 시각
export function applyWhen(s, mode, now = new Date()){
 const today = todayStr(now), hm = nowHM(now), cur = nowDayMin(now);
 s.when = mode; s.hourOpen = null;
 if (mode === 'now') { s.date = today; s.time = hm; }
 else if (mode === 'past') { s.date = s.date && s.date < today ? s.date : today; s.time = s.date < today ? '12:00' : toHM(Math.max(0, Math.floor(cur/60)*60 - 60)); }
 else if (mode === 'plan' && s.date && s.date > today) { /* 앞날을 보고 있었으면 그 날 그대로 */ if (!s.time) s.time = '12:00'; }
 else if (mode === 'plan') { const next = Math.floor(cur/60)*60 + 60; if (next >= resetHourNow()*60 + 1440) { s.date = addDays(today, 1); s.time = '08:00'; } else { s.date = today; s.time = toHM(next); } }
 return s;
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// 4.29.x 대표님: 시 칩을 누르면 그 시의 10분 단위 칩(10시·10:10·…·10:50)으로 바뀌고, 같은 시를 다시 누르면 처음 시 칩으로.
// 줄 끝에는 늘 '직접 입력' 칸(지금 고른 시각)이 있어 10:35처럼 바로 고칠 수 있다. 다른 화면에서도 같은 부품을 쓴다.
// opts: {hours:['10:00',…], time:'HH:MM', openHour:null|숫자, attr:'data-q-when', minuteOk:(분 단위 'HH:MM')=>boolean}
export function hourMinuteChipsHTML({hours = [], time = '', openHour = null, attr = 'data-q-when', minuteOk = () => true, emptyHint = ''} = {}){
 const chip = (a, val, label, on) => `<button type="button" class="chip ${on ? 'active' : ''}" ${a}="${esc(val)}" aria-pressed="${on}">${esc(label)}</button>`;
 const curH = Number(String(time).slice(0, 2)), manual = `<label class="q-when-manual"><span class="sr-only">시각 직접 입력</span><input type="time" data-no-when ${attr}-manual value="${esc(time)}" step="60" inputmode="numeric"></label>`;
 if (openHour != null) {
  const h = pad(openHour), mins = [10, 20, 30, 40, 50].map(m => `${h}:${pad(m)}`).filter(minuteOk);
  return `<div class="chip-row q-hours q-mins">${chip(`${attr}-hour`, openHour, `${openHour}시`, true)}${mins.map(t => chip(`${attr}-time`, t, `${openHour}시 ${Number(t.slice(3))}분`, time === t)).join('')}${manual}</div>`;
 }
 return `<div class="chip-row q-hours">${hours.length ? hours.map(t => { const hh = Number(t.slice(0, 2)); return chip(`${attr}-hour`, hh, `${hh}시`, curH === hh); }).join('') : `<small class="hint">${esc(emptyHint)}</small>`}${manual}</div>`;
}
const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
const hm12 = t => { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h%12 || 12}:${pad(m)}`; };

// 운동 기록의 '어떻게 기록할까요?'(실시간 입력 / 한 번에 입력 / 의도적 휴식)와 같은 틀
export function mealWhenChooserHTML(altN = 0){
 /* 5.18.3 대표님: 선택지 등록 — 이미 넣은 예정 식사에 다른 조합(후보)을 더함. 예정이 있을 때만 보임(매번 여는 창이라 회색 칸은 군더더기) */
 const alt = altN ? `<button type="button" class="q-live-card alt" data-q-when="alt"><span class="q-live-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${PG_ICON.swap}</svg></span><span><b>선택지 등록</b></span></button>` : '';
 return `<div class="quick-flow q-live-start q-meal-start">
<button type="button" class="q-live-card live" data-q-when="now"><span class="q-live-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${PG_ICON.timer}</svg></span><span><b>방금 먹은 것</b></span></button>
<button type="button" class="q-live-card" data-q-when="past"><span class="q-live-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${PG_ICON.pen}</svg></span><span><b>전에 먹은 것</b></span></button>
<button type="button" class="q-live-card alt" data-q-when="plan"><span class="q-live-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${PG_ICON.cal}</svg></span><span><b>먹을 것 미리</b></span></button>${alt}</div>`;
}

export function mealWhenBarHTML(s, now = new Date()){
 if (!s.when) return '';
 const today = todayStr(now), dateLabel = s.date === today ? '오늘' : s.date === addDays(today, -1) ? '어제' : s.date === addDays(today, 1) ? '내일' : md(s.date);
 const title = s.when === 'now' ? `방금 먹은 것 · ${s.time || nowHM(now)}` : s.when === 'past' ? '전에 먹은 것' : s.when === 'plan' ? (s.altOf ? '선택지 등록 · 같은 시각 다른 조합' : '앞으로 먹을 것 · 예정') : '이 식사에 더하기';
 const chip = (attr, val, label, on) => `<button type="button" class="chip ${on ? 'active' : ''}" ${attr}="${esc(val)}">${esc(label)}</button>`;
 let rows = '';
 if (s.when === 'now') {
  const n = nowHM(now), top = `${pad(now.getHours())}:00`;
  rows = `<div class="chip-row">${chip('data-q-when-time', n, `지금 ${n}`, s.time === n && s.date === today)}${top !== n ? chip('data-q-when-time', top, `정각 ${top}`, s.time === top && s.date === today) : ''}${[-10, -30, -60].map(m => chip('data-q-when-shift', m, m === -60 ? '−1시간' : `−${-m}분`, false)).join('')}<label class="q-when-manual"><span class="sr-only">시각 직접 입력</span><input type="time" data-no-when data-q-when-manual value="${esc(s.time || n)}" step="60"></label></div>`;
 } else if (s.altOf) { /* 선택지는 원래 예정과 같은 날·시각 고정 */
 } else if (s.when === 'past' || s.when === 'plan') {
  const days = s.when === 'past' ? [[today, '오늘'], [addDays(today, -1), '어제'], [addDays(today, -2), '그제']] : [[today, '오늘'], [addDays(today, 1), '내일'], [addDays(today, 2), '모레']];
  /* 5.13.38 고른 날이 세 칸 밖(예: 나흘 뒤·지난주)이면 그 날 칸도 함께 — 다른 날을 눌러도 돌아올 수 있게 */if (s.date && !days.some(([d]) => d === s.date)) (s.date < days[0][0] === (s.when === 'past') ? days.push([s.date, md(s.date)]) : days.unshift([s.date, md(s.date)]));
  const hours = s.when === 'past' ? hourChips(s.when, s.date, now).reverse() : hourChips(s.when, s.date, now); // 전에 먹은 것은 가까운 시각부터
  const cur = nowDayMin(now), isToday = s.date === today;
  const minuteOk = t => !isToday || (s.when === 'plan' ? dayMin(t) > cur : dayMin(t) <= cur);
  rows = `<div class="chip-row">${days.map(([d, l]) => chip('data-q-when-date', d, l, s.date === d)).join('')}</div>${hourMinuteChipsHTML({hours, time: s.time, openHour: s.hourOpen ?? null, minuteOk, emptyHint: '고를 수 있는 시각이 없어요. 날짜를 바꾸거나 오른쪽 칸에 직접 적어 주세요.'})}${s.when === 'plan' ? '<p class="hint q-plan-note">예정으로 저장돼요. 하루 칼로리·탄단지에 \'예정 포함\'으로 미리 더해 볼 수 있고, 먹은 뒤 \'먹었어요\'를 누르면 확정돼요.</p>' : ''}`;
 }
 return `<section class="q-plan q-when-bar">${/* 6.7.0 대표님: '● 방금 먹은 것 / 입력 방식 바꾸기' 줄 → 전환 칸(고른 시각은 아래 칩에) */['now', 'past', 'plan'].includes(s.when) && !s.altOf ? `<div class="q-seg" role="group" aria-label="언제 먹은 것">${[['now', '방금 먹은 것'], ['past', '전에 먹은 것'], ['plan', '먹을 것 미리']].map(([k, l]) => `<button type="button" class="${s.when === k ? 'on' : ''}" data-q-when="${k}" aria-pressed="${s.when === k}">${l}</button>`).join('')}</div>` : `<div class="q-live-line"><span class="q-live-badge">${esc(title)}</span>${s.when === 'fixed' ? '' : '<button type="button" class="text-button" data-q-when-reset>입력 방식 바꾸기</button>'}</div>`}${s.when === 'now' ? '' : `<p class="q-when-at">${esc(dateLabel)} ${esc(hm12(s.time || '12:00'))}</p>`}${rows}</section>`;
}

// 시 칩·직접 입력 처리(화면 쪽 공용): 같은 시를 다시 누르면 접기, 다른 시면 그 시 정각으로 열기
export function toggleHour(s, hour, now = new Date()){
 const h = Number(hour);
 if (s.hourOpen === h) { s.hourOpen = null; return s; }
 s.hourOpen = h; s.time = `${pad(h)}:00`;
 /* 미리 고르는데 오늘 지금 시면 정각은 지났으니 다음 10분 칸으로 */const cur = nowDayMin(now);
 if (s.when === 'plan' && s.date === todayStr(now) && h*60 <= cur) s.time = toHM(Math.min(h*60 + 50, (Math.floor(cur/10) + 1)*10));
 return s;
}
// 5.13.38 출시 검토 D: 날짜 칩을 바꿨을 때 시각이 그 방식에 맞지 않으면 고친다 — 미리(예정)인데 오늘 이미 지난 시각, 전에 먹은 것인데 오늘 아직 안 온 시각
export function fitTimeToDate(s, now = new Date()){
 if (s.date !== todayStr(now) || !s.time) return s;
 const cur = nowDayMin(now), t = dayMin(s.time);
 if (s.when === 'plan' && t <= cur) { const n = (Math.floor(cur/10) + 1)*10; if (n < resetHourNow()*60 + 1440) s.time = toHM(n); else { s.date = addDays(s.date, 1); s.time = '08:00'; } }
 else if (s.when === 'past' && t > cur) s.time = toHM(Math.floor(cur/10)*10);
 return s;
}
export function setManualTime(s, value){
 if (!/^\d{2}:\d{2}$/.test(String(value || ''))) return false;
 s.time = value; s.hourOpen = Number(value.slice(0, 2)); return true;
}

// 5.15.0 홈: 음식을 담다 닫았을 때 '식사 적는 중 · 이어서 입력하기'(운동 카드와 같은 모양)
export function mealHeldCardHTML(q){
 const rows = q?.rows || []; if (!rows.length) return '';
 const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const names = rows.map(x => x.name).filter(Boolean);
 return `<section class="live-card" role="status"><span class="live-dot" aria-hidden="true"></span><span class="live-tx"><b>식사 적는 중</b><small>${e(names.slice(0, 2).join(' · '))}${names.length > 2 ? ` 외 ${names.length - 2}개` : ''} · ${rows.length}개 담음</small></span><button type="button" class="button live-resume" data-modal="meal">이어서 입력하기</button></section>`;
}

// 5.16.0 식사 초안을 이 기기에 저장(운동의 mylogue.live와 같은 방식, 계정별 키). 앱이 꺼져도 홈의 '이어서 입력하기'로 돌아온다.
const DRAFT_KEY = 'mylogue.mealdraft', DRAFT_MAX_AGE = 24*3600*1000;
export function saveMealDraft(q){ try { if (!q?.rows?.length) { localStorage.removeItem(scopedKey(DRAFT_KEY)); return; } localStorage.setItem(scopedKey(DRAFT_KEY), JSON.stringify({...q, picked: null, reg: null, query: '', savedAt: Date.now()})); } catch {} }
export function readMealDraft(now = Date.now()){ try { const r = JSON.parse(localStorage.getItem(scopedKey(DRAFT_KEY)) || 'null'); return r && Array.isArray(r.rows) && r.rows.length && now - (r.savedAt || 0) < DRAFT_MAX_AGE ? r : null; } catch { return null; } }
export { onStorageScopeChange as onMealScopeChange };
