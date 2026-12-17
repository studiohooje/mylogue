// 5.19.9 지난 운동을 나중에 적을 때 시작 시각 → 세트 시각을 같은 만큼 옮김(간격 유지)
import test from 'node:test';
import assert from 'node:assert/strict';
import {startShift} from '../quick-entry.js';

test('시작 시각을 넣으면 첫 세트가 그 시각, 나머지는 간격 그대로', () => {
 const s = {date: '2026-12-16', startTime: '07:00', sets: [{completedAt: '2026-12-16T09:54'}, {completedAt: '2026-12-16T09:57'}]};
 const sh = startShift(s);
 assert.equal(sh('2026-12-16T09:54'), '2026-12-16T07:00');
 assert.equal(sh('2026-12-16T09:57'), '2026-12-16T07:03');
});
test('비워 두거나 형식이 틀리면 그대로', () => {
 const sets = [{completedAt: '2026-12-16T09:54'}];
 assert.equal(startShift({date: '2026-12-16', sets})('2026-12-16T09:54'), '2026-12-16T09:54');
 assert.equal(startShift({date: '2026-12-16', startTime: '7시', sets})('2026-12-16T09:54'), '2026-12-16T09:54');
});
test('날짜를 넘어가도 시각 계산', () => {
 const sh = startShift({date: '2026-12-16', startTime: '23:58', sets: [{completedAt: '2026-12-16T10:00'}]});
 assert.equal(sh('2026-12-16T10:05'), '2026-12-17T00:03');
});

test('저장되는 기록: 세트 시각과 기록 시각이 시작 시각 기준', async () => {
 const {quickWorkoutRecord} = await import('../quick-entry.js');
 const ex = {id: 'hack-squat', name: '핵 스쿼트', part: '하체', equipment: '머신'};
 const s = {date: '2026-12-16', startTime: '07:00', gymName: '', title: '', targets: [], sets: [
  {id: 'a', exerciseId: 'hack-squat', machineId: '', weight: 10, reps: 15, unit: 'kg', completedAt: '2026-12-16T09:54', exercise: ex},
  {id: 'b', exerciseId: 'hack-squat', machineId: '', weight: 10, reps: 15, unit: 'kg', completedAt: '2026-12-16T09:57', exercise: ex}]};
 const w = quickWorkoutRecord(s, {workouts: [], settings: {}});
 assert.deepEqual(w.exercises[0].sets.map(x => x.completedAt), ['2026-12-16T07:00', '2026-12-16T07:03']);
 const d = new Date(w.loggedAt); assert.equal(`${d.getHours()}:${d.getMinutes()}`, '7:0');
 assert.equal(s.sets[0].completedAt, '2026-12-16T09:54'); // 입력 중 상태는 그대로(바꾸면 다시 계산)
});
