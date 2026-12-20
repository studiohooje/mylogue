// 2026-12-15 대표님: 운동 없는 날도 이번 주 운동·운동 흐름은 보이게
import test from 'node:test';
import assert from 'node:assert/strict';
import {workoutDayHTML} from '../workout-day.js';
import {weekName} from '../date-bar.js';
test('주 이름: 목요일이 든 달 기준, 한 주는 어느 날이든 같은 이름', () => {
  for (const [d, n] of [['2026-12-07', '12월 2주차'], ['2026-12-13', '12월 2주차'], ['2026-11-30', '12월 1주차'], ['2026-12-28', '12월 5주차'], ['2027-01-01', '12월 5주차'], ['2027-01-04', '1월 1주차']]) assert.equal(weekName(d), n);
});
const w = (id, date, name) => ({id, date, exercises: [{name, exerciseId: name, sets: [{weight: 60, reps: 10}, {weight: 60, reps: 10}]}]});
test('운동 없는 날: 이번 주 운동(누르면 그날로) + 운동 흐름, 이번 주에 없으면 마지막 운동', () => {
  const h = workoutDayHTML({workouts: [w('a', '2026-12-14', '벤치'), w('b', '2026-12-15', '스쿼트')]}, '2026-12-16', {today: '2026-12-16'});
  assert.match(h, /이번 주 운동/); assert.match(h, /data-wd-day="2026-12-14"/); assert.match(h, /data-wd-day="2026-12-15"/); assert.match(h, /운동 흐름/);
  const old = workoutDayHTML({workouts: [w('a', '2026-12-01', '벤치')]}, '2026-12-16', {today: '2026-12-16'});
  assert.match(old, /마지막 운동/); assert.match(old, /data-wd-day="2026-12-01"/);
  assert.doesNotMatch(workoutDayHTML({workouts: []}, '2026-12-16'), /<h3>(이번 주 운동|마지막 운동)/);
});
test('이번 주 기록: 식단과 같은 모양(제목·칩·요일 동그라미), 지난주는 날짜 범위', () => {
  const db = {workouts: [w('a', '2026-12-14', '벤치')]};
  const h = workoutDayHTML(db, '2026-12-15', {today: '2026-12-15', goal: 4});
  assert.match(h, /class="section ds-week"/); assert.match(h, /<h3>이번 주 기록<\/h3>/); assert.match(h, /🎯 1\/4일/);
  assert.equal((h.match(/class="ds-d[ "]/g) || []).length, 7); assert.match(h, /월<i class="ok">14<\/i>/); assert.match(h, /disabled[^>]*>.<i class="future">/);
  const past = workoutDayHTML(db, '2026-12-09', {today: '2026-12-15'});
  assert.match(past, /<h3>12월 2주차 기록<\/h3>/); assert.doesNotMatch(past, /이번 주/);
});
