// 5.13.38 대표님: kg·lb·단계는 환산하지 말고 단위마다 따로 기억
import test from 'node:test';
import assert from 'node:assert/strict';
import {lastInUnit} from '../set-prefill.js';
const W = (id, date, sets) => ({id, date, exercises: [{exerciseId: 'fp', machineId: 'cybex', sets}]});
const db = {workouts: [W('a', '2026-11-20', [{weight: 6, reps: 15, unit: 'level'}]), W('b', '2026-11-25', [{weight: 30, reps: 15, unit: 'kg'}, {weight: 35, reps: 15, unit: 'kg'}])]};
const s = {exerciseId: 'fp', machineId: 'cybex', sets: [], side: 'both', workoutId: 'now'};
test('단계로 바꾸면 그 머신에서 단계로 마지막에 쓴 6', () => {
  assert.equal(lastInUnit(db, s, 'level').weight, 6);
  assert.equal(lastInUnit(db, s, 'kg').weight, 35);
});
test('그 단위로 쓴 적이 없으면 null(그때만 환산)', () => {
  assert.equal(lastInUnit(db, s, 'lb'), null);
  assert.equal(lastInUnit(db, {...s, machineId: 'newtech'}, 'level'), null, '다른 머신 기록은 안 가져옴');
});
test('오늘 이번 운동에서 쓴 것이 먼저', () => {
  assert.equal(lastInUnit(db, {...s, sets: [{exerciseId: 'fp', machineId: 'cybex', weight: 8, reps: 12, unit: 'level'}]}, 'level').weight, 8);
});
