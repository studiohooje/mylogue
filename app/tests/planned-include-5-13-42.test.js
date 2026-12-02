import test from 'node:test';
import assert from 'node:assert/strict';
import {betterChoices, betterChoicesHTML} from '../plus-tools.js';
import {whatToEatHTML} from '../what-to-eat.js';
// 5.13.42 대표님: 오늘 뭐 먹지·더 나은 선택은 오늘 등록한 예정 식사를 늘 포함
test('더 나은 선택은 예정 식사도 보고 "예정"이라 표시', () => {
  const meals = [{date: '2026-12-02', name: '치킨', calories: 900, protein: 40, planned: true}];
  const search = () => [{name: '오븐 치킨', calories: 500, protein: 45, servingUnit: '인분'}];
  const r = betterChoices(meals, '2026-12-02', search);
  assert.equal(r.from.planned, true);
  assert.match(betterChoicesHTML(r), /예정 치킨 900kcal 대신/);
  assert.match(betterChoicesHTML(r), /아직 먹기 전이에요/); assert.doesNotMatch(betterChoicesHTML(r), /오늘 먹은 건/);
});
test('오늘 뭐 먹지 머리에 예정 n끼 포함', () => {
  assert.match(whatToEatHTML({mood: 'balance', place: 'out'}, {kcal: 800, protein: 30, planned: 2}, {ready: false}), /예정 2끼 포함/);
  assert.doesNotMatch(whatToEatHTML({mood: 'balance', place: 'out'}, {kcal: 800, protein: 30}, {ready: false}), /예정/);
});
// 5.13.44 되돌리기로 살린 기록은 휴지통에서 빠짐
import {toTrash, readTrash, dropFromTrash} from '../trash.js';
test('dropFromTrash: 살린 기록만 빼고 빈 묶음은 지움', () => {
  const mem = {}; globalThis.localStorage ??= {getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }};
  const key = 'test.trash.5-13-44';
  toTrash(key, 'meals', [{id: 'a', date: '2026-12-02'}, {id: 'b', date: '2026-12-02'}]);
  toTrash(key, 'meals', [{id: 'c', date: '2026-12-02'}]);
  dropFromTrash(key, ['a', 'c']);
  const left = readTrash(key);
  assert.equal(left.length, 1); assert.deepEqual(left[0].records.map(r => r.id), ['b']);
});
