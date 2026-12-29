import test from 'node:test';
import assert from 'node:assert/strict';
import {eventsOn, cleanEvent, clearFuture, futureCounts, planFor, addDays, ymd, addSheetHTML} from '../schedule-plan.js';
import {defaultRot} from '../workout-rotation.js';
import {mateEvents} from '../mate-share.js';
import {isHoliday} from '../kr-holidays.js';
const T = ymd(new Date()), d = n => addDays(T, n);
const db = sc => ({body: [], meals: [], workouts: [], settings: {schedule: sc}});
const ev = o => cleanEvent({id: 'e1', kind: 'etc', title: '회의', date: d(-14), repeat: 'week', ...o});
test('6.15.0 매주 일정: 끝나는 날까지만, 하루만 빼기', () => {
  const x = db({events: [ev({until: d(7), skip: [d(0)]})]});
  assert.deepEqual([-14, -7, 0, 7, 14].map(n => eventsOn(x, d(n)).length), [1, 1, 0, 1, 0]);
  assert.deepEqual([0, 7, 14].map(n => mateEvents(x, d(n)).length), [0, 1, 0]); // 메잇 요약도 같은 규칙
  assert.equal(ev({until: d(-20)}).until, undefined);
  assert.equal(ev({repeat: 'none', until: d(3)}).until, undefined);
});
test('6.15.0 앞으로 비우기: 고른 것만, 지난 것은 그대로', () => {
  const x = {...db({rot: defaultRot(T), weekPlan: {1: {title: '가슴', parts: ['가슴']}}, dayItems: {[d(-1)]: [['스쿼트']], [d(2)]: [['스쿼트']]},
    events: [ev(), ev({id: 'p', repeat: 'none', date: d(-3), kind: 'meal'}), ev({id: 'f', repeat: 'none', date: d(3), kind: 'meal'}), ev({id: 'o', kind: 'period', repeat: 'none', date: d(-2)})]}),
    meals: [{id: 'm1', date: d(1), planned: true, slot: '점심'}, {id: 'm2', date: T, slot: '점심'}], workouts: [{id: 'w1', date: d(-1)}, {id: 'w2', date: d(1), planned: true}]};
  assert.deepEqual(futureCounts(x, T).map(r => r[0]), ['work', 'items', 'food', 'meal', 'etc']);
  const a = clearFuture(x, T, ['work', 'meal']);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => planFor(a, d(n))?.title || '').filter(Boolean), ['운동']); // 미리 등록만 남음
  assert.deepEqual(a.settings.schedule.events.map(e => e.id), ['e1', 'p', 'o']); assert.deepEqual(a.workouts.map(w => w.id), ['w1']); assert.equal(a.meals.length, 2);
  const b = clearFuture(a, T, ['items', 'food', 'etc']);
  assert.deepEqual(futureCounts(b, T), []); assert.equal(eventsOn(b, d(-7)).length, 1); assert.equal(eventsOn(b, d(7)).length, 0);
  assert.deepEqual(Object.keys(b.settings.schedule.dayItems), [d(-1)]); assert.deepEqual(b.meals.map(m => m.id), ['m2']);
});
test('6.15.0 반복 일정 창에는 그날만 빼기·그날부터 그만', () => {
  const h = addSheetHTML(db({}), {...ev(), on: d(7)});
  assert.match(h, /data-sched-skip/); assert.match(h, /data-sched-stop/); assert.match(h, /name="until"/);
  assert.doesNotMatch(addSheetHTML(db({}), ev({repeat: 'none'})), /data-sched-skip/);
});
test('6.15.0 공휴일: 노동절·제헌절(2026~), 2027 대체, 2028', () => {
  for (const x of ['2026-05-01', '2026-07-17', '2027-05-03', '2027-07-19', '2028-01-27', '2028-10-05', '2028-07-17']) assert.ok(isHoliday(x), x);
  assert.ok(!isHoliday('2028-07-18'));
});
