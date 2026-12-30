// 6.17.0 대표님(목업 '마일로 코칭'): 실시간 운동에서 세트를 끝낼 때마다 마일로가 한마디. AI를 부르지 않고 기록만 보고 고른다(비용 0, 인터넷 없이도).
// 윗줄 = 방금 어땠는지(WHAT), 아랫줄 = 다음에 뭘 할지(NEXT). 위에서부터 처음 맞는 규칙 하나씩, 같은 규칙이라도 세트마다 다른 문장.
// 비교는 같은 종목·기구·방식·한쪽씩 여부·단위로 한 세트끼리만(다른 기구 무게를 끌어오지 않음). 이 파일은 app.js를 import하지 않는다.
import {isAssisted, isBlankSet} from './domain.js';
import {nextSetGoal, stepFor} from './insight-engine.js';
import {e1} from './pr-mark.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = v => (Math.round(Number(v) * 100) / 100).toLocaleString('ko-KR');
const warm = x => x.type === '웜업', one = x => x.side === 'single', sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
export const tipOn = db => db?.settings?.miloTip !== false;

// 방금 세트를 둘러싼 사실들. left = 남은 세트(간편은 정한 세트, 자세히는 지난번 세트 수 기준, 모르면 null)
export function tipFacts(db, s, {left = null, same = true, target = 90} = {}){
  const x = (s.sets || []).at(-1); if(!x || x.timed) return null;
  const blank = isBlankSet(x), unit = x.unit || 'kg', assist = isAssisted({name: x.exercise?.name || '', exerciseId: x.exerciseId, machineId: x.machineId}), hard = v => assist ? -v : v;
  const like = y => !y.timed && y.completed !== false && (y.unit || 'kg') === unit && one(y) === one(x) && isBlankSet(y) === blank;
  /* 몇 세트째인지는 화면 번호처럼 모두 세고, 비교는 같은 조건끼리만(무게 적은 세트 뒤에 느낌만 남겨도 '첫 세트'가 아니게) */const here = s.sets.filter(y => !y.timed && y.exerciseId === x.exerciseId && (y.machineId || '') === (x.machineId || '')), hereWork = here.filter(y => !warm(y));
  const mine = here.filter(y => (y.variant || '') === (x.variant || '') && like(y)), work = mine.filter(y => !warm(y));
  const past = blank ? [] : (db.workouts || []).filter(w => !w.planned && !w.rest && !w.recalled && w.id !== s.workoutId && w.date <= s.date).sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .map(w => ({date: w.date, sets: (w.exercises || []).filter(e => e.exerciseId === x.exerciseId && (e.machineId || '') === (x.machineId || '') && (e.variant || '') === (x.variant || '')).flatMap(e => e.sets || []).filter(y => like(y) && !warm(y))})).filter(w => w.sets.length);
  const n = hereWork.length, before = work.slice(0, -1), pv = warm(x) ? null : before.at(-1) || null, p = past[0] || null, ps = p?.sets[n - 1] || null, old = [...past.flatMap(w => w.sets), ...before];
  const w = Number(x.weight) || 0, r = Number(x.reps) || 0, pain = !!db.checkins?.[s.date]?.pain, step = blank || !w ? null : stepFor(db, {exerciseId: x.exerciseId, machineId: x.machineId || null, unit});
  const dw = pv && !blank ? hard(w) - hard(Number(pv.weight) || 0) : 0, dr = pv && !blank ? r - pv.reps : 0;
  let streak = 1; for(let i = work.length - 2; i >= 0 && work[i].weight === x.weight && work[i].reps === x.reps; i--) streak++;
  let falls = 0; for(let i = work.length - 1; i > 0 && work[i].weight === work[i - 1].weight && work[i].reps < work[i - 1].reps; i--) falls++;
  const top = before.length ? Math.max(...before.map(y => hard(Number(y.weight) || 0))) : null, back = top != null && hard(w) < top;
  const g = !blank && w > 0 ? nextSetGoal([x], {assisted: assist, hold: pain, step}) : null;
  /* 올리기 권유: 12회 이상 채웠고, 무겁다고 하지 않았고, 같은 무게에서 크게 처지지 않았고, 마무리로 낮춘 세트가 아닐 때만 */
  const up = !!g?.up && !warm(x) && x.rpe !== 9 && !back && !(dw === 0 && dr <= -2) && !(assist && w <= 0);
  const vol = a => sum(a, y => (Number(y.weight) || 0) * (Number(y.reps) || 0)), days = p ? Math.round((new Date(`${s.date}T12:00`) - new Date(`${p.date}T12:00`)) / 864e5) : null;
  const known = left != null, rest = Number(x.restSec) || 0;
  return {x, blank, assist, unit, w, r, rpe: x.rpe || 0, n, warmN: here.length - n, isWarm: warm(x), one: one(x), pv, dw, dr, streak, falls, back, up, upW: up ? g.weight : null,
    downW: step && w > 0 ? Math.round((assist ? w + step : w - step) * 100) / 100 : null, steps: step && dw ? Math.round(Math.abs(dw) / step) : 1, pain, same, p, ps, days,
    first: !past.length, times: past.length + 1, pw: ps && !blank ? hard(w) - hard(Number(ps.weight) || 0) : 0, pr: ps && !blank ? r - ps.reps : 0,
    newTop: !blank && w > 0 && past.length && hard(w) > Math.max(...old.map(y => hard(Number(y.weight) || 0))), oldTop: past.length ? Math.max(...past.flatMap(q => q.sets).map(y => hard(Number(y.weight) || 0))) : null,
    repBest: (l => l.length && past.length ? r - Math.max(...l) : null)(old.filter(y => Number(y.weight) === w).map(y => Number(y.reps) || 0)),
    newE1: !blank && !assist && w > 0 && past.length && e1(x) > Math.max(...old.map(e1)), volOver: !assist && p && w > 0 && vol(work) > vol(p.sets) && vol(before) <= vol(p.sets), repsOver: p && !blank && sum(work, y => y.reps) > sum(p.sets, y => y.reps) && sum(before, y => y.reps) <= sum(p.sets, y => y.reps),
    left: known ? left : p ? p.sets.length - n : null, plan: known, rest, target, short: rest > 0 && rest < target * 0.6, long: rest > target * 2, total: s.sets.filter(y => !y.timed && !warm(y)).length, seed: s.sets.length + Number(String(s.date).slice(-2)),
    U: unit === 'level' ? '단계' : unit, W: w > 0 ? `${num(w)}${unit === 'level' ? '단계' : unit}` : '맨몸', prevFeel: hereWork.at(-2)?.rpe || 0};
}
const oneOf = (v, a, b) => v >= a && v <= b;
const FEEL = {5: '가볍', 7: '보통', 9: '무겁'};
const wk = d => d >= 60 ? `${Math.floor(d / 30)}달` : d >= 14 ? `${Math.floor(d / 7)}주` : `${d}일`;

// [이름, 조건, 문장들] — 방금 세트가 어땠는지
export const WHAT = [
  // 무게를 적지 않은 간편 세트: 느낌의 흐름
  ['b-light-first', f => f.blank && f.n === 1 && f.rpe === 5, () => ['가볍게 출발했어요', '첫 세트, 몸이 가볍네요']],
  ['b-mid-first', f => f.blank && f.n === 1 && f.rpe === 7, () => ['첫 세트 딱 좋았어요', '적당한 무게로 시작했어요']],
  ['b-heavy-first', f => f.blank && f.n === 1 && f.rpe === 9, () => ['첫 세트부터 묵직했어요', '무거운 첫 세트를 해냈어요']],
  ['b-light-heavy', f => f.blank && f.prevFeel === 5 && f.rpe === 9, () => ['갑자기 무거워졌어요', '가볍다가 확 무거워졌네요']],
  ['b-light-mid', f => f.blank && f.prevFeel === 5 && f.rpe === 7, () => ['이제 자극이 오기 시작해요', '슬슬 힘이 들어가네요']],
  ['b-mid-heavy', f => f.blank && f.prevFeel === 7 && f.rpe === 9, () => ['힘든 세트를 버텨 냈어요', '묵직한 데까지 왔어요']],
  ['b-heavy-mid', f => f.blank && f.prevFeel === 9 && f.rpe === 7, () => ['아까보다 한결 나았어요', '다시 힘이 돌아왔어요']],
  ['b-heavy-light', f => f.blank && f.prevFeel === 9 && f.rpe === 5, () => ['훨씬 가벼워졌어요', '잘 쉬었나 봐요, 가벼웠네요']],
  ['b-mid-light', f => f.blank && f.prevFeel === 7 && f.rpe === 5, () => ['몸이 풀렸나 봐요', '아까보다 가벼웠네요']],
  ['b-light-3', f => f.blank && f.rpe === 5 && f.n >= 3, f => [`${f.n}세트째도 가벼웠어요`, '아직 힘이 남아 있네요']],
  ['b-light-2', f => f.blank && f.rpe === 5, () => ['두 세트 연속 가벼웠어요', '여유 있게 해냈어요']],
  ['b-heavy-3', f => f.blank && f.rpe === 9 && f.n >= 3, f => [`힘든 세트를 ${f.n}번째 해냈어요`, '끝까지 묵직하게 했어요']],
  ['b-heavy-2', f => f.blank && f.rpe === 9, () => ['무거운데도 이어 갔어요', '두 번째도 묵직하게 해냈어요']],
  ['b-mid-4', f => f.blank && f.n >= 4, f => [`${f.n}세트까지 꾸준해요`, `흔들림 없이 ${f.n}세트째예요`]],
  ['b-mid', f => f.blank, f => [`${f.n}세트도 안정적이었어요`, '같은 느낌으로 이어 갔어요']],
  // 웜업
  ['w-1', f => f.isWarm && f.warmN === 1 && f.r >= 15, () => ['가볍게 많이 풀었어요', '웜업 좋았어요']],
  ['w-1b', f => f.isWarm && f.warmN === 1, () => ['웜업 한 세트 했어요', '몸을 깨웠어요']],
  ['w-2', f => f.isWarm && f.warmN === 2, () => ['웜업 두 세트째예요', '몸이 따뜻해졌어요']],
  ['w-3', f => f.isWarm, f => [`웜업 ${f.warmN}세트째예요`, '충분히 풀었어요']],
  // 기록을 넘었을 때(지난 기록이 있을 때만)
  ['a-top', f => f.assist && f.newTop && f.r >= 8, f => [`보조를 ${f.W}까지 줄였어요`, '가장 적은 도움으로 해냈어요']],
  ['a-top-low', f => f.assist && f.newTop, f => [`보조 ${f.W}에 처음 도전했어요`, '도움을 더 줄여 봤어요']],
  ['top-1', f => f.newTop && f.r === 1, f => [`${f.W}를 처음 들었어요`, `${f.W} 한 번, 새 무게예요`]],
  ['top-3', f => f.newTop && f.r <= 3, f => [`${f.W}는 처음이에요. ${f.r}회 들었어요`, `새 무게 ${f.W}를 ${f.r}회 했어요`]],
  ['top-6', f => f.newTop && f.r <= 6, f => [`처음 드는 ${f.W}, ${f.r}회 해냈어요`, `새 무게 ${f.W}로 ${f.r}회예요`]],
  ['top-9', f => f.newTop && f.r <= 9, f => [`${f.W}는 처음인데 ${f.r}회나 했어요`, `처음 든 ${f.W}로 ${f.r}회 했어요`]],
  ['top-11', f => f.newTop && f.r <= 11, f => [`${f.W}가 처음인데 여유 있네요`, `새 무게 ${f.W}를 ${f.r}회 채웠어요`]],
  ['top-12', f => f.newTop, f => [`${f.W}는 처음이에요. ${f.r}회까지 했어요`, `새 무게로 ${f.r}회를 채웠어요`]],
  ['rep-5', f => f.w && f.repBest >= 5, f => [`${f.W}로 ${f.repBest}회나 더 했어요`, `${f.W} 최고 횟수를 훌쩍 넘었어요`]],
  ['rep-3', f => f.w && f.repBest >= 3, f => [`${f.W} 최고보다 ${f.repBest}회 더 했어요`, `${f.W}로 ${f.r}회는 처음이에요`]],
  ['rep-2', f => f.w && f.repBest === 2, f => [`${f.W} 최고보다 2회 더 했어요`, `${f.W}로 가장 많이 했어요`]],
  ['rep-1', f => f.w && f.repBest === 1, f => [`${f.W} 최고를 1회 넘었어요`, `딱 1회 더, ${f.W} 최고예요`]],
  ['rep-body', f => !f.blank && !f.w && f.repBest >= 1, f => [`맨몸 최고 횟수를 ${f.repBest}회 넘었어요`, `맨몸으로 ${f.r}회는 처음이에요`]],
  ['e1-1', f => f.newE1, f => ['무게와 횟수를 합치면 최고예요', `${f.W} × ${f.r}회, 지금까지 중 최고예요`]],
  // 첫 세트
  ['f-new-hi', f => f.first && f.n === 1 && f.r >= 15, f => [`첫 기록부터 ${f.r}회예요`, '첫 세트, 가뿐했어요']],
  ['f-new-mid', f => f.first && f.n === 1 && f.r >= 8, f => [`첫 기록은 ${f.r}회예요`, '무게가 잘 맞아 보여요']],
  ['f-new-low', f => f.first && f.n === 1 && f.r >= 4, f => [`묵직하게 ${f.r}회로 시작했어요`, '첫 세트부터 묵직했어요']],
  ['f-new-body', f => f.first && f.n === 1 && !f.w, f => [`맨몸으로 ${f.r}회 시작했어요`, '첫 세트를 해냈어요']],
  ['f-new-1', f => f.first && f.n === 1, f => [`${f.W}, 꽤 무거웠죠`, '큰 무게로 시작했어요']],
  ['f-gap-90', f => f.n === 1 && f.days >= 90, f => [`${wk(f.days)} 만이에요. 반가워요`, `${wk(f.days)} 만에 다시 시작했어요`]],
  ['f-gap-30', f => f.n === 1 && f.days >= 30, f => [`${wk(f.days)} 만에 돌아왔어요`, `오랜만인데 ${f.r}회 했어요`]],
  ['f-gap-14', f => f.n === 1 && f.days >= 14, f => [`${wk(f.days)} 만인데 감이 살아 있어요`, `${wk(f.days)} 만의 첫 세트예요`]],
  ['f-up-more', f => f.n === 1 && f.pw > 0 && f.pr > 0, () => ['지난번보다 무겁게, 더 많이 했어요', '무게도 횟수도 지난번을 넘었어요']],
  ['f-up-same', f => f.n === 1 && f.pw > 0 && f.pr === 0, () => ['무게를 올리고도 횟수는 그대로예요', '더 무거운데 똑같이 해냈어요']],
  ['f-up-2', f => f.n === 1 && f.pw > 0 && f.pr >= -2, () => ['지난번보다 무겁게 시작했어요', '첫 세트부터 무게를 올렸어요']],
  ['f-up-less', f => f.n === 1 && f.pw > 0, f => [`더 무거운 ${f.W}로 시작했어요`, '오늘은 무게 쪽으로 갔네요']],
  ['f-eq-3', f => f.n === 1 && f.pw === 0 && f.pr >= 3, f => [`지난번 첫 세트보다 ${f.pr}회 더 했어요`, `같은 무게로 ${f.pr}회 늘었어요`]],
  ['f-eq-1', f => f.n === 1 && f.pw === 0 && f.pr >= 1, f => [`지난번보다 ${f.pr}회 더 했어요`, `출발이 ${f.pr}회 앞서요`]],
  ['f-eq-0', f => f.n === 1 && f.pw === 0 && f.ps && f.pr === 0, () => ['지난번과 똑같이 출발했어요', '첫 세트, 지난번 그대로예요']],
  ['f-eq-m2', f => f.n === 1 && f.pw === 0 && f.ps && f.pr >= -2, f => [`지난번보다 ${-f.pr}회 적지만 괜찮아요`, '첫 세트는 몸 푸는 셈 쳐요']],
  ['f-eq-less', f => f.n === 1 && f.pw === 0 && f.ps, f => ['오늘은 조금 무겁게 느껴지나 봐요', `${f.r}회로 차분히 시작했어요`]],
  ['f-dn-more', f => f.n === 1 && f.pw < 0 && f.pr > 0, () => ['무게를 낮추고 횟수를 늘렸어요', '가볍게, 대신 더 많이 했어요']],
  ['f-dn', f => f.n === 1 && f.pw < 0, () => ['지난번보다 가볍게 시작했어요', '낮은 무게부터 차근차근이네요']],
  // 지난번 운동 전체를 넘어선 순간
  ['t-10', f => f.total >= 10 && f.total % 10 === 0, f => [`오늘 ${f.total}세트째예요`, `벌써 ${f.total}세트를 했어요`]],
  ['vol', f => f.volOver && f.left > 0, f => [`${f.n}세트 만에 지난번 볼륨을 넘었어요`, '세트가 남았는데 벌써 지난번을 넘었어요']],
  ['vol-end', f => f.volOver, () => ['지난번 볼륨을 넘어섰어요', '지난번보다 더 많이 들었어요']],
  ['reps-over', f => f.repsOver, () => ['지난번 총 횟수를 넘었어요', '횟수를 다 합치면 지난번보다 많아요']],
  // 앞 세트보다 무겁게
  ['a-up', f => f.assist && f.dw > 0, f => [`보조를 줄이고 ${f.r}회 했어요`, '도움을 덜 받고 해냈어요']],
  ['a-dn', f => f.assist && f.dw < 0, f => [`보조를 늘려 ${f.r}회 채웠어요`, '도움을 받아 끝까지 했어요']],
  ['u-more', f => f.dw > 0 && f.dr > 0, f => [`무게를 올렸는데 ${f.dr}회 더 했어요`, '더 무거운데 더 많이 했어요']],
  ['u-same-2', f => f.dw > 0 && f.dr === 0 && f.steps >= 2, f => [`${f.steps}칸 올리고도 ${f.r}회 그대로예요`, '크게 올렸는데 거뜬했어요']],
  ['u-same', f => f.dw > 0 && f.dr === 0, f => [`한 칸 올리고도 ${f.r}회 그대로예요`, '무게만 올라가고 횟수는 그대로예요']],
  ['u-2', f => f.dw > 0 && f.dr >= -2, f => [`${f.W}로 올려서 ${f.r}회, 잘 버텼어요`, '올린 무게를 잘 받아 냈어요']],
  ['u-5', f => f.dw > 0 && f.dr >= -5, f => [`${f.W}에서 ${f.r}회 했어요`, `무게를 올려 ${f.r}회 했어요`]],
  ['u-less', f => f.dw > 0 && f.r <= 3, f => [`${f.W}, 확 무거워졌죠`, `묵직한 ${f.W}를 ${f.r}회 들었어요`]],
  ['u-less2', f => f.dw > 0, f => [`${f.W}는 확실히 묵직하네요`, `무게를 올리니 ${f.r}회예요`]],
  // 앞 세트보다 가볍게
  ['d-10', f => f.dw < 0 && f.dr >= 8, f => [`무게를 낮추고 ${f.dr}회 더 했어요`, `마무리로 ${f.r}회나 했어요`]],
  ['d-3', f => f.dw < 0 && f.dr >= 3, f => [`낮춘 무게로 ${f.r}회 채웠어요`, `가볍게 바꿔 ${f.dr}회 더 했어요`]],
  ['d-1', f => f.dw < 0 && f.dr >= 1, f => [`낮추니 ${f.dr}회 더 나왔어요`, '무게를 낮추고 횟수를 살렸어요']],
  ['d-0', f => f.dw < 0 && f.dr === 0, f => [`무게를 낮춰 ${f.r}회를 지켰어요`, '횟수를 지키려고 잘 낮췄어요']],
  ['d-less', f => f.dw < 0, () => ['낮췄는데도 힘들었죠', '힘이 꽤 빠진 것 같아요']],
  // 같은 무게, 횟수 변화
  ['s-p5', f => f.dr >= 5, f => [`같은 무게로 ${f.dr}회나 늘었어요`, '아까는 몸이 덜 풀렸나 봐요']],
  ['s-p3', f => f.dr >= 3, f => [`아까보다 ${f.dr}회 더 했어요`, '몸이 풀리니 더 나오네요']],
  ['s-p2', f => f.dr === 2, () => ['아까보다 2회 더 했어요', '2회 늘었어요. 힘이 붙었네요']],
  ['s-p1', f => f.dr === 1, () => ['아까보다 1회 더 했어요', '한 번 더 해냈어요']],
  ['s-m1-3', f => f.dr === -1 && f.falls >= 3, () => ['조금씩 줄어도 잘 버티고 있어요', '1회씩만 줄었어요. 꾸준해요']],
  ['s-m1', f => f.dr === -1, () => ['1회 차이, 거의 그대로예요', '1회만 줄었어요. 잘 버텼어요']],
  ['s-m2-2', f => f.dr === -2 && f.falls >= 2, () => ['힘이 조금씩 빠지고 있어요', '두 세트째 줄고 있어요']],
  ['s-m2', f => f.dr === -2, f => [`2회 줄었지만 ${f.r}회 했어요`, '2회 줄었어요. 자연스러워요']],
  ['s-m4-2', f => f.dr >= -4 && f.dr < 0 && f.falls >= 2, f => [`연속으로 줄어서 ${f.r}회예요`, '힘을 많이 쓴 세트예요']],
  ['s-m4', f => f.dr >= -4 && f.dr < 0, f => [`${-f.dr}회 줄었어요`, `아까보다 ${-f.dr}회 적어요`]],
  ['s-m7', f => f.dr >= -7 && f.dr < 0, f => [`${-f.dr}회가 뚝 줄었어요`, '힘이 많이 빠졌나 봐요']],
  ['s-m8', f => f.dr < 0, f => [`횟수가 ${f.pv.reps}회에서 ${f.r}회로 줄었어요`, '거의 다 쏟아 냈네요']],
  // 앞 세트와 똑같이: 지난번 같은 세트와 비교, 오늘 세트 수, 이어진 횟수
  ['p-w', f => f.n > 1 && f.pw > 0 && f.pr >= 0, f => [`지난번 ${f.n}세트보다 무겁게 했어요`, `${f.n}세트도 지난번보다 무거워요`]],
  ['p-r3', f => f.n > 1 && f.ps && f.pw === 0 && f.pr >= 3, f => [`지난번 ${f.n}세트보다 ${f.pr}회 더예요`, `이 세트에서 ${f.pr}회나 앞서요`]],
  ['p-r1', f => f.n > 1 && f.ps && f.pw === 0 && f.pr >= 1, f => [`지난번 ${f.n}세트보다 ${f.pr}회 많아요`, `지난번보다 ${f.pr}회 앞서고 있어요`]],
  ['k-5', f => f.streak >= 5, f => [`${f.streak}세트 내내 ${f.r}회예요`, `${f.streak}세트째 한결같아요`]],
  ['k-4', f => f.streak === 4, f => [`네 세트 모두 ${f.r}회예요`, '네 세트째 흔들림이 없어요']],
  ['k-3', f => f.streak === 3, f => [`세 세트 연속 ${f.r}회예요`, '세 세트째 똑같이 해냈어요']],
  ['k-2-hi', f => f.streak === 2 && f.r >= 12, f => [`이번에도 ${f.r}회를 채웠어요`, `두 번 다 ${f.r}회, 여유 있네요`]],
  ['k-2', f => f.streak === 2, f => [`이번에도 ${f.r}회예요`, `${f.r}회를 그대로 지켰어요`]],
  ['any', () => true, f => [`${f.n}세트, ${f.r}회 했어요`, `${f.r}회 잘 해냈어요`]]
];

const W = f => ({k: 'w', v: f.upW}), REST = {k: 'rest'}, DOWN = f => f.downW > 0 ? {k: 'w', v: f.downW} : null, upTxt = f => f.assist ? '보조를 한 칸 줄여' : '한 칸 올려';
// [이름, 조건, 문장들, 버튼(없으면 말만)] — 다음에 뭘 할지
export const NEXT = [
  ['pain-heavy', f => f.pain && f.rpe === 9, () => ['통증이 있는 날이에요. 여기서 멈춰도 돼요', '무리하지 말고 가볍게 바꿔요']],
  ['pain', f => f.pain, () => ['통증이 있는 날이니 무게는 그대로 가요', '아프면 바로 멈춰도 괜찮아요']],
  ['warm-1', f => f.isWarm && f.warmN === 1, () => ['조금 더 풀거나 바로 본세트로 가요', '한 세트 더 풀어도 좋아요']],
  ['warm-2', f => f.isWarm && f.warmN === 2, () => ['이제 본세트로 가도 좋아요', '몸이 풀렸으면 본세트로 가요']],
  ['warm-3', f => f.isWarm, () => ['힘을 아껴서 본세트로 가요', '이제 본세트 차례예요']],
  ['ss', f => !f.same && f.x.ss, () => ['숨 고르고 짝 운동으로 가요', '이제 짝 운동 차례예요']],
  // 정한 세트(간편)나 지난번 세트 수를 다 채웠을 때
  ['end-up', f => f.left === 0 && f.up && f.upW != null, f => [`다음번엔 ${num(f.upW)}${f.U}로 시작해 봐요`, `다음엔 ${num(f.upW)}${f.U}가 어울려요`]],
  ['end-plan', f => f.left === 0 && f.plan, () => ['정한 세트를 다 했어요', '이 종목은 여기까지예요. 수고했어요']],
  ['end-drop', f => f.left === 0 && f.dr <= -3, () => ['지난번만큼 했어요. 여기서 마쳐도 돼요', '충분히 했어요. 다음 운동으로 가도 돼요']],
  ['end', f => f.left === 0, () => ['지난번 세트 수를 다 채웠어요', '여기서 마쳐도, 한 세트 더 해도 좋아요']],
  ['over-1', f => f.left === -1, () => ['지난번보다 한 세트 더 했어요', '한 세트를 더 얹었네요']],
  ['over-2', f => f.left < -1, f => [`지난번보다 ${-f.left}세트 더 했어요`, '이만하면 다음 운동으로 가도 돼요']],
  ['other', f => !f.same, () => ['숨 고르고 다음 운동으로 가요', '이제 다음 운동 차례예요']],
  // 많이 줄었을 때: 짧게 쉬었으면 쉬기, 두 번째면 무게 낮추기
  ['drop-short', f => f.dw === 0 && f.dr <= -2 && f.short, f => [`${f.rest}초밖에 안 쉬었어요. 더 쉬고 가요`, '쉬는 시간이 짧았어요. 조금 더 쉬어요'], () => REST],
  ['drop-8', f => f.dw === 0 && f.dr <= -6 && f.downW > 0, f => [f.assist ? '보조를 한 칸 늘려 볼까요' : '한 칸 낮춰서 횟수를 살려 볼까요', '무리하지 말고 한 칸 조절해요'], DOWN],
  ['drop-again', f => f.dw === 0 && f.falls >= 2 && f.dr <= -2 && f.downW > 0, f => [f.assist ? '보조를 한 칸 늘려도 좋아요' : '한 칸 낮추면 자세가 살아나요', '한 칸 바꾸면 횟수가 돌아와요'], DOWN],
  ['drop-3', f => f.dw === 0 && f.dr <= -3, f => [`조금 더 쉬고 ${f.r}회만 채워도 좋아요`, '숨이 돌아올 때까지 쉬어요'], () => REST],
  ['drop-2', f => f.dw === 0 && f.dr === -2, f => [`다음은 ${f.r}회면 충분해요`, '30초만 더 쉬면 나아져요'], () => REST],
  ['up-low', f => f.dw > 0 && f.r <= 4 && f.downW > 0, f => [f.assist ? '힘들면 보조를 조금 늘려요' : '버거우면 한 칸 낮춰도 좋아요', '자세가 흔들렸으면 한 칸 조절해요'], DOWN],
  ['up-drop', f => f.dw > 0 && f.dr <= -5, f => [`이 무게로 ${f.r + 1}회를 노려 봐요`, '올린 무게에 몸이 익을 시간이에요']],
  // 올릴 때
  ['up-last', f => f.up && f.left === 1 && f.upW != null, f => [`마지막 세트는 ${upTxt(f)} 볼까요`, `마지막이니 ${upTxt(f)} 봐요`], W],
  ['up-20', f => f.up && f.r >= 20 && f.upW != null, f => [`${f.r}회면 너무 가벼워요. ${upTxt(f)} 봐요`, `이제 ${upTxt(f)} 갈 때예요`], W],
  ['up-15', f => f.up && f.r >= 15 && f.upW != null, f => [`힘이 남네요. ${upTxt(f)} 볼까요`, `여유 있어요. ${upTxt(f)} 봐요`], W],
  ['up-light', f => f.up && f.rpe === 5 && f.upW != null, f => [`가벼웠다면 ${upTxt(f)} 봐요`, `다음은 ${upTxt(f)} 볼까요`], W],
  ['up-new', f => f.up && f.newTop && f.upW != null, f => [`여유 있었다면 ${upTxt(f)} 봐요`, `더 되겠다 싶으면 ${upTxt(f)} 봐요`], W],
  ['up-12', f => f.up && f.upW != null, f => [`${f.r}회를 채웠으니 ${upTxt(f)} 볼까요`, `${upTxt(f)} 10회쯤 해 볼까요`], W],
  ['up-free', f => f.up, f => [`다음은 ${upTxt(f)} 볼까요`, `${f.r}회면 조금 더 무겁게 가도 돼요`]],
  ['body-20', f => !f.blank && !f.w && f.r >= 20, () => ['천천히 내려가면 더 자극이 와요', '아래에서 1초 멈춰 봐요']],
  ['body', f => !f.blank && !f.w && f.r >= 10, f => [`다음은 ${f.r + 1}회를 노려 봐요`, '내려갈 때 천천히 가 봐요']],
  ['body-low', f => !f.blank && !f.w, f => [`${f.r}회씩 세트를 쌓아 가요`, '쉬고 같은 횟수로 가요']],
  // 새 무게·무거운 세트 뒤
  ['heavy-1', f => !f.blank && f.r <= 3 && f.target < 150, () => ['무거운 세트였어요. 넉넉히 쉬어요', '큰 힘을 썼으니 더 쉬고 가요'], () => REST],
  ['heavy-1b', f => !f.blank && f.r <= 3, () => ['서두르지 말고 충분히 쉬어요', '호흡부터 가다듬어요']],
  ['new-top', f => f.newTop, () => ['다음 세트도 이 무게로 가 볼까요', '이 무게에 한 번 더 익숙해져요']],
  // 느낌(간편)
  ['feel-9-last', f => f.rpe === 9 && f.left === 1, () => ['한 세트 남았어요. 넉넉히 쉬고 마무리해요', '마지막 하나, 숨부터 골라요']],
  ['feel-9', f => f.rpe === 9 && f.prevFeel === 9, () => ['계속 무거우면 조금 가볍게 해도 좋아요', '무게를 조금 낮춰도 괜찮아요']],
  ['feel-9b', f => f.rpe === 9, () => ['숨부터 고르고 천천히 가요', '30초 더 쉬면 훨씬 나아요'], () => REST],
  ['feel-5-2', f => f.rpe === 5 && f.prevFeel === 5, () => ['계속 가벼우면 무게를 조금 올려 봐요', '한 칸 올려도 될 것 같아요']],
  ['feel-5', f => f.rpe === 5, () => ['다음은 조금 더 묵직하게 가 볼까요', '힘이 남으면 몇 회 더 해 봐요']],
  // 쉬는 시간
  ['rest-short', f => f.short && f.n > 1 && f.dr >= 0 && !f.blank, () => ['짧게 쉬고도 해냈네요. 물 한 모금 해요', '쉬는 시간이 짧아도 거뜬하네요']],
  ['rest-long', f => f.long && f.n > 1, f => [`${Math.round(f.rest / 60)}분 쉬었어요. 이번엔 조금 짧게 가요`, '몸이 식기 전에 다음 세트로 가요']],
  // 남은 세트와 목표 횟수
  ['last-11', f => f.left === 1 && !f.blank && oneOf(f.r, 10, 11), f => [`마지막 세트, ${12 - f.r}회 더 노려 봐요`, '마지막 한 세트예요. 12회까지 가 봐요']],
  ['last-back', f => f.left === 1 && f.back, () => ['마지막은 자세에 집중해요', '마지막 한 세트, 천천히 해요']],
  ['last', f => f.left === 1, () => ['마지막 한 세트 남았어요', '이제 하나만 더 하면 돼요']],
  ['back', f => f.back, () => ['낮춘 무게는 천천히, 끝까지 움직여요', '가벼울수록 자세를 챙겨요']],
  ['near-11', f => !f.blank && f.r === 11, () => ['1회만 더 하면 무게를 올릴 때예요', '12회까지 딱 하나 남았어요']],
  ['near-10', f => !f.blank && f.r === 10, () => ['2회 더 되면 한 칸 올려 봐요', '12회까지 두 번 남았어요']],
  ['one-side', f => f.one && f.n <= 2, () => ['반대쪽도 같은 횟수로 맞춰요', '양쪽 횟수를 똑같이 가요']],
  ['left-3', f => f.left >= 3 && (f.blank || f.n === 1), f => [`${f.left}세트 남았어요. 힘을 나눠 써요`, '아직 초반이에요. 천천히 가요']],
  ['left-2', f => f.left === 2, () => ['두 세트 남았어요', '두 번만 더 하면 돼요']],
  ['mid-9', f => !f.blank && f.r >= 8, f => [`같은 무게로 ${f.r + 1}회 해 볼까요`, '한 번만 더 늘려 봐요']],
  ['mid-6', f => !f.blank && f.r >= 6, f => [`이 무게로 ${f.r + 1}회를 노려 봐요`, '무게는 그대로, 1회만 더요']],
  ['mid-4', f => !f.blank, () => ['무거운 편이에요. 1분은 더 쉬어요', '숨이 고르게 될 때까지 쉬어요']],
  ['any-1', f => f.n === 1, () => ['이 느낌 그대로 다음 세트로 가요', '숨 고르고 두 번째로 가요']],
  ['any', () => true, () => ['숨 고르고 다음 세트로 가요', '물 한 모금 마시고 가요']]
];
const say = (list, f) => { const r = list.find(x => x[1](f)), t = r[2](f); return {id: r[0], text: t[f.seed % t.length], act: r[3]?.(f) || null}; };
export function setTip(db, s, opt){ const f = tipFacts(db, s, opt); return f && {what: say(WHAT, f), next: say(NEXT, f), f}; }

const FACE = [[/^(a-top|top|rep|e1|vol|reps-over)/, 'yay'], [/^(b-heavy|s-m[478]|d-less|u-less)/, 'look'], [/^w-/, 'hi']];
// 6.17.1 대표님: '운동 종료' 옆에, 실수로 꺼지지 않게(끌 때만 한 번 묻는다 — app-actions). 글자는 누르면 되는 일
export const tipChipHTML = on => `<button type="button" class="tip-sw${on ? ' on' : ''}" data-milo-tip aria-label="마일로 코칭 ${on ? '끄기' : '받기'}"><img src="art/milo-face.webp" alt="" width="20" height="20"><small>코칭 ${on ? '끄기' : '받기'}</small></button>`;
// cur: 다음 세트에 지금 적힌 무게(같으면 버튼을 감춤), mode: 휴식 타이머 방식, canW: 무게를 바꿔 줄 수 있는지
export function setTipHTML(db, s, {cur = null, mode = 'alarm', canW = true, ...opt} = {}){
  if(!tipOn(db) || !s.rest) return ''; const t = setTip(db, s, {...opt, target: s.rest.target}); if(!t) return '';
  const a = t.next.act, btn = !a ? '' : a.k === 'rest' ? mode === 'alarm' && !s.rest.stop && !s.rest.plus ? '<button type="button" class="chip" data-tip-rest>+30초</button>' : '' : canW && opt.same !== false && a.v != null && Number(cur) !== a.v ? `<button type="button" class="chip" data-tip-w="${a.v}">${num(a.v)}${t.f.U}로</button>` : '';
  const face = FACE.find(x => x[0].test(t.what.id))?.[1] || (t.next.id.startsWith('end') ? 'flex' : a?.k === 'rest' ? 'wait' : 'tell');
  return `<div class="milo-tip" role="status"><img src="art/milo-${face}.webp" alt="" width="44" height="44"><p><b>${esc(t.what.text)}</b><span>${esc(t.next.text)}</span></p>${btn}</div>`;
}
