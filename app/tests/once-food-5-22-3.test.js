// 5.22.3 대표님: AI로 넣은 음식은 한 번만 쓰는 게 기본, 체크한 것만 앞으로도 / 값만 지우기
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDraftRecords} from '../ai-drafts.js';
import {quickFoodCandidates, mealToRow, quickMealRecords, emptyQuickMeal} from '../quick-entry.js';
import {ownFoods, dropFoods} from '../my-book.js';
const item = (name, x = {}) => ({name, date: '2026-12-19', loggedAt: '2026-12-19T03:00:00.000Z', slot: '점심', servingQty: 1, servingUnit: '회', calories: 900, carbs: 90, protein: 50, fat: 30, ...x});
const recs = items => validateDraftRecords({id: 'd1', type: 'meal'}, {items}).map(r => r.record);
test('AI 음식: 체크 안 하면 최근·내 값에 안 나오고, 체크하면 나온다', () => {
  const meals = recs([item('샤브올데이'), item('단골 샐러드', {keep: true})]);
  assert.equal(meals[0].once, true); assert.equal(meals[1].once, undefined); assert.equal(meals[0].calories, 900);
  const names = quickFoodCandidates({meals, foods: []}).map(x => x.name);
  assert.deepEqual(names, ['단골 샐러드']);
});
test('한 번만 쓰는 음식을 지난 식사에서 다시 담아도 내 값으로 굳지 않는다', () => {
  const s = {...emptyQuickMeal('2026-12-19', '12:00'), rows: [mealToRow(recs([item('샤브올데이')])[0])]};
  assert.equal(quickMealRecords(s)[0].once, true);
});
test('내 값 지우기: 목록·검색에서만 사라지고 먹은 기록 숫자는 그대로', () => {
  const db = {meals: recs([item('단골 샐러드', {keep: true})]), foods: [{id: 'f1', name: '콩 현미밥', servingUnit: 'g', calories: 150}]};
  assert.deepEqual(ownFoods(db).map(x => x.name), ['콩 현미밥', '단골 샐러드']);
  const next = dropFoods(db, new Set(ownFoods(db).map(x => x.id)));
  assert.equal(ownFoods(next).length, 0); assert.equal(next.meals.length, 1); assert.equal(next.meals[0].calories, 900);
  assert.equal(quickFoodCandidates(next).length, 0);
});
