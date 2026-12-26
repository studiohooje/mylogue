import test from 'node:test';
import assert from 'node:assert/strict';
import {shiftShare} from '../mate-dash.js';

test('6.10.6 메잇 대시보드 기준 날짜: 메이트 30일 요약을 고른 날로 옮긴다', () => {
  const w30 = Array.from({length: 30}, (_, i) => i % 2 ? null : 70 + i / 10), d30 = Array.from({length: 30}, (_, i) => i % 2 ? 'w' : '');
  const sh = {body: {kg: 72.8, date: '2026-12-26', w30}, meal: {date: '2026-12-26', kcal: 900, macros: {carbs: 1}, meals: [{}], days: [{date: '2026-12-24', kcal: 640}], d30}, work: {d30, next: [{t: '하체'}], sessions: [{date: '2026-12-26'}, {date: '2026-12-23'}]}};
  assert.equal(shiftShare(sh, '2026-12-26', '2026-12-26'), sh);
  const x = shiftShare(sh, '2026-12-26', '2026-12-24');
  assert.equal(x.body.w30[29], w30[27]); assert.equal(x.body.w30[0], null);
  assert.equal(x.body.kg, w30[26]); assert.equal(x.body.date, '2026-12-23');
  assert.equal(x.meal.kcal, 640); assert.deepEqual(x.meal.meals, []);
  assert.deepEqual(x.work.next, []); assert.deepEqual(x.work.sessions.map(s => s.date), ['2026-12-23']);
  assert.equal(shiftShare(sh, '2026-12-26', '2026-11-01').body.kg, null);
  assert.equal(shiftShare({body: {locked: true}}, '2026-12-26', '2026-12-20').body.locked, true);
});
