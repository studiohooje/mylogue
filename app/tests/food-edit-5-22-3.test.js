import test from 'node:test';
import assert from 'node:assert/strict';
import {editFood, ownFood, foodEditHTML} from '../food-register.js';
import {toFoodPreset} from '../nutrition.js';
import {mealToRow} from '../quick-entry.js';
import {rowTotals} from '../quick-edit.js';
const A = {id: 'a', name: '내 도시락', servingUnit: '개', servingQty: 1, calories: 500, carbs: 60, protein: 30, fat: 15, sodium: 900, source: 'label'};
const form = (x, o) => ({name: x.name, unitGrams: '', ...Object.fromEntries(['calories','carbs','protein','fat','sugar','fiber','sodium','satFat'].map(k => [k, x[k] ?? ''])), ...o});
test('기본·상세 정보를 고치면 같은 항목이 바뀌고, 비운 칸은 0이 아니라 미입력', () => {
  const r = editFood([A], A, form(A, {name: '새 도시락', protein: '35', sodium: '', sugar: '8', unitGrams: '320'}));
  assert.equal(r.foods.length, 1);
  assert.deepEqual([r.saved.id, r.saved.name, r.saved.protein, r.saved.sodium, r.saved.sugar, r.saved.unitGrams, r.saved.source], ['a', '새 도시락', 35, undefined, 8, 320, 'manual']);
  assert.equal(A.protein, 30);
});
test('이름이 겹치거나 음수면 막고, 기록에만 있던 음식은 새로 만든다', () => {
  const B = {...A, id: 'b', name: '샐러드'};
  assert.throws(() => editFood([A, B], B, form(B, {name: '내 도시락'})), /이미 있어요/);
  assert.throws(() => editFood([A], A, form(A, {fat: '-1'})), /0 이상/);
  const own = ownFood([A], {name: '김밥', servingUnit: '줄', calories: 450});
  const r = editFood([A], own, form(own, {sodium: '1100'}));
  assert.equal(r.foods.length, 2); assert.ok(r.saved.id); assert.equal(r.saved.sodium, 1100);
  assert.match(foodEditHTML(A), /1개당 상세 정보/);
});
test('지난 기록에서 온 음식도 상세값이 따라오고, 양을 바꾸면 함께 바뀐다', () => {
  const m = {name: '김밥', servingQty: 2, servingUnit: '줄', calories: 900, carbs: 120, protein: 30, fat: 24, sodium: 2200};
  assert.equal(toFoodPreset(m).sodium, 1100);
  assert.equal(mealToRow(m).sodium, 1100);
  assert.equal(rowTotals({qty: 1, unit: '줄', origUnit: '줄', base: {...m, qty: 2}}).sodium, 1100);
});
