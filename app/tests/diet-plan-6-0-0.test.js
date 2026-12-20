import test from 'node:test';
import assert from 'node:assert/strict';
import {dietSeries, dietFlowHTML, dayScore} from '../diet-trends.js';

// 6.0.0 대표님: 식단 점수에도 '예정 포함' — 보는 날만, 저장·공유하는 점수는 실제로 먹은 것만
const end = '2099-03-10', meal = (date, calories, planned) => ({id: date + calories, date, name: '밥', calories, carbs: calories / 8, protein: calories / 16, fat: calories / 36, planned, loggedAt: date + 'T12:00'});
const db = {meals: [meal('2099-03-09', 1900), meal('2099-03-09', 300, true), meal(end, 600), meal(end, 1300, true)], settings: {calorieGoal: 2000, carbsGoal: 250, proteinGoal: 120, fatGoal: 55}};
test('예정 포함은 보는 날 점수만 바꾼다', () => {
  const off = dietSeries(db, {days: 2, end}), on = dietSeries(db, {days: 2, end, plan: true});
  assert.equal(off[1].score, null); // 600 / 2000 → 진행 중
  assert.ok(on[1].score > 60);
  assert.equal(on[1].calories, 1900);
  assert.deepEqual(on[0], off[0]);
  assert.equal(db.meals[3].planned, true);
  assert.equal(dayScore(db, end).total, dayScore({...db, meals: db.meals.filter(m => !m.planned)}, end).total);
});
test('예정 식사가 있는 날만 버튼이 나온다', () => {
  assert.match(dietFlowHTML(db, {end, plannedCount: 1, showPlanned: true}), /data-plan-toggle aria-pressed="true"/);
  assert.doesNotMatch(dietFlowHTML(db, {end}), /data-plan-toggle/);
});
test('예정만 있는 날은 기록한 날로 세지 않는다', () => {
  const d = {...db, meals: [meal(end, 1900, true)]};
  assert.match(dietFlowHTML(d, {end, period: 7, plannedCount: 1, showPlanned: true}), /중 0일 기록/);
});
