import test from 'node:test';
import assert from 'node:assert/strict';
import {setWeightKg, setVolume, isAssisted, setAssistBody, workoutTotals} from '../domain.js';
import {setCompareHTML} from '../quick-entry.js';
test('5.21.5 어시스트: 몸무게 − 보조 무게로 계산', () => {
  const ex = {name: '어시스트 풀업', exerciseId: 'exercise:어시스트 풀업'}, plain = {name: '랫풀다운'};
  assert.ok(isAssisted(ex)); assert.ok(isAssisted({name: '딥스', machineId: 'gm:dip-assist'})); assert.ok(!isAssisted(plain));
  setAssistBody(75);
  assert.equal(setWeightKg({weight: 40}, ex), 35);
  assert.ok(setWeightKg({weight: 30}, ex) > setWeightKg({weight: 40}, ex));
  assert.equal(setWeightKg({weight: 40}, plain), 40);
  assert.equal(setVolume(ex, {weight: 40, reps: 10}), 350);
  assert.equal(workoutTotals({exercises: [{...ex, sets: [{weight: 40, reps: 10}]}]}).volume, 350);
  setAssistBody(0);
  assert.equal(setVolume(ex, {weight: 40, reps: 10}), 0);
});
test('5.21.5 어시스트 비교표: 보조 무게가 적은 세트가 금색', () => {
  const prev = [{date: '2026-12-18', sets: [{weight: 30, reps: 10}]}, {date: '2026-12-15', sets: [{weight: 40, reps: 10}]}];
  const h = setCompareHTML(prev, [], {exerciseId: 'exercise:어시스트 풀업', noToday: true});
  assert.match(h, /pr-gold[^>]*>30kg/);
});
