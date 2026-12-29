import test from 'node:test';
import assert from 'node:assert/strict';
import {ssRange, ssSpan, ssSpanTap, ssPlan, ssPlanLabel, ssBegin, ssAfterSet, ssWrap} from '../superset.js';
import {cleanWorkout} from '../domain.js';

const A = {exerciseId: 'a'}, B = {exerciseId: 'b'};
test('세트 범위 이름: 이어진 세트는 ~, 떨어진 세트는 ·', () => {
  assert.equal(ssRange([2, 3, 4]), '3~5세트'); assert.equal(ssRange([4, 0, 2, 3]), '1·3~5세트'); assert.equal(ssRange([1]), '2세트');
});
test('지난 운동: 처음 누르면 거기부터 끝까지, 다음부터는 하나씩', () => {
  const o = {total: 5, done: 5, live: false}; let p = ssSpan(o);
  assert.equal(ssPlanLabel(p, o), '1~5세트 묶기');
  p = ssSpanTap(p, 2, o); assert.deepEqual(ssPlan(p, ['b'], o).past, [2, 3, 4]);
  p = ssSpanTap(p, 3, o); assert.equal(ssPlanLabel(p, o), '3·5세트 묶기');
});
test('실시간: 쉬는 중이면 방금 한 세트부터, 짝은 지금 할 차례 · 이미 한 세트도 고를 수 있음', () => {
  const o = {total: 5, done: 4, live: true, rest: true}; let p = ssSpan(o);
  assert.deepEqual(ssPlan(p, ['b'], o), {on: [3, 4], past: [3], future: [4], last: true, stop: 0, now: ['b']});
  p = ssSpanTap(p, 2, o); const plan = ssPlan(p, ['b'], o); assert.deepEqual(plan.past, [2, 3]);
  const r = ssBegin([A, B], plan); assert.equal(r.next, 'b'); assert.deepEqual(r.ss.done, ['a']);
  const did = ssPlan({...p, did: {b: true}}, ['b'], o); assert.deepEqual(did.now, []); assert.equal(ssBegin([A, B], did).next, 'a');
});
test('실시간: 아직 차례가 안 온 세트는 건너뛰어 고를 수 없고, 고른 세트까지만 하고 끝남', () => {
  const o = {total: 5, done: 1, live: true, rest: false}; let p = ssSpan(o);
  assert.equal(ssSpanTap(p, 3, o), null);
  p = ssSpanTap(p, 1, o); p = ssSpanTap(p, 3, o); assert.equal(ssPlanLabel(p, o), '2~3세트 묶기');
  let {ss} = ssBegin([A, B], ssPlan(p, ['b'], o)); assert.equal(ss.stop, 2);
  for(const id of ['a', 'b', 'a']) ss = ssAfterSet(ss, id).ss;
  const end = ssAfterSet(ss, 'b'); assert.equal(end.ss, null); assert.equal(end.next, 'a'); assert.equal(end.roundEnd, true);
});
test("자세히 '계속'을 빼면 이번 짝까지만", () => {
  const o = {total: 4, done: 3, live: true, rest: true, more: true}; let p = ssSpan(o);
  assert.equal(ssPlanLabel(p, o), '3세트부터 묶기'); p = ssSpanTap(p, 2, o); p = ssSpanTap(p, 3, o);
  const plan = ssPlan(p, ['b'], o); assert.equal(plan.stop, 1); assert.equal(ssAfterSet(ssBegin([A, B], plan).ss, 'b').ss, null);
});
test('기록: 세트 표시가 남고, 머리글은 일부 세트만이면 범위로 · 표시 없는 예전 기록은 그대로', () => {
  const ex = (id, name, marks) => ({exerciseId: id, name, part: '가슴', kind: 'strength', supersetGroup: 'A', sets: marks.map((m, i) => ({id: id + i, weight: 10, unit: 'kg', reps: 10, type: '본세트', completed: true, completedAt: `2026-12-29T10:0${i}`, ...(m ? {ss: true} : {})}))});
  const w = m => cleanWorkout({date: '2026-12-29', title: '운동', exercises: [ex('a', '케이블 딥스', m), ex('b', '행잉 레그 레이즈', [1, 1])]});
  const part = w([0, 1, 1]); assert.deepEqual(part.exercises[0].sets.map(s => !!s.ss), [false, true, true]);
  assert.match(ssWrap(part.exercises, () => ''), /케이블 딥스 2~3세트와 번갈아 함/);
  const old = w([0, 0, 0]); old.exercises[1].sets.forEach(s => delete s.ss); assert.match(ssWrap(old.exercises, () => ''), /A 3세트 · B 2세트 · 번갈아 함/);
});
