// 5.18.23 대표님: "새벽 1시에 먹은 건 전날 식사" — 하루가 바뀌는 시각(기본 새벽 4시) 전 기록은 앱 전체에서 전날
import test from 'node:test';
import assert from 'node:assert/strict';
import {dayOf, atOf, dayMin, setResetHour, moveEarlyRecords} from '../day-reset.js';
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

test('예전 새벽 기록 옮기기: 달력 날짜로 저장된 00:44 피자는 전날로, 낮 기록·이미 옮긴 기록은 그대로, 두 번 돌려도 같음', () => {
  setResetHour(4);
  const at = h => new Date(`2026-12-12T${h}:00+09:00`).toISOString(); // 6.2.8: 옮기기는 한국 시각 기준이라 시험도 한국 시각으로
  const db = {meals: [{id: 'a', date: '2026-12-12', loggedAt: at('00:44')}, {id: 'b', date: '2026-12-12', loggedAt: at('12:30')}, {id: 'c', date: '2026-12-11', loggedAt: at('01:10')}],
    workouts: [{id: 'w', date: '2026-12-12', loggedAt: at('02:00')}]};
  const r = moveEarlyRecords(db);
  assert.equal(r.n, 2);
  assert.deepEqual(r.db.meals.map(m => m.date), ['2026-12-11', '2026-12-12', '2026-12-11']);
  assert.equal(r.db.workouts[0].date, '2026-12-11');
  assert.equal(r.db.meals[0].loggedAt, at('00:44'), '시각은 그대로');
  const again = moveEarlyRecords(r.db); assert.equal(again.n, 0); assert.equal(again.db, r.db);
});

test('6.2.8 해외에서 열어도 5.18.23 뒤 기록은 날짜가 밀리지 않음(옮기기는 그 전 기록만)', () => {
  setResetHour(4);
  // 한국 저녁 8시(UTC 11시) 기록 — LA에서는 같은 날 새벽 3시로 읽히지만 옮기면 안 된다
  const db = {meals: [{id: 'k', date: '2026-12-20', loggedAt: '2026-12-20T11:00:00.000Z'}], workouts: []};
  const r = moveEarlyRecords(db);
  assert.equal(r.n, 0); assert.equal(r.db, db);
});

test('6.2.8 기준일 전 기록도 해외에서 열면 한국 시각으로 판정(저녁은 안 옮기고 새벽만 옮김)', () => {
  setResetHour(4);
  // 12월 1일 한국 20시(UTC 11시), 12월 2일 한국 01시(UTC 12-01 16시)
  const db = {meals: [{id: 'e', date: '2026-12-01', loggedAt: '2026-12-01T11:00:00.000Z'}, {id: 'n', date: '2026-12-02', loggedAt: '2026-12-01T16:00:00.000Z'}], workouts: []};
  const r = moveEarlyRecords(db);
  assert.equal(r.n, 1);
  assert.deepEqual(r.db.meals.map(m => m.date), ['2026-12-01', '2026-12-01']);
});
