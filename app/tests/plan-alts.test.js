import test from 'node:test';
import assert from 'node:assert/strict';
import {addPlanAlt, pickPlanAlt, cleanPlanAlts, planAltRowsHTML, planAltChipsHTML} from '../plan-alts.js';
import {plannedMeals} from '../domain.js';

const esc = v => String(v ?? '');
const meal = (id, g, name, calories, planned = true) => ({id, date: '2026-12-09', slot: '저녁', mealGroupId: g, loggedAt: '2026-12-09T09:00:00.000Z', name, calories, carbs: 0, protein: 0, fat: 0, servingQty: 1, servingUnit: '개', planned});
const base = () => ({meals: [meal('a1', 'A', '소고기 구이', 300), meal('a2', 'A', '현미밥', 230), meal('x', 'L', '샐러드', 400, false)], settings: {calorieGoal: 1900}});

test('후보를 더하면 새 후보만 예정 합계에 들어가고, 고르면 바뀐다', () => {
 let db = base();
 db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]};
 db = addPlanAlt(db, 'A', 'B');
 assert.equal(plannedMeals(db, '2026-12-09').totals.calories, 600);
 assert.equal(db.meals.filter(m => m.mealGroupId === 'A').length, 0);
 assert.ok(db.settings.planAlts['alt-A']);
 db = {...db, meals: [...db.meals, meal('c1', 'C', '샌드위치', 470)]};
 db = addPlanAlt(db, 'B', 'C');
 assert.equal(Object.keys(db.settings.planAlts).length, 1, '같은 끼니는 한 묶음');
 assert.equal(db.settings.planAlts['alt-A'].opts.length, 3);
 assert.equal(plannedMeals(db, '2026-12-09').totals.calories, 470);
 db = pickPlanAlt(db, 'alt-A', 'A');
 assert.equal(plannedMeals(db, '2026-12-09').totals.calories, 530);
 assert.equal(db.meals.filter(m => m.mealGroupId === 'C').length, 0);
 assert.equal(db.meals.find(m => m.id === 'x').planned, false, '먹은 기록은 그대로');
 const html = planAltRowsHTML(db, '2026-12-09', esc);
 assert.match(html, /소고기 구이 외 1/); assert.match(html, /data-plan-alt-pick="alt-A\|B"/); assert.match(html, /data-plan-alt-add="A"/);
});

test('고른 후보를 먹고 확정하면(예정 아님) 후보 묶음은 사라진다', () => {
 let db = base(); db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 db = {...db, meals: db.meals.map(m => m.mealGroupId === 'B' ? {...m, planned: false} : m)};
 db = cleanPlanAlts(db);
 assert.equal(db.settings.planAlts, undefined);
});

test('후보가 없는 예정 끼니도 칩 하나와 ＋를 보여 준다', () => {
 const html = planAltRowsHTML(base(), '2026-12-09', esc);
 assert.match(html, /class="chip small active"/); assert.doesNotMatch(html, /data-plan-alt-pick/); assert.match(html, /data-plan-alt-add="A"/);
});

test('고른 후보를 지우면 남은 후보가 예정으로 돌아온다', () => {
 let db = base(); db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 db = cleanPlanAlts({...db, meals: db.meals.filter(m => m.mealGroupId !== 'B')});
 assert.equal(plannedMeals(db, '2026-12-09').totals.calories, 530);
 assert.equal(db.settings.planAlts, undefined, '후보가 하나 남으면 묶음은 없앤다');
 assert.equal(cleanPlanAlts(db), db, '정리할 게 없으면 그대로');
});

test('홈 예정 카드 칩은 후보가 있을 때만', () => {
 let db = base(); assert.equal(planAltChipsHTML(db, 'A', db.meals, esc), '');
 db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 const html = planAltChipsHTML(db, 'B', db.meals.filter(m => m.mealGroupId === 'B'), esc);
 assert.match(html, /data-plan-alt-pick="alt-A\|A"/); assert.doesNotMatch(html, /data-plan-alt-add/);
});

test('선택지 등록: 앞으로의 예정 끼니 목록과 시작', async () => {
 const {upcomingPlanGroups, startPlanAlt} = await import('../plan-alts.js');
 const ups = upcomingPlanGroups(base(), '2026-12-09');
 assert.equal(ups.length, 1); assert.equal(ups[0].g, 'A');
 assert.equal(upcomingPlanGroups(base(), '2026-12-10').length, 0);
 const s = startPlanAlt({}, ups[0]); assert.equal(s.when, 'plan'); assert.equal(s.altOf, 'A'); assert.equal(s.date, '2026-12-09');
});
