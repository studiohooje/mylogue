// 5.13.64 대표님: 식단 점수 3판(2026-12-06부터) — 지방 따로 15점, 넘치면 균형도 깎임. 저탄고지는 지방 대신 탄수를 본다. 지난 날은 2판 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import {dietScore, fatPart, fatBalanceCut} from '../diet-trends.js';
import {scoreBasis, V3_FROM, isLowCarb} from '../score-lock.js';

const goal = {calorieGoal: 2300, carbsGoal: 265, proteinGoal: 166, fatGoal: 64, gain: false, bmr: 1874};
const day = f => ({calories: 2300, carbs: Math.max(0, (2300 - 170 * 4 - f * 9) / 4), protein: 170, fat: f});

test('2판은 12/5(지방 163%)가 100, 3판은 85 — 지방 점수와 균형 점수가 함께 깎임', () => {
  const dec5 = {calories: 2447, carbs: 180, protein: 188, fat: 104};
  assert.equal(dietScore(dec5, {v: 2, ...goal}).total, 100);
  const s = dietScore(dec5, {v: 3, ...goal});
  assert.deepEqual(s, {total: 85, parts: {calories: 35, protein: 25, mix: 19, fat: 6}});
});
test('지방: 110%까지 감점 없음, 적당히 많으면 조금, 많으면 많이, 아주 많으면 지방 점수 거의 0', () => {
  assert.equal(dietScore(day(70), {v: 3, ...goal}).total, 100); // 109%
  const t = f => dietScore(day(f), {v: 3, ...goal});
  assert.ok(t(80).total >= 97 && t(80).total < 100); // 125%
  assert.ok(t(100).total < 90); // 156%
  assert.ok(t(128).parts.fat <= 1 && t(128).total < 80); // 200%
  assert.ok(fatPart(2) < 0.1 && fatBalanceCut(2) === 0.5);
});
test('지방을 덜 먹은 건 너그럽게, 너무 안 먹으면 감점', () => {
  assert.equal(dietScore({calories: 2300, carbs: 330, protein: 170, fat: 35}, {v: 3, ...goal}).parts.fat, 15); // 55%
  assert.ok(dietScore({calories: 2300, carbs: 330, protein: 170, fat: 15}, {v: 3, ...goal}).parts.fat < 5); // 23%
});
test('저탄고지: 지방이 많아도 괜찮고, 탄수가 넘치면 깎음', () => {
  const keto = {calorieGoal: 2300, carbsGoal: 30, proteinGoal: 140, fatGoal: 190, gain: false, bmr: 1874, lowCarb: true};
  const ok = dietScore({calories: 2300, carbs: 25, protein: 140, fat: 190}, {v: 3, ...keto});
  assert.equal(ok.total, 100); assert.equal(ok.parts.carbs, 15); assert.equal(ok.parts.fat, undefined);
  const bad = dietScore({calories: 2300, carbs: 60, protein: 140, fat: 177}, {v: 3, ...keto}); // 탄수 200%
  assert.ok(bad.parts.carbs <= 1 && bad.total < 80, JSON.stringify(bad));
  assert.equal(isLowCarb({nutritionProfile: {diets: ['keto']}}), true);
  assert.equal(isLowCarb({calorieGoal: 2300, carbsGoal: 265}), false);
});
test('기준: 3판 시작일 전은 2판, 그날부터 3판(저탄수 여부도 함께 굳힘)', () => {
  const db = {settings: {calorieGoal: 2300, carbsGoal: 100}, body: []};
  assert.equal(scoreBasis(db, '2026-12-05').v, 2);
  assert.equal(scoreBasis(db, V3_FROM).v, 3);
  assert.equal(scoreBasis(db, V3_FROM).lowCarb, true);
});
