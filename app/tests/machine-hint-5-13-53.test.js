import test from 'node:test';
import assert from 'node:assert/strict';
import {otherMachineHint, otherMachineHintHTML} from '../quick-entry.js';

const ex = (exerciseId, machineId, sets, extra = {}) => ({id: 'e' + Math.random(), name: 'x', exerciseId, machineId, sets, ...extra});
const W = (date, exercises) => ({id: 'w' + date, date, exercises});
const S = (weight, reps = 10, unit = 'kg') => ({weight, reps, unit, completed: true});

test('5.13.53 다른 기구 무게 제안: 한쪽씩(원판) 20kg씩 → 양쪽 함께(스택) 약 40kg, 반대로도', () => {
  const db = {machines: [], workouts: [W('2026-12-01', [ex('exercise:아이소래터럴 체스트 프레스', 'gm:chest-press-iso', [S(15), S(20, 8)], {weightBasis: 'per-hand', handCount: 2})])]};
  const h = otherMachineHint(db, {exerciseId: 'exercise:체스트 프레스', machineId: 'gm:chest-press', date: '2026-12-03'});
  assert.equal(h.weight, 40); assert.equal(h.perSide, false); assert.equal(h.fromWeight, 20); assert.equal(h.fromPerSide, true); assert.equal(h.reps, 8);
  assert.match(otherMachineHintHTML(h), /20kg씩×8.*약 <b>40kg<\/b>/);
  const back = otherMachineHint({machines: [], workouts: [W('2026-12-01', [ex('exercise:체스트 프레스', 'gm:chest-press', [S(45)])])]}, {exerciseId: 'exercise:아이소래터럴 체스트 프레스', machineId: 'gm:chest-press-iso', date: '2026-12-03'});
  assert.equal(back.weight, 22.5); assert.equal(back.perSide, true);
});

test('5.13.53 다른 기구 무게 제안: lb 기구는 lb로 5 단위, 이 기구 기록이 있거나 숫자 단계 기구면 제안 없음', () => {
  const db = {machines: [{id: 'm1', name: '해머 셀렉트 체스트', unit: 'lb', baseId: 'gm:chest-press'}, {id: 'm2', name: '단계식', unit: 'level', baseId: 'gm:chest-press'}],
    workouts: [W('2026-12-01', [ex('exercise:체스트 프레스', 'gm:chest-press', [S(40)])])]};
  const h = otherMachineHint(db, {exerciseId: 'exercise:체스트 프레스', machineId: 'm1', date: '2026-12-03'});
  assert.equal(h.unit, 'lb'); assert.equal(h.weight, 90); // 40kg ≈ 88.2lb
  assert.equal(otherMachineHint(db, {exerciseId: 'exercise:체스트 프레스', machineId: 'm2', date: '2026-12-03'}), null);
  db.workouts.push(W('2026-11-28', [ex('exercise:체스트 프레스', 'm1', [S(100, 10, 'lb')])]));
  assert.equal(otherMachineHint(db, {exerciseId: 'exercise:체스트 프레스', machineId: 'm1', date: '2026-12-03'}), null);
  // 다른 동작(펙덱)은 섞지 않음
  assert.equal(otherMachineHint({machines: [], workouts: [W('2026-12-01', [ex('exercise:펙덱 플라이', 'gm:pec-deck', [S(40)])])]}, {exerciseId: 'exercise:체스트 프레스', machineId: 'gm:chest-press', date: '2026-12-03'}), null);
});
