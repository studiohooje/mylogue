// 5.18.23 대표님: "새벽 1시에 먹은 건 전날 식사" — 하루가 바뀌는 시각(기본 새벽 4시) 전 기록은 앱 전체에서 전날
import test from 'node:test';
import assert from 'node:assert/strict';
import {dayOf, atOf, dayMin, setResetHour} from '../day-reset.js';
import {parsePaste} from '../ai-paste.js';
import {cleanWorkout} from '../domain.js';

test('새벽 4시 전은 전날, 4시부터 새 날 · 날짜+시각은 실제 시각으로', () => {
  setResetHour(4);
  assert.equal(dayOf(new Date('2026-12-12T00:44:00')), '2026-12-11');
  assert.equal(dayOf(new Date('2026-12-12T03:59:00')), '2026-12-11');
  assert.equal(dayOf(new Date('2026-12-12T04:00:00')), '2026-12-12');
  assert.equal(atOf('2026-12-11', '00:44').getTime(), new Date('2026-12-12T00:44:00').getTime());
  assert.equal(atOf('2026-12-11', '23:10').getTime(), new Date('2026-12-11T23:10:00').getTime());
  assert.equal(dayMin('00:44'), 24 * 60 + 44);
  setResetHour(2); assert.equal(dayOf(new Date('2026-12-12T03:00:00')), '2026-12-12');
  setResetHour(15); assert.equal(dayOf(new Date('2026-12-12T03:00:00')), '2026-12-11', '이상한 값은 기본 4시');
  setResetHour(4);
});
test('AI가 달력 날짜 12/12 00:44로 적은 야식은 12/11 식사, 시각은 그대로', () => {
  setResetHour(4);
  const [d] = parsePaste('```json\n' + JSON.stringify({mylogue: 1, records: [{type: 'meal', date: '2026-12-12', time: '00:44', items: [{name: '피자', qty: 3, unit: '조각', kcal: 750}]}]}) + '\n```');
  const it = d.parsedData.items[0];
  assert.equal(it.date, '2026-12-11');
  assert.equal(new Date(it.loggedAt).getTime(), new Date('2026-12-12T00:44:00').getTime());
});
test('새벽 운동도 전날 운동으로 저장되고 시각은 실제 새벽', () => {
  setResetHour(4);
  const w = cleanWorkout({date: '2026-12-11', loggedAtTime: '01:30', exercises: [{name: '벤치프레스', sets: [{weight: 60, reps: 10}]}]});
  assert.equal(w.date, '2026-12-11');
  assert.equal(new Date(w.loggedAt).getTime(), new Date('2026-12-12T01:30:00').getTime());
});
