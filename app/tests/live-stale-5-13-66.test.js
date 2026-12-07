import test from 'node:test';
import assert from 'node:assert/strict';
import {liveActive} from '../live-session.js';
import {cleanWorkout} from '../domain.js';

const sets = n => Array.from({length: n}, () => ({weight: 50, reps: 10}));
const s = {workoutId: 'w', sets: sets(34)};
const rec = (n, extra = {}) => ({id: 'w', exercises: [{name: 'a', sets: sets(n)}], ...extra});

test('기록 쪽 세트가 더 많으면 남은 옛 사본은 진행 중이 아님', () => {
  assert.equal(liveActive(s, {workouts: [rec(50)]}), false);
  assert.equal(liveActive(s, {workouts: [rec(34)]}), true);
});
test('기록 완료로 끝낸 운동은 진행 중이 아님, 끝낸 시각은 저장 후에도 남음', () => {
  assert.equal(liveActive(s, {workouts: [rec(34, {finishedAt: '2026-12-07T03:00:00Z'})]}), false);
  const w = cleanWorkout({date: '2026-12-07', exercises: [{name: '벤치', sets: [{weight: 50, reps: 10}]}], finishedAt: '2026-12-07T03:00:00Z'});
  assert.equal(w.finishedAt, '2026-12-07T03:00:00Z');
});
