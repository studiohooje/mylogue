import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openShare, usualFrom, mealToRow, shareN, quickMealRecords} from '../quick-entry.js';
import {cleanMeal} from '../domain.js';
import {foodPrompt} from '../mate-ui.js';
import {scaleItem} from '../ai-chat.js';

const meal = x => cleanMeal({date: '2026-12-27', name: '치킨', servingQty: 0.5, servingUnit: '마리', calories: 900, carbs: 40, protein: 80, fat: 50, ...x});
const open = m => { const s = {picked: {name: m.name, servingUnit: m.servingUnit}, qty: m.servingQty}; openShare(s, usualFrom([m], s)); return s; };

test('6.10.10 나눈 사람 수를 기억해 두 번 나누지 않는다', () => {
  const m = meal({share: 2}); assert.equal(m.share, 2);
  const s = open(m); assert.deepEqual([s.qty, s.share, s.qty / s.share], [1, 2, 0.5]);
  assert.equal(mealToRow(m).share, 2);
  assert.equal(quickMealRecords({rows: [mealToRow(m)], date: '2026-12-27', time: '12:00'})[0].servingQty, 0.5);
});
test('6.10.10 예전 기록: AI 메모로 사람 수를 알고, 모르면 그대로 두고 표시만', () => {
  assert.equal(shareN({note: '3명이서 나눔'}), 3);
  const s = open(meal()); assert.deepEqual([s.qty, s.share, s.pre], [0.5, 1, 0.5]);
  assert.equal('share' in meal({share: 1}), false);
});
test('6.10.10 나눠 먹는 음식이 아니면 사람 수를 붙이지 않는다', () => {
  const s = open(meal({name: '바나나', servingUnit: '개', share: 2})); assert.deepEqual([s.qty, s.share], [0.5, 1]);
});
test('6.10.10 메잇 사진 가져오기: 전체 양을 세고, 1인 그릇은 나누지 않고, 내 양은 다시 나누지 않는다', () => {
  const t = foodPrompt({n: 2, at: Date.now(), memo: '나는 0.5인분'});
  for (const w of ['전체 양을 세어', '2분의 1', 'share:2', '1인 그릇', '다시 나누지']) assert.ok(t.includes(w), w);
  assert.equal(scaleItem({servingQty: 1, calories: 400}, 0.25).servingQty, 0.25);
});
