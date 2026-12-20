// 5.18.16 대표님: 새 최고 세트는 어느 화면이든 같은 기준·같은 금색 ★.
// 기준: 같은 종목·기구·방식(한쪽씩 여부)으로 그날 이전에 한 세트 중 가장 높은 추정무게(무게×(1+횟수/30))를 넘으면. 지난 기록이 없으면 표시 안 함.
import {isBlankSet} from './domain.js';
export const e1 = s => isBlankSet(s) ? 0 : (+s.weight || 0) * (1 + (+s.reps || 0) / 30);
const key = x => `${x.exerciseId || x.name || ''}|${x.machineId || ''}`;
const real = w => !w.planned && !w.rest && !w.recalled;
export function prCheck(db, date, e){
  const k = key(e), base = {};
  const of = one => { if(base[one] == null){ let b = 0; for(const w of db?.workouts || []) if(real(w) && w.date < date) for(const x of w.exercises || []) if(key(x) === k) for(const s of x.sets || []) if(s.completed !== false && (s.side === 'single') === one) b = Math.max(b, e1(s)); base[one] = b; } return base[one]; };
  return s => { if(!s || s.completed === false) return false; const b = of(s.side === 'single'); return b > 0 && e1(s) > b; };
}
export const PR_STAR = '<span class="pr-star" aria-label="새 최고">★</span>';
