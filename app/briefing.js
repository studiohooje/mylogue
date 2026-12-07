// 5.13.53 대표님(목업 확정): 홈 위쪽 '브리핑' — 문장 옆 글자 버튼을 누르면 아래 카드에 오늘을 한 줄씩. 점수 없이 사실·칭찬만.
import {kg1} from './domain.js';
const num = v => Math.round(Number(v) || 0).toLocaleString('ko-KR');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// 입력: 이미 계산한 값들 → [{k, label, main, sub}]
export function briefLines({weight = null, kcal = 0, goal = 0, protein = 0, pgoal = 0, meals = 0, workout = null, week = 0, tomorrow = '', suppLeft = []} = {}){
  const out = [];
  if(weight && Number.isFinite(weight.now)){
    const d = Math.round((weight.now - weight.trend) * 10) / 10;
    out.push({k: 'w', label: '체중', main: `${kg1(weight.now)}kg`, sub: Number.isFinite(weight.trend) ? (Math.abs(d) < 0.1 ? '7일 평균과 같아요' : `7일 평균보다 ${kg1(Math.abs(d))}kg ${d < 0 ? '가벼워요' : '무거워요'}`) : ''});
  }
  if(meals > 0){
    const g = Number(goal) || 0, k = Math.round(Number(kcal) || 0), pg = Number(pgoal) || 0, p = Number(protein) || 0;
    out.push({k: 'f', label: '식단', main: `${num(k)}kcal${g ? ` · ${k > g ? `목표보다 ${num(k - g)}kcal 많아요` : k === g ? '목표에 딱 맞았어요' : `목표까지 ${num(g - k)}kcal 남았어요`}` : ''}`, sub: pg ? (p >= pg ? '단백질은 채웠어요' : `단백질 ${num(pg - p)}g 남았어요`) : ''});
  } else out.push({k: 'f', label: '식단', main: '아직 식사 기록이 없어요', sub: ''});
  if(workout) out.push({k: 'x', label: '운동', main: `${workout.title} ${workout.sets}세트`, sub: week > 0 ? `이번 주 ${week}번째` : ''});
  else if(week > 0) out.push({k: 'x', label: '운동', main: `이번 주 ${week}번 했어요`, sub: '오늘은 쉬어 가도 괜찮아요'});
  if(tomorrow) out.push({k: 'n', label: '내일', main: `${tomorrow} 날이에요`, sub: suppLeft.length ? `영양제 ${suppLeft.join(', ')} 남았어요` : ''});
  else if(suppLeft.length) out.push({k: 'n', label: '남은 것', main: `영양제 ${suppLeft.join(', ')}`, sub: ''});
  return out;
}
export const briefListHTML = lines => `<ul class="hb-list" aria-label="오늘 요약">${lines.map(l => `<li class="hb-${l.k}"><b>${esc(l.label)}</b><span>${esc(l.main)}${l.sub ? ` <em>· ${esc(l.sub)}</em>` : ''}</span></li>`).join('')}</ul>`;
export const briefToggleHTML = open => `<button type="button" class="hb-tog${open ? ' on' : ''}" data-hb-tog aria-expanded="${open}">오늘 요약<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
export const briefOpen = () => { try{ return localStorage.getItem('mylogue.heroBrief') === '1'; }catch{ return false; } };
export const setBriefOpen = v => { try{ localStorage.setItem('mylogue.heroBrief', v ? '1' : '0'); }catch{} };
