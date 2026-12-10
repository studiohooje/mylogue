import test from 'node:test';
import assert from 'node:assert/strict';
import {addPlanAlt, pickPlanAlt, cleanPlanAlts, planAltRowsHTML, planAltChipsHTML, planNeedsConfirm} from '../plan-alts.js';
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
 const closed = planAltRowsHTML(db, '2026-12-09', esc);
 assert.match(closed, /data-plan-alts-open/); assert.match(closed, /후보 3개/); assert.doesNotMatch(closed, /data-plan-alt-pick/, '평소엔 접혀 있다');
 const html = planAltRowsHTML(db, '2026-12-09', esc, true);
 assert.match(html, /data-plan-alt-pick="alt-A\|B"/); assert.match(html, /data-plan-alt-add="A"/);
 assert.match(html, /data-qm="A"/, '고른 후보를 다시 누르면 고치기'); assert.match(html, /data-plan-confirm="meal:A"/);
});

test('고른 후보를 먹고 확정하면(예정 아님) 후보 묶음은 사라진다', () => {
 let db = base(); db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 db = {...db, meals: db.meals.map(m => m.mealGroupId === 'B' ? {...m, planned: false} : m)};
 db = cleanPlanAlts(db);
 assert.equal(db.settings.planAlts, undefined);
});

test('후보가 없는 예정 끼니: 접힌 줄은 비교해 보기, 펼치면 한 줄 + 선택지 추가', () => {
 assert.match(planAltRowsHTML(base(), '2026-12-09', esc), /다른 선택지로 비교해 보기/);
 const html = planAltRowsHTML(base(), '2026-12-09', esc, true);
 assert.doesNotMatch(html, /data-plan-alt-pick|pa-rd|개 중 하나/); assert.match(html, /data-plan-alt-add="A"/);
 assert.equal(planAltRowsHTML(base(), '2026-12-10', esc), '', '예정이 없으면 아무것도 없다');
});

test('고른 후보를 지우면 남은 후보가 예정으로 돌아온다', () => {
 let db = base(); db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 db = cleanPlanAlts({...db, meals: db.meals.filter(m => m.mealGroupId !== 'B')});
 assert.equal(plannedMeals(db, '2026-12-09').totals.calories, 530);
 assert.equal(db.settings.planAlts, undefined, '후보가 하나 남으면 묶음은 없앤다');
 assert.equal(cleanPlanAlts(db), db, '정리할 게 없으면 그대로');
});

test('홈 예정 카드는 후보가 있을 때만 \'후보 N개\' 버튼, 확정 문구는 지워질 후보 수를 알린다', async () => {
 const {planConfirmText} = await import('../plan-alts.js');
 let db = base(); assert.equal(planAltChipsHTML(db, 'A', esc), ''); assert.doesNotMatch(planConfirmText(db, 'A'), /지워져요/);
 db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]}; db = addPlanAlt(db, 'A', 'B');
 assert.match(planAltChipsHTML(db, 'B', esc), /후보 2개 중 고르기/); assert.match(planAltChipsHTML(db, 'B', esc), /data-plan-alts-go/);
 assert.match(planConfirmText(db, 'B'), /연어 포케.*후보 1개는 지워져요/);
});

test('선택지 등록: 앞으로의 예정 끼니 목록과 시작', async () => {
 const {upcomingPlanGroups, startPlanAlt} = await import('../plan-alts.js');
 const ups = upcomingPlanGroups(base(), '2026-12-09');
 assert.equal(ups.length, 1); assert.equal(ups[0].g, 'A');
 assert.equal(upcomingPlanGroups(base(), '2026-12-10').length, 0);
 const s = startPlanAlt({}, ups[0]); assert.equal(s.when, 'plan'); assert.equal(s.altOf, 'A'); assert.equal(s.date, '2026-12-09');
});

test('아래 시트: 예정 끼니가 둘이면 끼니 탭, 고른 탭의 후보만 보인다', () => {
 let db = base(); db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600), {...meal('s1', 'S', '바나나', 90), slot: '간식', loggedAt: '2026-12-09T06:00:00.000Z'}]}; db = addPlanAlt(db, 'A', 'B');
 const html = planAltRowsHTML(db, '2026-12-09', esc, true);
 assert.match(html, /pa-sheet/); assert.match(html, /data-plan-alt-tab="S"/); assert.match(html, /저녁 · 2/); assert.match(html, /연어 포케/); assert.doesNotMatch(html, /바나나/, '후보 있는 끼니부터');
 const snack = planAltRowsHTML(db, '2026-12-09', esc, true, 'S');
 assert.match(snack, /바나나/); assert.match(snack, /data-plan-confirm="meal:S"/); assert.doesNotMatch(snack, /연어 포케/);
});

test('메이트 대시보드: 같은 시각·끼니는 한 줄(⋯로 펼침), 한 가지면 그냥 한 줄', async () => {
 const {mealRowsHTML} = await import('../mate-dash.js');
 const ms = [{at: '11:11', slot: '아침', name: '두유 그릭요거트', kcal: 68}, {at: '11:11', slot: '아침', name: 'CCA 주스', kcal: 119}, {at: '12:20', slot: '점심', name: '라구파스타', kcal: 550}, {at: '15:00', slot: '간식', name: '버거', kcal: 750}];
 const h = mealRowsHTML(ms);
 assert.equal((h.match(/<details>/g) || []).length, 1);
 assert.match(h, /두유 그릭요거트 외 1개<\/span><em>187kcal/); assert.match(h, /md-sub"><span>CCA 주스/);
 assert.match(h, /<div><span>12:20 라구파스타<\/span><em>550kcal/);
});

test('5.18.9 식단 점수: 가장 많이 깎인 항목을 쉬운 말로', async () => {
 const {scoreWhy} = await import('../diet-trends.js');
 const s = {calorieGoal: 1900, proteinGoal: 140, fatGoal: 55, carbsGoal: 200};
 const P = (o) => ({calories: 35, protein: 25, mix: 25, fat: 15, ...o});
 assert.deepEqual(scoreWhy({parts: P({fat: 9}), fat: 80, status: 'done'}, s), {text: '지방이 많아요', cut: 6});
 assert.equal(scoreWhy({parts: P({protein: 23}), protein: 100, status: 'live'}, s).text, '아직 단백질이 조금 모자라요');
 assert.equal(scoreWhy({parts: P({calories: 25}), calories: 2600, status: 'done'}, s).text, '칼로리가 넘었어요');
 assert.equal(scoreWhy({parts: P({}), status: 'done'}, s).cut, 0);
});

test('5.18.20 선택지 없이 하나뿐인 예정 식사는 확인 창 없이, 후보가 있으면 묻는다', () => {
 let db = base();
 assert.equal(planNeedsConfirm(db, 'A'), false);
 db = {...db, meals: [...db.meals, meal('b1', 'B', '연어 포케', 600)]};
 db = addPlanAlt(db, 'A', 'B');
 assert.equal(planNeedsConfirm(db, 'B'), true);
});
