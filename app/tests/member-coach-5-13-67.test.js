// 5.13.67 코치를 받은 회원: 내 코치 화면·운동/식사 창 맨 위 줄·일정 표시·코치 쪽 '보낸 것'
import test from 'node:test';
import assert from 'node:assert/strict';
import {itemLine, newIds, routineForToday, planForNow, coachLinesOn, sentHTML, homeChipsHTML, myCoachPageHTML, routineStripHTML, mealStripHTML} from '../member-coach.js';
import {cleanEvent, kindsFor} from '../schedule-plan.js';

const link = {id: 'L1', memberMine: true, status: 'active', trainerName: '도윤',
  routines: [{id: 'r1', title: '하체', createdAt: '2026-12-01', items: [{name: '레그 프레스', weight: 32.5, reps: 12, sets: 3}]}, {id: 'r2', title: '상체', createdAt: '2026-12-05', items: [{name: '랫 풀다운', sets: [{weight: 40, reps: 10}, {weight: 40, reps: 10}]}]}],
  mealPlans: [{id: 'p1', mode: 'single', slot: '점심', title: '도시락', items: [{name: '현미밥', calories: 300}]}, {id: 'p2', mode: 'day', slots: [{slot: '저녁', items: [{name: '연어', calories: 250}]}]}],
  routineLog: {r2: [{date: '2026-12-06', done: 1, total: 2}]}, seen: {r1: '2026-12-02'},
  schedule: [{startAt: '2026-12-08T19:00', title: '하체', status: 'planned'}, {startAt: '2026-12-08T20:00', status: 'canceled'}]};
const other = {id: 'L2', memberMine: false, status: 'active', routines: [{id: 'zz'}]};

test('종목 한 줄: 무게 × 횟수 × 세트, 세트 배열도', () => {
  assert.equal(itemLine({weight: 32.5, reps: 12, sets: 3}), '32.5kg × 12회 × 3세트');
  assert.equal(itemLine({sets: [{weight: 40, reps: 10}, {weight: 40, reps: 10}]}), '40kg × 10회 × 2세트');
  assert.equal(itemLine({min: 20}), '20분');
});
test('새로 온 것: 이 기기·다른 기기에서 본 것은 빼고, 내 연동만', () => {
  assert.deepEqual(newIds([link, other], {p1: '2026-12-07'}), {routines: ['r2'], plans: ['p2']});
});
test('오늘 루틴: 일정에 넣은 것 → 안 해 본 것', () => {
  assert.equal(routineForToday([link], [], '2026-12-07').id, 'r1');
  assert.equal(routineForToday([link], [{kind: 'coach', date: '2026-12-07', routineId: 'r2'}], '2026-12-07').id, 'r2');
  assert.equal(routineForToday([other], [], '2026-12-07'), null);
});
test('지금 끼니 식단 제안', () => {
  assert.equal(planForNow([link], '12:30').key, 'p1~x');
  assert.equal(planForNow([link], '19:00').key, 'p2~s~0');
  assert.equal(planForNow([link], '08:00'), null);
});
test('일정: PT 수업(취소 빼고)과 코치 루틴은 주황 예정 줄', () => {
  const ls = coachLinesOn([link], [{kind: 'coach', date: '2026-12-08', routineId: 'r1'}], '2026-12-08');
  assert.equal(ls.length, 2); assert.ok(ls.every(l => l[0] === 'co'));
  assert.match(ls[0][4], /19:00 · 도윤/); assert.match(ls[1][4], /하체 · 1종목/);
});
test('코치 루틴 일정: routineId를 남기고, 일정 넣기 목록엔 안 보임', () => {
  assert.equal(cleanEvent({kind: 'coach', date: '2026-12-08', routineId: 'r1', title: '하체'}).routineId, 'r1');
  assert.ok(!kindsFor({}).some(k => k.k === 'coach'));
  assert.equal(cleanEvent({kind: '없는것', date: '2026-12-08'}).kind, 'etc');
});
test('홈 칩: 새로 온 것에 점, 없는 칩은 안 그림', () => {
  const h = homeChipsHTML({routines: 2, plans: 0, newR: 1, pending: 1});
  assert.match(h, /루틴 <b>2<\/b><i class="mc-dot"/); assert.doesNotMatch(h, /식단 제안/); assert.match(h, /확인 전 수업/); assert.match(h, /내 코치 ›/);
});
test('맨 위 줄과 내 코치 화면이 그려진다', () => {
  assert.match(routineStripHTML({...link.routines[0], log: []}, {isNew: true}), /data-mc-start="r1"/);
  assert.match(mealStripHTML(planForNow([link], '12:00')), /data-q-coach-save="p1~x"/);
  const pg = myCoachPageHTML([link], {tab: 'rt', days: ['2026-12-07']});
  assert.match(pg, /레그 프레스/); assert.match(pg, /data-mc-start/);
  const meal = myCoachPageHTML([link], {tab: 'meal', time: '19:00'});
  assert.ok(meal.indexOf('p2~s~0') < meal.indexOf('p1~x'), '지금 끼니(저녁)가 위'); assert.match(meal, /data-q-coach-meal="p1~x"/);
  assert.match(myCoachPageHTML([link], {tab: 'cls', drafts: [{id: 'd1', sourceModel: 'trainer', evidence: {trainerName: '도윤'}}]}), /data-ai-quick="d1"/);
});
test('코치 쪽 보낸 것: 봤음·따라 함·양 고침', () => {
  const h = sentHTML({id: 'c1', linked: true, routines: link.routines, mealPlans: [{id: 'p1', title: '도시락'}]}, {seen: {r1: '2026-12-02'}, routineLog: link.routineLog, planLog: {p1: [{date: '2026-12-06', edited: true}]}});
  assert.match(h, /봤음 12\/2/); assert.match(h, /따라 함 1번/); assert.match(h, /마지막 1\/2종목/); assert.match(h, /1번 기록 · 1번은 양 고침/);
  assert.match(sentHTML({id: 'c3', linked: false}, null), /연동되면 회원에게 가요/);
});

// 5.13.67 대표님: 목요일 하체 고정 → 금요일에 또 하체
import {forecast, slotsOf} from '../workout-rotation.js';
test('고정한 날은 큰 부위가 겹치는 가장 가까운 차례를 써서, 다음 날 같은 부위가 이어지지 않는다', () => {
  const slots = slotsOf('3x2r'), base = {on: true, mode: 'order', split: '3x2r', slots, fixed: {}, off: [], restMust: true, start: '2026-12-08', startIdx: 5};
  const f = forecast({workouts: [], settings: {schedule: {rot: {...base, days: {'2026-12-09': 'rest', '2026-12-10': slots[2].id}}}}}, '2026-12-08', 8);
  const t = d => f[d].slot.rest ? '휴식' : f[d].slot.parts.join('·');
  assert.equal(t('2026-12-10'), '하체');
  assert.ok(!f['2026-12-11'].slot.parts?.includes('하체'), `11일: ${t('2026-12-11')}`);
  assert.ok(!f['2026-12-11'].rest, '휴식 고정 뒤 하루만 운동하고 또 휴식이 오지 않음');
});

// 5.13.67 대표님: 일정 — 부위 한 줄·식사 약속 이름/시각·고정 표시
import {shortParts} from '../schedule-plan.js';
import {evTitle, slotAbout, schedRows} from '../timeline-view.js';
import {rotPlanFor} from '../workout-rotation.js';
test('달력 칸은 큰 부위 두 개까지', () => {
  assert.equal(shortParts('어깨·가슴·삼두'), '어깨·가슴'); assert.equal(shortParts('가슴·삼두'), '가슴·삼두'); assert.equal(shortParts('이두·삼두·복근'), '이두·삼두');
});
test('식사 약속: 끼니 이름, 시각 없으면 그 끼니 무렵(종일 아님)', () => {
  assert.equal(evTitle({kind: 'meal', title: '식사 약속', slot: '점심'}), '점심 약속');
  assert.equal(evTitle({kind: 'meal', title: '민수랑 저녁', slot: '저녁'}), '민수랑 저녁');
  assert.equal(slotAbout('점심'), '12시 반쯤');
  const [r] = schedRows({settings: {}}, '2026-12-10', [{kind: 'meal', title: '식사 약속', slot: '저녁', time: ''}]);
  assert.equal(r.pos, 'time'); assert.equal(r.time, '19:00'); assert.equal(r.right, '19시쯤'); assert.equal(r.title, '저녁 약속');
});
test('일정에서 고정한 날은 fixed', () => {
  const slots = slotsOf('3r'), rot = {on: true, mode: 'order', split: '3r', slots, fixed: {}, off: [], start: '2026-12-08', startIdx: 0, days: {'2026-12-09': slots[2].id}};
  const db = {workouts: [], settings: {schedule: {rot}}};
  assert.equal(rotPlanFor(db, '2026-12-09', '2026-12-08').fixed, true); assert.equal(rotPlanFor(db, '2026-12-10', '2026-12-08').fixed, false);
});

test('어떤 순서·고정을 섞어도 같은 큰 부위가 이틀 연속, 휴식이 이틀 연속 예정되지 않는다(둘 다 직접 고정한 날 제외)', () => {
  let seed = 7; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const big = new Set(['하체', '가슴', '등', '어깨', '전신']), dates = Array.from({length: 12}, (_, i) => `2026-12-${String(8 + i).padStart(2, '0')}`);
  const bad = [];
  for (let k = 0; k < 400; k++) {
    const split = ['3x2', '3x2r', '3r', 'pplr', '4r', '2r'][rnd(6)], slots = slotsOf(split), work = slots.filter(s => !s.rest);
    const fixed = {}; if (rnd(2)) { fixed[0] = 'rest'; fixed[3] = 'rest'; } if (rnd(3) === 0) fixed[4] = work[rnd(work.length)].id;
    const days = {}; for (const d of dates) if (rnd(6) === 0) days[d] = rnd(3) === 0 ? 'rest' : work[rnd(work.length)].id;
    const rot = {on: true, mode: ['order', 'mix'][rnd(2)], split, slots, fixed, off: [], restMust: true, start: '2026-12-08', startIdx: rnd(slots.length), days};
    if (rot.mode === 'mix' && fixed[4] && work.length < 3) continue; // 운동 묶음이 하나만 순서에 남으면 피할 방법이 없다
    const f = forecast({workouts: [], settings: {schedule: {rot}}}, '2026-12-07', 12);
    for (let i = 1; i < dates.length; i++) {
      const a = f[dates[i - 1]], b = f[dates[i]]; if (!a?.slot || !b?.slot) continue;
      const fa = a.slot.ov || a.slot.fixed, fb = b.slot.ov || b.slot.fixed; if (fa && fb) continue;
      if (a.slot.rest && b.slot.rest) bad.push(`${split} ${dates[i]} 휴식 연속`);
      else if (!a.slot.rest && !b.slot.rest && (a.slot.parts || []).some(p => big.has(p) && (b.slot.parts || []).includes(p))) bad.push(`${split} ${dates[i]} ${a.slot.parts}→${b.slot.parts}`);
    }
  }
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length}건`);
});

// 5.16.1 보관함: 끊긴 연동의 루틴·식단 제안을 한 번만 보관하고 화면에 탭으로
test('5.16.1 끊긴 코치의 루틴·식단 제안은 보관함에 남는다', async () => {
  const {withArchives, myCoachPageHTML} = await import('../member-coach.js');
  const ended = {id: 't_m', memberMine: true, status: 'ended', inviteCode: 'ABCD2345', trainerName: '김코치', createdAt: '2026-11-02T01:00:00Z', endedAt: '2026-12-08T03:00:00Z', routines: [{id: 'r1', title: '하체 루틴', items: [{name: '스쿼트', weight: 60, reps: 10, sets: 3}]}], mealPlans: [{id: 'p1', slot: '점심', title: '점심 제안', items: [{name: '닭가슴살', servingQty: 150, servingUnit: 'g', calories: 250}]}]};
  const a1 = withArchives([], [ended, {id: 'x', memberMine: true, status: 'active', routines: [{id: 'r9'}]}, {id: 'y', trainerMine: true, status: 'ended', routines: [{id: 'r8'}]}]);
  assert.equal(a1.length, 1); assert.equal(a1[0].trainerName, '김코치'); assert.equal(a1[0].routines.length, 1);
  assert.equal(withArchives(a1, [ended]), a1); // 같은 연동은 다시 넣지 않는다
  assert.equal(withArchives(a1, [{...ended, inviteCode: 'NEWC2345', routines: [{id: 'r2', title: '상체', items: []}]}]).length, 2); // 다시 연결했다 끊으면 따로
  const html = myCoachPageHTML([ended], {archive: a1});
  assert.match(html, /김코치 코치/); assert.match(html, /하체 루틴/); assert.match(html, /닭가슴살/);
  assert.match(myCoachPageHTML([], {}), /코치와 연결하기/); // 5.22.3 보관함 이름은 안쪽 메뉴(log-nav.js), 아무것도 없으면 소개 화면
});
