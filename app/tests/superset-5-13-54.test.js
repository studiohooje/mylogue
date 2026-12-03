import test from 'node:test';
import assert from 'node:assert/strict';
import {ssStart, ssAfterSet, ssSkip, ssEnd, ssAdd, ssGroupsWith, ssActive} from '../superset.js';

const A = 'exercise:체스트 프레스', B = 'exercise:시티드 로우 머신', C = 'exercise:레그 익스텐션';
test('슈퍼세트: A→B 다음 라운드 끝, 다시 A', () => {
  let ss = ssStart([{exerciseId: A}, {exerciseId: B}]);
  let r = ssAfterSet(ss, A); assert.equal(r.next, B); assert.equal(r.roundEnd, false);
  r = ssAfterSet(r.ss, B); assert.equal(r.next, A); assert.equal(r.roundEnd, true); assert.equal(r.ss.round, 2);
  assert.equal(ssStart([{exerciseId: A}]), null, '한 종목은 묶지 않음');
});
test('순서 바꾸기: B부터 해도 A가 남아 있음', () => {
  const ss = ssStart([{exerciseId: A}, {exerciseId: B}, {exerciseId: C}]);
  let r = ssAfterSet(ss, B); assert.equal(r.next, C);
  r = ssAfterSet(r.ss, C); assert.equal(r.next, A, '안 한 A로 돌아감'); assert.equal(r.roundEnd, false);
  r = ssAfterSet(r.ss, A); assert.equal(r.roundEnd, true);
});
test('이번엔 건너뛰기: 이번 라운드만, 다음 라운드엔 다시', () => {
  const ss = ssStart([{exerciseId: A}, {exerciseId: B}]);
  let r = ssSkip(ss, A); assert.equal(r.next, B);
  r = ssAfterSet(r.ss, B); assert.equal(r.roundEnd, true); assert.equal(r.next, A); assert.deepEqual(r.ss.skip, []);
  r = ssSkip(ssStart([{exerciseId: A}, {exerciseId: B}]), A); r = ssSkip(r.ss, B); assert.equal(r.roundEnd, true, '마지막을 건너뛰면 라운드 끝');
});
test('여기서 끝: 둘이면 남은 하나만 평소처럼, 셋이면 둘이 계속', () => {
  let r = ssEnd(ssStart([{exerciseId: A}, {exerciseId: B}]), A);
  assert.equal(r.ss, null); assert.equal(r.next, B); assert.equal(r.single, true);
  r = ssEnd(ssStart([{exerciseId: A}, {exerciseId: B}, {exerciseId: C}]), A);
  assert.deepEqual(ssActive(r.ss).map(m => m.exerciseId), [B, C]); assert.equal(r.next, B);
});
test('종목 더하기는 4개까지, 기록 글자는 A부터', () => {
  let ss = ssStart([{exerciseId: A}, {exerciseId: B}]);
  ss = ssAdd(ss, {exerciseId: C}); ss = ssAdd(ss, {exerciseId: 'x'}); ss = ssAdd(ss, {exerciseId: 'y'});
  assert.equal(ss.members.length, 4);
  const g = ssGroupsWith({}, ss); assert.equal(g[A], 'A');
  const g2 = ssGroupsWith(g, ssStart([{exerciseId: 'p'}, {exerciseId: 'q'}])); assert.equal(g2.p, 'B');
});
