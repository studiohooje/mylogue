// 5.13.37 머신을 바꾸면 다른 머신의 숫자(핀 번호)를 끌어오지 않는다
import test from 'node:test';
import assert from 'node:assert/strict';
import {lastSession} from '../quick-entry.js';
import {prefillFor} from '../set-prefill.js';

const db = {workouts: [{id: 'w1', date: '2026-11-30', exercises: [{exerciseId: 'face-pull', machineId: 'cybex', sets: [{weight: 6, reps: 15, unit: 'level'}]}]}], settings: {}};
const s = {exerciseId: 'face-pull', machineId: 'newtech', date: '2026-12-01', sets: [], side: 'both'};

test('그 머신 기록만: 뉴텍 기록이 없으면 싸이벡스 핀 6을 가져오지 않음', () => {
  assert.equal(lastSession(db, s, true), null);
  assert.equal(lastSession(db, s), null, '2026-12-30 다른 머신 무게는 이어받지 않음');
  assert.equal(lastSession(db, {...s, machineId: ''}).sets[0].weight, 6, '머신을 안 골랐으면 가장 최근 기록');
  const f = prefillFor(s, db, {lastSession: (d, x) => lastSession(d, x, true), machineUnit: 'kg'});
  assert.equal(f.weight, null); assert.equal(f.unit, 'kg');
});
test('그 머신 기록이 있으면 그 숫자·단위', () => {
  const d2 = {...db, workouts: [...db.workouts, {id: 'w2', date: '2026-12-01', exercises: [{exerciseId: 'face-pull', machineId: 'newtech', sets: [{weight: 40, reps: 15, unit: 'kg'}]}]}]};
  const f = prefillFor({...s, date: '2026-12-02'}, d2, {lastSession: (d, x) => lastSession(d, x, true)});
  assert.deepEqual([f.weight, f.unit], [40, 'kg']);
});
