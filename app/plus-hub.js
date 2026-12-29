// 5.13.38 대표님(플러스 점검 C, 목업 확정): 분석 맨 위 '마이로그 플러스' 모음 칸.
// '이번 주 한 장'(운동·식단 한 가지·지난주 제안 결과)은 항상 보이고, 도구 10개는 접었다 폈다(펼친 상태 기억).
// 무료는 같은 자리에 미리보기와 열려 있는 도구만, 나머지는 회색 + '플러스'. 이 파일은 app.js를 import하지 않는다.
import {exGrowth, dietCause, weekFocus} from './insight-engine.js';
import {actualDB, workoutTotals} from './domain.js';
import {FEATURES, PRICE} from './plan.js';
import {weekName} from './date-bar.js';
import {PG_ICON} from './page-more.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const strip = h => String(h || '').replace(/<[^>]+>/g, '');
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
export const mondayOf = s => add(s, -((new Date(`${s}T12:00:00`).getDay() + 6) % 7));

// 도구: [이름, 아이콘(PG_ICON 열쇠), 더 보기 열쇠, 플러스 기능 id(null = 언제나 열림)]
export const HUB_TOOLS = [
  ['이번 주 리포트', 'spark', 'analysis:week', null], ['나만의 2주 실험', 'flask', 'analysis:exp', 'experiment'], ['목표 시뮬레이터', 'sliders', 'analysis:sim', 'simulator'],
  ['영양 심화 리포트', 'bars', 'food:micro', 'micro-report'], ['오늘 뭐 먹지', 'bowl', 'food:wte', 'what-to-eat'], ['더 나은 선택', 'swap', 'food:better', 'better-choice'],
  ['상황 대비 플랜', 'flag', 'food:sit', 'situation'], ['프로그램 자동 설계', 'list', 'workout:routine', 'program-auto'], ['AI에게 묻기', 'chat', 'analysis:coach', 'ai-chat'], ['기록이 알려 준 나', 'compass', 'analysis:journey', 'discovery']];
export const HUB_KEYS = new Set(HUB_TOOLS.map(t => t[2]).filter(k => k.startsWith('analysis:')));

// 지난주 제안 기억: {wk:'월요일', key, label, unit, food, diff}. 새 주가 되면 지난주 것과 이번 주 같은 영양소를 비교
export function suggestionResult(prev, cur, wk){
  if(!prev || prev.wk >= wk || !prev.food) return null;
  const now = cur?.m && cur.m.key === prev.key ? cur.m.diff : null;
  if(now == null) return {text: `지난주 제안(${prev.food} 줄이기) → 이번 주 ${prev.label}${prev.label === '칼로리' ? '는' : '는'} 목표 안이에요`, good: true};
  const r = v => `${v > 0 ? '+' : ''}${Math.round(v)}${prev.unit}`, better = now < prev.diff - (prev.unit === 'kcal' ? 50 : 5);
  return {text: `지난주 제안(${prev.food} 줄이기) → ${prev.label} ${r(prev.diff)}에서 ${r(now)}${better ? '로 줄었어요' : now > prev.diff + (prev.unit === 'kcal' ? 50 : 5) ? '로 늘었어요' : ', 비슷해요'}`, good: better};
}

export function weekCard(db, today){
  const A = actualDB(db), from = add(today, -6);
  const ws = (A.workouts || []).filter(w => !w.planned && !w.rest && w.date >= from && w.date <= today);
  const sets = ws.reduce((a, w) => a + (workoutTotals(w).sets || 0), 0), g = exGrowth(A, today), d = dietCause(A, today);
  const work = ws.length ? `운동 ${new Set(ws.map(w => w.date)).size}번 · ${sets}세트${g && /힘 \+/.test(g.title) ? ` — ${strip(g.title).split(',')[0]}` : ''}` : '';
  const diet = d ? strip(d.title).replace(/ — 가장 큰 몫은.*/, '') : '';
  return {work, diet, m: d?.m || null, from};
}

// 7.0.0 준비: store = 'app'(구독 가능) · 'soon'(앱인데 결제 준비 전) · 'web'(앱에서 구독 안내)
export function buyHTML(store = 'web'){
  const won = `월 ${PRICE.monthly.toLocaleString('ko-KR')}원`, year = `연 ${PRICE.yearly.toLocaleString('ko-KR')}원`;
  if (store === 'app') return `<div class="ph-buy"><button type="button" class="button" data-plus-buy="monthly">${won}으로 시작</button><button type="button" class="button" data-plus-buy="yearly">${year}으로 시작</button><button type="button" class="button secondary" data-plus-restore>구매 복원</button></div><p class="hint">고른 기간마다 자동으로 갱신돼요. 스토어 구독 설정에서 언제든 해지할 수 있어요. 계정을 지워도 구독은 스토어에서 따로 해지해야 해요. <a href="terms.html" target="_blank" rel="noopener">이용약관</a> · <a href="privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a></p>`;
  return `<p class="hint">${won} · ${year} · ${store === 'soon' ? '결제는 곧 열려요' : '구독은 마이로그 앱(플레이스토어·앱스토어)에서 할 수 있어요'}</p>`;
}
export function plusHubHTML({db = {}, today = '', plus = false, open = false, info = false, prev = null, can = () => true, store = 'web'} = {}){
  /* 5.13.41 대표님: '지난주 한 가지 → 결과'와 '이번 주 한 가지'는 여기 한 곳(식사 기록·단백질·운동·늦은 식사 중 하나, 기록만으로 정해져 기기마다 같음) */
  const c = weekCard(db, today), f = plus ? weekFocus(actualDB(db), today) : null, nowOne = f?.detail?.find(x => x[0] === '이번 주 한 가지');
  const lines = plus ? [c.work, c.diet, f && f.detail?.some(x => x[0] === '지난주 결과') ? f.title : '', nowOne ? `이번 주 한 가지: ${nowOne[1]}` : ''].filter(Boolean) : [c.work].filter(Boolean);
  const body = lines.length ? lines.map(l => `<span>${esc(l)}</span>`).join('') : '<span class="ph-empty">운동이나 식단을 며칠 남기면 이번 주 한 장이 만들어져요.</span>';
  const tools = HUB_TOOLS.map(([n, ic, key, f]) => { const ok = !f || can(f); return `<button type="button" class="ph-t${ok ? '' : ' lock'}" data-pg-sec="${key}"><i class="ph-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${PG_ICON[ic]||''}</svg></i>${/* 5.13.44 대표님(아이콘 목업 확정): 이모지 대신 더 보기와 같은 선 아이콘 */''}<span>${esc(n)}${ok ? '' : '<small>플러스</small>'}</span></button>`; }).join('');
  const infoHTML = info ? `<div class="ph-info"><b>플러스에서 달라지는 것</b><ul>${FEATURES.map(f => `<li><span>${esc(f.name)}</span><small>무료 ${f.free === 0 ? '잠금' : f.free === Infinity ? '전부' : f.ai ? `하루 ${f.free}번` : f.free} · 플러스 ${f.plus === Infinity ? '전부' : f.shown || (f.ai ? `하루 ${f.plus}번` : f.plus)}</small></li>`).join('')}</ul>${buyHTML(store)}</div>` : '';
  return `<section class="ph" aria-label="마이로그 플러스"><div class="ph-h"><h3>마이로그 <span class="pa-badge plus-cap">✦ 플러스</span></h3><small>${plus ? '사용 중' : `월 ${PRICE.monthly.toLocaleString('ko-KR')}원`}</small></div>
<div class="ph-week"><b>${plus ? `이번 주 한 장 · ${weekName(today)}` : '이번 주 한 장 (미리보기)'}</b><p>${body}${plus ? '' : '<span class="ph-more">이번 주 바꿀 한 가지와 지난주 제안 결과는 플러스에서 보여요.</span>'}</p></div>
<button type="button" class="ph-fold" data-plus-tools aria-expanded="${!!open}"><span>도구 ${HUB_TOOLS.length}개</span><em>${open ? '접기 ⌃' : '펼치기 ⌄'}</em></button>
${open ? `<div class="ph-grid">${tools}</div>` : ''}
${plus ? '' : `<button type="button" class="ph-cta" data-plus-info aria-expanded="${!!info}">플러스에서 달라지는 것</button>${infoHTML}`}</section>`;
}
