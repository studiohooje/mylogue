import test from 'node:test';
import assert from 'node:assert/strict';
import {pastOrNear, setCompareHTML} from '../quick-entry.js';
const S = (weight, reps = 10, unit = 'kg') => ({weight, reps, unit, completed: true});
const ex = (name, sets, o = {}) => ({exerciseId: 'exercise:' + name, name, sets, ...o});
const W = (date, ...exercises) => ({id: 'w' + date, date, exercises});
const at = (name, o = {}) => ({exerciseId: 'exercise:' + name, date: '2026-12-27', ...o});
test('기록이 있으면 그 기록 그대로(이름표 없음)', () => {
  const r = pastOrNear({workouts: [W('2026-12-20', ex('체스트 프레스', [S(40)])), W('2026-12-24', ex('벤치프레스', [S(60)]))]}, at('체스트 프레스'));
  assert.equal(r.length, 1); assert.equal(r[0].src, undefined); assert.equal(r[0].sets[0].weight, 40);
});
test('처음 하는 종목은 최근에 한 비슷한 종목, 다른 동작·어시스트·단계 기록은 안 씀', () => {
  const db = {workouts: [W('2026-12-19', ex('벤치프레스', [S(55), S(60)])), W('2026-12-24', ex('벤치프레스', [S(60)])), W('2026-12-26', ex('랫풀다운', [S(50)]), ex('바벨 로우', [S(50)]))]};
  const r = pastOrNear(db, at('체스트 프레스'));
  assert.deepEqual(r.map(x => [x.date, x.src]), [['2026-12-24', '벤치프레스'], ['2026-12-19', '벤치프레스']]);
  assert.deepEqual(pastOrNear({workouts: [W('2026-12-24', ex('어시스트 풀업', [S(30)]))]}, at('랫풀다운')), []);
  assert.deepEqual(pastOrNear({workouts: [W('2026-12-24', ex('체스트 프레스', [S(7, 10, 'level')]))]}, at('벤치프레스')), []);
  assert.deepEqual(pastOrNear({workouts: [W('2026-12-28', ex('벤치프레스', [S(60)]))]}, at('체스트 프레스')), []);
});
test('같은 종목의 다른 방식이 비슷한 종목보다 먼저', () => {
  const db = {workouts: [W('2026-12-20', ex('랫풀다운', [S(50)])), W('2026-12-24', ex('머신 랫풀다운', [S(45)]))]};
  const r = pastOrNear(db, at('랫풀다운', {variants: {'exercise:랫풀다운|': 'under'}}));
  assert.equal(r[0].src, '기본 방식'); assert.equal(r[0].sets[0].weight, 50);
});
test('덤벨 기록은 한 손 무게라고 적고, 표에는 이름표만 있고 금색은 없음', () => {
  const r = pastOrNear({workouts: [W('2026-12-24', ex('덤벨 벤치프레스', [S(20), S(22)], {weightBasis: 'per-hand', handCount: 2})), W('2026-12-20', ex('덤벨 벤치프레스', [S(18), S(20)], {weightBasis: 'per-hand', handCount: 2}))]}, at('체스트 프레스'));
  assert.equal(r[0].src, '덤벨 벤치프레스 · 한 손 무게');
  const h = setCompareHTML(r, [], {...at('체스트 프레스')});
  assert.match(h, /sc2-src"><em class="tg">덤벨 벤치프레스 · 한 손 무게/); assert.doesNotMatch(h, /pr-gold/); assert.match(h, /data-q-past="20\|10\|kg"/);
});
