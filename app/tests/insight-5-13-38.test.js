// 5.13.38 대표님(플러스 점검): 인사이트 계산 다시 짜기
import test from 'node:test';
import assert from 'node:assert/strict';
import {exGrowth, e1rm, foodKey, dietCause, weightReaction} from '../insight-engine.js';
const W = (date, w, r) => ({date, exercises: [{exerciseId: 'sp', name: '숄더 프레스', part: '어깨', sets: [{weight: w, reps: r}]}]});
test('횟수를 함께 본다: 85kg×5 → 80kg×12는 힘이 오른 것', () => {
  const db = {workouts: [W('2026-11-10', 85, 5), W('2026-11-17', 82, 8), W('2026-11-24', 80, 12)]};
  const g = exGrowth(db, '2026-11-30');
  assert.match(g.title, /힘 \+/); assert.ok(e1rm(80, 12) > e1rm(85, 5));
});
test('두 번만 한 종목은 판단하지 않는다', () => {
  assert.equal(exGrowth({workouts: [W('2026-11-10', 85, 5), W('2026-11-24', 80, 12)]}, '2026-11-30'), null);
});
test('음식 이름 묶기: 괄호를 빼고 전체 이름으로', () => {
  assert.equal(foodKey('고구마 (찐 것)'), '고구마');
  const ms = []; for(let i = 1; i <= 6; i++) ms.push({date: `2026-11-2${i}`, name: '고구마 (찐 것)', calories: 300, carbs: 120, protein: 3, fat: 1});
  const r = dietCause({meals: ms, settings: {calorieGoal: 2000, carbsGoal: 50, proteinGoal: 10, fatGoal: 50}}, '2026-11-27');
  assert.match(r.title, /가장 큰 몫은 고구마/); assert.ok(!/것\)/.test(r.title)); assert.equal(r.detail[0][0], '줄여 보기'); // 5.13.41 '이번 주 한 가지'는 플러스 모음 한 곳으로
});
test('체중 반응은 양쪽 각 8일이 안 되면 단정하지 않는다', () => {
  const body = [], meals = [];
  for(let i = 1; i <= 10; i++){ const d = `2026-11-${String(10 + i).padStart(2, '0')}`; body.push({date: d, weight: 80, source: 'scale'}); meals.push({date: d, name: 'a', carbs: i % 2 ? 300 : 100}); }
  const r = weightReaction({body, meals}, '2026-11-25');
  assert.ok(!r || /일러요/.test(r.title));
});
