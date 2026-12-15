// 2026-12-15 대표님: 운동 없는 날도 이번 주 운동·운동 흐름은 보이게
import test from 'node:test';
import assert from 'node:assert/strict';
import {workoutDayHTML} from '../workout-day.js';
const w = (id, date, name) => ({id, date, exercises: [{name, exerciseId: name, sets: [{weight: 60, reps: 10}, {weight: 60, reps: 10}]}]});
test('운동 없는 날: 이번 주 운동(누르면 그날로) + 운동 흐름, 이번 주에 없으면 마지막 운동', () => {
  const h = workoutDayHTML({workouts: [w('a', '2026-12-14', '벤치'), w('b', '2026-12-15', '스쿼트')]}, '2026-12-16', {today: '2026-12-16'});
  assert.match(h, /이번 주 운동/); assert.match(h, /data-wd-day="2026-12-14"/); assert.match(h, /data-wd-day="2026-12-15"/); assert.match(h, /운동 흐름/);
  const old = workoutDayHTML({workouts: [w('a', '2026-12-01', '벤치')]}, '2026-12-16', {today: '2026-12-16'});
  assert.match(old, /마지막 운동/); assert.match(old, /data-wd-day="2026-12-01"/);
  assert.doesNotMatch(workoutDayHTML({workouts: []}, '2026-12-16'), /<h3>(이번 주 운동|마지막 운동)/);
});
