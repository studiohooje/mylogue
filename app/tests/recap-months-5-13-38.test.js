// 5.13.38 대표님: 12/1이 되자마자 11월 리캡이 사라짐 → 15일 전까지는 지난 달이 메인, 지난 달도 넘겨 보기
import test from 'node:test';
import assert from 'node:assert/strict';
import {recapMonths, defaultRecapYm, recapDay, recapShift} from '../monthly-recap.js';
const db = {meals: [{date: '2026-10-20'}, {date: '2026-11-03'}], workouts: [], body: []};
test('15일 전·지난 달 기록 있으면 지난 달, 15일부터는 이번 달', () => {
  assert.equal(defaultRecapYm(db, '2026-12-01'), '2026-11');
  assert.equal(defaultRecapYm(db, '2026-12-14'), '2026-11');
  assert.equal(defaultRecapYm(db, '2026-12-15'), '2026-12');
});
test('지난 달 기록이 없으면(12월 가입) 1일부터 이번 달', () => {
  assert.equal(defaultRecapYm({meals: [{date: '2026-12-01'}]}, '2026-12-01'), '2026-12');
});
test('볼 수 있는 달은 처음 기록한 달~이번 달, 지난 달은 말일 기준(완성)', () => {
  assert.deepEqual(recapMonths(db, '2026-12-01'), ['2026-10', '2026-11', '2026-12']);
  assert.equal(recapDay('2026-11', '2026-12-01'), '2026-11-30');
  assert.equal(recapDay('2026-12', '2026-12-01'), '2026-12-01');
  assert.equal(recapShift(['2026-10', '2026-11', '2026-12'], '2026-11', -1), '2026-10');
  assert.equal(recapShift(['2026-10', '2026-11', '2026-12'], '2026-12', 1), '2026-12');
});
