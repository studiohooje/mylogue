// 2026-12-21 식사 ⋯ › 시간 고치기: 한 끼 묶음 전체가 같은 날 같은 시각으로 바뀐다
import test from 'node:test';
import assert from 'node:assert/strict';
import {retimeMealGroup} from '../meal-more.js';
import {mealGroups} from '../timeline-view.js';
test('한 끼 시간만 고치기', () => {
 const at = new Date('2026-12-20T19:12:00').toISOString();
 const db = {meals:[{id:'a', date:'2026-12-20', name:'밥', mealGroupId:'g1', loggedAt:at, kcal:300}, {id:'b', date:'2026-12-20', name:'닭', mealGroupId:'g1', loggedAt:at, kcal:200}, {id:'c', date:'2026-12-20', name:'우유', mealGroupId:'g2', loggedAt:at, kcal:100}], workouts:[], dayStates:{}};
 const k = mealGroups(db.meals).find(g => g.items.some(m => m.id === 'a')).key;
 const out = retimeMealGroup(db, '2026-12-20', k, '18:30');
 for(const m of out.meals.filter(m => m.mealGroupId === 'g1')){ const t = new Date(m.loggedAt); assert.equal(`${t.getHours()}:${t.getMinutes()}`, '18:30'); assert.equal(m.date, '2026-12-20'); }
 assert.equal(out.meals.find(m => m.id === 'c').loggedAt, at);
 assert.throws(() => retimeMealGroup(db, '2026-12-20', k, ''));
});
