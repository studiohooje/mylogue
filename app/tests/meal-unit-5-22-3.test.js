// 5.22.3 양 고치기에서 단위 바꾸기
import test from 'node:test';
import assert from 'node:assert/strict';
import {quickMealState, pickUnit, askedOf, rowTotals, applyQuickMeal} from '../quick-edit.js';
const D = '2026-12-19', M = x => ({id: 'a', date: D, mealGroupId: 'g', loggedAt: `${D}T03:00:00.000Z`, name: '우리동네 특식', servingQty: 150, servingUnit: 'g', calories: 300, carbs: 10, protein: 20, fat: 5, ...x});
const open = db => { const st = quickMealState(db, D, 'g'); return [st, st.rows[0]]; };
test('g → 팩: 1팩 무게를 적으면 양·칼로리가 맞고, 다음엔 묻지 않는다', () => {
  const db = {meals: [M()], foods: []}, [st, r] = open(db);
  pickUnit(r, '팩'); assert.ok(askedOf(r)); assert.equal(r.qty, '');
  askedOf(r).grams = 300; pickUnit(r, '팩'); assert.equal(r.qty, 0.5); assert.equal(rowTotals(r).calories, 300);
  r.qty = 1; r.oq = null; assert.equal(rowTotals(r).calories, 600);
  const next = applyQuickMeal(db, st), m = next.meals[0];
  assert.equal(m.servingUnit, '팩'); assert.equal(m.servingQty, 1); assert.equal(m.unitGrams, 300); assert.equal(m.calories, 600);
  const [, r2] = open({...next, meals: [m, M({id: 'b', mealGroupId: 'x'})]}); pickUnit(r2, 'g'); assert.equal(askedOf(r2), null); assert.equal(r2.qty, 300);
});
test('개 → g, 개 → 팩(1팩 = 6개), 다시 원래 단위로 돌아오면 그대로', () => {
  const db = {meals: [M({servingQty: 3, servingUnit: '개'})], foods: []}, [st, r] = open(db);
  pickUnit(r, 'g'); askedOf(r).grams = 35; pickUnit(r, 'g'); assert.equal(r.qty, 105);
  pickUnit(r, '팩'); askedOf(r).grams = 6; pickUnit(r, '팩'); assert.equal(r.qty, 0.5); assert.equal(rowTotals(r).calories, 300);
  assert.equal(applyQuickMeal(db, st).meals[0].unitGrams, undefined, '무게를 모르면 지어내지 않는다');
  pickUnit(r, '개'); assert.equal(r.qty, 3); assert.equal(rowTotals(r).calories, 300);
});

test('아주 작은 양도 0이 되지 않고, 양만 고치면 같은 끼니의 다른 음식은 그대로', () => {
  const db = {meals: [M({servingQty: 1, calories: 1}), M({id: 'p', name: '후식', planned: true})], foods: []}, [st, r] = open(db);
  pickUnit(r, '팩'); askedOf(r).grams = 300; pickUnit(r, '팩'); assert.ok(r.qty > 0); assert.equal(rowTotals(r).calories, 1);
  r.qty = 1; r.oq = null; assert.equal(rowTotals(r).calories, 300);
  const next = applyQuickMeal(db, {...st, rows: [r], only: true});
  assert.equal(next.meals[0].planned, undefined); assert.equal(next.meals[0].loggedAt, db.meals[0].loggedAt); assert.equal(next.meals[1], db.meals[1]);
});
