import test from 'node:test';
import assert from 'node:assert/strict';
import {dayBloom, bloomHeroHTML} from '../halo-bloom.js';
import {eatDecide, eatChoices} from '../eat-when.js';

const at = (d, hm) => new Date(`${d}T${hm}:00`).toISOString();
const D = '2026-12-17';
test('5.21.0 꽃잎은 기록 종류 — 개수 아님, 장기 휴식이면 운동 꽃잎 없음', () => {
  const db = {body: [{date: D, createdAt: at(D, '07:30')}], meals: [{id: 'a', mealGroupId: 'a', date: D, loggedAt: at(D, '08:00')}, {id: 'b', mealGroupId: 'b', date: D, loggedAt: at(D, '12:00')}], workouts: [], settings: {}};
  let b = dayBloom(db, D, ['workout', 'meal', 'body']);
  assert.deepEqual(b.tracks, ['body', 'meal', 'workout']);
  assert.equal(b.n.meal, 2); assert.equal(b.full, false);
  b = dayBloom({...db, workouts: [{id: 'w', date: D, rest: true, loggedAt: at(D, '13:00')}]}, D, ['body', 'meal', 'workout']);
  assert.equal(b.full, true, '의도적 휴식도 운동 꽃잎을 채움');
  b = dayBloom({...db, settings: {longRests: [{id: 'l', from: '2026-12-10', to: null, reason: '부상'}]}}, D, ['body', 'meal', 'workout']);
  assert.deepEqual(b.tracks, ['body', 'meal']); assert.equal(b.full, true);
  const h = bloomHeroHTML({db, date: D, now: new Date(`${D}T19:00:00`), tracks: ['body', 'meal', 'workout']});
  assert.match(h, /지금 목표 정하기/); assert.match(h, /hb-garden/); assert.doesNotMatch(h, /bloom"/);
});
test('5.21.0 먹었어요 — 늦게 누르면 묻고, ±30분·일찍이면 지금', () => {
  assert.deepEqual(eatDecide(D, '12:00', D, '20:05'), {ask: true});
  assert.deepEqual(eatDecide(D, '12:00', D, '12:25'), {ask: false, at: '12:25'});
  assert.deepEqual(eatDecide(D, '12:00', D, '09:00'), {ask: false, at: '09:00'});
  assert.deepEqual(eatDecide('2026-12-16', '12:00', D), {ask: true});
  assert.deepEqual(eatDecide('2026-12-18', '12:00', D), {ask: false, at: ''});
  assert.deepEqual(eatChoices('12:00', true, '13:30'), ['10:00', '11:00', '12:00', '13:00']);
});
